// Product renderer: use the same generated player for rehearsal and delivery.
// All requests are fulfilled from the supplied player and its asset allowlist.
import fs from 'node:fs/promises';
import {join,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
const request=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
const runtime=process.env.DIANJING_RENDER_RUNTIME||'/opt/dianjing-next/render-runtime/node_modules';
const {default:puppeteer}=await import(pathToFileURL(join(runtime,'puppeteer-core/lib/esm/puppeteer/puppeteer-core.js')).href);
const {default:chromium}=await import(pathToFileURL(join(runtime,'@sparticuz/chromium/build/index.js')).href);
const player=Object.fromEntries(await Promise.all(['index.html','styles.css','script.js'].map(async n=>[n,await fs.readFile(join(request.directory,n))])));
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const allowed=new Map(Object.entries(request.assets));
const delivery=request.view==='delivery';
const browser=await puppeteer.launch({args:chromium.args,defaultViewport:{width:960,height:760,deviceScaleFactor:1},executablePath:await chromium.executablePath(),headless:'new'});
const results=[];
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request',async r=>{
    try {
      const url=new URL(r.url());
      if(url.protocol==='data:') return await r.continue();
      const name=url.pathname.slice(1);
      if(url.hostname==='shadow-rehearsal.invalid'&&player[name]) return await r.respond({status:200,contentType:types[extname(name)],body:player[name]});
      const file=allowed.get(url.pathname);
      if(file) return await r.respond({status:200,contentType:types[extname(file)],body:await fs.readFile(file)});
      await r.abort();
    } catch {await r.abort().catch(()=>{});}
  });
  await page.goto('http://shadow-rehearsal.invalid/index.html?scene=0&at=0&autoplay=0'+(delivery?'&rehearsal=delivery':''),{waitUntil:'networkidle0',timeout:60000});
  await page.waitForFunction(()=>document.documentElement.dataset.shadowRuntimeReady==='1',{timeout:15000});
  await page.evaluate(()=>document.fonts.ready);
  for(const shot of request.shots) {
    await page.evaluate(async({sceneIndex,at})=>window.shadowRehearsalSeek(sceneIndex,at),shot);
    const coordinateBounds=await page.evaluate(()=>{
      const rectangle=id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
      return {capture:rectangle('stage'),plane:rectangle('actorLayer')};
    });
    if(!delivery&&['x','y','width','height'].some(key=>Math.abs(coordinateBounds.capture[key]-coordinateBounds.plane[key])>.5)) {
      throw new Error(`Rehearsal image and stage coordinates disagree: ${JSON.stringify(coordinateBounds)}`);
    }
    if(Object.values(coordinateBounds).some(r=>Object.values(r).some(v=>!Number.isFinite(v))||r.width<=0||r.height<=0))throw new Error('Invalid rehearsal camera bounds');
    const stage=await page.$('#stage');
    const screenshot=join(request.directory,`scene-${shot.sceneIndex}-${shot.at}.png`);
    await stage.screenshot({path:screenshot});
    const geometry=await page.evaluate(()=>window.shadowRehearsalGeometry?.());
    results.push({...shot,screenshot,geometry:{...geometry,coordinateBounds,captureView:delivery?'delivery':'layout'}});
  }
  if(errors.length)throw new Error(errors.join('; '));
  await fs.writeFile(join(request.directory,'rehearsal.json'),JSON.stringify(results));
  console.log(JSON.stringify({shots:results.length}));
} finally {await browser.close();}

// Check the delivered player in a browser. This checks execution, not aesthetics.
import fs from 'node:fs/promises';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
const request=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
const runtime=process.env.DIANJING_RENDER_RUNTIME||'/opt/dianjing-next/render-runtime/node_modules';
const {default:puppeteer}=await import(pathToFileURL(join(runtime,'puppeteer-core/lib/esm/puppeteer/puppeteer-core.js')).href);
const {default:chromium}=await import(pathToFileURL(join(runtime,'@sparticuz/chromium/build/index.js')).href);
const html=await fs.readFile(join(request.directory,'index.html'));
const browser=await puppeteer.launch({args:chromium.args,defaultViewport:{width:1100,height:850,deviceScaleFactor:1},executablePath:await chromium.executablePath(),headless:'new'});
try {
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.setRequestInterception(true);
 page.on('request',async requestEvent=>{
   try {
     const url=new URL(requestEvent.url());
     if(['data:','about:','blob:'].includes(url.protocol))return await requestEvent.continue();
     if(url.hostname==='performance.invalid'&&url.pathname==='/index.html')return await requestEvent.respond({status:200,contentType:'text/html',body:html});
     const file=request.assets[url.pathname];
     if(file)return await requestEvent.respond({status:200,contentType:({'.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'})[extname(file)],body:await fs.readFile(file)});
     errors.push('Missing resource: '+url.pathname);await requestEvent.abort();
   } catch(error){errors.push(error.message);await requestEvent.abort().catch(()=>{});}
 });
 await page.goto('http://performance.invalid/index.html',{waitUntil:'load',timeout:20000});
 await page.waitForFunction(()=>document.documentElement.dataset.performanceReady||document.documentElement.dataset.performanceError,{timeout:65000});
 const fault=await page.evaluate(()=>document.documentElement.dataset.performanceError);
 if(fault)throw Error(fault);
 const duration=await page.evaluate(()=>window.shadowPlayer.duration);
 const shots=[];
 for(const fraction of [0,.25,.5,.75,1,0]){
   await page.evaluate(time=>window.shadowPlayer.seek(time),duration*fraction);
   await new Promise(resolve=>setTimeout(resolve,150));
   const screenshot=join(request.directory,`frame-${fraction}.png`);
   await (await page.$('#stage')).screenshot({path:screenshot});
   shots.push({time:duration*fraction,subtitle:await page.$eval('#subtitle',element=>element.textContent),scene:await page.$eval('#scene',element=>element.textContent),screenshot});
 }
 await page.click('#play');
 await new Promise(resolve=>setTimeout(resolve,1100));
 const running=await page.evaluate(()=>window.shadowPlayer.getTime());
 if(running<.2)throw Error('Playback time did not advance');
 await page.click('#play');
 const paused=await page.evaluate(()=>window.shadowPlayer.getTime());
 await new Promise(resolve=>setTimeout(resolve,250));
 if(await page.evaluate(()=>window.shadowPlayer.getTime())!==paused)throw Error('Pause did not stop playback');
 await page.click('#replay');
 const replay=await page.evaluate(()=>window.shadowPlayer.getTime());
 if(replay>=running)throw Error('Replay did not reset playback');
 const finalFault=await page.evaluate(()=>document.documentElement.dataset.performanceError);
 if(finalFault)errors.push(finalFault);
 if(errors.length)throw Error(errors.join('; '));
 await fs.writeFile(join(request.directory,'runtime-check.json'),JSON.stringify({passed:true,duration,playingTime:running,pauseStable:true,replayTime:replay,shots},null,2));
} finally {await browser.close();}

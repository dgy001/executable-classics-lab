import {rigPartMotionFactor,resolveRigChannelBindings} from "../shadow-workflow/rig-motion.ts";
const runtimeHelpers = `const rigPartMotionFactor=${rigPartMotionFactor.toString()};\nconst resolveRigChannelBindings=${resolveRigChannelBindings.toString()};\n`;
import {webkit} from 'playwright';
import {repairLegacyHumanStaging} from '../scripts/repair-shadow-human-staging.mjs';
import test from 'node:test';
import {resolve} from 'node:path';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const local=process.env.SHADOW_TEST_LOCAL==='1';
const runtime=local?runtimeHelpers+await readFile(new URL('../shadow-runtime-master.js',import.meta.url),'utf8'):null;
const output=resolve(process.env.SHADOW_TEST_OUTPUT||'../output/playwright/shadow-player-tests');
await mkdir(output,{recursive:true});
test('legacy human casts keep their feet, headroom and intended facing', {timeout:180000}, async()=>{
const browser=await webkit.launch(),results=[];
try{
 for(const id of ['1266444d1dcdb6d2df390cc9','9991f9b7c6d8806fd002d0a9']){
  const page=await browser.newPage({viewport:{width:1440,height:1040},ignoreHTTPSErrors:true});
  const errors=[],posts=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST')posts.push(r.url())});
  if(local)await page.route('**/script.js*',async route=>{const response=await route.fetch(),body=await response.text(),data=JSON.parse(body.slice(11,body.indexOf(';\n')));repairLegacyHumanStaging(data);await route.fulfill({response,body:`const DATA=${JSON.stringify(data)};\n${runtime}`});});
  await page.goto(`https://your-server.example.com/dianjing-live/generated-shadowplays/${id}/index.html?autoplay=0&scene=0`,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>document.documentElement.dataset.shadowRuntimeReady==='1',null,{timeout:60000});
  const meta=await page.evaluate(()=>({title:DATA.title,scenes:DATA.scenes.length}));
  for(let i=0;i<meta.scenes;i++){
   await page.locator('#nav button').nth(i).click();await page.waitForTimeout(250);
   assert.equal(await page.locator('#stage').getAttribute('data-scene'),String(i));
   await page.waitForFunction(()=>[...document.querySelectorAll('img.world,img.stage-layer.is-active')].every(img=>img.complete&&img.naturalWidth>0));
   assert.ok((await page.locator('#plain').innerText()).length>0);
   const framing=await page.evaluate(()=>{const stage=document.querySelector('#stage').getBoundingClientRect();return [...document.querySelectorAll('.exact-puppet.on.human')].map(el=>({top:el.getBoundingClientRect().top-stage.top,flip:Number(el.style.getPropertyValue('--flip')),facing:DATA.scenes[Number(document.querySelector('#stage').dataset.scene)].cast.find(e=>e.roleId===el.dataset.role).facing}));});
   for(const actor of framing){assert.ok(actor.top>=0,'Human canvas fits below the upper stage edge');assert.equal(actor.flip,actor.facing==='right'?-1:1,'Reviewed left-facing human art follows the director screen direction');}
  }
  await page.locator('#nav button').first().click();await page.waitForTimeout(600);
  await page.screenshot({path:resolve(output,`${local?'local':'deployed'}-human-${id}.png`),fullPage:true});
  await page.locator('#play').click();await page.waitForTimeout(1200);await page.locator('#play').click();
  assert.match(await page.locator('#time').innerText(),/^00:01/);
  assert.deepEqual(errors,[]);assert.deepEqual(posts,[]);
  results.push({id,...meta,passed:true,errors,posts});await page.close();
 }
}finally{await browser.close();await writeFile(resolve(output,`${local?'local':'deployed'}-human-players.json`),JSON.stringify(results,null,2))}
});

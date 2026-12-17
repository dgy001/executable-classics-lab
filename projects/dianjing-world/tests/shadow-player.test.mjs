import {rigPartMotionFactor,resolveRigChannelBindings} from "../shadow-workflow/rig-motion.ts";
const runtimeHelpers = `const rigPartMotionFactor=${rigPartMotionFactor.toString()};\nconst resolveRigChannelBindings=${resolveRigChannelBindings.toString()};\n`;
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {webkit,chromium} from 'playwright';

const url=process.env.SHADOW_TEST_URL||'https://your-server.example.com/dianjing-live/shadow/story/4f5ed30057668ff4/';
const output=resolve(process.env.SHADOW_TEST_OUTPUT||'../output/playwright/shadow-player-tests');
const runtime=process.env.SHADOW_TEST_LOCAL==='1'?runtimeHelpers+await readFile(new URL('../shadow-runtime-master.js',import.meta.url),'utf8'):null;
const repair=process.env.SHADOW_TEST_REPAIR?await import(pathToFileURL(resolve(process.env.SHADOW_TEST_REPAIR)).href):null;
await mkdir(output,{recursive:true});

async function point(page,roleId,anchor='mouth'){
  return page.evaluate(({roleId,anchor})=>{
    const manifest=DATA.puppetManifests[roleId];
    const actor=document.querySelector(`.exact-puppet.on[data-role="${roleId}"]`);
    const body=manifest.parts.find(part=>!part.parentId);
    const anchorPoint=anchor==='body'?{partId:body.id,point:body.pivot}:manifest.propAnchors.find(item=>item.id===anchor);
    const node=actor.querySelector(`[data-part="${anchorPoint.partId}"]`);
    const transformed=new DOMPoint(anchorPoint.point.x,anchorPoint.point.y).matrixTransform(node.getScreenCTM());
    const stage=document.querySelector('#stage').getBoundingClientRect();
    return {x:(transformed.x-stage.x)/stage.width,y:(transformed.y-stage.y)/stage.height};
  },{roleId,anchor});
}

for(const profile of [
  {name:'webkit-desktop',engine:webkit,viewport:{width:1440,height:1040}},
  {name:'webkit-mobile',engine:webkit,viewport:{width:393,height:852},isMobile:true,hasTouch:true},
  {name:'chromium-desktop',engine:chromium,viewport:{width:1440,height:1040},launch:{channel:'chrome'}},
].filter(profile=>!process.env.SHADOW_TEST_PROFILES||process.env.SHADOW_TEST_PROFILES.split(",").includes(profile.name))){
  test(profile.name,{timeout:180000},async t=>{
    const browser=await profile.engine.launch({headless:true,...profile.launch});
    const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:profile.viewport,isMobile:profile.isMobile,hasTouch:profile.hasTouch});
    const page=await context.newPage();const errors=[],posts=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
    if(runtime||repair)await page.route('**/script.js*',async route=>{
      const response=await route.fetch();const body=await response.text();
      if(!body.startsWith('const DATA='))return route.fulfill({response});
      const boundary=body.indexOf(';\n'),data=JSON.parse(body.slice(11,boundary));
      if(repair)repair.repairFrogStaging(data);
      await route.fulfill({response,body:`const DATA=${JSON.stringify(data)};\n${runtime||body.slice(boundary+2)}`});
    });
    const open=async query=>{
      await page.goto(url+query,{waitUntil:'domcontentloaded',timeout:60000});
      await page.waitForFunction(()=>document.documentElement.dataset.shadowRuntimeReady==='1',null,{timeout:60000});
      await page.waitForFunction(()=>[...document.querySelectorAll('img.world,img.stage-layer.is-active')].every(img=>img.complete&&img.naturalWidth>0),null,{timeout:45000});
    };
    const snapshot=async name=>page.screenshot({path:resolve(output,`${profile.name}-${name}.png`),fullPage:true});
    const seek=async(index,ratio)=>{
      const target=await page.evaluate(({index,ratio})=>{
        const sum=scenes=>scenes.reduce((n,s)=>n+s.duration,0);
        return (sum(DATA.scenes.slice(0,index))+DATA.scenes[index].duration*ratio)/sum(DATA.scenes);
      },{index,ratio});
      const box=await page.locator('#timeline').boundingBox();
      await page.mouse.click(box.x+box.width*target,box.y+box.height/2);
      await page.waitForTimeout(180);
    };
    try{
      await t.test('opening is not mistaken for a scene preview',async()=>{
        await open('?autoplay=0');
        assert.equal(await page.locator('#opening').evaluate(el=>el.classList.contains('off')),false,'Normal visits must keep the title opening');
        await page.waitForTimeout(2300);
        assert.match(await page.locator('#time').innerText(),/^00:00/);
      });
      await page.waitForTimeout(2300);
      const sceneCount=await page.evaluate(()=>DATA.scenes.length);
      assert.ok(sceneCount>0,'A completed play has actual scenes');
      await t.test('every authored chapter, moving captions, pause and seeking',async()=>{
        assert.equal(await page.locator('#nav button').count(),sceneCount);
        const before=await page.locator('#time').innerText();
        await page.locator('#play').click();await page.waitForTimeout(1250);await page.locator('#play').click();
        const paused=await page.locator('#time').innerText();assert.notEqual(paused,before);
        await page.waitForTimeout(500);assert.equal(await page.locator('#time').innerText(),paused);
        for(let index=0;index<sceneCount;index++){
          await seek(index,.55);
          assert.equal(await page.locator('#stage').getAttribute('data-scene'),String(index));
          const expected=await page.evaluate(index=>{
            const scene=DATA.scenes[index],lines=scene.beats.filter(beat=>beat.line&&beat.at<=.55);
            return {caption:lines.at(-1)?.line||scene.plain,actors:scene.cast.length};
          },index);
          assert.equal(await page.locator('#plain').innerText(),expected.caption,`chapter ${index+1} caption follows the playhead`);
          assert.equal(await page.locator('.exact-puppet.on').count(),expected.actors,`chapter ${index+1} keeps its authored cast`);
          const invalid=await page.evaluate(()=>[...document.querySelectorAll('.exact-puppet.on .bone')].flatMap(node=>{
            const matrix=new DOMMatrix(getComputedStyle(node).transform);
            return [matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f].every(Number.isFinite)?[]:[node.dataset.part];
          }));
          assert.deepEqual(invalid,[],`chapter ${index+1} has finite joint transforms`);
          assert.doesNotMatch(await page.locator('#caption').innerText(),/叙事串联|根据前后原文压缩/);
        }
        await page.locator('#nav button').last().click();await page.locator('#nav button').first().click();
        assert.equal(await page.locator('#stage').getAttribute('data-scene'),'0');
      });
      await t.test('replaying a directed actor restarts the complete scene, retaining contacts',async()=>{
        const index=await page.evaluate(()=>DATA.scenes.findIndex(scene=>scene.cast.length&&scene.visualStaging?.actorPaths?.length));
        assert.ok(index>=0,'The generated play includes a directed performance');
        await seek(index,.55);
        const actor=page.locator('.exact-puppet.on').first();
        assert.equal(await actor.getAttribute('title'),'点击重演这一幕');
        await actor.click();
        assert.equal(await page.locator('#stage').getAttribute('data-scene'),String(index));
        assert.equal(await page.locator('#stage').evaluate(el=>el.classList.contains('playing')),true);
        const expected=await page.evaluate(index=>DATA.scenes.slice(0,index).reduce((sum,scene)=>sum+scene.duration,0),index);
        const actual=await page.locator('#time').innerText();
        assert.ok(Math.abs(Number(actual.slice(0,2))*60+Number(actual.slice(3,5))-expected)<2);
        await page.locator('#play').click();
      });
      await t.test('stage artwork and mobile captions fit without covering the performance',async()=>{
        await seek(0,.55);
        const layout=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,stage:document.querySelector('#stage').getBoundingClientRect().toJSON(),caption:document.querySelector('#caption').getBoundingClientRect().toJSON()}));
        assert.ok(layout.scrollWidth<=layout.width+1,'No horizontal page overflow');
        assert.ok(layout.caption.y>=layout.stage.bottom,'Captions stay below the stage');
        assert.equal(await page.locator('.camera > .sun').isVisible(),false,'The scene artwork owns its sky');
        await snapshot('stage');
      });
      await t.test('sound, ending, replay and return work without generation requests',async()=>{
        await page.locator('#sound').click();await page.waitForFunction(()=>document.querySelector('#sound').textContent==='锣鼓：开');
        await page.locator('#sound').click();await page.waitForFunction(()=>document.querySelector('#sound').textContent==='锣鼓：关');
        await seek(sceneCount-1,.995);await page.locator('#play').click();await page.locator('#ending.show').waitFor({timeout:5000});
        await snapshot('ending');await page.locator('#replay').click();await page.waitForTimeout(200);
        assert.equal(await page.locator('#stage').getAttribute('data-scene'),'0');
        assert.equal(await page.locator('#ending').evaluate(el=>el.classList.contains('show')),false);
        await page.locator('#play').click();
        await page.locator('#dianjing-return').click();
        await page.waitForURL(u=>u.searchParams.get('realmDone')==='shadow'&&!u.pathname.includes('generated-shadowplays'),{timeout:15000,waitUntil:'domcontentloaded'});
        await page.locator('.brand b').filter({hasText:'典境'}).first().waitFor({timeout:15000});
        assert.deepEqual(errors,[]);assert.deepEqual(posts,[],'Opening/replaying a completed play must not regenerate it');
      });
      await t.test('entrance finishes before autoplay; manual pause cancels delayed autoplay',async()=>{
        await open('?entrance=1');
        await page.waitForTimeout(1000);
        assert.match(await page.locator('#time').innerText(),/^00:00/,'The entrance must not consume the first line');
        assert.equal(await page.locator('#stage').evaluate(el=>el.classList.contains('playing')),false);
        await page.waitForFunction(()=>document.querySelector('#stage').classList.contains('playing'),null,{timeout:5000});
        assert.equal(await page.locator('#stage').getAttribute('data-scene'),'0');
        await open('?entrance=1');
        await page.locator('#play').click();await page.locator('#play').click();
        const paused=await page.locator('#time').innerText();
        await page.waitForTimeout(3600);
        assert.equal(await page.locator('#time').innerText(),paused);
        assert.equal(await page.locator('#stage').evaluate(el=>el.classList.contains('playing')),false);
      });
      await t.test('explicit scene preview seeks and remains paused',async()=>{
        await open('?autoplay=0&scene=4&at=.7');
        assert.equal(await page.locator('#stage').getAttribute('data-scene'),'4');
        assert.equal(await page.locator('#opening').evaluate(el=>el.classList.contains('off')),true);
        const expected=await page.evaluate(()=>{const scene=DATA.scenes[4];return scene.beats.filter(beat=>beat.line&&beat.at<=.7).at(-1)?.line||scene.plain;});
        assert.equal(await page.locator('#plain').innerText(),expected);
        const paused=await page.locator('#time').innerText();await page.waitForTimeout(300);
        assert.equal(await page.locator('#time').innerText(),paused);
        assert.deepEqual(errors,[]);assert.deepEqual(posts,[]);
      });
    }finally{
      await writeFile(resolve(output,`${profile.name}-console.json`),JSON.stringify({errors,posts},null,2));
      await context.close();await browser.close();
    }
  });
}

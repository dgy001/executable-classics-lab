import test from 'node:test';
import assert from 'node:assert/strict';
import { waitingProgress, waitingAssets } from '../src/waiting-room.ts';
import { refreshRecentWorkState, recentWorkLabel } from '../src/recent-works.ts';
const state=()=>({single:'loading',shadow:'loading',book:'loading',storyCompiled:false,sceneImageReady:false,shadowMessage:'',reconnecting:false,bookStage:'compiling',bookRules:0,bookArtifacts:[]});
const shadow=()=>({stage:'generating',roles:{completed:1,total:2},backgrounds:{completed:2,total:2},props:{completed:1,total:3},motion:{completed:0,total:1},storyPreview:{scenes:Array.from({length:6},()=>({title:'不能提前泄露的结局',plain:'剧情'}))},arrivals:[]});

test('waiting copy distinguishes original confirmation, real output and readiness',()=>{
 const input=state();let rows=waitingProgress(input);
 assert.equal(rows[0].done,'原典已确认');
 input.shadowProgress=shadow();input.storyCompiled=true;input.bookRules=4;
 rows=waitingProgress(input);
 assert.equal(rows[0].done,'故事与人物已整理');
 assert.match(rows[1].done,/6 幕剧情已写好.*1 位影人已完成.*2 处布景已完成/);
 assert.doesNotMatch(JSON.stringify(rows),/不能提前泄露/);
 assert.equal(rows[2].done,'4 个互动步骤已整理');
 const loadingCopy=waitingProgress(input)[0].now;
 input.single='ready';const ready=waitingProgress(input)[0];
 assert.notEqual(ready.now,loadingCopy);assert.equal(ready.estimate,'');
});

test('failed and reconnecting stages do not pretend to be ready',()=>{
 const input={...state(),shadowProgress:shadow(),shadow:'error'};
 assert.match(waitingProgress(input)[1].now,/中断/);
 input.shadow='loading';input.reconnecting=true;
 assert.match(waitingProgress(input)[1].now,/接回进度/);
});

test('waiting art exposes only returned scenery and neutral figures, never plot and prop sheets',()=>{
 const input={...state(),shadowProgress:shadow()};
 input.shadowProgress.arrivals=['background','role','prop','motion'].map((kind,i)=>({id:String(i),kind,label:'剧情秘密',previewUrl:`/${kind}.png`,origin:kind==='role'?'local-fallback':'generated-now',arrivedAt:String(i)}));
 input.live={receipts:[{id:'main-image',previewUrl:'/spoiler-live.png'}]};
 input.bookArtifacts=[{id:'w',kind:'world',previewUrl:'/world.png',createdAt:'8'},{id:'a',kind:'action',previewUrl:'/ending.png',createdAt:'9'}];
 const assets=waitingAssets(input);
 assert.deepEqual(assets.map(x=>x.url),['/background.png','/role.png','/world.png']);
 assert.equal(assets[1].origin,'基础素材');
 assert.doesNotMatch(JSON.stringify(assets),/剧情秘密|spoiler|ending/);
 assert.deepEqual(waitingAssets(state()),[]);
});

test('homepage checks existing jobs with GET, reflects completion and leaves the archive untouched',async()=>{
 const saved={singleFlowStatus:'ready',shadowFlowStatus:'loading',bookFlowStatus:'loading',shadowJobId:'s1',bookJobId:'b1',sourceConfirmationStatus:'confirmed'};
 const original=JSON.stringify(saved),requests=[];
 const fetcher=async(url,options)=>{requests.push({url,...options});return new Response(JSON.stringify(url.includes('shadow')?{status:'complete',result:{shadow:{experienceUrl:'/play'}}}:{status:'complete'}));};
 const value=await refreshRecentWorkState(saved,fetcher,path=>'/api/'+path,new AbortController().signal);
 assert.deepEqual(value,{ready:3,state:'ready'});
 assert.equal(recentWorkLabel(value),'三境已完成');
 assert.equal(JSON.stringify(saved),original);
 assert.equal(requests.length,2);
 assert.ok(requests.every(x=>!x.method&&!x.body));
});

test('readonly shares remain snapshots and network failures preserve the last known progress',async()=>{
 const saved={singleFlowStatus:'ready',shadowFlowStatus:'loading',bookFlowStatus:'error',shadowJobId:'s1'};
 const value=await refreshRecentWorkState(saved,async()=>{throw Error('offline')},x=>x,new AbortController().signal);
 assert.deepEqual(value,{ready:1,state:'working'});
 const readOnly=await refreshRecentWorkState({...saved,evidenceReadOnly:true},()=>{throw Error('must not call')},x=>x,new AbortController().signal);
 assert.deepEqual(readOnly,value);
 assert.equal(recentWorkLabel({ready:0,state:'paused'}),'制作已暂停 · 可继续');
});

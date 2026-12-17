import {spawn} from 'node:child_process';
import {writeFile,readFile,mkdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

export interface RehearsalShot {sceneIndex:number;at:number;screenshot:string;geometry:unknown}
export function interactionRehearsalShots(play:{scenes:Array<{beats?:Array<{at:number;action:string}>;contacts?:Array<{start:number;end:number}>;visualStaging?:{contacts?:Array<{start:number;end:number}>;reaches?:Array<{start:number;end:number}>}}>}):Array<{sceneIndex:number;at:number}> {
  return play.scenes.flatMap((scene,sceneIndex)=>{
    const times=[...(scene.contacts||[]),...(scene.visualStaging?.contacts||[]),...(scene.visualStaging?.reaches||[])]
      .map(c=>(c.start+c.end)/2);
    // A missing action has no contact to sample. Cover the authored action
    // intervals too, retaining overview/hold frames that already cover them.
    const covered=[.2,.55,.95,...times];
    const beats=(scene.beats||[]).filter(b=>Number.isFinite(b.at)&&b.at>=0&&b.at<1).sort((a,b)=>a.at-b.at);
    beats.forEach((beat,index)=>{
      const end=beats[index+1]?.at??1;
      const at=(beat.at+end)/2;
      if(!beat.action?.trim()||end<=beat.at||covered.some(t=>Math.abs(t-at)<(end-beat.at)*.25))return;
      times.push(at);covered.push(at);
    });
    return [...new Set(times)].map(at=>({sceneIndex,at}));
  });
}
let queue:Promise<unknown>=Promise.resolve();
export function renderShadowRehearsal(input:{directory:string;html:string;styles:string;script:string;assets:Record<string,string>;sceneCount:number;sceneIndices?:number[];extraShots?:Array<{sceneIndex:number;at:number}>;view?:'layout'|'delivery'}):Promise<RehearsalShot[]> {
  const run=queue.catch(()=>{}).then(async()=>{
    await mkdir(input.directory,{recursive:true});
    const assets=await Promise.all(Object.entries(input.assets).sort().map(async([url,path])=>{
      const file=await stat(path);return [url,path,file.size,file.mtimeMs];
    }));
    const fingerprint=createHash('sha256').update(JSON.stringify({...input,assets})).digest('hex');
    const indices=input.sceneIndices??Array.from({length:input.sceneCount},(_,i)=>i);
    const shotsRequested=[...new Map([...indices.flatMap(sceneIndex=>[.2,.55,.95].map(at=>({sceneIndex,at}))),...(input.extraShots||[]).filter(s=>indices.includes(s.sceneIndex))].map(s=>[`${s.sceneIndex}:${s.at}`,s])).values()];
    const fingerprintPath=join(input.directory,'fingerprint.txt');
    try {
      if(await readFile(fingerprintPath,'utf8')===fingerprint) {
        const cached=JSON.parse(await readFile(join(input.directory,'rehearsal.json'),'utf8')) as RehearsalShot[];
        if(cached.length===shotsRequested.length) {
          await Promise.all(cached.map(s=>stat(s.screenshot)));
          return cached;
        }
      }
    } catch { /* Re-render only when the exact successful rehearsal is unavailable. */ }
    await Promise.all([writeFile(join(input.directory,'index.html'),input.html),writeFile(join(input.directory,'styles.css'),input.styles),writeFile(join(input.directory,'script.js'),input.script)]);
    const path=join(input.directory,'request.json');
    await writeFile(path,JSON.stringify({directory:input.directory,assets:input.assets,shots:shotsRequested,view:input.view||'layout'}));
    await new Promise<void>((resolve,reject)=>{
      const child=spawn(process.execPath,['--max-old-space-size=192',join(process.cwd(),'deploy/render-shadow-rehearsal.mjs'),path],{stdio:['ignore','ignore','pipe'],detached:true});
      let error='';
      child.stderr.on('data',chunk=>{error=(error+chunk.toString()).slice(-3000);});
      let timedOut=false;
      let forceStop:ReturnType<typeof setTimeout>|undefined;
      const timer=setTimeout(()=>{
        timedOut=true;
        if(child.pid)try{process.kill(-child.pid,'SIGTERM');}catch{}
        // Chromium closes on SIGTERM, but its Node parent can retain open
        // handles. Keep the render queue occupied until that worker exits.
        forceStop=setTimeout(()=>{if(child.pid)try{process.kill(-child.pid,'SIGKILL');}catch{}},3_000);
      },Math.max(180_000,shotsRequested.length*4_000));
      child.on('error',e=>{clearTimeout(timer);clearTimeout(forceStop);reject(e);});
      child.on('close',code=>{
        clearTimeout(timer);clearTimeout(forceStop);
        if(timedOut)reject(new Error('皮影实际排演渲染超时'));
        else if(code===0)resolve();
        else reject(new Error(`皮影排演无法渲染：${error||code}`));
      });
    });
    const shots=JSON.parse(await readFile(join(input.directory,'rehearsal.json'),'utf8')) as RehearsalShot[];
    await writeFile(fingerprintPath,fingerprint);
    return shots;
  });
  queue=run;
  return run;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm,stat} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';

test('a timed-out renderer that ignores graceful termination exits before the queue releases',async()=>{
 const root=await mkdtemp(join(tmpdir(),'shadow-worker-'));
 try{
  await mkdir(join(root,'deploy'));
  await writeFile(join(root,'deploy/render-shadow-rehearsal.mjs'),`import fs from 'node:fs';fs.writeFileSync(${JSON.stringify(join(root,'worker.pid'))},String(process.pid));process.on('SIGTERM',()=>{});setInterval(()=>{},1000);`);
  const source=await readFile(new URL('../shadow-workflow/rehearsal.ts',import.meta.url),'utf8');
  const executable=stripTypeScriptTypes(source).replace(/^import .*;\n/gm,'').replace(/export /g,'');
  const render=vm.runInNewContext(`${executable};renderShadowRehearsal`,{
   spawn,writeFile,readFile,mkdir,stat,createHash,join,
   process:{execPath:process.execPath,cwd:()=>root,kill:process.kill.bind(process)},
   setTimeout:(fn,ms)=>setTimeout(fn,ms===3000?100:300),clearTimeout,
  });
  await assert.rejects(render({directory:join(root,'frames'),html:'',styles:'',script:'',assets:{},sceneCount:1}),/皮影实际排演渲染超时/);
  const pid=Number(await readFile(join(root,'worker.pid'),'utf8'));
  assert.throws(()=>process.kill(pid,0),{code:'ESRCH'});
 }finally{await rm(root,{recursive:true,force:true});}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import { pollDelivery } from '../src/delivery-client.ts';

const source=await readFile(new URL('../src/main.ts',import.meta.url),'utf8');
const parsed=ts.createSourceFile('main.ts',source,ts.ScriptTarget.Latest,true);
const names=['requestShadowPlay','restoreRealmHubState'];
const declarations=names.map(name=>parsed.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text===name));
assert.ok(declarations.every(Boolean),'exercise the real production functions');
const executable=ts.transpileModule(declarations.map(node=>node.getText(parsed)).join('\n'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None},
}).outputText;
const blankGlobals=Object.fromEntries(parsed.statements.filter(ts.isVariableStatement).flatMap(node=>
  node.declarationList.declarations.filter(d=>ts.isIdentifier(d.name)).map(d=>[d.name.text,undefined])));
const flush=()=>new Promise(setImmediate);
const input={query:'焚琴煮鹤',sourceResolution:{canonicalText:'杀风景：清泉濯足，花上晒裈。'}};
const completed={shadow:{experienceUrl:'/shadow/story/finished/',roles:[{id:'a'}],scenes:[{id:'1'}]}};
const response=value=>new Response(JSON.stringify(value),{status:200});

function harness(poll) {
  const scope={...blankGlobals,Error,AbortController,URL,JSON,Date,Array,Boolean,Number,Object,Set,
    window:{setTimeout,clearTimeout,location:{href:'https://example.test/dianjing-live/'}},
    currentQuery:input.query,sourceResolution:input.sourceResolution,requestId:1,
    shadowJobId:'saved',orchestrationTaskId:'task',shadowFlowStatus:'error',phase:'organizing',visitedModes:new Set(),
    pollDelivery:poll,apiUrl:p=>`/api/${p}`,
    startEstimateTimer(){},saveRealmHubState(){},renderBackground(){},render(){},
    markFinished(mode){scope.finished=mode;},warmShadowPlayback:async()=>{},
    normalizedSourceResolution:value=>value,consumeCompletedRealm:()=>'',liveAssetReceipt:()=>({}),
    clearRealmHubState(){throw new Error('valid snapshot must not be cleared');},
  };
  vm.createContext(scope);vm.runInContext(executable,scope);
  return scope;
}

test('shadow production remains attached past 20 minutes and accepts late completion',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let finish,signal,options;
  const state=harness(async(_url,_body,s,_delay,_progress,o)=>{signal=s;options=o;return new Promise(resolve=>finish=resolve);});
  const task=state.requestShadowPlay(input,1);
  t.mock.timers.tick(21*60*1000);
  assert.equal(signal.aborted,false);
  assert.equal(state.shadowFlowStatus,'loading');
  assert.equal(options.maxConnectionFailures,Infinity);
  finish(completed);await task;
  assert.equal(state.shadowFlowStatus,'ready');assert.equal(state.finished,'shadow');
});

test('restoring a stale timeout reconciles with the server and persists the completed work',async()=>{
  const calls=[];
  const state=harness((...args)=>{
    args[5].fetcher=async(url,init)=>{calls.push([url,init.method||'GET']);return response({jobId:'saved',status:'complete',result:completed});};
    return pollDelivery(...args);
  });
  const saved={savedAt:1,currentQuery:input.query,story:{...input,title:'杀风景',imageUrl:'/existing.webp'},
    storyCompiled:true,sourceResolution:input.sourceResolution,sourceConfirmationStatus:'confirmed',
    singleFlowStatus:'ready',sceneImageStatus:'ready',bookFlowStatus:'ready',shlReferenceStatus:'ready',
    shadowFlowStatus:'error',shadowFlowError:'本次皮影请求超时，已完成的分幕已保留',shadowJobId:'saved',orchestrationTaskId:'task'};
  assert.equal(state.restoreRealmHubState(JSON.stringify(saved)),true);
  await flush();
  assert.deepEqual(calls,[['/api/shadow/workflow/jobs/saved','GET']]);
  assert.equal(state.shadowFlowStatus,'ready');assert.equal(state.shadowFlowError,'');
  assert.equal(state.shadowPlay.experienceUrl,completed.shadow.experienceUrl);
});

test('manual continuation keeps the existing job id',async()=>{
  let received;
  const state=harness(async(...args)=>{received=args[5];return completed;});
  await state.requestShadowPlay(input,1,true);
  assert.equal(received.resumeJobId,'saved');assert.equal(received.restartFailed,true);
  assert.equal(state.shadowFlowStatus,'ready');
});

test('transport loss stays loading and retries the same job; confirmed failures stay visible',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});let calls=0;
  const state=harness(async(...args)=>{
    assert.equal(args[5].resumeJobId,'saved');
    if(calls++===0)throw new TypeError('Failed to fetch');
    return completed;
  });
  await state.requestShadowPlay(input,1);
  assert.equal(state.shadowFlowStatus,'loading');assert.equal(state.shadowFlowError,'');
  t.mock.timers.tick(5000);await flush();
  assert.equal(state.shadowFlowStatus,'ready');assert.equal(calls,2);
  const failed=harness(async()=>{throw Object.assign(new Error('invalid performance'),{name:'DeliveryJobFailure'});});
  await failed.requestShadowPlay(input,1);
  assert.equal(failed.shadowFlowStatus,'error');assert.equal(failed.shadowFlowError,'invalid performance');
  assert.equal(failed.shadowRecoveryTimer,undefined);
});

test('cancelling a replaced request cannot overwrite the current task with an error',async()=>{
  let fail;
  const state=harness(async()=>new Promise((_resolve,reject)=>fail=reject));
  const task=state.requestShadowPlay(input,1);
  state.shadowController.abort();
  state.shadowFlowStatus='ready';
  fail(new DOMException('Aborted','AbortError'));await task;
  assert.equal(state.shadowFlowStatus,'ready');assert.equal(state.shadowFlowError,'');
});

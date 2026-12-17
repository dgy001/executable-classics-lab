import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { handleEvidenceApi } from '../evidence-api.ts';
import { hongmenStory } from '../src/data.ts';

test('current saved work shares its shadow job and reloads as a read-only dossier', async () => {
 const directory=await mkdtemp(join(tmpdir(),'dianjing-evidence-'));
 const snapshot={currentQuery:'鸿门宴',story:hongmenStory,storyCompiled:true,storyCompileStatus:'ready',sceneImageStatus:'ready',singleFlowStatus:'ready',shadowFlowStatus:'loading',bookFlowStatus:'ready',shlReferenceStatus:'idle',sourceResolutionStatus:'ready',sourceConfirmationStatus:'confirmed',visitedModes:[],bookArtifacts:[],bookSourceQuotes:[],shadowJobId:'existing-shadow-job',shadowWorkflowMessage:'正在制作人物'};
 async function send(method,path,payload){
  const request=Readable.from(payload?[JSON.stringify(payload)]:[]);request.method=method;request.headers={};
  let output;const response={statusCode:200,setHeader(){},end(data){output=JSON.parse(data);}};
  await handleEvidenceApi(request,response,path,directory);
  return {status:response.statusCode,body:output};
 }
 try {
  const saved=await send('POST','/api/evidence',{snapshot});
  assert.equal(saved.status,201,JSON.stringify(saved.body));
  const read=await send('GET','/api/evidence/'+saved.body.id);
  assert.equal(read.status,200);
  assert.equal(read.body.snapshot.shadowJobId,'existing-shadow-job');
  assert.equal(read.body.snapshot.shadowWorkflowMessage,'正在制作人物');
  assert.equal(read.body.snapshot.evidenceReadOnly,true);
  const rejected=await send('POST','/api/evidence',{snapshot:{...snapshot,apiKey:'not-allowed'}});
  assert.equal(rejected.status,400);
 } finally { await rm(directory,{recursive:true,force:true}); }
});

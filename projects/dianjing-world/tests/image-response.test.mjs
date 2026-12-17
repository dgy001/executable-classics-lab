import test from 'node:test';
import assert from 'node:assert/strict';
import { readImageResponse } from '../image-response.ts';
const image=Buffer.from('final-image');
const event=value=>'data: '+JSON.stringify(value)+'\r\n\r\n';
const stream=body=>new Response(body,{headers:{'content-type':'text/event-stream'}});
test('keepalives and partial previews cannot replace the final generated image',async()=>{
 const body=event({type:'keepalive'})+event({type:'image_generation.partial_image',b64_json:Buffer.from('preview').toString('base64')})+event({type:'image_generation.completed',b64_json:image.toString('base64')});
 assert.deepEqual(await readImageResponse(stream(body)),image);
});
test('a disconnected stream with only a preview is a failure',async()=>{
 await assert.rejects(readImageResponse(stream(event({type:'image_generation.partial_image',b64_json:'cHJldmlldw=='}))),/未收到完整图像/);
});
test('image edits and older JSON providers both retain final results',async()=>{
 assert.deepEqual(await readImageResponse(stream(event({type:'image_edit.completed',b64_json:image.toString('base64')}))),image);
 assert.deepEqual(await readImageResponse(new Response(JSON.stringify({data:[{b64_json:image.toString('base64')}]}))),image);
});
test('a proxy may label a completed image-edit JSON body as SSE',async()=>{
 assert.deepEqual(await readImageResponse(stream(JSON.stringify({data:[{b64_json:image.toString('base64')}]}))),image);
});
test('gateway and stream errors remain visible',async()=>{
 await assert.rejects(readImageResponse(new Response('gateway timeout',{status:504})),/504/);
 await assert.rejects(readImageResponse(stream(event({type:'error',message:'upstream failed'}))),/upstream failed/);
});

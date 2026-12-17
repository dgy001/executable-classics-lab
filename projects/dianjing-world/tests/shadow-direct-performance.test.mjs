import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
let directory, api;
before(async()=>{
 directory=await mkdtemp(join(tmpdir(),'direct-performance-test-'));
 const path=join(directory,'module.mjs');
 await build({entryPoints:['shadow-workflow/direct-performance.ts'],outfile:path,bundle:true,platform:'node',format:'esm'});
 api=await import(pathToFileURL(path));
});
after(()=>rm(directory,{recursive:true,force:true}));
const valid='<!doctype html><html><head></head><body><script>window.shadowPlay={duration:3,render:t=>({subtitle:String(t),sceneTitle:"幕"})};</script></body></html>';
test('truncated or syntactically broken model output is rejected before publication',()=>{
 assert.equal(api.parsePerformanceHtml('```html\n'+valid+'\n```'),valid);
 assert.throws(()=>api.parsePerformanceHtml(valid.slice(0,-7)),/未输出完整/);
 assert.throws(()=>api.parsePerformanceHtml(valid.replace('duration:3','duration:')),SyntaxError);
 assert.throws(()=>api.parsePerformanceHtml(valid.replace('<script>','<script src="remote.js">')),/内联/);
});
test('a model document or title cannot break out of the sandboxed player through script markup',()=>{
 const html=api.performancePlayer(valid,'</title><script>throw 1</script>','/?x=" onerror="bad');
 assert.match(html,/sandbox="allow-scripts"/);
 assert.match(html,/&lt;\/title&gt;/);
 const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
 assert.equal(scripts.length,2);
 for(const [,source] of scripts) assert.doesNotThrow(()=>new Script(source));
});

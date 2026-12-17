import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {shadowRuntimeVersion} from '../shadow-workflow/runtime-version.ts';

test('player migration compares the installed runtime, including future releases',async()=>{
  const master=await readFile(new URL('../shadow-runtime-master.js',import.meta.url),'utf8');
  const current=shadowRuntimeVersion(master);
  assert.ok(current);
  assert.equal(shadowRuntimeVersion(`const DATA={};\n${master}`),current);
  assert.notEqual(shadowRuntimeVersion('const RUNTIME_CONTRACT="shadow-runtime-v77-authored-leg-poses";'),current);
  const future=master.replace(current,'shadow-runtime-v999-next');
  assert.equal(shadowRuntimeVersion(future),'shadow-runtime-v999-next');
  assert.equal(shadowRuntimeVersion('const DATA={};'),undefined);
  const config=await readFile(new URL('../vite.config.ts',import.meta.url),'utf8');
  assert.ok(config.includes('runtime=${runtimeVersion}'));
  assert.ok(config.includes('shadowRuntimeVersion(script) !== runtimeVersion'));
  assert.doesNotMatch(config,/shadow-runtime-v\d+/,'migration and HTML must not retain a manually maintained version');
});

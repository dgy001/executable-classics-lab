import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
const source=await readFile(new URL('../vite.config.ts',import.meta.url),'utf8');
const ast=ts.createSourceFile('vite.config.ts',source,ts.ScriptTarget.Latest,true);
function load(name,extra={}){
 const fn=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text===name);
 const code=ts.transpileModule(fn.getText(ast),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 return vm.runInNewContext(code+';'+name,{join,shadowAssetDirectory:'/assets',shadowCacheDirectory:'/cache',mkdir:async()=>{},readFile:async()=>{throw Error('ENOENT')},writeFile:async()=>assert.fail('must preserve incomplete state'),basicShadowImage:async()=>assert.fail('no fabricated asset'),...extra});
}
test('failed scenery generation stays resumable instead of publishing a local replacement',async()=>{
 await assert.rejects(load('auditedShadowAsset')('key','stage','river',async()=>{throw Error('upstream 504')}),/upstream 504/);
});
test('failed character generation does not become a completed generic puppet',async()=>{
 await assert.rejects(load('buildShadowSkinAsset',{callShadowImage:async()=>{throw Error('upstream 504')}})('key','prompt','1024x1536','rig.png',{id:'child',name:'child'},{templateId:'prebuilt'}),/upstream 504/);
});

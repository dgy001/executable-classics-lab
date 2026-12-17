import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import { panSceneFrame, sceneFramePoint } from '../src/scene-layout.ts';
const code=ts.transpileModule((await readFile(new URL('../src/scene-pan.ts',import.meta.url),'utf8')).replace(/^import[^\n]+\n/,'').replace('export function','function'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
class ElementStub { constructor(blocked=false){this.blocked=blocked;} closest(){return this.blocked?this:null;} }
function setup(){
 const handlers=new Map(),classes=new Set(),captures=new Set(),frames=[];
 const frame={x:-300,y:0,width:1460,height:822};
 const root={clientWidth:855,clientHeight:822,classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)},
   addEventListener:(n,f)=>handlers.set(n,[...(handlers.get(n)||[]),f]),setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)};
 const bind=vm.runInNewContext(code+'\nbindScenePan',{Element:ElementStub,Math,panSceneFrame});
 bind(root,()=>({...frame}),f=>frames.push(f));
 const send=(type,props={})=>{const e={isPrimary:true,button:0,pointerId:1,clientX:200,clientY:200,target:new ElementStub(),detail:1,prevented:false,stopped:false,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},...props};for(const h of handlers.get(type)||[])h(e);return e;};
 return {send,frames,classes,captures,frame};
}
test('a normal tap still clicks the person without moving the painting',()=>{
 const s=setup();s.send('pointerdown');s.send('pointermove',{clientX:203});s.send('pointerup');
 assert.equal(s.send('click').prevented,false);assert.equal(s.frames.length,0);
});
test('dragging follows the pointer, keeps hotspots aligned and suppresses the release click',()=>{
 const s=setup();s.send('pointerdown');s.send('pointermove',{clientX:320});
 assert.equal(s.frames[0].x,-180);assert.equal(s.classes.has('is-dragging'),true);
 const before=sceneFramePoint(s.frame,855,822,44,44),after=sceneFramePoint(s.frames[0],855,822,44,44);
 assert.ok(Math.abs((after.x-before.x)*855/100-120)<1e-8);
 s.send('pointermove',{clientX:340});assert.equal(s.frames[1].x,-160,'distance is measured from drag start');
 s.send('pointerup');assert.equal(s.classes.has('is-dragging'),false);assert.equal(s.captures.size,0);
 assert.equal(s.send('click').stopped,true);
 s.send('pointerdown');s.send('pointerup');assert.equal(s.send('click').prevented,false);
});
test('touch cancellation releases the drag and a new gesture works',()=>{
 const s=setup();s.send('pointerdown',{pointerId:2,pointerType:'touch'});s.send('pointermove',{pointerId:2,clientX:160});
 s.send('pointercancel',{pointerId:2});assert.equal(s.classes.size,0);assert.equal(s.captures.size,0);
 s.send('pointerdown',{pointerId:3});s.send('pointermove',{pointerId:3,clientX:270});assert.equal(s.frames.length,2);
});
test('card scrolling and other controls never start a picture drag',()=>{
 const s=setup();s.send('pointerdown',{target:new ElementStub(true)});s.send('pointermove',{clientX:350});assert.equal(s.frames.length,0);
});
test('dragging past either boundary cannot expose empty space',()=>{
 const frame={x:-300,y:0,width:1460,height:822};
 assert.deepEqual(panSceneFrame(frame,855,822,2000,2000),{...frame,x:0,y:0});
 assert.deepEqual(panSceneFrame(frame,855,822,-2000,-2000),{...frame,x:-605,y:0});
});

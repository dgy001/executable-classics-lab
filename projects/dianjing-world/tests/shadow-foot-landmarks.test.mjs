import test from'node:test';import assert from'node:assert/strict';
import{soleLandmarks}from'../shadow-workflow/foot-landmarks.ts';
test('sole endpoints follow opaque shoe pixels instead of the complete shin box or detached dirt',()=>{
 const width=80,height=120,data=new Uint8Array(width*height*4),owned=new Set();
 const fill=(x0,y0,w,h)=>{for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){let p=y*width+x;data[p*4+3]=255;owned.add(p);}};
 fill(45,30,10,70);fill(25,95,35,10);
 data[(119*width+2)*4+3]=255;
 const result=soleLandmarks(data,width,height,4,30,p=>owned.has(p));
 assert.ok(result.toe.x>=25&&result.toe.x<35);assert.ok(result.heel.x>50&&result.heel.x<60);
 assert.ok(result.toe.y>=95&&result.toe.y<=104);assert.equal(result.toe.y,result.heel.y);
 for(const p of Object.values(result))assert.equal(data[(p.y*width+p.x)*4+3],255);
 assert.equal(soleLandmarks(new Uint8Array(data.length),width,height,4,30,()=>true),undefined);
});

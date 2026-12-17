import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutSceneArtwork, sceneFramePoint, sceneMarker } from '../src/scene-layout.ts';
const roles=[{x:80.75,y:41.5},{x:44.25,y:44},{x:19.25,y:47}];
const ratio=1672/941;
for(const [width,height] of [[678,822],[390,844],[855,822],[900,1000],[1440,900],[1920,1080]]){
 test(`painting fills ${width} × ${height}; cropped characters retain reachable entrances`,()=>{
   const frame=layoutSceneArtwork(width,height,ratio,roles);
   assert.ok(frame.x<=0&&frame.y<=0);
   assert.ok(frame.x+frame.width>=width-1e-8&&frame.y+frame.height>=height-1e-8);
   assert.ok(Math.abs(frame.width/frame.height-ratio)<1e-8);
   for(const role of roles){
     const point=sceneFramePoint(frame,width,height,role.x,role.y),marker=sceneMarker(point,width,height);
     assert.ok(marker.x*width/100>=31.99&&marker.x*width/100<=width-31.99);
     assert.ok(marker.y*height/100>=91.99&&marker.y*height/100<=height-149.99);
     const selected=layoutSceneArtwork(width,height,ratio,roles,role);
     const focused=sceneFramePoint(selected,width,height,role.x,role.y);
     assert.ok(focused.x>5&&focused.x<95,'selecting an edge entrance brings its person into view');
   }
 });
}
test('edge entrances show direction, and visible hotspots keep their actual position',()=>{
 assert.equal(sceneMarker({x:-16,y:47},678,822).edge,'left');
 assert.equal(sceneMarker({x:116,y:42},678,822).edge,'right');
 assert.deepEqual(sceneMarker({x:38,y:44},678,822),{x:38,y:44,edge:''});
});
test('a portrait painting still fills the viewport without distorting its aspect ratio',()=>{
 const frame=layoutSceneArtwork(855,822,2/3,roles,roles[0]);
 assert.ok(frame.width>=855&&frame.height>=822);
 assert.ok(Math.abs(frame.width/frame.height-2/3)<1e-8);
});

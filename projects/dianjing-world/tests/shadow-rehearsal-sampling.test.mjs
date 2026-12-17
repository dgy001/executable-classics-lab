import test from 'node:test';
import assert from 'node:assert/strict';
import {interactionRehearsalShots} from '../shadow-workflow/rehearsal.ts';

test('a catch removed by staging is still inspected during its original hold, not just before and after',()=>{
 const shots=interactionRehearsalShots({scenes:[{contacts:[{start:.76,end:.9}],visualStaging:{contacts:[{start:.86,end:1}],reaches:[{start:.4,end:.5}]}}]});
 assert.ok(shots.some(s=>s.sceneIndex===0&&s.at>.76&&s.at<.9));
 assert.ok(shots.some(s=>s.at>.86&&s.at<1));
 assert.ok(shots.some(s=>s.at>.4&&s.at<.5));
 assert.deepEqual(interactionRehearsalShots({scenes:[{}]}),[]);
});

test('a core action without any authored contact still receives an actual frame',()=>{
 const shots=interactionRehearsalShots({scenes:[{beats:[
  {at:.16,action:'准备工具'},{at:.3,action:'将工具贴到操作对象'},
  {at:.43,action:'举起工具检查'},{at:.56,action:'放回原处'},
 ]}]});
 assert.ok(shots.some(s=>s.at>.3&&s.at<.43));
 assert.ok(shots.every(s=>s.sceneIndex===0));
 assert.equal(shots.filter(s=>s.at>.16&&s.at<.3).length,0,'20% overview already covers preparation');
 assert.ok(shots.some(s=>s.at>.48&&s.at<.51),'a late overview is not a substitute for the action midpoint');
});

test('a reach midpoint near the end of a beat cannot hide its core action',()=>{
 const shots=interactionRehearsalShots({scenes:[{beats:[{at:.3,action:'measure'},{at:.43,action:'lift'}],visualStaging:{reaches:[{start:.12,end:.71}]}}]});
 assert.ok(shots.some(s=>Math.abs(s.at-.365)<1e-8));
});

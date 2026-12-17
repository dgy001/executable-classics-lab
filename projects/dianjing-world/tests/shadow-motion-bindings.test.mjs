import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { rigPartMotionFactor, resolveRigChannelBindings } from '../shadow-workflow/rig-motion.ts';

test('an authored knee angle controls only the knee, independently of the walking hip channel',()=>{
 const parts=[{id:'torso',parentId:null,legacyJoint:'root',jointId:'torso'},
  {id:'thigh',parentId:'torso',legacyJoint:'ll',jointId:'left-hip'},
  {id:'shin',parentId:'thigh',legacyJoint:'ll',jointId:'left-knee'}];
 assert.deepEqual(resolveRigChannelBindings(parts,'left-hip'),[{partId:'thigh',factor:1}]);
 assert.deepEqual(resolveRigChannelBindings(parts,'left-knee'),[{partId:'shin',factor:1}]);
 assert.equal(resolveRigChannelBindings(parts,'ll').length,2);
});

test('four-legged and many-legged animals drive every declared limb, independent of names', () => {
  for (const count of [2,4,8]) {
    const parts=[{id:'shell',parentId:null,legacyJoint:'root'}];
    for (let i=0;i<count;i++) {
      parts.push({id:`limb-${i}`,parentId:'shell',legacyJoint:'front'});
      parts.push({id:`tip-${i}`,parentId:`limb-${i}`,legacyJoint:'front'});
    }
    const bindings=resolveRigChannelBindings(parts,'front');
    assert.equal(bindings.length,count*2);
    for(let i=0;i<count;i++) {
      assert.equal(bindings.find(p=>p.partId===`limb-${i}`).factor,1);
      assert.equal(bindings.find(p=>p.partId===`tip-${i}`).factor,-.72);
    }
  }
});

test('head accessories follow the head without multiplying the turn; root and absent limbs are not invented', () => {
  const parts=[{id:'body',parentId:null,legacyJoint:'root'},
    {id:'head',parentId:'body',legacyJoint:'head'},
    {id:'crown',parentId:'head',legacyJoint:'head'},
    {id:'tail',parentId:'body',legacyJoint:'tail'}];
  assert.deepEqual(resolveRigChannelBindings(parts,'head'),[{partId:'head',factor:1},{partId:'crown',factor:0}]);
  assert.deepEqual(resolveRigChannelBindings(parts,'front'),[]);
  assert.deepEqual(resolveRigChannelBindings(parts,'root'),[]);
});

test('embedded standalone helpers execute identically to the pose renderer for arbitrary chains', () => {
  const parts=[{id:'root',parentId:null,legacyJoint:'root'},
    {id:'thigh',parentId:'root',legacyJoint:'ll'},
    {id:'foot',parentId:'thigh',legacyJoint:'ll'},
    {id:'tail-base',parentId:'root',legacyJoint:'tail'},
    {id:'tail-tip',parentId:'tail-base',legacyJoint:'tail'}];
  const result=vm.runInNewContext(`const rigPartMotionFactor=${rigPartMotionFactor.toString()}; const resolveRigChannelBindings=${resolveRigChannelBindings.toString()}; JSON.stringify(['ll','tail'].map(c=>resolveRigChannelBindings(${JSON.stringify(parts)},c)));`);
  assert.deepEqual(JSON.parse(result),['ll','tail'].map(c=>resolveRigChannelBindings(parts,c)));
});

test('deep authored knee poses survive playback while legacy walking and custom rigs retain their ranges',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {reachJointRange}=await import('../shadow-workflow/reach-kinematics.ts');
 const runtime=await readFile(new URL('../shadow-runtime-master.js',import.meta.url),'utf8');
 const start=runtime.indexOf('  function motionFrames('),end=runtime.indexOf('\n  const actionById',start);
 const frames=vm.runInNewContext(`${runtime.slice(start,end)};motionFrames`,{reachJointRange});
 const authored=(joint,angle,templateId,max)=>frames({joint,frames:[{offset:0,transform:`rotate(${angle}deg)`,opacity:1},{offset:1,transform:`rotate(${angle}deg)`,opacity:1}]},{dataset:{minRotation:String(-max),maxRotation:String(max)}},1,true,templateId)[0].transform;
 assert.equal(authored('left-knee',115,'prebuilt-human-civil-v2',72),'rotate(115deg)');
 assert.equal(authored('right-hip',105,'prebuilt-human-civil-v2',58),'rotate(105deg)');
 assert.equal(authored('ll',105,'prebuilt-human-civil-v2',58),'rotate(58deg)');
 assert.equal(authored('left-knee',115,'custom-human',72),'rotate(72deg)');
});

test('a repaired exit cannot make an inherited head or leg fade before the whole puppet',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {reachJointRange}=await import('../shadow-workflow/reach-kinematics.ts');
 const runtime=await readFile(new URL('../shadow-runtime-master.js',import.meta.url),'utf8');
 const start=runtime.indexOf('  function motionFrames('),end=runtime.indexOf('\n  const actionById',start);
 const frames=vm.runInNewContext(`${runtime.slice(start,end)};motionFrames`,{reachJointRange,safeRootTransform:value=>value});
 const track=joint=>({joint,frames:[{offset:0,transform:'rotate(0deg)',opacity:1},{offset:.95,transform:'rotate(0deg)',opacity:0},{offset:1,transform:'rotate(0deg)',opacity:0}]});
 const target={dataset:{minRotation:'-90',maxRotation:'90'}};
 for(const joint of ['head','lu','left-knee'])assert.equal(frames(track(joint),target)[1].opacity,1);
 assert.equal(frames(track('root'),target)[1].opacity,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {applyPropStates,PROP_STATE_VERSION} from '../shadow-workflow/prop-states.ts';

const scene=()=>({props:['leaf'],cast:[{roleId:'farmer'}],propTracks:[{propId:'leaf',frames:[{offset:0,transform:'none'},{offset:1,transform:'translateY(-2%)'}]}],performance:{phrases:[{propId:'leaf',action:'inspect'},{propId:'',action:'return'}]}});
const play=()=>({props:[{id:'leaf',name:'叶',prompt:'完整叶片',ownerRoleId:'stage',attachTo:'stage',scale:.3}],scenes:[scene(),scene(),scene()]});
const variant={sourcePropId:'leaf',name:'枯叶',prompt:'同一片叶已经干枯',sceneIndices:[1,2]};
test('a persistent consequence uses one new image and preserves existing ownership and motion',()=>{
  const original=play(),result=applyPropStates(original,{variants:[variant]});
  assert.equal(result.propStateVersion,PROP_STATE_VERSION);
  assert.equal(result.props.length,2);
  assert.equal(result.props[1].sourcePropId,'leaf');
  assert.equal(result.props[1].ownerRoleId,'stage');
  assert.deepEqual(result.scenes[0],original.scenes[0]);
  for(const s of result.scenes.slice(1)) {
    assert.deepEqual(s.props,['leaf-state-1']);
    assert.equal(s.propTracks[0].propId,'leaf-state-1');
    assert.deepEqual(s.propTracks[0].frames,original.scenes[1].propTracks[0].frames);
    assert.deepEqual(s.performance.phrases.map(p=>p.propId),['leaf-state-1','']);
  }
  assert.equal(original.props.length,1);
  assert.deepEqual(original.scenes[1].props,['leaf']);
});
test('missing state assets cannot inject props into other scenes or conflict',()=>{
  assert.throws(()=>applyPropStates(play(),{variants:[{...variant,sourcePropId:'absent'}]}),/不存在/);
  assert.throws(()=>applyPropStates(play(),{variants:[{...variant,sceneIndices:[9]}]}),/不属于/);
  assert.throws(()=>applyPropStates(play(),{variants:[variant,variant]}),/状态冲突/);
  const staged=play();staged.scenes[1].visualStaging={};
  assert.throws(()=>applyPropStates(staged,{variants:[variant]}),/排演前/);
  assert.deepEqual(applyPropStates(play(),{variants:[]}).scenes,play().scenes);
});
test('multiple interacting objects reuse images and retain each object across appearance changes',()=>{
 const original=play();
 const result=applyPropStates(original,{variants:[variant],copies:[{propId:'leaf',count:3,sceneIndices:[0,1,2]}]});
 assert.deepEqual(result.scenes[0].props,['leaf','leaf-copy-2','leaf-copy-3']);
 assert.deepEqual(result.scenes[1].props,['leaf-state-1','leaf-state-1-copy-2','leaf-state-1-copy-3']);
 assert.deepEqual(result.scenes[1].props,result.scenes[2].props);
 assert.equal(result.props.find(p=>p.id==='leaf-state-1-copy-2').assetSourcePropId,'leaf-state-1');
 assert.equal(result.scenes[1].propTracks.length,3);
 assert.equal(original.scenes[0].props.length,1);
 assert.throws(()=>applyPropStates(play(),{variants:[],copies:[{propId:'leaf',count:3,sceneIndices:[8]}]}),/不属于/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { applySharedStageScales, propReleaseNeeded } from '../shadow-workflow/stage-scales.ts';
test('the same character retains its scale through all scenes at a location', () => {
  const input = {scenes:[{settingId:'well',cast:[{roleId:'frog',size:25,x:42},{roleId:'tadpole',size:32,x:62}]},{settingId:'well',cast:[{roleId:'frog',size:13,x:46}]},{settingId:'sea',cast:[]}]};
  const result = applySharedStageScales(input,[{settingId:'well',roleId:'frog',size:22},{settingId:'well',roleId:'tadpole',size:6}]);
  assert.equal(result.scenes[0].cast[0].size,22);
  assert.equal(result.scenes[1].cast[0].size,22);
  assert.equal(result.scenes[0].cast[1].size,6);
  assert.equal(result.scenes[1].cast[0].x,46);
  assert.equal(input.scenes[0].cast[0].size,25);
  assert.throws(()=>applySharedStageScales(input,[{settingId:'well',roleId:'frog',size:20}]),/一一对应/);
});
test('an explicitly released prop needs an independent trajectory, while a held or stage object does not', () => {
  const prop = {id:'sword',name:'剑',attachTo:'rf'};
  assert.equal(propReleaseNeeded(prop,[{propId:'sword',action:'佩剑越过船舷向下翻坠。'}]),true);
  assert.equal(propReleaseNeeded(prop,[{propId:'sword',action:'楚人扶稳剑柄，避免剑掉入水中。'}]),false);
  assert.equal(propReleaseNeeded(prop,[{propId:'other',action:'剑掉入水中。'}]),false);
  assert.equal(propReleaseNeeded({...prop,attachTo:'stage'},[{propId:'sword',action:'剑掉入水中。'}]),false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSceneContacts } from '../shadow-workflow/stage-contacts.ts';

const cast = ['bird', 'clam', 'fisher'];
const anchors = new Map(cast.map(id => [id, ['body', 'mouth', 'right-hand']]));
const link = (followerRoleId, targetRoleId, start = 0, end = 1) => ({followerRoleId, targetRoleId, followerAnchor:'mouth', targetAnchor:'body', start, end});
test('a clamped bird follows a clam when the fisher lifts it, independent of ordering', () => {
  assert.doesNotThrow(() => validateSceneContacts([link('bird', 'clam'), link('clam', 'fisher', .4, 1)], cast, anchors));
});
test('impossible concurrent pulls and cycles are rejected, later handoffs remain valid', () => {
  assert.throws(() => validateSceneContacts([link('bird','clam'), link('bird','fisher',.4,1)], cast, anchors), /同时被两处/);
  assert.throws(() => validateSceneContacts([link('bird','clam'), link('clam','fisher'), link('fisher','bird')], cast, anchors), /形成循环/);
  assert.doesNotThrow(() => validateSceneContacts([link('bird','clam',0,.5), link('clam','bird',.5,1)], cast, anchors));
});
test('contacts cannot invent a missing part or reference an absent actor', () => {
  assert.throws(() => validateSceneContacts([{...link('bird','clam'), followerAnchor:'left-wing'}], cast, anchors), /不存在的身体挂点/);
  assert.throws(() => validateSceneContacts([link('bird','absent')], cast, anchors), /真实人物/);
});

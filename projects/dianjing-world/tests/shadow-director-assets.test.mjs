import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectStagePropConflicts, applyDirectorAssetRepair } from '../shadow-workflow/director-assets.ts';

const boat = {id:'boat',name:'渡船',ownerRoleId:'stage',attachTo:'stage'};
const sword = {id:'sword',name:'剑',ownerRoleId:'person',attachTo:'rf'};
test('only image input fields can cause a background prop conflict', () => {
  assert.deepEqual(inspectStagePropConflicts({settings:[{id:'river',name:'渡船上',prompt:'船上有人持剑',background:'江面与远岸；不绘制渡船或剑。'}],props:[boat,sword]}),[]);
  for (const field of ['background','midground','foreground','lighting','atmosphere']) {
    assert.equal(inspectStagePropConflicts({settings:[{id:'river',[field]:'右侧画一艘渡船。'}],props:[boat]}).length,1,field);
  }
  assert.equal(inspectStagePropConflicts({settings:[{id:'river',foreground:'地面有一柄剑。'}],props:[sword]}).length,1);
});
test('empty ground reserved for separate props is not a baked-in prop', () => {
  const sprout = {id:'sprout',name:'禾苗',ownerRoleId:'stage',attachTo:'stage'};
  const weed = {id:'weed',name:'杂草',ownerRoleId:'stage',attachTo:'stage'};
  const settings = [{id:'field',midground:'田垄内部保留平整、连续的土面，供后续独立禾苗与杂草配置，但背景本身不含任何植物形象。'}];
  assert.deepEqual(inspectStagePropConflicts({settings,props:[sprout,weed]}),[]);
  assert.equal(inspectStagePropConflicts({settings:[{id:'field',midground:'土面供后续独立禾苗配置，左侧画一株禾苗。'}],props:[sprout]}).length,1);
  assert.equal(inspectStagePropConflicts({settings:[{id:'field',midground:'土面供后续独立禾苗配置，近处画一片杂草。'}],props:[weed]}).length,1);
  assert.deepEqual(inspectStagePropConflicts({settings:[{id:'river',foreground:'为后续独立渡船放置保留宽阔江面。'}],props:[boat]}),[]);
});
test('static scenery consolidation preserves the story and removes only duplicate references', () => {
  const foundation = {title:'渡江故事',settings:[{id:'river',foreground:'渡船甲板'}],props:[boat,sword],outline:[{event:'剑落入水',propIds:['boat','sword']}]};
  const result = applyDirectorAssetRepair(foundation,{settings:foundation.settings,props:[sword]});
  assert.deepEqual(result.removedPropIds,['boat']);
  assert.deepEqual(result.foundation.outline,[{event:'剑落入水',propIds:['sword']}]);
  assert.deepEqual(foundation.outline[0].propIds,['boat','sword']);
  assert.deepEqual(inspectStagePropConflicts(result.foundation),[]);
});
test('asset repair cannot silently delete held props or alter setting identities', () => {
  const foundation = {settings:[{id:'river'}],props:[boat,sword],outline:[]};
  assert.throws(() => applyDirectorAssetRepair(foundation,{settings:foundation.settings,props:[boat]}),/手持道具/);
  assert.throws(() => applyDirectorAssetRepair(foundation,{settings:[{id:'elsewhere'}],props:foundation.props}),/场景编号/);
  assert.throws(() => applyDirectorAssetRepair(foundation,{settings:foundation.settings,props:[...foundation.props,sword]}),/道具编号/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectDirectorIntegrity} from '../shadow-workflow/index.ts';
const audit=(identity,rig='human')=>{
 const role={id:'role-1',name:'寿陵余子',identity,rig};
 return inspectDirectorIntegrity({title:'邯郸学步',roles:[role]}, {roles:[role],settings:[{id:'street'}],props:[],scenes:[{title:'学步',settingId:'street',speaker:'role-1',cast:[{roleId:'role-1'}],props:[],beats:[]}]});
};
test('negated identities do not force unrelated skeletons',()=>{
 for(const identity of ['平民青年；非武将、非贵族。','平民青年；非贵族、非武士。','并非武将或武士，而是平民青年。','不是一名将军，是普通青年。','非老者、非女子、非孩童，成年男子。']){
  assert.equal(audit(identity).passed,true,identity);
 }
});
test('human silhouette categories are suggestions, not broken joint references',()=>{
 for(const [identity,rig] of [['不是普通平民，而是武将','warrior'],['年迈的老臣','elder'],['王室公主','woman'],['年幼的孩童','child']]){
  assert.equal(audit(identity).passed,true,identity);
  assert.ok(audit(identity).warnings.length,identity);
  assert.equal(audit(identity,rig).passed,true,identity);
 }
});

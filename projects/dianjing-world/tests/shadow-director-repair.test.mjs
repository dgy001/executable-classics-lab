import test from 'node:test';
import assert from 'node:assert/strict';
import {loadStoryDirector,directorFromStoryPlan,assertVisibleShadowCast} from '../shadow-workflow/story-plan.ts';
const canonical='冲曰置象大船之上，太祖大悦，即施行焉。';
const plan=()=>({title:'曹冲称象',era:'汉末',ending:'照办',storyTreatment:'曹冲提议以船称象，曹操命人照办。',
 roles:[{id:'child',name:'曹冲',identity:'曹操之子',appearance:'童子衣冠',rig:'child'},{id:'elephant',name:'象',identity:'巨象',appearance:'长鼻巨象',rig:'animal'}],
 settings:[{id:'river',name:'江岸',description:'江面与岸边空地'}],props:[{id:'boat',name:'船',description:'完整船体',ownerRoleId:'stage',attachTo:'stage',scale:40}],
 scenes:[{title:'提出办法',settingId:'river',source:canonical,cast:[{roleId:'child',x:25,size:15,facing:'right',bottom:12},{roleId:'elephant',x:65,size:36,facing:'left',bottom:12}],props:['boat'],beats:[{action:'曹冲指向船',line:'曹冲：可以用船来称。'},{action:'曹操听后命人照办',line:'就照这个办法办。'}]}]});
test('one source-first plan produces complete cast, scenes and readable timing without per-entity calls',async()=>{
 let calls=0,saved;
 const director=await loadStoryDirector(canonical,'三国志',{read:async()=>{throw Error('missing')},write:async p=>{saved=p}},async()=>{calls++;return plan()});
 assert.equal(calls,1);assert.equal(saved.roles.length,2);assert.equal(director.scenes[0].cast.length,2);
 assert.equal(director.roles[1].rig,'animal');assert.equal(director.scenes[0].source,canonical);
 assert.equal(director.scenes[0].beats[0].at,0);assert.ok(director.scenes[0].beats[1].at>0&&director.scenes[0].beats[1].at<1);
});
test('a stream failure preserves the source and never stores an empty-stage fallback',async()=>{
 let writes=0;
 await assert.rejects(loadStoryDirector(canonical,'三国志',{read:async()=>{throw Error('missing')},write:async()=>{writes++}},async()=>{throw Error('stream disconnected')}),/stream disconnected/);
 assert.equal(writes,0);
});
test('a complete story plan resumes without another writing request',async()=>{
 const p=plan();const director=await loadStoryDirector(canonical,'三国志',{read:async()=>p,write:async()=>assert.fail('no rewrite')},async()=>assert.fail('no regeneration'));
 assert.equal(director.storyTreatment,p.storyTreatment);assert.equal(director.roles[0].name,'曹冲');
});
test('an empty cached plan is rejected and replaced only by a complete plan',async()=>{
 const bad=plan();bad.roles=[];bad.scenes[0].cast=[];let calls=0,writes=0;
 const director=await loadStoryDirector(canonical,'三国志',{read:async()=>bad,write:async()=>{writes++}},async()=>{calls++;return plan()});
 assert.equal(calls,1);assert.equal(writes,1);assert.equal(director.roles.length,2);
});
test('unresolved cast and prop references cannot disappear during assembly',()=>{
 const p=plan();p.scenes[0].cast[0].roleId='unknown';assert.throws(()=>directorFromStoryPlan(p,'三国志',canonical),/引用不完整/);
 const q=plan();q.props[0].ownerRoleId='unknown';assert.throws(()=>directorFromStoryPlan(q,'三国志',canonical),/不存在的人物/);
});
test('environment shots remain valid alongside performed scenes; an entirely empty stage is rejected',()=>{
 const p=plan();p.scenes.push({...p.scenes[0],cast:[]});assert.doesNotThrow(()=>directorFromStoryPlan(p,'三国志',canonical));
 p.scenes.forEach(s=>{s.cast=[]});assert.throws(()=>assertVisibleShadowCast(p),/空舞台/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectMicroStoryOutline} from '../shadow-workflow/story-direction.ts';
const canonical='且子独不闻夫寿陵余子之学行于邯郸与？未得国能，又失其故行矣，直匍匐而归耳。';
const outline=()=>({
 storyTreatment:'寿陵余子原先走得自然，见邯郸人的步子好看便停下模仿。他越想纠正越僵，决定放弃自己的旧习惯。学到双脚打架后，他想回家，却连旧步也迈不出，只得爬回去。',
 outline:[
  ['prologue','setup','原先自然地走进邯郸'],
  ['prologue','desire','见路人步态轻快，停下打量自己的脚'],
  ['main','attempt','跟着路人迈步，却左右错开'],
  ['main','attempt','为学新步强行纠正旧习惯，越改越僵'],
  ['main','turn','决定回家，才发觉旧步也迈不出'],
  ['epilogue','consequence','双手撑地，匍匐踏上归路'],
 ].map(([act,dramaticFunction,event])=>({act,dramaticFunction,event,title:event,citationKind:'narrative-bridge',sourceAnchor:''})),
});
test('missing story treatment is still a real incomplete result',()=>{
 const bad={storyTreatment:'',outline:[{act:'prologue',event:'来到邯郸学步'},{act:'main',event:'新的学不会旧的也忘了'},{act:'epilogue',event:'爬回去'}]};
 const issues=inspectMicroStoryOutline(bad,canonical);
 assert.ok(issues.some(s=>s.includes('先写完整白话微故事')));
});
test('permits developed action without requiring one original sentence per scene',()=>{
 assert.deepEqual(inspectMicroStoryOutline(outline(),canonical),[]);
});
test('same original sentence can support several distinct scenes',()=>{
 const plan=outline();for(const scene of plan.outline.slice(2,5)){scene.citationKind='canonical';scene.sourceAnchor='未得国能，又失其故行矣';}
 assert.deepEqual(inspectMicroStoryOutline(plan,canonical),[]);
});
test('rejects a fake quotation but allows the same text as dramatic expansion',()=>{
 const plan=outline();plan.outline[1].sourceAnchor='我也要走得这样好看';plan.outline[1].citationKind='canonical';
 assert.ok(inspectMicroStoryOutline(plan,canonical).some(s=>s.includes('冒充原句')));
 plan.outline[1].citationKind='narrative-bridge';plan.outline[1].sourceAnchor='';assert.deepEqual(inspectMicroStoryOutline(plan,canonical),[]);
});
test('scene count and dramatic labels are not hard rejection criteria',()=>{
 const plan=outline();plan.outline=plan.outline.slice(0,3);plan.outline.forEach(s=>{s.act='main';s.dramaticFunction='attempt';});
 assert.deepEqual(inspectMicroStoryOutline(plan,canonical),[]);
});
test('empty scenes still cannot be sent into motion generation',()=>{
 const plan=outline();plan.outline[2].event='';assert.ok(inspectMicroStoryOutline(plan,canonical).some(s=>s.includes('缺少剧情内容')));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {hongmenStory} from '../src/data.ts';
import {normalizeStoryMode,assertPlayableStory,validSceneDuration} from '../story-validation.ts';
const fixture=(count=1)=>{
 const story=structuredClone(hongmenStory);story.roles=story.roles.slice(0,count);story.roles.forEach(role=>role.relations=[]);return story;
};
test('one-character perspective output is adapted without losing the story or inventing people',()=>{
 const story=fixture();story.experienceMode='perspective';const before=structuredClone(story);
 assert.equal(normalizeStoryMode(story),true);assert.equal(story.experienceMode,'revelation');
 assert.deepEqual({...story,experienceMode:before.experienceMode},before);assert.doesNotThrow(()=>assertPlayableStory(story));
 assert.equal(normalizeStoryMode(story),false);
});
test('two-character stories preserve either valid presentation, larger casts are adapted',()=>{
 for(const mode of ['revelation','perspective']){const story=fixture(2);story.experienceMode=mode;assert.equal(normalizeStoryMode(story),false);}
 const story=fixture(3);story.experienceMode='revelation';normalizeStoryMode(story);assert.equal(story.experienceMode,'perspective');assert.equal(story.roles.length,3);
});
test('short prose, flexible paragraph counts and meaningful unnamed roles do not block playback',()=>{
 const story=fixture();story.prologue=['他来到城里。'];story.epilogue=['他沿原路归去。'];story.emotionalCore='失去自己';story.sceneRationale='一念之差';story.roles[0].name='原文中的旁观者';
 normalizeStoryMode(story);assert.doesNotThrow(()=>assertPlayableStory(story));
});
test('missing source, empty story and broken character references still fail',()=>{
 for(const change of [s=>s.source='',s=>s.sourceExcerpt='',s=>s.prologue=[],s=>s.epilogue=['  '],s=>s.roles=[],s=>s.roles[0].relations=[{targetId:'missing'}],s=>s.roles[1].id=s.roles[0].id]){
  const story=fixture(2);change(story);assert.throws(()=>assertPlayableStory(story));
 }
});
test('duration follows the story instead of silently truncating at sixteen seconds',()=>{
 assert.equal(validSceneDuration(24500),24500);assert.equal(validSceneDuration(2500),2500);
 for(const bad of [NaN,Infinity,-1,0])assert.equal(validSceneDuration(bad,9000),9000);
});

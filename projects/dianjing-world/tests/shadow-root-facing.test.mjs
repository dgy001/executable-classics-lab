import test from 'node:test';
import assert from 'node:assert/strict';
import {splitRootFacing} from '../shadow-workflow/root-facing.ts';

test('a fisher turning while carrying a basket keeps a nonzero body width at the turn midpoint',()=>{
 const frames=[{offset:0,transform:'rotate(0deg)',opacity:1},{offset:.9,transform:'rotate(0deg)',opacity:1},{offset:1,transform:'rotate(0deg) scaleX(-1)',opacity:.9}];
 const split=splitRootFacing(frames);
 for(const at of [.9,.94,.95,.96,1]){
  const from=Number(split.motion[1].transform.match(/scaleX\(([^)]+)/)?.[1]||1),to=Number(split.motion[2].transform.match(/scaleX\(([^)]+)/)?.[1]||1);
  const width=from+(to-from)*(at-.9)/.1;
  assert.equal(width,1);
  assert.equal(split.turns.filter(t=>t.offset<=at).at(-1).sign,at<.95?1:-1);
 }
 assert.equal(split.motion[2].opacity,.9);
 assert.equal(frames[2].transform,'rotate(0deg) scaleX(-1)');
});
test('facing changes preserve rotation, authored scale magnitude, and reverse seeking',()=>{
 const frames=[{offset:0,transform:'translateY(2%) rotate(80deg) scaleX(-0.8)'},{offset:1,transform:'rotate(10deg) scaleX(0.8)'}];
 const result=splitRootFacing(frames);
 assert.equal(result.motion[0].transform,'translateY(2%) rotate(80deg) scaleX(0.8)');
 for(const at of [.8,.2,.8])assert.equal(result.turns.filter(t=>t.offset<=at).at(-1).sign,at<.5?-1:1);
});

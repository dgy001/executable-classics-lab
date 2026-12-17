import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {removeShadowMatte} from '../shadow-workflow/matte.ts';
import {constrainSkinToRig} from '../shadow-workflow/index.ts';

test('magenta key preserves white, green and olive body pixels and removes enclosed background',async()=>{
 const pixels=Buffer.from([
  255,0,255,255, 255,0,255,255, 255,0,255,255,
  255,255,255,255, 0,255,0,255, 80,125,45,255,
  255,0,255,255, 255,0,255,255, 255,0,255,255,
 ]);
 const input=await sharp(pixels,{raw:{width:3,height:3,channels:4}}).png().toBuffer();
 const output=await removeShadowMatte(input),raw=await sharp(output).raw().toBuffer();
 for(const p of [0,1,2,6,7,8])assert.equal(raw[p*4+3],0);
 for(const p of [3,4,5])assert.equal(raw[p*4+3],255);
 assert.deepEqual(await removeShadowMatte(output),output,'cached images are not keyed again');
});

test('native alpha and unrecognised backgrounds are never stripped by colour guesses',async()=>{
 for(const alpha of [0,255]){
  const input=await sharp(Buffer.from([255,255,255,alpha,0,255,0,255]),{raw:{width:2,height:1,channels:4}}).png().toBuffer();
  if(!alpha)assert.deepEqual(await removeShadowMatte(input),input);
 }
 const input=await sharp({create:{width:5,height:5,channels:4,background:'#ffffff'}}).png().toBuffer();
 assert.deepEqual(await removeShadowMatte(input),input);
});

const manifest=()=>({schemaVersion:'1.0.0',workflowVersion:'7.0.0',roleId:'test',roleName:'test',rigKind:'animal',templateId:'test',canvas:{width:100,height:100},neutralFacing:'screen-left',propAnchors:[],testPoses:[],parts:[
 {id:'body',label:'躯干',legacyJoint:'root',parentId:null,pivot:{x:50,y:55},rotation:{min:-10,max:10},zIndex:1,maskSvg:'<rect x="30" y="30" width="40" height="40"/>'},
 {id:'head',label:'头部',legacyJoint:'head',parentId:'body',pivot:{x:42,y:35},rotation:{min:-10,max:10},zIndex:2,maskSvg:'<path fill-rule="evenodd" d="M25 10H50V40H25Z M30 15H35V20H30Z"/>'},
 {id:'foot',label:'后足',legacyJoint:'rear',parentId:'body',pivot:{x:60,y:65},rotation:{min:-10,max:10},zIndex:3,maskSvg:'<rect x="52" y="60" width="15" height="25"/>'},
]});
const art=async(missingFoot=false)=>sharp(Buffer.from(`<svg width="100" height="100"><rect x="28" y="29" width="44" height="43" fill="green"/><rect x="20" y="7" width="35" height="35" fill="white"/>${missingFoot?'':'<rect x="51" y="60" width="25" height="33" fill="orange"/>'}</svg>`)).png().toBuffer();

test('real head and toes outside the template survive both storage and playback masks',async()=>{
 const m=manifest(),input=await art(),result=await constrainSkinToRig(input,m);
 assert.equal(result.audit.passed,true);
 const raw=await sharp(input).ensureAlpha().raw().toBuffer();
 assert.deepEqual(await sharp(result.bytes).ensureAlpha().raw().toBuffer(),raw);
 const mask=await sharp(Buffer.from(`<svg width="100" height="100">${m.parts.map(p=>p.skinMaskSvg).join('')}</svg>`)).ensureAlpha().raw().toBuffer();
 for(let i=3;i<raw.length;i+=4)if(raw[i])assert.equal(mask[i],255,`visible pixel ${i} must belong to a moving part`);
});

test('a missing limb fails even when total body coverage would pass',async()=>{
 const m=manifest();m.parts[2].maskSvg='<rect x="52" y="73" width="15" height="15"/>';
 const result=await constrainSkinToRig(await art(true),m);
 assert.ok(result.audit.maskCoverage>.48);
 assert.equal(result.audit.passed,false);
 assert.match(result.audit.issues.join(' '),/后足/);
});

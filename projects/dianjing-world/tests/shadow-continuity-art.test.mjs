import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { basicShadowImage } from '../shadow-workflow/continuity-art.ts';
import { createPrebuiltPuppetManifest } from '../shadow-workflow/index.ts';
test('backup puppet fills its limbs instead of drawing a nearly transparent rig',async()=>{
  const manifest=createPrebuiltPuppetManifest({id:'person',name:'人物',rig:'human'});
  const image=await basicShadowImage('role','人物','成年人物',manifest);
  const {data,info}=await sharp(image).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let visible=0;for(let i=3;i<data.length;i+=info.channels)if(data[i]>220)visible++;
  assert.ok(visible/(info.width*info.height)>.12,'head, torso and limbs must have opaque colour');
  assert.equal(data[3],0,'corners remain transparent');
});
test('one-piece animal backup is a silhouette, not its rectangular mask',async()=>{
  const manifest={templateId:'whole-body-continuity-v1',canvas:{width:1536,height:1024}};
  const image=await basicShadowImage('role','狐','狐狸',manifest);
  const stats=await sharp(image).stats();
  assert.ok(stats.channels[3].mean>20 && stats.channels[3].mean<180);
});

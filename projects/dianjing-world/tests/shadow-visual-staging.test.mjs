import test from 'node:test';
import assert from 'node:assert/strict';
import {applyVisualStaging,mergeVisualStagingCorrection,mergeVisualSceneRepairs,VISUAL_STAGING_VERSION} from '../shadow-workflow/visual-staging.ts';
const source={props:[{id:'basket'}],scenes:[{cast:[{roleId:'fisher',x:65,bottom:12},{roleId:'bird',x:45,bottom:12}],props:['basket']}]};
const anchors=new Map([['fisher',['body','hand']],['bird',['body','mouth']]]);
const contact=(followerRoleId,followerAnchor,targetRoleId,targetAnchor)=>({followerRoleId,followerAnchor,targetRoleId,targetAnchor,start:0,end:1});
const actorPaths=source.scenes[0].cast.map(c=>({roleId:c.roleId,anchor:'body',path:[{offset:0,x:c.x,y:60},{offset:1,x:c.x+10,y:60}]}));
const plan={props:[{propId:'basket',grip:{x:.5,y:.1},anchors:[{id:'opening',point:{x:.5,y:.4}}]}],scenes:[{sceneIndex:0,actorPaths,cast:[{roleId:'fisher',x:60,bottom:15},{roleId:'bird',x:40,bottom:15}],props:[{propId:'basket',size:10,path:[{offset:0,x:50,y:50,rotation:0,opacity:1},{offset:1,x:65,y:60,rotation:0,opacity:1}]}],contacts:[contact('basket','grip','fisher','hand'),contact('bird','body','basket','opening')]}]};
test('a carried container and a character inside it share an executable dependency chain',()=>{
 const output=applyVisualStaging(source,plan,anchors);
 assert.equal(output.visualStagingVersion,VISUAL_STAGING_VERSION);
 assert.equal(output.scenes[0].cast[0].x,60);
 assert.equal(source.scenes[0].cast[0].x,65);
 assert.equal(output.scenes[0].visualStaging.contacts.length,2);
});
test('an imagined container opening or circular carry relation cannot reach the player',()=>{
 const invalid=structuredClone(plan);invalid.props[0].anchors=[];
 assert.throws(()=>applyVisualStaging(source,invalid,anchors),/不存在的身体挂点/);
 const cycle=structuredClone(plan);cycle.scenes[0].contacts.push(contact('fisher','body','bird','body'));
 assert.throws(()=>applyVisualStaging(source,cycle,anchors),/循环/);
});
test('missing real props and a path with reversed time remain actionable failures',()=>{
 const absent=structuredClone(plan);absent.scenes[0].props=[];
 assert.throws(()=>applyVisualStaging(source,absent,anchors),/一一对应/);
 const backwards=structuredClone(plan);backwards.scenes[0].props[0].path.splice(1,0,{offset:0,x:50,y:50,rotation:0,opacity:1});
 assert.throws(()=>applyVisualStaging(source,backwards,anchors),/时间或数值/);
});
test('rehearsal can lift a cast member to a real surface and correct one joint without erasing other motion',()=>{
 const original=structuredClone(source);
 const frames=[{offset:0,transform:'rotate(0deg)',opacity:1},{offset:1,transform:'rotate(10deg)',opacity:1}];
 original.scenes[0].tracks=[{roleId:'fisher',joint:'lu',frames},{roleId:'fisher',joint:'head',frames}];
 const corrected=structuredClone(plan);
 corrected.scenes[0].cast[0].bottom=48;
 corrected.scenes[0].trackOverrides=[{roleId:'fisher',joint:'lu',frames:[{offset:0,transform:'rotate(20deg)',opacity:1},{offset:1,transform:'rotate(35deg)',opacity:1}]}];
 corrected.scenes[0].props[0].clip={start:.4,end:1,polygon:[{x:0,y:0},{x:100,y:0},{x:100,y:78},{x:0,y:78}]};
 const output=applyVisualStaging(original,corrected,anchors);
 assert.equal(output.scenes[0].cast[0].bottom,48);
 assert.equal(output.scenes[0].tracks.find(t=>t.joint==='lu').frames[0].transform,'rotate(20deg)');
 assert.deepEqual(output.scenes[0].tracks.find(t=>t.joint==='head'),original.scenes[0].tracks[1]);
 assert.deepEqual(output.scenes[0].visualStaging.props[0].clip,corrected.scenes[0].props[0].clip);
 assert.equal(original.scenes[0].tracks[0].frames[0].transform,'rotate(0deg)');
});

test('absolute actor placement rejects missing actors, imaginary anchors and backward time',()=>{
 const absent=structuredClone(plan);absent.scenes[0].actorPaths.pop();
 assert.throws(()=>applyVisualStaging(source,absent,anchors),/人物舞台轨迹/);
 const imaginary=structuredClone(plan);imaginary.scenes[0].actorPaths[0].anchor='imaginary';
 assert.throws(()=>applyVisualStaging(source,imaginary,anchors),/不存在的身体挂点/);
 const backward=structuredClone(plan);backward.scenes[0].actorPaths[0].path.splice(1,0,{offset:0,x:90,y:90});
 assert.throws(()=>applyVisualStaging(source,backward,anchors),/时间或数值/);
});

test('physical reach repairs retain the preceding valid pose while replacing just the changed joint',()=>{
 const previous=structuredClone(plan);const frames=[{offset:0,transform:'rotate(0deg)',opacity:1},{offset:1,transform:'rotate(50deg)',opacity:1}];
 previous.scenes[0].trackOverrides=[{roleId:'fisher',joint:'root',frames},{roleId:'fisher',joint:'lu',frames}];
 const next=structuredClone(plan);next.scenes[0].trackOverrides=[{roleId:'fisher',joint:'lu',frames:[{offset:0,transform:'rotate(0deg)',opacity:1},{offset:1,transform:'rotate(30deg)',opacity:1}]}];
 const result=mergeVisualStagingCorrection(previous,next);
 assert.deepEqual(result.scenes[0].trackOverrides.find(t=>t.joint==='root'),previous.scenes[0].trackOverrides[0]);
 assert.equal(result.scenes[0].trackOverrides.find(t=>t.joint==='lu').frames[1].transform,'rotate(30deg)');
 assert.equal(previous.scenes[0].trackOverrides[1].frames[1].transform,'rotate(50deg)');
});
test('fixed reaching cannot name an unsolvable anchor or pull the same hand in two directions',()=>{
 const reach={roleId:'fisher',anchor:'hand',start:.5,end:1,path:[{offset:0,x:50,y:50},{offset:1,x:50,y:50}]};
 const valid=structuredClone(plan);valid.scenes[0].reaches=[reach];
 assert.equal(applyVisualStaging(source,valid,anchors).scenes[0].visualStaging.reaches.length,1);
 assert.throws(()=>applyVisualStaging(source,valid,anchors,new Map([['fisher',[]]])),/双关节/);
 const doubled=structuredClone(valid);doubled.scenes[0].reaches.push({...reach});assert.throws(()=>applyVisualStaging(source,doubled,anchors),/两个固定目标/);
});

test('precise leg poses require real joints and can keep the body locked during a hand operation',()=>{
 const exact=structuredClone(plan);
 exact.scenes[0].trackOverrides=[{roleId:'fisher',joint:'left-knee',frames:[{offset:0,transform:'rotate(-45deg)',opacity:1},{offset:1,transform:'rotate(-45deg)',opacity:1}]}];
 exact.scenes[0].reaches=[{roleId:'fisher',anchor:'hand',bodyMotion:'locked',start:.3,end:.6,path:[{offset:0,x:40,y:80},{offset:1,x:40,y:80}]}];
 const channels=new Map([['fisher',['left-knee']]]);
 assert.equal(applyVisualStaging(source,exact,anchors,anchors,channels).scenes[0].visualStaging.reaches[0].bodyMotion,'locked');
 assert.throws(()=>applyVisualStaging(source,exact,anchors,anchors,new Map()),/真实骨架/);
});

test('repairing one failed scene retains the other scenes and existing prop geometry',()=>{
 const previous=structuredClone(plan);previous.scenes.push({...structuredClone(plan.scenes[0]),sceneIndex:1});
 const patch=structuredClone(previous.scenes[0]);patch.actorPaths[0].path[1].y=30;
 const result=mergeVisualSceneRepairs(previous,[patch]);
 assert.equal(result.scenes.length,2);
 assert.deepEqual(result.scenes[1],previous.scenes[1]);
 assert.deepEqual(result.props,previous.props);
 assert.equal(result.scenes[0].actorPaths[0].path[1].y,30);
 assert.throws(()=>mergeVisualSceneRepairs(previous,[patch,patch]),/重复/);
 assert.throws(()=>mergeVisualSceneRepairs(previous,[{...patch,sceneIndex:99}]),/不存在/);
});

test('story consequences survive a later motion repair and reject invalid drawing times',()=>{
 const previous=structuredClone(plan);
 const mark={id:'cut',points:[{x:60,y:70},{x:60.5,y:73}],width:.25,color:'#ebc589',start:.4,drawEnd:.6,end:1};
 previous.scenes[0].surfaceMarks=[mark];
 const result=mergeVisualSceneRepairs(previous,[structuredClone(plan.scenes[0])]);
 assert.deepEqual(applyVisualStaging(source,result,anchors).scenes[0].visualStaging.surfaceMarks,[mark]);
 const nextScene=structuredClone(previous);nextScene.scenes[0].surfaceMarks[0]={...mark,start:0,drawEnd:0};
 assert.doesNotThrow(()=>applyVisualStaging(source,nextScene,anchors));
 nextScene.scenes[0].surfaceMarks[0].drawEnd=1.2;
 assert.throws(()=>applyVisualStaging(source,nextScene,anchors),/出现时间/);
});

test('a splash can be aligned and clipped to its actual surface without changing other effects',()=>{
 const original=structuredClone(source);original.scenes[0].stageEffects=[{kind:'water',start:.3,end:.8,x:50,y:70}];
 const corrected=structuredClone(plan);
 corrected.scenes[0].effectOverrides=[{effectIndex:0,x:70,y:55,width:12,height:4,clip:[{x:0,y:0},{x:100,y:0},{x:100,y:65},{x:0,y:65}]}];
 const staged=applyVisualStaging(original,corrected,anchors);
 assert.equal(staged.scenes[0].visualStaging.effectOverrides[0].x,70);
 assert.equal(original.scenes[0].stageEffects[0].x,50);
 corrected.scenes[0].effectOverrides[0].effectIndex=1;
 assert.throws(()=>applyVisualStaging(original,corrected,anchors),/不存在的效果/);
});

test('self contact binds to a real body landmark with an unchanged target pose',()=>{
 const p=structuredClone(plan);const a=new Map(anchors);a.set('fisher',['body','hand','left-foot-toe']);
 p.scenes[0].reaches=[{roleId:'fisher',anchor:'hand',targetAnchor:'left-foot-toe',bodyMotion:'locked',start:0,end:1,path:[{offset:0,x:0,y:0},{offset:1,x:0,y:0}]}];
 assert.doesNotThrow(()=>applyVisualStaging(source,p,a,anchors));
 p.scenes[0].reaches[0].targetAnchor='imagined-foot';assert.throws(()=>applyVisualStaging(source,p,a,anchors),/真实目标/);
 p.scenes[0].reaches[0].targetAnchor='left-foot-toe';p.scenes[0].reaches[0].bodyMotion='fixed';assert.throws(()=>applyVisualStaging(source,p,a,anchors),/locked/);
});

test('a close-up correction changes the camera, preserves stage coordinates and survives later hand repairs',()=>{
 const previous=structuredClone(plan);
 previous.scenes[0].cameraOverride={from:'translate(20%,-15%) scale(1.6)',to:'translate(20%,-15%) scale(1.6)',easing:'linear'};
 const patched=mergeVisualSceneRepairs(previous,[structuredClone(plan.scenes[0])]);
 const output=applyVisualStaging(source,patched,anchors);
 assert.deepEqual(output.scenes[0].camera,previous.scenes[0].cameraOverride);
 assert.deepEqual(output.scenes[0].visualStaging.actorPaths,plan.scenes[0].actorPaths);
 const reset=structuredClone(plan.scenes[0]);reset.cameraOverride=null;
 assert.equal(mergeVisualSceneRepairs(previous,[reset]).scenes[0].cameraOverride,null);
});

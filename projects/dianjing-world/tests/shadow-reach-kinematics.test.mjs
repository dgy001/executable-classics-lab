import test from 'node:test';import assert from 'node:assert/strict';
import {solveTwoBoneReach}from'../shadow-workflow/reach-kinematics.ts';
import {sampleReachGoals}from'../shadow-workflow/reach-kinematics.ts';
import {reachJointRange}from'../shadow-workflow/reach-kinematics.ts';
test('ground reaches use crouching hinges while preserving walking tracks and custom rigs',()=>{
 const authored={min:-72,max:72};
 assert.deepEqual(reachJointRange('left-knee',authored,'prebuilt-human-civil-v2'),{min:-145,max:145});
 assert.deepEqual(reachJointRange('right-hip',{min:-58,max:58},'prebuilt-human-civil-v2'),{min:-120,max:120});
 assert.equal(reachJointRange('left-knee',authored,'custom-injured-leg'),authored);
 assert.equal(reachJointRange('left-elbow',authored,'prebuilt-human-civil-v2'),authored);
 assert.deepEqual(authored,{min:-72,max:72});
});
test('an incoming reach does not override a fully held contact on the same hand',()=>{
 const reach=(start,end,x,y,anchor='right-hand')=>({roleId:'son',anchor,start,end,path:[{offset:0,x,y},{offset:1,x,y}]});
 const first=reach(.4,.58,66.6,72.27),next=reach(.63,.9,68.6,79.2);
 const goals=sampleReachGoals([first,next],.55);
 assert.equal(goals.length,1);assert.equal(goals[0].weight,1);
 assert.equal(goals[0].point.x,66.6);assert.equal(goals[0].point.y,72.27);
 const transition=sampleReachGoals([reach(0,.45,0,0),reach(.55,1,10,20)],.5);
 assert.equal(transition.length,1);assert.ok(Math.abs(transition[0].point.x-5)<1e-8);
 assert.ok(Math.abs(transition[0].point.y-10)<1e-8);
 assert.equal(sampleReachGoals([first,reach(.4,.58,1,2,'left-hand')],.55).length,2);
 assert.equal(sampleReachGoals([first,reach(.4,.58,1,2)],.55).length,2,'real contradictory holds remain detectable');
});
const forward=(a,b,c,q)=>{const r=Math.PI/180;const rotate=(p,d)=>({x:p.x*Math.cos(d*r)-p.y*Math.sin(d*r),y:p.x*Math.sin(d*r)+p.y*Math.cos(d*r)});const v=rotate({x:c.x-b.x,y:c.y-b.y},q.lower);const w=rotate({x:b.x-a.x+v.x,y:b.y-a.y+v.y},q.upper);return{x:a.x+w.x,y:a.y+w.y};};
test('real shoulder, elbow and grip geometry reaches an elevated contact within cutout limits',()=>{
 const a={x:611,y:450},b={x:689,y:646},c={x:788,y:858};
 for(const angles of [{upper:90,lower:100},{upper:-70,lower:45},{upper:20,lower:-60}]){
  const target=forward(a,b,c,angles),result=solveTwoBoneReach(a,b,c,target,{min:-92,max:92},{min:-105,max:105});
  assert.ok(result.error<1e-6);const actual=forward(a,b,c,result);assert.ok(Math.hypot(target.x-actual.x,target.y-actual.y)<1e-6);
 }
});
test('unreachable targets preserve bone lengths and joint limits and report residual error',()=>{
 const a={x:0,y:0},b={x:10,y:0},c={x:20,y:0};
 const result=solveTwoBoneReach(a,b,c,{x:100,y:100},{min:-30,max:30},{min:0,max:90});
 assert.ok(result.upper>=-30&&result.upper<=30);assert.ok(result.lower>=0&&result.lower<=90);assert.ok(result.error>100);
 assert.ok(Math.hypot(...Object.values(forward(a,b,c,result)))<=20.000001);
});

test('a permitted horizontal step reaches the target while keeping the ground height',async()=>{
 const {solveReachPlacement}=await import('../shadow-workflow/reach-kinematics.ts');
 const r=solveReachPlacement({x:0,y:0},{x:10,y:0},{x:20,y:0},{x:30,y:0},{a:1,b:0,c:0,d:1,e:0,f:0},{min:-80,max:80},{min:0,max:90},{minX:0,maxX:20,minY:0,maxY:0},'horizontal',{upper:0,lower:0});
 assert.ok(r);assert.ok(Math.abs(r.dx-10)<.001);assert.ok(Math.abs(r.dy)<.001);
});
test('free body placement respects the visible frame and never creates reach by stretching',async()=>{
 const {solveReachPlacement}=await import('../shadow-workflow/reach-kinematics.ts');
 const args=[{x:0,y:0},{x:10,y:0},{x:20,y:0},{x:30,y:20},{a:1,b:0,c:0,d:1,e:0,f:0},{min:0,max:0},{min:0,max:0}];
 const result=solveReachPlacement(...args,{minX:0,maxX:12,minY:0,maxY:25},'free',{upper:0,lower:0});
 assert.ok(result);assert.equal(result.dx,10);assert.equal(result.dy,20);
 assert.equal(solveReachPlacement(...args,{minX:0,maxX:5,minY:0,maxY:25},'free',{upper:0,lower:0}),null);
});

test('two hands and planted feet solve against one shared body movement',async()=>{
 const {solveReachGroup}=await import('../shadow-workflow/reach-kinematics.ts');
 const matrix={a:1,b:0,c:0,d:1,e:0,f:0},range={min:-150,max:150};
 const limb=(a,b,c,target,support=false)=>({a,b,c,target,matrix,upper:range,lower:range,preferred:{upper:0,lower:0},support});
 const limbs=[limb({x:0,y:0},{x:0,y:20},{x:0,y:40},{x:35,y:20}),limb({x:25,y:0},{x:25,y:20},{x:25,y:40},{x:50,y:25}),limb({x:10,y:30},{x:10,y:50},{x:10,y:75},{x:10,y:75},true)];
 const solved=solveReachGroup(limbs,{minX:-20,maxX:30,minY:-20,maxY:30});
 assert.ok(solved.poses.every(p=>p.errorPixels<.2),JSON.stringify(solved));
});
test('incompatible simultaneous targets report residuals instead of falsifying either contact',async()=>{
 const {solveReachGroup}=await import('../shadow-workflow/reach-kinematics.ts');
 const base={a:{x:0,y:0},b:{x:0,y:10},c:{x:0,y:20},matrix:{a:1,b:0,c:0,d:1,e:0,f:0},upper:{min:0,max:0},lower:{min:0,max:0},preferred:{upper:0,lower:0}};
 const result=solveReachGroup([{...base,target:{x:10,y:20}},{...base,target:{x:30,y:20}}],{minX:0,maxX:40,minY:0,maxY:0});
 assert.ok(!result.feasible);
 assert.ok(result.poses.every(p=>p.errorPixels>9));
});

test('body-relative goals resolve before blending, so a moving foot remains the actual target',()=>{
 const reaches=[{roleId:'a',anchor:'hand',targetAnchor:'heel',start:0,end:.4,path:[{offset:0,x:0,y:0},{offset:1,x:0,y:0}]},{roleId:'a',anchor:'hand',targetAnchor:'toe',start:.5,end:1,path:[{offset:0,x:0,y:0},{offset:1,x:0,y:0}]}];
 const resolve=(r,p)=>({x:p.x+(r.targetAnchor==='heel'?30:40),y:p.y+80});
 const held=sampleReachGoals(reaches,.4,resolve);assert.equal(held.length,1);assert.deepEqual(held[0].point,{x:30,y:80});
 const midway=sampleReachGoals(reaches,.45,resolve);assert.equal(midway.length,1);assert.ok(Math.abs(midway[0].point.x-35)<1e-8);assert.equal(midway[0].point.y,80);
 const shifted=sampleReachGoals(reaches,.55,(r,p)=>{const q=resolve(r,p);return{x:q.x+12,y:q.y-5};});assert.deepEqual(shifted[0].point,{x:52,y:75});
});

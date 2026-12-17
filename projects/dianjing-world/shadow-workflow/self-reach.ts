import {reachJointRange,solveTwoBoneReach,type ReachPoint} from './reach-kinematics.ts';
import type {PuppetManifest} from './index.ts';
// Supply feasible starting poses for self contact. This is rig geometry, not a
// story animation: the director still owns timing, staging, tools and causality.
export function selfReachPoses(rig:PuppetManifest) {
 const rotate=(p:ReachPoint,angle:number,centre:ReachPoint)=>{
  const a=angle*Math.PI/180,x=p.x-centre.x,y=p.y-centre.y;
  return {x:centre.x+x*Math.cos(a)-y*Math.sin(a),y:centre.y+x*Math.sin(a)+y*Math.cos(a)};
 };
 const hands=['left-hand','right-hand'].map(id=>{
  const anchor=rig.propAnchors.find(a=>a.id===id),lower=rig.parts.find(p=>p.id===anchor?.partId),upper=rig.parts.find(p=>p.id===lower?.parentId);
  return anchor&&lower&&upper?{anchor,lower,upper}:undefined;
 });
 if(hands.some(h=>!h))return [];
 const torso=rig.parts.find(p=>!p.parentId);
 const left=new Float64Array(rig.canvas.height).fill(Infinity),right=new Float64Array(rig.canvas.height).fill(-Infinity);
 for(const m of (torso?.skinMaskSvg||'').matchAll(/M([\d.-]+) ([\d.-]+)h([\d.-]+)v([\d.-]+)/g)) {
  const [x,y,w,h]=m.slice(1).map(Number);
  for(let row=Math.max(0,Math.floor(y));row<Math.min(rig.canvas.height,y+h);row++){left[row]=Math.min(left[row],x);right[row]=Math.max(right[row],x+w);}
 }
 const hidden=(p:ReachPoint)=>[-12,0,12].some(dy=>{const y=Math.round(p.y+dy);return y>=0&&y<left.length&&p.x>=left[y]-12&&p.x<=right[y]+12;});
 return ['left','right'].flatMap(side=>{
  const toe=rig.propAnchors.find(a=>a.id===`${side}-foot-toe`),heel=rig.propAnchors.find(a=>a.id===`${side}-foot-heel`);
  const lower=rig.parts.find(p=>p.id===toe?.partId),upper=rig.parts.find(p=>p.id===lower?.parentId);
  if(!toe||!heel||!lower||!upper)return [];
  const hip=reachJointRange(upper.jointId,upper.rotation,rig.templateId),knee=reachJointRange(lower.jointId,lower.rotation,rig.templateId);
  let best:{score:number;hip:number;knee:number;hand:string;reachPoses:Array<{targetAnchor:string;shoulder:number;elbow:number}>}|undefined;
  for(let h=Math.ceil(hip.min/5)*5;h<=hip.max;h+=5)for(let k=Math.ceil(knee.min/5)*5;k<=knee.max;k+=5){
   const targets=[heel,toe].map(a=>rotate(rotate(a.point,k,lower.pivot),h,upper.pivot));
   const centre={x:(targets[0].x+targets[1].x)/2,y:(targets[0].y+targets[1].y)/2};
   if(centre.x>=(torso?.pivot.x??rig.canvas.width/2)||[...targets,centre].some(hidden))continue;
   for(const hand of hands) {
    const solutions=targets.map(t=>solveTwoBoneReach(hand!.upper.pivot,hand!.lower.pivot,hand!.anchor.point,t,hand!.upper.rotation,hand!.lower.rotation));
    if(solutions.some(s=>s.error>.001))continue;
    const score=Math.abs(h)+Math.abs(k)+solutions.reduce((sum,s)=>sum+(Math.abs(s.upper)+Math.abs(s.lower))*.05,0);
    if(!best||score<best.score)best={score,hip:h,knee:k,hand:hand!.anchor.id,reachPoses:solutions.map((s,i)=>({targetAnchor:[heel,toe][i].id,shoulder:s.upper,elbow:s.lower}))};
   }
  }
  return best?[{foot:side,tracks:[{joint:upper.jointId,angle:best.hip},{joint:lower.jointId,angle:best.knee}],hand:best.hand,sequence:best.reachPoses,soleRotation:best.hip+best.knee,bodyMotion:'locked'}]:[];
 });
}

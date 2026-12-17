export interface ReachPoint {x:number;y:number}
export interface JointRange {min:number;max:number}
// The preset's authored walking swing is deliberately modest. Ground contact
// needs the articulated puppet's crouching range, without changing its art,
// bone lengths, resting pose, or the amplitude of existing authored tracks.
export function reachJointRange(jointId:string,authored:JointRange,templateId:string):JointRange {
  if(!templateId.startsWith('prebuilt-human-'))return authored;
  if(jointId==='left-hip'||jointId==='right-hip')return {min:-120,max:120};
  if(jointId==='left-knee'||jointId==='right-knee')return {min:-145,max:145};
  return authored;
}
export interface ReachConstraint {
  a:ReachPoint;b:ReachPoint;c:ReachPoint;target:ReachPoint;
  matrix:{a:number;b:number;c:number;d:number;e:number;f:number};
  upper:JointRange;lower:JointRange;preferred:{upper:number;lower:number};
  support?:boolean;followX?:boolean;
}
// Two-link inverse kinematics in the shoulder parent's coordinate frame.
// No knowledge of a story, character name, facing, or viewport is required.
export function solveTwoBoneReach(a:ReachPoint,b:ReachPoint,c:ReachPoint,target:ReachPoint,upper:JointRange,lower:JointRange,preferred={upper:0,lower:0}) {
  const rad=Math.PI/180, wrap=(v:number)=>((v+180)%360+360)%360-180;
  const clamp=(v:number,r:JointRange)=>Math.max(r.min,Math.min(r.max,v));
  const u={x:b.x-a.x,y:b.y-a.y},v={x:c.x-b.x,y:c.y-b.y},d={x:target.x-a.x,y:target.y-a.y};
  const l1=Math.hypot(u.x,u.y),l2=Math.hypot(v.x,v.y),length=Math.hypot(d.x,d.y);
  if(l1<1e-8||l2<1e-8)throw new Error('Reach requires two nonzero bones');
  const evaluate=(angle:number)=>{
    const q2=clamp(angle,lower),cs=Math.cos(q2*rad),sn=Math.sin(q2*rad);
    const w={x:u.x+v.x*cs-v.y*sn,y:u.y+v.x*sn+v.y*cs};
    const q1=clamp(wrap((Math.atan2(d.y,d.x)-Math.atan2(w.y,w.x))/rad),upper);
    const co=Math.cos(q1*rad),si=Math.sin(q1*rad);
    const error=Math.hypot(w.x*co-w.y*si-d.x,w.x*si+w.y*co-d.y);
    return {upper:q1,lower:q2,error,preference:Math.abs(q1-preferred.upper)+Math.abs(q2-preferred.lower)};
  };
  const elbow=Math.acos(Math.max(-1,Math.min(1,(length*length-l1*l1-l2*l2)/(2*l1*l2))));
  const neutral=Math.atan2(v.y,v.x)-Math.atan2(u.y,u.x);
  let best=evaluate(wrap((elbow-neutral)/rad));
  const consider=(q:number)=>{const result=evaluate(q);if(result.error<best.error-1e-6||(Math.abs(result.error-best.error)<1e-6&&result.preference<best.preference))best=result;};
  consider(wrap((-elbow-neutral)/rad));
  if(best.error>.001) {
    // A joint limit may make the unconstrained solution impossible. Find the
    // nearest legal pose instead of stretching a limb or moving the body.
    let step=(lower.max-lower.min)/24;
    for(let i=0;i<=24;i++)consider(lower.min+i*step);
    for(let i=0;i<10;i++){const centre=best.lower;step/=2;consider(centre-step);consider(centre+step);}
  }
  return {upper:best.upper,lower:best.lower,error:best.error};
}

export function solveReachPlacement(a:ReachPoint,b:ReachPoint,c:ReachPoint,target:ReachPoint,m:{a:number;b:number;c:number;d:number;e:number;f:number},upper:JointRange,lower:JointRange,shift:{minX:number;maxX:number;minY:number;maxY:number},mode:'horizontal'|'free',preferred:{upper:number;lower:number}) {
  const rad=Math.PI/180,wrap=(v:number)=>((v+180)%360+360)%360-180;
  const u={x:b.x-a.x,y:b.y-a.y},v={x:c.x-b.x,y:c.y-b.y};
  let best:{upper:number;lower:number;dx:number;dy:number;cost:number}|null=null;
  const consider=(q1:number,q2:number)=>{
    if(q1<upper.min||q1>upper.max||q2<lower.min||q2>lower.max)return;
    const c2=Math.cos(q2*rad),s2=Math.sin(q2*rad),c1=Math.cos(q1*rad),s1=Math.sin(q1*rad);
    const wx=u.x+v.x*c2-v.y*s2,wy=u.y+v.x*s2+v.y*c2;
    const x=a.x+wx*c1-wy*s1,y=a.y+wx*s1+wy*c1;
    const dx=target.x-(m.a*x+m.c*y+m.e),dy=target.y-(m.b*x+m.d*y+m.f);
    if(dx<shift.minX||dx>shift.maxX||dy<shift.minY||dy>shift.maxY||(mode==='horizontal'&&Math.abs(dy)>.001))return;
    const cost=dx*dx+dy*dy+1e-5*((q1-preferred.upper)**2+(q2-preferred.lower)**2);
    if(!best||cost<best.cost)best={upper:q1,lower:q2,dx,dy,cost};
  };
  const horizontal=(q2:number)=>{
    const cs=Math.cos(q2*rad),sn=Math.sin(q2*rad),wx=u.x+v.x*cs-v.y*sn,wy=u.y+v.x*sn+v.y*cs;
    const p=m.b*wx+m.d*wy,q=-m.b*wy+m.d*wx,r=target.y-(m.b*a.x+m.d*a.y+m.f),length=Math.hypot(p,q);
    if(length<1e-8||Math.abs(r)>length)return;
    const centre=Math.atan2(q,p),delta=Math.acos(Math.max(-1,Math.min(1,r/length)));
    consider(wrap((centre+delta)/rad),q2);consider(wrap((centre-delta)/rad),q2);
  };
  let du=(upper.max-upper.min)/24,dl=(lower.max-lower.min)/24;
  for(let j=0;j<=24;j++) {
    const q2=lower.min+j*dl;
    if(mode==='horizontal')horizontal(q2);
    else for(let i=0;i<=24;i++)consider(upper.min+i*du,q2);
  }
  for(let k=0;k<7&&best;k++){
    const centre={...(best as {upper:number;lower:number})};du/=2;dl/=2;
    if(mode==='horizontal'){horizontal(centre.lower-dl);horizontal(centre.lower+dl);}
    else for(const x of [-du,0,du])for(const y of [-dl,0,dl])consider(centre.upper+x,centre.lower+y);
  }
  return best as {upper:number;lower:number;dx:number;dy:number;cost:number}|null;
}

// All hands and supporting feet share one body translation. Solving a second
// hand must not move the first hand away from its already-established contact.
export function solveReachGroup(limbs:ReachConstraint[],shift:{minX:number;maxX:number;minY:number;maxY:number}) {
  const evaluate=(dx:number,dy:number)=>{
    const poses=limbs.map(l=>{
      const m=l.matrix,det=m.a*m.d-m.b*m.c;
      const x=l.target.x-(l.followX?0:dx)-m.e,y=l.target.y-dy-m.f;
      const target={x:(m.d*x-m.c*y)/det,y:(-m.b*x+m.a*y)/det};
      const pose=solveTwoBoneReach(l.a,l.b,l.c,target,l.upper,l.lower,l.preferred);
      return {...pose,errorPixels:pose.error*Math.max(Math.hypot(m.a,m.b),Math.hypot(m.c,m.d))};
    });
    const error=poses.reduce((sum,p,i)=>sum+p.errorPixels**2*(limbs[i].support?16:1),0);
    const feasible=poses.every(p=>p.errorPixels<.15);
    return {dx,dy,poses,error,feasible,cost:feasible?dx*dx+dy*dy:error+1e-7*(dx*dx+dy*dy)};
  };
  const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
  let best=evaluate(clamp(0,shift.minX,shift.maxX),clamp(0,shift.minY,shift.maxY));
  if(best.feasible&&best.dx===0&&best.dy===0)return best;
  const consider=(x:number,y:number)=>{
    const value=evaluate(clamp(x,shift.minX,shift.maxX),clamp(y,shift.minY,shift.maxY));
    if((value.feasible&&!best.feasible)||(value.feasible===best.feasible&&value.cost<best.cost))best=value;
  };
  // Individual reaches seed the search near the useful intersection. A small
  // spatial grid covers joint-limit branches, then refine in pixel space.
  for(const l of limbs.filter(l=>!l.support)) {
    const p=solveReachPlacement(l.a,l.b,l.c,l.target,l.matrix,l.upper,l.lower,shift,'free',l.preferred);
    if(p)consider(p.dx,p.dy);
  }
  let sx=(shift.maxX-shift.minX)/4,sy=(shift.maxY-shift.minY)/4;
  for(let x=0;x<=4;x++)for(let y=0;y<=4;y++)consider(shift.minX+x*sx,shift.minY+y*sy);
  for(let pass=0;pass<13;pass++) {
    for(let step=0;step<4;step++) {
      const centre=best;
      for(const x of [-sx,0,sx])for(const y of [-sy,0,sy])consider(centre.dx+x,centre.dy+y);
      if(best===centre)break;
    }
    sx/=2;sy/=2;
  }
  return best;
}
// Each limb has one target during a transition. An upcoming gesture's fade-in
// must not pull a hand away from a contact that is still fully held.
export function sampleReachGoals<T extends {roleId:string;anchor:string;start:number;end:number;path:Array<{offset:number;x:number;y:number}>}>(reaches:T[],ratio:number,resolvePoint?:(reach:T,point:ReachPoint)=>ReachPoint):Array<{reach:T;weight:number;point:{x:number;y:number}}> {
  const smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
  const groups=new Map<string,Array<{reach:T;weight:number;point:{x:number;y:number}}>>();
  for(const reach of reaches) {
    const weight=(reach.start===0?1:smooth((ratio-Math.max(0,reach.start-.1))/Math.min(.1,reach.start)))
      *(reach.end===1?1:1-smooth((ratio-reach.end)/Math.min(.1,1-reach.end)));
    if(!weight)continue;
    const index=reach.path.findIndex(f=>f.offset>=ratio);
    let point;
    if(index<=0)point=index===0?reach.path[0]:reach.path[reach.path.length-1];
    else {const a=reach.path[index-1],b=reach.path[index],t=(ratio-a.offset)/(b.offset-a.offset);point={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};}
    if(resolvePoint)point=resolvePoint(reach,point);
    const key=`${reach.roleId}:${reach.anchor}`;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push({reach,weight,point});
  }
  return [...groups.values()].flatMap(group=>{
    const held=group.filter(t=>t.weight>=1-1e-9);
    // Multiple full holds are a contradictory plan, still exposed to physical
    // validation rather than silently choosing one of them.
    if(held.length)return held;
    const total=group.reduce((sum,t)=>sum+t.weight,0);
    const strongest=group.reduce((a,b)=>a.weight>=b.weight?a:b);
    return [{reach:strongest.reach,weight:Math.min(1,total),point:{
      x:group.reduce((sum,t)=>sum+t.point.x*t.weight,0)/total,
      y:group.reduce((sum,t)=>sum+t.point.y*t.weight,0)/total,
    }}];
  });
}

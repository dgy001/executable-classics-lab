import { validateSceneContacts, type ShadowContact } from './stage-contacts.ts';

export const VISUAL_STAGING_VERSION = 'rendered-stage-direction-v9';
export const VISUAL_REHEARSAL_REVIEW_INSTRUCTIONS = '检查真实皮影画面能否讲清原典的关键因果，只报告可见的核心错误：原典的关键行动整段缺失、只有举物或摆手却没作用到对象，关键事件发生在错误物体或空间，关键物件没有呈现剧情已经发生的外观变化，持握或夹住后仍明显分离，物体穿过固体，非剧情需要的身体缺失，游泳完全变成直立平移。原典、剧情意图和全部截图一起看；字幕不能替代关键事件。铺垫、对白、反应中的辅助手势不必逐句照演，不因没有摸一下、指一下或使用单手而阻断整剧。结合节拍时间判断：早帧尚未接触、后帧已清楚夹住不能据此断言啄击缺失；没有采样到的瞬间不判失败。不要挑美术风格、精确膝位、小幅姿势差异和镜头偏好。每幕最多报告一个影响理解核心事件的问题，并给出可行修正建议；建议不能给原剧情新增双手同时触碰等硬要求。无此类问题则issues为空。';
export interface VisualRehearsalIssue {sceneIndex:number;problem:string;correction:string}
export const VISUAL_STAGING_INSTRUCTIONS = `你是二维皮影排演导演。看真实截图和身体量测，把原典的关键行动、对象和结果演清楚。保留现有素材、故事、人物尺寸和已正确的动作；可以简化不影响因果的中间手势，不必逐句照演。每幕承接上一幕的结果。
坐标和时间：舞台左上0/0、右下100/100，x向右、y向下。所有path的offset均为整幕时间0—1，必须含0和1且递增；start/end只规定生效时间，不能重算path时间。截图使用正式镜头；geometry用完整舞台坐标，换算见coordinateBounds。根据skinBounds和feet让脚落在真实地面、甲板等支撑面，保留完整头脚。
actorPaths：指定真实身体挂点（通常body）在舞台的轨迹，取代旧root位移；root转动和四肢动作仍保留。cast复制原值，cast/actorPaths/props一一覆盖本幕清单。
props：path的x/y是grip位置，size为完整图片宽度占舞台百分比，rotation为顺时针角度，opacity控制显隐。grip和anchors是完整道具图内0—1坐标，按实际图片找握点；body自动为图片中心。clip通常null，需要遮住物件时给允许露出的舞台polygon及start/end。
contacts：让follower的挂点贴着target的挂点，可连接人物或道具。拿起就让道具grip跟手；贴身体操作也可跟脚等真实挂点。交给别人后续接收物者的手；放下后明确落到支撑物上，不能松手后悬空。跨幕未松手的接触从0继续。每个follower同一时刻只跟一个target，不形成循环；开始前和结束后各有0.1幕长的平滑衔接。contacts只令物件跟随，不会移动手。
reaches：需要准确操作时，先让手去真实对象旁。anchor从reachAnchors选，targetAnchor=null时path为舞台绝对目标。bodyMotion=fixed保持脚底落点但允许屈膝靠近，horizontal允许沿地面移步，free适用于游泳攀爬，locked仅解手臂并锁住现有身体和双腿。locked够不到时要改姿势或改用fixed，不拉长肢体。不需要准确触碰的辅助手势不用reaches。
触碰自身：targetAnchor可指定自身真实身体挂点，path改为相对该点的舞台偏移（贴合用0/0），bodyMotion必须locked。量脚使用真实left/right-foot-heel/toe；rig.selfReachPoses提供单手可依次触及脚跟和脚尖的腿形及手臂角度，soleRotation是脚相对躯干的角度，摆道具还要加root转角。细工具应露在对象外缘，不能藏进身体，也不能只举物而未作用于对象。
trackOverrides：只修改必要关节，帧覆盖0和1，保留其他通道。left/right-hip/knee独立控制髋膝且优先于旧ll/rl；明确髋膝使用rig.parts.reachRotation范围，其他关节用rotation范围。超范围会使整段动作缩小。root转动作用于整个角色，不用root translate修位置。
cameraOverride：通常null；关键细物在全景中看不清时，用from/to的CSS translate和scale拉近操作区，easing用linear或ease-in-out。镜头同时改变人物、道具和布景，头脚仍完整。不能用放大代替真实动作。
surfaceMarks：仅画剧情实际留下的刻痕裂纹等，points为舞台坐标，width为舞台宽度百分比，color为十六进制；start到drawEnd逐渐画出，保留到end。后幕已有痕迹用同一id和布景位置，start=drawEnd=0。不添加解释箭头或文字。
effectOverrides：只修已有stageEffects的位置和范围，effectIndex为其序号，x/y为中心，width/height为舞台百分比，clip为可见多边形或null。水花水纹落到真实水面，不代替关键动作。无须修改的marks/effects/trackOverrides用空数组。返回schema JSON。`;
export interface StagePoint { x: number; y: number }
export interface VisualPropGeometry { propId: string; grip: StagePoint; anchors: Array<{id: string; point: StagePoint}> }
export interface VisualPropTrack {
  propId: string;
  size: number;
  path: Array<{offset: number; x: number; y: number; rotation: number; opacity: number}>;
  clip?: {start:number;end:number;polygon:StagePoint[]} | null;
}
export interface VisualSceneStaging {
  sceneIndex: number;
  cameraOverride?: {from:string;to:string;easing:string}|null;
  cast: Array<{roleId: string; x: number; bottom: number}>;
  actorPaths: Array<{roleId:string;anchor:string;path:Array<{offset:number;x:number;y:number}>}>;
  reaches: Array<{roleId:string;anchor:string;targetAnchor?:string|null;bodyMotion?:'fixed'|'horizontal'|'free'|'locked';start:number;end:number;path:Array<{offset:number;x:number;y:number}>}>;
  props: VisualPropTrack[];
  contacts: ShadowContact[];
  surfaceMarks?: Array<{id:string;points:StagePoint[];width:number;color:string;start:number;drawEnd:number;end:number}>;
  effectOverrides?:Array<{effectIndex:number;x:number;y:number;width:number;height:number;clip:StagePoint[]|null}>;
  trackOverrides?: Array<{roleId:string;joint:string;frames:Array<{offset:number;transform:string;opacity:number}>}>;
}
export interface VisualStagingPlan { props: VisualPropGeometry[]; scenes: VisualSceneStaging[] }
export function mergeVisualStagingCorrection(previous:VisualStagingPlan|undefined,next:VisualStagingPlan):VisualStagingPlan {
  if(!previous)return next;
  return {...next,scenes:next.scenes.map(scene=>{
    const updated=scene.trackOverrides||[];
    const retained=(previous.scenes.find(s=>s.sceneIndex===scene.sceneIndex)?.trackOverrides||[])
      .filter(t=>!updated.some(u=>u.roleId===t.roleId&&u.joint===t.joint));
    const prior=previous.scenes.find(s=>s.sceneIndex===scene.sceneIndex);
    return {...scene,cameraOverride:scene.cameraOverride===undefined?prior?.cameraOverride:scene.cameraOverride,surfaceMarks:scene.surfaceMarks??prior?.surfaceMarks,effectOverrides:scene.effectOverrides??prior?.effectOverrides,trackOverrides:[...retained,...updated]};
  })};
}
export function mergeVisualSceneRepairs(previous:VisualStagingPlan,patches:VisualSceneStaging[]):VisualStagingPlan {
  const indices=patches.map(s=>s.sceneIndex);
  if(new Set(indices).size!==indices.length||indices.some(i=>!previous.scenes.some(s=>s.sceneIndex===i)))throw new Error('排演修正引用重复或不存在的分幕');
  const corrected=mergeVisualStagingCorrection(previous,{props:previous.props,scenes:patches});
  return {props:previous.props,scenes:previous.scenes.map(s=>corrected.scenes.find(p=>p.sceneIndex===s.sceneIndex)||s)};
}
const number = {type:'number'};
const point = {type:'object',properties:{x:number,y:number},required:['x','y'],additionalProperties:false};
const object = (properties: Record<string, unknown>) => ({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const array = (items: unknown) => ({type:'array',items});
export const visualStagingSchema = object({
  props: array(object({propId:{type:'string'},grip:point,anchors:array(object({id:{type:'string'},point}))})),
  scenes: array(object({
    sceneIndex:{type:'integer'},
    cameraOverride:{anyOf:[{type:'null'},object({from:{type:'string'},to:{type:'string'},easing:{type:'string'}})]},
    cast:array(object({roleId:{type:'string'},x:number,bottom:number})),
    actorPaths:array(object({roleId:{type:'string'},anchor:{type:'string'},path:array(object({offset:number,x:number,y:number}))})),
    reaches:array(object({roleId:{type:'string'},anchor:{type:'string'},targetAnchor:{type:['string','null']},bodyMotion:{type:'string',enum:['fixed','horizontal','free','locked']},start:number,end:number,path:array(object({offset:{type:'number',description:'整幕时间0—1，与beats.at相同；不是start/end内部的局部进度'},x:number,y:number}))})),
    props:array(object({propId:{type:'string'},size:number,path:array(object({offset:number,x:number,y:number,rotation:number,opacity:number})),clip:{anyOf:[{type:'null'},object({start:number,end:number,polygon:array(point)})]}})),
    contacts:array(object({followerRoleId:{type:'string'},followerAnchor:{type:'string'},targetRoleId:{type:'string'},targetAnchor:{type:'string'},start:number,end:number})),
    surfaceMarks:array(object({id:{type:'string'},points:array(point),width:number,color:{type:'string'},start:number,drawEnd:number,end:number})),
    effectOverrides:array(object({effectIndex:{type:'integer'},x:number,y:number,width:number,height:number,clip:{anyOf:[{type:'null'},array(point)]}})),
    trackOverrides:array(object({roleId:{type:'string'},joint:{type:'string',enum:['root','lu','lf','ru','rf','ll','rl','head','front','rear','tail','left-hip','left-knee','right-hip','right-knee']},frames:array(object({offset:number,transform:{type:'string'},opacity:number}))})),
  })),
});
export const visualStagingRepairSchema=object({scenes:visualStagingSchema.properties.scenes});
export const visualRehearsalReviewSchema=object({issues:array(object({sceneIndex:{type:'integer'},problem:{type:'string'},correction:{type:'string'}}))});

type Stageable = {
  props: Array<{id: string}>;
  scenes: Array<{cast:Array<{roleId:string;x:number;bottom?:number}>;props:string[];stageEffects?:unknown[];tracks?:Array<{roleId:string;joint:string;frames:Array<{offset:number;transform:string;opacity?:number}>}>;visualStaging?:VisualSceneStaging}>;
  visualStagingVersion?:string;
  visualPropGeometry?:VisualPropGeometry[];
};
export function applyVisualStaging<T extends Stageable>(blueprint:T, plan:VisualStagingPlan, roleAnchors:Map<string,string[]>, reachAnchors=roleAnchors,motionChannels?:Map<string,string[]>):T {
  const sameIds = (expected:string[],actual:string[],label:string) => {
    if(new Set(actual).size!==actual.length || actual.length!==expected.length || expected.some(id=>!actual.includes(id))) throw new Error(`${label}必须一一对应真实素材`);
  };
  sameIds(blueprint.props.map(p=>p.id),plan.props.map(p=>p.propId),'道具几何');
  const anchors=new Map(roleAnchors);
  for(const prop of plan.props) {
    for(const p of [prop.grip,...prop.anchors.map(a=>a.point)]) if(![p.x,p.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1)) throw new Error(`道具 ${prop.propId} 的挂点超出图片`);
    const names=prop.anchors.map(a=>a.id);
    if(new Set(names).size!==names.length || names.some(id=>['body','grip'].includes(id))) throw new Error('道具挂点重复');
    anchors.set(prop.propId,['body','grip',...names]);
  }
  sameIds(blueprint.scenes.map((_,i)=>String(i)),plan.scenes.map(s=>String(s.sceneIndex)),'排演分幕');
  for(const stage of plan.scenes) {
    const scene=blueprint.scenes[stage.sceneIndex];
    if(stage.cameraOverride&&Object.values(stage.cameraOverride).some(v=>typeof v!=='string'||!v.trim()||/url\(|[{};]/i.test(v)))throw new Error('镜头修正不是有效变换');
    sameIds(scene.cast.map(c=>c.roleId),stage.cast.map(c=>c.roleId),'排演人物');
    sameIds(scene.cast.map(c=>c.roleId),(stage.actorPaths||[]).map(p=>p.roleId),'人物舞台轨迹');
    sameIds(scene.props,stage.props.map(p=>p.propId),'排演道具');
    for(const actor of stage.actorPaths) {
      if(!anchors.get(actor.roleId)?.includes(actor.anchor)) throw new Error('人物舞台轨迹引用不存在的身体挂点');
      if(actor.path.length<2||actor.path[0].offset!==0||actor.path.at(-1)!.offset!==1) throw new Error('人物舞台轨迹没有覆盖整幕');
      for(let i=0;i<actor.path.length;i++) {
        const f=actor.path[i];
        if(![f.offset,f.x,f.y].every(Number.isFinite)||f.offset<0||f.offset>1||(i>0&&f.offset<=actor.path[i-1].offset)) throw new Error('人物舞台轨迹时间或数值无效');
      }
    }
    for(const reach of stage.reaches||[]) {
      if(reach.bodyMotion&&!['fixed','horizontal','free','locked'].includes(reach.bodyMotion)) throw new Error('触碰目标的身体移动方式无效');
      if(reach.targetAnchor&&(!anchors.get(reach.roleId)?.includes(reach.targetAnchor)||reach.targetAnchor===reach.anchor||reach.bodyMotion!=='locked'))throw new Error('触碰自身挂点需引用真实目标并用locked保持目标姿态');
      if(!scene.cast.some(c=>c.roleId===reach.roleId)||reach.anchor==='body'||!reachAnchors.get(reach.roleId)?.includes(reach.anchor)) throw new Error('触碰目标没有可求解的双关节挂点');
      if(!Number.isFinite(reach.start)||!Number.isFinite(reach.end)||reach.start<0||reach.end>1||reach.start>=reach.end) throw new Error('触碰目标时段无效');
      if(reach.path.length<2||reach.path[0].offset!==0||reach.path.at(-1)!.offset!==1) throw new Error('触碰目标没有覆盖整幕');
      for(let i=0;i<reach.path.length;i++) {
        const f=reach.path[i];
        if(![f.offset,f.x,f.y].every(Number.isFinite)||f.offset<0||f.offset>1||(i>0&&f.offset<=reach.path[i-1].offset)) throw new Error('触碰目标时间或数值无效');
      }
      if((stage.reaches||[]).some(other=>other!==reach&&other.roleId===reach.roleId&&other.anchor===reach.anchor&&Math.max(other.start,reach.start)<Math.min(other.end,reach.end))) throw new Error('同一只手不能同时触碰两个固定目标');
    }
    for(const c of stage.cast) if(!Number.isFinite(c.x)||!Number.isFinite(c.bottom)) throw new Error('人物站位不是有效坐标');
    const marks=stage.surfaceMarks||[];
    const effects=stage.effectOverrides||[];
    if(new Set(effects.map(e=>e.effectIndex)).size!==effects.length)throw new Error('同一舞台效果重复修正');
    for(const effect of effects) {
      if(!Number.isInteger(effect.effectIndex)||effect.effectIndex<0||!scene.stageEffects?.[effect.effectIndex])throw new Error('舞台效果修正引用不存在的效果');
      if(![effect.x,effect.y,effect.width,effect.height].every(Number.isFinite)||effect.width<=0||effect.height<=0||effect.clip&&(effect.clip.length<3||effect.clip.some(p=>![p.x,p.y].every(Number.isFinite))))throw new Error('舞台效果的范围无效');
    }
    if(new Set(marks.map(m=>m.id)).size!==marks.length)throw new Error('同一幕的表面痕迹重复');
    for(const mark of marks) {
      if(!mark.id?.trim()||mark.points.length<2||mark.points.some(p=>![p.x,p.y].every(Number.isFinite))||!Number.isFinite(mark.width)||mark.width<=0||!/^#[0-9a-f]{6}$/i.test(mark.color))throw new Error('表面痕迹的路径或画笔无效');
      if(![mark.start,mark.drawEnd,mark.end].every(Number.isFinite)||mark.start<0||mark.start>mark.drawEnd||mark.drawEnd>mark.end||mark.end>1)throw new Error('表面痕迹的出现时间无效');
    }
    for(const track of stage.trackOverrides||[]) {
      if(!scene.cast.some(c=>c.roleId===track.roleId)||!['root','lu','lf','ru','rf','ll','rl','head','front','rear','tail','left-hip','left-knee','right-hip','right-knee'].includes(track.joint)) throw new Error('关节修正引用不存在的演员或动作通道');
      if(['left-hip','left-knee','right-hip','right-knee'].includes(track.joint)&&!motionChannels?.get(track.roleId)?.includes(track.joint))throw new Error('独立腿部关节不在真实骨架中');
      if(track.frames.length<2||track.frames[0].offset!==0||track.frames.at(-1)!.offset!==1) throw new Error('关节修正没有覆盖整幕');
      for(let i=0;i<track.frames.length;i++) {
        const f=track.frames[i];
        if(!Number.isFinite(f.offset)||!Number.isFinite(f.opacity)||f.opacity<0||f.opacity>1||f.offset<0||f.offset>1||(i>0&&f.offset<=track.frames[i-1].offset)||!f.transform||/url\(|[{};]/i.test(f.transform)) throw new Error('关节修正轨迹无效');
      }
    }
    for(const prop of stage.props) {
      if(!Number.isFinite(prop.size)||prop.size<=0||prop.size>100) throw new Error('道具尺寸无效');
      if(prop.clip && (prop.clip.polygon.length<3||!Number.isFinite(prop.clip.start)||!Number.isFinite(prop.clip.end)||prop.clip.start<0||prop.clip.end>1||prop.clip.start>=prop.clip.end||prop.clip.polygon.some(p=>![p.x,p.y].every(Number.isFinite)))) throw new Error('道具遮挡边界无效');
      if(prop.path.length<2||prop.path[0].offset!==0||prop.path.at(-1)!.offset!==1) throw new Error('道具轨迹须覆盖整幕');
      for(let i=0;i<prop.path.length;i++) {
        const f=prop.path[i];
        if(![f.offset,f.x,f.y,f.rotation,f.opacity].every(Number.isFinite)||f.offset<0||f.offset>1||f.opacity<0||f.opacity>1||(i>0&&f.offset<=prop.path[i-1].offset)) throw new Error('道具轨迹时间或数值无效');
      }
    }
    validateSceneContacts(stage.contacts,[...scene.cast.map(c=>c.roleId),...scene.props],anchors);
  }
  return {...blueprint,visualStagingVersion:VISUAL_STAGING_VERSION,visualPropGeometry:plan.props,scenes:blueprint.scenes.map((scene,index)=>{
    const stage=plan.scenes.find(s=>s.sceneIndex===index)!;
    const overrides=stage.trackOverrides||[];
    const tracks=[...(scene.tracks||[]).filter(t=>!overrides.some(o=>o.roleId===t.roleId&&o.joint===t.joint)),...overrides];
    return {...scene,...(stage.cameraOverride?{camera:stage.cameraOverride}:{}),cast:scene.cast.map(c=>({...c,...stage.cast.find(s=>s.roleId===c.roleId)!})),tracks,visualStaging:stage};
  })};
}

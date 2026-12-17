export const PROP_STATE_VERSION = 'prop-appearance-states-v2';

export const PROP_STATE_INSTRUCTIONS = `检查皮影制作表是否漏掉了故事后果所需要的道具外观。播放器能移动、旋转、遮挡静态图片，但不能把完好的物件自动变成损坏、枯萎或改变形状的物件。
只补原剧情已明确发生、现有素材无法表达的外观状态；位置、朝向、大小、持有者变化不需要新图，不新增剧情。已有对应外观素材则不重复生成。variants只列缺失状态：sourcePropId指原道具，name说明新状态，prompt描述同一物件变化后的可见形状与颜色，sceneIndices列需要使用这个状态的分幕（从0开始）。同一物件的相同状态跨幕复用。只有进入该幕前已发生或该幕一直保持的变化才替换整幕素材，不能让结局提前出现。原图片会作为编辑参考，保留物件身份、根部/握点位置、画布比例和美术。没有缺失状态则variants为空。
copies补齐必须同时可见、比较或依次操作的同类物件：propId引用现有素材，count为含原件的总数量，sceneIndices列需要这些实例的分幕。同一张图片复用，不重新生图；各实例会有独立位置和动作。用少量代表物讲清一群或一田，不追求画满；不是剧情需要就不复制。相邻幕保持数量与位置连续，变化后的对应状态也要保留这些实例；已有实例则不重复添加。没有数量缺口则copies为空。只返回schema JSON。`;

export interface PropStatePlan {
  variants: Array<{sourcePropId:string;name:string;prompt:string;sceneIndices:number[]}>;
  copies?:Array<{propId:string;count:number;sceneIndices:number[]}>;
}
export const propStateSchema = {
  type:'object', properties:{variants:{type:'array',items:{type:'object',properties:{
    sourcePropId:{type:'string'},name:{type:'string'},prompt:{type:'string'},
    sceneIndices:{type:'array',items:{type:'integer',minimum:0}},
  },required:['sourcePropId','name','prompt','sceneIndices'],additionalProperties:false}},copies:{type:'array',items:{type:'object',properties:{propId:{type:'string'},count:{type:'integer',minimum:2},sceneIndices:{type:'array',items:{type:'integer',minimum:0}}},required:['propId','count','sceneIndices'],additionalProperties:false}}},
  required:['variants','copies'],additionalProperties:false,
};

interface StatefulPlay {
  propStateVersion?:string;
  props:Array<{id:string;name:string;prompt:string;sourcePropId?:string;assetSourcePropId?:string}>;
  scenes:Array<{
    props:string[];
    propTracks:Array<{propId:string}>;
    performance:{phrases:Array<{propId:string}>};
    visualStaging?:unknown;
  }>;
}

export function propStateContext(play:{title:string;storyTreatment?:string;props:StatefulPlay['props'];scenes:Array<{title:string;plain:string;beats:unknown[];props:string[]}>}) {
  return {title:play.title,storyTreatment:play.storyTreatment,props:play.props,
    scenes:play.scenes.map((scene,sceneIndex)=>({sceneIndex,title:scene.title,plain:scene.plain,beats:scene.beats,props:scene.props}))};
}

// Reuse the original physical prop's motion and ownership. Only its image state
// changes; the final staging pass measures the new silhouette and grip again.
export function applyPropStates<T extends StatefulPlay>(play:T,plan:PropStatePlan):T {
  const originalProps=new Map(play.props.map(p=>[p.id,p]));
  const remaps=play.scenes.map(()=>new Map<string,string>());
  const variants=plan.variants.map((variant,index)=>{
    const original=originalProps.get(variant.sourcePropId);
    if(!original||original.sourcePropId)throw new Error('道具状态引用了不存在的原始素材');
    if(!variant.name.trim()||!variant.prompt.trim()||!variant.sceneIndices.length)throw new Error('道具状态缺少外观或使用分幕');
    const id=`${original.id}-state-${index+1}`;
    if(originalProps.has(id))throw new Error('道具状态编号重复');
    for(const sceneIndex of variant.sceneIndices) {
      const scene=play.scenes[sceneIndex];
      if(!Number.isInteger(sceneIndex)||!scene||!scene.props.includes(original.id))throw new Error('道具状态不属于指定分幕');
      if(scene.visualStaging)throw new Error('道具状态必须在实际素材排演前确定');
      if(remaps[sceneIndex].has(original.id))throw new Error('同一分幕的道具状态冲突');
      remaps[sceneIndex].set(original.id,id);
    }
    return {...original,id,name:variant.name,prompt:variant.prompt,sourcePropId:original.id};
  });
  const prepared={...play,propStateVersion:PROP_STATE_VERSION,props:[...play.props,...variants],scenes:play.scenes.map((scene,index)=>{
    const remap=(id:string)=>remaps[index].get(id)||id;
    return {...scene,props:scene.props.map(remap),propTracks:scene.propTracks.map(track=>({...track,propId:remap(track.propId)})),
      performance:{...scene.performance,phrases:scene.performance.phrases.map(phrase=>({...phrase,propId:remap(phrase.propId)}))}};
  })};
  const copied=new Set<string>();
  for(const copy of plan.copies||[]) {
    const source=originalProps.get(copy.propId);
    if(!source||source.assetSourcePropId||!Number.isInteger(copy.count)||copy.count<2||!copy.sceneIndices.length)throw new Error('道具实例缺少有效原件、数量或分幕');
    for(const sceneIndex of copy.sceneIndices) {
      const scene=prepared.scenes[sceneIndex];
      if(!Number.isInteger(sceneIndex)||!scene||!play.scenes[sceneIndex].props.includes(copy.propId))throw new Error('道具实例不属于指定分幕');
      if(scene.visualStaging)throw new Error('道具实例必须在实际素材排演前确定');
      const key=`${sceneIndex}:${copy.propId}`;if(copied.has(key))throw new Error('道具实例重复');copied.add(key);
      const sourceId=remaps[sceneIndex].get(copy.propId)||copy.propId;
      const state=prepared.props.find(p=>p.id===sourceId)!;
      for(let index=1;index<copy.count;index++) {
        const id=`${sourceId}-copy-${index+1}`;
        if(!prepared.props.some(p=>p.id===id))prepared.props.push({...state,id,name:`${state.name}（${index+1}）`,assetSourcePropId:sourceId});
        if(scene.props.includes(id))throw new Error('道具实例编号重复');
        scene.props.push(id);
        const track=scene.propTracks.find(t=>t.propId===sourceId);
        if(track)scene.propTracks.push({...track,propId:id});
      }
    }
  }
  return prepared;
}

export const MICRO_STORY_VERSION = "microstory-v46";
export const MICRO_STORY_MIN_SCENES = 1;
export const dramaticFunctions = ["setup", "desire", "attempt", "turn", "consequence"] as const;
export type DramaticFunction = typeof dramaticFunctions[number];

export interface MicroStoryOutline {
  storyTreatment: string;
  outline: Array<{
    act: "prologue" | "main" | "epilogue";
    dramaticFunction: DramaticFunction;
    title: string;
    event: string;
    citationKind?: "canonical" | "narrative-bridge";
    sourceAnchor?: string;
  }>;
}

export const MICRO_STORY_OUTLINE_PROMPT = `你是微故事皮影短片的编剧兼导演。先在storyTreatment写一篇观众不读原典也能看懂的完整白话故事，再从这篇故事拆幕，不按原文句数拆幕。
故事要有：人物原来的状态、被什么打动而想要什么、具体尝试及逐步加深的代价、关键选择造成的转折、回应开场的可见后果。允许适度扩写原文省略的过程：动机、观察、模仿、犹豫、失误、反应和简短对白，让人物自己推动情节。保留原作人物关系、关键事实、因果与结局；不要另编反派、支线或新结局，也不要把扩写的对白写成原文。
例如“学而未成，反失故步”不能直接念出结果：先让观众看到原先自然的步子，再看到他羡慕、模仿、越纠正越乱，最后尝试旧步也失败。这个例子只说明怎样展开省略的过程，不套用到其他故事。
幕数由情节变化决定，不为凑数拆幕，也不把完整过程压成三句提纲；没有固定幕数或全剧秒数。每幕只推进一个局势变化，event写清“承接什么→谁作出什么行动→出现什么结果”，下一幕接住这个结果。dramaticFunction按本幕主要作用选择setup/desire/attempt/turn/consequence，标签只描述主要作用，同一幕可以兼有多种作用；尝试可以多幕，但每次必须改变处境。act按prologue→main→epilogue排序。
地点随真实行动变化，同地点复用settingName。回忆、想象、转述写明视角及进入和回到现场的契机。已有角色沿用establishedRoles.name；必要时可增加原文隐含的功能人物（如被模仿的路人），只为关键行动服务，不给他另编身世。castNames只列真正可见的人物，纯环境镜头可留空；propNames只列实际用到的独立道具。
sourceAnchor只摘连续原句，允许一句原文支撑多幕；没有直接原句就留空并标narrative-bridge。原典是事实依据，不是镜头数量和可表演细节的上限。只返回schema JSON。`;

// This checks the outline before spending time on artwork or per-scene motion.
// It checks structure and citations; dramatic quality still needs human review.
export function inspectMicroStoryOutline(plan: MicroStoryOutline, canonicalText: string): string[] {
  const issues: string[] = [];
  const scenes = Array.isArray(plan.outline) ? plan.outline : [];
  if (!plan.storyTreatment?.trim()) issues.push("先写完整白话微故事，再拆幕，不能只有原文提纲");
  if (!scenes.length) issues.push("没有可编排的剧情内容");
  const normalize = (value: string): string => value.replace(/[\s　，。；：、！？“”‘’《》〈〉,.!?;:'"()（）]/g, "");
  const canonical = normalize(canonicalText);
  scenes.forEach((scene, index) => {
    if (!scene.event?.trim()) issues.push(`第${index + 1}幕缺少剧情内容`);
    const anchor = normalize(scene.sourceAnchor || "");
    if (scene.citationKind === "canonical" && (anchor.length < 2 || !canonical.includes(anchor))) issues.push(`第${index + 1}幕引文无法在原典中核对；扩写可保留，但不能冒充原句`);
    if (scene.citationKind === "narrative-bridge" && scene.sourceAnchor?.trim()) issues.push(`第${index + 1}幕为戏剧扩写，sourceAnchor应留空`);
  });
  return issues;
}

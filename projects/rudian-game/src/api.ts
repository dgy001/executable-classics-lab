import type { AllusionPlan, VisionInteractionResult, VisualResult, WorldChangeResult } from "./types";

const allusionSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    sourceLabel: { type: "string" },
    originalExcerpt: { type: "string" },
    paraphrase: { type: "string" },
    openingLine: { type: "string" },
    visualBrief: { type: "string" },
    era: { type: "string" },
    place: { type: "string" },
    characters: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 8 },
    constraints: { type: "array", items: { type: "string" }, maxItems: 10 },
    exclusions: { type: "array", items: { type: "string" }, maxItems: 10 },
    verificationNote: { type: "string" },
  },
  required: ["title", "sourceLabel", "originalExcerpt", "paraphrase", "openingLine", "visualBrief", "era", "place", "characters", "constraints", "exclusions", "verificationNote"],
  additionalProperties: false,
};

const worldChangeSchema = {
  type: "object",
  properties: {
    response: { type: "string" },
    effect: { type: "string", enum: ["rain", "snow", "wind", "night", "mist", "none"] },
    requiresRedraw: { type: "boolean" },
    visualInstruction: { type: "string" },
  },
  required: ["response", "effect", "requiresRedraw", "visualInstruction"],
  additionalProperties: false,
};

export async function understandAllusion(input: string): Promise<AllusionPlan> {
  return structured<AllusionPlan>([
    `用户输入：${input}`,
    "把它转成一段可以进入的典籍现场，不要做知识卡片、选项、热点或固定演示脚本。",
    "visualBrief 只描述故事最关键的一刻：人物正在做什么、关键物件在哪里、前中后景如何连续；画面里不要文字。",
    "给出可靠的通行出处与一小段原文。不确定就明确写出处待核，绝不捏造卷次、年代或引文。",
    "constraints 只写原文或通行考据能支持的时代、身份、衣着、器物和环境；exclusions 写明确不能出现的错时代内容。",
    "白话要短，只讲人物、事件和因果。",
  ].join("\n"), "allusion_world_plan", allusionSchema);
}

export async function generateVisual(plan: AllusionPlan, sceneInstruction = "", referenceImageUrl = ""): Promise<VisualResult> {
  const isContinuation = Boolean(referenceImageUrl);
  const scene = [
    `典故《${plan.title}》：${plan.visualBrief}`,
    sceneInstruction ? `本幕动作与视点：${sceneInstruction}` : "本幕是故事的初始全景，关键人物、关键物件和因果关系同时可见。",
    isContinuation ? "这是同一幅古代故事手卷的下一段。沿父画的点击位置进入，保持人物衣着、环境、色盘、笔法和空间连续，不能另起炉灶。" : "像观众刚刚展开一卷古画，画面横向舒展，前中后景可以自由点入。",
    "古代绢本人物故事手卷审美：工笔设色与白描线条，散点透视，平远构图，大量留白，矿物色克制、墨色温润。人物必须是古画式程式化造型：小而扁平的五官、简练面容、衣纹线描、非真人肖像、非影视演员。",
  ].join("\n");
  const body = {
    assetType: "scene",
    scene,
    location: plan.place || "典籍记载之地",
    character: plan.characters,
    direction: isContinuation ? "scene-lived-in" : "scene-faithful",
    references: referenceImageUrl ? [{ title: "父画卷", source: "本次生成的上一幕", imageUrl: referenceImageUrl }] : [],
    constraints: [
      "单一横向古画现场，不是拼贴、分镜、设定板或信息图。",
      "整幅像古人画在绢本手卷上的人物故事画，不像现代插画师画的仿古海报。",
      "人物比例与表情采用古画程式：头脸概括、五官仅数笔、身体藏于长袍衣纹，不塑造真人皮肤与摄影体积。",
      "平远散点透视，地面与远景层层展开；保留可辨认的人物、动物、树木、器物和空间入口。",
      "赭石、石青、石绿、淡朱与水墨的低饱和设色，旧绢底色，细线勾勒。",
      ...plan.constraints,
    ],
    exclusions: [
      "写实真人脸、电影剧照、摄影光影、3D 渲染、游戏概念图、儿童插画、卡通、Q 版、矢量图标。",
      "现代物件、现代服装、现代建筑、奇幻特效、UI、按钮、热点、文字、标题、水印、边框。",
      "夸张大头人物、皮肤毛孔、景深虚化、镜头炫光、超写实材质。",
      ...plan.exclusions,
    ],
  };
  const response = await fetch("/api/costume-generate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json() as unknown;
  if (!response.ok || !isVisualResult(payload)) {
    const error = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : "古画生成失败";
    throw new Error(error);
  }
  return payload;
}

function isVisualResult(payload: unknown): payload is VisualResult {
  if (typeof payload !== "object" || payload === null) return false;
  const value = payload as Partial<VisualResult>;
  if (value.schemaVersion !== "1.0.0" || value.assetType !== "scene" || typeof value.id !== "string" || !/^[a-f0-9]{64}$/.test(value.id)) return false;
  if (typeof value.imageUrl !== "string") return false;
  const match = value.imageUrl.match(/^\/api\/scene-visual-images\/([a-f0-9]{64})\.(?:png|jpg|webp)$/);
  return match?.[1] === value.id && typeof value.model === "string" && typeof value.generatedAt === "string";
}

export async function inspectPoint(args: {
  imageUrl: string;
  x: number;
  y: number;
  kind: "enter" | "explain";
  plan: AllusionPlan;
  context: string;
}): Promise<VisionInteractionResult> {
  const response = await fetch("/api/scene-interact", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(args),
  });
  const payload = await response.json() as VisionInteractionResult | { error?: string };
  if (!response.ok || !("schemaVersion" in payload)) throw new Error("error" in payload && payload.error ? payload.error : "视觉识别失败");
  return payload;
}

export async function changeWorld(command: string, plan: AllusionPlan, context: string): Promise<WorldChangeResult> {
  return structured<WorldChangeResult>([
    `典故世界：${plan.title}`,
    `当前场景历史：${context}`,
    `用户对世界说：${command}`,
    "如果用户是在提问而不是要求改变画面，直接用 response 回答，requiresRedraw=false、effect=none、visualInstruction 留空。",
    "如果用户要求变化：雨、雪、风、夜、雾只返回对应 effect，requiresRedraw=false；涉及人物动作、物件、地点或具体画面内容才 requiresRedraw=true，并在 visualInstruction 中清楚描述同一场景如何变化。",
    "response 是一句沉浸式现场回应，不解释系统。不能违背典故基本人物关系。",
  ].join("\n"), "allusion_world_change", worldChangeSchema);
}

async function structured<T>(text: string, schemaName: string, schema: object): Promise<T> {
  const response = await fetch("/api/script-audit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ experience: "flipbook-json", text, schemaName, schema }),
  });
  const payload = await response.json() as { output?: T; error?: string };
  if (!response.ok || !payload.output) throw new Error(payload.error || "文字模型没有返回结果");
  return payload.output;
}

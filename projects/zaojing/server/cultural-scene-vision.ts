import sharp from "sharp";
import { generateStructuredMultimodalModelOutput } from "./semantic-extraction.ts";
import type { StructuredModelImage, StructuredModelOptions } from "./semantic-extraction.ts";
import type { CulturalEvidenceLayer, CulturalSceneReport } from "./cultural-scene.ts";

export type CulturalScenePointAction = "enter" | "explain";

export interface CulturalScenePointResult {
  schemaVersion: "1.0.0";
  model: string;
  action: CulturalScenePointAction;
  clickedObject: string;
  confidence: "high" | "medium" | "low";
  observation: string;
  plainExplanation: string;
  whyDrawn: string;
  evidenceLayer: CulturalEvidenceLayer;
  sourceEvidence: string;
  nextSceneDescription: string;
  responseLine: string;
}

interface VisionOptions extends StructuredModelOptions {
  provider: CulturalSceneReport["provider"];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, maximum: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, maximum) : "";
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, Number(value) || 0));
}

function pointSchema(): Record<string, unknown> {
  return {
    type: "object",
    properties: {
      clickedObject: { type: "string" },
      confidence: { type: "string", enum: ["high", "medium", "low"] },
      observation: { type: "string" },
      plainExplanation: { type: "string" },
      whyDrawn: { type: "string" },
      evidenceLayer: { type: "string", enum: ["direct", "inference", "imagination"] },
      sourceEvidence: { type: "string" },
      nextSceneDescription: { type: "string" },
      responseLine: { type: "string" },
    },
    required: ["clickedObject", "confidence", "observation", "plainExplanation", "whyDrawn", "evidenceLayer", "sourceEvidence", "nextSceneDescription", "responseLine"],
    additionalProperties: false,
  };
}

async function markedImage(image: StructuredModelImage, x: number, y: number): Promise<StructuredModelImage> {
  const base = sharp(image.buffer).rotate();
  const metadata = await base.metadata();
  if (!metadata.width || !metadata.height) throw new Error("INVALID_SCENE_IMAGE");
  const scale = Math.min(1, 1024 / Math.max(metadata.width, metadata.height));
  const width = Math.max(1, Math.round(metadata.width * scale));
  const height = Math.max(1, Math.round(metadata.height * scale));
  const px = Math.round(clamp01(x) * width);
  const py = Math.round(clamp01(y) * height);
  const radius = Math.max(18, Math.round(Math.max(width, height) * 0.022));
  const marker = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <circle cx="${px}" cy="${py}" r="${radius + 4}" fill="none" stroke="#fff" stroke-width="4"/>
    <circle cx="${px}" cy="${py}" r="${radius}" fill="none" stroke="#e03434" stroke-width="5"/>
    <path d="M${px - radius} ${py}H${px - Math.round(radius * .4)}M${px + Math.round(radius * .4)} ${py}H${px + radius}M${px} ${py - radius}V${py - Math.round(radius * .4)}M${px} ${py + Math.round(radius * .4)}V${py + radius}" stroke="#e03434" stroke-width="4"/>
    <circle cx="${px}" cy="${py}" r="4" fill="#e03434"/>
  </svg>`);
  const buffer = await base
    .resize(width, height, { fit: "fill" })
    .composite([{ input: marker, top: 0, left: 0 }])
    .png({ compressionLevel: 9 })
    .toBuffer();
  return { buffer, mimeType: "image/png" };
}

export async function inspectCulturalScenePoint(input: {
  action: CulturalScenePointAction;
  x: number;
  y: number;
  sourceText: string;
  scene: CulturalSceneReport;
  image: StructuredModelImage;
}, options: VisionOptions): Promise<CulturalScenePointResult> {
  const x = clamp01(input.x);
  const y = clamp01(input.y);
  const image = await markedImage(input.image, x, y);
  const sourceForEvidence = input.scene.canonicalSource || input.sourceText;
  const payload = await generateStructuredMultimodalModelOutput(
    [
      "你是典籍古画世界的视觉触摸引擎。",
      "图片上的红色圆圈与准星是软件后加的点击标记，绝不是画中物体；只识别准星下方的真实画面内容。",
      "不得根据预设热点猜测。图像空间信号高于场景文字。clickedObject 必须是具体的人、动物、器物或景物。",
      "sourceEvidence 只能逐字摘自给定的 evidenceSource；没有对应原文就留空，evidenceLayer 标 inference 或 imagination。",
      "nextSceneDescription 描述从当前画面向点击物体推近后的下一幕，必须继承同一时间、人物、画风、光线和已发生状态，只改变镜头与局部动作。",
      "产品设定是用户正在和‘典籍穿越器’对话。responseLine 是这张近景照片的完整随图介绍：用 2 至 4 个简短句子，以‘这就是你刚才指向的……’自然开场，说清近景主体、可见动作或细节、它与上一张全景的关系，以及它为什么值得靠近看。",
      "responseLine 只陈述图像中能看见的内容和给定原文能支持的意义；推断必须明确说是画面补全。plainExplanation、whyDrawn、responseLine 都用简洁白话，不列选项，不讲操作方法。responseLine 控制在 80 至 180 个汉字。",
    ].join("\n"),
    JSON.stringify({
      action: input.action,
      click: { x, y, origin: "top-left", coordinateSpace: "normalized image pixels" },
      idiomOrText: input.sourceText,
      evidenceSource: sourceForEvidence,
      evidenceStatus: input.scene.sourceBasis || "user-provided",
      currentScene: {
        title: input.scene.title,
        summary: input.scene.summary,
        visualBrief: input.scene.visualBrief,
        location: input.scene.location,
        time: input.scene.temporalLabel,
        rememberedChanges: input.scene.playState?.rememberedChanges || [],
      },
    }),
    image,
    "cultural_scene_point",
    pointSchema(),
    { ...options, maxOutputTokens: 1_000 },
  );
  if (!isRecord(payload)) throw new Error("INVALID_POINT_OUTPUT");
  const evidenceLayer = ["direct", "inference", "imagination"].includes(String(payload.evidenceLayer))
    ? payload.evidenceLayer as CulturalEvidenceLayer
    : "inference";
  const proposedEvidence = cleanText(payload.sourceEvidence, 220);
  const sourceEvidence = proposedEvidence && sourceForEvidence.includes(proposedEvidence) ? proposedEvidence : "";
  const clickedObject = cleanText(payload.clickedObject, 80);
  const nextSceneDescription = cleanText(payload.nextSceneDescription, 900);
  if (!clickedObject || !nextSceneDescription) throw new Error("INVALID_POINT_OUTPUT");
  return {
    schemaVersion: "1.0.0",
    model: options.model?.trim() || "gpt-5.6-luna",
    action: input.action,
    clickedObject,
    confidence: ["high", "medium", "low"].includes(String(payload.confidence)) ? payload.confidence as CulturalScenePointResult["confidence"] : "medium",
    observation: cleanText(payload.observation, 240),
    plainExplanation: cleanText(payload.plainExplanation, 420),
    whyDrawn: cleanText(payload.whyDrawn, 420),
    evidenceLayer: sourceEvidence ? "direct" : evidenceLayer === "direct" ? "inference" : evidenceLayer,
    sourceEvidence,
    nextSceneDescription,
    responseLine: cleanText(payload.responseLine, 360) || `这就是你刚才指向的${clickedObject}。我把镜头拉近了；具体细节仍要以这张照片和原文证据为准。`,
  };
}

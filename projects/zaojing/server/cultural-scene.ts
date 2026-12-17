import { createHash } from "node:crypto";
import { generateStructuredModelOutput } from "./semantic-extraction.ts";
import type { StructuredModelOptions } from "./semantic-extraction.ts";

export type CulturalEvidenceLayer = "direct" | "inference" | "imagination";
export type CulturalSceneKind = "historical" | "craft" | "ritual" | "daily-life" | "landscape" | "thought-space";
export type CulturalAmbientEffect = "fire" | "smoke" | "dust" | "rain" | "snow" | "water" | "lantern" | "wind" | "none";

export interface CulturalSceneEntity {
  id: string;
  label: string;
  role: string;
  action: string;
  evidenceLayer: CulturalEvidenceLayer;
  evidenceSpan: string;
  reason: string;
  zone: "left" | "center" | "right";
  depth: "foreground" | "middle" | "background";
}

export interface CulturalSceneHotspot {
  id: string;
  targetId: string;
  label: string;
  prompt: string;
  answer: string;
  evidenceLayer: CulturalEvidenceLayer;
  evidenceSpan: string;
  reason: string;
  zone: "left" | "center" | "right";
  depth: "foreground" | "middle" | "background";
}

export interface CulturalSceneChange {
  id: string;
  label: string;
  instruction: string;
  impact: "text" | "overlay" | "redraw";
}

export interface CulturalSceneReport {
  schemaVersion: "1.0.0";
  requestId: string;
  generatedAt: string;
  provider: "GPT Luna proxy" | "OpenAI Responses API";
  model: string;
  sourceText: string;
  canonicalSource: string;
  canonicalAttribution: string;
  sourceBasis: "user-provided" | "model-recalled";
  title: string;
  temporalLabel: string;
  location: string;
  season: string;
  sceneKind: CulturalSceneKind;
  summary: string;
  narratorLine: string;
  visualBrief: string;
  characters: CulturalSceneEntity[];
  objects: CulturalSceneEntity[];
  hotspots: CulturalSceneHotspot[];
  ambientEffects: CulturalAmbientEffect[];
  suggestedChanges: CulturalSceneChange[];
  constraints: string[];
  exclusions: string[];
  disclosure: string;
  playState?: {
    rememberedChanges?: string[];
    recentDialogue?: unknown[];
  };
}

export interface CulturalSceneQuestionResult {
  schemaVersion: "1.0.0";
  generatedAt: string;
  provider: "GPT Luna proxy" | "OpenAI Responses API";
  model: string;
  answer: string;
  evidenceLayer: CulturalEvidenceLayer;
  evidenceSpan: string;
  reason: string;
  requiresRedraw: boolean;
  visualInstruction: string;
  stateChangeSummary: string;
  ambientEffect: CulturalAmbientEffect;
}

interface CulturalSceneOptions extends StructuredModelOptions {
  provider: CulturalSceneReport["provider"];
}

const layers = new Set<CulturalEvidenceLayer>(["direct", "inference", "imagination"]);
const kinds = new Set<CulturalSceneKind>(["historical", "craft", "ritual", "daily-life", "landscape", "thought-space"]);
const effects = new Set<CulturalAmbientEffect>(["fire", "smoke", "dust", "rain", "snow", "water", "lantern", "wind", "none"]);
const zones = new Set(["left", "center", "right"]);
const depths = new Set(["foreground", "middle", "background"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, maximum: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, maximum) : "";
}

function stringList(value: unknown, maximumItems: number, maximumLength: number): string[] {
  return Array.isArray(value)
    ? value.map((item) => text(item, maximumLength)).filter(Boolean).slice(0, maximumItems)
    : [];
}

function isQuotedPassage(value: string): boolean {
  const compacted = value.replace(/\s+/g, "");
  if (compacted.length < 8) return false;
  if (/^[《〈「『].+[》〉」』]$/.test(compacted)) return false;
  if (/^(?:出自|出处|来源)[:：]?/.test(compacted)) return false;
  return true;
}

async function recoverCanonicalSource(
  idiom: string,
  options: CulturalSceneOptions,
): Promise<{ source: string; attribution: string }> {
  try {
    const payload = await generateStructuredModelOutput(
      [
        "你只负责召回典故的常见原典原文，不做解释或改写。",
        "canonicalSource 必须是包含该典故关键动作的连续古文原句，不能填写书名、篇名、白话释义或引号外的说明。",
        "canonicalAttribution 只填写书名与篇名。两个字段不得互换。",
        "如果不能确定逐字原文，canonicalSource 留空；宁可留空也不得伪造。",
      ].join("\n"),
      idiom,
      "cultural_scene_source_recovery",
      {
        type: "object",
        properties: {
          canonicalSource: { type: "string" },
          canonicalAttribution: { type: "string" },
        },
        required: ["canonicalSource", "canonicalAttribution"],
        additionalProperties: false,
      },
      { ...options, maxOutputTokens: 500 },
    );
    if (!isRecord(payload)) return { source: "", attribution: "" };
    const source = text(payload.canonicalSource, 1_500);
    return {
      source: isQuotedPassage(source) ? source : "",
      attribution: text(payload.canonicalAttribution, 160),
    };
  } catch {
    return { source: "", attribution: "" };
  }
}

function validEvidenceSpan(sourceText: string, layer: CulturalEvidenceLayer, span: string): string {
  if (layer !== "direct") return sourceText.includes(span) ? span : "";
  return span && sourceText.includes(span) ? span : "";
}

function sceneSchema(): Record<string, unknown> {
  const entity = {
    type: "object",
    properties: {
      id: { type: "string" },
      label: { type: "string" },
      role: { type: "string" },
      action: { type: "string" },
      evidenceLayer: { type: "string", enum: ["direct", "inference", "imagination"] },
      evidenceSpan: { type: "string" },
      reason: { type: "string" },
      zone: { type: "string", enum: ["left", "center", "right"] },
      depth: { type: "string", enum: ["foreground", "middle", "background"] },
    },
    required: ["id", "label", "role", "action", "evidenceLayer", "evidenceSpan", "reason", "zone", "depth"],
    additionalProperties: false,
  };
  return {
    type: "object",
    properties: {
      title: { type: "string" },
      canonicalSource: { type: "string" },
      canonicalAttribution: { type: "string" },
      temporalLabel: { type: "string" },
      location: { type: "string" },
      season: { type: "string" },
      sceneKind: { type: "string", enum: ["historical", "craft", "ritual", "daily-life", "landscape", "thought-space"] },
      summary: { type: "string" },
      narratorLine: { type: "string" },
      visualBrief: { type: "string" },
      characters: { type: "array", maxItems: 4, items: entity },
      objects: { type: "array", maxItems: 5, items: entity },
      hotspots: {
        type: "array",
        maxItems: 4,
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            targetId: { type: "string" },
            label: { type: "string" },
            prompt: { type: "string" },
            answer: { type: "string" },
            evidenceLayer: { type: "string", enum: ["direct", "inference", "imagination"] },
            evidenceSpan: { type: "string" },
            reason: { type: "string" },
            zone: { type: "string", enum: ["left", "center", "right"] },
            depth: { type: "string", enum: ["foreground", "middle", "background"] },
          },
          required: ["id", "targetId", "label", "prompt", "answer", "evidenceLayer", "evidenceSpan", "reason", "zone", "depth"],
          additionalProperties: false,
        },
      },
      ambientEffects: { type: "array", maxItems: 3, items: { type: "string", enum: ["fire", "smoke", "dust", "rain", "snow", "water", "lantern", "wind", "none"] } },
      constraints: { type: "array", maxItems: 6, items: { type: "string" } },
      exclusions: { type: "array", maxItems: 5, items: { type: "string" } },
    },
    required: ["title", "canonicalSource", "canonicalAttribution", "temporalLabel", "location", "season", "sceneKind", "summary", "narratorLine", "visualBrief", "characters", "objects", "hotspots", "ambientEffects", "constraints", "exclusions"],
    additionalProperties: false,
  };
}

function questionSchema(): Record<string, unknown> {
  return {
    type: "object",
    properties: {
      answer: { type: "string" },
      evidenceLayer: { type: "string", enum: ["direct", "inference", "imagination"] },
      evidenceSpan: { type: "string" },
      reason: { type: "string" },
      requiresRedraw: { type: "boolean" },
      visualInstruction: { type: "string" },
      stateChangeSummary: { type: "string" },
      ambientEffect: { type: "string", enum: ["fire", "smoke", "dust", "rain", "snow", "water", "lantern", "wind", "none"] },
    },
    required: ["answer", "evidenceLayer", "evidenceSpan", "reason", "requiresRedraw", "visualInstruction", "stateChangeSummary", "ambientEffect"],
    additionalProperties: false,
  };
}

function normalizeEntity(value: unknown, sourceText: string, fallbackId: string): CulturalSceneEntity | undefined {
  if (!isRecord(value) || !layers.has(value.evidenceLayer as CulturalEvidenceLayer)) return undefined;
  const label = text(value.label, 60);
  const reason = text(value.reason, 220);
  const evidenceLayer = value.evidenceLayer as CulturalEvidenceLayer;
  const evidenceSpan = validEvidenceSpan(sourceText, evidenceLayer, text(value.evidenceSpan, 180));
  if (!label || !reason || (evidenceLayer === "direct" && !evidenceSpan)) return undefined;
  return {
    id: text(value.id, 60) || fallbackId,
    label,
    role: text(value.role, 100),
    action: text(value.action, 120),
    evidenceLayer,
    evidenceSpan,
    reason,
    zone: zones.has(String(value.zone)) ? value.zone as CulturalSceneEntity["zone"] : "center",
    depth: depths.has(String(value.depth)) ? value.depth as CulturalSceneEntity["depth"] : "middle",
  };
}

export async function compileCulturalScene(sourceText: string, options: CulturalSceneOptions): Promise<CulturalSceneReport> {
  const normalizedText = sourceText.trim().slice(0, 30_000);
  const payload = await generateStructuredModelOutput(
    [
      "你是典籍文化现场编译器。把用户提供的典籍片段转换为一个单一、二维、可观察和可追问的文化现场。",
      "当前只允许把用户输入原文当作直接证据。不得虚构书名、链接、页码或外部史料。",
      "如果用户只输入典故名而不是原文，canonicalSource 可填写你能确定的常见原典片段，canonicalAttribution 填常见出处；不确定就留空，不得伪造。",
      "原文直接写出的内容标 direct，evidenceSpan 必须逐字来自原文。",
      "根据动作、制度或常识补全但原文未写的内容标 inference；纯视觉气氛标 imagination。",
      "不要把推断写成已证实事实。visualBrief 必须描述一张横向单场景插画，而不是展板、拼贴或多格画。",
      "热点只定位用户可触摸的人物、器物或空间，不提供固定选择题。",
      "高速输出：只保留支撑第一个可玩现场所需的最少信息。",
      "产品设定是用户正在和一件顶尖科技造物‘典籍穿越器’对话。narratorLine 是首张照片的完整随图介绍：用 2 至 4 个简短句子，以‘这就是你要看的……’自然开场，依次说清画面发生在哪里、有哪些关键人物或器物、他们正在做什么，以及这一幕为何是故事关键。",
      "narratorLine 只陈述原文证据与可见画面；视觉补全必须说成‘我把……补进了画面’或‘画面呈现为……’，不得把推断冒充史实。不要列点，不讲操作方法，控制在 80 至 180 个汉字。",
    ].join("\n"),
    normalizedText,
    "cultural_scene",
    sceneSchema(),
    options,
  );
  if (!isRecord(payload) || !kinds.has(payload.sceneKind as CulturalSceneKind)) throw new Error("INVALID_SCENE_OUTPUT");
  const sourceBasis: CulturalSceneReport["sourceBasis"] = normalizedText.length <= 32 && !/[，。；：！？\n]/.test(normalizedText)
    ? "model-recalled"
    : "user-provided";
  let modelCanonicalSource = text(payload.canonicalSource, 1_500);
  let modelCanonicalAttribution = text(payload.canonicalAttribution, 160);
  if (sourceBasis === "model-recalled" && !isQuotedPassage(modelCanonicalSource)) {
    const recovered = await recoverCanonicalSource(normalizedText, options);
    modelCanonicalSource = recovered.source;
    modelCanonicalAttribution = recovered.attribution || modelCanonicalAttribution;
  }
  const evidenceSourceText = sourceBasis === "model-recalled" && modelCanonicalSource ? modelCanonicalSource : normalizedText;
  const characters = (Array.isArray(payload.characters) ? payload.characters : [])
    .map((item, index) => normalizeEntity(item, evidenceSourceText, `character-${index + 1}`))
    .filter((item): item is CulturalSceneEntity => Boolean(item));
  const objects = (Array.isArray(payload.objects) ? payload.objects : [])
    .map((item, index) => normalizeEntity(item, evidenceSourceText, `object-${index + 1}`))
    .filter((item): item is CulturalSceneEntity => Boolean(item));
  const entityIds = new Set([...characters, ...objects].map((item) => item.id));
  const hotspots = (Array.isArray(payload.hotspots) ? payload.hotspots : []).flatMap((value, index): CulturalSceneHotspot[] => {
    if (!isRecord(value) || !layers.has(value.evidenceLayer as CulturalEvidenceLayer)) return [];
    const label = text(value.label, 60);
    const prompt = text(value.prompt, 120);
    const answer = text(value.answer, 360);
    const reason = text(value.reason, 220);
    const evidenceLayer = value.evidenceLayer as CulturalEvidenceLayer;
    const evidenceSpan = validEvidenceSpan(normalizedText, evidenceLayer, text(value.evidenceSpan, 180));
    if (!label || !prompt || !answer || !reason || (evidenceLayer === "direct" && !evidenceSpan)) return [];
    const targetId = text(value.targetId, 60);
    return [{
      id: text(value.id, 60) || `hotspot-${index + 1}`,
      targetId: entityIds.has(targetId) ? targetId : "",
      label,
      prompt,
      answer,
      evidenceLayer,
      evidenceSpan,
      reason,
      zone: zones.has(String(value.zone)) ? value.zone as CulturalSceneHotspot["zone"] : "center",
      depth: depths.has(String(value.depth)) ? value.depth as CulturalSceneHotspot["depth"] : "middle",
    }];
  }).slice(0, 6);
  const suggestedChanges = (Array.isArray(payload.suggestedChanges) ? payload.suggestedChanges : []).flatMap((value, index): CulturalSceneChange[] => {
    if (!isRecord(value) || !["text", "overlay", "redraw"].includes(String(value.impact))) return [];
    const label = text(value.label, 50);
    const instruction = text(value.instruction, 180);
    return label && instruction ? [{ id: text(value.id, 50) || `change-${index + 1}`, label, instruction, impact: value.impact as CulturalSceneChange["impact"] }] : [];
  }).slice(0, 4);
  const ambientEffects = Array.isArray(payload.ambientEffects)
    ? payload.ambientEffects.filter((item): item is CulturalAmbientEffect => effects.has(item as CulturalAmbientEffect)).slice(0, 3)
    : [];
  return {
    schemaVersion: "1.0.0",
    requestId: createHash("sha256").update(`${normalizedText}:${Date.now()}`).digest("hex").slice(0, 20),
    generatedAt: new Date().toISOString(),
    provider: options.provider,
    model: options.model?.trim() || "gpt-5.6-luna",
    sourceText: normalizedText,
    canonicalSource: sourceBasis === "model-recalled" ? modelCanonicalSource : normalizedText,
    canonicalAttribution: sourceBasis === "model-recalled" ? modelCanonicalAttribution : "用户提供原文",
    sourceBasis,
    title: text(payload.title, 80) || "未命名文化现场",
    temporalLabel: text(payload.temporalLabel, 80) || "原文未明确",
    location: text(payload.location, 100) || "原文未明确",
    season: text(payload.season, 40) || "原文未明确",
    sceneKind: payload.sceneKind as CulturalSceneKind,
    summary: text(payload.summary, 400),
    narratorLine: text(payload.narratorLine, 360),
    visualBrief: text(payload.visualBrief, 1_800),
    characters,
    objects,
    hotspots,
    ambientEffects: ambientEffects.length ? ambientEffects : ["dust"],
    suggestedChanges,
    constraints: stringList(payload.constraints, 12, 240),
    exclusions: stringList(payload.exclusions, 10, 200),
    disclosure: sourceBasis === "model-recalled"
      ? "原典片段由模型根据典故名回忆，尚未接入外部版本校验；推断与视觉演绎已单独标记。"
      : "本轮直接证据仅来自用户输入原文；推断与视觉演绎已单独标记。",
  };
}

export async function answerCulturalSceneQuestion(
  sourceText: string,
  scene: CulturalSceneReport,
  question: string,
  options: CulturalSceneOptions,
): Promise<CulturalSceneQuestionResult> {
  const normalizedText = sourceText.trim().slice(0, 30_000);
  const normalizedQuestion = question.trim().slice(0, 500);
  const payload = await generateStructuredModelOutput(
    [
      "你是顶尖科技造物‘典籍穿越器’的现场观测智能。用户通过你向典籍中的旧时现场传话、观察、触摸、追问或改变环境。",
      "只能把输入原文当作直接证据，不得虚构外部典籍、书名、链接或页码。",
      "若答案可由原文直接支持，标 direct 且 evidenceSpan 必须逐字来自原文；否则标 inference 或 imagination。",
      "只有用户明确要求改变人物、环境、天气、时间、视角或证据层时 requiresRedraw 才为 true。",
      "visualInstruction 只写本轮画面需要改变什么和必须保持什么，不要包含接口或模型指令。",
      "scene.playState 是此前行动和已经发生的变化。必须延续这些后果，不得把世界重置；新动作成功或失败都要造成一个具体变化。",
      "answer 是穿越器对用户的口头报告：先确认看见了什么，再写用户行动造成的即时感官结果、人物反应和一个新的悬念，120 个汉字以内。不要解释玩法，不要给操作建议，不要列选项。",
      "如果 requiresRedraw 为 true，answer 还要能在新照片返回后直接充当随图介绍：以‘这就是变化后的现场……’自然开场，说清哪些地方变了、人物如何回应、哪些内容仍保持不变。",
      "reason 只说明证据边界，100 个汉字以内。",
      "stateChangeSummary 必须是下一轮仍然成立的一句具体现场状态；不要写空泛总结。",
    ].join("\n"),
    JSON.stringify({ sourceText: normalizedText, scene, question: normalizedQuestion }),
    "cultural_scene_question",
    questionSchema(),
    options,
  );
  if (!isRecord(payload) || !layers.has(payload.evidenceLayer as CulturalEvidenceLayer)) throw new Error("INVALID_QUESTION_OUTPUT");
  const evidenceLayer = payload.evidenceLayer as CulturalEvidenceLayer;
  const evidenceSpan = validEvidenceSpan(normalizedText, evidenceLayer, text(payload.evidenceSpan, 180));
  const answer = text(payload.answer, 600);
  const reason = text(payload.reason, 300);
  if (!answer || !reason || (evidenceLayer === "direct" && !evidenceSpan)) throw new Error("INVALID_QUESTION_OUTPUT");
  return {
    schemaVersion: "1.0.0",
    generatedAt: new Date().toISOString(),
    provider: options.provider,
    model: options.model?.trim() || "gpt-5.6-luna",
    answer,
    evidenceLayer,
    evidenceSpan,
    reason,
    requiresRedraw: payload.requiresRedraw === true,
    visualInstruction: text(payload.visualInstruction, 500),
    stateChangeSummary: text(payload.stateChangeSummary, 300),
    ambientEffect: effects.has(payload.ambientEffect as CulturalAmbientEffect) ? payload.ambientEffect as CulturalAmbientEffect : "none",
  };
}

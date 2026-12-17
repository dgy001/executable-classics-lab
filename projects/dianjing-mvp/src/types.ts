export type EvidenceLayer = "direct" | "inference" | "imagination";
export type AmbientEffect = "fire" | "smoke" | "dust" | "rain" | "snow" | "water" | "lantern" | "wind" | "none";

export interface SceneEntity {
  id: string;
  label: string;
  role: string;
  action: string;
  evidenceLayer: EvidenceLayer;
  evidenceSpan: string;
  reason: string;
  zone: "left" | "center" | "right";
  depth: "foreground" | "middle" | "background";
}

export interface SceneHotspot {
  id: string;
  targetId: string;
  label: string;
  prompt: string;
  answer: string;
  evidenceLayer: EvidenceLayer;
  evidenceSpan: string;
  reason: string;
  zone: "left" | "center" | "right";
  depth: "foreground" | "middle" | "background";
}

export interface SceneChange {
  id: string;
  label: string;
  instruction: string;
  impact: "text" | "overlay" | "redraw";
}

export interface SceneReport {
  schemaVersion: "1.0.0";
  requestId: string;
  generatedAt: string;
  provider: string;
  model: string;
  sourceText: string;
  canonicalSource: string;
  canonicalAttribution: string;
  sourceBasis: "user-provided" | "model-recalled";
  title: string;
  temporalLabel: string;
  location: string;
  season: string;
  sceneKind: string;
  summary: string;
  narratorLine: string;
  visualBrief: string;
  characters: SceneEntity[];
  objects: SceneEntity[];
  hotspots: SceneHotspot[];
  ambientEffects: AmbientEffect[];
  suggestedChanges: SceneChange[];
  constraints: string[];
  exclusions: string[];
  disclosure: string;
  playState?: { rememberedChanges?: string[]; recentDialogue?: unknown[] };
}

export interface QuestionResult {
  schemaVersion: "1.0.0";
  answer: string;
  evidenceLayer: EvidenceLayer;
  evidenceSpan: string;
  reason: string;
  requiresRedraw: boolean;
  visualInstruction: string;
  stateChangeSummary: string;
  ambientEffect: AmbientEffect;
  model: string;
}

export interface ImageResult {
  schemaVersion: "1.0.0";
  id: string;
  imageUrl: string;
  model: string;
  generatedAt: string;
  usedReferenceCount: number;
  cached: boolean;
  disclosure: string;
  assetType: "scene";
}

export interface HealthResult {
  ok: boolean;
  apiKeyConfigured: boolean;
  semanticExtraction: { configured: boolean; model: string; mode: string };
  imageGeneration: { configured: boolean; model: string };
}

export interface ScenePointResult {
  schemaVersion: "1.0.0";
  model: string;
  action: "enter" | "explain";
  clickedObject: string;
  confidence: "high" | "medium" | "low";
  observation: string;
  plainExplanation: string;
  whyDrawn: string;
  evidenceLayer: EvidenceLayer;
  sourceEvidence: string;
  nextSceneDescription: string;
  responseLine: string;
}

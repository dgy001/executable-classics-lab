export type EvidenceBasis = "direct" | "inference" | "visual-completion";
export type WorldEffect = "rain" | "snow" | "wind" | "night" | "mist" | "none";

export interface AllusionPlan {
  title: string;
  sourceLabel: string;
  originalExcerpt: string;
  paraphrase: string;
  openingLine: string;
  visualBrief: string;
  era: string;
  place: string;
  characters: string[];
  constraints: string[];
  exclusions: string[];
  verificationNote: string;
}

export interface VisualResult {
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

export interface VisionInteractionResult {
  schemaVersion: "1.0.0";
  kind: "enter" | "explain";
  label: string;
  narration: string;
  explanation: string;
  whyDrawn: string;
  evidenceQuote: string;
  evidenceBasis: EvidenceBasis;
  nextScenePrompt: string;
  model: string;
}

export interface WorldChangeResult {
  response: string;
  effect: WorldEffect;
  requiresRedraw: boolean;
  visualInstruction: string;
}

export interface WorldFrame {
  visual: VisualResult;
  title: string;
  narration: string;
  context: string;
  origin?: [number, number];
}

export type ArtworkKey = "hongmen" | "yueyang";
export type MotionPreset = "firelight" | "mist" | "dust" | "rain" | "still";
export type ExperienceMode = "perspective" | "revelation";
export type DramaticEngine = "information-gap" | "relationship" | "emotion" | "irony";

export interface RoleRelation {
  targetId: string;
  label: string;
}

export interface StoryRole {
  id: string;
  name: string;
  identity: string;
  anchorType: "figure" | "artifact";
  anchorLabel: string;
  x: number;
  y: number;
  known: string[];
  hears: string;
  intent: string;
  misbelief: string;
  momentPrompt: string;
  momentReveal: string;
  sourceAction: string;
  sourceActionPlain: string;
  choiceLabel: string;
  choiceResult: string;
  relations: RoleRelation[];
}

export interface StoryPackage {
  schemaVersion: "1.0.0";
  query: string;
  title: string;
  era: string;
  source: string;
  sourceExcerpt: string;
  experienceMode: ExperienceMode;
  dramaticEngine: DramaticEngine;
  emotionalCore: string;
  premise: string;
  prologue: string[];
  sceneTitle: string;
  sceneMoment: string;
  sceneRationale: string;
  observations: string[];
  roles: StoryRole[];
  epilogue: string[];
  aftermath: string;
  artwork: ArtworkKey;
  imagePrompt: string;
  imageUrl?: string;
  motionPreset: MotionPreset;
  generatedBy: "AI" | "curated";
  officialReference?: ShlReference;
  sourceResolution?: SourceResolution;
}

export interface SourceResolution {
  inputKind: "clue" | "original";
  title: string;
  work: string;
  era?: string;
  canonicalText: string;
  recognition: string;
  confidence: "high" | "medium" | "low";
  sourceUrl?: string;
  sourceTitle?: string;
}

export type LiveAssetKind = "story" | "narrative" | "image" | "hotspots";
export type LiveAssetOrigin = "generated" | "cache" | "curated";

export interface LiveAssetReceipt {
  id: "story" | "narrative" | "main-image" | "hotspots";
  kind: LiveAssetKind;
  label: string;
  fileName: string;
  arrivedAt: string;
  bytes: number;
  sha256: string;
  summary: string;
  count: number;
  total: number;
  origin: LiveAssetOrigin;
  previewUrl?: string;
}

export interface LiveAssetManifest {
  schemaVersion: "1.0.0";
  runId: string;
  query: string;
  startedAt: string;
  updatedAt: string;
  receipts: LiveAssetReceipt[];
}

export interface ShlReference {
  provider: "上海图书馆开放数据";
  dataset: string;
  query: string;
  connected: boolean;
  lookupStatus?: "matched" | "empty" | "unavailable";
  apiKeyUsed: boolean;
  resultCount: number;
  highlights: string[];
  referenceUrl: string;
  retrievalMode?: "official_live" | "verified_official_snapshot";
  matches?: Array<{ title: string; uri: string }>;
  workInfo?: { title: string; classificationCount: number; annotationCount: number };
  sourceBoundary?: string;
  sourceUse?: string;
  epilogueUse?: string;
  checkedAt?: string;
  records?: ShlReferenceRecord[];
  queries?: ShlQueryAudit[];
}

export interface ShlReferenceRecord {
  id: string;
  kind: "work" | "work-detail" | "instance" | "person" | "annotation";
  dataset: string;
  title: string;
  description: string;
  url: string;
  matchedBy: string;
  freshness: "live" | "workspace-cache";
}

export interface ShlQueryAudit {
  endpoint: string;
  dataset: string;
  query: string;
  status: "returned" | "empty" | "failed";
  resultCount: number;
  transport?: "official-proxy" | "direct";
  failureReason?: string;
}

export type ShadowAction = "enter" | "gesture" | "raise" | "write" | "strike" | "recoil" | "bow" | "walk" | "play" | "still";

export interface ShadowRoleAsset {
  id: string;
  name: string;
  identity: string;
  skinUrl: string;
}

export interface ShadowScene {
  title: string;
  plain: string;
  source: string;
  backgroundUrl: string;
  roles: Array<{ id: string; action: ShadowAction }>;
}

export interface ShadowPackage {
  schemaVersion: "1.0.0";
  query: string;
  title: string;
  era: string;
  source: string;
  roles: ShadowRoleAsset[];
  scenes: ShadowScene[];
  generatedBy: "AI-assets+code-motion";
  cached: boolean;
  experienceUrl?: string;
}

export type ShadowAssetKind = "role" | "background" | "prop" | "motion";
export type ShadowAssetOrigin = "generated-now" | "generated-cache" | "local-fallback";

export interface ShadowAssetArrival {
  id: string;
  kind: ShadowAssetKind;
  label: string;
  fileName: string;
  arrivedAt: string;
  previewUrl?: string;
  origin: ShadowAssetOrigin;
}

export interface ShadowAssetCount {
  completed: number;
  total: number;
}

export interface ShadowAssetProgress {
  schemaVersion: "1.0.0";
  stage: "planning" | "rigging" | "generating" | "assembling" | "complete";
  message: string;
  storyPreview?: { title: string; scenes: Array<{ title: string; plain: string }> };
  roles: ShadowAssetCount;
  backgrounds: ShadowAssetCount;
  props: ShadowAssetCount;
  motion: ShadowAssetCount;
  arrivals: ShadowAssetArrival[];
  updatedAt: string;
  manifestUrl?: string;
  experienceUrl?: string;
}

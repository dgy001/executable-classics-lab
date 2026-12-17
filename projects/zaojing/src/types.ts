export type EvidenceStatus = "supported" | "verify" | "anachronism";

export interface Source {
  id: string;
  provider: string;
  dataset: string;
  title: string;
  uri: string;
  interface: string;
  fields: string[];
  accessedAt: string;
  rawExcerpt: string;
  rightsStatus: string;
}

export interface Claim {
  id: string;
  title: string;
  text: string;
  status: EvidenceStatus;
  confidence: "high" | "medium" | "low";
  sourceRefs: string[];
  reasoning: string;
  coverage: string;
  caveat: string;
  evidenceKind?: "historical" | "coverage-gap" | "related-reference";
  researchDimension?: string;
  query?: string;
  suggestedDatasets?: string[];
}

export interface MediaAsset {
  id: string;
  title: string;
  url: string;
  alt: string;
  date: string;
  note?: string;
  sourceRef: string;
  kind: "photo" | "poster" | "building";
  section: "character" | "street" | "transport" | "cafe" | "visual";
}

export interface ResearchItem {
  id: string;
  title: string;
  meta: string;
  note: string;
  claimRef: string;
  mediaRef?: string;
}

export interface ResearchGroup {
  id: string;
  eyebrow: string;
  title: string;
  summary: string;
  items: ResearchItem[];
}

export interface AuditFinding {
  id: string;
  line: number;
  token: string;
  status: EvidenceStatus;
  message: string;
  claimRef: string;
}

export interface SceneResearchData {
  schemaVersion: string;
  generatedAt: string;
  project: {
    name: string;
    promise: string;
    audience: string[];
    geographicScope: string;
    temporalScope: { from: number; to: number };
    evidenceLabels: Record<EvidenceStatus, string>;
  };
  scene: {
    id: string;
    title: string;
    year: number;
    season: string;
    timeOfDay: string;
    location: string;
    route: string[];
    character: string[];
    script: string[];
    researchDimensions: string[];
  };
  sources: Source[];
  claims: Claim[];
  media: MediaAsset[];
  groups: ResearchGroup[];
  audit: AuditFinding[];
}

export interface ScopeAssessment {
  eligible: boolean;
  yearInScope: boolean;
  locationInScope: boolean;
  label: "within-scope" | "missing-context" | "outside-scope";
  message: string;
}

export interface ParsedScene {
  rawText: string;
  lines: string[];
  year?: number;
  month?: number;
  day?: number;
  season: string;
  timeOfDay: string;
  location: string;
  route: string[];
  character: string[];
  researchDimensions: string[];
  confidence: number;
  scope: ScopeAssessment;
}

export interface ResearchSession {
  parsed: ParsedScene;
  claims: Claim[];
  audit: AuditFinding[];
  relatedMediaRefs: string[];
  reviewedTokenCount: number;
  retrievalLabel: string;
}

export interface PropContext {
  year?: number;
  location: string;
  identity: string;
}

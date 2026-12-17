import type { Claim, EvidenceStatus, ParsedScene, PropContext, ResearchSession } from "../src/types.ts";

export type OfficialDataset =
  | "road"
  | "geoname"
  | "architecture"
  | "theater"
  | "event"
  | "movie"
  | "photo"
  | "article"
  | "picture";

export type OfficialAccess = "public-linked-data" | "competition-api-key";
export type ExecutionPolicy = "verified-local-only" | "live-official";
export type RetrievalProgressPhase = "semantic" | "official" | "public" | "synthesis" | "finalizing";

export interface RetrievalProgress {
  phase: RetrievalProgressPhase;
  label: string;
  completed: number;
  total: number;
}

export type RetrievalProgressCallback = (progress: RetrievalProgress) => void;

export interface EndpointDefinition {
  dataset: OfficialDataset;
  access: OfficialAccess;
  label: string;
  path: string;
  responseCollection: "data" | "jp" | "datas";
  expectedFields: string[];
}

export interface OfficialQueryTask {
  id: string;
  dataset: OfficialDataset;
  access: OfficialAccess;
  label: string;
  endpoint: string;
  params: Record<string, string>;
  reason: string;
  expectedFields: string[];
  executed: boolean;
  state: "planned" | "cache-hit" | "success" | "empty" | "unauthorized" | "error";
  resultCount: number;
}

export interface CandidateScore {
  total: number;
  temporal: number;
  place: number;
  lexical: number;
  traceability: number;
}

export interface RetrievalCandidate {
  id: string;
  dataset: OfficialDataset;
  datasetLabel: string;
  title: string;
  description: string;
  date?: string;
  uri?: string;
  imageUrl?: string;
  sourceTaskId: string;
  score: CandidateScore;
  adjudicationState: "candidate-retrieved-not-adjudicated";
  rawFields: string[];
}

export interface EvidenceCandidateLink {
  candidateId: string;
  affinityScore: number;
  signals: string[];
}

export interface EvidencePacket {
  claimId: string;
  claimTitle: string;
  adjudicatedStatus: EvidenceStatus;
  localSourceRefs: string[];
  candidateLinks: EvidenceCandidateLink[];
  reviewState: "local-sources-linked" | "candidate-review-required" | "retrieval-needed";
  guardrail: string;
}

export type RetrievalMode = "local-snapshot" | "live-public-linked-data" | "live-official-api" | "live-provider-degraded";
export type ProviderStatus = "not-configured" | "not-run" | "not-run-policy" | "available" | "partial" | "unauthorized" | "error";

export type SemanticResearchDimension = "服装" | "交通" | "建筑" | "店铺" | "广告" | "食物" | "物价" | "语言" | "家具" | "道具";
export type SemanticExtractionMode = "structured-ai" | "rule-fallback" | "ai-degraded-rule-fallback" | "not-run-scope-gate" | "not-run-execution-policy";

export interface SemanticCue {
  line: number;
  evidenceSpan: string;
  object: string;
  dimension: SemanticResearchDimension;
  rationale: string;
  queryTerms: string[];
}

export interface SemanticExtractionReport {
  schemaVersion: "1.0.0";
  mode: SemanticExtractionMode;
  provider: "OpenAI Responses API" | "GPT Luna proxy";
  model: string;
  configured: boolean;
  inputLineCount: number;
  processedLineCount: number;
  cues: SemanticCue[];
  rejectedCueCount: number;
  addedFindingCount: number;
  duplicateCueCount: number;
  notice: string;
}

export interface RetrievalStats {
  planned: number;
  executed: number;
  succeeded: number;
  empty: number;
  failed: number;
  cacheHits: number;
  candidates: number;
}

export interface RetrievalReport {
  schemaVersion: "1.2.0";
  requestId: string;
  generatedAt: string;
  executionPolicy: ExecutionPolicy;
  mode: RetrievalMode;
  providerStatus: ProviderStatus;
  apiKeyConfigured: boolean;
  semanticExtraction: SemanticExtractionReport;
  localSession: ResearchSession;
  parsedScene: ParsedScene;
  queryPlan: OfficialQueryTask[];
  candidates: RetrievalCandidate[];
  evidencePackets: EvidencePacket[];
  stats: RetrievalStats;
  warnings: string[];
  adjudicationNotice: string;
  researchExpansion?: ResearchExpansionReport;
}

export interface PropRetrievalReport {
  schemaVersion: "1.2.0";
  requestId: string;
  generatedAt: string;
  executionPolicy: ExecutionPolicy;
  mode: RetrievalMode;
  providerStatus: ProviderStatus;
  apiKeyConfigured: boolean;
  query: string;
  context: PropContext;
  localVerdict: Claim;
  parsedScene: ParsedScene;
  queryPlan: OfficialQueryTask[];
  candidates: RetrievalCandidate[];
  evidencePackets: EvidencePacket[];
  stats: RetrievalStats;
  warnings: string[];
  adjudicationNotice: string;
}

export interface AuditFindingRun {
  findingId: string;
  line: number;
  token: string;
  claimId: string;
  queryTaskIds: string[];
}

export interface AuditRetrievalReport extends RetrievalReport {
  scriptText: string;
  findingRuns: AuditFindingRun[];
}

export interface RetrievalOptions {
  text: string;
  executionPolicy?: ExecutionPolicy;
  apiKey?: string;
  aiApiKey?: string;
  aiModel?: string;
  aiEndpoint?: string;
  aiProvider?: SemanticExtractionReport["provider"];
  aiApiStyle?: "responses" | "chat-completions" | "codex-cli";
  aiFetchImpl?: typeof fetch;
  aiTimeoutMs?: number;
  fetchImpl?: typeof fetch;
  cacheDir?: string;
  cacheTtlMs?: number;
  timeoutMs?: number;
  onProgress?: RetrievalProgressCallback;
  now?: () => Date;
}

export interface PropRetrievalOptions {
  query: string;
  context: PropContext;
  executionPolicy?: ExecutionPolicy;
  apiKey?: string;
  fetchImpl?: typeof fetch;
  cacheDir?: string;
  cacheTtlMs?: number;
  timeoutMs?: number;
  onProgress?: RetrievalProgressCallback;
  now?: () => Date;
}

export interface AuditRetrievalOptions {
  text: string;
  executionPolicy?: ExecutionPolicy;
  apiKey?: string;
  aiApiKey?: string;
  aiModel?: string;
  aiEndpoint?: string;
  aiProvider?: SemanticExtractionReport["provider"];
  aiApiStyle?: "responses" | "chat-completions" | "codex-cli";
  aiFetchImpl?: typeof fetch;
  aiTimeoutMs?: number;
  fetchImpl?: typeof fetch;
  cacheDir?: string;
  cacheTtlMs?: number;
  timeoutMs?: number;
  onProgress?: RetrievalProgressCallback;
  now?: () => Date;
}

export interface CachedResponse {
  schemaVersion: "1.0.0";
  capturedAt: string;
  endpoint: string;
  params: Record<string, string>;
  payload: unknown;
}

export interface PublicArchiveCandidate {
  id: string;
  title: string;
  description: string;
  date?: string;
  uri: string;
  imageUrl?: string;
  provider: "Wikimedia Commons" | "Internet Archive";
  materialType?: "image" | "archive";
  license?: string;
}

export interface PublicArchiveReport {
  schemaVersion: "1.0.0";
  query: string;
  translatedQuery: string;
  providerStatus: "available" | "empty" | "error";
  candidates: PublicArchiveCandidate[];
  warning?: string;
}

export type ProductionJudgmentState = "adopt" | "provisional" | "hold" | "avoid";
export type ProductionJudgmentBasis = "historical-evidence" | "evidence-and-inference" | "model-prior";

export interface ProductionJudgmentFact {
  text: string;
  sourceIds: string[];
}

export interface ProductionJudgment {
  claimId: string;
  state: ProductionJudgmentState;
  basis: ProductionJudgmentBasis;
  confidence: number;
  verdict: string;
  action: string;
  facts: ProductionJudgmentFact[];
  inferences: string[];
  alternatives: string[];
  missing: string;
}

export interface ResearchExpansionQuery {
  id: string;
  label: string;
  query: string;
  claimIds: string[];
  providerStatus: PublicArchiveReport["providerStatus"];
  candidateIds: string[];
}

export interface ResearchExpansionReport {
  schemaVersion: "1.0.0";
  mode: "ai-synthesized" | "search-only" | "not-run-policy" | "not-run-scope-gate" | "degraded";
  provider: SemanticExtractionReport["provider"];
  model: string;
  queries: ResearchExpansionQuery[];
  candidates: PublicArchiveCandidate[];
  judgments: ProductionJudgment[];
  stats: {
    searched: number;
    candidates: number;
    withImages: number;
    judged: number;
    provisional: number;
    held: number;
  };
  notice: string;
}

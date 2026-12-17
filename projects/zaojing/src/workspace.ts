import type { AuditRetrievalReport, ExecutionPolicy, PropRetrievalReport, RetrievalCandidate, RetrievalReport } from "../server/types.ts";
import { isCanonicalOfficialImageUrl } from "./official-media.ts";
import type { CandidateAdjudication } from "./adjudication.ts";
import type { ReviewArchiveBatch, ReviewArchiveReason, RevisionImpact } from "./revision-history.ts";
import type { Claim, EvidenceStatus, PropContext, ResearchSession, Source } from "./types.ts";

export const WORKSPACE_SCHEMA_VERSION = "1.5.0" as const;
export const DEFAULT_WORKSPACE_ID = "zaojing-pipeline-default";

export type WorkspaceMode = "research" | "prop" | "audit";

export interface PersistedPropState {
  query: string;
  context: PropContext;
  result: Claim;
  report?: PropRetrievalReport;
}

export interface PersistedAuditState {
  draft: string;
  report?: AuditRetrievalReport;
  fileName?: string;
  dirty: boolean;
}

export interface WorkspaceState {
  activeMode: WorkspaceMode;
  executionPolicy: ExecutionPolicy;
  currentDraft: string;
  currentSession: ResearchSession;
  sceneEditing: boolean;
  sceneBuilt: boolean;
  sceneRetrieval?: RetrievalReport;
  prop: PersistedPropState;
  audit: PersistedAuditState;
  adjudications: CandidateAdjudication[];
  adjudicationSources: Source[];
  reviewArchive: ReviewArchiveBatch[];
}

export interface WorkspaceSnapshot {
  schemaVersion: typeof WORKSPACE_SCHEMA_VERSION;
  workspaceId: string;
  revision: number;
  savedAt: string;
  sceneFingerprint: string;
  checksum: string;
  state: WorkspaceState;
}

export interface WorkspaceSaveRequest {
  expectedRevision: number | null;
  state: WorkspaceState;
}

export class WorkspaceValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "WorkspaceValidationError";
    this.code = code;
  }
}

function fail(code: string, message: string): never {
  throw new WorkspaceValidationError(code, message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyStrings(value: unknown, maximum = 400): value is string[] {
  return Array.isArray(value) && value.length <= maximum && value.every((item) => typeof item === "string");
}

function isHttpUri(value: string): boolean {
  try {
    const uri = new URL(value);
    return uri.protocol === "http:" || uri.protocol === "https:";
  } catch {
    return false;
  }
}

function isAllowedQueryEndpoint(value: string): boolean {
  if (/^\/[a-zA-Z0-9/_-]+$/.test(value) && !value.includes("..")) return true;
  try {
    const uri = new URL(value);
    return uri.protocol === "https:" && uri.hostname === "data1.library.sh.cn";
  } catch {
    return false;
  }
}

function normalizeText(value: string): string {
  return value.trim().replaceAll("\r\n", "\n").replaceAll("\r", "\n");
}

function assertString(record: Record<string, unknown>, key: string, path: string, maximum = 160_000): string {
  const value = record[key];
  if (typeof value !== "string" || value.length > maximum) fail("INVALID_FIELD", `${path}.${key} 必须是长度不超过 ${maximum} 的文本。`);
  return value;
}

function assertBoolean(record: Record<string, unknown>, key: string, path: string): boolean {
  const value = record[key];
  if (typeof value !== "boolean") fail("INVALID_FIELD", `${path}.${key} 必须是布尔值。`);
  return value;
}

function assertInteger(record: Record<string, unknown>, key: string, path: string, minimum = 0): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum) fail("INVALID_FIELD", `${path}.${key} 必须是有效整数。`);
  return value;
}

function assertRecord(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) fail("INVALID_FIELD", `${path} 必须是对象。`);
  return value;
}

function assertUnique(values: string[], path: string): void {
  if (new Set(values).size !== values.length) fail("DUPLICATE_ID", `${path} 含有重复标识。`);
}

function assertNoSecrets(value: unknown, path = "state", seen = new WeakSet<object>()): void {
  if (typeof value !== "object" || value === null) return;
  if (seen.has(value)) fail("CYCLIC_STATE", `${path} 不能包含循环引用。`);
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoSecrets(item, `${path}[${index}]`, seen));
    seen.delete(value);
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    if (/^(?:api[-_ ]?key|authorization|access[-_ ]?token|secret)$/i.test(key)) {
      fail("SECRET_FIELD", `${path}.${key} 属于禁止持久化的凭据字段。`);
    }
    assertNoSecrets(nested, `${path}.${key}`, seen);
  }
  seen.delete(value);
}

function validateClaim(value: unknown, path: string): Claim {
  const record = assertRecord(value, path);
  const status = assertString(record, "status", path, 20);
  const confidence = assertString(record, "confidence", path, 20);
  if (!(status === "supported" || status === "verify" || status === "anachronism")) fail("INVALID_CLAIM", `${path}.status 无效。`);
  if (!(confidence === "high" || confidence === "medium" || confidence === "low")) fail("INVALID_CLAIM", `${path}.confidence 无效。`);
  if (!hasOnlyStrings(record.sourceRefs, 500)) fail("INVALID_CLAIM", `${path}.sourceRefs 无效。`);
  const evidenceKind = record.evidenceKind;
  if (evidenceKind !== undefined && !(evidenceKind === "historical" || evidenceKind === "coverage-gap" || evidenceKind === "related-reference")) {
    fail("INVALID_CLAIM", `${path}.evidenceKind 无效。`);
  }
  if (record.researchDimension !== undefined && (typeof record.researchDimension !== "string" || record.researchDimension.length > 100)) {
    fail("INVALID_CLAIM", `${path}.researchDimension 无效。`);
  }
  if (record.query !== undefined && (typeof record.query !== "string" || record.query.length > 2_000)) {
    fail("INVALID_CLAIM", `${path}.query 无效。`);
  }
  if (record.suggestedDatasets !== undefined && !hasOnlyStrings(record.suggestedDatasets, 100)) {
    fail("INVALID_CLAIM", `${path}.suggestedDatasets 无效。`);
  }
  assertString(record, "id", path, 240);
  assertString(record, "title", path, 2_000);
  assertString(record, "text", path, 20_000);
  assertString(record, "reasoning", path, 20_000);
  assertString(record, "coverage", path, 20_000);
  assertString(record, "caveat", path, 20_000);
  return value as Claim;
}

function validateParsedScene(value: unknown, path: string): Record<string, unknown> {
  const parsed = assertRecord(value, path);
  const rawText = assertString(parsed, "rawText", path, 120_000);
  if (!rawText.trim()) fail("EMPTY_SCENE", `${path}.rawText 不能为空。`);
  if (!hasOnlyStrings(parsed.lines, 20_000) || !hasOnlyStrings(parsed.route, 100) || !hasOnlyStrings(parsed.character, 100) || !hasOnlyStrings(parsed.researchDimensions, 100)) {
    fail("INVALID_SESSION", `${path} 的数组字段无效。`);
  }
  if (parsed.year !== undefined && (typeof parsed.year !== "number" || !Number.isInteger(parsed.year) || parsed.year < 1800 || parsed.year > 2099)) {
    fail("INVALID_SESSION", `${path}.year 无效。`);
  }
  assertString(parsed, "season", path, 100);
  assertString(parsed, "timeOfDay", path, 100);
  assertString(parsed, "location", path, 500);
  if (typeof parsed.confidence !== "number" || !Number.isFinite(parsed.confidence) || parsed.confidence < 0 || parsed.confidence > 100) {
    fail("INVALID_SESSION", `${path}.confidence 无效。`);
  }
  const scope = assertRecord(parsed.scope, `${path}.scope`);
  assertBoolean(scope, "eligible", `${path}.scope`);
  assertBoolean(scope, "yearInScope", `${path}.scope`);
  assertBoolean(scope, "locationInScope", `${path}.scope`);
  const label = assertString(scope, "label", `${path}.scope`, 30);
  if (!(label === "within-scope" || label === "missing-context" || label === "outside-scope")) fail("INVALID_SESSION", `${path}.scope.label 无效。`);
  assertString(scope, "message", `${path}.scope`, 2_000);
  return parsed;
}

function validateSession(value: unknown, path: string): ResearchSession {
  const record = assertRecord(value, path);
  validateParsedScene(record.parsed, `${path}.parsed`);

  if (!Array.isArray(record.claims) || record.claims.length > 500) fail("INVALID_SESSION", `${path}.claims 无效。`);
  const claims = record.claims.map((claim, index) => validateClaim(claim, `${path}.claims[${index}]`));
  assertUnique(claims.map((claim) => claim.id), `${path}.claims`);
  if (!Array.isArray(record.audit) || record.audit.length > 2_000) fail("INVALID_SESSION", `${path}.audit 无效。`);
  for (const [index, item] of record.audit.entries()) {
    const finding = assertRecord(item, `${path}.audit[${index}]`);
    assertString(finding, "id", `${path}.audit[${index}]`, 240);
    assertInteger(finding, "line", `${path}.audit[${index}]`, 1);
    assertString(finding, "token", `${path}.audit[${index}]`, 500);
    const status = assertString(finding, "status", `${path}.audit[${index}]`, 20);
    if (!(status === "supported" || status === "verify" || status === "anachronism")) fail("INVALID_SESSION", `${path}.audit[${index}].status 无效。`);
    assertString(finding, "message", `${path}.audit[${index}]`, 20_000);
    const claimRef = assertString(finding, "claimRef", `${path}.audit[${index}]`, 240);
    if (!claims.some((claim) => claim.id === claimRef)) fail("ORPHAN_FINDING", `${path}.audit[${index}] 引用了不存在的主张。`);
  }
  if (!hasOnlyStrings(record.relatedMediaRefs, 500)) fail("INVALID_SESSION", `${path}.relatedMediaRefs 无效。`);
  assertInteger(record, "reviewedTokenCount", path);
  assertString(record, "retrievalLabel", path, 2_000);
  return value as ResearchSession;
}

function validateCandidate(value: unknown, path: string): RetrievalCandidate {
  const record = assertRecord(value, path);
  assertString(record, "id", path, 500);
  assertString(record, "dataset", path, 50);
  assertString(record, "datasetLabel", path, 500);
  assertString(record, "title", path, 4_000);
  assertString(record, "description", path, 20_000);
  if (record.date !== undefined && (typeof record.date !== "string" || record.date.length > 200)) fail("INVALID_CANDIDATE", `${path}.date 无效。`);
  if (record.uri !== undefined && (typeof record.uri !== "string" || !isHttpUri(record.uri))) fail("INVALID_CANDIDATE", `${path}.uri 必须是 HTTP(S) 地址。`);
  if (record.imageUrl !== undefined && (typeof record.imageUrl !== "string" || !isCanonicalOfficialImageUrl(record.imageUrl))) fail("INVALID_CANDIDATE", `${path}.imageUrl 必须是规范化的上图官方 HTTPS 图片地址。`);
  assertString(record, "sourceTaskId", path, 500);
  if (record.adjudicationState !== "candidate-retrieved-not-adjudicated") fail("INVALID_CANDIDATE_STATE", `${path} 不能把检索候选伪装成已裁定史料。`);
  if (!hasOnlyStrings(record.rawFields, 500)) fail("INVALID_CANDIDATE", `${path}.rawFields 无效。`);
  const score = assertRecord(record.score, `${path}.score`);
  for (const key of ["total", "temporal", "place", "lexical", "traceability"]) {
    if (typeof score[key] !== "number" || !Number.isFinite(score[key])) fail("INVALID_CANDIDATE", `${path}.score.${key} 无效。`);
  }
  return value as RetrievalCandidate;
}

interface ValidatedReport {
  report: RetrievalReport | PropRetrievalReport | AuditRetrievalReport;
  candidates: RetrievalCandidate[];
  packetPairs: Set<string>;
}

function validateReport(value: unknown, path: string, kind: "scene" | "prop" | "audit"): ValidatedReport {
  const record = assertRecord(value, path);
  if (record.schemaVersion !== "1.2.0") fail("INVALID_REPORT", `${path}.schemaVersion 不受支持。`);
  assertString(record, "requestId", path, 500);
  const generatedAt = assertString(record, "generatedAt", path, 100);
  if (!Number.isFinite(Date.parse(generatedAt))) fail("INVALID_REPORT", `${path}.generatedAt 无效。`);
  const executionPolicy = assertString(record, "executionPolicy", path, 50);
  if (!(executionPolicy === "verified-local-only" || executionPolicy === "live-official")) fail("INVALID_REPORT", `${path}.executionPolicy 无效。`);
  const mode = assertString(record, "mode", path, 50);
  if (!(mode === "local-snapshot" || mode === "live-public-linked-data" || mode === "live-official-api" || mode === "live-provider-degraded")) fail("INVALID_REPORT", `${path}.mode 无效。`);
  const providerStatus = assertString(record, "providerStatus", path, 50);
  if (!["not-configured", "not-run", "not-run-policy", "available", "partial", "unauthorized", "error"].includes(providerStatus)) fail("INVALID_REPORT", `${path}.providerStatus 无效。`);
  assertBoolean(record, "apiKeyConfigured", path);
  let localSession: ResearchSession | undefined;
  if (kind !== "prop") localSession = validateSession(record.localSession, `${path}.localSession`);
  else if (record.localSession !== undefined) fail("REPORT_KIND_MISMATCH", `${path} 的 Prop 报告不得包含 Scene 会话。`);
  if (kind !== "prop") {
    const semantic = assertRecord(record.semanticExtraction, `${path}.semanticExtraction`);
    if (semantic.schemaVersion !== "1.0.0" || !(semantic.provider === "OpenAI Responses API" || semantic.provider === "GPT Luna proxy")) fail("INVALID_REPORT", `${path}.semanticExtraction 契约无效。`);
    const semanticMode = assertString(semantic, "mode", `${path}.semanticExtraction`, 60);
    if (!['structured-ai', 'rule-fallback', 'ai-degraded-rule-fallback', 'not-run-scope-gate', 'not-run-execution-policy'].includes(semanticMode)) fail("INVALID_REPORT", `${path}.semanticExtraction.mode 无效。`);
    assertString(semantic, "model", `${path}.semanticExtraction`, 160);
    assertBoolean(semantic, "configured", `${path}.semanticExtraction`);
    const inputLineCount = assertInteger(semantic, "inputLineCount", `${path}.semanticExtraction`);
    const processedLineCount = assertInteger(semantic, "processedLineCount", `${path}.semanticExtraction`);
    const rejectedCueCount = assertInteger(semantic, "rejectedCueCount", `${path}.semanticExtraction`);
    const addedFindingCount = assertInteger(semantic, "addedFindingCount", `${path}.semanticExtraction`);
    const duplicateCueCount = assertInteger(semantic, "duplicateCueCount", `${path}.semanticExtraction`);
    assertString(semantic, "notice", `${path}.semanticExtraction`, 4_000);
    if (processedLineCount > inputLineCount) fail("INVALID_REPORT", `${path}.semanticExtraction 处理行数超过输入。`);
    if (!Array.isArray(semantic.cues) || semantic.cues.length > 24) fail("INVALID_REPORT", `${path}.semanticExtraction.cues 无效。`);
    const allowedDimensions = ["服装", "交通", "建筑", "店铺", "广告", "食物", "物价", "语言", "家具", "道具"];
    for (const [index, cueValue] of semantic.cues.entries()) {
      const cue = assertRecord(cueValue, `${path}.semanticExtraction.cues[${index}]`);
      const line = assertInteger(cue, "line", `${path}.semanticExtraction.cues[${index}]`, 1);
      const evidenceSpan = assertString(cue, "evidenceSpan", `${path}.semanticExtraction.cues[${index}]`, 160);
      const object = assertString(cue, "object", `${path}.semanticExtraction.cues[${index}]`, 80);
      const dimension = assertString(cue, "dimension", `${path}.semanticExtraction.cues[${index}]`, 20);
      assertString(cue, "rationale", `${path}.semanticExtraction.cues[${index}]`, 240);
      if (!hasOnlyStrings(cue.queryTerms, 6) || !allowedDimensions.includes(dimension)) fail("INVALID_REPORT", `${path}.semanticExtraction.cues[${index}] 字段无效。`);
      const scriptLine = localSession?.parsed.lines[line - 1];
      if (line > processedLineCount || !scriptLine?.includes(evidenceSpan) || !evidenceSpan.includes(object)) fail("INVALID_REPORT", `${path}.semanticExtraction.cues[${index}] 无法回指剧本原文。`);
    }
    if (addedFindingCount + duplicateCueCount > semantic.cues.length || rejectedCueCount > 24) fail("INVALID_REPORT", `${path}.semanticExtraction 计数不一致。`);
    if (semanticMode !== "structured-ai" && semantic.cues.length) fail("INVALID_REPORT", `${path}.semanticExtraction 回退模式不得携带模型线索。`);
  } else if (record.semanticExtraction !== undefined) {
    fail("REPORT_KIND_MISMATCH", `${path} 的 Prop 报告不得包含语义拆解运行。`);
  }
  const propVerdict = kind === "prop" ? validateClaim(record.localVerdict, `${path}.localVerdict`) : undefined;
  const reportClaimIds = new Set(kind === "prop" ? [propVerdict?.id ?? ""] : localSession?.claims.map((claim) => claim.id) ?? []);
  validateParsedScene(record.parsedScene, `${path}.parsedScene`);
  if (!Array.isArray(record.queryPlan) || record.queryPlan.length > 500) fail("INVALID_REPORT", `${path}.queryPlan 无效。`);
  const taskIds: string[] = [];
  for (const [index, item] of record.queryPlan.entries()) {
    const task = assertRecord(item, `${path}.queryPlan[${index}]`);
    taskIds.push(assertString(task, "id", `${path}.queryPlan[${index}]`, 500));
    assertString(task, "dataset", `${path}.queryPlan[${index}]`, 50);
    const access = assertString(task, "access", `${path}.queryPlan[${index}]`, 50);
    if (!(access === "public-linked-data" || access === "competition-api-key")) fail("INVALID_REPORT", `${path}.queryPlan[${index}].access 无效。`);
    assertString(task, "label", `${path}.queryPlan[${index}]`, 500);
    const endpoint = assertString(task, "endpoint", `${path}.queryPlan[${index}]`, 2_000);
    if (!isAllowedQueryEndpoint(endpoint)) fail("INVALID_REPORT", `${path}.queryPlan[${index}].endpoint 无效。`);
    const params = assertRecord(task.params, `${path}.queryPlan[${index}].params`);
    if (!Object.values(params).every((item) => typeof item === "string")) fail("INVALID_REPORT", `${path}.queryPlan[${index}].params 必须只含文本。`);
    assertString(task, "reason", `${path}.queryPlan[${index}]`, 2_000);
    if (!hasOnlyStrings(task.expectedFields, 500)) fail("INVALID_REPORT", `${path}.queryPlan[${index}].expectedFields 无效。`);
    assertBoolean(task, "executed", `${path}.queryPlan[${index}]`);
    const state = assertString(task, "state", `${path}.queryPlan[${index}]`, 30);
    if (!["planned", "cache-hit", "success", "empty", "unauthorized", "error"].includes(state)) fail("INVALID_REPORT", `${path}.queryPlan[${index}].state 无效。`);
    assertInteger(task, "resultCount", `${path}.queryPlan[${index}]`);
  }
  assertUnique(taskIds, `${path}.queryPlan`);
  if (!Array.isArray(record.candidates) || record.candidates.length > 2_000) fail("INVALID_REPORT", `${path}.candidates 无效。`);
  const candidates = record.candidates.map((candidate, index) => validateCandidate(candidate, `${path}.candidates[${index}]`));
  assertUnique(candidates.map((candidate) => candidate.id), `${path}.candidates`);
  if (candidates.some((candidate) => !taskIds.includes(candidate.sourceTaskId))) fail("ORPHAN_CANDIDATE_TASK", `${path} 含有找不到查询任务的候选。`);
  const candidateIds = new Set(candidates.map((candidate) => candidate.id));
  if (!Array.isArray(record.evidencePackets) || record.evidencePackets.length > 2_000) fail("INVALID_REPORT", `${path}.evidencePackets 无效。`);
  const packetPairs = new Set<string>();
  for (const [index, item] of record.evidencePackets.entries()) {
    const packet = assertRecord(item, `${path}.evidencePackets[${index}]`);
    const claimId = assertString(packet, "claimId", `${path}.evidencePackets[${index}]`, 240);
    if (!reportClaimIds.has(claimId)) fail("ORPHAN_EVIDENCE_PACKET", `${path} 的 Evidence Packet 引用了不存在的运行主张。`);
    assertString(packet, "claimTitle", `${path}.evidencePackets[${index}]`, 2_000);
    const status = assertString(packet, "adjudicatedStatus", `${path}.evidencePackets[${index}]`, 20);
    if (!(status === "supported" || status === "verify" || status === "anachronism")) fail("INVALID_REPORT", `${path}.evidencePackets[${index}].adjudicatedStatus 无效。`);
    if (!hasOnlyStrings(packet.localSourceRefs, 500) || !Array.isArray(packet.candidateLinks)) fail("INVALID_REPORT", `${path}.evidencePackets[${index}] 关联字段无效。`);
    for (const [linkIndex, itemLink] of packet.candidateLinks.entries()) {
      const link = assertRecord(itemLink, `${path}.evidencePackets[${index}].candidateLinks[${linkIndex}]`);
      const candidateId = assertString(link, "candidateId", `${path}.evidencePackets[${index}].candidateLinks[${linkIndex}]`, 500);
      if (!candidateIds.has(candidateId)) fail("ORPHAN_CANDIDATE_LINK", `${path} 的 Evidence Packet 引用了不存在的候选。`);
      if (typeof link.affinityScore !== "number" || !Number.isFinite(link.affinityScore)) fail("INVALID_REPORT", `${path} 的候选关联分无效。`);
      if (!hasOnlyStrings(link.signals, 100)) fail("INVALID_REPORT", `${path} 的候选关联信号无效。`);
      packetPairs.add(`${claimId}::${candidateId}`);
    }
    const reviewState = assertString(packet, "reviewState", `${path}.evidencePackets[${index}]`, 50);
    if (!["local-sources-linked", "candidate-review-required", "retrieval-needed"].includes(reviewState)) fail("INVALID_REPORT", `${path}.evidencePackets[${index}].reviewState 无效。`);
    assertString(packet, "guardrail", `${path}.evidencePackets[${index}]`, 4_000);
  }
  const stats = assertRecord(record.stats, `${path}.stats`);
  for (const key of ["planned", "executed", "succeeded", "empty", "failed", "cacheHits", "candidates"]) assertInteger(stats, key, `${path}.stats`);
  if (!hasOnlyStrings(record.warnings, 500)) fail("INVALID_REPORT", `${path}.warnings 无效。`);
  assertString(record, "adjudicationNotice", path, 4_000);

  if (kind === "scene" && ("scriptText" in record || "findingRuns" in record || "query" in record)) fail("REPORT_KIND_MISMATCH", `${path} 不是 Scene Research 运行。`);
  if (kind === "prop") {
    assertString(record, "query", path, 120);
    assertRecord(record.context, `${path}.context`);
  }
  if (kind === "audit") {
    assertString(record, "scriptText", path, 120_000);
    if (!Array.isArray(record.findingRuns) || record.findingRuns.length > 2_000) fail("INVALID_REPORT", `${path}.findingRuns 无效。`);
    for (const [index, runValue] of record.findingRuns.entries()) {
      const run = assertRecord(runValue, `${path}.findingRuns[${index}]`);
      assertString(run, "findingId", `${path}.findingRuns[${index}]`, 240);
      assertInteger(run, "line", `${path}.findingRuns[${index}]`, 1);
      assertString(run, "token", `${path}.findingRuns[${index}]`, 500);
      assertString(run, "claimId", `${path}.findingRuns[${index}]`, 240);
      if (!hasOnlyStrings(run.queryTaskIds, 500) || !run.queryTaskIds.every((id) => taskIds.includes(id))) fail("INVALID_REPORT", `${path}.findingRuns[${index}] 引用了不存在的查询任务。`);
    }
  }
  return { report: value as RetrievalReport | PropRetrievalReport | AuditRetrievalReport, candidates, packetPairs };
}

function validateSource(value: unknown, path: string): Source {
  const record = assertRecord(value, path);
  for (const key of ["id", "provider", "dataset", "title", "interface", "accessedAt", "rawExcerpt", "rightsStatus"]) assertString(record, key, path, 20_000);
  const uri = assertString(record, "uri", path, 4_000);
  if (!isHttpUri(uri)) fail("INVALID_SOURCE", `${path}.uri 必须是 HTTP(S) 地址。`);
  if (!hasOnlyStrings(record.fields, 500)) fail("INVALID_SOURCE", `${path}.fields 无效。`);
  return value as Source;
}

function validateAdjudication(value: unknown, path: string): CandidateAdjudication {
  const record = assertRecord(value, path);
  for (const key of ["id", "claimId", "candidateId", "candidateTitle", "datasetLabel", "sourceTaskId", "reviewer", "excerpt", "rationale", "reviewedAt"]) assertString(record, key, path, 20_000);
  if (record.sourceUri !== undefined && (typeof record.sourceUri !== "string" || !isHttpUri(record.sourceUri))) fail("INVALID_REVIEW", `${path}.sourceUri 无效。`);
  if (record.sourceRef !== undefined && (typeof record.sourceRef !== "string" || record.sourceRef.length > 500)) fail("INVALID_REVIEW", `${path}.sourceRef 无效。`);
  const disposition = assertString(record, "disposition", path, 30);
  if (!["supports", "contradicts", "context-only", "rejected"].includes(disposition)) fail("INVALID_REVIEW", `${path}.disposition 无效。`);
  const statuses: EvidenceStatus[] = ["supported", "verify", "anachronism"];
  if (!statuses.includes(record.previousStatus as EvidenceStatus) || !statuses.includes(record.resultingStatus as EvidenceStatus)) fail("INVALID_REVIEW", `${path} 的状态转换无效。`);
  const checks = assertRecord(record.checks, `${path}.checks`);
  for (const key of ["sourceOpened", "temporalVerified", "placeVerified", "objectVerified"]) assertBoolean(checks, key, `${path}.checks`);
  if (!Number.isFinite(Date.parse(record.reviewedAt as string))) fail("INVALID_REVIEW", `${path}.reviewedAt 无效。`);
  return value as CandidateAdjudication;
}

function validateRevisionImpact(value: unknown, path: string): RevisionImpact {
  const record = assertRecord(value, path);
  assertBoolean(record, "textChanged", path);
  for (const key of ["beforeLines", "afterLines", "unchangedLines", "modifiedLines", "addedLines", "removedLines", "reviewsAtRisk"] as const) {
    assertInteger(record, key, path);
  }
  assertBoolean(record, "approximate", path);
  const beforeLines = record.beforeLines as number;
  const afterLines = record.afterLines as number;
  const unchangedLines = record.unchangedLines as number;
  const modifiedLines = record.modifiedLines as number;
  const addedLines = record.addedLines as number;
  const removedLines = record.removedLines as number;
  if (unchangedLines + modifiedLines + removedLines !== beforeLines || unchangedLines + modifiedLines + addedLines !== afterLines) {
    fail("INVALID_REVISION_IMPACT", `${path} 的行级影响统计不闭合。`);
  }
  return value as RevisionImpact;
}

function validateReviewArchiveBatch(value: unknown, path: string): ReviewArchiveBatch {
  const record = assertRecord(value, path);
  assertString(record, "id", path, 240);
  const archivedAt = assertString(record, "archivedAt", path, 100);
  if (!Number.isFinite(Date.parse(archivedAt))) fail("INVALID_REVIEW_ARCHIVE", `${path}.archivedAt 无效。`);
  const reason = assertString(record, "reason", path, 40) as ReviewArchiveReason;
  if (!(reason === "scene-rebuild" || reason === "script-audit-rerun" || reason === "prop-context-change" || reason === "prop-rerun")) {
    fail("INVALID_REVIEW_ARCHIVE", `${path}.reason 无效。`);
  }
  assertString(record, "sceneFingerprint", path, 100);
  assertString(record, "sceneLabel", path, 300);
  if (record.sceneYear !== undefined && (typeof record.sceneYear !== "number" || !Number.isInteger(record.sceneYear) || record.sceneYear < 1800 || record.sceneYear > 2099)) {
    fail("INVALID_REVIEW_ARCHIVE", `${path}.sceneYear 无效。`);
  }
  const impact = validateRevisionImpact(record.impact, `${path}.impact`);
  if (!Array.isArray(record.records) || !record.records.length || record.records.length > 4_000) fail("INVALID_REVIEW_ARCHIVE", `${path}.records 无效。`);
  const archivedRecords = record.records.map((item, index) => validateAdjudication(item, `${path}.records[${index}]`));
  assertUnique(archivedRecords.map((item) => item.id), `${path}.records`);
  if (impact.reviewsAtRisk !== archivedRecords.length) fail("INVALID_REVIEW_ARCHIVE", `${path}.impact.reviewsAtRisk 与判读数量不一致。`);
  if (!Array.isArray(record.sources) || record.sources.length > 4_000) fail("INVALID_REVIEW_ARCHIVE", `${path}.sources 无效。`);
  const archivedSources = record.sources.map((item, index) => validateSource(item, `${path}.sources[${index}]`));
  assertUnique(archivedSources.map((source) => source.id), `${path}.sources`);
  const sourceMap = new Map(archivedSources.map((source) => [source.id, source]));
  const expectedSources = new Set(archivedRecords.map((item) => item.sourceRef).filter((ref): ref is string => Boolean(ref)));
  for (const archivedRecord of archivedRecords) {
    if (archivedRecord.disposition === "rejected") {
      if (archivedRecord.sourceRef) fail("INVALID_REVIEW_ARCHIVE", `${path} 的排除记录不得引用来源节点。`);
      continue;
    }
    if (!archivedRecord.sourceRef || !sourceMap.has(archivedRecord.sourceRef)) fail("INVALID_REVIEW_ARCHIVE", `${path} 的判读缺少归档来源节点。`);
  }
  if (archivedSources.some((source) => !expectedSources.has(source.id)) || expectedSources.size !== archivedSources.length) {
    fail("INVALID_REVIEW_ARCHIVE", `${path} 包含不属于归档判读的来源节点。`);
  }
  return value as ReviewArchiveBatch;
}

function fingerprintHash(value: string): string {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193) >>> 0;
    second = Math.imul(second ^ (code + index), 0x85ebca6b) >>> 0;
  }
  return `${first.toString(16).padStart(8, "0")}${second.toString(16).padStart(8, "0")}`;
}

export function sceneFingerprint(state: Pick<WorkspaceState, "currentSession">): string {
  return `scene-${fingerprintHash(normalizeText(state.currentSession.parsed.rawText))}`;
}

export function validateWorkspaceId(value: string): string {
  if (!/^[a-z0-9][a-z0-9-]{2,63}$/.test(value)) fail("INVALID_WORKSPACE_ID", "工作区标识只允许 3–64 位小写字母、数字与连字符。");
  return value;
}

export function validateWorkspaceState(value: unknown): WorkspaceState {
  assertNoSecrets(value);
  const state = assertRecord(value, "state");
  const activeMode = assertString(state, "activeMode", "state", 20);
  if (!(activeMode === "research" || activeMode === "prop" || activeMode === "audit")) fail("INVALID_MODE", "state.activeMode 无效。");
  const executionPolicy = assertString(state, "executionPolicy", "state", 50);
  if (!(executionPolicy === "verified-local-only" || executionPolicy === "live-official")) fail("INVALID_EXECUTION_POLICY", "state.executionPolicy 无效。");
  const currentDraft = assertString(state, "currentDraft", "state", 120_000);
  const currentSession = validateSession(state.currentSession, "state.currentSession");
  const sceneEditing = assertBoolean(state, "sceneEditing", "state");
  assertBoolean(state, "sceneBuilt", "state");
  if (!sceneEditing && normalizeText(currentDraft) !== normalizeText(currentSession.parsed.rawText)) {
    fail("SCENE_DRAFT_MISMATCH", "未处于编辑状态时，场景草稿必须与当前会话一致。");
  }

  const reports: ValidatedReport[] = [];
  if (state.sceneRetrieval !== undefined) {
    const sceneReport = validateReport(state.sceneRetrieval, "state.sceneRetrieval", "scene");
    const typed = sceneReport.report as RetrievalReport;
    if (normalizeText(typed.localSession.parsed.rawText) !== normalizeText(currentSession.parsed.rawText)) fail("SCENE_REPORT_MISMATCH", "Scene Research 运行不属于当前场景。");
    reports.push(sceneReport);
  }

  const prop = assertRecord(state.prop, "state.prop");
  const propQuery = assertString(prop, "query", "state.prop", 120);
  const context = assertRecord(prop.context, "state.prop.context");
  if (context.year !== undefined && (typeof context.year !== "number" || !Number.isInteger(context.year) || context.year < 1800 || context.year > 2099)) fail("INVALID_PROP_CONTEXT", "state.prop.context.year 无效。");
  const propLocation = assertString(context, "location", "state.prop.context", 80);
  const propIdentity = assertString(context, "identity", "state.prop.context", 80);
  const propResult = validateClaim(prop.result, "state.prop.result");
  if (prop.report !== undefined) {
    const propReport = validateReport(prop.report, "state.prop.report", "prop");
    const typed = propReport.report as PropRetrievalReport;
    if (typed.query !== propQuery || typed.context.year !== context.year || typed.context.location !== propLocation || typed.context.identity !== propIdentity || typed.localVerdict.id !== propResult.id) {
      fail("PROP_REPORT_MISMATCH", "Prop Check 运行与当前对象或上下文不一致。");
    }
    reports.push(propReport);
  }

  const audit = assertRecord(state.audit, "state.audit");
  const auditDraft = assertString(audit, "draft", "state.audit", 120_000);
  const auditDirty = assertBoolean(audit, "dirty", "state.audit");
  if (audit.fileName !== undefined && (typeof audit.fileName !== "string" || audit.fileName.length > 500)) fail("INVALID_AUDIT_DRAFT", "state.audit.fileName 无效。");
  if (!auditDirty && normalizeText(auditDraft) !== normalizeText(currentSession.parsed.rawText)) fail("AUDIT_DRAFT_MISMATCH", "已运行的剧本草稿必须与当前会话一致。");
  if (audit.report !== undefined) {
    const auditReport = validateReport(audit.report, "state.audit.report", "audit");
    const typed = auditReport.report as AuditRetrievalReport;
    if (normalizeText(typed.scriptText) !== normalizeText(currentSession.parsed.rawText) || normalizeText(typed.localSession.parsed.rawText) !== normalizeText(currentSession.parsed.rawText)) {
      fail("AUDIT_REPORT_MISMATCH", "Script Audit 运行不属于当前剧本。");
    }
    reports.push(auditReport);
  }

  if (!Array.isArray(state.adjudications) || state.adjudications.length > 4_000) fail("INVALID_REVIEW_LEDGER", "state.adjudications 无效。");
  const adjudications = state.adjudications.map((item, index) => validateAdjudication(item, `state.adjudications[${index}]`));
  const reviewKeys = adjudications.map((record) => `${record.claimId}::${record.candidateId}`);
  assertUnique(reviewKeys, "state.adjudications");
  if (!Array.isArray(state.adjudicationSources) || state.adjudicationSources.length > 4_000) fail("INVALID_REVIEW_LEDGER", "state.adjudicationSources 无效。");
  const adjudicationSources = state.adjudicationSources.map((item, index) => validateSource(item, `state.adjudicationSources[${index}]`));
  assertUnique(adjudicationSources.map((source) => source.id), "state.adjudicationSources");
  const sourceMap = new Map(adjudicationSources.map((source) => [source.id, source]));
  const candidates = reports.flatMap((report) => report.candidates);
  const packetPairs = new Set(reports.flatMap((report) => [...report.packetPairs]));
  const claimMap = new Map([...currentSession.claims, propResult].map((claim) => [claim.id, claim]));

  for (const record of adjudications) {
    const candidate = candidates.find((item) => item.id === record.candidateId && item.sourceTaskId === record.sourceTaskId);
    if (!candidate) fail("ORPHAN_REVIEW_CANDIDATE", `判读 ${record.id} 找不到原始检索候选。`);
    if (!packetPairs.has(`${record.claimId}::${record.candidateId}`)) fail("ORPHAN_REVIEW_PACKET", `判读 ${record.id} 没有对应的 Evidence Packet 关联。`);
    const claim = claimMap.get(record.claimId);
    if (!claim) fail("ORPHAN_REVIEW_CLAIM", `判读 ${record.id} 找不到当前主张。`);
    if (record.candidateTitle !== candidate.title || record.datasetLabel !== candidate.datasetLabel || record.sourceUri !== candidate.uri) fail("REVIEW_CANDIDATE_MISMATCH", `判读 ${record.id} 与候选快照不一致。`);
    const directStatus = record.disposition === "supports" ? "supported" : record.disposition === "contradicts" ? "anachronism" : undefined;
    if (directStatus) {
      if (!Object.values(record.checks).every(Boolean) || record.resultingStatus !== directStatus || claim.status !== directStatus || !record.sourceRef || !claim.sourceRefs.includes(record.sourceRef)) {
        fail("INVALID_DIRECT_REVIEW", `直接裁定 ${record.id} 未形成完整的主张与来源写回。`);
      }
    }
    if (record.disposition === "rejected") {
      if (record.sourceRef) fail("INVALID_REJECTED_REVIEW", `排除记录 ${record.id} 不得创建来源节点。`);
    } else {
      if (!record.sourceRef) fail("MISSING_REVIEW_SOURCE", `判读 ${record.id} 缺少人工来源节点。`);
      const source = sourceMap.get(record.sourceRef);
      if (!source || source.uri !== candidate.uri || source.title !== candidate.title) fail("REVIEW_SOURCE_MISMATCH", `判读 ${record.id} 的来源节点与候选不一致。`);
    }
  }
  const expectedSources = new Set(adjudications.map((record) => record.sourceRef).filter((ref): ref is string => Boolean(ref)));
  if (adjudicationSources.some((source) => !expectedSources.has(source.id)) || expectedSources.size !== adjudicationSources.length) {
    fail("STALE_REVIEW_SOURCE", "工作区包含不属于当前判读账本的人工来源。 ");
  }

  if (!Array.isArray(state.reviewArchive) || state.reviewArchive.length > 500) fail("INVALID_REVIEW_ARCHIVE", "state.reviewArchive 无效。");
  const reviewArchive = state.reviewArchive.map((item, index) => validateReviewArchiveBatch(item, `state.reviewArchive[${index}]`));
  assertUnique(reviewArchive.map((batch) => batch.id), "state.reviewArchive");
  const archivedRecords = reviewArchive.flatMap((batch) => batch.records);
  if (archivedRecords.length > 20_000) fail("INVALID_REVIEW_ARCHIVE", "state.reviewArchive 的判读记录超过工作区上限。");
  assertUnique([...adjudications, ...archivedRecords].map((record) => record.id), "state 当前与历史判读");

  return value as WorkspaceState;
}

export function validateWorkspaceSnapshot(value: unknown, expectedId?: string): WorkspaceSnapshot {
  const record = assertRecord(value, "snapshot");
  if (record.schemaVersion !== WORKSPACE_SCHEMA_VERSION) fail("UNSUPPORTED_WORKSPACE_SCHEMA", "工作区账本版本不受支持。");
  const workspaceId = validateWorkspaceId(assertString(record, "workspaceId", "snapshot", 64));
  if (expectedId && workspaceId !== expectedId) fail("WORKSPACE_ID_MISMATCH", "工作区账本标识与请求不一致。");
  assertInteger(record, "revision", "snapshot", 1);
  const savedAt = assertString(record, "savedAt", "snapshot", 100);
  if (!Number.isFinite(Date.parse(savedAt))) fail("INVALID_SAVED_AT", "工作区保存时间无效。");
  const fingerprint = assertString(record, "sceneFingerprint", "snapshot", 100);
  const checksum = assertString(record, "checksum", "snapshot", 200);
  if (!/^[a-f0-9]{64}$/.test(checksum)) fail("INVALID_CHECKSUM", "工作区校验和格式无效。");
  const state = validateWorkspaceState(record.state);
  if (fingerprint !== sceneFingerprint(state)) fail("SCENE_FINGERPRINT_MISMATCH", "场景指纹与工作区内容不一致，拒绝恢复旧判读。 ");
  return value as WorkspaceSnapshot;
}

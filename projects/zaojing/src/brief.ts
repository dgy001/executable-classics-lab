import type { CandidateAdjudication } from "./adjudication.ts";
import { archivedReviewCount } from "./revision-history.ts";
import type { ReviewArchiveBatch } from "./revision-history.ts";
import { computeAuditMarkerCoverage } from "./audit-coverage.ts";
import type { AuditMarkerCoverage } from "./audit-coverage.ts";
import { buildProductionHandoff } from "./production-handoff.ts";
import type { ProductionHandoff } from "./production-handoff.ts";
import { buildSourceRightsRegister } from "./source-rights.ts";
import type { SourceRightsRegister } from "./source-rights.ts";
import type { AuditFinding, Claim, EvidenceStatus, MediaAsset, ParsedScene, Source } from "./types.ts";
import type { AuditRetrievalReport, ExecutionPolicy, PropRetrievalReport, RetrievalMode, RetrievalReport, SemanticExtractionReport } from "../server/types.ts";

export type BriefEngineMode =
  | "verified-local-evidence-slice"
  | "live-public-linked-data"
  | "live-official-api"
  | "mixed-live-official-sources"
  | "mixed-live-and-local"
  | "live-provider-degraded"
  | "mixed-with-degraded-provider";

export const EVIDENCE_BRIEF_SCHEMA_VERSION = "1.4.0" as const;

export interface BriefWorkspaceProvenance {
  id: string;
  revision: number | null;
  savedAt?: string;
  sceneFingerprint: string;
  matchesPersistedRevision: boolean;
  persistenceStatus: string;
}

export interface BriefRetrievalModes {
  scene?: RetrievalMode;
  propCheck?: RetrievalMode;
  scriptAudit?: RetrievalMode;
}

export interface BriefExecutionPolicies {
  selectedForNextRun: ExecutionPolicy;
  scene?: ExecutionPolicy;
  propCheck?: ExecutionPolicy;
  scriptAudit?: ExecutionPolicy;
}

export interface BriefProduct {
  name: string;
  promise: string;
  audience: string[];
  geographicScope: string;
  temporalScope: { from: number; to: number };
}

export interface PrintableClaim extends Claim {
  sourceNumbers: number[];
  auditLines: number[];
}

export interface EvidenceBrief {
  schemaVersion: string;
  exportedAt: string;
  engineMode: BriefEngineMode;
  retrievalModes: BriefRetrievalModes;
  executionPolicies: BriefExecutionPolicies;
  extraction?: SemanticExtractionReport;
  limitation: string;
  product: BriefProduct;
  scene: {
    documentId: string;
    title: string;
    meta: string;
    parsed: ParsedScene;
    script: string[];
    counts: Record<EvidenceStatus, number>;
    sourcedClaims: number;
    traceability: number;
  };
  audit: AuditFinding[];
  claims: PrintableClaim[];
  sources: Source[];
  rightsRegister: SourceRightsRegister;
  adjudication: {
    records: CandidateAdjudication[];
    sources: Source[];
    guardrail: string;
  };
  reviewArchive: {
    batches: ReviewArchiveBatch[];
    totalRecords: number;
    guardrail: string;
  };
  media: MediaAsset[];
  retrieval?: RetrievalReport | AuditRetrievalReport;
  propCheck: {
    query: string;
    context: { year?: number; location: string; identity: string };
    verdict: Claim;
    retrieval?: PropRetrievalReport;
    failure?: string;
  };
  scriptAudit: {
    importedFile?: string;
    draftMatchesCurrentSession: boolean;
    retrieval?: AuditRetrievalReport;
    failure?: string;
    markerCoverage: AuditMarkerCoverage;
  };
  productionHandoff: ProductionHandoff;
  workspace: BriefWorkspaceProvenance;
  note: string;
}

export interface EvidenceBriefInput {
  schemaVersion: string;
  exportedAt: string;
  product: BriefProduct;
  title: string;
  parsedScene: ParsedScene;
  claims: Claim[];
  audit: AuditFinding[];
  sources: Source[];
  adjudications: CandidateAdjudication[];
  adjudicationSources: Source[];
  reviewArchive: ReviewArchiveBatch[];
  media: MediaAsset[];
  retrievalModes: BriefRetrievalModes;
  executionPolicies: BriefExecutionPolicies;
  retrieval?: RetrievalReport | AuditRetrievalReport;
  propCheck: EvidenceBrief["propCheck"];
  scriptAudit: Omit<EvidenceBrief["scriptAudit"], "markerCoverage">;
  workspace: BriefWorkspaceProvenance;
}

function statusCounts(claims: Claim[]): Record<EvidenceStatus, number> {
  return claims.reduce<Record<EvidenceStatus, number>>(
    (counts, claim) => ({ ...counts, [claim.status]: counts[claim.status] + 1 }),
    { supported: 0, verify: 0, anachronism: 0 },
  );
}

function engineMode(modes: BriefRetrievalModes): BriefEngineMode {
  const completed = Object.values(modes).filter((mode): mode is RetrievalMode => Boolean(mode));
  const uniqueModes = new Set(completed);
  const hasApiLive = completed.includes("live-official-api");
  const hasPublicLive = completed.includes("live-public-linked-data");
  const hasLive = hasApiLive || hasPublicLive;
  const hasLocal = completed.includes("local-snapshot");
  const hasDegraded = completed.includes("live-provider-degraded");
  if (hasDegraded) return uniqueModes.size === 1 ? "live-provider-degraded" : "mixed-with-degraded-provider";
  if (hasLive && hasLocal) return "mixed-live-and-local";
  if (hasApiLive && hasPublicLive) return "mixed-live-official-sources";
  if (hasApiLive) return "live-official-api";
  if (hasPublicLive) return "live-public-linked-data";
  return "verified-local-evidence-slice";
}

function deduplicateSources(values: Source[]): Source[] {
  const seen = new Set<string>();
  return values.filter((source) => {
    if (seen.has(source.id)) return false;
    seen.add(source.id);
    return true;
  });
}

function documentId(year: number | undefined, workspace: BriefWorkspaceProvenance): string {
  const fingerprint = workspace.sceneFingerprint.replace(/^scene-/, "").slice(-8).toUpperCase() || "UNTRACKED";
  return `ZJ-${year ?? "UNDATED"}-${fingerprint}-R${workspace.revision ?? 0}`;
}

export function buildEvidenceBrief(input: EvidenceBriefInput): EvidenceBrief {
  const allSources = deduplicateSources([...input.sources, ...input.adjudicationSources]);
  const rightsRegister = buildSourceRightsRegister(allSources, input.media);
  const incompleteCitations = rightsRegister.entries.filter((entry) => entry.citationReadiness === "incomplete");
  if (incompleteCitations.length) {
    throw new Error(`场景简报存在不完整的来源署名或回查信息：${incompleteCitations.map((entry) => entry.sourceId).join("、")}`);
  }
  const sourceNumber = new Map(allSources.map((source, index) => [source.id, index + 1]));
  const missingRefs = input.claims.flatMap((claim) => claim.sourceRefs.filter((ref) => !sourceNumber.has(ref)));
  if (missingRefs.length) throw new Error(`场景简报存在无法解析的来源引用：${[...new Set(missingRefs)].join("、")}`);

  const definitiveWithoutSources = input.claims.filter(
    (claim) => (claim.status === "supported" || claim.status === "anachronism") && claim.sourceRefs.length === 0,
  );
  if (definitiveWithoutSources.length) {
    throw new Error(`场景简报拒绝无来源的确定结论：${definitiveWithoutSources.map((claim) => claim.id).join("、")}`);
  }

  const claims: PrintableClaim[] = input.claims.map((claim) => ({
    ...claim,
    sourceNumbers: claim.sourceRefs.map((ref) => sourceNumber.get(ref)).filter((value): value is number => value !== undefined),
    auditLines: [...new Set(input.audit.filter((finding) => finding.claimRef === claim.id).map((finding) => finding.line))],
  }));
  const counts = statusCounts(claims);
  const sourcedClaims = claims.filter((claim) => claim.sourceNumbers.length > 0).length;
  const mode = engineMode(input.retrievalModes);
  const hasProviderRun = mode !== "verified-local-evidence-slice";

  return {
    schemaVersion: EVIDENCE_BRIEF_SCHEMA_VERSION,
    exportedAt: input.exportedAt,
    engineMode: mode,
    retrievalModes: { ...input.retrievalModes },
    executionPolicies: { ...input.executionPolicies },
    extraction: input.retrieval?.semanticExtraction,
    limitation: hasProviderRun
      ? "官方接口返回仍是检索候选；只有明确的人工判读记录代表主张状态发生了经审核的变化。"
      : "这份简报尚未完成官方 API 实时检索；当前结论来自项目内已校核证据切片与明确标注的检索缺口。",
    product: input.product,
    scene: {
      documentId: documentId(input.parsedScene.year, input.workspace),
      title: input.title,
      meta: `${input.parsedScene.year ?? "年份待定"} · ${input.parsedScene.location} · ${input.parsedScene.season} · ${input.parsedScene.timeOfDay}`,
      parsed: input.parsedScene,
      script: [...input.parsedScene.lines],
      counts,
      sourcedClaims,
      traceability: claims.length ? Math.round((sourcedClaims / claims.length) * 100) : 0,
    },
    audit: input.audit,
    claims,
    sources: allSources,
    rightsRegister,
    adjudication: {
      records: input.adjudications,
      sources: input.adjudicationSources,
      guardrail: "检索候选保留检索阶段身份；只有显式人工判读可以改变主张状态。",
    },
    reviewArchive: {
      batches: input.reviewArchive,
      totalRecords: archivedReviewCount(input.reviewArchive),
      guardrail: "历史判读只记录旧场景或旧查询的人工工作，不会自动应用到当前主张。",
    },
    media: input.media,
    retrieval: input.retrieval,
    propCheck: input.propCheck,
    scriptAudit: {
      ...input.scriptAudit,
      markerCoverage: computeAuditMarkerCoverage(input.parsedScene.lines, input.audit),
    },
    productionHandoff: buildProductionHandoff({
      claims: input.claims,
      audit: input.audit,
      parsed: input.parsedScene,
    }),
    workspace: input.workspace,
    note: "绿色只表示当前证据覆盖该项判断；零命中与需要核实不等于历史上不存在。",
  };
}

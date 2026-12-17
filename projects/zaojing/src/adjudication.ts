import type { RetrievalCandidate } from "../server/types.ts";
import type { Claim, EvidenceStatus, ResearchSession, Source } from "./types.ts";

export type ReviewDisposition = "supports" | "contradicts" | "context-only" | "rejected";

export interface ReviewDraft {
  disposition: ReviewDisposition;
  reviewer: string;
  excerpt: string;
  rationale: string;
  sourceOpened: boolean;
  temporalVerified: boolean;
  placeVerified: boolean;
  objectVerified: boolean;
}

export interface CandidateAdjudication {
  id: string;
  claimId: string;
  candidateId: string;
  candidateTitle: string;
  datasetLabel: string;
  sourceTaskId: string;
  sourceUri?: string;
  disposition: ReviewDisposition;
  reviewer: string;
  excerpt: string;
  rationale: string;
  checks: {
    sourceOpened: boolean;
    temporalVerified: boolean;
    placeVerified: boolean;
    objectVerified: boolean;
  };
  previousStatus: EvidenceStatus;
  resultingStatus: EvidenceStatus;
  sourceRef?: string;
  reviewedAt: string;
}

export interface AdjudicationResult {
  updatedClaim: Claim;
  record: CandidateAdjudication;
  source?: Source;
}

export class AdjudicationError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "AdjudicationError";
    this.code = code;
  }
}

function normalized(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function hasHttpUri(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const uri = new URL(value);
    return uri.protocol === "http:" || uri.protocol === "https:";
  } catch {
    return false;
  }
}

function stablePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9\u3400-\u9fff-]+/g, "-").slice(0, 72);
}

function directStatus(disposition: ReviewDisposition): EvidenceStatus | undefined {
  if (disposition === "supports") return "supported";
  if (disposition === "contradicts") return "anachronism";
  return undefined;
}

function validateTransition(claim: Claim, target: EvidenceStatus | undefined): void {
  if (!target || claim.status === "verify" || claim.status === target) return;
  throw new AdjudicationError(
    "CONFLICTING_DEFINITIVE_STATUS",
    `当前主张已经是“${claim.status === "supported" ? "有史料支持" : "时代错误"}”；单条相反候选不能直接覆盖，必须先建立冲突证据组。`,
  );
}

export function adjudicateCandidate(
  claim: Claim,
  candidate: RetrievalCandidate,
  draft: ReviewDraft,
  now: () => Date = () => new Date(),
): AdjudicationResult {
  const reviewer = normalized(draft.reviewer);
  const excerpt = normalized(draft.excerpt);
  const rationale = normalized(draft.rationale);
  if (reviewer.length < 2) throw new AdjudicationError("REVIEWER_REQUIRED", "请记录至少 2 个字符的判读人或角色名称。");

  const targetStatus = directStatus(draft.disposition);
  validateTransition(claim, targetStatus);

  if (draft.disposition === "rejected") {
    if (rationale.length < 8) throw new AdjudicationError("REJECTION_REASON_REQUIRED", "排除候选必须记录至少 8 个字符的原因。");
  } else {
    if (!draft.sourceOpened) throw new AdjudicationError("SOURCE_NOT_OPENED", "采信或保留候选前，必须确认已打开原始资料。");
    if (!hasHttpUri(candidate.uri)) throw new AdjudicationError("TRACEABLE_URI_REQUIRED", "没有可回查 URI 的候选不能进入证据链，只能排除。");
    const excerptMinimum = targetStatus ? 12 : 8;
    const rationaleMinimum = targetStatus ? 16 : 12;
    if (excerpt.length < excerptMinimum) throw new AdjudicationError("EXCERPT_REQUIRED", `请摘录至少 ${excerptMinimum} 个字符的原文证据。`);
    if (rationale.length < rationaleMinimum) throw new AdjudicationError("RATIONALE_REQUIRED", `请记录至少 ${rationaleMinimum} 个字符的判读理由。`);
  }

  if (targetStatus && !(draft.temporalVerified && draft.placeVerified && draft.objectVerified)) {
    throw new AdjudicationError("DIRECT_COVERAGE_REQUIRED", "改成绿色或红色前，必须分别确认时间、地点与对象均被原文直接覆盖。");
  }

  const reviewedAt = now().toISOString();
  const sourceRef = draft.disposition === "rejected" ? undefined : `src-review-${stablePart(claim.id)}-${stablePart(candidate.id)}`;
  const resultingStatus = targetStatus ?? claim.status;
  const source: Source | undefined = sourceRef && candidate.uri
    ? {
        id: sourceRef,
        provider: "上海图书馆开放数据 · 人工判读",
        dataset: candidate.datasetLabel,
        title: candidate.title,
        uri: candidate.uri,
        interface: candidate.sourceTaskId,
        fields: [...candidate.rawFields],
        accessedAt: reviewedAt.slice(0, 10),
        rawExcerpt: excerpt,
        rightsStatus: "以原始开放数据记录许可为准；人工判读不改变原始资料权利状态。",
      }
    : undefined;

  const direct = Boolean(targetStatus);
  const replacesCoverageGap = direct && claim.evidenceKind === "coverage-gap";
  const updatedClaim: Claim = direct
    ? {
        ...claim,
        title: replacesCoverageGap
          ? `${resultingStatus === "supported" ? "原文支持" : "原文冲突"}：${candidate.title}`
          : claim.title,
        text: replacesCoverageGap ? `人工判读结论：${rationale}` : claim.text,
        status: resultingStatus,
        confidence: claim.status === resultingStatus && claim.confidence === "high" ? "high" : "medium",
        sourceRefs: sourceRef ? [...new Set([...claim.sourceRefs, sourceRef])] : [...claim.sourceRefs],
        reasoning: rationale,
        coverage: "人工判读已确认时间、地点与对象三维直接覆盖",
        caveat: `${claim.caveat} 本次裁定仅覆盖所引原文与该原子主张，不外推到整段场景。`,
        evidenceKind: undefined,
      }
    : { ...claim };

  return {
    updatedClaim,
    source,
    record: {
      id: `review-${stablePart(claim.id)}-${stablePart(candidate.id)}-${reviewedAt.replace(/\D/g, "")}`,
      claimId: claim.id,
      candidateId: candidate.id,
      candidateTitle: candidate.title,
      datasetLabel: candidate.datasetLabel,
      sourceTaskId: candidate.sourceTaskId,
      sourceUri: candidate.uri,
      disposition: draft.disposition,
      reviewer,
      excerpt,
      rationale,
      checks: {
        sourceOpened: draft.sourceOpened,
        temporalVerified: draft.temporalVerified,
        placeVerified: draft.placeVerified,
        objectVerified: draft.objectVerified,
      },
      previousStatus: claim.status,
      resultingStatus,
      sourceRef,
      reviewedAt,
    },
  };
}

export function reviewKey(claimId: string, candidateId: string): string {
  return `${claimId}::${candidateId}`;
}

export function upsertAdjudication(
  records: CandidateAdjudication[],
  record: CandidateAdjudication,
): CandidateAdjudication[] {
  const key = reviewKey(record.claimId, record.candidateId);
  return [...records.filter((item) => reviewKey(item.claimId, item.candidateId) !== key), record];
}

export function applyAdjudicatedClaim(session: ResearchSession, updatedClaim: Claim): ResearchSession {
  if (!session.claims.some((claim) => claim.id === updatedClaim.id)) return session;
  return {
    ...session,
    claims: session.claims.map((claim) => claim.id === updatedClaim.id ? updatedClaim : claim),
    audit: session.audit.map((finding) => finding.claimRef === updatedClaim.id
      ? {
          ...finding,
          status: updatedClaim.status,
          message: updatedClaim.status === "supported"
            ? `人工判读：${updatedClaim.reasoning}`
            : updatedClaim.status === "anachronism"
              ? `人工判读确认冲突：${updatedClaim.reasoning}`
              : finding.message,
        }
      : finding),
  };
}

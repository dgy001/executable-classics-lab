import type { ProductionJudgment, RetrievalReport } from "../server/types.ts";
import type { AuditFinding, Claim, EvidenceStatus, MediaAsset, ResearchSession, Source } from "./types.ts";

export type PipelineCandidateKind = "verified-source" | "retrieved-candidate" | "official-media" | "public-research";

export interface PipelineCandidate {
  id: string;
  kind: PipelineCandidateKind;
  title: string;
  source: string;
  excerpt: string;
  date?: string;
  url?: string;
  imageUrl?: string;
}

export interface EvidencePipelineLane {
  id: string;
  keyword: string;
  dimension: string;
  claimId: string;
  line?: number;
  status: EvidenceStatus;
  reason: string;
  query: string;
  candidates: PipelineCandidate[];
  evidenceSourceCount: number;
  productionJudgment?: ProductionJudgment;
}

export interface EvidencePipeline {
  lanes: EvidencePipelineLane[];
  supported: number;
  verify: number;
  blocked: number;
}

function compactText(value: string, maximum = 170): string {
  const normalized = value.trim().replace(/\s+/g, " ");
  return normalized.length <= maximum ? normalized : `${normalized.slice(0, maximum - 1)}…`;
}

function keywordForClaim(claim: Claim, finding?: AuditFinding): string {
  if (finding?.token) return finding.token;
  if (claim.researchDimension) return claim.researchDimension;
  const quoted = claim.title.match(/[“「"]([^”」"]+)[”」"]/u)?.[1];
  if (quoted) return compactText(quoted, 18);
  if (/女学生/.test(claim.title)) return "女学生";
  if (/视觉语言|广告|字体/.test(claim.title)) return "广告 / 字体";
  return compactText(claim.title.replace(/^\d{4}(?:年|–\d{4})?/u, ""), 18);
}

function dimensionForClaim(claim: Claim, finding?: AuditFinding): string {
  if (claim.researchDimension) return claim.researchDimension;
  const signal = `${finding?.token ?? ""} ${claim.title} ${claim.text}`;
  if (/电车|黄包车|汽车|交通|坐车|线路|站点/.test(signal)) return "交通";
  if (/咖啡|菜单|饮品|食物|价格|陈设|桌椅/.test(signal)) return "场所 / 道具";
  if (/女学生|衣|袜|书包|笔记本/.test(signal)) return "人物 / 服装";
  if (/广告|字体|招牌|海报|视觉/.test(signal)) return "视觉语言";
  if (/路|建筑|店铺|场馆/.test(signal)) return "地点 / 建筑";
  return "历史对象";
}

function sourceCandidate(source: Source): PipelineCandidate {
  return {
    id: source.id,
    kind: "verified-source",
    title: source.title,
    source: `${source.provider} · ${source.dataset}`,
    excerpt: compactText(source.rawExcerpt),
    url: source.uri,
  };
}

type MediaSection = MediaAsset["section"];

function mediaSectionForClaim(claim: Claim, finding?: AuditFinding): MediaSection {
  const signal = `${claim.researchDimension ?? ""} ${finding?.token ?? ""} ${claim.title} ${claim.text}`;
  if (/人物|服装|女学生|衣|袜|书包|笔记本/.test(signal)) return "character";
  if (/交通|电车|黄包车|汽车|坐车|线路|站点/.test(signal)) return "transport";
  if (/咖啡|菜单|饮品|食物|价格|物价|陈设|桌椅|家具/.test(signal)) return "cafe";
  if (/广告|字体|招牌|海报|视觉|语言/.test(signal)) return "visual";
  return "street";
}

function yearDistance(asset: MediaAsset, year?: number): number {
  if (!year) return 20;
  const assetYear = Number(asset.date.match(/(?:18|19|20)\d{2}/)?.[0]);
  return Number.isFinite(assetYear) ? Math.abs(assetYear - year) : 20;
}

function curatedCandidatesForClaim(
  claim: Claim,
  session: ResearchSession,
  sourceIndex: ReadonlyMap<string, Source>,
  mediaIndex: ReadonlyMap<string, MediaAsset>,
  finding?: AuditFinding,
): PipelineCandidate[] {
  const section = mediaSectionForClaim(claim, finding);
  const keyword = keywordForClaim(claim, finding);
  const routeTerms = session.parsed.route.filter((term) => term.length >= 2);
  const explicitPlace = routeTerms.find((term) => keyword.includes(term) || (section === "street" && claim.title.includes(term)));
  const assets = session.relatedMediaRefs
    .map((ref) => mediaIndex.get(ref))
    .filter((asset): asset is MediaAsset => asset?.section === section)
    .filter((asset) => !explicitPlace || `${asset.title} ${asset.note ?? ""}`.includes(explicitPlace))
    .map((asset) => {
      const haystack = `${asset.title} ${asset.note ?? ""}`;
      const keywordScore = keyword.length >= 2 && haystack.includes(keyword) ? 12 : 0;
      const routeScore = routeTerms.some((term) => haystack.includes(term)) ? 5 : 0;
      const temporalScore = Math.max(0, 5 - yearDistance(asset, session.parsed.year));
      return { asset, score: keywordScore + routeScore + temporalScore };
    })
    .sort((left, right) => right.score - left.score || yearDistance(left.asset, session.parsed.year) - yearDistance(right.asset, session.parsed.year))
    .slice(0, 4)
    .map(({ asset }) => {
      const source = sourceIndex.get(asset.sourceRef);
      return {
        id: asset.id,
        kind: "official-media" as const,
        title: asset.title,
        source: source ? `${source.provider} · ${source.dataset}` : "上海图书馆 · 馆藏原图",
        excerpt: compactText(asset.note || asset.alt),
        date: asset.date,
        url: source?.uri,
        imageUrl: asset.url,
      };
    });

  return assets;
}

function candidatesForClaim(
  claim: Claim,
  session: ResearchSession,
  sourceIndex: ReadonlyMap<string, Source>,
  mediaIndex: ReadonlyMap<string, MediaAsset>,
  report?: RetrievalReport,
  finding?: AuditFinding,
): PipelineCandidate[] {
  const candidates: PipelineCandidate[] = claim.sourceRefs
    .map((sourceRef) => sourceIndex.get(sourceRef))
    .filter((source): source is Source => source !== undefined)
    .map(sourceCandidate);

  candidates.push(...curatedCandidatesForClaim(claim, session, sourceIndex, mediaIndex, finding));

  const packet = report?.evidencePackets.find((item) => item.claimId === claim.id);
  if (packet) {
    const retrievalIndex = new Map(report?.candidates.map((candidate) => [candidate.id, candidate]) ?? []);
    for (const link of [...packet.candidateLinks].sort((left, right) => right.affinityScore - left.affinityScore)) {
      const candidate = retrievalIndex.get(link.candidateId);
      if (!candidate) continue;
      candidates.push({
        id: candidate.id,
        kind: "retrieved-candidate",
        title: candidate.title,
        source: candidate.datasetLabel,
        excerpt: compactText(candidate.description),
        date: candidate.date,
        url: candidate.uri,
        imageUrl: candidate.imageUrl,
      });
    }
  }

  const expansion = report?.researchExpansion;
  if (expansion) {
    const candidateIndex = new Map(expansion.candidates.map((candidate) => [candidate.id, candidate]));
    const candidateIds = expansion.queries.filter((query) => query.claimIds.includes(claim.id)).flatMap((query) => query.candidateIds);
    for (const candidateId of candidateIds) {
      const candidate = candidateIndex.get(candidateId);
      if (!candidate) continue;
      candidates.push({
        id: candidate.id,
        kind: "public-research",
        title: candidate.title,
        source: `公开搜索 · ${candidate.provider}${candidate.license ? ` · ${candidate.license}` : ""}`,
        excerpt: compactText(candidate.description),
        date: candidate.date,
        url: candidate.uri,
        imageUrl: candidate.imageUrl,
      });
    }
  }

  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    const key = candidate.url?.trim() || `${candidate.source}|${candidate.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((left, right) => Number(Boolean(right.imageUrl)) - Number(Boolean(left.imageUrl)));
}

function laneForClaim(
  claim: Claim,
  session: ResearchSession,
  sourceIndex: ReadonlyMap<string, Source>,
  mediaIndex: ReadonlyMap<string, MediaAsset>,
  report?: RetrievalReport,
  finding?: AuditFinding,
): EvidencePipelineLane {
  const candidates = candidatesForClaim(claim, session, sourceIndex, mediaIndex, report, finding);
  const place = session.parsed.route.at(-1) ?? session.parsed.location;
  return {
    id: finding?.id ?? `pipeline-${claim.id}`,
    keyword: keywordForClaim(claim, finding),
    dimension: dimensionForClaim(claim, finding),
    claimId: claim.id,
    line: finding?.line,
    status: claim.status,
    reason: compactText(finding?.message ?? claim.text, 210),
    query: claim.query?.trim() || [session.parsed.year, place, keywordForClaim(claim, finding)].filter(Boolean).join(" "),
    candidates: claim.status === "anachronism" ? [] : candidates,
    evidenceSourceCount: candidates.length,
    productionJudgment: report?.researchExpansion?.judgments.find((judgment) => judgment.claimId === claim.id),
  };
}

export function buildEvidencePipeline(
  session: ResearchSession,
  sourceIndex: ReadonlyMap<string, Source>,
  mediaIndex: ReadonlyMap<string, MediaAsset>,
  report?: RetrievalReport,
): EvidencePipeline {
  const claimIndex = new Map(session.claims.map((claim) => [claim.id, claim]));
  const lanes: EvidencePipelineLane[] = [];
  const usedClaims = new Set<string>();
  const usedKeywords = new Set<string>();

  const pushLane = (claim: Claim, finding?: AuditFinding): void => {
    const lane = laneForClaim(claim, session, sourceIndex, mediaIndex, report, finding);
    const keywordKey = lane.keyword.toLocaleLowerCase("zh-CN");
    if (usedClaims.has(claim.id) || usedKeywords.has(keywordKey)) return;
    usedClaims.add(claim.id);
    usedKeywords.add(keywordKey);
    lanes.push(lane);
  };

  for (const finding of session.audit) {
    const claim = claimIndex.get(finding.claimRef);
    if (claim) pushLane(claim, finding);
  }

  for (const claim of session.claims) {
    if (claim.researchDimension || claim.status !== "verify") pushLane(claim);
  }

  return {
    lanes,
    supported: lanes.filter((lane) => lane.status === "supported").length,
    verify: lanes.filter((lane) => lane.status === "verify").length,
    blocked: lanes.filter((lane) => lane.status === "anachronism").length,
  };
}

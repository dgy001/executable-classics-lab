import type { MediaAsset, Source } from "./types.ts";

export const SOURCE_RIGHTS_SCHEMA_VERSION = "1.0.0" as const;

export type SourceMaterialKind = "metadata" | "image" | "fulltext";
export type CitationReadiness = "ready" | "incomplete";
export type PublicationReadiness = "citation-only" | "review-required" | "license-cleared";

export interface SourceRightsEntry {
  sourceId: string;
  citationReadiness: CitationReadiness;
  publicationReadiness: PublicationReadiness;
  materialKinds: SourceMaterialKind[];
  attributionLine: string;
  rightsEvidence: string;
  publicationNote: string;
  requiredAction: string;
}

export interface SourceRightsRegister {
  schemaVersion: typeof SOURCE_RIGHTS_SCHEMA_VERSION;
  entries: SourceRightsEntry[];
  counts: {
    sourceNodes: number;
    citationReady: number;
    citationIncomplete: number;
    citationOnly: number;
    reviewRequired: number;
    licenseCleared: number;
  };
  guardrail: string;
}

export interface CandidateReuseInput {
  id: string;
  title: string;
  datasetLabel: string;
  rawFields: string[];
  uri?: string;
  imageUrl?: string;
}

const IMAGE_FIELD = /(?:^|[:./_-])(image|img|imgpath|firstimgpath|eventimagepath|photo|picture|scan|thumbnail)(?:$|[:./_-])|图片|照片|扫描页|书影/i;
const FULLTEXT_FIELD = /(?:^|[:./_-])(content|fulltext|ocr|transcript)(?:$|[:./_-])|全文|正文|转写/i;
const EXPLICIT_CLEARANCE = /\b(cc0|cc[- ]by(?:[- ]sa)?|public[- ]domain|reuse[- ]cleared|reproduction[- ]cleared)\b/i;

function isHttpUri(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function materialKinds(fields: string[], hasDisplayedMedia: boolean, documentation = false): SourceMaterialKind[] {
  const kinds: SourceMaterialKind[] = ["metadata"];
  if (hasDisplayedMedia || (!documentation && fields.some((field) => IMAGE_FIELD.test(field)))) kinds.push("image");
  if (!documentation && fields.some((field) => FULLTEXT_FIELD.test(field))) kinds.push("fulltext");
  return kinds;
}

function publicationReadiness(rightsEvidence: string, kinds: SourceMaterialKind[], citation: CitationReadiness): PublicationReadiness {
  if (citation === "ready" && EXPLICIT_CLEARANCE.test(rightsEvidence)) return "license-cleared";
  if (citation === "incomplete" || kinds.includes("image") || kinds.includes("fulltext")) return "review-required";
  return "citation-only";
}

function publicationCopy(status: PublicationReadiness, kinds: SourceMaterialKind[]): { note: string; action: string } {
  if (status === "license-cleared") {
    return {
      note: "来源字段包含可机读的明确复用许可；发布时仍须遵守署名与许可条件。",
      action: "保留许可标识、署名行、原始链接与访问日期。",
    };
  }
  if (status === "review-required") {
    const material = kinds.filter((kind) => kind !== "metadata").map((kind) => kind === "image" ? "图像/扫描页" : "全文/长摘录").join("、");
    return {
      note: `${material || "原件"}可以进入内部考据与候选判读，但当前记录没有证明可复制进对外成片、游戏包、广告或公开展陈。`,
      action: "对外发布前核对具体原件的许可、署名、裁切与再发布条件；未确认时只保留元数据、短摘录和原始链接。",
    };
  }
  return {
    note: "当前只把来源作为可回查的元数据、短摘录与稳定链接，不主张原件再发布权。",
    action: "发布时保留来源机构、数据集、题名、原始链接与访问日期；如需复制原件，另行核权。",
  };
}

function citationReadiness(parts: Array<string | undefined>, uri: string | undefined): CitationReadiness {
  return parts.every((part) => Boolean(part?.trim())) && isHttpUri(uri) ? "ready" : "incomplete";
}

export function assessSourceRights(source: Source, displayedMediaSourceRefs: ReadonlySet<string> = new Set()): SourceRightsEntry {
  const citation = citationReadiness([source.provider, source.dataset, source.title, source.accessedAt], source.uri);
  const documentation = /documentation|说明书|文档/i.test(`${source.interface} ${source.dataset}`);
  const kinds = materialKinds(source.fields, displayedMediaSourceRefs.has(source.id), documentation);
  const publication = publicationReadiness(source.rightsStatus, kinds, citation);
  const copy = publicationCopy(publication, kinds);
  return {
    sourceId: source.id,
    citationReadiness: citation,
    publicationReadiness: publication,
    materialKinds: kinds,
    attributionLine: `${source.provider}｜${source.dataset}｜${source.title}（访问 ${source.accessedAt}）`,
    rightsEvidence: source.rightsStatus,
    publicationNote: copy.note,
    requiredAction: copy.action,
  };
}

export function buildSourceRightsRegister(sources: Source[], media: MediaAsset[]): SourceRightsRegister {
  const displayedMediaSourceRefs = new Set(media.map((asset) => asset.sourceRef));
  const entries = sources.map((source) => assessSourceRights(source, displayedMediaSourceRefs));
  return {
    schemaVersion: SOURCE_RIGHTS_SCHEMA_VERSION,
    entries,
    counts: {
      sourceNodes: entries.length,
      citationReady: entries.filter((entry) => entry.citationReadiness === "ready").length,
      citationIncomplete: entries.filter((entry) => entry.citationReadiness === "incomplete").length,
      citationOnly: entries.filter((entry) => entry.publicationReadiness === "citation-only").length,
      reviewRequired: entries.filter((entry) => entry.publicationReadiness === "review-required").length,
      licenseCleared: entries.filter((entry) => entry.publicationReadiness === "license-cleared").length,
    },
    guardrail: "可引用的来源节点不等于可复制发布的原件。图像、扫描页和全文必须逐件核验许可与署名；未核验时只保留元数据、短摘录和原始链接。",
  };
}

export function assessCandidateReuse(candidate: CandidateReuseInput): SourceRightsEntry {
  const citation = citationReadiness([candidate.datasetLabel, candidate.title], candidate.uri);
  const kinds = materialKinds(candidate.rawFields, Boolean(candidate.imageUrl));
  const publication = publicationReadiness("license-unverified-candidate", kinds, citation);
  const copy = publicationCopy(publication, kinds);
  return {
    sourceId: candidate.id,
    citationReadiness: citation,
    publicationReadiness: publication,
    materialKinds: kinds,
    attributionLine: `上海图书馆开放数据｜${candidate.datasetLabel}｜${candidate.title}`,
    rightsEvidence: "候选阶段尚未核验具体原件许可",
    publicationNote: copy.note,
    requiredAction: copy.action,
  };
}

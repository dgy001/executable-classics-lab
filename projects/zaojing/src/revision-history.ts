import type { CandidateAdjudication } from "./adjudication.ts";
import type { Source } from "./types.ts";

export type ReviewArchiveReason = "scene-rebuild" | "script-audit-rerun" | "prop-context-change" | "prop-rerun";

export interface RevisionImpact {
  textChanged: boolean;
  beforeLines: number;
  afterLines: number;
  unchangedLines: number;
  modifiedLines: number;
  addedLines: number;
  removedLines: number;
  approximate: boolean;
  reviewsAtRisk: number;
}

export interface ReviewArchiveBatch {
  id: string;
  archivedAt: string;
  reason: ReviewArchiveReason;
  sceneFingerprint: string;
  sceneLabel: string;
  sceneYear?: number;
  impact: RevisionImpact;
  records: CandidateAdjudication[];
  sources: Source[];
}

export interface ArchiveReviewInput {
  archive: ReviewArchiveBatch[];
  adjudications: CandidateAdjudication[];
  sources: Source[];
  reason: ReviewArchiveReason;
  sceneFingerprint: string;
  sceneLabel: string;
  sceneYear?: number;
  beforeText: string;
  afterText: string;
  claimIds?: ReadonlySet<string>;
  now?: () => Date;
}

export interface ArchiveReviewResult {
  archive: ReviewArchiveBatch[];
  remainingAdjudications: CandidateAdjudication[];
  batch?: ReviewArchiveBatch;
}

const EXACT_DIFF_CELL_LIMIT = 250_000;

function normalizeText(value: string): string {
  return value.trim().replaceAll("\r\n", "\n").replaceAll("\r", "\n");
}

function lines(value: string): string[] {
  const normalized = normalizeText(value);
  return normalized ? normalized.split("\n").map((line) => line.trimEnd()) : [];
}

function commonPrefixAndSuffix(before: string[], after: string[]): number {
  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < before.length - prefix
    && suffix < after.length - prefix
    && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) suffix += 1;
  return prefix + suffix;
}

function lcsLength(before: string[], after: string[]): { length: number; approximate: boolean } {
  if (!before.length || !after.length) return { length: 0, approximate: false };
  if (before.length * after.length > EXACT_DIFF_CELL_LIMIT) {
    return { length: commonPrefixAndSuffix(before, after), approximate: true };
  }
  const columns = after.length + 1;
  let previous = new Uint32Array(columns);
  let current = new Uint32Array(columns);
  for (let row = 1; row <= before.length; row += 1) {
    for (let column = 1; column <= after.length; column += 1) {
      current[column] = before[row - 1] === after[column - 1]
        ? (previous[column - 1] ?? 0) + 1
        : Math.max(previous[column] ?? 0, current[column - 1] ?? 0);
    }
    [previous, current] = [current, previous];
    current.fill(0);
  }
  return { length: previous[after.length] ?? 0, approximate: false };
}

export function analyzeRevisionImpact(beforeText: string, afterText: string, reviewsAtRisk = 0): RevisionImpact {
  const before = lines(beforeText);
  const after = lines(afterText);
  const textChanged = normalizeText(beforeText) !== normalizeText(afterText);
  if (!textChanged) {
    return {
      textChanged: false,
      beforeLines: before.length,
      afterLines: after.length,
      unchangedLines: before.length,
      modifiedLines: 0,
      addedLines: 0,
      removedLines: 0,
      approximate: false,
      reviewsAtRisk,
    };
  }
  const lcs = lcsLength(before, after);
  const beforeChanged = before.length - lcs.length;
  const afterChanged = after.length - lcs.length;
  const modifiedLines = Math.min(beforeChanged, afterChanged);
  return {
    textChanged: true,
    beforeLines: before.length,
    afterLines: after.length,
    unchangedLines: lcs.length,
    modifiedLines,
    addedLines: afterChanged - modifiedLines,
    removedLines: beforeChanged - modifiedLines,
    approximate: lcs.approximate,
    reviewsAtRisk,
  };
}

function stablePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9\u3400-\u9fff-]+/g, "-").slice(0, 72);
}

export function archiveReviews(input: ArchiveReviewInput): ArchiveReviewResult {
  const selected = input.adjudications.filter((record) => !input.claimIds || input.claimIds.has(record.claimId));
  if (!selected.length) return { archive: input.archive, remainingAdjudications: input.adjudications };

  const selectedIds = new Set(selected.map((record) => record.id));
  const sourceRefs = new Set(selected.map((record) => record.sourceRef).filter((ref): ref is string => Boolean(ref)));
  const archivedSources = input.sources.filter((source) => sourceRefs.has(source.id));
  const archivedAt = (input.now ?? (() => new Date()))().toISOString();
  const batch: ReviewArchiveBatch = {
    id: `archive-${archivedAt.replace(/\D/g, "")}-${stablePart(input.sceneFingerprint)}-${input.archive.length + 1}`,
    archivedAt,
    reason: input.reason,
    sceneFingerprint: input.sceneFingerprint,
    sceneLabel: input.sceneLabel,
    sceneYear: input.sceneYear,
    impact: analyzeRevisionImpact(input.beforeText, input.afterText, selected.length),
    records: selected.map((record) => ({ ...record, checks: { ...record.checks } })),
    sources: archivedSources.map((source) => ({ ...source, fields: [...source.fields] })),
  };
  return {
    archive: [...input.archive, batch],
    remainingAdjudications: input.adjudications.filter((record) => !selectedIds.has(record.id)),
    batch,
  };
}

export function archivedReviewCount(archive: ReviewArchiveBatch[]): number {
  return archive.reduce((total, batch) => total + batch.records.length, 0);
}

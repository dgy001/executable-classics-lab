import { analyzeRevisionImpact, archiveReviews, archivedReviewCount } from "../src/revision-history.ts";
import type { CandidateAdjudication } from "../src/adjudication.ts";
import type { Source } from "../src/types.ts";

let assertions = 0;
function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  if (!condition) throw new Error(message);
}

const unchanged = analyzeRevisionImpact("A\nB", "A\nB", 2);
check(!unchanged.textChanged && unchanged.unchangedLines === 2, "unchanged scripts must have a zero revision delta");
check(unchanged.reviewsAtRisk === 2 && unchanged.modifiedLines === 0, "unchanged reruns may still place reviews at risk");

const modified = analyzeRevisionImpact("A\nB\nC", "A\nB2\nC", 1);
check(modified.textChanged && modified.modifiedLines === 1, "one replaced line must be reported as one modification");
check(modified.addedLines === 0 && modified.removedLines === 0 && modified.unchangedLines === 2, "line replacement counts must stay internally consistent");

const inserted = analyzeRevisionImpact("A\nC", "A\nB\nC");
check(inserted.addedLines === 1 && inserted.removedLines === 0 && inserted.modifiedLines === 0, "pure insertion must not be mislabeled as modification");

const removed = analyzeRevisionImpact("A\nB\nC", "A\nC");
check(removed.removedLines === 1 && removed.addedLines === 0, "pure removal must be counted independently");

const largeBefore = Array.from({ length: 600 }, (_, index) => `L${index}`).join("\n");
const largeAfter = `${largeBefore}\nADDED`;
const large = analyzeRevisionImpact(largeBefore, largeAfter);
check(large.approximate && large.addedLines === 1, "large scripts must use the bounded conservative diff path");

const record: CandidateAdjudication = {
  id: "review-1",
  claimId: "claim-1",
  candidateId: "candidate-1",
  candidateTitle: "1934 年广告",
  datasetLabel: "民国期刊全文",
  sourceTaskId: "task-1",
  sourceUri: "https://data.library.sh.cn/entity/1",
  disposition: "supports",
  reviewer: "美术组",
  excerpt: "这是一段足够长的原文摘录内容。",
  rationale: "时间、地点和对象均得到原文直接覆盖。",
  checks: { sourceOpened: true, temporalVerified: true, placeVerified: true, objectVerified: true },
  previousStatus: "verify",
  resultingStatus: "supported",
  sourceRef: "src-review-1",
  reviewedAt: "2026-08-25T08:00:00.000Z",
};
const rejected: CandidateAdjudication = {
  ...record,
  id: "review-2",
  claimId: "claim-2",
  candidateId: "candidate-2",
  disposition: "rejected",
  sourceRef: undefined,
  resultingStatus: "verify",
};
const source: Source = {
  id: "src-review-1",
  provider: "上海图书馆开放数据 · 人工判读",
  dataset: "民国期刊全文",
  title: "1934 年广告",
  uri: "https://data.library.sh.cn/entity/1",
  interface: "task-1",
  fields: ["title", "date"],
  accessedAt: "2026-08-25",
  rawExcerpt: "这是一段足够长的原文摘录内容。",
  rightsStatus: "以原始记录许可为准",
};

const archived = archiveReviews({
  archive: [],
  adjudications: [record, rejected],
  sources: [source],
  reason: "scene-rebuild",
  sceneFingerprint: "scene-abc",
  sceneLabel: "1934 · 霞飞路",
  sceneYear: 1934,
  beforeText: "A\nB",
  afterText: "A\nB2",
  now: () => new Date("2026-08-25T09:00:00.000Z"),
});
check(archived.remainingAdjudications.length === 0 && archived.batch?.records.length === 2, "scene rebuild must atomically move all selected reviews into history");
check(archived.batch?.sources.length === 1 && archived.batch.sources[0]?.id === source.id, "archive must carry only referenced human source nodes");
check(archived.batch?.impact.reviewsAtRisk === 2 && archived.batch.impact.modifiedLines === 1, "archive must freeze the revision impact that triggered it");
check(archivedReviewCount(archived.archive) === 2, "archive review total must be derived from immutable batches");
check(archived.batch?.records[0] !== record && archived.batch?.records[0]?.checks !== record.checks, "archive records must be copied instead of sharing mutable review state");

const selected = archiveReviews({
  archive: archived.archive,
  adjudications: [record, rejected],
  sources: [source],
  reason: "prop-context-change",
  sceneFingerprint: "scene-abc",
  sceneLabel: "1934 · 霞飞路",
  beforeText: "A",
  afterText: "A",
  claimIds: new Set(["claim-1"]),
  now: () => new Date("2026-08-25T10:00:00.000Z"),
});
check(selected.remainingAdjudications.length === 1 && selected.remainingAdjudications[0]?.claimId === "claim-2", "prop edits must archive only the affected claim review");
check(selected.batch?.impact.textChanged === false && selected.batch.reason === "prop-context-change", "non-script review invalidation must stay distinct from a text edit");
check(archivedReviewCount(selected.archive) === 3, "new archive batches must append without rewriting prior history");

const noSelection = archiveReviews({
  archive: selected.archive,
  adjudications: [rejected],
  sources: [source],
  reason: "prop-rerun",
  sceneFingerprint: "scene-abc",
  sceneLabel: "1934 · 霞飞路",
  beforeText: "A",
  afterText: "A",
  claimIds: new Set(["missing"]),
});
check(noSelection.archive === selected.archive && !noSelection.batch, "an empty affected set must not create a fake history event");

process.stdout.write(`Revision history assertions passed: ${assertions}\n`);

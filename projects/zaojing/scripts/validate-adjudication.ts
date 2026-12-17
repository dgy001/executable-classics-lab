import assert from "node:assert/strict";
import {
  adjudicateCandidate,
  AdjudicationError,
  applyAdjudicatedClaim,
  upsertAdjudication,
} from "../src/adjudication.ts";
import type { RetrievalCandidate } from "../server/types.ts";
import type { Claim } from "../src/types.ts";

let assertions = 0;
function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const claim: Claim = {
  id: "claim-test-prop",
  title: "1936年上海出现测试道具",
  text: "需要判断该道具能否在1936年上海出现。",
  status: "verify",
  confidence: "low",
  sourceRefs: [],
  reasoning: "尚未判读候选原文。",
  coverage: "尚无直接覆盖",
  caveat: "零命中不等于不存在。",
  evidenceKind: "coverage-gap",
};

const candidate: RetrievalCandidate = {
  id: "candidate-test-1936",
  dataset: "article",
  datasetLabel: "民国期刊 · 篇章全文",
  title: "测试道具同期广告",
  description: "1936年上海测试道具广告记录",
  date: "1936",
  uri: "https://data.library.sh.cn/entity/test-1936",
  sourceTaskId: "prop-article",
  score: { total: 92, temporal: 40, place: 25, lexical: 17, traceability: 10 },
  adjudicationState: "candidate-retrieved-not-adjudicated",
  rawFields: ["title", "date", "uri", "content"],
};

const fixedNow = () => new Date("2026-08-24T12:30:00.000Z");
const supports = adjudicateCandidate(claim, candidate, {
  disposition: "supports",
  reviewer: "研究员01",
  excerpt: "本店于民国二十五年在上海销售测试道具，备有现货。",
  rationale: "原文同时覆盖1936年、上海地点与测试道具的实际销售情境。",
  sourceOpened: true,
  temporalVerified: true,
  placeVerified: true,
  objectVerified: true,
}, fixedNow);
check(supports.updatedClaim.status === "supported", "direct supporting evidence must promote an orange claim to green");
check(!supports.updatedClaim.title.includes("未命中") && supports.updatedClaim.text.includes("人工判读结论"), "a coverage-gap claim must replace stale no-hit wording when it becomes definitive");
check(supports.updatedClaim.sourceRefs.length === 1 && supports.source?.uri === candidate.uri, "accepted evidence must create a traceable source node");
check(supports.record.previousStatus === "verify" && supports.record.resultingStatus === "supported", "review record must preserve the status transition");
check(supports.record.reviewedAt === "2026-08-24T12:30:00.000Z", "review record must preserve its timestamp");
check(candidate.adjudicationState === "candidate-retrieved-not-adjudicated", "adjudication must not mutate the retrieval candidate object");

const contradicts = adjudicateCandidate(claim, candidate, {
  disposition: "contradicts",
  reviewer: "研究员01",
  excerpt: "该物件于民国三十年以后才开始输入上海市场销售。",
  rationale: "原文明确给出晚于1936年的上海流通起点，与场景年份直接冲突。",
  sourceOpened: true,
  temporalVerified: true,
  placeVerified: true,
  objectVerified: true,
}, fixedNow);
check(contradicts.updatedClaim.status === "anachronism", "direct contradictory evidence must promote an orange claim to red");
check(contradicts.updatedClaim.title.startsWith("原文冲突"), "a contradictory review must replace stale coverage-gap wording with conflict wording");

const contextOnly = adjudicateCandidate(claim, candidate, {
  disposition: "context-only",
  reviewer: "研究员01",
  excerpt: "画面中可见一件外形相似的器物，但人物身份不明。",
  rationale: "年份接近，可作视觉参考，不能证明目标身份中的实际使用。",
  sourceOpened: true,
  temporalVerified: true,
  placeVerified: false,
  objectVerified: false,
}, fixedNow);
check(contextOnly.updatedClaim.status === "verify" && contextOnly.updatedClaim.sourceRefs.length === 0, "context-only evidence must keep the claim orange and out of direct source refs");
check(Boolean(contextOnly.source) && contextOnly.record.disposition === "context-only", "context-only review must remain traceable as a separate record");

const rejected = adjudicateCandidate(claim, { ...candidate, uri: undefined }, {
  disposition: "rejected",
  reviewer: "研究员01",
  excerpt: "",
  rationale: "同名异物，与目标物件无关。",
  sourceOpened: false,
  temporalVerified: false,
  placeVerified: false,
  objectVerified: false,
}, fixedNow);
check(rejected.updatedClaim.status === "verify" && !rejected.source, "rejected candidate must not create a source or change status");

function expectError(run: () => unknown, code: string): void {
  let received: unknown;
  try {
    run();
  } catch (error) {
    received = error;
  }
  check(received instanceof AdjudicationError && received.code === code, `expected adjudication error ${code}`);
}

expectError(() => adjudicateCandidate(claim, candidate, {
  disposition: "supports", reviewer: "研究员01", excerpt: "足够长的原文证据摘录内容", rationale: "足够长的判读理由用于完成直接裁定。",
  sourceOpened: true, temporalVerified: true, placeVerified: false, objectVerified: true,
}, fixedNow), "DIRECT_COVERAGE_REQUIRED");

expectError(() => adjudicateCandidate(claim, { ...candidate, uri: undefined }, {
  disposition: "supports", reviewer: "研究员01", excerpt: "足够长的原文证据摘录内容", rationale: "足够长的判读理由用于完成直接裁定。",
  sourceOpened: true, temporalVerified: true, placeVerified: true, objectVerified: true,
}, fixedNow), "TRACEABLE_URI_REQUIRED");

expectError(() => adjudicateCandidate({ ...claim, status: "anachronism" }, candidate, {
  disposition: "supports", reviewer: "研究员01", excerpt: "足够长的原文证据摘录内容", rationale: "足够长的判读理由用于完成直接裁定。",
  sourceOpened: true, temporalVerified: true, placeVerified: true, objectVerified: true,
}, fixedNow), "CONFLICTING_DEFINITIVE_STATUS");

expectError(() => adjudicateCandidate({ ...claim, status: "supported" }, candidate, {
  disposition: "contradicts", reviewer: "研究员01", excerpt: "足够长的原文证据摘录内容", rationale: "足够长的判读理由用于完成直接裁定。",
  sourceOpened: true, temporalVerified: true, placeVerified: true, objectVerified: true,
}, fixedNow), "CONFLICTING_DEFINITIVE_STATUS");

const session = {
  parsed: {
    rawText: "",
    lines: [],
    season: "",
    timeOfDay: "",
    location: "上海",
    route: [],
    character: [],
    researchDimensions: [],
    confidence: 0,
    scope: { eligible: true, yearInScope: true, locationInScope: true, label: "within-scope" as const, message: "" },
  },
  claims: [claim],
  audit: [{ id: "finding-1", line: 1, token: "测试道具", status: "verify" as const, message: "待核", claimRef: claim.id }],
  relatedMediaRefs: [],
  reviewedTokenCount: 1,
  retrievalLabel: "test",
};
const updatedSession = applyAdjudicatedClaim(session, supports.updatedClaim);
check(updatedSession.claims[0]?.status === "supported", "adjudicated claim must replace its session claim");
check(updatedSession.audit[0]?.status === "supported", "adjudicated claim must atomically update its audit finding");
check((updatedSession.audit[0]?.message ?? "").includes("人工判读"), "updated audit finding must disclose the human review");
check(applyAdjudicatedClaim(session, { ...claim, id: "not-in-session" }) === session, "unrelated claim must preserve session identity");

const replaced = upsertAdjudication(
  [supports.record],
  { ...supports.record, rationale: "复核后更新理由", reviewedAt: "2026-08-25T00:00:00.000Z" },
);
check(replaced.length === 1, "a second review of the same claim-candidate pair must replace the earlier record");
check(replaced[0]?.rationale === "复核后更新理由", "the replacement record must be the latest review");

process.stdout.write(`Adjudication assertions passed: ${assertions}\n`);

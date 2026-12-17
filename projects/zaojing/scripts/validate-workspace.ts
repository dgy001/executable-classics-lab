import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { adjudicateCandidate } from "../src/adjudication.ts";
import { archiveReviews } from "../src/revision-history.ts";
import { createResearchSession, evaluateProp } from "../src/research.ts";
import {
  DEFAULT_WORKSPACE_ID,
  sceneFingerprint,
  validateWorkspaceId,
  validateWorkspaceSnapshot,
  validateWorkspaceState,
  WORKSPACE_SCHEMA_VERSION,
  WorkspaceValidationError,
} from "../src/workspace.ts";
import type { WorkspaceState } from "../src/workspace.ts";
import { retrieveProp } from "../server/retrieval.ts";
import { WorkspaceStore, WorkspaceStoreError } from "../server/workspace-store.ts";
import type { RetrievalCandidate } from "../server/types.ts";
import type { SceneResearchData } from "../src/types.ts";

let assertions = 0;
function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

function expectCode(run: () => unknown, code: string): void {
  let received: unknown;
  try {
    run();
  } catch (error) {
    received = error;
  }
  const receivedCode = received instanceof WorkspaceValidationError ? received.code : received instanceof Error ? received.name : String(received);
  check(received instanceof WorkspaceValidationError && received.code === code, `expected workspace validation error ${code}, received ${receivedCode}`);
}

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const data = JSON.parse(await readFile(path.join(projectRoot, "src", "data", "scene-1934.json"), "utf8")) as SceneResearchData;
const sceneText = data.scene.script.join("\n");
const currentSession = createResearchSession(sceneText, data);
const context = { year: 1936, location: "上海", identity: "女学生" };
const query = "搪瓷保温杯";
const baseProp = evaluateProp(query, context, data);
const propReport = await retrieveProp({ query, context, now: () => new Date("2026-08-24T09:00:00.000Z") });
const task = propReport.queryPlan[0];
check(task, "eligible prop report must contain at least one query task");
const candidate: RetrievalCandidate = {
  id: "candidate-workspace-1936",
  dataset: task.dataset,
  datasetLabel: task.label,
  title: "1936年上海搪瓷保温杯广告",
  description: "民国二十五年上海商店销售搪瓷保温杯。",
  date: "1936",
  uri: "https://data.library.sh.cn/entity/workspace-1936",
  imageUrl: "https://img.library.sh.cn/dy/img/workspace-1936.jpg",
  sourceTaskId: task.id,
  score: { total: 94, temporal: 40, place: 25, lexical: 19, traceability: 10 },
  adjudicationState: "candidate-retrieved-not-adjudicated",
  rawFields: ["title", "date", "uri", "content"],
};
propReport.candidates = [candidate];
propReport.stats.candidates = 1;
propReport.evidencePackets = [{
  claimId: propReport.localVerdict.id,
  claimTitle: propReport.localVerdict.title,
  adjudicatedStatus: propReport.localVerdict.status,
  localSourceRefs: [...propReport.localVerdict.sourceRefs],
  candidateLinks: [{ candidateId: candidate.id, affinityScore: 91, signals: ["对象词命中", "年份直接覆盖"] }],
  reviewState: "candidate-review-required",
  guardrail: "候选必须经过人工判读。",
}];
const adjudicated = adjudicateCandidate(baseProp, candidate, {
  disposition: "supports",
  reviewer: "考据员01",
  excerpt: "民国二十五年本店在上海供应搪瓷保温杯，现货发售。",
  rationale: "原文直接覆盖1936年、上海与搪瓷保温杯的实际销售情境。",
  sourceOpened: true,
  temporalVerified: true,
  placeVerified: true,
  objectVerified: true,
}, () => new Date("2026-08-24T12:00:00.000Z"));

const state: WorkspaceState = {
  activeMode: "prop",
  executionPolicy: "verified-local-only",
  currentDraft: sceneText,
  currentSession,
  sceneEditing: false,
  sceneBuilt: true,
  prop: { query, context, result: adjudicated.updatedClaim, report: propReport },
  audit: { draft: sceneText, dirty: false },
  adjudications: [adjudicated.record],
  adjudicationSources: adjudicated.source ? [adjudicated.source] : [],
  reviewArchive: [],
};

check(validateWorkspaceState(state) === state, "valid adjudicated workspace must preserve object identity after validation");
check(WORKSPACE_SCHEMA_VERSION === "1.5.0", "workspace schema must bind restored judgments, execution policy and review history to the current evidence-rule generation");
expectCode(() => validateWorkspaceState({ ...state, executionPolicy: "offline-ish" }), "INVALID_EXECUTION_POLICY");
check(sceneFingerprint(state).startsWith("scene-") && sceneFingerprint(state).length === 22, "scene fingerprint must be stable and visibly namespaced");
check(!JSON.stringify(state).includes("SHL_OPEN_DATA_API_KEY"), "workspace state must not contain an API key field");
expectCode(() => validateWorkspaceState({ ...state, apiKey: "forbidden" }), "SECRET_FIELD");
expectCode(() => validateWorkspaceState({ ...state, prop: { ...state.prop, report: { ...propReport, candidates: [{ ...candidate, imageUrl: "https://tracking.example/preview.jpg" }] } } }), "INVALID_CANDIDATE");
expectCode(() => validateWorkspaceState({ ...state, adjudications: [{ ...adjudicated.record, candidateTitle: "被篡改标题" }] }), "REVIEW_CANDIDATE_MISMATCH");
expectCode(() => validateWorkspaceState({ ...state, prop: { ...state.prop, report: { ...propReport, candidates: [] } } }), "ORPHAN_CANDIDATE_LINK");
const archived = archiveReviews({
  archive: [],
  adjudications: state.adjudications,
  sources: state.adjudicationSources,
  reason: "prop-rerun",
  sceneFingerprint: sceneFingerprint(state),
  sceneLabel: "1934 · 上海",
  sceneYear: 1934,
  beforeText: sceneText,
  afterText: sceneText,
  now: () => new Date("2026-08-24T12:30:00.000Z"),
});
const archivedState: WorkspaceState = {
  ...state,
  prop: { ...state.prop, result: baseProp },
  adjudications: archived.remainingAdjudications,
  adjudicationSources: [],
  reviewArchive: archived.archive,
};
check(validateWorkspaceState(archivedState) === archivedState, "archived reviews must round-trip without being reapplied to the current claim");
expectCode(() => validateWorkspaceState({ ...archivedState, reviewArchive: [{ ...archived.archive[0]!, impact: { ...archived.archive[0]!.impact, reviewsAtRisk: 2 } }] }), "INVALID_REVIEW_ARCHIVE");
expectCode(() => validateWorkspaceState({ ...state, reviewArchive: archived.archive }), "DUPLICATE_ID");
const otherScene = createResearchSession("1948年，上海南京路一名记者走出电影院。", data);
const mismatchedSceneState: WorkspaceState = { ...state, currentDraft: otherScene.parsed.rawText, currentSession: otherScene, audit: { draft: otherScene.parsed.rawText, dirty: false }, sceneRetrieval: {
  ...await (async () => {
    const report = await import("../server/retrieval.ts").then(({ retrieveScene }) => retrieveScene({ text: sceneText }));
    return report;
  })(),
} };
expectCode(() => validateWorkspaceState(mismatchedSceneState), "SCENE_REPORT_MISMATCH");
expectCode(() => validateWorkspaceId("../../escape"), "INVALID_WORKSPACE_ID");

const directory = await mkdtemp(path.join(os.tmpdir(), "zaojing-workspace-"));
const fixedTimes = [
  new Date("2026-08-24T13:00:00.000Z"),
  new Date("2026-08-24T13:01:00.000Z"),
];
let timeIndex = 0;
const store = new WorkspaceStore(directory, () => fixedTimes[Math.min(timeIndex++, fixedTimes.length - 1)] ?? fixedTimes[0]!);
try {
  const first = await store.save(DEFAULT_WORKSPACE_ID, null, state);
  check(first.revision === 1 && first.sceneFingerprint === sceneFingerprint(state), "first atomic save must create revision 1 with the current scene fingerprint");
  check(validateWorkspaceSnapshot(await store.load(DEFAULT_WORKSPACE_ID), DEFAULT_WORKSPACE_ID).revision === 1, "saved workspace must round-trip through strict snapshot validation");
  expectCode(() => validateWorkspaceSnapshot({ ...first, schemaVersion: "1.0.0" }), "UNSUPPORTED_WORKSPACE_SCHEMA");
  expectCode(() => validateWorkspaceSnapshot({ ...first, schemaVersion: "1.1.0" }), "UNSUPPORTED_WORKSPACE_SCHEMA");
  expectCode(() => validateWorkspaceSnapshot({ ...first, schemaVersion: "1.2.0" }), "UNSUPPORTED_WORKSPACE_SCHEMA");
  expectCode(() => validateWorkspaceSnapshot({ ...first, schemaVersion: "1.3.0" }), "UNSUPPORTED_WORKSPACE_SCHEMA");
  expectCode(() => validateWorkspaceSnapshot({ ...first, schemaVersion: "1.4.0" }), "UNSUPPORTED_WORKSPACE_SCHEMA");

  let conflict: unknown;
  try {
    await store.save(DEFAULT_WORKSPACE_ID, null, state);
  } catch (error) {
    conflict = error;
  }
  check(conflict instanceof WorkspaceStoreError && conflict.code === "REVISION_CONFLICT" && conflict.currentRevision === 1, "stale tab save must fail without overwriting revision 1");

  const second = await store.save(DEFAULT_WORKSPACE_ID, 1, { ...state, activeMode: "audit" });
  check(second.revision === 2 && second.state.activeMode === "audit", "matching revision must advance the ledger atomically");

  const target = path.join(directory, `${DEFAULT_WORKSPACE_ID}.json`);
  await writeFile(target, JSON.stringify({ ...second, schemaVersion: "1.4.0" }), "utf8");
  let incompatible: unknown;
  try {
    await store.load(DEFAULT_WORKSPACE_ID);
  } catch (error) {
    incompatible = error;
  }
  check(incompatible instanceof WorkspaceStoreError && incompatible.code === "INCOMPATIBLE_SNAPSHOT", "old evidence-rule snapshots must be rejected separately from corrupt data");
  await writeFile(target, `${JSON.stringify(second, null, 2)}\n`, "utf8");
  const tampered = JSON.parse(await readFile(target, "utf8")) as { checksum: string };
  tampered.checksum = "0".repeat(64);
  await writeFile(target, JSON.stringify(tampered), "utf8");
  let corrupt: unknown;
  try {
    await store.load(DEFAULT_WORKSPACE_ID);
  } catch (error) {
    corrupt = error;
  }
  check(corrupt instanceof WorkspaceStoreError && corrupt.code === "CORRUPT_SNAPSHOT", "checksum mismatch must block workspace restoration");
  check(await store.delete(DEFAULT_WORKSPACE_ID), "workspace delete must remove the exact validated target");
  check(!(await store.delete(DEFAULT_WORKSPACE_ID)), "deleting an already absent workspace must be idempotent");
} finally {
  await rm(directory, { recursive: true, force: true });
}

process.stdout.write(`Workspace ledger assertions passed: ${assertions}\n`);

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createResearchSession } from "../src/research.ts";
import type { SceneResearchData } from "../src/types.ts";
import type { SemanticResearchDimension } from "../server/types.ts";

interface ExpectedCue {
  line: number;
  object: string;
  dimension: SemanticResearchDimension;
}

export interface SemanticBenchmarkCase {
  id: string;
  category: string;
  text: string;
  expected: ExpectedCue[];
  forbidden: string[];
  note: string;
}

interface SemanticBenchmark {
  schemaVersion: string;
  name: string;
  scope: string;
  cases: SemanticBenchmarkCase[];
}

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const data = JSON.parse(await readFile(path.join(projectRoot, "src", "data", "scene-1934.json"), "utf8")) as SceneResearchData;
export const semanticBenchmark = JSON.parse(await readFile(path.join(projectRoot, "src", "data", "semantic-extraction-benchmark.json"), "utf8")) as SemanticBenchmark;

let assertions = 0;
function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const allowedDimensions = new Set<SemanticResearchDimension>(["服装", "交通", "建筑", "店铺", "广告", "食物", "物价", "语言", "家具", "道具"]);
check(semanticBenchmark.schemaVersion === "1.0.0", "semantic benchmark schema must be explicit");
check(semanticBenchmark.cases.length >= 10, "semantic benchmark must contain enough independent cases to resist demo overfitting");
check(new Set(semanticBenchmark.cases.map((item) => item.id)).size === semanticBenchmark.cases.length, "semantic benchmark case ids must be unique");
check(semanticBenchmark.cases.some((item) => item.category === "false-positive-suppression"), "semantic benchmark must include an abstract false-positive suppression case");

let expectedCueCount = 0;
for (const item of semanticBenchmark.cases) {
  const session = createResearchSession(item.text, data);
  check(session.parsed.scope.eligible, `${item.id} must pass the 1920–1949 Shanghai scope gate`);
  check(item.note.trim().length >= 10, `${item.id} must document why the expected cues matter to production`);
  check(new Set(item.forbidden).size === item.forbidden.length, `${item.id} forbidden terms must be unique`);
  expectedCueCount += item.expected.length;
  for (const expected of item.expected) {
    const line = session.parsed.lines[expected.line - 1];
    check(Boolean(line?.includes(expected.object)), `${item.id}:${expected.object} must point to exact normalized script text`);
    check(allowedDimensions.has(expected.dimension), `${item.id}:${expected.object} must use an allowed research dimension`);
    check(!item.forbidden.some((term) => term.includes(expected.object) || expected.object.includes(term)), `${item.id}:${expected.object} must not overlap a forbidden term`);
    const alreadyCovered = session.audit.some((finding) => finding.line === expected.line
      && (finding.token.includes(expected.object) || expected.object.includes(finding.token)));
    check(!alreadyCovered, `${item.id}:${expected.object} must measure incremental semantic coverage, not a deterministic rule hit`);
  }
}
check(expectedCueCount >= 15, "semantic benchmark must contain at least 15 pre-written incremental cue expectations");

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] ?? "")) {
  process.stdout.write(`Semantic benchmark assertions passed: ${assertions} · ${semanticBenchmark.cases.length} cases · ${expectedCueCount} incremental cues\n`);
}

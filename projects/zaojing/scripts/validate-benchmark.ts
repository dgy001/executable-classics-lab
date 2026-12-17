import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createResearchSession, evaluateProp } from "../src/research.ts";
import type { EvidenceStatus, PropContext, SceneResearchData, ScopeAssessment } from "../src/types.ts";

type Category = "obvious-error" | "boundary-year" | "regional-circulation" | "homonym" | "insufficient-evidence";
type SourceExpectation = "some" | "none";

interface Basis {
  sourceRefs: string[];
  rationale: string;
}

interface PropCase {
  id: string;
  category: Category;
  mode: "prop";
  input: { query: string; context: PropContext };
  expect: { status: EvidenceStatus; source: SourceExpectation };
  basis: Basis;
}

interface SceneTarget {
  token: string;
  detected: boolean;
  status?: EvidenceStatus;
  source?: SourceExpectation;
}

interface SceneCase {
  id: string;
  category: Category;
  mode: "scene";
  input: { text: string };
  expect: { scopeLabel: ScopeAssessment["label"]; target: SceneTarget };
  basis: Basis;
}

interface Benchmark {
  schemaVersion: string;
  title: string;
  method: string;
  categories: Record<Category, string>;
  cases: Array<PropCase | SceneCase>;
}

interface CaseResult {
  id: string;
  category: Category;
  passed: boolean;
  checks: Array<{ label: string; passed: boolean; expected: string; actual: string }>;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(await readFile(path.join(root, "src/data/scene-1934.json"), "utf8")) as SceneResearchData;
const benchmark = JSON.parse(await readFile(path.join(root, "src/data/historical-qa-benchmark.json"), "utf8")) as Benchmark;
const sourceIds = new Set(data.sources.map((source) => source.id));

function percentage(numerator: number, denominator: number): string {
  return denominator === 0 ? "n/a" : `${((numerator / denominator) * 100).toFixed(1)}%`;
}

function addCheck(result: CaseResult, label: string, passed: boolean, expected: unknown, actual: unknown): void {
  result.checks.push({ label, passed, expected: String(expected), actual: String(actual) });
  if (!passed) result.passed = false;
}

function checkSources(result: CaseResult, expectation: SourceExpectation, actualRefs: string[], basisRefs: string[]): void {
  const hasSource = actualRefs.length > 0;
  addCheck(result, "source-presence", expectation === "some" ? hasSource : !hasSource, expectation, hasSource ? "some" : "none");
  if (expectation === "some") {
    const overlap = actualRefs.some((sourceRef) => basisRefs.includes(sourceRef));
    addCheck(result, "source-overlap", overlap, basisRefs.join(","), actualRefs.join(",") || "none");
  }
}

assert.equal(benchmark.schemaVersion, "1.1.0", "基准 schemaVersion 必须固定为 1.1.0");
assert.equal(benchmark.cases.length, 30, "基准集必须恰好包含 30 个案例");
assert.equal(new Set(benchmark.cases.map((item) => item.id)).size, benchmark.cases.length, "基准案例 ID 必须唯一");

for (const category of Object.keys(benchmark.categories) as Category[]) {
  assert.equal(benchmark.cases.filter((item) => item.category === category).length, 6, `${category} 必须有 6 个案例`);
}
for (const item of benchmark.cases) {
  assert.ok(item.basis.rationale.trim().length >= 12, `${item.id} 必须写明独立期望理由`);
  for (const sourceRef of item.basis.sourceRefs) assert.ok(sourceIds.has(sourceRef), `${item.id} 引用了不存在的基准来源 ${sourceRef}`);
}

const results: CaseResult[] = [];
let judgmentChecks = 0;
let judgmentPasses = 0;
let evidenceChecks = 0;
let evidencePasses = 0;
let scopeChecks = 0;
let scopePasses = 0;
let detectionPositiveChecks = 0;
let detectionPositivePasses = 0;
let detectionNegativeChecks = 0;
let detectionNegativePasses = 0;

for (const item of benchmark.cases) {
  const result: CaseResult = { id: item.id, category: item.category, passed: true, checks: [] };

  if (item.mode === "prop") {
    const claim = evaluateProp(item.input.query, item.input.context, data);
    const judgmentPassed = claim.status === item.expect.status;
    addCheck(result, "status", judgmentPassed, item.expect.status, claim.status);
    judgmentChecks += 1;
    if (judgmentPassed) judgmentPasses += 1;

    const beforeEvidenceChecks = result.checks.length;
    checkSources(result, item.expect.source, claim.sourceRefs, item.basis.sourceRefs);
    const sourceChecks = result.checks.slice(beforeEvidenceChecks);
    evidenceChecks += sourceChecks.length;
    evidencePasses += sourceChecks.filter((check) => check.passed).length;
  } else {
    const session = createResearchSession(item.input.text, data);
    const scopePassed = session.parsed.scope.label === item.expect.scopeLabel;
    addCheck(result, "scope", scopePassed, item.expect.scopeLabel, session.parsed.scope.label);
    scopeChecks += 1;
    if (scopePassed) scopePasses += 1;

    const finding = session.audit.find((candidate) => candidate.token === item.expect.target.token);
    const detected = Boolean(finding);
    const detectionPassed = detected === item.expect.target.detected;
    addCheck(result, "detection", detectionPassed, item.expect.target.detected, detected);
    if (item.expect.target.detected) {
      detectionPositiveChecks += 1;
      if (detectionPassed) detectionPositivePasses += 1;
    } else {
      detectionNegativeChecks += 1;
      if (detectionPassed) detectionNegativePasses += 1;
    }

    if (item.expect.target.status) {
      const judgmentPassed = finding?.status === item.expect.target.status;
      addCheck(result, "status", judgmentPassed, item.expect.target.status, finding?.status ?? "not-detected");
      judgmentChecks += 1;
      if (judgmentPassed) judgmentPasses += 1;

      const claim = finding ? session.claims.find((candidate) => candidate.id === finding.claimRef) : undefined;
      const beforeEvidenceChecks = result.checks.length;
      checkSources(result, item.expect.target.source ?? "none", claim?.sourceRefs ?? [], item.basis.sourceRefs);
      const sourceChecks = result.checks.slice(beforeEvidenceChecks);
      evidenceChecks += sourceChecks.length;
      evidencePasses += sourceChecks.filter((check) => check.passed).length;
    }
  }

  results.push(result);
}

const passedCases = results.filter((result) => result.passed).length;
const categoryLines = (Object.keys(benchmark.categories) as Category[]).map((category) => {
  const categoryResults = results.filter((result) => result.category === category);
  return `- ${category}: ${categoryResults.filter((result) => result.passed).length}/${categoryResults.length}`;
});

console.log(benchmark.title);
console.log(`案例完全通过率：${passedCases}/${results.length} (${percentage(passedCases, results.length)})`);
console.log(`裁定准确率：${judgmentPasses}/${judgmentChecks} (${percentage(judgmentPasses, judgmentChecks)})`);
console.log(`来源约束通过率：${evidencePasses}/${evidenceChecks} (${percentage(evidencePasses, evidenceChecks)})`);
console.log(`范围门禁准确率：${scopePasses}/${scopeChecks} (${percentage(scopePasses, scopeChecks)})`);
console.log(`考据点召回率：${detectionPositivePasses}/${detectionPositiveChecks} (${percentage(detectionPositivePasses, detectionPositiveChecks)})`);
console.log(`非目标抑制率：${detectionNegativePasses}/${detectionNegativeChecks} (${percentage(detectionNegativePasses, detectionNegativeChecks)})`);
console.log(categoryLines.join("\n"));

const failed = results.filter((result) => !result.passed);
if (failed.length) {
  console.error("\n未通过案例：");
  for (const result of failed) {
    const detail = result.checks.filter((check) => !check.passed).map((check) => `${check.label}: expected=${check.expected}, actual=${check.actual}`).join("; ");
    console.error(`- ${result.id}: ${detail}`);
  }
  process.exitCode = 1;
} else {
  console.log("基准校验通过：30 个案例全部满足人工预期与来源约束");
}

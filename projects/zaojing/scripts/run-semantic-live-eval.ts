import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createResearchSession } from "../src/research.ts";
import type { SceneResearchData } from "../src/types.ts";
import { enrichSessionWithSemanticCues, extractSemanticCues, DEFAULT_OPENAI_MODEL } from "../server/semantic-extraction.ts";
import { semanticBenchmark } from "./validate-semantic-benchmark.ts";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const data = JSON.parse(await readFile(path.join(projectRoot, "src", "data", "scene-1934.json"), "utf8")) as SceneResearchData;
const lunaEndpoint = process.env.LUNA_BASE_URL?.trim();
const apiKey = process.env.LUNA_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
const model = process.env.LUNA_MODEL?.trim() || process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
const provider = lunaEndpoint ? "GPT Luna proxy" as const : "OpenAI Responses API" as const;
const apiStyle = lunaEndpoint && process.env.LUNA_API_STYLE?.trim() !== "responses" ? "chat-completions" as const : "responses" as const;
const jsonMode = process.argv.includes("--json");

if (!apiKey && !lunaEndpoint) {
  process.stderr.write("未配置 LUNA_BASE_URL 或 OPENAI_API_KEY：真实语义盲测未运行。模拟契约测试不能替代这一步。\n");
  process.exit(2);
}

interface CaseResult {
  id: string;
  mode: string;
  expected: number;
  hits: number;
  missed: string[];
  forbiddenHits: string[];
  unexpected: string[];
  rejected: number;
  added: number;
  duplicates: number;
  orangeGuardrailPassed: boolean;
}

function overlaps(left: string, right: string): boolean {
  return left.includes(right) || right.includes(left);
}

const results: CaseResult[] = [];
for (const [index, item] of semanticBenchmark.cases.entries()) {
  if (!jsonMode) process.stderr.write(`[${index + 1}/${semanticBenchmark.cases.length}] ${item.id}\n`);
  const baseSession = createResearchSession(item.text, data);
  const extraction = await extractSemanticCues(baseSession, {
    apiKey,
    model,
    endpoint: lunaEndpoint,
    provider,
    apiStyle,
  });
  const enriched = enrichSessionWithSemanticCues(baseSession, extraction);
  const missed = item.expected
    .filter((expected) => !extraction.cues.some((cue) => cue.line === expected.line && cue.dimension === expected.dimension && overlaps(cue.object, expected.object)))
    .map((expected) => `L${expected.line}:${expected.object}/${expected.dimension}`);
  const forbiddenHits = extraction.cues
    .filter((cue) => item.forbidden.some((term) => overlaps(cue.object, term)))
    .map((cue) => `L${cue.line}:${cue.object}`);
  const unexpected = extraction.cues
    .filter((cue) => !item.expected.some((expected) => cue.line === expected.line && overlaps(cue.object, expected.object)))
    .map((cue) => `L${cue.line}:${cue.object}/${cue.dimension}`);
  const semanticClaims = enriched.session.claims.filter((claim) => claim.id.startsWith("claim-semantic-"));
  results.push({
    id: item.id,
    mode: extraction.mode,
    expected: item.expected.length,
    hits: item.expected.length - missed.length,
    missed,
    forbiddenHits,
    unexpected,
    rejected: extraction.rejectedCueCount,
    added: extraction.addedFindingCount,
    duplicates: extraction.duplicateCueCount,
    orangeGuardrailPassed: semanticClaims.every((claim) => claim.status === "verify" && claim.sourceRefs.length === 0 && claim.evidenceKind === "coverage-gap"),
  });
}

const expected = results.reduce((sum, item) => sum + item.expected, 0);
const hits = results.reduce((sum, item) => sum + item.hits, 0);
const forbiddenHits = results.flatMap((item) => item.forbiddenHits).length;
const providerFailures = results.filter((item) => item.mode !== "structured-ai").length;
const orangeGuardrailFailures = results.filter((item) => !item.orangeGuardrailPassed).length;
const summary = {
  evaluatedAt: new Date().toISOString(),
  model,
  benchmark: semanticBenchmark.name,
  cases: results.length,
  expected,
  hits,
  incrementalRecall: expected ? Number((hits / expected).toFixed(4)) : 1,
  forbiddenHits,
  providerFailures,
  orangeGuardrailFailures,
  rejectedCues: results.reduce((sum, item) => sum + item.rejected, 0),
  unexpectedCuesForHumanReview: results.reduce((sum, item) => sum + item.unexpected.length, 0),
  pass: hits / Math.max(1, expected) >= 0.75 && forbiddenHits === 0 && providerFailures === 0 && orangeGuardrailFailures === 0,
};

if (jsonMode) {
  process.stdout.write(`${JSON.stringify({ summary, results }, null, 2)}\n`);
} else {
  process.stdout.write(`\n造境结构化语义提取真实盲测\n`);
  process.stdout.write(`模型：${model}\n增量召回：${hits}/${expected} (${(summary.incrementalRecall * 100).toFixed(1)}%)\n`);
  process.stdout.write(`禁用误报：${forbiddenHits} · 供应方失败：${providerFailures} · 橙色门禁失败：${orangeGuardrailFailures}\n`);
  for (const item of results) {
    const state = item.missed.length || item.forbiddenHits.length || item.mode !== "structured-ai" || !item.orangeGuardrailPassed ? "FAIL" : "PASS";
    process.stdout.write(`${state} ${item.id} · ${item.hits}/${item.expected}${item.missed.length ? ` · missed ${item.missed.join(", ")}` : ""}${item.forbiddenHits.length ? ` · forbidden ${item.forbiddenHits.join(", ")}` : ""}\n`);
  }
  process.stdout.write(`\n结论：${summary.pass ? "PASS" : "FAIL"}（门槛：增量召回≥75%，禁用误报=0，供应方失败=0，所有新增主张保持零来源橙色）\n`);
}

if (!summary.pass) process.exitCode = 1;

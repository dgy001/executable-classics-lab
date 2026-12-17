import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { retrieveAudit, retrieveProp, retrieveScene } from "../server/retrieval.ts";
import { handleApiRequest } from "../server/api.ts";
import type { SceneResearchData } from "../src/types.ts";

let assertions = 0;
function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(await readFile(path.join(root, "src/data/scene-1934.json"), "utf8")) as SceneResearchData;
const sceneText = data.scene.script.join("\n");
let officialCalls = 0;
let modelCalls = 0;
const officialFetch: typeof fetch = async () => {
  officialCalls += 1;
  throw new Error("verified policy must not call official providers");
};
const modelFetch: typeof fetch = async () => {
  modelCalls += 1;
  throw new Error("verified policy must not call the model provider");
};
const fixedNow = () => new Date("2026-08-25T12:00:00.000Z");
const protectedOptions = {
  executionPolicy: "verified-local-only" as const,
  apiKey: "test-shl-secret",
  fetchImpl: officialFetch,
  now: fixedNow,
};

const scene = await retrieveScene({
  ...protectedOptions,
  text: sceneText,
  aiApiKey: "test-openai-secret",
  aiFetchImpl: modelFetch,
});
check(scene.schemaVersion === "1.2.0" && scene.executionPolicy === "verified-local-only", "scene report must persist the verified execution policy");
check(scene.mode === "local-snapshot" && scene.providerStatus === "not-run-policy", "scene report must distinguish a selected zero-outbound policy from missing credentials");
check(scene.stats.planned > 0 && scene.stats.executed === 0 && scene.stats.candidates === 0, "verified scene run must keep the plan while executing zero official tasks");
check(scene.queryPlan.every((task) => !task.executed && task.state === "planned"), "every verified scene task must remain explicitly planned");
check(scene.semanticExtraction.mode === "not-run-execution-policy" && scene.semanticExtraction.configured, "configured semantic extraction must be explicitly skipped by policy");

const prop = await retrieveProp({
  ...protectedOptions,
  query: "霞飞路路牌",
  context: { year: 1934, location: "上海", identity: "女学生" },
});
check(prop.executionPolicy === "verified-local-only" && prop.providerStatus === "not-run-policy", "prop report must persist the same zero-outbound policy");
check(prop.stats.planned > 0 && prop.stats.executed === 0 && prop.candidates.length === 0, "verified prop run must plan without fetching");

const audit = await retrieveAudit({
  ...protectedOptions,
  text: sceneText,
  aiApiKey: "test-openai-secret",
  aiFetchImpl: modelFetch,
});
check(audit.executionPolicy === "verified-local-only" && audit.providerStatus === "not-run-policy", "audit report must persist the same zero-outbound policy");
check(audit.findingRuns.length > 0 && audit.stats.planned > 0 && audit.stats.executed === 0, "verified audit run must retain line-level plans without fetching");
check(audit.semanticExtraction.mode === "not-run-execution-policy", "verified audit must not disguise deterministic extraction as AI");
check(officialCalls === 0 && modelCalls === 0, "all three verified workflows must make zero external calls even when both credentials are configured");
check(!JSON.stringify({ scene, prop, audit }).includes("test-shl-secret") && !JSON.stringify({ scene, prop, audit }).includes("test-openai-secret"), "execution-policy reports must not persist either credential");

let gatedCalls = 0;
const gated = await retrieveScene({
  text: "1956年，北京一名记者走出电影院。",
  executionPolicy: "live-official",
  apiKey: "test-shl-secret",
  aiApiKey: "test-openai-secret",
  fetchImpl: async () => { gatedCalls += 1; return new Response(); },
  aiFetchImpl: async () => { gatedCalls += 1; return new Response(); },
});
check(gated.executionPolicy === "live-official" && gated.providerStatus === "not-run" && gatedCalls === 0, "scope gate must still precede both live providers");

const apiServer = createServer(async (request, response) => {
  if (!await handleApiRequest(request, response)) {
    response.writeHead(404);
    response.end();
  }
});
await new Promise<void>((resolve, reject) => {
  apiServer.once("error", reject);
  apiServer.listen(0, "127.0.0.1", resolve);
});
try {
  const address = apiServer.address();
  check(typeof address === "object" && address !== null, "policy API test server must expose a local address");
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const invalid = await fetch(`${baseUrl}/api/research`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: sceneText, executionPolicy: "pretend-offline" }),
  });
  check(invalid.status === 400, "API must reject unknown execution policies instead of silently defaulting");
  const verified = await fetch(`${baseUrl}/api/research`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: sceneText, executionPolicy: "verified-local-only" }),
  });
  const verifiedReport = await verified.json() as { schemaVersion?: string; executionPolicy?: string; providerStatus?: string; stats?: { executed?: number } };
  check(verified.status === 200 && verifiedReport.schemaVersion === "1.2.0" && verifiedReport.executionPolicy === "verified-local-only" && verifiedReport.providerStatus === "not-run-policy" && verifiedReport.stats?.executed === 0, "API must echo and enforce the verified execution policy");
} finally {
  await new Promise<void>((resolve, reject) => apiServer.close((error) => error ? reject(error) : resolve()));
}

process.stdout.write(`Execution policy assertions passed: ${assertions}\n`);

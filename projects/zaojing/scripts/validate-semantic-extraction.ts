import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createResearchSession } from "../src/research.ts";
import type { SceneResearchData } from "../src/types.ts";
import { retrieveAudit } from "../server/retrieval.ts";
import { enrichSessionWithSemanticCues, extractSemanticCues } from "../server/semantic-extraction.ts";

let assertions = 0;
function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const data = JSON.parse(await readFile(path.join(projectRoot, "src", "data", "scene-1934.json"), "utf8")) as SceneResearchData;
const script = [
  "1936年，上海南京路。",
  "记者把写完的稿子卷进打字机。",
  "助手收好交通卡，准备坐地铁回去。",
].join("\n");
const baseSession = createResearchSession(script, data);
check(baseSession.audit.length === 0, "semantic fixture must start outside the deterministic audit vocabulary");

let noKeyCalls = 0;
const noKey = await extractSemanticCues(baseSession, { fetchImpl: async () => { noKeyCalls += 1; return new Response(); } });
check(noKey.mode === "rule-fallback" && noKeyCalls === 0 && noKey.cues.length === 0, "missing model credentials must disclose rule fallback without a network request");

let policyCalls = 0;
const policySkipped = await extractSemanticCues(baseSession, {
  apiKey: "test-secret",
  executionPolicy: "verified-local-only",
  fetchImpl: async () => { policyCalls += 1; return new Response(); },
});
check(policySkipped.mode === "not-run-execution-policy" && policySkipped.configured && policyCalls === 0 && policySkipped.processedLineCount === 0, "verified slice policy must skip a configured model and disclose the reason");

let scopeCalls = 0;
const outOfScope = createResearchSession("1880年，北京一名记者拿起打字机。", data);
const gated = await extractSemanticCues(outOfScope, { apiKey: "test-secret", fetchImpl: async () => { scopeCalls += 1; return new Response(); } });
check(gated.mode === "not-run-scope-gate" && scopeCalls === 0, "scope gate must run before any model request");

const acceptedCues = [
  { line: 2, evidenceSpan: "稿子卷进打字机", object: "打字机", dimension: "道具", rationale: "具体机械设备会影响动作与道具准备", queryTerms: ["打字机", "办公设备"] },
  { line: 3, evidenceSpan: "收好交通卡", object: "交通卡", dimension: "交通", rationale: "票证形式会影响交通道具设计", queryTerms: ["交通卡", "票证"] },
  { line: 3, evidenceSpan: "坐地铁回去", object: "地铁", dimension: "交通", rationale: "出行方式会影响线路与场景安排", queryTerms: ["地铁", "线路"] },
  { line: 3, evidenceSpan: "原文不存在的片段", object: "不存在", dimension: "交通", rationale: "用于验证原文回指门禁", queryTerms: [] },
];
let capturedUrl = "";
let capturedAuthorization = "";
let capturedBody = "";
const modelFetch: typeof fetch = async (input, init) => {
  capturedUrl = String(input);
  capturedAuthorization = new Headers(init?.headers).get("authorization") ?? "";
  capturedBody = String(init?.body ?? "");
  return new Response(JSON.stringify({
    id: "resp_semantic_test",
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({ cues: acceptedCues }) }] }],
  }), { status: 200, headers: { "content-type": "application/json" } });
};

const extracted = await extractSemanticCues(baseSession, { apiKey: "test-secret", model: "gpt-5.6", fetchImpl: modelFetch });
check(extracted.mode === "structured-ai" && extracted.cues.length === 3 && extracted.rejectedCueCount === 1, "strict application validation must reject cues that cannot point back to exact script text");
check(capturedUrl === "https://api.openai.com/v1/responses" && capturedAuthorization === "Bearer test-secret", "semantic extraction must use the Responses API with server-side authorization");
const request = JSON.parse(capturedBody) as { store?: boolean; text?: { format?: { type?: string; strict?: boolean } }; input?: unknown };
check(request.store === false && request.text?.format?.type === "json_schema" && request.text.format.strict === true, "model request must use non-stored strict Structured Outputs");
check(!capturedBody.includes("test-secret") && !JSON.stringify(extracted).includes("test-secret"), "model credential must never enter request JSON or persisted provenance");

let lunaUrl = "";
let lunaAuthorization = "present";
let lunaBody = "";
const luna = await extractSemanticCues(baseSession, {
  endpoint: "http://127.0.0.1:9919/v1",
  provider: "GPT Luna proxy",
  apiStyle: "chat-completions",
  model: "gpt-5.6",
  fetchImpl: async (input, init) => {
    lunaUrl = String(input);
    lunaAuthorization = new Headers(init?.headers).get("authorization") ?? "";
    lunaBody = String(init?.body ?? "");
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ cues: acceptedCues.slice(0, 1) }) } }] }), { status: 200 });
  },
});
const lunaRequest = JSON.parse(lunaBody) as { messages?: unknown[]; response_format?: { type?: string; json_schema?: { strict?: boolean } } };
check(luna.mode === "structured-ai" && luna.provider === "GPT Luna proxy" && luna.configured && luna.cues.length === 1, "Luna proxy must be a first-class structured extraction provider");
check(lunaUrl === "http://127.0.0.1:9919/v1/chat/completions" && lunaAuthorization === "", "a local Luna proxy endpoint must work without inventing a bearer credential");
check(Array.isArray(lunaRequest.messages) && lunaRequest.response_format?.type === "json_schema" && lunaRequest.response_format.json_schema?.strict === true, "Luna proxy requests must retain strict JSON-schema extraction");

let cliPrompt = "";
let cliModel = "";
const localLuna = await extractSemanticCues(baseSession, {
  provider: "GPT Luna proxy",
  apiStyle: "codex-cli",
  model: "gpt-5.6-luna",
  fetchImpl: async () => { throw new Error("codex-cli must not make an HTTP model request"); },
  codexRunner: async (prompt, schema, model) => {
    cliPrompt = prompt;
    cliModel = model;
    check(schema.type === "object", "Codex CLI must receive the same structured-output schema as HTTP transports");
    return JSON.stringify({ cues: acceptedCues.slice(0, 2) });
  },
});
check(localLuna.mode === "structured-ai" && localLuna.configured && localLuna.cues.length === 2, "logged-in local Codex must be a configured Luna transport without an API key or HTTP endpoint");
check(cliModel === "gpt-5.6-luna" && cliPrompt.includes("<script_data>") && cliPrompt.includes("L2\t记者把写完的稿子卷进打字机。"), "Codex CLI must receive the requested Luna model and line-addressable untrusted script data");

const enriched = enrichSessionWithSemanticCues(baseSession, extracted);
check(enriched.extraction.addedFindingCount === 3 && enriched.session.audit.length === 3, "validated model cues must become independently reviewable audit findings");
check(enriched.session.claims.filter((claim) => claim.id.startsWith("claim-semantic-")).every((claim) => claim.status === "verify" && claim.sourceRefs.length === 0 && claim.evidenceKind === "coverage-gap"), "model-discovered claims must remain zero-source orange gaps");
check(enriched.session.claims.filter((claim) => claim.id.startsWith("claim-semantic-")).every((claim) => Boolean(claim.query) && Boolean(claim.suggestedDatasets?.length)), "every model cue must carry an exportable query and dataset plan");

const degraded = await extractSemanticCues(baseSession, {
  apiKey: "test-secret",
  fetchImpl: async () => new Response(JSON.stringify({ error: { message: "private provider detail" } }), { status: 500 }),
});
check(degraded.mode === "ai-degraded-rule-fallback" && degraded.cues.length === 0 && !degraded.notice.includes("private provider detail"), "provider failure must degrade safely without leaking response details or fabricating cues");

const auditReport = await retrieveAudit({
  text: script,
  aiApiKey: "test-secret",
  aiModel: "gpt-5.6",
  aiFetchImpl: modelFetch,
  now: () => new Date("2026-08-25T08:00:00.000Z"),
});
check(auditReport.schemaVersion === "1.2.0" && auditReport.executionPolicy === "live-official" && auditReport.semanticExtraction.mode === "structured-ai", "script audit report must persist semantic extraction and execution-policy provenance");
check(auditReport.findingRuns.length === 3 && auditReport.findingRuns.flatMap((run) => run.queryTaskIds).length === 9, "each new semantic finding must receive its own bounded three-task official query group");
check(auditReport.queryPlan.some((task) => task.id.startsWith("scene-")), "the same audit run must also carry the broader scene-research plan");
check(auditReport.findingRuns.every((run) => run.queryTaskIds.length === 3), "semantic finding runs must remain independently traceable to their query tasks");
check(auditReport.evidencePackets.filter((packet) => packet.claimId.startsWith("claim-semantic-")).length === 3, "semantic claims must enter the same evidence-packet workflow as deterministic claims");
check(!JSON.stringify(auditReport).includes("test-secret"), "workspace-ready audit report must not persist the model credential");

const duplicateScript = "1936年，上海南京路，一名学生拿起书包。";
const duplicateBase = createResearchSession(duplicateScript, data);
const duplicateExtraction = await extractSemanticCues(duplicateBase, {
  apiKey: "test-secret",
  fetchImpl: async () => new Response(JSON.stringify({
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({
      cues: [{ line: 1, evidenceSpan: "拿起书包", object: "书包", dimension: "道具", rationale: "随身物件影响人物造型", queryTerms: ["书包"] }],
    }) }] }],
  }), { status: 200 }),
});
const duplicateEnrichment = enrichSessionWithSemanticCues(duplicateBase, duplicateExtraction);
check(duplicateEnrichment.extraction.addedFindingCount === 0 && duplicateEnrichment.extraction.duplicateCueCount === 1, "model cues already covered by deterministic extraction must be deduplicated rather than double-counted");
check(duplicateEnrichment.session.audit.length === duplicateBase.audit.length, "deduplication must preserve the deterministic finding ledger exactly");

process.stdout.write(`Semantic extraction assertions passed: ${assertions}\n`);

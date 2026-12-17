import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { retrieveAudit, retrieveProp, retrieveScene } from "../server/retrieval.ts";
import { searchPublicArchive, translatePublicArchiveQuery } from "../server/public-archive.ts";
import { buildPublicRoadSparql, parsePublicRoadMatches, summarizePublicRoadEntity } from "../server/public-road.ts";
import { normalizeOfficialImageUrl } from "../src/official-media.ts";
import type { SceneResearchData } from "../src/types.ts";

let assertions = 0;
function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const data = JSON.parse(await readFile(path.join(projectRoot, "src", "data", "scene-1934.json"), "utf8")) as SceneResearchData;
const scene = data.scene.script.join("\n");
const fixedNow = () => new Date("2026-08-24T10:00:00.000Z");

check(translatePublicArchiveQuery("1934 霞飞路 街景", 1934).includes("Avenue Joffre Shanghai 1930s"), "public fallback must translate the historical road name instead of searching the modern Chinese label blindly");
const publicArchive = await searchPublicArchive({
  query: "1934 霞飞路 街景",
  year: 1934,
  fetchImpl: async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    check(url.origin === "https://commons.wikimedia.org" && url.searchParams.get("gsrnamespace") === "6", "public fallback must stay on the Wikimedia Commons file-search API");
    return new Response(JSON.stringify({ query: { pages: {
      "1": { pageid: 1, title: "File:Avenue Joffre in the 1930s.jpg", imageinfo: [{
        thumburl: "https://upload.wikimedia.org/wikipedia/commons/a/aa/joffre.jpg",
        descriptionurl: "https://commons.wikimedia.org/wiki/File:Joffre.jpg",
        extmetadata: { ObjectName: { value: "Avenue Joffre in the 1930s" }, ImageDescription: { value: "Historical street view" }, DateTimeOriginal: { value: "1934" }, LicenseShortName: { value: "Public domain" } },
      }] },
      "2": { pageid: 2, title: "File:Unsafe.jpg", imageinfo: [{ thumburl: "https://evil.example/unsafe.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Unsafe.jpg", extmetadata: {} }] },
    } } }), { status: 200, headers: { "content-type": "application/json" } });
  },
});
check(publicArchive.providerStatus === "available" && publicArchive.candidates.length === 1, "public fallback must return safe Commons image candidates and reject untrusted image hosts");
check(publicArchive.candidates[0]?.license === "Public domain", "public fallback must preserve rights metadata for later review");

check(normalizeOfficialImageUrl("/dy/img/example.jpg") === "https://img.library.sh.cn/dy/img/example.jpg", "root-relative official image paths must resolve against the official image origin");
check(normalizeOfficialImageUrl("dy/img/example.jpg") === "https://img.library.sh.cn/dy/img/example.jpg", "bare official image paths must resolve against the official image origin");
check(normalizeOfficialImageUrl("//img.library.sh.cn/dy/img/example.jpg") === "https://img.library.sh.cn/dy/img/example.jpg", "scheme-relative official image paths must become HTTPS");
check(normalizeOfficialImageUrl("http://img.library.sh.cn/dy/img/example.jpg") === "https://img.library.sh.cn/dy/img/example.jpg", "legacy official HTTP image paths must be upgraded to HTTPS");
check(normalizeOfficialImageUrl("https://img.library.sh.cn/dy/img/example.jpg?key=secret&view=thumb") === "https://img.library.sh.cn/dy/img/example.jpg?view=thumb", "sensitive image query parameters must be removed");
check(normalizeOfficialImageUrl("https://evil.example/image.jpg") === undefined, "non-official image hosts must be rejected");
check(normalizeOfficialImageUrl("data:image/png;base64,AAAA") === undefined, "data image URLs must be rejected");
check(normalizeOfficialImageUrl("https://user@img.library.sh.cn/image.jpg") === undefined, "credential-bearing official image URLs must be rejected");
let forbiddenFetches = 0;
const forbiddenFetch: typeof fetch = async () => {
  forbiddenFetches += 1;
  throw new Error("fetch should not run");
};

const joffreUri = "https://data.library.sh.cn/entity/road/vus34wj1kewtloqv";
const taishanUri = "https://data.library.sh.cn/entity/road/kzourann5jxemeiz";
const oldJoffreUri = "https://data.library.sh.cn/entity/road/w12ujbrd8kzgl3ye";

function roadEntityFixture(uri: string, name: string, begin?: string, end?: string, historyOf: string[] = [], sameAs: string[] = []): unknown {
  return {
    "@id": uri,
    "http://xmlns.com/foaf/0.1/name": [{ "@value": name, "@language": "zh" }],
    "http://purl.org/dc/terms/temporal": [{
      ...(begin ? { "http://www.w3.org/2006/time#begin": [{ "@value": begin }] } : {}),
      ...(end ? { "http://www.w3.org/2006/time#end": [{ "@value": end }] } : {}),
    }],
    "http://purl.org/dc/terms/source": [{ "@value": "《上海地名志》" }, { "@value": "上海年华" }],
    "http://www.library.sh.cn/ontology/historyOf": historyOf.map((value) => ({ "@id": value })),
    "http://www.w3.org/2002/07/owl#sameAs": sameAs.map((value) => ({ "@id": value })),
  };
}

const publicEntities = new Map<string, unknown>([
  ["vus34wj1kewtloqv", roadEntityFixture(joffreUri, "霞飞路", undefined, "1943.10.10", [taishanUri], [oldJoffreUri])],
  ["kzourann5jxemeiz", roadEntityFixture(taishanUri, "泰山路", "1943.10.10", "1945.12.1")],
  ["w12ujbrd8kzgl3ye", roadEntityFixture(oldJoffreUri, "霞飞路", "1915", "1943")],
  ["nanjingroadfixture", roadEntityFixture("https://data.library.sh.cn/entity/road/nanjingroadfixture", "南京路")],
]);

check(buildPublicRoadSparql("霞飞路\" } UNION { ?s ?p ?o").includes("\\\""), "public road SPARQL must JSON-escape quotes instead of interpolating raw syntax");
const parsedMatches = parsePublicRoadMatches({ results: { bindings: [
  { road: { type: "uri", value: "http://data.library.sh.cn/entity/road/vus34wj1kewtloqv" }, name: { type: "literal", value: "霞飞路" } },
  { road: { type: "uri", value: "https://evil.example/entity/road/attack" }, name: { type: "literal", value: "霞飞路" } },
] } });
check(parsedMatches.length === 1 && parsedMatches[0]?.uri === joffreUri, "SPARQL rows must accept only canonical official road entity URIs");
const parsedEntity = summarizePublicRoadEntity(publicEntities.get("vus34wj1kewtloqv"), joffreUri, "霞飞路");
check(parsedEntity.end === "1943.10.10" && parsedEntity.linkedUris.length === 2, "JSON-LD parser must preserve the road end date and linked history entities");

let publicFetches = 0;
const publicRoadFetch: typeof fetch = async (input) => {
  publicFetches += 1;
  const url = new URL(input instanceof Request ? input.url : String(input));
  check(!url.searchParams.has("key"), "public Linked Data requests must never attach an API key");
  if (url.hostname === "data1.library.sh.cn" && url.pathname === "/sparql/") {
    const query = url.searchParams.get("query") ?? "";
    const isJoffre = query.includes("霞飞路");
    const isNanjing = query.includes("南京路");
    const value = isJoffre ? "http://data.library.sh.cn/entity/road/vus34wj1kewtloqv" : isNanjing ? "http://data.library.sh.cn/entity/road/nanjingroadfixture" : undefined;
    const name = isJoffre ? "霞飞路" : isNanjing ? "南京路" : undefined;
    return new Response(JSON.stringify({
      head: { vars: ["road", "name"] },
      results: { bindings: value && name ? [{ road: { type: "uri", value }, name: { type: "literal", value } }] : [] },
    }), { status: 200, headers: { "content-type": "application/sparql-results+json" } });
  }
  if (url.hostname === "data.library.sh.cn" && /^\/entity\/road\/[a-z0-9]+$/i.test(url.pathname)) {
    const id = url.pathname.split("/").at(-1) ?? "";
    const payload = publicEntities.get(id);
    return payload
      ? new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/ld+json" } })
      : new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { "content-type": "application/json" } });
  }
  throw new Error(`unexpected public road URL: ${url}`);
};

const publicCacheDirectory = await mkdtemp(path.join(os.tmpdir(), "zaojing-public-road-"));
try {
  const noKey = await retrieveScene({ text: scene, fetchImpl: publicRoadFetch, cacheDir: publicCacheDirectory, now: fixedNow });
  check(noKey.mode === "live-public-linked-data", "no-key scene with road terms must disclose live public Linked Data mode");
  check(noKey.providerStatus === "partial", "public-only run must disclose that key-protected tasks remain unexecuted");
  check(noKey.apiKeyConfigured === false, "public Linked Data report must not imply credentials exist");
  check(noKey.stats.planned >= 8, "eligible scene must produce a multi-source official query plan");
  check(noKey.stats.executed === noKey.queryPlan.filter((task) => task.access === "public-linked-data").length, "no-key scene must execute only public tasks");
  check(noKey.queryPlan.filter((task) => task.access === "competition-api-key").every((task) => !task.executed && task.state === "planned"), "key-protected tasks must remain visibly planned");
  check(noKey.candidates.some((candidate) => candidate.title === "霞飞路" && candidate.description.includes("泰山路")), "public road candidate must preserve the linked name history");
  check(noKey.candidates.every((candidate) => candidate.adjudicationState === "candidate-retrieved-not-adjudicated"), "public candidates must remain unadjudicated");
  check(noKey.queryPlan.every((task) => !Object.hasOwn(task.params, "key")), "query plan must never expose a key field");
  check(noKey.evidencePackets.length === noKey.localSession.claims.length, "every scene claim must receive an evidence packet");
  check(noKey.evidencePackets.some((packet) => packet.candidateLinks.length > 0), "public road candidates must enter claim review packets");
  check(noKey.warnings.some((warning) => warning.includes("未配置 Key")), "public-only report must disclose the protected searches that did not run");

  const explicitMvp = await retrieveScene({ text: "1936年南京路电影院门口", fetchImpl: publicRoadFetch, cacheDir: publicCacheDirectory, now: fixedNow });
  const explicitDatasets = new Set(explicitMvp.queryPlan.map((task) => task.dataset));
  check(explicitMvp.localSession.claims.filter((claim) => claim.researchDimension).length === 5, "explicit MVP scene must preserve five atomic research tasks through retrieval");
  check((["road", "geoname", "architecture", "theater", "photo", "article", "picture"] as const).every((dataset) => explicitDatasets.has(dataset)), "explicit MVP scene must plan transport, commerce, architecture, wardrobe and advertising datasets");
  check(explicitMvp.queryPlan.some((task) => task.id === "photo-wardrobe" && task.reason.includes("服装考据项")), "wardrobe dimension must receive a reasoned photo query");
  check(explicitMvp.queryPlan.some((task) => task.id === "article-commerce" && task.reason.includes("店铺考据项")), "commerce dimension must receive a reasoned article query");

  const firstPublicFetchCount = publicFetches;
  const cachedPublic = await retrieveScene({ text: scene, fetchImpl: publicRoadFetch, cacheDir: publicCacheDirectory, now: fixedNow });
  check(publicFetches === firstPublicFetchCount, "fresh public Linked Data snapshots must prevent duplicate remote requests");
  check(cachedPublic.stats.cacheHits === cachedPublic.stats.executed, "second public run must label every executed road task as a cache hit");

  const noKeyAudit = await retrieveAudit({ text: scene, fetchImpl: publicRoadFetch, cacheDir: publicCacheDirectory, now: fixedNow });
  check(noKeyAudit.mode === "live-public-linked-data" && noKeyAudit.providerStatus === "partial", "no-key script audit must execute its public road subset");
  check(noKeyAudit.findingRuns.length === noKeyAudit.localSession.audit.length, "every curated audit finding must receive a finding run");
  check(noKeyAudit.stats.planned >= noKeyAudit.findingRuns.length * 3 && noKeyAudit.stats.executed > 0, "script audit must execute public road searches while retaining protected plans");
  check(noKeyAudit.findingRuns.every((run) => run.queryTaskIds.every((taskId) => /^audit-\d+-/.test(taskId))), "script audit finding tasks must preserve their finding grouping");
  check(noKeyAudit.queryPlan.some((task) => task.id.startsWith("scene-")), "one script run must also include the broader official scene research plan");

  const noKeyRoadProp = await retrieveProp({
    query: "霞飞路作为当时路名",
    context: { year: 1944, location: "上海", identity: "记者" },
    fetchImpl: publicRoadFetch,
    cacheDir: publicCacheDirectory,
    now: fixedNow,
  });
  check(noKeyRoadProp.mode === "live-public-linked-data" && noKeyRoadProp.stats.executed === 1, "road-name Prop Check must run public Linked Data without a key");
  check(noKeyRoadProp.candidates.some((candidate) => candidate.date?.includes("1943.10.10")), "road-name candidate must expose the official temporal boundary");
  check(noKeyRoadProp.localVerdict.status === "anachronism", "retrieval candidate must not overwrite the separately sourced 1944 local verdict");
} finally {
  await rm(publicCacheDirectory, { recursive: true, force: true });
}

const publicFailureDirectory = await mkdtemp(path.join(os.tmpdir(), "zaojing-public-road-failure-"));
try {
  const publicFailure = await retrieveProp({
    query: "霞飞路电车站",
    context: { year: 1934, location: "上海", identity: "女学生" },
    fetchImpl: async () => { throw new TypeError("socket reset detail must not leak"); },
    cacheDir: publicFailureDirectory,
    now: fixedNow,
  });
  check(publicFailure.mode === "live-provider-degraded" && publicFailure.providerStatus === "error", "public Linked Data network failure must enter explicit degraded mode");
  check(publicFailure.stats.executed === 1 && publicFailure.stats.failed === 1 && publicFailure.candidates.length === 0, "failed public road request must not manufacture candidates");
  check(publicFailure.warnings.some((warning) => warning.includes("网络连接失败")) && !JSON.stringify(publicFailure).includes("socket reset detail"), "network failures must use safe user-facing wording without leaking transport details");
} finally {
  await rm(publicFailureDirectory, { recursive: true, force: true });
}

const noKeyProp = await retrieveProp({
  query: "搪瓷保温杯",
  context: { year: 1936, location: "上海", identity: "女学生" },
  fetchImpl: forbiddenFetch,
  now: fixedNow,
});
check(noKeyProp.mode === "local-snapshot" && noKeyProp.providerStatus === "not-configured", "no-key prop check must use explicit local mode");
check(noKeyProp.stats.planned === 3 && noKeyProp.stats.executed === 0, "generic prop must plan article, picture and photo without executing them");
check(noKeyProp.localVerdict.status === "verify", "unknown prop must remain orange before official retrieval");
check(noKeyProp.evidencePackets[0]?.reviewState === "retrieval-needed", "unknown no-key prop must remain in retrieval-needed state");
check(forbiddenFetches === 0, "no-key prop check must never call fetch");

const productionAuditScript = [
  "1936年冬天，上海南京路。",
  "一名记者走进电影院。",
  "她从手提包里掏出一部宝丽来折叠相机。",
  "桌上摆着可口可乐铁皮托盘。",
  "她安静地等待朋友。",
].join("\n");
const noKeyProductionAudit = await retrieveAudit({
  text: productionAuditScript,
  fetchImpl: publicRoadFetch,
  now: fixedNow,
});
check(noKeyProductionAudit.mode === "live-public-linked-data" && noKeyProductionAudit.providerStatus === "partial", "no-key action-object audit must run its public scene-research subset");
check(noKeyProductionAudit.stats.executed > 0 && noKeyProductionAudit.queryPlan.filter((task) => task.access === "competition-api-key").every((task) => !task.executed), "no-key action-object audit must execute only public official searches");
for (const token of ["电影院", "宝丽来折叠相机", "可口可乐铁皮托盘"]) {
  const run = noKeyProductionAudit.findingRuns.find((item) => item.token === token);
  const tasks = noKeyProductionAudit.queryPlan.filter((task) => run?.queryTaskIds.includes(task.id));
  check(Boolean(run), `action-object audit must preserve a finding run for ${token}`);
  check(tasks.every((task) => task.params.freetext === token), `official query plan must preserve the full object phrase ${token}`);
  check(tasks.some((task) => task.dataset === "article") && tasks.some((task) => task.dataset === "picture"), `${token} must plan text and visual retrieval`);
  if (token === "电影院") {
    check(tasks.some((task) => task.dataset === "architecture") && tasks.some((task) => task.dataset === "theater"), "cinema action object must plan architecture and theater entity checks");
  } else {
    check(tasks.some((task) => task.dataset === "photo"), `${token} must plan a dated photo search`);
  }
}
check(noKeyProductionAudit.stats.planned >= noKeyProductionAudit.findingRuns.length * 3, "every action-object finding must receive a multi-source official query group");

const outsideScope = await retrieveScene({
  text: "1956年，北京一名记者走出电影院。",
  apiKey: "unused-key",
  fetchImpl: forbiddenFetch,
  now: fixedNow,
});
check(outsideScope.providerStatus === "not-run", "outside-scope input must report provider not run");
check(outsideScope.stats.planned === 0 && outsideScope.stats.executed === 0, "outside-scope input must stop before query planning");
check(forbiddenFetches === 0, "scope gate must prevent network access even when a key exists");

const outsideProp = await retrieveProp({
  query: "尼龙丝袜",
  context: { year: 1956, location: "上海", identity: "记者" },
  apiKey: "unused-key",
  fetchImpl: forbiddenFetch,
  now: fixedNow,
});
check(outsideProp.providerStatus === "not-run" && outsideProp.stats.planned === 0, "outside-scope prop must stop before query planning");
check(outsideProp.localVerdict.sourceRefs.length === 0, "outside-scope prop must not reuse local evidence sources");
check(forbiddenFetches === 0, "outside-scope prop must never call fetch even when a key exists");

const outsideAudit = await retrieveAudit({
  text: "1956年，北京一名记者拿出手机。",
  apiKey: "unused-key",
  fetchImpl: forbiddenFetch,
  now: fixedNow,
});
check(outsideAudit.providerStatus === "not-run" && outsideAudit.stats.planned === 0, "outside-scope script audit must stop before query planning");
check(outsideAudit.findingRuns.length === 0, "outside-scope script audit must not manufacture finding retrieval runs");
check(forbiddenFetches === 0, "outside-scope script audit must never call fetch even when a key exists");

const cacheDirectory = await mkdtemp(path.join(os.tmpdir(), "zaojing-retrieval-"));
const fakeKey = "TOP-SECRET-COMPETITION-KEY";
let liveFetches = 0;
const mockFetch: typeof fetch = async (input, init) => {
  liveFetches += 1;
  const url = new URL(input instanceof Request ? input.url : String(input));
  if ((url.hostname === "data1.library.sh.cn" && url.pathname === "/sparql/") || url.hostname === "data.library.sh.cn") {
    return publicRoadFetch(input, init);
  }
  check(url.origin === "https://data1.library.sh.cn", "adapter must only call the verified official origin");
  check(url.searchParams.get("key") === fakeKey, "server adapter must attach the key to the outgoing official request");
  const term = url.searchParams.get("freetext") ?? url.searchParams.get("eventFreeText") ?? "上海";
  const slug = `${url.pathname}-${term}`.replace(/[^a-zA-Z0-9\u3400-\u9fff]+/g, "-");
  const imagePath = url.pathname.includes("/photo/")
    ? `/dy/img/${slug}.jpg?key=${encodeURIComponent(fakeKey)}&view=thumb`
    : url.pathname.includes("/picture/")
      ? `//img.library.sh.cn/mg/img/${slug}.jpg`
      : "https://untrusted.example/should-not-render.jpg";
  return new Response(JSON.stringify({
    result: "0",
    data: [{
      name: `${term} 1934年资料`,
      title: `${term}同期记录`,
      description: `1934年上海${term}的结构化记录`,
      date: "1934",
      uri: `https://data.library.sh.cn/entity/${encodeURIComponent(slug)}`,
      imagePath,
    }],
  }), { status: 200, headers: { "content-type": "application/json" } });
};

try {
  const live = await retrieveScene({
    text: scene,
    apiKey: fakeKey,
    fetchImpl: mockFetch,
    cacheDir: cacheDirectory,
    now: fixedNow,
  });
  check(live.mode === "live-official-api", "successful provider run must be labeled live official API");
  check(live.providerStatus === "available", "successful provider run must report available");
  check(live.stats.executed === live.stats.planned, "live run must execute every planned request");
  check(live.stats.candidates > 0, "live provider rows must normalize into candidates");
  check(live.candidates.every((candidate) => candidate.adjudicationState === "candidate-retrieved-not-adjudicated"), "retrieval rows must remain unadjudicated candidates");
  check(live.candidates.every((candidate) => candidate.score.total >= candidate.score.temporal), "candidate total score must include its temporal component");
  check(live.candidates[0]?.date === "1934", "exact-year candidate should survive normalization and ranking");
  check(live.candidates.some((candidate) => candidate.imageUrl?.startsWith("https://img.library.sh.cn/")), "official image fields must normalize into safe visual candidates");
  check(live.candidates.every((candidate) => candidate.imageUrl === undefined || candidate.imageUrl.startsWith("https://img.library.sh.cn/")), "untrusted image hosts must not enter candidate reports");
  check(live.candidates.every((candidate) => !candidate.imageUrl?.includes("key=")), "candidate image URLs must strip sensitive query parameters");
  check(!JSON.stringify(live).includes(fakeKey), "serialized report must never contain the API key");
  check(live.evidencePackets.some((packet) => packet.candidateLinks.length > 0), "live scene candidates must be linked into at least one claim evidence packet");
  check(live.evidencePackets.every((packet) => packet.adjudicatedStatus === live.localSession.claims.find((claim) => claim.id === packet.claimId)?.status), "candidate linking must not change adjudicated claim states");
  const snapshotFiles = await readdir(cacheDirectory);
  check(snapshotFiles.length === live.stats.planned, "each successful official query must create one reproducible snapshot");
  for (const snapshotFile of snapshotFiles) {
    const snapshot = await readFile(path.join(cacheDirectory, snapshotFile), "utf8");
    check(!snapshot.includes(fakeKey), "server snapshots must never persist the API key");
    check(!Object.hasOwn(JSON.parse(snapshot) as object, "key"), "snapshot envelope must not have a key property");
  }

  const firstFetchCount = liveFetches;
  const cached = await retrieveScene({
    text: scene,
    apiKey: fakeKey,
    fetchImpl: mockFetch,
    cacheDir: cacheDirectory,
    now: fixedNow,
  });
  check(liveFetches === firstFetchCount, "fresh snapshots must prevent duplicate provider requests");
  check(cached.stats.cacheHits === cached.stats.planned, "second identical run must identify every response as a cache hit");
  check(!JSON.stringify(cached).includes(fakeKey), "cached report must not leak the API key");

  const propCacheDirectory = await mkdtemp(path.join(os.tmpdir(), "zaojing-prop-"));
  try {
    const liveProp = await retrieveProp({
      query: "搪瓷保温杯",
      context: { year: 1936, location: "上海", identity: "女学生" },
      apiKey: fakeKey,
      fetchImpl: mockFetch,
      cacheDir: propCacheDirectory,
      now: fixedNow,
    });
    check(liveProp.mode === "live-official-api", "prop check must use the live official adapter when a key is configured");
    check(liveProp.stats.executed === 3 && liveProp.stats.candidates > 0, "generic prop check must execute and normalize three official searches");
    check(liveProp.localVerdict.status === "verify", "retrieved candidates must not auto-upgrade an unknown prop to green");
    check(liveProp.evidencePackets[0]?.reviewState === "candidate-review-required", "matching prop candidates must enter explicit review state");
    check((liveProp.evidencePackets[0]?.candidateLinks.length ?? 0) > 0, "prop evidence packet must link matching candidates");
    check(!JSON.stringify(liveProp).includes(fakeKey), "prop report must never expose the API key");
  } finally {
    await rm(propCacheDirectory, { recursive: true, force: true });
  }

  const auditCacheDirectory = await mkdtemp(path.join(os.tmpdir(), "zaojing-audit-"));
  try {
    const liveAudit = await retrieveAudit({
      text: scene,
      apiKey: fakeKey,
      fetchImpl: mockFetch,
      cacheDir: auditCacheDirectory,
      now: fixedNow,
    });
    check(liveAudit.mode === "live-official-api", "script audit must use the live official adapter when a key is configured");
    check(liveAudit.stats.executed === liveAudit.stats.planned && liveAudit.stats.candidates > 0, "script audit must execute and normalize every planned official search");
    check(liveAudit.findingRuns.length === liveAudit.localSession.audit.length, "live audit must preserve per-finding query groups");
    check(liveAudit.evidencePackets.some((packet) => packet.candidateLinks.length > 0), "live audit candidates must link into claim evidence packets");
    check(liveAudit.evidencePackets.every((packet) => packet.adjudicatedStatus === liveAudit.localSession.claims.find((claim) => claim.id === packet.claimId)?.status), "script audit candidate linking must not alter adjudicated states");
    check(!JSON.stringify(liveAudit).includes(fakeKey), "script audit report must never expose the API key");
  } finally {
    await rm(auditCacheDirectory, { recursive: true, force: true });
  }

  const unauthorizedDirectory = await mkdtemp(path.join(os.tmpdir(), "zaojing-unauthorized-"));
  try {
    const unauthorizedFetch: typeof fetch = async () => new Response(JSON.stringify({ result: "2", data: "Key错误" }), { status: 200 });
    const unauthorized = await retrieveScene({
      text: scene,
      apiKey: fakeKey,
      fetchImpl: unauthorizedFetch,
      cacheDir: unauthorizedDirectory,
      now: fixedNow,
    });
    check(unauthorized.mode === "live-provider-degraded", "credential rejection must degrade live mode");
    check(unauthorized.providerStatus === "unauthorized", "result code 2 must map to unauthorized");
    check(unauthorized.candidates.length === 0, "unauthorized responses must yield zero candidates");
    check(!JSON.stringify(unauthorized).includes(fakeKey), "unauthorized report must not leak the rejected key");
  } finally {
    await rm(unauthorizedDirectory, { recursive: true, force: true });
  }
} finally {
  await rm(cacheDirectory, { recursive: true, force: true });
}

process.stdout.write(`Retrieval adapter assertions passed: ${assertions}\n`);

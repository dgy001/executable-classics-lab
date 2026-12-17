import { promises as fs } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const hubBase = new URL(process.argv[2] || "http://127.0.0.1:8799/");
const fixture = JSON.parse(await fs.readFile(join(projectRoot, "public", "generated", "mtdlsiys-f1743ebe", "save.json"), "utf8"));
const officialData = fixture.schema.officialData || {};
const officialReference = {
  connected: officialData.status === "returned",
  resultCount: Array.isArray(officialData.records) ? officialData.records.length : 0,
  dataset: officialData.dataset,
  query: officialData.query,
  records: officialData.records || [],
  queries: officialData.queries || [],
  checkedAt: officialData.checkedAt,
  retrievalMode: officialData.retrievalMode,
  sourceBoundary: officialData.sourceBoundary,
};

const startResponse = await fetch(new URL("api/book2world/generate", hubBase), {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    text: fixture.resolution.canonicalText,
    sourceResolution: fixture.resolution,
    officialReference,
  }),
});
const started = await startResponse.json();
if (!startResponse.ok || !started.jobId) throw new Error(`任务启动失败：${startResponse.status} ${JSON.stringify(started)}`);

let job;
for (let attempt = 0; attempt < 20; attempt += 1) {
  const response = await fetch(new URL(`api/book2world/jobs/${encodeURIComponent(started.jobId)}`, hubBase), { cache: "no-store" });
  job = await response.json();
  if (!response.ok) throw new Error(`任务读取失败：${response.status} ${JSON.stringify(job)}`);
  if (job.status === "complete" || job.status === "failed") break;
  await new Promise((resolveWait) => setTimeout(resolveWait, 500));
}
if (job?.status !== "complete") throw new Error(`任务没有完成：${JSON.stringify(job)}`);

const steps = Array.isArray(job.schema?.steps) ? job.schema.steps : [];
if (steps.length < 4) throw new Error("游戏步骤不足");
if (steps.some((step) => /^第\d+步$/.test(step.short || "") || step.station === "故事地点")) throw new Error("仍然命中了占位游戏蓝图");

const assetValues = [
  job.assets?.world,
  job.assets?.worker,
  job.assets?.workerSheet,
  ...Object.values(job.assets?.materials || {}),
  ...Object.values(job.assets?.animations || {}).flat(),
].filter(Boolean);
const assetUrls = [...new Set(assetValues.map((value) => new URL(value, hubBase).href))];
const assetChecks = await Promise.all(assetUrls.map(async (url) => {
  const response = await fetch(url, { method: "HEAD", cache: "no-store" });
  return { url, ok: response.ok, type: response.headers.get("content-type") || "" };
}));
const failedAssets = assetChecks.filter((item) => !item.ok || !item.type.startsWith("image/"));
if (failedAssets.length) throw new Error(`有 ${failedAssets.length} 项素材无法读取：${JSON.stringify(failedAssets.slice(0, 3))}`);

const compilerBase = hubBase.pathname.includes("dianjing-live") ? "compiler/play.html" : "compiler/play";
const playerUrl = new URL(`${compilerBase}?run=${encodeURIComponent(started.jobId)}`, hubBase);
const playerResponse = await fetch(playerUrl, { cache: "no-store" });
const playerHtml = await playerResponse.text();
if (!playerResponse.ok || !/<script[^>]+src=/.test(playerHtml)) throw new Error(`播放器入口失败：${playerResponse.status}`);
const scriptSources = [...playerHtml.matchAll(/<script[^>]+src=["']([^"']+)["']/g)].map((match) => new URL(match[1], playerUrl).href);
for (const scriptUrl of scriptSources) {
  const response = await fetch(scriptUrl, { method: "HEAD", cache: "no-store" });
  if (!response.ok || !/javascript/.test(response.headers.get("content-type") || "")) throw new Error(`播放器脚本失效：${scriptUrl}`);
}

const missingResponse = await fetch(new URL("api/book2world/jobs/definitely-missing-run", hubBase), { cache: "no-store" });
if (missingResponse.status !== 404) throw new Error(`不存在的任务不应返回 ${missingResponse.status}`);

console.log(JSON.stringify({
  ok: true,
  base: hubBase.href,
  jobId: started.jobId,
  cached: Boolean(started.cached),
  steps: steps.map((step) => `${step.short}@${step.station}`),
  assets: assetUrls.length,
  player: playerUrl.href,
}, null, 2));

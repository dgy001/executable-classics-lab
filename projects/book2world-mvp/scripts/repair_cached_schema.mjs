import { promises as fs } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const runId = process.argv[2];
const endpoint = process.argv[3] || "http://127.0.0.1:14173/dianjing-live/compiler/api/compile";

if (!runId || !/^[a-zA-Z0-9_-]+$/.test(runId)) {
  throw new Error("用法：node scripts/repair_cached_schema.mjs <runId> [compileEndpoint]");
}

const runDir = join(projectRoot, "public", "generated", runId);
const savePath = join(runDir, "save.json");
const manifestPath = join(runDir, "manifest.json");
const latestPath = join(projectRoot, "public", "generated", "latest.json");
const sourceRunDir = join(projectRoot, "output", "runs", runId);
const saved = JSON.parse(await fs.readFile(savePath, "utf8"));

const response = await fetch(endpoint, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ text: saved.source || saved.input }),
});
if (!response.ok) throw new Error(`重新编译失败：${response.status} ${await response.text()}`);

const compiled = await response.json();
const { resolution, ...schema } = compiled;
if (!resolution || !Array.isArray(schema.steps) || schema.steps.length < 4) {
  throw new Error("重新编译没有返回完整故事蓝图");
}

const repairedSave = {
  ...saved,
  source: resolution.canonicalText,
  resolution,
  schema,
};
await fs.writeFile(savePath, JSON.stringify(repairedSave, null, 2), "utf8");
await fs.writeFile(join(sourceRunDir, "schema.json"), JSON.stringify(schema, null, 2), "utf8").catch((error) => {
  if (error?.code !== "ENOENT") throw error;
});
await fs.writeFile(join(sourceRunDir, "resolution.json"), JSON.stringify(resolution, null, 2), "utf8").catch((error) => {
  if (error?.code !== "ENOENT") throw error;
});

try {
  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  await fs.writeFile(manifestPath, JSON.stringify({
    ...manifest,
    source: resolution.canonicalText,
    resolution,
    schema,
  }, null, 2), "utf8");
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

try {
  const latest = JSON.parse(await fs.readFile(latestPath, "utf8"));
  if (latest.runId === runId) await fs.writeFile(latestPath, JSON.stringify(repairedSave, null, 2), "utf8");
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

console.log(`${runId} 已重新编译为 ${schema.title}：${schema.steps.map((step) => `${step.short}@${step.station}`).join(" → ")}`);

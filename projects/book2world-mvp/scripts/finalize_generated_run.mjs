import { promises as fs } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const runId = String(process.argv[2] || "").trim();
if (!runId || !/^[a-z0-9-]+$/i.test(runId)) throw new Error("请提供安全的 runId");

const runDir = join(projectRoot, "output", "runs", runId);
const servedDir = join(projectRoot, "public", "generated", runId);
const [schema, resolution, preparedManifest] = await Promise.all([
  fs.readFile(join(runDir, "schema.json"), "utf8").then(JSON.parse),
  fs.readFile(join(runDir, "resolution.json"), "utf8").then(JSON.parse),
  fs.readFile(join(servedDir, "manifest.json"), "utf8").then(JSON.parse),
]);

const prefix = `/generated/${runId}`;
const assets = {
  runId,
  world: `${prefix}/${preparedManifest.world}`,
  worker: `${prefix}/${preparedManifest.worker}`,
  workerSheet: `${prefix}/${preparedManifest.workerSheet || "worker-sheet.png"}`,
  materials: Object.fromEntries(Object.entries(preparedManifest.materials || {}).map(([key, file]) => [key, `${prefix}/materials/${file}`])),
  animations: Object.fromEntries(Object.entries(preparedManifest.animations || {}).map(([key, frames]) => [key, frames.map((file) => `${prefix}/animations/${key}/${file}`)])),
  manifest: `${prefix}/manifest.json`,
};

const localAssetPath = (value) => join(servedDir, String(value).split(`/generated/${runId}/`)[1] || "");
const assetFiles = [assets.world, assets.worker, assets.workerSheet, ...Object.values(assets.materials), ...Object.values(assets.animations).flat()];
for (const value of assetFiles) {
  const stat = await fs.stat(localAssetPath(value));
  if (!stat.isFile() || stat.size <= 256) throw new Error(`装配资源不完整：${value}`);
}

const createdAt = new Date().toISOString();
const sheetOutputs = ["world-base.png", "worker-sheet.png", "materials-sheet.png", ...schema.steps.map((_step, index) => `step-${index + 1}-sheet.png`)];
const artifactKind = (file) => file === "world-base.png" ? "world" : file === "worker-sheet.png" ? "character" : file === "materials-sheet.png" ? "objects" : "action";
const artifactLabel = (file, index) => file === "world-base.png" ? "世界背景" : file === "worker-sheet.png" ? "四向人物" : file === "materials-sheet.png" ? "故事物件" : `动作片段 ${String(Math.max(1, index - 2)).padStart(2, "0")}`;
const artifacts = sheetOutputs.map((file, index) => ({
  id: `${runId}:${file}`,
  kind: artifactKind(file),
  label: artifactLabel(file, index),
  fileName: file,
  previewUrl: `${prefix}/${file}`,
  createdAt,
  generated: true,
}));

const record = {
  ...preparedManifest,
  schema,
  input: resolution.canonicalText,
  source: resolution.canonicalText,
  resolution,
  model: "gpt-image-2",
  createdAt,
  promptManifest: join("output", "runs", runId, "prompts.jsonl"),
};
const save = {
  runId,
  input: resolution.canonicalText,
  source: resolution.canonicalText,
  createdAt,
  resolution,
  schema,
  assets,
  artifacts,
};

const writeJsonAtomic = async (path, value) => {
  const temporary = `${path}.${process.pid}.tmp`;
  await fs.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await fs.rename(temporary, path);
};

await writeJsonAtomic(join(servedDir, "manifest.json"), record);
await writeJsonAtomic(join(servedDir, "save.json"), save);
if (process.argv.includes("--set-latest")) {
  await writeJsonAtomic(join(projectRoot, "public", "generated", "latest.json"), save);
}
console.log(JSON.stringify({ ok: true, runId, title: schema.title, steps: schema.steps.length, assets: assetFiles.length, artifacts: artifacts.length, setLatest: process.argv.includes("--set-latest") }));

import { createHash } from "node:crypto";
import { access, copyFile, mkdir, readFile, readdir, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const workflowDirectory = dirname(fileURLToPath(import.meta.url));
const manifestPath = join(workflowDirectory, "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const canonicalSource = resolve(workflowDirectory, manifest.canonicalSource);

function fail(message) {
  throw new Error(`[守株待兔 1:1 母版] ${message}`);
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

async function verifyFile(root, contract) {
  const absolutePath = join(root, contract.path);
  const buffer = await readFile(absolutePath);
  if (buffer.byteLength !== contract.bytes) {
    fail(`${contract.path} 大小改变：应为 ${contract.bytes}，实际为 ${buffer.byteLength}`);
  }
  const actualHash = sha256(buffer);
  if (actualHash !== contract.sha256) {
    fail(`${contract.path} 内容改变：SHA-256 不匹配`);
  }
}

async function verifyStructure(root) {
  const index = await readFile(join(root, "index.html"), "utf8");
  const styles = await readFile(join(root, "styles.css"), "utf8");
  const script = await readFile(join(root, "script.js"), "utf8");
  const assertions = manifest.structuralAssertions;

  for (const token of assertions.htmlIncludes) {
    if (!index.includes(token)) fail(`index.html 缺少结构合同：${token}`);
  }
  for (const token of assertions.cssIncludes) {
    if (!styles.includes(token)) fail(`styles.css 缺少骨架/舞台合同：${token}`);
  }
  for (const token of assertions.scriptIncludes) {
    if (!script.includes(token)) fail(`script.js 缺少逐幕动作合同：${token}`);
  }
  const runtimeText = `${index}\n${styles}\n${script}`;
  for (const token of assertions.forbiddenRuntimeText) {
    if (runtimeText.includes(token)) fail(`运行时混入已禁用的通用/废稿内容：${token}`);
  }

  const durations = [...script.matchAll(/duration:(\d+)/g)].map((match) => Number(match[1]));
  const expectedDurations = manifest.story.scenes.map((scene) => scene.durationMs);
  if (JSON.stringify(durations.slice(0, expectedDurations.length)) !== JSON.stringify(expectedDurations)) {
    fail(`六幕时长合同改变：${durations.join(", ")}`);
  }
  if (expectedDurations.reduce((sum, value) => sum + value, 0) !== manifest.story.totalDurationMs) {
    fail("manifest 内部总时长不一致");
  }
}

async function verifyRoot(root) {
  for (const contract of [...manifest.runtimeFiles, ...manifest.productionContractFiles]) {
    await verifyFile(root, contract);
  }
  await verifyStructure(root);
}

async function ensureEmptyOutput(outputDirectory) {
  if (!isAbsolute(outputDirectory)) fail("--output 必须使用绝对路径");
  if (resolve(outputDirectory) === canonicalSource) fail("不能把母版本身作为输出目录");
  try {
    await access(outputDirectory);
    const info = await stat(outputDirectory);
    if (!info.isDirectory()) fail("输出目标已经存在且不是目录");
    const entries = await readdir(outputDirectory);
    if (entries.length > 0) fail("输出目录不是空目录；为防止覆盖，已停止");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    await mkdir(outputDirectory, { recursive: true });
  }
}

async function copyContractFiles(outputDirectory) {
  const contracts = [...manifest.runtimeFiles, ...manifest.productionContractFiles];
  for (const contract of contracts) {
    const destination = join(outputDirectory, contract.path);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(join(canonicalSource, contract.path), destination);
  }
}

const args = process.argv.slice(2);
const verifyOnly = args.includes("--verify-only");
const outputIndex = args.indexOf("--output");

await verifyRoot(canonicalSource);

if (verifyOnly) {
  console.log("守株待兔 1:1 母版验证通过：15 个最终/生产合同文件、6 幕、48 秒、精确骨架与手写动作均未改变。");
  process.exit(0);
}

if (outputIndex < 0 || !args[outputIndex + 1]) {
  fail("请提供 --output /absolute/path，或使用 --verify-only");
}

const outputDirectory = resolve(args[outputIndex + 1]);
await ensureEmptyOutput(outputDirectory);
await copyContractFiles(outputDirectory);
await verifyRoot(outputDirectory);

console.log(`守株待兔 1:1 副本已构建：${outputDirectory}`);
console.log("结果只含最终运行文件与两套生产骨架；现有工作流未被导入、修改或覆盖。");

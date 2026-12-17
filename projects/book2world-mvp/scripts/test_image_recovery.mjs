import { promises as fs } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { isGeneratedImageReady, missingImageJobs, recoverMissingImageJobs } from "../lib/image-recovery.mjs";

const temporary = await fs.mkdtemp(join(tmpdir(), "book2world-recovery-"));
const imageJobs = ["world.png", "worker.png", "action.png"].map((out) => ({ out, label: out }));
const validPng = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(12_000)]);
const calls = new Map();
const progress = [];

try {
  await fs.writeFile(join(temporary, "world.png"), validPng);
  const result = await recoverMissingImageJobs({
    imageJobs,
    rawDir: temporary,
    attempts: 2,
    delayBetweenPassesMs: 1,
    onProgress: ({ imageJob, pass }) => progress.push(`${imageJob.out}:${pass}`),
    generateOne: async (imageJob) => {
      const count = (calls.get(imageJob.out) || 0) + 1;
      calls.set(imageJob.out, count);
      if (imageJob.out === "action.png" && count === 1) throw new Error("模拟一次瞬时失败");
      await fs.writeFile(join(temporary, imageJob.out), validPng);
    },
  });
  const missing = await missingImageJobs(imageJobs, temporary);
  if (missing.length || !(await isGeneratedImageReady(join(temporary, "action.png")))) throw new Error("自动恢复后仍有文件缺失");
  if (calls.get("worker.png") !== 1 || calls.get("action.png") !== 2) throw new Error("重试次数不符合预期");
  console.log(JSON.stringify({ ok: true, recovered: result.recovered, calls: Object.fromEntries(calls), progress }));
} finally {
  await fs.rm(temporary, { recursive: true, force: true });
}

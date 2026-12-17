import { promises as fs } from "node:fs";
import { join } from "node:path";

const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export async function isGeneratedImageReady(path) {
  try {
    const stat = await fs.stat(path);
    if (!stat.isFile() || stat.size < 10_000) return false;
    const handle = await fs.open(path, "r");
    try {
      const signature = Buffer.alloc(pngSignature.length);
      await handle.read(signature, 0, signature.length, 0);
      return signature.equals(pngSignature);
    } finally {
      await handle.close();
    }
  } catch {
    return false;
  }
}

export async function missingImageJobs(imageJobs, rawDir) {
  const checks = await Promise.all(imageJobs.map(async (imageJob, index) => ({
    imageJob,
    index,
    ready: await isGeneratedImageReady(join(rawDir, imageJob.out)),
  })));
  return checks.filter((item) => !item.ready);
}

export async function recoverMissingImageJobs({
  imageJobs,
  rawDir,
  attempts = 2,
  generateOne,
  publishOne = async () => undefined,
  onProgress = () => undefined,
  delayBetweenPassesMs = 1200,
}) {
  const maximumAttempts = Math.min(3, Math.max(1, Number(attempts) || 2));
  const recovered = new Set();
  const failures = new Map();

  for (let pass = 1; pass <= maximumAttempts; pass += 1) {
    const missing = await missingImageJobs(imageJobs, rawDir);
    if (!missing.length) return { recovered: [...recovered], attemptsUsed: pass - 1 };

    for (const item of missing) {
      await onProgress({ ...item, pass, maximumAttempts, remaining: missing.length });
      try {
        await generateOne(item.imageJob, item.index, pass);
        if (await isGeneratedImageReady(join(rawDir, item.imageJob.out))) {
          recovered.add(item.imageJob.out);
          failures.delete(item.imageJob.out);
          await publishOne(item.imageJob, item.index, pass);
        } else {
          failures.set(item.imageJob.out, "接口返回后没有得到有效 PNG 文件");
        }
      } catch (error) {
        failures.set(item.imageJob.out, String(error?.message || error).split("\n")[0]);
      }
    }

    if (pass < maximumAttempts && (await missingImageJobs(imageJobs, rawDir)).length) {
      await new Promise((resolveWait) => setTimeout(resolveWait, delayBetweenPassesMs * pass));
    }
  }

  const remaining = await missingImageJobs(imageJobs, rawDir);
  if (remaining.length) {
    const details = remaining.map(({ imageJob }) => `${imageJob.out}（${failures.get(imageJob.out) || "未知错误"}）`).join("、");
    throw new Error(`自动补生成 ${maximumAttempts} 轮后仍有素材缺失：${details}`);
  }
  return { recovered: [...recovered], attemptsUsed: maximumAttempts };
}

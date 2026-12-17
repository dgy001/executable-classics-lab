import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const PROJECT_ROOT = fileURLToPath(new URL("../", import.meta.url));
const CODEX_IMAGE_TIMEOUT = 6 * 60 * 1000;

function apiError(status, message, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function getGeminiKeys(env = {}) {
  return [env.GEMINI_API_KEY, env.GEMINI_API_KEY_BACKUP, process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_BACKUP]
    .filter(Boolean)
    .filter((key, index, list) => list.indexOf(key) === index);
}

function cleanImage(image) {
  const mimeType = String(image?.mimeType || "").toLowerCase();
  const data = String(image?.data || "").replace(/^data:[^;]+;base64,/, "");
  if (!ALLOWED_MIME.has(mimeType)) throw apiError(400, "这张照片暂不支持生成古风形象。", "UNSUPPORTED_IMAGE");
  if (!data || !/^[a-zA-Z0-9+/=\r\n]+$/.test(data)) throw apiError(400, "照片数据无效。", "INVALID_IMAGE");
  if (data.length > 11 * 1024 * 1024) throw apiError(413, "照片过大，请重新选择。", "IMAGE_TOO_LARGE");
  return { mimeType, data };
}

function buildPrompt(body) {
  const match = body?.match || {};
  const card = body?.card || {};
  const summary = String(body?.summary || "一只家猫").slice(0, 300);
  const commonName = String(card.commonName || card.name || "家猫").slice(0, 20);
  const colorIdentity = commonName === "橘猫" ? "橘黄色主毛与原有虎斑纹路" : "原有主毛色分区与斑纹";
  if (body?.mode === "game-sprite-sheet") {
    return `Use case: identity-preserve
Asset type: 2D side-scrolling game character sprite sheet
Input image: the ancient-style portrait of the player's real ${commonName}; use it as the character identity anchor.
Primary request: create one square 2x2 sprite sheet containing exactly four full-body side-view poses of this same cat, all facing right.
Panel order: top-left walk pose A is an absurdly cautious high-step sneak, shoulders leaning forward, one front paw lifted comically high, face far too serious; top-right walk pose B is a ridiculous butt-powered stride, rear legs pushing hard, belly and cheeks lagging slightly, tail counterbalancing the motion. Bottom-left attack wind-up is an outrageously overprepared crouch, hips raised, one forepaw wound far behind like a spring and eyes locked on the target; bottom-right attack follow-through is one enormous circular cat slap, body stretched too far forward, hind paws almost leaving the ground, tail flung backward, with a split-second surprised face as if the cat nearly toppled itself.
Character consistency: every quadrant must show the exact same ${commonName}; preserve ${colorIdentity}, face shape, eye color, ear shape, tail shape, and recognizable markings from the input. Keep identical body scale, camera, baseline, line weight, lighting, and ancient painted-game style in all four poses.
Composition: one cat centered in each equal quadrant with generous padding; full body, paws, ears, and tail entirely visible; clean readable silhouettes for a small game sprite.
Scene/backdrop: perfectly flat solid #ff00ff chroma-key background in all four quadrants, with no shadows, gradients, texture, floor, scenery, reflections, or lighting variation. Do not use #ff00ff anywhere on the cat.
Style: refined Chinese gongbi animal painting adapted into a crisp 2D game sprite; mineral pigments and fine fur detail. The comedy is absurd physical acting: a dignified ancient beast trapped in slapstick, funny even at thumbnail size. Use clear anticipation, squash-and-stretch, off-balance follow-through, and secondary motion in the belly, cheeks, and tail, while keeping the cat recognizable rather than grotesque.
Constraints: exactly four cats total; no extra poses; no panel borders; no gutters; no text; no labels; no frame; no props; no costume; no armor; no magic effects; no watermark.`;
  }
  return `以输入照片中的同一只${commonName}为唯一主角。它首先是“${commonName}”，绝不能因为任何古籍名称而改变品种观感、主毛色或斑纹。严格保留照片里这只猫的脸部轮廓、${colorIdentity}、眼睛颜色、耳形和独特纹路，让主人仍能一眼认出是同一只猫。

把照片转化为中国古代异兽图谱风格的英雄肖像：宋元工笔动物画的细密毛发与矿物色，结合现代电影级体积光和真实空间纵深。猫站在悬浮的古籍残页与云气之间，近景有轻微虚化的铜制纹样框，背景有远近分层的山石、月轮与墨色粒子，形成强烈的前景—主体—背景三层空间。镜头略低、三分之四侧面、主体完整清晰，气势克制而威严。

现实外观名称：${commonName}。可见特征摘要：${summary}。古籍候选“${String(match.name || "未定相").slice(0, 40)}”只是一条卡片文字资料，不得被画成额外色斑、印记、服饰或身体变化，也不得影响猫的真实花色。

只生成竖幅收藏卡用的纯画面，不要生成卡框、数值、文字、印章字、标题、水印或界面；所有文字与数值由程序后期叠加。避免扁平插画、动漫、塑料3D、过饱和霓虹。`;
}

function codexExecutable(env = {}) {
  const configured = env.CODEX_CLI_PATH || process.env.CODEX_CLI_PATH;
  if (configured) return configured;
  const bundled = "/Applications/ChatGPT.app/Contents/Resources/codex";
  return existsSync(bundled) ? bundled : "codex";
}

function inputExtension(mimeType) {
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/webp") return ".webp";
  if (mimeType === "image/avif") return ".avif";
  return ".jpg";
}

function outputMime(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buffer.subarray(0, 3).toString("hex") === "ffd8ff") return "image/jpeg";
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  throw apiError(502, "Codex返回的不是可用图片。", "CODEX_IMAGE_INVALID");
}

function appendTail(current, chunk, limit = 12_000) {
  const next = current + String(chunk || "");
  return next.length > limit ? next.slice(-limit) : next;
}

function pause(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function waitForCodexImage(outputPath, deadline) {
  let previousSize = 0;
  let stableChecks = 0;

  while (Date.now() < deadline) {
    const info = await stat(outputPath).catch(() => null);
    if (info?.isFile() && info.size >= 10_000) {
      if (info.size === previousSize) stableChecks += 1;
      else stableChecks = 0;
      previousSize = info.size;

      if (stableChecks >= 1) {
        const buffer = await readFile(outputPath).catch(() => null);
        if (buffer) {
          try {
            outputMime(buffer);
            return buffer;
          } catch {
            // The background image task may still be finishing the file.
          }
        }
      }
    }
    await pause(750);
  }
  return null;
}

function killProcessGroup(child, signal) {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, signal);
  } catch {
    try { child.kill(signal); } catch {}
  }
}

async function stopCodexSession(child, exitPromise) {
  if (!child || child.exitCode !== null) return;
  killProcessGroup(child, "SIGTERM");
  await Promise.race([exitPromise, pause(2_000)]);
  if (child.exitCode === null) killProcessGroup(child, "SIGKILL");
}

async function runCodexImageAgent(image, prompt, env = {}) {
  if (String(env.CODEX_IMAGE_DISABLED || process.env.CODEX_IMAGE_DISABLED || "").toLowerCase() === "true") return null;

  const cacheRoot = join(PROJECT_ROOT, ".cache", "codex-image-proxy");
  await mkdir(cacheRoot, { recursive: true });
  const jobDir = await mkdtemp(join(cacheRoot, "job-"));
  const inputPath = join(jobDir, `input${inputExtension(image.mimeType)}`);
  const outputPath = join(jobDir, "ancient-cat.png");
  await writeFile(inputPath, Buffer.from(image.data, "base64"));

  const agentPrompt = `$imagegen

使用添加的猫照片作为编辑目标，执行 identity-preserve 风格转换。
${prompt}

必须使用 Codex 内置图片生成工具，只生成一张图。不得改变猫的主毛色、脸型、眼色和可识别斑纹。生成完成后，将最终图片复制为以下精确路径：
${outputPath}

最终回复只写 CODEX_IMAGE_READY。`;

  let stdout = "";
  let stderr = "";
  const timeoutMs = Number(env.CODEX_IMAGE_TIMEOUT_MS || process.env.CODEX_IMAGE_TIMEOUT_MS || CODEX_IMAGE_TIMEOUT);
  let child;
  try {
    // Match the non-interactive invocation already used successfully by the
    // other local image-generation service. The `--` is essential: `-i` takes
    // a variable number of paths and would otherwise swallow the prompt.
    child = spawn(codexExecutable(env), [
      "-a", "never",
      "exec",
      "--ephemeral",
      "--skip-git-repo-check",
      "--enable", "image_generation",
      "-m", env.CODEX_AGENT_MODEL || process.env.CODEX_AGENT_MODEL || "gpt-5.6-luna",
      "-c", 'model_reasoning_effort="low"',
      "-s", "workspace-write",
      "-C", jobDir,
      "-i", inputPath,
      "--",
      agentPrompt,
    ], {
      cwd: jobDir,
      env: { ...process.env, NO_COLOR: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    });

    child.stdout.on("data", (chunk) => { stdout = appendTail(stdout, chunk); });
    child.stderr.on("data", (chunk) => { stderr = appendTail(stderr, chunk); });
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        child.kill("SIGTERM");
        setTimeout(() => child.kill("SIGKILL"), 3_000).unref();
        reject(apiError(504, "GPT画面还没有生成完，请再试一次。", "CODEX_IMAGE_TIMEOUT"));
      }, timeoutMs);
      child.once("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      child.once("close", (code, signal) => {
        clearTimeout(timeout);
        if (code === 0) resolve();
        else {
          const output = `${stdout}\n${stderr}`;
          const message = /limit|usage|credit|quota/i.test(output)
            ? "Codex图片使用额度暂时不可用。"
            : signal === "SIGTERM"
              ? "GPT画面生成超时，请再试一次。"
              : "本机Codex图片任务失败。";
          reject(apiError(502, message, "CODEX_IMAGE_FAILED"));
        }
      });
    });

    const buffer = await readFile(outputPath).catch(() => null);
    if (!buffer || buffer.length < 10_000) throw apiError(502, "本机Codex没有返回可用图片。", "CODEX_IMAGE_EMPTY");

    return {
      data: buffer.toString("base64"),
      mimeType: outputMime(buffer),
      provider: "codex-local-proxy",
      model: "gpt-image-2",
    };
  } finally {
    if (child?.exitCode === null) child.kill("SIGTERM");
    await rm(jobDir, { recursive: true, force: true }).catch(() => {});
  }
}

function extractProxyImage(payload) {
  const candidate = payload?.imageBase64
    || payload?.b64_json
    || payload?.data?.[0]?.b64_json
    || payload?.output?.find?.((item) => item?.type === "image_generation_call")?.result;
  if (!candidate || typeof candidate !== "string") return null;
  return {
    data: candidate.replace(/^data:[^;]+;base64,/, ""),
    mimeType: payload?.mimeType || payload?.data?.[0]?.mime_type || "image/png",
  };
}

async function callCustomProxy(image, prompt, env) {
  const url = env.CODEX_IMAGE_PROXY_URL || process.env.CODEX_IMAGE_PROXY_URL;
  if (!url) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 150_000);
  try {
    const token = env.CODEX_IMAGE_PROXY_KEY || process.env.CODEX_IMAGE_PROXY_KEY;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        model: env.CODEX_IMAGE_MODEL || process.env.CODEX_IMAGE_MODEL || "gpt-image-2",
        prompt,
        image,
        size: prompt.includes("2x2 sprite sheet") ? "1024x1024" : "1024x1536",
        quality: "medium",
      }),
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw apiError(response.status, payload?.error?.message || "本机图片反代调用失败。", "CODEX_IMAGE_PROXY_FAILED");
    const result = extractProxyImage(payload);
    if (!result) throw apiError(502, "本机图片反代没有返回图片。", "CODEX_IMAGE_PROXY_EMPTY");
    return { ...result, provider: "codex-proxy", model: payload?.model || "gpt-image" };
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAI(image, prompt, env) {
  const key = env.OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return null;
  const base = String(env.OPENAI_BASE_URL || process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = env.OPENAI_IMAGE_MODEL || process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 150_000);
  try {
    const form = new FormData();
    form.append("model", model);
    form.append("prompt", prompt);
    form.append("size", prompt.includes("2x2 sprite sheet") ? "1024x1024" : "1024x1536");
    form.append("quality", "medium");
    form.append("output_format", "webp");
    form.append("image", new Blob([Buffer.from(image.data, "base64")], { type: image.mimeType }), "cat.jpg");
    const response = await fetch(`${base}/images/edits`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw apiError(response.status, payload?.error?.message || "GPT Image调用失败。", "OPENAI_IMAGE_FAILED");
    const result = extractProxyImage(payload);
    if (!result) throw apiError(502, "GPT Image没有返回图片。", "OPENAI_IMAGE_EMPTY");
    return { ...result, mimeType: "image/webp", provider: "openai", model };
  } finally {
    clearTimeout(timeout);
  }
}

async function callGemini(image, prompt, key, env) {
  const model = env.GEMINI_IMAGE_MODEL || process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 150_000);
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ inlineData: image }, { text: prompt }] }],
        generationConfig: {
          responseModalities: ["IMAGE"],
        },
      }),
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw apiError(response.status, payload?.error?.message || "Gemini图片生成失败。", "GEMINI_IMAGE_FAILED");
    const part = payload?.candidates?.[0]?.content?.parts?.find((item) => item?.inlineData?.data && item?.thought !== true);
    if (!part) throw apiError(502, "图片模型没有返回画面。", "GEMINI_IMAGE_EMPTY");
    return { data: part.inlineData.data, mimeType: part.inlineData.mimeType || "image/png", provider: "gemini", model };
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateAncientCatImage(body, env = {}) {
  const image = cleanImage(body?.image);
  const prompt = buildPrompt(body);
  const spriteMode = body?.mode === "game-sprite-sheet";
  let lastError;

  try {
    const result = await callCustomProxy(image, prompt, env);
    if (result) return { ok: true, image: result, promptVersion: spriteMode ? "cat-game-sprite-v2" : "ancient-cat-v1" };
  } catch (error) {
    lastError = error;
  }

  try {
    const result = await callOpenAI(image, prompt, env);
    if (result) return { ok: true, image: result, promptVersion: spriteMode ? "cat-game-sprite-v2" : "ancient-cat-v1" };
  } catch (error) {
    lastError = error;
  }

  try {
    const result = await runCodexImageAgent(image, prompt, env);
    if (result) return { ok: true, image: result, promptVersion: spriteMode ? "cat-game-sprite-v2-codex" : "ancient-cat-v2-codex" };
  } catch (error) {
    lastError = error;
  }

  const allowGeminiFallback = String(env.ALLOW_GEMINI_IMAGE_FALLBACK || process.env.ALLOW_GEMINI_IMAGE_FALLBACK || "").toLowerCase() === "true";
  if (allowGeminiFallback) {
    for (const key of getGeminiKeys(env)) {
      try {
        const result = await callGemini(image, prompt, key, env);
        return { ok: true, image: result, promptVersion: spriteMode ? "cat-game-sprite-v2" : "ancient-cat-v1" };
      } catch (error) {
        lastError = error;
        if (error?.status >= 400 && error?.status < 500 && error?.status !== 429) break;
      }
    }
  }

  if (!lastError) throw apiError(503, "尚未配置可用的图片生成服务。", "IMAGE_NOT_CONFIGURED");
  const message = lastError?.name === "AbortError" ? "古风形象生成超时，请再试一次。" : lastError.message;
  throw apiError(lastError?.status || 502, message || "古风形象生成失败。", lastError?.code || "IMAGE_GENERATION_FAILED");
}

export function imageHealth(env = {}) {
  const custom = Boolean(env.CODEX_IMAGE_PROXY_URL || process.env.CODEX_IMAGE_PROXY_URL);
  const openai = Boolean(env.OPENAI_API_KEY || process.env.OPENAI_API_KEY);
  const codex = String(env.CODEX_IMAGE_DISABLED || process.env.CODEX_IMAGE_DISABLED || "").toLowerCase() !== "true"
    && (existsSync(codexExecutable(env)) || codexExecutable(env) === "codex");
  const gemini = String(env.ALLOW_GEMINI_IMAGE_FALLBACK || process.env.ALLOW_GEMINI_IMAGE_FALLBACK || "").toLowerCase() === "true"
    && getGeminiKeys(env).length > 0;
  return {
    configured: custom || openai || codex || gemini,
    provider: custom ? "codex-proxy" : openai ? "openai" : codex ? "codex-local-proxy" : gemini ? "gemini" : "none",
    model: custom
      ? env.CODEX_IMAGE_MODEL || process.env.CODEX_IMAGE_MODEL || "gpt-image-2"
      : openai
        ? env.OPENAI_IMAGE_MODEL || process.env.OPENAI_IMAGE_MODEL || "gpt-image-2"
        : codex
          ? "gpt-image-2"
          : env.GEMINI_IMAGE_MODEL || process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image",
  };
}

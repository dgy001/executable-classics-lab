import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";

type VisionRequest = {
  imageUrl: string;
  x: number;
  y: number;
  kind: "enter" | "explain";
  plan: Record<string, unknown>;
  context: string;
};

export async function inspectScenePoint(input: VisionRequest, upstream: string): Promise<Record<string, unknown>> {
  if (!/^\/api\/scene-visual-images\/[a-f0-9]{64}\.(?:png|jpg|webp)$/.test(input.imageUrl)) throw new Error("IMAGE_URL_INVALID");
  if (!Number.isFinite(input.x) || !Number.isFinite(input.y) || input.x < 0 || input.x > 1 || input.y < 0 || input.y > 1) throw new Error("COORDINATE_INVALID");
  const imageResponse = await fetch(`${upstream}${input.imageUrl}`, { headers: { accept: "image/png,image/jpeg,image/webp" }, signal: AbortSignal.timeout(30_000) });
  if (!imageResponse.ok) throw new Error("IMAGE_FETCH_FAILED");
  const source = Buffer.from(await imageResponse.arrayBuffer());
  if (!source.byteLength || source.byteLength > 8 * 1024 * 1024) throw new Error("IMAGE_INVALID");

  const directory = await mkdtemp(path.join(tmpdir(), "rudian-click-"));
  const markedPath = path.join(directory, "clicked.png");
  const schemaPath = path.join(directory, "schema.json");
  const outputPath = path.join(directory, "result.json");
  try {
    const meta = await sharp(source).metadata();
    if (!meta.width || !meta.height) throw new Error("IMAGE_INVALID");
    const scale = Math.min(1, 1024 / Math.max(meta.width, meta.height));
    const width = Math.max(1, Math.round(meta.width * scale));
    const height = Math.max(1, Math.round(meta.height * scale));
    const overlay = clickMarker(width, height, input.x, input.y);
    await sharp(source).resize(width, height, { fit: "fill" }).composite([{ input: overlay }]).png({ compressionLevel: 9 }).toFile(markedPath);

    const schema = interactionSchema(input.kind);
    await writeFile(schemaPath, JSON.stringify(schema), "utf8");
    const prompt = visionPrompt(input);
    const binary = process.env.CODEX_BINARY?.trim() || "/Applications/ChatGPT.app/Contents/Resources/codex";
    const model = process.env.RUDIAN_VISION_MODEL?.trim() || "gpt-5.6-luna";
    const args = [
      "exec", "--ephemeral", "--skip-git-repo-check", "--ignore-user-config", "--ignore-rules",
      "--sandbox", "read-only", "--model", model, "--config", "model_reasoning_effort=\"low\"",
      "--image", markedPath, "--output-schema", schemaPath, "--output-last-message", outputPath,
      "--color", "never", "-",
    ];
    await run(binary, args, prompt, directory, 120_000);
    const parsed = JSON.parse(await readFile(outputPath, "utf8")) as Record<string, unknown>;
    return { schemaVersion: "1.0.0", ...parsed, kind: input.kind, model };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function visionPrompt(input: VisionRequest): string {
  const plan = JSON.stringify(input.plan).slice(0, 12_000);
  const common = `你正在观看用户当前真实生成的典籍古画。附件中红色圆形准星是软件添加的点击标记，不是画中物。只识别准星正下方真实可见的对象，不能从别处挑一个更显眼对象；若点在空地、天空、田野或远山，就如实识别那个空间。点击坐标为 [${input.x.toFixed(4)}, ${input.y.toFixed(4)}]。典故资料：${plan}。当前场景历史：${input.context.slice(0, 1800)}。不要使用工具，只返回符合 Schema 的 JSON。`;
  if (input.kind === "enter") return `${common}\n用户是短按，要进入所点之处。label 写具体对象或空间名；narration 写镜头沿画卷靠近时发生的两句现场叙述；nextScenePrompt 描述同一时刻、同一地点、同一人物连续性下，以点击对象为主体的下一段古代绢本人物故事手卷。必须保留工笔设色、白描、散点透视、古画式非真人面容和父画色盘，不能变成电影镜头、现代插画或新海报。其余解释字段可简短。`;
  return `${common}\n用户是长按，要了解所点对象。label 写具体对象名；explanation 用白话解释它在典故中的作用；whyDrawn 说明它是原文直接支持、合理推断还是视觉补全；evidenceQuote 只能引用典故资料 originalExcerpt 中实际存在的原句，找不到就写“原文未明确，此处为视觉补全”；evidenceBasis 必须诚实。narration 简短；nextScenePrompt 留空。`;
}

function interactionSchema(kind: "enter" | "explain") {
  const properties: Record<string, unknown> = {
      kind: { type: "string", enum: [kind] }, label: { type: "string" }, narration: { type: "string" },
      explanation: { type: "string" }, whyDrawn: { type: "string" }, evidenceQuote: { type: "string" },
      evidenceBasis: { type: "string", enum: ["direct", "inference", "visual-completion"] }, nextScenePrompt: { type: "string" },
  };
  const required = ["kind", "label", "narration", "explanation", "whyDrawn", "evidenceQuote", "evidenceBasis", "nextScenePrompt"];
  return {
    type: "object",
    properties, required,
    additionalProperties: false,
  };
}

function clickMarker(width: number, height: number, x: number, y: number): Buffer {
  const px = Math.round(x * width); const py = Math.round(y * height); const radius = Math.max(20, Math.round(Math.max(width, height) * 0.022));
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><circle cx="${px}" cy="${py}" r="${radius + 4}" fill="none" stroke="white" stroke-width="3"/><circle cx="${px}" cy="${py}" r="${radius}" fill="none" stroke="#d72d2d" stroke-width="5"/><line x1="${px-radius}" y1="${py}" x2="${px+radius}" y2="${py}" stroke="#d72d2d" stroke-width="3"/><line x1="${px}" y1="${py-radius}" x2="${px}" y2="${py+radius}" stroke="#d72d2d" stroke-width="3"/></svg>`);
}

function run(binary: string, args: string[], stdin: string, cwd: string, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { cwd, env: { ...process.env, NO_COLOR: "1" }, stdio: ["pipe", "ignore", "pipe"] });
    let stderr = ""; let settled = false;
    const finish = (error?: Error) => { if (settled) return; settled = true; clearTimeout(timer); error ? reject(error) : resolve(); };
    const timer = setTimeout(() => { child.kill("SIGKILL"); finish(new Error("VISION_TIMEOUT")); }, timeoutMs);
    child.stderr.on("data", (chunk) => { stderr = `${stderr}${String(chunk)}`.slice(-4000); });
    child.on("error", (error) => finish(error));
    child.on("close", (code) => code === 0 ? finish() : finish(new Error(`VISION_${code}:${stderr}`)));
    child.stdin.end(stdin);
  });
}

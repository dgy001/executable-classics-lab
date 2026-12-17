import express from "express";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectScenePoint } from "./vision.ts";

const app = express();
const port = Number(process.env.RUDIAN_PORT ?? 4197);
const host = process.env.RUDIAN_HOST?.trim() || "127.0.0.1";
const upstream = (process.env.RUDIAN_AI_BASE_URL?.trim() || "http://127.0.0.1:8787").replace(/\/+$/, "");
const isProduction = process.env.NODE_ENV === "production";
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lunaCacheDir = path.join(rootDir, ".cache", "luna");

app.use(express.json({ limit: "640kb" }));

app.get("/api/health", async (_request, response) => {
  try {
    const upstreamResponse = await fetchWithTimeout(`${upstream}/api/health`, { method: "GET" }, 8_000);
    const payload = await upstreamResponse.json();
    response.status(upstreamResponse.status).json(payload);
  } catch (error) {
    response.status(503).json({
      ok: false,
      error: error instanceof Error ? error.message : "AI 服务没有响应。",
    });
  }
});

app.post("/api/script-audit", async (request, response) => {
  try {
    const cacheKey = request.body?.experience === "flipbook-json"
      ? createHash("sha256").update(JSON.stringify(request.body)).digest("hex")
      : "";
    if (cacheKey) {
      try {
        const cached = await readFile(path.join(lunaCacheDir, `${cacheKey}.json`), "utf8");
        response.setHeader("x-rudian-cache", "hit");
        response.status(200).type("application/json").send(cached);
        return;
      } catch { /* cache miss */ }
    }
    const upstreamResponse = await fetchWithTimeout(
      `${upstream}/api/script-audit`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: String(request.headers.accept ?? "application/json"),
        },
        body: JSON.stringify(request.body),
      },
      95_000,
    );

    response.status(upstreamResponse.status);
    response.setHeader("content-type", upstreamResponse.headers.get("content-type") || "application/json; charset=utf-8");
    response.setHeader("cache-control", "no-store");
    if (cacheKey && upstreamResponse.ok && String(upstreamResponse.headers.get("content-type")).includes("application/json")) {
      const payload = await upstreamResponse.text();
      await mkdir(lunaCacheDir, { recursive: true });
      await writeFile(path.join(lunaCacheDir, `${cacheKey}.json`), payload, { mode: 0o600 });
      response.setHeader("x-rudian-cache", "miss");
      response.send(payload);
      return;
    }
    if (!upstreamResponse.body) {
      response.end();
      return;
    }
    const reader = upstreamResponse.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      response.write(Buffer.from(value));
    }
    response.end();
  } catch (error) {
    response.status(502).json({ error: proxyError(error, "文字服务没有响应。") });
  }
});

app.post("/api/costume-generate", async (request, response) => {
  try {
    const body = structuredClone(request.body) as { references?: Array<{ imageUrl?: string }> };
    if (Array.isArray(body.references)) {
      for (const reference of body.references) {
        if (typeof reference.imageUrl === "string" && /^\/api\/scene-visual-images\/[a-f0-9]{64}\.(?:png|jpg|webp)$/.test(reference.imageUrl)) {
          reference.imageUrl = `${upstream}${reference.imageUrl}`;
        }
      }
    }
    const upstreamResponse = await fetchWithTimeout(
      `${upstream}/api/costume-generate`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      },
      270_000,
    );
    const payload = await upstreamResponse.json() as unknown;
    if (upstreamResponse.ok && !isSceneVisualPayload(payload)) {
      response.status(502).json({ error: "图片服务返回了与当前场景不匹配的结果。" });
      return;
    }
    response.status(upstreamResponse.status).json(payload);
  } catch (error) {
    response.status(502).json({ error: proxyError(error, "图片服务没有响应。") });
  }
});

app.post("/api/scene-interact", async (request, response) => {
  try {
    const body = request.body as { imageUrl?: unknown; x?: unknown; y?: unknown; kind?: unknown; plan?: unknown; context?: unknown };
    if (typeof body.imageUrl !== "string" || typeof body.x !== "number" || typeof body.y !== "number" || (body.kind !== "enter" && body.kind !== "explain") || typeof body.plan !== "object" || body.plan === null || typeof body.context !== "string") {
      response.status(400).json({ error: "交互请求无效。" }); return;
    }
    const result = await inspectScenePoint(body as Parameters<typeof inspectScenePoint>[0], upstream);
    response.status(200).json(result);
  } catch (error) {
    response.status(error instanceof Error && error.message === "VISION_TIMEOUT" ? 504 : 502).json({ error: "视觉模型暂时没有完成识别。" });
  }
});

app.get("/api/scene-visual-images/:file", async (request, response) => {
  const file = request.params.file;
  if (!/^[a-f0-9]{64}\.(?:png|jpg|webp)$/.test(file)) {
    response.status(400).json({ error: "图片地址无效。" });
    return;
  }
  try {
    const upstreamResponse = await fetchWithTimeout(`${upstream}/api/scene-visual-images/${file}`, { method: "GET" }, 30_000);
    if (!upstreamResponse.ok) {
      response.status(upstreamResponse.status).json({ error: "生成图片不存在。" });
      return;
    }
    const data = Buffer.from(await upstreamResponse.arrayBuffer());
    response.status(200);
    response.setHeader("content-type", upstreamResponse.headers.get("content-type") || "image/png");
    response.setHeader("cache-control", "private, no-cache, must-revalidate");
    response.send(data);
  } catch (error) {
    response.status(502).json({ error: proxyError(error, "图片读取失败。") });
  }
});

if (isProduction) {
  app.use(express.static(path.join(rootDir, "dist")));
  app.get("/{*splat}", (_request, response) => {
    response.sendFile(path.join(rootDir, "dist", "index.html"));
  });
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    root: rootDir,
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}

app.listen(port, host, () => {
  console.log(`入典已启动：http://${host}:${port}`);
  console.log(`AI 服务：${upstream}`);
});

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function proxyError(error: unknown, fallback: string): string {
  return error instanceof Error && error.name === "AbortError" ? "AI 服务处理超时。" : fallback;
}

function isSceneVisualPayload(payload: unknown): payload is { id: string; imageUrl: string; assetType: "scene" } {
  if (typeof payload !== "object" || payload === null) return false;
  const value = payload as { id?: unknown; imageUrl?: unknown; assetType?: unknown };
  if (value.assetType !== "scene" || typeof value.id !== "string" || !/^[a-f0-9]{64}$/.test(value.id) || typeof value.imageUrl !== "string") return false;
  const match = value.imageUrl.match(/^\/api\/scene-visual-images\/([a-f0-9]{64})\.(?:png|jpg|webp)$/);
  return match?.[1] === value.id;
}

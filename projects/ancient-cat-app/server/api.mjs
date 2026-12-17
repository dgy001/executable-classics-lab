import { analyzeCatPhotos, geminiHealth } from "./analyze.mjs";
import { generateAncientCatImage, imageHealth } from "./image.mjs";

const JSON_LIMIT = 20 * 1024 * 1024;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(body);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > JSON_LIMIT) {
      const error = new Error("上传内容超过20MB限制。");
      error.status = 413;
      error.code = "BODY_TOO_LARGE";
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    const error = new Error("请求格式无效。");
    error.status = 400;
    error.code = "INVALID_JSON";
    throw error;
  }
}

export function createApiMiddleware(env = {}) {
  return async function ancientCatApi(req, res, next) {
    const url = new URL(req.url || "/", "http://localhost");

    if (url.pathname === "/api/health" && req.method === "GET") {
      sendJson(res, 200, { ok: true, gemini: geminiHealth(env), image: imageHealth(env) });
      return;
    }

    if (["/api/card-image", "/api/image/generate"].includes(url.pathname) && req.method === "POST") {
      try {
        const body = await readJson(req);
        sendJson(res, 200, await generateAncientCatImage(body, env));
      } catch (error) {
        sendJson(res, error?.status || 500, {
          ok: false,
          error: {
            code: error?.code || "IMAGE_GENERATION_FAILED",
            message: error?.message || "古风形象生成失败。",
          },
        });
      }
      return;
    }

    if (url.pathname === "/api/analyze" && req.method === "POST") {
      try {
        const body = await readJson(req);
        const result = await analyzeCatPhotos(body, env);
        sendJson(res, 200, result);
      } catch (error) {
        sendJson(res, error?.status || 500, {
          ok: false,
          error: {
            code: error?.code || "INTERNAL_ERROR",
            message: error?.message || "服务暂时不可用。",
          },
        });
      }
      return;
    }

    if (url.pathname.startsWith("/api/")) {
      sendJson(res, 404, { ok: false, error: { code: "NOT_FOUND", message: "接口不存在。" } });
      return;
    }

    next?.();
  };
}

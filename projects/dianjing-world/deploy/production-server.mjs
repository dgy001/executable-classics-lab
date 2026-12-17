import { createReadStream, promises as fs } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import config from "../vite-runtime.mjs";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const distRoot = join(projectRoot, "dist");
const publicRoot = join(projectRoot, "public");
const port = Number(process.env.PORT || 8799);
const publicBasePath = `/${String(config.base || "").replace(/^\/+|\/+$/g, "")}`.replace(/^\/$/, "");
const middlewares = [];

for (const plugin of config.plugins || []) {
  if (typeof plugin?.configureServer === "function") {
    plugin.configureServer({ middlewares: { use(handler) { middlewares.push(handler); } } });
  }
}

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

async function serveFile(response, root, relativePath, method) {
  const safePath = normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const absolutePath = join(root, safePath);
  if (!absolutePath.startsWith(root)) return false;
  try {
    const stat = await fs.stat(absolutePath);
    if (!stat.isFile()) return false;
    const isVersionedGeneratedImage = /\/public\/generated\/shadow\/[^/]+\.(?:png|jpe?g|webp)$/i.test(absolutePath);
    const isVersionedShadowPlayer = /\/public\/generated-shadowplays\/[a-f0-9]{24}\//i.test(absolutePath);
    const isHashedBuildAsset = /\/dist\/assets\//.test(absolutePath);
    response.writeHead(200, {
      "Content-Type": contentTypes[extname(absolutePath).toLowerCase()] || "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": isVersionedGeneratedImage || isHashedBuildAsset
        ? "public, max-age=31536000, immutable"
        : isVersionedShadowPlayer
          ? "public, max-age=3600, stale-while-revalidate=86400"
          : "no-cache",
    });
    if (method === "HEAD") response.end();
    else createReadStream(absolutePath).pipe(response);
    return true;
  } catch {
    return false;
  }
}

async function runMiddleware(handler, request, response) {
  let passed = false;
  await new Promise((resolveRun, rejectRun) => {
    const next = (error) => {
      if (error) rejectRun(error);
      else {
        passed = true;
        resolveRun();
      }
    };
    Promise.resolve(handler(request, response, next)).then(() => resolveRun(), rejectRun);
  });
  return passed;
}

const server = createServer(async (request, response) => {
  try {
    for (const handler of middlewares) {
      const passed = await runMiddleware(handler, request, response);
      if (response.writableEnded) return;
      if (!passed) return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Method not allowed");
      return;
    }

    let pathname = decodeURIComponent(new URL(request.url || "/", "http://127.0.0.1").pathname);
    if (publicBasePath && (pathname === publicBasePath || pathname.startsWith(`${publicBasePath}/`))) {
      pathname = pathname.slice(publicBasePath.length) || "/";
    }
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      response.writeHead(404, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      response.end(JSON.stringify({ error: "API route not found" }));
      return;
    }
    const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    if (await serveFile(response, distRoot, relativePath, request.method)) return;
    if (await serveFile(response, publicRoot, relativePath, request.method)) return;
    if (!extname(relativePath) && await serveFile(response, distRoot, "index.html", request.method)) return;

    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  } catch (error) {
    if (response.writableEnded) return;
    response.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ error: error instanceof Error ? error.message : "服务异常" }));
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`典境现场服务已启动：http://127.0.0.1:${port}`);
});

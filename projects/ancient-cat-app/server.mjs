import http from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createApiMiddleware } from "./server/api.mjs";

const root = fileURLToPath(new URL("./dist", import.meta.url));
const port = Number(process.env.PORT || 4179);
const api = createApiMiddleware(process.env);

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

function serveStatic(req, res) {
  if (!existsSync(root)) {
    res.statusCode = 503;
    res.end("Run npm run build first.");
    return;
  }

  const pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  let filePath = join(root, safePath === "/" ? "index.html" : safePath);
  if (!filePath.startsWith(root)) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) filePath = join(root, "index.html");
  res.statusCode = 200;
  res.setHeader("Content-Type", mime[extname(filePath).toLowerCase()] || "application/octet-stream");
  res.setHeader("X-Content-Type-Options", "nosniff");
  createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => api(req, res, () => serveStatic(req, res)));
server.listen(port, "0.0.0.0", () => {
  console.log(`Ancient Cat Canon running at http://localhost:${port}`);
});


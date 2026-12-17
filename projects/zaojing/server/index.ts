import { createReadStream } from "node:fs";
import { access, stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleApiRequest } from "./api.ts";

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
const distDirectory = path.resolve(moduleDirectory, "..", "dist");
const port = Number(process.env.ZAOJING_PORT ?? 8787);
const host = process.env.ZAOJING_HOST ?? "127.0.0.1";

const mimeTypes: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

function safeAssetPath(urlPath: string): string | undefined {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return undefined;
  }
  const relative = decoded.replace(/^\/+/, "");
  const resolved = path.resolve(distDirectory, relative || "index.html");
  if (resolved !== distDirectory && !resolved.startsWith(`${distDirectory}${path.sep}`)) return undefined;
  return resolved;
}

async function existingFile(candidate: string): Promise<string | undefined> {
  try {
    await access(candidate);
    return (await stat(candidate)).isFile() ? candidate : undefined;
  } catch {
    return undefined;
  }
}

const server = createServer(async (request, response) => {
  try {
    if (await handleApiRequest(request, response)) return;
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { allow: "GET, HEAD" });
      response.end();
      return;
    }

    const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
    const requested = safeAssetPath(pathname);
    if (!requested) {
      response.writeHead(400);
      response.end("Bad request");
      return;
    }
    const asset = await existingFile(requested) ?? await existingFile(path.join(distDirectory, "index.html"));
    if (!asset) {
      response.writeHead(503, { "content-type": "text/plain; charset=utf-8" });
      response.end("Production build not found. Run the build first.");
      return;
    }
    response.writeHead(200, {
      "content-type": mimeTypes[path.extname(asset).toLowerCase()] ?? "application/octet-stream",
      "x-content-type-options": "nosniff",
    });
    if (request.method === "HEAD") response.end();
    else createReadStream(asset).pipe(response);
  } catch {
    if (!response.headersSent) response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    response.end("Internal server error");
  }
});

// Codex image generation can legitimately take several minutes. Node's
// five-minute request timeout would otherwise close the connection just before
// the generated file is returned to Flipbook.
server.requestTimeout = Number(process.env.ZAOJING_REQUEST_TIMEOUT_MS ?? 720_000);
server.headersTimeout = Math.min(server.requestTimeout + 5_000, 725_000);

server.listen(port, host, () => {
  process.stdout.write(`造境工作台已启动：http://${host}:${port}\n`);
});

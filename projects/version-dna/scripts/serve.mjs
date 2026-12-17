import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { access, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const distDirectory = resolve(fileURLToPath(new URL("../dist", import.meta.url)));
const host = "127.0.0.1";
const firstPort = 4174;
const lastPort = 4184;
const shouldOpen = !process.argv.includes("--no-open");

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".csv", "text/csv; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml; charset=utf-8"],
  [".txt", "text/plain; charset=utf-8"],
  [".wasm", "application/wasm"],
  [".webp", "image/webp"],
]);

async function ensureBuildExists() {
  try {
    await access(resolve(distDirectory, "index.html"));
  } catch {
    throw new Error("没有找到可运行版本。请先运行 npm run build。", { cause: "BUILD_MISSING" });
  }
}

function resolveRequestPath(rawUrl) {
  const requestUrl = new URL(rawUrl ?? "/", `http://${host}`);
  let pathname;

  try {
    pathname = decodeURIComponent(requestUrl.pathname);
  } catch {
    return null;
  }

  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = resolve(distDirectory, relativePath);
  if (filePath !== distDirectory && !filePath.startsWith(`${distDirectory}${sep}`)) return null;
  return filePath;
}

async function selectFile(rawUrl) {
  const requested = resolveRequestPath(rawUrl);
  if (!requested) return null;

  try {
    const details = await stat(requested);
    if (details.isFile()) return { filePath: requested, size: details.size };
  } catch {
    // A missing route may still be an application route.
  }

  if (!extname(requested)) {
    const fallback = resolve(distDirectory, "index.html");
    const details = await stat(fallback);
    return { filePath: fallback, size: details.size };
  }

  return null;
}

function createAppServer() {
  return createServer(async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" });
      response.end("Method Not Allowed");
      return;
    }

    if (request.url === "/__version-dna-health") {
      response.writeHead(200, { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" });
      response.end("version-dna:ok");
      return;
    }

    try {
      const selected = await selectFile(request.url);
      if (!selected) {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Not Found");
        return;
      }

      const extension = extname(selected.filePath).toLowerCase();
      response.writeHead(200, {
        "Cache-Control": extension === ".html" ? "no-store" : "public, max-age=31536000, immutable",
        "Content-Length": selected.size,
        "Content-Type": contentTypes.get(extension) ?? "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
      });

      if (request.method === "HEAD") {
        response.end();
        return;
      }

      createReadStream(selected.filePath).pipe(response);
    } catch (error) {
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("应用文件读取失败");
      console.error(error);
    }
  });
}

function openBrowser(url) {
  if (!shouldOpen || process.platform !== "darwin") return;
  const opener = spawn("open", [url], { detached: true, stdio: "ignore" });
  opener.unref();
}

async function isVersionDnaRunning(port) {
  try {
    const response = await fetch(`http://${host}:${port}/`, { signal: AbortSignal.timeout(800) });
    if (!response.ok) return false;
    return (await response.text()).includes("<title>版本 DNA</title>");
  } catch {
    return false;
  }
}

async function listenOnAvailablePort(port = firstPort) {
  if (port > lastPort) throw new Error(`端口 ${firstPort}–${lastPort} 都被占用，无法启动。`);

  const server = createAppServer();
  const outcome = await new Promise((resolveOutcome) => {
    server.once("error", (error) => resolveOutcome({ error }));
    server.listen(port, host, () => resolveOutcome({ server }));
  });

  if (outcome.error) {
    if (outcome.error.code !== "EADDRINUSE") throw outcome.error;
    if (await isVersionDnaRunning(port)) return { existing: true, port };
    return listenOnAvailablePort(port + 1);
  }

  return { existing: false, port, server: outcome.server };
}

await ensureBuildExists();
const running = await listenOnAvailablePort();
const url = `http://${host}:${running.port}/`;

if (running.existing) {
  console.log(`版本 DNA 已经在运行：${url}`);
  openBrowser(url);
} else {
  console.log(`版本 DNA 已启动：${url}`);
  console.log("关闭这个窗口会停止应用。数据只在本机浏览器中处理。");
  openBrowser(url);
}

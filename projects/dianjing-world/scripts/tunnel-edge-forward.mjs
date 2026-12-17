import { createServer, connect } from "node:net";

const listenHost = process.env.TUNNEL_EDGE_FORWARD_HOST || "127.0.0.1";
const listenPort = Number(process.env.TUNNEL_EDGE_FORWARD_PORT || 17844);
const proxyHost = process.env.TUNNEL_EDGE_PROXY_HOST || "127.0.0.1";
const proxyPort = Number(process.env.TUNNEL_EDGE_PROXY_PORT || 7897);
const targetHost = process.env.TUNNEL_EDGE_TARGET_HOST || "region1.v2.argotunnel.com";
const targetPort = Number(process.env.TUNNEL_EDGE_TARGET_PORT || 7844);

const server = createServer((client) => {
  const proxy = connect({ host: proxyHost, port: proxyPort });
  let pending = Buffer.alloc(0);
  let connected = false;

  const closeBoth = () => {
    client.destroy();
    proxy.destroy();
  };

  client.on("error", closeBoth);
  proxy.on("error", closeBoth);
  proxy.on("connect", () => {
    proxy.write(`CONNECT ${targetHost}:${targetPort} HTTP/1.1\r\nHost: ${targetHost}:${targetPort}\r\nProxy-Connection: Keep-Alive\r\n\r\n`);
  });
  proxy.on("data", function establish(chunk) {
    if (connected) return;
    pending = Buffer.concat([pending, chunk]);
    const boundary = pending.indexOf("\r\n\r\n");
    if (boundary < 0) {
      if (pending.length > 16_384) closeBoth();
      return;
    }
    const header = pending.subarray(0, boundary).toString("latin1");
    if (!/^HTTP\/1\.[01] 200\b/.test(header)) {
      closeBoth();
      return;
    }
    connected = true;
    proxy.off("data", establish);
    const remainder = pending.subarray(boundary + 4);
    if (remainder.length) client.write(remainder);
    client.pipe(proxy);
    proxy.pipe(client);
  });
});

server.on("error", (error) => {
  process.stderr.write(`Cloudflare 边缘桥启动失败：${error.message}\n`);
  process.exitCode = 1;
});

server.listen(listenPort, listenHost, () => {
  process.stdout.write(`Cloudflare 边缘桥已启动：http://${listenHost}:${listenPort} → ${targetHost}:${targetPort}\n`);
});

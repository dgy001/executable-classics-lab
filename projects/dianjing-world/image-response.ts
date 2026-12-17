// Streaming keeps long image requests alive through the upstream gateway.
// Partial previews and keepalives must never be mistaken for the final asset.
export async function readImageResponse(response: Response, label = "图片服务"): Promise<Buffer> {
  if (!response.ok) throw new Error(`${label}返回 ${response.status}`);
  const body = (await response.text()).replace(/\r\n/g, "\n");
  let encoded: string | undefined;
  // Some image-edit proxies advertise SSE but send the completed JSON body.
  // Inspect the actual envelope before treating it as an event stream.
  if (!body.trimStart().startsWith("{") && response.headers.get("content-type")?.includes("text/event-stream")) {
    for (const block of body.split("\n\n")) {
      const data = block.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
      if (!data || data === "[DONE]") continue;
      const event = JSON.parse(data) as { type?: string; b64_json?: string; error?: { message?: string }; message?: string };
      if (event.error || event.type === "error") throw new Error(event.error?.message || event.message || `${label}生成失败`);
      if (/^image_(generation|edit)\.completed$/.test(event.type || "")) encoded = event.b64_json;
    }
  } else {
    const payload = JSON.parse(body) as { data?: Array<{ b64_json?: string }>; error?: { message?: string } };
    if (payload.error) throw new Error(payload.error.message || `${label}生成失败`);
    encoded = payload.data?.[0]?.b64_json;
  }
  if (!encoded) throw new Error(`${label}连接中断，未收到完整图像，请继续制作`);
  return Buffer.from(encoded, "base64");
}

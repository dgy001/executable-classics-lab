// Android browsers based on Chromium 100 have AbortController but no timeout().
export function timeoutSignal(timeoutMs: number): AbortSignal {
  if (typeof AbortSignal.timeout === "function") return AbortSignal.timeout(timeoutMs);
  const controller = new AbortController();
  setTimeout(() => controller.abort(new DOMException("请求超时", "TimeoutError")), timeoutMs);
  return controller.signal;
}

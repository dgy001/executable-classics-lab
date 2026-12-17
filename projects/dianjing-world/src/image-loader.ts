export function loadDecodedImage(url: string, options: { signal?: AbortSignal; timeoutMs?: number; fetchPriority?: "high" | "low" | "auto" } = {}): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = options.fetchPriority || "high";
    let settled = false;
    const finish = (error?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      image.onload = image.onerror = null;
      options.signal?.removeEventListener("abort", abort);
      if (error) {
        image.removeAttribute("src");
        reject(error);
      } else resolve(image);
    };
    const abort = () => finish(options.signal?.reason || new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(() => finish(new Error("画面加载超时，已生成的文件仍保留")), options.timeoutMs ?? 15_000);
    image.onload = async () => {
      try { if (typeof image.decode === "function") await image.decode(); }
      catch { /* A successfully loaded image can still be displayed. */ }
      finish();
    };
    image.onerror = () => finish(new Error("主画面文件没有加载成功"));
    options.signal?.addEventListener("abort", abort, { once: true });
    if (options.signal?.aborted) abort();
    else image.src = url;
  });
}

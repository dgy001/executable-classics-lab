export interface DeliveryJobPayload<T, P = unknown> {
  jobId?: string;
  status?: "queued" | "running" | "complete" | "failed";
  progress?: P;
  result?: T;
  error?: string;
}
export type DeliveryConnection = "connected" | "reconnecting";
export function retryableDeliveryFailure(message: string): boolean {
  return /(?:408|409|425|429|500|502|503|504)|超时|连接|网络|暂时|恢复|fetch|socket|ECONNRESET|UND_ERR/i.test(message);
}
function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); signal.removeEventListener("abort", abort); reject(signal.reason || new DOMException("Aborted", "AbortError")); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, ms);
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
  });
}

// Bound each status request, not the lifetime of a durable background job.
async function fetchDeliverySnapshot(fetcher: typeof fetch, url: string, init: RequestInit, signal: AbortSignal, timeoutMs: number): Promise<{ response: Response; job: DeliveryJobPayload<unknown> }> {
  const attempt = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort = () => {};
  const interrupted = new Promise<never>((_resolve, reject) => {
    abort = () => {
      const error = signal.reason || new DOMException("Aborted", "AbortError");
      attempt.abort(error); reject(error);
    };
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) { abort(); return; }
    timer = setTimeout(() => {
      const error = new DOMException("进度请求超时，正在重新连接", "TimeoutError");
      attempt.abort(error); reject(error);
    }, timeoutMs);
  });
  try {
    return await Promise.race([
      (async () => {
        if (signal.aborted) throw signal.reason || new DOMException("Aborted", "AbortError");
        const response = await fetcher(url, { ...init, signal: attempt.signal });
        // Error gateways may return HTML. Preserve the HTTP status for retry classification.
        const job = response.status === 404 ? {} : await response.json().catch(error => {
          if (response.ok) throw error;
          return {};
        }) as DeliveryJobPayload<unknown>;
        return { response, job };
      })(),
      interrupted,
    ]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

export async function pollDelivery<T, P = unknown>(url: string, body: string, signal: AbortSignal, pollDelay = 1500, onProgress?: (job: DeliveryJobPayload<T, P>) => void, options: {
  resumeJobId?: string;
  retryFailed?: number;
  maxConnectionFailures?: number;
  requestTimeoutMs?: number;
  restartFailed?: boolean;
  onConnection?: (state: DeliveryConnection) => void;
  fetcher?: typeof fetch;
} = {}): Promise<T> {
  const fetcher = options.fetcher || fetch;
  let jobId = options.resumeJobId || "", submissions = 0, failures = 0, missingJobs = 0;
  while (!signal.aborted) {
    let job: DeliveryJobPayload<T, P>;
    try {
      const snapshot = await fetchDeliverySnapshot(fetcher, jobId ? `${url}/${encodeURIComponent(jobId)}` : url,
        jobId ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body },
        signal, options.requestTimeoutMs ?? 30_000);
      const { response } = snapshot;
      if (response.status === 404 && jobId) {
        if (missingJobs++ > 0) throw new Error("服务暂时无法找到本次任务，已完成内容仍保留");
        jobId = ""; continue;
      }
      job = snapshot.job as DeliveryJobPayload<T, P>;
      if (!response.ok || !job.jobId) {
        const error = new Error(job.error || `后台任务返回 ${response.status}`);
        if (response.ok || response.status < 500 && ![408, 409, 425, 429].includes(response.status)) error.name = "DeliveryRequestFailure";
        throw error;
      }
      jobId = job.jobId;
      failures = 0;
      options.onConnection?.("connected");
      onProgress?.(job);
    } catch (error) {
      if (signal.aborted || error instanceof Error && error.name === "DeliveryRequestFailure") throw error;
      options.onConnection?.("reconnecting");
      if (++failures >= (options.maxConnectionFailures ?? 6)) throw error;
      await delay(Math.max(pollDelay, Math.min(4000, failures * 600)), signal);
      continue;
    }
    // Completed POST responses are useful immediately; do not wait or restart.
    if (job.status === "complete" && job.result !== undefined) return job.result;
    if (job.status === "failed") {
      const message = job.error || "后台生成失败";
      const retries = options.restartFailed ? Math.max(1, options.retryFailed ?? 0) : options.retryFailed ?? 2;
      if (submissions < retries && (options.restartFailed || retryableDeliveryFailure(message))) {
        submissions++; jobId = "";
      } else throw Object.assign(new Error(message), { name: "DeliveryJobFailure" });
    }
    await delay(pollDelay, signal);
  }
  throw signal.reason || new DOMException("Aborted", "AbortError");
}

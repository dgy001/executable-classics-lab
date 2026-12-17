import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CachedResponse, OfficialQueryTask } from "./types.ts";

function stableParams(params: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)));
}

const sensitiveKeys = new Set(["access_token", "api_key", "apikey", "authorization", "key", "secret", "token"]);

function redactString(value: string, sensitiveValues: string[]): string {
  let redacted = value.replace(/([?&](?:access_token|api_key|apikey|authorization|key|secret|token)=)[^&#\s]*/gi, "$1[REDACTED]");
  for (const sensitive of sensitiveValues) {
    if (!sensitive) continue;
    const formEncoded = new URLSearchParams({ value: sensitive }).toString().slice("value=".length);
    const variants = new Set([sensitive, encodeURIComponent(sensitive), formEncoded]);
    for (const variant of variants) {
      if (variant) redacted = redacted.replaceAll(variant, "[REDACTED]");
    }
  }
  return redacted;
}

export function redactSensitivePayload(value: unknown, sensitiveValues: string[] = [], ancestors = new WeakSet<object>()): unknown {
  if (typeof value === "string") return redactString(value, sensitiveValues);
  if (value === null || typeof value !== "object") return value;
  if (ancestors.has(value)) return "[REDACTED_CYCLE]";
  ancestors.add(value);
  try {
    if (Array.isArray(value)) return value.map((item) => redactSensitivePayload(item, sensitiveValues, ancestors));
    return Object.fromEntries(Object.entries(value).flatMap(([key, item]) => {
      if (sensitiveKeys.has(key.toLowerCase())) return [];
      return [[key, redactSensitivePayload(item, sensitiveValues, ancestors)]];
    }));
  } finally {
    ancestors.delete(value);
  }
}

export class SnapshotStore {
  private readonly directory: string;
  private readonly ttlMs: number;
  private readonly now: () => Date;

  constructor(
    directory: string,
    ttlMs: number,
    now: () => Date = () => new Date(),
  ) {
    this.directory = directory;
    this.ttlMs = ttlMs;
    this.now = now;
  }

  private cachePath(task: OfficialQueryTask): string {
    const fingerprint = createHash("sha256")
      .update(JSON.stringify({ endpoint: task.endpoint, params: stableParams(task.params) }))
      .digest("hex")
      .slice(0, 24);
    return path.join(this.directory, `${task.dataset}-${fingerprint}.json`);
  }

  async get(task: OfficialQueryTask): Promise<CachedResponse | undefined> {
    try {
      const cached = JSON.parse(await readFile(this.cachePath(task), "utf8")) as CachedResponse;
      const age = this.now().getTime() - Date.parse(cached.capturedAt);
      if (!Number.isFinite(age) || age < 0 || age > this.ttlMs) return undefined;
      return cached;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ENOENT") return undefined;
      throw error;
    }
  }

  async set(task: OfficialQueryTask, payload: unknown, sensitiveValues: string[] = []): Promise<void> {
    await mkdir(this.directory, { recursive: true });
    const target = this.cachePath(task);
    const temporary = `${target}.tmp`;
    const cached: CachedResponse = {
      schemaVersion: "1.0.0",
      capturedAt: this.now().toISOString(),
      endpoint: task.endpoint,
      params: stableParams(task.params),
      payload: redactSensitivePayload(payload, sensitiveValues),
    };
    await writeFile(temporary, `${JSON.stringify(cached, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await rename(temporary, target);
  }
}

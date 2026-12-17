import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  sceneFingerprint,
  validateWorkspaceId,
  validateWorkspaceSnapshot,
  validateWorkspaceState,
  WorkspaceValidationError,
  WORKSPACE_SCHEMA_VERSION,
} from "../src/workspace.ts";
import type { WorkspaceSnapshot, WorkspaceState } from "../src/workspace.ts";

export class WorkspaceStoreError extends Error {
  readonly code: "NOT_FOUND" | "REVISION_CONFLICT" | "CORRUPT_SNAPSHOT" | "INCOMPATIBLE_SNAPSHOT";
  readonly currentRevision?: number;

  constructor(
    code: "NOT_FOUND" | "REVISION_CONFLICT" | "CORRUPT_SNAPSHOT" | "INCOMPATIBLE_SNAPSHOT",
    message: string,
    currentRevision?: number,
  ) {
    super(message);
    this.name = "WorkspaceStoreError";
    this.code = code;
    this.currentRevision = currentRevision;
  }
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, nested]) => [key, canonicalize(nested)]),
  );
}

function checksumFor(snapshot: Omit<WorkspaceSnapshot, "checksum">): string {
  return createHash("sha256").update(JSON.stringify(canonicalize(snapshot))).digest("hex");
}

export class WorkspaceStore {
  private readonly directory: string;
  private readonly now: () => Date;
  private readonly locks = new Map<string, Promise<void>>();

  constructor(directory: string, now: () => Date = () => new Date()) {
    this.directory = directory;
    this.now = now;
  }

  private workspacePath(workspaceId: string): string {
    return path.join(this.directory, `${validateWorkspaceId(workspaceId)}.json`);
  }

  private async locked<T>(workspaceId: string, run: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(workspaceId) ?? Promise.resolve();
    let release = (): void => undefined;
    const current = new Promise<void>((resolve) => { release = resolve; });
    const queued = previous.then(() => current);
    this.locks.set(workspaceId, queued);
    await previous;
    try {
      return await run();
    } finally {
      release();
      if (this.locks.get(workspaceId) === queued) this.locks.delete(workspaceId);
    }
  }

  private async readValidated(workspaceId: string): Promise<WorkspaceSnapshot | undefined> {
    let raw: string;
    try {
      raw = await readFile(this.workspacePath(workspaceId), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
    try {
      const candidate = validateWorkspaceSnapshot(JSON.parse(raw) as unknown, workspaceId);
      const { checksum, ...unsigned } = candidate;
      if (checksumFor(unsigned) !== checksum) throw new Error("checksum mismatch");
      return candidate;
    } catch (error) {
      const incompatible = error instanceof WorkspaceValidationError && error.code === "UNSUPPORTED_WORKSPACE_SCHEMA";
      throw new WorkspaceStoreError(
        incompatible ? "INCOMPATIBLE_SNAPSHOT" : "CORRUPT_SNAPSHOT",
        incompatible
          ? "工作区账本使用旧版证据规则；为避免恢复过期裁定，已拒绝载入。请确认后重置账本。"
          : error instanceof Error ? `工作区账本校验失败：${error.message}` : "工作区账本校验失败。",
      );
    }
  }

  async load(workspaceId: string): Promise<WorkspaceSnapshot> {
    const snapshot = await this.readValidated(workspaceId);
    if (!snapshot) throw new WorkspaceStoreError("NOT_FOUND", "工作区账本尚未创建。");
    return snapshot;
  }

  async save(workspaceId: string, expectedRevision: number | null, value: unknown): Promise<WorkspaceSnapshot> {
    validateWorkspaceId(workspaceId);
    const state = validateWorkspaceState(value);
    return this.locked(workspaceId, async () => {
      const current = await this.readValidated(workspaceId);
      const currentRevision = current?.revision ?? null;
      if (expectedRevision !== currentRevision) {
        throw new WorkspaceStoreError(
          "REVISION_CONFLICT",
          "服务器上已有更新版本；当前标签页没有覆盖它。",
          current?.revision,
        );
      }
      const unsigned: Omit<WorkspaceSnapshot, "checksum"> = {
        schemaVersion: WORKSPACE_SCHEMA_VERSION,
        workspaceId,
        revision: (current?.revision ?? 0) + 1,
        savedAt: this.now().toISOString(),
        sceneFingerprint: sceneFingerprint(state),
        state: state as WorkspaceState,
      };
      const snapshot: WorkspaceSnapshot = { ...unsigned, checksum: checksumFor(unsigned) };
      await mkdir(this.directory, { recursive: true, mode: 0o700 });
      const target = this.workspacePath(workspaceId);
      const temporary = `${target}.${process.pid}.${randomUUID()}.tmp`;
      try {
        await writeFile(temporary, `${JSON.stringify(snapshot, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
        await rename(temporary, target);
      } catch (error) {
        try {
          await unlink(temporary);
        } catch (cleanupError) {
          if ((cleanupError as NodeJS.ErrnoException).code !== "ENOENT") throw cleanupError;
        }
        throw error;
      }
      return snapshot;
    });
  }

  async delete(workspaceId: string): Promise<boolean> {
    validateWorkspaceId(workspaceId);
    return this.locked(workspaceId, async () => {
      try {
        await unlink(this.workspacePath(workspaceId));
        return true;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
        throw error;
      }
    });
  }
}

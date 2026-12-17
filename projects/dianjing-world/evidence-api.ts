import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";

const maxSnapshotBytes = 1_048_576;
const snapshotKeys = new Set([
  "savedAt", "currentQuery", "story", "storyCompiled", "storyCompileStatus", "storyCompileError", "sceneImageStatus", "sceneImageError", "shadowFlowError", "bookFlowError", "singleFlowStatus", "shadowFlowStatus", "shadowPlay", "shadowAssetProgress",
  "shadowJobId", "shadowWorkflowMessage", "bookFlowStatus", "bookFlowProgress", "bookFlowMessage", "bookJobId", "bookFlowStage", "bookSourceFound", "firstFinished",
  "bookArtifacts", "bookArtifactTotal", "bookRuleCount", "bookCacheHit", "bookSourceQuotes", "returnPage", "generationStartedAt",
  "shlReferenceStatus", "shlReference", "sourceResolutionStatus", "sourceResolution", "sourceConfirmationStatus", "liveAssetRunId", "liveAssetManifest",
  "orchestrationTaskId", "goldenExampleMode", "visitedModes", "evidenceReadOnly", "evidenceShareId",
]);
type RecordValue = Record<string, unknown>;
function object(value: unknown): value is RecordValue { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
function text(value: unknown): value is string { return typeof value === "string"; }
function strings(value: unknown): boolean { return Array.isArray(value) && value.every(text); }
function requireFields(value: RecordValue, keys: string[]): void {
  if (keys.some(key => !text(value[key]))) throw new Error("卷宗缺少必要文字字段");
}
function ensureSafeValues(value: unknown, depth = 0): void {
  if (depth > 24) throw new Error("卷宗层级过深");
  if (Array.isArray(value)) { if (value.length > 2_000) throw new Error("卷宗条目过多"); value.forEach(item => ensureSafeValues(item, depth + 1)); return; }
  if (!object(value)) return;
  for (const [key, item] of Object.entries(value)) {
    if (["__proto__", "prototype", "constructor"].includes(key) || /^(api[_-]?key|authorization|password|secret|access[_-]?token)$/i.test(key)) throw new Error("卷宗包含不允许公开的字段");
    if (/url$/i.test(key) && item !== undefined && typeof item !== "string") throw new Error("卷宗链接必须是文字");
    if (/url$/i.test(key) && typeof item === "string" && item && !/^(https?:\/\/|\/(?!\/)|[a-z0-9][a-z0-9_./?%=&:#-]*$)/i.test(item)) throw new Error("卷宗包含无效链接");
    if (/url$/i.test(key) && typeof item === "string" && /^(javascript|data|file|vbscript):/i.test(item)) throw new Error("卷宗包含无效链接");
    ensureSafeValues(item, depth + 1);
  }
}
function validatedSnapshot(value: unknown): RecordValue {
  if (!object(value) || !object(value.story) || !text(value.currentQuery) || !value.currentQuery.trim() || value.currentQuery.length > 20_000) throw new Error("卷宗内容不完整");
  if (Object.keys(value).some(key => !snapshotKeys.has(key))) throw new Error("卷宗包含未知字段");
  for (const key of ["sceneImageError", "shadowFlowError", "bookFlowError", "storyCompileError", "shadowJobId", "shadowWorkflowMessage"]) if (value[key] !== undefined && !text(value[key])) throw new Error("卷宗进度文字无效");
  if (value.storyCompiled !== undefined && typeof value.storyCompiled !== "boolean") throw new Error("故事整理状态无效");
  if (value.storyCompileStatus !== undefined && !["idle", "loading", "ready", "error"].includes(String(value.storyCompileStatus))) throw new Error("故事整理进度无效");
  const story = value.story;
  requireFields(story, ["query", "title", "era", "source", "sourceExcerpt", "experienceMode", "dramaticEngine", "emotionalCore", "premise", "sceneTitle", "sceneMoment", "sceneRationale", "aftermath", "artwork", "imagePrompt", "motionPreset", "generatedBy"]);
  if (!["prologue", "epilogue", "observations"].every(key => strings(story[key])) || !Array.isArray(story.roles)) throw new Error("卷宗故事结构不完整");
  for (const role of story.roles) {
    if (!object(role) || !strings(role.known) || !Array.isArray(role.relations)) throw new Error("卷宗人物结构不完整");
    requireFields(role, ["id", "name", "identity", "anchorType", "anchorLabel", "hears", "intent", "misbelief", "momentPrompt", "momentReveal", "sourceAction", "sourceActionPlain", "choiceLabel", "choiceResult"]);
    if (typeof role.x !== "number" || typeof role.y !== "number") throw new Error("卷宗人物位置无效");
    for (const relation of role.relations) { if (!object(relation)) throw new Error("卷宗关系无效"); requireFields(relation, ["targetId", "label"]); }
  }
  for (const key of ["sceneImageStatus", "singleFlowStatus", "shadowFlowStatus", "bookFlowStatus", "shlReferenceStatus", "sourceResolutionStatus"]) {
    if (!["idle", "loading", "ready", "error"].includes(String(value[key]))) throw new Error("卷宗状态无效");
  }
  if (!["idle", "resolving", "pending", "confirmed"].includes(String(value.sourceConfirmationStatus))) throw new Error("卷宗原典状态无效");
  if (!Array.isArray(value.visitedModes) || value.visitedModes.some(mode => !["single", "shadow", "book"].includes(String(mode)))) throw new Error("卷宗体验记录无效");
  if (!Array.isArray(value.bookArtifacts) || !strings(value.bookSourceQuotes)) throw new Error("卷宗素材记录无效");
  for (const artifact of value.bookArtifacts) { if (!object(artifact)) throw new Error("卷宗素材无效"); requireFields(artifact, ["id", "kind", "label", "fileName", "previewUrl", "createdAt"]); }
  for (const resolution of [value.sourceResolution, story.sourceResolution]) if (resolution !== undefined) {
    if (!object(resolution)) throw new Error("卷宗原典无效"); requireFields(resolution, ["inputKind", "title", "work", "canonicalText", "recognition", "confidence"]);
  }
  if (value.shadowPlay !== undefined) {
    const shadow = value.shadowPlay;
    if (!object(shadow) || !Array.isArray(shadow.roles) || !Array.isArray(shadow.scenes)) throw new Error("皮影卷宗无效");
    requireFields(shadow, ["query", "title", "era", "source"]);
    for (const role of shadow.roles) { if (!object(role)) throw new Error("皮影人物无效"); requireFields(role, ["id", "name", "identity", "skinUrl"]); }
    for (const scene of shadow.scenes) { if (!object(scene) || !Array.isArray(scene.roles)) throw new Error("皮影场景无效"); requireFields(scene, ["title", "plain", "source", "backgroundUrl"]); for (const role of scene.roles) { if (!object(role)) throw new Error("皮影动作无效"); requireFields(role, ["id", "action"]); } }
  }
  for (const reference of [value.shlReference, story.officialReference]) if (reference !== undefined) {
    if (!object(reference)) throw new Error("馆藏记录无效");
    requireFields(reference, ["provider", "dataset", "query", "referenceUrl"]);
    if (!strings(reference.highlights) || reference.records !== undefined && !Array.isArray(reference.records) || reference.queries !== undefined && !Array.isArray(reference.queries)) throw new Error("馆藏列表无效");
    for (const record of Array.isArray(reference.records) ? reference.records : []) { if (!object(record)) throw new Error("馆藏条目无效"); requireFields(record, ["id", "kind", "dataset", "title", "description", "url", "matchedBy", "freshness"]); }
    for (const query of Array.isArray(reference.queries) ? reference.queries : []) { if (!object(query)) throw new Error("馆藏查询无效"); requireFields(query, ["endpoint", "dataset", "query", "status"]); }
  }
  if (value.liveAssetManifest !== undefined) {
    if (!object(value.liveAssetManifest) || !Array.isArray(value.liveAssetManifest.receipts)) throw new Error("活画回执无效");
    for (const receipt of value.liveAssetManifest.receipts) { if (!object(receipt)) throw new Error("活画回执无效"); requireFields(receipt, ["id", "kind", "label", "fileName", "arrivedAt", "sha256", "summary", "origin"]); }
  }
  if (value.shadowAssetProgress !== undefined) {
    if (!object(value.shadowAssetProgress) || !Array.isArray(value.shadowAssetProgress.arrivals)) throw new Error("皮影回执无效");
    for (const key of ["roles", "backgrounds", "props", "motion"]) { const count = value.shadowAssetProgress[key]; if (!object(count) || typeof count.completed !== "number" || typeof count.total !== "number") throw new Error("皮影回执计数无效"); }
    for (const arrival of value.shadowAssetProgress.arrivals) { if (!object(arrival)) throw new Error("皮影回执无效"); requireFields(arrival, ["id", "kind", "label", "fileName", "arrivedAt", "origin"]); }
  }
  ensureSafeValues(value);
  return { ...value, savedAt: Date.now(), evidenceReadOnly: true, evidenceShareId: "" };
}
function send(response: ServerResponse, status: number, body: unknown): void {
  response.statusCode = status;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", "no-store");
  response.setHeader("x-content-type-options", "nosniff");
  response.end(JSON.stringify(body));
}
/** Immutable public dossiers contain only already-public story output and catalogue references. */
export async function handleEvidenceApi(request: IncomingMessage, response: ServerResponse, pathname: string, storageDirectory: string): Promise<boolean> {
  if (pathname !== "/api/evidence" && !pathname.startsWith("/api/evidence/")) return false;
  if (request.method === "POST" && pathname === "/api/evidence") {
    try {
      if (Number(request.headers["content-length"] || 0) > maxSnapshotBytes) { send(response, 413, { error: "卷宗超过大小限制" }); request.resume(); return true; }
      const chunks: Buffer[] = []; let length = 0;
      for await (const chunk of request) { const buffer = Buffer.from(chunk); length += buffer.length; if (length > maxSnapshotBytes) { send(response, 413, { error: "卷宗超过大小限制" }); request.resume(); return true; } chunks.push(buffer); }
      const payload = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { snapshot?: unknown };
      const snapshot = validatedSnapshot(payload.snapshot);
      const id = randomBytes(16).toString("hex");
      await mkdir(storageDirectory, { recursive: true });
      await writeFile(join(storageDirectory, `${id}.json`), JSON.stringify({ schemaVersion: "1.0.0", id, savedAt: new Date().toISOString(), snapshot }), { flag: "wx", mode: 0o600 });
      send(response, 201, { id });
    } catch (error) { send(response, 400, { error: error instanceof Error && !(error instanceof SyntaxError) ? error.message : "卷宗格式无效" }); }
    return true;
  }
  const match = pathname.match(/^\/api\/evidence\/([a-f0-9]{32})$/);
  if (request.method === "GET" && match) {
    try { send(response, 200, JSON.parse(await readFile(join(storageDirectory, `${match[1]}.json`), "utf8"))); }
    catch { send(response, 404, { error: "未找到这份卷宗，请检查分享链接" }); }
    return true;
  }
  send(response, 404, { error: "卷宗网址无效" });
  return true;
}

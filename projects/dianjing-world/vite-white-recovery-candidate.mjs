// dianjing-world/evidence-api.ts
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
var maxSnapshotBytes = 1048576;
var snapshotKeys = /* @__PURE__ */ new Set([
  "savedAt",
  "currentQuery",
  "story",
  "storyCompiled",
  "storyCompileStatus",
  "storyCompileError",
  "sceneImageStatus",
  "sceneImageError",
  "shadowFlowError",
  "bookFlowError",
  "singleFlowStatus",
  "shadowFlowStatus",
  "shadowPlay",
  "shadowAssetProgress",
  "shadowJobId",
  "shadowWorkflowMessage",
  "bookFlowStatus",
  "bookFlowProgress",
  "bookFlowMessage",
  "bookJobId",
  "bookFlowStage",
  "bookSourceFound",
  "firstFinished",
  "bookArtifacts",
  "bookArtifactTotal",
  "bookRuleCount",
  "bookCacheHit",
  "bookSourceQuotes",
  "returnPage",
  "generationStartedAt",
  "shlReferenceStatus",
  "shlReference",
  "sourceResolutionStatus",
  "sourceResolution",
  "sourceConfirmationStatus",
  "liveAssetRunId",
  "liveAssetManifest",
  "orchestrationTaskId",
  "goldenExampleMode",
  "visitedModes",
  "evidenceReadOnly",
  "evidenceShareId"
]);
function object(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function text(value) {
  return typeof value === "string";
}
function strings(value) {
  return Array.isArray(value) && value.every(text);
}
function requireFields(value, keys) {
  if (keys.some((key) => !text(value[key]))) throw new Error("\u5377\u5B97\u7F3A\u5C11\u5FC5\u8981\u6587\u5B57\u5B57\u6BB5");
}
function ensureSafeValues(value, depth = 0) {
  if (depth > 24) throw new Error("\u5377\u5B97\u5C42\u7EA7\u8FC7\u6DF1");
  if (Array.isArray(value)) {
    if (value.length > 2e3) throw new Error("\u5377\u5B97\u6761\u76EE\u8FC7\u591A");
    value.forEach((item) => ensureSafeValues(item, depth + 1));
    return;
  }
  if (!object(value)) return;
  for (const [key, item] of Object.entries(value)) {
    if (["__proto__", "prototype", "constructor"].includes(key) || /^(api[_-]?key|authorization|password|secret|access[_-]?token)$/i.test(key)) throw new Error("\u5377\u5B97\u5305\u542B\u4E0D\u5141\u8BB8\u516C\u5F00\u7684\u5B57\u6BB5");
    if (/url$/i.test(key) && item !== void 0 && typeof item !== "string") throw new Error("\u5377\u5B97\u94FE\u63A5\u5FC5\u987B\u662F\u6587\u5B57");
    if (/url$/i.test(key) && typeof item === "string" && item && !/^(https?:\/\/|\/(?!\/)|[a-z0-9][a-z0-9_./?%=&:#-]*$)/i.test(item)) throw new Error("\u5377\u5B97\u5305\u542B\u65E0\u6548\u94FE\u63A5");
    if (/url$/i.test(key) && typeof item === "string" && /^(javascript|data|file|vbscript):/i.test(item)) throw new Error("\u5377\u5B97\u5305\u542B\u65E0\u6548\u94FE\u63A5");
    ensureSafeValues(item, depth + 1);
  }
}
function validatedSnapshot(value) {
  if (!object(value) || !object(value.story) || !text(value.currentQuery) || !value.currentQuery.trim() || value.currentQuery.length > 2e4) throw new Error("\u5377\u5B97\u5185\u5BB9\u4E0D\u5B8C\u6574");
  if (Object.keys(value).some((key) => !snapshotKeys.has(key))) throw new Error("\u5377\u5B97\u5305\u542B\u672A\u77E5\u5B57\u6BB5");
  for (const key of ["sceneImageError", "shadowFlowError", "bookFlowError", "storyCompileError", "shadowJobId", "shadowWorkflowMessage"]) if (value[key] !== void 0 && !text(value[key])) throw new Error("\u5377\u5B97\u8FDB\u5EA6\u6587\u5B57\u65E0\u6548");
  if (value.storyCompiled !== void 0 && typeof value.storyCompiled !== "boolean") throw new Error("\u6545\u4E8B\u6574\u7406\u72B6\u6001\u65E0\u6548");
  if (value.storyCompileStatus !== void 0 && !["idle", "loading", "ready", "error"].includes(String(value.storyCompileStatus))) throw new Error("\u6545\u4E8B\u6574\u7406\u8FDB\u5EA6\u65E0\u6548");
  const story = value.story;
  requireFields(story, ["query", "title", "era", "source", "sourceExcerpt", "experienceMode", "dramaticEngine", "emotionalCore", "premise", "sceneTitle", "sceneMoment", "sceneRationale", "aftermath", "artwork", "imagePrompt", "motionPreset", "generatedBy"]);
  if (!["prologue", "epilogue", "observations"].every((key) => strings(story[key])) || !Array.isArray(story.roles)) throw new Error("\u5377\u5B97\u6545\u4E8B\u7ED3\u6784\u4E0D\u5B8C\u6574");
  for (const role of story.roles) {
    if (!object(role) || !strings(role.known) || !Array.isArray(role.relations)) throw new Error("\u5377\u5B97\u4EBA\u7269\u7ED3\u6784\u4E0D\u5B8C\u6574");
    requireFields(role, ["id", "name", "identity", "anchorType", "anchorLabel", "hears", "intent", "misbelief", "momentPrompt", "momentReveal", "sourceAction", "sourceActionPlain", "choiceLabel", "choiceResult"]);
    if (typeof role.x !== "number" || typeof role.y !== "number") throw new Error("\u5377\u5B97\u4EBA\u7269\u4F4D\u7F6E\u65E0\u6548");
    for (const relation of role.relations) {
      if (!object(relation)) throw new Error("\u5377\u5B97\u5173\u7CFB\u65E0\u6548");
      requireFields(relation, ["targetId", "label"]);
    }
  }
  for (const key of ["sceneImageStatus", "singleFlowStatus", "shadowFlowStatus", "bookFlowStatus", "shlReferenceStatus", "sourceResolutionStatus"]) {
    if (!["idle", "loading", "ready", "error"].includes(String(value[key]))) throw new Error("\u5377\u5B97\u72B6\u6001\u65E0\u6548");
  }
  if (!["idle", "resolving", "pending", "confirmed"].includes(String(value.sourceConfirmationStatus))) throw new Error("\u5377\u5B97\u539F\u5178\u72B6\u6001\u65E0\u6548");
  if (!Array.isArray(value.visitedModes) || value.visitedModes.some((mode) => !["single", "shadow", "book"].includes(String(mode)))) throw new Error("\u5377\u5B97\u4F53\u9A8C\u8BB0\u5F55\u65E0\u6548");
  if (!Array.isArray(value.bookArtifacts) || !strings(value.bookSourceQuotes)) throw new Error("\u5377\u5B97\u7D20\u6750\u8BB0\u5F55\u65E0\u6548");
  for (const artifact of value.bookArtifacts) {
    if (!object(artifact)) throw new Error("\u5377\u5B97\u7D20\u6750\u65E0\u6548");
    requireFields(artifact, ["id", "kind", "label", "fileName", "previewUrl", "createdAt"]);
  }
  for (const resolution of [value.sourceResolution, story.sourceResolution]) if (resolution !== void 0) {
    if (!object(resolution)) throw new Error("\u5377\u5B97\u539F\u5178\u65E0\u6548");
    requireFields(resolution, ["inputKind", "title", "work", "canonicalText", "recognition", "confidence"]);
  }
  if (value.shadowPlay !== void 0) {
    const shadow = value.shadowPlay;
    if (!object(shadow) || !Array.isArray(shadow.roles) || !Array.isArray(shadow.scenes)) throw new Error("\u76AE\u5F71\u5377\u5B97\u65E0\u6548");
    requireFields(shadow, ["query", "title", "era", "source"]);
    for (const role of shadow.roles) {
      if (!object(role)) throw new Error("\u76AE\u5F71\u4EBA\u7269\u65E0\u6548");
      requireFields(role, ["id", "name", "identity", "skinUrl"]);
    }
    for (const scene of shadow.scenes) {
      if (!object(scene) || !Array.isArray(scene.roles)) throw new Error("\u76AE\u5F71\u573A\u666F\u65E0\u6548");
      requireFields(scene, ["title", "plain", "source", "backgroundUrl"]);
      for (const role of scene.roles) {
        if (!object(role)) throw new Error("\u76AE\u5F71\u52A8\u4F5C\u65E0\u6548");
        requireFields(role, ["id", "action"]);
      }
    }
  }
  for (const reference of [value.shlReference, story.officialReference]) if (reference !== void 0) {
    if (!object(reference)) throw new Error("\u9986\u85CF\u8BB0\u5F55\u65E0\u6548");
    requireFields(reference, ["provider", "dataset", "query", "referenceUrl"]);
    if (!strings(reference.highlights) || reference.records !== void 0 && !Array.isArray(reference.records) || reference.queries !== void 0 && !Array.isArray(reference.queries)) throw new Error("\u9986\u85CF\u5217\u8868\u65E0\u6548");
    for (const record of Array.isArray(reference.records) ? reference.records : []) {
      if (!object(record)) throw new Error("\u9986\u85CF\u6761\u76EE\u65E0\u6548");
      requireFields(record, ["id", "kind", "dataset", "title", "description", "url", "matchedBy", "freshness"]);
    }
    for (const query of Array.isArray(reference.queries) ? reference.queries : []) {
      if (!object(query)) throw new Error("\u9986\u85CF\u67E5\u8BE2\u65E0\u6548");
      requireFields(query, ["endpoint", "dataset", "query", "status"]);
    }
  }
  if (value.liveAssetManifest !== void 0) {
    if (!object(value.liveAssetManifest) || !Array.isArray(value.liveAssetManifest.receipts)) throw new Error("\u6D3B\u753B\u56DE\u6267\u65E0\u6548");
    for (const receipt of value.liveAssetManifest.receipts) {
      if (!object(receipt)) throw new Error("\u6D3B\u753B\u56DE\u6267\u65E0\u6548");
      requireFields(receipt, ["id", "kind", "label", "fileName", "arrivedAt", "sha256", "summary", "origin"]);
    }
  }
  if (value.shadowAssetProgress !== void 0) {
    if (!object(value.shadowAssetProgress) || !Array.isArray(value.shadowAssetProgress.arrivals)) throw new Error("\u76AE\u5F71\u56DE\u6267\u65E0\u6548");
    for (const key of ["roles", "backgrounds", "props", "motion"]) {
      const count = value.shadowAssetProgress[key];
      if (!object(count) || typeof count.completed !== "number" || typeof count.total !== "number") throw new Error("\u76AE\u5F71\u56DE\u6267\u8BA1\u6570\u65E0\u6548");
    }
    for (const arrival of value.shadowAssetProgress.arrivals) {
      if (!object(arrival)) throw new Error("\u76AE\u5F71\u56DE\u6267\u65E0\u6548");
      requireFields(arrival, ["id", "kind", "label", "fileName", "arrivedAt", "origin"]);
    }
  }
  ensureSafeValues(value);
  return { ...value, savedAt: Date.now(), evidenceReadOnly: true, evidenceShareId: "" };
}
function send(response, status, body) {
  response.statusCode = status;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", "no-store");
  response.setHeader("x-content-type-options", "nosniff");
  response.end(JSON.stringify(body));
}
async function handleEvidenceApi(request, response, pathname, storageDirectory) {
  if (pathname !== "/api/evidence" && !pathname.startsWith("/api/evidence/")) return false;
  if (request.method === "POST" && pathname === "/api/evidence") {
    try {
      if (Number(request.headers["content-length"] || 0) > maxSnapshotBytes) {
        send(response, 413, { error: "\u5377\u5B97\u8D85\u8FC7\u5927\u5C0F\u9650\u5236" });
        request.resume();
        return true;
      }
      const chunks = [];
      let length = 0;
      for await (const chunk of request) {
        const buffer = Buffer.from(chunk);
        length += buffer.length;
        if (length > maxSnapshotBytes) {
          send(response, 413, { error: "\u5377\u5B97\u8D85\u8FC7\u5927\u5C0F\u9650\u5236" });
          request.resume();
          return true;
        }
        chunks.push(buffer);
      }
      const payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      const snapshot = validatedSnapshot(payload.snapshot);
      const id = randomBytes(16).toString("hex");
      await mkdir(storageDirectory, { recursive: true });
      await writeFile(join(storageDirectory, `${id}.json`), JSON.stringify({ schemaVersion: "1.0.0", id, savedAt: (/* @__PURE__ */ new Date()).toISOString(), snapshot }), { flag: "wx", mode: 384 });
      send(response, 201, { id });
    } catch (error) {
      send(response, 400, { error: error instanceof Error && !(error instanceof SyntaxError) ? error.message : "\u5377\u5B97\u683C\u5F0F\u65E0\u6548" });
    }
    return true;
  }
  const match = pathname.match(/^\/api\/evidence\/([a-f0-9]{32})$/);
  if (request.method === "GET" && match) {
    try {
      send(response, 200, JSON.parse(await readFile(join(storageDirectory, `${match[1]}.json`), "utf8")));
    } catch {
      send(response, 404, { error: "\u672A\u627E\u5230\u8FD9\u4EFD\u5377\u5B97\uFF0C\u8BF7\u68C0\u67E5\u5206\u4EAB\u94FE\u63A5" });
    }
    return true;
  }
  send(response, 404, { error: "\u5377\u5B97\u7F51\u5740\u65E0\u6548" });
  return true;
}

// dianjing-world/shadow-workflow/skin-alignment.ts
import sharp from "sharp";
async function alignSkinToRig(bytes, manifest) {
  const { width, height } = manifest.canvas;
  const normalized = await sharp(bytes).resize(width, height, { fit: "fill" }).ensureAlpha().png().toBuffer();
  const raw = await sharp(normalized).raw().toBuffer();
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (raw[(y * width + x) * 4 + 3] === 0) continue;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  if (maxX < 0) return { bytes };
  const ratio = Math.min(192 / width, 192 / height, 1);
  const w = Math.round(width * ratio), h = Math.round(height * ratio);
  const svg = `<svg width="${width}" height="${height}">${manifest.parts.map((p) => `<g fill="white"${p.transform ? ` transform="${p.transform}"` : ""}>${p.maskSvg}</g>`).join("")}</svg>`;
  const rig = await sharp(Buffer.from(svg)).resize(w, h).ensureAlpha().raw().toBuffer();
  const skin = await sharp(normalized).resize(w, h).ensureAlpha().raw().toBuffer();
  const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  let rigArea = 0;
  for (let i = 0; i < a.length; i++) {
    a[i] = Number(skin[i * 4 + 3] > 40);
    b[i] = Number(rig[i * 4 + 3] > 40);
    rigArea += b[i];
  }
  if (!rigArea) return { bytes };
  const score = (sx, sy, dx, dy) => {
    const tx = dx * width / w, ty = dy * height / h;
    if (minX * sx + tx < 1 || minY * sy + ty < 1 || (maxX + 1) * sx + tx > width - 1 || (maxY + 1) * sy + ty > height - 1) return 0;
    let both = 0, area = 0;
    for (let y = 0; y < h; y++) {
      const yy = Math.round((y - dy) / sy);
      if (yy < 0 || yy >= h) continue;
      for (let x = 0; x < w; x++) {
        const xx = Math.round((x - dx) / sx);
        if (xx < 0 || xx >= w || !a[yy * w + xx]) continue;
        area++;
        both += b[y * w + x];
      }
    }
    return 2 * both / (area + rigArea);
  };
  let best = { sx: 1, sy: 1, dx: 0, dy: 0, score: score(1, 1, 0, 0) };
  const before = best.score;
  for (const [step, move, range, distance] of [[0.04, 3, 0.16, 15], [0.01, 1, 0.04, 3]]) {
    const base = { ...best }, steps = Math.round(range / step);
    for (let ix = -steps; ix <= steps; ix++) for (let iy = -steps; iy <= steps; iy++) {
      const sx = base.sx + ix * step, sy = base.sy + iy * step;
      for (let dx = -distance; dx <= distance; dx += move) for (let dy = -distance; dy <= distance; dy += move) {
        const x = base.dx + dx, y = base.dy + dy, value = score(sx, sy, x, y);
        if (value > best.score) best = { sx, sy, dx: x, dy: y, score: value };
      }
    }
  }
  if (best.score < before + 0.03) return { bytes };
  const targetWidth = Math.round(width * best.sx), targetHeight = Math.round(height * best.sy);
  const offsetX = Math.round(best.dx * width / w), offsetY = Math.round(best.dy * height / h);
  const left = Math.max(0, -offsetX), top = Math.max(0, -offsetY);
  const patch = await sharp(normalized).resize(targetWidth, targetHeight, { fit: "fill" }).extract({ left, top, width: Math.min(targetWidth - left, width - Math.max(0, offsetX)), height: Math.min(targetHeight - top, height - Math.max(0, offsetY)) }).png().toBuffer();
  const fitted = await sharp({ create: { width, height, channels: 4, background: "#00000000" } }).composite([{ input: patch, left: Math.max(0, offsetX), top: Math.max(0, offsetY) }]).png().toBuffer();
  return { bytes: fitted, alignment: { scaleX: best.sx, scaleY: best.sy, offsetX, offsetY, overlapBefore: before, overlapAfter: best.score } };
}

// dianjing-world/shadow-workflow/rig-motion.ts
function rigPartMotionFactor(part, parent) {
  if (!parent || parent.legacyJoint !== part.legacyJoint) return 1;
  return ["front", "rear", "tail", "ll", "rl"].includes(part.legacyJoint) ? -0.72 : 0;
}
function resolveRigChannelBindings(parts, channel) {
  if (channel === "root") return [];
  const byId = new Map(parts.map((part) => [part.id, part]));
  const channelParts = parts.filter((part) => part.legacyJoint === channel);
  if (!channelParts.length) return parts.filter((part) => part.id === channel || part.jointId === channel).map((part) => ({ partId: part.id, factor: 1 }));
  return channelParts.map((part) => ({ partId: part.id, factor: rigPartMotionFactor(part, part.parentId ? byId.get(part.parentId) : void 0) }));
}

// dianjing-world/shadow-workflow/stage-scales.ts
var STAGE_DIRECTION_VERSION = "shared-scale-prop-release-and-contact-v2";
function applySharedStageScales(director, scales) {
  const pairs = new Set(director.scenes.flatMap((scene) => scene.cast.map((actor) => `${scene.settingId}:${actor.roleId}`)));
  const values = new Map(scales.map((entry) => [`${entry.settingId}:${entry.roleId}`, entry.size]));
  if (values.size !== scales.length || values.size !== pairs.size || [...pairs].some((key) => !values.has(key))) throw new Error("\u89D2\u8272\u6BD4\u4F8B\u8868\u6CA1\u6709\u4E00\u4E00\u5BF9\u5E94\u5B9E\u9645\u51FA\u573A\u4EBA\u7269");
  if (scales.some(({ size }) => !Number.isFinite(size) || size <= 0 || size > 100)) throw new Error("\u89D2\u8272\u6BD4\u4F8B\u8D85\u51FA\u821E\u53F0\u6709\u6548\u8303\u56F4");
  return { ...director, scenes: director.scenes.map((scene) => ({ ...scene, cast: scene.cast.map((actor) => ({ ...actor, size: values.get(`${scene.settingId}:${actor.roleId}`) })) })) };
}
function propReleaseNeeded(prop, phrases) {
  if (prop.attachTo === "stage") return false;
  return phrases.some((phrase) => phrase.propId === prop.id && phrase.action.split(/[。；;]/u).some(
    (sentence) => sentence.includes(prop.name) && /落水|落入|掉入|掉进|掉落|滑落|翻坠|坠入|脱手|扔出|投掷|抛出|放下/u.test(sentence) && !/没有|并未|不曾|不会|不要|不得|避免|防止/u.test(sentence)
  ));
}

// dianjing-world/shadow-workflow/stage-contacts.ts
function validateSceneContacts(contacts, cast, anchors) {
  for (const contact of contacts) {
    if (contact.followerRoleId === contact.targetRoleId || ![contact.followerRoleId, contact.targetRoleId].every((id) => cast.includes(id))) throw new Error("\u63A5\u89E6\u5173\u7CFB\u5FC5\u987B\u5F15\u7528\u672C\u5E55\u4E24\u4E2A\u4E0D\u540C\u7684\u771F\u5B9E\u4EBA\u7269");
    for (const [id, anchor] of [[contact.followerRoleId, contact.followerAnchor], [contact.targetRoleId, contact.targetAnchor]]) {
      if (!anchors.get(id)?.includes(anchor)) throw new Error(`\u63A5\u89E6\u5173\u7CFB\u5F15\u7528\u4E0D\u5B58\u5728\u7684\u8EAB\u4F53\u6302\u70B9 ${id}:${anchor}`);
    }
    if (!Number.isFinite(contact.start) || !Number.isFinite(contact.end) || contact.start < 0 || contact.end > 1 || contact.start >= contact.end) throw new Error("\u63A5\u89E6\u5173\u7CFB\u7684\u65F6\u95F4\u8303\u56F4\u975E\u6CD5");
  }
  const boundaries = [...new Set(contacts.flatMap(({ start, end }) => [start, end]))].sort((a, b) => a - b);
  for (let index = 1; index < boundaries.length; index += 1) {
    const at = (boundaries[index - 1] + boundaries[index]) / 2;
    const active = contacts.filter(({ start, end }) => start <= at && at < end);
    const targets = /* @__PURE__ */ new Map();
    for (const contact of active) {
      if (targets.has(contact.followerRoleId)) throw new Error(`\u4EBA\u7269 ${contact.followerRoleId} \u540C\u65F6\u88AB\u4E24\u5904\u63A5\u89E6\u5173\u7CFB\u62C9\u52A8`);
      targets.set(contact.followerRoleId, contact.targetRoleId);
    }
    for (const role of targets.keys()) {
      const visited = /* @__PURE__ */ new Set();
      let current = role;
      while (current !== void 0) {
        if (visited.has(current)) throw new Error("\u540C\u65F6\u53D1\u751F\u7684\u63A5\u89E6\u5173\u7CFB\u5F62\u6210\u5FAA\u73AF");
        visited.add(current);
        current = targets.get(current);
      }
    }
  }
}

// dianjing-world/shadow-workflow/visual-staging.ts
var VISUAL_STAGING_VERSION = "rendered-stage-direction-v9";
var number = { type: "number" };
var point = { type: "object", properties: { x: number, y: number }, required: ["x", "y"], additionalProperties: false };
var object2 = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
var array = (items) => ({ type: "array", items });
var visualStagingSchema = object2({
  props: array(object2({ propId: { type: "string" }, grip: point, anchors: array(object2({ id: { type: "string" }, point })) })),
  scenes: array(object2({
    sceneIndex: { type: "integer" },
    cameraOverride: { anyOf: [{ type: "null" }, object2({ from: { type: "string" }, to: { type: "string" }, easing: { type: "string" } })] },
    cast: array(object2({ roleId: { type: "string" }, x: number, bottom: number })),
    actorPaths: array(object2({ roleId: { type: "string" }, anchor: { type: "string" }, path: array(object2({ offset: number, x: number, y: number })) })),
    reaches: array(object2({ roleId: { type: "string" }, anchor: { type: "string" }, targetAnchor: { type: ["string", "null"] }, bodyMotion: { type: "string", enum: ["fixed", "horizontal", "free", "locked"] }, start: number, end: number, path: array(object2({ offset: { type: "number", description: "\u6574\u5E55\u65F6\u95F40\u20141\uFF0C\u4E0Ebeats.at\u76F8\u540C\uFF1B\u4E0D\u662Fstart/end\u5185\u90E8\u7684\u5C40\u90E8\u8FDB\u5EA6" }, x: number, y: number })) })),
    props: array(object2({ propId: { type: "string" }, size: number, path: array(object2({ offset: number, x: number, y: number, rotation: number, opacity: number })), clip: { anyOf: [{ type: "null" }, object2({ start: number, end: number, polygon: array(point) })] } })),
    contacts: array(object2({ followerRoleId: { type: "string" }, followerAnchor: { type: "string" }, targetRoleId: { type: "string" }, targetAnchor: { type: "string" }, start: number, end: number })),
    surfaceMarks: array(object2({ id: { type: "string" }, points: array(point), width: number, color: { type: "string" }, start: number, drawEnd: number, end: number })),
    effectOverrides: array(object2({ effectIndex: { type: "integer" }, x: number, y: number, width: number, height: number, clip: { anyOf: [{ type: "null" }, array(point)] } })),
    trackOverrides: array(object2({ roleId: { type: "string" }, joint: { type: "string", enum: ["root", "lu", "lf", "ru", "rf", "ll", "rl", "head", "front", "rear", "tail", "left-hip", "left-knee", "right-hip", "right-knee"] }, frames: array(object2({ offset: number, transform: { type: "string" }, opacity: number })) }))
  }))
});
var visualStagingRepairSchema = object2({ scenes: visualStagingSchema.properties.scenes });
var visualRehearsalReviewSchema = object2({ issues: array(object2({ sceneIndex: { type: "integer" }, problem: { type: "string" }, correction: { type: "string" } })) });
function applyVisualStaging(blueprint, plan, roleAnchors, reachAnchors = roleAnchors, motionChannels) {
  const sameIds = (expected, actual, label) => {
    if (new Set(actual).size !== actual.length || actual.length !== expected.length || expected.some((id) => !actual.includes(id))) throw new Error(`${label}\u5FC5\u987B\u4E00\u4E00\u5BF9\u5E94\u771F\u5B9E\u7D20\u6750`);
  };
  sameIds(blueprint.props.map((p) => p.id), plan.props.map((p) => p.propId), "\u9053\u5177\u51E0\u4F55");
  const anchors = new Map(roleAnchors);
  for (const prop of plan.props) {
    for (const p of [prop.grip, ...prop.anchors.map((a) => a.point)]) if (![p.x, p.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)) throw new Error(`\u9053\u5177 ${prop.propId} \u7684\u6302\u70B9\u8D85\u51FA\u56FE\u7247`);
    const names = prop.anchors.map((a) => a.id);
    if (new Set(names).size !== names.length || names.some((id) => ["body", "grip"].includes(id))) throw new Error("\u9053\u5177\u6302\u70B9\u91CD\u590D");
    anchors.set(prop.propId, ["body", "grip", ...names]);
  }
  sameIds(blueprint.scenes.map((_, i) => String(i)), plan.scenes.map((s) => String(s.sceneIndex)), "\u6392\u6F14\u5206\u5E55");
  for (const stage of plan.scenes) {
    const scene = blueprint.scenes[stage.sceneIndex];
    if (stage.cameraOverride && Object.values(stage.cameraOverride).some((v) => typeof v !== "string" || !v.trim() || /url\(|[{};]/i.test(v))) throw new Error("\u955C\u5934\u4FEE\u6B63\u4E0D\u662F\u6709\u6548\u53D8\u6362");
    sameIds(scene.cast.map((c) => c.roleId), stage.cast.map((c) => c.roleId), "\u6392\u6F14\u4EBA\u7269");
    sameIds(scene.cast.map((c) => c.roleId), (stage.actorPaths || []).map((p) => p.roleId), "\u4EBA\u7269\u821E\u53F0\u8F68\u8FF9");
    sameIds(scene.props, stage.props.map((p) => p.propId), "\u6392\u6F14\u9053\u5177");
    for (const actor of stage.actorPaths) {
      if (!anchors.get(actor.roleId)?.includes(actor.anchor)) throw new Error("\u4EBA\u7269\u821E\u53F0\u8F68\u8FF9\u5F15\u7528\u4E0D\u5B58\u5728\u7684\u8EAB\u4F53\u6302\u70B9");
      if (actor.path.length < 2 || actor.path[0].offset !== 0 || actor.path.at(-1).offset !== 1) throw new Error("\u4EBA\u7269\u821E\u53F0\u8F68\u8FF9\u6CA1\u6709\u8986\u76D6\u6574\u5E55");
      for (let i = 0; i < actor.path.length; i++) {
        const f = actor.path[i];
        if (![f.offset, f.x, f.y].every(Number.isFinite) || f.offset < 0 || f.offset > 1 || i > 0 && f.offset <= actor.path[i - 1].offset) throw new Error("\u4EBA\u7269\u821E\u53F0\u8F68\u8FF9\u65F6\u95F4\u6216\u6570\u503C\u65E0\u6548");
      }
    }
    for (const reach of stage.reaches || []) {
      if (reach.bodyMotion && !["fixed", "horizontal", "free", "locked"].includes(reach.bodyMotion)) throw new Error("\u89E6\u78B0\u76EE\u6807\u7684\u8EAB\u4F53\u79FB\u52A8\u65B9\u5F0F\u65E0\u6548");
      if (reach.targetAnchor && (!anchors.get(reach.roleId)?.includes(reach.targetAnchor) || reach.targetAnchor === reach.anchor || reach.bodyMotion !== "locked")) throw new Error("\u89E6\u78B0\u81EA\u8EAB\u6302\u70B9\u9700\u5F15\u7528\u771F\u5B9E\u76EE\u6807\u5E76\u7528locked\u4FDD\u6301\u76EE\u6807\u59FF\u6001");
      if (!scene.cast.some((c) => c.roleId === reach.roleId) || reach.anchor === "body" || !reachAnchors.get(reach.roleId)?.includes(reach.anchor)) throw new Error("\u89E6\u78B0\u76EE\u6807\u6CA1\u6709\u53EF\u6C42\u89E3\u7684\u53CC\u5173\u8282\u6302\u70B9");
      if (!Number.isFinite(reach.start) || !Number.isFinite(reach.end) || reach.start < 0 || reach.end > 1 || reach.start >= reach.end) throw new Error("\u89E6\u78B0\u76EE\u6807\u65F6\u6BB5\u65E0\u6548");
      if (reach.path.length < 2 || reach.path[0].offset !== 0 || reach.path.at(-1).offset !== 1) throw new Error("\u89E6\u78B0\u76EE\u6807\u6CA1\u6709\u8986\u76D6\u6574\u5E55");
      for (let i = 0; i < reach.path.length; i++) {
        const f = reach.path[i];
        if (![f.offset, f.x, f.y].every(Number.isFinite) || f.offset < 0 || f.offset > 1 || i > 0 && f.offset <= reach.path[i - 1].offset) throw new Error("\u89E6\u78B0\u76EE\u6807\u65F6\u95F4\u6216\u6570\u503C\u65E0\u6548");
      }
      if ((stage.reaches || []).some((other) => other !== reach && other.roleId === reach.roleId && other.anchor === reach.anchor && Math.max(other.start, reach.start) < Math.min(other.end, reach.end))) throw new Error("\u540C\u4E00\u53EA\u624B\u4E0D\u80FD\u540C\u65F6\u89E6\u78B0\u4E24\u4E2A\u56FA\u5B9A\u76EE\u6807");
    }
    for (const c of stage.cast) if (!Number.isFinite(c.x) || !Number.isFinite(c.bottom)) throw new Error("\u4EBA\u7269\u7AD9\u4F4D\u4E0D\u662F\u6709\u6548\u5750\u6807");
    const marks = stage.surfaceMarks || [];
    const effects = stage.effectOverrides || [];
    if (new Set(effects.map((e) => e.effectIndex)).size !== effects.length) throw new Error("\u540C\u4E00\u821E\u53F0\u6548\u679C\u91CD\u590D\u4FEE\u6B63");
    for (const effect of effects) {
      if (!Number.isInteger(effect.effectIndex) || effect.effectIndex < 0 || !scene.stageEffects?.[effect.effectIndex]) throw new Error("\u821E\u53F0\u6548\u679C\u4FEE\u6B63\u5F15\u7528\u4E0D\u5B58\u5728\u7684\u6548\u679C");
      if (![effect.x, effect.y, effect.width, effect.height].every(Number.isFinite) || effect.width <= 0 || effect.height <= 0 || effect.clip && (effect.clip.length < 3 || effect.clip.some((p) => ![p.x, p.y].every(Number.isFinite)))) throw new Error("\u821E\u53F0\u6548\u679C\u7684\u8303\u56F4\u65E0\u6548");
    }
    if (new Set(marks.map((m) => m.id)).size !== marks.length) throw new Error("\u540C\u4E00\u5E55\u7684\u8868\u9762\u75D5\u8FF9\u91CD\u590D");
    for (const mark of marks) {
      if (!mark.id?.trim() || mark.points.length < 2 || mark.points.some((p) => ![p.x, p.y].every(Number.isFinite)) || !Number.isFinite(mark.width) || mark.width <= 0 || !/^#[0-9a-f]{6}$/i.test(mark.color)) throw new Error("\u8868\u9762\u75D5\u8FF9\u7684\u8DEF\u5F84\u6216\u753B\u7B14\u65E0\u6548");
      if (![mark.start, mark.drawEnd, mark.end].every(Number.isFinite) || mark.start < 0 || mark.start > mark.drawEnd || mark.drawEnd > mark.end || mark.end > 1) throw new Error("\u8868\u9762\u75D5\u8FF9\u7684\u51FA\u73B0\u65F6\u95F4\u65E0\u6548");
    }
    for (const track of stage.trackOverrides || []) {
      if (!scene.cast.some((c) => c.roleId === track.roleId) || !["root", "lu", "lf", "ru", "rf", "ll", "rl", "head", "front", "rear", "tail", "left-hip", "left-knee", "right-hip", "right-knee"].includes(track.joint)) throw new Error("\u5173\u8282\u4FEE\u6B63\u5F15\u7528\u4E0D\u5B58\u5728\u7684\u6F14\u5458\u6216\u52A8\u4F5C\u901A\u9053");
      if (["left-hip", "left-knee", "right-hip", "right-knee"].includes(track.joint) && !motionChannels?.get(track.roleId)?.includes(track.joint)) throw new Error("\u72EC\u7ACB\u817F\u90E8\u5173\u8282\u4E0D\u5728\u771F\u5B9E\u9AA8\u67B6\u4E2D");
      if (track.frames.length < 2 || track.frames[0].offset !== 0 || track.frames.at(-1).offset !== 1) throw new Error("\u5173\u8282\u4FEE\u6B63\u6CA1\u6709\u8986\u76D6\u6574\u5E55");
      for (let i = 0; i < track.frames.length; i++) {
        const f = track.frames[i];
        if (!Number.isFinite(f.offset) || !Number.isFinite(f.opacity) || f.opacity < 0 || f.opacity > 1 || f.offset < 0 || f.offset > 1 || i > 0 && f.offset <= track.frames[i - 1].offset || !f.transform || /url\(|[{};]/i.test(f.transform)) throw new Error("\u5173\u8282\u4FEE\u6B63\u8F68\u8FF9\u65E0\u6548");
      }
    }
    for (const prop of stage.props) {
      if (!Number.isFinite(prop.size) || prop.size <= 0 || prop.size > 100) throw new Error("\u9053\u5177\u5C3A\u5BF8\u65E0\u6548");
      if (prop.clip && (prop.clip.polygon.length < 3 || !Number.isFinite(prop.clip.start) || !Number.isFinite(prop.clip.end) || prop.clip.start < 0 || prop.clip.end > 1 || prop.clip.start >= prop.clip.end || prop.clip.polygon.some((p) => ![p.x, p.y].every(Number.isFinite)))) throw new Error("\u9053\u5177\u906E\u6321\u8FB9\u754C\u65E0\u6548");
      if (prop.path.length < 2 || prop.path[0].offset !== 0 || prop.path.at(-1).offset !== 1) throw new Error("\u9053\u5177\u8F68\u8FF9\u987B\u8986\u76D6\u6574\u5E55");
      for (let i = 0; i < prop.path.length; i++) {
        const f = prop.path[i];
        if (![f.offset, f.x, f.y, f.rotation, f.opacity].every(Number.isFinite) || f.offset < 0 || f.offset > 1 || f.opacity < 0 || f.opacity > 1 || i > 0 && f.offset <= prop.path[i - 1].offset) throw new Error("\u9053\u5177\u8F68\u8FF9\u65F6\u95F4\u6216\u6570\u503C\u65E0\u6548");
      }
    }
    validateSceneContacts(stage.contacts, [...scene.cast.map((c) => c.roleId), ...scene.props], anchors);
  }
  return { ...blueprint, visualStagingVersion: VISUAL_STAGING_VERSION, visualPropGeometry: plan.props, scenes: blueprint.scenes.map((scene, index) => {
    const stage = plan.scenes.find((s) => s.sceneIndex === index);
    const overrides = stage.trackOverrides || [];
    const tracks = [...(scene.tracks || []).filter((t) => !overrides.some((o) => o.roleId === t.roleId && o.joint === t.joint)), ...overrides];
    return { ...scene, ...stage.cameraOverride ? { camera: stage.cameraOverride } : {}, cast: scene.cast.map((c) => ({ ...c, ...stage.cast.find((s) => s.roleId === c.roleId) })), tracks, visualStaging: stage };
  }) };
}

// dianjing-world/shadow-workflow/root-facing.ts
function splitRootFacing(frames) {
  const signs = frames.map((f) => Number(f.transform.match(/scaleX\(\s*(-?[\d.]+)\s*\)/)?.[1] ?? 1) < 0 ? -1 : 1);
  const turns = frames.length ? [{ offset: frames[0].offset, sign: signs[0] }] : [];
  for (let i = 1; i < frames.length; i++) if (signs[i] !== signs[i - 1]) turns.push({ offset: (frames[i - 1].offset + frames[i].offset) / 2, sign: signs[i] });
  return { motion: frames.map((f) => ({ ...f, transform: f.transform.replace(/scaleX\(\s*(-?[\d.]+)\s*\)/g, (_, value) => `scaleX(${Math.abs(Number(value))})`) })), turns };
}

// dianjing-world/shadow-workflow/runtime-version.ts
function shadowRuntimeVersion(script) {
  return script.match(/\bconst\s+RUNTIME_CONTRACT\s*=\s*["']([a-zA-Z0-9-]+)["']/)?.[1];
}

// dianjing-world/shadow-workflow/page-recovery.ts
function injectShadowPageRecovery(html) {
  const panel = `<aside id="dianjing-player-recovery" role="alert" hidden><strong id="dianjing-player-recovery-title">\u76AE\u5F71\u6682\u65F6\u6CA1\u80FD\u6253\u5F00</strong><p>\u5DF2\u751F\u6210\u7684\u4F5C\u54C1\u4ECD\u4FDD\u7559\u3002\u91CD\u65B0\u6253\u5F00\u5373\u53EF\u518D\u8BD5\uFF0C\u65E0\u9700\u91CD\u65B0\u751F\u6210\u3002</p><a href="">\u91CD\u65B0\u6253\u5F00</a><a id="dianjing-player-recovery-return">\u8FD4\u56DE\u4E09\u5883</a></aside>`;
  const style = `<style id="dianjing-player-recovery-style">#dianjing-player-recovery[hidden]{display:none}#dianjing-player-recovery{position:fixed;z-index:2147483647;left:50%;bottom:28px;transform:translateX(-50%);box-sizing:border-box;width:min(460px,calc(100% - 32px));padding:22px;background:#17120d;color:#ead9b9;border:1px solid #7b6242;font:14px/1.7 system-ui,sans-serif;box-shadow:0 12px 45px #0008}#dianjing-player-recovery strong{font-size:19px;font-weight:500}#dianjing-player-recovery p{margin:10px 0 14px;color:#c4b598}#dianjing-player-recovery a{color:#f0d8aa;text-underline-offset:5px;margin-right:24px}</style>`;
  const script = `<script id="dianjing-player-recovery-script">(function(){
    var root=document.documentElement,failed=false,timer;
    var uncover=function(){root.classList.remove('dianjing-revealing','dianjing-ready')};
    var show=function(){failed=true;uncover();var panel=document.getElementById('dianjing-player-recovery');if(!panel)return;panel.hidden=false;var back=document.getElementById('dianjing-return');if(back)document.getElementById('dianjing-player-recovery-return').href=back.href;if(root.dataset.playbackAssetsReady==='1')document.getElementById('dianjing-player-recovery-title').textContent='\u64AD\u653E\u6682\u65F6\u4E2D\u65AD'};
    var ready=function(){clearTimeout(timer);failed=false;var panel=document.getElementById('dianjing-player-recovery');if(panel)panel.hidden=true;setTimeout(uncover,3400)};
    addEventListener('dianjing:playback-ready',ready);
    addEventListener('DOMContentLoaded',function(){if(failed)show()},{once:true});
    addEventListener('pageshow',function(){if(root.dataset.playbackAssetsReady==='1')ready()});
    addEventListener('error',function(event){var target=event.target;if((target&&target.tagName==='SCRIPT'&&/\\/script\\.js(?:[?#]|$)/.test(target.src))||/\\/script\\.js(?:[?#]|$)/.test(event.filename||''))show()},true);
    addEventListener('unhandledrejection',function(){if(root.dataset.playbackAssetsReady!=='1')show()});
    timer=setTimeout(function(){if(root.dataset.playbackAssetsReady==='1')ready();else show()},12000);
  })()</script>`;
  return html.replace(/<style id="dianjing-player-recovery-style">[\s\S]*?<\/style>/gi, "").replace(/<script id="dianjing-player-recovery-script">[\s\S]*?<\/script>/gi, "").replace(/<aside id="dianjing-player-recovery"[\s\S]*?<\/aside>/gi, "").replace(/<head([^>]*)>/i, `<head$1>${style}${script}`).replace(/<body([^>]*)>/i, `<body$1>${panel}`);
}

// dianjing-world/shadow-workflow/source-story.ts
function shadowStoryFromSource(query, resolution, officialEvidence = "") {
  const canonicalText = String(resolution.canonicalText || "").trim();
  const source = String(resolution.work || resolution.source || "").trim();
  if (!source || canonicalText.length < 4) throw new Error("\u76AE\u5F71\u9700\u8981\u5DF2\u786E\u8BA4\u7684\u51FA\u5904\u4E0E\u5B8C\u6574\u539F\u6587");
  return {
    query,
    title: String(resolution.title || query),
    era: String(resolution.era || ""),
    source,
    sourceExcerpt: canonicalText,
    canonicalText,
    officialEvidence,
    emotionalCore: "",
    premise: "",
    prologue: [],
    epilogue: [],
    sceneTitle: "",
    sceneMoment: "",
    sceneRationale: "",
    imagePrompt: "",
    roles: []
  };
}

// dianjing-world/shadow-workflow/continuity-art.ts
import sharp2 from "sharp";
async function basicShadowImage(kind, name, direction = "", manifest) {
  const width = manifest?.canvas.width || (kind === "stage" ? 1536 : 1024);
  const height = manifest?.canvas.height || (kind === "stage" ? 864 : 1024);
  const description = name + direction;
  let content;
  if (kind === "stage") {
    const water = /海|江|河|湖|水|渡/.test(description);
    const palace = /殿|宫|朝堂|室|城|邯郸|宅/.test(description);
    content = `<rect width="1536" height="864" fill="#cfaa6d"/><path d="M0 500V250L240 100 510 350 740 170 1040 400 1260 210 1536 330V560Z" fill="#657666"/><path d="M0 540Q440 480 840 560T1536 510V864H0Z" fill="${water ? "#748f86" : "#b8884c"}"/>${palace ? '<path d="M70 520V190H580V520M30 190L320 70 620 190ZM160 500V300H420V500" fill="#955432"/><path d="M700 560H1520M740 590H1490"/>' : '<path d="M1260 590L1225 100M1230 350L1090 210M1238 300L1360 170" fill="none" stroke-width="32"/><path d="M1060 220Q1020 20 1230 60Q1450 0 1460 200Z" fill="#596951"/>'}${water ? '<path d="M80 650Q250 590 430 650T850 650T1320 650M230 760Q420 710 660 760T1240 760" fill="none" stroke="#cbb57e"/>' : '<path d="M0 690Q530 650 950 700T1536 690" fill="none"/>'}`;
  } else if (kind === "role" && manifest && manifest.templateId !== "whole-body-continuity-v1") {
    content = manifest.parts.map((part, i) => `<defs><mask id="part-${i}"><g fill="white" stroke="none">${part.maskSvg.replace(/fill="[^"]*"/g, 'fill="white"')}</g></mask></defs><g mask="url(#part-${i})"><rect width="${width}" height="${height}" fill="${["#b96f37", "#a7482a", "#688578", "#d0a34d"][i % 4]}"/><path d="M0 ${part.pivot.y}H${width}M${part.pivot.x} 0V${height}" stroke="#e0bd75" stroke-width="10"/></g><circle cx="${part.pivot.x}" cy="${part.pivot.y}" r="9" fill="#ccaa63"/>`).join("");
  } else {
    let shape;
    if (kind === "prop") {
      shape = /剑|刀|矛|枪/.test(description) ? '<path d="M220 800L630 190 690 130 720 210 310 850ZM160 720L400 890M220 820L150 930"/>' : /杯|酒|斗|碗|鼎/.test(description) ? '<path d="M250 400H770L720 670Q510 800 300 670ZM470 730V870M360 880H670"/>' : /舟|船/.test(description) ? '<path d="M120 590H900L760 790H300ZM490 590V120L790 460H490"/>' : /树|株|苗|草/.test(description) ? '<path d="M490 880V250M490 530Q200 500 220 220Q470 200 490 530M500 650Q770 550 810 330Q560 280 500 650"/>' : /书|信|简|册/.test(description) ? '<path d="M220 190H800V850H220Z"/><path d="M300 210V830M400 260V740M510 260V700M620 260V740" stroke="#dfbd7b"/>' : '<path d="M260 800L200 340Q500 130 800 340L740 800Z"/>';
    } else if (/蛙/.test(description)) shape = '<path d="M240 590Q180 280 470 290Q730 250 760 560L900 720 720 800 630 650 370 680 220 830 110 780Z"/><circle cx="290" cy="330" r="90"/><circle cx="570" cy="310" r="90"/><circle cx="270" cy="310" r="24" fill="#ead496"/>';
    else if (/鳖|龟|蚌/.test(description)) shape = '<ellipse cx="550" cy="530" rx="300" ry="230"/><path d="M270 490Q30 380 80 600L280 600M390 730L250 840M670 730L780 840M820 500L940 650"/>';
    else if (/鸟|鹬|鹤|鸡/.test(description)) shape = '<path d="M460 590Q200 510 320 360Q480 270 610 500L740 600 520 610 540 790 660 890M460 590L400 790 300 870M400 370Q530 160 310 170L120 270 310 230Z"/>';
    else if (/蛇|龙/.test(description)) shape = '<path d="M170 330Q350 130 430 400T700 570Q880 410 900 720Q690 920 550 680T280 520Z"/>';
    else if (/鱼/.test(description)) shape = '<path d="M150 500Q500 120 760 450L930 250V750L760 550Q500 880 150 500Z"/>';
    else if (manifest?.canvas.width === 1536) shape = `<path d="M270 480L160 300 350 330 430 450Q600 270 770 490L870 250Q970 470 780 590L740 850 660 850 620 610 450 610 380 850 300 850 330 560 180 550Z"/>${/兔/.test(description) ? '<path d="M220 350L210 60Q300 40 310 330M310 340L340 70Q420 50 380 390"/>' : ""}<circle cx="265" cy="410" r="20" fill="#ead496"/>`;
    else shape = '<path d="M400 330Q290 150 460 120Q620 100 610 280L570 340 670 410 760 650 650 680 580 500 620 760 570 760 590 920 470 920 470 760 410 760 360 920 250 920 310 740 350 500 270 690 170 650 290 400Z"/><path d="M350 160H620L530 70H420Z" fill="#577264"/>';
    content = `<g transform="scale(${width / 1024} ${height / 1024})" fill="#b46935">${shape}<path d="M390 450L560 520 430 600" fill="none" stroke="#dfb775"/></g>`;
  }
  return sharp2(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g stroke="#30271c" stroke-width="12" stroke-linejoin="round" stroke-linecap="round">${content}</g></svg>`)).png().toBuffer();
}

// dianjing-world/shadow-workflow/reach-kinematics.ts
function reachJointRange(jointId, authored, templateId) {
  if (!templateId.startsWith("prebuilt-human-")) return authored;
  if (jointId === "left-hip" || jointId === "right-hip") return { min: -120, max: 120 };
  if (jointId === "left-knee" || jointId === "right-knee") return { min: -145, max: 145 };
  return authored;
}
function solveTwoBoneReach(a, b, c, target, upper, lower, preferred = { upper: 0, lower: 0 }) {
  const rad = Math.PI / 180, wrap = (v2) => ((v2 + 180) % 360 + 360) % 360 - 180;
  const clamp = (v2, r) => Math.max(r.min, Math.min(r.max, v2));
  const u = { x: b.x - a.x, y: b.y - a.y }, v = { x: c.x - b.x, y: c.y - b.y }, d = { x: target.x - a.x, y: target.y - a.y };
  const l1 = Math.hypot(u.x, u.y), l2 = Math.hypot(v.x, v.y), length = Math.hypot(d.x, d.y);
  if (l1 < 1e-8 || l2 < 1e-8) throw new Error("Reach requires two nonzero bones");
  const evaluate = (angle) => {
    const q2 = clamp(angle, lower), cs = Math.cos(q2 * rad), sn = Math.sin(q2 * rad);
    const w = { x: u.x + v.x * cs - v.y * sn, y: u.y + v.x * sn + v.y * cs };
    const q1 = clamp(wrap((Math.atan2(d.y, d.x) - Math.atan2(w.y, w.x)) / rad), upper);
    const co = Math.cos(q1 * rad), si = Math.sin(q1 * rad);
    const error = Math.hypot(w.x * co - w.y * si - d.x, w.x * si + w.y * co - d.y);
    return { upper: q1, lower: q2, error, preference: Math.abs(q1 - preferred.upper) + Math.abs(q2 - preferred.lower) };
  };
  const elbow = Math.acos(Math.max(-1, Math.min(1, (length * length - l1 * l1 - l2 * l2) / (2 * l1 * l2))));
  const neutral = Math.atan2(v.y, v.x) - Math.atan2(u.y, u.x);
  let best = evaluate(wrap((elbow - neutral) / rad));
  const consider = (q) => {
    const result = evaluate(q);
    if (result.error < best.error - 1e-6 || Math.abs(result.error - best.error) < 1e-6 && result.preference < best.preference) best = result;
  };
  consider(wrap((-elbow - neutral) / rad));
  if (best.error > 1e-3) {
    let step = (lower.max - lower.min) / 24;
    for (let i = 0; i <= 24; i++) consider(lower.min + i * step);
    for (let i = 0; i < 10; i++) {
      const centre = best.lower;
      step /= 2;
      consider(centre - step);
      consider(centre + step);
    }
  }
  return { upper: best.upper, lower: best.lower, error: best.error };
}
function solveReachPlacement(a, b, c, target, m, upper, lower, shift, mode, preferred) {
  const rad = Math.PI / 180, wrap = (v2) => ((v2 + 180) % 360 + 360) % 360 - 180;
  const u = { x: b.x - a.x, y: b.y - a.y }, v = { x: c.x - b.x, y: c.y - b.y };
  let best = null;
  const consider = (q1, q2) => {
    if (q1 < upper.min || q1 > upper.max || q2 < lower.min || q2 > lower.max) return;
    const c2 = Math.cos(q2 * rad), s2 = Math.sin(q2 * rad), c1 = Math.cos(q1 * rad), s1 = Math.sin(q1 * rad);
    const wx = u.x + v.x * c2 - v.y * s2, wy = u.y + v.x * s2 + v.y * c2;
    const x = a.x + wx * c1 - wy * s1, y = a.y + wx * s1 + wy * c1;
    const dx = target.x - (m.a * x + m.c * y + m.e), dy = target.y - (m.b * x + m.d * y + m.f);
    if (dx < shift.minX || dx > shift.maxX || dy < shift.minY || dy > shift.maxY || mode === "horizontal" && Math.abs(dy) > 1e-3) return;
    const cost = dx * dx + dy * dy + 1e-5 * ((q1 - preferred.upper) ** 2 + (q2 - preferred.lower) ** 2);
    if (!best || cost < best.cost) best = { upper: q1, lower: q2, dx, dy, cost };
  };
  const horizontal = (q2) => {
    const cs = Math.cos(q2 * rad), sn = Math.sin(q2 * rad), wx = u.x + v.x * cs - v.y * sn, wy = u.y + v.x * sn + v.y * cs;
    const p = m.b * wx + m.d * wy, q = -m.b * wy + m.d * wx, r = target.y - (m.b * a.x + m.d * a.y + m.f), length = Math.hypot(p, q);
    if (length < 1e-8 || Math.abs(r) > length) return;
    const centre = Math.atan2(q, p), delta = Math.acos(Math.max(-1, Math.min(1, r / length)));
    consider(wrap((centre + delta) / rad), q2);
    consider(wrap((centre - delta) / rad), q2);
  };
  let du = (upper.max - upper.min) / 24, dl = (lower.max - lower.min) / 24;
  for (let j = 0; j <= 24; j++) {
    const q2 = lower.min + j * dl;
    if (mode === "horizontal") horizontal(q2);
    else for (let i = 0; i <= 24; i++) consider(upper.min + i * du, q2);
  }
  for (let k = 0; k < 7 && best; k++) {
    const centre = { ...best };
    du /= 2;
    dl /= 2;
    if (mode === "horizontal") {
      horizontal(centre.lower - dl);
      horizontal(centre.lower + dl);
    } else for (const x of [-du, 0, du]) for (const y of [-dl, 0, dl]) consider(centre.upper + x, centre.lower + y);
  }
  return best;
}
function solveReachGroup(limbs, shift) {
  const evaluate = (dx, dy) => {
    const poses = limbs.map((l) => {
      const m = l.matrix, det = m.a * m.d - m.b * m.c;
      const x = l.target.x - (l.followX ? 0 : dx) - m.e, y = l.target.y - dy - m.f;
      const target = { x: (m.d * x - m.c * y) / det, y: (-m.b * x + m.a * y) / det };
      const pose = solveTwoBoneReach(l.a, l.b, l.c, target, l.upper, l.lower, l.preferred);
      return { ...pose, errorPixels: pose.error * Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)) };
    });
    const error = poses.reduce((sum, p, i) => sum + p.errorPixels ** 2 * (limbs[i].support ? 16 : 1), 0);
    const feasible = poses.every((p) => p.errorPixels < 0.15);
    return { dx, dy, poses, error, feasible, cost: feasible ? dx * dx + dy * dy : error + 1e-7 * (dx * dx + dy * dy) };
  };
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  let best = evaluate(clamp(0, shift.minX, shift.maxX), clamp(0, shift.minY, shift.maxY));
  if (best.feasible && best.dx === 0 && best.dy === 0) return best;
  const consider = (x, y) => {
    const value = evaluate(clamp(x, shift.minX, shift.maxX), clamp(y, shift.minY, shift.maxY));
    if (value.feasible && !best.feasible || value.feasible === best.feasible && value.cost < best.cost) best = value;
  };
  for (const l of limbs.filter((l2) => !l2.support)) {
    const p = solveReachPlacement(l.a, l.b, l.c, l.target, l.matrix, l.upper, l.lower, shift, "free", l.preferred);
    if (p) consider(p.dx, p.dy);
  }
  let sx = (shift.maxX - shift.minX) / 4, sy = (shift.maxY - shift.minY) / 4;
  for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) consider(shift.minX + x * sx, shift.minY + y * sy);
  for (let pass = 0; pass < 13; pass++) {
    for (let step = 0; step < 4; step++) {
      const centre = best;
      for (const x of [-sx, 0, sx]) for (const y of [-sy, 0, sy]) consider(centre.dx + x, centre.dy + y);
      if (best === centre) break;
    }
    sx /= 2;
    sy /= 2;
  }
  return best;
}
function sampleReachGoals(reaches, ratio, resolvePoint) {
  const smooth = (v) => {
    const t = Math.max(0, Math.min(1, v));
    return t * t * (3 - 2 * t);
  };
  const groups = /* @__PURE__ */ new Map();
  for (const reach of reaches) {
    const weight = (reach.start === 0 ? 1 : smooth((ratio - Math.max(0, reach.start - 0.1)) / Math.min(0.1, reach.start))) * (reach.end === 1 ? 1 : 1 - smooth((ratio - reach.end) / Math.min(0.1, 1 - reach.end)));
    if (!weight) continue;
    const index = reach.path.findIndex((f) => f.offset >= ratio);
    let point2;
    if (index <= 0) point2 = index === 0 ? reach.path[0] : reach.path[reach.path.length - 1];
    else {
      const a = reach.path[index - 1], b = reach.path[index], t = (ratio - a.offset) / (b.offset - a.offset);
      point2 = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    if (resolvePoint) point2 = resolvePoint(reach, point2);
    const key = `${reach.roleId}:${reach.anchor}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ reach, weight, point: point2 });
  }
  return [...groups.values()].flatMap((group) => {
    const held = group.filter((t) => t.weight >= 1 - 1e-9);
    if (held.length) return held;
    const total = group.reduce((sum, t) => sum + t.weight, 0);
    const strongest = group.reduce((a, b) => a.weight >= b.weight ? a : b);
    return [{ reach: strongest.reach, weight: Math.min(1, total), point: {
      x: group.reduce((sum, t) => sum + t.point.x * t.weight, 0) / total,
      y: group.reduce((sum, t) => sum + t.point.y * t.weight, 0) / total
    } }];
  });
}

// book2world-mvp/lib/chat-transport.mjs
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join as join2 } from "node:path";
var connectionFailed = (error) => /fetch failed|terminated|UND_ERR_SOCKET|UND_ERR_CONNECT_TIMEOUT|ECONNRESET|ETIMEDOUT|ENOTFOUND|连接中断/i.test(`${error?.message || error} ${error?.cause?.code || ""}`);
async function fetchAIResponse(url, init) {
  const maximumBytes = 64e6;
  if (process.env.DIANJING_AI_TRANSPORT === "curl") return retryCurlRequest(url, init, maximumBytes);
  try {
    const response = await fetch(url, init);
    if (!response.body) return response;
    const reader = response.body.getReader();
    const chunks = [];
    let bytes = 0;
    try {
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        bytes += result.value.length;
        if (bytes > maximumBytes) throw new Error("\u751F\u6210\u54CD\u5E94\u8FC7\u957F");
        chunks.push(result.value);
      }
    } finally {
      await reader.cancel().catch(() => {
      });
      reader.releaseLock();
    }
    const headers = new Headers(response.headers);
    headers.delete("content-encoding");
    headers.delete("content-length");
    headers.delete("transfer-encoding");
    return new Response(Buffer.concat(chunks), { status: response.status, headers });
  } catch (error) {
    if (init.signal?.aborted || !connectionFailed(error)) throw error;
    return retryCurlRequest(url, init, maximumBytes);
  }
}
async function fetchChatCompletion(url, init) {
  const body = JSON.parse(String(init.body));
  const nativeResponses = body.model === "gpt-6-astra";
  const payload = nativeResponses ? {
    model: body.model,
    input: body.messages.map((message) => ({ ...message, content: Array.isArray(message.content) ? message.content.map((part) => part.type === "text" ? { type: "input_text", text: part.text } : part.type === "image_url" ? { type: "input_image", image_url: part.image_url.url, detail: part.image_url.detail || "auto" } : part) : message.content })),
    reasoning: { effort: body.reasoning_effort || "medium" },
    ...body.max_completion_tokens ? { max_output_tokens: body.max_completion_tokens } : {},
    ...body.response_format?.type === "json_schema" ? { text: { format: { type: "json_schema", ...body.response_format.json_schema } } } : {},
    store: false,
    stream: true
  } : { ...body, stream: true };
  if (nativeResponses) url = url.replace(/\/chat\/completions\/?$/, "/responses");
  const streamed = { ...init, body: JSON.stringify(payload) };
  if (process.env.DIANJING_AI_TRANSPORT === "curl") return retryCurlRequest(url, streamed, 16e6, assembleCompletion);
  try {
    return await assembleCompletion(await fetch(url, streamed));
  } catch (error) {
    if (init.signal?.aborted || !connectionFailed(error)) throw error;
    return retryCurlRequest(url, streamed, 16e6, assembleCompletion);
  }
}
async function retryCurlRequest(url, init, maximumBytes, consume = (response) => response) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await consume(await fetchWithCurl(url, init, maximumBytes, consume === assembleCompletion));
    } catch (error) {
      const transient = connectionFailed(error) || /生成服务网络超时/.test(String(error?.message || error));
      if (attempt === 2 || init.signal?.aborted || !transient) throw error;
      await new Promise((resolve, reject) => {
        const onAbort = () => {
          clearTimeout(timer);
          init.signal?.removeEventListener("abort", onAbort);
          reject(init.signal.reason);
        };
        const timer = setTimeout(() => {
          init.signal?.removeEventListener("abort", onAbort);
          resolve();
        }, 1200 * (attempt + 1));
        init.signal?.addEventListener("abort", onAbort, { once: true });
        if (init.signal?.aborted) onAbort();
      });
    }
  }
}
function completionEnd(output) {
  for (const event of output.matchAll(/([\s\S]*?)\r?\n\r?\n/g)) {
    const data = event[1].split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n").trim();
    if (data === "[DONE]") return event.index + event[0].length;
    try {
      const chunk = JSON.parse(data);
      if (chunk.error || chunk.choices?.[0]?.finish_reason || ["error", "response.completed", "response.failed", "response.incomplete"].includes(chunk.type)) return event.index + event[0].length;
    } catch {
    }
  }
  return -1;
}
async function fetchWithCurl(url, init, maximumBytes = 16e6, stopOnCompletion = false) {
  if (init.signal?.aborted) throw init.signal.reason;
  const request = new Request(url, init);
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  let temporaryDirectory;
  try {
    let requestData;
    if (request.body) {
      const serialized = typeof init.body === "string" ? Buffer.from(init.body) : Buffer.from(await request.arrayBuffer());
      if (serialized.length > 64e6) throw new Error("\u751F\u6210\u8BF7\u6C42\u5185\u5BB9\u8FC7\u5927");
      if (init.signal?.aborted) throw init.signal.reason;
      temporaryDirectory = await fs.mkdtemp(join2(tmpdir(), "dianjing-ai-"));
      const path = join2(temporaryDirectory, "request.bin");
      await fs.writeFile(path, serialized, { mode: 384 });
      requestData = { option: "data-binary", value: `@${path}` };
    }
    if (stopOnCompletion && !temporaryDirectory) temporaryDirectory = await fs.mkdtemp(join2(tmpdir(), "dianjing-ai-"));
    const responseHeaderPath = stopOnCompletion ? join2(temporaryDirectory, "response.headers") : void 0;
    return await new Promise((resolve, reject) => {
      if (init.signal?.aborted) {
        reject(init.signal.reason);
        return;
      }
      const quote = (value) => `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "\\r").replace(/\n/g, "\\n")}"`;
      const marker = "__DIANJING_CURL_RESPONSE__";
      const configuration = [
        `url = ${quote(url)}`,
        `request = ${quote(request.method)}`,
        ...responseHeaderPath ? [`dump-header = ${quote(responseHeaderPath)}`] : [],
        ...[...headers].map(([name, value]) => `header = ${quote(`${name}: ${value}`)}`),
        ...requestData ? [`${requestData.option} = ${quote(requestData.value)}`] : [],
        `write-out = ${quote(`
${marker} %{http_code} %{content_type}`)}`
      ].join("\n");
      const child = spawn("curl", ["--silent", "--show-error", "--no-buffer", "--connect-timeout", "12", ...init.signal ? [] : ["--max-time", "300"], "--config", "-"], { stdio: ["pipe", "pipe", "pipe"] });
      const chunks = [];
      let bytes = 0, settled = false, completionSeen = false, terminalHintSeen = false, tail = "";
      const finish = (error, result) => {
        if (settled) return;
        settled = true;
        init.signal?.removeEventListener("abort", onAbort);
        if (error) reject(error);
        else resolve(result);
      };
      const onAbort = () => {
        child.kill("SIGKILL");
        finish(init.signal.reason || new Error("\u751F\u6210\u8BF7\u6C42\u5DF2\u53D6\u6D88"));
      };
      init.signal?.addEventListener("abort", onAbort, { once: true });
      if (init.signal?.aborted) onAbort();
      child.stdin.on("error", () => {
      });
      child.stdout.on("data", (chunk) => {
        bytes += chunk.length;
        if (bytes > maximumBytes) {
          child.kill("SIGKILL");
          finish(new Error("\u751F\u6210\u54CD\u5E94\u8FC7\u957F"));
        } else {
          chunks.push(chunk);
          if (stopOnCompletion && !completionSeen) {
            tail = (tail + chunk.toString("utf8")).slice(-8192);
            terminalHintSeen ||= /\[DONE\]|"finish_reason"\s*:\s*"|"error"\s*:\s*\{|"type"\s*:\s*"error"|response\.(?:completed|failed|incomplete)/.test(tail);
            if (terminalHintSeen) {
              const completeOutput = Buffer.concat(chunks).toString("utf8");
              const completionBoundary = completionEnd(completeOutput);
              if (completionBoundary < 0) return;
              completionSeen = true;
              void (async () => {
                try {
                  const rawHeaders = await fs.readFile(responseHeaderPath, "utf8");
                  const block = rawHeaders.split(/\r?\n\r?\n/).filter((value) => /^HTTP\//.test(value)).at(-1) || "";
                  const status = Number(block.match(/^HTTP\/\S+\s+(\d{3})/)?.[1]);
                  const contentType = block.match(/^content-type:[ \t]*(.+)$/im)?.[1]?.trim() || "";
                  if (status < 200 || status >= 300 || !contentType.includes("text/event-stream")) return;
                  if (settled) return;
                  finish(void 0, new Response(completeOutput.slice(0, completionBoundary), { status, headers: { "content-type": contentType } }));
                  child.kill("SIGTERM");
                } catch {
                }
              })();
            }
          }
        }
      });
      child.stderr.resume();
      child.on("error", () => finish(new Error("\u751F\u6210\u670D\u52A1\u7F51\u7EDC\u540E\u5907\u901A\u9053\u4E0D\u53EF\u7528")));
      child.on("close", (code) => {
        if (settled) return;
        if (code !== 0) {
          finish(new Error(code === 28 ? "\u751F\u6210\u670D\u52A1\u7F51\u7EDC\u8D85\u65F6\uFF0C\u8BF7\u91CD\u8BD5" : "\u751F\u6210\u670D\u52A1\u8FDE\u63A5\u4E2D\u65AD\uFF0C\u8BF7\u91CD\u8BD5"));
          return;
        }
        const output = Buffer.concat(chunks).toString("utf8");
        const boundary = output.lastIndexOf(`
${marker} `);
        const metadata = boundary >= 0 ? output.slice(boundary + marker.length + 2).match(/^(\d{3}) (.*)$/) : void 0;
        const status = Number(metadata?.[1]);
        if (!metadata || status < 200 || status > 599) {
          finish(new Error("\u751F\u6210\u670D\u52A1\u6CA1\u6709\u8FD4\u56DE\u6709\u6548\u54CD\u5E94"));
          return;
        }
        try {
          finish(void 0, new Response([204, 205, 304].includes(status) ? null : output.slice(0, boundary), { status, headers: { "content-type": metadata[2] || "application/json" } }));
        } catch {
          finish(new Error("\u751F\u6210\u670D\u52A1\u6CA1\u6709\u8FD4\u56DE\u6709\u6548\u54CD\u5E94"));
        }
      });
      child.stdin.end(configuration);
    });
  } finally {
    if (temporaryDirectory) await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }
}
async function assembleCompletion(response) {
  if (!response.ok || !response.headers.get("content-type")?.includes("text/event-stream")) return response;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "", content = "", refusal = "", finishReason, usage, id, model, completed = false;
  let bytes = 0;
  const consume = (event) => {
    const data = event.split("\n").filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n").trim();
    if (!data) return;
    if (data === "[DONE]") {
      completed = true;
      return;
    }
    const chunk = JSON.parse(data);
    if (chunk.error) throw new Error(chunk.error.message || "\u751F\u6210\u670D\u52A1\u8FD4\u56DE\u6D41\u9519\u8BEF");
    if (chunk.type === "error") throw new Error(chunk.message || "\u751F\u6210\u670D\u52A1\u8FD4\u56DE\u6D41\u9519\u8BEF");
    if (chunk.type?.startsWith("response.")) {
      if (chunk.type === "response.output_text.delta") content += chunk.delta || "";
      if (chunk.type === "response.refusal.delta") refusal += chunk.delta || "";
      if (chunk.type === "response.failed") throw new Error(chunk.response?.error?.message || "\u751F\u6210\u670D\u52A1\u8FD4\u56DE\u5931\u8D25");
      if (chunk.type === "response.incomplete") throw new Error("\u751F\u6210\u5185\u5BB9\u672A\u5B8C\u6210\uFF0C\u8BF7\u91CD\u8BD5");
      if (chunk.type === "response.completed") {
        const result = chunk.response || {};
        id = result.id;
        model = result.model;
        usage = result.usage;
        const parts = (result.output || []).filter((item) => item.type === "message").flatMap((item) => item.content || []);
        content = parts.filter((part) => part.type === "output_text").map((part) => part.text || "").join("") || content;
        refusal = parts.filter((part) => part.type === "refusal").map((part) => part.refusal || "").join("") || refusal;
        finishReason = "stop";
        completed = true;
      }
      return;
    }
    id ||= chunk.id;
    model ||= chunk.model;
    usage = chunk.usage || usage;
    const choice = chunk.choices?.[0];
    content += choice?.delta?.content || "";
    refusal += choice?.delta?.refusal || "";
    if (choice?.finish_reason) {
      finishReason = choice.finish_reason;
      completed = true;
    }
  };
  try {
    while (!completed) {
      const result = await reader.read();
      if (result.done) break;
      bytes += result.value.length;
      if (bytes > 16e6) throw new Error("\u751F\u6210\u54CD\u5E94\u8FC7\u957F");
      pending += decoder.decode(result.value, { stream: true }).replace(/\r/g, "");
      let boundary;
      while ((boundary = pending.indexOf("\n\n")) >= 0) {
        consume(pending.slice(0, boundary));
        pending = pending.slice(boundary + 2);
        if (completed) {
          pending = "";
          break;
        }
      }
    }
    pending += decoder.decode();
    if (!completed && pending.trim()) consume(pending);
    if (!completed && !finishReason) throw new Error("\u751F\u6210\u8FDE\u63A5\u4E2D\u65AD\uFF0C\u8BF7\u91CD\u8BD5");
    if (finishReason === "length") throw new Error("\u751F\u6210\u5185\u5BB9\u8D85\u51FA\u957F\u5EA6\u9650\u5236\uFF0C\u8BF7\u91CD\u8BD5");
    return Response.json({ id, model, choices: [{ message: { role: "assistant", content, ...refusal ? { refusal } : {} }, finish_reason: finishReason }], usage });
  } finally {
    await reader.cancel().catch(() => {
    });
    reader.releaseLock();
  }
}

// book2world-mvp/lib/source-identity.mjs
import { Converter } from "opencc-js/t2cn";
var toSimplified = Converter({ from: "t", to: "cn" });
function normalizeSourceIdentity(value) {
  return toSimplified(String(value || "").normalize("NFKC")).replace(/[《》〈〉\s·：:，,。]/g, "").toLowerCase();
}

// dianjing-world/vite.config.ts
import { spawn as spawn2 } from "node:child_process";
import { createHash as createHash2, randomBytes as randomBytes2 } from "node:crypto";
import { access as access2, mkdir as mkdir3, mkdtemp, readFile as readFile3, rename, rm, stat, writeFile as writeFile3 } from "node:fs/promises";
import { homedir, tmpdir as tmpdir2 } from "node:os";
import { extname, join as join4, normalize } from "node:path";
import { fileURLToPath } from "node:url";

// production-config:vite
var defineConfig = (value) => value;

// dianjing-world/vite.config.ts
import sharp5 from "sharp";

// dianjing-world/shadow-workflow/matte.ts
import sharp3 from "sharp";
async function removeShadowMatte(bytes) {
  const { data, info } = await sharp3(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) if (data[i] < 245) return bytes;
  const count = info.width * info.height;
  const magenta = (i) => data[i] > 190 && data[i + 2] > 190 && data[i + 1] < 75;
  const green = (i) => data[i + 1] > 210 && data[i] < 65 && data[i + 2] < 65;
  let magentaBorder = 0, greenBorder = 0;
  for (let p = 0; p < count; p++) {
    const x = p % info.width, y = Math.floor(p / info.width);
    if (x > 1 && x < info.width - 2 && y > 1 && y < info.height - 2) continue;
    if (magenta(p * 4)) magentaBorder++;
    if (green(p * 4)) greenBorder++;
  }
  if (!magentaBorder && !greenBorder) return bytes;
  const isKey = magentaBorder >= greenBorder ? magenta : green;
  for (let i = 0; i < data.length; i += 4) if (isKey(i)) data[i + 3] = 0;
  return sharp3(data, { raw: info }).png().toBuffer();
}

// dianjing-world/src/canonical-text.ts
var canonicalSentencePattern = /[^。！？；\n]+[。！？；]+(?:[’”」』])?|\n+|[^。！？；\n]+$/g;
function comparableSentence(value) {
  return value.replace(/\s+/g, "").trim();
}
function normalizeCanonicalText(value) {
  const text2 = value.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").trim();
  if (!text2) return "";
  const sentences = text2.match(canonicalSentencePattern) || [text2];
  const comparable = sentences.map(comparableSentence);
  const removed = new Uint8Array(sentences.length);
  for (let index = 0; index < sentences.length; ) {
    let longestRun = 0;
    for (let previous = 0; previous < index; previous += 1) {
      if (!comparable[index] || comparable[previous] !== comparable[index]) continue;
      let run = 0;
      let characterCount = 0;
      while (index + run < sentences.length && previous + run < index && comparable[previous + run] === comparable[index + run]) {
        characterCount += comparable[index + run].length;
        run += 1;
      }
      if (run >= 3 && characterCount >= 80) longestRun = Math.max(longestRun, run);
    }
    if (longestRun) {
      for (let duplicate = index; duplicate < index + longestRun; duplicate += 1) removed[duplicate] = 1;
      let prefix = index - 1;
      let prefixBudget = 8;
      while (prefix >= 0 && prefixBudget > 0 && comparable[prefix].length >= 6) {
        const appearedBefore = comparable.slice(0, prefix).includes(comparable[prefix]);
        if (!appearedBefore) break;
        removed[prefix] = 1;
        prefix -= 1;
        prefixBudget -= 1;
      }
      index += longestRun;
      continue;
    }
    index += 1;
  }
  return sentences.filter((_, index) => !removed[index]).join("").replace(/\n{3,}/g, "\n\n").trim();
}

// dianjing-world/story-validation.ts
function normalizeStoryMode(output) {
  const count = Array.isArray(output.roles) ? output.roles.length : 0;
  if (!count) return false;
  const mode = count === 1 ? "revelation" : count > 2 ? "perspective" : output.experienceMode === "revelation" ? "revelation" : "perspective";
  const changed = output.experienceMode !== mode;
  output.experienceMode = mode;
  return changed;
}
function assertPlayableStory(output) {
  const text2 = (value) => typeof value === "string" && Boolean(value.trim());
  const lines = (value) => Array.isArray(value) && value.some(text2) && value.every((item) => typeof item === "string");
  if (!text2(output.title) || !text2(output.sceneMoment) || !text2(output.imagePrompt)) throw new Error("\u6545\u4E8B\u7F3A\u5C11\u7BC7\u540D\u3001\u73B0\u573A\u5185\u5BB9\u6216\u753B\u9762\u63CF\u8FF0");
  if (!text2(output.source) || /^(?:待考|整理草稿|未知出处)$/.test(output.source.trim()) || !text2(output.sourceExcerpt)) throw new Error("\u672A\u627E\u5230\u53EF\u6838\u5BF9\u7684\u539F\u5178\u4F9D\u636E");
  if (!lines(output.prologue) || !lines(output.epilogue)) throw new Error("\u6545\u4E8B\u7F3A\u5C11\u524D\u60C5\u6216\u7ED3\u5C3E\u5185\u5BB9");
  if (!Array.isArray(output.roles) || !output.roles.length) throw new Error("\u6545\u4E8B\u7F3A\u5C11\u53EF\u4F53\u9A8C\u7684\u4EBA\u7269");
  const roles = output.roles;
  if (roles.some((role) => !role || typeof role !== "object" || !text2(role.id) || !text2(role.name))) throw new Error("\u4EBA\u7269\u7F3A\u5C11\u6807\u8BC6\u6216\u540D\u79F0");
  const ids = new Set(roles.map((role) => role.id));
  if (ids.size !== roles.length) throw new Error("\u4EBA\u7269\u6807\u8BC6\u91CD\u590D\uFF0C\u65E0\u6CD5\u5BF9\u5E94\u4E92\u52A8");
  for (const role of roles) {
    if (!Array.isArray(role.known) || !role.known.every((value) => typeof value === "string") || !Array.isArray(role.relations)) throw new Error("\u4EBA\u7269\u4E92\u52A8\u6570\u636E\u683C\u5F0F\u4E0D\u5B8C\u6574");
    if (role.relations.some((relation) => !relation || typeof relation !== "object" || !ids.has(relation.targetId))) throw new Error("\u4EBA\u7269\u5173\u7CFB\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u4EBA\u7269");
  }
}
function validSceneDuration(value, fallback = 7e3) {
  const duration = Number(value);
  return Number.isFinite(duration) && duration > 0 ? duration : fallback;
}

// dianjing-world/shadow-workflow/story-direction.ts
var MICRO_STORY_VERSION = "microstory-v46";
var MICRO_STORY_MIN_SCENES = 1;
var dramaticFunctions = ["setup", "desire", "attempt", "turn", "consequence"];
var MICRO_STORY_OUTLINE_PROMPT = `\u4F60\u662F\u5FAE\u6545\u4E8B\u76AE\u5F71\u77ED\u7247\u7684\u7F16\u5267\u517C\u5BFC\u6F14\u3002\u5148\u5728storyTreatment\u5199\u4E00\u7BC7\u89C2\u4F17\u4E0D\u8BFB\u539F\u5178\u4E5F\u80FD\u770B\u61C2\u7684\u5B8C\u6574\u767D\u8BDD\u6545\u4E8B\uFF0C\u518D\u4ECE\u8FD9\u7BC7\u6545\u4E8B\u62C6\u5E55\uFF0C\u4E0D\u6309\u539F\u6587\u53E5\u6570\u62C6\u5E55\u3002
\u6545\u4E8B\u8981\u6709\uFF1A\u4EBA\u7269\u539F\u6765\u7684\u72B6\u6001\u3001\u88AB\u4EC0\u4E48\u6253\u52A8\u800C\u60F3\u8981\u4EC0\u4E48\u3001\u5177\u4F53\u5C1D\u8BD5\u53CA\u9010\u6B65\u52A0\u6DF1\u7684\u4EE3\u4EF7\u3001\u5173\u952E\u9009\u62E9\u9020\u6210\u7684\u8F6C\u6298\u3001\u56DE\u5E94\u5F00\u573A\u7684\u53EF\u89C1\u540E\u679C\u3002\u5141\u8BB8\u9002\u5EA6\u6269\u5199\u539F\u6587\u7701\u7565\u7684\u8FC7\u7A0B\uFF1A\u52A8\u673A\u3001\u89C2\u5BDF\u3001\u6A21\u4EFF\u3001\u72B9\u8C6B\u3001\u5931\u8BEF\u3001\u53CD\u5E94\u548C\u7B80\u77ED\u5BF9\u767D\uFF0C\u8BA9\u4EBA\u7269\u81EA\u5DF1\u63A8\u52A8\u60C5\u8282\u3002\u4FDD\u7559\u539F\u4F5C\u4EBA\u7269\u5173\u7CFB\u3001\u5173\u952E\u4E8B\u5B9E\u3001\u56E0\u679C\u4E0E\u7ED3\u5C40\uFF1B\u4E0D\u8981\u53E6\u7F16\u53CD\u6D3E\u3001\u652F\u7EBF\u6216\u65B0\u7ED3\u5C40\uFF0C\u4E5F\u4E0D\u8981\u628A\u6269\u5199\u7684\u5BF9\u767D\u5199\u6210\u539F\u6587\u3002
\u4F8B\u5982\u201C\u5B66\u800C\u672A\u6210\uFF0C\u53CD\u5931\u6545\u6B65\u201D\u4E0D\u80FD\u76F4\u63A5\u5FF5\u51FA\u7ED3\u679C\uFF1A\u5148\u8BA9\u89C2\u4F17\u770B\u5230\u539F\u5148\u81EA\u7136\u7684\u6B65\u5B50\uFF0C\u518D\u770B\u5230\u4ED6\u7FA1\u6155\u3001\u6A21\u4EFF\u3001\u8D8A\u7EA0\u6B63\u8D8A\u4E71\uFF0C\u6700\u540E\u5C1D\u8BD5\u65E7\u6B65\u4E5F\u5931\u8D25\u3002\u8FD9\u4E2A\u4F8B\u5B50\u53EA\u8BF4\u660E\u600E\u6837\u5C55\u5F00\u7701\u7565\u7684\u8FC7\u7A0B\uFF0C\u4E0D\u5957\u7528\u5230\u5176\u4ED6\u6545\u4E8B\u3002
\u5E55\u6570\u7531\u60C5\u8282\u53D8\u5316\u51B3\u5B9A\uFF0C\u4E0D\u4E3A\u51D1\u6570\u62C6\u5E55\uFF0C\u4E5F\u4E0D\u628A\u5B8C\u6574\u8FC7\u7A0B\u538B\u6210\u4E09\u53E5\u63D0\u7EB2\uFF1B\u6CA1\u6709\u56FA\u5B9A\u5E55\u6570\u6216\u5168\u5267\u79D2\u6570\u3002\u6BCF\u5E55\u53EA\u63A8\u8FDB\u4E00\u4E2A\u5C40\u52BF\u53D8\u5316\uFF0Cevent\u5199\u6E05\u201C\u627F\u63A5\u4EC0\u4E48\u2192\u8C01\u4F5C\u51FA\u4EC0\u4E48\u884C\u52A8\u2192\u51FA\u73B0\u4EC0\u4E48\u7ED3\u679C\u201D\uFF0C\u4E0B\u4E00\u5E55\u63A5\u4F4F\u8FD9\u4E2A\u7ED3\u679C\u3002dramaticFunction\u6309\u672C\u5E55\u4E3B\u8981\u4F5C\u7528\u9009\u62E9setup/desire/attempt/turn/consequence\uFF0C\u6807\u7B7E\u53EA\u63CF\u8FF0\u4E3B\u8981\u4F5C\u7528\uFF0C\u540C\u4E00\u5E55\u53EF\u4EE5\u517C\u6709\u591A\u79CD\u4F5C\u7528\uFF1B\u5C1D\u8BD5\u53EF\u4EE5\u591A\u5E55\uFF0C\u4F46\u6BCF\u6B21\u5FC5\u987B\u6539\u53D8\u5904\u5883\u3002act\u6309prologue\u2192main\u2192epilogue\u6392\u5E8F\u3002
\u5730\u70B9\u968F\u771F\u5B9E\u884C\u52A8\u53D8\u5316\uFF0C\u540C\u5730\u70B9\u590D\u7528settingName\u3002\u56DE\u5FC6\u3001\u60F3\u8C61\u3001\u8F6C\u8FF0\u5199\u660E\u89C6\u89D2\u53CA\u8FDB\u5165\u548C\u56DE\u5230\u73B0\u573A\u7684\u5951\u673A\u3002\u5DF2\u6709\u89D2\u8272\u6CBF\u7528establishedRoles.name\uFF1B\u5FC5\u8981\u65F6\u53EF\u589E\u52A0\u539F\u6587\u9690\u542B\u7684\u529F\u80FD\u4EBA\u7269\uFF08\u5982\u88AB\u6A21\u4EFF\u7684\u8DEF\u4EBA\uFF09\uFF0C\u53EA\u4E3A\u5173\u952E\u884C\u52A8\u670D\u52A1\uFF0C\u4E0D\u7ED9\u4ED6\u53E6\u7F16\u8EAB\u4E16\u3002castNames\u53EA\u5217\u771F\u6B63\u53EF\u89C1\u7684\u4EBA\u7269\uFF0C\u7EAF\u73AF\u5883\u955C\u5934\u53EF\u7559\u7A7A\uFF1BpropNames\u53EA\u5217\u5B9E\u9645\u7528\u5230\u7684\u72EC\u7ACB\u9053\u5177\u3002
sourceAnchor\u53EA\u6458\u8FDE\u7EED\u539F\u53E5\uFF0C\u5141\u8BB8\u4E00\u53E5\u539F\u6587\u652F\u6491\u591A\u5E55\uFF1B\u6CA1\u6709\u76F4\u63A5\u539F\u53E5\u5C31\u7559\u7A7A\u5E76\u6807narrative-bridge\u3002\u539F\u5178\u662F\u4E8B\u5B9E\u4F9D\u636E\uFF0C\u4E0D\u662F\u955C\u5934\u6570\u91CF\u548C\u53EF\u8868\u6F14\u7EC6\u8282\u7684\u4E0A\u9650\u3002\u53EA\u8FD4\u56DEschema JSON\u3002`;

// dianjing-world/shadow-workflow/prop-states.ts
var PROP_STATE_VERSION = "prop-appearance-states-v2";
var PROP_STATE_INSTRUCTIONS = `\u68C0\u67E5\u76AE\u5F71\u5236\u4F5C\u8868\u662F\u5426\u6F0F\u6389\u4E86\u6545\u4E8B\u540E\u679C\u6240\u9700\u8981\u7684\u9053\u5177\u5916\u89C2\u3002\u64AD\u653E\u5668\u80FD\u79FB\u52A8\u3001\u65CB\u8F6C\u3001\u906E\u6321\u9759\u6001\u56FE\u7247\uFF0C\u4F46\u4E0D\u80FD\u628A\u5B8C\u597D\u7684\u7269\u4EF6\u81EA\u52A8\u53D8\u6210\u635F\u574F\u3001\u67AF\u840E\u6216\u6539\u53D8\u5F62\u72B6\u7684\u7269\u4EF6\u3002
\u53EA\u8865\u539F\u5267\u60C5\u5DF2\u660E\u786E\u53D1\u751F\u3001\u73B0\u6709\u7D20\u6750\u65E0\u6CD5\u8868\u8FBE\u7684\u5916\u89C2\u72B6\u6001\uFF1B\u4F4D\u7F6E\u3001\u671D\u5411\u3001\u5927\u5C0F\u3001\u6301\u6709\u8005\u53D8\u5316\u4E0D\u9700\u8981\u65B0\u56FE\uFF0C\u4E0D\u65B0\u589E\u5267\u60C5\u3002\u5DF2\u6709\u5BF9\u5E94\u5916\u89C2\u7D20\u6750\u5219\u4E0D\u91CD\u590D\u751F\u6210\u3002variants\u53EA\u5217\u7F3A\u5931\u72B6\u6001\uFF1AsourcePropId\u6307\u539F\u9053\u5177\uFF0Cname\u8BF4\u660E\u65B0\u72B6\u6001\uFF0Cprompt\u63CF\u8FF0\u540C\u4E00\u7269\u4EF6\u53D8\u5316\u540E\u7684\u53EF\u89C1\u5F62\u72B6\u4E0E\u989C\u8272\uFF0CsceneIndices\u5217\u9700\u8981\u4F7F\u7528\u8FD9\u4E2A\u72B6\u6001\u7684\u5206\u5E55\uFF08\u4ECE0\u5F00\u59CB\uFF09\u3002\u540C\u4E00\u7269\u4EF6\u7684\u76F8\u540C\u72B6\u6001\u8DE8\u5E55\u590D\u7528\u3002\u53EA\u6709\u8FDB\u5165\u8BE5\u5E55\u524D\u5DF2\u53D1\u751F\u6216\u8BE5\u5E55\u4E00\u76F4\u4FDD\u6301\u7684\u53D8\u5316\u624D\u66FF\u6362\u6574\u5E55\u7D20\u6750\uFF0C\u4E0D\u80FD\u8BA9\u7ED3\u5C40\u63D0\u524D\u51FA\u73B0\u3002\u539F\u56FE\u7247\u4F1A\u4F5C\u4E3A\u7F16\u8F91\u53C2\u8003\uFF0C\u4FDD\u7559\u7269\u4EF6\u8EAB\u4EFD\u3001\u6839\u90E8/\u63E1\u70B9\u4F4D\u7F6E\u3001\u753B\u5E03\u6BD4\u4F8B\u548C\u7F8E\u672F\u3002\u6CA1\u6709\u7F3A\u5931\u72B6\u6001\u5219variants\u4E3A\u7A7A\u3002
copies\u8865\u9F50\u5FC5\u987B\u540C\u65F6\u53EF\u89C1\u3001\u6BD4\u8F83\u6216\u4F9D\u6B21\u64CD\u4F5C\u7684\u540C\u7C7B\u7269\u4EF6\uFF1ApropId\u5F15\u7528\u73B0\u6709\u7D20\u6750\uFF0Ccount\u4E3A\u542B\u539F\u4EF6\u7684\u603B\u6570\u91CF\uFF0CsceneIndices\u5217\u9700\u8981\u8FD9\u4E9B\u5B9E\u4F8B\u7684\u5206\u5E55\u3002\u540C\u4E00\u5F20\u56FE\u7247\u590D\u7528\uFF0C\u4E0D\u91CD\u65B0\u751F\u56FE\uFF1B\u5404\u5B9E\u4F8B\u4F1A\u6709\u72EC\u7ACB\u4F4D\u7F6E\u548C\u52A8\u4F5C\u3002\u7528\u5C11\u91CF\u4EE3\u8868\u7269\u8BB2\u6E05\u4E00\u7FA4\u6216\u4E00\u7530\uFF0C\u4E0D\u8FFD\u6C42\u753B\u6EE1\uFF1B\u4E0D\u662F\u5267\u60C5\u9700\u8981\u5C31\u4E0D\u590D\u5236\u3002\u76F8\u90BB\u5E55\u4FDD\u6301\u6570\u91CF\u4E0E\u4F4D\u7F6E\u8FDE\u7EED\uFF0C\u53D8\u5316\u540E\u7684\u5BF9\u5E94\u72B6\u6001\u4E5F\u8981\u4FDD\u7559\u8FD9\u4E9B\u5B9E\u4F8B\uFF1B\u5DF2\u6709\u5B9E\u4F8B\u5219\u4E0D\u91CD\u590D\u6DFB\u52A0\u3002\u6CA1\u6709\u6570\u91CF\u7F3A\u53E3\u5219copies\u4E3A\u7A7A\u3002\u53EA\u8FD4\u56DEschema JSON\u3002`;
var propStateSchema = {
  type: "object",
  properties: { variants: { type: "array", items: { type: "object", properties: {
    sourcePropId: { type: "string" },
    name: { type: "string" },
    prompt: { type: "string" },
    sceneIndices: { type: "array", items: { type: "integer", minimum: 0 } }
  }, required: ["sourcePropId", "name", "prompt", "sceneIndices"], additionalProperties: false } }, copies: { type: "array", items: { type: "object", properties: { propId: { type: "string" }, count: { type: "integer", minimum: 2 }, sceneIndices: { type: "array", items: { type: "integer", minimum: 0 } } }, required: ["propId", "count", "sceneIndices"], additionalProperties: false } } },
  required: ["variants", "copies"],
  additionalProperties: false
};
function propStateContext(play) {
  return {
    title: play.title,
    storyTreatment: play.storyTreatment,
    props: play.props,
    scenes: play.scenes.map((scene, sceneIndex) => ({ sceneIndex, title: scene.title, plain: scene.plain, beats: scene.beats, props: scene.props }))
  };
}
function applyPropStates(play, plan) {
  const originalProps = new Map(play.props.map((p) => [p.id, p]));
  const remaps = play.scenes.map(() => /* @__PURE__ */ new Map());
  const variants = plan.variants.map((variant, index) => {
    const original = originalProps.get(variant.sourcePropId);
    if (!original || original.sourcePropId) throw new Error("\u9053\u5177\u72B6\u6001\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u539F\u59CB\u7D20\u6750");
    if (!variant.name.trim() || !variant.prompt.trim() || !variant.sceneIndices.length) throw new Error("\u9053\u5177\u72B6\u6001\u7F3A\u5C11\u5916\u89C2\u6216\u4F7F\u7528\u5206\u5E55");
    const id = `${original.id}-state-${index + 1}`;
    if (originalProps.has(id)) throw new Error("\u9053\u5177\u72B6\u6001\u7F16\u53F7\u91CD\u590D");
    for (const sceneIndex of variant.sceneIndices) {
      const scene = play.scenes[sceneIndex];
      if (!Number.isInteger(sceneIndex) || !scene || !scene.props.includes(original.id)) throw new Error("\u9053\u5177\u72B6\u6001\u4E0D\u5C5E\u4E8E\u6307\u5B9A\u5206\u5E55");
      if (scene.visualStaging) throw new Error("\u9053\u5177\u72B6\u6001\u5FC5\u987B\u5728\u5B9E\u9645\u7D20\u6750\u6392\u6F14\u524D\u786E\u5B9A");
      if (remaps[sceneIndex].has(original.id)) throw new Error("\u540C\u4E00\u5206\u5E55\u7684\u9053\u5177\u72B6\u6001\u51B2\u7A81");
      remaps[sceneIndex].set(original.id, id);
    }
    return { ...original, id, name: variant.name, prompt: variant.prompt, sourcePropId: original.id };
  });
  const prepared = { ...play, propStateVersion: PROP_STATE_VERSION, props: [...play.props, ...variants], scenes: play.scenes.map((scene, index) => {
    const remap = (id) => remaps[index].get(id) || id;
    return {
      ...scene,
      props: scene.props.map(remap),
      propTracks: scene.propTracks.map((track) => ({ ...track, propId: remap(track.propId) })),
      performance: { ...scene.performance, phrases: scene.performance.phrases.map((phrase) => ({ ...phrase, propId: remap(phrase.propId) })) }
    };
  }) };
  const copied = /* @__PURE__ */ new Set();
  for (const copy of plan.copies || []) {
    const source = originalProps.get(copy.propId);
    if (!source || source.assetSourcePropId || !Number.isInteger(copy.count) || copy.count < 2 || !copy.sceneIndices.length) throw new Error("\u9053\u5177\u5B9E\u4F8B\u7F3A\u5C11\u6709\u6548\u539F\u4EF6\u3001\u6570\u91CF\u6216\u5206\u5E55");
    for (const sceneIndex of copy.sceneIndices) {
      const scene = prepared.scenes[sceneIndex];
      if (!Number.isInteger(sceneIndex) || !scene || !play.scenes[sceneIndex].props.includes(copy.propId)) throw new Error("\u9053\u5177\u5B9E\u4F8B\u4E0D\u5C5E\u4E8E\u6307\u5B9A\u5206\u5E55");
      if (scene.visualStaging) throw new Error("\u9053\u5177\u5B9E\u4F8B\u5FC5\u987B\u5728\u5B9E\u9645\u7D20\u6750\u6392\u6F14\u524D\u786E\u5B9A");
      const key = `${sceneIndex}:${copy.propId}`;
      if (copied.has(key)) throw new Error("\u9053\u5177\u5B9E\u4F8B\u91CD\u590D");
      copied.add(key);
      const sourceId = remaps[sceneIndex].get(copy.propId) || copy.propId;
      const state = prepared.props.find((p) => p.id === sourceId);
      for (let index = 1; index < copy.count; index++) {
        const id = `${sourceId}-copy-${index + 1}`;
        if (!prepared.props.some((p) => p.id === id)) prepared.props.push({ ...state, id, name: `${state.name}\uFF08${index + 1}\uFF09`, assetSourcePropId: sourceId });
        if (scene.props.includes(id)) throw new Error("\u9053\u5177\u5B9E\u4F8B\u7F16\u53F7\u91CD\u590D");
        scene.props.push(id);
        const track = scene.propTracks.find((t) => t.propId === sourceId);
        if (track) scene.propTracks.push({ ...track, propId: id });
      }
    }
  }
  return prepared;
}

// dianjing-world/shadow-workflow/index.ts
import { createHash } from "node:crypto";
import { access, mkdir as mkdir2, readFile as readFile2, writeFile as writeFile2 } from "node:fs/promises";
import { join as join3 } from "node:path";
import sharp4 from "sharp";

// dianjing-world/shadow-workflow/foot-landmarks.ts
function soleLandmarks(data, width, height, channels, kneeY, owns) {
  let bottom = -1;
  for (let y = height - 1; y > kneeY && bottom < 0; y--) for (let x = 0; x < width; x++) {
    const p = y * width + x;
    if (owns(p) && data[p * channels + channels - 1] > 128) {
      bottom = y;
      break;
    }
  }
  if (bottom <= kneeY) return;
  const depth = Math.max(3, Math.round((bottom - kneeY) * 0.08));
  let best;
  for (let y = Math.max(Math.ceil(kneeY), bottom - depth); y <= bottom; y++) {
    let left = width, right = -1;
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (owns(p) && data[p * channels + channels - 1] > 128) {
        left = Math.min(left, x);
        right = x;
      }
    }
    if (right > left && (!best || right - left > best.right - best.left)) best = { y, left, right };
  }
  if (!best) return;
  const candidates = [];
  for (let x = best.left; x <= best.right; x++) {
    const p = best.y * width + x;
    if (owns(p) && data[p * channels + channels - 1] > 128) candidates.push(x);
  }
  if (candidates.length < 2) return;
  return { toe: { x: candidates[Math.floor((candidates.length - 1) * 0.08)], y: best.y }, heel: { x: candidates[Math.ceil((candidates.length - 1) * 0.92)], y: best.y } };
}

// dianjing-world/shadow-workflow/director-assets.ts
var stageVisualFields = ["background", "midground", "foreground", "lighting", "atmosphere"];
function hasAffirmativeStagePropMention(text2, name) {
  if (!name || !text2.includes(name)) return false;
  return text2.split(/[。；;\n]/u).some((sentence) => {
    let from = 0;
    while (from < sentence.length) {
      const index = sentence.indexOf(name, from);
      if (index < 0) return false;
      const prefix = sentence.slice(Math.max(0, index - 96), index);
      const excluded = /(?:无|禁止|避免|不得|严禁|暗示|象征|隐喻|寓意|不(?:出现|摆放|设置|包含|绘制|画出|放置|置入|设有|设|放|摆|留|用|要|可)?)[^。；;\n]{0,96}$/u.test(prefix);
      const clause = (sentence.slice(0, index).split(/[，,]/u).at(-1) || "") + sentence.slice(index).split(/[，,]/u)[0];
      const separatePlacement = /(?:供|为|给)[^，,]{0,60}(?:后续|独立|另行)[^，,]{0,60}(?:配置|摆放|放置|叠加|操纵|表演)/u.test(clause) || /(?:留出|预留|保留)[^，,]{0,60}(?:道具|独立)[^，,]{0,40}(?:空间|位置|区域)/u.test(clause);
      if (!excluded && !separatePlacement) return true;
      from = index + name.length;
    }
    return false;
  });
}
function inspectStagePropConflicts(plan) {
  return plan.settings.flatMap((setting) => {
    const visual = setting;
    const text2 = stageVisualFields.map((key) => typeof visual[key] === "string" ? visual[key] : "").join("\uFF1B");
    return plan.props.filter((prop) => hasAffirmativeStagePropMention(text2, prop.name)).map((prop) => `\u573A\u666F ${setting.id} \u628A\u72EC\u7ACB\u9053\u5177\u201C${prop.name}\u201D\u753B\u8FDB\u4E86\u80CC\u666F`);
  });
}

// dianjing-world/shadow-workflow/index.ts
var SKELETON_WORKFLOW_VERSION = "7.0.0";
var SKELETON_WORKFLOW_ID = "prebuilt-category-svg-rig-v7";
var SKELETON_GENERATION_GUIDE = `\u9884\u5236\u5206\u7C7B SVG \u9AA8\u67B6\u5408\u540C\uFF1A\u666E\u901A\u6587\u751F\u3001\u9AD8\u5927\u6B66\u5C06\u3001\u8001\u4EBA\u8C0B\u58EB\u3001\u5973\u6027\u3001\u513F\u7AE5\u3001\u5154\u3001\u864E\u3001\u9F99\u76F4\u63A5\u9009\u62E9\u5DF2\u7ECF\u5199\u597D\u5E76\u901A\u8FC7\u7ED3\u6784\u6821\u9A8C\u7684 SVG \u9AA8\u67B6\uFF0C\u7EDD\u4E0D\u9010\u89D2\u8272\u8C03\u7528\u6A21\u578B\u53D1\u660E\u8F74\u5FC3\u3002\u89D2\u8272\u5DEE\u5F02\u4E3B\u8981\u7531\u8138\u8C31\u3001\u51A0\u5E3D\u3001\u670D\u88C5\u3001\u96D5\u82B1\u548C\u914D\u8272\u7684\u76AE\u6599\u63D0\u793A\u5B8C\u6210\u3002\u53EA\u6709\u4E24\u79CD\u4F8B\u5916\u5141\u8BB8\u6A21\u578B\u4E34\u65F6\u751F\u6210\u9AA8\u67B6\uFF1Arig=animal \u7684\u5176\u4ED6/\u5947\u7279\u52A8\u7269\uFF0C\u6216\u8EAB\u4EFD\u3001\u5916\u5F62\u3001\u526A\u5F71\u660E\u786E\u8BF4\u660E\u72EC\u81C2\u3001\u65AD\u81C2\u3001\u65E0\u81C2\u3001\u72EC\u817F\u3001\u65AD\u817F\u3001\u65E0\u817F\u7B49\u4F1A\u5220\u9664\u6807\u51C6\u80A2\u4F53\u94FE\u7684\u7279\u6B8A\u8EAB\u4F53\u4EBA\u7269\u3002\u4F8B\u5916\u63D0\u793A\u5FC5\u987B\u53EA\u6539\u771F\u5B9E\u8EAB\u4F53\u7ED3\u6784\uFF0C\u4E0D\u80FD\u56E0\u80D6\u7626\u3001\u9AD8\u77EE\u3001\u670D\u9970\u3001\u6B66\u5668\u3001\u5750\u9A91\u6216\u5938\u5F20\u59FF\u52BF\u8BEF\u89E6\u53D1\u3002\u7A0B\u5E8F\u7EE7\u7EED\u6821\u9A8C SVG \u5B89\u5168\u3001\u7236\u5B50\u94FE\u3001\u52A8\u4F5C\u901A\u9053\u3001\u8F74\u5FC3\u91CD\u53E0\u3001\u53EF\u6E32\u67D3\u548C\u4E09\u59FF\u6001\u88C5\u914D\u3002`;
var HUAXIAN_STYLE_PACK = {
  schemaVersion: "1.0.0",
  id: "huaxian-wanwanqiang-digital-reference-v1",
  name: "\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u6570\u5B57\u6392\u6F14\u53C2\u8003",
  boundary: "\u53C2\u8003\u534E\u53BF\u76AE\u5F71\u7684\u9020\u578B\u3001\u5F71\u7A97\u3001\u7B7E\u6746\u548C\u8868\u6F14\u7EC4\u7EC7\u65B9\u5F0F\uFF1B\u4E0D\u5192\u5145\u4F20\u627F\u4EBA\u6F14\u51FA\u6216\u771F\u5B9E\u7897\u7897\u8154\u5F55\u97F3\u3002",
  visual: {
    material: ["\u67D3\u8272\u725B\u76AE", "\u7C97\u9ED1\u96D5\u7EBF", "\u94DC\u94C6\u9489", "\u514B\u5236\u9542\u7A7A", "\u7EB8\u5E55\u900F\u5149"],
    palette: ["\u8D6D\u91D1", "\u6731\u7EA2", "\u9752\u7EFF", "\u58A8\u9ED1"],
    roleRule: "\u89D2\u8272\u5148\u7531\u8EAB\u6BB5\u548C\u526A\u5F71\u533A\u5206\uFF0C\u518D\u4EE5\u8138\u8C31\u3001\u51A0\u5E3D\u3001\u670D\u88C5\u548C\u914D\u8272\u5F3A\u5316\u8EAB\u4EFD\u3002",
    forbidden: ["\u5199\u5B9E\u4EBA\u50CF", "3D \u6A21\u578B", "\u540C\u4E00\u6B63\u9762\u73A9\u5076\u6362\u8863", "\u5728\u76AE\u6599\u4E2D\u7ED8\u5236\u5267\u60C5\u9053\u5177", "\u628A\u80CC\u666F\u753B\u8FDB\u89D2\u8272\u76AE\u6599"]
  },
  stage: {
    screen: "\u767D\u7EB8\u5F71\u7A97\u4E0E\u80CC\u5149",
    layers: ["\u8FDC\u666F", "\u4E2D\u666F", "\u6F14\u5458\u6D3B\u52A8\u5C42", "\u72EC\u7ACB\u9053\u5177\u5C42", "\u524D\u666F\u906E\u6321", "\u706F\u5149\u4E0E\u73AF\u5883\u5C42"]
  }
};
var HUMAN_CANVAS = { width: 1024, height: 1536 };
var ANIMAL_CANVAS = { width: 1536, height: 1024 };
var humanParts = [
  {
    id: "torso",
    label: "\u8EAF\u5E72",
    jointId: "torso",
    legacyJoint: "root",
    parentId: null,
    pivot: { x: 502, y: 860 },
    rotation: { min: -18, max: 18 },
    zIndex: 30,
    maskSvg: '<path d="M385 318 424 298 424 278 572 288 572 316 616 340 650 390 654 806 624 914 388 914 352 806 354 407Z"/>'
  },
  {
    id: "head",
    label: "\u5934\u4E0E\u51A0",
    jointId: "head",
    legacyJoint: "head",
    parentId: "torso",
    pivot: { x: 500, y: 304 },
    rotation: { min: -28, max: 28 },
    zIndex: 42,
    maskSvg: '<path d="M366 170C373 107 427 67 498 66 573 66 632 111 640 176 647 232 618 277 572 297L572 321 424 307 424 286C382 262 360 219 366 170Z"/><path d="M338 135 420 40 590 50 690 142 610 178 390 180Z"/>'
  },
  {
    id: "left-upper-arm",
    label: "\u5DE6\u4E0A\u81C2",
    jointId: "left-shoulder",
    legacyJoint: "lu",
    parentId: "torso",
    pivot: { x: 385, y: 450 },
    rotation: { min: -92, max: 92 },
    zIndex: 18,
    maskSvg: '<path d="M386 424C347 425 329 452 313 489L244 628C231 659 241 687 270 699 299 710 322 694 336 665L405 519C422 483 423 444 386 424Z"/><circle cx="385" cy="450" r="48"/><circle cx="276" cy="646" r="44"/>'
  },
  {
    id: "left-forearm-hand",
    label: "\u5DE6\u524D\u81C2\u4E0E\u624B",
    jointId: "left-elbow",
    legacyJoint: "lf",
    parentId: "left-upper-arm",
    pivot: { x: 276, y: 646 },
    rotation: { min: -105, max: 105 },
    zIndex: 16,
    maskSvg: '<path d="M278 626C246 618 224 638 216 671L175 817C166 850 180 878 211 887 243 896 267 877 276 844L316 698C325 665 310 635 278 626Z"/><path d="M180 838C143 852 133 889 150 924L183 982 226 955 244 893C247 866 214 826 180 838Z"/><circle cx="276" cy="646" r="44"/><circle cx="226" cy="834" r="40"/>'
  },
  {
    id: "right-upper-arm",
    label: "\u53F3\u4E0A\u81C2",
    jointId: "right-shoulder",
    legacyJoint: "ru",
    parentId: "torso",
    pivot: { x: 616, y: 450 },
    rotation: { min: -92, max: 92 },
    zIndex: 38,
    maskSvg: '<path d="M611 425C651 425 670 451 686 488L744 628C757 659 746 687 717 699 688 710 664 694 651 665L592 520C577 482 574 444 611 425Z"/><circle cx="616" cy="450" r="48"/><circle cx="697" cy="646" r="44"/>'
  },
  {
    id: "right-forearm-hand",
    label: "\u53F3\u524D\u81C2\u4E0E\u624B",
    jointId: "right-elbow",
    legacyJoint: "rf",
    parentId: "right-upper-arm",
    pivot: { x: 697, y: 646 },
    rotation: { min: -105, max: 105 },
    zIndex: 40,
    maskSvg: '<path d="M713 626C744 618 767 638 775 671L816 817C825 850 811 878 780 887 748 896 724 877 715 844L675 698C666 665 681 635 713 626Z"/><path d="M811 838C848 852 858 889 841 924L808 982 765 955 747 893C744 866 777 826 811 838Z"/><circle cx="697" cy="646" r="44"/><circle cx="785" cy="834" r="40"/>'
  },
  {
    id: "left-thigh",
    label: "\u5DE6\u5927\u817F",
    jointId: "left-hip",
    legacyJoint: "ll",
    parentId: "torso",
    pivot: { x: 420, y: 900 },
    rotation: { min: -58, max: 58 },
    zIndex: 20,
    maskSvg: '<path d="M390 868 499 868 465 1088C459 1120 433 1138 400 1132 367 1126 351 1100 358 1068Z"/><circle cx="420" cy="900" r="49"/><circle cx="387" cy="1082" r="49"/>'
  },
  {
    id: "left-shin-foot",
    label: "\u5DE6\u5C0F\u817F\u4E0E\u811A",
    jointId: "left-knee",
    legacyJoint: "ll",
    parentId: "left-thigh",
    pivot: { x: 387, y: 1082 },
    rotation: { min: -72, max: 72 },
    zIndex: 19,
    maskSvg: '<path d="M399 1060C366 1057 344 1078 341 1112L318 1367C315 1402 336 1425 369 1428 402 1431 425 1410 428 1375L451 1121C454 1087 432 1063 399 1060Z"/><path d="M319 1355 424 1355 496 1429C507 1446 497 1465 476 1468L300 1467C278 1463 275 1440 290 1424Z"/><circle cx="387" cy="1082" r="49"/><circle cx="350" cy="1376" r="43"/>'
  },
  {
    id: "right-thigh",
    label: "\u53F3\u5927\u817F",
    jointId: "right-hip",
    legacyJoint: "rl",
    parentId: "torso",
    pivot: { x: 586, y: 900 },
    rotation: { min: -58, max: 58 },
    zIndex: 28,
    maskSvg: '<path d="M517 868 626 868 658 1068C665 1100 649 1126 616 1132 583 1138 557 1120 551 1088Z"/><circle cx="586" cy="900" r="49"/><circle cx="615" cy="1082" r="49"/>'
  },
  {
    id: "right-shin-foot",
    label: "\u53F3\u5C0F\u817F\u4E0E\u811A",
    jointId: "right-knee",
    legacyJoint: "rl",
    parentId: "right-thigh",
    pivot: { x: 615, y: 1082 },
    rotation: { min: -72, max: 72 },
    zIndex: 27,
    maskSvg: '<path d="M617 1060C584 1063 562 1087 565 1121L588 1375C591 1410 614 1431 647 1428 680 1425 701 1402 698 1367L675 1112C672 1078 650 1057 617 1060Z"/><path d="M592 1355 697 1355 726 1424C741 1440 738 1463 716 1467L540 1468C519 1465 509 1446 520 1429Z"/><circle cx="615" cy="1082" r="49"/><circle cx="646" cy="1376" r="43"/>'
  }
];
var rabbitParts = [
  { id: "body", label: "\u5154\u8EAF\u5E72", jointId: "body", legacyJoint: "root", parentId: null, pivot: { x: 700, y: 480 }, rotation: { min: -20, max: 20 }, zIndex: 30, maskSvg: '<path d="M327 300C374 268 422 258 470 270 525 224 619 213 710 235 828 264 902 340 889 437 878 526 787 568 660 552L463 516C385 502 330 455 312 392Z"/>' },
  { id: "head-ears", label: "\u5154\u5934\u4E0E\u53CC\u8033", jointId: "head", legacyJoint: "head", parentId: "body", pivot: { x: 350, y: 360 }, rotation: { min: -26, max: 26 }, zIndex: 34, maskSvg: '<path d="M180 275C231 234 314 236 363 282 411 327 401 407 347 450 295 491 212 475 176 420 144 371 148 315 180 275Z"/><path d="M231 282C188 226 160 139 183 57 252 102 287 183 279 276Z"/><path d="M276 270C260 197 273 112 325 53 360 133 340 226 316 292Z"/><circle cx="350" cy="360" r="42"/>' },
  { id: "tail", label: "\u5154\u5C3E", jointId: "tail", legacyJoint: "tail", parentId: "body", pivot: { x: 875, y: 360 }, rotation: { min: -34, max: 34 }, zIndex: 32, maskSvg: '<circle cx="895" cy="342" r="78"/>' },
  { id: "front-upper-leg", label: "\u5154\u524D\u817F\u4E0A\u8282", jointId: "front-shoulder", legacyJoint: "front", parentId: "body", pivot: { x: 441, y: 432 }, rotation: { min: -76, max: 76 }, zIndex: 40, maskSvg: '<path d="M421 413C452 398 480 416 484 449L470 585C466 612 444 625 416 617 390 609 380 586 387 558Z"/><circle cx="441" cy="432" r="45"/><circle cx="430" cy="595" r="41"/>' },
  { id: "front-lower-leg", label: "\u5154\u524D\u817F\u4E0B\u8282\u4E0E\u8DB3", jointId: "front-knee", legacyJoint: "front", parentId: "front-upper-leg", pivot: { x: 430, y: 595 }, rotation: { min: -88, max: 88 }, zIndex: 41, maskSvg: '<path d="M411 575C435 555 464 561 481 585L526 650C541 673 526 697 499 696L395 691C366 687 354 661 372 639Z"/><circle cx="430" cy="595" r="41"/>' },
  { id: "rear-thigh", label: "\u5154\u540E\u817F\u5927\u817F", jointId: "rear-hip", legacyJoint: "rear", parentId: "body", pivot: { x: 779, y: 440 }, rotation: { min: -76, max: 76 }, zIndex: 20, maskSvg: '<path d="M733 423C771 389 825 400 845 445 863 486 843 531 799 555L690 606C654 620 621 599 623 563 625 536 648 516 676 492Z"/><circle cx="779" cy="440" r="49"/><circle cx="704" cy="594" r="45"/>' },
  { id: "rear-shin-foot", label: "\u5154\u540E\u817F\u5C0F\u817F\u4E0E\u8DB3", jointId: "rear-knee", legacyJoint: "rear", parentId: "rear-thigh", pivot: { x: 704, y: 594 }, rotation: { min: -88, max: 88 }, zIndex: 19, maskSvg: '<path d="M704 573C748 545 796 560 812 599L840 646 936 665C971 674 973 705 940 717L780 720C746 717 729 700 721 678L676 621C662 602 676 584 704 573Z"/><circle cx="704" cy="594" r="45"/>' }
];
var tigerParts = [
  { id: "body", label: "\u517D\u8EAF\u5E72", jointId: "body", legacyJoint: "root", parentId: null, pivot: { x: 820, y: 690 }, rotation: { min: -20, max: 20 }, zIndex: 30, maskSvg: '<path d="M390 335C470 247 648 217 850 232 1076 248 1234 355 1238 510 1243 675 1078 747 842 715L548 664C430 642 353 571 340 470Z"/>' },
  { id: "head-ears", label: "\u517D\u5934\u4E0E\u8033", jointId: "head", legacyJoint: "head", parentId: "body", pivot: { x: 390, y: 430 }, rotation: { min: -28, max: 28 }, zIndex: 34, maskSvg: '<path d="M198 345C258 290 354 288 422 344 490 402 489 508 417 568 345 627 239 606 189 531 149 470 151 387 198 345Z"/><path d="M217 346 235 226 320 312 365 219 400 350"/><circle cx="405" cy="430" r="48"/>' },
  { id: "tail", label: "\u517D\u5C3E", jointId: "tail", legacyJoint: "tail", parentId: "body", pivot: { x: 1230, y: 483 }, rotation: { min: -62, max: 62 }, zIndex: 28, maskSvg: '<path d="M1209 346C1342 230 1453 270 1420 360 1392 435 1288 424 1230 483" stroke="#000" stroke-width="48" stroke-linecap="round" fill="none"/>' },
  { id: "front-upper-leg", label: "\u517D\u524D\u817F\u4E0A\u8282", jointId: "front-shoulder", legacyJoint: "front", parentId: "body", pivot: { x: 574, y: 572 }, rotation: { min: -76, max: 76 }, zIndex: 40, maskSvg: '<path d="M520 552 641 554 615 793 483 806Z"/><circle cx="574" cy="572" r="58"/><circle cx="548" cy="790" r="52"/>' },
  { id: "front-lower-leg", label: "\u517D\u524D\u817F\u4E0B\u8282\u4E0E\u722A", jointId: "front-knee", legacyJoint: "front", parentId: "front-upper-leg", pivot: { x: 548, y: 790 }, rotation: { min: -86, max: 86 }, zIndex: 41, maskSvg: '<path d="M479 770 610 770 670 871 445 876Z"/><circle cx="548" cy="790" r="52"/>' },
  { id: "rear-thigh", label: "\u517D\u540E\u817F\u5927\u817F", jointId: "rear-hip", legacyJoint: "rear", parentId: "body", pivot: { x: 1072, y: 572 }, rotation: { min: -76, max: 76 }, zIndex: 20, maskSvg: '<path d="M1002 559 1150 542 1120 792 970 806Z"/><circle cx="1072" cy="572" r="62"/><circle cx="1042" cy="790" r="54"/>' },
  { id: "rear-shin-foot", label: "\u517D\u540E\u817F\u5C0F\u817F\u4E0E\u722A", jointId: "rear-knee", legacyJoint: "rear", parentId: "rear-thigh", pivot: { x: 1042, y: 790 }, rotation: { min: -86, max: 86 }, zIndex: 19, maskSvg: '<path d="M966 770 1118 770 1215 867 940 876Z"/><circle cx="1042" cy="790" r="54"/>' }
];
var dragonParts = [
  { id: "dragon-body", label: "\u82CD\u9F99\u957F\u8EAF", jointId: "body", legacyJoint: "root", parentId: null, pivot: { x: 760, y: 500 }, rotation: { min: -20, max: 20 }, zIndex: 30, maskSvg: '<path d="M350 360C470 258 628 258 738 352 842 442 936 344 1128 360L1160 590C1015 682 862 654 756 570 638 476 522 602 370 570Z"/>' },
  { id: "dragon-head", label: "\u9F99\u9996\u53CC\u89D2", jointId: "head", legacyJoint: "head", parentId: "dragon-body", pivot: { x: 390, y: 430 }, rotation: { min: -32, max: 32 }, zIndex: 42, maskSvg: '<path d="M126 346C188 276 300 274 398 330 474 374 488 470 414 530 332 596 210 558 150 486 112 440 102 386 126 346Z"/><path d="M246 312 208 166 292 238 338 126 374 326Z"/><path d="M142 410 50 452 170 476Z"/><circle cx="390" cy="430" r="58"/>' },
  { id: "dragon-mane", label: "\u9B23\u6BDB\u987B\u9AEF", jointId: "mane", legacyJoint: "head", parentId: "dragon-head", pivot: { x: 286, y: 496 }, rotation: { min: -24, max: 24 }, zIndex: 44, maskSvg: '<path d="M228 454 292 438 342 486 324 570 282 530 238 590 246 520 188 548Z"/><circle cx="286" cy="496" r="34"/>' },
  { id: "dragon-tail-base", label: "\u9F99\u5C3E\u6839", jointId: "tail-base", legacyJoint: "tail", parentId: "dragon-body", pivot: { x: 1080, y: 480 }, rotation: { min: -48, max: 48 }, zIndex: 26, maskSvg: '<path d="M1034 420C1140 390 1260 414 1328 482L1302 598C1212 626 1118 580 1044 548Z"/><circle cx="1080" cy="480" r="58"/><circle cx="1260" cy="520" r="48"/>' },
  { id: "dragon-tail-tip", label: "\u9F99\u5C3E\u68A2", jointId: "tail-tip", legacyJoint: "tail", parentId: "dragon-tail-base", pivot: { x: 1260, y: 520 }, rotation: { min: -62, max: 62 }, zIndex: 25, maskSvg: '<path d="M1222 480C1334 430 1434 448 1500 514 1424 570 1340 602 1240 566Z"/><circle cx="1260" cy="520" r="48"/>' },
  { id: "front-upper-leg", label: "\u8FD1\u4FA7\u524D\u9F99\u817F", jointId: "front-shoulder", legacyJoint: "front", parentId: "dragon-body", pivot: { x: 600, y: 540 }, rotation: { min: -78, max: 78 }, zIndex: 40, maskSvg: '<path d="M548 516 656 514 626 766 520 776Z"/><circle cx="600" cy="540" r="54"/><circle cx="566" cy="754" r="48"/>' },
  { id: "front-claw", label: "\u8FD1\u4FA7\u524D\u9F99\u722A", jointId: "front-knee", legacyJoint: "front", parentId: "front-upper-leg", pivot: { x: 566, y: 754 }, rotation: { min: -88, max: 88 }, zIndex: 41, maskSvg: '<path d="M518 730 620 730 668 840 604 822 566 874 532 822 474 850Z"/><circle cx="566" cy="754" r="48"/>' },
  { id: "rear-upper-leg", label: "\u8FD1\u4FA7\u540E\u9F99\u817F", jointId: "rear-hip", legacyJoint: "rear", parentId: "dragon-body", pivot: { x: 960, y: 560 }, rotation: { min: -78, max: 78 }, zIndex: 38, maskSvg: '<path d="M902 532 1020 530 1038 780 918 786Z"/><circle cx="960" cy="560" r="58"/><circle cx="984" cy="766" r="50"/>' },
  { id: "rear-claw", label: "\u8FD1\u4FA7\u540E\u9F99\u722A", jointId: "rear-knee", legacyJoint: "rear", parentId: "rear-upper-leg", pivot: { x: 984, y: 766 }, rotation: { min: -88, max: 88 }, zIndex: 39, maskSvg: '<path d="M930 740 1038 740 1106 846 1032 826 990 884 950 826 888 854Z"/><circle cx="984" cy="766" r="50"/>' },
  { id: "front-far-leg", label: "\u8FDC\u4FA7\u524D\u9F99\u817F", jointId: "front-far", legacyJoint: "root", parentId: "dragon-body", pivot: { x: 700, y: 548 }, rotation: { min: -35, max: 35 }, zIndex: 16, maskSvg: '<path d="M654 522 746 524 764 790 662 790Z"/><circle cx="700" cy="548" r="46"/>' },
  { id: "rear-far-leg", label: "\u8FDC\u4FA7\u540E\u9F99\u817F", jointId: "rear-far", legacyJoint: "root", parentId: "dragon-body", pivot: { x: 1040, y: 558 }, rotation: { min: -35, max: 35 }, zIndex: 15, maskSvg: '<path d="M994 532 1088 532 1130 798 1026 802Z"/><circle cx="1040" cy="558" r="46"/>' }
];
var HUMAN_PROFILES = {
  human: { templateId: "prebuilt-human-civil-v2", scaleX: 0.96, scaleY: 1, translateX: 20, translateY: 0 },
  warrior: { templateId: "prebuilt-human-warrior-v2", scaleX: 1, scaleY: 1, translateX: 0, translateY: 0 },
  elder: { templateId: "prebuilt-human-elder-v2", scaleX: 0.9, scaleY: 0.98, translateX: 52, translateY: 24 },
  woman: { templateId: "prebuilt-human-dan-v2", scaleX: 0.86, scaleY: 0.99, translateX: 72, translateY: 12 },
  child: { templateId: "prebuilt-human-child-v2", scaleX: 0.76, scaleY: 0.82, translateX: 123, translateY: 250 }
};
var HUMAN_PROFILE_SHAPES = {
  human: {
    torso: '<path d="M365 304 430 280 574 288 638 324 664 430 654 812 624 924 388 924 344 812 346 420Z"/>',
    head: '<path d="M366 170C373 107 427 67 498 66 573 66 632 111 640 176 647 232 618 277 572 297L572 321 424 307 424 286C382 262 360 219 366 170Z"/><path d="M350 130 430 52 590 58 676 142 610 178 390 180Z"/>'
  },
  warrior: {
    torso: '<path d="M320 310 420 278 584 286 690 326 724 456 676 820 640 940 370 940 318 820 286 456Z"/><path d="M302 420 706 420 666 520 340 520Z"/>',
    head: '<path d="M352 174C360 98 424 54 504 56 590 58 650 112 654 184 658 246 622 286 574 310L426 310C380 278 346 236 352 174Z"/><path d="M320 138 390 46 504 18 620 48 704 142 630 182 376 182Z"/>'
  },
  elder: {
    torso: '<path d="M368 312 432 286 566 294 632 338 648 450 622 812 604 928 404 928 366 820 340 444Z"/><path d="M390 720 618 720 650 920 362 920Z"/>',
    head: '<path d="M378 176C386 112 438 76 500 78 566 80 620 124 626 186 630 240 604 278 560 304L432 304C392 276 372 232 378 176Z"/><path d="M414 294 472 306 452 430 514 384 558 438 580 306 610 292Z"/><path d="M386 134 442 72 568 78 638 142 594 174 414 176Z"/>'
  },
  woman: {
    torso: '<path d="M350 320 426 286 574 292 650 330 670 458 638 720 688 930 332 930 374 720 332 458Z"/><path d="M360 700 644 700 710 940 304 940Z"/>',
    head: '<path d="M376 174C382 106 436 68 502 70 570 72 624 118 630 184 634 240 606 282 562 306L432 306C394 276 370 232 376 174Z"/><path d="M350 150 426 70 574 74 664 154 602 184 404 184Z"/><path d="M576 94 646 36 630 138Z"/>'
  },
  child: {
    torso: '<path d="M354 330 426 296 576 300 648 336 660 450 632 790 618 918 390 918 360 790 342 450Z"/>',
    head: '<path d="M346 176C352 94 420 42 504 44 590 46 658 104 662 184 666 252 626 298 574 324L424 320C376 292 340 246 346 176Z"/><path d="M344 126 418 58 590 64 672 134 612 174 390 176Z"/>'
  }
};
var colorByPart = ["#c8922d", "#d8ab3d", "#396f9f", "#4e90cb", "#b94a3f", "#df594d", "#3e875c", "#52a56f", "#32744f", "#469765"];
function transformPoint(point2, profile) {
  return { x: Math.round(point2.x * profile.scaleX + profile.translateX), y: Math.round(point2.y * profile.scaleY + profile.translateY) };
}
function humanManifest(role) {
  const profile = HUMAN_PROFILES[role.rig] || HUMAN_PROFILES.human;
  const shapes = HUMAN_PROFILE_SHAPES[role.rig] || HUMAN_PROFILE_SHAPES.human;
  const transform = `translate(${profile.translateX} ${profile.translateY}) scale(${profile.scaleX} ${profile.scaleY})`;
  const parts = humanParts.map((part) => ({ ...part, maskSvg: shapes[part.id] || part.maskSvg, pivot: transformPoint(part.pivot, profile), transform }));
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    roleId: role.id,
    roleName: role.name,
    rigKind: role.rig,
    templateId: profile.templateId,
    designRationale: `\u9884\u5236${role.rig}\u5206\u7C7B\u9AA8\u67B6\uFF1B\u89D2\u8272\u5DEE\u5F02\u4EA4\u7ED9\u76AE\u6599\u9020\u578B\u3002`,
    canvas: HUMAN_CANVAS,
    neutralFacing: "screen-left",
    parts,
    propAnchors: [
      { id: "left-hand", partId: "left-forearm-hand", point: transformPoint({ x: 214, y: 858 }, profile) },
      { id: "right-hand", partId: "right-forearm-hand", point: transformPoint({ x: 800, y: 858 }, profile) },
      { id: "waist", partId: "torso", point: transformPoint({ x: 520, y: 820 }, profile) }
    ],
    testPoses: [
      { id: "neutral", label: "\u4E2D\u7ACB\u62FC\u5408" },
      { id: "arm-extremes", label: "\u53CC\u81C2\u6700\u5927\u62AC\u8D77" },
      { id: "joint-flex", label: "\u8098\u819D\u6700\u5927\u5F2F\u66F2" }
    ]
  };
}
function animalManifest(role) {
  const parts = role.rig === "rabbit" ? rabbitParts : role.rig === "dragon" ? dragonParts : tigerParts;
  const templateId = role.rig === "rabbit" ? "prebuilt-animal-rabbit-v2" : role.rig === "dragon" ? "prebuilt-animal-dragon-v2" : role.rig === "tiger" ? "prebuilt-animal-tiger-v2" : "prebuilt-animal-quadruped-v2";
  const headPartId = role.rig === "dragon" ? "dragon-head" : "head-ears";
  const mouth = role.rig === "rabbit" ? { x: 250, y: 470 } : role.rig === "dragon" ? { x: 150, y: 430 } : { x: 220, y: 500 };
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    roleId: role.id,
    roleName: role.name,
    rigKind: role.rig,
    templateId,
    designRationale: `\u9884\u5236${role.rig}\u5206\u7C7B\u9AA8\u67B6\uFF1B\u89D2\u8272\u5DEE\u5F02\u4EA4\u7ED9\u76AE\u6599\u9020\u578B\u3002`,
    canvas: ANIMAL_CANVAS,
    neutralFacing: "screen-left",
    parts,
    propAnchors: [{ id: "mouth", partId: headPartId, point: mouth }],
    testPoses: [
      { id: "neutral", label: "\u4E2D\u7ACB\u62FC\u5408" },
      { id: "arm-extremes", label: "\u524D\u540E\u817F\u6700\u5927\u5C55\u5F00" },
      { id: "joint-flex", label: "\u817F\u6839\u6700\u5927\u5F2F\u66F2" }
    ]
  };
}
function createPrebuiltPuppetManifest(role) {
  const manifest = ["rabbit", "tiger", "dragon", "animal"].includes(role.rig) ? animalManifest(role) : humanManifest(role);
  const audit = validatePuppetManifest(manifest);
  if (!audit.passed) throw new Error(`${role.name}\u9884\u5236\u9AA8\u67B6\u5408\u540C\u4E0D\u5408\u683C\uFF1A${audit.issues.join("\uFF1B")}`);
  return manifest;
}
function createPrebuiltPuppetManifests(roles) {
  return Object.fromEntries(roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name)).map((role) => [role.id, createPrebuiltPuppetManifest(role)]));
}
function createLegacyPuppetManifests(roles) {
  return createPrebuiltPuppetManifests(roles);
}
function normalizeRigMaskSvg(value, canvas) {
  const fragment = value.trim().replace(/^```(?:svg|xml)?\s*\n([\s\S]*?)\n```$/i, "$1").trim();
  const wrapper = fragment.match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>$/i);
  if (!wrapper) return fragment;
  const attributes = /* @__PURE__ */ new Map();
  let duplicate = false;
  const rest = wrapper[1].replace(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g, (_, name, _quote, content) => {
    duplicate ||= attributes.has(name);
    attributes.set(name, content);
    return "";
  });
  if (duplicate || rest.trim() || [...attributes.keys()].some((name) => !["xmlns", "width", "height", "viewBox"].includes(name))) return fragment;
  if (attributes.has("xmlns") && attributes.get("xmlns") !== "http://www.w3.org/2000/svg") return fragment;
  if (attributes.has("width") && Number(attributes.get("width")) !== canvas.width) return fragment;
  if (attributes.has("height") && Number(attributes.get("height")) !== canvas.height) return fragment;
  const viewBox = attributes.get("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (viewBox && (viewBox.length !== 4 || viewBox.some((n, i) => n !== [0, 0, canvas.width, canvas.height][i]))) return fragment;
  if (!viewBox && !(attributes.has("width") && attributes.has("height"))) return fragment;
  return wrapper[2].trim();
}
function validatePuppetManifest(manifest) {
  const issues = [];
  const ids = /* @__PURE__ */ new Set();
  const byId = /* @__PURE__ */ new Map();
  const rootParts = manifest.parts.filter((part) => part.parentId === null);
  if (rootParts.length !== 1) issues.push("\u9AA8\u67B6\u5FC5\u987B\u4E14\u53EA\u80FD\u6709\u4E00\u4E2A\u6839\u88C1\u7247");
  manifest.parts.forEach((part) => {
    if (ids.has(part.id)) issues.push(`\u88C1\u7247 ${part.id} \u91CD\u590D`);
    ids.add(part.id);
    byId.set(part.id, part);
    if (!part.maskSvg.trim() || !/^<(path|circle|ellipse|rect|polygon|g)\b/.test(part.maskSvg.trim())) issues.push(`\u88C1\u7247 ${part.id} \u6CA1\u6709\u6709\u6548 SVG \u906E\u7F69`);
    if (part.maskSvg.length > 8e4) issues.push(`\u88C1\u7247 ${part.id} \u7684 SVG \u906E\u7F69\u8FC7\u957F`);
    const svgTags = Array.from(part.maskSvg.matchAll(/<\s*\/?\s*([A-Za-z][\w:-]*)/g), (match) => match[1].toLowerCase());
    if (/<!|<\?/.test(part.maskSvg) || svgTags.some((tag) => !["path", "circle", "ellipse", "rect", "polygon", "g"].includes(tag))) issues.push(`\u88C1\u7247 ${part.id} \u542B\u5408\u540C\u5916 SVG \u6807\u7B7E`);
    if (/<\/?(?:script|image|use|foreignObject|style|defs|clipPath|mask|filter|animate|set|text)\b|\b(?:href|xlink:href|on[a-z]+|style)\s*=|(?:javascript|data|https?):|url\s*\(/i.test(part.maskSvg)) issues.push(`\u88C1\u7247 ${part.id} \u542B\u4E0D\u5B89\u5168\u6216\u5916\u90E8 SVG \u5185\u5BB9`);
    if (part.pivot.x < 0 || part.pivot.x > manifest.canvas.width || part.pivot.y < 0 || part.pivot.y > manifest.canvas.height) issues.push(`\u88C1\u7247 ${part.id} \u8F6C\u8F74\u8D8A\u51FA\u753B\u5E03`);
    if (!Number.isFinite(part.rotation.min) || !Number.isFinite(part.rotation.max) || part.rotation.min > part.rotation.max || part.rotation.min < -180 || part.rotation.max > 180) issues.push(`\u88C1\u7247 ${part.id} \u89D2\u5EA6\u9650\u5236\u65E0\u6548`);
  });
  manifest.parts.forEach((part) => {
    if (part.parentId && !ids.has(part.parentId)) issues.push(`\u88C1\u7247 ${part.id} \u7684\u7236\u88C1\u7247 ${part.parentId} \u4E0D\u5B58\u5728`);
  });
  manifest.parts.forEach((part) => {
    const visited = /* @__PURE__ */ new Set();
    let current = part;
    while (current?.parentId) {
      if (visited.has(current.id)) {
        issues.push(`\u88C1\u7247 ${part.id} \u7684\u7236\u5B50\u94FE\u5B58\u5728\u5FAA\u73AF`);
        break;
      }
      visited.add(current.id);
      current = byId.get(current.parentId);
    }
  });
  const exceptionalHuman = manifest.templateId.includes("-exceptional-") && !["rabbit", "tiger", "dragon", "animal"].includes(manifest.rigKind);
  const required = manifest.rigKind === "animal" ? ["root"] : exceptionalHuman ? ["root", "head"] : ["rabbit", "tiger", "dragon"].includes(manifest.rigKind) ? ["root", "head", "front", "rear", "tail"] : ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl"];
  const channels = new Set(manifest.parts.map((part) => part.legacyJoint));
  required.forEach((channel) => {
    if (!channels.has(channel)) issues.push(`\u7F3A\u5C11\u517C\u5BB9\u52A8\u4F5C\u901A\u9053 ${channel}`);
  });
  if (/^luna-(?:role|exceptional)-/.test(manifest.templateId)) {
    const animal = ["rabbit", "tiger", "dragon", "animal"].includes(manifest.rigKind);
    const minimum = manifest.rigKind === "animal" ? 1 : exceptionalHuman ? 2 : animal ? 7 : 10;
    const maximum = animal ? 18 : 16;
    if (manifest.parts.length < minimum || manifest.parts.length > maximum) issues.push(`\u89D2\u8272 SVG \u9AA8\u67B6\u88C1\u7247\u6570\u5FC5\u987B\u5728 ${minimum}\u2014${maximum} \u4E4B\u95F4`);
    if (manifest.rigKind !== "animal" && !channels.has("head")) issues.push("\u89D2\u8272 SVG \u9AA8\u67B6\u7F3A\u5C11 head \u52A8\u4F5C\u901A\u9053");
    if (manifest.rigKind === "dragon" && manifest.parts.filter((part) => part.legacyJoint === "tail").length < 2) issues.push("\u9F99\u5F62\u9AA8\u67B6\u5FC5\u987B\u81F3\u5C11\u6709\u4E24\u8282\u5C3E\u8EAF\u88C1\u7247");
  }
  manifest.propAnchors.forEach((anchor) => {
    if (!ids.has(anchor.partId)) issues.push(`\u9053\u5177\u6302\u70B9 ${anchor.id} \u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u88C1\u7247 ${anchor.partId}`);
    if (anchor.point.x < 0 || anchor.point.x > manifest.canvas.width || anchor.point.y < 0 || anchor.point.y > manifest.canvas.height) issues.push(`\u9053\u5177\u6302\u70B9 ${anchor.id} \u8D8A\u51FA\u753B\u5E03`);
  });
  return { schemaVersion: "1.0.0", passed: issues.length === 0, roleId: manifest.roleId, templateId: manifest.templateId, issues };
}
function svgGroup(part, fill) {
  return `<g${part.transform ? ` transform="${part.transform}"` : ""} fill="${fill}" stroke="#2a160f" stroke-width="9" stroke-linejoin="round">${part.maskSvg}</g>`;
}
function rigReferenceSvg(manifest) {
  const parts = [...manifest.parts].sort((left, right) => left.zIndex - right.zIndex);
  const pivots = manifest.parts.map((part) => `<g><circle cx="${part.pivot.x}" cy="${part.pivot.y}" r="28" fill="#f4e5ba" stroke="#26130d" stroke-width="8"/><circle cx="${part.pivot.x}" cy="${part.pivot.y}" r="12" fill="#b97524" stroke="#26130d" stroke-width="5"/></g>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${manifest.canvas.width}" height="${manifest.canvas.height}" viewBox="0 0 ${manifest.canvas.width} ${manifest.canvas.height}"><rect width="100%" height="100%" fill="#efe2c3"/>${parts.map((part, index) => svgGroup(part, colorByPart[index % colorByPart.length])).join("")}${pivots}</svg>`;
}
async function ensureRigReference(manifest, cacheRoot) {
  const directory = join3(cacheRoot, "rig-references-v7");
  const signature = createHash("sha256").update(JSON.stringify({ templateId: manifest.templateId, parts: manifest.parts })).digest("hex").slice(0, 12);
  const path = join3(directory, `${manifest.templateId}-${signature}.png`);
  try {
    await access(path);
    return path;
  } catch {
    await mkdir2(directory, { recursive: true });
    const bytes = await sharp4(Buffer.from(rigReferenceSvg(manifest))).png().toBuffer();
    await writeFile2(path, bytes);
    return path;
  }
}
async function validatePuppetManifestGeometry(manifest) {
  const audit = validatePuppetManifest(manifest);
  if (!audit.passed) return audit;
  try {
    const masks = /* @__PURE__ */ new Map();
    for (const part of manifest.parts) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${manifest.canvas.width}" height="${manifest.canvas.height}" viewBox="0 0 ${manifest.canvas.width} ${manifest.canvas.height}"><g${part.transform ? ` transform="${part.transform}"` : ""} fill="#fff">${part.maskSvg}</g></svg>`;
      const raw = await sharp4(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let visible = 0;
      for (let index = 3; index < raw.data.length; index += raw.info.channels) if (raw.data[index] > 20) visible += 1;
      if (visible === 0) audit.issues.push(`\u88C1\u7247 ${part.id} \u6CA1\u6709\u53EF\u89C1\u9762\u79EF`);
      masks.set(part.id, { data: raw.data, channels: raw.info.channels });
    }
    const radius = Math.max(18, Math.round(Math.min(manifest.canvas.width, manifest.canvas.height) * 0.018));
    const coverageNear = (mask, point2) => {
      const covered = /* @__PURE__ */ new Set();
      const centerX = Math.round(point2.x), centerY = Math.round(point2.y);
      for (let y = Math.max(0, centerY - radius); y <= Math.min(manifest.canvas.height - 1, centerY + radius); y += 1) {
        for (let x = Math.max(0, centerX - radius); x <= Math.min(manifest.canvas.width - 1, centerX + radius); x += 1) {
          if ((x - centerX) ** 2 + (y - centerY) ** 2 > radius ** 2) continue;
          const pixel = y * manifest.canvas.width + x;
          if (mask.data[pixel * mask.channels + 3] > 20) covered.add(pixel);
        }
      }
      return covered;
    };
    const expectedSamples = Math.PI * radius * radius;
    const byId = new Map(manifest.parts.map((part) => [part.id, part]));
    manifest.parts.forEach((part) => {
      const childMask = masks.get(part.id);
      if (!childMask) return;
      const childCoverage = coverageNear(childMask, part.pivot);
      if (childCoverage.size / expectedSamples < 0.08) audit.issues.push(`\u88C1\u7247 ${part.id} \u6CA1\u6709\u8986\u76D6\u81EA\u5DF1\u7684\u8F6C\u8F74`);
      if (!part.parentId) return;
      const parentMask = masks.get(part.parentId);
      if (!parentMask || !byId.has(part.parentId)) return;
      const parentCoverage = coverageNear(parentMask, part.pivot);
      if (parentCoverage.size / expectedSamples < 0.08) audit.issues.push(`\u7236\u88C1\u7247 ${part.parentId} \u6CA1\u6709\u8986\u76D6 ${part.id} \u7684\u8FDE\u63A5\u8F74`);
      let overlap = 0;
      childCoverage.forEach((pixel) => {
        if (parentCoverage.has(pixel)) overlap += 1;
      });
      if (overlap / expectedSamples < 0.05) audit.issues.push(`\u88C1\u7247 ${part.id} \u4E0E\u7236\u88C1\u7247 ${part.parentId} \u5728\u8F74\u5FC3\u5904\u91CD\u53E0\u4E0D\u8DB3`);
    });
  } catch (error) {
    audit.issues.push(`SVG \u9AA8\u67B6\u65E0\u6CD5\u7A33\u5B9A\u6805\u683C\u5316\uFF1A${error instanceof Error ? error.message : String(error)}`);
  }
  audit.passed = audit.issues.length === 0;
  return audit;
}
function visibleAlphaPixels(data, channels) {
  let count = 0;
  for (let index = 3; index < data.length; index += channels) if (data[index] > 20) count += 1;
  return count;
}
async function constrainSkinToRig(bytes, manifest) {
  const normalized = sharp4(bytes).resize(manifest.canvas.width, manifest.canvas.height, { fit: "fill" }).ensureAlpha();
  const before = await normalized.clone().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = before.info, count = width * height;
  if (manifest.parts.length > 30) throw new Error("\u89D2\u8272\u88C1\u7247\u6570\u91CF\u8D85\u51FA\u652F\u6301\u8303\u56F4");
  const membership = new Uint32Array(count), nearest = new Uint32Array(count), queue = new Uint32Array(count);
  const partCoverage = {};
  const issues = [];
  for (let n = 0; n < manifest.parts.length; n++) {
    const part = manifest.parts[n], bit = 1 << n;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g${part.transform ? ` transform="${part.transform}"` : ""} fill="#fff">${part.maskSvg}</g></svg>`;
    const mask = await sharp4(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
    let area = 0, covered = 0;
    for (let p = 0; p < count; p++) if (mask[p * 4 + 3] > 20) {
      membership[p] |= bit;
      nearest[p] = bit;
      area++;
      if (before.data[p * 4 + 3] > 20) covered++;
    }
    const coverage = area ? covered / area : 0;
    partCoverage[part.id] = Number(coverage.toFixed(4));
    if (coverage < 0.3) issues.push(`${part.label}\u76AE\u6599\u7F3A\u5931\u6216\u4E0E\u5173\u8282\u4F4D\u7F6E\u4E25\u91CD\u504F\u79BB`);
  }
  let head = 0, tail = 0, maskPixels = 0, coveredMask = 0;
  for (let p = 0; p < count; p++) if (nearest[p]) {
    queue[tail++] = p;
    maskPixels++;
    if (before.data[p * 4 + 3] > 20) coveredMask++;
  }
  while (head < tail) {
    const p = queue[head++], x = p % width;
    const visit = (q) => {
      if (!nearest[q]) {
        nearest[q] = nearest[p];
        queue[tail++] = q;
      }
    };
    if (x) visit(p - 1);
    if (x + 1 < width) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p + width < count) visit(p + width);
  }
  const geometricOwner = nearest.slice();
  for (let p = 0; p < count; p++) {
    if (before.data[p * 4 + 3] === 0) membership[p] = 0;
  }
  const components = new Uint32Array(count);
  const visitNeighbours = (p, visit) => {
    const x = p % width;
    if (x) visit(p - 1);
    if (x + 1 < width) visit(p + 1);
    if (p >= width) {
      visit(p - width);
      if (x) visit(p - width - 1);
      if (x + 1 < width) visit(p - width + 1);
    }
    if (p + width < count) {
      visit(p + width);
      if (x) visit(p + width - 1);
      if (x + 1 < width) visit(p + width + 1);
    }
  };
  for (let n = 0; n < manifest.parts.length; n++) {
    const bit = 1 << n;
    components.fill(0);
    let component = 0, mainComponent = 0, mainArea = 0;
    for (let p = 0; p < count; p++) {
      if (!(membership[p] & bit) || components[p]) continue;
      component++;
      head = 0;
      tail = 1;
      queue[0] = p;
      components[p] = component;
      while (head < tail) {
        visitNeighbours(queue[head++], (q) => {
          if (membership[q] & bit && !components[q]) {
            components[q] = component;
            queue[tail++] = q;
          }
        });
      }
      if (tail > mainArea) {
        mainArea = tail;
        mainComponent = component;
      }
    }
    if (component > 1) for (let p = 0; p < count; p++) {
      if (components[p] !== mainComponent) membership[p] &= ~bit;
    }
  }
  nearest.fill(0);
  head = 0;
  tail = 0;
  for (let p = 0; p < count; p++) if (membership[p]) {
    nearest[p] = 1 << 31 - Math.clz32(membership[p]);
    queue[tail++] = p;
  }
  while (head < tail) {
    const p = queue[head++];
    visitNeighbours(p, (q) => {
      if (before.data[q * 4 + 3] && !nearest[q]) {
        nearest[q] = nearest[p];
        queue[tail++] = q;
      }
    });
  }
  for (let p = 0; p < count; p++) {
    if (!before.data[p * 4 + 3] || nearest[p]) continue;
    const owners = /* @__PURE__ */ new Map();
    head = 0;
    tail = 1;
    queue[0] = p;
    nearest[p] = 4294967295;
    while (head < tail) {
      const q = queue[head++], owner2 = geometricOwner[q];
      if (owner2) owners.set(owner2, (owners.get(owner2) || 0) + 1);
      visitNeighbours(q, (r) => {
        if (before.data[r * 4 + 3] && !nearest[r]) {
          nearest[r] = 4294967295;
          queue[tail++] = r;
        }
      });
    }
    const owner = [...owners].sort((left, right) => right[1] - left[1])[0]?.[0] || (manifest.parts.length ? 1 : 0);
    for (let index = 0; index < tail; index++) nearest[queue[index]] = owner;
  }
  for (let p = 0; p < count; p++) {
    if (before.data[p * 4 + 3] && !membership[p]) membership[p] = nearest[p];
  }
  for (let n = 0; n < manifest.parts.length; n++) {
    const bit = 1 << n, rectangles = [];
    let previous = /* @__PURE__ */ new Map();
    for (let y = 0; y < height; y++) {
      const current = /* @__PURE__ */ new Map();
      for (let x = 0; x < width; ) {
        if (!(membership[y * width + x] & bit)) {
          x++;
          continue;
        }
        const start = x;
        while (x < width && membership[y * width + x] & bit) x++;
        const w = x - start, key = `${start}:${w}`, old = previous.get(key);
        if (old !== void 0) {
          rectangles[old].h++;
          current.set(key, old);
        } else {
          current.set(key, rectangles.length);
          rectangles.push({ x: start, y, w, h: 1 });
        }
      }
      previous = current;
    }
    manifest.parts[n].skinMaskSvg = `<path d="${rectangles.map((r) => `M${r.x} ${r.y}h${r.w}v${r.h}h-${r.w}Z`).join("")}"/>`;
    const side = manifest.parts[n].jointId?.match(/^(left|right)-knee$/)?.[1];
    if (side && manifest.templateId.startsWith("prebuilt-human-")) {
      const sole = soleLandmarks(before.data, width, height, before.info.channels, manifest.parts[n].pivot.y, (p) => Boolean(membership[p] & bit));
      if (sole) for (const name of ["toe", "heel"]) {
        const id = `${side}-foot-${name}`;
        manifest.propAnchors = manifest.propAnchors.filter((a) => a.id !== id);
        manifest.propAnchors.push({ id, partId: manifest.parts[n].id, point: sole[name] });
      }
    }
  }
  const visibleBefore = visibleAlphaPixels(before.data, before.info.channels);
  const maskCoverage = maskPixels ? coveredMask / maskPixels : 0;
  if (maskCoverage < 0.48) issues.push("\u6807\u51C6\u88C1\u7247\u5185\u90E8\u6709\u6548\u76AE\u6599\u8986\u76D6\u4E0D\u8DB3");
  if (visibleBefore > count * 0.98) issues.push("\u89D2\u8272\u80CC\u666F\u672A\u6210\u529F\u5206\u79BB");
  const audit = {
    schemaVersion: "1.0.0",
    passed: issues.length === 0,
    templateId: manifest.templateId,
    visiblePixelsBeforeMask: visibleBefore,
    visiblePixelsAfterMask: visibleBefore,
    maskPixels,
    retainedRatio: visibleBefore ? 1 : 0,
    maskCoverage: Number(maskCoverage.toFixed(4)),
    partCoverage,
    issues
  };
  return { bytes: await normalized.png().toBuffer(), audit };
}
var IDENTITY_MATRIX = [1, 0, 0, 1, 0, 0];
function multiplyMatrix(left, right) {
  return [
    left[0] * right[0] + left[2] * right[1],
    left[1] * right[0] + left[3] * right[1],
    left[0] * right[2] + left[2] * right[3],
    left[1] * right[2] + left[3] * right[3],
    left[0] * right[4] + left[2] * right[5] + left[4],
    left[1] * right[4] + left[3] * right[5] + left[5]
  ];
}
function rotationMatrix(degrees, pivot) {
  const radians = degrees * Math.PI / 180;
  const cosine = Math.cos(radians), sine = Math.sin(radians);
  return [cosine, sine, -sine, cosine, pivot.x - cosine * pivot.x + sine * pivot.y, pivot.y - sine * pivot.x - cosine * pivot.y];
}
function poseAngles(pose) {
  if (pose === "arm-extremes") return {
    "left-upper-arm": -68,
    "left-forearm-hand": -28,
    "right-upper-arm": 68,
    "right-forearm-hand": 28,
    lu: -68,
    lf: -28,
    ru: 68,
    rf: 28,
    ll: -12,
    rl: 12,
    front: -38,
    rear: 34,
    tail: 22
  };
  if (pose === "joint-flex") return {
    "left-upper-arm": 24,
    "left-forearm-hand": 92,
    "right-upper-arm": -24,
    "right-forearm-hand": -92,
    "left-thigh": 12,
    "left-shin-foot": 48,
    "right-thigh": -12,
    "right-shin-foot": -48,
    lu: 24,
    lf: 92,
    ru: -24,
    rf: -92,
    ll: 34,
    rl: -34,
    front: 44,
    rear: -42,
    tail: -24,
    head: 12
  };
  return {};
}
function poseMatrices(manifest, pose) {
  const angles = poseAngles(pose);
  const byId = new Map(manifest.parts.map((part) => [part.id, part]));
  const matrices = {};
  const resolve = (part) => {
    if (matrices[part.id]) return matrices[part.id];
    const parent = part.parentId ? byId.get(part.parentId) : void 0;
    const parentMatrix = parent ? resolve(parent) : IDENTITY_MATRIX;
    const parentPart = part.parentId ? byId.get(part.parentId) : void 0;
    const channelAngle = angles[part.legacyJoint] || 0;
    const requestedAngle = angles[part.id] ?? channelAngle * rigPartMotionFactor(part, parentPart);
    const angle = Math.max(part.rotation.min, Math.min(part.rotation.max, requestedAngle));
    matrices[part.id] = multiplyMatrix(parentMatrix, rotationMatrix(angle, part.pivot));
    return matrices[part.id];
  };
  manifest.parts.forEach(resolve);
  return matrices;
}
function matrixAttribute(matrix) {
  return `matrix(${matrix.map((value) => Number(value.toFixed(6))).join(" ")})`;
}
async function renderRigTestSheet(bytes, manifest) {
  const source = `data:image/png;base64,${bytes.toString("base64")}`;
  const panelWidth = manifest.canvas.width;
  const panelHeight = manifest.canvas.height;
  const header = Math.max(56, Math.round(panelHeight * 0.055));
  const masks = manifest.parts.map((part) => `<mask id="mask-${part.id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${panelWidth}" height="${panelHeight}"><rect width="${panelWidth}" height="${panelHeight}" fill="#000"/><g${part.transform && !part.skinMaskSvg ? ` transform="${part.transform}"` : ""} fill="#fff">${part.skinMaskSvg || part.maskSvg}</g></mask>`).join("");
  const panels = manifest.testPoses.map((pose, poseIndex) => {
    const matrices = poseMatrices(manifest, pose.id);
    const parts = [...manifest.parts].sort((left, right) => left.zIndex - right.zIndex).map((part) => `<g transform="${matrixAttribute(matrices[part.id])}"><use xlink:href="#skin-source" mask="url(#mask-${part.id})"/></g>`).join("");
    return `<g transform="translate(${poseIndex * panelWidth} ${header})"><rect width="${panelWidth}" height="${panelHeight}" fill="#efe2c3"/><g transform="translate(${panelWidth * 0.13} ${panelHeight * 0.1}) scale(0.74)">${parts}</g></g><text x="${poseIndex * panelWidth + panelWidth / 2}" y="${Math.round(header * 0.68)}" text-anchor="middle" fill="#3b2117" font-family="sans-serif" font-size="${Math.round(header * 0.34)}">${pose.label}</text>`;
  }).join("");
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${panelWidth * manifest.testPoses.length}" height="${panelHeight + header}" viewBox="0 0 ${panelWidth * manifest.testPoses.length} ${panelHeight + header}"><defs><image id="skin-source" xlink:href="${source}" width="${panelWidth}" height="${panelHeight}"/>${masks}</defs><rect width="100%" height="100%" fill="#d9c59a"/>${panels}</svg>`;
  return sharp4(Buffer.from(sheet)).png().toBuffer();
}
function rigPromptContract(manifest) {
  const parts = manifest.parts.map((part) => `${part.label}[${part.jointId}]`).join("\u3001");
  const anchors = manifest.propAnchors.map((anchor) => `${anchor.id}@${anchor.partId}(${anchor.point.x},${anchor.point.y})`).join("\u3001");
  return `\u9AA8\u67B6\u5408\u540C ${manifest.templateId}\uFF1A\u753B\u5E03 ${manifest.canvas.width}\xD7${manifest.canvas.height}\uFF1B\u5FC5\u987B\u4FDD\u6301 ${manifest.parts.length} \u4E2A\u88C1\u7247\u7684\u539F\u4F4D\u3001\u8F6E\u5ED3\u4E0E\u5706\u5FC3\uFF0C\u88C1\u7247\u4E3A ${parts}\uFF1B\u9053\u5177\u6302\u70B9\u4E3A ${anchors}\u3002\u5404\u88C1\u7247\u4E4B\u95F4\u7684\u5206\u754C\u548C\u94DC\u94C6\u9489\u5FC5\u987B\u6E05\u695A\uFF0C\u4E0D\u5F97\u628A\u4E0A\u81C2\u4E0E\u524D\u81C2\u3001\u8EAF\u5E72\u4E0E\u5934\u3001\u4E0A\u4E0B\u817F\u5408\u5E76\u3002`;
}
function inspectDirectorIntegrity(story, director) {
  const issues = [];
  const warnings = [];
  const roleIds = new Set(director.roles.map((role) => role.id));
  const roleNames = new Map(director.roles.map((role) => [role.name, role.id]));
  const settingIds = new Set(director.settings.map((setting) => setting.id));
  const propIds = new Set(director.props.map((prop) => prop.id));
  const requiredRoles = story.roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name));
  requiredRoles.forEach((role) => {
    if (!roleIds.has(role.id) && !roleNames.has(role.name)) issues.push(`\u539F\u4F5C\u89D2\u8272\u201C${role.name}\u201D(${role.id})\u6CA1\u6709\u8FDB\u5165\u76AE\u5F71\u89D2\u8272\u8868`);
  });
  director.roles.forEach((role) => {
    const bodyKinds = "\u6B66\u5C06|\u731B\u5C06|\u4E3B\u5C06|\u9738\u738B|\u5C06\u519B|\u6B66\u58EB|\u4E9A\u7236|\u8001\u8005|\u5E74\u8FC8|\u8001\u81E3|\u5973\u5B50|\u592B\u4EBA|\u59BB|\u5C11\u5973|\u4F8D\u5973|\u516C\u4E3B|\u7687\u540E|\u5B69\u7AE5|\u513F\u7AE5|\u5C11\u5E74\u7AE5\u5B50|\u5C0F\u513F";
    const negatedKind = new RegExp(`(?:\u5E76?\u975E|\u4E0D(?:\u662F|\u5C5E(?:\u4E8E)?|\u7B97(?:\u662F)?))\\s*(?:\u4E00[\u540D\u4F4D\u4E2A]|\u666E\u901A\u7684?|\u5178\u578B\u7684?|\u771F\u6B63\u7684?)?\\s*(?:${bodyKinds})(?:\\s*[\u3001\u6216\u548C\u4E0E\u53CA]\\s*(?:${bodyKinds}))*`, "gu");
    const identity = `${role.name} ${role.identity || ""}`.replace(negatedKind, "");
    if (/武将|猛将|主将|霸王|将军|武士/.test(identity) && role.rig !== "warrior") warnings.push(`\u89D2\u8272\u201C${role.name}\u201D\u662F\u6B66\u5C06\u8EAB\u6BB5\uFF0C\u4F46\u9AA8\u67B6\u9009\u62E9\u4E3A ${role.rig}`);
    if (/亚父|老者|年迈|老臣/.test(identity) && role.rig !== "elder") warnings.push(`\u89D2\u8272\u201C${role.name}\u201D\u662F\u8001\u4EBA\u8C0B\u58EB\u8EAB\u6BB5\uFF0C\u4F46\u9AA8\u67B6\u9009\u62E9\u4E3A ${role.rig}`);
    if (/女子|夫人|妻|少女|侍女|公主|皇后/.test(identity) && role.rig !== "woman") warnings.push(`\u89D2\u8272\u201C${role.name}\u201D\u662F\u5973\u6027\u8EAB\u6BB5\uFF0C\u4F46\u9AA8\u67B6\u9009\u62E9\u4E3A ${role.rig}`);
    if (/孩童|儿童|少年童子|小儿/.test(identity) && role.rig !== "child") warnings.push(`\u89D2\u8272\u201C${role.name}\u201D\u662F\u513F\u7AE5\u8EAB\u6BB5\uFF0C\u4F46\u9AA8\u67B6\u9009\u62E9\u4E3A ${role.rig}`);
  });
  director.props.forEach((prop) => {
    if (!prop.ownerRoleId) issues.push(`\u9053\u5177\u201C${prop.name}\u201D(${prop.id})\u6CA1\u6709\u4E3B\u4EBA\u6216\u821E\u53F0\u5F52\u5C5E`);
    else if (prop.ownerRoleId !== "stage" && !roleIds.has(prop.ownerRoleId)) issues.push(`\u9053\u5177\u201C${prop.name}\u201D(${prop.id})\u7ED1\u5B9A\u4E86\u4E0D\u5B58\u5728\u7684\u89D2\u8272 ${prop.ownerRoleId}`);
    if (prop.ownerRoleId === "stage" && prop.attachTo !== "stage") issues.push(`\u9053\u5177\u201C${prop.name}\u201D\u6CA1\u6709\u4EBA\u7269\u4E3B\u4EBA\uFF0C\u5374\u8981\u6C42\u6302\u63A5\u5230 ${prop.attachTo}`);
    if (prop.ownerRoleId !== "stage" && prop.attachTo === "stage") issues.push(`\u9053\u5177\u201C${prop.name}\u201D\u6302\u5728\u821E\u53F0\uFF0C\u4E0D\u5E94\u540C\u65F6\u7ED1\u5B9A\u4EBA\u7269 ${prop.ownerRoleId}`);
    if (/无需独立|不需独立|手势|动作点|仅作为动作/.test(prop.name + " " + prop.prompt)) issues.push(`\u201C${prop.name}\u201D\u662F\u52A8\u4F5C\u800C\u975E\u72EC\u7ACB\u9053\u5177\uFF0C\u5FC5\u987B\u4ECE props \u79FB\u9664`);
  });
  issues.push(...inspectStagePropConflicts(director));
  director.scenes.forEach((scene, sceneIndex) => {
    const prefix = `\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D`;
    const castIds = new Set(scene.cast.map((entry) => entry.roleId));
    if (!settingIds.has(scene.settingId)) issues.push(`${prefix}\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u573A\u666F ${scene.settingId}`);
    scene.cast.forEach((entry) => {
      if (!roleIds.has(entry.roleId)) issues.push(`${prefix}\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u89D2\u8272 ${entry.roleId}`);
    });
    scene.props.forEach((id) => {
      if (!propIds.has(id)) issues.push(`${prefix}\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u9053\u5177 ${id}`);
    });
    if (!/^(narrator|旁白|叙述|说书人)$/.test(scene.speaker) && !roleIds.has(scene.speaker) && !roleNames.has(scene.speaker)) issues.push(`${prefix}\u8BF4\u8BDD\u8005 ${scene.speaker} \u4E0D\u5728\u89D2\u8272\u8868`);
    scene.props.forEach((id) => {
      const prop = director.props.find((candidate) => candidate.id === id);
      if (prop && prop.ownerRoleId !== "stage" && !castIds.has(prop.ownerRoleId)) issues.push(`${prefix}\u4F7F\u7528\u9053\u5177\u201C${prop.name}\u201D\uFF0C\u4F46\u4E3B\u4EBA ${prop.ownerRoleId} \u6CA1\u6709\u4E0A\u573A`);
    });
  });
  requiredRoles.forEach((role) => {
    const directorId = roleIds.has(role.id) ? role.id : roleNames.get(role.name);
    if (directorId && !director.scenes.some((scene) => scene.cast.some((entry) => entry.roleId === directorId))) issues.push(`\u89D2\u8272\u201C${role.name}\u201D\u5DF2\u5EFA\u6A21\uFF0C\u4F46\u6CA1\u6709\u5728\u4EFB\u4F55\u4E00\u5E55\u4E0A\u573A`);
  });
  const humanTemplates = new Set(director.roles.filter((role) => !["rabbit", "tiger", "dragon", "animal"].includes(role.rig)).map((role) => role.rig));
  if (director.roles.length >= 4 && humanTemplates.size < 2) warnings.push("\u591A\u4EBA\u5267\u53EA\u4F7F\u7528\u4E00\u79CD\u4EBA\u5F62\u9AA8\u67B6\uFF0C\u526A\u5F71\u8FA8\u8BC6\u5EA6\u53EF\u80FD\u4E0D\u8DB3");
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    passed: issues.length === 0,
    storyTitle: story.title,
    issues: Array.from(new Set(issues)),
    warnings,
    checkedRoleIds: director.roles.map((role) => role.id),
    checkedSceneCount: director.scenes.length
  };
}
function createMotionContract(blueprint, manifests) {
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    ownership: {
      workflow: "\u89D2\u8272\u3001\u9AA8\u67B6\u3001\u76AE\u6599\u3001\u821E\u53F0\u8D44\u4EA7\u4E0E\u7ED3\u6784\u9A8C\u6536",
      motion: "\u53E6\u4E00\u52A8\u4F5C\u8BBE\u8BA1\u6A21\u5757\u8D1F\u8D23\u5173\u8282\u8F68\u8FF9\u3001\u591A\u4EBA\u53CD\u5E94\u548C\u9053\u5177\u52A8\u4F5C",
      rule: "\u52A8\u4F5C\u6A21\u5757\u53EA\u5F15\u7528\u672C\u5408\u540C\u58F0\u660E\u7684\u89D2\u8272\u3001\u88C1\u7247\u3001\u5173\u8282\u3001\u6302\u70B9\u548C\u573A\u666F\uFF0C\u4E0D\u5F97\u91CD\u751F\u6216\u66FF\u6362\u76AE\u6599\u3002"
    },
    stage: { width: 1400, height: 820, entrances: { left: -160, right: 1560 }, visibleRange: { minX: 0, maxX: 1400 } },
    roles: Object.values(manifests).map((manifest) => ({
      roleId: manifest.roleId,
      roleName: manifest.roleName,
      rigKind: manifest.rigKind,
      templateId: manifest.templateId,
      parts: manifest.parts.map(({ id, label, jointId, legacyJoint, parentId, pivot, rotation, zIndex }) => ({ id, label, jointId, legacyJoint, parentId, pivot, rotation, zIndex })),
      propAnchors: manifest.propAnchors
    })),
    props: blueprint.props,
    scenes: blueprint.scenes.map((scene) => ({ title: scene.title, settingId: scene.settingId, cast: scene.cast, props: scene.props, speaker: scene.speaker, plain: scene.plain, source: scene.source, beats: scene.beats }))
  };
}
async function renderStageLayers(bytes) {
  const width = 1536, height = 864;
  const source = await sharp4(bytes).resize(width, height, { fit: "fill" }).ensureAlpha().png().toBuffer();
  const hardMaskSvg = (top, bottom) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="0" y="${top}" width="${width}" height="${Math.max(0, bottom - top)}" fill="#fff"/></svg>`);
  const masks = {
    far: hardMaskSvg(0, Math.round(height * 0.54)),
    mid: hardMaskSvg(Math.round(height * 0.54), Math.round(height * 0.85)),
    foreground: hardMaskSvg(Math.round(height * 0.85), height)
  };
  const entries = await Promise.all(Object.keys(masks).map(async (id) => {
    const layer = await sharp4(source).composite([{ input: masks[id], blend: "dest-in" }]).png().toBuffer();
    return [id, layer];
  }));
  const layers = Object.fromEntries(entries);
  const coverageEntries = await Promise.all(entries.map(async ([id, layer]) => {
    const raw = await sharp4(layer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return [id, visibleAlphaPixels(raw.data, raw.info.channels) / (width * height)];
  }));
  const coverage = Object.fromEntries(coverageEntries);
  const actorZoneTop = Math.round(height * 0.65);
  const farZone = await sharp4(layers.far).extract({ left: 0, top: actorZoneTop, width, height: height - actorZoneTop }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const farIntrusionInActorZone = visibleAlphaPixels(farZone.data, farZone.info.channels) / (width * (height - actorZoneTop));
  const issues = [];
  if (coverage.far < 0.45) issues.push("\u8FDC\u666F\u5C42\u6709\u6548\u753B\u9762\u4E0D\u8DB3");
  if (coverage.mid < 0.28) issues.push("\u4E2D\u666F\u5C42\u6709\u6548\u753B\u9762\u4E0D\u8DB3");
  if (coverage.foreground < 0.14) issues.push("\u524D\u666F\u5C42\u6709\u6548\u753B\u9762\u4E0D\u8DB3");
  if (farIntrusionInActorZone > 0.16) issues.push("\u8FDC\u666F\u4FB5\u5165\u4E0B\u90E8\u6F14\u5458\u6D3B\u52A8\u533A");
  return {
    layers,
    audit: {
      schemaVersion: "1.0.0",
      passed: issues.length === 0,
      width,
      height,
      coverage: Object.fromEntries(Object.entries(coverage).map(([id, value]) => [id, Number(value.toFixed(4))])),
      farIntrusionInActorZone: Number(farIntrusionInActorZone.toFixed(4)),
      issues
    }
  };
}
function createStageManifest(settings, settingAssets, stageLayers = {}) {
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    coordinateSystem: { width: 1400, height: 820, groundLineY: 720 },
    settings: settings.map((setting) => ({
      ...setting,
      compositeUrl: stageLayers[String(setting.id)]?.compositeUrl || settingAssets[String(setting.id)],
      layers: stageLayers[String(setting.id)]?.layers,
      layerAudit: stageLayers[String(setting.id)]?.audit,
      layerContract: ["far", "mid", "actor", "prop", "foreground", "light-fx"],
      compatibilityMode: "\u73B0\u6709\u64AD\u653E\u5668\u7EE7\u7EED\u4F7F\u7528 compositeUrl\uFF1B\u8FDC\u666F\u3001\u4E2D\u666F\u3001\u524D\u666F\u900F\u660E\u56FE\u5DF2\u72EC\u7ACB\u4EA7\u51FA\uFF0C\u53EF\u4F9B\u5206\u5C42\u821E\u53F0\u76F4\u63A5\u6D88\u8D39\u3002"
    }))
  };
}

// dianjing-world/vite.config.ts
sharp5.concurrency(1);
sharp5.cache({ memory: 32, files: 0, items: 16 });
var DIANJING_REASONING_MODEL = "gpt-5.6-luna";
var STORY_COMPILER_MODEL = "gpt-5.6-sol";
var STORY_COMPILER_REASONING_EFFORT = "medium";
var SHADOW_DIRECTOR_MODEL = process.env.DIANJING_SHADOW_DIRECTOR_MODEL?.trim() || "gpt-6-astra";
var SHADOW_DETAIL_MODEL = "gpt-5.6-sol";
var SHADOW_DIRECTOR_REASONING_EFFORT = "medium";
var storySchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    era: { type: "string" },
    source: { type: "string" },
    sourceExcerpt: { type: "string" },
    experienceMode: { type: "string", enum: ["perspective", "revelation"] },
    dramaticEngine: { type: "string", enum: ["information-gap", "relationship", "emotion", "irony"] },
    emotionalCore: { type: "string" },
    premise: { type: "string" },
    prologue: { type: "array", minItems: 1, items: { type: "string" } },
    sceneTitle: { type: "string" },
    sceneMoment: { type: "string" },
    sceneRationale: { type: "string" },
    observations: { type: "array", minItems: 3, maxItems: 5, items: { type: "string" } },
    roles: {
      type: "array",
      minItems: 1,
      maxItems: 5,
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          identity: { type: "string", maxLength: 40 },
          anchorType: { type: "string", enum: ["figure", "artifact"] },
          anchorLabel: { type: "string", maxLength: 24 },
          x: { type: "number", minimum: 15, maximum: 85 },
          y: { type: "number", minimum: 15, maximum: 85 },
          known: { type: "array", minItems: 1, items: { type: "string", maxLength: 42 } },
          hears: { type: "string", maxLength: 42 },
          intent: { type: "string", maxLength: 30 },
          misbelief: { type: "string", maxLength: 80 },
          momentPrompt: { type: "string", maxLength: 160 },
          momentReveal: { type: "string", maxLength: 72 },
          sourceAction: { type: "string", maxLength: 100 },
          sourceActionPlain: { type: "string", maxLength: 52 },
          choiceLabel: { type: "string", maxLength: 24 },
          choiceResult: { type: "string", maxLength: 64 },
          relations: {
            type: "array",
            maxItems: 3,
            items: {
              type: "object",
              properties: { targetId: { type: "string" }, label: { type: "string" } },
              required: ["targetId", "label"],
              additionalProperties: false
            }
          }
        },
        required: ["id", "name", "identity", "anchorType", "anchorLabel", "x", "y", "known", "hears", "intent", "misbelief", "momentPrompt", "momentReveal", "sourceAction", "sourceActionPlain", "choiceLabel", "choiceResult", "relations"],
        additionalProperties: false
      }
    },
    epilogue: { type: "array", minItems: 1, items: { type: "string" } },
    aftermath: { type: "string" },
    artwork: { type: "string", enum: ["hongmen", "yueyang"] },
    imagePrompt: { type: "string" },
    motionPreset: { type: "string", enum: ["firelight", "mist", "dust", "rain", "still"] }
  },
  required: ["title", "era", "source", "sourceExcerpt", "experienceMode", "dramaticEngine", "emotionalCore", "premise", "prologue", "sceneTitle", "sceneMoment", "sceneRationale", "observations", "roles", "epilogue", "aftermath", "artwork", "imagePrompt", "motionPreset"],
  additionalProperties: false
};
var promptUrl = new URL("./prompts/story-compiler-v1.md", import.meta.url);
var roleCopyPromptUrl = new URL("./prompts/role-copy-editor-v1.md", import.meta.url);
var generatedImageDirectory = fileURLToPath(new URL("./public/generated", import.meta.url));
var publicAssetDirectory = fileURLToPath(new URL("./public/assets", import.meta.url));
var storyCacheDirectory = fileURLToPath(new URL("./.cache/stories", import.meta.url));
var hotspotCacheDirectory = fileURLToPath(new URL("./.cache/hotspots", import.meta.url));
var liveAssetRunDirectory = fileURLToPath(new URL("./.cache/live-assets", import.meta.url));
var roleCopyCacheDirectory = fileURLToPath(new URL("./.cache/role-copy", import.meta.url));
var shadowCacheDirectory = fileURLToPath(new URL("./.cache/shadow", import.meta.url));
var deliveryJobCacheDirectory = fileURLToPath(new URL("./.cache/delivery-jobs", import.meta.url));
var shadowRegistryPath = fileURLToPath(new URL("./.cache/shadow/registry.json", import.meta.url));
var shadowAssetDirectory = fileURLToPath(new URL("./public/generated/shadow", import.meta.url));
var generatedShadowPlayDirectory = fileURLToPath(new URL("./public/generated-shadowplays", import.meta.url));
var shadowWorkflowPath = fileURLToPath(new URL("../\u76AE\u5F71\u620F\u751F\u6210\u5668-\u5B8C\u6574\u5DE5\u4F5C\u6D41.md", import.meta.url));
var shouzhudaituMasterStylesPath = fileURLToPath(new URL("../shouzhudaitu-shadowplay/styles.css", import.meta.url));
var shadowRuntimeMasterPath = fileURLToPath(new URL("./shadow-runtime-master.js", import.meta.url));
var shadowTemplateId = `shouzhudaitu-${MICRO_STORY_VERSION}`;
var publicBasePath = `/${String(process.env.DIANJING_PUBLIC_BASE_PATH || "").replace(/^\/+|\/+$/g, "")}`.replace(/^\/$/, "");
var publicPath = (value) => `${publicBasePath}${value.startsWith("/") ? value : `/${value}`}`;
var allowedDeploymentHosts = String(process.env.DIANJING_ALLOWED_HOSTS || "").split(",").map((host) => host.trim()).filter(Boolean);
var book2worldUpstream = String(process.env.DIANJING_BOOK2WORLD_UPSTREAM || "http://127.0.0.1:4173").replace(/\/+$/, "");
var existingShadowExperienceRoots = /* @__PURE__ */ new Map([
  ["hongmen", fileURLToPath(new URL("../hongmen-shadowplay-full/", import.meta.url))],
  ["shouzhudaitu", fileURLToPath(new URL("../shouzhudaitu-shadowplay/", import.meta.url))],
  ["wusong", fileURLToPath(new URL("../wusong-tiger-shadowplay/", import.meta.url))],
  ["pipa", fileURLToPath(new URL("../pipa-tree-shadowplay/", import.meta.url))],
  ["juejiaoshu", fileURLToPath(new URL("../juejiaoshu-shadowplay/", import.meta.url))]
]);
var imageJobs = /* @__PURE__ */ new Map();
var storyJobs = /* @__PURE__ */ new Map();
var hotspotJobs = /* @__PURE__ */ new Map();
var roleCopyJobs = /* @__PURE__ */ new Map();
var sceneImageDeliveryJobs = /* @__PURE__ */ new Map();
var shadowDeliveryJobs = /* @__PURE__ */ new Map();
var storyDeliveryJobs = /* @__PURE__ */ new Map();
var completeShadowWorkflowNamespace = "complete-shadow-workflow-v2";
var completeShadowWorkflowVersion = "2.0.0";
var sourceResolutionContractVersion = "canonical-source-v2";
var storyCompilerContractVersion = "complete-story-arc-v1";
var hotReloadGlobal = globalThis;
var shadowHotReloadRuntime = hotReloadGlobal.__dianjingShadowRuntimeState ||= {
  shadowJobs: /* @__PURE__ */ new Map(),
  completeShadowWorkflowJobs: /* @__PURE__ */ new Map(),
  deliveryJobPersistenceQueues: /* @__PURE__ */ new Map()
};
var shadowJobs = shadowHotReloadRuntime.shadowJobs;
var completeShadowWorkflowJobs = shadowHotReloadRuntime.completeShadowWorkflowJobs;
var deliveryJobPersistenceQueues = shadowHotReloadRuntime.deliveryJobPersistenceQueues;
var shadowImageWaiters = [];
var activeShadowImages = 0;
var shadowRegistryQueue = Promise.resolve();
var maxConcurrentShadowImages = Math.min(8, Math.max(1, Number(process.env.DIANJING_SHADOW_IMAGE_CONCURRENCY || 4) || 4));
var localProxyKeyPromise;
function beginDeliveryJob(namespace, keySource, jobs, producer) {
  const id = createHash2("sha256").update(`${namespace}:${JSON.stringify(keySource)}`).digest("hex").slice(0, 24);
  const existing = jobs.get(id);
  if (existing && existing.status !== "failed") return existing;
  const job = { id, status: "queued", updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  jobs.set(id, job);
  void Promise.resolve().then(async () => {
    job.status = "running";
    job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    try {
      job.result = await producer(job);
      job.status = "complete";
    } catch (error) {
      job.error = error instanceof Error ? error.message : "\u540E\u53F0\u751F\u6210\u5931\u8D25";
      job.status = "failed";
    }
    job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  });
  return job;
}
function deliveryJobId(namespace, keySource) {
  return createHash2("sha256").update(`${namespace}:${JSON.stringify(keySource)}`).digest("hex").slice(0, 24);
}
function deliveryJobCachePath(namespace, id) {
  return join4(deliveryJobCacheDirectory, namespace.replace(/[^a-zA-Z0-9_-]/g, "-"), `${id}.json`);
}
async function persistDeliveryJob(namespace, job) {
  const target = deliveryJobCachePath(namespace, job.id);
  const snapshot = JSON.stringify(job);
  const previous = deliveryJobPersistenceQueues.get(target) || Promise.resolve();
  const task = previous.catch(() => void 0).then(async () => {
    const temporary = `${target}.${randomBytes2(5).toString("hex")}.next`;
    await mkdir3(join4(target, ".."), { recursive: true });
    await writeFile3(temporary, snapshot, "utf8");
    await rename(temporary, target);
  });
  deliveryJobPersistenceQueues.set(target, task);
  try {
    await task;
  } finally {
    if (deliveryJobPersistenceQueues.get(target) === task) deliveryJobPersistenceQueues.delete(target);
  }
}
async function readPersistedDeliveryJob(namespace, id) {
  try {
    const job = JSON.parse(await readFile3(deliveryJobCachePath(namespace, id), "utf8"));
    return job.id === id && ["queued", "running", "complete", "failed"].includes(job.status) ? job : void 0;
  } catch {
    return void 0;
  }
}
async function beginPersistentDeliveryJob(namespace, keySource, jobs, producer) {
  const id = deliveryJobId(namespace, keySource);
  const live = jobs.get(id);
  if (live && live.status !== "failed") return live;
  const persisted = await readPersistedDeliveryJob(namespace, id);
  const claimed = jobs.get(id);
  if (claimed && claimed.status !== "failed") return claimed;
  if (persisted?.status === "complete" && persisted.result) {
    jobs.set(id, persisted);
    return persisted;
  }
  const job = { id, status: "queued", updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  jobs.set(id, job);
  await persistDeliveryJob(namespace, job);
  void Promise.resolve().then(async () => {
    job.status = "running";
    job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    await persistDeliveryJob(namespace, job);
    try {
      job.result = await producer(job);
      job.status = "complete";
    } catch (error) {
      job.error = error instanceof Error ? error.message : "\u540E\u53F0\u751F\u6210\u5931\u8D25";
      job.status = "failed";
    }
    job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    await persistDeliveryJob(namespace, job);
  });
  return job;
}
async function updatePersistentDeliveryProgress(namespace, job, progress) {
  job.progress = progress;
  job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  await persistDeliveryJob(namespace, job);
}
function sendDeliveryJob(response, job, created = false) {
  response.statusCode = created ? 202 : 200;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", "no-store");
  response.end(JSON.stringify({ jobId: job.id, status: job.status, progress: job.progress, result: job.result, error: job.error, updatedAt: job.updatedAt }));
}
async function dianjingApiKey() {
  const configured = process.env.DIANJING_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
  if (configured) return configured;
  localProxyKeyPromise ||= readFile3("/opt/homebrew/etc/cliproxyapi.conf", "utf8").then((content) => {
    const match = content.match(/^api-keys:\s*\n(?:[ \t]*(?:#.*)?\n)*[ \t]*-[ \t]*["']?([^"'\s#]+)/m);
    return match?.[1]?.trim() || void 0;
  }).catch(() => void 0);
  return localProxyKeyPromise;
}
var liveAssetRunQueues = /* @__PURE__ */ new Map();
function safeLiveAssetRunId(value) {
  const runId = typeof value === "string" ? value.trim() : "";
  return /^[a-f0-9]{24}$/.test(runId) ? runId : "";
}
function liveAssetManifestPath(runId) {
  return join4(liveAssetRunDirectory, runId, "manifest.json");
}
async function queueLiveAssetRun(runId, task) {
  const previous = liveAssetRunQueues.get(runId) || Promise.resolve();
  const current = previous.catch(() => void 0).then(task);
  liveAssetRunQueues.set(runId, current);
  try {
    await current;
  } finally {
    if (liveAssetRunQueues.get(runId) === current) liveAssetRunQueues.delete(runId);
  }
}
async function createLiveAssetRun(query) {
  const runId = randomBytes2(12).toString("hex");
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const manifest = { schemaVersion: "1.0.0", runId, query, startedAt: now, updatedAt: now, receipts: [] };
  await mkdir3(join4(liveAssetRunDirectory, runId), { recursive: true });
  await writeFile3(liveAssetManifestPath(runId), JSON.stringify(manifest, null, 2), "utf8");
  return manifest;
}
async function readLiveAssetRun(runId) {
  const pending = liveAssetRunQueues.get(runId);
  if (pending) await pending.catch(() => void 0);
  return JSON.parse(await readFile3(liveAssetManifestPath(runId), "utf8"));
}
async function recordLiveAsset(runId, input, payload, writeCopy = true) {
  if (!safeLiveAssetRunId(runId)) return;
  await queueLiveAssetRun(runId, async () => {
    const directory = join4(liveAssetRunDirectory, runId);
    const bytes = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, "utf8");
    await mkdir3(directory, { recursive: true });
    if (writeCopy) await writeFile3(join4(directory, input.fileName), bytes);
    const manifest = JSON.parse(await readFile3(liveAssetManifestPath(runId), "utf8"));
    const receipt = {
      ...input,
      arrivedAt: (/* @__PURE__ */ new Date()).toISOString(),
      bytes: bytes.byteLength,
      sha256: createHash2("sha256").update(bytes).digest("hex")
    };
    manifest.receipts = [...manifest.receipts.filter((item) => item.id !== receipt.id), receipt].sort((left, right) => left.arrivedAt.localeCompare(right.arrivedAt));
    manifest.updatedAt = receipt.arrivedAt;
    await writeFile3(liveAssetManifestPath(runId), JSON.stringify(manifest, null, 2), "utf8");
  });
}
async function recordStoryLiveAssets(runId, story, origin) {
  if (!safeLiveAssetRunId(runId)) return;
  const roles = Array.isArray(story.roles) ? story.roles : [];
  const prologue = Array.isArray(story.prologue) ? story.prologue : [];
  const epilogue = Array.isArray(story.epilogue) ? story.epilogue : [];
  const structure = {
    title: story.title,
    era: story.era,
    source: story.source,
    sceneTitle: story.sceneTitle,
    roleCount: roles.length,
    roles: roles.map((role) => {
      const value = role && typeof role === "object" ? role : {};
      return { id: value.id, name: value.name, identity: value.identity };
    })
  };
  await recordLiveAsset(runId, {
    id: "story",
    kind: "story",
    label: "\u6545\u4E8B\u7ED3\u6784",
    fileName: "\u6545\u4E8B\u7ED3\u6784.json",
    summary: `${roles.length}\u4F4D\u4EBA\u7269\u5DF2\u7F16\u6392`,
    count: 1,
    total: 1,
    origin
  }, JSON.stringify(structure, null, 2));
  await recordLiveAsset(runId, {
    id: "narrative",
    kind: "narrative",
    label: "\u524D\u60C5\u4E0E\u5C3E\u58F0",
    fileName: "\u524D\u60C5\u4E0E\u5C3E\u58F0.json",
    summary: `${prologue.length + epilogue.length}\u6BB5\u5DF2\u7F16\u6392`,
    count: 2,
    total: 2,
    origin
  }, JSON.stringify({ prologue, epilogue }, null, 2));
}
async function recordSceneImageLiveAsset(runId, output) {
  if (!safeLiveAssetRunId(runId)) return;
  const fileName = output.imageUrl.split("/").pop()?.split("?")[0] || "";
  if (!/^[a-f0-9]{16,64}\.(png|jpg|jpeg|webp)$/.test(fileName)) return;
  const bytes = await readFile3(join4(generatedImageDirectory, fileName));
  await recordLiveAsset(runId, {
    id: "main-image",
    kind: "image",
    label: "\u552F\u4E00\u4E3B\u753B\u9762",
    fileName,
    summary: output.cached ? "\u4E3B\u753B\u9762\u5DF2\u4ECE\u751F\u6210\u5B58\u6863\u62B5\u8FBE" : "\u4E3B\u753B\u9762\u5DF2\u751F\u6210",
    count: 1,
    total: 1,
    origin: output.cached ? "cache" : "generated",
    previewUrl: output.imageUrl
  }, bytes, false);
}
async function recordHotspotLiveAsset(runId, hotspots, origin = "generated") {
  if (!safeLiveAssetRunId(runId)) return;
  const payload = JSON.stringify({ hotspots }, null, 2);
  await recordLiveAsset(runId, {
    id: "hotspots",
    kind: "hotspots",
    label: "\u4EBA\u7269\u70ED\u70B9",
    fileName: "\u4EBA\u7269\u70ED\u70B9.json",
    summary: `${hotspots.length}\u4E2A\u70B9\u51FB\u70B9\u5DF2\u6821\u51C6`,
    count: hotspots.length,
    total: hotspots.length,
    origin
  }, payload);
}
async function recordCuratedLiveAssets(runId, story) {
  await recordStoryLiveAssets(runId, story, "curated");
  const imageUrl = typeof story.imageUrl === "string" ? story.imageUrl : "";
  const fileName = imageUrl.split("/").pop()?.split("?")[0] || "";
  if (/^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp)$/.test(fileName)) {
    const bytes = await readFile3(join4(publicAssetDirectory, fileName));
    await recordLiveAsset(runId, {
      id: "main-image",
      kind: "image",
      label: "\u552F\u4E00\u4E3B\u753B\u9762",
      fileName,
      summary: "\u6837\u677F\u4E3B\u753B\u9762\u5DF2\u8BFB\u53D6",
      count: 1,
      total: 1,
      origin: "curated",
      previewUrl: imageUrl
    }, bytes, false);
  }
  const roles = Array.isArray(story.roles) ? story.roles : [];
  const hotspots = roles.flatMap((role) => {
    const id = typeof role.id === "string" ? role.id : "";
    const x = Number(role.x), y = Number(role.y);
    return id && Number.isFinite(x) && Number.isFinite(y) ? [{ id, x, y }] : [];
  });
  if (hotspots.length) await recordHotspotLiveAsset(runId, hotspots, "curated");
}
var shlUpstreamTimeoutMs = 2e4;
async function shlApiKey() {
  const configured = process.env.SHL_OPEN_DATA_API_KEY?.trim();
  if (configured) return configured;
  try {
    const environment = await readFile3(fileURLToPath(new URL("../zaojing/.env", import.meta.url)), "utf8");
    const raw = environment.match(/^SHL_OPEN_DATA_API_KEY\s*=\s*(.+)$/m)?.[1]?.trim();
    return raw?.replace(/^(['"])(.*)\1$/, "$2") || void 0;
  } catch {
    return void 0;
  }
}
function shlRows(payload) {
  if (Array.isArray(payload)) return payload.filter((item) => Boolean(item) && typeof item === "object");
  if (!payload || typeof payload !== "object") return [];
  const record = payload;
  for (const key of ["data", "rows", "list", "records", "@graph"]) {
    if (!(key in record)) continue;
    const value = record[key];
    const rows = shlRows(value);
    if (rows.length) return rows;
  }
  return ["uri", "@id", "dtitle", "title", "fname", "label", "hasClassification", "hasAnnotation"].some((key) => key in record) ? [record] : [];
}
function shlText(value) {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (Array.isArray(value)) return value.map(shlText).find(Boolean) || "";
  if (value && typeof value === "object") {
    const record = value;
    return shlText(record["@value"] ?? record.value ?? record.label ?? record.title ?? "");
  }
  return "";
}
function shlHttps(value) {
  const url = shlText(value);
  return /^https?:\/\//.test(url) ? url.replace(/^http:/, "https:") : "";
}
function shlNormalize(value) {
  return normalizeSourceIdentity(value);
}
function shlWorkTerms(input) {
  const bracketed = [...input.source.matchAll(/《([^》]+)》/g)].map((match) => match[1]);
  const raw = [...bracketed, input.source, input.title, input.query].map((value) => value.replace(/[《》]/g, "").split(/[·：:，,。]/)[0].trim()).filter((value) => value.length >= 2 && value.length <= 24);
  const variants = { "\u6218\u56FD\u7B56": "\u6230\u570B\u7B56", "\u53F2\u8BB0": "\u53F2\u8A18", "\u6C34\u6D52\u4F20": "\u6C34\u6EF8\u50B3", "\u4E16\u8BF4\u65B0\u8BED": "\u4E16\u8AAA\u65B0\u8A9E", "\u97E9\u975E\u5B50": "\u97D3\u975E\u5B50", "\u9879\u810A\u8F69\u5FD7": "\u9805\u810A\u8ED2\u5FD7" };
  return [...new Set(raw.flatMap((value) => [value, variants[value]].filter((item) => Boolean(item))))].slice(0, 3);
}
function shlProxyUrls() {
  return [...new Set([
    process.env.SHL_HTTP_PROXY?.trim(),
    process.env.HTTPS_PROXY?.trim(),
    process.env.https_proxy?.trim(),
    "http://127.0.0.1:7897"
  ].filter((value) => Boolean(value)))];
}
function fetchShlJsonWithCurl(url, proxy, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn2("/usr/bin/curl", [
      "--silent",
      "--show-error",
      "--fail",
      "--location",
      "--connect-timeout",
      "3",
      "--max-time",
      Math.max(1, timeoutMs / 1e3).toFixed(1),
      "--proxy",
      proxy,
      "--config",
      "-"
    ], { stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout = `${stdout}${String(chunk)}`.slice(0, 4e6);
    });
    child.stderr.on("data", (chunk) => {
      stderr = `${stderr}${String(chunk)}`.slice(-800);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || `curl_${code}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new Error("invalid_json"));
      }
    });
    const escapedUrl = url.toString().replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    child.stdin.on("error", reject);
    child.stdin.end(`url = "${escapedUrl}"
header = "accept: application/json"
header = "user-agent: Dianjing-SHL-Ancient-Reference/2.0"
`);
  });
}
async function fetchShlDataset(endpoint, dataset, query, params, apiKey, deadline) {
  const failures = [];
  for (const host of ["data1.library.sh.cn", "data.library.sh.cn"]) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const url = new URL(`https://${host}${endpoint}`);
    Object.entries({ ...params, key: apiKey }).forEach(([key, value]) => url.searchParams.set(key, value));
    const acceptPayload = (payload, transport) => {
      const providerResult = payload && typeof payload === "object" ? shlText(payload.result) : "";
      if (providerResult && providerResult !== "0" && providerResult !== "1") throw new Error(`SHL_${providerResult}`);
      const rows = shlRows(payload);
      return { endpoint, dataset, query, status: rows.length ? "returned" : "empty", rows, transport };
    };
    for (const proxy of shlProxyUrls()) {
      try {
        return acceptPayload(await fetchShlJsonWithCurl(url, proxy, Math.min(12e3, deadline - Date.now())), "official-proxy");
      } catch (error) {
        failures.push(`proxy:${error instanceof Error ? error.message : "failed"}`);
      }
      if (Date.now() >= deadline) break;
    }
    if (Date.now() >= deadline) break;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), Math.min(4500, deadline - Date.now()));
    try {
      const response = await fetch(url, { headers: { accept: "application/json", "user-agent": "Dianjing-SHL-Ancient-Reference/1.0" }, signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP_${response.status}`);
      return acceptPayload(await response.json(), "direct");
    } catch (error) {
      failures.push(`direct:${error instanceof Error ? error.message : "failed"}`);
    } finally {
      clearTimeout(timeout);
    }
  }
  return { endpoint, dataset, query, status: "failed", rows: [], failureReason: failures.join(" | ").slice(0, 600) || "deadline" };
}
function shlTitleScore(title, terms) {
  const normalized = shlNormalize(title).replace(/(?:二十|十|[一二三四五六七八九十百]+)卷.*$/, "");
  return Math.max(0, ...terms.map((term) => {
    const needle = shlNormalize(term);
    if (!needle) return 0;
    if (normalized === needle) return 100;
    if (normalized.startsWith(needle)) return 80;
    if (normalized.includes(needle)) return 50;
    return 0;
  }));
}
async function queryShlReference(input) {
  const deadline = Date.now() + shlUpstreamTimeoutMs;
  const apiKey = await shlApiKey();
  const terms = shlWorkTerms(input);
  const primaryTerm = terms[0] || input.title || input.query;
  if (!apiKey) return { provider: "\u4E0A\u6D77\u56FE\u4E66\u9986\u5F00\u653E\u6570\u636E", dataset: "\u53E4\u7C4D\u77E5\u8BC6\u5E93", query: primaryTerm, connected: false, apiKeyUsed: false, resultCount: 0, highlights: [], matches: [], records: [], queries: [], checkedAt: (/* @__PURE__ */ new Date()).toISOString(), referenceUrl: "https://data1.library.sh.cn/developguide", sourceBoundary: "\u672A\u53D6\u5F97\u4E0A\u56FE\u6570\u636E\u65F6\u81EA\u52A8\u6CBF\u7528\u539F\u7F16\u8BD1\u7ED3\u679C\uFF1B\u4E0D\u8BA9\u5916\u90E8\u8D44\u6599\u963B\u65AD\u4E09\u4E2A\u4F53\u9A8C\u3002" };
  const initialCalls = [];
  terms.slice(0, 2).forEach((term) => {
    initialCalls.push(fetchShlDataset("/gj/webapi/works", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1", term, { title: term, pageth: "1", pageSize: "8" }, apiKey, deadline));
    initialCalls.push(fetchShlDataset("/gj/webapi/instances", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u7248\u672C\u5B9E\u4F8B", term, { freetext: term, pageth: "1", pageSize: "5" }, apiKey, deadline));
  });
  input.people.filter((name) => name.length >= 2 && name.length <= 8).slice(0, 3).forEach((name) => {
    initialCalls.push(fetchShlDataset("/persons/data", "\u57FA\u7840\u77E5\u8BC6\u5E93 \xB7 \u4EBA\u7269", name, { fname: name, pageth: "1", pageSize: "3" }, apiKey, deadline));
  });
  const initial = await Promise.all(initialCalls);
  const liveWorkRows = () => initial.filter((result) => result.endpoint === "/gj/webapi/works").flatMap((result) => result.rows);
  let workRows = liveWorkRows();
  const hasCanonicalWork = () => workRows.some((row) => shlTitleScore(shlText(row.dtitle ?? row.title), terms) >= 100);
  if (!hasCanonicalWork() && Date.now() < deadline) {
    const instanceTitles = [...new Map(initial.filter((result) => result.endpoint === "/gj/webapi/instances").flatMap((result) => result.rows).map((row) => shlText(row.dtitle ?? row.title)).filter((title) => title && shlTitleScore(title, terms) >= 80).map((title) => [shlNormalize(title), title])).values()].slice(0, 2);
    const canonicalCalls = await Promise.all(instanceTitles.map((title) => fetchShlDataset(
      "/gj/webapi/works",
      "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u6B63\u5178\u4F5C\u54C1\u53CD\u67E5",
      title,
      { title, pageth: "1", pageSize: "8" },
      apiKey,
      deadline
    )));
    initial.push(...canonicalCalls);
    workRows = liveWorkRows();
  }
  workRows = [...new Map(workRows.filter((row) => shlTitleScore(shlText(row.dtitle ?? row.title), terms) >= 80).sort((a, b) => shlTitleScore(shlText(b.dtitle ?? b.title), terms) - shlTitleScore(shlText(a.dtitle ?? a.title), terms)).map((row) => [shlHttps(row.uri ?? row["@id"]) || shlText(row.dtitle ?? row.title), row])).values()].slice(0, 8);
  let retrievalMode = "official_live";
  if (!workRows.length) {
    try {
      const snapshot = JSON.parse(await readFile3(new URL("./data/shl-ancient-work-snapshot.json", import.meta.url), "utf8"));
      const needles = terms.map(shlNormalize);
      workRows = (snapshot.records || []).filter((row) => {
        const title = shlNormalize(shlText(row.dtitle));
        const canonical = shlNormalize(shlText(row.canonical));
        return needles.some((needle) => title === needle && canonical === needle);
      }).slice(0, 8);
      if (workRows.length) retrievalMode = "verified_official_snapshot";
    } catch {
    }
  }
  const workUri = workRows.map((row) => shlText(row.uri ?? row["@id"])).find((uri) => /^https?:\/\//.test(uri));
  const chained = workUri ? await Promise.all([
    fetchShlDataset("/gj/webapi/workInfo", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1\u8BE6\u60C5", workUri, { uri: workUri }, apiKey, deadline),
    fetchShlDataset("/gj/webapi/instancesDisplayInfo", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1\u7248\u672C", workUri, { uri: workUri }, apiKey, deadline),
    fetchShlDataset("/gj/webapi/workPersons", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u8D23\u4EFB\u8005", workUri, { uri: workUri }, apiKey, deadline),
    fetchShlDataset("/gj/webapi/workAnnotations", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1\u6E90\u6D41", workUri, { uri: workUri }, apiKey, deadline)
  ]) : [];
  const allResults = [...initial, ...chained];
  const records = [];
  const seen = /* @__PURE__ */ new Set();
  const addRecord = (record) => {
    const key = `${record.kind}:${record.url || record.title}`;
    if (!record.title || seen.has(key)) return;
    seen.add(key);
    records.push(record);
  };
  workRows.slice(0, 5).forEach((row, index) => addRecord({
    id: `work-${index}`,
    kind: "work",
    dataset: "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1",
    title: shlText(row.dtitle ?? row.title),
    description: "\u4E0A\u56FE\u53E4\u7C4D\u4F5C\u54C1\u76EE\u5F55\u8BB0\u5F55",
    url: shlHttps(row.uri ?? row["@id"]),
    matchedBy: primaryTerm,
    freshness: retrievalMode === "official_live" ? "live" : "workspace-cache"
  }));
  allResults.filter((result) => result.endpoint === "/gj/webapi/instances" || result.endpoint === "/gj/webapi/instancesDisplayInfo").flatMap((result) => result.rows.filter((row) => shlTitleScore(shlText(row.dtitle ?? row.title), terms) >= 80).slice(0, 4).map((row, index) => ({ result, row, index }))).forEach(({ result, row, index }) => addRecord({
    id: `instance-${index}-${records.length}`,
    kind: "instance",
    dataset: result.dataset,
    title: shlText(row.dtitle ?? row.title) || primaryTerm,
    description: [shlText(row.edition), shlText(row.label), shlText(row.temporalValue), shlText(row.description)].filter(Boolean).join(" \xB7 ").slice(0, 180),
    url: shlHttps(row.uri ?? row["@id"]),
    matchedBy: result.query,
    freshness: "live"
  }));
  allResults.filter((result) => result.endpoint === "/persons/data" || result.endpoint === "/gj/webapi/workPersons").flatMap((result) => result.rows.filter((row) => result.endpoint === "/gj/webapi/workPersons" || shlNormalize(shlText(row.fname ?? row.label ?? row.name)) === shlNormalize(result.query)).slice(0, 3).map((row, index) => ({ result, row, index }))).forEach(({ result, row, index }) => addRecord({
    id: `person-${index}-${records.length}`,
    kind: "person",
    dataset: result.dataset,
    title: shlText(row.fname ?? row.label ?? row.name),
    description: [shlText(row.temporalValue), shlText(row.start), shlText(row.end), shlText(row.speciality), shlText(row.briefBiography)].filter(Boolean).join(" \xB7 ").slice(0, 180),
    url: shlHttps(row.uri ?? row["@id"]),
    matchedBy: result.query,
    freshness: "live"
  }));
  const annotationResults = allResults.filter((result) => result.endpoint === "/gj/webapi/workAnnotations");
  const detailResult = chained.find((result) => result.endpoint === "/gj/webapi/workInfo");
  if (detailResult) annotationResults.push({ ...detailResult, rows: shlRows(detailResult.rows[0]?.hasAnnotation) });
  annotationResults.flatMap((result) => result.rows.filter((row) => /\/annotation\//.test(shlText(row.uri ?? row["@id"]))).slice(0, 4).map((row, index) => ({ result, row, index }))).forEach(({ result, row, index }) => addRecord({
    id: `annotation-${index}-${records.length}`,
    kind: "annotation",
    dataset: result.dataset,
    title: shlText(row.title ?? row.source?.title) || "\u4F5C\u54C1\u6E90\u6D41\u8BB0\u5F55",
    description: [shlText(row.sourceCreator), shlText(row.sourceTime), shlText(row.hasBody)].filter(Boolean).join(" \xB7 ").slice(0, 180),
    url: shlHttps(row.uri ?? row["@id"]),
    matchedBy: result.query,
    freshness: "live"
  }));
  records.sort((a, b) => shlTitleScore(b.title, terms) - shlTitleScore(a.title, terms));
  const detail = chained.find((result) => result.endpoint === "/gj/webapi/workInfo")?.rows[0];
  const classifications = detail && Array.isArray(detail.hasClassification) ? detail.hasClassification.length : 0;
  const annotations = detail && Array.isArray(detail.hasAnnotation) ? detail.hasAnnotation.length : 0;
  const matches = records.filter((record) => record.kind === "work").map((record) => ({ title: record.title, uri: record.url }));
  const queries = allResults.map((result) => ({
    endpoint: result.endpoint,
    dataset: result.dataset,
    query: result.query,
    status: result.status,
    resultCount: result.rows.length,
    transport: result.transport,
    failureReason: result.failureReason
  }));
  const referenceUrl = records.map((record) => record.url).find(Boolean) || "https://data1.library.sh.cn/developguide";
  return {
    provider: "\u4E0A\u6D77\u56FE\u4E66\u9986\u5F00\u653E\u6570\u636E",
    dataset: "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1 / \u7248\u672C / \u8D23\u4EFB\u8005",
    query: primaryTerm,
    connected: allResults.some((result) => result.status !== "failed") || records.length > 0,
    lookupStatus: records.length ? "matched" : allResults.some((result) => result.status !== "failed") ? "empty" : "unavailable",
    apiKeyUsed: true,
    resultCount: records.length,
    highlights: records.slice(0, 3).map((record) => record.title),
    matches,
    records,
    queries,
    workInfo: detail ? { title: shlText(detail.title) || matches[0]?.title || primaryTerm, classificationCount: classifications, annotationCount: annotations } : void 0,
    retrievalMode,
    checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
    referenceUrl,
    sourceUse: matches.length ? `\u4EE5\u300A${primaryTerm}\u300B\u4E3A\u68C0\u7D22\u8BCD\uFF0C\u8FD4\u56DE ${matches.length} \u6761\u76F8\u5173\u4F5C\u54C1\u3001\u8BC4\u70B9\u6216\u6CE8\u758F\u8BB0\u5F55\uFF1B\u7A33\u5B9A\u4F5C\u54C1 URI \u88AB\u653E\u5230\u539F\u6587\u65C1\uFF0C\u4F5C\u4E3A\u51FA\u5904\u548C\u76EE\u5F55\u8C31\u7CFB\u7684\u53EF\u56DE\u67E5\u951A\u70B9\u3002` : `\u5DF2\u7528\u300A${primaryTerm}\u300B\u67E5\u8BE2\u4E0A\u56FE\u53E4\u7C4D\u4F5C\u54C1\u4E0E\u7248\u672C\u76EE\u5F55\uFF1B\u6CA1\u6709\u7528\u76F8\u4F3C\u9898\u540D\u5F3A\u884C\u66FF\u4EE3\u539F\u5178\u3002`,
    epilogueUse: records.length ? `\u7ED3\u5C40\u590D\u76D8\u8BFB\u53D6\u4E86 ${records.length} \u6761\u4F5C\u54C1\u3001\u7248\u672C\u3001\u8D23\u4EFB\u8005\u6216\u6E90\u6D41\u8BC1\u636E\uFF0C\u7528\u6765\u8BF4\u660E\u6545\u4E8B\u7684\u5178\u7C4D\u5F52\u5C5E\u4E0E\u6D41\u4F20\u7EBF\u7D22\u3002` : "\u7ED3\u5C40\u590D\u76D8\u4FDD\u7559\u672C\u6B21\u67E5\u8BE2\u8FB9\u754C\uFF1A\u672A\u547D\u4E2D\u7684\u8D44\u6599\u4E0D\u4F1A\u88AB\u7F16\u9020\u6210\u53F2\u5B9E\u3002",
    sourceBoundary: "\u4E0A\u56FE\u53E4\u7C4D\u4F5C\u54C1\u3001\u7248\u672C\u5B9E\u4F8B\u3001\u8D23\u4EFB\u8005\u4E0E\u6E90\u6D41\u6570\u636E\u5728\u4E0B\u6E38\u7F16\u8BD1\u524D\u7528\u4E8E\u539F\u5178\u8EAB\u4EFD\u7EA6\u675F\uFF0C\u5E76\u8FDB\u5165\u4E3B\u753B\u9762\u3001\u76AE\u5F71\u4E0E\u50CF\u7D20\u6E38\u620F\u7684\u6765\u6E90\u8BC1\u636E\uFF1B\u76EE\u5F55\u8BC1\u636E\u4E0D\u5192\u5145\u9010\u5B57\u5168\u6587\uFF0C\u60C5\u5883\u5316\u5FC3\u7406\u4ECD\u660E\u786E\u5C5E\u4E8E\u53D9\u4E8B\u91CD\u6784\u3002"
  };
}
function continuityRole(id, name, identity = name) {
  const animal = /蛙|鳖|狐|兽|鸟|鹬|蚌|蛇|龟|鱼|鹿|狼|蝶|蝉/.test(name + identity);
  const rig = /虎/.test(name) ? "tiger" : /兔/.test(name) ? "rabbit" : /龙/.test(name) ? "dragon" : animal ? "animal" : /将|武士/.test(identity) ? "warrior" : /老|翁/.test(identity) ? "elder" : /女|妻|夫人/.test(identity) ? "woman" : "human";
  return { id, name, identity, rig, look: `${identity}\uFF0C\u5B8C\u6574\u4FA7\u8EAB\u76AE\u5F71`, silhouette: `${name}\u7684\u5B8C\u6574\u9020\u578B`, face: "\u6E05\u6670\u4FA7\u9762\u8138\u8C31", costume: "\u4F9D\u89D2\u8272\u8EAB\u4EFD\u8BBE\u8BA1\u7B80\u6D01\u670D\u88C5\u6216\u7269\u79CD\u5916\u5F62", palette: "\u8D6D\u91D1\u3001\u6731\u7EA2\u4E0E\u9752\u7EFF", signaturePose: "\u4FA7\u8EAB\u7AD9\u7ACB" };
}
function continuitySetting(id, name) {
  return { id, name, prompt: `${name}\u7684\u5B8C\u6574\u7A7A\u821E\u53F0`, background: `${name}\u7684\u8FDC\u666F`, midground: `${name}\u4E24\u4FA7\u758F\u5BC6\u4E0D\u540C\u7684\u666F\u7269`, foreground: "\u6E05\u6670\u8FDE\u7EED\u7684\u4F4E\u5BC6\u5EA6\u5730\u9762", lighting: "\u6696\u8D6D\u91D1\u7EB8\u5E55", atmosphere: "\u5E73\u9759" };
}
function continuityOutline(story) {
  const events = [...story.prologue, story.sceneMoment, ...story.epilogue].filter((line) => line?.trim());
  const lines = events.length ? events : story.canonicalText.match(/[^。！？]+[。！？]?/g) || [story.canonicalText];
  return {
    title: story.title,
    era: story.era,
    source: story.source,
    ending: lines.at(-1),
    storyTreatment: lines.join("\n"),
    outline: lines.map((event, index) => ({ act: index === 0 ? "prologue" : index === lines.length - 1 ? "epilogue" : "main", dramaticFunction: index === 0 ? "setup" : index === lines.length - 1 ? "consequence" : "attempt", title: `\u7B2C${index + 1}\u5E55`, event, settingName: story.sceneTitle || story.title, castNames: story.roles.map((role) => role.name), propNames: [], citationKind: "narrative-bridge", sourceAnchor: "" }))
  };
}
function continuityDirectorAct(foundation, index) {
  const outline = foundation.outline[index];
  const lines = outline.event.match(/[^。！？!?]+[。！？!?]?/g) || [outline.event];
  const cast = outline.castRoleIds.map((roleId, roleIndex) => ({ roleId, x: 25 + roleIndex * 50 / Math.max(1, outline.castRoleIds.length - 1), size: 28, flip: roleIndex ? -1 : 1, facing: roleIndex ? "left" : "right", bottom: 12 }));
  return {
    scenes: [{ act: outline.act, citationKind: outline.citationKind, title: outline.title, nav: String(index + 1).padStart(2, "0"), settingId: outline.settingId, duration: Math.max(9e3, outline.event.length * 240), kicker: "", speaker: "narrator", plain: outline.event, source: outline.sourceAnchor, effect: "still", cast, props: outline.propIds, beats: lines.map((line, i) => ({ at: i * 0.85 / Math.max(1, lines.length), name: `\u8282\u62CD${i + 1}`, action: line, line })), lighting: "\u6696\u8D6D\u91D1", transition: "curtain" }],
    presenceAudit: { scenes: [{ sceneIndex: 0, continuousTimeAndPlace: true, missingRoleIds: [], extraRoleIds: [], evidence: "\u57FA\u7840\u6F14\u6CD5\u6CBF\u7528\u5DF2\u7ECF\u5B8C\u6210\u7684\u5206\u5E55\u4E0E\u4EBA\u7269\u8868\uFF1B\u672A\u8C03\u7528\u8D28\u91CF\u8BC4\u5BA1\u3002" }] }
  };
}
function continuityMotion(scene) {
  const phrases = scene.cast.length ? scene.beats.map((beat, index) => ({ at: beat.at, purpose: index ? "decisive" : "prepare", name: beat.name, action: beat.action, cue: "silence", technique: "gesture", actionId: "direct-joint-track", actorRoleId: scene.cast[0].roleId, reactionActionId: "", responderRoleId: "", propId: "" })) : [];
  return {
    duration: Math.max(8e3, Number.isFinite(scene.duration) ? scene.duration : 0, scene.beats.reduce((sum, beat) => sum + (beat.line?.length || 0) * 240 + 1e3, 0)),
    performance: { school: "\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u8868\u6F14\u8BED\u6C47\u53C2\u8003", vocal: "\u5FF5\u767D", intent: scene.plain, decisiveAction: scene.plain, stagePicture: scene.title, phrases },
    camera: { from: "scale(1)", to: "scale(1)", easing: "linear" },
    stageEffects: [],
    propTracks: [],
    tracks: scene.cast.flatMap((actor) => [
      { roleId: actor.roleId, joint: "root", frames: [{ offset: 0, transform: "translateX(0%)" }, { offset: 0.5, transform: /走|行|来|追|逃|爬/.test(scene.plain) ? `translateX(${actor.facing === "left" ? -8 : 8}%)` : "translateY(-1%)" }, { offset: 1, transform: "translateX(0%)" }] },
      { roleId: actor.roleId, joint: "head", frames: [{ offset: 0, transform: "rotate(0deg)" }, { offset: 0.5, transform: "rotate(-5deg)" }, { offset: 1, transform: "rotate(0deg)" }] }
    ])
  };
}
var shadowPerformanceSchema = {
  type: "object",
  properties: {
    school: { type: "string", enum: ["\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u8868\u6F14\u8BED\u6C47\u53C2\u8003"] },
    vocal: { type: "string", enum: ["\u5FF5\u767D", "\u89D2\u8272\u767D"] },
    intent: { type: "string" },
    decisiveAction: { type: "string" },
    stagePicture: { type: "string" },
    phrases: {
      type: "array",
      minItems: 0,
      items: {
        type: "object",
        properties: {
          at: { type: "number", minimum: 0, maximum: 1 },
          purpose: { type: "string", enum: ["prepare", "decisive", "reaction", "freeze"] },
          name: { type: "string" },
          action: { type: "string" },
          cue: { type: "string", enum: ["clapper", "small-gong", "drum", "gong", "strings", "silence"] },
          technique: { type: "string", enum: ["enter", "gesture", "three-raises", "sword-dance", "rush", "strike", "drink", "bow", "recoil", "exit", "freeze"] },
          actionId: { type: "string" },
          actorRoleId: { type: "string" },
          reactionActionId: { type: "string" },
          responderRoleId: { type: "string" },
          propId: { type: "string" }
        },
        required: ["at", "purpose", "name", "action", "cue", "technique", "actionId", "actorRoleId", "reactionActionId", "responderRoleId", "propId"],
        additionalProperties: false
      }
    }
  },
  required: ["school", "vocal", "intent", "decisiveAction", "stagePicture", "phrases"],
  additionalProperties: false
};
var shadowBlueprintSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    era: { type: "string" },
    source: { type: "string" },
    ending: { type: "string" },
    artDirection: { type: "object", properties: { visualThesis: { type: "string" }, palette: { type: "string" }, silhouetteContrast: { type: "string" }, lightingArc: { type: "string" }, signatureWebEffects: { type: "array", minItems: 2, maxItems: 6, items: { type: "string" } } }, required: ["visualThesis", "palette", "silhouetteContrast", "lightingArc", "signatureWebEffects"], additionalProperties: false },
    roles: { type: "array", minItems: 1, maxItems: 14, items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, identity: { type: "string" }, look: { type: "string" }, silhouette: { type: "string" }, face: { type: "string" }, costume: { type: "string" }, palette: { type: "string" }, signaturePose: { type: "string" }, rig: { type: "string", enum: ["human", "warrior", "elder", "woman", "child", "rabbit", "tiger", "dragon", "animal"] } }, required: ["id", "name", "identity", "look", "silhouette", "face", "costume", "palette", "signaturePose", "rig"], additionalProperties: false } },
    settings: { type: "array", minItems: 1, maxItems: 8, items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, prompt: { type: "string" }, background: { type: "string" }, midground: { type: "string" }, foreground: { type: "string" }, lighting: { type: "string" }, atmosphere: { type: "string" } }, required: ["id", "name", "prompt", "background", "midground", "foreground", "lighting", "atmosphere"], additionalProperties: false } },
    props: { type: "array", maxItems: 14, items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, prompt: { type: "string" }, ownerRoleId: { type: "string" }, attachTo: { type: "string", enum: ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl", "front", "rear", "tail", "stage"] }, scale: { type: "number", minimum: 0.2, maximum: 3 } }, required: ["id", "name", "prompt", "ownerRoleId", "attachTo", "scale"], additionalProperties: false } },
    scenes: { type: "array", minItems: 1, items: { type: "object", properties: {
      act: { type: "string", enum: ["prologue", "main", "epilogue"], description: "\u672C\u5E55\u5728\u5B8C\u6574\u6545\u4E8B\u4E2D\u7684\u4F4D\u7F6E\uFF1A\u524D\u60C5\u3001\u6B63\u620F\u6216\u5C3E\u58F0\u3002" },
      citationKind: { type: "string", enum: ["canonical", "narrative-bridge"], description: "canonical \u8868\u793A source \u662F\u539F\u6587\u4E2D\u7684\u8FDE\u7EED\u6458\u53E5\uFF1Bnarrative-bridge \u8868\u793A\u767D\u8BDD\u8FC7\u6E21\uFF0Csource \u7559\u7A7A\u3002" },
      title: { type: "string" },
      nav: { type: "string" },
      settingId: { type: "string" },
      duration: { type: "number", exclusiveMinimum: 0 },
      kicker: { type: "string" },
      speaker: { type: "string" },
      plain: { type: "string", description: "\u7B80\u6D01\u5B8C\u6574\u7684\u767D\u8BDD\u5B57\u5E55\uFF0C\u6982\u62EC\u672C\u5E55\u53D8\u5316\uFF0C\u4E0D\u63D0\u524D\u63ED\u793A\u540E\u7EED\u7ED3\u679C\u3002" },
      source: { type: "string", description: "\u539F\u6587\u4E2D\u7684\u8FDE\u7EED\u6458\u53E5\uFF1B\u6CA1\u6709\u5BF9\u5E94\u539F\u53E5\u7684\u767D\u8BDD\u8FC7\u6E21\u7559\u7A7A\uFF0C\u4E0D\u586B\u5199\u5185\u90E8\u6807\u8BB0\u3002" },
      effect: { type: "string", enum: ["fire", "wind", "dust", "rain", "impact", "still"] },
      cast: { type: "array", minItems: 0, maxItems: 8, items: { type: "object", properties: { roleId: { type: "string" }, x: { type: "number", minimum: 5, maximum: 88 }, size: { type: "number", minimum: 1, maximum: 100, description: "\u89D2\u8272\u753B\u5E03\u5360\u821E\u53F0\u5BBD\u5EA6\u7684\u767E\u5206\u6BD4\uFF0C\u6309\u7269\u79CD\u548C\u8FDC\u8FD1\u5B89\u6392\u6BD4\u4F8B" }, flip: { type: "number", enum: [-1, 1] }, bottom: { type: "number", minimum: -25, maximum: 40 }, facing: { type: "string", enum: ["left", "right"] } }, required: ["roleId", "x", "size", "flip", "bottom", "facing"], additionalProperties: false } },
      props: { type: "array", maxItems: 8, items: { type: "string" } },
      beats: { type: "array", minItems: 1, items: { type: "object", properties: { at: { type: "number", minimum: 0, maximum: 1 }, name: { type: "string" }, action: { type: "string" }, line: { type: "string", maxLength: 44, description: "\u968F\u672C\u62CD\u663E\u793A\u7684\u767D\u8BDD\u53F0\u8BCD\u6216\u53D9\u8FF0\uFF1B\u5BF9\u767D\u5199\u6E05\u8BF4\u8BDD\u8005\u3002\u7559\u7A7A\u8868\u793A\u7EE7\u7EED\u4E0A\u4E00\u53E5\uFF0C\u8BA9\u52A8\u4F5C\u548C\u53CD\u5E94\u6709\u505C\u987F\u3002" } }, required: ["at", "name", "action", "line"], additionalProperties: false } },
      camera: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, easing: { type: "string" } }, required: ["from", "to", "easing"], additionalProperties: false },
      lighting: { type: "string" },
      transition: { type: "string", enum: ["curtain", "ink", "light", "pan", "time", "impact"] },
      stageEffects: { type: "array", minItems: 1, maxItems: 6, items: { type: "object", properties: { kind: { type: "string", enum: ["embers", "dust", "rain", "mist", "ink", "glow", "impact", "leaves", "snow", "water", "shadow"] }, start: { type: "number", minimum: 0, maximum: 1 }, end: { type: "number", minimum: 0, maximum: 1 }, intensity: { type: "number", minimum: 0.1, maximum: 1 }, x: { type: "number", minimum: 0, maximum: 100 }, y: { type: "number", minimum: 0, maximum: 100 } }, required: ["kind", "start", "end", "intensity", "x", "y"], additionalProperties: false } },
      tracks: { type: "array", minItems: 0, maxItems: 32, items: { type: "object", properties: { roleId: { type: "string" }, joint: { type: "string", enum: ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl", "front", "rear", "tail"] }, frames: { type: "array", minItems: 2, items: { type: "object", properties: { offset: { type: "number", minimum: 0, maximum: 1 }, transform: { type: "string" }, opacity: { type: "number", minimum: 0, maximum: 1 } }, required: ["offset", "transform", "opacity"], additionalProperties: false } } }, required: ["roleId", "joint", "frames"], additionalProperties: false } },
      propTracks: { type: "array", maxItems: 12, items: { type: "object", properties: { propId: { type: "string" }, detachAt: { type: ["number", "null"], minimum: 0, maximum: 1, description: "\u624B\u6301\u7269\u79BB\u624B\u7684\u65F6\u523B\uFF08\u6574\u5E550\u20141\uFF09\uFF0C\u4E0D\u79BB\u624B\u6216\u821E\u53F0\u7269\u4F53\u4E3Anull\u3002\u79BB\u624B\u540E\u8F68\u8FF9\u4EE5\u91CA\u653E\u4F4D\u7F6E\u4E3A\u539F\u70B9\uFF0C\u5E73\u79FB\u767E\u5206\u6BD4\u53C2\u7167\u6574\u4E2A\u821E\u53F0\u3002" }, frames: { type: "array", minItems: 2, items: { type: "object", properties: { offset: { type: "number", minimum: 0, maximum: 1 }, transform: { type: "string" }, opacity: { type: "number", minimum: 0, maximum: 1 } }, required: ["offset", "transform", "opacity"], additionalProperties: false } } }, required: ["propId", "detachAt", "frames"], additionalProperties: false } },
      performance: shadowPerformanceSchema
    }, required: ["act", "citationKind", "title", "nav", "settingId", "duration", "kicker", "speaker", "plain", "source", "effect", "cast", "props", "beats", "camera", "lighting", "transition", "stageEffects", "tracks", "propTracks", "performance"], additionalProperties: false } }
  },
  required: ["title", "era", "source", "ending", "artDirection", "roles", "settings", "props", "scenes"],
  additionalProperties: false
};
var shadowDirectorSchema = {
  type: "object",
  properties: {
    title: shadowBlueprintSchema.properties.title,
    era: shadowBlueprintSchema.properties.era,
    source: shadowBlueprintSchema.properties.source,
    ending: shadowBlueprintSchema.properties.ending,
    artDirection: shadowBlueprintSchema.properties.artDirection,
    roles: shadowBlueprintSchema.properties.roles,
    settings: shadowBlueprintSchema.properties.settings,
    props: shadowBlueprintSchema.properties.props,
    scenes: { type: "array", minItems: 1, items: { type: "object", properties: {
      act: shadowBlueprintSchema.properties.scenes.items.properties.act,
      citationKind: shadowBlueprintSchema.properties.scenes.items.properties.citationKind,
      title: shadowBlueprintSchema.properties.scenes.items.properties.title,
      nav: shadowBlueprintSchema.properties.scenes.items.properties.nav,
      settingId: shadowBlueprintSchema.properties.scenes.items.properties.settingId,
      duration: shadowBlueprintSchema.properties.scenes.items.properties.duration,
      kicker: shadowBlueprintSchema.properties.scenes.items.properties.kicker,
      speaker: shadowBlueprintSchema.properties.scenes.items.properties.speaker,
      plain: shadowBlueprintSchema.properties.scenes.items.properties.plain,
      source: shadowBlueprintSchema.properties.scenes.items.properties.source,
      effect: shadowBlueprintSchema.properties.scenes.items.properties.effect,
      cast: shadowBlueprintSchema.properties.scenes.items.properties.cast,
      props: shadowBlueprintSchema.properties.scenes.items.properties.props,
      beats: shadowBlueprintSchema.properties.scenes.items.properties.beats,
      lighting: shadowBlueprintSchema.properties.scenes.items.properties.lighting,
      transition: shadowBlueprintSchema.properties.scenes.items.properties.transition
    }, required: ["act", "citationKind", "title", "nav", "settingId", "duration", "kicker", "speaker", "plain", "source", "effect", "cast", "props", "beats", "lighting", "transition"], additionalProperties: false } },
    presenceAudit: {
      type: "object",
      properties: { scenes: { type: "array", minItems: 1, items: { type: "object", properties: {
        sceneIndex: { type: "number", minimum: 0 },
        continuousTimeAndPlace: { type: "boolean" },
        missingRoleIds: { type: "array", maxItems: 8, items: { type: "string" } },
        extraRoleIds: { type: "array", maxItems: 8, items: { type: "string" } },
        evidence: { type: "string" }
      }, required: ["sceneIndex", "continuousTimeAndPlace", "missingRoleIds", "extraRoleIds", "evidence"], additionalProperties: false } } },
      required: ["scenes"],
      additionalProperties: false
    }
  },
  required: ["title", "era", "source", "ending", "artDirection", "roles", "settings", "props", "scenes", "presenceAudit"],
  additionalProperties: false
};
var shadowDirectorFoundationSchema = {
  type: "object",
  properties: {
    title: shadowBlueprintSchema.properties.title,
    era: shadowBlueprintSchema.properties.era,
    source: shadowBlueprintSchema.properties.source,
    ending: shadowBlueprintSchema.properties.ending,
    artDirection: shadowBlueprintSchema.properties.artDirection,
    roles: shadowBlueprintSchema.properties.roles,
    settings: shadowBlueprintSchema.properties.settings,
    props: shadowBlueprintSchema.properties.props,
    outline: { type: "array", minItems: 1, items: { type: "object", properties: {
      act: shadowBlueprintSchema.properties.scenes.items.properties.act,
      title: { type: "string" },
      event: { type: "string" },
      settingId: { type: "string" },
      castRoleIds: { type: "array", minItems: 0, maxItems: 8, items: { type: "string" } },
      propIds: { type: "array", maxItems: 8, items: { type: "string" } },
      citationKind: shadowBlueprintSchema.properties.scenes.items.properties.citationKind,
      sourceAnchor: { type: "string" }
    }, required: ["act", "title", "event", "settingId", "castRoleIds", "propIds", "citationKind", "sourceAnchor"], additionalProperties: false } }
  },
  required: ["title", "era", "source", "ending", "artDirection", "roles", "settings", "props", "outline"],
  additionalProperties: false
};
var shadowDirectorOutlineSchema = {
  type: "object",
  properties: {
    title: shadowDirectorFoundationSchema.properties.title,
    era: shadowDirectorFoundationSchema.properties.era,
    source: shadowDirectorFoundationSchema.properties.source,
    ending: shadowDirectorFoundationSchema.properties.ending,
    outline: shadowDirectorFoundationSchema.properties.outline
  },
  required: ["title", "era", "source", "ending", "outline"],
  additionalProperties: false
};
var shadowDirectorRolesSchema = {
  type: "object",
  properties: { roles: shadowDirectorFoundationSchema.properties.roles },
  required: ["roles"],
  additionalProperties: false
};
var shadowDirectorWorldSchema = {
  type: "object",
  properties: {
    artDirection: shadowDirectorFoundationSchema.properties.artDirection,
    settings: shadowDirectorFoundationSchema.properties.settings,
    props: shadowDirectorFoundationSchema.properties.props
  },
  required: ["artDirection", "settings", "props"],
  additionalProperties: false
};
var shadowRawOutlineSchema = {
  type: "object",
  properties: {
    title: shadowBlueprintSchema.properties.title,
    era: shadowBlueprintSchema.properties.era,
    source: shadowBlueprintSchema.properties.source,
    ending: shadowBlueprintSchema.properties.ending,
    storyTreatment: { type: "string", description: "\u5148\u5199\u5B8C\u6574\u767D\u8BDD\u5FAE\u6545\u4E8B\uFF0C\u5305\u542B\u52A8\u673A\u3001\u5C1D\u8BD5\u3001\u4EE3\u4EF7\u3001\u8F6C\u6298\u4E0E\u540E\u679C\uFF0C\u518D\u4ECE\u4E2D\u62C6\u5E55\u3002" },
    outline: { type: "array", minItems: MICRO_STORY_MIN_SCENES, items: { type: "object", properties: {
      act: shadowBlueprintSchema.properties.scenes.items.properties.act,
      dramaticFunction: { type: "string", enum: dramaticFunctions },
      title: { type: "string" },
      event: { type: "string" },
      settingName: { type: "string" },
      citationKind: shadowBlueprintSchema.properties.scenes.items.properties.citationKind,
      sourceAnchor: { type: "string", description: "\u652F\u6301\u672C\u5E55\u7684\u8FDE\u7EED\u539F\u6587\uFF1B\u6CA1\u6709\u76F4\u63A5\u539F\u53E5\u5219\u7559\u7A7A\u3002" },
      castNames: { type: "array", minItems: 0, maxItems: 8, items: { type: "string" } },
      propNames: { type: "array", items: { type: "string" } }
    }, required: ["act", "dramaticFunction", "title", "event", "settingName", "castNames", "propNames", "citationKind", "sourceAnchor"], additionalProperties: false } }
  },
  required: ["title", "era", "source", "ending", "storyTreatment", "outline"],
  additionalProperties: false
};
var shadowDirectorRoleSchema = {
  type: "object",
  properties: { role: shadowBlueprintSchema.properties.roles.items },
  required: ["role"],
  additionalProperties: false
};
var shadowDirectorSettingSchema = {
  type: "object",
  properties: { setting: shadowBlueprintSchema.properties.settings.items },
  required: ["setting"],
  additionalProperties: false
};
var shadowDirectorPropSchema = {
  type: "object",
  properties: { prop: shadowBlueprintSchema.properties.props.items },
  required: ["prop"],
  additionalProperties: false
};
var shadowDirectorArtSchema = {
  type: "object",
  properties: { artDirection: shadowBlueprintSchema.properties.artDirection },
  required: ["artDirection"],
  additionalProperties: false
};
var shadowDirectorActSchema = {
  type: "object",
  properties: {
    scenes: { type: "array", minItems: 1, maxItems: 6, items: shadowDirectorSchema.properties.scenes.items },
    presenceAudit: { type: "object", properties: {
      scenes: { type: "array", minItems: 1, maxItems: 6, items: shadowDirectorSchema.properties.presenceAudit.properties.scenes.items }
    }, required: ["scenes"], additionalProperties: false }
  },
  required: ["scenes", "presenceAudit"],
  additionalProperties: false
};
var shadowSceneMotionSchema = {
  type: "object",
  properties: {
    duration: { type: "number", exclusiveMinimum: 0 },
    performance: shadowPerformanceSchema,
    camera: shadowBlueprintSchema.properties.scenes.items.properties.camera,
    stageEffects: shadowBlueprintSchema.properties.scenes.items.properties.stageEffects,
    tracks: shadowBlueprintSchema.properties.scenes.items.properties.tracks,
    propTracks: shadowBlueprintSchema.properties.scenes.items.properties.propTracks
  },
  required: ["duration", "performance", "camera", "stageEffects", "tracks", "propTracks"],
  additionalProperties: false
};
async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const run = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await worker(items[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(Math.max(1, concurrency), items.length) }, run));
  return results;
}
var animalRigKinds = /* @__PURE__ */ new Set(["rabbit", "tiger", "dragon", "animal"]);
function bodyTopology(role) {
  const text2 = `${role.identity} ${role.look} ${role.silhouette}`;
  const noArms = /无臂|双臂(?:缺失|残缺|截肢)/.test(text2);
  const noLegs = /无腿|双腿(?:缺失|残缺|截肢)/.test(text2);
  const missingLeftArm = noArms || /(?:左臂|左手|左上肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:左臂|左手|左上肢)/.test(text2) || !/(?:右臂|右手|右上肢)/.test(text2) && /独臂|缺臂|断臂/.test(text2);
  const missingRightArm = noArms || /(?:右臂|右手|右上肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:右臂|右手|右上肢)/.test(text2);
  const missingLeftLeg = noLegs || /(?:左腿|左足|左下肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:左腿|左足|左下肢)/.test(text2) || !/(?:右腿|右足|右下肢)/.test(text2) && /独腿|缺腿|断腿/.test(text2);
  const missingRightLeg = noLegs || /(?:右腿|右足|右下肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:右腿|右足|右下肢)/.test(text2);
  return { text: text2, missingLeftArm, missingRightArm, missingLeftLeg, missingRightLeg };
}
function aiRigPartContract(role) {
  if (role.rig === "dragon") return [
    { id: "dragon-body-core", label: "\u4FEE\u957F\u9F99\u8EAF\u4E3B\u6BB5", parentId: null, legacyJoint: "root" },
    { id: "dragon-neck-head", label: "\u9F99\u9888\u3001\u9F99\u9996\u3001\u543B\u90E8\u4E0E\u53CC\u89D2", parentId: "dragon-body-core", legacyJoint: "head" },
    { id: "dragon-mane-beard", label: "\u9B23\u6BDB\u3001\u987B\u9AEF\u4E0E\u98D8\u5E26", parentId: "dragon-neck-head", legacyJoint: "head" },
    { id: "dragon-tail-base", label: "\u540E\u8EAF\u4E0E\u5C3E\u6839", parentId: "dragon-body-core", legacyJoint: "tail" },
    { id: "dragon-tail-mid", label: "\u5F2F\u66F2\u5C3E\u8EAB", parentId: "dragon-tail-base", legacyJoint: "tail" },
    { id: "dragon-tail-tip", label: "\u6536\u5C16\u5C3E\u68A2", parentId: "dragon-tail-mid", legacyJoint: "tail" },
    { id: "front-near-upper", label: "\u8FD1\u4FA7\u524D\u817F\u4E0A\u8282", parentId: "dragon-body-core", legacyJoint: "front" },
    { id: "front-near-claw", label: "\u8FD1\u4FA7\u524D\u817F\u4E0B\u8282\u4E0E\u9F99\u722A", parentId: "front-near-upper", legacyJoint: "front" },
    { id: "rear-near-upper", label: "\u8FD1\u4FA7\u540E\u817F\u4E0A\u8282", parentId: "dragon-body-core", legacyJoint: "rear" },
    { id: "rear-near-claw", label: "\u8FD1\u4FA7\u540E\u817F\u4E0B\u8282\u4E0E\u9F99\u722A", parentId: "rear-near-upper", legacyJoint: "rear" },
    { id: "front-far-leg", label: "\u8FDC\u4FA7\u524D\u817F\u4E0E\u9F99\u722A", parentId: "dragon-body-core", legacyJoint: "root" },
    { id: "rear-far-leg", label: "\u8FDC\u4FA7\u540E\u817F\u4E0E\u9F99\u722A", parentId: "dragon-body-core", legacyJoint: "root" }
  ];
  if (role.rig === "tiger") return [
    { id: "tiger-body", label: "\u864E\u8EAF", parentId: null, legacyJoint: "root" },
    { id: "tiger-head", label: "\u864E\u9996\u4E0E\u53CC\u8033", parentId: "tiger-body", legacyJoint: "head" },
    { id: "tiger-tail-base", label: "\u864E\u5C3E\u6839", parentId: "tiger-body", legacyJoint: "tail" },
    { id: "tiger-tail-tip", label: "\u864E\u5C3E\u68A2", parentId: "tiger-tail-base", legacyJoint: "tail" },
    { id: "front-upper-leg", label: "\u8FD1\u4FA7\u524D\u817F\u4E0A\u8282", parentId: "tiger-body", legacyJoint: "front" },
    { id: "front-lower-paw", label: "\u8FD1\u4FA7\u524D\u817F\u4E0B\u8282\u4E0E\u864E\u722A", parentId: "front-upper-leg", legacyJoint: "front" },
    { id: "rear-thigh", label: "\u8FD1\u4FA7\u540E\u817F\u4E0A\u8282", parentId: "tiger-body", legacyJoint: "rear" },
    { id: "rear-shin-paw", label: "\u8FD1\u4FA7\u540E\u817F\u4E0B\u8282\u4E0E\u864E\u722A", parentId: "rear-thigh", legacyJoint: "rear" },
    { id: "front-far-leg", label: "\u8FDC\u4FA7\u524D\u817F", parentId: "tiger-body", legacyJoint: "root" },
    { id: "rear-far-leg", label: "\u8FDC\u4FA7\u540E\u817F", parentId: "tiger-body", legacyJoint: "root" }
  ];
  if (role.rig === "rabbit") return [
    { id: "rabbit-body", label: "\u5154\u8EAF", parentId: null, legacyJoint: "root" },
    { id: "rabbit-head-ears", label: "\u5154\u9996\u4E0E\u957F\u8033", parentId: "rabbit-body", legacyJoint: "head" },
    { id: "rabbit-tail", label: "\u77ED\u5706\u5C3E", parentId: "rabbit-body", legacyJoint: "tail" },
    { id: "front-upper-leg", label: "\u8FD1\u4FA7\u524D\u817F\u4E0A\u8282", parentId: "rabbit-body", legacyJoint: "front" },
    { id: "front-lower-paw", label: "\u8FD1\u4FA7\u524D\u817F\u4E0B\u8282\u4E0E\u524D\u722A", parentId: "front-upper-leg", legacyJoint: "front" },
    { id: "rear-thigh", label: "\u8FD1\u4FA7\u540E\u817F\u5927\u817F", parentId: "rabbit-body", legacyJoint: "rear" },
    { id: "rear-shin-foot", label: "\u8FD1\u4FA7\u540E\u817F\u4E0B\u8282\u4E0E\u957F\u8DB3", parentId: "rear-thigh", legacyJoint: "rear" },
    { id: "front-far-leg", label: "\u8FDC\u4FA7\u524D\u817F", parentId: "rabbit-body", legacyJoint: "root" },
    { id: "rear-far-leg", label: "\u8FDC\u4FA7\u540E\u817F", parentId: "rabbit-body", legacyJoint: "root" }
  ];
  if (role.rig === "animal") return [
    { id: "animal-body", label: "\u7269\u79CD\u4E13\u5C5E\u8EAF\u5E72", parentId: null, legacyJoint: "root" }
  ];
  const topology = bodyTopology(role);
  const parts = [
    { id: "torso", label: "\u8EAF\u5E72\u4E0E\u8863\u8EAB", parentId: null, legacyJoint: "root" },
    { id: "head", label: "\u5934\u90E8\u4E0E\u51A0\u5E3D", parentId: "torso", legacyJoint: "head" },
    { id: "left-upper-arm", label: "\u5DE6\u4E0A\u81C2\u4E0E\u4E0A\u8896", parentId: "torso", legacyJoint: "lu" },
    { id: "left-forearm-hand", label: "\u5DE6\u524D\u81C2\u3001\u4E0B\u8896\u4E0E\u624B", parentId: "left-upper-arm", legacyJoint: "lf" },
    { id: "right-upper-arm", label: "\u53F3\u4E0A\u81C2\u4E0E\u4E0A\u8896", parentId: "torso", legacyJoint: "ru" },
    { id: "right-forearm-hand", label: "\u53F3\u524D\u81C2\u3001\u4E0B\u8896\u4E0E\u624B", parentId: "right-upper-arm", legacyJoint: "rf" },
    { id: "left-thigh", label: "\u5DE6\u5927\u817F\u4E0E\u4E0A\u88E4\u88D9", parentId: "torso", legacyJoint: "ll" },
    { id: "left-shin-foot", label: "\u5DE6\u5C0F\u817F\u4E0E\u8DB3", parentId: "left-thigh", legacyJoint: "ll" },
    { id: "right-thigh", label: "\u53F3\u5927\u817F\u4E0E\u4E0A\u88E4\u88D9", parentId: "torso", legacyJoint: "rl" },
    { id: "right-shin-foot", label: "\u53F3\u5C0F\u817F\u4E0E\u8DB3", parentId: "right-thigh", legacyJoint: "rl" }
  ];
  return parts.filter((part) => {
    if (topology.missingLeftArm && part.id.startsWith("left-") && /arm|forearm/.test(part.id)) return false;
    if (topology.missingRightArm && part.id.startsWith("right-") && /arm|forearm/.test(part.id)) return false;
    if (topology.missingLeftLeg && part.id.startsWith("left-") && /thigh|shin/.test(part.id)) return false;
    if (topology.missingRightLeg && part.id.startsWith("right-") && /thigh|shin/.test(part.id)) return false;
    return true;
  });
}
function aiRigDesignSchema(role) {
  const contract = aiRigPartContract(role);
  const partIds = contract.map((part) => part.id);
  const anchorIds = animalRigKinds.has(role.rig) ? ["mouth"] : [
    ...partIds.includes("left-forearm-hand") ? ["left-hand"] : [],
    ...partIds.includes("right-forearm-hand") ? ["right-hand"] : [],
    "waist"
  ];
  return {
    type: "object",
    properties: {
      designRationale: { type: "string", minLength: 20, maxLength: 500 },
      parts: {
        type: "array",
        minItems: contract.length,
        ...role.rig === "animal" ? {} : { maxItems: contract.length },
        items: {
          type: "object",
          properties: {
            id: role.rig === "animal" ? { type: "string", pattern: "^[a-z][a-z0-9-]*$" } : { type: "string", enum: partIds },
            label: { type: "string" },
            jointId: { type: "string" },
            legacyJoint: { type: "string", enum: role.rig === "animal" ? ["root", "head", "front", "rear", "tail"] : ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl", "front", "rear", "tail"] },
            parentId: { type: ["string", "null"] },
            pivot: { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"], additionalProperties: false },
            rotation: { type: "object", properties: { min: { type: "number" }, max: { type: "number" } }, required: ["min", "max"], additionalProperties: false },
            zIndex: { type: "number", minimum: 0, maximum: 100 },
            maskSvg: { type: "string", minLength: 20, maxLength: 8e4, description: '\u540C\u4E00\u753B\u5E03\u4E2D\u7684\u56FE\u5F62\u7247\u6BB5\uFF0C\u4F8B\u5982 <path d="M100 100L200 100L150 200Z"/>\uFF1B\u4E0D\u542B\u5916\u5C42 svg\u3001\u547D\u540D\u7A7A\u95F4\u6216 XML \u58F0\u660E\u3002' }
          },
          required: ["id", "label", "jointId", "legacyJoint", "parentId", "pivot", "rotation", "zIndex", "maskSvg"],
          additionalProperties: false
        }
      },
      propAnchors: {
        type: "array",
        minItems: role.rig === "animal" ? 0 : anchorIds.length,
        maxItems: anchorIds.length,
        items: {
          type: "object",
          properties: {
            id: { type: "string", enum: anchorIds },
            partId: role.rig === "animal" ? { type: "string" } : { type: "string", enum: partIds },
            point: { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"], additionalProperties: false }
          },
          required: ["id", "partId", "point"],
          additionalProperties: false
        }
      }
    },
    required: ["designRationale", "parts", "propAnchors"],
    additionalProperties: false
  };
}
async function requestShadowStructuredJson(system, user, schema, name, model, timeoutMs = 18e4) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        reasoning_effort: "medium",
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }
      }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`AI \u9AA8\u67B6\u8BBE\u8BA1\u8FD4\u56DE ${response.status}\uFF1A${(await response.text()).slice(0, 500)}`);
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.message || "AI \u9AA8\u67B6\u8BBE\u8BA1\u5931\u8D25");
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error("AI \u9AA8\u67B6\u8BBE\u8BA1\u6CA1\u6709\u8FD4\u56DE\u7ED3\u6784\u5316\u7ED3\u679C");
    return JSON.parse(content);
  } finally {
    clearTimeout(timeout);
  }
}
function roleMorphologyRule(role) {
  if (role.rig === "dragon") return "\u5FC5\u987B\u7B2C\u4E00\u773C\u662F\u4E2D\u56FD\u82CD\u9F99/\u5E94\u9F99\u4F53\u7CFB\u7684\u957F\u5F62\u9F99\uFF1A\u77ED\u800C\u6709\u529B\u7684\u9F99\u543B\u3001\u989D\u7709\u3001\u6210\u5BF9\u540E\u63A0\u89D2\u3001\u9B23\u6BDB\u548C\u987B\u9AEF\uFF0C\u8EAB\u4F53\u662F\u8FDE\u7EED\u8D77\u4F0F\u7684\u86C7\u5F62\u957F\u8EAF\uFF0C\u56DB\u80A2\u77ED\u4E8E\u8EAF\u5E72\u5E76\u6709\u660E\u786E\u9F99\u722A\uFF0C\u5C3E\u90E8\u9010\u7EA7\u6536\u5C16\u3002\u7EDD\u5BF9\u7981\u6B62\u6050\u9F99\u6216\u5251\u9F99\u80CC\u677F\u3001\u9CC4\u9C7C\u957F\u5599\u3001\u9E7F\u8EAB\u3001\u9A6C\u8EAB\u3001\u8725\u8734\u76F4\u8EAF\u3001\u6D77\u9A6C\u3001\u9999\u8549\u5C3E\u3001\u53EA\u6709\u4E24\u6761\u673A\u68B0\u817F\u6216\u897F\u65B9\u7FFC\u9F99\u3002";
  if (role.rig === "tiger") return "\u5FC5\u987B\u7B2C\u4E00\u773C\u662F\u864E\uFF1A\u5706\u9614\u864E\u9996\u3001\u77ED\u543B\u3001\u5F3A\u80A9\u7A84\u8170\u3001\u957F\u5C3E\u3001\u56DB\u8DB3\u548C\u864E\u722A\u5173\u7CFB\u6210\u7ACB\uFF1B\u7981\u6B62\u753B\u6210\u732B\u3001\u72D7\u3001\u72EE\u5B50\u3001\u5154\u6216\u9F99\u3002";
  if (role.rig === "rabbit") return "\u5FC5\u987B\u7B2C\u4E00\u773C\u662F\u5154\uFF1A\u957F\u8033\u3001\u77ED\u543B\u3001\u77ED\u5706\u5C3E\u3001\u5F3A\u58EE\u540E\u817F\u4E0E\u957F\u540E\u8DB3\u660E\u663E\uFF1B\u7981\u6B62\u753B\u6210\u72D7\u3001\u9E7F\u3001\u864E\u6216\u901A\u7528\u56DB\u8DB3\u517D\u3002";
  if (role.rig === "animal") return `\u5FC5\u987B\u4E25\u683C\u4F9D\u636E\u89D2\u8272\u201C${role.name} / ${role.identity}\u201D\u5224\u65AD\u771F\u5B9E\u7269\u79CD\uFF0C\u5934\u3001\u8EAF\u5E72\u3001\u8DB3\u722A\u548C\u5C3E\u5DF4\u90FD\u8981\u5F62\u6210\u8BE5\u7269\u79CD\u7684\u5178\u578B\u8BC6\u522B\u7279\u5F81\uFF0C\u7981\u6B62\u901A\u7528\u56DB\u8DB3\u602A\u7269\u3002`;
  return "\u5FC5\u987B\u7B2C\u4E00\u773C\u770B\u51FA\u4EBA\u7269\u7684\u5E74\u9F84\u3001\u8EAB\u4EFD\u548C\u884C\u5F53\uFF1B\u9888\u4EE5\u4E0B\u4FDD\u6301\u53EF\u88C5\u914D\u4E2D\u7ACB\u8EAB\u67B6\uFF0C\u51A0\u5E3D\u3001\u80A9\u80EF\u3001\u8896\u578B\u3001\u8863\u6446\u548C\u56DB\u80A2\u6BD4\u4F8B\u5FC5\u987B\u6765\u81EA\u5F53\u524D\u89D2\u8272\uFF0C\u7981\u6B62\u5957\u7528\u519C\u592B\u6216\u901A\u7528\u6B63\u9762\u4EBA\u5076\u3002";
}
function requiresExceptionalRig(role) {
  if (role.rig === "animal") return true;
  const topology = bodyTopology(role);
  return topology.missingLeftArm || topology.missingRightArm || topology.missingLeftLeg || topology.missingRightLeg;
}
async function compileExceptionalRolePuppetManifest(role, blueprint, cacheKey) {
  const animal = animalRigKinds.has(role.rig);
  const canvas = animal ? { width: 1536, height: 1024 } : { width: 1024, height: 1536 };
  const contract = aiRigPartContract(role);
  const roleCacheId = createHash2("sha256").update(JSON.stringify({ workflow: SKELETON_WORKFLOW_ID, topology: "species-v2", model: SHADOW_DETAIL_MODEL, role, artDirection: blueprint.artDirection, ensemble: blueprint.roles.map(({ id, name, identity, silhouette }) => ({ id, name, identity, silhouette })) })).digest("hex").slice(0, 18);
  const manifestPath = join4(shadowCacheDirectory, `${cacheKey}.${roleCacheId}.exceptional-svg-rig.json`);
  try {
    const cached = JSON.parse(await readFile3(manifestPath, "utf8"));
    const cachedAudit = await validatePuppetManifestGeometry(cached);
    if (!cachedAudit.passed) throw new Error(cachedAudit.issues.join("\uFF1B"));
    await ensureRigReference(cached, shadowCacheDirectory);
    return cached;
  } catch {
  }
  const contractText = contract.map((part) => `${part.id}\uFF5C${part.label}\uFF5Cparent=${part.parentId || "null"}\uFF5ClegacyJoint=${part.legacyJoint}`).join("\n");
  const anchors = animal ? "\u6709\u53EF\u8FA8\u8BA4\u53E3\u90E8\u65F6\uFF0C\u5C06 mouth \u6302\u5230\u771F\u5B9E\u53E3\u90E8\u6240\u5C5E\u88C1\u7247\uFF1B\u6CA1\u6709\u5916\u9732\u53E3\u90E8\u7684\u7269\u79CD\u53EF\u4EE5\u4E0D\u8BBE mouth\uFF0C\u4E0D\u5F97\u51ED\u7A7A\u6DFB\u52A0\u5934\u6216\u5634" : [
    contract.some((part) => part.id === "left-forearm-hand") ? "left-hand \u5FC5\u987B\u5728 left-forearm-hand \u7684\u624B\u90E8" : "\u4E0D\u5F97\u8F93\u51FA left-hand",
    contract.some((part) => part.id === "right-forearm-hand") ? "right-hand \u5FC5\u987B\u5728 right-forearm-hand \u7684\u624B\u90E8" : "\u4E0D\u5F97\u8F93\u51FA right-hand",
    "waist \u5FC5\u987B\u5728 torso \u7684\u8170\u90E8"
  ].join("\uFF1B");
  const model = SHADOW_DETAIL_MODEL;
  let correction = "";
  let lastIssues = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const design = await requestShadowStructuredJson(
        `\u4E3A\u7ED9\u5B9A\u89D2\u8272\u8F93\u51FA\u53EF\u88C5\u914D\u7684\u4E2D\u56FD\u76AE\u5F71 SVG \u9AA8\u67B6\u3002\u6309\u771F\u5B9E\u7269\u79CD\u6216\u7279\u6B8A\u8EAB\u4F53\u7ED3\u6784\u8BBE\u8BA1\u5B8C\u6574\u526A\u5F71\uFF0C\u518D\u6CBF\u5173\u8282\u62C6\u6210\u5408\u540C\u88C1\u7247\u3002\u65E0\u5C3E\u52A8\u7269\u4E0D\u5F97\u589E\u753B\u5C3E\u5DF4\u3002\u6240\u6709 maskSvg \u5728\u540C\u4E00 ${canvas.width}\xD7${canvas.height} \u753B\u5E03\u4E2D\u62FC\u5408\uFF1B${roleMorphologyRule(role)}
SVG \u53EA\u7528\u95ED\u5408 path/circle/ellipse/rect/polygon/g\uFF0C\u4E0D\u7528 transform\u3001stroke\u3001\u6587\u5B57\u3001\u811A\u672C\u3001image\u3001use\u3001style\u3001\u6E10\u53D8\u6216\u5916\u94FE\u3002\u975E\u6839\u88C1\u7247 pivot \u5FC5\u987B\u843D\u5728\u81EA\u5DF1\u4E0E\u7236\u88C1\u7247\u7684\u91CD\u53E0\u533A\uFF0C\u5173\u8282\u4FDD\u755918%\u201424%\u91CD\u53E0\uFF1B\u8F6E\u5ED3\u79BB\u8FB9\u7F18\u81F3\u5C1132px\u3002${role.rig === "animal" ? "\u4FDD\u7559\u5408\u540C\u4E2D\u7684\u8EAF\u5E72\uFF0C\u6309\u771F\u5B9E\u7269\u79CD\u589E\u52A0\u6240\u9700\u88C1\u7247\u53CA\u7236\u5B50\u8FDE\u63A5\uFF1B\u6709\u5934\u7684\u7269\u79CD\u4FDD\u7559\u5B8C\u6574\u5934\u90E8\uFF0C\u868C\u7B49\u65E0\u72EC\u7ACB\u5934\u90E8\u7684\u7269\u79CD\u4E0D\u80FD\u6DFB\u52A0\u5934\uFF1B\u874C\u86AA\u6CA1\u6709\u817F\uFF0C\u6210\u86D9\u6CA1\u6709\u5C3E\uFF0C\u87F9\u6309\u771F\u5B9E\u8DB3\u94B3\u6570\u91CF\u8BBE\u8BA1\uFF0C\u4E0D\u5F3A\u52A0\u56DB\u8DB3\u7ED3\u6784\u3002\u9759\u6B62\u5C0F\u89D2\u8272\u53EF\u628A\u4E0D\u5355\u72EC\u6D3B\u52A8\u7684\u90E8\u4F4D\u753B\u5728\u8EAB\u4F53\u88C1\u7247\u91CC\uFF0C\u53EA\u6709\u9700\u8981\u8F6C\u52A8\u7684\u90E8\u5206\u624D\u62C6\u5206\u3002\u989D\u5916\u88C1\u7247\u4F7F\u7528\u72EC\u7ACB\u82F1\u6587 id\uFF1B\u80A2\u4F53\u6309\u4F4D\u7F6E\u7ED1\u5B9A front/rear\uFF0C\u5C3E\u7ED1\u5B9A tail\u3002" : "id\u3001parentId\u3001legacyJoint \u9010\u5B57\u5339\u914D\u5408\u540C\u3002"} maskSvg\u53EA\u5199\u56FE\u5F62\u7247\u6BB5\uFF0C\u4F8B\u5982 <path d="M100 100L200 100L150 200Z"/>\u3002\u53EA\u8F93\u51FA schema JSON\u3002`,
        `\u4F5C\u54C1\uFF1A\u300A${blueprint.title}\u300B\uFF1B\u65F6\u4EE3\uFF1A${blueprint.era}
\u8981\u5236\u4F5C\u7684\u89D2\u8272\uFF1A${role.name}
\u8EAB\u4EFD\u4E0E\u7269\u79CD\uFF1A${role.identity}
\u603B\u4F53\u9020\u578B\uFF1A${role.look}
\u5FC5\u987B\u5F62\u6210\u7684\u56FA\u6709\u526A\u5F71\uFF1A${role.silhouette}
\u8138\u8C31\u4E0E\u5934\u90E8\uFF1A${role.face}
\u670D\u88C5\u3001\u51A0\u5E3D\u4E0E\u8896\u578B\uFF1A${role.costume}
\u89D2\u8272\u914D\u8272\u53EA\u7528\u4E8E\u7406\u89E3\u8EAB\u4EFD\uFF0C\u4E0D\u5199\u5165 SVG\uFF1A${role.palette}
\u62DB\u724C\u52A8\u4F5C\u53EA\u7528\u4E8E\u7406\u89E3\u6C14\u8D28\uFF0C\u9AA8\u67B6\u4ECD\u4FDD\u6301\u4E2D\u7ACB\uFF1A${role.signaturePose}
\u5168\u5267\u7F8E\u672F\uFF1A${JSON.stringify(blueprint.artDirection)}

\u56FA\u5B9A\u753B\u5E03\uFF1A${canvas.width}\xD7${canvas.height}
\u5FC5\u987B\u9010\u5B57\u9075\u5B88\u7684\u88C1\u7247\u5408\u540C\uFF1A
${contractText}
\u9053\u5177\u6302\u70B9\uFF1A${anchors}
${correction ? `
\u4E0A\u4E00\u6B21\u53EA\u5728\u4E0B\u5217\u5730\u65B9\u4E0D\u5408\u683C\uFF1B\u4FDD\u6301\u89D2\u8272\u6574\u4F53\u9020\u578B\uFF0C\u7CBE\u786E\u4FEE\u6B63\u8FD9\u4E9B\u95EE\u9898\uFF1A${correction}` : ""}`,
        aiRigDesignSchema(role),
        `exceptional_role_svg_rig_${roleCacheId}_${attempt + 1}`,
        model,
        18e4
      );
      await writeFile3(`${manifestPath}.attempt-${attempt + 1}.json`, JSON.stringify(design), "utf8");
      const designHash = createHash2("sha256").update(JSON.stringify(design)).digest("hex").slice(0, 12);
      const manifest2 = {
        schemaVersion: "1.0.0",
        workflowVersion: SKELETON_WORKFLOW_VERSION,
        roleId: role.id,
        roleName: role.name,
        rigKind: role.rig,
        templateId: `${model}-exceptional-${designHash}`,
        designRationale: design.designRationale,
        canvas,
        neutralFacing: "screen-left",
        parts: design.parts.map((part) => ({ ...part, maskSvg: normalizeRigMaskSvg(part.maskSvg, canvas), zIndex: Math.round(part.zIndex) })),
        propAnchors: design.propAnchors,
        testPoses: [
          { id: "neutral", label: "\u4E2D\u7ACB\u62FC\u5408" },
          { id: "arm-extremes", label: animal ? "\u524D\u540E\u817F\u6700\u5927\u5C55\u5F00" : "\u53CC\u81C2\u6700\u5927\u62AC\u8D77" },
          { id: "joint-flex", label: animal ? "\u817F\u6839\u6700\u5927\u5F2F\u66F2" : "\u8098\u819D\u6700\u5927\u5F2F\u66F2" }
        ]
      };
      const audit = await validatePuppetManifestGeometry(manifest2);
      const partById = new Map(manifest2.parts.map((part) => [part.id, part]));
      contract.forEach((expected) => {
        const actual = partById.get(expected.id);
        if (!actual) audit.issues.push(`\u7F3A\u5C11\u5408\u540C\u88C1\u7247 ${expected.id}`);
        else {
          if (actual.parentId !== expected.parentId) audit.issues.push(`${expected.id} \u7684 parentId \u5FC5\u987B\u662F ${expected.parentId || "null"}`);
          if (actual.legacyJoint !== expected.legacyJoint) audit.issues.push(`${expected.id} \u7684 legacyJoint \u5FC5\u987B\u662F ${expected.legacyJoint}`);
        }
      });
      const anchorById = new Map(manifest2.propAnchors.map((anchor) => [anchor.id, anchor]));
      if (!animal) {
        if (partById.has("left-forearm-hand") && anchorById.get("left-hand")?.partId !== "left-forearm-hand") audit.issues.push("left-hand \u6302\u70B9\u5FC5\u987B\u5C5E\u4E8E left-forearm-hand");
        if (partById.has("right-forearm-hand") && anchorById.get("right-hand")?.partId !== "right-forearm-hand") audit.issues.push("right-hand \u6302\u70B9\u5FC5\u987B\u5C5E\u4E8E right-forearm-hand");
        if (anchorById.get("waist")?.partId !== "torso") audit.issues.push("waist \u6302\u70B9\u5FC5\u987B\u5C5E\u4E8E torso");
      }
      audit.passed = audit.issues.length === 0;
      if (!audit.passed) throw new Error(audit.issues.join("\uFF1B"));
      const rigPath = await ensureRigReference(manifest2, shadowCacheDirectory);
      const poseSheet = await renderRigTestSheet(await readFile3(rigPath), manifest2);
      await sharp5(poseSheet).metadata();
      await Promise.all([
        mkdir3(shadowCacheDirectory, { recursive: true }),
        writeFile3(manifestPath, JSON.stringify(manifest2, null, 2), "utf8"),
        writeFile3(`${manifestPath}.poses.png`, poseSheet),
        writeFile3(`${manifestPath}.audit.json`, JSON.stringify(audit, null, 2), "utf8")
      ]);
      return manifest2;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      lastIssues = [message];
      correction = message.slice(0, 1800);
    }
  }
  const manifest = wholeBodyPuppetManifest(role);
  await writeFile3(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
  return manifest;
}
function wholeBodyPuppetManifest(role) {
  const animal = animalRigKinds.has(role.rig);
  const canvas = animal ? { width: 1536, height: 1024 } : { width: 1024, height: 1536 };
  const { width, height } = canvas;
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    roleId: role.id,
    roleName: role.name,
    rigKind: "animal",
    templateId: "whole-body-continuity-v1",
    designRationale: "\u5B8C\u6574\u5F71\u4EBA\uFF1A\u4FDD\u7559\u6574\u5F20\u9020\u578B\uFF0C\u4EE5\u6574\u4F53\u79FB\u52A8\u548C\u8F6C\u8EAB\u6F14\u51FA\uFF0C\u4E0D\u518D\u7B49\u5F85\u7279\u6B8A\u9AA8\u67B6\u8BBE\u8BA1\u3002",
    canvas,
    neutralFacing: "screen-left",
    parts: [{
      id: "body",
      label: role.name,
      jointId: "body",
      legacyJoint: "root",
      parentId: null,
      pivot: { x: width / 2, y: height * 0.8 },
      rotation: { min: -28, max: 28 },
      zIndex: 0,
      maskSvg: `<rect width="${width}" height="${height}" fill="white"/>`
    }],
    propAnchors: [
      { id: "mouth", partId: "body", point: { x: width * 0.25, y: height * 0.35 } },
      { id: "left-hand", partId: "body", point: { x: width * 0.3, y: height * 0.5 } },
      { id: "right-hand", partId: "body", point: { x: width * 0.7, y: height * 0.5 } },
      { id: "waist", partId: "body", point: { x: width * 0.5, y: height * 0.65 } }
    ],
    testPoses: [{ id: "neutral", label: "\u5B8C\u6574\u5F71\u4EBA" }]
  };
}
async function compilePrebuiltRolePuppetManifest(role, cacheKey) {
  const manifest = createPrebuiltPuppetManifest(role);
  const audit = validatePuppetManifest(manifest);
  if (!audit.passed) throw new Error(`${role.name}\u9009\u7528\u7684\u9884\u5236 ${role.rig} \u9AA8\u67B6\u4E0D\u5408\u683C\uFF1A${audit.issues.join("\uFF1B")}`);
  const manifestPath = join4(shadowCacheDirectory, `${cacheKey}.${role.id}.${manifest.templateId}.prebuilt-svg-rig.json`);
  await Promise.all([
    writeFile3(manifestPath, JSON.stringify(manifest, null, 2), "utf8"),
    writeFile3(`${manifestPath}.audit.json`, JSON.stringify(audit, null, 2), "utf8")
  ]);
  return manifest;
}
async function compilePuppetManifests(blueprint, cacheKey) {
  const roles = blueprint.roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name));
  const entries = await mapWithConcurrency(roles, 1, async (role) => {
    const manifest = requiresExceptionalRig(role) ? await cachedExceptionalOrWholeBody(role, blueprint, cacheKey) : await compilePrebuiltRolePuppetManifest(role, cacheKey).catch(() => wholeBodyPuppetManifest(role));
    return [role.id, manifest];
  });
  return Object.fromEntries(entries);
}
async function cachedExceptionalOrWholeBody(role, blueprint, cacheKey) {
  const roleCacheId = createHash2("sha256").update(JSON.stringify({ workflow: SKELETON_WORKFLOW_ID, topology: "species-v2", model: SHADOW_DETAIL_MODEL, role, artDirection: blueprint.artDirection, ensemble: blueprint.roles.map(({ id, name, identity, silhouette }) => ({ id, name, identity, silhouette })) })).digest("hex").slice(0, 18);
  try {
    const cached = JSON.parse(await readFile3(join4(shadowCacheDirectory, `${cacheKey}.${roleCacheId}.exceptional-svg-rig.json`), "utf8"));
    if ((await validatePuppetManifestGeometry(cached)).passed) return cached;
  } catch {
  }
  return wholeBodyPuppetManifest(role);
}
async function readCompilerPrompt() {
  return readFile3(promptUrl, "utf8");
}
async function readRoleCopyPrompt() {
  return readFile3(roleCopyPromptUrl, "utf8");
}
function isTransientAITransportFailure(error) {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return /返回 (?:408|409|425|429|500|502|503|504)|AbortError|aborted|timeout|超时|fetch failed|ECONNRESET|UND_ERR|socket|network/i.test(message);
}
function readBody(request) {
  return new Promise((resolve, reject) => {
    const maxLength = 256e3;
    let body = "";
    let settled = false;
    request.setEncoding("utf8");
    const cleanup = () => {
      request.off("data", onData);
      request.off("end", onEnd);
      request.off("error", onError);
    };
    const onData = (chunk) => {
      if (settled) return;
      body += chunk;
      if (body.length <= maxLength) return;
      settled = true;
      cleanup();
      request.resume();
      reject(new Error("\u8BF7\u6C42\u8FC7\u957F"));
    };
    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(body);
    };
    const onError = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    request.on("data", onData);
    request.on("end", onEnd);
    request.on("error", onError);
  });
}
function hasUnsafeRequestPath(requestTarget) {
  let candidate = requestTarget.split(/[?#]/u, 1)[0].replace(/\\/g, "/");
  for (let round = 0; round < 3; round += 1) {
    if (/(^|\/)\.\.(?:\/|$)/u.test(candidate)) return true;
    try {
      const decoded = decodeURIComponent(candidate).replace(/\\/g, "/");
      if (decoded === candidate) return false;
      candidate = decoded;
    } catch {
      return true;
    }
  }
  return /(^|\/)\.\.(?:\/|$)/u.test(candidate);
}
async function organizeWithCodex(query) {
  const directory = await mkdtemp(join4(tmpdir2(), "dianjing-story-"));
  const schemaPath = join4(directory, "schema.json");
  const outputPath = join4(directory, "story.json");
  await writeFile3(schemaPath, JSON.stringify(storySchema), "utf8");
  const binary = process.env.CODEX_BINARY?.trim() || (process.platform === "darwin" ? "/Applications/ChatGPT.app/Contents/Resources/codex" : "");
  const model = STORY_COMPILER_MODEL;
  const reasoningEffort = STORY_COMPILER_REASONING_EFFORT;
  const prompt = `${await readCompilerPrompt()}

<user_input>${query}</user_input>`;
  const args = [
    "exec",
    "--ephemeral",
    "--skip-git-repo-check",
    "--ignore-user-config",
    "--ignore-rules",
    "--sandbox",
    "read-only",
    "--model",
    model,
    "--config",
    `model_reasoning_effort="${reasoningEffort}"`,
    "--output-schema",
    schemaPath,
    "--output-last-message",
    outputPath,
    "--color",
    "never",
    "-"
  ];
  try {
    await new Promise((resolve, reject) => {
      const child = spawn2(binary, args, {
        cwd: directory,
        env: { ...process.env, CODEX_HOME: process.env.CODEX_HOME || join4(homedir(), ".codex"), NO_COLOR: "1" },
        stdio: ["pipe", "ignore", "pipe"]
      });
      let stderr = "";
      const timeout = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("AI \u6574\u7406\u8D85\u65F6"));
      }, 21e4);
      child.stderr.on("data", (chunk) => {
        stderr = `${stderr}${String(chunk)}`.slice(-1500);
      });
      child.on("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      child.on("close", (code) => {
        clearTimeout(timeout);
        if (code === 0) resolve();
        else reject(new Error(stderr || `Codex exited ${code}`));
      });
      child.stdin.on("error", reject);
      child.stdin.end(prompt);
    });
    return JSON.parse(await readFile3(outputPath, "utf8"));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
async function organizeWithProxy(query) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = STORY_COMPILER_MODEL;
  const reasoningEffort = STORY_COMPILER_REASONING_EFFORT;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6e5);
  try {
    const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model,
        reasoning_effort: reasoningEffort,
        max_completion_tokens: 16e3,
        messages: [
          { role: "system", content: await readCompilerPrompt() },
          { role: "user", content: `\u8BF7\u7F16\u8BD1\u8FD9\u4E2A\u5178\u6545\uFF1A
<user_input>${query}</user_input>` }
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: "dianjing_story", strict: true, schema: storySchema }
        }
      }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`\u53CD\u4EE3 AI \u8FD4\u56DE ${response.status}`);
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.message || "\u53CD\u4EE3 AI \u8BF7\u6C42\u5931\u8D25");
    const message = payload.choices?.[0]?.message;
    if (message?.refusal) throw new Error("AI \u62D2\u7EDD\u4E86\u672C\u6B21\u5178\u6545\u6574\u7406");
    if (!message?.content) throw new Error("AI \u6CA1\u6709\u8FD4\u56DE\u6545\u4E8B\u6570\u636E");
    return JSON.parse(message.content);
  } finally {
    clearTimeout(timeout);
  }
}
var storyCompilerCacheVersion = "canonical-source-v2";
var storyCompilerTransportAttempts = 1;
function stableStoryCompilerInput(query) {
  const sourceAndText = query.split(/\n{1,2}上海图书馆开放数据核验：/u, 1)[0] || query;
  return sourceAndText.replace(/\r\n?/g, "\n").replace(/[\t ]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
function isTransientStoryCompilerFailure(error) {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return /反代 AI 返回 (?:408|409|425|429|500|502|503|504)|AbortError|aborted|timeout|超时|fetch failed|ECONNRESET|UND_ERR|socket|network/i.test(message);
}
async function generateOrganizedStory(query, usesProxy) {
  const attempts = usesProxy ? storyCompilerTransportAttempts : 1;
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return usesProxy ? await organizeWithProxy(query) : await organizeWithCodex(query);
    } catch (error) {
      lastError = error;
      if (!isTransientStoryCompilerFailure(error)) throw error;
      if (attempt === attempts - 1) break;
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  if (usesProxy && isTransientStoryCompilerFailure(lastError) && (process.env.CODEX_BINARY?.trim() || process.platform === "darwin")) {
    try {
      return await organizeWithCodex(query);
    } catch (fallbackError) {
      const primary = lastError instanceof Error ? lastError.message : String(lastError);
      const fallback = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
      throw new Error(`\u6545\u4E8B\u6574\u7406\u53CC\u901A\u9053\u5747\u672A\u5B8C\u6210\uFF1A\u53CD\u4EE3 ${primary}\uFF1B\u672C\u673A\u6388\u6743\u901A\u9053 ${fallback}`);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("\u6545\u4E8B\u6574\u7406\u6CA1\u6709\u8FD4\u56DE\u7ED3\u679C");
}
async function organizeStory(query) {
  const usesProxy = Boolean(await dianjingApiKey());
  const model = STORY_COMPILER_MODEL;
  const reasoningEffort = STORY_COMPILER_REASONING_EFFORT;
  const prompt = await readCompilerPrompt();
  const stableInput = stableStoryCompilerInput(query);
  const cacheKey = createHash2("sha256").update(JSON.stringify({ version: storyCompilerCacheVersion, query: stableInput, model, reasoningEffort, prompt })).digest("hex").slice(0, 24);
  const legacyCacheKey = createHash2("sha256").update(JSON.stringify({ query, model, reasoningEffort, prompt })).digest("hex").slice(0, 24);
  const cachePath = join4(storyCacheDirectory, `${cacheKey}.json`);
  const priorHighKey = createHash2("sha256").update(JSON.stringify({ version: storyCompilerCacheVersion, query: stableInput, model, reasoningEffort: "high", prompt })).digest("hex").slice(0, 24);
  for (const candidatePath of Array.from(/* @__PURE__ */ new Set([cachePath, join4(storyCacheDirectory, `${priorHighKey}.json`), join4(storyCacheDirectory, `${legacyCacheKey}.json`)]))) {
    try {
      const output = JSON.parse(await readFile3(candidatePath, "utf8"));
      const adapted = normalizeStoryMode(output);
      assertStoryQuality(output);
      if (adapted || candidatePath !== cachePath) {
        await mkdir3(storyCacheDirectory, { recursive: true });
        await writeFile3(cachePath, JSON.stringify(output), "utf8");
      }
      return { output, cached: true };
    } catch {
    }
  }
  const existingJob = storyJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const job = (async () => {
    const output = await generateOrganizedStory(query, usesProxy);
    normalizeStoryMode(output);
    assertStoryQuality(output);
    await mkdir3(storyCacheDirectory, { recursive: true });
    await writeFile3(cachePath, JSON.stringify(output), "utf8");
    return { output, cached: false };
  })();
  storyJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    storyJobs.delete(cacheKey);
  }
}
async function polishRoleCopy(story) {
  const roles = Array.isArray(story.roles) ? story.roles.slice(0, 5) : [];
  const roleIds = roles.map((role) => String(role.id || "")).filter(Boolean);
  if (!roles.length || roleIds.length !== roles.length || new Set(roleIds).size !== roleIds.length) throw new Error("\u7F3A\u5C11\u53EF\u7CBE\u4FEE\u7684\u89D2\u8272");
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = DIANJING_REASONING_MODEL;
  const reasoningEffort = process.env.DIANJING_REASONING_EFFORT?.trim() || "medium";
  const editorPrompt = await readRoleCopyPrompt();
  const storyContext = {
    title: story.title,
    experienceMode: story.experienceMode,
    dramaticEngine: story.dramaticEngine,
    emotionalCore: story.emotionalCore,
    era: story.era,
    source: story.source,
    sourceExcerpt: story.sourceExcerpt,
    premise: story.premise,
    prologue: story.prologue,
    sceneMoment: story.sceneMoment,
    sceneRationale: story.sceneRationale,
    observations: story.observations,
    roles
  };
  const cacheKey = createHash2("sha256").update(JSON.stringify({ storyContext, editorPrompt, model, reasoningEffort })).digest("hex").slice(0, 24);
  const cachePath = join4(roleCopyCacheDirectory, `${cacheKey}.json`);
  try {
    return JSON.parse(await readFile3(cachePath, "utf8"));
  } catch {
  }
  const existingJob = roleCopyJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const copySchema = {
    type: "object",
    properties: {
      roles: {
        type: "array",
        minItems: roles.length,
        maxItems: roles.length,
        items: {
          type: "object",
          properties: {
            id: { type: "string", enum: roleIds },
            known: { type: "array", minItems: 1, items: { type: "string", maxLength: 42 } },
            hears: { type: "string", maxLength: 42 },
            intent: { type: "string", maxLength: 30 },
            misbelief: { type: "string", maxLength: 80 },
            momentPrompt: { type: "string", maxLength: 160 },
            momentReveal: { type: "string", maxLength: 72 },
            sourceActionPlain: { type: "string", maxLength: 52 },
            choiceLabel: { type: "string", maxLength: 24 },
            choiceResult: { type: "string", maxLength: 64 }
          },
          required: ["id", "known", "hears", "intent", "misbelief", "momentPrompt", "momentReveal", "sourceActionPlain", "choiceLabel", "choiceResult"],
          additionalProperties: false
        }
      }
    },
    required: ["roles"],
    additionalProperties: false
  };
  const job = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12e4);
    try {
      const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          reasoning_effort: reasoningEffort,
          messages: [
            { role: "system", content: editorPrompt },
            { role: "user", content: `\u8BF7\u7CBE\u4FEE\u4EE5\u4E0B\u4F53\u9A8C\u5305\u7684\u89D2\u8272\u6587\u6848\u3002\u4E8B\u5B9E\u53EA\u80FD\u6765\u81EA\u8F93\u5165\uFF1A
${JSON.stringify(storyContext)}` }
          ],
          response_format: { type: "json_schema", json_schema: { name: "dianjing_role_copy", strict: true, schema: copySchema } }
        }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`\u89D2\u8272\u6587\u6848\u7CBE\u4FEE\u8FD4\u56DE ${response.status}`);
      const payload = await response.json();
      if (payload.error) throw new Error(payload.error.message || "\u89D2\u8272\u6587\u6848\u7CBE\u4FEE\u5931\u8D25");
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("\u89D2\u8272\u6587\u6848\u7CBE\u4FEE\u6CA1\u6709\u8FD4\u56DE\u7ED3\u679C");
      const parsed = JSON.parse(content);
      const polished = Array.isArray(parsed.roles) ? parsed.roles : [];
      const returnedIds = new Set(polished.map((role) => role.id));
      if (polished.length !== roleIds.length || returnedIds.size !== roleIds.length || roleIds.some((id) => !returnedIds.has(id))) throw new Error("\u89D2\u8272\u6587\u6848\u7CBE\u4FEE\u7ED3\u679C\u4E0D\u5B8C\u6574");
      await mkdir3(roleCopyCacheDirectory, { recursive: true });
      await writeFile3(cachePath, JSON.stringify(polished), "utf8");
      return polished;
    } finally {
      clearTimeout(timeout);
    }
  })();
  roleCopyJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    roleCopyJobs.delete(cacheKey);
  }
}
function assertStoryQuality(output) {
  assertPlayableStory(output);
}
function readSceneImageRequest(value) {
  if (!value || typeof value !== "object") throw new Error("\u7F3A\u5C11\u573A\u666F\u6570\u636E");
  const candidate = value;
  const stringField = (key, limit) => typeof candidate[key] === "string" ? candidate[key].trim().slice(0, limit) : "";
  const roles = Array.isArray(candidate.roles) ? candidate.roles.slice(0, 5).flatMap((role) => {
    if (!role || typeof role !== "object") return [];
    const item = role;
    const id = typeof item.id === "string" ? item.id.trim().slice(0, 48) : "";
    const name = typeof item.name === "string" ? item.name.trim().slice(0, 24) : "";
    const identity = typeof item.identity === "string" ? item.identity.trim().slice(0, 60) : "";
    const anchorType = item.anchorType === "artifact" ? "artifact" : "figure";
    const anchorLabel = typeof item.anchorLabel === "string" ? item.anchorLabel.trim().slice(0, 24) : name;
    const x = typeof item.x === "number" ? Math.min(85, Math.max(15, item.x)) : 50;
    const y = typeof item.y === "number" ? Math.min(85, Math.max(15, item.y)) : 55;
    return id && name ? [{ id, name, identity, anchorType, anchorLabel, x, y }] : [];
  }) : [];
  const story = {
    title: stringField("title", 80),
    era: stringField("era", 80),
    sceneTitle: stringField("sceneTitle", 120),
    sceneMoment: stringField("sceneMoment", 500),
    sceneRationale: stringField("sceneRationale", 800),
    imagePrompt: stringField("imagePrompt", 4e3),
    officialEvidence: stringField("officialEvidence", 4e3),
    roles
  };
  if (!story.title || !story.sceneMoment || !story.imagePrompt) throw new Error("\u573A\u666F\u6570\u636E\u4E0D\u5B8C\u6574");
  return story;
}
function readRoleHotspotRequest(value) {
  if (!value || typeof value !== "object") throw new Error("\u7F3A\u5C11\u4EBA\u7269\u5B9A\u4F4D\u6570\u636E");
  const candidate = value;
  const imageUrl = typeof candidate.imageUrl === "string" ? candidate.imageUrl.trim() : "";
  const match = imageUrl.match(/^\/generated\/([a-f0-9]{20})\.(png|jpg|webp)$/);
  if (!match) throw new Error("\u4E3B\u753B\u9762\u5730\u5740\u65E0\u6548");
  const roles = Array.isArray(candidate.roles) ? candidate.roles.slice(0, 5).flatMap((role) => {
    if (!role || typeof role !== "object") return [];
    const item = role;
    const id = typeof item.id === "string" ? item.id.trim().slice(0, 48) : "";
    const name = typeof item.name === "string" ? item.name.trim().slice(0, 24) : "";
    const identity = typeof item.identity === "string" ? item.identity.trim().slice(0, 60) : "";
    const anchorType = item.anchorType === "artifact" ? "artifact" : "figure";
    const anchorLabel = typeof item.anchorLabel === "string" ? item.anchorLabel.trim().slice(0, 24) : name;
    const x = typeof item.x === "number" ? Math.min(95, Math.max(5, item.x)) : 50;
    const y = typeof item.y === "number" ? Math.min(95, Math.max(5, item.y)) : 55;
    return id && name ? [{ id, name, identity, anchorType, anchorLabel, x, y }] : [];
  }) : [];
  if (!roles.length || new Set(roles.map((role) => role.id)).size !== roles.length) throw new Error("\u4EBA\u7269\u5B9A\u4F4D\u6570\u636E\u4E0D\u5B8C\u6574");
  return { imageKey: match[1], imageExtension: match[2], roles };
}
function horizontalPosition(x) {
  if (x < 34) return "\u753B\u9762\u5DE6\u4FA7";
  if (x > 66) return "\u753B\u9762\u53F3\u4FA7";
  return "\u753B\u9762\u4E2D\u592E";
}
function verticalPosition(y) {
  if (y < 40) return "\u504F\u540E\u666F";
  if (y > 66) return "\u504F\u524D\u666F";
  return "\u4E2D\u666F";
}
function buildImagePrompt(story) {
  const roleLayout = story.roles.length ? story.roles.map((role) => role.anchorType === "artifact" ? `${role.name}\u4E0D\u5728\u73B0\u573A\uFF0C\u7531${role.anchorLabel}\u627F\u8F7D\u5176\u58F0\u97F3\uFF1B${role.anchorLabel}\u4F4D\u4E8E${horizontalPosition(role.x)}\u3001${verticalPosition(role.y)}\uFF0C\u4E0D\u5F97\u628A\u672C\u4EBA\u8089\u8EAB\u753B\u5165\u73B0\u573A` : `${role.name}\uFF08${role.identity}\uFF09\uFF1A${horizontalPosition(role.x)}\u3001${verticalPosition(role.y)}`).join("\uFF1B") : "\u8BA9\u6838\u5FC3\u4EBA\u7269\u5728\u753B\u9762\u4E2D\u5206\u6563\u7AD9\u4F4D\uFF0C\u5F7C\u6B64\u5173\u7CFB\u53EF\u8BFB";
  return [
    `\u4E3A\u4E2D\u56FD\u5386\u53F2\u5178\u6545\u300A${story.title}\u300B\u7ED8\u5236\u552F\u4E00\u4E00\u5F20\u53EF\u53CD\u590D\u89C2\u5BDF\u7684\u4E3B\u573A\u666F\u3002`,
    `\u65F6\u4EE3\uFF1A${story.era || "\u4F9D\u636E\u5178\u6545\u5224\u65AD"}\u3002\u573A\u666F\uFF1A${story.sceneTitle}\u3002`,
    `\u51DD\u56FA\u7684\u77AC\u95F4\uFF1A${story.sceneMoment}`,
    `\u753B\u9762\u8981\u542B\u84C4\u8868\u8FBE\u7684\u4E3B\u65E8\u4E0E\u51B2\u7A81\uFF1A${story.sceneRationale || "\u8BA9\u4EBA\u7269\u9009\u62E9\u4E0E\u5176\u540E\u679C\u540C\u65F6\u53EF\u89C1"}`,
    `\u5177\u4F53\u7ED8\u5236\u8BF4\u660E\uFF1A${story.imagePrompt}`,
    story.officialEvidence ? `\u5B98\u65B9\u6570\u636E\u7EA6\u675F\uFF08\u53EA\u6821\u51C6\u5178\u7C4D\u8EAB\u4EFD\u3001\u65F6\u4EE3\u3001\u7248\u672C\u548C\u8D23\u4EFB\u8005\uFF0C\u4E0D\u628A\u76EE\u5F55\u4FE1\u606F\u753B\u6210\u865A\u6784\u60C5\u8282\uFF09\uFF1A
${story.officialEvidence}` : "",
    `\u4EBA\u7269\u5E03\u5C40\uFF1A${roleLayout}\u3002\u4EBA\u7269\u4E4B\u95F4\u4FDD\u7559\u8DB3\u591F\u7A7A\u95F4\uFF0C\u4E0D\u8981\u6324\u6210\u5408\u7167\u3002`,
    "\u6A2A\u5411 16:9 \u5E7F\u89D2\u53D9\u4E8B\u6784\u56FE\uFF0C\u7A7A\u95F4\u5F00\u9614\uFF0C\u6709\u6E05\u695A\u7684\u524D\u666F\u3001\u4E2D\u666F\u3001\u8FDC\u666F\uFF1B\u89D2\u8272\u5168\u8EAB\u6216\u5927\u534A\u8EAB\u53EF\u8FA8\u8BA4\uFF0C\u9762\u90E8\u548C\u52A8\u4F5C\u6E05\u6670\uFF0C\u9002\u5408\u5728\u7F51\u9875\u4E0A\u53E0\u52A0\u4EBA\u7269\u70B9\u51FB\u70ED\u70B9\u3002",
    "\u628A\u4E3B\u65E8\u85CF\u8FDB\u7A7A\u95F4\u5BF9\u7167\u3001\u4EBA\u7269\u89C6\u7EBF\u3001\u8EAB\u4F53\u91CD\u5FC3\u3001\u88AB\u5F03\u7F6E\u6216\u4ECD\u5728\u4F7F\u7528\u7684\u5668\u7269\u548C\u73AF\u5883\u72B6\u6001\u4E2D\u3002\u7B2C\u4E00\u773C\u5FC5\u987B\u662F\u4E00\u5E45\u53EF\u4FE1\u7684\u5386\u53F2\u73B0\u573A\uFF0C\u7B2C\u4E8C\u773C\u624D\u9010\u6E10\u8BFB\u51FA\u8BBD\u523A\u3001\u60B2\u5267\u6216\u8BEF\u5224\uFF1B\u4E0D\u8981\u7528\u5938\u5F20\u9B3C\u8138\u3001\u6307\u6307\u70B9\u70B9\u3001\u6F2B\u753B\u7B26\u53F7\u6216\u6587\u5B57\u628A\u5BD3\u610F\u8BF4\u7834\u3002",
    "\u4E25\u683C\u9010\u5B57\u9075\u5B88\u5177\u4F53\u7ED8\u5236\u8BF4\u660E\u4E2D\u7684\u4EBA\u7269\u59FF\u6001\u548C\u652F\u6491\u5173\u7CFB\uFF0C\u4E0D\u5F97\u628A\u5750\u9760\u3001\u762B\u5750\u3001\u501A\u5899\u66FF\u6362\u6210\u8E72\u59FF\u3001\u534A\u8E72\u3001\u5750\u5728\u5173\u952E\u5668\u7269\u4E0A\u3001\u51C6\u5907\u8D77\u8EAB\u6216\u52B3\u52A8\u6446\u62CD\u3002",
    "\u5173\u952E\u5EFA\u7B51\u4E0E\u5668\u7269\u5FC5\u987B\u4EA4\u4EE3\u6765\u5386\u548C\u8FDE\u63A5\u5173\u7CFB\uFF1A\u81EA\u5BB6\u5899\u89D2\u8981\u770B\u5F97\u51FA\u4E0E\u519C\u820D\u6216\u9662\u843D\u76F8\u8FDE\uFF0C\u5BAB\u95E8\u8981\u5C5E\u4E8E\u5BAB\u5899\uFF0C\u8239\u8237\u8981\u5C5E\u4E8E\u5B8C\u6574\u8239\u4F53\uFF1B\u4E0D\u5F97\u7528\u5B64\u7ACB\u6B8B\u5899\u6216\u65E0\u6765\u5386\u9053\u5177\u6577\u884D\u3002",
    "\u753B\u6CD5\u501F\u9274\u897F\u65B9\u53E4\u5178\u5BD3\u610F\u753B\u4E00\u56FE\u591A\u4E49\u7684\u53D9\u4E8B\u5BC6\u5EA6\uFF0C\u4F46\u89C6\u89C9\u8BED\u8A00\u66F4\u4E2D\u5F0F\uFF1A\u7EE2\u672C\u8BBE\u8272\uFF0C\u517C\u5DE5\u5E26\u5199\uFF0C\u4F4E\u9971\u548C\u77FF\u7269\u8272\uFF0C\u7EC6\u5BC6\u7EBF\u63CF\uFF0C\u542B\u84C4\u7559\u767D\uFF0C\u81EA\u7136\u7A7A\u6C14\u611F\uFF1B\u670D\u9970\u3001\u5668\u7269\u3001\u5EFA\u7B51\u4E25\u683C\u4F9D\u636E\u4E2D\u56FD\u5386\u53F2\u65F6\u4EE3\u3002\u4E0D\u8981\u505A\u6444\u5F71\u7167\u7247\u3001\u5F71\u89C6\u6982\u5FF5\u6D77\u62A5\u6216\u897F\u5F0F\u6CB9\u753B\u4EBA\u7269\u3002",
    "\u53EA\u753B\u8FD9\u4E00\u79D2\uFF0C\u4E0D\u753B\u4E4B\u540E\u624D\u53D1\u751F\u7684\u7ED3\u679C\u3002\u753B\u9762\u4E2D\u4E0D\u8981\u51FA\u73B0\u6587\u5B57\u3001\u9898\u5B57\u3001\u5370\u7AE0\u3001\u6C34\u5370\u3001\u8FB9\u6846\u3001\u73B0\u4EE3\u7269\u4EF6\u6216\u52A8\u6F2B\u9020\u578B\u3002"
  ].join("\n");
}
async function generateSceneImage(story) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2";
  const quality = process.env.DIANJING_IMAGE_QUALITY?.trim() || "low";
  const size = process.env.DIANJING_IMAGE_SIZE?.trim() || "1536x864";
  const prompt = buildImagePrompt(story);
  const cacheKey = createHash2("sha256").update(JSON.stringify({ model, quality, size, prompt })).digest("hex").slice(0, 20);
  for (const extension of ["png", "jpg", "webp"]) {
    const filename = `${cacheKey}.${extension}`;
    try {
      await access2(join4(generatedImageDirectory, filename));
      return { imageUrl: publicPath(`/generated/${filename}`), cached: true, model };
    } catch {
    }
  }
  const existingJob = imageJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const job = (async () => {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15e4);
      try {
        const response = await fetchAIResponse(`${baseUrl}/images/generations`, {
          method: "POST",
          headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
          body: JSON.stringify({
            model,
            prompt,
            n: 1,
            size,
            quality,
            background: "opaque",
            output_format: "png",
            moderation: "auto"
          }),
          signal: controller.signal
        });
        if (!response.ok) throw new Error(`\u56FE\u7247\u670D\u52A1\u8FD4\u56DE ${response.status}`);
        const payload = await response.json();
        if (payload.error) throw new Error(payload.error.message || "\u56FE\u7247\u751F\u6210\u5931\u8D25");
        const encoded = payload.data?.[0]?.b64_json;
        if (!encoded) throw new Error("\u56FE\u7247\u670D\u52A1\u6CA1\u6709\u8FD4\u56DE\u56FE\u50CF");
        const bytes = Buffer.from(encoded, "base64");
        await sharp5(bytes).stats().catch(() => {
          throw new Error("\u8FD4\u56DE\u7684\u56FE\u50CF\u65E0\u6CD5\u89E3\u7801");
        });
        const extension = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? "png" : bytes[0] === 255 && bytes[1] === 216 ? "jpg" : bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP" ? "webp" : "png";
        const filename = `${cacheKey}.${extension}`;
        const outputPath = join4(generatedImageDirectory, filename);
        await mkdir3(generatedImageDirectory, { recursive: true });
        await writeFile3(outputPath, bytes);
        return { imageUrl: publicPath(`/generated/${filename}`), cached: false, model };
      } catch (error) {
        lastError = error;
        if (!isTransientAITransportFailure(error) || attempt === 2) throw error;
        await new Promise((resolve) => setTimeout(resolve, 1e3 * (attempt + 1)));
      } finally {
        clearTimeout(timeout);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("\u56FE\u7247\u751F\u6210\u672A\u5B8C\u6210\uFF0C\u8BF7\u91CD\u8BD5");
  })();
  imageJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    imageJobs.delete(cacheKey);
  }
}
function readShadowStory(value) {
  if (!value || typeof value !== "object") throw new Error("\u7F3A\u5C11\u76AE\u5F71\u5267\u60C5\u6570\u636E");
  const item = value;
  const text2 = (key, limit = 2e3) => typeof item[key] === "string" ? item[key].trim().slice(0, limit) : "";
  const list = (key) => Array.isArray(item[key]) ? item[key].filter((line) => typeof line === "string") : [];
  const roles = Array.isArray(item.roles) ? item.roles.slice(0, 8).flatMap((role) => {
    if (!role || typeof role !== "object") return [];
    const source = role;
    const roleText = (key, limit = 300) => typeof source[key] === "string" ? source[key].trim().slice(0, limit) : "";
    const id = roleText("id", 48), name = roleText("name", 24);
    return id && name ? [{ id, name, identity: roleText("identity", 80), intent: roleText("intent"), sourceAction: roleText("sourceAction"), sourceActionPlain: roleText("sourceActionPlain"), choiceResult: roleText("choiceResult") }] : [];
  }) : [];
  const sourceResolution = item.sourceResolution && typeof item.sourceResolution === "object" ? item.sourceResolution : void 0;
  const resolvedCanonicalText = typeof sourceResolution?.canonicalText === "string" ? normalizeCanonicalText(sourceResolution.canonicalText).slice(0, 12e3) : "";
  const sourceExcerpt = normalizeCanonicalText(text2("sourceExcerpt", 12e3));
  const output = { query: text2("query", 120), title: text2("title", 80), era: text2("era", 80), source: text2("source", 160), sourceExcerpt, canonicalText: resolvedCanonicalText || sourceExcerpt, emotionalCore: text2("emotionalCore", 300), premise: text2("premise", 500), prologue: list("prologue"), sceneTitle: text2("sceneTitle", 120), sceneMoment: text2("sceneMoment", 500), sceneRationale: text2("sceneRationale", 800), epilogue: list("epilogue"), imagePrompt: text2("imagePrompt", 4e3), officialEvidence: text2("officialEvidence", 4e3), roles };
  if (!output.title || !output.source || output.canonicalText.length < 4 || !output.prologue.length || !output.roles.length) throw new Error("\u4E09\u5408\u4E00\u6545\u4E8B\u5305\u7F3A\u5C11\u53EF\u6838\u5BF9\u7684\u5B8C\u6574\u76F8\u5173\u539F\u6587\u6216\u5B8C\u6574\u5267\u60C5\uFF0C\u5C1A\u4E0D\u80FD\u7F16\u6392\u76AE\u5F71\u620F");
  return output;
}
function stableShadowGenerationIdentity(story) {
  const { officialEvidence: _volatileOfficialEvidence, ...stableStory } = story;
  return stableStory;
}
function workflowOfficialEvidence(reference) {
  if (!reference?.connected || !Array.isArray(reference.records) || !reference.records.length) return "";
  const records = reference.records.slice(0, 8).flatMap((value) => {
    if (!value || typeof value !== "object") return [];
    const record = value;
    return [`${String(record.dataset || "\u4E0A\u6D77\u56FE\u4E66\u9986\u53E4\u7C4D\u77E5\u8BC6\u5E93")}\uFF5C${String(record.title || "\u672A\u9898\u540D\u8BB0\u5F55")}${record.description ? `\uFF5C${String(record.description)}` : ""}${record.url ? `\uFF5C${String(record.url)}` : ""}`];
  });
  return [
    `\u6570\u636E\u63D0\u4F9B\u65B9\uFF1A${String(reference.provider || "\u4E0A\u6D77\u56FE\u4E66\u9986\u5F00\u653E\u6570\u636E")}`,
    `\u68C0\u7D22\u8BCD\uFF1A${String(reference.query || "")}`,
    ...records,
    String(reference.sourceBoundary || "")
  ].filter(Boolean).join("\n").slice(0, 4e3);
}
async function resolveCompleteShadowWorkflowSource(text2) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 21e4);
    try {
      const response = await fetch(`${book2worldUpstream}/api/resolve`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: text2 }),
        signal: controller.signal
      });
      const payload = await response.json();
      if (!response.ok || !payload.resolution || typeof payload.resolution !== "object") throw new Error(String(payload.error || `\u539F\u5178\u68C0\u7D22\u8FD4\u56DE ${response.status}`));
      const resolution = payload.resolution;
      const canonicalText = typeof resolution.canonicalText === "string" ? normalizeCanonicalText(resolution.canonicalText) : "";
      if (canonicalText.length < 4) throw new Error("\u539F\u5178\u68C0\u7D22\u6CA1\u6709\u8FD4\u56DE\u5B8C\u6574\u76F8\u5173\u539F\u6587");
      return { ...resolution, canonicalText: canonicalText.slice(0, 12e3) };
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("\u539F\u5178\u68C0\u7D22\u6CA1\u6709\u5B8C\u6210");
}
async function runCompleteShadowWorkflow(input, job) {
  const namespace = completeShadowWorkflowNamespace;
  const query = input.text;
  const setProgress = (progress) => updatePersistentDeliveryProgress(namespace, job, {
    schemaVersion: "1.0.0",
    ...progress,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  await setProgress({ stage: "resolving-source", message: "\u6B63\u5728\u4ECE\u7EBF\u7D22\u6838\u5B9A\u5178\u6545\u3001\u51FA\u5904\u4E0E\u5B8C\u6574\u76F8\u5173\u539F\u6587" });
  const seededSource = input.sourceResolution;
  const seededCanonicalText = typeof seededSource?.canonicalText === "string" ? normalizeCanonicalText(seededSource.canonicalText).slice(0, 12e3) : "";
  const sourceResolution = seededSource && seededCanonicalText.length >= 4 ? { ...seededSource, canonicalText: seededCanonicalText } : await resolveCompleteShadowWorkflowSource(query);
  const title = String(sourceResolution.title || query).trim().slice(0, 120);
  const source = String(sourceResolution.work || sourceResolution.source || "").trim().slice(0, 160);
  const canonicalText = normalizeCanonicalText(String(sourceResolution.canonicalText || "")).slice(0, 12e3);
  await setProgress({ stage: "checking-library", message: "\u6B63\u5728\u7528\u4E0A\u6D77\u56FE\u4E66\u9986\u53E4\u7C4D\u5F00\u653E\u6570\u636E\u6838\u5BF9\u4F5C\u54C1\u4E0E\u7248\u672C", sourceTitle: title });
  const seededReference = input.officialReference;
  const officialReference = seededReference ? seededReference : input.sourceOnly ? { connected: false, records: [] } : await queryShlReference({ query, title, source, people: [] });
  const evidence = workflowOfficialEvidence(officialReference);
  const canonicalInput = `\u539F\u5178\uFF1A${title}
\u51FA\u5904\uFF1A${source}
\u5B8C\u6574\u76F8\u5173\u539F\u6587\uFF1A${canonicalText}${evidence ? `

\u4E0A\u6D77\u56FE\u4E66\u9986\u5F00\u653E\u6570\u636E\u6838\u9A8C\uFF1A
${evidence}` : ""}`;
  await setProgress({ stage: "organizing-story", message: "\u6B63\u5728\u6574\u7406\u524D\u60C5\u3001\u6B63\u620F\u4E0E\u5C3E\u58F0\u7684\u5B8C\u6574\u6545\u4E8B\u5305", sourceTitle: title });
  const sourceStory = input.sourceOnly ? shadowStoryFromSource(query, sourceResolution, evidence) : void 0;
  const organizedOutput = input.story || sourceStory || (await organizeStory(canonicalInput)).output;
  const story = {
    schemaVersion: "1.0.0",
    ...organizedOutput,
    query,
    title,
    source,
    sourceExcerpt: canonicalText,
    sourceResolution,
    officialReference,
    generatedBy: organizedOutput.generatedBy === "curated" ? "curated" : "AI"
  };
  const shadowStory = sourceStory || readShadowStory({ ...story, officialEvidence: evidence });
  await setProgress({ stage: "generating-shadow", message: "\u6B63\u5728\u6309\u300A\u5B88\u682A\u5F85\u5154\u300B\u6BCD\u7248\u751F\u6210\u9AA8\u67B6\u3001\u76AE\u6599\u3001\u7A7A\u821E\u53F0\u3001\u9053\u5177\u4E0E\u9010\u5E55\u52A8\u4F5C", sourceTitle: title });
  let latestShadowProgress;
  const shadow = await generateShadowPlay(shadowStory, (shadowProgress) => {
    latestShadowProgress = shadowProgress;
    void setProgress({ stage: "generating-shadow", message: shadowProgress.message, sourceTitle: title, shadow: shadowProgress });
  });
  await setProgress({
    stage: "complete",
    message: "\u5B8C\u6574\u76AE\u5F71\u5DE5\u4F5C\u6D41\u5DF2\u751F\u6210\u5E76\u88C5\u914D",
    sourceTitle: title,
    shadow: latestShadowProgress ? {
      ...latestShadowProgress,
      stage: "complete",
      message: "\u5B8C\u6574\u76AE\u5F71\u5DE5\u4F5C\u6D41\u5DF2\u751F\u6210\u5E76\u88C5\u914D",
      experienceUrl: shadow.experienceUrl,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    } : {
      schemaVersion: "1.0.0",
      stage: "complete",
      message: "\u5B8C\u6574\u76AE\u5F71\u5DE5\u4F5C\u6D41\u5DF2\u751F\u6210\u5E76\u88C5\u914D",
      roles: { completed: shadow.roles.length, total: shadow.roles.length },
      backgrounds: { completed: shadow.scenes.length, total: shadow.scenes.length },
      props: { completed: 0, total: 0 },
      motion: { completed: shadow.scenes.length, total: shadow.scenes.length },
      arrivals: [],
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      experienceUrl: shadow.experienceUrl
    }
  });
  return { schemaVersion: "1.0.0", query, sourceResolution, officialReference, story, shadow };
}
function shadowAction(value) {
  if (/剑|刺|斩|杀|击|打|斧|刀/.test(value)) return "strike";
  if (/举|抬|托|指|示/.test(value)) return "raise";
  if (/写|书|奏|词|笔/.test(value)) return "write";
  if (/琴|弹|鼓|乐/.test(value)) return "play";
  if (/走|逃|奔|追|渡|赴|入|出/.test(value)) return "walk";
  if (/拜|谢|跪|辞/.test(value)) return "bow";
  if (/惊|退|惧|怕|避/.test(value)) return "recoil";
  if (/默|不应|静|停/.test(value)) return "still";
  return "gesture";
}
function shadowIdDistance(left, right) {
  const a = left.toLowerCase().replace(/[_\s]+/g, "-");
  const b = right.toLowerCase().replace(/[_\s]+/g, "-");
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const prior = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = prior;
    }
  }
  return row[b.length];
}
function canonicalShadowId(value, candidates) {
  if (candidates.includes(value)) return value;
  const normalized = value.toLowerCase().replace(/[_\s]+/g, "-");
  const exact = candidates.find((candidate) => candidate.toLowerCase().replace(/[_\s]+/g, "-") === normalized);
  if (exact) return exact;
  const ranked = candidates.map((candidate) => ({ candidate, distance: shadowIdDistance(value, candidate) })).sort((a, b) => a.distance - b.distance);
  return ranked[0] && ranked[0].distance <= Math.max(2, Math.floor(normalized.length * 0.2)) ? ranked[0].candidate : value;
}
function canonicalShadowSpeaker(value, roles) {
  if (/^(narrator|旁白|叙述|说书人)$/.test(value.trim())) return "narrator";
  const byName = roles.find((role) => role.name === value.trim());
  return byName?.id || canonicalShadowId(value, roles.map((role) => role.id));
}
function completeShadowPlain(value) {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return /[，、：；,;:]$/u.test(trimmed) ? `${trimmed.replace(/[，、：；,;:]+$/u, "")}\u3002` : trimmed;
}
function shadowTechnique(text2, phraseIndex, phraseCount) {
  if (phraseIndex === phraseCount - 1) return "freeze";
  if (/三举|玉玦|示意.*三|举.*三/.test(text2)) return "three-raises";
  if (/碎斗|摔碎|撞破|诛杀/.test(text2)) return "strike";
  if (/舞剑|拔剑|挥剑|剑舞/.test(text2)) return "sword-dance";
  if (/闯|撞|奔|冲|扑|追|夜驰|疾驰/.test(text2)) return "rush";
  if (/饮|敬酒|酒|卮/.test(text2)) return "drink";
  if (/拜|跪|谢罪|请罪|作揖/.test(text2)) return "bow";
  if (/逃|脱身|离|退|归|辞|走/.test(text2)) return "exit";
  if (/击|打|斩|刺|劈|碎|诛|杀|震怒/.test(text2)) return "strike";
  if (/惊|怒|惧|挡|护|沉默|不应/.test(text2)) return "recoil";
  if (phraseIndex === 0) return "enter";
  return "gesture";
}
function shadowPercussion(text2, technique, index) {
  if (technique === "freeze") return "silence";
  if (technique === "sword-dance" || technique === "rush" || technique === "strike") return index % 2 ? "gong" : "drum";
  if (technique === "three-raises") return index % 2 ? "gong" : "clapper";
  if (technique === "drink" || technique === "bow") return index % 2 ? "strings" : "clapper";
  if (/怒|惊|危|杀|军/.test(text2)) return index % 2 ? "small-gong" : "drum";
  return index % 2 ? "strings" : "clapper";
}
function shadowActionId(text2, phraseIndex, phraseCount, castCount, allowFallback = true) {
  if (phraseIndex === phraseCount - 1) return castCount > 1 ? "freeze-opposed" : "freeze-front";
  const rules = [
    [/蓄势|稳身|收剑|候场/, "ready-low"],
    [/第三次.*举/, "command"],
    [/三举|示意.*三|举.*三/, "raise-object-three"],
    [/舞剑|剑舞|回环.*剑|拔剑.*(起舞|舞动)|剑路/, "sword-dance"],
    [/拔剑|出鞘/, "draw-sword"],
    [/直刺|刺向|挺剑|突刺/, "sword-thrust"],
    [/挥剑|横斩|劈砍|斩下/, "sword-slash"],
    [/挡剑|格挡|架住|护住/, "blade-parry"],
    [/提盾.*冲向|冲向.*帐门/, "enter-rush"],
    [/撞帐|撞阵|持盾.*撞|举盾.*冲|侧盾.*撞/, "shield-ram"],
    [/闯|急奔|冲来|夜驰|疾驰/, "enter-rush"],
    [/追赶|追击|紧追/, "chase"],
    [/逃|脱身|急退|奔出|离席/, "exit-fast"],
    [/下场|离去|退去|告辞/, "exit-calm"],
    [/潜入|偷进|潜行|悄悄|密入/, "enter-sneak"],
    [/上场|入场|入帐|进殿|走来|登场/, "enter-calm"],
    [/逼近|走近|趋前|靠近/, "approach"],
    [/后退|退让|退闪|避开/, "retreat"],
    [/拜谢|谢罪|请罪|深拜/, "bow-deep"],
    [/叩首|磕头|伏地/, "kowtow"],
    [/作揖|行礼|抱拳|见礼/, "salute-fist"],
    [/饮酒|喝酒|举杯.*饮|卮酒/, "drink-cup"],
    [/敬酒|相敬|祝酒/, "toast"],
    [/斟酒|倒酒|提壶/, "pour-wine"],
    [/呈上|献出|递交|奉上/, "present-object"],
    [/接过|收下|接住/, "receive-object"],
    [/读信|读书|诵读|展读/, "read-scroll"],
    [/写信|书写|挥毫|作书/, "write-brush"],
    [/密报|耳语|低声|悄声/, "whisper"],
    [/密谋|商议|策划|献计/, "plot-close"],
    [/发令|下令|命令|号令/, "command"],
    [/拒绝|不许|拦住|不应/, "refuse"],
    [/斥责|痛骂|指斥|责问/, "point-accuse"],
    [/指向|指出|指给/, "point-person"],
    [/恳求|请求|求情|陈情/, "plead"],
    [/解释|辩白|诉说|自陈/, "open-arms"],
    [/大怒|震怒|怒起|暴怒/, "anger-rise"],
    [/拍案|顿拳|震案/, "fist-slam"],
    [/大惊|震惊|愕然|吃惊/, "surprise-start"],
    [/害怕|恐惧|惊退|畏惧/, "fear-recoil"],
    [/悲痛|哀伤|痛哭|悲恸/, "grief-bend"],
    [/大笑|狂笑|哄笑/, "laugh-open"],
    [/犹豫|迟疑|踌躇/, "hesitate-step"],
    [/沉思|思考|谋划|抚须/, "think-stroke"],
    [/决意|坚定|挺身/, "resolve-rise"],
    [/直立|挺立|昂然立定/, "ready-high"],
    [/按剑|握剑|剑柄/, "stance-guard"],
    [/不应|不动|默然|沉默|按兵不发|无动于衷/, "stance-closed"],
    [/击|打|拳|痛殴/, "punch-straight"],
    [/擒|抓住|制住|拿住/, "seize-arm"],
    [/摔|掀翻|扔倒/, "throw-down"],
    [/跌倒|倒下|摔倒/, "fall-down"],
    [/耕田|挥锄|锄地/, "farm-hoe"],
    [/劈柴|挥斧|砍木/, "chop-wood"],
    [/(第一次|第二次|第三次).*举|举.*(玉|玦|物)|举起|抬起|展示|示意/, "raise-object"],
    [/虎啸|咆哮|吼叫/, "animal-roar"],
    [/猛扑|扑向|扑击/, "animal-pounce"],
    [/触株|撞树桩/, "rabbit-hit-stump"],
    [/兔.*窜|兔.*逃|野兔.*奔/, "rabbit-bolt"],
    [/龙.*腾|腾空|升天/, "dragon-fly"]
  ];
  for (const [pattern, actionId] of rules) if (pattern.test(text2)) return actionId;
  if (!allowFallback) return "";
  const fallback = ["enter-calm", "look-scan", "approach", "open-arms", "point-person", "refuse", "resolve-rise", "retreat"];
  return fallback[Math.min(fallback.length - 1, phraseIndex)];
}
function shadowActionVariant(actionId, used) {
  const families = {
    "sword-dance": ["draw-sword", "sword-raise", "sword-slash", "sword-thrust", "blade-parry", "victory-pose"],
    "raise-object-three": ["raise-object", "glare", "point-person", "anger-rise", "stance-proud"],
    "raise-object": ["raise-object", "point-person", "command", "glare", "stance-proud"],
    "drink-cup": ["pour-wine", "toast", "drink-cup", "smile-nod", "bow-shallow"],
    "enter-rush": ["enter-rush", "stop-abrupt", "approach", "glare", "stance-guard"],
    "shield-ram": ["enter-rush", "shield-ram", "stop-abrupt", "glare", "stance-guard"],
    "enter-calm": ["enter-calm", "walk-forward", "approach", "salute-fist", "ready-high"],
    "punch-straight": ["ready-low", "punch-straight", "punch-double", "grapple", "victory-pose"],
    "animal-pounce": ["animal-prowl", "animal-run", "animal-leap", "animal-pounce", "animal-roar"],
    "present-object": ["approach", "present-object", "bow-shallow", "open-arms", "freeze-front"],
    "exit-fast": ["look-back", "retreat", "exit-fast", "group-recoil", "freeze-opposed"]
  };
  return (families[actionId] || []).find((candidate) => !used.has(candidate)) || actionId;
}
function shadowReactionAction(text2) {
  if (/击|打|斩|刺|撞|扑|摔|杀|冲/.test(text2)) return "stagger-hit";
  if (/怒|骂|责|令|拒/.test(text2)) return "fear-recoil";
  if (/惊|突然|真龙|虎|密报|告急/.test(text2)) return "surprise-start";
  if (/拜|求|谢|呈|献/.test(text2)) return "look-down";
  if (/密谋|耳语|低声/.test(text2)) return "listen";
  if (/焦躁|不耐|急切|踱步/.test(text2)) return "impatient-pace";
  return "doubt-tilt";
}
function shadowPhraseActors(scene, roles, speaker, text2, phraseIndex, actionId, lastActorRoleId, sceneLeadRoleId) {
  const castIds = scene.cast.map((entry) => entry.roleId).filter((roleId) => roles.some((role) => role.id === roleId));
  const mentions = roles.filter((role) => castIds.includes(role.id) && text2.includes(role.name)).map((role) => ({ roleId: role.id, at: text2.indexOf(role.name) })).sort((left, right) => left.at - right.at);
  const anchorRules = [
    [/sword|blade|draw/, /拔剑|舞剑|挥剑|刺|斩|剑/],
    [/shield|rush/, /提盾|举盾|撞|冲|闯/],
    [/raise|point|command/, /举|指|令|示意/],
    [/drink|toast|pour/, /饮|喝|敬|斟|杯|酒/],
    [/bow|salute|kowtow/, /拜|揖|叩|礼/],
    [/strike|punch|kick|grapple|seize|throw/, /击|打|拳|踢|擒|摔|抓/],
    [/enter|walk|approach|retreat|exit|chase/, /入|来|走|进|退|逃|追/],
    [/animal/, /扑|奔|跃|吼|窜|撞/]
  ];
  const anchorPattern = anchorRules.find(([idPattern]) => idPattern.test(actionId))?.[1];
  const anchorAt = anchorPattern ? text2.search(anchorPattern) : -1;
  const beforeAnchor = anchorAt >= 0 ? mentions.filter((mention) => mention.at <= anchorAt).at(-1)?.roleId : "";
  const pronounLead = /^(他|她|它|其|又|再|随后|继而)/.test(text2.trim()) ? lastActorRoleId : "";
  const actorRoleId = beforeAnchor || pronounLead || (anchorAt >= 0 ? sceneLeadRoleId || lastActorRoleId : mentions[0]?.roleId) || sceneLeadRoleId || lastActorRoleId || (castIds.includes(speaker) ? speaker : castIds[phraseIndex % Math.max(1, castIds.length)]) || "";
  const responderRoleId = mentions.find((mention) => mention.roleId !== actorRoleId)?.roleId || castIds.find((roleId) => roleId !== actorRoleId) || "";
  return { actorRoleId, responderRoleId };
}
function upgradeShadowPerformance(input) {
  const roleIds = new Set(input.roles.map((role) => role.id));
  const scenes = input.scenes.map((scene) => {
    const speaker = canonicalShadowSpeaker(scene.speaker, input.roles);
    const existing = scene.performance;
    const modelPhrases = Array.isArray(existing?.phrases) ? existing.phrases : [];
    const isModelDirected = modelPhrases.length >= (scene.cast.length ? 1 : 0) && modelPhrases.every((phrase) => Boolean(phrase.actorRoleId && phrase.actionId));
    if (isModelDirected) {
      return {
        ...scene,
        speaker,
        plain: completeShadowPlain(scene.plain),
        duration: validSceneDuration(scene.duration),
        performance: {
          school: "\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u8868\u6F14\u8BED\u6C47\u53C2\u8003",
          vocal: roleIds.has(speaker) ? "\u89D2\u8272\u767D" : "\u5FF5\u767D",
          intent: String(existing?.intent || scene.plain),
          decisiveAction: String(existing?.decisiveAction || modelPhrases.find((phrase) => phrase.purpose === "decisive")?.action || scene.plain),
          stagePicture: String(existing?.stagePicture || modelPhrases.at(-1)?.action || "\u5173\u952E\u53E5\u77ED\u52A8\u540E\u6536\u4F4F"),
          phrases: modelPhrases.map((phrase) => ({
            ...phrase,
            actorRoleId: canonicalShadowId(phrase.actorRoleId, [...roleIds]),
            responderRoleId: phrase.responderRoleId ? canonicalShadowId(phrase.responderRoleId, [...roleIds]) : "",
            propId: phrase.propId || ""
          }))
        }
      };
    }
    const sceneText = `${scene.title} ${scene.plain} ${scene.beats.map((beat) => `${beat.name} ${beat.action}`).join(" ")}`;
    const major = /三举|舞剑|撞|闯|击|打|斩|刺|碎|杀|逃|追|虎|龙/.test(sceneText);
    const duration = Math.min(6500, Math.max(3600, 3700 + Math.min(4, scene.cast.length) * 180 + (major ? 950 : 280)));
    const sceneLeadRoleId = input.roles.filter((role) => scene.title.includes(role.name)).sort((left, right) => scene.title.indexOf(left.name) - scene.title.indexOf(right.name))[0]?.id || "";
    let lastActorRoleId = sceneLeadRoleId || (roleIds.has(speaker) ? speaker : "");
    const usedActions = /* @__PURE__ */ new Set();
    const phrases = scene.beats.map((beat, index) => {
      const technique = shadowTechnique(`${scene.title} ${scene.plain}`, index, scene.beats.length);
      const localText = `${beat.name} ${beat.action}`;
      const beatText = `${localText} ${scene.title} ${scene.plain}`;
      const actorText = `${beat.action} ${scene.title} ${scene.plain}`;
      let actionId = shadowActionId(localText, index, scene.beats.length, scene.cast.length, false) || shadowActionId(`${scene.title} ${scene.plain}`, index, scene.beats.length, scene.cast.length);
      if (usedActions.has(actionId) && index < scene.beats.length - 1) {
        actionId = shadowActionVariant(actionId, usedActions);
      }
      usedActions.add(actionId);
      const actors = shadowPhraseActors(scene, input.roles, speaker, actorText, index, actionId, lastActorRoleId, sceneLeadRoleId);
      if (actors.actorRoleId) lastActorRoleId = actors.actorRoleId;
      return {
        at: index === scene.beats.length - 1 ? 0.9 : Math.round(index / Math.max(1, scene.beats.length - 1) * 840) / 1e3,
        purpose: index === scene.beats.length - 1 ? "freeze" : index === 0 ? "prepare" : index === 1 ? "decisive" : "reaction",
        name: beat.name,
        action: beat.action,
        cue: shadowPercussion(sceneText, technique, index),
        technique,
        actionId,
        actorRoleId: actors.actorRoleId,
        reactionActionId: index === scene.beats.length - 1 ? "" : shadowReactionAction(localText),
        responderRoleId: index === scene.beats.length - 1 ? "" : actors.responderRoleId,
        propId: ""
      };
    });
    return {
      ...scene,
      duration,
      speaker,
      plain: completeShadowPlain(scene.plain),
      performance: {
        school: "\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u8868\u6F14\u8BED\u6C47\u53C2\u8003",
        vocal: roleIds.has(speaker) ? "\u89D2\u8272\u767D" : "\u5FF5\u767D",
        intent: scene.plain,
        decisiveAction: phrases.find((phrase) => phrase.purpose === "decisive")?.action || scene.plain,
        stagePicture: phrases.at(-1)?.action || "\u6536\u4F4F\u4EAE\u76F8",
        phrases
      }
    };
  });
  return {
    ...input,
    heritage: {
      school: "\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u8868\u6F14\u8BED\u6C47\u53C2\u8003",
      basis: ["\u900F\u5149\u5F71\u7A97", "\u4E09\u7B7E\u64CD\u7EB5\u4E0E\u591A\u5173\u8282\u5F71\u4EBA", "\u5FF5\u767D\u548C\u5668\u4E50\u540C\u573A", "\u53F0\u53E3\u51FA\u5165", "\u9523\u9F13\u70B9\u50AC\u52A8\u52A8\u4F5C", "\u4EAE\u76F8\u5B9A\u683C"],
      boundary: "\u6570\u5B57\u6392\u6F14\u53C2\u8003\u975E\u9057\u8868\u6F14\u8BED\u6C47\uFF0C\u4E0D\u5192\u5145\u4F20\u627F\u4EBA\u73B0\u573A\u6F14\u51FA\u6216\u771F\u5B9E\u7897\u7897\u8154\u5F55\u97F3\u3002"
    },
    scenes
  };
}
function normalizeDirectSceneMotion(scene, motion, roles = []) {
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const normalizeJointForRole = (roleId, joint) => {
    const role = roleById.get(roleId);
    if (!role) return joint;
    const animal = animalRigKinds.has(role.rig);
    if (!animal) {
      if (joint === "front") return "rf";
      if (joint === "rear") return "rl";
      if (joint === "tail") return "root";
      return joint;
    }
    if (["lu", "lf", "ru", "rf"].includes(joint)) return "front";
    if (["ll", "rl"].includes(joint)) return "rear";
    return joint;
  };
  const normalizeJointTransform = (joint, value) => {
    const transform = String(value || "rotate(0deg)");
    if (joint === "root") return transform.replace(/translateX\(\s*(-?[\d.]+)(%|px)\s*\)/g, (_, number2, unit) => `translateX(${Math.max(unit === "%" ? -36 : -260, Math.min(unit === "%" ? 36 : 260, Number(number2)))}${unit})`).replace(/translateY\(\s*(-?[\d.]+)(%|px)\s*\)/g, (_, number2, unit) => `translateY(${Math.max(unit === "%" ? -80 : -90, Math.min(unit === "%" ? 80 : 90, Number(number2)))}${unit})`).replace(/rotate\(\s*(-?[\d.]+)deg\s*\)/g, (_, number2) => `rotate(${Math.max(-28, Math.min(28, Number(number2)))}deg)`).replace(/scale\(\s*(-?[\d.]+)\s*\)/g, (_, number2) => `scale(${Math.max(0.82, Math.min(1.18, Number(number2)))})`);
    const explicitRotation = [...transform.matchAll(/rotate(?:Z)?\(\s*(-?[\d.]+)deg\s*\)/g)].at(-1);
    const translations = [...transform.matchAll(/translate[XY]\(\s*(-?[\d.]+)px\s*\)/g)].map((match) => Number(match[1]));
    const inferredRotation = translations.reduce((sum, distance) => sum + distance, 0) / 4;
    const rotation = Math.max(-88, Math.min(88, explicitRotation ? Number(explicitRotation[1]) : inferredRotation));
    return `rotate(${Number.isFinite(rotation) ? Number(rotation.toFixed(2)) : 0}deg)`;
  };
  const normalizeFrames = (frames, joint) => {
    const byOffset = /* @__PURE__ */ new Map();
    frames.forEach((frame) => {
      const offset = Math.max(0, Math.min(1, Number(frame.offset) || 0));
      const transform = joint === "prop" ? String(frame.transform || "rotate(0deg)") : normalizeJointTransform(joint, frame.transform);
      byOffset.set(offset, { offset, transform, opacity: Math.max(0, Math.min(1, Number(frame.opacity ?? 1))) });
    });
    const normalized = [...byOffset.values()].sort((left, right) => left.offset - right.offset);
    if (normalized.length && normalized[0].offset > 0) normalized.unshift({ ...normalized[0], offset: 0 });
    if (normalized.length && normalized.at(-1).offset < 1) normalized.push({ ...normalized.at(-1), offset: 1 });
    return normalized;
  };
  const phrases = (motion.performance?.phrases || []).map((phrase, index) => ({
    ...phrase,
    at: Math.max(0, Math.min(0.9, Number(phrase.at) || (index ? 0.52 : 0.08))),
    actionId: "direct-joint-track",
    reactionActionId: "",
    repeat: 1,
    duration: validSceneDuration(motion.duration, validSceneDuration(scene.duration))
  }));
  return {
    ...motion,
    duration: validSceneDuration(motion.duration, validSceneDuration(scene.duration)),
    performance: { ...motion.performance, phrases },
    stageEffects: (motion.stageEffects || []).filter((effect) => effect.kind !== "impact").slice(0, 3),
    tracks: (motion.tracks || []).map((track) => {
      const joint = normalizeJointForRole(track.roleId, track.joint);
      return { ...track, joint, frames: normalizeFrames(track.frames, joint) };
    }),
    propTracks: (motion.propTracks || []).map((track) => ({ ...track, frames: normalizeFrames(track.frames, "prop") }))
  };
}
function requiredSceneMotionProps(scene, props) {
  const scenePropIds = new Set(scene.props);
  const sceneText = `${scene.title} ${scene.plain} ${scene.source} ${scene.beats.map((beat) => beat.action).join(" ")}`;
  return props.filter((prop) => scenePropIds.has(prop.id) && (sceneText.includes(prop.name) || sceneText.includes(prop.id))).map((prop) => {
    const positions = [sceneText.indexOf(prop.name), sceneText.indexOf(prop.id)].filter((position) => position >= 0);
    return { prop, position: Math.min(...positions) };
  }).sort((left, right) => left.position - right.position).map(({ prop }) => prop);
}
function inspectDirectSceneMotion(scene, roles, props, motion) {
  const issues = [];
  const castIds = new Set(scene.cast.map((entry) => entry.roleId));
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const propById = new Map(props.map((prop) => [prop.id, prop]));
  const scenePropIds = new Set(scene.props);
  const trackKeys = /* @__PURE__ */ new Set();
  const actorTrackIds = /* @__PURE__ */ new Set();
  if (!Number.isFinite(motion.duration) || motion.duration <= 0) issues.push("\u672C\u5E55\u7F3A\u5C11\u6709\u6548\u64AD\u653E\u65F6\u957F");
  if (scene.cast.length > 0 && !motion.performance?.phrases?.length) issues.push("\u672C\u5E55\u4EBA\u7269\u7F3A\u5C11\u52A8\u4F5C\u5B89\u6392");
  motion.tracks.forEach((track) => {
    const key = `${track.roleId}:${track.joint}`;
    if (trackKeys.has(key)) issues.push(`\u91CD\u590D\u8F68\u8FF9 ${key}`);
    trackKeys.add(key);
    actorTrackIds.add(track.roleId);
    if (!castIds.has(track.roleId) || !roleById.has(track.roleId)) issues.push(`\u8F68\u8FF9\u6F14\u5458\u4E0D\u5728\u672C\u5E55\uFF1A${track.roleId}`);
    const role = roleById.get(track.roleId);
    if (role) {
      const animal = animalRigKinds.has(role.rig);
      if (animal && ["lu", "lf", "ru", "rf", "ll", "rl"].includes(track.joint)) issues.push(`${role.name} \u662F\u517D\u5F62\u9AA8\u67B6\uFF0C\u4E0D\u80FD\u4F7F\u7528\u4EBA\u5F62\u5173\u8282 ${track.joint}`);
      if (!animal && ["front", "rear", "tail"].includes(track.joint)) issues.push(`${role.name} \u662F\u4EBA\u5F62\u9AA8\u67B6\uFF0C\u4E0D\u80FD\u4F7F\u7528\u517D\u5F62\u5173\u8282 ${track.joint}`);
      if (!animal) {
        const topology = bodyTopology(role);
        if (topology.missingLeftArm && ["lu", "lf"].includes(track.joint)) issues.push(`${role.name} \u6CA1\u6709\u5DE6\u81C2\uFF0C\u4E0D\u80FD\u6267\u884C ${track.joint}`);
        if (topology.missingRightArm && ["ru", "rf"].includes(track.joint)) issues.push(`${role.name} \u6CA1\u6709\u53F3\u81C2\uFF0C\u4E0D\u80FD\u6267\u884C ${track.joint}`);
        if (topology.missingLeftLeg && track.joint === "ll") issues.push(`${role.name} \u6CA1\u6709\u5DE6\u817F\uFF0C\u4E0D\u80FD\u6267\u884C ll`);
        if (topology.missingRightLeg && track.joint === "rl") issues.push(`${role.name} \u6CA1\u6709\u53F3\u817F\uFF0C\u4E0D\u80FD\u6267\u884C rl`);
      }
    }
    if (track.frames.length < 2) issues.push(`${key} \u7F3A\u5C11\u8D77\u6B62\u5173\u952E\u5E27`);
    if (track.frames[0]?.offset !== 0 || track.frames.at(-1)?.offset !== 1) issues.push(`${key} \u5FC5\u987B\u4ECE 0 \u5199\u5230 1`);
    if (track.frames.some((frame, index) => index > 0 && frame.offset <= track.frames[index - 1].offset)) issues.push(`${key} \u7684\u65F6\u95F4\u70B9\u6CA1\u6709\u4E25\u683C\u9012\u589E`);
    track.frames.forEach((frame) => {
      if (track.joint !== "root" && !/^\s*rotate\(\s*-?[\d.]+deg\s*\)\s*$/.test(frame.transform)) issues.push(`${key} \u7684\u80A2\u4F53\u8F68\u8FF9\u53EA\u80FD\u65CB\u8F6C\uFF0C\u4E0D\u80FD\u72EC\u7ACB\u98DE\u51FA\u8EAB\u4F53`);
      const rotations = [...frame.transform.matchAll(/rotate\(\s*(-?[\d.]+)deg\s*\)/g)].map((match) => Math.abs(Number(match[1])));
      if (rotations.some((rotation) => rotation > (track.joint === "root" ? 28 : 88))) issues.push(`${key} \u7684\u65CB\u8F6C\u8D85\u8FC7\u76AE\u5F71\u53EF\u8BFB\u8303\u56F4`);
      const translations = [...frame.transform.matchAll(/translate[XY]\(\s*(-?[\d.]+)px\s*\)/g)].map((match) => Math.abs(Number(match[1])));
      if (track.joint === "root" && translations.some((translation) => translation > 260)) issues.push(`${key} \u7684\u6574\u4F53\u4F4D\u79FB\u8FC7\u5927\uFF0C\u5BB9\u6613\u5F62\u6210\u77AC\u79FB`);
    });
  });
  motion.performance?.phrases?.forEach((phrase) => {
    if (!castIds.has(phrase.actorRoleId)) issues.push(`\u52A8\u4F5C\u6F14\u5458\u4E0D\u5728\u672C\u5E55\uFF1A${phrase.actorRoleId}`);
    if (!actorTrackIds.has(phrase.actorRoleId)) issues.push(`${phrase.actorRoleId} \u6709\u52A8\u4F5C\u63CF\u8FF0\u5374\u6CA1\u6709\u5BF9\u5E94\u5173\u8282\u8F68\u8FF9`);
    if (phrase.propId) {
      const prop = propById.get(phrase.propId);
      if (!prop || !scenePropIds.has(phrase.propId)) issues.push(`\u52A8\u4F5C\u5F15\u7528\u4E86\u672A\u4E0A\u573A\u9053\u5177 ${phrase.propId}`);
      else if (prop.ownerRoleId !== "stage" && prop.ownerRoleId !== phrase.actorRoleId) issues.push(`${phrase.actorRoleId} \u4E0D\u80FD\u64CD\u7EB5\u5C5E\u4E8E ${prop.ownerRoleId} \u7684\u9053\u5177 ${phrase.propId}`);
      else if (prop.attachTo !== "stage" && !trackKeys.has(`${phrase.actorRoleId}:${prop.attachTo}`)) issues.push(`\u9053\u5177 ${phrase.propId} \u7ED1\u5B9A\u5728 ${prop.attachTo}\uFF0C\u4F46\u8BE5\u5173\u8282\u6CA1\u6709\u540C\u6B65\u8F68\u8FF9`);
    }
  });
  motion.propTracks.forEach((track) => {
    const prop = propById.get(track.propId);
    if (!scenePropIds.has(track.propId) || !prop) issues.push(`\u9053\u5177\u8F68\u8FF9\u5F15\u7528\u4E86\u672A\u4E0A\u573A\u9053\u5177 ${track.propId}`);
    else if (track.detachAt != null && (!Number.isFinite(track.detachAt) || track.detachAt < 0 || track.detachAt > 1)) issues.push(`\u9053\u5177 ${track.propId} \u7684\u79BB\u624B\u65F6\u523B\u975E\u6CD5`);
    if (track.frames.length < 2 || track.frames[0]?.offset !== 0 || track.frames.at(-1)?.offset !== 1) issues.push(`\u9053\u5177 ${track.propId} \u5FC5\u987B\u5199\u5B8C\u6574\u52A8\u4F5C\u9636\u6BB5`);
  });
  requiredSceneMotionProps(scene, props).forEach((prop) => {
    if (!motion.performance.phrases.some((phrase) => phrase.propId === prop.id)) issues.push(`\u5267\u60C5\u660E\u786E\u4F7F\u7528\u9053\u5177 ${prop.name}\uFF0C\u4E3B\u52A8\u4F5C\u5374\u6CA1\u6709\u7ED1\u5B9A ${prop.id}`);
    if (propReleaseNeeded(prop, motion.performance.phrases) && !motion.propTracks.some((track) => track.propId === prop.id && Number.isFinite(track.detachAt))) issues.push(`\u9053\u5177 ${prop.name} \u660E\u786E\u79BB\u624B\uFF0C\u4F46\u7F3A\u5C11\u79BB\u624B\u65F6\u523B\u4E0E\u72EC\u7ACB\u8F68\u8FF9`);
  });
  return { passed: issues.length === 0, issues };
}
function inspectDirectorBeatTiming(candidate) {
  const issues = [];
  candidate.scenes.forEach((scene, sceneIndex) => {
    if (!Array.isArray(scene.beats) || scene.beats.length === 0) {
      issues.push(`\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u6CA1\u6709\u53EF\u64AD\u653E\u7684\u8282\u62CD`);
      return;
    }
    if (scene.beats.some((beat) => !Number.isFinite(beat.at) || beat.at < 0 || beat.at > 1)) issues.push(`\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u5B58\u5728 0\u20141 \u4E4B\u5916\u7684\u8282\u62CD\u65F6\u95F4`);
    if (scene.beats.some((beat, index) => index > 0 && beat.at <= scene.beats[index - 1].at)) issues.push(`\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u8282\u62CD\u65F6\u95F4\u6CA1\u6709\u4E25\u683C\u9012\u589E`);
  });
  return issues;
}
function assertShadowBlueprintIntegrity(blueprint) {
  const roleIds = new Set(blueprint.roles.map((role) => role.id));
  const settingIds = new Set(blueprint.settings.map((setting) => setting.id));
  const propIds = new Set(blueprint.props.map((prop) => prop.id));
  if (roleIds.size !== blueprint.roles.length || settingIds.size !== blueprint.settings.length || propIds.size !== blueprint.props.length) throw new Error("\u76AE\u5F71\u84DD\u56FE\u5B58\u5728\u91CD\u590D\u4EBA\u7269\u3001\u573A\u666F\u6216\u9053\u5177");
  if (blueprint.props.some((prop) => prop.ownerRoleId !== "stage" && !roleIds.has(prop.ownerRoleId))) throw new Error("\u76AE\u5F71\u9053\u5177\u6CA1\u6709\u7ED1\u5B9A\u771F\u5B9E\u4EBA\u7269\u6216\u821E\u53F0");
  if (blueprint.scenes.some((scene) => !settingIds.has(scene.settingId) || scene.cast.some((entry) => !roleIds.has(entry.roleId)) || scene.tracks.some((track) => !roleIds.has(track.roleId)) || scene.props.some((id) => !propIds.has(id)) || scene.propTracks.some((track) => !propIds.has(track.propId)))) throw new Error("\u76AE\u5F71\u84DD\u56FE\u4EBA\u7269\u3001\u573A\u666F\u6216\u9053\u5177\u5F15\u7528\u4E0D\u5B8C\u6574");
  const beatIssues = inspectDirectorBeatTiming(blueprint);
  if (beatIssues.length) throw new Error(`\u76AE\u5F71\u5206\u955C\u8282\u62CD\u65F6\u95F4\u975E\u6CD5\uFF1A${beatIssues.join("\uFF1B")}`);
  if (blueprint.scenes.some((scene) => scene.stageEffects.length > 0 && scene.stageEffects.every((effect) => effect.end <= effect.start))) throw new Error("\u76AE\u5F71\u821E\u53F0\u7279\u6548\u6CA1\u6709\u6709\u6548\u65F6\u95F4\u6BB5");
  if (blueprint.scenes.some((scene) => scene.cast.length > 0 && (scene.performance.phrases.length < 1 || scene.tracks.length < 1) || scene.performance.phrases.some((phrase) => phrase.actionId !== "direct-joint-track"))) throw new Error("\u76AE\u5F71\u8868\u6F14\u8C31\u6CA1\u6709\u6EE1\u8DB3\u9010\u5E55\u76F4\u63A5\u5173\u8282\u8F68\u8FF9\u95E8\u7981");
}
function normalizeDirectorBeatTiming(candidate) {
  const corrections = [];
  const scenes = candidate.scenes.map((scene, sceneIndex) => {
    if (!Array.isArray(scene.beats) || scene.beats.length === 0) return scene;
    const invalid = scene.beats.some((beat, index) => !Number.isFinite(beat.at) || beat.at < 0 || beat.at > 1 || index > 0 && beat.at <= scene.beats[index - 1].at);
    if (!invalid) return scene;
    const denominator = Math.max(1, scene.beats.length - 1);
    const beats = scene.beats.map((beat, index) => ({
      ...beat,
      at: Number((0.08 + 0.82 * index / denominator).toFixed(3))
    }));
    corrections.push(`\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u5DF2\u5C06\u8282\u62CD\u81EA\u52A8\u6392\u4E3A ${beats.map((beat) => beat.at).join("\u3001")}`);
    return { ...scene, beats };
  });
  return { director: { ...candidate, scenes }, corrections };
}
async function compileShadowBlueprint(story, directorPath, reportPhase) {
  if (!story.canonicalText.trim() || story.canonicalText.trim().length < 4) throw new Error("\u4E09\u5408\u4E00\u6545\u4E8B\u5305\u5FC5\u987B\u5148\u63D0\u4F9B\u53EF\u6838\u5BF9\u7684\u5B8C\u6574\u76F8\u5173\u539F\u6587\uFF0C\u624D\u80FD\u8FDB\u5165\u76AE\u5F71\u5BFC\u6F14\u9636\u6BB5");
  const sourcePacket = {
    work: { query: story.query, title: story.title, era: story.era, source: story.source },
    canonicalText: story.canonicalText,
    selectedFocusExcerpt: story.sourceExcerpt,
    officialEvidence: story.officialEvidence,
    narrativeSpine: {
      prologue: story.prologue,
      mainFocus: { title: story.sceneTitle, moment: story.sceneMoment, rationale: story.sceneRationale },
      epilogue: story.epilogue
    },
    interpretationAid: {
      emotionalCore: story.emotionalCore,
      premise: story.premise,
      roles: story.roles
    }
  };
  if (directorPath) await writeFile3(`${directorPath}.source.json`, JSON.stringify(sourcePacket, null, 2), "utf8");
  const apiKey = await dianjingApiKey();
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = SHADOW_DIRECTOR_MODEL;
  const actionModel = SHADOW_DETAIL_MODEL;
  const requestJson = async (system, user, schema, name, timeoutMs = 18e4, reasoningEffort = "low", selectedModel = model, maxCompletionTokens = 12e3, transportAttempts = 2) => {
    timeoutMs = Math.min(timeoutMs, 9e4);
    transportAttempts = 1;
    const basicDraft = () => {
      let input = {};
      try {
        input = JSON.parse(user);
      } catch {
      }
      if (/raw_outline|microstory_outline/.test(name)) return continuityOutline(story);
      if (/director_art/.test(name)) return { artDirection: { visualThesis: "\u4F20\u7EDF\u96D5\u9542\u5F69\u8272\u76AE\u5F71", palette: "\u8D6D\u91D1\u3001\u6731\u7EA2\u4E0E\u9752\u7EFF", silhouetteContrast: "\u4EBA\u7269\u8EAB\u4EFD\u4E0E\u7269\u79CD\u6E05\u6670\u53EF\u8FA8", lightingArc: "\u6696\u8D6D\u91D1\u7EB8\u5E55", signatureWebEffects: [] } };
      if (/director_role_/.test(name)) {
        const known = story.roles.find((role) => role.name === input.name);
        return { role: continuityRole(String(input.id), String(input.name), known?.identity) };
      }
      if (/director_setting_/.test(name)) return { setting: continuitySetting(String(input.id), String(input.name)) };
      if (/director_prop_/.test(name)) return { prop: { id: input.id, name: input.name, prompt: String(input.name), ownerRoleId: "stage", attachTo: "stage", scale: 12 } };
      const sceneIndex = Number(name.match(/director_scene_(\d+)/)?.[1]) - 1;
      if (sceneIndex >= 0 && directorFoundation) return continuityDirectorAct(directorFoundation, sceneIndex);
      const motionIndex = Number(name.match(/joint_motion_(?:repair_)?(\d+)/)?.[1]) - 1;
      if (motionIndex >= 0 && director?.scenes[motionIndex]) return continuityMotion(director.scenes[motionIndex]);
      throw lastError instanceof Error ? lastError : new Error("\u76AE\u5F71\u7F16\u6392\u6CA1\u6709\u8FD4\u56DE\u53EF\u7528\u7ED3\u679C");
    };
    let lastError;
    if (!apiKey) return basicDraft();
    for (let transportAttempt = 0; transportAttempt < transportAttempts; transportAttempt += 1) {
      const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
          body: JSON.stringify({
            model: selectedModel,
            reasoning_effort: reasoningEffort,
            max_completion_tokens: maxCompletionTokens,
            messages: [{ role: "system", content: system }, { role: "user", content: user }],
            response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }
          }),
          signal: controller.signal
        });
        const responseText = await response.text();
        if (!response.ok) {
          const error = new Error(`\u76AE\u5F71\u7F16\u5267\u8FD4\u56DE ${response.status}`);
          if (transportAttempt + 1 < transportAttempts && response.status >= 500) {
            lastError = error;
            continue;
          }
          throw error;
        }
        const payload = JSON.parse(responseText);
        if (payload.error) throw new Error(payload.error.message || "\u76AE\u5F71\u7F16\u5267\u5931\u8D25");
        const content = payload.choices?.[0]?.message?.content;
        if (!content) throw new Error("\u76AE\u5F71\u7F16\u5267\u6CA1\u6709\u8FD4\u56DE\u7ED3\u6784\u5316\u7ED3\u679C");
        return JSON.parse(content);
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
        const transient = /皮影编剧返回 (?:408|409|425|429|500|502|503|504)|AbortError|aborted|timeout|超时|fetch failed|ECONNRESET|UND_ERR|socket|network/i.test(message);
        if (transportAttempt + 1 < transportAttempts && transient) continue;
        if (transient) break;
        break;
      } finally {
        clearTimeout(timeout);
      }
    }
    const lastMessage = lastError instanceof Error ? `${lastError.name} ${lastError.message}` : String(lastError);
    console.warn("[shadow-request-failed]", name, selectedModel, lastMessage.replace(/sk-[A-Za-z0-9_-]+/g, "[REDACTED]"));
    await reportPhase?.("\u5F53\u524D\u7F16\u6392\u8FDE\u63A5\u672A\u5B8C\u6210\uFF0C\u6B63\u6CBF\u7528\u5DF2\u5B8C\u6210\u6545\u4E8B\u5B89\u6392\u57FA\u7840\u6F14\u6CD5");
    return basicDraft();
  };
  const compactDirectorSource = {
    title: story.title,
    source: story.source,
    canonicalText: sourcePacket.canonicalText,
    storyContext: { prologue: story.prologue, epilogue: story.epilogue, emotionalCore: story.emotionalCore, premise: story.premise },
    establishedRoles: story.roles.map(({ name, identity }) => ({ name, identity }))
  };
  let directorFoundation;
  const generateDetailedDirector = async (foundation, gateIssues = [], repairRound = 0, previous) => {
    await reportPhase?.(`\u6B63\u5728\u7EC6\u5316${foundation.outline.length}\u5E55\u5267\u60C5${repairRound ? "\u5E76\u4FEE\u6B63\u6838\u9A8C\u95EE\u9898" : ""}`);
    const plans = await mapWithConcurrency(foundation.outline, 4, async (outline, index) => {
      const sceneIssues = gateIssues.filter((issue) => Number(issue.match(/^第\s*(\d+)\s*幕/)?.[1]) === index + 1);
      const globalIssues = gateIssues.filter((issue) => !/^第\s*\d+\s*幕/.test(issue));
      if (repairRound && previous && !sceneIssues.length && !globalIssues.length) {
        return { scenes: [previous.scenes[index]], presenceAudit: { scenes: [previous.presenceAudit.scenes[index]] } };
      }
      const revision = foundation.assetRevision ? `.assets-${foundation.assetRevision}` : "";
      const suffix = repairRound ? `.scene-${index}${revision}.repair-${repairRound}.director-v38.json` : `.scene-${index}${revision}.director-v37.json`;
      const scenePath = directorPath ? `${directorPath}${suffix}` : void 0;
      try {
        if (!scenePath) throw new Error("no scene cache");
        const cached = JSON.parse(await readFile3(scenePath, "utf8"));
        if (cached.scenes.length !== 1 || cached.presenceAudit.scenes.length !== 1) throw new Error("invalid scene cache");
        return cached;
      } catch {
        const propIds2 = new Set(outline.propIds);
        const sceneEntities = {
          roles: foundation.roles,
          settings: foundation.settings.filter((setting) => setting.id === outline.settingId),
          props: foundation.props.filter((prop) => propIds2.has(prop.id))
        };
        const plan = await requestJson(
          `\u628A\u5DF2\u7ECF\u5199\u597D\u7684\u5FAE\u6545\u4E8B\u6F14\u6210\u8FD9\u4E00\u5E55\uFF0C\u4E0D\u9000\u56DE\u539F\u6587\u9010\u53E5\u7FFB\u8BD1\u3002\u5FE0\u5B9E\u6267\u884CstoryTreatment\u4E0E\u672C\u5E55event\u4E2D\u7684\u6269\u5199\u8FC7\u7A0B\uFF1A\u8BA9\u89C2\u4F17\u770B\u89C1\u4EBA\u7269\u7684\u6B32\u671B\u3001\u9009\u62E9\u3001\u5C1D\u8BD5\u3001\u4EE3\u4EF7\u548C\u53CD\u5E94\uFF0C\u800C\u975E\u7531\u65C1\u767D\u63D0\u524D\u5BA3\u5E03\u7ED3\u679C\u3002\u5F00\u573A\u63A5\u4F4F\u4E0A\u4E00\u5E55\u7684\u7ED3\u679C\u6216\u8BDD\u5934\uFF0C\u7ED3\u5C3E\u81EA\u7136\u5F15\u51FA\u4E0B\u4E00\u5E55\uFF1B\u4E0D\u8981\u91CD\u590D\u5DF2\u7ECF\u6F14\u8FC7\u7684\u4E8B\u3002\u6700\u540E\u4E00\u5E55\u7528\u884C\u52A8\u5448\u73B0\u771F\u5B9E\u540E\u679C\u5E76\u56DE\u5E94\u5F00\u573A\uFF0C\u4E0D\u53E6\u7F16\u7ED3\u5C40\u3002\u6CBF\u7528\u7ED9\u5B9A\u7D20\u6750\uFF0C\u56DE\u5FC6\u6216\u8F6C\u8FF0\u5728title\u6216kicker\u8BF4\u660E\u89C6\u89D2\uFF1B\u7531\u4EBA\u7269\u7684\u8BDD\u6216\u52A8\u4F5C\u5F15\u5165\uFF0C\u518D\u56DE\u73B0\u573A\u770B\u53CD\u5E94\u3002\u6309\u884C\u52A8\u4E0E\u53CD\u5E94\u5B89\u6392\u8282\u62CD\uFF0Cat\u57280\u20141\u5185\u9012\u589E\u3002action\u5199\u53EF\u89C1\u52A8\u4F5C\uFF1Bline\u5199\u89C2\u4F17\u6B64\u523B\u8BFB\u5230\u7684\u77ED\u53F0\u8BCD\u6216\u53D9\u8FF0\uFF0C\u53E5\u6570\u968F\u5267\u60C5\u9700\u8981\uFF0C\u6309\u52A8\u4F5C\u65F6\u673A\u51FA\u73B0\uFF1B\u505C\u987F\u7684line\u7559\u7A7A\uFF0C\u6700\u540E\u4E00\u62CD\u4E0D\u585E\u957F\u53E5\u3002\u5141\u8BB8\u628A\u6545\u4E8B\u4E2D\u5DF2\u7ECF\u6210\u7ACB\u7684\u52A8\u673A\u548C\u53CD\u5E94\u5199\u6210\u81EA\u7136\u7684\u77ED\u5BF9\u767D\uFF0C\u5199\u6E05\u8BF4\u8BDD\u8005\uFF1B\u6269\u5199\u53F0\u8BCD\u4E0D\u80FD\u586B\u8FDBsource\u3002plain\u7528\u7B80\u6D01\u5B8C\u6574\u7684\u8BDD\u6982\u62EC\u672C\u5E55\u53D8\u5316\uFF0C\u4E0D\u628A\u540E\u51E0\u5E55\u7684\u7ED3\u679C\u63D0\u524D\u8BB2\u5B8C\u3002source\u6458\u8FDE\u7EED\u539F\u53E5\uFF0C\u65E0\u539F\u53E5\u5219citationKind=narrative-bridge\u4E14source\u7559\u7A7A\u3002cast.size\u662F\u89D2\u8272\u6574\u5F20\u753B\u5E03\u5360\u821E\u53F0\u5BBD\u5EA6\u7684\u767E\u5206\u6BD4\uFF0Cx\u662F\u4E2D\u5FC3\u6A2A\u5750\u6807\uFF1B\u64AD\u653E\u5668\u4E0D\u4F1A\u518D\u653E\u5927\u6216\u91CD\u65B0\u6392\u4F4D\uFF0C\u6309\u7269\u79CD\u548C\u8FDC\u8FD1\u5B89\u6392\u5927\u5C0F\uFF0C\u5C0F\u914D\u89D2\u4E0D\u8981\u62A2\u8FC7\u4E3B\u89D2\uFF0C\u8DF3\u8DC3\u8981\u7559\u51FA\u5B8C\u6574\u5934\u811A\u7684\u7A7A\u95F4\u3002cast.facing\u660E\u786E\u5199\u753B\u9762\u671D\u5411left\u6216right\uFF1B\u5BF9\u8BDD\u4EBA\u7269\u9762\u5411\u5BF9\u65B9\u5E76\u7559\u51FA\u884C\u52A8\u7A7A\u95F4\uFF1Bcast.bottom\u662F\u8DDD\u821E\u53F0\u5E95\u7684\u767E\u5206\u6BD4\uFF0C\u4EBA\u5F62\u901A\u5E3812\u3001\u52A8\u726917\uFF0C\u8FDB\u6C34\u6216\u767B\u9AD8\u6309\u573A\u666F\u843D\u70B9\u8C03\u6574\u3002\u7EAF\u73AF\u5883\u955C\u5934cast\u7559\u7A7A\uFF0Cspeaker\u7528narrator\u3002presenceAudit\u53EA\u6838\u5BF9\u672C\u5E55\u5185\u90E8\u7684\u65F6\u7A7A\u4E0E\u5B9E\u9645\u53EF\u89C1\u4EBA\u7269\uFF0CcontinuousTimeAndPlace\u4E0D\u628A\u524D\u540E\u4E24\u5E55\u6B63\u5E38\u6362\u666F\u7B97\u4F5C\u672C\u5E55\u6DF7\u4E71\uFF1B\u5DF2\u5728\u5168\u5267\u58F0\u660E\u7684\u529F\u80FD\u4EBA\u7269\u53EF\u4EE5\u767B\u573A\uFF1B\u539F\u6587\u6CA1\u5199\u59D3\u540D\u4E0D\u7B49\u4E8E\u4E0D\u8BB8\u821E\u53F0\u5316\u5448\u73B0\uFF0CsceneIndex=0\u3002\u53EA\u8FD4\u56DEschema JSON\u3002`,
          `\u539F\u5178\uFF1A
${JSON.stringify(compactDirectorSource)}

\u5168\u5267\u63A5\u7EED\u5B89\u6392\uFF1A
${JSON.stringify({ storyTreatment: foundation.storyTreatment, outline: foundation.outline.map(({ title, event, settingId, dramaticFunction }) => ({ title, event, settingId, dramaticFunction })), previous: foundation.outline[index - 1] || null, current: outline, next: foundation.outline[index + 1] || null })}

\u672C\u5E55\u53EF\u7528\u5B9E\u4F53\uFF1A
${JSON.stringify(sceneEntities)}

\u53EA\u7EC6\u5316\u7B2C ${index + 1}/${foundation.outline.length} \u5E55\u3002${gateIssues.length ? `

\u672C\u5E55\u95E8\u7981\u95EE\u9898\uFF1A
${[...globalIssues, ...sceneIssues].join("\n")}` : ""}`,
          shadowDirectorActSchema,
          `shadowplay_director_scene_${index + 1}_v37${repairRound ? `_repair_${repairRound}` : ""}`,
          3e5,
          SHADOW_DIRECTOR_REASONING_EFFORT,
          SHADOW_DETAIL_MODEL,
          8e3,
          2
        );
        if (plan.scenes.length !== 1 || plan.presenceAudit.scenes.length !== 1) throw new Error(`\u76AE\u5F71\u5BFC\u6F14\u7B2C ${index + 1} \u5E55\u6CA1\u6709\u4E00\u4E00\u8FD4\u56DE`);
        if (scenePath) await writeFile3(scenePath, JSON.stringify(plan), "utf8");
        return plan;
      }
    });
    return {
      title: foundation.title,
      era: foundation.era,
      source: foundation.source,
      ending: foundation.ending,
      artDirection: foundation.artDirection,
      roles: foundation.roles,
      settings: foundation.settings,
      props: foundation.props,
      scenes: plans.map((plan) => plan.scenes[0]),
      presenceAudit: { scenes: plans.map((plan, index) => ({ ...plan.presenceAudit.scenes[0], sceneIndex: index })) }
    };
  };
  let director;
  const foundationPath = directorPath ? `${directorPath}.foundation-director-v37.json` : void 0;
  try {
    if (!directorPath) throw new Error("no cache");
    director = JSON.parse(await readFile3(directorPath, "utf8"));
    if (foundationPath) {
      directorFoundation = JSON.parse(await readFile3(foundationPath, "utf8"));
      director = { ...director, artDirection: directorFoundation.artDirection, roles: directorFoundation.roles, settings: directorFoundation.settings, props: directorFoundation.props };
    }
  } catch {
    try {
      if (!foundationPath) throw new Error("no foundation cache");
      directorFoundation = JSON.parse(await readFile3(foundationPath, "utf8"));
    } catch {
      const outlinePath = directorPath ? `${directorPath}.raw-outline-director-v37.json` : void 0;
      let rawOutline;
      try {
        if (!outlinePath) throw new Error("no outline cache");
        rawOutline = JSON.parse(await readFile3(outlinePath, "utf8"));
        if (!rawOutline.outline?.length) throw new Error("empty story outline cache");
      } catch {
        rawOutline = await requestJson(
          MICRO_STORY_OUTLINE_PROMPT,
          JSON.stringify(compactDirectorSource),
          shadowRawOutlineSchema,
          "shadowplay_director_raw_outline_v37",
          6e5,
          SHADOW_DIRECTOR_REASONING_EFFORT,
          model,
          8e3,
          1
        );
        if (!rawOutline.outline?.length) rawOutline = continuityOutline(story);
        rawOutline.outline = rawOutline.outline.map((scene) => ({
          ...scene,
          citationKind: scene.sourceAnchor && normalizeCanonicalText(story.canonicalText).includes(normalizeCanonicalText(scene.sourceAnchor)) ? "canonical" : "narrative-bridge",
          sourceAnchor: scene.sourceAnchor && normalizeCanonicalText(story.canonicalText).includes(normalizeCanonicalText(scene.sourceAnchor)) ? scene.sourceAnchor : ""
        }));
        if (outlinePath) await writeFile3(outlinePath, JSON.stringify(rawOutline), "utf8");
      }
      await reportPhase?.("\u5206\u5E55\u5DF2\u5C31\u7EEA\uFF0C\u6B63\u5728\u8BBE\u8BA1\u4EBA\u7269\u3001\u573A\u666F\u548C\u9053\u5177");
      const roleNames = Array.from(new Set(rawOutline.outline.flatMap((scene) => scene.castNames)));
      const settingNames = Array.from(new Set(rawOutline.outline.map((scene) => scene.settingName)));
      const propNames = Array.from(new Set(rawOutline.outline.flatMap((scene) => scene.propNames)));
      const roleIdByName = new Map(roleNames.map((name, index) => [name, `role-${index + 1}`]));
      const settingIdByName = new Map(settingNames.map((name, index) => [name, `setting-${index + 1}`]));
      const propIdByName = new Map(propNames.map((name, index) => [name, `prop-${index + 1}`]));
      const [artPlan, roles, settings, props] = await Promise.all([
        (async () => {
          const artPath = directorPath ? `${directorPath}.art-director-v37.json` : void 0;
          try {
            if (!artPath) throw new Error("no art cache");
            return JSON.parse(await readFile3(artPath, "utf8"));
          } catch {
            const result = await requestJson(
              `\u4F60\u662F\u4E2D\u56FD\u76AE\u5F71\u7F8E\u672F\u603B\u76D1\u3002\u53EA\u8F93\u51FA\u4E00\u4EFD artDirection\uFF1A\u4F20\u7EDF\u96D5\u9542\u5F69\u8272\u76AE\u5F71\u3001\u6696\u8D6D\u91D1\u7EB8\u5E55\u3001\u4EBA\u7269\u526A\u5F71\u5DEE\u5F02\u3001\u524D\u60C5\u5230\u9AD8\u6F6E\u518D\u5230\u5C3E\u58F0\u7684\u706F\u5149\u5F27\u7EBF\uFF0C\u4EE5\u53CA 2\u20146 \u4E2A\u9002\u5408\u7F51\u9875\u5B9E\u73B0\u4E14\u4E0D\u542B\u9523\u9F13\u6CE2\u7EB9\u7684\u7279\u6548\u3002\u53EA\u8F93\u51FA schema JSON\u3002`,
              JSON.stringify({ story: rawOutline, emotionalCore: story.emotionalCore }),
              shadowDirectorArtSchema,
              "shadowplay_director_art_v37",
              3e5,
              SHADOW_DIRECTOR_REASONING_EFFORT,
              model,
              6e3,
              1
            );
            if (artPath) await writeFile3(artPath, JSON.stringify(result), "utf8");
            return result;
          }
        })(),
        mapWithConcurrency(roleNames, 6, async (name, index) => {
          const rolePath = directorPath ? `${directorPath}.role-${index}.director-v37.json` : void 0;
          let result;
          try {
            if (!rolePath) throw new Error("no role cache");
            result = JSON.parse(await readFile3(rolePath, "utf8"));
          } catch {
            result = await requestJson(
              `\u4F60\u662F\u4E2D\u56FD\u76AE\u5F71\u4EBA\u7269\u9020\u578B\u5BFC\u6F14\u3002\u53EA\u8BBE\u8BA1\u7ED9\u5B9A\u7684\u4E00\u540D\u89D2\u8272\u3002\u8F93\u51FA\u5B8C\u6574\u4E2D\u7ACB\u8EAB\u67B6\u9020\u578B\uFF1A\u8EAB\u4EFD\u3001\u5E74\u9F84\u3001\u4F53\u578B\u3001\u51A0\u5E3D\u3001\u8896\u578B\u3001\u8138\u8C31\u3001\u7EB9\u6837\u3001\u914D\u8272\u4E0E\u62DB\u724C\u6C14\u8D28\u4E00\u773C\u53EF\u5206\uFF1Brig \u6309\u771F\u5B9E\u884C\u5F53\u548C\u7269\u79CD\u9009\u62E9\u3002\u6B66\u5668\u3001\u676F\u76CF\u3001\u684C\u6848\u7B49\u9053\u5177\u4E0D\u753B\u8FDB\u8EAB\u4F53\u3002role.id \u5FC5\u987B\u9010\u5B57\u4F7F\u7528\u7ED9\u5B9A id\uFF0Crole.name \u5FC5\u987B\u9010\u5B57\u4F7F\u7528\u7ED9\u5B9A\u59D3\u540D\u3002\u53EA\u8F93\u51FA schema JSON\u3002`,
              JSON.stringify({ id: roleIdByName.get(name), name, story: { title: rawOutline.title, era: rawOutline.era, source: rawOutline.source }, appearances: rawOutline.outline.filter((scene) => scene.castNames.includes(name)).map((scene) => scene.event), canonicalText: sourcePacket.canonicalText }),
              shadowDirectorRoleSchema,
              `shadowplay_director_role_${index + 1}_v37`,
              3e5,
              SHADOW_DIRECTOR_REASONING_EFFORT,
              model,
              6e3,
              1
            );
            if (rolePath) await writeFile3(rolePath, JSON.stringify(result), "utf8");
          }
          return { ...result.role, id: roleIdByName.get(name), name };
        }),
        mapWithConcurrency(settingNames, 4, async (name, index) => {
          const settingPath = directorPath ? `${directorPath}.setting-${index}.director-v37.json` : void 0;
          let result;
          try {
            if (!settingPath) throw new Error("no setting cache");
            result = JSON.parse(await readFile3(settingPath, "utf8"));
          } catch {
            result = await requestJson(
              `\u4F60\u662F\u4E2D\u56FD\u76AE\u5F71\u821E\u53F0\u5BFC\u6F14\u3002\u53EA\u8BBE\u8BA1\u7ED9\u5B9A\u7684\u4E00\u5904\u7A7A\u821E\u53F0\u3002\u5FC5\u987B\u662F\u6696\u8D6D\u91D1\u7EB8\u7EB9\u3001\u65E0\u4EBA\u65E0\u5B57\u65E0\u52A8\u7269\u65E0\u72EC\u7ACB\u9053\u5177\u7684\u6EE1\u5E45\u53D9\u4E8B\u5B9E\u666F\uFF1B\u5199\u6E05\u8FDC\u666F\u3001\u4E2D\u666F\u3001\u524D\u666F\u3001\u6E05\u6670\u5730\u9762\u3001\u975E\u955C\u50CF\u6784\u56FE\u3001\u6F14\u5458\u533A\u3001\u706F\u5149\u4E0E\u7A7A\u6C14\u3002setting.id \u548C name \u5FC5\u987B\u9010\u5B57\u4F7F\u7528\u7ED9\u5B9A\u503C\u3002\u53EA\u8F93\u51FA schema JSON\u3002`,
              JSON.stringify({ id: settingIdByName.get(name), name, story: rawOutline.title, independentProps: propNames, events: rawOutline.outline.filter((scene) => scene.settingName === name).map((scene) => scene.event) }),
              shadowDirectorSettingSchema,
              `shadowplay_director_setting_${index + 1}_v37`,
              3e5,
              SHADOW_DIRECTOR_REASONING_EFFORT,
              model,
              6e3,
              1
            );
            if (settingPath) await writeFile3(settingPath, JSON.stringify(result), "utf8");
          }
          return { ...result.setting, id: settingIdByName.get(name), name };
        }),
        mapWithConcurrency(propNames, 6, async (name, index) => {
          const propPath = directorPath ? `${directorPath}.prop-${index}.director-v37.json` : void 0;
          let result;
          try {
            if (!propPath) throw new Error("no prop cache");
            result = JSON.parse(await readFile3(propPath, "utf8"));
          } catch {
            result = await requestJson(
              `\u4F60\u662F\u4E2D\u56FD\u76AE\u5F71\u9053\u5177\u5BFC\u6F14\u3002\u53EA\u8BBE\u8BA1\u7ED9\u5B9A\u7684\u4E00\u4E2A\u72EC\u7ACB\u900F\u660E\u9053\u5177\u3002prop.id \u548C name \u5FC5\u987B\u9010\u5B57\u4F7F\u7528\u7ED9\u5B9A\u503C\uFF1BownerRoleId \u53EA\u80FD\u4F7F\u7528\u5141\u8BB8\u89D2\u8272 id \u6216 stage\uFF1B\u4EBA\u7269\u624B\u6301\u7269\u6302\u5BF9\u5E94\u524D\u81C2\uFF0C\u56FA\u5B9A\u821E\u53F0\u7269\u4EF6 attachTo=stage\u3002prompt \u53EA\u753B\u8BE5\u9053\u5177\uFF0C\u4E0D\u753B\u624B\u3001\u4EBA\u7269\u3001\u573A\u666F\u3001\u6587\u5B57\u6216\u767D\u5E95\u3002\u53EA\u8F93\u51FA schema JSON\u3002`,
              JSON.stringify({ id: propIdByName.get(name), name, allowedRoles: roleNames.map((roleName) => ({ id: roleIdByName.get(roleName), name: roleName })), appearances: rawOutline.outline.filter((scene) => scene.propNames.includes(name)).map((scene) => ({ event: scene.event, castNames: scene.castNames })) }),
              shadowDirectorPropSchema,
              `shadowplay_director_prop_${index + 1}_v37`,
              3e5,
              SHADOW_DIRECTOR_REASONING_EFFORT,
              model,
              6e3,
              1
            );
            if (propPath) await writeFile3(propPath, JSON.stringify(result), "utf8");
          }
          return { ...result.prop, id: propIdByName.get(name), name };
        })
      ]);
      const outline = rawOutline.outline.map((scene) => ({
        act: scene.act,
        dramaticFunction: scene.dramaticFunction,
        title: scene.title,
        event: scene.event,
        settingId: settingIdByName.get(scene.settingName),
        castRoleIds: scene.castNames.map((name) => roleIdByName.get(name)),
        propIds: scene.propNames.map((name) => propIdByName.get(name)),
        citationKind: scene.citationKind || "narrative-bridge",
        sourceAnchor: scene.sourceAnchor || ""
      }));
      directorFoundation = { title: rawOutline.title, era: rawOutline.era, source: rawOutline.source, ending: rawOutline.ending, storyTreatment: rawOutline.storyTreatment, artDirection: artPlan.artDirection, roles, settings, props, outline };
      if (foundationPath) await writeFile3(foundationPath, JSON.stringify(directorFoundation), "utf8");
    }
    director = await generateDetailedDirector(directorFoundation);
    if (directorPath) await writeFile3(directorPath, JSON.stringify(director), "utf8");
  }
  const timingCorrections = [];
  const citationCorrections = [];
  const referenceCorrections = [];
  const captionCorrections = [];
  const normalizeCitation = (value) => value.replace(/[\s　，。；：、！？“”‘’《》〈〉,.!?;:'"()（）]/g, "");
  const stabilizeDirectorTiming = (candidate) => {
    const normalized = normalizeDirectorBeatTiming(candidate);
    timingCorrections.push(...normalized.corrections);
    return normalized.director;
  };
  const stabilizeDirectorCitations = (candidate) => candidate;
  const stabilizeDirectorReferences = (candidate) => {
    const rolesById = new Map(candidate.roles.map((role) => [role.id, role]));
    let scenes = candidate.scenes.map((scene, index) => {
      if (/^(narrator|旁白|叙述|说书人)$/.test(scene.speaker) || rolesById.has(scene.speaker)) return scene;
      const castRoles = scene.cast.map((entry) => rolesById.get(entry.roleId)).filter((role) => Boolean(role));
      const matched = castRoles.find((role) => scene.speaker.includes(role.id) || scene.speaker.includes(role.name));
      const speaker = matched?.id || "narrator";
      referenceCorrections.push(`\u7B2C${index + 1}\u5E55\u591A\u8BF4\u8BDD\u8005\u5B57\u6BB5\u5DF2\u6536\u675F\u4E3A ${speaker}`);
      return { ...scene, speaker };
    });
    const props = candidate.props.map((prop) => {
      const independentlyStaged = /坐骑|马匹|车乘|车辆|马车|战车|船只|舟船|轿子|桌案|宴席|屏风|城门/.test(prop.name);
      if (independentlyStaged && (prop.ownerRoleId !== "stage" || prop.attachTo !== "stage")) {
        referenceCorrections.push(`\u72EC\u7ACB\u5927\u578B\u9053\u5177\u201C${prop.name}\u201D\u5DF2\u6539\u4E3A\u821E\u53F0\u5C42\u8F68\u8FF9\uFF0C\u4E0D\u518D\u6302\u5230\u4EBA\u7269\u80A2\u4F53`);
        return { ...prop, ownerRoleId: "stage", attachTo: "stage" };
      }
      if (prop.ownerRoleId === "stage") return prop;
      const usageIndexes = scenes.map((scene, index) => scene.props.includes(prop.id) ? index : -1).filter((index) => index >= 0);
      if (!usageIndexes.length || usageIndexes.every((index) => scenes[index].cast.some((entry) => entry.roleId === prop.ownerRoleId))) return prop;
      const commonCast = usageIndexes.map((index) => new Set(scenes[index].cast.map((entry) => entry.roleId))).reduce((common, cast) => new Set([...common].filter((roleId) => cast.has(roleId))));
      const transferable = /璧|玉斗|书信|密信|礼|赠|献|文书|诏|符/.test(prop.name);
      if (transferable && commonCast.size === 1) {
        referenceCorrections.push(`\u8DE8\u4EBA\u7269\u8F6C\u4EA4\u9053\u5177\u201C${prop.name}\u201D\u5DF2\u6539\u4E3A\u821E\u53F0\u5C42\u4EA4\u63A5\u8F68\u8FF9`);
        return { ...prop, ownerRoleId: "stage", attachTo: "stage" };
      }
      scenes = scenes.map((scene, index) => {
        if (!usageIndexes.includes(index) || scene.cast.some((entry) => entry.roleId === prop.ownerRoleId)) return scene;
        referenceCorrections.push(`\u7B2C${index + 1}\u5E55\u79FB\u9664\u4E3B\u4EBA\u672A\u5728\u573A\u7684\u9053\u5177\u201C${prop.name}\u201D`);
        return { ...scene, props: scene.props.filter((id) => id !== prop.id) };
      });
      return prop;
    });
    return { ...candidate, props, scenes };
  };
  const stabilizeDirectorCaptions = (candidate) => ({
    ...candidate,
    scenes: candidate.scenes.map((scene, index) => {
      const plain = completeShadowPlain(scene.plain);
      if (plain !== scene.plain.trim()) captionCorrections.push(`\u7B2C${index + 1}\u5E55\u767D\u8BDD\u5B57\u5E55\u5DF2\u8865\u6210\u5B8C\u6574\u53E5`);
      return { ...scene, plain };
    })
  });
  const stabilizeDirector = (candidate) => stabilizeDirectorCaptions(stabilizeDirectorReferences(stabilizeDirectorCitations(stabilizeDirectorTiming(candidate))));
  director.roles = [...new Map(director.roles.map((role) => [role.id, role])).values()];
  director.settings = [...new Map(director.settings.map((setting) => [setting.id, setting])).values()];
  if (!director.settings.length) director.settings = [continuitySetting("setting-1", story.sceneTitle || story.title)];
  const roleIds = new Set(director.roles.map((role) => role.id));
  const settingIds = new Set(director.settings.map((setting) => setting.id));
  director.props = [...new Map(director.props.map((prop) => [prop.id, prop])).values()].map((prop) => ({
    ...prop,
    ...prop.attachTo === "stage" || !roleIds.has(prop.ownerRoleId) ? { ownerRoleId: "stage", attachTo: "stage" } : {}
  }));
  const propIds = new Set(director.props.map((prop) => prop.id));
  director.scenes = director.scenes.map((scene) => ({
    ...scene,
    settingId: settingIds.has(scene.settingId) ? scene.settingId : director.settings[0].id,
    cast: [...new Map(scene.cast.filter((actor) => roleIds.has(actor.roleId)).map((actor) => [actor.roleId, actor])).values()].map((actor) => ({ ...actor, x: Number.isFinite(actor.x) ? Math.max(10, Math.min(90, actor.x)) : 50, size: Number.isFinite(actor.size) ? Math.max(1, Math.min(60, actor.size)) : 28 })),
    props: [...new Set(scene.props.filter((id) => propIds.has(id)))],
    beats: scene.beats?.length ? scene.beats : [{ at: 0, name: scene.title, action: scene.plain, line: scene.plain }],
    ...scene.citationKind === "canonical" && (!scene.source || !normalizeCitation(story.canonicalText).includes(normalizeCitation(scene.source))) ? { citationKind: "narrative-bridge", source: "" } : {}
  }));
  director = stabilizeDirector(director);
  if (directorPath && (timingCorrections.length || citationCorrections.length || referenceCorrections.length || captionCorrections.length)) await writeFile3(directorPath, JSON.stringify(director), "utf8");
  const auditDirector = async (candidate) => {
    const structural = inspectDirectorIntegrity(story, candidate);
    const beatTimingIssues = inspectDirectorBeatTiming(candidate);
    const storyArcIssues = [];
    const normalizedCanonical = normalizeCitation(sourcePacket.canonicalText);
    candidate.scenes.forEach((scene, index) => {
      if (scene.citationKind === "canonical") {
        const citation = normalizeCitation(scene.source);
        if (citation.length < 2 || !normalizedCanonical.includes(citation)) storyArcIssues.push(`\u7B2C${index + 1}\u5E55\u6807\u4E3A\u539F\u6587\u5F15\u7528\uFF0C\u4F46 source \u65E0\u6CD5\u5728 canonicalText \u4E2D\u9010\u5B57\u6838\u5BF9`);
      }
    });
    const presence = candidate.presenceAudit;
    const presenceIssues = [];
    const knownRoleIds = new Set(candidate.roles.map((role) => role.id));
    const seenSceneIndexes = /* @__PURE__ */ new Set();
    presence.scenes.forEach((sceneAudit) => {
      seenSceneIndexes.add(sceneAudit.sceneIndex);
      const scene = candidate.scenes[sceneAudit.sceneIndex];
      if (!scene) {
        presenceIssues.push(`\u5728\u573A\u5BA1\u8BA1\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u7B2C ${sceneAudit.sceneIndex + 1} \u5E55`);
        return;
      }
      const invalidIds = [...sceneAudit.missingRoleIds, ...sceneAudit.extraRoleIds].filter((id) => !knownRoleIds.has(id));
      if (invalidIds.length) presenceIssues.push(`\u7B2C${sceneAudit.sceneIndex + 1}\u5E55\u5728\u573A\u5BA1\u8BA1\u4F7F\u7528\u4E0D\u5B58\u5728\u7684\u89D2\u8272\uFF1A${invalidIds.join("\u3001")}`);
      const narratedFrame = /回忆|追忆|想象|梦境|梦中|讲述中|自述中|转述/.test(`${scene.title} ${scene.kicker}`);
      if (!sceneAudit.continuousTimeAndPlace && !narratedFrame) presenceIssues.push(`\u7B2C${sceneAudit.sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u6DF7\u5408\u4E86\u4E0D\u540C\u5730\u70B9\u3001\u65F6\u95F4\u6216\u5728\u573A\u4EBA\u7269\uFF1A${sceneAudit.evidence}`);
      if (sceneAudit.missingRoleIds.length) presenceIssues.push(`\u7B2C${sceneAudit.sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u6F0F\u6389\u73B0\u573A\u4EBA\u7269 ${sceneAudit.missingRoleIds.join("\u3001")}\uFF1A${sceneAudit.evidence}`);
      if (sceneAudit.extraRoleIds.length) presenceIssues.push(`\u7B2C${sceneAudit.sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u52A0\u5165\u4E86\u4E0D\u5728\u573A\u4EBA\u7269 ${sceneAudit.extraRoleIds.join("\u3001")}\uFF1A${sceneAudit.evidence}`);
    });
    if (presence.scenes.length !== candidate.scenes.length || seenSceneIndexes.size !== candidate.scenes.length) presenceIssues.push(`\u5728\u573A\u5BA1\u8BA1\u6CA1\u6709\u9010\u5E55\u4E00\u4E00\u8986\u76D6\uFF1A\u5BFC\u6F14 ${candidate.scenes.length} \u5E55\uFF0C\u5BA1\u8BA1 ${presence.scenes.length} \u6761`);
    return {
      integrityAudit: {
        ...structural,
        passed: structural.passed && beatTimingIssues.length === 0 && storyArcIssues.length === 0 && presenceIssues.length === 0,
        issues: Array.from(/* @__PURE__ */ new Set([...structural.issues, ...beatTimingIssues, ...storyArcIssues, ...presenceIssues])),
        warnings: Array.from(/* @__PURE__ */ new Set([...structural.warnings, ...timingCorrections.map((issue) => `\u8282\u62CD\u81EA\u52A8\u4FEE\u6B63\uFF1A${issue}`), ...citationCorrections.map((issue) => `\u5F15\u6587\u5206\u7C7B\u81EA\u52A8\u4FEE\u6B63\uFF1A${issue}`), ...referenceCorrections.map((issue) => `\u5F15\u7528\u95ED\u5305\u81EA\u52A8\u4FEE\u6B63\uFF1A${issue}`), ...captionCorrections.map((issue) => `\u5B57\u5E55\u81EA\u52A8\u4FEE\u6B63\uFF1A${issue}`)]))
      },
      presenceAudit: presence
    };
  };
  console.error("[shadow-director-loaded]", directorPath, Boolean(director), director?.scenes?.length);
  await reportPhase?.("\u9010\u5E55\u5267\u60C5\u5DF2\u5C31\u7EEA\uFF0C\u6B63\u5728\u5B89\u6392\u4EBA\u7269\u52A8\u4F5C", "planning", { title: director.title, scenes: director.scenes.map((scene) => ({ title: scene.title, plain: scene.plain })) });
  let auditedDirector = await auditDirector(director);
  if (directorPath) await Promise.all([
    writeFile3(`${directorPath}.integrity.json`, JSON.stringify(auditedDirector.integrityAudit, null, 2), "utf8"),
    writeFile3(`${directorPath}.presence.json`, JSON.stringify(auditedDirector.presenceAudit, null, 2), "utf8")
  ]);
  await reportPhase?.("\u6B63\u5728\u7EDF\u4E00\u5168\u5267\u4EBA\u7269\u6BD4\u4F8B\uFF0C\u4FDD\u6301\u5404\u5E55\u5927\u5C0F\u8FDE\u8D2F");
  const scalePairs = [...new Set(director.scenes.flatMap((scene) => scene.cast.map((entry) => `${scene.settingId}:${entry.roleId}`)))].map((key) => {
    const [settingId, roleId] = key.split(":");
    return { settingId, roleId };
  });
  const scaleInput = { roles: director.roles.map(({ id, name, identity, silhouette, rig }) => ({ id, name, identity, silhouette, rig })), settings: director.settings.map(({ id, name }) => ({ id, name })), pairs: scalePairs };
  const scaleHash = createHash2("sha256").update(JSON.stringify(scaleInput)).digest("hex").slice(0, 16);
  const scalePath = directorPath ? `${directorPath}.scales-${scaleHash}.v1.json` : void 0;
  let scales;
  try {
    if (!scalePath) throw new Error("no scale cache");
    scales = JSON.parse(await readFile3(scalePath, "utf8"));
    director = applySharedStageScales(director, scales);
  } catch {
    scales = scalePairs.map(({ settingId, roleId }) => {
      const values = director.scenes.filter((scene) => scene.settingId === settingId).flatMap((scene) => scene.cast.filter((actor) => actor.roleId === roleId).map((actor) => actor.size)).sort((a, b) => a - b);
      return { settingId, roleId, size: Math.max(1, Math.min(60, values[Math.floor(values.length / 2)] || 28)) };
    });
    director = applySharedStageScales(director, scales);
    if (scalePath) await writeFile3(scalePath, JSON.stringify(scales), "utf8");
  }
  const directMotionSystem = `\u6CBF\u7528\u73B0\u6709\u5173\u8282\u548C\u79FB\u52A8\u65B9\u5F0F\uFF0C\u628A\u672C\u5E55\u8282\u62CD\u6F14\u6210\u8FDE\u7EED\u7684\u5C0F\u6545\u4E8B\uFF1A\u5148\u663E\u51FA\u610F\u56FE\uFF0C\u518D\u884C\u52A8\uFF0C\u6700\u540E\u6F14\u51FA\u7ED3\u679C\u548C\u4EBA\u7269\u53CD\u5E94\uFF1B\u540C\u4E00\u65F6\u523B\u7A81\u51FA\u4E00\u4E2A\u52A8\u4F5C\u3002\u4E0D\u8981\u8BA9\u89D2\u8272\u4E00\u76F4\u6446\u59FF\u52BF\uFF0C\u4E5F\u4E0D\u8981\u628A\u51E0\u4E2A\u8F6C\u6298\u6324\u6210\u4E00\u6B21\u6643\u52A8\u3002\u9996\u5C3E\u52A8\u4F5C\u627F\u63A5\u524D\u540E\u5E55\uFF1B\u540C\u5730\u70B9\u548C\u8FD4\u56DE\u73B0\u573A\u4FDD\u7559\u4EBA\u7269\u76F8\u5BF9\u4F4D\u7F6E\u3001\u4F53\u578B\u6BD4\u4F8B\u4E0E\u9762\u671D\u65B9\u5411\u3002line\u662F\u672C\u62CD\u89C2\u4F17\u770B\u5230\u7684\u53F0\u8BCD\uFF0C\u8BA9\u52A8\u4F5C\u56DE\u5E94\u53F0\u8BCD\uFF0C\u4E0D\u5728\u53F0\u8BCD\u4E4B\u524D\u6F14\u5B8C\u7ED3\u679C\u3002\u65F6\u957F\u6309\u52A8\u4F5C\u548C\u5B57\u5E55\u9700\u8981\u51B3\u5B9A\uFF0C\u5355\u4F4Dms\uFF1B\u5173\u952E\u52A8\u4F5C\u540E\u7559\u53EF\u8BFB\u7684\u505C\u987F\uFF0C\u6CA1\u6709\u5355\u5E55\u6216\u5168\u5267\u56FA\u5B9A\u79D2\u6570\u3002\u8F68\u8FF9\u5199\u6E05\u8D77\u6B62\u4E0E\u5FC5\u8981\u5173\u952E\u5E27\uFF0Coffset\u4ECE0\u9012\u589E\u52301\u3002\u4EBA\u5F62\u7528head\u3001lu/lf\u3001ru/rf\u3001ll/rl\uFF0C\u517D\u5F62\u7528head\u3001front\u3001rear\u3001tail\uFF1B\u5173\u8282\u4E3B\u8981rotate\uFF0Croot\u624D\u6574\u4F53\u5E73\u79FB\u3002\u79FB\u52A8\u4F18\u5148\u7528\u76F8\u5BF9\u4EBA\u7269\u5BBD\u9AD8\u7684\u767E\u5206\u6BD4\uFF08X\u5728\xB136%\u3001Y\u5728\xB180%\u5185\uFF09\uFF1B\u8DF3\u4E0B\u3001\u5165\u6C34\u8981\u771F\u7684\u5230\u8FBE\u843D\u70B9\uFF0C\u8BA9\u8DEF\u8981\u5148\u817E\u51FA\u4F4D\u7F6E\uFF0C\u7981\u6B62\u6F14\u5458\u4E92\u76F8\u7A7F\u8FC7\u3002\u53EA\u7528\u672C\u5E55\u89D2\u8272\u548C\u9053\u5177\uFF1B\u624B\u6301\u7269\u968FattachTo\u5173\u8282\uFF1B\u6709\u6389\u843D\u3001\u6295\u63B7\u3001\u653E\u4E0B\u65F6\u5FC5\u987B\u5199propTracks\u53CAdetachAt\uFF0C\u91CA\u653E\u524D\u968F\u624B\u3001\u91CA\u653E\u540E\u72EC\u7ACB\u79FB\u52A8\u3002detachAt\u7528\u6574\u5E550\u20141\uFF1B\u91CA\u653E\u65F6transform\u4E3Anone\uFF0C\u4E4B\u540EtranslateX/Y\u767E\u5206\u6BD4\u4EE5\u821E\u53F0\u5BBD\u9AD8\u4E3A\u5355\u4F4D\uFF1Bopacity\u968F\u6D88\u5931\u65F6\u673A\u53D8\u5316\u3002\u72EC\u7ACB\u821E\u53F0\u7269\u4EF6detachAt=null\u3002\u5173\u952E\u9053\u5177\u7ED1\u5B9Aphrase.propId\u3002performance.phrases\u6309\u5267\u60C5\u6982\u62EC\u4E3B\u89D2\u884C\u52A8\u548C\u5FC5\u8981\u53CD\u5E94\uFF0CactionId=direct-joint-track\uFF0CreactionActionId\u7559\u7A7A\u3002\u7EAF\u73AF\u5883\u955C\u5934\u8BA9tracks\u548Cperformance.phrases\u7559\u7A7A\uFF0C\u7531camera\u4E0EstageEffects\u6F14\u51FA\u7A7A\u95F4\u548C\u5929\u6C14\u53D8\u5316\u3002camera\u53EA\u5199\u6709\u6548CSS transform\uFF0C\u7279\u6548\u6700\u591A3\u4E2A\uFF0Cx/y\u75280\u2014100\u767E\u5206\u6BD4\uFF0C\u4E0D\u7528impact\u3002\u53EA\u8FD4\u56DE schema JSON\u3002`;
  const stabilizeDirectMotionPropBindings = (scene, motion) => {
    const requiredProps = requiredSceneMotionProps(scene, director.props);
    const requiredPropIds = new Set(requiredProps.map((prop) => prop.id));
    const phrases = motion.performance.phrases.map((phrase) => ({ ...phrase }));
    phrases.forEach((phrase) => {
      if (phrase.propId && !requiredPropIds.has(phrase.propId)) phrase.propId = "";
    });
    const motionTracks = motion.tracks.map((track) => ({ ...track, frames: track.frames.map((frame) => ({ ...frame })) }));
    const motionPropTracks = motion.propTracks.map((track) => ({ ...track, frames: track.frames.map((frame) => ({ ...frame })) }));
    const trackKeys = new Set(motionTracks.map((track) => `${track.roleId}:${track.joint}`));
    const readableJoint = (roleId, action) => {
      const role = director.roles.find((candidate) => candidate.id === roleId);
      if (role && animalRigKinds.has(role.rig)) {
        if (/扑|奔|跃|追|逃|冲/.test(action)) return "front";
        if (/尾|摇/.test(action)) return "tail";
        return "head";
      }
      const topology = role ? bodyTopology(role) : { missingLeftArm: false, missingRightArm: false, missingLeftLeg: false, missingRightLeg: false };
      if (/左|左手|左臂/.test(action) && !topology.missingLeftArm) return "lf";
      if (/举|指|递|持|拔|挥|挡|舞|饮|取|献|掷|手|剑|杯|玉|拳|击/.test(action)) {
        if (!topology.missingRightArm) return "rf";
        if (!topology.missingLeftArm) return "lf";
      }
      if (/走|奔|退|跪|踢|逃|追|入|出/.test(action)) {
        if (!topology.missingRightLeg) return "rl";
        if (!topology.missingLeftLeg) return "ll";
      }
      return "head";
    };
    const addReadableTrack = (roleId, joint, strength = 1) => {
      const key = `${roleId}:${joint}`;
      if (trackKeys.has(key)) return;
      const direction = ["lu", "lf", "ll"].includes(joint) ? -1 : 1;
      const angle = Math.round((joint === "head" ? 10 : joint === "tail" ? 18 : joint === "front" || joint === "rear" ? 22 : 34) * strength) * direction;
      motionTracks.push({
        roleId,
        joint,
        frames: [
          { offset: 0, transform: "rotate(0deg)", opacity: 1 },
          { offset: 0.18, transform: `rotate(${Math.round(angle * -0.2)}deg)`, opacity: 1 },
          { offset: 0.5, transform: `rotate(${angle}deg)`, opacity: 1 },
          { offset: 0.68, transform: `rotate(${angle}deg)`, opacity: 1 },
          { offset: 1, transform: "rotate(0deg)", opacity: 1 }
        ]
      });
      trackKeys.add(key);
    };
    requiredProps.forEach((prop) => {
      if (prop.ownerRoleId === "stage" || prop.attachTo === "stage") {
        if (!motionPropTracks.some((track) => track.propId === prop.id)) motionPropTracks.push({
          propId: prop.id,
          frames: [
            { offset: 0, transform: "translateX(-22px) translateY(0)", opacity: 1 },
            { offset: 0.34, transform: "translateX(-22px) translateY(0)", opacity: 1 },
            { offset: 0.58, transform: "translateX(18px) translateY(-10px)", opacity: 1 },
            { offset: 0.74, transform: "translateX(18px) translateY(-10px)", opacity: 1 },
            { offset: 1, transform: "translateX(8px) translateY(0)", opacity: 1 }
          ]
        });
        if (phrases.some((phrase2) => phrase2.propId === prop.id)) return;
        const duplicateRequiredPhrase = phrases.find((candidate, index) => Boolean(candidate.propId) && phrases.findIndex((other) => other.propId === candidate.propId) < index);
        const requiredIndex = requiredProps.findIndex((candidate) => candidate.id === prop.id);
        const stagePhrase = phrases.find((candidate) => !candidate.propId) || duplicateRequiredPhrase || phrases[Math.min(Math.max(0, requiredIndex), Math.max(0, phrases.length - 1))] || (phrases.length < 2 ? phrases[0] : void 0);
        if (stagePhrase) {
          stagePhrase.propId = prop.id;
          stagePhrase.action = `\u4EA4\u63A5${prop.name}\uFF1B${stagePhrase.action}`;
        }
        return;
      }
      if (phrases.some((phrase2) => phrase2.propId === prop.id)) return;
      if (!scene.cast.some((entry) => entry.roleId === prop.ownerRoleId)) return;
      const trackKey = `${prop.ownerRoleId}:${prop.attachTo}`;
      if (!trackKeys.has(trackKey)) {
        addReadableTrack(prop.ownerRoleId, prop.attachTo, 1.2);
      }
      let phrase = phrases.find((candidate) => !candidate.propId && candidate.actorRoleId === prop.ownerRoleId) || phrases.find((candidate) => !candidate.propId);
      if (!phrase && phrases.length < 2) {
        const seed = phrases[0];
        phrase = seed ? { ...seed, purpose: "reaction", propId: "" } : {
          at: 0.18,
          purpose: "decisive",
          name: `\u4F7F\u7528${prop.name}`,
          action: "",
          cue: "silence",
          technique: "gesture",
          actionId: "direct-joint-track",
          actorRoleId: prop.ownerRoleId,
          reactionActionId: "",
          responderRoleId: "",
          propId: "",
          repeat: 1,
          duration: motion.duration,
          strength: 0.7
        };
        phrases.push(phrase);
      }
      if (!phrase) {
        const duplicate = phrases.find((candidate, index) => Boolean(candidate.propId) && phrases.findIndex((other) => other.propId === candidate.propId) < index);
        phrase = duplicate || phrases.find((candidate) => Boolean(candidate.propId) && !requiredPropIds.has(candidate.propId));
      }
      if (phrase) {
        const roleName = director.roles.find((role) => role.id === prop.ownerRoleId)?.name || prop.ownerRoleId;
        phrase.actorRoleId = prop.ownerRoleId;
        phrase.propId = prop.id;
        phrase.action = `${roleName}\u64CD\u6301${prop.name}\uFF0C\u5B8C\u6210\u672C\u5E55\u5173\u952E\u52A8\u4F5C\uFF1B${phrase.action}`;
      }
    });
    phrases.forEach((phrase) => {
      const role = director.roles.find((candidate) => candidate.id === phrase.actorRoleId);
      if (!role || !scene.cast.some((entry) => entry.roleId === phrase.actorRoleId)) return;
      const prop = phrase.propId ? director.props.find((candidate) => candidate.id === phrase.propId) : void 0;
      if (prop && prop.ownerRoleId === phrase.actorRoleId && prop.attachTo !== "stage") addReadableTrack(phrase.actorRoleId, prop.attachTo, 1.2);
      if (!motionTracks.some((track) => track.roleId === phrase.actorRoleId)) addReadableTrack(phrase.actorRoleId, readableJoint(phrase.actorRoleId, phrase.action));
    });
    return { ...motion, tracks: motionTracks, propTracks: motionPropTracks, performance: { ...motion.performance, phrases } };
  };
  await reportPhase?.(`\u6B63\u5728\u7F16\u6392${director.scenes.length}\u5E55\u76AE\u5F71\u52A8\u4F5C`);
  const motions = await mapWithConcurrency(director.scenes, 8, async (scene, index) => {
    const motionPath = directorPath ? `${directorPath}.${index}.direct-joint-v35.json` : void 0;
    const roleIds2 = new Set(scene.cast.map((entry) => entry.roleId));
    const sceneRoles = director.roles.filter((role) => roleIds2.has(role.id));
    const sceneProps = director.props.filter((prop) => scene.props.includes(prop.id));
    const motionInput = `\u53EA\u7F16\u6392\u7B2C ${index + 1}/${director.scenes.length} \u5E55\u7684\u52A8\u4F5C\uFF1A
${JSON.stringify({ title: scene.title, durationHint: scene.duration, plain: scene.plain, beats: scene.beats, effect: scene.effect, setting: director.settings.find((setting) => setting.id === scene.settingId), previousScene: index ? { title: director.scenes[index - 1].title, settingId: director.scenes[index - 1].settingId, cast: director.scenes[index - 1].cast, lastBeat: director.scenes[index - 1].beats.at(-1) } : null, nextScene: director.scenes[index + 1] ? { title: director.scenes[index + 1].title, settingId: director.scenes[index + 1].settingId, firstBeat: director.scenes[index + 1].beats[0] } : null, cast: scene.cast, roles: sceneRoles.map(({ id, name, rig, silhouette }) => ({ id, name, rig, silhouette })), props: sceneProps.map(({ id, name, ownerRoleId, attachTo }) => ({ id, name, ownerRoleId, attachTo })) })}`;
    let motion;
    try {
      if (!motionPath) throw new Error("no cache");
      motion = stabilizeDirectMotionPropBindings(scene, normalizeDirectSceneMotion(scene, JSON.parse(await readFile3(motionPath, "utf8")), director.roles));
      if (!inspectDirectSceneMotion(scene, director.roles, director.props, motion).passed) throw new Error("invalid direct motion cache");
    } catch {
      motion = stabilizeDirectMotionPropBindings(scene, normalizeDirectSceneMotion(scene, await requestJson(directMotionSystem, motionInput, shadowSceneMotionSchema, `shadow_direct_joint_motion_${index + 1}`, 3e5, SHADOW_DIRECTOR_REASONING_EFFORT, actionModel, 12e3, 1), director.roles));
      let audit = inspectDirectSceneMotion(scene, director.roles, director.props, motion);
      if (!audit.passed) {
        motion = stabilizeDirectMotionPropBindings(scene, normalizeDirectSceneMotion(scene, continuityMotion(scene), director.roles));
      }
      if (motionPath) await Promise.all([
        writeFile3(motionPath, JSON.stringify(motion), "utf8"),
        writeFile3(`${motionPath}.audit.json`, JSON.stringify(audit, null, 2), "utf8")
      ]);
    }
    if (!motion) throw new Error(`\u7B2C ${index + 1} \u5E55\u6CA1\u6709\u751F\u6210\u76F4\u63A5\u5173\u8282\u52A8\u4F5C`);
    return motion;
  });
  const roleCandidates = director.roles.map((role) => role.id);
  const rigCacheKey = directorPath?.match(/([a-f0-9]{24})\.director-/)?.[1] || createHash2("sha256").update(JSON.stringify(compactDirectorSource)).digest("hex").slice(0, 24);
  await reportPhase?.("\u52A8\u4F5C\u5B89\u6392\u5DF2\u5C31\u7EEA\uFF0C\u6B63\u5728\u51C6\u5907\u5B8C\u6574\u4EBA\u7269\u9AA8\u67B6", "rigging");
  const stageRigs = await compilePuppetManifests(director, rigCacheKey);
  const contactAnchors = Object.values(stageRigs).map((rig) => ({ roleId: rig.roleId, name: rig.roleName, anchors: ["body", ...rig.propAnchors.map((anchor) => anchor.id)] }));
  const contactInput = { roles: contactAnchors, scenes: director.scenes.map((scene, sceneIndex) => ({ sceneIndex, title: scene.title, cast: scene.cast.map(({ roleId }) => roleId), plain: scene.plain, beats: scene.beats, actions: motions[sceneIndex].performance.phrases.map(({ at, action }) => ({ at, action })) })) };
  const contactHash = createHash2("sha256").update(JSON.stringify(contactInput)).digest("hex").slice(0, 16);
  const contactPath = directorPath ? `${directorPath}.contacts-${contactHash}.v1.json` : void 0;
  const validateContacts = (plan) => {
    const indexes = new Set(plan.scenes.map((scene) => scene.sceneIndex));
    if (plan.scenes.length !== director.scenes.length || indexes.size !== director.scenes.length) throw new Error("\u63A5\u89E6\u5173\u7CFB\u6CA1\u6709\u9010\u5E55\u8986\u76D6");
    for (const entry of plan.scenes) {
      const scene = director.scenes[entry.sceneIndex];
      if (!scene) throw new Error("\u63A5\u89E6\u5173\u7CFB\u5F15\u7528\u4E0D\u5B58\u5728\u7684\u5206\u5E55");
      validateSceneContacts(entry.contacts, scene.cast.map(({ roleId }) => roleId), new Map(contactAnchors.map(({ roleId, anchors }) => [roleId, anchors])));
    }
  };
  let contactPlan;
  try {
    if (!contactPath) throw new Error("no contact cache");
    contactPlan = JSON.parse(await readFile3(contactPath, "utf8"));
    validateContacts(contactPlan);
  } catch {
    contactPlan = { scenes: director.scenes.map((_scene, sceneIndex) => ({ sceneIndex, contacts: [] })) };
  }
  const settingCandidates = director.settings.map((setting) => setting.id);
  const propCandidates = director.props.map((prop) => prop.id);
  const blueprint = upgradeShadowPerformance({
    ...director,
    stageDirectionVersion: STAGE_DIRECTION_VERSION,
    storyDirectionVersion: MICRO_STORY_VERSION,
    storyTreatment: directorFoundation?.storyTreatment,
    heritage: {
      school: "\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u8868\u6F14\u8BED\u6C47\u53C2\u8003",
      basis: ["\u900F\u5149\u5F71\u7A97", "\u4E09\u7B7E\u64CD\u7EB5\u4E0E\u591A\u5173\u8282\u5F71\u4EBA", "\u5FF5\u767D\u548C\u5668\u4E50\u540C\u573A", "\u53F0\u53E3\u51FA\u5165", "\u9523\u9F13\u70B9\u50AC\u52A8\u52A8\u4F5C", "\u4EAE\u76F8\u5B9A\u683C"],
      boundary: "\u6570\u5B57\u6392\u6F14\u53C2\u8003\u975E\u9057\u8868\u6F14\u8BED\u6C47\uFF0C\u4E0D\u5192\u5145\u4F20\u627F\u4EBA\u73B0\u573A\u6F14\u51FA\u6216\u771F\u5B9E\u7897\u7897\u8154\u5F55\u97F3\u3002"
    },
    props: director.props.map((prop) => ({ ...prop, ownerRoleId: prop.ownerRoleId === "stage" ? "stage" : canonicalShadowId(prop.ownerRoleId, roleCandidates) })),
    scenes: director.scenes.map((scene, index) => ({
      ...scene,
      ...motions[index],
      contacts: contactPlan.scenes.find((entry) => entry.sceneIndex === index).contacts,
      duration: motions[index].duration,
      stageEffects: motions[index].stageEffects.filter((effect) => effect.kind !== "impact").map((effect) => {
        const start = Math.max(0, Math.min(0.9, Number.isFinite(effect.start) ? effect.start : 0));
        const end = Math.max(start + 0.08, Math.min(1, Number.isFinite(effect.end) ? effect.end : start + 0.18));
        return { ...effect, start, end };
      }),
      settingId: canonicalShadowId(scene.settingId, settingCandidates),
      speaker: canonicalShadowSpeaker(scene.speaker, director.roles),
      cast: scene.cast.map((entry) => ({ ...entry, roleId: canonicalShadowId(entry.roleId, roleCandidates) })),
      props: scene.props.map((id) => canonicalShadowId(id, propCandidates)),
      tracks: motions[index].tracks.map((track) => ({ ...track, roleId: canonicalShadowId(track.roleId, roleCandidates) })),
      propTracks: motions[index].propTracks.map((track) => ({ ...track, propId: canonicalShadowId(track.propId, propCandidates) }))
    }))
  });
  assertShadowBlueprintIntegrity(blueprint);
  return blueprint;
}
function imageExtension(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
  if (bytes[0] === 255 && bytes[1] === 216) return "jpg";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF") return "webp";
  return "png";
}
async function shadowStageLayers(key, settingId, compositeUrl) {
  const auditPath = join4(shadowCacheDirectory, `${key}.stage-audit.json`);
  const layerPaths = {
    far: join4(shadowAssetDirectory, `${key}.stage-far.png`),
    mid: join4(shadowAssetDirectory, `${key}.stage-mid.png`),
    foreground: join4(shadowAssetDirectory, `${key}.stage-foreground.png`)
  };
  const layerUrls = {
    far: publicPath(`/generated/shadow/${key}.stage-far.png`),
    mid: publicPath(`/generated/shadow/${key}.stage-mid.png`),
    foreground: publicPath(`/generated/shadow/${key}.stage-foreground.png`)
  };
  try {
    const [audit] = await Promise.all([
      readFile3(auditPath, "utf8").then((value) => JSON.parse(value)),
      ...Object.values(layerPaths).map((path) => access2(path))
    ]);
    if (audit.passed) return { compositeUrl, layers: layerUrls, audit };
  } catch {
  }
  let source;
  for (const extension of ["png", "jpg", "webp"]) {
    try {
      source = await readFile3(join4(shadowAssetDirectory, `${key}.${extension}`));
      break;
    } catch {
    }
  }
  if (!source) throw new Error(`\u821E\u53F0 ${settingId} \u7F3A\u5C11\u53EF\u5206\u5C42\u7684\u5408\u6210\u80CC\u666F`);
  const rendered = await renderStageLayers(source).catch(async () => {
    const image = await sharp5(source).resize(1536, 864).png().toBuffer();
    const empty = await sharp5({ create: { width: 1536, height: 864, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
    return { layers: { far: image, mid: empty, foreground: empty }, audit: { schemaVersion: "1.0.0", passed: false, width: 1536, height: 864, coverage: { far: 1, mid: 0, foreground: 0 }, farIntrusionInActorZone: 0, issues: ["\u6CBF\u7528\u5B8C\u6574\u80CC\u666F\uFF0C\u672A\u62C6\u5206\u666F\u5C42"] } };
  });
  await mkdir3(shadowCacheDirectory, { recursive: true });
  await Promise.all([
    writeFile3(layerPaths.far, rendered.layers.far),
    writeFile3(layerPaths.mid, rendered.layers.mid),
    writeFile3(layerPaths.foreground, rendered.layers.foreground),
    writeFile3(auditPath, JSON.stringify(rendered.audit, null, 2), "utf8")
  ]);
  return { compositeUrl, layers: layerUrls, audit: rendered.audit };
}
async function withShadowImageSlot(producer) {
  if (activeShadowImages >= maxConcurrentShadowImages) {
    await new Promise((resolve) => shadowImageWaiters.push(resolve));
  }
  activeShadowImages += 1;
  try {
    return await producer();
  } finally {
    activeShadowImages -= 1;
    shadowImageWaiters.shift()?.();
  }
}
async function callShadowImage(prompt, size, referencePaths, transparent = false, rawOutputPath, modelOverride) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = modelOverride || process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2";
  const quality = process.env.DIANJING_SHADOW_IMAGE_QUALITY?.trim() || "high";
  const imagePrompt = transparent ? `${prompt.replace(/背景(?:必须)?完全透明/g, "\u80CC\u666F\u4E3A\u7EAF\u54C1\u7EA2\u8272\uFF08#FF00FF\uFF09")}
\u4EA4\u4ED8\u65F6\u4F7F\u7528\u5747\u5300\u7EAF\u54C1\u7EA2\u8272 #FF00FF \u80CC\u666F\uFF0C\u7531\u7A0B\u5E8F\u53EA\u62A0\u9664\u6B64\u8272\uFF1B\u89D2\u8272\u548C\u9542\u7A7A\u4EE5\u5916\u7684\u76AE\u6599\u4E0D\u5F97\u4F7F\u7528\u6B64\u8272\u3002\u4FDD\u7559\u5B8C\u6574\u5934\u3001\u811A\u548C\u80A2\u4F53\uFF0C\u56DB\u5468\u7559\u8FB9\uFF1B\u4E0D\u8981\u7ED8\u5236\u68CB\u76D8\u683C\u3001\u767D\u8272\u63CF\u8FB9\u6216\u6295\u5F71\u3002` : prompt;
  return withShadowImageSlot(async () => {
    const normalizedReferencePaths = referencePaths ? Array.isArray(referencePaths) ? referencePaths : [referencePaths] : [];
    const referenceBytes = await Promise.all(normalizedReferencePaths.map((path) => readFile3(path)));
    let lastError;
    for (let transportAttempt = 0; transportAttempt < 1; transportAttempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15e4);
      try {
        const response = normalizedReferencePaths.length ? await (async () => {
          const form = new FormData();
          form.append("model", model);
          form.append("prompt", imagePrompt);
          form.append("size", size);
          form.append("quality", quality);
          form.append("output_format", "png");
          form.append("background", "opaque");
          form.append("input_fidelity", "high");
          const fieldName = normalizedReferencePaths.length > 1 ? "image[]" : "image";
          referenceBytes.forEach((bytes2, index) => form.append(fieldName, new Blob([new Uint8Array(bytes2)], { type: "image/png" }), `shadow-reference-${index + 1}.png`));
          return fetchAIResponse(`${baseUrl}/images/edits`, { method: "POST", headers: { authorization: `Bearer ${apiKey}` }, body: form, signal: controller.signal });
        })() : await fetchAIResponse(`${baseUrl}/images/generations`, { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ model, prompt: imagePrompt, n: 1, size, quality, output_format: "png", background: "opaque" }), signal: controller.signal });
        if (!response.ok) throw new Error(`\u76AE\u5F71\u751F\u56FE\u670D\u52A1\u8FD4\u56DE ${response.status}`);
        const payload = await response.json();
        if (payload.error) throw new Error(payload.error.message || "\u76AE\u5F71\u8D44\u4EA7\u751F\u6210\u5931\u8D25");
        const encoded = payload.data?.[0]?.b64_json;
        if (!encoded) throw new Error("\u76AE\u5F71\u751F\u56FE\u670D\u52A1\u6CA1\u6709\u8FD4\u56DE\u56FE\u50CF");
        const bytes = Buffer.from(encoded, "base64");
        if (rawOutputPath) await writeFile3(rawOutputPath, bytes);
        return transparent ? removeShadowMatte(bytes) : bytes;
      } catch (error) {
        lastError = error;
        if (!isTransientAITransportFailure(error) || transportAttempt === 0) throw error;
        await new Promise((resolve) => setTimeout(resolve, 850 * (transportAttempt + 1)));
      } finally {
        clearTimeout(timeout);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("\u76AE\u5F71\u751F\u56FE\u670D\u52A1\u6CA1\u6709\u5B8C\u6210\u8BF7\u6C42");
  });
}
async function compactVisionImage(bytes, maxEdge = 1024) {
  const compact = await sharp5(bytes).resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true }).webp({ quality: 78, alphaQuality: 82, effort: 3 }).toBuffer();
  return { mime: "image/webp", base64: compact.toString("base64") };
}
async function auditedShadowAsset(key, kind, name, producer, fallbackDirection = "") {
  await mkdir3(shadowAssetDirectory, { recursive: true });
  await mkdir3(shadowCacheDirectory, { recursive: true });
  const auditPath = join4(shadowCacheDirectory, `${key}.${kind}-visual-audit.json`);
  const audit = { passed: false, styleScore: 0, isolationScore: 0, usabilityScore: 0, issues: [], correction: "", acceptance: "playable", warnings: ["\u5DF2\u68C0\u67E5\u56FE\u50CF\u53EF\u89E3\u7801\uFF1B\u672A\u4EE5\u6A21\u578B\u8BC4\u5206\u963B\u585E\u4EA4\u4ED8\u3002"] };
  for (const extension2 of ["png", "jpg", "webp"]) {
    try {
      const bytes2 = await readFile3(join4(shadowAssetDirectory, `${key}.${extension2}`));
      await sharp5(bytes2).stats();
      const saved = await readFile3(auditPath, "utf8").then((text2) => JSON.parse(text2)).catch(() => audit);
      return { url: publicPath(`/generated/shadow/${key}.${extension2}`), audit: saved, cached: true };
    } catch {
    }
  }
  let bytes, cached = false;
  for (let attempt = 3; attempt >= 1 && !bytes; attempt--) {
    try {
      const candidate = await readFile3(join4(shadowCacheDirectory, `${key}.${kind}-rejected-${attempt}.png`));
      await sharp5(candidate).stats();
      bytes = candidate;
      cached = true;
      audit.warnings?.push("\u6CBF\u7528\u5DF2\u751F\u6210\u7684\u53EF\u7528\u753B\u9762\uFF0C\u4FDD\u7559\u539F\u6709\u8D28\u91CF\u610F\u89C1\u3002");
    } catch {
    }
  }
  if (!bytes) {
    try {
      bytes = await producer("", void 0, 0);
      await sharp5(bytes).stats();
    } catch {
      bytes = await basicShadowImage(kind, name, fallbackDirection);
      audit.acceptance = "basic-artwork";
      audit.warnings?.push("\u56FE\u50CF\u670D\u52A1\u672A\u5B8C\u6210\uFF0C\u4F7F\u7528\u672C\u5730\u57FA\u7840\u753B\u9762\u7EE7\u7EED\u6F14\u51FA\u3002");
    }
  }
  const extension = imageExtension(bytes);
  await Promise.all([writeFile3(join4(shadowAssetDirectory, `${key}.${extension}`), bytes), writeFile3(auditPath, JSON.stringify(audit), "utf8")]);
  return { url: publicPath(`/generated/shadow/${key}.${extension}`), audit, cached };
}
var shadowSkinQueue = Promise.resolve();
async function prepareShadowSkin(bytes, manifest) {
  const original = await constrainSkinToRig(bytes, manifest);
  if (original.audit.passed) return original;
  const fitted = await alignSkinToRig(bytes, manifest);
  if (!fitted.alignment) return original;
  const result = await constrainSkinToRig(fitted.bytes, manifest);
  return { ...result, audit: { ...result.audit, skinAlignment: fitted.alignment } };
}
function shadowSkinAsset(...args) {
  const result = shadowSkinQueue.then(() => buildShadowSkinAsset(...args));
  shadowSkinQueue = result.then(() => void 0, () => void 0);
  return result;
}
async function buildShadowSkinAsset(key, prompt, size, rigPath, role, puppetManifest) {
  await mkdir3(shadowAssetDirectory, { recursive: true });
  await mkdir3(shadowCacheDirectory, { recursive: true });
  const auditPath = join4(shadowCacheDirectory, `${key}.skin-audit.json`);
  const deliveryRigPath = join4(shadowCacheDirectory, `${key}.delivery-rig.json`);
  try {
    const savedRig = JSON.parse(await readFile3(deliveryRigPath, "utf8"));
    if (savedRig.roleId === role.id && (await validatePuppetManifestGeometry(savedRig)).passed) Object.assign(puppetManifest, savedRig);
  } catch {
  }
  let bytes, cached = false;
  const audit = { passed: false, visualScore: 0, silhouetteScore: 0, anatomyScore: 0, alignmentScore: 0, issues: [], correction: "", reviewPolicy: "delivery-first-no-visual-review", acceptance: "playable", warnings: [] };
  for (const suffix of [".png", ".jpg", ".webp", ".skin-rejected-3.png", ".skin-rejected-2.png", ".skin-rejected-1.png", ".skin-source-1.png"]) {
    try {
      const candidate = await readFile3(join4(suffix.startsWith(".skin-") ? shadowCacheDirectory : shadowAssetDirectory, key + suffix));
      const stats = await sharp5(candidate).stats();
      if (stats.channels.every((channel) => channel.max === 0)) continue;
      bytes = candidate;
      cached = true;
      break;
    } catch {
    }
  }
  if (!bytes) {
    try {
      bytes = await callShadowImage(prompt, size, puppetManifest.templateId === "whole-body-continuity-v1" ? void 0 : rigPath, true, join4(shadowCacheDirectory, `${key}.skin-source-1.png`));
      await sharp5(bytes).stats();
    } catch {
      bytes = await basicShadowImage("role", role.name, role.identity, puppetManifest);
      audit.acceptance = "basic-artwork";
      audit.warnings?.push("\u56FE\u50CF\u670D\u52A1\u672A\u5B8C\u6210\uFF0C\u4F7F\u7528\u53EF\u88C5\u914D\u7684\u57FA\u7840\u76AE\u5F71\u3002");
    }
  }
  const normalized = await removeShadowMatte(bytes).catch(() => bytes);
  let finalBytes = normalized;
  let rigAudit;
  if (puppetManifest.templateId !== "whole-body-continuity-v1") {
    const prepared = await prepareShadowSkin(normalized, puppetManifest).catch(() => void 0);
    if (prepared?.audit.passed) {
      finalBytes = prepared.bytes;
      rigAudit = prepared.audit;
    } else {
      audit.warnings?.push(...prepared?.audit.issues || ["\u88C1\u7247\u672A\u5BF9\u9F50"], "\u4FDD\u7559\u5B8C\u6574\u5F71\u4EBA\uFF0C\u4EE5\u6574\u4F53\u79FB\u52A8\u6F14\u51FA\u3002");
      Object.assign(puppetManifest, wholeBodyPuppetManifest(role));
      rigAudit = { schemaVersion: "1.0.0", passed: false, templateId: puppetManifest.templateId, visiblePixelsBeforeMask: 0, visiblePixelsAfterMask: 0, maskPixels: 0, retainedRatio: 1, maskCoverage: 0, issues: audit.warnings || [] };
    }
  } else {
    rigAudit = { schemaVersion: "1.0.0", passed: false, templateId: puppetManifest.templateId, visiblePixelsBeforeMask: 0, visiblePixelsAfterMask: 0, maskPixels: 0, retainedRatio: 1, maskCoverage: 0, issues: ["\u5B8C\u6574\u5F71\u4EBA\u6A21\u5F0F\uFF0C\u4E0D\u505A\u80A2\u4F53\u88C1\u5207\u3002"] };
  }
  finalBytes = await sharp5(finalBytes).resize(puppetManifest.canvas.width, puppetManifest.canvas.height, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await Promise.all([
    writeFile3(join4(shadowAssetDirectory, `${key}.png`), finalBytes),
    writeFile3(auditPath, JSON.stringify(audit), "utf8"),
    writeFile3(deliveryRigPath, JSON.stringify(puppetManifest), "utf8"),
    writeFile3(join4(shadowCacheDirectory, `${key}.rig-audit.json`), JSON.stringify(rigAudit), "utf8")
  ]);
  return { url: publicPath(`/generated/shadow/${key}.png`), audit, rigAudit, cached };
}
function injectDianjingReturn(html) {
  const suiteBasePath = publicBasePath.replace(/\/scene$/, "");
  const returnUrl = process.env.DIANJING_RETURN_URL?.trim() || (suiteBasePath ? `${suiteBasePath}/` : "/");
  const returnHref = `${returnUrl}${returnUrl.includes("?") ? "&" : "?"}returningFrom=shadow&realmDone=shadow`;
  const control = `<a id="dianjing-return" href="${returnHref}" onclick="return window.__DIANJING_RETURN__(event)" aria-label="\u8FD4\u56DE\u4E09\u5883\u5927\u5385">\u2190 \u8FD4\u56DE\u4E09\u5883</a><style>#dianjing-return{position:fixed;z-index:2147483647;top:14px;left:14px;padding:9px 13px;border:1px solid rgba(240,216,170,.38);border-radius:2px;background:rgba(18,9,6,.86);box-shadow:0 8px 28px rgba(0,0,0,.28);color:#f0d8aa;font:12px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.08em;text-decoration:none;backdrop-filter:blur(10px)}#dianjing-return:hover{background:#64251b;color:#fff3d8}@media(max-width:700px){#dianjing-return{top:9px;left:9px;padding:8px 10px;font-size:11px}}</style>`;
  const transitionSkip = `<button id="dianjing-transition-skip" type="button">\u8DF3\u8FC7\u8F6C\u573A</button><style id="dianjing-transition-skip-style">#dianjing-transition-skip{display:none;position:fixed;z-index:2147483647;top:18px;right:22px;border:0;border-bottom:1px solid rgba(238,218,182,.34);padding:7px 1px;color:rgba(244,225,190,.72);background:transparent;cursor:pointer;font:9px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.16em;text-shadow:0 2px 12px #000}html.dianjing-revealing #dianjing-transition-skip,html.dianjing-returning #dianjing-transition-skip{display:block}#dianjing-transition-skip:hover{border-color:#c36b57;color:#fff0d2}@media(max-width:700px){#dianjing-transition-skip{top:12px;right:13px}}</style><script id="dianjing-transition-skip-script">(function(){var b=document.getElementById('dianjing-transition-skip');if(!b)return;var hideAfterReveal=function(){setTimeout(function(){if(!document.documentElement.classList.contains('dianjing-returning'))b.style.display='none'},3300)};if(document.documentElement.dataset.playbackAssetsReady==='1')hideAfterReveal();else addEventListener('dianjing:playback-ready',hideAfterReveal,{once:true});b.addEventListener('click',function(){if(document.documentElement.classList.contains('dianjing-returning')){var target=new URL(${JSON.stringify(returnUrl)},location.href);target.searchParams.set('returningFrom','shadow');target.searchParams.set('realmDone','shadow');location.assign(target.href);return}window.__DIANJING_SKIP_ENTRANCE__=true;document.documentElement.classList.remove('dianjing-revealing','dianjing-ready');b.style.display='none'})})()</script>`;
  const reveal = `<div id="dianjing-entrance-reveal" aria-hidden="true"><span>\u5178\u5883 \xB7 \u63ED\u5E55</span><strong>\u76AE\u5F71\u5883</strong><i></i></div><style>#dianjing-entrance-reveal{display:none}html.dianjing-revealing #dianjing-entrance-reveal{position:fixed;z-index:2147483646;inset:0;display:grid;place-content:center;overflow:hidden;isolation:isolate;background:radial-gradient(circle at 50% 46%,#090806 0,#030303 43%,#000 100%);color:#edddbc;pointer-events:none;animation:dianjing-reveal 3s .08s cubic-bezier(.22,.62,.18,1) both}html.dianjing-revealing #dianjing-entrance-reveal:before{content:"";position:absolute;z-index:0;inset:0;opacity:.13;mix-blend-mode:soft-light;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.82' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.32'/%3E%3C/svg%3E");animation:dianjing-grain .28s steps(2,end) infinite}html.dianjing-revealing #dianjing-entrance-reveal:after{content:"";position:absolute;z-index:0;inset:-12%;background:radial-gradient(circle at 50% 46%,rgba(255,244,215,.14),transparent 33%);animation:dianjing-exposure 3s ease both}#dianjing-entrance-reveal span,#dianjing-entrance-reveal strong,#dianjing-entrance-reveal i{position:relative;z-index:1;justify-self:center}#dianjing-entrance-reveal span{color:rgba(226,193,135,.5);font:10px system-ui;letter-spacing:.42em}#dianjing-entrance-reveal strong{margin:19px 0 22px;font:400 clamp(38px,6vw,72px)/1 "Songti SC","STSong",serif;letter-spacing:.22em}#dianjing-entrance-reveal i{width:76px;height:1px;background:linear-gradient(90deg,transparent,#a53c31,transparent)}@keyframes dianjing-reveal{0%,22%{opacity:1;visibility:visible;filter:brightness(1)}100%{opacity:0;visibility:hidden;filter:brightness(1.35)}}@keyframes dianjing-exposure{0%,20%{opacity:0;transform:scale(.82)}68%{opacity:.9}100%{opacity:0;transform:scale(1.42)}}@keyframes dianjing-grain{0%{transform:translate(0,0) scale(1.02)}33%{transform:translate(-1%,.8%) scale(1.03)}66%{transform:translate(.8%,-1%) scale(1.02)}100%{transform:translate(-.6%,.7%) scale(1.03)}}</style><script>if(new URLSearchParams(location.search).get('entrance')==='1')document.documentElement.classList.add('dianjing-revealing')</script>`;
  const revealArrival = `<style id="dianjing-world-arrive">#dianjing-entrance-reveal>span,#dianjing-entrance-reveal>strong,#dianjing-entrance-reveal>i{display:none}html.dianjing-revealing #dianjing-entrance-reveal{background:#020202}html.dianjing-revealing #dianjing-entrance-reveal:before,html.dianjing-revealing #dianjing-entrance-reveal:after{display:none}html.dianjing-revealing:not(.dianjing-ready) #dianjing-entrance-reveal{display:none!important;animation:none!important}html.dianjing-revealing.dianjing-ready #dianjing-entrance-reveal{display:grid!important;animation:dianjing-reveal 3s .08s cubic-bezier(.22,.62,.18,1) both!important}html.dianjing-revealing.dianjing-ready body>*:not(#dianjing-entrance-reveal):not(#dianjing-return):not(style):not(script){animation:dianjing-focus-in 3s cubic-bezier(.2,.62,.18,1) both}@keyframes dianjing-focus-in{0%{filter:brightness(.28) saturate(.58) blur(9px);opacity:.58}34%{filter:brightness(.46) saturate(.7) blur(6px);opacity:.76}72%{filter:brightness(.82) saturate(.9) blur(1.8px);opacity:.95}100%{filter:brightness(1) saturate(1) blur(0);opacity:1}}</style>`;
  const criticalStyle = `<style id="dianjing-critical-entrance">html.dianjing-revealing,html.dianjing-revealing body{background:#020202!important}html.dianjing-revealing:before{content:"";position:fixed;z-index:2147483647;inset:0;background:#020202;pointer-events:none}html.dianjing-revealing #dianjing-return{opacity:0;pointer-events:none}html.dianjing-revealing.dianjing-ready #dianjing-return{animation:dianjing-return-in .45s 2.75s ease forwards}html.dianjing-revealing.dianjing-ready:before{animation:dianjing-critical-reveal 3s cubic-bezier(.22,.62,.18,1) both}@keyframes dianjing-critical-reveal{0%,22%{opacity:1;visibility:visible}100%{opacity:0;visibility:hidden}}@keyframes dianjing-return-in{to{opacity:1;pointer-events:auto}}</style>`;
  const criticalScript = `<script id="dianjing-critical-script">if(new URLSearchParams(location.search).get('entrance')==='1'){document.documentElement.classList.add('dianjing-revealing');var dianjingRelease=function(){if(document.documentElement.classList.contains('dianjing-ready')||!document.documentElement.classList.contains('dianjing-revealing'))return;document.documentElement.classList.add('dianjing-ready')};if(document.documentElement.dataset.playbackAssetsReady==='1')dianjingRelease();else addEventListener('dianjing:playback-ready',dianjingRelease,{once:true});setTimeout(dianjingRelease,12000)}</script>`;
  const returnMotionUnified = `<style id="dianjing-return-motion">:root{color-scheme:dark;background:#020202}html,body{background:#020202}#dianjing-return-transition{position:fixed;z-index:2147483647;inset:0;overflow:hidden;background:#000;opacity:0;visibility:hidden;pointer-events:all;transition:opacity 1.08s .52s cubic-bezier(.46,0,.2,1),visibility 0s 4.2s}#dianjing-return-transition.closing{opacity:1;visibility:visible}#dianjing-return-transition i{position:absolute;top:50%;left:50%;width:10px;height:10px;border-radius:50%;background:radial-gradient(circle,#fffdf8 0 38%,#faf6ee 70%,#f5f0e6 100%);box-shadow:0 0 18px #fff8;opacity:0;transform:translate(-50%,-50%) scale(.08)}#dianjing-return-transition.blooming i{animation:dianjing-return-bloom 2.4s cubic-bezier(.64,0,.1,1) both}html.dianjing-returning body>*:not(#dianjing-return-transition):not(style):not(script){animation:dianjing-return-out 1.7s cubic-bezier(.52,0,.18,1) both}@keyframes dianjing-return-out{0%{filter:brightness(1) saturate(1) blur(0);opacity:1;transform:scale(1)}24%{filter:brightness(.94) saturate(.94) blur(2px);opacity:1;transform:scale(.996)}58%{filter:brightness(.56) saturate(.68) blur(7px);opacity:.82;transform:scale(.982)}100%{filter:brightness(0) saturate(.18) blur(16px);opacity:0;transform:scale(.94)}}@keyframes dianjing-return-bloom{0%{opacity:0;transform:translate(-50%,-50%) scale(.22)}4%{opacity:1;transform:translate(-50%,-50%) scale(.46)}18%{opacity:1;transform:translate(-50%,-50%) scale(.8)}34%{opacity:1;transform:translate(-50%,-50%) scale(1.9)}50%{opacity:1;transform:translate(-50%,-50%) scale(5)}68%{opacity:1;transform:translate(-50%,-50%) scale(20)}84%{opacity:1;transform:translate(-50%,-50%) scale(95)}100%{opacity:1;transform:translate(-50%,-50%) scale(460);box-shadow:0 0 110px #fffb}}@media(prefers-reduced-motion:reduce){#dianjing-return-transition{transition:none!important}html.dianjing-returning body>*{animation-duration:.01ms!important}}</style><script id="dianjing-return-script">(function(){var clean=function(){document.querySelectorAll('#dianjing-return-transition').forEach(function(node){node.remove()});document.documentElement.classList.remove('dianjing-returning');window.__dianjingReturning=false};addEventListener('pageshow',clean);window.__DIANJING_RETURN__=function(e){e.preventDefault();if(window.__dianjingReturning)return false;window.__dianjingReturning=true;var target=new URL(${JSON.stringify(returnUrl)},location.href);target.searchParams.set('returningFrom','shadow');target.searchParams.set('realmDone','shadow');var navigated=false;var go=function(){if(navigated)return;navigated=true;location.assign(target.href)};if(matchMedia('(prefers-reduced-motion: reduce)').matches){go();return false}var o=document.createElement('div');o.id='dianjing-return-transition';o.innerHTML='<i></i>';document.body.appendChild(o);document.documentElement.classList.add('dianjing-returning');var bloomStarted=false;var beginBloom=function(){if(bloomStarted)return;bloomStarted=true;o.classList.add('blooming');var light=o.querySelector('i');light.addEventListener('animationend',go,{once:true});setTimeout(go,2650)};o.addEventListener('transitionend',function(event){if(event.target===o&&event.propertyName==='opacity')beginBloom()},{once:true});o.getBoundingClientRect();requestAnimationFrame(function(){requestAnimationFrame(function(){o.classList.add('closing')})});setTimeout(beginBloom,1950);return false}})()</script>`;
  const criticalPaint = `<style id="dianjing-critical-paint">:root{color-scheme:dark;background:#020202}html,body{min-height:100%;margin:0;background:#020202}</style>`;
  let output = html;
  output = output.replace(/<style id="dianjing-return-(?:motion|tuning|tuning-v2|tuning-v3)">[\s\S]*?<\/style>/gi, "").replace(/<script id="dianjing-return-(?:script|tuning-script|tuning-script-v2|tuning-script-v3)">[\s\S]*?<\/script>/gi, "").replace(/<style id="dianjing-critical-paint">[\s\S]*?<\/style>/gi, "");
  output = output.replace(/<head([^>]*)>/i, `<head$1>${criticalPaint}${returnMotionUnified}`);
  if (output.includes('id="dianjing-return"')) output = output.replace(/<a id="dianjing-return"[\s\S]*?<\/a>/i, control.match(/<a[\s\S]*?<\/a>/i)?.[0] || control);
  else output = output.replace(/<body([^>]*)>/i, `<body$1>${control}`);
  output = output.replace(/(<a id="dianjing-return"[^>]*href=")[^"]*"/i, `$1${returnHref}"`);
  if (!output.includes('id="dianjing-entrance-reveal"')) output = output.replace(/<body([^>]*)>/i, `<body$1>${reveal}`);
  if (output.includes('id="dianjing-world-arrive"')) output = output.replace(/<style id="dianjing-world-arrive">[\s\S]*?<\/style>/i, revealArrival);
  else output = output.replace(/<body([^>]*)>/i, `<body$1>${revealArrival}`);
  if (output.includes('id="dianjing-critical-entrance"')) output = output.replace(/<style id="dianjing-critical-entrance">[\s\S]*?<\/style>/i, criticalStyle);
  else output = output.replace(/<head([^>]*)>/i, `<head$1>${criticalStyle}`);
  if (output.includes('id="dianjing-critical-script"')) output = output.replace(/<script id="dianjing-critical-script">[\s\S]*?<\/script>/i, criticalScript);
  else output = output.replace(/<head([^>]*)>/i, `<head$1>${criticalScript}`);
  if (!output.includes('id="dianjing-transition-skip"')) output = output.replace(/<body([^>]*)>/i, `<body$1>${transitionSkip}`);
  output = output.replaceAll("z-index:2147483647;inset:0", "z-index:2147483645;inset:0").replace("var dianjingRelease=function(){if(", "var dianjingRelease=function(){if(window.__DIANJING_SKIP_ENTRANCE__||");
  const staticReturnTarget = `new URL(${JSON.stringify(returnUrl)},location.href)`;
  const dynamicReturnTarget = `(function(){var markers=['/generated-shadowplays/','/shadow-experiences/'];for(var i=0;i<markers.length;i+=1){var at=location.pathname.indexOf(markers[i]);if(at>=0)return new URL((location.pathname.slice(0,at)||'')+'/',location.href)}return ${staticReturnTarget}})()`;
  output = output.replaceAll(staticReturnTarget, dynamicReturnTarget);
  const syncReturnLink = `var DIANJING_DYNAMIC_RETURN='dianjing-dynamic-return-v2';var dianjingSyncReturnLink=function(){var link=document.getElementById('dianjing-return');if(!link)return;var target=${dynamicReturnTarget};target.searchParams.set('returningFrom','shadow');target.searchParams.set('realmDone','shadow');link.href=target.href};if(document.readyState==='loading')addEventListener('DOMContentLoaded',dianjingSyncReturnLink,{once:true});else dianjingSyncReturnLink();`;
  output = output.replace('<script id="dianjing-return-script">(function(){', `<script id="dianjing-return-script">(function(){${syncReturnLink}`);
  if (!output.includes('id="dianjing-mobile-return-space"')) output = output.replace(/<head([^>]*)>/i, '<head$1><style id="dianjing-mobile-return-space">@media(max-width:700px){body{padding-top:46px;box-sizing:border-box}}</style>');
  if (!/rel=["'](?:shortcut )?icon["']/i.test(output)) output = output.replace(/<head([^>]*)>/i, '<head$1><link rel="icon" href="data:,">');
  return injectShadowPageRecovery(output);
}
function scopeGeneratedShadowText(value) {
  if (!publicBasePath) return value;
  return value.replace(/(["'])\/generated\/(?=[^"'\s]+\.(?:png|jpe?g|webp|svg|json)(?:[?#][^"'\s]*)?["'])/gi, `$1${publicBasePath}/generated/`);
}
async function shadowMasterHtml() {
  const runtimeVersion = shadowRuntimeVersion(await readFile3(shadowRuntimeMasterPath, "utf8"));
  if (!runtimeVersion) throw new Error("\u76AE\u5F71\u64AD\u653E\u5668\u7F3A\u5C11\u8FD0\u884C\u7248\u672C\u6807\u8BC6");
  return injectDianjingReturn(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="theme-color" content="#130b08" />
  <title>\u5178\u7C4D\u76AE\u5F71\u620F</title>
  <link rel="stylesheet" href="./styles.css?v=${shadowTemplateId}" />
</head>
<body>
  <main class="shell">
    <section class="player">
      <header>
        <div><p id="era"></p><h1 id="title"></h1></div>
        <span id="chapter"></span>
      </header>
      <div class="stage-shell">
        <div class="stage" id="stage" data-scene="0">
          <div class="camera" id="camera">
            <img class="backdrop world" id="world" alt="\u76AE\u5F71\u620F\u821E\u53F0\u80CC\u666F" />
            <img class="stage-layer layer-far" id="worldFar" alt="" aria-hidden="true" />
            <img class="stage-layer layer-mid" id="worldMid" alt="" aria-hidden="true" />
            <div class="paper-texture"></div>
            <div class="sun"></div><div class="moon"></div>
            <div class="cloud c1"></div><div class="cloud c2"></div>
            <div class="dust d1"></div><div class="dust d2"></div><div class="dust d3"></div>
            <div class="light-pool backlight" id="backlight"></div>
            <div class="scenic-depth far"></div>
            <div class="particles" id="particles"></div>
            <div class="prop-layer" id="propLayer"></div>
            <div class="actor-layer" id="actorLayer"></div>
            <img class="stage-layer layer-foreground" id="worldForeground" alt="" aria-hidden="true" />
            <div class="fx-layer" id="fxLayer"></div>
            <div class="scenic-depth near"></div>
          </div>
          <div class="transition" id="transition"><i></i></div>
          <div class="opening" id="opening"><small id="openingEra"></small><strong id="openingTitle"></strong></div>
          <div class="ending" id="ending"><small>\u5C3E\u58F0</small><strong id="endingText"></strong><button id="replay">\u518D\u770B\u4E00\u904D</button></div>
          <div class="frame"></div>
        </div>
      </div>
      <div class="caption" id="caption">
        <small id="kicker"></small>
        <blockquote id="plain" aria-label="\u767D\u8BDD\u53F0\u8BCD"></blockquote>
        <p class="source-citation"><span id="sourceLabel">\u539F\u6587</span><cite id="source"></cite></p>
      </div>
      <footer class="controls">
        <button id="play" aria-label="\u64AD\u653E\u6216\u6682\u505C"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7Z"/></svg><span>\u64AD\u653E</span></button>
        <div class="timeline" id="timeline"><i id="progress"></i></div>
        <time id="time"></time>
        <button id="sound" aria-label="\u5F00\u542F\u6216\u5173\u95ED\u6570\u5B57\u9523\u9F13">\u9523\u9F13\uFF1A\u5173</button>
      </footer>
    </section>
    <nav class="chapters" id="nav"></nav>
  </main>
  <script src="./script.js?v=${shadowTemplateId}&amp;runtime=${runtimeVersion}"></script>
</body>
</html>`);
}
async function shadowMasterStyles() {
  const inherited = await readFile3(shouzhudaituMasterStylesPath, "utf8");
  return `${inherited}

/* \u6570\u636E\u9A71\u52A8\u6BCD\u7248\u9002\u914D\uFF1A\u821E\u53F0\u3001\u6392\u7248\u548C\u64AD\u653E\u6846\u67B6\u76F4\u63A5\u7EE7\u627F\u300A\u5B88\u682A\u5F85\u5154\u300B\u3002 */
.camera{position:absolute!important;z-index:0!important;inset:-2%!important;width:104%;height:104%;transform-origin:50% 55%;will-change:transform}
.camera .world{position:absolute;inset:0;width:100%;height:100%}
.camera .world,.camera .stage-layer{filter:sepia(.32) saturate(1.12) brightness(.86) contrast(1.08)}
.camera .world.is-layered{opacity:0}.camera .stage-layer{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;opacity:0;transition:opacity .35s ease}.camera .stage-layer.is-active{opacity:1}.camera .layer-far{z-index:1;transform:none}.camera .layer-mid{z-index:5;transform:none}.camera .layer-foreground{z-index:5;transform:none}
.camera .actor-layer,.camera .prop-layer,.camera .fx-layer{position:absolute;inset:0}
.camera .actor-layer{z-index:12}.camera .prop-layer{z-index:7}.camera .fx-layer{z-index:18;overflow:hidden;pointer-events:none}
.scenic-depth{position:absolute;inset:0;pointer-events:none}.scenic-depth.far{z-index:2;background:linear-gradient(180deg,rgba(255,224,165,.06),transparent 46%)}.scenic-depth.near{z-index:19;background:linear-gradient(90deg,rgba(30,9,5,.3),transparent 8% 92%,rgba(30,9,5,.3))}
.image-puppet{z-index:12}.image-puppet .name{display:none!important}.story-prop b{display:none!important}
.caption.switch{opacity:0;transform:translateY(8px)}
.caption .source-citation{display:flex;align-items:flex-start;gap:8px}.caption .source-citation span{flex:0 0 auto;padding:1px 5px;border:1px solid rgba(193,165,115,.28);color:rgba(193,165,115,.72);font:9px/1.35 system-ui;letter-spacing:.08em}.caption .source-citation cite{font-style:normal;color:inherit}
.controls #sound{display:flex;white-space:nowrap}.controls button svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.5}
.chapters{grid-template-columns:repeat(var(--chapter-count,6),minmax(108px,1fr))}.chapters button{min-width:0}.chapters button b{font:10px/1 system-ui;color:#9e382d;margin-right:8px}.chapters button span{font-size:11px;letter-spacing:.08em}
.light-pool{pointer-events:none}.stage[data-effect="impact"]{animation:masterShake .38s ease-out}.stage[data-effect="wind"] .cloud{animation:cloud 9s linear infinite alternate}.stage[data-effect="rain"] .particles{background:repeating-linear-gradient(104deg,transparent 0 40px,#d6e3dd44 41px 43px,transparent 44px 70px);animation:masterRain .8s linear infinite}
@keyframes masterShake{30%{transform:translateX(-7px)}60%{transform:translateX(5px)}}@keyframes masterRain{to{background-position:50px 100px}}
@media(max-width:720px){.caption{width:78%}.chapters{grid-template-columns:none}}
.caption{position:relative;left:auto;bottom:auto;width:auto;max-width:none;margin:16px 22px;min-height:86px}
.caption blockquote{max-width:900px}.caption .source-citation{line-height:1.5}
.ending strong{max-width:85%;font-size:clamp(20px,3vw,34px);line-height:1.6;letter-spacing:.04em;overflow-wrap:anywhere}
`;
}
function safeScriptJson(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
async function replaceGeneratedPlayerFile(path, content) {
  const temporary = `${path}.${randomBytes2(6).toString("hex")}.tmp`;
  try {
    await writeFile3(temporary, content, "utf8");
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}
async function compiledShadowMasterScript(blueprint, roleAssets, settingAssets, propAssets, puppetManifests, stageLayers = {}) {
  const runtime = await readFile3(shadowRuntimeMasterPath, "utf8");
  if (blueprint.scenes.some((scene) => scene.cast.length > 0 && scene.tracks.length < 1 || scene.performance.phrases.some((phrase) => phrase.actionId !== "direct-joint-track"))) throw new Error("\u76AE\u5F71\u64AD\u653E\u5668\u53EA\u63A5\u53D7\u5DF2\u660E\u786E\u5199\u597D\u7684\u9010\u5173\u8282\u52A8\u4F5C\uFF0C\u4E0D\u518D\u63A5\u53D7\u52A8\u4F5C\u5E93\u540D\u79F0");
  return `const DATA=${safeScriptJson({ ...blueprint, roleAssets, settingAssets, propAssets, puppetManifests, stageLayers, skeletonWorkflowVersion: SKELETON_WORKFLOW_VERSION })};
const splitRootFacing=${splitRootFacing.toString()};
const reachJointRange=${reachJointRange.toString()};
const sampleReachGoals=${sampleReachGoals.toString()};
const solveReachGroup=${solveReachGroup.toString()};
const solveReachPlacement=${solveReachPlacement.toString()};
const solveTwoBoneReach=${solveTwoBoneReach.toString()};
const rigPartMotionFactor=${rigPartMotionFactor.toString()};
const resolveRigChannelBindings=${resolveRigChannelBindings.toString()};
${runtime}`;
}
function stableShadowStoryId(story) {
  return createHash2("sha256").update([story.query, story.title, story.source].join("\0")).digest("hex").slice(0, 16);
}
function stableShadowContentHash(story) {
  return createHash2("sha256").update(JSON.stringify(stableShadowGenerationIdentity(story))).digest("hex");
}
async function readShadowRegistry() {
  try {
    const registry = JSON.parse(await readFile3(shadowRegistryPath, "utf8"));
    if (registry.schemaVersion === 1 && registry.stories && registry.aliases) return registry;
  } catch {
  }
  return { schemaVersion: 1, stories: {}, aliases: {} };
}
function registerShadowExperience(story, cacheKey, target) {
  const storyId = stableShadowStoryId(story);
  const task = shadowRegistryQueue.then(async () => {
    const registry = await readShadowRegistry();
    const previous = registry.stories[storyId];
    const versions = Array.from(/* @__PURE__ */ new Set([...previous?.versions || [], cacheKey]));
    registry.stories[storyId] = {
      query: story.query,
      title: story.title,
      source: story.source,
      contentHash: stableShadowContentHash(story),
      latest: target,
      versions,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    versions.forEach((version) => {
      registry.aliases[version] = storyId;
    });
    await mkdir3(shadowCacheDirectory, { recursive: true });
    await writeFile3(shadowRegistryPath, JSON.stringify(registry, null, 2), "utf8");
    return publicPath(`/shadow/story/${storyId}/`);
  });
  shadowRegistryQueue = task.then(() => void 0, () => void 0);
  return task;
}
async function resolveStableShadowExperience(storyId) {
  const registry = await readShadowRegistry();
  return registry.stories[storyId];
}
async function resolveShadowVersionAlias(cacheKey) {
  const registry = await readShadowRegistry();
  const storyId = registry.aliases[cacheKey];
  return storyId ? publicPath(`/shadow/story/${storyId}/`) : void 0;
}
function isCurrentShadowBlueprint(blueprint) {
  if (blueprint.stageDirectionVersion !== STAGE_DIRECTION_VERSION) return false;
  if (blueprint.storyDirectionVersion !== MICRO_STORY_VERSION) return false;
  if (!Array.isArray(blueprint.scenes) || blueprint.scenes.length < MICRO_STORY_MIN_SCENES) return false;
  return blueprint.scenes.every(
    (scene) => Number.isFinite(scene.duration) && scene.duration > 0 && Array.isArray(scene.tracks) && (scene.cast.length === 0 || scene.tracks.length > 0) && Array.isArray(scene.performance?.phrases) && (scene.cast.length === 0 || scene.performance.phrases.length >= 1) && scene.performance.phrases.every((phrase) => phrase.actionId === "direct-joint-track")
  );
}
async function resolveReusableShadowExperience(story) {
  const registry = await readShadowRegistry();
  const exact = registry.stories[stableShadowStoryId(story)];
  const candidates = exact?.contentHash === stableShadowContentHash(story) ? [exact] : [];
  for (const entry of candidates) {
    const match = entry.latest.match(/^\/generated-shadowplays\/([a-f0-9]{24})\/index\.html$/);
    if (!match) continue;
    const cacheKey = match[1];
    try {
      const [cached, template, blueprint] = await Promise.all([
        readFile3(join4(shadowCacheDirectory, `${cacheKey}.json`), "utf8").then((value) => JSON.parse(value)),
        readFile3(join4(generatedShadowPlayDirectory, cacheKey, "theatre-template.json"), "utf8").then((value) => JSON.parse(value)),
        readFile3(join4(shadowCacheDirectory, `${cacheKey}.blueprint.json`), "utf8").then((value) => JSON.parse(value)),
        access2(join4(generatedShadowPlayDirectory, cacheKey, "index.html"))
      ]);
      if (template.id !== shadowTemplateId || !isCurrentShadowBlueprint(blueprint) || blueprint.visualStagingVersion !== VISUAL_STAGING_VERSION && blueprint.deliveryPolicy !== "complete-first-v1") continue;
      return { cacheKey, target: entry.latest, cached, currentTemplate: true };
    } catch {
    }
  }
  return void 0;
}
async function optimizedShadowPlaybackAssetUrl(url) {
  const marker = "/generated/shadow/";
  const markerIndex = url.indexOf(marker);
  if (markerIndex < 0 || /\.playback\.webp(?:[?#]|$)/i.test(url)) return url;
  const sourceName = decodeURIComponent(url.slice(markerIndex + marker.length).split(/[?#]/)[0] || "");
  if (!sourceName || sourceName.includes("/") || !/\.(?:png|jpe?g|webp)$/i.test(sourceName)) return url;
  const targetName = sourceName.replace(/\.(?:png|jpe?g|webp)$/i, ".playback.webp");
  const sourcePath = join4(shadowAssetDirectory, sourceName);
  const targetPath = join4(shadowAssetDirectory, targetName);
  try {
    const [sourceInfo, targetInfo] = await Promise.all([stat(sourcePath), stat(targetPath)]);
    if (targetInfo.size >= 5e3 && targetInfo.mtimeMs >= sourceInfo.mtimeMs) return `${url.slice(0, markerIndex + marker.length)}${targetName}`;
  } catch {
  }
  const temporaryPath = `${targetPath}.${randomBytes2(5).toString("hex")}.tmp`;
  try {
    await sharp5(sourcePath).webp({ quality: 82, alphaQuality: 92, effort: 4 }).toFile(temporaryPath);
    await rename(temporaryPath, targetPath);
  } catch {
    await rm(temporaryPath, { force: true }).catch(() => void 0);
    return url;
  }
  return `${url.slice(0, markerIndex + marker.length)}${targetName}`;
}
async function optimizedShadowPlaybackAssetMap(assets) {
  const output = {};
  for (const [id, url] of Object.entries(assets)) output[id] = await optimizedShadowPlaybackAssetUrl(url);
  return output;
}
async function optimizedShadowPlaybackLayers(layers) {
  const output = {};
  for (const [id, bundle] of Object.entries(layers)) {
    output[id] = {
      ...bundle,
      compositeUrl: await optimizedShadowPlaybackAssetUrl(bundle.compositeUrl),
      layers: {
        far: await optimizedShadowPlaybackAssetUrl(bundle.layers.far),
        mid: await optimizedShadowPlaybackAssetUrl(bundle.layers.mid),
        foreground: await optimizedShadowPlaybackAssetUrl(bundle.layers.foreground)
      }
    };
  }
  return output;
}
async function writeStandaloneShadowPlay(cacheKey, blueprint, roleAssets, settingAssets, propAssets, puppetManifests, skinAudits, rigAudits = {}, directorIntegrityAudit, stageLayers = {}, propAudits = {}) {
  blueprint = upgradeShadowPerformance(blueprint);
  const directory = join4(generatedShadowPlayDirectory, cacheKey);
  await mkdir3(directory, { recursive: true });
  const motionContract = createMotionContract(blueprint, puppetManifests);
  const stageManifest = createStageManifest(blueprint.settings, settingAssets, stageLayers);
  const [inheritedStyles, playbackRoleAssets, playbackSettingAssets, playbackPropAssets, playbackStageLayers] = await Promise.all([
    shadowMasterStyles(),
    optimizedShadowPlaybackAssetMap(roleAssets),
    optimizedShadowPlaybackAssetMap(settingAssets),
    optimizedShadowPlaybackAssetMap(propAssets),
    optimizedShadowPlaybackLayers(stageLayers)
  ]);
  const runtimeScript = await compiledShadowMasterScript(blueprint, playbackRoleAssets, playbackSettingAssets, playbackPropAssets, puppetManifests, playbackStageLayers);
  await Promise.all([
    replaceGeneratedPlayerFile(join4(directory, "index.html"), await shadowMasterHtml()),
    replaceGeneratedPlayerFile(join4(directory, "styles.css"), inheritedStyles),
    replaceGeneratedPlayerFile(join4(directory, "script.js"), runtimeScript),
    writeFile3(join4(directory, "blueprint.json"), JSON.stringify(blueprint, null, 2), "utf8"),
    writeFile3(join4(directory, "art-direction.json"), JSON.stringify({ artDirection: blueprint.artDirection, roles: blueprint.roles, settings: blueprint.settings }, null, 2), "utf8"),
    writeFile3(join4(directory, "action-storyboard.json"), JSON.stringify(blueprint.scenes.map(({ title, beats, performance, tracks, propTracks, visualStaging }) => ({ title, beats, performance, tracks, propTracks, visualStaging })), null, 2), "utf8"),
    writeFile3(join4(directory, "visual-staging.json"), JSON.stringify({ version: blueprint.visualStagingVersion, props: blueprint.visualPropGeometry, scenes: blueprint.scenes.map((s) => s.visualStaging) }, null, 2), "utf8"),
    writeFile3(join4(directory, "action-direction.json"), JSON.stringify({ schemaVersion: "4.0.0", ownership: "story-directed-with-local-continuity", policy: "\u6CBF\u7528\u5BFC\u6F14\u5206\u5E55\u548C\u52A8\u4F5C\uFF1B\u670D\u52A1\u672A\u5B8C\u6210\u7684\u90E8\u5206\u4F7F\u7528\u57FA\u7840\u6F14\u6CD5\uFF0C\u5DF2\u5B8C\u6210\u5206\u5E55\u4E0D\u91CD\u505A\u3002\u65F6\u957F\u6309\u5267\u60C5\u548C\u5B57\u5E55\u9700\u8981\u51B3\u5B9A\u3002", scenes: blueprint.scenes.map(({ title, duration, performance, tracks, propTracks }) => ({ title, duration, intent: performance.intent, stagePicture: performance.stagePicture, cues: performance.phrases, tracks, propTracks })) }, null, 2), "utf8"),
    writeFile3(join4(directory, "performance-score.json"), JSON.stringify({ heritage: blueprint.heritage, scenes: blueprint.scenes.map(({ title, duration, performance }) => ({ title, duration, performance })) }, null, 2), "utf8"),
    writeFile3(join4(directory, "stage-effects.json"), JSON.stringify(blueprint.scenes.map(({ title, camera, lighting, transition, stageEffects }) => ({ title, camera, lighting, transition, stageEffects })), null, 2), "utf8"),
    writeFile3(join4(directory, "asset-audits.json"), JSON.stringify(skinAudits, null, 2), "utf8"),
    writeFile3(join4(directory, "rig-audits.json"), JSON.stringify(rigAudits, null, 2), "utf8"),
    writeFile3(join4(directory, "puppet-manifests.json"), JSON.stringify({ schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION, roles: puppetManifests }, null, 2), "utf8"),
    writeFile3(join4(directory, "rig-contract-audits.json"), JSON.stringify(Object.fromEntries(Object.entries(puppetManifests).map(([id, manifest]) => [id, validatePuppetManifest(manifest)])), null, 2), "utf8"),
    writeFile3(join4(directory, "skeleton-generation-guide.json"), JSON.stringify({ schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION, guide: SKELETON_GENERATION_GUIDE, requiredArtifacts: ["manifest", "rig-reference", "three-pose-test", "contract-audit"] }, null, 2), "utf8"),
    writeFile3(join4(directory, "motion-contract.json"), JSON.stringify(motionContract, null, 2), "utf8"),
    writeFile3(join4(directory, "stage-manifest.json"), JSON.stringify(stageManifest, null, 2), "utf8"),
    writeFile3(join4(directory, "stage-audits.json"), JSON.stringify(Object.fromEntries(Object.entries(stageLayers).map(([id, bundle]) => [id, { structural: bundle.audit, visual: bundle.visualAudit }])), null, 2), "utf8"),
    writeFile3(join4(directory, "prop-audits.json"), JSON.stringify(propAudits, null, 2), "utf8"),
    writeFile3(join4(directory, "style-pack.json"), JSON.stringify(HUAXIAN_STYLE_PACK, null, 2), "utf8"),
    writeFile3(join4(directory, "workflow-manifest.json"), JSON.stringify(blueprint.deliveryPolicy === "complete-first-v1" ? {
      schemaVersion: "1.0.0",
      id: SKELETON_WORKFLOW_ID,
      version: SKELETON_WORKFLOW_VERSION,
      cacheKey,
      deliveryPolicy: blueprint.deliveryPolicy,
      reasoningModel: SHADOW_DIRECTOR_MODEL,
      sceneDetailModel: SHADOW_DETAIL_MODEL,
      actionModel: SHADOW_DETAIL_MODEL,
      reasoningEffort: SHADOW_DIRECTOR_REASONING_EFFORT,
      imageModel: process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2",
      actionOwnership: "story-directed-with-local-continuity",
      actionFallback: "basic-motion-per-scene",
      qualityPolicy: {
        fallback: "local-per-asset",
        sourceAuthority: "\u7528\u6237\u786E\u8BA4\u7684\u5B8C\u6574\u539F\u5178\u4E3A\u6545\u4E8B\u4F9D\u636E\uFF1B\u6269\u5199\u4E0E\u539F\u6587\u5206\u522B\u6807\u6CE8\u3002",
        failedAsset: "reuse-decodable-image-or-local-basic-artwork",
        skeletonAuthority: "\u6CBF\u7528\u53EF\u7528\u9AA8\u67B6\uFF1B\u7279\u6B8A\u89D2\u8272\u6216\u88C1\u7247\u5BF9\u9F50\u5931\u8D25\u65F6\u4FDD\u7559\u5B8C\u6574\u5F71\u4EBA\u3002",
        motionAuthority: "\u6CBF\u7528\u53EF\u7528\u7684\u5BFC\u6F14\u52A8\u4F5C\uFF1B\u7F3A\u5931\u6216\u4E0D\u53EF\u6267\u884C\u7684\u5355\u5E55\u4F7F\u7528\u57FA\u7840\u6F14\u6CD5\u3002",
        visualReview: "not-a-delivery-gate",
        evidence: "\u5907\u7528\u7D20\u6750\u548C\u672A\u7ECF\u89C6\u89C9\u8BC4\u5BA1\u7684\u7ED3\u679C\u5982\u5B9E\u6807\u8BB0\uFF0C\u4E0D\u5199\u6210\u8BC4\u5206\u901A\u8FC7\u3002"
      },
      stages: ["confirmed-canonical-source", "story-and-scenes-with-local-continuity", "cached-or-prebuilt-or-whole-body-rig", "bounded-image-generation-with-local-fallback", "preserve-complete-silhouette", "reuse-staging-or-deliver-director-motion", "standalone-player"]
    } : { schemaVersion: "1.0.0", id: SKELETON_WORKFLOW_ID, version: SKELETON_WORKFLOW_VERSION, cacheKey, reasoningModel: SHADOW_DIRECTOR_MODEL, sceneDetailModel: SHADOW_DETAIL_MODEL, actionModel: SHADOW_DETAIL_MODEL, reasoningEffort: SHADOW_DIRECTOR_REASONING_EFFORT, imageModel: process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2", actionOwnership: "model-generated-explicit-joint-choreography", actionFallback: "disabled-for-new-generation", qualityPolicy: { fallback: "disabled", sourceAuthority: "\u7EDF\u4E00\u539F\u5178\u8BC6\u522B\u8FD4\u56DE\u7684 sourceResolution.canonicalText \u8D1F\u8D23\u5B8C\u6574\u76F8\u5173\u539F\u6587\u4E0E\u786C\u4E8B\u5B9E\uFF1BnarrativeSpine \u8D1F\u8D23\u786E\u4FDD\u524D\u60C5\u3001\u6B63\u620F\u3001\u5C3E\u58F0\u4E09\u6BB5\u9F50\u5168\uFF1BselectedFocusExcerpt \u4E0D\u5F97\u5F53\u6210\u5168\u5267\u8FB9\u754C\u3002", failedAsset: "silhouette-registration-then-image-repair", skeletonAuthority: `\u5E38\u89C4\u89D2\u8272\u76F4\u63A5\u9009\u62E9\u9884\u5236 SVG \u5206\u7C7B\u9AA8\u67B6\uFF1B\u5176\u4ED6\u52A8\u7269\u6216\u7279\u6B8A\u8EAB\u4F53\u89D2\u8272\u7531 ${SHADOW_DETAIL_MODEL} \u751F\u6210\u4E13\u5C5E SVG\u3002\u56FE\u7247\u6A21\u578B\u4E0D\u53C2\u4E0E\u9AA8\u67B6\u751F\u6210\u3002`, skinReferenceOrder: ["selected-prebuilt-category-or-exceptional-rig-only"], stageReferenceOrder: ["story-specific-prompt-only"], propReferenceOrder: ["story-specific-prompt-only"], geometryAuthority: "\u5F53\u524D\u89D2\u8272\u6700\u7EC8 SVG \u9AA8\u67B6\u662F\u552F\u4E00\u51E0\u4F55\u771F\u503C\uFF1B\u76AE\u6599\u53EA\u8D1F\u8D23\u89D2\u8272\u8EAB\u4EFD\u3001\u51A0\u5E3D\u3001\u8896\u578B\u3001\u8863\u6446\u3001\u8138\u8C31\u3001\u96D5\u82B1\u548C\u914D\u8272\uFF0C\u4E0D\u5F97\u79FB\u52A8\u5173\u8282\u3002", motionAuthority: "\u52A8\u4F5C\u6A21\u578B\u9010\u5E55\u76F4\u63A5\u8F93\u51FA actorRoleId\u3001joint\u3001propId \u548C 0\u20141 \u5B8C\u6574\u8F68\u8FF9\uFF1B\u64AD\u653E\u5668\u53EA\u6267\u884C\uFF0C\u4E0D\u518D\u63A8\u65AD\u3002", motionTiming: "\u9884\u5907\u2014\u53D1\u529B\u2014\u505C\u987F\u2014\u6536\u52BF\uFF1B7 \u79D2\u4EC5\u4F5C\u53C2\u8003\uFF0C\u65F6\u957F\u6309\u5267\u60C5\u52A8\u4F5C\u590D\u6742\u5EA6\u51B3\u5B9A\u3002", rejectedReferenceReuse: "\u89D2\u8272\u5931\u8D25\u5019\u9009\u53EF\u5148\u505A\u4FDD\u7559\u5B8C\u6574\u8F6E\u5ED3\u7684\u6574\u4F53\u5BF9\u9F50\uFF0C\u518D\u7ECF\u88C5\u914D\u548C\u89C6\u89C9\u9A8C\u6536\uFF1B\u9700\u8981\u751F\u56FE\u8FD4\u4FEE\u65F6\u4ECD\u7528\u539F\u9AA8\u67B6\u53C2\u8003\u3002" }, stages: ["read-complete-canonical-text-from-source-resolution", "story-index-with-stable-ids", "parallel-role-and-world-entities", "parallel-per-scene-director-detail", "deterministic-story-arc-and-citation-audit", "role-shape-brief", "select-prebuilt-svg-rig-category", "exception-detection-other-animal-or-special-body", "exceptional-model-svg-rig-only-when-needed", "rig-contract-audit", "rig-reference-render", "pre-skin-three-pose-test", "single-rig-reference-skin-edit", "skin-generation", "deterministic-mask", "post-skin-three-pose-test", "skin-and-rig-audit", "stage-prompt-generation", "stage-visual-repair", "stage-composite", "stage-layer-split", "stage-layer-audit", "prop-prompt-generation", "prop-visual-repair", "parallel-per-scene-direct-joint-choreography", "explicit-actor-joint-prop-gate", "readable-pose-holds", "click-to-replay-same-tracks", "motion-contract", "manifest-driven-runtime", "standalone-player"] }, null, 2), "utf8"),
    ...directorIntegrityAudit ? [writeFile3(join4(directory, "director-integrity.json"), JSON.stringify(directorIntegrityAudit, null, 2), "utf8")] : [],
    writeFile3(join4(directory, "theatre-template.json"), JSON.stringify({ id: shadowTemplateId, inheritedFrom: "shouzhudaitu-shadowplay", heritageReference: blueprint.heritage, inherited: ["shell", "stage-frame", "typography", "caption", "environment-motion", "transition", "timeline", "chapters", "pointer-parallax", "playback-lifecycle", "exact-svg-clip-paths", "prebuilt-category-joint-pivots", "exceptional-rig-only-for-other-animal-or-missing-limb", "canonical-text-before-director", "parallel-direct-joint-choreography", "explicit-actor-selection", "explicit-limb-selection", "explicit-prop-binding", "prepare-act-hold-recover", "story-specific-duration", "narration-led-performance", "click-to-replay-same-tracks", "true-parent-child-limb-hierarchy", "hand-carried-prop-kinematics", "layered-percussion-synthesis", "audio-only-percussion-no-visual-pulse", "entrance-exit-grammar", "crowd-aware-stage-composition", "unclipped-prop-joint-layer", "key-prop-emphasis"] }, null, 2), "utf8")
  ]);
  return `/generated-shadowplays/${cacheKey}/index.html`;
}
async function upgradeGeneratedShadowPlay(cacheKey) {
  const directory = join4(generatedShadowPlayDirectory, cacheKey);
  let currentTemplate = false;
  try {
    const template = JSON.parse(await readFile3(join4(directory, "theatre-template.json"), "utf8"));
    currentTemplate = template.id === shadowTemplateId;
  } catch {
  }
  const [blueprint, script, indexHtml, skinAudits] = await Promise.all([
    readFile3(join4(shadowCacheDirectory, `${cacheKey}.blueprint.json`), "utf8").then((value) => JSON.parse(value)),
    readFile3(join4(directory, "script.js"), "utf8"),
    readFile3(join4(directory, "index.html"), "utf8"),
    readFile3(join4(directory, "asset-audits.json"), "utf8").then((value) => JSON.parse(value))
  ]);
  const prefix = "const DATA=", dataStart = script.indexOf(prefix), boundary = script.indexOf(";\n", dataStart);
  if (dataStart < 0 || boundary < dataStart + prefix.length) throw new Error("\u65E7\u76AE\u5F71\u9875\u7F3A\u5C11\u53EF\u8FC1\u79FB\u7684\u6570\u636E\u5305");
  const data = JSON.parse(script.slice(dataStart + prefix.length, boundary));
  const upgraded = upgradeShadowPerformance(blueprint);
  const captionsChanged = upgraded.scenes.some((scene, index) => scene.plain !== blueprint.scenes[index]?.plain);
  const embeddedCaptionsChanged = upgraded.scenes.some((scene, index) => scene.plain !== data.scenes?.[index]?.plain);
  const playerShellChanged = !indexHtml.includes(`script.js?v=${shadowTemplateId}`) || !indexHtml.includes(`styles.css?v=${shadowTemplateId}`);
  const runtimeVersion = shadowRuntimeVersion(await readFile3(shadowRuntimeMasterPath, "utf8"));
  if (!runtimeVersion) throw new Error("\u76AE\u5F71\u64AD\u653E\u5668\u7F3A\u5C11\u8FD0\u884C\u7248\u672C\u6807\u8BC6");
  const playerRuntimeChanged = shadowRuntimeVersion(script) !== runtimeVersion || !indexHtml.includes(`runtime=${runtimeVersion}`);
  const returnProtocolChanged = !indexHtml.includes("realmDone=shadow") || !indexHtml.includes("searchParams.set('realmDone','shadow')") || !indexHtml.includes("dianjing-dynamic-return-v2");
  if (!indexHtml.includes('id="dianjing-player-recovery-script"')) {
    await writeFile3(join4(directory, "index.html"), injectDianjingReturn(indexHtml), "utf8");
  }
  if (currentTemplate && !captionsChanged && !embeddedCaptionsChanged && !playerShellChanged && !playerRuntimeChanged && !returnProtocolChanged) return;
  const puppetManifests = data.puppetManifests || createLegacyPuppetManifests(upgraded.roles);
  const [rigAudits, directorIntegrityAudit, propAudits] = await Promise.all([
    readFile3(join4(directory, "rig-audits.json"), "utf8").then((value) => JSON.parse(value)).catch(() => ({})),
    readFile3(join4(directory, "director-integrity.json"), "utf8").then((value) => JSON.parse(value)).catch(() => void 0),
    readFile3(join4(directory, "prop-audits.json"), "utf8").then((value) => JSON.parse(value)).catch(() => ({}))
  ]);
  await Promise.all([
    writeStandaloneShadowPlay(cacheKey, upgraded, data.roleAssets, data.settingAssets, data.propAssets, puppetManifests, skinAudits, rigAudits, directorIntegrityAudit, data.stageLayers || {}, propAudits),
    writeFile3(join4(shadowCacheDirectory, `${cacheKey}.blueprint.json`), JSON.stringify(upgraded), "utf8")
  ]);
}
function shadowAssetFileName(url) {
  const path = url.split(/[?#]/)[0] || "";
  return decodeURIComponent(path.split("/").filter(Boolean).at(-1) || "asset");
}
function shadowProgressCounts(arrivals, kind) {
  return arrivals.filter((arrival) => arrival.kind === kind).length;
}
function createShadowAssetProgressTracker(cacheKey, report) {
  const directory = join4(generatedShadowPlayDirectory, cacheKey);
  const manifestPath = join4(directory, "asset-arrivals.json");
  const manifestUrl = publicPath(`/generated-shadowplays/${cacheKey}/asset-arrivals.json`);
  let writeQueue = Promise.resolve();
  let progress = {
    schemaVersion: "1.0.0",
    stage: "planning",
    message: "\u6B63\u5728\u8BFB\u53D6\u539F\u5178\u5E76\u7F16\u6392\u76AE\u5F71\u7D20\u6750",
    roles: { completed: 0, total: 0 },
    backgrounds: { completed: 0, total: 0 },
    props: { completed: 0, total: 0 },
    motion: { completed: 0, total: 0 },
    arrivals: [],
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    manifestUrl
  };
  const publish = async () => {
    progress = {
      ...progress,
      roles: { ...progress.roles, completed: shadowProgressCounts(progress.arrivals, "role") },
      backgrounds: { ...progress.backgrounds, completed: shadowProgressCounts(progress.arrivals, "background") },
      props: { ...progress.props, completed: shadowProgressCounts(progress.arrivals, "prop") },
      motion: { ...progress.motion, completed: shadowProgressCounts(progress.arrivals, "motion") },
      arrivals: [...progress.arrivals],
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const snapshot = JSON.parse(JSON.stringify(progress));
    writeQueue = writeQueue.then(async () => {
      await mkdir3(directory, { recursive: true });
      await writeFile3(manifestPath, JSON.stringify(snapshot, null, 2), "utf8");
    });
    await writeQueue;
    report?.(snapshot);
  };
  return {
    async start() {
      await publish();
    },
    async setTotals(roles, backgrounds, props) {
      progress = { ...progress, stage: "rigging", message: "\u89D2\u8272\u9AA8\u67B6\u5DF2\u786E\u5B9A\uFF0C\u6B63\u5728\u751F\u6210\u5E76\u9A8C\u6536\u7D20\u6750", roles: { ...progress.roles, total: roles }, backgrounds: { ...progress.backgrounds, total: backgrounds }, props: { ...progress.props, total: props }, motion: { ...progress.motion, total: 1 } };
      await publish();
    },
    async setStage(stage, message, storyPreview = progress.storyPreview) {
      progress = { ...progress, stage, message, storyPreview };
      await publish();
    },
    async arrive(arrival) {
      if (progress.arrivals.some((item) => item.id === arrival.id)) return;
      progress = { ...progress, stage: arrival.kind === "motion" ? progress.stage : "generating", message: arrival.kind === "motion" ? arrival.label : `${arrival.label}\u5DF2\u5B8C\u6210`, arrivals: [...progress.arrivals, { ...arrival, arrivedAt: (/* @__PURE__ */ new Date()).toISOString() }] };
      await publish();
    },
    async complete(experienceUrl) {
      progress = { ...progress, stage: "complete", message: "\u5168\u90E8\u76AE\u5F71\u7D20\u6750\u5DF2\u7ECF\u88C5\u914D\u5B8C\u6210", experienceUrl };
      await publish();
    }
  };
}
async function cachedShadowAssetProgress(cacheKey, cached, experienceUrl) {
  const directory = join4(generatedShadowPlayDirectory, cacheKey);
  const manifestPath = join4(directory, "asset-arrivals.json");
  try {
    const saved = JSON.parse(await readFile3(manifestPath, "utf8"));
    if (saved.schemaVersion === "1.0.0" && Array.isArray(saved.arrivals)) return { ...saved, stage: "complete", message: "\u771F\u5B9E\u7D20\u6750\u6E05\u5355\u5DF2\u4ECE\u751F\u6210\u5B58\u6863\u8BFB\u53D6", experienceUrl, manifestUrl: publicPath(`/generated-shadowplays/${cacheKey}/asset-arrivals.json`), updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  } catch {
  }
  try {
    const [blueprint, script] = await Promise.all([
      readFile3(join4(shadowCacheDirectory, `${cacheKey}.blueprint.json`), "utf8").then((value) => JSON.parse(value)),
      readFile3(join4(directory, "script.js"), "utf8")
    ]);
    const prefix = "const DATA=", dataStart = script.indexOf(prefix), boundary = script.indexOf(";\n", dataStart);
    if (dataStart < 0 || boundary < dataStart + prefix.length) return void 0;
    const data = JSON.parse(script.slice(dataStart + prefix.length, boundary));
    const candidates = [];
    for (const role of blueprint.roles.filter((item) => item.id !== "narrator" && !/旁白/.test(item.name))) {
      const previewUrl = data.roleAssets?.[role.id] || cached.roles.find((item) => item.id === role.id)?.skinUrl;
      if (previewUrl) candidates.push({ id: `role:${role.id}`, kind: "role", label: role.name, fileName: shadowAssetFileName(previewUrl), previewUrl, origin: "generated-cache", localPath: join4(shadowAssetDirectory, shadowAssetFileName(previewUrl)) });
    }
    for (const setting of blueprint.settings) {
      const previewUrl = data.settingAssets?.[setting.id];
      if (previewUrl) candidates.push({ id: `background:${setting.id}`, kind: "background", label: setting.name, fileName: shadowAssetFileName(previewUrl), previewUrl, origin: "generated-cache", localPath: join4(shadowAssetDirectory, shadowAssetFileName(previewUrl)) });
    }
    for (const prop of blueprint.props) {
      const previewUrl = data.propAssets?.[prop.id];
      if (previewUrl) candidates.push({ id: `prop:${prop.id}`, kind: "prop", label: prop.name, fileName: shadowAssetFileName(previewUrl), previewUrl, origin: "generated-cache", localPath: join4(shadowAssetDirectory, shadowAssetFileName(previewUrl)) });
    }
    candidates.push({ id: "motion:whole-play", kind: "motion", label: `${blueprint.scenes.length}\u5E55\u52A8\u4F5C\u5DF2\u7F16\u6392`, fileName: "action-direction.json", origin: "generated-cache", localPath: join4(directory, "action-direction.json") });
    const arrivals = (await Promise.all(candidates.map(async ({ localPath, ...candidate }) => {
      try {
        await stat(localPath);
        return { ...candidate, arrivedAt: (/* @__PURE__ */ new Date()).toISOString() };
      } catch {
        return void 0;
      }
    }))).filter((arrival) => Boolean(arrival));
    const progress = {
      schemaVersion: "1.0.0",
      stage: "complete",
      message: "\u771F\u5B9E\u7D20\u6750\u6E05\u5355\u5DF2\u4ECE\u751F\u6210\u5B58\u6863\u8BFB\u53D6",
      roles: { completed: shadowProgressCounts(arrivals, "role"), total: blueprint.roles.filter((item) => item.id !== "narrator" && !/旁白/.test(item.name)).length },
      backgrounds: { completed: shadowProgressCounts(arrivals, "background"), total: blueprint.settings.length },
      props: { completed: shadowProgressCounts(arrivals, "prop"), total: blueprint.props.length },
      motion: { completed: shadowProgressCounts(arrivals, "motion"), total: 1 },
      arrivals,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      manifestUrl: publicPath(`/generated-shadowplays/${cacheKey}/asset-arrivals.json`),
      experienceUrl
    };
    await writeFile3(manifestPath, JSON.stringify(progress, null, 2), "utf8");
    return progress;
  } catch {
    return void 0;
  }
}
async function prepareShadowPropStates(cacheKey, blueprint) {
  if (blueprint.propStateVersion === PROP_STATE_VERSION) return blueprint;
  const context = propStateContext(blueprint), model = SHADOW_DIRECTOR_MODEL;
  const hash = createHash2("sha256").update(JSON.stringify({ version: PROP_STATE_VERSION, model, context })).digest("hex").slice(0, 16);
  const path = join4(shadowCacheDirectory, `${cacheKey}.prop-states-${hash}.json`);
  let plan;
  try {
    plan = JSON.parse(await readFile3(path, "utf8"));
    applyPropStates(blueprint, plan);
  } catch {
    plan = void 0;
  }
  if (!plan) {
    if (!blueprint.props.length) plan = { variants: [] };
    else {
      const apiKey = await dianjingApiKey();
      if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
      const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
      const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ model, reasoning_effort: "medium", messages: [{ role: "system", content: PROP_STATE_INSTRUCTIONS }, { role: "user", content: JSON.stringify(context) }], response_format: { type: "json_schema", json_schema: { name: "shadow_prop_states_v1", strict: true, schema: propStateSchema } } }), signal: AbortSignal.timeout(6e4) });
      if (!response.ok) throw new Error(`\u9053\u5177\u72B6\u6001\u7F16\u6392\u670D\u52A1\u8FD4\u56DE ${response.status}`);
      const payload = await response.json();
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("\u9053\u5177\u72B6\u6001\u7F16\u6392\u6CA1\u6709\u8FD4\u56DE\u7ED3\u679C");
      plan = JSON.parse(content);
    }
  }
  const prepared = applyPropStates(blueprint, plan);
  assertShadowBlueprintIntegrity(prepared);
  await writeFile3(path, JSON.stringify(plan), "utf8");
  return prepared;
}
async function stageRenderedShadowPlay(cacheKey, blueprint, roleAssets, settingAssets, propAssets, rigs, layers, report) {
  if (blueprint.visualStagingVersion === VISUAL_STAGING_VERSION) return blueprint;
  const stagingModel = process.env.DIANJING_SHADOW_STAGING_MODEL?.trim() || "gpt-6-sol";
  const reviewModel = process.env.DIANJING_SHADOW_REVIEW_MODEL?.trim() || "gpt-6-astra";
  const hash = createHash2("sha256").update(JSON.stringify({ version: VISUAL_STAGING_VERSION, stagingModel, reviewModel, blueprint, roleAssets, settingAssets, propAssets })).digest("hex").slice(0, 16);
  const planPath = join4(shadowCacheDirectory, `${cacheKey}.visual-${hash}.json`);
  const previousHash = createHash2("sha256").update(JSON.stringify({ version: "rendered-stage-direction-v8", stagingModel, reviewModel, blueprint, roleAssets, settingAssets, propAssets })).digest("hex").slice(0, 16);
  const anchors = new Map(Object.values(rigs).map((r) => [r.roleId, ["body", ...r.propAnchors.map((a) => a.id)]]));
  const motionChannels = new Map(Object.values(rigs).map((r) => [r.roleId, r.parts.map((p) => p.jointId)]));
  const reachAnchors = new Map(Object.values(rigs).map((r) => [r.roleId, r.propAnchors.filter((a) => {
    const lower = r.parts.find((p) => p.id === a.partId);
    const upper = r.parts.find((p) => p.id === lower?.parentId);
    return Boolean(upper?.parentId) && !/-foot-(toe|heel)$/.test(a.id);
  }).map((a) => a.id)]));
  try {
    return applyVisualStaging(blueprint, JSON.parse(await readFile3(planPath, "utf8")), anchors, reachAnchors, motionChannels);
  } catch {
  }
  await report("\u4EBA\u7269\u548C\u5E03\u666F\u5DF2\u5C31\u7EEA\uFF0C\u6B63\u5728\u7EC4\u88C5\u6F14\u51FA");
  return { ...blueprint, deliveryPolicy: "complete-first-v1" };
}
async function generateShadowPlay(story, reportProgress) {
  const cacheKey = createHash2("sha256").update(JSON.stringify({ version: 26, workflow: SKELETON_WORKFLOW_ID, directorModel: SHADOW_DIRECTOR_MODEL, directorReasoningEffort: SHADOW_DIRECTOR_REASONING_EFFORT, actionTemplate: shadowTemplateId, story: stableShadowGenerationIdentity(story) })).digest("hex").slice(0, 24);
  const cachePath = join4(shadowCacheDirectory, `${cacheKey}.json`);
  const blueprintPath = join4(shadowCacheDirectory, `${cacheKey}.blueprint.json`);
  const directorPath = join4(shadowCacheDirectory, `${cacheKey}.director-v46.json`);
  try {
    const [cached, blueprint, template] = await Promise.all([
      readFile3(cachePath, "utf8").then((value) => JSON.parse(value)),
      readFile3(blueprintPath, "utf8").then((value) => JSON.parse(value)),
      readFile3(join4(generatedShadowPlayDirectory, cacheKey, "theatre-template.json"), "utf8").then((value) => JSON.parse(value))
    ]);
    if (cached.experienceUrl) {
      if (template.id !== shadowTemplateId || !isCurrentShadowBlueprint(blueprint) || blueprint.visualStagingVersion !== VISUAL_STAGING_VERSION && blueprint.deliveryPolicy !== "complete-first-v1") throw new Error("cached shadow contract is obsolete");
      const target = `/generated-shadowplays/${cacheKey}/index.html`;
      const generatedDirectory = join4(generatedShadowPlayDirectory, cacheKey);
      await access2(join4(generatedDirectory, "index.html"));
      await upgradeGeneratedShadowPlay(cacheKey);
      const experienceUrl = await registerShadowExperience(story, cacheKey, target);
      const progress = await cachedShadowAssetProgress(cacheKey, cached, experienceUrl);
      if (progress) reportProgress?.(progress);
      return { ...cached, experienceUrl, cached: true };
    }
  } catch {
  }
  const reusable = await resolveReusableShadowExperience(story);
  if (reusable) {
    if (reusable.currentTemplate) await upgradeGeneratedShadowPlay(reusable.cacheKey);
    const experienceUrl = await registerShadowExperience(story, reusable.cacheKey, reusable.target);
    const progress = await cachedShadowAssetProgress(reusable.cacheKey, reusable.cached, experienceUrl);
    if (progress) reportProgress?.(progress);
    return { ...reusable.cached, query: story.query, title: story.title, source: story.source, experienceUrl, cached: true };
  }
  const running = shadowJobs.get(cacheKey);
  if (running) return running;
  const job = (async () => {
    await mkdir3(shadowCacheDirectory, { recursive: true });
    const progress = createShadowAssetProgressTracker(cacheKey, reportProgress);
    await progress.start();
    let blueprint;
    let blueprintCached = true;
    try {
      blueprint = JSON.parse(await readFile3(blueprintPath, "utf8"));
      if (!isCurrentShadowBlueprint(blueprint)) throw new Error("cached blueprint contract is obsolete");
    } catch {
      blueprintCached = false;
      blueprint = await compileShadowBlueprint(story, directorPath, (message, stage, preview) => progress.setStage(stage || "planning", message, preview));
      await writeFile3(blueprintPath, JSON.stringify(blueprint), "utf8");
    }
    blueprint = upgradeShadowPerformance(blueprint);
    await progress.setStage("planning", "\u6B63\u5728\u6838\u5BF9\u5267\u60C5\u524D\u540E\u9053\u5177\u7684\u5916\u89C2\u53D8\u5316");
    try {
      blueprint = await prepareShadowPropStates(cacheKey, blueprint);
    } catch {
      await progress.setStage("planning", "\u9053\u5177\u7EC6\u8282\u6CBF\u7528\u73B0\u6709\u7248\u672C\uFF0C\u6B63\u5728\u7EE7\u7EED\u5236\u4F5C");
    }
    await writeFile3(blueprintPath, JSON.stringify(blueprint), "utf8");
    const visibleRoles = blueprint.roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name));
    await progress.setStage("rigging", "\u5267\u60C5\u4E0E\u52A8\u4F5C\u5DF2\u5C31\u7EEA\uFF0C\u6B63\u5728\u51C6\u5907\u4EBA\u7269\u548C\u5E03\u666F", { title: blueprint.title, scenes: blueprint.scenes.map((scene) => ({ title: scene.title, plain: scene.plain })) });
    await progress.setTotals(visibleRoles.length, blueprint.settings.length, blueprint.props.length);
    const actionDirectionPath = join4(generatedShadowPlayDirectory, cacheKey, "action-direction.json");
    await writeFile3(actionDirectionPath, JSON.stringify({ schemaVersion: "4.0.0", ownership: "story-directed-with-local-continuity", policy: "\u6CBF\u7528\u5BFC\u6F14\u5206\u5E55\u548C\u52A8\u4F5C\uFF1B\u670D\u52A1\u672A\u5B8C\u6210\u7684\u90E8\u5206\u4F7F\u7528\u57FA\u7840\u6F14\u6CD5\uFF0C\u5DF2\u5B8C\u6210\u5206\u5E55\u4E0D\u91CD\u505A\u3002\u65F6\u957F\u6309\u5267\u60C5\u548C\u5B57\u5E55\u9700\u8981\u51B3\u5B9A\u3002", scenes: blueprint.scenes.map(({ title, duration, performance, tracks, propTracks }) => ({ title, duration, intent: performance.intent, stagePicture: performance.stagePicture, cues: performance.phrases, tracks, propTracks })) }, null, 2), "utf8");
    await progress.arrive({ id: "motion:whole-play", kind: "motion", label: `${blueprint.scenes.length}\u5E55\u52A8\u4F5C\u5DF2\u7F16\u6392`, fileName: "action-direction.json", origin: blueprintCached ? "generated-cache" : "generated-now" });
    await progress.setStage("rigging", "\u6B63\u5728\u51C6\u5907\u5B8C\u6574\u4EBA\u7269\u4E0E\u9053\u5177\u6302\u70B9");
    const puppetManifests = await compilePuppetManifests(blueprint, cacheKey);
    const rigReferenceEntries = await Promise.all(Object.values(puppetManifests).map(async (manifest) => [manifest.roleId, await ensureRigReference(manifest, shadowCacheDirectory)]));
    const rigReferences = Object.fromEntries(rigReferenceEntries);
    await progress.setStage("generating", "\u9AA8\u67B6\u5DF2\u7ECF\u88C5\u914D\uFF0C\u771F\u5B9E\u7D20\u6750\u6B63\u5728\u9010\u9879\u62B5\u8FBE");
    const cleanEmptyStageDirection = (value, replacement) => value.trim() || replacement;
    const backgroundsPromise = Promise.all(blueprint.settings.map(async (setting, settingIndex) => {
      const farDirection = cleanEmptyStageDirection(setting.background, "\u4E0A\u90E8\u6709\u660E\u786E\u5730\u70B9\u4FE1\u606F\u7684\u8FDC\u666F\u666F\u7247\uFF0C\u8F6E\u5ED3\u5B8C\u6574\u4F46\u4E0D\u538B\u8FEB\u6F14\u5458");
      const midDirection = cleanEmptyStageDirection(setting.midground, "\u5DE6\u53F3\u4E24\u4FA7\u4F4E\u77EE\u666F\u7247\u56F4\u51FA\u4E2D\u592E\u901A\u9053\uFF0C\u5730\u8C8C\u4E0E\u5EFA\u7B51\u5173\u7CFB\u8FDE\u7EED");
      const frontDirection = cleanEmptyStageDirection(setting.foreground, "\u6E05\u6670\u5730\u7EBF\u4E0E\u5C11\u91CF\u4F4E\u77EE\u8FB9\u7F18\u666F\u7247\uFF0C\u5730\u9762\u7EB9\u7406\u4E00\u76F4\u5EF6\u4F38\u5230\u753B\u5E45\u5E95\u8FB9");
      const lightDirection = cleanEmptyStageDirection(setting.lighting, "\u6696\u8D6D\u91D1\u7EB8\u7EA4\u7EF4\u5E95\u4E0A\u7684\u5747\u5300\u5267\u60C5\u5149\u8272\uFF0C\u4FDD\u6301\u666F\u7269\u4E0E\u5730\u9762\u6E05\u6670");
      const atmosphereDirection = cleanEmptyStageDirection(setting.atmosphere, "\u514B\u5236\u7684\u98CE\u4E0E\u5C18\u6C1B\u56F4\uFF0C\u4E0D\u5F62\u6210\u5177\u4F53\u4E3B\u4F53");
      const paletteDirection = cleanEmptyStageDirection(blueprint.artDirection.palette, "\u8D6D\u91D1\u3001\u9752\u7EFF\u3001\u6731\u7EA2\u3001\u58A8\u9ED1\u7684\u6709\u9650\u8272\u76D8");
      const prompt = `\u4EFB\u52A1\uFF1A\u4ECE\u96F6\u751F\u6210\u4E2D\u56FD\u76AE\u5F71\u620F\u300A${blueprint.title}\u300B\u7B2C ${settingIndex + 1} \u666F\u7684\u5355\u5E45\u7A7A\u821E\u53F0\u3002\u5148\u7406\u89E3\u5730\u70B9\u3001\u65F6\u4EE3\u548C\u7A7A\u95F4\u5173\u7CFB\uFF0C\u518D\u4E3B\u52A8\u8BBE\u8BA1\u8FD9\u4E00\u666F\u72EC\u6709\u7684\u8F6E\u5ED3\u4E0E\u5C42\u6B21\uFF1B\u4E0D\u5F97\u590D\u5236\u4EFB\u4F55\u56FA\u5B9A\u573A\u666F\u6BCD\u7248\uFF0C\u4E5F\u4E0D\u5F97\u628A\u8BE5\u5E55\u5267\u60C5\u4E8B\u4EF6\u753B\u8FDB\u821E\u53F0\u3002
\u89C6\u89C9\u5BC6\u5EA6\u4EE5\u300A\u5B88\u682A\u5F85\u5154\u300B\u7684\u7530\u91CE\u821E\u53F0\u4E3A\u6807\u51C6\uFF1A\u8FD9\u662F\u4E00\u5F20\u4ECE\u753B\u5E45\u9876\u90E8\u4E00\u76F4\u5EF6\u7EED\u5230\u5E95\u8FB9\u7684\u5B8C\u6574\u53D9\u4E8B\u73AF\u5883\uFF0C\u5730\u70B9\u666F\u7269\u3001\u8FDC\u666F\u3001\u4E2D\u666F\u3001\u5730\u9762\u5C5E\u4E8E\u540C\u4E00\u4E2A\u8FDE\u7EED\u4E16\u754C\uFF1B\u6F14\u5458\u533A\u9760\u964D\u4F4E\u7EC6\u8282\u548C\u5BF9\u6BD4\u5EA6\u817E\u51FA\uFF0C\u800C\u4E0D\u662F\u6316\u51FA\u767D\u8272\u7A7A\u5730\u3002\u7EDD\u5BF9\u4E0D\u662F\u767D\u5E95\u6444\u5F71\u68DA\u3001\u767D\u8272\u5F71\u7A97\u3001\u7A7A\u767D\u620F\u53F0\u6216\u5DE6\u53F3\u5BF9\u79F0\u7684\u821E\u53F0\u88C5\u9970\u6846\u3002
\u753B\u98CE\u786C\u7EA6\u675F\uFF1A\u6696\u8D6D\u91D1\u7EB8\u7EA4\u7EF4\u5E95\u8D2F\u7A7F\u6574\u5E45\u753B\u9762\uFF1B\u6240\u6709\u666F\u7269\u5747\u4E3A\u6241\u5E73\u67D3\u8272\u725B\u76AE\u666F\u7247\uFF1B18\u201428 \u50CF\u7D20\u7C97\u58A8\u9ED1\u5916\u8F6E\u5ED3\u548C\u5C11\u91CF\u9542\u7A7A\u96D5\u7EBF\uFF1B\u8D6D\u91D1\u3001\u9752\u7EFF\u3001\u6731\u7EA2\u7684\u6709\u9650\u67D3\u8272\uFF1B\u5C42\u6B21\u9760\u76AE\u7247\u906E\u6321\uFF0C\u4E0D\u9760\u5199\u5B9E\u666F\u6DF1\u3001\u67D4\u7126\u3001\u4F53\u79EF\u5149\u6216 3D \u6750\u8D28\u3002\u94DC\u94C6\u9489\u5FC5\u987B\u6E05\u6670\u53EF\u89C1\u4F46\u6570\u91CF\u514B\u5236\uFF0C\u53EA\u653E\u5728\u666F\u7247\u53E0\u63A5\u3001\u95E8\u7A97\u3001\u5C4B\u67B6\u3001\u6805\u680F\u3001\u6865\u680F\u3001\u53EF\u62C6\u6811\u77F3\u7B49\u771F\u5B9E\u7ED3\u6784\u8FDE\u63A5\u70B9\uFF1B\u4E0D\u5F97\u5728\u5C71\u4F53\u3001\u4E91\u7EB9\u6216\u7EB8\u5E55\u4E0A\u5747\u5300\u6492\u88C5\u9970\u5706\u70B9\u3002
\u6784\u56FE\u786C\u7EA6\u675F\uFF1A\u5FC5\u987B\u91C7\u7528\u660E\u786E\u7684\u975E\u5BF9\u79F0\u53D9\u4E8B\u5E73\u8861\uFF0C\u5DE6\u53F3\u4E00\u91CD\u4E00\u8F7B\u3001\u4E00\u9AD8\u4E00\u4F4E\uFF0C\u4E3B\u5EFA\u7B51\u3001\u5E37\u5E55\u3001\u95E8\u7A97\u3001\u6811\u77F3\u548C\u5730\u5F62\u7684\u89C6\u89C9\u91CD\u5FC3\u5FC5\u987B\u504F\u7F6E\uFF0C\u7981\u6B62\u5DE6\u53F3\u955C\u50CF\u590D\u5236\uFF1B\u8FDC\u666F\u4E3B\u8981\u4F4D\u4E8E\u4E0A\u90E8\uFF1B\u4E2D\u90E8\u7528\u4E0D\u7B49\u91CF\u666F\u7247\u56F4\u51FA\u4E2D\u592E\u901A\u9053\uFF1B\u4E0B\u90E8 38% \u662F\u6E05\u6670\u3001\u8FDE\u7EED\u3001\u6709\u5730\u70B9\u7279\u5F81\u4F46\u4F4E\u5BC6\u5EA6\u7684\u6F14\u5458\u6D3B\u52A8\u5730\u9762\uFF0C\u7EB8\u7EB9\u3001\u571F\u7EB9\u3001\u7816\u7EB9\u3001\u5E2D\u7EB9\u6216\u5E10\u5185\u5730\u7EB9\u5FC5\u987B\u4E00\u76F4\u9510\u5229\u5EF6\u4F38\u5230\u753B\u5E45\u5E95\u8FB9\uFF1B\u524D\u666F\u53EA\u5728\u5DE6\u53F3\u8FB9\u7F18\u653E\u5C11\u91CF\u9AD8\u4F4E\u9519\u843D\u7684\u4F4E\u77EE\u666F\u7247\uFF1B\u4FDD\u7559\u660E\u786E\u6C34\u5E73\u843D\u811A\u7EBF\u3002
\u4EC5\u5141\u8BB8\u5730\u70B9\u4E0E\u73AF\u5883\u4FE1\u606F\u3002\u8FDC\u666F\uFF1A${farDirection}\u3002\u4E2D\u666F\uFF1A${midDirection}\u3002\u524D\u666F\uFF1A${frontDirection}\u3002\u706F\u5149\uFF1A${lightDirection}\u3002\u6301\u7EED\u73AF\u5883\uFF1A${atmosphereDirection}\u3002\u7EDF\u4E00\u914D\u8272\uFF1A${paletteDirection}\u3002\u65F6\u4EE3\uFF1A${blueprint.era}\u3002
\u7EDD\u5BF9\u7981\u6B62\uFF1A\u7EAF\u767D\u6216\u8FD1\u767D\u7684\u5927\u9762\u79EF\u80CC\u666F\u548C\u5730\u9762\u3001\u4E2D\u592E\u7A7A\u767D\u821E\u53F0\u3001\u767D\u8272\u6444\u5F71\u68DA\u3001\u5E95\u90E8\u96FE\u5316\u3001\u67D4\u7126\u3001\u666F\u6DF1\u865A\u5316\u3001\u6E10\u9690\u906E\u7F69\u3001\u6A21\u7CCA\u5730\u53F0\u3001\u955C\u5934\u6563\u666F\uFF1B\u4EFB\u4F55\u4EBA\u7269\u6216\u4EBA\u5F62\u526A\u5F71\u3001\u4EFB\u4F55\u52A8\u7269\u3001\u4EFB\u4F55\u5267\u60C5\u9053\u5177\u3001\u624B\u6301\u7269\u3001\u52A8\u4F5C\u59FF\u52BF\u3001\u949F\u3001\u9524\u3001\u690E\u3001\u6587\u5B57\u3001\u6807\u724C\u3001\u6C34\u5370\u3001\u5916\u8FB9\u6846\u3001\u5206\u680F\u3001\u5DE6\u53F3\u955C\u50CF\u5E03\u666F\u3001\u6784\u56FE\u57AB\u56FE\u75D5\u8FF9\u3001\u6444\u5F71\u5929\u7A7A\u3001\u7535\u5F71\u6982\u5FF5\u56FE\u3001\u56FD\u98CE\u539A\u6D82\u3001\u5199\u5B9E\u5EFA\u7B51\u6E32\u67D3\u3001\u6E38\u620F\u573A\u666F\u3001\u6E10\u53D8\u4F53\u79EF\u9634\u5F71\u3002\u6700\u7EC8\u53EA\u8F93\u51FA\u4E00\u5F20 16:9 \u6EE1\u5E45\u5B8C\u6574\u7A7A\u821E\u53F0\u3002`;
      const key = createHash2("sha256").update(`bg-prompt-only-v1-${SKELETON_WORKFLOW_ID}|${prompt}`).digest("hex").slice(0, 20);
      const generated = await auditedShadowAsset(key, "stage", setting.name, (correction, _previousRejectedPath, attempt) => {
        const repair = correction ? `
\u7B2C ${attempt + 1} \u8F6E\u5B9A\u5411\u4FEE\u6B63\uFF08\u9010\u9879\u6267\u884C\uFF0C\u4E0D\u5F97\u6298\u4E2D\uFF09\uFF1A${correction}
\u4FEE\u6B63\u540E\u91CD\u65B0\u68C0\u67E5\uFF1A\u975E\u5BF9\u79F0\u53D9\u4E8B\u5E73\u8861\u3001\u5DE6\u53F3\u4E00\u91CD\u4E00\u8F7B\u4E14\u4E0D\u955C\u50CF\uFF1B\u6EE1\u5E45\u6696\u8D6D\u91D1\u5730\u70B9\u73AF\u5883\u3001\u5E73\u9762\u666F\u7247\u3001\u7C97\u9ED1\u96D5\u7EBF\u3001\u4E0B\u90E8 38% \u5730\u9762\u6E05\u6670\u8FDE\u7EED\u4E14\u4F4E\u5BC6\u5EA6\u3001\u6CA1\u6709\u767D\u5E95\u548C\u6A21\u7CCA\u906E\u7F69\u3001\u65E0\u4EBA\u65E0\u5B57\u65E0\u9053\u5177\u3002` : "";
        return callShadowImage(`${prompt}${repair}`, "1536x864", void 0, false);
      }, setting.background + setting.midground);
      const layers = await shadowStageLayers(key, setting.id, generated.url);
      layers.visualAudit = generated.audit;
      await progress.arrive({ id: `background:${setting.id}`, kind: "background", label: setting.name, fileName: shadowAssetFileName(layers.compositeUrl), previewUrl: layers.compositeUrl, origin: generated.audit.acceptance === "basic-artwork" ? "local-fallback" : generated.cached ? "generated-cache" : "generated-now" });
      return [setting.id, layers];
    }));
    const skinsPromise = mapWithConcurrency(visibleRoles, 1, async (role) => {
      const puppetManifest = puppetManifests[role.id];
      if (!puppetManifest) throw new Error(`${role.name}\u7F3A\u5C11\u6700\u7EC8\u9AA8\u67B6\u6E05\u5355`);
      const prompt = `\u4EFB\u52A1\uFF1A\u4F7F\u7528\u552F\u4E00\u4E00\u5F20\u201C\u5F53\u524D\u89D2\u8272\u6700\u7EC8 SVG \u9AA8\u67B6\u56FE\u201D\u8FDB\u884C\u7CBE\u786E\u76AE\u5F71\u76AE\u6599\u7F16\u8F91\uFF0C\u53EA\u8F93\u51FA\u300A${blueprint.title}\u300B\u4E2D\u552F\u4E00\u4E00\u4F4D\u5B8C\u6574\u89D2\u8272\uFF1A${role.name}\uFF0C${role.identity}\u3002
\u8F93\u5165\u56FE\u804C\u8D23\uFF1A\u5E38\u89C4\u89D2\u8272\u4F7F\u7528\u5BFC\u6F14\u9009\u4E2D\u7684\u9884\u5236\u5206\u7C7B\u9AA8\u67B6\uFF1B\u53EA\u6709\u5176\u4ED6/\u5947\u7279\u52A8\u7269\u6216\u660E\u786E\u6539\u53D8\u5173\u8282\u62D3\u6251\u7684\u7279\u6B8A\u8EAB\u4F53\u4EBA\u7269\u4F7F\u7528 \u6309\u7269\u79CD\u8BBE\u8BA1\u7684\u7279\u6B8A\u9AA8\u67B6\u3002\u65E0\u8BBA\u6765\u6E90\uFF0C\u8FD9\u5F20\u56FE\u90FD\u662F\u5F53\u524D\u89D2\u8272\u901A\u8FC7\u7ED3\u6784\u88C5\u914D\u6821\u9A8C\u7684 REQUIRED GEOMETRY / POSE / PIVOT BLUEPRINT\uFF0C\u662F\u753B\u5E03\u3001\u671D\u5411\u3001\u8EAB\u4F53\u6BD4\u4F8B\u3001\u88C1\u7247\u5F62\u72B6\u3001\u9AA8\u7247\u65B9\u5411\u3001\u7236\u5B50\u5C42\u7EA7\u3001\u5173\u8282\u5706\u5FC3\u548C\u843D\u4F4D\u7684\u552F\u4E00\u51E0\u4F55\u771F\u503C\uFF1B\u56FE\u4E2D\u7684\u5206\u4EF6\u989C\u8272\u4E0E\u5706\u70B9\u53EA\u662F\u65BD\u5DE5\u6807\u8BB0\uFF0C\u4E0D\u662F\u6700\u7EC8\u670D\u88C5\u989C\u8272\u3002\u4F60\u5FC5\u987B\u5728\u4E0D\u6539\u53D8\u5173\u8282\u62D3\u6251\u7684\u524D\u63D0\u4E0B\uFF0C\u7528\u76AE\u6599\u3001\u8138\u8C31\u3001\u51A0\u5E3D\u3001\u8896\u578B\u3001\u8863\u6446\u3001\u9542\u523B\u4E0E\u914D\u8272\u505A\u51FA ${role.name} \u7684\u8EAB\u4EFD\uFF0C\u4E0D\u5F97\u628A\u89D2\u8272\u753B\u6210\u519C\u592B\u3001\u5154\u5B50\u3001\u6050\u9F99\u6216\u65E0\u8FA8\u8BC6\u5EA6\u7684\u901A\u7528\u4EBA\u5076\u3002
\u51E0\u4F55\u786C\u5408\u540C\uFF1A${rigPromptContract(puppetManifest)}\u4E25\u683C\u4FDD\u7559\u53C2\u8003\u56FE\u7684\u753B\u5E03\u5C3A\u5BF8\u4E0E\u5168\u90E8\u7A7A\u95F4\u4F4D\u7F6E\uFF1B\u4E0D\u5F97\u628A\u89D2\u8272\u6539\u56DE\u4EFB\u4F55\u5E38\u89C1\u4EBA\u5076\u6BD4\u4F8B\uFF0C\u4E0D\u5F97\u79FB\u52A8\u3001\u7F29\u653E\u3001\u88C1\u5207\u3001\u5F2F\u6298\u3001\u62C9\u4F38\u3001\u955C\u50CF\u6216\u91CD\u65B0\u89E3\u91CA\u9AA8\u67B6\uFF1B\u4E0D\u5F97\u6539\u53D8\u4EFB\u4F55\u5173\u8282\u5706\u5FC3\uFF1B\u4E0D\u5F97\u5408\u5E76\u76F8\u90BB\u88C1\u7247\u3002\u6BCF\u5757\u76AE\u6599\u5FC5\u987B\u5B8C\u6574\u8986\u76D6\u5BF9\u5E94\u9AA8\u67B6\u5F62\u72B6\uFF0C\u5E76\u5728\u80A9\u3001\u8098\u3001\u8155\u3001\u80EF\u3001\u819D\u3001\u8E1D\u7B49\u5706\u5F62\u8F6C\u8F74\u5468\u56F4\u4FDD\u7559\u7EA6 15%\u201420% \u7684\u771F\u5B9E\u76AE\u7247\u91CD\u53E0\uFF0C\u94C6\u9489\u538B\u4F4F\u63A5\u7F1D\uFF0C\u786E\u4FDD\u65CB\u8F6C\u4E0D\u4F1A\u9732\u51FA\u7A7A\u6D1E\u3002\u5934\u9888\u4E0E\u8EAF\u5E72\u3001\u624B\u4E0E\u524D\u81C2\u3001\u811A\u4E0E\u5C0F\u817F\u5FC5\u987B\u8FDE\u7EED\u53EF\u9760\uFF1B\u6240\u6709\u6D3B\u52A8\u80A2\u4F53\u90FD\u5FC5\u987B\u6E05\u695A\u53EF\u5206\u3002
\u89D2\u8272\u8BBE\u8BA1\uFF1A\u603B\u4F53\u9020\u578B\uFF1A${role.look}\u3002\u56FA\u6709\u8EAB\u6BB5\u526A\u5F71\uFF1A${role.silhouette}\u3002\u8138\u8C31\u4E0E\u795E\u6001\uFF1A${role.face}\u3002\u670D\u88C5\u4E0E\u96D5\u82B1\uFF1A${role.costume}\u3002\u89D2\u8272\u4E13\u5C5E\u914D\u8272\uFF1A${role.palette}\u3002\u62DB\u724C\u59FF\u52BF\u53EA\u7528\u4E8E\u7406\u89E3\u8EAB\u4EFD\u6C14\u8D28\uFF1A${role.signaturePose}\u3002\u5168\u5267\u9020\u578B\u5BF9\u6BD4\uFF1A${blueprint.artDirection.silhouetteContrast}\u3002\u65F6\u4EE3\uFF1A${blueprint.era}\u3002
\u7EDF\u4E00\u7F8E\u672F\uFF1A\u9655\u897F/\u534E\u53BF\u67D3\u8272\u725B\u76AE\u76AE\u5F71\uFF0C\u6E29\u6696\u8D6D\u91D1\u76AE\u8272\uFF0C\u514B\u5236\u6731\u7EA2\u3001\u9752\u7EFF\u4E0E\u58A8\u9ED1\uFF0C\u7C97\u9ED1\u624B\u5DE5\u95ED\u5408\u96D5\u7EBF\uFF0C\u5C11\u91CF\u7CBE\u7EC6\u9542\u7A7A\uFF0C\u7EB8\u5E55\u540E\u900F\u5149\uFF0C\u771F\u5B9E\u5706\u5F62\u94DC\u94C6\u9489\uFF0C\u6241\u5E73\u3001\u6F02\u4EAE\u3001\u9510\u5229\u3001\u624B\u5DE5\u800C\u975E\u5851\u6599\u3002\u89D2\u8272\u4FDD\u6301\u9AA8\u67B6\u89C4\u5B9A\u7684\u4E2D\u7ACB\u8EAB\u67B6\u548C\u76AE\u5F71\u4FA7\u8138\uFF1B\u670D\u9970\u3001\u96D5\u82B1\u4E0E\u8138\u8C31\u7531\u4F60\u6839\u636E\u89D2\u8272\u4E3B\u52A8\u8BBE\u8BA1\uFF0C\u4F46\u6240\u6709\u88C5\u9970\u53EA\u80FD\u5728\u53C2\u8003\u56FE\u65E2\u6709\u88C1\u7247\u5185\u90E8\uFF0C\u4E0D\u80FD\u53CD\u8FC7\u6765\u6539\u53D8\u8EAB\u6750\u3001\u8896\u578B\u6216\u5173\u8282\u3002
\u8F93\u51FA\u4E0E\u7981\u6B62\u9879\uFF1A\u53EA\u753B\u4E00\u4E2A\u5B8C\u6574\u89D2\u8272\uFF0C\u53CC\u624B\u7A7A\u7F6E\uFF0C\u5267\u60C5\u9053\u5177\u3001\u5BB6\u5177\u548C\u573A\u666F\u5168\u90E8\u72EC\u7ACB\u751F\u6210\u3002\u80CC\u666F\u5FC5\u987B\u5B8C\u5168\u900F\u660E\uFF1B\u4E0D\u5F97\u7EFF\u5E55\u6B8B\u8FB9\u3001\u68CB\u76D8\u683C\u56FE\u6848\u3001\u5730\u9762\u3001\u6295\u5F71\u3001\u6587\u5B57\u3001\u6807\u7B7E\u3001\u6C34\u5370\u3001\u8FB9\u6846\uFF1B\u4E0D\u5F97\u5199\u5B9E\u4EBA\u50CF\u3001\u6444\u5F71\u30013D\u3001Q\u7248\u73A9\u5177\u3001\u6B63\u9762\u8BC1\u4EF6\u7167\u3001\u901A\u7528\u4EBA\u5076\u6362\u8863\uFF1B\u4E0D\u5F97\u591A\u80A2\u3001\u5C11\u80A2\u3001\u65AD\u80A2\u3001\u6F02\u6D6E\u624B\u811A\u3001\u91CD\u590D\u5934\u8138\u3001\u91CD\u5F71\u6216\u88AB\u88C1\u5207\u7684\u624B\u8DB3\u3002`;
      const key = createHash2("sha256").update(`skin-alpha-silhouette-v4-${SKELETON_WORKFLOW_ID}|${puppetManifest.templateId}|${prompt}`).digest("hex").slice(0, 20);
      const size = `${puppetManifest.canvas.width}x${puppetManifest.canvas.height}`;
      const neutralPrompt = puppetManifest.templateId === "whole-body-continuity-v1" ? `\u4E3A\u300A${blueprint.title}\u300B\u753B\u4E00\u4E2A\u5B8C\u6574\u7684\u4E2D\u56FD\u76AE\u5F71\u89D2\u8272\uFF1A${role.name}\uFF0C${role.identity}\u3002\u9020\u578B\uFF1A${role.look}\uFF0C${role.silhouette}\uFF0C${role.face}\uFF0C${role.costume}\u3002\u6241\u5E73\u67D3\u8272\u725B\u76AE\u3001\u7C97\u9ED1\u96D5\u7EBF\u3001\u8D6D\u91D1\u6731\u7EA2\u9752\u7EFF\uFF0C\u4FA7\u8EAB\u671D\u753B\u9762\u5DE6\u65B9\u3002\u5934\u3001\u811A\u3001\u5C3E\u4E0E\u80A2\u4F53\u5168\u90E8\u5B8C\u6574\uFF0C\u56DB\u5468\u7559\u5B89\u5168\u8FB9\uFF0C\u8EAB\u4F53\u81EA\u7136\u8FDE\u63A5\u3002\u4E0D\u62C6\u96F6\u4EF6\uFF0C\u4E0D\u753B\u9053\u5177\u3001\u6587\u5B57\u6216\u573A\u666F\uFF0C\u80CC\u666F\u5B8C\u5168\u900F\u660E\u3002` : `${prompt}
\u8FD9\u5F20\u76AE\u6599\u53EA\u4FDD\u7559\u89D2\u8272\u7684\u8EAB\u4EFD\u6C14\u8D28\uFF1B\u62DB\u724C\u52A8\u4F5C\u3001\u624B\u6301\u7269\u548C\u5177\u4F53\u5267\u60C5\u59FF\u52BF\u4E00\u5F8B\u4E0D\u753B\uFF0C\u6309\u9AA8\u67B6\u4FDD\u6301\u4E2D\u7ACB\u59FF\u6001\u3002`;
      const result = await shadowSkinAsset(key, neutralPrompt, size, rigReferences[role.id], role, puppetManifest);
      await progress.arrive({ id: `role:${role.id}`, kind: "role", label: role.name, fileName: shadowAssetFileName(result.url), previewUrl: result.url, origin: result.audit.acceptance === "basic-artwork" ? "local-fallback" : result.cached ? "generated-cache" : "generated-now" });
      return { id: role.id, name: role.name, identity: role.identity, skinUrl: result.url, audit: result.audit, rigAudit: result.rigAudit };
    });
    const propJobs = /* @__PURE__ */ new Map();
    const generateProp = (prop) => {
      const existing = propJobs.get(prop.id);
      if (existing) return existing;
      const job2 = (async () => {
        if (prop.assetSourcePropId) {
          const original = blueprint.props.find((p) => p.id === prop.assetSourcePropId);
          if (original && !original.assetSourcePropId && original.id !== prop.id) {
            const generated2 = await generateProp(original);
            await progress.arrive({ id: `prop:${prop.id}`, kind: "prop", label: prop.name, fileName: shadowAssetFileName(generated2.url), previewUrl: generated2.url, origin: "generated-cache" });
            return generated2;
          }
        }
        const sourceProp = prop.sourcePropId ? blueprint.props.find((p) => p.id === prop.sourcePropId) : void 0;
        const source = sourceProp && sourceProp.id !== prop.id && !sourceProp.sourcePropId ? await generateProp(sourceProp) : void 0;
        const reference = source ? join4(shadowAssetDirectory, shadowAssetFileName(source.url)) : void 0;
        const metadata = reference ? await sharp5(reference).metadata() : void 0;
        const prompt = source ? `\u7F16\u8F91\u53C2\u8003\u56FE\u4E2D\u7684\u540C\u4E00\u4EF6\u9053\u5177\uFF0C\u8868\u73B0\u300A${blueprint.title}\u300B\u4E2D\u7684\u201C${prop.name}\u201D\u3002${prop.prompt}\u3002\u4FDD\u7559\u539F\u56FE\u753B\u5E03\u3001\u7269\u4EF6\u8EAB\u4EFD\u548C\u672A\u53D8\u5316\u7684\u90E8\u5206\uFF0C\u5B8C\u6574\u8868\u73B0\u5267\u60C5\u8981\u6C42\u7684\u72B6\u6001\uFF0C\u4E0D\u80FD\u53EA\u65CB\u8F6C\u539F\u56FE\u3002\u80CC\u666F\u900F\u660E\uFF0C\u4E0D\u52A0\u6587\u5B57\u3001\u4EBA\u7269\u3001\u573A\u666F\u6216\u5149\u6655\u3002` : `\u4EFB\u52A1\uFF1A\u4ECE\u96F6\u8BBE\u8BA1\u300A${blueprint.title}\u300B\u4E2D\u552F\u4E00\u4E00\u4E2A\u5267\u60C5\u9053\u5177\u201C${prop.name}\u201D\u3002\u9020\u578B\uFF1A${prop.prompt}\u3002\u65F6\u4EE3\uFF1A${blueprint.era}\u3002\u5FC5\u987B\u662F\u5355\u5C42\u6241\u5E73\u67D3\u8272\u725B\u76AE\u526A\u5F71\u3001\u7C97\u58A8\u9ED1\u95ED\u5408\u8F6E\u5ED3\u3001\u8D6D\u91D1\u4E3B\u8272\u3001\u514B\u5236\u6731\u7EA2\u4E0E\u9752\u7EFF\u3001\u5C11\u91CF\u9542\u7A7A\u3001\u53EA\u5728\u771F\u5B9E\u7ED3\u6784\u8FDE\u63A5\u5904\u4F7F\u7528\u5408\u7406\u94DC\u94C6\u9489\uFF1B\u6574\u4F53\u8F6E\u5ED3\u5FC5\u987B\u4E00\u773C\u53EF\u8FA8\u5E76\u9002\u5408\u7ED1\u5B9A\u5230${prop.attachTo === "stage" ? "\u821E\u53F0" : "\u4EBA\u7269\u5173\u8282"}\u3002\u753B\u9762\u53EA\u542B\u4E00\u4E2A\u5B8C\u6574\u9053\u5177\uFF0C\u5C45\u4E2D\uFF0C\u56DB\u5468\u7559\u5B89\u5168\u8FB9\uFF0C\u80CC\u666F\u5B8C\u5168\u900F\u660E\u3002\u7981\u6B62\u4EBA\u7269\u3001\u624B\u3001\u573A\u666F\u3001\u6587\u5B57\u3001\u6C34\u5370\u3001\u8FB9\u6846\u3001\u6295\u5F71\u3001\u6444\u5F71\u3001\u5199\u5B9E\u53E4\u8463\u63D2\u753B\u30013D \u6A21\u578B\u3001\u591A\u4EFD\u91CD\u5F71\u3001\u65AD\u88C2\u96F6\u4EF6\u3002`;
        const key = createHash2("sha256").update(source ? `prop-state-edit-v1-${SKELETON_WORKFLOW_ID}|${source.url}|${prompt}` : `prop-prompt-only-v1-${SKELETON_WORKFLOW_ID}|${prompt}`).digest("hex").slice(0, 20);
        const generated = await auditedShadowAsset(key, "prop", prop.name, (correction, _previousRejectedPath, attempt) => {
          const repair = correction ? `
\u7B2C ${attempt + 1} \u8F6E\u5B9A\u5411\u4FEE\u6B63\uFF08\u9010\u9879\u6267\u884C\uFF09\uFF1A${correction}
\u5B8C\u6574\u5C55\u793A\u9053\u5177\u7684\u5267\u60C5\u72B6\u6001\uFF0C\u4FDD\u6301\u900F\u660E\u80CC\u666F\u3002` : "";
          return callShadowImage(`${prompt}${repair}`, metadata?.width && metadata?.height ? `${metadata.width}x${metadata.height}` : "1024x1024", reference, true);
        }, prop.prompt);
        await progress.arrive({ id: `prop:${prop.id}`, kind: "prop", label: prop.name, fileName: shadowAssetFileName(generated.url), previewUrl: generated.url, origin: generated.audit.acceptance === "basic-artwork" ? "local-fallback" : generated.cached ? "generated-cache" : "generated-now" });
        return generated;
      })();
      propJobs.set(prop.id, job2);
      return job2;
    };
    const propsPromise = Promise.all(blueprint.props.map(async (prop) => [prop.id, await generateProp(prop)]));
    const [backgroundEntries, roles, propEntries] = await Promise.all([backgroundsPromise, skinsPromise, propsPromise]);
    const stageLayerAssets = Object.fromEntries(backgroundEntries), settingAssets = Object.fromEntries(backgroundEntries.map(([id, bundle]) => [id, bundle.compositeUrl])), roleAssets = Object.fromEntries(roles.map((role) => [role.id, role.skinUrl])), propAssets = Object.fromEntries(propEntries.map(([id, result]) => [id, result.url])), propAudits = Object.fromEntries(propEntries.map(([id, result]) => [id, result.audit])), skinAudits = Object.fromEntries(roles.map((role) => [role.id, role.audit])), rigAudits = Object.fromEntries(roles.map((role) => [role.id, role.rigAudit]));
    const wholeBodies = new Set(Object.values(puppetManifests).filter((rig) => rig.templateId === "whole-body-continuity-v1").map((rig) => rig.roleId));
    blueprint = { ...blueprint, scenes: blueprint.scenes.map((scene) => ({ ...scene, tracks: [
      ...scene.tracks,
      ...continuityMotion(scene).tracks.filter((track) => track.joint === "root" && wholeBodies.has(track.roleId) && !scene.tracks.some((existing) => existing.roleId === track.roleId && existing.joint === "root"))
    ] })) };
    blueprint = await stageRenderedShadowPlay(cacheKey, blueprint, roleAssets, settingAssets, propAssets, puppetManifests, stageLayerAssets, (message) => progress.setStage("assembling", message));
    await writeFile3(blueprintPath, JSON.stringify(blueprint), "utf8");
    const directorIntegrityAudit = await readFile3(`${directorPath}.integrity.json`, "utf8").then((value) => JSON.parse(value)).catch(() => void 0);
    await progress.setStage("assembling", "\u4EBA\u7269\u3001\u80CC\u666F\u3001\u9053\u5177\u548C\u52A8\u4F5C\u8C31\u6B63\u5728\u88C5\u914D\u8FDB\u7F51\u9875\u821E\u53F0");
    const target = await writeStandaloneShadowPlay(cacheKey, blueprint, roleAssets, settingAssets, propAssets, puppetManifests, skinAudits, rigAudits, directorIntegrityAudit, stageLayerAssets, propAudits);
    const experienceUrl = await registerShadowExperience(story, cacheKey, target);
    await progress.complete(experienceUrl);
    const scenes = blueprint.scenes.map((scene) => ({ title: scene.title, plain: scene.plain, source: scene.source, backgroundUrl: settingAssets[scene.settingId], roles: scene.cast.map((entry) => ({ id: entry.roleId, action: shadowAction(scene.plain) })) }));
    const output = { schemaVersion: "1.0.0", query: story.query, title: blueprint.title, era: blueprint.era, source: blueprint.source, roles, scenes, generatedBy: "AI-assets+code-motion", cached: false, experienceUrl };
    await mkdir3(shadowCacheDirectory, { recursive: true });
    await writeFile3(cachePath, JSON.stringify(output), "utf8");
    return output;
  })();
  shadowJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    shadowJobs.delete(cacheKey);
  }
}
async function locateRoleHotspots(input) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = DIANJING_REASONING_MODEL;
  const reasoningEffort = process.env.DIANJING_REASONING_EFFORT?.trim() || "medium";
  const cacheKey = createHash2("sha256").update(JSON.stringify({ imageKey: input.imageKey, imageExtension: input.imageExtension, roles: input.roles, model })).digest("hex").slice(0, 24);
  const cachePath = join4(hotspotCacheDirectory, `${cacheKey}.json`);
  try {
    return { hotspots: JSON.parse(await readFile3(cachePath, "utf8")), cached: true };
  } catch {
  }
  const existingJob = hotspotJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const job = (async () => {
    const imagePath = join4(generatedImageDirectory, `${input.imageKey}.${input.imageExtension}`);
    const hotspotImage = await compactVisionImage(await readFile3(imagePath));
    const roleIds = input.roles.map((role) => role.id);
    const schema = {
      type: "object",
      properties: {
        hotspots: {
          type: "array",
          minItems: input.roles.length,
          maxItems: input.roles.length,
          items: {
            type: "object",
            properties: {
              id: { type: "string", enum: roleIds },
              x: { type: "number", minimum: 0, maximum: 100 },
              y: { type: "number", minimum: 0, maximum: 100 }
            },
            required: ["id", "x", "y"],
            additionalProperties: false
          }
        }
      },
      required: ["hotspots"],
      additionalProperties: false
    };
    const roleGuide = input.roles.map((role) => ({
      id: role.id,
      name: role.name,
      identity: role.identity,
      anchorType: role.anchorType,
      anchorLabel: role.anchorLabel,
      planningGuess: { x: role.x, y: role.y }
    }));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12e4);
    try {
      const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          reasoning_effort: reasoningEffort,
          messages: [
            {
              role: "system",
              content: "\u4F60\u662F\u7F51\u9875\u70B9\u51FB\u70B9\u6821\u51C6\u5668\u3002\u89C2\u5BDF\u6700\u7EC8\u6210\u56FE\uFF0C\u4E3A\u6BCF\u4E2A\u6307\u5B9A\u89D2\u8272\u8FD4\u56DE\u771F\u5B9E\u50CF\u7D20\u4F4D\u7F6E\u7684\u767E\u5206\u6BD4\u5750\u6807\uFF1A\u5DE6\u4E0A\u89D2\u4E3A(0,0)\uFF0C\u53F3\u4E0B\u89D2\u4E3A(100,100)\u3002anchorType=figure \u65F6\u5750\u6807\u843D\u5728\u4EBA\u7269\u5934\u90E8\u4E0E\u4E0A\u80F8\u4E4B\u95F4\uFF1BanchorType=artifact \u65F6\u89D2\u8272\u672C\u4EBA\u4E0D\u5728\u573A\uFF0C\u5750\u6807\u5FC5\u987B\u843D\u5728 anchorLabel \u6307\u5B9A\u7684\u4FE1\u4EF6\u3001\u8BCF\u4E66\u6216\u9057\u7269\u4E2D\u5FC3\u3002\u751F\u6210\u524D\u5750\u6807\u53EA\u7528\u4E8E\u5E2E\u52A9\u8FA8\u8BA4\uFF0C\u5FC5\u987B\u4EE5\u56FE\u7247\u5B9E\u9645\u4F4D\u7F6E\u4E3A\u51C6\u3002\u6BCF\u4E2A id \u6070\u597D\u8FD4\u56DE\u4E00\u6B21\uFF0C\u53EA\u8F93\u51FA JSON\u3002"
            },
            {
              role: "user",
              content: [
                { type: "text", text: `\u8BF7\u5728\u8FD9\u5F20 16:9 \u4E3B\u753B\u9762\u4E2D\u5B9A\u4F4D\u8FD9\u4E9B\u4EBA\u7269\uFF1A${JSON.stringify(roleGuide)}` },
                { type: "image_url", image_url: { url: `data:${hotspotImage.mime};base64,${hotspotImage.base64}`, detail: "low" } }
              ]
            }
          ],
          response_format: { type: "json_schema", json_schema: { name: "role_hotspots", strict: true, schema } }
        }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`\u4EBA\u7269\u5B9A\u4F4D\u670D\u52A1\u8FD4\u56DE ${response.status}`);
      const payload = await response.json();
      if (payload.error) throw new Error(payload.error.message || "\u4EBA\u7269\u5B9A\u4F4D\u5931\u8D25");
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("\u4EBA\u7269\u5B9A\u4F4D\u6CA1\u6709\u8FD4\u56DE\u7ED3\u679C");
      const parsed = JSON.parse(content);
      const hotspots = Array.isArray(parsed.hotspots) ? parsed.hotspots : [];
      const returnedIds = new Set(hotspots.map((hotspot) => hotspot.id));
      if (hotspots.length !== roleIds.length || returnedIds.size !== roleIds.length || roleIds.some((id) => !returnedIds.has(id))) {
        throw new Error("\u4EBA\u7269\u5B9A\u4F4D\u7ED3\u679C\u4E0D\u5B8C\u6574");
      }
      const normalized = hotspots.map((hotspot) => ({
        id: hotspot.id,
        x: Math.min(97, Math.max(3, Number(hotspot.x))),
        y: Math.min(95, Math.max(5, Number(hotspot.y)))
      }));
      if (normalized.some((hotspot) => !Number.isFinite(hotspot.x) || !Number.isFinite(hotspot.y))) throw new Error("\u4EBA\u7269\u5B9A\u4F4D\u5750\u6807\u65E0\u6548");
      await mkdir3(hotspotCacheDirectory, { recursive: true });
      await writeFile3(cachePath, JSON.stringify(normalized), "utf8");
      return { hotspots: normalized, cached: false };
    } finally {
      clearTimeout(timeout);
    }
  })();
  hotspotJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    hotspotJobs.delete(cacheKey);
  }
}
function storyApi() {
  return {
    name: "dianjing-story-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (hasUnsafeRequestPath(request.url || "/")) {
          response.statusCode = 400;
          response.setHeader("content-type", "text/plain; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          response.end("Invalid request path");
          return;
        }
        const requestUrl = new URL(request.url || "/", "http://127.0.0.1");
        const generatedAssetPrefix = `${publicBasePath}/generated/`;
        if ((request.method === "GET" || request.method === "HEAD") && requestUrl.pathname.startsWith(generatedAssetPrefix)) {
          const fileName = requestUrl.pathname.slice(generatedAssetPrefix.length);
          const generatedAssetMatch = fileName.match(/^([a-f0-9]{16,64})\.(png|jpg|jpeg|webp)$/);
          if (generatedAssetMatch) {
            try {
              const bytes = await readFile3(join4(generatedImageDirectory, fileName));
              const extension = generatedAssetMatch[2];
              response.statusCode = 200;
              response.setHeader("content-type", extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg");
              response.setHeader("content-length", String(bytes.byteLength));
              response.setHeader("cache-control", "public, max-age=31536000, immutable");
              if (request.method === "HEAD") response.end();
              else response.end(bytes);
            } catch {
              response.statusCode = 404;
              response.setHeader("content-type", "text/plain; charset=utf-8");
              response.setHeader("cache-control", "no-store");
              response.end("Generated image not found");
            }
            return;
          }
        }
        if (publicBasePath && (requestUrl.pathname === publicBasePath || requestUrl.pathname.startsWith(`${publicBasePath}/`))) {
          requestUrl.pathname = requestUrl.pathname.slice(publicBasePath.length) || "/";
        }
        if (await handleEvidenceApi(request, response, requestUrl.pathname, join4(process.cwd(), ".cache", "evidence"))) return;
        if (requestUrl.pathname === "/api/health" && request.method === "GET") {
          const [modelKey, libraryKey, compiler] = await Promise.all([
            dianjingApiKey(),
            shlApiKey(),
            fetch(`${book2worldUpstream}/api/health`, { signal: AbortSignal.timeout(1e4) }).then(async (result) => ({ connected: result.ok, ...await result.json() })).catch(() => ({ connected: false, ready: false }))
          ]);
          const status = { ready: Boolean(modelKey && libraryKey && compiler.connected), modelConfigured: Boolean(modelKey), libraryConfigured: Boolean(libraryKey), compiler };
          response.statusCode = status.ready ? 200 : 503;
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          response.end(JSON.stringify(status));
          return;
        }
        if (requestUrl.pathname === "/api/story/assets/runs" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            const query = typeof payload.query === "string" ? payload.query.trim().slice(0, 120) : "";
            if (!query) throw new Error("\u7F3A\u5C11\u672C\u8F6E\u5178\u6545");
            response.statusCode = 201;
            response.end(JSON.stringify(await createLiveAssetRun(query)));
          } catch (error) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u7D20\u6750\u6E05\u5355\u6CA1\u6709\u5EFA\u7ACB" }));
          }
          return;
        }
        const liveAssetRunMatch = requestUrl.pathname.match(/^\/api\/story\/assets\/runs\/([a-f0-9]{24})$/);
        if (liveAssetRunMatch && request.method === "GET") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            response.statusCode = 200;
            response.end(JSON.stringify(await readLiveAssetRun(liveAssetRunMatch[1])));
          } catch {
            response.statusCode = 404;
            response.end(JSON.stringify({ error: "\u672C\u8F6E\u7D20\u6750\u6E05\u5355\u4E0D\u5B58\u5728" }));
          }
          return;
        }
        const curatedAssetRunMatch = requestUrl.pathname.match(/^\/api\/story\/assets\/runs\/([a-f0-9]{24})\/curated$/);
        if (curatedAssetRunMatch && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            if (!payload.story || typeof payload.story !== "object") throw new Error("\u7F3A\u5C11\u6837\u677F\u6545\u4E8B");
            await recordCuratedLiveAssets(curatedAssetRunMatch[1], payload.story);
            response.statusCode = 200;
            response.end(JSON.stringify(await readLiveAssetRun(curatedAssetRunMatch[1])));
          } catch (error) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u6837\u677F\u7D20\u6750\u6CA1\u6709\u767B\u8BB0" }));
          }
          return;
        }
        if ((request.method === "GET" || request.method === "HEAD") && (requestUrl.pathname === "/compiler" || requestUrl.pathname.startsWith("/compiler/"))) {
          try {
            const upstream = await fetch(`${book2worldUpstream}${requestUrl.pathname}${requestUrl.search}`, { method: request.method });
            response.statusCode = upstream.status;
            response.setHeader("content-type", upstream.headers.get("content-type") || "application/octet-stream");
            response.setHeader("cache-control", upstream.headers.get("cache-control") || "no-store");
            if (request.method === "HEAD") response.end();
            else response.end(Buffer.from(await upstream.arrayBuffer()));
          } catch {
            response.statusCode = 503;
            response.setHeader("content-type", "text/plain; charset=utf-8");
            response.end("\u50CF\u7D20\u4E16\u754C\u670D\u52A1\u6B63\u5728\u6062\u590D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
          }
          return;
        }
        if (requestUrl.pathname === "/api/source/resolve" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const upstream = await fetch(`${book2worldUpstream}/api/resolve`, { method: "POST", headers: { "content-type": "application/json" }, body: await readBody(request) });
            response.statusCode = upstream.status;
            const payload = await upstream.json();
            if (!upstream.ok) response.end(JSON.stringify({ error: payload.error || "\u539F\u5178\u68C0\u7D22\u5931\u8D25" }));
            else {
              const resolution = payload.resolution && typeof payload.resolution === "object" ? payload.resolution : {};
              const canonicalText = typeof resolution.canonicalText === "string" ? normalizeCanonicalText(resolution.canonicalText).slice(0, 12e3) : "";
              response.end(JSON.stringify({ resolution: { ...resolution, canonicalText } }));
            }
          } catch {
            response.statusCode = 503;
            response.end(JSON.stringify({ error: "\u539F\u5178\u68C0\u7D22\u670D\u52A1\u5C1A\u672A\u542F\u52A8" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/book2world/generate" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const upstream = await fetch(`${book2worldUpstream}/api/generate`, { method: "POST", headers: { "content-type": "application/json" }, body: await readBody(request) });
            response.statusCode = upstream.status;
            response.end(await upstream.text());
          } catch {
            response.statusCode = 503;
            response.end(JSON.stringify({ error: "\u8FD0\u884C\u5178\u7C4D\u670D\u52A1\u5C1A\u672A\u542F\u52A8" }));
          }
          return;
        }
        if (requestUrl.pathname.startsWith("/api/book2world/jobs/") && request.method === "GET") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const id = requestUrl.pathname.slice("/api/book2world/jobs/".length).replace(/[^a-zA-Z0-9_-]/g, "");
            const upstream = await fetch(`${book2worldUpstream}/api/jobs/${id}`);
            response.statusCode = upstream.status;
            response.end(await upstream.text());
          } catch {
            response.statusCode = 503;
            response.end(JSON.stringify({ error: "\u8FD0\u884C\u5178\u7C4D\u670D\u52A1\u8FDE\u63A5\u4E2D\u65AD" }));
          }
          return;
        }
        const stableShadowMatch = requestUrl.pathname.match(/^\/shadow\/story\/([a-f0-9]{16})\/?$/);
        if (request.method === "GET" && stableShadowMatch) {
          const entry = await resolveStableShadowExperience(stableShadowMatch[1]);
          const targetMatch = entry?.latest.match(/^\/generated-shadowplays\/([a-f0-9]{24})\/index\.html$/);
          if (!entry || !targetMatch) {
            response.statusCode = 404;
            response.setHeader("content-type", "text/plain; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end("\u76AE\u5F71\u6545\u4E8B\u5730\u5740\u4E0D\u5B58\u5728");
            return;
          }
          try {
            await access2(join4(generatedShadowPlayDirectory, targetMatch[1], "index.html"));
          } catch {
            response.statusCode = 410;
            response.setHeader("content-type", "text/plain; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end("\u76AE\u5F71\u6545\u4E8B\u6B63\u5728\u6062\u590D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u65B0\u8FDB\u5165");
            return;
          }
          try {
            await upgradeGeneratedShadowPlay(targetMatch[1]);
          } catch {
          }
          response.statusCode = 302;
          response.setHeader("location", `${publicPath(entry.latest)}${requestUrl.search}`);
          response.setHeader("cache-control", "no-store");
          response.end();
          return;
        }
        const generatedShadowMatch = requestUrl.pathname.match(/^\/generated-shadowplays\/([a-f0-9]{24})(\/.*)?$/);
        if (request.method === "GET" && generatedShadowMatch) {
          try {
            const requested = decodeURIComponent(generatedShadowMatch[2] || "/");
            const relative = requested === "/" ? "index.html" : normalize(requested.replace(/^\/+/, ""));
            if (relative.startsWith("..") || relative.includes("/../")) throw new Error("invalid path");
            if (relative === "index.html") {
              try {
                await upgradeGeneratedShadowPlay(generatedShadowMatch[1]);
              } catch {
              }
            }
            const bytes = await readFile3(join4(generatedShadowPlayDirectory, generatedShadowMatch[1], relative));
            const contentType = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml" }[extname(relative).toLowerCase()] || "application/octet-stream";
            response.statusCode = 200;
            response.setHeader("content-type", contentType);
            response.setHeader("cache-control", /\.(?:png|jpe?g|webp|svg)$/i.test(relative) ? "public, max-age=31536000, immutable" : "no-cache");
            const isText = /^(text\/|application\/json)/.test(contentType);
            const scoped = isText ? scopeGeneratedShadowText(bytes.toString("utf8")) : bytes;
            response.end(contentType.startsWith("text/html") ? injectDianjingReturn(scoped) : scoped);
            return;
          } catch {
            const stableUrl = !generatedShadowMatch[2] || generatedShadowMatch[2] === "/" || generatedShadowMatch[2] === "/index.html" ? await resolveShadowVersionAlias(generatedShadowMatch[1]) : void 0;
            if (stableUrl && stableUrl !== requestUrl.pathname) {
              response.statusCode = 302;
              response.setHeader("location", stableUrl);
              response.setHeader("cache-control", "no-store");
              response.end();
              return;
            }
            response.statusCode = 404;
            response.setHeader("content-type", "text/plain; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end("\u76AE\u5F71\u7248\u672C\u4E0D\u5B58\u5728");
            return;
          }
        }
        const shadowMatch = requestUrl.pathname.match(/^\/shadow-experiences\/([^/]+)(\/.*)?$/);
        if (request.method === "GET" && shadowMatch) {
          const root = existingShadowExperienceRoots.get(shadowMatch[1]);
          if (!root) {
            next();
            return;
          }
          try {
            const requested = decodeURIComponent(shadowMatch[2] || "/");
            const relative = requested === "/" ? "index.html" : normalize(requested.replace(/^\/+/, ""));
            if (relative.startsWith("..") || relative.includes("/../")) throw new Error("invalid path");
            const bytes = await readFile3(join4(root, relative));
            const contentType = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml" }[extname(relative).toLowerCase()] || "application/octet-stream";
            response.statusCode = 200;
            response.setHeader("content-type", contentType);
            response.setHeader("cache-control", "no-cache");
            response.end(contentType.startsWith("text/html") ? injectDianjingReturn(bytes.toString("utf8")) : bytes);
          } catch {
            response.statusCode = 404;
            response.end("Not found");
          }
          return;
        }
        if (requestUrl.pathname === "/api/shadow/workflow/jobs" && request.method === "POST") {
          try {
            const payload = JSON.parse(await readBody(request));
            const text2 = typeof payload.text === "string" ? payload.text.trim().slice(0, 12e3) : "";
            if (!text2) throw new Error("\u8BF7\u8F93\u5165\u5178\u6545\u3001\u539F\u6587\u6216\u6A21\u7CCA\u7EBF\u7D22");
            const sourceResolution = payload.sourceResolution && typeof payload.sourceResolution === "object" ? payload.sourceResolution : void 0;
            const officialReference = payload.officialReference && typeof payload.officialReference === "object" ? payload.officialReference : void 0;
            const story = payload.story && typeof payload.story === "object" ? payload.story : void 0;
            const seededStory = story ? readShadowStory({ ...story, sourceResolution }) : void 0;
            const canonicalText = typeof sourceResolution?.canonicalText === "string" ? normalizeCanonicalText(sourceResolution.canonicalText).slice(0, 12e3) : "";
            const sourceOnly = payload.sourceOnly === true;
            const workflowInput = { text: text2, sourceResolution, officialReference, story, sourceOnly };
            const workflowIdentity = {
              ...sourceOnly ? { sourceOnly: true } : {},
              text: text2,
              canonicalTextHash: canonicalText ? createHash2("sha256").update(canonicalText).digest("hex") : "",
              seededStory: seededStory ? stableShadowGenerationIdentity(seededStory) : void 0,
              workflow: completeShadowWorkflowVersion,
              sourceResolution: sourceResolutionContractVersion,
              storyCompiler: { version: storyCompilerContractVersion, model: STORY_COMPILER_MODEL, reasoningEffort: STORY_COMPILER_REASONING_EFFORT },
              director: { model: SHADOW_DIRECTOR_MODEL, reasoningEffort: SHADOW_DIRECTOR_REASONING_EFFORT },
              template: shadowTemplateId,
              skeleton: { id: SKELETON_WORKFLOW_ID, version: SKELETON_WORKFLOW_VERSION },
              stageDirection: STAGE_DIRECTION_VERSION,
              visualStaging: VISUAL_STAGING_VERSION
            };
            const job = await beginPersistentDeliveryJob(completeShadowWorkflowNamespace, workflowIdentity, completeShadowWorkflowJobs, (runningJob) => runCompleteShadowWorkflow(workflowInput, runningJob));
            sendDeliveryJob(response, job, true);
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u5B8C\u6574\u76AE\u5F71\u5DE5\u4F5C\u6D41\u6CA1\u6709\u542F\u52A8" }));
          }
          return;
        }
        const completeShadowWorkflowJobMatch = requestUrl.pathname.match(/^\/api\/shadow\/workflow\/jobs\/([a-f0-9]{24})$/);
        if (completeShadowWorkflowJobMatch && request.method === "GET") {
          const id = completeShadowWorkflowJobMatch[1];
          const live = completeShadowWorkflowJobs.get(id);
          const persisted = live || await readPersistedDeliveryJob(completeShadowWorkflowNamespace, id);
          if (!persisted) {
            response.statusCode = 404;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: "\u5B8C\u6574\u76AE\u5F71\u5DE5\u4F5C\u6D41\u4EFB\u52A1\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u63D0\u4EA4\u540C\u4E00\u8F93\u5165\u7EED\u63A5" }));
          } else if (!live && (persisted.status === "queued" || persisted.status === "running")) {
            sendDeliveryJob(response, { ...persisted, status: "failed", error: "\u670D\u52A1\u66FE\u91CD\u542F\uFF1B\u91CD\u65B0\u63D0\u4EA4\u540C\u4E00\u8F93\u5165\u5373\u53EF\u4ECE\u7F13\u5B58\u7EED\u63A5", updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
          } else sendDeliveryJob(response, persisted);
          return;
        }
        if (requestUrl.pathname === "/api/shadow/workflow" && request.method === "GET") {
          response.statusCode = 200;
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          response.end(JSON.stringify({
            schemaVersion: "1.0.0",
            id: "shouzhudaitu-complete-generative-workflow-v2",
            version: completeShadowWorkflowVersion,
            template: shadowTemplateId,
            skeletonWorkflow: { id: SKELETON_WORKFLOW_ID, version: SKELETON_WORKFLOW_VERSION },
            director: { model: SHADOW_DIRECTOR_MODEL, reasoningEffort: SHADOW_DIRECTOR_REASONING_EFFORT },
            stages: ["\u539F\u5178\u4E0E\u5B8C\u6574\u539F\u6587", "\u4E0A\u56FE\u53E4\u7C4D\u6838\u9A8C", "\u524D\u60C5\uFF0F\u6B63\u620F\uFF0F\u5C3E\u58F0", "\u89D2\u8272\uFF0F\u573A\u666F\uFF0F\u9053\u5177\u95ED\u5305", "\u9884\u5236\u5206\u7C7B SVG \u9AA8\u67B6", "\u5E76\u53D1\u7A7A\u821E\u53F0\uFF0F\u9053\u5177\uFF0F\u76AE\u6599", "\u9010\u5E55\u76F4\u63A5\u5173\u8282\u52A8\u4F5C", "\u5B88\u682A\u5F85\u5154\u6BCD\u7248\u64AD\u653E\u5668", "\u6280\u672F\u95E8\u7981\u4E0E\u7528\u6237\u89C6\u89C9\u9A8C\u6536"],
            resumable: true,
            persistentJobs: true,
            visualAcceptance: "user"
          }));
          return;
        }
        if (requestUrl.pathname === "/api/shadow/jobs" && request.method === "POST") {
          try {
            const payload = JSON.parse(await readBody(request));
            const story = readShadowStory(payload.story);
            const job = beginDeliveryJob("shadow", stableShadowGenerationIdentity(story), shadowDeliveryJobs, (runningJob) => generateShadowPlay(story, (progress) => {
              runningJob.progress = progress;
              runningJob.updatedAt = progress.updatedAt;
            }));
            sendDeliveryJob(response, job, true);
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u76AE\u5F71\u4EFB\u52A1\u6CA1\u6709\u542F\u52A8" }));
          }
          return;
        }
        const shadowJobMatch = requestUrl.pathname.match(/^\/api\/shadow\/jobs\/([a-f0-9]{24})$/);
        if (shadowJobMatch && request.method === "GET") {
          const job = shadowDeliveryJobs.get(shadowJobMatch[1]);
          if (!job) {
            response.statusCode = 404;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: "\u76AE\u5F71\u540E\u53F0\u4EFB\u52A1\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u63D0\u4EA4" }));
          } else sendDeliveryJob(response, job);
          return;
        }
        if (requestUrl.pathname === "/api/shadow" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            const story = readShadowStory(payload.story);
            const output = await generateShadowPlay(story);
            response.statusCode = 200;
            response.end(JSON.stringify(output));
          } catch (error) {
            console.error("[shadow-sync]", error);
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u76AE\u5F71\u620F\u751F\u6210\u5931\u8D25" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/shl/reference" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            const input = {
              query: typeof payload.query === "string" ? payload.query.trim().slice(0, 120) : "",
              title: typeof payload.title === "string" ? payload.title.trim().slice(0, 120) : "",
              source: typeof payload.source === "string" ? payload.source.trim().slice(0, 160) : "",
              people: Array.isArray(payload.people) ? payload.people.filter((item) => typeof item === "string").slice(0, 5) : []
            };
            response.statusCode = 200;
            response.end(JSON.stringify(await queryShlReference(input)));
          } catch {
            response.statusCode = 200;
            response.end(JSON.stringify({ provider: "\u4E0A\u6D77\u56FE\u4E66\u9986\u5F00\u653E\u6570\u636E", dataset: "\u53E4\u7C4D\u77E5\u8BC6\u5E93", query: "", connected: false, apiKeyUsed: true, resultCount: 0, highlights: [], matches: [], records: [], queries: [], referenceUrl: "https://data1.library.sh.cn/developguide", sourceBoundary: "\u4E0A\u56FE\u6838\u9A8C\u5F02\u5E38\u65F6\u81EA\u52A8\u6CBF\u7528\u539F\u7F16\u8BD1\u7ED3\u679C\uFF1B\u4E0D\u8BA9\u5916\u90E8\u8D44\u6599\u963B\u65AD\u4E09\u4E2A\u4F53\u9A8C\u3002" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/story/polish" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            if (!payload.story || typeof payload.story !== "object") throw new Error("\u7F3A\u5C11\u6545\u4E8B\u6570\u636E");
            const roles = await polishRoleCopy(payload.story);
            response.statusCode = 200;
            response.end(JSON.stringify({ roles }));
          } catch (error) {
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u89D2\u8272\u6587\u6848\u7CBE\u4FEE\u5931\u8D25" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/story/jobs" && request.method === "POST") {
          try {
            const payload = JSON.parse(await readBody(request));
            const query = typeof payload.query === "string" ? payload.query.trim().slice(0, 12e3) : "";
            const assetRunId = safeLiveAssetRunId(payload.assetRunId);
            if (!query) throw new Error("\u8BF7\u8F93\u5165\u5178\u6545");
            const job = beginDeliveryJob("story", { query, assetRunId }, storyDeliveryJobs, async () => {
              const organized = await organizeStory(query);
              const result = { schemaVersion: "1.0.0", query, ...organized.output, generatedBy: "AI" };
              if (assetRunId) await recordStoryLiveAssets(assetRunId, result, organized.cached ? "cache" : "generated");
              return result;
            });
            sendDeliveryJob(response, job, true);
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u6545\u4E8B\u4EFB\u52A1\u6CA1\u6709\u542F\u52A8" }));
          }
          return;
        }
        const storyDeliveryJobMatch = requestUrl.pathname.match(/^\/api\/story\/jobs\/([a-f0-9]{24})$/);
        if (storyDeliveryJobMatch && request.method === "GET") {
          const job = storyDeliveryJobs.get(storyDeliveryJobMatch[1]);
          if (!job) {
            response.statusCode = 404;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: "\u6545\u4E8B\u540E\u53F0\u4EFB\u52A1\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u63D0\u4EA4" }));
          } else sendDeliveryJob(response, job);
          return;
        }
        if (requestUrl.pathname === "/api/story/image/jobs" && request.method === "POST") {
          try {
            const payload = JSON.parse(await readBody(request));
            const story = readSceneImageRequest(payload.story);
            const assetRunId = safeLiveAssetRunId(payload.assetRunId);
            const job = beginDeliveryJob("scene-image", { story, assetRunId }, sceneImageDeliveryJobs, async () => {
              const output = await generateSceneImage(story);
              if (assetRunId) await recordSceneImageLiveAsset(assetRunId, output);
              return output;
            });
            sendDeliveryJob(response, job, true);
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u4E3B\u753B\u9762\u4EFB\u52A1\u6CA1\u6709\u542F\u52A8" }));
          }
          return;
        }
        const sceneImageJobMatch = requestUrl.pathname.match(/^\/api\/story\/image\/jobs\/([a-f0-9]{24})$/);
        if (sceneImageJobMatch && request.method === "GET") {
          const job = sceneImageDeliveryJobs.get(sceneImageJobMatch[1]);
          if (!job) {
            response.statusCode = 404;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: "\u4E3B\u753B\u9762\u540E\u53F0\u4EFB\u52A1\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u63D0\u4EA4" }));
          } else sendDeliveryJob(response, job);
          return;
        }
        if (requestUrl.pathname === "/api/story/image/hotspots" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            const located = await locateRoleHotspots(readRoleHotspotRequest(payload));
            const hotspots = located.hotspots;
            const assetRunId = safeLiveAssetRunId(payload.assetRunId);
            if (assetRunId) await recordHotspotLiveAsset(assetRunId, hotspots, located.cached ? "cache" : "generated");
            response.statusCode = 200;
            response.end(JSON.stringify({ hotspots }));
          } catch (error) {
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u4EBA\u7269\u5B9A\u4F4D\u5931\u8D25" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/story/image" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            const output = await generateSceneImage(readSceneImageRequest(payload.story));
            response.statusCode = 200;
            response.end(JSON.stringify(output));
          } catch (error) {
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u56FE\u7247\u751F\u6210\u5931\u8D25" }));
          }
          return;
        }
        if (request.url !== "/api/story" || request.method !== "POST") return next();
        response.setHeader("content-type", "application/json; charset=utf-8");
        response.setHeader("cache-control", "no-store");
        try {
          const payload = JSON.parse(await readBody(request));
          const query = typeof payload.query === "string" ? payload.query.trim().slice(0, 12e3) : "";
          if (!query) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: "\u8BF7\u8F93\u5165\u5178\u6545" }));
            return;
          }
          const output = (await organizeStory(query)).output;
          response.statusCode = 200;
          response.end(JSON.stringify({ schemaVersion: "1.0.0", query, ...output, generatedBy: "AI" }));
        } catch (error) {
          response.statusCode = 502;
          response.end(JSON.stringify({ error: error instanceof Error ? error.message : "AI \u6574\u7406\u5931\u8D25" }));
        }
      });
    }
  };
}
var vite_config_default = defineConfig({
  base: publicBasePath ? `${publicBasePath}/` : "/",
  plugins: [storyApi()],
  server: {
    port: 8799,
    strictPort: true,
    allowedHosts: allowedDeploymentHosts,
    watch: {
      ignored: [
        "**/.cache/**",
        "**/public/generated/**",
        "**/public/generated-shadowplays/**"
      ]
    }
  }
});
export {
  compileExceptionalRolePuppetManifest,
  vite_config_default as default
};

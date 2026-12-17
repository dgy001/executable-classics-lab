import { STORY_PLAN_VERSION, STORY_PLAN_PROMPT, storyPlanSchema, loadStoryDirector, assertVisibleShadowCast, type StoryPlan } from "./shadow-workflow/story-plan.ts";
import { DIRECT_PERFORMANCE_VERSION, DIRECT_PERFORMANCE_MODEL, performanceMessages, parsePerformanceHtml, performancePlayer, type PerformanceInput } from "./shadow-workflow/direct-performance.ts";
import { readImageResponse } from "./image-response.ts";
import { handleEvidenceApi } from "./evidence-api";
import { alignSkinToRig } from "./shadow-workflow/skin-alignment.ts";
import { rigPartMotionFactor, resolveRigChannelBindings } from "./shadow-workflow/rig-motion.ts";
import { applyDirectorAssetRepair, inspectStagePropConflicts } from "./shadow-workflow/director-assets.ts";
import { applySharedStageScales, propReleaseNeeded, STAGE_DIRECTION_VERSION, type StageScale } from "./shadow-workflow/stage-scales.ts";
import { validateSceneContacts, type ShadowContact } from "./shadow-workflow/stage-contacts.ts";
import { applyVisualStaging, mergeVisualStagingCorrection, mergeVisualSceneRepairs, visualStagingSchema, visualStagingRepairSchema, visualRehearsalReviewSchema, VISUAL_REHEARSAL_REVIEW_INSTRUCTIONS, type VisualRehearsalIssue, VISUAL_STAGING_VERSION, VISUAL_STAGING_INSTRUCTIONS, type VisualSceneStaging, type VisualPropGeometry, type VisualStagingPlan } from './shadow-workflow/visual-staging.ts';
import {renderShadowRehearsal, interactionRehearsalShots, type RehearsalShot} from './shadow-workflow/rehearsal.ts';
import {splitRootFacing} from './shadow-workflow/root-facing.ts';
import {selfReachPoses} from './shadow-workflow/self-reach.ts';
import {shadowRuntimeVersion} from './shadow-workflow/runtime-version.ts';
import {injectShadowPageRecovery} from './shadow-workflow/page-recovery.ts';
import { shadowStoryFromSource } from "./shadow-workflow/source-story.ts";
import { basicShadowImage } from './shadow-workflow/continuity-art.ts';
import {solveTwoBoneReach,solveReachPlacement,solveReachGroup,sampleReachGoals,reachJointRange} from './shadow-workflow/reach-kinematics.ts';
import { fetchAIResponse, fetchChatCompletion } from "../book2world-mvp/lib/chat-transport.mjs";
import { normalizeSourceIdentity } from "../book2world-mvp/lib/source-identity.mjs";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { access, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import sharp from "sharp";
// The live host has 2 GB RAM. Keep libvips' native work/cache bounded as well as
// serializing skin assembly; otherwise completed jobs leave large native buffers.
sharp.concurrency(1);
sharp.cache({ memory: 32, files: 0, items: 16 });
import { removeShadowMatte as removeGreenMatte } from "./shadow-workflow/matte.ts";
import { normalizeCanonicalText } from "./src/canonical-text.ts";
import { normalizeStoryMode, assertPlayableStory, validSceneDuration } from "./story-validation.ts";
import { MICRO_STORY_VERSION, MICRO_STORY_MIN_SCENES } from "./shadow-workflow/story-direction.ts";
import { PROP_STATE_VERSION, PROP_STATE_INSTRUCTIONS, propStateSchema, propStateContext, applyPropStates, type PropStatePlan } from "./shadow-workflow/prop-states.ts";
import {
  HUAXIAN_STYLE_PACK,
  SKELETON_GENERATION_GUIDE,
  SKELETON_WORKFLOW_ID,
  SKELETON_WORKFLOW_VERSION,
  constrainSkinToRig,
  createMotionContract,
  createLegacyPuppetManifests,
  createPrebuiltPuppetManifest,
  createStageManifest,
  ensureRigReference,
  inspectDirectorIntegrity,
  renderRigTestSheet,
  renderStageLayers,
  rigPromptContract,
  validatePuppetManifest,
  validatePuppetManifestGeometry,
  normalizeRigMaskSvg,
  type PuppetManifest,
  type RigConformanceAudit,
  type StageLayerBundle,
} from "./shadow-workflow/index.ts";

const DIANJING_REASONING_MODEL = "gpt-5.6-luna";
const STORY_COMPILER_MODEL = "gpt-5.6-sol";
const STORY_COMPILER_REASONING_EFFORT = "medium" as const;
const SHADOW_DIRECTOR_MODEL = process.env.DIANJING_SHADOW_DIRECTOR_MODEL?.trim() || "gpt-6-astra";
const SHADOW_DETAIL_MODEL = "gpt-5.6-sol";
const SHADOW_DIRECTOR_REASONING_EFFORT = "medium" as const;
const directPerformanceEnabled = process.env.DIANJING_SHADOW_PERFORMANCE !== "legacy";

const storySchema = {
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
      type: "array", minItems: 1, maxItems: 5,
      items: {
        type: "object",
        properties: {
          id: { type: "string" }, name: { type: "string" }, identity: { type: "string", maxLength: 40 },
          anchorType: { type: "string", enum: ["figure", "artifact"] }, anchorLabel: { type: "string", maxLength: 24 },
          x: { type: "number", minimum: 15, maximum: 85 }, y: { type: "number", minimum: 15, maximum: 85 },
          known: { type: "array", minItems: 1, items: { type: "string", maxLength: 42 } },
          hears: { type: "string", maxLength: 42 }, intent: { type: "string", maxLength: 30 }, misbelief: { type: "string", maxLength: 80 }, momentPrompt: { type: "string", maxLength: 160 }, momentReveal: { type: "string", maxLength: 72 },
          sourceAction: { type: "string", maxLength: 100 }, sourceActionPlain: { type: "string", maxLength: 52 },
          choiceLabel: { type: "string", maxLength: 24 }, choiceResult: { type: "string", maxLength: 64 },
          relations: {
            type: "array", maxItems: 3,
            items: {
              type: "object",
              properties: { targetId: { type: "string" }, label: { type: "string" } },
              required: ["targetId", "label"], additionalProperties: false,
            },
          },
        },
        required: ["id", "name", "identity", "anchorType", "anchorLabel", "x", "y", "known", "hears", "intent", "misbelief", "momentPrompt", "momentReveal", "sourceAction", "sourceActionPlain", "choiceLabel", "choiceResult", "relations"],
        additionalProperties: false,
      },
    },
    epilogue: { type: "array", minItems: 1, items: { type: "string" } },
    aftermath: { type: "string" },
    artwork: { type: "string", enum: ["hongmen", "yueyang"] },
    imagePrompt: { type: "string" },
    motionPreset: { type: "string", enum: ["firelight", "mist", "dust", "rain", "still"] },
  },
  required: ["title", "era", "source", "sourceExcerpt", "experienceMode", "dramaticEngine", "emotionalCore", "premise", "prologue", "sceneTitle", "sceneMoment", "sceneRationale", "observations", "roles", "epilogue", "aftermath", "artwork", "imagePrompt", "motionPreset"],
  additionalProperties: false,
};

const promptUrl = new URL("./prompts/story-compiler-v1.md", import.meta.url);
const roleCopyPromptUrl = new URL("./prompts/role-copy-editor-v1.md", import.meta.url);
const generatedImageDirectory = fileURLToPath(new URL("./public/generated", import.meta.url));
const publicAssetDirectory = fileURLToPath(new URL("./public/assets", import.meta.url));
const storyCacheDirectory = fileURLToPath(new URL("./.cache/stories", import.meta.url));
const hotspotCacheDirectory = fileURLToPath(new URL("./.cache/hotspots", import.meta.url));
const liveAssetRunDirectory = fileURLToPath(new URL("./.cache/live-assets", import.meta.url));
const roleCopyCacheDirectory = fileURLToPath(new URL("./.cache/role-copy", import.meta.url));
const shadowCacheDirectory = fileURLToPath(new URL("./.cache/shadow", import.meta.url));
const deliveryJobCacheDirectory = fileURLToPath(new URL("./.cache/delivery-jobs", import.meta.url));
const shadowRegistryPath = fileURLToPath(new URL("./.cache/shadow/registry.json", import.meta.url));
const shadowAssetDirectory = fileURLToPath(new URL("./public/generated/shadow", import.meta.url));
const generatedShadowPlayDirectory = fileURLToPath(new URL("./public/generated-shadowplays", import.meta.url));
const shadowRigKinds = { human: true, warrior: true, elder: true, woman: true, child: true, rabbit: true, tiger: true, dragon: true, animal: true } as const;
const shadowWorkflowPath = fileURLToPath(new URL("../皮影戏生成器-完整工作流.md", import.meta.url));
const shouzhudaituMasterStylesPath = fileURLToPath(new URL("../shouzhudaitu-shadowplay/styles.css", import.meta.url));
const shadowRuntimeMasterPath = fileURLToPath(new URL("./shadow-runtime-master.js", import.meta.url));
const shadowTemplateId = `shouzhudaitu-${MICRO_STORY_VERSION}`;
const publicBasePath = `/${String(process.env.DIANJING_PUBLIC_BASE_PATH || "").replace(/^\/+|\/+$/g, "")}`.replace(/^\/$/, "");
const publicPath = (value: string): string => `${publicBasePath}${value.startsWith("/") ? value : `/${value}`}`;
const allowedDeploymentHosts = String(process.env.DIANJING_ALLOWED_HOSTS || "").split(",").map((host) => host.trim()).filter(Boolean);
const book2worldUpstream = String(process.env.DIANJING_BOOK2WORLD_UPSTREAM || "http://127.0.0.1:4173").replace(/\/+$/, "");
const existingShadowExperienceRoots = new Map<string, string>([
  ["hongmen", fileURLToPath(new URL("../hongmen-shadowplay-full/", import.meta.url))],
  ["shouzhudaitu", fileURLToPath(new URL("../shouzhudaitu-shadowplay/", import.meta.url))],
  ["wusong", fileURLToPath(new URL("../wusong-tiger-shadowplay/", import.meta.url))],
  ["pipa", fileURLToPath(new URL("../pipa-tree-shadowplay/", import.meta.url))],
  ["juejiaoshu", fileURLToPath(new URL("../juejiaoshu-shadowplay/", import.meta.url))],
]);
const imageJobs = new Map<string, Promise<GeneratedImage>>();
interface OrganizedStoryResult {
  output: Record<string, unknown>;
  cached: boolean;
}
const storyJobs = new Map<string, Promise<OrganizedStoryResult>>();
interface LocatedRoleHotspots {
  hotspots: RoleHotspot[];
  cached: boolean;
}
const hotspotJobs = new Map<string, Promise<LocatedRoleHotspots>>();
const roleCopyJobs = new Map<string, Promise<PolishedRoleCopy[]>>();
type DeliveryJobStatus = "queued" | "running" | "complete" | "failed";
interface DeliveryJob<T> {
  id: string;
  status: DeliveryJobStatus;
  result?: T;
  progress?: unknown;
  error?: string;
  updatedAt: string;
}
type ShadowAssetKind = "role" | "background" | "prop" | "motion";
type ShadowAssetOrigin = "generated-now" | "generated-cache" | "local-fallback";
interface ShadowAssetArrival {
  id: string;
  kind: ShadowAssetKind;
  label: string;
  fileName: string;
  arrivedAt: string;
  previewUrl?: string;
  origin: ShadowAssetOrigin;
}
interface ShadowAssetProgress {
  schemaVersion: "1.0.0";
  stage: "planning" | "rigging" | "generating" | "assembling" | "complete";
  message: string;
  storyPreview?: { title: string; scenes: Array<{ title: string; plain: string }> };
  roles: { completed: number; total: number };
  backgrounds: { completed: number; total: number };
  props: { completed: number; total: number };
  motion: { completed: number; total: number };
  arrivals: ShadowAssetArrival[];
  updatedAt: string;
  manifestUrl?: string;
  experienceUrl?: string;
}
const sceneImageDeliveryJobs = new Map<string, DeliveryJob<GeneratedImage>>();
const shadowDeliveryJobs = new Map<string, DeliveryJob<ShadowPackage>>();
const storyDeliveryJobs = new Map<string, DeliveryJob<Record<string, unknown>>>();
interface CompleteShadowWorkflowResult {
  schemaVersion: "1.0.0";
  query: string;
  sourceResolution: Record<string, unknown>;
  officialReference?: Record<string, unknown>;
  story: Record<string, unknown>;
  shadow: ShadowPackage;
}
function usableShadowWorkflow(result: CompleteShadowWorkflowResult): boolean {
  return Boolean(result.shadow?.roles?.length && result.shadow.scenes?.some(scene => scene.roles?.length));
}
interface CompleteShadowWorkflowInput {
  text: string;
  sourceResolution?: Record<string, unknown>;
  officialReference?: Record<string, unknown>;
  story?: Record<string, unknown>;
  sourceOnly?: boolean;
}
interface CompleteShadowWorkflowProgress {
  schemaVersion: "1.0.0";
  stage: "resolving-source" | "checking-library" | "organizing-story" | "generating-shadow" | "complete";
  message: string;
  sourceTitle?: string;
  shadow?: ShadowAssetProgress;
  updatedAt: string;
}
const completeShadowWorkflowNamespace = "complete-shadow-workflow-v2";
const completeShadowWorkflowVersion = "2.0.0";
const sourceResolutionContractVersion = "canonical-source-v2";
const storyCompilerContractVersion = "complete-story-arc-v1";
interface ShadowHotReloadRuntimeState {
  shadowJobs: Map<string, Promise<ShadowPackage>>;
  completeShadowWorkflowJobs: Map<string, DeliveryJob<CompleteShadowWorkflowResult>>;
  deliveryJobPersistenceQueues: Map<string, Promise<void>>;
}
const hotReloadGlobal = globalThis as typeof globalThis & { __dianjingShadowRuntimeState?: ShadowHotReloadRuntimeState };
const shadowHotReloadRuntime = hotReloadGlobal.__dianjingShadowRuntimeState ||= {
  shadowJobs: new Map<string, Promise<ShadowPackage>>(),
  completeShadowWorkflowJobs: new Map<string, DeliveryJob<CompleteShadowWorkflowResult>>(),
  deliveryJobPersistenceQueues: new Map<string, Promise<void>>(),
};
const shadowJobs = shadowHotReloadRuntime.shadowJobs;
const completeShadowWorkflowJobs = shadowHotReloadRuntime.completeShadowWorkflowJobs;
const deliveryJobPersistenceQueues = shadowHotReloadRuntime.deliveryJobPersistenceQueues;
const shadowImageWaiters: Array<() => void> = [];
const shadowAuditWaiters: Array<() => void> = [];
let activeShadowImages = 0;
let activeShadowAudits = 0;
let shadowRegistryQueue: Promise<void> = Promise.resolve();
const maxConcurrentShadowImages = Math.min(8, Math.max(1, Number(process.env.DIANJING_SHADOW_IMAGE_CONCURRENCY || 4) || 4));
const maxConcurrentShadowAudits = 3;
let localProxyKeyPromise: Promise<string | undefined> | undefined;

function beginDeliveryJob<T>(namespace: string, keySource: unknown, jobs: Map<string, DeliveryJob<T>>, producer: (job: DeliveryJob<T>) => Promise<T>): DeliveryJob<T> {
  const id = createHash("sha256").update(`${namespace}:${JSON.stringify(keySource)}`).digest("hex").slice(0, 24);
  const existing = jobs.get(id);
  if (existing && existing.status !== "failed") return existing;
  const job: DeliveryJob<T> = { id, status: "queued", updatedAt: new Date().toISOString() };
  jobs.set(id, job);
  void Promise.resolve().then(async () => {
    job.status = "running";
    job.updatedAt = new Date().toISOString();
    try {
      job.result = await producer(job);
      job.status = "complete";
    } catch (error) {
      job.error = error instanceof Error ? error.message : "后台生成失败";
      job.status = "failed";
    }
    job.updatedAt = new Date().toISOString();
  });
  return job;
}

function deliveryJobId(namespace: string, keySource: unknown): string {
  return createHash("sha256").update(`${namespace}:${JSON.stringify(keySource)}`).digest("hex").slice(0, 24);
}

function deliveryJobCachePath(namespace: string, id: string): string {
  return join(deliveryJobCacheDirectory, namespace.replace(/[^a-zA-Z0-9_-]/g, "-"), `${id}.json`);
}

async function persistDeliveryJob<T>(namespace: string, job: DeliveryJob<T>): Promise<void> {
  const target = deliveryJobCachePath(namespace, job.id);
  const snapshot = JSON.stringify(job);
  const previous = deliveryJobPersistenceQueues.get(target) || Promise.resolve();
  const task = previous.catch(() => undefined).then(async () => {
    const temporary = `${target}.${randomBytes(5).toString("hex")}.next`;
    await mkdir(join(target, ".."), { recursive: true });
    await writeFile(temporary, snapshot, "utf8");
    await rename(temporary, target);
  });
  deliveryJobPersistenceQueues.set(target, task);
  try {
    await task;
  } finally {
    if (deliveryJobPersistenceQueues.get(target) === task) deliveryJobPersistenceQueues.delete(target);
  }
}

async function readPersistedDeliveryJob<T>(namespace: string, id: string): Promise<DeliveryJob<T> | undefined> {
  try {
    const job = JSON.parse(await readFile(deliveryJobCachePath(namespace, id), "utf8")) as DeliveryJob<T>;
    return job.id === id && ["queued", "running", "complete", "failed"].includes(job.status) ? job : undefined;
  } catch {
    return undefined;
  }
}

async function beginPersistentDeliveryJob<T>(namespace: string, keySource: unknown, jobs: Map<string, DeliveryJob<T>>, producer: (job: DeliveryJob<T>) => Promise<T>, usable: (result: T) => boolean = () => true): Promise<DeliveryJob<T>> {
  const id = deliveryJobId(namespace, keySource);
  const live = jobs.get(id);
  if (live && live.status !== "failed" && (live.status !== "complete" || live.result && usable(live.result))) return live;
  const persisted = await readPersistedDeliveryJob<T>(namespace, id);
  // Another identical submission can claim this job while storage is read.
  const claimed = jobs.get(id);
  if (claimed && claimed.status !== "failed" && (claimed.status !== "complete" || claimed.result && usable(claimed.result))) return claimed;
  if (persisted?.status === "complete" && persisted.result && usable(persisted.result)) {
    jobs.set(id, persisted);
    return persisted;
  }
  const job: DeliveryJob<T> = { id, status: "queued", updatedAt: new Date().toISOString() };
  jobs.set(id, job);
  await persistDeliveryJob(namespace, job);
  void Promise.resolve().then(async () => {
    job.status = "running";
    job.updatedAt = new Date().toISOString();
    await persistDeliveryJob(namespace, job);
    try {
      job.result = await producer(job);
      if (!usable(job.result)) throw new Error("生成结果缺少必要内容，已保留进度，请继续制作");
      job.status = "complete";
    } catch (error) {
      job.error = error instanceof Error ? error.message : "后台生成失败";
      job.status = "failed";
    }
    job.updatedAt = new Date().toISOString();
    await persistDeliveryJob(namespace, job);
  });
  return job;
}

async function updatePersistentDeliveryProgress<T>(namespace: string, job: DeliveryJob<T>, progress: unknown): Promise<void> {
  job.progress = progress;
  job.updatedAt = new Date().toISOString();
  await persistDeliveryJob(namespace, job);
}

function sendDeliveryJob<T>(response: import("node:http").ServerResponse, job: DeliveryJob<T>, created = false): void {
  response.statusCode = created ? 202 : 200;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", "no-store");
  response.end(JSON.stringify({ jobId: job.id, status: job.status, progress: job.progress, result: job.result, error: job.error, updatedAt: job.updatedAt }));
}

async function dianjingApiKey(): Promise<string | undefined> {
  const configured = process.env.DIANJING_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
  if (configured) return configured;
  localProxyKeyPromise ||= readFile("/opt/homebrew/etc/cliproxyapi.conf", "utf8").then((content) => {
    const match = content.match(/^api-keys:\s*\n(?:[ \t]*(?:#.*)?\n)*[ \t]*-[ \t]*["']?([^"'\s#]+)/m);
    return match?.[1]?.trim() || undefined;
  }).catch(() => undefined);
  return localProxyKeyPromise;
}

interface SceneImageRole {
  id: string;
  name: string;
  identity: string;
  anchorType: "figure" | "artifact";
  anchorLabel: string;
  x: number;
  y: number;
}

interface SceneImageRequest {
  title: string;
  era: string;
  sceneTitle: string;
  sceneMoment: string;
  sceneRationale: string;
  imagePrompt: string;
  officialEvidence: string;
  roles: SceneImageRole[];
}

interface GeneratedImage {
  imageUrl: string;
  cached: boolean;
  model: string;
}

type LiveAssetReceiptId = "story" | "narrative" | "main-image" | "hotspots";
type LiveAssetOrigin = "generated" | "cache" | "curated";
interface LiveAssetReceipt {
  id: LiveAssetReceiptId;
  kind: "story" | "narrative" | "image" | "hotspots";
  label: string;
  fileName: string;
  arrivedAt: string;
  bytes: number;
  sha256: string;
  summary: string;
  count: number;
  total: number;
  origin: LiveAssetOrigin;
  previewUrl?: string;
}
interface LiveAssetManifest {
  schemaVersion: "1.0.0";
  runId: string;
  query: string;
  startedAt: string;
  updatedAt: string;
  receipts: LiveAssetReceipt[];
}
const liveAssetRunQueues = new Map<string, Promise<void>>();

function safeLiveAssetRunId(value: unknown): string {
  const runId = typeof value === "string" ? value.trim() : "";
  return /^[a-f0-9]{24}$/.test(runId) ? runId : "";
}

function liveAssetManifestPath(runId: string): string {
  return join(liveAssetRunDirectory, runId, "manifest.json");
}

async function queueLiveAssetRun(runId: string, task: () => Promise<void>): Promise<void> {
  const previous = liveAssetRunQueues.get(runId) || Promise.resolve();
  const current = previous.catch(() => undefined).then(task);
  liveAssetRunQueues.set(runId, current);
  try {
    await current;
  } finally {
    if (liveAssetRunQueues.get(runId) === current) liveAssetRunQueues.delete(runId);
  }
}

async function createLiveAssetRun(query: string): Promise<LiveAssetManifest> {
  const runId = randomBytes(12).toString("hex");
  const now = new Date().toISOString();
  const manifest: LiveAssetManifest = { schemaVersion: "1.0.0", runId, query, startedAt: now, updatedAt: now, receipts: [] };
  await mkdir(join(liveAssetRunDirectory, runId), { recursive: true });
  await writeFile(liveAssetManifestPath(runId), JSON.stringify(manifest, null, 2), "utf8");
  return manifest;
}

async function readLiveAssetRun(runId: string): Promise<LiveAssetManifest> {
  const pending = liveAssetRunQueues.get(runId);
  if (pending) await pending.catch(() => undefined);
  return JSON.parse(await readFile(liveAssetManifestPath(runId), "utf8")) as LiveAssetManifest;
}

async function recordLiveAsset(runId: string, input: Omit<LiveAssetReceipt, "arrivedAt" | "bytes" | "sha256">, payload: string | Buffer, writeCopy = true): Promise<void> {
  if (!safeLiveAssetRunId(runId)) return;
  await queueLiveAssetRun(runId, async () => {
    const directory = join(liveAssetRunDirectory, runId);
    const bytes = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, "utf8");
    await mkdir(directory, { recursive: true });
    if (writeCopy) await writeFile(join(directory, input.fileName), bytes);
    const manifest = JSON.parse(await readFile(liveAssetManifestPath(runId), "utf8")) as LiveAssetManifest;
    const receipt: LiveAssetReceipt = {
      ...input,
      arrivedAt: new Date().toISOString(),
      bytes: bytes.byteLength,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
    manifest.receipts = [...manifest.receipts.filter((item) => item.id !== receipt.id), receipt]
      .sort((left, right) => left.arrivedAt.localeCompare(right.arrivedAt));
    manifest.updatedAt = receipt.arrivedAt;
    await writeFile(liveAssetManifestPath(runId), JSON.stringify(manifest, null, 2), "utf8");
  });
}

async function recordStoryLiveAssets(runId: string, story: Record<string, unknown>, origin: LiveAssetOrigin): Promise<void> {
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
      const value = role && typeof role === "object" ? role as Record<string, unknown> : {};
      return { id: value.id, name: value.name, identity: value.identity };
    }),
  };
  await recordLiveAsset(runId, {
    id: "story", kind: "story", label: "故事结构", fileName: "故事结构.json",
    summary: `${roles.length}位人物已编排`, count: 1, total: 1, origin,
  }, JSON.stringify(structure, null, 2));
  await recordLiveAsset(runId, {
    id: "narrative", kind: "narrative", label: "前情与尾声", fileName: "前情与尾声.json",
    summary: `${prologue.length + epilogue.length}段已编排`, count: 2, total: 2, origin,
  }, JSON.stringify({ prologue, epilogue }, null, 2));
}

async function recordSceneImageLiveAsset(runId: string, output: GeneratedImage): Promise<void> {
  if (!safeLiveAssetRunId(runId)) return;
  const fileName = output.imageUrl.split("/").pop()?.split("?")[0] || "";
  if (!/^[a-f0-9]{16,64}\.(png|jpg|jpeg|webp)$/.test(fileName)) return;
  const bytes = await readFile(join(generatedImageDirectory, fileName));
  await recordLiveAsset(runId, {
    id: "main-image", kind: "image", label: "唯一主画面", fileName,
    summary: output.cached ? "主画面已从生成存档抵达" : "主画面已生成",
    count: 1, total: 1, origin: output.cached ? "cache" : "generated", previewUrl: output.imageUrl,
  }, bytes, false);
}

async function recordHotspotLiveAsset(runId: string, hotspots: RoleHotspot[], origin: LiveAssetOrigin = "generated"): Promise<void> {
  if (!safeLiveAssetRunId(runId)) return;
  const payload = JSON.stringify({ hotspots }, null, 2);
  await recordLiveAsset(runId, {
    id: "hotspots", kind: "hotspots", label: "人物热点", fileName: "人物热点.json",
    summary: `${hotspots.length}个点击点已校准`, count: hotspots.length, total: hotspots.length, origin,
  }, payload);
}

async function recordCuratedLiveAssets(runId: string, story: Record<string, unknown>): Promise<void> {
  await recordStoryLiveAssets(runId, story, "curated");
  const imageUrl = typeof story.imageUrl === "string" ? story.imageUrl : "";
  const fileName = imageUrl.split("/").pop()?.split("?")[0] || "";
  if (/^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp)$/.test(fileName)) {
    const bytes = await readFile(join(publicAssetDirectory, fileName));
    await recordLiveAsset(runId, {
      id: "main-image", kind: "image", label: "唯一主画面", fileName,
      summary: "样板主画面已读取", count: 1, total: 1, origin: "curated", previewUrl: imageUrl,
    }, bytes, false);
  }
  const roles = Array.isArray(story.roles) ? story.roles as Array<Record<string, unknown>> : [];
  const hotspots = roles.flatMap((role) => {
    const id = typeof role.id === "string" ? role.id : "";
    const x = Number(role.x), y = Number(role.y);
    return id && Number.isFinite(x) && Number.isFinite(y) ? [{ id, x, y }] : [];
  });
  if (hotspots.length) await recordHotspotLiveAsset(runId, hotspots, "curated");
}

interface ShlReferenceRequest {
  query: string;
  title: string;
  source: string;
  people: string[];
}

const shlUpstreamTimeoutMs = 20_000;

async function shlApiKey(): Promise<string | undefined> {
  const configured = process.env.SHL_OPEN_DATA_API_KEY?.trim();
  if (configured) return configured;
  try {
    const environment = await readFile(fileURLToPath(new URL("../zaojing/.env", import.meta.url)), "utf8");
    const raw = environment.match(/^SHL_OPEN_DATA_API_KEY\s*=\s*(.+)$/m)?.[1]?.trim();
    return raw?.replace(/^(['"])(.*)\1$/, "$2") || undefined;
  } catch {
    return undefined;
  }
}

function shlRows(payload: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(payload)) return payload.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object");
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  for (const key of ["data", "rows", "list", "records", "@graph"]) {
    if (!(key in record)) continue;
    const value = record[key];
    const rows = shlRows(value);
    if (rows.length) return rows;
  }
  return ["uri", "@id", "dtitle", "title", "fname", "label", "hasClassification", "hasAnnotation"].some((key) => key in record) ? [record] : [];
}

function shlText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (Array.isArray(value)) return value.map(shlText).find(Boolean) || "";
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return shlText(record["@value"] ?? record.value ?? record.label ?? record.title ?? "");
  }
  return "";
}

function shlHttps(value: unknown): string {
  const url = shlText(value);
  return /^https?:\/\//.test(url) ? url.replace(/^http:/, "https:") : "";
}

function shlNormalize(value: string): string {
  return normalizeSourceIdentity(value);
}

function shlWorkTerms(input: ShlReferenceRequest): string[] {
  const bracketed = [...input.source.matchAll(/《([^》]+)》/g)].map((match) => match[1]);
  const raw = [...bracketed, input.source, input.title, input.query]
    .map((value) => value.replace(/[《》]/g, "").split(/[·：:，,。]/)[0].trim())
    .filter((value) => value.length >= 2 && value.length <= 24);
  const variants: Record<string, string> = { "战国策": "戰國策", "史记": "史記", "水浒传": "水滸傳", "世说新语": "世說新語", "韩非子": "韓非子", "项脊轩志": "項脊軒志" };
  return [...new Set(raw.flatMap((value) => [value, variants[value]].filter((item): item is string => Boolean(item))))].slice(0, 3);
}

interface ShlFetchResult {
  endpoint: string;
  dataset: string;
  query: string;
  status: "returned" | "empty" | "failed";
  rows: Array<Record<string, unknown>>;
  transport?: "official-proxy" | "direct";
  failureReason?: string;
}

function shlProxyUrls(): string[] {
  return [...new Set([
    process.env.SHL_HTTP_PROXY?.trim(),
    process.env.HTTPS_PROXY?.trim(),
    process.env.https_proxy?.trim(),
    "http://127.0.0.1:7897",
  ].filter((value): value is string => Boolean(value)))];
}

function fetchShlJsonWithCurl(url: URL, proxy: string, timeoutMs: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const child = spawn("/usr/bin/curl", [
      "--silent", "--show-error", "--fail", "--location",
      "--connect-timeout", "3", "--max-time", Math.max(1, timeoutMs / 1_000).toFixed(1),
      "--proxy", proxy, "--config", "-",
    ], { stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout = `${stdout}${String(chunk)}`.slice(0, 4_000_000); });
    child.stderr.on("data", (chunk) => { stderr = `${stderr}${String(chunk)}`.slice(-800); });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || `curl_${code}`));
        return;
      }
      try { resolve(JSON.parse(stdout)); }
      catch { reject(new Error("invalid_json")); }
    });
    const escapedUrl = url.toString().replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    child.stdin.on("error", reject);
    child.stdin.end(`url = "${escapedUrl}"\nheader = "accept: application/json"\nheader = "user-agent: Dianjing-SHL-Ancient-Reference/2.0"\n`);
  });
}

async function fetchShlDataset(endpoint: string, dataset: string, query: string, params: Record<string, string>, apiKey: string, deadline: number): Promise<ShlFetchResult> {
  const failures: string[] = [];
  for (const host of ["data1.library.sh.cn", "data.library.sh.cn"]) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const url = new URL(`https://${host}${endpoint}`);
    Object.entries({ ...params, key: apiKey }).forEach(([key, value]) => url.searchParams.set(key, value));
    const acceptPayload = (payload: unknown, transport: ShlFetchResult["transport"]): ShlFetchResult => {
      const providerResult = payload && typeof payload === "object" ? shlText((payload as Record<string, unknown>).result) : "";
      if (providerResult && providerResult !== "0" && providerResult !== "1") throw new Error(`SHL_${providerResult}`);
      const rows = shlRows(payload);
      return { endpoint, dataset, query, status: rows.length ? "returned" : "empty", rows, transport };
    };
    for (const proxy of shlProxyUrls()) {
      try {
        return acceptPayload(await fetchShlJsonWithCurl(url, proxy, Math.min(12_000, deadline - Date.now())), "official-proxy");
      } catch (error) {
        failures.push(`proxy:${error instanceof Error ? error.message : "failed"}`);
      }
      if (Date.now() >= deadline) break;
    }
    if (Date.now() >= deadline) break;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), Math.min(4_500, deadline - Date.now()));
    try {
      const response = await fetch(url, { headers: { accept: "application/json", "user-agent": "Dianjing-SHL-Ancient-Reference/1.0" }, signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP_${response.status}`);
      return acceptPayload(await response.json() as unknown, "direct");
    } catch (error) {
      failures.push(`direct:${error instanceof Error ? error.message : "failed"}`);
      // Both official hostnames occur in SHL's developer materials; try the other without exposing the API key.
    } finally {
      clearTimeout(timeout);
    }
  }
  return { endpoint, dataset, query, status: "failed", rows: [], failureReason: failures.join(" | ").slice(0, 600) || "deadline" };
}

function shlTitleScore(title: string, terms: string[]): number {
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

async function queryShlReference(input: ShlReferenceRequest) {
  const deadline = Date.now() + shlUpstreamTimeoutMs;
  const apiKey = await shlApiKey();
  const terms = shlWorkTerms(input);
  const primaryTerm = terms[0] || input.title || input.query;
  if (!apiKey) return { provider: "上海图书馆开放数据", dataset: "古籍知识库", query: primaryTerm, connected: false, apiKeyUsed: false, resultCount: 0, highlights: [], matches: [], records: [], queries: [], checkedAt: new Date().toISOString(), referenceUrl: "https://data1.library.sh.cn/developguide", sourceBoundary: "未取得上图数据时自动沿用原编译结果；不让外部资料阻断三个体验。" };

  const initialCalls: Array<Promise<ShlFetchResult>> = [];
  terms.slice(0, 2).forEach((term) => {
    initialCalls.push(fetchShlDataset("/gj/webapi/works", "古籍知识库 · 作品", term, { title: term, pageth: "1", pageSize: "8" }, apiKey, deadline));
    initialCalls.push(fetchShlDataset("/gj/webapi/instances", "古籍知识库 · 版本实例", term, { freetext: term, pageth: "1", pageSize: "5" }, apiKey, deadline));
  });
  input.people.filter((name) => name.length >= 2 && name.length <= 8).slice(0, 3).forEach((name) => {
    initialCalls.push(fetchShlDataset("/persons/data", "基础知识库 · 人物", name, { fname: name, pageth: "1", pageSize: "3" }, apiKey, deadline));
  });
  const initial = await Promise.all(initialCalls);
  const liveWorkRows = () => initial
    .filter((result) => result.endpoint === "/gj/webapi/works")
    .flatMap((result) => result.rows);
  let workRows = liveWorkRows();
  const hasCanonicalWork = () => workRows.some((row) => shlTitleScore(shlText(row.dtitle ?? row.title), terms) >= 100);

  // SHL's work-title endpoint is fuzzy: searching "韓非子" can rank collected/annotated titles first.
  // The instance endpoint returns canonical volume titles (for example "韓非子二十卷").
  // Feed that exact title back into the work endpoint to recover the canonical work URI.
  if (!hasCanonicalWork() && Date.now() < deadline) {
    const instanceTitles = [...new Map(initial
      .filter((result) => result.endpoint === "/gj/webapi/instances")
      .flatMap((result) => result.rows)
      .map((row) => shlText(row.dtitle ?? row.title))
      .filter((title) => title && shlTitleScore(title, terms) >= 80)
      .map((title) => [shlNormalize(title), title] as const)).values()].slice(0, 2);
    const canonicalCalls = await Promise.all(instanceTitles.map((title) => fetchShlDataset(
      "/gj/webapi/works", "古籍知识库 · 正典作品反查", title,
      { title, pageth: "1", pageSize: "8" }, apiKey, deadline,
    )));
    initial.push(...canonicalCalls);
    workRows = liveWorkRows();
  }

  workRows = [...new Map(workRows
    .filter((row) => shlTitleScore(shlText(row.dtitle ?? row.title), terms) >= 80)
    .sort((a, b) => shlTitleScore(shlText(b.dtitle ?? b.title), terms) - shlTitleScore(shlText(a.dtitle ?? a.title), terms))
    .map((row) => [shlHttps(row.uri ?? row["@id"]) || shlText(row.dtitle ?? row.title), row] as const)).values()].slice(0, 8);
  let retrievalMode: "official_live" | "verified_official_snapshot" = "official_live";

  if (!workRows.length) {
    try {
      const snapshot = JSON.parse(await readFile(new URL("./data/shl-ancient-work-snapshot.json", import.meta.url), "utf8")) as { records?: Array<Record<string, unknown>> };
      const needles = terms.map(shlNormalize);
      workRows = (snapshot.records || []).filter((row) => {
        const title = shlNormalize(shlText(row.dtitle));
        const canonical = shlNormalize(shlText(row.canonical));
        return needles.some((needle) => title === needle && canonical === needle);
      }).slice(0, 8);
      if (workRows.length) retrievalMode = "verified_official_snapshot";
    } catch { /* A live empty result remains visible in the audit. */ }
  }

  // SHL RDF identifiers are exact values: HTTP and HTTPS are different query keys.
  const workUri = workRows.map((row) => shlText(row.uri ?? row["@id"])).find((uri) => /^https?:\/\//.test(uri));
  const chained = workUri ? await Promise.all([
    fetchShlDataset("/gj/webapi/workInfo", "古籍知识库 · 作品详情", workUri, { uri: workUri }, apiKey, deadline),
    fetchShlDataset("/gj/webapi/instancesDisplayInfo", "古籍知识库 · 作品版本", workUri, { uri: workUri }, apiKey, deadline),
    fetchShlDataset("/gj/webapi/workPersons", "古籍知识库 · 责任者", workUri, { uri: workUri }, apiKey, deadline),
    fetchShlDataset("/gj/webapi/workAnnotations", "古籍知识库 · 作品源流", workUri, { uri: workUri }, apiKey, deadline),
  ]) : [];
  const allResults = [...initial, ...chained];
  const records: Array<{ id: string; kind: "work" | "work-detail" | "instance" | "person" | "annotation"; dataset: string; title: string; description: string; url: string; matchedBy: string; freshness: "live" | "workspace-cache" }> = [];
  const seen = new Set<string>();
  const addRecord = (record: typeof records[number]) => {
    const key = `${record.kind}:${record.url || record.title}`;
    if (!record.title || seen.has(key)) return;
    seen.add(key);
    records.push(record);
  };

  workRows.slice(0, 5).forEach((row, index) => addRecord({
    id: `work-${index}`, kind: "work", dataset: "古籍知识库 · 作品", title: shlText(row.dtitle ?? row.title),
    description: "上图古籍作品目录记录", url: shlHttps(row.uri ?? row["@id"]), matchedBy: primaryTerm,
    freshness: retrievalMode === "official_live" ? "live" : "workspace-cache",
  }));
  allResults.filter((result) => result.endpoint === "/gj/webapi/instances" || result.endpoint === "/gj/webapi/instancesDisplayInfo").flatMap((result) => result.rows.filter((row) => shlTitleScore(shlText(row.dtitle ?? row.title), terms) >= 80).slice(0, 4).map((row, index) => ({ result, row, index }))).forEach(({ result, row, index }) => addRecord({
    id: `instance-${index}-${records.length}`, kind: "instance", dataset: result.dataset, title: shlText(row.dtitle ?? row.title) || primaryTerm,
    description: [shlText(row.edition), shlText(row.label), shlText(row.temporalValue), shlText(row.description)].filter(Boolean).join(" · ").slice(0, 180),
    url: shlHttps(row.uri ?? row["@id"]), matchedBy: result.query, freshness: "live",
  }));
  allResults.filter((result) => result.endpoint === "/persons/data" || result.endpoint === "/gj/webapi/workPersons").flatMap((result) => result.rows.filter((row) => result.endpoint === "/gj/webapi/workPersons" || shlNormalize(shlText(row.fname ?? row.label ?? row.name)) === shlNormalize(result.query)).slice(0, 3).map((row, index) => ({ result, row, index }))).forEach(({ result, row, index }) => addRecord({
    id: `person-${index}-${records.length}`, kind: "person", dataset: result.dataset, title: shlText(row.fname ?? row.label ?? row.name),
    description: [shlText(row.temporalValue), shlText(row.start), shlText(row.end), shlText(row.speciality), shlText(row.briefBiography)].filter(Boolean).join(" · ").slice(0, 180),
    url: shlHttps(row.uri ?? row["@id"]), matchedBy: result.query, freshness: "live",
  }));
  const annotationResults = allResults.filter((result) => result.endpoint === "/gj/webapi/workAnnotations");
  const detailResult = chained.find((result) => result.endpoint === "/gj/webapi/workInfo");
  if (detailResult) annotationResults.push({ ...detailResult, rows: shlRows(detailResult.rows[0]?.hasAnnotation) });
  annotationResults.flatMap((result) => result.rows.filter((row) => /\/annotation\//.test(shlText(row.uri ?? row["@id"]))).slice(0, 4).map((row, index) => ({ result, row, index }))).forEach(({ result, row, index }) => addRecord({
    id: `annotation-${index}-${records.length}`, kind: "annotation", dataset: result.dataset, title: shlText(row.title ?? (row.source as Record<string, unknown> | undefined)?.title) || "作品源流记录",
    description: [shlText(row.sourceCreator), shlText(row.sourceTime), shlText(row.hasBody)].filter(Boolean).join(" · ").slice(0, 180),
    url: shlHttps(row.uri ?? row["@id"]), matchedBy: result.query, freshness: "live",
  }));

  records.sort((a, b) => shlTitleScore(b.title, terms) - shlTitleScore(a.title, terms));

  const detail = chained.find((result) => result.endpoint === "/gj/webapi/workInfo")?.rows[0];
  const classifications = detail && Array.isArray(detail.hasClassification) ? detail.hasClassification.length : 0;
  const annotations = detail && Array.isArray(detail.hasAnnotation) ? detail.hasAnnotation.length : 0;
  const matches = records.filter((record) => record.kind === "work").map((record) => ({ title: record.title, uri: record.url }));
  const queries = allResults.map((result) => ({
    endpoint: result.endpoint, dataset: result.dataset, query: result.query,
    status: result.status, resultCount: result.rows.length,
    transport: result.transport, failureReason: result.failureReason,
  }));
  const referenceUrl = records.map((record) => record.url).find(Boolean) || "https://data1.library.sh.cn/developguide";
  return {
    provider: "上海图书馆开放数据", dataset: "古籍知识库 · 作品 / 版本 / 责任者", query: primaryTerm,
    connected: allResults.some((result) => result.status !== "failed") || records.length > 0,
    lookupStatus: records.length ? "matched" : allResults.some((result) => result.status !== "failed") ? "empty" : "unavailable",
    apiKeyUsed: true, resultCount: records.length,
    highlights: records.slice(0, 3).map((record) => record.title), matches, records, queries,
    workInfo: detail ? { title: shlText(detail.title) || matches[0]?.title || primaryTerm, classificationCount: classifications, annotationCount: annotations } : undefined,
    retrievalMode, checkedAt: new Date().toISOString(), referenceUrl,
    sourceUse: matches.length
      ? `以《${primaryTerm}》为检索词，返回 ${matches.length} 条相关作品、评点或注疏记录；稳定作品 URI 被放到原文旁，作为出处和目录谱系的可回查锚点。`
      : `已用《${primaryTerm}》查询上图古籍作品与版本目录；没有用相似题名强行替代原典。`,
    epilogueUse: records.length
      ? `结局复盘读取了 ${records.length} 条作品、版本、责任者或源流证据，用来说明故事的典籍归属与流传线索。`
      : "结局复盘保留本次查询边界：未命中的资料不会被编造成史实。",
    sourceBoundary: "上图古籍作品、版本实例、责任者与源流数据在下游编译前用于原典身份约束，并进入主画面、皮影与像素游戏的来源证据；目录证据不冒充逐字全文，情境化心理仍明确属于叙事重构。",
  };
}

interface RoleHotspot {
  id: string;
  x: number;
  y: number;
}

interface RoleHotspotRequest {
  imageKey: string;
  imageExtension: "png" | "jpg" | "webp";
  roles: SceneImageRole[];
}

interface PolishedRoleCopy {
  id: string;
  known: string[];
  hears: string;
  intent: string;
  misbelief: string;
  momentPrompt: string;
  momentReveal: string;
  sourceActionPlain: string;
  choiceLabel: string;
  choiceResult: string;
}

type ShadowAction = "enter" | "gesture" | "raise" | "write" | "strike" | "recoil" | "bow" | "walk" | "play" | "still";

interface ShadowStoryRole {
  id: string;
  name: string;
  identity: string;
  intent: string;
  sourceAction: string;
  sourceActionPlain: string;
  choiceResult: string;
}

interface ShadowStoryInput {
  query: string;
  title: string;
  era: string;
  source: string;
  sourceExcerpt: string;
  canonicalText: string;
  emotionalCore: string;
  premise: string;
  prologue: string[];
  sceneTitle: string;
  sceneMoment: string;
  sceneRationale: string;
  epilogue: string[];
  imagePrompt: string;
  officialEvidence: string;
  roles: ShadowStoryRole[];
}

interface ShadowPackage {
  schemaVersion: "1.0.0";
  query: string;
  title: string;
  era: string;
  source: string;
  roles: Array<{ id: string; name: string; identity: string; skinUrl: string }>;
  scenes: Array<{ title: string; plain: string; source: string; backgroundUrl: string; roles: Array<{ id: string; action: ShadowAction }> }>;
  generatedBy: "AI-assets+code-motion";
  cached: boolean;
  experienceUrl?: string;
}

interface ShadowRegistryEntry {
  query: string;
  title: string;
  source: string;
  contentHash?: string;
  latest: string;
  versions: string[];
  updatedAt: string;
}

interface ShadowRegistry {
  schemaVersion: 1;
  stories: Record<string, ShadowRegistryEntry>;
  aliases: Record<string, string>;
}

type ShadowRig = keyof typeof shadowRigKinds;
type ShadowJoint = "left-hip" | "left-knee" | "right-hip" | "right-knee" | "root" | "head" | "lu" | "lf" | "ru" | "rf" | "ll" | "rl" | "front" | "rear" | "tail";
type ShadowEffectKind = "embers" | "dust" | "rain" | "mist" | "ink" | "glow" | "impact" | "leaves" | "snow" | "water" | "shadow";
interface ShadowArtDirection { visualThesis: string; palette: string; silhouetteContrast: string; lightingArc: string; signatureWebEffects: string[]; }
interface ShadowBlueprintRole { id: string; name: string; identity: string; look: string; silhouette: string; face: string; costume: string; palette: string; signaturePose: string; rig: ShadowRig; }
interface ShadowBlueprintSetting { id: string; name: string; prompt: string; background: string; midground: string; foreground: string; lighting: string; atmosphere: string; }
interface ShadowBlueprintTrack { roleId: string; joint: ShadowJoint; frames: Array<{ offset: number; transform: string; opacity?: number }>; }
interface ShadowBlueprintPropTrack { propId: string; detachAt?: number | null; frames: Array<{ offset: number; transform: string; opacity?: number }>; }
type ShadowPercussionCue = "clapper" | "small-gong" | "drum" | "gong" | "strings" | "silence";
type ShadowPuppetryTechnique = "enter" | "gesture" | "three-raises" | "sword-dance" | "rush" | "strike" | "drink" | "bow" | "recoil" | "exit" | "freeze";
type ShadowPhrasePurpose = "prepare" | "decisive" | "reaction" | "freeze";
interface ShadowPerformancePhrase {
  at: number;
  purpose: ShadowPhrasePurpose;
  name: string;
  action: string;
  cue: ShadowPercussionCue;
  technique: ShadowPuppetryTechnique;
  actionId: string;
  actorRoleId: string;
  reactionActionId: string;
  responderRoleId: string;
  propId: string;
  repeat?: number;
  duration?: number;
  strength?: number;
}
interface ShadowPerformanceScore {
  school: "华县皮影·碗碗腔表演语汇参考";
  vocal: "念白" | "角色白";
  intent: string;
  decisiveAction: string;
  stagePicture: string;
  phrases: ShadowPerformancePhrase[];
}
interface ShadowBlueprintScene {
  visualStaging?: VisualSceneStaging;
  contacts?: ShadowContact[];
  act: "prologue" | "main" | "epilogue";
  citationKind: "canonical" | "narrative-bridge";
  title: string; nav: string; settingId: string; duration: number; kicker: string; speaker: string; plain: string; source: string; effect: "fire" | "wind" | "dust" | "rain" | "impact" | "still";
  cast: Array<{ roleId: string; x: number; size: number; flip: number; bottom?: number; facing?: "left" | "right" }>;
  props: string[];
  beats: Array<{ at: number; name: string; action: string; line?: string }>;
  camera: { from: string; to: string; easing: string };
  lighting: string;
  transition: "curtain" | "ink" | "light" | "pan" | "time" | "impact";
  stageEffects: Array<{ kind: ShadowEffectKind; start: number; end: number; intensity: number; x: number; y: number }>;
  tracks: ShadowBlueprintTrack[];
  propTracks: ShadowBlueprintPropTrack[];
  performance: ShadowPerformanceScore;
}
interface ShadowBlueprint {
  deliveryPolicy?: "complete-first-v1" | "ai-direct-v1";
  propStateVersion?: string;
  visualStagingVersion?: string;
  visualPropGeometry?: VisualPropGeometry[];
  stageDirectionVersion?: string;
  title: string; era: string; source: string; ending: string;
  storyDirectionVersion?: string;
  storyTreatment?: string;
  heritage: { school: "华县皮影·碗碗腔表演语汇参考"; basis: string[]; boundary: string };
  artDirection: ShadowArtDirection;
  roles: ShadowBlueprintRole[]; settings: ShadowBlueprintSetting[];
  props: Array<{ id: string; name: string; prompt: string; ownerRoleId: string; attachTo: ShadowJoint | "stage"; scale: number; sourcePropId?: string; assetSourcePropId?: string }>;
  scenes: ShadowBlueprintScene[];
}
type ShadowDirectorScene = Omit<ShadowBlueprintScene, "camera" | "stageEffects" | "tracks" | "propTracks" | "performance">;
interface ShadowDirectorPlan { title: string; era: string; source: string; ending: string; artDirection: ShadowArtDirection; roles: ShadowBlueprintRole[]; settings: ShadowBlueprintSetting[]; props: ShadowBlueprint["props"]; scenes: ShadowDirectorScene[]; presenceAudit: ShadowPresenceAudit; }
interface ShadowSceneMotion { duration: number; performance: ShadowPerformanceScore; camera: ShadowBlueprintScene["camera"]; stageEffects: ShadowBlueprintScene["stageEffects"]; tracks: ShadowBlueprintTrack[]; propTracks: ShadowBlueprintPropTrack[]; }
type ShadowMotionExpression = "literal" | "symbolic" | "spatial" | "rhythmic";
interface ShadowCreativeMotionCue {
  trigger: number;
  sourceAnchor: string;
  actorRoleId: string;
  actionId: string;
  expressionMode: ShadowMotionExpression;
  repeat: number;
  duration: number;
  strength: number;
  cue: ShadowPercussionCue;
  propId: string;
  action: string;
  visualTranslation: string;
}
interface ShadowCreativeMotionPlan { scenes: Array<{ sceneIndex: number; cues: ShadowCreativeMotionCue[] }>; }
interface ShadowPresenceAudit { scenes: Array<{ sceneIndex: number; continuousTimeAndPlace: boolean; missingRoleIds: string[]; extraRoleIds: string[]; evidence: string }>; }

function continuitySetting(id: string, name: string): ShadowBlueprintSetting {
  return { id, name, prompt: `${name}的完整空舞台`, background: `${name}的远景`, midground: `${name}两侧疏密不同的景物`, foreground: "清晰连续的低密度地面", lighting: "暖赭金纸幕", atmosphere: "平静" };
}

function continuityMotion(scene: ShadowDirectorScene): ShadowSceneMotion {
  const phrases: ShadowPerformancePhrase[] = scene.cast.length ? scene.beats.map((beat, index) => ({ at: beat.at, purpose: index ? "decisive" : "prepare", name: beat.name, action: beat.action, cue: "silence", technique: "gesture", actionId: "direct-joint-track", actorRoleId: scene.cast[0].roleId, reactionActionId: "", responderRoleId: "", propId: "" })) : [];
  return { duration: Math.max(8000, Number.isFinite(scene.duration) ? scene.duration : 0, scene.beats.reduce((sum, beat) => sum + (beat.line?.length || 0) * 240 + 1000, 0)),
    performance: { school: "华县皮影·碗碗腔表演语汇参考", vocal: "念白", intent: scene.plain, decisiveAction: scene.plain, stagePicture: scene.title, phrases },
    camera: { from: "scale(1)", to: "scale(1)", easing: "linear" }, stageEffects: [], propTracks: [],
    tracks: scene.cast.flatMap(actor => [
      { roleId: actor.roleId, joint: "root" as const, frames: [{ offset: 0, transform: "translateX(0%)" }, { offset: .5, transform: /走|行|来|追|逃|爬/.test(scene.plain) ? `translateX(${actor.facing === "left" ? -8 : 8}%)` : "translateY(-1%)" }, { offset: 1, transform: "translateX(0%)" }] },
      { roleId: actor.roleId, joint: "head" as const, frames: [{ offset: 0, transform: "rotate(0deg)" }, { offset: .5, transform: "rotate(-5deg)" }, { offset: 1, transform: "rotate(0deg)" }] },
    ]),
  };
}

const shadowPerformanceSchema = {
  type: "object",
  properties: {
    school: { type: "string", enum: ["华县皮影·碗碗腔表演语汇参考"] },
    vocal: { type: "string", enum: ["念白", "角色白"] },
    intent: { type: "string" },
    decisiveAction: { type: "string" },
    stagePicture: { type: "string" },
    phrases: {
      type: "array", minItems: 0,
      items: {
        type: "object",
        properties: {
          at: { type: "number", minimum: 0, maximum: 1 },
          purpose: { type: "string", enum: ["prepare", "decisive", "reaction", "freeze"] },
          name: { type: "string" }, action: { type: "string" },
          cue: { type: "string", enum: ["clapper", "small-gong", "drum", "gong", "strings", "silence"] },
          technique: { type: "string", enum: ["enter", "gesture", "three-raises", "sword-dance", "rush", "strike", "drink", "bow", "recoil", "exit", "freeze"] },
          actionId: { type: "string" }, actorRoleId: { type: "string" }, reactionActionId: { type: "string" }, responderRoleId: { type: "string" }, propId: { type: "string" },
        },
        required: ["at", "purpose", "name", "action", "cue", "technique", "actionId", "actorRoleId", "reactionActionId", "responderRoleId", "propId"],
        additionalProperties: false,
      },
    },
  },
  required: ["school", "vocal", "intent", "decisiveAction", "stagePicture", "phrases"],
  additionalProperties: false,
} as const;

const shadowBlueprintSchema = {
  type: "object",
  properties: {
    title: { type: "string" }, era: { type: "string" }, source: { type: "string" }, ending: { type: "string" },
    artDirection: { type: "object", properties: { visualThesis: { type: "string" }, palette: { type: "string" }, silhouetteContrast: { type: "string" }, lightingArc: { type: "string" }, signatureWebEffects: { type: "array", minItems: 2, maxItems: 6, items: { type: "string" } } }, required: ["visualThesis", "palette", "silhouetteContrast", "lightingArc", "signatureWebEffects"], additionalProperties: false },
    roles: { type: "array", minItems: 1, maxItems: 14, items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, identity: { type: "string" }, look: { type: "string" }, silhouette: { type: "string" }, face: { type: "string" }, costume: { type: "string" }, palette: { type: "string" }, signaturePose: { type: "string" }, rig: { type: "string", enum: ["human", "warrior", "elder", "woman", "child", "rabbit", "tiger", "dragon", "animal"] } }, required: ["id", "name", "identity", "look", "silhouette", "face", "costume", "palette", "signaturePose", "rig"], additionalProperties: false } },
    settings: { type: "array", minItems: 1, maxItems: 8, items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, prompt: { type: "string" }, background: { type: "string" }, midground: { type: "string" }, foreground: { type: "string" }, lighting: { type: "string" }, atmosphere: { type: "string" } }, required: ["id", "name", "prompt", "background", "midground", "foreground", "lighting", "atmosphere"], additionalProperties: false } },
    props: { type: "array", maxItems: 14, items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, prompt: { type: "string" }, ownerRoleId: { type: "string" }, attachTo: { type: "string", enum: ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl", "front", "rear", "tail", "stage"] }, scale: { type: "number", minimum: 0.2, maximum: 3 } }, required: ["id", "name", "prompt", "ownerRoleId", "attachTo", "scale"], additionalProperties: false } },
    scenes: { type: "array", minItems: 1, items: { type: "object", properties: {
      act: { type: "string", enum: ["prologue", "main", "epilogue"], description: "本幕在完整故事中的位置：前情、正戏或尾声。" },
      citationKind: { type: "string", enum: ["canonical", "narrative-bridge"], description: "canonical 表示 source 是原文中的连续摘句；narrative-bridge 表示白话过渡，source 留空。" },
      title: { type: "string" }, nav: { type: "string" }, settingId: { type: "string" }, duration: { type: "number", exclusiveMinimum: 0 }, kicker: { type: "string" }, speaker: { type: "string" },
      plain: { type: "string", description: "简洁完整的白话字幕，概括本幕变化，不提前揭示后续结果。" },
      source: { type: "string", description: "原文中的连续摘句；没有对应原句的白话过渡留空，不填写内部标记。" },
      effect: { type: "string", enum: ["fire", "wind", "dust", "rain", "impact", "still"] },
      cast: { type: "array", minItems: 0, maxItems: 8, items: { type: "object", properties: { roleId: { type: "string" }, x: { type: "number", minimum: 5, maximum: 88 }, size: { type: "number", minimum: 1, maximum: 100, description: "角色画布占舞台宽度的百分比，按物种和远近安排比例" }, flip: { type: "number", enum: [-1, 1] }, bottom: { type: "number", minimum: -25, maximum: 40 }, facing: { type: "string", enum: ["left", "right"] } }, required: ["roleId", "x", "size", "flip", "bottom", "facing"], additionalProperties: false } },
      props: { type: "array", maxItems: 8, items: { type: "string" } },
      beats: { type: "array", minItems: 1, items: { type: "object", properties: { at: { type: "number", minimum: 0, maximum: 1 }, name: { type: "string" }, action: { type: "string" }, line: { type: "string", maxLength: 44, description: "随本拍显示的白话台词或叙述；对白写清说话者。留空表示继续上一句，让动作和反应有停顿。" } }, required: ["at", "name", "action", "line"], additionalProperties: false } },
      camera: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, easing: { type: "string" } }, required: ["from", "to", "easing"], additionalProperties: false },
      lighting: { type: "string" }, transition: { type: "string", enum: ["curtain", "ink", "light", "pan", "time", "impact"] },
      stageEffects: { type: "array", minItems: 1, maxItems: 6, items: { type: "object", properties: { kind: { type: "string", enum: ["embers", "dust", "rain", "mist", "ink", "glow", "impact", "leaves", "snow", "water", "shadow"] }, start: { type: "number", minimum: 0, maximum: 1 }, end: { type: "number", minimum: 0, maximum: 1 }, intensity: { type: "number", minimum: 0.1, maximum: 1 }, x: { type: "number", minimum: 0, maximum: 100 }, y: { type: "number", minimum: 0, maximum: 100 } }, required: ["kind", "start", "end", "intensity", "x", "y"], additionalProperties: false } },
      tracks: { type: "array", minItems: 0, maxItems: 32, items: { type: "object", properties: { roleId: { type: "string" }, joint: { type: "string", enum: ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl", "front", "rear", "tail"] }, frames: { type: "array", minItems: 2, items: { type: "object", properties: { offset: { type: "number", minimum: 0, maximum: 1 }, transform: { type: "string" }, opacity: { type: "number", minimum: 0, maximum: 1 } }, required: ["offset", "transform", "opacity"], additionalProperties: false } } }, required: ["roleId", "joint", "frames"], additionalProperties: false } },
      propTracks: { type: "array", maxItems: 12, items: { type: "object", properties: { propId: { type: "string" }, detachAt: { type: ["number", "null"], minimum: 0, maximum: 1, description: "手持物离手的时刻（整幕0—1），不离手或舞台物体为null。离手后轨迹以释放位置为原点，平移百分比参照整个舞台。" }, frames: { type: "array", minItems: 2, items: { type: "object", properties: { offset: { type: "number", minimum: 0, maximum: 1 }, transform: { type: "string" }, opacity: { type: "number", minimum: 0, maximum: 1 } }, required: ["offset", "transform", "opacity"], additionalProperties: false } } }, required: ["propId", "detachAt", "frames"], additionalProperties: false } },
      performance: shadowPerformanceSchema,
    }, required: ["act", "citationKind", "title", "nav", "settingId", "duration", "kicker", "speaker", "plain", "source", "effect", "cast", "props", "beats", "camera", "lighting", "transition", "stageEffects", "tracks", "propTracks", "performance"], additionalProperties: false } },
  }, required: ["title", "era", "source", "ending", "artDirection", "roles", "settings", "props", "scenes"], additionalProperties: false,
} as const;

const shadowSceneMotionSchema = {
  type: "object",
  properties: {
    duration: { type: "number", exclusiveMinimum: 0 },
    performance: shadowPerformanceSchema,
    camera: shadowBlueprintSchema.properties.scenes.items.properties.camera,
    stageEffects: shadowBlueprintSchema.properties.scenes.items.properties.stageEffects,
    tracks: shadowBlueprintSchema.properties.scenes.items.properties.tracks,
    propTracks: shadowBlueprintSchema.properties.scenes.items.properties.propTracks,
  },
  required: ["duration", "performance", "camera", "stageEffects", "tracks", "propTracks"], additionalProperties: false,
} as const;

const shadowCreativeMotionPlanSchema = {
  type: "object",
  properties: {
    scenes: {
      type: "array", minItems: 1, maxItems: 12,
      items: {
        type: "object",
        properties: {
          sceneIndex: { type: "number", minimum: 0 },
          cues: {
            type: "array", minItems: 1,
            items: {
              type: "object",
              properties: {
                trigger: { type: "number", minimum: 0.02, maximum: 0.92 },
                sourceAnchor: { type: "string" },
                actorRoleId: { type: "string" },
                actionId: { type: "string" },
                expressionMode: { type: "string", enum: ["literal", "symbolic", "spatial", "rhythmic"] },
                repeat: { type: "number", minimum: 1, maximum: 4 },
                duration: { type: "number", minimum: 450, maximum: 2000 },
                strength: { type: "number", minimum: 0.3, maximum: 1 },
                cue: { type: "string", enum: ["clapper", "small-gong", "drum", "gong", "strings", "silence"] },
                propId: { type: "string" },
                action: { type: "string" },
                visualTranslation: { type: "string" },
              },
              required: ["trigger", "sourceAnchor", "actorRoleId", "actionId", "expressionMode", "repeat", "duration", "strength", "cue", "propId", "action", "visualTranslation"],
              additionalProperties: false,
            },
          },
        },
        required: ["sceneIndex", "cues"], additionalProperties: false,
      },
    },
  },
  required: ["scenes"], additionalProperties: false,
} as const;

const shadowPresenceAuditSchema = {
  type: "object",
  properties: {
    scenes: {
      type: "array", minItems: 1, maxItems: 12,
      items: {
        type: "object",
        properties: {
          sceneIndex: { type: "number", minimum: 0 },
          continuousTimeAndPlace: { type: "boolean" },
          missingRoleIds: { type: "array", maxItems: 8, items: { type: "string" } },
          extraRoleIds: { type: "array", maxItems: 8, items: { type: "string" } },
          evidence: { type: "string" },
        },
        required: ["sceneIndex", "continuousTimeAndPlace", "missingRoleIds", "extraRoleIds", "evidence"],
        additionalProperties: false,
      },
    },
  },
  required: ["scenes"], additionalProperties: false,
} as const;

async function mapWithConcurrency<T, R>(items: T[], concurrency: number, worker: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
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

interface AIRigDesign {
  designRationale: string;
  parts: Array<{
    id: string;
    label: string;
    jointId: string;
    legacyJoint: string;
    parentId: string | null;
    pivot: { x: number; y: number };
    rotation: { min: number; max: number };
    zIndex: number;
    maskSvg: string;
  }>;
  propAnchors: Array<{ id: string; partId: string; point: { x: number; y: number } }>;
}

const animalRigKinds = new Set<ShadowRig>(["rabbit", "tiger", "dragon", "animal"]);

function bodyTopology(role: ShadowBlueprintRole) {
  const text = `${role.identity} ${role.look} ${role.silhouette}`;
  const noArms = /无臂|双臂(?:缺失|残缺|截肢)/.test(text);
  const noLegs = /无腿|双腿(?:缺失|残缺|截肢)/.test(text);
  const missingLeftArm = noArms || /(?:左臂|左手|左上肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:左臂|左手|左上肢)/.test(text) || (!/(?:右臂|右手|右上肢)/.test(text) && /独臂|缺臂|断臂/.test(text));
  const missingRightArm = noArms || /(?:右臂|右手|右上肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:右臂|右手|右上肢)/.test(text);
  const missingLeftLeg = noLegs || /(?:左腿|左足|左下肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:左腿|左足|左下肢)/.test(text) || (!/(?:右腿|右足|右下肢)/.test(text) && /独腿|缺腿|断腿/.test(text));
  const missingRightLeg = noLegs || /(?:右腿|右足|右下肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:右腿|右足|右下肢)/.test(text);
  return { text, missingLeftArm, missingRightArm, missingLeftLeg, missingRightLeg };
}

function aiRigPartContract(role: ShadowBlueprintRole): Array<{ id: string; label: string; parentId: string | null; legacyJoint: ShadowJoint }> {
  if (role.rig === "dragon") return [
    { id: "dragon-body-core", label: "修长龙躯主段", parentId: null, legacyJoint: "root" },
    { id: "dragon-neck-head", label: "龙颈、龙首、吻部与双角", parentId: "dragon-body-core", legacyJoint: "head" },
    { id: "dragon-mane-beard", label: "鬣毛、须髯与飘带", parentId: "dragon-neck-head", legacyJoint: "head" },
    { id: "dragon-tail-base", label: "后躯与尾根", parentId: "dragon-body-core", legacyJoint: "tail" },
    { id: "dragon-tail-mid", label: "弯曲尾身", parentId: "dragon-tail-base", legacyJoint: "tail" },
    { id: "dragon-tail-tip", label: "收尖尾梢", parentId: "dragon-tail-mid", legacyJoint: "tail" },
    { id: "front-near-upper", label: "近侧前腿上节", parentId: "dragon-body-core", legacyJoint: "front" },
    { id: "front-near-claw", label: "近侧前腿下节与龙爪", parentId: "front-near-upper", legacyJoint: "front" },
    { id: "rear-near-upper", label: "近侧后腿上节", parentId: "dragon-body-core", legacyJoint: "rear" },
    { id: "rear-near-claw", label: "近侧后腿下节与龙爪", parentId: "rear-near-upper", legacyJoint: "rear" },
    { id: "front-far-leg", label: "远侧前腿与龙爪", parentId: "dragon-body-core", legacyJoint: "root" },
    { id: "rear-far-leg", label: "远侧后腿与龙爪", parentId: "dragon-body-core", legacyJoint: "root" },
  ];
  if (role.rig === "tiger") return [
    { id: "tiger-body", label: "虎躯", parentId: null, legacyJoint: "root" },
    { id: "tiger-head", label: "虎首与双耳", parentId: "tiger-body", legacyJoint: "head" },
    { id: "tiger-tail-base", label: "虎尾根", parentId: "tiger-body", legacyJoint: "tail" },
    { id: "tiger-tail-tip", label: "虎尾梢", parentId: "tiger-tail-base", legacyJoint: "tail" },
    { id: "front-upper-leg", label: "近侧前腿上节", parentId: "tiger-body", legacyJoint: "front" },
    { id: "front-lower-paw", label: "近侧前腿下节与虎爪", parentId: "front-upper-leg", legacyJoint: "front" },
    { id: "rear-thigh", label: "近侧后腿上节", parentId: "tiger-body", legacyJoint: "rear" },
    { id: "rear-shin-paw", label: "近侧后腿下节与虎爪", parentId: "rear-thigh", legacyJoint: "rear" },
    { id: "front-far-leg", label: "远侧前腿", parentId: "tiger-body", legacyJoint: "root" },
    { id: "rear-far-leg", label: "远侧后腿", parentId: "tiger-body", legacyJoint: "root" },
  ];
  if (role.rig === "rabbit") return [
    { id: "rabbit-body", label: "兔躯", parentId: null, legacyJoint: "root" },
    { id: "rabbit-head-ears", label: "兔首与长耳", parentId: "rabbit-body", legacyJoint: "head" },
    { id: "rabbit-tail", label: "短圆尾", parentId: "rabbit-body", legacyJoint: "tail" },
    { id: "front-upper-leg", label: "近侧前腿上节", parentId: "rabbit-body", legacyJoint: "front" },
    { id: "front-lower-paw", label: "近侧前腿下节与前爪", parentId: "front-upper-leg", legacyJoint: "front" },
    { id: "rear-thigh", label: "近侧后腿大腿", parentId: "rabbit-body", legacyJoint: "rear" },
    { id: "rear-shin-foot", label: "近侧后腿下节与长足", parentId: "rear-thigh", legacyJoint: "rear" },
    { id: "front-far-leg", label: "远侧前腿", parentId: "rabbit-body", legacyJoint: "root" },
    { id: "rear-far-leg", label: "远侧后腿", parentId: "rabbit-body", legacyJoint: "root" },
  ];
  if (role.rig === "animal") return [
    { id: "animal-body", label: "物种专属躯干", parentId: null, legacyJoint: "root" },
  ];
  const topology = bodyTopology(role);
  const parts: Array<{ id: string; label: string; parentId: string | null; legacyJoint: ShadowJoint }> = [
    { id: "torso", label: "躯干与衣身", parentId: null, legacyJoint: "root" },
    { id: "head", label: "头部与冠帽", parentId: "torso", legacyJoint: "head" },
    { id: "left-upper-arm", label: "左上臂与上袖", parentId: "torso", legacyJoint: "lu" },
    { id: "left-forearm-hand", label: "左前臂、下袖与手", parentId: "left-upper-arm", legacyJoint: "lf" },
    { id: "right-upper-arm", label: "右上臂与上袖", parentId: "torso", legacyJoint: "ru" },
    { id: "right-forearm-hand", label: "右前臂、下袖与手", parentId: "right-upper-arm", legacyJoint: "rf" },
    { id: "left-thigh", label: "左大腿与上裤裙", parentId: "torso", legacyJoint: "ll" },
    { id: "left-shin-foot", label: "左小腿与足", parentId: "left-thigh", legacyJoint: "ll" },
    { id: "right-thigh", label: "右大腿与上裤裙", parentId: "torso", legacyJoint: "rl" },
    { id: "right-shin-foot", label: "右小腿与足", parentId: "right-thigh", legacyJoint: "rl" },
  ];
  return parts.filter((part) => {
    if (topology.missingLeftArm && part.id.startsWith("left-") && /arm|forearm/.test(part.id)) return false;
    if (topology.missingRightArm && part.id.startsWith("right-") && /arm|forearm/.test(part.id)) return false;
    if (topology.missingLeftLeg && part.id.startsWith("left-") && /thigh|shin/.test(part.id)) return false;
    if (topology.missingRightLeg && part.id.startsWith("right-") && /thigh|shin/.test(part.id)) return false;
    return true;
  });
}

function aiRigDesignSchema(role: ShadowBlueprintRole): object {
  const contract = aiRigPartContract(role);
  const partIds = contract.map((part) => part.id);
  const anchorIds = animalRigKinds.has(role.rig) ? ["mouth"] : [
    ...(partIds.includes("left-forearm-hand") ? ["left-hand"] : []),
    ...(partIds.includes("right-forearm-hand") ? ["right-hand"] : []),
    "waist",
  ];
  return {
    type: "object",
    properties: {
      designRationale: { type: "string", minLength: 20, maxLength: 500 },
      parts: {
        type: "array", minItems: contract.length, ...(role.rig === "animal" ? {} : { maxItems: contract.length }),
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
            maskSvg: { type: "string", minLength: 20, maxLength: 80000, description: '同一画布中的图形片段，例如 <path d="M100 100L200 100L150 200Z"/>；不含外层 svg、命名空间或 XML 声明。' },
          },
          required: ["id", "label", "jointId", "legacyJoint", "parentId", "pivot", "rotation", "zIndex", "maskSvg"],
          additionalProperties: false,
        },
      },
      propAnchors: {
        type: "array", minItems: role.rig === "animal" ? 0 : anchorIds.length, maxItems: anchorIds.length,
        items: {
          type: "object",
          properties: {
            id: { type: "string", enum: anchorIds },
            partId: role.rig === "animal" ? { type: "string" } : { type: "string", enum: partIds },
            point: { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"], additionalProperties: false },
          },
          required: ["id", "partId", "point"], additionalProperties: false,
        },
      },
    },
    required: ["designRationale", "parts", "propAnchors"], additionalProperties: false,
  };
}

async function requestShadowStructuredJson<T>(system: string, user: string, schema: object, name: string, model: string, timeoutMs = 180_000): Promise<T> {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("未配置服务端 API 凭据");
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
        response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`AI 骨架设计返回 ${response.status}：${(await response.text()).slice(0, 500)}`);
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
    if (payload.error) throw new Error(payload.error.message || "AI 骨架设计失败");
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error("AI 骨架设计没有返回结构化结果");
    return JSON.parse(content) as T;
  } finally { clearTimeout(timeout); }
}

function roleMorphologyRule(role: ShadowBlueprintRole): string {
  if (role.rig === "dragon") return "必须第一眼是中国苍龙/应龙体系的长形龙：短而有力的龙吻、额眉、成对后掠角、鬣毛和须髯，身体是连续起伏的蛇形长躯，四肢短于躯干并有明确龙爪，尾部逐级收尖。绝对禁止恐龙或剑龙背板、鳄鱼长喙、鹿身、马身、蜥蜴直躯、海马、香蕉尾、只有两条机械腿或西方翼龙。";
  if (role.rig === "tiger") return "必须第一眼是虎：圆阔虎首、短吻、强肩窄腰、长尾、四足和虎爪关系成立；禁止画成猫、狗、狮子、兔或龙。";
  if (role.rig === "rabbit") return "必须第一眼是兔：长耳、短吻、短圆尾、强壮后腿与长后足明显；禁止画成狗、鹿、虎或通用四足兽。";
  if (role.rig === "animal") return `必须严格依据角色“${role.name} / ${role.identity}”判断真实物种，头、躯干、足爪和尾巴都要形成该物种的典型识别特征，禁止通用四足怪物。`;
  return "必须第一眼看出人物的年龄、身份和行当；颈以下保持可装配中立身架，冠帽、肩胯、袖型、衣摆和四肢比例必须来自当前角色，禁止套用农夫或通用正面人偶。";
}

function requiresExceptionalRig(role: ShadowBlueprintRole): boolean {
  if (role.rig === "animal") return true;
  const topology = bodyTopology(role);
  return topology.missingLeftArm || topology.missingRightArm || topology.missingLeftLeg || topology.missingRightLeg;
}

export async function compileExceptionalRolePuppetManifest(role: ShadowBlueprintRole, blueprint: Pick<ShadowBlueprint, "roles" | "artDirection" | "title" | "era">, cacheKey: string): Promise<PuppetManifest> {
  const animal = animalRigKinds.has(role.rig);
  const canvas = animal ? { width: 1536, height: 1024 } : { width: 1024, height: 1536 };
  const contract = aiRigPartContract(role);
  const roleCacheId = createHash("sha256").update(JSON.stringify({ workflow: SKELETON_WORKFLOW_ID, topology: "species-v2", model: SHADOW_DETAIL_MODEL, role, artDirection: blueprint.artDirection, ensemble: blueprint.roles.map(({ id, name, identity, silhouette }) => ({ id, name, identity, silhouette })) })).digest("hex").slice(0, 18);
  const manifestPath = join(shadowCacheDirectory, `${cacheKey}.${roleCacheId}.exceptional-svg-rig.json`);
  try {
    const cached = JSON.parse(await readFile(manifestPath, "utf8")) as PuppetManifest;
    const cachedAudit = await validatePuppetManifestGeometry(cached);
    if (!cachedAudit.passed) throw new Error(cachedAudit.issues.join("；"));
    await ensureRigReference(cached, shadowCacheDirectory);
    return cached;
  } catch { /* generate or repair below */ }

  const contractText = contract.map((part) => `${part.id}｜${part.label}｜parent=${part.parentId || "null"}｜legacyJoint=${part.legacyJoint}`).join("\n");
  const anchors = animal ? "有可辨认口部时，将 mouth 挂到真实口部所属裁片；没有外露口部的物种可以不设 mouth，不得凭空添加头或嘴" : [
    contract.some((part) => part.id === "left-forearm-hand") ? "left-hand 必须在 left-forearm-hand 的手部" : "不得输出 left-hand",
    contract.some((part) => part.id === "right-forearm-hand") ? "right-hand 必须在 right-forearm-hand 的手部" : "不得输出 right-hand",
    "waist 必须在 torso 的腰部",
  ].join("；");
  const model = SHADOW_DETAIL_MODEL;
  let correction = "";
  let lastIssues: string[] = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const design = await requestShadowStructuredJson<AIRigDesign>(
        `为给定角色输出可装配的中国皮影 SVG 骨架。按真实物种或特殊身体结构设计完整剪影，再沿关节拆成合同裁片。无尾动物不得增画尾巴。所有 maskSvg 在同一 ${canvas.width}×${canvas.height} 画布中拼合；${roleMorphologyRule(role)}\nSVG 只用闭合 path/circle/ellipse/rect/polygon/g，不用 transform、stroke、文字、脚本、image、use、style、渐变或外链。非根裁片 pivot 必须落在自己与父裁片的重叠区，关节保留18%—24%重叠；轮廓离边缘至少32px。${role.rig === "animal" ? "保留合同中的躯干，按真实物种增加所需裁片及父子连接；有头的物种保留完整头部，蚌等无独立头部的物种不能添加头；蝌蚪没有腿，成蛙没有尾，蟹按真实足钳数量设计，不强加四足结构。静止小角色可把不单独活动的部位画在身体裁片里，只有需要转动的部分才拆分。额外裁片使用独立英文 id；肢体按位置绑定 front/rear，尾绑定 tail。" : "id、parentId、legacyJoint 逐字匹配合同。"} maskSvg只写图形片段，例如 <path d="M100 100L200 100L150 200Z"/>。只输出 schema JSON。`,
        `作品：《${blueprint.title}》；时代：${blueprint.era}\n要制作的角色：${role.name}\n身份与物种：${role.identity}\n总体造型：${role.look}\n必须形成的固有剪影：${role.silhouette}\n脸谱与头部：${role.face}\n服装、冠帽与袖型：${role.costume}\n角色配色只用于理解身份，不写入 SVG：${role.palette}\n招牌动作只用于理解气质，骨架仍保持中立：${role.signaturePose}\n全剧美术：${JSON.stringify(blueprint.artDirection)}\n\n固定画布：${canvas.width}×${canvas.height}\n必须逐字遵守的裁片合同：\n${contractText}\n道具挂点：${anchors}\n${correction ? `\n上一次只在下列地方不合格；保持角色整体造型，精确修正这些问题：${correction}` : ""}`,
        aiRigDesignSchema(role),
        `exceptional_role_svg_rig_${roleCacheId}_${attempt + 1}`,
        model,
        180_000,
      );
      await writeFile(`${manifestPath}.attempt-${attempt + 1}.json`, JSON.stringify(design), "utf8");
      const designHash = createHash("sha256").update(JSON.stringify(design)).digest("hex").slice(0, 12);
      const manifest: PuppetManifest = {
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
          { id: "neutral", label: "中立拼合" },
          { id: "arm-extremes", label: animal ? "前后腿最大展开" : "双臂最大抬起" },
          { id: "joint-flex", label: animal ? "腿根最大弯曲" : "肘膝最大弯曲" },
        ],
      };
      const audit = await validatePuppetManifestGeometry(manifest);
      const partById = new Map(manifest.parts.map((part) => [part.id, part]));
      contract.forEach((expected) => {
        const actual = partById.get(expected.id);
        if (!actual) audit.issues.push(`缺少合同裁片 ${expected.id}`);
        else {
          if (actual.parentId !== expected.parentId) audit.issues.push(`${expected.id} 的 parentId 必须是 ${expected.parentId || "null"}`);
          if (actual.legacyJoint !== expected.legacyJoint) audit.issues.push(`${expected.id} 的 legacyJoint 必须是 ${expected.legacyJoint}`);
        }
      });
      const anchorById = new Map(manifest.propAnchors.map((anchor) => [anchor.id, anchor]));
      if (!animal) {
        if (partById.has("left-forearm-hand") && anchorById.get("left-hand")?.partId !== "left-forearm-hand") audit.issues.push("left-hand 挂点必须属于 left-forearm-hand");
        if (partById.has("right-forearm-hand") && anchorById.get("right-hand")?.partId !== "right-forearm-hand") audit.issues.push("right-hand 挂点必须属于 right-forearm-hand");
        if (anchorById.get("waist")?.partId !== "torso") audit.issues.push("waist 挂点必须属于 torso");
      }
      audit.passed = audit.issues.length === 0;
      if (!audit.passed) throw new Error(audit.issues.join("；"));
      const rigPath = await ensureRigReference(manifest, shadowCacheDirectory);
      const poseSheet = await renderRigTestSheet(await readFile(rigPath), manifest);
      await sharp(poseSheet).metadata();
      await Promise.all([
        mkdir(shadowCacheDirectory, { recursive: true }),
        writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8"),
        writeFile(`${manifestPath}.poses.png`, poseSheet),
        writeFile(`${manifestPath}.audit.json`, JSON.stringify(audit, null, 2), "utf8"),
      ]);
      return manifest;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      lastIssues = [message];
      correction = message.slice(0, 1800);
    }
  }
  // A whole puppet keeps an unusual body intact; a rig design failure must not
  // prevent the rest of the story from being delivered.
  const manifest = wholeBodyPuppetManifest(role);
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
  return manifest;
}

function wholeBodyPuppetManifest(role: ShadowBlueprintRole): PuppetManifest {
  const animal = animalRigKinds.has(role.rig);
  const canvas = animal ? { width: 1536, height: 1024 } : { width: 1024, height: 1536 };
  const { width, height } = canvas;
  return {
    schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION,
    roleId: role.id, roleName: role.name, rigKind: "animal",
    templateId: "whole-body-continuity-v1",
    designRationale: "完整影人：保留整张造型，以整体移动和转身演出，不再等待特殊骨架设计。",
    canvas, neutralFacing: "screen-left",
    parts: [{ id: "body", label: role.name, jointId: "body", legacyJoint: "root", parentId: null,
      pivot: { x: width / 2, y: height * .8 }, rotation: { min: -28, max: 28 }, zIndex: 0,
      maskSvg: `<rect width="${width}" height="${height}" fill="white"/>` }],
    propAnchors: [
      { id: "mouth", partId: "body", point: { x: width * .25, y: height * .35 } },
      { id: "left-hand", partId: "body", point: { x: width * .3, y: height * .5 } },
      { id: "right-hand", partId: "body", point: { x: width * .7, y: height * .5 } },
      { id: "waist", partId: "body", point: { x: width * .5, y: height * .65 } },
    ],
    testPoses: [{ id: "neutral", label: "完整影人" }],
  };
}

async function compilePrebuiltRolePuppetManifest(role: ShadowBlueprintRole, cacheKey: string): Promise<PuppetManifest> {
  const manifest = createPrebuiltPuppetManifest(role);
  const audit = validatePuppetManifest(manifest);
  if (!audit.passed) throw new Error(`${role.name}选用的预制 ${role.rig} 骨架不合格：${audit.issues.join("；")}`);
  // These fixed templates are covered by pose tests. Re-rendering every pose
  // twice per generation only delays the user's first visible asset.
  const manifestPath = join(shadowCacheDirectory, `${cacheKey}.${role.id}.${manifest.templateId}.prebuilt-svg-rig.json`);
  await Promise.all([
    writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8"),
    writeFile(`${manifestPath}.audit.json`, JSON.stringify(audit, null, 2), "utf8"),
  ]);
  return manifest;
}

async function compilePuppetManifests(blueprint: Pick<ShadowBlueprint, "roles" | "artDirection" | "title" | "era">, cacheKey: string): Promise<Record<string, PuppetManifest>> {
  const roles = blueprint.roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name));
  const entries = await mapWithConcurrency(roles, 1, async (role) => {
    const manifest = requiresExceptionalRig(role)
      ? await cachedExceptionalOrWholeBody(role, blueprint, cacheKey)
      : await compilePrebuiltRolePuppetManifest(role, cacheKey).catch(() => wholeBodyPuppetManifest(role));
    return [role.id, manifest] as const;
  });
  return Object.fromEntries(entries);
}

async function cachedExceptionalOrWholeBody(role: ShadowBlueprintRole, blueprint: Pick<ShadowBlueprint, "roles" | "artDirection" | "title" | "era">, cacheKey: string): Promise<PuppetManifest> {
  const roleCacheId = createHash("sha256").update(JSON.stringify({ workflow: SKELETON_WORKFLOW_ID, topology: "species-v2", model: SHADOW_DETAIL_MODEL, role, artDirection: blueprint.artDirection, ensemble: blueprint.roles.map(({ id, name, identity, silhouette }) => ({ id, name, identity, silhouette })) })).digest("hex").slice(0, 18);
  try {
    const cached = JSON.parse(await readFile(join(shadowCacheDirectory, `${cacheKey}.${roleCacheId}.exceptional-svg-rig.json`), "utf8")) as PuppetManifest;
    if ((await validatePuppetManifestGeometry(cached)).passed) return cached;
  } catch { /* Preserve valid old bespoke rigs; new unusual bodies stay whole. */ }
  return wholeBodyPuppetManifest(role);
}

async function readCompilerPrompt(): Promise<string> {
  return readFile(promptUrl, "utf8");
}

async function readRoleCopyPrompt(): Promise<string> {
  return readFile(roleCopyPromptUrl, "utf8");
}

const shadowCodexFallbackConcurrency = 2;
let activeShadowCodexFallbacks = 0;
const shadowCodexFallbackWaiters: Array<() => void> = [];

async function withShadowCodexFallbackSlot<T>(producer: () => Promise<T>): Promise<T> {
  if (activeShadowCodexFallbacks >= shadowCodexFallbackConcurrency) {
    await new Promise<void>((resolve) => shadowCodexFallbackWaiters.push(resolve));
  }
  activeShadowCodexFallbacks += 1;
  try {
    return await producer();
  } finally {
    activeShadowCodexFallbacks -= 1;
    shadowCodexFallbackWaiters.shift()?.();
  }
}

function isTransientAITransportFailure(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return /返回 (?:408|409|425|429|500|502|503|504)|AbortError|aborted|timeout|超时|fetch failed|ECONNRESET|UND_ERR|socket|network/i.test(message);
}

async function requestStructuredJsonWithCodex<T>(
  system: string,
  user: string,
  schema: object,
  selectedModel: string,
  reasoningEffort: "low" | "medium" | "high",
  timeoutMs: number,
  images: Array<{ bytes: Buffer; extension: "png" | "jpg" | "webp" }> = [],
): Promise<T> {
  return withShadowCodexFallbackSlot(async () => {
    const directory = await mkdtemp(join(tmpdir(), "dianjing-shadow-"));
    const schemaPath = join(directory, "schema.json");
    const outputPath = join(directory, "result.json");
    await writeFile(schemaPath, JSON.stringify(schema), "utf8");
    const imagePaths = await Promise.all(images.map(async (image, index) => {
      const imagePath = join(directory, `input-${index + 1}.${image.extension}`);
      await writeFile(imagePath, image.bytes);
      return imagePath;
    }));
    const binary = process.env.CODEX_BINARY?.trim() || (process.platform === "darwin" ? "/Applications/ChatGPT.app/Contents/Resources/codex" : "");
    if (!binary) throw new Error("生成服务暂时繁忙，请稍后重试");
    const args = [
      "exec", "--ephemeral", "--skip-git-repo-check", "--ignore-user-config", "--ignore-rules",
      "--sandbox", "read-only", "--model", selectedModel, "--config", `model_reasoning_effort="${reasoningEffort}"`,
      ...imagePaths.flatMap((imagePath) => ["--image", imagePath]),
      "--output-schema", schemaPath, "--output-last-message", outputPath, "--color", "never", "-",
    ];
    try {
      await new Promise<void>((resolve, reject) => {
        const child = spawn(binary, args, {
          cwd: directory,
          env: { ...process.env, CODEX_HOME: process.env.CODEX_HOME || join(homedir(), ".codex"), NO_COLOR: "1" },
          stdio: ["pipe", "ignore", "pipe"],
        });
        let stderr = "";
        const timeout = setTimeout(() => {
          child.kill("SIGKILL");
          reject(new Error("本机授权通道生成超时"));
        }, Math.max(210_000, timeoutMs));
        child.stderr.on("data", (chunk) => { stderr = `${stderr}${String(chunk)}`.slice(-1_500); });
        child.on("error", (error) => { clearTimeout(timeout); reject(error); });
        child.on("close", (code) => {
          clearTimeout(timeout);
          if (code === 0) resolve();
          else reject(new Error(stderr || `Codex exited ${code}`));
        });
        child.stdin.on("error", reject);
        child.stdin.end(`${system}\n\n<user_input>${user}</user_input>`);
      });
      return JSON.parse(await readFile(outputPath, "utf8")) as T;
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
}

function readBody(request: import("node:http").IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const maxLength = 256_000;
    let body = "";
    let settled = false;
    request.setEncoding("utf8");
    const cleanup = () => {
      request.off("data", onData);
      request.off("end", onEnd);
      request.off("error", onError);
    };
    const onData = (chunk: string) => {
      if (settled) return;
      body += chunk;
      if (body.length <= maxLength) return;
      settled = true;
      cleanup();
      request.resume();
      reject(new Error("请求过长"));
    };
    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(body);
    };
    const onError = (error: Error) => {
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

function hasUnsafeRequestPath(requestTarget: string): boolean {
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

async function organizeWithCodex(query: string): Promise<Record<string, unknown>> {
  const directory = await mkdtemp(join(tmpdir(), "dianjing-story-"));
  const schemaPath = join(directory, "schema.json");
  const outputPath = join(directory, "story.json");
  await writeFile(schemaPath, JSON.stringify(storySchema), "utf8");
  const binary = process.env.CODEX_BINARY?.trim() || (process.platform === "darwin" ? "/Applications/ChatGPT.app/Contents/Resources/codex" : "");
  const model = STORY_COMPILER_MODEL;
  const reasoningEffort = STORY_COMPILER_REASONING_EFFORT;
  const prompt = `${await readCompilerPrompt()}\n\n<user_input>${query}</user_input>`;
  const args = [
    "exec", "--ephemeral", "--skip-git-repo-check", "--ignore-user-config", "--ignore-rules",
    "--sandbox", "read-only", "--model", model, "--config", `model_reasoning_effort="${reasoningEffort}"`,
    "--output-schema", schemaPath, "--output-last-message", outputPath, "--color", "never", "-",
  ];
  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(binary, args, {
        cwd: directory,
        env: { ...process.env, CODEX_HOME: process.env.CODEX_HOME || join(homedir(), ".codex"), NO_COLOR: "1" },
        stdio: ["pipe", "ignore", "pipe"],
      });
      let stderr = "";
      const timeout = setTimeout(() => { child.kill("SIGKILL"); reject(new Error("AI 整理超时")); }, 210_000);
      child.stderr.on("data", (chunk) => { stderr = `${stderr}${String(chunk)}`.slice(-1_500); });
      child.on("error", (error) => { clearTimeout(timeout); reject(error); });
      child.on("close", (code) => {
        clearTimeout(timeout);
        if (code === 0) resolve();
        else reject(new Error(stderr || `Codex exited ${code}`));
      });
      child.stdin.on("error", reject);
      child.stdin.end(prompt);
    });
    return JSON.parse(await readFile(outputPath, "utf8")) as Record<string, unknown>;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function organizeWithProxy(query: string): Promise<Record<string, unknown>> {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("未配置服务端 API 凭据");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = STORY_COMPILER_MODEL;
  const reasoningEffort = STORY_COMPILER_REASONING_EFFORT;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 600_000);
  try {
    const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        reasoning_effort: reasoningEffort,
        max_completion_tokens: 16_000,
        messages: [
          { role: "system", content: await readCompilerPrompt() },
          { role: "user", content: `请编译这个典故：\n<user_input>${query}</user_input>` },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: "dianjing_story", strict: true, schema: storySchema },
        },
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`反代 AI 返回 ${response.status}`);
    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string; refusal?: string } }>;
      error?: { message?: string };
    };
    if (payload.error) throw new Error(payload.error.message || "反代 AI 请求失败");
    const message = payload.choices?.[0]?.message;
    if (message?.refusal) throw new Error("AI 拒绝了本次典故整理");
    if (!message?.content) throw new Error("AI 没有返回故事数据");
    return JSON.parse(message.content) as Record<string, unknown>;
  } finally {
    clearTimeout(timeout);
  }
}

const storyCompilerCacheVersion = "canonical-source-v2";
const storyCompilerTransportAttempts = 1;

function stableStoryCompilerInput(query: string): string {
  const sourceAndText = query.split(/\n{1,2}上海图书馆开放数据核验：/u, 1)[0] || query;
  return sourceAndText
    .replace(/\r\n?/g, "\n")
    .replace(/[\t ]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isTransientStoryCompilerFailure(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return /反代 AI 返回 (?:408|409|425|429|500|502|503|504)|AbortError|aborted|timeout|超时|fetch failed|ECONNRESET|UND_ERR|socket|network/i.test(message);
}

async function generateOrganizedStory(query: string, usesProxy: boolean): Promise<Record<string, unknown>> {
  const attempts = usesProxy ? storyCompilerTransportAttempts : 1;
  let lastError: unknown;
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
      throw new Error(`故事整理双通道均未完成：反代 ${primary}；本机授权通道 ${fallback}`);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("故事整理没有返回结果");
}

async function organizeStory(query: string): Promise<OrganizedStoryResult> {
  const usesProxy = Boolean(await dianjingApiKey());
  const model = STORY_COMPILER_MODEL;
  const reasoningEffort = STORY_COMPILER_REASONING_EFFORT;
  const prompt = await readCompilerPrompt();
  const stableInput = stableStoryCompilerInput(query);
  const cacheKey = createHash("sha256").update(JSON.stringify({ version: storyCompilerCacheVersion, query: stableInput, model, reasoningEffort, prompt })).digest("hex").slice(0, 24);
  const legacyCacheKey = createHash("sha256").update(JSON.stringify({ query, model, reasoningEffort, prompt })).digest("hex").slice(0, 24);
  const cachePath = join(storyCacheDirectory, `${cacheKey}.json`);
  const priorHighKey = createHash("sha256").update(JSON.stringify({ version: storyCompilerCacheVersion, query: stableInput, model, reasoningEffort: "high", prompt })).digest("hex").slice(0, 24);
  for (const candidatePath of Array.from(new Set([cachePath, join(storyCacheDirectory, `${priorHighKey}.json`), join(storyCacheDirectory, `${legacyCacheKey}.json`)]))) {
    try {
      const output = JSON.parse(await readFile(candidatePath, "utf8")) as Record<string, unknown>;
      const adapted = normalizeStoryMode(output);
      assertStoryQuality(output);
      if (adapted || candidatePath !== cachePath) {
        await mkdir(storyCacheDirectory, { recursive: true });
        await writeFile(cachePath, JSON.stringify(output), "utf8");
      }
      return { output, cached: true };
    } catch {
      // Missing or obsolete cache: try the next candidate before generating.
    }
  }
  const existingJob = storyJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const job = (async (): Promise<OrganizedStoryResult> => {
    const output = await generateOrganizedStory(query, usesProxy);
    normalizeStoryMode(output);
    assertStoryQuality(output);
    await mkdir(storyCacheDirectory, { recursive: true });
    await writeFile(cachePath, JSON.stringify(output), "utf8");
    return { output, cached: false };
  })();
  storyJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    storyJobs.delete(cacheKey);
  }
}

async function polishRoleCopy(story: Record<string, unknown>): Promise<PolishedRoleCopy[]> {
  const roles = Array.isArray(story.roles) ? story.roles.slice(0, 5) as Array<Record<string, unknown>> : [];
  const roleIds = roles.map((role) => String(role.id || "")).filter(Boolean);
  if (!roles.length || roleIds.length !== roles.length || new Set(roleIds).size !== roleIds.length) throw new Error("缺少可精修的角色");
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("未配置服务端 API 凭据");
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
    roles,
  };
  const cacheKey = createHash("sha256").update(JSON.stringify({ storyContext, editorPrompt, model, reasoningEffort })).digest("hex").slice(0, 24);
  const cachePath = join(roleCopyCacheDirectory, `${cacheKey}.json`);
  try {
    return JSON.parse(await readFile(cachePath, "utf8")) as PolishedRoleCopy[];
  } catch {
    // The role copy has not been polished yet.
  }
  const existingJob = roleCopyJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const copySchema = {
    type: "object",
    properties: {
      roles: {
        type: "array", minItems: roles.length, maxItems: roles.length,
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
            choiceResult: { type: "string", maxLength: 64 },
          },
          required: ["id", "known", "hears", "intent", "misbelief", "momentPrompt", "momentReveal", "sourceActionPlain", "choiceLabel", "choiceResult"],
          additionalProperties: false,
        },
      },
    },
    required: ["roles"], additionalProperties: false,
  };
  const job = (async (): Promise<PolishedRoleCopy[]> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120_000);
    try {
      const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          reasoning_effort: reasoningEffort,
          messages: [
            { role: "system", content: editorPrompt },
            { role: "user", content: `请精修以下体验包的角色文案。事实只能来自输入：\n${JSON.stringify(storyContext)}` },
          ],
          response_format: { type: "json_schema", json_schema: { name: "dianjing_role_copy", strict: true, schema: copySchema } },
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`角色文案精修返回 ${response.status}`);
      const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
      if (payload.error) throw new Error(payload.error.message || "角色文案精修失败");
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("角色文案精修没有返回结果");
      const parsed = JSON.parse(content) as { roles?: PolishedRoleCopy[] };
      const polished = Array.isArray(parsed.roles) ? parsed.roles : [];
      const returnedIds = new Set(polished.map((role) => role.id));
      if (polished.length !== roleIds.length || returnedIds.size !== roleIds.length || roleIds.some((id) => !returnedIds.has(id))) throw new Error("角色文案精修结果不完整");
      await mkdir(roleCopyCacheDirectory, { recursive: true });
      await writeFile(cachePath, JSON.stringify(polished), "utf8");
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

function assertStoryQuality(output: Record<string, unknown>): void {
  assertPlayableStory(output);
}

function readSceneImageRequest(value: unknown): SceneImageRequest {
  if (!value || typeof value !== "object") throw new Error("缺少场景数据");
  const candidate = value as Record<string, unknown>;
  const stringField = (key: string, limit: number) => typeof candidate[key] === "string" ? candidate[key].trim().slice(0, limit) : "";
  const roles = Array.isArray(candidate.roles)
    ? candidate.roles.slice(0, 5).flatMap((role) => {
      if (!role || typeof role !== "object") return [];
      const item = role as Record<string, unknown>;
      const id = typeof item.id === "string" ? item.id.trim().slice(0, 48) : "";
      const name = typeof item.name === "string" ? item.name.trim().slice(0, 24) : "";
      const identity = typeof item.identity === "string" ? item.identity.trim().slice(0, 60) : "";
      const anchorType: SceneImageRole["anchorType"] = item.anchorType === "artifact" ? "artifact" : "figure";
      const anchorLabel = typeof item.anchorLabel === "string" ? item.anchorLabel.trim().slice(0, 24) : name;
      const x = typeof item.x === "number" ? Math.min(85, Math.max(15, item.x)) : 50;
      const y = typeof item.y === "number" ? Math.min(85, Math.max(15, item.y)) : 55;
      return id && name ? [{ id, name, identity, anchorType, anchorLabel, x, y }] : [];
    })
    : [];
  const story: SceneImageRequest = {
    title: stringField("title", 80),
    era: stringField("era", 80),
    sceneTitle: stringField("sceneTitle", 120),
    sceneMoment: stringField("sceneMoment", 500),
    sceneRationale: stringField("sceneRationale", 800),
    imagePrompt: stringField("imagePrompt", 4_000),
    officialEvidence: stringField("officialEvidence", 4_000),
    roles,
  };
  if (!story.title || !story.sceneMoment || !story.imagePrompt) throw new Error("场景数据不完整");
  return story;
}

function readRoleHotspotRequest(value: unknown): RoleHotspotRequest {
  if (!value || typeof value !== "object") throw new Error("缺少人物定位数据");
  const candidate = value as Record<string, unknown>;
  const imageUrl = typeof candidate.imageUrl === "string" ? candidate.imageUrl.trim() : "";
  const match = imageUrl.match(/^\/generated\/([a-f0-9]{20})\.(png|jpg|webp)$/);
  if (!match) throw new Error("主画面地址无效");
  const roles = Array.isArray(candidate.roles)
    ? candidate.roles.slice(0, 5).flatMap((role) => {
      if (!role || typeof role !== "object") return [];
      const item = role as Record<string, unknown>;
      const id = typeof item.id === "string" ? item.id.trim().slice(0, 48) : "";
      const name = typeof item.name === "string" ? item.name.trim().slice(0, 24) : "";
      const identity = typeof item.identity === "string" ? item.identity.trim().slice(0, 60) : "";
      const anchorType: SceneImageRole["anchorType"] = item.anchorType === "artifact" ? "artifact" : "figure";
      const anchorLabel = typeof item.anchorLabel === "string" ? item.anchorLabel.trim().slice(0, 24) : name;
      const x = typeof item.x === "number" ? Math.min(95, Math.max(5, item.x)) : 50;
      const y = typeof item.y === "number" ? Math.min(95, Math.max(5, item.y)) : 55;
      return id && name ? [{ id, name, identity, anchorType, anchorLabel, x, y }] : [];
    })
    : [];
  if (!roles.length || new Set(roles.map((role) => role.id)).size !== roles.length) throw new Error("人物定位数据不完整");
  return { imageKey: match[1], imageExtension: match[2] as RoleHotspotRequest["imageExtension"], roles };
}

function horizontalPosition(x: number): string {
  if (x < 34) return "画面左侧";
  if (x > 66) return "画面右侧";
  return "画面中央";
}

function verticalPosition(y: number): string {
  if (y < 40) return "偏后景";
  if (y > 66) return "偏前景";
  return "中景";
}

function buildImagePrompt(story: SceneImageRequest): string {
  const roleLayout = story.roles.length
    ? story.roles.map((role) => role.anchorType === "artifact"
      ? `${role.name}不在现场，由${role.anchorLabel}承载其声音；${role.anchorLabel}位于${horizontalPosition(role.x)}、${verticalPosition(role.y)}，不得把本人肉身画入现场`
      : `${role.name}（${role.identity}）：${horizontalPosition(role.x)}、${verticalPosition(role.y)}`).join("；")
    : "让核心人物在画面中分散站位，彼此关系可读";
  return [
    `为中国历史典故《${story.title}》绘制唯一一张可反复观察的主场景。`,
    `时代：${story.era || "依据典故判断"}。场景：${story.sceneTitle}。`,
    `凝固的瞬间：${story.sceneMoment}`,
    `画面要含蓄表达的主旨与冲突：${story.sceneRationale || "让人物选择与其后果同时可见"}`,
    `具体绘制说明：${story.imagePrompt}`,
    story.officialEvidence ? `官方数据约束（只校准典籍身份、时代、版本和责任者，不把目录信息画成虚构情节）：\n${story.officialEvidence}` : "",
    `人物布局：${roleLayout}。人物之间保留足够空间，不要挤成合照。`,
    "横向 16:9 广角叙事构图，空间开阔，有清楚的前景、中景、远景；角色全身或大半身可辨认，面部和动作清晰，适合在网页上叠加人物点击热点。",
    "把主旨藏进空间对照、人物视线、身体重心、被弃置或仍在使用的器物和环境状态中。第一眼必须是一幅可信的历史现场，第二眼才逐渐读出讽刺、悲剧或误判；不要用夸张鬼脸、指指点点、漫画符号或文字把寓意说破。",
    "严格逐字遵守具体绘制说明中的人物姿态和支撑关系，不得把坐靠、瘫坐、倚墙替换成蹲姿、半蹲、坐在关键器物上、准备起身或劳动摆拍。",
    "关键建筑与器物必须交代来历和连接关系：自家墙角要看得出与农舍或院落相连，宫门要属于宫墙，船舷要属于完整船体；不得用孤立残墙或无来历道具敷衍。",
    "画法借鉴西方古典寓意画一图多义的叙事密度，但视觉语言更中式：绢本设色，兼工带写，低饱和矿物色，细密线描，含蓄留白，自然空气感；服饰、器物、建筑严格依据中国历史时代。不要做摄影照片、影视概念海报或西式油画人物。",
    "只画这一秒，不画之后才发生的结果。画面中不要出现文字、题字、印章、水印、边框、现代物件或动漫造型。",
  ].join("\n");
}

async function generateSceneImage(story: SceneImageRequest): Promise<GeneratedImage> {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("未配置服务端 API 凭据");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2";
  const quality = process.env.DIANJING_IMAGE_QUALITY?.trim() || "low";
  const size = process.env.DIANJING_IMAGE_SIZE?.trim() || "1536x864";
  const prompt = buildImagePrompt(story);
  const cacheKey = createHash("sha256").update(JSON.stringify({ model, quality, size, prompt })).digest("hex").slice(0, 20);
  for (const extension of ["png", "jpg", "webp"] as const) {
    const filename = `${cacheKey}.${extension}`;
    try {
      await access(join(generatedImageDirectory, filename));
      return { imageUrl: publicPath(`/generated/${filename}`), cached: true, model };
    } catch {
      // Try the next supported image format.
    }
  }
  const existingJob = imageJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const job = (async (): Promise<GeneratedImage> => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 150_000);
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
          moderation: "auto",
          stream: true,
          partial_images: 1,
        }),
        signal: controller.signal,
      });
      const bytes = await readImageResponse(response);
      await sharp(bytes).stats().catch(() => { throw new Error("返回的图像无法解码"); });
      const extension = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? "png"
        : bytes[0] === 0xff && bytes[1] === 0xd8
          ? "jpg"
          : bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP"
            ? "webp"
            : "png";
      const filename = `${cacheKey}.${extension}`;
      const outputPath = join(generatedImageDirectory, filename);
      await mkdir(generatedImageDirectory, { recursive: true });
      await writeFile(outputPath, bytes);
      return { imageUrl: publicPath(`/generated/${filename}`), cached: false, model };
    } catch (error) {
      lastError = error;
      if (!isTransientAITransportFailure(error) || attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1_000 * (attempt + 1)));
    } finally {
      clearTimeout(timeout);
    }
    }
    throw lastError instanceof Error ? lastError : new Error("图片生成未完成，请重试");
  })();
  imageJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    imageJobs.delete(cacheKey);
  }
}

function readShadowStory(value: unknown): ShadowStoryInput {
  if (!value || typeof value !== "object") throw new Error("缺少皮影剧情数据");
  const item = value as Record<string, unknown>;
  const text = (key: string, limit = 2_000) => typeof item[key] === "string" ? item[key].trim().slice(0, limit) : "";
  const list = (key: string) => Array.isArray(item[key]) ? (item[key] as unknown[]).filter((line): line is string => typeof line === "string") : [];
  const roles = Array.isArray(item.roles) ? item.roles.slice(0, 8).flatMap((role) => {
    if (!role || typeof role !== "object") return [];
    const source = role as Record<string, unknown>;
    const roleText = (key: string, limit = 300) => typeof source[key] === "string" ? source[key].trim().slice(0, limit) : "";
    const id = roleText("id", 48), name = roleText("name", 24);
    return id && name ? [{ id, name, identity: roleText("identity", 80), intent: roleText("intent"), sourceAction: roleText("sourceAction"), sourceActionPlain: roleText("sourceActionPlain"), choiceResult: roleText("choiceResult") }] : [];
  }) : [];
  const sourceResolution = item.sourceResolution && typeof item.sourceResolution === "object" ? item.sourceResolution as Record<string, unknown> : undefined;
  const resolvedCanonicalText = typeof sourceResolution?.canonicalText === "string" ? normalizeCanonicalText(sourceResolution.canonicalText).slice(0, 12_000) : "";
  const sourceExcerpt = normalizeCanonicalText(text("sourceExcerpt", 12_000));
  const output: ShadowStoryInput = { query: text("query", 120), title: text("title", 80), era: text("era", 80), source: text("source", 160), sourceExcerpt, canonicalText: resolvedCanonicalText || sourceExcerpt, emotionalCore: text("emotionalCore", 300), premise: text("premise", 500), prologue: list("prologue"), sceneTitle: text("sceneTitle", 120), sceneMoment: text("sceneMoment", 500), sceneRationale: text("sceneRationale", 800), epilogue: list("epilogue"), imagePrompt: text("imagePrompt", 4_000), officialEvidence: text("officialEvidence", 4_000), roles };
  if (!output.title || !output.source || output.canonicalText.length < 4 || !output.prologue.length || !output.roles.length) throw new Error("三合一故事包缺少可核对的完整相关原文或完整剧情，尚不能编排皮影戏");
  return output;
}

function stableShadowGenerationIdentity(story: ShadowStoryInput): Omit<ShadowStoryInput, "officialEvidence"> {
  const { officialEvidence: _volatileOfficialEvidence, ...stableStory } = story;
  return stableStory;
}

function workflowOfficialEvidence(reference: Record<string, unknown> | undefined): string {
  if (!reference?.connected || !Array.isArray(reference.records) || !reference.records.length) return "";
  const records = reference.records.slice(0, 8).flatMap((value) => {
    if (!value || typeof value !== "object") return [];
    const record = value as Record<string, unknown>;
    return [`${String(record.dataset || "上海图书馆古籍知识库")}｜${String(record.title || "未题名记录")}${record.description ? `｜${String(record.description)}` : ""}${record.url ? `｜${String(record.url)}` : ""}`];
  });
  return [
    `数据提供方：${String(reference.provider || "上海图书馆开放数据")}`,
    `检索词：${String(reference.query || "")}`,
    ...records,
    String(reference.sourceBoundary || ""),
  ].filter(Boolean).join("\n").slice(0, 4_000);
}

async function resolveCompleteShadowWorkflowSource(text: string): Promise<Record<string, unknown>> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 210_000);
    try {
      const response = await fetch(`${book2worldUpstream}/api/resolve`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      const payload = await response.json() as { resolution?: unknown; error?: unknown };
      if (!response.ok || !payload.resolution || typeof payload.resolution !== "object") throw new Error(String(payload.error || `原典检索返回 ${response.status}`));
      const resolution = payload.resolution as Record<string, unknown>;
      const canonicalText = typeof resolution.canonicalText === "string" ? normalizeCanonicalText(resolution.canonicalText) : "";
      if (canonicalText.length < 4) throw new Error("原典检索没有返回完整相关原文");
      return { ...resolution, canonicalText: canonicalText.slice(0, 12_000) };
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("原典检索没有完成");
}

async function runCompleteShadowWorkflow(input: CompleteShadowWorkflowInput, job: DeliveryJob<CompleteShadowWorkflowResult>): Promise<CompleteShadowWorkflowResult> {
  const namespace = completeShadowWorkflowNamespace;
  const query = input.text;
  const setProgress = (progress: Omit<CompleteShadowWorkflowProgress, "schemaVersion" | "updatedAt">) => updatePersistentDeliveryProgress(namespace, job, {
    schemaVersion: "1.0.0",
    ...progress,
    updatedAt: new Date().toISOString(),
  } satisfies CompleteShadowWorkflowProgress);

  await setProgress({ stage: "resolving-source", message: "正在从线索核定典故、出处与完整相关原文" });
  const seededSource = input.sourceResolution;
  const seededCanonicalText = typeof seededSource?.canonicalText === "string" ? normalizeCanonicalText(seededSource.canonicalText).slice(0, 12_000) : "";
  const sourceResolution = seededSource && seededCanonicalText.length >= 4
    ? { ...seededSource, canonicalText: seededCanonicalText }
    : await resolveCompleteShadowWorkflowSource(query);
  const title = String(sourceResolution.title || query).trim().slice(0, 120);
  const source = String(sourceResolution.work || sourceResolution.source || "").trim().slice(0, 160);
  const canonicalText = normalizeCanonicalText(String(sourceResolution.canonicalText || "")).slice(0, 12_000);

  await setProgress({ stage: "checking-library", message: "正在用上海图书馆古籍开放数据核对作品与版本", sourceTitle: title });
  const seededReference = input.officialReference;
  const officialReference = seededReference
    ? seededReference
    : input.sourceOnly ? { connected: false, records: [] }
    : await queryShlReference({ query, title, source, people: [] }) as Record<string, unknown>;
  const evidence = workflowOfficialEvidence(officialReference);
  const canonicalInput = `原典：${title}\n出处：${source}\n完整相关原文：${canonicalText}${evidence ? `\n\n上海图书馆开放数据核验：\n${evidence}` : ""}`;

  await setProgress({ stage: "organizing-story", message: "正在整理前情、正戏与尾声的完整故事包", sourceTitle: title });
  const sourceStory = input.sourceOnly ? shadowStoryFromSource(query, sourceResolution, evidence) : undefined;
  const organizedOutput: Record<string, unknown> = input.story || sourceStory || (await organizeStory(canonicalInput)).output;
  const story = {
      schemaVersion: "1.0.0",
      ...organizedOutput,
      query,
      title,
      source,
      sourceExcerpt: canonicalText,
      sourceResolution,
      officialReference,
      generatedBy: organizedOutput.generatedBy === "curated" ? "curated" : "AI",
    } as Record<string, unknown>;
  const shadowStory = sourceStory || readShadowStory({ ...story, officialEvidence: evidence });

  await setProgress({ stage: "generating-shadow", message: "正在准备故事与图片，再由 AI 直接生成演出", sourceTitle: title });
  let latestShadowProgress: ShadowAssetProgress | undefined;
  const shadow = await generateShadowPlay(shadowStory, (shadowProgress) => {
    latestShadowProgress = shadowProgress;
    void setProgress({ stage: "generating-shadow", message: shadowProgress.message, sourceTitle: title, shadow: shadowProgress });
  });
  await setProgress({
    stage: "complete",
    message: "完整皮影工作流已生成并装配",
    sourceTitle: title,
    shadow: latestShadowProgress
      ? {
          ...latestShadowProgress,
          stage: "complete",
          message: "完整皮影工作流已生成并装配",
          experienceUrl: shadow.experienceUrl,
          updatedAt: new Date().toISOString(),
        }
      : {
          schemaVersion: "1.0.0",
          stage: "complete",
          message: "完整皮影工作流已生成并装配",
          roles: { completed: shadow.roles.length, total: shadow.roles.length },
          backgrounds: { completed: shadow.scenes.length, total: shadow.scenes.length },
          props: { completed: 0, total: 0 },
          motion: { completed: shadow.scenes.length, total: shadow.scenes.length },
          arrivals: [],
          updatedAt: new Date().toISOString(),
          experienceUrl: shadow.experienceUrl,
        },
  });
  return { schemaVersion: "1.0.0", query, sourceResolution, officialReference, story, shadow };
}

function shadowAction(value: string): ShadowAction {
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

function existingShadowExperience(story: ShadowStoryInput): { slug: string; url: string } | undefined {
  const value = `${story.query} ${story.title} ${story.source}`;
  const slug = /鸿门|项羽|刘邦/.test(value) ? "hongmen"
    : /守株待兔|韩非子.*五蠹/.test(value) ? "shouzhudaitu"
      : /武松|景阳冈|水浒传.*二十三/.test(value) ? "wusong"
        : /枇杷|项脊轩志/.test(value) ? "pipa"
          : /山巨源|绝交书|嵇康|山涛/.test(value) ? "juejiaoshu"
            : "";
  return slug ? { slug, url: publicPath(`/shadow-experiences/${slug}/`) } : undefined;
}

function existingShadowPackage(story: ShadowStoryInput, url: string): ShadowPackage {
  return {
    schemaVersion: "1.0.0",
    query: story.query,
    title: story.title,
    era: story.era,
    source: story.source,
    roles: [],
    scenes: [],
    generatedBy: "AI-assets+code-motion",
    cached: true,
    experienceUrl: url,
  };
}

function shadowIdDistance(left: string, right: string): number {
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

function canonicalShadowId(value: string, candidates: string[]): string {
  if (candidates.includes(value)) return value;
  const normalized = value.toLowerCase().replace(/[_\s]+/g, "-");
  const exact = candidates.find((candidate) => candidate.toLowerCase().replace(/[_\s]+/g, "-") === normalized);
  if (exact) return exact;
  const ranked = candidates.map((candidate) => ({ candidate, distance: shadowIdDistance(value, candidate) })).sort((a, b) => a.distance - b.distance);
  return ranked[0] && ranked[0].distance <= Math.max(2, Math.floor(normalized.length * 0.2)) ? ranked[0].candidate : value;
}

function canonicalShadowSpeaker(value: string, roles: ShadowBlueprintRole[]): string {
  if (/^(narrator|旁白|叙述|说书人)$/.test(value.trim())) return "narrator";
  const byName = roles.find((role) => role.name === value.trim());
  return byName?.id || canonicalShadowId(value, roles.map((role) => role.id));
}

function conciseShadowPlain(value: string, limit = 34): string {
  if (value.trim().length <= limit) return value.trim();
  const clauses = value.split(/(?<=[，。！？；])/).map((part) => part.trim()).filter(Boolean);
  let result = "";
  for (const clause of clauses) {
    if (result && result.length + clause.length > limit) break;
    result += clause;
    if (result.length >= Math.min(18, limit)) break;
  }
  const selected = result || value;
  return selected.length <= limit ? selected : `${selected.slice(0, limit - 1)}…`;
}

function completeShadowPlain(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return /[，、：；,;:]$/u.test(trimmed)
    ? `${trimmed.replace(/[，、：；,;:]+$/u, "")}。`
    : trimmed;
}

function shadowTechnique(text: string, phraseIndex: number, phraseCount: number): ShadowPuppetryTechnique {
  if (phraseIndex === phraseCount - 1) return "freeze";
  if (/三举|玉玦|示意.*三|举.*三/.test(text)) return "three-raises";
  if (/碎斗|摔碎|撞破|诛杀/.test(text)) return "strike";
  if (/舞剑|拔剑|挥剑|剑舞/.test(text)) return "sword-dance";
  if (/闯|撞|奔|冲|扑|追|夜驰|疾驰/.test(text)) return "rush";
  if (/饮|敬酒|酒|卮/.test(text)) return "drink";
  if (/拜|跪|谢罪|请罪|作揖/.test(text)) return "bow";
  if (/逃|脱身|离|退|归|辞|走/.test(text)) return "exit";
  if (/击|打|斩|刺|劈|碎|诛|杀|震怒/.test(text)) return "strike";
  if (/惊|怒|惧|挡|护|沉默|不应/.test(text)) return "recoil";
  if (phraseIndex === 0) return "enter";
  return "gesture";
}

function shadowPercussion(text: string, technique: ShadowPuppetryTechnique, index: number): ShadowPercussionCue {
  if (technique === "freeze") return "silence";
  if (technique === "sword-dance" || technique === "rush" || technique === "strike") return index % 2 ? "gong" : "drum";
  if (technique === "three-raises") return index % 2 ? "gong" : "clapper";
  if (technique === "drink" || technique === "bow") return index % 2 ? "strings" : "clapper";
  if (/怒|惊|危|杀|军/.test(text)) return index % 2 ? "small-gong" : "drum";
  return index % 2 ? "strings" : "clapper";
}

function shadowActionId(text: string, phraseIndex: number, phraseCount: number, castCount: number, allowFallback = true): string {
  if (phraseIndex === phraseCount - 1) return castCount > 1 ? "freeze-opposed" : "freeze-front";
  const rules: Array<[RegExp, string]> = [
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
    [/龙.*腾|腾空|升天/, "dragon-fly"],
  ];
  for (const [pattern, actionId] of rules) if (pattern.test(text)) return actionId;
  if (!allowFallback) return "";
  const fallback = ["enter-calm", "look-scan", "approach", "open-arms", "point-person", "refuse", "resolve-rise", "retreat"];
  return fallback[Math.min(fallback.length - 1, phraseIndex)];
}

function shadowActionVariant(actionId: string, used: Set<string>): string {
  const families: Record<string, string[]> = {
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
    "exit-fast": ["look-back", "retreat", "exit-fast", "group-recoil", "freeze-opposed"],
  };
  return (families[actionId] || []).find((candidate) => !used.has(candidate)) || actionId;
}

function shadowReactionAction(text: string): string {
  if (/击|打|斩|刺|撞|扑|摔|杀|冲/.test(text)) return "stagger-hit";
  if (/怒|骂|责|令|拒/.test(text)) return "fear-recoil";
  if (/惊|突然|真龙|虎|密报|告急/.test(text)) return "surprise-start";
  if (/拜|求|谢|呈|献/.test(text)) return "look-down";
  if (/密谋|耳语|低声/.test(text)) return "listen";
  if (/焦躁|不耐|急切|踱步/.test(text)) return "impatient-pace";
  return "doubt-tilt";
}

function shadowPhraseActors(scene: ShadowBlueprintScene, roles: ShadowBlueprintRole[], speaker: string, text: string, phraseIndex: number, actionId: string, lastActorRoleId: string, sceneLeadRoleId: string): { actorRoleId: string; responderRoleId: string } {
  const castIds = scene.cast.map((entry) => entry.roleId).filter((roleId) => roles.some((role) => role.id === roleId));
  const mentions = roles.filter((role) => castIds.includes(role.id) && text.includes(role.name)).map((role) => ({ roleId: role.id, at: text.indexOf(role.name) })).sort((left, right) => left.at - right.at);
  const anchorRules: Array<[RegExp, RegExp]> = [
    [/sword|blade|draw/, /拔剑|舞剑|挥剑|刺|斩|剑/], [/shield|rush/, /提盾|举盾|撞|冲|闯/], [/raise|point|command/, /举|指|令|示意/],
    [/drink|toast|pour/, /饮|喝|敬|斟|杯|酒/], [/bow|salute|kowtow/, /拜|揖|叩|礼/], [/strike|punch|kick|grapple|seize|throw/, /击|打|拳|踢|擒|摔|抓/],
    [/enter|walk|approach|retreat|exit|chase/, /入|来|走|进|退|逃|追/], [/animal/, /扑|奔|跃|吼|窜|撞/],
  ];
  const anchorPattern = anchorRules.find(([idPattern]) => idPattern.test(actionId))?.[1];
  const anchorAt = anchorPattern ? text.search(anchorPattern) : -1;
  const beforeAnchor = anchorAt >= 0 ? mentions.filter((mention) => mention.at <= anchorAt).at(-1)?.roleId : "";
  const pronounLead = /^(他|她|它|其|又|再|随后|继而)/.test(text.trim()) ? lastActorRoleId : "";
  const actorRoleId = beforeAnchor || pronounLead || (anchorAt >= 0 ? (sceneLeadRoleId || lastActorRoleId) : mentions[0]?.roleId) || sceneLeadRoleId || lastActorRoleId || (castIds.includes(speaker) ? speaker : castIds[phraseIndex % Math.max(1, castIds.length)]) || "";
  const responderRoleId = mentions.find((mention) => mention.roleId !== actorRoleId)?.roleId || castIds.find((roleId) => roleId !== actorRoleId) || "";
  return { actorRoleId, responderRoleId };
}

function upgradeShadowPerformance(input: ShadowBlueprint): ShadowBlueprint {
  const roleIds = new Set(input.roles.map((role) => role.id));
  const scenes: ShadowBlueprintScene[] = input.scenes.map((scene) => {
    const speaker = canonicalShadowSpeaker(scene.speaker, input.roles);
    const existing = scene.performance as Partial<ShadowPerformanceScore> | undefined;
    const modelPhrases = Array.isArray(existing?.phrases) ? existing.phrases : [];
    const isModelDirected = modelPhrases.length >= (scene.cast.length ? 1 : 0)
      && modelPhrases.every((phrase) => Boolean(phrase.actorRoleId && phrase.actionId));
    if (isModelDirected) {
      return {
        ...scene,
        speaker,
        plain: completeShadowPlain(scene.plain),
        duration: validSceneDuration(scene.duration),
        performance: {
          school: "华县皮影·碗碗腔表演语汇参考",
          vocal: roleIds.has(speaker) ? "角色白" : "念白",
          intent: String(existing?.intent || scene.plain),
          decisiveAction: String(existing?.decisiveAction || modelPhrases.find((phrase) => phrase.purpose === "decisive")?.action || scene.plain),
          stagePicture: String(existing?.stagePicture || modelPhrases.at(-1)?.action || "关键句短动后收住"),
          phrases: modelPhrases.map((phrase) => ({
            ...phrase,
            actorRoleId: canonicalShadowId(phrase.actorRoleId, [...roleIds]),
            responderRoleId: phrase.responderRoleId ? canonicalShadowId(phrase.responderRoleId, [...roleIds]) : "",
            propId: phrase.propId || "",
          })),
        },
      };
    }
    const sceneText = `${scene.title} ${scene.plain} ${scene.beats.map((beat) => `${beat.name} ${beat.action}`).join(" ")}`;
    const major = /三举|舞剑|撞|闯|击|打|斩|刺|碎|杀|逃|追|虎|龙/.test(sceneText);
    const duration = Math.min(6500, Math.max(3600, 3700 + Math.min(4, scene.cast.length) * 180 + (major ? 950 : 280)));
    const sceneLeadRoleId = input.roles.filter((role) => scene.title.includes(role.name)).sort((left, right) => scene.title.indexOf(left.name) - scene.title.indexOf(right.name))[0]?.id || "";
    let lastActorRoleId = sceneLeadRoleId || (roleIds.has(speaker) ? speaker : "");
    const usedActions = new Set<string>();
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
        at: index === scene.beats.length - 1 ? 0.9 : Math.round((index / Math.max(1, scene.beats.length - 1)) * 840) / 1000,
        purpose: index === scene.beats.length - 1 ? "freeze" : index === 0 ? "prepare" : index === 1 ? "decisive" : "reaction",
        name: beat.name,
        action: beat.action,
        cue: shadowPercussion(sceneText, technique, index),
        technique,
        actionId,
        actorRoleId: actors.actorRoleId,
        reactionActionId: index === scene.beats.length - 1 ? "" : shadowReactionAction(localText),
        responderRoleId: index === scene.beats.length - 1 ? "" : actors.responderRoleId,
        propId: "",
      } satisfies ShadowPerformancePhrase;
    });
    return {
      ...scene,
      duration,
      speaker,
      plain: completeShadowPlain(scene.plain),
      performance: {
        school: "华县皮影·碗碗腔表演语汇参考",
        vocal: roleIds.has(speaker) ? "角色白" : "念白",
        intent: scene.plain,
        decisiveAction: phrases.find((phrase) => phrase.purpose === "decisive")?.action || scene.plain,
        stagePicture: phrases.at(-1)?.action || "收住亮相",
        phrases,
      },
    };
  });
  return {
    ...input,
    heritage: {
      school: "华县皮影·碗碗腔表演语汇参考",
      basis: ["透光影窗", "三签操纵与多关节影人", "念白和器乐同场", "台口出入", "锣鼓点催动动作", "亮相定格"],
      boundary: "数字排演参考非遗表演语汇，不冒充传承人现场演出或真实碗碗腔录音。",
    },
    scenes,
  };
}

interface ShadowActionCatalogItem {
  id: string;
  name: string;
  category: string;
  pattern: string;
  rigs: string[];
  keywords: string[];
}

function inspectShadowActionDirection(
  scene: ShadowDirectorScene,
  roles: ShadowBlueprintRole[],
  props: ShadowBlueprint["props"],
  motion: ShadowSceneMotion,
  actions: ShadowActionCatalogItem[],
): { passed: boolean; issues: string[] } {
  const issues: string[] = [];
  const castIds = new Set(scene.cast.map((entry) => entry.roleId));
  const scenePropIds = new Set(scene.props);
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const propById = new Map(props.map((prop) => [prop.id, prop]));
  const actionById = new Map(actions.map((action) => [action.id, action]));
  const phrases = motion.performance?.phrases || [];
  const decisive = phrases.filter((phrase) => phrase.purpose === "decisive");
  const genericDecisive = new Set(["idle-breath", "idle-sway", "look-scan", "approach", "open-arms", "doubt-tilt", "group-recoil", "freeze-front", "freeze-opposed"]);
  const propActions = /^(drink-cup|pour-wine|toast|raise-object|raise-object-three|hide-object|open-scroll|read-scroll|write-brush|seal-document|carry-shoulder|push-object|pull-object|open-door|lift-curtain|farm-hoe|chop-wood|beat-drum|ring-gong|hold-shield|draw-sword|sword-raise|sword-slash|sword-thrust|sword-dance|blade-parry|spear-thrust|staff-sweep|present-object|receive-object)$/;
  if (phrases.length < 1) issues.push("本幕没有任何可执行动作");
  if (phrases[0] && phrases[0].at > 0.18) issues.push("起势过晚");
  const usedActionIds = new Set<string>();
  phrases.forEach((phrase, index) => {
    const action = actionById.get(phrase.actionId);
    const actor = roleById.get(phrase.actorRoleId);
    if (!action) issues.push(`第 ${index + 1} 节 actionId 不在动作库：${phrase.actionId}`);
    if (!actor || !castIds.has(phrase.actorRoleId)) issues.push(`第 ${index + 1} 节演员不在本幕：${phrase.actorRoleId}`);
    if (actor && !phrase.action.includes(actor.name)) issues.push(`第 ${index + 1} 节必须在动作描述中写明演员姓名 ${actor.name}`);
    if (usedActionIds.has(phrase.actionId) && phrase.purpose !== "freeze") issues.push(`同幕重复动作 ${phrase.actionId}`);
    usedActionIds.add(phrase.actionId);
    if (phrase.purpose === "decisive" && genericDecisive.has(phrase.actionId)) issues.push(`主动作不能使用万能填充动作 ${phrase.actionId}`);
    if (actor && action) {
      const rigFamily = ["rabbit", "tiger", "dragon", "animal"].includes(actor.rig) ? "animal" : "human";
      if (!action.rigs.includes(rigFamily)) issues.push(`${actor.name} 的骨骼不能执行 ${phrase.actionId}`);
    }
    if (phrase.propId) {
      const prop = propById.get(phrase.propId);
      if (!prop || !scenePropIds.has(phrase.propId)) issues.push(`动作引用了未在本幕上场的道具 ${phrase.propId}`);
      else {
        const isTransfer = /^(present-object|receive-object)$/.test(phrase.actionId) && prop.ownerRoleId === phrase.responderRoleId;
        if (prop.ownerRoleId !== "stage" && prop.ownerRoleId !== phrase.actorRoleId && !isTransfer) issues.push(`${phrase.actorRoleId} 不能使用属于 ${prop.ownerRoleId} 的道具 ${phrase.propId}`);
      }
    } else if (phrase.purpose === "decisive" && propActions.test(phrase.actionId)) {
      issues.push(`主动作 ${phrase.actionId} 必须明确 propId`);
    }
    if (phrase.reactionActionId) {
      const reaction = actionById.get(phrase.reactionActionId);
      const responder = roleById.get(phrase.responderRoleId);
      if (!reaction) issues.push(`反应动作不在动作库：${phrase.reactionActionId}`);
      if (!responder || !castIds.has(phrase.responderRoleId)) issues.push(`受影响者不在本幕：${phrase.responderRoleId}`);
      if (phrase.responderRoleId === phrase.actorRoleId) issues.push("主动作演员与受影响者不能是同一人");
      if (responder && reaction) {
        const responderRig = ["rabbit", "tiger", "dragon", "animal"].includes(responder.rig) ? "animal" : "human";
        if (!reaction.rigs.includes(responderRig)) issues.push(`${responder.name} 的骨骼不能执行反应 ${phrase.reactionActionId}`);
      }
    } else if (phrase.responderRoleId) {
      issues.push(`填写了受影响者 ${phrase.responderRoleId} 却没有反应动作`);
    }
  });
  if (decisive[0]) {
    const actor = roleById.get(decisive[0].actorRoleId);
    if (actor && !motion.performance.decisiveAction.includes(actor.name)) issues.push(`decisiveAction 必须明确写出主动作演员 ${actor.name}`);
  }
  return { passed: issues.length === 0, issues };
}

const propDrivenActionIds = new Set([
  "drink-cup", "pour-wine", "toast", "raise-object", "raise-object-three", "hide-object", "open-scroll", "read-scroll", "write-brush", "seal-document", "carry-shoulder", "push-object", "pull-object", "open-door", "lift-curtain", "farm-hoe", "chop-wood", "beat-drum", "ring-gong", "hold-shield", "draw-sword", "sword-raise", "sword-slash", "sword-thrust", "sword-dance", "blade-parry", "spear-thrust", "staff-sweep", "present-object", "receive-object",
]);

function normalizeCreativeMotionPlan(
  director: ShadowDirectorPlan,
  plan: ShadowCreativeMotionPlan,
): ShadowCreativeMotionPlan {
  return {
    scenes: plan.scenes.map((entry) => {
      const scene = director.scenes[entry.sceneIndex];
      if (!scene) return entry;
      const cues = entry.cues.map((cue) => {
        const repeat = Math.max(1, Math.min(4, Math.round(Number(cue.repeat) || 1)));
        const requestedDuration = Math.max(450, Math.min(2000, Number(cue.duration) || 900));
        const duration = Math.round(Math.min(requestedDuration, scene.duration * 0.9 / repeat));
        const latestTrigger = Math.max(0.02, 0.98 - (repeat * duration) / scene.duration);
        return {
          ...cue,
          trigger: Math.max(0.02, Math.min(latestTrigger, Number(cue.trigger) || 0.12)),
          repeat,
          duration,
          strength: Math.max(0.3, Math.min(1, Number(cue.strength) || 0.72)),
        };
      }).sort((left, right) => left.trigger - right.trigger);
      return { ...entry, cues };
    }),
  };
}

function inspectCreativeMotionPlan(
  director: ShadowDirectorPlan,
  plan: ShadowCreativeMotionPlan,
  actions: ShadowActionCatalogItem[],
): { passed: boolean; issues: string[] } {
  const issues: string[] = [];
  const actionById = new Map(actions.map((action) => [action.id, action]));
  const roleById = new Map(director.roles.map((role) => [role.id, role]));
  const propById = new Map(director.props.map((prop) => [prop.id, prop]));
  if (plan.scenes.length !== director.scenes.length) issues.push(`动作表应有 ${director.scenes.length} 幕，实际 ${plan.scenes.length} 幕`);
  const seen = new Set<number>();
  plan.scenes.forEach((entry) => {
    if (!Number.isInteger(entry.sceneIndex) || entry.sceneIndex < 0 || entry.sceneIndex >= director.scenes.length || seen.has(entry.sceneIndex)) {
      issues.push(`sceneIndex 非法或重复：${entry.sceneIndex}`);
      return;
    }
    seen.add(entry.sceneIndex);
    const scene = director.scenes[entry.sceneIndex];
    const castIds = new Set(scene.cast.map((cast) => cast.roleId));
    const scenePropIds = new Set(scene.props);
    if (entry.cues.length < 1) issues.push(`第 ${entry.sceneIndex + 1} 幕没有任何动作`);
    entry.cues.forEach((cue, cueIndex) => {
      const role = roleById.get(cue.actorRoleId);
      if (!role || !castIds.has(cue.actorRoleId)) issues.push(`第 ${entry.sceneIndex + 1} 幕动作 ${cueIndex + 1} 的演员不在场：${cue.actorRoleId}`);
      if (!cue.sourceAnchor.trim()) issues.push(`第 ${entry.sceneIndex + 1} 幕动作 ${cueIndex + 1} 没有对应原文或白话动作锚点`);
      if (!cue.visualTranslation.trim()) issues.push(`第 ${entry.sceneIndex + 1} 幕动作 ${cueIndex + 1} 没有创意舞台转译`);
      const action = actionById.get(cue.actionId);
      const rigFamily = role && animalRigKinds.has(role.rig) ? "animal" : "human";
      if (!action) issues.push(`动作不在完整代码动作库：${cue.actionId}`);
      else if (!action.rigs.includes(rigFamily)) issues.push(`动作 ${cue.actionId} 无法用于 ${role?.name || cue.actorRoleId}`);
      if (cue.propId) {
        const prop = propById.get(cue.propId);
        if (!prop || !scenePropIds.has(cue.propId)) issues.push(`第 ${entry.sceneIndex + 1} 幕引用了未上场道具 ${cue.propId}`);
        else if (prop.ownerRoleId !== "stage" && prop.ownerRoleId !== cue.actorRoleId) issues.push(`${cue.actorRoleId} 不能使用属于 ${prop.ownerRoleId} 的道具 ${cue.propId}`);
      }
      if (propDrivenActionIds.has(cue.actionId) && !cue.propId) issues.push(`第 ${entry.sceneIndex + 1} 幕 ${cue.actionId} 必须绑定真实道具`);
    });
  });
  return { passed: issues.length === 0, issues };
}

function limitedStageEffect(scene: ShadowDirectorScene): ShadowBlueprintScene["stageEffects"] {
  const kindByEffect: Record<ShadowDirectorScene["effect"], Exclude<ShadowEffectKind, "impact">> = {
    fire: "embers", wind: "leaves", dust: "dust", rain: "rain", impact: "shadow", still: "glow",
  };
  return [{ kind: kindByEffect[scene.effect], start: 0.12, end: 0.88, intensity: scene.effect === "impact" ? 0.42 : 0.28, x: 52, y: 54 }];
}

function creativeMotionForScene(
  scene: ShadowDirectorScene,
  entry: ShadowCreativeMotionPlan["scenes"][number],
  roles: ShadowBlueprintRole[],
  actions: ShadowActionCatalogItem[],
): ShadowSceneMotion {
  const actionById = new Map(actions.map((action) => [action.id, action]));
  const phrases: ShadowPerformancePhrase[] = entry.cues.map((cue, index) => ({
    at: cue.trigger,
    purpose: index === 0 ? "decisive" : "reaction",
    name: actionById.get(cue.actionId)?.name || cue.actionId,
    action: `${cue.action}；${cue.visualTranslation}`,
    cue: cue.cue,
    technique: /enter/.test(cue.actionId) ? "enter" : /exit|vanish/.test(cue.actionId) ? "exit" : /drink|toast|pour/.test(cue.actionId) ? "drink" : /bow|salute|kowtow/.test(cue.actionId) ? "bow" : /fall|stagger|recoil|cower/.test(cue.actionId) ? "recoil" : /sword|blade|strike|thrust|punch|kick|grapple|throw|pounce/.test(cue.actionId) ? "strike" : "gesture",
    actionId: cue.actionId,
    actorRoleId: cue.actorRoleId,
    reactionActionId: "",
    responderRoleId: "",
    propId: cue.propId,
    repeat: Math.round(cue.repeat),
    duration: Math.round(cue.duration),
    strength: cue.strength,
  }));
  return {
    duration: scene.duration,
    performance: {
      school: "华县皮影·碗碗腔表演语汇参考",
      vocal: roles.some((role) => role.id === scene.speaker) ? "角色白" : "念白",
      intent: scene.plain,
      decisiveAction: phrases[0]?.action || scene.plain,
      stagePicture: entry.cues.map((cue) => cue.visualTranslation).join("；"),
      phrases,
    },
    camera: { from: "scale(1)", to: "scale(1)", easing: "linear" },
    stageEffects: limitedStageEffect(scene),
    tracks: [],
    propTracks: [],
  };
}

function normalizeDirectSceneMotion(scene: ShadowDirectorScene, motion: ShadowSceneMotion, roles: ShadowBlueprintRole[] = []): ShadowSceneMotion {
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const normalizeJointForRole = (roleId: string, joint: ShadowJoint): ShadowJoint => {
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
  const normalizeJointTransform = (joint: ShadowJoint, value: string): string => {
    const transform = String(value || "rotate(0deg)");
    if (joint === "root") return transform
      .replace(/translateX\(\s*(-?[\d.]+)(%|px)\s*\)/g, (_, number: string, unit: string) => `translateX(${Math.max(unit === "%" ? -36 : -260, Math.min(unit === "%" ? 36 : 260, Number(number)))}${unit})`)
      .replace(/translateY\(\s*(-?[\d.]+)(%|px)\s*\)/g, (_, number: string, unit: string) => `translateY(${Math.max(unit === "%" ? -80 : -90, Math.min(unit === "%" ? 80 : 90, Number(number)))}${unit})`)
      .replace(/rotate\(\s*(-?[\d.]+)deg\s*\)/g, (_, number: string) => `rotate(${Math.max(-28, Math.min(28, Number(number)))}deg)`)
      .replace(/scale\(\s*(-?[\d.]+)\s*\)/g, (_, number: string) => `scale(${Math.max(0.82, Math.min(1.18, Number(number)))})`);
    const explicitRotation = [...transform.matchAll(/rotate(?:Z)?\(\s*(-?[\d.]+)deg\s*\)/g)].at(-1);
    const translations = [...transform.matchAll(/translate[XY]\(\s*(-?[\d.]+)px\s*\)/g)].map((match) => Number(match[1]));
    const inferredRotation = translations.reduce((sum, distance) => sum + distance, 0) / 4;
    const rotation = Math.max(-88, Math.min(88, explicitRotation ? Number(explicitRotation[1]) : inferredRotation));
    return `rotate(${Number.isFinite(rotation) ? Number(rotation.toFixed(2)) : 0}deg)`;
  };
  const normalizeFrames = (frames: Array<{ offset: number; transform: string; opacity?: number }>, joint: ShadowJoint | "prop") => {
    const byOffset = new Map<number, { offset: number; transform: string; opacity: number }>();
    frames.forEach((frame) => {
      const offset = Math.max(0, Math.min(1, Number(frame.offset) || 0));
      const transform = joint === "prop" ? String(frame.transform || "rotate(0deg)") : normalizeJointTransform(joint, frame.transform);
      byOffset.set(offset, { offset, transform, opacity: Math.max(0, Math.min(1, Number(frame.opacity ?? 1))) });
    });
    const normalized = [...byOffset.values()].sort((left, right) => left.offset - right.offset);
    if (normalized.length && normalized[0].offset > 0) normalized.unshift({ ...normalized[0], offset: 0 });
    if (normalized.length && normalized.at(-1)!.offset < 1) normalized.push({ ...normalized.at(-1)!, offset: 1 });
    return normalized;
  };
  const phrases = (motion.performance?.phrases || []).map((phrase, index) => ({
    ...phrase,
    at: Math.max(0, Math.min(0.9, Number(phrase.at) || (index ? 0.52 : 0.08))),
    actionId: "direct-joint-track",
    reactionActionId: "",
    repeat: 1,
    duration: validSceneDuration(motion.duration, validSceneDuration(scene.duration)),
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
    propTracks: (motion.propTracks || []).map((track) => ({ ...track, frames: normalizeFrames(track.frames, "prop") })),
  };
}

function requiredSceneMotionProps(scene: ShadowDirectorScene, props: ShadowBlueprint["props"]): ShadowBlueprint["props"] {
  const scenePropIds = new Set(scene.props);
  const sceneText = `${scene.title} ${scene.plain} ${scene.source} ${scene.beats.map((beat) => beat.action).join(" ")}`;
  return props
    .filter((prop) => scenePropIds.has(prop.id) && (sceneText.includes(prop.name) || sceneText.includes(prop.id)))
    .map((prop) => {
      const positions = [sceneText.indexOf(prop.name), sceneText.indexOf(prop.id)].filter((position) => position >= 0);
      return { prop, position: Math.min(...positions) };
    })
    .sort((left, right) => left.position - right.position)
    .map(({ prop }) => prop);
}

function inspectDirectSceneMotion(
  scene: ShadowDirectorScene,
  roles: ShadowBlueprintRole[],
  props: ShadowBlueprint["props"],
  motion: ShadowSceneMotion,
): { passed: boolean; issues: string[] } {
  const issues: string[] = [];
  const castIds = new Set(scene.cast.map((entry) => entry.roleId));
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const propById = new Map(props.map((prop) => [prop.id, prop]));
  const scenePropIds = new Set(scene.props);
  const trackKeys = new Set<string>();
  const actorTrackIds = new Set<string>();
  if (!Number.isFinite(motion.duration) || motion.duration <= 0) issues.push("本幕缺少有效播放时长");
  if (scene.cast.length > 0 && !motion.performance?.phrases?.length) issues.push("本幕人物缺少动作安排");
  motion.tracks.forEach((track) => {
    const key = `${track.roleId}:${track.joint}`;
    if (trackKeys.has(key)) issues.push(`重复轨迹 ${key}`);
    trackKeys.add(key);
    actorTrackIds.add(track.roleId);
    if (!castIds.has(track.roleId) || !roleById.has(track.roleId)) issues.push(`轨迹演员不在本幕：${track.roleId}`);
    const role = roleById.get(track.roleId);
    if (role) {
      const animal = animalRigKinds.has(role.rig);
      if (animal && ["lu", "lf", "ru", "rf", "ll", "rl"].includes(track.joint)) issues.push(`${role.name} 是兽形骨架，不能使用人形关节 ${track.joint}`);
      if (!animal && ["front", "rear", "tail"].includes(track.joint)) issues.push(`${role.name} 是人形骨架，不能使用兽形关节 ${track.joint}`);
      if (!animal) {
        const topology = bodyTopology(role);
        if (topology.missingLeftArm && ["lu", "lf"].includes(track.joint)) issues.push(`${role.name} 没有左臂，不能执行 ${track.joint}`);
        if (topology.missingRightArm && ["ru", "rf"].includes(track.joint)) issues.push(`${role.name} 没有右臂，不能执行 ${track.joint}`);
        if (topology.missingLeftLeg && track.joint === "ll") issues.push(`${role.name} 没有左腿，不能执行 ll`);
        if (topology.missingRightLeg && track.joint === "rl") issues.push(`${role.name} 没有右腿，不能执行 rl`);
      }
    }
    if (track.frames.length < 2) issues.push(`${key} 缺少起止关键帧`);
    if (track.frames[0]?.offset !== 0 || track.frames.at(-1)?.offset !== 1) issues.push(`${key} 必须从 0 写到 1`);
    if (track.frames.some((frame, index) => index > 0 && frame.offset <= track.frames[index - 1].offset)) issues.push(`${key} 的时间点没有严格递增`);
    track.frames.forEach((frame) => {
      if (track.joint !== "root" && !/^\s*rotate\(\s*-?[\d.]+deg\s*\)\s*$/.test(frame.transform)) issues.push(`${key} 的肢体轨迹只能旋转，不能独立飞出身体`);
      const rotations = [...frame.transform.matchAll(/rotate\(\s*(-?[\d.]+)deg\s*\)/g)].map((match) => Math.abs(Number(match[1])));
      if (rotations.some((rotation) => rotation > (track.joint === "root" ? 28 : 88))) issues.push(`${key} 的旋转超过皮影可读范围`);
      const translations = [...frame.transform.matchAll(/translate[XY]\(\s*(-?[\d.]+)px\s*\)/g)].map((match) => Math.abs(Number(match[1])));
      if (track.joint === "root" && translations.some((translation) => translation > 260)) issues.push(`${key} 的整体位移过大，容易形成瞬移`);
    });
  });
  motion.performance?.phrases?.forEach((phrase) => {
    if (!castIds.has(phrase.actorRoleId)) issues.push(`动作演员不在本幕：${phrase.actorRoleId}`);
    if (!actorTrackIds.has(phrase.actorRoleId)) issues.push(`${phrase.actorRoleId} 有动作描述却没有对应关节轨迹`);
    if (phrase.propId) {
      const prop = propById.get(phrase.propId);
      if (!prop || !scenePropIds.has(phrase.propId)) issues.push(`动作引用了未上场道具 ${phrase.propId}`);
      else if (prop.ownerRoleId !== "stage" && prop.ownerRoleId !== phrase.actorRoleId) issues.push(`${phrase.actorRoleId} 不能操纵属于 ${prop.ownerRoleId} 的道具 ${phrase.propId}`);
      else if (prop.attachTo !== "stage" && !trackKeys.has(`${phrase.actorRoleId}:${prop.attachTo}`)) issues.push(`道具 ${phrase.propId} 绑定在 ${prop.attachTo}，但该关节没有同步轨迹`);
    }
  });
  motion.propTracks.forEach((track) => {
    const prop = propById.get(track.propId);
    if (!scenePropIds.has(track.propId) || !prop) issues.push(`道具轨迹引用了未上场道具 ${track.propId}`);
    else if (track.detachAt != null && (!Number.isFinite(track.detachAt) || track.detachAt < 0 || track.detachAt > 1)) issues.push(`道具 ${track.propId} 的离手时刻非法`);
    if (track.frames.length < 2 || track.frames[0]?.offset !== 0 || track.frames.at(-1)?.offset !== 1) issues.push(`道具 ${track.propId} 必须写完整动作阶段`);
  });
  requiredSceneMotionProps(scene, props).forEach((prop) => {
    if (!motion.performance.phrases.some((phrase) => phrase.propId === prop.id)) issues.push(`剧情明确使用道具 ${prop.name}，主动作却没有绑定 ${prop.id}`);
    if (propReleaseNeeded(prop, motion.performance.phrases) && !motion.propTracks.some((track) => track.propId === prop.id && Number.isFinite(track.detachAt))) issues.push(`道具 ${prop.name} 明确离手，但缺少离手时刻与独立轨迹`);
  });
  return { passed: issues.length === 0, issues };
}

function inspectDirectorBeatTiming(candidate: { scenes: Array<{ title: string; beats: Array<{ at: number }> }> }): string[] {
  const issues: string[] = [];
  candidate.scenes.forEach((scene, sceneIndex) => {
    if (!Array.isArray(scene.beats) || scene.beats.length === 0) {
      issues.push(`第${sceneIndex + 1}幕“${scene.title}”没有可播放的节拍`);
      return;
    }
    if (scene.beats.some((beat) => !Number.isFinite(beat.at) || beat.at < 0 || beat.at > 1)) issues.push(`第${sceneIndex + 1}幕“${scene.title}”存在 0—1 之外的节拍时间`);
    if (scene.beats.some((beat, index) => index > 0 && beat.at <= scene.beats[index - 1].at)) issues.push(`第${sceneIndex + 1}幕“${scene.title}”节拍时间没有严格递增`);
  });
  return issues;
}

function assertShadowBlueprintIntegrity(blueprint: ShadowBlueprint): void {
  assertVisibleShadowCast(blueprint);
  const roleIds = new Set(blueprint.roles.map((role) => role.id));
  const settingIds = new Set(blueprint.settings.map((setting) => setting.id));
  const propIds = new Set(blueprint.props.map((prop) => prop.id));
  if (roleIds.size !== blueprint.roles.length || settingIds.size !== blueprint.settings.length || propIds.size !== blueprint.props.length) throw new Error("皮影蓝图存在重复人物、场景或道具");
  if (blueprint.props.some((prop) => prop.ownerRoleId !== "stage" && !roleIds.has(prop.ownerRoleId))) throw new Error("皮影道具没有绑定真实人物或舞台");
  if (blueprint.scenes.some((scene) => !settingIds.has(scene.settingId) || scene.cast.some((entry) => !roleIds.has(entry.roleId)) || scene.tracks.some((track) => !roleIds.has(track.roleId)) || scene.props.some((id) => !propIds.has(id)) || scene.propTracks.some((track) => !propIds.has(track.propId)))) throw new Error("皮影蓝图人物、场景或道具引用不完整");
  const beatIssues = inspectDirectorBeatTiming(blueprint);
  if (beatIssues.length) throw new Error(`皮影分镜节拍时间非法：${beatIssues.join("；")}`);
  if (blueprint.scenes.some((scene) => scene.stageEffects.length > 0 && scene.stageEffects.every((effect) => effect.end <= effect.start))) throw new Error("皮影舞台特效没有有效时间段");
  if (blueprint.scenes.some((scene) => (scene.cast.length > 0 && (scene.performance.phrases.length < 1 || scene.tracks.length < 1)) || scene.performance.phrases.some((phrase) => phrase.actionId !== "direct-joint-track"))) throw new Error("皮影表演谱没有满足逐幕直接关节轨迹门禁");
}

function normalizeDirectorBeatTiming(candidate: ShadowDirectorPlan): { director: ShadowDirectorPlan; corrections: string[] } {
  const corrections: string[] = [];
  const scenes = candidate.scenes.map((scene, sceneIndex) => {
    if (!Array.isArray(scene.beats) || scene.beats.length === 0) return scene;
    const invalid = scene.beats.some((beat, index) => !Number.isFinite(beat.at) || beat.at < 0 || beat.at > 1 || (index > 0 && beat.at <= scene.beats[index - 1].at));
    if (!invalid) return scene;
    const denominator = Math.max(1, scene.beats.length - 1);
    const beats = scene.beats.map((beat, index) => ({
      ...beat,
      at: Number((0.08 + (0.82 * index) / denominator).toFixed(3)),
    }));
    corrections.push(`第${sceneIndex + 1}幕“${scene.title}”已将节拍自动排为 ${beats.map((beat) => beat.at).join("、")}`);
    return { ...scene, beats };
  });
  return { director: { ...candidate, scenes }, corrections };
}

async function compileShadowBlueprint(story: ShadowStoryInput, directorPath?: string, reportPhase?: (message: string, stage?: ShadowAssetProgress["stage"], preview?: ShadowAssetProgress["storyPreview"]) => Promise<void>, directPerformance = false): Promise<ShadowBlueprint> {
  if (!story.canonicalText.trim() || story.canonicalText.trim().length < 4) throw new Error("三合一故事包必须先提供可核对的完整相关原文，才能进入皮影导演阶段");
  const sourcePacket = {
    work: { query: story.query, title: story.title, era: story.era, source: story.source },
    canonicalText: story.canonicalText,
    selectedFocusExcerpt: story.sourceExcerpt,
    officialEvidence: story.officialEvidence,
    narrativeSpine: {
      prologue: story.prologue,
      mainFocus: { title: story.sceneTitle, moment: story.sceneMoment, rationale: story.sceneRationale },
      epilogue: story.epilogue,
    },
    interpretationAid: {
      emotionalCore: story.emotionalCore,
      premise: story.premise,
      roles: story.roles,
    },
  };
  if (directorPath) await writeFile(`${directorPath}.source.json`, JSON.stringify(sourcePacket, null, 2), "utf8");
  const apiKey = await dianjingApiKey();
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = SHADOW_DIRECTOR_MODEL;
  const actionModel = SHADOW_DETAIL_MODEL;
  const requestJson = async <T>(system: string, user: string, schema: object, name: string, timeoutMs = 180_000, reasoningEffort: "low" | "medium" | "high" = "low", selectedModel = model, maxCompletionTokens = 12_000, transportAttempts = 2): Promise<T> => {
    // Story creation is essential: allow one transport recovery and preserve its
    // complete result. Motion keeps its existing bounded continuity fallback.
    const essentialStory = name === "shadowplay_complete_story_plan_v1";
    timeoutMs = Math.min(timeoutMs, essentialStory ? 240_000 : 90_000);
    transportAttempts = essentialStory ? 2 : 1;
    const basicDraft = (): T => {
      const motionIndex = Number(name.match(/joint_motion_(?:repair_)?(\d+)/)?.[1]) - 1;
      if (motionIndex >= 0 && director?.scenes[motionIndex]) return continuityMotion(director.scenes[motionIndex]) as T;
      throw lastError instanceof Error ? lastError : new Error("皮影故事编排未完成，请稍后续接");
    };
    let lastError: unknown;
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
            response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
          }),
          signal: controller.signal,
        });
        const responseText = await response.text();
        if (!response.ok) {
          const error = new Error(`皮影编剧返回 ${response.status}`);
          if (transportAttempt + 1 < transportAttempts && response.status >= 500) { lastError = error; continue; }
          throw error;
        }
        const payload = JSON.parse(responseText) as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
        if (payload.error) throw new Error(payload.error.message || "皮影编剧失败");
        const content = payload.choices?.[0]?.message?.content;
        if (!content) throw new Error("皮影编剧没有返回结构化结果");
        return JSON.parse(content) as T;
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
        const transient = /皮影编剧返回 (?:408|409|425|429|500|502|503|504)|AbortError|aborted|timeout|超时|fetch failed|ECONNRESET|UND_ERR|socket|network/i.test(message);
        if (transportAttempt + 1 < transportAttempts && (transient || /stream.*(?:disconnect|closed|incomplete)|未完成/i.test(message))) continue;
        if (transient) break;
        break;
      } finally {
        clearTimeout(timeout);
      }
    }
    const lastMessage = lastError instanceof Error ? `${lastError.name} ${lastError.message}` : String(lastError);
    console.warn("[shadow-request-failed]", name, selectedModel, lastMessage.replace(/sk-[A-Za-z0-9_-]+/g, "[REDACTED]"));
    if (essentialStory) throw new Error(`皮影编剧暂未完成，已保留原典，可续接：${lastError instanceof Error ? lastError.message : "连接未完成"}`);
    await reportPhase?.("当前动作连接未完成，正沿用已完成故事安排基础演法");
    return basicDraft();
  };

  const compactDirectorSource = {
    title: story.title,
    source: story.source,
    canonicalText: sourcePacket.canonicalText,
    storyContext: { prologue: story.prologue, epilogue: story.epilogue, emotionalCore: story.emotionalCore, premise: story.premise },
    establishedRoles: story.roles.map(({ name, identity }) => ({ name, identity })),
  };
  const planPath = directorPath ? `${directorPath}.${STORY_PLAN_VERSION}.json` : undefined;
  await reportPhase?.("正在一次编排完整故事、人物、布景和各幕在场名单");
  let director: ShadowDirectorPlan & { storyTreatment?: string } = await loadStoryDirector(
    story.canonicalText, story.source,
    {
      read: async () => { if (!planPath) throw new Error("no story plan cache"); return JSON.parse(await readFile(planPath, "utf8")) as StoryPlan; },
      write: async (plan) => { if (planPath) await writeFile(planPath, JSON.stringify(plan), "utf8"); },
    },
    () => requestJson<StoryPlan>(STORY_PLAN_PROMPT, JSON.stringify(compactDirectorSource), storyPlanSchema,
      "shadowplay_complete_story_plan_v1", 240_000, SHADOW_DIRECTOR_REASONING_EFFORT, model, 14_000, 2),
  );
  if (directorPath) await writeFile(directorPath, JSON.stringify(director), "utf8");

  // Keep the story/image contract; the new performance never enters joint
  // choreography, contact solving, pose limits, or continuity substitutions.
  if (directPerformance) return {
    ...director, deliveryPolicy: "ai-direct-v1",
    heritage: { school: "华县皮影·碗碗腔表演语汇参考", basis: [], boundary: "数字皮影演出" },
    scenes: director.scenes.map(scene => ({ ...scene,
      camera: { from: "none", to: "none", easing: "linear" }, stageEffects: [], tracks: [], propTracks: [],
      performance: { school: "华县皮影·碗碗腔表演语汇参考", vocal: "念白", intent: "", decisiveAction: "", stagePicture: "", phrases: [] },
    })),
  };

  const timingCorrections: string[] = [];
  const citationCorrections: string[] = [];
  const referenceCorrections: string[] = [];
  const captionCorrections: string[] = [];
  const normalizeCitation = (value: string): string => value.replace(/[\s　，。；：、！？“”‘’《》〈〉,.!?;:'"()（）]/g, "");
  const stabilizeDirectorTiming = (candidate: ShadowDirectorPlan): ShadowDirectorPlan => {
    const normalized = normalizeDirectorBeatTiming(candidate);
    timingCorrections.push(...normalized.corrections);
    return normalized.director;
  };
  const stabilizeDirectorCitations = (candidate: ShadowDirectorPlan): ShadowDirectorPlan => candidate;
  const stabilizeDirectorReferences = (candidate: ShadowDirectorPlan): ShadowDirectorPlan => {
    const rolesById = new Map(candidate.roles.map((role) => [role.id, role]));
    let scenes = candidate.scenes.map((scene, index) => {
      if (/^(narrator|旁白|叙述|说书人)$/.test(scene.speaker) || rolesById.has(scene.speaker)) return scene;
      const castRoles = scene.cast.map((entry) => rolesById.get(entry.roleId)).filter((role): role is ShadowBlueprintRole => Boolean(role));
      const matched = castRoles.find((role) => scene.speaker.includes(role.id) || scene.speaker.includes(role.name));
      const speaker = matched?.id || "narrator";
      referenceCorrections.push(`第${index + 1}幕多说话者字段已收束为 ${speaker}`);
      return { ...scene, speaker };
    });
    const props = candidate.props.map((prop) => {
      const independentlyStaged = /坐骑|马匹|车乘|车辆|马车|战车|船只|舟船|轿子|桌案|宴席|屏风|城门/.test(prop.name);
      if (independentlyStaged && (prop.ownerRoleId !== "stage" || prop.attachTo !== "stage")) {
        referenceCorrections.push(`独立大型道具“${prop.name}”已改为舞台层轨迹，不再挂到人物肢体`);
        return { ...prop, ownerRoleId: "stage", attachTo: "stage" as const };
      }
      if (prop.ownerRoleId === "stage") return prop;
      const usageIndexes = scenes.map((scene, index) => scene.props.includes(prop.id) ? index : -1).filter((index) => index >= 0);
      if (!usageIndexes.length || usageIndexes.every((index) => scenes[index].cast.some((entry) => entry.roleId === prop.ownerRoleId))) return prop;
      const commonCast = usageIndexes
        .map((index) => new Set(scenes[index].cast.map((entry) => entry.roleId)))
        .reduce((common, cast) => new Set([...common].filter((roleId) => cast.has(roleId))));
      const transferable = /璧|玉斗|书信|密信|礼|赠|献|文书|诏|符/.test(prop.name);
      if (transferable && commonCast.size === 1) {
        referenceCorrections.push(`跨人物转交道具“${prop.name}”已改为舞台层交接轨迹`);
        return { ...prop, ownerRoleId: "stage", attachTo: "stage" as const };
      }
      scenes = scenes.map((scene, index) => {
        if (!usageIndexes.includes(index) || scene.cast.some((entry) => entry.roleId === prop.ownerRoleId)) return scene;
        referenceCorrections.push(`第${index + 1}幕移除主人未在场的道具“${prop.name}”`);
        return { ...scene, props: scene.props.filter((id) => id !== prop.id) };
      });
      return prop;
    });
    return { ...candidate, props, scenes };
  };
  const stabilizeDirectorCaptions = (candidate: ShadowDirectorPlan): ShadowDirectorPlan => ({
    ...candidate,
    scenes: candidate.scenes.map((scene, index) => {
      const plain = completeShadowPlain(scene.plain);
      if (plain !== scene.plain.trim()) captionCorrections.push(`第${index + 1}幕白话字幕已补成完整句`);
      return { ...scene, plain };
    }),
  });
  const stabilizeDirector = (candidate: ShadowDirectorPlan): ShadowDirectorPlan => stabilizeDirectorCaptions(stabilizeDirectorReferences(stabilizeDirectorCitations(stabilizeDirectorTiming(candidate))));
  // Repair references locally. Missing optional entities cannot stop the whole
  // play, and a generated paraphrase must never be labelled a direct quotation.
  director.roles = [...new Map(director.roles.map(role => [role.id, role])).values()];
  director.settings = [...new Map(director.settings.map(setting => [setting.id, setting])).values()];
  if (!director.settings.length) director.settings = [continuitySetting("setting-1", story.sceneTitle || story.title)];
  assertVisibleShadowCast(director);
  const roleIds = new Set(director.roles.map(role => role.id));
  const settingIds = new Set(director.settings.map(setting => setting.id));
  director.props = [...new Map(director.props.map(prop => [prop.id, prop])).values()].map(prop => ({
    ...prop, ...(prop.attachTo === "stage" || !roleIds.has(prop.ownerRoleId) ? { ownerRoleId: "stage", attachTo: "stage" as const } : {}),
  }));
  const propIds = new Set(director.props.map(prop => prop.id));
  director.scenes = director.scenes.map(scene => ({
    ...scene,
    settingId: settingIds.has(scene.settingId) ? scene.settingId : director.settings[0].id,
    cast: [...new Map(scene.cast.filter(actor => roleIds.has(actor.roleId)).map(actor => [actor.roleId, actor])).values()].map(actor => ({ ...actor, x: Number.isFinite(actor.x) ? Math.max(10,Math.min(90,actor.x)) : 50, size: Number.isFinite(actor.size) ? Math.max(1,Math.min(60,actor.size)) : 28 })),
    props: [...new Set(scene.props.filter(id => propIds.has(id)))],
    beats: scene.beats?.length ? scene.beats : [{ at: 0, name: scene.title, action: scene.plain, line: scene.plain }],
    ...(scene.citationKind === "canonical" && (!scene.source || !normalizeCitation(story.canonicalText).includes(normalizeCitation(scene.source))) ? { citationKind: "narrative-bridge" as const, source: "" } : {}),
  }));
  director = stabilizeDirector(director);
  if (directorPath && (timingCorrections.length || citationCorrections.length || referenceCorrections.length || captionCorrections.length)) await writeFile(directorPath, JSON.stringify(director), "utf8");

  const auditDirector = async (candidate: ShadowDirectorPlan) => {
    const structural = inspectDirectorIntegrity(story, candidate);
    const beatTimingIssues = inspectDirectorBeatTiming(candidate);
    const storyArcIssues: string[] = [];
    const normalizedCanonical = normalizeCitation(sourcePacket.canonicalText);
    candidate.scenes.forEach((scene, index) => {
      if (scene.citationKind === "canonical") {
        const citation = normalizeCitation(scene.source);
        if (citation.length < 2 || !normalizedCanonical.includes(citation)) storyArcIssues.push(`第${index + 1}幕标为原文引用，但 source 无法在 canonicalText 中逐字核对`);
      }
    });
    const presence = candidate.presenceAudit;
    const presenceIssues: string[] = [];
    const knownRoleIds = new Set(candidate.roles.map((role) => role.id));
    const seenSceneIndexes = new Set<number>();
    presence.scenes.forEach((sceneAudit) => {
      seenSceneIndexes.add(sceneAudit.sceneIndex);
      const scene = candidate.scenes[sceneAudit.sceneIndex];
      if (!scene) { presenceIssues.push(`在场审计引用了不存在的第 ${sceneAudit.sceneIndex + 1} 幕`); return; }
      const invalidIds = [...sceneAudit.missingRoleIds, ...sceneAudit.extraRoleIds].filter((id) => !knownRoleIds.has(id));
      if (invalidIds.length) presenceIssues.push(`第${sceneAudit.sceneIndex + 1}幕在场审计使用不存在的角色：${invalidIds.join("、")}`);
      const narratedFrame = /回忆|追忆|想象|梦境|梦中|讲述中|自述中|转述/.test(`${scene.title} ${scene.kicker}`);
      // A labelled recollection can cross time (e.g. flood and drought).
      // Keep the actual cast checks below; do not turn it into a present event.
      if (!sceneAudit.continuousTimeAndPlace && !narratedFrame) presenceIssues.push(`第${sceneAudit.sceneIndex + 1}幕“${scene.title}”混合了不同地点、时间或在场人物：${sceneAudit.evidence}`);
      if (sceneAudit.missingRoleIds.length) presenceIssues.push(`第${sceneAudit.sceneIndex + 1}幕“${scene.title}”漏掉现场人物 ${sceneAudit.missingRoleIds.join("、")}：${sceneAudit.evidence}`);
      if (sceneAudit.extraRoleIds.length) presenceIssues.push(`第${sceneAudit.sceneIndex + 1}幕“${scene.title}”加入了不在场人物 ${sceneAudit.extraRoleIds.join("、")}：${sceneAudit.evidence}`);
    });
    if (presence.scenes.length !== candidate.scenes.length || seenSceneIndexes.size !== candidate.scenes.length) presenceIssues.push(`在场审计没有逐幕一一覆盖：导演 ${candidate.scenes.length} 幕，审计 ${presence.scenes.length} 条`);
    return {
      integrityAudit: {
        ...structural,
        passed: structural.passed && beatTimingIssues.length === 0 && storyArcIssues.length === 0 && presenceIssues.length === 0,
        issues: Array.from(new Set([...structural.issues, ...beatTimingIssues, ...storyArcIssues, ...presenceIssues])),
        warnings: Array.from(new Set([...structural.warnings, ...timingCorrections.map((issue) => `节拍自动修正：${issue}`), ...citationCorrections.map((issue) => `引文分类自动修正：${issue}`), ...referenceCorrections.map((issue) => `引用闭包自动修正：${issue}`), ...captionCorrections.map((issue) => `字幕自动修正：${issue}`)])),
      },
      presenceAudit: presence,
    };
  };

  console.error("[shadow-director-loaded]", directorPath, Boolean(director), director?.scenes?.length);
  await reportPhase?.("逐幕剧情已就绪，正在安排人物动作", "planning", { title: director.title, scenes: director.scenes.map(scene => ({ title: scene.title, plain: scene.plain })) });
  let auditedDirector = await auditDirector(director);
  // Audits remain available in the dossier. They no longer block delivery or
  // regenerate already playable scenes for subjective narrative judgements.
  if (directorPath) await Promise.all([
    writeFile(`${directorPath}.integrity.json`, JSON.stringify(auditedDirector.integrityAudit, null, 2), "utf8"),
    writeFile(`${directorPath}.presence.json`, JSON.stringify(auditedDirector.presenceAudit, null, 2), "utf8"),
  ]);


  // Individual scene writers cannot independently choose the size of the same actor.
  // Decide relative scale once for the whole cast and apply it consistently per location.
  await reportPhase?.("正在统一全剧人物比例，保持各幕大小连贯");
  const scalePairs = [...new Set(director.scenes.flatMap((scene) => scene.cast.map((entry) => `${scene.settingId}:${entry.roleId}`)))].map((key) => {
    const [settingId, roleId] = key.split(":"); return { settingId, roleId };
  });
  const scaleInput = { roles: director.roles.map(({ id, name, identity, silhouette, rig }) => ({ id, name, identity, silhouette, rig })), settings: director.settings.map(({ id, name }) => ({ id, name })), pairs: scalePairs };
  const scaleHash = createHash("sha256").update(JSON.stringify(scaleInput)).digest("hex").slice(0, 16);
  const scalePath = directorPath ? `${directorPath}.scales-${scaleHash}.v1.json` : undefined;
  let scales: StageScale[];
  try {
    if (!scalePath) throw new Error("no scale cache");
    scales = JSON.parse(await readFile(scalePath, "utf8"));
    director = applySharedStageScales(director, scales);
  } catch {
    scales = scalePairs.map(({ settingId, roleId }) => {
      const values = director.scenes.filter(scene => scene.settingId === settingId).flatMap(scene => scene.cast.filter(actor => actor.roleId === roleId).map(actor => actor.size)).sort((a,b) => a-b);
      return { settingId, roleId, size: Math.max(1, Math.min(60, values[Math.floor(values.length / 2)] || 28)) };
    });
    director = applySharedStageScales(director, scales);
    if (scalePath) await writeFile(scalePath, JSON.stringify(scales), "utf8");
  }

  const directMotionSystem = `沿用现有关节和移动方式，把本幕节拍演成连续的小故事：先显出意图，再行动，最后演出结果和人物反应；同一时刻突出一个动作。不要让角色一直摆姿势，也不要把几个转折挤成一次晃动。首尾动作承接前后幕；同地点和返回现场保留人物相对位置、体型比例与面朝方向。line是本拍观众看到的台词，让动作回应台词，不在台词之前演完结果。时长按动作和字幕需要决定，单位ms；关键动作后留可读的停顿，没有单幕或全剧固定秒数。轨迹写清起止与必要关键帧，offset从0递增到1。人形用head、lu/lf、ru/rf、ll/rl，兽形用head、front、rear、tail；关节主要rotate，root才整体平移。移动优先用相对人物宽高的百分比（X在±36%、Y在±80%内）；跳下、入水要真的到达落点，让路要先腾出位置，禁止演员互相穿过。只用本幕角色和道具；手持物随attachTo关节；有掉落、投掷、放下时必须写propTracks及detachAt，释放前随手、释放后独立移动。detachAt用整幕0—1；释放时transform为none，之后translateX/Y百分比以舞台宽高为单位；opacity随消失时机变化。独立舞台物件detachAt=null。关键道具绑定phrase.propId。performance.phrases按剧情概括主角行动和必要反应，actionId=direct-joint-track，reactionActionId留空。纯环境镜头让tracks和performance.phrases留空，由camera与stageEffects演出空间和天气变化。camera只写有效CSS transform，特效最多3个，x/y用0—100百分比，不用impact。只返回 schema JSON。`;

  const stabilizeDirectMotionPropBindings = (scene: ShadowDirectorScene, motion: ShadowSceneMotion): ShadowSceneMotion => {
    const requiredProps = requiredSceneMotionProps(scene, director.props);
    const requiredPropIds = new Set(requiredProps.map((prop) => prop.id));
    const phrases = motion.performance.phrases.map((phrase) => ({ ...phrase }));
    phrases.forEach((phrase) => {
      if (phrase.propId && !requiredPropIds.has(phrase.propId)) phrase.propId = "";
    });
    const motionTracks = motion.tracks.map((track) => ({ ...track, frames: track.frames.map((frame) => ({ ...frame })) }));
    const motionPropTracks = motion.propTracks.map((track) => ({ ...track, frames: track.frames.map((frame) => ({ ...frame })) }));
    const trackKeys = new Set(motionTracks.map((track) => `${track.roleId}:${track.joint}`));
    const readableJoint = (roleId: string, action: string): ShadowJoint => {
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
    const addReadableTrack = (roleId: string, joint: ShadowJoint, strength = 1): void => {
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
          { offset: 1, transform: "rotate(0deg)", opacity: 1 },
        ],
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
            { offset: 1, transform: "translateX(8px) translateY(0)", opacity: 1 },
          ],
        });
        if (phrases.some((phrase) => phrase.propId === prop.id)) return;
        const duplicateRequiredPhrase = phrases.find((candidate, index) => Boolean(candidate.propId) && phrases.findIndex((other) => other.propId === candidate.propId) < index);
        const requiredIndex = requiredProps.findIndex((candidate) => candidate.id === prop.id);
        const stagePhrase = phrases.find((candidate) => !candidate.propId)
          || duplicateRequiredPhrase
          || phrases[Math.min(Math.max(0, requiredIndex), Math.max(0, phrases.length - 1))]
          || (phrases.length < 2 ? phrases[0] : undefined);
        if (stagePhrase) {
          stagePhrase.propId = prop.id;
          stagePhrase.action = `交接${prop.name}；${stagePhrase.action}`;
        }
        return;
      }
      if (phrases.some((phrase) => phrase.propId === prop.id)) return;
      if (!scene.cast.some((entry) => entry.roleId === prop.ownerRoleId)) return;
      const trackKey = `${prop.ownerRoleId}:${prop.attachTo}`;
      if (!trackKeys.has(trackKey)) {
        addReadableTrack(prop.ownerRoleId, prop.attachTo, 1.2);
      }
      let phrase = phrases.find((candidate) => !candidate.propId && candidate.actorRoleId === prop.ownerRoleId)
        || phrases.find((candidate) => !candidate.propId);
      if (!phrase && phrases.length < 2) {
        const seed = phrases[0];
        phrase = seed ? { ...seed, purpose: "reaction", propId: "" } : {
          at: 0.18, purpose: "decisive", name: `使用${prop.name}`, action: "", cue: "silence", technique: "gesture", actionId: "direct-joint-track", actorRoleId: prop.ownerRoleId, reactionActionId: "", responderRoleId: "", propId: "", repeat: 1, duration: motion.duration, strength: 0.7,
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
        phrase.action = `${roleName}操持${prop.name}，完成本幕关键动作；${phrase.action}`;
      }
    });
    phrases.forEach((phrase) => {
      const role = director.roles.find((candidate) => candidate.id === phrase.actorRoleId);
      if (!role || !scene.cast.some((entry) => entry.roleId === phrase.actorRoleId)) return;
      const prop = phrase.propId ? director.props.find((candidate) => candidate.id === phrase.propId) : undefined;
      if (prop && prop.ownerRoleId === phrase.actorRoleId && prop.attachTo !== "stage") addReadableTrack(phrase.actorRoleId, prop.attachTo, 1.2);
      if (!motionTracks.some((track) => track.roleId === phrase.actorRoleId)) addReadableTrack(phrase.actorRoleId, readableJoint(phrase.actorRoleId, phrase.action));
    });
    return { ...motion, tracks: motionTracks, propTracks: motionPropTracks, performance: { ...motion.performance, phrases } };
  };

  await reportPhase?.(`正在编排${director.scenes.length}幕皮影动作`);
  const motions = await mapWithConcurrency(director.scenes, 8, async (scene, index) => {
    const motionPath = directorPath ? `${directorPath}.${index}.direct-joint-v35.json` : undefined;
    const roleIds = new Set(scene.cast.map((entry) => entry.roleId));
    const sceneRoles = director.roles.filter((role) => roleIds.has(role.id));
    const sceneProps = director.props.filter((prop) => scene.props.includes(prop.id));
    const motionInput = `只编排第 ${index + 1}/${director.scenes.length} 幕的动作：\n${JSON.stringify({ title: scene.title, durationHint: scene.duration, plain: scene.plain, beats: scene.beats, effect: scene.effect, setting: director.settings.find((setting) => setting.id === scene.settingId), previousScene: index ? { title: director.scenes[index - 1].title, settingId: director.scenes[index - 1].settingId, cast: director.scenes[index - 1].cast, lastBeat: director.scenes[index - 1].beats.at(-1) } : null, nextScene: director.scenes[index + 1] ? { title: director.scenes[index + 1].title, settingId: director.scenes[index + 1].settingId, firstBeat: director.scenes[index + 1].beats[0] } : null, cast: scene.cast, roles: sceneRoles.map(({ id, name, rig, silhouette }) => ({ id, name, rig, silhouette })), props: sceneProps.map(({ id, name, ownerRoleId, attachTo }) => ({ id, name, ownerRoleId, attachTo })) })}`;
    let motion: ShadowSceneMotion | undefined;
    try {
      if (!motionPath) throw new Error("no cache");
      motion = stabilizeDirectMotionPropBindings(scene, normalizeDirectSceneMotion(scene, JSON.parse(await readFile(motionPath, "utf8")) as ShadowSceneMotion, director.roles));
      if (!inspectDirectSceneMotion(scene, director.roles, director.props, motion).passed) throw new Error("invalid direct motion cache");
    } catch {
      motion = stabilizeDirectMotionPropBindings(scene, normalizeDirectSceneMotion(scene, await requestJson<ShadowSceneMotion>(directMotionSystem, motionInput, shadowSceneMotionSchema, `shadow_direct_joint_motion_${index + 1}`, 300_000, SHADOW_DIRECTOR_REASONING_EFFORT, actionModel, 12_000, 1), director.roles));
      let audit = inspectDirectSceneMotion(scene, director.roles, director.props, motion);
      if (!audit.passed) {
        motion = stabilizeDirectMotionPropBindings(scene, normalizeDirectSceneMotion(scene, continuityMotion(scene), director.roles));
        // Save the original issues as a warning, not as a fabricated pass.
      }
      if (motionPath) await Promise.all([
        writeFile(motionPath, JSON.stringify(motion), "utf8"),
        writeFile(`${motionPath}.audit.json`, JSON.stringify(audit, null, 2), "utf8"),
      ]);
    }
    if (!motion) throw new Error(`第 ${index + 1} 幕没有生成直接关节动作`);
    return motion;
  });
  const roleCandidates = director.roles.map((role) => role.id);
  const rigCacheKey = directorPath?.match(/([a-f0-9]{24})\.director-/)?.[1] || createHash("sha256").update(JSON.stringify(compactDirectorSource)).digest("hex").slice(0, 24);
  await reportPhase?.("动作安排已就绪，正在准备完整人物骨架", "rigging");
  const stageRigs = await compilePuppetManifests(director, rigCacheKey);
  const contactAnchors = Object.values(stageRigs).map((rig) => ({ roleId: rig.roleId, name: rig.roleName, anchors: ["body", ...rig.propAnchors.map((anchor) => anchor.id)] }));
  const contactInput = { roles: contactAnchors, scenes: director.scenes.map((scene, sceneIndex) => ({ sceneIndex, title: scene.title, cast: scene.cast.map(({roleId}) => roleId), plain: scene.plain, beats: scene.beats, actions: motions[sceneIndex].performance.phrases.map(({ at, action }) => ({ at, action })) })) };
  const contactHash = createHash("sha256").update(JSON.stringify(contactInput)).digest("hex").slice(0, 16);
  const contactPath = directorPath ? `${directorPath}.contacts-${contactHash}.v1.json` : undefined;
  type ContactPlan = { scenes: Array<{ sceneIndex: number; contacts: ShadowContact[] }> };
  const validateContacts = (plan: ContactPlan): void => {
    const indexes = new Set(plan.scenes.map((scene) => scene.sceneIndex));
    if (plan.scenes.length !== director.scenes.length || indexes.size !== director.scenes.length) throw new Error("接触关系没有逐幕覆盖");
    for (const entry of plan.scenes) {
      const scene = director.scenes[entry.sceneIndex];
      if (!scene) throw new Error("接触关系引用不存在的分幕");
      validateSceneContacts(entry.contacts, scene.cast.map(({roleId}) => roleId), new Map(contactAnchors.map(({roleId, anchors}) => [roleId, anchors])));
    }
  };
  let contactPlan!: ContactPlan;
  try {
    if (!contactPath) throw new Error("no contact cache");
    contactPlan = JSON.parse(await readFile(contactPath,"utf8")); validateContacts(contactPlan);
  } catch {
    // No AI contact solver on the delivery path. Cached valid contacts remain
    // useful; otherwise the authored movement plays without precise constraints.
    contactPlan = { scenes: director.scenes.map((_scene, sceneIndex) => ({ sceneIndex, contacts: [] })) };

  }
  const settingCandidates = director.settings.map((setting) => setting.id);
  const propCandidates = director.props.map((prop) => prop.id);
  const blueprint = upgradeShadowPerformance({
    ...director,
    stageDirectionVersion: STAGE_DIRECTION_VERSION,
    storyDirectionVersion: MICRO_STORY_VERSION,
    storyTreatment: director.storyTreatment,
    heritage: {
      school: "华县皮影·碗碗腔表演语汇参考",
      basis: ["透光影窗", "三签操纵与多关节影人", "念白和器乐同场", "台口出入", "锣鼓点催动动作", "亮相定格"],
      boundary: "数字排演参考非遗表演语汇，不冒充传承人现场演出或真实碗碗腔录音。",
    },
    props: director.props.map((prop) => ({ ...prop, ownerRoleId: prop.ownerRoleId === "stage" ? "stage" : canonicalShadowId(prop.ownerRoleId, roleCandidates) })),
    scenes: director.scenes.map((scene, index) => ({
      ...scene,
      ...motions[index],
      contacts: contactPlan.scenes.find((entry)=>entry.sceneIndex===index)!.contacts,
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
      propTracks: motions[index].propTracks.map((track) => ({ ...track, propId: canonicalShadowId(track.propId, propCandidates) })),
    })),
  } as ShadowBlueprint);
  assertShadowBlueprintIntegrity(blueprint);
  return blueprint;
}

function imageExtension(bytes: Buffer): "png" | "jpg" | "webp" {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF") return "webp";
  return "png";
}

async function shadowAsset(key: string, producer: () => Promise<Buffer>): Promise<string> {
  await mkdir(shadowAssetDirectory, { recursive: true });
  for (const extension of ["png", "jpg", "webp"] as const) {
    try { await access(join(shadowAssetDirectory, `${key}.${extension}`)); return publicPath(`/generated/shadow/${key}.${extension}`); } catch { /* cache miss */ }
  }
  const bytes = await producer();
  await sharp(bytes).stats().catch(() => { throw new Error("皮影资产无法解码"); });
  const extension = imageExtension(bytes);
  await writeFile(join(shadowAssetDirectory, `${key}.${extension}`), bytes);
  return publicPath(`/generated/shadow/${key}.${extension}`);
}

async function shadowStageLayers(key: string, settingId: string, compositeUrl: string): Promise<StageLayerBundle> {
  const auditPath = join(shadowCacheDirectory, `${key}.stage-audit.json`);
  const layerPaths = {
    far: join(shadowAssetDirectory, `${key}.stage-far.png`),
    mid: join(shadowAssetDirectory, `${key}.stage-mid.png`),
    foreground: join(shadowAssetDirectory, `${key}.stage-foreground.png`),
  };
  const layerUrls = {
    far: publicPath(`/generated/shadow/${key}.stage-far.png`),
    mid: publicPath(`/generated/shadow/${key}.stage-mid.png`),
    foreground: publicPath(`/generated/shadow/${key}.stage-foreground.png`),
  };
  try {
    const [audit] = await Promise.all([
      readFile(auditPath, "utf8").then((value) => JSON.parse(value) as StageLayerBundle["audit"]),
      ...Object.values(layerPaths).map((path) => access(path)),
    ]);
    if (audit.passed) return { compositeUrl, layers: layerUrls, audit };
  } catch { /* missing or rejected stage-layer cache */ }
  let source: Buffer | undefined;
  for (const extension of ["png", "jpg", "webp"] as const) {
    try { source = await readFile(join(shadowAssetDirectory, `${key}.${extension}`)); break; } catch { /* try next format */ }
  }
  if (!source) throw new Error(`舞台 ${settingId} 缺少可分层的合成背景`);
  const rendered = await renderStageLayers(source).catch(async () => {
    const image = await sharp(source!).resize(1536,864).png().toBuffer();
    const empty = await sharp({create:{width:1536,height:864,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).png().toBuffer();
    return { layers: { far: image, mid: empty, foreground: empty }, audit: { schemaVersion: "1.0.0" as const, passed: false, width:1536,height:864,coverage:{far:1,mid:0,foreground:0},farIntrusionInActorZone:0,issues:["沿用完整背景，未拆分景层"] } };
  });
  await mkdir(shadowCacheDirectory, { recursive: true });
  await Promise.all([
    writeFile(layerPaths.far, rendered.layers.far),
    writeFile(layerPaths.mid, rendered.layers.mid),
    writeFile(layerPaths.foreground, rendered.layers.foreground),
    writeFile(auditPath, JSON.stringify(rendered.audit, null, 2), "utf8"),
  ]);
  return { compositeUrl, layers: layerUrls, audit: rendered.audit };
}

async function withShadowImageSlot<T>(producer: () => Promise<T>): Promise<T> {
  if (activeShadowImages >= maxConcurrentShadowImages) {
    await new Promise<void>((resolve) => shadowImageWaiters.push(resolve));
  }
  activeShadowImages += 1;
  try {
    return await producer();
  } finally {
    activeShadowImages -= 1;
    shadowImageWaiters.shift()?.();
  }
}

async function withShadowAuditSlot<T>(producer: () => Promise<T>): Promise<T> {
  if (activeShadowAudits >= maxConcurrentShadowAudits) await new Promise<void>((resolve) => shadowAuditWaiters.push(resolve));
  activeShadowAudits += 1;
  try { return await producer(); }
  finally { activeShadowAudits -= 1; shadowAuditWaiters.shift()?.(); }
}


async function removeTinyDetachedSkinIslands(bytes: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixelCount = info.width * info.height;
  const labels = new Uint32Array(pixelCount);
  const queue = new Uint32Array(pixelCount);
  const components: Array<{ pixels: number; minX: number; minY: number; maxX: number; maxY: number }> = [];
  const alphaAt = (pixel: number) => data[pixel * info.channels + 3];
  let label = 0;
  for (let start = 0; start < pixelCount; start += 1) {
    if (labels[start] || alphaAt(start) < 20) continue;
    label += 1;
    let head = 0, tail = 0, pixels = 0;
    let minX = info.width, minY = info.height, maxX = 0, maxY = 0;
    labels[start] = label;
    queue[tail++] = start;
    while (head < tail) {
      const pixel = queue[head++], x = pixel % info.width, y = Math.floor(pixel / info.width);
      pixels += 1;
      minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      const visit = (next: number, nextX: number) => {
        if (next < 0 || next >= pixelCount || Math.abs(nextX - x) > 1 || labels[next] || alphaAt(next) < 20) return;
        labels[next] = label;
        queue[tail++] = next;
      };
      if (x > 0) visit(pixel - 1, x - 1);
      if (x + 1 < info.width) visit(pixel + 1, x + 1);
      if (y > 0) visit(pixel - info.width, x);
      if (y + 1 < info.height) visit(pixel + info.width, x);
    }
    components.push({ pixels, minX, minY, maxX, maxY });
  }
  if (components.length < 2) return bytes;
  const largest = components.reduce((maximum, component) => Math.max(maximum, component.pixels), 0);
  const pixelThreshold = Math.min(1_600, Math.max(384, Math.floor(largest * 0.002)));
  const removable = new Uint8Array(components.length + 1);
  components.forEach((component, index) => {
    const width = component.maxX - component.minX + 1, height = component.maxY - component.minY + 1;
    if (component.pixels < pixelThreshold && width <= 64 && height <= 64) removable[index + 1] = 1;
  });
  let removed = 0;
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    if (!removable[labels[pixel]]) continue;
    data[pixel * info.channels + 3] = 0;
    removed += 1;
  }
  return removed ? sharp(data, { raw: info }).png().toBuffer() : bytes;
}

async function callShadowImage(prompt: string, size: string, referencePaths?: string | string[], transparent = false, rawOutputPath?: string, modelOverride?: string): Promise<Buffer> {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("未配置服务端 API 凭据");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = modelOverride || process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2";
  const quality = process.env.DIANJING_SHADOW_IMAGE_QUALITY?.trim() || "high";
  const imagePrompt = transparent
    ? `${prompt.replace(/背景(?:必须)?完全透明/g, "背景为纯品红色（#FF00FF）")}\n交付时使用均匀纯品红色 #FF00FF 背景，由程序只抠除此色；角色和镂空以外的皮料不得使用此色。保留完整头、脚和肢体，四周留边；不要绘制棋盘格、白色描边或投影。`
    : prompt;
  return withShadowImageSlot(async () => {
    const normalizedReferencePaths = referencePaths ? (Array.isArray(referencePaths) ? referencePaths : [referencePaths]) : [];
    const referenceBytes = await Promise.all(normalizedReferencePaths.map((path) => readFile(path)));
    let lastError: unknown;
    for (let transportAttempt = 0; transportAttempt < 1; transportAttempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 150_000);
      try {
        const response = normalizedReferencePaths.length ? await (async () => {
          const form = new FormData();
          form.append("model", model); form.append("prompt", imagePrompt); form.append("size", size); form.append("quality", quality); form.append("output_format", "png"); form.append("background", "opaque"); form.append("input_fidelity", "high");
          form.append("stream", "true"); form.append("partial_images", "1");
          const fieldName = normalizedReferencePaths.length > 1 ? "image[]" : "image";
          referenceBytes.forEach((bytes, index) => form.append(fieldName, new Blob([new Uint8Array(bytes)], { type: "image/png" }), `shadow-reference-${index + 1}.png`));
          return fetchAIResponse(`${baseUrl}/images/edits`, { method: "POST", headers: { authorization: `Bearer ${apiKey}` }, body: form, signal: controller.signal });
        })() : await fetchAIResponse(`${baseUrl}/images/generations`, { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ model, prompt: imagePrompt, n: 1, size, quality, output_format: "png", background: "opaque", stream: true, partial_images: 1 }), signal: controller.signal });
        const bytes = await readImageResponse(response, "皮影生图服务");
        if (rawOutputPath) await writeFile(rawOutputPath, bytes);
        return transparent ? removeGreenMatte(bytes) : bytes;
      } catch (error) {
        lastError = error;
        if (!isTransientAITransportFailure(error) || transportAttempt === 0) throw error;
        await new Promise((resolve) => setTimeout(resolve, 850 * (transportAttempt + 1)));
      } finally {
        clearTimeout(timeout);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("皮影生图服务没有完成请求");
  });
}

interface ShadowSkinAudit { acceptance?: "playable" | "basic-artwork"; warnings?: string[]; passed: boolean; visualScore: number; silhouetteScore: number; anatomyScore: number; alignmentScore: number; issues: string[]; correction: string; reviewPolicy?: string; reviewModel?: string; generationModel?: string; }
const shadowSkinReviewPolicy = "identity-and-connected-rig-v4";

function normalizeShadowSkinAudit(audit: ShadowSkinAudit): ShadowSkinAudit {
  const scores = [audit.visualScore, audit.silhouetteScore, audit.anatomyScore, audit.alignmentScore];
  const multiplier = Math.max(...scores) <= 1.000_001 ? 10 : 1;
  const normalized = {
    ...audit,
    visualScore: audit.visualScore * multiplier,
    silhouetteScore: audit.silhouetteScore * multiplier,
    anatomyScore: audit.anatomyScore * multiplier,
    alignmentScore: audit.alignmentScore * multiplier,
  };
  normalized.passed = audit.passed && audit.issues.length === 0;
  return normalized;
}
interface ShadowAssetAudit {
  passed: boolean;
  styleScore: number;
  isolationScore: number;
  usabilityScore: number;
  issues: string[];
  correction: string;
  warnings?: string[];
  acceptance?: "strict" | "advisory-fallback" | "playable" | "basic-artwork";
}

const stageAdvisoryPattern = /左右对称|高度对称|强对称|镜像式|镜像构图|装饰框|铜铆钉|铆钉/;
const stageBlockerPattern = /地点(?:错误|不符|无法辨认)|人物|角色|演员|人影|动物|道具|钟|椎|锤|手持|文字|水印|白底|纯白|空白|画面不连续|断裂|模糊|雾化|虚化|渐隐|遮罩|写实|3D|地面(?:缺失|纯白|空白|不连续|模糊|雾化)|落脚线(?:缺失|断裂|不清)|不可读|场景错误|时代错误/;

function isStageAdvisoryIssue(issue: string): boolean {
  return stageAdvisoryPattern.test(issue) && !stageBlockerPattern.test(issue);
}

function canAcceptStageAfterRetries(audit: ShadowAssetAudit): boolean {
  return audit.styleScore >= 5
    && audit.isolationScore >= 7
    && audit.usabilityScore >= 7
    && audit.issues.length > 0
    && audit.issues.every(isStageAdvisoryIssue);
}

async function compactVisionImage(bytes: Buffer, maxEdge = 1024): Promise<{ mime: "image/webp"; base64: string }> {
  const compact = await sharp(bytes)
    .resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 78, alphaQuality: 82, effort: 3 })
    .toBuffer();
  return { mime: "image/webp", base64: compact.toString("base64") };
}

async function auditShadowAsset(bytes: Buffer, kind: "stage" | "prop", name: string): Promise<ShadowAssetAudit> {
  return withShadowAuditSlot(async () => {
    const apiKey = await dianjingApiKey();
    if (!apiKey) throw new Error("未配置服务端 API 凭据");
    const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
    const model = DIANJING_REASONING_MODEL;
    const schema = { type: "object", properties: { passed: { type: "boolean" }, styleScore: { type: "number", minimum: 0, maximum: 10 }, isolationScore: { type: "number", minimum: 0, maximum: 10 }, usabilityScore: { type: "number", minimum: 0, maximum: 10 }, issues: { type: "array", maxItems: 6, items: { type: "string" } }, correction: { type: "string" } }, required: ["passed", "styleScore", "isolationScore", "usabilityScore", "issues", "correction"], additionalProperties: false } as const;
    let alphaEvidence = "";
    let alphaConfirmed = false;
    if (kind === "prop") {
      const alpha = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let transparent = 0, edgeTransparent = 0, edgeTotal = 0;
      for (let y = 0; y < alpha.info.height; y += 1) for (let x = 0; x < alpha.info.width; x += 1) {
        const isTransparent = alpha.data[(y * alpha.info.width + x) * alpha.info.channels + 3] < 24;
        if (isTransparent) transparent += 1;
        if (x < 8 || x >= alpha.info.width - 8 || y < 8 || y >= alpha.info.height - 8) { edgeTotal += 1; if (isTransparent) edgeTransparent += 1; }
      }
      const transparentRatio = transparent / (alpha.info.width * alpha.info.height), edgeTransparentRatio = edgeTotal ? edgeTransparent / edgeTotal : 0;
      alphaConfirmed = transparentRatio >= 0.05 && edgeTransparentRatio >= 0.72;
      alphaEvidence = `程序读取 PNG Alpha 的结果：透明像素占比 ${transparentRatio.toFixed(3)}，边缘透明占比 ${edgeTransparentRatio.toFixed(3)}，透明背景${alphaConfirmed ? "已确认" : "未确认"}。若已确认，查看器显示的棋盘格只是透明区域的预览，不得把棋盘格列为缺陷。`;
    }
    const rule = kind === "stage"
      ? "验收空皮影舞台：视觉密度与《守株待兔》舞台一致，是从上到下连续完整的暖赭金叙事环境，不是白底摄影棚或空白影窗；必须由扁平染色牛皮景片、粗黑雕线与纸纤维地面组成，配色属于赭金、青绿、朱红体系，但单个夜景可按剧情只用其中部分颜色，不得因缺少某一色单独扣分；远中近景深度清楚，中心和下部演员区靠低矮景物与低密度纹理保持可读，但必须仍有清晰、连续的地点地面材质。下部不得出现纯白或近白大色块、柔焦、雾化、景深虚化、渐隐遮罩或模糊地台；不得有人物、字、水印、写实影视或 3D 游戏感。构图必须优先采用明确的非对称叙事平衡；构图、纹样与铆钉数量属于美术建议，不单独写入阻断生成的 issues。"
      : "验收独立皮影道具：必须只有一个完整物件，透明背景，剪影轮廓清楚，符合粗黑雕线、染色牛皮、铜铆钉风格；不得有人、手、场景、字、水印、断裂或多份重影。";
    const auditImage = await compactVisionImage(bytes);
    const auditSystem = `${rule}${alphaEvidence}三个分数必须使用 0 到 10 的刻度（例如九分写 9，不得写 0.9）。issues 只写导致不通过的真实缺陷，不得写合格项或不扣分项。分数用于记录；只有身份明显错误、混入人物或独立道具、画面损坏、遮挡演员区或透明分离失败等实际缺陷才判失败。配色、纹样、对称偏好不单独判失败。issues 为空时不得判失败。只输出 JSON。`;
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 120_000);
    try {
      let audit: ShadowAssetAudit;
      try {
        const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ model, reasoning_effort: "low", messages: [{ role: "system", content: auditSystem }, { role: "user", content: [{ type: "text", text: `资产：${name}` }, { type: "image_url", image_url: { url: `data:${auditImage.mime};base64,${auditImage.base64}`, detail: "low" } }] }], response_format: { type: "json_schema", json_schema: { name: `shadow_${kind}_audit`, strict: true, schema } } }), signal: controller.signal });
        if (!response.ok) throw new Error(`皮影${kind === "stage" ? "舞台" : "道具"}验收返回 ${response.status}`);
        const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
        const content = payload.choices?.[0]?.message?.content;
        if (!content) throw new Error("皮影资产验收没有返回结果");
        audit = JSON.parse(content) as ShadowAssetAudit;
      } catch (error) {
        if (!isTransientAITransportFailure(error)) throw error;
        audit = await requestStructuredJsonWithCodex<ShadowAssetAudit>(
          auditSystem,
          `请验收附图中的${kind === "stage" ? "空皮影舞台" : "独立皮影道具"}“${name}”。`,
          schema,
          model,
          "low",
          120_000,
          [{ bytes: Buffer.from(auditImage.base64, "base64"), extension: "webp" }],
        );
      }
      const scores = [audit.styleScore, audit.isolationScore, audit.usabilityScore];
      if (scores.every((score) => score >= 0 && score <= 1)) {
        audit.styleScore = Number((audit.styleScore * 10).toFixed(1));
        audit.isolationScore = Number((audit.isolationScore * 10).toFixed(1));
        audit.usabilityScore = Number((audit.usabilityScore * 10).toFixed(1));
      }
      if (kind === "prop" && alphaConfirmed) {
        audit.issues = audit.issues.filter((issue) => !/棋盘格|透明背景|透明PNG|透明 PNG|alpha|Alpha/.test(issue));
        audit.isolationScore = Math.max(audit.isolationScore, 8);
      }
      audit.passed = audit.issues.length === 0;
      if (audit.passed) audit.acceptance = "strict";
      return audit;
    } finally { clearTimeout(timeout); }
  });
}

async function auditedShadowAsset(key: string, kind: "stage" | "prop", name: string, producer: (correction: string, previousRejectedPath: string | undefined, attempt: number) => Promise<Buffer>, fallbackDirection = ""): Promise<{ url: string; audit: ShadowAssetAudit; cached: boolean }> {
  await mkdir(shadowAssetDirectory, { recursive: true });
  await mkdir(shadowCacheDirectory, { recursive: true });
  const auditPath = join(shadowCacheDirectory, `${key}.${kind}-visual-audit.json`);
  const audit: ShadowAssetAudit = { passed: false, styleScore: 0, isolationScore: 0, usabilityScore: 0, issues: [], correction: "", acceptance: "playable", warnings: ["已检查图像可解码；未以模型评分阻塞交付。"] };
  for (const extension of ["png", "jpg", "webp"] as const) {
    try {
      const bytes = await readFile(join(shadowAssetDirectory, `${key}.${extension}`));
      await sharp(bytes).stats();
      const saved = await readFile(auditPath,"utf8").then(text => JSON.parse(text) as ShadowAssetAudit).catch(() => audit);
      if (saved.acceptance === "basic-artwork") continue;
      return { url: publicPath(`/generated/shadow/${key}.${extension}`), audit: saved, cached: true };
    } catch { /* Only missing or undecodable assets require a new image. */ }
  }
  let bytes: Buffer | undefined, cached = false;
  for (let attempt = 3; attempt >= 1 && !bytes; attempt--) {
    try {
      const candidate = await readFile(join(shadowCacheDirectory, `${key}.${kind}-rejected-${attempt}.png`));
      await sharp(candidate).stats(); bytes = candidate; cached = true;
      audit.warnings?.push("沿用已生成的可用画面，保留原有质量意见。");
    } catch { /* No usable saved candidate. */ }
  }
  if (!bytes) {
    bytes = await producer("", undefined, 0);
    await sharp(bytes).stats();
  }
  const extension = imageExtension(bytes);
  await Promise.all([writeFile(join(shadowAssetDirectory, `${key}.${extension}`), bytes), writeFile(auditPath, JSON.stringify(audit), "utf8")]);
  return { url: publicPath(`/generated/shadow/${key}.${extension}`), audit, cached };
}

async function auditShadowSkinOnce(bytes: Buffer, role: ShadowBlueprintRole, rigPath: string, rigTestSheet: Buffer): Promise<ShadowSkinAudit> {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("未配置服务端 API 凭据");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = SHADOW_DIRECTOR_MODEL;
  const schema = { type: "object", properties: { passed: { type: "boolean" }, visualScore: { type: "number", minimum: 0, maximum: 10 }, silhouetteScore: { type: "number", minimum: 0, maximum: 10 }, anatomyScore: { type: "number", minimum: 0, maximum: 10 }, alignmentScore: { type: "number", minimum: 0, maximum: 10 }, issues: { type: "array", maxItems: 6, items: { type: "string" } }, correction: { type: "string" } }, required: ["passed", "visualScore", "silhouetteScore", "anatomyScore", "alignmentScore", "issues", "correction"], additionalProperties: false } as const;
  const rigBytes = await readFile(rigPath);
  const [skinAuditImage, rigAuditImage, testSheetAuditImage] = await Promise.all([
    compactVisionImage(bytes),
    compactVisionImage(rigBytes),
    compactVisionImage(rigTestSheet),
  ]);
  const skinAuditSystem = "验收依次给出的皮影人物、参考骨架和三姿态装配图。人物须清楚可辨并符合传统皮影风格；拦截身份或时代明显错误、额外人物或肢体、断肢、漂浮、严重错位、被裁切、背景和水印。固定骨架比例优先；胖瘦、纹样、普通衣带等美术差异不单独判失败，侧脸允许，道具另行生成。按0—10分记录质量；分数不单独决定通过。issues只列断肢、错位、错误人物或背景等实际缺陷，合格则为空。只返回schema JSON。";
  const skinAuditUser = `角色：${role.name}（${role.identity}）。造型参考：${role.face}；${role.costume}；${role.palette}。这些美术描述不代表史实中的具体外貌；身份可辨、装配完整即可，不要求逐字复刻。`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  try {
    try {
      const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          reasoning_effort: "low",
          messages: [
            { role: "system", content: skinAuditSystem },
            { role: "user", content: [
              { type: "text", text: skinAuditUser },
              { type: "image_url", image_url: { url: `data:${skinAuditImage.mime};base64,${skinAuditImage.base64}`, detail: "low" } },
              { type: "text", text: "下面是必须逐关节对齐的当前角色最终骨架参考（常规为预制分类骨架，例外为 按物种设计的特殊骨架）：" },
              { type: "image_url", image_url: { url: `data:${rigAuditImage.mime};base64,${rigAuditImage.base64}`, detail: "low" } },
              { type: "text", text: "下面是程序按这副角色专属裁片真实组装出的中立、抬臂极限和关节弯曲测试图；任一姿势断裂或漂浮都必须判不合格：" },
              { type: "image_url", image_url: { url: `data:${testSheetAuditImage.mime};base64,${testSheetAuditImage.base64}`, detail: "high" } },
            ] },
          ],
          response_format: { type: "json_schema", json_schema: { name: "shadow_skin_audit", strict: true, schema } },
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`皮影角色验收返回 ${response.status}`);
      const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("皮影角色验收没有返回结果");
      return normalizeShadowSkinAudit({ ...JSON.parse(content), reviewPolicy: shadowSkinReviewPolicy, reviewModel: model } as ShadowSkinAudit);
    } catch (error) {
      if (!isTransientAITransportFailure(error)) throw error;
      return normalizeShadowSkinAudit(await requestStructuredJsonWithCodex<ShadowSkinAudit>(
        skinAuditSystem,
        skinAuditUser,
        schema,
        model,
        "low",
        120_000,
        [
          { bytes: Buffer.from(skinAuditImage.base64, "base64"), extension: "webp" },
          { bytes: Buffer.from(rigAuditImage.base64, "base64"), extension: "webp" },
          { bytes: Buffer.from(testSheetAuditImage.base64, "base64"), extension: "webp" },
        ],
      ));
    }
  } finally { clearTimeout(timeout); }
}

async function auditShadowSkin(bytes: Buffer, role: ShadowBlueprintRole, rigPath: string, rigTestSheet: Buffer): Promise<ShadowSkinAudit> {
  return withShadowAuditSlot(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try { return await auditShadowSkinOnce(bytes, role, rigPath, rigTestSheet); }
      catch (error) {
        lastError = error;
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
      }
    }
    throw lastError instanceof Error ? lastError : new Error("皮影角色验收服务暂不可用");
  });
}

let shadowSkinQueue: Promise<void> = Promise.resolve();

async function prepareShadowSkin(bytes: Buffer, manifest: PuppetManifest) {
  const original = await constrainSkinToRig(bytes, manifest);
  if (original.audit.passed) return original;
  const fitted = await alignSkinToRig(bytes, manifest);
  if (!fitted.alignment) return original;
  const result = await constrainSkinToRig(fitted.bytes, manifest);
  return { ...result, audit: { ...result.audit, skinAlignment: fitted.alignment } };
}

function shadowSkinAsset(...args: Parameters<typeof buildShadowSkinAsset>): ReturnType<typeof buildShadowSkinAsset> {
  const result = shadowSkinQueue.then(() => buildShadowSkinAsset(...args));
  shadowSkinQueue = result.then(() => undefined, () => undefined);
  return result;
}

async function buildShadowSkinAsset(key: string, prompt: string, size: string, rigPath: string, role: ShadowBlueprintRole, puppetManifest: PuppetManifest): Promise<{ url: string; audit: ShadowSkinAudit; rigAudit: RigConformanceAudit; cached: boolean }> {
  await mkdir(shadowAssetDirectory, { recursive: true });
  await mkdir(shadowCacheDirectory, { recursive: true });
  const auditPath = join(shadowCacheDirectory, `${key}.skin-audit.json`);
  const deliveryRigPath = join(shadowCacheDirectory, `${key}.delivery-rig.json`);
  const savedAudit = await readFile(auditPath, "utf8").then(text => JSON.parse(text) as ShadowSkinAudit).catch(() => undefined);
  try {
    const savedRig = JSON.parse(await readFile(deliveryRigPath,"utf8")) as PuppetManifest;
    if (savedAudit?.acceptance !== "basic-artwork" && savedRig.roleId === role.id && (await validatePuppetManifestGeometry(savedRig)).passed) Object.assign(puppetManifest, savedRig);
  } catch { /* First delivery uses the current rig. */ }
  let bytes: Buffer | undefined, cached = false;
  const audit: ShadowSkinAudit = { passed: false, visualScore: 0, silhouetteScore: 0, anatomyScore: 0, alignmentScore: 0, issues: [], correction: "", reviewPolicy: "delivery-first-no-visual-review", acceptance: "playable", warnings: [] };
  for (const suffix of [".png", ".jpg", ".webp", ".skin-rejected-3.png", ".skin-rejected-2.png", ".skin-rejected-1.png", ".skin-source-1.png"]) {
    if (savedAudit?.acceptance === "basic-artwork" && !suffix.startsWith(".skin-")) continue;
    try {
      const candidate = await readFile(join(suffix.startsWith(".skin-") ? shadowCacheDirectory : shadowAssetDirectory, key + suffix));
      const stats = await sharp(candidate).stats();
      if (stats.channels.every(channel => channel.max === 0)) continue;
      bytes = candidate; cached = true; break;
    } catch { /* Try a saved original before spending another image request. */ }
  }
  if (!bytes) {
    bytes = await callShadowImage(prompt, size, puppetManifest.templateId === "whole-body-continuity-v1" ? undefined : rigPath, true, join(shadowCacheDirectory, `${key}.skin-source-1.png`));
    await sharp(bytes).stats();
  }
  const normalized = await removeGreenMatte(bytes).catch(() => bytes!);
  let finalBytes = normalized;
  let rigAudit: RigConformanceAudit;
  if (puppetManifest.templateId !== "whole-body-continuity-v1") {
    const prepared = await prepareShadowSkin(normalized, puppetManifest).catch(() => undefined);
    if (prepared?.audit.passed) { finalBytes = prepared.bytes; rigAudit = prepared.audit; }
    else {
      // Keep the full original silhouette instead of erasing its head or feet.
      audit.warnings?.push(...(prepared?.audit.issues || ["裁片未对齐"]), "保留完整影人，以整体移动演出。");
      Object.assign(puppetManifest, wholeBodyPuppetManifest(role));
      rigAudit = { schemaVersion: "1.0.0", passed: false, templateId: puppetManifest.templateId, visiblePixelsBeforeMask: 0, visiblePixelsAfterMask: 0, maskPixels: 0, retainedRatio: 1, maskCoverage: 0, issues: audit.warnings || [] };
    }
  } else {
    rigAudit = { schemaVersion: "1.0.0", passed: false, templateId: puppetManifest.templateId, visiblePixelsBeforeMask: 0, visiblePixelsAfterMask: 0, maskPixels: 0, retainedRatio: 1, maskCoverage: 0, issues: ["完整影人模式，不做肢体裁切。"] };
  }
  finalBytes = await sharp(finalBytes).resize(puppetManifest.canvas.width, puppetManifest.canvas.height, { fit: "contain", background: {r:0,g:0,b:0,alpha:0} }).png().toBuffer();
  await Promise.all([
    writeFile(join(shadowAssetDirectory, `${key}.png`), finalBytes),
    writeFile(auditPath, JSON.stringify(audit), "utf8"),
    writeFile(deliveryRigPath, JSON.stringify(puppetManifest), "utf8"),
    writeFile(join(shadowCacheDirectory, `${key}.rig-audit.json`), JSON.stringify(rigAudit), "utf8"),
  ]);
  return { url: publicPath(`/generated/shadow/${key}.png`), audit, rigAudit, cached };
}

function injectDianjingReturn(html: string): string {
  const suiteBasePath = publicBasePath.replace(/\/scene$/, "");
  const returnUrl = process.env.DIANJING_RETURN_URL?.trim() || (suiteBasePath ? `${suiteBasePath}/` : "/");
  const returnHref = `${returnUrl}${returnUrl.includes("?") ? "&" : "?"}returningFrom=shadow&realmDone=shadow`;
  const control = `<a id="dianjing-return" href="${returnHref}" onclick="return window.__DIANJING_RETURN__(event)" aria-label="返回三境大厅">← 返回三境</a><style>#dianjing-return{position:fixed;z-index:2147483647;top:14px;left:14px;padding:9px 13px;border:1px solid rgba(240,216,170,.38);border-radius:2px;background:rgba(18,9,6,.86);box-shadow:0 8px 28px rgba(0,0,0,.28);color:#f0d8aa;font:12px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.08em;text-decoration:none;backdrop-filter:blur(10px)}#dianjing-return:hover{background:#64251b;color:#fff3d8}@media(max-width:700px){#dianjing-return{top:9px;left:9px;padding:8px 10px;font-size:11px}}</style>`;
  const transitionSkip = `<button id="dianjing-transition-skip" type="button">跳过转场</button><style id="dianjing-transition-skip-style">#dianjing-transition-skip{display:none;position:fixed;z-index:2147483647;top:18px;right:22px;border:0;border-bottom:1px solid rgba(238,218,182,.34);padding:7px 1px;color:rgba(244,225,190,.72);background:transparent;cursor:pointer;font:9px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.16em;text-shadow:0 2px 12px #000}html.dianjing-revealing #dianjing-transition-skip,html.dianjing-returning #dianjing-transition-skip{display:block}#dianjing-transition-skip:hover{border-color:#c36b57;color:#fff0d2}@media(max-width:700px){#dianjing-transition-skip{top:12px;right:13px}}</style><script id="dianjing-transition-skip-script">(function(){var b=document.getElementById('dianjing-transition-skip');if(!b)return;var hideAfterReveal=function(){setTimeout(function(){if(!document.documentElement.classList.contains('dianjing-returning'))b.style.display='none'},3300)};if(document.documentElement.dataset.playbackAssetsReady==='1')hideAfterReveal();else addEventListener('dianjing:playback-ready',hideAfterReveal,{once:true});b.addEventListener('click',function(){if(document.documentElement.classList.contains('dianjing-returning')){var target=new URL(${JSON.stringify(returnUrl)},location.href);target.searchParams.set('returningFrom','shadow');target.searchParams.set('realmDone','shadow');location.assign(target.href);return}window.__DIANJING_SKIP_ENTRANCE__=true;document.documentElement.classList.remove('dianjing-revealing','dianjing-ready');b.style.display='none'})})()</script>`;
  const reveal = `<div id="dianjing-entrance-reveal" aria-hidden="true"><span>典境 · 揭幕</span><strong>皮影境</strong><i></i></div><style>#dianjing-entrance-reveal{display:none}html.dianjing-revealing #dianjing-entrance-reveal{position:fixed;z-index:2147483646;inset:0;display:grid;place-content:center;overflow:hidden;isolation:isolate;background:radial-gradient(circle at 50% 46%,#090806 0,#030303 43%,#000 100%);color:#edddbc;pointer-events:none;animation:dianjing-reveal 3s .08s cubic-bezier(.22,.62,.18,1) both}html.dianjing-revealing #dianjing-entrance-reveal:before{content:"";position:absolute;z-index:0;inset:0;opacity:.13;mix-blend-mode:soft-light;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.82' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.32'/%3E%3C/svg%3E");animation:dianjing-grain .28s steps(2,end) infinite}html.dianjing-revealing #dianjing-entrance-reveal:after{content:"";position:absolute;z-index:0;inset:-12%;background:radial-gradient(circle at 50% 46%,rgba(255,244,215,.14),transparent 33%);animation:dianjing-exposure 3s ease both}#dianjing-entrance-reveal span,#dianjing-entrance-reveal strong,#dianjing-entrance-reveal i{position:relative;z-index:1;justify-self:center}#dianjing-entrance-reveal span{color:rgba(226,193,135,.5);font:10px system-ui;letter-spacing:.42em}#dianjing-entrance-reveal strong{margin:19px 0 22px;font:400 clamp(38px,6vw,72px)/1 "Songti SC","STSong",serif;letter-spacing:.22em}#dianjing-entrance-reveal i{width:76px;height:1px;background:linear-gradient(90deg,transparent,#a53c31,transparent)}@keyframes dianjing-reveal{0%,22%{opacity:1;visibility:visible;filter:brightness(1)}100%{opacity:0;visibility:hidden;filter:brightness(1.35)}}@keyframes dianjing-exposure{0%,20%{opacity:0;transform:scale(.82)}68%{opacity:.9}100%{opacity:0;transform:scale(1.42)}}@keyframes dianjing-grain{0%{transform:translate(0,0) scale(1.02)}33%{transform:translate(-1%,.8%) scale(1.03)}66%{transform:translate(.8%,-1%) scale(1.02)}100%{transform:translate(-.6%,.7%) scale(1.03)}}</style><script>if(new URLSearchParams(location.search).get('entrance')==='1')document.documentElement.classList.add('dianjing-revealing')</script>`;
  const revealArrival = `<style id="dianjing-world-arrive">#dianjing-entrance-reveal>span,#dianjing-entrance-reveal>strong,#dianjing-entrance-reveal>i{display:none}html.dianjing-revealing #dianjing-entrance-reveal{background:#020202}html.dianjing-revealing #dianjing-entrance-reveal:before,html.dianjing-revealing #dianjing-entrance-reveal:after{display:none}html.dianjing-revealing:not(.dianjing-ready) #dianjing-entrance-reveal{display:none!important;animation:none!important}html.dianjing-revealing.dianjing-ready #dianjing-entrance-reveal{display:grid!important;animation:dianjing-reveal 3s .08s cubic-bezier(.22,.62,.18,1) both!important}html.dianjing-revealing.dianjing-ready body>*:not(#dianjing-entrance-reveal):not(#dianjing-return):not(style):not(script){animation:dianjing-focus-in 3s cubic-bezier(.2,.62,.18,1) both}@keyframes dianjing-focus-in{0%{filter:brightness(.28) saturate(.58) blur(9px);opacity:.58}34%{filter:brightness(.46) saturate(.7) blur(6px);opacity:.76}72%{filter:brightness(.82) saturate(.9) blur(1.8px);opacity:.95}100%{filter:brightness(1) saturate(1) blur(0);opacity:1}}</style>`;
  const criticalStyle = `<style id="dianjing-critical-entrance">html.dianjing-revealing,html.dianjing-revealing body{background:#020202!important}html.dianjing-revealing:before{content:"";position:fixed;z-index:2147483647;inset:0;background:#020202;pointer-events:none}html.dianjing-revealing #dianjing-return{opacity:0;pointer-events:none}html.dianjing-revealing.dianjing-ready #dianjing-return{animation:dianjing-return-in .45s 2.75s ease forwards}html.dianjing-revealing.dianjing-ready:before{animation:dianjing-critical-reveal 3s cubic-bezier(.22,.62,.18,1) both}@keyframes dianjing-critical-reveal{0%,22%{opacity:1;visibility:visible}100%{opacity:0;visibility:hidden}}@keyframes dianjing-return-in{to{opacity:1;pointer-events:auto}}</style>`;
  const criticalScript = `<script id="dianjing-critical-script">if(new URLSearchParams(location.search).get('entrance')==='1'){document.documentElement.classList.add('dianjing-revealing');var dianjingRelease=function(){if(document.documentElement.classList.contains('dianjing-ready')||!document.documentElement.classList.contains('dianjing-revealing'))return;document.documentElement.classList.add('dianjing-ready')};if(document.documentElement.dataset.playbackAssetsReady==='1')dianjingRelease();else addEventListener('dianjing:playback-ready',dianjingRelease,{once:true});setTimeout(dianjingRelease,12000)}</script>`;
  const returnMotionUnified = `<style id="dianjing-return-motion">:root{color-scheme:dark;background:#020202}html,body{background:#020202}#dianjing-return-transition{position:fixed;z-index:2147483647;inset:0;overflow:hidden;background:#000;opacity:0;visibility:hidden;pointer-events:all;transition:opacity 1.08s .52s cubic-bezier(.46,0,.2,1),visibility 0s 4.2s}#dianjing-return-transition.closing{opacity:1;visibility:visible}#dianjing-return-transition i{position:absolute;top:50%;left:50%;width:10px;height:10px;border-radius:50%;background:radial-gradient(circle,#fffdf8 0 38%,#faf6ee 70%,#f5f0e6 100%);box-shadow:0 0 18px #fff8;opacity:0;transform:translate(-50%,-50%) scale(.08)}#dianjing-return-transition.blooming i{animation:dianjing-return-bloom 2.4s cubic-bezier(.64,0,.1,1) both}html.dianjing-returning body>*:not(#dianjing-return-transition):not(style):not(script){animation:dianjing-return-out 1.7s cubic-bezier(.52,0,.18,1) both}@keyframes dianjing-return-out{0%{filter:brightness(1) saturate(1) blur(0);opacity:1;transform:scale(1)}24%{filter:brightness(.94) saturate(.94) blur(2px);opacity:1;transform:scale(.996)}58%{filter:brightness(.56) saturate(.68) blur(7px);opacity:.82;transform:scale(.982)}100%{filter:brightness(0) saturate(.18) blur(16px);opacity:0;transform:scale(.94)}}@keyframes dianjing-return-bloom{0%{opacity:0;transform:translate(-50%,-50%) scale(.22)}4%{opacity:1;transform:translate(-50%,-50%) scale(.46)}18%{opacity:1;transform:translate(-50%,-50%) scale(.8)}34%{opacity:1;transform:translate(-50%,-50%) scale(1.9)}50%{opacity:1;transform:translate(-50%,-50%) scale(5)}68%{opacity:1;transform:translate(-50%,-50%) scale(20)}84%{opacity:1;transform:translate(-50%,-50%) scale(95)}100%{opacity:1;transform:translate(-50%,-50%) scale(460);box-shadow:0 0 110px #fffb}}@media(prefers-reduced-motion:reduce){#dianjing-return-transition{transition:none!important}html.dianjing-returning body>*{animation-duration:.01ms!important}}</style><script id="dianjing-return-script">(function(){var clean=function(){document.querySelectorAll('#dianjing-return-transition').forEach(function(node){node.remove()});document.documentElement.classList.remove('dianjing-returning');window.__dianjingReturning=false};addEventListener('pageshow',clean);window.__DIANJING_RETURN__=function(e){e.preventDefault();if(window.__dianjingReturning)return false;window.__dianjingReturning=true;var target=new URL(${JSON.stringify(returnUrl)},location.href);target.searchParams.set('returningFrom','shadow');target.searchParams.set('realmDone','shadow');var navigated=false;var go=function(){if(navigated)return;navigated=true;location.assign(target.href)};if(matchMedia('(prefers-reduced-motion: reduce)').matches){go();return false}var o=document.createElement('div');o.id='dianjing-return-transition';o.innerHTML='<i></i>';document.body.appendChild(o);document.documentElement.classList.add('dianjing-returning');var bloomStarted=false;var beginBloom=function(){if(bloomStarted)return;bloomStarted=true;o.classList.add('blooming');var light=o.querySelector('i');light.addEventListener('animationend',go,{once:true});setTimeout(go,2650)};o.addEventListener('transitionend',function(event){if(event.target===o&&event.propertyName==='opacity')beginBloom()},{once:true});o.getBoundingClientRect();requestAnimationFrame(function(){requestAnimationFrame(function(){o.classList.add('closing')})});setTimeout(beginBloom,1950);return false}})()</script>`;
  const criticalPaint = `<style id="dianjing-critical-paint">:root{color-scheme:dark;background:#020202}html,body{min-height:100%;margin:0;background:#020202}</style>`;
  let output = html;
  output = output
    .replace(/<style id="dianjing-return-(?:motion|tuning|tuning-v2|tuning-v3)">[\s\S]*?<\/style>/gi, "")
    .replace(/<script id="dianjing-return-(?:script|tuning-script|tuning-script-v2|tuning-script-v3)">[\s\S]*?<\/script>/gi, "")
    .replace(/<style id="dianjing-critical-paint">[\s\S]*?<\/style>/gi, "");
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
  output = output
    .replaceAll("z-index:2147483647;inset:0", "z-index:2147483645;inset:0")
    .replace("var dianjingRelease=function(){if(", "var dianjingRelease=function(){if(window.__DIANJING_SKIP_ENTRANCE__||");
  const staticReturnTarget = `new URL(${JSON.stringify(returnUrl)},location.href)`;
  const dynamicReturnTarget = `(function(){var markers=['/generated-shadowplays/','/shadow-experiences/'];for(var i=0;i<markers.length;i+=1){var at=location.pathname.indexOf(markers[i]);if(at>=0)return new URL((location.pathname.slice(0,at)||'')+'/',location.href)}return ${staticReturnTarget}})()`;
  output = output.replaceAll(staticReturnTarget, dynamicReturnTarget);
  const syncReturnLink = `var DIANJING_DYNAMIC_RETURN='dianjing-dynamic-return-v2';var dianjingSyncReturnLink=function(){var link=document.getElementById('dianjing-return');if(!link)return;var target=${dynamicReturnTarget};target.searchParams.set('returningFrom','shadow');target.searchParams.set('realmDone','shadow');link.href=target.href};if(document.readyState==='loading')addEventListener('DOMContentLoaded',dianjingSyncReturnLink,{once:true});else dianjingSyncReturnLink();`;
  output = output.replace('<script id="dianjing-return-script">(function(){', `<script id="dianjing-return-script">(function(){${syncReturnLink}`);
  if (!output.includes('id="dianjing-mobile-return-space"')) output = output.replace(/<head([^>]*)>/i, '<head$1><style id="dianjing-mobile-return-space">@media(max-width:700px){body{padding-top:46px;box-sizing:border-box}}</style>');
  if (!/rel=["'](?:shortcut )?icon["']/i.test(output)) output = output.replace(/<head([^>]*)>/i, '<head$1><link rel="icon" href="data:,">');
  return injectShadowPageRecovery(output);
}

function scopeGeneratedShadowText(value: string): string {
  if (!publicBasePath) return value;
  // Scope literal asset files only; changing startsWith("/generated/") would
  // make the player's own URL resolver prepend the deployment path twice.
  return value.replace(/(["'])\/generated\/(?=[^"'\s]+\.(?:png|jpe?g|webp|svg|json)(?:[?#][^"'\s]*)?["'])/gi, `$1${publicBasePath}/generated/`);
}

function shadowHtml(): string {
  return injectDianjingReturn(`<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>典籍皮影戏</title><link rel="stylesheet" href="styles.css"></head><body><main class="theatre"><header><div><small id="era"></small><strong id="title"></strong></div><span id="chapter"></span></header><section class="stage" id="stage"><div class="camera" id="camera"><img class="world" id="world" alt=""><div class="backlight" id="backlight"></div><div class="scenic-depth far"></div><div class="particles" id="particles"></div><div class="prop-layer" id="propLayer"></div><div class="actor-layer" id="actorLayer"></div><div class="fx-layer" id="fxLayer"></div><div class="scenic-depth near"></div></div><div class="curtain left"></div><div class="curtain right"></div><div class="ink"></div><div class="caption" id="caption"><small id="kicker"></small><div><b id="speaker"></b><p id="plain"></p></div><footer><span>原文</span><p id="source"></p></footer></div><div class="transition" id="transition"></div><div class="opening" id="opening"><small id="openingEra"></small><strong id="openingTitle"></strong><span>角色造型 × 逐幕动作 × 网页舞台特效</span></div><div class="ending" id="ending"><small>尾声</small><strong id="endingText"></strong><button id="replay">再看一遍</button></div><div class="frame"></div></section><footer class="controls"><button id="play">▶ <span>播放</span></button><div class="timeline" id="timeline"><i id="progress"></i></div><time id="time"></time><button id="sound">声场：关</button></footer><nav id="nav"></nav></main><script src="script.js"></script></body></html>`);
}

function shadowStyles(): string {
  return `:root{--paper:#efd9a6;--red:#9b382d}*{box-sizing:border-box}html,body{margin:0;min-height:100%;background:#090504;color:var(--paper);font-family:"Songti SC","STSong",serif}body{display:grid;place-items:center}.theatre{width:min(100vw,1420px);min-height:100vh;display:grid;grid-template-rows:58px minmax(540px,1fr) 52px auto;background:#100806}header{display:flex;align-items:center;justify-content:space-between;padding:0 22px;border-bottom:1px solid #754623;background:#130a07}header div{display:flex;align-items:center;gap:14px}header small{color:#a78659;letter-spacing:.16em}header strong{font-size:20px;letter-spacing:.17em}header>span{font-size:12px;color:#c6a576}.stage{position:relative;overflow:hidden;isolation:isolate;background:#b6854c}.world{position:absolute;z-index:0;inset:0;width:100%;height:100%;object-fit:cover;filter:sepia(.12) brightness(.82);transition:.45s}.backlight{position:absolute;z-index:1;inset:0;background:radial-gradient(circle at 50% 48%,#f5d79e44,#c18d4f22 55%,#180b07a8 100%);mix-blend-mode:screen;animation:light 2.7s steps(7,end) infinite}.curtain{position:absolute;z-index:7;top:-3%;bottom:-3%;width:11%;background:repeating-linear-gradient(88deg,#260604 0 14px,#67160f 15px 28px,#230604 29px 42px);box-shadow:0 0 28px #000b;animation:curtain 4s ease-in-out infinite alternate}.curtain.left{left:-5%;transform-origin:left}.curtain.right{right:-5%;transform-origin:right;animation-delay:-2s}.actor-layer,.prop-layer{position:absolute;z-index:12;inset:0}.prop-layer{z-index:10}.prop{position:relative;display:inline-block;margin:12px 5px;padding:5px 9px;border:2px solid #4a2115;background:#deb97b;color:#52261a;font-size:12px;box-shadow:0 5px 12px #1b080555}.puppet{position:absolute;bottom:7%;width:18%;aspect-ratio:11/20;opacity:0;transform-origin:50% 93%;filter:drop-shadow(8px 12px 4px #120a0788)}.puppet.on{opacity:1}.puppet svg{width:100%;height:100%;overflow:visible}.puppet .part{transform-box:fill-box}.puppet .head{transform-origin:50% 82%}.puppet .lu,.puppet .ru{transform-origin:50% 12%}.puppet .lf,.puppet .rf{transform-origin:50% 8%}.puppet .ll,.puppet .rl{transform-origin:50% 8%}.joint{fill:#bd7b36;stroke:#25120d;stroke-width:3}.piece{stroke:#1f100d;stroke-width:3;stroke-linejoin:round}.rod{stroke:#1d100c88;stroke-width:2}.name{position:absolute;left:50%;top:2%;transform:translateX(-50%);padding:3px 6px;background:#7e2d26;color:#f2d8a3;font:10px system-ui;white-space:nowrap}.ink{position:absolute;z-index:21;inset:0;pointer-events:none;background:radial-gradient(circle at 50% 44%,transparent 38%,#160a0788 100%)}.particles{position:absolute;z-index:9;inset:0;pointer-events:none}.particles:before,.particles:after{content:"";position:absolute;width:7px;height:7px;border-radius:50%;opacity:.7}.stage[data-effect="fire"] .particles:before,.stage[data-effect="impact"] .particles:before{left:35%;bottom:18%;background:#ffb14d;box-shadow:40px -30px #f06a2d,90px -8px #ffcd6b,150px -55px #ef7b30;animation:sparks 1.4s infinite}.stage[data-effect="rain"] .particles{background:repeating-linear-gradient(104deg,transparent 0 40px,#d6e3dd33 41px 43px,transparent 44px 70px);animation:rain .8s linear infinite}.stage[data-effect="wind"] .world{animation:drift 5s ease-in-out infinite alternate}.stage[data-effect="impact"]{animation:shake .38s ease-out}.caption{position:absolute;z-index:30;left:5%;bottom:5%;width:min(760px,66%);padding:15px 20px;background:linear-gradient(90deg,#170c09ee,#170c09b5);border-left:4px solid #a64331;transition:.18s}.caption.switch{opacity:0;transform:translateY(6px)}.caption>small{color:#bd925c;letter-spacing:.17em;font:10px system-ui}.caption>div{display:flex;gap:13px;align-items:flex-start;margin-top:8px}.caption b{padding:6px 8px;background:#8f3028;color:#fff0d5;font:700 12px system-ui;white-space:nowrap}.caption p{margin:0}.caption>div p{font-size:clamp(22px,2.3vw,34px);line-height:1.38;color:#fff7e8}.caption footer{display:flex;gap:12px;margin-top:8px;color:#b89c78;font:11px/1.5 system-ui}.caption footer span{border:1px solid #70513b;padding:1px 6px;height:max-content}.transition{position:absolute;z-index:40;inset:0;visibility:hidden;background:#160b08}.transition.go{visibility:visible;animation:wipe .7s ease both}.opening,.ending{position:absolute;z-index:45;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;background:radial-gradient(circle,#623b24ee,#0d0705fa);transition:.65s}.opening.off{opacity:0;visibility:hidden}.opening small,.ending small{color:#c59a61;letter-spacing:.26em}.opening strong{font-size:clamp(42px,7vw,82px);font-weight:500;letter-spacing:.18em;margin:17px}.opening span{color:#a88a63}.ending{opacity:0;visibility:hidden}.ending.show{opacity:1;visibility:visible}.ending strong{font-size:clamp(24px,4vw,48px);font-weight:500;margin:15px}.ending button{padding:9px 18px;border:1px solid #9e653e;background:#4d1c17;color:#f1d8a7}.frame{position:absolute;z-index:50;inset:0;pointer-events:none;border:12px solid #2a100d;box-shadow:inset 0 0 0 2px #8f4a2b,inset 0 0 90px #100604}.controls{display:flex;align-items:center;gap:14px;padding:0 20px;border-top:1px solid #603a24;background:#120906}.controls button{border:0;background:none;color:#d1ae78;cursor:pointer}.timeline{position:relative;flex:1;height:16px;cursor:pointer}.timeline:before{content:"";position:absolute;left:0;right:0;top:7px;height:2px;background:#5c402a}.timeline i{position:absolute;left:0;top:7px;height:2px;background:#c45f3f;width:0}.controls time{font:10px monospace;color:#957c5d}nav{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(80px,1fr);overflow:auto;background:#140b08;border-top:1px solid #4e2f20}nav button{min-height:50px;border:0;border-right:1px solid #3a2418;background:none;color:#846d51;font:11px system-ui;cursor:pointer}nav button.active{color:#f0d09b;background:#64251b33;box-shadow:inset 0 3px #aa4934}nav small{display:block;color:#784b31;font-size:9px;margin-bottom:4px}@keyframes light{50%{opacity:.76}}@keyframes curtain{to{transform:rotate(1.3deg) scaleX(1.05)}}@keyframes sparks{to{transform:translate(50px,-90px);opacity:0}}@keyframes rain{to{background-position:50px 100px}}@keyframes drift{to{transform:scale(1.03) translateX(-1%)}}@keyframes shake{30%{transform:translateX(-7px)}60%{transform:translateX(5px)}}@keyframes wipe{0%{clip-path:inset(0 100% 0 0)}45%{clip-path:inset(0)}100%{clip-path:inset(0 0 0 100%)}}@media(max-width:760px){.theatre{grid-template-rows:52px minmax(520px,1fr) 48px auto}header small{display:none}.puppet{width:25%}.caption{left:3%;width:94%}.caption>div p{font-size:20px}.caption footer{font-size:9px}}`;
}

async function shadowMasterHtml(): Promise<string> {
  const runtimeVersion = shadowRuntimeVersion(await readFile(shadowRuntimeMasterPath, "utf8"));
  if (!runtimeVersion) throw new Error("皮影播放器缺少运行版本标识");
  return injectDianjingReturn(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="theme-color" content="#130b08" />
  <title>典籍皮影戏</title>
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
            <img class="backdrop world" id="world" alt="皮影戏舞台背景" />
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
          <div class="ending" id="ending"><small>尾声</small><strong id="endingText"></strong><button id="replay">再看一遍</button></div>
          <div class="frame"></div>
        </div>
      </div>
      <div class="caption" id="caption">
        <small id="kicker"></small>
        <blockquote id="plain" aria-label="白话台词"></blockquote>
        <p class="source-citation"><span id="sourceLabel">原文</span><cite id="source"></cite></p>
      </div>
      <footer class="controls">
        <button id="play" aria-label="播放或暂停"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7Z"/></svg><span>播放</span></button>
        <div class="timeline" id="timeline"><i id="progress"></i></div>
        <time id="time"></time>
        <button id="sound" aria-label="开启或关闭数字锣鼓">锣鼓：关</button>
      </footer>
    </section>
    <nav class="chapters" id="nav"></nav>
  </main>
  <script src="./script.js?v=${shadowTemplateId}&amp;runtime=${runtimeVersion}"></script>
</body>
</html>`);
}

async function shadowMasterStyles(): Promise<string> {
  const inherited = await readFile(shouzhudaituMasterStylesPath, "utf8");
  return `${inherited}

/* 数据驱动母版适配：舞台、排版和播放框架直接继承《守株待兔》。 */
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

function shadowMasterScript(blueprint: ShadowBlueprint, roleAssets: Record<string, string>, settingAssets: Record<string, string>, propAssets: Record<string, string>): string {
  return `${shadowScript(blueprint, roleAssets, settingAssets, propAssets)}
document.documentElement.dataset.shadowTemplate='shouzhudaitu-master';
document.documentElement.style.setProperty('--chapter-count',String(DATA.scenes.length));
document.head.insertAdjacentHTML('beforeend','<style>.image-puppet{filter:drop-shadow(6px 12px 5px #0008)!important}.image-puppet .name{display:none!important}.story-prop b{display:none!important}.opening strong{font-size:clamp(38px,6vw,72px)!important;max-width:86%;text-align:center;line-height:1.18;letter-spacing:.18em!important;text-indent:.18em;text-wrap:balance}.rig-dragon{width:36%!important}</style>');
stage.onpointermove=e=>{const r=stage.getBoundingClientRect();stage.style.setProperty('--px',(((e.clientX-r.left)/r.width-.5)*-8)+'px');stage.style.setProperty('--py',(((e.clientY-r.top)/r.height-.5)*-5)+'px')};
`;
}

function safeScriptJson(value: unknown): string { return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029"); }

async function replaceGeneratedPlayerFile(path: string, content: string): Promise<void> {
  // Publish a complete file owned by the running service, including when an old
  // deployment left a read-only/root-owned player in this writable directory.
  const temporary = `${path}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    await writeFile(temporary, content, "utf8");
    await rename(temporary, path);
  } finally { await rm(temporary, { force: true }); }
}

async function compiledShadowMasterScript(blueprint: ShadowBlueprint, roleAssets: Record<string, string>, settingAssets: Record<string, string>, propAssets: Record<string, string>, puppetManifests: Record<string, PuppetManifest>, stageLayers: Record<string, StageLayerBundle> = {}): Promise<string> {
  const runtime = await readFile(shadowRuntimeMasterPath, "utf8");
  if (blueprint.scenes.some((scene) => (scene.cast.length > 0 && scene.tracks.length < 1) || scene.performance.phrases.some((phrase) => phrase.actionId !== "direct-joint-track"))) throw new Error("皮影播放器只接受已明确写好的逐关节动作，不再接受动作库名称");
  return `const DATA=${safeScriptJson({ ...blueprint, roleAssets, settingAssets, propAssets, puppetManifests, stageLayers, skeletonWorkflowVersion: SKELETON_WORKFLOW_VERSION })};\nconst splitRootFacing=${splitRootFacing.toString()};\nconst reachJointRange=${reachJointRange.toString()};\nconst sampleReachGoals=${sampleReachGoals.toString()};\nconst solveReachGroup=${solveReachGroup.toString()};\nconst solveReachPlacement=${solveReachPlacement.toString()};\nconst solveTwoBoneReach=${solveTwoBoneReach.toString()};\nconst rigPartMotionFactor=${rigPartMotionFactor.toString()};\nconst resolveRigChannelBindings=${resolveRigChannelBindings.toString()};\n${runtime}`;
}

function shadowScript(blueprint: ShadowBlueprint, roleAssets: Record<string, string>, settingAssets: Record<string, string>, propAssets: Record<string, string>): string {
  return `const DATA=${safeScriptJson({ ...blueprint, roleAssets, settingAssets, propAssets })};
const $=s=>document.querySelector(s),stage=$('#stage'),camera=$('#camera'),layer=$('#actorLayer'),world=$('#world'),backlight=$('#backlight'),propLayer=$('#propLayer'),fxLayer=$('#fxLayer'),chapter=$('#chapter'),caption=$('#caption'),kicker=$('#kicker'),speaker=$('#speaker'),plain=$('#plain'),source=$('#source'),playBtn=$('#play'),timeline=$('#timeline'),progress=$('#progress'),timeEl=$('#time'),opening=$('#opening'),ending=$('#ending'),nav=$('#nav');
document.head.insertAdjacentHTML('beforeend','<style>.image-puppet{height:auto!important;aspect-ratio:2/3;bottom:5%!important;overflow:visible}.image-puppet .actor-motion,.image-puppet .performance,.image-puppet .skin-rig{position:absolute;inset:0;transform-origin:50% 86%}.image-puppet .skin-rig{transform:scaleX(var(--flip,1));filter:drop-shadow(0 9px 4px rgba(38,13,5,.42))}.skin-part{position:absolute;inset:0;transform-origin:50% 50%;will-change:transform}.skin-part img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center bottom;pointer-events:none}.skin-part.body{clip-path:polygon(18% 28%,82% 28%,84% 76%,16% 76%)}.skin-part.head{clip-path:polygon(19% 0,81% 0,78% 35%,22% 35%);transform-origin:50% 30%}.skin-part.lu{clip-path:polygon(0 21%,45% 21%,46% 54%,0 61%);transform-origin:35% 31%}.skin-part.lf{clip-path:polygon(0 43%,45% 40%,47% 73%,0 76%);transform-origin:31% 49%}.skin-part.ru{clip-path:polygon(55% 21%,100% 21%,100% 61%,54% 54%);transform-origin:65% 31%}.skin-part.rf{clip-path:polygon(55% 40%,100% 43%,100% 76%,53% 73%);transform-origin:69% 49%}.skin-part.ll{clip-path:polygon(13% 67%,55% 67%,55% 100%,8% 100%);transform-origin:40% 70%}.skin-part.rl{clip-path:polygon(45% 67%,87% 67%,92% 100%,45% 100%);transform-origin:60% 70%}.image-puppet .name{z-index:20;top:-27px;background:#783226;color:#f6deac;border:1px solid #c98955;font-size:12px;letter-spacing:.12em}.image-puppet.is-speaking .name{background:#b33b2d;color:#fff5dc;box-shadow:0 0 18px rgba(255,133,58,.58)}.puppet-rods{position:absolute;inset:0;z-index:-1;opacity:.5}.puppet-rods:before,.puppet-rods:after{content:"";position:absolute;width:1px;height:65%;top:33%;background:rgba(36,18,9,.75);transform-origin:top}.puppet-rods:before{left:22%;transform:rotate(8deg)}.puppet-rods:after{right:22%;transform:rotate(-8deg)}.story-prop{position:absolute;z-index:2;color:#2b160d;filter:drop-shadow(0 5px 3px rgba(34,12,4,.35));transform-origin:center bottom}.story-prop b{position:absolute;left:50%;top:100%;transform:translateX(-50%);white-space:nowrap;padding:3px 7px;background:rgba(238,207,145,.86);border:1px solid #74321f;font-size:10px}.story-prop i{display:block;position:relative}.kind-thorn{width:90px;height:210px}.kind-thorn i,.kind-thorn i:before,.kind-thorn i:after{position:absolute;content:"";width:7px;height:190px;left:38px;bottom:0;background:#542819;border:2px solid #1d100a;border-radius:70% 20%;transform:rotate(-16deg)}.kind-thorn i:before{left:-22px;transform:rotate(12deg)}.kind-thorn i:after{left:22px;transform:rotate(-10deg)}.kind-sword{width:24px;height:185px}.kind-sword i{width:9px;height:170px;background:linear-gradient(90deg,#6f4b32,#f0d28c,#6a3622);border:2px solid #2b1209;transform:rotate(-19deg)}.kind-cart{width:250px;height:105px;border:9px solid #4d2617;background:rgba(139,68,35,.42)}.kind-cart:before,.kind-cart:after{content:"";position:absolute;bottom:-35px;width:58px;height:58px;border:8px solid #4b2415;border-radius:50%}.kind-cart:before{left:25px}.kind-cart:after{right:25px}.kind-door{width:155px;height:280px;border:12px solid #472115;background:linear-gradient(90deg,rgba(79,32,20,.7),rgba(167,89,44,.3),rgba(65,28,17,.72))}.kind-threshold{width:230px;height:22px;background:#4a2417;border:3px solid #21110b}.kind-scroll{width:150px;height:42px;background:#d6aa63;border:5px solid #5d2c19}.kind-cup{width:52px;height:45px;border:5px solid #55311d;border-radius:8px 8px 25px 25px;background:#b97936}.kind-seal{width:56px;height:56px;background:#8e3928;border:5px double #e1a852}.kind-generic{width:92px;height:60px;border:5px double #67341f;background:rgba(190,124,55,.65)}.stage[data-effect="impact"] .backlight{animation:impactLight .45s ease-in-out 2}.stage[data-effect="wind"] .curtain{animation:curtainSway 2.4s ease-in-out infinite}@keyframes impactLight{50%{opacity:.94;filter:brightness(1.8)}}@keyframes curtainSway{50%{transform:skewX(1.8deg) translateX(4px)}}</style>');
document.head.insertAdjacentHTML('beforeend','<style>.camera{position:absolute;z-index:0;inset:-3%;transform-origin:50% 55%;will-change:transform}.camera .world{inset:0;width:100%;height:100%}.camera .actor-layer,.camera .prop-layer,.camera .fx-layer{position:absolute;inset:0}.camera .fx-layer{z-index:16;overflow:hidden;pointer-events:none}.scenic-depth{position:absolute;inset:0;pointer-events:none}.scenic-depth.far{z-index:2;background:linear-gradient(180deg,rgba(255,224,165,.08),transparent 46%)}.scenic-depth.near{z-index:18;background:linear-gradient(90deg,rgba(30,9,5,.44),transparent 11% 89%,rgba(30,9,5,.44)),linear-gradient(0deg,rgba(26,9,5,.52),transparent 18%)}.scene-fx{position:absolute;transform:translate(-50%,-50%);mix-blend-mode:screen;will-change:transform,opacity}.fx-glow{width:28vw;height:28vw;border-radius:50%;background:radial-gradient(circle,rgba(255,221,138,.82),rgba(255,110,42,.18) 45%,transparent 70%)}.fx-impact{width:90px;height:90px;border:5px solid #ffd27a;border-radius:50%;box-shadow:0 0 34px #ff7138}.fx-ink,.fx-shadow{width:38vw;height:30vw;border-radius:48%;background:radial-gradient(ellipse,#190907cc 12%,#24100877 46%,transparent 72%);mix-blend-mode:multiply}.fx-mist,.fx-dust,.fx-water{width:58vw;height:18vw;border-radius:50%;background:radial-gradient(ellipse,rgba(232,217,177,.45),transparent 68%);filter:blur(13px)}.fx-water{background:repeating-radial-gradient(ellipse,transparent 0 13px,rgba(217,239,231,.45) 14px 16px,transparent 17px 25px);filter:none}.fx-rain,.fx-snow,.fx-leaves,.fx-embers{inset:-10%;width:auto;height:auto;background:repeating-linear-gradient(106deg,transparent 0 31px,rgba(228,239,232,.55) 32px 34px,transparent 35px 58px)}.fx-snow{background-image:radial-gradient(circle,#fff8 0 2px,transparent 3px);background-size:43px 47px}.fx-leaves{background-image:radial-gradient(ellipse,#986b2eaa 0 4px,transparent 5px);background-size:64px 42px}.fx-embers{background-image:radial-gradient(circle,#ffb34dbb 0 2px,transparent 3px);background-size:71px 55px}.story-prop.asset{background:none!important;border:0!important}.story-prop.asset img{display:block;width:100%;height:100%;object-fit:contain}.story-prop.held{left:48%;top:42%;bottom:auto;width:34%;height:34%;z-index:30;transform-origin:15% 18%}.rig-rabbit,.rig-tiger,.rig-animal{aspect-ratio:3/2!important;width:27%!important}.rig-rabbit .skin-part.body,.rig-tiger .skin-part.body,.rig-animal .skin-part.body{clip-path:polygon(14% 18%,88% 18%,92% 72%,10% 72%)}.rig-rabbit .skin-part.head,.rig-tiger .skin-part.head,.rig-animal .skin-part.head{clip-path:polygon(0 4%,43% 4%,48% 66%,0 72%);transform-origin:38% 52%}.rig-rabbit .skin-part.front,.rig-tiger .skin-part.front,.rig-animal .skin-part.front{clip-path:polygon(24% 43%,60% 40%,62% 100%,22% 100%);transform-origin:46% 48%}.rig-rabbit .skin-part.rear,.rig-tiger .skin-part.rear,.rig-animal .skin-part.rear{clip-path:polygon(57% 38%,96% 36%,100% 100%,56% 100%);transform-origin:70% 45%}.rig-rabbit .skin-part.tail,.rig-tiger .skin-part.tail,.rig-animal .skin-part.tail{clip-path:polygon(76% 8%,100% 4%,100% 58%,75% 54%);transform-origin:78% 45%}</style>');
document.head.insertAdjacentHTML('beforeend','<style>.rig-dragon{aspect-ratio:3/2!important;width:32%!important}.rig-dragon .skin-part.body{clip-path:polygon(8% 18%,94% 16%,96% 70%,6% 72%)}.rig-dragon .skin-part.head{clip-path:polygon(0 0,42% 0,46% 68%,0 74%);transform-origin:38% 52%}.rig-dragon .skin-part.front{clip-path:polygon(20% 40%,58% 38%,60% 100%,18% 100%);transform-origin:44% 46%}.rig-dragon .skin-part.rear{clip-path:polygon(56% 36%,96% 34%,100% 100%,54% 100%);transform-origin:70% 44%}.rig-dragon .skin-part.tail{clip-path:polygon(72% 4%,100% 0,100% 62%,70% 58%);transform-origin:76% 44%}</style>');
document.head.insertAdjacentHTML('beforeend','<style>.opening strong{font-size:clamp(34px,5vw,64px);max-width:88%;text-align:center;line-height:1.2;letter-spacing:.08em;text-wrap:balance}</style>');
$('#era').textContent=DATA.era;$('#title').textContent=DATA.title;$('#openingEra').textContent=DATA.era;$('#openingTitle').textContent=DATA.title;$('#endingText').textContent=DATA.ending;document.title=DATA.title+' · 皮影微剧';
const roleNames=Object.fromEntries(DATA.roles.map(r=>[r.id,r.name]));
function makeRig(role){const el=document.createElement('div');el.className='puppet image-puppet rig-'+role.rig;el.dataset.role=role.id;const src=DATA.roleAssets[role.id],animal=['rabbit','tiger','dragon','animal'].includes(role.rig),parts=animal?['body','front','rear','tail','head']:['body','ll','rl','lu','lf','ru','rf','head'];el.innerHTML='<span class="name">'+role.name+'</span><div class="actor-motion"><div class="performance"><div class="skin-rig">'+parts.map(part=>'<div class="skin-part '+part+'"><img src="'+src+'" alt=""></div>').join('')+'<span class="puppet-rods"></span></div></div></div>';layer.appendChild(el);const motion=el.querySelector('.actor-motion'),performance=el.querySelector('.performance');return{el,root:motion,performance,head:el.querySelector('.head'),lu:el.querySelector('.lu'),lf:el.querySelector('.lf'),ru:el.querySelector('.ru'),rf:el.querySelector('.rf'),ll:el.querySelector('.ll'),rl:el.querySelector('.rl'),front:el.querySelector('.front'),rear:el.querySelector('.rear'),tail:el.querySelector('.tail')}}
const playableRoles=DATA.roles.filter(r=>r.id!=='narrator'&&!/旁白/.test(r.name)),roleDefs=Object.fromEntries(playableRoles.map(r=>[r.id,r])),actorPools=Object.fromEntries(playableRoles.map(r=>[r.id,[makeRig(r)]])),cast=Object.fromEntries(playableRoles.map(r=>[r.id,actorPools[r.id][0]]));function ensureActor(roleId,index){const pool=actorPools[roleId],role=roleDefs[roleId];if(!pool||!role)return null;while(pool.length<=index)pool.push(makeRig(role));return pool[index]}function allActors(){return Object.values(actorPools).flat()}const propNames=Object.fromEntries(DATA.props.map(p=>[p.id,p.name]));let animations=[],activeActors=[],elapsed=0,current=-1,playing=false,last=0,raf=0;const starts=[];let total=0;DATA.scenes.forEach(s=>{starts.push(total);total+=s.duration});
function clear(){animations.forEach(a=>a.cancel());animations=[]}function findScene(t){for(let i=DATA.scenes.length-1;i>=0;i--)if(t>=starts[i])return i;return 0}function fmt(ms){const s=Math.floor(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function cameraFrames(direction){const valid=value=>typeof value==='string'&&CSS.supports('transform',value);const from=valid(direction?.from)?direction.from:'none';return[{offset:0,transform:from},{offset:1,transform:valid(direction?.to)?direction.to:from}]}
function animate(target,frames,duration,local=0,easing='cubic-bezier(.22,.72,.25,1)'){if(!target)return;const normalized=({easeInOut:'ease-in-out',easeIn:'ease-in',easeOut:'ease-out'}[easing]||easing);const a=target.animate(frames,{duration,easing:normalized,fill:'both'});a.currentTime=Math.max(0,Math.min(local,duration));if(!playing)a.pause();animations.push(a)}function motionTransform(value,joint){const factor=joint==='head'?.9:joint==='root'?1:.92,limit=joint==='head'?34:joint==='root'?20:(joint==='ll'||joint==='rl')?58:86;return value.replace(/rotate\\((-?[0-9.]+)deg\\)/g,(_,n)=>'rotate('+(Math.max(-limit,Math.min(limit,Number(n)*factor)))+'deg)')}
function propKind(id,name){const value=id+' '+name;if(/thorn|荆/.test(value))return'thorn';if(/sword|剑|刀/.test(value))return'sword';if(/cart|车/.test(value))return'cart';if(/door|门/.test(value))return'door';if(/threshold|门槛/.test(value))return'threshold';if(/scroll|简|书|诏/.test(value))return'scroll';if(/cup|酒|盏/.test(value))return'cup';if(/seal|印|玦|玉/.test(value))return'seal';return'generic'}
function renderDirectedStage(s,local){
  allActors().forEach(p=>p.el.querySelectorAll('.story-prop.held').forEach(node=>node.remove()));propLayer.innerHTML='';fxLayer.innerHTML='';
  const propNodes={};
  s.props.forEach((id,n)=>{const def=DATA.props.find(p=>p.id===id);if(!def)return;const node=document.createElement('span');node.className='story-prop asset';node.dataset.prop=id;node.style.width=(72*def.scale)+'px';node.style.height=(108*def.scale)+'px';node.innerHTML='<img src="'+DATA.propAssets[id]+'" alt="'+def.name+'">';const actor=activeActors.find(item=>item.roleId===def.ownerRoleId);const joint=actor&&def.attachTo!=='stage'?actor.p[def.attachTo]:null;if(joint){node.classList.add('held');joint.appendChild(node)}else{node.style.left=(14+n*15)+'%';node.style.bottom=(9+(n%2)*7)+'%';propLayer.appendChild(node)}propNodes[id]=node});
  s.propTracks.forEach(track=>{const node=propNodes[track.propId];if(node)animate(node,track.frames,s.duration,local,'cubic-bezier(.18,.75,.2,1)')});
  s.stageEffects.forEach((cue,index)=>{const node=document.createElement('i');node.className='scene-fx fx-'+cue.kind;node.style.left=cue.x+'%';node.style.top=cue.y+'%';node.style.setProperty('--intensity',cue.intensity);fxLayer.appendChild(node);let a=Math.max(0,cue.start),b=Math.min(1,cue.end),peak=Math.min(b,a+.08),transform='translate(-50%,-50%) scale(1)';if(cue.kind==='impact')transform='translate(-50%,-50%) scale(4.5)';else if(['dust','mist','water'].includes(cue.kind))transform='translate(calc(-50% + 70px),calc(-50% - 16px)) scale(1.25)';else if(['rain','snow','leaves','embers'].includes(cue.kind))transform='translate(-50%,calc(-50% + 90px))';animate(node,[{offset:0,opacity:0,transform:'translate(-50%,-50%) scale(.35)'},{offset:a,opacity:0,transform:'translate(-50%,-50%) scale(.35)'},{offset:peak,opacity:cue.intensity,transform:'translate(-50%,-50%) scale(1)'},{offset:b,opacity:cue.kind==='impact'?0:cue.intensity*.45,transform},{offset:1,opacity:0,transform}],s.duration,local,'cubic-bezier(.2,.65,.2,1)')});
  const lightColor=s.effect==='rain'?'#8bb7c955':s.effect==='fire'?'#ff8b3c77':s.effect==='impact'?'#ffd47788':'#f5d79e55';backlight.style.setProperty('--light-color',lightColor);backlight.title=s.lighting;animate(backlight,[{offset:0,opacity:.68,filter:'brightness(.92)'},{offset:.45,opacity:s.effect==='impact'?1:.84,filter:s.effect==='impact'?'brightness(1.8)':'brightness(1.08)'},{offset:1,opacity:.74,filter:'brightness(1)'}],s.duration,local,'ease-in-out');
  animate(camera,cameraFrames(s.camera),s.duration,local,s.camera.easing||'ease-in-out');const t=$('#transition');t.dataset.kind=s.transition;
}
renderProps=renderDirectedStage;
performanceFrames=()=>[{offset:0,transform:'translate(0,0) rotate(0deg)',opacity:1},{offset:1,transform:'translate(0,0) rotate(0deg)',opacity:1}];
function renderProps(s,local){const focus=s.cast.find(v=>v.roleId===s.speaker)||s.cast[0],text=s.title+' '+s.plain;propLayer.innerHTML=s.props.map((id,n)=>{const name=propNames[id]||id,kind=propKind(id,name);let left=18+n*15,bottom=10+(n%2)*7,extra='';if(kind==='thorn'){const owner=s.cast.find(v=>/廉|将|武/.test(roleNames[v.roleId]||''))||focus;left=(owner?owner.x:62)+1;bottom=21;extra='transform:rotate(-12deg);z-index:1'}else if(kind==='sword'){const owner=s.cast.find(v=>/廉|将|武|项/.test(roleNames[v.roleId]||''))||focus;left=(owner?owner.x:42)+3;bottom=17;extra='transform:rotate(-18deg)'}else if(kind==='cart'){left=43;bottom=8}else if(kind==='door'){left=7;bottom=6}else if(kind==='threshold'){left=35;bottom=5}return'<span class="story-prop kind-'+kind+'" data-kind="'+kind+'" style="left:'+left+'%;bottom:'+bottom+'%;'+extra+'"><i></i><b>'+name+'</b></span>'}).join('');propLayer.querySelectorAll('.story-prop').forEach(prop=>{const kind=prop.dataset.kind;let frames=[{offset:0,transform:'translateY(0)'},{offset:.28,transform:'translateY(-6px)'},{offset:.46,transform:'translateY(0)'},{offset:1,transform:'translateY(0)'}];if(kind==='thorn'&&/背上|走到门前|负荆/.test(text))frames=[{offset:0,transform:'translateX(165px) rotate(-7deg) translateY(16px)'},{offset:.2,transform:'translateX(80px) rotate(-18deg)'},{offset:.42,transform:'translateX(0) rotate(-12deg) translateY(6px)'},{offset:1,transform:'translateX(0) rotate(-12deg) translateY(6px)'}];else if(kind==='thorn'&&/门槛|放下|请罪/.test(text))frames=[{offset:0,transform:'rotate(-12deg) translateY(0)'},{offset:.38,transform:'rotate(-30deg) translateY(34px)'},{offset:.58,transform:'rotate(-68deg) translateY(76px)'},{offset:1,transform:'rotate(-72deg) translateY(82px)'}];if(kind==='sword'&&/羞辱|刀|剑|放话/.test(text))frames=[{offset:0,transform:'rotate(-22deg)'},{offset:.14,transform:'rotate(-18deg)'},{offset:.22,transform:'rotate(-78deg) translateY(-38px)'},{offset:.32,transform:'rotate(-42deg) translateY(-12px)'},{offset:.48,transform:'rotate(-72deg) translateY(-30px)'},{offset:.62,transform:'rotate(-18deg)'},{offset:1,transform:'rotate(-18deg)'}];if(kind==='cart'&&/避|车辕/.test(text))frames=[{offset:0,transform:'translateX(145px)'},{offset:.18,transform:'translateX(25px)'},{offset:.34,transform:'translateX(0)'},{offset:.52,transform:'translateX(-175px) rotate(-3deg)'},{offset:1,transform:'translateX(-175px) rotate(-3deg)'}];if(kind==='door'&&/请进|门槛/.test(text))frames=[{offset:0,transform:'perspective(300px) rotateY(0)'},{offset:.45,transform:'perspective(300px) rotateY(0)'},{offset:.68,transform:'perspective(300px) rotateY(48deg)'},{offset:1,transform:'perspective(300px) rotateY(52deg)'}];animate(prop,frames,s.duration,local)})}
function performanceFrames(s,roleId,entry){const name=roleNames[roleId]||'',text=s.title+' '+s.plain,isSpeaker=s.speaker===roleId,dir=entry.x<50?-1:1,shift=n=>'translateX('+(n*dir)+'%)';if(/荆条背上|负荆入场|走到门前/.test(text)){if(/廉|将/.test(name))return[{offset:0,transform:shift(170)+' translateY(14px) rotate(3deg)'},{offset:.16,transform:shift(92)+' translateY(-10px) rotate(-3deg)'},{offset:.28,transform:shift(48)+' translateY(4px) rotate(2deg)'},{offset:.4,transform:shift(0)+' translateY(-8px) rotate(-2deg)'},{offset:.52,transform:shift(-6)+' translateY(0) rotate(0)'},{offset:1,transform:shift(-6)+' translateY(0) rotate(0)'}];if(/宾客/.test(name))return[{offset:0,transform:shift(145)},{offset:.22,transform:shift(55)+' translateY(-8px)'},{offset:.42,transform:shift(0)},{offset:.58,transform:shift(-20)},{offset:1,transform:shift(-20)}];return[{offset:0,transform:'translateX(0) rotate(0)'},{offset:.3,transform:'translateX(0) rotate(0)'},{offset:.46,transform:'translateX(18px) rotate(4deg)'},{offset:.62,transform:'translateX(0) rotate(0)'},{offset:1,transform:'translateX(0) rotate(0)'}]}
if(/门槛|放下荆条|请进来|当面谢罪/.test(text)){if(/廉|将/.test(name))return[{offset:0,transform:'translateY(0) rotate(0)'},{offset:.2,transform:'translateY(10px) rotate(2deg)'},{offset:.36,transform:'translateY(46px) rotate(13deg) scaleY(.93)'},{offset:.58,transform:'translateY(58px) rotate(16deg) scaleY(.9)'},{offset:1,transform:'translateY(58px) rotate(16deg) scaleY(.9)'}];if(/蔺|相如/.test(name))return[{offset:0,transform:'translateX(-18px)'},{offset:.3,transform:'translateX(0) translateY(-5px)'},{offset:.5,transform:'translateX(54px) rotate(3deg)'},{offset:.7,transform:'translateX(76px) translateY(8px) rotate(8deg)'},{offset:1,transform:'translateX(76px) translateY(8px) rotate(8deg)'}];return[{offset:0,transform:'translateX(0)'},{offset:.42,transform:'translateX(0)'},{offset:.58,transform:shift(34)+' translateY(5px)'},{offset:1,transform:shift(34)+' translateY(5px)'}]}
if(/车辕|引车|避开|避匿/.test(text)){if(/蔺|相如/.test(name))return[{offset:0,transform:'translateX(35px)'},{offset:.18,transform:'translateX(0)'},{offset:.36,transform:'translateX(-45px) rotate(-4deg)'},{offset:.52,transform:'translateX(-155px) rotate(-7deg)'},{offset:1,transform:'translateX(-155px) rotate(-7deg)'}];if(/廉/.test(name))return[{offset:0,transform:'translateX(115px)'},{offset:.25,transform:'translateX(34px) translateY(-7px)'},{offset:.48,transform:'translateX(0)'},{offset:1,transform:'translateX(0)'}]}
if(/纷纷要走|离开吧|辞去/.test(text)&&/门客|宾客/.test(name))return[{offset:0,transform:'translateX(0)'},{offset:.16,transform:shift(-16)+' rotate('+(dir*-5)+'deg)'},{offset:.34,transform:shift(12)+' translateY(-8px) rotate('+(dir*5)+'deg)'},{offset:.56,transform:shift(82)+' rotate('+(dir*8)+'deg)'},{offset:.78,transform:shift(175)},{offset:1,transform:shift(190)}];
if(/听见|明白|转念|醒悟/.test(text)&&/廉/.test(name))return[{offset:0,transform:'translateX(34px) rotate(4deg)'},{offset:.2,transform:'translateX(0)'},{offset:.38,transform:'translateX(-42px) translateY(8px) rotate(-8deg)'},{offset:.58,transform:'translateX(-18px) translateY(18px) rotate(-12deg)'},{offset:1,transform:'translateX(-18px) translateY(18px) rotate(-12deg)'}];
if(isSpeaker&&/剑|刀|羞辱|怒|放话|击|打/.test(text))return[{offset:0,transform:'translateX(-20px) rotate(-3deg)'},{offset:.14,transform:'translateX(0)'},{offset:.22,transform:'translateX(58px) translateY(-9px) rotate(8deg) scale(1.07)'},{offset:.32,transform:'translateX(18px) rotate(-2deg)'},{offset:.46,transform:'translateX(66px) translateY(-5px) rotate(7deg) scale(1.05)'},{offset:.62,transform:'translateX(0)'},{offset:1,transform:'translateX(0)'}];
if(/上卿|位在|任命/.test(text)){if(/蔺|相如/.test(name))return[{offset:0,transform:'translateY(18px) scale(.96)'},{offset:.24,transform:'translateY(-14px) scale(1.04)'},{offset:.42,transform:'translateY(0) scale(1)'},{offset:1,transform:'translateY(0) scale(1)'}];if(/廉/.test(name))return[{offset:0,transform:'translateX(0)'},{offset:.3,transform:'translateX(-28px) rotate(-5deg)'},{offset:.55,transform:'translateX(-10px) rotate(-2deg)'},{offset:1,transform:'translateX(-10px) rotate(-2deg)'}]}
if(isSpeaker&&/两虎|同心|国家|危险|解释|说理/.test(text))return[{offset:0,transform:'translateX(-18px) rotate(-2deg)'},{offset:.16,transform:'translateX(8px) translateY(-7px) rotate(2deg)'},{offset:.32,transform:'translateX(0)'},{offset:.48,transform:'translateX(32px) translateY(-8px) rotate(4deg)'},{offset:.62,transform:'translateX(0)'},{offset:1,transform:'translateX(0)'}];
if(isSpeaker)return[{offset:0,transform:'translateY(0) scale(1)'},{offset:.18,transform:'translateY(-11px) scale(1.04)'},{offset:.3,transform:'translateY(0) scale(1)'},{offset:.48,transform:'translateX(16px) translateY(-7px) rotate(2deg)'},{offset:.62,transform:'translateX(0)'},{offset:1,transform:'translateX(0)'}];return[{offset:0,transform:'translateY(0)'},{offset:.24,transform:'translateY(-5px) rotate(-1deg)'},{offset:.4,transform:'translateY(0)'},{offset:.58,transform:'translateX('+(dir*-14)+'px) translateY(-7px) rotate('+(dir*-3)+'deg)'},{offset:.72,transform:'translateX(0)'},{offset:1,transform:'translateX(0)'}]}
function applyScene(i,local=0,flash=true){clear();current=i;const s=DATA.scenes[i];stage.dataset.scene=i;stage.dataset.effect=s.effect;world.src=DATA.settingAssets[s.settingId];allActors().forEach(p=>{p.el.classList.remove('on','is-speaking');p.el.style.opacity='';p.root.style.transform='';p.performance.style.transform=''});activeActors=[];const counts={};s.cast.forEach(v=>{const occurrence=counts[v.roleId]||0;counts[v.roleId]=occurrence+1;const p=ensureActor(v.roleId,occurrence);if(!p)return;activeActors.push({p,roleId:v.roleId,entry:v});p.el.classList.add('on');if(v.roleId===s.speaker)p.el.classList.add('is-speaking');p.el.style.left=v.x+'%';p.el.style.width=Math.max(17,Math.min(30,v.size*1.8))+'%';p.el.style.setProperty('--flip',v.flip);animate(p.performance,performanceFrames(s,v.roleId,v),s.duration,local)});renderProps(s,local);caption.classList.add('switch');setTimeout(()=>{chapter.textContent=s.title+' · '+(i+1)+'/'+DATA.scenes.length;kicker.textContent=s.kicker;speaker.textContent=roleNames[s.speaker]||(s.speaker==='narrator'?'旁白':s.speaker);plain.textContent=s.plain;source.textContent=s.source;caption.classList.remove('switch')},flash?110:0);[...nav.children].forEach((b,j)=>b.classList.toggle('active',i===j));if(flash&&i){const t=$('#transition');t.classList.remove('go');void t.offsetWidth;t.classList.add('go')}s.tracks.forEach(track=>{activeActors.filter(actor=>actor.roleId===track.roleId).forEach(({p})=>{const target=p[track.joint];if(!target)return;const frames=track.frames.map(f=>({offset:f.offset,opacity:f.opacity,transform:motionTransform(f.transform,track.joint)}));animate(target,frames,s.duration,local,'cubic-bezier(.2,.7,.2,1)')})})}
function render(force=false,flash=true){const safe=Math.min(elapsed,total),i=findScene(Math.min(safe,total-1));if(force||i!==current)applyScene(i,safe-starts[i],flash);progress.style.width=safe/total*100+'%';timeEl.textContent=fmt(safe)+' / '+fmt(total)}function tick(now){if(!playing)return;elapsed+=now-last;last=now;if(elapsed>=total){elapsed=total;render();setPlay(false);ending.classList.add('show');return}render();raf=requestAnimationFrame(tick)}function setPlay(v){playing=v;stage.classList.toggle('playing',v);const label=playBtn.querySelector('span'),icon=playBtn.querySelector('svg');if(label)label.textContent=v?'暂停':elapsed>=total?'重播':'播放';if(icon)icon.innerHTML=v?'<path d="M8 5h3v14H8ZM15 5h3v14h-3Z"/>':'<path d="M8 5v14l11-7Z"/>';animations.forEach(a=>v?a.play():a.pause());cancelAnimationFrame(raf);if(v){last=performance.now();raf=requestAnimationFrame(tick)}}function seek(t,flash=false){elapsed=Math.max(0,Math.min(t,total));ending.classList.remove('show');render(true,flash);if(playing){last=performance.now();animations.forEach(a=>a.play())}}
DATA.scenes.forEach((s,i)=>{const b=document.createElement('button');b.innerHTML='<b>'+String(i+1).padStart(2,'0')+'</b><span>'+s.nav+'</span>';b.onclick=()=>seek(starts[i],true);nav.appendChild(b)});playBtn.onclick=()=>{if(elapsed>=total)seek(0);setPlay(!playing)};$('#replay').onclick=()=>{seek(0);setPlay(true)};timeline.onclick=e=>{const r=timeline.getBoundingClientRect();seek((e.clientX-r.left)/r.width*total)};let audio=null;$('#sound').onclick=()=>{if(audio){audio.close();audio=null;$('#sound').textContent='声场：关'}else{audio=new(window.AudioContext||window.webkitAudioContext)();$('#sound').textContent='声场：开'}};const params=new URLSearchParams(location.search),sceneNo=Number(params.get('scene')),at=Math.max(0,Math.min(1,Number(params.get('at'))||0)),preview=Number.isInteger(sceneNo)&&sceneNo>=0&&sceneNo<DATA.scenes.length;if(preview)elapsed=starts[sceneNo]+DATA.scenes[sceneNo].duration*at;render(true,false);if(preview)opening.classList.add('off');else setTimeout(()=>opening.classList.add('off'),1500);if(params.get('autoplay')!=='0')setTimeout(()=>setPlay(true),preview?120:1750);`;
}

function stableShadowStoryId(story: Pick<ShadowStoryInput, "query" | "title" | "source">): string {
  return createHash("sha256").update([story.query, story.title, story.source].join("\u0000")).digest("hex").slice(0, 16);
}

function stableShadowContentHash(story: ShadowStoryInput): string {
  return createHash("sha256").update(JSON.stringify(stableShadowGenerationIdentity(story))).digest("hex");
}

async function readShadowRegistry(): Promise<ShadowRegistry> {
  try {
    const registry = JSON.parse(await readFile(shadowRegistryPath, "utf8")) as Partial<ShadowRegistry>;
    if (registry.schemaVersion === 1 && registry.stories && registry.aliases) return registry as ShadowRegistry;
  } catch { /* first run */ }
  return { schemaVersion: 1, stories: {}, aliases: {} };
}

function registerShadowExperience(story: ShadowStoryInput, cacheKey: string, target: string): Promise<string> {
  const storyId = stableShadowStoryId(story);
  const task = shadowRegistryQueue.then(async () => {
    const registry = await readShadowRegistry();
    const previous = registry.stories[storyId];
    const versions = Array.from(new Set([...(previous?.versions || []), cacheKey]));
    registry.stories[storyId] = {
      query: story.query,
      title: story.title,
      source: story.source,
      contentHash: stableShadowContentHash(story),
      latest: target,
      versions,
      updatedAt: new Date().toISOString(),
    };
    versions.forEach((version) => { registry.aliases[version] = storyId; });
    await mkdir(shadowCacheDirectory, { recursive: true });
    await writeFile(shadowRegistryPath, JSON.stringify(registry, null, 2), "utf8");
    return publicPath(`/shadow/story/${storyId}/`);
  });
  shadowRegistryQueue = task.then(() => undefined, () => undefined);
  return task;
}

async function resolveStableShadowExperience(storyId: string): Promise<ShadowRegistryEntry | undefined> {
  const registry = await readShadowRegistry();
  return registry.stories[storyId];
}

async function resolveShadowVersionAlias(cacheKey: string): Promise<string | undefined> {
  const registry = await readShadowRegistry();
  const storyId = registry.aliases[cacheKey];
  return storyId ? publicPath(`/shadow/story/${storyId}/`) : undefined;
}

function isCurrentShadowBlueprint(blueprint: ShadowBlueprint): boolean {
  try { assertVisibleShadowCast(blueprint); } catch { return false; }
  if (blueprint.deliveryPolicy === "ai-direct-v1") return Boolean(blueprint.scenes?.length && blueprint.settings?.length);
  if (blueprint.stageDirectionVersion !== STAGE_DIRECTION_VERSION) return false;
  if (blueprint.storyDirectionVersion !== MICRO_STORY_VERSION) return false;
  if (!Array.isArray(blueprint.scenes) || blueprint.scenes.length < MICRO_STORY_MIN_SCENES) return false;
  return blueprint.scenes.every((scene) =>
    Number.isFinite(scene.duration)
    && scene.duration > 0
    && Array.isArray(scene.tracks)
    && (scene.cast.length === 0 || scene.tracks.length > 0)
    && Array.isArray(scene.performance?.phrases)
    && (scene.cast.length === 0 || scene.performance.phrases.length >= 1)
    && scene.performance.phrases.every((phrase) => phrase.actionId === "direct-joint-track"),
  );
}

async function resolveReusableShadowExperience(story: ShadowStoryInput): Promise<{ cacheKey: string; target: string; cached: ShadowPackage; currentTemplate: boolean; directPerformance?: boolean } | undefined> {
  const registry = await readShadowRegistry();
  const exact = registry.stories[stableShadowStoryId(story)];
  const candidates = exact?.contentHash === stableShadowContentHash(story) ? [exact] : [];
  for (const entry of candidates) {
    const match = entry.latest.match(/^\/generated-shadowplays\/([a-f0-9]{24})\/index\.html$/);
    if (!match) continue;
    const cacheKey = match[1];
    try {
      const [cached, template, blueprint] = await Promise.all([
        readFile(join(shadowCacheDirectory, `${cacheKey}.json`), "utf8").then((value) => JSON.parse(value) as ShadowPackage),
        readFile(join(generatedShadowPlayDirectory, cacheKey, "theatre-template.json"), "utf8").then((value) => JSON.parse(value) as { id?: string }),
        readFile(join(shadowCacheDirectory, `${cacheKey}.blueprint.json`), "utf8").then((value) => JSON.parse(value) as ShadowBlueprint),
        access(join(generatedShadowPlayDirectory, cacheKey, "index.html")),
      ]);
      if (template.id === DIRECT_PERFORMANCE_VERSION && blueprint.deliveryPolicy === "ai-direct-v1") return { cacheKey, target: entry.latest, cached, currentTemplate: false, directPerformance: true };
      if (template.id !== shadowTemplateId || !isCurrentShadowBlueprint(blueprint) || blueprint.visualStagingVersion !== VISUAL_STAGING_VERSION && blueprint.deliveryPolicy !== "complete-first-v1") continue;
      return { cacheKey, target: entry.latest, cached, currentTemplate: true };
    } catch { /* Try the next compatible completed version. */ }
  }
  return undefined;
}

async function optimizedShadowPlaybackAssetUrl(url: string): Promise<string> {
  const marker = "/generated/shadow/";
  const markerIndex = url.indexOf(marker);
  if (markerIndex < 0 || /\.playback\.webp(?:[?#]|$)/i.test(url)) return url;
  const sourceName = decodeURIComponent(url.slice(markerIndex + marker.length).split(/[?#]/)[0] || "");
  if (!sourceName || sourceName.includes("/") || !/\.(?:png|jpe?g|webp)$/i.test(sourceName)) return url;
  const sourcePath = join(shadowAssetDirectory, sourceName);
  // Generated assets can be repaired under the same source name. Immutable
  // browser variants must identify the actual bytes, not the generation request.
  let sourceBytes: Buffer;
  try { sourceBytes = await readFile(sourcePath); } catch { return url; }
  const version = createHash("sha256").update(sourceBytes).digest("hex").slice(0, 16);
  const targetName = sourceName.replace(/\.(?:png|jpe?g|webp)$/i, `.${version}.playback.webp`);
  const targetPath = join(shadowAssetDirectory, targetName);
  try {
    if ((await stat(targetPath)).size > 0) return `${url.slice(0, markerIndex + marker.length)}${targetName}`;
  } catch { /* Create or refresh the browser delivery variant below. */ }
  const temporaryPath = `${targetPath}.${randomBytes(5).toString("hex")}.tmp`;
  try {
    await sharp(sourceBytes).webp({ quality: 82, alphaQuality: 92, effort: 4 }).toFile(temporaryPath);
    await rename(temporaryPath, targetPath);
  } catch {
    await rm(temporaryPath, { force: true }).catch(() => undefined);
    return url;
  }
  return `${url.slice(0, markerIndex + marker.length)}${targetName}`;
}

async function optimizedShadowPlaybackAssetMap(assets: Record<string, string>): Promise<Record<string, string>> {
  const output: Record<string, string> = {};
  for (const [id, url] of Object.entries(assets)) output[id] = await optimizedShadowPlaybackAssetUrl(url);
  return output;
}

async function optimizedShadowPlaybackLayers(layers: Record<string, StageLayerBundle>): Promise<Record<string, StageLayerBundle>> {
  const output: Record<string, StageLayerBundle> = {};
  for (const [id, bundle] of Object.entries(layers)) {
    output[id] = {
      ...bundle,
      compositeUrl: await optimizedShadowPlaybackAssetUrl(bundle.compositeUrl),
      layers: {
        far: await optimizedShadowPlaybackAssetUrl(bundle.layers.far),
        mid: await optimizedShadowPlaybackAssetUrl(bundle.layers.mid),
        foreground: await optimizedShadowPlaybackAssetUrl(bundle.layers.foreground),
      },
    };
  }
  return output;
}

async function writeStandaloneShadowPlay(cacheKey: string, blueprint: ShadowBlueprint, roleAssets: Record<string, string>, settingAssets: Record<string, string>, propAssets: Record<string, string>, puppetManifests: Record<string, PuppetManifest>, skinAudits: Record<string, ShadowSkinAudit>, rigAudits: Record<string, RigConformanceAudit> = {}, directorIntegrityAudit?: unknown, stageLayers: Record<string, StageLayerBundle> = {}, propAudits: Record<string, ShadowAssetAudit> = {}): Promise<string> {
  blueprint = upgradeShadowPerformance(blueprint);
  assertShadowBlueprintIntegrity(blueprint);
  for (const role of blueprint.roles.filter(role => role.id !== "narrator" && !/旁白/.test(role.name))) {
    if (!roleAssets[role.id] || !puppetManifests[role.id]) throw new Error(`影人 ${role.name} 的素材或身架尚未完成`);
  }
  const directory = join(generatedShadowPlayDirectory, cacheKey);
  await mkdir(directory, { recursive: true });
  const motionContract = createMotionContract(blueprint, puppetManifests);
  const stageManifest = createStageManifest(blueprint.settings as unknown as Array<Record<string, unknown>>, settingAssets, stageLayers);
  const [inheritedStyles, playbackRoleAssets, playbackSettingAssets, playbackPropAssets, playbackStageLayers] = await Promise.all([
    shadowMasterStyles(),
    optimizedShadowPlaybackAssetMap(roleAssets),
    optimizedShadowPlaybackAssetMap(settingAssets),
    optimizedShadowPlaybackAssetMap(propAssets),
    optimizedShadowPlaybackLayers(stageLayers),
  ]);
  const runtimeScript = await compiledShadowMasterScript(blueprint, playbackRoleAssets, playbackSettingAssets, playbackPropAssets, puppetManifests, playbackStageLayers);
  await Promise.all([
    replaceGeneratedPlayerFile(join(directory, "index.html"), await shadowMasterHtml()),
    replaceGeneratedPlayerFile(join(directory, "styles.css"), inheritedStyles),
    replaceGeneratedPlayerFile(join(directory, "script.js"), runtimeScript),
    writeFile(join(directory, "blueprint.json"), JSON.stringify(blueprint, null, 2), "utf8"),
    writeFile(join(directory, "art-direction.json"), JSON.stringify({ artDirection: blueprint.artDirection, roles: blueprint.roles, settings: blueprint.settings }, null, 2), "utf8"),
    writeFile(join(directory, "action-storyboard.json"), JSON.stringify(blueprint.scenes.map(({ title, beats, performance, tracks, propTracks, visualStaging }) => ({ title, beats, performance, tracks, propTracks, visualStaging })), null, 2), "utf8"),
    writeFile(join(directory, 'visual-staging.json'), JSON.stringify({version:blueprint.visualStagingVersion,props:blueprint.visualPropGeometry,scenes:blueprint.scenes.map(s=>s.visualStaging)},null,2),'utf8'),
    writeFile(join(directory, "action-direction.json"), JSON.stringify({ schemaVersion: "4.0.0", ownership: "story-directed-with-local-continuity", policy: "沿用导演分幕和动作；服务未完成的部分使用基础演法，已完成分幕不重做。时长按剧情和字幕需要决定。", scenes: blueprint.scenes.map(({ title, duration, performance, tracks, propTracks }) => ({ title, duration, intent: performance.intent, stagePicture: performance.stagePicture, cues: performance.phrases, tracks, propTracks })) }, null, 2), "utf8"),
    writeFile(join(directory, "performance-score.json"), JSON.stringify({ heritage: blueprint.heritage, scenes: blueprint.scenes.map(({ title, duration, performance }) => ({ title, duration, performance })) }, null, 2), "utf8"),
    writeFile(join(directory, "stage-effects.json"), JSON.stringify(blueprint.scenes.map(({ title, camera, lighting, transition, stageEffects }) => ({ title, camera, lighting, transition, stageEffects })), null, 2), "utf8"),
    writeFile(join(directory, "asset-audits.json"), JSON.stringify(skinAudits, null, 2), "utf8"),
    writeFile(join(directory, "rig-audits.json"), JSON.stringify(rigAudits, null, 2), "utf8"),
    writeFile(join(directory, "puppet-manifests.json"), JSON.stringify({ schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION, roles: puppetManifests }, null, 2), "utf8"),
    writeFile(join(directory, "rig-contract-audits.json"), JSON.stringify(Object.fromEntries(Object.entries(puppetManifests).map(([id, manifest]) => [id, validatePuppetManifest(manifest)])), null, 2), "utf8"),
    writeFile(join(directory, "skeleton-generation-guide.json"), JSON.stringify({ schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION, guide: SKELETON_GENERATION_GUIDE, requiredArtifacts: ["manifest", "rig-reference", "three-pose-test", "contract-audit"] }, null, 2), "utf8"),
    writeFile(join(directory, "motion-contract.json"), JSON.stringify(motionContract, null, 2), "utf8"),
    writeFile(join(directory, "stage-manifest.json"), JSON.stringify(stageManifest, null, 2), "utf8"),
    writeFile(join(directory, "stage-audits.json"), JSON.stringify(Object.fromEntries(Object.entries(stageLayers).map(([id, bundle]) => [id, { structural: bundle.audit, visual: bundle.visualAudit }])), null, 2), "utf8"),
    writeFile(join(directory, "prop-audits.json"), JSON.stringify(propAudits, null, 2), "utf8"),
    writeFile(join(directory, "style-pack.json"), JSON.stringify(HUAXIAN_STYLE_PACK, null, 2), "utf8"),
    writeFile(join(directory, "workflow-manifest.json"), JSON.stringify(blueprint.deliveryPolicy === "complete-first-v1" ? {
      schemaVersion: "1.0.0", id: SKELETON_WORKFLOW_ID, version: SKELETON_WORKFLOW_VERSION, cacheKey,
      deliveryPolicy: blueprint.deliveryPolicy, reasoningModel: SHADOW_DIRECTOR_MODEL,
      sceneDetailModel: SHADOW_DETAIL_MODEL, actionModel: SHADOW_DETAIL_MODEL,
      reasoningEffort: SHADOW_DIRECTOR_REASONING_EFFORT,
      imageModel: process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2",
      actionOwnership: "story-directed-with-local-continuity", actionFallback: "basic-motion-per-scene",
      qualityPolicy: {
        fallback: "basic-motion-only", sourceAuthority: "用户确认的完整原典为故事依据；扩写与原文分别标注。",
        failedAsset: "preserve-successful-assets-and-resume-missing-images",
        skeletonAuthority: "沿用可用骨架；特殊角色或裁片对齐失败时保留完整影人。",
        motionAuthority: "沿用可用的导演动作；缺失或不可执行的单幕使用基础演法。",
        visualReview: "not-a-delivery-gate", evidence: "备用素材和未经视觉评审的结果如实标记，不写成评分通过。",
      },
      stages: ["confirmed-canonical-source", "single-complete-story-plan", "cached-or-prebuilt-or-whole-body-rig", "streamed-image-generation-with-resumable-failure", "preserve-complete-silhouette", "reuse-staging-or-deliver-director-motion", "standalone-player"],
    } : { schemaVersion: "1.0.0", id: SKELETON_WORKFLOW_ID, version: SKELETON_WORKFLOW_VERSION, cacheKey, reasoningModel: SHADOW_DIRECTOR_MODEL, sceneDetailModel: SHADOW_DETAIL_MODEL, actionModel: SHADOW_DETAIL_MODEL, reasoningEffort: SHADOW_DIRECTOR_REASONING_EFFORT, imageModel: process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2", actionOwnership: "model-generated-explicit-joint-choreography", actionFallback: "disabled-for-new-generation", qualityPolicy: { fallback: "disabled", sourceAuthority: "统一原典识别返回的 sourceResolution.canonicalText 负责完整相关原文与硬事实；narrativeSpine 负责确保前情、正戏、尾声三段齐全；selectedFocusExcerpt 不得当成全剧边界。", failedAsset: "silhouette-registration-then-image-repair", skeletonAuthority: `常规角色直接选择预制 SVG 分类骨架；其他动物或特殊身体角色由 ${SHADOW_DETAIL_MODEL} 生成专属 SVG。图片模型不参与骨架生成。`, skinReferenceOrder: ["selected-prebuilt-category-or-exceptional-rig-only"], stageReferenceOrder: ["story-specific-prompt-only"], propReferenceOrder: ["story-specific-prompt-only"], geometryAuthority: "当前角色最终 SVG 骨架是唯一几何真值；皮料只负责角色身份、冠帽、袖型、衣摆、脸谱、雕花和配色，不得移动关节。", motionAuthority: "动作模型逐幕直接输出 actorRoleId、joint、propId 和 0—1 完整轨迹；播放器只执行，不再推断。", motionTiming: "预备—发力—停顿—收势；7 秒仅作参考，时长按剧情动作复杂度决定。", rejectedReferenceReuse: "角色失败候选可先做保留完整轮廓的整体对齐，再经装配和视觉验收；需要生图返修时仍用原骨架参考。" }, stages: ["read-complete-canonical-text-from-source-resolution", "story-index-with-stable-ids", "parallel-role-and-world-entities", "parallel-per-scene-director-detail", "deterministic-story-arc-and-citation-audit", "role-shape-brief", "select-prebuilt-svg-rig-category", "exception-detection-other-animal-or-special-body", "exceptional-model-svg-rig-only-when-needed", "rig-contract-audit", "rig-reference-render", "pre-skin-three-pose-test", "single-rig-reference-skin-edit", "skin-generation", "deterministic-mask", "post-skin-three-pose-test", "skin-and-rig-audit", "stage-prompt-generation", "stage-visual-repair", "stage-composite", "stage-layer-split", "stage-layer-audit", "prop-prompt-generation", "prop-visual-repair", "parallel-per-scene-direct-joint-choreography", "explicit-actor-joint-prop-gate", "readable-pose-holds", "click-to-replay-same-tracks", "motion-contract", "manifest-driven-runtime", "standalone-player"] }, null, 2), "utf8"),
    ...(directorIntegrityAudit ? [writeFile(join(directory, "director-integrity.json"), JSON.stringify(directorIntegrityAudit, null, 2), "utf8")] : []),
    writeFile(join(directory, "theatre-template.json"), JSON.stringify({ id: shadowTemplateId, inheritedFrom: "shouzhudaitu-shadowplay", heritageReference: blueprint.heritage, inherited: ["shell", "stage-frame", "typography", "caption", "environment-motion", "transition", "timeline", "chapters", "pointer-parallax", "playback-lifecycle", "exact-svg-clip-paths", "prebuilt-category-joint-pivots", "exceptional-rig-only-for-other-animal-or-missing-limb", "canonical-text-before-director", "parallel-direct-joint-choreography", "explicit-actor-selection", "explicit-limb-selection", "explicit-prop-binding", "prepare-act-hold-recover", "story-specific-duration", "narration-led-performance", "click-to-replay-same-tracks", "true-parent-child-limb-hierarchy", "hand-carried-prop-kinematics", "layered-percussion-synthesis", "audio-only-percussion-no-visual-pulse", "entrance-exit-grammar", "crowd-aware-stage-composition", "unclipped-prop-joint-layer", "key-prop-emphasis"] }, null, 2), "utf8"),
  ]);
  return `/generated-shadowplays/${cacheKey}/index.html`;
}

async function upgradeGeneratedShadowPlay(cacheKey: string): Promise<void> {
  const directory = join(generatedShadowPlayDirectory, cacheKey);
  let currentTemplate = false;
  try {
    const template = JSON.parse(await readFile(join(directory, "theatre-template.json"), "utf8")) as { id?: string };
    if (template.id === DIRECT_PERFORMANCE_VERSION) return;
    currentTemplate = template.id === shadowTemplateId;
  } catch { /* legacy version; migrate from its embedded data */ }
  const [blueprint, script, indexHtml, skinAudits] = await Promise.all([
    readFile(join(shadowCacheDirectory, `${cacheKey}.blueprint.json`), "utf8").then((value) => JSON.parse(value) as ShadowBlueprint),
    readFile(join(directory, "script.js"), "utf8"),
    readFile(join(directory, "index.html"), "utf8"),
    readFile(join(directory, "asset-audits.json"), "utf8").then((value) => JSON.parse(value) as Record<string, ShadowSkinAudit>),
  ]);
  const prefix = "const DATA=", dataStart = script.indexOf(prefix), boundary = script.indexOf(";\n", dataStart);
  if (dataStart < 0 || boundary < dataStart + prefix.length) throw new Error("旧皮影页缺少可迁移的数据包");
  const data = JSON.parse(script.slice(dataStart + prefix.length, boundary)) as {
    roleAssets: Record<string, string>;
    settingAssets: Record<string, string>;
    propAssets: Record<string, string>;
    puppetManifests?: Record<string, PuppetManifest>;
    scenes?: Array<{ plain?: string }>;
    stageLayers?: Record<string, StageLayerBundle>;
  };
  const upgraded = upgradeShadowPerformance(blueprint);
  const captionsChanged = upgraded.scenes.some((scene, index) => scene.plain !== blueprint.scenes[index]?.plain);
  const embeddedCaptionsChanged = upgraded.scenes.some((scene, index) => scene.plain !== data.scenes?.[index]?.plain);
  const playerShellChanged = !indexHtml.includes(`script.js?v=${shadowTemplateId}`) || !indexHtml.includes(`styles.css?v=${shadowTemplateId}`);
  const runtimeVersion = shadowRuntimeVersion(await readFile(shadowRuntimeMasterPath, "utf8"));
  if (!runtimeVersion) throw new Error("皮影播放器缺少运行版本标识");
  const playerRuntimeChanged = shadowRuntimeVersion(script) !== runtimeVersion
    || !indexHtml.includes(`runtime=${runtimeVersion}`);
  const returnProtocolChanged = !indexHtml.includes("realmDone=shadow") || !indexHtml.includes("searchParams.set('realmDone','shadow')") || !indexHtml.includes("dianjing-dynamic-return-v2");
  // HTML recovery upgrades must not regenerate assets or recompile choreography.
  if (!indexHtml.includes('id="dianjing-player-recovery-script"')) {
    await writeFile(join(directory, "index.html"), injectDianjingReturn(indexHtml), "utf8");
  }
  if (currentTemplate && !captionsChanged && !embeddedCaptionsChanged && !playerShellChanged && !playerRuntimeChanged && !returnProtocolChanged) return;
  const puppetManifests = data.puppetManifests || createLegacyPuppetManifests(upgraded.roles);
  const [rigAudits, directorIntegrityAudit, propAudits] = await Promise.all([
    readFile(join(directory, "rig-audits.json"), "utf8").then(value => JSON.parse(value) as Record<string, RigConformanceAudit>).catch(() => ({})),
    readFile(join(directory, "director-integrity.json"), "utf8").then(value => JSON.parse(value) as unknown).catch(() => undefined),
    readFile(join(directory, "prop-audits.json"), "utf8").then(value => JSON.parse(value) as Record<string, ShadowAssetAudit>).catch(() => ({})),
  ]);
  await Promise.all([
    writeStandaloneShadowPlay(cacheKey, upgraded, data.roleAssets, data.settingAssets, data.propAssets, puppetManifests, skinAudits, rigAudits, directorIntegrityAudit, data.stageLayers || {}, propAudits),
    writeFile(join(shadowCacheDirectory, `${cacheKey}.blueprint.json`), JSON.stringify(upgraded), "utf8"),
  ]);
}

function shadowAssetFileName(url: string): string {
  const path = url.split(/[?#]/)[0] || "";
  return decodeURIComponent(path.split("/").filter(Boolean).at(-1) || "asset");
}

function shadowProgressCounts(arrivals: ShadowAssetArrival[], kind: ShadowAssetKind): number {
  return arrivals.filter((arrival) => arrival.kind === kind).length;
}

function createShadowAssetProgressTracker(cacheKey: string, report?: (progress: ShadowAssetProgress) => void) {
  const directory = join(generatedShadowPlayDirectory, cacheKey);
  const manifestPath = join(directory, "asset-arrivals.json");
  const manifestUrl = publicPath(`/generated-shadowplays/${cacheKey}/asset-arrivals.json`);
  let writeQueue: Promise<void> = Promise.resolve();
  let progress: ShadowAssetProgress = {
    schemaVersion: "1.0.0",
    stage: "planning",
    message: "正在读取原典并编排皮影素材",
    roles: { completed: 0, total: 0 },
    backgrounds: { completed: 0, total: 0 },
    props: { completed: 0, total: 0 },
    motion: { completed: 0, total: 0 },
    arrivals: [],
    updatedAt: new Date().toISOString(),
    manifestUrl,
  };
  const publish = async (): Promise<void> => {
    progress = {
      ...progress,
      roles: { ...progress.roles, completed: shadowProgressCounts(progress.arrivals, "role") },
      backgrounds: { ...progress.backgrounds, completed: shadowProgressCounts(progress.arrivals, "background") },
      props: { ...progress.props, completed: shadowProgressCounts(progress.arrivals, "prop") },
      motion: { ...progress.motion, completed: shadowProgressCounts(progress.arrivals, "motion") },
      arrivals: [...progress.arrivals],
      updatedAt: new Date().toISOString(),
    };
    const snapshot = JSON.parse(JSON.stringify(progress)) as ShadowAssetProgress;
    writeQueue = writeQueue.then(async () => {
      await mkdir(directory, { recursive: true });
      await writeFile(manifestPath, JSON.stringify(snapshot, null, 2), "utf8");
    });
    await writeQueue;
    report?.(snapshot);
  };
  return {
    async start(): Promise<void> { await publish(); },
    async setTotals(roles: number, backgrounds: number, props: number): Promise<void> {
      progress = { ...progress, stage: "rigging", message: "故事已确定，正在准备图片", roles: { ...progress.roles, total: roles }, backgrounds: { ...progress.backgrounds, total: backgrounds }, props: { ...progress.props, total: props }, motion: { ...progress.motion, total: 1 } };
      await publish();
    },
    async setStage(stage: ShadowAssetProgress["stage"], message: string, storyPreview = progress.storyPreview): Promise<void> {
      progress = { ...progress, stage, message, storyPreview };
      await publish();
    },
    async arrive(arrival: Omit<ShadowAssetArrival, "arrivedAt">): Promise<void> {
      if (progress.arrivals.some((item) => item.id === arrival.id)) return;
      progress = { ...progress, stage: arrival.kind === "motion" ? progress.stage : "generating", message: arrival.kind === "motion" ? arrival.label : `${arrival.label}已完成`, arrivals: [...progress.arrivals, { ...arrival, arrivedAt: new Date().toISOString() }] };
      await publish();
    },
    async complete(experienceUrl: string): Promise<void> {
      progress = { ...progress, stage: "complete", message: "全部皮影素材已经装配完成", experienceUrl };
      await publish();
    },
  };
}

async function cachedShadowAssetProgress(cacheKey: string, cached: ShadowPackage, experienceUrl: string): Promise<ShadowAssetProgress | undefined> {
  const directory = join(generatedShadowPlayDirectory, cacheKey);
  const manifestPath = join(directory, "asset-arrivals.json");
  try {
    const saved = JSON.parse(await readFile(manifestPath, "utf8")) as ShadowAssetProgress;
    if (saved.schemaVersion === "1.0.0" && Array.isArray(saved.arrivals)) return { ...saved, stage: "complete", message: "真实素材清单已从生成存档读取", experienceUrl, manifestUrl: publicPath(`/generated-shadowplays/${cacheKey}/asset-arrivals.json`), updatedAt: new Date().toISOString() };
  } catch { /* Older generated plays did not yet have a material manifest. */ }
  try {
    const [blueprint, script] = await Promise.all([
      readFile(join(shadowCacheDirectory, `${cacheKey}.blueprint.json`), "utf8").then((value) => JSON.parse(value) as ShadowBlueprint),
      readFile(join(directory, "script.js"), "utf8"),
    ]);
    const prefix = "const DATA=", dataStart = script.indexOf(prefix), boundary = script.indexOf(";\n", dataStart);
    if (dataStart < 0 || boundary < dataStart + prefix.length) return undefined;
    const data = JSON.parse(script.slice(dataStart + prefix.length, boundary)) as { roleAssets?: Record<string, string>; settingAssets?: Record<string, string>; propAssets?: Record<string, string> };
    const candidates: Array<Omit<ShadowAssetArrival, "arrivedAt"> & { localPath: string }> = [];
    for (const role of blueprint.roles.filter((item) => item.id !== "narrator" && !/旁白/.test(item.name))) {
      const previewUrl = data.roleAssets?.[role.id] || cached.roles.find((item) => item.id === role.id)?.skinUrl;
      if (previewUrl) candidates.push({ id: `role:${role.id}`, kind: "role", label: role.name, fileName: shadowAssetFileName(previewUrl), previewUrl, origin: "generated-cache", localPath: join(shadowAssetDirectory, shadowAssetFileName(previewUrl)) });
    }
    for (const setting of blueprint.settings) {
      const previewUrl = data.settingAssets?.[setting.id];
      if (previewUrl) candidates.push({ id: `background:${setting.id}`, kind: "background", label: setting.name, fileName: shadowAssetFileName(previewUrl), previewUrl, origin: "generated-cache", localPath: join(shadowAssetDirectory, shadowAssetFileName(previewUrl)) });
    }
    for (const prop of blueprint.props) {
      const previewUrl = data.propAssets?.[prop.id];
      if (previewUrl) candidates.push({ id: `prop:${prop.id}`, kind: "prop", label: prop.name, fileName: shadowAssetFileName(previewUrl), previewUrl, origin: "generated-cache", localPath: join(shadowAssetDirectory, shadowAssetFileName(previewUrl)) });
    }
    candidates.push({ id: "motion:whole-play", kind: "motion", label: `${blueprint.scenes.length}幕动作已编排`, fileName: "action-direction.json", origin: "generated-cache", localPath: join(directory, "action-direction.json") });
    const arrivals = (await Promise.all(candidates.map(async ({ localPath, ...candidate }) => {
      try { await stat(localPath); return { ...candidate, arrivedAt: new Date().toISOString() }; }
      catch { return undefined; }
    }))).filter((arrival): arrival is ShadowAssetArrival => Boolean(arrival));
    const progress: ShadowAssetProgress = {
      schemaVersion: "1.0.0",
      stage: "complete",
      message: "真实素材清单已从生成存档读取",
      roles: { completed: shadowProgressCounts(arrivals, "role"), total: blueprint.roles.filter((item) => item.id !== "narrator" && !/旁白/.test(item.name)).length },
      backgrounds: { completed: shadowProgressCounts(arrivals, "background"), total: blueprint.settings.length },
      props: { completed: shadowProgressCounts(arrivals, "prop"), total: blueprint.props.length },
      motion: { completed: shadowProgressCounts(arrivals, "motion"), total: 1 },
      arrivals,
      updatedAt: new Date().toISOString(),
      manifestUrl: publicPath(`/generated-shadowplays/${cacheKey}/asset-arrivals.json`),
      experienceUrl,
    };
    await writeFile(manifestPath, JSON.stringify(progress, null, 2), "utf8");
    return progress;
  } catch { return undefined; }
}

async function prepareShadowPropStates(cacheKey:string,blueprint:ShadowBlueprint):Promise<ShadowBlueprint> {
  if(blueprint.propStateVersion===PROP_STATE_VERSION)return blueprint;
  const context=propStateContext(blueprint),model=SHADOW_DIRECTOR_MODEL;
  const hash=createHash('sha256').update(JSON.stringify({version:PROP_STATE_VERSION,model,context})).digest('hex').slice(0,16);
  const path=join(shadowCacheDirectory,`${cacheKey}.prop-states-${hash}.json`);
  let plan:PropStatePlan|undefined;
  try {plan=JSON.parse(await readFile(path,'utf8')) as PropStatePlan;applyPropStates(blueprint,plan);}catch{plan=undefined;}
  if(!plan) {
    if(!blueprint.props.length)plan={variants:[]};
    else {
      const apiKey=await dianjingApiKey();if(!apiKey)throw new Error('未配置服务端 API 凭据');
      const baseUrl=(process.env.DIANJING_API_BASE_URL?.trim()||'http://127.0.0.1:8317/v1').replace(/\/$/,'');
      const response=await fetchChatCompletion(`${baseUrl}/chat/completions`,{method:'POST',headers:{authorization:`Bearer ${apiKey}`,'content-type':'application/json'},body:JSON.stringify({model,reasoning_effort:'medium',messages:[{role:'system',content:PROP_STATE_INSTRUCTIONS},{role:'user',content:JSON.stringify(context)}],response_format:{type:'json_schema',json_schema:{name:'shadow_prop_states_v1',strict:true,schema:propStateSchema}}}),signal:AbortSignal.timeout(60_000)});
      if(!response.ok)throw new Error(`道具状态编排服务返回 ${response.status}`);
      const payload=await response.json() as {choices?:Array<{message?:{content?:string}}>};
      const content=payload.choices?.[0]?.message?.content;if(!content)throw new Error('道具状态编排没有返回结果');
      plan=JSON.parse(content) as PropStatePlan;
    }
  }
  const prepared=applyPropStates(blueprint,plan);
  assertShadowBlueprintIntegrity(prepared);
  await writeFile(path,JSON.stringify(plan),'utf8');
  return prepared;
}

async function stageRenderedShadowPlay(cacheKey:string, blueprint:ShadowBlueprint, roleAssets:Record<string,string>, settingAssets:Record<string,string>, propAssets:Record<string,string>, rigs:Record<string,PuppetManifest>, layers:Record<string,StageLayerBundle>, report:(message:string)=>Promise<void>):Promise<ShadowBlueprint> {
  if(blueprint.visualStagingVersion===VISUAL_STAGING_VERSION) return blueprint;
  const stagingModel=process.env.DIANJING_SHADOW_STAGING_MODEL?.trim()||'gpt-6-sol';
  const reviewModel=process.env.DIANJING_SHADOW_REVIEW_MODEL?.trim()||'gpt-6-astra';
  const hash=createHash('sha256').update(JSON.stringify({version:VISUAL_STAGING_VERSION,stagingModel,reviewModel,blueprint,roleAssets,settingAssets,propAssets})).digest('hex').slice(0,16);
  const planPath=join(shadowCacheDirectory,`${cacheKey}.visual-${hash}.json`);
  const previousHash=createHash('sha256').update(JSON.stringify({version:'rendered-stage-direction-v8',stagingModel,reviewModel,blueprint,roleAssets,settingAssets,propAssets})).digest('hex').slice(0,16);
  const anchors=new Map(Object.values(rigs).map(r=>[r.roleId,['body',...r.propAnchors.map(a=>a.id)]]));
  const motionChannels=new Map(Object.values(rigs).map(r=>[r.roleId,r.parts.map(p=>p.jointId)]));
  const reachAnchors=new Map(Object.values(rigs).map(r=>[r.roleId,r.propAnchors.filter(a=>{const lower=r.parts.find(p=>p.id===a.partId);const upper=r.parts.find(p=>p.id===lower?.parentId);return Boolean(upper?.parentId)&&!/-foot-(toe|heel)$/.test(a.id);}).map(a=>a.id)]));
  try { return applyVisualStaging(blueprint,JSON.parse(await readFile(planPath,'utf8')) as VisualStagingPlan,anchors,reachAnchors,motionChannels); }
  catch { /* No valid rehearsal plan for these exact assets and story. */ }
  // The authored scene is already playable. Rehearsal and aesthetic grading
  // must not be prerequisites for receiving the finished story.
  await report("人物和布景已就绪，正在组装演出");
  return { ...blueprint, deliveryPolicy: "complete-first-v1" };
}

async function writeDirectShadowPerformance(cacheKey: string, canonicalText: string, blueprint: ShadowBlueprint,
  roleAssets: Record<string, string>, settingAssets: Record<string, string>, propAssets: Record<string, string>,
  report: (message: string) => Promise<void>): Promise<string> {
  const directory = join(generatedShadowPlayDirectory, cacheKey);
  await mkdir(directory, { recursive: true });
  const references = [
    ...blueprint.roles.filter(role => roleAssets[role.id]).map(role => ({ id: role.id, kind: "role" as const, name: role.name, url: roleAssets[role.id] })),
    ...blueprint.settings.map(setting => ({ id: setting.id, kind: "background" as const, name: setting.name, url: settingAssets[setting.id] })),
    ...blueprint.props.map(prop => ({ id: prop.id, kind: "prop" as const, name: prop.name, url: propAssets[prop.id] })),
  ];
  if (!references.some(asset => asset.kind === "role")) throw new Error("演出缺少角色图片");
  const images: Array<{ id: string; dataUrl: string }> = [], files: Record<string, string> = {}, hashes: string[] = [];
  const playbackUrls = new Map<string, string>();
  const assets: PerformanceInput["assets"] = [];
  for (const asset of references) {
    if (!asset.url) throw new Error(`${asset.name}的图片尚未就绪`);
    const path = join(shadowAssetDirectory, shadowAssetFileName(asset.url));
    const bytes = await readFile(path), metadata = await sharp(bytes).metadata();
    if (!metadata.width || !metadata.height) throw new Error(`${asset.name}的图片无法读取`);
    let contentBounds = { x: 0, y: 0, width: metadata.width, height: metadata.height };
    if (asset.kind !== "background") {
      const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let left = info.width, top = info.height, right = -1, bottom = -1;
      for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
        if (data[(y * info.width + x) * info.channels + info.channels - 1] < 32) continue;
        left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
      }
      if (right >= left) contentBounds = { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
    }
    assets.push({ ...asset, width: metadata.width, height: metadata.height, contentBounds });
    files[asset.url] = path; hashes.push(createHash("sha256").update(bytes).digest("hex"));
    const playbackUrl = await optimizedShadowPlaybackAssetUrl(asset.url);
    playbackUrls.set(asset.url, playbackUrl);
    files[playbackUrl] = join(shadowAssetDirectory, shadowAssetFileName(playbackUrl));
    images.push({ id: asset.id, dataUrl: `data:image/png;base64,${(await sharp(bytes).resize({ width: 640, height: 640, fit: "inside" }).png().toBuffer()).toString("base64")}` });
  }
  const input: PerformanceInput = {
    story: { title: blueprint.title, source: blueprint.source, text: canonicalText, treatment: blueprint.storyTreatment,
      scenes: blueprint.scenes.map(scene => ({ title: scene.title, settingId: scene.settingId, roleIds: scene.cast.map(actor => actor.roleId), propIds: scene.props, beats: scene.beats.map(({ action, line }) => ({ action, line })) })) }, assets,
  };
  const key = createHash("sha256").update(JSON.stringify({ version: DIRECT_PERFORMANCE_VERSION, input, hashes })).digest("hex").slice(0, 24);
  const rawPath = join(shadowCacheDirectory, `${key}.performance.html`);
  const metadataPath = join(shadowCacheDirectory, `${key}.performance.json`);
  const messages = performanceMessages(input, images);
  await writeFile(join(directory, "performance-input.json"), JSON.stringify(input, null, 2));
  let raw = await readFile(rawPath, "utf8").catch(() => ""), feedback = "";
  let generation: Record<string, unknown> = await readFile(metadataPath, "utf8").then(JSON.parse).catch(() => ({}));
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!raw || feedback) {
      const apiKey = await dianjingApiKey();
      if (!apiKey) throw new Error("未配置服务端 API 凭据");
      const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
      const started = Date.now();
      const response = await fetchChatCompletion(`${baseUrl}/chat/completions`, {
        method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ model: DIRECT_PERFORMANCE_MODEL, reasoning_effort: "high", max_completion_tokens: 28000,
          messages: feedback ? [...messages, { role: "assistant", content: raw }, { role: "user", content: `浏览器运行错误：${feedback}。修复接口或程序错误，返回完整 HTML。` }] : messages }),
        signal: AbortSignal.timeout(600_000),
      });
      if (!response.ok) throw new Error(`演出生成服务返回 ${response.status}，图片已保留，可继续制作`);
      const payload = await response.json() as { model?: string; usage?: unknown; choices?: Array<{ message?: { content?: string } }> };
      raw = payload.choices?.[0]?.message?.content || "";
      generation = { model: payload.model || DIRECT_PERFORMANCE_MODEL, reasoning: "high", seconds: (Date.now() - started) / 1000, usage: payload.usage, attempt: attempt + 1 };
      await writeFile(rawPath, raw); await writeFile(metadataPath, JSON.stringify(generation, null, 2));
    }
    try {
      const html = [...playbackUrls].reduce((value, [source, playback]) => value.replaceAll(source, playback), parsePerformanceHtml(raw));
      await writeFile(join(directory, "index.html"), performancePlayer(html, blueprint.title, publicPath("/?returningFrom=shadow&realmDone=shadow"), [...playbackUrls.values()], { styles: await shadowMasterStyles(), era: blueprint.era, scenes: blueprint.scenes.map(({ title, source, act }) => ({ title, source, act })) }));
      await report("演出已生成，正在检查图片加载、播放、暂停与重播");
      const checkPath = join(directory, "runtime-request.json");
      await writeFile(checkPath, JSON.stringify({ directory, assets: files }));
      await new Promise<void>((resolve, reject) => {
        const child = spawn(process.execPath, ["--max-old-space-size=192", join(process.cwd(), "deploy/check-direct-performance.mjs"), checkPath], { stdio: ["ignore", "ignore", "pipe"], detached: true });
        let error = "";
        child.stderr.on("data", chunk => { error = (error + chunk.toString()).slice(-2500); });
        const timer = setTimeout(() => { if (child.pid) try { process.kill(-child.pid, "SIGKILL"); } catch {} }, 90_000);
        child.on("error", err => { clearTimeout(timer); reject(err); });
        child.on("close", code => { clearTimeout(timer); code === 0 ? resolve() : reject(new Error(error || "浏览器运行检查超时")); });
      });
      await writeFile(join(directory, "blueprint.json"), JSON.stringify(blueprint, null, 2));
      await writeFile(join(directory, "theatre-template.json"), JSON.stringify({ id: DIRECT_PERFORMANCE_VERSION }));
      await writeFile(join(directory, "workflow-manifest.json"), JSON.stringify({ id: DIRECT_PERFORMANCE_VERSION, generation, runtimeCheck: "passed", visualAcceptance: "user", prompt: messages[0].content }, null, 2));
      return `/generated-shadowplays/${cacheKey}/index.html`;
    } catch (error) {
      feedback = error instanceof Error ? error.message : String(error);
      await writeFile(join(shadowCacheDirectory, `${key}.performance-error-${attempt}.json`), JSON.stringify({ error: feedback }));
      if (attempt === 1) throw new Error(`演出程序尚未运行通过，图片已保留：${feedback.slice(0, 180)}`);
      await report("演出程序有运行错误，正在交给 AI 修复");
    }
  }
  throw new Error("演出程序未完成");
}

async function generateShadowPlay(story: ShadowStoryInput, reportProgress?: (progress: ShadowAssetProgress) => void): Promise<ShadowPackage> {
  const cacheKey = createHash("sha256").update(JSON.stringify({ version: 26, ...(directPerformanceEnabled ? { performance: DIRECT_PERFORMANCE_VERSION } : {}), workflow: SKELETON_WORKFLOW_ID, directorModel: SHADOW_DIRECTOR_MODEL, directorReasoningEffort: SHADOW_DIRECTOR_REASONING_EFFORT, actionTemplate: shadowTemplateId, story: stableShadowGenerationIdentity(story) })).digest("hex").slice(0, 24);
  const cachePath = join(shadowCacheDirectory, `${cacheKey}.json`);
  const blueprintPath = join(shadowCacheDirectory, `${cacheKey}.blueprint.json`);
  const directorPath = join(shadowCacheDirectory, `${cacheKey}.director-v46.json`);
  try {
    const [cached, blueprint, template] = await Promise.all([
      readFile(cachePath, "utf8").then((value) => JSON.parse(value) as ShadowPackage),
      readFile(blueprintPath, "utf8").then((value) => JSON.parse(value) as ShadowBlueprint),
      readFile(join(generatedShadowPlayDirectory, cacheKey, "theatre-template.json"), "utf8").then((value) => JSON.parse(value) as { id?: string }),
    ]);
    if (cached.experienceUrl) {
      if (directPerformanceEnabled ? template.id !== DIRECT_PERFORMANCE_VERSION : template.id !== shadowTemplateId || !isCurrentShadowBlueprint(blueprint) || blueprint.visualStagingVersion !== VISUAL_STAGING_VERSION && blueprint.deliveryPolicy !== "complete-first-v1") throw new Error("cached shadow contract is obsolete");
      const target = `/generated-shadowplays/${cacheKey}/index.html`;
      const generatedDirectory = join(generatedShadowPlayDirectory, cacheKey);
      await access(join(generatedDirectory, "index.html"));
      await upgradeGeneratedShadowPlay(cacheKey);
      const experienceUrl = await registerShadowExperience(story, cacheKey, target);
      const progress = await cachedShadowAssetProgress(cacheKey, cached, experienceUrl);
      if (progress) reportProgress?.(progress);
      return { ...cached, experienceUrl, cached: true };
    }
  } catch { /* generate below */ }
  const reusable = await resolveReusableShadowExperience(story);
  if (reusable && (!directPerformanceEnabled || reusable.directPerformance)) {
    if (reusable.currentTemplate) await upgradeGeneratedShadowPlay(reusable.cacheKey);
    const experienceUrl = await registerShadowExperience(story, reusable.cacheKey, reusable.target);
    const progress = await cachedShadowAssetProgress(reusable.cacheKey, reusable.cached, experienceUrl);
    if (progress) reportProgress?.(progress);
    return { ...reusable.cached, query: story.query, title: story.title, source: story.source, experienceUrl, cached: true };
  }
  const running = shadowJobs.get(cacheKey); if (running) return running;
  const job = (async (): Promise<ShadowPackage> => {
    await mkdir(shadowCacheDirectory, { recursive: true });
    const progress = createShadowAssetProgressTracker(cacheKey, reportProgress);
    await progress.start();
    let blueprint: ShadowBlueprint;
    let blueprintCached = true;
    try {
      blueprint = JSON.parse(await readFile(reusable && directPerformanceEnabled ? join(shadowCacheDirectory, `${reusable.cacheKey}.blueprint.json`) : blueprintPath, "utf8")) as ShadowBlueprint;
      if (!isCurrentShadowBlueprint(blueprint)) throw new Error("cached blueprint contract is obsolete");
    }
    catch { blueprintCached = false; blueprint = await compileShadowBlueprint(story, directorPath, (message, stage, preview) => progress.setStage(stage || "planning", message, preview), directPerformanceEnabled); await writeFile(blueprintPath, JSON.stringify(blueprint), "utf8"); }
    if (directPerformanceEnabled) blueprint = { ...blueprint, deliveryPolicy: "ai-direct-v1" };
    else blueprint = upgradeShadowPerformance(blueprint);
    if (!directPerformanceEnabled) {
    await progress.setStage('planning','正在核对剧情前后道具的外观变化');
    try { blueprint = await prepareShadowPropStates(cacheKey,blueprint); }
    catch { await progress.setStage("planning","道具细节沿用现有版本，正在继续制作"); }
    assertShadowBlueprintIntegrity(blueprint);
    }
    await writeFile(blueprintPath, JSON.stringify(blueprint), "utf8");
    const visibleRoles = blueprint.roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name));
    await progress.setStage("rigging", "故事已就绪，正在准备人物和布景", { title: blueprint.title, scenes: blueprint.scenes.map(scene => ({ title: scene.title, plain: scene.plain })) });
    await progress.setTotals(visibleRoles.length, blueprint.settings.length, blueprint.props.length);
    if (!directPerformanceEnabled) {
    const actionDirectionPath = join(generatedShadowPlayDirectory, cacheKey, "action-direction.json");
    await writeFile(actionDirectionPath, JSON.stringify({ schemaVersion: "4.0.0", ownership: "story-directed-with-local-continuity", policy: "沿用导演分幕和动作；服务未完成的部分使用基础演法，已完成分幕不重做。时长按剧情和字幕需要决定。", scenes: blueprint.scenes.map(({ title, duration, performance, tracks, propTracks }) => ({ title, duration, intent: performance.intent, stagePicture: performance.stagePicture, cues: performance.phrases, tracks, propTracks })) }, null, 2), "utf8");
    await progress.arrive({ id: "motion:whole-play", kind: "motion", label: `${blueprint.scenes.length}幕动作已编排`, fileName: "action-direction.json", origin: blueprintCached ? "generated-cache" : "generated-now" });
    }
    await progress.setStage("rigging", "正在准备人物图片与布景");
    const puppetManifests = await compilePuppetManifests(blueprint, cacheKey);
    const rigReferenceEntries = await Promise.all(Object.values(puppetManifests).map(async (manifest) => [manifest.roleId, await ensureRigReference(manifest, shadowCacheDirectory)] as const));
    const rigReferences = Object.fromEntries(rigReferenceEntries);
    await progress.setStage("generating", "真实图片正在逐项抵达");
    // The audited asset plan already owns every object. Do not erase scenery
    // merely because its text mentions a boat, a horse-road or an actor area.
    const cleanEmptyStageDirection = (value: string, replacement: string): string => value.trim() || replacement;
    const backgroundsPromise = Promise.all(blueprint.settings.map(async (setting, settingIndex) => {
      const farDirection = cleanEmptyStageDirection(setting.background, "上部有明确地点信息的远景景片，轮廓完整但不压迫演员");
      const midDirection = cleanEmptyStageDirection(setting.midground, "左右两侧低矮景片围出中央通道，地貌与建筑关系连续");
      const frontDirection = cleanEmptyStageDirection(setting.foreground, "清晰地线与少量低矮边缘景片，地面纹理一直延伸到画幅底边");
      const lightDirection = cleanEmptyStageDirection(setting.lighting, "暖赭金纸纤维底上的均匀剧情光色，保持景物与地面清晰");
      const atmosphereDirection = cleanEmptyStageDirection(setting.atmosphere, "克制的风与尘氛围，不形成具体主体");
      const paletteDirection = cleanEmptyStageDirection(blueprint.artDirection.palette, "赭金、青绿、朱红、墨黑的有限色盘");
      const prompt = `任务：从零生成中国皮影戏《${blueprint.title}》第 ${settingIndex + 1} 景的单幅空舞台。先理解地点、时代和空间关系，再主动设计这一景独有的轮廓与层次；不得复制任何固定场景母版，也不得把该幕剧情事件画进舞台。\n视觉密度以《守株待兔》的田野舞台为标准：这是一张从画幅顶部一直延续到底边的完整叙事环境，地点景物、远景、中景、地面属于同一个连续世界；演员区靠降低细节和对比度腾出，而不是挖出白色空地。绝对不是白底摄影棚、白色影窗、空白戏台或左右对称的舞台装饰框。\n画风硬约束：暖赭金纸纤维底贯穿整幅画面；所有景物均为扁平染色牛皮景片；18—28 像素粗墨黑外轮廓和少量镂空雕线；赭金、青绿、朱红的有限染色；层次靠皮片遮挡，不靠写实景深、柔焦、体积光或 3D 材质。布景也要像真正拼装出来的皮影景片：明显的染色皮片搭接和大量清楚可见的铜铆钉，沿门窗、屋梁、栅栏、桥栏、树枝、山石等景片连接位置分布，让铆接结构成为醒目的皮影质感；不是只在人物关节放几颗钉。灯光透过皮革与幕布，保持平面剪影和镂刻质感。\n构图硬约束：必须采用明确的非对称叙事平衡，左右一重一轻、一高一低，主建筑、帷幕、门窗、树石和地形的视觉重心必须偏置，禁止左右镜像复制；远景主要位于上部；中部用不等量景片围出中央通道；下部 38% 是清晰、连续、有地点特征但低密度的演员活动地面，纸纹、土纹、砖纹、席纹或帐内地纹必须一直锐利延伸到画幅底边；前景只在左右边缘放少量高低错落的低矮景片；保留明确水平落脚线。\n仅允许地点与环境信息。远景：${farDirection}。中景：${midDirection}。前景：${frontDirection}。灯光：${lightDirection}。持续环境：${atmosphereDirection}。统一配色：${paletteDirection}。时代：${blueprint.era}。\n绝对禁止：纯白或近白的大面积背景和地面、中央空白舞台、白色摄影棚、底部雾化、柔焦、景深虚化、渐隐遮罩、模糊地台、镜头散景；任何人物或人形剪影、任何动物、任何剧情道具、手持物、动作姿势、钟、锤、椎、文字、标牌、水印、外边框、分栏、左右镜像布景、构图垫图痕迹、摄影天空、电影概念图、国风厚涂、写实建筑渲染、游戏场景、渐变体积阴影。最终只输出一张 16:9 满幅完整空舞台。`;
      const key = createHash("sha256").update(`bg-prompt-only-v1-${SKELETON_WORKFLOW_ID}|${prompt}`).digest("hex").slice(0, 20);
      const generated = await auditedShadowAsset(key, "stage", setting.name, (correction, _previousRejectedPath, attempt) => {
        const repair = correction ? `\n第 ${attempt + 1} 轮定向修正（逐项执行，不得折中）：${correction}\n修正后重新检查：非对称叙事平衡、左右一重一轻且不镜像；满幅暖赭金地点环境、平面景片、粗黑雕线、下部 38% 地面清晰连续且低密度、没有白底和模糊遮罩、无人无字无道具。` : "";
        return callShadowImage(`${prompt}${repair}`, "1536x864", undefined, false);
      }, setting.background + setting.midground);
      const layers = await shadowStageLayers(key, setting.id, generated.url);
      layers.visualAudit = generated.audit as unknown as Record<string, unknown>;
      await progress.arrive({ id: `background:${setting.id}`, kind: "background", label: setting.name, fileName: shadowAssetFileName(layers.compositeUrl), previewUrl: layers.compositeUrl, origin: generated.audit.acceptance === "basic-artwork" ? "local-fallback" : generated.cached ? "generated-cache" : "generated-now" });
      return [setting.id, layers] as const;
    }));
    // Full-canvas masks and three-pose SVG renders are memory-heavy even on cache hits.
    // The production host has 2 GB RAM; process one character at a time.
    const skinsPromise = mapWithConcurrency(visibleRoles, 1, async (role) => {
      const puppetManifest = puppetManifests[role.id];
      if (!puppetManifest) throw new Error(`${role.name}缺少最终骨架清单`);
      const prompt = `任务：使用唯一一张“当前角色最终 SVG 骨架图”进行精确皮影皮料编辑，只输出《${blueprint.title}》中唯一一位完整角色：${role.name}，${role.identity}。
输入图职责：常规角色使用导演选中的预制分类骨架；只有其他/奇特动物或明确改变关节拓扑的特殊身体人物使用 按物种设计的特殊骨架。无论来源，这张图都是当前角色通过结构装配校验的 REQUIRED GEOMETRY / POSE / PIVOT BLUEPRINT，是画布、朝向、身体比例、裁片形状、骨片方向、父子层级、关节圆心和落位的唯一几何真值；图中的分件颜色与圆点只是施工标记，不是最终服装颜色。你必须在不改变关节拓扑的前提下，用皮料、脸谱、冠帽、袖型、衣摆、镂刻与配色做出 ${role.name} 的身份，不得把角色画成农夫、兔子、恐龙或无辨识度的通用人偶。
几何硬合同：${rigPromptContract(puppetManifest)}严格保留参考图的画布尺寸与全部空间位置；不得把角色改回任何常见人偶比例，不得移动、缩放、裁切、弯折、拉伸、镜像或重新解释骨架；不得改变任何关节圆心；不得合并相邻裁片。每块皮料必须完整覆盖对应骨架形状，并在肩、肘、腕、胯、膝、踝等圆形转轴周围保留约 15%—20% 的真实皮片重叠，铆钉压住接缝，确保旋转不会露出空洞。头颈与躯干、手与前臂、脚与小腿必须连续可靠；所有活动肢体都必须清楚可分。
角色设计：总体造型：${role.look}。固有身段剪影：${role.silhouette}。脸谱与神态：${role.face}。服装与雕花：${role.costume}。角色专属配色：${role.palette}。招牌姿势只用于理解身份气质：${role.signaturePose}。全剧造型对比：${blueprint.artDirection.silhouetteContrast}。时代：${blueprint.era}。
统一美术：陕西/华县染色牛皮皮影，温暖赭金皮色，克制朱红、青绿与墨黑，粗黑手工闭合雕线，少量精细镂空，纸幕后透光，真实圆形铜铆钉，扁平、漂亮、锐利、手工而非塑料。角色保持骨架规定的中立身架和皮影侧脸；服饰、雕花与脸谱由你根据角色主动设计，但所有装饰只能在参考图既有裁片内部，不能反过来改变身材、袖型或关节。
输出与禁止项：只画一个完整角色，双手空置，剧情道具、家具和场景全部独立生成。背景必须完全透明；不得绿幕残边、棋盘格图案、地面、投影、文字、标签、水印、边框；不得写实人像、摄影、3D、Q版玩具、正面证件照、通用人偶换衣；不得多肢、少肢、断肢、漂浮手脚、重复头脸、重影或被裁切的手足。`;
      const key = createHash("sha256").update(`skin-alpha-silhouette-v4-${SKELETON_WORKFLOW_ID}|${puppetManifest.templateId}|${prompt}`).digest("hex").slice(0, 20);
      const size = `${puppetManifest.canvas.width}x${puppetManifest.canvas.height}`;
      const neutralPrompt = puppetManifest.templateId === "whole-body-continuity-v1"
        ? `为《${blueprint.title}》画一个完整的中国皮影角色：${role.name}，${role.identity}。造型：${role.look}，${role.silhouette}，${role.face}，${role.costume}。扁平染色牛皮、粗黑雕线、赭金朱红青绿，侧身朝画面左方。头、脚、尾与肢体全部完整，四周留安全边，身体自然连接。不拆零件，不画道具、文字或场景，背景完全透明。`
        : `${prompt}\n这张皮料只保留角色的身份气质；招牌动作、手持物和具体剧情姿势一律不画，按骨架保持中立姿态。`;
      const result = await shadowSkinAsset(key, neutralPrompt, size, rigReferences[role.id], role, puppetManifest);
      await progress.arrive({ id: `role:${role.id}`, kind: "role", label: role.name, fileName: shadowAssetFileName(result.url), previewUrl: result.url, origin: result.audit.acceptance === "basic-artwork" ? "local-fallback" : result.cached ? "generated-cache" : "generated-now" });
      return { id: role.id, name: role.name, identity: role.identity, skinUrl: result.url, audit: result.audit, rigAudit: result.rigAudit };
    });
    const propJobs=new Map<string,Promise<Awaited<ReturnType<typeof auditedShadowAsset>>>>();
    const generateProp=(prop:ShadowBlueprint['props'][number]):Promise<Awaited<ReturnType<typeof auditedShadowAsset>>>=>{
      const existing=propJobs.get(prop.id);if(existing)return existing;
      const job=(async()=>{
        if(prop.assetSourcePropId) {
          const original=blueprint.props.find(p=>p.id===prop.assetSourcePropId);
          if(original && !original.assetSourcePropId && original.id !== prop.id) {
            const generated=await generateProp(original);
            await progress.arrive({id:`prop:${prop.id}`,kind:'prop',label:prop.name,fileName:shadowAssetFileName(generated.url),previewUrl:generated.url,origin:'generated-cache'});
            return generated;
          }
        }
        const sourceProp=prop.sourcePropId?blueprint.props.find(p=>p.id===prop.sourcePropId):undefined;
        const source=sourceProp && sourceProp.id !== prop.id && !sourceProp.sourcePropId ? await generateProp(sourceProp):undefined;
        const reference=source?join(shadowAssetDirectory,shadowAssetFileName(source.url)):undefined;
        const metadata=reference?await sharp(reference).metadata():undefined;
        const prompt = source
          ? `编辑参考图中的同一件道具，表现《${blueprint.title}》中的“${prop.name}”。${prop.prompt}。保留原图画布、物件身份和未变化的部分，完整表现剧情要求的状态，不能只旋转原图。背景透明，不加文字、人物、场景或光晕。`
          : `任务：从零设计《${blueprint.title}》中唯一一个剧情道具“${prop.name}”。造型：${prop.prompt}。时代：${blueprint.era}。必须是单层扁平染色牛皮剪影、粗墨黑闭合轮廓、赭金主色、克制朱红与青绿、少量镂空、只在真实结构连接处使用合理铜铆钉；整体轮廓必须一眼可辨并适合绑定到${prop.attachTo === "stage" ? "舞台" : "人物关节"}。画面只含一个完整道具，居中，四周留安全边，背景完全透明。禁止人物、手、场景、文字、水印、边框、投影、摄影、写实古董插画、3D 模型、多份重影、断裂零件。`;
        const key = createHash("sha256").update(source?`prop-state-edit-v1-${SKELETON_WORKFLOW_ID}|${source.url}|${prompt}`:`prop-prompt-only-v1-${SKELETON_WORKFLOW_ID}|${prompt}`).digest("hex").slice(0, 20);
        const generated = await auditedShadowAsset(key, "prop", prop.name, (correction, _previousRejectedPath, attempt) => {
          const repair = correction ? `\n第 ${attempt + 1} 轮定向修正（逐项执行）：${correction}\n完整展示道具的剧情状态，保持透明背景。` : "";
          return callShadowImage(`${prompt}${repair}`, metadata?.width&&metadata?.height?`${metadata.width}x${metadata.height}`:"1024x1024", reference, true);
        }, prop.prompt);
        await progress.arrive({ id: `prop:${prop.id}`, kind: "prop", label: prop.name, fileName: shadowAssetFileName(generated.url), previewUrl: generated.url, origin: generated.audit.acceptance === "basic-artwork" ? "local-fallback" : generated.cached ? "generated-cache" : "generated-now" });
        return generated;
      })();
      propJobs.set(prop.id,job);return job;
    };
    const propsPromise=Promise.all(blueprint.props.map(async prop=>[prop.id,await generateProp(prop)] as const));
    const [backgroundEntries, roles, propEntries] = await Promise.all([backgroundsPromise, skinsPromise, propsPromise]);
    const stageLayerAssets = Object.fromEntries(backgroundEntries), settingAssets = Object.fromEntries(backgroundEntries.map(([id, bundle]) => [id, bundle.compositeUrl])), roleAssets = Object.fromEntries(roles.map((role) => [role.id, role.skinUrl])), propAssets = Object.fromEntries(propEntries.map(([id, result]) => [id, result.url])), propAudits = Object.fromEntries(propEntries.map(([id, result]) => [id, result.audit])), skinAudits = Object.fromEntries(roles.map((role) => [role.id, role.audit])), rigAudits = Object.fromEntries(roles.map((role) => [role.id, role.rigAudit]));
    if (directPerformanceEnabled) {
      await progress.setStage("assembling", "图片已齐，AI 正在直接生成演出");
      const target = await writeDirectShadowPerformance(cacheKey, story.canonicalText, blueprint, roleAssets, settingAssets, propAssets, message => progress.setStage("assembling", message));
      await progress.arrive({ id: "motion:whole-play", kind: "motion", label: "演出程序已通过运行检查", fileName: "index.html", origin: "generated-now" });
      const experienceUrl = await registerShadowExperience(story, cacheKey, target);
      const scenes: ShadowPackage["scenes"] = blueprint.scenes.map(scene => ({ title: scene.title, plain: scene.plain, source: scene.source, backgroundUrl: settingAssets[scene.settingId], roles: scene.cast.map(entry => ({ id: entry.roleId, action: shadowAction(scene.plain) })) }));
      const output: ShadowPackage = { schemaVersion: "1.0.0", query: story.query, title: blueprint.title, era: blueprint.era, source: blueprint.source, roles, scenes, generatedBy: "AI-assets+code-motion", cached: false, experienceUrl };
      await writeFile(cachePath, JSON.stringify(output), "utf8");
      await progress.complete(experienceUrl);
      return output;
    }
    const wholeBodies = new Set(Object.values(puppetManifests).filter(rig => rig.templateId === "whole-body-continuity-v1").map(rig => rig.roleId));
    blueprint = { ...blueprint, scenes: blueprint.scenes.map(scene => ({ ...scene, tracks: [
      ...scene.tracks,
      ...continuityMotion(scene).tracks.filter(track => track.joint === "root" && wholeBodies.has(track.roleId) && !scene.tracks.some(existing => existing.roleId === track.roleId && existing.joint === "root")),
    ] })) };
    blueprint = await stageRenderedShadowPlay(cacheKey, blueprint, roleAssets, settingAssets, propAssets, puppetManifests, stageLayerAssets, message=>progress.setStage('assembling',message));
    await writeFile(blueprintPath,JSON.stringify(blueprint),'utf8');
    const directorIntegrityAudit = await readFile(`${directorPath}.integrity.json`, "utf8").then((value) => JSON.parse(value) as unknown).catch(() => undefined);
    await progress.setStage("assembling", "人物、背景、道具和动作谱正在装配进网页舞台");
    const target = await writeStandaloneShadowPlay(cacheKey, blueprint, roleAssets, settingAssets, propAssets, puppetManifests, skinAudits, rigAudits, directorIntegrityAudit, stageLayerAssets, propAudits);
    const experienceUrl = await registerShadowExperience(story, cacheKey, target);
    await progress.complete(experienceUrl);
    const scenes: ShadowPackage["scenes"] = blueprint.scenes.map((scene) => ({ title: scene.title, plain: scene.plain, source: scene.source, backgroundUrl: settingAssets[scene.settingId], roles: scene.cast.map((entry) => ({ id: entry.roleId, action: shadowAction(scene.plain) })) }));
    const output: ShadowPackage = { schemaVersion: "1.0.0", query: story.query, title: blueprint.title, era: blueprint.era, source: blueprint.source, roles, scenes, generatedBy: "AI-assets+code-motion", cached: false, experienceUrl };
    await mkdir(shadowCacheDirectory, { recursive: true }); await writeFile(cachePath, JSON.stringify(output), "utf8"); return output;
  })();
  shadowJobs.set(cacheKey, job); try { return await job; } finally { shadowJobs.delete(cacheKey); }
}

async function locateRoleHotspots(input: RoleHotspotRequest): Promise<LocatedRoleHotspots> {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("未配置服务端 API 凭据");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = DIANJING_REASONING_MODEL;
  const reasoningEffort = process.env.DIANJING_REASONING_EFFORT?.trim() || "medium";
  const cacheKey = createHash("sha256").update(JSON.stringify({ imageKey: input.imageKey, imageExtension: input.imageExtension, roles: input.roles, model })).digest("hex").slice(0, 24);
  const cachePath = join(hotspotCacheDirectory, `${cacheKey}.json`);
  try {
    return { hotspots: JSON.parse(await readFile(cachePath, "utf8")) as RoleHotspot[], cached: true };
  } catch {
    // The rendered image has not been visually aligned yet.
  }
  const existingJob = hotspotJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const job = (async (): Promise<LocatedRoleHotspots> => {
    const imagePath = join(generatedImageDirectory, `${input.imageKey}.${input.imageExtension}`);
    const hotspotImage = await compactVisionImage(await readFile(imagePath));
    const roleIds = input.roles.map((role) => role.id);
    const schema = {
      type: "object",
      properties: {
        hotspots: {
          type: "array", minItems: input.roles.length, maxItems: input.roles.length,
          items: {
            type: "object",
            properties: {
              id: { type: "string", enum: roleIds },
              x: { type: "number", minimum: 0, maximum: 100 },
              y: { type: "number", minimum: 0, maximum: 100 },
            },
            required: ["id", "x", "y"], additionalProperties: false,
          },
        },
      },
      required: ["hotspots"], additionalProperties: false,
    };
    const roleGuide = input.roles.map((role) => ({
      id: role.id,
      name: role.name,
      identity: role.identity,
      anchorType: role.anchorType,
      anchorLabel: role.anchorLabel,
      planningGuess: { x: role.x, y: role.y },
    }));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120_000);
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
              content: "你是网页点击点校准器。观察最终成图，为每个指定角色返回真实像素位置的百分比坐标：左上角为(0,0)，右下角为(100,100)。anchorType=figure 时坐标落在人物头部与上胸之间；anchorType=artifact 时角色本人不在场，坐标必须落在 anchorLabel 指定的信件、诏书或遗物中心。生成前坐标只用于帮助辨认，必须以图片实际位置为准。每个 id 恰好返回一次，只输出 JSON。",
            },
            {
              role: "user",
              content: [
                { type: "text", text: `请在这张 16:9 主画面中定位这些人物：${JSON.stringify(roleGuide)}` },
                { type: "image_url", image_url: { url: `data:${hotspotImage.mime};base64,${hotspotImage.base64}`, detail: "low" } },
              ],
            },
          ],
          response_format: { type: "json_schema", json_schema: { name: "role_hotspots", strict: true, schema } },
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`人物定位服务返回 ${response.status}`);
      const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
      if (payload.error) throw new Error(payload.error.message || "人物定位失败");
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("人物定位没有返回结果");
      const parsed = JSON.parse(content) as { hotspots?: RoleHotspot[] };
      const hotspots = Array.isArray(parsed.hotspots) ? parsed.hotspots : [];
      const returnedIds = new Set(hotspots.map((hotspot) => hotspot.id));
      if (hotspots.length !== roleIds.length || returnedIds.size !== roleIds.length || roleIds.some((id) => !returnedIds.has(id))) {
        throw new Error("人物定位结果不完整");
      }
      const normalized = hotspots.map((hotspot) => ({
        id: hotspot.id,
        x: Math.min(97, Math.max(3, Number(hotspot.x))),
        y: Math.min(95, Math.max(5, Number(hotspot.y))),
      }));
      if (normalized.some((hotspot) => !Number.isFinite(hotspot.x) || !Number.isFinite(hotspot.y))) throw new Error("人物定位坐标无效");
      await mkdir(hotspotCacheDirectory, { recursive: true });
      await writeFile(cachePath, JSON.stringify(normalized), "utf8");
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

const sceneDeliveryJobs = new Map<string, Promise<Buffer>>();
async function readSceneDeliveryImage(fileName: string, acceptsWebp: boolean): Promise<{ bytes: Buffer; extension: string }> {
  const extension = extname(fileName).slice(1);
  const original = join(generatedImageDirectory, fileName);
  if (!acceptsWebp || extension === "webp") return { bytes: await readFile(original), extension };
  if (fileName.startsWith("shadow/")) {
    const url = await optimizedShadowPlaybackAssetUrl(publicPath(`/generated/${fileName}`));
    return { bytes: await readFile(join(shadowAssetDirectory, shadowAssetFileName(url))), extension: extname(url).slice(1) };
  }
  const target = `${original}.delivery-v1.webp`;
  let job = sceneDeliveryJobs.get(target);
  if (!job) {
    job = (async () => {
      try { return await readFile(target); } catch {}
      const bytes = await sharp(original).webp({ quality: 86, alphaQuality: 100, effort: 4 }).toBuffer();
      const temporary = `${target}.${process.pid}.tmp`;
      await writeFile(temporary, bytes);
      await rename(temporary, target);
      return bytes;
    })().finally(() => sceneDeliveryJobs.delete(target));
    sceneDeliveryJobs.set(target, job);
  }
  try { return { bytes: await job, extension: "webp" }; }
  catch { return { bytes: await readFile(original), extension }; }
}

function storyApi(): Plugin {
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
          const generatedAssetMatch = fileName.match(/^(?:shadow\/)?[a-f0-9]{16,64}(?:\.[a-z0-9-]+)*\.(png|jpg|jpeg|webp)$/);
          if (generatedAssetMatch) {
            try {
              const { bytes, extension } = await readSceneDeliveryImage(fileName, /image\/webp/i.test(String(request.headers.accept || "")));
              response.setHeader("vary", "Accept");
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
        if (await handleEvidenceApi(request, response, requestUrl.pathname, join(process.cwd(), ".cache", "evidence"))) return;
        if (requestUrl.pathname === "/api/health" && request.method === "GET") {
          const [modelKey, libraryKey, compiler] = await Promise.all([
            dianjingApiKey(), shlApiKey(),
            fetch(`${book2worldUpstream}/api/health`, { signal: AbortSignal.timeout(10_000) }).then(async result => ({ connected: result.ok, ...await result.json() as object })).catch(() => ({ connected: false, ready: false })),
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
            const payload = JSON.parse(await readBody(request)) as { query?: unknown };
            const query = typeof payload.query === "string" ? payload.query.trim().slice(0, 120) : "";
            if (!query) throw new Error("缺少本轮典故");
            response.statusCode = 201;
            response.end(JSON.stringify(await createLiveAssetRun(query)));
          } catch (error) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "素材清单没有建立" }));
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
            response.end(JSON.stringify({ error: "本轮素材清单不存在" }));
          }
          return;
        }
        const curatedAssetRunMatch = requestUrl.pathname.match(/^\/api\/story\/assets\/runs\/([a-f0-9]{24})\/curated$/);
        if (curatedAssetRunMatch && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request)) as { story?: unknown };
            if (!payload.story || typeof payload.story !== "object") throw new Error("缺少样板故事");
            await recordCuratedLiveAssets(curatedAssetRunMatch[1], payload.story as Record<string, unknown>);
            response.statusCode = 200;
            response.end(JSON.stringify(await readLiveAssetRun(curatedAssetRunMatch[1])));
          } catch (error) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "样板素材没有登记" }));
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
            response.end("像素世界服务正在恢复，请稍后重试");
          }
          return;
        }
        if (requestUrl.pathname === "/api/source/resolve" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const upstream = await fetch(`${book2worldUpstream}/api/resolve`, { method: "POST", headers: { "content-type": "application/json" }, body: await readBody(request) });
            response.statusCode = upstream.status;
            const payload = await upstream.json() as { resolution?: unknown; error?: unknown };
            if (!upstream.ok) response.end(JSON.stringify({ error: payload.error || "原典检索失败" }));
            else {
              const resolution = payload.resolution && typeof payload.resolution === "object" ? payload.resolution as Record<string, unknown> : {};
              const canonicalText = typeof resolution.canonicalText === "string" ? normalizeCanonicalText(resolution.canonicalText).slice(0, 12_000) : "";
              response.end(JSON.stringify({ resolution: { ...resolution, canonicalText } }));
            }
          } catch {
            response.statusCode = 503;
            response.end(JSON.stringify({ error: "原典检索服务尚未启动" }));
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
            response.end(JSON.stringify({ error: "运行典籍服务尚未启动" }));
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
            response.end(JSON.stringify({ error: "运行典籍服务连接中断" }));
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
            response.end("皮影故事地址不存在");
            return;
          }
          try {
            await access(join(generatedShadowPlayDirectory, targetMatch[1], "index.html"));
          } catch {
            response.statusCode = 410;
            response.setHeader("content-type", "text/plain; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end("皮影故事正在恢复，请稍后重新进入");
            return;
          }
          // Public generated files are served directly by nginx in production.
          // Upgrade before redirecting so an existing story also receives fixes.
          try { await upgradeGeneratedShadowPlay(targetMatch[1]); }
          catch { /* Preserve playable legacy packages without migration inputs. */ }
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
              try { await upgradeGeneratedShadowPlay(generatedShadowMatch[1]); }
              catch { /* Very old packages may lack migration inputs; keep their working player intact. */ }
            }
            const bytes = await readFile(join(generatedShadowPlayDirectory, generatedShadowMatch[1], relative));
            const contentType = ({ ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml" } as Record<string, string>)[extname(relative).toLowerCase()] || "application/octet-stream";
            response.statusCode = 200;
            response.setHeader("content-type", contentType);
            response.setHeader("cache-control", /\.(?:png|jpe?g|webp|svg)$/i.test(relative)
              ? "public, max-age=31536000, immutable"
              : "no-cache");
            const isText = /^(text\/|application\/json)/.test(contentType);
            const scoped = isText ? scopeGeneratedShadowText(bytes.toString("utf8")) : bytes;
            response.end(contentType.startsWith("text/html") && !(scoped as string).includes('data-direct-performance="') ? injectDianjingReturn(scoped as string) : scoped);
            return;
          } catch {
            const stableUrl = !generatedShadowMatch[2] || generatedShadowMatch[2] === "/" || generatedShadowMatch[2] === "/index.html" ? await resolveShadowVersionAlias(generatedShadowMatch[1]) : undefined;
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
            response.end("皮影版本不存在");
            return;
          }
        }
        const shadowMatch = requestUrl.pathname.match(/^\/shadow-experiences\/([^/]+)(\/.*)?$/);
        if (request.method === "GET" && shadowMatch) {
          const root = existingShadowExperienceRoots.get(shadowMatch[1]);
          if (!root) { next(); return; }
          try {
            const requested = decodeURIComponent(shadowMatch[2] || "/");
            const relative = requested === "/" ? "index.html" : normalize(requested.replace(/^\/+/, ""));
            if (relative.startsWith("..") || relative.includes("/../")) throw new Error("invalid path");
            const bytes = await readFile(join(root, relative));
            const contentType = ({ ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml" } as Record<string, string>)[extname(relative).toLowerCase()] || "application/octet-stream";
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
            const payload = JSON.parse(await readBody(request)) as { text?: unknown; sourceResolution?: unknown; officialReference?: unknown; story?: unknown; sourceOnly?: unknown };
            const text = typeof payload.text === "string" ? payload.text.trim().slice(0, 12_000) : "";
            if (!text) throw new Error("请输入典故、原文或模糊线索");
            const sourceResolution = payload.sourceResolution && typeof payload.sourceResolution === "object" ? payload.sourceResolution as Record<string, unknown> : undefined;
            const officialReference = payload.officialReference && typeof payload.officialReference === "object" ? payload.officialReference as Record<string, unknown> : undefined;
            const story = payload.story && typeof payload.story === "object" ? payload.story as Record<string, unknown> : undefined;
            const seededStory = story ? readShadowStory({ ...story, sourceResolution }) : undefined;
            const canonicalText = typeof sourceResolution?.canonicalText === "string" ? normalizeCanonicalText(sourceResolution.canonicalText).slice(0, 12_000) : "";
            const sourceOnly = payload.sourceOnly === true;
            const workflowInput: CompleteShadowWorkflowInput = { text, sourceResolution, officialReference, story, sourceOnly };
            const workflowIdentity = {
              ...(sourceOnly ? { sourceOnly: true } : {}),
              text,
              canonicalTextHash: canonicalText ? createHash("sha256").update(canonicalText).digest("hex") : "",
              seededStory: seededStory ? stableShadowGenerationIdentity(seededStory) : undefined,
              workflow: completeShadowWorkflowVersion,
              ...(directPerformanceEnabled ? { performance: DIRECT_PERFORMANCE_VERSION } : {}),
              sourceResolution: sourceResolutionContractVersion,
              storyCompiler: { version: storyCompilerContractVersion, model: STORY_COMPILER_MODEL, reasoningEffort: STORY_COMPILER_REASONING_EFFORT },
              director: { model: SHADOW_DIRECTOR_MODEL, reasoningEffort: SHADOW_DIRECTOR_REASONING_EFFORT },
              template: shadowTemplateId,
              skeleton: { id: SKELETON_WORKFLOW_ID, version: SKELETON_WORKFLOW_VERSION },
              stageDirection: STAGE_DIRECTION_VERSION,
              visualStaging: VISUAL_STAGING_VERSION,
            };
            const job = await beginPersistentDeliveryJob(completeShadowWorkflowNamespace, workflowIdentity, completeShadowWorkflowJobs, (runningJob) => runCompleteShadowWorkflow(workflowInput, runningJob), usableShadowWorkflow);
            sendDeliveryJob(response, job, true);
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "完整皮影工作流没有启动" }));
          }
          return;
        }
        const completeShadowWorkflowJobMatch = requestUrl.pathname.match(/^\/api\/shadow\/workflow\/jobs\/([a-f0-9]{24})$/);
        if (completeShadowWorkflowJobMatch && request.method === "GET") {
          const id = completeShadowWorkflowJobMatch[1];
          const live = completeShadowWorkflowJobs.get(id);
          const persisted = live || await readPersistedDeliveryJob<CompleteShadowWorkflowResult>(completeShadowWorkflowNamespace, id);
          if (!persisted) {
            response.statusCode = 404;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: "完整皮影工作流任务不存在，请重新提交同一输入续接" }));
          } else if (!live && (persisted.status === "queued" || persisted.status === "running")) {
            sendDeliveryJob(response, { ...persisted, status: "failed", error: "服务曾重启；重新提交同一输入即可从缓存续接", updatedAt: new Date().toISOString() });
          } else if (persisted.status === "complete" && (!persisted.result || !usableShadowWorkflow(persisted.result))) {
            sendDeliveryJob(response, { ...persisted, status: "failed", result: undefined, error: "影人尚未完成，请继续制作以恢复人物编排", updatedAt: new Date().toISOString() });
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
            performance: { mode: directPerformanceEnabled ? DIRECT_PERFORMANCE_VERSION : "legacy", model: directPerformanceEnabled ? DIRECT_PERFORMANCE_MODEL : SHADOW_DETAIL_MODEL },
            stages: ["原典与完整故事", "人物／布景／道具图片", "AI 直接生成演出", "浏览器运行检查", "播放"],
            resumable: true,
            persistentJobs: true,
            visualAcceptance: "user",
          }));
          return;
        }
        if (requestUrl.pathname === "/api/shadow/jobs" && request.method === "POST") {
          try {
            const payload = JSON.parse(await readBody(request)) as { story?: unknown };
            const story = readShadowStory(payload.story);
            const job = beginDeliveryJob("shadow", { story: stableShadowGenerationIdentity(story), performance: directPerformanceEnabled ? DIRECT_PERFORMANCE_VERSION : "legacy" }, shadowDeliveryJobs, (runningJob) => generateShadowPlay(story, (progress) => {
              runningJob.progress = progress;
              runningJob.updatedAt = progress.updatedAt;
            }));
            sendDeliveryJob(response, job, true);
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "皮影任务没有启动" }));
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
            response.end(JSON.stringify({ error: "皮影后台任务不存在，请重新提交" }));
          } else sendDeliveryJob(response, job);
          return;
        }
        if (requestUrl.pathname === "/api/shadow" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request)) as { story?: unknown };
            const story = readShadowStory(payload.story);
            const output = await generateShadowPlay(story);
            response.statusCode = 200;
            response.end(JSON.stringify(output));
          } catch (error) {
            console.error("[shadow-sync]", error);
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "皮影戏生成失败" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/shl/reference" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request)) as Partial<ShlReferenceRequest>;
            const input: ShlReferenceRequest = {
              query: typeof payload.query === "string" ? payload.query.trim().slice(0, 120) : "",
              title: typeof payload.title === "string" ? payload.title.trim().slice(0, 120) : "",
              source: typeof payload.source === "string" ? payload.source.trim().slice(0, 160) : "",
              people: Array.isArray(payload.people) ? payload.people.filter((item): item is string => typeof item === "string").slice(0, 5) : [],
            };
            response.statusCode = 200;
            response.end(JSON.stringify(await queryShlReference(input)));
          } catch {
            response.statusCode = 200;
            response.end(JSON.stringify({ provider: "上海图书馆开放数据", dataset: "古籍知识库", query: "", connected: false, apiKeyUsed: true, resultCount: 0, highlights: [], matches: [], records: [], queries: [], referenceUrl: "https://data1.library.sh.cn/developguide", sourceBoundary: "上图核验异常时自动沿用原编译结果；不让外部资料阻断三个体验。" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/story/polish" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request)) as { story?: unknown };
            if (!payload.story || typeof payload.story !== "object") throw new Error("缺少故事数据");
            const roles = await polishRoleCopy(payload.story as Record<string, unknown>);
            response.statusCode = 200;
            response.end(JSON.stringify({ roles }));
          } catch (error) {
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "角色文案精修失败" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/story/jobs" && request.method === "POST") {
          try {
            const payload = JSON.parse(await readBody(request)) as { query?: unknown; assetRunId?: unknown };
            const query = typeof payload.query === "string" ? payload.query.trim().slice(0, 12_000) : "";
            const assetRunId = safeLiveAssetRunId(payload.assetRunId);
            if (!query) throw new Error("请输入典故");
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
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "故事任务没有启动" }));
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
            response.end(JSON.stringify({ error: "故事后台任务不存在，请重新提交" }));
          } else sendDeliveryJob(response, job);
          return;
        }
        if (requestUrl.pathname === "/api/story/image/jobs" && request.method === "POST") {
          try {
            const payload = JSON.parse(await readBody(request)) as { story?: unknown; assetRunId?: unknown };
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
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "主画面任务没有启动" }));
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
            response.end(JSON.stringify({ error: "主画面后台任务不存在，请重新提交" }));
          } else sendDeliveryJob(response, job);
          return;
        }
        if (requestUrl.pathname === "/api/story/image/hotspots" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request)) as { imageUrl?: unknown; roles?: unknown; assetRunId?: unknown };
            const located = await locateRoleHotspots(readRoleHotspotRequest(payload));
            const hotspots = located.hotspots;
            const assetRunId = safeLiveAssetRunId(payload.assetRunId);
            if (assetRunId) await recordHotspotLiveAsset(assetRunId, hotspots, located.cached ? "cache" : "generated");
            response.statusCode = 200;
            response.end(JSON.stringify({ hotspots }));
          } catch (error) {
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "人物定位失败" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/story/image" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request)) as { story?: unknown };
            const output = await generateSceneImage(readSceneImageRequest(payload.story));
            response.statusCode = 200;
            response.end(JSON.stringify(output));
          } catch (error) {
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "图片生成失败" }));
          }
          return;
        }
        if (request.url !== "/api/story" || request.method !== "POST") return next();
        response.setHeader("content-type", "application/json; charset=utf-8");
        response.setHeader("cache-control", "no-store");
        try {
          const payload = JSON.parse(await readBody(request)) as { query?: unknown };
          const query = typeof payload.query === "string" ? payload.query.trim().slice(0, 12_000) : "";
          if (!query) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: "请输入典故" }));
            return;
          }
          const output = (await organizeStory(query)).output;
          response.statusCode = 200;
          response.end(JSON.stringify({ schemaVersion: "1.0.0", query, ...output, generatedBy: "AI" }));
        } catch (error) {
          response.statusCode = 502;
          response.end(JSON.stringify({ error: error instanceof Error ? error.message : "AI 整理失败" }));
        }
      });
    },
  };
}

export default defineConfig({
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
        "**/public/generated-shadowplays/**",
      ],
    },
  },
});

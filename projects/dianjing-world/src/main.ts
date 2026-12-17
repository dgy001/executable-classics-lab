import "./style.css";
import { bindScenePan } from "./scene-pan.ts";
import { layoutSceneArtwork, sceneFramePoint, sceneMarker, type SceneFrame } from "./scene-layout.ts";
import { selectPrimaryLibraryRecord } from "./library-citation.ts";
import { recentWorks, recentWorkLabel, refreshRecentWorkState, type RecentWork } from "./recent-works.ts";
import { waitingProgress, waitingAssets, type WaitingInput } from "./waiting-room.ts";
import { readableMomentPrompt } from "./readable-copy.ts";
import "./realm-portals.css";
import { pollDelivery, type DeliveryJobPayload, type DeliveryConnection } from "./delivery-client.ts";
import "./evidence-unseal.css";
import "./evidence-source.css";
import "./product-ux.css";
import "./waiting-room.css";
import "./entry.css";
import { loadDecodedImage } from "./image-loader.ts";
import { timeoutSignal } from "./timeout-signal.ts";
import { realmPreviewAssets } from "./realm-preview-assets.ts";
import { hongmenStory } from "./data.ts";
import { normalizeCanonicalText } from "./canonical-text.ts";
import type { LiveAssetManifest, LiveAssetReceipt, ShadowAssetProgress, ShadowPackage, ShlReference, SourceResolution, StoryPackage } from "./types.ts";

type Phase = "entry" | "organizing" | "prologue" | "scene-loading" | "scene" | "epilogue" | "complete" | "evidence";
type SceneImageStatus = "idle" | "loading" | "ready" | "error";
type FlowStatus = "idle" | "loading" | "ready" | "error";
type ExperienceMode = "single" | "shadow" | "book";
type SourceConfirmationStatus = "idle" | "resolving" | "pending" | "confirmed";
type TransitionAwareWindow = Window & typeof globalThis & { __DIANJING_HUB_REVEAL_READY__?: () => void };
type ShlReferenceInput = Pick<StoryPackage, "query" | "title" | "source"> & { roles?: Array<{ name: string }> };
type BookArtifact = {
  id: string;
  kind: "world" | "character" | "objects" | "action";
  label: string;
  fileName: string;
  previewUrl: string;
  createdAt: string;
  generated: boolean;
};

const app = document.querySelector<HTMLDivElement>("#app")!;
const uiPreviewPage = (import.meta as ImportMeta & { env: { DEV: boolean } }).env.DEV
  ? new URLSearchParams(location.search).get("ui-preview") : null;

const viteBase = (import.meta as ImportMeta & { env: { BASE_URL: string } }).env.BASE_URL;
const sceneBase = viteBase.endsWith("/") ? viteBase : `${viteBase}/`;
const suiteBase = sceneBase.endsWith("/scene/") ? sceneBase.slice(0, -"scene/".length) : sceneBase;
const sceneUrl = (path: string): string => `${sceneBase}${path.replace(/^\/+/, "")}`;
const suiteUrl = (path: string): string => `${suiteBase}${path.replace(/^\/+/, "")}`;
const apiUrl = (path: string): string => suiteUrl(`api/${path.replace(/^\/+/, "")}`);

const artworkUrls = {
  hongmen: sceneUrl("assets/hongmen-banquet-interior-wide.png"),
  yueyang: sceneUrl("assets/yueyang-base.png"),
} as const;

const archivePosterUrl = sceneUrl("assets/entry-bamboo-world-v1.png");

function currentPosterUrl(): string {
  if (!storyCompiled) return archivePosterUrl;
  return story.imageUrl || artworkUrls[story.artwork] || archivePosterUrl;
}

function realmPreviewUrl(source: string): string {
  let url: URL;
  try { url = new URL(source, window.location.href); } catch { return source; }
  if (url.origin !== window.location.origin) return source;
  for (const [original, preview] of Object.entries(realmPreviewAssets)) {
    if (url.pathname.endsWith(`/${original}`)) return sceneUrl(preview);
  }
  return source;
}

function renderPagePoster(kind: string, url = currentPosterUrl()): string {
  return `<div class="page-poster page-poster-${kind}" aria-hidden="true"><img src="${escapeHtml(url)}" alt=""></div>`;
}

let phase: Phase = "entry";
let workSavedLocally = false;
let waitingRoomRun = "";
let recentRefreshTimer: number | undefined;
let recentRefreshActive = false;
const recentProgress = new Map<string, { savedAt: number; ready: number; state: RecentWork["state"] }>();
let story = hongmenStory;
let storyCompiled = false;
let storyCompileStatus: FlowStatus = "idle";
let storyCompileError = "";
let currentQuery = story.query;
let lineIndex = 0;
let lineTimer: number | undefined;
let organizingTimer: number | undefined;
let estimateTimer: number | undefined;
let singleRecoveryActive = false;
let organizingStep = 0;
let requestId = 0;
let activeRoleId = "";
let momentRevealed = false;
let choiceResult = "";
let pictureOnly = false;
let failure = "";
let sceneImageStatus: SceneImageStatus = "ready";
let sceneImageError = "";
let pendingImageUrl = "";
let sceneImageController: AbortController | undefined;
let hotspotController: AbortController | undefined;
let polishController: AbortController | undefined;
let sceneEntryShown = false;
let prologueStarted = false;
let singleFlowStatus: FlowStatus = "idle";
let shadowFlowStatus: FlowStatus = "idle";
let shadowFlowError = "";
let shadowJobId = "";
let shadowConnection: DeliveryConnection = "connected";
let shadowWorkflowMessage = "";
let shadowPlay: ShadowPackage | undefined;
let shadowAssetProgress: ShadowAssetProgress | undefined;
let shadowController: AbortController | undefined;
let bookFlowStatus: FlowStatus = "idle";
let bookFlowProgress = 0;
let bookFlowMessage = "等待提交";
let bookFlowError = "";
let bookJobId = "";
let bookFlowStage = "idle";
let bookSourceFound = false;
let bookArtifacts: BookArtifact[] = [];
let bookArtifactTotal = 0;
let bookRuleCount = 0;
let bookCacheHit = false;
let bookSourceQuotes: string[] = [];
let bookController: AbortController | undefined;
let shlReferenceController: AbortController | undefined;
let singleRecoveryTimer: number | undefined;
let shadowRecoveryTimer: number | undefined;
let bookRecoveryTimer: number | undefined;
let libraryRecoveryTimer: number | undefined;
let singleRecoveryAttempt = 0;
let bookRecoveryAttempt = 0;
let libraryRecoveryAttempt = 0;
let firstFinished: "single" | "shadow" | "book" | "" = "";
let generationStartedAt = 0;
let experienceTransitioning = false;
let experienceDelegationBound = false;
let lastVisualPageKey = "";
let lastRealmMarkup = "";
let outerPageEnterKey = "";
let outerPageEnterUntil = 0;
let materialProofOpen = false;
let lastJourneyStage = -1;
let returnPage: 0 | 1 = 0;
let shlReferenceStatus: FlowStatus = "idle";
let shlReference: ShlReference | undefined;
let sourceResolutionStatus: FlowStatus = "idle";
let sourceResolution: SourceResolution | undefined;
let sourceConfirmationStatus: SourceConfirmationStatus = "idle";
let pendingSourceContext: { query: string; currentRequest: number; resolvedSource: SourceResolution } | undefined;
let liveAssetRunId = "";
let liveAssetManifest: LiveAssetManifest | undefined;
let liveAssetPollTimer: number | undefined;
let orchestrationTaskId = "";
let goldenExampleMode = false;
let evidenceSpoilersRevealed = false;
let evidenceUnsealRun = "";
let evidenceOriginalExpandedRun = "";
let evidenceUnsealStartedAt = 0;
let evidenceReadOnly = false;
let evidenceShareId = "";
let evidenceLoadError = "";
let evidenceReturnPhase: Exclude<Phase, "evidence"> = "organizing";
const visitedModes = new Set<ExperienceMode>();

const organizingSteps = ["辨认原典与时代", "梳理前因与行动顺序", "编排人物的信息边界", "锁定唯一关键现场", "核对前情与尾声", "生成这一典故的唯一主画面", "在浏览器中加载并校验画面"];
const realmHubSessionKey = "dianjing:realm-hub";
const evidenceArchivePrefix = "dianjing:evidence:";
const goldenExampleQuery = "鸿门宴";
const goldenExampleTaskId = "DJ-HMY-GOLD-2026-01";

function pendingStory(query: string, resolution?: SourceResolution): StoryPackage {
  return {
    schemaVersion: "1.0.0", query, title: resolution?.title || query, era: resolution?.era || "",
    source: resolution?.work || "", sourceExcerpt: resolution?.canonicalText || "", sourceResolution: resolution,
    experienceMode: "perspective", dramaticEngine: "information-gap", emotionalCore: "", premise: "",
    prologue: [], sceneTitle: "", sceneMoment: "", sceneRationale: "", observations: [], roles: [], epilogue: [],
    aftermath: "", artwork: "hongmen", imagePrompt: "", motionPreset: "still", generatedBy: "AI",
  };
}

function normalizedSourceResolution(value?: SourceResolution): SourceResolution | undefined {
  if (!value) return undefined;
  return { ...value, canonicalText: normalizeCanonicalText(value.canonicalText) };
}

function verifiedLibraryReference(): ShlReference | undefined {
  const reference = shlReferenceStatus === "ready" ? shlReference || story.officialReference : undefined;
  return reference?.connected && reference.resultCount > 0 && reference.records?.length ? reference : undefined;
}

function librarySearchEmpty(reference = shlReference): boolean {
  return reference?.lookupStatus === "empty" || Boolean(reference && reference.resultCount === 0 && reference.queries?.some(query => query.status !== "failed"));
}

function libraryStatusText(): string {
  if (librarySearchEmpty()) return "上图接口已连接，未找到匹配的目录记录";
  return shlReferenceStatus === "loading" ? "正在查询上海图书馆目录" : "本次馆藏请求未完成";
}

function createTaskId(query: string, golden = false): string {
  if (golden) return goldenExampleTaskId;
  const slug = query.trim().replace(/\s+/g, "").slice(0, 6) || "典籍";
  return `DJ-${Date.now().toString(36).toUpperCase()}-${slug}`;
}

function evidenceRunKey(): string {
  return orchestrationTaskId || liveAssetRunId || bookJobId || currentQuery.trim().replace(/\s+/g, "-") || "latest";
}

function realmHubSnapshot() {
  return {
      savedAt: Date.now(), currentQuery, story, storyCompiled, storyCompileStatus, storyCompileError, sceneImageStatus, sceneImageError, pendingImageUrl, singleFlowStatus, shadowFlowError, bookFlowError,
      shadowFlowStatus, shadowPlay, shadowAssetProgress, shadowJobId, shadowWorkflowMessage, bookFlowStatus, bookFlowProgress, bookFlowMessage,
      bookJobId, bookFlowStage, bookSourceFound, firstFinished,
      bookArtifacts, bookArtifactTotal, bookRuleCount, bookCacheHit,
      bookSourceQuotes,
      returnPage,
      generationStartedAt,
      shlReferenceStatus, shlReference, sourceResolutionStatus, sourceResolution, sourceConfirmationStatus, liveAssetRunId, liveAssetManifest,
      orchestrationTaskId, goldenExampleMode, evidenceReadOnly, evidenceShareId, visitedModes: [...visitedModes],
  };
}

function saveRealmHubState(): boolean {
  if (uiPreviewPage) return false;
  const snapshot = JSON.stringify(realmHubSnapshot());
  try { sessionStorage.setItem(realmHubSessionKey, snapshot); } catch { /* Local archive can still work. */ }
  try {
    localStorage.setItem(`${evidenceArchivePrefix}${evidenceRunKey()}`, snapshot);
    localStorage.setItem(`${evidenceArchivePrefix}latest`, evidenceRunKey());
    workSavedLocally = true;
  } catch { workSavedLocally = false; }
  return workSavedLocally;
}

function clearRealmHubState(): void {
  try { sessionStorage.removeItem(realmHubSessionKey); } catch { /* optional */ }
}

function clearRecoveryTimers(): void {
  window.clearTimeout(singleRecoveryTimer);
  window.clearTimeout(shadowRecoveryTimer);
  window.clearTimeout(bookRecoveryTimer);
  window.clearTimeout(libraryRecoveryTimer);
  singleRecoveryTimer = undefined;
  shadowRecoveryTimer = undefined;
  bookRecoveryTimer = undefined;
  libraryRecoveryTimer = undefined;
}

function resetRecoveryState(): void {
  clearRecoveryTimers();
  singleRecoveryAttempt = 0;
  bookRecoveryAttempt = 0;
  libraryRecoveryAttempt = 0;
}

function consumeCompletedRealm(): ExperienceMode | "" {
  const url = new URL(window.location.href);
  const mode = url.searchParams.get("realmDone");
  if (mode !== "single" && mode !== "shadow" && mode !== "book") return "";
  const completedRun = url.searchParams.get("realmRun");
  url.searchParams.delete("realmDone");
  url.searchParams.delete("realmRun");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  // A game opened separately must not complete a different restored journey.
  if (mode === "book" && completedRun && completedRun !== bookJobId) return "";
  return mode;
}

function consumeReturnMarker(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("returningFrom")) return;
  url.searchParams.delete("returningFrom");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

function restoreRealmHubState(snapshot?: string, readOnly = false): boolean {
  try {
    const requestedRun = new URL(window.location.href).searchParams.get("run") || "";
    const archived = requestedRun ? localStorage.getItem(`${evidenceArchivePrefix}${requestedRun}`) : "";
    const raw = snapshot || archived || sessionStorage.getItem(realmHubSessionKey);
    if (!raw) return false;
    const saved = JSON.parse(raw) as {
      savedAt?: number; currentQuery?: string; story?: StoryPackage; storyCompiled?: boolean; storyCompileStatus?: FlowStatus; storyCompileError?: string; sceneImageStatus?: SceneImageStatus; sceneImageError?: string; shadowFlowError?: string; bookFlowError?: string;
      pendingImageUrl?: string; singleFlowStatus?: FlowStatus; shadowFlowStatus?: FlowStatus; shadowPlay?: ShadowPackage; shadowAssetProgress?: ShadowAssetProgress; shadowJobId?: string; shadowWorkflowMessage?: string;
      bookFlowStatus?: FlowStatus; bookFlowProgress?: number; bookFlowMessage?: string; bookJobId?: string;
      bookFlowStage?: string; bookSourceFound?: boolean; firstFinished?: ExperienceMode | "";
      bookArtifacts?: BookArtifact[]; bookArtifactTotal?: number; bookRuleCount?: number; bookCacheHit?: boolean;
      bookSourceQuotes?: string[];
      returnPage?: 0 | 1;
      generationStartedAt?: number;
      shlReferenceStatus?: FlowStatus; shlReference?: ShlReference; sourceResolutionStatus?: FlowStatus; sourceResolution?: SourceResolution; sourceConfirmationStatus?: SourceConfirmationStatus; liveAssetRunId?: string; liveAssetManifest?: LiveAssetManifest;
      orchestrationTaskId?: string; goldenExampleMode?: boolean; evidenceReadOnly?: boolean; evidenceShareId?: string; visitedModes?: ExperienceMode[];
    };
    if (!saved.story || !saved.currentQuery || !saved.savedAt) {
      clearRealmHubState();
      return false;
    }
    evidenceReadOnly = readOnly || Boolean(saved.evidenceReadOnly);
    evidenceShareId = saved.evidenceShareId || "";
    currentQuery = saved.currentQuery;
    const restoredResolution = normalizedSourceResolution(saved.sourceResolution || saved.story.sourceResolution);
    storyCompiled = saved.storyCompiled ?? Boolean(saved.story.query === currentQuery && saved.story.roles?.length && saved.story.prologue?.length);
    storyCompileStatus = saved.storyCompileStatus || (storyCompiled ? "ready" : "loading");
    storyCompileError = saved.storyCompileError || "";
    failure = storyCompileError;
    story = storyCompiled ? {
      ...saved.story,
      sourceExcerpt: restoredResolution?.canonicalText || normalizeCanonicalText(saved.story.sourceExcerpt),
      sourceResolution: restoredResolution,
    } : pendingStory(currentQuery, restoredResolution);
    phase = new URL(window.location.href).searchParams.get("view") === "evidence" ? "evidence" : "organizing";
    organizingStep = storyCompiled ? 5 : 1;
    sceneImageStatus = saved.sceneImageStatus || (story.imageUrl ? "ready" : "loading");
    singleFlowStatus = saved.singleFlowStatus || (story.imageUrl ? "ready" : "loading");
    sceneImageError = saved.sceneImageError || "";
    pendingImageUrl = saved.pendingImageUrl || "";
    shadowFlowError = saved.shadowFlowError || "";
    bookFlowError = saved.bookFlowError || "";
    shadowFlowStatus = saved.shadowFlowStatus || "loading";
    shadowPlay = saved.shadowPlay;
    shadowJobId = saved.shadowJobId || "";
    if (!evidenceReadOnly && !saved.goldenExampleMode && shadowJobId && (shadowFlowStatus === "error" || shadowFlowStatus === "ready" && !shadowPlay?.roles?.length)) {
      shadowFlowStatus = "loading";
      shadowFlowError = "";
    }
    shadowWorkflowMessage = saved.shadowWorkflowMessage || "";
    shadowAssetProgress = saved.shadowAssetProgress;
    bookFlowStatus = saved.bookFlowStatus || "loading";
    bookFlowProgress = saved.bookFlowProgress || 0;
    bookFlowMessage = saved.bookFlowMessage || "正在接回像素境";
    bookJobId = saved.bookJobId || "";
    bookFlowStage = saved.bookFlowStage || "resolving";
    bookSourceFound = Boolean(saved.bookSourceFound);
    bookArtifacts = Array.isArray(saved.bookArtifacts) ? saved.bookArtifacts : [];
    bookArtifactTotal = Number(saved.bookArtifactTotal || 0);
    bookRuleCount = Number(saved.bookRuleCount || 0);
    bookCacheHit = Boolean(saved.bookCacheHit);
    bookSourceQuotes = Array.isArray(saved.bookSourceQuotes) ? saved.bookSourceQuotes.filter((quote): quote is string => typeof quote === "string") : [];
    returnPage = saved.returnPage === 1 ? 1 : 0;
    firstFinished = saved.firstFinished || "";
    generationStartedAt = saved.generationStartedAt || saved.savedAt || Date.now();
    shlReferenceStatus = saved.shlReferenceStatus || "idle";
    shlReference = saved.shlReference;
    sourceResolutionStatus = saved.sourceResolutionStatus || (saved.story.sourceResolution ? "ready" : "idle");
    sourceResolution = restoredResolution;
    sourceConfirmationStatus = saved.sourceConfirmationStatus || "confirmed";
    pendingSourceContext = undefined;
    liveAssetRunId = saved.liveAssetRunId || "";
    liveAssetManifest = saved.liveAssetManifest;
    orchestrationTaskId = saved.orchestrationTaskId || saved.liveAssetRunId || saved.bookJobId || createTaskId(saved.currentQuery);
    goldenExampleMode = Boolean(saved.goldenExampleMode);
    if (!storyCompiled) {
      sceneImageStatus = "idle";
      singleFlowStatus = storyCompileStatus === "error" ? "error" : "loading";
      // Shadow and pixel production do not depend on the live-painting draft.
      sceneImageError ||= storyCompileError;
      if (sourceResolution && sourceConfirmationStatus !== "pending") sourceConfirmationStatus = "confirmed";
    }
    visitedModes.clear();
    (saved.visitedModes || []).forEach((mode) => visitedModes.add(mode));
    const completedRealm = consumeCompletedRealm();
    if (completedRealm) visitedModes.add(completedRealm);
    if (completedRealm) saveRealmHubState();
    const currentRequest = ++requestId;
    if (sourceConfirmationStatus === "pending" && sourceResolution) {
      pendingSourceContext = { query: currentQuery, currentRequest, resolvedSource: sourceResolution };
    }
    if (!evidenceReadOnly && sourceConfirmationStatus === "confirmed" && bookFlowStatus === "error") {
      bookFlowStatus = "loading";
      bookFlowError = "";
      bookFlowMessage = "正在同步制作进度";
    }
    if (!evidenceReadOnly && storyCompiled && sourceConfirmationStatus === "confirmed" && singleFlowStatus === "error") {
      singleFlowStatus = "loading";
      sceneImageStatus = "loading";
      sceneImageError = "正在接回活画进度";
    }
    if (!evidenceReadOnly) saveRealmHubState();
    render();
    if (evidenceReadOnly) return true;
    if (bookFlowStatus === "ready" && bookJobId) void refreshBookArtifacts(bookJobId, currentRequest);
    if (goldenExampleMode) {
      if ([singleFlowStatus, shadowFlowStatus, bookFlowStatus].some(status => status !== "ready")) void begin(goldenExampleQuery, { golden: true });
      else if (shlReferenceStatus !== "ready") void requestShlReference(story, currentRequest);
      return true;
    }
    if (sourceConfirmationStatus !== "confirmed") {
      if (shlReferenceStatus !== "ready") void requestShlReference(story, currentRequest);
      return true;
    }
    if (!storyCompiled) {
      if (sourceResolution) {
        if (shadowFlowStatus === "loading") void requestShadowPlay(story, currentRequest);
        if (bookFlowStatus === "loading") void requestBookWorld(sourceResolution.canonicalText, currentRequest, sourceResolution, shlReference);
        if (storyCompileStatus !== "error") void continueAfterSourceConfirmation({ query: currentQuery, currentRequest, resolvedSource: sourceResolution });
      }
      return true;
    }
    startEstimateTimer();
    if (liveAssetRunId) startLiveAssetPolling(liveAssetRunId, currentRequest);
    if (sceneImageStatus === "ready" && story.imageUrl && !liveAssetReceipt("hotspots")) {
      void requestRoleHotspots(story, story.imageUrl, currentRequest);
    }
    if (singleFlowStatus === "loading") {
      void recoverSingleFlow(currentRequest);
    }
    if (shadowFlowStatus === "loading") void requestShadowPlay(story, currentRequest);
    if (bookFlowStatus === "loading") void requestBookWorld(sourceResolution?.canonicalText || currentQuery, currentRequest, sourceResolution, story.officialReference);
    if (shlReferenceStatus !== "ready") void requestShlReference(story, currentRequest);
    return true;
  } catch {
    clearRealmHubState();
    return false;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]!);
}

function startEstimateTimer(): void {
  window.clearInterval(estimateTimer);
  estimateTimer = window.setInterval(() => {
    const stillLoading = [singleFlowStatus, shadowFlowStatus, bookFlowStatus].includes("loading");
    if ((phase === "organizing" || phase === "evidence") && stillLoading) renderBackground();
    else window.clearInterval(estimateTimer);
  }, 30_000);
}

async function refreshLiveAssetManifest(runId: string, currentRequest: number): Promise<void> {
  try {
    const response = await fetch(apiUrl(`story/assets/runs/${encodeURIComponent(runId)}`), { cache: "no-store", signal: timeoutSignal(5_000) });
    if (!response.ok) return;
    const manifest = await response.json() as LiveAssetManifest;
    if (currentRequest !== requestId || manifest.runId !== runId) return;
    const changed = liveAssetManifest?.updatedAt !== manifest.updatedAt;
    liveAssetManifest = manifest;
    // Receipts can arrive after the browser stopped waiting, including in a restored archive.
    if (!evidenceReadOnly && phase !== "entry" && storyCompiled && sourceConfirmationStatus === "confirmed" && singleFlowStatus !== "ready" && !sceneImageController && !singleRecoveryActive && !singleRecoveryTimer && liveAssetReceipt("main-image")?.previewUrl) {
      void recoverSingleFlow(currentRequest);
    }
    if (changed) {
      saveRealmHubState();
      if (phase === "organizing" || phase === "evidence") renderBackground();
    }
    if (manifest.receipts.length >= 4) window.clearInterval(liveAssetPollTimer);
  } catch {
    // The material proof remains optional; it never blocks the three experiences.
  }
}

function startLiveAssetPolling(runId: string, currentRequest: number): void {
  window.clearInterval(liveAssetPollTimer);
  void refreshLiveAssetManifest(runId, currentRequest);
  liveAssetPollTimer = window.setInterval(() => void refreshLiveAssetManifest(runId, currentRequest), 1_250);
}

async function createLiveAssetRun(query: string, currentRequest: number): Promise<string> {
  window.clearInterval(liveAssetPollTimer);
  liveAssetRunId = "";
  liveAssetManifest = undefined;
  try {
    const response = await fetch(apiUrl("story/assets/runs"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, taskId: orchestrationTaskId }),
      signal: timeoutSignal(5_000),
    });
    if (!response.ok) return "";
    const manifest = await response.json() as LiveAssetManifest;
    if (currentRequest !== requestId) return "";
    liveAssetRunId = manifest.runId;
    liveAssetManifest = manifest;
    startLiveAssetPolling(manifest.runId, currentRequest);
    return manifest.runId;
  } catch {
    return "";
  }
}

async function registerCuratedLiveAssets(input: StoryPackage, runId: string, currentRequest: number): Promise<void> {
  if (!runId) return;
  try {
    const response = await fetch(apiUrl(`story/assets/runs/${encodeURIComponent(runId)}/curated`), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ story: input, taskId: orchestrationTaskId }),
    });
    if (!response.ok) return;
    const manifest = await response.json() as LiveAssetManifest;
    if (currentRequest !== requestId) return;
    liveAssetManifest = manifest;
    saveRealmHubState();
    if (phase === "organizing" || phase === "evidence") renderBackground();
  } catch {
    // Curated demo evidence is non-blocking.
  }
}

function liveAssetReceipt(id: LiveAssetReceipt["id"]): LiveAssetReceipt | undefined {
  return liveAssetManifest?.receipts.find((receipt) => receipt.id === id);
}

function applyBookArtifacts(nextArtifacts: BookArtifact[], total: number, ruleCount: number): void {
  const cleanArtifacts = nextArtifacts.filter((artifact) => artifact?.id && artifact?.previewUrl);
  bookArtifacts = cleanArtifacts;
  bookArtifactTotal = Math.max(bookArtifactTotal, total || cleanArtifacts.length);
  bookRuleCount = Math.max(bookRuleCount, ruleCount || 0);
}

async function refreshBookArtifacts(jobId: string, currentRequest: number): Promise<void> {
  try {
    const response = await fetch(apiUrl(`book2world/jobs/${encodeURIComponent(jobId)}`), { cache: "no-store", signal: timeoutSignal(20_000) });
    const job = await response.json() as { status?: string; artifacts?: BookArtifact[] };
    if (!response.ok || job.status !== "complete" || !Array.isArray(job.artifacts) || currentRequest !== requestId || jobId !== bookJobId) return;
    applyBookArtifacts(job.artifacts, job.artifacts.length, bookRuleCount);
    saveRealmHubState();
    if (phase === "organizing" || phase === "complete" || phase === "evidence") renderBackground();
  } catch { /* The saved receipts remain available when their service is offline. */ }
}

function bookArtifactUrl(value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/generated/") && ["127.0.0.1", "localhost"].includes(window.location.hostname) && window.location.port === "8799") {
    return `http://127.0.0.1:4173${value}`;
  }
  if (value.startsWith("/generated/")) return suiteUrl(`compiler${value}`);
  return value;
}

function bookArtifactStageLabel(): string {
  if (bookFlowStatus === "ready") return "世界已经装配完成";
  if (bookFlowStatus === "error") return bookRecoveryTimer ? "正在恢复生成连接" : "生成暂时中断，可接着生成";
  if (bookFlowMessage.includes("预热")) return bookFlowMessage;
  if (bookFlowStage === "assembling") return "正在拆分素材并装配世界";
  if (bookFlowStage === "generating") return "素材正在逐项抵达";
  if (bookFlowStage === "compiling") return "规则已经编译，等待素材";
  if (bookSourceFound) return "原典已经找到";
  return "正在辨认原典";
}

function shadowAssetStageLabel(progress?: ShadowAssetProgress): string {
  if (shadowFlowStatus === "error") return "生成暂时中断，已完成内容已保留";
  if (shadowConnection === "reconnecting") return "进度连接中断，正在重新连接同一任务";
  if (shadowFlowStatus === "ready") return "整部演出已可播放";
  return progress?.message || shadowWorkflowMessage || "正在按已确认原典启动皮影制作";
}

function renderShlReference(): string {
  const reference = shlReference;
  const records = (reference?.records || []).slice(0, phase === "complete" ? 4 : 2);
  const returnedQueries = (reference?.queries || []).filter((query) => query.status === "returned").length;
  const detail = shlReferenceStatus === "loading"
    ? "正在查询古籍作品、版本实例与责任者 · 故事继续生成"
    : shlReferenceStatus === "ready" && reference
      ? `${escapeHtml(reference.dataset)} · 已调用 ${returnedQueries || 1} 个有效接口 · 返回 ${reference.resultCount} 条记录 · 已进入三境编译与结局复盘`
      : shlReferenceStatus === "error"
        ? libraryStatusText()
        : "将随故事整理查询上图古籍知识库";
  return `<aside class="shl-reference ${shlReferenceStatus}">
    <i aria-hidden="true"></i><span><b>上海图书馆开放数据${shlReferenceStatus === "ready" ? " · 已真实调用并返回" : ""}</b><small>${detail}</small></span>
    ${shlReferenceStatus === "ready" && reference ? `<em>${reference.retrievalMode === "verified_official_snapshot" ? "实时接口优先 · 含已核验官方响应缓存" : "官方 API 实时响应"} · 编译上游</em>
      <nav class="shl-reference-records" aria-label="上图返回记录">${records.length ? records.map((record) => `<a href="${escapeHtml(record.url || reference.referenceUrl)}" target="_blank" rel="noreferrer"><small>${escapeHtml(record.dataset.replace("古籍知识库 · ", ""))}</small><b>${escapeHtml(record.title)}</b><span>${escapeHtml(record.description || `检索词：${record.matchedBy}`)}</span><i>数据 URI ↗</i></a>`).join("") : `<a href="${escapeHtml(reference.referenceUrl)}" target="_blank" rel="noreferrer"><b>${escapeHtml(reference.highlights[0] || "上图古籍记录")}</b><i>数据 URI ↗</i></a>`}</nav>` : ""}
  </aside>`;
}

function renderShlRecap(): string {
  const reference = shlReference;
  if (shlReferenceStatus !== "ready" || !reference) return "";
  const records = (reference.records || []).slice(0, 6);
  const queries = reference.queries || [];
  const returnedQueries = queries.filter((query) => query.status === "returned");
  const workCount = records.filter((record) => record.kind === "work" || record.kind === "work-detail").length;
  const instanceCount = records.filter((record) => record.kind === "instance").length;
  const personCount = records.filter((record) => record.kind === "person").length;
  const annotationCount = records.filter((record) => record.kind === "annotation").length;
  return `<section class="shl-recap">
    <header><small>SHANGHAI LIBRARY · ANCIENT BOOK DATA REVIEW</small><h2>上图古籍数据核验复盘</h2><p>服务端持 Key 真实查询；作品、版本、责任者与源流先约束三境编译，逐字正文仍以原典为准。</p></header>
    <div class="shl-recap-grid">
      <article><b>01 · 原文参考</b><p>${escapeHtml(reference.sourceUse || `以“${reference.query}”查询上图古籍作品与版本目录；整理出 ${workCount} 条作品记录。`)}</p></article>
      <article><b>02 · 版本与源流</b><p>沿作品 URI 继续查询详情、版本、责任者与源流；返回 ${instanceCount} 条版本、${personCount} 条人物、${annotationCount} 条源流记录。</p></article>
      <article><b>03 · 结局复盘</b><p>${escapeHtml(reference.epilogueUse || reference.sourceBoundary || "古籍目录负责作品身份对齐，逐字引文仍回到原典。")}</p></article>
    </div>
    ${queries.length ? `<ol class="shl-query-audit">${queries.map((query) => `<li class="${query.status}"><code>${escapeHtml(query.endpoint)}</code><span>${escapeHtml(query.dataset)} · ${escapeHtml(query.query)}</span><b>${query.status === "returned" ? `返回 ${query.resultCount} 条` : query.status === "empty" ? "返回 0 条" : "请求失败"}</b></li>`).join("")}</ol>` : ""}
    ${records.length ? `<nav>${records.map((record) => `<a href="${escapeHtml(record.url || reference.referenceUrl)}" target="_blank" rel="noreferrer">${escapeHtml(record.title)} <span>${escapeHtml(record.dataset.replace("古籍知识库 · ", ""))} ↗</span></a>`).join("")}</nav>` : ""}
    <footer>有效返回接口 ${returnedQueries.length} / ${queries.length || 1} · 结构化记录 ${reference.resultCount} · ${reference.checkedAt ? `核验于 ${escapeHtml(new Date(reference.checkedAt).toLocaleString("zh-CN", { hour12: false }))}` : "本次会话已核验"}</footer>
  </section>`;
}

function renderRecentWorks(): string {
  let works: ReturnType<typeof recentWorks> = [];
  try { works = recentWorks(localStorage, evidenceArchivePrefix); } catch { /* Storage may be unavailable. */ }
  if (!works.length) return "";
  const card = (work: RecentWork) => {
    const checked = recentProgress.get(work.id);
    const value = checked?.savedAt === work.savedAt ? checked : work;
    return `<button type="button" data-resume-work="${escapeHtml(work.id)}"><span><b>${escapeHtml(work.title)}</b><small>${escapeHtml(work.source)}</small></span><span><small data-work-state="${escapeHtml(work.id)}" class="work-state is-${value.state}">${escapeHtml(recentWorkLabel(value))}</small><i data-work-action="${escapeHtml(work.id)}">${value.ready ? "进入作品 →" : "继续查看 →"}</i></span></button>`;
  };
  return `<section class="recent-works" aria-label="最近作品"><header><h2>最近作品</h2><span>已自动保存 · 制作进度会在这里更新</span></header>${works.slice(0, 3).map(card).join("")}${works.length > 3 ? `<details><summary>查看全部 ${works.length} 部作品</summary>${works.slice(3).map(card).join("")}</details>` : ""}</section>`;
}

function refreshHomeProgress(): void {
  if (uiPreviewPage || phase !== "entry" || recentRefreshActive || recentRefreshTimer) return;
  recentRefreshActive = true;
  void (async () => {
    let candidates: RecentWork[] = [];
    try { candidates = recentWorks(localStorage, evidenceArchivePrefix).filter(work => work.ready < 3).slice(0, 12); } catch { /* Optional archive. */ }
    for (let index = 0; index < candidates.length && phase === "entry"; index += 3) {
      await Promise.all(candidates.slice(index, index + 3).map(async work => {
        try {
          const raw = localStorage.getItem(`${evidenceArchivePrefix}${work.id}`);
          if (!raw) return;
          const saved = JSON.parse(raw);
          const value = await refreshRecentWorkState(saved, fetch, apiUrl, timeoutSignal(8_000));
          if (phase !== "entry" || localStorage.getItem(`${evidenceArchivePrefix}${work.id}`) !== raw) return;
          recentProgress.set(work.id, { savedAt: work.savedAt, ...value });
          // Update only the status, preserving a typed new query, open list and keyboard focus.
          document.querySelectorAll<HTMLElement>("[data-work-state]").forEach(label => {
            if (label.dataset.workState === work.id) { label.textContent = recentWorkLabel(value); label.className = `work-state is-${value.state}`; }
          });
          document.querySelectorAll<HTMLElement>("[data-work-action]").forEach(label => {
            if (label.dataset.workAction === work.id) label.textContent = value.ready ? "进入作品 →" : "继续查看 →";
          });
        } catch { /* Keep the last saved status if a connection is unavailable. */ }
      }));
    }
    recentRefreshActive = false;
    if (phase === "entry" && candidates.some(work => recentProgress.get(work.id)?.ready !== 3)) recentRefreshTimer = window.setTimeout(() => {
      recentRefreshTimer = undefined;
      if (document.visibilityState === "visible") refreshHomeProgress();
    }, 15_000);
  })();
}

function renderEntry(): string {
  return `<main class="entry-screen screen">
    <div class="entry-texture" aria-hidden="true"></div>
    <div class="entry-bamboo-world" aria-hidden="true"><img src="${realmPreviewUrl(archivePosterUrl)}" alt=""></div>
    <header class="brand"><span>典</span><div><b>典境</b><small>DIANJING · BOOK TO WORLD</small></div></header>
    <section class="entry-core">
      <p class="entry-question">一篇原典 · 一个任务 · 三种文化现场</p>
      <h1><span>让沉睡的文字，</span><em>重新成为现场。</em></h1>
      <p class="entry-promise">输入一段典籍，经上海图书馆开放数据核定后，生成可见、可演、可运行的三种文化现场。</p>
      <form id="story-form" class="story-form">
        <label for="story-input">输入典籍，现场生成</label>
        <div class="input-line">
          <input id="story-input" name="story" value="${escapeHtml(currentQuery)}" maxlength="5000" autocomplete="off" placeholder="典故名、篇名，或粘贴一段原典" required>
          <button type="submit"><span>现场生成</span><i>→</i></button>
        </div>
      </form>
      <button class="entry-example-link" id="open-golden-example" type="button"><span>立即体验完整生成</span><b>《鸿门宴》黄金范例</b><i>↗</i></button>
      ${failure ? `<p class="entry-error">${escapeHtml(failure)}</p>` : ""}
      ${renderRecentWorks()}
    </section>
    <footer class="entry-foot"><span>见其境</span><i></i><b>演其事 · 行其理</b></footer>
  </main>`;
}

function sourceRecordKind(kind: string): string {
  if (kind === "work") return "作品";
  if (kind === "instance") return "版本";
  if (kind === "person") return "责任者";
  if (kind === "annotation") return "源流";
  return "资料";
}

function renderSourceTextCitation(resolution?: SourceResolution): string {
  if (!/^https?:\/\//.test(resolution?.sourceUrl || "")) return "";
  return `<p class="source-text-citation">原文检索来源 · <a href="${escapeHtml(resolution!.sourceUrl!)}" target="_blank" rel="noreferrer">${escapeHtml(resolution?.sourceTitle || "查看原文")} ↗</a></p>`;
}

function renderSourceConfirmation(): string {
  const resolution = sourceResolution;
  const reference = shlReference;
  const records = (reference?.records || []).slice(0, 3);
  const dataReady = shlReferenceStatus === "ready" && Boolean(reference?.connected && reference.resultCount > 0 && records.length);
  const referenceSettled = shlReferenceStatus === "ready" || shlReferenceStatus === "error";
  const canConfirm = Boolean(resolution) && referenceSettled;
  const confidence = resolution?.confidence === "high" ? "高置信识别" : resolution?.confidence === "medium" ? "建议核对" : "等待确认";
  const evidenceState = shlReferenceStatus === "loading"
    ? `<div class="source-confirm-evidence-wait"><i></i><span>正在核对上海图书馆馆藏目录</span></div>`
    : dataReady
      ? `<div class="source-confirm-evidence-head"><span><i></i>上海图书馆开放数据已返回</span><b>${reference?.resultCount || 0} 条目录证据</b></div>
        <nav class="source-confirm-records" aria-label="上海图书馆返回记录">${records.map((record, index) => `<a href="${escapeHtml(record.url || reference?.referenceUrl || "#")}" target="_blank" rel="noreferrer" style="--order:${index}"><small>${sourceRecordKind(record.kind)}</small><b>${escapeHtml(record.title)}</b></a>`).join("")}</nav>`
      : `<div class="source-confirm-evidence-error"><span><b>${libraryStatusText()}</b><small>${librarySearchEmpty() ? "已保留完整原文；可核对出处后继续，或换一个线索重新查找。" : "完整原文已保留；可立即重试，或确认原典后继续。"}</small></span><button id="retry-source-reference" type="button">立即重试</button></div>`;

  const excerpt = resolution
    ? (resolution.canonicalText.match(/[^。！？；\n]+[。！？；]?/g) || [resolution.canonicalText]).slice(0, 5).join("")
    : "";
  const hasMoreCanonicalText = Boolean(resolution && resolution.canonicalText.length > excerpt.length);

  return `<main class="source-confirm-screen screen ${resolution ? "has-source" : "is-resolving"}">
    ${renderPagePoster("source", archivePosterUrl)}
    <div class="source-confirm-grain" aria-hidden="true"></div>
    <header class="source-confirm-header">
      <div class="brand"><span>典</span><div><b>典境</b><small>SOURCE VERIFICATION</small></div></div>
      <button class="corner-action" id="cancel" type="button">换一个线索</button>
    </header>
    <section class="source-confirm-stage">
      ${resolution ? `<article class="source-leaf">
        <header class="source-leaf-heading">
          <p><span>从你的线索</span><i>→</i><b>找回原典</b></p>
          <em>${confidence}</em>
        </header>
        <div class="source-leaf-title">
          <h1>${escapeHtml(resolution.title)}</h1>
          <p>${escapeHtml([resolution.era, resolution.work].filter(Boolean).join(" · "))}</p>
        </div>
        <section class="source-leaf-reading">
          <blockquote class="source-leaf-text">${escapeHtml(excerpt)}</blockquote>
          ${hasMoreCanonicalText ? `<details class="source-leaf-fulltext"><summary>展开完整原文 <i>↓</i></summary><p>${escapeHtml(resolution.canonicalText)}</p></details>` : ""}
        </section>
        <p class="source-leaf-recognition">${escapeHtml(resolution.recognition)}</p>
        ${renderSourceTextCitation(resolution)}
        <aside class="source-confirm-evidence">${evidenceState}</aside>
        <button class="source-evidence-open" type="button" data-open-evidence>${dataReady ? "查看本次馆藏回执" : "查看本次核验状态"} <i>↗</i></button>
        <footer class="source-confirm-actions">
          <button class="source-reject" id="reject-source" type="button">不是这篇</button>
          <p>先找到真实的原典，再让世界从这里生长。</p>
          <button class="source-approve ${dataReady ? "is-verified" : "is-source-only"}" id="confirm-source" type="button" ${canConfirm ? "" : "disabled"}><span>${dataReady ? "馆藏记录已核验" : shlReferenceStatus === "error" ? "按识别结果确认" : "等待馆藏回执"}</span><b>${dataReady ? "确认原典并开启三境" : "确认原典，先开启三境"}</b><i>→</i></button>
        </footer>
        ${failure ? `<p class="source-confirm-runtime-error" role="alert">${escapeHtml(failure)}</p>` : ""}
      </article>` : `<section class="source-confirm-searching" aria-live="polite"><i><span>典</span></i><p>ORIGINAL SOURCE</p><h1><span>从一则线索，</span><b>找回它的原典。</b></h1><div><span></span></div><small>真实请求已发出 · 正在辨认篇名、出处与完整原文</small></section>`}
    </section>
  </main>`;
}

type ReturnTraceMode = "single" | "shadow" | "book";

function cleanSourcePhrase(value: string): string {
  return value.replace(/[\s，。！？；：“”‘’、（）《》〈〉—…·,.!?;:'"()\-]/g, "");
}

function sourcePhraseAffinity(segment: string, phrase: string): number {
  const left = cleanSourcePhrase(segment);
  const right = cleanSourcePhrase(phrase);
  if (!left || !right) return 0;
  if (left.includes(right) || right.includes(left)) return Math.min(left.length, right.length) + 20;
  const leftPairs = new Set(Array.from({ length: Math.max(0, left.length - 1) }, (_, index) => left.slice(index, index + 2)));
  let shared = 0;
  for (let index = 0; index < right.length - 1; index += 1) if (leftPairs.has(right.slice(index, index + 2))) shared += 1;
  return shared * 2 / Math.max(1, Math.min(left.length, right.length));
}

function readableShadowSource(value: string): string {
  return /^叙事串联(?:[：:]|$)/.test(value.trim()) ? "" : value;
}

function renderReturnedOriginal(): string {
  const original = sourceResolution?.canonicalText || story.sourceExcerpt || story.source;
  const segments = original.match(/[^。！？；\n]+[。！？；]?|\n/g) || [original];
  const traces = new Map<number, Set<ReturnTraceMode>>();
  const traceTerms: Record<ReturnTraceMode, string[]> = {
    single: [story.sceneTitle, story.sceneMoment, ...story.roles.flatMap((role) => [role.sourceAction, role.sourceActionPlain])].filter(Boolean),
    shadow: (shadowPlay?.scenes || []).flatMap((scene) => [readableShadowSource(scene.source), scene.plain]).filter(Boolean),
    book: bookSourceQuotes.filter(Boolean),
  };
  const fallbackIndex: Record<ReturnTraceMode, number> = {
    single: Math.max(0, Math.floor(segments.length * .28)),
    shadow: Math.max(0, Math.floor(segments.length * .56)),
    book: Math.max(0, Math.floor(segments.length * .82)),
  };
  (["single", "shadow", "book"] as ReturnTraceMode[]).forEach((mode) => {
    const ranked = segments.map((segment, index) => ({
      index,
      score: traceTerms[mode].reduce((best, phrase) => Math.max(best, sourcePhraseAffinity(segment, phrase)), 0),
    })).sort((left, right) => right.score - left.score);
    const matches = ranked.filter((item) => item.score >= .45).slice(0, 2);
    const selected = matches.length ? matches : [{ index: Math.min(segments.length - 1, fallbackIndex[mode]), score: 0 }];
    selected.forEach(({ index }) => {
      const set = traces.get(index) || new Set<ReturnTraceMode>();
      set.add(mode);
      traces.set(index, set);
    });
  });
  const labels: Record<ReturnTraceMode, string> = { single: "见", shadow: "演", book: "行" };
  const allIndexes = segments.map((_, index) => index).filter((index) => segments[index] !== "\n");
  const selectedIndexes = segments.length <= 8
    ? allIndexes
    : [...new Set([0, 1, ...traces.keys(), Math.max(0, segments.length - 2), segments.length - 1])]
      .filter((index) => segments[index] && segments[index] !== "\n")
      .sort((left, right) => left - right)
      .slice(0, 8);
  return selectedIndexes.map((index, order) => {
    const segment = segments[index];
    const modes = [...(traces.get(index) || [])];
    const classes = modes.map((mode) => `trace-${mode}`).join(" ");
    const label = modes.map((mode) => labels[mode]).join(" · ");
    const previous = selectedIndexes[order - 1];
    const ellipsis = order > 0 && index - previous > 1 ? `<span class="return-source-ellipsis">……</span>` : "";
    return `${ellipsis}<span class="return-source-fragment ${classes}" ${label ? `data-trace="${label}"` : ""}>${escapeHtml(segment)}</span>`;
  }).join("");
}

function renderReturnToSource(): string {
  const bareTitle = story.title.replace(/[《》]/g, "");
  const work = sourceResolution?.work || story.source;
  const referenceCount = verifiedLibraryReference()?.resultCount || 0;
  const sourcePage = `<section class="return-source-stage return-source-page">
      <article class="return-source-sheet">
        <header><p>三境走完，重新读这一页</p><span>${escapeHtml(story.era)}</span></header>
        <h1>${escapeHtml(bareTitle)}</h1>
        <h2>${escapeHtml(work)}</h2>
        <p class="return-source-text">${renderReturnedOriginal()}</p>
        <footer>
          <nav aria-label="三境留下的原文痕迹"><span><i>见</i>人物与现场</span><span><i>演</i>事件与动作</span><span><i>行</i>方法与步骤</span></nav>
          <small>${referenceCount ? `上海图书馆开放数据 · 已返回 ${referenceCount} 条目录证据` : "原典已由用户确认 · 馆藏目录待服务恢复后补核"}</small>
        </footer>
      </article>
      <button class="return-source-continue" id="complete-return-source" type="button"><small>原文没有改变，你读到的东西已经改变</small><b>合上这一页</b><i>→</i></button>
    </section>`;
  const realizationPage = `<section class="return-source-stage return-realization-page">
      <div class="return-source-realization">
        <p>原文一个字也没有改变。</p>
        <p>但这些字，已经不再只是字。</p>
        <h2>你刚刚进入了《${escapeHtml(bareTitle)}》。</h2>
        <strong>典籍，不止可以被阅读。</strong>
        <nav>
          <button id="unfold-again" type="button"><small>从同一页重新出发</small><b>重新展开此篇</b><span>↺</span></button>
          <button id="another-source" type="button"><small>让另一页开始生长</small><b>展开另一部典籍</b><span>→</span></button>
        </nav>
      </div>
    </section>`;
  return `<main class="return-source-screen screen ${returnPage === 0 ? "is-source-page" : "is-realization-page"}">
    ${renderPagePoster("return")}
    <div class="return-source-grain" aria-hidden="true"></div>
    ${returnPage === 0 ? `<div class="returning-realms" aria-hidden="true"><i>见</i><i>演</i><i>行</i></div>` : ""}
    <header class="return-source-header">
      <div class="brand"><span>典</span><div><b>典境</b><small>THREE REALMS · ONE SOURCE</small></div></div>
      <small>${returnPage === 0 ? "三境归卷" : "这一页，已经被进入"}</small>
    </header>
    ${returnPage === 0 ? sourcePage : realizationPage}
  </main>`;
}

type GenerationTrail = {
  mode: ExperienceMode;
  mark: string;
  title: string;
  state: "ready" | "working" | "recovering" | "waiting" | "failed";
  stateLabel: string;
  stages: string[];
  stageRank: number;
  message: string;
  proof: string;
  origin: string;
};

function proofAssetUrl(value: string): string {
  if (!value || /^https?:\/\//i.test(value)) return value;
  if (value.startsWith(sceneBase) || value.startsWith(suiteBase)) return value;
  return suiteUrl(value.replace(/^\/+/, ""));
}

function trailState(status: FlowStatus): GenerationTrail["state"] {
  return status === "ready" ? "ready" : status === "error" ? "failed" : status === "loading" ? "working" : "waiting";
}

function trailStateLabel(status: FlowStatus): string {
  return status === "ready" ? "已可体验" : status === "error" ? "暂时中断" : status === "loading" ? "正在生成" : "等待启动";
}

function generationTrails(): GenerationTrail[] {
  const liveReceipts = liveAssetManifest?.receipts || [];
  const liveLatest = liveReceipts.at(-1);
  const liveCheckpoints = [liveAssetReceipt("story"), liveAssetReceipt("narrative"), liveAssetReceipt("main-image"), liveAssetReceipt("hotspots")];
  const liveOrigin = liveReceipts.some((receipt) => receipt.origin === "generated")
    ? "本轮新生成"
    : liveReceipts.some((receipt) => receipt.origin === "cache")
      ? "已读取生成存档"
      : liveReceipts.some((receipt) => receipt.origin === "curated") ? "已读取验证范例" : "等待首份文件";
  const hotspotCount = liveAssetReceipt("hotspots")?.count || 0;

  const shadowProgress = shadowAssetProgress;
  const shadowStageRank = shadowFlowStatus === "ready" ? 4
    : shadowProgress?.stage === "assembling" ? 3
      : shadowProgress?.stage === "generating" ? 2
        : shadowProgress?.stage === "rigging" ? 1 : 0;
  const shadowArrivals = shadowProgress?.arrivals || [];
  const shadowOrigin = shadowPlay?.cached
    ? "已读取生成存档"
    : shadowArrivals.some((arrival) => arrival.origin === "generated-now") ? "本轮新生成" : "等待首份文件";

  const bookStageRank = bookFlowStatus === "ready" ? 4
    : bookFlowStage === "assembling" ? 3
      : bookFlowStage === "generating" || bookFlowStage === "compiling" ? 2
        : bookSourceFound ? 1 : 0;

  return [
    {
      mode: "single", mark: "见", title: "活画境", state: trailState(singleFlowStatus), stateLabel: trailStateLabel(singleFlowStatus),
      stages: ["故事结构", "现场构图", "生成主画面", "校准人物"], stageRank: singleFlowStatus === "ready" ? 4 : liveCheckpoints.filter(Boolean).length,
      message: singleFlowStatus === "ready" ? "关键现场已经显影" : liveLatest?.summary || "正在从原文锁定唯一现场",
      proof: liveReceipts.length ? `1 场景 · ${story.roles.length} 人物 · ${hotspotCount || "·"} 热点` : "真实文件抵达后逐项点亮",
      origin: liveOrigin,
    },
    {
      mode: "shadow", mark: "演", title: "皮影境", state: trailState(shadowFlowStatus), stateLabel: trailStateLabel(shadowFlowStatus),
      stages: ["剧情与动作", "准备影人", "制作素材", "组装演出"], stageRank: shadowStageRank,
      message: shadowAssetStageLabel(shadowProgress),
      proof: shadowProgress && shadowProgress.roles.total + shadowProgress.backgrounds.total > 0 ? `${shadowProgress.roles.completed}/${shadowProgress.roles.total} 人物 · ${shadowProgress.backgrounds.completed}/${shadowProgress.backgrounds.total} 布景${shadowProgress.props.total ? ` · ${shadowProgress.props.completed}/${shadowProgress.props.total} 道具` : ""}` : shadowProgress?.storyPreview ? `${shadowProgress.storyPreview.scenes.length} 幕剧情已写好` : "素材清单尚在编排",
      origin: shadowOrigin,
    },
    {
      mode: "book", mark: "行", title: "运行典籍", state: trailState(bookFlowStatus), stateLabel: trailStateLabel(bookFlowStatus),
      stages: ["辨认原典", "编译规则", "生成素材", "组装世界"], stageRank: bookStageRank,
      message: bookArtifactStageLabel(),
      proof: `${bookRuleCount || "·"} 个交互步骤 · ${bookArtifacts.length}${bookArtifactTotal ? `/${bookArtifactTotal}` : ""} 项像素素材`,
      origin: bookCacheHit ? "已读取生成存档" : bookArtifacts.length ? "本轮新生成" : "等待首份文件",
    },
  ];
}

function renderWaitingRoom(): string {
  if (evidenceReadOnly) return "";
  const allReady = [singleFlowStatus, shadowFlowStatus, bookFlowStatus].every(status => status === "ready");
  if (allReady && waitingRoomRun !== evidenceRunKey()) return "";
  waitingRoomRun = evidenceRunKey();
  const input: WaitingInput = {
    single: singleFlowStatus, shadow: shadowFlowStatus, book: bookFlowStatus, storyCompiled, startedAt: generationStartedAt,
    sceneImageReady: sceneImageStatus === "ready", live: liveAssetManifest, shadowProgress: shadowAssetProgress,
    shadowMessage: shadowAssetProgress?.message || shadowWorkflowMessage, reconnecting: shadowConnection === "reconnecting",
    bookStage: bookFlowStage, bookRules: bookRuleCount, bookArtifacts: bookArtifacts.map(asset => ({ ...asset, previewUrl: bookArtifactUrl(asset.previewUrl) })),
  };
  const rows = waitingProgress(input), ready = rows.filter(row => row.state === "ready");
  const first = ready.find(row => row.mode === firstFinished) || ready[0];
  const assets = waitingAssets(input);
  const background = assets.filter(asset => asset.kind === "background").at(-1);
  const figures = assets.filter(asset => asset.kind === "role").slice(-2);
  const previousAssets = new Set(Array.from(document.querySelectorAll<HTMLElement>("[data-waiting-asset]")).map(node => node.dataset.waitingAsset));
  const renderAsset = (asset: (typeof assets)[number]) => `<figure class="waiting-asset asset-${asset.kind}${previousAssets.has(asset.id) ? "" : " is-arriving"}" data-waiting-asset="${escapeHtml(asset.id)}"><img src="${escapeHtml(proofAssetUrl(asset.url))}" alt="${escapeHtml(asset.label)}" decoding="async"><figcaption>${escapeHtml(asset.label)}<small>${asset.origin}</small></figcaption></figure>`;
  const producing = rows.some(row => row.state === "loading");
  const minutes = Math.max(0, Math.floor((Date.now() - generationStartedAt) / 60_000));
  const description = allReady ? "三境已完成，选择一境进入。" : first ? `${first.title}已就绪，可以先进入。${producing ? "其余境的进度会继续更新。" : "未完成的境可以继续制作。"}` : producing ? "三境分别制作，哪一境先完成，就可以先进入。" : "制作暂时中断，已完成的内容已保留。可以分别继续。";
  const saved = workSavedLocally || uiPreviewPage;
  return `<section class="waiting-room ${first ? "has-ready" : ""}" aria-labelledby="waiting-title">
    <div class="unseal-leaves" aria-hidden="true"><i></i><i></i></div>
    <header class="waiting-heading"><div><p class="overline">三境制作 <span>${ready.length} / 3 已就绪</span></p><h1 id="waiting-title">${escapeHtml(sourceResolution?.title || story.title)}</h1></div><div class="waiting-heading-aside"><div class="unseal-seal waiting-seal" aria-hidden="true"><span>${allReady ? "成" : "制"}</span></div><span class="waiting-elapsed">${allReady ? "制作完成" : !producing ? "制作已暂停" : minutes ? `已制作 ${minutes} 分钟` : "刚刚开始制作"}</span></div></header>
    <p class="waiting-summary" role="status">${description}</p>
    <ol class="waiting-progress" aria-label="三境制作进度">${rows.map(row => `<li class="is-${row.state}"><div class="waiting-progress-mark" aria-hidden="true">${row.mark}</div><div class="waiting-realm-copy"><header><b>${row.title}</b><span>${row.state === "ready" ? "已就绪" : row.state === "error" ? "暂时中断" : row.state === "idle" ? "等待开始" : "制作中"}</span></header><p>${escapeHtml(row.now)}</p>${row.state !== "ready" && !["原典已确认", "完整原文已交给皮影导演"].includes(row.done) ? `<small>${escapeHtml(row.done)}</small>` : ""}${row.estimate ? `<small class="waiting-estimate">${escapeHtml(row.estimate)}</small>` : ""}</div>${row.state === "error" ? `<button id="waiting-retry-${row.mode}" class="waiting-realm-action" type="button" data-experience="${row.mode}">继续制作 <i>→</i></button>` : row.state === "ready" ? `<button id="waiting-enter-${row.mode}" class="waiting-realm-action waiting-primary" type="button" data-experience="${row.mode}">进入${row.title} <i>→</i></button>` : '<span class="waiting-pulse" aria-hidden="true"></span>'}</li>`).join("")}</ol>
    ${background || figures.length ? `<section class="waiting-arrivals" aria-label="已完成的布景与人物"><p>新抵达的素材</p><div class="waiting-atelier ${background ? "has-scenery" : ""}">${background ? `<div class="waiting-scenery">${renderAsset(background)}</div>` : ""}${figures.length ? `<div class="waiting-figures">${figures.map(renderAsset).join("")}</div>` : ""}</div></section>` : ""}
    <footer class="waiting-footer"><p class="waiting-save ${saved ? "is-saved" : "is-unsaved"}">${saved ? "已保存在本机，回首页后可从「最近作品」继续。" : '本机保存失败，请保持页面打开。<button type="button" data-save-work>重试保存</button>'}</p><nav class="waiting-footer-actions" aria-label="作品资料"><button type="button" data-open-evidence>原文与出处 ↗</button><button id="waiting-materials" type="button" data-open-materials>创作卷 <small>含剧透</small> ↓</button></nav></footer>
  </section>`;
}

function renderOrganizing(): string {
  if (sourceConfirmationStatus !== "confirmed") return renderSourceConfirmation();
  const resolved = storyCompiled && story.query === currentQuery;
  const currentStep = organizingSteps[Math.min(organizingStep, organizingSteps.length - 1)];
  const worldArtifact = bookArtifacts.find((artifact) => artifact.kind === "world");
  const modes: Array<{ mode: ExperienceMode; numeral: string; name: string; status: FlowStatus; description: string; action: string; art: string }> = [
    { mode: "single", numeral: "壹", name: "活画境", status: singleFlowStatus, description: "走近人物，窥见各自心事。", action: "入画", art: currentPosterUrl() },
    { mode: "shadow", numeral: "贰", name: "皮影境", status: shadowFlowStatus, description: "点亮影幕，重演故事始末。", action: "启幕", art: shadowPlay?.scenes[0]?.backgroundUrl || archivePosterUrl },
    { mode: "book", numeral: "叁", name: "运行典籍", status: bookFlowStatus, description: "亲历抉择，探寻因果。", action: "启程", art: worldArtifact ? bookArtifactUrl(worldArtifact.previewUrl) : archivePosterUrl },
  ];
  const stageIndex = !visitedModes.has("single") ? 0 : !visitedModes.has("shadow") ? 1 : !visitedModes.has("book") ? 2 : 3;
  const stageChanged = stageIndex !== lastJourneyStage;
  lastJourneyStage = stageIndex;
  if (stageIndex === 3) return renderReturnToSource();
  const stageCopy = {
    eyebrow: "同一原典 · 三境共生",
    title: "一篇典籍，三个世界。",
    line: evidenceReadOnly ? "这是分享时保存的三境记录，可以进入已经完成的体验。" : verifiedLibraryReference()
      ? "它们共享同一任务、同一馆藏记录与同一段原典；哪一境先就绪就先进入。"
      : "它们共享同一任务与同一段完整原典；哪一境先就绪就先进入，馆藏回执恢复后自动补入。",
    mark: "典",
  };
  const originLabel = stageIndex === 0 && currentQuery.trim() !== story.title.trim() ? currentQuery : "原典";
  const waitingMarkup = renderWaitingRoom();
  const isWaiting = Boolean(waitingMarkup);
  const trails = generationTrails();
  const gateMarkup = `<nav class="realm-portals" aria-label="三境入口">${modes.map((mode) => {
    const trail = trails.find((item) => item.mode === mode.mode)!;
    const canOpen = mode.status === "ready" || mode.status === "error" && !evidenceReadOnly;
    const visited = visitedModes.has(mode.mode);
    const errorSummary = mode.mode === "shadow" ? shadowFlowError : mode.mode === "book" ? bookFlowError : sceneImageError;
    const status = visited ? "重入此境" : mode.status === "ready" ? mode.action : evidenceReadOnly ? "存档未完成" : mode.status === "error" ? "接着生成" : "制作中";
    const detail = mode.status === "error" ? `生成未完成${errorSummary ? ` · ${errorSummary.slice(0, 48)}` : ""}` : trail.message;
    return `<button class="realm-portal realm-${mode.mode} ${mode.status} ${visited ? "visited" : ""}" data-experience="${mode.mode}" type="button" ${canOpen ? "" : "disabled"}>
      <img class="realm-portal-art" src="${escapeHtml(realmPreviewUrl(mode.art))}" alt="" loading="eager" decoding="async">
      <span class="realm-portal-veil" aria-hidden="true"></span>
      <span class="realm-portal-top"><span>第${mode.numeral}境</span><small>${visited ? "已留足迹" : mode.status === "ready" ? "可入境" : mode.status === "error" ? "暂时中断" : "制作中"}</small></span>
      <span class="realm-portal-mark" aria-hidden="true">${trail.mark}</span>
      <span class="realm-portal-content"><b>${mode.name}</b><span>${mode.description}</span>${mode.status !== "ready" ? `<small class="realm-portal-progress">${escapeHtml(detail)}</small>` : ""}<span class="realm-portal-action">${status}<i aria-hidden="true">→</i></span></span>
    </button>`;
  }).join("")}</nav>`;
  return `<main class="organizing-screen journey-screen realm-portals-integrated screen ${isWaiting ? "is-waiting evidence-screen" : ""} ${stageChanged ? "is-stage-entering" : ""} ${stageIndex === 0 ? "is-live-assets" : ""} ${stageIndex === 1 ? "is-shadow-assets" : ""} ${stageIndex === 2 ? "is-one-more" : ""}">
    ${renderPagePoster(isWaiting ? "evidence" : "journey", realmPreviewUrl(currentPosterUrl()))}
    <header class="realm-hub-header${isWaiting ? " evidence-header" : ""}">
      <div class="brand"><span>典</span><div><b>典境</b><small>THREE REALMS${isWaiting ? "" : ` · 0${visitedModes.size} / 03`}</small></div></div>
      <div class="hub-actions">${isWaiting ? '<button class="corner-action" id="waiting-home" type="button">返回首页 ↗</button>' : '<button class="corner-action" id="cancel" type="button">返回首页</button>'}</div>
    </header>
    <section class="journey-hub">
      <section class="journey-reveal">
        ${isWaiting ? waitingMarkup : `<div class="ritual-mark" aria-hidden="true">${stageCopy.mark}</div>
        <p class="ritual-source">${escapeHtml(originLabel)} · ${escapeHtml(resolved ? story.title : currentStep)}${resolved ? ` · ${escapeHtml(story.source)}` : ""}</p>
        <header class="journey-copy ritual-copy">
          <p class="overline">${stageCopy.eyebrow}</p>
          <h1>${stageCopy.title}</h1>
          <blockquote>${stageCopy.line}</blockquote>
        </header>
        ${gateMarkup}
        <nav class="hub-dossier-links" aria-label="作品资料"><button type="button" data-open-evidence>原文与出处 ↗</button><button type="button" data-open-materials>创作卷 · 含剧透 ↓</button></nav>`}
      </section>
      ${renderEvidenceDossier(true, true)}
    </section>
    ${!isWaiting && bookFlowError ? `<p class="flow-error journey-error">像素境尚未完成：${escapeHtml(bookFlowError)}</p>` : ""}
  </main>`;
}

function renderSceneLoading(): string {
  const failed = sceneImageStatus === "error";
  return `<main class="scene-loading-screen screen">
    ${renderPagePoster("loading")}
    <button class="corner-action" id="return-to-hub" type="button">离开本境</button>
    <section>
      <p class="overline">${failed ? "主画面正在恢复" : "前情已抵达现场"}</p>
      <h1>${escapeHtml(prologueStarted ? story.sceneTitle : story.title)}</h1>
      <div class="image-developing" aria-hidden="true"><i></i><span></span></div>
      ${prologueStarted ? `<blockquote>${escapeHtml(story.sceneMoment)}</blockquote>` : ""}
      <p>${failed ? escapeHtml(sceneImageError || "正在重新接入主画面。") : "主画面显影中。"}</p>
      ${failed ? `<button id="retry-image" type="button">继续加载主画面 <span>→</span></button>` : ""}
    </section>
  </main>`;
}

function renderAmbientMotion(): string {
  if (story.motionPreset === "firelight") {
    return `<div class="light-breathe" aria-hidden="true"></div>
      <div class="smoke smoke-a" aria-hidden="true"></div><div class="smoke smoke-b" aria-hidden="true"></div>
      <div class="ember-field" aria-hidden="true">${Array.from({ length: 12 }, (_, index) => `<i style="--x:${6 + (index * 23) % 88}%;--y:${3 + (index * 11) % 24}%;--delay:${-index * .47}s;--duration:${3.8 + (index % 4) * .5}s"></i>`).join("")}</div>`;
  }
  if (story.motionPreset === "mist") {
    return `<div class="light-breathe" aria-hidden="true"></div><div class="mist-field mist-a" aria-hidden="true"></div><div class="mist-field mist-b" aria-hidden="true"></div>`;
  }
  if (story.motionPreset === "dust") {
    return `<div class="dust-field" aria-hidden="true">${Array.from({ length: 18 }, (_, index) => `<i style="--x:${3 + (index * 31) % 94}%;--y:${14 + (index * 17) % 70}%;--delay:${-index * .63}s;--size:${1 + index % 3}px"></i>`).join("")}</div>`;
  }
  if (story.motionPreset === "rain") {
    return `<div class="rain-field" aria-hidden="true">${Array.from({ length: 26 }, (_, index) => `<i style="--x:${1 + (index * 19) % 98}%;--delay:${-index * .19}s;--duration:${.7 + (index % 5) * .08}s"></i>`).join("")}</div>`;
  }
  return `<div class="light-breathe is-still" aria-hidden="true"></div>`;
}

function renderIntertitle(kind: "prologue" | "epilogue"): string {
  const lines = kind === "prologue" ? story.prologue : story.epilogue;
  const heading = kind === "prologue" ? "前情" : "尾声";
  const current = lines[Math.min(lineIndex, lines.length - 1)] || "";
  return `<main class="intertitle-screen screen ${kind}">
    ${renderPagePoster(`intertitle-${kind}`)}
    <button class="corner-action" id="skip-lines" type="button">跳过</button>
    <div class="chapter-index"><span>${kind === "prologue" ? "一" : "三"}</span><i></i><b>${heading}</b></div>
    <section class="intertitle-core" id="advance-line" aria-live="polite" title="点击继续">
      <p class="line-counter">${String(lineIndex + 1).padStart(2, "0")} / ${String(lines.length).padStart(2, "0")}</p>
      <p class="story-line" key="${lineIndex}">${escapeHtml(current)}</p>
    </section>
    <div class="line-progress"><i style="--progress:${((lineIndex + 1) / lines.length) * 100}%"></i></div>
  </main>`;
}

const sceneArtworkRatios = new Map<string, number>();
let scenePanPosition: { key: string; x: number; y: number } | undefined;

function sceneFrame() {
  const url = story.imageUrl || artworkUrls[story.artwork];
  const frame = layoutSceneArtwork(window.innerWidth, window.innerHeight, sceneArtworkRatios.get(url) || 16 / 9, story.roles, story.roles.find(role => role.id === activeRoleId));
  if (scenePanPosition?.key === `${url}:${activeRoleId}`) {
    frame.x = Math.min(0, window.innerWidth - frame.width) * scenePanPosition.x;
    frame.y = Math.min(0, window.innerHeight - frame.height) * scenePanPosition.y;
  }
  return frame;
}

function moveSceneArtwork(root: HTMLElement, frame: SceneFrame): void {
  const width = root.clientWidth, height = root.clientHeight;
  const url = story.imageUrl || artworkUrls[story.artwork];
  scenePanPosition = {
    key: `${url}:${activeRoleId}`,
    x: frame.width > width ? frame.x / (width - frame.width) : .5,
    y: frame.height > height ? frame.y / (height - frame.height) : .5,
  };
  root.style.setProperty("--art-x", `${frame.x}px`);
  root.style.setProperty("--art-y", `${frame.y}px`);
  const pointFor = (role: StoryPackage["roles"][number]) => sceneFramePoint(frame, width, height, role.x, role.y);
  root.querySelectorAll<HTMLElement>(".character-hit").forEach(button => {
    const role = story.roles.find(role => role.id === button.dataset.role);
    if (!role) return;
    const point = sceneMarker(pointFor(role), width, height);
    const arrow = ({ left: "←", right: "→", top: "↑", bottom: "↓" } as Record<string, string>)[point.edge] || "";
    button.className = `character-hit ${role.id === activeRoleId ? "is-active" : ""} ${point.edge ? `character-edge edge-${point.edge}` : ""}`;
    button.style.setProperty("--x", `${point.x}%`);
    button.style.setProperty("--y", `${point.y}%`);
    const dot = button.querySelector("i"), label = button.querySelector("span");
    if (dot) dot.textContent = arrow;
    if (label) label.textContent = point.edge
      ? `${point.edge === "left" ? `${arrow} ` : ""}${role.name}${point.edge !== "left" ? ` ${arrow}` : ""}`
      : button.getAttribute("aria-label");
  });
  const active = story.roles.find(role => role.id === activeRoleId);
  if (!active) return;
  const start = pointFor(active);
  root.style.setProperty("--focus-x", `${start.x}%`);
  root.style.setProperty("--focus-y", `${start.y}%`);
  const targets = active.relations.flatMap(relation => {
    const target = story.roles.find(role => role.id === relation.targetId);
    return target ? [pointFor(target)] : [];
  });
  const labels = root.querySelectorAll<HTMLElement>(".relation-label-layer span");
  root.querySelectorAll(".relation-layer g").forEach((group, index) => {
    const end = targets[index];
    if (!end) return;
    const line = group.querySelector("line"), circle = group.querySelector("circle");
    for (const [key, value] of Object.entries({ x1: start.x, y1: start.y, x2: end.x, y2: end.y })) line?.setAttribute(key, String(value));
    circle?.setAttribute("cx", String(end.x)); circle?.setAttribute("cy", String(end.y));
    labels[index]?.style.setProperty("--x", `${(start.x + end.x) / 2}%`);
    labels[index]?.style.setProperty("--y", `${(start.y + end.y) / 2 - 1.5}%`);
  });
}

function syncSceneArtworkSize(): void {
  const image = document.querySelector<HTMLImageElement>(".scene-image");
  if (!image) return;
  const update = () => {
    const url = image.getAttribute("src") || "";
    if (!image.naturalWidth || !image.naturalHeight || !image.isConnected) return;
    const ratio = image.naturalWidth / image.naturalHeight;
    if (sceneArtworkRatios.get(url) === ratio) return;
    sceneArtworkRatios.set(url, ratio);
    if (phase === "scene") renderBackground();
  };
  image.addEventListener("load", update, { once: true });
  if (image.complete) queueMicrotask(update);
}

function scenePoint(x: number, y: number): { x: number; y: number } {
  return sceneFramePoint(sceneFrame(), window.innerWidth, window.innerHeight, x, y);
}

function perspectivePanelSide(activeRole: StoryPackage["roles"][number]): "left" | "right" {
  return scenePoint(activeRole.x, activeRole.y).x >= 50 ? "left" : "right";
}

function renderScene(): string {
  const activeRole = story.roles.find((role) => role.id === activeRoleId);
  const panelSide = activeRole ? perspectivePanelSide(activeRole) : "left";
  const visibleRelations = activeRole?.relations.flatMap((relation) => {
    const target = story.roles.find((role) => role.id === relation.targetId);
    if (!target) return [];
    const start = scenePoint(activeRole.x, activeRole.y);
    const end = scenePoint(target.x, target.y);
    return [{ label: relation.label, start, end, midX: (start.x + end.x) / 2, midY: (start.y + end.y) / 2 - 1.5 }];
  }) ?? [];
  const relationMarkup = visibleRelations.map(({ start, end }) => `<g><line x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}"></line><circle cx="${end.x}" cy="${end.y}" r=".55"></circle></g>`).join("");
  const relationLabelMarkup = visibleRelations.map(({ label, midX, midY }) => `<span style="--x:${midX}%;--y:${midY}%">${escapeHtml(label)}</span>`).join("");
  const sourceActionMarkup = activeRole?.sourceAction ? `<section class="source-action-block"><p>原典中的这一笔</p><blockquote>${escapeHtml(activeRole.sourceAction)}</blockquote><small>${escapeHtml(activeRole.sourceActionPlain)}</small></section>` : "";
  const showSourceBeforeReveal = story.experienceMode !== "revelation";
  const perspectivePanel = activeRole && !pictureOnly ? `<aside class="perspective-panel panel-${panelSide} ${momentRevealed || choiceResult ? "is-settled" : ""}" data-role-panel="${escapeHtml(activeRole.id)}">
      <button id="close-role-panel" class="panel-dismiss" type="button" aria-label="关闭人物心理卡片"><i aria-hidden="true">×</i></button>
      <header><p>你现在是</p><h2>${escapeHtml(activeRole.name)}</h2><small>${escapeHtml(activeRole.identity)}</small></header>
      <section class="known-block"><p>你知道</p><ul>${activeRole.known.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section>
      ${activeRole.hears ? `<section class="heard-block"><p>你听懂了</p><blockquote>${escapeHtml(activeRole.hears)}</blockquote></section>` : ""}
      <section class="intent-block"><p>你此刻想要</p><strong>${escapeHtml(activeRole.intent)}</strong></section>
      ${showSourceBeforeReveal ? sourceActionMarkup : ""}
      <section class="moment-block ${momentRevealed ? "is-revealed" : ""}">
        <p>同一个动作</p><b>${escapeHtml(readableMomentPrompt(activeRole.momentPrompt))}</b>
        ${momentRevealed
          ? `<blockquote>${escapeHtml(activeRole.momentReveal)}</blockquote><button id="role-choice" type="button">${escapeHtml(activeRole.choiceLabel)} <i>→</i></button>`
          : `<button id="reveal-moment" type="button">注意到了 <i>＋</i></button>`}
        ${choiceResult ? `<div class="choice-result">${escapeHtml(choiceResult)}</div>` : ""}
      </section>
      ${!showSourceBeforeReveal && choiceResult ? sourceActionMarkup : ""}
    </aside>` : `<section class="scene-caption">
      <p>${escapeHtml(story.sceneTitle)}</p>
      <blockquote>${escapeHtml(story.sceneMoment)}</blockquote>
      <small>拖动画面，点击人物或关键物件，进入他的处境。</small>
    </section>`;

  const imageUrl = story.imageUrl || artworkUrls[story.artwork];
  const endLabel = /鸿门|宴|席/.test(story.title) ? "结束这一席" : "结束这一幕";
  const focus = activeRole ? scenePoint(activeRole.x, activeRole.y) : { x: 50, y: 50 };
  const frame = sceneFrame();
  return `<main class="scene-screen screen motion-${story.motionPreset} ${activeRole ? `has-role panel-${panelSide}` : ""} ${pictureOnly ? "picture-only" : ""}" style="--focus-x:${focus.x}%;--focus-y:${focus.y}%;--art-x:${frame.x}px;--art-y:${frame.y}px;--art-width:${frame.width}px;--art-height:${frame.height}px">
    <div class="scene-image-wrap">
      <img class="scene-image" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(story.title)}的关键现场">
      ${renderAmbientMotion()}
      <div class="scene-grain" aria-hidden="true"></div>
    </div>
    ${activeRole && !pictureOnly ? `<div class="role-vignette" aria-hidden="true"></div>` : ""}
    ${!pictureOnly ? `<svg class="relation-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${relationMarkup}</svg>
    <div class="relation-label-layer" aria-hidden="true">${relationLabelMarkup}</div>
    <div class="character-layer" aria-label="画中人物">
      ${story.roles.map((role) => {
        const label = role.id === activeRoleId ? `你是${role.name}` : role.anchorType === "artifact" ? `从${role.anchorLabel}进入${role.name}` : `成为${role.name}`;
        const point = sceneMarker(scenePoint(role.x, role.y), window.innerWidth, window.innerHeight);
        const arrow = ({ left: "←", right: "→", top: "↑", bottom: "↓" } as Record<string, string>)[point.edge] || "";
        const markerLabel = point.edge ? `${point.edge === "left" ? `${arrow} ` : ""}${role.name}${point.edge !== "left" ? ` ${arrow}` : ""}` : label;
        return `<button class="character-hit ${role.id === activeRoleId ? "is-active" : ""} ${point.edge ? `character-edge edge-${point.edge}` : ""}" style="--x:${point.x}%;--y:${point.y}%" type="button" data-role="${escapeHtml(role.id)}" aria-label="${escapeHtml(label)}"><i>${arrow}</i><span>${escapeHtml(markerLabel)}</span></button>`;
      }).join("")}
    </div>` : ""}
    <header class="scene-header">
      <div class="scene-brand"><span>典</span><p><small>${escapeHtml(story.era)}</small><b>${escapeHtml(story.title)}</b></p></div>
      <button id="return-to-hub" class="scene-quiet" type="button">离开本境</button>
    </header>
    ${perspectivePanel}
    ${story.roles.length > 1 ? `<nav class="role-switcher" aria-label="切换人物视角"><p>切换人物</p><div>${story.roles.map((role) => `<button class="${role.id === activeRoleId ? "is-active" : ""}" type="button" data-role="${escapeHtml(role.id)}" aria-pressed="${role.id === activeRoleId}">${escapeHtml(role.name)}</button>`).join("")}</div></nav>` : ""}
    ${activeRole && pictureOnly ? `<button id="toggle-picture-only" class="picture-only-return panel-${panelSide}" type="button">展开${escapeHtml(activeRole.name)}视角 <span>＋</span></button>` : ""}
    <button id="end-scene" class="end-scene" type="button">${endLabel} <span>→</span></button>
    ${!activeRole && !sceneEntryShown ? `<div class="scene-entry-beat"><span>关键一刻</span><p>${escapeHtml(story.sceneMoment)}</p></div>` : ""}
  </main>`;
}

function evidenceTime(value?: string): string {
  if (!value) return "等待返回";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("zh-CN", { hour12: false });
}

function evidenceBytes(value: number): string {
  if (!value) return "—";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function renderEvidenceUnseal(revealed: boolean): string {
  const opening = !revealed && evidenceUnsealRun === evidenceRunKey() && evidenceUnsealStartedAt > 0;
  return `<section class="evidence-unseal ${revealed ? "is-open" : opening ? "is-opening" : "is-sealed"}" aria-labelledby="unseal-title" style="--unseal-offset:-${opening ? Date.now() - evidenceUnsealStartedAt : 0}ms">
    ${revealed ? `<div class="unseal-open-mark" aria-hidden="true">启</div><div><p>三境创作卷 · 已开卷</p><h2 id="unseal-title">一篇原典，如何成为三个世界。</h2><span>已生成的内容留在卷中，新素材会继续补入。</span></div>` : `
      <div class="unseal-leaves" aria-hidden="true"><i></i><i></i></div>
      <div class="unseal-content"><p class="unseal-eyebrow">三境创作卷 <span>·</span> 剧透提醒</p>
        <div class="unseal-seal" aria-hidden="true"><span>封</span></div>
        <h2 id="unseal-title"><span>此卷一开，</span><span>三境尽现。</span></h2>
        <p class="unseal-warning">卷内有角色心事、剧情结局、皮影分幕与游戏解法。<br>想保留惊喜，可以先去体验；想看创作过程，就从这里开卷。</p>
        <div class="unseal-realms" aria-hidden="true"><span>见 · 活画</span><span>演 · 皮影</span><span>行 · 典籍</span></div>
        <button id="reveal-evidence-spoilers" type="button" aria-controls="evidence-full-workflow" ${opening ? 'disabled aria-busy="true"' : ""}><span>${opening ? "正在开卷…" : "知晓剧透，开卷"}</span><i aria-hidden="true">↓</i></button>
      </div>`}
  </section>`;
}

async function unsealEvidenceMaterials(): Promise<void> {
  const runId = evidenceRunKey();
  if (evidenceUnsealRun === runId && (evidenceSpoilersRevealed || evidenceUnsealStartedAt)) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  evidenceUnsealRun = runId;
  evidenceUnsealStartedAt = Date.now();
  evidenceSpoilersRevealed = false;
  render();
  if (!reduced) await new Promise(resolve => window.setTimeout(resolve, 1050));
  if (evidenceRunKey() !== runId) return;
  evidenceSpoilersRevealed = true;
  evidenceUnsealStartedAt = 0;
  if (phase !== "organizing" && phase !== "evidence") return;
  render();
  const content = document.querySelector<HTMLElement>("#evidence-full-workflow");
  content?.focus({ preventScroll: true });
  content?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
}

function renderEvidenceDossier(embedded = false, materialsOnly = false): string {
  if (evidenceLoadError && !embedded) return `<main class="evidence-screen screen"><header class="evidence-header"><h1>数据卷宗</h1><button id="close-evidence" type="button">返回首页</button></header><article class="evidence-document"><h2>卷宗暂时无法打开</h2><p>${escapeHtml(evidenceLoadError)}</p><a href="${escapeHtml(window.location.href)}">重新读取此卷</a></article></main>`;
  const generationConfirmed = sourceConfirmationStatus === "confirmed" || storyCompileStatus === "error";
  const generationComplete = [singleFlowStatus, shadowFlowStatus, bookFlowStatus].every(status => status === "ready");
  const libraryReference = verifiedLibraryReference();
  const referenceRecords = libraryReference?.records || [];
  const queryAudits = (libraryReference || shlReference)?.queries || [];
  const liveReceipts = liveAssetManifest?.receipts || [];
  const shadowArrivals = (shadowAssetProgress?.arrivals || []).filter((arrival) => arrival.kind !== "motion" || Boolean(arrival.previewUrl));
  const shadowScenes = shadowPlay?.scenes || (shadowAssetProgress?.storyPreview?.scenes || []).map(scene => ({ ...scene, source: "", roles: [] }));
  const shadowRoles = shadowPlay?.roles || [];
  const sourceRecordCount = libraryReference?.resultCount || referenceRecords.length;
  const generatedCount = generationConfirmed ? liveReceipts.length + shadowArrivals.length + bookArtifacts.length + (bookRuleCount ? 1 : 0) : 0;
  const workCount = referenceRecords.filter((record) => record.kind === "work" || record.kind === "work-detail").length;
  const versionCount = referenceRecords.filter((record) => record.kind === "instance").length;
  const annotationCount = referenceRecords.filter((record) => record.kind === "annotation").length;
  const actionCount = shadowScenes.reduce((count, scene) => count + scene.roles.length, 0);
  const runId = evidenceRunKey();
  const revealed = evidenceSpoilersRevealed && evidenceUnsealRun === runId;
  const confidence = sourceResolution?.confidence === "high" ? "高置信识别" : sourceResolution?.confidence === "medium" ? "建议核对" : "由原典结构确认";
  const originalTitle = sourceResolution?.title || story.title;
  const originalWork = sourceResolution?.work || story.source;
  const canonicalText = sourceResolution?.canonicalText || story.sourceResolution?.canonicalText || story.sourceExcerpt || "";
  const originalExpanded = evidenceOriginalExpandedRun === runId;
  const canonicalSource = `<article class="evidence-source-text${originalExpanded ? " is-expanded" : ""}" data-evidence-original><header><h2>原文</h2><span>${(sourceResolution || story.sourceResolution)?.inputKind === "original" ? "用户提供" : (sourceResolution || story.sourceResolution)?.sourceUrl ? "联网检索回填" : "AI 识别回填"} · ${sourceConfirmationStatus === "confirmed" ? "已确认" : "待确认"}</span></header>${canonicalText ? `<blockquote id="evidence-original-text" tabindex="0" aria-label="原文，可滚动阅读">${escapeHtml(canonicalText)}</blockquote>${renderSourceTextCitation(sourceResolution || story.sourceResolution)}<button type="button" id="expand-evidence-original" aria-controls="evidence-original-text" aria-expanded="${originalExpanded}">${originalExpanded ? "收起全文 ↑" : "展开全文 ↓"}</button>` : `<p class="evidence-empty">原文尚未返回。</p>`}</article>`;
  const primaryRecord = selectPrimaryLibraryRecord(referenceRecords, originalWork);
  const libraryCitation = `<aside class="evidence-source-citation" aria-label="主要馆藏出处"><h2>馆藏出处</h2>${primaryRecord ? `<p class="evidence-citation-provider">上海图书馆 · ${sourceRecordKind(primaryRecord.kind === "work-detail" ? "work" : primaryRecord.kind)}目录</p><h3>${escapeHtml(primaryRecord.title)}</h3><p>${escapeHtml(primaryRecord.dataset)}</p>${primaryRecord.kind === "instance" && primaryRecord.description ? `<p>${escapeHtml(primaryRecord.description)}</p>` : ""}${primaryRecord.url ? `<a href="${escapeHtml(primaryRecord.url)}" target="_blank" rel="noreferrer">查看馆藏原始记录 ↗</a>` : ""}<small>${libraryReference?.retrievalMode === "verified_official_snapshot" || primaryRecord.freshness === "workspace-cache" ? "已保存的馆藏回执" : "本次查询返回"} · 共 ${sourceRecordCount} 条目录记录</small><p class="evidence-citation-note">目录用于核对出处，原文来源见文中标注。</p>` : `<p class="evidence-citation-provider">上海图书馆</p><p>${referenceRecords.length ? "检索到相关目录，尚未匹配本篇出处" : libraryStatusText()}</p><small>相关记录保留在下方核验详情中。</small>`}</aside>`;
  const evidenceUrl = new URL(window.location.href);
  evidenceUrl.searchParams.set("view", "evidence");
  evidenceUrl.searchParams.set("run", evidenceShareId || runId);

  const recordCards = referenceRecords.length ? referenceRecords.map((record) => `<article class="evidence-record-card">
      <header><small>${sourceRecordKind(record.kind)}</small><span>SHL · DATA URI</span></header><h4>${escapeHtml(record.title)}</h4>
      <p>${escapeHtml(record.dataset)} · ${escapeHtml(record.matchedBy || "作品关系匹配")}</p>
      ${record.url ? `<a href="${escapeHtml(record.url)}" target="_blank" rel="noreferrer"><span>查看上海图书馆原始记录</span><i>↗</i></a>` : ""}
      <details><summary>查看原始字段</summary><dl><div><dt>记录类型</dt><dd>${escapeHtml(record.kind)}</dd></div><div><dt>记录标识</dt><dd>${escapeHtml(record.id)}</dd></div><div><dt>数据新鲜度</dt><dd>${escapeHtml(record.freshness)}</dd></div></dl></details>
    </article>`).join("") : `<p class="evidence-empty">${libraryStatusText()}。完整原文已在上方展示。</p>`;

  const mappingCards = story.roles.map((role, index) => `<article><header><small>映射 ${String(index + 1).padStart(2, "0")}</small><b>${escapeHtml(role.name)}</b></header><blockquote><i>原文</i>${escapeHtml(role.sourceAction || role.sourceActionPlain)}</blockquote><p>${escapeHtml(readableMomentPrompt(role.momentPrompt))}</p><footer>${escapeHtml(role.choiceLabel)} <i>→</i></footer></article>`).join("");

  const liveDetail = `<section class="evidence-raw-section realm-live"><header><span>见</span><div><small>HARNESS · LIVE PAINTING</small><h2>活画境完整生成卷</h2></div></header>
      <article class="evidence-canonical-source"><small>HARNESS INPUT · 已确认原典</small><h3>《${escapeHtml(originalTitle)}》</h3><blockquote>${escapeHtml(sourceResolution?.canonicalText || story.sourceExcerpt || story.source)}</blockquote></article>
      <div class="evidence-story-brief"><article><small>戏剧引擎</small><b>${escapeHtml(story.dramaticEngine)}</b></article><article><small>情感核心</small><b>${escapeHtml(story.emotionalCore)}</b></article><article><small>叙事命题</small><b>${escapeHtml(story.premise)}</b></article><article><small>观察入口</small><b>${story.observations.map((item) => escapeHtml(item)).join(" · ")}</b></article></div>
      <div class="evidence-narrative-pair"><article><h3>前情 · ${story.prologue.length} 段</h3><ol>${story.prologue.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ol></article><article><h3>尾声 · ${story.epilogue.length} 段</h3><ol>${story.epilogue.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ol></article></div>
      <article class="evidence-scene-sheet"><small>唯一关键现场</small><h3>${escapeHtml(story.sceneTitle)}</h3><blockquote>${escapeHtml(story.sceneMoment)}</blockquote><p>${escapeHtml(story.sceneRationale)}</p>${story.imageUrl ? `<img loading="lazy" decoding="async" src="${escapeHtml(story.imageUrl)}" alt="本轮活画境主画面">` : ""}<details><summary>查看本轮画面提示词</summary><p>${escapeHtml(story.imagePrompt)}</p></details></article>
      <div class="evidence-role-ledger">${story.roles.map((role) => `<article><header><h3>${escapeHtml(role.name)}</h3><small>${escapeHtml(role.identity)}</small></header><dl><div><dt>他知道</dt><dd>${role.known.map((item) => escapeHtml(item)).join("<br>")}</dd></div><div><dt>他听懂</dt><dd>${escapeHtml(role.hears)}</dd></div><div><dt>他此刻想要</dt><dd>${escapeHtml(role.intent)}</dd></div><div><dt>动作刺中他的地方</dt><dd>${escapeHtml(role.momentReveal)}</dd></div><div><dt>原文依据</dt><dd>${escapeHtml(role.sourceAction)}</dd></div></dl></article>`).join("")}</div>
      <div class="evidence-receipts">${liveReceipts.map((receipt) => `<article>${receipt.previewUrl ? `<img loading="lazy" decoding="async" src="${escapeHtml(proofAssetUrl(receipt.previewUrl))}" alt="${escapeHtml(receipt.label)}">` : `<i>见</i>`}<div><small>${escapeHtml(receipt.fileName)}</small><b>${escapeHtml(receipt.label)}</b><p>${escapeHtml(receipt.summary)}</p><em>${evidenceTime(receipt.arrivedAt)} · ${evidenceBytes(receipt.bytes)} · SHA ${escapeHtml(receipt.sha256.slice(0, 10))}</em></div></article>`).join("") || `<p class="evidence-empty">活画素材回执尚未抵达。</p>`}</div>
    </section>`;

  const shadowDetail = `<section class="evidence-raw-section realm-shadow"><header><span>演</span><div><small>HARNESS · SHADOW PLAY</small><h2>皮影境导演与动作卷</h2></div></header>
      <div class="evidence-pipeline"><span>原文输入</span><i>→</i><span>导演编排</span><i>→</i><span>人物与道具</span><i>→</i><span>动作谱</span><i>→</i><span>组装演出</span></div>
      <div class="evidence-shadow-cast">${shadowRoles.map((role) => `<article><img loading="lazy" decoding="async" src="${escapeHtml(proofAssetUrl(role.skinUrl))}" alt="${escapeHtml(role.name)}皮影"><h3>${escapeHtml(role.name)}</h3><p>${escapeHtml(role.identity)}</p></article>`).join("") || `<p class="evidence-empty">人物皮影仍在生成。</p>`}</div>
      <ol class="evidence-scene-list">${shadowScenes.map((scene, index) => `<li><span>${String(index + 1).padStart(2, "0")}</span><article><h3>${escapeHtml(scene.title)}</h3>${readableShadowSource(scene.source) ? `<blockquote>${escapeHtml(readableShadowSource(scene.source))}</blockquote>` : ""}<p>${escapeHtml(scene.plain)}</p><footer>${scene.roles.map((role) => `<b>${escapeHtml(role.id)} · ${escapeHtml(role.action)}</b>`).join("")}</footer></article></li>`).join("") || `<li class="evidence-empty">导演剧本仍在编排。</li>`}</ol>
      <div class="evidence-receipts">${shadowArrivals.map((arrival) => `<article>${arrival.previewUrl ? `<img loading="lazy" decoding="async" src="${escapeHtml(proofAssetUrl(arrival.previewUrl))}" alt="${escapeHtml(arrival.label)}">` : `<i>演</i>`}<div><small>${({ role: "影人", background: "布景", prop: "道具", motion: "动作图" })[arrival.kind]}</small><b>${escapeHtml(arrival.label)}</b><p>${({ "generated-now": "本次创作", "generated-cache": "已保存素材", "local-fallback": "基础素材" })[arrival.origin]}</p><em>${evidenceTime(arrival.arrivedAt)}</em></div></article>`).join("") || `<p class="evidence-empty">皮影素材仍在制作。</p>`}</div>
    </section>`;

  const bookDetail = `<section class="evidence-raw-section realm-book"><header><span>行</span><div><small>HARNESS · RUNNABLE BOOK</small><h2>运行典籍规则与素材卷</h2></div></header>
      <div class="evidence-pipeline"><span>辨认对象</span><i>→</i><span>抽取步骤</span><i>→</i><span>编译规则</span><i>→</i><span>生成素材</span><i>→</i><span>组装世界</span></div>
      <div class="evidence-rule-list">${bookSourceQuotes.map((quote, index) => `<article><small>规则步骤 ${String(index + 1).padStart(2, "0")}</small><blockquote>${escapeHtml(quote)}</blockquote><p>这句原文成为第 ${index + 1} 个可执行步骤。</p></article>`).join("") || `<p class="evidence-empty">规则原文映射仍在编译。</p>`}</div>
      <div class="evidence-artifact-grid">${bookArtifacts.map((artifact) => `<article><img loading="lazy" decoding="async" src="${escapeHtml(bookArtifactUrl(artifact.previewUrl))}" alt="${escapeHtml(artifact.label)}"><div><small>${escapeHtml(artifact.fileName)}</small><h3>${escapeHtml(artifact.label)}</h3><p>${escapeHtml(artifact.kind)} · ${bookCacheHit ? "读取生成存档" : artifact.generated ? "本轮生成" : "生成存档"}</p><em>${evidenceTime(artifact.createdAt)}</em></div></article>`).join("") || `<p class="evidence-empty">像素素材仍在装配。</p>`}</div>
    </section>`;

  const fullWorkflow = `<section class="evidence-full-workflow" id="evidence-full-workflow" tabindex="-1" aria-label="三境全部生成素材与记录" ${generationConfirmed && revealed ? "" : "hidden"}>${generationConfirmed && revealed ? `${liveDetail}${shadowDetail}${bookDetail}` : ""}</section>`;
  if (materialsOnly) return `<section class="evidence-screen evidence-embedded hub-creation-scroll" id="hub-evidence" aria-label="三境创作卷">${renderEvidenceUnseal(revealed)}${fullWorkflow}</section>`;

  return `<${embedded ? "section" : "main"} class="evidence-screen ${embedded ? "evidence-embedded" : "screen"}"${embedded ? ' id="hub-evidence" aria-label="数字卷宗"' : ""}>
    ${embedded ? "" : renderPagePoster("evidence")}
    <header class="evidence-header"><div class="brand"><span>典</span><div><b>数字卷宗</b><small>DIANJING · EVIDENCE DOSSIER</small></div></div>${embedded ? "" : `<button id="close-evidence" type="button">${evidenceReturnPhase === "organizing" ? "返回三境" : "返回体验"}</button>`}</header>
    <article class="evidence-document evidence-document-compact">
      <section class="evidence-source-overview" aria-label="原典与出处">
        <header class="evidence-source-heading"><div><p>原典与出处</p><h1>${escapeHtml(originalTitle)}</h1><span>${escapeHtml(originalWork)}</span></div><button type="button" data-copy-evidence-url="${escapeHtml(evidenceUrl.toString())}">复制本卷网址 ↗</button></header>
        <div class="evidence-source-columns">${canonicalSource}${libraryCitation}</div>
      </section>
      <details class="evidence-audit-drawer"><summary><span>查看完整核验与生成记录</span><small>检索过程 · 全部馆藏 · 原文映射</small></summary>
        <p class="evidence-audit-meta">编号 <code>#${escapeHtml(runId)}</code> · ${generationComplete ? "三境已完成" : generationConfirmed ? "三境生成中" : "等待确认原典"}${generationConfirmed ? ` · ${generatedCount} 项生成记录` : ""}</p>
      <section class="evidence-chain" aria-label="从原典到三境的证据链">
        <details><summary><i>01</i><span><small>用户线索</small><b>“${escapeHtml(currentQuery)}”</b></span><em>原始输入</em></summary><div><p>这是本轮工作流收到的真实输入。它首先被送往原典辨认，而不是直接交给生成模型自由改写。</p></div></details>
        <details><summary><i>02</i><span><small>作品身份对齐</small><b>《${escapeHtml(originalTitle)}》 · ${confidence}</b></span><em>${sourceConfirmationStatus === "confirmed" ? "原典已确认" : "识别结果待确认"}</em></summary><div><dl><div><dt>识别篇名</dt><dd>《${escapeHtml(originalTitle)}》</dd></div><div><dt>作品出处</dt><dd>${escapeHtml(originalWork)}</dd></div><div><dt>识别依据</dt><dd>${escapeHtml(sourceResolution?.recognition || story.premise)}</dd></div><div><dt>查询数据集</dt><dd>${escapeHtml((libraryReference || shlReference)?.dataset || "上海图书馆古籍知识库")}</dd></div><div><dt>查询时间</dt><dd>${(libraryReference || shlReference)?.checkedAt ? evidenceTime((libraryReference || shlReference)?.checkedAt) : libraryStatusText()}</dd></div></dl>${queryAudits.length ? `<ol class="evidence-query-audit">${queryAudits.map((audit) => `<li><code>${escapeHtml(audit.endpoint)}</code><span>${escapeHtml(audit.query)}</span><b>${audit.status === "returned" ? `返回 ${audit.resultCount} 条` : audit.status}</b></li>`).join("")}</ol>` : ""}</div></details>
        <details><summary><i>03</i><span><small>全部馆藏记录</small><b>${libraryReference ? `作品 ${workCount} · 版本 ${versionCount} · 注疏 ${annotationCount}` : libraryStatusText()}</b></span><em>${libraryReference ? `${sourceRecordCount} 条可追溯记录` : "原文已保留"}</em></summary><div class="evidence-record-grid">${recordCards}</div></details>
        <details><summary><i>04</i><span><small>将原文编译为结构</small><b>${generationConfirmed ? `人物 ${story.roles.length} · 事件 ${shadowScenes.length || story.observations.length} · 动作 ${actionCount || story.roles.length} · 规则 ${bookRuleCount}` : "等待确认原典后启动"}</b></span><em>${generationConfirmed ? "原文边界已映射" : "等待启动"}</em></summary><div class="evidence-mapping-grid">${generationConfirmed ? mappingCards : `<p class="evidence-empty">生成尚未启动；这里不会借用其他案例的结构冒充本轮结果。</p>`}</div></details>
        <details><summary><i>05</i><span><small>三种文化现场</small><b>见其境 · 演其事 · 行其理</b></span><em>${generationConfirmed ? "三路并行生成" : "等待启动"}</em></summary><div class="evidence-realms"><article><i>见</i><small>LIVE PAINTING</small><h3>活画境</h3><p>${generationConfirmed ? `${liveReceipts.length} 项回执 · ${story.roles.length} 个人物热点` : "等待启动"}</p></article><article><i>演</i><small>SHADOW PLAY</small><h3>皮影境</h3><p>${generationConfirmed ? `${shadowScenes.length} 场导演剧本 · ${shadowArrivals.length} 项素材` : "等待启动"}</p></article><article><i>行</i><small>RUNNABLE BOOK</small><h3>运行典籍</h3><p>${generationConfirmed ? `${bookRuleCount} 条规则 · ${bookArtifacts.length}/${bookArtifactTotal || bookArtifacts.length || "·"} 项素材` : "等待启动"}</p></article></div></details>
      </section>
      </details>
      ${generationConfirmed ? renderEvidenceUnseal(revealed) : `<section class="evidence-spoiler-gate"><div class="evidence-gate-ribbon"><span>卷宗止步</span><i></i><b>VERIFICATION ONLY</b></div><div class="evidence-gate-mark" aria-hidden="true">候</div><span>完整原文已展示，等待确认后生成</span><h2>先确认是哪一页，世界才从这里生长。</h2><p>当前没有三境生成物，因此本页不会展示任何预置案例或伪造进度。</p></section>`}
      ${fullWorkflow}
    </article>
  </${embedded ? "section" : "main"}>`;
}

function renderComplete(): string {
  const libraryVerified = Boolean(verifiedLibraryReference());
  const sourceNote = libraryVerified
    ? story.generatedBy === "curated"
      ? "关键事件、动作与先后顺序据原典整理；上图古籍作品、责任者、版本与源流数据用于补充出处锚定和结局复盘；光线、节奏与内心判断属于情境重构。"
      : "本次体验以模型识别的原典为叙事骨架；上图数据用于核对作品身份、责任者、版本与源流边界，并进入结局复盘。"
    : "本次体验以已确认的完整原典为叙事骨架；馆藏接口本次暂未返回，因此没有把待补核状态冒充为上图数据核验。";
  return `<main class="complete-screen screen">
    ${renderPagePoster("complete")}
    <button class="complete-return" type="button" data-return-to-story>继续旅程 →</button>
    <section>
      <p class="overline">故事到此结束</p>
      <h1>${escapeHtml(story.title)}</h1>
      <div class="end-seal">终</div>
      <p class="aftermath">${escapeHtml(story.aftermath)}</p>
      <div class="source-return">
        <p>本次叙事依据</p>
        <strong>${escapeHtml(story.source)}</strong>
        ${story.sourceExcerpt ? `<blockquote>${escapeHtml(story.sourceExcerpt)}</blockquote>` : ""}
        <small>${escapeHtml(sourceNote)}</small>
        ${renderShlReference()}
      </div>
      ${renderShlRecap()}
      <button class="complete-evidence-open" type="button" data-open-evidence><small>从馆藏核验到三境生成</small><b>查看这些体验如何从原文生成</b><i>↗</i></button>
      <section class="completion-exits">
        <button class="return-realms-button" type="button" data-return-to-story><small>第一境 · 见，已经完成</small><b>继续下一境</b><span>→</span></button>
      </section>
    </section>
  </main>`;
}

let pendingBackgroundRender = false;
function renderBackground(): void {
  const readingSurface = app.querySelector<HTMLElement>(".realm-portals-integrated, .evidence-screen, .complete-screen");
  if (readingSurface && (readingSurface.scrollTop > 24 || window.scrollY > 24)) {
    pendingBackgroundRender = true;
    return;
  }
  render();
}

function render(): void {
  pendingBackgroundRender = false;
  window.clearTimeout(lineTimer);
  // The verification page can keep receiving real generation receipts from the
  // other two realms. Re-rendering those receipts must not throw the reader back
  // to the top of a long source review.
  const completeScrollTop = phase === "complete"
    ? document.querySelector<HTMLElement>(".complete-screen")?.scrollTop
    : undefined;
  const evidenceScrollTop = phase === "evidence"
    ? document.querySelector<HTMLElement>(".evidence-screen")?.scrollTop
    : undefined;
  const previousRolePanel = app.querySelector<HTMLElement>(".perspective-panel");
  const roleScrollTop = previousRolePanel?.dataset.rolePanel === activeRoleId
    ? previousRolePanel.scrollTop
    : undefined;
  // Entry is a stable composition. A transition interrupted by navigation/HMR must
  // never leave its scale/filter state behind and squeeze the landing page.
  if (phase === "entry") resetExperienceTransitionState();
  const markup = phase === "entry" ? renderEntry()
    : phase === "organizing" ? renderOrganizing()
      : phase === "prologue" ? renderIntertitle("prologue")
        : phase === "scene-loading" ? renderSceneLoading()
          : phase === "scene" ? renderScene()
            : phase === "epilogue" ? renderIntertitle("epilogue")
              : phase === "complete" ? renderComplete()
                : renderEvidenceDossier();
  const previousHub = app.querySelector<HTMLElement>(".realm-portals-integrated");
  const isRealmHub = phase === "organizing" && sourceConfirmationStatus === "confirmed" && visitedModes.size < 3;
  if (isRealmHub && previousHub && markup === lastRealmMarkup) return;
  lastRealmMarkup = isRealmHub ? markup : "";
  const hubScrollTop = previousHub?.scrollTop;
  const dossierDetails = new Map<string, boolean[]>();
  previousHub?.querySelectorAll<HTMLDetailsElement>("#hub-evidence details").forEach(detail => {
    const label = detail.querySelector("summary")?.textContent || "";
    dossierDetails.set(label, [...(dossierDetails.get(label) || []), detail.open]);
  });
  const focused = document.activeElement as HTMLElement | null;
  const focusId = focused?.id;
  const originalScroll = app.querySelector<HTMLElement>("#evidence-original-text")?.scrollTop;
  app.innerHTML = markup;
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  const rolePanel = app.querySelector<HTMLElement>(".perspective-panel");
  if (rolePanel && roleScrollTop !== undefined) rolePanel.scrollTop = roleScrollTop;
  const originalText = app.querySelector<HTMLElement>("#evidence-original-text");
  if (originalText && originalScroll !== undefined) originalText.scrollTop = originalScroll;
  if (isRealmHub && hubScrollTop !== undefined) {
    const currentHub = app.querySelector<HTMLElement>(".realm-portals-integrated");
    currentHub?.querySelectorAll<HTMLDetailsElement>("#hub-evidence details").forEach(detail => {
      const open = dossierDetails.get(detail.querySelector("summary")?.textContent || "")?.shift();
      if (open !== undefined) detail.open = open;
    });
    if (currentHub) currentHub.scrollTop = hubScrollTop;
  }
  if (completeScrollTop !== undefined) {
    const completeScreen = document.querySelector<HTMLElement>(".complete-screen");
    if (completeScreen) completeScreen.scrollTop = completeScrollTop;
  }
  if (evidenceScrollTop !== undefined) {
    const evidenceScreen = document.querySelector<HTMLElement>(".evidence-screen");
    if (evidenceScreen) evidenceScreen.scrollTop = evidenceScrollTop;
  }
  const visualPageKey = phase === "organizing"
    ? sourceConfirmationStatus !== "confirmed"
      ? `source-${sourceResolution ? "found" : "searching"}`
      : visitedModes.has("single") && visitedModes.has("shadow") && visitedModes.has("book")
        ? `return-${returnPage}`
        : `journey-${!visitedModes.has("single") ? 0 : !visitedModes.has("shadow") ? 1 : 2}`
    : phase;
  const visualPageChanged = visualPageKey !== lastVisualPageKey;
  const isOuterPage = visualPageKey.startsWith("source-")
    || visualPageKey.startsWith("journey-")
    || visualPageKey.startsWith("return-");
  if (visualPageChanged) {
    lastVisualPageKey = visualPageKey;
    if (isOuterPage) {
      outerPageEnterKey = visualPageKey;
      outerPageEnterUntil = Date.now() + 1_500;
    }
  }
  // Source verification and the journey hub can receive an API receipt moments
  // after they mount. That re-render replaces the root node, so preserve the
  // outer-page entrance briefly instead of letting the copy pop in abruptly.
  // Realm scenes keep their original one-shot transition behavior.
  if (visualPageChanged || (isOuterPage && outerPageEnterKey === visualPageKey && Date.now() < outerPageEnterUntil)) {
    app.firstElementChild?.classList.add("page-enter");
  }
  bindEvents();
  if (phase === "entry") refreshHomeProgress();
  else { window.clearTimeout(recentRefreshTimer); recentRefreshTimer = undefined; }
  if (phase === "scene" && !sceneEntryShown) sceneEntryShown = true;
  if (phase === "prologue" || phase === "epilogue") scheduleNextLine();
}

function appendTransitionSkip(onSkip: () => void): HTMLButtonElement {
  document.querySelectorAll(".transition-skip").forEach((button) => button.remove());
  const button = document.createElement("button");
  button.className = "transition-skip";
  button.type = "button";
  button.textContent = "跳过转场";
  button.addEventListener("click", onSkip, { once: true });
  document.body.append(button);
  return button;
}

function beginWithPageTransition(query: string, options: { golden?: boolean } = {}): void {
  if (document.querySelector(".source-entry-transition")) return;
  const overlay = document.createElement("div");
  overlay.className = "source-entry-transition";
  overlay.setAttribute("aria-hidden", "true");
  overlay.innerHTML = `<i></i><span>从线索，回到原典</span><b>典</b>`;
  document.body.append(overlay);
  app.firstElementChild?.classList.add("page-leave");
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => overlay.classList.add("is-active")));
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    void begin(query, options);
  };
  const timers = [window.setTimeout(start, 1_050), window.setTimeout(() => {
    overlay.classList.add("is-searching");
    const caption = overlay.querySelector("span");
    if (caption) caption.textContent = "正在核对作品、版本与出处";
  }, 1_180), window.setTimeout(() => overlay.classList.add("is-revealing"), 2_100)];
  let skipButton: HTMLButtonElement;
  const finish = () => { overlay.remove(); skipButton.remove(); };
  timers.push(window.setTimeout(finish, 3_200));
  skipButton = appendTransitionSkip(() => {
    timers.forEach((timer) => window.clearTimeout(timer));
    start();
    finish();
  });
}

function openEvidenceDossier(): void {
  if (phase !== "evidence") evidenceReturnPhase = phase;
  evidenceLoadError = "";
  saveRealmHubState();
  const url = new URL(window.location.href);
  url.searchParams.set("view", "evidence");
  url.searchParams.set("run", evidenceReadOnly ? evidenceShareId || evidenceRunKey() : evidenceRunKey());
  window.history.pushState({}, "", `${url.pathname}${url.search}${url.hash}`);
  phase = "evidence";
  render();
}

function closeEvidenceDossier(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete("view");
  url.searchParams.delete("run");
  window.history.pushState({}, "", `${url.pathname}${url.search}${url.hash}`);
  if (evidenceLoadError) { evidenceLoadError = ""; phase = "entry"; }
  else phase = evidenceReturnPhase;
  render();
}

function scheduleNextLine(): void {
  const lines = phase === "prologue" ? story.prologue : story.epilogue;
  const current = lines[Math.min(lineIndex, lines.length - 1)] || "";
  lineTimer = window.setTimeout(() => {
    advanceIntertitle();
  }, Math.min(5_200, Math.max(2_900, current.length * 155)));
}

function advanceIntertitle(): void {
  const lines = phase === "prologue" ? story.prologue : story.epilogue;
  if (lineIndex < lines.length - 1) lineIndex += 1;
  else {
    if (phase === "prologue") {
      enterScene();
      return;
    }
    visitedModes.add("single");
    saveRealmHubState();
    phase = "complete";
    lineIndex = 0;
  }
  render();
}

function enterScene(): void {
  lineIndex = 0;
  activeRoleId = "";
  momentRevealed = false;
  choiceResult = "";
  pictureOnly = false;
  sceneEntryShown = false;
  phase = sceneImageStatus === "ready" ? "scene" : "scene-loading";
  render();
}

async function compileStory(query: string, assetRunId = ""): Promise<StoryPackage> {
  if (/鸿门|项羽.*刘邦|刘邦.*项羽/.test(query)) {
    await new Promise((resolve) => window.setTimeout(resolve, 900));
    return { ...hongmenStory, query, imageUrl: artworkUrls.hongmen };
  }
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 660_000);
  try {
    return await submitAndPollDelivery<StoryPackage>("story", JSON.stringify({ query, assetRunId, taskId: orchestrationTaskId }), controller.signal);
  } finally {
    window.clearTimeout(timeout);
  }
}

async function resolveOriginalSource(query: string, currentRequest: number): Promise<SourceResolution | undefined> {
  sourceResolutionStatus = "loading";
  sourceResolution = undefined;
  if (phase === "organizing") render();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 210_000);
    try {
      const response = await fetch(apiUrl("source/resolve"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: query }),
        signal: controller.signal,
      });
      const payload = await response.json() as { resolution?: SourceResolution; error?: string };
      if (!response.ok || !payload.resolution?.canonicalText) throw new Error(payload.error || `原典识别返回 ${response.status}`);
      if (currentRequest !== requestId) return undefined;
      sourceResolution = normalizedSourceResolution(payload.resolution);
      sourceResolutionStatus = "ready";
      return sourceResolution;
    } catch (error) {
      if (currentRequest !== requestId) return undefined;
      const message = error instanceof Error ? error.message : "原典识别连接暂时中断";
      const retryable = controller.signal.aborted || isRetryableDeliveryFailure(message);
      if (attempt < 2 && retryable) {
        await new Promise((resolve) => window.setTimeout(resolve, recoveryDelay(attempt + 1)));
        continue;
      }
      sourceResolutionStatus = "error";
      failure = message;
      return undefined;
    } finally {
      window.clearTimeout(timeout);
      if (currentRequest === requestId && phase === "organizing") render();
    }
  }
  sourceResolutionStatus = "error";
  return undefined;
}

async function preloadSceneImage(url: string, signal?: AbortSignal): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await loadDecodedImage(url, { signal, timeoutMs: 60_000 });
      return;
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => window.setTimeout(resolve, 500 + attempt * 700));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("主画面暂时无法读取");
}

type BookPlaybackAssets = {
  world?: string;
  worker?: string;
  workerSheet?: string;
  animations?: Record<string, string[]>;
};

// Generated files use content-addressed or run-versioned URLs. Hold the decoded
// images within a fixed memory budget as well as warming the HTTP cache.
// The other realms must not retain every decoded frame while someone reads the live painting.
const playbackImageCache = new Map<string, HTMLImageElement>();
const playbackImageLoads = new Map<string, Promise<void>>();
const playbackImagesWarmed = new Set<string>();
const playbackWarmWaiters: Array<() => void> = [];
let playbackWarmActive = 0;
let playbackDecodedBytes = 0;
const playbackDecodedBudget = 32 * 1024 * 1024;

async function warmPlaybackImageOnce(url: string): Promise<void> {
  if (playbackWarmActive >= 2) await new Promise<void>(resolve => playbackWarmWaiters.push(resolve));
  else playbackWarmActive += 1;
  try {
    const image = await loadDecodedImage(url, { timeoutMs: 10_000, fetchPriority: "low" });
    const bytes = image.naturalWidth * image.naturalHeight * 4;
    if (bytes <= playbackDecodedBudget) {
      while (playbackDecodedBytes + bytes > playbackDecodedBudget && playbackImageCache.size) {
        const [oldUrl, oldImage] = playbackImageCache.entries().next().value!;
        playbackDecodedBytes -= oldImage.naturalWidth * oldImage.naturalHeight * 4;
        playbackImageCache.delete(oldUrl);
      }
      playbackImageCache.set(url, image);
      playbackDecodedBytes += bytes;
    }
    playbackImagesWarmed.add(url);
  } finally {
    const next = playbackWarmWaiters.shift();
    if (next) next();
    else playbackWarmActive -= 1;
  }
}

function warmPlaybackImage(value: string): Promise<void> {
  const url = proofAssetUrl(value);
  if (!url || playbackImagesWarmed.has(url)) return Promise.resolve();
  const running = playbackImageLoads.get(url);
  if (running) return running;
  const task = (async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try { await warmPlaybackImageOnce(url); return; }
      catch (error) {
        lastError = error;
        await new Promise((resolve) => window.setTimeout(resolve, 500 + attempt * 700));
      }
    }
    throw lastError instanceof Error ? lastError : new Error("生成素材暂时无法读取");
  })().finally(() => playbackImageLoads.delete(url));
  playbackImageLoads.set(url, task);
  return task;
}

async function warmPlaybackImages(values: string[], concurrency = 4, onProgress?: (completed: number, total: number) => void): Promise<number> {
  const urls = Array.from(new Set(values.filter((value) => typeof value === "string" && value)));
  let cursor = 0;
  let completed = 0;
  let failures = 0;
  const worker = async () => {
    while (cursor < urls.length) {
      const url = urls[cursor++];
      try { await warmPlaybackImage(url); }
      catch { failures += 1; }
      completed += 1;
      onProgress?.(completed, urls.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  return failures;
}

function bookPlaybackUrls(assets: BookPlaybackAssets): string[] {
  return [
    assets.world,
    assets.workerSheet || assets.worker,
  ].filter((value): value is string => Boolean(value));
}

async function warmBookPlayback(jobId: string, suppliedAssets: BookPlaybackAssets | undefined, currentRequest: number, signal: AbortSignal): Promise<number> {
  let assets = suppliedAssets;
  if (!assets?.world || !assets.animations) {
    const response = await fetch(apiUrl(`book2world/jobs/${encodeURIComponent(jobId)}`), { cache: "no-store", signal });
    const job = await response.json() as { assets?: BookPlaybackAssets; error?: string };
    if (!response.ok || !job.assets) throw new Error(job.error || "像素动画素材清单没有返回");
    assets = job.assets;
  }
  const urls = bookPlaybackUrls(assets);
  return warmPlaybackImages(urls, 4, (completed, total) => {
    if (currentRequest !== requestId || bookFlowStatus === "ready") return;
    bookFlowMessage = `世界已经生成，正在载入入场画面 ${completed}/${total}`;
    bookFlowProgress = Math.min(99, 94 + Math.round(completed / Math.max(1, total) * 5));
    if (phase === "organizing" || phase === "complete" || phase === "evidence") renderBackground();
  });
}

async function warmShadowPlayback(payload: ShadowPackage, currentRequest: number, signal: AbortSignal): Promise<number> {
  // Previews on the current page load themselves. The performance owns its
  // asset loading after entry; do not download every original image here.
  if (!payload.experienceUrl || signal.aborted || currentRequest !== requestId) return 0;
  const response = await fetch(payload.experienceUrl, { cache: "force-cache", signal });
  if (!response.ok) throw new Error("皮影演出页面暂时无法读取");
  return 0;
}


interface CompleteShadowWorkflowProgress {
  schemaVersion: "1.0.0";
  stage: "resolving-source" | "checking-library" | "organizing-story" | "generating-shadow" | "complete";
  message: string;
  sourceTitle?: string;
  shadow?: ShadowAssetProgress;
  updatedAt: string;
}

interface CompleteShadowWorkflowResult {
  schemaVersion: "1.0.0";
  query: string;
  shadow: ShadowPackage;
}

function isRetryableDeliveryFailure(message: string): boolean {
  return /(?:408|409|425|429|500|502|503|504)|超时|连接|网络|暂时|恢复|fetch|socket|ECONNRESET|UND_ERR/i.test(message);
}

function recoveryDelay(attempt: number): number {
  return [3_000, 7_000, 15_000, 30_000, 60_000][Math.min(4, Math.max(0, attempt - 1))];
}

function scheduleSingleRecovery(currentRequest: number): void {
  if (currentRequest !== requestId || (singleFlowStatus === "error" && singleRecoveryAttempt >= 4) || phase === "entry") return;
  window.clearTimeout(singleRecoveryTimer);
  singleRecoveryAttempt += 1;
  singleRecoveryTimer = window.setTimeout(() => {
    singleRecoveryTimer = undefined;
    if (currentRequest === requestId && (singleFlowStatus === "error" || singleFlowStatus === "loading")) void recoverSingleFlow(currentRequest);
  }, recoveryDelay(singleRecoveryAttempt));
}


function scheduleBookRecovery(currentRequest: number): void {
  if (currentRequest !== requestId || bookRecoveryAttempt >= 4 || phase === "entry") return;
  window.clearTimeout(bookRecoveryTimer);
  bookRecoveryAttempt += 1;
  bookRecoveryTimer = window.setTimeout(() => {
    bookRecoveryTimer = undefined;
    if (currentRequest === requestId && bookFlowStatus === "error") {
      void requestBookWorld(sourceResolution?.canonicalText || currentQuery, currentRequest, sourceResolution, verifiedLibraryReference() || story.officialReference);
    }
  }, recoveryDelay(bookRecoveryAttempt));
}

function scheduleLibraryRecovery(input: ShlReferenceInput, currentRequest: number): void {
  if (currentRequest !== requestId || libraryRecoveryAttempt >= 5 || phase === "entry") return;
  window.clearTimeout(libraryRecoveryTimer);
  libraryRecoveryAttempt += 1;
  libraryRecoveryTimer = window.setTimeout(() => {
    libraryRecoveryTimer = undefined;
    if (currentRequest === requestId && shlReferenceStatus === "error") void requestShlReference(input, currentRequest, { background: true });
  }, recoveryDelay(libraryRecoveryAttempt));
}

async function submitAndPollDelivery<T, P = unknown>(endpoint: string, body: string, signal: AbortSignal, pollDelay = 1500, onProgress?: (job: DeliveryJobPayload<T, P>) => void): Promise<T> {
  return pollDelivery(apiUrl(`${endpoint}/jobs`), body, signal, pollDelay, onProgress);
}

async function requestSceneImage(input: StoryPackage, currentRequest: number): Promise<boolean> {
  if (!storyCompiled || input.query !== currentQuery) return false;
  sceneImageController?.abort();
  const controller = new AbortController();
  sceneImageController = controller;
  const timeout = window.setTimeout(() => controller.abort(), 660_000);
  sceneImageStatus = "loading";
  sceneImageError = "";
  try {
    const requestBody = JSON.stringify({
      assetRunId: liveAssetRunId,
      story: {
        title: input.title,
        era: input.era,
        sceneTitle: input.sceneTitle,
        sceneMoment: input.sceneMoment,
        sceneRationale: input.sceneRationale,
        imagePrompt: input.imagePrompt,
        officialEvidence: officialEvidenceText(input.officialReference),
        roles: input.roles.map(({ id, name, identity, anchorType, anchorLabel, x, y }) => ({ id, name, identity, anchorType, anchorLabel, x, y })),
      },
    });
    if (liveAssetRunId) await refreshLiveAssetManifest(liveAssetRunId, currentRequest);
    if (currentRequest !== requestId || sceneImageController !== controller) return false;
    const arrivedImage = liveAssetReceipt("main-image")?.previewUrl || pendingImageUrl || input.imageUrl;
    const payload = arrivedImage ? { imageUrl: arrivedImage }
      : await pollDelivery<{ imageUrl: string; cached: boolean; model: string }>(apiUrl("story/image/jobs"), requestBody, controller.signal, 1500, undefined, { maxConnectionFailures: Infinity });
    if (!payload.imageUrl) throw Object.assign(new Error("主画面后台任务没有返回文件"), { name: "DeliveryJobFailure" });
    if (currentRequest !== requestId || sceneImageController !== controller) return false;
    if (liveAssetRunId) void refreshLiveAssetManifest(liveAssetRunId, currentRequest);
    pendingImageUrl = payload.imageUrl;
    saveRealmHubState();
    if (currentRequest !== requestId) return false;
    if (phase === "organizing") {
      organizingStep = organizingSteps.length - 1;
      renderBackground();
    } else if (phase === "evidence") renderBackground();
    await preloadSceneImage(payload.imageUrl, controller.signal);
    if (currentRequest !== requestId || sceneImageController !== controller) return false;
    story = { ...story, imageUrl: payload.imageUrl };
    pendingImageUrl = "";
    if (!liveAssetReceipt("hotspots") && !hotspotController) void requestRoleHotspots(story, payload.imageUrl, currentRequest);
    sceneImageStatus = "ready";
    if (phase === "scene-loading") {
      if (prologueStarted) enterScene();
      else {
        prologueStarted = true;
        phase = "prologue";
        lineIndex = 0;
        renderBackground();
      }
    }
    if (phase === "scene") renderBackground();
    return true;
  } catch (error) {
    if (currentRequest !== requestId || sceneImageController !== controller || controller.signal.aborted && phase === "entry") return false;
    sceneImageStatus = error instanceof Error && error.name === "DeliveryJobFailure" ? "error" : "loading";
    const rawMessage = error instanceof Error ? error.message : "";
    sceneImageError = pendingImageUrl
      ? "主画面已生成，正在重新加载画面。"
      : sceneImageStatus === "loading"
        ? "正在重新连接制作进度，已完成内容已保留。"
        : rawMessage || "主画面服务暂时没有返回文件";
    if (phase === "scene-loading") renderBackground();
    else if (phase === "scene") renderBackground();
    return false;
  } finally {
    window.clearTimeout(timeout);
    if (sceneImageController === controller) sceneImageController = undefined;
  }
}

async function requestRoleHotspots(input: StoryPackage, imageUrl: string, currentRequest: number): Promise<void> {
  hotspotController?.abort();
  const controller = new AbortController();
  hotspotController = controller;
  const timeout = window.setTimeout(() => controller.abort(), 125_000);
  try {
    const generatedPrefix = sceneUrl("generated/");
    const imagePath = imageUrl.startsWith(generatedPrefix)
      ? `/generated/${imageUrl.slice(generatedPrefix.length)}` : imageUrl;
    const response = await fetch(apiUrl("story/image/hotspots"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        assetRunId: liveAssetRunId,
        imageUrl: imagePath,
        roles: input.roles.map(({ id, name, identity, anchorType, anchorLabel, x, y }) => ({ id, name, identity, anchorType, anchorLabel, x, y })),
      }),
      signal: controller.signal,
    });
    const payload = await response.json() as { hotspots?: Array<{ id: string; x: number; y: number }> };
    if (!response.ok || !Array.isArray(payload.hotspots)) return;
    if (liveAssetRunId) void refreshLiveAssetManifest(liveAssetRunId, currentRequest);
    if (currentRequest !== requestId || story.imageUrl !== imageUrl) return;
    const positions = new Map(payload.hotspots.map((hotspot) => [hotspot.id, hotspot]));
    story = {
      ...story,
      roles: story.roles.map((role) => {
        const position = positions.get(role.id);
        return position ? { ...role, x: position.x, y: position.y } : role;
      }),
    };
    saveRealmHubState();
    if (phase === "scene") renderBackground();
  } catch {
    // The planned coordinates remain as a safe fallback when visual alignment is unavailable.
  } finally {
    window.clearTimeout(timeout);
    if (hotspotController === controller) hotspotController = undefined;
  }
}

async function requestRoleCopyPolish(input: StoryPackage, currentRequest: number): Promise<void> {
  polishController?.abort();
  const controller = new AbortController();
  polishController = controller;
  const timeout = window.setTimeout(() => controller.abort(), 125_000);
  try {
    const response = await fetch(apiUrl("story/polish"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ story: input }),
      signal: controller.signal,
    });
    const payload = await response.json() as {
      roles?: Array<{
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
      }>;
    };
    if (!response.ok || !Array.isArray(payload.roles) || currentRequest !== requestId) return;
    const polishedById = new Map(payload.roles.map((role) => [role.id, role]));
    story = {
      ...story,
      roles: story.roles.map((role) => {
        const polished = polishedById.get(role.id);
        return polished ? { ...role, ...polished } : role;
      }),
    };
    saveRealmHubState();
    if (phase === "scene") renderBackground();
  } catch {
    // The fact-checked first draft remains usable if copy polishing is unavailable.
  } finally {
    window.clearTimeout(timeout);
    if (polishController === controller) polishController = undefined;
  }
}

function officialEvidenceText(reference?: ShlReference): string {
  if (!reference?.connected || !reference.records?.length) return "";
  const records = reference.records.slice(0, 8).map((record) => `${record.dataset}｜${record.title}${record.description ? `｜${record.description}` : ""}${record.url ? `｜${record.url}` : ""}`);
  return [`数据提供方：${reference.provider}`, `检索词：${reference.query}`, ...records, reference.sourceBoundary || ""].filter(Boolean).join("\n").slice(0, 4_000);
}

async function requestShlReference(input: ShlReferenceInput, currentRequest: number, options: { background?: boolean } = {}): Promise<ShlReference | undefined> {
  shlReferenceController?.abort();
  const controller = new AbortController();
  shlReferenceController = controller;
  if (!options.background) {
    shlReferenceStatus = "loading";
    shlReference = undefined;
    if (phase === "organizing" || phase === "complete" || phase === "evidence") renderBackground();
  }
  const timeout = window.setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch(apiUrl("shl/reference"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ taskId: orchestrationTaskId, query: input.query, title: input.title, source: input.source, people: (input.roles || []).map((role) => role.name) }),
      signal: controller.signal,
    });
    const payload = await response.json() as ShlReference;
    if (!response.ok) throw new Error("上图古籍资料接口未完成");
    if (currentRequest !== requestId) return undefined;
    shlReference = payload;
    shlReferenceStatus = payload.connected && payload.resultCount > 0 ? "ready" : "error";
    if (shlReferenceStatus === "ready") {
      window.clearTimeout(libraryRecoveryTimer);
      libraryRecoveryTimer = undefined;
      libraryRecoveryAttempt = 0;
      if (sourceConfirmationStatus === "confirmed") {
        story = { ...story, officialReference: payload };
        saveRealmHubState();
      }
    } else if (!librarySearchEmpty(payload)) scheduleLibraryRecovery(input, currentRequest);
    else {
      window.clearTimeout(libraryRecoveryTimer);
      libraryRecoveryTimer = undefined;
    }
    saveRealmHubState();
    return shlReferenceStatus === "ready" ? payload : undefined;
  } catch {
    if (currentRequest !== requestId || controller.signal.aborted && shlReferenceController !== controller) return undefined;
    shlReference = undefined;
    shlReferenceStatus = "error";
    scheduleLibraryRecovery(input, currentRequest);
    return undefined;
  } finally {
    window.clearTimeout(timeout);
    if (shlReferenceController === controller) shlReferenceController = undefined;
    if (currentRequest === requestId && (phase === "organizing" || phase === "complete" || phase === "evidence")) renderBackground();
  }
}

async function applyShadowAssetProgress(next: ShadowAssetProgress, currentRequest: number): Promise<void> {
  let verified = next;
  if (next.manifestUrl) {
    try {
      const response = await fetch(`${next.manifestUrl}${next.manifestUrl.includes("?") ? "&" : "?"}at=${encodeURIComponent(next.updatedAt)}`, { cache: "no-store" });
      const manifest = await response.json() as ShadowAssetProgress;
      if (response.ok && manifest.schemaVersion === "1.0.0" && Array.isArray(manifest.arrivals)) verified = manifest;
    } catch {
      // The polled job carries the same persisted snapshot if the manifest request crosses a write boundary.
    }
  }
  if (currentRequest !== requestId) return;
  const currentTime = shadowAssetProgress?.updatedAt ? Date.parse(shadowAssetProgress.updatedAt) : 0;
  if (currentTime > Date.parse(verified.updatedAt)) return;
  shadowAssetProgress = verified;
  saveRealmHubState();
  if (phase === "organizing" || phase === "complete" || phase === "evidence") renderBackground();
}

async function requestShadowPlay(input: StoryPackage, currentRequest: number, restartFailed = false): Promise<void> {
  if (input.query !== currentQuery || !(input.sourceResolution || sourceResolution)?.canonicalText) return;
  if (shadowController && !restartFailed) return;
  window.clearTimeout(shadowRecoveryTimer);
  shadowRecoveryTimer = undefined;
  shadowController?.abort();
  const controller = new AbortController();
  shadowController = controller;
  shadowFlowStatus = "loading";
  shadowFlowError = "";
  shadowConnection = "connected";
  startEstimateTimer();
  saveRealmHubState();
  renderBackground();
  try {
    const body = JSON.stringify({
      taskId: orchestrationTaskId,
      text: input.query || currentQuery,
      sourceResolution: input.sourceResolution || sourceResolution,
      officialReference: input.officialReference || shlReference,
      sourceOnly: true,
    });
    const workflow = await pollDelivery<CompleteShadowWorkflowResult, CompleteShadowWorkflowProgress>(apiUrl("shadow/workflow/jobs"), body, controller.signal, 2000, (job) => {
      if (currentRequest !== requestId) return;
      shadowJobId = job.jobId || shadowJobId;
      shadowWorkflowMessage = job.progress?.message || shadowWorkflowMessage;
      saveRealmHubState();
      const progress = job.progress?.shadow;
      if (progress && progress.schemaVersion === "1.0.0" && shadowAssetProgress?.updatedAt !== progress.updatedAt) void applyShadowAssetProgress(progress, currentRequest);
      else if (phase === "organizing" || phase === "evidence") renderBackground();
    }, { resumeJobId: shadowJobId, retryFailed: 0, restartFailed, maxConnectionFailures: Infinity, onConnection: state => {
      if (currentRequest !== requestId || shadowConnection === state) return;
      shadowConnection = state;
      if (phase === "organizing" || phase === "evidence") renderBackground();
    } });
    const payload = workflow?.shadow;
    if (!payload || !payload.experienceUrl && (!Array.isArray(payload.scenes) || !payload.scenes.length)) throw Object.assign(new Error("皮影后台任务没有返回体验"), { name: "DeliveryJobFailure" });
    if (currentRequest !== requestId) return;
    shadowPlay = payload;
    shadowAssetProgress = shadowAssetProgress
      ? { ...shadowAssetProgress, stage: "complete", message: "整部演出已可播放" }
      : shadowAssetProgress;
    if (phase === "organizing" || phase === "complete" || phase === "evidence") renderBackground();
    void warmShadowPlayback(payload, currentRequest, controller.signal).catch(() => undefined);
    if (currentRequest !== requestId) return;
    shadowFlowStatus = "ready";
    markFinished("shadow");
  } catch (error) {
    if (currentRequest !== requestId || controller.signal.aborted || shadowController !== controller) return;
    const terminal = error instanceof Error && ["DeliveryJobFailure", "DeliveryRequestFailure"].includes(error.name);
    shadowFlowStatus = terminal ? "error" : "loading";
    shadowFlowError = terminal && error instanceof Error ? error.message : "";
    if (!terminal) {
      shadowConnection = "reconnecting";
      shadowRecoveryTimer = window.setTimeout(() => {
        shadowRecoveryTimer = undefined;
        if (currentRequest === requestId) void requestShadowPlay(input, currentRequest);
      }, 5_000);
    }
    saveRealmHubState();
  } finally {
    if (shadowController === controller) shadowController = undefined;
    if (currentRequest === requestId && (phase === "organizing" || phase === "complete" || phase === "evidence")) renderBackground();
  }
}

function markFinished(mode: "single" | "shadow" | "book"): void {
  if (!firstFinished) firstFinished = mode;
  saveRealmHubState();
}

async function requestBookWorld(query: string, currentRequest: number, resolvedSource?: SourceResolution, officialReference?: ShlReference): Promise<void> {
  window.clearTimeout(bookRecoveryTimer);
  bookRecoveryTimer = undefined;
  bookController?.abort();
  const controller = new AbortController();
  bookController = controller;
  bookFlowStatus = "loading";
  bookFlowProgress = 3;
  bookFlowMessage = "正在识别原典";
  bookFlowError = "";
  bookFlowStage = "resolving";
  bookSourceFound = false;
  bookCacheHit = false;
  bookSourceQuotes = [];
  let confirmedFailure = false;
  try {
    let startPayload: { jobId?: string; cached?: boolean; resumed?: boolean; error?: string } | undefined;
    if (bookJobId) {
      try {
        const existing = await fetch(apiUrl(`book2world/jobs/${encodeURIComponent(bookJobId)}`), { cache: "no-store", signal: controller.signal });
        const existingPayload = await existing.json() as { status?: string };
        if (existing.ok && existingPayload.status !== "failed") startPayload = { jobId: bookJobId, resumed: true };
      } catch {
        // The task service may have restarted; a fresh idempotent submission below safely recovers it.
      }
    }
    if (!startPayload?.jobId) {
      const started = await fetch(apiUrl("book2world/generate"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ taskId: orchestrationTaskId, text: query, sourceResolution: resolvedSource, officialReference }), signal: controller.signal });
      startPayload = await started.json() as { jobId?: string; cached?: boolean; resumed?: boolean; error?: string };
      if (!started.ok || !startPayload.jobId) {
        confirmedFailure = started.status >= 400 && started.status < 500 && ![408, 429].includes(started.status);
        throw new Error(startPayload.error || "像素流程没有启动");
      }
    }
    if (currentRequest !== requestId || controller.signal.aborted) return;
    bookJobId = startPayload.jobId;
    saveRealmHubState();
    if (startPayload.cached) {
      bookCacheHit = true;
      bookFlowMessage = "正在读取已经生成的素材存档";
      bookSourceFound = true;
      renderBackground();
    } else if (startPayload.resumed) {
      bookFlowMessage = "已接回正在生成的任务，继续等待素材抵达";
      renderBackground();
    }
    while (currentRequest === requestId && !controller.signal.aborted) {
      let job: {
        status?: string; completed?: number; total?: number; message?: string; error?: string; resolution?: unknown;
        schema?: { steps?: Array<{ quote?: unknown }> }; artifacts?: BookArtifact[]; assets?: BookPlaybackAssets;
      };
      try {
        const response = await fetch(apiUrl(`book2world/jobs/${encodeURIComponent(bookJobId)}`), { signal: controller.signal });
        if (response.status === 404) {
          bookJobId = "";
          return await requestBookWorld(query, currentRequest, resolvedSource, officialReference);
        }
        if (!response.ok) throw new Error(`进度连接返回 ${response.status}`);
        job = await response.json();
      } catch {
        if (currentRequest !== requestId || controller.signal.aborted) return;
        // A missed progress update says nothing about the production job.
        // Keep its last known state and materials while reconnecting.
        bookFlowMessage = "正在重新连接进度，制作状态保留";
        await new Promise(resolve => window.setTimeout(resolve, 2500));
        continue;
      }
      if (currentRequest !== requestId || controller.signal.aborted) return;
      bookFlowMessage = job.message || "正在生成场景素材";
      bookFlowStage = job.status || bookFlowStage;
      bookSourceFound = bookSourceFound || Boolean(job.resolution);
      if (Array.isArray(job.schema?.steps)) {
        bookSourceQuotes = job.schema.steps.map((step) => typeof step?.quote === "string" ? step.quote.trim() : "").filter(Boolean);
      }
      applyBookArtifacts(Array.isArray(job.artifacts) ? job.artifacts : [], Number(job.total || 0), Array.isArray(job.schema?.steps) ? job.schema.steps.length : 0);
      const stage = job.status === "queued" ? 4 : job.status === "resolving" ? 12 : job.status === "compiling" ? 24 : job.status === "generating" ? 34 : job.status === "assembling" ? 94 : 6;
      const assets = job.total ? Math.round((job.completed || 0) / job.total * 56) : 0;
      bookFlowProgress = Math.min(98, stage + assets);
      saveRealmHubState();
      if (job.status === "complete") {
        bookFlowStatus = "ready";
        bookFlowStage = "complete";
        bookFlowError = "";
        bookRecoveryAttempt = 0;
        bookFlowProgress = 100;
        bookFlowMessage = "互动世界已完成，可以进入";
        markFinished("book");
        void warmBookPlayback(bookJobId, job.assets, currentRequest, controller.signal).catch(() => undefined);
        if (phase === "organizing" || phase === "complete" || phase === "evidence") renderBackground();
        return;
      }
      if (job.status === "failed") {
        confirmedFailure = true;
        throw new Error(bookFlowMessage || "像素流程生成失败");
      }
      if (phase === "organizing" || phase === "complete" || phase === "evidence") renderBackground();
      await new Promise((resolve) => window.setTimeout(resolve, 1_500));
    }
  } catch (error) {
    if (currentRequest !== requestId || controller.signal.aborted && bookController !== controller) return;
    if (!confirmedFailure) {
      bookFlowStatus = "loading";
      bookFlowError = "";
      bookFlowMessage = "正在重新连接制作进度";
      bookRecoveryTimer = window.setTimeout(() => {
        if (currentRequest === requestId && bookFlowStatus !== "ready") void requestBookWorld(query, currentRequest, resolvedSource, officialReference);
      }, 3000);
      saveRealmHubState();
      if (phase === "organizing" || phase === "complete" || phase === "evidence") renderBackground();
      return;
    }
    bookFlowStatus = "error";
    bookFlowError = error instanceof Error ? error.message : "像素流程生成失败";
    saveRealmHubState();
    scheduleBookRecovery(currentRequest);
    if (phase === "organizing" || phase === "complete" || phase === "evidence") renderBackground();
  } finally {
    if (bookController === controller) bookController = undefined;
  }
}

async function loadGoldenExample(currentRequest: number): Promise<void> {
  try {
    const response = await fetch(sceneUrl("golden-example.json"), { signal: timeoutSignal(20_000) });
    if (!response.ok) throw new Error("黄金范例存档暂时无法读取，请稍后重试");
    const saved = await response.json() as {
      schemaVersion: string; resolution: SourceResolution; shadow: ShadowPackage; shadowProgress?: ShadowAssetProgress;
      bookJobId: string; bookArtifacts: BookArtifact[]; bookRuleCount: number; bookSourceQuotes: string[];
    };
    if (saved.schemaVersion !== "1.0.0" || !saved.shadow.experienceUrl || !saved.bookJobId || !saved.resolution.canonicalText) throw new Error("黄金范例存档不完整");
    if (currentRequest !== requestId) return;
    sourceResolution = normalizedSourceResolution(saved.resolution);
    sourceResolutionStatus = "ready";
    sourceConfirmationStatus = "confirmed";
    pendingSourceContext = undefined;
    storyCompiled = true;
    storyCompileStatus = "ready";
    storyCompileError = "";
    story = { ...hongmenStory, query: goldenExampleQuery, sourceExcerpt: sourceResolution!.canonicalText, sourceResolution, imageUrl: artworkUrls.hongmen };
    shadowPlay = {
      ...saved.shadow, cached: true, experienceUrl: sceneUrl(saved.shadow.experienceUrl),
      roles: saved.shadow.roles.map(role => ({ ...role, skinUrl: sceneUrl(role.skinUrl) })),
      scenes: saved.shadow.scenes.map(scene => ({ ...scene, backgroundUrl: sceneUrl(scene.backgroundUrl) })),
    };
    shadowAssetProgress = saved.shadowProgress ? {
      ...saved.shadowProgress, experienceUrl: shadowPlay.experienceUrl,
      arrivals: saved.shadowProgress.arrivals.map(arrival => ({ ...arrival, origin: "generated-cache", previewUrl: arrival.previewUrl ? sceneUrl(arrival.previewUrl) : undefined })),
    } : undefined;
    bookJobId = saved.bookJobId;
    bookArtifacts = saved.bookArtifacts.map(artifact => ({ ...artifact, previewUrl: suiteUrl(artifact.previewUrl) }));
    bookArtifactTotal = bookArtifacts.length;
    bookRuleCount = saved.bookRuleCount;
    bookSourceQuotes = saved.bookSourceQuotes;
    bookCacheHit = true;
    bookSourceFound = true;
    bookFlowStage = "complete";
    bookFlowProgress = 100;
    bookFlowMessage = "已验收的像素世界存档，可以立即进入";
    sceneImageStatus = singleFlowStatus = shadowFlowStatus = bookFlowStatus = "ready";
    organizingStep = organizingSteps.length - 1;
    firstFinished = "single";
    visitedModes.clear();
    saveRealmHubState();
    render();
    // A showcase opens its pinned artifacts; only catalogue evidence is refreshed.
    void requestShlReference(story, currentRequest).then(() => { if (currentRequest === requestId) saveRealmHubState(); });
  } catch (error) {
    if (currentRequest !== requestId) return;
    failure = error instanceof Error ? error.message : "黄金范例读取失败";
    sourceConfirmationStatus = "idle";
    phase = "entry";
    render();
  }
}

async function bootEvidenceDossier(): Promise<void> {
  const run = new URL(window.location.href).searchParams.get("run") || "";
  phase = "evidence";
  evidenceLoadError = "正在读取已保存的卷宗…";
  evidenceReturnPhase = "organizing";
  render();
  try {
    if (/^[a-f0-9]{32}$/.test(run)) {
      const response = await fetch(apiUrl(`evidence/${run}`), { signal: timeoutSignal(20_000) });
      const payload = await response.json() as { snapshot?: unknown; error?: string };
      if (!response.ok || !payload.snapshot) throw new Error(payload.error || "卷宗读取失败");
      evidenceLoadError = "";
      if (!restoreRealmHubState(JSON.stringify(payload.snapshot), true)) throw new Error("卷宗内容不完整，无法打开");
      evidenceShareId = run;
      saveRealmHubState();
      render();
      return;
    }
    if (run === goldenExampleTaskId) {
      await begin(goldenExampleQuery, { golden: true });
      if (failure) throw new Error(failure);
      evidenceReadOnly = true;
      phase = "evidence";
      evidenceLoadError = "";
      render();
      return;
    }
    const local = run ? localStorage.getItem(`${evidenceArchivePrefix}${run}`) : null;
    evidenceLoadError = "";
    if (local && restoreRealmHubState(local)) return;
    throw new Error("这个旧网址只保存在原浏览器中。请由分享者打开数据卷宗，点击“复制本卷独立网址”生成可分享链接。");
  } catch (error) {
    evidenceLoadError = error instanceof Error ? error.message : "卷宗读取失败，请稍后重试";
    phase = "evidence";
    render();
  }
}

async function begin(query: string, options: { golden?: boolean } = {}): Promise<void> {
  sceneImageController?.abort(); sceneImageController = undefined;
  hotspotController?.abort(); hotspotController = undefined;
  polishController?.abort(); polishController = undefined;
  shadowController?.abort(); shadowController = undefined;
  bookController?.abort(); bookController = undefined;
  shlReferenceController?.abort(); shlReferenceController = undefined;
  clearRealmHubState();
  resetRecoveryState();
  evidenceReadOnly = false;
  evidenceShareId = "";
  evidenceLoadError = "";
  lastJourneyStage = -1;
  returnPage = 0;
  const currentRequest = ++requestId;
  goldenExampleMode = Boolean(options.golden);
  orchestrationTaskId = createTaskId(query, goldenExampleMode);
  singleRecoveryActive = false;
  currentQuery = query;
  storyCompiled = false;
  storyCompileStatus = "idle";
  storyCompileError = "";
  story = pendingStory(query);
  sceneImageStatus = "idle";
  sceneImageError = "";
  pendingImageUrl = "";
  generationStartedAt = 0;
  failure = "";
  phase = "organizing";
  organizingStep = 0;
  prologueStarted = false;
  singleFlowStatus = "idle";
  shadowFlowStatus = "idle";
  shadowFlowError = "";
  bookFlowStatus = "idle";
  bookFlowProgress = 0;
  bookFlowMessage = "等待确认原典";
  bookFlowError = "";
  bookJobId = "";
  bookFlowStage = "queued";
  bookSourceFound = false;
  bookArtifacts = [];
  bookArtifactTotal = 0;
  bookRuleCount = 0;
  bookCacheHit = false;
  bookSourceQuotes = [];
  materialProofOpen = false;
  firstFinished = "";
  shadowPlay = undefined;
  shadowAssetProgress = undefined;
  shadowJobId = "";
  shadowWorkflowMessage = "";
  shadowConnection = "connected";
  shlReferenceStatus = "idle";
  shlReference = undefined;
  sourceResolutionStatus = "idle";
  sourceResolution = undefined;
  sourceConfirmationStatus = "resolving";
  pendingSourceContext = undefined;
  window.clearInterval(liveAssetPollTimer);
  liveAssetRunId = "";
  liveAssetManifest = undefined;
  render();
  window.clearInterval(organizingTimer);
  if (goldenExampleMode) {
    await loadGoldenExample(currentRequest);
    return;
  }
  const resolvedSource = await resolveOriginalSource(query, currentRequest);
  if (currentRequest !== requestId) return;
  if (!resolvedSource) {
    sourceConfirmationStatus = "idle";
    failure ||= "没有找到可核对的完整原典，请补充线索或直接贴入原文。";
    phase = "entry";
    render();
    return;
  }
  sourceResolution = resolvedSource;
  story = pendingStory(query, resolvedSource);
  pendingSourceContext = { query, currentRequest, resolvedSource };
  sourceConfirmationStatus = "pending";
  saveRealmHubState();
  render();
  await requestShlReference({ query, title: resolvedSource.title, source: resolvedSource.work, roles: [] }, currentRequest);
  if (currentRequest !== requestId) return;
  render();
}

async function retrySourceReference(): Promise<void> {
  const context = pendingSourceContext;
  if (!context || context.currentRequest !== requestId || !sourceResolution) return;
  window.clearTimeout(libraryRecoveryTimer);
  libraryRecoveryTimer = undefined;
  libraryRecoveryAttempt = 0;
  await requestShlReference({ query: context.query, title: sourceResolution.title, source: sourceResolution.work, roles: [] }, context.currentRequest);
  if (context.currentRequest === requestId) render();
}

function confirmResolvedSource(): void {
  const context = pendingSourceContext;
  if (!context || context.currentRequest !== requestId || sourceConfirmationStatus !== "pending") return;
  if (shlReferenceStatus === "loading" || shlReferenceStatus === "idle") return;
  pendingSourceContext = undefined;
  sourceConfirmationStatus = "confirmed";
  failure = "";
  generationStartedAt = Date.now();
  singleFlowStatus = "loading";
  shadowFlowStatus = "loading";
  if (bookFlowStatus !== "ready") {
    bookFlowStatus = "loading";
    bookFlowProgress = 2;
    bookFlowMessage = "原典已确认 · 正在同时启动三境";
    bookFlowStage = "queued";
  }
  render();
  void continueAfterSourceConfirmation(context);
}

function confirmSourceWithPageTransition(): void {
  if (document.querySelector(".source-confirm-screen.page-leave")) return;
  const approve = document.querySelector<HTMLButtonElement>("#confirm-source");
  if (!approve || approve.disabled) return;
  app.firstElementChild?.classList.add("page-leave");
  let completed = false;
  let skipButton: HTMLButtonElement;
  const complete = () => {
    if (completed) return;
    completed = true;
    skipButton.remove();
    confirmResolvedSource();
  };
  skipButton = appendTransitionSkip(complete);
  window.setTimeout(complete, 780);
}

async function continueAfterSourceConfirmation(context: { query: string; currentRequest: number; resolvedSource: SourceResolution }): Promise<void> {
  const { query, currentRequest, resolvedSource } = context;
  const confirmedReference = shlReference;
  storyCompiled = false;
  storyCompileStatus = "loading";
  storyCompileError = "";
  story = { ...pendingStory(query, resolvedSource), officialReference: confirmedReference };
  singleFlowStatus = "loading";
  failure = "";
  sceneImageStatus = "idle";
  organizingStep = 1;
  saveRealmHubState();
  startEstimateTimer();
  window.clearInterval(organizingTimer);
  if (shadowFlowStatus !== "ready" && !shadowController) void requestShadowPlay(story, currentRequest);
  if (bookFlowStatus !== "ready" && !bookController) void requestBookWorld(resolvedSource.canonicalText || query, currentRequest, resolvedSource, confirmedReference);
  const assetRunId = liveAssetRunId || await createLiveAssetRun(query, currentRequest);
  if (currentRequest !== requestId) return;
  if (assetRunId) startLiveAssetPolling(assetRunId, currentRequest);
  const officialEvidence = officialEvidenceText(confirmedReference);
  const canonicalInput = resolvedSource
    ? [`原典：${resolvedSource.title}`, `出处：${resolvedSource.work}`, `完整相关原文：${resolvedSource.canonicalText}`, officialEvidence ? `上海图书馆开放数据核验：\n${officialEvidence}` : ""].filter(Boolean).join("\n")
    : query;
  let compiledStory: StoryPackage;
  try {
    compiledStory = await compileStory(canonicalInput, assetRunId);
  } catch (error) {
    if (currentRequest !== requestId) return;
    window.clearInterval(organizingTimer);
    failure = error instanceof DOMException && error.name === "AbortError"
      ? "活画故事整理超时，可从已保存原典继续。"
      : error instanceof Error ? `活画暂未完成：${error.message}` : "活画暂未完成，可重试。";
    storyCompileStatus = "error";
    storyCompileError = failure;
    singleFlowStatus = "error";
    sceneImageError = failure;
    sourceConfirmationStatus = "confirmed";
    saveRealmHubState();
    phase = "organizing";
    render();
    return;
  }
  if (currentRequest !== requestId) return;
  const latestReference = verifiedLibraryReference() || confirmedReference;
  story = {
    ...compiledStory,
    query,
    title: resolvedSource.title || story.title,
    source: resolvedSource.work || story.source,
    sourceExcerpt: resolvedSource.canonicalText || story.sourceExcerpt,
    sourceResolution: resolvedSource,
    officialReference: latestReference,
  };
  sourceResolution = { ...resolvedSource, era: story.era };
  story = { ...story, sourceResolution, officialReference: latestReference };
  storyCompiled = true;
  storyCompileStatus = "ready";
  storyCompileError = "";
  saveRealmHubState();
  if (story.generatedBy === "curated") await registerCuratedLiveAssets(story, assetRunId, currentRequest);
  else if (assetRunId) void refreshLiveAssetManifest(assetRunId, currentRequest);
  if (currentRequest !== requestId) return;
  if (story.generatedBy === "AI") void requestRoleCopyPolish(story, currentRequest);
  organizingStep = 4;
  render();
  sceneImageError = "";
  pendingImageUrl = "";
  window.clearInterval(organizingTimer);
  organizingStep = 5;
  render();
  void (async () => {
    let success = false;
    if (story.imageUrl) {
      try { await preloadSceneImage(story.imageUrl); sceneImageStatus = "ready"; success = true; }
      catch { pendingImageUrl = story.imageUrl; sceneImageStatus = "loading"; sceneImageError = "主画面已生成，正在重新加载画面。"; }
    } else success = await requestSceneImage(story, currentRequest);
    if (currentRequest !== requestId) return;
    singleFlowStatus = success ? "ready" : sceneImageStatus;
  saveRealmHubState();
    if (success) {
      singleRecoveryAttempt = 0;
      markFinished("single");
    } else scheduleSingleRecovery(currentRequest);
    if (phase === "organizing" || phase === "evidence") renderBackground();
  })();
}

async function recoverSingleFlow(currentRequest = requestId): Promise<void> {
  if (currentRequest !== requestId || singleRecoveryActive || sceneImageController) return;
  window.clearTimeout(singleRecoveryTimer);
  singleRecoveryTimer = undefined;
  if (!storyCompiled && sourceResolution) {
    singleRecoveryActive = true;
    try { await continueAfterSourceConfirmation({ query: currentQuery, currentRequest, resolvedSource: sourceResolution }); }
    finally { if (currentRequest === requestId) singleRecoveryActive = false; }
    return;
  }
  if (!storyCompiled) return;
  singleRecoveryActive = true;
  singleFlowStatus = "loading";
  if (phase === "organizing" || phase === "evidence") renderBackground();
  const success = await requestSceneImage(story, currentRequest);
  if (currentRequest !== requestId) return;
  singleRecoveryActive = false;
  singleFlowStatus = success ? "ready" : sceneImageStatus;
  saveRealmHubState();
  if (success) {
    singleRecoveryAttempt = 0;
    markFinished("single");
  } else scheduleSingleRecovery(currentRequest);
  if (phase === "organizing" || phase === "evidence") renderBackground();
}

function waitForAnimation(element: Element | null, animationName: string, fallbackMs: number, complete: () => void): void {
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    window.clearTimeout(fallback);
    element?.removeEventListener("animationend", onAnimationEnd);
    complete();
  };
  const onAnimationEnd = (event: Event) => {
    const animationEvent = event as AnimationEvent;
    if (event.target === element && animationEvent.animationName === animationName) finish();
  };
  element?.addEventListener("animationend", onAnimationEnd);
  const fallback = window.setTimeout(finish, fallbackMs);
}

function waitForTransition(element: Element, propertyName: string, fallbackMs: number, complete: () => void): void {
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    window.clearTimeout(fallback);
    element.removeEventListener("transitionend", onTransitionEnd);
    complete();
  };
  const onTransitionEnd = (event: Event) => {
    const transitionEvent = event as TransitionEvent;
    if (event.target === element && transitionEvent.propertyName === propertyName) finish();
  };
  element.addEventListener("transitionend", onTransitionEnd);
  const fallback = window.setTimeout(finish, fallbackMs);
}

function resetExperienceTransitionState(): void {
  document.querySelectorAll(".experience-transition, .experience-return-transition, .transition-skip").forEach((overlay) => overlay.remove());
  document.documentElement.classList.remove(
    "experience-departing",
    "experience-focusing",
    "experience-returning",
    "experience-return-arriving",
    "experience-entering-single",
  );
  experienceTransitioning = false;
}

function releaseHubArrival(): void {
  (window as TransitionAwareWindow).__DIANJING_HUB_REVEAL_READY__?.();
}

window.addEventListener("pageshow", () => {
  resetExperienceTransitionState();
  releaseHubArrival();
});

function transitionIntoExperience(mode: ExperienceMode, enter: () => void): void {
  if (experienceTransitioning) return;
  experienceTransitioning = true;
  const overlay = document.createElement("div");
  overlay.className = `experience-transition realm-${mode}`;
  overlay.setAttribute("aria-hidden", "true");
  document.body.appendChild(overlay);
  document.documentElement.classList.add("experience-departing");
  if (mode === "single") document.documentElement.classList.add("experience-entering-single");
  overlay.getBoundingClientRect();
  requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add("is-closing")));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let departed = false;
  let skipButton: HTMLButtonElement;
  const completeDeparture = () => {
    if (departed) return;
    departed = true;
    skipButton.remove();
    try { enter(); }
    catch (error) {
      resetExperienceTransitionState();
      throw error;
    }
    if (mode !== "single") {
      window.setTimeout(() => {
        if (document.visibilityState === "visible") resetExperienceTransitionState();
      }, 7_000);
      return;
    }
    document.documentElement.classList.remove("experience-departing");
    document.documentElement.classList.add("experience-focusing");
    overlay.classList.add("is-opening");
    if (reducedMotion) window.setTimeout(resetExperienceTransitionState, 80);
    else waitForTransition(overlay, "opacity", 1_600, resetExperienceTransitionState);
  };
  skipButton = appendTransitionSkip(completeDeparture);
  if (reducedMotion) window.setTimeout(completeDeparture, 80);
  else waitForAnimation(app, "world-enter-dissolve", 3_600, completeDeparture);
}

function chooseExperience(mode: ExperienceMode): void {
  const selectedStatus = mode === "single" ? singleFlowStatus : mode === "shadow" ? shadowFlowStatus : bookFlowStatus;
  if (evidenceReadOnly && selectedStatus !== "ready") return;
  if (mode === "single" && singleFlowStatus === "error") {
    window.clearTimeout(singleRecoveryTimer);
    singleRecoveryTimer = undefined;
    singleRecoveryAttempt = 0;
    void recoverSingleFlow();
    return;
  }
  if (mode === "single" && singleFlowStatus === "ready") {
    transitionIntoExperience(mode, () => {
      saveRealmHubState();
      prologueStarted = true;
      phase = "prologue";
      lineIndex = 0;
      render();
    });
    return;
  }
  if (mode === "book" && bookFlowStatus === "error") {
    window.clearTimeout(bookRecoveryTimer);
    bookRecoveryTimer = undefined;
    bookRecoveryAttempt = 0;
    void requestBookWorld(sourceResolution?.canonicalText || currentQuery, requestId, sourceResolution, story.officialReference);
    return;
  }
  if (mode === "shadow" && shadowFlowStatus === "error") {
    window.clearTimeout(shadowRecoveryTimer);
    shadowRecoveryTimer = undefined;
      void requestShadowPlay(story, requestId, true);
    return;
  }
  if (mode === "shadow" && shadowFlowStatus === "ready" && shadowPlay) {
    const shadowExperienceUrl = shadowPlay.experienceUrl;
    if (!shadowExperienceUrl) {
      shadowFlowStatus = "error";
      render();
      return;
    }
    transitionIntoExperience(mode, () => {
      visitedModes.add("shadow");
      saveRealmHubState();
      const target = new URL(shadowExperienceUrl, window.location.href);
      target.searchParams.set("entrance", "1");
      target.searchParams.set("taskId", orchestrationTaskId);
      window.location.assign(target.href);
    });
    return;
  }
  if (mode === "book" && bookFlowStatus === "ready" && bookJobId) {
    transitionIntoExperience(mode, () => {
      saveRealmHubState();
      const returnTo = encodeURIComponent(window.location.href);
      const localPlayUrl = ["127.0.0.1", "localhost"].includes(window.location.hostname) && window.location.port === "8799"
        ? "http://127.0.0.1:4173/play"
        : suiteUrl("compiler/play.html");
      window.location.assign(`${localPlayUrl}?run=${encodeURIComponent(bookJobId)}&returnTo=${returnTo}&entrance=1&taskId=${encodeURIComponent(orchestrationTaskId)}`);
    });
  }
}

function replayStory(): void {
  prologueStarted = true;
  lineIndex = 0;
  activeRoleId = "";
  momentRevealed = false;
  choiceResult = "";
  pictureOnly = false;
  sceneEntryShown = false;
  phase = "prologue";
  render();
}

function transitionBackToHub(complete: () => void): void {
  if (experienceTransitioning) return;
  experienceTransitioning = true;
  const overlay = document.createElement("div");
  overlay.className = "experience-return-transition";
  overlay.setAttribute("aria-hidden", "true");
  overlay.innerHTML = "<i></i>";
  document.body.appendChild(overlay);
  document.documentElement.classList.add("experience-returning");
  overlay.getBoundingClientRect();
  requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add("is-closing")));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let returned = false;
  let skipButton: HTMLButtonElement;
  const finishImmediately = () => {
    if (returned) return;
    returned = true;
    skipButton.remove();
    complete();
    resetExperienceTransitionState();
  };
  skipButton = appendTransitionSkip(finishImmediately);
  if (reducedMotion) {
    window.setTimeout(finishImmediately, 90);
    return;
  }
  const revealHub = () => {
    if (returned) return;
    returned = true;
    skipButton.remove();
    complete();
    document.documentElement.classList.remove("experience-returning");
    document.documentElement.classList.add("experience-return-arriving");
    overlay.classList.add("is-blooming");
    const light = overlay.querySelector("i");
    waitForAnimation(light, "return-light-bloom", 2_650, () => {
      overlay.classList.add("is-revealing");
      waitForTransition(overlay, "opacity", 1_400, resetExperienceTransitionState);
    });
  };
  waitForAnimation(app, "world-return-dissolve", 1_950, revealHub);
}

function returnToStory(): void {
  transitionBackToHub(() => {
    activeRoleId = "";
    momentRevealed = false;
    choiceResult = "";
    pictureOnly = false;
    phase = "organizing";
    saveRealmHubState();
    render();
  });
}

function unfoldAgain(): void {
  visitedModes.clear();
  lastJourneyStage = -1;
  returnPage = 0;
  activeRoleId = "";
  momentRevealed = false;
  choiceResult = "";
  pictureOnly = false;
  phase = "organizing";
  saveRealmHubState();
  render();
}

function backToEntry(): void {
  requestId += 1;
  resetRecoveryState();
  window.clearInterval(organizingTimer);
  window.clearInterval(estimateTimer);
  singleRecoveryActive = false;
  window.clearTimeout(lineTimer);
  sceneImageController?.abort();
  sceneImageController = undefined;
  hotspotController?.abort();
  hotspotController = undefined;
  polishController?.abort();
  polishController = undefined;
  shadowController?.abort();
  shadowController = undefined;
  bookController?.abort();
  bookController = undefined;
  shlReferenceController?.abort();
  shlReferenceController = undefined;
  phase = "entry";
  lastJourneyStage = -1;
  returnPage = 0;
  currentQuery = story.query;
  activeRoleId = "";
  momentRevealed = false;
  choiceResult = "";
  sceneImageStatus = story.imageUrl ? "ready" : "idle";
  sceneImageError = "";
  pendingImageUrl = "";
  sceneEntryShown = false;
  prologueStarted = false;
  singleFlowStatus = "idle";
  shadowFlowStatus = "idle";
  shadowFlowError = "";
  bookFlowStatus = "idle";
  bookFlowProgress = 0;
  bookFlowMessage = "等待提交";
  bookFlowError = "";
  bookJobId = "";
  bookFlowStage = "idle";
  bookSourceFound = false;
  bookArtifacts = [];
  bookArtifactTotal = 0;
  bookRuleCount = 0;
  bookCacheHit = false;
  bookSourceQuotes = [];
  materialProofOpen = false;
  firstFinished = "";
  generationStartedAt = 0;
  shadowPlay = undefined;
  shadowAssetProgress = undefined;
  shadowJobId = "";
  shadowWorkflowMessage = "";
  shadowConnection = "connected";
  shlReferenceStatus = "idle";
  shlReference = undefined;
  sourceResolutionStatus = "idle";
  sourceResolution = undefined;
  sourceConfirmationStatus = "idle";
  pendingSourceContext = undefined;
  window.clearInterval(liveAssetPollTimer);
  liveAssetRunId = "";
  liveAssetManifest = undefined;
  orchestrationTaskId = "";
  goldenExampleMode = false;
  storyCompiled = false;
  storyCompileStatus = "idle";
  storyCompileError = "";
  evidenceReadOnly = false;
  evidenceShareId = "";
  evidenceLoadError = "";
  visitedModes.clear();
  clearRealmHubState();
  const url = new URL(window.location.href);
  url.searchParams.delete("example");
  url.searchParams.delete("view");
  url.searchParams.delete("run");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  render();
}

function bindEvents(): void {
  syncSceneArtworkSize();
  const sceneRoot = app.querySelector<HTMLElement>(".scene-screen");
  if (sceneRoot) bindScenePan(sceneRoot, sceneFrame, frame => moveSceneArtwork(sceneRoot, frame));
  app.querySelector<HTMLElement>(".realm-portals-integrated, .evidence-screen, .complete-screen")?.addEventListener("scroll", (event) => {
    if (pendingBackgroundRender && (event.currentTarget as HTMLElement).scrollTop <= 24) renderBackground();
  }, { passive: true });
  document.querySelectorAll<HTMLButtonElement>("[data-resume-work]").forEach(button => button.addEventListener("click", () => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(`${evidenceArchivePrefix}${button.dataset.resumeWork}`); } catch { /* Show a readable error below. */ }
    if (!saved) { failure = "这部作品的本地记录暂时无法读取"; render(); return; }
    backToEntry();
    if (!restoreRealmHubState(saved)) { failure = "这部作品暂时无法恢复，其他作品仍保留"; render(); }
  }));
  document.querySelectorAll<HTMLButtonElement>("[data-save-work]").forEach(button => button.addEventListener("click", () => {
    button.textContent = saveRealmHubState() ? "已保存 · 首页可继续" : "本机未能保存，请使用分享作品";
  }));
  document.querySelector("#open-golden-example")?.addEventListener("click", () => beginWithPageTransition(goldenExampleQuery, { golden: true }));
  document.querySelector("#open-golden-in-new-tab")?.addEventListener("click", () => {
    const target = new URL(window.location.href);
    target.search = "?example=golden";
    window.open(target.href, "_blank", "noopener");
  });
  document.querySelector<HTMLFormElement>("#story-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.querySelector<HTMLInputElement>("#story-input");
    const query = input?.value.trim();
    if (query) beginWithPageTransition(query);
  });
  if (!experienceDelegationBound) {
    document.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-experience]") : null;
      if (!target || target.hasAttribute("disabled")) return;
      chooseExperience(target.dataset.experience as ExperienceMode);
    });
    experienceDelegationBound = true;
  }
  document.querySelector("#confirm-source")?.addEventListener("click", confirmSourceWithPageTransition);
  document.querySelectorAll<HTMLElement>("[data-open-materials]").forEach(button => button.addEventListener("click", () => {
    if (!document.querySelector(".evidence-unseal")) openEvidenceDossier();
    const target = document.querySelector<HTMLElement>(evidenceSpoilersRevealed && evidenceUnsealRun === evidenceRunKey() ? "#evidence-full-workflow" : ".evidence-unseal");
    target?.scrollIntoView({ behavior: "instant", block: "start" });
  }));
  document.querySelectorAll<HTMLElement>("[data-open-evidence]").forEach((button) => button.addEventListener("click", openEvidenceDossier));
  document.querySelector("#close-evidence")?.addEventListener("click", closeEvidenceDossier);
  document.querySelector("#reveal-evidence-spoilers")?.addEventListener("click", () => { void unsealEvidenceMaterials(); });
  const originalToggle = document.querySelector<HTMLButtonElement>("#expand-evidence-original");
  const originalText = document.querySelector<HTMLElement>("#evidence-original-text");
  if (originalToggle && originalText) {
    originalToggle.hidden = originalToggle.getAttribute("aria-expanded") !== "true" && originalText.scrollHeight <= originalText.clientHeight + 1;
    originalToggle.addEventListener("click", () => {
      const expanded = originalToggle.getAttribute("aria-expanded") !== "true";
      evidenceOriginalExpandedRun = expanded ? evidenceRunKey() : "";
      originalText.closest("[data-evidence-original]")?.classList.toggle("is-expanded", expanded);
      originalToggle.setAttribute("aria-expanded", String(expanded));
      originalToggle.textContent = expanded ? "收起全文 ↑" : "展开全文 ↓";
      if (!expanded) originalText.scrollIntoView({ block: "nearest" });
    });
  }
  document.querySelectorAll<HTMLElement>("[data-copy-evidence-url]").forEach(shareButton => shareButton.addEventListener("click", async (event) => {
    const button = event.currentTarget as HTMLElement;
    button.setAttribute("disabled", "");
    button.textContent = "正在保存可分享卷宗…";
    try {
      if (!evidenceReadOnly || !evidenceShareId) {
        const response = await fetch(apiUrl("evidence"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ snapshot: realmHubSnapshot() }), signal: timeoutSignal(20_000) });
        const result = await response.json() as { id?: string; error?: string };
        if (!response.ok || !result.id) throw new Error(result.error || "卷宗保存失败");
        evidenceShareId = result.id;
      }
      const url = new URL(window.location.href);
      url.searchParams.delete("example");
      url.searchParams.set("view", "evidence");
      url.searchParams.set("run", evidenceShareId);
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
      try { await navigator.clipboard.writeText(url.toString()); button.textContent = "独立网址已复制"; }
      catch { button.textContent = "卷宗已保存，可复制地址栏网址"; }
    } catch (error) {
      button.textContent = error instanceof Error ? `${error.message}，点击重试` : "保存失败，点击重试";
    } finally { button.removeAttribute("disabled"); }
  }));
  document.querySelector("#toggle-material-proof")?.addEventListener("click", () => { materialProofOpen = !materialProofOpen; render(); });
  document.querySelector("#close-material-proof")?.addEventListener("click", () => { materialProofOpen = false; render(); });
  document.querySelector("#reject-source")?.addEventListener("click", backToEntry);
  document.querySelector("#retry-source-reference")?.addEventListener("click", () => { void retrySourceReference(); });
  document.querySelector("#play-book2world")?.addEventListener("click", () => chooseExperience("book"));
  document.querySelector("#replay-story")?.addEventListener("click", replayStory);
  document.querySelectorAll<HTMLElement>("[data-return-to-story]").forEach((button) => button.addEventListener("click", returnToStory));
  document.querySelector("#return-to-hub")?.addEventListener("click", returnToStory);
  document.querySelector("#cancel")?.addEventListener("click", backToEntry);
  document.querySelector("#waiting-home")?.addEventListener("click", () => {
    if (uiPreviewPage) { window.location.href = sceneUrl("?ui-preview=entry"); return; }
    if (saveRealmHubState()) backToEntry(); else render();
  });
  document.querySelector("#again")?.addEventListener("click", backToEntry);
  document.querySelector("#unfold-again")?.addEventListener("click", unfoldAgain);
  document.querySelector("#another-source")?.addEventListener("click", backToEntry);
  document.querySelector("#complete-return-source")?.addEventListener("click", () => {
    returnPage = 1;
    saveRealmHubState();
    render();
  });
  document.querySelector("#retry-image")?.addEventListener("click", () => {
    void recoverSingleFlow();
  });
  document.querySelector("#skip-lines")?.addEventListener("click", () => {
    if (phase === "prologue") enterScene();
    else {
      visitedModes.add("single");
      saveRealmHubState();
      phase = "complete";
      lineIndex = 0;
      render();
    }
  });
  document.querySelector("#advance-line")?.addEventListener("click", advanceIntertitle);
  document.querySelectorAll<HTMLElement>("[data-role]").forEach((button) => button.addEventListener("click", () => {
    const switcher = button.closest(".role-switcher");
    const switcherScroll = switcher?.querySelector("div")?.scrollLeft || 0;
    sceneEntryShown = true;
    scenePanPosition = undefined;
    activeRoleId = button.dataset.role || "";
    momentRevealed = false;
    choiceResult = "";
    pictureOnly = false;
    render();
    if (switcher) {
      const list = document.querySelector<HTMLElement>(".role-switcher > div");
      if (list) list.scrollLeft = switcherScroll;
      document.querySelector<HTMLButtonElement>('.role-switcher button[aria-pressed="true"]')?.focus({ preventScroll: true });
    }
  }));
  document.querySelector("#toggle-picture-only")?.addEventListener("click", () => {
    pictureOnly = !pictureOnly;
    render();
  });
  document.querySelector("#close-role-panel")?.addEventListener("click", () => {
    activeRoleId = "";
    momentRevealed = false;
    choiceResult = "";
    pictureOnly = false;
    render();
  });
  document.querySelector("#reveal-moment")?.addEventListener("click", () => {
    momentRevealed = true;
    render();
  });
  document.querySelector("#role-choice")?.addEventListener("click", () => {
    const activeRole = story.roles.find((role) => role.id === activeRoleId);
    choiceResult = activeRole?.choiceResult || "";
    render();
  });
  document.querySelector("#end-scene")?.addEventListener("click", () => {
    activeRoleId = "";
    momentRevealed = false;
    choiceResult = "";
    phase = "epilogue";
    lineIndex = 0;
    render();
  });
}

document.addEventListener("visibilitychange", () => {
  if (phase === "entry" && document.visibilityState === "visible") {
    window.clearTimeout(recentRefreshTimer); recentRefreshTimer = undefined; refreshHomeProgress();
  }
});
window.addEventListener("resize", () => {
  if (phase === "scene") render();
});


async function bootUiPreview(): Promise<void> {
  const { previewData } = await import("./ui-preview-data.ts");
  sourceResolution = previewData.resolution as SourceResolution;
  shlReference = previewData.reference as ShlReference;
  shlReferenceStatus = "ready";
  sourceResolutionStatus = "ready";
  sourceConfirmationStatus = uiPreviewPage === "source" ? "pending" : "confirmed";
  storyCompiled = true;
  storyCompileStatus = "ready";
  story = { ...hongmenStory, sourceResolution, officialReference: shlReference, imageUrl: artworkUrls.hongmen };
  currentQuery = story.query;
  organizingStep = organizingSteps.length - 1;
  shadowPlay = previewData.shadow as ShadowPackage;
  singleFlowStatus = "ready";
  shadowFlowStatus = "ready";
  bookFlowStatus = "ready";
  bookJobId = previewData.runId;
  bookCacheHit = true;
  bookRuleCount = previewData.ruleCount;
  bookArtifacts = previewData.artifacts as BookArtifact[];
  bookArtifactTotal = bookArtifacts.length;
  bookSourceQuotes = previewData.quotes;
  goldenExampleMode = true;
  orchestrationTaskId = goldenExampleTaskId;
  if (uiPreviewPage?.startsWith("waiting")) {
    generationStartedAt = Date.now() - 183000;
    shadowFlowStatus = uiPreviewPage === "waiting-failed" ? "error" : "loading";
    shadowConnection = uiPreviewPage === "waiting-disconnected" ? "reconnecting" : "connected";
    shadowFlowError = shadowFlowStatus === "error" ? "连接暂时中断，已完成内容已保留" : "";
    shadowAssetProgress = { schemaVersion:"1.0.0", stage:"generating", message:"正在制作人物皮影，已完成的布景可在卷中查看", roles:{completed:2,total:shadowPlay.roles.length}, backgrounds:{completed:1,total:3}, props:{completed:0,total:2}, motion:{completed:1,total:1}, arrivals:shadowPlay.roles.slice(0,2).map(role=>({id:role.id,kind:"role",label:role.name,fileName:"preview.png",previewUrl:role.skinUrl,origin:"generated-cache",arrivedAt:new Date().toISOString()})), storyPreview:{title:story.title,scenes:shadowPlay.scenes.map(scene=>({title:scene.title,plain:scene.plain}))},updatedAt:new Date().toISOString() };
    shadowPlay = undefined;
  }
  if (uiPreviewPage === "entry") phase = "entry";
  else if (uiPreviewPage === "source" || uiPreviewPage === "hub" || uiPreviewPage?.startsWith("waiting")) phase = "organizing";
  else if (uiPreviewPage === "scene" || uiPreviewPage === "role") { phase = "scene"; sceneEntryShown = true; activeRoleId = uiPreviewPage === "role" ? story.roles[0].id : ""; }
  else if (uiPreviewPage === "evidence") phase = "evidence";
  else if (uiPreviewPage === "complete") phase = "complete";
  else { phase = "organizing"; visitedModes.add("single"); visitedModes.add("shadow"); visitedModes.add("book"); returnPage = uiPreviewPage === "closing" ? 1 : 0; }
  const go = (page: string): void => { location.href = sceneUrl(`?ui-preview=${page}`); };
  // The review uses saved work and never starts AI jobs or writes session state.
  document.addEventListener("submit", (event) => { event.preventDefault(); event.stopImmediatePropagation(); go("source"); }, true);
  document.addEventListener("click", (event) => {
    const target = (event.target as Element | null)?.closest<HTMLElement>("button,a");
    if (!target) return;
    const pages: Record<string, string> = { "open-golden-example": "hub", "cancel": "entry", "reject-source": "entry", "confirm-source": "hub", "retry-source-reference": "source", "return-to-hub": "hub", "end-scene": "complete", "close-evidence": "hub", "complete-return-source": "closing", "unfold-again": "hub", "another-source": "entry" };
    const destination = pages[target.id] || (target.hasAttribute("data-open-evidence") ? "evidence" : target.hasAttribute("data-return-to-story") ? "hub" : "");
    if (destination) { event.preventDefault(); event.stopImmediatePropagation(); go(destination); return; }
    if (target.dataset.experience) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (target.dataset.experience === "single") go("scene");
      else if (target.dataset.experience === "shadow") location.href = sceneUrl("generated-shadowplays/9991f9b7c6d8806fd002d0a9/index.html");
      else location.href = suiteUrl(`compiler/play.html?run=${encodeURIComponent(bookJobId)}&returnTo=${encodeURIComponent(sceneUrl("?ui-preview=hub"))}`);
    }
  }, true);
  render();
}

if (uiPreviewPage) {
  void bootUiPreview();
} else {
  consumeReturnMarker();
  if (new URL(window.location.href).searchParams.get("view") === "evidence") {
    void bootEvidenceDossier();
  } else if (new URL(window.location.href).searchParams.get("example") === "golden") {
    render();
    void begin(goldenExampleQuery, { golden: true });
  } else if (!restoreRealmHubState()) {
    consumeCompletedRealm();
    render();
  }
}
requestAnimationFrame(() => requestAnimationFrame(releaseHubArrival));

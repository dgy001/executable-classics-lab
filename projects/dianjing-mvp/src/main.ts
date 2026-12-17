import "./style.css";
import type { AmbientEffect, HealthResult, ImageResult, QuestionResult, ScenePointResult, SceneReport } from "./types.ts";

const app = document.querySelector<HTMLDivElement>("#app")!;
const LONG_PRESS_MS = 1000;
const MOVE_CANCEL_PX = 10;
const DEVICE_NAME = "典籍穿越器";

type Frame = { image: ImageResult; visualContext: string; narration: string; enteredBy?: string };
type Point = { x: number; y: number; clientX: number; clientY: number };

let phase: "entry" | "developing" | "scene" = "entry";
let sourceText = "";
let scene: SceneReport | undefined;
let sceneProvisional = false;
let frames: Frame[] = [];
let frameIndex = 0;
let health: HealthResult | undefined;
let semanticRunning = false;
let imageRunning = false;
let pointRunning = false;
let questionRunning = false;
let status = "";
let failure = "";
let elapsed = 0;
let ticker: number | undefined;
let revision = 0;
let worldLine = "";
let lastUserLine = "";
let worldMemory: string[] = [];
let ambient: AmbientEffect = "none";
let touch: { x: number; y: number; label?: string } | undefined;
let explanation: { result: ScenePointResult; point: Point } | undefined;
let originalOpen = false;
let transition: "drill" | "up" | "fade" | "none" = "none";
let transitionOrigin: { x: number; y: number } | undefined;

let pressTimer: number | undefined;
let pressPointer: number | undefined;
let pressStart: { clientX: number; clientY: number } | undefined;
let pressPoint: Point | undefined;
let pressTriggered = false;
const activePointers = new Set<number>();

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]!);
}

function currentFrame(): Frame | undefined { return frames[frameIndex]; }
function currentImage(): ImageResult | undefined { return currentFrame()?.image; }
function isBusy(): boolean { return imageRunning || pointRunning || questionRunning; }

function startTicker(): void {
  elapsed = 0;
  if (ticker !== undefined) window.clearInterval(ticker);
  ticker = window.setInterval(() => {
    elapsed += 1;
    document.querySelectorAll<HTMLElement>("[data-elapsed]").forEach((node) => { node.textContent = `${elapsed}s`; });
    document.querySelectorAll<HTMLElement>("[data-relay-message]").forEach((node) => { node.textContent = relayMessage(); });
  }, 1000);
}

function stopTicker(): void {
  if (semanticRunning || imageRunning || pointRunning || questionRunning) return;
  if (ticker !== undefined) window.clearInterval(ticker);
  ticker = undefined;
}

function serviceCopy(): string {
  if (!health) return "正在连接真实生成服务";
  return health.semanticExtraction.configured && health.imageGeneration.configured
    ? `穿越器核心在线 · ${health.semanticExtraction.model} + image_generation`
    : "真实生成服务未完整配置";
}

function relayMessage(): string {
  if (failure) return "往返信道中断了。错误已经带回，请返回后重试。";
  if (phase === "developing") {
    if (scene && !currentImage()) return "故事坐标已经锁定。第一张现场照片正在沿天河返回。";
    if (!scene && currentImage()) return "第一张现场照片已先行送达。穿越器正在补齐故事译文。";
    if (elapsed < 7) return "正在读取你给出的典籍坐标……";
    if (elapsed < 18) return "消息已经离开此刻，正在穿过南天门。";
    if (elapsed < 34) return "穿越器正在向司籍星官借阅旧日光影。";
    return "影像已经启程，正沿天河返回你眼前。";
  }
  if (pointRunning) return elapsed < 10 ? "你的触点信号正在穿过南天门。" : "穿越器正在辨认你指向的旧时之物。";
  if (imageRunning && touch?.label) return `已锁定${touch.label}。近景照片正在沿天河返回。`;
  if (imageRunning) return "现场已经收到指令，一张更新后的照片正在返回。";
  if (questionRunning) return elapsed < 12 ? "你的消息正在穿过南天门。" : "穿越器正在听取现场回音。";
  return "往返信道稳定。";
}

function relayVisual(compact = false): string {
  return `<div class="relay ${compact ? "relay-compact" : ""}">
    <div class="relay-route" aria-hidden="true"><span>你</span><i></i><span>南天门</span><i></i><span>旧时现场</span><b></b></div>
    <p><em>${DEVICE_NAME}</em><span data-relay-message>${escapeHtml(relayMessage())}</span></p>
  </div>`;
}

function renderEntry(): string {
  return `<main class="entry">
    <div class="entry-mark"><span>典</span><b>${DEVICE_NAME}</b><em>TIANSHU RELAY · ONLINE</em></div>
    <section class="device-intro">
      <p>一件能观测典籍现场的顶尖造物</p>
      <h1>把旧时光，<br><b>拍给你看。</b></h1>
      <blockquote>“给我一个典故。我会越过时空，找到它发生的地方，再把沿途所见一张张送回来。”</blockquote>
    </section>
    <form id="enter-form" class="enter-form">
      <label for="idiom-input">你想去看哪段旧时光？</label>
      <div><input id="idiom-input" name="idiom" maxlength="30000" autocomplete="off" autofocus placeholder="输入典故或原文，例如：守株待兔" required><button>发送时空坐标 <span>→</span></button></div>
      <small>${escapeHtml(serviceCopy())}</small>
    </form>
    ${failure ? `<p class="entry-failure">${escapeHtml(failure)}</p>` : ""}
  </main>`;
}

function renderDeveloping(): string {
  return `<main class="developing">
    <button id="restart" class="quiet-back">← 返回</button>
    <section class="develop-console">
      <p>${DEVICE_NAME} · 往返信道</p>
      <h1>${escapeHtml(scene?.title || sourceText)}</h1>
      ${relayVisual()}
      ${scene ? `<blockquote><b>穿越器译文</b>${escapeHtml(scene.summary)}</blockquote>` : ""}
      <div class="develop-lines">
        <div class="develop-line"><i class="${scene ? "done" : "active"}"></i><span>${scene ? "故事坐标已经解读" : "正在解读典籍坐标"}</span></div>
        <div class="develop-line"><i class="${currentImage() ? "done" : "active"}"></i><span>${currentImage() ? "第一张现场照片已回传" : "正在取得第一张真实照片"}</span></div>
      </div>
      <small>${escapeHtml(status)} · 往返已用 <span data-elapsed>${elapsed}s</span></small>
      ${failure ? `<div class="develop-failure"><b>这次没有生成成功</b><span>${escapeHtml(failure)}</span><button id="restart">返回重试</button></div>` : ""}
    </section>
  </main>`;
}

function ambientMarkup(): string {
  const effects = new Set([...(scene?.ambientEffects || []), ambient]);
  return `${effects.has("rain") ? '<div class="weather rain"></div>' : ""}${effects.has("snow") ? '<div class="weather snow"></div>' : ""}${effects.has("wind") || effects.has("dust") ? '<div class="weather motes"></div>' : ""}<div class="paper-grain"></div><div class="scene-vignette"></div>`;
}

function pointCard(): string {
  if (!explanation) return "";
  const result = explanation.result;
  const evidence = result.sourceEvidence
    ? `“${escapeHtml(result.sourceEvidence)}”`
    : "原文没有直接说明，此处是穿越器依据语境完成的视觉补全。";
  return `<aside class="explain-card" style="--anchor-x:${(explanation.point.x * 100).toFixed(2)}%;--anchor-y:${(explanation.point.y * 100).toFixed(2)}%">
    <button id="close-explain" class="card-close" aria-label="关闭">×</button>
    <p>穿越器查到</p><h2>${escapeHtml(result.clickedObject)}</h2>
    <h3>白话解释</h3><div>${escapeHtml(result.plainExplanation)}</div>
    <h3>为什么这样画？</h3><div>${escapeHtml(result.whyDrawn)}</div>
    <h3>原文依据</h3><blockquote>${evidence}</blockquote>
    <button id="continue-enter" class="continue-button">继续了解 <span>→</span></button>
  </aside>`;
}

function originalSheet(): string {
  if (!originalOpen || !scene) return "";
  const source = scene.canonicalSource || sourceText;
  return `<aside class="original-sheet"><button id="close-original">×</button><p>穿越器检出的原典</p><h2>${escapeHtml(scene.title)}</h2><blockquote>${escapeHtml(source)}</blockquote><small>${escapeHtml(scene.canonicalAttribution || "")}<br>${escapeHtml(scene.disclosure)}</small></aside>`;
}

function renderScene(): string {
  const frame = currentFrame();
  if (!scene || !frame) return renderDeveloping();
  const title = frame.enteredBy ? `${scene.title} · ${frame.enteredBy}` : scene.title;
  const stageClass = ["scene-stage", isBusy() ? "busy" : "", imageRunning && touch?.label ? "focus-preview" : "", transition !== "none" ? `enter-${transition}` : ""].filter(Boolean).join(" ");
  const origin = transitionOrigin ? `${(transitionOrigin.x * 100).toFixed(2)}% ${(transitionOrigin.y * 100).toFixed(2)}%` : "50% 50%";
  const focusStyle = touch?.label ? `--focus-x:${touch.x.toFixed(2)}%;--focus-y:${touch.y.toFixed(2)}%;` : "";
  return `<main class="world ${ambient === "rain" ? "world-rain" : ""}">
    <section id="scene-stage" class="${stageClass}" style="transform-origin:${origin};${focusStyle}">
      <img id="scene-image" src="${escapeHtml(frame.image.imageUrl)}" alt="${escapeHtml(title)}" draggable="false">
      ${ambientMarkup()}
      <div class="photo-return"><span>天工镜像 · 现场观测</span><b>回传照片 ${String(frameIndex + 1).padStart(2, "0")}</b></div>
      ${touch ? `<div class="touch-mark" style="left:${touch.x}%;top:${touch.y}%"><i></i>${touch.label ? `<b>${escapeHtml(touch.label)}</b>` : ""}</div>` : ""}
    </section>
    <header class="world-top">
      <div>${frameIndex > 0 ? '<button id="go-back" aria-label="返回上一幕">←</button>' : '<button id="restart" aria-label="换一个典故">典</button>'}</div>
      <h1>${escapeHtml(title)}</h1>
      <button id="open-original">原文</button>
    </header>
    <section class="world-bottom">
      <div class="conversation">
        ${lastUserLine ? `<p class="user-line"><span>你</span>${escapeHtml(lastUserLine)}</p>` : ""}
        <p class="story-line"><span class="device-avatar">典</span><b>${DEVICE_NAME}<i>镜像观测员</i></b><em>${escapeHtml(pointRunning ? relayMessage() : worldLine || frame.narration || scene.summary)}</em></p>
      </div>
      <form id="world-form"><input id="world-input" maxlength="500" autocomplete="off" placeholder="问穿越器：这是什么故事？" ${questionRunning ? "disabled" : ""}><button aria-label="发送" ${questionRunning ? "disabled" : ""}>↑</button></form>
      <small>点画面，请它靠近 · 长按，请它查原典</small>
    </section>
    ${isBusy() || questionRunning ? `<div class="working">${relayVisual(true)}<span data-elapsed>${elapsed}s</span></div>` : ""}
    ${failure ? `<div class="scene-error">${escapeHtml(failure)}</div>` : ""}
    ${pointCard()}${originalSheet()}
  </main>`;
}

function render(): void {
  const focusedInput = document.activeElement?.id === "world-input";
  const draft = document.querySelector<HTMLInputElement>("#world-input")?.value || "";
  app.innerHTML = phase === "entry" ? renderEntry() : phase === "developing" ? renderDeveloping() : renderScene();
  bindEvents();
  if (focusedInput) {
    const input = document.querySelector<HTMLInputElement>("#world-input");
    if (input) { input.value = draft; input.focus(); }
  }
}

async function readNdjson<T>(response: Response, onProgress: (label: string) => void): Promise<T> {
  if (!response.ok) throw new Error(`真实服务返回 ${response.status}`);
  if (!response.body) return await response.json() as T;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: T | undefined;
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const message = JSON.parse(line) as { type?: string; label?: string; report?: T; error?: string };
      if (message.type === "progress" && message.label) onProgress(message.label);
      if (message.type === "error") throw new Error(message.error || "真实服务运行失败");
      if (message.type === "result") result = message.report;
    }
    if (done) break;
  }
  if (!result) throw new Error("真实服务没有返回结果");
  return result;
}

function showSceneWhenReady(): void {
  if (scene && currentImage()) {
    const entering = phase !== "scene";
    phase = "scene";
    if (entering) {
      worldLine = sceneProvisional
        ? "第一张真实照片先回来了。故事译文仍在南天门途中，但你现在就可以点画面、长按求证，或直接问我。"
        : currentFrame()?.narration || initialPhotoIntroduction(scene);
    }
    render();
  }
}

function initialPhotoIntroduction(report: SceneReport): string {
  const detail = report.narratorLine || report.summary;
  return /^(?:这就是|你要看的)/.test(detail)
    ? detail
    : `这就是你要看的「${report.title}」。${detail}`;
}

function pointPhotoIntroduction(result: ScenePointResult): string {
  return /^(?:这就是|你刚才指向的)/.test(result.responseLine)
    ? result.responseLine
    : `这就是你刚才指向的「${result.clickedObject}」。${result.responseLine}`;
}

function provisionalScene(text: string): SceneReport {
  return {
    schemaVersion: "1.0.0",
    requestId: `relay-${Date.now()}`,
    generatedAt: new Date().toISOString(),
    provider: "pending",
    model: "gpt-5.6-luna",
    sourceText: text,
    canonicalSource: text,
    canonicalAttribution: "",
    sourceBasis: "user-provided",
    title: text.slice(0, 80) || "未命名典籍现场",
    temporalLabel: "译文回传中",
    location: "由现场照片观测",
    season: "由现场照片观测",
    sceneKind: "historical",
    summary: `“${text.slice(0, 120)}”的第一张真实现场照片`,
    narratorLine: "第一张真实照片已经送达，故事译文仍在回传。",
    visualBrief: `用户输入的典故或原文：${text}`,
    characters: [],
    objects: [],
    hotspots: [],
    ambientEffects: ["none"],
    suggestedChanges: [],
    constraints: [],
    exclusions: [],
    disclosure: "典籍语义仍在真实服务处理中；当前只把用户输入本身作为直接证据。",
  };
}

async function preloadImage(url: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const loader = new Image();
    loader.onload = () => resolve();
    loader.onerror = () => reject(new Error("生成图无法读取"));
    loader.src = url;
  });
}

async function responseJson<T>(response: Response, serviceName: string): Promise<T> {
  const raw = await response.text();
  if (!raw.trim()) throw new Error(`${serviceName}返回了空响应，请重试`);
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(response.ok ? `${serviceName}返回格式无法读取` : `${serviceName}返回 ${response.status}`);
  }
}

async function requestImage(visualInstruction = "", focus?: { x: number; y: number }): Promise<ImageResult> {
  const visualContext = scene?.visualBrief || `典故：${sourceText}`;
  const parent = currentImage();
  const response = await fetch("/api/costume-generate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      assetType: "scene",
      scene: [visualContext, visualInstruction, `典故或原文：${sourceText}`].filter(Boolean).join("\n"),
      location: scene?.location || "由典故识别",
      character: scene?.characters.map((item) => `${item.label}：${item.action}`) || [],
      season: scene?.season || "由典故识别",
      direction: visualInstruction ? "scene-counterfactual" : "scene-faithful",
      references: [],
      constraints: [
        "中国古代册页或手卷感的横向单场景古画",
        "宋元院体工笔与水墨淡设色，细劲墨线，克制的石青石绿赭石色盘",
        "温润旧宣纸或绢本肌理，散点透视和平远构图",
        "一个连续空间，画面中不出现文字",
        "所有子场景必须保持同一画师、同一人物面容衣着、同一器物与同一地理",
      ],
      exclusions: ["展板", "拼贴", "多格漫画", "UI", "现代物品", "现代数字插画", "游戏原画", "3D 渲染", "西方油画", "电影写实截图"],
      ...(parent ? { parentImageId: parent.id, parentImageExtension: imageExtension(parent.imageUrl) } : {}),
      ...(focus ? { continuityClickXY: [focus.x, focus.y] } : {}),
    }),
  });
  const payload = await responseJson<ImageResult | { error?: string }>(response, "图片服务");
  if (!response.ok || !("schemaVersion" in payload)) throw new Error("error" in payload && payload.error ? payload.error : `图片服务返回 ${response.status}`);
  await preloadImage(payload.imageUrl);
  return payload;
}

async function enterWorld(text: string): Promise<void> {
  const requestRevision = ++revision;
  sourceText = text;
  scene = undefined;
  sceneProvisional = false;
  frames = [];
  frameIndex = 0;
  worldMemory = [];
  lastUserLine = `带我去看看「${text}」。`;
  ambient = "none";
  failure = "";
  semanticRunning = true;
  imageRunning = true;
  phase = "developing";
  status = "正在读取典籍坐标";
  startTicker();
  render();

  void (async () => {
    try {
      const response = await fetch("/api/script-audit", { method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" }, body: JSON.stringify({ experience: "cultural-scene", text }) });
      const report = await readNdjson<SceneReport>(response, (label) => { if (requestRevision === revision) { status = label; render(); } });
      if (requestRevision !== revision) return;
      const wasProvisional = sceneProvisional;
      scene = report;
      sceneProvisional = false;
      const introduction = initialPhotoIntroduction(report);
      if (frames[0]) frames[0] = { ...frames[0], narration: introduction };
      semanticRunning = false;
      status = imageRunning ? "故事坐标已锁定，等待照片回传" : "第一张照片已送达";
      const initialUserLine = `带我去看看「${sourceText}」。`;
      if (wasProvisional && currentImage() && !questionRunning && !pointRunning && lastUserLine === initialUserLine) {
        worldLine = introduction;
      }
      render(); showSceneWhenReady(); stopTicker();
    } catch (error) {
      if (requestRevision === revision) {
        semanticRunning = false;
        if (sceneProvisional && currentImage()) {
          failure = "";
          worldLine = "照片还在。故事译文这次没有穿过南天门；你仍可以点画面，长按时我会根据你的原文继续求证。";
        } else {
          failure = error instanceof Error ? error.message : "典故理解失败";
        }
        render(); stopTicker();
      }
    }
  })();

  void (async () => {
    try {
      status = "消息正在穿过南天门";
      const generated = await requestImage();
      if (requestRevision !== revision) return;
      if (!scene) {
        scene = provisionalScene(text);
        sceneProvisional = true;
      }
      frames = [{
        image: generated,
        visualContext: `典故 ${text} 的初始全景`,
        narration: sceneProvisional ? scene.narratorLine : initialPhotoIntroduction(scene),
      }];
      imageRunning = false;
      status = semanticRunning ? "照片已送达，正在补齐故事译文" : "第一张照片已送达";
      render(); showSceneWhenReady(); stopTicker();
    } catch (error) {
      if (requestRevision === revision) { imageRunning = false; failure = error instanceof Error ? error.message : "图片生成失败"; render(); stopTicker(); }
    }
  })();
}

function imageExtension(url: string): "png" | "jpg" | "webp" {
  const match = url.match(/\.(png|jpg|webp)(?:$|\?)/);
  return match?.[1] as "png" | "jpg" | "webp" || "png";
}

async function inspectPoint(action: "enter" | "explain", point: Point): Promise<ScenePointResult> {
  if (!scene || !currentImage()) throw new Error("现场尚未就绪");
  const response = await fetch("/api/script-audit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      experience: action === "enter" ? "cultural-scene-click" : "cultural-scene-explain",
      text: sourceText,
      x: point.x,
      y: point.y,
      imageId: currentImage()!.id,
      imageExtension: imageExtension(currentImage()!.imageUrl),
      scene: { ...scene, visualBrief: currentFrame()?.visualContext || scene.visualBrief, playState: { rememberedChanges: worldMemory } },
    }),
  });
  const payload = await responseJson<ScenePointResult | { error?: string }>(response, "视觉服务");
  if (!response.ok || !("schemaVersion" in payload)) throw new Error("error" in payload && payload.error ? payload.error : `视觉服务返回 ${response.status}`);
  return payload;
}

async function enterFromPoint(point: Point, known?: ScenePointResult): Promise<void> {
  if (isBusy()) return;
  failure = "";
  lastUserLine = "把我带到这里。";
  pointRunning = !known;
  status = known ? `正在请求${known.clickedObject}的近景` : "触点信号正在穿过南天门";
  touch = { x: point.x * 100, y: point.y * 100 };
  startTicker(); render();
  try {
    const result = known || await inspectPoint("enter", point);
    pointRunning = false;
    imageRunning = true;
    touch = { x: point.x * 100, y: point.y * 100, label: result.clickedObject };
    status = `${result.clickedObject}的近景照片正在返回`;
    render();
    const generated = await requestImage(result.nextSceneDescription, point);
    const introduction = pointPhotoIntroduction(result);
    frames = frames.slice(0, frameIndex + 1);
    frames.push({ image: generated, visualContext: result.nextSceneDescription, narration: introduction, enteredBy: result.clickedObject });
    frameIndex = frames.length - 1;
    imageRunning = false;
    touch = undefined;
    worldLine = introduction;
    transition = "drill";
    transitionOrigin = { x: point.x, y: point.y };
    render();
    window.setTimeout(() => { transition = "none"; transitionOrigin = undefined; render(); }, 620);
  } catch (error) {
    pointRunning = false; imageRunning = false; touch = undefined;
    failure = error instanceof Error ? error.message : "无法进入这个位置";
    render();
  } finally { stopTicker(); }
}

async function explainPoint(point: Point): Promise<void> {
  if (isBusy()) return;
  failure = "";
  lastUserLine = "这里是什么？请查原典。";
  pointRunning = true;
  status = "求证消息正在穿过南天门";
  touch = { x: point.x * 100, y: point.y * 100 };
  startTicker(); render();
  try {
    const result = await inspectPoint("explain", point);
    pointRunning = false;
    touch = undefined;
    explanation = { result, point };
    render();
  } catch (error) {
    pointRunning = false; touch = undefined;
    failure = error instanceof Error ? error.message : "无法解释这个位置";
    render();
  } finally { stopTicker(); }
}

function immediateAmbient(command: string): AmbientEffect {
  if (/雨|暴雨|下雨/.test(command)) return "rain";
  if (/雪|下雪/.test(command)) return "snow";
  if (/风|刮风/.test(command)) return "wind";
  if (/火|点燃|灯笼/.test(command)) return "fire";
  return "none";
}

async function commandWorld(command: string): Promise<void> {
  if (!scene || questionRunning) return;
  failure = "";
  const localEffect = immediateAmbient(command);
  if (localEffect !== "none") ambient = localEffect;
  lastUserLine = command;
  questionRunning = true;
  status = "你的消息正在穿过南天门";
  worldLine = localEffect === "rain" ? "收到。雨已经先一步落进画里，完整照片随后送达。" : "收到。我把你的话送往旧时现场。";
  startTicker(); render();
  try {
    const response = await fetch("/api/script-audit", {
      method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" },
      body: JSON.stringify({ experience: "cultural-scene-question", text: sourceText, question: command, scene: { ...scene, visualBrief: currentFrame()?.visualContext || scene.visualBrief, playState: { rememberedChanges: worldMemory } } }),
    });
    const answer = await readNdjson<QuestionResult>(response, (label) => { status = label; render(); });
    ambient = answer.ambientEffect === "none" ? ambient : answer.ambientEffect;
    worldLine = answer.answer;
    if (answer.stateChangeSummary) worldMemory = [...worldMemory, answer.stateChangeSummary].slice(-8);
    questionRunning = false;
    render();
    stopTicker();
    if (answer.requiresRedraw && !imageRunning) {
      imageRunning = true; status = "更新后的现场照片正在沿天河返回"; startTicker(); render();
      try {
        const generated = await requestImage(answer.visualInstruction || command);
        const introduction = /^(?:这就是|更新后的|变化后的)/.test(answer.answer)
          ? `更新后的照片回来了。${answer.answer}`
          : `更新后的照片回来了。这就是变化后的现场。${answer.answer}`;
        frames[frameIndex] = { ...currentFrame()!, image: generated, visualContext: `${currentFrame()!.visualContext}；${answer.visualInstruction || command}`, narration: introduction };
        worldLine = introduction;
        transition = "fade";
      } finally { imageRunning = false; render(); stopTicker(); }
    }
  } catch (error) {
    questionRunning = false;
    const message = error instanceof Error ? error.message : "世界回应失败";
    failure = "";
    worldLine = message.includes("时限")
      ? "南天门的回讯在时限内没有返回。现场照片还在，请再发一次，我会从这里继续。"
      : `南天门送回的信札没能译读（${message}）。现场照片还在，请再发一次，我会从这里继续。`;
    render(); stopTicker();
  }
}

function imagePoint(stage: HTMLElement, event: PointerEvent): Point | undefined {
  const image = stage.querySelector<HTMLImageElement>("#scene-image");
  if (!image?.naturalWidth || !image.naturalHeight) return undefined;
  const rect = stage.getBoundingClientRect();
  const scale = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  const left = rect.left + (rect.width - width) / 2;
  const top = rect.top + (rect.height - height) / 2;
  const x = (event.clientX - left) / width;
  const y = (event.clientY - top) / height;
  if (x < 0 || x > 1 || y < 0 || y > 1) return undefined;
  return { x, y, clientX: event.clientX, clientY: event.clientY };
}

function removePressIndicator(): void { document.querySelector(".press-indicator")?.remove(); }
function cancelPress(): void {
  if (pressTimer !== undefined) window.clearTimeout(pressTimer);
  pressTimer = undefined; pressPointer = undefined; pressStart = undefined; pressPoint = undefined;
  removePressIndicator();
}

function bindStage(stage: HTMLElement): void {
  stage.addEventListener("contextmenu", (event) => event.preventDefault());
  stage.addEventListener("pointerdown", (event) => {
    if (isBusy() || event.button !== 0) return;
    activePointers.add(event.pointerId);
    if (activePointers.size > 1) { cancelPress(); return; }
    const point = imagePoint(stage, event);
    if (!point) return;
    stage.setPointerCapture(event.pointerId);
    pressPointer = event.pointerId; pressStart = { clientX: event.clientX, clientY: event.clientY }; pressPoint = point; pressTriggered = false;
    const indicator = document.createElement("div");
    indicator.className = "press-indicator";
    indicator.style.left = `${point.x * 100}%`; indicator.style.top = `${point.y * 100}%`;
    indicator.innerHTML = '<svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="18"></circle></svg>';
    stage.append(indicator);
    pressTimer = window.setTimeout(() => {
      pressTriggered = true;
      const heldPoint = pressPoint;
      cancelPress();
      if (heldPoint) void explainPoint(heldPoint);
    }, LONG_PRESS_MS);
  });
  stage.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pressPointer || !pressStart) return;
    if (Math.hypot(event.clientX - pressStart.clientX, event.clientY - pressStart.clientY) > MOVE_CANCEL_PX) cancelPress();
  });
  stage.addEventListener("pointerup", (event) => {
    activePointers.delete(event.pointerId);
    if (event.pointerId !== pressPointer) return;
    const point = pressPoint;
    const wasLong = pressTriggered;
    cancelPress();
    if (!wasLong && point) void enterFromPoint(point);
  });
  stage.addEventListener("pointercancel", (event) => { activePointers.delete(event.pointerId); cancelPress(); });
  stage.addEventListener("pointerleave", () => { if (pressPointer !== undefined) cancelPress(); });
}

function restart(): void {
  revision += 1; cancelPress();
  semanticRunning = false; imageRunning = false; pointRunning = false; questionRunning = false;
  phase = "entry"; failure = ""; scene = undefined; sceneProvisional = false; frames = []; ambient = "none"; explanation = undefined; originalOpen = false;
  lastUserLine = "";
  stopTicker(); render();
}

function bindEvents(): void {
  document.querySelector<HTMLFormElement>("#enter-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget as HTMLFormElement).get("idiom");
    if (typeof value === "string" && value.trim()) void enterWorld(value.trim());
  });
  document.querySelectorAll("#restart").forEach((button) => button.addEventListener("click", restart));
  const stage = document.querySelector<HTMLElement>("#scene-stage");
  if (stage) bindStage(stage);
  document.querySelector("#go-back")?.addEventListener("click", () => {
    if (frameIndex <= 0 || isBusy()) return;
    frameIndex -= 1; worldLine = currentFrame()?.narration || `照片 ${frameIndex + 1} 已重新调出。${scene?.summary || ""}`; lastUserLine = "返回上一张照片。"; ambient = "none"; explanation = undefined; transition = "up"; render();
    window.setTimeout(() => { transition = "none"; render(); }, 420);
  });
  document.querySelector("#open-original")?.addEventListener("click", () => { originalOpen = true; render(); });
  document.querySelector("#close-original")?.addEventListener("click", () => { originalOpen = false; render(); });
  document.querySelector("#close-explain")?.addEventListener("click", () => { explanation = undefined; render(); });
  document.querySelector("#continue-enter")?.addEventListener("click", () => {
    const detail = explanation; explanation = undefined; render();
    if (detail) void enterFromPoint(detail.point, detail.result);
  });
  document.querySelector<HTMLFormElement>("#world-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.querySelector<HTMLInputElement>("#world-input");
    const value = input?.value.trim();
    if (!value) return;
    input!.value = ""; void commandWorld(value);
  });
}

async function checkHealth(): Promise<void> {
  try { const response = await fetch("/api/health"); health = response.ok ? await response.json() as HealthResult : undefined; } catch { health = undefined; }
  render();
}

render();
void checkHealth();

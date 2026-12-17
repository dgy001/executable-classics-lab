import "./style.css";
import { changeWorld, generateVisual, inspectPoint, understandAllusion } from "./api";
import type { AllusionPlan, VisionInteractionResult, WorldEffect, WorldFrame } from "./types";

const app = document.querySelector<HTMLDivElement>("#app")!;
const HOLD_MS = 680;
const MOVE_LIMIT = 10;

let plan: AllusionPlan | undefined;
let frames: WorldFrame[] = [];
let phase: "entry" | "loading" | "world" = "entry";
let busy: "enter" | "drill" | "explain" | "redraw" | null = null;
let status = "";
let effect: WorldEffect = "none";
let explanation: VisionInteractionResult | undefined;
let previewPoint: [number, number] | undefined;
let press: { pointerId: number; startX: number; startY: number; xy: [number, number]; timer: number; fired: boolean } | undefined;
let runId = 0;
let entryDraft = "";
let entryError = "";
let imageFailure = false;

const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]!);
const current = () => frames.at(-1);
const context = () => frames.map((frame) => `${frame.title}：${frame.context}`).join(" → ").slice(-2200);

function entryMarkup(): string {
  return `<main class="entry">
    <header class="brand"><span>典</span><b>入典</b></header>
    <section class="entry-copy"><p>AI 典籍剧场</p><h1>一念入画<br><em>万物可问</em></h1><small>输入一则典故，让它展开成可以进入的古画世界。</small></section>
    <form id="enter-form" class="entry-form"><input name="allusion" maxlength="120" autocomplete="off" autofocus required value="${escapeHtml(entryDraft)}" placeholder="输入一个典故，例如：守株待兔" /><button>进入典境 <span>→</span></button></form>
    ${entryError ? `<p class="entry-error" role="alert">${escapeHtml(entryError)} · 可以直接重试</p>` : ""}
    <footer>点击进入 · 长按了解 · 一句话改变世界</footer>
  </main>`;
}

function loadingMarkup(): string {
  return `<main class="loading-screen">
    <header class="brand"><span>典</span><b>入典</b></header>
    <section><i class="seal">${plan ? escapeHtml(plan.title.slice(0, 1)) : "典"}</i><p>${plan ? escapeHtml(plan.paraphrase) : "正在翻检典籍，寻找故事发生的那一刻……"}</p><div class="ink-loader"><i></i><i></i><i></i></div><small>${escapeHtml(status || "正在理解典故")}</small></section>
    <button id="reset">换一个典故</button>
  </main>`;
}

function effectMarkup(): string {
  return `${effect === "rain" ? '<div class="rain" aria-hidden="true"></div>' : ""}${effect === "snow" ? '<div class="snow" aria-hidden="true"></div>' : ""}${effect === "mist" ? '<div class="mist" aria-hidden="true"></div>' : ""}${effect === "wind" ? '<div class="wind" aria-hidden="true"></div>' : ""}<div class="paper-grain"></div>`;
}

function explanationMarkup(): string {
  if (!explanation) return "";
  if (explanation.model === "pending") return `<aside class="explain-card is-pending" role="dialog"><button id="close-explain" aria-label="关闭">×</button><small>正在辨认</small><h2>${escapeHtml(explanation.label)}</h2><p>${escapeHtml(explanation.explanation)}</p><div class="card-loader"><i></i><span>视觉模型正在核对原文</span></div></aside>`;
  const basis = explanation.evidenceBasis === "direct" ? "原文可证" : explanation.evidenceBasis === "inference" ? "合理推断" : "视觉补全";
  return `<aside class="explain-card" role="dialog"><button id="close-explain" aria-label="关闭">×</button><small>${basis}</small><h2>${escapeHtml(explanation.label)}</h2><p>${escapeHtml(explanation.explanation)}</p><h3>为什么这样画？</h3><p>${escapeHtml(explanation.whyDrawn)}</p><blockquote>“${escapeHtml(explanation.evidenceQuote)}”</blockquote></aside>`;
}

function worldMarkup(): string {
  const frame = current()!;
  const source = plan!;
  const origin = previewPoint ?? frame.origin ?? [0.5, 0.5];
  const movement = busy === "drill" ? "is-drilling" : busy === "redraw" ? "is-awakening" : "";
  return `<main class="world ${effect === "night" ? "is-night" : ""}">
    <section id="world-stage" class="world-stage ${movement}" style="--origin-x:${origin[0] * 100}%;--origin-y:${origin[1] * 100}%">
      <figure id="painting" class="painting"><img id="world-image" src="${escapeHtml(`${frame.visual.imageUrl}?v=${encodeURIComponent(frame.visual.generatedAt)}`)}" alt="《${escapeHtml(source.title)}》AI 生成古画场景" draggable="false" /></figure>
      ${imageFailure ? '<aside class="image-failure" role="alert"><p>这幅图没有正确载入，系统没有把它当成完成结果。</p><button id="retry-image">重新生成本幕</button></aside>' : ""}
      <div class="silk-edge left" aria-hidden="true"></div><div class="silk-edge right" aria-hidden="true"></div>
      ${effectMarkup()}<div class="vignette"></div>${previewPoint && busy === "drill" ? '<div class="ink-entry" aria-hidden="true"></div>' : ""}<div id="hold-ring" class="hold-ring" hidden></div>
      ${busy && busy !== "explain" ? `<div class="thinking"><i></i><span>${escapeHtml(status)}</span></div>` : ""}
    </section>
    <header class="world-header"><button id="${frames.length > 1 ? "go-back" : "reset"}" class="back">${frames.length > 1 ? "←" : "典"}</button><div><small>${escapeHtml([source.era, source.place].filter(Boolean).join(" · "))}</small><strong>${escapeHtml(frame.title)}</strong></div><button id="open-source" class="source-button">原文</button></header>
    <section class="world-copy"><p>${escapeHtml(frame.narration)}</p></section>
    <form id="world-form" class="world-form"><input id="world-input" maxlength="160" autocomplete="off" placeholder="对这个世界说点什么……" ${busy ? "disabled" : ""}/><button aria-label="发送" ${busy ? "disabled" : ""}>↑</button></form>
    <p class="gesture-hint">点击进入 · 长按了解</p>${explanationMarkup()}
    <dialog id="source-dialog"><button id="close-source">×</button><small>${escapeHtml(source.sourceLabel)}</small><h2>${escapeHtml(source.title)}</h2><blockquote>${escapeHtml(source.originalExcerpt)}</blockquote><p>${escapeHtml(source.paraphrase)}</p><footer>${escapeHtml(source.verificationNote)}</footer></dialog>
  </main>`;
}

function render(): void {
  const hadWorldFocus = document.activeElement?.id === "world-input";
  const draft = document.querySelector<HTMLInputElement>("#world-input")?.value ?? "";
  app.innerHTML = phase === "entry" ? entryMarkup() : phase === "loading" ? loadingMarkup() : worldMarkup();
  bind();
  if (hadWorldFocus) { const input = document.querySelector<HTMLInputElement>("#world-input"); if (input) { input.value = draft; input.focus(); } }
}

function bind(): void {
  document.querySelector<HTMLFormElement>("#enter-form")?.addEventListener("submit", (event) => { event.preventDefault(); const input = new FormData(event.currentTarget as HTMLFormElement).get("allusion")?.toString().trim(); if (input) { entryDraft = input; void enter(input); } });
  document.querySelectorAll<HTMLElement>("#reset").forEach((button) => button.addEventListener("click", reset));
  document.querySelector("#go-back")?.addEventListener("click", () => { if (busy || frames.length < 2) return; frames.pop(); explanation = undefined; previewPoint = undefined; effect = "none"; render(); });
  document.querySelector("#open-source")?.addEventListener("click", () => document.querySelector<HTMLDialogElement>("#source-dialog")?.showModal());
  document.querySelector("#close-source")?.addEventListener("click", () => document.querySelector<HTMLDialogElement>("#source-dialog")?.close());
  document.querySelector("#close-explain")?.addEventListener("click", () => { explanation = undefined; render(); });
  document.querySelector("#retry-image")?.addEventListener("click", () => { void retryCurrentImage(); });
  const stage = document.querySelector<HTMLElement>("#world-stage");
  stage?.addEventListener("pointerdown", pointerDown); stage?.addEventListener("pointermove", pointerMove); stage?.addEventListener("pointerup", pointerUp); stage?.addEventListener("pointercancel", cancelPress); stage?.addEventListener("pointerleave", (event) => { if ((event as PointerEvent).buttons) cancelPress(); }); stage?.addEventListener("contextmenu", (event) => event.preventDefault());
  document.querySelector<HTMLFormElement>("#world-form")?.addEventListener("submit", (event) => { event.preventDefault(); const input = document.querySelector<HTMLInputElement>("#world-input"); const command = input?.value.trim(); if (command) { input!.value = ""; void commandWorld(command); } });
  const worldImage = document.querySelector<HTMLImageElement>("#world-image");
  worldImage?.addEventListener("error", () => { if (!imageFailure) { imageFailure = true; render(); } });
}

async function enter(input: string): Promise<void> {
  const token = ++runId;
  entryDraft = input; entryError = ""; imageFailure = false;
  phase = "loading"; busy = "enter"; status = "典籍与古画同时展开 · 通常约 80 秒，繁忙时可到 3 分钟"; plan = undefined; frames = []; effect = "none"; explanation = undefined; previewPoint = undefined; render();
  try {
    const provisional = immediatePlan(input);
    const planPromise = understandAllusion(input).then((understood) => {
      if (token === runId) { plan = understood; status = "典籍已读完，古画仍在铺展 · 请继续停留在这一页"; render(); }
      return understood;
    }).catch(() => provisional);
    const visualPromise = generateVisual(provisional);
    const [understood, visual] = await Promise.all([planPromise, visualPromise]); if (token !== runId) return;
    plan = understood;
    frames = [{ visual, title: understood.title, narration: understood.openingLine || understood.paraphrase, context: understood.paraphrase }];
    phase = "world"; busy = null; render();
  } catch (error) { if (token !== runId) return; entryError = error instanceof Error ? error.message : "生成失败"; status = entryError; busy = null; phase = "entry"; render(); }
}

function pointerDown(event: PointerEvent): void {
  if (busy || event.button !== 0 || !current() || (event.target instanceof Element && event.target.closest("button, input, a"))) return;
  const stage = event.currentTarget as HTMLElement; const xy = imageCoordinates(event, stage);
  press = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, xy, fired: false, timer: window.setTimeout(() => { if (!press) return; const point = press.xy; press.fired = true; hideRing(); if (navigator.vibrate) navigator.vibrate(20); void explainPoint(point); }, HOLD_MS) };
  showRing(event.clientX, event.clientY, stage); try { stage.setPointerCapture(event.pointerId); } catch {}
}

function pointerMove(event: PointerEvent): void { if (press && press.pointerId === event.pointerId && Math.hypot(event.clientX - press.startX, event.clientY - press.startY) > MOVE_LIMIT) cancelPress(); }
function pointerUp(event: PointerEvent): void { if (!press || press.pointerId !== event.pointerId) return; const snapshot = press; window.clearTimeout(snapshot.timer); press = undefined; hideRing(); if (!snapshot.fired) void enterPoint(snapshot.xy); }
function cancelPress(): void { if (press) window.clearTimeout(press.timer); press = undefined; hideRing(); }

function imageCoordinates(event: PointerEvent, stage: HTMLElement): [number, number] {
  const image = stage.querySelector<HTMLImageElement>("#world-image");
  const rect = image?.getBoundingClientRect() ?? stage.getBoundingClientRect();
  return [clamp((event.clientX - rect.left) / rect.width), clamp((event.clientY - rect.top) / rect.height)];
}
const clamp = (value: number) => Math.max(0, Math.min(1, value));
function showRing(clientX: number, clientY: number, stage: HTMLElement): void { const ring = document.querySelector<HTMLElement>("#hold-ring"); if (!ring) return; const rect = stage.getBoundingClientRect(); ring.hidden = false; ring.style.left = `${clientX - rect.left}px`; ring.style.top = `${clientY - rect.top}px`; }
function hideRing(): void { const ring = document.querySelector<HTMLElement>("#hold-ring"); if (ring) ring.hidden = true; }

async function enterPoint(xy: [number, number]): Promise<void> {
  if (!plan || !current() || busy) return;
  const token = runId; const parent = current()!;
  busy = "drill"; status = "同时辨认并铺开下一幕 · 通常约 80 秒，繁忙时可到 3 分钟"; previewPoint = xy; explanation = undefined; render();
  try {
    const identifyPromise = inspectPoint({ imageUrl: parent.visual.imageUrl, x: xy[0], y: xy[1], kind: "enter", plan, context: context() });
    identifyPromise.then((result) => { if (token === runId) { status = `已辨认「${result.label}」，古画仍在铺展`; render(); } }).catch(() => undefined);
    const visualPromise = generateVisual(plan, [
      `从父画归一化坐标 [${xy[0].toFixed(4)}, ${xy[1].toFixed(4)}] 向内推近。`,
      "由图片模型直接观察该坐标下的真实对象或空间，以它为主体展开同一时刻的下一段画卷。",
      "坐标只用于定位，不得把数字、准星、光圈、标注或界面画进结果。",
    ].join(" "), parent.visual.imageUrl);
    const [result, visual] = await Promise.all([identifyPromise, visualPromise]);
    if (token !== runId) return;
    frames.push({ visual, title: result.label, narration: result.narration, context: result.nextScenePrompt, origin: xy });
    imageFailure = false;
  } catch (error) { window.alert(error instanceof Error ? error.message : "没有看清这个位置"); }
  finally { if (token === runId) { busy = null; previewPoint = undefined; render(); } }
}

async function explainPoint(xy: [number, number]): Promise<void> {
  if (!plan || !current() || busy) return;
  const token = runId; const frame = current()!;
  busy = "explain"; previewPoint = xy; explanation = { schemaVersion: "1.0.0", kind: "explain", label: "这里是什么？", narration: "", explanation: "正在辨认你长按的画中之物，通常约 20 秒。", whyDrawn: "", evidenceQuote: "", evidenceBasis: "visual-completion", nextScenePrompt: "", model: "pending" }; render();
  try { const result = await inspectPoint({ imageUrl: frame.visual.imageUrl, x: xy[0], y: xy[1], kind: "explain", plan, context: context() }); if (token === runId) explanation = result; }
  catch (error) { window.alert(error instanceof Error ? error.message : "没有看清这个位置"); explanation = undefined; }
  finally { if (token === runId) { busy = null; previewPoint = undefined; render(); } }
}

async function commandWorld(command: string): Promise<void> {
  if (!plan || !current() || busy) return;
  const token = runId; const frame = current()!; const immediate = immediateWorldChange(command);
  if (immediate.handled) {
    effect = immediate.effect; frame.narration = immediate.response; frame.context = `${frame.context}；${frame.narration}`; render(); return;
  }
  if (isWorldQuestion(command)) {
    busy = "drill"; status = "正在回答 · 通常约 20 秒"; render();
    try {
      const result = await changeWorld(command, plan, context());
      if (token === runId) { frame.narration = result.response; frame.context = `${frame.context}；${result.response}`; }
    } catch (error) { window.alert(error instanceof Error ? error.message : "世界没有听清"); }
    finally { if (token === runId) { busy = null; render(); } }
    return;
  }
  busy = "redraw"; status = "世界正在同时回应并重绘 · 通常约 80 秒，繁忙时可到 3 分钟"; render();
  try {
    const meaningPromise = changeWorld(command, plan, context());
    meaningPromise.then((result) => { if (token === runId) { status = result.requiresRedraw ? "变化已听懂，古画仍在重绘" : "变化已听懂"; render(); } }).catch(() => undefined);
    const visualPromise = generateVisual(plan, `用户对这个世界说：“${command}”。在同一幅古画、同一人物与同一地点中直接呈现这项变化；只改变命令涉及的内容。`, frame.visual.imageUrl);
    const [result, visual] = await Promise.all([meaningPromise, visualPromise]); if (token !== runId) return;
    if (result.effect !== "none") effect = result.effect;
    frame.narration = result.response; frame.context = `${frame.context}；${result.response}`;
    if (result.requiresRedraw) { frame.visual = visual; imageFailure = false; }
  } catch (error) { window.alert(error instanceof Error ? error.message : "世界没有听清"); }
  finally { if (token === runId) { busy = null; previewPoint = undefined; render(); } }
}

async function retryCurrentImage(): Promise<void> {
  if (!plan || !current() || busy) return;
  const token = runId;
  const frame = current()!;
  const previousFrame = frames.at(-2);
  busy = "redraw";
  status = "正在重新生成这一幕 · 通常约 80 秒，繁忙时可到 3 分钟";
  render();
  try {
    frame.visual = await generateVisual(plan, `重新生成当前一幕：${frame.context}。必须忠于典故《${plan.title}》，不得复用其他任务、其他国家或信息图画面。`, previousFrame?.visual.imageUrl ?? "");
    imageFailure = false;
  } catch {
    imageFailure = true;
  } finally {
    if (token === runId) { busy = null; render(); }
  }
}

function immediateWorldChange(command: string): { handled: boolean; effect: WorldEffect; response: string } {
  if (/停雨|雨停|天晴|放晴|别下雨|不要下雨/.test(command)) return { handled: true, effect: "none", response: "雨丝收住，旧绢上的天光重新亮了起来。" };
  if (/雨|下雨|暴雨|细雨/.test(command)) return { handled: true, effect: "rain", response: immediateResponse("rain") };
  if (/雪|下雪/.test(command)) return { handled: true, effect: "snow", response: immediateResponse("snow") };
  if (/风|刮风/.test(command)) return { handled: true, effect: "wind", response: immediateResponse("wind") };
  if (/白天|天亮|黎明/.test(command)) return { handled: true, effect: "none", response: "夜色褪去，田野重新显出旧绢般的暖光。" };
  if (/夜|天黑|晚上|月色/.test(command)) return { handled: true, effect: "night", response: immediateResponse("night") };
  if (/散雾|雾散|不要雾/.test(command)) return { handled: true, effect: "none", response: "云烟散开，远处的田埂和山色重新显露。" };
  if (/雾|云烟/.test(command)) return { handled: true, effect: "mist", response: immediateResponse("mist") };
  return { handled: false, effect: "none", response: "" };
}
function isWorldQuestion(command: string): boolean { return /[?？]|为什么|为何|是什么|是谁|哪里|何处|何时|怎么|如何|告诉我|解释|了解/.test(command); }
function immediateResponse(value: WorldEffect): string { return ({ rain: "雨从绢上落进田野，画中人仍在故事里。", snow: "细雪落下，天地渐白。", wind: "风穿过衣袂与草木，画卷轻轻活了起来。", night: "天色沉入夜幕，古画只余微光。", mist: "云烟漫入远景，山野若隐若现。", none: "" } as Record<WorldEffect, string>)[value]; }

function reset(): void { ++runId; cancelPress(); plan = undefined; frames = []; phase = "entry"; busy = null; status = ""; effect = "none"; explanation = undefined; previewPoint = undefined; entryDraft = ""; entryError = ""; imageFailure = false; render(); }

function immediatePlan(input: string): AllusionPlan {
  return {
    title: input,
    sourceLabel: "出处正在由 Luna 核对",
    originalExcerpt: "原文正在核对；画面生成不等待这一步完成。",
    paraphrase: `正在把“${input}”展开为一幅可进入的古画。`,
    openingLine: `《${input}》的故事正在画卷中展开。`,
    visualBrief: `准确呈现中国典故“${input}”最广为人知、最具因果关系的关键一刻。关键人物、关键物件与环境必须同时可辨，并保留可继续进入的前中后景。`,
    era: "时代由典故语境确定",
    place: "典故发生之地",
    characters: ["典故中的核心人物"],
    constraints: ["人物、器物与环境必须服从该典故的通行语境，不凭空改写故事关系。"],
    exclusions: ["与典故无关的人物、器物和奇观。"],
    verificationNote: "画面与出处核对并行执行；出处以 Luna 最终返回为准。",
  };
}

render();

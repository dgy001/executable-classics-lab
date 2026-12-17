import "./style.css";
import { compiledMeta, initialHotspots, sourceText, type Hotspot } from "./data.ts";

interface Health {
  semanticExtraction?: { configured: boolean; model: string };
  imageGeneration?: { configured: boolean; model: string };
}

interface GeneratedImage {
  schemaVersion: "1.0.0";
  imageUrl: string;
  model: string;
  cached: boolean;
}

type Tab = "original" | "plain" | "culture" | "source";

const app = document.querySelector<HTMLDivElement>("#app")!;

const chapters = [
  { label: "巴陵", at: 0 }, { label: "洞庭", at: .2 }, { label: "迁客", at: .36 },
  { label: "阴雨", at: .5 }, { label: "景明", at: .7 }, { label: "仁心", at: .91 },
];

let hotspots = structuredClone(initialHotspots);
let introOpen = true;
let drawerOpen = false;
let active: Hotspot | undefined;
let tab: Tab = "original";
let savedScroll = 0;
let dragging = false;
let dragStart = 0;
let scrollStart = 0;
let frame = 0;
let health: Health | undefined;
let serviceMessage = "正在连接编卷服务…";
let compiling = false;
let generating = false;
let generated: GeneratedImage | undefined;

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

function ambient(): string {
  return `<div class="ink-wash"></div><div class="water-light water-a"></div><div class="water-light water-b"></div>
    <div class="rain"></div><div class="storm-mist"></div><div class="smoke smoke-a"></div><div class="smoke smoke-b"></div>
    <svg class="birds birds-a" viewBox="0 0 150 50" aria-hidden="true"><path d="M3 30q12-16 24 0q12-16 24 0M68 18q9-12 18 0q9-12 18 0M111 35q8-10 16 0q8-10 16 0"/></svg>
    <svg class="birds birds-b" viewBox="0 0 110 40" aria-hidden="true"><path d="M2 25q10-13 20 0q10-13 20 0M56 14q8-10 16 0q8-10 16 0"/></svg>
    <div class="boat"><svg viewBox="0 0 120 45"><path d="M15 26h88L89 38H30z"/><path d="M52 25V3M53 5l34 18H55z"/></svg></div>
    <div class="grain"></div>`;
}

function hotspot(item: Hotspot, index: number): string {
  return `<button class="hotspot ${active?.id === item.id ? "active" : ""}" style="--x:${item.x}%;--y:${item.y}%;--delay:${index * .2}s" data-hotspot="${escapeHtml(item.id)}" aria-label="打开${escapeHtml(item.title)}的考据卡"><i></i><em></em><b>${escapeHtml(item.title)}</b></button>`;
}

function card(): string {
  if (!active) return "";
  const content: Record<Tab, string> = {
    original: `<blockquote>${escapeHtml(active.original)}</blockquote>`,
    plain: `<p>${escapeHtml(active.plain)}</p>`,
    culture: `<p>${escapeHtml(active.culture)}</p>`,
    source: `<div class="proof"><span>数据出处</span><strong>${escapeHtml(active.source)}</strong><small>内容在发布前预编译并固化，打开卡片时不会临时请求 AI。</small></div>`,
  };
  const tabs: Array<[Tab, string]> = [["original", "原文"], ["plain", "白话"], ["culture", "文化"], ["source", "出处"]];
  return `<aside class="knowledge-card" role="dialog" aria-label="${escapeHtml(active.title)}考据卡">
    <button class="card-close" id="card-close" aria-label="关闭">×</button><p class="eyebrow">${escapeHtml(active.chapter)}</p><h2>${escapeHtml(active.title)}</h2>
    <div class="tabs" role="tablist">${tabs.map(([id, label]) => `<button role="tab" aria-selected="${tab === id}" data-tab="${id}">${label}</button>`).join("")}</div>
    <div class="card-body">${content[tab]}</div><footer><span>${String(hotspots.findIndex((item) => item.id === active?.id) + 1).padStart(2, "0")}</span> / ${String(hotspots.length).padStart(2, "0")}</footer>
  </aside>`;
}

function drawer(): string {
  if (!drawerOpen) return "";
  const textModel = health?.semanticExtraction?.model || compiledMeta.model;
  const imageModel = health?.imageGeneration?.model || "gpt-5.6-luna · Codex imagegen";
  return `<div class="scrim" id="scrim"></div><aside class="drawer">
    <header><div><p>河岳文心 · 第一卷</p><h2>岳阳楼记</h2><span>范仲淹 · 北宋</span></div><button id="drawer-close" aria-label="关闭">×</button></header>
    <div class="drawer-scroll"><p class="curator-note">${escapeHtml(compiledMeta.note)}</p><article>${sourceText.split("\n\n").map((p) => `<p>${escapeHtml(p)}</p>`).join("")}</article>
      <section class="record"><h3>编卷记录</h3><dl><div><dt>文字预编译</dt><dd>${escapeHtml(textModel)}</dd></div><div><dt>主视觉</dt><dd>${escapeHtml(imageModel)}</dd></div><div><dt>互动动画</dt><dd>本地程序驱动</dd></div></dl>
        <div class="record-actions"><button id="recompile" ${compiling ? "disabled" : ""}>${compiling ? "正在重编…" : "重新预编译文字"}</button><button id="generate" ${generating ? "disabled" : ""}>${generating ? "正在生成…" : "生成新母卷草图"}</button></div>
        <p class="service" aria-live="polite">${escapeHtml(serviceMessage)}</p>
        ${generated ? `<figure><img src="${escapeHtml(generated.imageUrl)}" alt="新生成的母卷草图"><figcaption>${escapeHtml(generated.model)} · ${generated.cached ? "缓存结果" : "新生成"}</figcaption></figure>` : ""}
      </section>
    </div></aside>`;
}

function intro(): string {
  if (!introOpen) return "";
  return `<section class="intro"><div class="seal"><span>观</span><span>澜</span></div><div class="intro-copy"><p>一幅可游历的文章</p><h1>岳阳楼记</h1><p class="author">范仲淹 · 庆历六年</p><button id="enter"><span>展卷</span><i>→</i></button><small>横向拖动 · 触点考据 · 程序动画</small></div><div class="intro-note">从“览物之情”<br>走向“先忧后乐”</div></section>`;
}

function render(): void {
  const existingPort = document.querySelector<HTMLElement>("#scrollport");
  if (existingPort) savedScroll = existingPort.scrollLeft;
  app.innerHTML = `<main class="experience ${introOpen ? "intro-open" : ""}">
    <header class="topbar"><button class="brand" id="brand"><span>观澜</span><small>SCROLL / 01</small></button><div class="chapter"><span id="chapter-no">01</span><p id="chapter-name">巴陵</p></div><button class="source-open" id="source-open"><span>原文与编卷</span><i></i></button></header>
    <div class="progress"><i id="progress"></i></div>
    <section class="scrollport" id="scrollport" tabindex="0" aria-label="《岳阳楼记》互动长卷">
      <div class="world" id="world"><img class="master" src="/assets/yueyang-scroll-master.png" alt="岳阳楼与洞庭湖的连续长卷" draggable="false">${ambient()}
        <div class="inscription inscription-a"><p>洞庭天下水</p><span>岳阳天下楼</span></div><div class="inscription inscription-b"><p>阴风怒号</p><span>浊浪排空</span></div><div class="inscription inscription-c"><p>浮光跃金</p><span>静影沉璧</span></div>
        ${hotspots.map(hotspot).join("")}
      </div>
    </section>
    <nav class="chapter-nav" aria-label="长卷章节">${chapters.map((item, i) => `<button data-chapter="${item.at}" class="${i === 0 ? "current" : ""}"><i></i><span>${item.label}</span></button>`).join("")}</nav>
    <div class="drag-hint">← 拖动画卷 →</div>${card()}${drawer()}${intro()}
  </main>`;
  bind();
  const port = document.querySelector<HTMLElement>("#scrollport");
  if (port) port.scrollLeft = savedScroll;
  requestAnimationFrame(updateScroll);
}

function bind(): void {
  const port = document.querySelector<HTMLElement>("#scrollport");
  if (!port) return;
  port.addEventListener("scroll", scheduleUpdate, { passive: true });
  port.addEventListener("wheel", (event) => { if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) { event.preventDefault(); port.scrollLeft += event.deltaY; } }, { passive: false });
  port.addEventListener("pointerdown", (event) => {
    if ((event.target as Element).closest("button")) return;
    dragging = true; dragStart = event.clientX; scrollStart = port.scrollLeft; port.classList.add("dragging"); port.setPointerCapture(event.pointerId);
  });
  port.addEventListener("pointermove", (event) => { if (dragging) port.scrollLeft = scrollStart - (event.clientX - dragStart) * 1.12; });
  port.addEventListener("pointerup", () => { dragging = false; port.classList.remove("dragging"); });
  port.addEventListener("pointercancel", () => { dragging = false; port.classList.remove("dragging"); });

  document.querySelector("#enter")?.addEventListener("click", () => { introOpen = false; render(); document.querySelector<HTMLElement>("#scrollport")?.focus({ preventScroll: true }); });
  document.querySelector("#brand")?.addEventListener("click", () => {
    port.scrollLeft = 0;
    savedScroll = 0;
    introOpen = true;
    active = undefined;
    render();
  });
  document.querySelector("#source-open")?.addEventListener("click", () => { drawerOpen = true; render(); });
  document.querySelector("#drawer-close")?.addEventListener("click", () => { drawerOpen = false; render(); });
  document.querySelector("#scrim")?.addEventListener("click", () => { drawerOpen = false; render(); });
  document.querySelector("#card-close")?.addEventListener("click", () => { active = undefined; render(); });
  document.querySelectorAll<HTMLButtonElement>("[data-hotspot]").forEach((button) => button.addEventListener("click", () => { active = hotspots.find((item) => item.id === button.dataset.hotspot); tab = "original"; render(); }));
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((button) => button.addEventListener("click", () => { tab = button.dataset.tab as Tab; render(); }));
  document.querySelectorAll<HTMLButtonElement>("[data-chapter]").forEach((button) => button.addEventListener("click", () => port.scrollTo({ left: Number(button.dataset.chapter) * (port.scrollWidth - port.clientWidth), behavior: "smooth" })));
  document.querySelector("#recompile")?.addEventListener("click", () => void recompile());
  document.querySelector("#generate")?.addEventListener("click", () => void generateDraft());
}

function scheduleUpdate(): void {
  if (frame) return;
  frame = requestAnimationFrame(() => { frame = 0; updateScroll(); });
}

function updateScroll(): void {
  const port = document.querySelector<HTMLElement>("#scrollport");
  const world = document.querySelector<HTMLElement>("#world");
  if (!port || !world) return;
  savedScroll = port.scrollLeft;
  const value = port.scrollLeft / Math.max(1, port.scrollWidth - port.clientWidth);
  document.querySelector<HTMLElement>("#progress")?.style.setProperty("width", `${value * 100}%`);
  world.style.setProperty("--near", `${value * -110}px`);
  world.style.setProperty("--far", `${value * -42}px`);
  let current = 0;
  chapters.forEach((chapter, index) => { if (value >= chapter.at - .055) current = index; });
  const no = document.querySelector<HTMLElement>("#chapter-no");
  const name = document.querySelector<HTMLElement>("#chapter-name");
  if (no) no.textContent = String(current + 1).padStart(2, "0");
  if (name) name.textContent = chapters[current]?.label || "";
  document.querySelectorAll<HTMLButtonElement>("[data-chapter]").forEach((button, index) => button.classList.toggle("current", index === current));
}

async function json<T>(response: Response, label: string): Promise<T> {
  const raw = await response.text();
  let value: T | { error?: string };
  try { value = JSON.parse(raw) as T | { error?: string }; } catch { throw new Error(`${label}返回无法读取`); }
  if (!response.ok) throw new Error((value as { error?: string }).error || `${label}返回 ${response.status}`);
  return value as T;
}

function textSchema(): Record<string, unknown> {
  const item = { type: "object", properties: { id: { type: "string" }, title: { type: "string" }, original: { type: "string" }, plain: { type: "string" }, culture: { type: "string" }, source: { type: "string" } }, required: ["id", "title", "original", "plain", "culture", "source"], additionalProperties: false };
  return { type: "object", properties: { title: { type: "string" }, note: { type: "string" }, hotspots: { type: "array", minItems: 6, maxItems: 6, items: item } }, required: ["title", "note", "hotspots"], additionalProperties: false };
}

async function recompile(): Promise<void> {
  if (compiling) return;
  compiling = true; serviceMessage = "gpt-5.6-luna 正在重编六个文化触点…"; render();
  try {
    const task = `${sourceText}\n\n任务：为互动长卷依次预编岳阳楼、洞庭湖、迁客骚人、淫雨、岸芷汀兰、古仁人之心六个热点。原文必须逐字来自输入；source固定写“范仲淹《岳阳楼记》”。`;
    const result = await json<{ output: { hotspots: Array<Omit<Hotspot, "x" | "y" | "chapter">> }; model: string }>(await fetch("/api/script-audit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: task, experience: "flipbook-json", schemaName: "yueyang_scroll", schema: textSchema() }) }), "文字预编译");
    hotspots = result.output.hotspots.map((item, index) => ({ ...hotspots[index]!, ...item }));
    serviceMessage = `文字已重编并固化 · ${result.model}`;
  } catch (error) { serviceMessage = error instanceof Error ? error.message : "文字预编译失败"; }
  finally { compiling = false; render(); }
}

async function generateDraft(): Promise<void> {
  if (generating) return;
  generating = true; serviceMessage = "Codex image_generation 正在生成新母卷草图…"; render();
  try {
    generated = await json<GeneratedImage>(await fetch("/api/costume-generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
      assetType: "scene", scene: `《岳阳楼记》互动长卷母图。${compiledMeta.note}\n${sourceText}`, location: "北宋巴陵郡岳阳楼与洞庭湖", character: ["登楼远眺的迁客骚人", "湖上渔人与商旅"], season: "阴雨至春和景明", direction: "scene-faithful", references: [], constraints: ["中国古代手卷的横向连续空间", "宋代工笔与水墨淡设色", "散点透视与绢本肌理", "画面不出现文字"], exclusions: ["展板", "拼贴", "多格漫画", "UI", "现代物品", "3D渲染"]
    }) }), "图片生成");
    serviceMessage = `新母卷草图已生成 · ${generated.model}`;
  } catch (error) { serviceMessage = error instanceof Error ? error.message : "图片生成失败"; }
  finally { generating = false; render(); }
}

async function loadHealth(): Promise<void> {
  try {
    health = await json<Health>(await fetch("/api/health"), "编卷服务");
    serviceMessage = health.semanticExtraction?.configured && health.imageGeneration?.configured ? "文字与图片编卷服务已连接" : "部分编卷服务未配置";
    if (drawerOpen) render();
  } catch { serviceMessage = "发布卷可离线游历，在线重编服务未连接"; }
}

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { if (drawerOpen) drawerOpen = false; else active = undefined; render(); return; }
  const port = document.querySelector<HTMLElement>("#scrollport");
  if (port && (event.key === "ArrowLeft" || event.key === "ArrowRight")) port.scrollBy({ left: (event.key === "ArrowRight" ? 1 : -1) * port.clientWidth * .4, behavior: "smooth" });
});

render();
void loadHealth();

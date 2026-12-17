import "./style.css";
import { shlEvidence } from "./evidence.ts";
import { SceneEngine } from "./scene-engine.ts";
import { SemanticMap } from "./semantic-map.ts";
import { yueyangWorld, type EvidenceItem, type Passage, type SceneRegion, type SceneState } from "./world.ts";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("应用容器不存在");

const stateLabels: Record<SceneState, string> = {
  vast: "浩浩汤汤",
  storm: "阴风怒号",
  clear: "春和景明",
  birds: "沙鸥翔集",
  night: "皓月千里",
  mist: "薄雾横江",
  wind: "长风过湖",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

function evidenceMarkup(item: EvidenceItem): string {
  const link = item.uri
    ? `<a class="evidence-link" href="${escapeHtml(item.uri)}" target="_blank" rel="noreferrer">稳定 URI <span>↗</span></a>`
    : "";
  return `<article class="evidence-item" data-kind="${item.kind}">
    <header><span>${escapeHtml(item.label)}</span>${link}</header>
    <p>${item.kind === "primary_text" ? `“${escapeHtml(item.text)}”` : escapeHtml(item.text)}</p>
    <small>${escapeHtml(item.source)}${item.locator ? ` · ${escapeHtml(item.locator)}` : ""}</small>
  </article>`;
}

app.innerHTML = `
  <div class="loading-veil" aria-hidden="true"><i></i><span>展卷</span></div>
  <main id="entry" class="entry" aria-label="典境首页">
    <div class="entry-backdrop" aria-hidden="true"></div>
    <div class="entry-grain" aria-hidden="true"></div>
    <header class="entry-brand"><span class="seal">典</span><b>典境</b><small>DIANJING</small></header>
    <section class="entry-copy">
      <p class="eyebrow">一篇典籍 · 一幅真正能玩的活画</p>
      <div class="entry-rule" aria-hidden="true"></div>
      <h1>岳阳楼记</h1>
      <p class="attribution">北宋 · 范仲淹</p>
      <p class="entry-intro">不要读懂它。<br>先让它发生在眼前。</p>
      <button id="enter-world" class="enter-button" type="button"><span>入境</span><i aria-hidden="true">↗</i></button>
      <p class="entry-note"><span></span>已核验上图馆藏 · 艺术加工明示</p>
    </section>
    <p class="entry-sidecopy" aria-hidden="true">先天下之忧而忧<br>后天下之乐而乐</p>
  </main>

  <main id="world" class="world" aria-label="岳阳楼记互动场景" aria-hidden="true">
    <div id="painting" class="painting" data-state="vast">
      <img class="base-painting" src="${yueyangWorld.image}" alt="岳阳楼与洞庭湖古画场景" draggable="false">
      <div class="cloud cloud-a" aria-hidden="true"></div><div class="cloud cloud-b" aria-hidden="true"></div>
      <div class="storm-bank" aria-hidden="true"></div><div class="mist-layer" aria-hidden="true"></div>
      <div class="sun-wash" aria-hidden="true"></div><div class="moon" aria-hidden="true"></div>
      <div class="moon-path" aria-hidden="true"></div><div class="lightning" aria-hidden="true"></div>
      <div class="boat-ripple" aria-hidden="true"></div>
      <canvas id="scene-canvas" class="scene-canvas" aria-hidden="true"></canvas>
      <button id="scene-hit-area" class="scene-hit-area" aria-label="点击画面中的任意位置了解这一处"></button>
      <div id="click-ripple" class="click-ripple" aria-hidden="true"></div><div class="scene-grain" aria-hidden="true"></div>
    </div>

    <header class="world-header">
      <button id="leave-world" class="mark-button" type="button" aria-label="返回首页"><span>典</span></button>
      <div class="world-title"><small>${yueyangWorld.dynasty} · ${yueyangWorld.author}</small><strong>《${yueyangWorld.title}》</strong></div>
      <div class="header-actions"><span class="art-mark">艺术复原</span><button id="open-score" class="text-button" type="button">证据簿</button></div>
    </header>
    <div id="mood-label" class="mood-label" aria-live="polite"><i></i><span>${stateLabels.vast}</span></div>
    <div id="scene-hint" class="scene-hint"><span>轻点画中任意一处</span></div>

    <aside id="lore-card" class="lore-card" aria-hidden="true" aria-live="polite">
      <button id="close-lore" class="close-button" type="button" aria-label="关闭">×</button>
      <p class="lore-category">你点中了 · <span></span></p><h2></h2>
      <div class="lore-evidence"></div>
      <section class="lore-reading"><p>文学解读</p><div></div></section>
      <section class="art-disclosure"><p>艺术加工</p><div></div></section>
    </aside>

    <section id="source-ribbon" class="source-ribbon" aria-label="拨动《岳阳楼记》原文改变场景">
      <div class="source-heading"><span>原文</span><p><i aria-hidden="true"></i>以指尖拨过一句</p></div>
      <div class="passages">
        ${yueyangWorld.passages.map((passage, index) => `<button class="passage ${index === 0 ? "is-active" : ""}" type="button" data-passage="${passage.id}" data-state="${passage.state}"><span>${passage.text}</span><small>${passage.shortLabel}</small></button>`).join("")}
      </div>
      <p id="reading" class="reading">${yueyangWorld.passages[0].reading}</p>
    </section>

    <div id="weather-control" class="weather-control">
      <button id="weather-toggle" class="weather-toggle" type="button" aria-expanded="false" aria-label="展开天候盘"><span>天候</span><i></i></button>
      <div class="weather-options" aria-label="选择天候">
        <button type="button" data-weather="clear"><b>晴</b><span>春和</span></button>
        <button type="button" data-weather="storm"><b>雨</b><span>怒号</span></button>
        <button type="button" data-weather="mist"><b>雾</b><span>长烟</span></button>
        <button type="button" data-weather="night"><b>夜</b><span>皓月</span></button>
        <button type="button" data-weather="wind"><b>风</b><span>排空</span></button>
      </div>
    </div>

    <aside id="score-panel" class="score-panel" aria-hidden="true">
      <button id="close-score" class="close-button" type="button" aria-label="关闭">×</button>
      <p class="score-kicker">PROVENANCE BOOK · 01</p><h2>证据簿</h2>
      <p class="score-lead">先呈现可以回查的证据，再给文学解读；所有超出证据边界的视觉内容，明确标为艺术加工。</p>
      <div class="evidence-key" aria-label="证据类型">
        <span data-kind="primary_text">原文证据</span><span data-kind="shl_catalog">上图馆藏</span><span data-kind="artistic">艺术加工</span>
      </div>
      <section class="catalog-record">
        <p>上海图书馆开放数据 · 古籍普查目录</p>
        <h3>《${shlEvidence.instance.title}》</h3>
        <strong>${shlEvidence.instance.edition}</strong>
        <dl>
          <div><dt>责任说明</dt><dd>${shlEvidence.instance.responsibility}</dd></div>
          <div><dt>形制</dt><dd>${shlEvidence.instance.extent}</dd></div>
          <div><dt>馆藏定位</dt><dd>${shlEvidence.instance.heldBy} · ${shlEvidence.instance.shelfMark}</dd></div>
          <div><dt>数据抓取</dt><dd>${shlEvidence.retrievedDate}</dd></div>
        </dl>
        <a href="${shlEvidence.work.uri}" target="_blank" rel="noreferrer">作品稳定 URI <span>↗</span></a>
        <a href="/data/evidence/shl-yueyanglouji-2026-08-27.json" target="_blank" rel="noreferrer">机器可读证据清单 <span>↗</span></a>
      </section>
      <section class="claim-boundary"><p>证据边界</p><div>${shlEvidence.boundary}</div></section>
      <h3 class="compile-heading">这一境如何编目</h3>
      <ol class="compile-flow">
        <li><span>01</span><div><b>先绑定证据</b><small>原文片段、馆藏 URI、版本与索书号</small></div></li>
        <li><span>02</span><div><b>再写解读</b><small>不把文学理解冒充原文事实</small></div></li>
        <li><span>03</span><div><b>最后做画</b><small>造型、位置、动效逐项披露艺术加工</small></div></li>
      </ol>
      <div class="package-stats"><span><b>2</b>版本实例</span><span><b>${yueyangWorld.regions.length}</b>语义区域</span><span><b>0</b>运行时请求</span></div>
      <p class="future-note">下一阶段：AI 只生成带来源字段的世界包草稿；没有证据 URI 或原文定位的断言不能自动升级为事实。</p>
    </aside>
    <div id="scrim" class="scrim" aria-hidden="true"></div>
  </main>
`;

function required<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`找不到界面元素：${selector}`);
  return element;
}

const entry = required<HTMLElement>("#entry");
const world = required<HTMLElement>("#world");
const painting = required<HTMLElement>("#painting");
const hitArea = required<HTMLButtonElement>("#scene-hit-area");
const loreCard = required<HTMLElement>("#lore-card");
const sourceRibbon = required<HTMLElement>("#source-ribbon");
const reading = required<HTMLElement>("#reading");
const moodLabel = required<HTMLElement>("#mood-label span");
const sceneHint = required<HTMLElement>("#scene-hint");
const weatherControl = required<HTMLElement>("#weather-control");
const weatherToggle = required<HTMLButtonElement>("#weather-toggle");
const scorePanel = required<HTMLElement>("#score-panel");
const scrim = required<HTMLElement>("#scrim");
const clickRipple = required<HTMLElement>("#click-ripple");
const semanticMap = new SemanticMap(yueyangWorld.regions);
const sceneEngine = new SceneEngine(required<HTMLCanvasElement>("#scene-canvas"));
let activeState: SceneState = "vast";
let textDragging = false;
let hintUsed = false;

function applyState(state: SceneState): void {
  if (state === activeState) return;
  activeState = state;
  painting.dataset.state = state;
  world.dataset.state = state;
  sceneEngine.setState(state);
  moodLabel.textContent = stateLabels[state];
}

function activatePassage(passage: Passage): void {
  document.querySelectorAll<HTMLElement>("[data-passage]").forEach((element) => element.classList.toggle("is-active", element.dataset.passage === passage.id));
  document.querySelectorAll("[data-weather]").forEach((element) => element.classList.remove("is-active"));
  weatherControl.classList.remove("is-open");
  weatherToggle.setAttribute("aria-expanded", "false");
  reading.textContent = passage.reading;
  applyState(passage.state);
}

function showRegion(region: SceneRegion, x: number, y: number): void {
  required<HTMLElement>(".lore-category span").textContent = region.category;
  required<HTMLElement>("#lore-card h2").textContent = region.label;
  required<HTMLElement>(".lore-evidence").innerHTML = region.evidence.map(evidenceMarkup).join("");
  required<HTMLElement>(".lore-reading div").textContent = region.interpretation;
  required<HTMLElement>(".art-disclosure div").textContent = region.artDisclosure;
  loreCard.classList.add("is-open");
  loreCard.setAttribute("aria-hidden", "false");
  clickRipple.style.left = `${x * 100}%`;
  clickRipple.style.top = `${y * 100}%`;
  clickRipple.classList.remove("is-active");
  void clickRipple.offsetWidth;
  clickRipple.classList.add("is-active");
  if (!hintUsed) { hintUsed = true; sceneHint.classList.add("is-gone"); }
}

function closeLore(): void {
  loreCard.classList.remove("is-open");
  loreCard.setAttribute("aria-hidden", "true");
}

function closeScore(): void {
  scorePanel.classList.remove("is-open");
  scorePanel.setAttribute("aria-hidden", "true");
  scrim.classList.remove("is-open");
}

function passageAtPoint(x: number, y: number): Passage | undefined {
  const target = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-passage]");
  return yueyangWorld.passages.find((passage) => passage.id === target?.dataset.passage);
}

document.querySelectorAll<HTMLElement>("[data-passage]").forEach((element) => {
  const passage = yueyangWorld.passages.find((item) => item.id === element.dataset.passage);
  if (!passage) return;
  element.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") activatePassage(passage); });
  element.addEventListener("focus", () => activatePassage(passage));
  element.addEventListener("click", () => activatePassage(passage));
});

sourceRibbon.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse") return;
  textDragging = true;
  sourceRibbon.setPointerCapture(event.pointerId);
  const passage = passageAtPoint(event.clientX, event.clientY);
  if (passage) activatePassage(passage);
});
sourceRibbon.addEventListener("pointermove", (event) => {
  if (!textDragging) return;
  const passage = passageAtPoint(event.clientX, event.clientY);
  if (passage) activatePassage(passage);
});
sourceRibbon.addEventListener("pointerup", () => { textDragging = false; });
sourceRibbon.addEventListener("pointercancel", () => { textDragging = false; });

required<HTMLButtonElement>("#enter-world").addEventListener("click", () => {
  document.body.classList.add("is-entering");
  window.setTimeout(() => {
    document.body.classList.add("world-open");
    entry.setAttribute("aria-hidden", "true");
    world.setAttribute("aria-hidden", "false");
    sceneEngine.start();
  }, 360);
});

required<HTMLButtonElement>("#leave-world").addEventListener("click", () => {
  closeLore(); closeScore();
  document.body.classList.remove("world-open", "is-entering");
  entry.setAttribute("aria-hidden", "false");
  world.setAttribute("aria-hidden", "true");
});

hitArea.addEventListener("click", (event) => {
  const rect = painting.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  const fallbackId = y < .5 ? "sky" : "lake";
  const region = semanticMap.hitTest(x, y) ?? yueyangWorld.regions.find((item) => item.id === fallbackId);
  if (region) showRegion(region, x, y);
});

required<HTMLButtonElement>("#close-lore").addEventListener("click", closeLore);
weatherToggle.addEventListener("click", () => {
  const isOpen = weatherControl.classList.toggle("is-open");
  weatherToggle.setAttribute("aria-expanded", String(isOpen));
});
document.querySelectorAll<HTMLButtonElement>("[data-weather]").forEach((button) => {
  button.addEventListener("click", () => {
    const state = button.dataset.weather as SceneState;
    document.querySelectorAll("[data-weather]").forEach((item) => item.classList.toggle("is-active", item === button));
    document.querySelectorAll("[data-passage]").forEach((item) => item.classList.remove("is-active"));
    reading.textContent = `天候盘已拨至「${stateLabels[state]}」。再触碰原文，文字会重新接管世界。`;
    applyState(state);
    weatherControl.classList.remove("is-open");
    weatherToggle.setAttribute("aria-expanded", "false");
  });
});

required<HTMLButtonElement>("#open-score").addEventListener("click", () => {
  closeLore();
  weatherControl.classList.remove("is-open");
  weatherToggle.setAttribute("aria-expanded", "false");
  scorePanel.classList.add("is-open"); scorePanel.setAttribute("aria-hidden", "false"); scrim.classList.add("is-open");
});
required<HTMLButtonElement>("#close-score").addEventListener("click", closeScore);
scrim.addEventListener("click", closeScore);
window.addEventListener("keydown", (event) => { if (event.key === "Escape") { closeLore(); closeScore(); } });

const image = new Image();
image.src = yueyangWorld.image;
const reveal = (): void => document.body.classList.add("is-ready");
if (image.complete) reveal();
else { image.addEventListener("load", reveal, { once: true }); image.addEventListener("error", reveal, { once: true }); }

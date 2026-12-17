import "./style.css";
import { demoAllusions } from "./data";
import type { Allusion, SceneHotspot } from "./types";

const app = document.querySelector<HTMLElement>("#app");

if (!app) {
  throw new Error("未找到应用挂载节点");
}

app.innerHTML = `
  <section class="scene" id="scene" aria-live="polite" aria-busy="false">
    <picture class="scene-picture">
      <source id="scene-mobile-source" media="(max-width: 700px)" />
      <img id="scene-image" src="" alt="" />
    </picture>

    <div class="scene-shade" aria-hidden="true"></div>
    <div class="scene-grain" aria-hidden="true"></div>
    <div class="scene-vignette" aria-hidden="true"></div>

    <header class="scene-header">
      <a class="brand" href="/" aria-label="拾典首页">
        <span class="brand-mark" aria-hidden="true">拾</span>
        <span class="brand-copy">
          <strong>拾典</strong>
          <small>可见 · 可感的文化现场</small>
        </span>
      </a>

      <div class="scene-meta">
        <div class="mode" id="mode" aria-live="polite">
          <span class="mode-dot"></span>
          <span>正在确认创作方式</span>
        </div>
        <p class="scene-count"><strong id="scene-current">01</strong><span>/ 04</span></p>
      </div>
    </header>

    <div class="scene-copy" id="scene-copy">
      <p class="source-line"><span id="era"></span><i></i><span id="source"></span></p>
      <h1 id="title"></h1>
      <blockquote id="excerpt"></blockquote>
      <p class="scene-summary" id="summary"></p>
      <button class="read-story" id="read-story" type="button" aria-expanded="false" aria-controls="story-layer">
        <span>读完整典故</span>
        <span aria-hidden="true">＋</span>
      </button>
    </div>

    <p class="scene-guide" id="scene-guide">
      <span class="guide-pulse" aria-hidden="true"></span>
      画面里藏着 <strong id="clue-count">3</strong> 处线索
    </p>

    <div class="hotspot-layer" id="hotspot-layer" aria-label="可探索的画面细节"></div>

    <aside class="clue-card" id="clue-card" aria-hidden="true" aria-live="polite">
      <button id="clue-close" type="button" aria-label="关闭线索">×</button>
      <span id="clue-number"></span>
      <h2 id="clue-title"></h2>
      <p id="clue-detail"></p>
    </aside>

    <nav class="scene-nav" aria-label="典故场景导航">
      <p><span>轻触画中圆点</span>，走进这则旧事</p>
      <button class="next-scene" id="discover" type="button">
        <span class="next-copy">
          <small>让 AI 再翻一页</small>
          <strong>进入下一幕</strong>
        </span>
        <svg viewBox="0 0 48 18" aria-hidden="true">
          <path d="M1 9h44M38 2l7 7-7 7" />
        </svg>
      </button>
    </nav>

    <div class="story-layer" id="story-layer" aria-hidden="true">
      <button class="story-scrim" id="story-scrim" type="button" tabindex="-1" aria-label="关闭完整典故"></button>
      <article class="story-drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <button class="drawer-close" id="drawer-close" type="button" aria-label="关闭完整典故">
          <span></span><span></span>
        </button>
        <p class="drawer-kicker">一则旧事 · 一层今意</p>
        <h2 id="drawer-title"></h2>
        <blockquote id="drawer-excerpt"></blockquote>
        <div class="drawer-copy">
          <section>
            <h3>故事</h3>
            <p id="drawer-summary"></p>
          </section>
          <section>
            <h3>AI 解典</h3>
            <p id="drawer-interpretation"></p>
          </section>
          <section class="drawer-today">
            <h3>落到今天</h3>
            <p id="drawer-today"></p>
          </section>
        </div>
        <p class="drawer-source" id="drawer-source"></p>
      </article>
    </div>

    <div class="scene-transition" id="scene-transition" aria-hidden="true">
      <span class="transition-seal">拾</span>
      <p id="transition-copy">下一幕正在显影…</p>
    </div>

    <div class="toast" id="toast" role="status" aria-live="polite"></div>
  </section>
`;

const elements = {
  scene: getElement<HTMLElement>("scene"),
  image: getElement<HTMLImageElement>("scene-image"),
  mobileSource: getElement<HTMLSourceElement>("scene-mobile-source"),
  current: getElement<HTMLElement>("scene-current"),
  era: getElement<HTMLElement>("era"),
  source: getElement<HTMLElement>("source"),
  title: getElement<HTMLElement>("title"),
  excerpt: getElement<HTMLElement>("excerpt"),
  summary: getElement<HTMLElement>("summary"),
  mode: getElement<HTMLElement>("mode"),
  guide: getElement<HTMLElement>("scene-guide"),
  clueCount: getElement<HTMLElement>("clue-count"),
  hotspotLayer: getElement<HTMLElement>("hotspot-layer"),
  clueCard: getElement<HTMLElement>("clue-card"),
  clueNumber: getElement<HTMLElement>("clue-number"),
  clueTitle: getElement<HTMLElement>("clue-title"),
  clueDetail: getElement<HTMLElement>("clue-detail"),
  clueClose: getElement<HTMLButtonElement>("clue-close"),
  readStory: getElement<HTMLButtonElement>("read-story"),
  storyLayer: getElement<HTMLElement>("story-layer"),
  storyScrim: getElement<HTMLButtonElement>("story-scrim"),
  drawerClose: getElement<HTMLButtonElement>("drawer-close"),
  drawerTitle: getElement<HTMLElement>("drawer-title"),
  drawerExcerpt: getElement<HTMLElement>("drawer-excerpt"),
  drawerSummary: getElement<HTMLElement>("drawer-summary"),
  drawerInterpretation: getElement<HTMLElement>("drawer-interpretation"),
  drawerToday: getElement<HTMLElement>("drawer-today"),
  drawerSource: getElement<HTMLElement>("drawer-source"),
  discover: getElement<HTMLButtonElement>("discover"),
  transition: getElement<HTMLElement>("scene-transition"),
  transitionCopy: getElement<HTMLElement>("transition-copy"),
  toast: getElement<HTMLElement>("toast"),
};

let liveMode = false;
let currentIndex = Math.floor(Math.random() * demoAllusions.length);
let sceneNumber = 1;
let isLoading = false;
let storyOpen = false;
let currentAllusion = demoAllusions[currentIndex];
const recentTitles = new Set<string>([currentAllusion.title]);

renderAllusion(currentAllusion);
void detectMode();
prefetchDemoImages();

elements.discover.addEventListener("click", () => {
  if (!isLoading) void discoverNext();
});

elements.readStory.addEventListener("click", openStory);
elements.drawerClose.addEventListener("click", closeStory);
elements.storyScrim.addEventListener("click", closeStory);
elements.clueClose.addEventListener("click", closeClue);

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (storyOpen) closeStory();
  else closeClue();
});

if (window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) {
  let frame = 0;
  elements.scene.addEventListener("pointermove", (event) => {
    window.cancelAnimationFrame(frame);
    frame = window.requestAnimationFrame(() => {
      const x = (event.clientX / window.innerWidth - 0.5) * -10;
      const y = (event.clientY / window.innerHeight - 0.5) * -7;
      elements.scene.style.setProperty("--parallax-x", `${x}px`);
      elements.scene.style.setProperty("--parallax-y", `${y}px`);
    });
  });
}

async function detectMode() {
  try {
    const response = await fetch("/api/status");
    const status = (await response.json()) as { live: boolean };
    liveMode = status.live;
  } catch {
    liveMode = false;
  }

  elements.mode.classList.toggle("is-live", liveMode);
  elements.mode.querySelector("span:last-child")!.textContent = liveMode
    ? "AI 实时生成"
    : "精选现场";
}

async function discoverNext() {
  setLoading(true);
  closeClue();
  closeStory();

  try {
    let next: Allusion;

    if (liveMode) {
      elements.transitionCopy.textContent = "AI 正在搭建新的文化现场…";
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avoid: Array.from(recentTitles).slice(-6) }),
      });

      if (!response.ok) throw new Error(`生成失败（${response.status}）`);
      next = normalizeLiveAllusion((await response.json()) as Partial<Allusion>);
    } else {
      elements.transitionCopy.textContent = "下一幕正在显影…";
      next = getNextDemo();
      await wait(900);
    }

    await preloadImages(next);
    recentTitles.add(next.title);
    sceneNumber += 1;
    currentAllusion = next;
    renderAllusion(next);
  } catch (error) {
    const fallback = getNextDemo();
    await preloadImages(fallback);
    sceneNumber += 1;
    currentAllusion = fallback;
    renderAllusion(fallback);
    showToast(error instanceof Error ? `${error.message}，已带你进入一幕精选现场。` : "已切换到精选现场。 ");
  } finally {
    await wait(250);
    setLoading(false);
  }
}

function renderAllusion(allusion: Allusion) {
  elements.scene.dataset.ink = allusion.ink;
  elements.scene.style.setProperty("--image-position", allusion.imagePosition ?? "center center");
  elements.scene.style.setProperty("--mobile-position", allusion.mobilePosition ?? "center center");
  elements.image.src = allusion.imageUrl;
  elements.image.alt = allusion.imageAlt;
  elements.mobileSource.srcset = allusion.imageMobileUrl ?? allusion.imageUrl;
  elements.current.textContent = String(sceneNumber).padStart(2, "0");
  elements.era.textContent = allusion.era;
  elements.source.textContent = allusion.source;
  elements.title.textContent = allusion.title;
  elements.excerpt.textContent = `“${allusion.excerpt}”`;
  elements.summary.textContent = allusion.summary;
  elements.clueCount.textContent = String(allusion.hotspots.length);
  elements.guide.hidden = allusion.hotspots.length === 0;

  elements.drawerTitle.textContent = allusion.title;
  elements.drawerExcerpt.textContent = `“${allusion.excerpt}”`;
  elements.drawerSummary.textContent = allusion.summary;
  elements.drawerInterpretation.textContent = allusion.interpretation;
  elements.drawerToday.textContent = allusion.today;
  elements.drawerSource.textContent = `出处 · ${allusion.source}｜${allusion.era}`;

  renderHotspots(allusion.hotspots);
  elements.scene.classList.remove("is-revealing");
  void elements.scene.offsetWidth;
  elements.scene.classList.add("is-revealing");
  window.setTimeout(() => elements.scene.classList.remove("is-revealing"), 1200);
}

function renderHotspots(hotspots: SceneHotspot[]) {
  elements.hotspotLayer.replaceChildren();

  hotspots.forEach((hotspot, index) => {
    const button = document.createElement("button");
    button.className = "hotspot";
    button.type = "button";
    button.setAttribute("aria-label", `查看画面线索：${hotspot.label}`);
    button.setAttribute("aria-expanded", "false");
    button.style.setProperty("--x", `${hotspot.x}%`);
    button.style.setProperty("--y", `${hotspot.y}%`);
    button.style.setProperty("--mobile-x", `${hotspot.mobileX}%`);
    button.style.setProperty("--mobile-y", `${hotspot.mobileY}%`);
    button.innerHTML = `
      <span class="hotspot-ring" aria-hidden="true"><i></i></span>
      <span class="hotspot-name">${hotspot.label}</span>
    `;
    button.addEventListener("click", () => openClue(hotspot, index, button));
    elements.hotspotLayer.append(button);
  });
}

function openClue(hotspot: SceneHotspot, index: number, anchor: HTMLButtonElement) {
  elements.hotspotLayer.querySelectorAll<HTMLButtonElement>(".hotspot").forEach((button) => {
    const active = button === anchor;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-expanded", String(active));
  });

  elements.clueNumber.textContent = `画中线索 · ${String(index + 1).padStart(2, "0")}`;
  elements.clueTitle.textContent = hotspot.label;
  elements.clueDetail.textContent = hotspot.detail;
  elements.clueCard.setAttribute("aria-hidden", "false");
  elements.clueCard.classList.add("is-visible");

  window.requestAnimationFrame(() => positionClueCard(anchor));
}

function positionClueCard(anchor: HTMLButtonElement) {
  if (window.innerWidth <= 700) return;
  const anchorRect = anchor.getBoundingClientRect();
  const cardRect = elements.clueCard.getBoundingClientRect();
  const left = Math.min(window.innerWidth - cardRect.width - 28, Math.max(28, anchorRect.left - cardRect.width * 0.45));
  const below = anchorRect.bottom + 16;
  const top = below + cardRect.height < window.innerHeight - 96
    ? below
    : Math.max(90, anchorRect.top - cardRect.height - 16);
  elements.clueCard.style.left = `${left}px`;
  elements.clueCard.style.top = `${top}px`;
}

function closeClue() {
  elements.clueCard.classList.remove("is-visible");
  elements.clueCard.setAttribute("aria-hidden", "true");
  elements.hotspotLayer.querySelectorAll<HTMLButtonElement>(".hotspot").forEach((button) => {
    button.classList.remove("is-active");
    button.setAttribute("aria-expanded", "false");
  });
}

function openStory() {
  closeClue();
  storyOpen = true;
  elements.storyLayer.classList.add("is-visible");
  elements.storyLayer.setAttribute("aria-hidden", "false");
  elements.readStory.setAttribute("aria-expanded", "true");
  elements.drawerClose.focus();
}

function closeStory() {
  if (!storyOpen) return;
  storyOpen = false;
  elements.storyLayer.classList.remove("is-visible");
  elements.storyLayer.setAttribute("aria-hidden", "true");
  elements.readStory.setAttribute("aria-expanded", "false");
}

function getNextDemo() {
  let nextIndex = currentIndex;
  while (nextIndex === currentIndex) {
    nextIndex = Math.floor(Math.random() * demoAllusions.length);
  }
  currentIndex = nextIndex;
  return demoAllusions[nextIndex];
}

function normalizeLiveAllusion(raw: Partial<Allusion>): Allusion {
  const title = raw.title ?? "无题旧事";
  const summary = raw.summary ?? "一则刚刚从旧书中被重新发现的典故。";
  const excerpt = raw.excerpt ?? "";
  const today = raw.today ?? "旧事并未远去，它仍在今天留下回声。";

  return {
    title,
    source: raw.source ?? "古籍",
    era: raw.era ?? "古代",
    excerpt,
    summary,
    interpretation: raw.interpretation ?? summary,
    today,
    imageUrl: raw.imageUrl ?? demoAllusions[0].imageUrl,
    imageMobileUrl: raw.imageUrl ?? demoAllusions[0].imageMobileUrl,
    imageAlt: raw.imageAlt ?? `${title}的历史场景`,
    ink: "light",
    hotspots: [
      { label: "人物", detail: summary, x: 68, y: 42, mobileX: 58, mobileY: 42 },
      { label: "旧物", detail: excerpt || summary, x: 79, y: 63, mobileX: 73, mobileY: 62 },
      { label: "回声", detail: today, x: 55, y: 72, mobileX: 42, mobileY: 72 },
    ],
    sourceMode: "live",
  };
}

function setLoading(loading: boolean) {
  isLoading = loading;
  elements.scene.setAttribute("aria-busy", String(loading));
  elements.discover.disabled = loading;
  elements.transition.classList.toggle("is-visible", loading);
  elements.transition.setAttribute("aria-hidden", String(!loading));
}

function prefetchDemoImages() {
  demoAllusions.forEach((allusion) => void preloadImages(allusion));
}

async function preloadImages(allusion: Allusion) {
  const sources = [allusion.imageUrl, allusion.imageMobileUrl].filter((source): source is string => Boolean(source));
  await Promise.all(sources.map((source) => new Promise<void>((resolve) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => resolve();
    image.src = source;
  })));
}

function showToast(message: string) {
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  window.setTimeout(() => elements.toast.classList.remove("is-visible"), 4200);
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`缺少页面元素 #${id}`);
  return element as T;
}

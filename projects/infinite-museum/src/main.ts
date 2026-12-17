import "./style.css";
import { EXAMPLE_THEMES } from "./data";
import { generateExhibition } from "./generator";
import { InfiniteHall } from "./hall";
import type { EvidenceRecord, ExhibitionPlan, ExhibitionZone, GenerationUpdate } from "./types";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App root is missing.");

let hall: InfiniteHall | null = null;
let currentPlan: ExhibitionPlan | null = null;
let currentZoneIndex = 0;
let generationRun = 0;
let wheelLocked = false;
let touchStartX = 0;

const PIPELINE = [
  "用户主题",
  "全数据库检索",
  "实体与证据筛选",
  "自动策展",
  "空间编排",
  "互动组件装配",
  "来源审计",
  "生成可运行的数字展",
];

function escapeHTML(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function initialTemplate() {
  return `
    <canvas id="hall-canvas" class="hall-canvas" aria-hidden="true"></canvas>
    <div class="grain" aria-hidden="true"></div>
    <div class="ambient-number" aria-hidden="true">∞</div>

    <header class="site-header">
      <button class="brand" type="button" data-home aria-label="返回无限展馆首页">
        <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>
        <span>无限展馆</span>
      </button>
      <div class="header-status" id="header-status">
        <span class="live-dot"></span>
        <span>4 个开放数据入口已连接</span>
      </div>
      <div class="header-actions">
        <button class="header-button" type="button" data-audit disabled>来源审计</button>
        <button class="header-button header-button--solid" type="button" data-rebuild disabled>重新布展</button>
      </div>
    </header>

    <main>
      <section class="intro-screen" id="intro-screen">
        <div class="intro-index" aria-hidden="true">01 — ∞</div>
        <div class="intro-copy">
          <p class="eyebrow">OPEN DATA / LIVE EXHIBITION</p>
          <h1>一间能够不断<br />生成新展览的空间。</h1>
          <p class="intro-lede">
            不是制作一场固定的数字展，而是制作一间能够利用开放数据库，实时生成新展览的空间。
          </p>
        </div>

        <form class="theme-form" id="theme-form">
          <label for="theme-input">管理员或观众输入一个主题</label>
          <div class="theme-input-wrap">
            <input
              id="theme-input"
              name="theme"
              type="text"
              value="宋代人的一天"
              maxlength="42"
              autocomplete="off"
              spellcheck="false"
            />
            <button type="submit" aria-label="生成展览">
              <span>生成展览</span>
              <span aria-hidden="true">↗</span>
            </button>
          </div>
          <div class="theme-examples" aria-label="主题示例">
            ${EXAMPLE_THEMES.map((theme) => `<button type="button" data-theme="${theme}">${theme}</button>`).join("")}
          </div>
        </form>

        <div class="data-ribbon" aria-label="可检索的数据类型">
          ${["人物", "书目", "地点", "事件", "古籍", "电影", "图像"].map((label, index) => `<span><i>${String(index + 1).padStart(2, "0")}</i>${label}</span>`).join("")}
        </div>

        <p class="champion-line">
          别人用开放数据做一场展览；我们把开放数据变成了一座永远展不完的展馆。
        </p>
      </section>

      <section class="generation-screen" id="generation-screen" hidden aria-live="polite">
        <div class="generation-heading">
          <p class="eyebrow">EXHIBITION IS BEING ASSEMBLED</p>
          <h2 id="generation-theme">宋代人的一天</h2>
          <p>展馆正在重组</p>
        </div>
        <div class="generation-orbit" aria-hidden="true">
          <div class="orbit orbit--one"></div>
          <div class="orbit orbit--two"></div>
          <div class="orbit-core"><span id="generation-percent">00</span><small>%</small></div>
          <i class="data-node data-node--one"></i>
          <i class="data-node data-node--two"></i>
          <i class="data-node data-node--three"></i>
          <i class="data-node data-node--four"></i>
        </div>
        <ol class="pipeline" id="pipeline">
          ${PIPELINE.map((label, index) => `<li data-pipeline-step="${index}"><span>${String(index + 1).padStart(2, "0")}</span><em>${label}</em><strong>等待</strong></li>`).join("")}
        </ol>
        <div class="generation-log" id="generation-log"></div>
      </section>

      <section class="museum-screen" id="museum-screen" hidden>
        <aside class="zone-rail">
          <span class="zone-rail__label">展览路径</span>
          <nav id="zone-nav" aria-label="展区导航"></nav>
        </aside>

        <div class="exhibition-meta">
          <p id="exhibition-layout">空间语法 / 长卷</p>
          <h2 id="exhibition-theme">宋代人的一天</h2>
          <div class="exhibition-stats" id="exhibition-stats"></div>
        </div>

        <div class="zone-stage" id="zone-stage" aria-live="polite"></div>

        <div class="zone-controls">
          <button type="button" data-zone-prev aria-label="上一展区">←</button>
          <span id="zone-counter">01 / 05</span>
          <button type="button" data-zone-next aria-label="下一展区">→</button>
        </div>

        <div class="database-run" id="database-run"></div>
      </section>
    </main>

    <aside class="drawer" id="drawer" aria-hidden="true">
      <div class="drawer-backdrop" data-close-drawer></div>
      <section class="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <button class="drawer-close" type="button" data-close-drawer aria-label="关闭">×</button>
        <div id="drawer-content"></div>
      </section>
    </aside>
  `;
}

app.innerHTML = initialTemplate();

function mustElement<T extends Element>(selector: string) {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Required interface element is missing: ${selector}`);
  return element;
}

const hallCanvas = mustElement<HTMLCanvasElement>("#hall-canvas");
const introScreen = mustElement<HTMLElement>("#intro-screen");
const generationScreen = mustElement<HTMLElement>("#generation-screen");
const museumScreen = mustElement<HTMLElement>("#museum-screen");
const themeForm = mustElement<HTMLFormElement>("#theme-form");
const themeInput = mustElement<HTMLInputElement>("#theme-input");
const generationTheme = mustElement<HTMLElement>("#generation-theme");
const generationPercent = mustElement<HTMLElement>("#generation-percent");
const generationLog = mustElement<HTMLElement>("#generation-log");
const zoneStage = mustElement<HTMLElement>("#zone-stage");
const zoneNav = mustElement<HTMLElement>("#zone-nav");
const zoneCounter = mustElement<HTMLElement>("#zone-counter");
const drawer = mustElement<HTMLElement>("#drawer");
const drawerContent = mustElement<HTMLElement>("#drawer-content");

hall = new InfiniteHall(hallCanvas);

function setScreen(screen: "intro" | "generation" | "museum") {
  introScreen.hidden = screen !== "intro";
  generationScreen.hidden = screen !== "generation";
  museumScreen.hidden = screen !== "museum";
  document.body.dataset.screen = screen;
  scrollTo({ top: 0, left: 0, behavior: "instant" });
}

setScreen("intro");

function updateGeneration(update: GenerationUpdate) {
  const mappedStep = update.step;
  const percentMap = [8, 24, 42, 58, 73, 91, 96, 100];
  document.querySelectorAll<HTMLElement>("[data-pipeline-step]").forEach((item, index) => {
    const status = item.querySelector("strong");
    if (!status) return;
    if (index < mappedStep) {
      item.className = "is-done";
      status.textContent = "完成";
    } else if (index === mappedStep) {
      item.className = "is-active";
      status.textContent = update.count ? `${update.count} 项` : "进行中";
    } else {
      item.className = "";
      status.textContent = "等待";
    }
  });
  generationPercent.textContent = String(percentMap[mappedStep] ?? 0).padStart(2, "0");
  generationLog.innerHTML = `<span>${escapeHTML(update.title)}</span><p>${escapeHTML(update.detail)}</p>`;
}

function completePipeline() {
  document.querySelectorAll<HTMLElement>("[data-pipeline-step]").forEach((item) => {
    item.className = "is-done";
    const status = item.querySelector("strong");
    if (status) status.textContent = "完成";
  });
  generationPercent.textContent = "100";
}

async function startGeneration(theme: string) {
  const run = ++generationRun;
  const cleanedTheme = theme.trim() || "一座城市如何记住自己";
  themeInput.value = cleanedTheme;
  generationTheme.textContent = cleanedTheme;
  generationPercent.textContent = "00";
  generationLog.innerHTML = "";
  document.querySelectorAll<HTMLElement>("[data-pipeline-step]").forEach((item) => {
    item.className = "";
    const status = item.querySelector("strong");
    if (status) status.textContent = "等待";
  });
  setScreen("generation");
  updateGeneration({ step: 0, title: "用户主题", detail: `收到主题“${cleanedTheme}”` });

  try {
    const plan = await generateExhibition(cleanedTheme, (update) => {
      if (run === generationRun) updateGeneration(update);
    });
    if (run !== generationRun) return;
    completePipeline();
    await new Promise((resolve) => setTimeout(resolve, 380));
    currentPlan = plan;
    currentZoneIndex = 0;
    renderExhibition(plan);
    hall?.morph(plan);
    setScreen("museum");
    document.querySelectorAll<HTMLButtonElement>("[data-audit], [data-rebuild]").forEach((button) => {
      button.disabled = false;
    });
  } catch (error) {
    generationLog.innerHTML = `<span>布展中断</span><p>${escapeHTML(error instanceof Error ? error.message : "未知错误")}</p><button type="button" data-retry>重新尝试</button>`;
  }
}

function recordById(id: string) {
  return currentPlan?.records.find((record) => record.id === id);
}

function sourceButton(record: EvidenceRecord, label = "查看来源") {
  return `<button class="source-link" type="button" data-record="${escapeHTML(record.id)}"><span></span>${label}</button>`;
}

function recordCard(record: EvidenceRecord, variant = "") {
  return `
    <article class="record-card ${variant}" data-kind="${record.kind}">
      ${record.media ? `<div class="record-card__media"><img src="${record.media.src}" alt="${escapeHTML(record.media.alt)}" /></div>` : `<div class="record-card__folio" aria-hidden="true"><span>${record.kind}</span><strong>${escapeHTML(record.title.slice(0, 6))}</strong></div>`}
      <div class="record-card__body">
        <div class="record-card__meta"><span>${record.kind}</span><time>${escapeHTML(record.date)}</time></div>
        <h4>${escapeHTML(record.title)}</h4>
        <p>${escapeHTML(record.subtitle)}</p>
        ${sourceButton(record)}
      </div>
    </article>
  `;
}

function openingZone(zone: ExhibitionZone, records: EvidenceRecord[]) {
  const [primary, ...rest] = records;
  return `
    <div class="zone zone--opening">
      <div class="zone-copy">
        <p class="zone-kicker">${zone.kicker}</p>
        <h3>${escapeHTML(zone.title)}</h3>
        <p class="zone-narrative">${escapeHTML(zone.narrative)}</p>
      </div>
      <div class="opening-object">
        ${primary ? recordCard(primary, "record-card--primary") : ""}
        <div class="opening-stack">${rest.map((record) => recordCard(record, "record-card--small")).join("")}</div>
      </div>
      <p class="gesture-note">滚轮 / 方向键 / 下方箭头进入下一展区</p>
    </div>
  `;
}

function chronicleZone(zone: ExhibitionZone, records: EvidenceRecord[]) {
  return `
    <div class="zone zone--chronicle">
      <div class="zone-copy zone-copy--compact">
        <p class="zone-kicker">${zone.kicker}</p>
        <h3>${escapeHTML(zone.title)}</h3>
        <p class="zone-narrative">${escapeHTML(zone.narrative)}</p>
      </div>
      <div class="chronicle-scroll">
        <div class="chronicle-line" aria-hidden="true"></div>
        ${records.map((record, index) => `
          <article class="chronicle-item" style="--i:${index}">
            <button type="button" data-record="${record.id}">
              <time>${escapeHTML(record.date)}</time>
              <span>${record.kind}</span>
              <h4>${escapeHTML(record.title)}</h4>
              <p>${escapeHTML(record.excerpt ?? record.subtitle)}</p>
            </button>
          </article>
        `).join("")}
      </div>
    </div>
  `;
}

function relationZone(zone: ExhibitionZone, records: EvidenceRecord[]) {
  const positions = [
    { x: 50, y: 14 },
    { x: 80, y: 34 },
    { x: 70, y: 76 },
    { x: 30, y: 76 },
    { x: 20, y: 34 },
  ];
  const nodes = records.slice(0, 5);
  return `
    <div class="zone zone--relation">
      <div class="zone-copy zone-copy--compact">
        <p class="zone-kicker">${zone.kicker}</p>
        <h3>${escapeHTML(zone.title)}</h3>
        <p class="zone-narrative">${escapeHTML(zone.narrative)}</p>
      </div>
      <div class="relation-map">
        <svg viewBox="0 0 100 90" preserveAspectRatio="none" aria-hidden="true">
          ${nodes.map((_, index) => {
            const current = positions[index] ?? positions[0]!;
            const next = positions[(index + 1) % nodes.length] ?? positions[0]!;
            return `<path d="M ${current.x} ${current.y} Q 50 45 ${next.x} ${next.y}" />`;
          }).join("")}
        </svg>
        ${nodes.map((record, index) => {
          const position = positions[index] ?? positions[0]!;
          return `<button class="relation-node" type="button" data-record="${record.id}" style="--x:${position.x}%;--y:${position.y}%"><i></i><span>${record.kind}</span><strong>${escapeHTML(record.title)}</strong><small>${record.relations[0]?.label ?? "实体关联"}</small></button>`;
        }).join("")}
        <div class="relation-core"><span>真实关系</span><strong>${currentPlan?.relations ?? 0}</strong><small>条通道</small></div>
      </div>
    </div>
  `;
}

function archiveZone(zone: ExhibitionZone, records: EvidenceRecord[]) {
  return `
    <div class="zone zone--archive">
      <div class="zone-copy zone-copy--compact">
        <p class="zone-kicker">${zone.kicker}</p>
        <h3>${escapeHTML(zone.title)}</h3>
        <p class="zone-narrative">${escapeHTML(zone.narrative)}</p>
      </div>
      <div class="archive-wall">
        ${records.map((record, index) => `
          <article class="archive-object archive-object--${(index % 3) + 1}">
            <button type="button" data-record="${record.id}">
              ${record.media ? `<img src="${record.media.src}" alt="${escapeHTML(record.media.alt)}" />` : `<div class="archive-folio"><span>${record.kind}</span><strong>${escapeHTML(record.title)}</strong><i>${escapeHTML(record.date)}</i></div>`}
              <div><span>${record.kind} · ${escapeHTML(record.source.dataset)}</span><h4>${escapeHTML(record.title)}</h4><p>${escapeHTML(record.excerpt ?? record.subtitle)}</p></div>
            </button>
          </article>
        `).join("")}
      </div>
    </div>
  `;
}

function endingZone(zone: ExhibitionZone, records: EvidenceRecord[]) {
  const datasets = [...new Map(records.map((record) => [record.source.dataset, record.source])).values()];
  return `
    <div class="zone zone--ending">
      <div class="ending-copy">
        <p class="zone-kicker">${zone.kicker}</p>
        <h3>${escapeHTML(zone.title)}</h3>
        <p>${escapeHTML(zone.narrative)}</p>
        <button class="rebuild-large" type="button" data-rebuild>
          <span>切换主题，重新布展</span><i>↗</i>
        </button>
      </div>
      <div class="source-totem">
        <span>本次展览采用</span>
        <strong>${currentPlan?.records.length ?? 0}</strong>
        <small>条有来源记录</small>
        <button type="button" data-audit>打开全部来源</button>
      </div>
      <div class="ending-sources">
        ${datasets.slice(0, 4).map((source, index) => `<div><span>0${index + 1}</span><strong>${escapeHTML(source.dataset)}</strong><small>${escapeHTML(source.provider)}</small></div>`).join("")}
      </div>
      <blockquote>别人用开放数据做一场展览；我们把开放数据变成了一座永远展不完的展馆。</blockquote>
    </div>
  `;
}

function renderZone(index: number) {
  if (!currentPlan) return;
  currentZoneIndex = Math.min(Math.max(index, 0), currentPlan.zones.length - 1);
  const zone = currentPlan.zones[currentZoneIndex];
  if (!zone) return;
  const records = zone.recordIds.map(recordById).filter((record): record is EvidenceRecord => Boolean(record));
  const templates = {
    opening: openingZone,
    chronicle: chronicleZone,
    relation: relationZone,
    archive: archiveZone,
    ending: endingZone,
  };
  zoneStage.classList.remove("is-entering");
  void zoneStage.offsetWidth;
  zoneStage.innerHTML = templates[zone.component](zone, records);
  zoneStage.classList.add("is-entering");
  zoneCounter.textContent = `${String(currentZoneIndex + 1).padStart(2, "0")} / ${String(currentPlan.zones.length).padStart(2, "0")}`;
  zoneNav.querySelectorAll("button").forEach((button, buttonIndex) => {
    button.classList.toggle("is-active", buttonIndex === currentZoneIndex);
    button.setAttribute("aria-current", buttonIndex === currentZoneIndex ? "step" : "false");
  });
  hall?.setZone(currentZoneIndex);
}

function renderExhibition(plan: ExhibitionPlan) {
  document.documentElement.style.setProperty("--bg", plan.palette.background);
  document.documentElement.style.setProperty("--surface", plan.palette.surface);
  document.documentElement.style.setProperty("--ink", plan.palette.ink);
  document.documentElement.style.setProperty("--accent", plan.palette.accent);
  document.documentElement.style.setProperty("--accent-soft", plan.palette.accentSoft);

  const themeElement = document.querySelector<HTMLElement>("#exhibition-theme");
  const layoutElement = document.querySelector<HTMLElement>("#exhibition-layout");
  const statsElement = document.querySelector<HTMLElement>("#exhibition-stats");
  const databaseElement = document.querySelector<HTMLElement>("#database-run");
  const headerStatus = document.querySelector<HTMLElement>("#header-status");
  if (themeElement) themeElement.textContent = plan.theme;
  if (layoutElement) layoutElement.textContent = `空间语法 / ${plan.layout}`;
  if (statsElement) statsElement.innerHTML = `<span><strong>${plan.entities}</strong> 核心实体</span><span><strong>${plan.relations}</strong> 真实关系</span><span><strong>${plan.coverage}%</strong> 主题覆盖</span>`;
  if (headerStatus) headerStatus.innerHTML = `<span class="live-dot"></span><span>${plan.databases.filter((database) => database.hits > 0).length} 个数据库进入本次展览</span>`;
  if (databaseElement) databaseElement.innerHTML = plan.databases.map((database) => `<div class="database-chip ${database.status === "live" ? "is-live" : ""}"><i></i><span>${database.label}</span><strong>${database.hits}</strong></div>`).join("");

  zoneNav.innerHTML = plan.zones.map((zone, index) => `<button type="button" data-zone="${index}" aria-label="${escapeHTML(zone.kicker)}"><span>${String(index + 1).padStart(2, "0")}</span><i></i><em>${escapeHTML(zone.kicker.replace(/展区[一二三] · /, ""))}</em></button>`).join("");
  renderZone(0);
}

function openRecord(record: EvidenceRecord) {
  drawerContent.innerHTML = `
    <p class="drawer-eyebrow">${record.kind} / SOURCE RECORD</p>
    <h2 id="drawer-title">${escapeHTML(record.title)}</h2>
    <p class="drawer-subtitle">${escapeHTML(record.subtitle)}</p>
    ${record.media ? `<figure class="drawer-media"><img src="${record.media.src}" alt="${escapeHTML(record.media.alt)}" /><figcaption>${escapeHTML(record.media.disclosure)}</figcaption></figure>` : ""}
    <blockquote>${escapeHTML(record.excerpt ?? record.summary)}</blockquote>
    <p class="drawer-summary">${escapeHTML(record.summary)}</p>
    <dl class="source-ledger">
      <div><dt>数据库</dt><dd>${escapeHTML(record.source.dataset)}</dd></div>
      <div><dt>提供方</dt><dd>${escapeHTML(record.source.provider)}</dd></div>
      <div><dt>记录编号</dt><dd>${escapeHTML(record.source.recordId)}</dd></div>
      <div><dt>取用方式</dt><dd>${escapeHTML(record.source.access)}${record.live ? " · 本次实时返回" : ""}</dd></div>
      <div><dt>权利说明</dt><dd>${escapeHTML(record.source.license)}</dd></div>
    </dl>
    <div class="entity-ledger">
      ${record.people.length ? `<div><span>人物</span><p>${record.people.map(escapeHTML).join(" · ")}</p></div>` : ""}
      ${record.places.length ? `<div><span>地点</span><p>${record.places.map(escapeHTML).join(" · ")}</p></div>` : ""}
    </div>
    <a class="source-primary" href="${record.source.url}" target="_blank" rel="noreferrer">返回数据库原始记录 <span>↗</span></a>
  `;
  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
}

function openAudit() {
  if (!currentPlan) return;
  const sources = currentPlan.records;
  drawerContent.innerHTML = `
    <p class="drawer-eyebrow">SOURCE AUDIT / ${currentPlan.records.length} RECORDS</p>
    <h2 id="drawer-title">来源审计</h2>
    <p class="drawer-subtitle">本次《${escapeHTML(currentPlan.theme)}》采用的每条记录，都可以返回数据库来源。</p>
    <div class="audit-summary">
      <div><span>核心实体</span><strong>${currentPlan.entities}</strong></div>
      <div><span>关系通道</span><strong>${currentPlan.relations}</strong></div>
      <div><span>主题覆盖</span><strong>${currentPlan.coverage}%</strong></div>
    </div>
    <div class="audit-list">
      ${sources.map((record, index) => `<button type="button" data-record="${record.id}"><span>${String(index + 1).padStart(2, "0")}</span><div><strong>${escapeHTML(record.title)}</strong><small>${escapeHTML(record.source.dataset)} · ${escapeHTML(record.source.recordId)}</small></div><i>↗</i></button>`).join("")}
    </div>
  `;
  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
}

function closeDrawer() {
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
}

function rebuild() {
  closeDrawer();
  setScreen("intro");
  requestAnimationFrame(() => {
    themeInput.focus();
    themeInput.select();
  });
}

themeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void startGeneration(themeInput.value);
});

app.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const themeButton = target.closest<HTMLButtonElement>("[data-theme]");
  if (themeButton?.dataset.theme) {
    themeInput.value = themeButton.dataset.theme;
    void startGeneration(themeButton.dataset.theme);
    return;
  }

  const zoneButton = target.closest<HTMLButtonElement>("[data-zone]");
  if (zoneButton?.dataset.zone) {
    renderZone(Number(zoneButton.dataset.zone));
    return;
  }

  const recordButton = target.closest<HTMLElement>("[data-record]");
  if (recordButton?.dataset.record) {
    const record = recordById(recordButton.dataset.record);
    if (record) openRecord(record);
    return;
  }

  if (target.closest("[data-zone-prev]")) renderZone(currentZoneIndex - 1);
  if (target.closest("[data-zone-next]")) renderZone(currentZoneIndex + 1);
  if (target.closest("[data-audit]")) openAudit();
  if (target.closest("[data-rebuild]")) rebuild();
  if (target.closest("[data-home]")) rebuild();
  if (target.closest("[data-close-drawer]")) closeDrawer();
  if (target.closest("[data-retry]")) void startGeneration(themeInput.value);
});

addEventListener("keydown", (event) => {
  if (drawer.classList.contains("is-open")) {
    if (event.key === "Escape") closeDrawer();
    return;
  }
  if (museumScreen.hidden) return;
  if (["ArrowRight", "ArrowDown", "PageDown"].includes(event.key)) renderZone(currentZoneIndex + 1);
  if (["ArrowLeft", "ArrowUp", "PageUp"].includes(event.key)) renderZone(currentZoneIndex - 1);
});

museumScreen.addEventListener("wheel", (event) => {
  if (wheelLocked || Math.abs(event.deltaY) < 24) return;
  wheelLocked = true;
  renderZone(currentZoneIndex + (event.deltaY > 0 ? 1 : -1));
  window.setTimeout(() => { wheelLocked = false; }, 720);
}, { passive: true });

museumScreen.addEventListener("touchstart", (event) => {
  touchStartX = event.touches[0]?.clientX ?? 0;
}, { passive: true });

museumScreen.addEventListener("touchend", (event) => {
  const endX = event.changedTouches[0]?.clientX ?? touchStartX;
  const delta = endX - touchStartX;
  if (Math.abs(delta) > 48) renderZone(currentZoneIndex + (delta < 0 ? 1 : -1));
}, { passive: true });

import "./style.css";
import { allSources, evidenceMeta, topics } from "./data";
import type { EvidenceLevel, SourceRecord, Topic } from "./types";

type ViewMode = "perspectives" | "compare" | "language";

interface AppState {
  topicId: string;
  view: ViewMode;
  cutoff: number;
  drawerSourceId: string | null;
  packOpen: boolean;
  searchError: string | null;
}

const appMount = document.querySelector<HTMLDivElement>("#app");

if (!appMount) {
  throw new Error("App mount point not found.");
}

const app: HTMLDivElement = appMount;
let returnFocusSelector: string | null = null;

const state: AppState = {
  topicId: "may-fourth",
  view: "perspectives",
  cutoff: topics[0].milestones.length - 1,
  drawerSourceId: null,
  packOpen: false,
  searchError: null,
};

const icon = {
  arrow: `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h11M10 5l4 4-4 4"/></svg>`,
  external: `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4H4v10h10v-3M9 3h6v6M15 3 8 10"/></svg>`,
  close: `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="m4 4 10 10M14 4 4 14"/></svg>`,
  download: `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 2v10M5 8l4 4 4-4M3 15h12"/></svg>`,
  check: `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="m3 9 4 4 8-9"/></svg>`,
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function currentTopic(): Topic {
  return topics.find((topic) => topic.id === state.topicId) ?? topics[0];
}

function currentCutoffDate(topic: Topic): string {
  return topic.milestones[Math.min(state.cutoff, topic.milestones.length - 1)].at;
}

function visibleSources(topic: Topic): SourceRecord[] {
  const cutoff = currentCutoffDate(topic);
  return topic.sources.filter((source) => source.date <= cutoff);
}

function evidenceBadge(level: EvidenceLevel, label?: string): string {
  const meta = evidenceMeta[level];
  return `<span class="evidence-badge evidence-${level}" title="${escapeHtml(meta.description)}"><i></i>${escapeHtml(label ?? meta.short)}</span>`;
}

function sourceButton(source: SourceRecord, compact = false): string {
  return `
    <button class="source-card${compact ? " source-card-compact" : ""}" data-source-id="${source.id}" type="button" aria-label="查看《${escapeHtml(source.title)}》证据">
      <span class="source-card-topline">
        <span>${escapeHtml(source.publication)}</span>
        <span>${escapeHtml(source.dateLabel)}</span>
      </span>
      <strong>${escapeHtml(source.title)}</strong>
      ${compact ? "" : `<p>${escapeHtml(source.summary)}</p>`}
      <span class="source-card-footer">
        ${evidenceBadge(source.evidenceLevel)}
        <span class="source-open">证据 ${icon.arrow}</span>
      </span>
    </button>`;
}

function sourceEvidenceCode(topic: Topic, sourceId: string): string {
  const index = topic.sources.findIndex((source) => source.id === sourceId);
  return index < 0 ? "E??" : `E${String(index + 1).padStart(2, "0")}`;
}

function renderHeader(topic: Topic): string {
  return `
    <header class="topbar">
      <a class="brand" href="#top" aria-label="异闻 PARALLAX 首页">
        <span class="brand-seal">异闻</span>
        <span class="brand-word">PARALLAX</span>
        <span class="brand-cn">历史观点空间</span>
      </a>
      <div class="topbar-status" aria-label="当前证据状态">
        <span class="live-dot"></span>
        冻结证据集 · 可逐条回查
      </div>
      <button class="pack-button" type="button" data-action="open-pack">
        <span>生成 SOURCE PACK</span>${icon.arrow}
      </button>
    </header>
    <section class="search-stage" id="top">
      <div class="search-copy">
        <p class="eyebrow">PERSPECTIVE RECONSTRUCTION / 视角重建引擎</p>
        <h1>不要问 AI 历史是什么。<br><em>去看当时的人怎样争论。</em></h1>
      </div>
      <form class="search-form" id="search-form" role="search">
        <label for="history-query">输入一个历史事件、观念或问题</label>
        <div class="search-input-wrap">
          <span class="search-index">⌕</span>
          <input id="history-query" name="query" type="search" autocomplete="off" placeholder="试试：五四运动 / 女性解放 / 自强不息" value="${escapeHtml(topic.title)}" />
          <button type="submit">重建观点空间 ${icon.arrow}</button>
        </div>
        ${state.searchError ? `<p class="search-error" role="status">冻结演示语料暂未覆盖“${escapeHtml(state.searchError)}”。请选择下方专题；系统不会为不存在的材料生成答案。</p>` : ""}
        <div class="query-presets" aria-label="可用专题">
          ${topics
            .map(
              (item) => `<button type="button" class="query-chip${item.id === topic.id ? " is-active" : ""}" data-topic-id="${item.id}">${escapeHtml(item.title)}</button>`,
            )
            .join("")}
        </div>
      </form>
    </section>`;
}

function renderTopicIntro(topic: Topic, sources: SourceRecord[]): string {
  const issueLocated = sources.filter((source) => source.evidenceLevel === "issue-located").length;
  const fixed = sources.filter((source) => source.evidenceLevel === "fixed-transcript").length;
  const indexed = sources.filter((source) => source.evidenceLevel === "index-only").length;
  return `
    <section class="topic-intro" aria-labelledby="topic-title">
      <div class="topic-count" aria-hidden="true">${String(topic.processedCount).padStart(2, "0")}</div>
      <div class="topic-title-block">
        <p class="eyebrow">SAME EVENT · DIFFERENT REALITIES</p>
        <h2 id="topic-title">${escapeHtml(topic.title)}</h2>
        <p class="topic-subtitle">${escapeHtml(topic.subtitle)}</p>
      </div>
      <div class="topic-evidence-summary">
        <p>${escapeHtml(topic.corpusLabel)}</p>
        <dl>
          <div><dt>原刊定位</dt><dd>${issueLocated}</dd></div>
          <div><dt>固定转录</dt><dd>${fixed}</dd></div>
          <div><dt>索引候选</dt><dd>${indexed}</dd></div>
        </dl>
        <button type="button" class="text-link" data-action="show-method">证据边界 ${icon.arrow}</button>
      </div>
    </section>`;
}

function renderTimeline(topic: Topic): string {
  const milestone = topic.milestones[state.cutoff];
  const progress = topic.milestones.length <= 1 ? 0 : (state.cutoff / (topic.milestones.length - 1)) * 100;
  return `
    <section class="time-control" aria-label="时间窗口">
      <div class="time-heading">
        <span>TIME WINDOW / 时间切片</span>
        <strong>截至 ${escapeHtml(milestone.label)}</strong>
      </div>
      <div class="timeline-shell" style="--timeline-progress:${progress}%">
        <input id="time-range" type="range" min="0" max="${topic.milestones.length - 1}" step="1" value="${state.cutoff}" aria-label="选择时间切片" />
        <div class="timeline-labels" aria-hidden="true">
          ${topic.milestones
            .map(
              (item, index) => `<span class="${index <= state.cutoff ? "is-past" : ""}" style="--point:${(index / (topic.milestones.length - 1)) * 100}%">${escapeHtml(item.label)}</span>`,
            )
            .join("")}
        </div>
      </div>
    </section>`;
}

function renderDivergence(topic: Topic, sources: SourceRecord[]): string {
  const visiblePerspectiveIds = new Set(sources.map((source) => source.perspectiveId));
  return `
    <section class="divergence-panel" aria-labelledby="divergence-title">
      <div class="section-number">01</div>
      <div class="divergence-copy">
        <p class="eyebrow">${escapeHtml(topic.divergence.title)}</p>
        <h3 id="divergence-title">${escapeHtml(topic.divergence.question)}</h3>
        <p>${escapeHtml(topic.divergence.explanation)}</p>
      </div>
      <div class="axis-wrap">
        <div class="axis-labels"><span>${escapeHtml(topic.divergence.left)}</span><span>${escapeHtml(topic.divergence.right)}</span></div>
        <div class="axis-line">
          ${topic.perspectives
            .filter((perspective) => visiblePerspectiveIds.has(perspective.id))
            .map(
              (perspective) => `
                <button class="axis-point" type="button" data-perspective-id="${perspective.id}" style="--position:${topic.divergence.positions[perspective.id]}%;--perspective:${perspective.color}" aria-label="${escapeHtml(perspective.label)}，位于分歧轴 ${topic.divergence.positions[perspective.id]}%">
                  <span></span><b>${escapeHtml(perspective.label)}</b>
                </button>`,
            )
            .join("")}
        </div>
      </div>
    </section>`;
}

function renderTabs(): string {
  const tabs: Array<{ id: ViewMode; label: string; en: string }> = [
    { id: "perspectives", label: "观点空间", en: "PERSPECTIVES" },
    { id: "compare", label: "并排对照", en: "COMPARE" },
    { id: "language", label: "语言迁移", en: "LANGUAGE" },
  ];
  return `
    <nav class="view-tabs" aria-label="分析视图" role="tablist">
      ${tabs
        .map(
          (tab, index) => `<button type="button" role="tab" data-view="${tab.id}" class="${state.view === tab.id ? "is-active" : ""}" aria-selected="${state.view === tab.id}" aria-controls="panel-${tab.id}" tabindex="${state.view === tab.id ? "0" : "-1"}"><span>0${index + 1}</span>${tab.label}<small>${tab.en}</small></button>`,
        )
        .join("")}
    </nav>`;
}

function renderClaimList(topic: Topic, title: string, label: string, claims: Topic["sharedFacts"], sourceIds: Set<string>): string {
  const visibleClaims = claims.filter((claim) => claim.evidenceIds.some((id) => sourceIds.has(id)));
  return `
    <section class="claim-block">
      <p class="eyebrow">${escapeHtml(label)}</p>
      <h3>${escapeHtml(title)}</h3>
      <ol>
        ${visibleClaims
          .map(
            (claim) => `
              <li>
                <span>${escapeHtml(claim.text)}</span>
                <span class="claim-evidence">
                  ${claim.evidenceIds
                    .filter((id) => sourceIds.has(id))
                    .map((id) => `<button type="button" data-source-id="${id}" aria-label="打开证据 ${sourceEvidenceCode(topic, id)}">${sourceEvidenceCode(topic, id)}</button>`)
                    .join("")}
                </span>
              </li>`,
          )
          .join("")}
      </ol>
    </section>`;
}

function renderPerspectives(topic: Topic, sources: SourceRecord[]): string {
  const sourceIds = new Set(sources.map((source) => source.id));
  return `
    <div class="perspectives-view view-panel" id="panel-perspectives" role="tabpanel">
      <div class="perspective-grid">
        ${topic.perspectives
          .map((perspective, index) => {
            const perspectiveSources = sources.filter((source) => source.perspectiveId === perspective.id);
            if (perspectiveSources.length === 0) return "";
            return `
              <article class="perspective-column" id="perspective-${perspective.id}" style="--perspective:${perspective.color}">
                <div class="perspective-index">0${index + 1}</div>
                <p class="perspective-kicker">${escapeHtml(perspective.kicker)}</p>
                <h3>${escapeHtml(perspective.label)}</h3>
                <p class="perspective-summary">${escapeHtml(perspective.summary)}</p>
                <div class="term-row">${perspective.terms.map((term) => `<span>${escapeHtml(term)}</span>`).join("")}</div>
                <div class="perspective-sources">
                  ${perspectiveSources.map((source) => sourceButton(source, true)).join("")}
                </div>
              </article>`;
          })
          .join("")}
      </div>
      <div class="claims-grid">
        ${renderClaimList(topic, "他们同意什么", "COMMON GROUND / 共同事实", topic.sharedFacts, sourceIds)}
        ${renderClaimList(topic, "他们在哪里分开", "FAULT LINES / 分歧", topic.differences, sourceIds)}
      </div>
      <section class="source-ledger" aria-labelledby="source-ledger-title">
        <div class="ledger-heading">
          <div><p class="eyebrow">SOURCE LEDGER / 来源账本</p><h3 id="source-ledger-title">先看证据，再接受结论</h3></div>
          <p>${sources.length} 条当前时间窗来源 · 点击任一记录查看原文、定位与证据等级</p>
        </div>
        <div class="source-grid">${sources.map((source) => sourceButton(source)).join("")}</div>
      </section>
    </div>`;
}

function renderCompare(topic: Topic, sources: SourceRecord[]): string {
  const visiblePerspectiveIds = new Set(sources.map((source) => source.perspectiveId));
  const perspectives = topic.perspectives.filter((perspective) => visiblePerspectiveIds.has(perspective.id));
  const sourceIds = new Set(sources.map((source) => source.id));
  return `
    <div class="compare-view view-panel" id="panel-compare" role="tabpanel">
      <div class="compare-intro">
        <div><p class="eyebrow">SIDE BY SIDE / 并排对照</p><h3>同一问题，不同现实</h3></div>
        <p>列不是“立场标签”，而是从当前文本样本中恢复的叙事重心。每个单元格都可沿证据编号回到来源。</p>
      </div>
      <div class="compare-table" style="--columns:${perspectives.length}">
        <div class="compare-corner">比较维度</div>
        ${perspectives
          .map(
            (perspective) => `<div class="compare-head" style="--perspective:${perspective.color}"><i></i><strong>${escapeHtml(perspective.label)}</strong><span>${sources.filter((source) => source.perspectiveId === perspective.id).length} 条来源</span></div>`,
          )
          .join("")}
        ${topic.comparisonRows
          .map(
            (row) => `
              <div class="compare-row-label">${escapeHtml(row.label)}<span>${row.evidenceIds.filter((id) => sourceIds.has(id)).map((id) => sourceEvidenceCode(topic, id)).join(" · ")}</span></div>
              ${perspectives.map((perspective) => `<div class="compare-cell">${escapeHtml(row.values[perspective.id] ?? "当前时间窗尚无文本")}</div>`).join("")}`,
          )
          .join("")}
      </div>
      <div class="compare-source-columns">
        ${perspectives
          .map(
            (perspective) => `<section style="--perspective:${perspective.color}"><h4>${escapeHtml(perspective.label)}的原始文本</h4>${sources
              .filter((source) => source.perspectiveId === perspective.id)
              .map((source) => sourceButton(source, true))
              .join("")}</section>`,
          )
          .join("")}
      </div>
    </div>`;
}

function renderLanguage(topic: Topic): string {
  const cutoff = currentCutoffDate(topic);
  const moments = topic.language.filter((moment) => moment.at <= cutoff);
  return `
    <div class="language-view view-panel" id="panel-language" role="tabpanel">
      <div class="language-intro">
        <div><p class="eyebrow">LANGUAGE SHIFT / 语言迁移</p><h3>词没有消失，重心在移动</h3></div>
        <p>词群来自冻结样本的人工核对与结构化归纳，只用于显示这组材料里的语言变化，不外推为全时代词频。</p>
      </div>
      <div class="language-river">
        ${moments
          .map(
            (moment, index) => `
              <article class="language-moment" style="--moment-index:${index}">
                <div class="moment-date"><span>${escapeHtml(moment.label)}</span><i></i></div>
                <div class="word-field">
                  ${moment.terms
                    .map(
                      (term, termIndex) => `<span style="--weight:${term.weight};--term-index:${termIndex}">${escapeHtml(term.word)}</span>`,
                    )
                    .join("")}
                </div>
                <p>${escapeHtml(moment.note)}</p>
              </article>`,
          )
          .join("")}
      </div>
    </div>`;
}

function renderMethodNote(topic: Topic): string {
  return `
    <section class="method-strip" id="method-note">
      <div class="section-number">02</div>
      <div>
        <p class="eyebrow">EVIDENCE BEFORE ANSWER / 证据先于结论</p>
        <h3>机器负责缩小阅读范围，人负责检查它有没有越界。</h3>
      </div>
      <p>${escapeHtml(topic.coverageNote)} AI 比较快照中的每条共同事实、分歧和叙事判断都绑定来源 ID；来源抽屉区分原刊、转录与索引。</p>
      <div class="method-legend">
        ${evidenceBadge("issue-located")}
        ${evidenceBadge("fixed-transcript")}
        ${evidenceBadge("index-only")}
      </div>
    </section>`;
}

function renderDrawer(source: SourceRecord | undefined): string {
  if (!source) return "";
  const perspective = currentTopic().perspectives.find((item) => item.id === source.perspectiveId);
  return `
    <div class="drawer-backdrop" data-action="close-drawer"></div>
    <aside class="evidence-drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <div class="drawer-header">
        <div><p class="eyebrow">EVIDENCE / ${source.evidenceLevel === "index-only" ? "题名证据" : "原文证据"}</p><span>${sourceEvidenceCode(currentTopic(), source.id)} · ${escapeHtml(source.id)}</span></div>
        <button type="button" class="icon-button" data-action="close-drawer" aria-label="关闭证据抽屉">${icon.close}</button>
      </div>
      <div class="drawer-body">
        <div class="drawer-source-meta">
          ${evidenceBadge(source.evidenceLevel, source.evidenceLabel)}
          <p>${escapeHtml(source.publication)} · ${escapeHtml(source.dateLabel)}</p>
        </div>
        <h2 id="drawer-title">${escapeHtml(source.title)}</h2>
        <p class="drawer-byline">${escapeHtml(source.author)} · ${escapeHtml(source.sourceKind)} · ${escapeHtml(source.location)}</p>
        <p class="excerpt-label">${source.evidenceLevel === "index-only" ? "INDEX TITLE / 题名字段" : "SOURCE EXCERPT / 原文摘录"}</p>
        <blockquote>${escapeHtml(source.excerpt)}</blockquote>
        <section class="drawer-analysis" style="--perspective:${perspective?.color ?? "#b8442f"}">
          <p class="eyebrow">WHY IT CLUSTERS HERE / 为什么归入“${escapeHtml(perspective?.label ?? "未归类") }”</p>
          <p>${escapeHtml(source.summary)}</p>
          <div class="term-row">${source.terms.map((term) => `<span>${escapeHtml(term)}</span>`).join("")}</div>
        </section>
        <section class="verification-card">
          <p class="eyebrow">VERIFICATION / 核验状态</p>
          <p>${escapeHtml(source.verification)}</p>
          <dl>
            <div><dt>刊物 / 载体</dt><dd>${escapeHtml(source.publication)}</dd></div>
            <div><dt>卷期</dt><dd>${escapeHtml(source.issue)}</dd></div>
            <div><dt>日期</dt><dd>${escapeHtml(source.dateLabel)}</dd></div>
            ${source.recordId ? `<div><dt>索引记录</dt><dd>${escapeHtml(source.recordId)}</dd></div>` : ""}
            ${source.revisionId ? `<div><dt>固定修订</dt><dd>${source.revisionId}</dd></div>` : ""}
          </dl>
        </section>
        <div class="drawer-links">
          ${source.transcriptUrl ? `<a href="${source.transcriptUrl}" target="_blank" rel="noreferrer">打开固定文本见证 ${icon.external}</a>` : ""}
          ${source.originalUrl ? `<a href="${source.originalUrl}" target="_blank" rel="noreferrer">回到原刊 / 原页入口 ${icon.external}</a>` : ""}
          ${!source.transcriptUrl && !source.originalUrl ? `<p>当前仅有《全国报刊索引》题名元数据；未提供无法核验的原文链接。</p>` : ""}
        </div>
      </div>
    </aside>`;
}

function renderPack(topic: Topic, sources: SourceRecord[]): string {
  if (!state.packOpen) return "";
  return `
    <div class="modal-backdrop" data-action="close-pack"></div>
    <section class="source-pack-modal" role="dialog" aria-modal="true" aria-labelledby="pack-title">
      <div class="pack-head">
        <div><p class="eyebrow">SOURCE PACK / 教学资料包</p><h2 id="pack-title">${escapeHtml(topic.title)} · 三方阅读包</h2></div>
        <button type="button" class="icon-button" data-action="close-pack" aria-label="关闭资料包">${icon.close}</button>
      </div>
      <p class="pack-lede">自动选取当前时间窗的来源、比较问题和证据定位。下载的是可编辑 JSON；打印会生成一份课堂讲义。</p>
      <div class="pack-preview">
        ${topic.perspectives
          .map((perspective) => {
            const selected = sources.find((source) => source.perspectiveId === perspective.id);
            if (!selected) return "";
            return `<article style="--perspective:${perspective.color}"><span>${icon.check}</span><div><p>${escapeHtml(perspective.label)}</p><strong>${escapeHtml(selected.title)}</strong><small>${escapeHtml(selected.publication)} · ${escapeHtml(selected.dateLabel)}</small></div></article>`;
          })
          .join("")}
      </div>
      <div class="pack-questions">
        <p class="eyebrow">DISCUSSION PROMPTS / 课堂问题</p>
        <ol>
          <li>${escapeHtml(topic.question)}</li>
          <li>${escapeHtml(topic.divergence.question)}</li>
          <li>哪一条 AI 归纳最需要回到原文重新检查？为什么？</li>
        </ol>
      </div>
      <div class="pack-actions">
        <button type="button" class="secondary-button" data-action="print-pack">打印讲义</button>
        <button type="button" class="primary-button" data-action="download-pack">下载资料包 JSON ${icon.download}</button>
      </div>
    </section>`;
}

function renderFooter(): string {
  return `
    <footer class="footer">
      <div><span class="brand-seal">异闻</span><strong>PARALLAX</strong></div>
      <p>不是替历史作答，而是恢复答案曾经分岔的地方。</p>
      <p>数据来源：全国报刊索引题名元数据、维基文库固定修订、芝加哥大学 ARTFL 民国期刊永久入口。访问核对：2026-08-24。</p>
    </footer>`;
}

function render(): void {
  const topic = currentTopic();
  const sources = visibleSources(topic);
  const drawerSource = allSources.find((source) => source.id === state.drawerSourceId);
  const overlayOpen = Boolean(drawerSource || state.packOpen);
  app.innerHTML = `
    <div class="page-shell" ${overlayOpen ? "inert" : ""}>
      ${renderHeader(topic)}
      <main id="workspace">
        ${renderTopicIntro(topic, sources)}
        ${renderTimeline(topic)}
        ${renderDivergence(topic, sources)}
        ${renderTabs()}
        <section class="workspace-panel" aria-live="polite">
          ${state.view === "perspectives" ? renderPerspectives(topic, sources) : ""}
          ${state.view === "compare" ? renderCompare(topic, sources) : ""}
          ${state.view === "language" ? renderLanguage(topic) : ""}
        </section>
        ${renderMethodNote(topic)}
      </main>
      ${renderFooter()}
    </div>
    ${renderDrawer(drawerSource)}
    ${renderPack(topic, sources)}
  `;
  bindEvents();
  document.body.classList.toggle("has-overlay", overlayOpen);
  if (overlayOpen) {
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(".evidence-drawer .icon-button, .source-pack-modal .icon-button")?.focus();
    });
  } else if (returnFocusSelector) {
    const selector = returnFocusSelector;
    returnFocusSelector = null;
    window.requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus());
  }
}

function closeDrawer(): void {
  state.drawerSourceId = null;
  render();
}

function closePack(): void {
  state.packOpen = false;
  render();
}

function chooseTopic(topicId: string): void {
  const topic = topics.find((item) => item.id === topicId);
  if (!topic) return;
  state.topicId = topic.id;
  state.cutoff = topic.milestones.length - 1;
  state.drawerSourceId = null;
  state.packOpen = false;
  state.searchError = null;
  render();
  window.requestAnimationFrame(() => document.querySelector("#workspace")?.scrollIntoView({ behavior: "smooth", block: "start" }));
}

function handleSearch(form: HTMLFormElement): void {
  const data = new FormData(form);
  const query = String(data.get("query") ?? "").trim().toLocaleLowerCase();
  if (!query) return;
  const match = topics.find((topic) => [topic.title, ...topic.aliases].some((alias) => query.includes(alias.toLocaleLowerCase()) || alias.toLocaleLowerCase().includes(query)));
  if (match) {
    chooseTopic(match.id);
  } else {
    state.searchError = query;
    render();
    window.requestAnimationFrame(() => document.querySelector<HTMLInputElement>("#history-query")?.focus());
  }
}

function downloadPack(topic: Topic, sources: SourceRecord[]): void {
  const selectedSources = topic.perspectives
    .map((perspective) => sources.find((source) => source.perspectiveId === perspective.id))
    .filter((source): source is SourceRecord => Boolean(source));
  const payload = {
    schema_version: "1.0.0",
    generated_at: new Date().toISOString(),
    title: `${topic.title} · PARALLAX SOURCE PACK`,
    scope: topic.coverageNote,
    guiding_questions: [topic.question, topic.divergence.question, "哪一条 AI 归纳最需要回到原文重新检查？为什么？"],
    sources: selectedSources.map((source) => ({
      id: source.id,
      perspective: topic.perspectives.find((item) => item.id === source.perspectiveId)?.label,
      title: source.title,
      publication: source.publication,
      author: source.author,
      date: source.dateLabel,
      issue: source.issue,
      excerpt: source.excerpt,
      evidence_level: source.evidenceLevel,
      verification: source.verification,
      transcript_url: source.transcriptUrl ?? null,
      original_url: source.originalUrl ?? null,
      record_id: source.recordId ?? null,
    })),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `PARALLAX-${topic.id}-source-pack.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function bindEvents(): void {
  document.querySelector<HTMLFormElement>("#search-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    handleSearch(event.currentTarget as HTMLFormElement);
  });

  document.querySelectorAll<HTMLElement>("[data-topic-id]").forEach((button) => {
    button.addEventListener("click", () => chooseTopic(button.dataset.topicId ?? ""));
  });

  document.querySelector<HTMLInputElement>("#time-range")?.addEventListener("input", (event) => {
    state.cutoff = Number((event.currentTarget as HTMLInputElement).value);
    state.drawerSourceId = null;
    render();
  });

  document.querySelectorAll<HTMLElement>("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      state.view = (button.dataset.view ?? "perspectives") as ViewMode;
      render();
      window.requestAnimationFrame(() => document.querySelector(".workspace-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    });
    button.addEventListener("keydown", (event) => {
      const order: ViewMode[] = ["perspectives", "compare", "language"];
      const current = order.indexOf((button.dataset.view ?? "perspectives") as ViewMode);
      let next = current;
      if (event.key === "ArrowRight") next = (current + 1) % order.length;
      else if (event.key === "ArrowLeft") next = (current - 1 + order.length) % order.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = order.length - 1;
      else return;
      event.preventDefault();
      state.view = order[next];
      render();
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-view="${state.view}"]`)?.focus());
    });
  });

  document.querySelectorAll<HTMLElement>("[data-source-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.drawerSourceId = button.dataset.sourceId ?? null;
      returnFocusSelector = state.drawerSourceId ? `[data-source-id="${state.drawerSourceId}"]` : null;
      render();
    });
  });

  document.querySelectorAll<HTMLElement>("[data-perspective-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.view = "perspectives";
      render();
      window.requestAnimationFrame(() => document.querySelector(`#perspective-${button.dataset.perspectiveId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    });
  });

  document.querySelectorAll<HTMLElement>("[data-action='close-drawer']").forEach((button) => {
    button.addEventListener("click", closeDrawer);
  });

  document.querySelector<HTMLElement>("[data-action='open-pack']")?.addEventListener("click", () => {
    returnFocusSelector = "[data-action='open-pack']";
    state.packOpen = true;
    render();
  });

  document.querySelectorAll<HTMLElement>("[data-action='close-pack']").forEach((button) => {
    button.addEventListener("click", closePack);
  });

  document.querySelector<HTMLElement>("[data-action='download-pack']")?.addEventListener("click", () => downloadPack(currentTopic(), visibleSources(currentTopic())));
  document.querySelector<HTMLElement>("[data-action='print-pack']")?.addEventListener("click", () => window.print());
  document.querySelector<HTMLElement>("[data-action='show-method']")?.addEventListener("click", () => document.querySelector("#method-note")?.scrollIntoView({ behavior: "smooth" }));
}

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (state.drawerSourceId) closeDrawer();
  else if (state.packOpen) closePack();
});

render();

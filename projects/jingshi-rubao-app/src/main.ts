import "./style.css";
import exhibit from "./data/exhibit.json";

type ExhibitRecord = (typeof exhibit.records)[number];

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
  throw new Error("#app was not found");
}

const matchLabel: Record<string, string> = {
  normalized_substring: "原字连续出现",
  accepted_historical_variant: "历史异体字",
  api_fuzzy_candidate: "接口模糊候选",
};

const characters = [...exhibit.phrase];

app.innerHTML = `
  <div class="grain" aria-hidden="true"></div>
  <div class="inspection-light" aria-hidden="true"></div>

  <header class="masthead">
    <a class="wordmark" href="#top" aria-label="经史入题，返回开头">
      <span class="wordmark-cn">经史入题</span>
      <span class="wordmark-en">Classics into Headlines</span>
    </a>
    <div class="masthead-meta">
      <span>1833—1949</span>
      <span class="status-dot">研究原型</span>
    </div>
    <div class="masthead-actions">
      <a class="text-link" href="/workbench.html">七句校样台</a>
      <button class="text-button" id="research-toggle" type="button" aria-pressed="false">
        显影研究层
      </button>
      <button class="sound-button" id="sound-toggle" type="button" aria-pressed="false">
        <span class="sound-glyph" aria-hidden="true"></span>
        声音
      </button>
    </div>
  </header>

  <main id="top">
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-copy">
        <p class="eyebrow">一条古语的近代题名证据谱系</p>
        <h1 id="hero-title">
          一句话，<br />
          经过铅字，<br />
          <em>变成时代的题目。</em>
        </h1>
        <p class="hero-lead">
          不讲“百年中国”的空泛故事。只追踪四个字，逐条查看它怎样从经义、
          校训、体育、御侮和抗战语境中显影。
        </p>
        <button class="press-button" id="enter-press" type="button">
          <span>把纸送进印刷机</span>
          <span aria-hidden="true">↘</span>
        </button>
      </div>

      <div class="press-stage" aria-label="自强不息四枚铅字的三维排版装置">
        <div class="press-frame press-frame-back" aria-hidden="true"></div>
        <div class="type-bed">
          ${characters
            .map(
              (character, index) => `
                <span class="lead-type" style="--i:${index}" aria-hidden="true">
                  <span class="lead-face">${character}</span>
                  <span class="lead-side"></span>
                </span>
              `,
            )
            .join("")}
        </div>
        <div class="paper-feed" aria-hidden="true">
          <p>${escapeHtml(exhibit.source_context_original.replace("自強不息。", ""))}</p>
          <strong>自强不息</strong>
          <small>《周易》作品实体已对齐 / 原句固定修订已核验</small>
        </div>
        <div class="press-frame press-frame-front" aria-hidden="true"></div>
        <p class="stage-caption">移动光束，检查铅字表面</p>
      </div>

      <aside class="hero-index" aria-label="当前数据边界">
        <p>当前切片</p>
        <strong>${exhibit.candidate_pool.string_supported_phrase_links}</strong>
        <span>条字符串或历史异体字支持的题名候选</span>
        <small>不是全国总量，也不是正文命中</small>
      </aside>
    </section>

    <section class="journey" id="journey" aria-labelledby="journey-title">
      <div class="journey-heading">
        <div>
          <p class="eyebrow">印次 01 / 研究切片</p>
          <h2 id="journey-title">让八张纸，依次经过你。</h2>
        </div>
        <p>
          横向滑动或使用方向键。每张纸是一条真实索引记录；
          推断和缺证会在研究层中单独显影。
        </p>
      </div>

      <div class="press-line" aria-hidden="true">
        <span></span><span></span><span></span><span></span>
      </div>

      <div class="paper-track" id="paper-track" role="list" aria-label="八条报刊题名候选">
        ${exhibit.records
          .map((record, index) => renderPaper(record, index))
          .join("")}
      </div>

      <div class="track-footer">
        <div class="track-progress" aria-hidden="true">
          <span id="track-progress-bar"></span>
        </div>
        <p><kbd>←</kbd><kbd>→</kbd> 切换印次 · 点击纸面展开证据</p>
      </div>
    </section>

    <section class="method" aria-labelledby="method-title">
      <p class="method-number">证据，不是气氛</p>
      <div>
        <h2 id="method-title">每一次“出现”，都要说明自己凭什么成立。</h2>
        <p>
          古典原句已经固定到不可变修订；近代报刊端仍把原始索引、
          字符串匹配、研究解释和缺失原页拆开。AIGC 以后只负责环境与转场，
          永远不能替史料开口。
        </p>
        <a class="method-link" href="/workbench.html">进入七句证据校样台 →</a>
      </div>
      <ol class="evidence-scale">
        <li class="active"><span>01</span>古典原句</li>
        <li class="active"><span>02</span>题名索引</li>
        <li><span>03</span>原页核验</li>
        <li><span>04</span>双人复用标注</li>
      </ol>
    </section>
  </main>

  <div class="drawer-scrim" id="drawer-scrim" aria-hidden="true"></div>
  <aside
    class="evidence-drawer"
    id="evidence-drawer"
    role="dialog"
    aria-modal="true"
    aria-labelledby="drawer-title"
    aria-hidden="true"
    inert
  >
    <button class="drawer-close" id="drawer-close" type="button" aria-label="关闭证据抽屉">×</button>
    <div id="drawer-content"></div>
  </aside>

  <footer>
    <p>《经史入题》· 上海图书馆开放数据竞赛研究原型</p>
    <p>
      数据快照 2026-07-30 ·
      <a href="/rights.html">来源与权利</a> ·
      <a href="/source-manifest.json" target="_blank" rel="noreferrer">公开来源清单</a>
    </p>
  </footer>
`;

function renderPaper(record: ExhibitRecord, index: number): string {
  const authors = record.authors.length > 0 ? record.authors.join("、") : "作者未载";
  const isVariant = record.match_type === "accepted_historical_variant";
  return `
    <article
      class="paper ${index === 0 ? "is-current" : ""}"
      role="listitem"
      aria-current="${index === 0 ? "true" : "false"}"
      tabindex="${index === 0 ? "0" : "-1"}"
      data-index="${index}"
    >
      <div class="paper-edge" aria-hidden="true"></div>
      <div class="paper-topline">
        <span>${String(record.sequence).padStart(2, "0")}</span>
        <span>${record.year}</span>
      </div>
      <p class="paper-magazine">${escapeHtml(record.magazine)}</p>
      <h3>${highlightPhrase(record.title)}</h3>
      <div class="paper-impression" aria-hidden="true">${isVariant ? "彊" : "强"}</div>
      <div class="paper-foot">
        <span>${escapeHtml(authors)}</span>
        <span>${escapeHtml(record.page || "页码未载")}</span>
      </div>
      <button class="evidence-trigger" type="button" data-open="${index}">
        查看这一印的证据
      </button>
      <p class="research-annotation">
        <span>研究提示</span>${escapeHtml(record.editorial_note)}
      </p>
    </article>
  `;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function highlightPhrase(value: string): string {
  return escapeHtml(value)
    .replaceAll("自强不息", "<mark>自强不息</mark>")
    .replaceAll("自強不息", "<mark>自強不息</mark>")
    .replaceAll("自彊不息", "<mark>自彊不息</mark>");
}

let currentIndex = 0;
let soundEnabled = false;
let audioContext: AudioContext | null = null;

const papers = [...document.querySelectorAll<HTMLElement>(".paper")];
const track = document.querySelector<HTMLElement>("#paper-track");
const drawer = document.querySelector<HTMLElement>("#evidence-drawer");
const drawerContent = document.querySelector<HTMLElement>("#drawer-content");
const drawerScrim = document.querySelector<HTMLElement>("#drawer-scrim");
const researchToggle = document.querySelector<HTMLButtonElement>("#research-toggle");
const soundToggle = document.querySelector<HTMLButtonElement>("#sound-toggle");
const progressBar = document.querySelector<HTMLElement>("#track-progress-bar");
const backgroundRegions = [
  ...document.querySelectorAll<HTMLElement>("header, main, footer"),
];
let drawerReturnFocus: HTMLElement | null = null;

function selectPaper(index: number, scroll = true): void {
  const bounded = Math.max(0, Math.min(exhibit.records.length - 1, index));
  currentIndex = bounded;
  papers.forEach((paper, paperIndex) => {
    const selected = paperIndex === bounded;
    paper.classList.toggle("is-current", selected);
    paper.setAttribute("aria-current", String(selected));
    paper.tabIndex = selected ? 0 : -1;
  });
  progressBar?.style.setProperty(
    "--progress",
    `${((bounded + 1) / exhibit.records.length) * 100}%`,
  );
  if (scroll) {
    papers[bounded]?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "nearest",
      inline: "center",
    });
  }
  playImpression();
}

function openDrawer(index: number, opener?: HTMLElement): void {
  const record = exhibit.records[index];
  if (!record || !drawer || !drawerContent || !drawerScrim) return;
  drawerReturnFocus =
    opener ??
    (document.activeElement instanceof HTMLElement
      ? document.activeElement
      : papers[index] ?? null);
  selectPaper(index, false);
  const authorText = record.authors.length ? record.authors.join("、") : "接口未载";
  drawerContent.innerHTML = `
    <p class="drawer-kicker">印次 ${String(record.sequence).padStart(2, "0")} · ${record.year}</p>
    <h2 id="drawer-title">${highlightPhrase(record.title)}</h2>
    <dl class="evidence-list">
      <div><dt>刊物</dt><dd>${escapeHtml(record.magazine)}</dd></div>
      <div><dt>作者</dt><dd>${escapeHtml(authorText)}</dd></div>
      <div><dt>卷 / 期</dt><dd>${escapeHtml(
        [record.volume, record.issue].filter(Boolean).join(" / ") || "接口未载",
      )}</dd></div>
      <div><dt>页码</dt><dd>${escapeHtml(record.page || "接口未载")}</dd></div>
      <div><dt>匹配方式</dt><dd>${matchLabel[record.match_type] ?? record.match_type}</dd></div>
    </dl>
    <div class="evidence-stamp">
      <span>当前证据</span>
      <strong>题名与索引元数据</strong>
      <p>原页尚未核验，因此不能据此声称正文引用，也不能虚构作者意图。</p>
    </div>
    <div class="drawer-source">
      <p>来源数据集</p>
      <strong>${escapeHtml(record.source_dataset)}</strong>
      <code>${record.record_id}</code>
    </div>
    <div class="drawer-source">
      <p>古典端固定见证</p>
      <strong>${escapeHtml(exhibit.source_phrase_witness.quote_original)}</strong>
      <a href="${escapeHtml(exhibit.source_phrase_witness.permanent_url)}" target="_blank" rel="noreferrer">
        ${escapeHtml(exhibit.source_phrase_witness.provider)} · 修订 ${exhibit.source_phrase_witness.revision_id}
      </a>
    </div>
    <p class="drawer-boundary">${escapeHtml(exhibit.claim_boundary)}</p>
  `;
  drawer.classList.add("is-open");
  drawer.inert = false;
  drawerScrim.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  backgroundRegions.forEach((region) => {
    region.inert = true;
  });
  document.body.classList.add("drawer-open");
  document
    .querySelector<HTMLButtonElement>("#drawer-close")
    ?.focus({ preventScroll: true });
  playImpression(true);
}

function closeDrawer(): void {
  if (!drawer || !drawerScrim) return;
  drawer.classList.remove("is-open");
  drawer.inert = true;
  drawerScrim.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  backgroundRegions.forEach((region) => {
    region.inert = false;
  });
  document.body.classList.remove("drawer-open");
  drawerReturnFocus?.focus();
  drawerReturnFocus = null;
}

function trapDrawerFocus(event: KeyboardEvent): void {
  if (
    event.key !== "Tab" ||
    !drawer ||
    !drawer.classList.contains("is-open")
  ) {
    return;
  }
  const focusable = [
    ...drawer.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ].filter((element) => !element.inert && element.getClientRects().length > 0);
  if (focusable.length === 0) {
    event.preventDefault();
    drawer.focus();
    return;
  }
  const first = focusable[0];
  const current = focusable.indexOf(document.activeElement as HTMLElement);
  const next = event.shiftKey
    ? current <= 0
      ? focusable.length - 1
      : current - 1
    : current < 0 || current === focusable.length - 1
      ? 0
      : current + 1;
  event.preventDefault();
  (focusable[next] ?? first).focus({ preventScroll: true });
}

function playImpression(deeper = false): void {
  if (!soundEnabled) return;
  audioContext ??= new AudioContext();
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(deeper ? 76 : 112, now);
  oscillator.frequency.exponentialRampToValueAtTime(42, now + 0.09);
  filter.type = "lowpass";
  filter.frequency.value = deeper ? 310 : 520;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(deeper ? 0.22 : 0.1, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  oscillator.connect(filter).connect(gain).connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.13);
}

papers.forEach((paper, index) => {
  paper.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    if (target.closest("[data-open]")) return;
    selectPaper(index);
  });
  paper.addEventListener("focus", () => selectPaper(index, false));
  paper.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      selectPaper(currentIndex + 1);
      papers[currentIndex]?.focus({ preventScroll: true });
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectPaper(currentIndex - 1);
      papers[currentIndex]?.focus({ preventScroll: true });
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openDrawer(index, paper);
    }
  });
});

document.querySelectorAll<HTMLElement>("[data-open]").forEach((button) => {
  button.addEventListener("click", () => {
    openDrawer(Number(button.dataset.open), button);
  });
});

document.querySelector("#drawer-close")?.addEventListener("click", closeDrawer);
drawerScrim?.addEventListener("click", closeDrawer);
document.addEventListener("keydown", (event) => {
  trapDrawerFocus(event);
  if (event.key === "Escape" && drawer?.classList.contains("is-open")) {
    closeDrawer();
  }
});

researchToggle?.addEventListener("click", () => {
  const active = document.body.classList.toggle("research-mode");
  researchToggle.setAttribute("aria-pressed", String(active));
  researchToggle.textContent = active ? "收起研究层" : "显影研究层";
});

soundToggle?.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundToggle.setAttribute("aria-pressed", String(soundEnabled));
  soundToggle.classList.toggle("is-active", soundEnabled);
  if (soundEnabled) playImpression(true);
});

document.querySelector("#enter-press")?.addEventListener("click", () => {
  document.querySelector("#journey")?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });
  window.setTimeout(() => papers[0]?.focus({ preventScroll: true }), 500);
  playImpression(true);
});

track?.addEventListener("scroll", () => {
  const center = track.scrollLeft + track.clientWidth / 2;
  let nearest = 0;
  let distance = Number.POSITIVE_INFINITY;
  papers.forEach((paper, index) => {
    const paperCenter = paper.offsetLeft + paper.offsetWidth / 2;
    const nextDistance = Math.abs(paperCenter - center);
    if (nextDistance < distance) {
      distance = nextDistance;
      nearest = index;
    }
  });
  if (nearest !== currentIndex) selectPaper(nearest, false);
});

window.addEventListener("pointermove", (event) => {
  const x = event.clientX / window.innerWidth;
  const y = event.clientY / window.innerHeight;
  document.documentElement.style.setProperty("--pointer-x", `${event.clientX}px`);
  document.documentElement.style.setProperty("--pointer-y", `${event.clientY}px`);
  document.documentElement.style.setProperty("--tilt-x", `${(0.5 - y) * 9}deg`);
  document.documentElement.style.setProperty("--tilt-y", `${(x - 0.5) * 11}deg`);
});

selectPaper(0, false);

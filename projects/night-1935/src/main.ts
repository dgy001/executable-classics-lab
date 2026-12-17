import "./style.css";
import type {
  EvidenceClaim,
  EvidenceLevel,
  NightData,
  PlaybillEcho,
  SourceRef,
} from "./types";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App root is missing.");

const AUDIO_YIYONGJUN = "./media/archive/yiyongjun-official.mp3";
const VIDEO_AFENG = "./media/archive/fengyun-afeng-excerpt.mp4";
const AUDIO_YIYONGJUN_SOURCE =
  "https://img.library.sh.cn/dy/audio/6q34hfow6ddeokg2/audio.m3u8";
const VIDEO_AFENG_SOURCE =
  "https://img.library.sh.cn/dy/video/mv2ctivyawltih5l/movie.m3u8";

const numberFormatter = new Intl.NumberFormat("zh-CN", {
  minimumIntegerDigits: 2,
});

function evidenceButton(claimId: string, label = "核验") {
  return `
    <button class="evidence-link" type="button" data-evidence="${claimId}" aria-label="查看这条陈述的证据">
      <span class="evidence-link__dot" aria-hidden="true"></span>
      ${label}
    </button>
  `;
}

function pageTemplate() {
  return `
    <canvas id="cinema-canvas" class="cinema-canvas" aria-hidden="true"></canvas>
    <div class="film-grain" aria-hidden="true"></div>
    <div class="scroll-progress" aria-hidden="true"><span></span></div>

    <header class="site-header">
      <a class="brand" href="#act-1" aria-label="1935·从银幕响起首页">
        <img src="./logo.svg" alt="" width="42" height="42" />
        <span class="brand__name">从银幕响起</span>
        <span class="brand__date">1935.05.24</span>
      </a>
      <nav class="act-nav" aria-label="五幕导航">
        ${["入夜", "抵达", "开场", "歌声", "余响"]
          .map(
            (label, index) => `
              <a href="#act-${index + 1}" data-act-link="${index + 1}">
                <span>0${index + 1}</span>${label}
              </a>`,
          )
          .join("")}
      </nav>
      <div class="header-actions">
        <button class="text-button" id="evidence-mode" type="button" aria-pressed="false">
          证据显影
        </button>
        <button class="round-button" id="open-evidence" type="button" aria-label="打开证据抽屉">
          <span aria-hidden="true">⌁</span>
        </button>
      </div>
    </header>

    <main id="story">
      <section class="hero act" id="act-1" data-act="1" aria-labelledby="hero-title">
        <div class="hero__plate" aria-hidden="true"></div>
        <div class="hero__veil" aria-hidden="true"></div>
        <div class="hero__content">
          <p class="eyebrow"><span>上海</span><span>星期五</span><span>一九三五</span></p>
          <div class="hero__date" aria-label="1935年5月24日">
            <span>19</span><span>35</span>
          </div>
          <h1 id="hero-title">
            <span>从</span><span>银幕</span><span>响起</span>
          </h1>
          <p class="hero__lede">
            一座戏院，一部电影，一首歌。<br />
            只重建一个有证据的首映夜。
          </p>
          <div class="hero__actions">
            <a class="primary-action" href="#act-2">
              <span>走进入夜</span><span aria-hidden="true">↓</span>
            </a>
            ${evidenceButton("claim-premiere-event", "首映事件")}
          </div>
        </div>
        <div class="hero__annotation annotation">
          <span class="annotation__index">情境 01</span>
          <span>AIGC情境重构</span>
          <small>虚构无名观众，不对应任何真实人物</small>
        </div>
        <div class="hero__fact">
          <time datetime="1935-05-24">1935年5月24日</time>
          <p>《风云儿女》在金城大戏院首映。</p>
          ${evidenceButton("claim-premiere-event")}
        </div>
        <div class="scroll-cue" aria-hidden="true">
          <span>SCROLL TO PROJECT</span><i></i>
        </div>
      </section>

      <section class="act act--arrival" id="act-2" data-act="2" aria-labelledby="act-2-title">
        <div class="act__number" aria-hidden="true">02</div>
        <div class="act__heading">
          <p class="eyebrow">第二幕 · 抵达</p>
          <h2 id="act-2-title">同一座建筑，<br />两个名字。</h2>
          <p class="act__intro">
            海报与今日建筑并置，时间不靠想象补齐，而靠实体关系接合。
          </p>
        </div>

        <div class="archive-stage">
          <figure class="archive-sheet archive-sheet--poster">
            <div class="archive-sheet__pin" aria-hidden="true"></div>
            <img
              src="./media/archive/premiere-poster.jpg"
              alt="上海图书馆数据中的《风云儿女》首映事件海报"
              loading="lazy"
            />
            <figcaption>
              <span>原始史料 · 首映事件图像</span>
              ${evidenceButton("claim-premiere-event")}
            </figcaption>
          </figure>
          <figure class="archive-sheet archive-sheet--building">
            <img
              src="./media/archive/huangpu-theatre.jpg"
              alt="上海图书馆建筑数据中的黄浦剧场"
              loading="lazy"
            />
            <figcaption>
              <span>原始史料 · 黄浦剧场建筑</span>
              ${evidenceButton("claim-theater-identity")}
            </figcaption>
          </figure>
          <div class="venue-thread" aria-label="场馆名称关系">
            <span class="venue-thread__past">金城大戏院</span>
            <i aria-hidden="true"></i>
            <span class="venue-thread__today">黄浦剧场</span>
            ${evidenceButton("claim-theater-identity", "旧名 / 今名")}
          </div>
        </div>

        <aside class="fact-ledger">
          <p class="fact-ledger__label">场馆检片记录</p>
          <dl>
            <div>
              <dt>首映时旧名</dt>
              <dd>金城大戏院 ${evidenceButton("claim-theater-identity")}</dd>
            </div>
            <div>
              <dt>今天的名字</dt>
              <dd>黄浦剧场 ${evidenceButton("claim-theater-identity")}</dd>
            </div>
            <div>
              <dt>现址</dt>
              <dd>北京东路780号 ${evidenceButton("claim-theater-address")}</dd>
            </div>
            <div class="fact-ledger__missing">
              <dt>当晚票价</dt>
              <dd>官方数据未见记录 ${evidenceButton("claim-ticket-unknown")}</dd>
            </div>
          </dl>
        </aside>
      </section>

      <section class="act act--film" id="act-3" data-act="3" aria-labelledby="act-3-title">
        <div class="act__number" aria-hidden="true">03</div>
        <div class="act__heading act__heading--right">
          <p class="eyebrow">第三幕 · 开场</p>
          <h2 id="act-3-title">一部电影，<br />逐格显影。</h2>
          <p class="act__intro">
            作品、主创、剧照和片段来自同一条馆藏关系链。
          </p>
        </div>

        <div class="film-strip" aria-label="《风云儿女》馆藏剧照">
          <figure>
            <img src="./media/archive/still-lu-wang.jpg" alt="陆露明与王人美剧照" loading="lazy" />
            <figcaption>陆露明 · 王人美</figcaption>
          </figure>
          <figure>
            <img src="./media/archive/still-yuan-wang.jpg" alt="袁牧之与王人美剧照" loading="lazy" />
            <figcaption>袁牧之 · 王人美</figcaption>
          </figure>
          <figure>
            <img src="./media/archive/still-wang.jpg" alt="王人美剧照" loading="lazy" />
            <figcaption>王人美</figcaption>
          </figure>
        </div>

        <div class="film-record">
          <div class="film-record__meta">
            <span>馆藏电影记录</span><span>1935</span>
          </div>
          <h3>《风云儿女》</h3>
          <p>有声 · 黑白 · 艺术片 ${evidenceButton("claim-movie-record")}</p>
          <p class="film-record__credits">
            编剧：夏衍、田汉<br />
            导演：许幸之<br />
            演员：王人美、袁牧之
            ${evidenceButton("claim-movie-contributors")}
          </p>
          <button
            class="media-trigger"
            type="button"
            aria-pressed="false"
            data-media-trigger="archive-film"
            data-media-src="${VIDEO_AFENG}"
          >
            <span class="media-trigger__icon" aria-hidden="true">▶</span>
            <span data-media-label>播放馆藏电影摘录 · 65秒</span>
          </button>
        </div>

        <div class="projection-window">
          <video
            id="archive-film"
            playsinline
            controls
            preload="metadata"
            poster="./media/archive/still-wang.jpg"
            aria-label="《风云儿女》馆藏电影摘录"
          ></video>
          <div class="projection-window__label">
            <span>原始史料 · 上海图书馆馆藏电影 · 比赛技术副本</span>
            <a href="${VIDEO_AFENG_SOURCE}" target="_blank" rel="noreferrer">官方源 ↗</a>
          </div>
        </div>
      </section>

      <section class="act act--sound" id="act-4" data-act="4" aria-labelledby="act-4-title">
        <div class="act__number" aria-hidden="true">04</div>
        <div class="sound-disc" aria-hidden="true">
          <div class="sound-disc__rings"></div>
          <span>义勇军进行曲</span>
        </div>
        <div class="act__heading">
          <p class="eyebrow">第四幕 · 歌声</p>
          <h2 id="act-4-title">声音必须由你<br />亲手唤醒。</h2>
          <p class="act__intro">
            页面不会替你播放。按下按钮之后，官方馆藏音频才从银幕中响起。
          </p>
          <button
            class="sound-trigger"
            type="button"
            aria-pressed="false"
            data-media-trigger="archive-audio"
            data-media-src="${AUDIO_YIYONGJUN}"
          >
            <span class="sound-trigger__pulse" aria-hidden="true"></span>
            <span data-media-label>播放馆藏音频 · 48秒</span>
            <small>《义勇军进行曲》</small>
          </button>
          <audio id="archive-audio" preload="none" aria-label="《义勇军进行曲》官方馆藏音频"></audio>
          <p class="sound-claim">
            黄浦剧场事件记录称，片中主题歌由这次首映唱响并传播。
            ${evidenceButton("claim-song-spread")}
          </p>
          <a class="media-source-link" href="${AUDIO_YIYONGJUN_SOURCE}" target="_blank" rel="noreferrer">
            原始史料 · 上海图书馆馆藏音频 · 官方源 ↗
          </a>
        </div>
        <div class="sound-wave" aria-hidden="true">
          ${Array.from(
            { length: 40 },
            (_, index) => `<i style="--i:${index};--h:${12 + ((index * 7) % 39)}"></i>`,
          ).join("")}
        </div>
      </section>

      <section class="act act--echo" id="act-5" data-act="5" aria-labelledby="act-5-title">
        <div class="act__number" aria-hidden="true">05</div>
        <div class="act__heading">
          <p class="eyebrow">第五幕 · 灯亮之后</p>
          <h2 id="act-5-title">把证据放回<br />它该在的位置。</h2>
          <p class="act__intro">
            这一夜不以统计数字收场。建筑留在北京东路，电影与歌声也仍有馆藏可循。
          </p>
        </div>

        <div class="final-dossier">
          <figure class="final-dossier__image">
            <img
              src="./media/archive/huangpu-theatre.jpg"
              alt="黄浦剧场建筑馆藏图"
              loading="lazy"
            />
            <figcaption>原始史料 · 黄浦剧场建筑馆藏图</figcaption>
          </figure>
          <div class="final-dossier__copy">
            <p class="eyebrow">TODAY · 北京东路780号</p>
            <h3>歌声离开银幕，<br />剧场仍在。</h3>
            <dl class="venue-continuity">
              <div><dt>1935</dt><dd>金城大戏院</dd></div>
              <div><dt>今天</dt><dd>黄浦剧场</dd></div>
              <div><dt>地址</dt><dd>北京东路780号</dd></div>
            </dl>
            <button class="primary-action primary-action--button" id="open-final-evidence" type="button">
              <span>打开全部证据</span><span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>

        <aside class="playbill-footnote" aria-label="897条后世戏单的数据边界">
          <div>
            <p class="eyebrow">研究附录 · 不参与首映夜复原</p>
            <strong>这897条戏单，没有被拿来“还原”这一夜。</strong>
          </div>
          <p>
            全量核验后，没有一条落在1930—1949年。它们只证明上海剧场文化在后来仍有回声，
            不用于推测1935年的节目、票价或观众。
          </p>
          ${evidenceButton("claim-playbill-not-1935", "查看核验方法")}
        </aside>
      </section>
    </main>

    <footer class="site-footer">
      <div>
        <img src="./logo.svg" alt="" width="48" height="48" />
        <p>1935·从银幕响起</p>
      </div>
      <p>原始史料 · 关联推导 · AIGC情境重构<br />所有公开史实均可回到字段与URI。</p>
      <button class="text-button" id="open-sources" type="button">来源清单</button>
    </footer>

    <dialog class="evidence-drawer" id="evidence-drawer" aria-labelledby="evidence-title">
      <div class="evidence-drawer__chrome">
        <div>
          <p class="eyebrow">SOURCE DESK · 证据台</p>
          <h2 id="evidence-title">每句话，从哪里来？</h2>
        </div>
        <button class="round-button" id="close-evidence" type="button" aria-label="关闭证据抽屉">×</button>
      </div>
      <div class="evidence-filters" role="group" aria-label="筛选证据等级">
        <button type="button" data-filter="all" aria-pressed="true">全部</button>
        <button type="button" data-filter="raw" aria-pressed="false">原始史料</button>
        <button type="button" data-filter="derived" aria-pressed="false">关联推导</button>
        <button type="button" data-filter="aigc" aria-pressed="false">AIGC重构</button>
      </div>
      <div class="evidence-drawer__body">
        <div class="evidence-list" id="evidence-list" aria-live="polite"></div>
        <aside class="source-inspector" id="source-inspector">
          <p>选择一条陈述，查看来源字段与URI。</p>
        </aside>
      </div>
    </dialog>
  `;
}

app.innerHTML = pageTemplate();

const state: {
  data: NightData | null;
  echo: PlaybillEcho | null;
  activeClaimId: string | null;
  filter: EvidenceLevel | "all";
} = {
  data: null,
  echo: null,
  activeClaimId: null,
  filter: "all",
};

const canvas = document.querySelector<HTMLCanvasElement>("#cinema-canvas");
let archive: { destroy: () => void } | null = null;
let media: { destroy: () => void } | null = null;
if (canvas) {
  void import("./three-scene").then(({ ProjectorArchive }) => {
    archive = new ProjectorArchive(canvas);
  });
}
void import("./media").then(({ ArchiveMediaController }) => {
  media = new ArchiveMediaController();
});
const drawer = document.querySelector<HTMLDialogElement>("#evidence-drawer");
const list = document.querySelector<HTMLDivElement>("#evidence-list");
const inspector = document.querySelector<HTMLElement>("#source-inspector");
const progressBar = document.querySelector<HTMLElement>(".scroll-progress span");
const evidenceModeButton = document.querySelector<HTMLButtonElement>("#evidence-mode");

async function loadEvidence() {
  try {
    const [dataResponse, echoResponse] = await Promise.all([
      fetch("./data/night.json"),
      fetch("./data/playbill-echo.json"),
    ]);
    if (!dataResponse.ok || !echoResponse.ok) throw new Error("Evidence data request failed.");
    state.data = (await dataResponse.json()) as NightData;
    state.echo = (await echoResponse.json()) as PlaybillEcho;
    renderEvidenceList();
  } catch (error) {
    if (list) {
      list.innerHTML = `
        <p class="evidence-error">
          证据JSON未能加载。网站静态内容仍可浏览；请稍后重试。
        </p>`;
    }
    console.error(error);
  }
}

function renderEvidenceList() {
  if (!list || !state.data) return;
  const claims = state.data.claims.filter(
    (claim) => claim.public && (state.filter === "all" || claim.evidenceLevel === state.filter),
  );
  list.innerHTML = claims
    .map(
      (claim, index) => `
        <button
          class="claim-row ${claim.id === state.activeClaimId ? "is-active" : ""}"
          type="button"
          data-claim-id="${claim.id}"
          data-level="${claim.evidenceLevel}"
        >
          <span class="claim-row__index">${numberFormatter.format(index + 1)}</span>
          <span>
            <small>${claim.displayLabel ?? levelLabel(claim.evidenceLevel)} · ${confidenceLabel(
              claim.confidence,
            )}</small>
            <strong>${claim.text}</strong>
          </span>
          <i aria-hidden="true">↗</i>
        </button>`,
    )
    .join("");

  list.querySelectorAll<HTMLButtonElement>("[data-claim-id]").forEach((button) => {
    button.addEventListener("click", () => selectClaim(button.dataset.claimId ?? ""));
  });

  if (!state.activeClaimId && claims[0]) selectClaim(claims[0].id);
}

function selectClaim(claimId: string) {
  if (!state.data || !inspector) return;
  const claim = state.data.claims.find((item) => item.id === claimId);
  if (!claim) return;
  state.activeClaimId = claimId;
  const sources = claim.sourceRefs
    .map((sourceId) => state.data?.sources.find((source) => source.id === sourceId))
    .filter((source): source is SourceRef => Boolean(source));

  inspector.innerHTML = `
    <div class="source-inspector__level" data-level="${claim.evidenceLevel}">
      ${levelLabel(claim.evidenceLevel)}
    </div>
    <blockquote>${claim.text}</blockquote>
    ${
      claim.caveat
        ? `<p class="source-inspector__caveat"><strong>边界：</strong>${claim.caveat}</p>`
        : ""
    }
    <p class="source-inspector__count">${sources.length} 个来源引用</p>
    ${sources.map(sourceTemplate).join("")}
  `;
  list?.querySelectorAll(".claim-row").forEach((row) => {
    row.classList.toggle("is-active", (row as HTMLElement).dataset.claimId === claimId);
  });
}

function sourceTemplate(source: SourceRef) {
  const destination = source.uri.startsWith("http")
    ? source.uri
    : source.endpoint?.startsWith("http")
      ? source.endpoint
      : null;
  return `
    <article class="source-card">
      <p><span>${source.provider}</span><span>${source.interface}</span></p>
      <h3>${source.dataset}</h3>
      <dl>
        <div><dt>URI / NID</dt><dd>${source.uri}</dd></div>
        <div><dt>使用字段</dt><dd>${source.fields.join(" · ")}</dd></div>
        <div><dt>访问时间</dt><dd>${new Date(source.accessedAt).toLocaleString("zh-CN")}</dd></div>
      </dl>
      ${
        destination
          ? `<a href="${destination}" target="_blank" rel="noreferrer">查看来源标识 <span>↗</span></a>`
          : `<p class="source-card__local">本地研究协议 · 随源码包交付</p>`
      }
    </article>`;
}

function levelLabel(level: EvidenceLevel) {
  return {
    raw: "原始史料",
    derived: "关联推导",
    aigc: "AIGC情境重构",
  }[level];
}

function confidenceLabel(confidence: EvidenceClaim["confidence"]) {
  return {
    verified: "已核验",
    high: "高置信",
    medium: "中置信",
    low: "低置信",
    "not-applicable": "不适用",
  }[confidence];
}

function openEvidence(claimId?: string) {
  if (!drawer) return;
  if (!drawer.open) drawer.showModal();
  document.body.classList.add("drawer-open");
  if (claimId) {
    state.filter = "all";
    updateFilterButtons();
    renderEvidenceList();
    selectClaim(claimId);
    requestAnimationFrame(() =>
      list?.querySelector<HTMLElement>(`[data-claim-id="${claimId}"]`)?.focus(),
    );
  }
}

function closeEvidence() {
  if (!drawer?.open) return;
  drawer.close();
  document.body.classList.remove("drawer-open");
}

function updateFilterButtons() {
  document.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.filter === state.filter));
  });
}

document.querySelectorAll<HTMLButtonElement>("[data-evidence]").forEach((button) => {
  button.addEventListener("click", () => openEvidence(button.dataset.evidence));
});
["open-evidence", "open-final-evidence", "open-sources"].forEach((id) => {
  document.getElementById(id)?.addEventListener("click", () => openEvidence());
});
document.getElementById("close-evidence")?.addEventListener("click", closeEvidence);
drawer?.addEventListener("click", (event) => {
  if (event.target === drawer) closeEvidence();
});
drawer?.addEventListener("close", () => document.body.classList.remove("drawer-open"));

document.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    state.filter = (button.dataset.filter ?? "all") as EvidenceLevel | "all";
    state.activeClaimId = null;
    updateFilterButtons();
    renderEvidenceList();
  });
});

evidenceModeButton?.addEventListener("click", () => {
  const active = !document.body.classList.contains("evidence-mode");
  document.body.classList.toggle("evidence-mode", active);
  evidenceModeButton.setAttribute("aria-pressed", String(active));
  evidenceModeButton.textContent = active ? "证据已显影" : "证据显影";
});

const actObserver = new IntersectionObserver(
  (entries) => {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    const act = (visible.target as HTMLElement).dataset.act;
    document.querySelectorAll("[data-act-link]").forEach((link) => {
      link.classList.toggle("is-active", (link as HTMLElement).dataset.actLink === act);
    });
  },
  { threshold: [0.22, 0.5, 0.76] },
);

document.querySelectorAll<HTMLElement>("[data-act]").forEach((section) => actObserver.observe(section));

function updateScrollProgress() {
  const range = document.documentElement.scrollHeight - innerHeight;
  const progress = range > 0 ? scrollY / range : 0;
  if (progressBar) progressBar.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`;
}

addEventListener("scroll", updateScrollProgress, { passive: true });
updateScrollProgress();

void loadEvidence();

addEventListener("beforeunload", () => {
  archive?.destroy();
  media?.destroy();
  actObserver.disconnect();
});

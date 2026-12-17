import "./style.css";
import { NightCanvas } from "./night-canvas";
import { Soundscape } from "./soundscape";
import type { AtlasData, EvidenceItem, NightRoute, RouteStop } from "./types";

type Phase = "atlas" | "map" | "walk" | "finale";

interface AppState {
  data: AtlasData;
  phase: Phase;
  routeIndex: number;
  stopIndex: number;
  collected: Set<string>;
  programOpen: boolean;
  evidenceOpen: boolean;
  helpOpen: boolean;
}

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Missing #app");

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character] ?? character,
  );

const evidenceLevelLabel: Record<EvidenceItem["level"], string> = {
  source: "原始史料",
  linked: "关联推导",
  aigc: "AIGC重构",
};

const fetchData = async (): Promise<AtlasData> => {
  const response = await fetch("./data/atlas.json");
  if (!response.ok) throw new Error(`atlas.json ${response.status}`);
  return (await response.json()) as AtlasData;
};

const createShell = (): void => {
  app.innerHTML = `
    <main class="atlas-experience is-atlas" id="night-stage">
      <div class="route-world" aria-hidden="true">
        <div class="route-world__image"></div>
        <div class="route-world__veil"></div>
        <div class="route-world__paper"></div>
      </div>
      <div class="webgl-layer" aria-hidden="true"></div>

      <header class="atlas-header">
        <a class="wordmark" href="#" data-action="atlas" aria-label="返回三夜总览">
          <span>三夜上海</span><small>PLAYBILL ATLAS</small>
        </a>
        <div class="header-era">
          <span class="header-era__label">三条夜线</span>
          <strong class="header-era__date">03</strong>
          <span class="header-era__year">ROUTES<br />SHANGHAI</span>
        </div>
        <div class="header-actions">
          <button class="icon-button sound-button" data-action="sound" type="button" aria-label="开启声景" aria-pressed="false">
            <i></i><span>声景</span>
          </button>
          <button class="icon-button" data-action="evidence" type="button" aria-label="查看证据">
            <span>证据</span><b>↗</b>
          </button>
          <button class="icon-button icon-button--square" data-action="help" type="button" aria-label="查看玩法">?</button>
        </div>
      </header>

      <section class="atlas-screen">
        <div class="atlas-copy">
          <p class="eyebrow">897条戏单 · 三个年代窗口</p>
          <h1>不是一夜。<br /><em>是三次</em><br />全城开演。</h1>
          <p class="atlas-lede"></p>
          <div class="atlas-count">
            <span><strong>03</strong> 条路线</span>
            <span><strong>09</strong> 个场馆节点</span>
            <span><strong>11</strong> 条戏单记录</span>
          </div>
        </div>
        <div class="route-deck" aria-label="选择年代路线"></div>
        <p class="atlas-instruction">拖动纸片看年代 · 点击领取地图</p>
      </section>

      <section class="map-screen" aria-label="路线地图">
        <div class="map-copy">
          <p class="route-kicker"></p>
          <h2 class="route-title"></h2>
          <p class="route-subtitle"></p>
          <div class="route-stats"></div>
          <p class="route-method"></p>
          <button class="enter-route magnetic" data-action="start-route" type="button">
            <span>撕开地图 · 开始夜游</span><i>→</i>
          </button>
        </div>
        <div class="paper-map">
          <div class="paper-map__folds" aria-hidden="true"></div>
          <div class="paper-map__topline">
            <span>SHANGHAI PERFORMANCE FIELD</span>
            <strong class="map-date"></strong>
          </div>
          <svg class="map-drawing" viewBox="0 0 100 100" aria-hidden="true">
            <path class="map-river" d="M64 -5 C55 15, 72 28, 63 44 C55 59, 73 74, 66 105" />
            <path class="map-road map-road--1" d="M6 32 C26 29, 42 35, 92 24" />
            <path class="map-road map-road--2" d="M5 63 C27 53, 47 67, 96 59" />
            <path class="map-road map-road--3" d="M26 5 C31 27, 25 58, 37 96" />
            <path class="map-road map-road--4" d="M48 4 C44 28, 52 74, 48 96" />
            <path class="map-route-line"></path>
          </svg>
          <div class="map-stops"></div>
          <div class="map-compass" aria-hidden="true"><i>N</i><span></span></div>
          <p class="map-note">伪手绘空间界面 · 非导航地图</p>
        </div>
      </section>

      <section class="walk-screen" aria-live="polite">
        <div class="walk-copy">
          <p class="stop-kicker"></p>
          <h2 class="stop-title"></h2>
          <p class="stop-invitation"></p>
          <div class="stop-meta"><span class="stop-venue"></span><span class="stop-address"></span></div>
          <div class="walk-actions">
            <button class="primary-action" data-action="program" type="button"><span></span><b>↗</b></button>
            <button class="text-action" data-action="map" type="button">摊开本夜地图</button>
          </div>
        </div>
        <button class="portal-button" data-action="program" type="button" aria-label="进入当前场馆并打开戏单">
          <span class="portal-visual">
            <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
            <b></b>
          </span>
          <span class="portal-gesture"></span>
        </button>
        <aside class="sense-card">
          <span class="sense-verb"></span>
          <p class="sense-copy"></p>
        </aside>
        <div class="stop-number" aria-hidden="true"><span>01</span><i>/</i><b>03</b></div>
      </section>

      <section class="finale-screen">
        <div class="finale-copy">
          <p class="eyebrow">路线完成 · 夜章已盖</p>
          <h2 class="finale-title"></h2>
          <p class="finale-note"></p>
          <div class="finale-actions">
            <button class="primary-action" data-action="next-route" type="button">领取下一张地图</button>
            <button class="text-action" data-action="replay-route" type="button">重走这一夜</button>
          </div>
        </div>
        <div class="route-pass">
          <span>SHANGHAI NIGHT ROUTE</span>
          <strong class="route-pass__date"></strong>
          <div class="route-pass__stamps"></div>
          <small>ARCHIVE / WALK / RECONSTRUCT</small>
        </div>
      </section>

      <nav class="journey-dock" aria-label="三夜路线与场馆">
        <div class="dock-routes"></div>
        <div class="dock-stops">
          <i class="dock-stops__base"></i><i class="dock-stops__progress"></i>
          <div class="dock-stop-buttons"></div>
        </div>
        <button class="dock-next" data-action="next-stop" type="button" aria-label="前往下一站"><span>下一站</span><b>→</b></button>
      </nav>

      <div class="program-backdrop" data-action="close-program"></div>
      <article class="program-sheet" role="dialog" aria-modal="true" aria-labelledby="program-title">
        <button class="sheet-close" data-action="close-program" type="button" aria-label="关闭戏单">×</button>
        <div class="program-sheet__edge">SHANGHAI · PLAYBILL FIELD NOTES</div>
        <div class="program-sheet__body">
          <header>
            <span class="program-order"></span>
            <p>馆藏戏单 · 当前场馆</p>
            <h3 id="program-title"></h3>
            <span class="program-venue"></span>
          </header>
          <div class="program-rule"><span></span><i></i><span></span></div>
          <div class="performance-stack"></div>
          <p class="program-boundary"></p>
          <div class="program-footer">
            <span class="program-source"></span>
            <button class="stamp-action" data-action="stamp" type="button"><span>收下这枚夜章</span><b></b></button>
          </div>
        </div>
      </article>

      <aside class="evidence-drawer" aria-label="证据抽屉">
        <header>
          <div><span>EVIDENCE ROOM</span><h2>地图能漫游，<br />断言必须落地。</h2></div>
          <button class="sheet-close" data-action="close-evidence" type="button" aria-label="关闭证据抽屉">×</button>
        </header>
        <div class="evidence-current"></div>
        <section class="method-note"></section>
        <section class="scan-note"><span>全量扫描</span><div class="scan-numbers"></div></section>
        <section class="source-note"></section>
      </aside>

      <aside class="help-card" role="dialog" aria-modal="true" aria-label="玩法说明">
        <button class="sheet-close" data-action="close-help" type="button" aria-label="关闭玩法">×</button>
        <span class="eyebrow">HOW TO WALK</span>
        <h2>先摊地图。<br />再往门里走。</h2>
        <ol>
          <li><b>01</b><span>从三张年代地图里选择一夜。</span></li>
          <li><b>02</b><span>点击地图站点，查看当日并行场馆。</span></li>
          <li><b>03</b><span>进入感官门，翻开真实戏单并盖章。</span></li>
          <li><b>04</b><span>键盘 ← → 换站，E 查证据，M 开声景。</span></li>
        </ol>
      </aside>

      <div class="transition-card" aria-hidden="true"><span>沿伪手绘路线移动</span><strong></strong><i></i></div>
      <div class="cursor-orbit" aria-hidden="true"><i></i></div>
      <p class="aigc-label">AIGC 情境重构 · 地图非导航</p>
    </main>
  `;
};

const init = async (): Promise<void> => {
  const data = await fetchData();
  createShell();

  const experience = document.querySelector<HTMLElement>(".atlas-experience");
  const webglHost = document.querySelector<HTMLElement>(".webgl-layer");
  const worldImage = document.querySelector<HTMLElement>(".route-world__image");
  const atlasLede = document.querySelector<HTMLElement>(".atlas-lede");
  if (!experience || !webglHost || !worldImage || !atlasLede) throw new Error("UI shell incomplete");

  const state: AppState = {
    data,
    phase: "atlas",
    routeIndex: 0,
    stopIndex: 0,
    collected: new Set<string>(),
    programOpen: false,
    evidenceOpen: false,
    helpOpen: false,
  };

  const canvas = new NightCanvas(webglHost);
  const soundscape = new Soundscape();
  atlasLede.textContent = data.premise;

  const currentRoute = (): NightRoute => data.routes[state.routeIndex];
  const currentStop = (): RouteStop => currentRoute().stops[state.stopIndex];
  const stampKey = (route = currentRoute(), stop = currentStop()): string => `${route.id}:${stop.id}`;

  const setRegionActive = (selector: string, active: boolean): void => {
    const region = document.querySelector<HTMLElement>(selector);
    if (!region) return;
    region.inert = !active;
    region.setAttribute("aria-hidden", String(!active));
  };

  const setWorld = (route: NightRoute, stop?: RouteStop): void => {
    const scene = stop?.scene || route.texture;
    worldImage.classList.add("is-changing");
    window.setTimeout(() => {
      worldImage.style.backgroundImage = `url("${scene}")`;
      worldImage.classList.remove("is-changing");
    }, 160);
    experience.style.setProperty("--accent", stop?.accent || route.accent);
    experience.style.setProperty("--accent-rgb", stop?.accentRgb || route.accentRgb);
    experience.dataset.route = route.id;
    experience.dataset.portal = stop?.portal || "";
    canvas.setMode(stop?.portal || `route-${route.id}`, stop?.accent || route.accent);
    soundscape.setMode(stop?.soundMode || "street");
  };

  const renderRouteDeck = (): void => {
    const host = document.querySelector<HTMLElement>(".route-deck");
    if (!host) return;
    host.innerHTML = data.routes
      .map(
        (route, index) => `
          <button
            class="route-card route-card--${route.id}"
            data-action="select-route"
            data-index="${index}"
            type="button"
            style="--card-accent:${route.accent};--card-image:url('${route.texture}')"
          >
            <span class="route-card__paper"></span>
            <span class="route-card__index">0${index + 1}</span>
            <span class="route-card__era">${escapeHtml(route.label)} · ${escapeHtml(route.eraYears)}</span>
            <strong>${escapeHtml(route.dateDisplay.replace("年", ".").replace("月", ".").replace("日", ""))}</strong>
            <span class="route-card__title">${escapeHtml(route.title)}</span>
            <span class="route-card__meta">${route.count}条记录 · ${route.venueCount}个场馆</span>
            <i>领取地图 ↗</i>
          </button>
        `,
      )
      .join("");
  };

  const renderMap = (): void => {
    const route = currentRoute();
    document.querySelector<HTMLElement>(".route-kicker")!.textContent = `${route.label} · ${route.eraYears}`;
    document.querySelector<HTMLElement>(".route-title")!.textContent = route.title;
    document.querySelector<HTMLElement>(".route-subtitle")!.textContent = route.subtitle;
    document.querySelector<HTMLElement>(".route-stats")!.innerHTML = `
      <span><strong>${route.count}</strong> 条同日记录</span>
      <span><strong>${route.venueCount}</strong> 个场馆节点</span>
      <span><strong>${route.stops.length}</strong> 枚夜章</span>
    `;
    document.querySelector<HTMLElement>(".route-method")!.textContent = route.methodology;
    document.querySelector<HTMLElement>(".map-date")!.textContent = `${route.dateDisplay} · ${route.weekday}`;
    document.querySelector<SVGPathElement>(".map-route-line")!.setAttribute("d", route.routePath);

    const host = document.querySelector<HTMLElement>(".map-stops");
    if (!host) return;
    host.innerHTML = route.stops
      .map(
        (stop, index) => `
          <button
            class="map-stop ${state.collected.has(stampKey(route, stop)) ? "is-collected" : ""}"
            style="--x:${stop.mapX}%;--y:${stop.mapY}%;--stop-accent:${stop.accent}"
            data-action="map-stop"
            data-index="${index}"
            type="button"
          >
            <i>${state.collected.has(stampKey(route, stop)) ? escapeHtml(stop.stamp) : String(index + 1).padStart(2, "0")}</i>
            <span>${escapeHtml(stop.venue.replace("上海", ""))}</span>
          </button>
        `,
      )
      .join("");
  };

  const renderWalk = (): void => {
    const route = currentRoute();
    const stop = currentStop();
    setWorld(route, stop);
    document.querySelector<HTMLElement>(".stop-kicker")!.textContent = `${route.dateDisplay} · 第${stop.order}站`;
    document.querySelector<HTMLElement>(".stop-title")!.textContent = stop.headline;
    document.querySelector<HTMLElement>(".stop-invitation")!.textContent = stop.invitation;
    document.querySelector<HTMLElement>(".stop-venue")!.textContent = stop.venue;
    document.querySelector<HTMLElement>(".stop-address")!.textContent = stop.address;
    document.querySelector<HTMLElement>(".walk-actions .primary-action span")!.textContent = `${stop.sensoryVerb}门 · 进入戏单`;
    document.querySelector<HTMLElement>(".portal-gesture")!.textContent = stop.gesture;
    document.querySelector<HTMLElement>(".sense-verb")!.textContent = stop.sensoryVerb;
    document.querySelector<HTMLElement>(".sense-copy")!.textContent = stop.sensoryCue;
    document.querySelector<HTMLElement>(".stop-number span")!.textContent = String(stop.order).padStart(2, "0");
    document.querySelector<HTMLElement>(".stop-number b")!.textContent = String(route.stops.length).padStart(2, "0");
    document.querySelector<HTMLElement>(".transition-card strong")!.textContent = stop.transit;
    renderProgram();
    renderEvidence();
    renderDock();
  };

  const renderProgram = (): void => {
    const route = currentRoute();
    const stop = currentStop();
    const sheet = document.querySelector<HTMLElement>(".program-sheet");
    if (!sheet) return;
    sheet.style.setProperty("--accent", stop.accent);
    document.querySelector<HTMLElement>(".program-order")!.textContent = `${String(stop.order).padStart(2, "0")} / ${route.stops.length}`;
    document.querySelector<HTMLElement>(".program-sheet h3")!.textContent = stop.headline;
    document.querySelector<HTMLElement>(".program-venue")!.textContent = `${stop.venue} · ${stop.address}`;
    document.querySelector<HTMLElement>(".performance-stack")!.innerHTML = stop.performances
      .map(
        (performance, index) => `
          <section class="performance-entry">
            <header><span>PLAYBILL ${String(index + 1).padStart(2, "0")}</span><h4>${escapeHtml(performance.title)}</h4></header>
            <dl>
              <div><dt>馆藏标识</dt><dd>${escapeHtml(performance.nid)}</dd></div>
              <div><dt>原始时间</dt><dd>${escapeHtml(performance.rawTime)}</dd></div>
              <div><dt>类型</dt><dd>${escapeHtml(performance.workType)}</dd></div>
            </dl>
            ${
              performance.works.length
                ? `<ol>${performance.works.map((work) => `<li>${escapeHtml(work)}</li>`).join("")}</ol>`
                : `<p class="empty-program">该条缓存未保留可公开列出的演出作品。</p>`
            }
            ${performance.note ? `<p class="performance-note">${escapeHtml(performance.note)}</p>` : ""}
          </section>
        `,
      )
      .join("");
    document.querySelector<HTMLElement>(".program-boundary")!.textContent = data.boundary;
    document.querySelector<HTMLElement>(".program-source")!.textContent = `SOURCE · ${stop.performances.map((entry) => entry.nid).join(" / ")}`;
    const stamp = document.querySelector<HTMLElement>(".stamp-action b");
    const button = document.querySelector<HTMLButtonElement>(".stamp-action");
    if (stamp && button) {
      stamp.textContent = stop.stamp;
      const collected = state.collected.has(stampKey());
      button.classList.toggle("is-collected", collected);
      button.querySelector("span")!.textContent = collected ? "这枚夜章已收下" : "收下这枚夜章";
    }
  };

  const renderEvidence = (): void => {
    const route = currentRoute();
    const stop = currentStop();
    const current = document.querySelector<HTMLElement>(".evidence-current");
    const method = document.querySelector<HTMLElement>(".method-note");
    const scan = document.querySelector<HTMLElement>(".scan-numbers");
    const source = document.querySelector<HTMLElement>(".source-note");
    if (!current || !method || !scan || !source) return;
    current.innerHTML = `
      <div class="evidence-heading"><span>${escapeHtml(route.label)} · ${escapeHtml(route.dateDisplay)}</span><strong>${escapeHtml(stop.venue)}</strong></div>
      <div class="evidence-list">
        ${stop.evidence
          .map(
            (item) => `
              <article class="evidence-item evidence-item--${item.level}">
                <span>${evidenceLevelLabel[item.level]}</span><h3>${escapeHtml(item.label)}</h3>
                <p>${escapeHtml(item.text)}</p><code>${escapeHtml(item.field)}</code>
              </article>
            `,
          )
          .join("")}
      </div>
    `;
    method.innerHTML = `<span>峰值口径</span><h3>${escapeHtml(route.methodology)}</h3><p>${escapeHtml(data.eraRule)}</p>`;
    scan.innerHTML = `
      <div><strong>${data.scan.total}</strong><span>总记录</span></div>
      <div><strong>${data.scan.withTime}</strong><span>有时间</span></div>
      <div><strong>${data.scan.withVenue}</strong><span>有场馆</span></div>
      <div><strong>${data.scan.withAddress}</strong><span>有地址</span></div>
    `;
    source.innerHTML = `
      <span>来源清单</span><p>${escapeHtml(data.source.provider)}<br />
      <code>/webapi/xd/list</code><br /><code>/webapi/xd/detail</code></p>
      <small>访问时间 ${escapeHtml(data.source.accessedAt)} · APIKey仅用于构建期核验，未进入前端。</small>
    `;
  };

  const renderDock = (): void => {
    const route = currentRoute();
    const routeHost = document.querySelector<HTMLElement>(".dock-routes");
    const stopHost = document.querySelector<HTMLElement>(".dock-stop-buttons");
    const progress = document.querySelector<HTMLElement>(".dock-stops__progress");
    const next = document.querySelector<HTMLButtonElement>(".dock-next");
    if (!routeHost || !stopHost || !progress || !next) return;
    routeHost.innerHTML = data.routes
      .map(
        (item, index) => `
          <button class="${index === state.routeIndex ? "is-current" : ""}" data-action="dock-route" data-index="${index}" type="button">
            <i>0${index + 1}</i><span>${escapeHtml(item.label)}</span>
          </button>
        `,
      )
      .join("");
    stopHost.innerHTML = route.stops
      .map(
        (stop, index) => `
          <button
            class="${index === state.stopIndex && state.phase === "walk" ? "is-current" : ""} ${state.collected.has(stampKey(route, stop)) ? "is-collected" : ""}"
            data-action="dock-stop" data-index="${index}" type="button"
            aria-label="${escapeHtml(stop.venue)}"
          ><i>${state.collected.has(stampKey(route, stop)) ? escapeHtml(stop.stamp) : index + 1}</i><span>${escapeHtml(stop.venue.replace("上海", ""))}</span></button>
        `,
      )
      .join("");
    const percentage = state.phase === "finale" ? 100 : (state.stopIndex / Math.max(1, route.stops.length - 1)) * 100;
    progress.style.width = `${percentage}%`;
    const atEnd = state.stopIndex === route.stops.length - 1;
    next.innerHTML = atEnd ? "<span>完成本夜</span><b>→</b>" : "<span>下一站</span><b>→</b>";
    next.setAttribute("aria-label", atEnd ? "完成本夜路线" : `前往下一站：${route.stops[state.stopIndex + 1].venue}`);
  };

  const renderFinale = (): void => {
    const route = currentRoute();
    document.querySelector<HTMLElement>(".finale-title")!.textContent = `${route.dateDisplay}，被折成了${route.stops.length}枚夜章。`;
    document.querySelector<HTMLElement>(".finale-note")!.textContent =
      `你没有假装在一晚看完所有演出；你看见的是${route.count}条馆藏记录如何同时点亮${route.venueCount}个场馆。`;
    document.querySelector<HTMLElement>(".route-pass__date")!.textContent = route.date.replaceAll("-", " · ");
    document.querySelector<HTMLElement>(".route-pass__stamps")!.innerHTML = route.stops
      .map((stop) => `<div style="--stamp-color:${stop.accent}"><strong>${escapeHtml(stop.stamp)}</strong><span>${escapeHtml(stop.venue.replace("上海", ""))}</span></div>`)
      .join("");
    const nextRoute = document.querySelector<HTMLButtonElement>('[data-action="next-route"]');
    if (nextRoute) nextRoute.textContent = state.routeIndex === data.routes.length - 1 ? "返回三夜总览" : "领取下一张地图";
    setWorld(route);
    canvas.setMode("finale", route.accent);
    soundscape.setMode("bus");
    renderDock();
  };

  const syncPhase = (): void => {
    (["atlas", "map", "walk", "finale"] as const).forEach((phase) =>
      experience.classList.toggle(`is-${phase}`, state.phase === phase),
    );
    setRegionActive(".atlas-screen", state.phase === "atlas");
    setRegionActive(".map-screen", state.phase === "map");
    setRegionActive(".walk-screen", state.phase === "walk");
    setRegionActive(".finale-screen", state.phase === "finale");
    if (state.phase === "atlas") {
      worldImage.style.backgroundImage = `linear-gradient(110deg, rgba(3,10,12,.2), rgba(3,10,12,.45)), url("${data.routes[1].texture}")`;
      experience.style.setProperty("--accent", "#ffbd52");
      experience.style.setProperty("--accent-rgb", "255, 189, 82");
      canvas.setMode("atlas", "#ffbd52");
      soundscape.setMode("street");
    }
    if (state.phase === "map") {
      setWorld(currentRoute());
      renderMap();
      renderEvidence();
      renderDock();
    }
    if (state.phase === "walk") renderWalk();
    if (state.phase === "finale") renderFinale();
    document.querySelector<HTMLElement>(".header-era__label")!.textContent =
      state.phase === "atlas" ? "三条夜线" : currentRoute().label;
    document.querySelector<HTMLElement>(".header-era__date")!.textContent =
      state.phase === "atlas" ? "03" : currentRoute().date.slice(8);
    document.querySelector<HTMLElement>(".header-era__year")!.innerHTML =
      state.phase === "atlas" ? "ROUTES<br />SHANGHAI" : `${currentRoute().date.slice(5, 7)}月<br />${currentRoute().date.slice(0, 4)}`;
  };

  const transitionTo = (index: number): void => {
    const route = currentRoute();
    if (index < 0 || index >= route.stops.length || index === state.stopIndex) return;
    experience.classList.add("is-transiting");
    document.querySelector<HTMLElement>(".transition-card strong")!.textContent = route.stops[index].transit;
    window.setTimeout(() => {
      state.stopIndex = index;
      renderWalk();
    }, 420);
    window.setTimeout(() => experience.classList.remove("is-transiting"), 1050);
  };

  const selectRoute = (index: number, phase: Phase = "map"): void => {
    if (index < 0 || index >= data.routes.length) return;
    state.routeIndex = index;
    state.stopIndex = 0;
    state.phase = phase;
    setProgramOpen(false);
    syncPhase();
  };

  const setProgramOpen = (open: boolean): void => {
    state.programOpen = open;
    experience.classList.toggle("has-program", open);
    const sheet = document.querySelector<HTMLElement>(".program-sheet");
    if (sheet) {
      sheet.inert = !open;
      sheet.setAttribute("aria-hidden", String(!open));
    }
    if (open) {
      renderProgram();
      window.setTimeout(() => document.querySelector<HTMLButtonElement>(".program-sheet .sheet-close")?.focus(), 220);
    } else if (sheet?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  };

  const setEvidenceOpen = (open: boolean): void => {
    state.evidenceOpen = open;
    experience.classList.toggle("has-evidence", open);
    const drawer = document.querySelector<HTMLElement>(".evidence-drawer");
    if (drawer) {
      drawer.inert = !open;
      drawer.setAttribute("aria-hidden", String(!open));
    }
    if (open) renderEvidence();
    else if (drawer?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  };

  const setHelpOpen = (open: boolean): void => {
    state.helpOpen = open;
    experience.classList.toggle("has-help", open);
    const help = document.querySelector<HTMLElement>(".help-card");
    if (help) {
      help.inert = !open;
      help.setAttribute("aria-hidden", String(!open));
    }
  };

  const collectStamp = (): void => {
    const route = currentRoute();
    state.collected.add(stampKey());
    renderProgram();
    renderDock();
    window.setTimeout(() => {
      setProgramOpen(false);
      if (state.stopIndex < route.stops.length - 1) transitionTo(state.stopIndex + 1);
      else {
        state.phase = "finale";
        syncPhase();
      }
    }, 520);
  };

  app.addEventListener("click", async (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (action === "select-route") selectRoute(Number(target.dataset.index));
    if (action === "start-route") {
      state.phase = "walk";
      state.stopIndex = 0;
      syncPhase();
    }
    if (action === "map") {
      state.phase = "map";
      syncPhase();
    }
    if (action === "map-stop") {
      state.stopIndex = Number(target.dataset.index);
      state.phase = "walk";
      syncPhase();
    }
    if (action === "program" && state.phase === "walk") setProgramOpen(true);
    if (action === "close-program") setProgramOpen(false);
    if (action === "stamp") collectStamp();
    if (action === "evidence") setEvidenceOpen(true);
    if (action === "close-evidence") setEvidenceOpen(false);
    if (action === "help") setHelpOpen(true);
    if (action === "close-help") setHelpOpen(false);
    if (action === "atlas") {
      event.preventDefault();
      state.phase = "atlas";
      setProgramOpen(false);
      syncPhase();
    }
    if (action === "dock-route") selectRoute(Number(target.dataset.index));
    if (action === "dock-stop") {
      state.stopIndex = Number(target.dataset.index);
      state.phase = "walk";
      syncPhase();
    }
    if (action === "next-stop") {
      if (state.phase === "map") {
        state.phase = "walk";
        syncPhase();
      } else if (state.stopIndex < currentRoute().stops.length - 1) {
        state.phase = "walk";
        transitionTo(state.stopIndex + 1);
      } else {
        state.phase = "finale";
        syncPhase();
      }
    }
    if (action === "next-route") {
      if (state.routeIndex === data.routes.length - 1) {
        state.phase = "atlas";
        syncPhase();
      } else selectRoute(state.routeIndex + 1);
    }
    if (action === "replay-route") {
      state.stopIndex = 0;
      state.phase = "map";
      syncPhase();
    }
    if (action === "sound") {
      const enabled = await soundscape.toggle();
      target.classList.toggle("is-on", enabled);
      target.setAttribute("aria-pressed", String(enabled));
      target.setAttribute("aria-label", enabled ? "关闭声景" : "开启声景");
      target.querySelector("span")!.textContent = enabled ? "有声" : "声景";
    }
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setProgramOpen(false);
      setEvidenceOpen(false);
      setHelpOpen(false);
    }
    if (state.phase !== "walk" || state.programOpen || state.evidenceOpen || state.helpOpen) return;
    if (event.key === "ArrowRight") transitionTo(Math.min(state.stopIndex + 1, currentRoute().stops.length - 1));
    if (event.key === "ArrowLeft") transitionTo(Math.max(state.stopIndex - 1, 0));
    if (event.key.toLowerCase() === "e") setEvidenceOpen(true);
    if (event.key === "Enter") setProgramOpen(true);
    if (event.key.toLowerCase() === "m") document.querySelector<HTMLButtonElement>(".sound-button")?.click();
  });

  let pointerFrame = 0;
  window.addEventListener(
    "pointermove",
    (event) => {
      cancelAnimationFrame(pointerFrame);
      pointerFrame = requestAnimationFrame(() => {
        const x = event.clientX / window.innerWidth - 0.5;
        const y = event.clientY / window.innerHeight - 0.5;
        experience.style.setProperty("--pointer-x", x.toFixed(3));
        experience.style.setProperty("--pointer-y", y.toFixed(3));
        document.querySelector<HTMLElement>(".cursor-orbit")!.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      });
    },
    { passive: true },
  );

  renderRouteDeck();
  renderMap();
  renderProgram();
  renderEvidence();
  renderDock();
  setProgramOpen(false);
  setEvidenceOpen(false);
  setHelpOpen(false);
  syncPhase();
};

init().catch((error: unknown) => {
  console.error(error);
  app.innerHTML = `
    <main class="fatal-error">
      <span>三张地图折坏了</span><h1>本地数据没有正确装入。</h1>
      <p>请重新加载页面；作品不依赖运行时接口或外部媒体流。</p>
      <button onclick="location.reload()">重新摊开</button>
    </main>
  `;
});

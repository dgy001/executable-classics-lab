const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const SVG_NS = "http://www.w3.org/2000/svg";
const MAP_BOUNDS = {
  lngMin: 118.05,
  lngMax: 122.05,
  latMin: 29.15,
  latMax: 32.75,
  xMin: 125,
  xMax: 1475,
  yMin: 120,
  yMax: 780,
};

const WATER_THREADS = [
  ["huizhou", "hangzhou", "shaoxing", "ningbo"],
  ["nanjing", "zhenjiang", "changzhou", "wuxi", "suzhou", "shanghai"],
  ["huzhou", "jiaxing", "qingpu", "shanghai"],
  ["yangzhou", "nantong", "haimen", "chongming", "shanghai"],
  ["suzhou", "wujiang", "jiaxing", "songjiang", "shanghai"],
  ["suzhou", "kunshan", "jiading", "shanghai"],
];

const state = {
  atlas: null,
  placeIndex: 0,
  depthIndex: 1,
  exploring: false,
  dragging: null,
  holdingTimer: 0,
  previousFocus: null,
  reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  weather: null,
  audio: null,
  soundOn: false,
  resizeTimer: 0,
  wheelLock: 0,
};

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function api(path) {
  const response = await fetch(path, { headers: { Accept: "application/json" } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.detail || `请求失败 ${response.status}`);
  }
  return payload;
}

function mapPoint(cell) {
  const xRatio = (Number(cell.lng) - MAP_BOUNDS.lngMin) / (MAP_BOUNDS.lngMax - MAP_BOUNDS.lngMin);
  const yRatio = (Number(cell.lat) - MAP_BOUNDS.latMin) / (MAP_BOUNDS.latMax - MAP_BOUNDS.latMin);
  return {
    x: MAP_BOUNDS.xMin + clamp(xRatio, 0, 1) * (MAP_BOUNDS.xMax - MAP_BOUNDS.xMin),
    y: MAP_BOUNDS.yMax - clamp(yRatio, 0, 1) * (MAP_BOUNDS.yMax - MAP_BOUNDS.yMin),
  };
}

function smoothPath(points) {
  if (points.length < 2) return "";
  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const point = points[index];
    const next = points[index + 1];
    path += ` Q ${point.x.toFixed(1)} ${point.y.toFixed(1)} ${(
      (point.x + next.x) /
      2
    ).toFixed(1)} ${((point.y + next.y) / 2).toFixed(1)}`;
  }
  const before = points.at(-2);
  const last = points.at(-1);
  path += ` Q ${before.x.toFixed(1)} ${before.y.toFixed(1)} ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return path;
}

function cellById(id) {
  return state.atlas?.cells.find((cell) => cell.id === id);
}

function renderWaterThreads() {
  const group = $("#water-veins");
  group.innerHTML = "";
  WATER_THREADS.forEach((thread, index) => {
    const points = thread.map(cellById).filter(Boolean).map(mapPoint);
    if (points.length < 2) return;
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", smoothPath(points));
    path.style.animationDelay = `${index * -0.7}s`;
    group.append(path);
  });
}

function renderCells() {
  const group = $("#memory-cells");
  group.innerHTML = "";
  state.atlas.cells.forEach((cell, index) => {
    const point = mapPoint(cell);
    const node = document.createElementNS(SVG_NS, "g");
    node.classList.add("memory-cell");
    node.dataset.index = String(index);
    node.setAttribute("transform", `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`);
    node.setAttribute("tabindex", "0");
    node.setAttribute("role", "button");
    node.setAttribute("aria-label", `让雨落在${cell.name}`);

    const radius = clamp(13 + cell.layer_count * 1.15, 18, 36);
    const rain = document.createElementNS(SVG_NS, "circle");
    rain.classList.add("cell-rain");
    rain.setAttribute("r", radius.toFixed(1));

    const core = document.createElementNS(SVG_NS, "circle");
    core.classList.add("cell-core");
    core.setAttribute("r", "3.2");

    const label = document.createElementNS(SVG_NS, "text");
    const alignLeft = point.x > 1210;
    label.setAttribute("x", alignLeft ? "-14" : "14");
    label.setAttribute("y", "-10");
    label.setAttribute("text-anchor", alignLeft ? "end" : "start");
    label.textContent = cell.name;

    node.append(rain, core, label);
    group.append(node);
  });
}

function renderDepthRuler() {
  $("#depth-ruler").innerHTML = state.atlas.time_depths
    .map(
      (depth, index) => `
        <button
          class="depth-mark${index === state.depthIndex ? " is-active" : ""}"
          type="button"
          data-depth="${index}"
          aria-label="进入${escapeHtml(depth.label)}，${depth.year}年"
        ></button>
      `
    )
    .join("");
}

function currentCell() {
  return state.atlas?.cells[state.placeIndex];
}

function currentDepth() {
  return currentCell()?.depths[state.depthIndex];
}

function screenPositionForCell(cell) {
  const svg = $("#memory-map");
  const point = mapPoint(cell);
  const svgPoint = svg.createSVGPoint();
  svgPoint.x = point.x;
  svgPoint.y = point.y;
  const matrix = svg.getScreenCTM();
  if (!matrix) return { x: window.innerWidth * 0.61, y: window.innerHeight * 0.56 };
  const screen = svgPoint.matrixTransform(matrix);
  return { x: screen.x, y: screen.y };
}

function setDropPosition(cell, immediate = false) {
  const root = $("#rain-atlas");
  const screen = screenPositionForCell(cell);
  const x = clamp((screen.x / Math.max(window.innerWidth, 1)) * 100, 5, 95);
  const y = clamp((screen.y / Math.max(window.innerHeight, 1)) * 100, 8, 92);
  if (immediate) {
    root.style.setProperty("--drop-x", `${x.toFixed(2)}%`);
    root.style.setProperty("--drop-y", `${y.toFixed(2)}%`);
  } else {
    requestAnimationFrame(() => {
      root.style.setProperty("--drop-x", `${x.toFixed(2)}%`);
      root.style.setProperty("--drop-y", `${y.toFixed(2)}%`);
    });
  }
  root.style.setProperty("--pan-x", `${((50 - x) * 0.022).toFixed(2)}vw`);
  root.style.setProperty("--pan-y", `${((50 - y) * 0.014).toFixed(2)}vh`);
  return { x: (x / 100) * window.innerWidth, y: (y / 100) * window.innerHeight };
}

function wordAngles(xPercent) {
  if (xPercent > 68) return [142, 180, 218, 105, 255];
  if (xPercent < 34) return [-36, 6, 48, -82, 92];
  return [-142, -72, -10, 58, 132];
}

function renderMemoryWords(layers) {
  const rootStyles = getComputedStyle($("#rain-atlas"));
  const xPercent = Number.parseFloat(rootStyles.getPropertyValue("--drop-x")) || 50;
  const angles = wordAngles(xPercent);
  const selected = layers.slice(0, 5);
  $("#memory-words").innerHTML = selected
    .map(
      (layer, index) => `
        <button
          class="memory-word"
          type="button"
          data-layer="${escapeHtml(layer.id)}"
          data-mark="${escapeHtml(layer.mark || "史")}"
          style="--angle:${angles[index]}deg;--delay:${180 + index * 90}ms"
          aria-label="查看${escapeHtml(layer.dataset)}"
        >
          <span>
            <b>${escapeHtml(layer.visual_hook || layer.dataset)}</b>
            <small>${escapeHtml(layer.library)}</small>
          </span>
        </button>
      `
    )
    .join("");
}

function updateCellUI({ ripple = true, immediate = false } = {}) {
  const cell = currentCell();
  const depth = currentDepth();
  if (!cell || !depth) return;

  $$(".memory-cell").forEach((node, index) => {
    node.classList.toggle("is-active", index === state.placeIndex);
  });
  $$(".depth-mark").forEach((mark, index) => {
    mark.classList.toggle("is-active", index === state.depthIndex);
  });

  $("#header-modern").textContent = cell.modern;
  $("#header-coordinate").textContent = `${Number(cell.lat).toFixed(2)}°N · ${Number(cell.lng).toFixed(2)}°E`;
  $("#place-name").textContent = cell.name;
  $("#place-note").textContent = cell.note;
  $("#weather-label").textContent = depth.weather;
  $("#time-caption").textContent = depth.caption;
  $("#time-label").textContent = depth.label;
  $("#time-ghost").textContent = String(depth.year);
  $("#layer-count").textContent = String(depth.layers.length);

  const root = $("#rain-atlas");
  root.style.setProperty("--depth", String(state.depthIndex));
  root.style.setProperty("--world-scale", String(1.02 + state.depthIndex * 0.018));
  root.style.setProperty("--tilt", `${(state.depthIndex * 0.45).toFixed(2)}deg`);
  root.style.setProperty("--rain-strength", String(depth.intensity || 0.5));
  const position = setDropPosition(cell, immediate);
  renderMemoryWords(depth.layers);
  if (ripple && state.exploring) addRipple(position.x, position.y, true);
  if (state.weather) state.weather.intensity = depth.intensity || 0.5;

  clearTimeout(state.resizeTimer);
  state.resizeTimer = window.setTimeout(() => setDropPosition(cell, true), 980);
}

function activatePlace(index, options = {}) {
  if (!state.atlas?.cells.length) return;
  state.placeIndex = clamp(index, 0, state.atlas.cells.length - 1);
  updateCellUI(options);
}

function activateDepth(index, options = {}) {
  if (!state.atlas?.time_depths.length) return;
  state.depthIndex = clamp(index, 0, state.atlas.time_depths.length - 1);
  updateCellUI(options);
}

function closestCellIndex(clientX, clientY) {
  let closest = { index: state.placeIndex, distance: Number.POSITIVE_INFINITY };
  $$(".memory-cell").forEach((node, index) => {
    const rect = node.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const distance = Math.hypot(clientX - x, clientY - y);
    if (distance < closest.distance) closest = { index, distance };
  });
  return closest.index;
}

function renderArchive(focusLayerId = "") {
  const cell = currentCell();
  const depth = currentDepth();
  if (!cell || !depth) return;
  $("#archive-era").textContent = depth.label;
  $("#archive-place").textContent = cell.name;
  $("#archive-stream").innerHTML = depth.layers
    .map((layer) => {
      const href = layer.source_url || state.atlas.catalog.catalog_url || "#";
      const focused = focusLayerId === layer.id ? " is-focused" : "";
      return `
        <a
          class="archive-item${focused}"
          href="${escapeHtml(href)}"
          target="_blank"
          rel="noreferrer"
          data-layer="${escapeHtml(layer.id)}"
        >
          <span class="archive-item-mark">${escapeHtml(layer.mark || "史")}</span>
          <span>
            <h3>${escapeHtml(layer.dataset)}</h3>
            <p>${escapeHtml(layer.description || layer.match_reason || "与当前地点或年代建立目录级关联。")}</p>
          </span>
          <span class="archive-item-source">
            <b>${escapeHtml(layer.library)}</b>
            ${escapeHtml(layer.count || layer.media || "目录级资源")}<br />
            ${escapeHtml(layer.match_strength || "语境关联")}
          </span>
        </a>
      `;
    })
    .join("");
}

function openArchive(focusLayerId = "") {
  if (!state.exploring) return;
  clearTimeout(state.holdingTimer);
  $("#rain-atlas").classList.remove("is-holding");
  renderArchive(focusLayerId);
  state.previousFocus = document.activeElement;
  $("#water-archive").hidden = false;
  document.body.dataset.archiveOpen = "true";
  requestAnimationFrame(() => {
    $("#archive-close").focus();
    if (focusLayerId) {
      $(`.archive-item[data-layer="${focusLayerId}"]`)?.scrollIntoView({
        block: "center",
        behavior: state.reducedMotion ? "auto" : "smooth",
      });
    }
  });
}

function closeArchive() {
  $("#water-archive").hidden = true;
  delete document.body.dataset.archiveOpen;
  state.previousFocus?.focus?.();
}

function renderSourceRain() {
  const catalog = state.atlas.catalog;
  $("#source-count").textContent = `${catalog.provider_count}方`;
  $("#provider-total").textContent = String(catalog.provider_count);
  $("#resource-total").textContent = String(catalog.resource_count);
  $("#time-span").textContent = catalog.time_span || "古今";
  $("#catalog-link").href = catalog.catalog_url;
  $("#provider-rain").innerHTML = catalog.providers
    .map(
      (provider) => `
        <article class="provider">
          <b>${escapeHtml(provider.name)}</b>
          <span>${escapeHtml(provider.region)} · ${escapeHtml(provider.role)}</span>
        </article>
      `
    )
    .join("");
}

function createWeather() {
  if (state.reducedMotion) return null;
  const canvas = $("#rain-canvas");
  const context = canvas.getContext("2d", { alpha: true });
  const weather = {
    canvas,
    context,
    drops: [],
    ripples: [],
    width: 0,
    height: 0,
    ratio: 1,
    running: false,
    frame: 0,
    intensity: 0.5,
  };

  const resetDrop = (drop, fresh = false) => {
    drop.x = Math.random() * weather.width;
    drop.y = fresh ? Math.random() * weather.height : -20 - Math.random() * 90;
    drop.length = 4 + Math.random() * 17;
    drop.speed = 2.1 + Math.random() * 4.8;
    drop.alpha = 0.05 + Math.random() * 0.16;
    drop.drift = -0.2 + Math.random() * 0.25;
  };

  weather.resize = () => {
    const rect = canvas.getBoundingClientRect();
    weather.width = Math.max(1, rect.width);
    weather.height = Math.max(1, rect.height);
    weather.ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(weather.width * weather.ratio);
    canvas.height = Math.round(weather.height * weather.ratio);
    context.setTransform(weather.ratio, 0, 0, weather.ratio, 0, 0);
    const count = Math.round(clamp(weather.width / 11, 65, 170));
    weather.drops = Array.from({ length: count }, () => {
      const drop = {};
      resetDrop(drop, true);
      return drop;
    });
  };

  weather.draw = () => {
    if (!weather.running) return;
    context.clearRect(0, 0, weather.width, weather.height);
    const activeCount = Math.round(weather.drops.length * clamp(weather.intensity, 0.2, 1));
    context.lineWidth = 0.6;
    for (let index = 0; index < activeCount; index += 1) {
      const drop = weather.drops[index];
      drop.x += drop.drift;
      drop.y += drop.speed;
      if (drop.y > weather.height + 30) resetDrop(drop);
      context.beginPath();
      context.moveTo(drop.x, drop.y);
      context.lineTo(drop.x + drop.drift * 2, drop.y + drop.length);
      context.strokeStyle = `rgba(225, 235, 224, ${drop.alpha})`;
      context.stroke();
    }

    weather.ripples = weather.ripples.filter((ripple) => ripple.life < 1);
    weather.ripples.forEach((ripple) => {
      ripple.life += 0.012;
      const ease = 1 - (1 - ripple.life) ** 3;
      const radius = 18 + ease * ripple.radius;
      context.beginPath();
      context.ellipse(ripple.x, ripple.y, radius, radius * 0.32, 0, 0, Math.PI * 2);
      context.strokeStyle = `rgba(54, 99, 95, ${(1 - ripple.life) * ripple.alpha})`;
      context.lineWidth = 0.7;
      context.stroke();
    });

    weather.frame = requestAnimationFrame(weather.draw);
  };

  weather.start = () => {
    if (weather.running) return;
    weather.running = true;
    weather.draw();
  };

  weather.stop = () => {
    weather.running = false;
    cancelAnimationFrame(weather.frame);
    context.clearRect(0, 0, weather.width, weather.height);
  };

  weather.resize();
  return weather;
}

function addRipple(x, y, strong = false) {
  if (!state.weather) return;
  const count = strong ? 3 : 1;
  for (let index = 0; index < count; index += 1) {
    state.weather.ripples.push({
      x,
      y,
      life: -index * 0.13,
      radius: strong ? 185 + index * 64 : 92,
      alpha: strong ? 0.52 : 0.32,
    });
  }
}

function buildRainNoise(context) {
  const duration = 3;
  const buffer = context.createBuffer(2, context.sampleRate * duration, context.sampleRate);
  for (let channelIndex = 0; channelIndex < buffer.numberOfChannels; channelIndex += 1) {
    const data = buffer.getChannelData(channelIndex);
    let low = 0;
    for (let index = 0; index < data.length; index += 1) {
      const white = Math.random() * 2 - 1;
      low = low * 0.985 + white * 0.015;
      data[index] = white * 0.13 + low * 1.25;
    }
  }
  return buffer;
}

function scheduleWaterDrop(audio) {
  if (!audio || !state.soundOn) return;
  const now = audio.context.currentTime;
  const oscillator = audio.context.createOscillator();
  const gain = audio.context.createGain();
  const filter = audio.context.createBiquadFilter();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(480 + Math.random() * 520, now);
  oscillator.frequency.exponentialRampToValueAtTime(170 + Math.random() * 120, now + 0.08);
  filter.type = "bandpass";
  filter.frequency.value = 730;
  filter.Q.value = 2.4;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.012 + Math.random() * 0.014, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  oscillator.start(now);
  oscillator.stop(now + 0.13);
  audio.dropTimer = window.setTimeout(() => scheduleWaterDrop(audio), 650 + Math.random() * 2300);
}

async function startSound() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    $("#sound-button").disabled = true;
    $("#sound-button").setAttribute("aria-label", "当前浏览器不支持环境声");
    return false;
  }

  if (!state.audio) {
    const context = new AudioContextClass();
    const master = context.createGain();
    const rainGain = context.createGain();
    const lowpass = context.createBiquadFilter();
    const source = context.createBufferSource();
    master.gain.value = 0.0001;
    rainGain.gain.value = 0.075;
    lowpass.type = "lowpass";
    lowpass.frequency.value = 1900;
    lowpass.Q.value = 0.4;
    source.buffer = buildRainNoise(context);
    source.loop = true;
    source.connect(lowpass);
    lowpass.connect(rainGain);
    rainGain.connect(master);
    master.connect(context.destination);
    source.start();
    state.audio = { context, master, rainGain, lowpass, source, dropTimer: 0 };
  }

  state.soundOn = true;
  const audio = state.audio;
  await audio.context.resume();
  const now = audio.context.currentTime;
  audio.master.gain.cancelScheduledValues(now);
  audio.master.gain.linearRampToValueAtTime(0.14, now + 1.2);
  $("#sound-button").setAttribute("aria-pressed", "true");
  $("#sound-button").setAttribute("aria-label", "关闭雨声");
  clearTimeout(audio.dropTimer);
  scheduleWaterDrop(audio);
  return true;
}

function stopSound() {
  state.soundOn = false;
  $("#sound-button").setAttribute("aria-pressed", "false");
  $("#sound-button").setAttribute("aria-label", "开启雨声");
  if (!state.audio) return;
  clearTimeout(state.audio.dropTimer);
  const now = state.audio.context.currentTime;
  state.audio.master.gain.cancelScheduledValues(now);
  state.audio.master.gain.linearRampToValueAtTime(0.0001, now + 0.5);
}

async function toggleSound() {
  if (state.soundOn) stopSound();
  else await startSound();
}

async function enterExperience() {
  if (state.exploring) return;
  state.exploring = true;
  const root = $("#rain-atlas");
  root.classList.add("is-exploring");
  $("#place-voice").hidden = false;
  $("#memory-words").hidden = false;
  $("#time-depth").hidden = false;
  $("#gesture-line").hidden = false;
  updateCellUI({ ripple: true });
  state.weather?.start();
  await startSound();
  root.focus?.({ preventScroll: true });
}

function pointerDown(event) {
  if (!state.exploring || !$("#water-archive").hidden) return;
  if (event.target.closest("button, a, dialog, aside")) return;
  state.dragging = {
    id: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    moved: false,
  };
  $("#rain-atlas").setPointerCapture?.(event.pointerId);
  $("#rain-atlas").classList.add("is-holding");
  clearTimeout(state.holdingTimer);
  state.holdingTimer = window.setTimeout(() => {
    if (state.dragging && !state.dragging.moved) {
      openArchive();
      state.dragging = null;
    }
  }, 680);
}

function pointerMove(event) {
  if (!state.dragging || state.dragging.id !== event.pointerId) return;
  const distance = Math.hypot(event.clientX - state.dragging.startX, event.clientY - state.dragging.startY);
  if (distance < 7) return;
  state.dragging.moved = true;
  clearTimeout(state.holdingTimer);
  $("#rain-atlas").classList.remove("is-holding");
  const nextIndex = closestCellIndex(event.clientX, event.clientY);
  if (nextIndex !== state.placeIndex) activatePlace(nextIndex, { ripple: true });
}

function pointerUp(event) {
  if (!state.dragging || state.dragging.id !== event.pointerId) return;
  clearTimeout(state.holdingTimer);
  $("#rain-atlas").classList.remove("is-holding");
  if (!state.dragging.moved) {
    const nextIndex = closestCellIndex(event.clientX, event.clientY);
    activatePlace(nextIndex, { ripple: true });
  }
  state.dragging = null;
}

function bindInteractions() {
  const root = $("#rain-atlas");

  $("#enter-rain").addEventListener("click", enterExperience);
  $("#sound-button").addEventListener("click", toggleSound);
  $("#archive-close").addEventListener("click", closeArchive);

  $("#memory-cells").addEventListener("click", (event) => {
    const cell = event.target.closest(".memory-cell");
    if (!cell) return;
    activatePlace(Number(cell.dataset.index), { ripple: true });
  });
  $("#memory-cells").addEventListener("keydown", (event) => {
    if (!["Enter", "Space"].includes(event.code)) return;
    const cell = event.target.closest(".memory-cell");
    if (!cell) return;
    event.preventDefault();
    activatePlace(Number(cell.dataset.index), { ripple: true });
  });

  $("#memory-words").addEventListener("click", (event) => {
    const word = event.target.closest(".memory-word");
    if (word) openArchive(word.dataset.layer || "");
  });

  $("#depth-ruler").addEventListener("click", (event) => {
    const mark = event.target.closest(".depth-mark");
    if (mark) activateDepth(Number(mark.dataset.depth), { ripple: true });
  });

  root.addEventListener("pointerdown", pointerDown);
  root.addEventListener("pointermove", pointerMove);
  root.addEventListener("pointerup", pointerUp);
  root.addEventListener("pointercancel", pointerUp);

  root.addEventListener(
    "wheel",
    (event) => {
      if (!state.exploring || !$("#water-archive").hidden || $$("dialog[open]").length) return;
      event.preventDefault();
      const now = performance.now();
      if (now < state.wheelLock) return;
      const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      if (Math.abs(delta) < 8) return;
      activateDepth(state.depthIndex + (delta > 0 ? 1 : -1), { ripple: true });
      state.wheelLock = now + 420;
    },
    { passive: false }
  );

  const sourceDialog = $("#source-rain");
  const aboutDialog = $("#about-rain");
  $("#source-button").addEventListener("click", () => sourceDialog.showModal());
  $("#source-close").addEventListener("click", () => sourceDialog.close());
  $("#about-button").addEventListener("click", () => aboutDialog.showModal());
  $("#about-close").addEventListener("click", () => aboutDialog.close());
  [sourceDialog, aboutDialog].forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });

  document.addEventListener("keydown", (event) => {
    if (!$("#water-archive").hidden) {
      if (event.code === "Escape") {
        event.preventDefault();
        closeArchive();
      }
      if (event.code === "Tab") {
        const focusable = $$('button, a[href]', $("#water-archive")).filter(
          (element) => !element.hasAttribute("disabled")
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (!state.exploring || $$("dialog[open]").length) return;
    if (event.code === "ArrowRight") activatePlace(state.placeIndex + 1, { ripple: true });
    if (event.code === "ArrowLeft") activatePlace(state.placeIndex - 1, { ripple: true });
    if (event.code === "ArrowDown") activateDepth(state.depthIndex + 1, { ripple: true });
    if (event.code === "ArrowUp") activateDepth(state.depthIndex - 1, { ripple: true });
    if (event.code === "Enter") openArchive();
    if (event.code === "Space") {
      event.preventDefault();
      toggleSound();
    }
  });

  window.addEventListener(
    "resize",
    () => {
      state.weather?.resize();
      clearTimeout(state.resizeTimer);
      state.resizeTimer = window.setTimeout(() => updateCellUI({ ripple: false, immediate: true }), 120);
    },
    { passive: true }
  );

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) state.weather?.stop();
    else if (state.exploring) state.weather?.start();
  });
}

async function init() {
  bindInteractions();
  const root = $("#rain-atlas");
  try {
    state.atlas = await api("/api/rain-atlas");
    renderCells();
    renderWaterThreads();
    renderDepthRuler();
    renderSourceRain();
    $("#about-statement").textContent = state.atlas.statement;
    const initialIndex = state.atlas.cells.findIndex((cell) => cell.id === "suzhou");
    state.placeIndex = initialIndex >= 0 ? initialIndex : 0;
    state.weather = createWeather();
    updateCellUI({ ripple: false, immediate: true });
    $("#enter-rain").hidden = false;
    root.classList.remove("is-loading");
    requestAnimationFrame(() => root.classList.add("is-ready"));
  } catch (error) {
    root.classList.remove("is-loading");
    $("#loading-copy").textContent = `这场雨暂时没有接上数据：${error.message}`;
    $("#loading-copy").style.color = "#70453d";
    $("#opening-copy").style.opacity = "1";
    $("#opening-copy").style.transform = "none";
  }
}

init();

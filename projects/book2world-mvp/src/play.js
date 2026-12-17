const numerals = ["壹", "贰", "叁", "肆", "伍", "陆"];
const appBase = import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
const appUrl = (path = "") => `${appBase}${path.replace(/^\/+/, "")}`;
const stationPoints = [
  { x: 25, y: 37 },
  { x: 50, y: 35 },
  { x: 76, y: 39 },
  { x: 77, y: 58 },
  { x: 64, y: 72 },
  { x: 36, y: 72 },
];
const heldKeys = new Set();
const mobileLayout = window.matchMedia("(max-width: 1000px)");
const touchControls = window.matchMedia("(pointer: coarse)");

const els = {
  title: document.querySelector("#game-title"),
  subtitle: document.querySelector("#game-subtitle"),
  quest: document.querySelector("#game-quest"),
  world: document.querySelector("#world"),
  worldArt: document.querySelector("#world-art"),
  player: document.querySelector("#player"),
  processSprite: document.querySelector("#process-sprite"),
  phaseTrack: document.querySelector("#phase-track"),
  stations: document.querySelector("#stations"),
  hudPhase: document.querySelector("#hud-phase"),
  dockHint: document.querySelector("#dock-hint"),
  interactionPrompt: document.querySelector("#interaction-prompt"),
  actionPanel: document.querySelector("#game-action-panel"),
  experimentCode: document.querySelector("#experiment-code"),
  experimentTitle: document.querySelector("#experiment-title"),
  controls: document.querySelector("#controls"),
  processLabel: document.querySelector("#process-label"),
  processCurtain: document.querySelector("#process-curtain"),
  story: document.querySelector("#story-onboarding"),
  storyTotal: document.querySelector("#story-total"),
  storySource: document.querySelector("#story-source"),
  storyTitle: document.querySelector("#story-title"),
  storyCopy: document.querySelector("#story-copy"),
  storyGoal: document.querySelector("#story-goal"),
  storyRoute: document.querySelector("#story-route"),
  storyNext: document.querySelector("#story-next"),
  review: document.querySelector("#memory-review"),
  reviewSlots: document.querySelector("#review-slots"),
  reviewCards: document.querySelector("#review-cards"),
  reviewClear: document.querySelector("#review-clear"),
  reviewClose: document.querySelector("#review-close"),
  result: document.querySelector("#result-card"),
  resultKicker: document.querySelector("#result-kicker"),
  resultTitle: document.querySelector("#result-title"),
  resultSummary: document.querySelector("#result-summary"),
  resultRoute: document.querySelector("#result-route"),
  resultLesson: document.querySelector("#result-lesson"),
  back: document.querySelector("#back-button"),
  resultBack: document.querySelector("#result-back-button"),
  memoryRibbon: document.querySelector("#memory-ribbon"),
  reset: document.querySelector("#reset-button"),
  sound: document.querySelector("#sound-toggle"),
  toast: document.querySelector("#toast"),
};

const returnTargetKey = "book2world:returnTarget";

function arrangeObjective() {
  const objective = els.dockHint.closest(".map-objective");
  // Keep the task readable without placing it over the map's touch targets.
  if (mobileLayout.matches) {
    els.world.parentElement.prepend(objective);
  } else {
    els.world.prepend(objective);
  }
  els.interactionPrompt.querySelector("kbd").textContent = touchControls.matches ? "点按" : "E";
}

// Reading and interaction panels belong to the viewport, not the 3:2 map.
document.body.append(els.story, els.review, els.result, els.actionPanel);

function fitWorldToFrame() {
  const frame = els.world.parentElement;
  const objective = els.dockHint.closest(".map-objective");
  const style = getComputedStyle(objective);
  const objectiveHeight = objective.parentElement === frame
    ? objective.offsetHeight + parseFloat(style.marginTop) + parseFloat(style.marginBottom)
    : 0;
  const height = Math.max(0, frame.clientHeight - objectiveHeight);
  const width = Math.min(frame.clientWidth, height * 1.5);
  els.world.style.width = `${width}px`;
  els.world.style.height = `${width / 1.5}px`;
}

const stageResizeObserver = new ResizeObserver(fitWorldToFrame);
stageResizeObserver.observe(els.world.parentElement);
stageResizeObserver.observe(els.dockHint.closest(".map-objective"));

function arrivalHint(action) {
  return touchControls.matches ? `到啦！点下方按钮，${action}。` : `到啦！按 E，${action}。`;
}

function movementHint() {
  return touchControls.matches ? "点亮起的地点即可走过去，再点出现的按钮开始。" : "用方向键带角色走一走，也可以点一下地面。";
}

arrangeObjective();
mobileLayout.addEventListener("change", arrangeObjective);
touchControls.addEventListener("change", () => { arrangeObjective(); if (schema) render(); });

function suiteHomeUrl() {
  if (["127.0.0.1", "localhost"].includes(window.location.hostname) && window.location.port === "4173") {
    return "http://127.0.0.1:8799/";
  }
  const suiteBase = appBase.replace(/compiler\/$/, "");
  return new URL(suiteBase, window.location.origin).href;
}

function validReturnTarget(value) {
  try {
    const target = new URL(value, window.location.href);
    const suite = new URL(suiteHomeUrl());
    const compiler = new URL(appBase, window.location.origin);
    const staysInsideSuite = target.origin === suite.origin && target.pathname.startsWith(suite.pathname);
    const pointsBackIntoGame = target.origin === compiler.origin && target.pathname.startsWith(compiler.pathname);
    return staysInsideSuite && !pointsBackIntoGame ? target.href : "";
  } catch {
    return "";
  }
}

function rememberReturnTarget() {
  const requested = new URLSearchParams(window.location.search).get("returnTo");
  if (requested) {
    const target = validReturnTarget(requested);
    if (target) sessionStorage.setItem(returnTargetKey, target);
    else sessionStorage.removeItem(returnTargetKey);
    return;
  }
  const referrer = document.referrer ? validReturnTarget(document.referrer) : "";
  if (referrer) sessionStorage.setItem(returnTargetKey, referrer);
  else sessionStorage.removeItem(returnTargetKey);
}

let returnTransitionActive = false;

function waitForNamedAnimation(element, animationName, fallbackMs, complete) {
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    window.clearTimeout(fallback);
    element?.removeEventListener("animationend", onAnimationEnd);
    complete();
  };
  const onAnimationEnd = (event) => {
    if (event.target === element && event.animationName === animationName) finish();
  };
  element?.addEventListener("animationend", onAnimationEnd);
  const fallback = window.setTimeout(finish, fallbackMs);
}

function resetReturnTransition() {
  document.querySelectorAll(".book-return-transition").forEach((overlay) => overlay.remove());
  document.documentElement.classList.remove("book-experience-returning");
  returnTransitionActive = false;
}

window.addEventListener("pageshow", resetReturnTransition);

function finishReturnFromGame(target, completed = false) {
  const destination = new URL(target || suiteHomeUrl());
  destination.searchParams.set("returningFrom", "book");
  if (loadedRunId) destination.searchParams.set("realmRun", loadedRunId);
  else destination.searchParams.delete("realmRun");
  if (completed) destination.searchParams.set("realmDone", "book");
  else destination.searchParams.delete("realmDone");
  sessionStorage.removeItem(returnTargetKey);
  window.location.assign(destination.href);
}

function returnFromGame(completed = false) {
  if (returnTransitionActive) return;
  returnTransitionActive = true;
  const target = validReturnTarget(sessionStorage.getItem(returnTargetKey) || "");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    finishReturnFromGame(target, completed);
    return;
  }
  const overlay = document.createElement("div");
  overlay.className = "book-return-transition";
  overlay.setAttribute("aria-hidden", "true");
  overlay.innerHTML = "<i></i>";
  document.body.appendChild(overlay);
  document.documentElement.classList.add("book-experience-returning");
  overlay.getBoundingClientRect();
  requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add("is-closing")));
  const beginBloom = () => {
    overlay.classList.add("is-blooming");
    waitForNamedAnimation(overlay.querySelector("i"), "book-return-light-bloom", 2_650, () => {
      finishReturnFromGame(target, completed);
    });
  };
  waitForNamedAnimation(document.querySelector(".app-shell"), "book-world-return-dissolve", 1_950, beginBloom);
}

rememberReturnTarget();

let schema;
let assets;
let loadedRunId = "";
let processTimer;
let toastTimer;
let audioContext;
let lastFrame = performance.now();
const state = {
  phaseIndex: 0,
  introOpen: true,
  introIndex: 0,
  panelOpen: false,
  running: false,
  revealOpen: false,
  complete: false,
  reviewOpen: false,
  reviewAvailable: false,
  reviewDeck: [],
  reviewSelection: [],
  playerX: 50,
  playerY: 84,
  direction: "down",
  moving: false,
  targetX: null,
  targetY: null,
  nearStation: false,
  mistakes: 0,
  score: 0,
  tapCount: 0,
  orderSelection: [],
  orderDeck: [],
  challengeStarted: 0,
  sound: true,
};

const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

function escapeMarkup(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function frameExperience(gameSchema) {
  gameSchema.opening ||= {};
  gameSchema.ending ||= {};
  gameSchema.opening.title ||= `${gameSchema.title}里发生了什么？`;
  gameSchema.opening.setup ||= gameSchema.summary;
  gameSchema.opening.goal ||= gameSchema.quest;
  gameSchema.ending.title ||= "把刚才的故事从头说回来";
  gameSchema.ending.recap ||= gameSchema.summary;
  gameSchema.ending.takeaway ||= gameSchema.lesson;
  return gameSchema;
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => els.toast.classList.remove("is-visible"), 2100);
}

function tone(frequency = 420, duration = 0.07) {
  if (!state.sound) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    audioContext ||= new Audio();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.035, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch {
    // Sound is optional.
  }
}

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  if (copy.length > 2 && copy.every((item, index) => item === items[index])) [copy[0], copy[1]] = [copy[1], copy[0]];
  return copy;
}

function legacySchema(source) {
  if (/守株|兔走触株|释其耒/.test(source || "")) {
    return {
      version: 2,
      title: "守株待兔",
      subtitle: "《韩非子·五蠹》",
      quest: "陪农夫经历这件事，再帮他想明白哪里做错了",
      summary: "农夫偶然捡到一只撞树而死的兔子，就不再耕田，天天守着树桩，结果再也没有等到兔子。",
      lesson: "偶然发生一次的好事，不会因为一直等待就再来一次。",
      steps: [
        { key: "s1", short: "耕田", station: "田垄", introTitle: "先陪农夫好好耕田", introCopy: "太阳出来啦，农夫拿着木耒，一下一下翻开泥土。", quote: "宋人有耕者。", task: "点几下田地，帮农夫把土翻松吧！", label: "泥土正在一块块松开…", explain: "故事一开始，农夫本来是在认真耕田。", interaction: { type: "tap", prompt: "点一点击松泥土", targetClicks: 4 } },
        { key: "s2", short: "兔来", station: "小路", introTitle: "咦，一只兔子飞快跑来啦", introCopy: "它跑得太急，眼看就要冲到田边的树桩旁。", quote: "兔走触株，折颈而死。", task: "看准兔子靠近树桩的时候，马上按下！", label: "兔子正飞快跑向树桩…", explain: "“走”在古文里是跑。兔子跑得太快，撞上树桩死了。", interaction: { type: "timing", prompt: "兔子靠近树桩时按下" } },
        { key: "s3", short: "拾兔", station: "树桩", introTitle: "农夫白捡到了一只兔子", introCopy: "今天运气真好！可这是碰巧发生的，还是每天都会发生呢？", quote: "兔走触株，折颈而死。", task: "这只兔子是怎么得到的？", label: "农夫正把兔子放进竹筐…", explain: "兔子是自己撞上树桩的。农夫没有追到它，也没有设下陷阱。", interaction: { type: "choice", prompt: "兔子为什么到了农夫手里？", options: ["兔子意外撞树", "农夫每天都能抓到", "兔子主动送上门", "庄稼变成了兔子"], correctIndex: 0 } },
        { key: "s4", short: "守株", station: "田边", introTitle: "第二天，农夫却把农具放下了", introCopy: "他不再翻土，只坐在树桩旁，盼着再来一只兔子。", quote: "因释其耒而守株，冀复得兔。", task: "按故事里的顺序，把三件事排好", label: "农夫坐在树桩旁，从早等到晚…", explain: "“释其耒”就是放下农具。“冀”是希望。", interaction: { type: "order", prompt: "农夫接下来做了什么？", items: ["放下农具", "守着树桩", "盼再得兔"], correctOrder: ["放下农具", "守着树桩", "盼再得兔"] } },
        { key: "s5", short: "空等", station: "荒田", introTitle: "等呀等，兔子没有再来", introCopy: "田地却一天比一天荒。光等着真的有用吗？", quote: "兔不可复得，而身为宋国笑。", task: "哪一种做法，才更可能有收获？", label: "树桩旁还是空空的…", explain: "农夫再也没等到兔子，反而耽误了耕田。", interaction: { type: "choice", prompt: "以后怎样做更聪明？", options: ["回去认真耕田", "再等一整年", "多找几个树桩", "把农具藏起来"], correctIndex: 0 } },
      ],
    };
  }
  const pieces = String(source || "一段古文").split(/[。！？；]/).map((item) => item.trim()).filter(Boolean).slice(0, 4);
  while (pieces.length < 4) pieces.push("再看看原文里的下一件事");
  return {
    version: 2,
    title: "典籍小世界",
    subtitle: "根据原文生成",
    quest: "走进这段古文，把发生的事做一遍",
    summary: String(source || "").slice(0, 100),
    lesson: "按顺序做一遍，就能真正看懂这段古文。",
    steps: pieces.map((quote, index) => ({ key: `s${index + 1}`, short: `第${index + 1}步`, station: "故事地点", introTitle: "看看这里发生了什么", introCopy: quote, quote, task: "点几下，让故事继续吧！", label: "故事正在继续…", explain: `这一小步来自原文：“${quote}”。`, interaction: { type: "tap", prompt: "点一点击续故事", targetClicks: 4 } })),
  };
}

function assetWorkerSheet(saveAssets) {
  if (saveAssets.workerSheet) return saveAssets.workerSheet;
  return String(saveAssets.worker || "").replace(/worker-idle\.png$/, "worker-sheet.png");
}

// Keep the decoded frames alive for the whole visit. HTTP cache alone avoids a
// second download, but retaining the Image objects also prevents the first
// process animation from paying a decode cost on its opening frame.
const playbackImageCache = new Map();
const playbackImageLoads = new Map();

let worldReady = false;
let worldLoading = false;
let gameRevision = 0;

function loadPlaybackImageOnce(url, priority = "low") {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = priority;
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      image.onload = image.onerror = null;
      if (error) { image.removeAttribute("src"); reject(error); }
      else { playbackImageCache.set(url, image); resolve(); }
    };
    const timer = setTimeout(() => finish(new Error("画面暂时没有载入，请重试")), 15000);
    image.onload = async () => {
      try { if (typeof image.decode === "function") await image.decode(); } catch {}
      finish(image.naturalWidth ? undefined : new Error("图片无法读取"));
    };
    image.onerror = () => finish(new Error("图片暂时无法读取"));
    image.src = url;
  });
}

function preloadPlaybackImage(url, priority = "low") {
  if (!url || playbackImageCache.has(url)) return Promise.resolve();
  if (playbackImageLoads.has(url)) return playbackImageLoads.get(url);
  const task = loadPlaybackImageOnce(url, priority)
    .finally(() => playbackImageLoads.delete(url));
  playbackImageLoads.set(url, task);
  return task;
}

async function preloadStep(step, priority = "low") {
  const urls = [...new Set(assets.animations?.[step.key] || [])];
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(2, urls.length) }, async () => {
    while (cursor < urls.length) await preloadPlaybackImage(urls[cursor++], priority);
  }));
}

async function prepareWorld() {
  if (worldLoading || worldReady) return;
  worldLoading = true;
  els.storyNext.disabled = true;
  els.storyNext.textContent = "场景载入中，可以先读前情…";
  try {
    if (!assets.world || !assetWorkerSheet(assets)) throw new Error("场景素材未就绪");
    await Promise.all([
      preloadPlaybackImage(assets.world, "high"),
      preloadPlaybackImage(assetWorkerSheet(assets), "high"),
    ]);
    els.worldArt.src = assets.world;
    try { await els.worldArt.decode(); } catch {}
    if (!els.worldArt.naturalWidth) throw new Error("场景暂时无法读取");
    els.worldArt.style.visibility = "visible";
    els.player.style.backgroundImage = `url("${assetWorkerSheet(assets)}")`;
    els.player.style.visibility = "visible";
    worldReady = true;
    document.documentElement.dataset.playbackAssetsReady = "world";
    els.storyNext.textContent = "我听明白了，进入故事 ▶";
    void preloadStep(schema.steps[0]).catch(() => {});
  } catch (error) {
    els.storyNext.textContent = "场景未载入，点击重试";
    els.dockHint.textContent = error.message;
  } finally {
    worldLoading = false;
    els.storyNext.disabled = false;
  }
}

async function loadGame() {
  const runId = new URLSearchParams(window.location.search).get("run") || "latest";
  const endpoint = runId === "latest" ? appUrl("api/latest") : appUrl(`api/runs/${encodeURIComponent(runId)}`);
  const response = await fetch(endpoint, { cache: "no-store" });
  if (!response.ok) throw new Error("这个像素世界还没有准备好，请先返回生成一次");
  const saved = await response.json();
  loadedRunId = typeof saved.runId === "string" ? saved.runId : runId === "latest" ? "" : runId;
  const placeholderSteps = Array.isArray(saved.schema?.steps) && saved.schema.steps.some((step) => (
    /^第[一二三四五六七八九十\d]+步$/.test(String(step.short || ""))
    || /^(?:故事地点|古代场景|场景地点|某处|这里)$/.test(String(step.station || ""))
    || /别着急，我们先看懂这一小句/.test(String(step.introCopy || ""))
  ));
  const invalidReason = saved.invalidReason
    || (!saved.schema ? "这次任务没有保存完整的游戏蓝图。" : "")
    || (saved.resolution?.confidence === "low" ? "系统没有找到可靠原文，却错误地继续生成了关卡。" : "")
    || (saved.schema?.title === "待确认的典故" ? "系统只拿到了占位标题，没有得到真正的典籍内容。" : "")
    || (placeholderSteps ? "系统只切开了原文，没有真正编译出人物、地点、行动和因果。" : "");
  if (invalidReason) {
    renderInvalidGame(saved, invalidReason);
    return;
  }
  schema = frameExperience(saved.schema);
  assets = saved.assets;
  setupGame();
  void prepareWorld();
}

function renderInvalidGame(saved, reason) {
  document.title = "无效关卡 · 运行典籍";
  els.title.textContent = "未找到可靠原文";
  els.subtitle.textContent = "这次生成已被拦截";
  els.quest.textContent = "没有原文证据，就不能运行典籍";
  if (saved.assets?.world) {
    els.worldArt.src = saved.assets.world;
    els.worldArt.alt = "已作废的生成场景";
  }
  els.player.hidden = true;
  els.story.hidden = true;
  els.actionPanel.classList.remove("is-open");
  els.actionPanel.hidden = true;
  els.processCurtain.hidden = true;
  els.processCurtain.style.display = "none";
  els.review.hidden = true;
  els.phaseTrack.innerHTML = "";
  els.stations.innerHTML = "";
  els.memoryRibbon.innerHTML = "";
  els.memoryRibbon.hidden = true;
  els.memoryRibbon.style.display = "none";
  els.hudPhase.textContent = "这次关卡不算数";
  els.dockHint.textContent = "请返回三境，换一条线索重新辨认原文。";
  els.result.hidden = false;
  els.resultKicker.textContent = "错误生成已拦截";
  const requestedTitle = String(saved.input || saved.resolution?.title || "这段典籍").replace(/[《》]/g, "");
  els.resultTitle.textContent = `这不是《${requestedTitle}》的故事`;
  els.resultSummary.textContent = reason;
  els.resultRoute.innerHTML = "";
  els.resultLesson.textContent = "已阻止它继续显示“你讲回来啦”。请重新检索正文后再生成。";
  document.body.classList.add("game-complete");
  window.__BOOK2WORLD_REVEAL_READY__?.();
}

function renderUnavailableGame(reason) {
  document.title = "关卡未就绪 · 运行典籍";
  els.title.textContent = "关卡还没有准备好";
  els.subtitle.textContent = "不会误跳到其他典故";
  els.quest.textContent = "请返回三境，重新生成这一条线索";
  els.player.hidden = true;
  els.story.hidden = true;
  els.actionPanel.classList.remove("is-open");
  els.actionPanel.hidden = true;
  els.processCurtain.hidden = true;
  els.processCurtain.style.display = "none";
  els.review.hidden = true;
  els.phaseTrack.innerHTML = "";
  els.stations.innerHTML = "";
  els.memoryRibbon.innerHTML = "";
  els.memoryRibbon.hidden = true;
  els.memoryRibbon.style.display = "none";
  els.hudPhase.textContent = "这个世界没有打开";
  els.dockHint.textContent = reason;
  els.result.hidden = false;
  els.resultKicker.textContent = "未找到这次生成记录";
  els.resultTitle.textContent = "请先生成，再进入故事";
  els.resultSummary.textContent = reason;
  els.resultRoute.innerHTML = "";
  els.resultLesson.textContent = "系统已经停止使用其他故事的旧缓存代替本次关卡。";
  document.body.classList.add("game-complete");
  window.__BOOK2WORLD_REVEAL_READY__?.();
}


function setupGame() {
  document.title = `${schema.title} · 运行典籍`;
  els.title.textContent = schema.title;
  els.subtitle.textContent = schema.subtitle || "典籍像素世界";
  els.quest.textContent = schema.quest;
  els.worldArt.alt = `${schema.title}的像素游戏场景`;
  els.phaseTrack.style.setProperty("--step-count", schema.steps.length);
  els.phaseTrack.innerHTML = schema.steps.map((step, index) => `<li data-index="${index}"><span>${numerals[index]}</span><b>${step.short}</b></li>`).join("");
  els.stations.innerHTML = schema.steps.map((step, index) => {
    const point = stationPoints[index];
    return `<button class="station dynamic-station" data-index="${index}" type="button" style="--sx:${point.x}%;--sy:${point.y}%" aria-label="${step.station} · ${step.short}"><span class="station-reticle"></span><span class="station-name"><b>${numerals[index]}</b> ${step.station}</span></button>`;
  }).join("");
  els.storyRoute.style.setProperty("--step-count", schema.steps.length);
  els.memoryRibbon.style.setProperty("--step-count", schema.steps.length);
  els.reviewSlots.style.setProperty("--step-count", schema.steps.length);
  els.reviewCards.style.setProperty("--review-columns", schema.steps.length === 4 ? 4 : Math.min(3, schema.steps.length));
  els.storyRoute.innerHTML = schema.steps.map((step, index) => `<li><span>${numerals[index]}</span><div><b>${escapeMarkup(step.short)}</b><p>${escapeMarkup(step.introCopy)}</p><blockquote>${escapeMarkup(step.quote)}</blockquote></div></li>`).join("");
  els.storyTotal.textContent = `共${schema.steps.length}步`;
  els.stations.querySelectorAll(".station").forEach((station) => {
    station.addEventListener("click", (event) => {
      event.stopPropagation();
      const index = Number(station.dataset.index);
      if (state.introOpen || state.panelOpen || state.running || state.reviewOpen || state.complete) return;
      if (index !== state.phaseIndex) {
        showToast(`还没到这里哦，我们先去${schema.steps[state.phaseIndex].station}`);
        return;
      }
      const point = stationPoints[index];
      state.targetX = point.x;
      state.targetY = point.y + 7;
    });
  });
  resetGame();
  window.__BOOK2WORLD_REVEAL_READY__?.();
}

function resetGame() {
  gameRevision += 1;
  window.clearInterval(processTimer);
  Object.assign(state, {
    phaseIndex: 0, introOpen: true, introIndex: 0, panelOpen: false, running: false, revealOpen: false,
    complete: false, reviewOpen: false, reviewAvailable: false, reviewDeck: shuffle(schema.steps.map((_step, index) => index)), reviewSelection: [],
    playerX: 50, playerY: 84, direction: "down", moving: false, targetX: null, targetY: null, nearStation: false,
    mistakes: 0, score: 0, tapCount: 0, orderSelection: [], orderDeck: [], challengeStarted: 0,
  });
  heldKeys.clear();
  els.processSprite.hidden = true;
  render();
  showToast("好呀，我们从故事开头再来一遍！");
}

function renderIntro() {
  els.story.hidden = !state.introOpen;
  if (!state.introOpen) return;
  els.storySource.textContent = schema.subtitle || "根据原典编排";
  els.storyTitle.textContent = schema.opening.title;
  els.storyCopy.textContent = schema.opening.setup;
  els.storyGoal.textContent = schema.opening.goal;
}

function changeIntro() {
  if (!schema || !worldReady) { if (schema) void prepareWorld(); return; }
  state.introOpen = false;
  tone(680, 0.14);
  showToast(`故事开始啦！先去${schema.steps[0].station}`);
  render();
}

function renderTrack() {
  els.phaseTrack.querySelectorAll("li").forEach((item, index) => {
    item.classList.toggle("is-current", !state.complete && !state.reviewOpen && index === state.phaseIndex);
    item.classList.toggle("is-complete", state.complete || state.reviewOpen || index < state.phaseIndex);
  });
  els.stations.querySelectorAll(".station").forEach((station) => {
    const index = Number(station.dataset.index);
    station.classList.toggle("is-active", !state.complete && !state.reviewOpen && index === state.phaseIndex);
    station.classList.toggle("is-near", state.nearStation && index === state.phaseIndex);
    station.classList.toggle("is-complete", state.complete || state.reviewOpen || index < state.phaseIndex);
  });
  els.memoryRibbon.innerHTML = schema.steps.map((step, index) => `<li class="${index < state.phaseIndex || state.reviewOpen || state.complete ? "is-earned" : ""}"><span>${numerals[index]}</span>${step.short}</li>`).join("");
}

function challengeMarkup(step) {
  const interaction = step.interaction || { type: "tap", targetClicks: 4 };
  if (interaction.type === "choice") {
    return `<p class="instruction">${interaction.prompt || step.task}</p><div class="universal-choices">${interaction.options.map((option, index) => `<button type="button" data-choice="${index}"><span>${String.fromCharCode(65 + index)}</span>${option}</button>`).join("")}</div>`;
  }
  if (interaction.type === "timing") {
    const prompt = String(interaction.prompt || step.task).replace(/[。！？!?]+$/, "");
    return `<p class="instruction">${prompt}。小游标跑进亮亮的地方时按下；没按准也没关系！</p><div class="timing-track"><span></span><i></i></div><button class="primary-action" id="timing-button" type="button">就是现在！</button>`;
  }
  if (interaction.type === "order") {
    const chosen = state.orderSelection.map((item) => `<b>${item}</b>`).join("<span>→</span>") || "<small>按顺序点三张小卡片</small>";
    return `<p class="instruction">${interaction.prompt || step.task}</p><div class="sequence-slots">${chosen}</div><div class="challenge-options">${state.orderDeck.map((item) => `<button type="button" data-order="${item}" ${state.orderSelection.includes(item) ? "disabled" : ""}>${item}</button>`).join("")}</div>`;
  }
  const target = Number(interaction.targetClicks) || 4;
  return `<p class="instruction">${interaction.prompt || step.task}</p><button class="tap-story-target" id="tap-target" type="button"><b>${state.tapCount >= target ? "好啦！" : "点一点"}</b><span>${state.tapCount} / ${target}</span></button><div class="auto-progress"><i style="width:${Math.min(100, state.tapCount / target * 100)}%"></i></div>`;
}

function wireChallenge(step) {
  const interaction = step.interaction;
  document.querySelectorAll("[data-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      if (Number(button.dataset.choice) === Number(interaction.correctIndex)) finishChallenge();
      else registerMistake("这个办法和刚才的故事不太一样");
    });
  });
  document.querySelector("#timing-button")?.addEventListener("click", () => {
    const elapsed = (performance.now() - state.challengeStarted) % 1600;
    const position = elapsed / 1600 * 100;
    // This is a children's memory game, not a reflex test. Keep the success
    // window intentionally broad so the interaction reinforces the event.
    if (position >= 25 && position <= 85) finishChallenge();
    else {
      registerMistake("还差一点点");
      state.challengeStarted = performance.now();
    }
  });
  document.querySelectorAll("[data-order]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = button.dataset.order;
      const expectedToken = interaction.correctOrder[state.orderSelection.length];
      const expected = /^\d+$/.test(String(expectedToken))
        ? interaction.items[Number(expectedToken)]
        : expectedToken;
      if (item !== expected) {
        registerMistake("顺序悄悄跑乱了");
        state.orderSelection = [];
        renderChallenge();
        return;
      }
      state.orderSelection.push(item);
      tone(430 + state.orderSelection.length * 70);
      if (state.orderSelection.length === interaction.correctOrder.length) finishChallenge();
      else renderChallenge();
    });
  });
  document.querySelector("#tap-target")?.addEventListener("click", () => {
    state.tapCount += 1;
    tone(390 + state.tapCount * 45);
    if (state.tapCount >= (Number(interaction.targetClicks) || 4)) finishChallenge();
    else renderChallenge();
  });
}

function renderChallenge() {
  els.actionPanel.classList.toggle("is-open", state.panelOpen || state.running || state.revealOpen);
  if (!state.panelOpen && !state.running && !state.revealOpen) return;
  const step = schema.steps[state.phaseIndex];
  els.experimentCode.textContent = `${state.phaseIndex + 1} / ${schema.steps.length}`;
  if (state.revealOpen) {
    els.experimentTitle.textContent = `${step.short}完成！`;
    els.controls.innerHTML = `<div class="classic-reveal"><small>真棒！古书里原来是这样说的</small><blockquote>${step.quote}</blockquote><p>${step.explain}</p></div><button class="primary-action" id="continue-button" type="button">${state.phaseIndex === schema.steps.length - 1 ? "我准备好把故事讲回来啦" : `好呀，去${schema.steps[state.phaseIndex + 1].station}`}</button>`;
    document.querySelector("#continue-button").addEventListener("click", continueAfterReveal);
    return;
  }
  if (state.running) {
    els.experimentTitle.textContent = step.introTitle;
    els.controls.innerHTML = `<p class="instruction process-copy">${step.label}</p><div class="auto-progress"><i style="width:${(state.phaseIndex + 1) / schema.steps.length * 100}%"></i></div><small class="auto-label">你刚才的动作真的让故事动起来了</small>`;
    return;
  }
  els.experimentTitle.textContent = step.task;
  els.controls.innerHTML = challengeMarkup(step);
  wireChallenge(step);
}

function registerMistake(message) {
  state.mistakes += 1;
  tone(145, 0.15);
  showToast(`没关系，${message}，我们再试一次！`);
  els.world.classList.add("challenge-error");
  window.setTimeout(() => els.world.classList.remove("challenge-error"), 340);
}

function openChallenge() {
  if (state.introOpen || state.reviewOpen || state.running || state.complete || !state.nearStation) return;
  if (state.reviewAvailable) {
    state.reviewOpen = true;
    state.reviewSelection = [];
    tone(560, 0.1);
    render();
    return;
  }
  void preloadStep(schema.steps[state.phaseIndex]).catch(() => {});
  state.panelOpen = true;
  state.revealOpen = false;
  state.tapCount = 0;
  state.orderSelection = [];
  state.orderDeck = stepInteractionItems();
  state.challengeStarted = performance.now();
  state.targetX = null;
  state.targetY = null;
  tone(520, 0.09);
  render();
}

function stepInteractionItems() {
  const interaction = schema.steps[state.phaseIndex].interaction;
  return interaction?.type === "order" ? shuffle(interaction.items) : [];
}

function startProcessAnimation(step) {
  window.clearInterval(processTimer);
  const frames = assets.animations?.[step.key] || [];
  if (!frames.length) return;
  let index = 0;
  const frameDelay = 250;
  const show = () => {
    els.processSprite.src = frames[index % frames.length];
    els.processSprite.hidden = false;
    index += 1;
  };
  show();
  processTimer = window.setInterval(show, frameDelay);
}

async function finishChallenge() {
  if (state.running) return;
  const step = schema.steps[state.phaseIndex];
  const revision = gameRevision;
  state.running = true;
  state.panelOpen = true;
  render();
  els.controls.innerHTML = '<p class="instruction process-copy">正在载入这一幕…</p>';
  try { await preloadStep(step, "high"); }
  catch {
    if (revision !== gameRevision) return;
    state.running = false;
    els.controls.innerHTML = '<p class="instruction">这一幕暂时没有载入，刚才的操作已保留。</p><button class="primary-action" id="retry-animation" type="button">重新载入这一幕</button>';
    document.querySelector("#retry-animation").onclick = finishChallenge;
    return;
  }
  if (revision !== gameRevision) return;
  state.score += Math.max(40, 100 - state.mistakes * 10);
  startProcessAnimation(step);
  tone(430 + state.phaseIndex * 55, 0.11);
  // Let the success action pop first, then reveal the quote beside it. The
  // sprite keeps looping until the player chooses to continue.
  await delay(360);
  if (revision !== gameRevision) return;
  state.running = false;
  state.revealOpen = true;
  render();
}

function continueAfterReveal() {
  window.clearInterval(processTimer);
  state.revealOpen = false;
  state.panelOpen = false;
  els.processSprite.hidden = true;
  if (state.phaseIndex === schema.steps.length - 1) {
    state.reviewOpen = true;
    state.reviewAvailable = true;
    state.reviewSelection = [];
    render();
    return;
  }
  state.phaseIndex += 1;
  void preloadStep(schema.steps[state.phaseIndex]).catch(() => {});
  state.nearStation = false;
  showToast(`记住一小步啦！接着去${schema.steps[state.phaseIndex].station}`);
  render();
}

function renderReview() {
  document.body.classList.toggle("is-reviewing", state.reviewOpen);
  els.review.hidden = !state.reviewOpen;
  if (!state.reviewOpen) return;
  els.reviewSlots.innerHTML = schema.steps.map((_step, index) => `<span class="${state.reviewSelection[index] !== undefined ? "is-filled" : ""}">${state.reviewSelection[index] !== undefined ? escapeMarkup(schema.steps[state.reviewSelection[index]].short) : numerals[index] || index + 1}</span>`).join("");
  els.reviewCards.innerHTML = state.reviewDeck.map((index) => `<button type="button" data-review="${index}" ${state.reviewSelection.includes(index) ? "disabled" : ""}><small>${escapeMarkup(schema.steps[index].station)}</small><b>${escapeMarkup(schema.steps[index].short)}</b><span>${escapeMarkup(schema.steps[index].introTitle)}</span></button>`).join("");
  els.reviewCards.querySelectorAll("[data-review]").forEach((button) => {
    button.addEventListener("click", () => {
      state.reviewSelection.push(Number(button.dataset.review));
      tone(420 + state.reviewSelection.length * 45);
      if (state.reviewSelection.length === schema.steps.length) {
        const correct = state.reviewSelection.every((value, index) => value === index);
        if (correct) {
          state.reviewOpen = false;
          state.reviewAvailable = false;
          state.complete = true;
          tone(760, 0.2);
          render();
        } else {
          registerMistake("有两张故事卡站错位置了");
          window.setTimeout(() => {
            state.reviewSelection = [];
            renderReview();
          }, 700);
        }
      } else renderReview();
    });
  });
}

function renderResult() {
  document.body.classList.toggle("game-complete", state.complete);
  els.result.hidden = !state.complete;
  if (!state.complete) return;
  els.resultKicker.textContent = "第三境已经走完 · 但这一页还没有结束";
  els.resultTitle.textContent = "把这个世界，带回原文。";
  els.resultSummary.textContent = schema.ending.recap;
  els.resultRoute.innerHTML = schema.steps.map((step, index) => `<li><span>${numerals[index]}</span><b>${escapeMarkup(step.short)}</b></li>`).join("");
  els.resultLesson.textContent = schema.ending.takeaway;
}

function render() {
  if (!schema) return;
  const step = schema.steps[Math.min(state.phaseIndex, schema.steps.length - 1)];
  els.hudPhase.textContent = state.introOpen ? "先听一遍故事顺序" : state.reviewOpen ? "把故事卡重新排好" : state.reviewAvailable ? `回到${step.station} · 整理故事` : state.complete ? "运行结束 · 原文正在等你回来" : `前往${step.station} · ${step.short}`;
  els.dockHint.textContent = state.introOpen
    ? "不用急着答题，我们先看懂发生了什么。"
    : state.reviewOpen
      ? "最后把顺序讲回来，才算真的运行完成。"
      : state.reviewAvailable
        ? state.nearStation ? arrivalHint("继续故事排序") : `可以再走一走；想好了就回到${step.station}。`
      : state.complete
        ? "你亲手走过的步骤，会重新回到那一页文字里。"
        : state.nearStation
          ? arrivalHint(`开始“${step.short}”`)
          : movementHint();
  els.processLabel.textContent = state.running ? step.label : "故事正在继续";
  els.player.hidden = state.introOpen || state.reviewOpen || state.complete;
  renderIntro();
  renderTrack();
  renderChallenge();
  renderReview();
  renderResult();
  positionPlayer();
  updateInteractionPrompt();
}

function positionPlayer(timestamp = performance.now()) {
  els.player.style.left = `${state.playerX}%`;
  els.player.style.top = `${state.playerY}%`;
  const frame = state.moving ? Math.floor(timestamp / 150) : 0;
  const directionFrames = { down: [0, 1, 2, 3], left: [0, 1], right: [2, 3], up: [0, 1, 2, 3] };
  const row = { down: 0, left: 1, right: 1, up: 2 }[state.direction];
  const frames = directionFrames[state.direction];
  const column = frames[frame % frames.length];
  els.player.style.backgroundPosition = `${column / 3 * 100}% ${row / 2 * 100}%`;
  els.player.classList.toggle("is-moving", state.moving);
}

function updateNearStation() {
  if (state.complete || state.reviewOpen || state.introOpen) {
    state.nearStation = false;
    return;
  }
  const point = stationPoints[state.phaseIndex];
  const distance = Math.hypot((state.playerX - point.x) * 1.3, state.playerY - (point.y + 7));
  const near = distance < 9;
  if (near !== state.nearStation) {
    state.nearStation = near;
    renderTrack();
    updateInteractionPrompt();
    const step = schema.steps[state.phaseIndex];
    els.dockHint.textContent = state.reviewAvailable
      ? near ? arrivalHint("继续故事排序") : `可以再走一走；想好了就回到${step.station}。`
      : near ? arrivalHint(`开始“${step.short}”`) : movementHint();
  }
}

function updateInteractionPrompt() {
  const visible = state.nearStation && !state.introOpen && !state.panelOpen && !state.running && !state.reviewOpen && !state.complete;
  els.interactionPrompt.hidden = !visible;
  if (visible) els.interactionPrompt.querySelector("span").textContent = state.reviewAvailable ? "继续故事排序" : `开始“${schema.steps[state.phaseIndex].short}”`;
}

function closeReview() {
  if (!state.reviewOpen || state.complete) return;
  state.reviewOpen = false;
  state.reviewAvailable = true;
  state.reviewSelection = [];
  state.nearStation = false;
  render();
  updateNearStation();
  showToast(`好呀，先在场景里走走。回到${schema.steps[state.phaseIndex].station}再继续排序。`);
}

function movePlayer(dx, dy) {
  const nextX = Math.max(7, Math.min(93, state.playerX + dx));
  const nextY = Math.max(30, Math.min(88, state.playerY + dy));
  state.playerX = nextX;
  state.playerY = nextY;
  if (Math.abs(dx) > Math.abs(dy)) state.direction = dx < 0 ? "left" : "right";
  else if (Math.abs(dy) > 0.001) state.direction = dy < 0 ? "up" : "down";
  updateNearStation();
}

function movementLoop(timestamp) {
  const delta = Math.min(40, timestamp - lastFrame);
  lastFrame = timestamp;
  const active = schema && !state.introOpen && !state.panelOpen && !state.running && !state.reviewOpen && !state.complete;
  let dx = 0;
  let dy = 0;
  if (active) {
    if (heldKeys.has("arrowleft") || heldKeys.has("a")) dx -= 1;
    if (heldKeys.has("arrowright") || heldKeys.has("d")) dx += 1;
    if (heldKeys.has("arrowup") || heldKeys.has("w")) dy -= 1;
    if (heldKeys.has("arrowdown") || heldKeys.has("s")) dy += 1;
    if (!dx && !dy && state.targetX !== null && state.targetY !== null) {
      const targetDx = state.targetX - state.playerX;
      const targetDy = state.targetY - state.playerY;
      const distance = Math.hypot(targetDx, targetDy);
      if (distance < 0.7) {
        state.targetX = null;
        state.targetY = null;
      } else {
        dx = targetDx / distance;
        dy = targetDy / distance;
      }
    } else if (dx || dy) {
      state.targetX = null;
      state.targetY = null;
    }
  }
  const length = Math.hypot(dx, dy) || 1;
  state.moving = active && Boolean(dx || dy);
  if (state.moving) movePlayer(dx / length * delta * 0.026, dy / length * delta * 0.026);
  positionPlayer(timestamp);
  window.requestAnimationFrame(movementLoop);
}

els.storyNext.addEventListener("click", changeIntro);
els.interactionPrompt.addEventListener("click", openChallenge);
els.reviewClear.addEventListener("click", () => { state.reviewSelection = []; renderReview(); });
els.reviewClose.addEventListener("click", closeReview);
els.back.addEventListener("click", () => returnFromGame(false));
els.resultBack.addEventListener("click", () => returnFromGame(state.complete));
els.reset.addEventListener("click", resetGame);
els.sound.addEventListener("click", () => {
  state.sound = !state.sound;
  els.sound.setAttribute("aria-pressed", String(state.sound));
  els.sound.style.opacity = state.sound ? "1" : "0.45";
  if (state.sound) tone(440);
});

els.world.addEventListener("pointerdown", (event) => {
  if (!schema || state.introOpen || state.panelOpen || state.running || state.reviewOpen || state.complete) return;
  if (event.target.closest("button, .game-action-panel, .map-objective, .game-phase-track, .memory-ribbon")) return;
  const bounds = els.world.getBoundingClientRect();
  state.targetX = (event.clientX - bounds.left) / bounds.width * 100;
  state.targetY = (event.clientY - bounds.top) / bounds.height * 100;
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "escape" && state.reviewOpen) {
    event.preventDefault();
    closeReview();
    return;
  }
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", "w", "a", "s", "d"].includes(key)) {
    heldKeys.add(key);
    event.preventDefault();
  }
  if ((key === "e" || key === "enter") && !event.repeat) {
    // Clicking a station leaves keyboard focus on that station button. E is a
    // game control, so it must still work there; only preserve native Enter
    // behavior for actual controls and typing fields.
    if (event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (key === "enter" && event.target.closest("button, a")) return;
    event.preventDefault();
    if (state.introOpen) changeIntro(1);
    else if (state.revealOpen) continueAfterReveal();
    else openChallenge();
  }
  if (key === "escape" && state.panelOpen && !state.running && !state.revealOpen) {
    state.panelOpen = false;
    render();
  }
});
document.addEventListener("keyup", (event) => heldKeys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => heldKeys.clear());

loadGame().catch((error) => {
  showToast(error.message);
  renderUnavailableGame(error.message);
});
window.requestAnimationFrame(movementLoop);

window.__BOOK2WORLD_PLAY__ = { getState: () => ({ ...state }), resetGame };

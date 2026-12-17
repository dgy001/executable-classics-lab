const steps = [
  { key: "make", challenge: "material", station: "pond", title: "刻字成印", short: "制字", task: "来帮忙：小字用什么做最好呢？", label: "你选的材料正在变成一个个小字…", introTitle: "先来做一个个小泥字", introCopy: "把软软的胶泥刻成小字，一个字一小块。这样等一会儿想怎么排，就能怎么排啦。", quote: "其法用胶泥刻字，薄如钱唇，每字为一印。", explain: "原来毕昇把每个字都做成单独的一小块，所以这些字可以拿起来，重新排队。" },
  { key: "fire", challenge: "timing", station: "steam", title: "火烧令坚", short: "烧字", task: "看准火候，帮小泥字变硬吧！", label: "小泥字正在火里慢慢变结实…", introTitle: "再让小泥字去火里变结实", introCopy: "小泥字现在还是软软的。放进火里烤一烤，它变硬以后，就不怕后面压来压去啦。", quote: "火烧令坚。", explain: "刚刻好的泥字很软，火一烧，它就变得硬硬的，可以放心拿去排版了。" },
  { key: "compose", challenge: "recipe", animationKey: "fix", station: "mortar", title: "敷药备板", short: "备板", task: "找出三样“黏黏药”，铺到铁板上", label: "黏黏药已经铺好，正等着小字来排队…", introTitle: "给铁板铺一层“黏黏药”", introCopy: "把松脂、蜡和纸灰放到铁板上。它们一热就会变黏，能把小字稳稳地托住。", quote: "先设一铁板，其上以松脂、蜡和纸灰之类冒之。", explain: "原来要先准备好铁板，再铺上松脂、蜡和纸灰。小字们等一会儿就站在这里。" },
  { key: "fix", challenge: "sequence", animationKey: "compose", station: "mould", title: "排字固版", short: "排版", task: "帮小字按顺序排好队吧！", label: "小字们正在排队，再压一压就站齐啦…", introTitle: "帮小字排好队，再把它们压平", introCopy: "从字匣里找到要用的字，一个挨一个排进铁框。热一热、压一压，大家就站得一样高啦。", quote: "乃密布字印，满铁范为一板。持就火炀之；药稍熔，则以一平板按其面，则字平如砥。", explain: "小字要先一个个排进铁框，再热一热、压一压。这样每个字都一样高，印出来才清楚。" },
  { key: "ink", challenge: "ink", station: "press", title: "均匀刷墨", short: "刷墨", task: "拿起小刷子，给每个字都刷上墨", label: "黑黑的墨正在铺满每一个小字…", introTitle: "给小字轻轻刷上墨", introCopy: "拿小刷子来回刷一刷，让每个字都穿上薄薄的黑墨衣。漏掉一个，纸上就会少一个字哦。", quote: "若印数十百千本，则极为神速。", explain: "古书没有仔细写刷墨，但印书一定需要它。墨刷得匀匀的，纸上的字才会清楚。" },
  { key: "print", challenge: "timing", station: "dry", title: "覆纸成印", short: "印刷", task: "看准力度，帮它印出清楚的一页！", label: "白纸盖上去，轻轻压一压，马上就印好啦…", introTitle: "盖上纸，压一压，印出来啦！", introCopy: "把白纸轻轻盖上去，压一压再揭开。一块版在印，另一块还能排字，所以特别快。", quote: "一板印刷，一板已自布字，此印者才毕，则第二板已具。", explain: "一块版正在印，另一块版同时排字。第一块印完，第二块马上接上，难怪会这么快！" },
];

const stepNumerals = ["壹", "贰", "叁", "肆", "伍", "陆"];

const materials = {
  clay: {
    name: "胶泥",
    mark: "泥",
    note: "原典方案",
    outcome: "success",
    title: "印成了！字迹清楚，拆版还能再用",
    description: "泥活字经火烧后足够坚硬，排版、固版和印刷都顺利完成。",
    quote: "其法用胶泥刻字，薄如钱唇，每字为一印，火烧令坚。",
    rule: "材料可塑 → 可刻字\n火烧定形 → 字面坚硬\n松脂固版 → 排列稳定",
  },
  iron: {
    name: "铁块",
    mark: "铁",
    note: "认真试验",
    outcome: "partial",
    title: "勉强印成，但这套字重得离谱",
    description: "铁适合做承托活字的版，却不适合临时制作大量小字；制字和检字都变得很慢。",
    quote: "先设一铁板，其上以松脂、蜡和纸灰之类冒之。",
    rule: "铁板 = 承托结构\n铁块 ≠ 原典活字材料\n结果 → 可印但效率极低",
  },
  poop: {
    name: "粑粑",
    mark: "粑",
    note: "大胆创新",
    outcome: "failed",
    title: "工坊所有人都下班了",
    description: "字还没刻完，气味已经传遍整条街。本轮实验因无人愿意继续排版而结束。",
    quote: "原典没有提供任何支持这种材料的证据。",
    rule: "卫生条件 = 不合格\n结构强度 = 不合格\n工匠士气 = 0",
  },
  rice: {
    name: "糯米",
    mark: "糯",
    note: "厨房方案",
    outcome: "failed",
    title: "活字粘成了一整块年糕",
    description: "糯米受热后彼此黏结，没等排完版就失去了“每字为一印”的意义。",
    quote: "原典要求每个字都能独立制作、排放和拆卸。",
    rule: "受热 → 黏度上升\n字粒独立性 → 丧失\n活字系统 → 退化为一团",
  },
};

const samples = {
  print: "板印书籍，唐人尚未盛为之。自冯瀛王始印五经，已后典籍皆为板本。庆历中，有布衣毕昇，又为活板。其法用胶泥刻字，薄如钱唇，每字为一印，火烧令坚。",
};

const appBase = import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
const appUrl = (path = "") => `${appBase}${path.replace(/^\/+/, "")}`;

function suiteHomeUrl() {
  if (["127.0.0.1", "localhost"].includes(window.location.hostname) && window.location.port === "4173") {
    return "http://127.0.0.1:8799/";
  }
  const suiteBase = appBase.replace(/compiler\/$/, "");
  return new URL(suiteBase, window.location.origin).href;
}
const defaultAssetRoot = appUrl("generated/mengxi-v1");
const frameUrls = (phase, count) => Array.from({ length: count }, (_, index) => `${defaultAssetRoot}/animations/${phase}/${index}.png`);
const defaultAssets = {
  runId: "mengxi-v1",
  world: `${defaultAssetRoot}/world-base.png`,
  worker: `${defaultAssetRoot}/worker-idle.png`,
  materials: {
    clay: `${defaultAssetRoot}/materials/clay.png`,
    iron: `${defaultAssetRoot}/materials/iron.png`,
    poop: `${defaultAssetRoot}/materials/poop.png`,
    rice: `${defaultAssetRoot}/materials/rice.png`,
  },
  animations: {
    make: frameUrls("make", 4),
    fire: frameUrls("fire", 6),
    compose: frameUrls("compose", 4),
    fix: frameUrls("fix", 4),
    ink: frameUrls("ink", 4),
    print: frameUrls("print", 4),
  },
};

const stationApproaches = {
  pond: { x: 28, y: 39 },
  steam: { x: 50, y: 38 },
  mortar: { x: 73, y: 42 },
  mould: { x: 65, y: 54 },
  press: { x: 58, y: 69 },
  dry: { x: 37, y: 68 },
};

const obstacles = [
  { x1: 8, x2: 39, y1: 20, y2: 35 },
  { x1: 41, x2: 59, y1: 20, y2: 33 },
  { x1: 63, x2: 93, y1: 20, y2: 38 },
  { x1: 70, x2: 94, y1: 45, y2: 62 },
  { x1: 64, x2: 94, y1: 64, y2: 84 },
  { x1: 5, x2: 33, y1: 50, y2: 81 },
];

const heldKeys = new Set();

const state = {
  material: null,
  phaseIndex: 0,
  running: false,
  complete: false,
  sound: true,
  assets: defaultAssets,
  panelOpen: false,
  nearStation: false,
  playerX: 50,
  playerY: 82,
  playerDirection: "right",
  targetX: null,
  targetY: null,
  moving: false,
  mistakes: 0,
  score: 0,
  sequence: [],
  recipe: [],
  inkCoverage: 0,
  challengeStarted: 0,
  revealOpen: false,
  revealStepIndex: 0,
  introOpen: false,
  introIndex: 0,
};

const els = {
  gate: document.querySelector("#compiler-gate"),
  input: document.querySelector("#classic-input"),
  compileButton: document.querySelector("#compile-button"),
  savedGameButton: document.querySelector("#saved-game-button"),
  savedGameStatus: document.querySelector("#saved-game-status"),
  compileProgress: document.querySelector("#compile-progress"),
  compileProgressFill: document.querySelector("#compile-progress-fill"),
  world: document.querySelector("#world"),
  worldArt: document.querySelector("#world-art"),
  processSprite: document.querySelector("#process-sprite"),
  workerSprite: document.querySelector("#worker-sprite"),
  story: document.querySelector("#story-onboarding"),
  storyIndex: document.querySelector("#story-index"),
  storyStepMark: document.querySelector("#story-step-mark"),
  storyShort: document.querySelector("#story-short"),
  storyTitle: document.querySelector("#story-title"),
  storyCopy: document.querySelector("#story-copy"),
  storyQuote: document.querySelector("#story-quote"),
  storyRoute: document.querySelector("#story-route"),
  storyBack: document.querySelector("#story-back"),
  storyNext: document.querySelector("#story-next"),
  actionPanel: document.querySelector("#game-action-panel"),
  interactionPrompt: document.querySelector("#interaction-prompt"),
  phaseTrack: document.querySelector("#phase-track"),
  controls: document.querySelector("#controls"),
  experimentTitle: document.querySelector("#experiment-title"),
  experimentCode: document.querySelector("#experiment-code"),
  hudPhase: document.querySelector("#hud-phase"),
  dockHint: document.querySelector("#dock-hint"),
  inventory: document.querySelector("#inventory"),
  processLabel: document.querySelector("#process-label"),
  resultCard: document.querySelector("#result-card"),
  evidence: document.querySelector("#evidence-modal"),
  evidenceClose: document.querySelector("#evidence-close"),
  sourceQuote: document.querySelector("#source-quote"),
  ruleCode: document.querySelector("#rule-code"),
  soundToggle: document.querySelector("#sound-toggle"),
  resetButton: document.querySelector("#reset-button"),
  backInput: document.querySelector("#back-input"),
  returnParent: document.querySelector("#return-parent"),
  toast: document.querySelector("#toast"),
};

let toastTimer;
let audioContext;
let processAnimationTimer;
let lastMovementFrame = performance.now();

const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

function showToast(message) {
  window.clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => els.toast.classList.remove("is-visible"), 1700);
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

function burst(station, amount = 10) {
  const target = document.querySelector(`[data-station="${station}"]`);
  if (!target) return;
  for (let index = 0; index < amount; index += 1) {
    const particle = document.createElement("i");
    particle.className = "station-particle";
    particle.style.setProperty("--dx", `${Math.round((Math.random() - 0.5) * 105)}px`);
    particle.style.setProperty("--dy", `${Math.round((Math.random() - 0.7) * 85)}px`);
    particle.style.animationDelay = `${index * 25}ms`;
    target.appendChild(particle);
    window.setTimeout(() => particle.remove(), 900);
  }
}

function resetGame() {
  stopProcessAnimation();
  state.material = null;
  state.phaseIndex = 0;
  state.running = false;
  state.complete = false;
  state.panelOpen = false;
  state.nearStation = false;
  state.playerX = 50;
  state.playerY = 82;
  state.playerDirection = "right";
  state.targetX = null;
  state.targetY = null;
  state.moving = false;
  state.mistakes = 0;
  state.score = 0;
  state.sequence = [];
  state.recipe = [];
  state.inkCoverage = 0;
  state.revealOpen = false;
  state.revealStepIndex = 0;
  state.introOpen = document.body.classList.contains("game-ready");
  state.introIndex = 0;
  heldKeys.clear();
  closeEvidence();
  positionPlayer();
  render();
  showToast("好呀，我们从工坊门口再来一遍！");
}

function renderTrack() {
  els.phaseTrack.querySelectorAll("li").forEach((item, index) => {
    item.classList.toggle("is-current", !state.complete && index === state.phaseIndex);
    item.classList.toggle("is-complete", state.complete || index < state.phaseIndex);
  });

  document.querySelectorAll(".station").forEach((station) => {
    const index = steps.findIndex((step) => step.station === station.dataset.station);
    station.classList.toggle("is-active", !state.complete && index === state.phaseIndex);
    station.classList.toggle("is-near", state.nearStation && index === state.phaseIndex);
    station.classList.toggle("is-complete", state.complete || index < state.phaseIndex);
  });
}

function choiceMarkup() {
  return `
    <p class="instruction">摸一摸、想一想：哪一种材料既能刻出字，又能烧得硬硬的？选错也没关系，我们再试一次。</p>
    <div class="material-choices">
      ${Object.entries(materials)
        .map(
          ([key, material]) => `
            <button class="material-choice ${state.material === key ? "is-selected" : ""}" data-choice="${key}" type="button">
              <img src="${state.assets.materials[key]}" alt="" /><span>${material.name}<small>${material.note}</small></span>
            </button>
          `,
        )
        .join("")}
    </div>
    <button class="primary-action" id="start-game" type="button" ${state.material ? "" : "disabled"}>带上材料，开始制字</button>
  `;
}

function timingMarkup(step) {
  const label = step.key === "fire" ? "火候刚好" : "压力刚好";
  return `
    <p class="instruction">看见小游标跑进亮亮的金色位置，就马上按下按钮。没按准也没关系，再来一次！</p>
    <div class="timing-track timing-${step.key}"><span title="${label}"></span><i></i></div>
    <button class="primary-action" id="timing-stop" type="button">${step.key === "fire" ? "停火" : "落印"}</button>
  `;
}

function sequenceMarkup() {
  const selected = state.sequence.map((item) => `<b>${item}</b>`).join(`<span>→</span>`) || `<small>依次点击下面三步</small>`;
  return `
    <p class="instruction">小字们要排队啦！想一想：应该先找字、再排字，还是先校正呢？</p>
    <div class="sequence-slots">${selected}</div>
    <div class="challenge-options">
      ${["校正", "检字", "排字"].map((item) => `<button type="button" data-sequence="${item}" ${state.sequence.includes(item) ? "disabled" : ""}>${item}</button>`).join("")}
    </div>
  `;
}

function recipeMarkup() {
  const ingredients = ["松脂", "蜡", "纸灰", "清水"];
  return `
    <p class="instruction">还记得刚才的“黏黏药”吗？把三样正确的材料都找出来吧！</p>
    <div class="challenge-options recipe-options">
      ${ingredients.map((item) => `<button type="button" data-ingredient="${item}" class="${state.recipe.includes(item) ? "is-selected" : ""}">${item}</button>`).join("")}
    </div>
    <button class="primary-action" id="confirm-recipe" type="button">把药料铺到铁板上</button>
  `;
}

function inkMarkup() {
  return `
    <p class="instruction">按住小墨刷，左刷刷、右刷刷，让每个小字都沾到墨。</p>
    <div class="ink-board" id="ink-board"><i style="width:${state.inkCoverage}%"></i><span>⇆</span></div>
    <small class="challenge-progress">着墨 ${Math.round(state.inkCoverage)}%</small>
    <button class="secondary-action" id="ink-keyboard" type="button">用力刷一下</button>
  `;
}

function renderControls() {
  els.actionPanel.classList.toggle("is-open", state.panelOpen || state.running);
  if (state.complete || (!state.panelOpen && !state.running)) return;

  if (state.revealOpen) {
    const revealed = steps[state.revealStepIndex];
    els.experimentTitle.textContent = `${revealed.short}完成`;
    els.experimentCode.textContent = "原典揭晓";
    els.controls.innerHTML = `
      <div class="classic-reveal">
        <small>真棒！古书里原来是这样说的</small>
        <blockquote>${revealed.quote}</blockquote>
        <p>${revealed.explain}</p>
      </div>
      <button class="primary-action" id="continue-quest" type="button">${state.revealStepIndex === steps.length - 1 ? "看看我印得怎么样" : `好呀，去${steps[state.revealStepIndex + 1].short}工位`}</button>
    `;
    document.querySelector("#continue-quest")?.addEventListener("click", advanceAfterReveal);
    return;
  }

  if (state.running) {
    const step = steps[state.phaseIndex];
    els.experimentTitle.textContent = step.title;
    els.experimentCode.textContent = `${state.phaseIndex + 1} / ${steps.length}`;
    els.controls.innerHTML = `
      <p class="instruction process-copy">${step.label}</p>
      <div class="auto-progress"><i style="width:${((state.phaseIndex + 1) / steps.length) * 100}%"></i></div>
      <small class="auto-label">你完成了挑战，工坊正在执行这一步</small>
    `;
    return;
  }

  const step = steps[state.phaseIndex];
  els.experimentTitle.textContent = step.task;
  els.experimentCode.textContent = `${state.phaseIndex + 1} / ${steps.length}`;

  if (step.challenge === "material") els.controls.innerHTML = choiceMarkup();
  if (step.challenge === "timing") els.controls.innerHTML = timingMarkup(step);
  if (step.challenge === "sequence") els.controls.innerHTML = sequenceMarkup();
  if (step.challenge === "recipe") els.controls.innerHTML = recipeMarkup();
  if (step.challenge === "ink") els.controls.innerHTML = inkMarkup();

  wireChallengeControls(step);
}

function renderInventory() {
  if (!state.material) {
    els.inventory.innerHTML = `<span class="inventory-empty">空 · 先去制字台取材</span>`;
    return;
  }
  const material = materials[state.material];
  els.inventory.innerHTML = `<div class="chosen-material"><img src="${state.assets.materials[state.material]}" alt="" /><span>${material.name}<small>${material.note}</small></span></div>`;
}

function renderResult() {
  if (!state.complete || !state.material) {
    els.resultCard.className = "result-card";
    els.resultCard.removeAttribute("data-mark");
    els.resultCard.innerHTML = "";
    return;
  }

  const material = materials[state.material];
  const stars = state.mistakes === 0 ? "★★★" : state.mistakes <= 2 ? "★★☆" : "★☆☆";
  els.resultCard.dataset.mark = material.outcome === "success" ? "成" : material.outcome === "partial" ? "△" : "败";
  els.resultCard.className = `result-card is-visible result-${material.outcome}`;
  els.resultCard.innerHTML = `
    <h3>${material.title}</h3>
    <p>${material.description}</p>
    <p class="result-score"><b>${stars}</b> 工坊评分 ${state.score} · 失误 ${state.mistakes}</p>
    <button type="button" id="why-button">看看为什么 →</button>
  `;
  document.querySelector("#why-button")?.addEventListener("click", openEvidence);
}

function renderIntro() {
  els.story.hidden = !state.introOpen;
  if (!state.introOpen) return;
  const step = steps[state.introIndex];
  const numeral = stepNumerals[state.introIndex];
  els.storyIndex.textContent = numeral;
  els.storyStepMark.textContent = numeral;
  els.storyShort.textContent = `第 ${state.introIndex + 1} 步 · ${step.short}`;
  els.storyTitle.textContent = step.introTitle;
  els.storyCopy.textContent = step.introCopy;
  els.storyQuote.textContent = step.quote;
  els.story.dataset.step = step.key;
  els.storyRoute.querySelectorAll("li").forEach((item, index) => {
    item.classList.toggle("is-current", index === state.introIndex);
    item.classList.toggle("is-seen", index < state.introIndex);
  });
  els.storyBack.disabled = state.introIndex === 0;
  els.storyNext.innerHTML = state.introIndex === steps.length - 1 ? "我会啦，去工坊！ <b>▶</b>" : "好呀，下一步 <b>→</b>";
}

function changeIntroStep(direction) {
  if (!state.introOpen) return;
  const next = state.introIndex + direction;
  if (next >= steps.length) {
    state.introOpen = false;
    tone(690, 0.14);
    showToast("准备好啦！先去左上角的制字台吧");
    render();
    return;
  }
  state.introIndex = Math.max(0, next);
  tone(390 + state.introIndex * 35, 0.06);
  renderIntro();
}

function render() {
  const currentStep = steps[Math.min(state.phaseIndex, steps.length - 1)];
  els.world.classList.toggle("is-running", state.running);
  els.soundToggle.setAttribute("aria-pressed", String(state.sound));
  els.soundToggle.style.opacity = state.sound ? "1" : "0.45";
  els.hudPhase.textContent = state.introOpen ? "先看一遍原文工序" : state.complete ? "本轮印刷完成" : state.running ? currentStep.title : `前往${currentStep.short}工位`;
  els.dockHint.textContent = state.complete
    ? "本轮挑战结束，可以查看结果或重新探索。"
    : state.introOpen
      ? "先看毕昇演示六步，最后再进入工坊。"
      : state.running
      ? currentStep.label
      : state.nearStation
        ? `到啦！按 E，一起完成${currentStep.short}。`
        : "用方向键带小匠人走一走，也可以点一下地面。";
  els.processLabel.textContent = state.running ? currentStep.title : "工序运行中";
  els.workerSprite.hidden = state.introOpen;
  if (!state.running && !state.complete) els.processSprite.hidden = true;
  if (state.material) {
    els.sourceQuote.textContent = materials[state.material].quote;
    els.ruleCode.textContent = materials[state.material].rule;
  }
  renderTrack();
  renderIntro();
  renderControls();
  renderInventory();
  renderResult();
  positionPlayer();
  updateInteractionPrompt();
}

function stopProcessAnimation() {
  window.clearInterval(processAnimationTimer);
  processAnimationTimer = undefined;
}

function showProcessFrame(step, frameIndex) {
  const frames = state.assets.animations[step.animationKey || step.key] || [];
  if (!frames.length) return;
  els.processSprite.src = frames[frameIndex % frames.length];
  els.processSprite.dataset.phase = step.key;
  els.processSprite.hidden = false;
}

function startProcessAnimation(step) {
  stopProcessAnimation();
  const frames = state.assets.animations[step.animationKey || step.key] || [];
  let frameIndex = 0;
  showProcessFrame(step, frameIndex);
  processAnimationTimer = window.setInterval(() => {
    frameIndex = (frameIndex + 1) % Math.max(1, frames.length);
    showProcessFrame(step, frameIndex);
  }, 270);
  return Math.max(1050, frames.length * 270);
}

function registerMistake(message) {
  state.mistakes += 1;
  tone(145, 0.16);
  els.world.classList.add("challenge-error");
  window.setTimeout(() => els.world.classList.remove("challenge-error"), 360);
  showToast(`没关系，${message}，我们再试一次！`);
}

async function completeCurrentChallenge() {
  if (state.running || state.complete) return;
  const stepIndex = state.phaseIndex;
  const step = steps[stepIndex];
  const mistakesThisStep = state.mistakes - (state.challengeMistakesStart || 0);
  state.score += Math.max(40, 100 - mistakesThisStep * 20);
  state.running = true;
  state.panelOpen = true;
  state.targetX = null;
  state.targetY = null;
  render();
  const animationDuration = startProcessAnimation(step);
  burst(step.station, 14);
  tone(360 + stepIndex * 55, 0.1);
  await delay(animationDuration);
  stopProcessAnimation();
  state.running = false;
  state.panelOpen = true;
  state.revealOpen = true;
  state.revealStepIndex = stepIndex;
  render();
}

function advanceAfterReveal() {
  const completedStep = steps[state.revealStepIndex];
  state.revealOpen = false;
  state.panelOpen = false;
  state.phaseIndex = state.revealStepIndex + 1;
  els.processSprite.hidden = true;

  if (state.phaseIndex >= steps.length) {
    state.complete = true;
    burst("dry", 24);
    tone(materials[state.material].outcome === "failed" ? 145 : 720, 0.2);
  } else {
    showToast(`${completedStep.short}完成，去${steps[state.phaseIndex].short}工位`);
  }
  updateNearStation();
  render();
}

function resolveTimingChallenge(step) {
  const elapsed = (performance.now() - state.challengeStarted) % 1600;
  const position = (elapsed / 1600) * 100;
  const [start, end] = step.key === "fire" ? [40, 64] : [52, 74];
  if (position >= start && position <= end) {
    completeCurrentChallenge();
  } else {
    registerMistake(step.key === "fire" ? "火候不对" : "落印力度不对");
    state.challengeStarted = performance.now();
  }
}

function wireChallengeControls(step) {
  document.querySelectorAll("[data-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      state.material = button.dataset.choice;
      tone(420);
      render();
    });
  });
  document.querySelector("#start-game")?.addEventListener("click", completeCurrentChallenge);
  document.querySelector("#timing-stop")?.addEventListener("click", () => resolveTimingChallenge(step));

  document.querySelectorAll("[data-sequence]").forEach((button) => {
    button.addEventListener("click", () => {
      const expected = ["检字", "排字", "校正"];
      const choice = button.dataset.sequence;
      if (choice !== expected[state.sequence.length]) {
        registerMistake("顺序颠倒了");
        state.sequence = [];
        render();
        return;
      }
      state.sequence.push(choice);
      tone(440 + state.sequence.length * 60);
      if (state.sequence.length === expected.length) completeCurrentChallenge();
      else render();
    });
  });

  document.querySelectorAll("[data-ingredient]").forEach((button) => {
    button.addEventListener("click", () => {
      const ingredient = button.dataset.ingredient;
      state.recipe = state.recipe.includes(ingredient)
        ? state.recipe.filter((item) => item !== ingredient)
        : [...state.recipe, ingredient];
      tone(410);
      render();
    });
  });
  document.querySelector("#confirm-recipe")?.addEventListener("click", () => {
    const selected = [...state.recipe].sort().join("|");
    const correct = ["松脂", "蜡", "纸灰"].sort().join("|");
    if (selected === correct) completeCurrentChallenge();
    else {
      registerMistake("这几样还不是黏黏药");
      state.recipe = [];
      render();
    }
  });

  const board = document.querySelector("#ink-board");
  if (board) {
    let brushing = false;
    let lastX = 0;
    const addInk = (amount) => {
      state.inkCoverage = Math.min(100, state.inkCoverage + amount);
      board.querySelector("i").style.width = `${state.inkCoverage}%`;
      const label = document.querySelector(".challenge-progress");
      if (label) label.textContent = `着墨 ${Math.round(state.inkCoverage)}%`;
      if (state.inkCoverage >= 100) completeCurrentChallenge();
    };
    board.addEventListener("pointerdown", (event) => {
      brushing = true;
      lastX = event.clientX;
      board.setPointerCapture(event.pointerId);
    });
    board.addEventListener("pointermove", (event) => {
      if (!brushing) return;
      addInk(Math.abs(event.clientX - lastX) * 0.42);
      lastX = event.clientX;
    });
    board.addEventListener("pointerup", () => { brushing = false; });
    document.querySelector("#ink-keyboard")?.addEventListener("click", () => addInk(25));
  }
}

function openStationChallenge() {
  if (state.introOpen || state.running || state.complete || !state.nearStation) return;
  state.panelOpen = true;
  state.revealOpen = false;
  state.targetX = null;
  state.targetY = null;
  state.sequence = [];
  state.recipe = [];
  state.inkCoverage = 0;
  state.challengeStarted = performance.now();
  state.challengeMistakesStart = state.mistakes;
  tone(520, 0.09);
  render();
}

function isBlocked(x, y) {
  if (x < 7 || x > 93 || y < 34 || y > 86) return true;
  return obstacles.some((box) => x > box.x1 && x < box.x2 && y > box.y1 && y < box.y2);
}

function positionPlayer() {
  els.workerSprite.style.left = `${state.playerX}%`;
  els.workerSprite.style.top = `${state.playerY}%`;
  els.workerSprite.style.setProperty("--player-flip", state.playerDirection === "left" ? -1 : 1);
  els.workerSprite.classList.toggle("is-moving", state.moving);
}

function updateNearStation() {
  if (state.complete) {
    state.nearStation = false;
    return;
  }
  const step = steps[state.phaseIndex];
  const target = stationApproaches[step.station];
  const distance = Math.hypot((state.playerX - target.x) * 1.35, state.playerY - target.y);
  const near = distance <= 9.5;
  if (near !== state.nearStation) {
    state.nearStation = near;
    renderTrack();
    updateInteractionPrompt();
    const currentStep = steps[state.phaseIndex];
    els.dockHint.textContent = near ? `到啦！按 E，一起完成${currentStep.short}。` : "用方向键带小匠人走一走，也可以点一下地面。";
  }
}

function updateInteractionPrompt() {
  const visible = document.body.classList.contains("game-ready") && !state.introOpen && state.nearStation && !state.running && !state.complete && !state.panelOpen;
  els.interactionPrompt.hidden = !visible;
  if (visible) els.interactionPrompt.querySelector("span").textContent = `使用${steps[state.phaseIndex].short}工位`;
}

function movePlayer(dx, dy) {
  const nextX = state.playerX + dx;
  const nextY = state.playerY + dy;
  if (!isBlocked(nextX, state.playerY)) state.playerX = nextX;
  if (!isBlocked(state.playerX, nextY)) state.playerY = nextY;
  if (Math.abs(dx) > 0.001) state.playerDirection = dx < 0 ? "left" : "right";
  positionPlayer();
  updateNearStation();
}

function movementLoop(timestamp) {
  const delta = Math.min(40, timestamp - lastMovementFrame);
  lastMovementFrame = timestamp;
  const gameActive = document.body.classList.contains("game-ready") && !state.introOpen && !state.running && !state.panelOpen && !state.complete && els.evidence.hidden;
  let dx = 0;
  let dy = 0;

  if (gameActive) {
    if (heldKeys.has("arrowleft") || heldKeys.has("a")) dx -= 1;
    if (heldKeys.has("arrowright") || heldKeys.has("d")) dx += 1;
    if (heldKeys.has("arrowup") || heldKeys.has("w")) dy -= 1;
    if (heldKeys.has("arrowdown") || heldKeys.has("s")) dy += 1;

    if (!dx && !dy && state.targetX !== null && state.targetY !== null) {
      const targetDx = state.targetX - state.playerX;
      const targetDy = state.targetY - state.playerY;
      const distance = Math.hypot(targetDx, targetDy);
      if (distance < 0.8) {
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
  const moving = gameActive && Boolean(dx || dy);
  if (moving) movePlayer((dx / length) * delta * 0.026, (dy / length) * delta * 0.026);
  if (moving !== state.moving) {
    state.moving = moving;
    positionPlayer();
  }
  window.requestAnimationFrame(movementLoop);
}

function openEvidence() {
  els.evidence.hidden = false;
  els.evidence.classList.add("is-visible");
  els.evidence.setAttribute("aria-hidden", "false");
}

function closeEvidence() {
  els.evidence.classList.remove("is-visible");
  els.evidence.setAttribute("aria-hidden", "true");
  els.evidence.hidden = true;
}

function setCompileProgress(message, completed = 0, status = "generating") {
  const progressText = els.compileProgress.querySelector("span:not(.compile-meter)");
  progressText.textContent = message;
  const percentage = status === "complete" ? 100 : status === "assembling" ? 96 : Math.min(92, Math.round((completed / 9) * 92));
  els.compileProgressFill.style.width = `${percentage}%`;
}

function applyAssetPack(assets) {
  state.assets = assets;
  els.worldArt.src = assets.world;
  els.workerSprite.src = assets.worker;
  const urls = [assets.world, assets.worker, ...Object.values(assets.materials), ...Object.values(assets.animations).flat()];
  urls.forEach((url) => {
    const image = new Image();
    image.src = url;
  });
}

function enterGeneratedGame(assets) {
  applyAssetPack(assets);
  els.gate.classList.add("is-hidden");
  document.body.classList.add("game-ready");
  resetGame();
}

async function getSavedGame() {
  const response = await fetch(appUrl("api/latest"), { cache: "no-store" });
  if (!response.ok) throw new Error("还没有生成完成的关卡存档");
  return response.json();
}

async function playSavedGame() {
  els.savedGameButton.disabled = true;
  els.savedGameStatus.textContent = "正在读取素材存档…";
  try {
    const saved = await getSavedGame();
    enterGeneratedGame(saved.assets);
    els.savedGameButton.disabled = false;
  } catch (error) {
    els.savedGameStatus.textContent = error.message;
    showToast(error.message);
    els.savedGameButton.disabled = false;
  }
}

async function discoverSavedGame() {
  if (window.location.protocol === "file:") {
    els.savedGameStatus.textContent = "请从本地生成服务打开";
    return;
  }
  try {
    const saved = await getSavedGame();
    const time = new Date(saved.createdAt);
    const timeLabel = Number.isNaN(time.valueOf()) ? "完整素材已就绪" : `${time.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })} 生成 · 完整素材已就绪`;
    els.savedGameStatus.textContent = timeLabel;
    els.savedGameButton.disabled = false;
  } catch (error) {
    els.savedGameStatus.textContent = error.message;
  }
}

async function waitForGeneration(jobId) {
  while (true) {
    const response = await fetch(appUrl(`api/jobs/${encodeURIComponent(jobId)}`), { cache: "no-store" });
    if (!response.ok) throw new Error("读取素材进度失败");
    const job = await response.json();
    setCompileProgress(job.message, job.completed, job.status);
    if (job.status === "complete") return job.assets;
    if (job.status === "failed") throw new Error(job.message || "素材生成失败");
    await delay(850);
  }
}

async function compileClassic() {
  if (!els.input.value.trim()) {
    showToast("先贴一段典籍原文");
    els.input.focus();
    return;
  }
  els.gate.classList.add("is-compiling");
  els.compileButton.disabled = true;
  setCompileProgress("正在创建 9 组独立素材任务…", 0);

  try {
    if (window.location.protocol === "file:") throw new Error("请通过生成服务打开本页，file:// 无法调用图片 API");
    const response = await fetch(appUrl("api/generate"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: els.input.value.trim() }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "无法创建生成任务");
    const assets = await waitForGeneration(payload.jobId);
    setCompileProgress("新素材已全部装配，正在进入工坊…", 9, "complete");
    await delay(550);
    enterGeneratedGame(assets);
  } catch (error) {
    setCompileProgress(error.message || "素材生成失败", 0);
    showToast(error.message || "素材生成失败");
  } finally {
    els.compileButton.disabled = false;
    if (!document.body.classList.contains("game-ready")) {
      window.setTimeout(() => els.gate.classList.remove("is-compiling"), 2400);
    } else {
      els.gate.classList.remove("is-compiling");
    }
  }
}

function showCompiler() {
  els.gate.classList.remove("is-hidden");
  document.body.classList.remove("game-ready");
  resetGame();
  discoverSavedGame();
}

document.querySelectorAll("[data-sample]").forEach((button) => {
  button.addEventListener("click", () => {
    els.input.value = samples[button.dataset.sample];
    tone(390);
  });
});

document.querySelectorAll(".station").forEach((station) => {
  station.addEventListener("click", (event) => {
    event.stopPropagation();
    if (state.introOpen || state.running || state.panelOpen || state.complete) return;
    const target = stationApproaches[station.dataset.station];
    state.targetX = target.x;
    state.targetY = target.y;
    const stationIndex = steps.findIndex((step) => step.station === station.dataset.station);
    if (stationIndex !== state.phaseIndex) showToast(`还没到这里哦，我们先去${steps[state.phaseIndex].short}工位`);
  });
});

els.world.addEventListener("pointerdown", (event) => {
  if (!document.body.classList.contains("game-ready") || state.introOpen || state.running || state.panelOpen || state.complete) return;
  if (event.target.closest("button, .story-onboarding, .game-action-panel, .map-objective, .game-phase-track, .material-dock, .result-card")) return;
  const bounds = els.world.getBoundingClientRect();
  const x = ((event.clientX - bounds.left) / bounds.width) * 100;
  const y = ((event.clientY - bounds.top) / bounds.height) * 100;
  if (isBlocked(x, y)) {
    showToast("这里被桌子挡住啦，换一条路走吧");
    return;
  }
  state.targetX = x;
  state.targetY = y;
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const typing = event.target.matches("input, textarea, select") || event.target.isContentEditable;
  if (typing) return;
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", "w", "a", "s", "d"].includes(key)) {
    heldKeys.add(key);
    if (document.body.classList.contains("game-ready")) event.preventDefault();
  }
  if ((key === "e" || key === "enter") && document.body.classList.contains("game-ready") && !event.repeat) {
    if (key === "enter" && event.target.closest("button")) return;
    event.preventDefault();
    if (state.introOpen) {
      changeIntroStep(1);
    } else if (state.revealOpen) {
      advanceAfterReveal();
    } else if (state.panelOpen && !state.running) {
      state.panelOpen = false;
      render();
    } else {
      openStationChallenge();
    }
  }
  if (key === "escape" && state.panelOpen && !state.running && !state.revealOpen) {
    state.panelOpen = false;
    render();
  }
});

document.addEventListener("keyup", (event) => heldKeys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => heldKeys.clear());

els.compileButton.addEventListener("click", compileClassic);
els.savedGameButton.addEventListener("click", playSavedGame);
els.storyBack.addEventListener("click", () => changeIntroStep(-1));
els.storyNext.addEventListener("click", () => changeIntroStep(1));
els.backInput.addEventListener("click", showCompiler);
els.returnParent.addEventListener("click", () => {
  window.location.assign(suiteHomeUrl());
});
els.resetButton.addEventListener("click", resetGame);
els.evidenceClose.addEventListener("click", closeEvidence);
els.evidence.addEventListener("click", (event) => {
  if (event.target === els.evidence) closeEvidence();
});
els.soundToggle.addEventListener("click", () => {
  state.sound = !state.sound;
  render();
  if (state.sound) tone(440);
});

applyAssetPack(defaultAssets);
render();
discoverSavedGame();
window.requestAnimationFrame(movementLoop);

window.__BOOK2WORLD__ = { resetGame, openStationChallenge, getState: () => ({ ...state }) };

const DURATION = 15000;

const stage = document.querySelector("#stage");
const playButton = document.querySelector("#playButton");
const progress = document.querySelector("#progress");
const timeLabel = document.querySelector("#timeLabel");
const openingTitle = document.querySelector("#openingTitle");
const storyCard = document.querySelector("#storyCard");
const storyKicker = document.querySelector("#storyKicker");
const storyText = document.querySelector("#storyText");
const sceneItems = [...document.querySelectorAll(".scene-item")];
const soundButton = document.querySelector("#soundButton");

let startedAt = 0;
let frame = 0;
let animations = [];
let audioContext = null;
let audioNodes = [];

const storyBeats = [
  { at: 0, scene: 0, kicker: "鸿门宴中", text: "帐中无言，杀机已伏。" },
  { at: 3000, scene: 1, kicker: "史记 · 项羽本纪", text: "范增数目项王。" },
  { at: 5700, scene: 2, kicker: "一举、再举、三举", text: "举所佩玉玦以示之者三。" },
  { at: 9500, scene: 3, kicker: "剑起席前", text: "项庄舞剑，意在沛公。" },
];

function animate(target, keyframes, options) {
  const animation = target.animate(keyframes, { fill: "both", ...options });
  animations.push(animation);
  return animation;
}

function buildPerformance() {
  const fanHead = document.querySelector("#fanHead");
  const fanArm = document.querySelector("#fanArm");
  const jade = document.querySelector("#jade");
  const liuBang = document.querySelector("#liuBang");
  const liuHead = document.querySelector("#liuHead");
  const dancer = document.querySelector("#dancer");
  const swordArm = document.querySelector("#swordArm");
  const freeArm = document.querySelector("#freeArm");
  const dancerHead = document.querySelector("#dancerHead");
  const king = document.querySelector(".xiang-yu");

  animate(fanHead, [
    { transform: "rotate(0deg)", offset: 0 },
    { transform: "rotate(0deg)", offset: .17 },
    { transform: "rotate(9deg)", offset: .23 },
    { transform: "rotate(7deg)", offset: .54 },
    { transform: "rotate(0deg)", offset: .64 },
    { transform: "rotate(0deg)", offset: 1 },
  ], { duration: DURATION, easing: "ease-in-out" });

  animate(fanArm, [
    { transform: "rotate(0deg)", offset: 0 },
    { transform: "rotate(0deg)", offset: .36 },
    { transform: "rotate(-34deg)", offset: .40 },
    { transform: "rotate(-34deg)", offset: .43 },
    { transform: "rotate(0deg)", offset: .46 },
    { transform: "rotate(-34deg)", offset: .49 },
    { transform: "rotate(-34deg)", offset: .52 },
    { transform: "rotate(0deg)", offset: .55 },
    { transform: "rotate(-37deg)", offset: .58 },
    { transform: "rotate(-37deg)", offset: .61 },
    { transform: "rotate(0deg)", offset: .65 },
    { transform: "rotate(0deg)", offset: 1 },
  ], { duration: DURATION, easing: "ease-in-out" });

  animate(jade, [
    { filter: "drop-shadow(0 0 0 rgba(174,226,186,0))", offset: 0 },
    { filter: "drop-shadow(0 0 7px rgba(174,226,186,.9))", offset: .40 },
    { filter: "drop-shadow(0 0 1px rgba(174,226,186,.2))", offset: .46 },
    { filter: "drop-shadow(0 0 7px rgba(174,226,186,.9))", offset: .49 },
    { filter: "drop-shadow(0 0 1px rgba(174,226,186,.2))", offset: .55 },
    { filter: "drop-shadow(0 0 9px rgba(174,226,186,1))", offset: .58 },
    { filter: "drop-shadow(0 0 0 rgba(174,226,186,0))", offset: .66 },
    { filter: "drop-shadow(0 0 0 rgba(174,226,186,0))", offset: 1 },
  ], { duration: DURATION, easing: "linear" });

  // 项羽只保留极轻的呼吸；范增三次举玦时，他故意不作回应。
  animate(king, [
    { filter: "brightness(1)", offset: 0 },
    { filter: "brightness(1)", offset: .35 },
    { filter: "brightness(.92)", offset: .39 },
    { filter: "brightness(.92)", offset: .64 },
    { filter: "brightness(1)", offset: .69 },
    { filter: "brightness(1)", offset: 1 },
  ], { duration: DURATION, easing: "ease-in-out" });

  animate(dancer, [
    { transform: "translate(0, 0) rotate(0deg)", offset: 0 },
    { transform: "translate(0, 0) rotate(0deg)", offset: .62 },
    { transform: "translate(-4%, -2%) rotate(-3deg)", offset: .69 },
    { transform: "translate(14%, -6%) rotate(7deg)", offset: .76 },
    { transform: "translate(28%, 0) rotate(-5deg)", offset: .83 },
    { transform: "translate(12%, -7%) rotate(5deg)", offset: .90 },
    { transform: "translate(28%, 1%) rotate(-4deg)", offset: .96 },
    { transform: "translate(0, 0) rotate(0deg)", offset: 1 },
  ], { duration: DURATION, easing: "cubic-bezier(.45,.05,.25,1)" });

  animate(swordArm, [
    { transform: "rotate(0deg)", offset: 0 },
    { transform: "rotate(0deg)", offset: .62 },
    { transform: "rotate(-38deg)", offset: .69 },
    { transform: "rotate(30deg)", offset: .76 },
    { transform: "rotate(104deg)", offset: .83 },
    { transform: "rotate(12deg)", offset: .90 },
    { transform: "rotate(98deg)", offset: .96 },
    { transform: "rotate(0deg)", offset: 1 },
  ], { duration: DURATION, easing: "cubic-bezier(.55,.02,.3,1)" });

  animate(freeArm, [
    { transform: "rotate(0deg)", offset: 0 },
    { transform: "rotate(0deg)", offset: .62 },
    { transform: "rotate(35deg)", offset: .69 },
    { transform: "rotate(-25deg)", offset: .76 },
    { transform: "rotate(20deg)", offset: .83 },
    { transform: "rotate(-30deg)", offset: .90 },
    { transform: "rotate(18deg)", offset: .96 },
    { transform: "rotate(0deg)", offset: 1 },
  ], { duration: DURATION, easing: "ease-in-out" });

  animate(dancerHead, [
    { transform: "rotate(0deg)", offset: 0 },
    { transform: "rotate(0deg)", offset: .64 },
    { transform: "rotate(-9deg)", offset: .73 },
    { transform: "rotate(12deg)", offset: .82 },
    { transform: "rotate(-7deg)", offset: .91 },
    { transform: "rotate(0deg)", offset: 1 },
  ], { duration: DURATION, easing: "ease-in-out" });

  animate(liuBang, [
    { transform: "translate(0, 0)", offset: 0 },
    { transform: "translate(0, 0)", offset: .68 },
    { transform: "translate(1.5%, 0)", offset: .75 },
    { transform: "translate(8%, 1%)", offset: .84 },
    { transform: "translate(12%, 2%)", offset: .95 },
    { transform: "translate(12%, 2%)", offset: 1 },
  ], { duration: DURATION, easing: "ease-out" });

  animate(liuHead, [
    { transform: "rotate(0deg)", offset: 0 },
    { transform: "rotate(0deg)", offset: .68 },
    { transform: "rotate(-11deg)", offset: .78 },
    { transform: "rotate(8deg)", offset: .86 },
    { transform: "rotate(-5deg)", offset: 1 },
  ], { duration: DURATION, easing: "ease-in-out" });
}

function getBeat(elapsed) {
  let active = storyBeats[0];
  storyBeats.forEach((beat) => { if (elapsed >= beat.at) active = beat; });
  return active;
}

function render(now) {
  const elapsed = Math.min(now - startedAt, DURATION);
  const ratio = elapsed / DURATION;
  progress.style.width = `${ratio * 100}%`;
  timeLabel.textContent = `00:${String(Math.floor(elapsed / 1000)).padStart(2, "0")} / 00:15`;

  const beat = getBeat(elapsed);
  if (storyText.dataset.scene !== String(beat.scene)) {
    storyText.dataset.scene = beat.scene;
    storyCard.classList.remove("is-visible");
    window.setTimeout(() => {
      storyKicker.textContent = beat.kicker;
      storyText.textContent = beat.text;
      storyCard.classList.add("is-visible");
    }, 180);
    sceneItems.forEach((item, index) => item.classList.toggle("is-active", index === beat.scene));
  }

  if (elapsed < DURATION) {
    frame = requestAnimationFrame(render);
  } else {
    stage.classList.remove("is-playing");
    playButton.querySelector("span").textContent = "再看一遍";
  }
}

function play() {
  cancelAnimationFrame(frame);
  animations.forEach((animation) => animation.cancel());
  animations = [];
  storyText.dataset.scene = "";
  progress.style.width = "0%";
  openingTitle.classList.remove("is-hidden");
  storyCard.classList.remove("is-visible");
  stage.classList.remove("is-playing");
  void stage.offsetWidth;
  stage.classList.add("is-playing");
  buildPerformance();
  playButton.querySelector("span").textContent = "重播";
  startedAt = performance.now();
  frame = requestAnimationFrame(render);
  window.setTimeout(() => openingTitle.classList.add("is-hidden"), 1900);
  window.setTimeout(() => storyCard.classList.add("is-visible"), 2150);
}

function startAmbientSound() {
  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const master = audioContext.createGain();
  master.gain.value = 0.055;
  master.connect(audioContext.destination);

  const bufferSize = audioContext.sampleRate * 2;
  const noiseBuffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = audioContext.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const lowpass = audioContext.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 310;
  const noiseGain = audioContext.createGain();
  noiseGain.gain.value = .15;
  noise.connect(lowpass).connect(noiseGain).connect(master);
  noise.start();

  const drone = audioContext.createOscillator();
  const droneGain = audioContext.createGain();
  drone.type = "sine";
  drone.frequency.value = 55;
  droneGain.gain.value = .13;
  drone.connect(droneGain).connect(master);
  drone.start();
  audioNodes = [noise, drone, master];
}

function stopAmbientSound() {
  audioNodes.slice(0, 2).forEach((node) => { try { node.stop(); } catch (_) {} });
  audioContext?.close();
  audioContext = null;
  audioNodes = [];
}

playButton.addEventListener("click", play);
soundButton.addEventListener("click", () => {
  if (audioContext) {
    stopAmbientSound();
    soundButton.classList.remove("is-on");
    soundButton.title = "开启环境音";
  } else {
    startAmbientSound();
    soundButton.classList.add("is-on");
    soundButton.title = "关闭环境音";
  }
});

window.addEventListener("load", () => window.setTimeout(play, 350));

/* Runtime master: the accepted Shouzhudaitu stage shell plus its exact rig geometry. */
(async () => {
  const RUNTIME_CONTRACT = "shadow-runtime-v82-readable-prop-contacts";
  const $ = (selector) => document.querySelector(selector);
  const NS = "http://www.w3.org/2000/svg";
  const stage = $("#stage");
  const camera = $("#camera");
  const world = $("#world");
  const worldFar = $("#worldFar");
  const worldMid = $("#worldMid");
  const worldForeground = $("#worldForeground");
  const actorLayer = $("#actorLayer");
  const propLayer = $("#propLayer");
  const heldPropLayer = document.createElement('div');
  heldPropLayer.id = 'heldPropLayer';
  heldPropLayer.style.cssText = 'position:absolute;inset:0;z-index:13;pointer-events:none';
  camera.insertBefore(heldPropLayer, actorLayer.nextSibling);
  const markLayer = document.createElementNS(NS, 'svg');
  markLayer.id = 'surfaceMarks';
  markLayer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:6;pointer-events:none';
  camera.insertBefore(markLayer, propLayer);
  const fxLayer = $("#fxLayer");
  const backlight = $("#backlight");
  const caption = $("#caption");
  const kicker = $("#kicker");
  const plain = $("#plain");
  const source = $("#source");
  const sourceLabel = $("#sourceLabel");
  const chapter = $("#chapter");
  const playButton = $("#play");
  const timeline = $("#timeline");
  const progress = $("#progress");
  const time = $("#time");
  const opening = $("#opening");
  const ending = $("#ending");
  const transition = $("#transition");
  const nav = $("#nav");
  let autoplayTimer = 0;
  const actLabels = { prologue: "前情", main: "正戏", epilogue: "尾声" };
  function playbackAssetUrl(value) {
    if (typeof value !== "string" || !value.startsWith("/generated/")) return value;
    const marker = "/generated-shadowplays/";
    const markerIndex = location.pathname.indexOf(marker);
    return markerIndex >= 0 ? `${location.pathname.slice(0, markerIndex)}${value}` : value;
  }

  document.documentElement.dataset.shadowTemplate = "shouzhudaitu-articulated-performance-v21";
  document.documentElement.style.setProperty("--chapter-count", String(DATA.scenes.length));
  document.title = `${DATA.title} · 皮影微剧`;
  $("#era").textContent = DATA.era;
  $("#title").textContent = DATA.title;
  $("#openingEra").textContent = DATA.era;
  $("#openingTitle").textContent = DATA.title;
  $("#endingText").textContent = DATA.ending;

  const safetyScene = DATA.scenes[0];
  const safetyLayer = document.createElement("div");
  safetyLayer.id = "shadow-safety-layer";
  safetyLayer.style.cssText = "position:absolute;inset:0;z-index:11;pointer-events:none";
  safetyLayer.innerHTML = `<img src="${playbackAssetUrl(DATA.settingAssets[safetyScene.settingId])}" alt="" style="position:absolute;inset:0;z-index:-1;width:100%;height:100%;object-fit:cover">${safetyScene.cast.map((entry) => `<img src="${playbackAssetUrl(DATA.roleAssets[entry.roleId])}" alt="" style="position:absolute;left:${entry.x}%;bottom:4%;width:${entry.size}%;height:auto;transform:translateX(-50%) scaleX(${entry.flip});transform-origin:50% 100%;filter:drop-shadow(6px 12px 5px #0008)">`).join("")}`;
  camera.appendChild(safetyLayer);

  document.head.insertAdjacentHTML("beforeend", `<style>
    .camera > .sun,.camera > .moon{display:none!important}
    /* The exported scenery is three horizontal bands, not object-shaped
       occluders. Keep its bottom band behind actors instead of cutting feet. */
    .camera .layer-foreground{z-index:5}
    .exact-puppet{position:absolute;z-index:12;bottom:4%;opacity:0;aspect-ratio:2/3;translate:-50% 0;transform-origin:50% 96%;filter:drop-shadow(6px 12px 5px #0008);will-change:transform,opacity}
    .exact-puppet.on{opacity:1}.exact-puppet.animal{aspect-ratio:3/2;bottom:17%}.actor-motion,.performance,.rig-shell{position:absolute;inset:0;transform-origin:50% 88%;will-change:transform}.rig-shell{transform:scaleX(var(--flip,1))}.exact-rig{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.exact-rig .bone{transform-box:view-box;will-change:transform}.human-rig .back-arm{transform-origin:385px 450px}.human-rig .back-forearm{transform-origin:276px 646px}.human-rig .front-arm{transform-origin:616px 450px}.human-rig .front-forearm{transform-origin:697px 646px}.human-rig .head{transform-origin:500px 304px}.human-rig .left-leg{transform-origin:420px 900px}.human-rig .left-shin{transform-origin:387px 1082px}.human-rig .right-leg{transform-origin:586px 900px}.human-rig .right-shin{transform-origin:615px 1082px}.rabbit-rig .front-leg{transform-origin:441px 432px}.rabbit-rig .rear-leg{transform-origin:779px 440px}.tiger-rig .front-leg{transform-origin:574px 572px}.tiger-rig .rear-leg{transform-origin:1072px 572px}
    .control-rods{position:absolute;inset:0;z-index:-1;opacity:.72}.control-rods:before,.control-rods:after{content:"";position:absolute;top:38%;width:2px;height:78%;background:linear-gradient(#130b08ee,#2d160aaa 68%,transparent);transform-origin:top;filter:drop-shadow(1px 0 #d19b4a44)}.control-rods:before{left:27%;transform:rotate(9deg)}.control-rods:after{right:27%;transform:rotate(-10deg)}
    .scene-prop{position:absolute;z-index:8;object-fit:contain;filter:drop-shadow(5px 8px 5px #0007);transform-origin:50% 80%;will-change:transform,opacity}.held-prop{pointer-events:none;transform-box:fill-box;transform-origin:center;will-change:transform,opacity;filter:drop-shadow(0 0 10px rgba(255,198,96,.8))}
    .scene-fx{position:absolute;z-index:20;pointer-events:none;transform:translate(-50%,-50%);will-change:transform,opacity;mix-blend-mode:screen}.fx-glow{width:34%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#ffdb7acc,rgba(255,107,36,.2) 42%,transparent 70%)}.fx-impact{width:8%;aspect-ratio:1;border:4px solid #ffd27a;border-radius:50%;box-shadow:0 0 36px #ff7138}.fx-ink,.fx-shadow{width:42%;height:38%;border-radius:48%;background:radial-gradient(ellipse,#190907dd 12%,#24100877 48%,transparent 72%);mix-blend-mode:multiply}.fx-mist,.fx-dust,.fx-water{width:62%;height:22%;border-radius:50%;background:radial-gradient(ellipse,rgba(232,217,177,.5),transparent 68%);filter:blur(12px)}.fx-water{width:12%;height:4%;background:repeating-radial-gradient(ellipse,transparent 0 13px,rgba(217,239,231,.45) 14px 16px,transparent 17px 25px);filter:none}.fx-rain,.fx-snow,.fx-leaves,.fx-embers{inset:-10%;width:auto;height:auto;transform:none!important;background:repeating-linear-gradient(106deg,transparent 0 31px,rgba(228,239,232,.55) 32px 34px,transparent 35px 58px)}.fx-snow{background-image:radial-gradient(circle,#fff9 0 2px,transparent 3px);background-size:43px 47px}.fx-leaves{background-image:radial-gradient(ellipse,#986b2ecc 0 4px,transparent 5px);background-size:64px 42px}.fx-embers{background-image:radial-gradient(circle,#ffb34dcc 0 2px,transparent 3px);background-size:71px 55px}
    .transition[data-kind="ink"]{background:radial-gradient(circle at 48% 48%,#140b08 0 13%,#28140d 38%,#100604 72%)}.transition[data-kind="light"]{background:#f3ce87}.transition[data-kind="impact"]{background:#fff0c5}.transition[data-kind="pan"]{background:linear-gradient(90deg,#120806,#6d3a20,#120806)}.transition[data-kind="time"]{background:radial-gradient(circle,#c1843f,#160905 68%)}
    .opening strong{max-width:86%;font-size:clamp(38px,6vw,72px)!important;line-height:1.16;text-align:center;letter-spacing:.18em!important;text-indent:.18em;text-wrap:balance}.caption{max-width:min(680px,76%)}.caption blockquote{font-size:clamp(19px,2.35vw,30px)!important}.stage{perspective:1100px}.stage:after{content:"";position:absolute;z-index:6;left:10%;right:10%;bottom:12%;height:1px;background:linear-gradient(90deg,transparent,#4e241999 15% 85%,transparent);pointer-events:none}
    .controls #sound{display:flex!important;white-space:nowrap}.caption>small{min-height:1.2em}
    @media(max-width:720px){.caption{max-width:none}.controls{display:grid;grid-template-columns:1fr auto auto;gap:0 12px;height:auto;min-height:68px}.controls #timeline{grid-column:1/-1;grid-row:1;height:24px}.controls #timeline:before,.controls #progress{top:12px}.controls #play{grid-column:1;grid-row:2;justify-self:start}.controls #time{grid-column:2;grid-row:2}.controls #sound{grid-column:3;grid-row:2}}
  </style>`);

  const cueLabels = { clapper: "板", "small-gong": "台", drum: "咚", gong: "锵", strings: "弦", silence: "静" };
  const techniqueLabels = { enter: "进台", gesture: "挑签", "three-raises": "三举", "sword-dance": "开打", rush: "急上", strike: "击点", drink: "饮酒", bow: "拜身", recoil: "退闪", exit: "下场", freeze: "亮相" };
  let audioContext = null;
  let audioMaster = null;
  let percussionNoise = null;
  let percussionEnabled = false;
  let lastPhraseKey = "";

  function ensurePercussionGraph() {
    if (!audioContext || audioMaster) return;
    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -18; compressor.knee.value = 18; compressor.ratio.value = 5; compressor.attack.value = .004; compressor.release.value = .24;
    audioMaster = audioContext.createGain(); audioMaster.gain.value = .82;
    audioMaster.connect(compressor).connect(audioContext.destination);
    percussionNoise = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * 1.8), audioContext.sampleRate);
    const data = percussionNoise.getChannelData(0);
    let previous = 0;
    for (let index = 0; index < data.length; index += 1) {
      const white = Math.random() * 2 - 1;
      previous = previous * .72 + white * .28;
      data[index] = previous;
    }
  }
  function envelope(start, attack, duration, gain) {
    const volume = audioContext.createGain();
    volume.gain.setValueAtTime(.0001, start);
    volume.gain.exponentialRampToValueAtTime(Math.max(.0002, gain), start + Math.max(.002, attack));
    volume.gain.exponentialRampToValueAtTime(.0001, start + duration);
    volume.connect(audioMaster);
    return volume;
  }
  function strikeTone(frequency, endFrequency, duration, gain, type = "sine", delay = 0, detune = 0) {
    if (!audioContext) return;
    ensurePercussionGraph();
    const start = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, start); oscillator.detune.value = detune;
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(24, endFrequency), start + duration);
    oscillator.connect(envelope(start, .004, duration, gain)); oscillator.start(start); oscillator.stop(start + duration + .02);
  }
  function strikeNoise(duration, gain, filterType, frequency, q = .8, delay = 0) {
    if (!audioContext || !percussionNoise) return;
    const start = audioContext.currentTime + delay;
    const source = audioContext.createBufferSource(); source.buffer = percussionNoise;
    const filter = audioContext.createBiquadFilter(); filter.type = filterType; filter.frequency.value = frequency; filter.Q.value = q;
    source.connect(filter).connect(envelope(start, .002, duration, gain)); source.start(start); source.stop(start + duration + .02);
  }
  function hitClapper(delay = 0, strength = 1) {
    ensurePercussionGraph();
    strikeNoise(.045, .11 * strength, "bandpass", 2700, 1.6, delay);
    strikeTone(1850, 1320, .042, .045 * strength, "triangle", delay);
    strikeNoise(.032, .075 * strength, "highpass", 4200, .7, delay + .052);
  }
  function hitDrum(delay = 0, strength = 1) {
    ensurePercussionGraph();
    strikeTone(154, 54, .34, .22 * strength, "sine", delay);
    strikeTone(92, 43, .42, .105 * strength, "triangle", delay + .012, -6);
    strikeNoise(.105, .085 * strength, "lowpass", 310, .72, delay);
  }
  function hitSmallGong(delay = 0, strength = 1) {
    ensurePercussionGraph();
    [[514, .46, .07], [731, .36, .045], [1037, .28, .026]].forEach(([frequency, duration, gain], index) => strikeTone(frequency, frequency * .94, duration, gain * strength, index ? "sine" : "triangle", delay + index * .006, index * 5));
    strikeNoise(.19, .035 * strength, "bandpass", 1600, 1.1, delay);
  }
  function hitGong(delay = 0, strength = 1) {
    ensurePercussionGraph();
    [[174, 1.28, .082], [263, 1.08, .066], [397, .92, .047], [588, .74, .031], [811, .58, .018]].forEach(([frequency, duration, gain], index) => strikeTone(frequency, frequency * (index < 2 ? .97 : 1.012), duration, gain * strength, "sine", delay + index * .009, index % 2 ? 7 : -5));
    strikeNoise(.62, .045 * strength, "bandpass", 920, .86, delay);
  }
  function pluckStrings(delay = 0, strength = 1) {
    ensurePercussionGraph();
    strikeNoise(.12, .032 * strength, "bandpass", 1900, 3.4, delay);
    strikeTone(392, 384, .24, .036 * strength, "triangle", delay);
    strikeTone(523, 510, .19, .026 * strength, "triangle", delay + .085);
  }
  function playCue(cue, phrase = {}) {
    if (!percussionEnabled || !audioContext || audioContext.state !== "running" || cue === "silence") return;
    const action = actionById[phrase.actionId] || {};
    const pattern = action.pattern || "";
    const forceful = Number(action.energy || 0) >= 4;
    if (cue === "clapper") hitClapper(0, forceful ? 1.08 : .82);
    else if (cue === "small-gong") { hitClapper(0, .55); hitSmallGong(.045, forceful ? 1 : .74); }
    else if (cue === "drum") {
      hitDrum(0, forceful ? 1 : .76);
      if (/rush|walkHeavy|swordDance|strikeDouble|drumBeat|animalRun/.test(pattern)) { hitClapper(.082, .55); hitDrum(.16, .72); }
    } else if (cue === "gong") {
      if (/slash|thrust|parry|kick|slam|fall|crash|land|freeze|victory|poseHigh/.test(pattern)) hitDrum(0, .84);
      hitGong(.045, forceful ? 1 : .76);
    } else if (cue === "strings") pluckStrings(0, .72);
  }
  function pulsePhrase(phrase) {
    const cue = phrase.cue || "clapper";
    if (playing) playCue(cue, phrase);
  }

  const humanPaths = {
    body: `<path d="M367 356 385 318 424 307 424 286C382 262 360 219 366 170 373 107 427 67 498 66 573 66 632 111 640 176 647 232 618 277 572 297L572 321 616 341 650 390 654 806 624 914 388 914 352 806 354 407Z"/><path d="M338 135 420 40 590 50 690 142 610 178 390 180Z"/>`,
    back: `<path d="M386 424C347 425 329 452 313 489L244 628C231 659 241 687 270 699 299 710 322 694 336 665L405 519C422 483 423 444 386 424Z"/><path d="M278 626C246 618 224 638 216 671L175 817C166 850 180 878 211 887 243 896 267 877 276 844L316 698C325 665 310 635 278 626Z"/><path d="M180 838C143 852 133 889 150 924L183 982 226 955 244 893C247 866 214 826 180 838Z"/><circle cx="385" cy="450" r="44"/><circle cx="276" cy="646" r="42"/><circle cx="226" cy="834" r="38"/>`,
    front: `<path d="M611 425C651 425 670 451 686 488L744 628C757 659 746 687 717 699 688 710 664 694 651 665L592 520C577 482 574 444 611 425Z"/><path d="M713 626C744 618 767 638 775 671L816 817C825 850 811 878 780 887 748 896 724 877 715 844L675 698C666 665 681 635 713 626Z"/><path d="M811 838C848 852 858 889 841 924L808 982 765 955 747 893C744 866 777 826 811 838Z"/><circle cx="616" cy="450" r="44"/><circle cx="697" cy="646" r="42"/><circle cx="785" cy="834" r="38"/>`,
    left: `<path d="M390 868 499 868 465 1088C459 1120 433 1138 400 1132 367 1126 351 1100 358 1068Z"/><path d="M399 1060C366 1057 344 1078 341 1112L318 1367C315 1402 336 1425 369 1428 402 1431 425 1410 428 1375L451 1121C454 1087 432 1063 399 1060Z"/><path d="M319 1355 424 1355 496 1429C507 1446 497 1465 476 1468L300 1467C278 1463 275 1440 290 1424Z"/><circle cx="420" cy="900" r="47"/><circle cx="387" cy="1082" r="47"/><circle cx="350" cy="1376" r="41"/>`,
    right: `<path d="M517 868 626 868 658 1068C665 1100 649 1126 616 1132 583 1138 557 1120 551 1088Z"/><path d="M617 1060C584 1063 562 1087 565 1121L588 1375C591 1410 614 1431 647 1428 680 1425 701 1402 698 1367L675 1112C672 1078 650 1057 617 1060Z"/><path d="M592 1355 697 1355 726 1424C741 1440 738 1463 716 1467L540 1468C519 1465 509 1446 520 1429Z"/><circle cx="586" cy="900" r="47"/><circle cx="615" cy="1082" r="47"/><circle cx="646" cy="1376" r="41"/>`,
  };
  const rabbitPaths = {
    body: `<path d="M327 300C374 268 422 258 470 270 525 224 619 213 710 235 828 264 902 340 889 437 878 526 787 568 660 552L463 516C385 502 330 455 312 392Z"/><path d="M180 275C231 234 314 236 363 282 411 327 401 407 347 450 295 491 212 475 176 420 144 371 148 315 180 275Z"/><circle cx="895" cy="342" r="78"/><path d="M231 282C188 226 160 139 183 57 252 102 287 183 279 276Z"/><path d="M276 270C260 197 273 112 325 53 360 133 340 226 316 292Z"/>`,
    front: `<path d="M421 413C452 398 480 416 484 449L470 591C466 626 440 642 410 628 385 616 380 589 387 558Z"/><path d="M411 585C435 565 464 571 481 595L526 650C541 673 526 697 499 696L395 691C366 687 354 661 372 639Z"/><circle cx="441" cy="432" r="45"/><circle cx="430" cy="595" r="41"/>`,
    rear: `<path d="M733 423C771 389 825 400 845 445 863 486 843 531 799 555L690 606C654 620 621 599 623 563 625 536 648 516 676 492Z"/><path d="M704 573C748 545 796 560 812 599L840 646 936 665C971 674 973 705 940 717L780 720C746 717 729 700 721 678L676 621C662 602 676 584 704 573Z"/><circle cx="779" cy="440" r="49"/><circle cx="704" cy="594" r="45"/>`,
  };
  const tigerPaths = {
    body: `<path d="M390 335C470 247 648 217 850 232 1076 248 1234 355 1238 510 1243 675 1078 747 842 715L548 664C430 642 353 571 340 470Z"/><path d="M198 345C258 290 354 288 422 344 490 402 489 508 417 568 345 627 239 606 189 531 149 470 151 387 198 345Z"/><path d="M217 346 235 226 320 312 365 219 400 350"/><path d="M1209 346C1342 230 1453 270 1420 360 1392 435 1288 424 1230 483"/>`,
    front: `<path d="M520 552 641 554 606 806 483 806Z"/><path d="M479 782 610 782 670 871 445 876Z"/><circle cx="574" cy="572" r="56"/><circle cx="548" cy="790" r="52"/>`,
    rear: `<path d="M1002 559 1150 542 1112 806 970 806Z"/><path d="M966 782 1118 782 1215 867 940 876Z"/><circle cx="1072" cy="572" r="60"/><circle cx="1042" cy="790" r="54"/>`,
  };

  const imageGroup = (className, maskId, src, width, height) => `<g class="bone ${className}" clip-path="url(#${maskId})"><image href="${src}" width="${width}" height="${height}" preserveAspectRatio="none"/></g>`;
  function manifestRigMarkup(role, src, serial) {
    const manifest = DATA.puppetManifests?.[role.id];
    if (!manifest?.parts?.length) return "";
    const animal = ["rabbit", "tiger", "dragon", "animal"].includes(role.rig);
    // Empty group wrappers are not valid clipPath shapes in WebKit; keep the exact paths.
    const masks = manifest.parts.map((part, index) => `<clipPath id="pm-${serial}-${index}" clipPathUnits="userSpaceOnUse"${part.transform && !part.skinMaskSvg ? ` transform="${part.transform}"` : ""}>${(part.skinMaskSvg || part.maskSvg).replace(/<\/?g>/g, "").replace(/\bfill-rule=/g, "clip-rule=")}</clipPath>`).join("");
    const indexById = new Map(manifest.parts.map((part, index) => [part.id, index]));
    const group = (part, className, parent = null, carrier = false, children = "", underlay = "") => {
      if (!part) return "";
      const attributes = `class="bone ${className}" data-generated-rig="1" data-part="${part.id}" data-min-rotation="${part.rotation.min}" data-max-rotation="${part.rotation.max}"${carrier ? ` data-articulated-carrier="true"` : ""}${parent ? ` data-parent-pivot-x="${parent.pivot.x}" data-parent-pivot-y="${parent.pivot.y}"` : ""} data-pivot-x="${part.pivot.x}" data-pivot-y="${part.pivot.y}" style="transform-origin:${part.pivot.x}px ${part.pivot.y}px"`;
      const skin = `<image href="${src}" width="${manifest.canvas.width}" height="${manifest.canvas.height}" preserveAspectRatio="none"/>`;
      // Forearms are clip-free carriers: the skin is clipped, while a held prop can inherit
      // the wrist motion without being cropped to the leather silhouette.
      return `<g ${attributes}>${underlay}<g class="articulated-skin" clip-path="url(#pm-${serial}-${indexById.get(part.id)})">${skin}</g>${children}</g>`;
    };
    const childrenByParent = new Map();
    manifest.parts.forEach((part) => {
      if (!part.parentId) return;
      const children = childrenByParent.get(part.parentId) || [];
      children.push(part);
      childrenByParent.set(part.parentId, children);
    });
    const classNameFor = (part, parent) => {
      const nestedChannel = parent?.legacyJoint === part.legacyJoint;
      if (part.legacyJoint === "tail") return "tail";
      if (part.legacyJoint === "head") return "head";
      if (part.legacyJoint === "root") return "body";
      if (animal) {
        const lower = nestedChannel || /lower|shin|foot|knee|claw|paw/i.test(part.id);
        if (part.legacyJoint === "front") return lower ? "front-lower-leg" : "front-leg";
        if (part.legacyJoint === "rear") return lower ? "rear-lower-leg" : "rear-leg";
        return "body";
      }
      if (part.legacyJoint === "ll") return nestedChannel ? "left-shin" : "left-leg";
      if (part.legacyJoint === "rl") return nestedChannel ? "right-shin" : "right-leg";
      return { lu: "back-arm", lf: "back-forearm", ru: "front-arm", rf: "front-forearm" }[part.legacyJoint] || "accessory";
    };
    const buildPart = (part, parent = null) => {
      const children = (childrenByParent.get(part.id) || []).sort((left, right) => left.zIndex - right.zIndex);
      const behind = children.filter((child) => child.zIndex < part.zIndex).map((child) => buildPart(child, part)).join("");
      const ahead = children.filter((child) => child.zIndex >= part.zIndex).map((child) => buildPart(child, part)).join("");
      const carrier = !animal && ["lf", "rf"].includes(part.legacyJoint);
      return group(part, classNameFor(part, parent), parent, carrier, ahead, behind);
    };
    const groups = manifest.parts.filter((part) => !part.parentId).sort((left, right) => left.zIndex - right.zIndex).map((part) => buildPart(part)).join("");
    return `<svg class="exact-rig manifest-rig ${animal ? "animal" : "human"}-rig" viewBox="0 0 ${manifest.canvas.width} ${manifest.canvas.height}" data-template="${manifest.templateId}"><defs>${masks}</defs>${groups}</svg>`;
  }
  let actorSerial = 0;
  function rigMarkup(role, src) {
    const serial = `${role.id.replace(/[^a-zA-Z0-9_-]/g, "")}-${actorSerial++}`;
    const generated = manifestRigMarkup(role, src, serial);
    if (generated) return generated;
    if (["rabbit", "animal"].includes(role.rig)) {
      const ids = { body: `rb-${serial}`, front: `rf-${serial}`, rear: `rr-${serial}` };
      return `<svg class="exact-rig rabbit-rig" viewBox="0 0 1200 800"><defs><clipPath id="${ids.body}">${rabbitPaths.body}</clipPath><clipPath id="${ids.front}">${rabbitPaths.front}</clipPath><clipPath id="${ids.rear}">${rabbitPaths.rear}</clipPath></defs>${imageGroup("rear-leg", ids.rear, src, 1200, 800)}${imageGroup("body", ids.body, src, 1200, 800)}${imageGroup("front-leg", ids.front, src, 1200, 800)}</svg>`;
    }
    if (["tiger", "dragon"].includes(role.rig)) {
      const ids = { body: `tb-${serial}`, front: `tf-${serial}`, rear: `tr-${serial}` };
      return `<svg class="exact-rig tiger-rig" viewBox="0 0 1536 1024"><defs><clipPath id="${ids.body}">${tigerPaths.body}</clipPath><clipPath id="${ids.front}">${tigerPaths.front}</clipPath><clipPath id="${ids.rear}">${tigerPaths.rear}</clipPath></defs>${imageGroup("rear-leg", ids.rear, src, 1536, 1024)}${imageGroup("body", ids.body, src, 1536, 1024)}${imageGroup("front-leg", ids.front, src, 1536, 1024)}</svg>`;
    }
    const ids = { body: `hb-${serial}`, back: `ha-${serial}`, front: `hf-${serial}`, left: `hl-${serial}`, right: `hr-${serial}` };
    return `<svg class="exact-rig human-rig" viewBox="0 0 1024 1536"><defs><clipPath id="${ids.body}">${humanPaths.body}</clipPath><clipPath id="${ids.back}">${humanPaths.back}</clipPath><clipPath id="${ids.front}">${humanPaths.front}</clipPath><clipPath id="${ids.left}">${humanPaths.left}</clipPath><clipPath id="${ids.right}">${humanPaths.right}</clipPath></defs>${imageGroup("back-arm", ids.back, src, 1024, 1536)}${imageGroup("left-leg", ids.left, src, 1024, 1536)}${imageGroup("right-leg", ids.right, src, 1024, 1536)}${imageGroup("body", ids.body, src, 1024, 1536)}${imageGroup("front-arm", ids.front, src, 1024, 1536)}</svg>`;
  }

  function makeActor(role) {
    const el = document.createElement("div");
    const isAnimal = ["rabbit", "tiger", "dragon", "animal"].includes(role.rig);
    el.className = `exact-puppet ${isAnimal ? "animal" : "human"} rig-${role.rig}`;
    el.dataset.role = role.id;
    el.innerHTML = `<div class="actor-motion"><div class="performance"><div class="rig-shell">${rigMarkup(role, playbackAssetUrl(DATA.roleAssets[role.id]))}</div></div></div><span class="control-rods"></span>`;
    actorLayer.appendChild(el);
    const svg = el.querySelector("svg");
    const performance = el.querySelector(".performance");
    const root = el.querySelector(".actor-motion");
    const front = svg.querySelector(".front-arm,.front-leg");
    const rear = svg.querySelector(".back-arm,.rear-leg");
    const frontForearm = svg.querySelector(".front-forearm") || front;
    const backForearm = svg.querySelector(".back-forearm") || rear;
    const leftLeg = svg.querySelector(".left-leg");
    const rightLeg = svg.querySelector(".right-leg");
    const actor = {
      el, svg, root, performance, head: svg.querySelector(".head") || (svg.classList.contains("manifest-rig") ? null : performance),
      manifest: DATA.puppetManifests?.[role.id],
      partTargets: new Map([...svg.querySelectorAll("[data-part]")].map((target) => [target.dataset.part, target])),
      lu: rear, lf: backForearm, ru: front, rf: frontForearm,
      ll: leftLeg, lk: svg.querySelector(".left-shin") || leftLeg,
      rl: rightLeg, rk: svg.querySelector(".right-shin") || rightLeg,
      front, rear, tail: svg.querySelector(".tail") || (svg.classList.contains("manifest-rig") ? null : svg.querySelector(".body")),
    };
    el.style.cursor = "pointer";
    el.title = `点击让${role.name}再动一下`;
    el.addEventListener("click", (event) => { event.stopPropagation(); replayActorAction(actor); });
    return actor;
  }

  function motionTargets(actor, channel) {
    if (channel === "root") return [{ target: actor.root, factor: 1 }];
    if (actor.manifest?.parts?.length) {
      return resolveRigChannelBindings(actor.manifest.parts, channel)
        .map(({ partId, factor }) => ({ target: actor.partTargets.get(partId), factor }))
        .filter(({ target, factor }) => target && factor !== 0);
    }
    return actor[channel] ? [{ target: actor[channel], factor: 1 }] : [];
  }

  const playableRoles = DATA.roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name));
  const roleDefs = Object.fromEntries(playableRoles.map((role) => [role.id, role]));
  const actorPools = Object.fromEntries(playableRoles.map((role) => [role.id, [makeActor(role)]]));
  const roleNames = Object.fromEntries(DATA.roles.map((role) => [role.id, role.name]));
  const propDefs = Object.fromEntries(DATA.props.map((prop) => [prop.id, prop]));
  const timingActionById = {};
  function selectPerformancePhrases(phrases) {
    return Array.isArray(phrases) ? [...phrases].sort((left, right) => Number(left.at || 0) - Number(right.at || 0)) : [];
  }
  function phraseMinimumDuration(phrase) {
    const action = timingActionById[phrase.actionId] || {};
    const pattern = action.pattern || "";
    if (/threeRaise/.test(pattern)) return 2800;
    if (/swordDance|strikeDouble|grapple|somersault/.test(pattern)) return 2500;
    if (/slash|thrust|parry|kick|slam|fall|land|jump|rushBlock/.test(pattern)) return 1900;
    if (/enter|exit|walk|rush|cross|pace|stagger|approach|retreat|sidestep/.test(pattern)) return 1700;
    if (/freeze|shockStill|idle/.test(pattern)) return 1250;
    return Number(action.energy || 2) >= 4 ? 1750 : 1500;
  }
  function prepareReadablePerformanceTiming() {
    DATA.scenes.forEach((scene) => {
      const phrases = selectPerformancePhrases(scene.performance?.phrases || []);
      if (scene.performance) scene.performance.phrases = phrases;
      if (!phrases.length) return;
      phrases.forEach((phrase, index) => {
        const nextAt = Number(phrases[index + 1]?.at ?? .98);
        const available = Math.max(450, (nextAt - Number(phrase.at || 0)) * scene.duration);
        phrase.readableDuration = Math.round(Math.min(Number(phrase.duration || phraseMinimumDuration(phrase)), available));
      });
    });
  }
  prepareReadablePerformanceTiming();
  const starts = [];
  let total = 0;
  DATA.scenes.forEach((scene) => { starts.push(total); total += scene.duration; });
  let elapsed = 0;
  let current = -1;
  let playing = false;
  let last = 0;
  let raf = 0;
  let animations = [];
  const actorReplays = new Map();
  function clearActorReplays() {
    actorReplays.forEach((replays) => replays.forEach((animation) => animation.cancel()));
    actorReplays.clear();
  }
  let propNodes = {};
  let visualPropNodes = {};
  let surfaceMarkNodes = [];
  let actionFramesByActor = new WeakMap();
  let clickActionByActor = new WeakMap();

  function ensureActor(roleId, index) {
    const pool = actorPools[roleId];
    const role = roleDefs[roleId];
    if (!pool || !role) return null;
    while (pool.length <= index) pool.push(makeActor(role));
    return pool[index];
  }
  function allActors() { return Object.values(actorPools).flat(); }
  function contactPoint(actor, anchorId) {
    const manifest = actor?.manifest;
    const body = manifest?.parts?.find((part) => !part.parentId);
    const anchor = actor?.visualAnchors?.get(anchorId) || (anchorId === "body" && body ? { partId: body.id, point: body.pivot }
      : manifest?.propAnchors?.find((entry) => entry.id === anchorId));
    const carrier = anchor && actor.partTargets?.get(anchor.partId);
    const matrix = carrier?.getScreenCTM();
    if (!matrix) return null;
    // A geometry marker also makes the executed connection inspectable in the DOM.
    actor.contactMarkers ||= new Map();
    if (!actor.contactMarkers.has(anchorId)) {
      const marker = document.createElementNS(NS, "circle");
      marker.dataset.contactAnchor = anchorId;
      marker.setAttribute("cx", anchor.point.x); marker.setAttribute("cy", anchor.point.y);
      marker.setAttribute("r", "1"); marker.setAttribute("fill", "transparent");
      marker.style.pointerEvents = "none"; carrier.appendChild(marker); actor.contactMarkers.set(anchorId, marker);
    }
    return { x: matrix.a*anchor.point.x+matrix.c*anchor.point.y+matrix.e, y: matrix.b*anchor.point.x+matrix.d*anchor.point.y+matrix.f };
  }
  function translateStageObject(actor, dx, dy) {
    const layer=actor.el.parentElement, bounds=layer.getBoundingClientRect();
    const sx=bounds.width/layer.clientWidth, sy=bounds.height/layer.clientHeight;
    if(!sx || !sy) return;
    const prior=actor.stageOffset||{x:0,y:0};
    actor.stageOffset={x:prior.x+dx/sx,y:prior.y+dy/sy};
    actor.el.style.translate=`${actor.visualAnchors ? `${actor.stageOffset.x}px` : `calc(-50% + ${actor.stageOffset.x}px)`} ${actor.stageOffset.y}px`;
  }
  function sampleStagePath(path, ratio) {
    const index=path.findIndex(f=>f.offset>=ratio);
    if(index<=0) return index===0?path[0]:path[path.length-1];
    const a=path[index-1],b=path[index],t=(ratio-a.offset)/(b.offset-a.offset);
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
  }
  function applyReaches(scene, ratio) {
    const bounds=actorLayer.getBoundingClientRect();
    const groups=new Map();
    for(const {reach,weight,point} of sampleReachGoals(scene.visualStaging?.reaches||[],ratio,(reach,point)=>{
      if(!reach.targetAnchor)return point;
      const actor=actorPools[reach.roleId]?.find(a=>a.el.classList.contains('on'));
      const target=contactPoint(actor,reach.targetAnchor);
      if(!target)throw new Error('Self-contact target is unavailable');
      return {x:(target.x-bounds.left)/bounds.width*100+point.x,y:(target.y-bounds.top)/bounds.height*100+point.y};
    })) {
      const actor=actorPools[reach.roleId]?.find(a=>a.el.classList.contains('on'));
      const anchor=actor?.manifest.propAnchors.find(a=>a.id===reach.anchor);
      const lower=actor?.manifest.parts.find(p=>p.id===anchor?.partId);
      const upper=actor?.manifest.parts.find(p=>p.id===lower?.parentId);
      if(!upper?.parentId||!lower||!anchor)continue;
      const upperEl=actor.partTargets.get(upper.id),lowerEl=actor.partTargets.get(lower.id);
      const parent=upperEl.parentElement.getScreenCTM();if(!parent)continue;
      const from=contactPoint(actor,reach.anchor);
      const target={x:bounds.left+point.x/100*bounds.width,y:bounds.top+point.y/100*bounds.height};
      const angle=el=>{const m=new DOMMatrix(getComputedStyle(el).transform);return Math.atan2(m.b,m.a)*180/Math.PI;};
      const preferred={upper:angle(upperEl),lower:angle(lowerEl)};
      const term={reach,weight,point,target,upperEl,lowerEl,preferred,constraint:{a:upper.pivot,b:lower.pivot,c:anchor.point,target:{x:from.x+(target.x-from.x)*weight,y:from.y+(target.y-from.y)*weight},matrix:parent,upper:upper.rotation,lower:lower.rotation,preferred}};
      if(!groups.has(actor))groups.set(actor,[]);groups.get(actor).push(term);
    }
    for(const [actor,terms] of groups) {
      let mode=terms.some(t=>t.reach.bodyMotion==='locked')?'locked':terms.some(t=>t.reach.bodyMotion==='fixed'||!t.reach.bodyMotion)?'fixed':terms.some(t=>t.reach.bodyMotion==='horizontal')?'horizontal':'free';
      // An unreachable world target needs a supported bend, not another AI
      // coordinate guess. Self-contact must keep its target pose unchanged.
      if(mode==='locked'&&!terms.some(t=>t.reach.targetAnchor)) {
        const stationary=solveReachGroup(terms.map(t=>t.constraint),{minX:0,maxX:0,minY:0,maxY:0});
        if(stationary.poses.some(p=>p.errorPixels>2))mode='fixed';
      }
      const feet=mode==='free'||mode==='locked'?[]:supportFeet(actor);
      const excluded=new Set(terms.map(t=>t.upperEl));feet.forEach(f=>excluded.add(f.upperEl));
      const skin=actorSkinBounds(actor,excluded),frame=document.querySelector('.frame')||stage,visible=frame.getBoundingClientRect(),style=getComputedStyle(frame);
      const shift=mode!=='locked'&&skin&&(mode!=='fixed'||feet.length)?{minX:visible.left+(parseFloat(style.borderLeftWidth)||0)+1-skin.left,maxX:visible.right-(parseFloat(style.borderRightWidth)||0)-1-skin.right,minY:visible.top+(parseFloat(style.borderTopWidth)||0)+1-skin.top,maxY:visible.bottom-(parseFloat(style.borderBottomWidth)||0)-1-skin.bottom}:{minX:0,maxX:0,minY:0,maxY:0};
      if(shift.minX>shift.maxX||shift.minY>shift.maxY)continue;
      const angle=el=>{const m=new DOMMatrix(getComputedStyle(el).transform);return Math.atan2(m.b,m.a)*180/Math.PI;};
      const supports=feet.map(f=>({...f,preferred:{upper:angle(f.upperEl),lower:angle(f.lowerEl)}}));
      const constraints=[...terms.map(t=>t.constraint),...supports.map(f=>({a:f.upper.pivot,b:f.lower.pivot,c:f.point,target:f.screen,matrix:f.upperEl.parentElement.getScreenCTM(),upper:reachJointRange(f.upper.jointId,f.upper.rotation,actor.manifest.templateId),lower:reachJointRange(f.lower.jointId,f.lower.rotation,actor.manifest.templateId),preferred:f.preferred,support:true,followX:mode==='horizontal'}))];
      const solved=solveReachGroup(constraints,shift);
      translateStageObject(actor,solved.dx,solved.dy);
      actor.reachParts ||= new Set();
      [...terms,...supports].forEach((t,index)=>{
        t.upperEl.style.rotate=`${solved.poses[index].upper-t.preferred.upper}deg`;
        t.lowerEl.style.rotate=`${solved.poses[index].lower-t.preferred.lower}deg`;
        actor.reachParts.add(t.upperEl);actor.reachParts.add(t.lowerEl);
      });
      const supportErrors=supports.map(f=>{
        const at=new DOMPoint(f.point.x,f.point.y).matrixTransform(f.lowerEl.getScreenCTM());
        return Math.hypot(mode==='fixed'?at.x-f.screen.x:0,at.y-f.screen.y);
      });
      for(const t of terms) {
        const actual=contactPoint(actor,t.reach.anchor);
        actor.reachMetrics.push({anchor:t.reach.anchor,targetAnchor:t.reach.targetAnchor||null,target:t.point,errorPixels:Math.hypot(actual.x-t.target.x,actual.y-t.target.y),supportErrors,weight:t.weight});
      }
    }
  }
  function supportFeet(actor) {
    const parts=actor.manifest.parts;
    return parts.flatMap(lower=>{
      const upper=parts.find(p=>p.id===lower.parentId);
      if(!upper?.parentId||!['ll','rl','front','rear'].includes(lower.legacyJoint)||upper.legacyJoint!==lower.legacyJoint)return [];
      const lowerEl=actor.partTargets.get(lower.id),upperEl=actor.partTargets.get(upper.id);
      const skin=lowerEl.querySelector('.articulated-skin'),id=skin?.getAttribute('clip-path')?.match(/url\(#([^\)]+)\)/)?.[1],clip=id&&document.getElementById(id);
      if(!clip)return [];
      const boxes=[...clip.children].map(p=>p.getBBox());if(!boxes.length)return [];
      const left=Math.min(...boxes.map(b=>b.x)),right=Math.max(...boxes.map(b=>b.x+b.width)),bottom=Math.max(...boxes.map(b=>b.y+b.height));
      const point={x:(left+right)/2,y:bottom},matrix=lowerEl.getScreenCTM();
      return [{upper,lower,upperEl,lowerEl,point,screen:new DOMPoint(point.x,point.y).matrixTransform(matrix)}];
    });
  }
  function actorSkinBounds(actor, excluded=new Set()) {
    const points=[];
    actor.svg.querySelectorAll('.articulated-skin').forEach(skin=>{
      if([...excluded].some(part=>part.contains(skin)))return;
      const id=skin.getAttribute('clip-path')?.match(/url\(#([^\)]+)\)/)?.[1];
      const clip=id&&document.getElementById(id),matrix=skin.getScreenCTM();
      if(!clip||!matrix)return;
      [...clip.children].forEach(shape=>{const b=shape.getBBox();for(const x of [b.x,b.x+b.width])for(const y of [b.y,b.y+b.height])points.push({x:matrix.a*x+matrix.c*y+matrix.e,y:matrix.b*x+matrix.d*y+matrix.f});});
    });
    return points.length?{left:Math.min(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),right:Math.max(...points.map(p=>p.x)),bottom:Math.max(...points.map(p=>p.y))}:null;
  }
  function updateContacts(scene, local) {
    const ratio = local / scene.duration;
    for(const {mark,node} of surfaceMarkNodes) {
      const progress=mark.drawEnd===mark.start?1:Math.max(0,Math.min(1,(ratio-mark.start)/(mark.drawEnd-mark.start)));
      node.style.visibility=ratio>=mark.start&&ratio<=mark.end?'visible':'hidden';
      node.style.strokeDashoffset=String(1-progress);
    }
    allActors().forEach((actor) => {
      actor.el.style.translate = ""; actor.stageOffset={x:0,y:0};
      const rods=actor.el.querySelector('.control-rods');
      if(rods)rods.style.opacity=String(.72*Number(getComputedStyle(actor.root).opacity));
      actor.reachParts?.forEach(part=>{part.style.rotate='';});actor.reachParts?.clear();actor.reachMetrics=[];
      const facing=actor.rootFacingTurns?.filter(t=>t.offset<=ratio).at(-1)?.sign||1;
      actor.performance.style.scale=`${facing} 1`;
    });
    Object.values(visualPropNodes).forEach((prop)=>{prop.el.style.translate="";prop.stageOffset={x:0,y:0};});
    // Place the actual anchor, after limb/root animation, in the same absolute
    // stage coordinates as props. Root percentages cannot add a second drift.
    const stageBounds=actorLayer.getBoundingClientRect();
    for(const track of scene.visualStaging?.actorPaths||[]) {
      const actor=actorPools[track.roleId]?.find(a=>a.el.classList.contains('on'));
      const from=contactPoint(actor,track.anchor),point=sampleStagePath(track.path,ratio);
      if(from&&point) translateStageObject(actor,stageBounds.left+point.x/100*stageBounds.width-from.x,stageBounds.top+point.y/100*stageBounds.height-from.y);
    }
    applyReaches(scene,ratio);
    Object.values(visualPropNodes).forEach(prop=>{
      const clip=prop.clip;
      prop.clipEl.style.clipPath=clip&&ratio>=clip.start&&ratio<=clip.end?`polygon(${clip.polygon.map(p=>`${p.x}% ${p.y}%`).join(',')})`:'none';
    });
    const actors = {...Object.fromEntries(scene.cast.map(({roleId}) => [roleId, actorPools[roleId]?.find((actor)=>actor.el.classList.contains("on"))])),...visualPropNodes};
    const smooth = (value) => { const t=Math.max(0,Math.min(1,value)); return t*t*(3-2*t); };
    const contactWeight = (link) => (link.start===0 ? 1 : smooth((ratio-Math.max(0,link.start-.1))/Math.min(.1,link.start)))
      *(link.end===1 ? 1 : 1-smooth((ratio-link.end)/Math.min(.1,1-link.end)));
    const isHolding = (link) => ratio >= link.start && (ratio < link.end || link.end === 1);
    const links = (scene.visualStaging?.contacts || scene.contacts || []).filter((link)=>contactWeight(link)>0);
    for(const [id,prop] of Object.entries(visualPropNodes)) {
      // A held object must remain visible in front of its carrier's costume.
      // Both layers occupy the same camera plane, so reparenting preserves
      // the authored path, clipping polygon and measured grip coordinates.
      const held=links.some(link=>link.followerRoleId===id&&actorPools[link.targetRoleId]);
      const layer=held?heldPropLayer:propLayer;
      if(prop.clipEl.parentElement!==layer)layer.appendChild(prop.clipEl);
    }
    const pending = links.filter(isHolding);
    // A release/approach blend must not override a real hold or close a cycle
    // when two actors exchange who is following whom.
    for (const link of links.filter((link)=>!isHolding(link)).sort((a,b)=>contactWeight(b)-contactWeight(a))) {
      if(pending.some((other)=>other.followerRoleId===link.followerRoleId)) continue;
      let current=link.targetRoleId;
      const visited=new Set([link.followerRoleId]);
      while(current && !visited.has(current)) { visited.add(current); current=pending.find((other)=>other.followerRoleId===current)?.targetRoleId; }
      if(!current) pending.push(link);
    }
    while(pending.length) {
      const index=pending.findIndex((link)=>!pending.some((other)=>other.followerRoleId===link.targetRoleId));
      if(index<0) break;
      const [link]=pending.splice(index,1), actor=actors[link.followerRoleId], target=actors[link.targetRoleId];
      const from=contactPoint(actor,link.followerAnchor), to=contactPoint(target,link.targetAnchor);
      if(!actor || !from || !to) continue;
      const weight=contactWeight(link);
      translateStageObject(actor,(to.x-from.x)*weight,(to.y-from.y)*weight);
    }
  }
  function stageFlip(entry) {
    if (!['left', 'right'].includes(entry.facing)) return entry.flip;
    const manifest = DATA.puppetManifests?.[entry.roleId];
    const mouth = manifest?.propAnchors?.find((anchor) => anchor.id === 'mouth');
    const body = manifest?.parts?.find((part) => !part.parentId);
    const nativeLeft = mouth && body ? mouth.point.x < body.pivot.x : manifest?.neutralFacing !== 'screen-right';
    return (entry.facing === 'left') === nativeLeft ? 1 : -1;
  }
  function cancelAnimations() { animations.forEach((animation) => animation.cancel()); animations = []; }
  function easing(value) {
    const candidate = ({ easeInOut: "ease-in-out", easeIn: "ease-in", easeOut: "ease-out" })[value] || value || "ease-in-out";
    return /^(linear|ease|ease-in|ease-out|ease-in-out|step-start|step-end|cubic-bezier\(\s*-?[\d.]+\s*,\s*-?[\d.]+\s*,\s*-?[\d.]+\s*,\s*-?[\d.]+\s*\)|steps\(\s*\d+\s*(,\s*(start|end|jump-start|jump-end|jump-none|jump-both))?\s*\))$/.test(candidate) ? candidate : "ease-in-out";
  }
  function runAnimation(target, frames, duration, local = 0, timing = "cubic-bezier(.22,.72,.25,1)") {
    if (!target || !frames.length) return;
    const animation = target.animate(frames, { duration, easing: easing(timing), fill: "both" });
    animation.currentTime = Math.max(0, Math.min(local, duration));
    if (!playing) animation.pause();
    animations.push(animation);
  }
  function cameraFrames(cameraDirection) {
    const validTransform = (value) => typeof value === "string" && CSS.supports("transform", value);
    const from = validTransform(cameraDirection?.from) ? cameraDirection.from : "none";
    const to = validTransform(cameraDirection?.to) ? cameraDirection.to : from;
    return [{ offset: 0, transform: from }, { offset: 1, transform: to }];
  }
  function sceneAt(ms) { for (let index = DATA.scenes.length - 1; index >= 0; index -= 1) if (ms >= starts[index]) return index; return 0; }
  function formatTime(ms) { const seconds = Math.floor(ms / 1000); return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; }
  function movementScore(track) { return Math.max(...track.frames.flatMap((frame) => [...frame.transform.matchAll(/-?[0-9.]+/g)].map((match) => Math.abs(Number(match[0])))), 0); }
  function safeRootTransform(value) {
    return String(value || "")
      .replace(/translateX\(\s*(-?[\d.]+)(%|px)\s*\)/g, (_, number, unit) => `translateX(${Math.max(unit === "%" ? -36 : -260, Math.min(unit === "%" ? 36 : 260, Number(number)))}${unit})`)
      .replace(/translateY\(\s*(-?[\d.]+)(%|px)\s*\)/g, (_, number, unit) => `translateY(${Math.max(unit === "%" ? -80 : -90, Math.min(unit === "%" ? 80 : 90, Number(number)))}${unit})`)
      .replace(/rotate\(\s*(-?[\d.]+)deg\s*\)/g, (_, number) => `rotate(${Math.max(-28, Math.min(28, Number(number)))}deg)`)
      .replace(/scale\(\s*(-?[\d.]+)\s*\)/g, (_, number) => `scale(${Math.max(.82, Math.min(1.18, Number(number)))})`);
  }
  function motionFrames(track, target, bindingFactor = 1, absolutePlacement = false, templateId = '') {
    const range=reachJointRange(track.joint,{min:Number(target?.dataset.minRotation),max:Number(target?.dataset.maxRotation)},templateId);
    const minimum = range.min;
    const maximum = range.max;
    const hasJointLimits = track.joint !== "root" && Number.isFinite(minimum) && Number.isFinite(maximum) && minimum <= maximum;
    const sourceFrames = track.joint === "root" ? (absolutePlacement ? splitRootFacing(track.frames).motion : track.frames) : track.frames.map((frame) => ({
      ...frame,
      transform: frame.transform.replace(/rotate\((-?[0-9.]+)deg\)/g, (_, value) => `rotate(${Number(value) * bindingFactor}deg)`),
    }));
    let factor = !hasJointLimits && track.joint === "head" ? 0.72 : 1;
    // Fit the whole movement to this cutout's overlap range; keep its timing and holds.
    if (hasJointLimits) {
      const angles = sourceFrames.flatMap((frame) => [...frame.transform.matchAll(/rotate\((-?[0-9.]+)deg\)/g)].map((match) => Number(match[1])));
      const low = Math.min(0, ...angles), high = Math.max(0, ...angles);
      if (low < minimum && low < 0) factor = Math.min(factor, Math.max(0, minimum / low));
      if (high > maximum && high > 0) factor = Math.min(factor, Math.max(0, maximum / high));
    }
    return sourceFrames.map((frame) => ({
      offset: frame.offset,
      // Fade a character as one piece. Independent limb fades inherited from
      // older exit tracks otherwise remove its head before the body leaves.
      opacity: track.joint === 'root' ? frame.opacity : 1,
      transform: track.joint === "root"
        ? absolutePlacement ? frame.transform : safeRootTransform(frame.transform)
        : frame.transform.replace(/rotate\((-?[0-9.]+)deg\)/g, (_, value) => `rotate(${Math.max(hasJointLimits ? minimum : -92, Math.min(hasJointLimits ? maximum : 92, Number(value) * factor))}deg)`),
    }));
  }

  const actionById = {};
  const actionNames = {};
  function usesBothArms(action) {
    return /openArms|clasp|bow|kowtow|carry|push|pull|grapple|shield|double|swordDance|parry|drumBeat|gongRing/.test(action?.pattern || "");
  }
  function actionProgress(value) {
    return Math.pow(Math.max(0, Math.min(1, Number(value || 0))), .7);
  }
  function actionTransform(channel, frame, direction, action) {
    if (channel === "root") return `translateX(${Number(frame.x || 0) * direction}px) translateY(${Number(frame.y || 0)}px) rotate(${Number(frame.r || 0) * direction}deg) scale(${Number(frame.s ?? 1)})`;
    if (channel === "body") return `translateX(${Number(frame.x || 0) * direction}px) translateY(${Number(frame.y || 0)}px) rotate(${Number(frame.r || 0) * direction}deg) scale(${Number(frame.s ?? 1)})`;
    let rotation = Number(frame.r || 0);
    const forceful = /slash|thrust|parry|weapon|sword|shield|punch|kick|grapple|strike|slam/.test(action?.pattern || "");
    if (channel === "rear" && !usesBothArms(action)) rotation = 8 + (rotation - 8) * .3;
    if ((channel === "front" || channel === "rear") && !forceful) rotation = Math.max(-54, Math.min(54, rotation));
    return `rotate(${Math.max(-82, Math.min(82, rotation))}deg)`;
  }
  function actionTarget(actor, channel, animal) {
    if (channel === "root") return actor.root;
    if (channel === "body") return actor.performance;
    if (channel === "front") return actor.front;
    if (channel === "rear") return actor.rear;
    if (animal) return null;
    if (channel === "leftLeg") return actor.ll;
    if (channel === "rightLeg") return actor.rl;
    return null;
  }
  function normalizedMotionFrames(frames) {
    const unique = [];
    frames.sort((left, right) => left.offset - right.offset).forEach((frame) => {
      const previous = unique.at(-1);
      if (previous && Math.abs(previous.offset - frame.offset) < .0001) unique[unique.length - 1] = frame;
      else unique.push(frame);
    });
    if (!unique.length) return unique;
    if (unique[0].offset > 0) unique.unshift({ ...unique[0], offset: 0 });
    if (unique.at(-1).offset < 1) unique.push({ ...unique.at(-1), offset: 1 });
    return unique;
  }
  function poseHoldRatio(action) {
    const pattern = action.pattern || "";
    if (/freeze|shockStill|poseHigh|stance/.test(pattern)) return .52;
    if (/slash|thrust|parry|kick|slam|fall|land|jump|rush|swordDance|strikeDouble|animalRun/.test(pattern)) return .12;
    if (/walk|enter|exit|cross|pace|stagger/.test(pattern)) return .08;
    if (/threeRaise|raise|point|command|refuse|drink|toast|bow|salute|present|receive/.test(pattern)) return .3;
    return .24;
  }
  function sampleRotation(frames, time) {
    if (!frames?.length) return 0;
    const nextIndex = frames.findIndex((frame) => Number(frame.t || 0) >= time);
    if (nextIndex <= 0) return Number(frames[Math.max(0, nextIndex)]?.r || 0);
    if (nextIndex < 0) return Number(frames.at(-1)?.r || 0);
    const left = frames[nextIndex - 1], right = frames[nextIndex];
    const span = Math.max(.0001, Number(right.t || 0) - Number(left.t || 0));
    const ratio = (time - Number(left.t || 0)) / span;
    return Number(left.r || 0) + (Number(right.r || 0) - Number(left.r || 0)) * ratio;
  }
  function secondarySource(action, kind) {
    const channel = kind === "frontElbow" ? "front" : kind === "rearElbow" ? "rear" : kind === "leftKnee" ? "leftLeg" : kind === "rightKnee" ? "rightLeg" : "body";
    if (kind !== "head") return action.motion[channel] || [];
    const times = Array.from(new Set([...(action.motion.body || []), ...(action.motion.root || [])].map((frame) => Number(frame.t || 0)))).sort((left, right) => left - right);
    return times.map((time) => ({ t: time, r: sampleRotation(action.motion.body, time), rootR: sampleRotation(action.motion.root, time) }));
  }
  function secondaryRotation(action, kind, frame) {
    const pattern = action.pattern || "";
    const time = Number(frame.t || 0);
    const rotation = Number(frame.r || 0);
    const energy = Number(action.energy || 2);
    if (kind === "head") {
      if (/look|turnBack|scan|nod|shake|peek|listen|glare/.test(pattern)) return Math.max(-28, Math.min(28, rotation * 1.42 + Number(frame.rootR || 0) * .24));
      return Math.max(-18, Math.min(18, -Number(frame.rootR || 0) * .58 - rotation * .25 + Math.sin(time * Math.PI) * (energy >= 4 ? -3.5 : -1.2)));
    }
    if (kind === "rearElbow" && !usesBothArms(action)) {
      const passive = -rotation * .18 + Math.sin(time * Math.PI * 2) * 4;
      return Math.max(-24, Math.min(24, passive));
    }
    if (kind === "frontElbow" || kind === "rearElbow") {
      const side = kind === "frontElbow" ? 1 : -1;
      if (/draw|slash|thrust|swordDance|parry|strike|weaponRaise|rushBlock|grapple|seize/.test(pattern)) return Math.max(-92, Math.min(92, -rotation * .46 + Math.sin(time * Math.PI * 4) * energy * 5.2 * side));
      if (/raise|threeRaise|drink|toast|point|accuse|command|refuse|beckon|waveAway|present|receive|salute|bow|plead/.test(pattern)) return Math.max(-78, Math.min(78, -rotation * .54 + Math.sin(time * Math.PI * 2) * 12 * side));
      if (/enter|exit|walk|rush|cross|pace|stagger|animalRun/.test(pattern)) return Math.max(-64, Math.min(64, -rotation * .35 + Math.sin(time * Math.PI * 4) * 10 * side));
      return Math.max(-58, Math.min(58, -rotation * .3 + Math.sin(time * Math.PI * 2) * energy * 2.4 * side));
    }
    const side = kind === "leftKnee" ? 1 : -1;
    if (/enter|exit|walk|rush|cross|pace|stagger|approach|retreat|sidestep/.test(pattern)) return Math.max(-68, Math.min(68, -rotation * 1.18 + Math.sin(time * Math.PI * 4) * 14 * side));
    if (/kneel|rise|jump|land|fall|roll|somersault|kick/.test(pattern)) return Math.max(-72, Math.min(72, -rotation * 1.32 + Math.sin(time * Math.PI * 2) * 9 * side));
    return Math.max(-42, Math.min(42, -rotation * .58));
  }
  function rotationMatrix(angle, pivotX, pivotY) {
    const radians = angle * Math.PI / 180, cosine = Math.cos(radians), sine = Math.sin(radians);
    return [cosine, sine, -sine, cosine, pivotX - cosine * pivotX + sine * pivotY, pivotY - sine * pivotX - cosine * pivotY];
  }
  function multiplyMatrix(left, right) {
    return [
      left[0] * right[0] + left[2] * right[1], left[1] * right[0] + left[3] * right[1],
      left[0] * right[2] + left[2] * right[3], left[1] * right[2] + left[3] * right[3],
      left[0] * right[4] + left[2] * right[5] + left[4], left[1] * right[4] + left[3] * right[5] + left[5],
    ];
  }
  function articulatedTransform(target, kind, parentAngle, jointAngle) {
    if (kind === "head") return `rotate(${jointAngle}deg)`;
    if (target.parentElement?.classList.contains("bone")) return `rotate(${jointAngle}deg)`;
    const parentX = Number(target.dataset.parentPivotX), parentY = Number(target.dataset.parentPivotY);
    const pivotX = Number(target.dataset.pivotX), pivotY = Number(target.dataset.pivotY);
    if (![parentX, parentY, pivotX, pivotY].every(Number.isFinite)) return `rotate(${jointAngle}deg)`;
    const matrix = multiplyMatrix(rotationMatrix(parentAngle, parentX, parentY), rotationMatrix(jointAngle, pivotX, pivotY));
    return `matrix(${matrix.map((value) => Math.round(value * 10000) / 10000).join(",")})`;
  }
  function articulatedFrames(segments, kind, target) {
    const frames = [];
    segments.forEach((segment) => {
      const source = secondarySource(segment.action, kind);
      source.forEach((frame, index) => {
        const offset = Math.max(0, Math.min(1, segment.start + actionProgress(frame.t) * (segment.end - segment.start)));
        const weightedFrame = { ...frame, r: Number(frame.r || 0) * Number(segment.strength ?? 1), rootR: Number(frame.rootR || 0) * Number(segment.strength ?? 1) };
        const parentAngle = Math.max(-92, Math.min(92, Number(weightedFrame.r || 0)));
        const pose = { offset, opacity: 1, transform: articulatedTransform(target, kind, parentAngle, secondaryRotation(segment.action, kind, weightedFrame)) };
        frames.push(pose);
        const next = source[index + 1];
        if (next && Number(next.t || 0) - Number(frame.t || 0) > .08) {
          const nextOffset = segment.start + actionProgress(next.t) * (segment.end - segment.start);
          const hold = Math.min(segment.end - .002, offset + (nextOffset - offset) * poseHoldRatio(segment.action));
          if (hold > offset + .002) frames.push({ ...pose, offset: hold });
        }
      });
    });
    return normalizedMotionFrames(frames);
  }
  function codePerformance(scene, active, local) {
    const reserved = new Set();
    actionFramesByActor = new WeakMap();
    clickActionByActor = new WeakMap();
    const phrases = selectPerformancePhrases(scene.performance?.phrases || []);
    const activeByRole = Object.fromEntries(active.map((entry) => [entry.roleId, entry]));
    const segmentsByActor = new Map();
    const addSegment = (entry, phrase, reaction = false) => {
      const actionId = phrase.actionId;
      const action = actionById[actionId];
      if (!entry || !action?.motion) return;
      if (!segmentsByActor.has(entry.actor)) segmentsByActor.set(entry.actor, []);
      const repeat = Math.max(1, Math.min(3, Math.round(Number(phrase.repeat || (/sword|slash|dance/.test(actionId) ? 2 : 1)))));
      const duration = Math.max(450, Math.min(2000, Number(phrase.duration || 900)));
      const strength = Math.max(.3, Math.min(1, Number(phrase.strength || .78)));
      const start = Math.max(.02, Math.min(.88, Number(phrase.at || .28)));
      const span = duration / Math.max(1, scene.duration);
      for (let repetition = 0; repetition < repeat; repetition += 1) {
        const segmentStart = Math.min(.94, start + repetition * span);
        const segmentEnd = Math.min(.98, segmentStart + span);
        segmentsByActor.get(entry.actor).push({ action, start: segmentStart, end: segmentEnd, direction: Number(entry.entry?.flip || 1), reaction, strength });
      }
      if (!clickActionByActor.has(entry.actor)) clickActionByActor.set(entry.actor, { action, repeat, duration, strength, direction: Number(entry.entry?.flip || 1) });
    };
    phrases.forEach((phrase, index) => {
      const actorEntry = activeByRole[phrase.actorRoleId] || active.find((entry) => entry.roleId === scene.speaker) || active[index % Math.max(1, active.length)];
      addSegment(actorEntry, phrase, false);
    });
    segmentsByActor.forEach((segments, actor) => {
      const animal = actor.el.classList.contains("animal");
      const channels = ["root", "body", "front", "rear", "leftLeg", "rightLeg"];
      channels.forEach((channel) => {
        const target = actionTarget(actor, channel, animal);
        if (!target) return;
        const frames = [];
        segments.sort((left, right) => left.start - right.start).forEach((segment) => {
          const channelFrames = segment.action.motion[channel] || [];
          channelFrames.forEach((frame, frameIndex) => {
            const weightedFrame = { ...frame, x: Number(frame.x || 0) * segment.strength, y: Number(frame.y || 0) * segment.strength, r: Number(frame.r || 0) * segment.strength };
            const pose = {
              offset: Math.max(0, Math.min(1, segment.start + actionProgress(frame.t) * (segment.end - segment.start))),
              opacity: channel === "root" ? Number(frame.o ?? 1) : 1,
              transform: actionTransform(channel, weightedFrame, segment.direction, segment.action),
            };
            frames.push(pose);
            const next = channelFrames[frameIndex + 1];
            if (next && Number(next.t || 0) - Number(frame.t || 0) > .08) {
              const nextOffset = segment.start + actionProgress(next.t) * (segment.end - segment.start);
              const hold = Math.min(segment.end - .002, pose.offset + (nextOffset - pose.offset) * poseHoldRatio(segment.action));
              if (hold > pose.offset + .002) frames.push({ ...pose, offset: hold });
            }
          });
        });
        if (frames.length < 2) return;
        const unique = normalizedMotionFrames(frames);
        const actorFrames = actionFramesByActor.get(actor) || {};
        actorFrames[channel] = unique;
        actionFramesByActor.set(actor, actorFrames);
        reserved.add(target);
        runAnimation(target, unique, scene.duration, local, "linear");
      });
      if (!animal) {
        [
          ["frontElbow", actor.rf, actor.ru],
          ["rearElbow", actor.lf, actor.lu],
          ["leftKnee", actor.lk, actor.ll],
          ["rightKnee", actor.rk, actor.rl],
          ["head", actor.head, actor.performance],
        ].forEach(([kind, target, parent]) => {
          if (!target || target === parent) return;
          const frames = articulatedFrames(segments, kind, target);
          if (frames.length < 2) return;
          reserved.add(target);
          runAnimation(target, frames, scene.duration, local, "linear");
        });
      }
    });
    return reserved;
  }

  function replayActorAction(actor) {
    if(DATA.scenes[current]?.visualStaging?.actorPaths?.length&&actor.el.classList.contains('on')) {
      // Replaying one limb track alone would detach its props and fixed holds.
      seek(starts[current],false);setPlaying(true);return;
    }
    const replay = clickActionByActor.get(actor);
    if (replay?.directTracks?.length && actor.el.classList.contains("on")) {
      window.clearTimeout(autoplayTimer);
      actorReplays.get(actor)?.forEach((animation) => animation.cancel());
      const replays = replay.directTracks.map(({ target, frames }) => target.animate(frames, { duration: replay.duration, easing: "linear", fill: "none" }));
      actorReplays.set(actor, replays);
      Promise.allSettled(replays.map((animation) => animation.finished)).then(() => {
        replays.forEach((animation) => animation.cancel());
        if (actorReplays.get(actor) === replays) actorReplays.delete(actor);
      });
      return;
    }
    if (!replay?.action?.motion || !actor.el.classList.contains("on")) return;
    const animal = actor.el.classList.contains("animal");
    const segments = Array.from({ length: replay.repeat }, (_, index) => ({
      action: replay.action,
      start: index / replay.repeat,
      end: (index + 1) / replay.repeat,
      direction: replay.direction,
      reaction: false,
      strength: replay.strength,
    }));
    const duration = replay.duration * replay.repeat;
    const animateNow = (target, frames) => {
      if (!target || frames.length < 2) return;
      const animation = target.animate(frames, { duration, easing: "linear" });
      animations.push(animation);
    };
    ["root", "body", "front", "rear", "leftLeg", "rightLeg"].forEach((channel) => {
      const target = actionTarget(actor, channel, animal);
      if (!target) return;
      const frames = [];
      segments.forEach((segment) => {
        (segment.action.motion[channel] || []).forEach((frame) => {
          const weightedFrame = { ...frame, x: Number(frame.x || 0) * replay.strength, y: Number(frame.y || 0) * replay.strength, r: Number(frame.r || 0) * replay.strength };
          frames.push({
            offset: segment.start + actionProgress(frame.t) * (segment.end - segment.start),
            opacity: channel === "root" ? Number(frame.o ?? 1) : 1,
            transform: actionTransform(channel, weightedFrame, replay.direction, segment.action),
          });
        });
      });
      animateNow(target, normalizedMotionFrames(frames));
    });
    if (!animal) {
      [["frontElbow", actor.rf, actor.ru], ["rearElbow", actor.lf, actor.lu], ["leftKnee", actor.lk, actor.ll], ["rightKnee", actor.rk, actor.rl], ["head", actor.head, actor.performance]].forEach(([kind, target, parent]) => {
        if (!target || target === parent) return;
        animateNow(target, articulatedFrames(segments, kind, target));
      });
    }
  }

  function manifestPropAttachment(actor, attachTo, animal) {
    const manifest = actor.manifest;
    if (!manifest?.parts?.length) return null;
    const name = String(attachTo || "");
    const followsHead = /^(head|mouth)$/.test(name);
    const followsLeftHand = /^(l|lu|lf|rear|left-hand)$/.test(name);
    const followsRightHand = /^(r|ru|rf|front|right-hand)$/.test(name);
    const followsBody = /^(root|body|waist)$/.test(name);
    const anchorNames = followsHead ? (animal ? ["mouth", "head"] : ["head", "mouth"])
      : followsLeftHand ? [name, "left-hand"] : followsRightHand ? [name, "right-hand"]
        : followsBody ? [name, "waist"] : [name];
    for (const anchorName of anchorNames) {
      const anchor = manifest.propAnchors?.find((candidate) => candidate.id === anchorName);
      const target = anchor && actor.partTargets.get(anchor.partId);
      if (target && Number.isFinite(anchor.point?.x) && Number.isFinite(anchor.point?.y)) return { target, point: anchor.point };
    }
    // A missing optional anchor may fall back only to the requested real body part.
    // In particular, a headless animal must never borrow a hand or the whole actor.
    const channels = followsHead ? ["head"] : followsBody ? ["root"]
      : followsLeftHand ? (animal ? ["rear"] : ["lf", "lu"])
        : followsRightHand ? (animal ? ["front"] : ["rf", "ru"]) : [name];
    const part = manifest.parts.find((candidate) => candidate.id === name || candidate.jointId === name)
      || channels.map((channel) => manifest.parts.find((candidate) => candidate.legacyJoint === channel)).find(Boolean);
    const target = part && actor.partTargets.get(part.id);
    return target ? { target, point: part.pivot } : null;
  }

  function attachProp(prop, actor, scene, local) {
    const src = playbackAssetUrl(DATA.propAssets[prop.id]);
    if (!src || !actor) return null;
    const image = document.createElementNS(NS, "image");
    image.setAttribute("href", src);
    image.setAttribute("class", "held-prop");
    const animal = ["rabbit", "tiger", "dragon", "animal"].includes(roleDefs[prop.ownerRoleId]?.rig);
    const isSword = /剑|刀|sword|blade/i.test(`${prop.id} ${prop.name}`);
    const isJade = /玉|玦|璧|斗|jade/i.test(`${prop.id} ${prop.name}`);
    const isShield = /盾|shield/i.test(`${prop.id} ${prop.name}`);
    const base = animal
      ? { x: 400, y: 310, width: 280, height: 280 }
      : /l/.test(prop.attachTo) ? { x: 40, y: 650, width: 280, height: 340 } : /head/.test(prop.attachTo) ? { x: 390, y: 120, width: 250, height: 250 } : { x: 690, y: 650, width: 280, height: 340 };
    const anchor = isSword ? { ...base, x: /l/.test(prop.attachTo) ? -20 : 570, y: 540, width: 620, height: 620 }
      : isJade ? { ...base, y: 710, width: 260, height: 260 }
        : isShield ? { ...base, y: 660, width: 360, height: 360 } : base;
    const attachment = manifestPropAttachment(actor, prop.attachTo, animal);
    if (actor.manifest?.parts?.length && !attachment) return null;
    const grip = prop.grip || (isSword ? { x: .16, y: .18 } : isJade ? { x: .5, y: .52 } : { x: .38, y: .32 });
    const width = anchor.width * prop.scale, height = anchor.height * prop.scale;
    image.setAttribute("x", String(attachment ? attachment.point.x - width * grip.x : anchor.x));
    image.setAttribute("y", String(attachment ? attachment.point.y - height * grip.y : anchor.y));
    image.setAttribute("width", String(width)); image.setAttribute("height", String(height));
    image.dataset.anchorX = String(attachment?.point.x ?? anchor.x + width * grip.x);
    image.dataset.anchorY = String(attachment?.point.y ?? anchor.y + height * grip.y);
    image.setAttribute("preserveAspectRatio", "xMidYMid meet");
    const track = scene.propTracks.find((entry) => entry.propId === prop.id);
    const actionFrames = actionFramesByActor.get(actor);
    const followsRear = /^(l|lu|lf|rear)$/.test(prop.attachTo);
    const followsHead = /^(head|mouth)$/.test(prop.attachTo);
    const handCarrier = followsHead ? actor.head : followsRear ? actor.lf : actor.rf;
    const articulatedCarrier = attachment?.target || (handCarrier?.dataset.articulatedCarrier === "true" ? handCarrier : null);
    (articulatedCarrier || actor.svg).appendChild(image);
    const jointFrames = actionFrames?.[followsHead ? "head" : followsRear ? "rear" : "front"];
    if (articulatedCarrier) {
      image.style.transformOrigin = `${grip.x * 100}% ${grip.y * 100}%`;
      if (Number.isFinite(track?.detachAt)) releaseProp(image, track, scene, local);
      else if (track) runAnimation(image, track.frames, scene.duration, local);
    } else if (jointFrames?.length) {
      image.style.transformOrigin = isSword ? "16% 18%" : isJade ? "50% 52%" : "38% 32%";
      runAnimation(image, jointFrames.map((frame) => ({ offset: frame.offset, opacity: frame.opacity, transform: frame.transform })), scene.duration, local, "linear");
    } else if (track) runAnimation(image, track.frames, scene.duration, local);
    return image;
  }
  function releaseProp(held, track, scene, local) {
    const at = Math.max(0, Math.min(1, track.detachAt));
    const existing = animations.map((animation) => ({ animation, time: animation.currentTime }));
    // Sample the real hand pose at release, so seeking gives the same result as playback.
    existing.forEach(({ animation }) => { animation.currentTime = at * scene.duration; });
    const matrix = held.getScreenCTM();
    const bounds = propLayer.getBoundingClientRect();
    const width = propLayer.clientWidth, height = propLayer.clientHeight;
    existing.forEach(({ animation, time }) => { animation.currentTime = time; });
    if (!matrix || !bounds.width || !bounds.height || !width || !height) return;
    const wrapper = document.createElement("div");
    wrapper.className = "released-prop";
    wrapper.style.cssText = "position:absolute;inset:0;pointer-events:none";
    const mover = document.createElement("div");
    mover.style.cssText = "position:absolute;inset:0;transform-origin:0 0";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.style.cssText = "width:100%;height:100%;overflow:visible";
    const carrier = document.createElementNS(NS, "g");
    const sx = width / bounds.width, sy = height / bounds.height;
    const anchorX = Number(held.dataset.anchorX), anchorY = Number(held.dataset.anchorY);
    const origin = {x:(matrix.a*anchorX+matrix.c*anchorY+matrix.e-bounds.left)*sx, y:(matrix.b*anchorX+matrix.d*anchorY+matrix.f-bounds.top)*sy};
    mover.style.transformOrigin = `${origin.x}px ${origin.y}px`;
    wrapper.dataset.propId = track.propId;
    wrapper.dataset.releaseX = String(origin.x / width * 100);
    wrapper.dataset.releaseY = String(origin.y / height * 100);
    const releaseRotation = Math.atan2(-matrix.c, matrix.d) * 180 / Math.PI;
    wrapper.dataset.releaseRotation = String(releaseRotation);
    carrier.setAttribute("transform", `matrix(${matrix.a*sx} ${matrix.b*sy} ${matrix.c*sx} ${matrix.d*sy} ${(matrix.e-bounds.left)*sx} ${(matrix.f-bounds.top)*sy})`);
    const free = held.cloneNode(true);
    free.classList.remove("held-prop"); free.classList.add("released-prop-image");
    carrier.appendChild(free); svg.appendChild(carrier); mover.appendChild(svg); wrapper.appendChild(mover); propLayer.appendChild(wrapper);
    const before = Math.max(0, at - 0.000001);
    runAnimation(held, [{offset:0,visibility:at ? "visible" : "hidden"},{offset:before,visibility:at ? "visible" : "hidden"},{offset:at,visibility:"hidden"},{offset:1,visibility:"hidden"}], scene.duration, local, "linear");
    runAnimation(wrapper, [{offset:0,visibility:at ? "hidden" : "visible"},{offset:before,visibility:at ? "hidden" : "visible"},{offset:at,visibility:"visible"},{offset:1,visibility:"visible"}], scene.duration, local, "linear");
    const frames = track.stagePath?.length ? [
      {offset:0,transform:"none",opacity:1},
      ...(at ? [{offset:at,transform:"none",opacity:1}] : []),
      ...track.stagePath.map((frame)=>({offset:frame.offset,transform:`translate(${frame.x/100*width-origin.x}px,${frame.y/100*height-origin.y}px) rotate(${frame.rotation-releaseRotation}deg)`,opacity:frame.opacity})),
    ] : track.frames;
    if(track.stagePath?.length && frames.at(-1).offset<1) frames.push({...frames.at(-1),offset:1});
    runAnimation(mover, frames, scene.duration, local, "linear");
  }
  function stageProp(prop, index, scene, local) {
    const image = document.createElement("img");
    image.className = "scene-prop";
    image.src = playbackAssetUrl(DATA.propAssets[prop.id]);
    image.alt = prop.name;
    const seed = [...prop.id].reduce((sum, value) => sum + value.charCodeAt(0), 0);
    const large = /马车|战车|车乘|车辆|舟|船|轿|桌案|屏风|城门/.test(prop.name);
    const width = large ? Math.max(24, Math.min(36, 20 * prop.scale)) : Math.max(5, Math.min(16, 8 * prop.scale));
    image.style.left = `${Math.min(18 + ((seed + index * 19) % 62), 95 - width)}%`;
    image.style.bottom = `${10 + ((seed + index * 7) % 11)}%`;
    image.style.width = `${width}%`;
    propLayer.appendChild(image);
    const track = scene.propTracks.find((entry) => entry.propId === prop.id);
    if (track) runAnimation(image, track.frames, scene.duration, local);
    return image;
  }
  function renderVisualProps(scene, local) {
    for(const track of scene.visualStaging.props) {
      const geometry=DATA.visualPropGeometry.find(prop=>prop.propId===track.propId);
      const src=playbackAssetUrl(DATA.propAssets[track.propId]);
      const source=playbackImages.get(src);
      const width=propLayer.clientWidth, height=propLayer.clientHeight;
      const imageWidth=width*track.size/100, imageHeight=imageWidth*(source?.naturalHeight||1024)/(source?.naturalWidth||1024);
      const wrapper=document.createElement('div');
      wrapper.className='visual-prop'; wrapper.dataset.propId=track.propId;
      wrapper.style.cssText='position:absolute;inset:0;pointer-events:none';
      const svg=document.createElementNS(NS,'svg');
      svg.setAttribute('viewBox',`0 0 ${width} ${height}`); svg.style.cssText='width:100%;height:100%;overflow:visible';
      const carrier=document.createElementNS(NS,'g');
      carrier.style.cssText='transform-origin:0 0;transform-box:view-box';
      const picture=document.createElementNS(NS,'image'); picture.setAttribute('href',src);
      picture.setAttribute('x',String(-geometry.grip.x*imageWidth)); picture.setAttribute('y',String(-geometry.grip.y*imageHeight));
      // A fine backlit rim keeps small leather tools distinct from similarly colored costumes.
      picture.style.filter='drop-shadow(0 1px 0 #efd49b) drop-shadow(0 -1px 0 #efd49b)';
      picture.setAttribute('width',String(imageWidth));picture.setAttribute('height',String(imageHeight));
      const clipEl=document.createElement('div');clipEl.style.cssText='position:absolute;inset:0;pointer-events:none';
      carrier.appendChild(picture);svg.appendChild(carrier);wrapper.appendChild(svg);clipEl.appendChild(wrapper);propLayer.appendChild(clipEl);
      const point=({x,y})=>({x:(x-geometry.grip.x)*imageWidth,y:(y-geometry.grip.y)*imageHeight});
      const anchors=[{id:'grip',point:geometry.grip},{id:'body',point:{x:.5,y:.5}},...geometry.anchors];
      visualPropNodes[track.propId]={el:wrapper,svg,clipEl,clip:track.clip,visualAnchors:new Map(anchors.map(a=>[a.id,{partId:'prop',point:point(a.point)}])),partTargets:new Map([['prop',carrier]])};
      runAnimation(carrier,track.path.map(f=>({offset:f.offset,transform:`translate(${f.x*width/100}px,${f.y*height/100}px) rotate(${f.rotation}deg)`,opacity:f.opacity})),scene.duration,local,'linear');
    }
  }
  function renderProps(scene, active, local) {
    propLayer.replaceChildren();
    heldPropLayer.replaceChildren();
    markLayer.replaceChildren();
    surfaceMarkNodes=[];
    const width=propLayer.clientWidth,height=propLayer.clientHeight;
    markLayer.setAttribute('viewBox',`0 0 ${width} ${height}`);
    for(const mark of scene.visualStaging?.surfaceMarks||[]) {
      const node=document.createElementNS(NS,'path');
      node.dataset.surfaceMark=mark.id;
      node.setAttribute('d',mark.points.map((p,i)=>`${i?'L':'M'}${p.x*width/100} ${p.y*height/100}`).join(' '));
      node.setAttribute('fill','none');node.setAttribute('stroke',mark.color);
      node.setAttribute('stroke-width',String(mark.width*width/100));
      node.setAttribute('stroke-linecap','round');node.setAttribute('stroke-linejoin','round');
      node.setAttribute('pathLength','1');node.style.strokeDasharray='1';
      markLayer.appendChild(node);surfaceMarkNodes.push({mark,node});
    }
    visualPropNodes = {};
    allActors().forEach((actor) => actor.svg.querySelectorAll(".held-prop").forEach((node) => node.remove()));
    propNodes = {};
    if(scene.visualStaging) { renderVisualProps(scene,local); return; }
    scene.props.forEach((id, index) => {
      const prop = propDefs[id];
      if (!prop || !DATA.propAssets[id]) return;
      if (prop.attachTo === "stage" || prop.ownerRoleId === "stage") propNodes[id] = stageProp(prop, index, scene, local);
      else {
        const actor = active.find((entry) => entry.roleId === prop.ownerRoleId)?.actor;
        propNodes[id] = attachProp(prop, actor, scene, local);
      }
    });
  }
  function renderEffects(scene, local) {
    fxLayer.replaceChildren();
    scene.stageEffects.forEach((original,effectIndex) => {
      if(original.kind==='impact')return;
      const correction=scene.visualStaging?.effectOverrides?.find(e=>e.effectIndex===effectIndex);
      const effect={...original,...correction};
      const node = document.createElement("i");
      node.className = `scene-fx fx-${effect.kind}`;
      if (!["rain", "snow", "leaves", "embers"].includes(effect.kind)) {
        node.style.left = `${effect.x}%`; node.style.top = `${effect.y}%`;
      }
      if(correction){node.style.width=`${correction.width}%`;node.style.height=`${correction.height}%`;}
      const wrapper=document.createElement('div');wrapper.style.cssText='position:absolute;inset:0;pointer-events:none';
      if(correction?.clip)wrapper.style.clipPath=`polygon(${correction.clip.map(p=>`${p.x}% ${p.y}%`).join(',')})`;
      wrapper.appendChild(node);fxLayer.appendChild(wrapper);
      const start = Math.max(0, Math.min(1, effect.start));
      const end = Math.max(start + 0.02, Math.min(1, effect.end));
      runAnimation(node, [
        { offset: 0, opacity: 0, transform: "translate(-50%,-50%) scale(.3)" },
        { offset: start, opacity: 0, transform: "translate(-50%,-50%) scale(.3)" },
        { offset: Math.min(end, start + 0.08), opacity: effect.intensity, transform: "translate(-50%,-50%) scale(1)" },
        { offset: end, opacity: 0, transform: "translate(-50%,-50%) scale(1.6)" },
        { offset: 1, opacity: 0, transform: "translate(-50%,-50%) scale(1.6)" },
      ], scene.duration, local, "linear");
    });
  }
  function applyScene(index, local = 0, flash = true) {
    clearActorReplays();
    cancelAnimations();
    const previousScene = DATA.scenes[current];
    current = index;
    const scene = DATA.scenes[index];
    stage.dataset.scene = String(index);
    stage.dataset.act = scene.act;
    stage.dataset.effect = scene.effect;
    backlight.style.background = scene.lighting;
    world.src = playbackAssetUrl(DATA.settingAssets[scene.settingId]);
    const layeredStage = DATA.stageLayers?.[scene.settingId]?.layers;
    const layerNodes = [[worldFar, layeredStage?.far], [worldMid, layeredStage?.mid], [worldForeground, layeredStage?.foreground]];
    world.classList.toggle("is-layered", Boolean(layeredStage));
    layerNodes.forEach(([node, src]) => {
      if (!node) return;
      node.classList.toggle("is-active", Boolean(src));
      if (src) node.src = playbackAssetUrl(src);
      else node.removeAttribute("src");
    });
    allActors().forEach((actor) => { actor.el.classList.remove("on"); actor.el.style.opacity = ""; actor.root.style.transform = ""; actor.performance.style.transform = ""; actor.performance.style.scale = ""; actor.rootFacingTurns=[]; });
    const active = [];
    const counts = {};
    // The director uses actual stage percentages. Enlarging or redistributing
    // actors here breaks its jump paths, scale relationships and dialogue blocking.
    scene.cast.forEach((entry) => {
      const occurrence = counts[entry.roleId] || 0;
      counts[entry.roleId] = occurrence + 1;
      const actor = ensureActor(entry.roleId, occurrence);
      if (!actor) return;
      active.push({ roleId: entry.roleId, actor, entry });
      actor.el.classList.add("on");
      actor.el.title=scene.visualStaging?.actorPaths?.length?'点击重演这一幕':`点击让${roleNames[entry.roleId]}再动一下`;
      actor.el.style.left = `${entry.x}%`;
      const animal = actor.el.classList.contains("animal");
      actor.el.style.bottom = `${Number.isFinite(entry.bottom) ? entry.bottom : animal ? 17 : 4}%`;
      actor.el.style.width = `${entry.size}%`;
      actor.el.style.setProperty("--flip", String(stageFlip(entry)));
    });
    actionFramesByActor = new WeakMap();
    clickActionByActor = new WeakMap();
    const selected = new Map();
    scene.tracks.forEach((track) => {
      active.filter((entry) => entry.roleId === track.roleId).forEach(({ actor }) => {
        motionTargets(actor, track.joint).forEach(({ target, factor }) => {
          const prior = selected.get(target);
          const exact=Boolean(actor.manifest?.parts?.some(p=>p.jointId===track.joint&&p.legacyJoint!==track.joint));
          if (!prior || (exact&&!prior.exact) || (exact===prior.exact&&movementScore(track) * Math.abs(factor) > movementScore(prior.track) * Math.abs(prior.factor))) {
            selected.set(target, { target, track, actor, factor, exact });
          }
        });
      });
    });
    selected.forEach(({ target, track, actor, factor }) => {
      if(track.joint==='root'&&scene.visualStaging?.actorPaths?.some(path=>path.roleId===track.roleId))actor.rootFacingTurns=splitRootFacing(track.frames).turns;
      const frames = motionFrames(track, target, factor, Boolean(scene.visualStaging?.actorPaths?.some(path=>path.roleId===track.roleId)),actor.manifest?.templateId||'');
      runAnimation(target, frames, scene.duration, local, "linear");
      const replay = clickActionByActor.get(actor) || { duration: scene.duration, directTracks: [] };
      replay.directTracks.push({ target, frames });
      clickActionByActor.set(actor, replay);
    });
    renderProps(scene, active, local);
    renderEffects(scene, local);
    runAnimation(camera, cameraFrames(scene.camera), scene.duration, local, scene.camera?.easing);
    caption.classList.add("switch");
    window.setTimeout(() => {
      chapter.textContent = `${actLabels[scene.act] || "正戏"} · ${scene.title} · ${index + 1}/${DATA.scenes.length}`;
      plain.textContent = scene.plain;
      source.textContent = scene.citationKind === "narrative-bridge" ? "" : scene.source;
      source.parentElement.style.display = source.textContent ? "" : "none";
      if (sourceLabel) sourceLabel.textContent = "原文";
      syncPerformance(index, local, true);
      caption.classList.remove("switch");
    }, flash ? 100 : 0);
    [...nav.children].forEach((button, buttonIndex) => button.classList.toggle("active", buttonIndex === index));
    if (flash && index && (previousScene?.settingId !== scene.settingId || scene.transition === "time")) {
      transition.dataset.kind = scene.transition;
      transition.classList.remove("go"); void transition.offsetWidth; transition.classList.add("go");
    }
  }
  function syncPerformance(index, local, force = false) {
    const scene = DATA.scenes[index];
    const ratio = scene.duration ? Math.max(0, Math.min(1, local / scene.duration)) : 0;
    const lines = (scene.beats || []).filter((beat) => typeof beat.line === "string" && beat.line.trim());
    const activeLine = [...lines].reverse().find((beat) => beat.at <= ratio) || lines[0];
    const nextLine = activeLine ? activeLine.line : scene.plain;
    if (plain.textContent !== nextLine) plain.textContent = nextLine;
    const phrases = scene.performance?.phrases || [];
    if (!phrases.length) { kicker.textContent = scene.kicker; return; }
    let phraseIndex = 0;
    for (let cursor = phrases.length - 1; cursor >= 0; cursor -= 1) if (ratio >= phrases[cursor].at) { phraseIndex = cursor; break; }
    const phrase = phrases[phraseIndex];
    const key = `${index}:${phraseIndex}`;
    stage.dataset.action = phrase.actionId || phrase.technique;
    kicker.textContent = scene.kicker;
    if (force || key !== lastPhraseKey) { lastPhraseKey = key; pulsePhrase(phrase); }
  }
  function fitStageView(scene, ratio) {
    // Keep the delivered camera from cropping articulated bodies. Move the
    // whole scene after contact solving so hands, props and surfaces stay aligned.
    // Layout rehearsal keeps its fixed 0–100 coordinate frame.
    if((location.hostname==='shadow-rehearsal.invalid'&&new URLSearchParams(location.search).get('rehearsal')!=='delivery')||!scene.visualStaging)return;
    const actors=allActors().filter(actor=>{
      if(!actor.el.classList.contains('on')||Number(getComputedStyle(actor.root).opacity)<.05)return false;
      const path=scene.visualStaging.actorPaths.find(p=>p.roleId===actor.manifest.roleId);
      const point=path&&sampleStagePath(path.path,ratio);
      return !point||(point.x>=0&&point.x<=100&&point.y>=0&&point.y<=100);
    });
    const bounds=()=>{
      const boxes=actors.map(actor=>actorSkinBounds(actor)).filter(Boolean);
      return boxes.length?{left:Math.min(...boxes.map(b=>b.left)),right:Math.max(...boxes.map(b=>b.right)),top:Math.min(...boxes.map(b=>b.top)),bottom:Math.max(...boxes.map(b=>b.bottom))}:null;
    };
    let box=bounds();if(!box)return;
    const frame=stage.getBoundingClientRect(),margin=4;
    // The decorative border is above the actors. Its inner edge, rather than
    // the outer stage rectangle, is the actual visible aperture.
    const border=stage.querySelector(':scope > .frame');
    if(border){
      const outer=border.getBoundingClientRect(),style=getComputedStyle(border);
      const sx=outer.width/(border.offsetWidth||outer.width),sy=outer.height/(border.offsetHeight||outer.height);
      frame.x=outer.left+(parseFloat(style.borderLeftWidth)||0)*sx;
      frame.y=outer.top+(parseFloat(style.borderTopWidth)||0)*sy;
      frame.width=outer.width-((parseFloat(style.borderLeftWidth)||0)+(parseFloat(style.borderRightWidth)||0))*sx;
      frame.height=outer.height-((parseFloat(style.borderTopWidth)||0)+(parseFloat(style.borderBottomWidth)||0))*sy;
    }
    const scale=Math.min(1,(frame.width-margin*2)/(box.right-box.left),(frame.height-margin*2)/(box.bottom-box.top));
    if(scale<1){camera.style.scale=String(scale);box=bounds();}
    const dx=box.left<frame.left+margin?frame.left+margin-box.left:box.right>frame.right-margin?frame.right-margin-box.right:0;
    const dy=box.top<frame.top+margin?frame.top+margin-box.top:box.bottom>frame.bottom-margin?frame.bottom-margin-box.bottom:0;
    const viewport=stage.getBoundingClientRect();
    if(dx||dy)camera.style.translate=`${dx*stage.clientWidth/viewport.width}px ${dy*stage.clientHeight/viewport.height}px`;
  }
  function render(force = false, flash = true) {
    camera.style.scale="";camera.style.translate="";
    const safe = Math.min(elapsed, total);
    const index = sceneAt(Math.min(safe, Math.max(0, total - 1)));
    if (force || index !== current) applyScene(index, safe - starts[index], flash);
    else syncPerformance(index, safe - starts[index]);
    updateContacts(DATA.scenes[index], safe - starts[index]);
    fitStageView(DATA.scenes[index],(safe-starts[index])/DATA.scenes[index].duration);
    progress.style.width = `${total ? (safe / total) * 100 : 0}%`;
    time.textContent = `${formatTime(safe)} / ${formatTime(total)}`;
  }
  function setPlaying(value) {
    window.clearTimeout(autoplayTimer);
    clearActorReplays();
    if (value) opening.classList.add("off");
    playing = value;
    stage.classList.toggle("playing", value);
    playButton.querySelector("span").textContent = value ? "暂停" : elapsed >= total ? "重播" : "播放";
    playButton.querySelector("svg").innerHTML = value ? '<path d="M8 5h3v14H8ZM15 5h3v14h-3Z"/>' : '<path d="M8 5v14l11-7Z"/>';
    animations.forEach((animation) => value ? animation.play() : animation.pause());
    cancelAnimationFrame(raf);
    if (value) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function tick(now) {
    if (!playing) return;
    elapsed += now - last; last = now;
    if (elapsed >= total) { elapsed = total; render(); setPlaying(false); ending.classList.add("show"); return; }
    render(); raf = requestAnimationFrame(tick);
  }
  function seek(value, flash = false) {
    window.clearTimeout(autoplayTimer);
    elapsed = Math.max(0, Math.min(value, total));
    ending.classList.remove("show");
    render(true, flash);
    playButton.querySelector("span").textContent = playing ? "暂停" : elapsed >= total ? "重播" : "播放";
    if (playing) { last = performance.now(); animations.forEach((animation) => animation.play()); }
  }

  DATA.scenes.forEach((scene, index) => {
    const button = document.createElement("button");
    button.innerHTML = `<b>${String(index + 1).padStart(2, "0")}</b><span>${actLabels[scene.act] || "正戏"} · ${scene.title || scene.nav}</span>`;
    button.onclick = () => seek(starts[index], true);
    nav.appendChild(button);
  });
  playButton.onclick = () => {
    if (elapsed >= total) seek(0);
    setPlaying(!playing);
  };
  $("#replay").onclick = () => { seek(0); setPlaying(true); };
  timeline.onclick = (event) => { const bounds = timeline.getBoundingClientRect(); seek(((event.clientX - bounds.left) / bounds.width) * total); };
  stage.onpointermove = (event) => { const bounds = stage.getBoundingClientRect(); stage.style.setProperty("--px", `${(((event.clientX - bounds.left) / bounds.width - 0.5) * -8)}px`); stage.style.setProperty("--py", `${(((event.clientY - bounds.top) / bounds.height - 0.5) * -5)}px`); };
  const soundButton = $("#sound");
  soundButton.title = "网页合成锣鼓节奏提示，不冒充真实碗碗腔录音";
  async function enablePercussion(audition = false) {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) { soundButton.textContent = "锣鼓：设备不支持"; return false; }
    if (!audioContext || audioContext.state === "closed") {
      audioContext = new AudioEngine(); audioMaster = null; percussionNoise = null;
    }
    ensurePercussionGraph();
    if (audioContext.state !== "running") await audioContext.resume();
    percussionEnabled = audioContext.state === "running";
    soundButton.textContent = percussionEnabled ? "锣鼓：开" : "锣鼓：未解锁";
    if (percussionEnabled && audition) {
      hitClapper(0, 1.15);
      hitSmallGong(.075, .72);
    }
    return percussionEnabled;
  }
  async function disablePercussion() {
    percussionEnabled = false;
    if (audioContext?.state === "running") await audioContext.suspend();
    soundButton.textContent = "锣鼓：关";
  }
  soundButton.onclick = async () => {
    if (percussionEnabled) await disablePercussion();
    else await enablePercussion(true);
  };

  const params = new URLSearchParams(location.search);
  const sceneNumber = params.get("scene")?.trim() ? Number(params.get("scene")) : NaN;
  const at = Math.max(0, Math.min(1, Number(params.get("at")) || 0));
  const preview = Number.isInteger(sceneNumber) && sceneNumber >= 0 && sceneNumber < DATA.scenes.length;
  if(location.hostname==='shadow-rehearsal.invalid') {
  // Layout coordinates belong to the camera plane, not its cropped, zoomed viewport.
  // Rehearse the full plane so the screenshot and measured anchors use one frame.
  if(params.get('rehearsal')!=='delivery'){
    camera.style.setProperty('transform','none','important');
    camera.style.setProperty('inset','0','important');
    camera.style.setProperty('width','100%','important');
    camera.style.setProperty('height','100%','important');
  }
  document.head.insertAdjacentHTML('beforeend','<style>*{transition:none!important}</style>');
  window.shadowRehearsalSeek=async(index,at)=>{
    opening.classList.add('off');
    seek(starts[index]+DATA.scenes[index].duration*at,false);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  };
  window.shadowRehearsalGeometry=()=>{
    const scene=DATA.scenes[current],bounds=actorLayer.getBoundingClientRect();
    const normalized=p=>p&&({x:(p.x-bounds.left)/bounds.width*100,y:(p.y-bounds.top)/bounds.height*100});
    const skinBounds=(actor,within=actor.svg)=>{
      const points=[];
      within.querySelectorAll('.articulated-skin').forEach(skin=>{
        const id=skin.getAttribute('clip-path')?.match(/url\(#([^\)]+)\)/)?.[1];
        const clip=id&&document.getElementById(id), matrix=skin.getScreenCTM();
        if(!clip||!matrix)return;
        [...clip.children].forEach(shape=>{
          const b=shape.getBBox();
          for(const x of [b.x,b.x+b.width])for(const y of [b.y,b.y+b.height])points.push(normalized({x:matrix.a*x+matrix.c*y+matrix.e,y:matrix.b*x+matrix.d*y+matrix.f}));
        });
      });
      return points.length?{left:Math.min(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),right:Math.max(...points.map(p=>p.x)),bottom:Math.max(...points.map(p=>p.y))}:null;
    };
    return {
      coordinateFrame:'full-camera-plane-0-100',
      reaches:allActors().flatMap(actor=>(actor.reachMetrics||[]).map(r=>{
        const point=contactPoint(actor,r.anchor);
        return {...r,roleId:actor.el.dataset.role,errorPixels:Math.hypot(point.x-bounds.left-r.target.x/100*bounds.width,point.y-bounds.top-r.target.y/100*bounds.height)};
      })),
      actors:scene.cast.map(({roleId})=>{const actor=actorPools[roleId].find(a=>a.el.classList.contains('on'));return {roleId,skinBounds:skinBounds(actor),feet:supportFeet(actor).map(f=>({partId:f.lower.id,support:normalized(f.screen),skinBounds:skinBounds(actor,f.lowerEl)})),anchors:Object.fromEntries(['body',...actor.manifest.propAnchors.map(a=>a.id)].map(id=>[id,normalized(contactPoint(actor,id))]))};}),
      props:Object.entries(visualPropNodes).map(([propId,node])=>({propId,anchors:Object.fromEntries([...node.visualAnchors.keys()].map(id=>[id,normalized(contactPoint(node,id))]))})),
      releases:Array.from(document.querySelectorAll('.released-prop')).map(node=>({propId:node.dataset.propId,x:Number(node.dataset.releaseX),y:Number(node.dataset.releaseY),rotation:Number(node.dataset.releaseRotation)})),
    };
  };
  }
  if (preview) elapsed = starts[sceneNumber] + DATA.scenes[sceneNumber].duration * at;
  function showVisibleFallback(error) {
    console.error("shadow runtime fallback", error);
    const scene = DATA.scenes[preview ? sceneNumber : 0];
    world.classList.remove("is-layered");
    world.style.opacity = "1";
    world.src = playbackAssetUrl(DATA.settingAssets[scene.settingId]);
    [worldFar, worldMid, worldForeground].forEach((node) => { if (node) node.classList.remove("is-active"); });
    actorLayer.replaceChildren();
    scene.cast.forEach((entry) => {
      const image = document.createElement("img");
      image.src = playbackAssetUrl(DATA.roleAssets[entry.roleId]);
      image.alt = roleNames[entry.roleId] || entry.roleId;
      image.style.cssText = `position:absolute;z-index:12;left:${entry.x}%;bottom:4%;width:${entry.size}%;height:auto;transform:translateX(-50%) scaleX(${entry.flip});transform-origin:50% 100%;filter:drop-shadow(6px 12px 5px #0008)`;
      actorLayer.appendChild(image);
    });
    chapter.textContent = `${actLabels[scene.act] || "正戏"} · ${scene.title} · ${(preview ? sceneNumber : 0) + 1}/${DATA.scenes.length}`;
    kicker.textContent = scene.kicker;
    plain.textContent = scene.plain;
    source.textContent = scene.citationKind === "narrative-bridge" ? "" : scene.source;
    source.parentElement.style.display = source.textContent ? "" : "none";
    if (sourceLabel) sourceLabel.textContent = "原文";
    opening.classList.add("off");
  }

  const playbackImages = new Map();
  function collectPlaybackImageUrls(value, output) {
    if (typeof value === "string" && /\.(?:png|webp|jpe?g)(?:[?#].*)?$/i.test(value)) { output.add(playbackAssetUrl(value)); return; }
    if (Array.isArray(value)) { value.forEach((item) => collectPlaybackImageUrls(item, output)); return; }
    if (value && typeof value === "object") Object.values(value).forEach((item) => collectPlaybackImageUrls(item, output));
  }
  function decodePlaybackImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      const timeout = window.setTimeout(() => reject(new Error(`皮影素材读取超时：${url}`)), 45_000);
      image.onload = async () => {
        window.clearTimeout(timeout);
        try { if (typeof image.decode === "function") await image.decode(); }
        catch { /* The completed image is still displayable. */ }
        playbackImages.set(url, image);
        resolve();
      };
      image.onerror = () => { window.clearTimeout(timeout); reject(new Error(`皮影素材无法读取：${url}`)); };
      image.src = url;
    });
  }
  async function loadPlaybackImageQueue(queue) {
    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length) {
        const url = queue[cursor++];
        let loaded = false;
        for (let attempt = 0; attempt < 2 && !loaded; attempt += 1) {
          try { await decodePlaybackImage(url); loaded = true; }
          catch (error) { if (attempt === 1) console.warn(error); }
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(6, queue.length) }, worker));
  }
  async function warmPlaybackAssets() {
    const urls = new Set();
    [DATA.roleAssets, DATA.settingAssets, DATA.propAssets, DATA.stageLayers].forEach((value) => collectPlaybackImageUrls(value, urls));
    const initialScene = DATA.scenes[preview ? sceneNumber : 0];
    const critical = new Set();
    collectPlaybackImageUrls(DATA.settingAssets[initialScene.settingId], critical);
    collectPlaybackImageUrls(DATA.stageLayers?.[initialScene.settingId], critical);
    initialScene.cast.forEach((entry) => collectPlaybackImageUrls(DATA.roleAssets[entry.roleId], critical));
    initialScene.props.forEach((id) => collectPlaybackImageUrls(DATA.propAssets[id], critical));
    const criticalTask = loadPlaybackImageQueue([...critical]);
    await Promise.race([criticalTask, new Promise((resolve) => window.setTimeout(resolve, 8_000))]);
    document.documentElement.dataset.playbackAssetsReady = "1";
    const remaining = [...urls].filter((url) => !critical.has(url));
    void criticalTask.then(() => loadPlaybackImageQueue(remaining));
  }

  await warmPlaybackAssets();
  try { render(true, false); safetyLayer.remove(); document.documentElement.dataset.shadowRuntimeReady = "1"; }
  catch (error) { showVisibleFallback(error); }
  window.dispatchEvent(new Event("dianjing:playback-ready"));
  if (preview) opening.classList.add("off"); else window.setTimeout(() => opening.classList.add("off"), 1500);
  // Let the title and entrance finish before consuming the first story beat.
  if (params.get("autoplay") !== "0") autoplayTimer = window.setTimeout(() => setPlaying(true), params.get("entrance") === "1" ? 3400 : preview ? 120 : 2200);
})();

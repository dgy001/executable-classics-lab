const stage = document.querySelector("#stage");
const playButton = document.querySelector("#playButton");
const prevButton = document.querySelector("#prevButton");
const nextButton = document.querySelector("#nextButton");
const timeline = document.querySelector("#timeline");
const progress = document.querySelector("#progress");
const timeLabel = document.querySelector("#timeLabel");
const openingTitle = document.querySelector("#openingTitle");
const storyCard = document.querySelector("#storyCard");
const storyKicker = document.querySelector("#storyKicker");
const storyText = document.querySelector("#storyText");
const storyNarration = document.querySelector("#storyNarration");
const chapterLabel = document.querySelector("#chapterLabel");
const chapterWash = document.querySelector("#chapterWash");
const endTitle = document.querySelector("#endTitle");
const endReplay = document.querySelector("#endReplay");
const soundButton = document.querySelector("#soundButton");
const sceneItems = [...document.querySelectorAll(".scene-item")];

const cast = {
  fan: document.querySelector(".fan-zeng"),
  king: document.querySelector(".xiang-yu"),
  liu: document.querySelector(".liu-bang"),
  dancer: document.querySelector(".xiang-zhuang"),
  zhang: document.querySelector("#zhangLiang"),
  bo: document.querySelector("#xiangBo"),
  kuai: document.querySelector("#fanKuai"),
  cao: document.querySelector("#caoWushang"),
};

const scenes = [
  {
    title: "楔子", duration: 7000, setting: "map",
    kicker: "汉元年 · 前 206 年",
    quote: "天下初定，楚汉未分。",
    narration: "刘邦先入关中，封闭府库，还军霸上；项羽率四十万大军驻鸿门。两营相距，不过四十里。",
    cast: {},
  },
  {
    title: "曹无伤告密", duration: 9000, setting: "camp-night",
    kicker: "鸿门 · 楚军大帐",
    quote: "“沛公欲王关中，使子婴为相。”",
    narration: "左司马曹无伤暗中告密。项羽闻言大怒，令全军饱食，次日击破刘邦军。",
    cast: {
      cao: { x: 24, y: 34, w: 14, flip: 1 },
      king: { x: 50, y: 20, w: 19, flip: -1 },
    },
    action(local) {
      poseSequence(cast.cao, [[0, 1], [.48, 2], [.78, 1]], this.duration, local);
      poseSequence(cast.king, [[0, 1]], this.duration, local);
      move(cast.cao, [pose(0, "translate(-28%,8%) rotate(-6deg)"), pose(.34, "translate(0,0) rotate(5deg)"), pose(.7, "translate(0,0) rotate(5deg)"), pose(1, "translate(-5%,3%) rotate(2deg)")], this.duration, local, "ease-out");
      move(cast.king, [pose(0, "translateY(0) scale(1)"), pose(.52, "translateY(0) scale(1)"), pose(.62, "translateY(-2%) scale(1.035)"), pose(1, "translateY(-2%) scale(1.035)")], this.duration, local, "cubic-bezier(.2,.8,.2,1)");
      part(".king-arm.arm-left", [pose(0, "rotate(0)"), pose(.52, "rotate(0)"), pose(.61, "rotate(11deg)"), pose(1, "rotate(11deg)")], this.duration, local, "steps(4,end)");
      part(".king-arm.arm-right", [pose(0, "rotate(0)"), pose(.52, "rotate(0)"), pose(.61, "rotate(-13deg)"), pose(1, "rotate(-13deg)")], this.duration, local, "steps(4,end)");
      part(".king-head", [pose(0, "rotate(0)"), pose(.5, "rotate(0)"), pose(.59, "rotate(-6deg)"), pose(.66, "rotate(3deg)"), pose(1, "rotate(2deg)")], this.duration, local, "steps(3,end)");
    },
  },
  {
    title: "项伯夜访", duration: 10000, setting: "night-tent",
    kicker: "霸上 · 夜",
    quote: "“毋从俱死也。”",
    narration: "项伯与张良有旧，连夜驰入刘邦军中，劝张良独自逃走。张良不肯抛下刘邦。",
    cast: {
      bo: { x: 22, y: 27, w: 18, flip: 1 },
      zhang: { x: 58, y: 31, w: 15, flip: -1 },
    },
    action(local) {
      poseSequence(cast.bo, [[0, 1], [.3, 2], [.82, 1]], this.duration, local);
      poseSequence(cast.zhang, [[0, 1], [.52, 2], [.82, 1]], this.duration, local);
      move(cast.bo, [pose(0, "translateX(-95%) rotate(-4deg)"), pose(.25, "translateX(0) rotate(2deg)"), pose(.68, "translateX(0) rotate(2deg)"), pose(1, "translateX(6%) rotate(-2deg)")], this.duration, local, "ease-out");
      move(cast.zhang, [pose(0, "translateY(0)"), pose(.56, "translateY(0)"), pose(.68, "translateY(2%) rotate(-5deg)"), pose(1, "translateY(0) rotate(0)")], this.duration, local, "ease-in-out");
    },
  },
  {
    title: "约为婚姻", duration: 10000, setting: "night-tent",
    kicker: "霸上 · 沛公帐中",
    quote: "“谁为大王为此计者？”",
    narration: "张良将军情尽告刘邦。刘邦拉拢项伯，约为儿女亲家。项伯回营说明刘邦有功，请项羽善待。",
    cast: {
      liu: { x: 17, y: 32, w: 15, flip: 1 },
      zhang: { x: 46, y: 32, w: 14, flip: 1 },
      bo: { x: 70, y: 28, w: 17, flip: -1 },
    },
    action(local) {
      poseSequence(cast.zhang, [[0, 2], [.72, 1]], this.duration, local);
      poseSequence(cast.bo, [[0, 2], [.77, 1]], this.duration, local);
      poseSequence(cast.liu, [[0, 1], [.72, 2]], this.duration, local);
      move(cast.liu, [pose(0, "translateX(-10%)"), pose(.28, "translateX(4%) rotate(2deg)"), pose(.62, "translateX(4%) rotate(2deg)"), pose(1, "translateX(0)")], this.duration, local, "ease-in-out");
      move(cast.bo, [pose(0, "translateX(13%)"), pose(.3, "translateX(-4%) rotate(-3deg)"), pose(.7, "translateX(-4%) rotate(-3deg)"), pose(1, "translateX(5%)")], this.duration, local, "ease-in-out");
      part(".liu-arm.right", [pose(0, "rotate(0)"), pose(.24, "rotate(-16deg)"), pose(.5, "rotate(-16deg)"), pose(.66, "rotate(4deg)"), pose(1, "rotate(0)")], this.duration, local, "steps(5,end)");
      part("#liuHead", [pose(0, "rotate(0)"), pose(.18, "rotate(7deg)"), pose(.4, "rotate(-6deg)"), pose(.7, "rotate(8deg)"), pose(1, "rotate(0)")], this.duration, local, "steps(4,end)");
    },
  },
  {
    title: "鸿门谢罪", duration: 10000, setting: "feast",
    kicker: "次日 · 鸿门宴",
    quote: "“臣与将军戮力而攻秦，将军战河北，臣战河南。”",
    narration: "刘邦带百余骑赴鸿门谢罪，归咎小人离间。项羽竟直接说出告密者曹无伤的名字，并留刘邦饮酒。",
    cast: {
      liu: { x: 70, y: 33, w: 14, flip: -1 },
      king: { x: 44, y: 21, w: 18, flip: 1 },
      fan: { x: 20, y: 27, w: 14, flip: 1 },
    },
    action(local) {
      poseSequence(cast.liu, [[0, 2], [.72, 3]], this.duration, local);
      poseSequence(cast.king, [[0, 2]], this.duration, local);
      poseSequence(cast.fan, [[0, 4], [.76, 1]], this.duration, local);
      move(cast.liu, [pose(0, "translateX(34%) rotate(0)"), pose(.24, "translateX(0) rotate(0)"), pose(.46, "translateX(-5%) rotate(-9deg)"), pose(.7, "translateX(-5%) rotate(-9deg)"), pose(1, "translateX(0) rotate(0)")], this.duration, local, "ease-in-out");
      part("#liuHead", [pose(0, "rotate(0)"), pose(.45, "rotate(-7deg)"), pose(.75, "rotate(-7deg)"), pose(1, "rotate(0)")], this.duration, local);
      part(".liu-arm.right", [pose(0, "rotate(0)"), pose(.27, "rotate(-12deg)"), pose(.52, "rotate(-12deg)"), pose(.66, "rotate(3deg)"), pose(1, "rotate(0)")], this.duration, local, "steps(4,end)");
      part(".king-head", [pose(0, "rotate(0)"), pose(.54, "rotate(0)"), pose(.65, "rotate(4deg)"), pose(.83, "rotate(4deg)"), pose(1, "rotate(0)")], this.duration, local, "steps(3,end)");
    },
  },
  {
    title: "三举玉玦", duration: 9000, setting: "feast",
    kicker: "宴中 · 杀机初露",
    quote: "“范增数目项王，举所佩玉玦以示之者三。”",
    narration: "范增屡次以目示意，又三次举起玉玦催促动手。项羽始终沉默，没有回应。",
    cast: {
      fan: { x: 20, y: 27, w: 14, flip: 1 },
      king: { x: 43, y: 21, w: 18, flip: 1 },
      liu: { x: 70, y: 33, w: 14, flip: -1 },
    },
    action(local) {
      poseSequence(cast.fan, [[0, 1], [.16, 2], [.33, 1], [.41, 2], [.58, 1], [.66, 2], [.86, 1]], this.duration, local);
      poseSequence(cast.king, [[0, 2]], this.duration, local);
      poseSequence(cast.liu, [[0, 3]], this.duration, local);
      part("#fanHead", [pose(0, "rotate(0)"), pose(.15, "rotate(9deg)"), pose(.82, "rotate(7deg)"), pose(1, "rotate(0)")], this.duration, local);
      part("#fanArm", [pose(0, "rotate(0)"), pose(.17, "rotate(-36deg)"), pose(.27, "rotate(-36deg)"), pose(.34, "rotate(0)"), pose(.42, "rotate(-36deg)"), pose(.52, "rotate(-36deg)"), pose(.59, "rotate(0)"), pose(.67, "rotate(-39deg)"), pose(.79, "rotate(-39deg)"), pose(.88, "rotate(0)"), pose(1, "rotate(0)")], this.duration, local, "ease-in-out");
      part("#jade", [pose(0, "scale(1)", "drop-shadow(0 0 0 transparent)"), pose(.18, "scale(1.2)", "drop-shadow(0 0 8px #b7dfbd)"), pose(.34, "scale(1)", "drop-shadow(0 0 0 transparent)"), pose(.43, "scale(1.2)", "drop-shadow(0 0 8px #b7dfbd)"), pose(.59, "scale(1)", "drop-shadow(0 0 0 transparent)"), pose(.68, "scale(1.28)", "drop-shadow(0 0 10px #c8efcb)"), pose(.9, "scale(1)", "drop-shadow(0 0 0 transparent)"), pose(1, "scale(1)")], this.duration, local);
      part(".king-head", [pose(0, "rotate(0)"), pose(.25, "rotate(0)"), pose(.38, "rotate(-3deg)"), pose(.55, "rotate(0)"), pose(.72, "rotate(3deg)"), pose(1, "rotate(0)")], this.duration, local, "steps(4,end)");
      part("#liuHead", [pose(0, "rotate(0)"), pose(.18, "rotate(-4deg)"), pose(.52, "rotate(-4deg)"), pose(.7, "rotate(4deg)"), pose(1, "rotate(0)")], this.duration, local, "steps(4,end)");
    },
  },
  {
    title: "项庄舞剑", duration: 11000, setting: "feast",
    kicker: "宴中 · 剑起席前",
    quote: "“今者项庄拔剑舞，其意常在沛公也。”",
    narration: "范增召项庄入帐舞剑，伺机刺杀刘邦。项伯也拔剑起舞，时时以身翼蔽沛公。",
    cast: {
      dancer: { x: 42, y: 34, w: 18, flip: 1, z: 16 },
      bo: { x: 19, y: 29, w: 18, flip: 1, z: 15 },
      liu: { x: 72, y: 34, w: 14, flip: -1 },
      king: { x: 46, y: 21, w: 17, flip: 1 },
    },
    action(local) {
      poseSequence(cast.bo, [[0, 1], [.14, 3], [.92, 2]], this.duration, local);
      poseSequence(cast.dancer, [[0, 1], [.17, 2], [.37, 3], [.57, 4], [.77, 2], [.91, 3]], this.duration, local);
      poseSequence(cast.liu, [[0, 3]], this.duration, local);
      poseSequence(cast.king, [[0, 2]], this.duration, local);
      move(cast.dancer, [pose(0, "translate(-18%,0) rotate(0)"), pose(.18, "translate(0,-2%) rotate(-3deg)"), pose(.38, "translate(22%,-7%) rotate(8deg)"), pose(.58, "translate(45%,0) rotate(-6deg)"), pose(.78, "translate(18%,-8%) rotate(6deg)"), pose(1, "translate(43%,0) rotate(-4deg)")], this.duration, local, "cubic-bezier(.45,.05,.25,1)");
      part("#swordArm", [pose(0, "rotate(0)"), pose(.18, "rotate(-38deg)"), pose(.38, "rotate(30deg)"), pose(.58, "rotate(104deg)"), pose(.78, "rotate(12deg)"), pose(1, "rotate(98deg)")], this.duration, local, "cubic-bezier(.55,.02,.3,1)");
      part("#freeArm", [pose(0, "rotate(0)"), pose(.18, "rotate(35deg)"), pose(.38, "rotate(-25deg)"), pose(.58, "rotate(20deg)"), pose(.78, "rotate(-30deg)"), pose(1, "rotate(18deg)")], this.duration, local);
      move(cast.bo, [pose(0, "translateX(-12%) rotate(-2deg)"), pose(.35, "translateX(30%) rotate(5deg)"), pose(.62, "translateX(56%) rotate(-5deg)"), pose(1, "translateX(35%) rotate(4deg)")], this.duration, local, "ease-in-out");
      move(cast.liu, [pose(0, "translateX(0)"), pose(.42, "translateX(3%)"), pose(.72, "translateX(12%)"), pose(1, "translateX(15%)")], this.duration, local);
      part("#dancerHead", [pose(0, "rotate(0)"), pose(.2, "rotate(-9deg)"), pose(.4, "rotate(12deg)"), pose(.6, "rotate(-8deg)"), pose(.8, "rotate(10deg)"), pose(1, "rotate(-5deg)")], this.duration, local, "steps(5,end)");
      part("#liuHead", [pose(0, "rotate(0)"), pose(.35, "rotate(-8deg)"), pose(.58, "rotate(8deg)"), pose(.78, "rotate(-12deg)"), pose(1, "rotate(-5deg)")], this.duration, local, "steps(5,end)");
    },
  },
  {
    title: "樊哙闯帐", duration: 11000, setting: "feast",
    kicker: "军门之外",
    quote: "“瞋目视项王，头发上指，目眦尽裂。”",
    narration: "张良出帐召来樊哙。樊哙持盾撞倒卫士，披帷直入，怒视项羽。项羽按剑而跽，反赞他为壮士。",
    cast: {
      kuai: { x: 15, y: 25, w: 22, flip: 1, z: 17 },
      king: { x: 49, y: 20, w: 18, flip: -1 },
      liu: { x: 73, y: 34, w: 13, flip: -1 },
    },
    action(local) {
      poseSequence(cast.kuai, [[0, 1], [.34, 2], [.82, 2]], this.duration, local);
      poseSequence(cast.king, [[0, 2], [.31, 3], [.75, 2]], this.duration, local);
      poseSequence(cast.liu, [[0, 3]], this.duration, local);
      move(cast.kuai, [pose(0, "translateX(-130%) rotate(-8deg)"), pose(.23, "translateX(-16%) rotate(5deg)"), pose(.32, "translateX(0) rotate(-2deg)"), pose(.62, "translateX(0) scale(1)"), pose(.72, "translateX(6%) scale(1.06)"), pose(1, "translateX(4%) scale(1.04)")], this.duration, local, "cubic-bezier(.15,.85,.25,1)");
      move(cast.king, [pose(0, "translateY(0)"), pose(.28, "translateY(0)"), pose(.36, "translateY(-5%) scale(1.035)"), pose(1, "translateY(-5%) scale(1.035)")], this.duration, local, "ease-out");
      shakeStage(this.duration, local, .22, .33);
      part(".king-head", [pose(0, "rotate(0)"), pose(.3, "rotate(0)"), pose(.37, "rotate(-9deg)"), pose(.45, "rotate(4deg)"), pose(1, "rotate(2deg)")], this.duration, local, "steps(3,end)");
      part("#liuHead", [pose(0, "rotate(0)"), pose(.28, "rotate(0)"), pose(.36, "rotate(11deg)"), pose(.62, "rotate(11deg)"), pose(1, "rotate(4deg)")], this.duration, local, "steps(3,end)");
    },
  },
  {
    title: "壮士斥羽", duration: 10000, setting: "feast",
    kicker: "宴中 · 卮酒彘肩",
    quote: "“劳苦而功高如此，未有封侯之赏，而听细说，欲诛有功之人。”",
    narration: "樊哙饮尽斗卮酒，拔剑切食生彘肩，当面责问项羽。项羽一时无言，只让他坐下。",
    cast: {
      kuai: { x: 17, y: 25, w: 22, flip: 1, z: 17 },
      king: { x: 50, y: 20, w: 18, flip: -1 },
      fan: { x: 71, y: 29, w: 13, flip: -1 },
    },
    action(local) {
      poseSequence(cast.kuai, [[0, 3], [.38, 2], [.72, 3], [.84, 2]], this.duration, local);
      poseSequence(cast.king, [[0, 3], [.68, 2]], this.duration, local);
      poseSequence(cast.fan, [[0, 4], [.56, 1]], this.duration, local);
      move(cast.kuai, [pose(0, "translateX(0) rotate(0)"), pose(.22, "translateX(9%) rotate(4deg)"), pose(.45, "translateX(2%) rotate(-2deg)"), pose(.66, "translateX(11%) rotate(5deg)"), pose(1, "translateX(5%) rotate(0)")], this.duration, local, "ease-in-out");
      move(cast.king, [pose(0, "translateY(-5%)"), pose(.45, "translateY(-5%)"), pose(.7, "translateY(0) scale(.985)"), pose(1, "translateY(0) scale(.985)")], this.duration, local);
      part("#fanHead", [pose(0, "rotate(0)"), pose(.55, "rotate(0)"), pose(.72, "rotate(-9deg)"), pose(1, "rotate(-9deg)")], this.duration, local);
    },
  },
  {
    title: "间道脱身", duration: 10000, setting: "road",
    kicker: "宴未终 · 芷阳小道",
    quote: "“大行不顾细谨，大礼不辞小让。”",
    narration: "刘邦借口如厕离席，与樊哙等四人抄小路奔回霸上；留下张良，等待估算脱身距离后再入帐辞谢。",
    cast: {
      kuai: { x: 9, y: 27, w: 20, flip: 1 },
      liu: { x: 41, y: 32, w: 15, flip: 1 },
    },
    action(local) {
      poseSequence(cast.kuai, [[0, 1]], this.duration, local);
      poseSequence(cast.liu, [[0, 4]], this.duration, local);
      move(cast.kuai, [pose(0, "translateX(-12%) translateY(2%) rotate(-4deg)"), pose(.25, "translateX(34%) translateY(-3%) rotate(4deg)"), pose(.5, "translateX(76%) translateY(1%) rotate(-4deg)"), pose(.75, "translateX(122%) translateY(-3%) rotate(4deg)"), pose(1, "translateX(174%) translateY(1%) rotate(-3deg)")], this.duration, local, "linear");
      move(cast.liu, [pose(0, "translateX(-18%) translateY(1%) rotate(-3deg)"), pose(.25, "translateX(22%) translateY(-3%) rotate(3deg)"), pose(.5, "translateX(65%) translateY(1%) rotate(-3deg)"), pose(.75, "translateX(108%) translateY(-3%) rotate(3deg)"), pose(1, "translateX(148%) translateY(1%) rotate(-2deg)")], this.duration, local, "linear");
    },
  },
  {
    title: "献璧碎斗", duration: 10000, setting: "feast",
    kicker: "宴后 · 张良留谢",
    quote: "“唉！竖子不足与谋。夺项王天下者必沛公也。”",
    narration: "张良献白璧一双给项羽、玉斗一双给范增。项羽收下；范增拔剑击碎玉斗，断言天下终将归于刘邦。",
    cast: {
      zhang: { x: 20, y: 30, w: 16, flip: 1 },
      king: { x: 47, y: 20, w: 18, flip: -1 },
      fan: { x: 72, y: 28, w: 14, flip: -1 },
    },
    action(local) {
      poseSequence(cast.zhang, [[0, 1], [.25, 3], [.72, 1]], this.duration, local);
      poseSequence(cast.king, [[0, 2], [.44, 4]], this.duration, local);
      poseSequence(cast.fan, [[0, 4], [.64, 3], [.9, 1]], this.duration, local);
      move(cast.zhang, [pose(0, "translateX(-16%)"), pose(.25, "translateX(0) rotate(0)"), pose(.5, "translateX(7%) rotate(9deg)"), pose(.68, "translateX(7%) rotate(9deg)"), pose(1, "translateX(0) rotate(0)")], this.duration, local, "ease-in-out");
      part("#fanArm", [pose(0, "rotate(0)"), pose(.62, "rotate(0)"), pose(.72, "rotate(-58deg)"), pose(.8, "rotate(36deg)"), pose(.88, "rotate(-12deg)"), pose(1, "rotate(0)")], this.duration, local, "cubic-bezier(.3,.1,.2,1)");
      move(cast.fan, [pose(0, "translateY(0)"), pose(.69, "translateY(0)"), pose(.79, "translateY(-4%) rotate(-3deg)"), pose(.87, "translateY(1%) rotate(3deg)"), pose(1, "translateY(0)")], this.duration, local);
      shakeStage(this.duration, local, .77, .89);
    },
  },
  {
    title: "还军诛奸", duration: 10000, setting: "camp-dawn",
    kicker: "霸上 · 天明",
    quote: "“沛公至军，立诛杀曹无伤。”",
    narration: "刘邦平安回营，当即处死泄密的曹无伤。鸿门一宴，项羽失去最后的先机；楚汉胜负的伏笔由此埋下。",
    cast: {
      cao: { x: 21, y: 34, w: 14, flip: 1 },
      liu: { x: 53, y: 29, w: 17, flip: -1 },
    },
    action(local) {
      poseSequence(cast.cao, [[0, 2], [.56, 3]], this.duration, local);
      poseSequence(cast.liu, [[0, 1]], this.duration, local);
      move(cast.cao, [pose(0, "translateY(0) rotate(0)"), pose(.35, "translateY(0) rotate(-5deg)"), pose(.62, "translateY(8%) rotate(-14deg)", null, 1), pose(.82, "translateY(15%) rotate(-20deg)", null, 0), pose(1, "translateY(15%) rotate(-20deg)", null, 0)], this.duration, local, "ease-in");
      move(cast.liu, [pose(0, "translateY(0)"), pose(.6, "translateY(0)"), pose(.75, "translateY(-2%) scale(1.02)"), pose(1, "translateY(-2%) scale(1.02)")], this.duration, local);
      part("#liuHead", [pose(0, "rotate(0)"), pose(.3, "rotate(-7deg)"), pose(.58, "rotate(-7deg)"), pose(.7, "rotate(8deg)"), pose(1, "rotate(3deg)")], this.duration, local, "steps(4,end)");
    },
  },
];

let elapsed = 0;
let playing = false;
let currentScene = -1;
let previousFrame = 0;
let frame = 0;
let actionAnimations = [];
let audioContext = null;
let audioNodes = [];

const totalDuration = scenes.reduce((sum, scene) => sum + scene.duration, 0);
const starts = scenes.map((_, index) => scenes.slice(0, index).reduce((sum, scene) => sum + scene.duration, 0));

function pose(offset, transform, filter, opacity) {
  const framePose = { offset, transform };
  if (filter) framePose.filter = filter;
  if (opacity !== undefined) framePose.opacity = opacity;
  return framePose;
}

function animateElement(element, keyframes, duration, local, easing = "ease-in-out") {
  if (!element) return;
  const animation = element.animate(keyframes, { duration, easing, fill: "both" });
  animation.currentTime = Math.max(0, Math.min(local, duration));
  if (!playing) animation.pause();
  actionAnimations.push(animation);
}

function withFlip(element, keyframes) {
  const flip = Number(element?.dataset.flip || 1);
  return keyframes.map((keyframe) => ({ ...keyframe, transform: `${keyframe.transform || ""} scaleX(${flip})` }));
}

function move(element, keyframes, duration, local, easing) {
  animateElement(element, withFlip(element, keyframes), duration, local, easing);
}

function part(selector, keyframes, duration, local, easing) {
  animateElement(document.querySelector(selector), keyframes, duration, local, easing);
}

function poseSequence(element, sequence, duration, local) {
  if (!element) return;
  const images = [...element.querySelectorAll(".puppet-pose")];
  if (!images.length) return;
  images.forEach((image, imageIndex) => {
    const poseNumber = imageIndex + 1;
    const frames = [];
    sequence.forEach(([offset, activePose], sequenceIndex) => {
      if (sequenceIndex > 0) {
        const previousPose = sequence[sequenceIndex - 1][1];
        frames.push({ offset: Math.max(sequence[sequenceIndex - 1][0], offset - .004), opacity: previousPose === poseNumber ? .96 : 0 });
      }
      frames.push({ offset, opacity: activePose === poseNumber ? .96 : 0 });
    });
    const finalPose = sequence[sequence.length - 1][1];
    if (sequence[sequence.length - 1][0] < 1) frames.push({ offset: 1, opacity: finalPose === poseNumber ? .96 : 0 });
    animateElement(image, frames, duration, local, "linear");
  });
}

function shakeStage(duration, local, from, to) {
  animateElement(stage, [pose(0, "translate(0,0)"), pose(from, "translate(0,0)"), pose(from + .018, "translate(-3px,1px)"), pose(from + .036, "translate(3px,-1px)"), pose(from + .054, "translate(-2px,0)"), pose(to, "translate(0,0)"), pose(1, "translate(0,0)")], duration, local, "linear");
}

function findScene(time) {
  for (let index = scenes.length - 1; index >= 0; index -= 1) {
    if (time >= starts[index]) return index;
  }
  return 0;
}

function clearActions() {
  actionAnimations.forEach((animation) => animation.cancel());
  actionAnimations = [];
  stage.getAnimations().forEach((animation) => {
    if (!animation.animationName) animation.cancel();
  });
}

function setCast(sceneCast) {
  Object.values(cast).forEach((element) => {
    element.classList.remove("onstage");
    element.style.removeProperty("--x");
    element.style.removeProperty("--y");
    element.style.removeProperty("--w");
    element.style.zIndex = "";
    element.style.transform = "";
    element.querySelectorAll(".puppet-pose").forEach((image, index) => image.classList.toggle("is-active", index === 0));
  });

  Object.entries(sceneCast).forEach(([key, placement]) => {
    const element = cast[key];
    element.classList.add("onstage");
    element.style.setProperty("--x", `${placement.x}%`);
    element.style.setProperty("--y", `${placement.y}%`);
    element.style.setProperty("--w", `${placement.w}%`);
    element.style.zIndex = placement.z || "";
    element.dataset.flip = placement.flip || 1;
    element.style.transform = `scaleX(${placement.flip || 1})`;
  });
}

function playTransition(previousSetting, nextSetting) {
  let transition = "curtain-transition";
  if (previousSetting === nextSetting) transition = "light-transition";
  if (nextSetting === "road" || previousSetting === "road") transition = "sweep-transition";
  chapterWash.className = "chapter-wash";
  void chapterWash.offsetWidth;
  chapterWash.classList.add(transition);
}

function applyScene(index, local = 0, flash = true) {
  const previousSetting = currentScene >= 0 ? scenes[currentScene].setting : null;
  clearActions();
  currentScene = index;
  const scene = scenes[index];
  stage.dataset.setting = scene.setting;
  stage.dataset.scene = String(index);
  setCast(scene.cast);

  storyCard.classList.remove("is-visible");
  storyKicker.textContent = scene.kicker;
  storyText.textContent = scene.quote;
  storyNarration.textContent = scene.narration;
  window.setTimeout(() => storyCard.classList.add("is-visible"), 150);

  chapterLabel.textContent = `${scene.title} · 第 ${index + 1}/12 幕`;
  sceneItems.forEach((item, itemIndex) => item.classList.toggle("is-active", itemIndex === index));
  sceneItems[index]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  if (flash && index > 0) playTransition(previousSetting, scene.setting);
  if (flash) playSoundCue(index);
  scene.action?.call(scene, local);
}

function formatTime(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${String(minutes).padStart(2, "0")}:${seconds}`;
}

function render(force = false, flash = true) {
  const safeElapsed = Math.max(0, Math.min(elapsed, totalDuration));
  const index = findScene(Math.min(safeElapsed, totalDuration - 1));
  const local = safeElapsed - starts[index];
  if (index !== currentScene || force) applyScene(index, local, flash);
  progress.style.width = `${(safeElapsed / totalDuration) * 100}%`;
  timeline.setAttribute("aria-valuenow", String(Math.round(safeElapsed / 1000)));
  timeLabel.textContent = `${formatTime(safeElapsed)} / ${formatTime(totalDuration)}`;
}

function setPlayState(nextPlaying) {
  playing = nextPlaying;
  stage.classList.toggle("is-playing", playing);
  const icon = playButton.querySelector(".play-icon");
  if (playing) {
    icon.innerHTML = '<path d="M8 5h3v14H8ZM15 5h3v14h-3Z" />';
    playButton.querySelector("span").textContent = "暂停";
    actionAnimations.forEach((animation) => animation.play());
    previousFrame = performance.now();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  } else {
    icon.innerHTML = '<path d="M8 5v14l11-7Z" />';
    playButton.querySelector("span").textContent = elapsed >= totalDuration ? "重播" : "播放";
    actionAnimations.forEach((animation) => animation.pause());
    cancelAnimationFrame(frame);
  }
}

function tick(now) {
  if (!playing) return;
  elapsed += now - previousFrame;
  previousFrame = now;

  if (elapsed >= totalDuration) {
    elapsed = totalDuration;
    render();
    setPlayState(false);
    endTitle.classList.add("is-visible");
    stage.dataset.setting = "ending";
    return;
  }

  render();
  frame = requestAnimationFrame(tick);
}

function seek(time, shouldFlash = false) {
  elapsed = Math.max(0, Math.min(time, totalDuration));
  endTitle.classList.remove("is-visible");
  render(true, shouldFlash);
  if (playing) {
    previousFrame = performance.now();
    actionAnimations.forEach((animation) => animation.play());
  }
}

function togglePlay() {
  if (elapsed >= totalDuration) seek(0);
  endTitle.classList.remove("is-visible");
  setPlayState(!playing);
}

function startAmbientSound() {
  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const master = audioContext.createGain();
  master.gain.value = 0.048;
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
  lowpass.frequency.value = 280;
  const noiseGain = audioContext.createGain();
  noiseGain.gain.value = .16;
  noise.connect(lowpass).connect(noiseGain).connect(master);
  noise.start();
  const drone = audioContext.createOscillator();
  const droneGain = audioContext.createGain();
  drone.type = "sine";
  drone.frequency.value = 55;
  droneGain.gain.value = .12;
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

function playSoundCue(index) {
  if (!audioContext) return;
  const now = audioContext.currentTime;
  const gain = audioContext.createGain();
  const oscillator = audioContext.createOscillator();
  const isSword = index === 6 || index === 10;
  const isImpact = index === 7 || index === 11;
  oscillator.type = isSword ? "triangle" : "sine";
  oscillator.frequency.setValueAtTime(isSword ? 760 : (isImpact ? 82 : 126), now);
  oscillator.frequency.exponentialRampToValueAtTime(isSword ? 180 : 48, now + (isSword ? .24 : .42));
  gain.gain.setValueAtTime(.0001, now);
  gain.gain.exponentialRampToValueAtTime(isSword ? .035 : .055, now + .018);
  gain.gain.exponentialRampToValueAtTime(.0001, now + (isSword ? .28 : .48));
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + .52);
}

playButton.addEventListener("click", togglePlay);
prevButton.addEventListener("click", () => seek(starts[Math.max(0, currentScene - 1)], true));
nextButton.addEventListener("click", () => seek(starts[Math.min(scenes.length - 1, currentScene + 1)], true));
endReplay.addEventListener("click", () => { seek(0); setPlayState(true); });

timeline.addEventListener("click", (event) => {
  const bounds = timeline.getBoundingClientRect();
  seek(((event.clientX - bounds.left) / bounds.width) * totalDuration);
});

sceneItems.forEach((item, index) => item.addEventListener("click", () => seek(starts[index], true)));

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

window.addEventListener("keydown", (event) => {
  if (event.code === "Space") { event.preventDefault(); togglePlay(); }
  if (event.code === "ArrowRight") seek(starts[Math.min(scenes.length - 1, currentScene + 1)], true);
  if (event.code === "ArrowLeft") seek(starts[Math.max(0, currentScene - 1)], true);
});

stage.addEventListener("pointermove", (event) => {
  const bounds = stage.getBoundingClientRect();
  const x = ((event.clientX - bounds.left) / bounds.width - .5) * 10;
  const y = ((event.clientY - bounds.top) / bounds.height - .5) * 7;
  stage.style.setProperty("--parallax-x", `${x.toFixed(2)}px`);
  stage.style.setProperty("--parallax-y", `${y.toFixed(2)}px`);
});

stage.addEventListener("pointerleave", () => {
  stage.style.setProperty("--parallax-x", "0px");
  stage.style.setProperty("--parallax-y", "0px");
});

window.addEventListener("load", () => {
  const params = new URLSearchParams(window.location.search);
  const requestedScene = Number.parseInt(params.get("scene"), 10);
  const hasRequestedScene = Number.isInteger(requestedScene) && requestedScene >= 0 && requestedScene < scenes.length;
  const requestedProgress = Math.max(0, Math.min(1, Number.parseFloat(params.get("at")) || 0));
  if (hasRequestedScene) elapsed = starts[requestedScene] + scenes[requestedScene].duration * requestedProgress;
  render(true, false);
  if (hasRequestedScene) openingTitle.classList.add("is-hidden");
  else window.setTimeout(() => openingTitle.classList.add("is-hidden"), 2200);
  window.setTimeout(() => {
    storyCard.classList.add("is-visible");
    if (params.get("autoplay") !== "0") setPlayState(true);
  }, hasRequestedScene ? 120 : 2450);
});

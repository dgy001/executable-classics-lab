import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = resolve(projectRoot, "shadow-action-library.json");
const compiledPath = resolve(projectRoot, "shadow-action-library.compiled.json");
const cachePath = resolve(projectRoot, ".cache/shadow/action-library-v1.json");

const round = (value) => Math.round(value * 1000) / 1000;
const seedOf = (value) => [...value].reduce((total, character, index) => (total + character.charCodeAt(0) * (index + 11)) % 104729, 0);
const varied = (value, seed, slot, amount = 0.08) => round(value * (1 + ((((seed >> (slot % 13)) % 17) - 8) / 8) * amount));
const frame = (t, values = {}) => ({ t: round(t), ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, typeof value === "number" ? round(value) : value])) });
const limb = (...pairs) => pairs.map(([t, r]) => frame(t, { r }));
const root = (...values) => values.map(([t, x, y = 0, r = 0, s = 1, o = 1]) => frame(t, { x, y, r, s, o }));
const body = (...values) => values.map(([t, r = 0, x = 0, y = 0, s = 1]) => frame(t, { r, x, y, s }));
const neutral = () => ({
  root: root([0, 0], [1, 0]),
  body: body([0], [1]),
  front: limb([0, -8], [1, -8]), rear: limb([0, 8], [1, 8]),
  leftLeg: limb([0, 0], [1, 0]), rightLeg: limb([0, 0], [1, 0]),
});

function scoreFor(action) {
  const seed = seedOf(action.id);
  const energy = action.energy || 3;
  const amp = (value, slot = 0) => varied(value * (0.78 + energy * 0.075), seed, slot, 0.07);
  const score = neutral();
  const set = (channel, values) => { score[channel] = values; };
  const p = action.pattern;

  if (p === "idle") {
    set("body", body([0, 0, 0, 0, 1], [.22, 1, 0, -3, 1.012], [.48, -1, 0, 0, .995], [.73, 1, 0, -2, 1.01], [1, 0, 0, 0, 1]));
    set("front", limb([0, -8], [.34, -11], [.68, -7], [1, -8]));
  } else if (p === "sway") {
    set("root", root([0, -3, 0, -1], [.24, 5, -3, 2], [.52, -6, 1, -2], [.78, 4, -2, 1], [1, 0]));
    set("front", limb([0, -10], [.25, -18], [.55, -6], [.8, -15], [1, -10]));
    set("rear", limb([0, 8], [.25, 15], [.55, 4], [.8, 13], [1, 8]));
  } else if (/ready|stanceOpen|stanceClosed|block|poseHigh|weary|hide|freeze|freezeOpposed/.test(p)) {
    const guarded = /block|Closed|hide|weary/.test(p);
    const high = /High|Open|freezeOpposed/.test(p);
    set("root", root([0, amp(-18, 1), 5, guarded ? -4 : 3, .98], [.18, 0, high ? -9 : 3, high ? 5 : -3, 1.03], [.72, amp(high ? 13 : -5, 2), high ? -8 : 5, high ? 6 : -5, 1.02], [1, amp(high ? 13 : -5, 2), high ? -8 : 5, high ? 6 : -5, 1.02]));
    set("front", limb([0, -8], [.2, amp(guarded ? -68 : -52, 3)], [.78, amp(high ? -72 : -44, 4)], [1, amp(high ? -72 : -44, 4)]));
    set("rear", limb([0, 8], [.24, amp(guarded ? 52 : 36, 5)], [.78, amp(high ? 48 : 26, 6)], [1, amp(high ? 48 : 26, 6)]));
    set("leftLeg", limb([0, 0], [.28, guarded ? -12 : 10], [1, guarded ? -12 : 10]));
    set("rightLeg", limb([0, 0], [.28, guarded ? 10 : -9], [1, guarded ? 10 : -9]));
  } else if (/look|turnBack|scan|nod|shake|peek|listen|glare/.test(p)) {
    const sweep = p === "scan" || p === "shake";
    const nods = p === "nodThree" ? 3 : p === "nod" ? 1 : 0;
    const times = nods ? (nods === 3 ? [[0, 0], [.15, 9], [.28, -3], [.42, 10], [.55, -2], [.69, 11], [.82, 0], [1, 0]] : [[0, 0], [.3, 9], [.52, -3], [1, 0]]) : sweep ? [[0, -5], [.22, 8], [.43, -8], [.65, 10], [.84, -3], [1, 0]] : [[0, 0], [.2, p === "lookUp" ? -10 : p === "lookDown" ? 10 : p === "turnBack" ? 14 : -7], [.7, p === "turnBack" ? 11 : -5], [1, 0]];
    set("body", times.map(([t, r], index) => frame(t, { r: amp(r, index), x: p === "peek" ? amp(index % 2 ? 9 : -3, index + 2) : 0, y: p === "lookUp" ? -5 : p === "lookDown" ? 5 : 0, s: 1 })));
    set("root", root([0, p === "peek" ? -24 : 0], [.25, p === "peek" ? 18 : 0, p === "glare" ? -5 : 0, p === "glare" ? 5 : 0], [.75, p === "turnBack" ? -18 : p === "glare" ? 20 : 0], [1, 0]));
    set("front", limb([0, -8], [.28, p === "listen" ? -46 : p === "glare" ? -58 : -14], [.72, p === "listen" ? -42 : p === "glare" ? -64 : -10], [1, -8]));
  } else if (/enter|exit|walk|approach|retreat|sidestep|circle|cross|stop|rush|creep|stagger|pace/.test(p)) {
    const exit = /^exit/.test(p);
    const fast = /Fast|rush/.test(p);
    const backwards = p === "retreat" || exit;
    const distance = fast ? 330 : /cross/.test(p) ? 270 : /approach|enter|exit/.test(p) ? 190 : 110;
    const from = /^enter/.test(p) || p === "creep" || p === "rush" ? -distance : 0;
    const to = exit ? distance : backwards ? -distance * .65 : distance;
    const bounce = p === "walkHeavy" ? 10 : p === "walkLight" || p === "creep" ? 3 : 7;
    set("root", root([0, from, 0, 0, fast ? .9 : .97, /^enter/.test(p) || p === "rush" ? 0 : 1], [.08, from * .82, -bounce, -3, .98, 1], [.27, from * .35 + to * .16, bounce, 3], [.48, to * .48, -bounce, -2], [.7, to * .78, bounce * .5, 2], [.88, to, 0, p === "stop" ? -7 : 0, 1.02, 1], [1, to, 0, 0, 1, exit ? 0 : 1]));
    const arm = p === "creep" ? 24 : p === "stagger" || p === "pace" ? 42 : fast ? 68 : 48;
    set("front", limb([0, -8], [.13, -arm], [.31, arm * .55], [.5, -arm * .9], [.69, arm * .6], [.88, -18], [1, -8]));
    set("rear", limb([0, 8], [.13, arm * .65], [.31, -arm * .55], [.5, arm * .75], [.69, -arm * .6], [.88, 15], [1, 8]));
    set("leftLeg", limb([0, 0], [.18, 16], [.42, -14], [.66, 15], [.88, 0], [1, 0]));
    set("rightLeg", limb([0, 0], [.18, -15], [.42, 16], [.66, -14], [.88, 0], [1, 0]));
  } else if (/jump|land|kneel|rise|fall|roll|somersault|throw|vanish|fly/.test(p)) {
    if (p === "kneel" || p === "rise") {
      const down = p === "kneel";
      set("root", root([0, down ? 0 : 10, down ? 0 : 66, down ? 0 : 11, down ? 1 : .84], [.22, 5, down ? 20 : 48, down ? 5 : 9, .94], [.55, 12, down ? 68 : 12, down ? 12 : 2, down ? .84 : .99], [1, 12, down ? 68 : 0, down ? 12 : 0, down ? .84 : 1]));
      set("leftLeg", limb([0, 0], [.35, down ? 46 : 38], [.7, down ? 62 : 12], [1, down ? 62 : 0]));
      set("rightLeg", limb([0, 0], [.35, down ? -38 : -30], [.7, down ? -54 : -10], [1, down ? -54 : 0]));
    } else {
      const flip = /roll|somersault|throw|vanish/.test(p);
      const falling = /fall|throw|land/.test(p);
      set("root", root([0, 0, 0, 0, 1, 1], [.16, amp(falling ? -20 : 24, 1), falling ? -14 : -32, falling ? -8 : 7, 1.03, 1], [.42, amp(falling ? 64 : 92, 2), falling ? 42 : -92, flip ? 148 : falling ? 54 : 18, .96, 1], [.68, amp(falling ? 112 : 154, 3), falling ? 105 : -38, flip ? 282 : falling ? 82 : -8, .9, 1], [.86, amp(falling ? 138 : 185, 4), falling ? 122 : 0, flip ? 360 : falling ? 88 : 0, .92, p === "vanish" ? .3 : 1], [1, amp(falling ? 138 : 210, 5), falling ? 122 : 0, flip ? 360 : falling ? 88 : 0, .92, p === "vanish" || p === "fly" ? 0 : 1]));
      set("front", limb([0, -8], [.2, -72], [.48, 58], [.72, -54], [1, -8]));
      set("rear", limb([0, 8], [.2, 64], [.48, -52], [.72, 48], [1, 8]));
    }
  } else if (/bow|kowtow|salute|plead|heart|shame/.test(p)) {
    const deep = /Deep|kowtow|plead|shame/.test(p);
    set("root", root([0, -18, 0, -2], [.18, 0, 0, 0], [.38, 8, deep ? 55 : 28, deep ? 16 : 9, deep ? .9 : .96], [.68, 8, deep ? 55 : 28, deep ? 16 : 9, deep ? .9 : .96], [.86, 4, 8, 2], [1, 4, 8, 2]));
    set("front", limb([0, -8], [.24, deep ? -68 : -52], [.7, deep ? -64 : -48], [1, -22]));
    set("rear", limb([0, 8], [.24, deep ? 48 : 34], [.7, deep ? 44 : 30], [1, 16]));
  } else if (/point|accuse|beckon|waveAway|openArms|whisper|argue|command|refuse|invite|dismiss|clasp|present|receive/.test(p)) {
    const hard = /accuse|command|dismiss|refuse|argue/.test(p);
    const both = /openArms|argue|clasp|present/.test(p);
    const angle = p === "beckon" ? -62 : p === "waveAway" ? -78 : p === "receive" ? -44 : hard ? -84 : -58;
    set("root", root([0, -20, 0, -2], [.16, 0, -4, 2], [.36, hard ? 34 : 15, -7, hard ? 7 : 3], [.56, hard ? 7 : 22, 1, hard ? -3 : 2], [.76, hard ? 38 : 18, -5, hard ? 8 : 3], [1, hard ? 24 : 14, 0, hard ? 4 : 2]));
    set("front", limb([0, -8], [.2, angle], [.38, p === "beckon" ? -28 : angle + 18], [.56, angle - (hard ? 4 : 0)], [.74, p === "waveAway" ? 20 : angle + 14], [1, -18]));
    set("rear", limb([0, 8], [.24, both ? 58 : p === "whisper" ? 42 : 20], [.48, both ? 34 : 14], [.72, both ? 62 : 18], [1, 12]));
  } else if (/surprise|recoil|anger|slam|grief|weep|laugh|smile|hesitate|think|plot|doubt|resolve|celebrate|shockStill|cower|staggerHit/.test(p)) {
    const back = /surprise|recoil|doubt|cower|staggerHit/.test(p);
    const up = /anger|laugh|resolve|celebrate/.test(p);
    const down = /grief|weep|think/.test(p);
    set("root", root([0, 0, 0, 0], [.18, amp(back ? -58 : up ? 28 : -12, 1), up ? -18 : down ? 20 : 6, back ? -8 : up ? 8 : -3, up ? 1.06 : .97], [.38, amp(back ? -92 : up ? 44 : 8, 2), up ? -10 : down ? 38 : 4, back ? -12 : up ? 11 : 4, up ? 1.08 : .94], [.58, amp(back ? -45 : up ? 14 : -5, 3), down ? 28 : 0, back ? -5 : up ? 4 : -2, 1], [.8, amp(back ? -68 : up ? 35 : 4, 4), up ? -8 : down ? 24 : 2, back ? -8 : up ? 7 : 1, 1.03], [1, amp(back ? -48 : up ? 26 : 0, 5), up ? -6 : down ? 18 : 0, back ? -6 : up ? 5 : 0, 1]));
    const hand = /weep|think/.test(p) ? -76 : /anger|slam|celebrate/.test(p) ? -88 : -62;
    set("front", limb([0, -8], [.2, hand], [.38, p === "slam" ? 54 : hand + 16], [.56, hand], [.76, p === "laugh" ? 58 : hand + 22], [1, -20]));
    set("rear", limb([0, 8], [.22, up ? 70 : back ? 48 : 36], [.48, up ? 42 : -20], [.7, up ? 74 : back ? 52 : 30], [1, 16]));
  } else if (/drink|pour|toast|raise|threeRaise|hideObject|openScroll|read|write|seal|carry|push|pull|workSwing|drumBeat|gongBeat|weaponRaise/.test(p)) {
    if (p === "threeRaise") {
      set("front", limb([0, -8], [.1, -74], [.2, -74], [.29, -8], [.39, -80], [.49, -80], [.58, -8], [.68, -86], [.79, -86], [.89, -20], [1, -20]));
      set("root", root([0, -18], [.12, 0, -5], [.28, 9], [.42, 0, -7], [.58, 10], [.72, 2, -9], [.88, 16], [1, 16]));
    } else {
      const repeated = /write|workSwing|drumBeat|gongBeat|pour/.test(p);
      const raise = /drink|toast|raise|carry|weaponRaise/.test(p);
      set("root", root([0, -16], [.15, 0, -5, 2], [.34, 18, raise ? -12 : 2, raise ? 5 : 1], [.52, 4, 2, -2], [.7, 22, raise ? -8 : 0, 4], [.86, 10, 0], [1, 10, 0]));
      set("front", repeated ? limb([0, -8], [.16, -78], [.32, 42], [.48, -82], [.64, 48], [.8, -54], [1, -18]) : limb([0, -8], [.22, raise ? -76 : -56], [.48, raise ? -68 : -38], [.72, raise ? -82 : -62], [1, -18]));
      set("rear", limb([0, 8], [.24, /present|carry|openScroll/.test(p) ? 58 : 28], [.52, /present|carry|openScroll/.test(p) ? 42 : 18], [.76, 34], [1, 12]));
    }
  } else if (/draw|slash|thrust|swordDance|parry|strike|kick|rushBlock|grapple|seize|victory/.test(p)) {
    const dance = p === "swordDance";
    const thrust = /thrust|rushBlock/.test(p);
    const double = p === "strikeDouble";
    set("root", dance ? root([0, -72, 0, -5], [.14, 0, -12, 5], [.3, 72, 1, 10], [.45, -32, -8, -7], [.6, 84, 0, 11], [.75, 6, -10, -3], [.9, 48, 0, 5], [1, 42, 0, 4]) : root([0, -28], [.18, 0, -8, 4], [.32, thrust ? 96 : 62, -14, thrust ? 12 : 8], [.46, 18, 3, -3], [.62, double ? 94 : 68, -8, 10], [.78, 12, 1, -2], [1, 20, 0, 1]));
    set("front", dance ? limb([0, -18], [.15, -84], [.29, 62], [.44, -78], [.58, 68], [.73, -74], [.88, -28], [1, -22]) : limb([0, -8], [.18, /draw/.test(p) ? 42 : -86], [.33, thrust ? 68 : 54], [.48, double ? -88 : -46], [.63, double ? 58 : -82], [.8, -24], [1, -18]));
    set("rear", limb([0, 8], [.2, dance ? 58 : /parry|block/.test(p) ? 72 : 42], [.4, dance ? -52 : 18], [.6, dance ? 54 : 48], [.8, dance ? -36 : 24], [1, 14]));
    if (p === "kick") {
      set("leftLeg", limb([0, 0], [.28, -18], [.46, 68], [.66, 22], [1, 0]));
      set("rightLeg", limb([0, 0], [.28, 16], [.46, -34], [.66, -12], [1, 0]));
    }
  } else if (/animal|fly|circle/.test(p)) {
    const crash = p === "animalCrash";
    const leap = /Leap|Pounce|Rear/.test(p);
    const runFast = p === "animalRun";
    set("root", root([0, runFast ? -160 : -28, 0, 0, .96, runFast ? 0 : 1], [.12, runFast ? -112 : 0, leap ? -18 : -7, -4, 1.02, 1], [.28, runFast ? -36 : 52, leap ? -68 : 8, leap ? 10 : 4, 1.06], [.46, runFast ? 48 : 86, crash ? 34 : leap ? -32 : -6, crash ? 38 : leap ? 7 : -3, crash ? .92 : 1.02], [.64, runFast ? 126 : crash ? 118 : 42, crash ? 92 : 5, crash ? 76 : -2, crash ? .84 : 1], [.82, runFast ? 196 : crash ? 120 : 68, crash ? 98 : 0, crash ? 82 : 2, crash ? .82 : 1], [1, runFast ? 238 : crash ? 120 : 54, crash ? 98 : 0, crash ? 82 : 0, crash ? .82 : 1, 1]));
    set("front", limb([0, 0], [.14, -52], [.3, 48], [.47, -62], [.64, 54], [.82, -20], [1, 0]));
    set("rear", limb([0, 0], [.14, 48], [.3, -56], [.47, 52], [.64, -48], [.82, 18], [1, 0]));
    set("body", body([0, 0], [.25, p === "animalRoar" ? -14 : 4, 0, leap ? -9 : 0, 1.02], [.55, p === "animalTail" ? 9 : crash ? 18 : -3], [.8, p === "animalRoar" ? -10 : 2], [1, 0]));
  } else {
    set("root", root([0, -18], [.16, 0, -5, 2], [.34, amp(36, 1), -8, 5], [.52, amp(5, 2), 2, -2], [.7, amp(42, 3), -6, 6], [.86, amp(15, 4)], [1, amp(15, 4)]));
    set("front", limb([0, -8], [.2, amp(-58, 5)], [.4, -22], [.58, amp(-66, 6)], [.76, -18], [1, -18]));
    set("rear", limb([0, 8], [.25, amp(38, 7)], [.5, 12], [.72, amp(44, 8)], [1, 14]));
  }

  // 真实表演会因签手、行当和力度产生细微差异；这里把差异写进轨迹本身，而不是播放时随机抖动。
  for (const [channel, frames] of Object.entries(score)) {
    score[channel] = frames.map((item, index) => {
      if (index === 0 || index === frames.length - 1) return item;
      const next = { ...item };
      if (typeof next.r === "number") next.r = round(next.r + ((((seed + index * 13) % 9) - 4) * .37));
      if (channel === "root" && typeof next.x === "number") next.x = round(next.x + (((seed + index * 7) % 7) - 3));
      return next;
    });
  }
  return score;
}

const source = JSON.parse(await readFile(sourcePath, "utf8"));
const actions = source.actions.map((action) => {
  const motion = scoreFor(action);
  const motionFingerprint = createHash("sha256").update(JSON.stringify(motion)).digest("hex").slice(0, 16);
  return { ...action, motionFingerprint, motion };
});
const duplicates = actions.reduce((groups, action) => groups.set(action.motionFingerprint, [...(groups.get(action.motionFingerprint) || []), action.id]), new Map());
const repeated = [...duplicates.values()].filter((ids) => ids.length > 1);
if (repeated.length) throw new Error(`动作轨迹重复：${JSON.stringify(repeated)}`);
const compiled = {
  ...source,
  compiledAt: new Date().toISOString(),
  stats: {
    actionCount: actions.length,
    categoryCount: new Set(actions.map((action) => action.category)).size,
    uniqueMotionCount: new Set(actions.map((action) => action.motionFingerprint)).size,
    duplicateMotionCount: 0,
    channels: ["root", "body", "front", "rear", "leftLeg", "rightLeg"],
  },
  actions,
};
await mkdir(dirname(cachePath), { recursive: true });
const serialized = `${JSON.stringify(compiled, null, 2)}\n`;
await Promise.all([writeFile(compiledPath, serialized, "utf8"), writeFile(cachePath, serialized, "utf8")]);
console.log(JSON.stringify(compiled.stats));

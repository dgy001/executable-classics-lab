import { createHash } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { rigPartMotionFactor } from "./rig-motion.ts";
import { soleLandmarks } from "./foot-landmarks.ts";
import { inspectStagePropConflicts } from "./director-assets.ts";

export const SKELETON_WORKFLOW_VERSION = "7.0.0";
export const SKELETON_WORKFLOW_ID = "prebuilt-category-svg-rig-v7";

export const SKELETON_GENERATION_GUIDE = `预制分类 SVG 骨架合同：普通文生、高大武将、老人谋士、女性、儿童、兔、虎、龙直接选择已经写好并通过结构校验的 SVG 骨架，绝不逐角色调用模型发明轴心。角色差异主要由脸谱、冠帽、服装、雕花和配色的皮料提示完成。只有两种例外允许模型临时生成骨架：rig=animal 的其他/奇特动物，或身份、外形、剪影明确说明独臂、断臂、无臂、独腿、断腿、无腿等会删除标准肢体链的特殊身体人物。例外提示必须只改真实身体结构，不能因胖瘦、高矮、服饰、武器、坐骑或夸张姿势误触发。程序继续校验 SVG 安全、父子链、动作通道、轴心重叠、可渲染和三姿态装配。`;

export type SkeletonRigKind = "human" | "warrior" | "elder" | "woman" | "child" | "rabbit" | "tiger" | "dragon" | "animal";

export interface SkeletonPoint {
  x: number;
  y: number;
}

export interface SkeletonPart {
  id: string;
  label: string;
  jointId: string;
  legacyJoint: string;
  parentId: string | null;
  pivot: SkeletonPoint;
  rotation: { min: number; max: number };
  zIndex: number;
  maskSvg: string;
  // Generated from the real alpha silhouette, in canvas coordinates.
  skinMaskSvg?: string;
  transform?: string;
}

export interface PropAnchor {
  id: string;
  partId: string;
  point: SkeletonPoint;
}

export interface PuppetManifest {
  schemaVersion: "1.0.0";
  workflowVersion: string;
  roleId: string;
  roleName: string;
  rigKind: SkeletonRigKind;
  templateId: string;
  designRationale?: string;
  canvas: { width: number; height: number };
  neutralFacing: "screen-left";
  parts: SkeletonPart[];
  propAnchors: PropAnchor[];
  testPoses: Array<{ id: "neutral" | "arm-extremes" | "joint-flex"; label: string }>;
}

export interface RigContractAudit {
  schemaVersion: "1.0.0";
  passed: boolean;
  roleId: string;
  templateId: string;
  issues: string[];
}

export interface RigConformanceAudit {
  schemaVersion: "1.0.0";
  passed: boolean;
  templateId: string;
  visiblePixelsBeforeMask: number;
  visiblePixelsAfterMask: number;
  maskPixels: number;
  retainedRatio: number;
  maskCoverage: number;
  partCoverage?: Record<string, number>;
  issues: string[];
  testSheetUrl?: string;
}

export interface StageLayerAudit {
  schemaVersion: "1.0.0";
  passed: boolean;
  width: number;
  height: number;
  coverage: Record<"far" | "mid" | "foreground", number>;
  farIntrusionInActorZone: number;
  issues: string[];
}

export interface StageLayerBundle {
  compositeUrl: string;
  layers: Record<"far" | "mid" | "foreground", string>;
  audit: StageLayerAudit;
  visualAudit?: Record<string, unknown>;
}

interface StoryRoleLike {
  id: string;
  name: string;
}

interface StoryLike {
  title: string;
  roles: StoryRoleLike[];
}

interface DirectorRoleLike {
  id: string;
  name: string;
  rig: SkeletonRigKind;
  identity?: string;
}

interface DirectorPropLike {
  id: string;
  name: string;
  ownerRoleId: string;
  attachTo: string;
}

interface DirectorSceneLike {
  title: string;
  settingId: string;
  speaker: string;
  plain: string;
  source: string;
  cast: Array<{ roleId: string }>;
  props: string[];
  beats: Array<{ name: string; action: string }>;
}

interface DirectorLike {
  roles: DirectorRoleLike[];
  settings: Array<{ id: string }>;
  props: DirectorPropLike[];
  scenes: DirectorSceneLike[];
}

export interface DirectorIntegrityAudit {
  schemaVersion: "1.0.0";
  workflowVersion: string;
  passed: boolean;
  storyTitle: string;
  issues: string[];
  warnings: string[];
  checkedRoleIds: string[];
  checkedSceneCount: number;
}

export const HUAXIAN_STYLE_PACK = {
  schemaVersion: "1.0.0",
  id: "huaxian-wanwanqiang-digital-reference-v1",
  name: "华县皮影·碗碗腔数字排演参考",
  boundary: "参考华县皮影的造型、影窗、签杆和表演组织方式；不冒充传承人演出或真实碗碗腔录音。",
  visual: {
    material: ["染色牛皮", "粗黑雕线", "铜铆钉", "克制镂空", "纸幕透光"],
    palette: ["赭金", "朱红", "青绿", "墨黑"],
    roleRule: "角色先由身段和剪影区分，再以脸谱、冠帽、服装和配色强化身份。",
    forbidden: ["写实人像", "3D 模型", "同一正面玩偶换衣", "在皮料中绘制剧情道具", "把背景画进角色皮料"],
  },
  stage: {
    screen: "白纸影窗与背光",
    layers: ["远景", "中景", "演员活动层", "独立道具层", "前景遮挡", "灯光与环境层"],
  },
} as const;

const HUMAN_CANVAS = { width: 1024, height: 1536 } as const;
const ANIMAL_CANVAS = { width: 1536, height: 1024 } as const;

const humanParts: SkeletonPart[] = [
  {
    id: "torso", label: "躯干", jointId: "torso", legacyJoint: "root", parentId: null,
    pivot: { x: 502, y: 860 }, rotation: { min: -18, max: 18 }, zIndex: 30,
    maskSvg: '<path d="M385 318 424 298 424 278 572 288 572 316 616 340 650 390 654 806 624 914 388 914 352 806 354 407Z"/>',
  },
  {
    id: "head", label: "头与冠", jointId: "head", legacyJoint: "head", parentId: "torso",
    pivot: { x: 500, y: 304 }, rotation: { min: -28, max: 28 }, zIndex: 42,
    maskSvg: '<path d="M366 170C373 107 427 67 498 66 573 66 632 111 640 176 647 232 618 277 572 297L572 321 424 307 424 286C382 262 360 219 366 170Z"/><path d="M338 135 420 40 590 50 690 142 610 178 390 180Z"/>',
  },
  {
    id: "left-upper-arm", label: "左上臂", jointId: "left-shoulder", legacyJoint: "lu", parentId: "torso",
    pivot: { x: 385, y: 450 }, rotation: { min: -92, max: 92 }, zIndex: 18,
    maskSvg: '<path d="M386 424C347 425 329 452 313 489L244 628C231 659 241 687 270 699 299 710 322 694 336 665L405 519C422 483 423 444 386 424Z"/><circle cx="385" cy="450" r="48"/><circle cx="276" cy="646" r="44"/>',
  },
  {
    id: "left-forearm-hand", label: "左前臂与手", jointId: "left-elbow", legacyJoint: "lf", parentId: "left-upper-arm",
    pivot: { x: 276, y: 646 }, rotation: { min: -105, max: 105 }, zIndex: 16,
    maskSvg: '<path d="M278 626C246 618 224 638 216 671L175 817C166 850 180 878 211 887 243 896 267 877 276 844L316 698C325 665 310 635 278 626Z"/><path d="M180 838C143 852 133 889 150 924L183 982 226 955 244 893C247 866 214 826 180 838Z"/><circle cx="276" cy="646" r="44"/><circle cx="226" cy="834" r="40"/>',
  },
  {
    id: "right-upper-arm", label: "右上臂", jointId: "right-shoulder", legacyJoint: "ru", parentId: "torso",
    pivot: { x: 616, y: 450 }, rotation: { min: -92, max: 92 }, zIndex: 38,
    maskSvg: '<path d="M611 425C651 425 670 451 686 488L744 628C757 659 746 687 717 699 688 710 664 694 651 665L592 520C577 482 574 444 611 425Z"/><circle cx="616" cy="450" r="48"/><circle cx="697" cy="646" r="44"/>',
  },
  {
    id: "right-forearm-hand", label: "右前臂与手", jointId: "right-elbow", legacyJoint: "rf", parentId: "right-upper-arm",
    pivot: { x: 697, y: 646 }, rotation: { min: -105, max: 105 }, zIndex: 40,
    maskSvg: '<path d="M713 626C744 618 767 638 775 671L816 817C825 850 811 878 780 887 748 896 724 877 715 844L675 698C666 665 681 635 713 626Z"/><path d="M811 838C848 852 858 889 841 924L808 982 765 955 747 893C744 866 777 826 811 838Z"/><circle cx="697" cy="646" r="44"/><circle cx="785" cy="834" r="40"/>',
  },
  {
    id: "left-thigh", label: "左大腿", jointId: "left-hip", legacyJoint: "ll", parentId: "torso",
    pivot: { x: 420, y: 900 }, rotation: { min: -58, max: 58 }, zIndex: 20,
    maskSvg: '<path d="M390 868 499 868 465 1088C459 1120 433 1138 400 1132 367 1126 351 1100 358 1068Z"/><circle cx="420" cy="900" r="49"/><circle cx="387" cy="1082" r="49"/>',
  },
  {
    id: "left-shin-foot", label: "左小腿与脚", jointId: "left-knee", legacyJoint: "ll", parentId: "left-thigh",
    pivot: { x: 387, y: 1082 }, rotation: { min: -72, max: 72 }, zIndex: 19,
    maskSvg: '<path d="M399 1060C366 1057 344 1078 341 1112L318 1367C315 1402 336 1425 369 1428 402 1431 425 1410 428 1375L451 1121C454 1087 432 1063 399 1060Z"/><path d="M319 1355 424 1355 496 1429C507 1446 497 1465 476 1468L300 1467C278 1463 275 1440 290 1424Z"/><circle cx="387" cy="1082" r="49"/><circle cx="350" cy="1376" r="43"/>',
  },
  {
    id: "right-thigh", label: "右大腿", jointId: "right-hip", legacyJoint: "rl", parentId: "torso",
    pivot: { x: 586, y: 900 }, rotation: { min: -58, max: 58 }, zIndex: 28,
    maskSvg: '<path d="M517 868 626 868 658 1068C665 1100 649 1126 616 1132 583 1138 557 1120 551 1088Z"/><circle cx="586" cy="900" r="49"/><circle cx="615" cy="1082" r="49"/>',
  },
  {
    id: "right-shin-foot", label: "右小腿与脚", jointId: "right-knee", legacyJoint: "rl", parentId: "right-thigh",
    pivot: { x: 615, y: 1082 }, rotation: { min: -72, max: 72 }, zIndex: 27,
    maskSvg: '<path d="M617 1060C584 1063 562 1087 565 1121L588 1375C591 1410 614 1431 647 1428 680 1425 701 1402 698 1367L675 1112C672 1078 650 1057 617 1060Z"/><path d="M592 1355 697 1355 726 1424C741 1440 738 1463 716 1467L540 1468C519 1465 509 1446 520 1429Z"/><circle cx="615" cy="1082" r="49"/><circle cx="646" cy="1376" r="43"/>',
  },
];

const rabbitParts: SkeletonPart[] = [
  { id: "body", label: "兔躯干", jointId: "body", legacyJoint: "root", parentId: null, pivot: { x: 700, y: 480 }, rotation: { min: -20, max: 20 }, zIndex: 30, maskSvg: '<path d="M327 300C374 268 422 258 470 270 525 224 619 213 710 235 828 264 902 340 889 437 878 526 787 568 660 552L463 516C385 502 330 455 312 392Z"/>' },
  { id: "head-ears", label: "兔头与双耳", jointId: "head", legacyJoint: "head", parentId: "body", pivot: { x: 350, y: 360 }, rotation: { min: -26, max: 26 }, zIndex: 34, maskSvg: '<path d="M180 275C231 234 314 236 363 282 411 327 401 407 347 450 295 491 212 475 176 420 144 371 148 315 180 275Z"/><path d="M231 282C188 226 160 139 183 57 252 102 287 183 279 276Z"/><path d="M276 270C260 197 273 112 325 53 360 133 340 226 316 292Z"/><circle cx="350" cy="360" r="42"/>' },
  { id: "tail", label: "兔尾", jointId: "tail", legacyJoint: "tail", parentId: "body", pivot: { x: 875, y: 360 }, rotation: { min: -34, max: 34 }, zIndex: 32, maskSvg: '<circle cx="895" cy="342" r="78"/>' },
  { id: "front-upper-leg", label: "兔前腿上节", jointId: "front-shoulder", legacyJoint: "front", parentId: "body", pivot: { x: 441, y: 432 }, rotation: { min: -76, max: 76 }, zIndex: 40, maskSvg: '<path d="M421 413C452 398 480 416 484 449L470 585C466 612 444 625 416 617 390 609 380 586 387 558Z"/><circle cx="441" cy="432" r="45"/><circle cx="430" cy="595" r="41"/>' },
  { id: "front-lower-leg", label: "兔前腿下节与足", jointId: "front-knee", legacyJoint: "front", parentId: "front-upper-leg", pivot: { x: 430, y: 595 }, rotation: { min: -88, max: 88 }, zIndex: 41, maskSvg: '<path d="M411 575C435 555 464 561 481 585L526 650C541 673 526 697 499 696L395 691C366 687 354 661 372 639Z"/><circle cx="430" cy="595" r="41"/>' },
  { id: "rear-thigh", label: "兔后腿大腿", jointId: "rear-hip", legacyJoint: "rear", parentId: "body", pivot: { x: 779, y: 440 }, rotation: { min: -76, max: 76 }, zIndex: 20, maskSvg: '<path d="M733 423C771 389 825 400 845 445 863 486 843 531 799 555L690 606C654 620 621 599 623 563 625 536 648 516 676 492Z"/><circle cx="779" cy="440" r="49"/><circle cx="704" cy="594" r="45"/>' },
  { id: "rear-shin-foot", label: "兔后腿小腿与足", jointId: "rear-knee", legacyJoint: "rear", parentId: "rear-thigh", pivot: { x: 704, y: 594 }, rotation: { min: -88, max: 88 }, zIndex: 19, maskSvg: '<path d="M704 573C748 545 796 560 812 599L840 646 936 665C971 674 973 705 940 717L780 720C746 717 729 700 721 678L676 621C662 602 676 584 704 573Z"/><circle cx="704" cy="594" r="45"/>' },
];

const tigerParts: SkeletonPart[] = [
  { id: "body", label: "兽躯干", jointId: "body", legacyJoint: "root", parentId: null, pivot: { x: 820, y: 690 }, rotation: { min: -20, max: 20 }, zIndex: 30, maskSvg: '<path d="M390 335C470 247 648 217 850 232 1076 248 1234 355 1238 510 1243 675 1078 747 842 715L548 664C430 642 353 571 340 470Z"/>' },
  { id: "head-ears", label: "兽头与耳", jointId: "head", legacyJoint: "head", parentId: "body", pivot: { x: 390, y: 430 }, rotation: { min: -28, max: 28 }, zIndex: 34, maskSvg: '<path d="M198 345C258 290 354 288 422 344 490 402 489 508 417 568 345 627 239 606 189 531 149 470 151 387 198 345Z"/><path d="M217 346 235 226 320 312 365 219 400 350"/><circle cx="405" cy="430" r="48"/>' },
  { id: "tail", label: "兽尾", jointId: "tail", legacyJoint: "tail", parentId: "body", pivot: { x: 1230, y: 483 }, rotation: { min: -62, max: 62 }, zIndex: 28, maskSvg: '<path d="M1209 346C1342 230 1453 270 1420 360 1392 435 1288 424 1230 483" stroke="#000" stroke-width="48" stroke-linecap="round" fill="none"/>' },
  { id: "front-upper-leg", label: "兽前腿上节", jointId: "front-shoulder", legacyJoint: "front", parentId: "body", pivot: { x: 574, y: 572 }, rotation: { min: -76, max: 76 }, zIndex: 40, maskSvg: '<path d="M520 552 641 554 615 793 483 806Z"/><circle cx="574" cy="572" r="58"/><circle cx="548" cy="790" r="52"/>' },
  { id: "front-lower-leg", label: "兽前腿下节与爪", jointId: "front-knee", legacyJoint: "front", parentId: "front-upper-leg", pivot: { x: 548, y: 790 }, rotation: { min: -86, max: 86 }, zIndex: 41, maskSvg: '<path d="M479 770 610 770 670 871 445 876Z"/><circle cx="548" cy="790" r="52"/>' },
  { id: "rear-thigh", label: "兽后腿大腿", jointId: "rear-hip", legacyJoint: "rear", parentId: "body", pivot: { x: 1072, y: 572 }, rotation: { min: -76, max: 76 }, zIndex: 20, maskSvg: '<path d="M1002 559 1150 542 1120 792 970 806Z"/><circle cx="1072" cy="572" r="62"/><circle cx="1042" cy="790" r="54"/>' },
  { id: "rear-shin-foot", label: "兽后腿小腿与爪", jointId: "rear-knee", legacyJoint: "rear", parentId: "rear-thigh", pivot: { x: 1042, y: 790 }, rotation: { min: -86, max: 86 }, zIndex: 19, maskSvg: '<path d="M966 770 1118 770 1215 867 940 876Z"/><circle cx="1042" cy="790" r="54"/>' },
];

const dragonParts: SkeletonPart[] = [
  { id: "dragon-body", label: "苍龙长躯", jointId: "body", legacyJoint: "root", parentId: null, pivot: { x: 760, y: 500 }, rotation: { min: -20, max: 20 }, zIndex: 30, maskSvg: '<path d="M350 360C470 258 628 258 738 352 842 442 936 344 1128 360L1160 590C1015 682 862 654 756 570 638 476 522 602 370 570Z"/>' },
  { id: "dragon-head", label: "龙首双角", jointId: "head", legacyJoint: "head", parentId: "dragon-body", pivot: { x: 390, y: 430 }, rotation: { min: -32, max: 32 }, zIndex: 42, maskSvg: '<path d="M126 346C188 276 300 274 398 330 474 374 488 470 414 530 332 596 210 558 150 486 112 440 102 386 126 346Z"/><path d="M246 312 208 166 292 238 338 126 374 326Z"/><path d="M142 410 50 452 170 476Z"/><circle cx="390" cy="430" r="58"/>' },
  { id: "dragon-mane", label: "鬣毛须髯", jointId: "mane", legacyJoint: "head", parentId: "dragon-head", pivot: { x: 286, y: 496 }, rotation: { min: -24, max: 24 }, zIndex: 44, maskSvg: '<path d="M228 454 292 438 342 486 324 570 282 530 238 590 246 520 188 548Z"/><circle cx="286" cy="496" r="34"/>' },
  { id: "dragon-tail-base", label: "龙尾根", jointId: "tail-base", legacyJoint: "tail", parentId: "dragon-body", pivot: { x: 1080, y: 480 }, rotation: { min: -48, max: 48 }, zIndex: 26, maskSvg: '<path d="M1034 420C1140 390 1260 414 1328 482L1302 598C1212 626 1118 580 1044 548Z"/><circle cx="1080" cy="480" r="58"/><circle cx="1260" cy="520" r="48"/>' },
  { id: "dragon-tail-tip", label: "龙尾梢", jointId: "tail-tip", legacyJoint: "tail", parentId: "dragon-tail-base", pivot: { x: 1260, y: 520 }, rotation: { min: -62, max: 62 }, zIndex: 25, maskSvg: '<path d="M1222 480C1334 430 1434 448 1500 514 1424 570 1340 602 1240 566Z"/><circle cx="1260" cy="520" r="48"/>' },
  { id: "front-upper-leg", label: "近侧前龙腿", jointId: "front-shoulder", legacyJoint: "front", parentId: "dragon-body", pivot: { x: 600, y: 540 }, rotation: { min: -78, max: 78 }, zIndex: 40, maskSvg: '<path d="M548 516 656 514 626 766 520 776Z"/><circle cx="600" cy="540" r="54"/><circle cx="566" cy="754" r="48"/>' },
  { id: "front-claw", label: "近侧前龙爪", jointId: "front-knee", legacyJoint: "front", parentId: "front-upper-leg", pivot: { x: 566, y: 754 }, rotation: { min: -88, max: 88 }, zIndex: 41, maskSvg: '<path d="M518 730 620 730 668 840 604 822 566 874 532 822 474 850Z"/><circle cx="566" cy="754" r="48"/>' },
  { id: "rear-upper-leg", label: "近侧后龙腿", jointId: "rear-hip", legacyJoint: "rear", parentId: "dragon-body", pivot: { x: 960, y: 560 }, rotation: { min: -78, max: 78 }, zIndex: 38, maskSvg: '<path d="M902 532 1020 530 1038 780 918 786Z"/><circle cx="960" cy="560" r="58"/><circle cx="984" cy="766" r="50"/>' },
  { id: "rear-claw", label: "近侧后龙爪", jointId: "rear-knee", legacyJoint: "rear", parentId: "rear-upper-leg", pivot: { x: 984, y: 766 }, rotation: { min: -88, max: 88 }, zIndex: 39, maskSvg: '<path d="M930 740 1038 740 1106 846 1032 826 990 884 950 826 888 854Z"/><circle cx="984" cy="766" r="50"/>' },
  { id: "front-far-leg", label: "远侧前龙腿", jointId: "front-far", legacyJoint: "root", parentId: "dragon-body", pivot: { x: 700, y: 548 }, rotation: { min: -35, max: 35 }, zIndex: 16, maskSvg: '<path d="M654 522 746 524 764 790 662 790Z"/><circle cx="700" cy="548" r="46"/>' },
  { id: "rear-far-leg", label: "远侧后龙腿", jointId: "rear-far", legacyJoint: "root", parentId: "dragon-body", pivot: { x: 1040, y: 558 }, rotation: { min: -35, max: 35 }, zIndex: 15, maskSvg: '<path d="M994 532 1088 532 1130 798 1026 802Z"/><circle cx="1040" cy="558" r="46"/>' },
];

const HUMAN_PROFILES: Record<Extract<SkeletonRigKind, "human" | "warrior" | "elder" | "woman" | "child">, { templateId: string; scaleX: number; scaleY: number; translateX: number; translateY: number }> = {
  human: { templateId: "prebuilt-human-civil-v2", scaleX: 0.96, scaleY: 1, translateX: 20, translateY: 0 },
  warrior: { templateId: "prebuilt-human-warrior-v2", scaleX: 1, scaleY: 1, translateX: 0, translateY: 0 },
  elder: { templateId: "prebuilt-human-elder-v2", scaleX: 0.9, scaleY: 0.98, translateX: 52, translateY: 24 },
  woman: { templateId: "prebuilt-human-dan-v2", scaleX: 0.86, scaleY: 0.99, translateX: 72, translateY: 12 },
  child: { templateId: "prebuilt-human-child-v2", scaleX: 0.76, scaleY: 0.82, translateX: 123, translateY: 250 },
};

const HUMAN_PROFILE_SHAPES: Record<keyof typeof HUMAN_PROFILES, Partial<Record<"torso" | "head", string>>> = {
  human: {
    torso: '<path d="M365 304 430 280 574 288 638 324 664 430 654 812 624 924 388 924 344 812 346 420Z"/>',
    head: '<path d="M366 170C373 107 427 67 498 66 573 66 632 111 640 176 647 232 618 277 572 297L572 321 424 307 424 286C382 262 360 219 366 170Z"/><path d="M350 130 430 52 590 58 676 142 610 178 390 180Z"/>',
  },
  warrior: {
    torso: '<path d="M320 310 420 278 584 286 690 326 724 456 676 820 640 940 370 940 318 820 286 456Z"/><path d="M302 420 706 420 666 520 340 520Z"/>',
    head: '<path d="M352 174C360 98 424 54 504 56 590 58 650 112 654 184 658 246 622 286 574 310L426 310C380 278 346 236 352 174Z"/><path d="M320 138 390 46 504 18 620 48 704 142 630 182 376 182Z"/>',
  },
  elder: {
    torso: '<path d="M368 312 432 286 566 294 632 338 648 450 622 812 604 928 404 928 366 820 340 444Z"/><path d="M390 720 618 720 650 920 362 920Z"/>',
    head: '<path d="M378 176C386 112 438 76 500 78 566 80 620 124 626 186 630 240 604 278 560 304L432 304C392 276 372 232 378 176Z"/><path d="M414 294 472 306 452 430 514 384 558 438 580 306 610 292Z"/><path d="M386 134 442 72 568 78 638 142 594 174 414 176Z"/>',
  },
  woman: {
    torso: '<path d="M350 320 426 286 574 292 650 330 670 458 638 720 688 930 332 930 374 720 332 458Z"/><path d="M360 700 644 700 710 940 304 940Z"/>',
    head: '<path d="M376 174C382 106 436 68 502 70 570 72 624 118 630 184 634 240 606 282 562 306L432 306C394 276 370 232 376 174Z"/><path d="M350 150 426 70 574 74 664 154 602 184 404 184Z"/><path d="M576 94 646 36 630 138Z"/>',
  },
  child: {
    torso: '<path d="M354 330 426 296 576 300 648 336 660 450 632 790 618 918 390 918 360 790 342 450Z"/>',
    head: '<path d="M346 176C352 94 420 42 504 44 590 46 658 104 662 184 666 252 626 298 574 324L424 320C376 292 340 246 346 176Z"/><path d="M344 126 418 58 590 64 672 134 612 174 390 176Z"/>',
  },
};

const colorByPart = ["#c8922d", "#d8ab3d", "#396f9f", "#4e90cb", "#b94a3f", "#df594d", "#3e875c", "#52a56f", "#32744f", "#469765"];

function transformPoint(point: SkeletonPoint, profile: { scaleX: number; scaleY: number; translateX: number; translateY: number }): SkeletonPoint {
  return { x: Math.round(point.x * profile.scaleX + profile.translateX), y: Math.round(point.y * profile.scaleY + profile.translateY) };
}

function humanManifest(role: DirectorRoleLike): PuppetManifest {
  const profile = HUMAN_PROFILES[role.rig as keyof typeof HUMAN_PROFILES] || HUMAN_PROFILES.human;
  const shapes = HUMAN_PROFILE_SHAPES[role.rig as keyof typeof HUMAN_PROFILES] || HUMAN_PROFILE_SHAPES.human;
  const transform = `translate(${profile.translateX} ${profile.translateY}) scale(${profile.scaleX} ${profile.scaleY})`;
  const parts = humanParts.map((part) => ({ ...part, maskSvg: shapes[part.id as "torso" | "head"] || part.maskSvg, pivot: transformPoint(part.pivot, profile), transform }));
  return {
    schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION, roleId: role.id, roleName: role.name,
    rigKind: role.rig, templateId: profile.templateId, designRationale: `预制${role.rig}分类骨架；角色差异交给皮料造型。`, canvas: HUMAN_CANVAS, neutralFacing: "screen-left", parts,
    propAnchors: [
      { id: "left-hand", partId: "left-forearm-hand", point: transformPoint({ x: 214, y: 858 }, profile) },
      { id: "right-hand", partId: "right-forearm-hand", point: transformPoint({ x: 800, y: 858 }, profile) },
      { id: "waist", partId: "torso", point: transformPoint({ x: 520, y: 820 }, profile) },
    ],
    testPoses: [
      { id: "neutral", label: "中立拼合" }, { id: "arm-extremes", label: "双臂最大抬起" }, { id: "joint-flex", label: "肘膝最大弯曲" },
    ],
  };
}

function animalManifest(role: DirectorRoleLike): PuppetManifest {
  const parts = role.rig === "rabbit" ? rabbitParts : role.rig === "dragon" ? dragonParts : tigerParts;
  const templateId = role.rig === "rabbit" ? "prebuilt-animal-rabbit-v2"
    : role.rig === "dragon" ? "prebuilt-animal-dragon-v2"
      : role.rig === "tiger" ? "prebuilt-animal-tiger-v2" : "prebuilt-animal-quadruped-v2";
  const headPartId = role.rig === "dragon" ? "dragon-head" : "head-ears";
  const mouth = role.rig === "rabbit" ? { x: 250, y: 470 } : role.rig === "dragon" ? { x: 150, y: 430 } : { x: 220, y: 500 };
  return {
    schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION, roleId: role.id, roleName: role.name,
    rigKind: role.rig, templateId, designRationale: `预制${role.rig}分类骨架；角色差异交给皮料造型。`,
    canvas: ANIMAL_CANVAS, neutralFacing: "screen-left", parts,
    propAnchors: [{ id: "mouth", partId: headPartId, point: mouth }],
    testPoses: [
      { id: "neutral", label: "中立拼合" }, { id: "arm-extremes", label: "前后腿最大展开" }, { id: "joint-flex", label: "腿根最大弯曲" },
    ],
  };
}

export function createPrebuiltPuppetManifest(role: DirectorRoleLike): PuppetManifest {
  const manifest = ["rabbit", "tiger", "dragon", "animal"].includes(role.rig) ? animalManifest(role) : humanManifest(role);
  const audit = validatePuppetManifest(manifest);
  if (!audit.passed) throw new Error(`${role.name}预制骨架合同不合格：${audit.issues.join("；")}`);
  return manifest;
}

export function createPrebuiltPuppetManifests(roles: DirectorRoleLike[]): Record<string, PuppetManifest> {
  return Object.fromEntries(roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name)).map((role) => [role.id, createPrebuiltPuppetManifest(role)]));
}

/** 兼容旧页面迁移；与当前预制分类骨架共用同一安全实现。 */
export const createLegacyPuppetManifest = createPrebuiltPuppetManifest;

/** 兼容旧页面迁移；与当前预制分类骨架共用同一安全实现。 */
export function createLegacyPuppetManifests(roles: DirectorRoleLike[]): Record<string, PuppetManifest> {
  return createPrebuiltPuppetManifests(roles);
}

/** Strip a redundant SVG document only when it uses the exact rig canvas. */
export function normalizeRigMaskSvg(value: string, canvas: { width: number; height: number }): string {
  const fragment = value.trim().replace(/^```(?:svg|xml)?\s*\n([\s\S]*?)\n```$/i, "$1").trim();
  const wrapper = fragment.match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>$/i);
  if (!wrapper) return fragment;
  const attributes = new Map<string, string>();
  let duplicate = false;
  const rest = wrapper[1].replace(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g, (_, name: string, _quote: string, content: string) => {
    duplicate ||= attributes.has(name); attributes.set(name, content); return "";
  });
  if (duplicate || rest.trim() || [...attributes.keys()].some((name) => !["xmlns", "width", "height", "viewBox"].includes(name))) return fragment;
  if (attributes.has("xmlns") && attributes.get("xmlns") !== "http://www.w3.org/2000/svg") return fragment;
  if (attributes.has("width") && Number(attributes.get("width")) !== canvas.width) return fragment;
  if (attributes.has("height") && Number(attributes.get("height")) !== canvas.height) return fragment;
  const viewBox = attributes.get("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (viewBox && (viewBox.length !== 4 || viewBox.some((n, i) => n !== [0, 0, canvas.width, canvas.height][i]))) return fragment;
  if (!viewBox && !(attributes.has("width") && attributes.has("height"))) return fragment;
  return wrapper[2].trim();
}

export function validatePuppetManifest(manifest: PuppetManifest): RigContractAudit {
  const issues: string[] = [];
  const ids = new Set<string>();
  const byId = new Map<string, SkeletonPart>();
  const rootParts = manifest.parts.filter((part) => part.parentId === null);
  if (rootParts.length !== 1) issues.push("骨架必须且只能有一个根裁片");
  manifest.parts.forEach((part) => {
    if (ids.has(part.id)) issues.push(`裁片 ${part.id} 重复`);
    ids.add(part.id);
    byId.set(part.id, part);
    if (!part.maskSvg.trim() || !/^<(path|circle|ellipse|rect|polygon|g)\b/.test(part.maskSvg.trim())) issues.push(`裁片 ${part.id} 没有有效 SVG 遮罩`);
    if (part.maskSvg.length > 80_000) issues.push(`裁片 ${part.id} 的 SVG 遮罩过长`);
    const svgTags = Array.from(part.maskSvg.matchAll(/<\s*\/?\s*([A-Za-z][\w:-]*)/g), (match) => match[1].toLowerCase());
    if (/<!|<\?/.test(part.maskSvg) || svgTags.some((tag) => !["path", "circle", "ellipse", "rect", "polygon", "g"].includes(tag))) issues.push(`裁片 ${part.id} 含合同外 SVG 标签`);
    if (/<\/?(?:script|image|use|foreignObject|style|defs|clipPath|mask|filter|animate|set|text)\b|\b(?:href|xlink:href|on[a-z]+|style)\s*=|(?:javascript|data|https?):|url\s*\(/i.test(part.maskSvg)) issues.push(`裁片 ${part.id} 含不安全或外部 SVG 内容`);
    if (part.pivot.x < 0 || part.pivot.x > manifest.canvas.width || part.pivot.y < 0 || part.pivot.y > manifest.canvas.height) issues.push(`裁片 ${part.id} 转轴越出画布`);
    if (!Number.isFinite(part.rotation.min) || !Number.isFinite(part.rotation.max) || part.rotation.min > part.rotation.max || part.rotation.min < -180 || part.rotation.max > 180) issues.push(`裁片 ${part.id} 角度限制无效`);
  });
  manifest.parts.forEach((part) => { if (part.parentId && !ids.has(part.parentId)) issues.push(`裁片 ${part.id} 的父裁片 ${part.parentId} 不存在`); });
  manifest.parts.forEach((part) => {
    const visited = new Set<string>();
    let current: SkeletonPart | undefined = part;
    while (current?.parentId) {
      if (visited.has(current.id)) { issues.push(`裁片 ${part.id} 的父子链存在循环`); break; }
      visited.add(current.id);
      current = byId.get(current.parentId);
    }
  });
  const exceptionalHuman = manifest.templateId.includes("-exceptional-") && !["rabbit", "tiger", "dragon", "animal"].includes(manifest.rigKind);
  const required = manifest.rigKind === "animal" ? ["root"] : exceptionalHuman ? ["root", "head"]
    : ["rabbit", "tiger", "dragon"].includes(manifest.rigKind) ? ["root", "head", "front", "rear", "tail"]
      : ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl"];
  const channels = new Set(manifest.parts.map((part) => part.legacyJoint));
  required.forEach((channel) => { if (!channels.has(channel)) issues.push(`缺少兼容动作通道 ${channel}`); });
  if (/^luna-(?:role|exceptional)-/.test(manifest.templateId)) {
    const animal = ["rabbit", "tiger", "dragon", "animal"].includes(manifest.rigKind);
    const minimum = manifest.rigKind === "animal" ? 1 : exceptionalHuman ? 2 : animal ? 7 : 10;
    const maximum = animal ? 18 : 16;
    if (manifest.parts.length < minimum || manifest.parts.length > maximum) issues.push(`角色 SVG 骨架裁片数必须在 ${minimum}—${maximum} 之间`);
    if (manifest.rigKind !== "animal" && !channels.has("head")) issues.push("角色 SVG 骨架缺少 head 动作通道");
    if (manifest.rigKind === "dragon" && manifest.parts.filter((part) => part.legacyJoint === "tail").length < 2) issues.push("龙形骨架必须至少有两节尾躯裁片");
  }
  manifest.propAnchors.forEach((anchor) => {
    if (!ids.has(anchor.partId)) issues.push(`道具挂点 ${anchor.id} 引用了不存在的裁片 ${anchor.partId}`);
    if (anchor.point.x < 0 || anchor.point.x > manifest.canvas.width || anchor.point.y < 0 || anchor.point.y > manifest.canvas.height) issues.push(`道具挂点 ${anchor.id} 越出画布`);
  });
  return { schemaVersion: "1.0.0", passed: issues.length === 0, roleId: manifest.roleId, templateId: manifest.templateId, issues };
}

function svgGroup(part: SkeletonPart, fill: string): string {
  return `<g${part.transform ? ` transform="${part.transform}"` : ""} fill="${fill}" stroke="#2a160f" stroke-width="9" stroke-linejoin="round">${part.maskSvg}</g>`;
}

function rigReferenceSvg(manifest: PuppetManifest): string {
  const parts = [...manifest.parts].sort((left, right) => left.zIndex - right.zIndex);
  const pivots = manifest.parts.map((part) => `<g><circle cx="${part.pivot.x}" cy="${part.pivot.y}" r="28" fill="#f4e5ba" stroke="#26130d" stroke-width="8"/><circle cx="${part.pivot.x}" cy="${part.pivot.y}" r="12" fill="#b97524" stroke="#26130d" stroke-width="5"/></g>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${manifest.canvas.width}" height="${manifest.canvas.height}" viewBox="0 0 ${manifest.canvas.width} ${manifest.canvas.height}"><rect width="100%" height="100%" fill="#efe2c3"/>${parts.map((part, index) => svgGroup(part, colorByPart[index % colorByPart.length])).join("")}${pivots}</svg>`;
}

function rigMaskSvg(manifest: PuppetManifest): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${manifest.canvas.width}" height="${manifest.canvas.height}" viewBox="0 0 ${manifest.canvas.width} ${manifest.canvas.height}">${manifest.parts.map((part) => `<g${part.transform ? ` transform="${part.transform}"` : ""} fill="#fff">${part.maskSvg}</g>`).join("")}</svg>`;
}

export async function ensureRigReference(manifest: PuppetManifest, cacheRoot: string): Promise<string> {
  const directory = join(cacheRoot, "rig-references-v7");
  const signature = createHash("sha256").update(JSON.stringify({ templateId: manifest.templateId, parts: manifest.parts })).digest("hex").slice(0, 12);
  const path = join(directory, `${manifest.templateId}-${signature}.png`);
  try {
    await access(path);
    return path;
  } catch {
    await mkdir(directory, { recursive: true });
    const bytes = await sharp(Buffer.from(rigReferenceSvg(manifest))).png().toBuffer();
    await writeFile(path, bytes);
    return path;
  }
}

export async function validatePuppetManifestGeometry(manifest: PuppetManifest): Promise<RigContractAudit> {
  const audit = validatePuppetManifest(manifest);
  if (!audit.passed) return audit;
  try {
    const masks = new Map<string, { data: Buffer; channels: number }>();
    for (const part of manifest.parts) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${manifest.canvas.width}" height="${manifest.canvas.height}" viewBox="0 0 ${manifest.canvas.width} ${manifest.canvas.height}"><g${part.transform ? ` transform="${part.transform}"` : ""} fill="#fff">${part.maskSvg}</g></svg>`;
      const raw = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let visible = 0;
      for (let index = 3; index < raw.data.length; index += raw.info.channels) if (raw.data[index] > 20) visible += 1;
      if (visible === 0) audit.issues.push(`裁片 ${part.id} 没有可见面积`);
      masks.set(part.id, { data: raw.data, channels: raw.info.channels });
    }
    const radius = Math.max(18, Math.round(Math.min(manifest.canvas.width, manifest.canvas.height) * 0.018));
    const coverageNear = (mask: { data: Buffer; channels: number }, point: SkeletonPoint): Set<number> => {
      const covered = new Set<number>();
      const centerX = Math.round(point.x), centerY = Math.round(point.y);
      for (let y = Math.max(0, centerY - radius); y <= Math.min(manifest.canvas.height - 1, centerY + radius); y += 1) {
        for (let x = Math.max(0, centerX - radius); x <= Math.min(manifest.canvas.width - 1, centerX + radius); x += 1) {
          if ((x - centerX) ** 2 + (y - centerY) ** 2 > radius ** 2) continue;
          const pixel = y * manifest.canvas.width + x;
          if (mask.data[pixel * mask.channels + 3] > 20) covered.add(pixel);
        }
      }
      return covered;
    };
    const expectedSamples = Math.PI * radius * radius;
    const byId = new Map(manifest.parts.map((part) => [part.id, part]));
    manifest.parts.forEach((part) => {
      const childMask = masks.get(part.id);
      if (!childMask) return;
      const childCoverage = coverageNear(childMask, part.pivot);
      if (childCoverage.size / expectedSamples < 0.08) audit.issues.push(`裁片 ${part.id} 没有覆盖自己的转轴`);
      if (!part.parentId) return;
      const parentMask = masks.get(part.parentId);
      if (!parentMask || !byId.has(part.parentId)) return;
      const parentCoverage = coverageNear(parentMask, part.pivot);
      if (parentCoverage.size / expectedSamples < 0.08) audit.issues.push(`父裁片 ${part.parentId} 没有覆盖 ${part.id} 的连接轴`);
      let overlap = 0;
      childCoverage.forEach((pixel) => { if (parentCoverage.has(pixel)) overlap += 1; });
      if (overlap / expectedSamples < 0.05) audit.issues.push(`裁片 ${part.id} 与父裁片 ${part.parentId} 在轴心处重叠不足`);
    });
  } catch (error) {
    audit.issues.push(`SVG 骨架无法稳定栅格化：${error instanceof Error ? error.message : String(error)}`);
  }
  audit.passed = audit.issues.length === 0;
  return audit;
}

export async function ensureStageLayoutMat(setting: Record<string, unknown>, cacheRoot: string): Promise<string> {
  const directory = join(cacheRoot, "stage-layout-mats-v4");
  const description = Object.values(setting).filter((value): value is string => typeof value === "string").join(" ");
  const signature = createHash("sha256").update(description).digest("hex").slice(0, 16);
  const path = join(directory, `${String(setting.id || "stage")}-${signature}.png`);
  try {
    await access(path);
    return path;
  } catch {
    await mkdir(directory, { recursive: true });
    const courtyard = /宅|院|宫|殿|城|墙|门|楼|寺|庙/.test(description);
    const forest = /林|树|山|野|岭|坡|石/.test(description);
    const water = /水|河|江|湖|渡|桥|舟/.test(description);
    const farShape = courtyard
      ? '<path d="M0 338V202H330L386 152H602L658 214H850V170H1170V222H1536V338Z"/><path d="M70 225H310L382 168H602M902 190H1126" fill="none"/>'
      : '<path d="M0 346V274L206 178 382 270 602 124 830 270 1062 174 1266 284 1536 166V346Z"/>';
    const sideShapes = forest
      ? '<path d="M70 204V568M18 338Q72 166 126 338M1210 270V570M1152 390Q1210 210 1268 390" fill="none"/><path d="M0 582Q100 510 230 582M1280 580Q1400 502 1536 574"/>'
      : '<path d="M0 566Q188 502 344 566M1194 566Q1360 506 1536 562"/>';
    const waterLines = water
      ? '<path d="M86 450Q250 414 414 450T742 450T1070 450T1398 450M150 500Q310 468 470 500T790 500T1110 500T1430 500" fill="none"/>'
      : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="864" viewBox="0 0 1536 864"><rect width="1536" height="864" fill="#f3ecd9"/><rect y="558" width="1536" height="306" fill="#fffaf0"/><g fill="#c8c1ae" stroke="#5b5448" stroke-width="9" stroke-linejoin="round">${farShape}</g><g fill="#d6cfbd" stroke="#6b6253" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${sideShapes}${waterLines}</g><path d="M0 608Q380 592 768 608T1536 606" fill="none" stroke="#817764" stroke-width="7"/><g fill="#847b69" stroke="#50483d" stroke-width="9"><path d="M0 864V746Q70 650 142 754 204 680 268 776V864Z"/><path d="M1536 864V732Q1466 656 1398 756 1336 682 1274 784V864Z"/></g></svg>`;
    await writeFile(path, await sharp(Buffer.from(svg)).png().toBuffer());
    return path;
  }
}

function visibleAlphaPixels(data: Buffer, channels: number): number {
  let count = 0;
  for (let index = 3; index < data.length; index += channels) if (data[index] > 20) count += 1;
  return count;
}

export async function constrainSkinToRig(bytes: Buffer, manifest: PuppetManifest): Promise<{ bytes: Buffer; audit: RigConformanceAudit }> {
  const normalized = sharp(bytes).resize(manifest.canvas.width, manifest.canvas.height, { fit: "fill" }).ensureAlpha();
  const before = await normalized.clone().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = before.info, count = width * height;
  if (manifest.parts.length > 30) throw new Error("角色裁片数量超出支持范围");
  const membership = new Uint32Array(count), nearest = new Uint32Array(count), queue = new Uint32Array(count);
  const partCoverage: Record<string, number> = {};
  const issues: string[] = [];
  for (let n = 0; n < manifest.parts.length; n++) {
    const part = manifest.parts[n], bit = 1 << n;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g${part.transform ? ` transform="${part.transform}"` : ""} fill="#fff">${part.maskSvg}</g></svg>`;
    const mask = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
    let area = 0, covered = 0;
    for (let p = 0; p < count; p++) if (mask[p * 4 + 3] > 20) {
      membership[p] |= bit;
      nearest[p] = bit;
      area++;
      if (before.data[p * 4 + 3] > 20) covered++;
    }
    const coverage = area ? covered / area : 0;
    partCoverage[part.id] = Number(coverage.toFixed(4));
    if (coverage < 0.3) issues.push(`${part.label}皮料缺失或与关节位置严重偏离`);
  }
  let head = 0, tail = 0, maskPixels = 0, coveredMask = 0;
  for (let p = 0; p < count; p++) if (nearest[p]) {
    queue[tail++] = p;
    maskPixels++;
    if (before.data[p * 4 + 3] > 20) coveredMask++;
  }
  // Geometric proximity is only a fallback for genuinely detached pieces of art.
  // Growing through transparent gaps can otherwise give a beard tip or sleeve edge
  // to the torso, leaving it behind when the real head or arm moves.
  while (head < tail) {
    const p = queue[head++], x = p % width;
    const visit = (q: number) => { if (!nearest[q]) { nearest[q] = nearest[p]; queue[tail++] = q; } };
    if (x) visit(p - 1);
    if (x + 1 < width) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p + width < count) visit(p + width);
  }
  const geometricOwner = nearest.slice();
  for (let p = 0; p < count; p++) {
    if (before.data[p * 4 + 3] === 0) membership[p] = 0;
  }
  const components = new Uint32Array(count);
  const visitNeighbours = (p: number, visit: (q: number) => void) => {
    const x = p % width;
    if (x) visit(p - 1);
    if (x + 1 < width) visit(p + 1);
    if (p >= width) {
      visit(p - width);
      if (x) visit(p - width - 1);
      if (x + 1 < width) visit(p - width + 1);
    }
    if (p + width < count) {
      visit(p + width);
      if (x) visit(p + width - 1);
      if (x + 1 < width) visit(p + width + 1);
    }
  };
  // A template can cross a transparent gap and touch an unrelated body part.
  // Use its main connected intersection as the seed, retaining its joint overlaps.
  for (let n = 0; n < manifest.parts.length; n++) {
    const bit = 1 << n;
    components.fill(0);
    let component = 0, mainComponent = 0, mainArea = 0;
    for (let p = 0; p < count; p++) {
      if (!(membership[p] & bit) || components[p]) continue;
      component++;
      head = 0; tail = 1; queue[0] = p; components[p] = component;
      while (head < tail) {
        visitNeighbours(queue[head++], (q) => {
          if ((membership[q] & bit) && !components[q]) {
            components[q] = component;
            queue[tail++] = q;
          }
        });
      }
      if (tail > mainArea) { mainArea = tail; mainComponent = component; }
    }
    if (component > 1) for (let p = 0; p < count; p++) {
      if (components[p] !== mainComponent) membership[p] &= ~bit;
    }
  }
  nearest.fill(0);
  head = 0; tail = 0;
  for (let p = 0; p < count; p++) if (membership[p]) {
    nearest[p] = 1 << (31 - Math.clz32(membership[p]));
    queue[tail++] = p;
  }
  while (head < tail) {
    const p = queue[head++];
    visitNeighbours(p, (q) => {
      if (before.data[q * 4 + 3] && !nearest[q]) {
        nearest[q] = nearest[p];
        queue[tail++] = q;
      }
    });
  }
  // Keep every visible pixel, including isolated ornaments with no template seed.
  // Assign each such connected island to one owner rather than splitting it again.
  for (let p = 0; p < count; p++) {
    if (!before.data[p * 4 + 3] || nearest[p]) continue;
    const owners = new Map<number, number>();
    head = 0; tail = 1; queue[0] = p; nearest[p] = 0xffffffff;
    while (head < tail) {
      const q = queue[head++], owner = geometricOwner[q];
      if (owner) owners.set(owner, (owners.get(owner) || 0) + 1);
      visitNeighbours(q, (r) => {
        if (before.data[r * 4 + 3] && !nearest[r]) {
          nearest[r] = 0xffffffff;
          queue[tail++] = r;
        }
      });
    }
    const owner = [...owners].sort((left, right) => right[1] - left[1])[0]?.[0] || (manifest.parts.length ? 1 : 0);
    for (let index = 0; index < tail; index++) nearest[queue[index]] = owner;
  }
  for (let p = 0; p < count; p++) {
    if (before.data[p * 4 + 3] && !membership[p]) membership[p] = nearest[p];
  }
  for (let n = 0; n < manifest.parts.length; n++) {
    const bit = 1 << n, rectangles: Array<{ x: number; y: number; w: number; h: number }> = [];
    let previous = new Map<string, number>();
    for (let y = 0; y < height; y++) {
      const current = new Map<string, number>();
      for (let x = 0; x < width;) {
        if (!(membership[y * width + x] & bit)) { x++; continue; }
        const start = x;
        while (x < width && membership[y * width + x] & bit) x++;
        const w = x - start, key = `${start}:${w}`, old = previous.get(key);
        if (old !== undefined) { rectangles[old].h++; current.set(key, old); }
        else { current.set(key, rectangles.length); rectangles.push({ x: start, y, w, h: 1 }); }
      }
      previous = current;
    }
    manifest.parts[n].skinMaskSvg = `<path d="${rectangles.map(r => `M${r.x} ${r.y}h${r.w}v${r.h}h-${r.w}Z`).join("")}"/>`;
    const side=manifest.parts[n].jointId?.match(/^(left|right)-knee$/)?.[1];
    if(side&&manifest.templateId.startsWith('prebuilt-human-')) {
      const sole=soleLandmarks(before.data,width,height,before.info.channels,manifest.parts[n].pivot.y,p=>Boolean(membership[p]&bit));
      if(sole)for(const name of ['toe','heel'] as const) {
        const id=`${side}-foot-${name}`;
        manifest.propAnchors=manifest.propAnchors.filter(a=>a.id!==id);
        manifest.propAnchors.push({id,partId:manifest.parts[n].id,point:sole[name]});
      }
    }
  }
  const visibleBefore = visibleAlphaPixels(before.data, before.info.channels);
  const maskCoverage = maskPixels ? coveredMask / maskPixels : 0;
  if (maskCoverage < 0.48) issues.push("标准裁片内部有效皮料覆盖不足");
  if (visibleBefore > count * 0.98) issues.push("角色背景未成功分离");
  const audit: RigConformanceAudit = {
    schemaVersion: "1.0.0", passed: issues.length === 0, templateId: manifest.templateId,
    visiblePixelsBeforeMask: visibleBefore, visiblePixelsAfterMask: visibleBefore, maskPixels,
    retainedRatio: visibleBefore ? 1 : 0, maskCoverage: Number(maskCoverage.toFixed(4)), partCoverage, issues,
  };
  return { bytes: await normalized.png().toBuffer(), audit };
}

type Matrix2D = [number, number, number, number, number, number];

const IDENTITY_MATRIX: Matrix2D = [1, 0, 0, 1, 0, 0];

function multiplyMatrix(left: Matrix2D, right: Matrix2D): Matrix2D {
  return [
    left[0] * right[0] + left[2] * right[1],
    left[1] * right[0] + left[3] * right[1],
    left[0] * right[2] + left[2] * right[3],
    left[1] * right[2] + left[3] * right[3],
    left[0] * right[4] + left[2] * right[5] + left[4],
    left[1] * right[4] + left[3] * right[5] + left[5],
  ];
}

function rotationMatrix(degrees: number, pivot: SkeletonPoint): Matrix2D {
  const radians = degrees * Math.PI / 180;
  const cosine = Math.cos(radians), sine = Math.sin(radians);
  return [cosine, sine, -sine, cosine, pivot.x - cosine * pivot.x + sine * pivot.y, pivot.y - sine * pivot.x - cosine * pivot.y];
}

function poseAngles(pose: PuppetManifest["testPoses"][number]["id"]): Record<string, number> {
  if (pose === "arm-extremes") return {
    "left-upper-arm": -68, "left-forearm-hand": -28, "right-upper-arm": 68, "right-forearm-hand": 28,
    lu: -68, lf: -28, ru: 68, rf: 28, ll: -12, rl: 12,
    front: -38, rear: 34, tail: 22,
  };
  if (pose === "joint-flex") return {
    "left-upper-arm": 24, "left-forearm-hand": 92, "right-upper-arm": -24, "right-forearm-hand": -92,
    "left-thigh": 12, "left-shin-foot": 48, "right-thigh": -12, "right-shin-foot": -48,
    lu: 24, lf: 92, ru: -24, rf: -92, ll: 34, rl: -34,
    front: 44, rear: -42, tail: -24, head: 12,
  };
  return {};
}

function poseMatrices(manifest: PuppetManifest, pose: PuppetManifest["testPoses"][number]["id"]): Record<string, Matrix2D> {
  const angles = poseAngles(pose);
  const byId = new Map(manifest.parts.map((part) => [part.id, part]));
  const matrices: Record<string, Matrix2D> = {};
  const resolve = (part: SkeletonPart): Matrix2D => {
    if (matrices[part.id]) return matrices[part.id];
    const parent = part.parentId ? byId.get(part.parentId) : undefined;
    const parentMatrix = parent ? resolve(parent) : IDENTITY_MATRIX;
    const parentPart = part.parentId ? byId.get(part.parentId) : undefined;
    const channelAngle = angles[part.legacyJoint] || 0;
    const requestedAngle = angles[part.id] ?? channelAngle * rigPartMotionFactor(part, parentPart);
    const angle = Math.max(part.rotation.min, Math.min(part.rotation.max, requestedAngle));
    matrices[part.id] = multiplyMatrix(parentMatrix, rotationMatrix(angle, part.pivot));
    return matrices[part.id];
  };
  manifest.parts.forEach(resolve);
  return matrices;
}

function matrixAttribute(matrix: Matrix2D): string {
  return `matrix(${matrix.map((value) => Number(value.toFixed(6))).join(" ")})`;
}

export async function renderRigTestSheet(bytes: Buffer, manifest: PuppetManifest): Promise<Buffer> {
  const source = `data:image/png;base64,${bytes.toString("base64")}`;
  const panelWidth = manifest.canvas.width;
  const panelHeight = manifest.canvas.height;
  const header = Math.max(56, Math.round(panelHeight * 0.055));
  const masks = manifest.parts.map((part) => `<mask id="mask-${part.id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${panelWidth}" height="${panelHeight}"><rect width="${panelWidth}" height="${panelHeight}" fill="#000"/><g${part.transform && !part.skinMaskSvg ? ` transform="${part.transform}"` : ""} fill="#fff">${part.skinMaskSvg || part.maskSvg}</g></mask>`).join("");
  const panels = manifest.testPoses.map((pose, poseIndex) => {
    const matrices = poseMatrices(manifest, pose.id);
    const parts = [...manifest.parts].sort((left, right) => left.zIndex - right.zIndex).map((part) => `<g transform="${matrixAttribute(matrices[part.id])}"><use xlink:href="#skin-source" mask="url(#mask-${part.id})"/></g>`).join("");
    return `<g transform="translate(${poseIndex * panelWidth} ${header})"><rect width="${panelWidth}" height="${panelHeight}" fill="#efe2c3"/><g transform="translate(${panelWidth * 0.13} ${panelHeight * 0.1}) scale(0.74)">${parts}</g></g><text x="${poseIndex * panelWidth + panelWidth / 2}" y="${Math.round(header * 0.68)}" text-anchor="middle" fill="#3b2117" font-family="sans-serif" font-size="${Math.round(header * 0.34)}">${pose.label}</text>`;
  }).join("");
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${panelWidth * manifest.testPoses.length}" height="${panelHeight + header}" viewBox="0 0 ${panelWidth * manifest.testPoses.length} ${panelHeight + header}"><defs><image id="skin-source" xlink:href="${source}" width="${panelWidth}" height="${panelHeight}"/>${masks}</defs><rect width="100%" height="100%" fill="#d9c59a"/>${panels}</svg>`;
  return sharp(Buffer.from(sheet)).png().toBuffer();
}

export function rigPromptContract(manifest: PuppetManifest): string {
  const parts = manifest.parts.map((part) => `${part.label}[${part.jointId}]`).join("、");
  const anchors = manifest.propAnchors.map((anchor) => `${anchor.id}@${anchor.partId}(${anchor.point.x},${anchor.point.y})`).join("、");
  return `骨架合同 ${manifest.templateId}：画布 ${manifest.canvas.width}×${manifest.canvas.height}；必须保持 ${manifest.parts.length} 个裁片的原位、轮廓与圆心，裁片为 ${parts}；道具挂点为 ${anchors}。各裁片之间的分界和铜铆钉必须清楚，不得把上臂与前臂、躯干与头、上下腿合并。`;
}

export function inspectDirectorIntegrity(story: StoryLike, director: DirectorLike): DirectorIntegrityAudit {
  const issues: string[] = [];
  const warnings: string[] = [];
  const roleIds = new Set(director.roles.map((role) => role.id));
  const roleNames = new Map(director.roles.map((role) => [role.name, role.id]));
  const settingIds = new Set(director.settings.map((setting) => setting.id));
  const propIds = new Set(director.props.map((prop) => prop.id));
  const requiredRoles = story.roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name));

  requiredRoles.forEach((role) => {
    if (!roleIds.has(role.id) && !roleNames.has(role.name)) issues.push(`原作角色“${role.name}”(${role.id})没有进入皮影角色表`);
  });
  director.roles.forEach((role) => {
    // Exclusions such as “非武将、非武士” describe what the role is NOT.
    const bodyKinds = "武将|猛将|主将|霸王|将军|武士|亚父|老者|年迈|老臣|女子|夫人|妻|少女|侍女|公主|皇后|孩童|儿童|少年童子|小儿";
    const negatedKind = new RegExp(`(?:并?非|不(?:是|属(?:于)?|算(?:是)?))\\s*(?:一[名位个]|普通的?|典型的?|真正的?)?\\s*(?:${bodyKinds})(?:\\s*[、或和与及]\\s*(?:${bodyKinds}))*`, "gu");
    const identity = `${role.name} ${role.identity || ""}`.replace(negatedKind, "");
    if (/武将|猛将|主将|霸王|将军|武士/.test(identity) && role.rig !== "warrior") warnings.push(`角色“${role.name}”是武将身段，但骨架选择为 ${role.rig}`);
    if (/亚父|老者|年迈|老臣/.test(identity) && role.rig !== "elder") warnings.push(`角色“${role.name}”是老人谋士身段，但骨架选择为 ${role.rig}`);
    if (/女子|夫人|妻|少女|侍女|公主|皇后/.test(identity) && role.rig !== "woman") warnings.push(`角色“${role.name}”是女性身段，但骨架选择为 ${role.rig}`);
    if (/孩童|儿童|少年童子|小儿/.test(identity) && role.rig !== "child") warnings.push(`角色“${role.name}”是儿童身段，但骨架选择为 ${role.rig}`);
  });
  director.props.forEach((prop) => {
    if (!prop.ownerRoleId) issues.push(`道具“${prop.name}”(${prop.id})没有主人或舞台归属`);
    else if (prop.ownerRoleId !== "stage" && !roleIds.has(prop.ownerRoleId)) issues.push(`道具“${prop.name}”(${prop.id})绑定了不存在的角色 ${prop.ownerRoleId}`);
    if (prop.ownerRoleId === "stage" && prop.attachTo !== "stage") issues.push(`道具“${prop.name}”没有人物主人，却要求挂接到 ${prop.attachTo}`);
    if (prop.ownerRoleId !== "stage" && prop.attachTo === "stage") issues.push(`道具“${prop.name}”挂在舞台，不应同时绑定人物 ${prop.ownerRoleId}`);
    if (/无需独立|不需独立|手势|动作点|仅作为动作/.test(prop.name + " " + (prop as unknown as { prompt?: string }).prompt)) issues.push(`“${prop.name}”是动作而非独立道具，必须从 props 移除`);
  });

  issues.push(...inspectStagePropConflicts(director));

  director.scenes.forEach((scene, sceneIndex) => {
    const prefix = `第${sceneIndex + 1}幕“${scene.title}”`;
    const castIds = new Set(scene.cast.map((entry) => entry.roleId));
    if (!settingIds.has(scene.settingId)) issues.push(`${prefix}引用了不存在的场景 ${scene.settingId}`);
    scene.cast.forEach((entry) => { if (!roleIds.has(entry.roleId)) issues.push(`${prefix}引用了不存在的角色 ${entry.roleId}`); });
    scene.props.forEach((id) => { if (!propIds.has(id)) issues.push(`${prefix}引用了不存在的道具 ${id}`); });
    if (!/^(narrator|旁白|叙述|说书人)$/.test(scene.speaker) && !roleIds.has(scene.speaker) && !roleNames.has(scene.speaker)) issues.push(`${prefix}说话者 ${scene.speaker} 不在角色表`);
    // 人名出现在原文、标题或转述中，不等于人物真实上场；逐幕在场关系由
    // 独立的原作事实审计负责，避免把“使人告知”“谈论某人”误判为缺演员。
    scene.props.forEach((id) => {
      const prop = director.props.find((candidate) => candidate.id === id);
      if (prop && prop.ownerRoleId !== "stage" && !castIds.has(prop.ownerRoleId)) issues.push(`${prefix}使用道具“${prop.name}”，但主人 ${prop.ownerRoleId} 没有上场`);
    });
  });

  requiredRoles.forEach((role) => {
    const directorId = roleIds.has(role.id) ? role.id : roleNames.get(role.name);
    if (directorId && !director.scenes.some((scene) => scene.cast.some((entry) => entry.roleId === directorId))) issues.push(`角色“${role.name}”已建模，但没有在任何一幕上场`);
  });

  const humanTemplates = new Set(director.roles.filter((role) => !["rabbit", "tiger", "dragon", "animal"].includes(role.rig)).map((role) => role.rig));
  if (director.roles.length >= 4 && humanTemplates.size < 2) warnings.push("多人剧只使用一种人形骨架，剪影辨识度可能不足");

  return {
    schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION, passed: issues.length === 0,
    storyTitle: story.title, issues: Array.from(new Set(issues)), warnings, checkedRoleIds: director.roles.map((role) => role.id), checkedSceneCount: director.scenes.length,
  };
}

export function createMotionContract(blueprint: DirectorLike & { title?: string }, manifests: Record<string, PuppetManifest>): Record<string, unknown> {
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    ownership: {
      workflow: "角色、骨架、皮料、舞台资产与结构验收",
      motion: "另一动作设计模块负责关节轨迹、多人反应和道具动作",
      rule: "动作模块只引用本合同声明的角色、裁片、关节、挂点和场景，不得重生或替换皮料。",
    },
    stage: { width: 1400, height: 820, entrances: { left: -160, right: 1560 }, visibleRange: { minX: 0, maxX: 1400 } },
    roles: Object.values(manifests).map((manifest) => ({
      roleId: manifest.roleId, roleName: manifest.roleName, rigKind: manifest.rigKind, templateId: manifest.templateId,
      parts: manifest.parts.map(({ id, label, jointId, legacyJoint, parentId, pivot, rotation, zIndex }) => ({ id, label, jointId, legacyJoint, parentId, pivot, rotation, zIndex })),
      propAnchors: manifest.propAnchors,
    })),
    props: blueprint.props,
    scenes: blueprint.scenes.map((scene) => ({ title: scene.title, settingId: scene.settingId, cast: scene.cast, props: scene.props, speaker: scene.speaker, plain: scene.plain, source: scene.source, beats: scene.beats })),
  };
}

export async function renderStageLayers(bytes: Buffer): Promise<{ layers: Record<"far" | "mid" | "foreground", Buffer>; audit: StageLayerAudit }> {
  const width = 1536, height = 864;
  const source = await sharp(bytes).resize(width, height, { fit: "fill" }).ensureAlpha().png().toBuffer();
  // 舞台分层必须像真实景片一样利落裁开。渐变羽化会在演员脚边暴露一条
  // 模糊的半透明遮罩，尤其会把浅色地面变成“白雾”。
  const hardMaskSvg = (top: number, bottom: number) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="0" y="${top}" width="${width}" height="${Math.max(0, bottom - top)}" fill="#fff"/></svg>`);
  const masks = {
    far: hardMaskSvg(0, Math.round(height * 0.54)),
    mid: hardMaskSvg(Math.round(height * 0.54), Math.round(height * 0.85)),
    foreground: hardMaskSvg(Math.round(height * 0.85), height),
  } as const;
  const entries = await Promise.all((Object.keys(masks) as Array<keyof typeof masks>).map(async (id) => {
    const layer = await sharp(source).composite([{ input: masks[id], blend: "dest-in" }]).png().toBuffer();
    return [id, layer] as const;
  }));
  const layers = Object.fromEntries(entries) as Record<"far" | "mid" | "foreground", Buffer>;
  const coverageEntries = await Promise.all(entries.map(async ([id, layer]) => {
    const raw = await sharp(layer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return [id, visibleAlphaPixels(raw.data, raw.info.channels) / (width * height)] as const;
  }));
  const coverage = Object.fromEntries(coverageEntries) as StageLayerAudit["coverage"];
  const actorZoneTop = Math.round(height * 0.65);
  const farZone = await sharp(layers.far).extract({ left: 0, top: actorZoneTop, width, height: height - actorZoneTop }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const farIntrusionInActorZone = visibleAlphaPixels(farZone.data, farZone.info.channels) / (width * (height - actorZoneTop));
  const issues: string[] = [];
  if (coverage.far < 0.45) issues.push("远景层有效画面不足");
  if (coverage.mid < 0.28) issues.push("中景层有效画面不足");
  if (coverage.foreground < 0.14) issues.push("前景层有效画面不足");
  if (farIntrusionInActorZone > 0.16) issues.push("远景侵入下部演员活动区");
  return {
    layers,
    audit: {
      schemaVersion: "1.0.0", passed: issues.length === 0, width, height,
      coverage: Object.fromEntries(Object.entries(coverage).map(([id, value]) => [id, Number(value.toFixed(4))])) as StageLayerAudit["coverage"],
      farIntrusionInActorZone: Number(farIntrusionInActorZone.toFixed(4)), issues,
    },
  };
}

export function createStageManifest(settings: Array<Record<string, unknown>>, settingAssets: Record<string, string>, stageLayers: Record<string, StageLayerBundle> = {}): Record<string, unknown> {
  return {
    schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION,
    coordinateSystem: { width: 1400, height: 820, groundLineY: 720 },
    settings: settings.map((setting) => ({
      ...setting,
      compositeUrl: stageLayers[String(setting.id)]?.compositeUrl || settingAssets[String(setting.id)],
      layers: stageLayers[String(setting.id)]?.layers,
      layerAudit: stageLayers[String(setting.id)]?.audit,
      layerContract: ["far", "mid", "actor", "prop", "foreground", "light-fx"],
      compatibilityMode: "现有播放器继续使用 compositeUrl；远景、中景、前景透明图已独立产出，可供分层舞台直接消费。",
    })),
  };
}

export async function readJsonIfPresent<T>(path: string): Promise<T | undefined> {
  try { return JSON.parse(await readFile(path, "utf8")) as T; } catch { return undefined; }
}

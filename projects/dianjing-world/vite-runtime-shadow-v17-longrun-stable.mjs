// vite.config.ts
import { spawn } from "node:child_process";
import { createHash as createHash2, randomBytes } from "node:crypto";
import { access as access2, mkdir as mkdir2, mkdtemp, readFile as readFile2, rm, stat, writeFile as writeFile2 } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { extname, join as join2, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import sharp2 from "sharp";

// shadow-workflow/index.ts
import { createHash } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
var SKELETON_WORKFLOW_VERSION = "7.0.0";
var SKELETON_WORKFLOW_ID = "prebuilt-category-svg-rig-v7";
var SKELETON_GENERATION_GUIDE = `\u9884\u5236\u5206\u7C7B SVG \u9AA8\u67B6\u5408\u540C\uFF1A\u666E\u901A\u6587\u751F\u3001\u9AD8\u5927\u6B66\u5C06\u3001\u8001\u4EBA\u8C0B\u58EB\u3001\u5973\u6027\u3001\u513F\u7AE5\u3001\u5154\u3001\u864E\u3001\u9F99\u76F4\u63A5\u9009\u62E9\u5DF2\u7ECF\u5199\u597D\u5E76\u901A\u8FC7\u7ED3\u6784\u6821\u9A8C\u7684 SVG \u9AA8\u67B6\uFF0C\u7EDD\u4E0D\u9010\u89D2\u8272\u8C03\u7528\u6A21\u578B\u53D1\u660E\u8F74\u5FC3\u3002\u89D2\u8272\u5DEE\u5F02\u4E3B\u8981\u7531\u8138\u8C31\u3001\u51A0\u5E3D\u3001\u670D\u88C5\u3001\u96D5\u82B1\u548C\u914D\u8272\u7684\u76AE\u6599\u63D0\u793A\u5B8C\u6210\u3002\u53EA\u6709\u4E24\u79CD\u4F8B\u5916\u5141\u8BB8 gpt-5.6-luna \u4E34\u65F6\u751F\u6210\u9AA8\u67B6\uFF1Arig=animal \u7684\u5176\u4ED6/\u5947\u7279\u52A8\u7269\uFF0C\u6216\u8EAB\u4EFD\u3001\u5916\u5F62\u3001\u526A\u5F71\u660E\u786E\u8BF4\u660E\u72EC\u81C2\u3001\u65AD\u81C2\u3001\u65E0\u81C2\u3001\u72EC\u817F\u3001\u65AD\u817F\u3001\u65E0\u817F\u7B49\u4F1A\u5220\u9664\u6807\u51C6\u80A2\u4F53\u94FE\u7684\u7279\u6B8A\u8EAB\u4F53\u4EBA\u7269\u3002\u4F8B\u5916\u63D0\u793A\u5FC5\u987B\u53EA\u6539\u771F\u5B9E\u8EAB\u4F53\u7ED3\u6784\uFF0C\u4E0D\u80FD\u56E0\u80D6\u7626\u3001\u9AD8\u77EE\u3001\u670D\u9970\u3001\u6B66\u5668\u3001\u5750\u9A91\u6216\u5938\u5F20\u59FF\u52BF\u8BEF\u89E6\u53D1\u3002\u7A0B\u5E8F\u7EE7\u7EED\u6821\u9A8C SVG \u5B89\u5168\u3001\u7236\u5B50\u94FE\u3001\u52A8\u4F5C\u901A\u9053\u3001\u8F74\u5FC3\u91CD\u53E0\u3001\u53EF\u6E32\u67D3\u548C\u4E09\u59FF\u6001\u88C5\u914D\u3002`;
var HUAXIAN_STYLE_PACK = {
  schemaVersion: "1.0.0",
  id: "huaxian-wanwanqiang-digital-reference-v1",
  name: "\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u6570\u5B57\u6392\u6F14\u53C2\u8003",
  boundary: "\u53C2\u8003\u534E\u53BF\u76AE\u5F71\u7684\u9020\u578B\u3001\u5F71\u7A97\u3001\u7B7E\u6746\u548C\u8868\u6F14\u7EC4\u7EC7\u65B9\u5F0F\uFF1B\u4E0D\u5192\u5145\u4F20\u627F\u4EBA\u6F14\u51FA\u6216\u771F\u5B9E\u7897\u7897\u8154\u5F55\u97F3\u3002",
  visual: {
    material: ["\u67D3\u8272\u725B\u76AE", "\u7C97\u9ED1\u96D5\u7EBF", "\u94DC\u94C6\u9489", "\u514B\u5236\u9542\u7A7A", "\u7EB8\u5E55\u900F\u5149"],
    palette: ["\u8D6D\u91D1", "\u6731\u7EA2", "\u9752\u7EFF", "\u58A8\u9ED1"],
    roleRule: "\u89D2\u8272\u5148\u7531\u8EAB\u6BB5\u548C\u526A\u5F71\u533A\u5206\uFF0C\u518D\u4EE5\u8138\u8C31\u3001\u51A0\u5E3D\u3001\u670D\u88C5\u548C\u914D\u8272\u5F3A\u5316\u8EAB\u4EFD\u3002",
    forbidden: ["\u5199\u5B9E\u4EBA\u50CF", "3D \u6A21\u578B", "\u540C\u4E00\u6B63\u9762\u73A9\u5076\u6362\u8863", "\u5728\u76AE\u6599\u4E2D\u7ED8\u5236\u5267\u60C5\u9053\u5177", "\u628A\u80CC\u666F\u753B\u8FDB\u89D2\u8272\u76AE\u6599"]
  },
  stage: {
    screen: "\u767D\u7EB8\u5F71\u7A97\u4E0E\u80CC\u5149",
    layers: ["\u8FDC\u666F", "\u4E2D\u666F", "\u6F14\u5458\u6D3B\u52A8\u5C42", "\u72EC\u7ACB\u9053\u5177\u5C42", "\u524D\u666F\u906E\u6321", "\u706F\u5149\u4E0E\u73AF\u5883\u5C42"]
  }
};
var HUMAN_CANVAS = { width: 1024, height: 1536 };
var ANIMAL_CANVAS = { width: 1536, height: 1024 };
var humanParts = [
  {
    id: "torso",
    label: "\u8EAF\u5E72",
    jointId: "torso",
    legacyJoint: "root",
    parentId: null,
    pivot: { x: 502, y: 860 },
    rotation: { min: -18, max: 18 },
    zIndex: 30,
    maskSvg: '<path d="M385 318 424 298 424 278 572 288 572 316 616 340 650 390 654 806 624 914 388 914 352 806 354 407Z"/>'
  },
  {
    id: "head",
    label: "\u5934\u4E0E\u51A0",
    jointId: "head",
    legacyJoint: "head",
    parentId: "torso",
    pivot: { x: 500, y: 304 },
    rotation: { min: -28, max: 28 },
    zIndex: 42,
    maskSvg: '<path d="M366 170C373 107 427 67 498 66 573 66 632 111 640 176 647 232 618 277 572 297L572 321 424 307 424 286C382 262 360 219 366 170Z"/><path d="M338 135 420 40 590 50 690 142 610 178 390 180Z"/>'
  },
  {
    id: "left-upper-arm",
    label: "\u5DE6\u4E0A\u81C2",
    jointId: "left-shoulder",
    legacyJoint: "lu",
    parentId: "torso",
    pivot: { x: 385, y: 450 },
    rotation: { min: -92, max: 92 },
    zIndex: 18,
    maskSvg: '<path d="M386 424C347 425 329 452 313 489L244 628C231 659 241 687 270 699 299 710 322 694 336 665L405 519C422 483 423 444 386 424Z"/><circle cx="385" cy="450" r="48"/><circle cx="276" cy="646" r="44"/>'
  },
  {
    id: "left-forearm-hand",
    label: "\u5DE6\u524D\u81C2\u4E0E\u624B",
    jointId: "left-elbow",
    legacyJoint: "lf",
    parentId: "left-upper-arm",
    pivot: { x: 276, y: 646 },
    rotation: { min: -105, max: 105 },
    zIndex: 16,
    maskSvg: '<path d="M278 626C246 618 224 638 216 671L175 817C166 850 180 878 211 887 243 896 267 877 276 844L316 698C325 665 310 635 278 626Z"/><path d="M180 838C143 852 133 889 150 924L183 982 226 955 244 893C247 866 214 826 180 838Z"/><circle cx="276" cy="646" r="44"/><circle cx="226" cy="834" r="40"/>'
  },
  {
    id: "right-upper-arm",
    label: "\u53F3\u4E0A\u81C2",
    jointId: "right-shoulder",
    legacyJoint: "ru",
    parentId: "torso",
    pivot: { x: 616, y: 450 },
    rotation: { min: -92, max: 92 },
    zIndex: 38,
    maskSvg: '<path d="M611 425C651 425 670 451 686 488L744 628C757 659 746 687 717 699 688 710 664 694 651 665L592 520C577 482 574 444 611 425Z"/><circle cx="616" cy="450" r="48"/><circle cx="697" cy="646" r="44"/>'
  },
  {
    id: "right-forearm-hand",
    label: "\u53F3\u524D\u81C2\u4E0E\u624B",
    jointId: "right-elbow",
    legacyJoint: "rf",
    parentId: "right-upper-arm",
    pivot: { x: 697, y: 646 },
    rotation: { min: -105, max: 105 },
    zIndex: 40,
    maskSvg: '<path d="M713 626C744 618 767 638 775 671L816 817C825 850 811 878 780 887 748 896 724 877 715 844L675 698C666 665 681 635 713 626Z"/><path d="M811 838C848 852 858 889 841 924L808 982 765 955 747 893C744 866 777 826 811 838Z"/><circle cx="697" cy="646" r="44"/><circle cx="785" cy="834" r="40"/>'
  },
  {
    id: "left-thigh",
    label: "\u5DE6\u5927\u817F",
    jointId: "left-hip",
    legacyJoint: "ll",
    parentId: "torso",
    pivot: { x: 420, y: 900 },
    rotation: { min: -58, max: 58 },
    zIndex: 20,
    maskSvg: '<path d="M390 868 499 868 465 1088C459 1120 433 1138 400 1132 367 1126 351 1100 358 1068Z"/><circle cx="420" cy="900" r="49"/><circle cx="387" cy="1082" r="49"/>'
  },
  {
    id: "left-shin-foot",
    label: "\u5DE6\u5C0F\u817F\u4E0E\u811A",
    jointId: "left-knee",
    legacyJoint: "ll",
    parentId: "left-thigh",
    pivot: { x: 387, y: 1082 },
    rotation: { min: -72, max: 72 },
    zIndex: 19,
    maskSvg: '<path d="M399 1060C366 1057 344 1078 341 1112L318 1367C315 1402 336 1425 369 1428 402 1431 425 1410 428 1375L451 1121C454 1087 432 1063 399 1060Z"/><path d="M319 1355 424 1355 496 1429C507 1446 497 1465 476 1468L300 1467C278 1463 275 1440 290 1424Z"/><circle cx="387" cy="1082" r="49"/><circle cx="350" cy="1376" r="43"/>'
  },
  {
    id: "right-thigh",
    label: "\u53F3\u5927\u817F",
    jointId: "right-hip",
    legacyJoint: "rl",
    parentId: "torso",
    pivot: { x: 586, y: 900 },
    rotation: { min: -58, max: 58 },
    zIndex: 28,
    maskSvg: '<path d="M517 868 626 868 658 1068C665 1100 649 1126 616 1132 583 1138 557 1120 551 1088Z"/><circle cx="586" cy="900" r="49"/><circle cx="615" cy="1082" r="49"/>'
  },
  {
    id: "right-shin-foot",
    label: "\u53F3\u5C0F\u817F\u4E0E\u811A",
    jointId: "right-knee",
    legacyJoint: "rl",
    parentId: "right-thigh",
    pivot: { x: 615, y: 1082 },
    rotation: { min: -72, max: 72 },
    zIndex: 27,
    maskSvg: '<path d="M617 1060C584 1063 562 1087 565 1121L588 1375C591 1410 614 1431 647 1428 680 1425 701 1402 698 1367L675 1112C672 1078 650 1057 617 1060Z"/><path d="M592 1355 697 1355 726 1424C741 1440 738 1463 716 1467L540 1468C519 1465 509 1446 520 1429Z"/><circle cx="615" cy="1082" r="49"/><circle cx="646" cy="1376" r="43"/>'
  }
];
var rabbitParts = [
  { id: "body", label: "\u5154\u8EAF\u5E72", jointId: "body", legacyJoint: "root", parentId: null, pivot: { x: 700, y: 480 }, rotation: { min: -20, max: 20 }, zIndex: 30, maskSvg: '<path d="M327 300C374 268 422 258 470 270 525 224 619 213 710 235 828 264 902 340 889 437 878 526 787 568 660 552L463 516C385 502 330 455 312 392Z"/>' },
  { id: "head-ears", label: "\u5154\u5934\u4E0E\u53CC\u8033", jointId: "head", legacyJoint: "head", parentId: "body", pivot: { x: 350, y: 360 }, rotation: { min: -26, max: 26 }, zIndex: 34, maskSvg: '<path d="M180 275C231 234 314 236 363 282 411 327 401 407 347 450 295 491 212 475 176 420 144 371 148 315 180 275Z"/><path d="M231 282C188 226 160 139 183 57 252 102 287 183 279 276Z"/><path d="M276 270C260 197 273 112 325 53 360 133 340 226 316 292Z"/><circle cx="350" cy="360" r="42"/>' },
  { id: "tail", label: "\u5154\u5C3E", jointId: "tail", legacyJoint: "tail", parentId: "body", pivot: { x: 875, y: 360 }, rotation: { min: -34, max: 34 }, zIndex: 32, maskSvg: '<circle cx="895" cy="342" r="78"/>' },
  { id: "front-upper-leg", label: "\u5154\u524D\u817F\u4E0A\u8282", jointId: "front-shoulder", legacyJoint: "front", parentId: "body", pivot: { x: 441, y: 432 }, rotation: { min: -76, max: 76 }, zIndex: 40, maskSvg: '<path d="M421 413C452 398 480 416 484 449L470 585C466 612 444 625 416 617 390 609 380 586 387 558Z"/><circle cx="441" cy="432" r="45"/><circle cx="430" cy="595" r="41"/>' },
  { id: "front-lower-leg", label: "\u5154\u524D\u817F\u4E0B\u8282\u4E0E\u8DB3", jointId: "front-knee", legacyJoint: "front", parentId: "front-upper-leg", pivot: { x: 430, y: 595 }, rotation: { min: -88, max: 88 }, zIndex: 41, maskSvg: '<path d="M411 575C435 555 464 561 481 585L526 650C541 673 526 697 499 696L395 691C366 687 354 661 372 639Z"/><circle cx="430" cy="595" r="41"/>' },
  { id: "rear-thigh", label: "\u5154\u540E\u817F\u5927\u817F", jointId: "rear-hip", legacyJoint: "rear", parentId: "body", pivot: { x: 779, y: 440 }, rotation: { min: -76, max: 76 }, zIndex: 20, maskSvg: '<path d="M733 423C771 389 825 400 845 445 863 486 843 531 799 555L690 606C654 620 621 599 623 563 625 536 648 516 676 492Z"/><circle cx="779" cy="440" r="49"/><circle cx="704" cy="594" r="45"/>' },
  { id: "rear-shin-foot", label: "\u5154\u540E\u817F\u5C0F\u817F\u4E0E\u8DB3", jointId: "rear-knee", legacyJoint: "rear", parentId: "rear-thigh", pivot: { x: 704, y: 594 }, rotation: { min: -88, max: 88 }, zIndex: 19, maskSvg: '<path d="M704 573C748 545 796 560 812 599L840 646 936 665C971 674 973 705 940 717L780 720C746 717 729 700 721 678L676 621C662 602 676 584 704 573Z"/><circle cx="704" cy="594" r="45"/>' }
];
var tigerParts = [
  { id: "body", label: "\u517D\u8EAF\u5E72", jointId: "body", legacyJoint: "root", parentId: null, pivot: { x: 820, y: 690 }, rotation: { min: -20, max: 20 }, zIndex: 30, maskSvg: '<path d="M390 335C470 247 648 217 850 232 1076 248 1234 355 1238 510 1243 675 1078 747 842 715L548 664C430 642 353 571 340 470Z"/>' },
  { id: "head-ears", label: "\u517D\u5934\u4E0E\u8033", jointId: "head", legacyJoint: "head", parentId: "body", pivot: { x: 390, y: 430 }, rotation: { min: -28, max: 28 }, zIndex: 34, maskSvg: '<path d="M198 345C258 290 354 288 422 344 490 402 489 508 417 568 345 627 239 606 189 531 149 470 151 387 198 345Z"/><path d="M217 346 235 226 320 312 365 219 400 350"/><circle cx="405" cy="430" r="48"/>' },
  { id: "tail", label: "\u517D\u5C3E", jointId: "tail", legacyJoint: "tail", parentId: "body", pivot: { x: 1230, y: 483 }, rotation: { min: -62, max: 62 }, zIndex: 28, maskSvg: '<path d="M1209 346C1342 230 1453 270 1420 360 1392 435 1288 424 1230 483" stroke="#000" stroke-width="48" stroke-linecap="round" fill="none"/>' },
  { id: "front-upper-leg", label: "\u517D\u524D\u817F\u4E0A\u8282", jointId: "front-shoulder", legacyJoint: "front", parentId: "body", pivot: { x: 574, y: 572 }, rotation: { min: -76, max: 76 }, zIndex: 40, maskSvg: '<path d="M520 552 641 554 615 793 483 806Z"/><circle cx="574" cy="572" r="58"/><circle cx="548" cy="790" r="52"/>' },
  { id: "front-lower-leg", label: "\u517D\u524D\u817F\u4E0B\u8282\u4E0E\u722A", jointId: "front-knee", legacyJoint: "front", parentId: "front-upper-leg", pivot: { x: 548, y: 790 }, rotation: { min: -86, max: 86 }, zIndex: 41, maskSvg: '<path d="M479 770 610 770 670 871 445 876Z"/><circle cx="548" cy="790" r="52"/>' },
  { id: "rear-thigh", label: "\u517D\u540E\u817F\u5927\u817F", jointId: "rear-hip", legacyJoint: "rear", parentId: "body", pivot: { x: 1072, y: 572 }, rotation: { min: -76, max: 76 }, zIndex: 20, maskSvg: '<path d="M1002 559 1150 542 1120 792 970 806Z"/><circle cx="1072" cy="572" r="62"/><circle cx="1042" cy="790" r="54"/>' },
  { id: "rear-shin-foot", label: "\u517D\u540E\u817F\u5C0F\u817F\u4E0E\u722A", jointId: "rear-knee", legacyJoint: "rear", parentId: "rear-thigh", pivot: { x: 1042, y: 790 }, rotation: { min: -86, max: 86 }, zIndex: 19, maskSvg: '<path d="M966 770 1118 770 1215 867 940 876Z"/><circle cx="1042" cy="790" r="54"/>' }
];
var dragonParts = [
  { id: "dragon-body", label: "\u82CD\u9F99\u957F\u8EAF", jointId: "body", legacyJoint: "root", parentId: null, pivot: { x: 760, y: 500 }, rotation: { min: -20, max: 20 }, zIndex: 30, maskSvg: '<path d="M350 360C470 258 628 258 738 352 842 442 936 344 1128 360L1160 590C1015 682 862 654 756 570 638 476 522 602 370 570Z"/>' },
  { id: "dragon-head", label: "\u9F99\u9996\u53CC\u89D2", jointId: "head", legacyJoint: "head", parentId: "dragon-body", pivot: { x: 390, y: 430 }, rotation: { min: -32, max: 32 }, zIndex: 42, maskSvg: '<path d="M126 346C188 276 300 274 398 330 474 374 488 470 414 530 332 596 210 558 150 486 112 440 102 386 126 346Z"/><path d="M246 312 208 166 292 238 338 126 374 326Z"/><path d="M142 410 50 452 170 476Z"/><circle cx="390" cy="430" r="58"/>' },
  { id: "dragon-mane", label: "\u9B23\u6BDB\u987B\u9AEF", jointId: "mane", legacyJoint: "head", parentId: "dragon-head", pivot: { x: 286, y: 496 }, rotation: { min: -24, max: 24 }, zIndex: 44, maskSvg: '<path d="M228 454 292 438 342 486 324 570 282 530 238 590 246 520 188 548Z"/><circle cx="286" cy="496" r="34"/>' },
  { id: "dragon-tail-base", label: "\u9F99\u5C3E\u6839", jointId: "tail-base", legacyJoint: "tail", parentId: "dragon-body", pivot: { x: 1080, y: 480 }, rotation: { min: -48, max: 48 }, zIndex: 26, maskSvg: '<path d="M1034 420C1140 390 1260 414 1328 482L1302 598C1212 626 1118 580 1044 548Z"/><circle cx="1080" cy="480" r="58"/><circle cx="1260" cy="520" r="48"/>' },
  { id: "dragon-tail-tip", label: "\u9F99\u5C3E\u68A2", jointId: "tail-tip", legacyJoint: "tail", parentId: "dragon-tail-base", pivot: { x: 1260, y: 520 }, rotation: { min: -62, max: 62 }, zIndex: 25, maskSvg: '<path d="M1222 480C1334 430 1434 448 1500 514 1424 570 1340 602 1240 566Z"/><circle cx="1260" cy="520" r="48"/>' },
  { id: "front-upper-leg", label: "\u8FD1\u4FA7\u524D\u9F99\u817F", jointId: "front-shoulder", legacyJoint: "front", parentId: "dragon-body", pivot: { x: 600, y: 540 }, rotation: { min: -78, max: 78 }, zIndex: 40, maskSvg: '<path d="M548 516 656 514 626 766 520 776Z"/><circle cx="600" cy="540" r="54"/><circle cx="566" cy="754" r="48"/>' },
  { id: "front-claw", label: "\u8FD1\u4FA7\u524D\u9F99\u722A", jointId: "front-knee", legacyJoint: "front", parentId: "front-upper-leg", pivot: { x: 566, y: 754 }, rotation: { min: -88, max: 88 }, zIndex: 41, maskSvg: '<path d="M518 730 620 730 668 840 604 822 566 874 532 822 474 850Z"/><circle cx="566" cy="754" r="48"/>' },
  { id: "rear-upper-leg", label: "\u8FD1\u4FA7\u540E\u9F99\u817F", jointId: "rear-hip", legacyJoint: "rear", parentId: "dragon-body", pivot: { x: 960, y: 560 }, rotation: { min: -78, max: 78 }, zIndex: 38, maskSvg: '<path d="M902 532 1020 530 1038 780 918 786Z"/><circle cx="960" cy="560" r="58"/><circle cx="984" cy="766" r="50"/>' },
  { id: "rear-claw", label: "\u8FD1\u4FA7\u540E\u9F99\u722A", jointId: "rear-knee", legacyJoint: "rear", parentId: "rear-upper-leg", pivot: { x: 984, y: 766 }, rotation: { min: -88, max: 88 }, zIndex: 39, maskSvg: '<path d="M930 740 1038 740 1106 846 1032 826 990 884 950 826 888 854Z"/><circle cx="984" cy="766" r="50"/>' },
  { id: "front-far-leg", label: "\u8FDC\u4FA7\u524D\u9F99\u817F", jointId: "front-far", legacyJoint: "root", parentId: "dragon-body", pivot: { x: 700, y: 548 }, rotation: { min: -35, max: 35 }, zIndex: 16, maskSvg: '<path d="M654 522 746 524 764 790 662 790Z"/><circle cx="700" cy="548" r="46"/>' },
  { id: "rear-far-leg", label: "\u8FDC\u4FA7\u540E\u9F99\u817F", jointId: "rear-far", legacyJoint: "root", parentId: "dragon-body", pivot: { x: 1040, y: 558 }, rotation: { min: -35, max: 35 }, zIndex: 15, maskSvg: '<path d="M994 532 1088 532 1130 798 1026 802Z"/><circle cx="1040" cy="558" r="46"/>' }
];
var HUMAN_PROFILES = {
  human: { templateId: "prebuilt-human-civil-v2", scaleX: 0.96, scaleY: 1, translateX: 20, translateY: 0 },
  warrior: { templateId: "prebuilt-human-warrior-v2", scaleX: 1, scaleY: 1, translateX: 0, translateY: 0 },
  elder: { templateId: "prebuilt-human-elder-v2", scaleX: 0.9, scaleY: 0.98, translateX: 52, translateY: 24 },
  woman: { templateId: "prebuilt-human-dan-v2", scaleX: 0.86, scaleY: 0.99, translateX: 72, translateY: 12 },
  child: { templateId: "prebuilt-human-child-v2", scaleX: 0.76, scaleY: 0.82, translateX: 123, translateY: 250 }
};
var HUMAN_PROFILE_SHAPES = {
  human: {
    torso: '<path d="M365 304 430 280 574 288 638 324 664 430 654 812 624 924 388 924 344 812 346 420Z"/>',
    head: '<path d="M366 170C373 107 427 67 498 66 573 66 632 111 640 176 647 232 618 277 572 297L572 321 424 307 424 286C382 262 360 219 366 170Z"/><path d="M350 130 430 52 590 58 676 142 610 178 390 180Z"/>'
  },
  warrior: {
    torso: '<path d="M320 310 420 278 584 286 690 326 724 456 676 820 640 940 370 940 318 820 286 456Z"/><path d="M302 420 706 420 666 520 340 520Z"/>',
    head: '<path d="M352 174C360 98 424 54 504 56 590 58 650 112 654 184 658 246 622 286 574 310L426 310C380 278 346 236 352 174Z"/><path d="M320 138 390 46 504 18 620 48 704 142 630 182 376 182Z"/>'
  },
  elder: {
    torso: '<path d="M368 312 432 286 566 294 632 338 648 450 622 812 604 928 404 928 366 820 340 444Z"/><path d="M390 720 618 720 650 920 362 920Z"/>',
    head: '<path d="M378 176C386 112 438 76 500 78 566 80 620 124 626 186 630 240 604 278 560 304L432 304C392 276 372 232 378 176Z"/><path d="M414 294 472 306 452 430 514 384 558 438 580 306 610 292Z"/><path d="M386 134 442 72 568 78 638 142 594 174 414 176Z"/>'
  },
  woman: {
    torso: '<path d="M350 320 426 286 574 292 650 330 670 458 638 720 688 930 332 930 374 720 332 458Z"/><path d="M360 700 644 700 710 940 304 940Z"/>',
    head: '<path d="M376 174C382 106 436 68 502 70 570 72 624 118 630 184 634 240 606 282 562 306L432 306C394 276 370 232 376 174Z"/><path d="M350 150 426 70 574 74 664 154 602 184 404 184Z"/><path d="M576 94 646 36 630 138Z"/>'
  },
  child: {
    torso: '<path d="M354 330 426 296 576 300 648 336 660 450 632 790 618 918 390 918 360 790 342 450Z"/>',
    head: '<path d="M346 176C352 94 420 42 504 44 590 46 658 104 662 184 666 252 626 298 574 324L424 320C376 292 340 246 346 176Z"/><path d="M344 126 418 58 590 64 672 134 612 174 390 176Z"/>'
  }
};
var colorByPart = ["#c8922d", "#d8ab3d", "#396f9f", "#4e90cb", "#b94a3f", "#df594d", "#3e875c", "#52a56f", "#32744f", "#469765"];
function transformPoint(point, profile) {
  return { x: Math.round(point.x * profile.scaleX + profile.translateX), y: Math.round(point.y * profile.scaleY + profile.translateY) };
}
function humanManifest(role) {
  const profile = HUMAN_PROFILES[role.rig] || HUMAN_PROFILES.human;
  const shapes = HUMAN_PROFILE_SHAPES[role.rig] || HUMAN_PROFILE_SHAPES.human;
  const transform = `translate(${profile.translateX} ${profile.translateY}) scale(${profile.scaleX} ${profile.scaleY})`;
  const parts = humanParts.map((part) => ({ ...part, maskSvg: shapes[part.id] || part.maskSvg, pivot: transformPoint(part.pivot, profile), transform }));
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    roleId: role.id,
    roleName: role.name,
    rigKind: role.rig,
    templateId: profile.templateId,
    designRationale: `\u9884\u5236${role.rig}\u5206\u7C7B\u9AA8\u67B6\uFF1B\u89D2\u8272\u5DEE\u5F02\u4EA4\u7ED9\u76AE\u6599\u9020\u578B\u3002`,
    canvas: HUMAN_CANVAS,
    neutralFacing: "screen-left",
    parts,
    propAnchors: [
      { id: "left-hand", partId: "left-forearm-hand", point: transformPoint({ x: 214, y: 858 }, profile) },
      { id: "right-hand", partId: "right-forearm-hand", point: transformPoint({ x: 800, y: 858 }, profile) },
      { id: "waist", partId: "torso", point: transformPoint({ x: 520, y: 820 }, profile) }
    ],
    testPoses: [
      { id: "neutral", label: "\u4E2D\u7ACB\u62FC\u5408" },
      { id: "arm-extremes", label: "\u53CC\u81C2\u6700\u5927\u62AC\u8D77" },
      { id: "joint-flex", label: "\u8098\u819D\u6700\u5927\u5F2F\u66F2" }
    ]
  };
}
function animalManifest(role) {
  const parts = role.rig === "rabbit" ? rabbitParts : role.rig === "dragon" ? dragonParts : tigerParts;
  const templateId = role.rig === "rabbit" ? "prebuilt-animal-rabbit-v2" : role.rig === "dragon" ? "prebuilt-animal-dragon-v2" : role.rig === "tiger" ? "prebuilt-animal-tiger-v2" : "prebuilt-animal-quadruped-v2";
  const headPartId = role.rig === "dragon" ? "dragon-head" : "head-ears";
  const mouth = role.rig === "rabbit" ? { x: 250, y: 470 } : role.rig === "dragon" ? { x: 150, y: 430 } : { x: 220, y: 500 };
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    roleId: role.id,
    roleName: role.name,
    rigKind: role.rig,
    templateId,
    designRationale: `\u9884\u5236${role.rig}\u5206\u7C7B\u9AA8\u67B6\uFF1B\u89D2\u8272\u5DEE\u5F02\u4EA4\u7ED9\u76AE\u6599\u9020\u578B\u3002`,
    canvas: ANIMAL_CANVAS,
    neutralFacing: "screen-left",
    parts,
    propAnchors: [{ id: "mouth", partId: headPartId, point: mouth }],
    testPoses: [
      { id: "neutral", label: "\u4E2D\u7ACB\u62FC\u5408" },
      { id: "arm-extremes", label: "\u524D\u540E\u817F\u6700\u5927\u5C55\u5F00" },
      { id: "joint-flex", label: "\u817F\u6839\u6700\u5927\u5F2F\u66F2" }
    ]
  };
}
function createPrebuiltPuppetManifest(role) {
  const manifest = ["rabbit", "tiger", "dragon", "animal"].includes(role.rig) ? animalManifest(role) : humanManifest(role);
  const audit = validatePuppetManifest(manifest);
  if (!audit.passed) throw new Error(`${role.name}\u9884\u5236\u9AA8\u67B6\u5408\u540C\u4E0D\u5408\u683C\uFF1A${audit.issues.join("\uFF1B")}`);
  return manifest;
}
function createPrebuiltPuppetManifests(roles) {
  return Object.fromEntries(roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name)).map((role) => [role.id, createPrebuiltPuppetManifest(role)]));
}
function createLegacyPuppetManifests(roles) {
  return createPrebuiltPuppetManifests(roles);
}
function validatePuppetManifest(manifest) {
  const issues = [];
  const ids = /* @__PURE__ */ new Set();
  const byId = /* @__PURE__ */ new Map();
  const rootParts = manifest.parts.filter((part) => part.parentId === null);
  if (rootParts.length !== 1) issues.push("\u9AA8\u67B6\u5FC5\u987B\u4E14\u53EA\u80FD\u6709\u4E00\u4E2A\u6839\u88C1\u7247");
  manifest.parts.forEach((part) => {
    if (ids.has(part.id)) issues.push(`\u88C1\u7247 ${part.id} \u91CD\u590D`);
    ids.add(part.id);
    byId.set(part.id, part);
    if (!part.maskSvg.trim() || !/^<(path|circle|ellipse|rect|polygon|g)\b/.test(part.maskSvg.trim())) issues.push(`\u88C1\u7247 ${part.id} \u6CA1\u6709\u6709\u6548 SVG \u906E\u7F69`);
    if (part.maskSvg.length > 8e4) issues.push(`\u88C1\u7247 ${part.id} \u7684 SVG \u906E\u7F69\u8FC7\u957F`);
    const svgTags = Array.from(part.maskSvg.matchAll(/<\s*\/?\s*([A-Za-z][\w:-]*)/g), (match) => match[1].toLowerCase());
    if (/<!|<\?/.test(part.maskSvg) || svgTags.some((tag) => !["path", "circle", "ellipse", "rect", "polygon", "g"].includes(tag))) issues.push(`\u88C1\u7247 ${part.id} \u542B\u5408\u540C\u5916 SVG \u6807\u7B7E`);
    if (/<\/?(?:script|image|use|foreignObject|style|defs|clipPath|mask|filter|animate|set|text)\b|\b(?:href|xlink:href|on[a-z]+|style)\s*=|(?:javascript|data|https?):|url\s*\(/i.test(part.maskSvg)) issues.push(`\u88C1\u7247 ${part.id} \u542B\u4E0D\u5B89\u5168\u6216\u5916\u90E8 SVG \u5185\u5BB9`);
    if (part.pivot.x < 0 || part.pivot.x > manifest.canvas.width || part.pivot.y < 0 || part.pivot.y > manifest.canvas.height) issues.push(`\u88C1\u7247 ${part.id} \u8F6C\u8F74\u8D8A\u51FA\u753B\u5E03`);
    if (part.rotation.min >= part.rotation.max || part.rotation.min < -180 || part.rotation.max > 180) issues.push(`\u88C1\u7247 ${part.id} \u89D2\u5EA6\u9650\u5236\u65E0\u6548`);
  });
  manifest.parts.forEach((part) => {
    if (part.parentId && !ids.has(part.parentId)) issues.push(`\u88C1\u7247 ${part.id} \u7684\u7236\u88C1\u7247 ${part.parentId} \u4E0D\u5B58\u5728`);
  });
  manifest.parts.forEach((part) => {
    const visited = /* @__PURE__ */ new Set();
    let current = part;
    while (current?.parentId) {
      if (visited.has(current.id)) {
        issues.push(`\u88C1\u7247 ${part.id} \u7684\u7236\u5B50\u94FE\u5B58\u5728\u5FAA\u73AF`);
        break;
      }
      visited.add(current.id);
      current = byId.get(current.parentId);
    }
  });
  const exceptionalHuman = manifest.templateId.startsWith("luna-exceptional-") && !["rabbit", "tiger", "dragon", "animal"].includes(manifest.rigKind);
  const required = ["rabbit", "tiger", "dragon", "animal"].includes(manifest.rigKind) ? ["root", "front", "rear", "tail"] : exceptionalHuman ? ["root", "head"] : ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl"];
  const channels = new Set(manifest.parts.map((part) => part.legacyJoint));
  required.forEach((channel) => {
    if (!channels.has(channel)) issues.push(`\u7F3A\u5C11\u517C\u5BB9\u52A8\u4F5C\u901A\u9053 ${channel}`);
  });
  if (/^luna-(?:role|exceptional)-/.test(manifest.templateId)) {
    const animal = ["rabbit", "tiger", "dragon", "animal"].includes(manifest.rigKind);
    const minimum = animal ? 7 : exceptionalHuman ? 2 : 10;
    const maximum = animal ? 18 : 16;
    if (manifest.parts.length < minimum || manifest.parts.length > maximum) issues.push(`\u89D2\u8272 SVG \u9AA8\u67B6\u88C1\u7247\u6570\u5FC5\u987B\u5728 ${minimum}\u2014${maximum} \u4E4B\u95F4`);
    if (!channels.has("head")) issues.push("\u89D2\u8272 SVG \u9AA8\u67B6\u7F3A\u5C11 head \u52A8\u4F5C\u901A\u9053");
    if (manifest.rigKind === "dragon" && manifest.parts.filter((part) => part.legacyJoint === "tail").length < 2) issues.push("\u9F99\u5F62\u9AA8\u67B6\u5FC5\u987B\u81F3\u5C11\u6709\u4E24\u8282\u5C3E\u8EAF\u88C1\u7247");
  }
  manifest.propAnchors.forEach((anchor) => {
    if (!ids.has(anchor.partId)) issues.push(`\u9053\u5177\u6302\u70B9 ${anchor.id} \u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u88C1\u7247 ${anchor.partId}`);
    if (anchor.point.x < 0 || anchor.point.x > manifest.canvas.width || anchor.point.y < 0 || anchor.point.y > manifest.canvas.height) issues.push(`\u9053\u5177\u6302\u70B9 ${anchor.id} \u8D8A\u51FA\u753B\u5E03`);
  });
  return { schemaVersion: "1.0.0", passed: issues.length === 0, roleId: manifest.roleId, templateId: manifest.templateId, issues };
}
function svgGroup(part, fill) {
  return `<g${part.transform ? ` transform="${part.transform}"` : ""} fill="${fill}" stroke="#2a160f" stroke-width="9" stroke-linejoin="round">${part.maskSvg}</g>`;
}
function rigReferenceSvg(manifest) {
  const parts = [...manifest.parts].sort((left, right) => left.zIndex - right.zIndex);
  const pivots = manifest.parts.map((part) => `<g><circle cx="${part.pivot.x}" cy="${part.pivot.y}" r="28" fill="#f4e5ba" stroke="#26130d" stroke-width="8"/><circle cx="${part.pivot.x}" cy="${part.pivot.y}" r="12" fill="#b97524" stroke="#26130d" stroke-width="5"/></g>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${manifest.canvas.width}" height="${manifest.canvas.height}" viewBox="0 0 ${manifest.canvas.width} ${manifest.canvas.height}"><rect width="100%" height="100%" fill="#efe2c3"/>${parts.map((part, index) => svgGroup(part, colorByPart[index % colorByPart.length])).join("")}${pivots}</svg>`;
}
function rigMaskSvg(manifest) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${manifest.canvas.width}" height="${manifest.canvas.height}" viewBox="0 0 ${manifest.canvas.width} ${manifest.canvas.height}">${manifest.parts.map((part) => `<g${part.transform ? ` transform="${part.transform}"` : ""} fill="#fff">${part.maskSvg}</g>`).join("")}</svg>`;
}
async function ensureRigReference(manifest, cacheRoot) {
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
async function validatePuppetManifestGeometry(manifest) {
  const audit = validatePuppetManifest(manifest);
  if (!audit.passed) return audit;
  try {
    const masks = /* @__PURE__ */ new Map();
    for (const part of manifest.parts) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${manifest.canvas.width}" height="${manifest.canvas.height}" viewBox="0 0 ${manifest.canvas.width} ${manifest.canvas.height}"><g${part.transform ? ` transform="${part.transform}"` : ""} fill="#fff">${part.maskSvg}</g></svg>`;
      const raw = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let visible = 0;
      for (let index = 3; index < raw.data.length; index += raw.info.channels) if (raw.data[index] > 20) visible += 1;
      if (visible < manifest.canvas.width * manifest.canvas.height * 6e-4) audit.issues.push(`\u88C1\u7247 ${part.id} \u7684\u6709\u6548\u9762\u79EF\u8FC7\u5C0F`);
      masks.set(part.id, { data: raw.data, channels: raw.info.channels });
    }
    const radius = Math.max(18, Math.round(Math.min(manifest.canvas.width, manifest.canvas.height) * 0.018));
    const coverageNear = (mask, point) => {
      const covered = /* @__PURE__ */ new Set();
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
      if (childCoverage.size / expectedSamples < 0.08) audit.issues.push(`\u88C1\u7247 ${part.id} \u6CA1\u6709\u8986\u76D6\u81EA\u5DF1\u7684\u8F6C\u8F74`);
      if (!part.parentId) return;
      const parentMask = masks.get(part.parentId);
      if (!parentMask || !byId.has(part.parentId)) return;
      const parentCoverage = coverageNear(parentMask, part.pivot);
      if (parentCoverage.size / expectedSamples < 0.08) audit.issues.push(`\u7236\u88C1\u7247 ${part.parentId} \u6CA1\u6709\u8986\u76D6 ${part.id} \u7684\u8FDE\u63A5\u8F74`);
      let overlap = 0;
      childCoverage.forEach((pixel) => {
        if (parentCoverage.has(pixel)) overlap += 1;
      });
      if (overlap / expectedSamples < 0.05) audit.issues.push(`\u88C1\u7247 ${part.id} \u4E0E\u7236\u88C1\u7247 ${part.parentId} \u5728\u8F74\u5FC3\u5904\u91CD\u53E0\u4E0D\u8DB3`);
    });
  } catch (error) {
    audit.issues.push(`SVG \u9AA8\u67B6\u65E0\u6CD5\u7A33\u5B9A\u6805\u683C\u5316\uFF1A${error instanceof Error ? error.message : String(error)}`);
  }
  audit.passed = audit.issues.length === 0;
  return audit;
}
function visibleAlphaPixels(data, channels) {
  let count = 0;
  for (let index = 3; index < data.length; index += channels) if (data[index] > 20) count += 1;
  return count;
}
async function constrainSkinToRig(bytes, manifest) {
  const normalized = sharp(bytes).resize(manifest.canvas.width, manifest.canvas.height, { fit: "fill" }).ensureAlpha();
  const before = await normalized.clone().raw().toBuffer({ resolveWithObject: true });
  const mask = await sharp(Buffer.from(rigMaskSvg(manifest))).ensureAlpha().png().toBuffer();
  const maskedBytes = await normalized.clone().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  const after = await sharp(maskedBytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const maskRaw = await sharp(mask).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const visibleBefore = visibleAlphaPixels(before.data, before.info.channels);
  const visibleAfter = visibleAlphaPixels(after.data, after.info.channels);
  const maskPixels = visibleAlphaPixels(maskRaw.data, maskRaw.info.channels);
  const retainedRatio = visibleBefore ? visibleAfter / visibleBefore : 0;
  const maskCoverage = maskPixels ? visibleAfter / maskPixels : 0;
  const issues = [];
  if (maskCoverage < 0.48) issues.push("\u6807\u51C6\u88C1\u7247\u5185\u90E8\u6709\u6548\u76AE\u6599\u8986\u76D6\u4E0D\u8DB3");
  const audit = {
    schemaVersion: "1.0.0",
    passed: issues.length === 0,
    templateId: manifest.templateId,
    visiblePixelsBeforeMask: visibleBefore,
    visiblePixelsAfterMask: visibleAfter,
    maskPixels,
    retainedRatio: Number(retainedRatio.toFixed(4)),
    maskCoverage: Number(maskCoverage.toFixed(4)),
    issues
  };
  return { bytes: maskedBytes, audit };
}
var IDENTITY_MATRIX = [1, 0, 0, 1, 0, 0];
function multiplyMatrix(left, right) {
  return [
    left[0] * right[0] + left[2] * right[1],
    left[1] * right[0] + left[3] * right[1],
    left[0] * right[2] + left[2] * right[3],
    left[1] * right[2] + left[3] * right[3],
    left[0] * right[4] + left[2] * right[5] + left[4],
    left[1] * right[4] + left[3] * right[5] + left[5]
  ];
}
function rotationMatrix(degrees, pivot) {
  const radians = degrees * Math.PI / 180;
  const cosine = Math.cos(radians), sine = Math.sin(radians);
  return [cosine, sine, -sine, cosine, pivot.x - cosine * pivot.x + sine * pivot.y, pivot.y - sine * pivot.x - cosine * pivot.y];
}
function poseAngles(pose) {
  if (pose === "arm-extremes") return {
    "left-upper-arm": -68,
    "left-forearm-hand": -28,
    "right-upper-arm": 68,
    "right-forearm-hand": 28,
    lu: -68,
    lf: -28,
    ru: 68,
    rf: 28,
    ll: -12,
    rl: 12,
    front: -38,
    rear: 34,
    tail: 22
  };
  if (pose === "joint-flex") return {
    "left-upper-arm": 24,
    "left-forearm-hand": 92,
    "right-upper-arm": -24,
    "right-forearm-hand": -92,
    "left-thigh": 12,
    "left-shin-foot": 48,
    "right-thigh": -12,
    "right-shin-foot": -48,
    lu: 24,
    lf: 92,
    ru: -24,
    rf: -92,
    ll: 34,
    rl: -34,
    front: 44,
    rear: -42,
    tail: -24,
    head: 12
  };
  return {};
}
function poseMatrices(manifest, pose) {
  const angles = poseAngles(pose);
  const byId = new Map(manifest.parts.map((part) => [part.id, part]));
  const matrices = {};
  const resolve = (part) => {
    if (matrices[part.id]) return matrices[part.id];
    const parent = part.parentId ? byId.get(part.parentId) : void 0;
    const parentMatrix = parent ? resolve(parent) : IDENTITY_MATRIX;
    const parentPart = part.parentId ? byId.get(part.parentId) : void 0;
    const repeatedAnimalChannel = parentPart && parentPart.legacyJoint === part.legacyJoint && ["front", "rear", "tail"].includes(part.legacyJoint);
    const channelAngle = angles[part.legacyJoint] || 0;
    const requestedAngle = angles[part.id] ?? (repeatedAnimalChannel ? -channelAngle * 0.72 : channelAngle);
    const angle = Math.max(part.rotation.min, Math.min(part.rotation.max, requestedAngle));
    matrices[part.id] = multiplyMatrix(parentMatrix, rotationMatrix(angle, part.pivot));
    return matrices[part.id];
  };
  manifest.parts.forEach(resolve);
  return matrices;
}
function matrixAttribute(matrix) {
  return `matrix(${matrix.map((value) => Number(value.toFixed(6))).join(" ")})`;
}
async function renderRigTestSheet(bytes, manifest) {
  const source = `data:image/png;base64,${bytes.toString("base64")}`;
  const panelWidth = manifest.canvas.width;
  const panelHeight = manifest.canvas.height;
  const header = Math.max(56, Math.round(panelHeight * 0.055));
  const masks = manifest.parts.map((part) => `<mask id="mask-${part.id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${panelWidth}" height="${panelHeight}"><rect width="${panelWidth}" height="${panelHeight}" fill="#000"/><g${part.transform ? ` transform="${part.transform}"` : ""} fill="#fff">${part.maskSvg}</g></mask>`).join("");
  const panels = manifest.testPoses.map((pose, poseIndex) => {
    const matrices = poseMatrices(manifest, pose.id);
    const parts = [...manifest.parts].sort((left, right) => left.zIndex - right.zIndex).map((part) => `<g transform="${matrixAttribute(matrices[part.id])}"><image xlink:href="${source}" width="${panelWidth}" height="${panelHeight}" mask="url(#mask-${part.id})"/></g>`).join("");
    return `<g transform="translate(${poseIndex * panelWidth} ${header})"><rect width="${panelWidth}" height="${panelHeight}" fill="#efe2c3"/>${parts}</g><text x="${poseIndex * panelWidth + panelWidth / 2}" y="${Math.round(header * 0.68)}" text-anchor="middle" fill="#3b2117" font-family="sans-serif" font-size="${Math.round(header * 0.34)}">${pose.label}</text>`;
  }).join("");
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${panelWidth * manifest.testPoses.length}" height="${panelHeight + header}" viewBox="0 0 ${panelWidth * manifest.testPoses.length} ${panelHeight + header}"><defs>${masks}</defs><rect width="100%" height="100%" fill="#d9c59a"/>${panels}</svg>`;
  return sharp(Buffer.from(sheet)).png().toBuffer();
}
function rigPromptContract(manifest) {
  const parts = manifest.parts.map((part) => `${part.label}[${part.jointId}]`).join("\u3001");
  const anchors = manifest.propAnchors.map((anchor) => `${anchor.id}@${anchor.partId}(${anchor.point.x},${anchor.point.y})`).join("\u3001");
  return `\u9AA8\u67B6\u5408\u540C ${manifest.templateId}\uFF1A\u753B\u5E03 ${manifest.canvas.width}\xD7${manifest.canvas.height}\uFF1B\u5FC5\u987B\u4FDD\u6301 ${manifest.parts.length} \u4E2A\u88C1\u7247\u7684\u539F\u4F4D\u3001\u8F6E\u5ED3\u4E0E\u5706\u5FC3\uFF0C\u88C1\u7247\u4E3A ${parts}\uFF1B\u9053\u5177\u6302\u70B9\u4E3A ${anchors}\u3002\u5404\u88C1\u7247\u4E4B\u95F4\u7684\u5206\u754C\u548C\u94DC\u94C6\u9489\u5FC5\u987B\u6E05\u695A\uFF0C\u4E0D\u5F97\u628A\u4E0A\u81C2\u4E0E\u524D\u81C2\u3001\u8EAF\u5E72\u4E0E\u5934\u3001\u4E0A\u4E0B\u817F\u5408\u5E76\u3002`;
}
function inspectDirectorIntegrity(story, director) {
  const issues = [];
  const warnings = [];
  const roleIds = new Set(director.roles.map((role) => role.id));
  const roleNames = new Map(director.roles.map((role) => [role.name, role.id]));
  const settingIds = new Set(director.settings.map((setting) => setting.id));
  const propIds = new Set(director.props.map((prop) => prop.id));
  const requiredRoles = story.roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name));
  requiredRoles.forEach((role) => {
    if (!roleIds.has(role.id) && !roleNames.has(role.name)) issues.push(`\u539F\u4F5C\u89D2\u8272\u201C${role.name}\u201D(${role.id})\u6CA1\u6709\u8FDB\u5165\u76AE\u5F71\u89D2\u8272\u8868`);
  });
  director.roles.forEach((role) => {
    const identity = `${role.name} ${role.identity || ""}`;
    if (/武将|猛将|主将|霸王|将军|武士/.test(identity) && role.rig !== "warrior") issues.push(`\u89D2\u8272\u201C${role.name}\u201D\u662F\u6B66\u5C06\u8EAB\u6BB5\uFF0C\u4F46\u9AA8\u67B6\u9009\u62E9\u4E3A ${role.rig}`);
    if (/亚父|老者|年迈|老臣/.test(identity) && role.rig !== "elder") issues.push(`\u89D2\u8272\u201C${role.name}\u201D\u662F\u8001\u4EBA\u8C0B\u58EB\u8EAB\u6BB5\uFF0C\u4F46\u9AA8\u67B6\u9009\u62E9\u4E3A ${role.rig}`);
    if (/女子|夫人|妻|少女|侍女|公主|皇后/.test(identity) && role.rig !== "woman") issues.push(`\u89D2\u8272\u201C${role.name}\u201D\u662F\u5973\u6027\u8EAB\u6BB5\uFF0C\u4F46\u9AA8\u67B6\u9009\u62E9\u4E3A ${role.rig}`);
    if (/孩童|儿童|少年童子|小儿/.test(identity) && role.rig !== "child") issues.push(`\u89D2\u8272\u201C${role.name}\u201D\u662F\u513F\u7AE5\u8EAB\u6BB5\uFF0C\u4F46\u9AA8\u67B6\u9009\u62E9\u4E3A ${role.rig}`);
  });
  director.props.forEach((prop) => {
    if (!prop.ownerRoleId) issues.push(`\u9053\u5177\u201C${prop.name}\u201D(${prop.id})\u6CA1\u6709\u4E3B\u4EBA\u6216\u821E\u53F0\u5F52\u5C5E`);
    else if (prop.ownerRoleId !== "stage" && !roleIds.has(prop.ownerRoleId)) issues.push(`\u9053\u5177\u201C${prop.name}\u201D(${prop.id})\u7ED1\u5B9A\u4E86\u4E0D\u5B58\u5728\u7684\u89D2\u8272 ${prop.ownerRoleId}`);
    if (prop.ownerRoleId === "stage" && prop.attachTo !== "stage") issues.push(`\u9053\u5177\u201C${prop.name}\u201D\u6CA1\u6709\u4EBA\u7269\u4E3B\u4EBA\uFF0C\u5374\u8981\u6C42\u6302\u63A5\u5230 ${prop.attachTo}`);
    if (prop.ownerRoleId !== "stage" && prop.attachTo === "stage") issues.push(`\u9053\u5177\u201C${prop.name}\u201D\u6302\u5728\u821E\u53F0\uFF0C\u4E0D\u5E94\u540C\u65F6\u7ED1\u5B9A\u4EBA\u7269 ${prop.ownerRoleId}`);
    if (/无需独立|不需独立|手势|动作点|仅作为动作/.test(prop.name + " " + prop.prompt)) issues.push(`\u201C${prop.name}\u201D\u662F\u52A8\u4F5C\u800C\u975E\u72EC\u7ACB\u9053\u5177\uFF0C\u5FC5\u987B\u4ECE props \u79FB\u9664`);
  });
  director.settings.forEach((setting) => {
    const text = Object.values(setting).filter((value) => typeof value === "string").join(" ");
    director.props.forEach((prop) => {
      if (prop.name.length >= 2 && text.includes(prop.name)) issues.push(`\u573A\u666F ${setting.id} \u628A\u72EC\u7ACB\u9053\u5177\u201C${prop.name}\u201D\u753B\u8FDB\u4E86\u80CC\u666F`);
    });
  });
  director.scenes.forEach((scene, sceneIndex) => {
    const prefix = `\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D`;
    const castIds = new Set(scene.cast.map((entry) => entry.roleId));
    if (!settingIds.has(scene.settingId)) issues.push(`${prefix}\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u573A\u666F ${scene.settingId}`);
    scene.cast.forEach((entry) => {
      if (!roleIds.has(entry.roleId)) issues.push(`${prefix}\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u89D2\u8272 ${entry.roleId}`);
    });
    scene.props.forEach((id) => {
      if (!propIds.has(id)) issues.push(`${prefix}\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u9053\u5177 ${id}`);
    });
    if (!/^(narrator|旁白|叙述|说书人)$/.test(scene.speaker) && !roleIds.has(scene.speaker) && !roleNames.has(scene.speaker)) issues.push(`${prefix}\u8BF4\u8BDD\u8005 ${scene.speaker} \u4E0D\u5728\u89D2\u8272\u8868`);
    scene.props.forEach((id) => {
      const prop = director.props.find((candidate) => candidate.id === id);
      if (prop && prop.ownerRoleId !== "stage" && !castIds.has(prop.ownerRoleId)) issues.push(`${prefix}\u4F7F\u7528\u9053\u5177\u201C${prop.name}\u201D\uFF0C\u4F46\u4E3B\u4EBA ${prop.ownerRoleId} \u6CA1\u6709\u4E0A\u573A`);
    });
  });
  requiredRoles.forEach((role) => {
    const directorId = roleIds.has(role.id) ? role.id : roleNames.get(role.name);
    if (directorId && !director.scenes.some((scene) => scene.cast.some((entry) => entry.roleId === directorId))) issues.push(`\u89D2\u8272\u201C${role.name}\u201D\u5DF2\u5EFA\u6A21\uFF0C\u4F46\u6CA1\u6709\u5728\u4EFB\u4F55\u4E00\u5E55\u4E0A\u573A`);
  });
  const humanTemplates = new Set(director.roles.filter((role) => !["rabbit", "tiger", "dragon", "animal"].includes(role.rig)).map((role) => role.rig));
  if (director.roles.length >= 4 && humanTemplates.size < 2) warnings.push("\u591A\u4EBA\u5267\u53EA\u4F7F\u7528\u4E00\u79CD\u4EBA\u5F62\u9AA8\u67B6\uFF0C\u526A\u5F71\u8FA8\u8BC6\u5EA6\u53EF\u80FD\u4E0D\u8DB3");
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    passed: issues.length === 0,
    storyTitle: story.title,
    issues: Array.from(new Set(issues)),
    warnings,
    checkedRoleIds: director.roles.map((role) => role.id),
    checkedSceneCount: director.scenes.length
  };
}
function createMotionContract(blueprint, manifests) {
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    ownership: {
      workflow: "\u89D2\u8272\u3001\u9AA8\u67B6\u3001\u76AE\u6599\u3001\u821E\u53F0\u8D44\u4EA7\u4E0E\u7ED3\u6784\u9A8C\u6536",
      motion: "\u53E6\u4E00\u52A8\u4F5C\u8BBE\u8BA1\u6A21\u5757\u8D1F\u8D23\u5173\u8282\u8F68\u8FF9\u3001\u591A\u4EBA\u53CD\u5E94\u548C\u9053\u5177\u52A8\u4F5C",
      rule: "\u52A8\u4F5C\u6A21\u5757\u53EA\u5F15\u7528\u672C\u5408\u540C\u58F0\u660E\u7684\u89D2\u8272\u3001\u88C1\u7247\u3001\u5173\u8282\u3001\u6302\u70B9\u548C\u573A\u666F\uFF0C\u4E0D\u5F97\u91CD\u751F\u6216\u66FF\u6362\u76AE\u6599\u3002"
    },
    stage: { width: 1400, height: 820, entrances: { left: -160, right: 1560 }, visibleRange: { minX: 0, maxX: 1400 } },
    roles: Object.values(manifests).map((manifest) => ({
      roleId: manifest.roleId,
      roleName: manifest.roleName,
      rigKind: manifest.rigKind,
      templateId: manifest.templateId,
      parts: manifest.parts.map(({ id, label, jointId, legacyJoint, parentId, pivot, rotation, zIndex }) => ({ id, label, jointId, legacyJoint, parentId, pivot, rotation, zIndex })),
      propAnchors: manifest.propAnchors
    })),
    props: blueprint.props,
    scenes: blueprint.scenes.map((scene) => ({ title: scene.title, settingId: scene.settingId, cast: scene.cast, props: scene.props, speaker: scene.speaker, plain: scene.plain, source: scene.source, beats: scene.beats }))
  };
}
async function renderStageLayers(bytes) {
  const width = 1536, height = 864;
  const source = await sharp(bytes).resize(width, height, { fit: "fill" }).ensureAlpha().png().toBuffer();
  const hardMaskSvg = (top, bottom) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="0" y="${top}" width="${width}" height="${Math.max(0, bottom - top)}" fill="#fff"/></svg>`);
  const masks = {
    far: hardMaskSvg(0, Math.round(height * 0.54)),
    mid: hardMaskSvg(Math.round(height * 0.54), Math.round(height * 0.85)),
    foreground: hardMaskSvg(Math.round(height * 0.85), height)
  };
  const entries = await Promise.all(Object.keys(masks).map(async (id) => {
    const layer = await sharp(source).composite([{ input: masks[id], blend: "dest-in" }]).png().toBuffer();
    return [id, layer];
  }));
  const layers = Object.fromEntries(entries);
  const coverageEntries = await Promise.all(entries.map(async ([id, layer]) => {
    const raw = await sharp(layer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return [id, visibleAlphaPixels(raw.data, raw.info.channels) / (width * height)];
  }));
  const coverage = Object.fromEntries(coverageEntries);
  const actorZoneTop = Math.round(height * 0.65);
  const farZone = await sharp(layers.far).extract({ left: 0, top: actorZoneTop, width, height: height - actorZoneTop }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const farIntrusionInActorZone = visibleAlphaPixels(farZone.data, farZone.info.channels) / (width * (height - actorZoneTop));
  const issues = [];
  if (coverage.far < 0.45) issues.push("\u8FDC\u666F\u5C42\u6709\u6548\u753B\u9762\u4E0D\u8DB3");
  if (coverage.mid < 0.28) issues.push("\u4E2D\u666F\u5C42\u6709\u6548\u753B\u9762\u4E0D\u8DB3");
  if (coverage.foreground < 0.14) issues.push("\u524D\u666F\u5C42\u6709\u6548\u753B\u9762\u4E0D\u8DB3");
  if (farIntrusionInActorZone > 0.16) issues.push("\u8FDC\u666F\u4FB5\u5165\u4E0B\u90E8\u6F14\u5458\u6D3B\u52A8\u533A");
  return {
    layers,
    audit: {
      schemaVersion: "1.0.0",
      passed: issues.length === 0,
      width,
      height,
      coverage: Object.fromEntries(Object.entries(coverage).map(([id, value]) => [id, Number(value.toFixed(4))])),
      farIntrusionInActorZone: Number(farIntrusionInActorZone.toFixed(4)),
      issues
    }
  };
}
function createStageManifest(settings, settingAssets, stageLayers = {}) {
  return {
    schemaVersion: "1.0.0",
    workflowVersion: SKELETON_WORKFLOW_VERSION,
    coordinateSystem: { width: 1400, height: 820, groundLineY: 720 },
    settings: settings.map((setting) => ({
      ...setting,
      compositeUrl: stageLayers[String(setting.id)]?.compositeUrl || settingAssets[String(setting.id)],
      layers: stageLayers[String(setting.id)]?.layers,
      layerAudit: stageLayers[String(setting.id)]?.audit,
      layerContract: ["far", "mid", "actor", "prop", "foreground", "light-fx"],
      compatibilityMode: "\u73B0\u6709\u64AD\u653E\u5668\u7EE7\u7EED\u4F7F\u7528 compositeUrl\uFF1B\u8FDC\u666F\u3001\u4E2D\u666F\u3001\u524D\u666F\u900F\u660E\u56FE\u5DF2\u72EC\u7ACB\u4EA7\u51FA\uFF0C\u53EF\u4F9B\u5206\u5C42\u821E\u53F0\u76F4\u63A5\u6D88\u8D39\u3002"
    }))
  };
}

// vite.config.ts
var DIANJING_REASONING_MODEL = "gpt-5.6-luna";
var storySchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    era: { type: "string" },
    source: { type: "string" },
    sourceExcerpt: { type: "string" },
    experienceMode: { type: "string", enum: ["perspective", "revelation"] },
    dramaticEngine: { type: "string", enum: ["information-gap", "relationship", "emotion", "irony"] },
    emotionalCore: { type: "string", minLength: 12, maxLength: 100 },
    premise: { type: "string" },
    prologue: { type: "array", minItems: 7, maxItems: 12, items: { type: "string" } },
    sceneTitle: { type: "string" },
    sceneMoment: { type: "string", minLength: 12, maxLength: 42 },
    sceneRationale: { type: "string" },
    observations: { type: "array", minItems: 3, maxItems: 5, items: { type: "string" } },
    roles: {
      type: "array",
      minItems: 1,
      maxItems: 5,
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          identity: { type: "string", maxLength: 40 },
          anchorType: { type: "string", enum: ["figure", "artifact"] },
          anchorLabel: { type: "string", maxLength: 24 },
          x: { type: "number", minimum: 15, maximum: 85 },
          y: { type: "number", minimum: 15, maximum: 85 },
          known: { type: "array", minItems: 3, maxItems: 3, items: { type: "string", maxLength: 42 } },
          hears: { type: "string", maxLength: 42 },
          intent: { type: "string", maxLength: 30 },
          misbelief: { type: "string", maxLength: 80 },
          momentPrompt: { type: "string", maxLength: 42 },
          momentReveal: { type: "string", maxLength: 72 },
          sourceAction: { type: "string", maxLength: 100 },
          sourceActionPlain: { type: "string", maxLength: 52 },
          choiceLabel: { type: "string", maxLength: 24 },
          choiceResult: { type: "string", maxLength: 64 },
          relations: {
            type: "array",
            maxItems: 3,
            items: {
              type: "object",
              properties: { targetId: { type: "string" }, label: { type: "string" } },
              required: ["targetId", "label"],
              additionalProperties: false
            }
          }
        },
        required: ["id", "name", "identity", "anchorType", "anchorLabel", "x", "y", "known", "hears", "intent", "misbelief", "momentPrompt", "momentReveal", "sourceAction", "sourceActionPlain", "choiceLabel", "choiceResult", "relations"],
        additionalProperties: false
      }
    },
    epilogue: { type: "array", minItems: 2, maxItems: 6, items: { type: "string" } },
    aftermath: { type: "string" },
    artwork: { type: "string", enum: ["hongmen", "yueyang"] },
    imagePrompt: { type: "string" },
    motionPreset: { type: "string", enum: ["firelight", "mist", "dust", "rain", "still"] }
  },
  required: ["title", "era", "source", "sourceExcerpt", "experienceMode", "dramaticEngine", "emotionalCore", "premise", "prologue", "sceneTitle", "sceneMoment", "sceneRationale", "observations", "roles", "epilogue", "aftermath", "artwork", "imagePrompt", "motionPreset"],
  additionalProperties: false
};
var promptUrl = new URL("./prompts/story-compiler-v1.md", import.meta.url);
var roleCopyPromptUrl = new URL("./prompts/role-copy-editor-v1.md", import.meta.url);
var generatedImageDirectory = fileURLToPath(new URL("./public/generated", import.meta.url));
var publicAssetDirectory = fileURLToPath(new URL("./public/assets", import.meta.url));
var storyCacheDirectory = fileURLToPath(new URL("./.cache/stories", import.meta.url));
var hotspotCacheDirectory = fileURLToPath(new URL("./.cache/hotspots", import.meta.url));
var liveAssetRunDirectory = fileURLToPath(new URL("./.cache/live-assets", import.meta.url));
var roleCopyCacheDirectory = fileURLToPath(new URL("./.cache/role-copy", import.meta.url));
var shadowCacheDirectory = fileURLToPath(new URL("./.cache/shadow", import.meta.url));
var shadowRegistryPath = fileURLToPath(new URL("./.cache/shadow/registry.json", import.meta.url));
var shadowAssetDirectory = fileURLToPath(new URL("./public/generated/shadow", import.meta.url));
var generatedShadowPlayDirectory = fileURLToPath(new URL("./public/generated-shadowplays", import.meta.url));
var shadowWorkflowPath = fileURLToPath(new URL("../\u76AE\u5F71\u620F\u751F\u6210\u5668-\u5B8C\u6574\u5DE5\u4F5C\u6D41.md", import.meta.url));
var shouzhudaituMasterStylesPath = fileURLToPath(new URL("../shouzhudaitu-shadowplay/styles.css", import.meta.url));
var shadowRuntimeMasterPath = fileURLToPath(new URL("./shadow-runtime-master.js", import.meta.url));
var shadowTemplateId = "shouzhudaitu-complete-story-arc-v27";
var publicBasePath = `/${String(process.env.DIANJING_PUBLIC_BASE_PATH || "").replace(/^\/+|\/+$/g, "")}`.replace(/^\/$/, "");
var publicPath = (value) => `${publicBasePath}${value.startsWith("/") ? value : `/${value}`}`;
var allowedDeploymentHosts = String(process.env.DIANJING_ALLOWED_HOSTS || "").split(",").map((host) => host.trim()).filter(Boolean);
var book2worldUpstream = String(process.env.DIANJING_BOOK2WORLD_UPSTREAM || "http://127.0.0.1:4173").replace(/\/+$/, "");
var existingShadowExperienceRoots = /* @__PURE__ */ new Map([
  ["hongmen", fileURLToPath(new URL("../hongmen-shadowplay-full/", import.meta.url))],
  ["shouzhudaitu", fileURLToPath(new URL("../shouzhudaitu-shadowplay/", import.meta.url))],
  ["wusong", fileURLToPath(new URL("../wusong-tiger-shadowplay/", import.meta.url))],
  ["pipa", fileURLToPath(new URL("../pipa-tree-shadowplay/", import.meta.url))],
  ["juejiaoshu", fileURLToPath(new URL("../juejiaoshu-shadowplay/", import.meta.url))]
]);
var imageJobs = /* @__PURE__ */ new Map();
var storyJobs = /* @__PURE__ */ new Map();
var hotspotJobs = /* @__PURE__ */ new Map();
var roleCopyJobs = /* @__PURE__ */ new Map();
var shadowJobs = /* @__PURE__ */ new Map();
var sceneImageDeliveryJobs = /* @__PURE__ */ new Map();
var shadowDeliveryJobs = /* @__PURE__ */ new Map();
var storyDeliveryJobs = /* @__PURE__ */ new Map();
var shadowImageWaiters = [];
var shadowAuditWaiters = [];
var activeShadowImages = 0;
var activeShadowAudits = 0;
var shadowRegistryQueue = Promise.resolve();
var maxConcurrentShadowImages = Math.min(8, Math.max(1, Number(process.env.DIANJING_SHADOW_IMAGE_CONCURRENCY || 4) || 4));
var maxConcurrentShadowAudits = 3;
var localProxyKeyPromise;
function beginDeliveryJob(namespace, keySource, jobs, producer) {
  const id = createHash2("sha256").update(`${namespace}:${JSON.stringify(keySource)}`).digest("hex").slice(0, 24);
  const existing = jobs.get(id);
  if (existing && existing.status !== "failed") return existing;
  const job = { id, status: "queued", updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  jobs.set(id, job);
  void Promise.resolve().then(async () => {
    job.status = "running";
    job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    try {
      job.result = await producer(job);
      job.status = "complete";
    } catch (error) {
      job.error = error instanceof Error ? error.message : "\u540E\u53F0\u751F\u6210\u5931\u8D25";
      job.status = "failed";
    }
    job.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  });
  return job;
}
function sendDeliveryJob(response, job, created = false) {
  response.statusCode = created ? 202 : 200;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", "no-store");
  response.end(JSON.stringify({ jobId: job.id, status: job.status, progress: job.progress, result: job.result, error: job.error, updatedAt: job.updatedAt }));
}
async function dianjingApiKey() {
  const configured = process.env.DIANJING_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
  if (configured) return configured;
  localProxyKeyPromise ||= readFile2("/opt/homebrew/etc/cliproxyapi.conf", "utf8").then((content) => {
    const match = content.match(/^api-keys:\s*\n(?:[ \t]*(?:#.*)?\n)*[ \t]*-[ \t]*["']?([^"'\s#]+)/m);
    return match?.[1]?.trim() || void 0;
  }).catch(() => void 0);
  return localProxyKeyPromise;
}
var liveAssetRunQueues = /* @__PURE__ */ new Map();
function safeLiveAssetRunId(value) {
  const runId = typeof value === "string" ? value.trim() : "";
  return /^[a-f0-9]{24}$/.test(runId) ? runId : "";
}
function liveAssetManifestPath(runId) {
  return join2(liveAssetRunDirectory, runId, "manifest.json");
}
async function queueLiveAssetRun(runId, task) {
  const previous = liveAssetRunQueues.get(runId) || Promise.resolve();
  const current = previous.catch(() => void 0).then(task);
  liveAssetRunQueues.set(runId, current);
  try {
    await current;
  } finally {
    if (liveAssetRunQueues.get(runId) === current) liveAssetRunQueues.delete(runId);
  }
}
async function createLiveAssetRun(query) {
  const runId = randomBytes(12).toString("hex");
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const manifest = { schemaVersion: "1.0.0", runId, query, startedAt: now, updatedAt: now, receipts: [] };
  await mkdir2(join2(liveAssetRunDirectory, runId), { recursive: true });
  await writeFile2(liveAssetManifestPath(runId), JSON.stringify(manifest, null, 2), "utf8");
  return manifest;
}
async function readLiveAssetRun(runId) {
  const pending = liveAssetRunQueues.get(runId);
  if (pending) await pending.catch(() => void 0);
  return JSON.parse(await readFile2(liveAssetManifestPath(runId), "utf8"));
}
async function recordLiveAsset(runId, input, payload, writeCopy = true) {
  if (!safeLiveAssetRunId(runId)) return;
  await queueLiveAssetRun(runId, async () => {
    const directory = join2(liveAssetRunDirectory, runId);
    const bytes = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, "utf8");
    await mkdir2(directory, { recursive: true });
    if (writeCopy) await writeFile2(join2(directory, input.fileName), bytes);
    const manifest = JSON.parse(await readFile2(liveAssetManifestPath(runId), "utf8"));
    const receipt = {
      ...input,
      arrivedAt: (/* @__PURE__ */ new Date()).toISOString(),
      bytes: bytes.byteLength,
      sha256: createHash2("sha256").update(bytes).digest("hex")
    };
    manifest.receipts = [...manifest.receipts.filter((item) => item.id !== receipt.id), receipt].sort((left, right) => left.arrivedAt.localeCompare(right.arrivedAt));
    manifest.updatedAt = receipt.arrivedAt;
    await writeFile2(liveAssetManifestPath(runId), JSON.stringify(manifest, null, 2), "utf8");
  });
}
async function recordStoryLiveAssets(runId, story, origin) {
  if (!safeLiveAssetRunId(runId)) return;
  const roles = Array.isArray(story.roles) ? story.roles : [];
  const prologue = Array.isArray(story.prologue) ? story.prologue : [];
  const epilogue = Array.isArray(story.epilogue) ? story.epilogue : [];
  const structure = {
    title: story.title,
    era: story.era,
    source: story.source,
    sceneTitle: story.sceneTitle,
    roleCount: roles.length,
    roles: roles.map((role) => {
      const value = role && typeof role === "object" ? role : {};
      return { id: value.id, name: value.name, identity: value.identity };
    })
  };
  await recordLiveAsset(runId, {
    id: "story",
    kind: "story",
    label: "\u6545\u4E8B\u7ED3\u6784",
    fileName: "\u6545\u4E8B\u7ED3\u6784.json",
    summary: `${roles.length}\u4F4D\u4EBA\u7269\u5DF2\u7F16\u6392`,
    count: 1,
    total: 1,
    origin
  }, JSON.stringify(structure, null, 2));
  await recordLiveAsset(runId, {
    id: "narrative",
    kind: "narrative",
    label: "\u524D\u60C5\u4E0E\u5C3E\u58F0",
    fileName: "\u524D\u60C5\u4E0E\u5C3E\u58F0.json",
    summary: `${prologue.length + epilogue.length}\u6BB5\u5DF2\u7F16\u6392`,
    count: 2,
    total: 2,
    origin
  }, JSON.stringify({ prologue, epilogue }, null, 2));
}
async function recordSceneImageLiveAsset(runId, output) {
  if (!safeLiveAssetRunId(runId)) return;
  const fileName = output.imageUrl.split("/").pop()?.split("?")[0] || "";
  if (!/^[a-f0-9]{16,64}\.(png|jpg|jpeg|webp)$/.test(fileName)) return;
  const bytes = await readFile2(join2(generatedImageDirectory, fileName));
  await recordLiveAsset(runId, {
    id: "main-image",
    kind: "image",
    label: "\u552F\u4E00\u4E3B\u753B\u9762",
    fileName,
    summary: output.cached ? "\u4E3B\u753B\u9762\u5DF2\u4ECE\u751F\u6210\u5B58\u6863\u62B5\u8FBE" : "\u4E3B\u753B\u9762\u5DF2\u751F\u6210",
    count: 1,
    total: 1,
    origin: output.cached ? "cache" : "generated",
    previewUrl: output.imageUrl
  }, bytes, false);
}
async function recordHotspotLiveAsset(runId, hotspots, origin = "generated") {
  if (!safeLiveAssetRunId(runId)) return;
  const payload = JSON.stringify({ hotspots }, null, 2);
  await recordLiveAsset(runId, {
    id: "hotspots",
    kind: "hotspots",
    label: "\u4EBA\u7269\u70ED\u70B9",
    fileName: "\u4EBA\u7269\u70ED\u70B9.json",
    summary: `${hotspots.length}\u4E2A\u70B9\u51FB\u70B9\u5DF2\u6821\u51C6`,
    count: hotspots.length,
    total: hotspots.length,
    origin
  }, payload);
}
async function recordCuratedLiveAssets(runId, story) {
  await recordStoryLiveAssets(runId, story, "curated");
  const imageUrl = typeof story.imageUrl === "string" ? story.imageUrl : "";
  const fileName = imageUrl.split("/").pop()?.split("?")[0] || "";
  if (/^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp)$/.test(fileName)) {
    const bytes = await readFile2(join2(publicAssetDirectory, fileName));
    await recordLiveAsset(runId, {
      id: "main-image",
      kind: "image",
      label: "\u552F\u4E00\u4E3B\u753B\u9762",
      fileName,
      summary: "\u6837\u677F\u4E3B\u753B\u9762\u5DF2\u8BFB\u53D6",
      count: 1,
      total: 1,
      origin: "curated",
      previewUrl: imageUrl
    }, bytes, false);
  }
  const roles = Array.isArray(story.roles) ? story.roles : [];
  const hotspots = roles.flatMap((role) => {
    const id = typeof role.id === "string" ? role.id : "";
    const x = Number(role.x), y = Number(role.y);
    return id && Number.isFinite(x) && Number.isFinite(y) ? [{ id, x, y }] : [];
  });
  if (hotspots.length) await recordHotspotLiveAsset(runId, hotspots, "curated");
}
var shlUpstreamTimeoutMs = 2e4;
async function shlApiKey() {
  const configured = process.env.SHL_OPEN_DATA_API_KEY?.trim();
  if (configured) return configured;
  try {
    const environment = await readFile2(fileURLToPath(new URL("../zaojing/.env", import.meta.url)), "utf8");
    const raw = environment.match(/^SHL_OPEN_DATA_API_KEY\s*=\s*(.+)$/m)?.[1]?.trim();
    return raw?.replace(/^(['"])(.*)\1$/, "$2") || void 0;
  } catch {
    return void 0;
  }
}
function shlRows(payload) {
  if (Array.isArray(payload)) return payload.filter((item) => Boolean(item) && typeof item === "object");
  if (!payload || typeof payload !== "object") return [];
  const record = payload;
  for (const key of ["data", "rows", "list", "records", "@graph"]) {
    if (!(key in record)) continue;
    const value = record[key];
    const rows = shlRows(value);
    if (rows.length) return rows;
  }
  return ["uri", "@id", "dtitle", "title", "fname", "label"].some((key) => key in record) ? [record] : [];
}
function shlText(value) {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (Array.isArray(value)) return value.map(shlText).find(Boolean) || "";
  if (value && typeof value === "object") {
    const record = value;
    return shlText(record["@value"] ?? record.value ?? record.label ?? record.title ?? "");
  }
  return "";
}
function shlHttps(value) {
  const url = shlText(value);
  return /^https?:\/\//.test(url) ? url.replace(/^http:/, "https:") : "";
}
function shlNormalize(value) {
  return value.normalize("NFKC").replace(/[《》〈〉\s]/g, "").replace(/記/g, "\u8BB0").replace(/傳/g, "\u4F20").replace(/說/g, "\u8BF4").replace(/國/g, "\u56FD").replace(/韓/g, "\u97E9").replace(/項/g, "\u9879").toLowerCase();
}
function shlWorkTerms(input) {
  const bracketed = [...input.source.matchAll(/《([^》]+)》/g)].map((match) => match[1]);
  const raw = [...bracketed, input.source, input.title, input.query].map((value) => value.replace(/[《》]/g, "").split(/[·：:，,。]/)[0].trim()).filter((value) => value.length >= 2 && value.length <= 24);
  const variants = { "\u53F2\u8BB0": "\u53F2\u8A18", "\u6C34\u6D52\u4F20": "\u6C34\u6EF8\u50B3", "\u4E16\u8BF4\u65B0\u8BED": "\u4E16\u8AAA\u65B0\u8A9E", "\u97E9\u975E\u5B50": "\u97D3\u975E\u5B50", "\u9879\u810A\u8F69\u5FD7": "\u9805\u810A\u8ED2\u5FD7" };
  return [...new Set(raw.flatMap((value) => [value, variants[value]].filter((item) => Boolean(item))))].slice(0, 3);
}
function shlProxyUrls() {
  return [...new Set([
    process.env.SHL_HTTP_PROXY?.trim(),
    process.env.HTTPS_PROXY?.trim(),
    process.env.https_proxy?.trim(),
    "http://127.0.0.1:7897"
  ].filter((value) => Boolean(value)))];
}
function fetchShlJsonWithCurl(url, proxy, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn("/usr/bin/curl", [
      "--silent",
      "--show-error",
      "--fail-with-body",
      "--location",
      "--connect-timeout",
      "3",
      "--max-time",
      Math.max(1, timeoutMs / 1e3).toFixed(1),
      "--proxy",
      proxy,
      "--config",
      "-"
    ], { stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout = `${stdout}${String(chunk)}`.slice(0, 4e6);
    });
    child.stderr.on("data", (chunk) => {
      stderr = `${stderr}${String(chunk)}`.slice(-800);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || `curl_${code}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new Error("invalid_json"));
      }
    });
    const escapedUrl = url.toString().replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    child.stdin.end(`url = "${escapedUrl}"
header = "accept: application/json"
header = "user-agent: Dianjing-SHL-Ancient-Reference/2.0"
`);
  });
}
async function fetchShlDataset(endpoint, dataset, query, params, apiKey, deadline) {
  const failures = [];
  for (const host of ["data1.library.sh.cn", "data.library.sh.cn"]) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const url = new URL(`https://${host}${endpoint}`);
    Object.entries({ ...params, key: apiKey }).forEach(([key, value]) => url.searchParams.set(key, value));
    const acceptPayload = (payload, transport) => {
      const providerResult = payload && typeof payload === "object" ? shlText(payload.result) : "";
      if (providerResult && providerResult !== "0" && providerResult !== "1") throw new Error(`SHL_${providerResult}`);
      const rows = shlRows(payload);
      return { endpoint, dataset, query, status: rows.length ? "returned" : "empty", rows, transport };
    };
    for (const proxy of shlProxyUrls()) {
      try {
        return acceptPayload(await fetchShlJsonWithCurl(url, proxy, Math.min(12e3, deadline - Date.now())), "official-proxy");
      } catch (error) {
        failures.push(`proxy:${error instanceof Error ? error.message : "failed"}`);
      }
      if (Date.now() >= deadline) break;
    }
    if (Date.now() >= deadline) break;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), Math.min(4500, deadline - Date.now()));
    try {
      const response = await fetch(url, { headers: { accept: "application/json", "user-agent": "Dianjing-SHL-Ancient-Reference/1.0" }, signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP_${response.status}`);
      return acceptPayload(await response.json(), "direct");
    } catch (error) {
      failures.push(`direct:${error instanceof Error ? error.message : "failed"}`);
    } finally {
      clearTimeout(timeout);
    }
  }
  return { endpoint, dataset, query, status: "failed", rows: [], failureReason: failures.join(" | ").slice(0, 600) || "deadline" };
}
function shlTitleScore(title, terms) {
  const normalized = shlNormalize(title).replace(/(?:二十|十|[一二三四五六七八九十百]+)卷.*$/, "");
  return Math.max(0, ...terms.map((term) => {
    const needle = shlNormalize(term);
    if (!needle) return 0;
    if (normalized === needle) return 100;
    if (normalized.startsWith(needle)) return 80;
    if (normalized.includes(needle)) return 50;
    return 0;
  }));
}
async function queryShlReference(input) {
  const deadline = Date.now() + shlUpstreamTimeoutMs;
  const apiKey = await shlApiKey();
  const terms = shlWorkTerms(input);
  const primaryTerm = terms[0] || input.title || input.query;
  if (!apiKey) return { provider: "\u4E0A\u6D77\u56FE\u4E66\u9986\u5F00\u653E\u6570\u636E", dataset: "\u53E4\u7C4D\u77E5\u8BC6\u5E93", query: primaryTerm, connected: false, apiKeyUsed: false, resultCount: 0, highlights: [], matches: [], records: [], queries: [], checkedAt: (/* @__PURE__ */ new Date()).toISOString(), referenceUrl: "https://data1.library.sh.cn/developguide", sourceBoundary: "\u672A\u53D6\u5F97\u4E0A\u56FE\u6570\u636E\u65F6\u81EA\u52A8\u6CBF\u7528\u539F\u7F16\u8BD1\u7ED3\u679C\uFF1B\u4E0D\u8BA9\u5916\u90E8\u8D44\u6599\u963B\u65AD\u4E09\u4E2A\u4F53\u9A8C\u3002" };
  const initialCalls = [];
  terms.slice(0, 2).forEach((term) => {
    initialCalls.push(fetchShlDataset("/gj/webapi/works", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1", term, { title: term, pageth: "1", pageSize: "8" }, apiKey, deadline));
    initialCalls.push(fetchShlDataset("/gj/webapi/instances", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u7248\u672C\u5B9E\u4F8B", term, { freetext: term, pageth: "1", pageSize: "5" }, apiKey, deadline));
  });
  input.people.filter((name) => name.length >= 2 && name.length <= 8).slice(0, 3).forEach((name) => {
    initialCalls.push(fetchShlDataset("/persons/data", "\u57FA\u7840\u77E5\u8BC6\u5E93 \xB7 \u4EBA\u7269", name, { fname: name, pageth: "1", pageSize: "3" }, apiKey, deadline));
  });
  const initial = await Promise.all(initialCalls);
  const liveWorkRows = () => initial.filter((result) => result.endpoint === "/gj/webapi/works").flatMap((result) => result.rows);
  let workRows = liveWorkRows();
  const hasCanonicalWork = () => workRows.some((row) => shlTitleScore(shlText(row.dtitle ?? row.title), terms) >= 100);
  if (!hasCanonicalWork() && Date.now() < deadline) {
    const instanceTitles = [...new Map(initial.filter((result) => result.endpoint === "/gj/webapi/instances").flatMap((result) => result.rows).map((row) => shlText(row.dtitle ?? row.title)).filter((title) => title && shlTitleScore(title, terms) >= 80).map((title) => [shlNormalize(title), title])).values()].slice(0, 2);
    const canonicalCalls = await Promise.all(instanceTitles.map((title) => fetchShlDataset(
      "/gj/webapi/works",
      "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u6B63\u5178\u4F5C\u54C1\u53CD\u67E5",
      title,
      { title, pageth: "1", pageSize: "8" },
      apiKey,
      deadline
    )));
    initial.push(...canonicalCalls);
    workRows = liveWorkRows();
  }
  workRows = [...new Map(workRows.sort((a, b) => shlTitleScore(shlText(b.dtitle ?? b.title), terms) - shlTitleScore(shlText(a.dtitle ?? a.title), terms)).map((row) => [shlHttps(row.uri ?? row["@id"]) || shlText(row.dtitle ?? row.title), row])).values()].slice(0, 8);
  let retrievalMode = "official_live";
  if (!workRows.length) {
    retrievalMode = "verified_official_snapshot";
    try {
      const snapshot = JSON.parse(await readFile2(new URL("./data/shl-ancient-work-snapshot.json", import.meta.url), "utf8"));
      const needles = terms.map(shlNormalize);
      workRows = (snapshot.records || []).filter((row) => {
        const title = shlNormalize(shlText(row.dtitle));
        const canonical = shlNormalize(shlText(row.canonical));
        return needles.some((needle) => title.includes(needle) || needle.includes(canonical));
      }).slice(0, 8);
      if (workRows.length) initial.push({ endpoint: "/gj/webapi/works", dataset: "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1", query: primaryTerm, status: "returned", rows: workRows });
    } catch {
    }
  }
  const workUri = workRows.map((row) => shlHttps(row.uri ?? row["@id"])).find(Boolean);
  const chained = workUri ? await Promise.all([
    fetchShlDataset("/gj/webapi/workInfo", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1\u8BE6\u60C5", workUri, { uri: workUri }, apiKey, deadline),
    fetchShlDataset("/gj/webapi/instancesDisplayInfo", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1\u7248\u672C", workUri, { uri: workUri }, apiKey, deadline),
    fetchShlDataset("/gj/webapi/workPersons", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u8D23\u4EFB\u8005", workUri, { uri: workUri }, apiKey, deadline),
    fetchShlDataset("/gj/webapi/workAnnotations", "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1\u6E90\u6D41", workUri, { uri: workUri }, apiKey, deadline)
  ]) : [];
  const allResults = [...initial, ...chained];
  const records = [];
  const seen = /* @__PURE__ */ new Set();
  const addRecord = (record) => {
    const key = `${record.kind}:${record.url || record.title}`;
    if (!record.title || seen.has(key)) return;
    seen.add(key);
    records.push(record);
  };
  workRows.slice(0, 5).forEach((row, index) => addRecord({
    id: `work-${index}`,
    kind: "work",
    dataset: "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1",
    title: shlText(row.dtitle ?? row.title),
    description: "\u4E0A\u56FE\u53E4\u7C4D\u4F5C\u54C1\u76EE\u5F55\u8BB0\u5F55",
    url: shlHttps(row.uri ?? row["@id"]),
    matchedBy: primaryTerm,
    freshness: retrievalMode === "official_live" ? "live" : "workspace-cache"
  }));
  allResults.filter((result) => result.endpoint === "/gj/webapi/instances" || result.endpoint === "/gj/webapi/instancesDisplayInfo").flatMap((result) => result.rows.slice(0, 4).map((row, index) => ({ result, row, index }))).forEach(({ result, row, index }) => addRecord({
    id: `instance-${index}-${records.length}`,
    kind: "instance",
    dataset: result.dataset,
    title: shlText(row.dtitle ?? row.title) || primaryTerm,
    description: [shlText(row.edition), shlText(row.label), shlText(row.temporalValue), shlText(row.description)].filter(Boolean).join(" \xB7 ").slice(0, 180),
    url: shlHttps(row.uri ?? row["@id"]),
    matchedBy: result.query,
    freshness: "live"
  }));
  allResults.filter((result) => result.endpoint === "/persons/data" || result.endpoint === "/gj/webapi/workPersons").flatMap((result) => result.rows.slice(0, 3).map((row, index) => ({ result, row, index }))).forEach(({ result, row, index }) => addRecord({
    id: `person-${index}-${records.length}`,
    kind: "person",
    dataset: result.dataset,
    title: shlText(row.fname ?? row.label ?? row.name),
    description: [shlText(row.temporalValue), shlText(row.start), shlText(row.end), shlText(row.speciality), shlText(row.briefBiography)].filter(Boolean).join(" \xB7 ").slice(0, 180),
    url: shlHttps(row.uri ?? row["@id"]),
    matchedBy: result.query,
    freshness: "live"
  }));
  allResults.filter((result) => result.endpoint === "/gj/webapi/workAnnotations").flatMap((result) => result.rows.slice(0, 4).map((row, index) => ({ result, row, index }))).forEach(({ result, row, index }) => addRecord({
    id: `annotation-${index}-${records.length}`,
    kind: "annotation",
    dataset: result.dataset,
    title: shlText(row.title ?? row.source?.title) || "\u4F5C\u54C1\u6E90\u6D41\u8BB0\u5F55",
    description: [shlText(row.sourceCreator), shlText(row.sourceTime), shlText(row.hasBody)].filter(Boolean).join(" \xB7 ").slice(0, 180),
    url: shlHttps(row.uri ?? row["@id"]),
    matchedBy: result.query,
    freshness: "live"
  }));
  records.sort((a, b) => shlTitleScore(b.title, terms) - shlTitleScore(a.title, terms));
  const detail = chained.find((result) => result.endpoint === "/gj/webapi/workInfo")?.rows[0];
  const classifications = detail && Array.isArray(detail.hasClassification) ? detail.hasClassification.length : 0;
  const annotations = detail && Array.isArray(detail.hasAnnotation) ? detail.hasAnnotation.length : 0;
  const matches = records.filter((record) => record.kind === "work").map((record) => ({ title: record.title, uri: record.url }));
  const queries = allResults.map((result) => ({
    endpoint: result.endpoint,
    dataset: result.dataset,
    query: result.query,
    status: result.status,
    resultCount: result.rows.length,
    transport: result.transport,
    failureReason: result.failureReason
  }));
  const referenceUrl = records.map((record) => record.url).find(Boolean) || "https://data1.library.sh.cn/developguide";
  return {
    provider: "\u4E0A\u6D77\u56FE\u4E66\u9986\u5F00\u653E\u6570\u636E",
    dataset: "\u53E4\u7C4D\u77E5\u8BC6\u5E93 \xB7 \u4F5C\u54C1 / \u7248\u672C / \u8D23\u4EFB\u8005",
    query: primaryTerm,
    connected: records.length > 0,
    apiKeyUsed: true,
    resultCount: records.length,
    highlights: records.slice(0, 3).map((record) => record.title),
    matches,
    records,
    queries,
    workInfo: detail ? { title: shlText(detail.title) || matches[0]?.title || primaryTerm, classificationCount: classifications, annotationCount: annotations } : void 0,
    retrievalMode,
    checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
    referenceUrl,
    sourceUse: matches.length ? `\u4EE5\u300A${primaryTerm}\u300B\u4E3A\u68C0\u7D22\u8BCD\uFF0C\u8FD4\u56DE ${matches.length} \u6761\u76F8\u5173\u4F5C\u54C1\u3001\u8BC4\u70B9\u6216\u6CE8\u758F\u8BB0\u5F55\uFF1B\u7A33\u5B9A\u4F5C\u54C1 URI \u88AB\u653E\u5230\u539F\u6587\u65C1\uFF0C\u4F5C\u4E3A\u51FA\u5904\u548C\u76EE\u5F55\u8C31\u7CFB\u7684\u53EF\u56DE\u67E5\u951A\u70B9\u3002` : `\u5DF2\u7528\u300A${primaryTerm}\u300B\u67E5\u8BE2\u4E0A\u56FE\u53E4\u7C4D\u4F5C\u54C1\u4E0E\u7248\u672C\u76EE\u5F55\uFF1B\u6CA1\u6709\u7528\u76F8\u4F3C\u9898\u540D\u5F3A\u884C\u66FF\u4EE3\u539F\u5178\u3002`,
    epilogueUse: records.length ? `\u7ED3\u5C40\u590D\u76D8\u8BFB\u53D6\u4E86 ${records.length} \u6761\u4F5C\u54C1\u3001\u7248\u672C\u3001\u8D23\u4EFB\u8005\u6216\u6E90\u6D41\u8BC1\u636E\uFF0C\u7528\u6765\u8BF4\u660E\u6545\u4E8B\u7684\u5178\u7C4D\u5F52\u5C5E\u4E0E\u6D41\u4F20\u7EBF\u7D22\u3002` : "\u7ED3\u5C40\u590D\u76D8\u4FDD\u7559\u672C\u6B21\u67E5\u8BE2\u8FB9\u754C\uFF1A\u672A\u547D\u4E2D\u7684\u8D44\u6599\u4E0D\u4F1A\u88AB\u7F16\u9020\u6210\u53F2\u5B9E\u3002",
    sourceBoundary: "\u4E0A\u56FE\u53E4\u7C4D\u4F5C\u54C1\u3001\u7248\u672C\u5B9E\u4F8B\u3001\u8D23\u4EFB\u8005\u4E0E\u6E90\u6D41\u6570\u636E\u5728\u4E0B\u6E38\u7F16\u8BD1\u524D\u7528\u4E8E\u539F\u5178\u8EAB\u4EFD\u7EA6\u675F\uFF0C\u5E76\u8FDB\u5165\u4E3B\u753B\u9762\u3001\u76AE\u5F71\u4E0E\u50CF\u7D20\u6E38\u620F\u7684\u6765\u6E90\u8BC1\u636E\uFF1B\u76EE\u5F55\u8BC1\u636E\u4E0D\u5192\u5145\u9010\u5B57\u5168\u6587\uFF0C\u60C5\u5883\u5316\u5FC3\u7406\u4ECD\u660E\u786E\u5C5E\u4E8E\u53D9\u4E8B\u91CD\u6784\u3002"
  };
}
var shadowPerformanceSchema = {
  type: "object",
  properties: {
    school: { type: "string", enum: ["\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u8868\u6F14\u8BED\u6C47\u53C2\u8003"] },
    vocal: { type: "string", enum: ["\u5FF5\u767D", "\u89D2\u8272\u767D"] },
    intent: { type: "string" },
    decisiveAction: { type: "string" },
    stagePicture: { type: "string" },
    phrases: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        properties: {
          at: { type: "number", minimum: 0, maximum: 1 },
          purpose: { type: "string", enum: ["prepare", "decisive", "reaction", "freeze"] },
          name: { type: "string" },
          action: { type: "string" },
          cue: { type: "string", enum: ["clapper", "small-gong", "drum", "gong", "strings", "silence"] },
          technique: { type: "string", enum: ["enter", "gesture", "three-raises", "sword-dance", "rush", "strike", "drink", "bow", "recoil", "exit", "freeze"] },
          actionId: { type: "string" },
          actorRoleId: { type: "string" },
          reactionActionId: { type: "string" },
          responderRoleId: { type: "string" },
          propId: { type: "string" }
        },
        required: ["at", "purpose", "name", "action", "cue", "technique", "actionId", "actorRoleId", "reactionActionId", "responderRoleId", "propId"],
        additionalProperties: false
      }
    }
  },
  required: ["school", "vocal", "intent", "decisiveAction", "stagePicture", "phrases"],
  additionalProperties: false
};
var shadowBlueprintSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    era: { type: "string" },
    source: { type: "string" },
    ending: { type: "string" },
    artDirection: { type: "object", properties: { visualThesis: { type: "string" }, palette: { type: "string" }, silhouetteContrast: { type: "string" }, lightingArc: { type: "string" }, signatureWebEffects: { type: "array", minItems: 2, maxItems: 6, items: { type: "string" } } }, required: ["visualThesis", "palette", "silhouetteContrast", "lightingArc", "signatureWebEffects"], additionalProperties: false },
    roles: { type: "array", minItems: 1, maxItems: 8, items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, identity: { type: "string" }, look: { type: "string" }, silhouette: { type: "string" }, face: { type: "string" }, costume: { type: "string" }, palette: { type: "string" }, signaturePose: { type: "string" }, rig: { type: "string", enum: ["human", "warrior", "elder", "woman", "child", "rabbit", "tiger", "dragon", "animal"] } }, required: ["id", "name", "identity", "look", "silhouette", "face", "costume", "palette", "signaturePose", "rig"], additionalProperties: false } },
    settings: { type: "array", minItems: 1, maxItems: 5, items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, prompt: { type: "string" }, background: { type: "string" }, midground: { type: "string" }, foreground: { type: "string" }, lighting: { type: "string" }, atmosphere: { type: "string" } }, required: ["id", "name", "prompt", "background", "midground", "foreground", "lighting", "atmosphere"], additionalProperties: false } },
    props: { type: "array", maxItems: 14, items: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, prompt: { type: "string" }, ownerRoleId: { type: "string" }, attachTo: { type: "string", enum: ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl", "front", "rear", "tail", "stage"] }, scale: { type: "number", minimum: 0.2, maximum: 3 } }, required: ["id", "name", "prompt", "ownerRoleId", "attachTo", "scale"], additionalProperties: false } },
    scenes: { type: "array", minItems: 6, maxItems: 12, items: { type: "object", properties: {
      act: { type: "string", enum: ["prologue", "main", "epilogue"], description: "\u672C\u5E55\u5728\u5B8C\u6574\u6545\u4E8B\u4E2D\u7684\u4F4D\u7F6E\uFF1A\u524D\u60C5\u3001\u6B63\u620F\u6216\u5C3E\u58F0\u3002" },
      citationKind: { type: "string", enum: ["canonical", "narrative-bridge"], description: "canonical \u8868\u793A source \u662F\u53EF\u9010\u5B57\u6838\u5BF9\u7684\u53E4\u7C4D\u539F\u6587\uFF1Bnarrative-bridge \u8868\u793A\u672C\u5E55\u662F\u6545\u4E8B\u5305\u63D0\u4F9B\u7684\u767D\u8BDD\u4E32\u8054\uFF0Csource \u5FC5\u987B\u5199\u660E\u2018\u53D9\u4E8B\u4E32\u8054\u2019\u800C\u4E0D\u5F97\u4F2A\u9020\u53E4\u6587\u3002" },
      title: { type: "string" },
      nav: { type: "string" },
      settingId: { type: "string" },
      duration: { type: "number", minimum: 3600, maximum: 16e3 },
      kicker: { type: "string" },
      speaker: { type: "string" },
      plain: { type: "string", description: "\u821E\u53F0\u4E3B\u5B57\u5E55\u3002\u5FC5\u987B\u662F\u81EA\u7136\u3001\u6613\u61C2\u7684\u73B0\u4EE3\u767D\u8BDD\u65C1\u767D\u6216\u5BF9\u767D\uFF0C\u4E0D\u5F97\u7167\u6284\u6587\u8A00\u539F\u53E5\uFF0C\u4E0D\u5F97\u52A0\u2018\u539F\u6587\u2019\u6807\u7B7E\u3002" },
      source: { type: "string", description: "\u821E\u53F0\u4E0B\u65B9\u5C0F\u5B57\u3002citationKind=canonical \u65F6\u5FC5\u987B\u6458\u5F55\u53EF\u9010\u5B57\u6838\u5BF9\u7684\u5178\u7C4D\u539F\u6587\uFF1BcitationKind=narrative-bridge \u65F6\u5FC5\u987B\u660E\u5199\u53D9\u4E8B\u4E32\u8054\uFF0C\u4E0D\u5F97\u4F2A\u9020\u53E4\u6587\u3002" },
      effect: { type: "string", enum: ["fire", "wind", "dust", "rain", "impact", "still"] },
      cast: { type: "array", minItems: 1, maxItems: 8, items: { type: "object", properties: { roleId: { type: "string" }, x: { type: "number", minimum: 5, maximum: 88 }, size: { type: "number", minimum: 10, maximum: 30 }, flip: { type: "number", enum: [-1, 1] } }, required: ["roleId", "x", "size", "flip"], additionalProperties: false } },
      props: { type: "array", maxItems: 8, items: { type: "string" } },
      beats: { type: "array", minItems: 5, maxItems: 8, items: { type: "object", properties: { at: { type: "number", minimum: 0, maximum: 1 }, name: { type: "string" }, action: { type: "string" } }, required: ["at", "name", "action"], additionalProperties: false } },
      camera: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, easing: { type: "string" } }, required: ["from", "to", "easing"], additionalProperties: false },
      lighting: { type: "string" },
      transition: { type: "string", enum: ["curtain", "ink", "light", "pan", "time", "impact"] },
      stageEffects: { type: "array", minItems: 1, maxItems: 6, items: { type: "object", properties: { kind: { type: "string", enum: ["embers", "dust", "rain", "mist", "ink", "glow", "impact", "leaves", "snow", "water", "shadow"] }, start: { type: "number", minimum: 0, maximum: 1 }, end: { type: "number", minimum: 0, maximum: 1 }, intensity: { type: "number", minimum: 0.1, maximum: 1 }, x: { type: "number", minimum: 0, maximum: 100 }, y: { type: "number", minimum: 0, maximum: 100 } }, required: ["kind", "start", "end", "intensity", "x", "y"], additionalProperties: false } },
      tracks: { type: "array", minItems: 1, maxItems: 32, items: { type: "object", properties: { roleId: { type: "string" }, joint: { type: "string", enum: ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl", "front", "rear", "tail"] }, frames: { type: "array", minItems: 4, maxItems: 12, items: { type: "object", properties: { offset: { type: "number", minimum: 0, maximum: 1 }, transform: { type: "string" }, opacity: { type: "number", minimum: 0, maximum: 1 } }, required: ["offset", "transform", "opacity"], additionalProperties: false } } }, required: ["roleId", "joint", "frames"], additionalProperties: false } },
      propTracks: { type: "array", maxItems: 12, items: { type: "object", properties: { propId: { type: "string" }, frames: { type: "array", minItems: 4, maxItems: 12, items: { type: "object", properties: { offset: { type: "number", minimum: 0, maximum: 1 }, transform: { type: "string" }, opacity: { type: "number", minimum: 0, maximum: 1 } }, required: ["offset", "transform", "opacity"], additionalProperties: false } } }, required: ["propId", "frames"], additionalProperties: false } },
      performance: shadowPerformanceSchema
    }, required: ["act", "citationKind", "title", "nav", "settingId", "duration", "kicker", "speaker", "plain", "source", "effect", "cast", "props", "beats", "camera", "lighting", "transition", "stageEffects", "tracks", "propTracks", "performance"], additionalProperties: false } }
  },
  required: ["title", "era", "source", "ending", "artDirection", "roles", "settings", "props", "scenes"],
  additionalProperties: false
};
var shadowDirectorSchema = {
  type: "object",
  properties: {
    title: shadowBlueprintSchema.properties.title,
    era: shadowBlueprintSchema.properties.era,
    source: shadowBlueprintSchema.properties.source,
    ending: shadowBlueprintSchema.properties.ending,
    artDirection: shadowBlueprintSchema.properties.artDirection,
    roles: shadowBlueprintSchema.properties.roles,
    settings: shadowBlueprintSchema.properties.settings,
    props: shadowBlueprintSchema.properties.props,
    scenes: { type: "array", minItems: 6, maxItems: 12, items: { type: "object", properties: {
      act: shadowBlueprintSchema.properties.scenes.items.properties.act,
      citationKind: shadowBlueprintSchema.properties.scenes.items.properties.citationKind,
      title: shadowBlueprintSchema.properties.scenes.items.properties.title,
      nav: shadowBlueprintSchema.properties.scenes.items.properties.nav,
      settingId: shadowBlueprintSchema.properties.scenes.items.properties.settingId,
      duration: shadowBlueprintSchema.properties.scenes.items.properties.duration,
      kicker: shadowBlueprintSchema.properties.scenes.items.properties.kicker,
      speaker: shadowBlueprintSchema.properties.scenes.items.properties.speaker,
      plain: shadowBlueprintSchema.properties.scenes.items.properties.plain,
      source: shadowBlueprintSchema.properties.scenes.items.properties.source,
      effect: shadowBlueprintSchema.properties.scenes.items.properties.effect,
      cast: shadowBlueprintSchema.properties.scenes.items.properties.cast,
      props: shadowBlueprintSchema.properties.scenes.items.properties.props,
      beats: shadowBlueprintSchema.properties.scenes.items.properties.beats,
      lighting: shadowBlueprintSchema.properties.scenes.items.properties.lighting,
      transition: shadowBlueprintSchema.properties.scenes.items.properties.transition
    }, required: ["act", "citationKind", "title", "nav", "settingId", "duration", "kicker", "speaker", "plain", "source", "effect", "cast", "props", "beats", "lighting", "transition"], additionalProperties: false } },
    presenceAudit: {
      type: "object",
      properties: { scenes: { type: "array", minItems: 6, maxItems: 12, items: { type: "object", properties: {
        sceneIndex: { type: "number", minimum: 0, maximum: 11 },
        continuousTimeAndPlace: { type: "boolean" },
        missingRoleIds: { type: "array", maxItems: 8, items: { type: "string" } },
        extraRoleIds: { type: "array", maxItems: 8, items: { type: "string" } },
        evidence: { type: "string" }
      }, required: ["sceneIndex", "continuousTimeAndPlace", "missingRoleIds", "extraRoleIds", "evidence"], additionalProperties: false } } },
      required: ["scenes"],
      additionalProperties: false
    }
  },
  required: ["title", "era", "source", "ending", "artDirection", "roles", "settings", "props", "scenes", "presenceAudit"],
  additionalProperties: false
};
var shadowSceneMotionSchema = {
  type: "object",
  properties: {
    duration: { type: "number", minimum: 3600, maximum: 16e3 },
    performance: shadowPerformanceSchema,
    camera: shadowBlueprintSchema.properties.scenes.items.properties.camera,
    stageEffects: shadowBlueprintSchema.properties.scenes.items.properties.stageEffects,
    tracks: shadowBlueprintSchema.properties.scenes.items.properties.tracks,
    propTracks: shadowBlueprintSchema.properties.scenes.items.properties.propTracks
  },
  required: ["duration", "performance", "camera", "stageEffects", "tracks", "propTracks"],
  additionalProperties: false
};
async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const run = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await worker(items[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(Math.max(1, concurrency), items.length) }, run));
  return results;
}
var animalRigKinds = /* @__PURE__ */ new Set(["rabbit", "tiger", "dragon", "animal"]);
function bodyTopology(role) {
  const text = `${role.identity} ${role.look} ${role.silhouette}`;
  const noArms = /无臂|双臂(?:缺失|残缺|截肢)/.test(text);
  const noLegs = /无腿|双腿(?:缺失|残缺|截肢)/.test(text);
  const missingLeftArm = noArms || /(?:左臂|左手|左上肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:左臂|左手|左上肢)/.test(text) || !/(?:右臂|右手|右上肢)/.test(text) && /独臂|缺臂|断臂/.test(text);
  const missingRightArm = noArms || /(?:右臂|右手|右上肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:右臂|右手|右上肢)/.test(text);
  const missingLeftLeg = noLegs || /(?:左腿|左足|左下肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:左腿|左足|左下肢)/.test(text) || !/(?:右腿|右足|右下肢)/.test(text) && /独腿|缺腿|断腿/.test(text);
  const missingRightLeg = noLegs || /(?:右腿|右足|右下肢).{0,8}(?:缺失|残缺|截肢|断|无)|(?:缺失|残缺|截肢|断|无).{0,8}(?:右腿|右足|右下肢)/.test(text);
  return { text, missingLeftArm, missingRightArm, missingLeftLeg, missingRightLeg };
}
function aiRigPartContract(role) {
  if (role.rig === "dragon") return [
    { id: "dragon-body-core", label: "\u4FEE\u957F\u9F99\u8EAF\u4E3B\u6BB5", parentId: null, legacyJoint: "root" },
    { id: "dragon-neck-head", label: "\u9F99\u9888\u3001\u9F99\u9996\u3001\u543B\u90E8\u4E0E\u53CC\u89D2", parentId: "dragon-body-core", legacyJoint: "head" },
    { id: "dragon-mane-beard", label: "\u9B23\u6BDB\u3001\u987B\u9AEF\u4E0E\u98D8\u5E26", parentId: "dragon-neck-head", legacyJoint: "head" },
    { id: "dragon-tail-base", label: "\u540E\u8EAF\u4E0E\u5C3E\u6839", parentId: "dragon-body-core", legacyJoint: "tail" },
    { id: "dragon-tail-mid", label: "\u5F2F\u66F2\u5C3E\u8EAB", parentId: "dragon-tail-base", legacyJoint: "tail" },
    { id: "dragon-tail-tip", label: "\u6536\u5C16\u5C3E\u68A2", parentId: "dragon-tail-mid", legacyJoint: "tail" },
    { id: "front-near-upper", label: "\u8FD1\u4FA7\u524D\u817F\u4E0A\u8282", parentId: "dragon-body-core", legacyJoint: "front" },
    { id: "front-near-claw", label: "\u8FD1\u4FA7\u524D\u817F\u4E0B\u8282\u4E0E\u9F99\u722A", parentId: "front-near-upper", legacyJoint: "front" },
    { id: "rear-near-upper", label: "\u8FD1\u4FA7\u540E\u817F\u4E0A\u8282", parentId: "dragon-body-core", legacyJoint: "rear" },
    { id: "rear-near-claw", label: "\u8FD1\u4FA7\u540E\u817F\u4E0B\u8282\u4E0E\u9F99\u722A", parentId: "rear-near-upper", legacyJoint: "rear" },
    { id: "front-far-leg", label: "\u8FDC\u4FA7\u524D\u817F\u4E0E\u9F99\u722A", parentId: "dragon-body-core", legacyJoint: "root" },
    { id: "rear-far-leg", label: "\u8FDC\u4FA7\u540E\u817F\u4E0E\u9F99\u722A", parentId: "dragon-body-core", legacyJoint: "root" }
  ];
  if (role.rig === "tiger") return [
    { id: "tiger-body", label: "\u864E\u8EAF", parentId: null, legacyJoint: "root" },
    { id: "tiger-head", label: "\u864E\u9996\u4E0E\u53CC\u8033", parentId: "tiger-body", legacyJoint: "head" },
    { id: "tiger-tail-base", label: "\u864E\u5C3E\u6839", parentId: "tiger-body", legacyJoint: "tail" },
    { id: "tiger-tail-tip", label: "\u864E\u5C3E\u68A2", parentId: "tiger-tail-base", legacyJoint: "tail" },
    { id: "front-upper-leg", label: "\u8FD1\u4FA7\u524D\u817F\u4E0A\u8282", parentId: "tiger-body", legacyJoint: "front" },
    { id: "front-lower-paw", label: "\u8FD1\u4FA7\u524D\u817F\u4E0B\u8282\u4E0E\u864E\u722A", parentId: "front-upper-leg", legacyJoint: "front" },
    { id: "rear-thigh", label: "\u8FD1\u4FA7\u540E\u817F\u4E0A\u8282", parentId: "tiger-body", legacyJoint: "rear" },
    { id: "rear-shin-paw", label: "\u8FD1\u4FA7\u540E\u817F\u4E0B\u8282\u4E0E\u864E\u722A", parentId: "rear-thigh", legacyJoint: "rear" },
    { id: "front-far-leg", label: "\u8FDC\u4FA7\u524D\u817F", parentId: "tiger-body", legacyJoint: "root" },
    { id: "rear-far-leg", label: "\u8FDC\u4FA7\u540E\u817F", parentId: "tiger-body", legacyJoint: "root" }
  ];
  if (role.rig === "rabbit") return [
    { id: "rabbit-body", label: "\u5154\u8EAF", parentId: null, legacyJoint: "root" },
    { id: "rabbit-head-ears", label: "\u5154\u9996\u4E0E\u957F\u8033", parentId: "rabbit-body", legacyJoint: "head" },
    { id: "rabbit-tail", label: "\u77ED\u5706\u5C3E", parentId: "rabbit-body", legacyJoint: "tail" },
    { id: "front-upper-leg", label: "\u8FD1\u4FA7\u524D\u817F\u4E0A\u8282", parentId: "rabbit-body", legacyJoint: "front" },
    { id: "front-lower-paw", label: "\u8FD1\u4FA7\u524D\u817F\u4E0B\u8282\u4E0E\u524D\u722A", parentId: "front-upper-leg", legacyJoint: "front" },
    { id: "rear-thigh", label: "\u8FD1\u4FA7\u540E\u817F\u5927\u817F", parentId: "rabbit-body", legacyJoint: "rear" },
    { id: "rear-shin-foot", label: "\u8FD1\u4FA7\u540E\u817F\u4E0B\u8282\u4E0E\u957F\u8DB3", parentId: "rear-thigh", legacyJoint: "rear" },
    { id: "front-far-leg", label: "\u8FDC\u4FA7\u524D\u817F", parentId: "rabbit-body", legacyJoint: "root" },
    { id: "rear-far-leg", label: "\u8FDC\u4FA7\u540E\u817F", parentId: "rabbit-body", legacyJoint: "root" }
  ];
  if (role.rig === "animal") return [
    { id: "animal-body", label: "\u7269\u79CD\u4E13\u5C5E\u8EAF\u5E72", parentId: null, legacyJoint: "root" },
    { id: "animal-head", label: "\u7269\u79CD\u4E13\u5C5E\u5934\u90E8", parentId: "animal-body", legacyJoint: "head" },
    { id: "animal-tail", label: "\u7269\u79CD\u4E13\u5C5E\u5C3E\u90E8", parentId: "animal-body", legacyJoint: "tail" },
    { id: "front-upper-leg", label: "\u8FD1\u4FA7\u524D\u80A2\u4E0A\u8282", parentId: "animal-body", legacyJoint: "front" },
    { id: "front-lower-foot", label: "\u8FD1\u4FA7\u524D\u80A2\u4E0B\u8282\u4E0E\u8DB3", parentId: "front-upper-leg", legacyJoint: "front" },
    { id: "rear-upper-leg", label: "\u8FD1\u4FA7\u540E\u80A2\u4E0A\u8282", parentId: "animal-body", legacyJoint: "rear" },
    { id: "rear-lower-foot", label: "\u8FD1\u4FA7\u540E\u80A2\u4E0B\u8282\u4E0E\u8DB3", parentId: "rear-upper-leg", legacyJoint: "rear" },
    { id: "front-far-leg", label: "\u8FDC\u4FA7\u524D\u80A2", parentId: "animal-body", legacyJoint: "root" },
    { id: "rear-far-leg", label: "\u8FDC\u4FA7\u540E\u80A2", parentId: "animal-body", legacyJoint: "root" }
  ];
  const topology = bodyTopology(role);
  return [
    { id: "torso", label: "\u8EAF\u5E72\u4E0E\u8863\u8EAB", parentId: null, legacyJoint: "root" },
    { id: "head", label: "\u5934\u90E8\u4E0E\u51A0\u5E3D", parentId: "torso", legacyJoint: "head" },
    { id: "left-upper-arm", label: "\u5DE6\u4E0A\u81C2\u4E0E\u4E0A\u8896", parentId: "torso", legacyJoint: "lu" },
    { id: "left-forearm-hand", label: "\u5DE6\u524D\u81C2\u3001\u4E0B\u8896\u4E0E\u624B", parentId: "left-upper-arm", legacyJoint: "lf" },
    { id: "right-upper-arm", label: "\u53F3\u4E0A\u81C2\u4E0E\u4E0A\u8896", parentId: "torso", legacyJoint: "ru" },
    { id: "right-forearm-hand", label: "\u53F3\u524D\u81C2\u3001\u4E0B\u8896\u4E0E\u624B", parentId: "right-upper-arm", legacyJoint: "rf" },
    { id: "left-thigh", label: "\u5DE6\u5927\u817F\u4E0E\u4E0A\u88E4\u88D9", parentId: "torso", legacyJoint: "ll" },
    { id: "left-shin-foot", label: "\u5DE6\u5C0F\u817F\u4E0E\u8DB3", parentId: "left-thigh", legacyJoint: "ll" },
    { id: "right-thigh", label: "\u53F3\u5927\u817F\u4E0E\u4E0A\u88E4\u88D9", parentId: "torso", legacyJoint: "rl" },
    { id: "right-shin-foot", label: "\u53F3\u5C0F\u817F\u4E0E\u8DB3", parentId: "right-thigh", legacyJoint: "rl" }
  ].filter((part) => {
    if (topology.missingLeftArm && part.id.startsWith("left-") && /arm|forearm/.test(part.id)) return false;
    if (topology.missingRightArm && part.id.startsWith("right-") && /arm|forearm/.test(part.id)) return false;
    if (topology.missingLeftLeg && part.id.startsWith("left-") && /thigh|shin/.test(part.id)) return false;
    if (topology.missingRightLeg && part.id.startsWith("right-") && /thigh|shin/.test(part.id)) return false;
    return true;
  });
}
function aiRigDesignSchema(role) {
  const contract = aiRigPartContract(role);
  const partIds = contract.map((part) => part.id);
  const anchorIds = animalRigKinds.has(role.rig) ? ["mouth"] : [
    ...partIds.includes("left-forearm-hand") ? ["left-hand"] : [],
    ...partIds.includes("right-forearm-hand") ? ["right-hand"] : [],
    "waist"
  ];
  return {
    type: "object",
    properties: {
      designRationale: { type: "string", minLength: 20, maxLength: 500 },
      parts: {
        type: "array",
        minItems: contract.length,
        maxItems: contract.length,
        items: {
          type: "object",
          properties: {
            id: { type: "string", enum: partIds },
            label: { type: "string" },
            jointId: { type: "string" },
            legacyJoint: { type: "string", enum: ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl", "front", "rear", "tail"] },
            parentId: { type: ["string", "null"] },
            pivot: { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"], additionalProperties: false },
            rotation: { type: "object", properties: { min: { type: "number" }, max: { type: "number" } }, required: ["min", "max"], additionalProperties: false },
            zIndex: { type: "number", minimum: 0, maximum: 100 },
            maskSvg: { type: "string", minLength: 20, maxLength: 8e4 }
          },
          required: ["id", "label", "jointId", "legacyJoint", "parentId", "pivot", "rotation", "zIndex", "maskSvg"],
          additionalProperties: false
        }
      },
      propAnchors: {
        type: "array",
        minItems: anchorIds.length,
        maxItems: anchorIds.length,
        items: {
          type: "object",
          properties: {
            id: { type: "string", enum: anchorIds },
            partId: { type: "string", enum: partIds },
            point: { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"], additionalProperties: false }
          },
          required: ["id", "partId", "point"],
          additionalProperties: false
        }
      }
    },
    required: ["designRationale", "parts", "propAnchors"],
    additionalProperties: false
  };
}
async function requestShadowStructuredJson(system, user, schema, name, model, timeoutMs = 18e4) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        reasoning_effort: "medium",
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }
      }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`AI \u9AA8\u67B6\u8BBE\u8BA1\u8FD4\u56DE ${response.status}\uFF1A${(await response.text()).slice(0, 500)}`);
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.message || "AI \u9AA8\u67B6\u8BBE\u8BA1\u5931\u8D25");
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error("AI \u9AA8\u67B6\u8BBE\u8BA1\u6CA1\u6709\u8FD4\u56DE\u7ED3\u6784\u5316\u7ED3\u679C");
    return JSON.parse(content);
  } finally {
    clearTimeout(timeout);
  }
}
function roleMorphologyRule(role) {
  if (role.rig === "dragon") return "\u5FC5\u987B\u7B2C\u4E00\u773C\u662F\u4E2D\u56FD\u82CD\u9F99/\u5E94\u9F99\u4F53\u7CFB\u7684\u957F\u5F62\u9F99\uFF1A\u77ED\u800C\u6709\u529B\u7684\u9F99\u543B\u3001\u989D\u7709\u3001\u6210\u5BF9\u540E\u63A0\u89D2\u3001\u9B23\u6BDB\u548C\u987B\u9AEF\uFF0C\u8EAB\u4F53\u662F\u8FDE\u7EED\u8D77\u4F0F\u7684\u86C7\u5F62\u957F\u8EAF\uFF0C\u56DB\u80A2\u77ED\u4E8E\u8EAF\u5E72\u5E76\u6709\u660E\u786E\u9F99\u722A\uFF0C\u5C3E\u90E8\u9010\u7EA7\u6536\u5C16\u3002\u7EDD\u5BF9\u7981\u6B62\u6050\u9F99\u6216\u5251\u9F99\u80CC\u677F\u3001\u9CC4\u9C7C\u957F\u5599\u3001\u9E7F\u8EAB\u3001\u9A6C\u8EAB\u3001\u8725\u8734\u76F4\u8EAF\u3001\u6D77\u9A6C\u3001\u9999\u8549\u5C3E\u3001\u53EA\u6709\u4E24\u6761\u673A\u68B0\u817F\u6216\u897F\u65B9\u7FFC\u9F99\u3002";
  if (role.rig === "tiger") return "\u5FC5\u987B\u7B2C\u4E00\u773C\u662F\u864E\uFF1A\u5706\u9614\u864E\u9996\u3001\u77ED\u543B\u3001\u5F3A\u80A9\u7A84\u8170\u3001\u957F\u5C3E\u3001\u56DB\u8DB3\u548C\u864E\u722A\u5173\u7CFB\u6210\u7ACB\uFF1B\u7981\u6B62\u753B\u6210\u732B\u3001\u72D7\u3001\u72EE\u5B50\u3001\u5154\u6216\u9F99\u3002";
  if (role.rig === "rabbit") return "\u5FC5\u987B\u7B2C\u4E00\u773C\u662F\u5154\uFF1A\u957F\u8033\u3001\u77ED\u543B\u3001\u77ED\u5706\u5C3E\u3001\u5F3A\u58EE\u540E\u817F\u4E0E\u957F\u540E\u8DB3\u660E\u663E\uFF1B\u7981\u6B62\u753B\u6210\u72D7\u3001\u9E7F\u3001\u864E\u6216\u901A\u7528\u56DB\u8DB3\u517D\u3002";
  if (role.rig === "animal") return `\u5FC5\u987B\u4E25\u683C\u4F9D\u636E\u89D2\u8272\u201C${role.name} / ${role.identity}\u201D\u5224\u65AD\u771F\u5B9E\u7269\u79CD\uFF0C\u5934\u3001\u8EAF\u5E72\u3001\u8DB3\u722A\u548C\u5C3E\u5DF4\u90FD\u8981\u5F62\u6210\u8BE5\u7269\u79CD\u7684\u5178\u578B\u8BC6\u522B\u7279\u5F81\uFF0C\u7981\u6B62\u901A\u7528\u56DB\u8DB3\u602A\u7269\u3002`;
  return "\u5FC5\u987B\u7B2C\u4E00\u773C\u770B\u51FA\u4EBA\u7269\u7684\u5E74\u9F84\u3001\u8EAB\u4EFD\u548C\u884C\u5F53\uFF1B\u9888\u4EE5\u4E0B\u4FDD\u6301\u53EF\u88C5\u914D\u4E2D\u7ACB\u8EAB\u67B6\uFF0C\u51A0\u5E3D\u3001\u80A9\u80EF\u3001\u8896\u578B\u3001\u8863\u6446\u548C\u56DB\u80A2\u6BD4\u4F8B\u5FC5\u987B\u6765\u81EA\u5F53\u524D\u89D2\u8272\uFF0C\u7981\u6B62\u5957\u7528\u519C\u592B\u6216\u901A\u7528\u6B63\u9762\u4EBA\u5076\u3002";
}
function requiresExceptionalRig(role) {
  if (role.rig === "animal") return true;
  const topology = bodyTopology(role);
  return topology.missingLeftArm || topology.missingRightArm || topology.missingLeftLeg || topology.missingRightLeg;
}
async function compileExceptionalRolePuppetManifest(role, blueprint, cacheKey) {
  const animal = animalRigKinds.has(role.rig);
  const canvas = animal ? { width: 1536, height: 1024 } : { width: 1024, height: 1536 };
  const contract = aiRigPartContract(role);
  const roleCacheId = createHash2("sha256").update(JSON.stringify({ workflow: SKELETON_WORKFLOW_ID, role, artDirection: blueprint.artDirection, ensemble: blueprint.roles.map(({ id, name, identity, silhouette }) => ({ id, name, identity, silhouette })) })).digest("hex").slice(0, 18);
  const manifestPath = join2(shadowCacheDirectory, `${cacheKey}.${roleCacheId}.exceptional-luna-svg-rig.json`);
  try {
    const cached = JSON.parse(await readFile2(manifestPath, "utf8"));
    const cachedAudit = await validatePuppetManifestGeometry(cached);
    if (!cachedAudit.passed) throw new Error(cachedAudit.issues.join("\uFF1B"));
    await ensureRigReference(cached, shadowCacheDirectory);
    return cached;
  } catch {
  }
  const contractText = contract.map((part) => `${part.id}\uFF5C${part.label}\uFF5Cparent=${part.parentId || "null"}\uFF5ClegacyJoint=${part.legacyJoint}`).join("\n");
  const headPart = contract.find((part) => part.legacyJoint === "head")?.id || contract[0].id;
  const anchors = animal ? `mouth \u5FC5\u987B\u843D\u5728 ${headPart} \u7684\u771F\u5B9E\u53E3\u90E8` : [
    contract.some((part) => part.id === "left-forearm-hand") ? "left-hand \u5FC5\u987B\u5728 left-forearm-hand \u7684\u624B\u90E8" : "\u4E0D\u5F97\u8F93\u51FA left-hand",
    contract.some((part) => part.id === "right-forearm-hand") ? "right-hand \u5FC5\u987B\u5728 right-forearm-hand \u7684\u624B\u90E8" : "\u4E0D\u5F97\u8F93\u51FA right-hand",
    "waist \u5FC5\u987B\u5728 torso \u7684\u8170\u90E8"
  ].join("\uFF1B");
  const model = DIANJING_REASONING_MODEL;
  let correction = "";
  let lastIssues = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const design = await requestShadowStructuredJson(
        `\u4F60\u662F gpt-5.6-luna \u4E2D\u56FD\u76AE\u5F71\u7279\u6B8A\u9AA8\u67B6\u8BBE\u8BA1\u5E08\u3002\u5E38\u89C4\u6587\u751F\u3001\u6B66\u5C06\u3001\u8001\u4EBA\u3001\u5973\u6027\u3001\u513F\u7AE5\u3001\u5154\u3001\u864E\u3001\u9F99\u5DF2\u7ECF\u6709\u9884\u5236 SVG\uFF0C\u7EDD\u4E0D\u8C03\u7528\u4F60\u3002\u5F53\u524D\u89D2\u8272\u53EA\u6709\u5728\u201C\u5176\u4ED6/\u5947\u7279\u52A8\u7269\uFF08rig=animal\uFF09\u201D\u6216\u201C\u6587\u5B57\u660E\u786E\u8BF4\u660E\u4F1A\u6539\u53D8\u5173\u8282\u62D3\u6251\u7684\u7279\u6B8A\u8EAB\u4F53\u4EBA\u7269\u201D\u65F6\u624D\u4F1A\u8FDB\u5165\u8FD9\u91CC\u3002\u4F60\u53EA\u4E3A\u8FD9\u4E2A\u771F\u5B9E\u4F8B\u5916\u76F4\u63A5\u8F93\u51FA\u4E00\u526F\u5B8C\u6574\u3001\u53EF\u88C5\u914D\u7684 SVG \u9AA8\u67B6\uFF1B\u4E0D\u8981\u8C03\u7528\u56FE\u7247\uFF0C\u4E0D\u8981\u63CF\u8FF0\u505A\u6CD5\uFF0C\u4E0D\u8981\u8F93\u51FA\u8349\u56FE\u3002

\u5148\u6839\u636E\u771F\u5B9E\u7269\u79CD\u6216\u7279\u6B8A\u8EAB\u4F53\u7ED3\u6784\u8BBE\u8BA1\u5B8C\u6574\u76AE\u5F71\u526A\u5F71\uFF0C\u518D\u6CBF\u5B9E\u9645\u5173\u8282\u62C6\u6210\u5408\u540C\u88C1\u7247\u3002\u4E0D\u5F97\u56E0\u4E3A\u51A0\u5E3D\u3001\u5BBD\u8896\u3001\u94E0\u7532\u3001\u6B66\u5668\u3001\u5750\u9A91\u3001\u5938\u5F20\u6027\u683C\u6216\u5267\u60C5\u59FF\u52BF\u64C5\u81EA\u6539\u53D8\u4EBA\u4F53\u62D3\u6251\u3002\u6240\u6709 maskSvg \u5728\u540C\u4E00 ${canvas.width}\xD7${canvas.height} \u753B\u5E03\u5750\u6807\u4E2D\u62FC\u5408\u540E\u5FC5\u987B\u662F\u5B8C\u6574\u89D2\u8272\uFF0C\u4E0D\u80FD\u50CF\u51E0\u4F55\u79EF\u6728\u3001\u673A\u68B0\u73A9\u5177\u6216\u901A\u7528\u56DB\u8DB3\u602A\u7269\u3002${roleMorphologyRule(role)}

SVG \u89C4\u5219\uFF1AmaskSvg \u53EA\u5141\u8BB8\u95ED\u5408 path/circle/ellipse/rect/polygon/g\uFF1B\u5750\u6807\u76F4\u63A5\u5199\u5165\u753B\u5E03\uFF0C\u4E0D\u7528 transform\uFF1B\u4E0D\u542B\u989C\u8272\u3001stroke\u3001\u6587\u5B57\u3001\u811A\u672C\u3001image\u3001use\u3001style\u3001\u6E10\u53D8\u3001\u5916\u94FE\u6216 data URL\u3002\u975E\u6839\u88C1\u7247\u7684 pivot \u5FC5\u987B\u843D\u5728\u81EA\u5DF1\u4E0E\u7236\u88C1\u7247\u771F\u5B9E\u91CD\u53E0\u533A\uFF0C\u5173\u8282\u5468\u56F4\u4FDD\u7559 18%\u201424% \u91CD\u53E0\u3002\u5B8C\u6574\u8F6E\u5ED3\u79BB\u753B\u5E03\u8FB9\u7F18\u81F3\u5C11 32px\u3002\u6BCF\u4E2A id\u3001parentId \u548C legacyJoint \u5FC5\u987B\u9010\u5B57\u5339\u914D\u5408\u540C\uFF1B\u53EA\u8F93\u51FA schema JSON\u3002`,
        `\u4F5C\u54C1\uFF1A\u300A${blueprint.title}\u300B\uFF1B\u65F6\u4EE3\uFF1A${blueprint.era}
\u8981\u5236\u4F5C\u7684\u89D2\u8272\uFF1A${role.name}
\u8EAB\u4EFD\u4E0E\u7269\u79CD\uFF1A${role.identity}
\u603B\u4F53\u9020\u578B\uFF1A${role.look}
\u5FC5\u987B\u5F62\u6210\u7684\u56FA\u6709\u526A\u5F71\uFF1A${role.silhouette}
\u8138\u8C31\u4E0E\u5934\u90E8\uFF1A${role.face}
\u670D\u88C5\u3001\u51A0\u5E3D\u4E0E\u8896\u578B\uFF1A${role.costume}
\u89D2\u8272\u914D\u8272\u53EA\u7528\u4E8E\u7406\u89E3\u8EAB\u4EFD\uFF0C\u4E0D\u5199\u5165 SVG\uFF1A${role.palette}
\u62DB\u724C\u52A8\u4F5C\u53EA\u7528\u4E8E\u7406\u89E3\u6C14\u8D28\uFF0C\u9AA8\u67B6\u4ECD\u4FDD\u6301\u4E2D\u7ACB\uFF1A${role.signaturePose}
\u5168\u5267\u7F8E\u672F\uFF1A${JSON.stringify(blueprint.artDirection)}

\u56FA\u5B9A\u753B\u5E03\uFF1A${canvas.width}\xD7${canvas.height}
\u5FC5\u987B\u9010\u5B57\u9075\u5B88\u7684\u88C1\u7247\u5408\u540C\uFF1A
${contractText}
\u9053\u5177\u6302\u70B9\uFF1A${anchors}
${correction ? `
\u4E0A\u4E00\u6B21\u53EA\u5728\u4E0B\u5217\u5730\u65B9\u4E0D\u5408\u683C\uFF1B\u4FDD\u6301\u89D2\u8272\u6574\u4F53\u9020\u578B\uFF0C\u7CBE\u786E\u4FEE\u6B63\u8FD9\u4E9B\u95EE\u9898\uFF1A${correction}` : ""}`,
        aiRigDesignSchema(role),
        `luna_exceptional_role_svg_rig_${roleCacheId}_${attempt + 1}`,
        model,
        18e4
      );
      const designHash = createHash2("sha256").update(JSON.stringify(design)).digest("hex").slice(0, 12);
      const manifest = {
        schemaVersion: "1.0.0",
        workflowVersion: SKELETON_WORKFLOW_VERSION,
        roleId: role.id,
        roleName: role.name,
        rigKind: role.rig,
        templateId: `luna-exceptional-${designHash}`,
        designRationale: design.designRationale,
        canvas,
        neutralFacing: "screen-left",
        parts: design.parts.map((part) => ({ ...part, zIndex: Math.round(part.zIndex) })),
        propAnchors: design.propAnchors,
        testPoses: [
          { id: "neutral", label: "\u4E2D\u7ACB\u62FC\u5408" },
          { id: "arm-extremes", label: animal ? "\u524D\u540E\u817F\u6700\u5927\u5C55\u5F00" : "\u53CC\u81C2\u6700\u5927\u62AC\u8D77" },
          { id: "joint-flex", label: animal ? "\u817F\u6839\u6700\u5927\u5F2F\u66F2" : "\u8098\u819D\u6700\u5927\u5F2F\u66F2" }
        ]
      };
      const audit = await validatePuppetManifestGeometry(manifest);
      const partById = new Map(manifest.parts.map((part) => [part.id, part]));
      contract.forEach((expected) => {
        const actual = partById.get(expected.id);
        if (!actual) audit.issues.push(`\u7F3A\u5C11\u5408\u540C\u88C1\u7247 ${expected.id}`);
        else {
          if (actual.parentId !== expected.parentId) audit.issues.push(`${expected.id} \u7684 parentId \u5FC5\u987B\u662F ${expected.parentId || "null"}`);
          if (actual.legacyJoint !== expected.legacyJoint) audit.issues.push(`${expected.id} \u7684 legacyJoint \u5FC5\u987B\u662F ${expected.legacyJoint}`);
        }
      });
      const anchorById = new Map(manifest.propAnchors.map((anchor) => [anchor.id, anchor]));
      if (animal) {
        if (anchorById.get("mouth")?.partId !== headPart) audit.issues.push(`mouth \u6302\u70B9\u5FC5\u987B\u5C5E\u4E8E ${headPart}`);
      } else {
        if (partById.has("left-forearm-hand") && anchorById.get("left-hand")?.partId !== "left-forearm-hand") audit.issues.push("left-hand \u6302\u70B9\u5FC5\u987B\u5C5E\u4E8E left-forearm-hand");
        if (partById.has("right-forearm-hand") && anchorById.get("right-hand")?.partId !== "right-forearm-hand") audit.issues.push("right-hand \u6302\u70B9\u5FC5\u987B\u5C5E\u4E8E right-forearm-hand");
        if (anchorById.get("waist")?.partId !== "torso") audit.issues.push("waist \u6302\u70B9\u5FC5\u987B\u5C5E\u4E8E torso");
      }
      audit.passed = audit.issues.length === 0;
      if (!audit.passed) throw new Error(audit.issues.join("\uFF1B"));
      const rigPath = await ensureRigReference(manifest, shadowCacheDirectory);
      const poseSheet = await renderRigTestSheet(await readFile2(rigPath), manifest);
      await sharp2(poseSheet).metadata();
      await Promise.all([
        mkdir2(shadowCacheDirectory, { recursive: true }),
        writeFile2(manifestPath, JSON.stringify(manifest, null, 2), "utf8"),
        writeFile2(`${manifestPath}.poses.png`, poseSheet),
        writeFile2(`${manifestPath}.audit.json`, JSON.stringify(audit, null, 2), "utf8")
      ]);
      return manifest;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      lastIssues = [message];
      correction = message.slice(0, 1800);
    }
  }
  throw new Error(`${role.name}\u7684\u7279\u6B8A\u4F8B\u5916 SVG \u9AA8\u67B6\u8FDE\u7EED\u4E09\u6B21\u672A\u901A\u8FC7\uFF1A${lastIssues.join("\uFF1B")}`);
}
async function compilePrebuiltRolePuppetManifest(role, cacheKey) {
  const manifest = createPrebuiltPuppetManifest(role);
  const audit = await validatePuppetManifestGeometry(manifest);
  if (!audit.passed) throw new Error(`${role.name}\u9009\u7528\u7684\u9884\u5236 ${role.rig} \u9AA8\u67B6\u4E0D\u5408\u683C\uFF1A${audit.issues.join("\uFF1B")}`);
  const rigPath = await ensureRigReference(manifest, shadowCacheDirectory);
  const poseSheet = await renderRigTestSheet(await readFile2(rigPath), manifest);
  await sharp2(poseSheet).metadata();
  const manifestPath = join2(shadowCacheDirectory, `${cacheKey}.${role.id}.${manifest.templateId}.prebuilt-svg-rig.json`);
  await Promise.all([
    writeFile2(manifestPath, JSON.stringify(manifest, null, 2), "utf8"),
    writeFile2(`${manifestPath}.poses.png`, poseSheet),
    writeFile2(`${manifestPath}.audit.json`, JSON.stringify(audit, null, 2), "utf8")
  ]);
  return manifest;
}
async function compilePuppetManifests(blueprint, cacheKey) {
  const roles = blueprint.roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name));
  const entries = await Promise.all(roles.map(async (role) => {
    const manifest = requiresExceptionalRig(role) ? await withShadowAuditSlot(() => compileExceptionalRolePuppetManifest(role, blueprint, cacheKey)) : await compilePrebuiltRolePuppetManifest(role, cacheKey);
    return [role.id, manifest];
  }));
  return Object.fromEntries(entries);
}
async function readCompilerPrompt() {
  return readFile2(promptUrl, "utf8");
}
async function readRoleCopyPrompt() {
  return readFile2(roleCopyPromptUrl, "utf8");
}
function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 2e4) reject(new Error("\u8BF7\u6C42\u8FC7\u957F"));
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}
async function organizeWithCodex(query) {
  const directory = await mkdtemp(join2(tmpdir(), "dianjing-story-"));
  const schemaPath = join2(directory, "schema.json");
  const outputPath = join2(directory, "story.json");
  await writeFile2(schemaPath, JSON.stringify(storySchema), "utf8");
  const binary = process.env.CODEX_BINARY?.trim() || "/Applications/ChatGPT.app/Contents/Resources/codex";
  const model = DIANJING_REASONING_MODEL;
  const reasoningEffort = process.env.DIANJING_REASONING_EFFORT?.trim() || "medium";
  const prompt = `${await readCompilerPrompt()}

<user_input>${query}</user_input>`;
  const args = [
    "exec",
    "--ephemeral",
    "--skip-git-repo-check",
    "--ignore-user-config",
    "--ignore-rules",
    "--sandbox",
    "read-only",
    "--model",
    model,
    "--config",
    `model_reasoning_effort="${reasoningEffort}"`,
    "--output-schema",
    schemaPath,
    "--output-last-message",
    outputPath,
    "--color",
    "never",
    "-"
  ];
  try {
    await new Promise((resolve, reject) => {
      const child = spawn(binary, args, {
        cwd: directory,
        env: { ...process.env, CODEX_HOME: process.env.CODEX_HOME || join2(homedir(), ".codex"), NO_COLOR: "1" },
        stdio: ["pipe", "ignore", "pipe"]
      });
      let stderr = "";
      const timeout = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("AI \u6574\u7406\u8D85\u65F6"));
      }, 5e4);
      child.stderr.on("data", (chunk) => {
        stderr = `${stderr}${String(chunk)}`.slice(-1500);
      });
      child.on("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      child.on("close", (code) => {
        clearTimeout(timeout);
        if (code === 0) resolve();
        else reject(new Error(stderr || `Codex exited ${code}`));
      });
      child.stdin.end(prompt);
    });
    return JSON.parse(await readFile2(outputPath, "utf8"));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
async function organizeWithProxy(query) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = DIANJING_REASONING_MODEL;
  const reasoningEffort = process.env.DIANJING_REASONING_EFFORT?.trim() || "medium";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3e5);
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model,
        reasoning_effort: reasoningEffort,
        messages: [
          { role: "system", content: await readCompilerPrompt() },
          { role: "user", content: `\u8BF7\u7F16\u8BD1\u8FD9\u4E2A\u5178\u6545\uFF1A
<user_input>${query}</user_input>` }
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: "dianjing_story", strict: true, schema: storySchema }
        }
      }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`\u53CD\u4EE3 AI \u8FD4\u56DE ${response.status}`);
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.message || "\u53CD\u4EE3 AI \u8BF7\u6C42\u5931\u8D25");
    const message = payload.choices?.[0]?.message;
    if (message?.refusal) throw new Error("AI \u62D2\u7EDD\u4E86\u672C\u6B21\u5178\u6545\u6574\u7406");
    if (!message?.content) throw new Error("AI \u6CA1\u6709\u8FD4\u56DE\u6545\u4E8B\u6570\u636E");
    return JSON.parse(message.content);
  } finally {
    clearTimeout(timeout);
  }
}
async function organizeStory(query) {
  const usesProxy = Boolean(await dianjingApiKey());
  const model = DIANJING_REASONING_MODEL;
  const reasoningEffort = process.env.DIANJING_REASONING_EFFORT?.trim() || "medium";
  const prompt = await readCompilerPrompt();
  const cacheKey = createHash2("sha256").update(JSON.stringify({ query, model, reasoningEffort, prompt })).digest("hex").slice(0, 24);
  const cachePath = join2(storyCacheDirectory, `${cacheKey}.json`);
  try {
    return { output: JSON.parse(await readFile2(cachePath, "utf8")), cached: true };
  } catch {
  }
  const existingJob = storyJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const job = (async () => {
    const output = usesProxy ? await organizeWithProxy(query) : await organizeWithCodex(query);
    assertStoryQuality(output);
    await mkdir2(storyCacheDirectory, { recursive: true });
    await writeFile2(cachePath, JSON.stringify(output), "utf8");
    return { output, cached: false };
  })();
  storyJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    storyJobs.delete(cacheKey);
  }
}
async function polishRoleCopy(story) {
  const roles = Array.isArray(story.roles) ? story.roles.slice(0, 5) : [];
  const roleIds = roles.map((role) => String(role.id || "")).filter(Boolean);
  if (!roles.length || roleIds.length !== roles.length || new Set(roleIds).size !== roleIds.length) throw new Error("\u7F3A\u5C11\u53EF\u7CBE\u4FEE\u7684\u89D2\u8272");
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = DIANJING_REASONING_MODEL;
  const reasoningEffort = process.env.DIANJING_REASONING_EFFORT?.trim() || "medium";
  const editorPrompt = await readRoleCopyPrompt();
  const storyContext = {
    title: story.title,
    experienceMode: story.experienceMode,
    dramaticEngine: story.dramaticEngine,
    emotionalCore: story.emotionalCore,
    era: story.era,
    source: story.source,
    sourceExcerpt: story.sourceExcerpt,
    premise: story.premise,
    prologue: story.prologue,
    sceneMoment: story.sceneMoment,
    sceneRationale: story.sceneRationale,
    observations: story.observations,
    roles
  };
  const cacheKey = createHash2("sha256").update(JSON.stringify({ storyContext, editorPrompt, model, reasoningEffort })).digest("hex").slice(0, 24);
  const cachePath = join2(roleCopyCacheDirectory, `${cacheKey}.json`);
  try {
    return JSON.parse(await readFile2(cachePath, "utf8"));
  } catch {
  }
  const existingJob = roleCopyJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const copySchema = {
    type: "object",
    properties: {
      roles: {
        type: "array",
        minItems: roles.length,
        maxItems: roles.length,
        items: {
          type: "object",
          properties: {
            id: { type: "string", enum: roleIds },
            known: { type: "array", minItems: 3, maxItems: 3, items: { type: "string", maxLength: 42 } },
            hears: { type: "string", maxLength: 42 },
            intent: { type: "string", maxLength: 30 },
            misbelief: { type: "string", maxLength: 80 },
            momentPrompt: { type: "string", maxLength: 42 },
            momentReveal: { type: "string", maxLength: 72 },
            sourceActionPlain: { type: "string", maxLength: 52 },
            choiceLabel: { type: "string", maxLength: 24 },
            choiceResult: { type: "string", maxLength: 64 }
          },
          required: ["id", "known", "hears", "intent", "misbelief", "momentPrompt", "momentReveal", "sourceActionPlain", "choiceLabel", "choiceResult"],
          additionalProperties: false
        }
      }
    },
    required: ["roles"],
    additionalProperties: false
  };
  const job = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12e4);
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          reasoning_effort: reasoningEffort,
          messages: [
            { role: "system", content: editorPrompt },
            { role: "user", content: `\u8BF7\u7CBE\u4FEE\u4EE5\u4E0B\u4F53\u9A8C\u5305\u7684\u89D2\u8272\u6587\u6848\u3002\u4E8B\u5B9E\u53EA\u80FD\u6765\u81EA\u8F93\u5165\uFF1A
${JSON.stringify(storyContext)}` }
          ],
          response_format: { type: "json_schema", json_schema: { name: "dianjing_role_copy", strict: true, schema: copySchema } }
        }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`\u89D2\u8272\u6587\u6848\u7CBE\u4FEE\u8FD4\u56DE ${response.status}`);
      const payload = await response.json();
      if (payload.error) throw new Error(payload.error.message || "\u89D2\u8272\u6587\u6848\u7CBE\u4FEE\u5931\u8D25");
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("\u89D2\u8272\u6587\u6848\u7CBE\u4FEE\u6CA1\u6709\u8FD4\u56DE\u7ED3\u679C");
      const parsed = JSON.parse(content);
      const polished = Array.isArray(parsed.roles) ? parsed.roles : [];
      const returnedIds = new Set(polished.map((role) => role.id));
      if (polished.length !== roleIds.length || returnedIds.size !== roleIds.length || roleIds.some((id) => !returnedIds.has(id))) throw new Error("\u89D2\u8272\u6587\u6848\u7CBE\u4FEE\u7ED3\u679C\u4E0D\u5B8C\u6574");
      const forbidden = /这(?:说明|体现|反映|意味着)|象征|你是否注意到|尚未意识到/;
      for (const role of polished) {
        const combined = [...role.known, role.intent, role.momentPrompt, role.momentReveal, role.choiceResult].join("");
        if (!/[？?]$/.test(role.momentPrompt) || forbidden.test(combined) || !combined.includes("\u4F60")) throw new Error("\u89D2\u8272\u6587\u6848\u4ECD\u6709\u8BB2\u89E3\u8154\uFF0C\u672A\u91C7\u7528\u7CBE\u4FEE\u7ED3\u679C");
      }
      await mkdir2(roleCopyCacheDirectory, { recursive: true });
      await writeFile2(cachePath, JSON.stringify(polished), "utf8");
      return polished;
    } finally {
      clearTimeout(timeout);
    }
  })();
  roleCopyJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    roleCopyJobs.delete(cacheKey);
  }
}
function assertStoryQuality(output) {
  const roles = Array.isArray(output.roles) ? output.roles : [];
  const prologue = Array.isArray(output.prologue) ? output.prologue : [];
  const epilogue = Array.isArray(output.epilogue) ? output.epilogue : [];
  const source = typeof output.source === "string" ? output.source : "";
  const sourceExcerpt = typeof output.sourceExcerpt === "string" ? output.sourceExcerpt : "";
  const sceneRationale = typeof output.sceneRationale === "string" ? output.sceneRationale.trim() : "";
  const emotionalCore = typeof output.emotionalCore === "string" ? output.emotionalCore.trim() : "";
  const experienceMode = output.experienceMode;
  if (!roles.length || prologue.length < 7 || epilogue.length < 2) throw new Error("\u6545\u4E8B\u7ED3\u6784\u4E0D\u5B8C\u6574\uFF0C\u672A\u8FDB\u5165\u4F53\u9A8C");
  if (experienceMode === "perspective" && roles.length < 2) throw new Error("\u4FE1\u606F\u5DEE\u73B0\u573A\u7F3A\u5C11\u53EF\u5207\u6362\u4EBA\u7269\uFF0C\u672A\u8FDB\u5165\u4F53\u9A8C");
  if (experienceMode === "revelation" && roles.length > 2) throw new Error("\u63ED\u793A\u578B\u73B0\u573A\u4ECD\u5728\u5F3A\u884C\u5806\u53E0\u89D2\u8272\uFF0C\u672A\u8FDB\u5165\u4F53\u9A8C");
  if (!source || /待考|整理草稿|未知出处/.test(source) || sourceExcerpt.trim().length < 4) throw new Error("\u672A\u627E\u5230\u53EF\u6838\u5BF9\u7684\u539F\u5178\u4F9D\u636E");
  if (emotionalCore.length < 12) throw new Error("\u6CA1\u6709\u627E\u5230\u4F5C\u54C1\u771F\u6B63\u7684\u60C5\u611F\u6216\u620F\u5267\u9A71\u52A8\u529B");
  if (sceneRationale.length < 12) throw new Error("\u5173\u952E\u73B0\u573A\u6CA1\u6709\u7ECF\u8FC7\u5145\u5206\u6BD4\u8F83\uFF0C\u672A\u8FDB\u5165\u4F53\u9A8C");
  const forbiddenRole = roles.find((role) => typeof role.name !== "string" || /在场者|旁观者|某人|追寻者|思念者|被卷入/.test(role.name));
  if (forbiddenRole) throw new Error("\u89D2\u8272\u4ECD\u662F\u5360\u4F4D\u5185\u5BB9\uFF0C\u672A\u8FDB\u5165\u4F53\u9A8C");
  const ids = new Set(roles.map((role) => String(role.id || "")));
  if (ids.size !== roles.length || ids.has("")) throw new Error("\u89D2\u8272\u6807\u8BC6\u4E0D\u5B8C\u6574\uFF0C\u672A\u8FDB\u5165\u4F53\u9A8C");
  for (const role of roles) {
    const relations = Array.isArray(role.relations) ? role.relations : [];
    if (relations.some((relation) => !ids.has(String(relation.targetId || "")))) throw new Error("\u4EBA\u7269\u5173\u7CFB\u65E0\u6CD5\u5BF9\u5E94\uFF0C\u672A\u8FDB\u5165\u4F53\u9A8C");
  }
}
function readSceneImageRequest(value) {
  if (!value || typeof value !== "object") throw new Error("\u7F3A\u5C11\u573A\u666F\u6570\u636E");
  const candidate = value;
  const stringField = (key, limit) => typeof candidate[key] === "string" ? candidate[key].trim().slice(0, limit) : "";
  const roles = Array.isArray(candidate.roles) ? candidate.roles.slice(0, 5).flatMap((role) => {
    if (!role || typeof role !== "object") return [];
    const item = role;
    const id = typeof item.id === "string" ? item.id.trim().slice(0, 48) : "";
    const name = typeof item.name === "string" ? item.name.trim().slice(0, 24) : "";
    const identity = typeof item.identity === "string" ? item.identity.trim().slice(0, 60) : "";
    const anchorType = item.anchorType === "artifact" ? "artifact" : "figure";
    const anchorLabel = typeof item.anchorLabel === "string" ? item.anchorLabel.trim().slice(0, 24) : name;
    const x = typeof item.x === "number" ? Math.min(85, Math.max(15, item.x)) : 50;
    const y = typeof item.y === "number" ? Math.min(85, Math.max(15, item.y)) : 55;
    return id && name ? [{ id, name, identity, anchorType, anchorLabel, x, y }] : [];
  }) : [];
  const story = {
    title: stringField("title", 80),
    era: stringField("era", 80),
    sceneTitle: stringField("sceneTitle", 120),
    sceneMoment: stringField("sceneMoment", 500),
    sceneRationale: stringField("sceneRationale", 800),
    imagePrompt: stringField("imagePrompt", 4e3),
    officialEvidence: stringField("officialEvidence", 4e3),
    roles
  };
  if (!story.title || !story.sceneMoment || !story.imagePrompt) throw new Error("\u573A\u666F\u6570\u636E\u4E0D\u5B8C\u6574");
  return story;
}
function readRoleHotspotRequest(value) {
  if (!value || typeof value !== "object") throw new Error("\u7F3A\u5C11\u4EBA\u7269\u5B9A\u4F4D\u6570\u636E");
  const candidate = value;
  const imageUrl = typeof candidate.imageUrl === "string" ? candidate.imageUrl.trim() : "";
  const match = imageUrl.match(/^\/generated\/([a-f0-9]{20})\.(png|jpg|webp)$/);
  if (!match) throw new Error("\u4E3B\u753B\u9762\u5730\u5740\u65E0\u6548");
  const roles = Array.isArray(candidate.roles) ? candidate.roles.slice(0, 5).flatMap((role) => {
    if (!role || typeof role !== "object") return [];
    const item = role;
    const id = typeof item.id === "string" ? item.id.trim().slice(0, 48) : "";
    const name = typeof item.name === "string" ? item.name.trim().slice(0, 24) : "";
    const identity = typeof item.identity === "string" ? item.identity.trim().slice(0, 60) : "";
    const anchorType = item.anchorType === "artifact" ? "artifact" : "figure";
    const anchorLabel = typeof item.anchorLabel === "string" ? item.anchorLabel.trim().slice(0, 24) : name;
    const x = typeof item.x === "number" ? Math.min(95, Math.max(5, item.x)) : 50;
    const y = typeof item.y === "number" ? Math.min(95, Math.max(5, item.y)) : 55;
    return id && name ? [{ id, name, identity, anchorType, anchorLabel, x, y }] : [];
  }) : [];
  if (!roles.length || new Set(roles.map((role) => role.id)).size !== roles.length) throw new Error("\u4EBA\u7269\u5B9A\u4F4D\u6570\u636E\u4E0D\u5B8C\u6574");
  return { imageKey: match[1], imageExtension: match[2], roles };
}
function horizontalPosition(x) {
  if (x < 34) return "\u753B\u9762\u5DE6\u4FA7";
  if (x > 66) return "\u753B\u9762\u53F3\u4FA7";
  return "\u753B\u9762\u4E2D\u592E";
}
function verticalPosition(y) {
  if (y < 40) return "\u504F\u540E\u666F";
  if (y > 66) return "\u504F\u524D\u666F";
  return "\u4E2D\u666F";
}
function buildImagePrompt(story) {
  const roleLayout = story.roles.length ? story.roles.map((role) => role.anchorType === "artifact" ? `${role.name}\u4E0D\u5728\u73B0\u573A\uFF0C\u7531${role.anchorLabel}\u627F\u8F7D\u5176\u58F0\u97F3\uFF1B${role.anchorLabel}\u4F4D\u4E8E${horizontalPosition(role.x)}\u3001${verticalPosition(role.y)}\uFF0C\u4E0D\u5F97\u628A\u672C\u4EBA\u8089\u8EAB\u753B\u5165\u73B0\u573A` : `${role.name}\uFF08${role.identity}\uFF09\uFF1A${horizontalPosition(role.x)}\u3001${verticalPosition(role.y)}`).join("\uFF1B") : "\u8BA9\u6838\u5FC3\u4EBA\u7269\u5728\u753B\u9762\u4E2D\u5206\u6563\u7AD9\u4F4D\uFF0C\u5F7C\u6B64\u5173\u7CFB\u53EF\u8BFB";
  return [
    `\u4E3A\u4E2D\u56FD\u5386\u53F2\u5178\u6545\u300A${story.title}\u300B\u7ED8\u5236\u552F\u4E00\u4E00\u5F20\u53EF\u53CD\u590D\u89C2\u5BDF\u7684\u4E3B\u573A\u666F\u3002`,
    `\u65F6\u4EE3\uFF1A${story.era || "\u4F9D\u636E\u5178\u6545\u5224\u65AD"}\u3002\u573A\u666F\uFF1A${story.sceneTitle}\u3002`,
    `\u51DD\u56FA\u7684\u77AC\u95F4\uFF1A${story.sceneMoment}`,
    `\u753B\u9762\u8981\u542B\u84C4\u8868\u8FBE\u7684\u4E3B\u65E8\u4E0E\u51B2\u7A81\uFF1A${story.sceneRationale || "\u8BA9\u4EBA\u7269\u9009\u62E9\u4E0E\u5176\u540E\u679C\u540C\u65F6\u53EF\u89C1"}`,
    `\u5177\u4F53\u7ED8\u5236\u8BF4\u660E\uFF1A${story.imagePrompt}`,
    story.officialEvidence ? `\u5B98\u65B9\u6570\u636E\u7EA6\u675F\uFF08\u53EA\u6821\u51C6\u5178\u7C4D\u8EAB\u4EFD\u3001\u65F6\u4EE3\u3001\u7248\u672C\u548C\u8D23\u4EFB\u8005\uFF0C\u4E0D\u628A\u76EE\u5F55\u4FE1\u606F\u753B\u6210\u865A\u6784\u60C5\u8282\uFF09\uFF1A
${story.officialEvidence}` : "",
    `\u4EBA\u7269\u5E03\u5C40\uFF1A${roleLayout}\u3002\u4EBA\u7269\u4E4B\u95F4\u4FDD\u7559\u8DB3\u591F\u7A7A\u95F4\uFF0C\u4E0D\u8981\u6324\u6210\u5408\u7167\u3002`,
    "\u6A2A\u5411 16:9 \u5E7F\u89D2\u53D9\u4E8B\u6784\u56FE\uFF0C\u7A7A\u95F4\u5F00\u9614\uFF0C\u6709\u6E05\u695A\u7684\u524D\u666F\u3001\u4E2D\u666F\u3001\u8FDC\u666F\uFF1B\u89D2\u8272\u5168\u8EAB\u6216\u5927\u534A\u8EAB\u53EF\u8FA8\u8BA4\uFF0C\u9762\u90E8\u548C\u52A8\u4F5C\u6E05\u6670\uFF0C\u9002\u5408\u5728\u7F51\u9875\u4E0A\u53E0\u52A0\u4EBA\u7269\u70B9\u51FB\u70ED\u70B9\u3002",
    "\u628A\u4E3B\u65E8\u85CF\u8FDB\u7A7A\u95F4\u5BF9\u7167\u3001\u4EBA\u7269\u89C6\u7EBF\u3001\u8EAB\u4F53\u91CD\u5FC3\u3001\u88AB\u5F03\u7F6E\u6216\u4ECD\u5728\u4F7F\u7528\u7684\u5668\u7269\u548C\u73AF\u5883\u72B6\u6001\u4E2D\u3002\u7B2C\u4E00\u773C\u5FC5\u987B\u662F\u4E00\u5E45\u53EF\u4FE1\u7684\u5386\u53F2\u73B0\u573A\uFF0C\u7B2C\u4E8C\u773C\u624D\u9010\u6E10\u8BFB\u51FA\u8BBD\u523A\u3001\u60B2\u5267\u6216\u8BEF\u5224\uFF1B\u4E0D\u8981\u7528\u5938\u5F20\u9B3C\u8138\u3001\u6307\u6307\u70B9\u70B9\u3001\u6F2B\u753B\u7B26\u53F7\u6216\u6587\u5B57\u628A\u5BD3\u610F\u8BF4\u7834\u3002",
    "\u4E25\u683C\u9010\u5B57\u9075\u5B88\u5177\u4F53\u7ED8\u5236\u8BF4\u660E\u4E2D\u7684\u4EBA\u7269\u59FF\u6001\u548C\u652F\u6491\u5173\u7CFB\uFF0C\u4E0D\u5F97\u628A\u5750\u9760\u3001\u762B\u5750\u3001\u501A\u5899\u66FF\u6362\u6210\u8E72\u59FF\u3001\u534A\u8E72\u3001\u5750\u5728\u5173\u952E\u5668\u7269\u4E0A\u3001\u51C6\u5907\u8D77\u8EAB\u6216\u52B3\u52A8\u6446\u62CD\u3002",
    "\u5173\u952E\u5EFA\u7B51\u4E0E\u5668\u7269\u5FC5\u987B\u4EA4\u4EE3\u6765\u5386\u548C\u8FDE\u63A5\u5173\u7CFB\uFF1A\u81EA\u5BB6\u5899\u89D2\u8981\u770B\u5F97\u51FA\u4E0E\u519C\u820D\u6216\u9662\u843D\u76F8\u8FDE\uFF0C\u5BAB\u95E8\u8981\u5C5E\u4E8E\u5BAB\u5899\uFF0C\u8239\u8237\u8981\u5C5E\u4E8E\u5B8C\u6574\u8239\u4F53\uFF1B\u4E0D\u5F97\u7528\u5B64\u7ACB\u6B8B\u5899\u6216\u65E0\u6765\u5386\u9053\u5177\u6577\u884D\u3002",
    "\u753B\u6CD5\u501F\u9274\u897F\u65B9\u53E4\u5178\u5BD3\u610F\u753B\u4E00\u56FE\u591A\u4E49\u7684\u53D9\u4E8B\u5BC6\u5EA6\uFF0C\u4F46\u89C6\u89C9\u8BED\u8A00\u66F4\u4E2D\u5F0F\uFF1A\u7EE2\u672C\u8BBE\u8272\uFF0C\u517C\u5DE5\u5E26\u5199\uFF0C\u4F4E\u9971\u548C\u77FF\u7269\u8272\uFF0C\u7EC6\u5BC6\u7EBF\u63CF\uFF0C\u542B\u84C4\u7559\u767D\uFF0C\u81EA\u7136\u7A7A\u6C14\u611F\uFF1B\u670D\u9970\u3001\u5668\u7269\u3001\u5EFA\u7B51\u4E25\u683C\u4F9D\u636E\u4E2D\u56FD\u5386\u53F2\u65F6\u4EE3\u3002\u4E0D\u8981\u505A\u6444\u5F71\u7167\u7247\u3001\u5F71\u89C6\u6982\u5FF5\u6D77\u62A5\u6216\u897F\u5F0F\u6CB9\u753B\u4EBA\u7269\u3002",
    "\u53EA\u753B\u8FD9\u4E00\u79D2\uFF0C\u4E0D\u753B\u4E4B\u540E\u624D\u53D1\u751F\u7684\u7ED3\u679C\u3002\u753B\u9762\u4E2D\u4E0D\u8981\u51FA\u73B0\u6587\u5B57\u3001\u9898\u5B57\u3001\u5370\u7AE0\u3001\u6C34\u5370\u3001\u8FB9\u6846\u3001\u73B0\u4EE3\u7269\u4EF6\u6216\u52A8\u6F2B\u9020\u578B\u3002"
  ].join("\n");
}
async function generateSceneImage(story) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2";
  const quality = process.env.DIANJING_IMAGE_QUALITY?.trim() || "low";
  const size = process.env.DIANJING_IMAGE_SIZE?.trim() || "1536x864";
  const prompt = buildImagePrompt(story);
  const cacheKey = createHash2("sha256").update(JSON.stringify({ model, quality, size, prompt })).digest("hex").slice(0, 20);
  for (const extension of ["png", "jpg", "webp"]) {
    const filename = `${cacheKey}.${extension}`;
    try {
      await access2(join2(generatedImageDirectory, filename));
      return { imageUrl: publicPath(`/generated/${filename}`), cached: true, model };
    } catch {
    }
  }
  const existingJob = imageJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const job = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15e4);
    try {
      const response = await fetch(`${baseUrl}/images/generations`, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          prompt,
          n: 1,
          size,
          quality,
          background: "opaque",
          output_format: "png",
          moderation: "auto"
        }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`\u56FE\u7247\u670D\u52A1\u8FD4\u56DE ${response.status}`);
      const payload = await response.json();
      if (payload.error) throw new Error(payload.error.message || "\u56FE\u7247\u751F\u6210\u5931\u8D25");
      const encoded = payload.data?.[0]?.b64_json;
      if (!encoded) throw new Error("\u56FE\u7247\u670D\u52A1\u6CA1\u6709\u8FD4\u56DE\u56FE\u50CF");
      const bytes = Buffer.from(encoded, "base64");
      if (bytes.byteLength < 5e4) throw new Error("\u8FD4\u56DE\u7684\u56FE\u50CF\u6570\u636E\u4E0D\u5B8C\u6574");
      const extension = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? "png" : bytes[0] === 255 && bytes[1] === 216 ? "jpg" : bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP" ? "webp" : "png";
      const filename = `${cacheKey}.${extension}`;
      const outputPath = join2(generatedImageDirectory, filename);
      await mkdir2(generatedImageDirectory, { recursive: true });
      await writeFile2(outputPath, bytes);
      return { imageUrl: publicPath(`/generated/${filename}`), cached: false, model };
    } finally {
      clearTimeout(timeout);
    }
  })();
  imageJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    imageJobs.delete(cacheKey);
  }
}
function readShadowStory(value) {
  if (!value || typeof value !== "object") throw new Error("\u7F3A\u5C11\u76AE\u5F71\u5267\u60C5\u6570\u636E");
  const item = value;
  const text = (key, limit = 2e3) => typeof item[key] === "string" ? item[key].trim().slice(0, limit) : "";
  const list = (key) => Array.isArray(item[key]) ? item[key].filter((line) => typeof line === "string").slice(0, 12) : [];
  const roles = Array.isArray(item.roles) ? item.roles.slice(0, 8).flatMap((role) => {
    if (!role || typeof role !== "object") return [];
    const source = role;
    const roleText = (key, limit = 300) => typeof source[key] === "string" ? source[key].trim().slice(0, limit) : "";
    const id = roleText("id", 48), name = roleText("name", 24);
    return id && name ? [{ id, name, identity: roleText("identity", 80), intent: roleText("intent"), sourceAction: roleText("sourceAction"), sourceActionPlain: roleText("sourceActionPlain"), choiceResult: roleText("choiceResult") }] : [];
  }) : [];
  const sourceResolution = item.sourceResolution && typeof item.sourceResolution === "object" ? item.sourceResolution : void 0;
  const resolvedCanonicalText = typeof sourceResolution?.canonicalText === "string" ? sourceResolution.canonicalText.trim().slice(0, 12e3) : "";
  const sourceExcerpt = text("sourceExcerpt", 12e3);
  const output = { query: text("query", 120), title: text("title", 80), era: text("era", 80), source: text("source", 160), sourceExcerpt, canonicalText: resolvedCanonicalText || sourceExcerpt, emotionalCore: text("emotionalCore", 300), premise: text("premise", 500), prologue: list("prologue"), sceneTitle: text("sceneTitle", 120), sceneMoment: text("sceneMoment", 500), sceneRationale: text("sceneRationale", 800), epilogue: list("epilogue"), imagePrompt: text("imagePrompt", 4e3), officialEvidence: text("officialEvidence", 4e3), roles };
  if (!output.title || !output.source || output.canonicalText.length < 4 || output.prologue.length < 2 || !output.roles.length) throw new Error("\u4E09\u5408\u4E00\u6545\u4E8B\u5305\u7F3A\u5C11\u53EF\u6838\u5BF9\u7684\u5B8C\u6574\u76F8\u5173\u539F\u6587\u6216\u5B8C\u6574\u5267\u60C5\uFF0C\u5C1A\u4E0D\u80FD\u7F16\u6392\u76AE\u5F71\u620F");
  return output;
}
function shadowAction(value) {
  if (/剑|刺|斩|杀|击|打|斧|刀/.test(value)) return "strike";
  if (/举|抬|托|指|示/.test(value)) return "raise";
  if (/写|书|奏|词|笔/.test(value)) return "write";
  if (/琴|弹|鼓|乐/.test(value)) return "play";
  if (/走|逃|奔|追|渡|赴|入|出/.test(value)) return "walk";
  if (/拜|谢|跪|辞/.test(value)) return "bow";
  if (/惊|退|惧|怕|避/.test(value)) return "recoil";
  if (/默|不应|静|停/.test(value)) return "still";
  return "gesture";
}
function shadowIdDistance(left, right) {
  const a = left.toLowerCase().replace(/[_\s]+/g, "-");
  const b = right.toLowerCase().replace(/[_\s]+/g, "-");
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const prior = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = prior;
    }
  }
  return row[b.length];
}
function canonicalShadowId(value, candidates) {
  if (candidates.includes(value)) return value;
  const normalized = value.toLowerCase().replace(/[_\s]+/g, "-");
  const exact = candidates.find((candidate) => candidate.toLowerCase().replace(/[_\s]+/g, "-") === normalized);
  if (exact) return exact;
  const ranked = candidates.map((candidate) => ({ candidate, distance: shadowIdDistance(value, candidate) })).sort((a, b) => a.distance - b.distance);
  return ranked[0] && ranked[0].distance <= Math.max(2, Math.floor(normalized.length * 0.2)) ? ranked[0].candidate : value;
}
function canonicalShadowSpeaker(value, roles) {
  if (/^(narrator|旁白|叙述|说书人)$/.test(value.trim())) return "narrator";
  const byName = roles.find((role) => role.name === value.trim());
  return byName?.id || canonicalShadowId(value, roles.map((role) => role.id));
}
function conciseShadowPlain(value, limit = 34) {
  const clauses = value.split(/(?<=[，。！？；])/).map((part) => part.trim()).filter(Boolean);
  let result = "";
  for (const clause of clauses) {
    if (result && result.length + clause.length > limit) break;
    result += clause;
    if (result.length >= Math.min(18, limit)) break;
  }
  const selected = result || value;
  return selected.length <= limit ? selected : `${selected.slice(0, limit - 1)}\u2026`;
}
function shadowTechnique(text, phraseIndex, phraseCount) {
  if (phraseIndex === phraseCount - 1) return "freeze";
  if (/三举|玉玦|示意.*三|举.*三/.test(text)) return "three-raises";
  if (/碎斗|摔碎|撞破|诛杀/.test(text)) return "strike";
  if (/舞剑|拔剑|挥剑|剑舞/.test(text)) return "sword-dance";
  if (/闯|撞|奔|冲|扑|追|夜驰|疾驰/.test(text)) return "rush";
  if (/饮|敬酒|酒|卮/.test(text)) return "drink";
  if (/拜|跪|谢罪|请罪|作揖/.test(text)) return "bow";
  if (/逃|脱身|离|退|归|辞|走/.test(text)) return "exit";
  if (/击|打|斩|刺|劈|碎|诛|杀|震怒/.test(text)) return "strike";
  if (/惊|怒|惧|挡|护|沉默|不应/.test(text)) return "recoil";
  if (phraseIndex === 0) return "enter";
  return "gesture";
}
function shadowPercussion(text, technique, index) {
  if (technique === "freeze") return "silence";
  if (technique === "sword-dance" || technique === "rush" || technique === "strike") return index % 2 ? "gong" : "drum";
  if (technique === "three-raises") return index % 2 ? "gong" : "clapper";
  if (technique === "drink" || technique === "bow") return index % 2 ? "strings" : "clapper";
  if (/怒|惊|危|杀|军/.test(text)) return index % 2 ? "small-gong" : "drum";
  return index % 2 ? "strings" : "clapper";
}
function shadowActionId(text, phraseIndex, phraseCount, castCount, allowFallback = true) {
  if (phraseIndex === phraseCount - 1) return castCount > 1 ? "freeze-opposed" : "freeze-front";
  const rules = [
    [/蓄势|稳身|收剑|候场/, "ready-low"],
    [/第三次.*举/, "command"],
    [/三举|示意.*三|举.*三/, "raise-object-three"],
    [/舞剑|剑舞|回环.*剑|拔剑.*(起舞|舞动)|剑路/, "sword-dance"],
    [/拔剑|出鞘/, "draw-sword"],
    [/直刺|刺向|挺剑|突刺/, "sword-thrust"],
    [/挥剑|横斩|劈砍|斩下/, "sword-slash"],
    [/挡剑|格挡|架住|护住/, "blade-parry"],
    [/提盾.*冲向|冲向.*帐门/, "enter-rush"],
    [/撞帐|撞阵|持盾.*撞|举盾.*冲|侧盾.*撞/, "shield-ram"],
    [/闯|急奔|冲来|夜驰|疾驰/, "enter-rush"],
    [/追赶|追击|紧追/, "chase"],
    [/逃|脱身|急退|奔出|离席/, "exit-fast"],
    [/下场|离去|退去|告辞/, "exit-calm"],
    [/潜入|偷进|潜行|悄悄|密入/, "enter-sneak"],
    [/上场|入场|入帐|进殿|走来|登场/, "enter-calm"],
    [/逼近|走近|趋前|靠近/, "approach"],
    [/后退|退让|退闪|避开/, "retreat"],
    [/拜谢|谢罪|请罪|深拜/, "bow-deep"],
    [/叩首|磕头|伏地/, "kowtow"],
    [/作揖|行礼|抱拳|见礼/, "salute-fist"],
    [/饮酒|喝酒|举杯.*饮|卮酒/, "drink-cup"],
    [/敬酒|相敬|祝酒/, "toast"],
    [/斟酒|倒酒|提壶/, "pour-wine"],
    [/呈上|献出|递交|奉上/, "present-object"],
    [/接过|收下|接住/, "receive-object"],
    [/读信|读书|诵读|展读/, "read-scroll"],
    [/写信|书写|挥毫|作书/, "write-brush"],
    [/密报|耳语|低声|悄声/, "whisper"],
    [/密谋|商议|策划|献计/, "plot-close"],
    [/发令|下令|命令|号令/, "command"],
    [/拒绝|不许|拦住|不应/, "refuse"],
    [/斥责|痛骂|指斥|责问/, "point-accuse"],
    [/指向|指出|指给/, "point-person"],
    [/恳求|请求|求情|陈情/, "plead"],
    [/解释|辩白|诉说|自陈/, "open-arms"],
    [/大怒|震怒|怒起|暴怒/, "anger-rise"],
    [/拍案|顿拳|震案/, "fist-slam"],
    [/大惊|震惊|愕然|吃惊/, "surprise-start"],
    [/害怕|恐惧|惊退|畏惧/, "fear-recoil"],
    [/悲痛|哀伤|痛哭|悲恸/, "grief-bend"],
    [/大笑|狂笑|哄笑/, "laugh-open"],
    [/犹豫|迟疑|踌躇/, "hesitate-step"],
    [/沉思|思考|谋划|抚须/, "think-stroke"],
    [/决意|坚定|挺身/, "resolve-rise"],
    [/直立|挺立|昂然立定/, "ready-high"],
    [/按剑|握剑|剑柄/, "stance-guard"],
    [/不应|不动|默然|沉默|按兵不发|无动于衷/, "stance-closed"],
    [/击|打|拳|痛殴/, "punch-straight"],
    [/擒|抓住|制住|拿住/, "seize-arm"],
    [/摔|掀翻|扔倒/, "throw-down"],
    [/跌倒|倒下|摔倒/, "fall-down"],
    [/耕田|挥锄|锄地/, "farm-hoe"],
    [/劈柴|挥斧|砍木/, "chop-wood"],
    [/(第一次|第二次|第三次).*举|举.*(玉|玦|物)|举起|抬起|展示|示意/, "raise-object"],
    [/虎啸|咆哮|吼叫/, "animal-roar"],
    [/猛扑|扑向|扑击/, "animal-pounce"],
    [/触株|撞树桩/, "rabbit-hit-stump"],
    [/兔.*窜|兔.*逃|野兔.*奔/, "rabbit-bolt"],
    [/龙.*腾|腾空|升天/, "dragon-fly"]
  ];
  for (const [pattern, actionId] of rules) if (pattern.test(text)) return actionId;
  if (!allowFallback) return "";
  const fallback = ["enter-calm", "look-scan", "approach", "open-arms", "point-person", "refuse", "resolve-rise", "retreat"];
  return fallback[Math.min(fallback.length - 1, phraseIndex)];
}
function shadowActionVariant(actionId, used) {
  const families = {
    "sword-dance": ["draw-sword", "sword-raise", "sword-slash", "sword-thrust", "blade-parry", "victory-pose"],
    "raise-object-three": ["raise-object", "glare", "point-person", "anger-rise", "stance-proud"],
    "raise-object": ["raise-object", "point-person", "command", "glare", "stance-proud"],
    "drink-cup": ["pour-wine", "toast", "drink-cup", "smile-nod", "bow-shallow"],
    "enter-rush": ["enter-rush", "stop-abrupt", "approach", "glare", "stance-guard"],
    "shield-ram": ["enter-rush", "shield-ram", "stop-abrupt", "glare", "stance-guard"],
    "enter-calm": ["enter-calm", "walk-forward", "approach", "salute-fist", "ready-high"],
    "punch-straight": ["ready-low", "punch-straight", "punch-double", "grapple", "victory-pose"],
    "animal-pounce": ["animal-prowl", "animal-run", "animal-leap", "animal-pounce", "animal-roar"],
    "present-object": ["approach", "present-object", "bow-shallow", "open-arms", "freeze-front"],
    "exit-fast": ["look-back", "retreat", "exit-fast", "group-recoil", "freeze-opposed"]
  };
  return (families[actionId] || []).find((candidate) => !used.has(candidate)) || actionId;
}
function shadowReactionAction(text) {
  if (/击|打|斩|刺|撞|扑|摔|杀|冲/.test(text)) return "stagger-hit";
  if (/怒|骂|责|令|拒/.test(text)) return "fear-recoil";
  if (/惊|突然|真龙|虎|密报|告急/.test(text)) return "surprise-start";
  if (/拜|求|谢|呈|献/.test(text)) return "look-down";
  if (/密谋|耳语|低声/.test(text)) return "listen";
  if (/焦躁|不耐|急切|踱步/.test(text)) return "impatient-pace";
  return "doubt-tilt";
}
function shadowPhraseActors(scene, roles, speaker, text, phraseIndex, actionId, lastActorRoleId, sceneLeadRoleId) {
  const castIds = scene.cast.map((entry) => entry.roleId).filter((roleId) => roles.some((role) => role.id === roleId));
  const mentions = roles.filter((role) => castIds.includes(role.id) && text.includes(role.name)).map((role) => ({ roleId: role.id, at: text.indexOf(role.name) })).sort((left, right) => left.at - right.at);
  const anchorRules = [
    [/sword|blade|draw/, /拔剑|舞剑|挥剑|刺|斩|剑/],
    [/shield|rush/, /提盾|举盾|撞|冲|闯/],
    [/raise|point|command/, /举|指|令|示意/],
    [/drink|toast|pour/, /饮|喝|敬|斟|杯|酒/],
    [/bow|salute|kowtow/, /拜|揖|叩|礼/],
    [/strike|punch|kick|grapple|seize|throw/, /击|打|拳|踢|擒|摔|抓/],
    [/enter|walk|approach|retreat|exit|chase/, /入|来|走|进|退|逃|追/],
    [/animal/, /扑|奔|跃|吼|窜|撞/]
  ];
  const anchorPattern = anchorRules.find(([idPattern]) => idPattern.test(actionId))?.[1];
  const anchorAt = anchorPattern ? text.search(anchorPattern) : -1;
  const beforeAnchor = anchorAt >= 0 ? mentions.filter((mention) => mention.at <= anchorAt).at(-1)?.roleId : "";
  const pronounLead = /^(他|她|它|其|又|再|随后|继而)/.test(text.trim()) ? lastActorRoleId : "";
  const actorRoleId = beforeAnchor || pronounLead || (anchorAt >= 0 ? sceneLeadRoleId || lastActorRoleId : mentions[0]?.roleId) || sceneLeadRoleId || lastActorRoleId || (castIds.includes(speaker) ? speaker : castIds[phraseIndex % Math.max(1, castIds.length)]) || "";
  const responderRoleId = mentions.find((mention) => mention.roleId !== actorRoleId)?.roleId || castIds.find((roleId) => roleId !== actorRoleId) || "";
  return { actorRoleId, responderRoleId };
}
function upgradeShadowPerformance(input) {
  const roleIds = new Set(input.roles.map((role) => role.id));
  const scenes = input.scenes.map((scene) => {
    const speaker = canonicalShadowSpeaker(scene.speaker, input.roles);
    const existing = scene.performance;
    const modelPhrases = Array.isArray(existing?.phrases) ? existing.phrases : [];
    const isModelDirected = modelPhrases.length >= 1 && modelPhrases.length <= 2 && modelPhrases.every((phrase) => Boolean(phrase.actorRoleId && phrase.actionId));
    if (isModelDirected) {
      return {
        ...scene,
        speaker,
        plain: conciseShadowPlain(scene.plain),
        duration: Math.min(16e3, Math.max(3600, scene.duration)),
        performance: {
          school: "\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u8868\u6F14\u8BED\u6C47\u53C2\u8003",
          vocal: roleIds.has(speaker) ? "\u89D2\u8272\u767D" : "\u5FF5\u767D",
          intent: String(existing?.intent || scene.plain),
          decisiveAction: String(existing?.decisiveAction || modelPhrases.find((phrase) => phrase.purpose === "decisive")?.action || scene.plain),
          stagePicture: String(existing?.stagePicture || modelPhrases.at(-1)?.action || "\u5173\u952E\u53E5\u77ED\u52A8\u540E\u6536\u4F4F"),
          phrases: modelPhrases.map((phrase) => ({
            ...phrase,
            actorRoleId: canonicalShadowId(phrase.actorRoleId, [...roleIds]),
            responderRoleId: phrase.responderRoleId ? canonicalShadowId(phrase.responderRoleId, [...roleIds]) : "",
            propId: phrase.propId || ""
          }))
        }
      };
    }
    const sceneText = `${scene.title} ${scene.plain} ${scene.beats.map((beat) => `${beat.name} ${beat.action}`).join(" ")}`;
    const major = /三举|舞剑|撞|闯|击|打|斩|刺|碎|杀|逃|追|虎|龙/.test(sceneText);
    const duration = Math.min(6500, Math.max(3600, 3700 + Math.min(4, scene.cast.length) * 180 + (major ? 950 : 280)));
    const sceneLeadRoleId = input.roles.filter((role) => scene.title.includes(role.name)).sort((left, right) => scene.title.indexOf(left.name) - scene.title.indexOf(right.name))[0]?.id || "";
    let lastActorRoleId = sceneLeadRoleId || (roleIds.has(speaker) ? speaker : "");
    const usedActions = /* @__PURE__ */ new Set();
    const phrases = scene.beats.map((beat, index) => {
      const technique = shadowTechnique(`${scene.title} ${scene.plain}`, index, scene.beats.length);
      const localText = `${beat.name} ${beat.action}`;
      const beatText = `${localText} ${scene.title} ${scene.plain}`;
      const actorText = `${beat.action} ${scene.title} ${scene.plain}`;
      let actionId = shadowActionId(localText, index, scene.beats.length, scene.cast.length, false) || shadowActionId(`${scene.title} ${scene.plain}`, index, scene.beats.length, scene.cast.length);
      if (usedActions.has(actionId) && index < scene.beats.length - 1) {
        actionId = shadowActionVariant(actionId, usedActions);
      }
      usedActions.add(actionId);
      const actors = shadowPhraseActors(scene, input.roles, speaker, actorText, index, actionId, lastActorRoleId, sceneLeadRoleId);
      if (actors.actorRoleId) lastActorRoleId = actors.actorRoleId;
      return {
        at: index === scene.beats.length - 1 ? 0.9 : Math.round(index / Math.max(1, scene.beats.length - 1) * 840) / 1e3,
        purpose: index === scene.beats.length - 1 ? "freeze" : index === 0 ? "prepare" : index === 1 ? "decisive" : "reaction",
        name: beat.name,
        action: beat.action,
        cue: shadowPercussion(sceneText, technique, index),
        technique,
        actionId,
        actorRoleId: actors.actorRoleId,
        reactionActionId: index === scene.beats.length - 1 ? "" : shadowReactionAction(localText),
        responderRoleId: index === scene.beats.length - 1 ? "" : actors.responderRoleId,
        propId: ""
      };
    });
    return {
      ...scene,
      duration,
      speaker,
      plain: conciseShadowPlain(scene.plain),
      performance: {
        school: "\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u8868\u6F14\u8BED\u6C47\u53C2\u8003",
        vocal: roleIds.has(speaker) ? "\u89D2\u8272\u767D" : "\u5FF5\u767D",
        intent: scene.plain,
        decisiveAction: phrases.find((phrase) => phrase.purpose === "decisive")?.action || scene.plain,
        stagePicture: phrases.at(-1)?.action || "\u6536\u4F4F\u4EAE\u76F8",
        phrases
      }
    };
  });
  return {
    ...input,
    heritage: {
      school: "\u534E\u53BF\u76AE\u5F71\xB7\u7897\u7897\u8154\u8868\u6F14\u8BED\u6C47\u53C2\u8003",
      basis: ["\u900F\u5149\u5F71\u7A97", "\u4E09\u7B7E\u64CD\u7EB5\u4E0E\u591A\u5173\u8282\u5F71\u4EBA", "\u5FF5\u767D\u548C\u5668\u4E50\u540C\u573A", "\u53F0\u53E3\u51FA\u5165", "\u9523\u9F13\u70B9\u50AC\u52A8\u52A8\u4F5C", "\u4EAE\u76F8\u5B9A\u683C"],
      boundary: "\u6570\u5B57\u6392\u6F14\u53C2\u8003\u975E\u9057\u8868\u6F14\u8BED\u6C47\uFF0C\u4E0D\u5192\u5145\u4F20\u627F\u4EBA\u73B0\u573A\u6F14\u51FA\u6216\u771F\u5B9E\u7897\u7897\u8154\u5F55\u97F3\u3002"
    },
    scenes
  };
}
function normalizeDirectSceneMotion(scene, motion) {
  const normalizeFrames = (frames) => {
    const byOffset = /* @__PURE__ */ new Map();
    frames.forEach((frame) => {
      const offset = Math.max(0, Math.min(1, Number(frame.offset) || 0));
      byOffset.set(offset, { offset, transform: String(frame.transform || "rotate(0deg)"), opacity: Math.max(0, Math.min(1, Number(frame.opacity ?? 1))) });
    });
    const normalized = [...byOffset.values()].sort((left, right) => left.offset - right.offset);
    if (normalized.length && normalized[0].offset > 0) normalized.unshift({ ...normalized[0], offset: 0 });
    if (normalized.length && normalized.at(-1).offset < 1) normalized.push({ ...normalized.at(-1), offset: 1 });
    return normalized;
  };
  const phrases = (motion.performance?.phrases || []).slice(0, 2).map((phrase, index) => ({
    ...phrase,
    at: Math.max(0, Math.min(0.9, Number(phrase.at) || (index ? 0.52 : 0.08))),
    actionId: "direct-joint-track",
    reactionActionId: "",
    repeat: 1,
    duration: Math.round(Math.max(3600, Math.min(16e3, Number(motion.duration) || scene.duration)))
  }));
  return {
    ...motion,
    duration: Math.round(Math.max(3600, Math.min(16e3, Number(motion.duration) || scene.duration))),
    performance: { ...motion.performance, phrases },
    stageEffects: (motion.stageEffects || []).filter((effect) => effect.kind !== "impact").slice(0, 3),
    tracks: (motion.tracks || []).map((track) => ({ ...track, frames: normalizeFrames(track.frames) })),
    propTracks: (motion.propTracks || []).map((track) => ({ ...track, frames: normalizeFrames(track.frames) }))
  };
}
function inspectDirectSceneMotion(scene, roles, props, motion) {
  const issues = [];
  const castIds = new Set(scene.cast.map((entry) => entry.roleId));
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const propById = new Map(props.map((prop) => [prop.id, prop]));
  const scenePropIds = new Set(scene.props);
  const trackKeys = /* @__PURE__ */ new Set();
  const actorTrackIds = /* @__PURE__ */ new Set();
  if (!Number.isFinite(motion.duration) || motion.duration < 3600 || motion.duration > 16e3) issues.push("\u672C\u5E55\u65F6\u957F\u5FC5\u987B\u6309\u52A8\u4F5C\u590D\u6742\u5EA6\u843D\u5728 3.6\u201416 \u79D2\uFF0C\u800C\u4E0D\u662F\u56FA\u5B9A\u5957\u7528 7 \u79D2");
  if (!motion.performance?.phrases?.length || motion.performance.phrases.length > 2) issues.push("\u6BCF\u5E55\u53EA\u5141\u8BB8\u4E00\u4E2A\u4E3B\u52A8\u4F5C\u548C\u81F3\u591A\u4E00\u4E2A\u660E\u786E\u53CD\u5E94\u52A8\u4F5C");
  motion.tracks.forEach((track) => {
    const key = `${track.roleId}:${track.joint}`;
    if (trackKeys.has(key)) issues.push(`\u91CD\u590D\u8F68\u8FF9 ${key}`);
    trackKeys.add(key);
    actorTrackIds.add(track.roleId);
    if (!castIds.has(track.roleId) || !roleById.has(track.roleId)) issues.push(`\u8F68\u8FF9\u6F14\u5458\u4E0D\u5728\u672C\u5E55\uFF1A${track.roleId}`);
    const role = roleById.get(track.roleId);
    if (role) {
      const animal = animalRigKinds.has(role.rig);
      if (animal && ["lu", "lf", "ru", "rf", "ll", "rl"].includes(track.joint)) issues.push(`${role.name} \u662F\u517D\u5F62\u9AA8\u67B6\uFF0C\u4E0D\u80FD\u4F7F\u7528\u4EBA\u5F62\u5173\u8282 ${track.joint}`);
      if (!animal && ["front", "rear", "tail"].includes(track.joint)) issues.push(`${role.name} \u662F\u4EBA\u5F62\u9AA8\u67B6\uFF0C\u4E0D\u80FD\u4F7F\u7528\u517D\u5F62\u5173\u8282 ${track.joint}`);
      if (!animal) {
        const topology = bodyTopology(role);
        if (topology.missingLeftArm && ["lu", "lf"].includes(track.joint)) issues.push(`${role.name} \u6CA1\u6709\u5DE6\u81C2\uFF0C\u4E0D\u80FD\u6267\u884C ${track.joint}`);
        if (topology.missingRightArm && ["ru", "rf"].includes(track.joint)) issues.push(`${role.name} \u6CA1\u6709\u53F3\u81C2\uFF0C\u4E0D\u80FD\u6267\u884C ${track.joint}`);
        if (topology.missingLeftLeg && track.joint === "ll") issues.push(`${role.name} \u6CA1\u6709\u5DE6\u817F\uFF0C\u4E0D\u80FD\u6267\u884C ll`);
        if (topology.missingRightLeg && track.joint === "rl") issues.push(`${role.name} \u6CA1\u6709\u53F3\u817F\uFF0C\u4E0D\u80FD\u6267\u884C rl`);
      }
    }
    if (track.frames.length < 4) issues.push(`${key} \u5C11\u4E8E\u56DB\u4E2A\u52A8\u4F5C\u9636\u6BB5`);
    if (track.frames[0]?.offset !== 0 || track.frames.at(-1)?.offset !== 1) issues.push(`${key} \u5FC5\u987B\u4ECE 0 \u5199\u5230 1`);
    if (track.frames.some((frame, index) => index > 0 && frame.offset <= track.frames[index - 1].offset)) issues.push(`${key} \u7684\u65F6\u95F4\u70B9\u6CA1\u6709\u4E25\u683C\u9012\u589E`);
    if (new Set(track.frames.map((frame) => `${frame.transform}|${frame.opacity ?? 1}`)).size < 2) issues.push(`${key} \u5B9E\u9645\u6CA1\u6709\u8FD0\u52A8`);
    track.frames.forEach((frame) => {
      if (track.joint !== "root" && !/^\s*rotate\(\s*-?[\d.]+deg\s*\)\s*$/.test(frame.transform)) issues.push(`${key} \u7684\u80A2\u4F53\u8F68\u8FF9\u53EA\u80FD\u65CB\u8F6C\uFF0C\u4E0D\u80FD\u72EC\u7ACB\u98DE\u51FA\u8EAB\u4F53`);
      const rotations = [...frame.transform.matchAll(/rotate\(\s*(-?[\d.]+)deg\s*\)/g)].map((match) => Math.abs(Number(match[1])));
      if (rotations.some((rotation) => rotation > 88)) issues.push(`${key} \u7684\u65CB\u8F6C\u8D85\u8FC7\u76AE\u5F71\u53EF\u8BFB\u8303\u56F4`);
      const translations = [...frame.transform.matchAll(/translate[XY]\(\s*(-?[\d.]+)px\s*\)/g)].map((match) => Math.abs(Number(match[1])));
      if (track.joint === "root" && translations.some((translation) => translation > 260)) issues.push(`${key} \u7684\u6574\u4F53\u4F4D\u79FB\u8FC7\u5927\uFF0C\u5BB9\u6613\u5F62\u6210\u77AC\u79FB`);
    });
  });
  motion.performance?.phrases?.forEach((phrase) => {
    if (!castIds.has(phrase.actorRoleId)) issues.push(`\u52A8\u4F5C\u6F14\u5458\u4E0D\u5728\u672C\u5E55\uFF1A${phrase.actorRoleId}`);
    if (!actorTrackIds.has(phrase.actorRoleId)) issues.push(`${phrase.actorRoleId} \u6709\u52A8\u4F5C\u63CF\u8FF0\u5374\u6CA1\u6709\u5BF9\u5E94\u5173\u8282\u8F68\u8FF9`);
    const role = roleById.get(phrase.actorRoleId);
    if (role && !phrase.action.includes(role.name)) issues.push(`\u52A8\u4F5C\u63CF\u8FF0\u5FC5\u987B\u660E\u786E\u5199\u51FA\u65BD\u4E8B\u8005 ${role.name}`);
    if (phrase.propId) {
      const prop = propById.get(phrase.propId);
      if (!prop || !scenePropIds.has(phrase.propId)) issues.push(`\u52A8\u4F5C\u5F15\u7528\u4E86\u672A\u4E0A\u573A\u9053\u5177 ${phrase.propId}`);
      else if (prop.ownerRoleId !== "stage" && prop.ownerRoleId !== phrase.actorRoleId) issues.push(`${phrase.actorRoleId} \u4E0D\u80FD\u64CD\u7EB5\u5C5E\u4E8E ${prop.ownerRoleId} \u7684\u9053\u5177 ${phrase.propId}`);
      else if (prop.attachTo !== "stage" && !trackKeys.has(`${phrase.actorRoleId}:${prop.attachTo}`)) issues.push(`\u9053\u5177 ${phrase.propId} \u7ED1\u5B9A\u5728 ${prop.attachTo}\uFF0C\u4F46\u8BE5\u5173\u8282\u6CA1\u6709\u540C\u6B65\u8F68\u8FF9`);
    }
  });
  motion.propTracks.forEach((track) => {
    const prop = propById.get(track.propId);
    if (!scenePropIds.has(track.propId) || !prop) issues.push(`\u9053\u5177\u8F68\u8FF9\u5F15\u7528\u4E86\u672A\u4E0A\u573A\u9053\u5177 ${track.propId}`);
    else if (prop.attachTo !== "stage" && prop.ownerRoleId !== "stage") issues.push(`\u624B\u6301\u9053\u5177 ${track.propId} \u4E0D\u5F97\u72EC\u7ACB\u98DE\u884C\uFF0C\u5FC5\u987B\u7EE7\u627F\u7ED1\u5B9A\u5173\u8282`);
    if (track.frames.length < 4 || track.frames[0]?.offset !== 0 || track.frames.at(-1)?.offset !== 1) issues.push(`\u9053\u5177 ${track.propId} \u5FC5\u987B\u5199\u5B8C\u6574\u52A8\u4F5C\u9636\u6BB5`);
  });
  const sceneText = `${scene.title} ${scene.plain} ${scene.source} ${scene.beats.map((beat) => beat.action).join(" ")}`;
  props.filter((prop) => scenePropIds.has(prop.id) && (sceneText.includes(prop.name) || sceneText.includes(prop.id))).forEach((prop) => {
    if (!motion.performance.phrases.some((phrase) => phrase.propId === prop.id)) issues.push(`\u5267\u60C5\u660E\u786E\u4F7F\u7528\u9053\u5177 ${prop.name}\uFF0C\u4E3B\u52A8\u4F5C\u5374\u6CA1\u6709\u7ED1\u5B9A ${prop.id}`);
  });
  const decisiveActor = motion.performance?.phrases?.[0]?.actorRoleId;
  const decisiveRole = decisiveActor ? roleById.get(decisiveActor) : void 0;
  const decisiveTracks = motion.tracks.filter((track) => track.roleId === decisiveActor);
  if (decisiveRole && decisiveTracks.length && decisiveTracks.every((track) => track.joint === "root")) issues.push(`${decisiveRole.name} \u7684\u4E3B\u52A8\u4F5C\u53EA\u6709\u6574\u4F53\u4F4D\u79FB\uFF0C\u6CA1\u6709\u5934\u3001\u624B\u81C2\u3001\u817F\u6216\u52A8\u7269\u80A2\u4F53\u52A8\u4F5C`);
  const hasReadableHold = decisiveTracks.some((track) => track.frames.some((frame, index) => index > 0 && frame.transform === track.frames[index - 1].transform && frame.offset - track.frames[index - 1].offset >= 0.07));
  if (decisiveRole && !hasReadableHold) issues.push(`${decisiveRole.name} \u7684\u5173\u952E\u59FF\u52BF\u6CA1\u6709\u505C\u4F4F\uFF0C\u89C2\u4F17\u6765\u4E0D\u53CA\u770B\u6E05`);
  return { passed: issues.length === 0, issues };
}
function inspectDirectorBeatTiming(candidate) {
  const issues = [];
  candidate.scenes.forEach((scene, sceneIndex) => {
    if (!Array.isArray(scene.beats) || scene.beats.length < 5 || scene.beats.length > 8) {
      issues.push(`\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u5FC5\u987B\u6709 5\u20148 \u4E2A\u8282\u62CD`);
      return;
    }
    if (scene.beats.some((beat) => !Number.isFinite(beat.at) || beat.at < 0 || beat.at > 1)) issues.push(`\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u5B58\u5728 0\u20141 \u4E4B\u5916\u7684\u8282\u62CD\u65F6\u95F4`);
    if (scene.beats[0].at > 0.15) issues.push(`\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u8D77\u52BF\u665A\u4E8E 0.15`);
    if (scene.beats.at(-1).at < 0.78) issues.push(`\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u5E55\u5C3E\u6536\u675F\u65E9\u4E8E 0.78`);
    if (scene.beats.some((beat, index) => index > 0 && beat.at <= scene.beats[index - 1].at)) issues.push(`\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u8282\u62CD\u65F6\u95F4\u6CA1\u6709\u4E25\u683C\u9012\u589E`);
  });
  return issues;
}
function normalizeDirectorBeatTiming(candidate) {
  const corrections = [];
  const scenes = candidate.scenes.map((scene, sceneIndex) => {
    if (!Array.isArray(scene.beats) || scene.beats.length === 0) return scene;
    const invalid = scene.beats[0].at > 0.15 || scene.beats.at(-1).at < 0.78 || scene.beats.some((beat, index) => !Number.isFinite(beat.at) || beat.at < 0 || beat.at > 1 || index > 0 && beat.at <= scene.beats[index - 1].at);
    if (!invalid) return scene;
    const denominator = Math.max(1, scene.beats.length - 1);
    const beats = scene.beats.map((beat, index) => ({
      ...beat,
      at: Number((0.08 + 0.82 * index / denominator).toFixed(3))
    }));
    corrections.push(`\u7B2C${sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u5DF2\u5C06\u8282\u62CD\u81EA\u52A8\u6392\u4E3A ${beats.map((beat) => beat.at).join("\u3001")}`);
    return { ...scene, beats };
  });
  return { director: { ...candidate, scenes }, corrections };
}
async function compileShadowBlueprint(story, directorPath) {
  if (!story.canonicalText.trim() || story.canonicalText.trim().length < 4) throw new Error("\u4E09\u5408\u4E00\u6545\u4E8B\u5305\u5FC5\u987B\u5148\u63D0\u4F9B\u53EF\u6838\u5BF9\u7684\u5B8C\u6574\u76F8\u5173\u539F\u6587\uFF0C\u624D\u80FD\u8FDB\u5165\u76AE\u5F71\u5BFC\u6F14\u9636\u6BB5");
  const sourcePacket = {
    work: { query: story.query, title: story.title, era: story.era, source: story.source },
    canonicalText: story.canonicalText,
    selectedFocusExcerpt: story.sourceExcerpt,
    officialEvidence: story.officialEvidence,
    narrativeSpine: {
      prologue: story.prologue,
      mainFocus: { title: story.sceneTitle, moment: story.sceneMoment, rationale: story.sceneRationale },
      epilogue: story.epilogue
    },
    interpretationAid: {
      emotionalCore: story.emotionalCore,
      premise: story.premise,
      roles: story.roles
    }
  };
  if (directorPath) await writeFile2(`${directorPath}.source.json`, JSON.stringify(sourcePacket, null, 2), "utf8");
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = DIANJING_REASONING_MODEL;
  const actionModel = DIANJING_REASONING_MODEL;
  const workflow = `\u534E\u53BF\u76AE\u5F71\u8868\u6F14\u8BED\u6C47\u6267\u884C\u5951\u7EA6\uFF1A\u7528\u6237\u70B9\u51FB\u8FDB\u5165\u76AE\u5F71\u540E\uFF0C\u7B2C\u4E00\u6B65\u5FC5\u987B\u8BFB\u53D6\u65B0\u7684\u539F\u5178\u8BC6\u522B\u7ED3\u679C sourcePacket.canonicalText\uFF1B\u5B83\u662F\u4E0E\u672C\u6545\u4E8B\u76F8\u5173\u3001\u8986\u76D6\u5B8C\u6574\u524D\u56E0\u540E\u679C\u7684\u53EF\u6838\u5BF9\u539F\u6587\uFF0C\u4F18\u5148\u7EA7\u9AD8\u4E8E\u53EA\u805A\u7126\u540D\u573A\u9762\u7684 selectedFocusExcerpt\u3002sourcePacket.narrativeSpine \u4E0D\u662F\u53EF\u4E22\u5F03\u7684\u7406\u89E3\u8F85\u52A9\uFF0C\u800C\u662F\u5168\u5267\u5FC5\u987B\u843D\u5730\u7684\u7ED3\u6784\u6E05\u5355\uFF1Aprologue \u4EA4\u4EE3\u4E8B\u60C5\u4E3A\u4F55\u53D1\u751F\uFF0CmainFocus \u4EA4\u4EE3\u6838\u5FC3\u51B2\u7A81\uFF0Cepilogue \u4EA4\u4EE3\u4EBA\u7269\u5982\u4F55\u79BB\u5F00\u73B0\u573A\u4EE5\u53CA\u4E8B\u4EF6\u9020\u6210\u7684\u7ED3\u679C\u3002\u5BFC\u6F14\u4E0D\u5F97\u53E6\u731C\u7248\u672C\u3001\u4E0D\u5F97\u7528\u6545\u4E8B\u540D\u81EA\u884C\u7EED\u5199\uFF1B\u5178\u7C4D\u539F\u6587\u8D1F\u8D23\u786C\u4E8B\u5B9E\u548C\u5F15\u6587\uFF0CnarrativeSpine \u8D1F\u8D23\u786E\u4FDD\u4E0D\u9057\u5931\u524D\u60C5\u548C\u5C3E\u58F0\u3002\u4E2D\u95F4\u6B21\u8981\u8FC7\u7A0B\u53EF\u4EE5\u5728\u540C\u4E00\u5730\u70B9\u4E0E\u8FDE\u7EED\u65F6\u95F4\u5185\u5408\u5E76\u3001\u538B\u7F29\u6216\u7531\u4E00\u53E5\u65C1\u767D\u5E26\u8FC7\uFF0C\u4F46\u201C\u524D\u60C5\u2014\u6B63\u620F\u2014\u5C3E\u58F0\u201D\u4E09\u6BB5\u4E00\u6BB5\u90FD\u4E0D\u80FD\u4E0D\u505A\uFF0C\u4E0D\u5F97\u53EA\u6F14\u4E00\u4E2A\u9AD8\u6F6E\u7247\u6BB5\u3002\u957F\u7BC7\u5386\u53F2\u4E8B\u4EF6\u901A\u5E38\u7F16\u4E3A 8\u201312 \u5E55\uFF1A\u524D\u60C5 2\u20133 \u5E55\u3001\u6B63\u620F 3\u20136 \u5E55\u3001\u5C3E\u58F0 2\u20133 \u5E55\uFF1B\u77ED\u5BD3\u8A00\u4E5F\u5FC5\u987B\u4E09\u6BB5\u9F50\u5168\uFF0C\u53EF\u538B\u7F29\u4E3A 6\u20138 \u5E55\u3002\u6BCF\u5E55 act \u5FC5\u987B\u6309 prologue\u2192main\u2192epilogue \u987A\u5E8F\u6392\u5217\u3002\u7B2C\u4E00\u5E55\u5FC5\u987B\u5EFA\u7ACB\u8D77\u56E0\u6216\u5371\u673A\uFF0C\u4E0D\u5F97\u76F4\u63A5\u4ECE\u9AD8\u6F6E\u5F00\u573A\uFF1B\u6700\u540E\u4E00\u5E55\u5FC5\u987B\u4EA4\u4EE3\u771F\u6B63\u540E\u679C\uFF0Cending \u4E5F\u5FC5\u987B\u603B\u7ED3\u5168\u6545\u4E8B\u7684\u5F52\u5BBF\uFF0C\u4E0D\u5F97\u628A\u6240\u9009\u7247\u6BB5\u7684\u6700\u540E\u4E00\u53E5\u5F53\u6210\u5168\u7BC7\u7ED3\u5C40\u3002

\u5FC5\u987B\u5148\u9010\u53E5\u8BC6\u522B canonicalText \u4E2D\u7684\u4E8B\u4EF6\u3001\u8BF4\u8BDD\u8005\u3001\u52A8\u4F5C\u65BD\u4E8B\u8005\u3001\u5BF9\u8C61\u3001\u5730\u70B9\u3001\u65F6\u95F4\u548C\u7ED3\u679C\uFF0C\u518D\u505A\u5BFC\u6F14\u8BBE\u8BA1\u3002\u6BCF\u5E55\u7684 plain \u662F 12\u201326 \u5B57\u7684\u81EA\u7136\u767D\u8BDD\u4E3B\u5B57\u5E55\uFF0Csource \u662F\u4E0B\u65B9\u5C0F\u5B57\uFF1A\u80FD\u5728 canonicalText \u4E2D\u9010\u5B57\u5BF9\u5E94\u65F6 citationKind=canonical \u5E76\u6458\u5F55\u771F\u5B9E\u53E4\u6587\uFF1B\u53EA\u80FD\u6839\u636E narrativeSpine \u505A\u5FC5\u8981\u8FC7\u6E21\u65F6 citationKind=narrative-bridge\uFF0Csource \u76F4\u63A5\u5199\u201C\u53D9\u4E8B\u4E32\u8054\uFF1A\u6839\u636E\u524D\u540E\u539F\u6587\u538B\u7F29\u201D\uFF0C\u7EDD\u4E0D\u5F97\u4F2A\u9020\u53E4\u6587\u3002\u4ECE\u9010\u5E55\u65BD\u4E8B\u8005\u53CD\u67E5\u5B8C\u6574\u89D2\u8272\u3001\u573A\u666F\u3001\u9053\u5177\uFF0C\u4EFB\u4F55\u8BF4\u8BDD\u6216\u884C\u52A8\u8005\u4E0D\u5F97\u7F3A\u5E2D\u3002\u4E25\u683C\u6267\u884C\u201C\u5730\u70B9 \xD7 \u65F6\u95F4 \xD7 \u5728\u573A\u4EBA\u7269\u201D\u95E8\u7981\uFF1A\u4E00\u5E55\u53EA\u80FD\u6709\u4E00\u4E2A\u8FDE\u7EED\u5730\u70B9\u548C\u65F6\u95F4\uFF1B\u5730\u70B9\u3001\u65F6\u95F4\u6216\u771F\u5B9E\u5728\u573A\u4EBA\u7269\u96C6\u5408\u53D8\u5316\u5C31\u62C6\u5E55\uFF1B\u5E55\u540E\u4F20\u8BDD\u7528\u58F0\u97F3\u3001\u4FE1\u7269\u6216\u65C1\u767D\u8868\u793A\uFF0C\u7981\u6B62\u628A\u4F20\u8BDD\u53CC\u65B9\u5F3A\u884C\u6446\u5728\u540C\u4E00\u821E\u53F0\uFF1B\u5168\u5267\u89D2\u8272\u9F50\u5168\u4E0D\u7B49\u4E8E\u6BCF\u5E55\u5168\u5458\u96C6\u5408\u3002

\u56FE\u7247\u53EA\u751F\u6210\u4E2D\u7ACB\u76AE\u6599\uFF1B\u5BFC\u6F14\u53EA\u4E3A\u89D2\u8272\u9009\u62E9 human\u3001warrior\u3001elder\u3001woman\u3001child\u3001rabbit\u3001tiger\u3001dragon \u4E4B\u4E00\u7684\u9884\u5236 SVG \u5206\u7C7B\u9AA8\u67B6\uFF0C\u670D\u88C5\u3001\u51A0\u5E3D\u3001\u8896\u578B\u548C\u89D2\u8272\u8FA8\u8BC6\u5EA6\u7531\u76AE\u6599\u63D0\u793A\u8BCD\u5B8C\u6210\u3002\u53EA\u6709\u73B0\u6210\u52A8\u7269\u5206\u7C7B\u90FD\u4E0D\u9002\u7528\u7684\u201C\u5176\u4ED6/\u5947\u7279\u52A8\u7269\uFF08animal\uFF09\u201D\uFF0C\u6216\u539F\u6587\u660E\u8BF4\u72EC\u81C2\u3001\u72EC\u817F\u7B49\u4F1A\u6539\u53D8\u5173\u8282\u62D3\u6251\u7684\u7279\u6B8A\u8EAB\u4F53\u4EBA\u7269\uFF0C\u624D\u8C03\u7528 5.6 Luna \u4E34\u65F6\u751F\u6210 SVG \u9AA8\u67B6\u3002\u80CC\u666F\u53EA\u6839\u636E\u5730\u70B9\u4E0E\u65F6\u4EE3\u751F\u6210\u4ECE\u4E0A\u81F3\u4E0B\u5B8C\u6574\u8FDE\u8D2F\u7684\u6EE1\u5E45\u53D9\u4E8B\u5B9E\u666F\uFF0C\u91C7\u7528\u300A\u5B88\u682A\u5F85\u5154\u300B\u5F0F\u6696\u8D6D\u91D1\u7EB8\u7EB9\u3001\u6E05\u6670\u5730\u9762\u4E0E\u4E30\u5BCC\u4F46\u4E0D\u62A2\u4EBA\u7684\u666F\u7247\u5BC6\u5EA6\uFF0C\u7981\u6B62\u767D\u5E95\u6444\u5F71\u68DA\u3001\u7A7A\u767D\u5F71\u7A97\u548C\u5E95\u90E8\u6A21\u7CCA\u906E\u7F69\uFF1B\u9053\u5177\u72EC\u7ACB\u900F\u660E\u3002${SKELETON_GENERATION_GUIDE}\u6545\u4E8B\u7531\u65C1\u767D\u63A8\u8FDB\uFF1B\u52A8\u4F5C\u6A21\u578B\u5FC5\u987B\u9010\u5E55\u76F4\u63A5\u5199\u6E05 actorRoleId\u3001\u5177\u4F53\u5173\u8282\u3001\u9053\u5177\u7ED1\u5B9A\u4E0E\u5B8C\u6574\u65F6\u95F4\u8F68\u8FF9\uFF0C\u91C7\u7528\u201C\u9884\u5907\u2014\u53D1\u529B\u2014\u505C\u987F\u2014\u6536\u52BF\u201D\u7684\u53EF\u8BFB\u52A8\u4F5C\u53E5\u6CD5\uFF1B\u6BCF\u5E55\u53EA\u7A81\u51FA\u4E00\u4E2A\u4E3B\u52A8\u4F5C\u548C\u81F3\u591A\u4E00\u4E2A\u53CD\u5E94\u52A8\u4F5C\uFF0C\u65E0\u5173\u4EBA\u7269\u4FDD\u6301\u9759\u6B62\u30027 \u79D2\u53EA\u4F5C\u666E\u901A\u5B8C\u6574\u52A8\u4F5C\u53C2\u8003\uFF0C\u5B9E\u9645\u65F6\u957F\u968F\u52A8\u4F5C\u590D\u6742\u5EA6\u51B3\u5B9A\u3002\u591A\u5E55\u52A8\u4F5C\u5E76\u53D1\u751F\u6210\uFF0C\u70B9\u51FB\u4EBA\u7269\u53EF\u6309\u539F\u8F68\u8FF9\u91CD\u64AD\u3002\u8868\u6F14\u4FDD\u7559\u6696\u8D6D\u91D1\u7EB8\u5E55\u3001\u7B7E\u6746\u3001\u591A\u5173\u8282\u5F71\u4EBA\u3001\u5FF5\u767D/\u89D2\u8272\u767D\u3001\u9523\u9F13\u5F00\u5173\u4E0E\u53F0\u53E3\u51FA\u5165\uFF1B\u58F0\u97F3\u7531\u7F51\u9875\u5408\u6210\u8282\u594F\u63D0\u793A\u8D1F\u8D23\uFF0C\u4E0D\u5192\u5145\u771F\u5B9E\u7897\u7897\u8154\u5F55\u97F3\u3002\u821E\u53F0\u4F7F\u7528\u514B\u5236\u620F\u7BB1\u3001\u8D6D\u91D1\u7EB8\u5E55\u3001\u7C97\u9ED1\u96D5\u7EBF\u3001\u9752\u7EFF\u6731\u7EA2\u3001\u5B57\u5E55\u4E0E\u7AE0\u8282\uFF1B\u6BCF\u4E2A\u6545\u4E8B\u91CD\u65B0\u8BBE\u8BA1\u8FDC\u4E2D\u8FD1\u666F\u3001\u706F\u5149\u3001\u70DB\u706B/\u98CE/\u5C18/\u96FE\u548C\u5267\u60C5\u7279\u6548\uFF0C\u8F6C\u573A\u5FC5\u987B\u6709\u53D9\u4E8B\u56E0\u679C\u3002`;
  const directorGateContract = `\u8F93\u51FA\u524D\u5FC5\u987B\u5728\u540C\u4E00\u6B21\u56DE\u7B54\u5185\u90E8\u9010\u9879\u81EA\u68C0\u5E76\u81EA\u884C\u4FEE\u6B63\uFF0C\u4E0D\u80FD\u628A\u95EE\u9898\u7559\u7ED9\u95E8\u7981\uFF1A
1\uFF09scenes \u5FC5\u987B\u6309 prologue\u2192main\u2192epilogue \u6392\u5217\uFF0C\u4E09\u6BB5\u90FD\u81F3\u5C11\u4E00\u5E55\uFF1B\u524D\u60C5\u4E0D\u5F97\u4ECE\u9AD8\u6F6E\u5F00\u573A\uFF0C\u5C3E\u58F0\u5FC5\u987B\u4EA4\u4EE3\u4E8B\u4EF6\u771F\u6B63\u540E\u679C\u3002\u524D\u60C5\u6216\u5C3E\u58F0\u7D20\u6750\u5145\u8DB3\u7684\u957F\u6545\u4E8B\uFF0Cprologue \u548C epilogue \u5747\u4E0D\u5F97\u5C11\u4E8E\u4E24\u5E55\uFF1B\u53EA\u53EF\u538B\u7F29\u6B21\u8981\u8FC7\u7A0B\uFF0C\u4E0D\u5F97\u5220\u6389\u4EFB\u4E00\u6545\u4E8B\u9636\u6BB5\uFF1B
2\uFF09\u9010\u5E55\u6838\u5BF9 citationKind\uFF1Acanonical \u7684 source \u5FC5\u987B\u662F canonicalText \u4E2D\u7684\u771F\u5B9E\u539F\u53E5\uFF1Bnarrative-bridge \u53EA\u80FD\u8868\u793A\u5FC5\u8981\u7684\u65C1\u767D\u538B\u7F29\uFF0Csource \u5FC5\u987B\u660E\u5199\u201C\u53D9\u4E8B\u4E32\u8054\u201D\uFF0C\u4E0D\u5F97\u4F2A\u9020\u5F15\u6587\uFF1B
3\uFF09roles\u3001settings\u3001props \u7684 id \u5404\u81EA\u552F\u4E00\uFF1B\u539F\u6587\u4E2D\u7684\u6BCF\u4E2A\u8BF4\u8BDD\u8005\u3001\u65BD\u4E8B\u8005\u548C\u5173\u952E\u52A8\u7269\u90FD\u5DF2\u5EFA\u6A21\u5E76\u81F3\u5C11\u5728\u4E00\u5E55\u771F\u5B9E\u4E0A\u573A\uFF0C\u89D2\u8272\u9AA8\u67B6\u5206\u7C7B\u7B26\u5408\u8EAB\u4EFD\u4E0E\u7269\u79CD\uFF1B
4\uFF09\u6BCF\u4E2A settingId\u3001cast.roleId\u3001scene.props \u90FD\u5F15\u7528\u771F\u5B9E\u5DF2\u5B9A\u4E49 id\uFF1Bspeaker \u5FC5\u987B\u662F\u65C1\u767D\u6216\u89D2\u8272\u8868\u4E2D\u7684\u771F\u5B9E\u89D2\u8272\uFF1B
5\uFF09\u9053\u5177\u5FC5\u987B\u6709\u771F\u5B9E ownerRoleId \u6216 stage \u5F52\u5C5E\uFF1B\u4EBA\u7269\u9053\u5177\u53EA\u80FD\u6302\u4EBA\u7269\u5173\u8282\uFF0C\u821E\u53F0\u9053\u5177\u53EA\u80FD attachTo=stage\uFF1B\u672C\u5E55\u4F7F\u7528\u4EBA\u7269\u9053\u5177\u65F6\u4E3B\u4EBA\u5FC5\u987B\u5728 cast\uFF1B\u52A8\u4F5C\u3001\u624B\u52BF\u548C\u8EAB\u4F53\u90E8\u4F4D\u4E0D\u5F97\u4F2A\u88C5\u6210\u9053\u5177\uFF1B
6\uFF09\u80CC\u666F\u7684 prompt/background/midground/foreground/lighting/atmosphere \u4E0D\u5F97\u5199\u5165\u4EFB\u4F55\u72EC\u7ACB props\uFF0C\u4E5F\u4E0D\u5F97\u63D0\u524D\u753B\u4EBA\u7269\u3001\u52A8\u7269\u3001\u6B66\u5668\u3001\u676F\u76D8\u7B49\u53EF\u52A8\u7D20\u6750\uFF1B
7\uFF09\u6BCF\u5E55\u53EA\u542B\u4E00\u4E2A\u8FDE\u7EED\u5730\u70B9\u3001\u8FDE\u7EED\u65F6\u95F4\u548C\u4E00\u7EC4\u6709\u539F\u6587\u8BC1\u636E\u7684\u5728\u573A\u4EBA\u7269\uFF1B\u53EA\u662F\u88AB\u8C08\u8BBA\u3001\u88AB\u4F20\u8BDD\u6216\u88AB\u56DE\u5FC6\u7684\u4EBA\u4E0D\u5F97\u8FDB\u5165 cast\uFF1BpresenceAudit \u4E0E scenes \u6570\u91CF\u5B8C\u5168\u76F8\u540C\uFF0CsceneIndex \u4ECE 0 \u8FDE\u7EED\u4E14\u4E0D\u91CD\u590D\uFF1B
8\uFF09\u6BCF\u5E55 beats \u5FC5\u987B\u4E3A 5\u20148 \u9879\uFF0C\u5E76\u6309\u6570\u7EC4\u987A\u5E8F\u5BF9\u5E94\u8D77\u52BF\u3001\u963B\u788D/\u63A8\u8FDB\u3001\u4E3B\u52A8\u4F5C\u3001\u7ED3\u679C\u3001\u9AD8\u6F6E\u540E\u6536\u675F\uFF1Bat \u5FC5\u987B\u5728 0\u20141 \u5185\u4E25\u683C\u9012\u589E\uFF0C\u7B2C\u4E00\u9879\u4E0D\u665A\u4E8E 0.15\uFF0C\u6700\u540E\u4E00\u9879\u4E0D\u65E9\u4E8E 0.78\u3002\u4E94\u8282\u62CD\u63A8\u8350\u76F4\u63A5\u4F7F\u7528 0.08\u30010.28\u30010.50\u30010.72\u30010.90\uFF1B
9\uFF09source\u3001plain\u3001beats \u4E2D\u6BCF\u4E2A\u660E\u786E\u53EF\u89C1\u7684\u52A8\u4F5C\u90FD\u5199\u6E05\u65BD\u4E8B\u8005\u3001\u5BF9\u8C61\u548C\u7ED3\u679C\uFF0C\u4E0D\u80FD\u7528\u7A7A\u6CDB\u201C\u63A8\u8FDB\u5267\u60C5\u201D\u4EE3\u66FF\uFF1B\u4F46\u8FD9\u91CC\u4E0D\u9009\u62E9 actionId\u3001\u4E0D\u5199\u5173\u8282\u66F2\u7EBF\uFF1B
10\uFF09\u8F93\u51FA\u5FC5\u987B\u5B8C\u6574\u7B26\u5408 schema\u3002\u82E5\u4EFB\u4E00\u9879\u4E0D\u6EE1\u8DB3\uFF0C\u5148\u5728\u56DE\u7B54\u5185\u90E8\u6539\u5B8C\u518D\u8F93\u51FA JSON\u3002`;
  const requestJson = async (system, user, schema, name, timeoutMs = 18e4, reasoningEffort = "low", selectedModel = model) => {
    let lastError;
    for (let transportAttempt = 0; transportAttempt < 2; transportAttempt += 1) {
      const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
          body: JSON.stringify({
            model: selectedModel,
            reasoning_effort: reasoningEffort,
            messages: [{ role: "system", content: system }, { role: "user", content: user }],
            response_format: { type: "json_schema", json_schema: { name, strict: true, schema } }
          }),
          signal: controller.signal
        });
        const responseText = await response.text();
        if (!response.ok) {
          const error = new Error(`\u76AE\u5F71\u7F16\u5267\u8FD4\u56DE ${response.status}\uFF1A${responseText.slice(0, 500)}`);
          if (transportAttempt === 0 && response.status >= 500) {
            lastError = error;
            continue;
          }
          throw error;
        }
        const payload = JSON.parse(responseText);
        if (payload.error) throw new Error(payload.error.message || "\u76AE\u5F71\u7F16\u5267\u5931\u8D25");
        const content = payload.choices?.[0]?.message?.content;
        if (!content) throw new Error("\u76AE\u5F71\u7F16\u5267\u6CA1\u6709\u8FD4\u56DE\u7ED3\u6784\u5316\u7ED3\u679C");
        return JSON.parse(content);
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
        const transient = /AbortError|aborted|timeout|fetch failed|ECONNRESET|UND_ERR/i.test(message);
        if (transportAttempt === 0 && transient) continue;
        throw error;
      } finally {
        clearTimeout(timeout);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("\u76AE\u5F71\u7F16\u5267\u8BF7\u6C42\u5931\u8D25");
  };
  let director;
  try {
    if (!directorPath) throw new Error("no cache");
    director = JSON.parse(await readFile2(directorPath, "utf8"));
  } catch {
    director = await requestJson(
      `${workflow}

\u4F60\u662F gpt-5.6-luna \u5168\u5267\u603B\u5BFC\u6F14\u3002\u4F60\u5FC5\u987B\u628A sourcePacket.canonicalText \u4E0E sourcePacket.narrativeSpine \u4E00\u8D77\u8BFB\u5B8C\uFF0C\u518D\u8BBE\u8BA1\u7F16\u5267\u3001\u9020\u578B\u3001\u821E\u53F0\u3001\u9053\u5177\u3001\u5206\u5E55\u548C\u5728\u573A\u4E8B\u5B9E\u5BA1\u8BA1\uFF0C\u4E0D\u5199\u9010\u5E27\u8F68\u8FF9\u3002canonicalText \u662F\u5F15\u6587\u4E0E\u786C\u4E8B\u5B9E\u771F\u503C\uFF0CnarrativeSpine \u662F\u5FC5\u987B\u5B8C\u6574\u5B9E\u73B0\u7684\u6545\u4E8B\u8303\u56F4\uFF1B\u7EDD\u4E0D\u5F97\u53EA\u628A selectedFocusExcerpt \u7F16\u6210\u4E00\u51FA\u9AD8\u6F6E\u7247\u6BB5\u3002\u5148\u5199\u51FA\u53D1\u751F\u9AD8\u6F6E\u524D\u7684\u8D77\u56E0\u548C\u5371\u673A\uFF0C\u518D\u6F14\u6838\u5FC3\u4E8B\u4EF6\uFF0C\u6700\u540E\u6F14\u4EBA\u7269\u8131\u79BB\u73B0\u573A\u4E0E\u771F\u6B63\u540E\u679C\u3002\u957F\u6545\u4E8B\u7684\u524D\u60C5\u4E0E\u5C3E\u58F0\u5404\u81F3\u5C11\u4E24\u5E55\uFF0C\u53EA\u53EF\u538B\u7F29\u4E2D\u95F4\u6B21\u8981\u52A8\u4F5C\uFF0C\u4E0D\u5F97\u6574\u6BB5\u8DF3\u8FC7\u3002\u5148\u6309 canonicalText \u9010\u4E8B\u4EF6\u6807\u51FA\u5730\u70B9\u3001\u65F6\u95F4\u3001\u771F\u5B9E\u5728\u573A\u4EBA\u7269\uFF1B\u5176\u4E2D\u4EFB\u610F\u4E00\u9879\u6539\u53D8\u5C31\u62C6\u4E3A\u4E0B\u4E00\u5E55\uFF0C\u7EDD\u4E0D\u4E3A\u4E86\u5C11\u5E55\u6570\u5408\u5E76\u8DE8\u5730\u70B9\u4E8B\u4EF6\u3002interpretationAid \u53EA\u80FD\u5E2E\u52A9\u7406\u89E3\u4EBA\u7269\uFF0C\u4E0D\u5F97\u8865\u9020\u4E8B\u5B9E\uFF1B\u4F46 narrativeSpine \u4E0D\u5C5E\u4E8E interpretationAid\uFF0C\u5B83\u7684\u524D\u60C5\u548C\u5C3E\u58F0\u5FC5\u987B\u88AB\u7F16\u5165 scenes\u3002

\u540C\u4E00\u6B21\u8F93\u51FA\u4E2D\u7684 presenceAudit \u5FC5\u987B\u9010\u5E55\u4E00\u4E00\u5BF9\u5E94 scenes\uFF1AsceneIndex \u4ECE 0 \u8FDE\u7EED\u7F16\u53F7\uFF1BcontinuousTimeAndPlace \u53EA\u5728\u5730\u70B9\u3001\u8FDE\u7EED\u65F6\u95F4\u548C\u771F\u5B9E\u5728\u573A\u4EBA\u7269\u90FD\u6CA1\u6709\u53D8\u5316\u65F6\u4E3A true\uFF1BmissingRoleIds \u548C extraRoleIds \u5FC5\u987B\u5728\u8F93\u51FA\u524D\u81EA\u884C\u7EA0\u6B63\u5230\u7A7A\u6570\u7EC4\uFF0Cevidence \u5199\u51FA canonicalText \u7684\u4F9D\u636E\u3002\u4E0D\u5F97\u628A\u5BA1\u8BA1\u7559\u7ED9\u4E0B\u4E00\u6B21\u6A21\u578B\u8C03\u7528\u3002

\u5148\u5B9A artDirection\uFF0C\u518D\u4E3A\u6BCF\u4E2A\u89D2\u8272\u5199\u4E00\u773C\u53EF\u8FA8\u7684\u8EAB\u6BB5\u8F6E\u5ED3\u3001\u8138\u8C31\u3001\u670D\u88C5\u3001\u914D\u8272\u548C\u62DB\u724C\u59FF\u52BF\uFF1B\u540C\u5267\u4EBA\u7269\u7981\u6B62\u540C\u4F53\u578B\u6362\u76AE\u3002silhouette \u7528\u4E8E\u76AE\u6599\u9020\u578B\u548C\u5206\u7C7B\u5224\u65AD\uFF0C\u5177\u4F53\u5199\u5934\u8EAB\u6BD4\u3001\u80A9\u80EF\u5BBD\u7A84\u3001\u8EAF\u5E72\u957F\u77ED\u3001\u56DB\u80A2\u6BD4\u4F8B\u3001\u51A0\u5E3D\u5916\u8F6E\u5ED3\u3001\u8896\u578B\u548C\u8863\u6446\u5F62\u6001\uFF1B\u4E0D\u5F97\u8981\u6C42\u91CD\u753B\u6807\u51C6\u9AA8\u67B6\u3002rig \u662F\u9884\u5236\u9AA8\u67B6\u5206\u7C7B\u9009\u62E9\u5668\uFF1A\u666E\u901A\u6587\u751F human\u3001\u9AD8\u5927\u6B66\u5C06 warrior\u3001\u8001\u4EBA\u8C0B\u58EB elder\u3001\u5973\u6027 woman\u3001\u513F\u7AE5 child\u3001\u5154 rabbit\u3001\u864E tiger\u3001\u4E2D\u56FD\u82CD\u9F99 dragon\u3002\u53EA\u6709\u786E\u5B9E\u4E0D\u5C5E\u4E8E\u5154\u3001\u864E\u3001\u9F99\u7684\u5176\u4ED6/\u5947\u7279\u52A8\u7269\u624D\u7528 animal\uFF1B\u4EBA\u7269\u53EA\u6709\u539F\u6587\u660E\u8BF4\u72EC\u81C2\u3001\u72EC\u817F\u7B49\u4F1A\u6539\u53D8\u5173\u8282\u62D3\u6251\u65F6\u624D\u89E6\u53D1\u7279\u6B8A\u9AA8\u67B6\u3002settings \u5206\u522B\u5199\u8FDC\u666F\u3001\u4E2D\u666F\u3001\u53EF\u906E\u6321\u6F14\u5458\u7684\u524D\u666F\u3001\u4E3B\u5149\u548C\u6301\u7EED\u73AF\u5883\uFF0C\u4E0D\u5F97\u628A props \u4E2D\u7684\u7269\u4EF6\u91CD\u590D\u5199\u5165\u80CC\u666F\u3002\u6BCF\u5E55\u53EA\u5199\u4E00\u4E2A\u6539\u53D8\u5C40\u52BF\u7684\u4E8B\u4EF6\uFF1Bduration \u6309\u771F\u5B9E\u8282\u594F\u586B\u5199 3600\u201316000ms\u3002beats \u5FC5\u987B\u9010\u4E00\u5199\u6E05\u53EF\u8868\u6F14\u52A8\u4F5C\uFF0C\u8986\u76D6\u76EE\u6807\u3001\u963B\u788D\u3001\u884C\u52A8\u3001\u7ED3\u679C\u3001\u4EAE\u76F8\uFF0C\u4F9B\u540E\u7EED\u52A8\u4F5C\u7F16\u8F91\u9010\u9879\u843D\u5B9E\u3002

${directorGateContract}

\u53EA\u8F93\u51FA\u5B8C\u6574 schema JSON\u3002`,
      `\u4EE5\u4E0B\u662F\u5148\u4E8E\u5BFC\u6F14\u9636\u6BB5\u56FA\u5316\u7684\u5B8C\u6574\u539F\u5178\u5305\u3002\u6309 canonicalText \u6838\u5BF9\u539F\u6587\uFF0C\u6309 narrativeSpine \u4FDD\u4F4F\u5B8C\u6574\u524D\u56E0\u540E\u679C\uFF0CselectedFocusExcerpt \u53EA\u662F\u6838\u5FC3\u573A\u9762\u800C\u4E0D\u662F\u5168\u5267\u8FB9\u754C\uFF1A
${JSON.stringify(sourcePacket)}`,
      shadowDirectorSchema,
      "shadowplay_director",
      6e5,
      "medium",
      model
    );
    if (directorPath) await writeFile2(directorPath, JSON.stringify(director), "utf8");
  }
  const timingCorrections = [];
  const stabilizeDirectorTiming = (candidate) => {
    const normalized = normalizeDirectorBeatTiming(candidate);
    timingCorrections.push(...normalized.corrections);
    return normalized.director;
  };
  director = stabilizeDirectorTiming(director);
  if (directorPath && timingCorrections.length) await writeFile2(directorPath, JSON.stringify(director), "utf8");
  const auditDirector = async (candidate) => {
    const structural = inspectDirectorIntegrity(story, candidate);
    const beatTimingIssues = inspectDirectorBeatTiming(candidate);
    const storyArcIssues = [];
    const actOrder = { prologue: 0, main: 1, epilogue: 2 };
    const actCounts = { prologue: 0, main: 0, epilogue: 0 };
    let previousAct = -1;
    const normalizeCitation = (value) => value.replace(/[\s　，。；：、！？“”‘’《》〈〉,.!?;:'"()（）]/g, "");
    const normalizedCanonical = normalizeCitation(sourcePacket.canonicalText);
    candidate.scenes.forEach((scene, index) => {
      actCounts[scene.act] += 1;
      const currentAct = actOrder[scene.act];
      if (currentAct < previousAct) storyArcIssues.push(`\u7B2C${index + 1}\u5E55\u7684 ${scene.act} \u6253\u4E71\u4E86 prologue\u2192main\u2192epilogue \u987A\u5E8F`);
      previousAct = Math.max(previousAct, currentAct);
      if (scene.citationKind === "canonical") {
        const citation = normalizeCitation(scene.source);
        if (citation.length < 2 || !normalizedCanonical.includes(citation)) storyArcIssues.push(`\u7B2C${index + 1}\u5E55\u6807\u4E3A\u539F\u6587\u5F15\u7528\uFF0C\u4F46 source \u65E0\u6CD5\u5728 canonicalText \u4E2D\u9010\u5B57\u6838\u5BF9`);
      } else if (!/叙事串联/.test(scene.source)) {
        storyArcIssues.push(`\u7B2C${index + 1}\u5E55\u662F\u767D\u8BDD\u8FC7\u6E21\uFF0Csource \u5374\u6CA1\u6709\u660E\u6807\u201C\u53D9\u4E8B\u4E32\u8054\u201D`);
      }
    });
    if (candidate.scenes[0]?.act !== "prologue") storyArcIssues.push("\u7B2C\u4E00\u5E55\u4E0D\u662F\u524D\u60C5\uFF0C\u5168\u5267\u4ECD\u5728\u4ECE\u4E2D\u6BB5\u6216\u9AD8\u6F6E\u5F00\u573A");
    if (candidate.scenes.at(-1)?.act !== "epilogue") storyArcIssues.push("\u6700\u540E\u4E00\u5E55\u4E0D\u662F\u5C3E\u58F0\uFF0C\u5168\u5267\u6CA1\u6709\u4EA4\u4EE3\u771F\u6B63\u540E\u679C");
    if (!actCounts.prologue || !actCounts.main || !actCounts.epilogue) storyArcIssues.push(`\u6545\u4E8B\u4E09\u6BB5\u4E0D\u5168\uFF1A\u524D\u60C5 ${actCounts.prologue} \u5E55\u3001\u6B63\u620F ${actCounts.main} \u5E55\u3001\u5C3E\u58F0 ${actCounts.epilogue} \u5E55`);
    const longStory = story.prologue.length >= 6 && story.epilogue.length >= 4;
    if (longStory && (actCounts.prologue < 2 || actCounts.main < 3 || actCounts.epilogue < 2)) storyArcIssues.push(`\u957F\u6545\u4E8B\u8303\u56F4\u8FC7\u7A84\uFF1A\u524D\u60C5 ${actCounts.prologue}/2+\uFF0C\u6B63\u620F ${actCounts.main}/3+\uFF0C\u5C3E\u58F0 ${actCounts.epilogue}/2+`);
    const presence = candidate.presenceAudit;
    const presenceIssues = [];
    const knownRoleIds = new Set(candidate.roles.map((role) => role.id));
    const seenSceneIndexes = /* @__PURE__ */ new Set();
    presence.scenes.forEach((sceneAudit) => {
      seenSceneIndexes.add(sceneAudit.sceneIndex);
      const scene = candidate.scenes[sceneAudit.sceneIndex];
      if (!scene) {
        presenceIssues.push(`\u5728\u573A\u5BA1\u8BA1\u5F15\u7528\u4E86\u4E0D\u5B58\u5728\u7684\u7B2C ${sceneAudit.sceneIndex + 1} \u5E55`);
        return;
      }
      const invalidIds = [...sceneAudit.missingRoleIds, ...sceneAudit.extraRoleIds].filter((id) => !knownRoleIds.has(id));
      if (invalidIds.length) presenceIssues.push(`\u7B2C${sceneAudit.sceneIndex + 1}\u5E55\u5728\u573A\u5BA1\u8BA1\u4F7F\u7528\u4E0D\u5B58\u5728\u7684\u89D2\u8272\uFF1A${invalidIds.join("\u3001")}`);
      if (!sceneAudit.continuousTimeAndPlace) presenceIssues.push(`\u7B2C${sceneAudit.sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u6DF7\u5408\u4E86\u4E0D\u540C\u5730\u70B9\u3001\u65F6\u95F4\u6216\u5728\u573A\u4EBA\u7269\uFF1A${sceneAudit.evidence}`);
      if (sceneAudit.missingRoleIds.length) presenceIssues.push(`\u7B2C${sceneAudit.sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u6F0F\u6389\u73B0\u573A\u4EBA\u7269 ${sceneAudit.missingRoleIds.join("\u3001")}\uFF1A${sceneAudit.evidence}`);
      if (sceneAudit.extraRoleIds.length) presenceIssues.push(`\u7B2C${sceneAudit.sceneIndex + 1}\u5E55\u201C${scene.title}\u201D\u52A0\u5165\u4E86\u4E0D\u5728\u573A\u4EBA\u7269 ${sceneAudit.extraRoleIds.join("\u3001")}\uFF1A${sceneAudit.evidence}`);
    });
    if (presence.scenes.length !== candidate.scenes.length || seenSceneIndexes.size !== candidate.scenes.length) presenceIssues.push(`\u5728\u573A\u5BA1\u8BA1\u6CA1\u6709\u9010\u5E55\u4E00\u4E00\u8986\u76D6\uFF1A\u5BFC\u6F14 ${candidate.scenes.length} \u5E55\uFF0C\u5BA1\u8BA1 ${presence.scenes.length} \u6761`);
    return {
      // 模型审计用于指出疑点，但不能因“提到某人”和“真实上场”的语义分歧
      // 把一条已经可执行的完整生成链路直接判死；确定性结构错误仍然硬拦截。
      integrityAudit: {
        ...structural,
        passed: structural.passed && beatTimingIssues.length === 0 && storyArcIssues.length === 0,
        issues: Array.from(/* @__PURE__ */ new Set([...structural.issues, ...beatTimingIssues, ...storyArcIssues])),
        warnings: Array.from(/* @__PURE__ */ new Set([...structural.warnings, ...timingCorrections.map((issue) => `\u8282\u62CD\u81EA\u52A8\u4FEE\u6B63\uFF1A${issue}`), ...presenceIssues.map((issue) => `\u5728\u573A\u5BA1\u8BA1\uFF1A${issue}`)]))
      },
      presenceAudit: presence
    };
  };
  console.error("[shadow-director-loaded]", directorPath, Boolean(director), director?.scenes?.length);
  let auditedDirector = await auditDirector(director);
  for (let repairAttempt = 0; !auditedDirector.integrityAudit.passed && repairAttempt < 3; repairAttempt += 1) {
    director = await requestJson(
      `${workflow}

\u4F60\u662F gpt-5.6-luna \u5168\u5267\u603B\u5BFC\u6F14\u7684\u8FD4\u4FEE\u9636\u6BB5\uFF0C\u4ECD\u7136\u5FC5\u987B\u4E00\u6B21\u8F93\u51FA\u5B8C\u6574\u5BFC\u6F14\u65B9\u6848\u4E0E presenceAudit\uFF0C\u4E0D\u5199\u52A8\u4F5C\u8F68\u8FF9\u3002\u4E0B\u9762\u65B9\u6848\u6CA1\u6709\u901A\u8FC7\u5B8C\u6574\u6545\u4E8B\u8F74\u4E0E\u89D2\u8272\u2014\u573A\u666F\u2014\u9053\u5177\u2014\u8282\u62CD\u95ED\u5305\u95E8\u7981\uFF0C\u5FC5\u987B\u9010\u6761\u4FEE\u590D\u3002\u786C\u6027\u6267\u884C\u987A\u5E8F\uFF1A1\uFF09\u5148\u8865\u9F50\u5E76\u6392\u597D prologue\u2192main\u2192epilogue\uFF0C\u524D\u60C5\u4EA4\u4EE3\u8D77\u56E0\uFF0C\u5C3E\u58F0\u4EA4\u4EE3\u771F\u6B63\u540E\u679C\uFF1B2\uFF09\u9010\u5E55\u6838\u5BF9 citationKind \u4E0E source\uFF0C\u539F\u6587\u5FC5\u987B\u53EF\u5728 canonicalText \u9010\u5B57\u627E\u5230\uFF0C\u767D\u8BDD\u8FC7\u6E21\u5FC5\u987B\u660E\u6807\u53D9\u4E8B\u4E32\u8054\uFF1B3\uFF09\u68C0\u67E5 props \u4E0E\u6240\u6709 setting \u5B57\u6BB5\uFF0C\u72EC\u7ACB\u9053\u5177\u53EA\u5141\u8BB8\u5728 props\uFF1B4\uFF09\u9010\u5E55\u91CD\u65B0\u6838\u5BF9\u5730\u70B9\u3001\u65F6\u95F4\u548C\u771F\u5B9E\u5728\u573A\u4EBA\u7269\uFF0C\u53D8\u5316\u5373\u62C6\u5E55\uFF1B5\uFF09\u53EA\u88AB\u63D0\u5230\u3001\u88AB\u4F20\u8BDD\u6216\u88AB\u8BAE\u8BBA\u7684\u4EBA\u4E0D\u5F97\u8FDB\u5165 cast\uFF1B6\uFF09\u4EBA\u7269\u624B\u6301\u9053\u5177\u7684\u4E3B\u4EBA\u5FC5\u987B\u5728\u573A\uFF1B7\uFF09\u8EAB\u4F53\u624B\u52BF\u4E0D\u662F\u9053\u5177\uFF1B8\uFF09\u91CD\u65B0\u8F93\u51FA\u4E0E scenes \u4E00\u4E00\u5BF9\u5E94\u7684 presenceAudit\uFF0C\u6240\u6709 missingRoleIds/extraRoleIds \u5FC5\u987B\u4FEE\u5230\u7A7A\uFF0CcontinuousTimeAndPlace \u5FC5\u987B\u4E3A true\uFF1B9\uFF09\u89D2\u8272\u9020\u578B\u548C\u7269\u79CD\u4ECD\u987B\u51C6\u786E\uFF1B10\uFF09\u9010\u5E55\u68C0\u67E5 beats \u6570\u91CF\u3001\u987A\u5E8F\u3001\u8D77\u6B62\u65F6\u95F4\u548C\u6BCF\u4E2A\u52A8\u4F5C\u7684\u65BD\u4E8B\u8005\u3002

${directorGateContract}

\u53EA\u8F93\u51FA\u5B8C\u6574 schema JSON\u3002`,
      `\u5F85\u4FEE\u590D\u65B9\u6848\uFF1A
${JSON.stringify(director)}

\u95E8\u7981\u95EE\u9898\uFF1A
${auditedDirector.integrityAudit.issues.map((issue, index) => `${index + 1}. ${issue}`).join("\n")}

\u5B8C\u6574\u539F\u5178\u5305\uFF08canonicalText \u8D1F\u8D23\u539F\u6587\u4E0E\u786C\u4E8B\u5B9E\uFF0CnarrativeSpine \u8D1F\u8D23\u4E09\u6BB5\u5267\u60C5\u8303\u56F4\uFF09\uFF1A
${JSON.stringify(sourcePacket)}`,
      shadowDirectorSchema,
      `shadowplay_director_repair_${repairAttempt + 1}`,
      6e5,
      "medium",
      model
    );
    director = stabilizeDirectorTiming(director);
    auditedDirector = await auditDirector(director);
    if (directorPath) await writeFile2(directorPath, JSON.stringify(director), "utf8");
  }
  if (directorPath) await Promise.all([
    writeFile2(`${directorPath}.integrity.json`, JSON.stringify(auditedDirector.integrityAudit, null, 2), "utf8"),
    writeFile2(`${directorPath}.presence.json`, JSON.stringify(auditedDirector.presenceAudit, null, 2), "utf8")
  ]);
  if (!auditedDirector.integrityAudit.passed) throw new Error(`\u76AE\u5F71\u5BFC\u6F14\u65B9\u6848\u6CA1\u6709\u901A\u8FC7\u89D2\u8272\u3001\u573A\u666F\u3001\u9053\u5177\u4E0E\u5728\u573A\u4E8B\u5B9E\u95E8\u7981\uFF1A${auditedDirector.integrityAudit.issues.join("\uFF1B")}`);
  const directMotionSystem = `\u4F60\u662F\u76AE\u5F71\u620F\u52A8\u4F5C\u8BBE\u8BA1\u5E08\u3002\u4F60\u4E0D\u4ECE\u52A8\u4F5C\u5E93\u9009\u540D\u5B57\uFF0C\u4E5F\u4E0D\u628A\u51B3\u5B9A\u7559\u7ED9\u64AD\u653E\u5668\uFF1B\u4F60\u8981\u50CF\u300A\u5B88\u682A\u5F85\u5154\u300B\u4E2D\u201C\u519C\u592B\u524D\u81C2\u3001\u540E\u81C2\u3001\u9504\u5934\u4E00\u8D77\u8FD0\u52A8\u201D\u90A3\u6837\uFF0C\u76F4\u63A5\u4E3A\u5F53\u524D\u4E00\u5E55\u5199\u51FA\u53EF\u6267\u884C\u7684\u9010\u5173\u8282\u8F68\u8FF9\u3002

\u5148\u7406\u89E3\u8FD9\u4E00\u5E55\u771F\u6B63\u53D1\u751F\u4E86\u4EC0\u4E48\uFF0C\u53EA\u9009\u62E9\u4E00\u4E2A\u6700\u91CD\u8981\u3001\u89C2\u4F17\u5FC5\u987B\u770B\u61C2\u7684\u4E3B\u52A8\u4F5C\uFF1B\u5FC5\u8981\u65F6\u518D\u7ED9\u4E00\u4E2A\u660E\u786E\u53D7\u5F71\u54CD\u8005\u5199\u53CD\u5E94\u3002\u4E0D\u8981\u4E3A\u4E86\u201C\u4E30\u5BCC\u201D\u8BA9\u6240\u6709\u4EBA\u540C\u65F6\u52A8\uFF0C\u6CA1\u53C2\u4E0E\u4E8B\u4EF6\u7684\u4EBA\u4FDD\u6301\u9759\u6B62\u3002\u4E3B\u52A8\u4F5C\u5FC5\u987B\u5177\u4F53\u5230 actorRoleId\u3001joint \u548C\u6BCF\u4E2A\u65F6\u95F4\u70B9\u7684 transform\uFF1B\u64AD\u653E\u5668\u53EA\u7167\u8868\u6267\u884C\uFF0C\u7EDD\u4E0D\u518D\u731C\u8C01\u52A8\u3001\u54EA\u53EA\u624B\u52A8\u3001\u600E\u6837\u8865\u8098\u819D\u3002

\u52A8\u4F5C\u91C7\u7528\u201C\u9884\u5907\u2014\u53D1\u529B/\u79FB\u52A8\u2014\u505C\u4F4F\u7ED9\u89C2\u4F17\u770B\u2014\u6536\u52BF\u6216\u5B9A\u683C\u201D\u7684\u5B8C\u6574\u53E5\u6CD5\u3002\u6BCF\u6761\u5173\u8282\u8F68\u8FF9\u81F3\u5C11\u56DB\u5E27\uFF0Coffset \u4ECE 0 \u4E25\u683C\u9012\u589E\u5230 1\uFF1B\u5173\u952E\u59FF\u52BF\u8981\u7528\u76F8\u90BB\u4E24\u5E27\u4FDD\u6301\u540C\u4E00 transform \u5F62\u6210\u505C\u987F\u30027 \u79D2\u53EA\u662F\u300A\u5B88\u682A\u5F85\u5154\u300B\u9504\u5730\u52A8\u4F5C\u7684\u53C2\u8003\uFF0C\u4E0D\u662F\u9650\u5236\uFF1A\u7B80\u5355\u8F6C\u5934\u6216\u9012\u7269\u53EF\u7EA6 4\u20147 \u79D2\uFF0C\u91CD\u590D\u4E3E\u793A\u3001\u821E\u5251\u3001\u8FFD\u9010\u7B49\u53EF\u7EA6 7\u201412 \u79D2\uFF0C\u590D\u6742\u573A\u9762\u53EF\u66F4\u957F\uFF0C\u4F46\u4E0D\u5F97\u5207\u6210 450\u20142000ms \u7684\u9B3C\u755C\u77ED\u52A8\u4F5C\u3002

\u4EBA\u5F62\u5173\u8282\uFF1Aroot \u6574\u4F53\u4F4D\u79FB\uFF0Chead \u5934\uFF0Clu/lf \u5DE6\u4E0A\u81C2/\u5DE6\u524D\u81C2\uFF0Cru/rf \u53F3\u4E0A\u81C2/\u53F3\u524D\u81C2\uFF0Cll/rl \u5DE6\u53F3\u817F\u3002\u517D\u5F62\u5173\u8282\uFF1Aroot\u3001head\u3001front\u3001rear\u3001tail\u3002\u53EA\u52A8\u52A8\u4F5C\u771F\u6B63\u9700\u8981\u7684\u5173\u8282\uFF1B\u5355\u624B\u52A8\u4F5C\u4E25\u7981\u65E0\u7406\u7531\u540C\u65F6\u5F20\u5F00\u53CC\u81C2\uFF0C\u53CC\u81C2\u52A8\u4F5C\u624D\u540C\u65F6\u4F7F\u7528\u5DE6\u53F3\u81C2\u3002\u80A2\u4F53\u5173\u8282\u4E3B\u8981\u7528 rotate(...)\uFF1Broot \u624D\u4F7F\u7528 translateX/translateY/rotate/scale\u3002\u6240\u6709\u89D2\u5EA6\u4FDD\u6301\u76AE\u5F71\u6746\u53EF\u64CD\u7EB5\u7684\u514B\u5236\u5E45\u5EA6\uFF0C\u907F\u514D\u6EE1\u5929\u98DE\u624B\u811A\u3002

\u624B\u6301\u9053\u5177\u5DF2\u7ECF\u6309 attachTo \u5D4C\u5957\u5728\u6307\u5B9A\u524D\u81C2\u4E0B\uFF0C\u4F1A\u81EA\u52A8\u7EE7\u627F\u8BE5\u524D\u81C2\u4E0E\u4E0A\u81C2\u8FD0\u52A8\uFF1B\u4F7F\u7528\u9053\u5177\u65F6 performance.phrases[0].propId \u5FC5\u987B\u586B\u771F\u5B9E\u9053\u5177 id\uFF0C\u5E76\u5FC5\u987B\u4E3A attachTo \u5173\u8282\u5199\u8F68\u8FF9\u3002stage \u9053\u5177\u624D\u4F7F\u7528 propTracks\u3002camera \u53EA\u505A\u6781\u8F7B\u5FAE\u63A8\u8FDB\u6216\u6A2A\u79FB\uFF1BstageEffects \u6700\u591A\u4E09\u4E2A\u3001\u4E0D\u5F97\u4F7F\u7528 impact \u6216\u9523\u9F13\u6CE2\u7EB9\u3002performance.phrases \u53EA\u5199 1\u20142 \u6761\uFF0CactionId \u56FA\u5B9A\u5199 direct-joint-track\uFF0CreactionActionId \u56FA\u5B9A\u7559\u7A7A\uFF0Crepeat \u56FA\u5B9A\u4E3A 1\u3002\u53EA\u8F93\u51FA schema JSON\u3002`;
  const motions = await mapWithConcurrency(director.scenes, 8, async (scene, index) => {
    const motionPath = directorPath ? `${directorPath}.${index}.direct-joint-v27.json` : void 0;
    const roleIds2 = new Set(scene.cast.map((entry) => entry.roleId));
    const sceneRoles = director.roles.filter((role) => roleIds2.has(role.id));
    const sceneProps = director.props.filter((prop) => scene.props.includes(prop.id));
    const motionInput = `\u5168\u5267\u539F\u6587\u5E95\u672C\uFF1A${sourcePacket.canonicalText}

\u5F53\u524D\u662F\u7B2C ${index + 1}/${director.scenes.length} \u5E55\u3002\u53EA\u8BBE\u8BA1\u8FD9\u4E00\u5E55\uFF1A
${JSON.stringify({ title: scene.title, durationHint: scene.duration, plain: scene.plain, source: scene.source, beats: scene.beats, effect: scene.effect, cast: scene.cast, roles: sceneRoles, props: sceneProps })}`;
    let motion;
    try {
      if (!motionPath) throw new Error("no cache");
      motion = normalizeDirectSceneMotion(scene, JSON.parse(await readFile2(motionPath, "utf8")));
      if (!inspectDirectSceneMotion(scene, director.roles, director.props, motion).passed) throw new Error("invalid direct motion cache");
    } catch {
      motion = normalizeDirectSceneMotion(scene, await requestJson(directMotionSystem, motionInput, shadowSceneMotionSchema, `shadow_direct_joint_motion_${index + 1}`, 3e5, "medium", actionModel));
      let audit = inspectDirectSceneMotion(scene, director.roles, director.props, motion);
      if (!audit.passed) {
        motion = normalizeDirectSceneMotion(scene, await requestJson(
          `${directMotionSystem}

\u8FD4\u4FEE\u65F6\u4ECD\u7136\u76F4\u63A5\u5199\u5173\u8282\u8F68\u8FF9\uFF0C\u4E0D\u5F97\u9000\u56DE\u52A8\u4F5C\u5E93\u3002\u9010\u6761\u4FEE\u590D\u95E8\u7981\u95EE\u9898\u3002`,
          `${motionInput}

\u5F85\u4FEE\u52A8\u4F5C\uFF1A${JSON.stringify(motion)}

\u95E8\u7981\u95EE\u9898\uFF1A${audit.issues.join("\uFF1B")}`,
          shadowSceneMotionSchema,
          `shadow_direct_joint_motion_repair_${index + 1}`,
          3e5,
          "medium",
          actionModel
        ));
        audit = inspectDirectSceneMotion(scene, director.roles, director.props, motion);
      }
      if (!audit.passed) throw new Error(`\u7B2C ${index + 1} \u5E55\u76F4\u63A5\u5173\u8282\u52A8\u4F5C\u672A\u901A\u8FC7\u95E8\u7981\uFF1A${audit.issues.join("\uFF1B")}`);
      if (motionPath) await Promise.all([
        writeFile2(motionPath, JSON.stringify(motion), "utf8"),
        writeFile2(`${motionPath}.audit.json`, JSON.stringify(audit, null, 2), "utf8")
      ]);
    }
    if (!motion) throw new Error(`\u7B2C ${index + 1} \u5E55\u6CA1\u6709\u751F\u6210\u76F4\u63A5\u5173\u8282\u52A8\u4F5C`);
    return motion;
  });
  const roleCandidates = director.roles.map((role) => role.id);
  const settingCandidates = director.settings.map((setting) => setting.id);
  const propCandidates = director.props.map((prop) => prop.id);
  const blueprint = upgradeShadowPerformance({
    ...director,
    props: director.props.map((prop) => ({ ...prop, ownerRoleId: prop.ownerRoleId === "stage" ? "stage" : canonicalShadowId(prop.ownerRoleId, roleCandidates) })),
    scenes: director.scenes.map((scene, index) => ({
      ...scene,
      ...motions[index],
      duration: motions[index].duration,
      stageEffects: motions[index].stageEffects.filter((effect) => effect.kind !== "impact").map((effect) => {
        const start = Math.max(0, Math.min(0.9, Number.isFinite(effect.start) ? effect.start : 0));
        const end = Math.max(start + 0.08, Math.min(1, Number.isFinite(effect.end) ? effect.end : start + 0.18));
        return { ...effect, start, end };
      }),
      settingId: canonicalShadowId(scene.settingId, settingCandidates),
      speaker: canonicalShadowSpeaker(scene.speaker, director.roles),
      cast: scene.cast.map((entry) => ({ ...entry, roleId: canonicalShadowId(entry.roleId, roleCandidates) })),
      props: scene.props.map((id) => canonicalShadowId(id, propCandidates)),
      tracks: motions[index].tracks.map((track) => ({ ...track, roleId: canonicalShadowId(track.roleId, roleCandidates) })),
      propTracks: motions[index].propTracks.map((track) => ({ ...track, propId: canonicalShadowId(track.propId, propCandidates) }))
    }))
  });
  const roleIds = new Set(blueprint.roles.map((role) => role.id));
  const settingIds = new Set(blueprint.settings.map((setting) => setting.id));
  const propIds = new Set(blueprint.props.map((prop) => prop.id));
  if (roleIds.size !== blueprint.roles.length || settingIds.size !== blueprint.settings.length || propIds.size !== blueprint.props.length) throw new Error("\u76AE\u5F71\u84DD\u56FE\u5B58\u5728\u91CD\u590D\u4EBA\u7269\u3001\u573A\u666F\u6216\u9053\u5177");
  if (blueprint.props.some((prop) => prop.ownerRoleId !== "stage" && !roleIds.has(prop.ownerRoleId))) throw new Error("\u76AE\u5F71\u9053\u5177\u6CA1\u6709\u7ED1\u5B9A\u771F\u5B9E\u4EBA\u7269\u6216\u821E\u53F0");
  if (blueprint.scenes.some((scene) => !settingIds.has(scene.settingId) || scene.cast.some((entry) => !roleIds.has(entry.roleId)) || scene.tracks.some((track) => !roleIds.has(track.roleId)) || scene.props.some((id) => !propIds.has(id)) || scene.propTracks.some((track) => !propIds.has(track.propId)))) throw new Error("\u76AE\u5F71\u84DD\u56FE\u4EBA\u7269\u3001\u573A\u666F\u6216\u9053\u5177\u5F15\u7528\u4E0D\u5B8C\u6574");
  if (blueprint.scenes.some((scene) => scene.tracks.length > 0 && scene.tracks.every((track) => track.joint === "root"))) throw new Error("\u76AE\u5F71\u84DD\u56FE\u4ECD\u53EA\u6709\u6574\u56FE\u4F4D\u79FB");
  const invalidBeatScenes = blueprint.scenes.filter((scene) => scene.beats[0]?.at > 0.15 || scene.beats.at(-1)?.at < 0.78 || scene.beats.some((beat, index) => index > 0 && beat.at <= scene.beats[index - 1].at));
  if (invalidBeatScenes.length) throw new Error(`\u76AE\u5F71\u5206\u955C\u8282\u62CD\u65F6\u95F4\u975E\u6CD5\uFF08\u672C\u5E94\u5DF2\u81EA\u52A8\u4FEE\u6B63\uFF09\uFF1A${invalidBeatScenes.map((scene) => `${scene.title}[${scene.beats.map((beat) => beat.at).join(",")}]`).join("\uFF1B")}`);
  if (blueprint.scenes.some((scene) => scene.stageEffects.length > 0 && scene.stageEffects.every((effect) => effect.end <= effect.start))) throw new Error("\u76AE\u5F71\u821E\u53F0\u7279\u6548\u6CA1\u6709\u6709\u6548\u65F6\u95F4\u6BB5");
  if (blueprint.scenes.some((scene) => scene.performance.phrases.length < 1 || scene.performance.phrases.some((phrase) => phrase.actionId !== "direct-joint-track") || scene.tracks.length < 1)) throw new Error("\u76AE\u5F71\u8868\u6F14\u8C31\u6CA1\u6709\u6EE1\u8DB3\u9010\u5E55\u76F4\u63A5\u5173\u8282\u8F68\u8FF9\u95E8\u7981");
  return blueprint;
}
function imageExtension(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
  if (bytes[0] === 255 && bytes[1] === 216) return "jpg";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF") return "webp";
  return "png";
}
async function shadowStageLayers(key, settingId, compositeUrl) {
  const auditPath = join2(shadowCacheDirectory, `${key}.stage-audit.json`);
  const layerPaths = {
    far: join2(shadowAssetDirectory, `${key}.stage-far.png`),
    mid: join2(shadowAssetDirectory, `${key}.stage-mid.png`),
    foreground: join2(shadowAssetDirectory, `${key}.stage-foreground.png`)
  };
  const layerUrls = {
    far: publicPath(`/generated/shadow/${key}.stage-far.png`),
    mid: publicPath(`/generated/shadow/${key}.stage-mid.png`),
    foreground: publicPath(`/generated/shadow/${key}.stage-foreground.png`)
  };
  try {
    const [audit] = await Promise.all([
      readFile2(auditPath, "utf8").then((value) => JSON.parse(value)),
      ...Object.values(layerPaths).map((path) => access2(path))
    ]);
    if (audit.passed) return { compositeUrl, layers: layerUrls, audit };
  } catch {
  }
  let source;
  for (const extension of ["png", "jpg", "webp"]) {
    try {
      source = await readFile2(join2(shadowAssetDirectory, `${key}.${extension}`));
      break;
    } catch {
    }
  }
  if (!source) throw new Error(`\u821E\u53F0 ${settingId} \u7F3A\u5C11\u53EF\u5206\u5C42\u7684\u5408\u6210\u80CC\u666F`);
  const rendered = await renderStageLayers(source);
  if (!rendered.audit.passed) throw new Error(`\u821E\u53F0 ${settingId} \u5206\u5C42\u9A8C\u6536\u5931\u8D25\uFF1A${rendered.audit.issues.join("\uFF1B")}`);
  await mkdir2(shadowCacheDirectory, { recursive: true });
  await Promise.all([
    writeFile2(layerPaths.far, rendered.layers.far),
    writeFile2(layerPaths.mid, rendered.layers.mid),
    writeFile2(layerPaths.foreground, rendered.layers.foreground),
    writeFile2(auditPath, JSON.stringify(rendered.audit, null, 2), "utf8")
  ]);
  return { compositeUrl, layers: layerUrls, audit: rendered.audit };
}
async function withShadowImageSlot(producer) {
  if (activeShadowImages >= maxConcurrentShadowImages) {
    await new Promise((resolve) => shadowImageWaiters.push(resolve));
  }
  activeShadowImages += 1;
  try {
    return await producer();
  } finally {
    activeShadowImages -= 1;
    shadowImageWaiters.shift()?.();
  }
}
async function withShadowAuditSlot(producer) {
  if (activeShadowAudits >= maxConcurrentShadowAudits) await new Promise((resolve) => shadowAuditWaiters.push(resolve));
  activeShadowAudits += 1;
  try {
    return await producer();
  } finally {
    activeShadowAudits -= 1;
    shadowAuditWaiters.shift()?.();
  }
}
async function removeGreenMatte(bytes) {
  const image = sharp2(bytes).ensureAlpha();
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  let transparentPixels = 0;
  for (let index = 3; index < data.length; index += info.channels) if (data[index] < 245) transparentPixels += 1;
  if (transparentPixels > info.width * info.height * 0.01) return bytes;
  const pixelCount = info.width * info.height, visited = new Uint8Array(pixelCount), queue = new Uint32Array(pixelCount);
  let head = 0, tail = 0;
  const isMatte = (pixel) => {
    const index = pixel * info.channels, red = data[index], green = data[index + 1], blue = data[index + 2];
    const brightNeutral = Math.min(red, green, blue) > 184 && Math.max(red, green, blue) - Math.min(red, green, blue) < 30;
    const greenScreen = green > 82 && green - Math.max(red, blue) > 18;
    return brightNeutral || greenScreen;
  };
  const add = (pixel) => {
    if (!visited[pixel] && isMatte(pixel)) {
      visited[pixel] = 1;
      queue[tail++] = pixel;
    }
  };
  for (let x = 0; x < info.width; x += 1) {
    add(x);
    add((info.height - 1) * info.width + x);
  }
  for (let y = 1; y < info.height - 1; y += 1) {
    add(y * info.width);
    add(y * info.width + info.width - 1);
  }
  while (head < tail) {
    const pixel = queue[head++], x = pixel % info.width, y = Math.floor(pixel / info.width), index = pixel * info.channels;
    data[index + 3] = 0;
    if (x > 0) add(pixel - 1);
    if (x + 1 < info.width) add(pixel + 1);
    if (y > 0) add(pixel - info.width);
    if (y + 1 < info.height) add(pixel + info.width);
  }
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const index = pixel * info.channels, red = data[index], green = data[index + 1], blue = data[index + 2];
    if (Math.min(red, green, blue) > 238 && Math.max(red, green, blue) - Math.min(red, green, blue) < 15) data[index + 3] = 0;
  }
  return sharp2(data, { raw: info }).png().toBuffer();
}
async function callShadowImage(prompt, size, referencePaths, transparent = false) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2";
  const quality = process.env.DIANJING_SHADOW_IMAGE_QUALITY?.trim() || "high";
  return withShadowImageSlot(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3e5);
    try {
      const normalizedReferencePaths = referencePaths ? Array.isArray(referencePaths) ? referencePaths : [referencePaths] : [];
      const response = normalizedReferencePaths.length ? await (async () => {
        const form = new FormData();
        form.append("model", model);
        form.append("prompt", prompt);
        form.append("size", size);
        form.append("quality", quality);
        form.append("output_format", "png");
        form.append("background", transparent ? "transparent" : "opaque");
        form.append("input_fidelity", "high");
        const fieldName = normalizedReferencePaths.length > 1 ? "image[]" : "image";
        for (let index = 0; index < normalizedReferencePaths.length; index += 1) {
          form.append(fieldName, new Blob([new Uint8Array(await readFile2(normalizedReferencePaths[index]))], { type: "image/png" }), `shadow-reference-${index + 1}.png`);
        }
        return fetch(`${baseUrl}/images/edits`, { method: "POST", headers: { authorization: `Bearer ${apiKey}` }, body: form, signal: controller.signal });
      })() : await fetch(`${baseUrl}/images/generations`, { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ model, prompt, n: 1, size, quality, output_format: "png", background: transparent ? "transparent" : "opaque" }), signal: controller.signal });
      if (!response.ok) throw new Error(`\u76AE\u5F71\u751F\u56FE\u670D\u52A1\u8FD4\u56DE ${response.status}\uFF1A${(await response.text()).slice(0, 240)}`);
      const payload = await response.json();
      if (payload.error) throw new Error(payload.error.message || "\u76AE\u5F71\u8D44\u4EA7\u751F\u6210\u5931\u8D25");
      const encoded = payload.data?.[0]?.b64_json;
      if (!encoded) throw new Error("\u76AE\u5F71\u751F\u56FE\u670D\u52A1\u6CA1\u6709\u8FD4\u56DE\u56FE\u50CF");
      const bytes = Buffer.from(encoded, "base64");
      return transparent ? removeGreenMatte(bytes) : bytes;
    } finally {
      clearTimeout(timeout);
    }
  });
}
async function compactVisionImage(bytes, maxEdge = 1024) {
  const compact = await sharp2(bytes).resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true }).webp({ quality: 78, alphaQuality: 82, effort: 3 }).toBuffer();
  return { mime: "image/webp", base64: compact.toString("base64") };
}
async function auditShadowAsset(bytes, kind, name) {
  return withShadowAuditSlot(async () => {
    const apiKey = await dianjingApiKey();
    if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
    const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
    const model = DIANJING_REASONING_MODEL;
    const schema = { type: "object", properties: { passed: { type: "boolean" }, styleScore: { type: "number", minimum: 0, maximum: 10 }, isolationScore: { type: "number", minimum: 0, maximum: 10 }, usabilityScore: { type: "number", minimum: 0, maximum: 10 }, issues: { type: "array", maxItems: 6, items: { type: "string" } }, correction: { type: "string" } }, required: ["passed", "styleScore", "isolationScore", "usabilityScore", "issues", "correction"], additionalProperties: false };
    let alphaEvidence = "";
    let alphaConfirmed = false;
    if (kind === "prop") {
      const alpha = await sharp2(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let transparent = 0, edgeTransparent = 0, edgeTotal = 0;
      for (let y = 0; y < alpha.info.height; y += 1) for (let x = 0; x < alpha.info.width; x += 1) {
        const isTransparent = alpha.data[(y * alpha.info.width + x) * alpha.info.channels + 3] < 24;
        if (isTransparent) transparent += 1;
        if (x < 8 || x >= alpha.info.width - 8 || y < 8 || y >= alpha.info.height - 8) {
          edgeTotal += 1;
          if (isTransparent) edgeTransparent += 1;
        }
      }
      const transparentRatio = transparent / (alpha.info.width * alpha.info.height), edgeTransparentRatio = edgeTotal ? edgeTransparent / edgeTotal : 0;
      alphaConfirmed = transparentRatio >= 0.05 && edgeTransparentRatio >= 0.72;
      alphaEvidence = `\u7A0B\u5E8F\u8BFB\u53D6 PNG Alpha \u7684\u7ED3\u679C\uFF1A\u900F\u660E\u50CF\u7D20\u5360\u6BD4 ${transparentRatio.toFixed(3)}\uFF0C\u8FB9\u7F18\u900F\u660E\u5360\u6BD4 ${edgeTransparentRatio.toFixed(3)}\uFF0C\u900F\u660E\u80CC\u666F${alphaConfirmed ? "\u5DF2\u786E\u8BA4" : "\u672A\u786E\u8BA4"}\u3002\u82E5\u5DF2\u786E\u8BA4\uFF0C\u67E5\u770B\u5668\u663E\u793A\u7684\u68CB\u76D8\u683C\u53EA\u662F\u900F\u660E\u533A\u57DF\u7684\u9884\u89C8\uFF0C\u4E0D\u5F97\u628A\u68CB\u76D8\u683C\u5217\u4E3A\u7F3A\u9677\u3002`;
    }
    const rule = kind === "stage" ? "\u9A8C\u6536\u7A7A\u76AE\u5F71\u821E\u53F0\uFF1A\u89C6\u89C9\u5BC6\u5EA6\u4E0E\u300A\u5B88\u682A\u5F85\u5154\u300B\u821E\u53F0\u4E00\u81F4\uFF0C\u662F\u4ECE\u4E0A\u5230\u4E0B\u8FDE\u7EED\u5B8C\u6574\u7684\u6696\u8D6D\u91D1\u53D9\u4E8B\u73AF\u5883\uFF0C\u4E0D\u662F\u767D\u5E95\u6444\u5F71\u68DA\u3001\u7A7A\u767D\u5F71\u7A97\u6216\u5DE6\u53F3\u5BF9\u79F0\u7684\u620F\u9662\u88C5\u9970\u6846\uFF1B\u5FC5\u987B\u7531\u6241\u5E73\u67D3\u8272\u725B\u76AE\u666F\u7247\u3001\u7C97\u9ED1\u96D5\u7EBF\u4E0E\u7EB8\u7EA4\u7EF4\u5730\u9762\u7EC4\u6210\uFF0C\u914D\u8272\u5C5E\u4E8E\u8D6D\u91D1\u3001\u9752\u7EFF\u3001\u6731\u7EA2\u4F53\u7CFB\uFF0C\u4F46\u5355\u4E2A\u591C\u666F\u53EF\u6309\u5267\u60C5\u53EA\u7528\u5176\u4E2D\u90E8\u5206\u989C\u8272\uFF0C\u4E0D\u5F97\u56E0\u7F3A\u5C11\u67D0\u4E00\u8272\u5355\u72EC\u6263\u5206\uFF1B\u666F\u7247\u53E0\u63A5\u4EE5\u53CA\u95E8\u7A97\u3001\u5C4B\u67B6\u3001\u6805\u680F\u3001\u6865\u680F\u7B49\u7ED3\u6784\u8FDE\u63A5\u70B9\u5FC5\u987B\u6709\u5C11\u91CF\u6E05\u6670\u94DC\u94C6\u9489\uFF0C\u94C6\u9489\u4E0D\u5F97\u5747\u5300\u6492\u6EE1\u5C71\u4F53\u548C\u7EB8\u5E55\uFF1B\u8FDC\u4E2D\u8FD1\u666F\u6DF1\u5EA6\u6E05\u695A\uFF0C\u4E2D\u5FC3\u548C\u4E0B\u90E8\u6F14\u5458\u533A\u9760\u4F4E\u77EE\u666F\u7269\u4E0E\u4F4E\u5BC6\u5EA6\u7EB9\u7406\u4FDD\u6301\u53EF\u8BFB\uFF0C\u4F46\u5FC5\u987B\u4ECD\u6709\u6E05\u6670\u3001\u8FDE\u7EED\u7684\u5730\u70B9\u5730\u9762\u6750\u8D28\u3002\u4E0B\u90E8\u4E0D\u5F97\u51FA\u73B0\u7EAF\u767D\u6216\u8FD1\u767D\u5927\u8272\u5757\u3001\u67D4\u7126\u3001\u96FE\u5316\u3001\u666F\u6DF1\u865A\u5316\u3001\u6E10\u9690\u906E\u7F69\u6216\u6A21\u7CCA\u5730\u53F0\uFF1B\u4E0D\u5F97\u6709\u4EBA\u7269\u3001\u5B57\u3001\u6C34\u5370\u3001\u5199\u5B9E\u5F71\u89C6\u6216 3D \u6E38\u620F\u611F\u3002" : "\u9A8C\u6536\u72EC\u7ACB\u76AE\u5F71\u9053\u5177\uFF1A\u5FC5\u987B\u53EA\u6709\u4E00\u4E2A\u5B8C\u6574\u7269\u4EF6\uFF0C\u900F\u660E\u80CC\u666F\uFF0C\u526A\u5F71\u8F6E\u5ED3\u6E05\u695A\uFF0C\u7B26\u5408\u7C97\u9ED1\u96D5\u7EBF\u3001\u67D3\u8272\u725B\u76AE\u3001\u94DC\u94C6\u9489\u98CE\u683C\uFF1B\u4E0D\u5F97\u6709\u4EBA\u3001\u624B\u3001\u573A\u666F\u3001\u5B57\u3001\u6C34\u5370\u3001\u65AD\u88C2\u6216\u591A\u4EFD\u91CD\u5F71\u3002";
    const auditImage = await compactVisionImage(bytes);
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 12e4);
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ model, reasoning_effort: "low", messages: [{ role: "system", content: `${rule}${alphaEvidence}\u4E09\u4E2A\u5206\u6570\u5FC5\u987B\u4F7F\u7528 0 \u5230 10 \u7684\u523B\u5EA6\uFF08\u4F8B\u5982\u4E5D\u5206\u5199 9\uFF0C\u4E0D\u5F97\u5199 0.9\uFF09\u3002issues \u53EA\u5199\u5BFC\u81F4\u4E0D\u901A\u8FC7\u7684\u771F\u5B9E\u7F3A\u9677\uFF0C\u4E0D\u5F97\u5199\u5408\u683C\u9879\u6216\u4E0D\u6263\u5206\u9879\u3002\u4EFB\u4E00\u5206\u6570\u4F4E\u4E8E 7 \u65F6 passed \u5FC5\u987B\u4E3A false\uFF0C\u5E76\u7ED9\u51FA\u5177\u4F53 issues \u4E0E\u53EF\u6267\u884C correction\uFF1Bissues \u4E3A\u7A7A\u65F6\u4E0D\u5F97\u5224\u5931\u8D25\u3002\u53EA\u8F93\u51FA JSON\u3002` }, { role: "user", content: [{ type: "text", text: `\u8D44\u4EA7\uFF1A${name}` }, { type: "image_url", image_url: { url: `data:${auditImage.mime};base64,${auditImage.base64}`, detail: "low" } }] }], response_format: { type: "json_schema", json_schema: { name: `shadow_${kind}_audit`, strict: true, schema } } }), signal: controller.signal });
      if (!response.ok) throw new Error(`\u76AE\u5F71${kind === "stage" ? "\u821E\u53F0" : "\u9053\u5177"}\u9A8C\u6536\u8FD4\u56DE ${response.status}`);
      const payload = await response.json();
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("\u76AE\u5F71\u8D44\u4EA7\u9A8C\u6536\u6CA1\u6709\u8FD4\u56DE\u7ED3\u679C");
      const audit = JSON.parse(content);
      const scores = [audit.styleScore, audit.isolationScore, audit.usabilityScore];
      if (scores.every((score) => score >= 0 && score <= 1)) {
        audit.styleScore = Number((audit.styleScore * 10).toFixed(1));
        audit.isolationScore = Number((audit.isolationScore * 10).toFixed(1));
        audit.usabilityScore = Number((audit.usabilityScore * 10).toFixed(1));
      }
      if (kind === "prop" && alphaConfirmed) {
        audit.issues = audit.issues.filter((issue) => !/棋盘格|透明背景|透明PNG|透明 PNG|alpha|Alpha/.test(issue));
        audit.isolationScore = Math.max(audit.isolationScore, 8);
      }
      audit.passed = audit.styleScore >= 7 && audit.isolationScore >= 7 && audit.usabilityScore >= 7 && audit.issues.length === 0;
      return audit;
    } finally {
      clearTimeout(timeout);
    }
  });
}
async function auditedShadowAsset(key, kind, name, producer) {
  await mkdir2(shadowAssetDirectory, { recursive: true });
  const auditPath = join2(shadowCacheDirectory, `${key}.${kind}-visual-audit.json`);
  for (const extension of ["png", "jpg", "webp"]) {
    try {
      const [bytes, audit] = await Promise.all([readFile2(join2(shadowAssetDirectory, `${key}.${extension}`)), readFile2(auditPath, "utf8").then((value) => JSON.parse(value))]);
      if (bytes.byteLength >= 5e4 && audit.passed) return { url: publicPath(`/generated/shadow/${key}.${extension}`), audit, cached: true };
    } catch {
    }
  }
  let correction = "", finalAudit, previousRejectedPath;
  for (let rejectedAttempt = 3; rejectedAttempt >= 1; rejectedAttempt -= 1) {
    const rejectedPath = join2(shadowCacheDirectory, `${key}.${kind}-rejected-${rejectedAttempt}.png`);
    try {
      const bytes = await readFile2(rejectedPath);
      finalAudit = await auditShadowAsset(bytes, kind, name);
      if (finalAudit.passed) {
        const extension = imageExtension(bytes);
        await Promise.all([writeFile2(join2(shadowAssetDirectory, `${key}.${extension}`), bytes), writeFile2(auditPath, JSON.stringify(finalAudit, null, 2), "utf8")]);
        return { url: publicPath(`/generated/shadow/${key}.${extension}`), audit: finalAudit, cached: true };
      }
      const stageHasWrongSubjects = kind === "stage" && finalAudit.issues.some((issue) => /人物|角色|演员|动物|道具|钟|椎|锤|手持|文字|水印/.test(issue));
      previousRejectedPath = stageHasWrongSubjects ? void 0 : rejectedPath;
      correction = [finalAudit.correction, ...finalAudit.issues].filter(Boolean).join("\uFF1B");
      break;
    } catch {
    }
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const bytes = await producer(correction, previousRejectedPath, attempt);
    finalAudit = await auditShadowAsset(bytes, kind, name);
    if (finalAudit.passed) {
      const extension = imageExtension(bytes);
      await mkdir2(shadowCacheDirectory, { recursive: true });
      await Promise.all([writeFile2(join2(shadowAssetDirectory, `${key}.${extension}`), bytes), writeFile2(auditPath, JSON.stringify(finalAudit, null, 2), "utf8")]);
      return { url: publicPath(`/generated/shadow/${key}.${extension}`), audit: finalAudit, cached: false };
    }
    const rejectedPath = join2(shadowCacheDirectory, `${key}.${kind}-rejected-${attempt + 1}.png`);
    await mkdir2(shadowCacheDirectory, { recursive: true });
    await Promise.all([
      writeFile2(rejectedPath, bytes),
      writeFile2(join2(shadowCacheDirectory, `${key}.${kind}-rejected-${attempt + 1}.audit.json`), JSON.stringify(finalAudit, null, 2), "utf8")
    ]);
    const stageHasWrongSubjects = kind === "stage" && finalAudit.issues.some((issue) => /人物|角色|演员|动物|道具|钟|椎|锤|手持|文字|水印/.test(issue));
    previousRejectedPath = stageHasWrongSubjects ? void 0 : rejectedPath;
    correction = [finalAudit.correction, ...finalAudit.issues].filter(Boolean).join("\uFF1B");
  }
  throw new Error(`${name}\u9A8C\u6536\u672A\u901A\u8FC7\uFF1A${finalAudit?.issues.join("\uFF1B") || "\u8D44\u4EA7\u8D28\u91CF\u4E0D\u5408\u683C"}`);
}
async function auditShadowSkinOnce(bytes, role, rigPath, rigTestSheet) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = DIANJING_REASONING_MODEL;
  const schema = { type: "object", properties: { passed: { type: "boolean" }, visualScore: { type: "number", minimum: 0, maximum: 10 }, silhouetteScore: { type: "number", minimum: 0, maximum: 10 }, anatomyScore: { type: "number", minimum: 0, maximum: 10 }, alignmentScore: { type: "number", minimum: 0, maximum: 10 }, issues: { type: "array", maxItems: 6, items: { type: "string" } }, correction: { type: "string" } }, required: ["passed", "visualScore", "silhouetteScore", "anatomyScore", "alignmentScore", "issues", "correction"], additionalProperties: false };
  const rigBytes = await readFile2(rigPath);
  const [skinAuditImage, rigAuditImage, testSheetAuditImage] = await Promise.all([
    compactVisionImage(bytes),
    compactVisionImage(rigBytes),
    compactVisionImage(rigTestSheet)
  ]);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12e4);
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        reasoning_effort: "low",
        messages: [
          { role: "system", content: "\u4F60\u662F\u76AE\u5F71\u89D2\u8272\u8D44\u4EA7\u9A8C\u6536\u5BFC\u6F14\u3002\u7528\u6237\u4F1A\u4F9D\u6B21\u7ED9\u4F60\u6700\u7EC8\u76AE\u6599\u3001\u5F53\u524D\u89D2\u8272\u6700\u7EC8\u9AA8\u67B6\u53C2\u8003\u548C\u4E09\u59FF\u52BF\u7EC4\u88C5\u6D4B\u8BD5\u56FE\u3002\u5E38\u89C4\u89D2\u8272\u4F7F\u7528\u5DF2\u7ECF\u6821\u51C6\u7684\u9884\u5236\u5206\u7C7B\u9AA8\u67B6\uFF0C\u53EA\u6709\u5176\u4ED6/\u5947\u7279\u52A8\u7269\u6216\u6539\u53D8\u5173\u8282\u62D3\u6251\u7684\u7279\u6B8A\u8EAB\u4F53\u4EBA\u7269\u4F7F\u7528 Luna \u7279\u6B8A\u9AA8\u67B6\u3002\u5408\u683C\u5FC5\u987B\u6EE1\u8DB3\uFF1A\u7B2C\u4E00\u773C\u9020\u578B\u6F02\u4EAE\uFF1B\u5E74\u9F84\u3001\u8EAB\u4EFD\u3001\u4F53\u578B\u3001\u51A0\u5E3D\u3001\u8896\u578B\u3001\u670D\u88C5\u4E0E\u6C14\u8D28\u4E00\u773C\u53EF\u8FA8\uFF1B\u53EA\u6709\u4E00\u4E2A\u5B8C\u6574\u6E05\u6670\u8F6E\u5ED3\uFF1B\u5934\u8EAB\u548C\u8FD0\u52A8\u6240\u9700\u80A2\u4F53\u5B8C\u6574\uFF1B\u6CA1\u6709\u65AD\u80A2\u3001\u591A\u80A2\u3001\u91CD\u5F71\u3001\u573A\u666F\u3001\u6587\u5B57\uFF1B\u753B\u5E03\u3001\u88C1\u7247\u548C\u5706\u5FC3\u8D34\u5408\u7B2C\u4E8C\u5F20\u6700\u7EC8\u9AA8\u67B6\uFF1B\u7B2C\u4E09\u5F20\u6D4B\u8BD5\u56FE\u7684\u4E2D\u7ACB\u3001\u53CC\u81C2\u6781\u9650\u3001\u8098\u819D\u5F2F\u66F2\u4E09\u79CD\u59FF\u52BF\u5747\u4E0D\u5F97\u51FA\u73B0\u6F02\u6D6E\u624B\u811A\u3001\u65AD\u80A2\u3001\u9519\u8BEF\u91CD\u53E0\u6216\u7EB9\u6837\u4E25\u91CD\u9519\u4F4D\u3002\u4E0D\u8981\u56E0\u4E3A\u591A\u4E2A\u89D2\u8272\u5171\u7528\u540C\u4E00\u5206\u7C7B\u7684\u5DE5\u7A0B\u62D3\u6251\u5C31\u5FFD\u7565\u76AE\u6599\u7684\u89D2\u8272\u8FA8\u8BC6\u5EA6\uFF1B\u4E5F\u4E0D\u8981\u8981\u6C42\u76AE\u6599\u6539\u53D8\u9AA8\u67B6\u5173\u8282\u3002\u4F20\u7EDF\u76AE\u5F71\u5141\u8BB8\u8138\u8C31\u91C7\u7528\u4FA7\u8138\u3002\u5EA7\u6905\u3001\u684C\u6848\u3001\u95E8\u7A97\u3001\u6B66\u5668\u7B49\u9053\u5177\u5168\u90E8\u72EC\u7ACB\u751F\u6210\uFF0C\u4E0D\u5F97\u56E0\u76AE\u6599\u4E2D\u6CA1\u6709\u9053\u5177\u800C\u6263\u5206\u3002\u53EA\u8F93\u51FA JSON\u3002" },
          { role: "user", content: [
            { type: "text", text: `\u89D2\u8272\uFF1A${role.name}\uFF08${role.identity}\uFF09\u3002\u76EE\u6807\u8F6E\u5ED3\u4E2D\u7684\u56FA\u6709\u4F53\u578B\u90E8\u5206\uFF1A${role.silhouette}\u3002\u8138\u8C31\uFF1A${role.face}\u3002\u670D\u88C5\uFF1A${role.costume}\u3002\u914D\u8272\uFF1A${role.palette}\u3002\u62DB\u724C\u59FF\u52BF\u4EC5\u7528\u4E8E\u7406\u89E3\u6C14\u8D28\uFF0C\u4E0D\u8981\u6C42\u76AE\u6599\u76F4\u63A5\u753B\u51FA\u52A8\u4F5C\uFF1A${role.signaturePose}\u3002\u8BF7\u9A8C\u6536\u4E2D\u7ACB\u4EBA\u7269\u8D44\u4EA7\uFF1B\u624B\u6301\u7269\u3001\u5BB6\u5177\u3001\u5750\u8DEA\u4E0E\u6F14\u51FA\u59FF\u6001\u4E0D\u5C5E\u4E8E\u8FD9\u5F20\u56FE\u3002` },
            { type: "image_url", image_url: { url: `data:${skinAuditImage.mime};base64,${skinAuditImage.base64}`, detail: "low" } },
            { type: "text", text: "\u4E0B\u9762\u662F\u5FC5\u987B\u9010\u5173\u8282\u5BF9\u9F50\u7684\u5F53\u524D\u89D2\u8272\u6700\u7EC8\u9AA8\u67B6\u53C2\u8003\uFF08\u5E38\u89C4\u4E3A\u9884\u5236\u5206\u7C7B\u9AA8\u67B6\uFF0C\u4F8B\u5916\u4E3A Luna \u7279\u6B8A\u9AA8\u67B6\uFF09\uFF1A" },
            { type: "image_url", image_url: { url: `data:${rigAuditImage.mime};base64,${rigAuditImage.base64}`, detail: "low" } },
            { type: "text", text: "\u4E0B\u9762\u662F\u7A0B\u5E8F\u6309\u8FD9\u526F\u89D2\u8272\u4E13\u5C5E\u88C1\u7247\u771F\u5B9E\u7EC4\u88C5\u51FA\u7684\u4E2D\u7ACB\u3001\u62AC\u81C2\u6781\u9650\u548C\u5173\u8282\u5F2F\u66F2\u6D4B\u8BD5\u56FE\uFF1B\u4EFB\u4E00\u59FF\u52BF\u65AD\u88C2\u6216\u6F02\u6D6E\u90FD\u5FC5\u987B\u5224\u4E0D\u5408\u683C\uFF1A" },
            { type: "image_url", image_url: { url: `data:${testSheetAuditImage.mime};base64,${testSheetAuditImage.base64}`, detail: "high" } }
          ] }
        ],
        response_format: { type: "json_schema", json_schema: { name: "shadow_skin_audit", strict: true, schema } }
      }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`\u76AE\u5F71\u89D2\u8272\u9A8C\u6536\u8FD4\u56DE ${response.status}`);
    const payload = await response.json();
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error("\u76AE\u5F71\u89D2\u8272\u9A8C\u6536\u6CA1\u6709\u8FD4\u56DE\u7ED3\u679C");
    const audit = JSON.parse(content);
    audit.passed = audit.visualScore >= 7 && audit.silhouetteScore >= 7 && audit.anatomyScore >= 7 && audit.alignmentScore >= 5.5;
    return audit;
  } finally {
    clearTimeout(timeout);
  }
}
async function auditShadowSkin(bytes, role, rigPath, rigTestSheet) {
  return withShadowAuditSlot(async () => {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await auditShadowSkinOnce(bytes, role, rigPath, rigTestSheet);
      } catch (error) {
        lastError = error;
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
      }
    }
    throw lastError instanceof Error ? lastError : new Error("\u76AE\u5F71\u89D2\u8272\u9A8C\u6536\u670D\u52A1\u6682\u4E0D\u53EF\u7528");
  });
}
async function shadowSkinAsset(key, prompt, size, rigPath, role, puppetManifest) {
  await mkdir2(shadowAssetDirectory, { recursive: true });
  const auditPath = join2(shadowCacheDirectory, `${key}.skin-audit.json`);
  const rigAuditPath = join2(shadowCacheDirectory, `${key}.rig-audit.json`);
  const rigTestSheetPath = join2(shadowAssetDirectory, `${key}.rig-test.png`);
  const rigTestSheetUrl = publicPath(`/generated/shadow/${key}.rig-test.png`);
  for (const extension2 of ["png", "jpg", "webp"]) {
    const filePath = join2(shadowAssetDirectory, `${key}.${extension2}`);
    try {
      const [bytes, audit] = await Promise.all([readFile2(filePath), readFile2(auditPath, "utf8").then((value) => JSON.parse(value))]);
      if (extension2 === "png" && bytes.byteLength >= 5e4 && audit.passed) {
        const normalized = await removeGreenMatte(bytes);
        const constrained = await constrainSkinToRig(normalized, puppetManifest);
        if (constrained.audit.passed) {
          const rigTestSheet = await renderRigTestSheet(constrained.bytes, puppetManifest);
          const rigAudit = { ...constrained.audit, testSheetUrl: rigTestSheetUrl };
          await Promise.all([
            writeFile2(filePath, constrained.bytes),
            writeFile2(rigTestSheetPath, rigTestSheet),
            writeFile2(rigAuditPath, JSON.stringify(rigAudit, null, 2), "utf8")
          ]);
          return { url: publicPath(`/generated/shadow/${key}.${extension2}`), audit, rigAudit, cached: true };
        }
      }
    } catch {
    }
  }
  let correction = "";
  let finalBytes = Buffer.alloc(0);
  let finalRigTestSheet = Buffer.alloc(0);
  let finalAudit = { passed: false, visualScore: 0, silhouetteScore: 0, anatomyScore: 0, alignmentScore: 0, issues: ["\u5C1A\u672A\u9A8C\u6536"], correction: "" };
  let finalRigAudit = { schemaVersion: "1.0.0", passed: false, templateId: puppetManifest.templateId, visiblePixelsBeforeMask: 0, visiblePixelsAfterMask: 0, maskPixels: 0, retainedRatio: 0, maskCoverage: 0, issues: ["\u5C1A\u672A\u9A8C\u6536"] };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const generated = await callShadowImage(`${prompt}${correction ? `
\u4E0A\u4E00\u6B21\u9A8C\u6536\u4E0D\u5408\u683C\uFF0C\u5FC5\u987B\u4FEE\u6B63\uFF1A${correction}` : ""}`, size, rigPath, true);
    const constrained = await constrainSkinToRig(generated, puppetManifest);
    finalBytes = constrained.bytes;
    finalRigAudit = constrained.audit;
    if (!finalRigAudit.passed) {
      correction = finalRigAudit.issues.join("\uFF1B");
      continue;
    }
    finalRigTestSheet = await renderRigTestSheet(finalBytes, puppetManifest);
    finalAudit = await auditShadowSkin(finalBytes, role, rigPath, finalRigTestSheet);
    if (finalAudit.passed && finalRigAudit.passed) break;
    correction = [finalAudit.correction, ...finalAudit.issues].filter(Boolean).join("\uFF1B");
  }
  if (!finalAudit.passed || !finalRigAudit.passed) throw new Error(`${role.name}\u76AE\u5F71\u9020\u578B\u9A8C\u6536\u672A\u901A\u8FC7\uFF1A${[...finalRigAudit.issues, ...finalAudit.issues].filter(Boolean).join("\uFF1B") || "\u5F62\u8C61\u3001\u8F6E\u5ED3\u6216\u5173\u8282\u4E0D\u5408\u683C"}`);
  finalRigAudit = { ...finalRigAudit, testSheetUrl: rigTestSheetUrl };
  const extension = imageExtension(finalBytes);
  await Promise.all([
    writeFile2(join2(shadowAssetDirectory, `${key}.${extension}`), finalBytes),
    writeFile2(rigTestSheetPath, finalRigTestSheet),
    mkdir2(shadowCacheDirectory, { recursive: true }).then(() => writeFile2(auditPath, JSON.stringify(finalAudit, null, 2), "utf8")),
    mkdir2(shadowCacheDirectory, { recursive: true }).then(() => writeFile2(rigAuditPath, JSON.stringify(finalRigAudit, null, 2), "utf8"))
  ]);
  return { url: publicPath(`/generated/shadow/${key}.${extension}`), audit: finalAudit, rigAudit: finalRigAudit, cached: false };
}
function injectDianjingReturn(html) {
  const suiteBasePath = publicBasePath.replace(/\/scene$/, "");
  const returnUrl = process.env.DIANJING_RETURN_URL?.trim() || (suiteBasePath ? `${suiteBasePath}/` : "/");
  const control = `<a id="dianjing-return" href="${returnUrl}" onclick="return window.__DIANJING_RETURN__(event)" aria-label="\u8FD4\u56DE\u4E09\u5883\u5927\u5385">\u2190 \u8FD4\u56DE\u4E09\u5883</a><style>#dianjing-return{position:fixed;z-index:2147483647;top:14px;left:14px;padding:9px 13px;border:1px solid rgba(240,216,170,.38);border-radius:2px;background:rgba(18,9,6,.86);box-shadow:0 8px 28px rgba(0,0,0,.28);color:#f0d8aa;font:12px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.08em;text-decoration:none;backdrop-filter:blur(10px)}#dianjing-return:hover{background:#64251b;color:#fff3d8}@media(max-width:700px){#dianjing-return{top:9px;left:9px;padding:8px 10px;font-size:11px}}</style>`;
  const returnMotion = `<style id="dianjing-return-motion">#dianjing-return-transition{position:fixed;z-index:2147483647;inset:0;overflow:hidden;background:#000;opacity:0;visibility:hidden;pointer-events:all;transition:opacity 1.18s .12s cubic-bezier(.46,0,.2,1),visibility 0s 3.2s}#dianjing-return-transition.closing{opacity:1;visibility:visible}#dianjing-return-transition i{position:absolute;top:50%;left:50%;width:10px;height:10px;border-radius:50%;background:radial-gradient(circle,#fff 0 38%,#faf7ef 70%,#eee7d9 100%);box-shadow:0 0 18px #fff8;opacity:0;transform:translate(-50%,-50%) scale(.08)}#dianjing-return-transition.blooming i{animation:dianjing-return-bloom 1.58s cubic-bezier(.72,.01,.2,1) both}html.dianjing-returning body>*:not(#dianjing-return-transition):not(style):not(script){animation:dianjing-return-out 1.34s cubic-bezier(.52,0,.18,1) both}@keyframes dianjing-return-out{0%{filter:brightness(1) saturate(1) blur(0);opacity:1;transform:scale(1)}46%{filter:brightness(.62) saturate(.72) blur(4px);opacity:.84;transform:scale(.992)}100%{filter:brightness(0) saturate(.2) blur(14px);opacity:0;transform:scale(.975)}}@keyframes dianjing-return-bloom{0%{opacity:0;transform:translate(-50%,-50%) scale(.08)}9%{opacity:1;transform:translate(-50%,-50%) scale(.42)}28%{opacity:1;transform:translate(-50%,-50%) scale(2.1)}100%{opacity:1;transform:translate(-50%,-50%) scale(380);box-shadow:0 0 80px #fff9}}@media(prefers-reduced-motion:reduce){#dianjing-return-transition{transition:none!important}html.dianjing-returning body>*{animation-duration:.01ms!important}}</style><script id="dianjing-return-script">window.__DIANJING_RETURN__=function(e){e.preventDefault();if(window.__dianjingReturning)return false;window.__dianjingReturning=true;if(matchMedia('(prefers-reduced-motion: reduce)').matches){if(document.referrer.startsWith(location.origin)&&history.length>1)history.back();else location.assign(${JSON.stringify(returnUrl)});return false}var o=document.createElement('div');o.id='dianjing-return-transition';o.innerHTML='<i></i>';document.body.appendChild(o);document.documentElement.classList.add('dianjing-returning');o.getBoundingClientRect();requestAnimationFrame(function(){requestAnimationFrame(function(){o.classList.add('closing')})});setTimeout(function(){o.classList.add('blooming')},1520);setTimeout(function(){if(document.referrer.startsWith(location.origin)&&history.length>1)history.back();else location.assign(${JSON.stringify(returnUrl)})},3180);return false}</script>`;
  const returnMotionTuning = `<style id="dianjing-return-tuning">#dianjing-return-transition{transition:opacity 1.1s .45s cubic-bezier(.46,0,.2,1),visibility 0s 4.1s}#dianjing-return-transition.blooming i{animation:dianjing-return-bloom 2s linear both}html.dianjing-returning body>*:not(#dianjing-return-transition):not(style):not(script){animation-duration:1.58s}@keyframes dianjing-return-bloom{0%{opacity:0;transform:translate(-50%,-50%) scale(.08)}10%{opacity:1;transform:translate(-50%,-50%) scale(.4)}32%{opacity:1;transform:translate(-50%,-50%) scale(1)}48%{opacity:1;transform:translate(-50%,-50%) scale(3)}63%{opacity:1;transform:translate(-50%,-50%) scale(12)}78%{opacity:1;transform:translate(-50%,-50%) scale(60)}100%{opacity:1;transform:translate(-50%,-50%) scale(380);box-shadow:0 0 80px #fff9}}</style><script id="dianjing-return-tuning-script">window.__DIANJING_RETURN__=function(e){e.preventDefault();if(window.__dianjingReturning)return false;window.__dianjingReturning=true;if(matchMedia('(prefers-reduced-motion: reduce)').matches){if(document.referrer.startsWith(location.origin)&&history.length>1)history.back();else location.assign(${JSON.stringify(returnUrl)});return false}var o=document.createElement('div');o.id='dianjing-return-transition';o.innerHTML='<i></i>';document.body.appendChild(o);document.documentElement.classList.add('dianjing-returning');o.getBoundingClientRect();requestAnimationFrame(function(){requestAnimationFrame(function(){o.classList.add('closing')})});setTimeout(function(){o.classList.add('blooming')},2050);setTimeout(function(){if(document.referrer.startsWith(location.origin)&&history.length>1)history.back();else location.assign(${JSON.stringify(returnUrl)})},4050);return false}</script>`;
  const returnMotionTuningV2 = `<style id="dianjing-return-tuning-v2">#dianjing-return-transition.blooming i{animation-duration:3s}@keyframes dianjing-return-bloom{0%{opacity:0;transform:translate(-50%,-50%) scale(.08)}5%{opacity:1;transform:translate(-50%,-50%) scale(.65)}30%{opacity:1;transform:translate(-50%,-50%) scale(1)}45%{opacity:1;transform:translate(-50%,-50%) scale(2)}60%{opacity:1;transform:translate(-50%,-50%) scale(8)}75%{opacity:1;transform:translate(-50%,-50%) scale(35)}88%{opacity:1;transform:translate(-50%,-50%) scale(120)}100%{opacity:1;transform:translate(-50%,-50%) scale(380);box-shadow:0 0 80px #fff9}}</style><script id="dianjing-return-tuning-script-v2">window.__DIANJING_RETURN__=function(e){e.preventDefault();if(window.__dianjingReturning)return false;window.__dianjingReturning=true;if(matchMedia('(prefers-reduced-motion: reduce)').matches){if(document.referrer.startsWith(location.origin)&&history.length>1)history.back();else location.assign(${JSON.stringify(returnUrl)});return false}var o=document.createElement('div');o.id='dianjing-return-transition';o.innerHTML='<i></i>';document.body.appendChild(o);document.documentElement.classList.add('dianjing-returning');o.getBoundingClientRect();requestAnimationFrame(function(){requestAnimationFrame(function(){o.classList.add('closing')})});setTimeout(function(){o.classList.add('blooming')},2050);setTimeout(function(){if(document.referrer.startsWith(location.origin)&&history.length>1)history.back();else location.assign(${JSON.stringify(returnUrl)})},5050);return false}</script>`;
  const returnMotionTuningV3 = `<style id="dianjing-return-tuning-v3">#dianjing-return-transition{transition:opacity 1.08s .52s cubic-bezier(.46,0,.2,1),visibility 0s 4.2s}#dianjing-return-transition.blooming i{animation:dianjing-return-bloom 2.4s cubic-bezier(.64,0,.1,1) both}html.dianjing-returning body>*:not(#dianjing-return-transition):not(style):not(script){animation:dianjing-return-out 1.7s cubic-bezier(.52,0,.18,1) both}@keyframes dianjing-return-out{0%{filter:brightness(1) saturate(1) blur(0);opacity:1;transform:scale(1)}24%{filter:brightness(.94) saturate(.94) blur(2px);opacity:1;transform:scale(.996)}58%{filter:brightness(.56) saturate(.68) blur(7px);opacity:.82;transform:scale(.982)}100%{filter:brightness(0) saturate(.18) blur(16px);opacity:0;transform:scale(.94)}}@keyframes dianjing-return-bloom{0%{opacity:0;transform:translate(-50%,-50%) scale(.22)}4%{opacity:1;transform:translate(-50%,-50%) scale(.46)}18%{opacity:1;transform:translate(-50%,-50%) scale(.8)}34%{opacity:1;transform:translate(-50%,-50%) scale(1.9)}50%{opacity:1;transform:translate(-50%,-50%) scale(5)}68%{opacity:1;transform:translate(-50%,-50%) scale(20)}84%{opacity:1;transform:translate(-50%,-50%) scale(95)}100%{opacity:1;transform:translate(-50%,-50%) scale(460);box-shadow:0 0 110px #fffb}}</style><script id="dianjing-return-tuning-script-v3">window.__DIANJING_RETURN__=function(e){e.preventDefault();if(window.__dianjingReturning)return false;window.__dianjingReturning=true;if(matchMedia('(prefers-reduced-motion: reduce)').matches){if(document.referrer.startsWith(location.origin)&&history.length>1)history.back();else location.assign(${JSON.stringify(returnUrl)});return false}var o=document.createElement('div');o.id='dianjing-return-transition';o.innerHTML='<i></i>';document.body.appendChild(o);document.documentElement.classList.add('dianjing-returning');o.getBoundingClientRect();requestAnimationFrame(function(){requestAnimationFrame(function(){o.classList.add('closing')})});setTimeout(function(){o.classList.add('blooming')},1700);setTimeout(function(){if(document.referrer.startsWith(location.origin)&&history.length>1)history.back();else location.assign(${JSON.stringify(returnUrl)})},4150);return false}</script>`;
  const reveal = `<div id="dianjing-entrance-reveal" aria-hidden="true"><span>\u5178\u5883 \xB7 \u63ED\u5E55</span><strong>\u76AE\u5F71\u5883</strong><i></i></div><style>#dianjing-entrance-reveal{display:none}html.dianjing-revealing #dianjing-entrance-reveal{position:fixed;z-index:2147483646;inset:0;display:grid;place-content:center;overflow:hidden;isolation:isolate;background:radial-gradient(circle at 50% 46%,#090806 0,#030303 43%,#000 100%);color:#edddbc;pointer-events:none;animation:dianjing-reveal 3s .08s cubic-bezier(.22,.62,.18,1) both}html.dianjing-revealing #dianjing-entrance-reveal:before{content:"";position:absolute;z-index:0;inset:0;opacity:.13;mix-blend-mode:soft-light;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.82' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.32'/%3E%3C/svg%3E");animation:dianjing-grain .28s steps(2,end) infinite}html.dianjing-revealing #dianjing-entrance-reveal:after{content:"";position:absolute;z-index:0;inset:-12%;background:radial-gradient(circle at 50% 46%,rgba(255,244,215,.14),transparent 33%);animation:dianjing-exposure 3s ease both}#dianjing-entrance-reveal span,#dianjing-entrance-reveal strong,#dianjing-entrance-reveal i{position:relative;z-index:1;justify-self:center}#dianjing-entrance-reveal span{color:rgba(226,193,135,.5);font:10px system-ui;letter-spacing:.42em}#dianjing-entrance-reveal strong{margin:19px 0 22px;font:400 clamp(38px,6vw,72px)/1 "Songti SC","STSong",serif;letter-spacing:.22em}#dianjing-entrance-reveal i{width:76px;height:1px;background:linear-gradient(90deg,transparent,#a53c31,transparent)}@keyframes dianjing-reveal{0%,22%{opacity:1;visibility:visible;filter:brightness(1)}100%{opacity:0;visibility:hidden;filter:brightness(1.35)}}@keyframes dianjing-exposure{0%,20%{opacity:0;transform:scale(.82)}68%{opacity:.9}100%{opacity:0;transform:scale(1.42)}}@keyframes dianjing-grain{0%{transform:translate(0,0) scale(1.02)}33%{transform:translate(-1%,.8%) scale(1.03)}66%{transform:translate(.8%,-1%) scale(1.02)}100%{transform:translate(-.6%,.7%) scale(1.03)}}</style><script>if(new URLSearchParams(location.search).get('entrance')==='1')document.documentElement.classList.add('dianjing-revealing')</script>`;
  const revealArrival = `<style id="dianjing-world-arrive">#dianjing-entrance-reveal>span,#dianjing-entrance-reveal>strong,#dianjing-entrance-reveal>i{display:none}html.dianjing-revealing #dianjing-entrance-reveal{background:#020202}html.dianjing-revealing #dianjing-entrance-reveal:before,html.dianjing-revealing #dianjing-entrance-reveal:after{display:none}html.dianjing-revealing:not(.dianjing-ready) #dianjing-entrance-reveal{display:none!important;animation:none!important}html.dianjing-revealing.dianjing-ready #dianjing-entrance-reveal{display:grid!important;animation:dianjing-reveal 3s .08s cubic-bezier(.22,.62,.18,1) both!important}html.dianjing-revealing.dianjing-ready body>*:not(#dianjing-entrance-reveal):not(#dianjing-return):not(style):not(script){animation:dianjing-focus-in 3s cubic-bezier(.2,.62,.18,1) both}@keyframes dianjing-focus-in{0%{filter:brightness(.28) saturate(.58) blur(9px);opacity:.58}34%{filter:brightness(.46) saturate(.7) blur(6px);opacity:.76}72%{filter:brightness(.82) saturate(.9) blur(1.8px);opacity:.95}100%{filter:brightness(1) saturate(1) blur(0);opacity:1}}</style>`;
  const criticalStyle = `<style id="dianjing-critical-entrance">html.dianjing-revealing,html.dianjing-revealing body{background:#020202!important}html.dianjing-revealing:before{content:"";position:fixed;z-index:2147483647;inset:0;background:#020202;pointer-events:none}html.dianjing-revealing #dianjing-return{opacity:0;pointer-events:none}html.dianjing-revealing.dianjing-ready #dianjing-return{animation:dianjing-return-in .45s 2.75s ease forwards}html.dianjing-revealing.dianjing-ready:before{animation:dianjing-critical-reveal 3s cubic-bezier(.22,.62,.18,1) both}@keyframes dianjing-critical-reveal{0%,22%{opacity:1;visibility:visible}100%{opacity:0;visibility:hidden}}@keyframes dianjing-return-in{to{opacity:1;pointer-events:auto}}</style>`;
  const criticalScript = `<script id="dianjing-critical-script">if(new URLSearchParams(location.search).get('entrance')==='1'){document.documentElement.classList.add('dianjing-revealing');var dianjingRelease=function(){if(document.documentElement.classList.contains('dianjing-ready'))return;requestAnimationFrame(function(){requestAnimationFrame(function(){document.documentElement.classList.add('dianjing-ready')})})};if(document.documentElement.dataset.playbackAssetsReady==='1')dianjingRelease();else addEventListener('dianjing:playback-ready',dianjingRelease,{once:true});setTimeout(dianjingRelease,120000)}</script>`;
  const returnMotionUnified = `<style id="dianjing-return-motion">:root{color-scheme:dark;background:#020202}html,body{background:#020202}#dianjing-return-transition{position:fixed;z-index:2147483647;inset:0;overflow:hidden;background:#000;opacity:0;visibility:hidden;pointer-events:all;transition:opacity 1.08s .52s cubic-bezier(.46,0,.2,1),visibility 0s 4.2s}#dianjing-return-transition.closing{opacity:1;visibility:visible}#dianjing-return-transition i{position:absolute;top:50%;left:50%;width:10px;height:10px;border-radius:50%;background:radial-gradient(circle,#fffdf8 0 38%,#faf6ee 70%,#f5f0e6 100%);box-shadow:0 0 18px #fff8;opacity:0;transform:translate(-50%,-50%) scale(.08)}#dianjing-return-transition.blooming i{animation:dianjing-return-bloom 2.4s cubic-bezier(.64,0,.1,1) both}html.dianjing-returning body>*:not(#dianjing-return-transition):not(style):not(script){animation:dianjing-return-out 1.7s cubic-bezier(.52,0,.18,1) both}@keyframes dianjing-return-out{0%{filter:brightness(1) saturate(1) blur(0);opacity:1;transform:scale(1)}24%{filter:brightness(.94) saturate(.94) blur(2px);opacity:1;transform:scale(.996)}58%{filter:brightness(.56) saturate(.68) blur(7px);opacity:.82;transform:scale(.982)}100%{filter:brightness(0) saturate(.18) blur(16px);opacity:0;transform:scale(.94)}}@keyframes dianjing-return-bloom{0%{opacity:0;transform:translate(-50%,-50%) scale(.22)}4%{opacity:1;transform:translate(-50%,-50%) scale(.46)}18%{opacity:1;transform:translate(-50%,-50%) scale(.8)}34%{opacity:1;transform:translate(-50%,-50%) scale(1.9)}50%{opacity:1;transform:translate(-50%,-50%) scale(5)}68%{opacity:1;transform:translate(-50%,-50%) scale(20)}84%{opacity:1;transform:translate(-50%,-50%) scale(95)}100%{opacity:1;transform:translate(-50%,-50%) scale(460);box-shadow:0 0 110px #fffb}}@media(prefers-reduced-motion:reduce){#dianjing-return-transition{transition:none!important}html.dianjing-returning body>*{animation-duration:.01ms!important}}</style><script id="dianjing-return-script">(function(){var clean=function(){document.querySelectorAll('#dianjing-return-transition').forEach(function(node){node.remove()});document.documentElement.classList.remove('dianjing-returning');window.__dianjingReturning=false};addEventListener('pageshow',clean);window.__DIANJING_RETURN__=function(e){e.preventDefault();if(window.__dianjingReturning)return false;window.__dianjingReturning=true;var target=new URL(${JSON.stringify(returnUrl)},location.href);target.searchParams.set('returningFrom','shadow');var navigated=false;var go=function(){if(navigated)return;navigated=true;location.assign(target.href)};if(matchMedia('(prefers-reduced-motion: reduce)').matches){go();return false}var o=document.createElement('div');o.id='dianjing-return-transition';o.innerHTML='<i></i>';document.body.appendChild(o);document.documentElement.classList.add('dianjing-returning');var bloomStarted=false;var beginBloom=function(){if(bloomStarted)return;bloomStarted=true;o.classList.add('blooming');var light=o.querySelector('i');light.addEventListener('animationend',go,{once:true});setTimeout(go,2650)};o.addEventListener('transitionend',function(event){if(event.target===o&&event.propertyName==='opacity')beginBloom()},{once:true});o.getBoundingClientRect();requestAnimationFrame(function(){requestAnimationFrame(function(){o.classList.add('closing')})});setTimeout(beginBloom,1950);return false}})()</script>`;
  const criticalPaint = `<style id="dianjing-critical-paint">:root{color-scheme:dark;background:#020202}html,body{min-height:100%;margin:0;background:#020202}</style>`;
  let output = html;
  output = output.replace(/<style id="dianjing-return-(?:motion|tuning|tuning-v2|tuning-v3)">[\s\S]*?<\/style>/gi, "").replace(/<script id="dianjing-return-(?:script|tuning-script|tuning-script-v2|tuning-script-v3)">[\s\S]*?<\/script>/gi, "").replace(/<style id="dianjing-critical-paint">[\s\S]*?<\/style>/gi, "");
  output = output.replace(/<head([^>]*)>/i, `<head$1>${criticalPaint}`);
  if (output.includes('id="dianjing-return"')) output = output.replace(/<a id="dianjing-return"[\s\S]*?<\/a>/i, control.match(/<a[\s\S]*?<\/a>/i)?.[0] || control);
  else output = output.replace(/<body([^>]*)>/i, `<body$1>${control}`);
  output = output.replace(/<\/body>/i, `${returnMotionUnified}</body>`);
  if (!output.includes('id="dianjing-entrance-reveal"')) output = output.replace(/<body([^>]*)>/i, `<body$1>${reveal}`);
  if (output.includes('id="dianjing-world-arrive"')) output = output.replace(/<style id="dianjing-world-arrive">[\s\S]*?<\/style>/i, revealArrival);
  else output = output.replace(/<body([^>]*)>/i, `<body$1>${revealArrival}`);
  if (output.includes('id="dianjing-critical-entrance"')) output = output.replace(/<style id="dianjing-critical-entrance">[\s\S]*?<\/style>/i, criticalStyle);
  else output = output.replace(/<head([^>]*)>/i, `<head$1>${criticalStyle}`);
  if (output.includes('id="dianjing-critical-script"')) output = output.replace(/<script id="dianjing-critical-script">[\s\S]*?<\/script>/i, criticalScript);
  else output = output.replace(/<head([^>]*)>/i, `<head$1>${criticalScript}`);
  return output;
}
function scopeGeneratedShadowText(value) {
  if (!publicBasePath) return value;
  return value.replace(/(["'])\/generated\//g, `$1${publicBasePath}/generated/`);
}
function shadowMasterHtml() {
  return injectDianjingReturn(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="theme-color" content="#130b08" />
  <title>\u5178\u7C4D\u76AE\u5F71\u620F</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <main class="shell">
    <section class="player">
      <header>
        <div><p id="era"></p><h1 id="title"></h1></div>
        <span id="chapter"></span>
      </header>
      <div class="stage-shell">
        <div class="stage" id="stage" data-scene="0">
          <div class="camera" id="camera">
            <img class="backdrop world" id="world" alt="\u76AE\u5F71\u620F\u821E\u53F0\u80CC\u666F" />
            <img class="stage-layer layer-far" id="worldFar" alt="" aria-hidden="true" />
            <img class="stage-layer layer-mid" id="worldMid" alt="" aria-hidden="true" />
            <div class="paper-texture"></div>
            <div class="sun"></div><div class="moon"></div>
            <div class="cloud c1"></div><div class="cloud c2"></div>
            <div class="dust d1"></div><div class="dust d2"></div><div class="dust d3"></div>
            <div class="light-pool backlight" id="backlight"></div>
            <div class="scenic-depth far"></div>
            <div class="particles" id="particles"></div>
            <div class="prop-layer" id="propLayer"></div>
            <div class="actor-layer" id="actorLayer"></div>
            <img class="stage-layer layer-foreground" id="worldForeground" alt="" aria-hidden="true" />
            <div class="fx-layer" id="fxLayer"></div>
            <div class="scenic-depth near"></div>
          </div>
          <div class="caption" id="caption">
            <small id="kicker"></small>
            <blockquote id="plain" aria-label="\u767D\u8BDD\u53F0\u8BCD"></blockquote>
            <p class="source-citation"><span id="sourceLabel">\u539F\u6587</span><cite id="source"></cite></p>
          </div>
          <div class="transition" id="transition"><i></i></div>
          <div class="opening" id="opening"><small id="openingEra"></small><strong id="openingTitle"></strong></div>
          <div class="ending" id="ending"><small>\u5C3E\u58F0</small><strong id="endingText"></strong><button id="replay">\u518D\u770B\u4E00\u904D</button></div>
          <div class="frame"></div>
        </div>
      </div>
      <footer class="controls">
        <button id="play" aria-label="\u64AD\u653E\u6216\u6682\u505C"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7Z"/></svg><span>\u64AD\u653E</span></button>
        <div class="timeline" id="timeline"><i id="progress"></i></div>
        <time id="time"></time>
        <button id="sound" aria-label="\u5F00\u542F\u6216\u5173\u95ED\u6570\u5B57\u9523\u9F13">\u9523\u9F13\uFF1A\u5173</button>
      </footer>
    </section>
    <nav class="chapters" id="nav"></nav>
  </main>
  <script src="./script.js"></script>
</body>
</html>`);
}
async function shadowMasterStyles() {
  const inherited = await readFile2(shouzhudaituMasterStylesPath, "utf8");
  return `${inherited}

/* \u6570\u636E\u9A71\u52A8\u6BCD\u7248\u9002\u914D\uFF1A\u821E\u53F0\u3001\u6392\u7248\u548C\u64AD\u653E\u6846\u67B6\u76F4\u63A5\u7EE7\u627F\u300A\u5B88\u682A\u5F85\u5154\u300B\u3002 */
.camera{position:absolute!important;z-index:0!important;inset:-2%!important;width:104%;height:104%;transform-origin:50% 55%;will-change:transform}
.camera .world{position:absolute;inset:0;width:100%;height:100%}
.camera .world,.camera .stage-layer{filter:sepia(.32) saturate(1.12) brightness(.86) contrast(1.08)}
.camera .world.is-layered{opacity:0}.camera .stage-layer{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;opacity:0;transition:opacity .35s ease}.camera .stage-layer.is-active{opacity:1}.camera .layer-far{z-index:1;transform:none}.camera .layer-mid{z-index:5;transform:none}.camera .layer-foreground{z-index:14;transform:none}
.camera .actor-layer,.camera .prop-layer,.camera .fx-layer{position:absolute;inset:0}
.camera .actor-layer{z-index:12}.camera .prop-layer{z-index:7}.camera .fx-layer{z-index:18;overflow:hidden;pointer-events:none}
.scenic-depth{position:absolute;inset:0;pointer-events:none}.scenic-depth.far{z-index:2;background:linear-gradient(180deg,rgba(255,224,165,.06),transparent 46%)}.scenic-depth.near{z-index:19;background:linear-gradient(90deg,rgba(30,9,5,.3),transparent 8% 92%,rgba(30,9,5,.3))}
.image-puppet{z-index:12}.image-puppet .name{display:none!important}.story-prop b{display:none!important}
.caption.switch{opacity:0;transform:translateY(8px)}
.caption .source-citation{display:flex;align-items:flex-start;gap:8px}.caption .source-citation span{flex:0 0 auto;padding:1px 5px;border:1px solid rgba(193,165,115,.28);color:rgba(193,165,115,.72);font:9px/1.35 system-ui;letter-spacing:.08em}.caption .source-citation cite{font-style:normal;color:inherit}
.controls #sound{display:flex;white-space:nowrap}.controls button svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.5}
.chapters{grid-template-columns:repeat(var(--chapter-count,6),minmax(108px,1fr))}.chapters button{min-width:0}.chapters button b{font:10px/1 system-ui;color:#9e382d;margin-right:8px}.chapters button span{font-size:11px;letter-spacing:.08em}
.light-pool{pointer-events:none}.stage[data-effect="impact"]{animation:masterShake .38s ease-out}.stage[data-effect="wind"] .cloud{animation:cloud 9s linear infinite alternate}.stage[data-effect="rain"] .particles{background:repeating-linear-gradient(104deg,transparent 0 40px,#d6e3dd44 41px 43px,transparent 44px 70px);animation:masterRain .8s linear infinite}
@keyframes masterShake{30%{transform:translateX(-7px)}60%{transform:translateX(5px)}}@keyframes masterRain{to{background-position:50px 100px}}
@media(max-width:720px){.caption{width:78%}.chapters{grid-template-columns:none}}
`;
}
function safeScriptJson(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
async function compiledShadowMasterScript(blueprint, roleAssets, settingAssets, propAssets, puppetManifests, stageLayers = {}) {
  const runtime = await readFile2(shadowRuntimeMasterPath, "utf8");
  if (blueprint.scenes.some((scene) => scene.tracks.length < 1 || scene.performance.phrases.some((phrase) => phrase.actionId !== "direct-joint-track"))) throw new Error("\u76AE\u5F71\u64AD\u653E\u5668\u53EA\u63A5\u53D7\u5DF2\u660E\u786E\u5199\u597D\u7684\u9010\u5173\u8282\u52A8\u4F5C\uFF0C\u4E0D\u518D\u63A5\u53D7\u52A8\u4F5C\u5E93\u540D\u79F0");
  return `const DATA=${safeScriptJson({ ...blueprint, roleAssets, settingAssets, propAssets, puppetManifests, stageLayers, skeletonWorkflowVersion: SKELETON_WORKFLOW_VERSION })};
${runtime}`;
}
function stableShadowStoryId(story) {
  return createHash2("sha256").update([story.query, story.title, story.source].join("\0")).digest("hex").slice(0, 16);
}
async function readShadowRegistry() {
  try {
    const registry = JSON.parse(await readFile2(shadowRegistryPath, "utf8"));
    if (registry.schemaVersion === 1 && registry.stories && registry.aliases) return registry;
  } catch {
  }
  return { schemaVersion: 1, stories: {}, aliases: {} };
}
function registerShadowExperience(story, cacheKey, target) {
  const storyId = stableShadowStoryId(story);
  const task = shadowRegistryQueue.then(async () => {
    const registry = await readShadowRegistry();
    const previous = registry.stories[storyId];
    const versions = Array.from(/* @__PURE__ */ new Set([...previous?.versions || [], cacheKey]));
    registry.stories[storyId] = {
      query: story.query,
      title: story.title,
      source: story.source,
      latest: target,
      versions,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    versions.forEach((version) => {
      registry.aliases[version] = storyId;
    });
    await mkdir2(shadowCacheDirectory, { recursive: true });
    await writeFile2(shadowRegistryPath, JSON.stringify(registry, null, 2), "utf8");
    return publicPath(`/shadow/story/${storyId}/`);
  });
  shadowRegistryQueue = task.then(() => void 0, () => void 0);
  return task;
}
async function resolveStableShadowExperience(storyId) {
  const registry = await readShadowRegistry();
  return registry.stories[storyId];
}
async function resolveShadowVersionAlias(cacheKey) {
  const registry = await readShadowRegistry();
  const storyId = registry.aliases[cacheKey];
  return storyId ? publicPath(`/shadow/story/${storyId}/`) : void 0;
}
function isCurrentShadowBlueprint(blueprint) {
  if (!Array.isArray(blueprint.scenes) || blueprint.scenes.length < 3) return false;
  const acts = blueprint.scenes.map((scene) => scene.act);
  if (acts[0] !== "prologue" || acts.at(-1) !== "epilogue") return false;
  if (!acts.includes("prologue") || !acts.includes("main") || !acts.includes("epilogue")) return false;
  let phase = 0;
  for (const act of acts) {
    const next = act === "prologue" ? 0 : act === "main" ? 1 : act === "epilogue" ? 2 : -1;
    if (next < phase || next < 0) return false;
    phase = next;
  }
  return blueprint.scenes.every(
    (scene) => scene.duration >= 3600 && scene.duration <= 16e3 && Array.isArray(scene.tracks) && scene.tracks.length > 0 && Array.isArray(scene.performance?.phrases) && scene.performance.phrases.length >= 1 && scene.performance.phrases.length <= 2 && scene.performance.phrases.every((phrase) => phrase.actionId === "direct-joint-track")
  );
}
async function resolveReusableShadowExperience(story) {
  const registry = await readShadowRegistry();
  const normalizeTitle = (value) => value.replace(/[《》〈〉“”‘’：:，,。.!！?？\s]/g, "").toLowerCase();
  const query = normalizeTitle(story.query);
  const title = normalizeTitle(story.title);
  const source = normalizeTitle(story.source);
  const exact = registry.stories[stableShadowStoryId(story)];
  const candidates = [
    ...exact ? [exact] : [],
    ...Object.values(registry.stories).filter((entry) => {
      const entryQuery = normalizeTitle(entry.query);
      const entryTitle = normalizeTitle(entry.title);
      const entrySource = normalizeTitle(entry.source);
      const sameWork = Boolean(title && entryTitle && (title.includes(entryTitle) || entryTitle.includes(title))) || Boolean(query && entryQuery && (query.includes(entryQuery) || entryQuery.includes(query)));
      const compatibleSource = !source || !entrySource || source.includes(entrySource) || entrySource.includes(source);
      return sameWork && compatibleSource;
    }).sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))
  ];
  for (const entry of candidates) {
    const match = entry.latest.match(/^\/generated-shadowplays\/([a-f0-9]{24})\/index\.html$/);
    if (!match) continue;
    const cacheKey = match[1];
    try {
      const [cached, template, blueprint] = await Promise.all([
        readFile2(join2(shadowCacheDirectory, `${cacheKey}.json`), "utf8").then((value) => JSON.parse(value)),
        readFile2(join2(generatedShadowPlayDirectory, cacheKey, "theatre-template.json"), "utf8").then((value) => JSON.parse(value)),
        readFile2(join2(shadowCacheDirectory, `${cacheKey}.blueprint.json`), "utf8").then((value) => JSON.parse(value)),
        access2(join2(generatedShadowPlayDirectory, cacheKey, "index.html"))
      ]);
      if (template.id !== shadowTemplateId || !isCurrentShadowBlueprint(blueprint)) continue;
      return { cacheKey, target: entry.latest, cached, currentTemplate: true };
    } catch {
    }
  }
  return void 0;
}
async function writeStandaloneShadowPlay(cacheKey, blueprint, roleAssets, settingAssets, propAssets, puppetManifests, skinAudits, rigAudits = {}, directorIntegrityAudit, stageLayers = {}, propAudits = {}) {
  blueprint = upgradeShadowPerformance(blueprint);
  const directory = join2(generatedShadowPlayDirectory, cacheKey);
  await mkdir2(directory, { recursive: true });
  const motionContract = createMotionContract(blueprint, puppetManifests);
  const stageManifest = createStageManifest(blueprint.settings, settingAssets, stageLayers);
  const [inheritedStyles, runtimeScript] = await Promise.all([
    shadowMasterStyles(),
    compiledShadowMasterScript(blueprint, roleAssets, settingAssets, propAssets, puppetManifests, stageLayers)
  ]);
  await Promise.all([
    writeFile2(join2(directory, "index.html"), shadowMasterHtml(), "utf8"),
    writeFile2(join2(directory, "styles.css"), inheritedStyles, "utf8"),
    writeFile2(join2(directory, "script.js"), runtimeScript, "utf8"),
    writeFile2(join2(directory, "blueprint.json"), JSON.stringify(blueprint, null, 2), "utf8"),
    writeFile2(join2(directory, "art-direction.json"), JSON.stringify({ artDirection: blueprint.artDirection, roles: blueprint.roles, settings: blueprint.settings }, null, 2), "utf8"),
    writeFile2(join2(directory, "action-storyboard.json"), JSON.stringify(blueprint.scenes.map(({ title, beats, performance, tracks, propTracks }) => ({ title, beats, performance, tracks, propTracks })), null, 2), "utf8"),
    writeFile2(join2(directory, "action-direction.json"), JSON.stringify({ schemaVersion: "4.0.0", ownership: "luna-writes-explicit-joint-tracks-per-scene", policy: "\u9010\u5E55\u5E76\u53D1\u751F\u6210\u76F4\u63A5\u5173\u8282\u8F68\u8FF9\uFF1B\u64AD\u653E\u5668\u4E0D\u731C\u6F14\u5458\u3001\u4E0D\u5957\u52A8\u4F5C\u5E93\u3001\u4E0D\u81EA\u52A8\u8865\u8098\u819D\u3002\u6BCF\u5E55\u4EE5\u4E00\u4E2A\u4E3B\u52A8\u4F5C\u548C\u81F3\u591A\u4E00\u4E2A\u53CD\u5E94\u52A8\u4F5C\u5B8C\u6210\u9884\u5907\u3001\u53D1\u529B\u3001\u505C\u987F\u3001\u6536\u52BF\uFF1B\u65F6\u957F\u6309\u5267\u60C5\u51B3\u5B9A\uFF0C7 \u79D2\u53EA\u4F5C\u53C2\u8003\u3002", scenes: blueprint.scenes.map(({ title, duration, performance, tracks, propTracks }) => ({ title, duration, intent: performance.intent, stagePicture: performance.stagePicture, cues: performance.phrases, tracks, propTracks })) }, null, 2), "utf8"),
    writeFile2(join2(directory, "performance-score.json"), JSON.stringify({ heritage: blueprint.heritage, scenes: blueprint.scenes.map(({ title, duration, performance }) => ({ title, duration, performance })) }, null, 2), "utf8"),
    writeFile2(join2(directory, "stage-effects.json"), JSON.stringify(blueprint.scenes.map(({ title, camera, lighting, transition, stageEffects }) => ({ title, camera, lighting, transition, stageEffects })), null, 2), "utf8"),
    writeFile2(join2(directory, "asset-audits.json"), JSON.stringify(skinAudits, null, 2), "utf8"),
    writeFile2(join2(directory, "rig-audits.json"), JSON.stringify(rigAudits, null, 2), "utf8"),
    writeFile2(join2(directory, "puppet-manifests.json"), JSON.stringify({ schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION, roles: puppetManifests }, null, 2), "utf8"),
    writeFile2(join2(directory, "rig-contract-audits.json"), JSON.stringify(Object.fromEntries(Object.entries(puppetManifests).map(([id, manifest]) => [id, validatePuppetManifest(manifest)])), null, 2), "utf8"),
    writeFile2(join2(directory, "skeleton-generation-guide.json"), JSON.stringify({ schemaVersion: "1.0.0", workflowVersion: SKELETON_WORKFLOW_VERSION, guide: SKELETON_GENERATION_GUIDE, requiredArtifacts: ["manifest", "rig-reference", "three-pose-test", "contract-audit"] }, null, 2), "utf8"),
    writeFile2(join2(directory, "motion-contract.json"), JSON.stringify(motionContract, null, 2), "utf8"),
    writeFile2(join2(directory, "stage-manifest.json"), JSON.stringify(stageManifest, null, 2), "utf8"),
    writeFile2(join2(directory, "stage-audits.json"), JSON.stringify(Object.fromEntries(Object.entries(stageLayers).map(([id, bundle]) => [id, { structural: bundle.audit, visual: bundle.visualAudit }])), null, 2), "utf8"),
    writeFile2(join2(directory, "prop-audits.json"), JSON.stringify(propAudits, null, 2), "utf8"),
    writeFile2(join2(directory, "style-pack.json"), JSON.stringify(HUAXIAN_STYLE_PACK, null, 2), "utf8"),
    writeFile2(join2(directory, "workflow-manifest.json"), JSON.stringify({ schemaVersion: "1.0.0", id: SKELETON_WORKFLOW_ID, version: SKELETON_WORKFLOW_VERSION, cacheKey, reasoningModel: DIANJING_REASONING_MODEL, imageModel: process.env.DIANJING_IMAGE_MODEL?.trim() || "gpt-image-2", actionOwnership: "parallel-luna-explicit-joint-choreography", actionFallback: "disabled-for-new-generation", qualityPolicy: { fallback: "disabled", sourceAuthority: "\u7EDF\u4E00\u539F\u5178\u8BC6\u522B\u8FD4\u56DE\u7684 sourceResolution.canonicalText \u8D1F\u8D23\u5B8C\u6574\u76F8\u5173\u539F\u6587\u4E0E\u786C\u4E8B\u5B9E\uFF1BnarrativeSpine \u8D1F\u8D23\u786E\u4FDD\u524D\u60C5\u3001\u6B63\u620F\u3001\u5C3E\u58F0\u4E09\u6BB5\u9F50\u5168\uFF1BselectedFocusExcerpt \u4E0D\u5F97\u5F53\u6210\u5168\u5267\u8FB9\u754C\u3002", failedAsset: "prompt-repair-only", skeletonAuthority: "\u5E38\u89C4\u89D2\u8272\u76F4\u63A5\u9009\u62E9\u9884\u5236 SVG \u5206\u7C7B\u9AA8\u67B6\uFF1B\u4EC5\u5176\u4ED6/\u5947\u7279\u52A8\u7269\u6216\u660E\u786E\u6539\u53D8\u5173\u8282\u62D3\u6251\u7684\u7279\u6B8A\u8EAB\u4F53\u4EBA\u7269\u8C03\u7528 gpt-5.6-luna \u751F\u6210\u7279\u6B8A SVG\u3002\u56FE\u7247\u6A21\u578B\u4E0D\u53C2\u4E0E\u9AA8\u67B6\u751F\u6210\u3002", skinReferenceOrder: ["selected-prebuilt-category-or-exceptional-rig-only"], stageReferenceOrder: ["story-specific-prompt-only"], propReferenceOrder: ["story-specific-prompt-only"], geometryAuthority: "\u5F53\u524D\u89D2\u8272\u6700\u7EC8 SVG \u9AA8\u67B6\u662F\u552F\u4E00\u51E0\u4F55\u771F\u503C\uFF1B\u76AE\u6599\u53EA\u8D1F\u8D23\u89D2\u8272\u8EAB\u4EFD\u3001\u51A0\u5E3D\u3001\u8896\u578B\u3001\u8863\u6446\u3001\u8138\u8C31\u3001\u96D5\u82B1\u548C\u914D\u8272\uFF0C\u4E0D\u5F97\u79FB\u52A8\u5173\u8282\u3002", motionAuthority: "\u52A8\u4F5C\u6A21\u578B\u9010\u5E55\u76F4\u63A5\u8F93\u51FA actorRoleId\u3001joint\u3001propId \u548C 0\u20141 \u5B8C\u6574\u8F68\u8FF9\uFF1B\u64AD\u653E\u5668\u53EA\u6267\u884C\uFF0C\u4E0D\u518D\u63A8\u65AD\u3002", motionTiming: "\u9884\u5907\u2014\u53D1\u529B\u2014\u505C\u987F\u2014\u6536\u52BF\uFF1B7 \u79D2\u4EC5\u4F5C\u53C2\u8003\uFF0C\u65F6\u957F\u6309\u5267\u60C5\u52A8\u4F5C\u590D\u6742\u5EA6\u51B3\u5B9A\u3002", rejectedReferenceReuse: "\u5931\u8D25\u5019\u9009\u53EA\u7528\u4E8E\u6587\u5B57\u8FD4\u4FEE\uFF0C\u4E0D\u4F5C\u4E3A\u4EBA\u7269\u3001\u80CC\u666F\u6216\u9053\u5177\u57AB\u56FE\u3002" }, stages: ["read-complete-canonical-text-from-source-resolution", "lock-prologue-main-epilogue-narrative-spine", "single-call-story-director-and-presence", "deterministic-story-arc-and-citation-audit", "role-shape-brief", "select-prebuilt-svg-rig-category", "exception-detection-other-animal-or-special-body", "exceptional-luna-svg-rig-only-when-needed", "rig-contract-audit", "rig-reference-render", "pre-skin-three-pose-test", "single-rig-reference-skin-edit", "skin-generation", "deterministic-mask", "post-skin-three-pose-test", "skin-and-rig-audit", "stage-prompt-generation", "stage-visual-repair", "stage-composite", "stage-layer-split", "stage-layer-audit", "prop-prompt-generation", "prop-visual-repair", "parallel-per-scene-direct-joint-choreography", "explicit-actor-joint-prop-gate", "readable-pose-holds", "click-to-replay-same-tracks", "motion-contract", "manifest-driven-runtime", "standalone-player"] }, null, 2), "utf8"),
    ...directorIntegrityAudit ? [writeFile2(join2(directory, "director-integrity.json"), JSON.stringify(directorIntegrityAudit, null, 2), "utf8")] : [],
    writeFile2(join2(directory, "theatre-template.json"), JSON.stringify({ id: shadowTemplateId, inheritedFrom: "shouzhudaitu-shadowplay", heritageReference: blueprint.heritage, inherited: ["shell", "stage-frame", "typography", "caption", "environment-motion", "transition", "timeline", "chapters", "pointer-parallax", "playback-lifecycle", "exact-svg-clip-paths", "prebuilt-category-joint-pivots", "exceptional-rig-only-for-other-animal-or-missing-limb", "canonical-text-before-director", "parallel-direct-joint-choreography", "explicit-actor-selection", "explicit-limb-selection", "explicit-prop-binding", "prepare-act-hold-recover", "story-specific-duration", "narration-led-performance", "click-to-replay-same-tracks", "true-parent-child-limb-hierarchy", "hand-carried-prop-kinematics", "layered-percussion-synthesis", "audio-only-percussion-no-visual-pulse", "entrance-exit-grammar", "crowd-aware-stage-composition", "unclipped-prop-joint-layer", "key-prop-emphasis"] }, null, 2), "utf8")
  ]);
  return `/generated-shadowplays/${cacheKey}/index.html`;
}
async function upgradeGeneratedShadowPlay(cacheKey) {
  const directory = join2(generatedShadowPlayDirectory, cacheKey);
  try {
    const template = JSON.parse(await readFile2(join2(directory, "theatre-template.json"), "utf8"));
    if (template.id === shadowTemplateId) return;
  } catch {
  }
  const [blueprint, script, skinAudits] = await Promise.all([
    readFile2(join2(shadowCacheDirectory, `${cacheKey}.blueprint.json`), "utf8").then((value) => JSON.parse(value)),
    readFile2(join2(directory, "script.js"), "utf8"),
    readFile2(join2(directory, "asset-audits.json"), "utf8").then((value) => JSON.parse(value))
  ]);
  const prefix = "const DATA=", dataStart = script.indexOf(prefix), boundary = script.indexOf(";\n", dataStart);
  if (dataStart < 0 || boundary < dataStart + prefix.length) throw new Error("\u65E7\u76AE\u5F71\u9875\u7F3A\u5C11\u53EF\u8FC1\u79FB\u7684\u6570\u636E\u5305");
  const data = JSON.parse(script.slice(dataStart + prefix.length, boundary));
  const upgraded = upgradeShadowPerformance(blueprint);
  const puppetManifests = data.puppetManifests || createLegacyPuppetManifests(upgraded.roles);
  await Promise.all([
    writeStandaloneShadowPlay(cacheKey, upgraded, data.roleAssets, data.settingAssets, data.propAssets, puppetManifests, skinAudits),
    writeFile2(join2(shadowCacheDirectory, `${cacheKey}.blueprint.json`), JSON.stringify(upgraded), "utf8")
  ]);
}
function shadowAssetFileName(url) {
  const path = url.split(/[?#]/)[0] || "";
  return decodeURIComponent(path.split("/").filter(Boolean).at(-1) || "asset");
}
function shadowProgressCounts(arrivals, kind) {
  return arrivals.filter((arrival) => arrival.kind === kind).length;
}
function createShadowAssetProgressTracker(cacheKey, report) {
  const directory = join2(generatedShadowPlayDirectory, cacheKey);
  const manifestPath = join2(directory, "asset-arrivals.json");
  const manifestUrl = publicPath(`/generated-shadowplays/${cacheKey}/asset-arrivals.json`);
  let writeQueue = Promise.resolve();
  let progress = {
    schemaVersion: "1.0.0",
    stage: "planning",
    message: "\u6B63\u5728\u8BFB\u53D6\u539F\u5178\u5E76\u7F16\u6392\u76AE\u5F71\u7D20\u6750",
    roles: { completed: 0, total: 0 },
    backgrounds: { completed: 0, total: 0 },
    props: { completed: 0, total: 0 },
    motion: { completed: 0, total: 0 },
    arrivals: [],
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    manifestUrl
  };
  const publish = async () => {
    progress = {
      ...progress,
      roles: { ...progress.roles, completed: shadowProgressCounts(progress.arrivals, "role") },
      backgrounds: { ...progress.backgrounds, completed: shadowProgressCounts(progress.arrivals, "background") },
      props: { ...progress.props, completed: shadowProgressCounts(progress.arrivals, "prop") },
      motion: { ...progress.motion, completed: shadowProgressCounts(progress.arrivals, "motion") },
      arrivals: [...progress.arrivals],
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const snapshot = JSON.parse(JSON.stringify(progress));
    writeQueue = writeQueue.then(async () => {
      await mkdir2(directory, { recursive: true });
      await writeFile2(manifestPath, JSON.stringify(snapshot, null, 2), "utf8");
    });
    await writeQueue;
    report?.(snapshot);
  };
  return {
    async start() {
      await publish();
    },
    async setTotals(roles, backgrounds, props) {
      progress = { ...progress, stage: "rigging", message: "\u89D2\u8272\u9AA8\u67B6\u5DF2\u786E\u5B9A\uFF0C\u6B63\u5728\u751F\u6210\u5E76\u9A8C\u6536\u7D20\u6750", roles: { ...progress.roles, total: roles }, backgrounds: { ...progress.backgrounds, total: backgrounds }, props: { ...progress.props, total: props }, motion: { ...progress.motion, total: 1 } };
      await publish();
    },
    async setStage(stage, message) {
      progress = { ...progress, stage, message };
      await publish();
    },
    async arrive(arrival) {
      if (progress.arrivals.some((item) => item.id === arrival.id)) return;
      progress = { ...progress, stage: "generating", message: `${arrival.label}\u5DF2\u7ECF\u62B5\u8FBE`, arrivals: [...progress.arrivals, { ...arrival, arrivedAt: (/* @__PURE__ */ new Date()).toISOString() }] };
      await publish();
    },
    async complete(experienceUrl) {
      progress = { ...progress, stage: "complete", message: "\u5168\u90E8\u76AE\u5F71\u7D20\u6750\u5DF2\u7ECF\u88C5\u914D\u5B8C\u6210", experienceUrl };
      await publish();
    }
  };
}
async function cachedShadowAssetProgress(cacheKey, cached, experienceUrl) {
  const directory = join2(generatedShadowPlayDirectory, cacheKey);
  const manifestPath = join2(directory, "asset-arrivals.json");
  try {
    const saved = JSON.parse(await readFile2(manifestPath, "utf8"));
    if (saved.schemaVersion === "1.0.0" && Array.isArray(saved.arrivals)) return { ...saved, stage: "complete", message: "\u771F\u5B9E\u7D20\u6750\u6E05\u5355\u5DF2\u4ECE\u751F\u6210\u5B58\u6863\u8BFB\u53D6", experienceUrl, manifestUrl: publicPath(`/generated-shadowplays/${cacheKey}/asset-arrivals.json`), updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  } catch {
  }
  try {
    const [blueprint, script] = await Promise.all([
      readFile2(join2(shadowCacheDirectory, `${cacheKey}.blueprint.json`), "utf8").then((value) => JSON.parse(value)),
      readFile2(join2(directory, "script.js"), "utf8")
    ]);
    const prefix = "const DATA=", dataStart = script.indexOf(prefix), boundary = script.indexOf(";\n", dataStart);
    if (dataStart < 0 || boundary < dataStart + prefix.length) return void 0;
    const data = JSON.parse(script.slice(dataStart + prefix.length, boundary));
    const candidates = [];
    for (const role of blueprint.roles.filter((item) => item.id !== "narrator" && !/旁白/.test(item.name))) {
      const previewUrl = data.roleAssets?.[role.id] || cached.roles.find((item) => item.id === role.id)?.skinUrl;
      if (previewUrl) candidates.push({ id: `role:${role.id}`, kind: "role", label: role.name, fileName: shadowAssetFileName(previewUrl), previewUrl, origin: "generated-cache", localPath: join2(shadowAssetDirectory, shadowAssetFileName(previewUrl)) });
    }
    for (const setting of blueprint.settings) {
      const previewUrl = data.settingAssets?.[setting.id];
      if (previewUrl) candidates.push({ id: `background:${setting.id}`, kind: "background", label: setting.name, fileName: shadowAssetFileName(previewUrl), previewUrl, origin: "generated-cache", localPath: join2(shadowAssetDirectory, shadowAssetFileName(previewUrl)) });
    }
    for (const prop of blueprint.props) {
      const previewUrl = data.propAssets?.[prop.id];
      if (previewUrl) candidates.push({ id: `prop:${prop.id}`, kind: "prop", label: prop.name, fileName: shadowAssetFileName(previewUrl), previewUrl, origin: "generated-cache", localPath: join2(shadowAssetDirectory, shadowAssetFileName(previewUrl)) });
    }
    candidates.push({ id: "motion:whole-play", kind: "motion", label: `${blueprint.scenes.length}\u5E55\u52A8\u4F5C\u5DF2\u7F16\u6392`, fileName: "action-direction.json", origin: "generated-cache", localPath: join2(directory, "action-direction.json") });
    const arrivals = (await Promise.all(candidates.map(async ({ localPath, ...candidate }) => {
      try {
        await stat(localPath);
        return { ...candidate, arrivedAt: (/* @__PURE__ */ new Date()).toISOString() };
      } catch {
        return void 0;
      }
    }))).filter((arrival) => Boolean(arrival));
    const progress = {
      schemaVersion: "1.0.0",
      stage: "complete",
      message: "\u771F\u5B9E\u7D20\u6750\u6E05\u5355\u5DF2\u4ECE\u751F\u6210\u5B58\u6863\u8BFB\u53D6",
      roles: { completed: shadowProgressCounts(arrivals, "role"), total: blueprint.roles.filter((item) => item.id !== "narrator" && !/旁白/.test(item.name)).length },
      backgrounds: { completed: shadowProgressCounts(arrivals, "background"), total: blueprint.settings.length },
      props: { completed: shadowProgressCounts(arrivals, "prop"), total: blueprint.props.length },
      motion: { completed: shadowProgressCounts(arrivals, "motion"), total: 1 },
      arrivals,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      manifestUrl: publicPath(`/generated-shadowplays/${cacheKey}/asset-arrivals.json`),
      experienceUrl
    };
    await writeFile2(manifestPath, JSON.stringify(progress, null, 2), "utf8");
    return progress;
  } catch {
    return void 0;
  }
}
async function generateShadowPlay(story, reportProgress) {
  const cacheKey = createHash2("sha256").update(JSON.stringify({ version: 17, workflow: SKELETON_WORKFLOW_ID, reasoningModel: DIANJING_REASONING_MODEL, actionTemplate: shadowTemplateId, story })).digest("hex").slice(0, 24);
  const cachePath = join2(shadowCacheDirectory, `${cacheKey}.json`);
  const blueprintPath = join2(shadowCacheDirectory, `${cacheKey}.blueprint.json`);
  const directorPath = join2(shadowCacheDirectory, `${cacheKey}.director.json`);
  try {
    const [cached, blueprint, template] = await Promise.all([
      readFile2(cachePath, "utf8").then((value) => JSON.parse(value)),
      readFile2(blueprintPath, "utf8").then((value) => JSON.parse(value)),
      readFile2(join2(generatedShadowPlayDirectory, cacheKey, "theatre-template.json"), "utf8").then((value) => JSON.parse(value))
    ]);
    if (cached.experienceUrl) {
      if (template.id !== shadowTemplateId || !isCurrentShadowBlueprint(blueprint)) throw new Error("cached shadow contract is obsolete");
      const target = `/generated-shadowplays/${cacheKey}/index.html`;
      const generatedDirectory = join2(generatedShadowPlayDirectory, cacheKey);
      await access2(join2(generatedDirectory, "index.html"));
      await upgradeGeneratedShadowPlay(cacheKey);
      const experienceUrl = await registerShadowExperience(story, cacheKey, target);
      const progress = await cachedShadowAssetProgress(cacheKey, cached, experienceUrl);
      if (progress) reportProgress?.(progress);
      return { ...cached, experienceUrl, cached: true };
    }
  } catch {
  }
  const reusable = await resolveReusableShadowExperience(story);
  if (reusable) {
    if (reusable.currentTemplate) await upgradeGeneratedShadowPlay(reusable.cacheKey);
    const experienceUrl = await registerShadowExperience(story, reusable.cacheKey, reusable.target);
    const progress = await cachedShadowAssetProgress(reusable.cacheKey, reusable.cached, experienceUrl);
    if (progress) reportProgress?.(progress);
    return { ...reusable.cached, query: story.query, title: story.title, source: story.source, experienceUrl, cached: true };
  }
  const running = shadowJobs.get(cacheKey);
  if (running) return running;
  const job = (async () => {
    await mkdir2(shadowCacheDirectory, { recursive: true });
    const progress = createShadowAssetProgressTracker(cacheKey, reportProgress);
    await progress.start();
    let blueprint;
    let blueprintCached = true;
    try {
      blueprint = JSON.parse(await readFile2(blueprintPath, "utf8"));
      if (!isCurrentShadowBlueprint(blueprint)) throw new Error("cached blueprint contract is obsolete");
    } catch {
      blueprintCached = false;
      blueprint = await compileShadowBlueprint(story, directorPath);
      await writeFile2(blueprintPath, JSON.stringify(blueprint), "utf8");
    }
    blueprint = upgradeShadowPerformance(blueprint);
    await writeFile2(blueprintPath, JSON.stringify(blueprint), "utf8");
    const visibleRoles = blueprint.roles.filter((role) => role.id !== "narrator" && !/旁白/.test(role.name));
    await progress.setTotals(visibleRoles.length, blueprint.settings.length, blueprint.props.length);
    const actionDirectionPath = join2(generatedShadowPlayDirectory, cacheKey, "action-direction.json");
    await writeFile2(actionDirectionPath, JSON.stringify({ schemaVersion: "4.0.0", ownership: "luna-writes-explicit-joint-tracks-per-scene", policy: "\u9010\u5E55\u5E76\u53D1\u751F\u6210\u76F4\u63A5\u5173\u8282\u8F68\u8FF9\uFF1B\u64AD\u653E\u5668\u4E0D\u731C\u6F14\u5458\u3001\u4E0D\u5957\u52A8\u4F5C\u5E93\u3001\u4E0D\u81EA\u52A8\u8865\u8098\u819D\u3002\u6BCF\u5E55\u4EE5\u4E00\u4E2A\u4E3B\u52A8\u4F5C\u548C\u81F3\u591A\u4E00\u4E2A\u53CD\u5E94\u52A8\u4F5C\u5B8C\u6210\u9884\u5907\u3001\u53D1\u529B\u3001\u505C\u987F\u3001\u6536\u52BF\uFF1B\u65F6\u957F\u6309\u5267\u60C5\u51B3\u5B9A\uFF0C7 \u79D2\u53EA\u4F5C\u53C2\u8003\u3002", scenes: blueprint.scenes.map(({ title, duration, performance, tracks, propTracks }) => ({ title, duration, intent: performance.intent, stagePicture: performance.stagePicture, cues: performance.phrases, tracks, propTracks })) }, null, 2), "utf8");
    await progress.arrive({ id: "motion:whole-play", kind: "motion", label: `${blueprint.scenes.length}\u5E55\u52A8\u4F5C\u5DF2\u7F16\u6392`, fileName: "action-direction.json", origin: blueprintCached ? "generated-cache" : "generated-now" });
    const puppetManifests = await compilePuppetManifests(blueprint, cacheKey);
    const rigReferenceEntries = await Promise.all(Object.values(puppetManifests).map(async (manifest) => [manifest.roleId, await ensureRigReference(manifest, shadowCacheDirectory)]));
    const rigReferences = Object.fromEntries(rigReferenceEntries);
    await progress.setStage("generating", "\u9AA8\u67B6\u5DF2\u7ECF\u88C5\u914D\uFF0C\u771F\u5B9E\u7D20\u6750\u6B63\u5728\u9010\u9879\u62B5\u8FBE");
    const stageForbiddenNames = [...blueprint.roles.map((role) => role.name), ...blueprint.props.map((prop) => prop.name)];
    const cleanEmptyStageDirection = (value, replacement) => {
      const fragments = value.split(/[。；;，,]/).map((fragment) => fragment.trim()).filter(Boolean);
      const clean = fragments.filter((fragment) => !stageForbiddenNames.some((name) => fragment.includes(name)) && !/人物|角色|演员|人影|动物|盗|农夫|武松|兔|虎|龙|马|举|击|敲|捂|抱|持|拿|挥|跪|跑|追|钟|椎|锤|剑|刀|斧|鼓|琴|车|船/.test(fragment));
      return clean.join("\uFF0C") || replacement;
    };
    const backgroundsPromise = Promise.all(blueprint.settings.map(async (setting, settingIndex) => {
      const farDirection = cleanEmptyStageDirection(setting.background, "\u4E0A\u90E8\u6709\u660E\u786E\u5730\u70B9\u4FE1\u606F\u7684\u8FDC\u666F\u666F\u7247\uFF0C\u8F6E\u5ED3\u5B8C\u6574\u4F46\u4E0D\u538B\u8FEB\u6F14\u5458");
      const midDirection = cleanEmptyStageDirection(setting.midground, "\u5DE6\u53F3\u4E24\u4FA7\u4F4E\u77EE\u666F\u7247\u56F4\u51FA\u4E2D\u592E\u901A\u9053\uFF0C\u5730\u8C8C\u4E0E\u5EFA\u7B51\u5173\u7CFB\u8FDE\u7EED");
      const frontDirection = cleanEmptyStageDirection(setting.foreground, "\u6E05\u6670\u5730\u7EBF\u4E0E\u5C11\u91CF\u4F4E\u77EE\u8FB9\u7F18\u666F\u7247\uFF0C\u5730\u9762\u7EB9\u7406\u4E00\u76F4\u5EF6\u4F38\u5230\u753B\u5E45\u5E95\u8FB9");
      const lightDirection = cleanEmptyStageDirection(setting.lighting, "\u6696\u8D6D\u91D1\u7EB8\u7EA4\u7EF4\u5E95\u4E0A\u7684\u5747\u5300\u5267\u60C5\u5149\u8272\uFF0C\u4FDD\u6301\u666F\u7269\u4E0E\u5730\u9762\u6E05\u6670");
      const atmosphereDirection = cleanEmptyStageDirection(setting.atmosphere, "\u514B\u5236\u7684\u98CE\u4E0E\u5C18\u6C1B\u56F4\uFF0C\u4E0D\u5F62\u6210\u5177\u4F53\u4E3B\u4F53");
      const paletteDirection = cleanEmptyStageDirection(blueprint.artDirection.palette, "\u8D6D\u91D1\u3001\u9752\u7EFF\u3001\u6731\u7EA2\u3001\u58A8\u9ED1\u7684\u6709\u9650\u8272\u76D8");
      const prompt = `\u4EFB\u52A1\uFF1A\u4ECE\u96F6\u751F\u6210\u4E2D\u56FD\u76AE\u5F71\u620F\u300A${blueprint.title}\u300B\u7B2C ${settingIndex + 1} \u666F\u7684\u5355\u5E45\u7A7A\u821E\u53F0\u3002\u5148\u7406\u89E3\u5730\u70B9\u3001\u65F6\u4EE3\u548C\u7A7A\u95F4\u5173\u7CFB\uFF0C\u518D\u4E3B\u52A8\u8BBE\u8BA1\u8FD9\u4E00\u666F\u72EC\u6709\u7684\u8F6E\u5ED3\u4E0E\u5C42\u6B21\uFF1B\u4E0D\u5F97\u590D\u5236\u4EFB\u4F55\u56FA\u5B9A\u573A\u666F\u6BCD\u7248\uFF0C\u4E5F\u4E0D\u5F97\u628A\u8BE5\u5E55\u5267\u60C5\u4E8B\u4EF6\u753B\u8FDB\u821E\u53F0\u3002
\u89C6\u89C9\u5BC6\u5EA6\u4EE5\u300A\u5B88\u682A\u5F85\u5154\u300B\u7684\u7530\u91CE\u821E\u53F0\u4E3A\u6807\u51C6\uFF1A\u8FD9\u662F\u4E00\u5F20\u4ECE\u753B\u5E45\u9876\u90E8\u4E00\u76F4\u5EF6\u7EED\u5230\u5E95\u8FB9\u7684\u5B8C\u6574\u53D9\u4E8B\u73AF\u5883\uFF0C\u5730\u70B9\u666F\u7269\u3001\u8FDC\u666F\u3001\u4E2D\u666F\u3001\u5730\u9762\u5C5E\u4E8E\u540C\u4E00\u4E2A\u8FDE\u7EED\u4E16\u754C\uFF1B\u6F14\u5458\u533A\u9760\u964D\u4F4E\u7EC6\u8282\u548C\u5BF9\u6BD4\u5EA6\u817E\u51FA\uFF0C\u800C\u4E0D\u662F\u6316\u51FA\u767D\u8272\u7A7A\u5730\u3002\u7EDD\u5BF9\u4E0D\u662F\u767D\u5E95\u6444\u5F71\u68DA\u3001\u767D\u8272\u5F71\u7A97\u3001\u7A7A\u767D\u620F\u53F0\u6216\u5DE6\u53F3\u5BF9\u79F0\u7684\u821E\u53F0\u88C5\u9970\u6846\u3002
\u753B\u98CE\u786C\u7EA6\u675F\uFF1A\u6696\u8D6D\u91D1\u7EB8\u7EA4\u7EF4\u5E95\u8D2F\u7A7F\u6574\u5E45\u753B\u9762\uFF1B\u6240\u6709\u666F\u7269\u5747\u4E3A\u6241\u5E73\u67D3\u8272\u725B\u76AE\u666F\u7247\uFF1B18\u201428 \u50CF\u7D20\u7C97\u58A8\u9ED1\u5916\u8F6E\u5ED3\u548C\u5C11\u91CF\u9542\u7A7A\u96D5\u7EBF\uFF1B\u8D6D\u91D1\u3001\u9752\u7EFF\u3001\u6731\u7EA2\u7684\u6709\u9650\u67D3\u8272\uFF1B\u5C42\u6B21\u9760\u76AE\u7247\u906E\u6321\uFF0C\u4E0D\u9760\u5199\u5B9E\u666F\u6DF1\u3001\u67D4\u7126\u3001\u4F53\u79EF\u5149\u6216 3D \u6750\u8D28\u3002\u94DC\u94C6\u9489\u5FC5\u987B\u6E05\u6670\u53EF\u89C1\u4F46\u6570\u91CF\u514B\u5236\uFF0C\u53EA\u653E\u5728\u666F\u7247\u53E0\u63A5\u3001\u95E8\u7A97\u3001\u5C4B\u67B6\u3001\u6805\u680F\u3001\u6865\u680F\u3001\u53EF\u62C6\u6811\u77F3\u7B49\u771F\u5B9E\u7ED3\u6784\u8FDE\u63A5\u70B9\uFF1B\u4E0D\u5F97\u5728\u5C71\u4F53\u3001\u4E91\u7EB9\u6216\u7EB8\u5E55\u4E0A\u5747\u5300\u6492\u88C5\u9970\u5706\u70B9\u3002
\u6784\u56FE\u786C\u7EA6\u675F\uFF1A\u8FDC\u666F\u4E3B\u8981\u4F4D\u4E8E\u4E0A\u90E8\uFF1B\u4E2D\u90E8\u5DE6\u53F3\u7EC4\u7EC7\u666F\u7247\u5E76\u4FDD\u6301\u4E2D\u592E\u901A\u9053\uFF1B\u4E0B\u90E8 38% \u662F\u6E05\u6670\u3001\u8FDE\u7EED\u3001\u6709\u5730\u70B9\u7279\u5F81\u4F46\u4F4E\u5BC6\u5EA6\u7684\u6F14\u5458\u6D3B\u52A8\u5730\u9762\uFF0C\u7EB8\u7EB9\u3001\u571F\u7EB9\u3001\u7816\u7EB9\u3001\u5E2D\u7EB9\u6216\u5E10\u5185\u5730\u7EB9\u5FC5\u987B\u4E00\u76F4\u9510\u5229\u5EF6\u4F38\u5230\u753B\u5E45\u5E95\u8FB9\uFF1B\u524D\u666F\u53EA\u5728\u5DE6\u53F3\u8FB9\u7F18\u653E\u5C11\u91CF\u4F4E\u77EE\u666F\u7247\uFF1B\u4FDD\u7559\u660E\u786E\u6C34\u5E73\u843D\u811A\u7EBF\u3002
\u4EC5\u5141\u8BB8\u5730\u70B9\u4E0E\u73AF\u5883\u4FE1\u606F\u3002\u8FDC\u666F\uFF1A${farDirection}\u3002\u4E2D\u666F\uFF1A${midDirection}\u3002\u524D\u666F\uFF1A${frontDirection}\u3002\u706F\u5149\uFF1A${lightDirection}\u3002\u6301\u7EED\u73AF\u5883\uFF1A${atmosphereDirection}\u3002\u7EDF\u4E00\u914D\u8272\uFF1A${paletteDirection}\u3002\u65F6\u4EE3\uFF1A${blueprint.era}\u3002
\u7EDD\u5BF9\u7981\u6B62\uFF1A\u7EAF\u767D\u6216\u8FD1\u767D\u7684\u5927\u9762\u79EF\u80CC\u666F\u548C\u5730\u9762\u3001\u4E2D\u592E\u7A7A\u767D\u821E\u53F0\u3001\u767D\u8272\u6444\u5F71\u68DA\u3001\u5E95\u90E8\u96FE\u5316\u3001\u67D4\u7126\u3001\u666F\u6DF1\u865A\u5316\u3001\u6E10\u9690\u906E\u7F69\u3001\u6A21\u7CCA\u5730\u53F0\u3001\u955C\u5934\u6563\u666F\uFF1B\u4EFB\u4F55\u4EBA\u7269\u6216\u4EBA\u5F62\u526A\u5F71\u3001\u4EFB\u4F55\u52A8\u7269\u3001\u4EFB\u4F55\u5267\u60C5\u9053\u5177\u3001\u624B\u6301\u7269\u3001\u52A8\u4F5C\u59FF\u52BF\u3001\u949F\u3001\u9524\u3001\u690E\u3001\u6587\u5B57\u3001\u6807\u724C\u3001\u6C34\u5370\u3001\u5916\u8FB9\u6846\u3001\u5206\u680F\u3001\u6784\u56FE\u57AB\u56FE\u75D5\u8FF9\u3001\u6444\u5F71\u5929\u7A7A\u3001\u7535\u5F71\u6982\u5FF5\u56FE\u3001\u56FD\u98CE\u539A\u6D82\u3001\u5199\u5B9E\u5EFA\u7B51\u6E32\u67D3\u3001\u6E38\u620F\u573A\u666F\u3001\u6E10\u53D8\u4F53\u79EF\u9634\u5F71\u3002\u6700\u7EC8\u53EA\u8F93\u51FA\u4E00\u5F20 16:9 \u6EE1\u5E45\u5B8C\u6574\u7A7A\u821E\u53F0\u3002`;
      const key = createHash2("sha256").update(`bg-prompt-only-v1-${SKELETON_WORKFLOW_ID}|${prompt}`).digest("hex").slice(0, 20);
      const generated = await auditedShadowAsset(key, "stage", setting.name, (correction, _previousRejectedPath, attempt) => {
        const repair = correction ? `
\u7B2C ${attempt + 1} \u8F6E\u5B9A\u5411\u4FEE\u6B63\uFF08\u9010\u9879\u6267\u884C\uFF0C\u4E0D\u5F97\u6298\u4E2D\uFF09\uFF1A${correction}
\u4FEE\u6B63\u540E\u91CD\u65B0\u68C0\u67E5\uFF1A\u6EE1\u5E45\u6696\u8D6D\u91D1\u5730\u70B9\u73AF\u5883\u3001\u5E73\u9762\u666F\u7247\u3001\u7C97\u9ED1\u96D5\u7EBF\u3001\u4E0B\u90E8 38% \u5730\u9762\u6E05\u6670\u8FDE\u7EED\u4E14\u4F4E\u5BC6\u5EA6\u3001\u6CA1\u6709\u767D\u5E95\u548C\u6A21\u7CCA\u906E\u7F69\u3001\u65E0\u4EBA\u65E0\u5B57\u65E0\u9053\u5177\u3002` : "";
        return callShadowImage(`${prompt}${repair}`, "1536x864", void 0, false);
      });
      const layers = await shadowStageLayers(key, setting.id, generated.url);
      layers.visualAudit = generated.audit;
      await progress.arrive({ id: `background:${setting.id}`, kind: "background", label: setting.name, fileName: shadowAssetFileName(layers.compositeUrl), previewUrl: layers.compositeUrl, origin: generated.cached ? "generated-cache" : "generated-now" });
      return [setting.id, layers];
    }));
    const skinsPromise = Promise.all(visibleRoles.map(async (role) => {
      const puppetManifest = puppetManifests[role.id];
      if (!puppetManifest) throw new Error(`${role.name}\u7F3A\u5C11\u6700\u7EC8\u9AA8\u67B6\u6E05\u5355`);
      const prompt = `\u4EFB\u52A1\uFF1A\u4F7F\u7528\u552F\u4E00\u4E00\u5F20\u201C\u5F53\u524D\u89D2\u8272\u6700\u7EC8 SVG \u9AA8\u67B6\u56FE\u201D\u8FDB\u884C\u7CBE\u786E\u76AE\u5F71\u76AE\u6599\u7F16\u8F91\uFF0C\u53EA\u8F93\u51FA\u300A${blueprint.title}\u300B\u4E2D\u552F\u4E00\u4E00\u4F4D\u5B8C\u6574\u89D2\u8272\uFF1A${role.name}\uFF0C${role.identity}\u3002
\u8F93\u5165\u56FE\u804C\u8D23\uFF1A\u5E38\u89C4\u89D2\u8272\u4F7F\u7528\u5BFC\u6F14\u9009\u4E2D\u7684\u9884\u5236\u5206\u7C7B\u9AA8\u67B6\uFF1B\u53EA\u6709\u5176\u4ED6/\u5947\u7279\u52A8\u7269\u6216\u660E\u786E\u6539\u53D8\u5173\u8282\u62D3\u6251\u7684\u7279\u6B8A\u8EAB\u4F53\u4EBA\u7269\u4F7F\u7528 Luna \u7279\u6B8A\u9AA8\u67B6\u3002\u65E0\u8BBA\u6765\u6E90\uFF0C\u8FD9\u5F20\u56FE\u90FD\u662F\u5F53\u524D\u89D2\u8272\u901A\u8FC7\u7ED3\u6784\u88C5\u914D\u6821\u9A8C\u7684 REQUIRED GEOMETRY / POSE / PIVOT BLUEPRINT\uFF0C\u662F\u753B\u5E03\u3001\u671D\u5411\u3001\u8EAB\u4F53\u6BD4\u4F8B\u3001\u88C1\u7247\u5F62\u72B6\u3001\u9AA8\u7247\u65B9\u5411\u3001\u7236\u5B50\u5C42\u7EA7\u3001\u5173\u8282\u5706\u5FC3\u548C\u843D\u4F4D\u7684\u552F\u4E00\u51E0\u4F55\u771F\u503C\uFF1B\u56FE\u4E2D\u7684\u5206\u4EF6\u989C\u8272\u4E0E\u5706\u70B9\u53EA\u662F\u65BD\u5DE5\u6807\u8BB0\uFF0C\u4E0D\u662F\u6700\u7EC8\u670D\u88C5\u989C\u8272\u3002\u4F60\u5FC5\u987B\u5728\u4E0D\u6539\u53D8\u5173\u8282\u62D3\u6251\u7684\u524D\u63D0\u4E0B\uFF0C\u7528\u76AE\u6599\u3001\u8138\u8C31\u3001\u51A0\u5E3D\u3001\u8896\u578B\u3001\u8863\u6446\u3001\u9542\u523B\u4E0E\u914D\u8272\u505A\u51FA ${role.name} \u7684\u8EAB\u4EFD\uFF0C\u4E0D\u5F97\u628A\u89D2\u8272\u753B\u6210\u519C\u592B\u3001\u5154\u5B50\u3001\u6050\u9F99\u6216\u65E0\u8FA8\u8BC6\u5EA6\u7684\u901A\u7528\u4EBA\u5076\u3002
\u51E0\u4F55\u786C\u5408\u540C\uFF1A${rigPromptContract(puppetManifest)}\u4E25\u683C\u4FDD\u7559\u53C2\u8003\u56FE\u7684\u753B\u5E03\u5C3A\u5BF8\u4E0E\u5168\u90E8\u7A7A\u95F4\u4F4D\u7F6E\uFF1B\u4E0D\u5F97\u628A\u89D2\u8272\u6539\u56DE\u4EFB\u4F55\u5E38\u89C1\u4EBA\u5076\u6BD4\u4F8B\uFF0C\u4E0D\u5F97\u79FB\u52A8\u3001\u7F29\u653E\u3001\u88C1\u5207\u3001\u5F2F\u6298\u3001\u62C9\u4F38\u3001\u955C\u50CF\u6216\u91CD\u65B0\u89E3\u91CA\u9AA8\u67B6\uFF1B\u4E0D\u5F97\u6539\u53D8\u4EFB\u4F55\u5173\u8282\u5706\u5FC3\uFF1B\u4E0D\u5F97\u5408\u5E76\u76F8\u90BB\u88C1\u7247\u3002\u6BCF\u5757\u76AE\u6599\u5FC5\u987B\u5B8C\u6574\u8986\u76D6\u5BF9\u5E94\u9AA8\u67B6\u5F62\u72B6\uFF0C\u5E76\u5728\u80A9\u3001\u8098\u3001\u8155\u3001\u80EF\u3001\u819D\u3001\u8E1D\u7B49\u5706\u5F62\u8F6C\u8F74\u5468\u56F4\u4FDD\u7559\u7EA6 15%\u201420% \u7684\u771F\u5B9E\u76AE\u7247\u91CD\u53E0\uFF0C\u94C6\u9489\u538B\u4F4F\u63A5\u7F1D\uFF0C\u786E\u4FDD\u65CB\u8F6C\u4E0D\u4F1A\u9732\u51FA\u7A7A\u6D1E\u3002\u5934\u9888\u4E0E\u8EAF\u5E72\u3001\u624B\u4E0E\u524D\u81C2\u3001\u811A\u4E0E\u5C0F\u817F\u5FC5\u987B\u8FDE\u7EED\u53EF\u9760\uFF1B\u6240\u6709\u6D3B\u52A8\u80A2\u4F53\u90FD\u5FC5\u987B\u6E05\u695A\u53EF\u5206\u3002
\u89D2\u8272\u8BBE\u8BA1\uFF1A\u603B\u4F53\u9020\u578B\uFF1A${role.look}\u3002\u56FA\u6709\u8EAB\u6BB5\u526A\u5F71\uFF1A${role.silhouette}\u3002\u8138\u8C31\u4E0E\u795E\u6001\uFF1A${role.face}\u3002\u670D\u88C5\u4E0E\u96D5\u82B1\uFF1A${role.costume}\u3002\u89D2\u8272\u4E13\u5C5E\u914D\u8272\uFF1A${role.palette}\u3002\u62DB\u724C\u59FF\u52BF\u53EA\u7528\u4E8E\u7406\u89E3\u8EAB\u4EFD\u6C14\u8D28\uFF1A${role.signaturePose}\u3002\u5168\u5267\u9020\u578B\u5BF9\u6BD4\uFF1A${blueprint.artDirection.silhouetteContrast}\u3002\u65F6\u4EE3\uFF1A${blueprint.era}\u3002
\u7EDF\u4E00\u7F8E\u672F\uFF1A\u9655\u897F/\u534E\u53BF\u67D3\u8272\u725B\u76AE\u76AE\u5F71\uFF0C\u6E29\u6696\u8D6D\u91D1\u76AE\u8272\uFF0C\u514B\u5236\u6731\u7EA2\u3001\u9752\u7EFF\u4E0E\u58A8\u9ED1\uFF0C\u7C97\u9ED1\u624B\u5DE5\u95ED\u5408\u96D5\u7EBF\uFF0C\u5C11\u91CF\u7CBE\u7EC6\u9542\u7A7A\uFF0C\u7EB8\u5E55\u540E\u900F\u5149\uFF0C\u771F\u5B9E\u5706\u5F62\u94DC\u94C6\u9489\uFF0C\u6241\u5E73\u3001\u6F02\u4EAE\u3001\u9510\u5229\u3001\u624B\u5DE5\u800C\u975E\u5851\u6599\u3002\u89D2\u8272\u4FDD\u6301\u9AA8\u67B6\u89C4\u5B9A\u7684\u4E2D\u7ACB\u8EAB\u67B6\u548C\u76AE\u5F71\u4FA7\u8138\uFF1B\u670D\u9970\u3001\u96D5\u82B1\u4E0E\u8138\u8C31\u7531\u4F60\u6839\u636E\u89D2\u8272\u4E3B\u52A8\u8BBE\u8BA1\uFF0C\u4F46\u6240\u6709\u88C5\u9970\u53EA\u80FD\u5728\u53C2\u8003\u56FE\u65E2\u6709\u88C1\u7247\u5185\u90E8\uFF0C\u4E0D\u80FD\u53CD\u8FC7\u6765\u6539\u53D8\u8EAB\u6750\u3001\u8896\u578B\u6216\u5173\u8282\u3002
\u8F93\u51FA\u4E0E\u7981\u6B62\u9879\uFF1A\u53EA\u753B\u4E00\u4E2A\u5B8C\u6574\u89D2\u8272\uFF0C\u53CC\u624B\u7A7A\u7F6E\uFF0C\u5267\u60C5\u9053\u5177\u3001\u5BB6\u5177\u548C\u573A\u666F\u5168\u90E8\u72EC\u7ACB\u751F\u6210\u3002\u80CC\u666F\u5FC5\u987B\u5B8C\u5168\u900F\u660E\uFF1B\u4E0D\u5F97\u7EFF\u5E55\u6B8B\u8FB9\u3001\u68CB\u76D8\u683C\u56FE\u6848\u3001\u5730\u9762\u3001\u6295\u5F71\u3001\u6587\u5B57\u3001\u6807\u7B7E\u3001\u6C34\u5370\u3001\u8FB9\u6846\uFF1B\u4E0D\u5F97\u5199\u5B9E\u4EBA\u50CF\u3001\u6444\u5F71\u30013D\u3001Q\u7248\u73A9\u5177\u3001\u6B63\u9762\u8BC1\u4EF6\u7167\u3001\u901A\u7528\u4EBA\u5076\u6362\u8863\uFF1B\u4E0D\u5F97\u591A\u80A2\u3001\u5C11\u80A2\u3001\u65AD\u80A2\u3001\u6F02\u6D6E\u624B\u811A\u3001\u91CD\u590D\u5934\u8138\u3001\u91CD\u5F71\u6216\u88AB\u88C1\u5207\u7684\u624B\u8DB3\u3002`;
      const key = createHash2("sha256").update(`skin-final-svg-rig-v3-${SKELETON_WORKFLOW_ID}|${puppetManifest.templateId}|${prompt}`).digest("hex").slice(0, 20);
      const size = `${puppetManifest.canvas.width}x${puppetManifest.canvas.height}`;
      const neutralPrompt = `${prompt}
\u8FD9\u5F20\u76AE\u6599\u53EA\u4FDD\u7559\u89D2\u8272\u7684\u8EAB\u4EFD\u6C14\u8D28\uFF1B\u62DB\u724C\u52A8\u4F5C\u3001\u624B\u6301\u7269\u548C\u5177\u4F53\u5267\u60C5\u59FF\u52BF\u4E00\u5F8B\u4E0D\u753B\uFF0C\u6309\u9AA8\u67B6\u4FDD\u6301\u4E2D\u7ACB\u59FF\u6001\u3002`;
      const result = await shadowSkinAsset(key, neutralPrompt, size, rigReferences[role.id], role, puppetManifest);
      await progress.arrive({ id: `role:${role.id}`, kind: "role", label: role.name, fileName: shadowAssetFileName(result.url), previewUrl: result.url, origin: result.cached ? "generated-cache" : "generated-now" });
      return { id: role.id, name: role.name, identity: role.identity, skinUrl: result.url, audit: result.audit, rigAudit: result.rigAudit };
    }));
    const propsPromise = Promise.all(blueprint.props.map(async (prop) => {
      const prompt = `\u4EFB\u52A1\uFF1A\u4ECE\u96F6\u8BBE\u8BA1\u300A${blueprint.title}\u300B\u4E2D\u552F\u4E00\u4E00\u4E2A\u5267\u60C5\u9053\u5177\u201C${prop.name}\u201D\u3002\u9020\u578B\uFF1A${prop.prompt}\u3002\u65F6\u4EE3\uFF1A${blueprint.era}\u3002\u5FC5\u987B\u662F\u5355\u5C42\u6241\u5E73\u67D3\u8272\u725B\u76AE\u526A\u5F71\u3001\u7C97\u58A8\u9ED1\u95ED\u5408\u8F6E\u5ED3\u3001\u8D6D\u91D1\u4E3B\u8272\u3001\u514B\u5236\u6731\u7EA2\u4E0E\u9752\u7EFF\u3001\u5C11\u91CF\u9542\u7A7A\u3001\u53EA\u5728\u771F\u5B9E\u7ED3\u6784\u8FDE\u63A5\u5904\u4F7F\u7528\u5408\u7406\u94DC\u94C6\u9489\uFF1B\u6574\u4F53\u8F6E\u5ED3\u5FC5\u987B\u4E00\u773C\u53EF\u8FA8\u5E76\u9002\u5408\u7ED1\u5B9A\u5230${prop.attachTo === "stage" ? "\u821E\u53F0" : "\u4EBA\u7269\u5173\u8282"}\u3002\u753B\u9762\u53EA\u542B\u4E00\u4E2A\u5B8C\u6574\u9053\u5177\uFF0C\u5C45\u4E2D\uFF0C\u56DB\u5468\u7559\u5B89\u5168\u8FB9\uFF0C\u80CC\u666F\u5B8C\u5168\u900F\u660E\u3002\u7981\u6B62\u4EBA\u7269\u3001\u624B\u3001\u573A\u666F\u3001\u6587\u5B57\u3001\u6C34\u5370\u3001\u8FB9\u6846\u3001\u6295\u5F71\u3001\u6444\u5F71\u3001\u5199\u5B9E\u53E4\u8463\u63D2\u753B\u30013D \u6A21\u578B\u3001\u591A\u4EFD\u91CD\u5F71\u3001\u65AD\u88C2\u96F6\u4EF6\u3002`;
      const key = createHash2("sha256").update(`prop-prompt-only-v1-${SKELETON_WORKFLOW_ID}|${prompt}`).digest("hex").slice(0, 20);
      const generated = await auditedShadowAsset(key, "prop", prop.name, (correction, _previousRejectedPath, attempt) => {
        const repair = correction ? `
\u7B2C ${attempt + 1} \u8F6E\u5B9A\u5411\u4FEE\u6B63\uFF08\u9010\u9879\u6267\u884C\uFF09\uFF1A${correction}
\u4ECD\u987B\u4FDD\u6301\u4E00\u4E2A\u5B8C\u6574\u9053\u5177\u548C\u900F\u660E\u80CC\u666F\u3002` : "";
        return callShadowImage(`${prompt}${repair}`, "1024x1024", void 0, true);
      });
      await progress.arrive({ id: `prop:${prop.id}`, kind: "prop", label: prop.name, fileName: shadowAssetFileName(generated.url), previewUrl: generated.url, origin: generated.cached ? "generated-cache" : "generated-now" });
      return [prop.id, generated];
    }));
    const [backgroundEntries, roles, propEntries] = await Promise.all([backgroundsPromise, skinsPromise, propsPromise]);
    const stageLayerAssets = Object.fromEntries(backgroundEntries), settingAssets = Object.fromEntries(backgroundEntries.map(([id, bundle]) => [id, bundle.compositeUrl])), roleAssets = Object.fromEntries(roles.map((role) => [role.id, role.skinUrl])), propAssets = Object.fromEntries(propEntries.map(([id, result]) => [id, result.url])), propAudits = Object.fromEntries(propEntries.map(([id, result]) => [id, result.audit])), skinAudits = Object.fromEntries(roles.map((role) => [role.id, role.audit])), rigAudits = Object.fromEntries(roles.map((role) => [role.id, role.rigAudit]));
    const directorIntegrityAudit = await readFile2(`${directorPath}.integrity.json`, "utf8").then((value) => JSON.parse(value)).catch(() => void 0);
    await progress.setStage("assembling", "\u4EBA\u7269\u3001\u80CC\u666F\u3001\u9053\u5177\u548C\u52A8\u4F5C\u8C31\u6B63\u5728\u88C5\u914D\u8FDB\u7F51\u9875\u821E\u53F0");
    const target = await writeStandaloneShadowPlay(cacheKey, blueprint, roleAssets, settingAssets, propAssets, puppetManifests, skinAudits, rigAudits, directorIntegrityAudit, stageLayerAssets, propAudits);
    const experienceUrl = await registerShadowExperience(story, cacheKey, target);
    await progress.complete(experienceUrl);
    const scenes = blueprint.scenes.map((scene) => ({ title: scene.title, plain: scene.plain, source: scene.source, backgroundUrl: settingAssets[scene.settingId], roles: scene.cast.map((entry) => ({ id: entry.roleId, action: shadowAction(scene.plain) })) }));
    const output = { schemaVersion: "1.0.0", query: story.query, title: blueprint.title, era: blueprint.era, source: blueprint.source, roles, scenes, generatedBy: "AI-assets+code-motion", cached: false, experienceUrl };
    await mkdir2(shadowCacheDirectory, { recursive: true });
    await writeFile2(cachePath, JSON.stringify(output), "utf8");
    return output;
  })();
  shadowJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    shadowJobs.delete(cacheKey);
  }
}
async function locateRoleHotspots(input) {
  const apiKey = await dianjingApiKey();
  if (!apiKey) throw new Error("\u672A\u914D\u7F6E\u670D\u52A1\u7AEF API \u51ED\u636E");
  const baseUrl = (process.env.DIANJING_API_BASE_URL?.trim() || "http://127.0.0.1:8317/v1").replace(/\/$/, "");
  const model = DIANJING_REASONING_MODEL;
  const reasoningEffort = process.env.DIANJING_REASONING_EFFORT?.trim() || "medium";
  const cacheKey = createHash2("sha256").update(JSON.stringify({ imageKey: input.imageKey, imageExtension: input.imageExtension, roles: input.roles, model })).digest("hex").slice(0, 24);
  const cachePath = join2(hotspotCacheDirectory, `${cacheKey}.json`);
  try {
    return { hotspots: JSON.parse(await readFile2(cachePath, "utf8")), cached: true };
  } catch {
  }
  const existingJob = hotspotJobs.get(cacheKey);
  if (existingJob) return existingJob;
  const job = (async () => {
    const imagePath = join2(generatedImageDirectory, `${input.imageKey}.${input.imageExtension}`);
    const hotspotImage = await compactVisionImage(await readFile2(imagePath));
    const roleIds = input.roles.map((role) => role.id);
    const schema = {
      type: "object",
      properties: {
        hotspots: {
          type: "array",
          minItems: input.roles.length,
          maxItems: input.roles.length,
          items: {
            type: "object",
            properties: {
              id: { type: "string", enum: roleIds },
              x: { type: "number", minimum: 0, maximum: 100 },
              y: { type: "number", minimum: 0, maximum: 100 }
            },
            required: ["id", "x", "y"],
            additionalProperties: false
          }
        }
      },
      required: ["hotspots"],
      additionalProperties: false
    };
    const roleGuide = input.roles.map((role) => ({
      id: role.id,
      name: role.name,
      identity: role.identity,
      anchorType: role.anchorType,
      anchorLabel: role.anchorLabel,
      planningGuess: { x: role.x, y: role.y }
    }));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12e4);
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          reasoning_effort: reasoningEffort,
          messages: [
            {
              role: "system",
              content: "\u4F60\u662F\u7F51\u9875\u70B9\u51FB\u70B9\u6821\u51C6\u5668\u3002\u89C2\u5BDF\u6700\u7EC8\u6210\u56FE\uFF0C\u4E3A\u6BCF\u4E2A\u6307\u5B9A\u89D2\u8272\u8FD4\u56DE\u771F\u5B9E\u50CF\u7D20\u4F4D\u7F6E\u7684\u767E\u5206\u6BD4\u5750\u6807\uFF1A\u5DE6\u4E0A\u89D2\u4E3A(0,0)\uFF0C\u53F3\u4E0B\u89D2\u4E3A(100,100)\u3002anchorType=figure \u65F6\u5750\u6807\u843D\u5728\u4EBA\u7269\u5934\u90E8\u4E0E\u4E0A\u80F8\u4E4B\u95F4\uFF1BanchorType=artifact \u65F6\u89D2\u8272\u672C\u4EBA\u4E0D\u5728\u573A\uFF0C\u5750\u6807\u5FC5\u987B\u843D\u5728 anchorLabel \u6307\u5B9A\u7684\u4FE1\u4EF6\u3001\u8BCF\u4E66\u6216\u9057\u7269\u4E2D\u5FC3\u3002\u751F\u6210\u524D\u5750\u6807\u53EA\u7528\u4E8E\u5E2E\u52A9\u8FA8\u8BA4\uFF0C\u5FC5\u987B\u4EE5\u56FE\u7247\u5B9E\u9645\u4F4D\u7F6E\u4E3A\u51C6\u3002\u6BCF\u4E2A id \u6070\u597D\u8FD4\u56DE\u4E00\u6B21\uFF0C\u53EA\u8F93\u51FA JSON\u3002"
            },
            {
              role: "user",
              content: [
                { type: "text", text: `\u8BF7\u5728\u8FD9\u5F20 16:9 \u4E3B\u753B\u9762\u4E2D\u5B9A\u4F4D\u8FD9\u4E9B\u4EBA\u7269\uFF1A${JSON.stringify(roleGuide)}` },
                { type: "image_url", image_url: { url: `data:${hotspotImage.mime};base64,${hotspotImage.base64}`, detail: "low" } }
              ]
            }
          ],
          response_format: { type: "json_schema", json_schema: { name: "role_hotspots", strict: true, schema } }
        }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`\u4EBA\u7269\u5B9A\u4F4D\u670D\u52A1\u8FD4\u56DE ${response.status}`);
      const payload = await response.json();
      if (payload.error) throw new Error(payload.error.message || "\u4EBA\u7269\u5B9A\u4F4D\u5931\u8D25");
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("\u4EBA\u7269\u5B9A\u4F4D\u6CA1\u6709\u8FD4\u56DE\u7ED3\u679C");
      const parsed = JSON.parse(content);
      const hotspots = Array.isArray(parsed.hotspots) ? parsed.hotspots : [];
      const returnedIds = new Set(hotspots.map((hotspot) => hotspot.id));
      if (hotspots.length !== roleIds.length || returnedIds.size !== roleIds.length || roleIds.some((id) => !returnedIds.has(id))) {
        throw new Error("\u4EBA\u7269\u5B9A\u4F4D\u7ED3\u679C\u4E0D\u5B8C\u6574");
      }
      const normalized = hotspots.map((hotspot) => ({
        id: hotspot.id,
        x: Math.min(97, Math.max(3, Number(hotspot.x))),
        y: Math.min(95, Math.max(5, Number(hotspot.y)))
      }));
      if (normalized.some((hotspot) => !Number.isFinite(hotspot.x) || !Number.isFinite(hotspot.y))) throw new Error("\u4EBA\u7269\u5B9A\u4F4D\u5750\u6807\u65E0\u6548");
      await mkdir2(hotspotCacheDirectory, { recursive: true });
      await writeFile2(cachePath, JSON.stringify(normalized), "utf8");
      return { hotspots: normalized, cached: false };
    } finally {
      clearTimeout(timeout);
    }
  })();
  hotspotJobs.set(cacheKey, job);
  try {
    return await job;
  } finally {
    hotspotJobs.delete(cacheKey);
  }
}
function storyApi() {
  return {
    name: "dianjing-story-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const requestUrl = new URL(request.url || "/", "http://127.0.0.1");
        const generatedAssetPrefix = `${publicBasePath}/generated/`;
        if ((request.method === "GET" || request.method === "HEAD") && requestUrl.pathname.startsWith(generatedAssetPrefix)) {
          const fileName = requestUrl.pathname.slice(generatedAssetPrefix.length);
          const generatedAssetMatch = fileName.match(/^([a-f0-9]{16,64})\.(png|jpg|jpeg|webp)$/);
          if (generatedAssetMatch) {
            try {
              const bytes = await readFile2(join2(generatedImageDirectory, fileName));
              const extension = generatedAssetMatch[2];
              response.statusCode = 200;
              response.setHeader("content-type", extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg");
              response.setHeader("content-length", String(bytes.byteLength));
              response.setHeader("cache-control", "public, max-age=31536000, immutable");
              if (request.method === "HEAD") response.end();
              else response.end(bytes);
            } catch {
              response.statusCode = 404;
              response.setHeader("content-type", "text/plain; charset=utf-8");
              response.setHeader("cache-control", "no-store");
              response.end("Generated image not found");
            }
            return;
          }
        }
        if (publicBasePath && (requestUrl.pathname === publicBasePath || requestUrl.pathname.startsWith(`${publicBasePath}/`))) {
          requestUrl.pathname = requestUrl.pathname.slice(publicBasePath.length) || "/";
        }
        if (requestUrl.pathname === "/api/story/assets/runs" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            const query = typeof payload.query === "string" ? payload.query.trim().slice(0, 120) : "";
            if (!query) throw new Error("\u7F3A\u5C11\u672C\u8F6E\u5178\u6545");
            response.statusCode = 201;
            response.end(JSON.stringify(await createLiveAssetRun(query)));
          } catch (error) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u7D20\u6750\u6E05\u5355\u6CA1\u6709\u5EFA\u7ACB" }));
          }
          return;
        }
        const liveAssetRunMatch = requestUrl.pathname.match(/^\/api\/story\/assets\/runs\/([a-f0-9]{24})$/);
        if (liveAssetRunMatch && request.method === "GET") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            response.statusCode = 200;
            response.end(JSON.stringify(await readLiveAssetRun(liveAssetRunMatch[1])));
          } catch {
            response.statusCode = 404;
            response.end(JSON.stringify({ error: "\u672C\u8F6E\u7D20\u6750\u6E05\u5355\u4E0D\u5B58\u5728" }));
          }
          return;
        }
        const curatedAssetRunMatch = requestUrl.pathname.match(/^\/api\/story\/assets\/runs\/([a-f0-9]{24})\/curated$/);
        if (curatedAssetRunMatch && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            if (!payload.story || typeof payload.story !== "object") throw new Error("\u7F3A\u5C11\u6837\u677F\u6545\u4E8B");
            await recordCuratedLiveAssets(curatedAssetRunMatch[1], payload.story);
            response.statusCode = 200;
            response.end(JSON.stringify(await readLiveAssetRun(curatedAssetRunMatch[1])));
          } catch (error) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u6837\u677F\u7D20\u6750\u6CA1\u6709\u767B\u8BB0" }));
          }
          return;
        }
        if ((request.method === "GET" || request.method === "HEAD") && (requestUrl.pathname === "/compiler" || requestUrl.pathname.startsWith("/compiler/"))) {
          try {
            const upstream = await fetch(`${book2worldUpstream}${requestUrl.pathname}${requestUrl.search}`, { method: request.method });
            response.statusCode = upstream.status;
            response.setHeader("content-type", upstream.headers.get("content-type") || "application/octet-stream");
            response.setHeader("cache-control", upstream.headers.get("cache-control") || "no-store");
            if (request.method === "HEAD") response.end();
            else response.end(Buffer.from(await upstream.arrayBuffer()));
          } catch {
            response.statusCode = 503;
            response.setHeader("content-type", "text/plain; charset=utf-8");
            response.end("\u50CF\u7D20\u4E16\u754C\u670D\u52A1\u6B63\u5728\u6062\u590D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
          }
          return;
        }
        if (requestUrl.pathname === "/api/source/resolve" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const upstream = await fetch(`${book2worldUpstream}/api/compile`, { method: "POST", headers: { "content-type": "application/json" }, body: await readBody(request) });
            response.statusCode = upstream.status;
            const payload = await upstream.json();
            response.end(JSON.stringify(upstream.ok ? { resolution: payload.resolution } : { error: payload.error || "\u539F\u5178\u68C0\u7D22\u5931\u8D25" }));
          } catch {
            response.statusCode = 503;
            response.end(JSON.stringify({ error: "\u539F\u5178\u68C0\u7D22\u670D\u52A1\u5C1A\u672A\u542F\u52A8" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/book2world/generate" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const upstream = await fetch(`${book2worldUpstream}/api/generate`, { method: "POST", headers: { "content-type": "application/json" }, body: await readBody(request) });
            response.statusCode = upstream.status;
            response.end(await upstream.text());
          } catch {
            response.statusCode = 503;
            response.end(JSON.stringify({ error: "\u8FD0\u884C\u5178\u7C4D\u670D\u52A1\u5C1A\u672A\u542F\u52A8" }));
          }
          return;
        }
        if (requestUrl.pathname.startsWith("/api/book2world/jobs/") && request.method === "GET") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const id = requestUrl.pathname.slice("/api/book2world/jobs/".length).replace(/[^a-zA-Z0-9_-]/g, "");
            const upstream = await fetch(`${book2worldUpstream}/api/jobs/${id}`);
            response.statusCode = upstream.status;
            response.end(await upstream.text());
          } catch {
            response.statusCode = 503;
            response.end(JSON.stringify({ error: "\u8FD0\u884C\u5178\u7C4D\u670D\u52A1\u8FDE\u63A5\u4E2D\u65AD" }));
          }
          return;
        }
        const stableShadowMatch = requestUrl.pathname.match(/^\/shadow\/story\/([a-f0-9]{16})\/?$/);
        if (request.method === "GET" && stableShadowMatch) {
          const entry = await resolveStableShadowExperience(stableShadowMatch[1]);
          const targetMatch = entry?.latest.match(/^\/generated-shadowplays\/([a-f0-9]{24})\/index\.html$/);
          if (!entry || !targetMatch) {
            response.statusCode = 404;
            response.setHeader("content-type", "text/plain; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end("\u76AE\u5F71\u6545\u4E8B\u5730\u5740\u4E0D\u5B58\u5728");
            return;
          }
          try {
            await access2(join2(generatedShadowPlayDirectory, targetMatch[1], "index.html"));
          } catch {
            response.statusCode = 410;
            response.setHeader("content-type", "text/plain; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end("\u76AE\u5F71\u6545\u4E8B\u6B63\u5728\u6062\u590D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u65B0\u8FDB\u5165");
            return;
          }
          response.statusCode = 302;
          response.setHeader("location", `${publicPath(entry.latest)}${requestUrl.search}`);
          response.setHeader("cache-control", "no-store");
          response.end();
          return;
        }
        const generatedShadowMatch = requestUrl.pathname.match(/^\/generated-shadowplays\/([a-f0-9]{24})(\/.*)?$/);
        if (request.method === "GET" && generatedShadowMatch) {
          try {
            const requested = decodeURIComponent(generatedShadowMatch[2] || "/");
            const relative = requested === "/" ? "index.html" : normalize(requested.replace(/^\/+/, ""));
            if (relative.startsWith("..") || relative.includes("/../")) throw new Error("invalid path");
            if (relative === "index.html") {
              const template = JSON.parse(await readFile2(join2(generatedShadowPlayDirectory, generatedShadowMatch[1], "theatre-template.json"), "utf8"));
              if (template.id === shadowTemplateId) await upgradeGeneratedShadowPlay(generatedShadowMatch[1]);
            }
            const bytes = await readFile2(join2(generatedShadowPlayDirectory, generatedShadowMatch[1], relative));
            const contentType = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml" }[extname(relative).toLowerCase()] || "application/octet-stream";
            response.statusCode = 200;
            response.setHeader("content-type", contentType);
            response.setHeader("cache-control", /\.(?:png|jpe?g|webp|svg)$/i.test(relative) ? "public, max-age=31536000, immutable" : "public, max-age=3600, stale-while-revalidate=86400");
            const isText = /^(text\/|application\/json)/.test(contentType);
            const scoped = isText ? scopeGeneratedShadowText(bytes.toString("utf8")) : bytes;
            response.end(contentType.startsWith("text/html") ? injectDianjingReturn(scoped) : scoped);
            return;
          } catch {
            const stableUrl = !generatedShadowMatch[2] || generatedShadowMatch[2] === "/" || generatedShadowMatch[2] === "/index.html" ? await resolveShadowVersionAlias(generatedShadowMatch[1]) : void 0;
            if (stableUrl && stableUrl !== requestUrl.pathname) {
              response.statusCode = 302;
              response.setHeader("location", stableUrl);
              response.setHeader("cache-control", "no-store");
              response.end();
              return;
            }
            response.statusCode = 404;
            response.setHeader("content-type", "text/plain; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end("\u76AE\u5F71\u7248\u672C\u4E0D\u5B58\u5728");
            return;
          }
        }
        const shadowMatch = requestUrl.pathname.match(/^\/shadow-experiences\/([^/]+)(\/.*)?$/);
        if (request.method === "GET" && shadowMatch) {
          const root = existingShadowExperienceRoots.get(shadowMatch[1]);
          if (!root) {
            next();
            return;
          }
          try {
            const requested = decodeURIComponent(shadowMatch[2] || "/");
            const relative = requested === "/" ? "index.html" : normalize(requested.replace(/^\/+/, ""));
            if (relative.startsWith("..") || relative.includes("/../")) throw new Error("invalid path");
            const bytes = await readFile2(join2(root, relative));
            const contentType = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml" }[extname(relative).toLowerCase()] || "application/octet-stream";
            response.statusCode = 200;
            response.setHeader("content-type", contentType);
            response.setHeader("cache-control", "no-cache");
            response.end(contentType.startsWith("text/html") ? injectDianjingReturn(bytes.toString("utf8")) : bytes);
          } catch {
            response.statusCode = 404;
            response.end("Not found");
          }
          return;
        }
        if (requestUrl.pathname === "/api/shadow/jobs" && request.method === "POST") {
          try {
            const payload = JSON.parse(await readBody(request));
            const story = readShadowStory(payload.story);
            const job = beginDeliveryJob("shadow", story, shadowDeliveryJobs, (runningJob) => generateShadowPlay(story, (progress) => {
              runningJob.progress = progress;
              runningJob.updatedAt = progress.updatedAt;
            }));
            sendDeliveryJob(response, job, true);
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u76AE\u5F71\u4EFB\u52A1\u6CA1\u6709\u542F\u52A8" }));
          }
          return;
        }
        const shadowJobMatch = requestUrl.pathname.match(/^\/api\/shadow\/jobs\/([a-f0-9]{24})$/);
        if (shadowJobMatch && request.method === "GET") {
          const job = shadowDeliveryJobs.get(shadowJobMatch[1]);
          if (!job) {
            response.statusCode = 404;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: "\u76AE\u5F71\u540E\u53F0\u4EFB\u52A1\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u63D0\u4EA4" }));
          } else sendDeliveryJob(response, job);
          return;
        }
        if (requestUrl.pathname === "/api/shadow" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            const story = readShadowStory(payload.story);
            const output = await generateShadowPlay(story);
            response.statusCode = 200;
            response.end(JSON.stringify(output));
          } catch (error) {
            console.error("[shadow-sync]", error);
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u76AE\u5F71\u620F\u751F\u6210\u5931\u8D25" }));
          }
          return;
        }
        if (request.url === "/api/shl/reference" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            const input = {
              query: typeof payload.query === "string" ? payload.query.trim().slice(0, 120) : "",
              title: typeof payload.title === "string" ? payload.title.trim().slice(0, 120) : "",
              source: typeof payload.source === "string" ? payload.source.trim().slice(0, 160) : "",
              people: Array.isArray(payload.people) ? payload.people.filter((item) => typeof item === "string").slice(0, 5) : []
            };
            response.statusCode = 200;
            response.end(JSON.stringify(await queryShlReference(input)));
          } catch {
            response.statusCode = 200;
            response.end(JSON.stringify({ provider: "\u4E0A\u6D77\u56FE\u4E66\u9986\u5F00\u653E\u6570\u636E", dataset: "\u53E4\u7C4D\u77E5\u8BC6\u5E93", query: "", connected: false, apiKeyUsed: true, resultCount: 0, highlights: [], matches: [], records: [], queries: [], referenceUrl: "https://data1.library.sh.cn/developguide", sourceBoundary: "\u4E0A\u56FE\u6838\u9A8C\u5F02\u5E38\u65F6\u81EA\u52A8\u6CBF\u7528\u539F\u7F16\u8BD1\u7ED3\u679C\uFF1B\u4E0D\u8BA9\u5916\u90E8\u8D44\u6599\u963B\u65AD\u4E09\u4E2A\u4F53\u9A8C\u3002" }));
          }
          return;
        }
        if (request.url === "/api/story/polish" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            if (!payload.story || typeof payload.story !== "object") throw new Error("\u7F3A\u5C11\u6545\u4E8B\u6570\u636E");
            const roles = await polishRoleCopy(payload.story);
            response.statusCode = 200;
            response.end(JSON.stringify({ roles }));
          } catch (error) {
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u89D2\u8272\u6587\u6848\u7CBE\u4FEE\u5931\u8D25" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/story/jobs" && request.method === "POST") {
          try {
            const payload = JSON.parse(await readBody(request));
            const query = typeof payload.query === "string" ? payload.query.trim().slice(0, 12e3) : "";
            const assetRunId = safeLiveAssetRunId(payload.assetRunId);
            if (!query) throw new Error("\u8BF7\u8F93\u5165\u5178\u6545");
            const job = beginDeliveryJob("story", { query, assetRunId }, storyDeliveryJobs, async () => {
              const organized = await organizeStory(query);
              const result = { schemaVersion: "1.0.0", query, ...organized.output, generatedBy: "AI" };
              if (assetRunId) await recordStoryLiveAssets(assetRunId, result, organized.cached ? "cache" : "generated");
              return result;
            });
            sendDeliveryJob(response, job, true);
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u6545\u4E8B\u4EFB\u52A1\u6CA1\u6709\u542F\u52A8" }));
          }
          return;
        }
        const storyDeliveryJobMatch = requestUrl.pathname.match(/^\/api\/story\/jobs\/([a-f0-9]{24})$/);
        if (storyDeliveryJobMatch && request.method === "GET") {
          const job = storyDeliveryJobs.get(storyDeliveryJobMatch[1]);
          if (!job) {
            response.statusCode = 404;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: "\u6545\u4E8B\u540E\u53F0\u4EFB\u52A1\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u63D0\u4EA4" }));
          } else sendDeliveryJob(response, job);
          return;
        }
        if (requestUrl.pathname === "/api/story/image/jobs" && request.method === "POST") {
          try {
            const payload = JSON.parse(await readBody(request));
            const story = readSceneImageRequest(payload.story);
            const assetRunId = safeLiveAssetRunId(payload.assetRunId);
            const job = beginDeliveryJob("scene-image", { story, assetRunId }, sceneImageDeliveryJobs, async () => {
              const output = await generateSceneImage(story);
              if (assetRunId) await recordSceneImageLiveAsset(assetRunId, output);
              return output;
            });
            sendDeliveryJob(response, job, true);
          } catch (error) {
            response.statusCode = 400;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u4E3B\u753B\u9762\u4EFB\u52A1\u6CA1\u6709\u542F\u52A8" }));
          }
          return;
        }
        const sceneImageJobMatch = requestUrl.pathname.match(/^\/api\/story\/image\/jobs\/([a-f0-9]{24})$/);
        if (sceneImageJobMatch && request.method === "GET") {
          const job = sceneImageDeliveryJobs.get(sceneImageJobMatch[1]);
          if (!job) {
            response.statusCode = 404;
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.setHeader("cache-control", "no-store");
            response.end(JSON.stringify({ error: "\u4E3B\u753B\u9762\u540E\u53F0\u4EFB\u52A1\u4E0D\u5B58\u5728\uFF0C\u8BF7\u91CD\u65B0\u63D0\u4EA4" }));
          } else sendDeliveryJob(response, job);
          return;
        }
        if (requestUrl.pathname === "/api/story/image/hotspots" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            const located = await locateRoleHotspots(readRoleHotspotRequest(payload));
            const hotspots = located.hotspots;
            const assetRunId = safeLiveAssetRunId(payload.assetRunId);
            if (assetRunId) await recordHotspotLiveAsset(assetRunId, hotspots, located.cached ? "cache" : "generated");
            response.statusCode = 200;
            response.end(JSON.stringify({ hotspots }));
          } catch (error) {
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u4EBA\u7269\u5B9A\u4F4D\u5931\u8D25" }));
          }
          return;
        }
        if (requestUrl.pathname === "/api/story/image" && request.method === "POST") {
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.setHeader("cache-control", "no-store");
          try {
            const payload = JSON.parse(await readBody(request));
            const output = await generateSceneImage(readSceneImageRequest(payload.story));
            response.statusCode = 200;
            response.end(JSON.stringify(output));
          } catch (error) {
            response.statusCode = 502;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : "\u56FE\u7247\u751F\u6210\u5931\u8D25" }));
          }
          return;
        }
        if (request.url !== "/api/story" || request.method !== "POST") return next();
        response.setHeader("content-type", "application/json; charset=utf-8");
        response.setHeader("cache-control", "no-store");
        try {
          const payload = JSON.parse(await readBody(request));
          const query = typeof payload.query === "string" ? payload.query.trim().slice(0, 12e3) : "";
          if (!query) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: "\u8BF7\u8F93\u5165\u5178\u6545" }));
            return;
          }
          const output = (await organizeStory(query)).output;
          response.statusCode = 200;
          response.end(JSON.stringify({ schemaVersion: "1.0.0", query, ...output, generatedBy: "AI" }));
        } catch (error) {
          response.statusCode = 502;
          response.end(JSON.stringify({ error: error instanceof Error ? error.message : "AI \u6574\u7406\u5931\u8D25" }));
        }
      });
    }
  };
}
var vite_config_default = defineConfig({
  base: publicBasePath ? `${publicBasePath}/` : "/",
  plugins: [storyApi()],
  server: {
    port: 8799,
    strictPort: true,
    allowedHosts: allowedDeploymentHosts,
    watch: {
      ignored: [
        "**/.cache/**",
        "**/public/generated/**",
        "**/public/generated-shadowplays/**"
      ]
    }
  }
});
export {
  compileExceptionalRolePuppetManifest,
  vite_config_default as default
};

export type SceneState = "vast" | "storm" | "clear" | "birds" | "night" | "mist" | "wind";

export interface Passage {
  id: string;
  text: string;
  state: SceneState;
  shortLabel: string;
  reading: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface SceneRegion {
  id: string;
  colorId: number;
  label: string;
  category: string;
  polygon: Point[];
  quote: string;
  explanation: string;
  context: string;
  evidence: "原文直证" | "据文复原" | "画面补景";
}

export interface WorldPackage {
  id: string;
  title: string;
  author: string;
  dynasty: string;
  image: string;
  passages: Passage[];
  regions: SceneRegion[];
}

export const yueyangWorld: WorldPackage = {
  id: "yueyanglou-ji-v0",
  title: "岳阳楼记",
  author: "范仲淹",
  dynasty: "北宋",
  image: "/assets/yueyang-base.png",
  passages: [
    {
      id: "vast",
      state: "vast",
      shortLabel: "浩浩汤汤",
      text: "衔远山，吞长江，浩浩汤汤，横无际涯",
      reading: "湖面向远处铺开，山水彼此相衔。",
    },
    {
      id: "storm",
      state: "storm",
      shortLabel: "阴风怒号",
      text: "阴风怒号，浊浪排空；日星隐曜，山岳潜形",
      reading: "风雨骤起，天地的边界被湖浪抹去。",
    },
    {
      id: "clear",
      state: "clear",
      shortLabel: "春和景明",
      text: "至若春和景明，波澜不惊，上下天光，一碧万顷",
      reading: "云开日照，湖面重新安静下来。",
    },
    {
      id: "birds",
      state: "birds",
      shortLabel: "沙鸥翔集",
      text: "沙鸥翔集，锦鳞游泳；岸芷汀兰，郁郁青青",
      reading: "飞鸟掠过湖面，岸边草木渐浓。",
    },
    {
      id: "night",
      state: "night",
      shortLabel: "皓月千里",
      text: "而或长烟一空，皓月千里，浮光跃金，静影沉璧",
      reading: "暮色落下，月影沉入洞庭湖。",
    },
  ],
  regions: [
    {
      id: "sky",
      colorId: 1,
      label: "洞庭天色",
      category: "天象",
      polygon: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 0.48 }, { x: 0.52, y: 0.46 }, { x: 0.31, y: 0.48 }, { x: 0, y: 0.52 }],
      quote: "日星隐曜，山岳潜形",
      explanation: "“隐曜”不是日月消失，而是光辉被风雨与云翳遮蔽。天色的明暗，也是迁客骚人心境的外化。",
      context: "同一片天空在文章中经历阴晦、晴明与月夜三种状态。",
      evidence: "原文直证",
    },
    {
      id: "lake",
      colorId: 2,
      label: "洞庭湖",
      category: "地理",
      polygon: [{ x: 0.17, y: 0.56 }, { x: 0.39, y: 0.52 }, { x: 1, y: 0.53 }, { x: 1, y: 0.86 }, { x: 0.82, y: 0.81 }, { x: 0.66, y: 1 }, { x: 0.18, y: 1 }],
      quote: "衔远山，吞长江，浩浩汤汤，横无际涯",
      explanation: "“衔”写湖与群山相接，“吞”写长江奔流入湖。两个动词把静态地理写成有力量的生命体。",
      context: "范仲淹并未亲临岳阳楼，这幅洞庭景象主要来自滕子京寄来的《洞庭晚秋图》与文字材料。",
      evidence: "原文直证",
    },
    {
      id: "mountains",
      colorId: 3,
      label: "远山",
      category: "山川",
      polygon: [{ x: 0.27, y: 0.44 }, { x: 0.43, y: 0.46 }, { x: 0.65, y: 0.44 }, { x: 0.8, y: 0.43 }, { x: 1, y: 0.44 }, { x: 1, y: 0.57 }, { x: 0.25, y: 0.57 }],
      quote: "衔远山",
      explanation: "“衔”让洞庭湖与远山之间产生咬合般的连续感。它写的不是一座山，而是视野尽头绵延的山势。",
      context: "画面以平远法拉开水面，让山脉成为湖天之间的一条长线。",
      evidence: "据文复原",
    },
    {
      id: "shore",
      colorId: 4,
      label: "汀洲兰芷",
      category: "草木",
      polygon: [{ x: 0.42, y: 1 }, { x: 0.48, y: 0.87 }, { x: 0.61, y: 0.8 }, { x: 0.7, y: 0.8 }, { x: 0.82, y: 0.69 }, { x: 1, y: 0.7 }, { x: 1, y: 1 }],
      quote: "岸芷汀兰，郁郁青青",
      explanation: "“汀”是水边平地，“芷”和“兰”都是香草。它们并非装饰，而是晴景中生机与芬芳的来源。",
      context: "近岸草木被安排在前景，帮助观者从岸边进入辽阔湖面。",
      evidence: "据文复原",
    },
    {
      id: "willow",
      colorId: 5,
      label: "湖岸古柳",
      category: "画面补景",
      polygon: [{ x: 0, y: 0.04 }, { x: 0.15, y: 0.05 }, { x: 0.18, y: 0.32 }, { x: 0.14, y: 0.66 }, { x: 0.08, y: 0.93 }, { x: 0, y: 0.88 }],
      quote: "原文未直接写柳",
      explanation: "古柳是为了让风有可见的形状：风起时枝条先动，观者因此感到“阴风怒号”。",
      context: "这是依据湖岸环境进行的视觉补全，不作为《岳阳楼记》的原文事实。",
      evidence: "画面补景",
    },
    {
      id: "tower",
      colorId: 6,
      label: "岳阳楼",
      category: "建筑",
      polygon: [{ x: 0.11, y: 0.15 }, { x: 0.29, y: 0.16 }, { x: 0.34, y: 0.51 }, { x: 0.29, y: 0.59 }, { x: 0.16, y: 0.62 }, { x: 0.1, y: 0.54 }],
      quote: "乃重修岳阳楼，增其旧制，刻唐贤今人诗赋于其上",
      explanation: "这篇文章并非单纯写景，而是为滕子京重修岳阳楼而作。楼是观看洞庭的地点，也是全文议论展开的起点。",
      context: "北宋庆历六年，范仲淹应滕子京之请作《岳阳楼记》。",
      evidence: "原文直证",
    },
    {
      id: "boat",
      colorId: 7,
      label: "湖上孤舟",
      category: "行旅",
      polygon: [{ x: 0.73, y: 0.61 }, { x: 0.82, y: 0.61 }, { x: 0.82, y: 0.68 }, { x: 0.73, y: 0.68 }],
      quote: "商旅不行，樯倾楫摧",
      explanation: "晴日里舟行湖上；风雨到来时，商旅受阻，桅杆倒下、船桨折断。船把天气变化与人的处境连在一起。",
      context: "画面只留一叶小舟，用人的尺度反衬洞庭湖的浩阔。",
      evidence: "据文复原",
    },
  ],
};

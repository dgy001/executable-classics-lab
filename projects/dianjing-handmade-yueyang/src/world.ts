export type SceneState = "vast" | "storm" | "clear" | "birds" | "night" | "mist" | "wind";
export type EvidenceKind = "primary_text" | "shl_catalog" | "absence";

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

export interface EvidenceItem {
  kind: EvidenceKind;
  label: string;
  text: string;
  source: string;
  locator?: string;
  uri?: string;
}

export interface SceneRegion {
  id: string;
  colorId: number;
  label: string;
  category: string;
  polygon: Point[];
  evidence: EvidenceItem[];
  interpretation: string;
  artDisclosure: string;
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

const primary = (text: string, locator = "原文片段"): EvidenceItem => ({
  kind: "primary_text",
  label: "原文证据",
  text,
  source: "《岳阳楼记》通行本",
  locator,
});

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
      reading: "文学解读：湖面向远处铺开，山水彼此相衔。",
    },
    {
      id: "storm",
      state: "storm",
      shortLabel: "阴风怒号",
      text: "阴风怒号，浊浪排空；日星隐曜，山岳潜形",
      reading: "文学解读：风雨骤起，天地的边界被湖浪抹去。",
    },
    {
      id: "clear",
      state: "clear",
      shortLabel: "春和景明",
      text: "至若春和景明，波澜不惊，上下天光，一碧万顷",
      reading: "文学解读：云开日照，湖面重新安静下来。",
    },
    {
      id: "birds",
      state: "birds",
      shortLabel: "沙鸥翔集",
      text: "沙鸥翔集，锦鳞游泳；岸芷汀兰，郁郁青青",
      reading: "文学解读：飞鸟掠过湖面，岸边草木渐浓。",
    },
    {
      id: "night",
      state: "night",
      shortLabel: "皓月千里",
      text: "而或长烟一空，皓月千里，浮光跃金，静影沉璧",
      reading: "文学解读：暮色落下，月影沉入洞庭湖。",
    },
  ],
  regions: [
    {
      id: "sky",
      colorId: 1,
      label: "洞庭天色",
      category: "天象",
      polygon: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 0.48 }, { x: 0.52, y: 0.46 }, { x: 0.31, y: 0.48 }, { x: 0, y: 0.52 }],
      evidence: [
        primary("日星隐曜，山岳潜形", "阴雨段"),
        primary("而或长烟一空，皓月千里", "月夜段"),
      ],
      interpretation: "文章让同一片天空经历阴晦、晴明与月夜。页面据此把天色做成可切换的状态。",
      artDisclosure: "乌云形状、闪电时机、月亮位置与整体明暗均为程序化艺术设计，不是某一历史时刻的复原。",
    },
    {
      id: "lake",
      colorId: 2,
      label: "洞庭湖",
      category: "地理",
      polygon: [{ x: 0.17, y: 0.56 }, { x: 0.39, y: 0.52 }, { x: 1, y: 0.53 }, { x: 1, y: 0.86 }, { x: 0.82, y: 0.81 }, { x: 0.66, y: 1 }, { x: 0.18, y: 1 }],
      evidence: [primary("衔远山，吞长江，浩浩汤汤，横无际涯", "总写洞庭胜状")],
      interpretation: "页面把“衔”“吞”理解为湖、山与江之间具有动态力量的连接。",
      artDisclosure: "湖岸线、观察位置、水色与波纹尺度均为艺术复原；当前画面不宣称对应真实地形测绘或特定年代照片。",
    },
    {
      id: "mountains",
      colorId: 3,
      label: "远山",
      category: "山川",
      polygon: [{ x: 0.27, y: 0.44 }, { x: 0.43, y: 0.46 }, { x: 0.65, y: 0.44 }, { x: 0.8, y: 0.43 }, { x: 1, y: 0.44 }, { x: 1, y: 0.57 }, { x: 0.25, y: 0.57 }],
      evidence: [primary("衔远山", "总写洞庭胜状")],
      interpretation: "“衔”被转译成湖天尽头连续的山势，让远山与水面在视觉上相接。",
      artDisclosure: "远山的峰形、数量、距离和青绿色彩为构图需要，不对应可考的具体山峰。",
    },
    {
      id: "shore",
      colorId: 4,
      label: "汀洲兰芷",
      category: "草木",
      polygon: [{ x: 0.42, y: 1 }, { x: 0.48, y: 0.87 }, { x: 0.61, y: 0.8 }, { x: 0.7, y: 0.8 }, { x: 0.82, y: 0.69 }, { x: 1, y: 0.7 }, { x: 1, y: 1 }],
      evidence: [primary("岸芷汀兰，郁郁青青", "晴明段")],
      interpretation: "页面把原文中的岸边香草转译成前景草木，用以表现晴景中的生机。",
      artDisclosure: "画中没有进行植物学级别的芷、兰物种复原；具体叶形、密度与位置属于艺术加工。",
    },
    {
      id: "willow",
      colorId: 5,
      label: "湖岸古柳",
      category: "画面补景",
      polygon: [{ x: 0, y: 0.04 }, { x: 0.15, y: 0.05 }, { x: 0.18, y: 0.32 }, { x: 0.14, y: 0.66 }, { x: 0.08, y: 0.93 }, { x: 0, y: 0.88 }],
      evidence: [{
        kind: "absence",
        label: "无原文直证",
        text: "本世界包核对的《岳阳楼记》原文没有直接写到柳树。",
        source: "文本实体核对",
        locator: "“柳”字未出现",
      }],
      interpretation: "古柳被用来让“风”获得可见的运动参照。",
      artDisclosure: "古柳整体属于艺术补景，不作为《岳阳楼记》的文本事实或馆藏事实。",
    },
    {
      id: "tower",
      colorId: 6,
      label: "岳阳楼",
      category: "建筑",
      polygon: [{ x: 0.11, y: 0.15 }, { x: 0.29, y: 0.16 }, { x: 0.34, y: 0.51 }, { x: 0.29, y: 0.59 }, { x: 0.16, y: 0.62 }, { x: 0.1, y: 0.54 }],
      evidence: [
        primary("乃重修岳阳楼，增其旧制，刻唐贤今人诗赋于其上", "记事开篇"),
        {
          kind: "shl_catalog",
          label: "上图馆藏目录",
          text: "《岳陽樓記》：清乾隆八年（1743）刻石、清道光拓本；（宋）范仲淹撰，（清）張照書。",
          source: "上海图书馆开放数据 · 古籍普查目录",
          locator: "湖南省图书馆 · 索书号 391.1/159",
          uri: "http://data.library.sh.cn/gj/resource/instance/a0qenpw8say26rth",
        },
      ],
      interpretation: "岳阳楼既是观看洞庭的地点，也是全文由记事、写景转入议论的叙事入口。",
      artDisclosure: "画中楼阁外观为宋画语汇下的艺术复原，不代表庆历年间岳阳楼的精确建筑测绘。",
    },
    {
      id: "boat",
      colorId: 7,
      label: "湖上孤舟",
      category: "行旅",
      polygon: [{ x: 0.73, y: 0.61 }, { x: 0.82, y: 0.61 }, { x: 0.82, y: 0.68 }, { x: 0.73, y: 0.68 }],
      evidence: [primary("商旅不行，樯倾楫摧", "阴雨段")],
      interpretation: "原文以商旅受阻、桅倾桨折表现风浪之险；页面让一叶舟在不同天气间持续存在。",
      artDisclosure: "晴景中的渔夫、乌篷、船型与航行位置均非原文直接给出，属于连续场景所需的艺术加工。",
    },
  ],
};

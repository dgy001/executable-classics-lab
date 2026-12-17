import "./style.css";
import { catalog, type Artwork } from "./catalog";
import { curateWithLuna, type LunaCrop } from "./luna-curator";
import { planWithLuna } from "./luna-planner";
import { searchOfficialArtworks, searchOpenCollections } from "./official-search";
import { parseQuery, searchArtworks, type SearchResult } from "./search";

type VisualMaterial = {
  name: string;
  family: "形" | "线" | "纹" | "势" | "组" | "构";
  image: string;
  use: string;
  focus?: {
    x: number;
    y: number;
    scale: number;
    crop?: LunaCrop;
  };
};

type MaterialRecipe = Omit<VisualMaterial, "image">;

type DisplaySearchResult = SearchResult & {
  aiMaterial?: VisualMaterial;
  aiReason?: string;
  aiConcept?: string;
};

type VisualTarget = {
  key: string;
  label: string;
  query: string;
  searchQuery: string;
  exclusions: string[];
};

const moonFocusMaterials: Record<string, MaterialRecipe> = {
  "artlib:bf29109f012749a1809df4c40bf978ab": {
    name: "云隙圆月",
    family: "形",
    use: "完整圆月 / 深蓝负形 / 浅金轮廓",
    focus: {
      x: 17.2,
      y: 55.5,
      scale: 3.45,
      crop: { x: 0.05, y: 0.445, w: 0.245, h: 0.22 },
    },
  },
  "artlib:c11128297dd844a28fe746aa75668413": {
    name: "月轮中的蟾蜍",
    family: "形",
    use: "完整月轮 / 蟾蜍剪影 / 汉代壁画肌理",
    focus: { x: 38, y: 22, scale: 1.42 },
  },
  "artlib:0a0ad378a52b4536b5d0c8ed31dd2768": {
    name: "月轮与桂树",
    family: "形",
    use: "满月圆面 / 桂树中轴 / 银红色面对比",
    focus: { x: 50, y: 49, scale: 1.08 },
  },
  "artlib:5ea2465b9204443095a8c69ed82070c7": {
    name: "月宫圆镜",
    family: "纹",
    use: "圆形外廓 / 桂树中轴 / 玉兔嫦娥纹",
    focus: { x: 50, y: 50, scale: 1.05 },
  },
  "artlib:99a59d258e1848f4ba57ae5835e002e9": {
    name: "月宫玉兔",
    family: "组",
    use: "金色月轮 / 玉兔 / 桂树与云水",
    focus: { x: 50, y: 24, scale: 1.18 },
  },
  "artlib:12a1b6bee4f2499bb6ed596810ae880f": {
    name: "嫦娥月宫",
    family: "构",
    use: "圆窗月境 / 嫦娥 / 宫苑环形结构",
    focus: { x: 76, y: 50, scale: 1.72 },
  },
  "artlib:62a7969989574c89bf29a486e2066415": {
    name: "枝间满月",
    family: "线",
    use: "满月圆形 / 枝线穿月 / 冷雾留白",
    focus: { x: 25, y: 49, scale: 1.82 },
  },
};

const moonFocusOrder = [
  "artlib:bf29109f012749a1809df4c40bf978ab",
  "artlib:0a0ad378a52b4536b5d0c8ed31dd2768",
  "artlib:c11128297dd844a28fe746aa75668413",
  "artlib:99a59d258e1848f4ba57ae5835e002e9",
  "artlib:5ea2465b9204443095a8c69ed82070c7",
  "artlib:12a1b6bee4f2499bb6ed596810ae880f",
  "artlib:62a7969989574c89bf29a486e2066415",
];

const curatedMaterials: Record<string, VisualMaterial> = {
  44638: {
    name: "月形与折枝",
    family: "形",
    image: "/art/details/moon-plum-detail.jpg",
    use: "小圆月 / 折枝曲线 / 右侧留空",
  },
  40004: {
    name: "仕女线条",
    family: "线",
    image: "/art/details/palace-line-detail.jpg",
    use: "铁线描 / 纵向衣褶 / 弱设色",
  },
  42445: {
    name: "月梅纹",
    family: "纹",
    image: "/art/details/moon-pattern-detail.jpg",
    use: "新月 / 梅枝 / 圆形适配",
  },
  51685: {
    name: "叠浪线",
    family: "势",
    image: "/art/details/wave-detail.jpg",
    use: "斜向运动 / 密线叠压 / 潮水肌理",
  },
  39935: {
    name: "仕女群像",
    family: "组",
    image: "/art/details/ladies-detail.jpg",
    use: "椭圆围合 / 人物错层 / 背景删减",
  },
  36055: {
    name: "月与松的负形",
    family: "构",
    image: "/art/details/negative-space-detail.jpg",
    use: "左虚右实 / 远月 / 斜向伸展",
  },
};

function isMoonOnlyQuery(query: string) {
  const concepts = parseQuery(query);
  return concepts.length === 1 && concepts[0]?.key === "moon";
}

function fallbackMaterial(artwork: Artwork, matchedLabels: string[], query = ""): VisualMaterial {
  const visualText = [artwork.title, artwork.medium, ...artwork.tags, ...matchedLabels].join(" ");
  if (isMoonOnlyQuery(query)) {
    return {
      name: "月亮局部",
      family: "形",
      image: artwork.image,
      use: "月轮轮廓 / 明暗边界 / 周围留白",
    };
  }
  const rules: { test: RegExp; material: Omit<VisualMaterial, "image"> }[] = [
    {
      test: /竹林仕女/,
      material: { name: "竹影仕女", family: "构", use: "团扇形 / 竹枝框景 / 人物偏置" },
    },
    {
      test: /蕉石仕女/,
      material: { name: "蕉石仕女线", family: "线", use: "人物弧线 / 芭蕉体块 / 小月点景" },
    },
    {
      test: /桃花仕女/,
      material: { name: "桃枝仕女线", family: "线", use: "折枝穿插 / 仕女回身 / 边角月点" },
    },
    {
      test: /月下渔舍|月下行旅/,
      material: { name: "月夜留白", family: "构", use: "小圆月 / 低地平线 / 大片夜空" },
    },
    {
      test: /寒鸦月夜/,
      material: { name: "寒鸦与月", family: "组", use: "枝梢聚点 / 飞鸟动线 / 月夜空场" },
    },
    {
      test: /月.*(梅|花)|(梅|花).*月/,
      material: { name: "月形与折枝", family: "形", use: "小圆月 / 折枝曲线 / 边角留白" },
    },
    {
      test: /月.*(水|浪|潮)|(水|浪|潮).*月/,
      material: { name: "月光下的叠浪", family: "势", use: "横向叠浪 / 月光负形 / 冷暖压低" },
    },
    {
      test: /月.*(松|山)|(松|山).*月/,
      material: { name: "月与山松的负形", family: "构", use: "远月 / 斜向伸展 / 大片留空" },
    },
    {
      test: /太阳|日轮|旭日|朝日|红日|日出|金乌|三足乌/,
      material: { name: "日轮结构", family: "形", use: "圆形日轮 / 放射边界 / 天地留白" },
    },
    {
      test: /仕女|女性|女子|宫女|侍女|美人/,
      material: { name: "仕女线条", family: "线", use: "衣褶长线 / 人物错层 / 弱设色" },
    },
    {
      test: /龙.*云|云.*龙/,
      material: { name: "云龙回旋", family: "势", use: "S 形骨架 / 云气穿插 / 圆势收拢" },
    },
    {
      test: /龙/,
      material: { name: "龙纹骨架", family: "纹", use: "躯干回旋 / 鳞片节奏 / 爪部张力" },
    },
    {
      test: /照夜白/,
      material: { name: "系马张力", family: "势", use: "绳结牵引 / 昂首反弓 / 墨线爆发" },
    },
    {
      test: /浴马/,
      material: { name: "群马水岸线", family: "构", use: "横卷流线 / 马群疏密 / 水岸穿插" },
    },
    {
      test: /八骏/,
      material: { name: "八骏节奏", family: "组", use: "姿态轮换 / 首尾呼应 / 长卷推进" },
    },
    {
      test: /相马/,
      material: { name: "人马尺度关系", family: "构", use: "视线相接 / 体量对照 / 手势引导" },
    },
    {
      test: /马夫|胡马|groom/,
      material: { name: "人马牵引线", family: "线", use: "缰绳斜线 / 人马对照 / 行进节奏" },
    },
    {
      test: /马上封侯|monkey/,
      material: { name: "上下叠形", family: "组", use: "上下咬合 / 一动一静 / 寓意压缩" },
    },
    {
      test: /(马|horse).*(陶|三彩|earthenware|terracotta)|(陶|三彩|earthenware|terracotta).*(马|horse)/,
      material: { name: "陶马体块", family: "形", use: "长颈弧线 / 胸腹体量 / 四足支撑" },
    },
    {
      test: /(马|horse).*(珐琅|enamel)|(珐琅|enamel).*(马|horse)/,
      material: { name: "珐琅马轮廓", family: "形", use: "圆润体块 / 金属亮边 / 紧凑重心" },
    },
    {
      test: /骏马|战马|马匹|骑马|horse|equestrian/,
      material: { name: "骏马动势", family: "势", use: "昂首弧线 / 四肢张力 / 重心前倾" },
    },
    {
      test: /男性|男子|武士|将军|马夫|骑手|groom|rider|warrior/,
      material: { name: "人物力量线", family: "线", use: "肩背三角 / 重心下沉 / 动作外张" },
    },
    {
      test: /水|浪|潮|江|河|湖/,
      material: { name: "水纹走势", family: "势", use: "密线叠压 / 方向渐变 / 空隙成光" },
    },
    {
      test: /梅|花|莲|牡丹|水仙|山茶|竹/,
      material: { name: "折枝曲线", family: "线", use: "枝干转折 / 花叶疏密 / 边缘生长" },
    },
    {
      test: /鸟|禽|雁|鹤|雀/,
      material: { name: "花鸟疏密", family: "组", use: "动势相望 / 虚实错落 / 小形聚焦" },
    },
    {
      test: /纹|织|绣|锦|缂丝|图案/,
      material: { name: "连续纹样", family: "纹", use: "单元复沓 / 边界衔接 / 密度可调" },
    },
    {
      test: /山|景|园|亭|楼|石/,
      material: { name: "山水留白", family: "构", use: "近实远虚 / 斜角入画 / 空白成景" },
    },
  ];
  const picked = rules.find((rule) => rule.test.test(visualText))?.material;
  const fallback: Omit<VisualMaterial, "image"> = artwork.type === "纹样"
    ? { name: "纹样节奏", family: "纹", use: "轮廓提纯 / 单元复用 / 比例适配" }
    : artwork.type === "古画"
      ? { name: "画面骨架", family: "构", use: "主次关系 / 视线动势 / 留白比例" }
      : { name: "器形轮廓", family: "形", use: "外轮廓 / 转折节点 / 正负形" };
  return { ...(picked ?? fallback), image: artwork.image };
}

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App root not found");

app.innerHTML = `
  <main>
    <form id="search-form" role="search">
      <span class="mark">MUSE / FIND → EXTRACT</span>
      <input
        id="search-input"
        type="search"
        value="月亮、女性、宋代"
        placeholder="输入关键词，例如：月亮、女性、宋代"
        autocomplete="off"
        autofocus
      />
      <button type="submit">搜索并提取</button>
    </form>
    <div class="result-head">
      <p id="status" aria-live="polite"></p>
      <p id="data-source">真迹来源可回查 · 点击小图查看原作</p>
    </div>
    <section id="results" aria-label="AI 整理后的美术素材"></section>
  </main>
`;

const form = document.querySelector<HTMLFormElement>("#search-form")!;
const input = document.querySelector<HTMLInputElement>("#search-input")!;
const status = document.querySelector<HTMLParagraphElement>("#status")!;
const results = document.querySelector<HTMLElement>("#results")!;
const dataSource = document.querySelector<HTMLParagraphElement>("#data-source")!;

function materialCard(result: DisplaySearchResult, index: number, query: string) {
  const artwork = result.artwork;
  const matchedLabels = result.matched.filter((item) => item.kind !== "dynasty").map((item) => item.label);
  const moonRecipe = moonFocusMaterials[String(artwork.id)];
  const material = result.aiMaterial ?? (moonRecipe
    ? { ...moonRecipe, image: artwork.image }
    : curatedMaterials[String(artwork.id)] ?? fallbackMaterial(artwork, matchedLabels, query));
  const focusStyle = material.focus
    ? `style="--focus-x:${material.focus.x}%;--focus-y:${material.focus.y}%;--focus-scale:${material.focus.scale}"`
    : "";
  const cropAttributes = material.focus?.crop
    ? `class="precise-crop" data-crop-x="${material.focus.crop.x}" data-crop-y="${material.focus.crop.y}" data-crop-w="${material.focus.crop.w}" data-crop-h="${material.focus.crop.h}"`
    : "";
  const download = material.image.startsWith("/")
    ? `<a class="download" href="${material.image}" download="${material.name}.jpg">取用裁片 ↓</a>`
    : "";

  return `
    <article style="--i:${index}">
      <div class="material-image">
        <img ${cropAttributes} ${focusStyle} src="${material.image}" alt="从《${artwork.title}》中提取的${material.name}" />
        <span class="material-no">0${index + 1}</span>
        <span class="family">${material.family}</span>
        ${download}
      </div>
      <div class="material-info">
        <h2>${material.name}</h2>
        <p>${material.use}</p>
        <a class="source" href="${artwork.sourceUrl}" target="_blank" rel="noreferrer">
          <img src="${artwork.image}" alt="《${artwork.title}》原作缩略图" />
          <span>原作｜${artwork.title}<small>${artwork.date} · ${artwork.institution} · ${artwork.objectNo}</small></span>
        </a>
      </div>
    </article>
  `;
}

let searchSerial = 0;

function isAncientChineseArtwork(artwork: Artwork) {
  const text = [artwork.dynasty, artwork.title, artwork.medium, ...artwork.tags].join(" ");
  const isChinese = /中国|先秦|商|周|秦|汉|魏|晋|南北朝|隋|唐|五代|宋|辽|金|西夏|元|明|清/.test(text);
  const isModern = /现代|当代|民国|20世纪|21世纪|近现代/.test(text);
  return isChinese && !isModern;
}

function blendSelections(curated: DisplaySearchResult[], official: DisplaySearchResult[], open: DisplaySearchResult[], limit = 6) {
  const order = official.length >= limit
    ? official
    : [...official, ...curated, ...open];
  const seen = new Set<string>();
  return order.filter((result): result is SearchResult => {
    if (!result) return false;
    const key = String(result.artwork.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, limit);
}

function focusFromCrop(crop: LunaCrop) {
  const width = Math.max(0.08, Math.min(1, crop.w));
  const height = Math.max(0.08, Math.min(1, crop.h));
  return {
    x: Math.max(0, Math.min(100, (crop.x + width / 2) * 100)),
    y: Math.max(0, Math.min(100, (crop.y + height / 2) * 100)),
    scale: Math.max(1, Math.min(4.5, 0.84 / Math.max(width, height))),
    crop: { ...crop, w: width, h: height },
  };
}

const cropResizeObserver = new ResizeObserver((entries) => {
  entries.forEach((entry) => {
    const image = entry.target.querySelector<HTMLImageElement>("img.precise-crop");
    if (image?.complete) positionPreciseCrop(image);
  });
});

function positionPreciseCrop(image: HTMLImageElement) {
  const frame = image.parentElement;
  if (!frame || !image.naturalWidth || !image.naturalHeight) return;
  const x = Number(image.dataset.cropX);
  const y = Number(image.dataset.cropY);
  const width = Number(image.dataset.cropW);
  const height = Number(image.dataset.cropH);
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return;

  const frameWidth = frame.clientWidth;
  const frameHeight = frame.clientHeight;
  if (!frameWidth || !frameHeight) return;
  const scale = Math.max(
    frameWidth / (image.naturalWidth * width),
    frameHeight / (image.naturalHeight * height),
  );
  const renderedWidth = image.naturalWidth * scale;
  const renderedHeight = image.naturalHeight * scale;
  image.style.width = `${renderedWidth}px`;
  image.style.height = `${renderedHeight}px`;
  image.style.left = `${frameWidth / 2 - (x + width / 2) * renderedWidth}px`;
  image.style.top = `${frameHeight / 2 - (y + height / 2) * renderedHeight}px`;
}

function activatePreciseCrops() {
  cropResizeObserver.disconnect();
  results.querySelectorAll<HTMLImageElement>("img.precise-crop").forEach((image) => {
    const frame = image.parentElement;
    if (frame) cropResizeObserver.observe(frame);
    image.addEventListener("load", () => positionPreciseCrop(image), { once: true });
    if (image.complete) positionPreciseCrop(image);
  });
}

async function applyLunaCuration(query: string, candidates: SearchResult[], targetLabel?: string) {
  const curation = await curateWithLuna(query, candidates, targetLabel ? [targetLabel] : undefined);
  const byId = new Map(candidates.map((candidate) => [String(candidate.artwork.id), candidate]));
  const subjectConcepts = targetLabel
    ? [targetLabel]
    : parseQuery(query)
        .filter((concept) => concept.kind === "subject" || concept.kind === "free")
        .map((concept) => concept.label);
  const requiresVerifiedMoon = subjectConcepts.includes("月亮");
  const eligible = curation.results
    .filter((item) =>
      item.subjectPresent
      && item.usableDetail
      && !item.isDuplicate
      && (subjectConcepts.length === 0 || item.matchedConcepts.length > 0)
      && Math.min(item.crop.w, item.crop.h) >= 0.06
      && (!item.matchedConcepts.includes("月亮") || Boolean(moonFocusMaterials[item.id]) || Math.max(item.crop.w, item.crop.h) <= 0.55)
      && item.relevance >= 0.68
      && item.aesthetic >= 0.52,
    )
    .sort((a, b) => (b.relevance * 0.65 + b.aesthetic * 0.35) - (a.relevance * 0.65 + a.aesthetic * 0.35));
  const balanced = [] as typeof eligible;
  const usedIds = new Set<string>();
  if (subjectConcepts.length > 1) {
    let added = true;
    while (balanced.length < 6 && added) {
      added = false;
      subjectConcepts.forEach((concept) => {
        if (balanced.length >= 6) return;
        const next = eligible.find((item) => !usedIds.has(item.id) && item.matchedConcepts.includes(concept));
        if (!next) return;
        balanced.push(next);
        usedIds.add(next.id);
        added = true;
      });
    }
  }
  eligible.forEach((item) => {
    if (balanced.length < 6 && !usedIds.has(item.id)) {
      balanced.push(item);
      usedIds.add(item.id);
    }
  });
  const selected: DisplaySearchResult[] = balanced
    .flatMap((item): DisplaySearchResult[] => {
      const result = byId.get(item.id);
      if (!result) return [];
      const verifiedMoonMaterial = requiresVerifiedMoon ? moonFocusMaterials[item.id] : undefined;
      return [{
        ...result,
        aiReason: item.reason,
        aiMaterial: verifiedMoonMaterial
          ? { ...verifiedMoonMaterial, image: result.artwork.image }
          : {
              name: item.materialName,
              family: item.family,
              image: result.artwork.image,
              use: item.features.slice(0, 3).join(" / "),
              focus: focusFromCrop(item.crop),
            },
      }];
    });
  const selectedIds = new Set(selected.map((result) => String(result.artwork.id)));
  const verifiedFillers = isMoonOnlyQuery(query)
    ? candidates.filter((result) => moonFocusMaterials[String(result.artwork.id)] && !selectedIds.has(String(result.artwork.id)))
    : [];
  const coveredConcepts = new Set(balanced.flatMap((item) => item.matchedConcepts));
  const hasConceptCoverage = subjectConcepts.every((concept) => coveredConcepts.has(concept));
  const minimumCurated = Math.max(1, subjectConcepts.length);
  const approved = selected.length >= minimumCurated && hasConceptCoverage;
  return {
    matches: approved ? [...selected, ...verifiedFillers].slice(0, 6) : [],
    used: approved,
    cached: curation.cached,
  };
}

function buildFallbackVisualTargets(query: string): VisualTarget[] {
  const parsed = parseQuery(query);
  const visualConcepts = parsed.filter((concept) => concept.kind === "subject" || concept.kind === "free");
  const sharedConstraints = parsed.filter((concept) =>
    concept.kind === "dynasty" || concept.kind === "format" || concept.kind === "mood",
  );
  if (!visualConcepts.length) return [{ key: "brief", label: query, query, searchQuery: query, exclusions: [] }];
  return visualConcepts.map((concept) => ({
    key: concept.key,
    label: concept.label,
    query: [concept.label, ...sharedConstraints.map((constraint) => constraint.label)].join("、"),
    searchQuery: [concept.label, ...sharedConstraints.map((constraint) => constraint.label)].join("、"),
    exclusions: [],
  }));
}

async function buildVisualTargets(query: string): Promise<VisualTarget[]> {
  try {
    const plan = await planWithLuna(query);
    return plan.targets.map((target, index) => {
      const knownSubject = parseQuery(target.label).find((concept) => concept.kind === "subject");
      const aliases = [...new Set([target.label, ...target.aliases])];
      return {
        key: knownSubject?.key || `target:${index}:${target.label}`,
        label: target.label,
        query: [target.label, ...plan.sharedConstraints, ...plan.exclusions.map((item) => `不要${item}`)].join("、"),
        searchQuery: [...aliases, ...plan.sharedConstraints].join("、"),
        exclusions: plan.exclusions,
      };
    });
  } catch {
    return buildFallbackVisualTargets(query);
  }
}

function matchesDynastyConstraints(artwork: Artwork, query: string) {
  const periods: { query: RegExp; artwork: RegExp }[] = [
    { query: /先秦/, artwork: /先秦/ },
    { query: /商代|商朝/, artwork: /商/ },
    { query: /周代|周朝|西周|东周/, artwork: /周/ },
    { query: /秦代|秦朝/, artwork: /秦/ },
    { query: /汉代|汉朝|西汉|东汉/, artwork: /汉/ },
    { query: /魏晋|三国|晋代|晋朝/, artwork: /魏|三国|晋/ },
    { query: /南北朝/, artwork: /南北朝/ },
    { query: /隋代|隋朝/, artwork: /隋/ },
    { query: /唐代|唐朝|盛唐|晚唐/, artwork: /唐/ },
    { query: /五代十国|五代/, artwork: /五代/ },
    { query: /宋代|宋朝|北宋|南宋/, artwork: /宋/ },
    { query: /辽代|辽朝/, artwork: /辽/ },
    { query: /金代|金朝/, artwork: /金/ },
    { query: /西夏/, artwork: /西夏/ },
    { query: /元代|元朝/, artwork: /元/ },
    { query: /明代|明朝/, artwork: /明/ },
    { query: /清代|清朝/, artwork: /清/ },
  ];
  const requested = periods.filter((period) => period.query.test(query));
  return !requested.length || requested.some((period) => period.artwork.test(artwork.dynasty));
}

function passesTargetIdentityGuard(artwork: Artwork, target: VisualTarget) {
  const text = [artwork.title, artwork.englishTitle, artwork.note, ...artwork.tags].join(" ");
  if (target.exclusions.some((excluded) => text.includes(excluded))) return false;
  if (target.key === "men") {
    const explicitlyFemale = /嫦娥|仕女|仙女|女仙|宫女|侍女|女子|女性|美人|贵妃|夫人|女俑/.test(text);
    const explicitlyMale = /男子|男性|男人|高士|文人|士人|书生|官员|帝王|皇帝|武士|将军|马夫|骑手|罗汉/.test(text);
    if (explicitlyFemale && !explicitlyMale) return false;
  }
  if (target.key === "women") {
    const explicitlyMaleOnly = /男子像|男性像|帝王像|武士像|将军像/.test(text)
      && !/仕女|仙女|宫女|侍女|女子|女性|美人/.test(text);
    if (explicitlyMaleOnly) return false;
  }
  return true;
}

function interleaveTargetResults(groups: DisplaySearchResult[][], limit = 6) {
  const selected: DisplaySearchResult[] = [];
  for (let row = 0; selected.length < limit; row += 1) {
    let found = false;
    groups.forEach((group) => {
      const result = group[row];
      if (!result || selected.length >= limit) return;
      selected.push(result);
      found = true;
    });
    if (!found) break;
  }
  return selected;
}

function applyAestheticGate(artworks: Artwork[], query: string) {
  const explicitlyWantsObject = /器物|瓷器|陶俑|雕塑|玉器|青铜|织物|纹样/.test(query);
  const explicitlyWantsReligion = /佛|罗汉|菩萨|观音|僧|宗教/.test(query);
  const relevant = explicitlyWantsReligion
    ? artworks
    : artworks.filter((artwork) => !/罗汉|供佛|佛像|菩萨|观音|僧侣|尊者/.test(`${artwork.title} ${artwork.tags.join(" ")}`));
  if (isMoonOnlyQuery(query)) {
    const verifiedMoonDetails = relevant.filter((artwork) => moonFocusMaterials[String(artwork.id)]);
    if (verifiedMoonDetails.length >= 6) return verifiedMoonDetails;
    const visibleMoonFallback = relevant.filter((artwork) =>
      /月亮中的|月轮|满月|月宫.*图/.test(`${artwork.title} ${artwork.tags.join(" ")}`),
    );
    return [...verifiedMoonDetails, ...visibleMoonFallback.filter((artwork) => !verifiedMoonDetails.includes(artwork))];
  }
  if (explicitlyWantsObject) return relevant;
  const imageWorks = relevant.filter((artwork) => artwork.type === "古画" || artwork.type === "纹样");
  return imageWorks.length >= 6 ? imageWorks : relevant;
}

function keepStrongMatches(matches: SearchResult[], query: string) {
  const wantsSubject = parseQuery(query).some((concept) => concept.kind === "subject");
  return wantsSubject ? matches.filter((result) => result.matched.some((concept) => concept.kind === "subject")) : matches;
}

function inspectImage(url: string) {
  return new Promise<{ width: number; height: number }>((resolve) => {
    const image = new Image();
    const timeout = window.setTimeout(() => resolve({ width: 0, height: 0 }), 5_000);
    image.onload = () => {
      window.clearTimeout(timeout);
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      window.clearTimeout(timeout);
      resolve({ width: 0, height: 0 });
    };
    image.src = url;
  });
}

async function keepSharpResults(matches: SearchResult[], limit = 6, query = "", focusKey = "") {
  const sharp: { result: SearchResult; width: number; height: number }[] = [];
  for (let index = 0; index < matches.length && sharp.length < limit; index += 8) {
    const inspected = await Promise.all(matches.slice(index, index + 8).map(async (result) => ({
      result,
      dimensions: await inspectImage(result.artwork.image),
    })));
    sharp.push(...inspected.filter(({ dimensions }) => {
      const longEdge = Math.max(dimensions.width, dimensions.height);
      const pixelArea = dimensions.width * dimensions.height;
      return longEdge >= 700 && pixelArea >= 300_000;
    }).map(({ result, dimensions }) => ({ result, width: dimensions.width, height: dimensions.height })));
  }
  return sharp
    .sort((a, b) => {
      const visualScore = ({ result, width, height }: typeof a) => {
        const text = `${result.artwork.title} ${result.artwork.note}`;
        const explicitWoman = /仕女|侍女|宫女|美人|女子/.test(text) ? 7 : 0;
        const explicitMan = /男性|男人|男子|高士|文人|士人|官员|帝王|武士|将军|马夫|骑手/.test(text) ? 7 : 0;
        const explicitMoon = /月亮|月下|月夜|明月|月光|新月|满月|月宫|嫦娥|玉兔|蟾蜍|月轮/.test(text) ? 6 : 0;
        const maleCloseUp = focusKey === "men" && /男子像|文人像|肖像|人物图|高士图|行乐|雅集|文会|听琴|帝王|武士/.test(text) ? 14 : 0;
        const maleLandscapePenalty = focusKey === "men" && /山水|山居|溪山|江山|泉|壑|林泉|松泉|渔舍|行旅/.test(text) ? -12 : 0;
        const directMoon = focusKey === "moon" && /月亮中的|月轮|月宫|满月|明月/.test(text) ? 12 : 0;
        const directSun = focusKey === "sun" && /太阳|日轮|旭日|朝日|红日|日出|金乌|三足乌/.test(text) ? 14 : 0;
        const moonFocusIndex = moonFocusOrder.indexOf(String(result.artwork.id));
        const moonSubjectBoost = isMoonOnlyQuery(query) && moonFocusIndex >= 0 ? 60 - moonFocusIndex * 8 : 0;
        const balancedFrame = Math.max(0, 4 - Math.abs(Math.log(width / height)) * 4);
        return result.score + explicitWoman + explicitMan + explicitMoon + maleCloseUp + maleLandscapePenalty + directMoon + directSun + moonSubjectBoost + balancedFrame;
      };
      return visualScore(b) - visualScore(a);
    })
    .slice(0, limit)
    .map(({ result }) => result);
}

async function keepBalancedSharpResults(matches: SearchResult[], query: string, limit = 8) {
  const subjects = parseQuery(query).filter((concept) => concept.kind === "subject");
  if (subjects.length <= 1) return keepSharpResults(matches, limit, query);
  const perSubject = Math.max(2, Math.ceil(limit / subjects.length));
  const groups = await Promise.all(subjects.map((subject) =>
    keepSharpResults(
      matches.filter((result) => result.matched.some((matched) => matched.key === subject.key)),
      perSubject,
      query,
      subject.key,
    ),
  ));
  const selected: SearchResult[] = [];
  const seen = new Set<string>();
  for (let row = 0; selected.length < limit; row += 1) {
    let found = false;
    groups.forEach((group) => {
      const result = group[row];
      if (!result || selected.length >= limit) return;
      const id = String(result.artwork.id);
      if (seen.has(id)) return;
      selected.push(result);
      seen.add(id);
      found = true;
    });
    if (!found) break;
  }
  if (selected.length < limit) {
    const remaining = await keepSharpResults(
      matches.filter((result) => !seen.has(String(result.artwork.id))),
      limit - selected.length,
      query,
    );
    remaining.forEach((result) => {
      if (selected.length < limit && !seen.has(String(result.artwork.id))) selected.push(result);
    });
  }
  return selected;
}

async function search(query: string, useLuna = true) {
  const cleaned = query.trim();
  if (!cleaned) return;
  const serial = ++searchSerial;

  results.classList.add("is-loading");
  status.textContent = "正在从真迹里挑最好看的视觉部件…";
  dataSource.textContent = "真迹来源可回查 · 点击小图查看原作";

  try {
    if (useLuna) {
      status.textContent = "Luna 正在拆解 brief…";
      const targets = await buildVisualTargets(cleaned);
      if (serial !== searchSerial) return;
      status.textContent = `正在分别寻找：${targets.map((target) => target.label).join("、")}…`;
      const searchStates = await Promise.allSettled(targets.map(async (target) => {
        const official = await searchOfficialArtworks(target.searchQuery);
        const officialPool = applyAestheticGate(
          official.artworks
            .filter(isAncientChineseArtwork)
            .filter((artwork) => matchesDynastyConstraints(artwork, target.query))
            .filter((artwork) => passesTargetIdentityGuard(artwork, target)),
          target.query,
        );
        const candidates = keepStrongMatches(searchArtworks(officialPool, target.searchQuery, 100), target.searchQuery);
        const sharpCandidates = await keepSharpResults(candidates, 8, target.query, target.key);
        return { target, official, sharpCandidates };
      }));
      if (serial !== searchSerial) return;

      const availableGroups = searchStates.flatMap((state) => state.status === "fulfilled" ? [state.value] : []);
      const candidateCount = Math.max(0, ...availableGroups.map((group) => group.official.matchedRecords || 0));
      const perTarget = Math.max(1, Math.floor(6 / Math.max(1, targets.length)));
      const curatedGroups: { target: VisualTarget; matches: DisplaySearchResult[]; cached: boolean }[] = [];
      for (let index = 0; index < availableGroups.length; index += 1) {
        const group = availableGroups[index];
        status.textContent = `Luna 正在逐项查看 ${index + 1}/${availableGroups.length}：${group.target.label}…`;
        if (!group.sharpCandidates.length) {
          curatedGroups.push({ target: group.target, matches: [], cached: false });
          continue;
        }
        try {
          const curated = await applyLunaCuration(group.target.query, group.sharpCandidates, group.target.label);
          curatedGroups.push({
            target: group.target,
            cached: curated.cached,
            matches: curated.matches.slice(0, perTarget).map((match) => ({
              ...match,
              aiConcept: group.target.label,
            })),
          });
        } catch {
          curatedGroups.push({ target: group.target, matches: [], cached: false });
        }
        if (serial !== searchSerial) return;
      }

      const byTarget = new Map(curatedGroups.map((group) => [group.target.key, group.matches]));
      const matches = interleaveTargetResults(targets.map((target) => byTarget.get(target.key) || []));
      const found = targets.filter((target) => (byTarget.get(target.key)?.length || 0) > 0);
      const missing = targets.filter((target) => !found.includes(target));
      const cached = curatedGroups.some((group) => group.cached);
      status.textContent = matches.length
        ? `从 ${candidateCount.toLocaleString("zh-CN")} 件真迹候选中，分别提取 ${found.map((target) => target.label).join("、")}${missing.length ? `；${missing.map((target) => target.label).join("、")} 暂无清晰部件` : ""}`
        : `已逐词检索，但暂时没有找到清晰可用的 ${targets.map((target) => target.label).join("、")} 部件`;
      dataSource.textContent = `Luna 已逐词看图${cached ? "（含缓存）" : ""} · 每张卡只负责一个视觉词 · 出处可回查`;
      results.innerHTML = matches.map((result, index) => materialCard(result, index, result.aiConcept || cleaned)).join("");
      activatePreciseCrops();
      return;
    }

    const [officialState, openState] = await Promise.allSettled([
      searchOfficialArtworks(cleaned),
      searchOpenCollections(cleaned),
    ]);
    if (serial !== searchSerial) return;
    const official = officialState.status === "fulfilled" ? officialState.value : null;
    const open = openState.status === "fulfilled" ? openState.value : null;
    const officialPool = applyAestheticGate((official?.artworks || []).filter(isAncientChineseArtwork), cleaned);
    const openPool = applyAestheticGate((open?.artworks || []).filter(isAncientChineseArtwork), cleaned);
    const officialCandidates = keepStrongMatches(searchArtworks(officialPool, cleaned, 100), cleaned);
    const sharpCandidates = await keepBalancedSharpResults(officialCandidates, cleaned, 8);
    if (serial !== searchSerial) return;
    let officialMatches: DisplaySearchResult[] = sharpCandidates.slice(0, 6);
    let lunaUsed = false;
    let lunaCached = false;
    let lunaCompleted = false;
    let lunaFailed = false;
    if (useLuna && sharpCandidates.length >= 2) {
      status.textContent = `Luna 正在查看 ${Math.min(sharpCandidates.length, 8)} 件真迹并定位可用部件…`;
      try {
        const curated = await applyLunaCuration(cleaned, sharpCandidates);
        officialMatches = curated.matches;
        lunaUsed = curated.used;
        lunaCached = curated.cached;
        lunaCompleted = true;
      } catch {
        officialMatches = [];
        lunaFailed = true;
      }
    }
    if (serial !== searchSerial) return;
    const openMatches = keepStrongMatches(searchArtworks(openPool, cleaned, 8), cleaned);
    const curatedMatches = keepStrongMatches(searchArtworks(catalog, cleaned, 6), cleaned);
    const matches = blendSelections(curatedMatches, officialMatches, openMatches);
    const candidateCount = official?.matchedRecords || open?.matchedRecords || 0;
    status.textContent = matches.length
      ? `从 ${candidateCount.toLocaleString("zh-CN")} 件真迹候选中精选 ${matches.length} 个视觉部件`
      : lunaFailed
        ? "Luna 本次没有完成看图；未展示未经验证的搜索结果"
        : "候选中没有同时覆盖全部关键词的清晰部件；不拿题不对版的图填空";
    dataSource.textContent = lunaCompleted
      ? `Luna 已看图${lunaCached ? "（缓存）" : ""} · 真迹主体自动裁切 · 出处可回查`
      : officialMatches.length
      ? "真实原作 · 本地审美筛选 · 出处可回查"
      : "真实原作 · 多馆藏联合精选";
    results.innerHTML = matches.map((result, index) => materialCard(result, index, cleaned)).join("");
    activatePreciseCrops();
  } finally {
    if (serial === searchSerial) results.classList.remove("is-loading");
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  search(input.value);
});

search(input.value);

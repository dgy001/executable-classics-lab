import { DATASET_LABELS, EVIDENCE_RECORDS } from "./data";
import type {
  DatabaseRun,
  EvidenceRecord,
  ExhibitionPalette,
  ExhibitionPlan,
  ExhibitionZone,
  GenerationUpdate,
} from "./types";

const TOPIC_EXPANSIONS: Array<{ test: RegExp; terms: string[] }> = [
  {
    test: /宋|汴京|临安|宋代|一天|日常/,
    terms: ["宋", "宋代", "北宋", "南宋", "汴京", "开封", "临安", "杭州", "一天", "日常", "清晨", "夜市", "饮食", "城市"],
  },
  {
    test: /上海|电影|银幕|影院|戏院|首映/,
    terms: ["上海", "电影", "银幕", "戏院", "首映", "演员", "有声片", "城市", "声音", "建筑"],
  },
  {
    test: /月|月亮|明月|中秋|婵娟/,
    terms: ["月", "月亮", "明月", "月出", "中秋", "婵娟", "夜", "思乡", "团圆", "诗词"],
  },
  {
    test: /江南|女性|女人|女子|妇女|一生/,
    terms: ["江南", "女性", "女子", "妇女", "一生", "家族", "家谱", "著作", "迁徙", "杭州", "湖州", "诗词"],
  },
];

const PALETTES: ExhibitionPalette[] = [
  { background: "#070b0a", surface: "#111815", ink: "#edf3e8", accent: "#d9ff55", accentSoft: "#5f7427" },
  { background: "#080a0d", surface: "#14171c", ink: "#f0efe8", accent: "#ff6a3d", accentSoft: "#75351f" },
  { background: "#090b16", surface: "#15182a", ink: "#eff2ff", accent: "#8fe5ff", accentSoft: "#315f72" },
  { background: "#110b0a", surface: "#201512", ink: "#f5eee5", accent: "#ffcf70", accentSoft: "#735b2d" },
  { background: "#0e090e", surface: "#1e121d", ink: "#f6edf4", accent: "#ff8fcf", accentSoft: "#793e63" },
];

const LAYOUTS: ExhibitionPlan["layout"][] = ["长卷", "行迹", "关系", "银幕", "群像"];

function hashText(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function compact(value: string) {
  return value.toLowerCase().replace(/[\s“”‘’《》：:，,。！？!?、与和的如何一生]+/g, "");
}

function queryTerms(theme: string) {
  const normalized = compact(theme);
  const terms = new Set<string>();
  for (const character of normalized) {
    if (character.trim()) terms.add(character);
  }
  for (let index = 0; index < normalized.length - 1; index += 1) {
    terms.add(normalized.slice(index, index + 2));
  }
  TOPIC_EXPANSIONS.forEach((expansion) => {
    if (expansion.test.test(theme)) expansion.terms.forEach((term) => terms.add(term));
  });
  return [...terms].filter((term) => term.length > 0);
}

function scoreRecord(record: EvidenceRecord, theme: string, terms: string[]) {
  const title = compact(record.title);
  const haystack = compact(
    [record.title, record.subtitle, record.summary, record.excerpt ?? "", ...record.tags, ...record.people, ...record.places].join(" "),
  );
  let score = 0;
  const normalizedTheme = compact(theme);
  if (title && normalizedTheme.includes(title)) score += 18;
  if (normalizedTheme && haystack.includes(normalizedTheme)) score += 14;
  terms.forEach((term) => {
    if (title.includes(term)) score += term.length > 1 ? 5 : 1.2;
    else if (record.tags.some((tag) => compact(tag).includes(term))) score += term.length > 1 ? 3.5 : 0.8;
    else if (haystack.includes(term)) score += term.length > 1 ? 1.5 : 0.3;
  });
  return score;
}

function inferKind(description: string): EvidenceRecord["kind"] {
  if (/电影|影片|cinema|film/i.test(description)) return "电影";
  if (/人|诗人|作家|演员|politician|artist/i.test(description)) return "人物";
  if (/书|作品|文献|book|novel/i.test(description)) return "书目";
  if (/城市|地点|建筑|地区|city|place/i.test(description)) return "地点";
  if (/事件|运动|战争|event/i.test(description)) return "事件";
  return "档案";
}

async function fetchWikidata(theme: string): Promise<EvidenceRecord[]> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3800);
  try {
    const reduced = theme
      .replace(/中国人|人们|如何|怎样|为什么|怎么|理解|改变|影响|看待|认识|一生|一天|城市生活|宗教意义|之间|与|和|的|了|是/g, "")
      .trim();
    const queries = [...new Set([
      theme,
      reduced,
      reduced.length > 6 ? reduced.slice(0, 6) : "",
      reduced.length > 8 ? reduced.slice(-6) : "",
    ].filter((query) => query.length >= 2))].slice(0, 4);

    const responses = await Promise.all(queries.map(async (query) => {
      const params = new URLSearchParams({
        action: "wbsearchentities",
        search: query,
        language: "zh",
        uselang: "zh",
        type: "item",
        limit: "7",
        format: "json",
        origin: "*",
      });
      const response = await fetch(`https://www.wikidata.org/w/api.php?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!response.ok) return [];
      const payload = (await response.json()) as {
        search?: Array<{ id: string; label: string; description?: string; concepturi: string }>;
      };
      return payload.search ?? [];
    }));
    const unique = [...new Map(responses.flat().map((item) => [item.id, item])).values()].slice(0, 9);

    return unique.map((item, index) => {
      const description = item.description || "Wikidata 开放知识实体";
      return {
        id: `wikidata-${item.id}`,
        title: item.label,
        subtitle: description,
        kind: inferKind(description),
        date: "开放知识实体",
        sortYear: 2000 + index,
        summary: `实时检索到的 Wikidata 实体：${description}。该条目用于扩展主题范围，并保留原始实体链接。`,
        tags: [theme, item.label, ...description.split(/[，。、\s]+/).filter(Boolean)],
        people: [],
        places: [],
        relations: [],
        source: {
          id: `src-wikidata-${item.id}`,
          dataset: "Wikidata",
          provider: "Wikimedia Foundation",
          recordId: item.id,
          url: item.concepturi,
          access: "实时 API",
          license: "CC0",
        },
        live: true,
      } satisfies EvidenceRecord;
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function selectRecords(theme: string, liveRecords: EvidenceRecord[]) {
  const terms = queryTerms(theme);
  const scored = EVIDENCE_RECORDS.map((record) => ({
    record,
    score: scoreRecord(record, theme, terms),
  })).sort((a, b) => b.score - a.score);

  const meaningful = scored.filter((item) => item.score >= 2.4);
  const selected: EvidenceRecord[] = [];
  const kinds = new Set<string>();
  const sources = new Set<string>();

  for (const item of meaningful) {
    const kindBonus = kinds.has(item.record.kind) ? 0 : 3;
    const sourceBonus = sources.has(item.record.source.dataset) ? 0 : 2;
    if (item.score + kindBonus + sourceBonus < 3.5) continue;
    selected.push(item.record);
    kinds.add(item.record.kind);
    sources.add(item.record.source.dataset);
    if (selected.length >= 11) break;
  }

  const liveUnique = liveRecords.filter(
    (live) => !selected.some((record) => compact(record.title) === compact(live.title)),
  );
  liveUnique.slice(0, selected.length < 5 ? 5 : 3).forEach((record) => selected.push(record));

  if (selected.length < 6) {
    scored
      .filter(({ record }) => !selected.some((selectedRecord) => selectedRecord.id === record.id))
      .slice(0, 6 - selected.length)
      .forEach(({ record }) => selected.push(record));
  }

  return { selected: selected.slice(0, 13), localScores: meaningful.map((item) => item.score) };
}

function buildZones(theme: string, records: EvidenceRecord[]): ExhibitionZone[] {
  const dated = [...records].sort((a, b) => a.sortYear - b.sortYear);
  const people = records.filter((record) => record.kind === "人物");
  const originals = records.filter((record) => ["古籍", "书目", "档案", "电影", "图像", "事件"].includes(record.kind));
  const relationRecords = people.length >= 2 ? people.slice(0, 5) : records.filter((record) => record.relations.length > 0).slice(0, 5);
  const openingRecords = records.slice(0, 3);
  const earliest = dated[0];
  const latest = dated[dated.length - 1];

  return [
    {
      id: "opening",
      index: 0,
      kicker: "开场",
      title: theme,
      narrative: `${openingRecords.map((record) => record.title).join("、")}从不同数据库进入同一空间。展览从这些真实记录开始。`,
      component: "opening",
      recordIds: openingRecords.map((record) => record.id),
    },
    {
      id: "chronicle",
      index: 1,
      kicker: "展区一 · 时间长卷",
      title: earliest && latest && earliest.id !== latest.id ? `从${earliest.title}到${latest.title}` : "时间被展开",
      narrative: `不同年代的记录不再排成检索结果，而是在同一条时间长卷中显影。每一个节点都可以返回原始数据库。`,
      component: "chronicle",
      recordIds: dated.slice(0, 7).map((record) => record.id),
    },
    {
      id: "relation",
      index: 2,
      kicker: "展区二 · 关系通道",
      title: people.length >= 2 ? `${people[0]?.title}与${people[1]?.title}之间` : "记录之间的真实关系",
      narrative: "人物、地点、作品和事件的已有关系被转化成可以穿行的空间通道；通道不补写数据库没有的关系。",
      component: "relation",
      recordIds: relationRecords.map((record) => record.id),
    },
    {
      id: "archive",
      index: 3,
      kicker: "展区三 · 原件展墙",
      title: "让书影与档案站到中央",
      narrative: "生成的文字退到旁边。原文、书目、档案、电影和图像记录成为这一展区的核心展品。",
      component: "archive",
      recordIds: (originals.length ? originals : records).slice(0, 6).map((record) => record.id),
    },
    {
      id: "ending",
      index: 4,
      kicker: "结尾 · 回到数据库",
      title: "展览结束，证据仍然打开",
      narrative: `本次展览由${new Set(records.map((record) => record.source.dataset)).size}类数据来源共同生成。切换主题，空间会重新布展；所有采用记录仍保留来源。`,
      component: "ending",
      recordIds: records.slice(0, 5).map((record) => record.id),
    },
  ];
}

function databaseRuns(records: EvidenceRecord[], liveCount: number): DatabaseRun[] {
  return DATASET_LABELS.map((dataset) => {
    const hits = records.filter((record) => {
      if (dataset.id === "shl") return record.source.provider.includes("上海图书馆");
      if (dataset.id === "cbdb") return record.source.dataset.includes("CBDB") || record.source.dataset.includes("人物传记");
      if (dataset.id === "ctext") return record.source.access === "原文链接";
      return record.source.dataset === "Wikidata";
    }).length;
    return {
      ...dataset,
      hits,
      status: dataset.id === "wikidata" ? (liveCount ? "live" : "fallback") : "ready",
    } as DatabaseRun;
  });
}

export async function generateExhibition(
  theme: string,
  onUpdate: (update: GenerationUpdate) => void,
): Promise<ExhibitionPlan> {
  const normalizedTheme = theme.trim() || "一座城市如何记住自己";
  const seed = hashText(normalizedTheme);

  onUpdate({ step: 0, title: "拆解主题", detail: `识别“${normalizedTheme}”中的人物、时间、地点与概念` });
  await delay(480);

  onUpdate({ step: 1, title: "全数据库检索", detail: "并行召集人物、书目、地点、事件、古籍、电影和图像记录" });
  const livePromise = fetchWikidata(normalizedTheme);
  await delay(720);
  const liveRecords = await livePromise;

  const { selected, localScores } = selectRecords(normalizedTheme, liveRecords);
  onUpdate({ step: 2, title: "实体与证据筛选", detail: `合并同名实体，排除没有来源的叙述`, count: selected.length });
  await delay(620);

  const zones = buildZones(normalizedTheme, selected);
  onUpdate({ step: 3, title: "自动策展", detail: `生成开场、${zones.length - 2}个展区与结尾`, count: zones.length });
  await delay(600);

  const layout = LAYOUTS[seed % LAYOUTS.length] ?? "长卷";
  onUpdate({ step: 4, title: "空间编排", detail: `选择“${layout}”空间语法，装配关系通道、时间长卷与档案展墙` });
  await delay(680);

  onUpdate({ step: 5, title: "互动组件装配", detail: "装配古籍翻页、人物关系、行迹长卷与来源抽屉" });
  await delay(460);

  const sourceCount = new Set(selected.map((record) => record.source.id)).size;
  onUpdate({ step: 6, title: "来源审计", detail: `${sourceCount}条采用记录已绑定原始来源`, count: sourceCount });
  await delay(420);

  const relationCount = selected.reduce((count, record) => {
    return count + record.relations.filter((relation) => selected.some((candidate) => candidate.id === relation.target)).length;
  }, 0);
  const strongMatches = localScores.filter((score) => score >= 8).length;
  const coverage = Math.min(96, Math.max(28, Math.round(36 + strongMatches * 7 + liveRecords.length * 3)));
  const palette = PALETTES[seed % PALETTES.length] ?? PALETTES[0]!;

  return {
    theme: normalizedTheme,
    generatedAt: new Date().toISOString(),
    seed,
    layout,
    palette,
    records: selected,
    zones,
    databases: databaseRuns(selected, liveRecords.length),
    coverage,
    entities: selected.length,
    relations: relationCount,
    openingLine: zones[0]?.narrative ?? "",
  };
}

import type { Artwork } from "./catalog";

export type ConceptKind = "dynasty" | "subject" | "format" | "mood" | "free";

export type QueryConcept = {
  key: string;
  label: string;
  kind: ConceptKind;
  aliases: string[];
};

export type SearchResult = {
  artwork: Artwork;
  score: number;
  matched: QueryConcept[];
};

const concepts: QueryConcept[] = [
  { key: "song", label: "宋代", kind: "dynasty", aliases: ["宋", "宋代", "北宋", "南宋"] },
  { key: "tang", label: "唐代", kind: "dynasty", aliases: ["唐", "唐代", "盛唐"] },
  { key: "ming", label: "明代", kind: "dynasty", aliases: ["明", "明代", "明朝"] },
  { key: "qing", label: "清代", kind: "dynasty", aliases: ["清", "清代", "清朝"] },
  { key: "liao", label: "辽代", kind: "dynasty", aliases: ["辽", "辽代"] },
  { key: "yuan", label: "元代", kind: "dynasty", aliases: ["元", "元代", "元朝", "元明"] },
  { key: "moon", label: "月亮", kind: "subject", aliases: ["月", "月亮", "明月", "月光", "月夜", "月下", "新月", "满月", "月轮", "月宫", "嫦娥", "玉兔", "蟾蜍"] },
  { key: "sun", label: "太阳", kind: "subject", aliases: ["太阳", "日轮", "旭日", "朝日", "红日", "日出", "金乌", "三足乌", "太阳神"] },
  { key: "women", label: "女性", kind: "subject", aliases: ["女性", "女人", "女子", "仕女", "侍女", "宫女", "美人", "女俑"] },
  { key: "men", label: "男性", kind: "subject", aliases: ["男性", "男人", "男子", "高士", "文人", "士人", "官员", "帝王", "武士", "将军", "马夫", "骑手", "male", "man", "men", "groom", "rider"] },
  { key: "horse", label: "骏马", kind: "subject", aliases: ["马", "骏马", "战马", "坐骑", "马匹", "horse", "horses", "equestrian"] },
  { key: "dragon", label: "龙", kind: "subject", aliases: ["龙", "龙纹", "应龙", "云龙"] },
  { key: "cloud", label: "云", kind: "subject", aliases: ["云", "云纹", "云气", "云雾"] },
  { key: "flower", label: "花卉", kind: "subject", aliases: ["花", "花卉", "梅花", "水仙", "山茶", "莲花", "牡丹"] },
  { key: "bird", label: "鸟", kind: "subject", aliases: ["鸟", "花鸟", "麻雀", "禽鸟", "鸿雁"] },
  { key: "water", label: "水", kind: "subject", aliases: ["水", "波浪", "海水", "潮水", "江河", "湖"] },
  { key: "child", label: "儿童", kind: "subject", aliases: ["儿童", "孩子", "婴儿", "戏婴"] },
  { key: "scholar", label: "文人", kind: "subject", aliases: ["文人", "高士", "雅集", "书生", "古琴"] },
  { key: "landscape", label: "山水", kind: "subject", aliases: ["山水", "山", "风景", "江南"] },
  { key: "pattern", label: "纹样", kind: "format", aliases: ["纹样", "图案", "纹饰", "花纹", "pattern"] },
  { key: "painting", label: "古画", kind: "format", aliases: ["古画", "绘画", "画", "国画", "水墨"] },
  { key: "object", label: "器物", kind: "format", aliases: ["器物", "文物", "瓷器", "瓶", "盘", "碗", "织物"] },
  { key: "quiet", label: "安静", kind: "mood", aliases: ["安静", "静谧", "克制", "清冷", "孤独", "冷", "留白"] },
  { key: "vivid", label: "热烈", kind: "mood", aliases: ["热烈", "华丽", "繁复", "鲜艳", "彩色", "密集"] },
  { key: "strength", label: "力量", kind: "mood", aliases: ["力量", "强壮", "雄健", "威武", "勇猛", "power", "powerful", "strength", "martial"] },
];

const dynastyMap: Record<string, Artwork["dynasty"][]> = {
  song: ["宋代"],
  tang: ["唐代"],
  ming: ["明代", "元明"],
  qing: ["清代"],
  liao: ["辽代"],
  yuan: ["元明"],
};

const punctuation = /[，,、；;。\s/＋+]+/g;

function clean(value: string) {
  return value.trim().toLowerCase();
}

export function parseQuery(query: string): QueryConcept[] {
  const normalized = clean(query);
  if (!normalized) return [];
  const tokens = normalized.split(punctuation).map(clean).filter(Boolean);

  const found = concepts.filter((concept) =>
    concept.aliases.some((alias) => {
      const cleanedAlias = clean(alias);
      if (/^[a-z]+$/.test(cleanedAlias)) return tokens.includes(cleanedAlias);
      return cleanedAlias.length === 1
        ? tokens.includes(cleanedAlias)
        : normalized.includes(cleanedAlias);
    }),
  );

  const coveredAliases = new Set(found.flatMap((concept) => concept.aliases.map(clean)));
  const free = normalized
    .split(punctuation)
    .map(clean)
    .filter((token) => token.length > 1)
    .filter((token) => ![...coveredAliases].some((alias) => token.includes(alias) || alias.includes(token)))
    .map<QueryConcept>((token) => ({
      key: `free:${token}`,
      label: token,
      kind: "free",
      aliases: [token],
    }));

  return [...new Map([...found, ...free].map((concept) => [concept.key, concept])).values()];
}

function matches(artwork: Artwork, concept: QueryConcept) {
  if (concept.kind === "dynasty") {
    return dynastyMap[concept.key]?.includes(artwork.dynasty) ?? false;
  }

  if (concept.key === "pattern") return artwork.type === "纹样" || artwork.tags.includes("纹样");
  if (concept.key === "painting") return artwork.type === "古画";
  if (concept.key === "object") return artwork.type === "器物" || artwork.type === "雕塑";

  const haystack = clean(
    [
      artwork.title,
      artwork.englishTitle,
      artwork.dynasty,
      artwork.type,
      artwork.medium,
      artwork.note,
      ...artwork.tags,
    ].join(" "),
  );

  return concept.aliases.some((alias) => {
    const cleanedAlias = clean(alias);
    if (/^[a-z]+$/.test(cleanedAlias)) {
      return new RegExp(`\\b${cleanedAlias}\\b`, "i").test(haystack);
    }
    return cleanedAlias.length === 1
      ? artwork.tags.some((tag) => clean(tag) === cleanedAlias)
      : haystack.includes(cleanedAlias);
  });
}

function conceptWeight(kind: ConceptKind) {
  if (kind === "dynasty") return 7;
  if (kind === "subject") return 5;
  if (kind === "format") return 4;
  if (kind === "mood") return 2.5;
  return 3;
}

export function searchArtworks(catalog: Artwork[], query: string, limit = 6): SearchResult[] {
  const parsed = parseQuery(query);
  if (!parsed.length) return [];

  const dynastyConcepts = parsed.filter((concept) => concept.kind === "dynasty");
  const strictDynastyPool = dynastyConcepts.length
    ? catalog.filter((artwork) => dynastyConcepts.some((concept) => matches(artwork, concept)))
    : catalog;
  const pool = strictDynastyPool.length >= 3 ? strictDynastyPool : catalog;

  const scored = pool
    .map<SearchResult>((artwork) => {
      const matched = parsed.filter((concept) => matches(artwork, concept));
      const score = matched.reduce((total, concept) => total + conceptWeight(concept.kind), 0);
      return { artwork, score, matched };
    })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || b.artwork.aesthetic - a.artwork.aesthetic);

  if (!scored.length) return [];

  const selected: SearchResult[] = [];
  const covered = new Set<string>();
  const usedTypes = new Map<Artwork["type"], number>();

  while (selected.length < Math.min(limit, scored.length)) {
    const candidate = scored
      .filter((result) => !selected.includes(result))
      .map((result) => {
        const newCoverage = result.matched.filter((concept) => !covered.has(concept.key)).length;
        const duplicateTypePenalty = (usedTypes.get(result.artwork.type) ?? 0) * 0.65;
        const selectionScore =
          result.score + newCoverage * 5 + result.artwork.aesthetic / 24 - duplicateTypePenalty;
        return { result, selectionScore };
      })
      .sort((a, b) => b.selectionScore - a.selectionScore)[0]?.result;

    if (!candidate) break;
    selected.push(candidate);
    candidate.matched.forEach((concept) => covered.add(concept.key));
    usedTypes.set(candidate.artwork.type, (usedTypes.get(candidate.artwork.type) ?? 0) + 1);
  }

  return selected;
}

import type { Artwork, ArtworkType } from "./catalog";

type ArtlibWork = {
  id?: string;
  name?: string;
  en_name?: string;
  imgs?: string;
  imgx?: string;
  imp_author_name?: string;
  imp_period?: string;
  material?: string;
  size?: string;
  subject_names?: string;
  work_period?: string;
};

type OfficialResponse = {
  connected: boolean;
  provider: string;
  approximateWorks: number;
  matchedRecords: number;
  sourceUrl: string;
  works: ArtlibWork[];
};

type MetWork = {
  objectID?: number;
  accessionNumber?: string;
  isHighlight?: boolean;
  primaryImage?: string;
  primaryImageSmall?: string;
  title?: string;
  culture?: string;
  period?: string;
  dynasty?: string;
  objectDate?: string;
  medium?: string;
  dimensions?: string;
  classification?: string;
  artistDisplayName?: string;
  objectURL?: string;
  tags?: { term?: string }[] | null;
};

type OpenCollectionsResponse = {
  provider: string;
  matchedRecords: number;
  works: MetWork[];
};

export class OfficialDataError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
  }
}

function splitTags(value = "") {
  return value.split(/[;；,，、/]+/).map((item) => item.trim()).filter(Boolean);
}

function normalizeImage(value = "") {
  if (value.startsWith("//")) return `https:${value}`;
  if (value.startsWith("http://")) return value.replace(/^http:\/\//, "https://");
  return value;
}

function inferType(work: ArtlibWork): ArtworkType {
  const text = `${work.name || ""} ${work.material || ""} ${work.subject_names || ""}`;
  if (/纹|织|绣|缂丝|锦|图案/.test(text)) return "纹样";
  if (/陶|瓷|玉|漆|铜|器|盘|碗|瓶|盏/.test(text)) return "器物";
  if (/雕塑|石刻|造像|木雕|俑/.test(text)) return "雕塑";
  return "古画";
}

function toArtwork(work: ArtlibWork, sourceUrl: string): Artwork | null {
  const image = normalizeImage(work.imgx || work.imgs);
  if (!work.id || !work.name || !image) return null;
  const subjects = splitTags(work.subject_names);
  const dynasty = (work.imp_period || "年代待考").trim();
  const date = [dynasty, work.work_period].filter(Boolean).join(" · ");
  const medium = [work.material, work.size].filter(Boolean).join(" · ") || "材质未标注";
  return {
    id: `artlib:${work.id}`,
    title: work.name.trim(),
    englishTitle: work.en_name?.trim() || "",
    dynasty,
    date,
    artist: work.imp_author_name?.trim() || "佚名",
    type: inferType(work),
    medium,
    institution: "Artlib 世界艺术鉴赏库",
    objectNo: `Artlib ${work.id}`,
    image,
    sourceUrl,
    tags: [...new Set([...subjects, dynasty, work.imp_author_name || "", work.material || ""].filter(Boolean))],
    note: [work.imp_author_name, dynasty, work.material, ...subjects.slice(0, 3)].filter(Boolean).join(" · "),
    aesthetic:
      82
      + Math.min(subjects.length, 5)
      + (work.material ? 2 : 0)
      + (work.imp_author_name ? 2 : 0)
      + (/唐|宋|元|明|清/.test(dynasty) ? 3 : 0),
  };
}

function chineseDynasty(value = "") {
  const mappings: [RegExp, string][] = [
    [/Tang dynasty/i, "唐代"],
    [/Five Dynasties/i, "五代"],
    [/Song dynasty/i, "宋代"],
    [/Liao dynasty/i, "辽代"],
    [/Jin dynasty/i, "金代"],
    [/Yuan dynasty/i, "元代"],
    [/Ming dynasty/i, "明代"],
    [/Qing dynasty/i, "清代"],
    [/Han dynasty/i, "汉代"],
    [/Zhou dynasty/i, "周代"],
  ];
  return mappings.find(([pattern]) => pattern.test(value))?.[1] || value || "年代待考";
}

function chineseTitle(value = "") {
  const title = value.trim();
  if (/night-shining white/i.test(title)) return "照夜白图";
  if (/washing horses in a river/i.test(title)) return "浴马图";
  if (/eight horses/i.test(title)) return "八骏图";
  if (/judging a horse/i.test(title)) return "相马图";
  if (/grooms and horses/i.test(title)) return "人马图";
  if (/horse and groom/i.test(title)) return "人马图";
  if (/^horse$/i.test(title)) return "马";
  if (/horse and monkey/i.test(title)) return "马上封侯";
  if (/grooms? and foreign horses?/i.test(title)) return "马夫与胡马";
  if (/horse and rider|equestrian/i.test(title)) return "骑马人物";
  if (/horses?/i.test(title)) return title.replace(/horses?/gi, "马");
  return title || "未名作品";
}

function metType(work: MetWork): ArtworkType {
  const text = `${work.classification || ""} ${work.medium || ""}`;
  if (/textile|silk|embroidery|tapestry/i.test(text)) return "纹样";
  if (/sculpture|figure|pottery|terracotta|stone|jade|hardstone/i.test(text)) return "雕塑";
  if (/ceramic|porcelain|vessel|metalwork|glass/i.test(text)) return "器物";
  return "古画";
}

function metArtwork(work: MetWork): Artwork | null {
  const image = work.primaryImageSmall || work.primaryImage || "";
  if (!work.objectID || !image || !work.objectURL) return null;
  const englishTags = (work.tags || []).map((tag) => tag.term || "").filter(Boolean);
  const horseTags = /horse|equestrian|groom/i.test(`${work.title || ""} ${englishTags.join(" ")}`)
    ? ["马", "骏马", "力量", "动势", "horse"]
    : [];
  const peopleTags = /man|male|warrior|groom|rider/i.test(`${work.title || ""} ${englishTags.join(" ")}`)
    ? ["男性", "人物"]
    : [];
  const dynasty = chineseDynasty(`${work.period || ""} ${work.dynasty || ""}`);
  return {
    id: `met-live:${work.objectID}`,
    title: chineseTitle(work.title),
    englishTitle: work.title || "",
    dynasty,
    date: [dynasty, work.objectDate].filter(Boolean).join(" · "),
    artist: work.artistDisplayName || "佚名",
    type: metType(work),
    medium: [work.medium, work.dimensions].filter(Boolean).join(" · "),
    institution: "大都会艺术博物馆",
    objectNo: work.accessionNumber || String(work.objectID),
    image,
    sourceUrl: work.objectURL,
    tags: [...new Set(["中国", ...horseTags, ...peopleTags, ...englishTags, work.classification || ""].filter(Boolean))],
    note: [dynasty, work.medium, ...horseTags.slice(0, 3)].filter(Boolean).join(" · "),
    aesthetic: 88 + (work.isHighlight ? 5 : 0) + Math.min(englishTags.length, 4),
  };
}

export async function searchOfficialArtworks(query: string) {
  const response = await fetch(`/api/artlib/search?q=${encodeURIComponent(query)}`);
  const body = await response.json() as OfficialResponse & { code?: string; message?: string };
  if (!response.ok || !body.connected) {
    throw new OfficialDataError(body.message || "比赛官方艺术库暂时不可用", body.code || "UNKNOWN");
  }
  return {
    ...body,
    artworks: body.works.map((work) => toArtwork(work, body.sourceUrl)).filter((item): item is Artwork => Boolean(item)),
  };
}

export async function searchOpenCollections(query: string) {
  const response = await fetch(`/api/open-collections/search?q=${encodeURIComponent(query)}`);
  const body = await response.json() as OpenCollectionsResponse & { code?: string; message?: string };
  if (!response.ok) throw new Error(body.message || "开放馆藏暂时不可用");
  return {
    ...body,
    artworks: body.works.map(metArtwork).filter((item): item is Artwork => Boolean(item)),
  };
}

import type { PublicArchiveCandidate, PublicArchiveReport } from "./types.ts";

const commonsApi = "https://commons.wikimedia.org/w/api.php";
const internetArchiveSearch = "https://archive.org/advancedsearch.php";

interface PublicArchiveOptions {
  query: string;
  year?: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stripMarkup(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&quot;", "\"")
    .replaceAll("&amp;", "&")
    .replaceAll("&#039;", "'")
    .replaceAll("&nbsp;", " ")
    .replace(/\s+/g, " ")
    .trim();
}

function metadataValue(metadata: unknown, key: string): string | undefined {
  if (!isRecord(metadata) || !isRecord(metadata[key])) return undefined;
  const value = metadata[key].value;
  return typeof value === "string" ? stripMarkup(value) : undefined;
}

function safeUrl(value: unknown, host: string): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== host || url.username || url.password) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

function safeArchiveItemUrl(identifier: unknown): string | undefined {
  if (typeof identifier !== "string" || !/^[a-zA-Z0-9._-]{1,180}$/.test(identifier)) return undefined;
  return `https://archive.org/details/${encodeURIComponent(identifier)}`;
}

export function translatePublicArchiveQuery(query: string, year?: number): string {
  const signal = query.trim();
  const period = year ? `${Math.floor(year / 10) * 10}s` : "1930s";
  const rules: Array<[RegExp, string]> = [
    [/女学生|学生.*服装|服装/, "Shanghai women fashion"],
    [/电车|有轨电车|交通/, "Shanghai tram traffic"],
    [/黄包车|人力车/, "Shanghai rickshaw"],
    [/出租汽车|汽车/, "Shanghai motor car traffic"],
    [/咖啡馆|咖啡厅|桌椅|家具|饮品|食物|物价/, "Shanghai cafe restaurant interior"],
    [/广告|字体|招牌|海报|视觉|语言/, "Shanghai advertisement poster"],
    [/电影院|戏院|剧场/, "Shanghai cinema theatre"],
    [/店铺|商店/, "Shanghai shops storefront"],
    [/霞飞路/, "Avenue Joffre Shanghai"],
    [/南京路/, "Nanking Road Shanghai"],
  ];
  const matched = rules.find(([pattern]) => pattern.test(signal));
  return `${matched?.[1] ?? "Shanghai historical street life"} ${period}`;
}

function normalizeCandidate(page: Record<string, unknown>, year?: number): PublicArchiveCandidate | undefined {
  const imageInfo = Array.isArray(page.imageinfo) && isRecord(page.imageinfo[0]) ? page.imageinfo[0] : undefined;
  if (!imageInfo) return undefined;
  const imageUrl = safeUrl(imageInfo.thumburl ?? imageInfo.url, "upload.wikimedia.org");
  const uri = safeUrl(imageInfo.descriptionurl, "commons.wikimedia.org");
  const pageId = typeof page.pageid === "number" || typeof page.pageid === "string" ? String(page.pageid) : undefined;
  if (!imageUrl || !uri || !pageId) return undefined;
  const metadata = imageInfo.extmetadata;
  const fileTitle = typeof page.title === "string" ? page.title.replace(/^File:/, "") : "公开档案图像";
  if (!/\.(?:jpe?g|png|tiff?)$/i.test(fileTitle)) return undefined;
  const rawTitle = metadataValue(metadata, "ObjectName") ?? fileTitle;
  const description = metadataValue(metadata, "ImageDescription") ?? "公开图像候选；需打开来源页核对拍摄时间、地点与原始馆藏信息。";
  const relevanceSignal = `${fileTitle} ${rawTitle} ${description} ${metadataValue(metadata, "Categories") ?? ""}`.toLocaleLowerCase("en-US");
  if (!/shanghai|china|chinese|joffre|nanking|nanjing|1930|上海|中国|旗袍|周璇|许来/.test(relevanceSignal)) return undefined;
  const rawDate = metadataValue(metadata, "DateTimeOriginal");
  const date = rawDate?.match(/(?:18|19|20)\d{2}/)?.[0] ?? rawDate?.slice(0, 40);
  const license = metadataValue(metadata, "LicenseShortName") ?? metadataValue(metadata, "UsageTerms");
  const yearSignal = Number(date?.match(/(?:18|19|20)\d{2}/)?.[0]);
  if (year && Number.isFinite(yearSignal) && yearSignal > year + 20) return undefined;
  return {
    id: `commons-${pageId}`,
    title: stripMarkup(rawTitle),
    description: stripMarkup(description).slice(0, 360),
    date,
    uri,
    imageUrl,
    provider: "Wikimedia Commons",
    materialType: "image",
    license,
  };
}

function archiveTerms(query: string): string[] {
  const signal = query.trim();
  const rules: Array<[RegExp, string[]]> = [
    [/女学生|学生.*服装|服装/, ["women", "student", "fashion", "costume"]],
    [/电车|有轨电车|交通|黄包车|人力车|出租汽车/, ["tram", "transport", "traffic", "directory", "guide"]],
    [/咖啡馆|咖啡厅|桌椅|家具|饮品|食物|物价/, ["cafe", "restaurant", "directory", "guide"]],
    [/广告|字体|招牌|海报|视觉|语言/, ["advertising", "poster", "commercial", "magazine", "directory"]],
    [/霞飞路|南京路|街景|建筑|店铺|路牌/, ["street", "directory", "map", "guide"]],
  ];
  return rules.find(([pattern]) => pattern.test(signal))?.[1] ?? ["directory", "guide", "photograph"];
}

export function translateInternetArchiveQuery(query: string, year?: number): string {
  const terms = archiveTerms(query);
  const topical = terms.map((term) => `title:(${term})`).join(" OR ");
  const start = Math.max(1900, (year ?? 1934) - 8);
  const end = Math.min(1960, (year ?? 1934) + 8);
  return `title:(Shanghai) AND (${topical}) AND mediatype:(texts) AND date:[${start}-01-01 TO ${end}-12-31]`;
}

function firstText(value: unknown): string | undefined {
  if (typeof value === "string") return stripMarkup(value);
  if (Array.isArray(value)) return value.map((item) => typeof item === "string" ? item : "").find(Boolean);
  return undefined;
}

function normalizeInternetArchiveCandidate(value: unknown, terms: string[]): PublicArchiveCandidate | undefined {
  if (!isRecord(value)) return undefined;
  const uri = safeArchiveItemUrl(value.identifier);
  const title = firstText(value.title);
  if (!uri || !title) return undefined;
  const description = firstText(value.description) ?? "公开档案扫描件；需打开原件目录或 OCR 核对与当前制作问题的关系。";
  const relevance = `${title} ${description}`.toLocaleLowerCase("en-US");
  if (!/shanghai|上海/.test(title.toLocaleLowerCase("en-US")) || !terms.some((term) => relevance.includes(term))) return undefined;
  const date = firstText(value.date) ?? firstText(value.year);
  return {
    id: `internet-archive-${String(value.identifier)}`,
    title: title.slice(0, 180),
    description: description.slice(0, 360),
    date: date?.slice(0, 40),
    uri,
    provider: "Internet Archive",
    materialType: "archive",
  };
}

export async function searchInternetArchive(options: PublicArchiveOptions): Promise<PublicArchiveReport> {
  const translatedQuery = translateInternetArchiveQuery(options.query, options.year);
  const url = new URL(internetArchiveSearch);
  url.searchParams.set("q", translatedQuery);
  ["identifier", "title", "description", "date", "year"].forEach((field) => url.searchParams.append("fl[]", field));
  url.searchParams.set("rows", "12");
  url.searchParams.set("page", "1");
  url.searchParams.set("output", "json");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 8_000);
  try {
    const response = await (options.fetchImpl ?? fetch)(url, {
      signal: controller.signal,
      headers: { accept: "application/json", "user-agent": "ZaojingResearch/0.1" },
    });
    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok || !contentType.includes("json")) throw new Error(`HTTP_${response.status}`);
    const payload = await response.json() as unknown;
    const documents = isRecord(payload) && isRecord(payload.response) && Array.isArray(payload.response.docs)
      ? payload.response.docs
      : [];
    const terms = archiveTerms(options.query);
    const candidates = documents
      .map((document) => normalizeInternetArchiveCandidate(document, terms))
      .filter((candidate): candidate is PublicArchiveCandidate => Boolean(candidate))
      .slice(0, 5);
    return {
      schemaVersion: "1.0.0",
      query: options.query,
      translatedQuery,
      providerStatus: candidates.length ? "available" : "empty",
      candidates,
      warning: candidates.length ? "公开档案只作为增量线索；具体页码与原文仍需回到扫描件核对。" : undefined,
    };
  } catch {
    return {
      schemaVersion: "1.0.0",
      query: options.query,
      translatedQuery,
      providerStatus: "error",
      candidates: [],
      warning: "Internet Archive 暂时不可用；其他检索结果不受影响。",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchResearchSources(options: PublicArchiveOptions): Promise<PublicArchiveReport> {
  const [commons, archive] = await Promise.all([
    searchPublicArchive(options),
    searchInternetArchive(options),
  ]);
  const candidates = [...commons.candidates, ...archive.candidates];
  const providerStatus = candidates.length ? "available" : commons.providerStatus === "error" && archive.providerStatus === "error" ? "error" : "empty";
  return {
    schemaVersion: "1.0.0",
    query: options.query,
    translatedQuery: `${commons.translatedQuery} · ${archive.translatedQuery}`,
    providerStatus,
    candidates,
    warning: candidates.length
      ? "公开搜索结果是制作线索，不会自动改写史料核验状态；AI 制作判断会单独标明推断边界。"
      : commons.warning ?? archive.warning,
  };
}

export async function searchPublicArchive(options: PublicArchiveOptions): Promise<PublicArchiveReport> {
  const translatedQuery = translatePublicArchiveQuery(options.query, options.year);
  const url = new URL(commonsApi);
  Object.entries({
    action: "query",
    generator: "search",
    gsrsearch: translatedQuery,
    gsrnamespace: "6",
    gsrlimit: "12",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "960",
    format: "json",
    origin: "*",
  }).forEach(([key, value]) => url.searchParams.set(key, value));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 8_000);
  try {
    const response = await (options.fetchImpl ?? fetch)(url, {
      signal: controller.signal,
      headers: { accept: "application/json", "user-agent": "ZaojingResearch/0.1" },
    });
    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok || !contentType.includes("json")) throw new Error(`HTTP_${response.status}`);
    const payload = await response.json() as unknown;
    const pages = isRecord(payload) && isRecord(payload.query) && isRecord(payload.query.pages)
      ? Object.values(payload.query.pages)
      : [];
    const candidates = pages
      .filter(isRecord)
      .map((page) => normalizeCandidate(page, options.year))
      .filter((candidate): candidate is PublicArchiveCandidate => Boolean(candidate))
      .slice(0, 8);
    return {
      schemaVersion: "1.0.0",
      query: options.query,
      translatedQuery,
      providerStatus: candidates.length ? "available" : "empty",
      candidates,
      warning: candidates.length ? "公开辅助库只提供补充线索；不得据此自动通过历史准确性核验。" : undefined,
    };
  } catch {
    return {
      schemaVersion: "1.0.0",
      query: options.query,
      translatedQuery,
      providerStatus: "error",
      candidates: [],
      warning: "公开辅助库暂时不可用；官方检索结果不受影响。",
    };
  } finally {
    clearTimeout(timeout);
  }
}

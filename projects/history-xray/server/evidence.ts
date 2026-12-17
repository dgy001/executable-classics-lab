import {
  queryChronologyProfile,
  queryCnkgraph,
  queryEventSnapshot,
  queryOfficeProfile,
  queryPlaceProfile,
  queryShlOrganization,
  queryWikidataEntity,
} from "./structured.js";

type EntryKind = "人物" | "官职" | "地点" | "政权" | "机构" | "事件" | "典故" | "制度" | "年代";

export type EvidenceEntryInput = {
  title: string;
  mention: string;
  aliases: string[];
  kind: EntryKind;
  era: string;
  definition: string;
  vivid: string;
  sources: Array<{ label: string; url: string }>;
  contextText?: string;
};

export type EvidenceRecord = {
  id: string;
  provider: string;
  dataset: string;
  recordId: string;
  status: "official_live" | "structured_snapshot" | "matched_candidate" | "verified_web";
  title: string;
  fact: string;
  url: string;
  fields: Array<{ label: string; value: string }>;
};

export type EvidenceSection = {
  id: string;
  title: string;
  subtitle: string;
  items: Array<{ label: string; value: string; note?: string; url?: string }>;
};

export type EvidenceDetail = {
  records: EvidenceRecord[];
  aliases: Array<{ name: string; type: string }>;
  offices: Array<{ name: string; period: string; place: string; source: string }>;
  places: Array<{ name: string; type: string; period: string; source: string }>;
  relations: Array<{ name: string; relation: string; source: string; url: string }>;
  sourceLedger: Array<{ title: string; locator: string; url: string }>;
  sections: EvidenceSection[];
  limitations: string[];
  generatedAt: string;
};

type UnknownRecord = Record<string, unknown>;
type SparqlBinding = Record<string, { value?: string }>;

const shlEndpoint = (process.env.XRAY_SHL_SPARQL_ENDPOINT ?? "https://data1.library.sh.cn/sparql/").replace(/\/?$/, "/");
const cbdbEndpoint = process.env.XRAY_CBDB_ENDPOINT ?? "https://cbdb.fas.harvard.edu/cbdbapi/person";
const timeoutMs = 10_000;

const asRecord = (value: unknown): UnknownRecord => value && typeof value === "object" ? value as UnknownRecord : {};
const asText = (value: unknown) => typeof value === "string" ? value.trim() : "";
const asList = (value: unknown): unknown[] => Array.isArray(value) ? value : value ? [value] : [];

const fold = (value: string) => value
  .normalize("NFKC")
  .toLowerCase()
  .replace(/[\s·•()（）【】\[\]]/g, "")
  .replace(/[錢吳餘國臺學書門東萬與為後歷關體號]/g, (character) => ({
    錢: "钱", 吳: "吴", 餘: "余", 國: "国", 臺: "台", 學: "学", 書: "书", 門: "门",
    東: "东", 萬: "万", 與: "与", 為: "为", 後: "后", 歷: "历", 關: "关", 體: "体", 號: "号",
  })[character] ?? character);

const safeUrl = (value: unknown) => {
  const text = asText(value);
  if (!text) return "";
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
};

const fetchJson = async (url: URL | string) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json, application/sparql-results+json", "User-Agent": "History-XRay/0.2" },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json() as unknown;
  } finally {
    clearTimeout(timer);
  }
};

const sparqlLiteral = (value: string) => JSON.stringify(value);

const queryShlPerson = async (name: string): Promise<EvidenceRecord | null> => {
  const query = `
SELECT DISTINCT ?person ?display ?birth ?death WHERE {
  VALUES ?display { ${sparqlLiteral(name)}@chs ${sparqlLiteral(name)}@cht ${sparqlLiteral(name)}@en }
  {
    ?person <http://xmlns.com/foaf/0.1/name> ?display .
  } UNION {
    ?person <http://www.library.sh.cn/ontology/name> ?nameNode .
    ?nameNode <http://www.w3.org/2000/01/rdf-schema#label> ?display .
  }
  FILTER(STRSTARTS(STR(?person), "http://data.library.sh.cn/entity/person/"))
  OPTIONAL { ?person <http://www.library.sh.cn/ontology/birthday> ?birth }
  OPTIONAL { ?person <http://www.library.sh.cn/ontology/deathday> ?death }
}
LIMIT 24`;
  const url = new URL(shlEndpoint);
  url.searchParams.set("query", query);
  url.searchParams.set("format", "application/sparql-results+json");
  url.searchParams.set("default-graph-uri", "http://mr.library.sh.cn/graph/person");
  const payload = asRecord(await fetchJson(url));
  const rows = asList(asRecord(payload.results).bindings) as SparqlBinding[];
  const first = rows.find((row) => safeUrl(row.person?.value) && fold(asText(row.display?.value)) === fold(name));
  if (!first) return null;
  const entityUrl = safeUrl(first.person?.value);
  const recordId = entityUrl.split("/").filter(Boolean).at(-1) ?? "";
  const birth = asText(first.birth?.value).match(/-?\d{1,4}/)?.[0] ?? "未开放";
  const death = asText(first.death?.value).match(/-?\d{1,4}/)?.[0] ?? "未开放";
  return {
    id: `shl-person-${recordId}`,
    provider: "上海图书馆",
    dataset: "人名规范库",
    recordId,
    status: "official_live",
    title: "稳定人物标识",
    fact: `以“${asText(first.display?.value) || name}”精确命中上海图书馆人名实体。`,
    url: entityUrl,
    fields: [
      { label: "规范名", value: asText(first.display?.value) || name },
      { label: "生年", value: birth },
      { label: "卒年", value: death },
      { label: "稳定 URI", value: recordId },
    ],
  };
};

const sourceUrl = (source: UnknownRecord) => {
  const base = safeUrl(source.UrlApi);
  if (!base) return "";
  const locator = asText(source.Pages);
  return locator ? `${base}${encodeURIComponent(locator)}` : base;
};

const queryCbdbPerson = async (entry: EvidenceEntryInput): Promise<Omit<EvidenceDetail, "generatedAt"> | null> => {
  const url = new URL(cbdbEndpoint);
  url.searchParams.set("name", entry.title);
  url.searchParams.set("mode", "json");
  const payload = asRecord(await fetchJson(url));
  const person = asRecord(asRecord(asRecord(asRecord(payload.Package).PersonAuthority).PersonInfo).Person);
  const basic = asRecord(person.BasicInfo);
  const personId = asText(basic.PersonId);
  const personName = asText(basic.ChName);
  if (!personId || !personName) return null;

  const possibleNames = [entry.title, entry.mention, ...entry.aliases].map(fold);
  if (!possibleNames.includes(fold(personName))) return null;
  const dynasty = asText(basic.Dynasty);
  const eraMatches = !entry.era || !dynasty || fold(entry.era).includes(fold(dynasty));
  if (!eraMatches) return null;

  const pageUrl = `https://cbdb.fas.harvard.edu/cbdbapi/person?id=${encodeURIComponent(personId)}`;
  const aliases = asList(asRecord(person.PersonAliases).Alias).flatMap((value) => {
    const item = asRecord(value);
    const name = asText(item.AliasName);
    return name ? [{ name, type: asText(item.AliasType) || "别名" }] : [];
  }).slice(0, 12);
  const offices = asList(asRecord(person.PersonPostings).Posting).flatMap((value) => {
    const item = asRecord(value);
    const name = asText(item.OfficeName);
    if (!name) return [];
    const firstYear = asText(item.FirstYear);
    const lastYear = asText(item.LastYear);
    const period = firstYear && firstYear !== "0"
      ? lastYear && lastYear !== "0" && lastYear !== firstYear ? `${firstYear}—${lastYear}` : firstYear
      : "年代未详";
    return [{ name, period, place: asText(item.AddrName).replace(/^\[未詳\]$/, "") || "地点未详", source: asText(item.Source) || "CBDB 未载来源名" }];
  }).filter((item, index, all) => all.findIndex((other) => `${other.name}|${other.period}|${other.place}` === `${item.name}|${item.period}|${item.place}`) === index).slice(0, 8);
  const places = asList(asRecord(person.PersonAddresses).Address).flatMap((value) => {
    const item = asRecord(value);
    const name = asText(item.AddrName);
    if (!name) return [];
    const firstYear = asText(item.FirstYear);
    const lastYear = asText(item.LastYear);
    const period = firstYear && firstYear !== "0" ? [firstYear, lastYear && lastYear !== "0" ? lastYear : ""].filter(Boolean).join("—") : "年代未详";
    return [{ name, type: asText(item.AddrType) || "地点记录", period, source: asText(item.Source) || "CBDB 未载来源名" }];
  }).slice(0, 6);
  const kinship = asList(asRecord(person.PersonKinshipInfo).Kinship).flatMap((value) => {
    const item = asRecord(value);
    const name = asText(item.KinPersonName);
    const relation = asText(item.KinRelName);
    const id = asText(item.KinPersonId);
    return name && relation ? [{ name, relation, source: asText(item.Source) || "CBDB 未载来源名", url: id ? `https://cbdb.fas.harvard.edu/cbdbapi/person?id=${encodeURIComponent(id)}` : "" }] : [];
  });
  const associations = asList(asRecord(person.PersonSocialAssociation).Association).flatMap((value) => {
    const item = asRecord(value);
    const name = asText(item.AssocPersonName);
    const relation = asText(item.AssocName);
    const id = asText(item.AssocPersonId);
    return name && relation ? [{ name, relation, source: asText(item.Source) || "CBDB 未载来源名", url: id ? `https://cbdb.fas.harvard.edu/cbdbapi/person?id=${encodeURIComponent(id)}` : "" }] : [];
  });
  const relations = [...kinship, ...associations].slice(0, 10);
  const sources = asList(asRecord(person.PersonSources).Source).flatMap((value) => {
    const item = asRecord(value);
    const title = asText(item.Source);
    if (!title) return [];
    return [{ title, locator: asText(item.Pages) || "未载页码", url: sourceUrl(item) }];
  }).slice(0, 10);

  const yearBirth = asText(basic.YearBirth) || "?";
  const yearDeath = asText(basic.YearDeath) || "?";
  const indexAddress = asText(basic.IndexAddr).replace(/^\[?未詳\]?$/, "") || "未载";
  const fields = [
    { label: "CBDB ID", value: personId },
    { label: "生卒", value: `${yearBirth}—${yearDeath}` },
    { label: "所属政权", value: dynasty || "未载" },
    { label: "指数地", value: indexAddress },
    { label: "任官记录", value: `${offices.length} 条可展示` },
    { label: "史料来源", value: `${sources.length} 条可展示` },
  ];
  const record: EvidenceRecord = {
    id: `cbdb-person-${personId}`,
    provider: "中国历代人物传记资料库",
    dataset: "CBDB 人物资料",
    recordId: `CBDB ${personId}`,
    status: "matched_candidate",
    title: "结构化人物档案",
    fact: `${personName}，${yearBirth}—${yearDeath}；CBDB 记为${dynasty || "朝代未载"}人物。`,
    url: pageUrl,
    fields,
  };
  return {
    records: [record], aliases, offices, places, relations, sourceLedger: sources, sections: [],
    limitations: [
      "CBDB 姓名接口只返回首个候选；本页另以姓名和当前时代共同校验，不等于人工终审。",
      "CBDB 数据采用 CC BY-NC-SA 4.0；商业部署前需另行核验地区与授权要求。",
    ],
  };
};

const webRecords = (entry: EvidenceEntryInput): EvidenceRecord[] => entry.sources.flatMap((source, index) => {
  const url = safeUrl(source.url);
  return url ? [{
    id: `web-${index + 1}`,
    provider: source.label,
    dataset: "联网核验来源",
    recordId: new URL(url).hostname,
    status: "verified_web" as const,
    title: "解释依据",
    fact: `用于核验“${entry.title}”知识卡中的定义和当前剧情解释。`,
    url,
    fields: [{ label: "来源", value: source.label }, { label: "链接域名", value: new URL(url).hostname }],
  }] : [];
});

export const buildEvidenceDetail = async (entry: EvidenceEntryInput, officialDataEnabled = true): Promise<EvidenceDetail> => {
  const records = webRecords(entry);
  const detail: EvidenceDetail = {
    records,
    aliases: [],
    offices: [],
    places: [],
    relations: [],
    sourceLedger: entry.sources.map((source) => ({ title: source.label, locator: "知识卡核验来源", url: safeUrl(source.url) })),
    sections: [],
    limitations: [],
    generatedAt: new Date().toISOString(),
  };
  if (!officialDataEnabled) return detail;

  if (entry.kind !== "人物") {
    const localResult = entry.kind === "官职"
      ? queryOfficeProfile(entry)
      : entry.kind === "地点"
        ? queryPlaceProfile(entry)
        : entry.kind === "年代"
          ? queryChronologyProfile(entry)
          : entry.kind === "事件"
            ? queryEventSnapshot(entry)
            : null;
    if (localResult) {
      detail.records.unshift(localResult.record);
      detail.sections.push(localResult.section);
      if ("limitations" in localResult && Array.isArray(localResult.limitations)) detail.limitations.push(...localResult.limitations);
    }

    const tasks: Array<Promise<void>> = [];
    if (["机构", "政权"].includes(entry.kind)) {
      tasks.push(queryShlOrganization(entry).then((value) => {
        if (value) detail.records.unshift(value);
        else detail.limitations.push("上海图书馆机构规范库本次未返回可用的精确记录。");
      }).catch(() => { detail.limitations.push("上海图书馆机构规范库当前无法连接。"); }));
    }
    if (["地点", "事件", "机构", "政权"].includes(entry.kind)) {
      tasks.push(queryWikidataEntity(entry).then((value) => {
        if (!value) return;
        const firstWeb = detail.records.findIndex((item) => item.status === "verified_web");
        detail.records.splice(firstWeb >= 0 ? firstWeb : detail.records.length, 0, value.record);
        if (value.section) detail.sections.push(value.section);
      }).catch(() => { detail.limitations.push("Wikidata 本次未返回可用的实体、日期或坐标。"); }));
    }
    if (entry.kind === "典故") {
      tasks.push(queryCnkgraph(entry).then((value) => {
        if (!value) {
          detail.limitations.push("CNKGraph 未精确命中原句；为避免错配，本页不猜原典。");
          return;
        }
        detail.records.unshift(value.record);
        detail.sections.push(value.section);
        if (value.ledger.length) detail.sourceLedger.unshift(...value.ledger);
        detail.limitations.push(...value.limitations);
      }).catch(() => { detail.limitations.push("CNKGraph 原文接口当前无法连接。"); }));
    }
    await Promise.all(tasks);
    if (entry.kind === "事件" && !localResult && !detail.records.some((item) => item.status !== "verified_web")) {
      detail.sections.push({
        id: "event-source-dossier",
        title: "这件事在史料里的坐标",
        subtitle: "没有标准事件号时，只整理已经核验的时间、剧情原句和史料入口，不伪造结构化命中。",
        items: [
          { label: "事件定义", value: entry.definition },
          { label: "时代坐标", value: entry.era || "当前来源未给出可确认年代" },
          { label: "本集提到它时", value: entry.contextText || entry.vivid },
          ...entry.sources.map((source) => ({ label: source.label, value: "打开核验原文", url: safeUrl(source.url) })),
        ],
      });
      detail.limitations.push("当前结构化事件表与 Wikidata 均未精确命中这个事件；本页保留史料证据，但不会把网页条目冒充数据库事件编号。");
    }
    if (!localResult && !tasks.length) detail.limitations.push("当前开放数据连接器尚未为这类词条返回结构化字段，仍保留已核验网页来源。");
    return detail;
  }

  const [shlResult, cbdbResult] = await Promise.allSettled([
    queryShlPerson(entry.title),
    queryCbdbPerson(entry),
  ]);
  if (shlResult.status === "fulfilled" && shlResult.value) detail.records.unshift(shlResult.value);
  else detail.limitations.push("上海图书馆人名规范库本次未返回可用的精确记录。");

  if (cbdbResult.status === "fulfilled" && cbdbResult.value) {
    const firstWebRecord = detail.records.findIndex((item) => item.status === "verified_web");
    detail.records.splice(firstWebRecord >= 0 ? firstWebRecord : detail.records.length, 0, ...cbdbResult.value.records);
    detail.aliases = cbdbResult.value.aliases;
    detail.offices = cbdbResult.value.offices;
    detail.places = cbdbResult.value.places;
    detail.relations = cbdbResult.value.relations;
    detail.sourceLedger = cbdbResult.value.sourceLedger.length ? cbdbResult.value.sourceLedger : detail.sourceLedger;
    detail.limitations.push(...cbdbResult.value.limitations);
  } else {
    detail.limitations.push("CBDB 本次未返回与姓名和当前时代同时匹配的人物记录。");
  }
  return detail;
};

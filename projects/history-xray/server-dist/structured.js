import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
const defaultDbPath = resolve(process.cwd(), "../real-lives/data/raw/cbdb_20260822.sqlite3");
const cbdbSqlitePath = process.env.XRAY_CBDB_SQLITE_PATH?.trim() || defaultDbPath;
const cnkgraphBase = (process.env.XRAY_CNKGRAPH_BASE ?? "https://cnkgraph.com").replace(/\/$/, "");
const wikidataEndpoint = process.env.XRAY_WIKIDATA_ENDPOINT ?? "https://www.wikidata.org/w/api.php";
const shlEndpoint = (process.env.XRAY_SHL_SPARQL_ENDPOINT ?? "https://data1.library.sh.cn/sparql/").replace(/\/?$/, "/");
const timeoutMs = 12_000;
let database;
const openDatabase = () => {
    if (database !== undefined)
        return database;
    if (!existsSync(cbdbSqlitePath)) {
        database = null;
        return null;
    }
    database = new DatabaseSync(cbdbSqlitePath, { readOnly: true });
    return database;
};
const text = (value) => typeof value === "string" ? value.trim() : value === null || value === undefined ? "" : String(value);
const number = (value) => typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0;
const record = (value) => value && typeof value === "object" ? value : {};
const list = (value) => Array.isArray(value) ? value : [];
const unique = (values, key) => values.filter((value, index, all) => all.findIndex((other) => key(other) === key(value)) === index);
const fetchJson = async (url, init) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(url, {
            ...init,
            headers: {
                Accept: "application/json, application/sparql-results+json",
                "User-Agent": "History-XRay/0.3",
                ...(init?.headers ?? {}),
            },
            signal: controller.signal,
        });
        if (!response.ok)
            throw new Error(`HTTP ${response.status}`);
        return await response.json();
    }
    finally {
        clearTimeout(timer);
    }
};
const inferYear = (era) => {
    const explicit = era.match(/(?<!\d)([1-9]\d{2,3})(?!\d)/)?.[1];
    if (explicit)
        return Number(explicit);
    if (/吴越|五代/u.test(era))
        return 950;
    if (/宋初|北宋/u.test(era))
        return 980;
    if (/南宋/u.test(era))
        return 1180;
    if (/唐/u.test(era))
        return 750;
    if (/明/u.test(era))
        return 1450;
    if (/清/u.test(era))
        return 1750;
    return 0;
};
const traditionalVariant = (value) => value.replace(/[国兴吴越后广宝宁]/g, (character) => ({
    国: "國", 兴: "興", 吴: "吳", 越: "越", 后: "後", 广: "廣", 宝: "寶", 宁: "寧",
})[character] ?? character);
const polityFromContext = (entry) => {
    const source = `${entry.era} ${entry.definition}`;
    return source.match(/吴越|北宋|南宋|后梁|后唐|后晋|后汉|后周|南唐|辽|金|元|明|清|唐朝|唐/u)?.[0] || "";
};
const sqliteSource = (dataset, recordId, fact, fields) => ({
    id: `cbdb-snapshot-${dataset}-${recordId}`,
    provider: "中国历代人物传记资料库",
    dataset: `${dataset} · 本地只读快照`,
    recordId,
    status: "structured_snapshot",
    title: dataset,
    fact,
    url: "https://projects.iq.harvard.edu/cbdb/home",
    fields,
});
export const structuredStatus = () => ({
    cbdbSqlite: Boolean(openDatabase()),
    cnkgraph: true,
    shl: true,
    wikidata: true,
});
export const queryOfficeProfile = (entry) => {
    const db = openDatabase();
    if (!db)
        return null;
    const row = db.prepare(`
    SELECT o.c_office_id id, o.c_office_chn name, o.c_office_chn_alt alt_name,
           o.c_office_trans translation, o.c_notes notes, o.c_pages pages,
           d.c_dynasty_chn dynasty, d.c_start dynasty_start, d.c_end dynasty_end
    FROM OFFICE_CODES o LEFT JOIN DYNASTIES d ON d.c_dy=o.c_dy
    WHERE o.c_office_chn=? OR o.c_office_chn_alt=?
    ORDER BY CASE WHEN o.c_office_chn=? THEN 0 ELSE 1 END LIMIT 1
  `).get(entry.title, entry.title, entry.title);
    if (!row)
        return null;
    const officeId = number(row.id);
    const stats = db.prepare(`
    SELECT COUNT(DISTINCT c_personid) holders,
           MIN(NULLIF(c_firstyear,0)) first_year,
           MAX(NULLIF(c_lastyear,0)) last_year
    FROM POSTED_TO_OFFICE_DATA WHERE c_office_id=?
  `).get(officeId);
    const holders = db.prepare(`
    SELECT DISTINCT b.c_name_chn person, NULLIF(p.c_firstyear,0) first_year,
           NULLIF(p.c_lastyear,0) last_year, a.c_name_chn place
    FROM POSTED_TO_OFFICE_DATA p
    JOIN BIOG_MAIN b ON b.c_personid=p.c_personid
    LEFT JOIN POSTED_TO_ADDR_DATA pa ON pa.c_posting_id=p.c_posting_id
    LEFT JOIN ADDR_CODES a ON a.c_addr_id=pa.c_addr_id
    WHERE p.c_office_id=?
    ORDER BY CASE WHEN p.c_firstyear=0 THEN 1 ELSE 0 END, p.c_firstyear
    LIMIT 12
  `).all(officeId);
    const dynasty = text(row.dynasty) || "朝代未载";
    const record = sqliteSource("历代职官记录", `OFFICE ${officeId}`, `“${text(row.name)}”在 CBDB 职官表中有独立编号；资料库朝代字段为${dynasty}，当前剧情解释按“${entry.era || "时代未填"}”另行核验。`, [
        { label: "职官名", value: text(row.name) },
        { label: "CBDB 朝代字段", value: dynasty },
        { label: "该字段时段", value: number(row.dynasty_start) ? `${number(row.dynasty_start)}—${number(row.dynasty_end)}` : "未载" },
        { label: "当前剧情时期", value: entry.era || "未填写" },
        { label: "任职人物", value: `${number(stats.holders)} 人有结构化记录` },
        { label: "CBDB 编号", value: String(officeId) },
    ]);
    const items = [
        { label: "严格定义", value: entry.definition, note: "本集知识卡定义；请结合下方核验来源阅读" },
        { label: "放进这场戏", value: entry.vivid, note: "剧情语境解释，不等同于现代职务换算" },
        { label: "资料库归类", value: `${dynasty} · OFFICE ${officeId}`, note: `这只是数据库的朝代分类；当前场景按“${entry.era || "时代未填"}”解释` },
        { label: "权力边界怎么判断", value: `看职责定义、任职者与同时代制度，不用现代职位硬套。当前库有 ${number(stats.holders)} 位任职者。` },
        ...holders.slice(0, 6).map((holder) => ({
            label: text(holder.person),
            value: [holder.first_year ? `${text(holder.first_year)}—${text(holder.last_year) || "?"}` : "年代未详", text(holder.place)].filter(Boolean).join(" · "),
            note: "CBDB 任职记录",
        })),
    ];
    const section = {
        id: "office-model",
        title: "这个官职到底管什么",
        subtitle: "先给定义，再看同时代结构化任职记录；不做现代官职一对一类比。",
        items,
    };
    return { record, section, limitations: number(stats.holders) === 0 ? ["CBDB 已收录这个职官名称，但当前快照没有可展示的任职年代；这不代表历史上无人任职。"] : [] };
};
export const queryPlaceProfile = (entry) => {
    const db = openDatabase();
    if (!db)
        return null;
    const names = unique([entry.title, entry.mention, ...entry.aliases].map((value) => value.replace(/[府路州縣县市]$/u, "")).filter(Boolean), (value) => value);
    if (!names.length)
        return null;
    const exactNames = names.flatMap((value) => [value, `${value}府`, `${value}路`, `${value}州`, `${value}市`]);
    const placeholders = exactNames.map(() => "?").join(",");
    const rows = db.prepare(`
    SELECT a.c_addr_id id, a.c_name_chn name, a.c_firstyear first_year, a.c_lastyear last_year,
           a.x_coord longitude, a.y_coord latitude, a.c_admin_type admin_type,
           a.c_alt_names alt_names, parent.c_name_chn belongs_to,
           ab.c_firstyear belongs_first, ab.c_lastyear belongs_last
    FROM ADDR_CODES a
    LEFT JOIN ADDR_BELONGS_DATA ab ON ab.c_addr_id=a.c_addr_id
    LEFT JOIN ADDR_CODES parent ON parent.c_addr_id=ab.c_belongs_to
    WHERE a.c_name_chn IN (${placeholders})
    ORDER BY a.c_firstyear
    LIMIT 80
  `).all(...exactNames);
    if (!rows.length)
        return null;
    const year = inferYear(entry.era);
    const ranked = [...rows].sort((first, second) => {
        const firstMatch = year && number(first.first_year) <= year && number(first.last_year) >= year ? 0 : 1;
        const secondMatch = year && number(second.first_year) <= year && number(second.last_year) >= year ? 0 : 1;
        const firstBelongsMatch = year && number(first.belongs_first) <= year && number(first.belongs_last) >= year ? 0 : 1;
        const secondBelongsMatch = year && number(second.belongs_first) <= year && number(second.belongs_last) >= year ? 0 : 1;
        return firstMatch - secondMatch || firstBelongsMatch - secondBelongsMatch || Math.abs(number(first.first_year) - year) - Math.abs(number(second.first_year) - year);
    });
    const selected = ranked[0];
    if (!selected)
        return null;
    const matchingRows = rows.filter((row) => text(row.name) === text(selected.name));
    const parents = unique(matchingRows.map((row) => ({
        name: text(row.belongs_to), first: number(row.belongs_first), last: number(row.belongs_last),
    })).filter((item) => item.name), (item) => `${item.name}:${item.first}:${item.last}`);
    const activeParent = parents.find((parent) => year && parent.first <= year && parent.last >= year) ?? parents[0];
    const polity = polityFromContext(entry);
    const longitude = number(selected.longitude);
    const latitude = number(selected.latitude);
    const record = sqliteSource("历史地名记录", `ADDR ${number(selected.id)}`, `“${text(selected.name)}”在 ${number(selected.first_year) || "?"}—${number(selected.last_year) || "?"} 年间有独立历史地名记录。`, [
        { label: "当时名称", value: text(selected.name) },
        { label: "有效年代", value: `${number(selected.first_year) || "?"}—${number(selected.last_year) || "?"}` },
        { label: "行政层级", value: activeParent?.name || "当前记录未载" },
        { label: "剧情时点政权", value: polity || "当前核验资料未能确定" },
        { label: "历史坐标", value: longitude && latitude ? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` : "当前记录未载" },
        { label: "CBDB 地名号", value: String(number(selected.id)) },
    ]);
    const section = {
        id: "historical-place",
        title: "这地方，当时和现在分别在哪",
        subtitle: "历史名称、隶属关系与坐标分开显示，避免把今天的行政区直接套回古代。",
        items: [
            { label: "当时叫什么", value: text(selected.name), note: `${number(selected.first_year) || "?"}—${number(selected.last_year) || "?"} 年有效` },
            { label: "当时由谁统治", value: polity || "当前核验资料未能确定", note: polity ? "依据本集时代线索与已核验知识卡；不是从现代行政区反推" : "不据空白字段猜测" },
            { label: "资料库行政层级", value: activeParent?.name || "当前结构化记录未载", note: activeParent ? `${activeParent.first || "?"}—${activeParent.last || "?"}；行政层级不等于政权归属` : "不据空白字段猜测" },
            { label: "现在在哪", value: entry.title, note: "现代实体与坐标由下方 Wikidata 记录另行核对" },
            { label: "历史坐标", value: longitude && latitude ? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` : "当前结构化记录未载", url: longitude && latitude ? `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=9/${latitude}/${longitude}` : "" },
            ...parents.filter((parent) => parent !== activeParent).slice(0, 4).map((parent) => ({ label: "其他时期行政层级", value: parent.name, note: `${parent.first || "?"}—${parent.last || "?"}` })),
        ],
    };
    return { record, section, limitations: year ? [] : ["用户未提供可换算的具体年代，历史地名记录按名称和时代文字近似选择。"] };
};
export const queryChronologyProfile = (entry) => {
    const db = openDatabase();
    if (!db)
        return null;
    const target = entry.title.replace(/[元二三四五六七八九十百年]/gu, "");
    const targetTraditional = traditionalVariant(target);
    const explicitYear = inferYear(`${entry.title} ${entry.mention} ${entry.era}`);
    const rows = target.length >= 2
        ? db.prepare(`SELECT c_nianhao_id id,c_dynasty_chn dynasty,c_nianhao_chn era_name,c_firstyear first_year,c_lastyear last_year FROM NIAN_HAO WHERE c_nianhao_chn IN (?,?) ORDER BY c_firstyear LIMIT 20`).all(target, targetTraditional)
        : explicitYear
            ? db.prepare(`SELECT c_nianhao_id id,c_dynasty_chn dynasty,c_nianhao_chn era_name,c_firstyear first_year,c_lastyear last_year FROM NIAN_HAO WHERE ? BETWEEN c_firstyear AND c_lastyear ORDER BY c_firstyear LIMIT 30`).all(explicitYear)
            : [];
    if (!rows.length)
        return null;
    const first = rows[0];
    const ordinalToken = `${entry.title} ${entry.mention}`.match(/(元|[一二三四五六七八九十百]+)年/u)?.[1] || "";
    const digit = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
    const ordinal = ordinalToken === "元"
        ? 1
        : ordinalToken === "十"
            ? 10
            : ordinalToken.includes("十")
                ? (digit[ordinalToken.split("十")[0] || "一"] || 1) * 10 + (digit[ordinalToken.split("十")[1] || ""] || 0)
                : digit[ordinalToken] || 0;
    const convertedYear = ordinal ? number(first.first_year) + ordinal - 1 : 0;
    const record = sqliteSource("中国历史纪年", `NIAN_HAO ${number(first.id)}`, `“${text(first.era_name)}”是${text(first.dynasty)}年号，始于 ${number(first.first_year)} 年。`, [
        { label: "朝代/政权", value: text(first.dynasty) },
        { label: "年号", value: text(first.era_name) },
        { label: "公元范围", value: `${number(first.first_year)}—${number(first.last_year)}` },
        ...(convertedYear && convertedYear <= number(first.last_year) ? [{ label: "本句对应公元", value: `${convertedYear} 年` }] : []),
    ]);
    const section = {
        id: "chronology",
        title: "年号换成公元是哪一年",
        subtitle: "同一公元年可能并存多个政权年号，界面不会擅自合并。",
        items: [
            ...(convertedYear && convertedYear <= number(first.last_year) ? [{ label: `${text(first.era_name)}${ordinalToken}年`, value: `公元 ${convertedYear} 年`, note: "按该年号元年顺推换算" }] : []),
            ...rows.slice(0, 10).map((row) => ({ label: `${text(row.dynasty)} · ${text(row.era_name)}`, value: `${number(row.first_year)}—${number(row.last_year)}`, note: `NIAN_HAO ${number(row.id)}` })),
        ],
    };
    return { record, section, limitations: rows.length > 1 ? ["该名称或公元年对应多个政权记录，需结合剧情中的政权再判断。"] : [] };
};
export const queryEventSnapshot = (entry) => {
    const db = openDatabase();
    if (!db)
        return null;
    const row = db.prepare(`
    SELECT e.c_event_code id,e.c_event_name_chn name,e.c_fy_yr first_year,e.c_ly_yr last_year,
           e.c_event_notes notes,e.c_pages pages,d.c_dynasty_chn dynasty,a.c_name_chn place
    FROM EVENT_CODES e LEFT JOIN DYNASTIES d ON d.c_dy=e.c_dy LEFT JOIN ADDR_CODES a ON a.c_addr_id=e.c_addr_id
    WHERE e.c_event_name_chn=? LIMIT 1
  `).get(entry.title);
    if (!row)
        return null;
    const record = sqliteSource("历史事件记录", `EVENT ${number(row.id)}`, `“${text(row.name)}”命中 CBDB 的结构化事件条目。`, [
        { label: "事件名", value: text(row.name) }, { label: "政权", value: text(row.dynasty) || "未载" },
        { label: "年代", value: number(row.first_year) ? `${number(row.first_year)}—${number(row.last_year) || number(row.first_year)}` : "未载" },
        { label: "地点", value: text(row.place) || "未载" }, { label: "史料位置", value: text(row.pages) || "未载" },
    ]);
    return { record, section: { id: "event", title: "这件事在时间轴上的位置", subtitle: "只展示事件库明确提供的日期、地点和史料坐标。", items: record.fields.map((field) => ({ label: field.label, value: field.value })) } };
};
const shlOrganizationQuery = (name) => `
SELECT DISTINCT ?organization ?display ?founded WHERE {
  VALUES ?display { ${JSON.stringify(name)}@chs ${JSON.stringify(name)}@cht ${JSON.stringify(name)}@en }
  { ?organization <http://xmlns.com/foaf/0.1/name> ?display . }
  UNION { ?organization <http://www.w3.org/2000/01/rdf-schema#label> ?display . }
  FILTER(STRSTARTS(STR(?organization), "http://data.library.sh.cn/entity/organization/"))
  OPTIONAL { ?organization <http://purl.org/dc/terms/created> ?founded }
} LIMIT 24`;
export const queryShlOrganization = async (entry) => {
    const url = new URL(shlEndpoint);
    url.searchParams.set("query", shlOrganizationQuery(entry.title));
    url.searchParams.set("format", "application/sparql-results+json");
    url.searchParams.set("default-graph-uri", "http://data.library.sh.cn/graph/organization");
    const payload = record(await fetchJson(url));
    const bindings = list(record(payload.results).bindings).map(record);
    const match = bindings.find((item) => text(record(item.display).value) === entry.title);
    if (!match)
        return null;
    const entityUrl = text(record(match.organization).value).replace(/^http:/, "https:");
    const id = entityUrl.split("/").at(-1) || "unknown";
    const founded = text(record(match.founded).value).match(/-?\d{1,4}/)?.[0] || "未开放";
    return {
        id: `shl-org-${id}`, provider: "上海图书馆", dataset: "机构规范库", recordId: id,
        status: "official_live", title: "稳定机构标识", fact: `“${entry.title}”精确命中上海图书馆机构规范实体。`, url: entityUrl,
        fields: [{ label: "规范名", value: entry.title }, { label: "成立时间", value: founded }, { label: "稳定 URI", value: id }],
    };
};
const wikidataSearch = async (name) => {
    const searchUrl = new URL(wikidataEndpoint);
    searchUrl.searchParams.set("action", "wbsearchentities");
    searchUrl.searchParams.set("search", name);
    searchUrl.searchParams.set("language", "zh");
    searchUrl.searchParams.set("uselang", "zh");
    searchUrl.searchParams.set("limit", "8");
    searchUrl.searchParams.set("format", "json");
    searchUrl.searchParams.set("origin", "*");
    const searchPayload = record(await fetchJson(searchUrl));
    const ids = list(searchPayload.search).map((item) => text(record(item).id)).filter((id) => /^Q\d+$/.test(id));
    if (!ids.length)
        return [];
    const entityUrl = new URL(wikidataEndpoint);
    entityUrl.searchParams.set("action", "wbgetentities");
    entityUrl.searchParams.set("ids", ids.join("|"));
    entityUrl.searchParams.set("props", "labels|aliases|descriptions|claims");
    entityUrl.searchParams.set("languages", "zh|zh-hans|zh-hant|en");
    entityUrl.searchParams.set("languagefallback", "1");
    entityUrl.searchParams.set("format", "json");
    entityUrl.searchParams.set("origin", "*");
    return Object.values(record(record(await fetchJson(entityUrl)).entities)).map(record);
};
const entityNames = (entity) => {
    const labels = Object.values(record(entity.labels)).map((item) => text(record(item).value));
    const aliases = Object.values(record(entity.aliases)).flatMap((items) => list(items).map((item) => text(record(item).value)));
    return unique([...labels, ...aliases].filter(Boolean), (value) => value);
};
const firstClaimValue = (entity, property) => {
    const claim = record(list(record(entity.claims)[property])[0]);
    return record(record(record(claim.mainsnak).datavalue).value);
};
export const queryWikidataEntity = async (entry) => {
    if (!["地点", "事件", "机构", "政权"].includes(entry.kind))
        return null;
    const entities = await wikidataSearch(entry.title);
    const normalized = entry.title.replace(/[市省区县國国]$/u, "");
    const primaryLabel = (candidate) => text(record(record(candidate.labels)["zh-hans"] || record(candidate.labels).zh || record(candidate.labels)["zh-hant"] || record(candidate.labels).en).value);
    const descriptionOf = (candidate) => text(record(record(candidate.descriptions)["zh-hans"] || record(candidate.descriptions).zh || record(candidate.descriptions)["zh-hant"] || record(candidate.descriptions).en).value);
    const ranked = entities.map((candidate, index) => {
        const label = primaryLabel(candidate);
        const names = entityNames(candidate);
        const description = descriptionOf(candidate);
        const matched = names.some((name) => name === entry.title || (entry.kind === "地点" && name.replace(/[市省区县國国]$/u, "") === normalized));
        if (!matched)
            return { candidate, score: Number.NEGATIVE_INFINITY };
        let score = 100 - index;
        if (label === entry.title)
            score += 50;
        if (entry.kind === "地点") {
            if (label === `${normalized}市`)
                score += 120;
            if (/中国|中華人民共和國|中华人民共和国/u.test(description))
                score += 50;
            if (/省会|省會/u.test(description))
                score += 50;
            if (/历史上的行政区|歷史上的行政區/u.test(description))
                score -= 80;
        }
        if (["机构", "政权"].includes(entry.kind)) {
            if (/中国|中國|宋|唐|五代|古代政府|Chinese|China/u.test(description))
                score += 150;
            if (/Holy Roman|Japan|日本|虛構|虚构|Russia|France|英国|英國/i.test(description))
                score -= 180;
        }
        return { candidate, score };
    }).sort((first, second) => second.score - first.score);
    const entity = ranked[0]?.score > 0 ? ranked[0].candidate : undefined;
    if (!entity)
        return null;
    const id = text(entity.id);
    const label = primaryLabel(entity) || entry.title;
    const description = descriptionOf(entity);
    const coordinate = firstClaimValue(entity, "P625");
    const latitude = number(coordinate.latitude);
    const longitude = number(coordinate.longitude);
    const timeValue = firstClaimValue(entity, entry.kind === "机构" ? "P571" : "P585");
    const timeMatch = text(timeValue.time).match(/[+-](\d{1,6})-(\d{2})-(\d{2})/);
    const precision = number(timeValue.precision);
    const time = timeMatch
        ? precision >= 11 && timeMatch[3] !== "00" ? `${timeMatch[1]}-${timeMatch[2]}-${timeMatch[3]}`
            : precision >= 10 && timeMatch[2] !== "00" ? `${timeMatch[1]}-${timeMatch[2]}`
                : timeMatch[1] || "未载"
        : "未载";
    const fields = [
        { label: "规范名", value: label }, { label: "说明", value: description || "Wikidata 未提供中文说明" },
        ...(latitude && longitude ? [{ label: "现代坐标", value: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` }] : []),
        ...(time !== "未载" ? [{ label: entry.kind === "机构" ? "成立日期" : "事件日期", value: time }] : []),
        { label: "Wikidata", value: id },
    ];
    const evidenceRecord = {
        id: `wikidata-${id}`, provider: "Wikimedia Foundation", dataset: `Wikidata · ${entry.kind}实体`, recordId: id,
        status: "official_live", title: entry.kind === "地点" ? "今天的位置" : "跨库实体坐标",
        fact: description || `“${entry.title}”命中 Wikidata 实体。`, url: `https://www.wikidata.org/wiki/${id}`, fields,
    };
    const section = entry.kind === "地点" && latitude && longitude ? {
        id: "modern-place", title: "今天地图上的位置", subtitle: "现代坐标与历史地名分开核验。",
        items: [{ label: "现在叫什么", value: label }, { label: "现代坐标", value: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, url: `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=9/${latitude}/${longitude}` }],
    } : entry.kind === "事件" ? {
        id: "event-entity", title: "这件事在历史时间轴上的坐标", subtitle: "事件日期与实体说明来自独立字段；字段精度不足时只显示到年或月。",
        items: [{ label: "事件", value: label }, { label: "发生时间", value: time }, { label: "资料库说明", value: description || "未载" }, { label: "实体号", value: id, url: `https://www.wikidata.org/wiki/${id}` }],
    } : ["机构", "政权"].includes(entry.kind) ? {
        id: "organization-entity", title: "这个机构的跨库坐标", subtitle: "把规范实体与剧情解释分开，避免同名机构误配。",
        items: [{ label: "规范名", value: label }, { label: "资料库说明", value: description || "未载" }, ...(time !== "未载" ? [{ label: "成立时间", value: time }] : []), { label: "实体号", value: id, url: `https://www.wikidata.org/wiki/${id}` }],
    } : undefined;
    return { record: evidenceRecord, section };
};
const cleanClause = (value) => value.replace(/<[^>]+>/g, "").trim();
export const queryCnkgraph = async (entry) => {
    if (entry.kind !== "典故")
        return null;
    const candidates = unique([entry.mention, entry.title, ...entry.aliases]
        .flatMap((value) => [value, ...value.split(/[，。！？；、,.!?;：:]/u)])
        .map((value) => value.replace(/[“”‘’「」『』《》〈〉]/gu, "").trim())
        .filter((value) => value.length >= 4), (value) => value);
    let writings = [];
    let matched = "";
    for (const candidate of candidates) {
        const payload = record(await fetchJson(`${cnkgraphBase}/api/Writing/Find`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ key: candidate, exactlyMatch: true, showMatchedClauseOnly: false, pageNo: 0 }),
        }));
        writings = list(payload.Writings).map(record).filter((writing) => list(writing.Clauses).some((clause) => cleanClause(text(record(clause).Content)).includes(candidate)));
        if (writings.length) {
            matched = candidate;
            break;
        }
    }
    if (!writings.length)
        return null;
    const writing = writings[0];
    const id = number(writing.Id);
    const clauses = list(writing.Clauses).map((clause) => cleanClause(text(record(clause).Content))).filter(Boolean);
    const clauseIndex = Math.max(0, clauses.findIndex((clause) => clause.includes(matched)));
    const original = clauses.join("");
    let bookItems = [];
    let ledger = [];
    try {
        const books = record(await fetchJson(`${cnkgraphBase}/api/Writing/${id}/BookLinks?pageNo=0`));
        const links = list(books.Links).map(record).slice(0, 5);
        bookItems = links.map((link) => ({
            label: text(link.Book) || "古籍出处", value: [text(link.Volume), text(link.StartPage) && `第 ${text(link.StartPage)} 页`].filter(Boolean).join(" · ") || "卷页未载",
            note: [text(link.PreviousText).slice(-80), text(link.MatchedText), text(link.LaterText).slice(0, 80)].filter(Boolean).join(" … "),
        }));
        ledger = links.map((link) => ({ title: text(link.Book) || "CNKGraph 古籍链接", locator: [text(link.Volume), text(link.StartPage)].filter(Boolean).join(" · ") || "文本位置", url: `${cnkgraphBase}/Writing/${id}` }));
    }
    catch {
        // 原文仍可展示；古籍交叉出处失败会在 limitations 中说明。
    }
    const recordItem = {
        id: `cnkgraph-writing-${id}`, provider: "古典文献知识图谱网", dataset: "CNKGraph 诗文库", recordId: `Writing ${id}`,
        status: "official_live", title: "原典精确命中", fact: `${text(writing.Dynasty)}${text(writing.Author)}《${text(record(writing.Title).Content)}》：${original}`,
        url: `${cnkgraphBase}/Writing/${id}`, fields: [
            { label: "作者", value: `${text(writing.Dynasty)} · ${text(writing.Author)}` },
            { label: "篇名", value: text(record(writing.Title).Content) },
            { label: "命中原句", value: clauses[clauseIndex] || matched },
            { label: "作品编号", value: String(id) },
        ],
    };
    const section = {
        id: "original-text", title: "原句不是孤零零一句", subtitle: "把命中句放回原作上下文，并列出古籍库中的出处坐标。",
        items: [
            { label: `${text(writing.Dynasty)} · ${text(writing.Author)}`, value: `《${text(record(writing.Title).Content)}》`, note: text(writing.Type) },
            { label: "上一句", value: clauses[clauseIndex - 1] || "这是作品首句" },
            { label: "命中原句", value: clauses[clauseIndex] || matched },
            { label: "下一句", value: clauses[clauseIndex + 1] || "这是作品末句" },
            { label: "完整原文", value: original, url: `${cnkgraphBase}/Writing/${id}` },
            ...bookItems,
        ],
    };
    return { record: recordItem, section, ledger, limitations: bookItems.length ? [] : ["本次已命中 CNKGraph 原文，但古籍交叉出处接口没有返回可展示结果。"] };
};

import type { ParsedScene, PropContext, ResearchSession } from "../src/types.ts";
import type { AuditFindingRun, EndpointDefinition, OfficialQueryTask } from "./types.ts";
import { PUBLIC_ROAD_SPARQL_ENDPOINT } from "./public-road.ts";

export const OFFICIAL_API_BASE = "https://data1.library.sh.cn";

export const ENDPOINTS: Record<string, EndpointDefinition> = {
  road: {
    dataset: "road",
    access: "public-linked-data",
    label: "上海地名志 · 道路 Linked Data",
    path: PUBLIC_ROAD_SPARQL_ENDPOINT,
    responseCollection: "data",
    expectedFields: ["name", "temporalValue", "uri", "description", "source", "historyOf"],
  },
  geoname: {
    dataset: "geoname",
    access: "competition-api-key",
    label: "上海地名志 · 经济文化地名",
    path: "/shnh/dmz/webapi/geonames/list",
    responseCollection: "data",
    expectedFields: ["name", "description", "uri"],
  },
  architecture: {
    dataset: "architecture",
    access: "competition-api-key",
    label: "历史建筑",
    path: "/shnh/gmwx/webapi/architecture/getArchitectures",
    responseCollection: "data",
    expectedFields: ["nameS", "address", "des", "uri", "firstImgPath", "road"],
  },
  theater: {
    dataset: "theater",
    access: "competition-api-key",
    label: "电影知识库 · 影剧院",
    path: "/shnh/dydata/webapi/architecture/getArchitecture",
    responseCollection: "data",
    expectedFields: ["nameS", "nameOther", "des", "uri", "bUri", "movieName"],
  },
  event: {
    dataset: "event",
    access: "competition-api-key",
    label: "上海历史事件",
    path: "/webapi/hsly/route/getEventList",
    responseCollection: "data",
    expectedFields: ["title", "description", "dateLabel", "begin", "end", "uri", "eventImagePath"],
  },
  movie: {
    dataset: "movie",
    access: "competition-api-key",
    label: "电影知识库 · 电影",
    path: "/shnh/dydata/webapi/movie/getMovie",
    responseCollection: "data",
    expectedFields: ["name", "date", "type", "uri", "actorList", "directorList"],
  },
  photo: {
    dataset: "photo",
    access: "competition-api-key",
    label: "电影知识库 · 照片",
    path: "/shnh/dydata/webapi/photo/getPhotoList",
    responseCollection: "data",
    expectedFields: ["date", "type", "movieName", "imgPath", "uri", "personList"],
  },
  article: {
    dataset: "article",
    access: "competition-api-key",
    label: "民国期刊 · 篇章全文",
    path: "/shnh/dydata/webapi/artical/getArticalList",
    responseCollection: "data",
    expectedFields: ["magName", "title", "source", "uri", "imagePath", "textUri", "content"],
  },
  picture: {
    dataset: "picture",
    access: "competition-api-key",
    label: "民国期刊 · 书影",
    path: "/shnh/dydata/webapi/picture/getPictureList",
    responseCollection: "data",
    expectedFields: ["magName", "description", "source", "date", "uri", "imagePath"],
  },
};

function task(
  id: string,
  endpointKey: keyof typeof ENDPOINTS,
  params: Record<string, string>,
  reason: string,
): OfficialQueryTask {
  const endpoint = ENDPOINTS[endpointKey];
  if (!endpoint) throw new Error(`Unknown endpoint: ${String(endpointKey)}`);
  return {
    id,
    dataset: endpoint.dataset,
    access: endpoint.access,
    label: endpoint.label,
    endpoint: endpoint.path,
    params: { pageth: "1", pageSize: "10", ...params },
    reason,
    expectedFields: endpoint.expectedFields,
    executed: false,
    state: "planned",
    resultCount: 0,
  };
}

function sceneTerms(text: string): string[] {
  const terms = ["女学生", "男学生", "咖啡馆", "咖啡厅", "菜单", "广告", "电车", "黄包车", "出租汽车", "电影院", "戏院", "服装"];
  return terms.filter((term) => text.includes(term));
}

export function buildOfficialQueryPlan(parsed: ParsedScene): OfficialQueryTask[] {
  if (!parsed.scope.eligible) return [];
  const tasks: OfficialQueryTask[] = [];
  const routeTerms = parsed.route.slice(0, 2);
  const contentTerms = sceneTerms(parsed.rawText);
  const targetYear = parsed.year ? String(parsed.year) : "";

  routeTerms.forEach((place, index) => {
    tasks.push(task(`road-${index + 1}`, "road", { freetext: place, type: "2" }, `核对“${place}”的历史名称与时间区间`));
  });

  const primaryPlace = routeTerms.at(-1) ?? "上海";
  tasks.push(task("geoname-1", "geoname", { freetext: primaryPlace, type: "4" }, `用官方地名实体消歧“${primaryPlace}”`));
  tasks.push(task("architecture-1", "architecture", { freetext: primaryPlace, isRed: "3" }, `查找${primaryPlace}相关历史建筑、地址与道路关系`));
  tasks.push(task("theater-1", "theater", { freetext: primaryPlace }, `查找${primaryPlace}相关影剧院、异名与电影关系`));

  const characterTerm = parsed.character.find((item) => /学生|工人|教师|记者|演员/.test(item));
  if (characterTerm) {
    tasks.push(task("photo-character", "photo", { freetext: characterTerm, ...(targetYear ? { date: targetYear } : {}) }, `检索身份明确且年份接近的“${characterTerm}”照片`));
    tasks.push(task("picture-character", "picture", { freetext: characterTerm, ...(targetYear ? { date: targetYear } : {}) }, `检索“${characterTerm}”相关报刊插图与书影`));
    tasks.push(task("article-character", "article", { freetext: characterTerm }, `检索同期报刊中的“${characterTerm}”文字证据`));
  } else if (parsed.researchDimensions.includes("服装")) {
    tasks.push(task("photo-wardrobe", "photo", { freetext: `${primaryPlace} 服装`, ...(targetYear ? { date: targetYear } : {}) }, `对应服装考据项：检索${targetYear || "目标年份"}${primaryPlace}人物与街景照片`));
  }

  const venueTerm = contentTerms.find((term) => /咖啡|电影院|戏院/.test(term));
  if (venueTerm) {
    tasks.push(task("article-venue", "article", { freetext: venueTerm }, `检索${venueTerm}广告、菜单、营业与价格材料`));
    tasks.push(task("picture-venue", "picture", { freetext: venueTerm, ...(targetYear ? { date: targetYear } : {}) }, `检索${venueTerm}相关室内、店面、菜单与广告图像`));
  }

  if (parsed.researchDimensions.includes("交通")) {
    tasks.push(task("photo-tram", "photo", { freetext: "电车", ...(targetYear ? { date: targetYear } : {}) }, `对应交通考据项：检索${targetYear || "目标年份"}上海电车照片`));
    tasks.push(task("photo-rickshaw", "photo", { freetext: "黄包车", ...(targetYear ? { date: targetYear } : {}) }, `对应交通考据项：检索${targetYear || "目标年份"}上海黄包车照片`));
  }

  if (parsed.researchDimensions.includes("店铺")) {
    tasks.push(task("article-commerce", "article", { freetext: `${primaryPlace} 商店` }, `对应店铺考据项：核对${primaryPlace}周边店名、地址与营业年份`));
  }


  if (parsed.researchDimensions.includes("广告")) {
    tasks.push(task("picture-advertising", "picture", { freetext: "广告", ...(targetYear ? { date: targetYear } : {}) }, `对应广告考据项：检索${targetYear || "目标年份"}上海广告、招牌与版式图像`));
  }
  if (parsed.researchDimensions.includes("食物")) {
    tasks.push(task("article-food", "article", { freetext: "咖啡 饮品" }, `对应食物考据项：检索同期咖啡馆饮品与食品记录`));
  }
  if (parsed.researchDimensions.includes("物价")) {
    tasks.push(task("article-price", "article", { freetext: "咖啡 价目" }, `对应物价考据项：检索同期咖啡馆价格、菜单与广告`));
  }
  if (parsed.researchDimensions.includes("家具")) {
    tasks.push(task("picture-furniture", "picture", { freetext: "咖啡馆 桌椅", ...(targetYear ? { date: targetYear } : {}) }, `对应家具考据项：检索咖啡馆室内、桌椅与陈设图像`));
  }

  if (/电影|电影院|戏院|新电影/.test(parsed.rawText)) {
    tasks.push(task("movie-year", "movie", { ...(targetYear ? { date: targetYear } : {}), freetext: primaryPlace }, `检索${targetYear || "目标年份"}电影与场所关系`));
  }

  if (routeTerms.length) {
    tasks.push(task("picture-place", "picture", { freetext: primaryPlace }, `检索${primaryPlace}相关书影、广告与版式材料`));
    tasks.push(task("event-place", "event", { eventFreeText: primaryPlace, ...(targetYear ? { eventDate: targetYear } : {}) }, `检索${primaryPlace}在${targetYear || "目标年份"}的历史事件`));
  }

  return tasks.slice(0, 24);
}

export function buildOfficialPropQueryPlan(
  query: string,
  context: PropContext,
  parsed: ParsedScene,
): OfficialQueryTask[] {
  if (!parsed.scope.eligible || !query.trim()) return [];
  const target = query.trim().slice(0, 80);
  const year = context.year ? String(context.year) : "";
  const tasks: OfficialQueryTask[] = [
    task("prop-article", "article", { freetext: target }, `在民国期刊全文中核对“${target}”的出现、广告与流通语境`),
    task("prop-picture", "picture", { freetext: target }, `检索“${target}”相关书影、广告与包装图像`),
    task("prop-photo", "photo", { freetext: target, ...(year ? { date: year } : {}) }, `检索${year || "目标年份"}“${target}”相关照片`),
  ];

  if (/路|街|里弄|车站|码头|戏院|剧场|电影院|咖啡馆|饭店|商店/.test(target)) {
    tasks.push(task("prop-geoname", "geoname", { freetext: target, type: "4" }, `用官方地名实体消歧“${target}”`));
    tasks.push(task("prop-architecture", "architecture", { freetext: target, isRed: "3" }, `核对“${target}”相关建筑、地址与道路关系`));
  }
  if (/戏院|剧场|电影院|电影/.test(target)) {
    tasks.push(task("prop-theater", "theater", { freetext: target }, `核对“${target}”的影剧院异名与电影关系`));
    tasks.push(task("prop-movie", "movie", { freetext: target, ...(year ? { date: year } : {}) }, `核对${year || "目标年份"}“${target}”相关电影记录`));
  }
  if (/路|街|车站|电车|黄包车|汽车|线路/.test(target)) {
    const roadTerm = parsed.route.find((place) => target.includes(place)) ?? target;
    tasks.push(task("prop-road", "road", { freetext: roadTerm, type: "2" }, `核对“${target}”的道路名称、时间区间与交通语境`));
  }

  return tasks.slice(0, 8);
}

const maxAuditFindings = 12;
const maxAuditTasks = 36;

export function buildOfficialAuditQueryPlan(
  session: ResearchSession,
): { plan: OfficialQueryTask[]; findingRuns: AuditFindingRun[] } {
  if (!session.parsed.scope.eligible || !session.audit.length) return { plan: [], findingRuns: [] };
  const plan: OfficialQueryTask[] = [];
  const findingRuns: AuditFindingRun[] = [];
  const year = session.parsed.year ? String(session.parsed.year) : "";

  session.audit.slice(0, maxAuditFindings).forEach((finding, index) => {
    const token = finding.token.trim().slice(0, 80);
    if (!token) return;
    const prefix = `audit-${index + 1}`;
    const tasks: OfficialQueryTask[] = [
      task(`${prefix}-article`, "article", { freetext: token }, `L${finding.line} · 在民国期刊全文核对“${token}”的出现、广告与流通语境`),
      task(`${prefix}-picture`, "picture", { freetext: token }, `L${finding.line} · 检索“${token}”相关书影、包装、广告与版式材料`),
    ];

    if (/路|街|车站|码头|电车|黄包车|汽车|线路|坐车/.test(token)) {
      const roadTerm = session.parsed.route.find((place) => token.includes(place)) ?? token;
      tasks.push(task(`${prefix}-road`, "road", { freetext: roadTerm, type: "2" }, `L${finding.line} · 核对“${token}”的道路时间区间或交通语境`));
    } else if (/戏院|剧场|电影院|咖啡馆|咖啡厅|饭店|商店/.test(token)) {
      tasks.push(task(`${prefix}-architecture`, "architecture", { freetext: token, isRed: "3" }, `L${finding.line} · 核对“${token}”相关建筑、地址与功能`));
      if (/戏院|剧场|电影院/.test(token)) {
        tasks.push(task(`${prefix}-theater`, "theater", { freetext: token }, `L${finding.line} · 核对“${token}”的影剧院异名与电影关系`));
      }
    } else {
      tasks.push(task(`${prefix}-photo`, "photo", { freetext: token, ...(year ? { date: year } : {}) }, `L${finding.line} · 检索${year || "目标年份"}“${token}”相关照片`));
    }

    const accepted = tasks.slice(0, Math.max(0, maxAuditTasks - plan.length));
    plan.push(...accepted);
    findingRuns.push({
      findingId: finding.id,
      line: finding.line,
      token,
      claimId: finding.claimRef,
      queryTaskIds: accepted.map((item) => item.id),
    });
  });

  return { plan, findingRuns };
}

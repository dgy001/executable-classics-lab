import "./style.css";
import payload from "./data/snapshot.json";

type NodeId = "A" | "B" | "C" | "D";
type Mode = "compose" | "scanning" | "results" | "empty" | "creation" | "untold-scanning" | "untold-results" | "untold-detail" | "untold-empty";
type CanvasMode = "link" | "move";

type Position = { x: number; y: number };
type QueryEdge = { id: string; from: NodeId; to: NodeId; relation: string };
type Evidence = {
  table: string;
  subjectId: number;
  objectId: number;
  code: number;
  rawRelation: string;
  sourceId: number;
  sourceTitle: string;
  pages: string;
  year: number | null;
};
type ResultEdge = {
  from: NodeId;
  to: NodeId;
  requested: string;
  status: "exact" | "near";
  actual: string;
  evidence: Evidence;
};
type Person = {
  node: NodeId;
  id: number;
  name: string;
  birth: number | null;
  death: number | null;
  indexYear: number | null;
  dynasty: string;
  origin: string;
  url: string;
};
type Result = {
  id: string;
  score: number;
  title: string;
  note: string;
  people: Person[];
  ageSpan: number | null;
  edges: ResultEdge[];
};
type SearchStats = {
  universe: number;
  dynastyPeople: number;
  exactCandidates: number;
  nearCandidates: number;
  returned: number;
  elapsedMs: number;
  computedElapsedMs: number;
  truncatedExactSearch: boolean;
  dynastyDiversity: number;
  expansions: number;
  budgetExhausted: boolean;
  stageTruncations: number;
  cacheHit: boolean;
  coalesced: boolean;
};
type SearchResponse = {
  query: {
    nodes: NodeId[];
    edges: { from: NodeId; to: NodeId; relation: string }[];
    dynasty: string;
    region: string;
    ageSpan: number;
  };
  stats: SearchStats;
  funnel: { value: number; label: string }[];
  results: Result[];
  method: string;
};
type AIStatus = {
  ready: boolean;
  provider: string;
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
};
type ResearchItem = {
  claim?: string;
  question?: string;
  people?: string[];
  whyLocked?: string;
  reasoning?: string;
  knownBoundary?: string;
  mustNotContradict?: string;
  fictionOpening?: string;
  dramaticUse?: string;
  evidenceIds: string[];
};
type ResearchResponse = {
  researchId: string;
  cached: boolean;
  ai: AIStatus;
  coverage: {
    databaseRecordsRead: number;
    recordsPassedToModel: number;
    omittedForContext: number;
    people: { id: number; name: string; birth: number | null; death: number | null; dynasty: string | null; origin: string | null; recordCounts: Record<string, number>; recordTotal: number }[];
  };
  report: {
    title: string;
    thesis: string;
    lockedFacts: ResearchItem[];
    inferences: ResearchItem[];
    blanks: ResearchItem[];
    conflicts: ResearchItem[];
    outline: { workingTitle: string; pointOfView: string; hook: string; beats: string[]; ending: string };
  };
  evidence: Record<string, { id: string; personName: string; category: string; statement: string; source: string; pages: string; coordinate: string }>;
};
type StoryResponse = {
  storyId: string;
  researchId: string;
  cached: boolean;
  ai: AIStatus;
  outline: {
    title: string;
    protagonist: string;
    pointOfView: string;
    historicalCore: string;
    coreEvidenceIds: string[];
    documentedOutcome: string;
    fictionPremise: string;
    dramaticPromise: string;
    relationshipCore: string;
    emotionalDebt: string;
    relationshipTurn: string;
    castFunctions: { person: string; wantsFromOthers: string; activeChoice: string; relationshipCost: string }[];
    relationshipThreads: { fromPerson: string; toPerson: string; factualRelation: string; emotionalTension: string; storyEffect: string }[];
    readerPromise: string;
    openingHook: string;
    informationGap: string;
    revealLadder: { reveal: string; previousBelief: string; newUnderstanding: string; relationshipChange: string }[];
    payoff: string;
    humanCounterforce: string;
    ordinaryLifeHook: string;
    openingCollision: string;
    midpointCost: string;
    irreversibleChoice: string;
    emotionalAftertaste: string;
    oneSentenceStory: string;
    desire: string;
    obstacle: string;
    centralQuestion: string;
    anchorObject: string;
    recurringImage: string;
    historicalPressure: string;
    turn: string;
    endingImage: string;
    scenes: { number: number; timeAndPlace: string; visibleAction: string; innerChange: string; evidenceIds: string[]; fictionSpace: string }[];
    forbiddenClaims: string[];
  };
  pipeline: { outline: string; writing: string };
  story: string;
  characterCount: number;
  stylePolicy: string;
};
type CreationPhase = "researching" | "dossier" | "writing" | "story" | "error";
type CreationErrorKind = "content" | "connection";
type RelationshipScanState = "checking" | "running" | "slow" | "error";
type UntoldTimelineItem = {
  year: number | null;
  kind: string;
  label: string;
  place: string | null;
  sourceId: number;
  sourceTitle: string;
  pages: string;
  coordinate: string;
};
type CareerEvent = {
  kind: string;
  year: number | null;
  sequence: number | null;
  appointment: string;
  office: string;
  place: string;
  sourceId: number;
  sourceTitle: string;
  pages: string;
  coordinate: string;
};
type CareerMatch = {
  pattern: "贬后再升";
  requestedCycles: number;
  verifiedCycles: number;
  datedCycles: number;
  exact: boolean;
  pairs: { demotion: CareerEvent; promotion: CareerEvent }[];
  basis: string;
};
type UntoldLead = {
  id: number;
  name: string;
  birth: number | null;
  death: number | null;
  dynasty: string;
  origin: string;
  gender: string;
  url: string;
  hiddenScore: number;
  dramaPotential: number;
  sourceCoverage: number;
  modernExposureEstimate: number;
  modernViews60Days: number | null;
  externalExposureAvailable: boolean;
  turningPoints: number;
  relationshipPeople: number;
  relationshipRecords: number;
  locations: number;
  sourceCount: number;
  recordTotal: number;
  addressRecords: number;
  officeRecords: number;
  entryRecords: number;
  statusRecords: number;
  eventRecords: number;
  textRecords: number;
  hook: string;
  careerMatch?: CareerMatch;
  cast: { id: number; name: string; relation: string; kind: string; year: number | null; source: string; pages: string; coordinate: string }[];
  trueArc: UntoldTimelineItem[];
  sourceMap: {
    sources: { id: number; title: string; records: number; mainSource: number; pages: string; coordinate: string }[];
    categoryCounts: { label: string; count: number }[];
  };
  adaptationSpace: {
    facts: { claim: string; source: string; pages: string; coordinate: string }[];
    gaps: { title: string; detail: string }[];
    conflicts: { title: string; detail: string }[];
    conflictNote: string;
  };
};
type UntoldResponse = {
  query: Record<string, unknown>;
  stats: { universe: number; demographicCandidates: number; storyCandidates: number; nearestCandidates: number; returned: number; elapsedMs: number; matchMode: "exact" | "nearest" | "none" };
  funnel: { value: number; label: string }[];
  leads: UntoldLead[];
  method: string;
  exposureBasis: string;
  interpretation?: {
    prompt: string;
    summary: string;
    priorities: string[];
    query: {
      dynasty: string;
      region: string;
      gender: string;
      placeKeyword: string;
      minimumTurningPoints: number;
      minimumSources: number;
      requireRelations: boolean;
      preferMigration: boolean;
      careerPattern: "不限" | "贬后再升";
      minimumCareerCycles: number;
    };
    ai: AIStatus;
    cached: boolean;
  };
};

const data = payload as unknown as {
  meta: {
    snapshot: string;
    snapshotDate: string;
    snapshotSha256: string;
    citation: string;
    license: string;
    officialCompetitionScope: number;
  };
  database: {
    people: number;
    songPeople: number;
    associations: number;
    kinships: number;
  };
};

const appElement = document.querySelector<HTMLDivElement>("#app");
if (!appElement) throw new Error("没有找到页面根节点");
const app: HTMLDivElement = appElement;

const RELATIONS = ["老师", "政敌", "夫妻", "姻亲", "同僚", "同门", "朋友", "兄弟", "恩主"];
const EDGE_COLORS: Record<string, string> = {
  老师: "#8a6733",
  政敌: "#9a342b",
  夫妻: "#9b5148",
  姻亲: "#85594f",
  同僚: "#49616a",
  同门: "#626b48",
  朋友: "#70576e",
  兄弟: "#8a4d3e",
  恩主: "#493b2f",
};

const NODE_LABELS: Record<NodeId, string> = { A: "甲", B: "乙", C: "丙", D: "丁" };
const NODE_IDS: NodeId[] = ["A", "B", "C", "D"];
const TABLE_LABELS: Record<string, string> = {
  ASSOC_DATA: "社会关系表",
  KIN_DATA: "亲属关系表",
  BIOG_MAIN: "人物主表",
  BIOG_ADDR_DATA: "人物地点表",
  POSTED_TO_OFFICE_DATA: "任官记录表",
  EVENTS_DATA: "人物事件表",
  ENTRY_DATA: "入仕记录表",
  STATUS_DATA: "身份记录表",
  BIOG_TEXT_DATA: "著述关系表",
  BIOG_SOURCE_DATA: "传记来源表",
};

const tableLabel = (value: string) => TABLE_LABELS[value] ?? "历史关系表";
const sourceLabel = (value: unknown) => String(value ?? "未注明来源")
  .replaceAll("CBDB", "历代人物资料库")
  .replace(/\s*\(Wikipedia\)/gi, "")
  .replace(/\s*\(ctext\)/gi, "")
  .replace(/Wikipedia/gi, "中文百科")
  .replace(/ctext/gi, "中国哲学书电子化计划");
const pageLabel = (value: unknown) => String(value ?? "—")
  .replace(/section_id\s*=\s*/gi, "资料片段 ")
  .replace(/sectionid\s*=\s*/gi, "资料片段 ")
  .replace(/lgid\s*=\s*/gi, "资料条目 ");
const historicalText = (value: unknown) => String(value ?? "")
  .replace(/Y/g, "对方")
  .replace(/X/g, "本人");
const coordinateLabel = (value: unknown) => {
  let output = String(value ?? "");
  Object.entries(TABLE_LABELS).forEach(([raw, label]) => { output = output.replaceAll(raw, label); });
  return output.replaceAll("person", "人物").replaceAll("source", "来源");
};
const formatChineseDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return year && month && day ? `${year}年${month}月${day}日` : value;
};

const positions: Record<NodeId, Position> = {
  A: { x: 25, y: 27 },
  B: { x: 73, y: 27 },
  C: { x: 25, y: 72 },
  D: { x: 73, y: 72 },
};

let mode: Mode = "compose";
let personCount = 3;
let edges: QueryEdge[] = [];
let selectedResult = 0;
let selectedEvidence = 0;
let scanIndex = 0;
let results: Result[] = [];
let scanFunnel = [
  { value: data.database.people, label: "连接本地人物资料库" },
  { value: 0, label: "按时代筛选人物" },
  { value: 0, label: "运行图模式匹配" },
  { value: 0, label: "计算近似结构" },
  { value: 0, label: "返回真实组合" },
];
let lastStats: SearchStats | null = null;
let searchSerial = 0;
const RELATIONSHIP_SEARCH_TIMEOUT_SECONDS = 15;
let relationshipScanState: RelationshipScanState = "checking";
let relationshipScanElapsed = 0;
let relationshipScanError = "";
let relationshipScanTimer = 0;
let relationshipSearchController: AbortController | null = null;
let overlay: "none" | "import" | "audit" | "about" | "relation" | "ai" = "none";
let toastTimer = 0;
let queryStart: NodeId | null = null;
let dragDraft: { from: NodeId; x: number; y: number } | null = null;
let canvasMode: CanvasMode = "link";
let pendingEdge: { from: NodeId; to: NodeId; relation: string } | null = null;
const filters = { dynasty: "不限时代", region: "不限地点", age: "999" };
let untoldPrompt = "";
let untoldLeads: UntoldLead[] = [];
let selectedUntold = 0;
let untoldStats: UntoldResponse["stats"] | null = null;
let untoldExposureBasis = "";
let untoldInterpretation: UntoldResponse["interpretation"] | null = null;
let aiStatus: AIStatus = { ready: false, provider: "正在检测", baseUrl: "", model: "", hasApiKey: false };
let creationPhase: CreationPhase = "researching";
let creationResearch: ResearchResponse | null = null;
let creationStory: StoryResponse | null = null;
let creationError = "";
let creationErrorKind: CreationErrorKind = "content";
let creationStatus = "正在汇集人物档案";
let creationResultId = "";
let creationSerial = 0;
let creationElapsed = 0;
let creationTimer = 0;

const formatNumber = (value: number) => new Intl.NumberFormat("zh-CN").format(value);
const isModelConnectionError = (message: string) =>
  /无法连接|没有找到已登录|无法启动|调用失败|退出状态|超时|连接中断|网络|状态码|服务不可用/.test(message);
const escapeHtml = (value: unknown) => String(value ?? "")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");
const icon = (name: string) => {
  const paths: Record<string, string> = {
    upload: '<path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v5h14v-5"/>',
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    rotate: '<path d="M20 7v5h-5M4 17v-5h5M6.1 9a7 7 0 0 1 11.5-2L20 12M4 12l2.4 5a7 7 0 0 0 11.5-2"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    spark: '<path d="m12 2 1.5 5.5L19 9l-5.5 1.5L12 16l-1.5-5.5L5 9l5.5-1.5L12 2ZM5 16l.8 2.2L8 19l-2.2.8L5 22l-.8-2.2L2 19l2.2-.8L5 16Z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1.1-1.1"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16h16V8l-6-6Z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24">${paths[name] ?? ""}</svg>`;
};

function applyPersonLayout(count: number) {
  const layouts: Record<number, Partial<Record<NodeId, Position>>> = {
    1: { A: { x: 50, y: 50 } },
    2: { A: { x: 27, y: 50 }, B: { x: 73, y: 50 } },
    3: { A: { x: 50, y: 25 }, B: { x: 27, y: 72 }, C: { x: 73, y: 72 } },
    4: { A: { x: 25, y: 27 }, B: { x: 73, y: 27 }, C: { x: 25, y: 72 }, D: { x: 73, y: 72 } },
  };
  Object.entries(layouts[count] ?? layouts[4]).forEach(([id, position]) => {
    positions[id as NodeId] = position as Position;
  });
}

function setPersonCount(count: number) {
  personCount = Math.min(4, Math.max(3, count));
  const allowed = new Set(NODE_IDS.slice(0, personCount));
  edges = edges.filter((edge) => allowed.has(edge.from) && allowed.has(edge.to));
  selectedResult = 0;
  selectedEvidence = 0;
  selectedUntold = 0;
  mode = "compose";
  applyPersonLayout(personCount);
  render();
}

function isConnectedStructure() {
  const nodes = NODE_IDS.slice(0, personCount);
  if (edges.length === 0) return false;
  const visited = new Set<NodeId>([nodes[0]]);
  let changed = true;
  while (changed) {
    changed = false;
    edges.forEach((edge) => {
      if (visited.has(edge.from) && !visited.has(edge.to)) {
        visited.add(edge.to);
        changed = true;
      }
      if (visited.has(edge.to) && !visited.has(edge.from)) {
        visited.add(edge.from);
        changed = true;
      }
    });
  }
  return nodes.every((node) => visited.has(node));
}

function countSelectorMarkup() {
  return `<div class="structure-switch" role="radiogroup" aria-label="关系结构人数">
    ${[3, 4].map((count) => `<button role="radio" aria-checked="${personCount === count}" class="${personCount === count ? "active" : ""}" data-person-count="${count}"><b>${count === 3 ? "三人" : "四人"}</b><span>${count === 3 ? "关系更集中" : "结构更完整"}</span></button>`).join("")}
  </div>`;
}

function loadExample() {
  personCount = 4;
  applyPersonLayout(4);
  edges = [
    { id: "ab", from: "A", to: "B", relation: "老师" },
    { id: "ac", from: "A", to: "C", relation: "政敌" },
    { id: "bd", from: "B", to: "D", relation: "姻亲" },
    { id: "cd", from: "C", to: "D", relation: "同僚" },
  ];
  render();
  showToast("示例结构已装载。拖动节点，点击线上的关系可切换。", "success");
}

function clearGraph() {
  edges = [];
  mode = "compose";
  queryStart = null;
  render();
}

function edgePath(from: Position, to: Position) {
  const x1 = from.x;
  const y1 = from.y;
  const x2 = to.x;
  const y2 = to.y;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.sqrt(dx * dx + dy * dy) || 1;
  const offsetX = (dx / length) * 7;
  const offsetY = (dy / length) * 9;
  return { x1: x1 + offsetX, y1: y1 + offsetY, x2: x2 - offsetX, y2: y2 - offsetY };
}

function graphSvg(result?: Result) {
  const sourceEdges = result
    ? result.edges.map((edge, index) => ({
        id: `result-${index}`,
        from: edge.from,
        to: edge.to,
        relation: edge.requested,
        status: edge.status,
      }))
    : edges.map((edge) => ({ ...edge, status: "exact" as const }));

  return `
    <svg class="edge-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        ${RELATIONS.map(
          (relation) =>
            `<marker id="arrow-${relation}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${EDGE_COLORS[relation]}"/></marker>`,
        ).join("")}
        <marker id="arrow-near" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#8d8f87"/></marker>
      </defs>
      ${sourceEdges
        .map((edge) => {
          const path = edgePath(positions[edge.from], positions[edge.to]);
          const color = edge.status === "near" ? "#7a7264" : EDGE_COLORS[edge.relation] ?? "#493b2f";
          return `<line data-edge-line="${edge.id}" x1="${path.x1}" y1="${path.y1}" x2="${path.x2}" y2="${path.y2}" stroke="${color}" class="edge-line ${edge.status === "near" ? "is-near" : ""}" marker-end="url(#${edge.status === "near" ? "arrow-near" : `arrow-${edge.relation}`})"/>`;
        })
        .join("")}
      <line id="draft-edge" class="edge-line draft-edge" x1="0" y1="0" x2="0" y2="0"/>
    </svg>
    ${sourceEdges
      .map((edge) => {
        const from = positions[edge.from];
        const to = positions[edge.to];
        const left = (from.x + to.x) / 2;
        const top = (from.y + to.y) / 2;
        const resultEdge = result?.edges.find((item) => item.from === edge.from && item.to === edge.to);
        return `<button class="edge-label ${edge.status === "near" ? "is-near" : ""}" data-edge-id="${edge.id}" style="left:${left}%;top:${top}%" ${result ? "disabled" : ""}>
          <span>${edge.relation}</span>${resultEdge?.status === "near" ? `<small>${resultEdge.actual === "未记录" ? "∅ 当前未记录" : `≈ ${resultEdge.evidence.rawRelation}`}</small>` : ""}
        </button>`;
      })
      .join("")}
  `;
}

function nodeMarkup(id: NodeId, result?: Result) {
  const person = result?.people.find((item) => item.node === id);
  const position = positions[id];
  if (person) {
    const years = person.birth
      ? `${person.birth}—${person.death ?? "?"}`
      : `索引年 ${person.indexYear ?? "?"}`;
    return `<article class="motif-node person-node" data-node="${id}" style="left:${position.x}%;top:${position.y}%">
      <span class="node-index">${NODE_LABELS[id]}</span>
      <div class="person-seal" aria-hidden="true">${person.name.slice(0, 1)}</div>
      <div class="person-copy">
        <strong>${person.name}</strong>
        <span>${person.dynasty} · ${years} · ${person.origin}</span>
        <a href="${person.url}" target="_blank" rel="noreferrer">人物资料第 ${person.id} 号 ${icon("arrow")}</a>
      </div>
    </article>`;
  }
  return `<button class="motif-node empty-node ${canvasMode === "link" ? "link-mode" : "move-mode"}" data-node="${id}" style="left:${position.x}%;top:${position.y}%" aria-label="人物${NODE_LABELS[id]}，${canvasMode === "link" ? "拖向另一人物建立关系" : "可移动位置"}">
    <span class="node-letter">${NODE_LABELS[id]}</span>
    <span class="node-caption">${canvasMode === "link" ? "拖向另一节点" : "移动节点位置"}</span>
    <span class="node-port" aria-hidden="true"></span>
  </button>`;
}

function filtersMarkup() {
  return `<div class="scope-strip" aria-label="可选检索范围">
    <span>可选范围</span>
    <label><small>时代</small><select id="dynasty-select" aria-label="时代"><option ${filters.dynasty === "不限时代" ? "selected" : ""}>不限时代</option><option ${filters.dynasty === "宋代" ? "selected" : ""}>宋代</option><option ${filters.dynasty === "唐代" ? "selected" : ""}>唐代</option><option ${filters.dynasty === "明代" ? "selected" : ""}>明代</option><option ${filters.dynasty === "清代" ? "selected" : ""}>清代</option></select></label>
    <label><small>地点</small><select id="region-select" aria-label="地点"><option ${filters.region === "不限地点" ? "selected" : ""}>不限地点</option><option ${filters.region === "江南关联" ? "selected" : ""}>江南关联</option><option ${filters.region === "中原关联" ? "selected" : ""}>中原关联</option><option ${filters.region === "岭南关联" ? "selected" : ""}>岭南关联</option></select></label>
    <label><small>年龄</small><select id="age-select" aria-label="年龄跨度"><option value="999" ${filters.age === "999" ? "selected" : ""}>不限年龄</option><option value="30" ${filters.age === "30" ? "selected" : ""}>相差不超过三十年</option><option value="40" ${filters.age === "40" ? "selected" : ""}>相差不超过四十年</option><option value="60" ${filters.age === "60" ? "selected" : ""}>相差不超过六十年</option></select></label>
  </div>`;
}

function composeSidebar() {
  return "";
}

function composeInspector() {
  return "";
}

function composeWorkspace() {
  const activeNodes = new Set(edges.flatMap((edge) => [edge.from, edge.to])).size;
  const canSearch = edges.length > 0 && activeNodes === personCount && isConnectedStructure();
  const visibleNodes = NODE_IDS.slice(0, personCount);
  return `<main class="workspace compose-workspace">
    <header class="query-hero">
      <div><span>不输入名字，只描述关系</span><h1>画下三四个人的关系，<br/><em>去历史里找真的。</em></h1><p>拉一条线、选择一种关系。系统会在六十六万真实人物中寻找完全对应或最接近的组合。</p></div>
      ${countSelectorMarkup()}
    </header>
    <section class="relation-studio">
      <div class="studio-toolbar">
        ${filtersMarkup()}
        <div class="studio-actions"><button id="load-example">载入示例</button><button id="clear-graph">清空关系</button></div>
      </div>
      <section class="graph-stage" id="graph-stage" aria-label="人物关系结构画布">
        <div class="stage-coordinate x">${personCount === 3 ? "三人结构" : "四人结构"}</div>
        ${graphSvg()}
        ${visibleNodes.map((id) => nodeMarkup(id)).join("")}
        ${edges.length === 0 ? `<div class="first-hint"><span>起</span><p>从任一人物拖向另一人物<br/><button id="hint-example">不知道怎么画？载入示例</button></p></div>` : ""}
      </section>
      <div class="relation-receipt">
        <div class="defined-relations">${edges.length ? edges.map((edge) => `<span><b>${NODE_LABELS[edge.from]}</b>${edge.relation}<b>${NODE_LABELS[edge.to]}</b></span>`).join("") : `<span class="empty">关系会在这里汇成一句可检查的查询</span>`}</div>
        <div class="search-summary"><span>${canSearch ? `${personCount} 位人物已连成一张关系网` : activeNodes === personCount ? "还要把两组关系连在一起" : edges.length ? `还需接入 ${personCount - activeNodes} 位人物` : "先定义一条关系"}</span><p>${canSearch ? "搜索后选择一组真人，人物核对与成稿会自动连续完成。" : "每个人都必须属于同一张关系网，关系确认后仍可修改。"}</p></div>
        <button class="find-button ${canSearch ? "" : "is-incomplete"}" id="find-button"><span>${canSearch ? "去历史里找人" : activeNodes === personCount ? "请连成一张关系网" : edges.length ? "请连接全部人物" : "等待关系"}</span>${icon("arrow")}</button>
      </div>
    </section>
    <div class="query-proof"><span>${formatNumber(data.database.people)} 位人物</span><i></i><span>${formatNumber(data.database.associations + data.database.kinships)} 条人物关系</span><i></i><span>每条结果可回查</span></div>
  </main>`;
}

function untoldIntroWorkspace() {
  return `<main class="workspace solo-prompt-workspace">
    <div class="solo-prompt-stage">
      <span class="solo-overline">六十六万份真实人物档案，等你说出想找的人</span>
      <h1>你想找一个<br/><em>怎样的人？</em></h1>
      <p class="solo-intro">不用选择时代、地点或人物标签。像对选题策划说话一样，直接描述；本机智能会判断条件，再去人物资料库里寻找。</p>
      <form class="solo-prompt-form" id="untold-prompt-form">
        <textarea id="untold-prompt" maxlength="1200" aria-label="描述你想寻找的历史人物" placeholder="例如：找一个清代江南的女性。她一生至少经历两次巨大转折，关系复杂，去过很多地方，史料要够写，但今天最好没什么人知道。">${escapeHtml(untoldPrompt)}</textarea>
        <div class="solo-prompt-action">
          <span>一句话即可 · 未提及的条件不会擅自收窄</span>
          <button type="submit" id="find-untold"><b>开始寻找</b>${icon("arrow")}</button>
        </div>
      </form>
      <div class="solo-proof"><i></i><span>搜索会真实读取 ${formatNumber(data.database.people)} 位人物的地点、履历、关系、事件与来源记录</span></div>
    </div>
  </main>`;
}

function untoldResultsWorkspace() {
  const careerTarget = untoldInterpretation?.query.minimumCareerCycles ?? 0;
  const nearestCareer = untoldStats?.matchMode === "nearest" && careerTarget > 0;
  return `<main class="workspace untold-results-workspace">
    <header class="solo-results-head">
      <button class="solo-back" id="back-to-untold">← 换一种描述</button>
      <span>${nearestCareer ? `没有人物能由当前资料证明 ${careerTarget} 次完整经历` : `寻得 ${untoldLeads.length} 位真实人物`}</span>
      <h1>${nearestCareer ? `资料库里，<em>最接近的是这些。</em>` : `历史里，<em>还有这些人。</em>`}</h1>
      <blockquote>“${escapeHtml(untoldPrompt)}”</blockquote>
      <div class="intent-readback"><span>智能理解</span><p>${escapeHtml(untoldInterpretation?.summary ?? "按你的描述寻找故事性高、史料可回查的长尾人物。")}</p>${untoldInterpretation?.priorities.map((item) => `<i>${escapeHtml(item)}</i>`).join("") ?? ""}</div>
      <small>${nearestCareer ? `从 ${formatNumber(untoldStats?.demographicCandidates ?? 0)} 位条件候选中，没有一位能由当前任官记录核验至少 ${careerTarget} 次；以下人物至少有一次可回查的“贬后再升”，每张卡都明确写出实际次数与差距。` : `从 ${formatNumber(untoldStats?.demographicCandidates ?? 0)} 位条件候选中，筛出 ${formatNumber(untoldStats?.storyCandidates ?? 0)} 位故事候选；以下按史料、戏剧性与低曝光综合排序。`}</small>
    </header>
    <section class="story-lead-grid">
      ${untoldLeads.map((lead, index) => `<article class="story-lead-card" style="--delay:${index * 70}ms">
        <div class="lead-top"><span>${nearestCareer ? "最接近" : "第"} ${String(index + 1).padStart(2, "0")} 位</span><b>${lead.hiddenScore}<small>选题分</small></b></div>
        <div class="lead-person"><div class="lead-seal">${escapeHtml(lead.name).slice(0, 1)}</div><div><h2>${escapeHtml(lead.name)}</h2><p>${lead.birth || "?"}—${lead.death || "?"} · ${escapeHtml(lead.dynasty || "时代未详")} · ${escapeHtml(lead.origin)}</p></div></div>
        <p class="lead-hook">${escapeHtml(historicalText(lead.hook))}</p>
        ${lead.careerMatch ? careerProofMarkup(lead.careerMatch, false) : ""}
        <div class="lead-metrics"><div><span>戏剧潜力</span><b>${lead.dramaPotential}</b></div><div><span>史料覆盖</span><b>${lead.sourceCoverage}</b></div><div><span>现代曝光</span><b>${lead.modernExposureEstimate}</b></div></div>
        <div class="lead-card-foot"><span>${lead.careerMatch ? `明确核验 ${lead.careerMatch.verifiedCycles} 次 / 要求 ${lead.careerMatch.requestedCycles} 次` : `${lead.relationshipPeople} 位关系人物 · ${lead.locations} 个地点 · ${lead.turningPoints} 个人生节点`}</span><button data-open-untold="${index}">打开选题案卷 ${icon("arrow")}</button></div>
      </article>`).join("")}
    </section>
    <p class="solo-exposure-note">${escapeHtml(untoldExposureBasis)}</p>
  </main>`;
}

function careerEventLabel(event: CareerEvent) {
  const when = event.year ? `${event.year} 年` : event.sequence !== null ? `次序 ${event.sequence}` : "时间未详";
  const place = event.place && event.place !== "地点未详" ? ` · ${event.place}` : "";
  return `${when} · ${event.appointment} · ${event.office}${place}`;
}

function careerProofMarkup(match: CareerMatch, detailed: boolean) {
  const pairs = detailed ? match.pairs : match.pairs.slice(0, 1);
  return `<div class="career-proof ${match.exact ? "exact" : "nearest"}">
    <div><span>检索条件核验</span><b>${match.verifiedCycles} 次已证 / 要求 ${match.requestedCycles} 次</b></div>
    ${pairs.map((pair, index) => `<article><i>${String(index + 1).padStart(2, "0")}</i><p><strong>${escapeHtml(careerEventLabel(pair.demotion))}</strong><em>↓ 后续再升</em><strong>${escapeHtml(careerEventLabel(pair.promotion))}</strong></p>${detailed ? `<small>${escapeHtml(sourceLabel(pair.demotion.sourceTitle))} · ${escapeHtml(pageLabel(pair.demotion.pages))} · ${escapeHtml(coordinateLabel(pair.demotion.coordinate))}<br/>${escapeHtml(sourceLabel(pair.promotion.sourceTitle))} · ${escapeHtml(pageLabel(pair.promotion.pages))} · ${escapeHtml(coordinateLabel(pair.promotion.coordinate))}</small>` : ""}</article>`).join("")}
    ${!match.exact ? `<footer>未达到要求，作为最接近结果展示；没有用普通人生节点补足次数。</footer>` : ""}
  </div>`;
}

function untoldDetailWorkspace(lead: UntoldLead) {
  const conflicts = lead.adaptationSpace.conflicts;
  return `<main class="workspace untold-detail-workspace">
    <button class="back-to-leads" id="back-to-untold-results">← 返回全部故事线索</button>
    <header class="untold-pack-head"><div><span class="eyebrow">开发选题包 · 真实人物第 ${lead.id} 号</span><h1>${escapeHtml(lead.name)}</h1><p>${lead.birth || "?"}—${lead.death || "?"} · ${escapeHtml(lead.dynasty || "时代未详")} · ${escapeHtml(lead.origin)}</p></div><div class="hidden-score-seal"><strong>${lead.hiddenScore}</strong><span>隐蔽<br/>选题分</span></div></header>
    <section class="pack-hook"><span>一句话提案</span><blockquote>${escapeHtml(historicalText(lead.hook))}</blockquote></section>
    ${lead.careerMatch ? `<section class="pack-section career-pack"><div class="pack-section-head"><span>验</span><div><b>原条件逐项核验</b><p>只认任官表中的贬降与后续擢升，不拿其他节点凑数。</p></div><strong>${lead.careerMatch.verifiedCycles}/${lead.careerMatch.requestedCycles}</strong></div>${careerProofMarkup(lead.careerMatch, true)}</section>` : ""}
    <section class="pack-section"><div class="pack-section-head"><span>一</span><div><b>真实角色阵容</b><p>所有角色都来自亲属或社会关系记录。</p></div><strong>${lead.cast.length}</strong></div><div class="cast-grid">${lead.cast.map((person) => `<article><span>${escapeHtml(person.name).slice(0, 1)}</span><div><b>${escapeHtml(person.name)}</b><p>${escapeHtml(historicalText(person.relation))} · ${escapeHtml(person.kind)}</p><small>${escapeHtml(sourceLabel(person.source))} · ${escapeHtml(pageLabel(person.pages))}</small></div></article>`).join("") || `<p class="empty-pack">当前没有足够关系人物可展示。</p>`}</div></section>
    <section class="pack-section"><div class="pack-section-head"><span>二</span><div><b>真实人生轴</b><p>只排列资料库已经记录的节点；年份未知也会保留。</p></div><strong>${lead.trueArc.length}</strong></div><ol class="true-arc">${lead.trueArc.map((item) => `<li><time>${item.year ?? "年未详"}</time><i></i><div><span>${escapeHtml(item.kind)}</span><b>${escapeHtml(historicalText(item.label))}</b>${item.place ? `<p>${escapeHtml(historicalText(item.place))}</p>` : ""}<small>${escapeHtml(sourceLabel(item.sourceTitle))} · ${escapeHtml(pageLabel(item.pages))} · ${escapeHtml(coordinateLabel(item.coordinate))}</small></div></li>`).join("")}</ol></section>
    <section class="pack-section adaptation-space"><div class="pack-section-head"><span>三</span><div><b>改编空间</b><p>一眼分清哪里必须守住，哪里可以创作。</p></div></div><div class="adaptation-columns"><div class="fact-column"><h3>史实</h3>${lead.adaptationSpace.facts.map((fact) => `<article><b>${escapeHtml(historicalText(fact.claim))}</b><small>${escapeHtml(sourceLabel(fact.source))} · ${escapeHtml(pageLabel(fact.pages))} · ${escapeHtml(coordinateLabel(fact.coordinate))}</small></article>`).join("")}</div><div class="gap-column"><h3>空白</h3>${lead.adaptationSpace.gaps.map((gap) => `<article><b>${escapeHtml(gap.title)}</b><p>${escapeHtml(gap.detail)}</p></article>`).join("")}</div><div class="conflict-column"><h3>冲突</h3>${conflicts.length ? conflicts.map((item) => `<article><b>${escapeHtml(item.title)}</b><p>${escapeHtml(item.detail)}</p></article>`).join("") : `<article><b>尚未自动检出</b><p>${escapeHtml(lead.adaptationSpace.conflictNote)}</p></article>`}</div></div></section>
  </main>`;
}

function untoldDetailInspector(lead: UntoldLead) {
  return `<aside class="right-rail untold-pack-rail">
    <div class="section-kicker"><span>来源地图</span>还能往哪里深挖</div>
    <div class="pack-score-grid"><div><span>戏剧潜力</span><strong>${lead.dramaPotential}</strong></div><div><span>史料覆盖</span><strong>${lead.sourceCoverage}</strong></div><div><span>现代曝光</span><strong>${lead.modernExposureEstimate}</strong></div><div><span>关系人物</span><strong>${lead.relationshipPeople}</strong></div></div>
    <div class="source-category-list">${lead.sourceMap.categoryCounts.map((item) => `<div><span>${escapeHtml(item.label)}</span><b>${formatNumber(item.count)}</b></div>`).join("")}</div>
    <div class="source-title-list"><span>主要资料来源</span>${lead.sourceMap.sources.slice(0, 7).map((source) => `<details><summary>${escapeHtml(sourceLabel(source.title))}</summary><p>${formatNumber(source.records)} 条 · 页 ${escapeHtml(pageLabel(source.pages))}</p><small>${escapeHtml(coordinateLabel(source.coordinate))}</small></details>`).join("") || `<p>当前没有题名明确的来源。</p>`}</div>
    <a class="outline-button full-button" href="${lead.url}" target="_blank" rel="noreferrer">打开人物原始资料</a>
    <button class="find-button creation-button" id="continue-create"><span>继续深度考据与创作</span>${icon("spark")}</button>
    <p class="style-note">先由本机考据模型核清史实、推断与空白，再决定是否生成小说。</p>
  </aside>`;
}

function untoldEmptyWorkspace() {
  return `<main class="workspace empty-result-workspace"><div class="empty-result-card"><span class="eyebrow">这句话已经查完</span><h1>这次没有找到<br/><em>足够可靠的人物。</em></h1><p>${escapeHtml(untoldInterpretation?.summary ?? "系统已经理解并执行了你的描述")}。没有用名人或编造人物填满结果。</p><button class="find-button" id="back-to-untold"><span>换一种说法</span>${icon("arrow")}</button></div></main>`;
}

function scanningWorkspace() {
  const current = scanFunnel[scanIndex] ?? scanFunnel[scanFunnel.length - 1];
  if (personCount === 1) {
    return `<main class="workspace solo-scanning-workspace">
      <div class="solo-scan-stage" aria-live="polite">
        <span class="solo-overline">本机智能正在替你读条件</span>
        <blockquote>“${escapeHtml(untoldPrompt)}”</blockquote>
        <div class="solo-scan-count"><strong>${formatNumber(current.value)}</strong><span>${escapeHtml(current.label)}</span></div>
        <div class="solo-scan-line"><i style="--progress:${Math.max(8, ((scanIndex + 1) / scanFunnel.length) * 100)}%"></i></div>
        <p>先理解你的描述，再把条件交给真实人物资料库；不会先编名字或故事。</p>
      </div>
    </main>`;
  }
  if (relationshipScanState === "error") {
    return `<main class="workspace scanning-workspace">
      <div class="scan-failure" role="alert">
        <span class="scan-failure-seal">止</span>
        <span class="eyebrow">本机查询已停止</span>
        <h1>这次没有一直卡着。</h1>
        <p>${escapeHtml(relationshipScanError)}</p>
        <div class="scan-failure-facts"><span>已经等待</span><b>${relationshipScanElapsed} 秒</b><span>人物主表</span><b>${formatNumber(data.database.people)} 条</b></div>
        <div class="scan-failure-actions">
          <button class="find-button" id="retry-search"><span>按原条件重试</span>${icon("rotate")}</button>
          <button class="outline-button" id="back-to-query">返回修改关系</button>
        </div>
      </div>
    </main>`;
  }
  const isChecking = relationshipScanState === "checking";
  const isSlow = relationshipScanState === "slow";
  const statusTitle = isChecking ? "正在确认本机资料服务" : isSlow ? "查询仍在计算，尚未返回" : "真实关系查询正在计算";
  const statusDetail = isChecking
    ? "三秒内没有响应，就会直接说明连接故障。"
    : isSlow
      ? "后端正在完成有上限的近似结构计算；不会在页面离开后继续空转。"
      : "请求已经发出；全库只求解一次，完成后会一次性返回结果。";
  const waitProgress = Math.min(100, Math.max(2, (relationshipScanElapsed / RELATIONSHIP_SEARCH_TIMEOUT_SECONDS) * 100));
  return `<main class="workspace scanning-workspace">
    <div class="scan-grid" aria-live="polite">
      <span class="scan-seal">寻</span>
      <span class="eyebrow">关系反搜 · 本机实算</span>
      <h1>${relationshipScanElapsed}<small> 秒</small></h1>
      <p>${statusTitle}</p>
      <div class="scan-live-state ${isChecking ? "checking" : isSlow ? "slow" : "running"}">
        <i></i>
        <div><b>${isChecking ? "正在连接" : "本机服务已连接"}</b><span>${statusDetail}</span></div>
      </div>
      <div class="scan-wait-window"><i style="--wait:${waitProgress}%"></i></div>
      <div class="scan-wait-label"><span>已等待 ${relationshipScanElapsed} 秒</span><span>${RELATIONSHIP_SEARCH_TIMEOUT_SECONDS} 秒自动停止</span></div>
      <div class="scan-query-receipt"><span>${personCount} 位人物</span><span>${edges.length} 条关系</span><span>${escapeHtml(filters.dynasty)}</span><span>${escapeHtml(filters.region)}</span></div>
      <div class="scan-honesty">人物主表共 ${formatNumber(data.database.people)} 条。后端没有提供内部百分比，所以这里不再播放虚假的五步进度。</div>
      <button class="scan-cancel" id="back-to-query">停止等待并返回修改</button>
    </div>
  </main>`;
}

function resultsSidebar() {
  return `<section class="result-choices" aria-label="真实人物候选">
    ${results.map((result, index) => `<button class="result-choice ${selectedResult === index ? "active" : ""}" data-result-index="${index}">
      <span>${String(index + 1).padStart(2, "0")}</span><b>${result.people.map((person) => person.name).join(" · ")}</b><small>${result.score} 分</small>
    </button>`).join("")}
  </section>`;
}

function resultsWorkspace(result: Result) {
  const exactEdges = result.edges.filter((edge) => edge.status === "exact");
  const nearEdges = result.edges.filter((edge) => edge.status === "near");
  return `<main class="workspace result-workspace">
    <header class="result-heading">
      <button class="back-button" id="back-to-query">← 修改关系</button>
      <div><span>寻得 ${results.length} 组真实人物 · ${lastStats?.elapsedMs ?? 0} 毫秒</span><h1>历史上，<em>真有这样的关系。</em></h1><p>先选一组。下一步会自动查完人物生平、锁定史实边界，并写成一篇完整故事。</p></div>
      <div class="score-disc"><strong>${result.score}</strong><span>结构相似度</span></div>
    </header>
    <div class="result-focus">
      <section class="graph-stage result-stage" id="graph-stage" aria-label="匹配到的历史人物关系结构">
        <div class="match-stamp">真人<br/>实录</div>
        ${graphSvg(result)}
        ${result.people.map((person) => nodeMarkup(person.node, result)).join("")}
      </section>
      <div class="result-footnote">
        <div><span class="exact-dot"></span><b>${exactEdges.length} 条完全匹配</b><p>${exactEdges.map((edge) => edge.requested).join("、") || "无"}</p></div>
        <div><span class="near-dot"></span><b>${nearEdges.length} 条差异边</b><p>${nearEdges.map((edge) => edge.actual === "未记录" ? `${NODE_LABELS[edge.from]}—${NODE_LABELS[edge.to]} 当前未记录` : `${historicalText(edge.evidence.rawRelation)}对应${edge.requested}`).join("；") || "全部关系完全对应"}</p></div>
        <div><span class="age-dot"></span><b>年龄跨度</b><p>${result.ageSpan === null ? "资料不足" : `${result.ageSpan} 年`}</p></div>
        <p class="result-note">${result.note}</p>
      </div>
    </div>
  </main>`;
}

function evidenceInspector(result: Result) {
  const edge = result.edges[selectedEvidence] ?? result.edges[0];
  const evidence = edge.evidence;
  return `<section class="evidence-rail">
    <div class="evidence-heading"><div><span>关系据证</span><h2>每条关系，都能回到原始记录。</h2></div><button class="find-button creation-button" id="continue-create"><span>用这组人物生成故事</span>${icon("spark")}</button></div>
    <div class="edge-tabs" role="tablist">
      ${result.edges
        .map(
          (item, index) => `<button role="tab" aria-selected="${selectedEvidence === index}" class="${selectedEvidence === index ? "active" : ""}" data-evidence-index="${index}">
            <i class="${item.status}"></i><b>${NODE_LABELS[item.from]}→${NODE_LABELS[item.to]}</b><span>${item.requested}</span>
          </button>`,
        )
        .join("")}
    </div>
    <div class="evidence-card ${edge.status}">
      <div class="evidence-status">${edge.status === "exact" ? `${icon("check")} 完全对应` : edge.actual === "未记录" ? "∅ 当前快照未记录此边" : "≈ 其他真实关系替代"}</div>
      <h3>${edge.requested}</h3>
      <div class="evidence-arrow"><b>${result.people.find((person) => person.node === edge.from)?.name ?? edge.from}</b><span>→</span><b>${result.people.find((person) => person.node === edge.to)?.name ?? edge.to}</b></div>
      <dl>
        <div><dt>资料库原始关系</dt><dd>${evidence.rawRelation}</dd></div>
        <div><dt>数据坐标</dt><dd>${tableLabel(evidence.table)} · 关系编号 ${evidence.code}</dd></div>
        <div><dt>人物编号</dt><dd>${evidence.subjectId} → ${evidence.objectId}</dd></div>
        <div><dt>来源</dt><dd>${sourceLabel(evidence.sourceTitle)}</dd></div>
        <div><dt>页码</dt><dd>${pageLabel(evidence.pages)}</dd></div>
      </dl>
    </div>
    <button class="evidence-audit-link" id="open-audit">${icon("database")} 查看完整数据审计</button>
  </section>`;
}

function headerMarkup() {
  return `<header class="app-header">
    <button class="brand" id="brand-home" aria-label="回到关系反搜"><span class="brand-mark"><i></i><i></i><i></i><i></i></span><strong>关系反搜</strong><em>真实历史人物</em></button>
    <div class="header-statement">画关系 <span>→</span> 找真人 <span>→</span> 成故事</div>
    <nav>
      <button id="nav-about">方法</button>
      <button id="nav-audit">数据</button>
      <span class="live-pill"><i></i>本地资料已连接</span>
    </nav>
  </header>`;
}

function footerMarkup() {
  return `<footer class="status-bar">
    <span><i></i>固定快照 ${formatChineseDate(data.meta.snapshotDate)}</span>
    <span>${formatNumber(data.database.associations)} 条社会关系</span>
    <span>${formatNumber(data.database.kinships)} 条亲属关系</span>
    <span>关系结论均来自史料记录</span>
  </footer>`;
}

function modalMarkup() {
  if (overlay === "none") return "";
  if (overlay === "relation" && pendingEdge) {
    return `<div class="modal-backdrop" role="presentation"><section class="modal relation-modal" role="dialog" aria-modal="true" aria-labelledby="relation-title">
      <button class="modal-close" data-cancel-edge aria-label="取消关系">${icon("close")}</button>
      <span class="eyebrow">确认人物关系</span>
      <h2 id="relation-title">${NODE_LABELS[pendingEdge.from]} <em>→</em> ${NODE_LABELS[pendingEdge.to]} 是什么关系？</h2>
      <div class="relation-options" role="radiogroup" aria-label="关系类型">
        ${RELATIONS.map((relation) => `<button role="radio" aria-checked="${pendingEdge?.relation === relation}" class="${pendingEdge?.relation === relation ? "active" : ""}" data-pending-relation="${relation}"><i style="--relation-color:${EDGE_COLORS[relation]}"></i><span>${relation}</span></button>`).join("")}
      </div>
      <p class="relation-help">这一步只确认查询结构，不会先猜历史人物。确认后仍可点击线上的关系标签修改。</p>
      <div class="modal-actions"><button class="text-action" data-cancel-edge>取消</button><button class="find-button" id="confirm-edge"><span>确认这条关系</span>${icon("check")}</button></div>
    </section></div>`;
  }
  if (overlay === "import") {
    return `<div class="modal-backdrop" role="presentation"><section class="modal import-modal" role="dialog" aria-modal="true" aria-labelledby="import-title">
      <button class="modal-close" data-close-modal aria-label="关闭">${icon("close")}</button>
      <span class="eyebrow">故事化为关系</span>
      <h2 id="import-title">把人物关系交给关系反搜。</h2>
      <p>粘贴剧情梗概，或上传纯文本。系统会在本地识别亲属、师生、同门、政争与同僚等关键词。</p>
      <textarea id="story-input" rows="7">兄弟争权，岳父站在另一派。两个人还是同门，中间还有一个共同老师。</textarea>
      <label class="file-drop">${icon("upload")}<span><b>选择纯文本文件</b><small id="file-name">文件只在当前浏览器读取</small></span><input id="story-file" type="file" accept=".txt,.md,text/plain,text/markdown"/></label>
      <div class="modal-actions"><button class="text-action" data-close-modal>取消</button><button class="find-button" id="parse-story"><span>提取关系结构</span>${icon("spark")}</button></div>
    </section></div>`;
  }
  if (overlay === "ai") {
    if (aiStatus.provider === "本机考据模型") {
      return `<div class="modal-backdrop" role="presentation"><section class="modal ai-modal" role="dialog" aria-modal="true" aria-labelledby="ai-title" tabindex="-1">
        <button class="modal-close" data-close-modal aria-label="关闭">${icon("close")}</button>
        <span class="eyebrow">智能创作连接</span>
        <h2 id="ai-title">本机考据模型已连接。</h2>
        <p>关系反搜直接复用这台电脑当前的登录状态，不需要再次填写服务地址或访问密钥。登录凭证不会进入网页、人物档案、小说内容或服务日志。</p>
        <div class="codex-connection-card"><i class="ready"></i><div><span>当前状态</span><b>已连接，可以考据与创作</b><small>只读环境 · 临时会话 · 考据结果强制结构校验</small></div></div>
        <div class="modal-actions"><button class="find-button" data-close-modal><span>知道了</span>${icon("check")}</button></div>
      </section></div>`;
    }
    const isRemote = aiStatus.ready && !["未配置", "正在检测", "连接失败"].includes(aiStatus.provider);
    return `<div class="modal-backdrop" role="presentation"><section class="modal ai-modal" role="dialog" aria-modal="true" aria-labelledby="ai-title" tabindex="-1">
      <button class="modal-close" data-close-modal aria-label="关闭">${icon("close")}</button>
      <span class="eyebrow">智能创作连接</span>
      <h2 id="ai-title">没有检测到本机考据模型。</h2>
      <p>如果这台电脑改用独立的兼容服务，也可以在这里连接。地址和密钥只提交到本机后端。</p>
      <label class="ai-field"><span>服务地址</span><input id="ai-base-url" type="url" placeholder="请粘贴服务地址" value="${escapeHtml(isRemote ? aiStatus.baseUrl : "")}" autocomplete="off"/></label>
      <label class="ai-field"><span>模型名称</span><input id="ai-model" type="text" placeholder="请填写模型名称" value="${escapeHtml(isRemote ? aiStatus.model : "")}" autocomplete="off"/></label>
      <label class="ai-field"><span>访问密钥</span><input id="ai-api-key" type="password" placeholder="${aiStatus.hasApiKey ? "已保存；留空则继续使用" : "仅保存在本机"}" autocomplete="new-password"/></label>
      <div class="modal-actions"><button class="text-action" data-close-modal>暂不修改</button><button class="find-button" id="save-ai"><span>验证并保存</span>${icon("check")}</button></div>
    </section></div>`;
  }
  if (overlay === "about") {
    return `<div class="modal-backdrop" role="presentation"><section class="modal copy-modal" role="dialog" aria-modal="true" aria-labelledby="about-title">
      <button class="modal-close" data-close-modal aria-label="关闭">${icon("close")}</button>
      <span class="eyebrow">关系反搜有何不同</span>
      <h2 id="about-title">不是“查某个人认识谁”。</h2>
      <div class="comparison"><div><span>普通知识图谱</span><b>已知人 → 找关系</b><p>从苏轼出发，查看他的社会网络。</p></div><div><span>关系反搜</span><b>已知结构 → 找人</b><p>先描述“师生 + 姻亲 + 政争”，再从历史数据库中反找真实组合。</p></div></div>
      <p class="method-copy">只支持三人或四人关系结构。系统先以约束回溯完成精确与多级近似图匹配，再把入选人物之间真实存在的关系作为故事主线，自动核对生平、地点、任官、事件与来源，最后写成完整小说。所有关系结论都保留原始记录与数据坐标。</p>
    </section></div>`;
  }
  return `<div class="modal-backdrop" role="presentation"><section class="modal audit-modal" role="dialog" aria-modal="true" aria-labelledby="audit-title">
    <button class="modal-close" data-close-modal aria-label="关闭">${icon("close")}</button>
    <span class="eyebrow">资料来源与审计</span>
    <h2 id="audit-title">每一个名字，都能回到数据坐标。</h2>
    <div class="audit-grid">
      <div><span>赛事公布范围</span><strong>${formatNumber(data.meta.officialCompetitionScope)}</strong><small>人物</small></div>
      <div><span>本地人物主表</span><strong>${formatNumber(data.database.people)}</strong><small>条</small></div>
      <div><span>社会关系</span><strong>${formatNumber(data.database.associations)}</strong><small>条</small></div>
      <div><span>亲属关系</span><strong>${formatNumber(data.database.kinships)}</strong><small>条</small></div>
    </div>
    <dl class="audit-details">
      <div><dt>固定快照</dt><dd>${formatChineseDate(data.meta.snapshotDate)}</dd></div>
      <div><dt>快照校验</dt><dd>已完成完整性校验</dd></div>
      <div><dt>最近一次查询</dt><dd>${lastStats ? `${formatNumber(lastStats.dynastyPeople)} 位时代候选 → ${formatNumber(lastStats.exactCandidates)} 组精确候选 + ${formatNumber(lastStats.nearCandidates)} 组近似候选 → ${lastStats.returned} 组结果（${lastStats.elapsedMs} 毫秒）` : "尚未执行；搜索后将在这里显示实时匹配统计"}</dd></div>
      <div><dt>许可边界</dt><dd>资料用于赛事与非商业研究；商业使用须遵守原资料库许可。</dd></div>
    </dl>
    <p class="audit-warning">相似度是“结构对应程度”，不是故事相似或因果判断。来源字段缺失时，界面会保留“未知”，不会补写史料。</p>
  </section></div>`;
}

function researchEvidence(ids: string[]) {
  if (!creationResearch || ids.length === 0) return `<span class="evidence-missing">无可核验坐标，不能列为史实</span>`;
  return `<div class="research-evidence">${ids.map((id, index) => {
    const fact = creationResearch?.evidence[id];
    if (!fact) return "";
    return `<details><summary>证据 ${index + 1} · ${escapeHtml(sourceLabel(fact.source))}</summary><p>${escapeHtml(historicalText(fact.statement))}</p><small>${escapeHtml(coordinateLabel(fact.coordinate))} · 页 ${escapeHtml(pageLabel(fact.pages))}</small></details>`;
  }).join("")}</div>`;
}

function researchCards(items: ResearchItem[], kind: "locked" | "inference" | "blank" | "conflict") {
  if (items.length === 0) return `<div class="research-empty">当前档案没有形成可展示的${kind === "locked" ? "硬史实" : kind === "blank" ? "资料空白" : "条目"}。</div>`;
  return items.map((item, index) => `<article class="research-card ${kind}">
    <span class="research-number">${String(index + 1).padStart(2, "0")}</span>
    <div>
      <h3>${escapeHtml(item.claim ?? item.question)}</h3>
      ${item.people?.length ? `<p class="research-people">${item.people.map(escapeHtml).join(" · ")}</p>` : ""}
      ${item.whyLocked ? `<p><b>为什么写死：</b>${escapeHtml(item.whyLocked)}</p>` : ""}
      ${item.reasoning ? `<p><b>推断边界：</b>${escapeHtml(item.reasoning)}</p>` : ""}
      ${item.knownBoundary ? `<p><b>已知边界：</b>${escapeHtml(item.knownBoundary)}</p>` : ""}
      ${item.mustNotContradict ? `<p><b>不可违背：</b>${escapeHtml(item.mustNotContradict)}</p>` : ""}
      ${item.fictionOpening ? `<div class="fiction-opening"><span>可写的缝隙</span>${escapeHtml(item.fictionOpening)}</div>` : ""}
      ${item.dramaticUse ? `<div class="fiction-opening"><span>入戏方式</span>${escapeHtml(item.dramaticUse)}</div>` : ""}
      ${researchEvidence(item.evidenceIds)}
    </div>
  </article>`).join("");
}

function creationSidebar(result: Result) {
  const researchReady = Boolean(creationResearch);
  const storyReady = creationPhase === "story";
  const stages = [
    { label: "核对真实关系", done: researchReady, active: creationPhase === "researching" },
    { label: "找出情感转折", done: storyReady, active: creationPhase === "writing" },
    { label: "写成完整故事", done: storyReady, active: creationPhase === "writing" },
  ];
  return `<header class="creation-flow-head">
    <button class="back-button" id="back-to-results">← 返回人物组合</button>
    <div class="creation-people"><span>正在讲述</span><b>${escapeHtml(result.people.map((person) => person.name).join(" · "))}</b></div>
    <ol class="creation-steps">${stages.map((stage, index) => `<li class="${stage.done ? "done" : ""} ${stage.active ? "active" : ""}"><i>${index + 1}</i><span>${stage.label}</span></li>`).join("")}</ol>
  </header>`;
}

function storyMarkup(story: string) {
  return story
    .split(/\n{2,}/)
    .map((block, index) => {
      const text = block.trim();
      if (!text) return "";
      if (/^#{1,3}\s+/.test(text)) return `<h2>${escapeHtml(text.replace(/^#{1,3}\s+/, ""))}</h2>`;
      if (index === 0 && text.length < 80) return `<h1>${escapeHtml(text.replace(/^《|》$/g, ""))}</h1>`;
      if (/^《史实与虚构边界》/.test(text)) return `<aside class="boundary-note"><b>史实与虚构边界</b><p>${escapeHtml(text.replace(/^《史实与虚构边界》\s*/, ""))}</p></aside>`;
      return `<p>${escapeHtml(text).replaceAll("\n", "<br/>")}</p>`;
    })
    .join("");
}

function creationWorkspace() {
  if (creationPhase === "researching" || creationPhase === "writing") {
    const writing = creationPhase === "writing";
    const liveNote = creationElapsed < 30
      ? "请求仍在运行，本机服务尚未返回。"
      : creationElapsed < 180
        ? "模型仍在处理；这是实际等待时间，不是预设动画。"
        : "本机均衡模型正在审校完整关系网；请求仍保持连接。";
    return `<main class="workspace creation-loading" aria-live="polite">
      <div class="creation-ink-mark">${writing ? "写" : "寻"}</div>
      <span class="eyebrow">${writing ? "让关系在时代里发生变化" : "正在后台核对真实人物关系"}</span>
      <h1>${writing ? "不是几个人的履历，\n是他们彼此改变的一生。" : "关系必须是真的，\n情感要从选择里长出来。"}</h1>
      <p>${escapeHtml(creationStatus)}</p>
      <div class="creation-live-time"><b>${creationElapsed} 秒</b><span>${liveNote}</span></div>
      <div class="truth-rule"><b>${writing ? "成稿标准" : "关系边界"}</b><span>${writing ? "每一场都要改变人物之间的信任、亏欠或距离；宿命感来自前后因果，不来自空泛感叹。" : "近似关系不会当成精确史实；每条真实关系保留来源坐标。"}</span></div>
    </main>`;
  }
  if (creationPhase === "error") {
    const retryStory = Boolean(creationResearch);
    const primaryLabel = retryStory ? "修订大纲并继续写" : "重新考据";
    const secondaryAction = creationErrorKind === "connection"
      ? `<button class="outline-button" id="open-ai-settings">检查模型连接</button>`
      : retryStory
        ? `<button class="outline-button" id="back-to-results">换一组人物</button>`
        : "";
    return `<main class="workspace creation-error"><div>
      <span class="eyebrow">创作未能完成</span><h1>这次没有假装写完。</h1>
      <p>${escapeHtml(creationError)}</p>
      <div class="creation-error-actions"><button class="find-button" id="${retryStory ? "retry-story" : "retry-creation"}"><span>${primaryLabel}</span>${icon("rotate")}</button>${secondaryAction}</div>
    </div></main>`;
  }
  if (creationPhase === "story" && creationStory) {
    return `<main class="workspace story-workspace">
      <div class="story-topline"><div><span>历史微型小说 · ${formatNumber(creationStory.characterCount)} 字符</span><b>${escapeHtml(creationStory.outline.oneSentenceStory)}</b></div><button id="copy-story">复制全文</button></div>
      <article class="story-paper">${storyMarkup(creationStory.story)}</article>
      <details class="story-outline-review"><summary>查看故事机关、关系设计与史实边界</summary><div class="story-outline-core"><span>读者为什么会继续读</span><p>${escapeHtml(creationStory.outline.readerPromise)}</p><span>开篇怎样钩住问题</span><p>${escapeHtml(creationStory.outline.openingHook)}</p><span>全篇追问的一个问题</span><p>${escapeHtml(creationStory.outline.informationGap)}</p><span>结尾怎样偿还</span><p>${escapeHtml(creationStory.outline.payoff)}</p><span>完整关系主线</span><p>${escapeHtml(creationStory.outline.relationshipCore)}</p><span>情感暗流</span><p>${escapeHtml(creationStory.outline.emotionalDebt)}</p><span>整张关系网怎样被改变</span><p>${escapeHtml(creationStory.outline.relationshipTurn)}</p><div class="relationship-web-review"><h3>每个人都做了什么</h3>${creationStory.outline.castFunctions.map((item) => `<article><b>${escapeHtml(item.person)}</b><p>${escapeHtml(item.activeChoice)}</p><small>关系代价：${escapeHtml(item.relationshipCost)}</small></article>`).join("")}<h3>每一条关系怎样进入故事</h3>${creationStory.outline.relationshipThreads.map((item) => `<article><b>${escapeHtml(item.fromPerson)} → ${escapeHtml(item.toPerson)} · ${escapeHtml(item.factualRelation)}</b><p>${escapeHtml(item.emotionalTension)}</p><small>${escapeHtml(item.storyEffect)}</small></article>`).join("")}<h3>信息怎样一层层揭开</h3>${creationStory.outline.revealLadder.map((item) => `<article><b>${escapeHtml(item.reveal)}</b><p>${escapeHtml(item.newUnderstanding)}</p><small>关系变化：${escapeHtml(item.relationshipChange)}</small></article>`).join("")}</div><span>时代如何塑造他们</span><p>${escapeHtml(creationStory.outline.historicalPressure)}</p><span>他们如何反过来改变局面</span><p>${escapeHtml(creationStory.outline.irreversibleChoice)}</p><dl><div><dt>人物所求</dt><dd>${escapeHtml(creationStory.outline.desire)}</dd></div><div><dt>开场碰撞</dt><dd>${escapeHtml(creationStory.outline.openingCollision)}</dd></div><div><dt>中段代价</dt><dd>${escapeHtml(creationStory.outline.midpointCost)}</dd></div><div><dt>历史写死的结局</dt><dd>${escapeHtml(creationStory.outline.documentedOutcome)}</dd></div><div><dt>虚构只写哪里</dt><dd>${escapeHtml(creationStory.outline.fictionPremise)}</dd></div><div><dt>结尾余味</dt><dd>${escapeHtml(creationStory.outline.emotionalAftertaste)}</dd></div></dl><ol>${creationStory.outline.scenes.map((scene) => `<li><b>${escapeHtml(scene.timeAndPlace || `场景${scene.number}`)}</b><span>${escapeHtml(scene.visibleAction)}</span></li>`).join("")}</ol>${creationResearch ? `<section class="story-fact-sheet"><h3>本次硬史实</h3>${researchCards(creationResearch.report.lockedFacts.slice(0, 6), "locked")}</section>` : ""}</div></details>
    </main>`;
  }
  const report = creationResearch?.report;
  if (!report) return `<main class="workspace creation-error"><div><h1>人物关系尚未核对完成。</h1></div></main>`;
  return `<main class="workspace creation-loading" aria-live="polite"><div class="creation-ink-mark">转</div><span class="eyebrow">真实关系已经核对</span><h1>正在进入故事。</h1><p>已锁定 ${report.lockedFacts.length} 条硬史实与 ${report.blanks.length} 处可写空白。</p></main>`;
}

function creationInspector() {
  return "";
}

function emptyWorkspace() {
  return `<main class="workspace empty-result-workspace">
    <div class="empty-result-card">
      <span class="eyebrow">未寻得人物组合 · 用时 ${lastStats?.elapsedMs ?? 0} 毫秒</span>
      <h1>这次没有找到<br/><em>足够接近的真实组合。</em></h1>
      <p>${lastStats?.budgetExhausted ? "系统已在明确的计算上限内完成本轮搜索" : "系统已完成精确、单边与多边结构匹配"}：${formatNumber(lastStats?.exactCandidates ?? 0)} 组精确候选，${formatNumber(lastStats?.nearCandidates ?? 0)} 组近似候选。当前筛选范围内仍无覆盖至少半数关系的组合。</p>
      <button class="find-button" id="back-to-query"><span>返回修改结构</span>${icon("arrow")}</button>
    </div>
  </main>`;
}

function selectedCreationResult(): Result | undefined {
  if (personCount !== 1) return results[selectedResult] ?? results[0];
  const lead = untoldLeads[selectedUntold];
  if (!lead) return undefined;
  return {
    id: `untold-${lead.id}`,
    score: lead.hiddenScore,
    title: lead.name,
    note: lead.hook,
    people: [{ node: "A", id: lead.id, name: lead.name, birth: lead.birth, death: lead.death, indexYear: lead.birth, dynasty: lead.dynasty, origin: lead.origin, url: lead.url }],
    ageSpan: null,
    edges: [],
  };
}

function render() {
  const result = selectedCreationResult();
  const untoldLead = untoldLeads[selectedUntold];
  let main: string;
  if (mode === "creation" && result) {
    main = `<div class="creation-flow">${creationSidebar(result)}${creationWorkspace()}${creationInspector()}</div>`;
  } else if (personCount === 1) {
    main = mode === "untold-scanning"
      ? scanningWorkspace()
      : mode === "untold-results"
        ? untoldResultsWorkspace()
        : mode === "untold-detail" && untoldLead
          ? `${untoldDetailWorkspace(untoldLead)}${untoldDetailInspector(untoldLead)}`
          : mode === "untold-empty"
            ? untoldEmptyWorkspace()
            : untoldIntroWorkspace();
  } else {
    const relationResult = results[selectedResult] ?? results[0];
    main = mode === "scanning"
      ? `${composeSidebar()}${scanningWorkspace()}${composeInspector()}`
      : mode === "results" && relationResult
        ? `<div class="results-flow">${resultsSidebar()}${resultsWorkspace(relationResult)}${evidenceInspector(relationResult)}</div>`
        : mode === "empty"
          ? `${composeSidebar()}${emptyWorkspace()}${composeInspector()}`
          : `${composeSidebar()}${composeWorkspace()}${composeInspector()}`;
  }
  app.innerHTML = `${headerMarkup()}<div class="app-shell ${personCount === 1 ? "solo-one" : ""} ${mode}">${main}</div>${footerMarkup()}${modalMarkup()}<div id="toast" class="toast" role="status"></div>`;
  bindEvents();
}

function bindEvents() {
  document.querySelector("#brand-home")?.addEventListener("click", returnToQuery);
  document.querySelector("#load-example")?.addEventListener("click", loadExample);
  document.querySelector("#hint-example")?.addEventListener("click", loadExample);
  document.querySelector("#clear-graph")?.addEventListener("click", clearGraph);
  document.querySelector("#open-import")?.addEventListener("click", () => setOverlay("import"));
  document.querySelector("#nav-about")?.addEventListener("click", () => setOverlay("about"));
  document.querySelector("#nav-audit")?.addEventListener("click", () => setOverlay("audit"));
  document.querySelector("#nav-ai")?.addEventListener("click", () => setOverlay("ai"));
  document.querySelector("#open-audit")?.addEventListener("click", () => setOverlay("audit"));
  document.querySelector("#open-ai-settings")?.addEventListener("click", () => setOverlay("ai"));
  document.querySelectorAll<HTMLElement>("[data-close-modal]").forEach((element) => element.addEventListener("click", () => setOverlay("none")));
  document.querySelector(".modal-backdrop")?.addEventListener("pointerdown", (event) => {
    if (event.target !== event.currentTarget) return;
    if (overlay === "relation") cancelPendingEdge();
    else setOverlay("none");
  });
  document.querySelector("#find-button")?.addEventListener("click", startSearch);
  document.querySelector("#confirm-motif")?.addEventListener("click", startSearch);
  document.querySelector("#untold-prompt-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    startUntoldSearch();
  });
  document.querySelector<HTMLTextAreaElement>("#untold-prompt")?.addEventListener("input", (event) => {
    untoldPrompt = (event.currentTarget as HTMLTextAreaElement).value;
  });
  document.querySelector("#continue-create")?.addEventListener("click", startResearch);
  document.querySelector("#generate-story")?.addEventListener("click", generateStory);
  document.querySelector("#retry-creation")?.addEventListener("click", startResearch);
  document.querySelector("#retry-story")?.addEventListener("click", generateStory);
  document.querySelector("#back-to-dossier")?.addEventListener("click", () => {
    creationPhase = "dossier";
    creationError = "";
    render();
  });
  document.querySelectorAll("#copy-story").forEach((element) => element.addEventListener("click", copyStory));
  document.querySelector("#save-ai")?.addEventListener("click", saveAIConfig);
  document.querySelector("#complete-example")?.addEventListener("click", loadExample);
  document.querySelector("#back-to-query")?.addEventListener("click", returnToQuery);
  document.querySelector("#retry-search")?.addEventListener("click", startSearch);
  document.querySelector("#back-to-results")?.addEventListener("click", () => {
    mode = personCount === 1 ? "untold-detail" : "results";
    render();
  });
  document.querySelectorAll<HTMLElement>("[data-person-count]").forEach((element) =>
    element.addEventListener("click", () => setPersonCount(Number(element.dataset.personCount ?? 4))),
  );
  document.querySelectorAll<HTMLElement>("[data-open-untold]").forEach((element) =>
    element.addEventListener("click", () => {
      selectedUntold = Number(element.dataset.openUntold ?? 0);
      mode = "untold-detail";
      render();
    }),
  );
  document.querySelector("#back-to-untold")?.addEventListener("click", () => {
    mode = "compose";
    render();
  });
  document.querySelector("#back-to-untold-results")?.addEventListener("click", () => {
    mode = "untold-results";
    render();
  });
  document.querySelectorAll<HTMLElement>("[data-result-index]").forEach((element) =>
    element.addEventListener("click", () => {
      selectedResult = Number(element.dataset.resultIndex ?? 0);
      selectedEvidence = 0;
      render();
    }),
  );
  document.querySelectorAll<HTMLElement>("[data-evidence-index]").forEach((element) =>
    element.addEventListener("click", () => {
      selectedEvidence = Number(element.dataset.evidenceIndex ?? 0);
      render();
    }),
  );
  document.querySelectorAll<HTMLElement>(".edge-label:not(:disabled)").forEach((element) =>
    element.addEventListener("click", () => cycleRelation(element.dataset.edgeId ?? "")),
  );
  document.querySelectorAll<HTMLElement>(".empty-node").forEach(bindNodeInteraction);
  document.querySelectorAll<HTMLElement>("[data-canvas-mode]").forEach((element) =>
    element.addEventListener("click", () => {
      canvasMode = element.dataset.canvasMode as CanvasMode;
      render();
    }),
  );
  document.querySelectorAll<HTMLElement>("[data-pending-relation]").forEach((element) =>
    element.addEventListener("click", () => {
      if (!pendingEdge) return;
      pendingEdge.relation = element.dataset.pendingRelation ?? "老师";
      render();
    }),
  );
  document.querySelector("#confirm-edge")?.addEventListener("click", confirmPendingEdge);
  document.querySelectorAll<HTMLElement>("[data-cancel-edge]").forEach((element) => element.addEventListener("click", cancelPendingEdge));
  document.querySelector("#parse-story")?.addEventListener("click", parseStory);
  document.querySelector<HTMLInputElement>("#story-file")?.addEventListener("change", readStoryFile);
  document.querySelector<HTMLSelectElement>("#dynasty-select")?.addEventListener("change", (event) => {
    filters.dynasty = (event.currentTarget as HTMLSelectElement).value;
  });
  document.querySelector<HTMLSelectElement>("#region-select")?.addEventListener("change", (event) => {
    filters.region = (event.currentTarget as HTMLSelectElement).value;
  });
  document.querySelector<HTMLSelectElement>("#age-select")?.addEventListener("change", (event) => {
    filters.age = (event.currentTarget as HTMLSelectElement).value;
  });
  window.onkeydown = closeOnEscape;
}

function closeOnEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && overlay !== "none") {
    if (overlay === "relation") pendingEdge = null;
    overlay = "none";
    render();
  }
}

function stopRelationshipScanTimer() {
  window.clearInterval(relationshipScanTimer);
  relationshipScanTimer = 0;
}

function stopCreationClock() {
  window.clearInterval(creationTimer);
  creationTimer = 0;
}

function beginCreationClock() {
  stopCreationClock();
  const startedAt = Date.now();
  creationElapsed = 0;
  creationTimer = window.setInterval(() => {
    if (mode !== "creation" || !["researching", "writing"].includes(creationPhase)) {
      stopCreationClock();
      return;
    }
    creationElapsed = Math.floor((Date.now() - startedAt) / 1000);
    render();
  }, 1000);
}

function returnToQuery() {
  if (mode === "scanning") {
    searchSerial += 1;
    relationshipSearchController?.abort();
    relationshipSearchController = null;
    stopRelationshipScanTimer();
  }
  relationshipScanError = "";
  mode = "compose";
  render();
}

function beginRelationshipScanClock() {
  stopRelationshipScanTimer();
  const startedAt = Date.now();
  relationshipScanElapsed = 0;
  relationshipScanTimer = window.setInterval(() => {
    if (mode !== "scanning" || relationshipScanState === "error") {
      stopRelationshipScanTimer();
      return;
    }
    relationshipScanElapsed = Math.floor((Date.now() - startedAt) / 1000);
    if (relationshipScanState === "running" && relationshipScanElapsed >= 6) relationshipScanState = "slow";
    render();
  }, 1000);
}

function setOverlay(value: typeof overlay) {
  overlay = value;
  render();
  if (value !== "none") document.querySelector<HTMLElement>(".modal")?.focus();
}

function cycleRelation(edgeId: string) {
  const edge = edges.find((item) => item.id === edgeId);
  if (!edge) return;
  const index = RELATIONS.indexOf(edge.relation);
  edge.relation = RELATIONS[(index + 1) % RELATIONS.length];
  render();
}

function bindNodeInteraction(node: HTMLElement) {
  node.addEventListener("pointerdown", (event) => {
    const id = node.dataset.node as NodeId;
    if (canvasMode === "link") {
      beginLinkDrag(id, event);
      return;
    }
    const stage = document.querySelector<HTMLElement>("#graph-stage");
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    node.setPointerCapture(event.pointerId);
    node.classList.add("dragging");
    const move = (moveEvent: PointerEvent) => {
      positions[id].x = Math.min(88, Math.max(12, ((moveEvent.clientX - rect.left) / rect.width) * 100));
      positions[id].y = Math.min(84, Math.max(17, ((moveEvent.clientY - rect.top) / rect.height) * 100));
      node.style.left = `${positions[id].x}%`;
      node.style.top = `${positions[id].y}%`;
      redrawEdges();
    };
    const up = () => {
      node.classList.remove("dragging");
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
    };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerup", up);
  });
}

function beginLinkDrag(from: NodeId, event: PointerEvent) {
    event.preventDefault();
    event.stopPropagation();
    const stage = document.querySelector<HTMLElement>("#graph-stage");
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    queryStart = from;
    dragDraft = { from, x: positions[from].x, y: positions[from].y };
    const move = (moveEvent: PointerEvent) => {
      dragDraft = {
        from,
        x: Math.min(100, Math.max(0, ((moveEvent.clientX - rect.left) / rect.width) * 100)),
        y: Math.min(100, Math.max(0, ((moveEvent.clientY - rect.top) / rect.height) * 100)),
      };
      redrawDraft();
    };
    const up = (upEvent: PointerEvent) => {
      const target = document.elementFromPoint(upEvent.clientX, upEvent.clientY)?.closest<HTMLElement>("[data-node]");
      const to = target?.dataset.node as NodeId | undefined;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      dragDraft = null;
      queryStart = null;
      if (to && to !== from) proposeEdge(from, to);
      else redrawDraft();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
}

function proposeEdge(from: NodeId, to: NodeId) {
  if (edges.some((edge) => (edge.from === from && edge.to === to) || (edge.from === to && edge.to === from))) {
    showToast("这两个节点之间已经有一条关系。点击关系标签可切换类型。", "warning");
    redrawDraft();
    return;
  }
  const defaults = ["老师", "政敌", "姻亲", "同僚"];
  pendingEdge = { from, to, relation: defaults[edges.length] ?? "朋友" };
  overlay = "relation";
  render();
}

function confirmPendingEdge() {
  if (!pendingEdge) return;
  edges.push({
    id: `${pendingEdge.from.toLowerCase()}${pendingEdge.to.toLowerCase()}-${Date.now()}`,
    ...pendingEdge,
  });
  pendingEdge = null;
  overlay = "none";
  render();
  const activeNodes = new Set(edges.flatMap((edge) => [edge.from, edge.to])).size;
  showToast(`关系已确认。当前是 ${activeNodes} 人、${edges.length} 条边的结构。`, "success");
}

function cancelPendingEdge() {
  pendingEdge = null;
  overlay = "none";
  render();
}

function redrawDraft() {
  const line = document.querySelector<SVGLineElement>("#draft-edge");
  if (!line) return;
  if (!dragDraft || !queryStart) {
    line.setAttribute("x1", "0");
    line.setAttribute("x2", "0");
    return;
  }
  line.setAttribute("x1", String(positions[queryStart].x));
  line.setAttribute("y1", String(positions[queryStart].y));
  line.setAttribute("x2", String(dragDraft.x));
  line.setAttribute("y2", String(dragDraft.y));
}

function redrawEdges() {
  edges.forEach((edge) => {
    const line = document.querySelector<SVGLineElement>(`[data-edge-line="${edge.id}"]`);
    const label = document.querySelector<HTMLElement>(`[data-edge-id="${edge.id}"]`);
    const path = edgePath(positions[edge.from], positions[edge.to]);
    if (line) {
      line.setAttribute("x1", String(path.x1));
      line.setAttribute("y1", String(path.y1));
      line.setAttribute("x2", String(path.x2));
      line.setAttribute("y2", String(path.y2));
    }
    if (label) {
      label.style.left = `${(positions[edge.from].x + positions[edge.to].x) / 2}%`;
      label.style.top = `${(positions[edge.from].y + positions[edge.to].y) / 2}%`;
    }
  });
  redrawDraft();
}

async function apiPost<T>(path: string, payload: Record<string, unknown>): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `请求失败，状态码 ${response.status}`);
  return body;
}

async function refreshAIStatus(rerender = false) {
  try {
    const response = await fetch("/api/ai/status");
    const body = (await response.json()) as AIStatus & { error?: string };
    if (!response.ok) throw new Error(body.error ?? `请求失败，状态码 ${response.status}`);
    aiStatus = body;
    if (rerender) render();
  } catch {
    aiStatus = { ready: false, provider: "连接失败", baseUrl: "", model: "", hasApiKey: false };
    if (rerender) render();
  }
}

async function startResearch() {
  const result = selectedCreationResult();
  if (!result) {
    showToast("请先搜索并选择真实人物。", "warning");
    return;
  }
  if (creationResultId === result.id && creationResearch) {
    mode = "creation";
    if (creationStory) {
      creationPhase = "story";
      render();
    } else {
      void generateStory();
    }
    return;
  }
  const serial = ++creationSerial;
  creationResultId = result.id;
  creationResearch = null;
  creationStory = null;
  creationError = "";
  creationErrorKind = "content";
  creationPhase = "researching";
  creationStatus = "正在后台读取人物生平、地点、任官、事件、社会关系与亲属记录…";
  beginCreationClock();
  mode = "creation";
  render();
  window.setTimeout(() => {
    if (serial !== creationSerial || creationPhase !== "researching") return;
    creationStatus = "正在确认搜索关系与资料库原始关系逐条对应…";
    render();
  }, 500);
  window.setTimeout(() => {
    if (serial !== creationSerial || creationPhase !== "researching") return;
    creationStatus = "正在寻找关系里的依赖、亏欠、背离与不可撤回的选择…";
    render();
  }, 1400);
  try {
    const body = await apiPost<ResearchResponse>("/api/research", {
      personIds: result.people.map((person) => person.id),
      edges: result.edges.map((edge) => ({
        from: edge.from,
        to: edge.to,
        requested: edge.requested,
        status: edge.status,
        actual: edge.actual,
        evidence: edge.evidence,
      })),
    });
    if (serial !== creationSerial) return;
    creationResearch = body;
    stopCreationClock();
    aiStatus = body.ai;
    creationPhase = "dossier";
    render();
    showToast(`真实关系已核对：读取 ${formatNumber(body.coverage.databaseRecordsRead)} 条记录，正在自动写作。`, "success");
    await generateStory();
  } catch (error) {
    if (serial !== creationSerial) return;
    creationPhase = "error";
    stopCreationClock();
    const message = error instanceof Error ? error.message : "未知错误";
    creationErrorKind = isModelConnectionError(message) ? "connection" : "content";
    creationError = `人物关系没有核对完成：${message}`;
    render();
  }
}

async function generateStory() {
  if (!creationResearch) return;
  const serial = ++creationSerial;
  creationErrorKind = "content";
  creationPhase = "writing";
  creationStatus = "正在把真实关系写成情感主线：他们彼此需要什么，又在什么选择上彼此伤害或成全…";
  beginCreationClock();
  render();
  window.setTimeout(() => {
    if (serial !== creationSerial || creationPhase !== "writing") return;
    creationStatus = "本机模型仍在审校关系张力与正文；每一场都必须改变人物之间的信任、亏欠或距离…";
    render();
  }, 6000);
  try {
    const body = await apiPost<StoryResponse>("/api/story", { researchId: creationResearch.researchId });
    if (serial !== creationSerial) return;
    creationStory = body;
    stopCreationClock();
    aiStatus = body.ai;
    creationPhase = "story";
    render();
    showToast(`小说完成：${formatNumber(body.characterCount)} 字符，文末已附虚构边界。`, "success");
  } catch (error) {
    if (serial !== creationSerial) return;
    creationPhase = "error";
    stopCreationClock();
    const message = error instanceof Error ? error.message : "未知错误";
    creationErrorKind = isModelConnectionError(message) ? "connection" : "content";
    creationError = `小说没有生成：${message}`;
    render();
  }
}

async function saveAIConfig() {
  const baseUrl = document.querySelector<HTMLInputElement>("#ai-base-url")?.value.trim() ?? "";
  const model = document.querySelector<HTMLInputElement>("#ai-model")?.value.trim() ?? "";
  const apiKey = document.querySelector<HTMLInputElement>("#ai-api-key")?.value.trim() ?? "";
  const button = document.querySelector<HTMLButtonElement>("#save-ai");
  if (!baseUrl || !model) {
    showToast("请填写模型服务地址和模型名称。", "warning");
    return;
  }
  if (button) {
    button.disabled = true;
    button.querySelector("span")!.textContent = "正在验证连接…";
  }
  try {
    aiStatus = await apiPost<AIStatus>("/api/ai/config", { provider: "luna", baseUrl, model, apiKey });
    overlay = "none";
    render();
    showToast("本机创作模型已连接。", "success");
  } catch (error) {
    if (button) {
      button.disabled = false;
      button.querySelector("span")!.textContent = "验证并保存";
    }
    showToast(`模型连接失败：${error instanceof Error ? error.message : "未知错误"}`, "warning");
  }
}

async function copyStory() {
  if (!creationStory) return;
  try {
    await navigator.clipboard.writeText(creationStory.story);
    showToast("小说全文已复制。", "success");
  } catch {
    showToast("浏览器未授予剪贴板权限。", "warning");
  }
}

async function startUntoldSearch() {
  const prompt = document.querySelector<HTMLTextAreaElement>("#untold-prompt")?.value.trim() ?? untoldPrompt.trim();
  if (prompt.length < 4) {
    showToast("先用一句话描述你想寻找的历史人物。", "warning");
    document.querySelector<HTMLTextAreaElement>("#untold-prompt")?.focus();
    return;
  }
  untoldPrompt = prompt;
  const serial = ++searchSerial;
  mode = "untold-scanning";
  scanIndex = 0;
  scanFunnel = [
    { value: data.database.people, label: "正在理解你的描述" },
    { value: 0, label: "正在判断时代、地点与人物条件" },
    { value: 0, label: "准备扫描真实人物档案" },
    { value: 0, label: "核对故事性、史料与曝光" },
    { value: 0, label: "整理真实人物线索" },
  ];
  render();
  try {
    const body = await apiPost<UntoldResponse>("/api/untold", { prompt: untoldPrompt });
    if (serial !== searchSerial) return;
    untoldLeads = body.leads;
    untoldStats = body.stats;
    untoldExposureBasis = body.exposureBasis;
    untoldInterpretation = body.interpretation ?? null;
    if (body.interpretation?.ai) aiStatus = body.interpretation.ai;
    scanFunnel = body.funnel;
    for (let index = 1; index < scanFunnel.length; index += 1) {
      if (serial !== searchSerial || mode !== "untold-scanning") return;
      scanIndex = index;
      render();
      await new Promise((resolve) => window.setTimeout(resolve, 180));
    }
    selectedUntold = 0;
    mode = untoldLeads.length ? "untold-results" : "untold-empty";
    render();
  } catch (error) {
    if (serial !== searchSerial) return;
    mode = "compose";
    render();
    showToast(`遍检失败：${error instanceof Error ? error.message : "未知错误"}`, "warning");
  }
}

async function startSearch() {
  const activeNodes = new Set(edges.flatMap((edge) => [edge.from, edge.to])).size;
  if (edges.length === 0 || activeNodes !== personCount || !isConnectedStructure()) {
    showToast(edges.length === 0 ? "至少确认一条关系后才能搜索。" : activeNodes !== personCount ? `请先把 ${personCount} 位人物全部连接进结构。` : "请把两组关系连成同一张人物关系网。", "warning");
    return;
  }
  const serial = ++searchSerial;
  relationshipSearchController?.abort();
  const controller = new AbortController();
  relationshipSearchController = controller;
  relationshipScanState = "checking";
  relationshipScanElapsed = 0;
  relationshipScanError = "";
  mode = "scanning";
  scanIndex = 0;
  beginRelationshipScanClock();
  render();
  let healthTimeout = 0;
  let searchTimeout = 0;
  try {
    healthTimeout = window.setTimeout(() => controller.abort(), 3000);
    const healthResponse = await fetch("/api/health", { signal: controller.signal });
    window.clearTimeout(healthTimeout);
    healthTimeout = 0;
    if (!healthResponse.ok) throw new Error(`本机人物资料服务返回状态码 ${healthResponse.status}。`);
    const health = (await healthResponse.json()) as { ok?: boolean; people?: number };
    if (!health.ok || health.people !== data.database.people) throw new Error("本机人物资料服务没有返回可核对的资料库状态。");
    if (serial !== searchSerial) return;
    relationshipScanState = "running";
    render();
    searchTimeout = window.setTimeout(
      () => controller.abort(),
      Math.max(1000, (RELATIONSHIP_SEARCH_TIMEOUT_SECONDS - relationshipScanElapsed) * 1000),
    );
    const response = await fetch("/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        edges: edges.map(({ from, to, relation }) => ({ from, to, relation })),
        dynasty: filters.dynasty,
        region: filters.region,
        ageSpan: Number(filters.age),
      }),
    });
    const body = (await response.json()) as SearchResponse & { error?: string };
    if (!response.ok) throw new Error(body.error ?? `请求失败，状态码 ${response.status}`);
    if (serial !== searchSerial) return;
    results = body.results;
    lastStats = body.stats;
    stopRelationshipScanTimer();
    relationshipSearchController = null;
    selectedResult = 0;
    selectedEvidence = 0;
    mode = results.length > 0 ? "results" : "empty";
    render();
  } catch (error) {
    if (serial !== searchSerial) return;
    const abortedWhileChecking = relationshipScanState === "checking";
    stopRelationshipScanTimer();
    relationshipSearchController = null;
    relationshipScanState = "error";
    relationshipScanError = error instanceof DOMException && error.name === "AbortError"
      ? abortedWhileChecking
        ? "本机人物资料服务在三秒内没有响应。服务可能尚未启动，或刚刚发生了故障。"
        : `这次结构计算超过 ${RELATIONSHIP_SEARCH_TIMEOUT_SECONDS} 秒，页面已经停止等待。可以按原条件重试，或减少一条关系后再查。`
      : `查询失败：${error instanceof Error ? error.message : "未知错误"}`;
    render();
  } finally {
    window.clearTimeout(healthTimeout);
    window.clearTimeout(searchTimeout);
  }
}

function showToast(message: string, kind: "success" | "warning") {
  window.clearTimeout(toastTimer);
  const element = document.querySelector<HTMLElement>("#toast");
  if (!element) return;
  element.textContent = message;
  element.className = `toast show ${kind}`;
  toastTimer = window.setTimeout(() => element.classList.remove("show"), 3200);
}

function parseStory() {
  const input = document.querySelector<HTMLTextAreaElement>("#story-input");
  const text = input?.value.trim() ?? "";
  if (!text) {
    showToast("请先输入一段人物关系。", "warning");
    return;
  }
  const detected = [
    /老师|師父|师父|门生|門生|弟子|同门|同門/.test(text) ? "老师" : null,
    /争权|爭權|政敌|政敵|另一派|反对|反對/.test(text) ? "政敌" : null,
    /夫妻|夫婦|夫婦|妻子|丈夫/.test(text) ? "夫妻" : null,
    /岳父|岳母|公公|婆婆|姻亲|姻親|女婿|儿媳|兒媳/.test(text) ? "姻亲" : null,
    /同僚|同朝|共事|同任/.test(text) ? "同僚" : null,
  ].filter(Boolean);
  overlay = "none";
  personCount = 4;
  applyPersonLayout(4);
  edges = [
    { id: "ab", from: "A", to: "B", relation: "老师" },
    { id: "ac", from: "A", to: "C", relation: "政敌" },
    { id: "bd", from: "B", to: "D", relation: "姻亲" },
    { id: "cd", from: "C", to: "D", relation: detected.includes("同僚") ? "同僚" : "同门" },
  ];
  mode = "compose";
  render();
  showToast(`已识别 ${detected.length} 类关系；请在画布核对后搜索。`, "success");
}

function readStoryFile(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (file.size > 1024 * 1024) {
    showToast("单个文本文件上限为一兆字节。", "warning");
    input.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const storyInput = document.querySelector<HTMLTextAreaElement>("#story-input");
    const fileName = document.querySelector<HTMLElement>("#file-name");
    if (storyInput) storyInput.value = String(reader.result ?? "");
    if (fileName) fileName.textContent = "文件已在本地读取";
  };
  reader.readAsText(file);
}

render();
void refreshAIStatus(true);

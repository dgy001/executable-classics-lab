import "./styles.css";
import { analyzeSourceContributions, DEFAULT_WEIGHTS, inferTree, placeUnknown, treeWithPlacement } from "./algorithm";
import { collateWitnesses, parseRawWitnessFile, witnessTextSimilarity } from "./collation";
import { loadWorkspaces, parseUnknownEdition, parseWorkspaceFile, validateWorkspace } from "./data";
import { disposePdfOcrWorker, extractPdf, extractPdfBatch, pdfResultToWitness, pdfTextExport } from "./pdf";
import type {
  CollationDiagnostics,
  EdgeReview,
  Edition,
  InferenceResult,
  InferenceWeights,
  PdfDocumentResult,
  PdfOcrDirection,
  PdfProgress,
  RawTextWitness,
  ReviewState,
  TreeEdge,
  UnknownPlacement,
  Workspace,
  WorkspaceCollection,
} from "./types";

type ViewName = "tree" | "collation" | "evidence" | "unknown" | "data";

interface AppState {
  collection: WorkspaceCollection | null;
  workspace: Workspace | null;
  view: ViewName;
  activeEditionIds: string[];
  selectedEdgeId: string | null;
  selectedNodeId: string | null;
  selectedCell: { editionId: string; locusId: string } | null;
  evidenceQuery: string;
  weights: InferenceWeights;
  reviews: Record<string, EdgeReview>;
  unknown: Edition | null;
  placement: UnknownPlacement | null;
  rawWitnesses: RawTextWitness[];
  collationMeta: { title: string; sourceLabel: string; sourceUri: string };
  collationDiagnostics: CollationDiagnostics | null;
  pdfDocuments: PdfDocumentResult[];
  pdfProgress: PdfProgress | null;
  pdfProcessing: boolean;
  pdfOcrDirection: PdfOcrDirection;
  pdfPendingNames: string[];
  error: string | null;
  notice: string | null;
}

const state: AppState = {
  collection: null,
  workspace: null,
  view: "collation",
  activeEditionIds: [],
  selectedEdgeId: null,
  selectedNodeId: null,
  selectedCell: null,
  evidenceQuery: "",
  weights: { ...DEFAULT_WEIGHTS },
  reviews: {},
  unknown: null,
  placement: null,
  rawWitnesses: [],
  collationMeta: { title: "", sourceLabel: "用户导入全文", sourceUri: "" },
  collationDiagnostics: null,
  pdfDocuments: [],
  pdfProgress: null,
  pdfProcessing: false,
  pdfOcrDirection: "auto",
  pdfPendingNames: [],
  error: null,
  notice: null,
};

const appElement = document.querySelector<HTMLDivElement>("#app");
if (!appElement) throw new Error("找不到应用挂载节点。");
const app: HTMLDivElement = appElement;
let pendingPdfFiles: File[] = [];
let pdfAbortController: AbortController | null = null;

function esc(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function safeUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function sourceLink(url: string | undefined, label = "查看来源"): string {
  const safe = safeUrl(url);
  return safe ? `<a href="${esc(safe)}" target="_blank" rel="noreferrer">${esc(label)}</a>` : "";
}

function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

function dataTierLabel(workspace: Workspace): string {
  const labels = {
    catalog: "目录级",
    curated_apparatus: "校勘级",
    fulltext: "全文级",
    image_aligned: "页图级",
  };
  return labels[workspace.dataTier];
}

function loadReviews(workspace: Workspace): Record<string, EdgeReview> {
  try {
    return JSON.parse(localStorage.getItem(`version-dna:reviews:${workspace.id}`) ?? "{}") as Record<string, EdgeReview>;
  } catch {
    return {};
  }
}

function saveReviews(): void {
  if (!state.workspace) return;
  localStorage.setItem(`version-dna:reviews:${state.workspace.id}`, JSON.stringify(state.reviews));
}

function loadWeights(workspace: Workspace): InferenceWeights {
  try {
    const stored = JSON.parse(localStorage.getItem(`version-dna:weights:${workspace.id}`) ?? "{}") as Partial<InferenceWeights>;
    return { ...DEFAULT_WEIGHTS, ...stored };
  } catch {
    return { ...DEFAULT_WEIGHTS };
  }
}

function saveWeights(): void {
  if (!state.workspace) return;
  localStorage.setItem(`version-dna:weights:${state.workspace.id}`, JSON.stringify(state.weights));
}

function chooseWorkspace(workspace: Workspace): void {
  state.workspace = workspace;
  state.activeEditionIds = workspace.editions.map((edition) => edition.id);
  state.weights = loadWeights(workspace);
  state.reviews = loadReviews(workspace);
  state.selectedEdgeId = null;
  state.selectedNodeId = null;
  state.selectedCell = null;
  state.unknown = null;
  state.placement = null;
  state.error = null;
  state.notice = null;
}

function currentInference(): InferenceResult {
  if (!state.workspace) throw new Error("工作区尚未加载。");
  return inferTree(state.workspace, state.activeEditionIds, state.weights);
}

function editionById(id: string): Edition | undefined {
  if (state.unknown?.id === id) return state.unknown;
  return state.workspace?.editions.find((edition) => edition.id === id);
}

function renderStatus(workspace: Workspace, result: InferenceResult): string {
  const ready = result.inferable;
  return `
    <div class="status-line" role="status">
      <span class="status-dot ${ready ? "ready" : "blocked"}" aria-hidden="true"></span>
      <strong>${ready ? "谱系推断已就绪" : "谱系推断未就绪"}</strong>
      <span>${result.coverage.editionCount} 个版本 · ${result.coverage.comparableLociCount} 个可比位置 · 读法覆盖 ${formatPercent(result.coverage.readingCoverage)}</span>
      <span>${dataTierLabel(workspace)}</span>
      ${result.method?.bootstrapReplicates ? `<span>${result.method.bootstrapReplicates} 次 Bootstrap</span>` : ""}
    </div>`;
}

function renderHeader(workspace: Workspace, result: InferenceResult): string {
  const tabs: Array<[ViewName, string]> = [
    ["collation", "PDF 入库"],
    ["tree", "谱系"],
    ["evidence", "校勘证据"],
    ["unknown", "未知版本落位"],
    ["data", "数据与模型"],
  ];
  const options = state.collection?.workspaces.map((item) =>
    `<option value="${esc(item.id)}" ${item.id === workspace.id ? "selected" : ""}>${esc(item.title)} · ${esc(item.subtitle)}</option>`,
  ).join("") ?? "";
  return `
    <header class="app-header">
      <div class="brand-block">
        <div class="brand">版本 DNA</div>
        <div class="brand-note">古籍版本谱系推断工作台</div>
      </div>
      <label class="workspace-picker">
        <span>工作包</span>
        <select id="workspace-select">${options}</select>
      </label>
      <nav class="tabs" aria-label="主导航">
        ${tabs.map(([id, label]) => `<button type="button" data-view="${id}" aria-current="${state.view === id ? "page" : "false"}">${label}</button>`).join("")}
      </nav>
    </header>
    ${renderStatus(workspace, result)}`;
}

function treeLayout(editions: Edition[], result: InferenceResult): Map<string, { x: number; y: number }> {
  const levels = new Map<string, number>();
  if (result.rootId) levels.set(result.rootId, 0);
  let changed = true;
  while (changed) {
    changed = false;
    for (const edge of result.edges) {
      const parentLevel = levels.get(edge.parentId);
      if (parentLevel !== undefined && levels.get(edge.childId) !== parentLevel + 1) {
        levels.set(edge.childId, parentLevel + 1);
        changed = true;
      }
    }
  }
  editions.forEach((edition) => {
    if (!levels.has(edition.id)) levels.set(edition.id, 0);
  });
  const grouped = new Map<number, string[]>();
  editions.forEach((edition) => {
    const level = levels.get(edition.id) ?? 0;
    grouped.set(level, [...(grouped.get(level) ?? []), edition.id]);
  });
  const positions = new Map<string, { x: number; y: number }>();
  const width = 960;
  [...grouped.entries()].sort(([a], [b]) => a - b).forEach(([level, ids]) => {
    const gap = width / (ids.length + 1);
    ids.forEach((id, index) => positions.set(id, { x: gap * (index + 1), y: 68 + level * 138 }));
  });
  return positions;
}

function renderTreeSvg(workspace: Workspace, result: InferenceResult, placement?: UnknownPlacement | null): string {
  const editions = workspace.editions.filter((edition) => state.activeEditionIds.includes(edition.id));
  if (placement) editions.push(placement.edition);
  const finalTree = placement ? treeWithPlacement(result, placement) : result;
  const positions = treeLayout(editions, finalTree);
  const maxLevelY = Math.max(0, ...[...positions.values()].map((position) => position.y));
  const height = Math.max(340, maxLevelY + 100);
  const edges = finalTree.edges.map((edge) => {
    const from = positions.get(edge.parentId);
    const to = positions.get(edge.childId);
    if (!from || !to) return "";
    const selected = state.selectedEdgeId === edge.id;
    const review = state.reviews[edge.id]?.state ?? "unreviewed";
    const path = `M ${from.x} ${from.y + 34} C ${from.x} ${(from.y + to.y) / 2}, ${to.x} ${(from.y + to.y) / 2}, ${to.x} ${to.y - 34}`;
    return `
      <g class="tree-edge ${selected ? "selected" : ""} review-${review}" data-edge-id="${esc(edge.id)}" tabindex="0" role="button" aria-label="查看 ${esc(editionById(edge.parentId)?.siglum)} 到 ${esc(editionById(edge.childId)?.siglum)} 的证据">
        <path class="edge-visible" d="${path}"></path>
        <path class="edge-hit" d="${path}"></path>
        <text x="${(from.x + to.x) / 2}" y="${(from.y + to.y) / 2 - 6}" text-anchor="middle">${Math.round(edge.confidence)}%</text>
      </g>`;
  }).join("");
  const nodes = editions.map((edition) => {
    const position = positions.get(edition.id);
    if (!position) return "";
    const selected = state.selectedNodeId === edition.id;
    const isUnknown = placement?.edition.id === edition.id;
    return `
      <g class="tree-node ${selected ? "selected" : ""} ${isUnknown ? "unknown" : ""}" transform="translate(${position.x - 88} ${position.y - 34})" data-node-id="${esc(edition.id)}" tabindex="0" role="button" aria-label="查看版本 ${esc(edition.label)}">
        <rect width="176" height="68" rx="2"></rect>
        <text class="siglum" x="12" y="23">${esc(edition.siglum)}${isUnknown ? " · 未知" : ""}</text>
        <text x="12" y="43">${esc(edition.label.length > 17 ? `${edition.label.slice(0, 17)}…` : edition.label)}</text>
        <text class="node-date" x="12" y="59">${esc(edition.date.label)}</text>
      </g>`;
  }).join("");
  return `<svg class="tree-svg" viewBox="0 0 960 ${height}" role="img" aria-label="${esc(workspace.title)}版本谱系推断图">${edges}${nodes}</svg>`;
}

function renderReviewControls(edge: TreeEdge): string {
  const review = state.reviews[edge.id] ?? { edgeId: edge.id, state: "unreviewed", note: "", updatedAt: "" };
  const choices: Array<[ReviewState, string]> = [
    ["accepted", "采纳"],
    ["needs_review", "待复核"],
    ["rejected", "排除"],
  ];
  return `
    <section class="review-block" aria-labelledby="review-title">
      <h3 id="review-title">人工审阅</h3>
      <div class="segmented">
        ${choices.map(([value, label]) => `<button type="button" data-review-state="${value}" data-edge-id="${esc(edge.id)}" aria-pressed="${review.state === value}">${label}</button>`).join("")}
      </div>
      <label>审阅备注<textarea id="review-note" data-edge-id="${esc(edge.id)}" rows="3" placeholder="记录反证、待查卷叶或专家意见">${esc(review.note)}</textarea></label>
      <button type="button" class="secondary" data-save-review="${esc(edge.id)}">保存审阅</button>
    </section>`;
}

function renderEdgeInspector(edge: TreeEdge): string {
  const parent = editionById(edge.parentId);
  const child = editionById(edge.childId);
  const supporting = edge.evidence.filter((item) => item.supports);
  const conflicts = edge.evidence.filter((item) => !item.supports);
  return `
    <aside class="inspector" aria-label="谱系关系证据">
      <div class="inspector-heading">
        <span>${esc(parent?.siglum)} → ${esc(child?.siglum)}</span>
        <strong>${Math.round(edge.confidence)}%</strong>
      </div>
      <h2>${esc(parent?.label)} → ${esc(child?.label)}</h2>
      <p class="muted">关系分 ${edge.score.toFixed(1)}。${edge.supportKind === "bootstrap" ? `支持率来自 ${edge.bootstrapReplicates} 次校勘位置重采样，不是版本真伪概率。` : "当前为启发式支持度。"}</p>
      <h3>支持证据 · ${supporting.length}</h3>
      <ol class="evidence-list">
        ${supporting.slice(0, 8).map((item) => `<li><strong>${esc(item.label)}</strong><span>${esc(item.detail)}</span><small>权重 +${item.weight.toFixed(1)} · ${esc(item.verification)}</small>${sourceLink(item.sourceUri)}</li>`).join("") || "<li>没有支持证据。</li>"}
      </ol>
      <h3>冲突证据 · ${conflicts.length}</h3>
      <ol class="evidence-list conflicts">
        ${conflicts.slice(0, 6).map((item) => `<li><strong>${esc(item.label)}</strong><span>${esc(item.detail)}</span><small>权重 ${item.weight.toFixed(1)}</small>${sourceLink(item.sourceUri)}</li>`).join("") || "<li>当前未记录冲突。</li>"}
      </ol>
      <h3>备选父本</h3>
      <ul class="alternatives">
        ${edge.alternatives.map((candidate) => `<li><span>${esc(editionById(candidate.parentId)?.label)}</span><strong>${candidate.score.toFixed(1)}</strong></li>`).join("") || "<li>无其他合格候选。</li>"}
      </ul>
      ${renderReviewControls(edge)}
    </aside>`;
}

function renderNodeInspector(edition: Edition): string {
  const fields: Array<[string, string | undefined]> = [
    ["年代", edition.date.label],
    ["责任者", edition.creator],
    ["出版者", edition.publisher],
    ["册数", edition.extent],
    ["见本类型", edition.witnessType === "physical_edition" ? "实体版本" : edition.witnessType === "unknown" ? "未知版本" : "对校引证见本"],
    ["数据状态", edition.verification],
    ["文本范围", edition.textScope === "complete" ? "完整文本" : edition.textScope === "excerpt" ? "节录 / 片段" : edition.fullText ? "完整性未声明" : undefined],
    ["校勘位置", `${Object.keys(edition.readings).length} 个`],
    ["规范化字符", edition.normalizedCharCount !== undefined ? `${edition.normalizedCharCount.toLocaleString()} 字` : undefined],
    ["内容指纹", edition.contentHash],
    ["许可", edition.license],
  ];
  return `
    <aside class="inspector" aria-label="版本详情">
      <div class="inspector-heading"><span>版本 ${esc(edition.siglum)}</span></div>
      <h2>${esc(edition.label)}</h2>
      <dl class="detail-list">
        ${fields.filter(([, value]) => value).map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}
      </dl>
      ${sourceLink(edition.catalogUri ?? edition.sourceUri, "打开稳定数据记录")}
      ${edition.layout ? `<h3>版式字段</h3><dl class="detail-list">${Object.entries(edition.layout).map(([key, value]) => `<div><dt>${esc(key)}</dt><dd>${esc(Array.isArray(value) ? value.join("、") : value)}</dd></div>`).join("")}</dl>` : ""}
    </aside>`;
}

function renderBlocked(workspace: Workspace, result: InferenceResult): string {
  return `
    <section class="blocked-panel">
      <p class="eyebrow">数据门禁</p>
      <h2>现在不能生成版本谱系</h2>
      <p>${result.warnings.map(esc).join(" ")}</p>
      <p>这不是“无数据”：当前已核验 ${workspace.audit.catalogInstanceCount} 条关联书目实例，但目录记录不能替代逐字校勘、全文或页图。</p>
      <div class="gate-grid">
        <div><span>目录实例</span><strong>${workspace.audit.catalogInstanceCount}</strong><small>已核验</small></div>
        <div><span>可比校勘位置</span><strong>${result.coverage.comparableLociCount}</strong><small>至少需要 3</small></div>
        <div><span>全文版本</span><strong>${workspace.audit.fulltextVerifiedRecords}</strong><small>未核验不计入</small></div>
        <div><span>页图版本</span><strong>${workspace.audit.imageVerifiedRecords}</strong><small>未核验不计入</small></div>
      </div>
      <button type="button" data-view="data">进入数据工作区</button>
    </section>`;
}

function renderSourceContribution(workspace: Workspace): string {
  const analysis = analyzeSourceContributions(workspace, undefined, state.activeEditionIds);
  const target = editionById(analysis.targetId);
  if (!target || analysis.candidates.length < 2) return "";
  const primary = analysis.primaryCandidateId ? editionById(analysis.primaryCandidateId) : undefined;
  const evidence = analysis.candidates.flatMap((candidate) => candidate.evidence.map((item) => ({ candidate, item })));
  return `
    <section class="source-analysis" aria-labelledby="source-analysis-title">
      <div class="source-analysis-heading">
        <div><p class="eyebrow">来源构成</p><h2 id="source-analysis-title">主底本与局部参校</h2></div>
        <span>目标版本：${esc(target.siglum)} · ${esc(target.label)}</span>
      </div>
      <p>${esc(analysis.statement)}</p>
      <div class="source-analysis-metrics">
        <div><span>主来源候选</span><strong>${primary ? `${esc(primary.siglum)} · ${esc(primary.label)}` : "证据不足"}</strong></div>
        <div><span>独占吻合</span><strong>${analysis.exclusiveLociCount}</strong></div>
        <div><span>共同吻合</span><strong>${analysis.ambiguousLociCount}</strong></div>
        <div><span>目标本独有</span><strong>${analysis.independentLociCount}</strong></div>
      </div>
      <div class="table-scroll">
        <table><thead><tr><th>候选版本</th><th>角色</th><th>独占吻合</th><th>全部吻合</th><th>可比位置</th></tr></thead><tbody>
          ${analysis.candidates.map((candidate) => {
            const edition = editionById(candidate.candidateId);
            const role = candidate.candidateId === analysis.primaryCandidateId ? "主来源候选" : analysis.secondaryCandidateIds.includes(candidate.candidateId) ? "次级线索" : "未检出独占贡献";
            return `<tr><td>${esc(edition ? `${edition.siglum} · ${edition.label}` : candidate.candidateId)}</td><td>${esc(role)}</td><td>${candidate.exclusiveMatchCount}（${formatPercent(candidate.exclusiveShare)}）</td><td>${candidate.directMatchCount}</td><td>${candidate.comparableLociCount}</td></tr>`;
          }).join("")}
        </tbody></table>
      </div>
      ${evidence.length ? `<details class="source-analysis-evidence"><summary>查看 ${evidence.length} 条独占吻合证据</summary><ul class="evidence-list">${evidence.map(({ candidate, item }) => {
        const edition = editionById(candidate.candidateId);
        return `<li><strong>${esc(item.citation)} · ${esc(edition?.siglum ?? candidate.candidateId)}</strong><span>目标本与该候选同作“${esc(item.targetText)}”，其他候选不同。</span>${sourceLink(item.sourceUri)}</li>`;
      }).join("")}</ul></details>` : ""}
      <p class="source-analysis-warning">${esc(analysis.warnings.join(" "))}</p>
    </section>`;
}

function renderTreeView(workspace: Workspace, result: InferenceResult): string {
  if (!result.inferable) return renderBlocked(workspace, result);
  let selectedEdge = result.edges.find((edge) => edge.id === state.selectedEdgeId);
  if (!selectedEdge && !state.selectedNodeId) selectedEdge = result.edges[0];
  const selectedNode = state.selectedNodeId ? editionById(state.selectedNodeId) : undefined;
  return `
    <section class="page-heading">
      <div>
        <p class="eyebrow">版本谱系假说</p>
        <h1>${esc(workspace.title)}</h1>
        <p>${esc(workspace.description)}</p>
      </div>
      <div class="heading-actions">
        <button type="button" class="secondary" data-export="report">导出审阅报告</button>
        <button type="button" data-view="unknown">放入未知版本</button>
      </div>
    </section>
    ${renderSourceContribution(workspace)}
    <div class="tree-workspace">
      <div class="tree-panel">
        <div class="tree-toolbar">
          <span>点击节点看版本，点击连线看判断依据</span>
          <span>线旁数字为 Bootstrap 支持率</span>
        </div>
        <div class="tree-scroll">${renderTreeSvg(workspace, result)}</div>
        <p class="tree-note">${esc(result.method?.statement ?? "算法输出的是待审阅的传承假说。")} 人工“采纳”只记录研究决策，不会改写官方数据库。</p>
      </div>
      ${selectedNode ? renderNodeInspector(selectedNode) : selectedEdge ? renderEdgeInspector(selectedEdge) : ""}
    </div>`;
}

function renderCellDetail(workspace: Workspace): string {
  if (!state.selectedCell) return "";
  const edition = workspace.editions.find((item) => item.id === state.selectedCell?.editionId);
  const locus = workspace.loci.find((item) => item.id === state.selectedCell?.locusId);
  const reading = edition?.readings[state.selectedCell.locusId];
  if (!edition || !locus || !reading) return "";
  return `
    <div class="cell-detail">
      <div><span>${esc(locus.citation)}</span><strong>${esc(edition.siglum)} 作“${esc(reading.text)}”</strong></div>
      <p>${esc(reading.note ?? locus.note ?? "该读法已进入当前谱系计算。")}</p>
      <small>${esc(reading.verification ?? edition.verification)} · ${esc(edition.sourceName ?? workspace.sourceLabel)}</small>
      ${sourceLink(reading.sourceUri ?? locus.sourceUri ?? edition.sourceUri)}
    </div>`;
}

function renderEvidenceView(workspace: Workspace): string {
  const query = state.evidenceQuery.trim().toLowerCase();
  const editions = workspace.editions.filter((edition) => state.activeEditionIds.includes(edition.id));
  const loci = workspace.loci.filter((locus) => {
    if (!query) return true;
    const readings = editions.map((edition) => edition.readings[locus.id]?.text ?? "").join(" ");
    return `${locus.citation} ${locus.lemma} ${readings}`.toLowerCase().includes(query);
  });
  return `
    <section class="page-heading">
      <div><p class="eyebrow">校勘矩阵</p><h1>逐位置核对</h1><p>空白表示本工作包没有该读法，不表示原版本没有文字。</p></div>
      <div class="heading-actions"><button type="button" class="secondary" data-export="csv">导出 CSV</button></div>
    </section>
    <div class="filter-row">
      <label>查找位置或异文<input id="evidence-search" type="search" value="${esc(state.evidenceQuery)}" placeholder="例如：序卦、三材"></label>
      <span>${loci.length} / ${workspace.loci.length} 个位置</span>
    </div>
    ${renderCellDetail(workspace)}
    <div class="matrix-scroll">
      <table class="matrix-table">
        <thead><tr><th>位置</th>${editions.map((edition) => `<th><span>${esc(edition.siglum)}</span><small>${esc(edition.label)}</small></th>`).join("")}</tr></thead>
        <tbody>
          ${loci.map((locus) => `<tr><th><span>${esc(locus.citation)}</span><small>${esc(locus.lemma)}</small></th>${editions.map((edition) => {
            const reading = edition.readings[locus.id];
            return `<td>${reading ? `<button class="reading-cell" type="button" data-cell-edition="${esc(edition.id)}" data-cell-locus="${esc(locus.id)}"><strong>${esc(reading.text)}</strong><small>${esc(reading.verification ?? edition.verification)}</small></button>` : `<span class="missing" aria-label="未收录">—</span>`}</td>`;
          }).join("")}</tr>`).join("") || `<tr><td colspan="${editions.length + 1}">没有匹配位置。</td></tr>`}
        </tbody>
      </table>
    </div>`;
}

function blankUnknown(workspace: Workspace): Edition {
  return {
    id: "unknown-import",
    siglum: "U",
    title: workspace.title,
    label: "待定版本",
    date: { label: "年代未定", precision: "unknown" },
    sourceName: "用户导入",
    verification: "unverified",
    witnessType: "unknown",
    readings: {},
  };
}

function workspaceHasFullText(workspace: Workspace): boolean {
  return workspace.editions.filter((edition) => edition.fullText?.trim()).length >= 3;
}

function renderUnknownEditor(workspace: Workspace, unknown: Edition): string {
  const canAutoPlace = workspaceHasFullText(workspace);
  return `
    <section class="unknown-editor">
      <div class="drop-zone" tabindex="0">
        <strong>导入未知版本 PDF 或文本</strong>
        <span>${canAutoPlace ? "选择 PDF、TXT 或含 text 字段的 JSON。PDF 有文本层就直接提取，扫描页在本机 OCR；随后自动对齐全文、抽取异文并落位。" : "当前工作包没有三个可对齐全文；请先进入“PDF 入库”建立全文工作包。"}</span>
        <input id="unknown-text-upload" type="file" accept="application/pdf,text/plain,application/json,.pdf,.txt,.json" ${canAutoPlace && !state.pdfProcessing ? "" : "disabled"}>
        <button type="button" data-load-unknown-text-sample="true" ${canAutoPlace ? "" : "disabled"}>载入文本片段示例并落位</button>
        ${canAutoPlace ? "" : `<button type="button" class="secondary" data-view="collation">进入 PDF 入库</button>`}
        ${state.pdfProcessing ? `<button type="button" class="secondary" data-cancel-pdf="true">取消 PDF 处理</button>` : ""}
        ${renderPdfProgress()}
        <hr>
        <strong>结构化读法兼容入口</strong>
        <span>已有校勘表时可导入 JSON，或在右侧手工补录。</span>
        <input id="unknown-upload" type="file" accept="application/json,.json">
        <button type="button" class="secondary" data-load-unknown-sample="true">载入校勘表示例</button>
      </div>
      <form id="unknown-form">
        <div class="form-grid">
          <label>版本代号<input name="siglum" maxlength="8" value="${esc(unknown.siglum)}" required></label>
          <label>版本描述<input name="label" value="${esc(unknown.label)}" required></label>
          <label>年代标签<input name="dateLabel" value="${esc(unknown.date.label)}" required></label>
          <label>起始年<input name="dateStart" type="number" value="${unknown.date.start ?? ""}"></label>
          <label>结束年<input name="dateEnd" type="number" value="${unknown.date.end ?? ""}"></label>
        </div>
        <h2>录入读法</h2>
        <p class="muted">只填能够核对的格子。空白不会被当成“佚文”。</p>
        <div class="unknown-readings">
          ${workspace.loci.map((locus) => `<label><span>${esc(locus.citation)}<small>${esc(locus.lemma)}</small></span><input name="reading:${esc(locus.id)}" value="${esc(unknown.readings[locus.id]?.text ?? "")}" placeholder="未录入"></label>`).join("")}
        </div>
        <button type="submit">计算落位</button>
      </form>
    </section>`;
}

function renderPlacement(workspace: Workspace, result: InferenceResult, placement: UnknownPlacement): string {
  const parent = editionById(placement.parentId);
  const isRoot = placement.placementKind === "root";
  return `
    <section class="placement-result" aria-live="polite">
      <div class="placement-summary">
        <p class="eyebrow">落位结果</p>
        <h2>${isRoot ? `${esc(placement.edition.siglum)} → ${esc(parent?.siglum)}` : `${esc(parent?.siglum)} → ${esc(placement.edition.siglum)}`}</h2>
        <strong>${Math.round(placement.confidence)}% Bootstrap 支持率</strong>
        <p>${isRoot ? `该版本年代早于全部合格父本，建议作为“${esc(parent?.label)}”之前的候选祖本。` : `最可能接在“${esc(parent?.label)}”之后。`} 关系分 ${placement.score.toFixed(1)}。</p>
        ${placement.reparentedChildIds.length ? `<p>系统建议将 ${placement.reparentedChildIds.map((id) => esc(editionById(id)?.siglum)).join("、")} 暂时移到未知版本之后。</p>` : ""}
        <h3>主要依据</h3>
        <ol class="evidence-list">${placement.evidence.filter((item) => item.supports).slice(0, 6).map((item) => `<li><strong>${esc(item.label)}</strong><span>${esc(item.detail)}</span></li>`).join("")}</ol>
        <h3>其他位置</h3>
        <ul class="alternatives">${placement.alternatives.map((item) => `<li><span>${esc(editionById(item.parentId)?.label)}</span><strong>${item.score.toFixed(1)}</strong></li>`).join("")}</ul>
        <div class="inline-actions">
          <button type="button" class="secondary" data-reset-unknown="true">重新录入</button>
          <button type="button" data-export="report">导出含落位报告</button>
        </div>
      </div>
      <div class="tree-panel"><div class="tree-scroll">${renderTreeSvg(workspace, result, placement)}</div></div>
    </section>`;
}

function renderUnknownView(workspace: Workspace, result: InferenceResult): string {
  if (!result.inferable) return renderBlocked(workspace, result);
  const unknown = state.unknown ?? blankUnknown(workspace);
  return `
    <section class="page-heading">
      <div><p class="eyebrow">Drop an unknown edition</p><h1>未知版本落位</h1><p>优先直接导入版本全文；系统自动对齐、抽取异文，再给出位置、备选位置和逐条依据。</p></div>
    </section>
    ${state.placement ? renderPlacement(workspace, result, state.placement) : renderUnknownEditor(workspace, unknown)}`;
}

interface ReferenceMatch {
  workspace: Workspace;
  score: number;
  matchedWitnesses: number;
}

function formatBytes(value: number): string {
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function uniquePdfWitnesses(results: PdfDocumentResult[], title?: string): RawTextWitness[] {
  const used = new Set<string>();
  return results.map((result, index) => {
    const witness = pdfResultToWitness(result, index, title);
    const base = witness.siglum;
    let suffix = 1;
    while (used.has(witness.siglum)) {
      suffix += 1;
      witness.siglum = `${base}-${suffix}`;
    }
    used.add(witness.siglum);
    return witness;
  });
}

function bestReferenceMatch(document: PdfDocumentResult): ReferenceMatch | null {
  if (!state.collection || document.characterCount < 12) return null;
  const matches = state.collection.workspaces.flatMap((workspace) => {
    const scores = workspace.editions
      .filter((edition) => edition.fullText?.trim())
      .map((edition) => witnessTextSimilarity(document.text, edition.fullText ?? ""))
      .filter((score) => score >= 0.08)
      .sort((left, right) => right - left);
    if (scores.length < 2) return [];
    return [{ workspace, score: scores.slice(0, 3).reduce((sum, score) => sum + score, 0) / Math.min(3, scores.length), matchedWitnesses: scores.length }];
  }).sort((left, right) => right.score - left.score);
  return matches[0] ?? null;
}

function pdfMethodLabel(document: PdfDocumentResult): string {
  const labels = { text_layer: "PDF 文本层", ocr: "本机 OCR", mixed: "文本层 + 本机 OCR", none: "未取得文字" };
  return labels[document.extractionMethod];
}

function renderPdfReport(document: PdfDocumentResult): string {
  const match = bestReferenceMatch(document);
  const preview = document.text.slice(0, 1200);
  return `
    <article class="pdf-report">
      <div class="pdf-report-heading">
        <div><span>PDF 入库结果 · ${formatBytes(document.fileSize)} · ${(document.processingMs / 1000).toFixed(1)} 秒</span><h2>${esc(document.fileName)}</h2></div>
        <strong>${esc(pdfMethodLabel(document))}</strong>
      </div>
      <div class="pdf-metrics">
        <div><span>页数</span><strong>${document.processedPages} / ${document.pageCount}</strong></div>
        <div><span>文本层</span><strong>${document.textLayerPages}</strong></div>
        <div><span>OCR</span><strong>${document.ocrPages}</strong></div>
        <div><span>失败页</span><strong class="${document.failedPages.length ? "metric-danger" : ""}">${document.failedPages.length}</strong></div>
        <div><span>可用字符</span><strong>${document.characterCount.toLocaleString()}</strong></div>
        <div><span>版本指纹</span><strong class="hash-value">${esc(document.contentHash)}</strong></div>
      </div>
      ${document.averageOcrConfidence !== undefined ? `<p class="pdf-confidence">OCR 平均置信度 ${Math.round(document.averageOcrConfidence)}%；低于 55% 的页面已标记待复核。</p>` : ""}
      ${document.warnings.length ? `<div class="pdf-warnings"><strong>需要复核</strong><ul>${document.warnings.slice(0, 8).map((warning) => `<li>${esc(warning)}</li>`).join("")}</ul></div>` : ""}
      <details class="pdf-pages"><summary>逐页处理记录</summary>
        <div class="table-scroll"><table><thead><tr><th>页</th><th>方法</th><th>字符</th><th>置信度</th><th>状态</th></tr></thead><tbody>
          ${document.pages.map((page) => `<tr><td>${page.pageNumber}</td><td>${page.method === "text_layer" ? "文本层" : page.method === "ocr" ? `OCR · ${page.ocrDirection === "vertical" ? "竖排" : "横排"}` : "失败"}</td><td>${page.characterCount}</td><td>${page.confidence === undefined ? "—" : `${Math.round(page.confidence)}%`}</td><td>${esc(page.warning ?? "可用")}</td></tr>`).join("")}
        </tbody></table></div>
      </details>
      <div class="pdf-preview"><span>转录预览</span><pre>${esc(preview || "没有识别到可用正文。")}${document.text.length > preview.length ? "\n……" : ""}</pre></div>
      <div class="inline-actions">
        <button type="button" class="secondary" data-export-pdf-text="${esc(document.id)}" ${document.text ? "" : "disabled"}>下载逐页 TXT</button>
        <button type="button" class="secondary" data-export-pdf-json="${esc(document.id)}">下载处理报告 JSON</button>
        ${match ? `<button type="button" data-place-pdf="${esc(document.id)}">与“${esc(match.workspace.title)}”${match.matchedWitnesses}个参考本比对并落位</button>` : ""}
      </div>
      <p class="pdf-boundary">${match
        ? `参考库连续文字匹配 ${formatPercent(match.score * 100)}；点击后才会进入版本落位，系统不会把 OCR 结果当成权威转录。`
        : "本机参考库没有达到同书匹配门槛。当前已完成可下载转录、逐页质量记录和版本指纹；上传同书其他版本后即可生成谱系。"}</p>
    </article>`;
}

function renderPdfProgress(): string {
  if (!state.pdfProgress) return "";
  return `<section class="pdf-progress" aria-live="polite">
    <div><strong id="pdf-progress-message">${esc(state.pdfProgress.message)}</strong><span id="pdf-progress-value">${Math.round(state.pdfProgress.progress)}%</span></div>
    <progress id="pdf-progress-bar" max="100" value="${state.pdfProgress.progress}"></progress>
  </section>`;
}

function updatePdfProgress(progress: PdfProgress): void {
  state.pdfProgress = progress;
  const bar = document.querySelector<HTMLProgressElement>("#pdf-progress-bar");
  const message = document.querySelector<HTMLElement>("#pdf-progress-message");
  const value = document.querySelector<HTMLElement>("#pdf-progress-value");
  if (bar) bar.value = progress.progress;
  if (message) message.textContent = progress.message;
  if (value) value.textContent = `${Math.round(progress.progress)}%`;
}

function renderCollationView(): string {
  const totalCharacters = state.rawWitnesses.reduce((sum, witness) => sum + witness.text.length, 0);
  return `
    <section class="page-heading">
      <div><p class="eyebrow">PDF intake</p><h1>上传古籍 PDF</h1><p>有文本层就直接提取；扫描页在当前浏览器本机 OCR。单本立即得到转录、逐页质量报告和版本指纹，多本可继续生成谱系。</p></div>
      <div class="heading-actions"><button type="button" class="secondary" data-load-collation-sample="true">载入文字片段样例</button><button type="button" class="secondary" data-clear-collation="true">清空</button></div>
    </section>
    <section class="data-section pdf-intake">
      <form id="pdf-import-form">
        <label class="fulltext-picker">选择一部或多部古籍 PDF
          <input id="pdf-upload" type="file" accept="application/pdf,.pdf" multiple ${state.pdfProcessing ? "disabled" : ""}>
          <small>单文件上限 200 MB，一次最多 8 部；页面与正文不上传服务器。多本文件名可写为 A__1000__甲本.pdf。</small>
        </label>
        <div class="pdf-import-options">
          <label>扫描页排版
            <select id="pdf-ocr-direction" name="ocrDirection" ${state.pdfProcessing ? "disabled" : ""}>
              <option value="auto" ${state.pdfOcrDirection === "auto" ? "selected" : ""}>自动：先按古籍竖排，低质量再试横排</option>
              <option value="vertical" ${state.pdfOcrDirection === "vertical" ? "selected" : ""}>竖排繁体</option>
              <option value="horizontal" ${state.pdfOcrDirection === "horizontal" ? "selected" : ""}>横排繁体</option>
            </select>
          </label>
          <div class="pdf-selection" id="pdf-selection">${state.pdfPendingNames.length ? `${state.pdfPendingNames.length} 个文件：${esc(state.pdfPendingNames.join("、"))}` : "尚未选择 PDF"}</div>
        </div>
        <div class="inline-actions">
          <button type="submit" ${!state.pdfPendingNames.length || state.pdfProcessing ? "disabled" : ""}>${state.pdfProcessing ? "正在处理…" : "读取 PDF"}</button>
          ${state.pdfProcessing ? `<button type="button" class="secondary" data-cancel-pdf="true">取消</button>` : ""}
        </div>
      </form>
      ${renderPdfProgress()}
    </section>
    ${state.pdfDocuments.map(renderPdfReport).join("")}
    <section class="data-section">
      <h2>版本校勘池</h2>
      <p class="muted">PDF 处理完成后会自动进入这里；也继续支持已经整理好的 TXT/JSON。至少三个同书版本才允许生成谱系。</p>
      <form id="collation-form">
        <div class="form-grid collation-meta">
          <label>作品题名<input name="title" value="${esc(state.collationMeta.title)}" placeholder="例如：周易十卷" required></label>
          <label>来源说明<input name="sourceLabel" value="${esc(state.collationMeta.sourceLabel)}" required></label>
          <label>作品来源 URI<input name="sourceUri" type="url" value="${esc(state.collationMeta.sourceUri)}" placeholder="https://…"></label>
        </div>
        <label class="fulltext-picker">补充 TXT / JSON 版本文本
          <input id="fulltext-upload" type="file" accept="text/plain,application/json,.txt,.json" multiple>
          <small>TXT 文件名格式：代号__年代__版本名.txt，例如 S__1162__宋刊本.txt；JSON 可填写来源、许可和精确年代。</small>
        </label>
        <div class="collation-summary"><strong>${state.rawWitnesses.length}</strong><span>个版本</span><strong>${totalCharacters.toLocaleString()}</strong><span>个原始字符</span></div>
        <div class="table-scroll">
          <table><thead><tr><th>代号</th><th>版本</th><th>年代</th><th>范围</th><th>字符</th><th>来源</th></tr></thead><tbody>
          ${state.rawWitnesses.map((witness) => `<tr><td>${esc(witness.siglum)}</td><td>${esc(witness.label)}</td><td>${esc(witness.date.label)}</td><td>${witness.textScope === "complete" ? "完整" : witness.textScope === "excerpt" ? "片段" : "未声明"}</td><td>${witness.text.length.toLocaleString()}</td><td>${esc(witness.sourceName ?? "用户导入")}</td></tr>`).join("") || `<tr><td colspan="6">尚未选择文本。</td></tr>`}
          </tbody></table>
        </div>
        <button type="submit" ${state.rawWitnesses.length < 3 ? "disabled" : ""}>${state.rawWitnesses.length < 3 ? `还需 ${3 - state.rawWitnesses.length} 个同书版本` : "自动校勘并生成谱系"}</button>
      </form>
    </section>
    ${state.collationDiagnostics ? `<section class="data-section"><h2>上次自动校勘结果</h2><p>${state.collationDiagnostics.witnessCount} 个版本，${state.collationDiagnostics.normalizedCharacterCount.toLocaleString()} 个规范化字符，${state.collationDiagnostics.variantLocusCount} 个异文位置。</p><p class="muted">${esc(state.collationDiagnostics.warnings.join(" "))}</p></section>` : ""}`;
}

function renderEditionControls(workspace: Workspace): string {
  return `<div class="edition-controls">${workspace.editions.map((edition) => `<label><input type="checkbox" data-edition-toggle="${esc(edition.id)}" ${state.activeEditionIds.includes(edition.id) ? "checked" : ""}><span>${esc(edition.siglum)} · ${esc(edition.label)}</span><small>${Object.keys(edition.readings).length} 个读法</small></label>`).join("")}</div>`;
}

function renderWeights(): string {
  const fields: Array<[keyof InferenceWeights, string]> = [
    ["rareReading", "稀见异文"],
    ["sharedError", "共有讹误"],
    ["correction", "改正方向"],
    ["layout", "版式一致"],
    ["chronology", "年代约束"],
    ["conflict", "冲突惩罚"],
  ];
  return `<div class="weight-grid">${fields.map(([key, label]) => `<label><span>${label}</span><input type="number" data-weight="${key}" min="0" max="10" step="0.1" value="${state.weights[key]}"></label>`).join("")}</div>`;
}

function renderCatalogTable(workspace: Workspace): string {
  return `<div class="table-scroll"><table class="records-table"><thead><tr><th>代号</th><th>版本</th><th>年代</th><th>责任者</th><th>册数</th><th>来源</th></tr></thead><tbody>${workspace.editions.map((edition) => `<tr><td>${esc(edition.siglum)}</td><td>${esc(edition.label)}</td><td>${esc(edition.date.label)}</td><td>${esc(edition.creator ?? "—")}</td><td>${esc(edition.extent ?? "—")}</td><td>${sourceLink(edition.catalogUri ?? edition.sourceUri, "记录") || "—"}</td></tr>`).join("")}</tbody></table></div>`;
}

function renderDataView(workspace: Workspace, result: InferenceResult): string {
  const validation = validateWorkspace(workspace);
  return `
    <section class="page-heading">
      <div><p class="eyebrow">数据与模型</p><h1>可计算性审计</h1><p>${esc(workspace.audit.statement)}</p></div>
      <div class="heading-actions"><button type="button" class="secondary" data-export="workspace">导出工作包</button><label class="file-button">导入工作包<input id="workspace-upload" type="file" accept="application/json,.json"></label></div>
    </section>
    <section class="data-section">
      <h2>数据门禁</h2>
      <div class="audit-table">
        <div><span>同作品目录实例</span><strong>${workspace.audit.catalogInstanceCount}</strong><small>${esc(workspace.audit.countVerifiedAt)} 实查</small></div>
        <div><span>当前选中</span><strong>${state.activeEditionIds.length}</strong><small>${workspace.editions.length} 个工作版本</small></div>
        <div><span>可比位置</span><strong>${result.coverage.comparableLociCount}</strong><small>${result.inferable ? "允许推断" : "不足，拒绝推断"}</small></div>
        <div><span>完整全文</span><strong>${workspace.audit.fulltextVerifiedRecords}</strong><small>与目录分开计数</small></div>
        <div><span>逐页影像</span><strong>${workspace.audit.imageVerifiedRecords}</strong><small>与全文分开计数</small></div>
        <div><span>结构校验</span><strong>${validation.valid ? "通过" : "失败"}</strong><small>${validation.warnings.length} 条警告</small></div>
      </div>
      <p class="source-row">作品 URI：${sourceLink(workspace.audit.sourceWorkUri, workspace.audit.sourceWorkUri)} · SPARQL：${sourceLink(workspace.audit.sourceEndpoint, "官方端点")}</p>
    </section>
    <section class="data-section"><h2>进入推断的版本</h2><p class="muted">排除某个版本后会立即重算。少于三个版本时系统会停止推断。</p>${renderEditionControls(workspace)}</section>
    <section class="data-section"><h2>证据权重</h2><p class="muted">权重可审计、可调整，并保存在本机浏览器。更改后立即重算。</p>${renderWeights()}<button type="button" class="secondary" data-reset-weights="true">恢复默认权重</button></section>
    <section class="data-section"><h2>推断方法</h2><p>${esc(result.method?.name ?? "可解释异文距离树")}</p><p class="muted">${esc(result.method?.statement ?? "当前工作包未运行重采样。")}</p></section>
    <section class="data-section"><h2>当前工作记录</h2>${renderCatalogTable(workspace)}</section>
    <section class="data-section"><h2>导入格式</h2><p>工作包使用 JSON schemaVersion 1.0.0，包含作品审计、版本、校勘位置、读法、版式和稳定来源 URI。导入前会检查重复代号、未知校勘位置和年代倒置。</p><button type="button" class="secondary" data-export="workspace">下载当前格式样例</button></section>`;
}

function renderMain(workspace: Workspace, result: InferenceResult): string {
  if (state.view === "collation") return renderCollationView();
  if (state.view === "evidence") return renderEvidenceView(workspace);
  if (state.view === "unknown") return renderUnknownView(workspace, result);
  if (state.view === "data") return renderDataView(workspace, result);
  return renderTreeView(workspace, result);
}

function render(): void {
  if (state.error && !state.workspace) {
    app.innerHTML = `<main class="fatal"><h1>版本 DNA 无法启动</h1><p>${esc(state.error)}</p><button type="button" data-reload="true">重新加载</button></main>`;
    return;
  }
  if (!state.workspace) {
    app.innerHTML = `<main class="loading"><span class="loading-line"></span><p>正在核对版本工作包…</p></main>`;
    return;
  }
  const result = currentInference();
  if (state.selectedEdgeId && !result.edges.some((edge) => edge.id === state.selectedEdgeId)) state.selectedEdgeId = null;
  app.innerHTML = `
    ${renderHeader(state.workspace, result)}
    ${state.notice ? `<div class="notice" role="status">${esc(state.notice)}<button type="button" data-dismiss-notice="true" aria-label="关闭">关闭</button></div>` : ""}
    ${state.error ? `<div class="error" role="alert">${esc(state.error)}<button type="button" data-dismiss-error="true" aria-label="关闭">关闭</button></div>` : ""}
    <main id="workspace" class="main-content">${renderMain(state.workspace, result)}</main>
    <footer><span>版本 DNA 2.0</span><span>自动校勘 · Bootstrap 谱系 · 官方记录分层</span></footer>`;
}

function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function exportStem(fileName: string): string {
  return fileName.replace(/\.pdf$/i, "").replace(/[^\p{L}\p{N}._-]+/gu, "-").slice(0, 80) || "古籍-PDF";
}

function exportReport(): void {
  if (!state.workspace) return;
  const result = currentInference();
  const payload = {
    schemaVersion: "1.0.0",
    generatedAt: new Date().toISOString(),
    workspace: { id: state.workspace.id, title: state.workspace.title, sourceUri: state.workspace.sourceUri, audit: state.workspace.audit },
    model: { weights: state.weights, activeEditionIds: state.activeEditionIds },
    inference: result,
    reviews: Object.values(state.reviews),
    unknownPlacement: state.placement,
    claimBoundary: "本报告记录可复核的算法谱系假说与人工审阅，不等同于上海图书馆或版本学专家的最终鉴定。",
  };
  download(`${state.workspace.id}-review.json`, `${JSON.stringify(payload, null, 2)}\n`, "application/json;charset=utf-8");
}

function exportCsv(): void {
  if (!state.workspace) return;
  const editions = state.workspace.editions.filter((edition) => state.activeEditionIds.includes(edition.id));
  const quote = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const rows = [
    ["位置", "底本提示", ...editions.map((edition) => `${edition.siglum}·${edition.label}`)],
    ...state.workspace.loci.map((locus) => [locus.citation, locus.lemma, ...editions.map((edition) => edition.readings[locus.id]?.text ?? "")]),
  ];
  download(`${state.workspace.id}-apparatus.csv`, `\ufeff${rows.map((row) => row.map(quote).join(",")).join("\n")}\n`, "text/csv;charset=utf-8");
}

function updateUnknownFromForm(form: HTMLFormElement): Edition {
  if (!state.workspace) throw new Error("工作区尚未加载。");
  const data = new FormData(form);
  const current = state.unknown ?? blankUnknown(state.workspace);
  const startText = String(data.get("dateStart") ?? "").trim();
  const endText = String(data.get("dateEnd") ?? "").trim();
  const readings: Edition["readings"] = {};
  state.workspace.loci.forEach((locus) => {
    const text = String(data.get(`reading:${locus.id}`) ?? "").trim();
    if (text) readings[locus.id] = { text, verification: "unverified" };
  });
  if (Object.keys(readings).length === 0) throw new Error("至少录入一个可核对读法。");
  const start = startText ? Number(startText) : undefined;
  const end = endText ? Number(endText) : undefined;
  if (start !== undefined && end !== undefined && start > end) throw new Error("起始年不能晚于结束年。");
  return {
    ...current,
    siglum: String(data.get("siglum") ?? "U").trim() || "U",
    label: String(data.get("label") ?? "待定版本").trim() || "待定版本",
    date: {
      label: String(data.get("dateLabel") ?? "年代未定").trim() || "年代未定",
      start,
      end,
      precision: start !== undefined && end !== undefined && start === end ? "exact" : start !== undefined || end !== undefined ? "dynasty" : "unknown",
    },
    readings,
  };
}

async function readFile(input: HTMLInputElement): Promise<string> {
  const file = input.files?.[0];
  if (!file) throw new Error("没有选择文件。");
  if (file.size > 5 * 1024 * 1024) throw new Error("文件不能超过 5 MB。");
  return file.text();
}

async function readRawWitnessFiles(input: HTMLInputElement): Promise<RawTextWitness[]> {
  const files = [...(input.files ?? [])];
  if (files.length === 0) throw new Error("没有选择版本文本。");
  if (files.some((file) => file.size > 5 * 1024 * 1024)) throw new Error("单个版本文件不能超过 5 MB。");
  if (files.reduce((sum, file) => sum + file.size, 0) > 20 * 1024 * 1024) throw new Error("单次导入文件合计不能超过 20 MB。");
  return Promise.all(files.map(async (file) => parseRawWitnessFile(file.name, await file.text())));
}

function installCollationWorkspace(witnesses: RawTextWitness[], metadata: AppState["collationMeta"]): void {
  if (!state.collection) throw new Error("工作区集合尚未加载。");
  const { workspace, diagnostics } = collateWitnesses(witnesses, metadata);
  state.collection.workspaces = [workspace, ...state.collection.workspaces.filter((item) => item.id !== workspace.id)];
  chooseWorkspace(workspace);
  state.collationDiagnostics = diagnostics;
  state.rawWitnesses = witnesses;
  state.collationMeta = metadata;
  state.view = "tree";
  state.notice = `自动校勘完成：${diagnostics.witnessCount} 个版本，${diagnostics.variantLocusCount} 个异文位置，谱系已用 Bootstrap 重建。`;
}

function rawWitnessFromEdition(edition: Edition): RawTextWitness | null {
  if (!edition.fullText?.trim()) return null;
  return {
    id: edition.id,
    siglum: edition.siglum,
    label: edition.label,
    title: edition.title,
    date: edition.date,
    text: edition.fullText,
    sourceName: edition.sourceName,
    sourceUri: edition.sourceUri,
    license: edition.license,
    verification: edition.verification,
    textScope: edition.textScope,
  };
}

function placeUnknownFromFullText(raw: RawTextWitness): void {
  if (!state.workspace || !state.collection) throw new Error("工作区尚未加载。");
  const original = state.workspace;
  const known = original.editions.map(rawWitnessFromEdition).filter((item): item is RawTextWitness => item !== null);
  if (known.length < 3) throw new Error("当前工作包不足 3 个可对齐全文，请先使用“自动校勘”。");
  if (known.some((item) => item.siglum === raw.siglum)) throw new Error(`未知版本代号 ${raw.siglum} 与已知版本重复。`);
  const unknownId = raw.id?.trim() || `unknown-text-${Date.now()}`;
  const preparedUnknown = { ...raw, id: unknownId, verification: "unverified" as const };
  const collated = collateWitnesses([...known, preparedUnknown], {
    title: original.title,
    sourceLabel: original.sourceLabel,
    sourceUri: original.sourceUri,
  });
  const unknown = collated.workspace.editions.find((edition) => edition.id === unknownId);
  if (!unknown) throw new Error("未知版本完成对齐后未找到对应记录。");
  unknown.witnessType = "unknown";
  const knownWorkspace: Workspace = {
    ...collated.workspace,
    id: `${original.id}-unknown-${Date.now()}`,
    subtitle: `${known.length} 个已知文本 · 未知版本自动落位`,
    editions: collated.workspace.editions.filter((edition) => edition.id !== unknownId),
    audit: {
      ...collated.workspace.audit,
      catalogInstanceCount: original.audit.catalogInstanceCount,
      selectedCatalogRecords: known.length,
      statement: `未知版本与 ${known.length} 个已知全文重新对齐，共形成 ${collated.workspace.loci.length} 个可比位置；未知版本不进入已知本谱系训练。`,
    },
  };
  state.collection.workspaces = [knownWorkspace, ...state.collection.workspaces];
  chooseWorkspace(knownWorkspace);
  state.view = "unknown";
  state.unknown = unknown;
  state.placement = placeUnknown(knownWorkspace, unknown, currentInference(), state.activeEditionIds, state.weights);
  state.notice = `未知版本文本已自动对齐并落位：识别 ${collated.workspace.loci.length} 个可比位置。`;
}

async function runPdfImport(): Promise<void> {
  if (state.pdfProcessing) return;
  if (pendingPdfFiles.length === 0) throw new Error("请先选择 PDF。");
  const controller = new AbortController();
  pdfAbortController = controller;
  state.pdfProcessing = true;
  state.pdfProgress = {
    stage: "opening",
    fileIndex: 0,
    fileCount: pendingPdfFiles.length,
    fileName: pendingPdfFiles[0]?.name ?? "PDF",
    pageNumber: 0,
    pageCount: 0,
    progress: 0,
    message: "正在读取 PDF…",
  };
  state.error = null;
  state.notice = null;
  render();
  try {
    const results = await extractPdfBatch(pendingPdfFiles, state.pdfOcrDirection, updatePdfProgress, controller.signal);
    state.pdfDocuments = results;
    const retainedTextWitnesses = state.rawWitnesses.filter((witness) => !witness.sourceName?.startsWith("用户导入 PDF"));
    const usablePdfWitnesses = uniquePdfWitnesses(results.filter((result) => result.text.trim()), state.collationMeta.title || undefined);
    state.rawWitnesses = [...retainedTextWitnesses, ...usablePdfWitnesses];
    const failedPageCount = results.reduce((sum, result) => sum + result.failedPages.length, 0);
    const ocrPageCount = results.reduce((sum, result) => sum + result.ocrPages, 0);
    const characterCount = results.reduce((sum, result) => sum + result.characterCount, 0);
    state.notice = usablePdfWitnesses.length
      ? `已读取 ${results.length} 部 PDF，取得 ${characterCount.toLocaleString()} 个可用字符${ocrPageCount ? `，其中 ${ocrPageCount} 页由本机 OCR 识读` : ""}${failedPageCount ? `；${failedPageCount} 页需要复核` : ""}。`
      : "PDF 已逐页处理，但没有取得可用于校勘的文字；请查看失败页并更换更清晰的文件。";
  } catch (error) {
    if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) {
      state.notice = "PDF 处理已取消，没有把未完成结果写入校勘池。";
    } else {
      state.error = error instanceof Error ? error.message : "PDF 处理失败。";
    }
  } finally {
    state.pdfProcessing = false;
    state.pdfProgress = null;
    if (pdfAbortController === controller) pdfAbortController = null;
    await disposePdfOcrWorker();
    render();
  }
}

async function runUnknownPdf(file: File): Promise<void> {
  if (state.pdfProcessing) return;
  const controller = new AbortController();
  pdfAbortController = controller;
  state.pdfProcessing = true;
  state.pdfProgress = {
    stage: "opening",
    fileIndex: 0,
    fileCount: 1,
    fileName: file.name,
    pageNumber: 0,
    pageCount: 0,
    progress: 0,
    message: `正在读取 ${file.name}`,
  };
  state.error = null;
  state.notice = null;
  render();
  try {
    const result = await extractPdf(file, {
      ocrDirection: state.pdfOcrDirection,
      onProgress: updatePdfProgress,
      signal: controller.signal,
    });
    state.pdfDocuments = [result, ...state.pdfDocuments.filter((item) => item.id !== result.id)];
    const raw = pdfResultToWitness(result, 0, state.workspace?.title);
    const usedSigla = new Set(state.workspace?.editions.map((edition) => edition.siglum) ?? []);
    let siglum = "U";
    let suffix = 2;
    while (usedSigla.has(siglum)) {
      siglum = `U${suffix}`;
      suffix += 1;
    }
    placeUnknownFromFullText({ ...raw, siglum, label: `${exportStem(file.name)}（PDF）` });
  } catch (error) {
    if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) {
      state.notice = "PDF 处理已取消，没有执行未知版本落位。";
    } else {
      state.error = error instanceof Error ? error.message : "未知版本 PDF 落位失败。";
    }
  } finally {
    state.pdfProcessing = false;
    state.pdfProgress = null;
    if (pdfAbortController === controller) pdfAbortController = null;
    await disposePdfOcrWorker();
    render();
  }
}

function setReview(edgeId: string, reviewState: ReviewState, note: string): void {
  state.reviews[edgeId] = { edgeId, state: reviewState, note, updatedAt: new Date().toISOString() };
  saveReviews();
  state.notice = "审阅记录已保存在本机。";
}

app.addEventListener("click", async (event) => {
  const target = event.target as HTMLElement;
  const viewButton = target.closest<HTMLElement>("[data-view]");
  if (viewButton) {
    state.view = viewButton.dataset.view as ViewName;
    state.error = null;
    render();
    return;
  }
  const edgeElement = target.closest<HTMLElement>(".tree-edge[data-edge-id]");
  if (edgeElement) {
    state.selectedEdgeId = edgeElement.dataset.edgeId ?? null;
    state.selectedNodeId = null;
    render();
    return;
  }
  const nodeElement = target.closest<HTMLElement>("[data-node-id]");
  if (nodeElement) {
    state.selectedNodeId = nodeElement.dataset.nodeId ?? null;
    state.selectedEdgeId = null;
    render();
    return;
  }
  const cell = target.closest<HTMLElement>("[data-cell-edition]");
  if (cell) {
    state.selectedCell = { editionId: cell.dataset.cellEdition ?? "", locusId: cell.dataset.cellLocus ?? "" };
    render();
    return;
  }
  const reviewButton = target.closest<HTMLButtonElement>("[data-review-state]");
  if (reviewButton) {
    const edgeId = reviewButton.dataset.edgeId ?? "";
    const existing = state.reviews[edgeId];
    setReview(edgeId, reviewButton.dataset.reviewState as ReviewState, existing?.note ?? "");
    render();
    return;
  }
  const saveReview = target.closest<HTMLButtonElement>("[data-save-review]");
  if (saveReview) {
    const edgeId = saveReview.dataset.saveReview ?? "";
    const note = document.querySelector<HTMLTextAreaElement>(`#review-note[data-edge-id="${CSS.escape(edgeId)}"]`)?.value ?? "";
    setReview(edgeId, state.reviews[edgeId]?.state ?? "needs_review", note.trim());
    render();
    return;
  }
  const exportButton = target.closest<HTMLElement>("[data-export]");
  if (exportButton?.dataset.export === "report") exportReport();
  if (exportButton?.dataset.export === "csv") exportCsv();
  if (exportButton?.dataset.export === "workspace" && state.workspace) download(`${state.workspace.id}.json`, `${JSON.stringify(state.workspace, null, 2)}\n`, "application/json;charset=utf-8");
  const pdfTextExportButton = target.closest<HTMLElement>("[data-export-pdf-text]");
  if (pdfTextExportButton) {
    const document = state.pdfDocuments.find((item) => item.id === pdfTextExportButton.dataset.exportPdfText);
    if (document) download(`${exportStem(document.fileName)}-逐页转录.txt`, pdfTextExport(document), "text/plain;charset=utf-8");
    return;
  }
  const pdfJsonExportButton = target.closest<HTMLElement>("[data-export-pdf-json]");
  if (pdfJsonExportButton) {
    const document = state.pdfDocuments.find((item) => item.id === pdfJsonExportButton.dataset.exportPdfJson);
    if (document) download(`${exportStem(document.fileName)}-处理报告.json`, `${JSON.stringify(document, null, 2)}\n`, "application/json;charset=utf-8");
    return;
  }
  const placePdfButton = target.closest<HTMLElement>("[data-place-pdf]");
  if (placePdfButton) {
    try {
      const document = state.pdfDocuments.find((item) => item.id === placePdfButton.dataset.placePdf);
      if (!document) throw new Error("找不到这部 PDF 的处理结果。");
      const match = bestReferenceMatch(document);
      if (!match) throw new Error("没有找到达到门槛的同书参考版本，不能强行落位。");
      chooseWorkspace(match.workspace);
      const raw = pdfResultToWitness(document, 0, match.workspace.title);
      const usedSigla = new Set(match.workspace.editions.map((edition) => edition.siglum));
      let siglum = "U";
      let suffix = 2;
      while (usedSigla.has(siglum)) {
        siglum = `U${suffix}`;
        suffix += 1;
      }
      placeUnknownFromFullText({ ...raw, siglum, label: `${exportStem(document.fileName)}（PDF）` });
      state.error = null;
    } catch (error) {
      state.error = error instanceof Error ? error.message : "未知版本 PDF 落位失败。";
    }
    render();
    return;
  }
  if (target.closest("[data-cancel-pdf]")) {
    pdfAbortController?.abort();
    updatePdfProgress(state.pdfProgress ? { ...state.pdfProgress, message: "正在取消…" } : {
      stage: "opening", fileIndex: 0, fileCount: 1, fileName: "PDF", pageNumber: 0, pageCount: 0, progress: 0, message: "正在取消…",
    });
    await disposePdfOcrWorker();
    return;
  }
  if (target.closest("[data-reset-weights]")) {
    state.weights = { ...DEFAULT_WEIGHTS };
    saveWeights();
    state.notice = "证据权重已恢复默认值。";
    render();
    return;
  }
  if (target.closest("[data-reset-unknown]")) {
    state.placement = null;
    state.notice = null;
    render();
    return;
  }
  if (target.closest("[data-dismiss-notice]")) { state.notice = null; render(); return; }
  if (target.closest("[data-dismiss-error]")) { state.error = null; render(); return; }
  if (target.closest("[data-reload]")) { window.location.reload(); return; }
  if (target.closest("[data-clear-collation]")) {
    pdfAbortController?.abort();
    await disposePdfOcrWorker();
    pendingPdfFiles = [];
    state.rawWitnesses = [];
    state.pdfDocuments = [];
    state.pdfPendingNames = [];
    state.pdfProgress = null;
    state.pdfProcessing = false;
    state.collationDiagnostics = null;
    state.notice = null;
    state.error = null;
    render();
    return;
  }
  if (target.closest("[data-load-collation-sample]")) {
    try {
      const response = await fetch("/data/auto-collation-sample.json", { cache: "no-store" });
      if (!response.ok) throw new Error("自动校勘样例加载失败。");
      const payload = await response.json() as { title: string; sourceLabel: string; sourceUri: string; witnesses: RawTextWitness[] };
      state.rawWitnesses = payload.witnesses;
      state.collationMeta = { title: payload.title, sourceLabel: payload.sourceLabel, sourceUri: payload.sourceUri };
      state.notice = `已载入 ${payload.witnesses.length} 个官方循证校勘片段；点击“自动校勘并生成谱系”。`;
      state.error = null;
    } catch (error) {
      state.error = error instanceof Error ? error.message : "自动校勘样例加载失败。";
    }
    render();
    return;
  }
  if (target.closest("[data-load-unknown-text-sample]")) {
    try {
      const response = await fetch("/data/unknown-fulltext-sample.json", { cache: "no-store" });
      if (!response.ok) throw new Error("未知版本全文样例加载失败。");
      placeUnknownFromFullText(await response.json() as RawTextWitness);
      state.error = null;
    } catch (error) {
      state.error = error instanceof Error ? error.message : "未知版本全文样例落位失败。";
    }
    render();
    return;
  }
  if (target.closest("[data-load-unknown-sample]")) {
    try {
      if (!state.workspace) return;
      const response = await fetch("/data/unknown-sample.json", { cache: "no-store" });
      if (!response.ok) throw new Error("示例文件加载失败。");
      state.unknown = parseUnknownEdition(await response.text(), state.workspace);
      state.placement = null;
      state.notice = "已载入待定元刻本示例，可以直接计算。";
      state.error = null;
    } catch (error) {
      state.error = error instanceof Error ? error.message : "示例加载失败。";
    }
    render();
  }
});

app.addEventListener("change", async (event) => {
  const target = event.target as HTMLInputElement | HTMLSelectElement;
  if (target.id === "workspace-select" && state.collection) {
    const workspace = state.collection.workspaces.find((item) => item.id === target.value);
    if (workspace) chooseWorkspace(workspace);
    render();
    return;
  }
  if (target instanceof HTMLInputElement && target.dataset.editionToggle) {
    const id = target.dataset.editionToggle;
    state.activeEditionIds = target.checked ? [...new Set([...state.activeEditionIds, id])] : state.activeEditionIds.filter((item) => item !== id);
    state.placement = null;
    render();
    return;
  }
  if (target instanceof HTMLInputElement && target.dataset.weight) {
    const key = target.dataset.weight as keyof InferenceWeights;
    const value = Number(target.value);
    if (Number.isFinite(value) && value >= 0 && value <= 10) {
      state.weights[key] = value;
      saveWeights();
      state.placement = null;
    }
    render();
    return;
  }
  if (target instanceof HTMLInputElement && target.id === "pdf-upload") {
    const files = [...(target.files ?? [])];
    if (files.some((file) => !/\.pdf$/i.test(file.name) && file.type !== "application/pdf")) {
      pendingPdfFiles = [];
      state.pdfPendingNames = [];
      state.error = "这里只接受 PDF 文件。";
      state.notice = null;
    } else {
      pendingPdfFiles = files;
      state.pdfPendingNames = files.map((file) => file.name);
      state.error = null;
      state.notice = files.length ? `已选择 ${files.length} 部 PDF；点击“读取 PDF”开始逐页处理。` : null;
    }
    render();
    return;
  }
  if (target instanceof HTMLSelectElement && target.id === "pdf-ocr-direction") {
    state.pdfOcrDirection = target.value as PdfOcrDirection;
    return;
  }
  if (target instanceof HTMLInputElement && target.id === "unknown-upload") {
    try {
      if (!state.workspace) return;
      state.unknown = parseUnknownEdition(await readFile(target), state.workspace);
      state.placement = null;
      state.error = null;
      state.notice = "未知版本文件已校验并载入。";
    } catch (error) {
      state.error = error instanceof Error ? error.message : "未知版本导入失败。";
    }
    render();
    return;
  }
  if (target instanceof HTMLInputElement && target.id === "fulltext-upload") {
    try {
      const textWitnesses = await readRawWitnessFiles(target);
      const pdfWitnesses = state.rawWitnesses.filter((witness) => witness.sourceName?.startsWith("用户导入 PDF"));
      state.rawWitnesses = [...pdfWitnesses, ...textWitnesses];
      const replacingBuiltInSample = state.collationMeta.sourceUri === "http://data.library.sh.cn/gj/resource/annotation/6lyaehjm36cokio8"
        && state.collationMeta.sourceLabel === "上海图书馆古籍循证记录 · 自动校勘片段";
      if (replacingBuiltInSample) {
        state.collationMeta = { title: "", sourceLabel: "用户导入全文", sourceUri: "" };
      }
      state.collationDiagnostics = null;
      state.error = null;
      state.notice = `已读取 ${state.rawWitnesses.length} 个版本文本；核对列表后生成谱系。`;
    } catch (error) {
      state.error = error instanceof Error ? error.message : "版本文本读取失败。";
    }
    render();
    return;
  }
  if (target instanceof HTMLInputElement && target.id === "unknown-text-upload") {
    try {
      const file = target.files?.[0];
      if (!file) throw new Error("没有选择未知版本全文。");
      if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
        await runUnknownPdf(file);
        return;
      }
      if (file.size > 5 * 1024 * 1024) throw new Error("未知版本文件不能超过 5 MB。");
      placeUnknownFromFullText(parseRawWitnessFile(file.name, await file.text()));
      state.error = null;
    } catch (error) {
      state.error = error instanceof Error ? error.message : "未知版本全文落位失败。";
    }
    render();
    return;
  }
  if (target instanceof HTMLInputElement && target.id === "workspace-upload") {
    try {
      const workspace = parseWorkspaceFile(await readFile(target));
      if (!state.collection) return;
      state.collection.workspaces = [workspace, ...state.collection.workspaces.filter((item) => item.id !== workspace.id)];
      chooseWorkspace(workspace);
      state.notice = "工作包已校验并载入。";
    } catch (error) {
      state.error = error instanceof Error ? error.message : "工作包导入失败。";
    }
    render();
  }
});

app.addEventListener("input", (event) => {
  const target = event.target as HTMLInputElement;
  if (target.form?.id === "collation-form") {
    if (target.name === "title") state.collationMeta.title = target.value;
    if (target.name === "sourceLabel") state.collationMeta.sourceLabel = target.value;
    if (target.name === "sourceUri") state.collationMeta.sourceUri = target.value;
    return;
  }
  if (target.id === "evidence-search") {
    state.evidenceQuery = target.value;
    render();
    document.querySelector<HTMLInputElement>("#evidence-search")?.focus();
  }
});

app.addEventListener("submit", async (event) => {
  const form = event.target as HTMLFormElement;
  if (form.id === "pdf-import-form") {
    event.preventDefault();
    try {
      await runPdfImport();
    } catch (error) {
      state.error = error instanceof Error ? error.message : "PDF 处理失败。";
      render();
    }
    return;
  }
  if (form.id === "collation-form") {
    event.preventDefault();
    try {
      const data = new FormData(form);
      const metadata = {
        title: String(data.get("title") ?? "").trim(),
        sourceLabel: String(data.get("sourceLabel") ?? "用户导入全文").trim(),
        sourceUri: String(data.get("sourceUri") ?? "").trim(),
      };
      installCollationWorkspace(state.rawWitnesses, metadata);
      state.error = null;
    } catch (error) {
      state.error = error instanceof Error ? error.message : "自动校勘失败。";
    }
    render();
    return;
  }
  if (form.id !== "unknown-form") return;
  event.preventDefault();
  try {
    if (!state.workspace) return;
    state.unknown = updateUnknownFromForm(form);
    state.placement = placeUnknown(state.workspace, state.unknown, currentInference(), state.activeEditionIds, state.weights);
    state.error = null;
    state.notice = "未知版本落位计算完成。";
  } catch (error) {
    state.error = error instanceof Error ? error.message : "未知版本落位失败。";
  }
  render();
});

app.addEventListener("keydown", (event) => {
  const target = event.target as HTMLElement;
  if ((event.key === "Enter" || event.key === " ") && (target.dataset.edgeId || target.dataset.nodeId)) {
    event.preventDefault();
    target.click();
  }
});

async function handleUnknownDrop(event: DragEvent): Promise<void> {
  event.preventDefault();
  const zone = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(".drop-zone") : null;
  if (!zone || !state.workspace) return;
  zone.classList.remove("dragging");
  const file = event.dataTransfer?.files[0];
  if (!file) return;
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
    await runUnknownPdf(file);
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    state.error = "文件不能超过 5 MB。";
    render();
    return;
  }
  void file.text().then((text) => {
    if (!state.workspace) return;
    if (file.name.toLowerCase().endsWith(".txt") || (file.name.toLowerCase().endsWith(".json") && /"text"\s*:/.test(text))) {
      placeUnknownFromFullText(parseRawWitnessFile(file.name, text));
    } else {
      state.unknown = parseUnknownEdition(text, state.workspace);
      state.placement = null;
    }
    state.error = null;
    state.notice = "未知版本文件已校验并载入。";
    render();
  }).catch((error: unknown) => {
    state.error = error instanceof Error ? error.message : "未知版本导入失败。";
    render();
  });
}

app.addEventListener("dragover", (event) => {
  const zone = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(".drop-zone") : null;
  if (!zone) return;
  event.preventDefault();
  zone.classList.add("dragging");
});

app.addEventListener("dragleave", (event) => {
  const zone = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(".drop-zone") : null;
  zone?.classList.remove("dragging");
});

app.addEventListener("drop", (event) => { void handleUnknownDrop(event); });

async function start(): Promise<void> {
  render();
  try {
    state.collection = await loadWorkspaces();
    const first = state.collection.workspaces[0];
    if (!first) throw new Error("没有可用工作区。");
    chooseWorkspace(first);
  } catch (error) {
    state.error = error instanceof Error ? error.message : "数据加载失败。";
  }
  render();
}

void start();

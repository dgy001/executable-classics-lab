import "./style.css";
import rawSceneData from "./data/scene-1934.json";
import { computeAuditMarkerCoverage } from "./audit-coverage";
import { createResearchSession, evaluateProp, statusCounts } from "./research";
import {
  adjudicateCandidate,
  AdjudicationError,
  applyAdjudicatedClaim,
  reviewKey,
  upsertAdjudication,
} from "./adjudication";
import type { CandidateAdjudication, ReviewDisposition, ReviewDraft } from "./adjudication";
import { buildEvidenceBrief } from "./brief";
import type { BriefEngineMode, EvidenceBrief } from "./brief";
import { buildProductionHandoff } from "./production-handoff";
import { analyzeRevisionImpact, archiveReviews, archivedReviewCount } from "./revision-history";
import type { ReviewArchiveBatch, ReviewArchiveReason } from "./revision-history";
import { assessCandidateReuse } from "./source-rights";
import type { CitationReadiness, PublicationReadiness, SourceRightsEntry } from "./source-rights";
import { normalizeOfficialImageUrl } from "./official-media.ts";
import { buildEvidencePipeline } from "./evidence-pipeline.ts";
import type { EvidencePipelineLane, PipelineCandidate } from "./evidence-pipeline.ts";
import { parseFinalDraftXml, ScriptImportError } from "./script-import";
import {
  DEFAULT_WORKSPACE_ID,
  sceneFingerprint,
  validateWorkspaceSnapshot,
} from "./workspace";
import type { WorkspaceSnapshot, WorkspaceState } from "./workspace";
import type { AuditRetrievalReport, ExecutionPolicy, PropRetrievalReport, PublicArchiveCandidate, PublicArchiveReport, RetrievalCandidate, RetrievalReport } from "../server/types";
import type {
  AuditFinding,
  Claim,
  EvidenceStatus,
  MediaAsset,
  PropContext,
  ResearchGroup,
  ResearchSession,
  SceneResearchData,
  Source,
} from "./types";

const data = rawSceneData as SceneResearchData;
const appRoot = document.querySelector<HTMLDivElement>("#app");

if (!appRoot) throw new Error("App root not found");
const app: HTMLDivElement = appRoot;

const curatedText = data.scene.script.join("\n");
const starterScene = "1934 年冬天，一个 20 岁上海女学生放学后，从霞飞路坐车去南京路，在咖啡馆与朋友见面。";
const baseClaims = new Map(data.claims.map((claim) => [claim.id, claim]));
const sources = new Map(data.sources.map((source) => [source.id, source]));
const media = new Map(data.media.map((asset) => [asset.id, asset]));

let currentDraft = starterScene;
let currentSession = createResearchSession(starterScene, data);
let runtimeClaims = new Map(currentSession.claims.map((claim) => [claim.id, claim]));
let sceneEditing = false;
let sceneBuilt = false;
let activeMode = "research";
let unifiedRunning = false;
let unifiedFailure: string | undefined;
type UnifiedProgressPhase = "starting" | "semantic" | "official" | "public" | "synthesis" | "finalizing";
type UnifiedProgressState = {
  phase: UnifiedProgressPhase;
  label: string;
  completed: number;
  total: number;
  startedAt: number;
  updatedAt: number;
};
let unifiedProgress: UnifiedProgressState = {
  phase: "starting",
  label: "启动考据流水线",
  completed: 0,
  total: 1,
  startedAt: Date.now(),
  updatedAt: Date.now(),
};
let unifiedProgressTimer: number | undefined;
let executionPolicy: ExecutionPolicy = "live-official";
let currentRetrieval: RetrievalReport | undefined;
let retrievalFailure: string | undefined;
type LaneResearchRun = { query: string; running: boolean; report?: PropRetrievalReport; publicReport?: PublicArchiveReport; failure?: string };
let laneResearchRuns = new Map<string, LaneResearchRun>();
let canvasActiveZone: CanvasZoneId | "" = "";
let canvasOpenDetailId: string | undefined;
type VisualStudioId = "costume" | "street" | "transport" | "cafe" | "visual";
type SceneVisualDirection =
  | "costume-restrained" | "costume-everyday" | "costume-fashionable"
  | "street-faithful" | "street-lived-in" | "street-cinematic"
  | "transport-conservative" | "transport-commute" | "transport-busy"
  | "cafe-modest" | "cafe-everyday" | "cafe-fashionable"
  | "visual-newspaper" | "visual-street" | "visual-cinema";
interface VisualReferenceOption {
  id: string;
  title: string;
  source: string;
  date?: string;
  imageUrl: string;
}
interface VisualGenerationResult {
  schemaVersion: "1.0.0";
  id: string;
  imageUrl: string;
  model: string;
  generatedAt: string;
  usedReferenceCount: number;
  cached: boolean;
  disclosure: string;
  assetType: VisualStudioId;
}
type VisualGenerationState = {
  status: "idle" | "running" | "done" | "error";
  startedAt?: number;
  result?: VisualGenerationResult;
  error?: string;
};
type VisualStudioState = {
  direction: SceneVisualDirection;
  selectedReferenceIds: Set<string>;
  generation: VisualGenerationState;
};
let activeVisualStudio: VisualStudioId = "costume";
let visualSelectionScene = "";
let visualStudioStates = new Map<VisualStudioId, VisualStudioState>();
let visualGenerationTimer: number | undefined;
type FullSceneGenerationState = {
  status: "idle" | "running" | "done" | "partial";
  completed: number;
  total: number;
  startedAt?: number;
};
let fullSceneGeneration: FullSceneGenerationState = { status: "idle", completed: 0, total: 5 };
type CostumeDirection = "restrained" | "everyday" | "fashionable";
type CostumeReferenceOption = VisualReferenceOption;
type CostumeGenerationResult = VisualGenerationResult;
type CostumeGenerationState = VisualGenerationState;
let costumeDirection: CostumeDirection = "everyday";
let costumeSelectionScene = "";
let selectedCostumeReferenceIds = new Set<string>();
let costumeGeneration: CostumeGenerationState = { status: "idle" };
let costumeGenerationTimer: number | undefined;
let adjudications: CandidateAdjudication[] = [];
let reviewArchive: ReviewArchiveBatch[] = [];
let reviewState: { claimId: string; candidateId: string; draft: ReviewDraft; error?: string } | undefined;
let reviewArchiveOpen = false;
let briefOpen = false;
let propState: { query: string; context: PropContext; result: Claim; report?: PropRetrievalReport; failure?: string } = {
  query: "尼龙丝袜",
  context: { year: 1934, location: "上海", identity: "女学生" },
  result: evaluateProp("尼龙丝袜", { year: 1934, location: "上海", identity: "女学生" }, data),
};
let auditState: { draft: string; report?: AuditRetrievalReport; failure?: string; fileName?: string; dirty: boolean } = {
  draft: starterScene,
  dirty: false,
};
runtimeClaims.set(propState.result.id, propState.result);

type WorkspaceStatus = "loading" | "saving" | "saved" | "dirty" | "conflict" | "incompatible" | "error";
let workspaceReady = false;
let workspaceStatus: WorkspaceStatus = "loading";
let workspaceRevision: number | null = null;
let workspaceSavedAt: string | undefined;
let workspaceSceneFingerprint = sceneFingerprint({ currentSession });
let workspaceSaveTimer: number | undefined;
let workspaceSaveChain: Promise<void> = Promise.resolve();

const statusMeta: Record<
  EvidenceStatus,
  { label: string; short: string; description: string }
> = {
  supported: {
    label: "有史料支持",
    short: "支持",
    description: "当前证据覆盖了这项判断",
  },
  verify: {
    label: "需要核实",
    short: "待核",
    description: "材料接近、证据缺失或尚未完成检索",
  },
  anachronism: {
    label: "时代错误",
    short: "穿帮",
    description: "可靠时间证据与剧本年代冲突",
  },
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function safeExternalUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function safePublicArchiveImageUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "upload.wikimedia.org" && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function humanDatasetLabel(value: string): string {
  return value
    .replace("上海地名志 · 道路 Linked Data", "上海地名志 · 道路资料")
    .replaceAll("Linked Data", "关联数据")
    .replaceAll("RDF", "馆藏实体");
}

function humanSourceExcerpt(source: Source): string {
  return source.rawExcerpt
    .replace("，并通过historyOf关联后继道路实体；来源字段为《上海地名志》与上海年华。", "，并关联到后继道路名称。")
    .replace("；来源字段为《上海地名志》与上海年华。", "。");
}

function statusChip(status: EvidenceStatus, compact = false): string {
  const meta = statusMeta[status];
  return `<span class="status-chip status-chip--${status}" title="${meta.description}">
    ${compact ? meta.short : meta.label}
  </span>`;
}

function evidenceButton(claimRef: string, label = "查看证据"): string {
  return `<button class="evidence-link" type="button" data-evidence="${escapeHtml(claimRef)}">
    ${escapeHtml(label)}
  </button>`;
}

function sceneLabel(session: ResearchSession): string {
  const { parsed } = session;
  return `${parsed.year ?? "年份待定"} · ${parsed.location} · ${parsed.route.join(" 至 ") || "地点待拆解"}`;
}

function sceneTitle(session: ResearchSession): string {
  if (isCuratedSession(session)) return data.scene.title;
  if (session.parsed.route.length) return `${session.parsed.route.slice(0, 2).join("到")} · 考据工作单`;
  return "未命名历史场景 · 考据工作单";
}

function isCuratedSession(session: ResearchSession): boolean {
  return session.parsed.rawText === curatedText.trim();
}

function referencedSources(claims: Claim[]): Source[] {
  const refs = new Set(claims.flatMap((claim) => claim.sourceRefs));
  return [...refs].map((ref) => sources.get(ref)).filter((source): source is Source => Boolean(source));
}

function countStatuses(items: Array<{ status: EvidenceStatus }>): Record<EvidenceStatus, number> {
  return items.reduce<Record<EvidenceStatus, number>>(
    (counts, item) => ({ ...counts, [item.status]: counts[item.status] + 1 }),
    { supported: 0, verify: 0, anachronism: 0 },
  );
}

function renderScriptLine(line: string, lineNumber: number, findings: AuditFinding[]): string {
  const lineFindings = findings.filter((finding) => finding.line === lineNumber);
  let cursor = 0;
  const chunks: string[] = [];
  const sorted = [...lineFindings].sort((a, b) => line.indexOf(a.token) - line.indexOf(b.token));

  for (const finding of sorted) {
    const index = line.indexOf(finding.token, cursor);
    if (index < 0) continue;
    chunks.push(escapeHtml(line.slice(cursor, index)));
    chunks.push(
      `<button type="button" class="script-mark script-mark--${finding.status}" data-evidence="${finding.claimRef}" aria-label="查看${escapeHtml(finding.token)}的考据结果">${escapeHtml(finding.token)}<span>${statusMeta[finding.status].short}</span></button>`,
    );
    cursor = index + finding.token.length;
  }
  chunks.push(escapeHtml(line.slice(cursor)));

  return `<div class="script-line">
    <span class="script-line__number">${String(lineNumber).padStart(2, "0")}</span>
    <p>${chunks.join("")}</p>
  </div>`;
}

function renderScriptAnalysis(session: ResearchSession): string {
  if (!session.parsed.lines.length) return '<div class="script-empty">粘贴一段剧本或场景描述后开始拆解。</div>';
  return session.parsed.lines.map((line, index) => renderScriptLine(line, index + 1, session.audit)).join("");
}

function renderMedia(asset: MediaAsset, claimRef: string): string {
  return `<div class="archive-frame archive-frame--${asset.kind}">
    <p><strong>${escapeHtml(asset.title)}</strong></p>
    <p>${escapeHtml(asset.date)} · ${escapeHtml(asset.kind)} · ${escapeHtml(asset.alt)}</p>
    ${evidenceButton(claimRef, "查看出处")}
  </div>`;
}

function renderGroupCard(group: ResearchGroup): string {
  const items = group.items
    .map((item) => {
      const claim = baseClaims.get(item.claimRef);
      const asset = item.mediaRef ? media.get(item.mediaRef) : undefined;
      if (!claim) return "";
      return `<div class="research-item ${asset ? "research-item--visual" : ""}">
        ${asset ? renderMedia(asset, item.claimRef) : ""}
        <div class="research-item__copy">
          <div class="research-item__topline">
            ${statusChip(claim.status, true)}
            <span>${escapeHtml(item.meta)}</span>
          </div>
          <h4>${escapeHtml(item.title)}</h4>
          <p>${escapeHtml(item.note)}</p>
          ${asset ? "" : evidenceButton(item.claimRef)}
        </div>
      </div>`;
    })
    .join("");

  return `<article class="board-card board-card--${group.id}">
    ${groupHeading(group)}
    <div class="research-item-list research-item-list--${group.id}">${items}</div>
  </article>`;
}

function groupHeading(group: ResearchGroup): string {
  const label = group.eyebrow.includes("/") ? group.eyebrow.split("/").at(-1)?.trim() ?? group.eyebrow : group.eyebrow;
  const title = group.title.replaceAll("→", "至");
  return `<header class="board-card__header">
    <div>
      <p class="eyebrow">${escapeHtml(label)}</p>
      <h3>${escapeHtml(title)}</h3>
    </div>
    <span class="index-mark">${String(data.groups.findIndex((candidate) => candidate.id === group.id) + 1).padStart(2, "0")}</span>
    <p class="board-card__summary">${escapeHtml(group.summary)}</p>
  </header>`;
}

function renderAuditFinding(finding: AuditFinding, compact = false): string {
  return `<button class="audit-row audit-row--${finding.status} ${compact ? "audit-row--compact" : ""}" type="button" data-evidence="${finding.claimRef}">
    <span class="audit-row__line">L${String(finding.line).padStart(2, "0")}</span>
    ${statusChip(finding.status, true)}
    <span class="audit-row__token">${escapeHtml(finding.token)}</span>
    <span class="audit-row__message">${escapeHtml(finding.message)}</span>
  </button>`;
}

function renderAuditCard(session: ResearchSession): string {
  const counts = countStatuses(session.audit);
  const headline = !session.parsed.scope.eligible
    ? "范围门禁阻止了错误审计"
    : session.audit.length
      ? `剧本中定位 ${session.audit.length} 个可回查考据点`
      : "当前规则未命中，不等于场景没有问题";
  return `<article class="board-card board-card--audit">
    <header class="audit-card__header">
      <div>
        <p class="eyebrow">穿帮检查</p>
        <h3>${escapeHtml(headline)}</h3>
      </div>
      <span class="audit-score">${counts.anachronism} 时代错误 · ${counts.verify} 需要核实 · ${counts.supported} 有史料支持</span>
    </header>
    <div class="audit-list">${session.audit.length
      ? session.audit.map((finding) => renderAuditFinding(finding, true)).join("")
      : `<div class="audit-empty"><strong>${session.parsed.scope.eligible ? "没有规则命中" : "超出范围"}</strong><p>${escapeHtml(session.parsed.scope.eligible ? "现有本地规则没有覆盖输入中的具体元素；需要继续进入全文和图像检索。" : session.parsed.scope.message)}</p></div>`}
    </div>
  </article>`;
}

function renderCoverageCard(session: ResearchSession): string {
  const sourceList = referencedSources(session.claims);
  const sourcedClaims = session.claims.filter((claim) => claim.sourceRefs.length > 0).length;
  const traceability = session.claims.length ? Math.round((sourcedClaims / session.claims.length) * 100) : 0;
  return `<aside class="board-card board-card--coverage">
    <p class="eyebrow">证据覆盖</p>
    <h3>不是一条搜索结果，<br />是一组可回查关系。</h3>
    <dl class="coverage-stats">
      <div><dt>${sourceList.length}</dt><dd>命中来源</dd></div>
      <div><dt>${new Set(sourceList.map((source) => source.dataset)).size}</dt><dd>数据类型</dd></div>
      <div><dt>${traceability}%</dt><dd>判断有来源</dd></div>
    </dl>
    <p class="coverage-note">${traceability === 100 ? "每个当前判断都能回查，但这不代表剧本所有元素都已审计。" : "零来源的橙色卡片代表检索缺口，不会被伪装成史料判断。"}</p>
  </aside>`;
}

function renderProductionHandoff(session: ResearchSession): string {
  const handoff = buildProductionHandoff(session);
  const rows = handoff.items.map((item, index) => {
    const lines = item.lineNumbers.length
      ? item.lineNumbers.map((line) => `L${String(line).padStart(2, "0")}`).join(" · ")
      : "场景";
    return `<div class="handoff-row handoff-row--${item.status}" role="listitem">
      <span class="handoff-row__index">${String(index + 1).padStart(2, "0")}</span>
      <div class="handoff-row__lane"><strong>${escapeHtml(item.laneLabel)}</strong></div>
      <div class="handoff-row__gate"><span>${escapeHtml(item.gateLabel)}</span></div>
      <div class="handoff-row__work">
        <div>${statusChip(item.status, true)}<small>${escapeHtml(lines)} · ${item.sourceCount} 项直接来源</small></div>
        <h4>${escapeHtml(item.title)}</h4>
        <p>${escapeHtml(item.action)}</p>
      </div>
      ${evidenceButton(item.claimId, "打开依据")}
    </div>`;
  }).join("");

  return `<article class="board-card board-card--handoff">
    <header class="handoff-header">
      <div><p class="eyebrow">制作交接</p><h3>把考据结论送到会花钱的生产关口。</h3><p>${escapeHtml(handoff.note)}</p></div>
      <dl class="handoff-score">
        <div class="handoff-score--stop"><dt>${handoff.counts.stopBeforeLock}</dt><dd>锁稿前处理</dd></div>
        <div class="handoff-score--verify"><dt>${handoff.counts.verifyBeforeCommit}</dt><dd>定稿前核实</dd></div>
        <div class="handoff-score--ready"><dt>${handoff.counts.referenceReady}</dt><dd>参考就绪</dd></div>
        <div><dt>${handoff.counts.activeLanes}</dt><dd>责任面</dd></div>
      </dl>
    </header>
    ${rows ? `<div class="handoff-list" role="list">${rows}</div>` : `<div class="handoff-empty"><strong>范围门禁</strong><p>${escapeHtml(handoff.note)}</p></div>`}
  </article>`;
}

function renderClaimLedger(session: ResearchSession): string {
  return `<article class="board-card board-card--ledger">
    <header class="board-card__header">
      <div><p class="eyebrow">主张账本</p><h3>${session.claims.length} 个原子判断</h3></div>
      <span class="index-mark">02</span>
      <p class="board-card__summary">每条只判断一件事；确定结论必须带来源，零命中保持橙色。</p>
    </header>
    <div class="claim-ledger">${session.claims.map((claim) => `<div class="claim-ledger__item claim-ledger__item--${claim.status}">
      <div>${statusChip(claim.status, true)}<span>${escapeHtml(claim.coverage)}</span></div>
      <h4>${escapeHtml(claim.title)}</h4>
      <p>${escapeHtml(claim.text)}</p>
      ${evidenceButton(claim.id, claim.sourceRefs.length ? `查看 ${claim.sourceRefs.length} 项来源` : "查看检索缺口")}
    </div>`).join("")}</div>
  </article>`;
}

function renderScopeCard(session: ResearchSession): string {
  const scopeClass = session.parsed.scope.eligible ? "supported" : "verify";
  return `<article class="board-card board-card--scope board-card--scope-${scopeClass}">
    <div class="scope-card__seal">${session.parsed.scope.eligible ? "IN" : "OUT"}</div>
    <div>
      <p class="eyebrow">范围门禁</p>
      <h3>${session.parsed.scope.eligible ? "输入已进入 1920–1949 上海证据管线" : "没有套用默认上海样例"}</h3>
      <p>${escapeHtml(session.parsed.scope.message)}</p>
    </div>
    ${statusChip(scopeClass, true)}
  </article>`;
}

function renderResearchQueue(session: ResearchSession): string {
  return `<article class="board-card board-card--queue">
    <header class="board-card__header">
      <div><p class="eyebrow">考据队列</p><h3>仍需继续检索的工作面</h3></div>
      <span class="index-mark">01</span>
      <p class="board-card__summary">这里显示应进入官方全文、图像和实体接口的维度，不把“已拆解”说成“已找到”。</p>
    </header>
    <div class="queue-grid">${session.parsed.researchDimensions.map((dimension, index) => {
      const claim = session.claims.find((item) => item.researchDimension === dimension);
      if (!claim) return `<div class="queue-item queue-item--legacy"><span>${String(index + 1).padStart(2, "0")}</span><strong>${escapeHtml(dimension)}</strong><small>队列未完成</small></div>`;
      return `<div class="queue-item">
        <span>${String(index + 1).padStart(2, "0")}</span>
        <div class="queue-item__heading"><strong>${escapeHtml(dimension)}</strong><small>原子考据任务</small></div>
        <h4>${escapeHtml(claim.title)}</h4>
        <p>${escapeHtml(claim.reasoning)}</p>
        <dl><div><dt>查询</dt><dd>${escapeHtml(claim.query ?? "待生成")}</dd></div><div><dt>数据集</dt><dd>${escapeHtml(claim.suggestedDatasets?.join(" · ") ?? "待规划")}</dd></div></dl>
        ${evidenceButton(claim.id, "查看缺口与下一步")}
      </div>`;
    }).join("")}</div>
  </article>`;
}

function renderRelatedMedia(session: ResearchSession): string {
  if (!session.relatedMediaRefs.length) return "";
  const relatedClaim = session.claims.find((claim) => claim.id.includes("visual") || claim.id.includes("character"));
  if (!relatedClaim) return "";
  const assets = session.relatedMediaRefs.map((ref) => media.get(ref)).filter((asset): asset is MediaAsset => Boolean(asset));
  return `<article class="board-card board-card--related">
    <header class="board-card__header">
      <div><p class="eyebrow">近邻材料</p><h3>来源真实，适用范围受限</h3></div>
      <span class="index-mark">03</span>
      <p class="board-card__summary">这些馆藏材料用于检索启发；年份、人物身份或地点不完全一致时不会转成绿色定论。界面不内嵌图片，只保留原始资料入口。</p>
    </header>
    <div class="related-media-grid">${assets.map((asset) => renderMedia(asset, relatedClaim.id)).join("")}</div>
  </article>`;
}

function retrievalModeCopy(report: RetrievalReport | undefined): { label: string; title: string; detail: string; tone: string } {
  if (retrievalFailure) {
    return {
      label: "服务未连接",
      title: "服务端检索未连接，本地证据切片仍可用",
      detail: retrievalFailure,
      tone: "degraded",
    };
  }
  if (!report) {
    return {
      label: "尚未运行",
      title: "尚未执行官方数据检索计划",
      detail: "点击构建场景后，系统会先通过范围门禁，再决定是否调用官方接口。",
      tone: "idle",
    };
  }
  if (report.providerStatus === "not-run") {
    return {
      label: "超出范围",
      title: "范围门禁已阻止检索",
      detail: report.warnings[0] ?? "输入不在 1920–1949 上海 MVP 范围内。",
      tone: "blocked",
    };
  }
  if (report.providerStatus === "not-run-policy") {
    return {
      label: "已验证 · 未调用模型或接口",
      title: `${report.stats.planned} 项官方查询已规划，模型与检索接口明确未调用`,
      detail: "当前只运行已校核证据切片与确定性规则；馆藏图像不在界面内展示，只保留可回查的原始资料入口。",
      tone: "local",
    };
  }
  if (report.mode === "local-snapshot") {
    return {
      label: "本地快照",
      title: "查询计划已生成，官方接口尚未执行",
      detail: "当前服务器没有配置竞赛接口密钥；页面不会假装已经拿到实时馆藏结果。",
      tone: "local",
    };
  }
  if (report.mode === "live-public-linked-data") {
    return {
      label: "公开关联数据",
      title: `已取得 ${report.stats.candidates} 条官方道路候选`,
      detail: "公开道路本体已实时执行；需要竞赛密钥的报刊、图片与电影查询仍保持计划状态。",
      tone: "live",
    };
  }
  if (report.mode === "live-official-api") {
    return {
      label: "官方接口",
      title: `已检索 ${report.stats.candidates} 条候选史料`,
      detail: "候选材料已经按时间、地点、文本重合与可溯源性排序，但仍需人工判读。",
      tone: "live",
    };
  }
  return {
    label: "部分完成",
    title: "官方接口只完成了部分检索",
    detail: report.providerStatus === "unauthorized" ? "当前凭据被官方接口拒绝；没有把错误响应当成史料。" : "已保留成功结果，并明确标出失败的查询任务。",
    tone: "degraded",
  };
}

function renderSemanticExtraction(report: RetrievalReport | AuditRetrievalReport | undefined): string {
  if (!report) return "";
  const run = report.semanticExtraction;
  const copy = run.mode === "structured-ai"
    ? {
        label: `结构化模型 · ${run.model}`,
        title: `${run.addedFindingCount} 个新考据点进入橙色取证队列`,
        detail: run.notice,
        tone: "ai",
      }
    : run.mode === "ai-degraded-rule-fallback"
      ? {
          label: "模型不可用 · 规则回退",
          title: "模型没有产出可用线索，本轮明确回退到规则",
          detail: run.notice,
          tone: "degraded",
        }
      : run.mode === "not-run-scope-gate"
        ? {
            label: "未运行模型 · 超出范围",
            title: "范围门禁先于模型执行",
            detail: run.notice,
            tone: "blocked",
          }
        : run.mode === "not-run-execution-policy"
          ? {
              label: "验证切片 · 未运行模型",
              title: "已校核模式跳过结构化模型",
              detail: run.notice,
              tone: "rules",
            }
        : {
            label: "规则拆解",
            title: "未配置模型凭据，本轮不是模型拆解",
            detail: run.notice,
            tone: "rules",
          };
  const cues = run.cues.slice(0, 8).map((cue) => `<span><b>L${String(cue.line).padStart(2, "0")}</b><strong>${escapeHtml(cue.object)}</strong><em>${escapeHtml(cue.dimension)}</em></span>`).join("");
  return `<section class="semantic-run semantic-run--${copy.tone}" aria-label="语义拆解运行来源">
    <header><div><p class="eyebrow">拆解来源</p><h4>${escapeHtml(copy.title)}</h4><p>${escapeHtml(copy.detail)}</p></div><span>${escapeHtml(copy.label)}</span></header>
    <dl><div><dt>${run.inputLineCount}</dt><dd>输入行</dd></div><div><dt>${run.processedLineCount}</dt><dd>模型处理</dd></div><div><dt>${run.cues.length}</dt><dd>有效线索</dd></div><div><dt>${run.addedFindingCount}</dt><dd>新增橙色项</dd></div><div><dt>${run.duplicateCueCount}</dt><dd>规则已覆盖</dd></div><div><dt>${run.rejectedCueCount}</dt><dd>校验拒绝</dd></div></dl>
    ${cues ? `<div class="semantic-run__cues">${cues}</div>` : ""}
    <footer>模型只发现制作对象，不提供史实、来源或红绿结论。</footer>
  </section>`;
}

const dispositionLabels: Record<ReviewDisposition, string> = {
  supports: "支持主张",
  contradicts: "否定主张",
  "context-only": "仅作参考",
  rejected: "排除候选",
};

function findAdjudication(claimId: string, candidateId: string): CandidateAdjudication | undefined {
  const key = reviewKey(claimId, candidateId);
  return adjudications.find((record) => reviewKey(record.claimId, record.candidateId) === key);
}

function renderReviewAction(claimId: string, candidateId: string): string {
  const record = findAdjudication(claimId, candidateId);
  return `<button type="button" class="candidate-review-action ${record ? "candidate-review-action--done" : ""}" data-review-claim="${escapeHtml(claimId)}" data-review-candidate="${escapeHtml(candidateId)}">
    <span>${record ? "已判读" : "进入判读"}</span><strong>${record ? escapeHtml(dispositionLabels[record.disposition]) : "判读"}</strong>
  </button>`;
}

const publicationLabels: Record<PublicationReadiness, string> = {
  "citation-only": "仅引用",
  "review-required": "发布前核权",
  "license-cleared": "许可已核",
};

function reuseBoundary(entry: SourceRightsEntry, compact = false): string {
  const incomplete = entry.citationReadiness === "incomplete";
  const label = incomplete ? "署名不完整" : publicationLabels[entry.publicationReadiness];
  return `<div class="reuse-boundary reuse-boundary--${incomplete ? "incomplete" : entry.publicationReadiness} ${compact ? "reuse-boundary--compact" : ""}">
    <strong>${escapeHtml(label)}</strong>
    <span>${escapeHtml(entry.attributionLine)}</span>
    ${compact ? "" : `<p>${escapeHtml(entry.publicationNote)}</p><small>权利依据：${escapeHtml(entry.rightsEvidence)}</small>`}
  </div>`;
}

function renderCandidate(candidate: RetrievalCandidate, index: number, claimId?: string): string {
  const url = safeExternalUrl(candidate.uri);
  const record = claimId ? findAdjudication(claimId, candidate.id) : undefined;
  const reuse = assessCandidateReuse(candidate);
  return `<article class="retrieval-candidate retrieval-candidate--text">
    <header>
      <span>C-${String(index + 1).padStart(2, "0")}</span>
      <em>${record ? `人工判读 · ${escapeHtml(dispositionLabels[record.disposition])}` : "候选材料 · 未裁定"}</em>
      <strong>${candidate.score.total}</strong>
    </header>
    <p>${escapeHtml(candidate.datasetLabel)}${candidate.date ? ` · ${escapeHtml(candidate.date)}` : ""}</p>
    <h4>${escapeHtml(candidate.title)}</h4>
    <div class="retrieval-candidate__description">${escapeHtml(candidate.description)}</div>
    ${reuseBoundary(reuse, true)}
    <footer><span>时间 ${candidate.score.temporal} · 地点 ${candidate.score.place} · 词义 ${candidate.score.lexical} · 溯源 ${candidate.score.traceability}</span>${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noreferrer">原始资料</a>` : "<small>无可打开地址</small>"}</footer>
    ${claimId ? renderReviewAction(claimId, candidate.id) : ""}
  </article>`;
}

function renderRetrievalRun(report: RetrievalReport | undefined): string {
  const mode = retrievalModeCopy(report);
  const stats = report?.stats ?? { planned: 0, executed: 0, succeeded: 0, empty: 0, failed: 0, cacheHits: 0, candidates: 0 };
  const taskRows = report?.queryPlan.slice(0, 12).map((task) => `<div class="retrieval-task retrieval-task--${task.state}">
    <span>${escapeHtml(task.dataset.toUpperCase())}</span><strong>${escapeHtml(task.reason)}</strong><em>${escapeHtml(task.state.toUpperCase())}${task.resultCount ? ` · ${task.resultCount}` : ""}</em>
  </div>`).join("") ?? "";
  const candidateRows = report?.candidates.slice(0, 6).map((candidate, index) => renderCandidate(candidate, index)).join("") ?? "";
  const candidateMap = new Map(report?.candidates.map((candidate) => [candidate.id, candidate]) ?? []);
  const packetRows = report?.evidencePackets.map((packet) => {
    const currentClaim = findClaim(packet.claimId);
    const linked = packet.candidateLinks
      .map((link) => candidateMap.get(link.candidateId))
      .filter((candidate): candidate is RetrievalCandidate => Boolean(candidate));
    const reviewed = linked.filter((candidate) => Boolean(findAdjudication(packet.claimId, candidate.id))).length;
    return `<article class="evidence-packet evidence-packet--${packet.reviewState}">
      <button type="button" class="evidence-packet__claim" data-evidence="${escapeHtml(packet.claimId)}">
        ${statusChip(currentClaim?.status ?? packet.adjudicatedStatus, true)}
        <span><strong>${escapeHtml(packet.claimTitle)}</strong><small>${packet.localSourceRefs.length} 本地来源 · ${linked.length} 候选关联 · ${reviewed} 已判读</small></span>
        <em>${escapeHtml(linked.length ? `${linked.length - reviewed} 待判读` : packet.reviewState === "local-sources-linked" ? "已挂来源" : "待检索")}</em>
      </button>
      ${linked.length ? `<div class="evidence-packet__reviews">${linked.slice(0, 4).map((candidate) => `<div><span>${escapeHtml(candidate.title)}</span>${renderReviewAction(packet.claimId, candidate.id)}</div>`).join("")}</div>` : ""}
    </article>`;
  }).join("") ?? "";
  return `<article class="board-card board-card--retrieval retrieval-run--${mode.tone}">
    <header class="retrieval-run__header">
      <div><p class="eyebrow">检索运行</p><h3>${escapeHtml(mode.title)}</h3><p>${escapeHtml(mode.detail)}</p></div>
      <span class="retrieval-mode">${escapeHtml(mode.label)}</span>
    </header>
    ${renderSemanticExtraction(report)}
    <dl class="retrieval-stats">
      <div><dt>${stats.planned}</dt><dd>计划</dd></div>
      <div><dt>${stats.executed}</dt><dd>执行</dd></div>
      <div><dt>${stats.succeeded}</dt><dd>成功</dd></div>
      <div><dt>${stats.cacheHits}</dt><dd>快照</dd></div>
      <div><dt>${stats.candidates}</dt><dd>候选</dd></div>
      <div><dt>${stats.failed}</dt><dd>失败</dd></div>
    </dl>
    ${taskRows ? `<div class="retrieval-section"><div class="retrieval-section__label"><strong>查询计划</strong><span>密钥不进入浏览器与导出</span></div><div class="retrieval-tasks">${taskRows}</div></div>` : ""}
    ${candidateRows ? `<div class="retrieval-section"><div class="retrieval-section__label"><strong>候选排序</strong><span>检索排序不等于历史裁定</span></div><div class="retrieval-candidates">${candidateRows}</div></div>` : ""}
    ${packetRows ? `<div class="retrieval-section"><div class="retrieval-section__label"><strong>主张证据包</strong><span>候选只挂接，不自动改色</span></div><div class="evidence-packets">${packetRows}</div></div>` : ""}
    ${report?.warnings.length ? `<div class="retrieval-warnings">${report.warnings.map((warning) => `<p>${escapeHtml(warning)}</p>`).join("")}</div>` : ""}
    <p class="retrieval-notice">${escapeHtml(report?.adjudicationNotice ?? "检索结果只提供候选材料；经过原始资料判读与推理链记录后，才能写入绿/橙/红主张账本。")}</p>
  </article>`;
}

function renderSceneBoard(session: ResearchSession): string {
  const counts = statusCounts(session.claims);
  const meta = `${session.parsed.year ?? "年份待定"} · ${session.parsed.location} · ${session.parsed.season} · ${session.parsed.timeOfDay}`;
  const retrievalBody = renderRetrievalRun(currentRetrieval);
  const curatedBody = `${retrievalBody}${data.groups.map(renderGroupCard).join("")}${renderCoverageCard(session)}${renderAuditCard(session)}${renderProductionHandoff(session)}`;
  const dynamicBody = `${retrievalBody}${renderScopeCard(session)}${renderResearchQueue(session)}${renderClaimLedger(session)}${renderRelatedMedia(session)}${renderCoverageCard(session)}${renderAuditCard(session)}${renderProductionHandoff(session)}`;

  return `<section class="scene-board ${sceneEditing ? "scene-board--stale" : ""}" id="scene-board" aria-labelledby="scene-board-title">
    <header class="scene-board__masthead">
      <div class="scene-board__title-block">
        <p class="eyebrow">场景板 · ${isCuratedSession(session) ? "ZJ-1934-001" : "动态工作单"}</p>
        <h2 id="scene-board-title">${escapeHtml(sceneTitle(session))}</h2>
        <p>${escapeHtml(meta)}</p>
      </div>
      <div class="scene-board__score" aria-label="考据判断汇总">
        <span><strong>${counts.supported}</strong> 支持</span>
        <span><strong>${counts.verify}</strong> 待核</span>
        <span><strong>${counts.anachronism}</strong> 穿帮</span>
      </div>
      <button type="button" class="secondary-action" id="export-brief">
        预览或导出简报
      </button>
      ${sceneEditing ? '<div class="stale-ribbon">当前为上次构建结果 · 草稿尚未运行</div>' : ""}
    </header>
    <div class="board-grid">${isCuratedSession(session) ? curatedBody : dynamicBody}</div>
  </section>`;
}

function renderParser(session: ResearchSession): string {
  const { parsed } = session;
  const sourceCount = referencedSources(session.claims).length;
  return `<section class="scene-parser">
    <header class="panel-heading">
      <div>
        <p class="eyebrow">场景拆解 · ${currentRetrieval?.semanticExtraction.mode === "structured-ai" ? "结构化 AI" : "确定性规则"}</p>
        <h1 id="parser-title">${escapeHtml(sceneLabel(session))}</h1>
      </div>
      <span class="parser-confidence" id="parser-confidence">解析置信 · ${parsed.confidence}%</span>
    </header>
    <div class="parser-grid" id="parser-grid">
      <div class="parser-field"><span>人物</span><p id="parser-character">${escapeHtml(parsed.character.join(" · ") || "未识别")}</p></div>
      <div class="parser-field"><span>时间</span><p id="parser-time">${escapeHtml(`${parsed.year ?? "年份待定"} · ${parsed.season} · ${parsed.timeOfDay}`)}</p></div>
      <div class="parser-field"><span>地点</span><p id="parser-location">${escapeHtml(parsed.route.join(" 至 ") || parsed.location)}</p></div>
      <div class="parser-field parser-field--wide"><span>需要考据</span><p class="dimension-list" id="parser-dimensions">${parsed.researchDimensions.map((item) => `<em>${escapeHtml(item)}</em>`).join("")}</p></div>
    </div>
    <div class="scope-preview scope-preview--${parsed.scope.label}" id="scope-preview">
      <strong>${parsed.scope.eligible ? "范围符合" : parsed.scope.label === "outside-scope" ? "超出范围" : "信息不足"}</strong>
      <span>${escapeHtml(parsed.scope.message)}</span>
    </div>
    <div id="scene-revision-impact">${sceneEditing ? renderRevisionImpact(currentSession.parsed.rawText, currentDraft, adjudications.length) : ""}</div>
    <div class="parser-actions">
      <p id="parser-summary"><strong>${session.claims.length} 个判断</strong> · ${sourceCount} 个命中来源 · ${statusCounts(session.claims).anachronism} 个时代冲突</p>
      <button class="build-action" id="build-scene" type="button" ${currentDraft.trim() ? "" : "disabled"}>
        <span class="build-action__copy"><strong>${adjudications.length ? `${sceneBuilt ? "重新构建" : "构建场景"}并归档 ${adjudications.length} 条判读` : sceneBuilt ? "重新构建场景" : "构建场景"}</strong></span>
      </button>
    </div>
  </section>`;
}

function renderResearchView(): string {
  const parserSession = sceneEditing ? createResearchSession(currentDraft, data) : currentSession;
  const scriptMeta = `${parserSession.parsed.season} · ${parserSession.parsed.year ?? "年份待定"}`;
  return `<section class="view ${activeMode === "research" ? "view--active" : ""}" data-view="research">
    <div class="workbench-grid">
      <aside class="script-panel">
        <header class="panel-heading">
          <div>
            <p class="eyebrow">场景输入</p>
            <h2>${sceneEditing ? "编辑场景描述" : "考据标记预览"}</h2>
          </div>
          <span class="autosave autosave--${sceneEditing ? "draft" : "saved"}">${sceneEditing ? "草稿未构建" : "当前会话"}</span>
        </header>
        <div class="script-sheet ${sceneEditing ? "script-sheet--editing" : ""}" data-year="${parserSession.parsed.year ?? "年份待定"}" aria-label="剧本输入与考据标记">
          <div class="script-sheet__meta" id="script-draft-meta"><span>${escapeHtml(scriptMeta)}</span><span>${escapeHtml(parserSession.parsed.location)}</span></div>
          ${sceneEditing
            ? `<textarea id="scene-input" aria-label="输入剧本或场景描述" spellcheck="false">${escapeHtml(currentDraft)}</textarea>`
            : `<div id="script-analysis">${renderScriptAnalysis(currentSession)}</div>`}
          <div class="script-sheet__note">${sceneEditing ? "输入会先经过范围门禁；点击 BUILD SCENE 才会更新场景板。" : currentSession.parsed.scope.message}</div>
        </div>
        <footer class="script-panel__footer">
          <div class="legend-mini">${statusChip("supported", true)}${statusChip("verify", true)}${statusChip("anachronism", true)}</div>
          <button class="edit-scene-action" id="edit-scene" type="button">${sceneEditing ? "取消编辑" : "编辑或替换场景"}</button>
          <span>${currentSession.audit.length} 处已标记</span>
        </footer>
      </aside>
      <main class="research-canvas">
        ${renderParser(parserSession)}
        ${renderSceneBoard(currentSession)}
      </main>
    </div>
  </section>`;
}

function renderPropResult(claim: Claim, query: string): string {
  return `<article class="verdict verdict--${claim.status}">
    <div class="verdict__rail"><strong>${statusMeta[claim.status].label}</strong></div>
    <div class="verdict__body">
      <p class="eyebrow">核验对象 · ${escapeHtml(query)}</p>
      <h2>${escapeHtml(claim.title)}</h2>
      <p class="verdict__lead">${escapeHtml(claim.text)}</p>
      <div class="verdict__logic">
        <div><span>判断链</span><p>${escapeHtml(claim.reasoning)}</p></div>
        <div><span>证据覆盖</span><p>${escapeHtml(claim.coverage)}</p></div>
        <div><span>创作建议</span><p>${escapeHtml(claim.caveat)}</p></div>
      </div>
      ${evidenceButton(claim.id, claim.sourceRefs.length ? `查看 ${claim.sourceRefs.length} 项证据` : "查看检索缺口")}
    </div>
  </article>`;
}

function propRetrievalCopy(report: PropRetrievalReport | undefined, failure: string | undefined): { label: string; title: string; detail: string; tone: string } {
  if (failure) return { label: "服务未连接", title: "专项检索未连接", detail: failure, tone: "degraded" };
  if (!report) return { label: "尚未运行", title: "道具专项检索尚未运行", detail: "点击核验道具后，系统才会生成对应的官方数据查询计划。", tone: "idle" };
  if (report.providerStatus === "not-run") return { label: "超出范围", title: "范围门禁已阻止道具检索", detail: report.warnings[0] ?? report.parsedScene.scope.message, tone: "blocked" };
  if (report.providerStatus === "not-run-policy") return { label: "已验证 · 未调用模型或接口", title: `${report.stats.planned} 项道具查询已规划，模型与检索接口明确未调用`, detail: "本轮保留本地判断、原子查询计划与证据缺口；不会把零检索写成零命中。", tone: "local" };
  if (report.mode === "local-snapshot") return { label: "本地快照", title: `${report.stats.planned} 项专项查询已规划，官方接口未执行`, detail: "未配置竞赛接口密钥；本地规则判断与官方检索状态分开显示。", tone: "local" };
  if (report.mode === "live-public-linked-data") return { label: "公开关联数据", title: `${report.stats.candidates} 条官方道路候选等待判读`, detail: "公开道路本体已执行；需要密钥的报刊、图片等任务仍明确保持未执行。", tone: "live" };
  if (report.mode === "live-official-api") return { label: "官方接口", title: `${report.stats.candidates} 条候选材料等待判读`, detail: "候选只进入证据包，不会自动把道具判为可用或穿帮。", tone: "live" };
  return { label: "部分完成", title: "道具专项检索只完成了一部分", detail: report.providerStatus === "unauthorized" ? "官方接口拒绝了当前凭据。" : "成功结果已保留，失败任务已明确标出。", tone: "degraded" };
}

function renderPropRetrieval(report: PropRetrievalReport | undefined, failure: string | undefined): string {
  let copy = propRetrievalCopy(report, failure);
  const stats = report?.stats ?? { planned: 0, executed: 0, succeeded: 0, empty: 0, failed: 0, cacheHits: 0, candidates: 0 };
  const packet = report?.evidencePackets[0];
  const candidateMap = new Map(report?.candidates.map((candidate) => [candidate.id, candidate]) ?? []);
  const linkedCandidates = packet?.candidateLinks
    .map((link) => ({ link, candidate: candidateMap.get(link.candidateId) }))
    .filter((item): item is { link: NonNullable<typeof packet>["candidateLinks"][number]; candidate: RetrievalCandidate } => Boolean(item.candidate))
    ?? [];
  const reviewedCount = linkedCandidates.filter(({ candidate }) => Boolean(packet && findAdjudication(packet.claimId, candidate.id))).length;
  const pendingCount = linkedCandidates.length - reviewedCount;
  const packetLabel = linkedCandidates.length
    ? (pendingCount ? `${pendingCount} 条候选待判读 · ${reviewedCount} 已完成` : `${reviewedCount} 条候选已完成人工判读`)
    : packet?.reviewState === "local-sources-linked"
      ? "已关联本地校核来源"
      : "等待可核验材料";
  if (report && linkedCandidates.length && (report.mode === "live-public-linked-data" || report.mode === "live-official-api" || report.mode === "live-provider-degraded")) {
    copy = {
      ...copy,
      title: pendingCount ? `${pendingCount} 条关联候选等待判读` : `${reviewedCount} 条关联候选已完成判读`,
      detail: pendingCount ? `${reviewedCount} 条已记录人工结论；未判读候选仍不会改变当前主张。` : "每条关联候选均已有人工结论；原始检索记录仍保持未裁定字段。",
    };
  }
  const taskRows = report?.queryPlan.map((task) => `<div class="prop-run__task prop-run__task--${task.state}">
    <span>${escapeHtml(task.dataset.toUpperCase())}</span><strong>${escapeHtml(task.reason)}</strong><em>${escapeHtml(task.state.toUpperCase())}${task.resultCount ? ` · ${task.resultCount}` : ""}</em>
  </div>`).join("") ?? "";
  return `<section class="prop-run prop-run--${copy.tone}" aria-label="道具专项检索运行">
    <header class="prop-run__header">
      <div><p class="eyebrow">专项取证</p><h3>${escapeHtml(copy.title)}</h3><p>${escapeHtml(copy.detail)}</p></div>
      <span>${escapeHtml(copy.label)}</span>
    </header>
    <dl class="prop-run__stats">
      <div><dt>${stats.planned}</dt><dd>计划</dd></div><div><dt>${stats.executed}</dt><dd>执行</dd></div><div><dt>${stats.candidates}</dt><dd>候选</dd></div><div><dt>${stats.failed}</dt><dd>失败</dd></div>
    </dl>
    ${taskRows ? `<div class="prop-run__plan"><strong>查询计划</strong>${taskRows}</div>` : ""}
    <div class="prop-run__packet prop-run__packet--${packet?.reviewState ?? "retrieval-needed"}">
      <div><span>主张证据包</span><strong>${escapeHtml(packetLabel)}</strong></div>
      <p>${escapeHtml(packet?.guardrail ?? "当前还没有新的候选材料；本地判断不会被包装成实时检索结论。")}</p>
    </div>
    ${linkedCandidates.length ? `<div class="prop-run__candidates"><div class="prop-run__section-label"><strong>关联候选</strong><span>关联不等于采信</span></div>${linkedCandidates.map(({ link, candidate }, index) => `<div class="prop-candidate-link"><div><strong>关联度 ${link.affinityScore}</strong><span>${escapeHtml(link.signals.join(" · "))}</span></div>${renderCandidate(candidate, index, packet?.claimId)}</div>`).join("")}</div>` : ""}
    ${report?.warnings.length ? `<div class="prop-run__warnings">${report.warnings.map((warning) => `<p>${escapeHtml(warning)}</p>`).join("")}</div>` : ""}
    <footer>${escapeHtml(report?.adjudicationNotice ?? "候选史料必须打开原文核对；未完成判读前，不改变当前结论。")}</footer>
  </section>`;
}

function renderPropWorkspaceResult(): string {
  return `${renderPropResult(propState.result, propState.query)}${renderPropRetrieval(propState.report, propState.failure)}`;
}

function renderPropView(): string {
  return `<section class="view ${activeMode === "prop" ? "view--active" : ""}" data-view="prop">
    <div class="tool-layout">
      <div class="tool-intro">
        <p class="eyebrow">道具核验</p>
        <h1>这个东西，当时当地能出现吗？</h1>
        <p>不是查“什么时候发明”，而是核对年代、地域、身份、流通与具体历史情境。</p>
        <div class="prop-presets" aria-label="道具核验示例">
          <button type="button" data-prop-preset="尼龙丝袜">尼龙丝袜</button>
          <button type="button" data-prop-preset="大光明咖啡馆">大光明咖啡馆</button>
          <button type="button" data-prop-preset="霞飞路电车站">霞飞路电车站</button>
          <button type="button" data-prop-preset="搪瓷保温杯">未知对象测试</button>
        </div>
      </div>
      <div class="prop-workspace">
        <div class="prop-search">
          <label for="prop-query">物件、品牌、车型或场所</label>
          <input id="prop-query" value="${escapeHtml(propState.query)}" autocomplete="off" />
          <div class="prop-context prop-context--editable">
            <label>年份<input id="prop-year" type="number" min="1800" max="2099" value="${propState.context.year ?? ""}" /></label>
            <label>地点<input id="prop-location" value="${escapeHtml(propState.context.location)}" /></label>
            <label>身份<input id="prop-identity" value="${escapeHtml(propState.context.identity)}" /></label>
          </div>
          <button id="check-prop" type="button">开始核验</button>
          <p class="engine-disclosure">${escapeHtml(propState.report?.mode === "live-official-api" ? "官方接口结果 · 候选需要人工判读" : propState.report?.mode === "live-public-linked-data" ? "公开关联数据 · 候选需要人工判读" : "本地验证切片 · 未命中会返回橙色，不会猜测")}</p>
        </div>
        <div id="prop-result" class="prop-result">${renderPropWorkspaceResult()}</div>
      </div>
    </div>
  </section>`;
}

function auditRetrievalCopy(report: AuditRetrievalReport | undefined, failure: string | undefined): { label: string; title: string; detail: string; tone: string } {
  if (failure) return { label: "服务未连接", title: "剧本专项检索未连接", detail: failure, tone: "degraded" };
  if (!report) return { label: "尚未运行", title: "逐项取证尚未运行", detail: "运行后，每个已抽取考据点会获得独立官方数据查询组与证据包。", tone: "idle" };
  if (report.providerStatus === "not-run") return { label: "未执行", title: report.parsedScene.scope.eligible ? "没有可安全检索的独立对象" : "范围门禁已阻止剧本检索", detail: report.warnings[0] ?? report.parsedScene.scope.message, tone: "blocked" };
  if (report.providerStatus === "not-run-policy") return { label: "已验证 · 未调用模型或接口", title: `${report.findingRuns.length} 个考据点 · ${report.stats.planned} 项查询已规划`, detail: "结构化模型与官方检索接口均明确未调用；逐项计划、行号与橙色缺口仍完整保留。", tone: "local" };
  if (report.mode === "local-snapshot") return { label: "本地快照", title: `${report.findingRuns.length} 个考据点 · ${report.stats.planned} 项查询已规划`, detail: "未配置竞赛接口密钥；当前只展示逐项查询计划，没有伪装成实时馆藏命中。", tone: "local" };
  if (report.mode === "live-public-linked-data") return { label: "公开关联数据", title: `${report.stats.candidates} 条官方道路候选进入待判读队列`, detail: "公开道路本体已执行；需要密钥的逐条报刊与图像任务仍保持计划状态。", tone: "live" };
  if (report.mode === "live-official-api") return { label: "官方接口", title: `${report.stats.candidates} 条候选材料进入待判读队列`, detail: "候选已关联到原子主张，但不会自动改变本地红、橙、绿裁定。", tone: "live" };
  return { label: "部分完成", title: "剧本专项检索只完成了一部分", detail: report.providerStatus === "unauthorized" ? "官方接口拒绝了当前凭据。" : "成功结果已保留，失败查询已逐项标出。", tone: "degraded" };
}

function renderAuditRetrieval(report: AuditRetrievalReport | undefined, failure: string | undefined): string {
  let copy = auditRetrievalCopy(report, failure);
  const stats = report?.stats ?? { planned: 0, executed: 0, succeeded: 0, empty: 0, failed: 0, cacheHits: 0, candidates: 0 };
  const packetMap = new Map(report?.evidencePackets.map((packet) => [packet.claimId, packet]) ?? []);
  const candidateMap = new Map(report?.candidates.map((candidate) => [candidate.id, candidate]) ?? []);
  const taskMap = new Map(report?.queryPlan.map((task) => [task.id, task]) ?? []);
  const linkedReviewKeys = report?.evidencePackets.flatMap((packet) => packet.candidateLinks.map((link) => ({ claimId: packet.claimId, candidateId: link.candidateId }))) ?? [];
  const reviewedLinkCount = linkedReviewKeys.filter(({ claimId, candidateId }) => Boolean(findAdjudication(claimId, candidateId))).length;
  const pendingLinkCount = linkedReviewKeys.length - reviewedLinkCount;
  if (report && linkedReviewKeys.length && (report.mode === "live-public-linked-data" || report.mode === "live-official-api" || report.mode === "live-provider-degraded")) {
    copy = {
      ...copy,
      title: pendingLinkCount ? `${pendingLinkCount} 条关联候选等待判读 · ${reviewedLinkCount} 已完成` : `${reviewedLinkCount} 条关联候选已完成判读`,
      detail: pendingLinkCount ? "未判读候选继续保持检索阶段，不改变剧本审计颜色。" : "每条关联候选均留下人工结论；原始检索候选仍未被改写成史实。",
    };
  }
  const findingRows = report?.findingRuns.map((run) => {
    const finding = currentSession.audit.find((item) => item.id === run.findingId);
    const packet = packetMap.get(run.claimId);
    const linked = packet?.candidateLinks
      .map((link) => ({ link, candidate: candidateMap.get(link.candidateId) }))
      .filter((item): item is { link: NonNullable<typeof packet>["candidateLinks"][number]; candidate: RetrievalCandidate } => Boolean(item.candidate))
      ?? [];
    const tasks = run.queryTaskIds.map((id) => taskMap.get(id)).filter((item): item is NonNullable<typeof item> => Boolean(item));
    const reviewed = linked.filter(({ candidate }) => Boolean(findAdjudication(run.claimId, candidate.id))).length;
    const pending = linked.length - reviewed;
    const stateLabel = linked.length
      ? (pending ? `${pending} 待判读 · ${reviewed} 已完成` : `${reviewed} 已判读`)
      : packet?.reviewState === "local-sources-linked" ? "已有本地来源" : "等待取证";
    return `<article class="audit-run__finding audit-run__finding--${finding?.status ?? "verify"}">
      <header><span>L${String(run.line).padStart(2, "0")}</span>${finding ? statusChip(finding.status, true) : ""}<strong>${escapeHtml(run.token)}</strong><em>${escapeHtml(stateLabel)}</em></header>
      <div class="audit-run__task-strip">${tasks.map((task) => `<span class="audit-run__task audit-run__task--${task.state}">${escapeHtml(task.dataset.toUpperCase())} · ${escapeHtml(task.state.toUpperCase())}</span>`).join("")}</div>
      <p>${escapeHtml(packet?.guardrail ?? "当前还没有可关联材料；不把零命中解释为历史上不存在。")}</p>
      <footer><span>${tasks.length} 项查询 · ${packet?.localSourceRefs.length ?? 0} 本地来源 · ${linked.length} 候选</span>${evidenceButton(run.claimId, packet?.localSourceRefs.length ? "打开判断链" : "查看检索缺口")}</footer>
      ${linked.length ? `<div class="audit-run__linked">${linked.slice(0, 2).map(({ link, candidate }, index) => `<div class="audit-run__candidate"><div><strong>关联度 ${link.affinityScore}</strong><span>${escapeHtml(link.signals.join(" · "))}</span></div>${renderCandidate(candidate, index, run.claimId)}</div>`).join("")}</div>` : ""}
    </article>`;
  }).join("") ?? "";
  return `<section class="audit-run audit-run--${copy.tone}" aria-label="剧本专项检索运行">
    <header class="audit-run__header"><div><p class="eyebrow">逐项取证</p><h2>${escapeHtml(copy.title)}</h2><p>${escapeHtml(copy.detail)}</p></div><span>${escapeHtml(copy.label)}</span></header>
    ${renderSemanticExtraction(report)}
    <dl class="audit-run__stats"><div><dt>${report?.localSession.audit.length ?? 0}</dt><dd>考据点</dd></div><div><dt>${stats.planned}</dt><dd>计划</dd></div><div><dt>${stats.executed}</dt><dd>执行</dd></div><div><dt>${stats.candidates}</dt><dd>候选</dd></div><div><dt>${stats.failed}</dt><dd>失败</dd></div></dl>
    ${findingRows ? `<div class="audit-run__findings">${findingRows}</div>` : `<div class="audit-run__empty"><strong>没有可运行的考据点</strong><p>没有执行官方查询；请先确认年份、上海地点与可独立核验的对象。</p></div>`}
    ${report?.warnings.length ? `<div class="audit-run__warnings">${report.warnings.map((warning) => `<p>${escapeHtml(warning)}</p>`).join("")}</div>` : ""}
    <footer>${escapeHtml(report?.adjudicationNotice ?? "剧本抽取、候选召回与历史裁定是三个不同阶段；只有完成原文判读后才能改变结论。")}</footer>
  </section>`;
}

function renderAuditView(): string {
  const counts = countStatuses(currentSession.audit);
  const markerCoverage = computeAuditMarkerCoverage(currentSession.parsed.lines, currentSession.audit);
  const unmarkedLines = markerCoverage.unmarkedLineNumbers.map((line) => `L${String(line).padStart(2, "0")}`).join(" · ");
  const draftLines = auditState.draft.trim() ? auditState.draft.trim().split(/\n+/).length : 0;
  const disclosure = auditState.dirty
    ? "输入已修改；下方判断仍属于上一次运行，点击运行剧本审计后才会更新。"
    : currentSession.parsed.scope.eligible
      ? "当前数字只代表保守抽取与已校核规则命中，不代表整页剧本已无遗漏。"
      : currentSession.parsed.scope.message;
  return `<section class="view ${activeMode === "audit" ? "view--active" : ""}" data-view="audit">
    <div class="audit-workspace">
      <section class="audit-intake">
        <header><div><p class="eyebrow">剧本输入</p><h2>粘贴一页，或导入 Final Draft。</h2></div><span class="audit-intake__state audit-intake__state--${auditState.dirty ? "dirty" : "ready"}">${auditState.dirty ? "草稿未运行" : "当前会话"}</span></header>
        <textarea id="audit-input" aria-label="粘贴需要审计的剧本文本" spellcheck="false">${escapeHtml(auditState.draft)}</textarea>
        <div id="audit-revision-impact">${renderRevisionImpact(currentSession.parsed.rawText, auditState.draft, adjudications.length)}</div>
        <div class="audit-intake__actions">
          <label class="audit-file-action" for="audit-file">导入 .fdx / .fountain / 文本<input id="audit-file" type="file" accept=".fdx,.txt,.md,.markdown,.fountain,application/xml,text/xml,text/plain,text/markdown" /></label>
          <button type="button" class="audit-demo-action" id="audit-demo">载入演示剧本</button>
          <span id="audit-draft-meta">${escapeHtml(auditState.fileName ?? "粘贴输入")} · ${draftLines} 行 · ${auditState.draft.length} 字</span>
          <button type="button" class="audit-run-action" id="run-script-audit" ${auditState.draft.trim() ? "" : "disabled"}><strong>${adjudications.length ? `运行并归档 ${adjudications.length} 条判读` : "运行剧本审计"}</strong></button>
        </div>
        <p class="audit-intake__note">支持 Final Draft XML（.fdx）、UTF-8 纯文本、Markdown 与 Fountain；FDX 只提取剧本 Content 段落，原文件在浏览器本地解析。</p>
      </section>
      <header class="audit-hero">
        <div>
          <p class="eyebrow">剧本审计</p>
          <h1>${currentSession.parsed.lines.length} 行剧本，定位 ${currentSession.audit.length} 个可回查考据点。</h1>
          <p class="audit-hero__disclosure" id="audit-current-disclosure">${escapeHtml(disclosure)}</p>
        </div>
        <div class="audit-hero__metrics">
          <div class="audit-hero__score"><strong>${String(counts.anachronism).padStart(2, "0")}</strong><span>时代错误</span><strong>${String(counts.verify).padStart(2, "0")}</strong><span>需要核实</span></div>
          <div class="audit-hero__coverage"><strong>${markerCoverage.linesWithMarkers}/${markerCoverage.totalLines}</strong><span>行含机器标记</span></div>
        </div>
      </header>
      <div class="audit-document">
        <div class="audit-document__script">
          <div class="document-label">${isCuratedSession(currentSession) ? "ZJ-1934-001 · 已校核切片" : "动态会话 · 本地切片"}</div>
          ${renderScriptAnalysis(currentSession)}
        </div>
        <aside class="audit-document__findings">
          <header><div><p>自动审计报告</p><strong>${currentSession.audit.length} 个考据点 · ${markerCoverage.linesWithMarkers}/${markerCoverage.totalLines} 行已标记</strong></div></header>
          <div class="audit-marker-note"><strong>${unmarkedLines ? `未标记 ${unmarkedLines}` : "所有输入行均含机器标记"}</strong><span>机器未标记不等于无风险，仍需人工扫描。</span></div>
          ${currentSession.audit.length
            ? currentSession.audit.map((finding) => renderAuditFinding(finding)).join("")
            : `<div class="audit-empty"><strong>没有规则命中</strong><p>没有命中当前本地规则；这不是“零穿帮”证明。</p></div>`}
        </aside>
      </div>
      <div id="audit-run-region">${renderAuditRetrieval(auditState.dirty ? undefined : auditState.report, auditState.failure)}</div>
    </div>
  </section>`;
}

function activeRetrievalMode(): string | undefined {
  if (activeMode === "prop") return propState.report?.mode;
  if (activeMode === "audit") return auditState.dirty ? undefined : auditState.report?.mode;
  return currentRetrieval?.mode;
}

function engineStatusLabel(): string {
  const mode = activeRetrievalMode();
  if (!mode) return executionPolicy === "verified-local-only" ? "下一次运行使用验证切片" : "下一次运行使用官方实时数据";
  return mode === "live-official-api" ? "官方接口" : mode === "live-public-linked-data" ? "公开关联数据" : mode === "live-provider-degraded" ? "实时运行不完整" : "本地验证切片";
}

function collectWorkspaceState(): WorkspaceState {
  const adjudicationSources = adjudications
    .map((record) => record.sourceRef ? sources.get(record.sourceRef) : undefined)
    .filter((source): source is Source => Boolean(source));
  return {
    activeMode: activeMode as WorkspaceState["activeMode"],
    executionPolicy,
    currentDraft,
    currentSession,
    sceneEditing,
    sceneBuilt,
    sceneRetrieval: currentRetrieval && currentRetrieval !== auditState.report ? currentRetrieval : undefined,
    prop: {
      query: propState.query,
      context: { ...propState.context },
      result: propState.result,
      report: propState.report,
    },
    audit: {
      draft: auditState.draft,
      report: auditState.report,
      fileName: auditState.fileName,
      dirty: auditState.dirty,
    },
    adjudications,
    adjudicationSources,
    reviewArchive,
  };
}

function restoreSourceRegistry(extraSources: Source[] = []): void {
  sources.clear();
  for (const source of data.sources) sources.set(source.id, source);
  for (const source of extraSources) sources.set(source.id, source);
}

function applyWorkspaceSnapshot(snapshot: WorkspaceSnapshot): void {
  const state = snapshot.state;
  activeMode = "research";
  executionPolicy = "live-official";
  currentDraft = state.currentDraft;
  currentSession = state.currentSession;
  sceneEditing = state.sceneEditing;
  sceneBuilt = state.sceneBuilt;
  currentRetrieval = state.audit.report ?? state.sceneRetrieval;
  retrievalFailure = undefined;
  propState = {
    query: state.prop.query,
    context: { ...state.prop.context },
    result: state.prop.result,
    report: state.prop.report,
  };
  auditState = {
    draft: state.audit.draft,
    report: state.audit.report,
    fileName: state.audit.fileName,
    dirty: state.audit.dirty,
  };
  adjudications = [...state.adjudications];
  reviewArchive = [...state.reviewArchive];
  reviewState = undefined;
  reviewArchiveOpen = false;
  resetVisualStudios();
  restoreSourceRegistry(state.adjudicationSources);
  runtimeClaims = new Map(currentSession.claims.map((claim) => [claim.id, claim]));
  runtimeClaims.set(propState.result.id, propState.result);
  workspaceRevision = snapshot.revision;
  workspaceSavedAt = snapshot.savedAt;
  workspaceSceneFingerprint = snapshot.sceneFingerprint;
}

function resetWorkspaceState(): void {
  currentDraft = curatedText;
  currentSession = createResearchSession(curatedText, data);
  runtimeClaims = new Map(currentSession.claims.map((claim) => [claim.id, claim]));
  sceneEditing = false;
  sceneBuilt = false;
  activeMode = "research";
  executionPolicy = "live-official";
  currentRetrieval = undefined;
  retrievalFailure = undefined;
  adjudications = [];
  reviewArchive = [];
  reviewState = undefined;
  propState = {
    query: "尼龙丝袜",
    context: { year: 1934, location: "上海", identity: "女学生" },
    result: evaluateProp("尼龙丝袜", { year: 1934, location: "上海", identity: "女学生" }, data),
  };
  auditState = { draft: curatedText, dirty: false };
  resetVisualStudios();
  runtimeClaims.set(propState.result.id, propState.result);
  restoreSourceRegistry();
  workspaceRevision = null;
  workspaceSavedAt = undefined;
  workspaceSceneFingerprint = sceneFingerprint({ currentSession });
}

function workspaceStatusCopy(): { label: string; detail: string } {
  if (workspaceStatus === "loading") return { label: "判读账本", detail: "正在恢复" };
  if (workspaceStatus === "saving") return { label: "判读账本", detail: "保存中" };
  if (workspaceStatus === "dirty") return { label: "判读账本", detail: "有未保存修改" };
  if (workspaceStatus === "conflict") return { label: "判读账本", detail: "版本冲突 · 未覆盖" };
  if (workspaceStatus === "incompatible") return { label: "判读账本", detail: "规则已更新 · 请重置" };
  if (workspaceStatus === "error") return { label: "判读账本", detail: "保存异常 · 可重试" };
  const time = workspaceSavedAt
    ? new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date(workspaceSavedAt))
    : "刚刚";
  return { label: "判读账本", detail: `已保存 R${workspaceRevision ?? 0} · ${time}` };
}

function renderWorkspaceLedger(): string {
  const copy = workspaceStatusCopy();
  const historyCount = archivedReviewCount(reviewArchive);
  return `<div class="workspace-ledger workspace-ledger--${workspaceStatus}" id="workspace-ledger" title="场景指纹 ${escapeHtml(workspaceSceneFingerprint)}">
    <span><strong>${escapeHtml(copy.label)}</strong><em id="workspace-status-copy">${escapeHtml(copy.detail)}</em></span>
    <button type="button" id="open-review-archive" ${historyCount ? "" : "disabled"}>历史 ${historyCount}</button>
    <button type="button" id="restore-workspace">恢复</button>
    <button type="button" id="reset-workspace">重置</button>
  </div>`;
}

function updateWorkspaceIndicator(): void {
  const ledger = document.querySelector<HTMLElement>("#workspace-ledger");
  if (!ledger) return;
  ledger.className = `workspace-ledger workspace-ledger--${workspaceStatus}`;
  ledger.title = `场景指纹 ${workspaceSceneFingerprint}`;
  const copy = workspaceStatusCopy();
  const detail = ledger.querySelector<HTMLElement>("#workspace-status-copy");
  if (detail) detail.textContent = copy.detail;
}

let workspaceGeneration = 0;

function scheduleWorkspaceSave(delay = 650): void {
  if (!workspaceReady || workspaceStatus === "conflict" || workspaceStatus === "incompatible") return;
  workspaceGeneration += 1;
  workspaceSceneFingerprint = sceneFingerprint({ currentSession });
  workspaceStatus = "dirty";
  updateWorkspaceIndicator();
  if (workspaceSaveTimer !== undefined) window.clearTimeout(workspaceSaveTimer);
  workspaceSaveTimer = window.setTimeout(() => {
    workspaceSaveTimer = undefined;
    void persistWorkspace();
  }, delay);
}

function persistWorkspace(): Promise<void> {
  if (!workspaceReady || workspaceStatus === "conflict" || workspaceStatus === "incompatible") return workspaceSaveChain;
  if (workspaceSaveTimer !== undefined) {
    window.clearTimeout(workspaceSaveTimer);
    workspaceSaveTimer = undefined;
  }
  workspaceSaveChain = workspaceSaveChain.then(async () => {
    if (workspaceStatus === "conflict" || workspaceStatus === "incompatible") return;
    const generation = workspaceGeneration;
    const state = collectWorkspaceState();
    workspaceStatus = "saving";
    updateWorkspaceIndicator();
    try {
      const response = await fetch(`/api/workspaces/${encodeURIComponent(DEFAULT_WORKSPACE_ID)}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ expectedRevision: workspaceRevision, state }),
      });
      if (response.status === 409) {
        workspaceStatus = "conflict";
        updateWorkspaceIndicator();
        showToast("服务器已有更新版本；当前标签页没有覆盖它，请先恢复账本");
        return;
      }
      if (!response.ok) {
        const payload = await response.json().catch(() => undefined) as { error?: string } | undefined;
        throw new Error(payload?.error ?? `工作区服务返回 ${response.status}`);
      }
      const snapshot = validateWorkspaceSnapshot(await response.json() as unknown, DEFAULT_WORKSPACE_ID);
      workspaceRevision = snapshot.revision;
      workspaceSavedAt = snapshot.savedAt;
      workspaceSceneFingerprint = snapshot.sceneFingerprint;
      workspaceStatus = generation === workspaceGeneration ? "saved" : "dirty";
      updateWorkspaceIndicator();
    } catch (error) {
      workspaceStatus = "error";
      updateWorkspaceIndicator();
      showToast(error instanceof Error ? `判读账本未保存：${error.message}` : "判读账本未保存");
    }
  });
  return workspaceSaveChain;
}

async function restoreWorkspace(manual = false): Promise<void> {
  if (manual && (workspaceStatus === "dirty" || workspaceStatus === "saving" || workspaceStatus === "conflict")) {
    const confirmed = window.confirm("从服务端恢复会放弃当前标签页尚未保存的修改。继续吗？");
    if (!confirmed) return;
  }
  workspaceStatus = "loading";
  if (!manual) workspaceReady = false;
  updateWorkspaceIndicator();
  try {
    const response = await fetch(`/api/workspaces/${encodeURIComponent(DEFAULT_WORKSPACE_ID)}`, { headers: { accept: "application/json" } });
    if (response.status === 204) {
      workspaceReady = true;
      workspaceStatus = "dirty";
      renderApp();
      scheduleWorkspaceSave(0);
      return;
    }
    if (!response.ok) {
      const payload = await response.json().catch(() => undefined) as { error?: string; code?: string } | undefined;
      if (payload?.code === "INCOMPATIBLE_SNAPSHOT") {
        workspaceReady = true;
        workspaceStatus = "incompatible";
        renderApp();
        showToast("证据规则已更新：旧账本未载入；请检查当前基线后重置账本");
        return;
      }
      throw new Error(payload?.error ?? `工作区服务返回 ${response.status}`);
    }
    const snapshot = validateWorkspaceSnapshot(await response.json() as unknown, DEFAULT_WORKSPACE_ID);
    applyWorkspaceSnapshot(snapshot);
    workspaceReady = true;
    workspaceStatus = "saved";
    renderApp();
    if (manual) showToast(`已恢复 R${snapshot.revision} · ${snapshot.state.adjudications.length} 条人工判读`);
  } catch (error) {
    workspaceReady = true;
    workspaceStatus = "error";
    renderApp();
    showToast(error instanceof Error ? `判读账本恢复失败：${error.message}` : "判读账本恢复失败");
  }
}

async function resetPersistedWorkspace(): Promise<void> {
  if (!window.confirm("这会删除当前场景、检索候选和全部人工判读，并重置为演示场景。继续吗？")) return;
  if (workspaceSaveTimer !== undefined) {
    window.clearTimeout(workspaceSaveTimer);
    workspaceSaveTimer = undefined;
  }
  await workspaceSaveChain;
  try {
    const response = await fetch(`/api/workspaces/${encodeURIComponent(DEFAULT_WORKSPACE_ID)}`, { method: "DELETE" });
    if (!response.ok) throw new Error(`工作区服务返回 ${response.status}`);
    resetWorkspaceState();
    workspaceReady = true;
    workspaceStatus = "dirty";
    workspaceGeneration += 1;
    renderApp();
    await persistWorkspace();
    showToast("工作区已重置；旧场景与人工判读已删除");
  } catch (error) {
    workspaceStatus = "error";
    updateWorkspaceIndicator();
    showToast(error instanceof Error ? `工作区重置失败：${error.message}` : "工作区重置失败");
  }
}

function findCandidate(candidateId: string): RetrievalCandidate | undefined {
  const reports: Array<RetrievalReport | PropRetrievalReport | AuditRetrievalReport | undefined> = [
    propState.report,
    auditState.report,
    currentRetrieval,
  ];
  for (const report of reports) {
    const candidate = report?.candidates.find((item) => item.id === candidateId);
    if (candidate) return candidate;
  }
  return undefined;
}

function defaultReviewDraft(record?: CandidateAdjudication): ReviewDraft {
  return record
    ? {
        disposition: record.disposition,
        reviewer: record.reviewer,
        excerpt: record.excerpt,
        rationale: record.rationale,
        ...record.checks,
      }
    : {
        disposition: "context-only",
        reviewer: "项目考据员",
        excerpt: "",
        rationale: "",
        sourceOpened: false,
        temporalVerified: false,
        placeVerified: false,
        objectVerified: false,
      };
}

function renderReviewDrawer(): string {
  if (!reviewState) {
    return `<div class="review-scrim" id="review-scrim"></div><aside class="review-drawer" id="review-drawer" aria-hidden="true"></aside>`;
  }
  const claim = findClaim(reviewState.claimId);
  const candidate = findCandidate(reviewState.candidateId);
  if (!claim || !candidate) {
    return `<div class="review-scrim is-open" id="review-scrim"></div><aside class="review-drawer is-open" id="review-drawer" aria-hidden="false"><button class="drawer-close" id="review-close" type="button">关闭</button><p>候选或主张已不属于当前会话，请关闭后重新检索。</p></aside>`;
  }
  const draft = reviewState.draft;
  const url = safeExternalUrl(candidate.uri);
  const option = (value: ReviewDisposition, title: string, note: string) => `<label class="review-option review-option--${value}">
    <input type="radio" name="disposition" value="${value}" ${draft.disposition === value ? "checked" : ""} ${!url && value !== "rejected" ? "disabled" : ""} />
    <span><strong>${title}</strong><small>${note}</small></span>
  </label>`;
  return `<div class="review-scrim is-open" id="review-scrim"></div>
  <aside class="review-drawer is-open" id="review-drawer" aria-hidden="false" aria-labelledby="review-title">
    <header class="review-drawer__header">
      <div><p class="eyebrow">候选判读</p><h2 id="review-title">检索结果不能直接改色</h2></div>
      <button class="drawer-close" id="review-close" type="button">关闭</button>
    </header>
    <form class="review-form" id="candidate-review-form">
      <section class="review-context">
        <div class="review-context__claim">${statusChip(claim.status)}<p>原子主张</p><h3>${escapeHtml(claim.title)}</h3><small>${escapeHtml(claim.text)}</small></div>
        <div class="review-context__candidate"><p>${escapeHtml(candidate.datasetLabel)}${candidate.date ? ` · ${escapeHtml(candidate.date)}` : ""}</p><h3>${escapeHtml(candidate.title)}</h3><small>${escapeHtml(candidate.description)}</small><em>候选材料 · 未裁定</em>${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noreferrer">先打开原始资料</a>` : "<strong>无可回查地址 · 只能排除</strong>"}</div>
      </section>
      <fieldset class="review-options"><legend>01 · 判读结果</legend>
        ${option("supports", "支持主张", "原文直接支持，完成三维核验后转绿")}
        ${option("contradicts", "否定主张", "原文直接冲突，完成三维核验后转红")}
        ${option("context-only", "仅作参考", "有启发但覆盖不足，保持当前颜色")}
        ${option("rejected", "排除候选", "同名异物、错时错地或无法回查")}
      </fieldset>
      <fieldset class="review-checks"><legend>02 · 覆盖门禁</legend>
        <label><input type="checkbox" name="sourceOpened" ${draft.sourceOpened ? "checked" : ""} /><span><strong>已打开原始资料</strong><small>不是只看候选摘要</small></span></label>
        <label><input type="checkbox" name="temporalVerified" ${draft.temporalVerified ? "checked" : ""} /><span><strong>时间直接覆盖</strong><small>年份或有效时间范围明确</small></span></label>
        <label><input type="checkbox" name="placeVerified" ${draft.placeVerified ? "checked" : ""} /><span><strong>地点直接覆盖</strong><small>能落到目标城市或具体场所</small></span></label>
        <label><input type="checkbox" name="objectVerified" ${draft.objectVerified ? "checked" : ""} /><span><strong>对象直接覆盖</strong><small>不是同名异物或近似对象</small></span></label>
      </fieldset>
      <section class="review-writing">
        <label>03 · 原文摘录<textarea name="excerpt" placeholder="复制能够支撑判断的原文；排除候选时可留空。">${escapeHtml(draft.excerpt)}</textarea></label>
        <label>04 · 判读理由<textarea name="rationale" placeholder="说明时间、地点、对象和具体情境如何覆盖或为何不足。">${escapeHtml(draft.rationale)}</textarea></label>
        <label>05 · 判读人<input name="reviewer" value="${escapeHtml(draft.reviewer)}" autocomplete="name" /></label>
      </section>
      ${reviewState.error ? `<p class="review-error" role="alert">${escapeHtml(reviewState.error)}</p>` : ""}
      <footer class="review-form__footer"><p>直接转绿或转红必须同时满足：可回查地址、打开原文、有效摘录、明确理由、时间、地点、对象三维覆盖。</p><button type="submit">写入主张账本</button></footer>
    </form>
  </aside>`;
}

const briefEngineMeta: Record<BriefEngineMode, { label: string; detail: string }> = {
  "verified-local-evidence-slice": {
    label: "本地验证切片",
    detail: "官方接口尚未实时运行",
  },
  "live-public-linked-data": {
    label: "公开关联数据",
    detail: "公开道路候选仍需人工判读",
  },
  "live-official-api": {
    label: "官方接口",
    detail: "候选史料仍需人工判读",
  },
  "mixed-live-official-sources": {
    label: "混合官方数据",
    detail: "公开关联数据与竞赛接口分别披露",
  },
  "mixed-live-and-local": {
    label: "实时与本地混合",
    detail: "各工作流运行模式分别披露",
  },
  "live-provider-degraded": {
    label: "实时运行不完整",
    detail: "官方接口只完成部分运行",
  },
  "mixed-with-degraded-provider": {
    label: "混合运行不完整",
    detail: "至少一个工作流未完整运行",
  },
};

function collectEvidenceBrief(): EvidenceBrief {
  const adjudicationSources = adjudications
    .map((record) => record.sourceRef ? sources.get(record.sourceRef) : undefined)
    .filter((source): source is Source => Boolean(source));
  const sourceIds = new Set([
    ...currentSession.claims.flatMap((claim) => claim.sourceRefs),
    ...propState.result.sourceRefs,
  ]);
  const sourceList = [...sourceIds].map((id) => sources.get(id)).filter((source): source is Source => Boolean(source));
  const sceneRetrieval = currentRetrieval && currentRetrieval !== auditState.report ? currentRetrieval : undefined;
  return buildEvidenceBrief({
    schemaVersion: data.schemaVersion,
    exportedAt: new Date().toISOString(),
    product: data.project,
    title: sceneTitle(currentSession),
    parsedScene: currentSession.parsed,
    claims: currentSession.claims,
    audit: currentSession.audit,
    sources: sourceList,
    adjudications,
    adjudicationSources,
    reviewArchive,
    media: currentSession.relatedMediaRefs.map((ref) => media.get(ref)).filter((asset): asset is MediaAsset => Boolean(asset)),
    retrievalModes: {
      scene: sceneRetrieval?.mode,
      propCheck: propState.report?.mode,
      scriptAudit: auditState.report?.mode,
    },
    executionPolicies: {
      selectedForNextRun: executionPolicy,
      scene: sceneRetrieval?.executionPolicy,
      propCheck: propState.report?.executionPolicy,
      scriptAudit: auditState.report?.executionPolicy,
    },
    retrieval: currentRetrieval,
    propCheck: {
      query: propState.query,
      context: { ...propState.context },
      verdict: propState.result,
      retrieval: propState.report,
      failure: propState.failure,
    },
    scriptAudit: {
      importedFile: auditState.fileName,
      draftMatchesCurrentSession: !auditState.dirty,
      retrieval: auditState.report,
      failure: auditState.failure,
    },
    workspace: {
      id: DEFAULT_WORKSPACE_ID,
      revision: workspaceRevision,
      savedAt: workspaceSavedAt,
      sceneFingerprint: sceneFingerprint(collectWorkspaceState()),
      matchesPersistedRevision: workspaceStatus === "saved",
      persistenceStatus: workspaceStatus,
    },
  });
}

function briefStatus(status: EvidenceStatus): string {
  return `<span class="brief-status brief-status--${status}">${statusMeta[status].label}</span>`;
}

function formatBriefTime(value: string | undefined): string {
  if (!value) return "尚未保存";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function renderBriefPreview(): string {
  if (!briefOpen) return "";
  const brief = collectEvidenceBrief();
  const engine = briefEngineMeta[brief.engineMode];
  const rightsBySource = new Map(brief.rightsRegister.entries.map((entry) => [entry.sourceId, entry]));
  const handoffRows = brief.productionHandoff.items.map((item, index) => {
    const lines = item.lineNumbers.length ? item.lineNumbers.map((line) => `L${String(line).padStart(2, "0")}`).join(" · ") : "场景";
    return `<article class="brief-handoff-row brief-handoff-row--${item.status}">
      <span>${String(index + 1).padStart(2, "0")}</span>
      <div class="brief-handoff-row__route"><strong>${escapeHtml(item.laneLabel)}</strong></div>
      <div class="brief-handoff-row__gate"><strong>${escapeHtml(item.gateLabel)}</strong></div>
      <div class="brief-handoff-row__action">${briefStatus(item.status)}<h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.action)}</p><small>${escapeHtml(lines)} · ${item.sourceCount} 项直接来源</small></div>
    </article>`;
  }).join("");
  const reviewRows = brief.adjudication.records.map((record) => `<article class="brief-review brief-review--${record.disposition}">
    <header><strong>${escapeHtml(dispositionLabels[record.disposition])}</strong><span>${escapeHtml(record.reviewer)} · ${escapeHtml(formatBriefTime(record.reviewedAt))}</span></header>
    <h4>${escapeHtml(record.candidateTitle)}</h4>
    ${record.excerpt ? `<blockquote>${escapeHtml(record.excerpt)}</blockquote>` : ""}
    <p>${escapeHtml(record.rationale)}</p>
    <footer>${escapeHtml(record.previousStatus)} 到 ${escapeHtml(record.resultingStatus)} · 时间 ${record.checks.temporalVerified ? "已核" : "未核"} · 地点 ${record.checks.placeVerified ? "已核" : "未核"} · 对象 ${record.checks.objectVerified ? "已核" : "未核"}</footer>
  </article>`).join("");
  const archiveRows = brief.reviewArchive.batches.map((batch) => `<article class="brief-review-archive">
    <header><strong>${escapeHtml(archiveReasonLabels[batch.reason])}</strong><span>${escapeHtml(formatBriefTime(batch.archivedAt))}</span></header>
    <h4>${escapeHtml(batch.sceneLabel)} · ${batch.records.length} 条旧判读</h4>
    <p>${batch.impact.textChanged ? `${batch.impact.modifiedLines} 行修改 · +${batch.impact.addedLines} · −${batch.impact.removedLines}` : "文本未修改；因重新取证而冻结旧判读。"}</p>
    <footer>${batch.records.map((record) => escapeHtml(record.candidateTitle)).join(" · ")} · 仅作历史记录，不应用于当前场景</footer>
  </article>`).join("");
  const sourceRows = brief.sources.map((source, index) => {
    const uri = safeExternalUrl(source.uri);
    const rights = rightsBySource.get(source.id);
    const rightsLabel = rights ? publicationLabels[rights.publicationReadiness] : "署名不完整";
    return `<article class="brief-source">
      <span class="brief-source__number">[${index + 1}]</span>
      <div><p>${escapeHtml(source.provider)} · ${escapeHtml(source.dataset)}</p><h4>${escapeHtml(source.title)}</h4><blockquote>${escapeHtml(source.rawExcerpt)}</blockquote><small>使用字段：${escapeHtml(source.fields.join(" · "))} · 访问 ${escapeHtml(source.accessedAt)}</small>${rights ? `<div class="brief-source__rights brief-source__rights--${rights.publicationReadiness}"><strong>${escapeHtml(rightsLabel)}</strong><span>${escapeHtml(rights.attributionLine)}</span><small>${escapeHtml(rights.requiredAction)}</small></div>` : ""}${uri ? `<a href="${escapeHtml(uri)}" target="_blank" rel="noreferrer">${escapeHtml(uri)}</a>` : ""}</div>
    </article>`;
  }).join("");
  const claimRows = brief.claims.map((claim, index) => `<article class="brief-claim brief-claim--${claim.status}">
    <header><span>${String(index + 1).padStart(2, "0")}</span>${briefStatus(claim.status)}<em>置信度 ${escapeHtml(claim.confidence)}</em></header>
    <h3>${escapeHtml(claim.title)}${claim.sourceNumbers.map((number) => `<sup>[${number}]</sup>`).join("")}</h3>
    <p class="brief-claim__lead">${escapeHtml(claim.text)}</p>
    <dl><div><dt>判断链</dt><dd>${escapeHtml(claim.reasoning)}</dd></div><div><dt>证据覆盖</dt><dd>${escapeHtml(claim.coverage)}</dd></div><div><dt>创作边界</dt><dd>${escapeHtml(claim.caveat)}</dd></div>${claim.query ? `<div><dt>建议查询</dt><dd>${escapeHtml(claim.query)}</dd></div><div><dt>推荐数据</dt><dd>${escapeHtml(claim.suggestedDatasets?.join(" · ") ?? "待规划")}</dd></div>` : ""}</dl>
    ${claim.auditLines.length ? `<footer>剧本位置：${claim.auditLines.map((line) => `L${String(line).padStart(2, "0")}`).join(" · ")}</footer>` : ""}
  </article>`).join("");
  const auditRows = brief.scene.script.map((line, index) => {
    const findings = brief.audit.filter((finding) => finding.line === index + 1);
    return `<div class="brief-script-line"><span>${String(index + 1).padStart(2, "0")}</span><p>${escapeHtml(line)}</p><aside>${findings.map((finding) => `${briefStatus(finding.status)}<strong>${escapeHtml(finding.token)}</strong>`).join("")}</aside></div>`;
  }).join("");
  const prop = brief.propCheck.verdict;
  const retrievalStats = brief.retrieval?.stats;
  const extraction = brief.extraction;
  const extractionLabel = extraction?.mode === "structured-ai"
    ? `结构化模型 · ${extraction.model} · ${extraction.addedFindingCount} 个新增待核项`
    : extraction?.mode === "ai-degraded-rule-fallback"
      ? "模型不可用 · 已回退到规则"
      : extraction?.mode === "not-run-scope-gate"
        ? "未运行 · 超出范围"
        : extraction?.mode === "not-run-execution-policy"
          ? "验证切片 · 未运行模型"
        : extraction
          ? "规则拆解 · 未运行模型"
          : "尚无拆解运行";

  return `<div class="brief-scrim" id="brief-scrim"></div>
  <section class="brief-preview" role="dialog" aria-modal="true" aria-labelledby="brief-title">
    <header class="brief-toolbar">
      <div><span>场景考据简报</span><strong>${escapeHtml(brief.scene.documentId)}</strong></div>
      <p>预览内容与机器证据包来自同一份主张、来源和判读账本。</p>
      <button type="button" id="download-brief-json">下载机器证据包 JSON</button>
      <button type="button" class="brief-toolbar__primary" id="print-brief">打印 / 存为 PDF</button>
      <button type="button" class="brief-toolbar__close" id="brief-close">关闭</button>
    </header>
    <article class="brief-paper" id="printable-brief">
      <header class="brief-cover" data-year="${escapeHtml(String(brief.scene.parsed.year ?? "年份待定"))}">
        <div class="brief-cover__brand"><p>造境 · 历史考据工作台</p></div>
        <div class="brief-cover__id"><span>${escapeHtml(brief.scene.documentId)}</span><small>生成 ${escapeHtml(formatBriefTime(brief.exportedAt))}</small></div>
        <p class="brief-cover__eyebrow">历史场景考据简报</p>
        <h1 id="brief-title">${escapeHtml(brief.scene.title)}</h1>
        <p class="brief-cover__meta">${escapeHtml(brief.scene.meta)}</p>
        <blockquote>${escapeHtml(brief.product.promise)}</blockquote>
        <div class="brief-cover__disclosure brief-cover__disclosure--${brief.engineMode}"><strong>${escapeHtml(engine.label)}</strong><span>${escapeHtml(engine.detail)}</span></div>
      </header>

      <section class="brief-summary brief-section">
        <div class="brief-section__heading"><span>01</span><div><p>执行摘要</p><h2>制作前先把可证、存疑与穿帮分开。</h2></div></div>
        <div class="brief-scoreboard"><div class="brief-scoreboard--supported"><strong>${brief.scene.counts.supported}</strong><span>有史料支持</span></div><div class="brief-scoreboard--verify"><strong>${brief.scene.counts.verify}</strong><span>需要核实</span></div><div class="brief-scoreboard--anachronism"><strong>${brief.scene.counts.anachronism}</strong><span>时代错误</span></div><div><strong>${brief.scene.traceability}%</strong><span>判断有来源节点</span></div></div>
        <div class="brief-provenance"><div><span>工作区</span><strong>R${brief.workspace.revision ?? 0} · ${brief.workspace.matchesPersistedRevision ? "已保存一致" : "存在未保存变化"}</strong></div><div><span>场景指纹</span><strong>${escapeHtml(brief.workspace.sceneFingerprint)}</strong></div><div><span>拆解来源</span><strong>${escapeHtml(extractionLabel)}</strong></div><div><span>开放数据运行</span><strong>${retrievalStats ? `${retrievalStats.executed}/${retrievalStats.planned} 执行 · ${retrievalStats.candidates} 候选` : "尚未执行"}</strong></div><div><span>下一次运行策略</span><strong>${brief.executionPolicies.selectedForNextRun === "verified-local-only" ? "验证切片 · 未调用模型或接口" : "按配置运行官方数据"}</strong></div><div><span>来源节点</span><strong>${brief.sources.length} 项 · ${new Set(brief.sources.map((source) => source.dataset)).size} 类数据</strong></div><div><span>引用就绪</span><strong>${brief.rightsRegister.counts.citationReady}/${brief.rightsRegister.counts.sourceNodes} 来源</strong></div><div><span>发布前核权</span><strong>${brief.rightsRegister.counts.reviewRequired} 项图像 / 全文材料</strong></div></div>
        <p class="brief-limitation">${escapeHtml(brief.limitation)}</p>
      </section>

      <section class="brief-section">
        <div class="brief-section__heading"><span>02</span><div><p>剧本标注</p><h2>${brief.scene.script.length} 行输入 · ${brief.audit.length} 个考据点 · ${brief.scriptAudit.markerCoverage.linesWithMarkers}/${brief.scriptAudit.markerCoverage.totalLines} 行含机器标记</h2></div></div>
        <div class="brief-audit-coverage"><strong>机器标记覆盖 ${brief.scriptAudit.markerCoverage.markedPercent}%</strong><span>${brief.scriptAudit.markerCoverage.unmarkedLineNumbers.length ? `未标记行：${brief.scriptAudit.markerCoverage.unmarkedLineNumbers.map((line) => `L${String(line).padStart(2, "0")}`).join(" · ")}。` : "所有输入行均含机器标记。"} 未标记不等于无风险，仍需人工扫描。</span></div>
        <div class="brief-script">${auditRows}</div>
      </section>

      <section class="brief-section brief-handoff">
        <div class="brief-section__heading"><span>03</span><div><p>制作交接</p><h2>${brief.productionHandoff.counts.stopBeforeLock} 项锁稿前处理 · ${brief.productionHandoff.counts.verifyBeforeCommit} 项定稿前核实 · ${brief.productionHandoff.counts.referenceReady} 项参考就绪</h2></div></div>
        <div class="brief-handoff-score"><div><strong>${brief.productionHandoff.counts.stopBeforeLock}</strong><span>锁稿前处理</span></div><div><strong>${brief.productionHandoff.counts.verifyBeforeCommit}</strong><span>定稿前核实</span></div><div><strong>${brief.productionHandoff.counts.referenceReady}</strong><span>参考就绪</span></div><div><strong>${brief.productionHandoff.counts.activeLanes}</strong><span>责任工种</span></div></div>
        <p class="brief-handoff-note">${escapeHtml(brief.productionHandoff.note)}</p>
        <div class="brief-handoff-list">${handoffRows || "<p>范围门禁未通过，没有生成制作交接任务。</p>"}</div>
      </section>

      <section class="brief-section">
        <div class="brief-section__heading"><span>04</span><div><p>原子主张账本</p><h2>${brief.claims.length} 个逐项判断</h2></div></div>
        <div class="brief-claims">${claimRows}</div>
      </section>

      <section class="brief-section brief-prop-section">
        <div class="brief-section__heading"><span>05</span><div><p>专项道具核验</p><h2>${escapeHtml(brief.propCheck.query || "尚未输入对象")}</h2></div></div>
        <article class="brief-prop brief-prop--${prop.status}">${briefStatus(prop.status)}<h3>${escapeHtml(prop.title)}</h3><p>${escapeHtml(prop.text)}</p><dl><div><dt>上下文</dt><dd>${brief.propCheck.context.year ?? "年份待定"} · ${escapeHtml(brief.propCheck.context.location)} · ${escapeHtml(brief.propCheck.context.identity)}</dd></div><div><dt>判断链</dt><dd>${escapeHtml(prop.reasoning)}</dd></div><div><dt>创作建议</dt><dd>${escapeHtml(prop.caveat)}</dd></div></dl></article>
      </section>

      ${reviewRows ? `<section class="brief-section"><div class="brief-section__heading"><span>06</span><div><p>人工判读</p><h2>${brief.adjudication.records.length} 条可追溯判读记录</h2></div></div><div class="brief-reviews">${reviewRows}</div></section>` : ""}

      ${archiveRows ? `<section class="brief-section"><div class="brief-section__heading"><span>${reviewRows ? "07" : "06"}</span><div><p>判读历史</p><h2>${brief.reviewArchive.batches.length} 次修订 · ${brief.reviewArchive.totalRecords} 条旧判读</h2></div></div><p class="brief-handoff-note">${escapeHtml(brief.reviewArchive.guardrail)}</p><div class="brief-reviews">${archiveRows}</div></section>` : ""}

      <section class="brief-section brief-rights-section">
        <div class="brief-section__heading"><span>${String(6 + (reviewRows ? 1 : 0) + (archiveRows ? 1 : 0)).padStart(2, "0")}</span><div><p>权利与署名</p><h2>${brief.rightsRegister.counts.citationReady} 项引用就绪 · ${brief.rightsRegister.counts.reviewRequired} 项发布前核权</h2></div></div>
        <div class="brief-rights-score"><div><strong>${brief.rightsRegister.counts.sourceNodes}</strong><span>来源节点</span></div><div><strong>${brief.rightsRegister.counts.citationReady}</strong><span>引用就绪</span></div><div><strong>${brief.rightsRegister.counts.reviewRequired}</strong><span>发布前核权</span></div><div><strong>${brief.rightsRegister.counts.licenseCleared}</strong><span>许可已核</span></div></div>
        <p class="brief-rights-guardrail"><strong>可引用的来源节点不等于可复制发布的原件。</strong>${escapeHtml(brief.rightsRegister.guardrail)}</p>
      </section>

      <section class="brief-section brief-sources-section">
        <div class="brief-section__heading"><span>${String(7 + (reviewRows ? 1 : 0) + (archiveRows ? 1 : 0)).padStart(2, "0")}</span><div><p>来源清单</p><h2>${brief.sources.length} 个稳定来源节点</h2></div></div>
        <div class="brief-sources">${sourceRows || "<p>当前场景没有可解析来源；所有判断都应保持待核。</p>"}</div>
      </section>

      <footer class="brief-footer"><div><strong>${escapeHtml(brief.scene.documentId)}</strong><span>${escapeHtml(brief.note)}</span></div><p>${escapeHtml(brief.product.promise)}</p></footer>
    </article>
  </section>`;
}

function renderExecutionPolicyControl(): string {
  const verified = executionPolicy === "verified-local-only";
  return `<section class="execution-policy execution-policy--${verified ? "verified" : "live"}" aria-label="下一次运行的数据策略">
    <div class="execution-policy__legend">
      <p>运行策略</p>
      <strong>选择下一次运行如何取证</strong>
      <small>已有结果保留自己的运行记录；切换只影响下一次场景、道具或剧本审计。</small>
    </div>
    <div class="execution-policy__switch" role="group" aria-label="取证运行策略">
      <button type="button" data-execution-policy="verified-local-only" aria-pressed="${verified}" class="${verified ? "is-active" : ""}">
        <span>01</span><strong>验证切片</strong><small>已校核证据 · 不调用模型或检索接口</small>
      </button>
      <button type="button" data-execution-policy="live-official" aria-pressed="${!verified}" class="${!verified ? "is-active" : ""}">
        <span>02</span><strong>官方实时数据</strong><small>模型与官方数据按配置执行</small>
      </button>
    </div>
    <p class="execution-policy__truth"><span>${verified ? "演示安全模式 · 不发起模型、关联数据与竞赛接口请求；界面不内嵌馆藏图像，只保留来源入口" : "实时请求 · 公开道路会执行；竞赛接口与结构化模型仅在配置凭据时执行"}</span></p>
  </section>`;
}

const archiveReasonLabels: Record<ReviewArchiveReason, string> = {
  "scene-rebuild": "场景重建",
  "script-audit-rerun": "剧本审计重跑",
  "prop-context-change": "道具上下文修改",
  "prop-rerun": "道具检索重跑",
};

function renderUnifiedRunSummary(): string {
  const report = auditState.report ?? currentRetrieval;
  if (!report) {
    return `<p class="scene-run-note">${escapeHtml(unifiedFailure ?? "已完成本地规则分析；当前没有运行外部检索。")}</p>`;
  }
  const extraction = report.semanticExtraction.mode === "structured-ai" ? "结构化语义拆解" : "本地规则拆解";
  const retrieval = report.providerStatus === "not-run-policy"
    ? "已生成查询计划，当前策略未调用模型或检索接口"
    : report.providerStatus === "not-run"
      ? "范围门禁已阻止外部请求"
      : report.mode === "live-provider-degraded"
        ? "官方数据检索部分完成"
        : "官方数据检索已运行";
  const libraryConnection = report.mode === "local-snapshot" || report.mode === "live-public-linked-data"
    ? `<span class="scene-run-note__connection">上海图书馆深度检索尚未连接 · <a href="https://data1.library.sh.cn/key" target="_blank" rel="noreferrer">获取开放数据密钥</a></span>`
    : report.mode === "live-official-api"
      ? `<span class="scene-run-note__connection scene-run-note__connection--live">上海图书馆开放数据已连接</span>`
      : "";
  return `<div class="scene-run-note"><p>${escapeHtml(`${extraction}；${retrieval}。${report.stats.executed}/${report.stats.planned} 项已执行 · ${report.stats.candidates} 条候选 · ${report.stats.failed} 项失败`)}</p>${libraryConnection}</div>`;
}

function renderSceneBreakdown(session: ResearchSession): string {
  const { parsed } = session;
  const classSignal = parsed.character.find((item) => /中产|富裕|工薪|贫困|家庭/.test(item)) ?? "阶层待核";
  return `<section class="scene-breakdown" id="scene-breakdown" aria-live="polite">
    <header><p>AI 自动拆解</p><strong>${escapeHtml(`${parsed.year ?? "年份待定"} · ${parsed.location} · ${parsed.route[0] ?? "地点待定"}`)}</strong></header>
    <dl>
      <div><dt>人物</dt><dd>${escapeHtml(parsed.character.join(" · ") || "未识别")} · ${escapeHtml(classSignal)}</dd></div>
      <div><dt>地点</dt><dd>${escapeHtml(parsed.route.join(" → ") || parsed.location)}</dd></div>
      <div><dt>时间</dt><dd>${escapeHtml(`${parsed.year ?? "年份待定"} · ${parsed.season} · ${parsed.timeOfDay}`)}</dd></div>
      <div><dt>需要考据</dt><dd class="breakdown-dimensions">${parsed.researchDimensions.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</dd></div>
    </dl>
    <p class="breakdown-scope">${escapeHtml(parsed.scope.message)} · 解析置信 ${parsed.confidence}%</p>
  </section>`;
}

function claimMatches(claim: Claim, dimensions: string[], pattern: RegExp): boolean {
  if (claim.researchDimension) return dimensions.includes(claim.researchDimension);
  return pattern.test(`${claim.title} ${claim.text}`);
}

function renderBoardClaims(claims: Claim[], emptyCopy: string): string {
  if (!claims.length) return `<p class="board-empty">${escapeHtml(emptyCopy)}</p>`;
  return `<div class="board-claims">${claims.map((claim) => `<article class="board-claim board-claim--${claim.status}">
    <header><span>${escapeHtml(statusMeta[claim.status].label)}</span><strong>${escapeHtml(claim.title)}</strong>${evidenceButton(claim.id, claim.sourceRefs.length ? "证据" : "检索缺口")}</header>
    <p>${escapeHtml(claim.text)}</p>
  </article>`).join("")}</div>`;
}

const mediaDisplayOrder = new Map<string, number>([
  "media-character-lantern-1934",
  "media-character-cycling-1935",
  "media-character-yenma-1931",
  "media-character-treeplant-1930",
  "media-character-remi-1936",
  "media-lu-wang",
  "media-wang",
  "media-joffre-night-1934",
  "media-joffre-gasgoigne-1934",
  "media-nanjing-guohuo-1934",
  "media-nanjing-sichuan-1934",
  "media-nanjing-laojiulun-1933",
  "media-joffre-luban-1936",
  "media-joffre-cathay-1936",
  "media-joffre-shopping",
  "media-joffre-street",
  "media-transport-tram-1934",
  "media-transport-rickshaw-1934",
  "media-transport-rickshaw-fleet-1934",
  "media-transport-bus-1934",
  "media-transport-double-decker-1934",
  "media-transport-nanjing-1932",
  "media-transport-nanjing-1930",
  "media-transport-nanjing-1928",
  "media-nanjing-tram",
  "media-tkachenko-interior",
  "media-tkachenko-exterior",
  "media-cafe-tkachenko-bakery-1936",
  "media-cafe-vienna-1936",
  "media-cafe-french-park-1938",
  "media-visual-pathe-hudie-1934",
  "media-visual-pathe-chen-1934",
  "media-visual-pathe-yuguangqu-1934",
  "media-visual-pathe-nov-1934",
  "media-visual-taifeng-ad-1934",
  "media-visual-soda-ad-1935",
  "media-premiere",
].map((id, index) => [id, index] as const));

function sessionMediaAssets(sections: MediaAsset["section"][]): MediaAsset[] {
  return currentSession.relatedMediaRefs
    .map((ref) => media.get(ref))
    .filter((asset): asset is MediaAsset => asset !== undefined && sections.includes(asset.section))
    .sort((left, right) => (mediaDisplayOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER) - (mediaDisplayOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER));
}

function retrievedImagesForClaims(claims: Claim[]): RetrievalCandidate[] {
  const report = auditState.report;
  if (!report) return [];
  const claimIds = new Set(claims.map((claim) => claim.id));
  const candidateIds = new Set(
    report.evidencePackets
      .filter((packet) => claimIds.has(packet.claimId))
      .flatMap((packet) => packet.candidateLinks.map((link) => link.candidateId)),
  );
  return report.candidates.filter((candidate) => candidateIds.has(candidate.id) && Boolean(normalizeOfficialImageUrl(candidate.imageUrl)));
}

function renderCuratedMedia(asset: MediaAsset): string {
  const imageUrl = normalizeOfficialImageUrl(asset.url);
  const source = sources.get(asset.sourceRef);
  const sourceUri = safeExternalUrl(source?.uri);
  if (!imageUrl || !source || !sourceUri) return "";
  return `<figure class="historical-media" data-media-id="${escapeHtml(asset.id)}">
    <a class="historical-media__image-link" href="${escapeHtml(imageUrl)}" target="_blank" rel="noreferrer" aria-label="查看原图：${escapeHtml(asset.title)}">
      <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(asset.alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-historical-media>
    </a>
    <div class="historical-media__fallback" hidden><strong>原图加载失败</strong><span>仍可打开来源页面核对。</span></div>
    <figcaption><strong>${escapeHtml(asset.title)}</strong><span>${escapeHtml(`${asset.date} · ${source.provider} / ${humanDatasetLabel(source.dataset)}`)}</span>${renderMediaNote(asset.note)}<div><a href="${escapeHtml(imageUrl)}" target="_blank" rel="noreferrer">查看原图</a><a href="${escapeHtml(sourceUri)}" target="_blank" rel="noreferrer">来源页面</a></div></figcaption>
  </figure>`;
}

function renderMediaNote(note?: string): string {
  if (!note) return "";
  const parts = note.split("；").map((part) => part.trim()).filter(Boolean);
  const primary = parts.shift() ?? note;
  const boundary = parts.join("；");
  return `<p class="historical-media__note"><span>可用</span>${escapeHtml(primary)}</p>${boundary ? `<p class="historical-media__note historical-media__note--boundary"><span>边界</span>${escapeHtml(boundary)}</p>` : ""}`;
}

function renderRetrievedMedia(candidate: RetrievalCandidate): string {
  const imageUrl = normalizeOfficialImageUrl(candidate.imageUrl);
  if (!imageUrl) return "";
  const sourceUri = safeExternalUrl(candidate.uri);
  return `<figure class="historical-media historical-media--candidate" data-candidate-id="${escapeHtml(candidate.id)}">
    <a class="historical-media__image-link" href="${escapeHtml(imageUrl)}" target="_blank" rel="noreferrer" aria-label="查看馆藏候选原图：${escapeHtml(candidate.title)}">
      <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(candidate.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-historical-media>
    </a>
    <div class="historical-media__fallback" hidden><strong>原图加载失败</strong><span>仍可打开来源页面核对。</span></div>
    <figcaption><strong>${escapeHtml(candidate.title)}</strong><span>${escapeHtml(`${candidate.date ?? "日期待核"} · ${candidate.datasetLabel} · 候选未裁定`)}</span><div><a href="${escapeHtml(imageUrl)}" target="_blank" rel="noreferrer">查看原图</a>${sourceUri ? `<a href="${escapeHtml(sourceUri)}" target="_blank" rel="noreferrer">来源页面</a>` : ""}</div></figcaption>
  </figure>`;
}

function renderMediaGallery(curated: MediaAsset[], candidates: RetrievalCandidate[], emptyCopy: string): string {
  const items = [...curated.map(renderCuratedMedia), ...candidates.map(renderRetrievedMedia)].filter(Boolean);
  if (!items.length) return `<p class="board-empty">${escapeHtml(emptyCopy)}</p>`;
  const featured = items.slice(0, 3);
  const remaining = items.slice(3);
  return `<p class="historical-media-count"><strong>优先看 ${featured.length} 张</strong><span>共 ${items.length} 张馆藏原图</span></p>
    <div class="historical-media-grid historical-media-grid--featured">${featured.join("")}</div>
    ${remaining.length ? `<details class="historical-media-more"><summary>查看其余 ${remaining.length} 张</summary><div class="historical-media-grid">${remaining.join("")}</div></details>` : ""}
    <p class="media-rights-note">原图用于考据引用；复制发布前另行核权。</p>`;
}

type ProductionDecisionTone = "usable" | "verify" | "avoid";

interface ProductionDecision {
  question: string;
  answer: string;
  basis: string;
  tone: ProductionDecisionTone;
  sectionId: string;
  linkLabel: string;
}

const productionToneLabels: Record<ProductionDecisionTone, string> = {
  usable: "可用参考",
  verify: "需要补证",
  avoid: "不要写死",
};

function isStarterProductionScene(): boolean {
  const route = currentSession.parsed.route.join(" ");
  return currentSession.parsed.year === 1934 && route.includes("霞飞路") && route.includes("南京路");
}

function starterProductionDecisions(): ProductionDecision[] {
  return [
    { question: "1934 年霞飞路什么样？", answer: "先用同年霞飞路夜景、沿线建筑和南京路店面定招牌密度、道路尺度与车辆关系；下午同机位仍不复原。", basis: "1934 馆藏原图", tone: "usable", sectionId: "board-street", linkLabel: "看街道证据" },
    { question: "女学生穿什么？", answer: "定装可先用齐耳短发、长身衣裙与封闭鞋轮廓；冬季大衣材质、袜子和中产身份另做变量，不拿电影造型冒充日常。", basis: "1934 女校照 + 1935 冬月照", tone: "usable", sectionId: "board-character", linkLabel: "看人物原图" },
    { question: "当时有哪些交通工具？", answer: "电车、黄包车、公共汽车都有 1934 年原图；普通汽车不能自动当出租汽车。", basis: "1934 馆藏原图", tone: "usable", sectionId: "board-transport", linkLabel: "看交通证据" },
    { question: "霞飞路怎么坐车去南京路？", answer: "起终点没有门牌，不存在唯一答案。可写“搭法国电车到大世界一带，再步行或换乘去南京路”，或直接乘黄包车；线号、站名不落字。", basis: "1937 线路图 + AI 条件推演", tone: "verify", sectionId: "board-transport", linkLabel: "看线路依据" },
    { question: "路牌和街道招牌什么样？", answer: "用霞飞路夜景与南京路店面控制横竖招牌、橱窗和中英文字的排布；具体路牌、站牌仍只做可替换道具。", basis: "1933—1934 街景原图", tone: "verify", sectionId: "board-street", linkLabel: "看街道证据" },
    { question: "南京路有哪些店？", answer: "老九纶、国货公司、四川商店已有原图；1934 商业名录还明确列出南京路 107 号 Chocolate Shop，可直接作为会面候选。", basis: "1934 商业名录 + 馆藏原图", tone: "usable", sectionId: "board-street", linkLabel: "看店铺原图" },
    { question: "咖啡馆里面怎么装修？", answer: "若选南京路 107 号，店名和经营类型已确认，室内尚无同店原图；可借 1936 年霞飞路咖啡馆内观搭空间，但必须标成相邻年份参考。", basis: "1934 名录 + 1936 内观", tone: "verify", sectionId: "board-cafe", linkLabel: "看候选与原图" },
    { question: "桌椅和陈设什么样？", answer: "现有内观可直接提取小桌、椅、柜台与灯具比例；只服务美术草案，不宣称是 1934 年南京路 107 号原样。", basis: "1936 馆藏内观", tone: "verify", sectionId: "board-cafe", linkLabel: "看陈设证据" },
    { question: "当时喝什么、多少钱？", answer: "咖啡、小壶冲煮、苏打饮品与糕点已进入道具候选。价格只拿“两杯咖啡超过一元、蛋糕约五元”做消费层级参考，不能印成该店菜单。", basis: "经营名录 + 地方史料 + 二手价格线索", tone: "verify", sectionId: "board-cafe", linkLabel: "看饮品边界" },
    { question: "广告牌是什么字体？", answer: "5 张 1934 年广告与街景店招可直接做版式板；先复刻字重、横竖排和留白，不给历史字体硬套现代字体名。", basis: "1934 广告原图", tone: "usable", sectionId: "board-visual", linkLabel: "看视觉证据" },
    { question: "女学生身上会带什么？", answer: "最稳妥的制作版是手持书与笔记本；书包可保留为简单皮布单肩款候选，但现有原图没有证明具体款式，避免现代双肩包。", basis: "剧本动作 + AI 最小假设", tone: "verify", sectionId: "board-character", linkLabel: "看人物边界" },
    { question: "哪些东西会穿帮？", answer: "尼龙丝袜确定穿帮。冬季 1934 若把霞飞路 643 号写成“特卡琴柯兄弟”也有名称风险：7 月名录已登记为 Alcazar；DD’S 是 1936 年后的名称，不能出现。", basis: "发明时间 + 1934 商业名录", tone: "avoid", sectionId: "board-audit", linkLabel: "看穿帮检查" },
  ];
}

function genericProductionDecisions(claims: Claim[]): ProductionDecision[] {
  return claims.slice(0, 12).map((claim) => {
    const combined = `${claim.title} ${claim.text}`;
    const sectionId = /交通|乘车|电车|黄包车|线路|站点/.test(combined)
      ? "board-transport"
      : /咖啡馆|菜单|价格|食物|家具|桌椅/.test(combined)
        ? "board-cafe"
        : /女性|女学生|服饰|穿着|书包/.test(combined)
          ? "board-character"
          : /广告|字体|招牌|海报|色彩/.test(combined)
            ? "board-visual"
            : "board-street";
    const tone: ProductionDecisionTone = claim.status === "supported" ? "usable" : claim.status === "anachronism" ? "avoid" : "verify";
    return { question: claim.title, answer: claim.text, basis: claim.sourceRefs.length ? `${claim.sourceRefs.length} 项来源` : "AI 待取证", tone, sectionId, linkLabel: claim.sourceRefs.length ? "看证据" : "看检索缺口" };
  });
}

function renderProductionDecisionSheet(claims: Claim[], mediaCounts: Record<"character" | "street" | "transport" | "cafe" | "visual", number>): string {
  const decisions = isStarterProductionScene() ? starterProductionDecisions() : genericProductionDecisions(claims);
  const links = [
    ["制作结论", "board-decisions", decisions.length],
    ["人物", "board-character", mediaCounts.character],
    ["街道", "board-street", mediaCounts.street],
    ["交通", "board-transport", mediaCounts.transport],
    ["咖啡馆", "board-cafe", mediaCounts.cafe],
    ["视觉", "board-visual", mediaCounts.visual],
    ["穿帮", "board-audit", currentSession.audit.length],
  ] as const;
  const rows = decisions.length
    ? decisions.map((decision, index) => `<li class="production-decision production-decision--${decision.tone}" data-production-decision>
        <span>${String(index + 1).padStart(2, "0")}</span><div><strong>${escapeHtml(decision.question)}</strong><p>${escapeHtml(decision.answer)}</p></div><div><em>${productionToneLabels[decision.tone]}</em><small>${escapeHtml(decision.basis)}</small><a href="#${decision.sectionId}">${escapeHtml(decision.linkLabel)}</a></div>
      </li>`).join("")
    : `<li class="production-decision production-decision--verify"><span>00</span><div><strong>尚未形成制作结论</strong><p>先补充年代、地点与人物，再重新构建场景。</p></div><div><em>需要补证</em></div></li>`;
  return `<nav class="scene-board-index" aria-label="Scene Board 目录">${links.map(([label, id, count]) => `<a href="#${id}"><span>${label}</span><strong>${count}</strong></a>`).join("")}</nav>
    <section class="production-decisions" id="board-decisions">
      <header><div><p>AI 调研已回填</p><h2>先看这 ${decisions.length} 项</h2></div><span>史料事实、相邻参照、AI 推演已分开</span></header>
      ${isStarterProductionScene() ? `<div class="research-strip"><strong>本轮新增</strong><span>1934 原始商业名录</span><span>1937 公共电车线路图</span><span>咖啡馆候选 / 条件路线 / 穿帮店名</span></div>` : ""}
      <ol>${rows}</ol>
    </section>`;
}

function renderSectionDirective(kind: "character" | "street" | "transport" | "cafe" | "visual"): string {
  if (!isStarterProductionScene()) return "";
  const directiveSets: Record<typeof kind, readonly [string, string, string]> = {
    character: ["齐耳短发、长身衣裙、封闭鞋可先进入定装草案", "冬季大衣材质、袜子与中产身份需要交叉补证", "不要把电影造型或运动服直接当日常女学生定装"],
    street: ["优先用 1934 霞飞路夜景、沿线建筑与南京路店面", "下午同机位、具体门牌与车站位置仍需补证", "不要把 1936 年路口照片标成 1934 年实景"],
    transport: ["可写电车到大世界一带再转往南京路，或直接乘黄包车", "确定门牌后再补1934线号、站名、车票与换乘", "不要把1937线路图当成1934站点表，也不要把普通汽车写成出租汽车"],
    cafe: ["南京路107号 Chocolate Shop 可作为会面候选；咖啡、苏打饮品与糕点可进道具单", "具体菜单、标价、冬季营业与同店内观仍需补证", "不要在1934冬季写DD’S；霞飞路643号应先用Alcazar而非旧名Tkachenko Bros."],
    visual: ["1934 年广告可看标题层级、构图与店招排布", "字体名称、OCR 文本与颜色需要进一步识别", "不要从黑白复制件反推确定色板"],
  };
  const directives = directiveSets[kind];
  return `<dl class="production-directive">
    <div><dt>可直接参考</dt><dd>${escapeHtml(directives[0])}</dd></div>
    <div><dt>需要补证</dt><dd>${escapeHtml(directives[1])}</dd></div>
    <div><dt>不要写死</dt><dd>${escapeHtml(directives[2])}</dd></div>
  </dl>`;
}

function renderTransportResearchMap(): string {
  if (!isStarterProductionScene()) return "";
  const source = sources.get("src-shanghai-tram-map-1937");
  const sourceUri = safeExternalUrl(source?.uri);
  const imageUri = safeExternalUrl("https://upload.wikimedia.org/wikipedia/commons/a/ac/1937_Shanghai_tram_map.jpg");
  if (!source || !sourceUri || !imageUri) return "";
  return `<figure class="research-map">
    <a href="${escapeHtml(imageUri)}" target="_blank" rel="noreferrer"><img src="${escapeHtml(imageUri)}" alt="1937年上海电车线路图" loading="lazy" decoding="async" referrerpolicy="no-referrer"></a>
    <figcaption><strong>1937 年上海电车线路图</strong><span>相邻年份 · 用于推演网络结构，不证明 1934 年具体站名</span><a href="${escapeHtml(sourceUri)}" target="_blank" rel="noreferrer">打开原图与出处</a></figcaption>
  </figure>`;
}

function renderCafeResearchLedger(): string {
  if (!isStarterProductionScene()) return "";
  const source = sources.get("src-1934-shanghai-directory-cafes");
  const sourceUri = safeExternalUrl(source?.uri);
  if (!source || !sourceUri) return "";
  const entries: Array<readonly [string, string]> = [
    ["643 霞飞路", "Alcazar · Cafe Restaurant · formerly Tkachenko Bros."],
    ["817 霞飞路", "Little Chocolate Shop · Tea Rooms · Soda Fountain"],
    ["107 南京路", "Chocolate Shop · 另有静安寺路 883 号西店"],
  ];
  return `<div class="research-ledger"><header><strong>1934 年原始名录命中</strong><a href="${escapeHtml(sourceUri)}" target="_blank" rel="noreferrer">打开整本原件</a></header><ol>${entries.map(([address, detail]) => `<li><span>${escapeHtml(address)}</span><p>${escapeHtml(detail)}</p></li>`).join("")}</ol></div>`;
}

function renderStreetTimeline(): string {
  const entries = [
    { year: "1933", sourceRef: "src-shl-grand-theatre" },
    { year: "1934", sourceRef: "src-shl-life-bookstore" },
  ].map((entry) => ({ ...entry, source: sources.get(entry.sourceRef) })).filter((entry): entry is { year: string; sourceRef: string; source: Source } => Boolean(entry.source));
  return `<ol class="street-timeline">${entries.map(({ year, source }) => `<li><time>${year}</time><div><strong>${escapeHtml(source.title)}</strong><p>${escapeHtml(humanSourceExcerpt(source))}</p></div></li>`).join("")}</ol>
    <p class="board-boundary">下方已取得 1933、1934 与 1936 年的霞飞路 / 南京路相关原图，但它们不是同一路口、同一机位的连续拍摄；只做逐张对照，不补造不存在的图片时间线。</p>`;
}

function renderAuditBoard(): string {
  const counts = countStatuses(currentSession.audit);
  const findings = currentSession.audit.length
    ? currentSession.audit.map((finding) => `<button type="button" class="audit-finding audit-finding--${finding.status}" data-evidence="${escapeHtml(finding.claimRef)}"><span>${escapeHtml(statusMeta[finding.status].label)}</span><strong>${escapeHtml(finding.token)}</strong><p>${escapeHtml(finding.message)}</p></button>`).join("")
    : `<p class="board-empty">当前保守规则没有定位到明确对象；这不等于场景没有时代风险。</p>`;
  return `<section class="board-section board-section--audit" id="board-audit">
    <header><div><p>穿帮检查</p><h2>ANACHRONISM CHECK</h2></div><span>${counts.anachronism} 错误 · ${counts.verify} 待核 · ${counts.supported} 支持</span></header>
    <div class="audit-findings">${findings}</div>
  </section>`;
}

const pipelineGateLabels: Record<EvidenceStatus, string> = {
  supported: "通过",
  verify: "核验中",
  anachronism: "卡死",
};

interface CanvasCandidateVisual {
  imageUrl: string;
  alt: string;
}

function canvasCandidateVisual(candidate: PipelineCandidate, session: ResearchSession, report?: RetrievalReport): CanvasCandidateVisual | undefined {
  const directImageUrl = normalizeOfficialImageUrl(candidate.imageUrl) ?? safePublicArchiveImageUrl(candidate.imageUrl);
  if (directImageUrl) return { imageUrl: directImageUrl, alt: candidate.title };
  const retrieved = report?.candidates.find((item) => item.id === candidate.id);
  const retrievedImageUrl = normalizeOfficialImageUrl(retrieved?.imageUrl);
  if (retrievedImageUrl) return { imageUrl: retrievedImageUrl, alt: retrieved?.title ?? candidate.title };
  const curated = session.relatedMediaRefs
    .map((ref) => media.get(ref))
    .find((asset) => asset?.sourceRef === candidate.id);
  const curatedImageUrl = normalizeOfficialImageUrl(curated?.url);
  return curated && curatedImageUrl ? { imageUrl: curatedImageUrl, alt: curated.alt } : undefined;
}

function renderCanvasImage(visual: CanvasCandidateVisual, className: string, eager = false): string {
  return `<img class="${className}" src="${escapeHtml(visual.imageUrl)}" alt="${escapeHtml(visual.alt)}" loading="${eager ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer" data-canvas-image>`;
}

function renderCanvasCandidateDetail(candidate: PipelineCandidate, visual: CanvasCandidateVisual | undefined, lane: EvidencePipelineLane): string {
  const sourceUrl = safeExternalUrl(candidate.url);
  const imageLink = visual ? `<a class="canvas-detail__image" href="${escapeHtml(visual.imageUrl)}" target="_blank" rel="noreferrer">${renderCanvasImage(visual, "")}</a>` : "";
  const publicBoundary = candidate.source.startsWith("公开") ? `<em class="candidate-boundary">补充线索 · 不会自动把史料灯变绿</em>` : "";
  return `${imageLink}<div class="canvas-detail__copy"><span>${escapeHtml(lane.dimension)}</span><h3>${escapeHtml(candidate.title)}</h3>${publicBoundary}<p>${escapeHtml(candidate.excerpt || "原文摘要待补。")}</p><small>${escapeHtml(`${humanDatasetLabel(candidate.source)}${candidate.date ? ` · ${candidate.date}` : ""}`)}</small>${sourceUrl ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noreferrer">打开原文</a>` : ""}</div>`;
}

const productionJudgmentLabels = {
  adopt: "可采用",
  provisional: "倾向可用",
  hold: "暂缓",
  avoid: "不要使用",
} as const;

const productionJudgmentBasisLabels = {
  "historical-evidence": "史料事实",
  "evidence-and-inference": "史料 + AI 推断",
  "model-prior": "AI 常识推断",
} as const;

function judgmentSourceLink(sourceId: string, report?: RetrievalReport): string {
  const local = sources.get(sourceId);
  const official = report?.candidates.find((candidate) => candidate.id === sourceId);
  const publicCandidate = report?.researchExpansion?.candidates.find((candidate) => candidate.id === sourceId);
  const url = safeExternalUrl(local?.uri ?? official?.uri ?? publicCandidate?.uri);
  const title = local?.title ?? official?.title ?? publicCandidate?.title;
  return url && title ? `<a href="${escapeHtml(url)}" target="_blank" rel="noreferrer">${escapeHtml(title)}</a>` : "";
}

function renderProductionJudgmentDetail(lane: EvidencePipelineLane, report?: RetrievalReport): string {
  const judgment = lane.productionJudgment;
  if (!judgment) return "";
  const facts = judgment.facts.length
    ? `<section class="production-judgment__section"><span>史料事实</span>${judgment.facts.map((fact) => `<div><p>${escapeHtml(fact.text)}</p>${fact.sourceIds.map((sourceId) => judgmentSourceLink(sourceId, report)).filter(Boolean).join("")}</div>`).join("")}</section>`
    : `<section class="production-judgment__section"><span>史料事实</span><p>当前没有足以锁定这项细节的直接原始证据。</p></section>`;
  const inferences = judgment.inferences.length
    ? `<section class="production-judgment__section"><span>AI 推断</span>${judgment.inferences.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}</section>`
    : "";
  const alternatives = judgment.alternatives.length
    ? `<section class="production-judgment__section"><span>可替换方案</span>${judgment.alternatives.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}</section>`
    : "";
  return `<div class="production-judgment production-judgment--${judgment.state}"><header><span>${escapeHtml(productionJudgmentBasisLabels[judgment.basis])}</span><strong>${escapeHtml(productionJudgmentLabels[judgment.state])}</strong><small>${judgment.confidence}%</small></header><h3>${escapeHtml(judgment.verdict)}</h3><p class="production-judgment__action">${escapeHtml(judgment.action)}</p>${facts}${inferences}${alternatives}${judgment.missing ? `<footer><span>还缺什么</span><p>${escapeHtml(judgment.missing)}</p></footer>` : ""}</div>`;
}

type CanvasZoneId = "character" | "street" | "transport" | "cafe" | "visual";

interface CanvasZoneDefinition {
  id: CanvasZoneId;
  label: string;
  description: string;
  section: MediaAsset["section"];
  pattern: RegExp;
}

const canvasZoneDefinitions: CanvasZoneDefinition[] = [
  { id: "character", label: "人物", description: "身份、服装与随身物件", section: "character", pattern: /人物|服装|女学生|衣|袜|书包|笔记本/ },
  { id: "street", label: "街道", description: "道路、建筑、店铺与路牌", section: "street", pattern: /地点|建筑|店铺|街道|路牌/ },
  { id: "transport", label: "交通", description: "交通工具、线路与站点", section: "transport", pattern: /交通|电车|黄包车|汽车|坐车|线路|站点/ },
  { id: "cafe", label: "咖啡馆", description: "场所、饮品、价格与陈设", section: "cafe", pattern: /场所|道具|咖啡|食物|物价|家具|饮品|桌椅/ },
  { id: "visual", label: "视觉语言", description: "广告、字体、招牌与海报", section: "visual", pattern: /视觉|广告|字体|招牌|海报|语言/ },
];

function canvasZoneForLane(lane: EvidencePipelineLane): CanvasZoneId {
  const signal = `${lane.dimension} ${lane.keyword}`;
  return canvasZoneDefinitions.find((zone) => zone.pattern.test(signal))?.id ?? "street";
}

function canvasZoneStatus(lanes: EvidencePipelineLane[]): EvidenceStatus {
  if (lanes.some((lane) => lane.status === "anachronism")) return "anachronism";
  if (lanes.some((lane) => lane.status === "verify")) return "verify";
  return "supported";
}

function renderCanvasMediaDetail(asset: MediaAsset): string {
  const imageUrl = normalizeOfficialImageUrl(asset.url);
  const source = sources.get(asset.sourceRef);
  const sourceUrl = safeExternalUrl(source?.uri);
  if (!imageUrl) return "";
  return `<a class="canvas-detail__image" href="${escapeHtml(imageUrl)}" target="_blank" rel="noreferrer">${renderCanvasImage({ imageUrl, alt: asset.alt }, "")}</a><div class="canvas-detail__copy"><span>${escapeHtml(asset.date)}</span><h3>${escapeHtml(asset.title)}</h3>${asset.note ? `<p>${escapeHtml(asset.note)}</p>` : ""}<small>${escapeHtml(source ? `${source.provider} · ${humanDatasetLabel(source.dataset)}` : "馆藏原图")}</small>${sourceUrl ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noreferrer">打开来源</a>` : ""}</div>`;
}

function mergeLaneResearchCandidates(lane: EvidencePipelineLane): void {
  const run = laneResearchRuns.get(lane.id);
  if (!run) return;
  const additions: PipelineCandidate[] = (run.report?.candidates ?? []).map((candidate) => ({
    id: candidate.id,
    kind: "retrieved-candidate",
    title: candidate.title,
    source: candidate.datasetLabel,
    excerpt: candidate.description,
    date: candidate.date,
    url: candidate.uri,
    imageUrl: candidate.imageUrl,
  }));
  additions.push(...(run.publicReport?.candidates ?? []).map((candidate: PublicArchiveCandidate) => ({
    id: candidate.id,
    kind: "retrieved-candidate" as const,
    title: candidate.title,
    source: `公开辅助库 · ${candidate.provider}${candidate.license ? ` · ${candidate.license}` : ""}`,
    excerpt: candidate.description,
    date: candidate.date,
    url: candidate.uri,
    imageUrl: candidate.imageUrl,
  })));
  const seen = new Set(lane.candidates.map((candidate) => candidate.url?.trim() || `${candidate.source}|${candidate.title}`));
  for (const candidate of additions) {
    const key = candidate.url?.trim() || `${candidate.source}|${candidate.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    lane.candidates.push(candidate);
  }
  lane.evidenceSourceCount = lane.candidates.length;
}

function renderLaneResearchAction(lane: EvidencePipelineLane, zone: CanvasZoneId, detailId: string): string {
  if (lane.status === "anachronism") return "";
  const state = laneResearchRuns.get(lane.id);
  const label = state?.running ? "正在追查…" : state?.report ? "再查一轮" : "继续追查";
  const result = state?.failure
    ? `<small class="lane-research-note">${escapeHtml(state.failure)}</small>`
    : state?.report
      ? `<small class="lane-research-note">官方 ${state.report.stats.candidates} 条${state.publicReport?.candidates.length ? ` · 公开辅助 ${state.publicReport.candidates.length} 条` : ""}</small>`
      : "";
  return `${result}<button type="button" class="lane-research-action" data-lane-research="${escapeHtml(lane.id)}" data-lane-query="${escapeHtml(lane.query)}" data-lane-zone="${zone}" data-lane-detail="${detailId}" ${state?.running ? "disabled" : ""}>${label}</button>`;
}

function unifiedProgressElapsed(): number {
  return Math.max(0, Math.floor((Date.now() - unifiedProgress.startedAt) / 1_000));
}

function unifiedProgressHealth(): string {
  const silentSeconds = Math.floor((Date.now() - unifiedProgress.updatedAt) / 1_000);
  if (silentSeconds >= 12) return "当前来源响应较慢 · 到时会自动跳过";
  return "正常运行 · 进度仍在更新";
}

function unifiedProgressCount(): string {
  return unifiedProgress.total > 0 ? `${unifiedProgress.completed}/${unifiedProgress.total}` : "准备中";
}

function unifiedProgressPercent(): number {
  if (unifiedProgress.total <= 0) return 8;
  return Math.max(6, Math.min(100, Math.round(unifiedProgress.completed / unifiedProgress.total * 100)));
}

function updateUnifiedProgressDom(): void {
  const elapsed = `${unifiedProgressElapsed()} 秒`;
  const health = unifiedProgressHealth();
  document.querySelectorAll<HTMLElement>("[data-unified-progress-label]").forEach((node) => { node.textContent = unifiedProgress.label; });
  document.querySelectorAll<HTMLElement>("[data-unified-progress-count]").forEach((node) => { node.textContent = unifiedProgressCount(); });
  document.querySelectorAll<HTMLElement>("[data-unified-progress-elapsed]").forEach((node) => { node.textContent = elapsed; });
  document.querySelectorAll<HTMLElement>("[data-unified-progress-health]").forEach((node) => { node.textContent = health; });
  document.querySelectorAll<HTMLElement>("[data-unified-progress-bar]").forEach((node) => { node.style.width = `${unifiedProgressPercent()}%`; });
  const buildProgress = document.querySelector<HTMLElement>("#build-progress");
  if (buildProgress && unifiedRunning) buildProgress.textContent = `${unifiedProgress.label} · ${unifiedProgressCount()} · ${elapsed}。${health}`;
  const buildButton = document.querySelector<HTMLButtonElement>("#build-scene");
  if (buildButton && unifiedRunning) buildButton.textContent = `BUILDING · ${unifiedProgressElapsed()}s`;
}

function beginUnifiedProgress(): void {
  const now = Date.now();
  unifiedProgress = { phase: "starting", label: "启动考据流水线", completed: 0, total: 1, startedAt: now, updatedAt: now };
  if (unifiedProgressTimer !== undefined) window.clearInterval(unifiedProgressTimer);
  unifiedProgressTimer = window.setInterval(updateUnifiedProgressDom, 1_000);
}

function setUnifiedProgress(progress: Pick<UnifiedProgressState, "phase" | "label" | "completed" | "total">): void {
  unifiedProgress = {
    ...progress,
    completed: Math.max(0, progress.completed),
    total: Math.max(0, progress.total),
    startedAt: unifiedProgress.startedAt,
    updatedAt: Date.now(),
  };
  updateUnifiedProgressDom();
}

function stopUnifiedProgress(): void {
  if (unifiedProgressTimer !== undefined) window.clearInterval(unifiedProgressTimer);
  unifiedProgressTimer = undefined;
}

function renderEvidenceWorkflow(session: ResearchSession, report: RetrievalReport | undefined, running: boolean): string {
  const pipeline = buildEvidencePipeline(session, sources, media, report);
  pipeline.lanes.forEach(mergeLaneResearchCandidates);
  const zonePitch = 236;
  const zoneStartX = 188;
  const zoneY = 126;
  const zoneWidth = 214;
  const branchKeywordY = 430;
  const branchGateY = 538;
  const judgmentY = 586;
  const candidateStartY = 684;
  const candidatePitch = 170;
  const branchLanePitch = 232;
  const nodeWidth = 206;
  const rootCenterX = 92;
  const zones = canvasZoneDefinitions.map((definition, zoneIndex) => ({
    definition,
    zoneIndex,
    lanes: pipeline.lanes.filter((lane) => canvasZoneForLane(lane) === definition.id),
  }));
  const overviewWidth = zoneStartX + (zones.length - 1) * zonePitch + zoneWidth + 90;
  const branchBounds = zones.map(({ zoneIndex, lanes }) => {
    const zoneCenterX = zoneStartX + zoneIndex * zonePitch + zoneWidth / 2;
    const width = Math.max(nodeWidth, Math.max(1, lanes.length) * branchLanePitch);
    const startX = Math.max(50, zoneCenterX - width / 2);
    return { startX, width, endX: startX + width };
  });
  const maxCandidates = Math.max(1, ...pipeline.lanes.map((lane) => running || lane.status === "anachronism" ? 0 : Math.max(1, lane.candidates.length)));
  const stageWidth = Math.max(overviewWidth, ...branchBounds.map((bound) => bound.endX + 180));
  const stageHeight = Math.max(820, candidateStartY + maxCandidates * candidatePitch + 140);
  const lastZoneCenter = zoneStartX + (zones.length - 1) * zonePitch + zoneWidth / 2;
  const edges: string[] = [`<path class="canvas-edge canvas-edge--trunk" d="M ${rootCenterX} 90 V 106 H ${lastZoneCenter}"/>`];
  const nodes: string[] = [];
  const templates: string[] = [];
  const context = [session.parsed.year, session.parsed.location, session.parsed.route.join(" → ")].filter(Boolean).join(" · ");
  const extraction = report?.semanticExtraction;
  const extractionLabel = running ? "正在自动拆解" : extraction?.mode === "structured-ai" ? `${extraction.provider} · ${extraction.model}` : "确定性规则保守核验";
  const rootDetailId = "canvas-detail-root";
  nodes.push(`<button type="button" class="canvas-node canvas-node--root" style="--node-x:24px;--node-y:32px" data-canvas-detail="${rootDetailId}" aria-label="打开剧本场景详情"><span>输入</span><strong>${escapeHtml(context || "场景待拆解")}</strong></button>`);
  templates.push(`<template id="${rootDetailId}"><div class="canvas-detail__copy"><span>原始输入</span><h3>${escapeHtml(context || "场景")}</h3><p>${escapeHtml(session.parsed.rawText)}</p><small>${escapeHtml(extractionLabel)}</small></div></template>`);

  pipeline.lanes.filter((lane) => lane.status === "anachronism").forEach((lane, alertIndex) => {
    const laneIndex = pipeline.lanes.indexOf(lane);
    const x = 190 + alertIndex * 220;
    nodes.push(`<button type="button" class="canvas-alert" style="--node-x:${x}px;--node-y:34px;--node-delay:${alertIndex * 55}ms" data-canvas-detail="canvas-detail-gate-${laneIndex}" aria-label="穿帮警报 ${escapeHtml(lane.keyword)}"><i aria-hidden="true"></i><span>穿帮</span><strong>${escapeHtml(lane.keyword)}</strong></button>`);
  });

  zones.forEach(({ definition, zoneIndex, lanes }, index) => {
    const zoneX = zoneStartX + zoneIndex * zonePitch;
    const zoneCenterX = zoneX + zoneWidth / 2;
    const zoneStatus = running ? "checking" : canvasZoneStatus(lanes);
    const candidateCount = new Set(lanes.flatMap((lane) => lane.candidates.map((candidate) => candidate.id))).size;
    const branch = branchBounds[index]!;
    const curatedAssets = session.relatedMediaRefs
      .map((ref) => media.get(ref))
      .filter((asset): asset is MediaAsset => asset?.section === definition.section)
      .slice(0, 8);
    const candidateVisuals = lanes.flatMap((lane) => lane.candidates.map((candidate) => ({
      lane,
      candidate,
      visual: canvasCandidateVisual(candidate, session, report),
    }))).filter((item): item is { lane: EvidencePipelineLane; candidate: PipelineCandidate; visual: CanvasCandidateVisual } => Boolean(item.visual));
    const zoneVisuals: Array<{ visual: CanvasCandidateVisual; detailId: string }> = [];
    for (const asset of curatedAssets) {
      const imageUrl = normalizeOfficialImageUrl(asset.url);
      if (!imageUrl || zoneVisuals.some((item) => item.visual.imageUrl === imageUrl)) continue;
      const detailId = `canvas-detail-zone-media-${definition.id}-${zoneVisuals.length}`;
      zoneVisuals.push({ visual: { imageUrl, alt: asset.alt }, detailId });
      templates.push(`<template id="${detailId}">${renderCanvasMediaDetail(asset)}</template>`);
    }
    for (const item of candidateVisuals) {
      if (zoneVisuals.some((entry) => entry.visual.imageUrl === item.visual.imageUrl)) continue;
      const laneIndex = pipeline.lanes.indexOf(item.lane);
      const candidateIndex = item.lane.candidates.indexOf(item.candidate);
      zoneVisuals.push({ visual: item.visual, detailId: `canvas-detail-candidate-${laneIndex}-${candidateIndex}` });
    }
    const cover = zoneVisuals[0]?.visual;
    const zoneDetailId = `canvas-detail-zone-${definition.id}`;
    const zoneGallery = zoneVisuals.slice(0, 6).map((item) => `<button type="button" data-canvas-detail="${item.detailId}" aria-label="打开${escapeHtml(item.visual.alt)}">${renderCanvasImage(item.visual, "")}</button>`).join("");
    const zoneSummary = lanes.length ? `${lanes.length} 个制作问题 · ${candidateCount} 个候选` : "尚未拆出制作问题";

    edges.push(`<path class="canvas-edge canvas-edge--enter" style="--edge-delay:${zoneIndex * 70}ms" d="M ${zoneCenterX} 106 V ${zoneY}"/>`);
    nodes.push(`<button type="button" class="canvas-node canvas-zone ${cover ? "canvas-zone--media" : "canvas-zone--text"}" style="--node-x:${zoneX}px;--node-y:${zoneY}px;--node-delay:${zoneIndex * 70}ms" data-canvas-zone="${definition.id}" data-zone-step="${String(zoneIndex + 1).padStart(2, "0")}" data-zone-focus-x="${Math.max(0, branch.startX - 80)}" data-zone-focus-y="392" data-zone-focus-width="${branch.width + 160}" data-zone-focus-height="650" aria-label="展开${escapeHtml(definition.label)}制作方案">${cover ? renderCanvasImage(cover, "canvas-zone__image", true) : ""}<span><strong>${escapeHtml(definition.label)}</strong><small>${lanes.length} 问题 · ${candidateCount} 候选</small></span></button>`);
    nodes.push(`<button type="button" class="canvas-signal canvas-zone-signal canvas-signal--${zoneStatus}" style="--node-x:${zoneX + zoneWidth - 28}px;--node-y:${zoneY + 9}px;--node-delay:${120 + zoneIndex * 70}ms" data-canvas-zone-signal="${definition.id}" data-canvas-detail="${zoneDetailId}" aria-label="${escapeHtml(definition.label)}：${running ? "正在核验" : pipelineGateLabels[canvasZoneStatus(lanes)]}"><span aria-hidden="true"></span></button>`);
    templates.push(`<template id="${zoneDetailId}">${zoneGallery ? `<div class="canvas-detail__gallery">${zoneGallery}</div>` : ""}<div class="canvas-detail__verdict canvas-detail__verdict--${zoneStatus}"><i aria-hidden="true"></i><span>${running ? "正在核验" : pipelineGateLabels[canvasZoneStatus(lanes)]}</span></div><div class="canvas-detail__copy"><span>${escapeHtml(definition.description)}</span><h3>${escapeHtml(definition.label)}</h3><p>${escapeHtml(zoneSummary)}</p><small>点击区域卡片，画布会自动聚焦并展开具体方案。</small></div></template>`);

    if (!lanes.length) return;
    const firstLaneCenter = branch.startX + nodeWidth / 2;
    const lastLaneCenter = branch.startX + (lanes.length - 1) * branchLanePitch + nodeWidth / 2;
    edges.push(`<path class="canvas-edge canvas-edge--enter canvas-branch" data-canvas-zone-branch="${definition.id}" d="M ${zoneCenterX} ${zoneY + 160} V 385 H ${firstLaneCenter} M ${firstLaneCenter} 385 H ${lastLaneCenter}"/>`);
    lanes.forEach((lane, laneInZoneIndex) => {
      const laneIndex = pipeline.lanes.indexOf(lane);
      const x = branch.startX + laneInZoneIndex * branchLanePitch;
      const centerX = x + nodeWidth / 2;
      const visibleStatus = running ? "checking" : lane.status;
      const keywordDetailId = `canvas-detail-keyword-${laneIndex}`;
      const gateDetailId = `canvas-detail-gate-${laneIndex}`;
      const judgmentDetailId = `canvas-detail-judgment-${laneIndex}`;
      const visuals = lane.candidates
        .map((candidate) => ({ candidate, visual: canvasCandidateVisual(candidate, session, report) }))
        .filter((item): item is { candidate: PipelineCandidate; visual: CanvasCandidateVisual } => Boolean(item.visual))
        .slice(0, 4);
      const keywordGallery = visuals.length ? `<div class="canvas-detail__gallery">${visuals.map(({ candidate, visual }) => `<button type="button" data-canvas-detail="canvas-detail-candidate-${laneIndex}-${lane.candidates.indexOf(candidate)}" aria-label="打开${escapeHtml(candidate.title)}">${renderCanvasImage(visual, "")}</button>`).join("")}</div>` : "";
      const continueAction = running ? "" : renderLaneResearchAction(lane, definition.id, keywordDetailId);

      edges.push(`<path class="canvas-edge canvas-edge--enter canvas-branch" data-canvas-zone-branch="${definition.id}" style="--edge-delay:${laneInZoneIndex * 45}ms" d="M ${centerX} 385 V ${branchKeywordY}"/>`);
      edges.push(`<path class="canvas-edge canvas-edge--${visibleStatus} canvas-branch" data-canvas-zone-branch="${definition.id}" style="--edge-delay:${140 + laneInZoneIndex * 45}ms" d="M ${centerX} ${branchKeywordY + 72} V ${branchGateY + 11}"/>`);
      nodes.push(`<button type="button" class="canvas-node canvas-node--keyword canvas-branch" data-canvas-zone-branch="${definition.id}" style="--node-x:${x}px;--node-y:${branchKeywordY}px;--node-delay:${laneInZoneIndex * 45}ms" data-canvas-detail="${keywordDetailId}" aria-label="打开制作问题 ${escapeHtml(lane.keyword)}"><strong>${escapeHtml(lane.keyword)}</strong></button>`);
      nodes.push(`<button type="button" class="canvas-signal canvas-signal--${visibleStatus} canvas-branch" data-canvas-zone-branch="${definition.id}" style="--node-x:${centerX - 11}px;--node-y:${branchGateY}px;--node-delay:${140 + laneInZoneIndex * 45}ms" data-canvas-detail="${gateDetailId}" aria-label="${escapeHtml(lane.keyword)}：${running ? "正在核验" : pipelineGateLabels[lane.status]}"><span aria-hidden="true"></span></button>`);
      templates.push(`<template id="${keywordDetailId}">${keywordGallery}<div class="canvas-detail__copy"><span>${escapeHtml(lane.dimension)}</span><h3>${escapeHtml(lane.keyword)}</h3><p>${escapeHtml(lane.reason)}</p><small>${escapeHtml(lane.query || "检索式待生成")}</small>${continueAction}</div></template>`);
      templates.push(`<template id="${gateDetailId}"><div class="canvas-detail__verdict canvas-detail__verdict--${visibleStatus}"><i aria-hidden="true"></i><span>${running ? "正在核对" : pipelineGateLabels[lane.status]}</span></div><div class="canvas-detail__copy"><h3>${escapeHtml(lane.keyword)}</h3><p>${escapeHtml(running ? `正在核对“${lane.keyword}”的年代、地域、身份与流通边界。` : lane.reason)}</p>${running ? "" : `<button type="button" data-evidence="${escapeHtml(lane.claimId)}">看判断与依据</button>${renderLaneResearchAction(lane, definition.id, gateDetailId)}`}</div></template>`);

      const judgment = lane.productionJudgment;
      const judgmentState = running ? "checking" : judgment?.state ?? (lane.status === "anachronism" ? "avoid" : "hold");
      const judgmentLabel = running ? unifiedProgress.label : judgment ? productionJudgmentLabels[judgment.state] : lane.status === "anachronism" ? "停止采用" : "证据待补";
      edges.push(`<path class="canvas-edge canvas-edge--${running ? "checking" : "judgment"} canvas-branch" data-canvas-zone-branch="${definition.id}" style="--edge-delay:${210 + laneInZoneIndex * 45}ms" d="M ${centerX} ${branchGateY + 22} V ${judgmentY}"/>`);
      nodes.push(`<button type="button" class="canvas-node canvas-node--judgment canvas-node--judgment-${judgmentState} canvas-branch" data-canvas-zone-branch="${definition.id}" style="--node-x:${x}px;--node-y:${judgmentY}px;--node-delay:${210 + laneInZoneIndex * 45}ms" data-canvas-detail="${judgmentDetailId}" aria-label="制作判断：${escapeHtml(judgmentLabel)}" ${running ? "aria-busy=\"true\"" : ""}><span>${running ? "当前步骤" : "制作判断"}</span><strong ${running ? "data-unified-progress-label" : ""}>${escapeHtml(judgmentLabel)}</strong></button>`);
      if (running) {
        templates.push(`<template id="${judgmentDetailId}"><div class="canvas-detail__verdict canvas-detail__verdict--checking"><i aria-hidden="true"></i><span>正在形成制作方案</span></div><div class="canvas-detail__copy"><h3>${escapeHtml(lane.keyword)}</h3><p>系统正在把官方史料、公开搜索结果与年代边界合并成可执行判断。</p><small>完成后会自动替换成可采用、暂用、待定或避免采用，不需要再次点击。</small></div></template>`);
        const loadingDetailId = `canvas-detail-loading-${laneIndex}`;
        edges.push(`<path class="canvas-edge canvas-edge--checking canvas-branch" data-canvas-zone-branch="${definition.id}" style="--edge-delay:${260 + laneInZoneIndex * 45}ms" d="M ${centerX} ${judgmentY + 72} V ${candidateStartY}"/>`);
        nodes.push(`<button type="button" class="canvas-node canvas-node--queue canvas-branch" data-canvas-zone-branch="${definition.id}" style="--node-x:${x}px;--node-y:${candidateStartY}px;--node-delay:${270 + laneInZoneIndex * 45}ms" data-canvas-detail="${loadingDetailId}" aria-label="候选材料正在自动汇总" aria-busy="true"><span>已运行 <b data-unified-progress-elapsed>${unifiedProgressElapsed()} 秒</b></span><strong data-unified-progress-count>${escapeHtml(unifiedProgressCount())}</strong></button>`);
        templates.push(`<template id="${loadingDetailId}"><div class="canvas-detail__copy"><span>候选材料</span><h3>正在自动汇总</h3><p>馆藏原图、报刊、名录、公开档案与可回查原文会在这里自动展开。</p><small>有图片就显示图片；只有文字就保持文字。</small></div></template>`);
        return;
      }
      if (judgment) templates.push(`<template id="${judgmentDetailId}">${renderProductionJudgmentDetail(lane, report)}</template>`);
      else templates.push(`<template id="${judgmentDetailId}"><div class="canvas-detail__verdict canvas-detail__verdict--${lane.status}"><i aria-hidden="true"></i><span>${escapeHtml(judgmentLabel)}</span></div><div class="canvas-detail__copy"><h3>${escapeHtml(lane.keyword)}</h3><p>${escapeHtml(lane.reason)}</p><small>当前没有足够材料形成更具体的制作方案。</small></div></template>`);

      if (lane.status === "anachronism") return;
      if (!lane.candidates.length) {
        edges.push(`<path class="canvas-edge canvas-edge--verify canvas-branch" data-canvas-zone-branch="${definition.id}" d="M ${centerX} ${judgmentY + 72} V ${candidateStartY}"/>`);
        nodes.push(`<button type="button" class="canvas-node canvas-node--empty canvas-branch" data-canvas-zone-branch="${definition.id}" style="--node-x:${x}px;--node-y:${candidateStartY}px" data-lane-research="${escapeHtml(lane.id)}" data-lane-query="${escapeHtml(lane.query)}" data-lane-zone="${definition.id}" data-lane-detail="${keywordDetailId}" aria-label="继续追查${escapeHtml(lane.keyword)}"><strong>+</strong></button>`);
        return;
      }
      lane.candidates.forEach((candidate, candidateIndex) => {
        const visual = canvasCandidateVisual(candidate, session, report);
        const candidateY = candidateStartY + candidateIndex * candidatePitch;
        const candidateHeight = visual ? 156 : 88;
        const previousBottom = candidateIndex === 0 ? judgmentY + 72 : candidateStartY + (candidateIndex - 1) * candidatePitch + (canvasCandidateVisual(lane.candidates[candidateIndex - 1]!, session, report) ? 156 : 88);
        const detailId = `canvas-detail-candidate-${laneIndex}-${candidateIndex}`;
        edges.push(`<path class="canvas-edge canvas-edge--${lane.status} canvas-branch" data-canvas-zone-branch="${definition.id}" style="--edge-delay:${260 + laneInZoneIndex * 45 + candidateIndex * 55}ms" d="M ${centerX} ${previousBottom} V ${candidateY}"/>`);
        nodes.push(`<button type="button" class="canvas-node canvas-node--candidate ${visual ? "canvas-node--media" : "canvas-node--text"} canvas-branch" data-canvas-zone-branch="${definition.id}" style="--node-x:${x}px;--node-y:${candidateY}px;--node-delay:${300 + laneInZoneIndex * 45 + candidateIndex * 55}ms;--node-height:${candidateHeight}px" data-canvas-detail="${detailId}" aria-label="打开候选 ${escapeHtml(candidate.title)}">${visual ? renderCanvasImage(visual, "canvas-node__image") : ""}<i class="canvas-node__light canvas-node__light--${lane.status}" aria-hidden="true"></i><span>${String(candidateIndex + 1).padStart(2, "0")}</span><strong>${escapeHtml(candidate.title)}</strong></button>`);
        templates.push(`<template id="${detailId}">${renderCanvasCandidateDetail(candidate, visual, lane)}</template>`);
      });
    });
  });

  const statusSummary = `<div class="canvas-status" aria-label="${running ? "正在核验" : `${pipeline.supported} 项通过，${pipeline.verify} 项待核，${pipeline.blocked} 项停止`}"><span class="canvas-status__supported"><i></i><b>${running ? "核验中" : `${pipeline.supported} 可用`}</b></span><span class="canvas-status__verify"><i></i><b>${running ? "" : `${pipeline.verify} 待核`}</b></span><span class="canvas-status__blocked"><i></i><b>${running ? "" : `${pipeline.blocked} 穿帮`}</b></span></div>`;
  const expansion = report?.researchExpansion;
  const judgedLaneCount = pipeline.lanes.filter((lane) => Boolean(lane.productionJudgment)).length;
  const expansionSummary = !running && expansion ? `<span class="canvas-expansion-summary">官方 ${report?.stats.candidates ?? 0} · 公开 ${expansion.stats.candidates} · 制作判断 ${judgedLaneCount}/${pipeline.lanes.length}</span>` : "";
  const runProgress = running ? `<div class="canvas-run-progress" aria-live="polite"><div><strong data-unified-progress-label>${escapeHtml(unifiedProgress.label)}</strong><span data-unified-progress-count>${escapeHtml(unifiedProgressCount())}</span><time data-unified-progress-elapsed>${unifiedProgressElapsed()} 秒</time></div><div class="canvas-run-progress__track" aria-hidden="true"><i data-unified-progress-bar style="width:${unifiedProgressPercent()}%"></i></div><small data-unified-progress-health>${escapeHtml(unifiedProgressHealth())}</small></div>` : "";
  return `<section class="evidence-workflow evidence-workflow--${running ? "running" : "complete"}" id="board-decisions" aria-labelledby="evidence-workflow-title">
    <header class="evidence-workflow__header"><div><p>制作流水线</p><h2 id="evidence-workflow-title">5 个制作工位</h2>${expansionSummary}${runProgress}</div>${statusSummary}<div class="canvas-controls"><button type="button" data-canvas-action="zoom-out" aria-label="缩小">−</button><output data-canvas-scale>100%</output><button type="button" data-canvas-action="zoom-in" aria-label="放大">+</button><button type="button" data-canvas-action="fit">全部</button></div></header>
    <div class="research-canvas" data-canvas-viewport data-active-zone="" tabindex="0" aria-label="可拖动和缩放的制作决策画布">
      <div class="research-canvas__hint"><span>点一个工位，展开关键词 → 史料核验 → 制作判断 → 候选材料</span><kbd>拖动画布 · 滚轮移动 · ⌘/Ctrl 滚轮缩放</kbd></div>
      <div class="research-canvas__stage" data-canvas-stage data-overview-width="${overviewWidth}" data-overview-height="320" style="width:${stageWidth}px;height:${stageHeight}px">
        <svg class="canvas-edges" width="${stageWidth}" height="${stageHeight}" viewBox="0 0 ${stageWidth} ${stageHeight}" aria-hidden="true">${edges.join("")}</svg>
        ${nodes.join("")}
      </div>
      <aside class="canvas-inspector" data-canvas-inspector hidden aria-hidden="true"><header><span>节点详情</span><button type="button" data-canvas-close aria-label="关闭详情">×</button></header><div data-canvas-inspector-content></div></aside>
      <div class="canvas-templates" hidden>${templates.join("")}</div>
    </div>
  </section>`;
}

const costumeDirectionLabels: Record<CostumeDirection, string> = {
  restrained: "克制",
  everyday: "日常",
  fashionable: "摩登",
};

function resetCostumeStudio(): void {
  if (costumeGenerationTimer !== undefined) window.clearInterval(costumeGenerationTimer);
  costumeGenerationTimer = undefined;
  costumeDirection = "everyday";
  costumeSelectionScene = "";
  selectedCostumeReferenceIds = new Set();
  costumeGeneration = { status: "idle" };
}

function costumeReferenceOptions(session: ResearchSession, report?: RetrievalReport): CostumeReferenceOption[] {
  const pipeline = buildEvidencePipeline(session, sources, media, report);
  pipeline.lanes.forEach(mergeLaneResearchCandidates);
  const seen = new Set<string>();
  const options: CostumeReferenceOption[] = [];
  for (const lane of pipeline.lanes.filter((item) => canvasZoneForLane(item) === "character")) {
    for (const candidate of lane.candidates) {
      const visual = canvasCandidateVisual(candidate, session, report);
      if (!visual || seen.has(visual.imageUrl)) continue;
      seen.add(visual.imageUrl);
      options.push({
        id: candidate.id,
        title: candidate.title,
        source: humanDatasetLabel(candidate.source),
        date: candidate.date,
        imageUrl: visual.imageUrl,
      });
    }
  }
  return options.slice(0, 8);
}

function syncCostumeSelection(session: ResearchSession, references: CostumeReferenceOption[]): void {
  const sceneKey = session.parsed.rawText;
  if (costumeSelectionScene !== sceneKey) {
    costumeSelectionScene = sceneKey;
    selectedCostumeReferenceIds = new Set(references.slice(0, 2).map((reference) => reference.id));
    costumeGeneration = { status: "idle" };
    return;
  }
  const validIds = new Set(references.map((reference) => reference.id));
  selectedCostumeReferenceIds = new Set([...selectedCostumeReferenceIds].filter((id) => validIds.has(id)));
}

function renderCostumePreview(references: CostumeReferenceOption[]): string {
  const selectedCount = references.filter((reference) => selectedCostumeReferenceIds.has(reference.id)).length;
  const selectionRequired = references.length > 0 && selectedCount === 0;
  let body = `<div class="costume-preview__empty"><strong>选择参考</strong><span>生成正面、背面和服装细节</span></div>`;
  if (costumeGeneration.status === "running") {
    const elapsed = Math.max(0, Math.floor((Date.now() - (costumeGeneration.startedAt ?? Date.now())) / 1_000));
    body = `<div class="costume-preview__running" aria-live="polite"><strong>AI 正在绘制服装</strong><span><b data-costume-elapsed>${elapsed}</b> 秒 · 最长 150 秒</span><i aria-hidden="true"></i><small data-costume-generation-health>${elapsed >= 45 ? "图片仍在绘制，完成后会自动出现" : "正在读取所选原图与史料约束"}</small></div>`;
  } else if (costumeGeneration.status === "done" && costumeGeneration.result) {
    body = `<figure class="costume-preview__result"><img src="${escapeHtml(costumeGeneration.result.imageUrl)}" alt="AI 生成的历史服装概念图" decoding="async"><figcaption><strong>${escapeHtml(costumeGeneration.result.disclosure)}</strong><span>${costumeGeneration.result.usedReferenceCount} 张原图约束 · ${escapeHtml(costumeDirectionLabels[costumeDirection])}${costumeGeneration.result.cached ? " · 本机缓存" : ""}</span></figcaption></figure>`;
  } else if (costumeGeneration.status === "error") {
    body = `<div class="costume-preview__error"><strong>没有生成成功</strong><span>${escapeHtml(costumeGeneration.error ?? "图片模型暂时不可用。")}</span></div>`;
  }
  const actionLabel = costumeGeneration.status === "running" ? "生成中…" : costumeGeneration.status === "done" ? "重新生成" : "生成服装图";
  return `${body}<button type="button" id="generate-costume" ${costumeGeneration.status === "running" || selectionRequired ? "disabled" : ""}>${actionLabel}</button>`;
}

function renderCostumeStudio(session: ResearchSession, report?: RetrievalReport): string {
  const references = costumeReferenceOptions(session, report);
  syncCostumeSelection(session, references);
  const selectedCount = references.filter((reference) => selectedCostumeReferenceIds.has(reference.id)).length;
  const directionButtons = (Object.entries(costumeDirectionLabels) as Array<[CostumeDirection, string]>).map(([direction, label]) => `<button type="button" data-costume-direction="${direction}" aria-pressed="${costumeDirection === direction}">${label}</button>`).join("");
  const referenceCards = references.length
    ? references.map((reference) => `<button type="button" class="costume-reference${selectedCostumeReferenceIds.has(reference.id) ? " is-selected" : ""}" data-costume-reference="${escapeHtml(reference.id)}" aria-pressed="${selectedCostumeReferenceIds.has(reference.id)}"><img src="${escapeHtml(reference.imageUrl)}" alt="${escapeHtml(reference.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer"><i aria-hidden="true"></i><span><strong>${escapeHtml(reference.title)}</strong><small>${escapeHtml([reference.date, reference.source].filter(Boolean).join(" · "))}</small></span></button>`).join("")
    : `<p class="costume-reference-empty">当前没有可回查的人物原图；仍可按文字证据生成，但可信度会更低。</p>`;
  return `<section class="costume-studio" id="costume-studio" aria-labelledby="costume-studio-title">
    <header><div><p>服装交付</p><h2 id="costume-studio-title">选参考，生成服装</h2></div><span>历史原图约束 → AI 创作方案</span></header>
    <div class="costume-studio__workspace">
      <section class="costume-reference-picker" aria-label="服装参考选择">
        <div class="costume-direction" aria-label="服装方向">${directionButtons}</div>
        <div class="costume-reference-grid">${referenceCards}</div>
        <p class="costume-selection-count" data-costume-selection-count>${references.length ? `已选 ${selectedCount} / ${references.length}` : "仅使用文字证据"}</p>
      </section>
      <section class="costume-preview" id="costume-preview">${renderCostumePreview(references)}</section>
    </div>
    <footer><span>历史原图用于约束</span><span>AI 图用于创作</span><span>穿帮项不会进入提示词</span></footer>
  </section>`;
}

function updateCostumeGenerationClock(): void {
  if (costumeGeneration.status !== "running" || !costumeGeneration.startedAt) return;
  const elapsed = Math.max(0, Math.floor((Date.now() - costumeGeneration.startedAt) / 1_000));
  document.querySelectorAll<HTMLElement>("[data-costume-elapsed]").forEach((node) => { node.textContent = String(elapsed); });
  document.querySelectorAll<HTMLElement>("[data-costume-generation-health]").forEach((node) => {
    node.textContent = elapsed >= 45 ? "图片仍在绘制，完成后会自动出现" : "正在读取所选原图与史料约束";
  });
}

function refreshCostumeStudio(): void {
  const references = costumeReferenceOptions(currentSession, currentRetrieval);
  document.querySelectorAll<HTMLButtonElement>("[data-costume-reference]").forEach((button) => {
    const selected = Boolean(button.dataset.costumeReference && selectedCostumeReferenceIds.has(button.dataset.costumeReference));
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.querySelectorAll<HTMLButtonElement>("[data-costume-direction]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.costumeDirection === costumeDirection));
  });
  const count = document.querySelector<HTMLElement>("[data-costume-selection-count]");
  const selectedCount = references.filter((reference) => selectedCostumeReferenceIds.has(reference.id)).length;
  if (count) count.textContent = references.length ? `已选 ${selectedCount} / ${references.length}` : "仅使用文字证据";
  const preview = document.querySelector<HTMLElement>("#costume-preview");
  if (preview) preview.innerHTML = renderCostumePreview(references);
}

function costumeGenerationInput(references: CostumeReferenceOption[]): object {
  const pipeline = buildEvidencePipeline(currentSession, sources, media, currentRetrieval);
  const characterLanes = pipeline.lanes.filter((lane) => canvasZoneForLane(lane) === "character");
  const constraints = characterLanes.flatMap((lane) => {
    const facts = lane.productionJudgment?.facts.map((fact) => fact.text) ?? [];
    const action = lane.productionJudgment?.action;
    return [...facts, action || lane.reason].filter(Boolean);
  });
  const exclusions = pipeline.lanes.filter((lane) => lane.status === "anachronism").map((lane) => `${lane.keyword}：${lane.reason}`);
  return {
    scene: currentSession.parsed.rawText,
    year: currentSession.parsed.year,
    location: currentSession.parsed.location,
    character: currentSession.parsed.character,
    season: currentSession.parsed.season,
    direction: costumeDirection,
    references: references.filter((reference) => selectedCostumeReferenceIds.has(reference.id)).map(({ title, source, date, imageUrl }) => ({ title, source, date, imageUrl })),
    constraints,
    exclusions,
  };
}

async function generateCostume(): Promise<void> {
  if (costumeGeneration.status === "running") return;
  const references = costumeReferenceOptions(currentSession, currentRetrieval);
  if (references.length && !references.some((reference) => selectedCostumeReferenceIds.has(reference.id))) return;
  costumeGeneration = { status: "running", startedAt: Date.now() };
  refreshCostumeStudio();
  if (costumeGenerationTimer !== undefined) window.clearInterval(costumeGenerationTimer);
  costumeGenerationTimer = window.setInterval(updateCostumeGenerationClock, 1_000);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 160_000);
  try {
    const response = await fetch("/api/costume-generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(costumeGenerationInput(references)),
      signal: controller.signal,
    });
    const payload = await response.json() as CostumeGenerationResult | { error?: string };
    if (!response.ok || !("schemaVersion" in payload) || payload.schemaVersion !== "1.0.0") {
      throw new Error("error" in payload && payload.error ? payload.error : `图片服务返回 ${response.status}`);
    }
    costumeGeneration = { status: "done", result: payload };
  } catch (error) {
    const message = error instanceof DOMException && error.name === "AbortError"
      ? "图片生成超过 160 秒，已停止等待。"
      : error instanceof Error ? error.message : "图片模型暂时不可用。";
    costumeGeneration = { status: "error", error: message };
  } finally {
    window.clearTimeout(timeout);
    if (costumeGenerationTimer !== undefined) window.clearInterval(costumeGenerationTimer);
    costumeGenerationTimer = undefined;
    refreshCostumeStudio();
  }
}

interface VisualStudioConfig {
  label: string;
  title: string;
  zone: CanvasZoneId;
  defaultDirection: SceneVisualDirection;
  directions: ReadonlyArray<readonly [SceneVisualDirection, string]>;
  action: string;
  progress: string;
  preview: string;
  empty: string;
  landscapeReferences: boolean;
}

const visualStudioOrder: VisualStudioId[] = ["costume", "street", "transport", "cafe", "visual"];
const visualStudioConfig: Record<VisualStudioId, VisualStudioConfig> = {
  costume: {
    label: "服装",
    title: "选参考，生成服装",
    zone: "character",
    defaultDirection: "costume-everyday",
    directions: [["costume-restrained", "克制"], ["costume-everyday", "日常"], ["costume-fashionable", "摩登"]],
    action: "生成服装图",
    progress: "AI 正在绘制服装",
    preview: "生成正面、背面和服装细节",
    empty: "当前没有可回查的人物原图；仍可按文字证据生成，但可信度会更低。",
    landscapeReferences: false,
  },
  street: {
    label: "街道",
    title: "选参考，生成街景",
    zone: "street",
    defaultDirection: "street-faithful",
    directions: [["street-faithful", "史料优先"], ["street-lived-in", "日常密度"], ["street-cinematic", "电影调度"]],
    action: "生成街景图",
    progress: "AI 正在搭建街景",
    preview: "生成主街景、建筑、路面和招牌细节",
    empty: "当前没有同地点街景原图；仍可按文字证据做保守布景，但不会伪装成同机位复原。",
    landscapeReferences: true,
  },
  transport: {
    label: "交通",
    title: "选参考，生成交通方案",
    zone: "transport",
    defaultDirection: "transport-commute",
    directions: [["transport-conservative", "最稳方案"], ["transport-commute", "通学路线"], ["transport-busy", "繁忙街面"]],
    action: "生成交通图",
    progress: "AI 正在组织交通",
    preview: "生成车辆、乘坐关系和构造细节",
    empty: "当前没有可回查的交通原图；仍可按已核实车型生成，但不写死线路与站名。",
    landscapeReferences: true,
  },
  cafe: {
    label: "咖啡馆",
    title: "选参考，生成室内",
    zone: "cafe",
    defaultDirection: "cafe-everyday",
    directions: [["cafe-modest", "克制"], ["cafe-everyday", "日常"], ["cafe-fashionable", "摩登"]],
    action: "生成咖啡馆图",
    progress: "AI 正在布置咖啡馆",
    preview: "生成室内、桌椅、柜台与桌面道具",
    empty: "当前没有目标店室内原图；可以用相邻年份同类空间作约束，但会明确标成创作方案。",
    landscapeReferences: true,
  },
  visual: {
    label: "视觉",
    title: "选参考，生成视觉板",
    zone: "visual",
    defaultDirection: "visual-street",
    directions: [["visual-newspaper", "报刊广告"], ["visual-street", "街道招牌"], ["visual-cinema", "电影海报"]],
    action: "生成视觉板",
    progress: "AI 正在提取视觉语言",
    preview: "生成招牌、版式、字重与印刷质感",
    empty: "当前没有可回查的广告或海报原图；仅能生成低置信度视觉草案。",
    landscapeReferences: true,
  },
};

function freshVisualStudioState(id: VisualStudioId, selectedReferenceIds = new Set<string>()): VisualStudioState {
  return { direction: visualStudioConfig[id].defaultDirection, selectedReferenceIds, generation: { status: "idle" } };
}

function visualStudioState(id: VisualStudioId): VisualStudioState {
  const existing = visualStudioStates.get(id);
  if (existing) return existing;
  const created = freshVisualStudioState(id);
  visualStudioStates.set(id, created);
  return created;
}

function resetVisualStudios(): void {
  resetCostumeStudio();
  if (visualGenerationTimer !== undefined) window.clearInterval(visualGenerationTimer);
  visualGenerationTimer = undefined;
  activeVisualStudio = "costume";
  visualSelectionScene = "";
  visualStudioStates = new Map(visualStudioOrder.map((id) => [id, freshVisualStudioState(id)]));
  fullSceneGeneration = { status: "idle", completed: 0, total: visualStudioOrder.length };
}

function visualReferenceOptions(session: ResearchSession, studioId: VisualStudioId, report?: RetrievalReport): VisualReferenceOption[] {
  const config = visualStudioConfig[studioId];
  const pipeline = buildEvidencePipeline(session, sources, media, report);
  pipeline.lanes.forEach(mergeLaneResearchCandidates);
  const seen = new Set<string>();
  const options: VisualReferenceOption[] = [];
  for (const lane of pipeline.lanes.filter((item) => canvasZoneForLane(item) === config.zone)) {
    for (const candidate of lane.candidates) {
      const visual = canvasCandidateVisual(candidate, session, report);
      if (!visual || seen.has(visual.imageUrl)) continue;
      seen.add(visual.imageUrl);
      options.push({ id: candidate.id, title: candidate.title, source: humanDatasetLabel(candidate.source), date: candidate.date, imageUrl: visual.imageUrl });
    }
  }
  for (const mediaRef of session.relatedMediaRefs) {
    const asset = media.get(mediaRef);
    if (!asset || asset.section !== config.zone) continue;
    const imageUrl = normalizeOfficialImageUrl(asset.url);
    if (!imageUrl || seen.has(imageUrl)) continue;
    const source = sources.get(asset.sourceRef);
    seen.add(imageUrl);
    options.push({ id: asset.id, title: asset.title, source: source ? `${source.provider} / ${humanDatasetLabel(source.dataset)}` : "馆藏原图", date: asset.date, imageUrl });
  }
  return options.slice(0, 9);
}

function syncVisualStudioSelections(session: ResearchSession, report?: RetrievalReport): void {
  const sceneKey = session.parsed.rawText;
  if (visualSelectionScene !== sceneKey) {
    visualSelectionScene = sceneKey;
    visualStudioStates = new Map(visualStudioOrder.map((id) => {
      const references = visualReferenceOptions(session, id, report);
      return [id, freshVisualStudioState(id, new Set(references.slice(0, 2).map((reference) => reference.id)))];
    }));
    return;
  }
  for (const id of visualStudioOrder) {
    const state = visualStudioState(id);
    const validIds = new Set(visualReferenceOptions(session, id, report).map((reference) => reference.id));
    state.selectedReferenceIds = new Set([...state.selectedReferenceIds].filter((referenceId) => validIds.has(referenceId)));
  }
}

function activeVisualDirectionLabel(studioId: VisualStudioId): string {
  const state = visualStudioState(studioId);
  return visualStudioConfig[studioId].directions.find(([direction]) => direction === state.direction)?.[1] ?? "默认";
}

function anyVisualGenerating(): boolean {
  return [...visualStudioStates.values()].some((state) => state.generation.status === "running");
}

function fullSceneStatusCopy(): { title: string; detail: string; percent: number } {
  const runningLabels = visualStudioOrder
    .filter((id) => visualStudioState(id).generation.status === "running")
    .map((id) => visualStudioConfig[id].label);
  const failed = visualStudioOrder.filter((id) => visualStudioState(id).generation.status === "error").length;
  if (fullSceneGeneration.status === "running") {
    return {
      title: `正在生成完整场景 ${fullSceneGeneration.completed}/${fullSceneGeneration.total}`,
      detail: runningLabels.length ? runningLabels.join(" · ") : "准备制作资料",
      percent: Math.max(4, Math.round(fullSceneGeneration.completed / fullSceneGeneration.total * 100)),
    };
  }
  if (fullSceneGeneration.status === "done") return { title: "完整场景已生成", detail: "五套制作结果已经就位", percent: 100 };
  if (fullSceneGeneration.status === "partial") return { title: `完整场景完成 ${fullSceneGeneration.completed}/${fullSceneGeneration.total}`, detail: `${failed} 项生成失败，可在对应节点重新生成`, percent: Math.round(fullSceneGeneration.completed / fullSceneGeneration.total * 100) };
  return { title: "完整场景待生成", detail: "BUILD SCENE 会自动完成下面五项", percent: 0 };
}

function renderVisualPreview(studioId: VisualStudioId, references: VisualReferenceOption[]): string {
  const config = visualStudioConfig[studioId];
  const state = visualStudioState(studioId);
  const selectedCount = references.filter((reference) => state.selectedReferenceIds.has(reference.id)).length;
  const selectionRequired = references.length > 0 && selectedCount === 0;
  const anotherRunning = anyVisualGenerating() && state.generation.status !== "running";
  let body = `<div class="costume-preview__empty"><strong>选择参考</strong><span>${escapeHtml(config.preview)}</span></div>`;
  if (state.generation.status === "running") {
    const elapsed = Math.max(0, Math.floor((Date.now() - (state.generation.startedAt ?? Date.now())) / 1_000));
    body = `<div class="costume-preview__running" aria-live="polite"><strong>${escapeHtml(config.progress)}</strong><span><b data-visual-elapsed>${elapsed}</b> 秒 · 最长 240 秒</span><i aria-hidden="true"></i><small data-visual-generation-health>${elapsed >= 45 ? "图片仍在绘制，完成后会自动出现" : "正在读取所选原图与史料约束"}</small></div>`;
  } else if (state.generation.status === "done" && state.generation.result) {
    body = `<figure class="costume-preview__result"><img src="${escapeHtml(state.generation.result.imageUrl)}" alt="AI 生成的${escapeHtml(config.label)}制作图" decoding="async"><figcaption><strong>${escapeHtml(state.generation.result.disclosure)}</strong><span>${state.generation.result.usedReferenceCount} 张原图约束 · ${escapeHtml(activeVisualDirectionLabel(studioId))}${state.generation.result.cached ? " · 本机缓存" : ""}</span></figcaption></figure>`;
  } else if (state.generation.status === "error") {
    body = `<div class="costume-preview__error"><strong>没有生成成功</strong><span>${escapeHtml(state.generation.error ?? "图片模型暂时不可用。")}</span></div>`;
  }
  const actionLabel = state.generation.status === "running" ? "生成中…" : anotherRunning ? "等待上一张…" : state.generation.status === "done" ? "重新生成" : config.action;
  return `${body}<button type="button" id="generate-scene-visual" ${state.generation.status === "running" || anotherRunning || selectionRequired ? "disabled" : ""}>${actionLabel}</button>`;
}

function renderVisualStudios(session: ResearchSession, report?: RetrievalReport): string {
  syncVisualStudioSelections(session, report);
  const studioId = activeVisualStudio;
  const config = visualStudioConfig[studioId];
  const state = visualStudioState(studioId);
  const references = visualReferenceOptions(session, studioId, report);
  const selectedCount = references.filter((reference) => state.selectedReferenceIds.has(reference.id)).length;
  const tabs = visualStudioOrder.map((id) => {
    const generation = visualStudioState(id).generation.status;
    return `<button type="button" data-visual-studio-tab="${id}" aria-selected="${id === studioId}"><i data-state="${generation}" aria-hidden="true"></i>${escapeHtml(visualStudioConfig[id].label)}</button>`;
  }).join("");
  const directionButtons = config.directions.map(([direction, label]) => `<button type="button" data-visual-direction="${direction}" aria-pressed="${state.direction === direction}">${escapeHtml(label)}</button>`).join("");
  const cardClass = config.landscapeReferences ? " costume-reference--landscape" : "";
  const referenceCards = references.length
    ? references.map((reference) => `<button type="button" class="costume-reference${cardClass}${state.selectedReferenceIds.has(reference.id) ? " is-selected" : ""}" data-visual-reference="${escapeHtml(reference.id)}" aria-pressed="${state.selectedReferenceIds.has(reference.id)}"><img src="${escapeHtml(reference.imageUrl)}" alt="${escapeHtml(reference.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer"><i aria-hidden="true"></i><span><strong>${escapeHtml(reference.title)}</strong><small>${escapeHtml([reference.date, reference.source].filter(Boolean).join(" · "))}</small></span></button>`).join("")
    : `<p class="costume-reference-empty">${escapeHtml(config.empty)}</p>`;
  const fullStatus = fullSceneStatusCopy();
  return `<section class="costume-studio visual-studio visual-studio--${studioId}" id="visual-studio" aria-labelledby="visual-studio-title">
    <nav class="visual-studio-tabs" aria-label="制作节点">${tabs}</nav>
    <div class="full-scene-generation full-scene-generation--${fullSceneGeneration.status}" aria-live="polite"><div><strong>${escapeHtml(fullStatus.title)}</strong><span>${escapeHtml(fullStatus.detail)}</span></div><i aria-hidden="true"><b style="width:${fullStatus.percent}%"></b></i></div>
    <header><div><p>制作交付</p><h2 id="visual-studio-title">${escapeHtml(config.title)}</h2></div><span>历史原图约束 → AI 创作方案</span></header>
    <div class="costume-studio__workspace">
      <section class="costume-reference-picker" aria-label="${escapeHtml(config.label)}参考选择">
        <div class="costume-direction" aria-label="${escapeHtml(config.label)}方向">${directionButtons}</div>
        <div class="costume-reference-grid">${referenceCards}</div>
        <p class="costume-selection-count">${references.length ? `已选 ${selectedCount} / ${references.length}` : "仅使用文字证据"}</p>
      </section>
      <section class="costume-preview">${renderVisualPreview(studioId, references)}</section>
    </div>
    <footer><span>历史原图用于约束</span><span>AI 图用于创作</span><span>五个节点各自保留结果</span></footer>
  </section>`;
}

function refreshVisualStudios(): void {
  const studio = document.querySelector<HTMLElement>("#visual-studio");
  if (studio) studio.outerHTML = renderVisualStudios(currentSession, currentRetrieval);
}

function updateVisualGenerationClock(): void {
  const runningState = [...visualStudioStates.values()].find((state) => state.generation.status === "running");
  if (!runningState?.generation.startedAt) return;
  const elapsed = Math.max(0, Math.floor((Date.now() - runningState.generation.startedAt) / 1_000));
  document.querySelectorAll<HTMLElement>("[data-visual-elapsed]").forEach((node) => { node.textContent = String(elapsed); });
  document.querySelectorAll<HTMLElement>("[data-visual-generation-health]").forEach((node) => {
    node.textContent = elapsed >= 45 ? "图片仍在绘制，完成后会自动出现" : "正在读取所选原图与史料约束";
  });
}

function visualGenerationInput(studioId: VisualStudioId, references: VisualReferenceOption[]): object {
  const state = visualStudioState(studioId);
  const config = visualStudioConfig[studioId];
  const pipeline = buildEvidencePipeline(currentSession, sources, media, currentRetrieval);
  const lanes = pipeline.lanes.filter((lane) => canvasZoneForLane(lane) === config.zone);
  const constraints = lanes.flatMap((lane) => {
    const facts = lane.productionJudgment?.facts.map((fact) => fact.text) ?? [];
    const action = lane.productionJudgment?.action;
    return [...facts, action || lane.reason].filter(Boolean);
  });
  const exclusions = pipeline.lanes.filter((lane) => lane.status === "anachronism").map((lane) => `${lane.keyword}：${lane.reason}`);
  return {
    assetType: studioId,
    scene: currentSession.parsed.rawText,
    year: currentSession.parsed.year,
    location: currentSession.parsed.location,
    character: currentSession.parsed.character,
    season: currentSession.parsed.season,
    direction: state.direction,
    references: references.filter((reference) => state.selectedReferenceIds.has(reference.id)).map(({ title, source, date, imageUrl }) => ({ title, source, date, imageUrl })),
    constraints,
    exclusions,
  };
}

async function generateSceneVisual(studioId: VisualStudioId, allowParallel = false): Promise<"done" | "error" | "skipped"> {
  if (anyVisualGenerating() && !allowParallel) return "skipped";
  const state = visualStudioState(studioId);
  const references = visualReferenceOptions(currentSession, studioId, currentRetrieval);
  if (references.length && !references.some((reference) => state.selectedReferenceIds.has(reference.id))) return "skipped";
  state.generation = { status: "running", startedAt: Date.now() };
  refreshVisualStudios();
  if (visualGenerationTimer === undefined) visualGenerationTimer = window.setInterval(updateVisualGenerationClock, 1_000);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 250_000);
  let outcome: "done" | "error" = "error";
  try {
    const response = await fetch("/api/scene-visual-generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(visualGenerationInput(studioId, references)),
      signal: controller.signal,
    });
    const payload = await response.json() as VisualGenerationResult | { error?: string };
    if (!response.ok || !("schemaVersion" in payload) || payload.schemaVersion !== "1.0.0") {
      throw new Error("error" in payload && payload.error ? payload.error : `图片服务返回 ${response.status}`);
    }
    state.generation = { status: "done", result: payload };
    outcome = "done";
  } catch (error) {
    const message = error instanceof DOMException && error.name === "AbortError"
      ? "图片生成超过 250 秒，已停止等待。"
      : error instanceof Error ? error.message : "图片模型暂时不可用。";
    state.generation = { status: "error", error: message };
  } finally {
    window.clearTimeout(timeout);
    if (!anyVisualGenerating() && visualGenerationTimer !== undefined) {
      window.clearInterval(visualGenerationTimer);
      visualGenerationTimer = undefined;
    }
    refreshVisualStudios();
  }
  return outcome;
}

function refreshFullSceneCommand(): void {
  const button = document.querySelector<HTMLButtonElement>("#build-scene");
  const progress = document.querySelector<HTMLElement>("#build-progress");
  if (button) {
    button.disabled = unifiedRunning || fullSceneGeneration.status === "running" || !currentDraft.trim();
    button.textContent = fullSceneGeneration.status === "running"
      ? `BUILDING SCENE · ${fullSceneGeneration.completed}/${fullSceneGeneration.total}`
      : unifiedRunning ? `BUILDING · ${unifiedProgressElapsed()}s` : "BUILD SCENE →";
  }
  if (progress && fullSceneGeneration.status === "running") {
    const status = fullSceneStatusCopy();
    progress.textContent = `${status.title} · ${status.detail}`;
  }
}

async function generateFullScene(): Promise<void> {
  if (fullSceneGeneration.status === "running") return;
  syncVisualStudioSelections(currentSession, currentRetrieval);
  fullSceneGeneration = { status: "running", completed: 0, total: visualStudioOrder.length, startedAt: Date.now() };
  refreshVisualStudios();
  refreshFullSceneCommand();
  let cursor = 0;
  const worker = async (): Promise<void> => {
    while (cursor < visualStudioOrder.length) {
      const index = cursor;
      cursor += 1;
      const studioId = visualStudioOrder[index];
      if (!studioId) return;
      await generateSceneVisual(studioId, true);
      fullSceneGeneration.completed += 1;
      refreshVisualStudios();
      refreshFullSceneCommand();
    }
  };
  await Promise.all([worker(), worker()]);
  const successful = visualStudioOrder.filter((id) => visualStudioState(id).generation.status === "done").length;
  fullSceneGeneration = {
    status: successful === visualStudioOrder.length ? "done" : "partial",
    completed: successful,
    total: visualStudioOrder.length,
    startedAt: fullSceneGeneration.startedAt,
  };
  refreshVisualStudios();
  refreshFullSceneCommand();
}

function renderSceneBoardOutput(): string {
  if (!sceneBuilt && !unifiedRunning) return "";
  const outputSession = unifiedRunning ? createResearchSession(currentDraft, data) : currentSession;
  if (unifiedRunning) return renderEvidenceWorkflow(outputSession, undefined, true);
  const claims = outputSession.claims;
  const counts = statusCounts(claims);
  const sourceList = referencedSources(claims);
  const characterClaims = claims.filter((claim) => claimMatches(claim, ["服装"], /女性|女学生|服饰|穿着|大衣|丝袜|书包|笔记本/));
  const streetClaims = claims.filter((claim) => claimMatches(claim, ["建筑", "店铺"], /使用“霞飞路”|道路称谓|街道|建筑|店铺|影剧院|戏院/));
  const transportClaims = claims.filter((claim) => claimMatches(claim, ["交通"], /交通|乘车|电车|黄包车|出租汽车|线路|站点/));
  const cafeClaims = claims.filter((claim) => claimMatches(claim, ["食物", "物价", "家具"], /咖啡馆|菜单|价格|价目|饮品|食物|家具|陈设|桌椅/));
  const visualClaims = claims.filter((claim) => claimMatches(claim, ["广告", "语言"], /视觉语言|广告|字体|招牌|海报|色彩|用语/));
  const characterMedia = sessionMediaAssets(["character"]);
  const streetMedia = sessionMediaAssets(["street"]);
  const transportMedia = sessionMediaAssets(["transport"]);
  const cafeMedia = sessionMediaAssets(["cafe"]);
  const visualMedia = sessionMediaAssets(["visual"]);
  const mediaCounts = {
    character: characterMedia.length + retrievedImagesForClaims(characterClaims).length,
    street: streetMedia.length + retrievedImagesForClaims(streetClaims).length,
    transport: transportMedia.length + retrievedImagesForClaims(transportClaims).length,
    cafe: cafeMedia.length + retrievedImagesForClaims(cafeClaims).length,
    visual: visualMedia.length + retrievedImagesForClaims(visualClaims).length,
  };
  const sourceRows = sourceList.length
    ? sourceList.map((source, index) => {
        const uri = safeExternalUrl(source.uri);
        return `<li><span>[${index + 1}]</span><div><strong>${escapeHtml(source.title)}</strong><small>${escapeHtml(`${source.provider} · ${humanDatasetLabel(source.dataset)}`)}</small></div>${uri ? `<a href="${escapeHtml(uri)}" target="_blank" rel="noreferrer">原始资料</a>` : ""}</li>`;
      }).join("")
    : `<li><span>[0]</span><div><strong>尚无可引用来源</strong><small>相关判断全部保持待核。</small></div></li>`;
  return `<section class="scene-board-output" id="scene-board" aria-labelledby="scene-board-title">
    <header class="scene-board-output__header">
      <div><p>SCENE BOARD</p><h1 id="scene-board-title">${escapeHtml(sceneTitle(currentSession))}</h1><span>${escapeHtml(sceneLabel(currentSession))}</span></div>
      <dl><div><dt>有史料支持</dt><dd>${counts.supported}</dd></div><div><dt>需要核实</dt><dd>${counts.verify}</dd></div><div><dt>时代错误</dt><dd>${counts.anachronism}</dd></div></dl>
    </header>
    ${currentSession.parsed.scope.eligible ? "" : `<p class="scene-scope-warning">${escapeHtml(currentSession.parsed.scope.message)}</p>`}
    ${renderVisualStudios(outputSession, currentRetrieval)}
    <details class="evidence-workflow-disclosure">
      <summary>查看考据过程</summary>
      ${renderEvidenceWorkflow(outputSession, currentRetrieval, false)}
    </details>
    <details class="full-research-ledger">
      <summary>完整资料</summary>
      <div class="full-research-ledger__body">
    <section class="board-section" id="board-character">
      <header><div><p>人物</p><h2>CHARACTER</h2></div><span>真实馆藏线索与服饰判断</span></header>
      ${renderSectionDirective("character")}
      ${renderBoardClaims(characterClaims, "尚未识别人物服饰考据点。")}
      <div class="board-subsection"><h3>真实馆藏原图</h3>${renderMediaGallery(characterMedia, retrievedImagesForClaims(characterClaims), "当前尚未取得可回查的人物原图；人物身份与服饰保持待核。")}</div>
    </section>
    <section class="board-section" id="board-street">
      <header><div><p>街道</p><h2>STREET</h2></div><span>道路称谓、建筑与附近年份材料</span></header>
      ${renderSectionDirective("street")}
      ${renderBoardClaims(streetClaims, "尚未识别街道与建筑考据点。")}
      <div class="board-subsection"><h3>邻近年份文字证据</h3>${renderStreetTimeline()}</div>
      <div class="board-subsection"><h3>街景 / 建筑原图</h3>${renderMediaGallery(streetMedia, retrievedImagesForClaims(streetClaims), "当前尚未取得可回查的街景或建筑原图；不以文字记录冒充视觉证据。")}</div>
    </section>
    <section class="board-section" id="board-transport">
      <header><div><p>交通</p><h2>TRANSPORT</h2></div><span>交通工具、线路与站点</span></header>
      ${renderSectionDirective("transport")}
      ${renderBoardClaims(transportClaims, "尚未识别交通考据点。")}
      <div class="board-subsection"><h3>相邻年份线路原图</h3>${renderTransportResearchMap()}</div>
      <div class="board-subsection"><h3>交通原图</h3>${renderMediaGallery(transportMedia, retrievedImagesForClaims(transportClaims), "当前尚未取得可回查的交通原图；具体工具、线路与站点全部保持待核。")}</div>
    </section>
    <section class="board-section" id="board-cafe">
      <header><div><p>咖啡馆</p><h2>CAFÉ</h2></div><span>场所、菜单、价格与陈设</span></header>
      ${renderSectionDirective("cafe")}
      ${renderBoardClaims(cafeClaims, "尚未识别咖啡馆考据点。")}
      ${renderCafeResearchLedger()}
      <p class="board-boundary">候选咖啡馆的存在，不自动证明剧本中的未指名场所；经营类型可以指导道具准备，菜单原文与确定标价仍需逐店补证。</p>
      <div class="board-subsection"><h3>店面 / 室内原图</h3>${renderMediaGallery(cafeMedia, retrievedImagesForClaims(cafeClaims), "当前尚未取得可回查的咖啡馆店面或室内原图；这些内容没有被假造。")}</div>
    </section>
    <section class="board-section" id="board-visual">
      <header><div><p>视觉语言</p><h2>VISUAL LANGUAGE</h2></div><span>字体、色彩与招牌</span></header>
      ${renderSectionDirective("visual")}
      <dl class="visual-language"><div><dt>Typography</dt><dd>已载入海报；字体尚未自动识别</dd></div><div><dt>Color</dt><dd>已载入馆藏图；尚未生成色板</dd></div><div><dt>Signage</dt><dd>建筑外景可参考；招牌尚未做 OCR</dd></div></dl>
      ${renderBoardClaims(visualClaims, "视觉语言仍需检索报刊广告、电影照片与街景原件。")}
      <div class="board-subsection"><h3>电影 / 海报原图</h3>${renderMediaGallery(visualMedia, retrievedImagesForClaims(visualClaims), "当前尚未取得可回查的电影或海报原图；视觉语言保持待核。")}</div>
    </section>
    ${renderAuditBoard()}
    <section class="board-section board-section--sources" id="board-sources">
      <header><div><p>出处</p><h2>来源</h2></div><span>每个判断都可回查</span></header>
      <details class="scene-sources-more"><summary>查看完整出处 ${sourceList.length}</summary><ol class="scene-sources">${sourceRows}</ol></details>
    </section>
      </div>
    </details>
    ${renderUnifiedRunSummary()}
    <div class="scene-board-actions"><button type="button" id="export-brief">预览或导出完整简报</button>${reviewArchive.length ? `<button type="button" id="open-review-archive">查看判读历史 ${archivedReviewCount(reviewArchive)}</button>` : ""}</div>
  </section>`;
}

function renderUnifiedWorkspace(): string {
  const parserSession = createResearchSession(currentDraft.trim() || starterScene, data);
  return `<main class="scene-workbench">
    <section class="scene-intake" aria-labelledby="workbench-title">
      <header class="scene-intake__header"><div><p>历史影视 / 游戏 AI 考据工作台</p><h1 id="workbench-title">让每一个历史场景，言必有据。</h1></div><span>1920—1949 · 上海</span></header>
      <div class="scene-intake__grid">
        <section class="script-input">
          <label for="scene-workbench-input">剧本 / 场景描述</label>
          <textarea id="scene-workbench-input" rows="6" spellcheck="false">${escapeHtml(currentDraft)}</textarea>
          <p id="scene-draft-state">${sceneEditing ? "文本已修改；重新构建后更新下方 Scene Board。" : "输入一句场景或粘贴一页剧本。"}</p>
        </section>
        ${renderSceneBreakdown(parserSession)}
      </div>
      <div class="build-command">
        <p class="build-progress" id="build-progress" aria-live="polite">${fullSceneGeneration.status === "running" ? `${escapeHtml(fullSceneStatusCopy().title)} · ${escapeHtml(fullSceneStatusCopy().detail)}` : unifiedRunning ? `${escapeHtml(unifiedProgress.label)} · ${escapeHtml(unifiedProgressCount())} · ${unifiedProgressElapsed()} 秒。${escapeHtml(unifiedProgressHealth())}` : "一次完成考据与五套制作图，不需要逐项操作。"}</p>
        <button class="build-scene-primary" id="build-scene" type="button" ${currentDraft.trim() && !unifiedRunning && fullSceneGeneration.status !== "running" ? "" : "disabled"}>${fullSceneGeneration.status === "running" ? `BUILDING SCENE · ${fullSceneGeneration.completed}/${fullSceneGeneration.total}` : unifiedRunning ? `BUILDING · ${unifiedProgressElapsed()}s` : "BUILD SCENE →"}</button>
      </div>
    </section>
    ${renderSceneBoardOutput()}
  </main>`;
}

function renderReviewArchive(): string {
  if (!reviewArchiveOpen) return "";
  const total = archivedReviewCount(reviewArchive);
  const batches = [...reviewArchive].reverse().map((batch, index) => {
    const editLabel = batch.impact.textChanged
      ? `${batch.impact.modifiedLines} 改 · +${batch.impact.addedLines} · −${batch.impact.removedLines}${batch.impact.approximate ? " · 估算" : ""}`
      : "文本未改 · 查询重跑";
    const records = batch.records.map((record) => {
      const sourceUri = safeExternalUrl(record.sourceUri);
      return `<article class="archive-record archive-record--${record.disposition}">
        <header><span>${escapeHtml(dispositionLabels[record.disposition])}</span><time>${escapeHtml(formatBriefTime(record.reviewedAt))}</time></header>
        <h4>${escapeHtml(record.candidateTitle)}</h4>
        <blockquote>${escapeHtml(record.excerpt || "该候选已被排除，没有采信原文摘录。")}</blockquote>
        <p>${escapeHtml(record.rationale)}</p>
        <footer><span>${escapeHtml(record.reviewer)} · ${escapeHtml(record.datasetLabel)}</span>${sourceUri ? `<a href="${escapeHtml(sourceUri)}" target="_blank" rel="noreferrer">原始资料</a>` : "<em>无采信来源</em>"}</footer>
      </article>`;
    }).join("");
    return `<section class="archive-batch">
      <header><div><p>修订 ${String(reviewArchive.length - index).padStart(2, "0")} · ${escapeHtml(archiveReasonLabels[batch.reason])}</p><h3>${escapeHtml(batch.sceneLabel)}</h3></div><time>${escapeHtml(formatBriefTime(batch.archivedAt))}</time></header>
      <dl><div><dt>场景指纹</dt><dd>${escapeHtml(batch.sceneFingerprint)}</dd></div><div><dt>修订影响</dt><dd>${escapeHtml(editLabel)}</dd></div><div><dt>归档判读</dt><dd>${batch.records.length} 条 · 不应用于当前场景</dd></div></dl>
      <div class="archive-records">${records}</div>
    </section>`;
  }).join("");
  return `<div class="history-scrim" id="history-scrim"></div>
    <aside class="review-history" role="dialog" aria-modal="true" aria-labelledby="review-history-title">
      <header class="review-history__header"><div><p class="eyebrow">判读历史</p><h2 id="review-history-title">旧判断保留，但不越界复用。</h2></div><button type="button" id="history-close">关闭</button></header>
      <div class="review-history__summary"><div><strong>${reviewArchive.length}</strong><span>次修订</span></div><div><strong>${total}</strong><span>条历史判读</span></div><p>每次重建都把受影响的人工判读与来源节点冻结成不可变批次；新场景只使用新一轮主张与候选。</p><button type="button" id="download-review-archive">下载历史 JSON</button></div>
      <div class="review-history__batches">${batches || "<p>尚无历史判读。</p>"}</div>
    </aside>`;
}

function renderShell(): string {
  return `<div class="app-shell ${workspaceReady ? "" : "workspace-loading"}">
    <header class="unified-header">
      <div><strong>造境</strong><span>历史考据 AI</span></div>
      <p>1920—1949 · 上海</p>
    </header>
    ${renderUnifiedWorkspace()}
  </div>
  <div class="drawer-scrim" id="drawer-scrim"></div>
  <aside class="evidence-drawer" id="evidence-drawer" aria-hidden="true" aria-labelledby="drawer-title">
    <header class="evidence-drawer__header">
      <div><p class="eyebrow">证据详情</p><h2 id="drawer-title">判断依据</h2></div>
      <button class="drawer-close" id="drawer-close" type="button">关闭</button>
    </header>
    <div class="evidence-drawer__content" id="drawer-content"></div>
  </aside>
  ${renderReviewDrawer()}
  ${renderReviewArchive()}
  ${renderBriefPreview()}
  <div class="toast" id="toast" role="status" aria-live="polite"></div>`;
}

function renderApp(): void {
  app.innerHTML = renderShell();
  document.body.classList.toggle("review-open", Boolean(reviewState));
  document.body.classList.toggle("history-open", reviewArchiveOpen);
  document.body.classList.toggle("brief-open", briefOpen);
  wireHistoricalMedia();
  wireEvidenceCanvas();
}

function wireEvidenceCanvas(): void {
  const viewport = document.querySelector<HTMLElement>("[data-canvas-viewport]");
  const stage = viewport?.querySelector<HTMLElement>("[data-canvas-stage]");
  const scaleOutput = viewport?.parentElement?.querySelector<HTMLOutputElement>("[data-canvas-scale]");
  if (!viewport || !stage) return;

  const compactViewport = (): boolean => viewport.clientWidth < 700;
  const overviewWidth = Number(stage.dataset.overviewWidth) || stage.offsetWidth;
  const overviewHeight = Number(stage.dataset.overviewHeight) || 470;
  let offsetX = 16;
  let offsetY = 16;
  let scale = 0.72;
  let dragging = false;
  let pointerId: number | undefined;
  let pointerX = 0;
  let pointerY = 0;
  let manualMotionTimer: number | undefined;

  const applyTransform = (): void => {
    stage.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
    if (scaleOutput) scaleOutput.value = `${Math.round(scale * 100)}%`;
  };
  const zoomAt = (nextScale: number, clientX?: number, clientY?: number): void => {
    const boundedScale = Math.min(1.6, Math.max(0.22, nextScale));
    const rect = viewport.getBoundingClientRect();
    const focusX = clientX === undefined ? rect.width / 2 : clientX - rect.left;
    const focusY = clientY === undefined ? rect.height / 2 : clientY - rect.top;
    const stageX = (focusX - offsetX) / scale;
    const stageY = (focusY - offsetY) / scale;
    scale = boundedScale;
    offsetX = focusX - stageX * scale;
    offsetY = focusY - stageY * scale;
    applyTransform();
  };
  const frameRect = (x: number, y: number, width: number, height: number, maximumScale: number, alignTop = false): void => {
    scale = Math.min(maximumScale, Math.max(0.22, Math.min((viewport.clientWidth - 48) / width, (viewport.clientHeight - 48) / height)));
    offsetX = (viewport.clientWidth - width * scale) / 2 - x * scale;
    offsetY = alignTop ? 28 - y * scale : (viewport.clientHeight - height * scale) / 2 - y * scale;
    applyTransform();
  };
  const fitOverview = (): void => {
    if (compactViewport()) {
      scale = 0.7;
      offsetX = 8;
      offsetY = 12;
      applyTransform();
      return;
    }
    frameRect(0, 0, overviewWidth, overviewHeight, 0.9, true);
  };
  const focusZone = (trigger: HTMLElement): void => {
    const zone = trigger.dataset.canvasZone;
    if (!zone) return;
    const collapse = viewport.dataset.activeZone === zone;
    viewport.dataset.activeZone = collapse ? "" : zone;
    canvasActiveZone = collapse ? "" : zone as CanvasZoneId;
    viewport.querySelectorAll<HTMLElement>("[data-canvas-zone]").forEach((node) => node.classList.toggle("is-active", !collapse && node.dataset.canvasZone === zone));
    viewport.querySelectorAll<HTMLElement>("[data-canvas-zone-signal]").forEach((node) => node.classList.toggle("is-active", !collapse && node.dataset.canvasZoneSignal === zone));
    viewport.querySelectorAll<HTMLElement>("[data-canvas-zone-branch]").forEach((node) => node.classList.toggle("is-expanded", !collapse && node.dataset.canvasZoneBranch === zone));
    closeInspector();
    if (collapse) {
      fitOverview();
      return;
    }
    frameRect(
      Number(trigger.dataset.zoneFocusX) || 0,
      Number(trigger.dataset.zoneFocusY) || 0,
      Number(trigger.dataset.zoneFocusWidth) || 900,
      Number(trigger.dataset.zoneFocusHeight) || 440,
      compactViewport() ? 0.72 : 0.96,
      true,
    );
  };
  const fitCanvas = (): void => {
    const activeZone = viewport.dataset.activeZone;
    const trigger = activeZone ? viewport.querySelector<HTMLElement>(`[data-canvas-zone="${activeZone}"]`) : null;
    if (!trigger) {
      fitOverview();
      return;
    }
    frameRect(
      Number(trigger.dataset.zoneFocusX) || 0,
      Number(trigger.dataset.zoneFocusY) || 0,
      Number(trigger.dataset.zoneFocusWidth) || 900,
      Number(trigger.dataset.zoneFocusHeight) || 440,
      compactViewport() ? 0.72 : 0.96,
      true,
    );
  };
  const closeInspector = (): void => {
    const inspector = viewport.querySelector<HTMLElement>("[data-canvas-inspector]");
    if (!inspector) return;
    inspector.hidden = true;
    inspector.setAttribute("aria-hidden", "true");
    canvasOpenDetailId = undefined;
    viewport.querySelectorAll(".is-selected").forEach((node) => node.classList.remove("is-selected"));
  };
  const openDetail = (trigger: HTMLElement): void => {
    const detailId = trigger.dataset.canvasDetail;
    const template = detailId ? document.getElementById(detailId) as HTMLTemplateElement | null : null;
    const inspector = viewport.querySelector<HTMLElement>("[data-canvas-inspector]");
    const content = viewport.querySelector<HTMLElement>("[data-canvas-inspector-content]");
    if (!template || !inspector || !content) return;
    canvasOpenDetailId = detailId;
    content.replaceChildren(template.content.cloneNode(true));
    inspector.hidden = false;
    inspector.setAttribute("aria-hidden", "false");
    viewport.querySelectorAll(".is-selected").forEach((node) => node.classList.remove("is-selected"));
    trigger.classList.add("is-selected");
    content.querySelectorAll<HTMLImageElement>("img[data-canvas-image]").forEach((image) => {
      image.addEventListener("error", () => image.closest<HTMLElement>(".canvas-detail__image")?.remove(), { once: true });
    });
    inspector.querySelector<HTMLButtonElement>("[data-canvas-close]")?.focus({ preventScroll: true });
  };

  viewport.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    if (target.closest("[data-canvas-close]")) {
      closeInspector();
      return;
    }
    const researchTrigger = target.closest<HTMLElement>("[data-lane-research]");
    if (researchTrigger?.dataset.laneResearch && researchTrigger.dataset.laneQuery && researchTrigger.dataset.laneZone && researchTrigger.dataset.laneDetail) {
      const zone = researchTrigger.dataset.laneZone as CanvasZoneId;
      if (canvasZoneDefinitions.some((definition) => definition.id === zone)) {
        void continueLaneResearch(researchTrigger.dataset.laneResearch, researchTrigger.dataset.laneQuery, zone, researchTrigger.dataset.laneDetail);
      }
      return;
    }
    const zoneTrigger = target.closest<HTMLElement>("[data-canvas-zone]");
    if (zoneTrigger) {
      focusZone(zoneTrigger);
      return;
    }
    const detailTrigger = target.closest<HTMLElement>("[data-canvas-detail]");
    if (detailTrigger) openDetail(detailTrigger);
  });
  viewport.parentElement?.querySelectorAll<HTMLButtonElement>("[data-canvas-action]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.canvasAction === "zoom-in") zoomAt(scale + 0.16);
      if (button.dataset.canvasAction === "zoom-out") zoomAt(scale - 0.16);
      if (button.dataset.canvasAction === "fit") {
        viewport.dataset.activeZone = "";
        canvasActiveZone = "";
        viewport.querySelectorAll<HTMLElement>("[data-canvas-zone], [data-canvas-zone-signal]").forEach((node) => node.classList.remove("is-active"));
        viewport.querySelectorAll<HTMLElement>("[data-canvas-zone-branch]").forEach((node) => node.classList.remove("is-expanded"));
        closeInspector();
        fitOverview();
      }
    });
  });
  viewport.addEventListener("pointerdown", (event) => {
    const target = event.target as HTMLElement;
    if (event.button !== 0 || target.closest("button, a, [data-canvas-inspector]")) return;
    dragging = true;
    pointerId = event.pointerId;
    pointerX = event.clientX;
    pointerY = event.clientY;
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add("is-dragging");
  });
  viewport.addEventListener("pointermove", (event) => {
    if (!dragging || event.pointerId !== pointerId) return;
    offsetX += event.clientX - pointerX;
    offsetY += event.clientY - pointerY;
    pointerX = event.clientX;
    pointerY = event.clientY;
    applyTransform();
  });
  const finishDrag = (event: PointerEvent): void => {
    if (!dragging || event.pointerId !== pointerId) return;
    dragging = false;
    viewport.classList.remove("is-dragging");
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    pointerId = undefined;
  };
  viewport.addEventListener("pointerup", finishDrag);
  viewport.addEventListener("pointercancel", finishDrag);
  viewport.addEventListener("wheel", (event) => {
    event.preventDefault();
    viewport.classList.add("is-manual-motion");
    if (manualMotionTimer !== undefined) window.clearTimeout(manualMotionTimer);
    manualMotionTimer = window.setTimeout(() => viewport.classList.remove("is-manual-motion"), 120);
    if (event.ctrlKey || event.metaKey) {
      zoomAt(scale * Math.exp(-event.deltaY * 0.002), event.clientX, event.clientY);
      return;
    }
    offsetX -= event.deltaX;
    offsetY -= event.deltaY;
    applyTransform();
  }, { passive: false });
  viewport.addEventListener("keydown", (event) => {
    if (event.key === "+" || event.key === "=") zoomAt(scale + 0.16);
    if (event.key === "-") zoomAt(scale - 0.16);
    if (event.key === "0") fitCanvas();
    if (event.key === "Escape") {
      const inspector = viewport.querySelector<HTMLElement>("[data-canvas-inspector]");
      if (inspector && !inspector.hidden) closeInspector();
      else {
        const activeZone = viewport.dataset.activeZone;
        const trigger = activeZone ? viewport.querySelector<HTMLElement>(`[data-canvas-zone="${activeZone}"]`) : null;
        if (trigger) focusZone(trigger);
      }
    }
  });
  viewport.querySelectorAll<HTMLImageElement>(".canvas-node img[data-canvas-image]").forEach((image) => {
    image.addEventListener("error", () => image.closest<HTMLElement>(".canvas-node")?.classList.add("image-unavailable"), { once: true });
  });
  const persistedDetailId = canvasOpenDetailId;
  const persistedZoneTrigger = canvasActiveZone ? viewport.querySelector<HTMLElement>(`[data-canvas-zone="${canvasActiveZone}"]`) : null;
  if (persistedZoneTrigger) focusZone(persistedZoneTrigger);
  else fitOverview();
  if (persistedDetailId) {
    const persistedDetailTrigger = viewport.querySelector<HTMLElement>(`[data-canvas-detail="${persistedDetailId}"]`);
    if (persistedDetailTrigger) openDetail(persistedDetailTrigger);
  }
  let observedWidth = viewport.clientWidth;
  let observedHeight = viewport.clientHeight;
  const canvasResizeObserver = new ResizeObserver(() => {
    const nextWidth = viewport.clientWidth;
    const nextHeight = viewport.clientHeight;
    if (Math.abs(nextWidth - observedWidth) < 2 && Math.abs(nextHeight - observedHeight) < 2) return;
    observedWidth = nextWidth;
    observedHeight = nextHeight;
    window.requestAnimationFrame(fitCanvas);
  });
  canvasResizeObserver.observe(viewport);
}

function wireHistoricalMedia(): void {
  document.querySelectorAll<HTMLImageElement>("img[data-historical-media]").forEach((image) => {
    const frame = image.closest<HTMLElement>(".historical-media");
    const fallback = frame?.querySelector<HTMLElement>(".historical-media__fallback");
    if (!frame || !fallback) return;

    let settled = false;
    const markLoaded = (): void => {
      if (settled) return;
      settled = true;
      frame.classList.add("is-loaded");
      frame.classList.remove("is-unavailable");
      fallback.hidden = true;
    };
    const markUnavailable = (): void => {
      if (settled) return;
      settled = true;
      frame.classList.add("is-unavailable");
      frame.classList.remove("is-loaded");
      fallback.hidden = false;
    };

    image.addEventListener("load", markLoaded, { once: true });
    image.addEventListener("error", markUnavailable, { once: true });
    if (image.complete && image.naturalWidth > 0) {
      markLoaded();
      return;
    }

    const watchVisibleLoad = (): void => {
      if (settled) return;
      if (image.complete) {
        if (image.naturalWidth > 0) markLoaded();
        else markUnavailable();
        return;
      }
      window.setTimeout(() => {
        if (!settled && (!image.complete || image.naturalWidth === 0)) markUnavailable();
      }, 8_000);
    };

    if (!("IntersectionObserver" in window)) {
      watchVisibleLoad();
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      watchVisibleLoad();
    }, { rootMargin: "600px 0px" });
    observer.observe(image);
  });
}

function switchView(mode: string): void {
  if (!(mode === "research" || mode === "prop" || mode === "audit")) return;
  activeMode = mode;
  document.querySelectorAll<HTMLElement>("[data-view]").forEach((view) => {
    view.classList.toggle("view--active", view.dataset.view === mode);
  });
  document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((button) => {
    const active = button.dataset.mode === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
  const engineStatus = document.querySelector<HTMLElement>("#engine-status");
  if (engineStatus) engineStatus.textContent = `${engineStatusLabel()} · ${data.sources.length} 个来源`;
  window.scrollTo({ top: 0, behavior: "auto" });
  scheduleWorkspaceSave();
}

function findClaim(claimId: string): Claim | undefined {
  return runtimeClaims.get(claimId) ?? baseClaims.get(claimId);
}

function openEvidence(claimId: string): void {
  const claim = findClaim(claimId);
  const drawer = document.querySelector<HTMLElement>("#evidence-drawer");
  const scrim = document.querySelector<HTMLElement>("#drawer-scrim");
  const content = document.querySelector<HTMLElement>("#drawer-content");
  if (!claim || !drawer || !scrim || !content) return;

  const sourceCards = claim.sourceRefs
    .map((sourceRef, index) => {
      const source = sources.get(sourceRef);
      if (!source) return "";
      return renderSourceCard(source, index + 1);
    })
    .join("");
  const reviewCards = adjudications
    .filter((record) => record.claimId === claim.id)
    .map(renderAdjudicationRecord)
    .join("");

  content.innerHTML = `<section class="drawer-verdict drawer-verdict--${claim.status}">
      <span>${escapeHtml(statusMeta[claim.status].label)}</span>
      <h3>${escapeHtml(claim.title)}</h3>
      <p>${escapeHtml(claim.text)}</p>
    </section>
    <section class="evidence-summary">
      <dl>
        <div><dt>证据覆盖</dt><dd>${escapeHtml(claim.coverage)}</dd></div>
        <div><dt>为什么</dt><dd>${escapeHtml(claim.reasoning)}</dd></div>
        <div><dt>使用边界</dt><dd>${escapeHtml(claim.caveat)}</dd></div>
        ${claim.query ? `<div><dt>下一步</dt><dd>检索“${escapeHtml(claim.query)}”<br><small>${escapeHtml(claim.suggestedDatasets?.join(" · ") ?? "推荐数据待规划")}</small></dd></div>` : ""}
      </dl>
    </section>
    <section class="drawer-sources">
      <header><h3>${claim.sourceRefs.length ? `史料来源 · ${claim.sourceRefs.length}` : "检索缺口"}</h3></header>
      ${sourceCards || `<article class="source-card source-card--gap"><header><div><strong>没有直接来源</strong><small>当前资料不能覆盖这项判断</small></div></header><p>这条待核结论不是肯定，也不是否定。下一步需要继续检索官方报刊、图片、道路或建筑资料。</p></article>`}
      ${claim.sourceRefs.length ? "<p class=\"source-use-note\">来源用于考据引用；原件再发布权需另行核实。</p>" : ""}
    </section>
    ${reviewCards ? `<section class="drawer-reviews"><p class="eyebrow">人工判读记录</p>${reviewCards}</section>` : ""}`;

  drawer.classList.add("is-open");
  scrim.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  document.body.classList.add("drawer-open");
  document.querySelector<HTMLButtonElement>("#drawer-close")?.focus();
}

function renderSourceCard(source: Source, index: number): string {
  const uri = safeExternalUrl(source.uri);
  return `<article class="source-card">
    <header><span>[${index}]</span><div><strong>${escapeHtml(source.title)}</strong><small>${escapeHtml(`${source.provider} · ${humanDatasetLabel(source.dataset)}`)}</small></div></header>
    <p>${escapeHtml(humanSourceExcerpt(source))}</p>
    ${uri ? `<a href="${escapeHtml(uri)}" target="_blank" rel="noreferrer">打开原始资料</a>` : ""}
  </article>`;
}

function renderAdjudicationRecord(record: CandidateAdjudication): string {
  const uri = safeExternalUrl(record.sourceUri);
  const checkCount = Object.values(record.checks).filter(Boolean).length;
  return `<article class="review-record review-record--${record.disposition}">
    <header><span>${escapeHtml(dispositionLabels[record.disposition])}</span><time>${escapeHtml(record.reviewedAt.slice(0, 16).replace("T", " "))}</time></header>
    <h4>${escapeHtml(record.candidateTitle)}</h4>
    ${record.excerpt ? `<blockquote>${escapeHtml(record.excerpt)}</blockquote>` : ""}
    <p>${escapeHtml(record.rationale)}</p>
    <footer><span>${escapeHtml(record.reviewer)} · ${checkCount}/4 门禁</span><em>${escapeHtml(statusMeta[record.previousStatus].short)} 到 ${escapeHtml(statusMeta[record.resultingStatus].short)}</em>${uri ? `<a href="${escapeHtml(uri)}" target="_blank" rel="noreferrer">原文</a>` : ""}</footer>
  </article>`;
}

function closeDrawer(): void {
  const drawer = document.querySelector<HTMLElement>("#evidence-drawer");
  const scrim = document.querySelector<HTMLElement>("#drawer-scrim");
  drawer?.classList.remove("is-open");
  scrim?.classList.remove("is-open");
  drawer?.setAttribute("aria-hidden", "true");
  document.body.classList.remove("drawer-open");
}

function openReview(claimId: string, candidateId: string): void {
  const claim = findClaim(claimId);
  const candidate = findCandidate(candidateId);
  if (!claim || !candidate) {
    showToast("候选已不属于当前会话，请重新运行检索");
    return;
  }
  closeDrawer();
  const existing = findAdjudication(claimId, candidateId);
  reviewState = { claimId, candidateId, draft: defaultReviewDraft(existing) };
  renderApp();
  window.requestAnimationFrame(() => document.querySelector<HTMLButtonElement>("#review-close")?.focus({ preventScroll: true }));
}

function closeReview(): void {
  if (!reviewState) return;
  reviewState = undefined;
  renderApp();
}

function submitReview(form: HTMLFormElement): void {
  if (!reviewState) return;
  const activeReview = reviewState;
  const claim = findClaim(activeReview.claimId);
  const candidate = findCandidate(activeReview.candidateId);
  if (!claim || !candidate) {
    reviewState = undefined;
    renderApp();
    showToast("候选已失效，请重新运行检索");
    return;
  }
  const values = new FormData(form);
  const draft: ReviewDraft = {
    disposition: String(values.get("disposition") ?? "context-only") as ReviewDisposition,
    reviewer: String(values.get("reviewer") ?? ""),
    excerpt: String(values.get("excerpt") ?? ""),
    rationale: String(values.get("rationale") ?? ""),
    sourceOpened: values.has("sourceOpened"),
    temporalVerified: values.has("temporalVerified"),
    placeVerified: values.has("placeVerified"),
    objectVerified: values.has("objectVerified"),
  };
  try {
    const result = adjudicateCandidate(claim, candidate, draft);
    if (result.source) sources.set(result.source.id, result.source);
    adjudications = upsertAdjudication(adjudications, result.record);
    runtimeClaims.set(result.updatedClaim.id, result.updatedClaim);
    currentSession = applyAdjudicatedClaim(currentSession, result.updatedClaim);
    if (propState.result.id === result.updatedClaim.id) propState.result = result.updatedClaim;
    reviewState = undefined;
    renderApp();
    scheduleWorkspaceSave(0);
    showToast(`判读已写入：${dispositionLabels[result.record.disposition]} · ${statusMeta[result.record.resultingStatus].label}`);
  } catch (error) {
    const message = error instanceof AdjudicationError ? error.message : "判读记录写入失败，请检查输入。";
    reviewState = { ...activeReview, draft, error: message };
    renderApp();
    window.requestAnimationFrame(() => document.querySelector<HTMLElement>(".review-error")?.scrollIntoView({ block: "center" }));
  }
}

function showToast(message: string): void {
  const toast = document.querySelector<HTMLElement>("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

function showRunToast(message: string, archivedBatch: ReviewArchiveBatch | undefined): void {
  showToast(archivedBatch ? `${message} · 已归档 ${archivedBatch.records.length} 条旧判读` : message);
}

function archiveCurrentReviews(
  reason: ReviewArchiveReason,
  afterText: string,
  claimIds?: ReadonlySet<string>,
): ReviewArchiveBatch | undefined {
  const result = archiveReviews({
    archive: reviewArchive,
    adjudications,
    sources: [...sources.values()],
    reason,
    sceneFingerprint: sceneFingerprint({ currentSession }),
    sceneLabel: sceneTitle(currentSession),
    sceneYear: currentSession.parsed.year,
    beforeText: currentSession.parsed.rawText,
    afterText,
    claimIds,
  });
  if (!result.batch) return undefined;
  reviewArchive = result.archive;
  adjudications = result.remainingAdjudications;
  const activeSourceRefs = new Set(adjudications.map((record) => record.sourceRef).filter((ref): ref is string => Boolean(ref)));
  for (const source of result.batch.sources) {
    if (!activeSourceRefs.has(source.id)) sources.delete(source.id);
  }
  const historyButton = document.querySelector<HTMLButtonElement>("#open-review-archive");
  if (historyButton) {
    historyButton.disabled = false;
    historyButton.textContent = `历史 ${archivedReviewCount(reviewArchive)}`;
  }
  return result.batch;
}

function renderRevisionImpact(beforeText: string, afterText: string, reviewsAtRisk: number): string {
  const impact = analyzeRevisionImpact(beforeText, afterText, reviewsAtRisk);
  if (!impact.textChanged && !impact.reviewsAtRisk) return "";
  const editLabel = impact.textChanged
    ? `${impact.modifiedLines} 改 · +${impact.addedLines} · −${impact.removedLines}${impact.approximate ? " · 估算" : ""}`
    : "文本未改 · 重新取证";
  return `<aside class="revision-impact ${impact.reviewsAtRisk ? "revision-impact--reviews" : ""}" aria-label="本次运行的修订影响">
    <div><p>修订影响</p><strong>${escapeHtml(editLabel)}</strong><span>${impact.beforeLines} 到 ${impact.afterLines} 行 · ${impact.unchangedLines} 行保持</span></div>
    <div class="revision-impact__review"><strong>${impact.reviewsAtRisk}</strong><span>条人工判读受影响</span></div>
    <p>${impact.reviewsAtRisk ? "继续运行会把旧判读与人工来源转入可回查历史；它们不会污染新场景结论。" : "没有人工判读需要迁移；运行后将以新文本原子更新场景结果。"}</p>
  </aside>`;
}

function updateDraftPreview(): void {
  const preview = createResearchSession(currentDraft, data);
  const parsed = preview.parsed;
  const title = document.querySelector<HTMLElement>("#parser-title");
  const confidence = document.querySelector<HTMLElement>("#parser-confidence");
  const character = document.querySelector<HTMLElement>("#parser-character");
  const time = document.querySelector<HTMLElement>("#parser-time");
  const location = document.querySelector<HTMLElement>("#parser-location");
  const dimensions = document.querySelector<HTMLElement>("#parser-dimensions");
  const scope = document.querySelector<HTMLElement>("#scope-preview");
  const summary = document.querySelector<HTMLElement>("#parser-summary");
  const meta = document.querySelector<HTMLElement>("#script-draft-meta");
  const scriptSheet = document.querySelector<HTMLElement>(".script-sheet");
  const buildButton = document.querySelector<HTMLButtonElement>("#build-scene");
  const impactRegion = document.querySelector<HTMLElement>("#scene-revision-impact");
  if (title) title.textContent = sceneLabel(preview);
  if (confidence) confidence.textContent = `解析置信 · ${parsed.confidence}%`;
  if (character) character.textContent = parsed.character.join(" · ") || "未识别";
  if (time) time.textContent = `${parsed.year ?? "年份待定"} · ${parsed.season} · ${parsed.timeOfDay}`;
  if (location) location.textContent = parsed.route.join(" 至 ") || parsed.location;
  if (dimensions) dimensions.innerHTML = parsed.researchDimensions.map((item) => `<em>${escapeHtml(item)}</em>`).join("");
  if (scope) {
    scope.className = `scope-preview scope-preview--${parsed.scope.label}`;
    scope.innerHTML = `<strong>${parsed.scope.eligible ? "范围可用" : parsed.scope.label === "outside-scope" ? "超出首版范围" : "需要补充上下文"}</strong><span>${escapeHtml(parsed.scope.message)}</span>`;
  }
  if (summary) summary.innerHTML = `<strong>${preview.claims.length} 个候选判断</strong> · 点击构建场景后更新场景板`;
  if (meta) meta.innerHTML = `<span>${escapeHtml(`${parsed.season} · ${parsed.year ?? "年份待定"}`)}</span><span>${escapeHtml(parsed.location)}</span>`;
  if (scriptSheet) scriptSheet.dataset.year = String(parsed.year ?? "年份待定");
  if (buildButton) buildButton.disabled = !currentDraft.trim();
  if (impactRegion) impactRegion.innerHTML = renderRevisionImpact(currentSession.parsed.rawText, currentDraft, adjudications.length);
  const buildCopy = buildButton?.querySelector<HTMLElement>(".build-action__copy strong");
  if (buildCopy) buildCopy.textContent = adjudications.length ? `${sceneBuilt ? "重建" : "构建"}并归档 ${adjudications.length} 条判读` : sceneBuilt ? "重建场景" : "构建场景";
}

async function requestRetrieval(text: string, requestedPolicy: ExecutionPolicy): Promise<RetrievalReport> {
  const response = await fetch("/api/research", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, executionPolicy: requestedPolicy }),
  });
  if (!response.ok) throw new Error(`检索服务返回 ${response.status}`);
  const report = await response.json() as RetrievalReport;
  if (report.schemaVersion !== "1.2.0" || report.executionPolicy !== requestedPolicy || !report.localSession || !report.stats || !report.semanticExtraction) throw new Error("检索服务返回了无法识别的数据结构");
  return report;
}

async function buildScene(): Promise<void> {
  const button = document.querySelector<HTMLButtonElement>("#build-scene");
  if (!button || button.disabled || !currentDraft.trim()) return;
  const requestedText = currentDraft;
  const requestedPolicy = executionPolicy;
  const archivedBatch = archiveCurrentReviews("scene-rebuild", requestedText);
  button.disabled = true;
  button.classList.add("is-building");
  const copy = button.querySelector<HTMLElement>(".build-action__copy strong");
  if (copy) copy.textContent = requestedPolicy === "verified-local-only" ? "正在规划并检查 · 不调用模型或接口" : "正在规划、检索并检查";
  retrievalFailure = undefined;
  reviewState = undefined;
  laneResearchRuns = new Map();
  canvasActiveZone = "";
  canvasOpenDetailId = undefined;

  try {
    currentRetrieval = await requestRetrieval(requestedText, requestedPolicy);
    currentSession = currentRetrieval.localSession;
  } catch (error) {
    currentRetrieval = undefined;
    currentSession = createResearchSession(requestedText, data);
    retrievalFailure = error instanceof Error ? `${error.message}；本次仅运行本地已校核证据切片。` : "服务端检索不可用；本次仅运行本地已校核证据切片。";
  } finally {
    runtimeClaims = new Map(currentSession.claims.map((claim) => [claim.id, claim]));
    runtimeClaims.set(propState.result.id, propState.result);
    sceneEditing = currentDraft !== requestedText;
    sceneBuilt = true;
    propState.context = {
      year: currentSession.parsed.year ?? propState.context.year,
      location: currentSession.parsed.location === "未识别" ? propState.context.location : currentSession.parsed.location,
      identity: currentSession.parsed.character.join(" · ") || propState.context.identity,
    };
    propState.result = evaluateProp(propState.query, propState.context, data);
    propState.report = undefined;
    propState.failure = undefined;
    auditState.draft = currentSession.parsed.rawText;
    auditState.report = undefined;
    auditState.failure = undefined;
    auditState.fileName = undefined;
    auditState.dirty = false;
    runtimeClaims.set(propState.result.id, propState.result);
    renderApp();
    scheduleWorkspaceSave(0);
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>("#scene-board")?.scrollIntoView({ behavior: "auto", block: "start" });
    });
    if (!currentSession.parsed.scope.eligible) showRunToast("范围门禁已生效：没有调用官方接口，也未套用默认样例", archivedBatch);
    else if (currentRetrieval?.providerStatus === "not-run-policy") showRunToast(`已校核模式完成：${currentRetrieval.stats.planned} 项查询已规划 · 模型与检索 API 均未调用`, archivedBatch);
    else if (currentRetrieval?.mode === "live-public-linked-data") showRunToast(`公开道路取证完成：${currentRetrieval.stats.candidates} 条候选 · 均未自动裁定`, archivedBatch);
    else if (currentRetrieval?.mode === "live-official-api") showRunToast(`官方检索完成：${currentRetrieval.stats.candidates} 条候选材料 · 均未自动裁定`, archivedBatch);
    else if (currentRetrieval?.mode === "live-provider-degraded") showRunToast(`官方检索部分完成：${currentRetrieval.stats.candidates} 条候选 · ${currentRetrieval.stats.failed} 项失败`, archivedBatch);
    else if (retrievalFailure) showRunToast("服务端未连接：已诚实降级到本地证据切片", archivedBatch);
    else showRunToast(`上海图书馆深度检索尚未连接 · 已生成 ${currentRetrieval?.stats.planned ?? 0} 项查询计划`, archivedBatch);
  }
}

async function requestPropRetrieval(query: string, context: PropContext, requestedPolicy: ExecutionPolicy): Promise<PropRetrievalReport> {
  const response = await fetch("/api/prop-check", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, context, executionPolicy: requestedPolicy }),
  });
  if (!response.ok) throw new Error(`道具检索服务返回 ${response.status}`);
  const report = await response.json() as PropRetrievalReport;
  if (report.schemaVersion !== "1.2.0" || report.executionPolicy !== requestedPolicy || !report.localVerdict || !report.stats) throw new Error("道具检索服务返回了无法识别的数据结构");
  return report;
}

async function requestPublicArchive(query: string, year?: number): Promise<PublicArchiveReport> {
  const response = await fetch("/api/public-archive-search", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, year }),
  });
  if (!response.ok) throw new Error(`公开辅助库返回 ${response.status}`);
  const report = await response.json() as PublicArchiveReport;
  if (report.schemaVersion !== "1.0.0" || !Array.isArray(report.candidates)) throw new Error("公开辅助库返回了无法识别的数据结构");
  return report;
}

async function continueLaneResearch(laneId: string, query: string, zone: CanvasZoneId, detailId: string): Promise<void> {
  const cleanQuery = query.trim();
  if (!cleanQuery || laneResearchRuns.get(laneId)?.running) return;
  canvasActiveZone = zone;
  canvasOpenDetailId = detailId;
  laneResearchRuns.set(laneId, { query: cleanQuery, running: true });
  renderApp();
  try {
    const report = await requestPropRetrieval(cleanQuery.slice(0, 120), {
      year: currentSession.parsed.year,
      location: currentSession.parsed.location === "未识别" ? "上海" : currentSession.parsed.location,
      identity: currentSession.parsed.character.join(" · ").slice(0, 80),
    }, executionPolicy);
    const needsVisualFallback = executionPolicy === "live-official" && !report.candidates.some((candidate) => Boolean(normalizeOfficialImageUrl(candidate.imageUrl)));
    const publicReport = needsVisualFallback ? await requestPublicArchive(cleanQuery.slice(0, 120), currentSession.parsed.year) : undefined;
    laneResearchRuns.set(laneId, { query: cleanQuery, running: false, report, publicReport });
  } catch (error) {
    laneResearchRuns.set(laneId, {
      query: cleanQuery,
      running: false,
      failure: error instanceof Error ? error.message : "本轮追查暂时失败",
    });
  }
  renderApp();
  const completed = laneResearchRuns.get(laneId);
  showToast(completed?.report
    ? `已继续追查“${cleanQuery}”：官方 ${completed.report.stats.candidates} 条${completed.publicReport?.candidates.length ? ` · 公开辅助 ${completed.publicReport.candidates.length} 条` : ""}`
    : `“${cleanQuery}”追查暂未取得结果`);
}

async function checkProp(): Promise<void> {
  const result = document.querySelector<HTMLElement>("#prop-result");
  const button = document.querySelector<HTMLButtonElement>("#check-prop");
  if (!result || !button) return;
  const requestedQuery = propState.query.trim();
  const requestedContext = { ...propState.context };
  const requestedPolicy = executionPolicy;
  const previousClaimId = propState.result.id;
  const archivedBatch = archiveCurrentReviews("prop-rerun", currentSession.parsed.rawText, new Set([previousClaimId]));
  button.disabled = true;
  result.classList.add("is-loading");
  document.querySelectorAll<HTMLInputElement>(".prop-search input").forEach((input) => { input.disabled = true; });
  propState.failure = undefined;
  reviewState = undefined;

  try {
    propState.report = await requestPropRetrieval(requestedQuery, requestedContext, requestedPolicy);
    propState.result = propState.report.localVerdict;
  } catch (error) {
    propState.report = undefined;
    propState.result = evaluateProp(requestedQuery, requestedContext, data);
    propState.failure = error instanceof Error ? `${error.message}；本次只保留本地校核结果。` : "道具专项检索不可用；本次只保留本地校核结果。";
  } finally {
    runtimeClaims.set(propState.result.id, propState.result);
    result.innerHTML = renderPropWorkspaceResult();
    result.classList.remove("is-loading");
    button.disabled = false;
    document.querySelectorAll<HTMLInputElement>(".prop-search input").forEach((input) => { input.disabled = false; });
    scheduleWorkspaceSave(0);
    if (propState.report?.providerStatus === "not-run") showRunToast("范围门禁已阻止道具检索：零网络请求", archivedBatch);
    else if (propState.report?.providerStatus === "not-run-policy") showRunToast(`已校核道具核验完成：${propState.report.stats.planned} 项查询已规划 · 模型与检索 API 均未调用`, archivedBatch);
    else if (propState.report?.mode === "live-public-linked-data") showRunToast(`公开道路取证完成：${propState.report.stats.candidates} 条候选 · 均待人工判读`, archivedBatch);
    else if (propState.report?.mode === "live-official-api") showRunToast(`道具取证完成：${propState.report.stats.candidates} 条候选 · 均待人工判读`, archivedBatch);
    else if (propState.report?.mode === "live-provider-degraded") showRunToast(`道具取证部分完成：${propState.report.stats.candidates} 条候选 · ${propState.report.stats.failed} 项失败`, archivedBatch);
    else if (propState.failure) showRunToast("道具检索服务未连接：已诚实降级到本地规则", archivedBatch);
    else showRunToast(`上海图书馆深度检索尚未连接 · 已生成 ${propState.report?.stats.planned ?? 0} 项道具查询计划`, archivedBatch);
  }
}

type AuditProgressPayload = Pick<UnifiedProgressState, "phase" | "label" | "completed" | "total">;

function validateAuditReport(report: AuditRetrievalReport, requestedPolicy: ExecutionPolicy): AuditRetrievalReport {
  if (report.schemaVersion !== "1.2.0" || report.executionPolicy !== requestedPolicy || !report.localSession || !Array.isArray(report.findingRuns) || !report.stats || !report.semanticExtraction) {
    throw new Error("剧本审计服务返回了无法识别的数据结构");
  }
  return report;
}

async function requestAuditRetrieval(
  text: string,
  requestedPolicy: ExecutionPolicy,
  onProgress?: (progress: AuditProgressPayload) => void,
): Promise<AuditRetrievalReport> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 85_000);
  try {
    const response = await fetch("/api/script-audit", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/x-ndjson" },
      body: JSON.stringify({ text, executionPolicy: requestedPolicy }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`剧本审计服务返回 ${response.status}`);
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/x-ndjson") || !response.body) {
      return validateAuditReport(await response.json() as AuditRetrievalReport, requestedPolicy);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const validPhases = new Set<UnifiedProgressPhase>(["semantic", "official", "public", "synthesis", "finalizing"]);
    let buffer = "";
    let report: AuditRetrievalReport | undefined;

    const consumeLine = (line: string): void => {
      if (!line.trim()) return;
      const message = JSON.parse(line) as {
        type?: string;
        phase?: UnifiedProgressPhase;
        label?: string;
        completed?: number;
        total?: number;
        report?: AuditRetrievalReport;
        error?: string;
      };
      if (message.type === "error") throw new Error(message.error || "剧本审计服务运行失败");
      if (message.type === "result" && message.report) {
        report = message.report;
        return;
      }
      if (message.type === "progress" && message.phase && validPhases.has(message.phase) && typeof message.label === "string") {
        onProgress?.({
          phase: message.phase,
          label: message.label,
          completed: Number.isFinite(message.completed) ? Math.max(0, Number(message.completed)) : 0,
          total: Number.isFinite(message.total) ? Math.max(0, Number(message.total)) : 0,
        });
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(consumeLine);
      if (done) break;
    }
    consumeLine(buffer);
    if (!report) throw new Error("剧本审计服务提前结束，没有返回结果");
    return validateAuditReport(report, requestedPolicy);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("完整考据超过 85 秒，已自动停止等待");
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

async function runUnifiedAnalysis(input: string): Promise<void> {
  const requestedText = input.trim();
  if (!requestedText || unifiedRunning || fullSceneGeneration.status === "running") return;
  const requestedPolicy = executionPolicy;
  const archivedBatch = archiveCurrentReviews("script-audit-rerun", requestedText);
  currentDraft = requestedText;
  auditState.draft = requestedText;
  auditState.dirty = true;
  unifiedRunning = true;
  unifiedFailure = undefined;
  reviewState = undefined;
  laneResearchRuns = new Map();
  canvasActiveZone = "";
  canvasOpenDetailId = undefined;
  resetVisualStudios();
  activeMode = "research";
  beginUnifiedProgress();
  renderApp();
  updateUnifiedProgressDom();

  try {
    auditState.report = await requestAuditRetrieval(requestedText, requestedPolicy, setUnifiedProgress);
    currentSession = auditState.report.localSession;
    currentRetrieval = auditState.report;
  } catch (error) {
    auditState.report = undefined;
    currentRetrieval = undefined;
    currentSession = createResearchSession(requestedText, data);
    unifiedFailure = error instanceof Error
      ? `${error.message}；已自动降级到本地保守分析。`
      : "检索服务暂时不可用；已自动降级到本地保守分析。";
  } finally {
    auditState.draft = requestedText;
    auditState.dirty = false;
    auditState.failure = unifiedFailure;
    currentDraft = requestedText;
    sceneEditing = false;
    sceneBuilt = true;
    unifiedRunning = false;
    stopUnifiedProgress();
    runtimeClaims = new Map(currentSession.claims.map((claim) => [claim.id, claim]));
    propState.context = {
      year: currentSession.parsed.year ?? propState.context.year,
      location: currentSession.parsed.location === "未识别" ? propState.context.location : currentSession.parsed.location,
      identity: currentSession.parsed.character.join(" · ") || propState.context.identity,
    };
    propState.result = evaluateProp(propState.query, propState.context, data);
    propState.report = undefined;
    propState.failure = undefined;
    runtimeClaims.set(propState.result.id, propState.result);
    renderApp();
    scheduleWorkspaceSave(0);
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>("#scene-board")?.scrollIntoView({ behavior: "auto", block: "start" });
      document.querySelector<HTMLTextAreaElement>("#scene-workbench-input")?.focus({ preventScroll: true });
    });
    await generateFullScene();
    const deliveryLabel = fullSceneGeneration.status === "done"
      ? "完整场景已生成"
      : `完整场景完成 ${fullSceneGeneration.completed}/${fullSceneGeneration.total}`;
    if (auditState.report?.providerStatus === "not-run-policy") {
      showRunToast(`${deliveryLabel}：${currentSession.audit.length} 个考据点 · ${auditState.report.stats.planned} 项查询计划`, archivedBatch);
    } else if (auditState.report?.mode === "live-provider-degraded") {
      showRunToast(`${deliveryLabel}；官方取证部分完成，${auditState.report.stats.failed} 项失败`, archivedBatch);
    } else if (unifiedFailure) {
      showRunToast(`${deliveryLabel}；检索服务未连接`, archivedBatch);
    } else {
      const expansion = auditState.report?.researchExpansion;
      showRunToast(expansion
        ? `${deliveryLabel}：官方 ${auditState.report?.stats.candidates ?? 0} 条 · 公开 ${expansion.stats.candidates} 条 · 制作判断 ${expansion.stats.judged} 项`
        : `${deliveryLabel}：${currentSession.audit.length} 个考据点`, archivedBatch);
    }
  }
}

async function runScriptAudit(): Promise<void> {
  const button = document.querySelector<HTMLButtonElement>("#run-script-audit");
  const requestedText = auditState.draft.trim();
  const requestedPolicy = executionPolicy;
  if (!button || button.disabled || !requestedText) return;
  const archivedBatch = archiveCurrentReviews("script-audit-rerun", requestedText);
  button.disabled = true;
  const copy = button.querySelector<HTMLElement>("strong");
  if (copy) copy.textContent = requestedPolicy === "verified-local-only" ? "正在拆解并规划 · 不调用模型或接口" : "正在拆解、规划并检查";
  document.querySelector<HTMLTextAreaElement>("#audit-input")?.setAttribute("disabled", "true");
  document.querySelector<HTMLInputElement>("#audit-file")?.setAttribute("disabled", "true");
  auditState.failure = undefined;
  reviewState = undefined;
  laneResearchRuns = new Map();
  canvasActiveZone = "";
  canvasOpenDetailId = undefined;

  try {
    auditState.report = await requestAuditRetrieval(requestedText, requestedPolicy);
    currentSession = auditState.report.localSession;
    currentRetrieval = auditState.report;
  } catch (error) {
    auditState.report = undefined;
    currentSession = createResearchSession(requestedText, data);
    currentRetrieval = undefined;
    auditState.failure = error instanceof Error ? `${error.message}；本次只保留本地保守抽取与已校核规则。` : "剧本专项检索不可用；本次只保留本地审计。";
  } finally {
    currentDraft = requestedText;
    auditState.draft = requestedText;
    auditState.dirty = false;
    sceneEditing = false;
    sceneBuilt = true;
    runtimeClaims = new Map(currentSession.claims.map((claim) => [claim.id, claim]));
    propState.context = {
      year: currentSession.parsed.year ?? propState.context.year,
      location: currentSession.parsed.location === "未识别" ? propState.context.location : currentSession.parsed.location,
      identity: currentSession.parsed.character.join(" · ") || propState.context.identity,
    };
    propState.result = evaluateProp(propState.query, propState.context, data);
    propState.report = undefined;
    propState.failure = undefined;
    runtimeClaims.set(propState.result.id, propState.result);
    renderApp();
    scheduleWorkspaceSave(0);
    window.requestAnimationFrame(() => document.querySelector<HTMLElement>("#audit-run-region")?.scrollIntoView({ behavior: "auto", block: "start" }));
    if (auditState.report?.providerStatus === "not-run") showRunToast(currentSession.parsed.scope.eligible ? "没有安全抽取到独立对象：未执行官方请求" : "范围门禁已阻止剧本审计：零网络请求", archivedBatch);
    else if (auditState.report?.providerStatus === "not-run-policy") showRunToast(`已校核剧本审计完成：${currentSession.audit.length} 个考据点 · ${auditState.report.stats.planned} 项查询 · 模型与检索 API 均未调用`, archivedBatch);
    else if (auditState.report?.mode === "live-public-linked-data") showRunToast(`公开道路逐项取证完成：${auditState.report.stats.candidates} 条候选 · 均待人工判读`, archivedBatch);
    else if (auditState.report?.mode === "live-official-api") showRunToast(`逐项取证完成：${auditState.report.stats.candidates} 条候选 · 均待人工判读`, archivedBatch);
    else if (auditState.report?.mode === "live-provider-degraded") showRunToast(`逐项取证部分完成：${auditState.report.stats.candidates} 条候选 · ${auditState.report.stats.failed} 项失败`, archivedBatch);
    else if (auditState.failure) showRunToast("剧本审计服务未连接：已诚实降级到本地规则", archivedBatch);
    else showRunToast(`已拆出 ${currentSession.audit.length} 个考据点 · 规划 ${auditState.report?.stats.planned ?? 0} 项查询 · 零网络请求`, archivedBatch);
  }
}

async function importAuditFile(file: File): Promise<void> {
  const isFdx = /\.fdx$/i.test(file.name);
  if (!/\.(?:fdx|txt|md|markdown|fountain)$/i.test(file.name)) {
    showToast("当前支持 .fdx、.txt、.md、.markdown 与 .fountain 剧本");
    return;
  }
  const byteLimit = isFdx ? 5 * 1024 * 1024 : 192 * 1024;
  if (file.size > byteLimit) {
    showToast(isFdx ? "FDX 超过 5MB；请先拆分需要审计的场次" : "文本文件超过 192KB；请先截取需要审计的一页或一个场景");
    return;
  }
  let text: string;
  let importSummary = "";
  try {
    const raw = await file.text();
    if (isFdx) {
      const imported = parseFinalDraftXml(raw);
      text = imported.text;
      importSummary = ` · ${imported.paragraphCount} 段 · ${imported.sceneHeadingCount} 个场景标题`;
    } else {
      text = raw.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
    }
  } catch (error) {
    showToast(error instanceof ScriptImportError ? error.message : "剧本文件读取失败；没有改变当前草稿");
    return;
  }
  if (!text.trim() || text.includes("\0") || text.length > 120_000) {
    showToast("解析后的剧本文本为空、包含无效字符，或超过 120,000 字");
    return;
  }
  auditState.draft = text;
  auditState.fileName = file.name;
  auditState.failure = undefined;
  auditState.dirty = text.trim() !== currentSession.parsed.rawText;
  renderApp();
  scheduleWorkspaceSave();
  document.querySelector<HTMLTextAreaElement>("#audit-input")?.focus();
  showToast(`已导入 ${file.name}${importSummary} · 尚未运行审计`);
}

function exportBriefJson(): void {
  const brief = collectEvidenceBrief();
  const blob = new Blob([JSON.stringify(brief, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `zaojing-${currentSession.parsed.year ?? "undated"}-evidence-package.json`;
  anchor.click();
  URL.revokeObjectURL(url);
  showToast(`机器证据包已下载：${brief.claims.length} 个判断 · ${brief.sources.length} 个来源节点`);
}

function exportReviewArchive(): void {
  const payload = {
    schemaVersion: "1.0.0",
    exportedAt: new Date().toISOString(),
    workspaceId: DEFAULT_WORKSPACE_ID,
    totalRecords: archivedReviewCount(reviewArchive),
    guardrail: "历史判读属于旧场景或旧查询，不得自动应用到当前主张。",
    batches: reviewArchive,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `zaojing-review-history-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
  showToast(`判读历史已下载：${payload.batches.length} 次修订 · ${payload.totalRecords} 条记录`);
}

function openReviewArchive(): void {
  if (!reviewArchive.length) {
    showToast("还没有历史判读；发生修订时会自动保留受影响记录");
    return;
  }
  reviewArchiveOpen = true;
  reviewState = undefined;
  briefOpen = false;
  renderApp();
  window.requestAnimationFrame(() => document.querySelector<HTMLButtonElement>("#history-close")?.focus({ preventScroll: true }));
}

function closeReviewArchive(): void {
  if (!reviewArchiveOpen) return;
  reviewArchiveOpen = false;
  renderApp();
}

function openBrief(): void {
  try {
    collectEvidenceBrief();
    briefOpen = true;
    reviewState = undefined;
    renderApp();
    window.requestAnimationFrame(() => document.querySelector<HTMLButtonElement>("#brief-close")?.focus());
  } catch (error) {
    showToast(error instanceof Error ? `场景简报无法生成：${error.message}` : "场景简报无法生成");
  }
}

function closeBrief(): void {
  if (!briefOpen) return;
  briefOpen = false;
  renderApp();
}

renderApp();
void restoreWorkspace();

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const studioTab = target.closest<HTMLButtonElement>("[data-visual-studio-tab]");
  if (studioTab?.dataset.visualStudioTab && visualStudioOrder.includes(studioTab.dataset.visualStudioTab as VisualStudioId)) {
    activeVisualStudio = studioTab.dataset.visualStudioTab as VisualStudioId;
    refreshVisualStudios();
    return;
  }
  const visualReference = target.closest<HTMLButtonElement>("[data-visual-reference]");
  if (visualReference?.dataset.visualReference) {
    const state = visualStudioState(activeVisualStudio);
    const referenceId = visualReference.dataset.visualReference;
    if (state.selectedReferenceIds.has(referenceId)) state.selectedReferenceIds.delete(referenceId);
    else state.selectedReferenceIds.add(referenceId);
    state.generation = { status: "idle" };
    refreshVisualStudios();
    return;
  }
  const visualDirection = target.closest<HTMLButtonElement>("[data-visual-direction]");
  if (visualDirection?.dataset.visualDirection) {
    const direction = visualDirection.dataset.visualDirection as SceneVisualDirection;
    if (visualStudioConfig[activeVisualStudio].directions.some(([candidate]) => candidate === direction)) {
      const state = visualStudioState(activeVisualStudio);
      state.direction = direction;
      state.generation = { status: "idle" };
      refreshVisualStudios();
    }
    return;
  }
  if (target.closest("#generate-scene-visual")) {
    void generateSceneVisual(activeVisualStudio);
    return;
  }
  const costumeReference = target.closest<HTMLButtonElement>("[data-costume-reference]");
  if (costumeReference?.dataset.costumeReference) {
    const referenceId = costumeReference.dataset.costumeReference;
    if (selectedCostumeReferenceIds.has(referenceId)) selectedCostumeReferenceIds.delete(referenceId);
    else selectedCostumeReferenceIds.add(referenceId);
    costumeGeneration = { status: "idle" };
    refreshCostumeStudio();
    return;
  }
  const costumeDirectionButton = target.closest<HTMLButtonElement>("[data-costume-direction]");
  if (costumeDirectionButton?.dataset.costumeDirection) {
    const direction = costumeDirectionButton.dataset.costumeDirection as CostumeDirection;
    if (direction in costumeDirectionLabels) {
      costumeDirection = direction;
      costumeGeneration = { status: "idle" };
      refreshCostumeStudio();
    }
    return;
  }
  if (target.closest("#generate-costume")) {
    void generateCostume();
    return;
  }
  const policyButton = target.closest<HTMLButtonElement>("[data-execution-policy]");
  const requestedPolicy = policyButton?.dataset.executionPolicy;
  if (requestedPolicy === "verified-local-only" || requestedPolicy === "live-official") {
    if (executionPolicy !== requestedPolicy) {
      executionPolicy = requestedPolicy;
      renderApp();
      scheduleWorkspaceSave();
      showToast(requestedPolicy === "verified-local-only"
        ? "下一次运行：已校核证据切片 · 模型与检索 API 均未调用"
        : "下一次运行：实时官方取证 · 按凭据配置执行");
    }
    return;
  }
  const modeButton = target.closest<HTMLButtonElement>("[data-mode]");
  if (modeButton?.dataset.mode) switchView(modeButton.dataset.mode);

  const evidenceTarget = target.closest<HTMLElement>("[data-evidence]");
  if (evidenceTarget?.dataset.evidence) openEvidence(evidenceTarget.dataset.evidence);

  const reviewTarget = target.closest<HTMLButtonElement>("[data-review-claim][data-review-candidate]");
  if (reviewTarget?.dataset.reviewClaim && reviewTarget.dataset.reviewCandidate) {
    openReview(reviewTarget.dataset.reviewClaim, reviewTarget.dataset.reviewCandidate);
  }

  const preset = target.closest<HTMLButtonElement>("[data-prop-preset]");
  if (preset?.dataset.propPreset) {
    propState.query = preset.dataset.propPreset;
    const input = document.querySelector<HTMLInputElement>("#prop-query");
    if (input) input.value = propState.query;
    checkProp();
  }

  if (target.closest("#edit-scene")) {
    sceneEditing = !sceneEditing;
    if (!sceneEditing) currentDraft = currentSession.parsed.rawText;
    renderApp();
    scheduleWorkspaceSave();
    if (sceneEditing) document.querySelector<HTMLTextAreaElement>("#scene-input")?.focus();
  }
  if (target.closest("#build-scene")) void runUnifiedAnalysis(currentDraft);
  if (target.closest("#drawer-close") || target.closest("#drawer-scrim")) closeDrawer();
  if (target.closest("#review-close") || target.closest("#review-scrim")) closeReview();
  if (target.closest("#open-review-archive")) openReviewArchive();
  if (target.closest("#history-close") || target.closest("#history-scrim")) closeReviewArchive();
  if (target.closest("#download-review-archive")) exportReviewArchive();
  if (target.closest("#export-brief")) openBrief();
  if (target.closest("#brief-close") || target.closest("#brief-scrim")) closeBrief();
  if (target.closest("#download-brief-json")) exportBriefJson();
  if (target.closest("#print-brief")) window.print();
  if (target.closest("#check-prop")) checkProp();
  if (target.closest("#run-script-audit")) runScriptAudit();
  if (target.closest("#restore-workspace")) void restoreWorkspace(true);
  if (target.closest("#reset-workspace")) void resetPersistedWorkspace();
  if (target.closest("#audit-demo")) {
    auditState.draft = curatedText;
    auditState.fileName = "ZJ-1934-001 演示剧本";
    auditState.failure = undefined;
    auditState.dirty = curatedText !== currentSession.parsed.rawText;
    renderApp();
    scheduleWorkspaceSave();
    document.querySelector<HTMLTextAreaElement>("#audit-input")?.focus();
  }
});

document.addEventListener("input", (event) => {
  const target = event.target as HTMLInputElement | HTMLTextAreaElement;
  if (target.id === "scene-workbench-input") {
    currentDraft = target.value;
    auditState.draft = target.value;
    auditState.failure = undefined;
    auditState.dirty = target.value.trim() !== currentSession.parsed.rawText;
    sceneEditing = auditState.dirty;
    const preview = createResearchSession(target.value, data);
    const breakdown = document.querySelector<HTMLElement>("#scene-breakdown");
    if (breakdown) breakdown.outerHTML = renderSceneBreakdown(preview);
    const buildButton = document.querySelector<HTMLButtonElement>("#build-scene");
    if (buildButton) buildButton.disabled = !target.value.trim() || unifiedRunning;
    const draftState = document.querySelector<HTMLElement>("#scene-draft-state");
    if (draftState) draftState.textContent = sceneEditing ? "文本已修改；重新构建后更新下方 Scene Board。" : "输入一句场景或粘贴一页剧本。";
    scheduleWorkspaceSave();
  }
  if (target.id === "scene-input") {
    currentDraft = target.value;
    updateDraftPreview();
    scheduleWorkspaceSave();
  }
  if (target.id === "audit-input") {
    auditState.draft = target.value;
    auditState.failure = undefined;
    auditState.fileName = undefined;
    auditState.dirty = target.value.trim() !== currentSession.parsed.rawText;
    const lineCount = target.value.trim() ? target.value.trim().split(/\n+/).length : 0;
    const meta = document.querySelector<HTMLElement>("#audit-draft-meta");
    const disclosure = document.querySelector<HTMLElement>("#audit-current-disclosure");
    const state = document.querySelector<HTMLElement>(".audit-intake__state");
    const runButton = document.querySelector<HTMLButtonElement>("#run-script-audit");
    const runRegion = document.querySelector<HTMLElement>("#audit-run-region");
    const impactRegion = document.querySelector<HTMLElement>("#audit-revision-impact");
    if (meta) meta.textContent = `粘贴输入 · ${lineCount} 行 · ${target.value.length} 字`;
    if (disclosure) disclosure.textContent = auditState.dirty ? "输入已修改；下方判断仍属于上一次运行，点击运行剧本审计后才会更新。" : "当前数字只代表保守抽取与已校核规则命中，不代表整页剧本已无遗漏。";
    if (state) {
      state.className = `audit-intake__state audit-intake__state--${auditState.dirty ? "dirty" : "ready"}`;
      state.textContent = auditState.dirty ? "草稿未运行" : "当前会话";
    }
    if (runButton) runButton.disabled = !target.value.trim();
    const runCopy = runButton?.querySelector<HTMLElement>("strong");
    if (runCopy) runCopy.textContent = adjudications.length ? `运行并归档 ${adjudications.length} 条判读` : "运行剧本审计";
    if (runRegion) runRegion.innerHTML = renderAuditRetrieval(undefined, undefined);
    if (impactRegion) impactRegion.innerHTML = renderRevisionImpact(currentSession.parsed.rawText, auditState.draft, adjudications.length);
    scheduleWorkspaceSave();
  }
  let propChanged = false;
  const previousPropClaimId = propState.result.id;
  if (target.id === "prop-query") { propState.query = target.value; propChanged = true; }
  if (target.id === "prop-year") { propState.context.year = target.value ? Number(target.value) : undefined; propChanged = true; }
  if (target.id === "prop-location") { propState.context.location = target.value; propChanged = true; }
  if (target.id === "prop-identity") { propState.context.identity = target.value; propChanged = true; }
  if (propChanged) {
    const archivedBatch = archiveCurrentReviews("prop-context-change", currentSession.parsed.rawText, new Set([previousPropClaimId]));
    propState.report = undefined;
    propState.failure = undefined;
    propState.result = evaluateProp(propState.query, propState.context, data);
    runtimeClaims.set(propState.result.id, propState.result);
    const result = document.querySelector<HTMLElement>("#prop-result");
    if (result) result.innerHTML = renderPropWorkspaceResult();
    scheduleWorkspaceSave();
    if (archivedBatch) showToast(`道具上下文已变化：${archivedBatch.records.length} 条旧判读已转入历史`);
  }
});

document.addEventListener("change", (event) => {
  const target = event.target as HTMLInputElement;
  if (target.id !== "audit-file") return;
  const file = target.files?.[0];
  if (file) void importAuditFile(file);
  target.value = "";
});

document.addEventListener("submit", (event) => {
  const form = event.target as HTMLFormElement;
  if (form.id !== "candidate-review-form") return;
  event.preventDefault();
  submitReview(form);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (reviewState) closeReview();
    else if (briefOpen) closeBrief();
    else closeDrawer();
  }
  if (event.key === "Enter" && (event.target as HTMLElement).id === "prop-query") checkProp();
});

window.addEventListener("beforeunload", (event) => {
  if (workspaceStatus === "dirty" || workspaceStatus === "saving") event.preventDefault();
});

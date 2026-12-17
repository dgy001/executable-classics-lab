import { readFileSync } from "node:fs";

let assertions = 0;

function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  if (!condition) throw new Error(message);
}

const source = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
const shellStart = source.indexOf("function renderShell(): string");
const shellEnd = source.indexOf("function renderApp(): void", shellStart);
const shell = source.slice(shellStart, shellEnd);
const workspaceStart = source.indexOf("function renderUnifiedWorkspace(): string");
const workspaceEnd = source.indexOf("function renderReviewArchive(): string", workspaceStart);
const workspace = source.slice(workspaceStart, workspaceEnd);
const boardStart = source.indexOf("function renderSceneBoardOutput(): string");
const boardEnd = source.indexOf("function renderUnifiedWorkspace(): string", boardStart);
const board = source.slice(boardStart, boardEnd);
const pipelineStart = source.indexOf("function renderEvidenceWorkflow(");
const pipelineEnd = source.indexOf("function renderSceneBoardOutput(): string", pipelineStart);
const pipelineUi = source.slice(pipelineStart, pipelineEnd);
const evidenceStart = source.indexOf("function openEvidence(claimId: string): void");
const evidenceEnd = source.indexOf("function renderAdjudicationRecord", evidenceStart);
const evidenceUi = source.slice(evidenceStart, evidenceEnd);

check(shellStart >= 0 && shellEnd > shellStart, "必须能定位主界面渲染函数");
check(shell.includes("renderUnifiedWorkspace()"), "主界面必须渲染统一工作区");
check(shell.includes("unified-header"), "主界面必须使用单入口页头");
check(!shell.includes("mode-nav") && !shell.includes("data-mode"), "主界面不得重新暴露工作模式导航");
check(!shell.includes("renderResearchView()") && !shell.includes("renderPropView()") && !shell.includes("renderAuditView()"), "主界面不得并列渲染三套工作流页面");
check(workspaceStart >= 0 && workspaceEnd > workspaceStart, "必须能定位单流程工作台");
check(workspace.includes("scene-intake__grid") && workspace.includes("script-input") && workspace.includes("renderSceneBreakdown(parserSession)"), "输入与自动拆解必须左右并排");
check((workspace.match(/id="scene-workbench-input"/g) ?? []).length === 1, "页面必须只有一个剧本 / 场景输入");
check((workspace.match(/id="build-scene"/g) ?? []).length === 1 && workspace.includes("BUILD SCENE"), "页面必须只有一个 BUILD SCENE 主动作");
check(source.includes('target.closest("#build-scene")') && source.includes("runUnifiedAnalysis(currentDraft)"), "一次 BUILD SCENE 必须自动触发完整分析");
check(source.includes("await requestAuditRetrieval(requestedText, requestedPolicy)"), "一次构建必须自动进入完整剧本审计与取证链");
check(source.includes("sceneEditing = auditState.dirty;") && !source.includes("sceneEditing = sceneBuilt && auditState.dirty"), "首次构建前修改输入也必须进入可持久化的编辑态");
check(boardStart >= 0 && boardEnd > boardStart, "必须能定位 Scene Board 渲染函数");
check(board.includes("CHARACTER") && board.includes("STREET") && board.includes("TRANSPORT") && board.includes("CAFÉ") && board.includes("VISUAL LANGUAGE") && source.includes("ANACHRONISM CHECK"), "Scene Board 必须包含全部制作考据区");
check(pipelineStart >= 0 && pipelineEnd > pipelineStart, "必须能定位自动考据流水线渲染函数");
check(source.includes("buildEvidencePipeline(session, sources, media, report)"), "流水线必须从当前输入会话、馆藏图索引与检索报告动态生成，不能读取一张人工答案表");
check(board.includes("renderEvidenceWorkflow(outputSession, currentRetrieval, false)"), "Scene Board 必须先呈现自动关键词流水线");
check(source.includes('type CanvasZoneId = "character" | "street" | "transport" | "cafe" | "visual"') && source.includes("canvasZoneDefinitions"), "默认画布必须把原子关键词聚合为五个制作区域");
check(pipelineUi.includes('data-canvas-zone="${definition.id}"') && pipelineUi.includes("canvas-zone__image") && pipelineUi.includes("展开${escapeHtml(definition.label)}制作方案"), "默认视图必须用图片为主的制作区域卡，而不是平铺全部关键词");
check(source.includes("data-canvas-zone-branch") && source.includes("focusZone(zoneTrigger)") && css.includes(".canvas-branch.is-expanded"), "点击制作区域必须自动聚焦并只展开该区域的具体方案");
check(pipelineUi.includes("pipeline.lanes.filter((lane) => lane.status === \"anachronism\")") && pipelineUi.includes("canvas-alert"), "时代错误必须作为独立穿帮警报置于默认总览");
check(pipelineUi.includes("data-canvas-viewport") && pipelineUi.includes("data-canvas-stage") && pipelineUi.includes("canvas-edge") && pipelineUi.includes("canvas-node--keyword"), "关键词必须进入可平移缩放的节点画布，并沿细线串联");
check(css.includes(".canvas-edges") && css.includes("display: block !important"), "画布连线必须覆盖项目早期的全局 SVG 隐藏规则，不能只在 DOM 中存在");
check(pipelineUi.includes("canvas-signal--${visibleStatus}") && pipelineUi.includes("pipelineGateLabels[lane.status]"), "每个关键词必须用小灯而不是大段文字表达核验状态");
check(pipelineUi.includes('lane.status === "anachronism"') && pipelineUi.includes("return;"), "红灯关键词必须在闸门停线，不得继续生成制作候选");
check(source.includes("function renderCanvasCandidateDetail(") && source.includes("data-canvas-detail") && source.includes("打开原文"), "每个候选节点必须点开后显示摘要并保留原文入口");
check(source.includes("data-lane-research") && source.includes("continueLaneResearch") && source.includes("requestPublicArchive"), "关键词节点必须能继续自动追查，并在官方缺图时使用有边界的公开辅助源");
check(source.includes("function canvasCandidateVisual(") && source.includes("renderCanvasImage(visual") && css.includes(".canvas-node--media"), "有图候选必须在画布与详情中以图片为主，无图时才只显示文字");
check(source.includes("if (unifiedRunning) return renderEvidenceWorkflow(outputSession, undefined, true)"), "提交后必须立即显示运行中的流水线，而不是等待静态结果一次性出现");
check(source.includes("pointerdown") && source.includes("pointermove") && source.includes('event.key === "0"') && css.includes("touch-action: none"), "画布必须支持拖动、缩放、适合视图与键盘操作");
check(css.includes("@keyframes canvas-draw") && css.includes("@keyframes canvas-node-in") && css.includes("@media (prefers-reduced-motion: reduce)"), "细线与节点必须有克制进场动画并尊重减少动态偏好");
check(board.includes("<details class=\"full-research-ledger\">") && board.includes("<summary>完整资料</summary>"), "长篇深度资料必须默认收起，不得继续淹没主画布");
check(board.includes("renderTransportResearchMap()") && source.includes("1937 年上海电车线路图") && source.includes("打开原图与出处"), "相邻年份线路图必须以可见原图和明确边界进入交通区");
check(board.includes("renderCafeResearchLedger()") && source.includes("1934 年原始名录命中") && source.includes("打开整本原件"), "咖啡馆区必须直接呈现可扫描的1934原始名录命中行");
check(["board-character", "board-street", "board-transport", "board-cafe", "board-visual", "board-audit"].every((id) => source.includes(`id=\"${id}\"`)), "流水线下方必须保留每个深度证据分区");
check((board.match(/renderMediaGallery\(/g) ?? []).length === 5, "五个视觉考据区必须分别呈现原图或明确的取证缺口");
check(source.includes("items.slice(0, 3)") && source.includes("historical-media-more") && source.includes("查看其余"), "每个原图区默认只展示三张关键图，其余原图必须可展开查看");
check(board.includes("scene-sources-more") && board.includes("查看完整出处"), "完整出处必须默认收起，避免元数据再次淹没制作结论");
check(source.includes("normalizeOfficialImageUrl(asset.url)") && source.includes("<img src=\"${escapeHtml(imageUrl)}\"") && source.includes("data-historical-media"), "馆藏原图必须经过官方域归一化并实际输出图片元素");
check(source.includes("张馆藏原图") && css.includes(".historical-media-count"), "每个原图区必须直接显示素材数量");
check(source.includes('loading="lazy"') && source.includes("IntersectionObserver"), "扩充后的馆藏图必须按可见范围加载，避免长板一次阻塞");
check(source.includes("function wireHistoricalMedia(): void") && source.includes('image.addEventListener("error", markUnavailable') && source.includes("8_000"), "馆藏原图必须具备加载失败与超时降级");
check(!/img\s*,\s*\nsvg\s*,/.test(css), "不得用全局样式隐藏所有史料原图");
check(css.includes(".historical-media__image-link img") && css.includes("object-fit: contain"), "史料原图必须完整可见且不裁切");
check(!workspace.includes("chat-message") && !workspace.includes("unified-form") && !workspace.includes("unified-composer"), "工作台不得再使用聊天记录结构");
check(evidenceStart >= 0 && evidenceEnd > evidenceStart, "必须能定位人读证据详情");
check(evidenceUi.includes("证据覆盖") && evidenceUi.includes("为什么") && evidenceUi.includes("使用边界") && evidenceUi.includes("打开原始资料"), "人读证据详情必须优先显示结论链与原件入口");
check(!evidenceUi.includes("source.interface") && !evidenceUi.includes("source.fields") && !evidenceUi.includes("source.accessedAt") && !evidenceUi.includes("rightsStatus"), "默认证据详情不得暴露接口、字段、访问日期或内部权利代码");

console.log(`Unified interface assertions passed: ${assertions}`);

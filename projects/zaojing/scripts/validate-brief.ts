import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildEvidenceBrief, EVIDENCE_BRIEF_SCHEMA_VERSION } from "../src/brief.ts";
import { createResearchSession } from "../src/research.ts";
import type { EvidenceBriefInput } from "../src/brief.ts";
import type { SceneResearchData } from "../src/types.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(await readFile(path.join(root, "src/data/scene-1934.json"), "utf8")) as SceneResearchData;
const session = createResearchSession(data.scene.script.join("\n"), data);
let assertions = 0;

function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const input: EvidenceBriefInput = {
  schemaVersion: data.schemaVersion,
  exportedAt: "2026-08-24T18:00:00.000Z",
  product: data.project,
  title: data.scene.title,
  parsedScene: session.parsed,
  claims: session.claims,
  audit: session.audit,
  sources: data.sources,
  adjudications: [],
  adjudicationSources: [],
  reviewArchive: [],
  media: data.media,
  retrievalModes: { scene: "local-snapshot" },
  executionPolicies: { selectedForNextRun: "verified-local-only", scene: "verified-local-only" },
  propCheck: {
    query: "尼龙丝袜",
    context: { year: 1934, location: "上海", identity: "女学生" },
    verdict: session.claims.find((claim) => claim.id === "claim-nylon")!,
  },
  scriptAudit: { draftMatchesCurrentSession: true },
  workspace: {
    id: "zaojing-local-default",
    revision: 7,
    savedAt: "2026-08-24T17:59:59.000Z",
    sceneFingerprint: "scene-47a4dbda98bad7e6",
    matchesPersistedRevision: true,
    persistenceStatus: "saved",
  },
};

const brief = buildEvidenceBrief(input);
check(brief.schemaVersion === EVIDENCE_BRIEF_SCHEMA_VERSION && brief.schemaVersion === "1.4.0", "机器证据包必须使用独立于场景种子的 1.4.0 格式版本");
check(brief.executionPolicies.selectedForNextRun === "verified-local-only" && brief.executionPolicies.scene === "verified-local-only", "机器证据包必须分别保留下一次选择与本次实际运行策略");
check(brief.scene.documentId === "ZJ-1934-98BAD7E6-R7", "简报编号必须包含年份、场景指纹与账本版本");
check(brief.scene.title === data.scene.title, "简报标题必须来自当前场景");
check(brief.scene.script.length === data.scene.script.length, "简报必须包含完整当前剧本文本");
check(brief.scene.counts.supported === 3 && brief.scene.counts.verify === 7 && brief.scene.counts.anachronism === 1, "简报三态统计必须计入统一审计生成的制作对象缺口");
check(brief.audit.find((finding) => finding.token === "咖啡馆")?.status === "verify", "简报不得把未指明咖啡馆恢复为绿色");
check(brief.scene.sourcedClaims === 8 && brief.scene.traceability === 73, "简报必须把8条有来源主张与3条零来源考据任务分开计数");
check(brief.claims.filter((claim) => claim.sourceRefs.length === 0).every((claim) => claim.status === "verify" && claim.evidenceKind === "coverage-gap" && Boolean(claim.query) && Boolean(claim.suggestedDatasets?.length)), "零来源制作对象只能作为带查询计划的橙色缺口进入简报");
check(brief.claims.length === session.claims.length, "简报不得遗漏原子主张");
check(brief.claims.every((claim) => claim.sourceNumbers.length === claim.sourceRefs.length), "主张脚注必须逐项解析来源引用");
check(brief.claims.find((claim) => claim.id === "claim-nylon")?.auditLines.includes(3), "尼龙丝袜判断必须回指剧本第3行");
check(brief.sources[0]?.id === data.sources[0]?.id, "来源顺序必须稳定以保持脚注编号");
check(brief.engineMode === "verified-local-evidence-slice", "仅本地运行必须诚实标成校核证据切片");
check(brief.limitation.includes("尚未完成官方 API 实时检索"), "无密钥简报必须可见披露未完成实时接口运行");
check(brief.workspace.matchesPersistedRevision, "简报必须保留工作区一致性状态");
check(!JSON.stringify(brief).match(/"(?:apiKey|authorization|accessToken|secret)"\s*:/i), "简报不得包含凭据字段");
check(brief.scriptAudit.markerCoverage.totalLines === 4 && brief.scriptAudit.markerCoverage.linesWithMarkers === 3, "默认简报必须导出3/4行机器标记覆盖");
check(brief.scriptAudit.markerCoverage.unmarkedLineNumbers.join(",") === "1" && brief.scriptAudit.markerCoverage.markedPercent === 75, "默认简报必须明确列出未标记行与机器标记百分比");
check(brief.productionHandoff.items.length === brief.claims.length, "机器证据包必须为每条范围内主张生成制作交接项");
check(brief.productionHandoff.counts.stopBeforeLock === 1 && brief.productionHandoff.counts.verifyBeforeCommit === 7 && brief.productionHandoff.counts.referenceReady === 3, "制作交接统计必须与三态摘要共享同一事实源");
check(brief.productionHandoff.items[0]?.claimId === "claim-nylon" && brief.productionHandoff.items[0]?.lineNumbers.join(",") === "3", "制作交接必须把红色穿帮置顶并保留剧本行号");
check(brief.productionHandoff.items.some((item) => item.title.includes("书包") && item.lane === "props" && item.sourceCount === 0), "机器证据包必须把零来源书包缺口交给道具责任面");
check(brief.reviewArchive.totalRecords === 0 && brief.reviewArchive.batches.length === 0, "没有修订时机器证据包必须保留显式空历史");
check(brief.rightsRegister.entries.length === brief.sources.length && brief.rightsRegister.counts.sourceNodes === brief.sources.length, "机器证据包必须为每个来源导出一条权利与署名记录");
check(brief.rightsRegister.counts.citationReady === brief.sources.length && brief.rightsRegister.counts.citationIncomplete === 0, "当前来源必须全部具备完整署名与回查信息");
const briefClearedSourceIds = new Set(brief.sources.filter((source) => /\b(?:public[- ]domain|cc0|cc[- ]by)\b/i.test(source.rightsStatus)).map((source) => source.id));
check(brief.rightsRegister.counts.licenseCleared === briefClearedSourceIds.size && brief.rightsRegister.counts.reviewRequired > 0, "简报只能把明确标注公版或开放许可的来源记为许可已核，馆藏原件仍须发布前核权");
check(brief.rightsRegister.guardrail.includes("不等于可复制发布"), "机器证据包必须显式区分来源引用与原件再发布");

const archivedBrief = buildEvidenceBrief({
  ...input,
  reviewArchive: [{
    id: "archive-1",
    archivedAt: "2026-08-24T17:00:00.000Z",
    reason: "scene-rebuild",
    sceneFingerprint: "scene-old",
    sceneLabel: "1934 · 霞飞路",
    sceneYear: 1934,
    impact: { textChanged: true, beforeLines: 4, afterLines: 4, unchangedLines: 3, modifiedLines: 1, addedLines: 0, removedLines: 0, approximate: false, reviewsAtRisk: 1 },
    records: [{
      id: "review-archived",
      claimId: "claim-old",
      candidateId: "candidate-old",
      candidateTitle: "旧场景候选",
      datasetLabel: "民国期刊全文",
      sourceTaskId: "task-old",
      disposition: "rejected",
      reviewer: "美术组",
      excerpt: "",
      rationale: "候选对象与剧本原子主张不一致，因此排除。",
      checks: { sourceOpened: false, temporalVerified: false, placeVerified: false, objectVerified: false },
      previousStatus: "verify",
      resultingStatus: "verify",
      reviewedAt: "2026-08-24T16:59:00.000Z",
    }],
    sources: [],
  }],
});
check(archivedBrief.reviewArchive.totalRecords === 1 && archivedBrief.reviewArchive.batches[0]?.sceneFingerprint === "scene-old", "机器证据包必须导出旧判读批次及其原场景指纹");
check(archivedBrief.reviewArchive.guardrail.includes("不会自动应用"), "判读历史必须显式禁止旧结论自动污染当前场景");

const productionScript = [
  "1936年冬天，上海南京路。",
  "一名记者走进电影院。",
  "她从手提包里掏出一部宝丽来折叠相机。",
  "桌上摆着可口可乐铁皮托盘。",
  "她安静地等待朋友。",
].join("\n");
const productionSession = createResearchSession(productionScript, data);
const productionBrief = buildEvidenceBrief({
  ...input,
  title: "1936年上海制作审计",
  parsedScene: productionSession.parsed,
  claims: productionSession.claims,
  audit: productionSession.audit,
  sources: data.sources,
});
check(productionBrief.scriptAudit.markerCoverage.linesWithMarkers === 3 && productionBrief.scriptAudit.markerCoverage.totalLines === 5, "动作对象简报必须导出3/5行机器标记覆盖");
check(productionBrief.scriptAudit.markerCoverage.unmarkedLineNumbers.join(",") === "1,5" && productionBrief.scriptAudit.markerCoverage.findingCount === 4, "动作对象简报必须导出未标记行和4个考据点");
check(productionBrief.audit.some((finding) => finding.token === "宝丽来折叠相机"), "机器证据包必须保留完整品牌物件标记");
check(productionBrief.productionHandoff.items.some((item) => item.title.includes("宝丽来折叠相机") && item.lane === "props" && item.gate === "procurement"), "品牌物件必须进入采购制作前交接，而不是只停留在剧本标记");

const mainSource = await readFile(path.join(root, "src/main.ts"), "utf8");
check((mainSource.match(/<div class="brief-sources">/g) ?? []).length === 1, "人读简报来源注册表必须渲染且只渲染一次");
check(mainSource.includes("<p>判读历史</p>") && mainSource.includes("仅作历史记录，不应用于当前场景"), "人读简报必须可见披露旧判读的非当前效力");
check(mainSource.includes("<p>权利与署名</p>") && mainSource.includes("不等于可复制发布"), "人读简报必须可见披露来源引用与原件再发布边界");

const explicitMvpSession = createResearchSession("1936年南京路电影院门口", data);
const explicitMvpBrief = buildEvidenceBrief({
  ...input,
  title: "南京路电影院门口 · 考据工作单",
  parsedScene: explicitMvpSession.parsed,
  claims: explicitMvpSession.claims,
  audit: explicitMvpSession.audit,
});
const exportedWorkItems = explicitMvpBrief.claims.filter((claim) => claim.researchDimension);
check(exportedWorkItems.length === 5, "机器证据包不得遗漏明确MVP场景的五个原子考据项");
check(exportedWorkItems.every((claim) => claim.query && (claim.suggestedDatasets?.length ?? 0) >= 2), "导出主张必须保留查询词与推荐数据集");
check(explicitMvpBrief.productionHandoff.items.filter((item) => item.researchDimension).length === 5, "明确 MVP 场景的五个原子任务必须完整进入制作交接导出");

const mixed = buildEvidenceBrief({
  ...input,
  retrievalModes: { scene: "live-official-api", propCheck: "local-snapshot" },
});
check(mixed.engineMode === "mixed-live-and-local", "实时与本地工作流并存时不得冒充全量实时运行");

const publicOnly = buildEvidenceBrief({
  ...input,
  retrievalModes: { scene: "live-public-linked-data", scriptAudit: "live-public-linked-data" },
});
check(publicOnly.engineMode === "live-public-linked-data", "只有公开 Linked Data 实时运行时必须与竞赛 API 模式分开披露");

const mixedOfficialSources = buildEvidenceBrief({
  ...input,
  retrievalModes: { scene: "live-public-linked-data", propCheck: "live-official-api" },
});
check(mixedOfficialSources.engineMode === "mixed-live-official-sources", "公开 Linked Data 与竞赛 API 同时运行时必须保留来源模式差异");

const allLive = buildEvidenceBrief({
  ...input,
  retrievalModes: { scene: "live-official-api", propCheck: "live-official-api", scriptAudit: "live-official-api" },
});
check(allLive.engineMode === "live-official-api", "多条工作流全部实时完成时不得按运行数量误标为混合模式");

const degraded = buildEvidenceBrief({
  ...input,
  retrievalModes: { scene: "live-official-api", scriptAudit: "live-provider-degraded" },
});
check(degraded.engineMode === "mixed-with-degraded-provider", "任一工作流降级时顶层简报必须披露混合降级");

const allDegraded = buildEvidenceBrief({
  ...input,
  retrievalModes: { scene: "live-provider-degraded", propCheck: "live-provider-degraded" },
});
check(allDegraded.engineMode === "live-provider-degraded", "多条工作流均以同一降级模式运行时不得误标为混合模式");

const duplicateSource = buildEvidenceBrief({
  ...input,
  adjudicationSources: [data.sources[0]!],
});
check(duplicateSource.sources.length === data.sources.length, "同一来源不得因人工来源集合重复而获得两个脚注号");

assert.throws(
  () => buildEvidenceBrief({
    ...input,
    claims: input.claims.map((claim, index) => index === 0 ? { ...claim, sourceRefs: ["src-missing"] } : claim),
  }),
  /无法解析的来源引用/,
);
assertions += 1;

assert.throws(
  () => buildEvidenceBrief({
    ...input,
    claims: input.claims.map((claim, index) => index === 0 ? { ...claim, sourceRefs: [] } : claim),
  }),
  /无来源的确定结论/,
);
assertions += 1;

assert.throws(
  () => buildEvidenceBrief({
    ...input,
    sources: input.sources.map((source, index) => index === 0 ? { ...source, provider: "" } : source),
  }),
  /不完整的来源署名或回查信息/,
);
assertions += 1;

console.log(`Evidence brief assertions passed: ${assertions}`);

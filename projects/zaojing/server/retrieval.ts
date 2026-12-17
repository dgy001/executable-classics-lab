import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildOfficialAuditQueryPlan, buildOfficialPropQueryPlan, buildOfficialQueryPlan, ENDPOINTS, OFFICIAL_API_BASE } from "./catalog.ts";
import { fetchPublicRoadRows } from "./public-road.ts";
import { enrichSessionWithSemanticCues, extractSemanticCues } from "./semantic-extraction.ts";
import { redactSensitivePayload, SnapshotStore } from "./snapshot-store.ts";
import type {
  CandidateScore,
  AuditRetrievalOptions,
  AuditRetrievalReport,
  EvidenceCandidateLink,
  EvidencePacket,
  EndpointDefinition,
  OfficialQueryTask,
  PropRetrievalOptions,
  PropRetrievalReport,
  ProviderStatus,
  RetrievalCandidate,
  RetrievalMode,
  RetrievalOptions,
  RetrievalReport,
} from "./types.ts";
import { createResearchSession } from "../src/research.ts";
import { evaluateProp, parseSceneText } from "../src/research.ts";
import { normalizeOfficialImageUrl } from "../src/official-media.ts";
import type { Claim, ParsedScene, SceneResearchData } from "../src/types.ts";

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(moduleDirectory, "..");
const defaultCacheDirectory = path.join(projectRoot, ".cache", "official-api");
const defaultCacheTtlMs = 24 * 60 * 60 * 1000;
const defaultTimeoutMs = 8_000;
const adjudicationNotice = "候选检索结果不是历史裁定；只有经过原始资料判读并记录推理链后，主张才能变为绿色或红色。";

let sceneDataPromise: Promise<SceneResearchData> | undefined;

async function loadSceneData(): Promise<SceneResearchData> {
  sceneDataPromise ??= readFile(path.join(projectRoot, "src", "data", "scene-1934.json"), "utf8")
    .then((contents) => JSON.parse(contents) as SceneResearchData);
  return sceneDataPromise;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  if (typeof value === "string") return value.trim() || undefined;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    const joined = value
      .map((item) => {
        if (typeof item === "string" || typeof item === "number") return String(item);
        if (!isRecord(item)) return "";
        return stringValue(item.name) ?? stringValue(item.label) ?? stringValue(item.title) ?? "";
      })
      .filter(Boolean)
      .join(" · ");
    return joined || undefined;
  }
  return undefined;
}

function firstField(record: Record<string, unknown>, fields: string[]): string | undefined {
  for (const field of fields) {
    const value = stringValue(record[field]);
    if (value) return value;
  }
  return undefined;
}

function excerpt(value: string, limit: number): string {
  return value.length <= limit ? value : `${value.slice(0, limit - 1)}…`;
}

function parseMaybeJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed || (!trimmed.startsWith("[") && !trimmed.startsWith("{"))) return value;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return value;
  }
}

function extractRows(payload: unknown, endpoint: EndpointDefinition): Record<string, unknown>[] {
  const parsedPayload = parseMaybeJson(payload);
  if (Array.isArray(parsedPayload)) return parsedPayload.filter(isRecord);
  if (!isRecord(parsedPayload)) return [];

  const candidates = [
    parsedPayload[endpoint.responseCollection],
    parsedPayload.data,
    parsedPayload.jp,
    parsedPayload.datas,
    parsedPayload.list,
    parsedPayload.rows,
  ];
  for (const candidate of candidates) {
    const parsed = parseMaybeJson(candidate);
    if (Array.isArray(parsed)) return parsed.filter(isRecord);
    if (isRecord(parsed)) {
      for (const nestedKey of ["list", "rows", "data", "datas", "jp"]) {
        const nested = parseMaybeJson(parsed[nestedKey]);
        if (Array.isArray(nested)) return nested.filter(isRecord);
      }
    }
  }
  return [];
}

function resultCode(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  const result = payload.result;
  if (typeof result === "string" || typeof result === "number") return String(result);
  return undefined;
}

function yearsIn(value: string): number[] {
  return [...value.matchAll(/(?:18|19|20)\d{2}/g)].map((match) => Number(match[0]));
}

function queryTerms(parsed: ParsedScene): string[] {
  const terms = [
    ...parsed.route,
    ...parsed.character,
    ...parsed.researchDimensions,
    ...(parsed.rawText.match(/[\u3400-\u9fff]{2,8}/g) ?? []),
  ];
  return [...new Set(terms.map((term) => term.trim()).filter((term) => term.length >= 2))].slice(0, 40);
}

function scoreCandidate(record: Record<string, unknown>, parsed: ParsedScene, searchable: string, uri?: string): CandidateScore {
  const candidateYears = yearsIn(searchable);
  let temporal = parsed.year ? 5 : 0;
  if (parsed.year && candidateYears.length) {
    const distance = Math.min(...candidateYears.map((year) => Math.abs(year - parsed.year!)));
    temporal = distance === 0 ? 40 : distance === 1 ? 34 : distance <= 3 ? 27 : distance <= 5 ? 18 : distance <= 10 ? 8 : 0;
  }

  const routeMatches = parsed.route.filter((place) => searchable.includes(place)).length;
  const place = Math.min(25, routeMatches * 12 + (searchable.includes("上海") ? 5 : 0));
  const terms = queryTerms(parsed);
  const termMatches = terms.filter((term) => searchable.includes(term)).length;
  const lexical = terms.length ? Math.min(25, Math.round((termMatches / Math.min(terms.length, 8)) * 25)) : 0;
  const traceability = uri ? 10 : firstField(record, ["source", "textUri", "bUri"]) ? 5 : 0;
  return { total: temporal + place + lexical + traceability, temporal, place, lexical, traceability };
}

function normalizeCandidate(
  row: Record<string, unknown>,
  task: OfficialQueryTask,
  endpoint: EndpointDefinition,
  parsed: ParsedScene,
): RetrievalCandidate {
  const title = excerpt(
    firstField(row, ["title", "nameS", "nameT", "nameE", "name", "movieName", "magName", "description"])
      ?? `${endpoint.label}候选材料`,
    120,
  );
  const description = excerpt(
    firstField(row, ["des", "description", "content", "source", "address", "nameOther", "type"])
      ?? "官方接口返回了结构化记录；需打开原始资料继续判读。",
    360,
  );
  const date = firstField(row, ["dateLabel", "date", "temporalValue", "begin", "end", "source"]);
  const uri = firstField(row, ["uri", "bUri", "textUri"]);
  const imageUrl = normalizeOfficialImageUrl(firstField(row, ["imagePath", "firstImgPath", "imgPath", "eventImagePath", "img"]));
  const rawFields = endpoint.expectedFields.filter((field) => stringValue(row[field]) !== undefined);
  const searchable = Object.values(row).map(stringValue).filter((value): value is string => Boolean(value)).join(" ");
  const score = scoreCandidate(row, parsed, searchable, uri);
  const fingerprint = createHash("sha256")
    .update(`${task.dataset}|${uri ?? ""}|${title}|${date ?? ""}`)
    .digest("hex")
    .slice(0, 18);
  return {
    id: `candidate-${fingerprint}`,
    dataset: task.dataset,
    datasetLabel: endpoint.label,
    title,
    description,
    date,
    uri,
    imageUrl,
    sourceTaskId: task.id,
    score,
    adjudicationState: "candidate-retrieved-not-adjudicated",
    rawFields,
  };
}

function deduplicate(candidates: RetrievalCandidate[]): RetrievalCandidate[] {
  const seen = new Set<string>();
  return candidates
    .sort((a, b) => b.score.total - a.score.total || a.title.localeCompare(b.title, "zh-CN"))
    .filter((candidate) => {
      const key = candidate.uri || `${candidate.dataset}|${candidate.title}|${candidate.date ?? ""}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function endpointFor(task: OfficialQueryTask): EndpointDefinition {
  const endpoint = Object.values(ENDPOINTS).find((candidate) => candidate.dataset === task.dataset);
  if (!endpoint) throw new Error(`No endpoint definition for ${task.dataset}`);
  return endpoint;
}

function safeProviderError(error: unknown): string {
  if (error instanceof DOMException && error.name === "AbortError") return "请求超时";
  if (error instanceof TypeError) return "网络连接失败";
  if (error instanceof Error && error.name) return error.name;
  return "未知网络错误";
}

function providerOutcome(plan: OfficialQueryTask[], hasKey: boolean): { status: ProviderStatus; mode: RetrievalMode } {
  if (plan.some((task) => task.state === "unauthorized")) return { status: "unauthorized", mode: "live-provider-degraded" };
  const failed = plan.filter((task) => task.state === "error").length;
  const succeeded = plan.filter((task) => ["success", "empty", "cache-hit"].includes(task.state)).length;
  if (failed && succeeded) return { status: "partial", mode: "live-provider-degraded" };
  if (failed) return { status: "error", mode: "live-provider-degraded" };
  if (!hasKey && plan.some((task) => task.executed)) {
    return {
      status: plan.some((task) => !task.executed) ? "partial" : "available",
      mode: "live-public-linked-data",
    };
  }
  return { status: "available", mode: "live-official-api" };
}

const evidenceTerms = [
  "霞飞路", "南京路", "女学生", "男学生", "学生", "咖啡馆", "咖啡厅", "菜单", "价格", "桌椅", "家具",
  "电车", "车站", "黄包车", "出租汽车", "汽车", "线路", "尼龙丝袜", "尼龙", "金城大戏院", "黄浦剧场",
  "大光明", "电影院", "戏院", "服装", "广告", "招牌", "海报", "电影",
];

function claimTerms(claim: Claim): string[] {
  const content = `${claim.title} ${claim.text}`;
  const quoted = [...content.matchAll(/[“「『\"]([^”」』\"]{2,60})[”」』\"]/g)].map((match) => match[1]).filter((term): term is string => Boolean(term));
  return [...new Set([...quoted, ...evidenceTerms.filter((term) => content.includes(term))])];
}

function claimDatasets(claim: Claim): Set<string> {
  const content = `${claim.id} ${claim.title} ${claim.text}`;
  const datasets = new Set<string>(["article", "picture"]);
  if (/路|交通|车|站|线路/.test(content)) ["road", "geoname", "event", "photo"].forEach((item) => datasets.add(item));
  if (/咖啡|戏院|剧场|建筑|场馆/.test(content)) ["architecture", "theater", "geoname", "event"].forEach((item) => datasets.add(item));
  if (/学生|人物|服饰|发式|视觉/.test(content)) ["photo", "movie"].forEach((item) => datasets.add(item));
  if (/电影|海报|招贴/.test(content)) ["movie", "photo", "theater"].forEach((item) => datasets.add(item));
  return datasets;
}

function linkCandidate(claim: Claim, candidate: RetrievalCandidate): EvidenceCandidateLink | undefined {
  const searchable = `${candidate.title} ${candidate.description} ${candidate.date ?? ""}`;
  const matches = claimTerms(claim).filter((term) => searchable.includes(term));
  if (!matches.length) return undefined;
  const signals = matches.slice(0, 3).map((term) => `关键词：${term}`);
  let affinityScore = Math.min(60, matches.length * 25);
  if (claimDatasets(claim).has(candidate.dataset)) {
    affinityScore += 20;
    signals.push(`数据集：${candidate.datasetLabel}`);
  }
  affinityScore += Math.min(10, Math.round(candidate.score.total / 10));
  if (candidate.uri) affinityScore += 5;
  signals.push("仅完成候选关联，尚未判读原文");
  return { candidateId: candidate.id, affinityScore: Math.min(100, affinityScore), signals };
}

export function buildEvidencePackets(claims: Claim[], candidates: RetrievalCandidate[]): EvidencePacket[] {
  return claims.map((claim) => {
    const candidateLinks = candidates
      .map((candidate) => linkCandidate(claim, candidate))
      .filter((link): link is EvidenceCandidateLink => Boolean(link))
      .sort((a, b) => b.affinityScore - a.affinityScore)
      .slice(0, 5);
    const reviewState = candidateLinks.length
      ? "candidate-review-required"
      : claim.sourceRefs.length
        ? "local-sources-linked"
        : "retrieval-needed";
    const guardrail = candidateLinks.length
      ? "候选材料只因关键词和数据集相关而被挂到这条主张；打开原文、核对时间地域与对象后才能改变裁定。"
      : claim.sourceRefs.length
        ? "当前状态来自项目内已校核来源；本轮没有新增候选材料改变该判断。"
        : "当前没有本地来源或可关联候选；保持橙色，不把零命中解释为历史上不存在。";
    return {
      claimId: claim.id,
      claimTitle: claim.title,
      adjudicatedStatus: claim.status,
      localSourceRefs: [...claim.sourceRefs],
      candidateLinks,
      reviewState,
      guardrail,
    };
  });
}

function emptyStats(planned: number) {
  return { planned, executed: 0, succeeded: 0, empty: 0, failed: 0, cacheHits: 0, candidates: 0 };
}

function queryTaskKey(task: OfficialQueryTask): string {
  const params = Object.entries(task.params)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  return `${task.dataset}|${params}`;
}

function mergeAuditAndScenePlans(auditTasks: OfficialQueryTask[], sceneTasks: OfficialQueryTask[]): OfficialQueryTask[] {
  const seen = new Set(auditTasks.map(queryTaskKey));
  const merged = auditTasks.map((task) => ({ ...task, params: { ...task.params } }));
  for (const task of sceneTasks) {
    const key = queryTaskKey(task);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({ ...task, id: `scene-${task.id}`, params: { ...task.params } });
  }
  return merged;
}

async function executeOfficialPlan(
  parsed: ParsedScene,
  plan: OfficialQueryTask[],
  options: RetrievalOptions | PropRetrievalOptions | AuditRetrievalOptions,
  warnings: string[],
) {
  const now = options.now ?? (() => new Date());
  const fetchImpl = options.fetchImpl ?? fetch;
  const cache = new SnapshotStore(options.cacheDir ?? defaultCacheDirectory, options.cacheTtlMs ?? defaultCacheTtlMs, now);
  const candidates: RetrievalCandidate[] = [];
  const apiKey = options.apiKey?.trim();
  const sensitiveValues = apiKey ? [apiKey] : [];
  const executableTasks = plan.filter((task) => task.access !== "competition-api-key" || Boolean(apiKey));
  let nextTaskIndex = 0;
  let completedTasks = 0;
  options.onProgress?.({ phase: "official", label: "检索上海图书馆", completed: 0, total: executableTasks.length });

  const runWorker = async (): Promise<void> => {
    while (true) {
      const taskIndex = nextTaskIndex++;
      const task = executableTasks[taskIndex];
      if (!task) return;
      const endpoint = endpointFor(task);
      try {
      const cached = await cache.get(task);
      let payload: unknown;
      if (cached) {
        payload = redactSensitivePayload(cached.payload, sensitiveValues);
        task.executed = true;
        task.state = "cache-hit";
      } else {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? defaultTimeoutMs);
        try {
          if (task.access === "public-linked-data") {
            payload = await fetchPublicRoadRows(task.params.freetext ?? "", fetchImpl, controller.signal);
          } else {
            const url = new URL(task.endpoint, OFFICIAL_API_BASE);
            Object.entries(task.params).forEach(([key, value]) => url.searchParams.set(key, value));
            url.searchParams.set("key", apiKey!);
            const response = await fetchImpl(url, { headers: { accept: "application/json" }, signal: controller.signal });
            if (!response.ok) throw new Error(`HTTP_${response.status}`);
            payload = redactSensitivePayload(await response.json() as unknown, sensitiveValues);
            const code = resultCode(payload);
            if (code === "2") {
              task.executed = true;
              task.state = "unauthorized";
              warnings.push(`${task.label}：官方接口拒绝了当前凭据。`);
              continue;
            }
            if (code === "-1") throw new Error("PROVIDER_SYSTEM_ERROR");
          }
        } finally {
          clearTimeout(timeout);
        }
        task.executed = true;
        payload = redactSensitivePayload(payload, sensitiveValues);
        try {
          await cache.set(task, payload, sensitiveValues);
        } catch {
          warnings.push(`${task.label}：结果已返回，但本地快照写入失败。`);
        }
      }

      const rows = extractRows(payload, endpoint);
      task.resultCount = rows.length;
      if (task.state !== "cache-hit") task.state = rows.length ? "success" : "empty";
      candidates.push(...rows.map((row) => normalizeCandidate(row, task, endpoint, parsed)));
      } catch (error) {
        task.executed = true;
        task.state = "error";
        warnings.push(`${task.label}：${safeProviderError(error)}。`);
      } finally {
        completedTasks += 1;
        options.onProgress?.({ phase: "official", label: "检索上海图书馆", completed: completedTasks, total: executableTasks.length });
      }
    }
  };

  const workerCount = Math.min(8, Math.max(1, executableTasks.length));
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

  const rankedCandidates = deduplicate(candidates);
  const outcome = providerOutcome(plan, Boolean(apiKey));
  return {
    candidates: rankedCandidates,
    outcome,
    stats: {
      planned: plan.length,
      executed: plan.filter((task) => task.executed).length,
      succeeded: plan.filter((task) => ["success", "cache-hit"].includes(task.state)).length,
      empty: plan.filter((task) => task.state === "empty").length,
      failed: plan.filter((task) => ["error", "unauthorized"].includes(task.state)).length,
      cacheHits: plan.filter((task) => task.state === "cache-hit").length,
      candidates: rankedCandidates.length,
    },
  };
}

export async function retrieveScene(options: RetrievalOptions): Promise<RetrievalReport> {
  const now = options.now ?? (() => new Date());
  const executionPolicy = options.executionPolicy ?? "live-official";
  const sceneData = await loadSceneData();
  const baseSession = createResearchSession(options.text, sceneData);
  const semanticResult = enrichSessionWithSemanticCues(baseSession, await extractSemanticCues(baseSession, {
    apiKey: options.aiApiKey,
    model: options.aiModel,
    endpoint: options.aiEndpoint,
    provider: options.aiProvider,
    apiStyle: options.aiApiStyle,
    executionPolicy,
    fetchImpl: options.aiFetchImpl,
    timeoutMs: options.aiTimeoutMs,
  }));
  const localSession = semanticResult.session;
  const basePlan = buildOfficialQueryPlan(localSession.parsed);
  const semanticClaimIds = new Set(localSession.claims.filter((claim) => claim.id.startsWith("claim-semantic-")).map((claim) => claim.id));
  const semanticAuditPlan = buildOfficialAuditQueryPlan(localSession);
  const semanticTaskIds = new Set(semanticAuditPlan.findingRuns
    .filter((run) => semanticClaimIds.has(run.claimId))
    .flatMap((run) => run.queryTaskIds));
  const semanticTasks = semanticAuditPlan.plan.filter((task) => semanticTaskIds.has(task.id)).slice(0, 6);
  const plan = [...basePlan, ...semanticTasks].map((task) => ({ ...task, params: { ...task.params } }));
  const warnings: string[] = [];
  const candidates: RetrievalCandidate[] = [];
  const hasKey = Boolean(options.apiKey?.trim());
  const publicTaskCount = plan.filter((task) => task.access === "public-linked-data").length;

  if (!plan.length) {
    warnings.push(`范围门禁未通过：${localSession.parsed.scope.message}`);
    return {
      schemaVersion: "1.2.0",
      requestId: randomUUID(),
      generatedAt: now().toISOString(),
      executionPolicy,
      mode: "local-snapshot",
      providerStatus: "not-run",
      apiKeyConfigured: hasKey,
      semanticExtraction: semanticResult.extraction,
      localSession,
      parsedScene: localSession.parsed,
      queryPlan: [],
      candidates,
      evidencePackets: buildEvidencePackets(localSession.claims, candidates),
      stats: emptyStats(0),
      warnings,
      adjudicationNotice,
    };
  }

  if (executionPolicy === "verified-local-only") {
    warnings.push("已选择已校核证据切片：结构化模型与全部官方检索接口均未执行；查询计划保留用于现场复核与后续实时运行。馆藏预览图仍可能按来源 URI 加载。");
    return {
      schemaVersion: "1.2.0",
      requestId: randomUUID(),
      generatedAt: now().toISOString(),
      executionPolicy,
      mode: "local-snapshot",
      providerStatus: "not-run-policy",
      apiKeyConfigured: hasKey,
      semanticExtraction: semanticResult.extraction,
      localSession,
      parsedScene: localSession.parsed,
      queryPlan: plan,
      candidates,
      evidencePackets: buildEvidencePackets(localSession.claims, candidates),
      stats: emptyStats(plan.length),
      warnings,
      adjudicationNotice,
    };
  }

  if (!hasKey && !publicTaskCount) {
    warnings.push("未配置上海图书馆竞赛 API Key：已生成官方接口查询计划，但没有发出网络请求。");
    return {
      schemaVersion: "1.2.0",
      requestId: randomUUID(),
      generatedAt: now().toISOString(),
      executionPolicy,
      mode: "local-snapshot",
      providerStatus: "not-configured",
      apiKeyConfigured: false,
      semanticExtraction: semanticResult.extraction,
      localSession,
      parsedScene: localSession.parsed,
      queryPlan: plan,
      candidates,
      evidencePackets: buildEvidencePackets(localSession.claims, candidates),
      stats: emptyStats(plan.length),
      warnings,
      adjudicationNotice,
    };
  }

  if (!hasKey) {
    const protectedCount = plan.length - publicTaskCount;
    warnings.push(`已执行 ${publicTaskCount} 项公开道路 Linked Data 查询；另有 ${protectedCount} 项竞赛 API 查询因未配置 Key 而保持计划状态。`);
  }

  const execution = await executeOfficialPlan(localSession.parsed, plan, options, warnings);

  return {
    schemaVersion: "1.2.0",
    requestId: randomUUID(),
    generatedAt: now().toISOString(),
    executionPolicy,
    mode: execution.outcome.mode,
    providerStatus: execution.outcome.status,
    apiKeyConfigured: hasKey,
    semanticExtraction: semanticResult.extraction,
    localSession,
    parsedScene: localSession.parsed,
    queryPlan: plan,
    candidates: execution.candidates,
    evidencePackets: buildEvidencePackets(localSession.claims, execution.candidates),
    stats: execution.stats,
    warnings,
    adjudicationNotice,
  };
}

export async function retrieveAudit(options: AuditRetrievalOptions): Promise<AuditRetrievalReport> {
  const now = options.now ?? (() => new Date());
  const executionPolicy = options.executionPolicy ?? "live-official";
  const sceneData = await loadSceneData();
  const scriptText = options.text.trim();
  const baseSession = createResearchSession(scriptText, sceneData);
  options.onProgress?.({ phase: "semantic", label: "拆解剧本考据点", completed: 0, total: 1 });
  const semanticResult = enrichSessionWithSemanticCues(baseSession, await extractSemanticCues(baseSession, {
    apiKey: options.aiApiKey,
    model: options.aiModel,
    endpoint: options.aiEndpoint,
    provider: options.aiProvider,
    apiStyle: options.aiApiStyle,
    executionPolicy,
    fetchImpl: options.aiFetchImpl,
    timeoutMs: options.aiTimeoutMs,
  }));
  options.onProgress?.({ phase: "semantic", label: "拆解剧本考据点", completed: 1, total: 1 });
  const localSession = semanticResult.session;
  const auditPlan = buildOfficialAuditQueryPlan(localSession);
  const plan = mergeAuditAndScenePlans(auditPlan.plan, buildOfficialQueryPlan(localSession.parsed));
  const findingRuns = auditPlan.findingRuns.map((run) => ({ ...run, queryTaskIds: [...run.queryTaskIds] }));
  const candidates: RetrievalCandidate[] = [];
  const warnings: string[] = [];
  const hasKey = Boolean(options.apiKey?.trim());
  const publicTaskCount = plan.filter((task) => task.access === "public-linked-data").length;

  if (!localSession.parsed.scope.eligible) {
    warnings.push(`剧本审计未进入官方检索：${localSession.parsed.scope.message}`);
    return {
      schemaVersion: "1.2.0",
      requestId: randomUUID(),
      generatedAt: now().toISOString(),
      executionPolicy,
      mode: "local-snapshot",
      providerStatus: "not-run",
      apiKeyConfigured: hasKey,
      semanticExtraction: semanticResult.extraction,
      localSession,
      parsedScene: localSession.parsed,
      queryPlan: [],
      candidates,
      evidencePackets: buildEvidencePackets(localSession.claims, candidates),
      stats: emptyStats(0),
      warnings,
      adjudicationNotice,
      scriptText,
      findingRuns: [],
    };
  }

  if (!plan.length) {
    warnings.push("当前输入尚未形成可执行的官方场景或逐项查询；这不是零穿帮证明。");
    return {
      schemaVersion: "1.2.0",
      requestId: randomUUID(),
      generatedAt: now().toISOString(),
      executionPolicy,
      mode: "local-snapshot",
      providerStatus: "not-run",
      apiKeyConfigured: hasKey,
      semanticExtraction: semanticResult.extraction,
      localSession,
      parsedScene: localSession.parsed,
      queryPlan: plan,
      candidates,
      evidencePackets: buildEvidencePackets(localSession.claims, candidates),
      stats: emptyStats(0),
      warnings,
      adjudicationNotice,
      scriptText,
      findingRuns: [],
    };
  }

  if (localSession.audit.length > findingRuns.length) {
    warnings.push(`本轮只为前 ${findingRuns.length} 个考据点生成查询，以控制单次官方请求规模；其余项目保留在审计清单。`);
  }

  if (executionPolicy === "verified-local-only") {
    warnings.push("已选择已校核证据切片：结构化模型与全部官方检索接口均未执行；逐项查询计划保留用于现场复核与后续实时运行。馆藏预览图仍可能按来源 URI 加载。");
    return {
      schemaVersion: "1.2.0",
      requestId: randomUUID(),
      generatedAt: now().toISOString(),
      executionPolicy,
      mode: "local-snapshot",
      providerStatus: "not-run-policy",
      apiKeyConfigured: hasKey,
      semanticExtraction: semanticResult.extraction,
      localSession,
      parsedScene: localSession.parsed,
      queryPlan: plan,
      candidates,
      evidencePackets: buildEvidencePackets(localSession.claims, candidates),
      stats: emptyStats(plan.length),
      warnings,
      adjudicationNotice,
      scriptText,
      findingRuns,
    };
  }

  if (!hasKey && !publicTaskCount) {
    warnings.push("未配置上海图书馆竞赛 API Key：已生成逐项剧本审计查询计划，但没有发出网络请求。");
    return {
      schemaVersion: "1.2.0",
      requestId: randomUUID(),
      generatedAt: now().toISOString(),
      executionPolicy,
      mode: "local-snapshot",
      providerStatus: "not-configured",
      apiKeyConfigured: false,
      semanticExtraction: semanticResult.extraction,
      localSession,
      parsedScene: localSession.parsed,
      queryPlan: plan,
      candidates,
      evidencePackets: buildEvidencePackets(localSession.claims, candidates),
      stats: emptyStats(plan.length),
      warnings,
      adjudicationNotice,
      scriptText,
      findingRuns,
    };
  }


  if (!hasKey) {
    const protectedCount = plan.length - publicTaskCount;
    warnings.push(`已执行 ${publicTaskCount} 项逐条道路 Linked Data 查询；另有 ${protectedCount} 项竞赛 API 查询因未配置 Key 而保持计划状态。`);
  }

  const execution = await executeOfficialPlan(localSession.parsed, plan, options, warnings);
  return {
    schemaVersion: "1.2.0",
    requestId: randomUUID(),
    generatedAt: now().toISOString(),
    executionPolicy,
    mode: execution.outcome.mode,
    providerStatus: execution.outcome.status,
    apiKeyConfigured: hasKey,
    semanticExtraction: semanticResult.extraction,
    localSession,
    parsedScene: localSession.parsed,
    queryPlan: plan,
    candidates: execution.candidates,
    evidencePackets: buildEvidencePackets(localSession.claims, execution.candidates),
    stats: execution.stats,
    warnings,
    adjudicationNotice,
    scriptText,
    findingRuns,
  };
}

export async function retrieveProp(options: PropRetrievalOptions): Promise<PropRetrievalReport> {
  const now = options.now ?? (() => new Date());
  const executionPolicy = options.executionPolicy ?? "live-official";
  const sceneData = await loadSceneData();
  const query = options.query.trim();
  const localVerdict = evaluateProp(query, options.context, sceneData);
  const contextText = [
    options.context.year ? `${options.context.year}年` : "",
    options.context.location.trim(),
    options.context.identity.trim(),
    query ? `使用或出现${query}` : "",
  ].filter(Boolean).join("，");
  const parsedScene = parseSceneText(contextText);
  const plan = buildOfficialPropQueryPlan(query, options.context, parsedScene).map((task) => ({ ...task, params: { ...task.params } }));
  const candidates: RetrievalCandidate[] = [];
  const warnings: string[] = [];
  const hasKey = Boolean(options.apiKey?.trim());
  const publicTaskCount = plan.filter((task) => task.access === "public-linked-data").length;

  if (!plan.length) {
    warnings.push(`道具核验未进入官方检索：${parsedScene.scope.message}`);
    return {
      schemaVersion: "1.2.0",
      requestId: randomUUID(),
      generatedAt: now().toISOString(),
      executionPolicy,
      mode: "local-snapshot",
      providerStatus: "not-run",
      apiKeyConfigured: hasKey,
      query,
      context: { ...options.context },
      localVerdict,
      parsedScene,
      queryPlan: [],
      candidates,
      evidencePackets: buildEvidencePackets([localVerdict], candidates),
      stats: emptyStats(0),
      warnings,
      adjudicationNotice,
    };
  }

  if (executionPolicy === "verified-local-only") {
    warnings.push("已选择已校核证据切片：全部官方检索接口均未执行；道具专项查询计划保留用于现场复核与后续实时运行。馆藏预览图仍可能按来源 URI 加载。");
    return {
      schemaVersion: "1.2.0",
      requestId: randomUUID(),
      generatedAt: now().toISOString(),
      executionPolicy,
      mode: "local-snapshot",
      providerStatus: "not-run-policy",
      apiKeyConfigured: hasKey,
      query,
      context: { ...options.context },
      localVerdict,
      parsedScene,
      queryPlan: plan,
      candidates,
      evidencePackets: buildEvidencePackets([localVerdict], candidates),
      stats: emptyStats(plan.length),
      warnings,
      adjudicationNotice,
    };
  }

  if (!hasKey && !publicTaskCount) {
    warnings.push("未配置上海图书馆竞赛 API Key：已生成道具专项查询计划，但没有发出网络请求。");
    return {
      schemaVersion: "1.2.0",
      requestId: randomUUID(),
      generatedAt: now().toISOString(),
      executionPolicy,
      mode: "local-snapshot",
      providerStatus: "not-configured",
      apiKeyConfigured: false,
      query,
      context: { ...options.context },
      localVerdict,
      parsedScene,
      queryPlan: plan,
      candidates,
      evidencePackets: buildEvidencePackets([localVerdict], candidates),
      stats: emptyStats(plan.length),
      warnings,
      adjudicationNotice,
    };
  }


  if (!hasKey) {
    const protectedCount = plan.length - publicTaskCount;
    warnings.push(`已执行 ${publicTaskCount} 项公开道路 Linked Data 查询；另有 ${protectedCount} 项竞赛 API 查询因未配置 Key 而保持计划状态。`);
  }

  const execution = await executeOfficialPlan(parsedScene, plan, options, warnings);
  return {
    schemaVersion: "1.2.0",
    requestId: randomUUID(),
    generatedAt: now().toISOString(),
    executionPolicy,
    mode: execution.outcome.mode,
    providerStatus: execution.outcome.status,
    apiKeyConfigured: hasKey,
    query,
    context: { ...options.context },
    localVerdict,
    parsedScene,
    queryPlan: plan,
    candidates: execution.candidates,
    evidencePackets: buildEvidencePackets([localVerdict], execution.candidates),
    stats: execution.stats,
    warnings,
    adjudicationNotice,
  };
}

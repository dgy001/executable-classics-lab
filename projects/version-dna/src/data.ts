import type { Edition, ValidationResult, Workspace, WorkspaceCollection } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const verificationStates = new Set(["verified", "derived", "sample", "unverified"]);
const readingStates = new Set(["variant", "error", "corrected", "addition", "omission"]);
const locusKinds = new Set(["reading", "error", "addition", "omission"]);

export function validateWorkspace(value: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isRecord(value)) return { valid: false, errors: ["文件顶层必须是对象。"], warnings };
  if (value.schemaVersion !== "1.0.0") errors.push("schemaVersion 必须为 1.0.0。");
  if (typeof value.id !== "string" || !value.id.trim()) errors.push("缺少工作区 id。");
  if (typeof value.title !== "string" || !value.title.trim()) errors.push("缺少作品题名。");
  if (!Array.isArray(value.editions)) errors.push("editions 必须是数组。");
  if (!Array.isArray(value.loci)) errors.push("loci 必须是数组。");
  if (errors.length > 0) return { valid: false, errors, warnings };

  const editions = value.editions as unknown[];
  const loci = value.loci as unknown[];
  if (editions.length < 2) errors.push("至少需要 2 个版本记录。");
  const editionIds = new Set<string>();
  const sigla = new Set<string>();
  editions.forEach((raw, index) => {
    if (!isRecord(raw)) {
      errors.push(`第 ${index + 1} 个版本不是对象。`);
      return;
    }
    const id = typeof raw.id === "string" ? raw.id.trim() : "";
    const siglum = typeof raw.siglum === "string" ? raw.siglum.trim() : "";
    if (!id) errors.push(`第 ${index + 1} 个版本缺少 id。`);
    else if (editionIds.has(id)) errors.push(`版本 id 重复：${id}。`);
    else editionIds.add(id);
    if (!siglum) errors.push(`版本 ${id || index + 1} 缺少 siglum。`);
    else if (sigla.has(siglum)) errors.push(`版本代号重复：${siglum}。`);
    else sigla.add(siglum);
    if (typeof raw.label !== "string" || !raw.label.trim()) errors.push(`版本 ${id || index + 1} 缺少 label。`);
    if (typeof raw.verification !== "string" || !verificationStates.has(raw.verification)) {
      errors.push(`版本 ${id || index + 1} 的 verification 无效。`);
    }
    if (!isRecord(raw.readings)) errors.push(`版本 ${id || index + 1} 的 readings 必须是对象。`);
    else {
      Object.entries(raw.readings).forEach(([locusId, reading]) => {
        if (!isRecord(reading) || typeof reading.text !== "string" || !reading.text.trim()) {
          errors.push(`版本 ${id || index + 1} 在 ${locusId} 的读法必须是含非空 text 的对象。`);
          return;
        }
        if (reading.state !== undefined && (typeof reading.state !== "string" || !readingStates.has(reading.state))) {
          errors.push(`版本 ${id || index + 1} 在 ${locusId} 的 state 无效。`);
        }
        if (reading.verification !== undefined && (typeof reading.verification !== "string" || !verificationStates.has(reading.verification))) {
          errors.push(`版本 ${id || index + 1} 在 ${locusId} 的 verification 无效。`);
        }
      });
    }
    if (!isRecord(raw.date)) errors.push(`版本 ${id || index + 1} 缺少 date。`);
    else {
      if (typeof raw.date.label !== "string" || !raw.date.label.trim()) errors.push(`版本 ${id || index + 1} 的 date.label 不能为空。`);
      const start = raw.date.start;
      const end = raw.date.end;
      if (start !== undefined && typeof start !== "number") errors.push(`版本 ${id} 的 date.start 必须是数字。`);
      if (end !== undefined && typeof end !== "number") errors.push(`版本 ${id} 的 date.end 必须是数字。`);
      if (typeof start === "number" && typeof end === "number" && start > end) {
        errors.push(`版本 ${id} 的开始年代晚于结束年代。`);
      }
    }
  });

  const locusIds = new Set<string>();
  loci.forEach((raw, index) => {
    if (!isRecord(raw) || typeof raw.id !== "string" || !raw.id.trim()) {
      errors.push(`第 ${index + 1} 个校勘位置缺少 id。`);
      return;
    }
    if (locusIds.has(raw.id)) errors.push(`校勘位置 id 重复：${raw.id}。`);
    locusIds.add(raw.id);
    if (typeof raw.citation !== "string" || !raw.citation.trim()) errors.push(`校勘位置 ${raw.id} 缺少 citation。`);
    if (typeof raw.lemma !== "string" || !raw.lemma.trim()) errors.push(`校勘位置 ${raw.id} 缺少 lemma。`);
    if (typeof raw.kind !== "string" || !locusKinds.has(raw.kind)) errors.push(`校勘位置 ${raw.id} 的 kind 无效。`);
  });

  editions.forEach((raw) => {
    if (!isRecord(raw) || !isRecord(raw.readings)) return;
    Object.keys(raw.readings).forEach((locusId) => {
      if (!locusIds.has(locusId)) errors.push(`版本 ${String(raw.id)} 引用了不存在的校勘位置 ${locusId}。`);
    });
  });

  const editionsWithReadings = editions.filter((raw) => isRecord(raw) && isRecord(raw.readings) && Object.keys(raw.readings).length > 0).length;
  if (editionsWithReadings < 3) warnings.push("少于 3 个版本含校勘读法，只能展示目录族群，不能生成可靠谱系。");
  if (!isRecord(value.audit)) warnings.push("缺少 audit 数据审计信息。");
  return { valid: errors.length === 0, errors, warnings };
}

export function parseWorkspaceFile(text: string): Workspace {
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error("文件不是有效 JSON。");
  }
  const validation = validateWorkspace(payload);
  if (!validation.valid) throw new Error(validation.errors.join("\n"));
  return payload as unknown as Workspace;
}

export function parseUnknownEdition(text: string, workspace: Workspace): Edition {
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error("未知版本文件不是有效 JSON。");
  }
  if (!isRecord(payload)) throw new Error("未知版本文件顶层必须是对象。");
  const id = typeof payload.id === "string" && payload.id.trim() ? payload.id.trim() : `unknown-${Date.now()}`;
  const siglum = typeof payload.siglum === "string" && payload.siglum.trim() ? payload.siglum.trim() : "U";
  const title = typeof payload.title === "string" && payload.title.trim() ? payload.title.trim() : workspace.title;
  const label = typeof payload.label === "string" && payload.label.trim() ? payload.label.trim() : "待定版本";
  const date = isRecord(payload.date) ? payload.date : { label: "年代未定", precision: "unknown" };
  if (typeof date.label !== "string" || !date.label.trim()) throw new Error("未知版本 date.label 不能为空。");
  if (date.start !== undefined && typeof date.start !== "number") throw new Error("未知版本 date.start 必须是数字。");
  if (date.end !== undefined && typeof date.end !== "number") throw new Error("未知版本 date.end 必须是数字。");
  if (typeof date.start === "number" && typeof date.end === "number" && date.start > date.end) throw new Error("未知版本起始年不能晚于结束年。");
  if (!isRecord(payload.readings)) throw new Error("未知版本必须包含 readings 对象。");
  const validLoci = new Set(workspace.loci.map((locus) => locus.id));
  const unknownLoci = Object.keys(payload.readings).filter((locusId) => !validLoci.has(locusId));
  if (unknownLoci.length > 0) throw new Error(`未知校勘位置：${unknownLoci.join("、")}。`);
  Object.entries(payload.readings).forEach(([locusId, reading]) => {
    if (!isRecord(reading) || typeof reading.text !== "string" || !reading.text.trim()) {
      throw new Error(`未知版本在 ${locusId} 的读法必须是含非空 text 的对象。`);
    }
    if (reading.state !== undefined && (typeof reading.state !== "string" || !readingStates.has(reading.state))) {
      throw new Error(`未知版本在 ${locusId} 的 state 无效。`);
    }
  });
  const edition: Edition = {
    id,
    siglum,
    title,
    label,
    date: date as unknown as Edition["date"],
    creator: typeof payload.creator === "string" ? payload.creator : undefined,
    publisher: typeof payload.publisher === "string" ? payload.publisher : undefined,
    extent: typeof payload.extent === "string" ? payload.extent : undefined,
    catalogUri: typeof payload.catalogUri === "string" ? payload.catalogUri : undefined,
    sourceName: typeof payload.sourceName === "string" ? payload.sourceName : "用户导入",
    sourceUri: typeof payload.sourceUri === "string" ? payload.sourceUri : undefined,
    verification: "unverified",
    witnessType: "unknown",
    readings: payload.readings as unknown as Edition["readings"],
    layout: isRecord(payload.layout) ? payload.layout as Edition["layout"] : undefined,
  };
  if (Object.keys(edition.readings).length === 0) throw new Error("未知版本至少需要一个校勘读法。");
  return edition;
}

export async function loadWorkspaces(): Promise<WorkspaceCollection> {
  const response = await fetch("/data/demo-workspaces.json", { cache: "no-store" });
  if (!response.ok) throw new Error(`数据加载失败（${response.status}）。`);
  const payload = await response.json() as unknown;
  if (!isRecord(payload) || payload.schemaVersion !== "1.0.0" || !Array.isArray(payload.workspaces)) {
    throw new Error("工作区集合格式错误。");
  }
  for (const workspace of payload.workspaces) {
    const validation = validateWorkspace(workspace);
    if (!validation.valid) throw new Error(validation.errors.join("\n"));
  }
  return payload as unknown as WorkspaceCollection;
}

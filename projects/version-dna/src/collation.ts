import { diffChars } from "diff";
import type {
  CollationDiagnostics,
  DateRange,
  Edition,
  Locus,
  RawTextWitness,
  Reading,
  Workspace,
} from "./types";

const punctuation = /[\s\u3000，。！？；：、“”‘’（）《》〈〉【】〔〕［］…—·,.!?;:'"()\[\]{}<>\-]/gu;
const maxWitnesses = 20;
const maxNormalizedCharacters = 120_000;
const maxVariantLoci = 5_000;

interface Segment {
  baseStart: number;
  baseEnd: number;
  witnessText: string;
  equal: boolean;
}

interface Alignment {
  witnessId: string;
  segments: Segment[];
  ranges: Array<{ start: number; end: number }>;
}

function hashText(value: string): string {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function normalizeWitnessText(value: string): string {
  return value.normalize("NFKC").replace(punctuation, "");
}

function shingles(value: string, size: number): Set<string> {
  const characters = Array.from(value);
  if (characters.length <= size) return new Set(characters);
  return new Set(Array.from({ length: characters.length - size + 1 }, (_, index) => characters.slice(index, index + size).join("")));
}

export function witnessTextSimilarity(left: string, right: string): number {
  const normalizedLeft = normalizeWitnessText(left);
  const normalizedRight = normalizeWitnessText(right);
  const size = Math.min(normalizedLeft.length, normalizedRight.length) < 8 ? 1 : 3;
  const leftShingles = shingles(normalizedLeft, size);
  const rightShingles = shingles(normalizedRight, size);
  if (!leftShingles.size || !rightShingles.size) return 0;
  let shared = 0;
  for (const value of leftShingles) if (rightShingles.has(value)) shared += 1;
  return shared / Math.min(leftShingles.size, rightShingles.size);
}

function validateSameWork(witnesses: RawTextWitness[]): void {
  const threshold = witnesses.some((witness) => normalizeWitnessText(witness.text).length < 8) ? 0.4 : 0.08;
  const connected = new Set<number>([0]);
  let changed = true;
  while (changed) {
    changed = false;
    for (let left = 0; left < witnesses.length; left += 1) {
      for (let right = left + 1; right < witnesses.length; right += 1) {
        if (!connected.has(left) && !connected.has(right)) continue;
        if (witnessTextSimilarity(witnesses[left].text, witnesses[right].text) < threshold) continue;
        if (!connected.has(left) || !connected.has(right)) changed = true;
        connected.add(left);
        connected.add(right);
      }
    }
  }
  if (connected.size !== witnesses.length) {
    const unrelated = witnesses.filter((_, index) => !connected.has(index)).map((witness) => witness.siglum).join("、");
    throw new Error(`版本 ${unrelated} 与其余文本的共有连续文字过少，可能不是同一作品；已拒绝生成伪谱系。`);
  }
}

function midpoint(date: DateRange): number {
  if (date.start !== undefined && date.end !== undefined) return (date.start + date.end) / 2;
  return date.start ?? date.end ?? Number.MAX_SAFE_INTEGER;
}

function validateWitnesses(witnesses: RawTextWitness[]): void {
  if (witnesses.length < 3) throw new Error("自动谱系至少需要 3 个文本版本。");
  if (witnesses.length > maxWitnesses) throw new Error(`单次最多校勘 ${maxWitnesses} 个文本版本。`);
  const sigla = new Set<string>();
  for (const witness of witnesses) {
    if (!witness.siglum.trim()) throw new Error("每个文本版本都需要版本代号。");
    if (sigla.has(witness.siglum.trim())) throw new Error(`版本代号重复：${witness.siglum}。`);
    sigla.add(witness.siglum.trim());
    const normalized = normalizeWitnessText(witness.text);
    if (!normalized) throw new Error(`版本 ${witness.siglum} 没有可校勘正文。`);
    if (normalized.length > maxNormalizedCharacters) {
      throw new Error(`版本 ${witness.siglum} 超过 ${maxNormalizedCharacters.toLocaleString()} 个规范化字符，请按卷拆分。`);
    }
  }
  validateSameWork(witnesses);
}

function alignToBase(base: string, witness: string, witnessId: string): Alignment {
  const changes = diffChars(base, witness, { timeout: 8_000 });
  if (!changes) throw new Error(`版本 ${witnessId} 与底本差异过大，8 秒内无法完成对齐。请按卷拆分或检查是否导入了同一作品。`);
  const segments: Segment[] = [];
  const ranges: Array<{ start: number; end: number }> = [];
  let baseCursor = 0;
  let pendingRemoved = "";
  let pendingAdded = "";
  let pendingStart = 0;

  const flush = () => {
    if (!pendingRemoved && !pendingAdded) return;
    const end = pendingStart + Array.from(pendingRemoved).length;
    segments.push({ baseStart: pendingStart, baseEnd: end, witnessText: pendingAdded, equal: false });
    ranges.push({ start: pendingStart, end });
    baseCursor = end;
    pendingRemoved = "";
    pendingAdded = "";
  };

  for (const change of changes) {
    if (!change.added && !change.removed) {
      flush();
      const length = Array.from(change.value).length;
      segments.push({ baseStart: baseCursor, baseEnd: baseCursor + length, witnessText: change.value, equal: true });
      baseCursor += length;
      continue;
    }
    if (!pendingRemoved && !pendingAdded) pendingStart = baseCursor;
    if (change.removed) pendingRemoved += change.value;
    if (change.added) pendingAdded += change.value;
  }
  flush();
  return { witnessId, segments, ranges };
}

function mergeRanges(ranges: Array<{ start: number; end: number }>): Array<{ start: number; end: number }> {
  const sorted = ranges.slice().sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: Array<{ start: number; end: number }> = [];
  for (const range of sorted) {
    const previous = merged.at(-1);
    if (!previous) {
      merged.push({ ...range });
      continue;
    }
    const previousIsInsertion = previous.start === previous.end;
    const rangeIsInsertion = range.start === range.end;
    if (previousIsInsertion && rangeIsInsertion && previous.start === range.start) continue;
    if (range.start > previous.end || ((previousIsInsertion || rangeIsInsertion) && range.start >= previous.end)) {
      merged.push({ ...range });
      continue;
    }
    previous.end = Math.max(previous.end, range.end);
  }
  return merged;
}

function readingForRange(alignment: Alignment, base: string, start: number, end: number): string {
  let output = "";
  for (const segment of alignment.segments) {
    if (start === end) {
      if (!segment.equal && segment.baseStart === start && segment.baseEnd === end) output += segment.witnessText;
      continue;
    }
    if (segment.baseEnd <= start || segment.baseStart >= end) continue;
    if (!segment.equal) {
      output += segment.witnessText;
      continue;
    }
    const localStart = Math.max(start, segment.baseStart) - segment.baseStart;
    const localEnd = Math.min(end, segment.baseEnd) - segment.baseStart;
    output += Array.from(segment.witnessText).slice(localStart, localEnd).join("");
  }
  if (!output && start !== end && alignment.witnessId === "__base__") return Array.from(base).slice(start, end).join("");
  return output;
}

function readingState(baseReading: string, reading: string): Reading["state"] {
  if (!baseReading && reading) return "addition";
  if (baseReading && !reading) return "omission";
  return "variant";
}

function contextFor(base: string, start: number, end: number): string {
  const characters = Array.from(base);
  return characters.slice(Math.max(0, start - 8), Math.min(characters.length, Math.max(end, start + 1) + 8)).join("");
}

export function collateWitnesses(
  witnesses: RawTextWitness[],
  options: { title?: string; sourceLabel?: string; sourceUri?: string } = {},
): { workspace: Workspace; diagnostics: CollationDiagnostics } {
  validateWitnesses(witnesses);
  const prepared = witnesses.map((witness, index) => {
    const normalized = normalizeWitnessText(witness.text);
    return {
      ...witness,
      id: witness.id?.trim() || `text-${index + 1}-${hashText(`${witness.siglum}:${witness.label}`)}`,
      siglum: witness.siglum.trim(),
      label: witness.label.trim() || witness.siglum.trim(),
      normalized,
    };
  });
  const baseWitness = prepared.slice().sort((a, b) => midpoint(a.date) - midpoint(b.date) || b.normalized.length - a.normalized.length)[0];
  const base = baseWitness.normalized;
  const baseAlignment: Alignment = {
    witnessId: "__base__",
    segments: [{ baseStart: 0, baseEnd: Array.from(base).length, witnessText: base, equal: true }],
    ranges: [],
  };
  const alignments = new Map<string, Alignment>([[baseWitness.id, baseAlignment]]);
  for (const witness of prepared) {
    if (witness.id === baseWitness.id) continue;
    alignments.set(witness.id, alignToBase(base, witness.normalized, witness.siglum));
  }
  const ranges = mergeRanges([...alignments.values()].flatMap((alignment) => alignment.ranges));
  if (ranges.length === 0) throw new Error("导入文本完全一致，没有可用于谱系推断的异文。");
  if (ranges.length > maxVariantLoci) throw new Error(`自动识别出 ${ranges.length.toLocaleString()} 个异文位置，超过 ${maxVariantLoci.toLocaleString()} 个上限；请按卷拆分。`);

  const loci: Locus[] = [];
  const readingsByEdition = new Map<string, Record<string, Reading>>(prepared.map((witness) => [witness.id, {}]));
  for (const [index, range] of ranges.entries()) {
    const id = `auto-${String(index + 1).padStart(4, "0")}`;
    const baseReading = Array.from(base).slice(range.start, range.end).join("");
    const values = prepared.map((witness) => {
      const alignment = alignments.get(witness.id);
      if (!alignment) throw new Error(`缺少版本 ${witness.siglum} 的对齐结果。`);
      return readingForRange(alignment, base, range.start, range.end);
    });
    const unique = [...new Set(values)];
    if (unique.length < 2) continue;
    const kind: Locus["kind"] = range.start === range.end ? "addition" : values.some((value) => !value) ? "omission" : "reading";
    loci.push({
      id,
      citation: range.start === range.end ? `底本字符 ${range.start + 1} 前` : `底本字符 ${range.start + 1}–${range.end}`,
      lemma: unique.map((value) => value || "∅").join(" / "),
      kind,
      note: "由字符级多文本自动对齐生成；需研究者复核。",
      sourceUri: baseWitness.sourceUri,
      anchor: { start: range.start, end: range.end, context: contextFor(base, range.start, range.end) },
    });
    prepared.forEach((witness, witnessIndex) => {
      const value = values[witnessIndex];
      readingsByEdition.get(witness.id)![id] = {
        text: value || "∅",
        state: readingState(baseReading, value),
        verification: "derived",
        sourceUri: witness.sourceUri,
        note: `自动对齐坐标 ${range.start}:${range.end}`,
      };
    });
  }

  const editions: Edition[] = prepared.map((witness) => ({
    id: witness.id,
    siglum: witness.siglum,
    title: witness.title?.trim() || options.title?.trim() || "未题名作品",
    label: witness.label,
    date: witness.date,
    sourceName: witness.sourceName || "用户导入全文",
    sourceUri: witness.sourceUri,
    verification: witness.verification ?? "unverified",
    witnessType: "physical_edition",
    readings: readingsByEdition.get(witness.id) ?? {},
    fullText: witness.text,
    textScope: witness.textScope ?? "unknown",
    normalizedCharCount: Array.from(witness.normalized).length,
    contentHash: hashText(witness.normalized),
    license: witness.license,
  }));
  const normalizedCharacterCount = prepared.reduce((sum, witness) => sum + Array.from(witness.normalized).length, 0);
  const identicalWitnessIds = prepared.filter((witness) => witness.id !== baseWitness.id && witness.normalized === base).map((witness) => witness.id);
  const now = new Date().toISOString().slice(0, 10);
  const workspace: Workspace = {
    schemaVersion: "1.0.0",
    id: `auto-collation-${Date.now()}`,
    title: options.title?.trim() || baseWitness.title?.trim() || "自动校勘工作包",
    subtitle: `${editions.length} 个文本见本 · 自动校勘`,
    description: "由用户导入的版本全文自动规范化、对齐和抽取异文；谱系边为可复核的计算假说。",
    dataTier: editions.every((edition) => edition.textScope === "excerpt") ? "curated_apparatus" : "fulltext",
    sourceLabel: options.sourceLabel?.trim() || "用户导入全文与自动校勘",
    sourceUri: options.sourceUri?.trim() || baseWitness.sourceUri || "https://opendata.library.sh.cn/",
    retrievedAt: now,
    audit: {
      catalogInstanceCount: 0,
      countVerifiedAt: now,
      sourceEndpoint: "browser-local-collation",
      sourceWorkUri: options.sourceUri?.trim() || baseWitness.sourceUri || "https://opendata.library.sh.cn/",
      selectedCatalogRecords: 0,
      fulltextVerifiedRecords: editions.filter((edition) => edition.verification === "verified" && edition.textScope === "complete").length,
      imageVerifiedRecords: 0,
      statement: `${editions.length} 个导入文本完成字符级自动对齐，共识别 ${loci.length} 个可比较异文位置。目录实例、文本完整性与来源核验分开记录；节录不计入完整全文。`,
    },
    loci,
    editions,
  };
  return {
    workspace,
    diagnostics: {
      baseWitnessId: baseWitness.id,
      witnessCount: editions.length,
      normalizedCharacterCount,
      variantLocusCount: loci.length,
      identicalWitnessIds,
      warnings: ["字符自动对齐不等同于版本学定论；应复核专名、异体字、注文与缺叶造成的伪异文。"],
    },
  };
}

export function parseRawWitnessFile(name: string, text: string): RawTextWitness {
  if (name.toLowerCase().endsWith(".json")) {
    const payload = JSON.parse(text) as Partial<RawTextWitness>;
    if (typeof payload.text !== "string" || typeof payload.siglum !== "string" || typeof payload.label !== "string") {
      throw new Error(`${name} 必须包含 siglum、label、text。`);
    }
    return {
      siglum: payload.siglum,
      label: payload.label,
      title: payload.title,
      date: payload.date ?? { label: "年代未定", precision: "unknown" },
      text: payload.text,
      sourceName: payload.sourceName,
      sourceUri: payload.sourceUri,
      license: payload.license,
      verification: payload.verification,
      textScope: payload.textScope,
    };
  }
  const stem = name.replace(/\.[^.]+$/, "");
  const [siglumPart, datePart, ...labelParts] = stem.split("__");
  const year = datePart && /^-?\d{1,4}$/.test(datePart) ? Number(datePart) : undefined;
  return {
    siglum: siglumPart?.trim() || "U",
    label: labelParts.join("__").trim() || stem,
    date: year === undefined
      ? { label: datePart?.trim() || "年代未定", precision: "unknown" }
      : { label: String(year), start: year, end: year, precision: "exact" },
    text,
    sourceName: "用户导入 TXT",
    verification: "unverified",
    textScope: "unknown",
  };
}

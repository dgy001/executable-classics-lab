import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { DateRange, PdfDocumentResult, PdfOcrDirection, PdfPageResult, PdfProgress, RawTextWitness } from "./types";

const MAX_PDF_BYTES = 200 * 1024 * 1024;
const MAX_BATCH_BYTES = 500 * 1024 * 1024;
const MAX_PDF_FILES = 8;
const MIN_TEXT_LAYER_CHARACTERS = 8;
const MAX_CANVAS_PIXELS = 6_000_000;

interface OcrWorker {
  setParameters(parameters: Record<string, string>): Promise<unknown>;
  recognize(image: HTMLCanvasElement): Promise<{ data: { text: string; confidence: number } }>;
  terminate(): Promise<unknown>;
}

interface OcrLoggerMessage {
  progress: number;
  status: string;
}

interface OcrWorkerState {
  direction: "vertical" | "horizontal";
  worker: OcrWorker;
}

export interface OcrCandidate {
  text: string;
  confidence: number;
  direction: "vertical" | "horizontal";
}

let activeWorker: OcrWorkerState | null = null;
let workerPromise: Promise<OcrWorkerState> | null = null;
let workerGeneration = 0;
let activeOcrLogger: ((message: OcrLoggerMessage) => void) | null = null;

function assertNotAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new DOMException("PDF 处理已取消。", "AbortError");
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new DOMException("PDF 处理已取消。", "AbortError"));
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(new DOMException("PDF 处理已取消。", "AbortError"));
    signal.addEventListener("abort", abort, { once: true });
    promise.then(
      (value) => { signal.removeEventListener("abort", abort); resolve(value); },
      (error: unknown) => { signal.removeEventListener("abort", abort); reject(error); },
    );
  });
}

function meaningfulCharacterCount(text: string): number {
  return text.match(/[\p{L}\p{N}\u3400-\u9fff]/gu)?.length ?? 0;
}

export function selectOcrCandidate(primary: OcrCandidate, alternative: OcrCandidate): OcrCandidate {
  const score = (candidate: OcrCandidate) => meaningfulCharacterCount(candidate.text) * 2 + candidate.confidence;
  return score(alternative) > score(primary) ? alternative : primary;
}

function cleanPageText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\t\f\v]+/g, " ")
    .replace(/ +\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractionMethod(pages: PdfPageResult[]): PdfDocumentResult["extractionMethod"] {
  const hasTextLayer = pages.some((page) => page.method === "text_layer");
  const hasOcr = pages.some((page) => page.method === "ocr");
  if (hasTextLayer && hasOcr) return "mixed";
  if (hasTextLayer) return "text_layer";
  if (hasOcr) return "ocr";
  return "none";
}

async function contentHash(text: string): Promise<string> {
  if (crypto.subtle) {
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("").slice(0, 24);
  }
  let hash = 2166136261;
  for (const character of text) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function workerAssetUrl(path: string): string {
  return new URL(`${import.meta.env.BASE_URL}ocr-runtime/${path}`, window.location.origin).toString();
}

function pdfAssetUrl(path: string): string {
  return new URL(`${import.meta.env.BASE_URL}pdf-runtime/${path}/`, window.location.origin).toString();
}

async function createOcrWorker(direction: "vertical" | "horizontal", signal: AbortSignal): Promise<OcrWorkerState> {
  assertNotAborted(signal);
  const generation = workerGeneration;
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const language = direction === "vertical" ? "chi_tra_vert" : "chi_tra";
  const worker = await createWorker(language, OEM.LSTM_ONLY, {
    workerPath: workerAssetUrl("worker.min.js"),
    corePath: workerAssetUrl("core"),
    langPath: workerAssetUrl("lang"),
    workerBlobURL: false,
    gzip: true,
    cacheMethod: "write",
    logger: (message) => activeOcrLogger?.(message),
  }, {
    load_system_dawg: "0",
    load_freq_dawg: "0",
  }) as OcrWorker;
  if (signal.aborted || generation !== workerGeneration) {
    await worker.terminate();
    throw new DOMException("PDF 处理已取消。", "AbortError");
  }
  await worker.setParameters({
    tessedit_pageseg_mode: direction === "vertical" ? PSM.SINGLE_BLOCK_VERT_TEXT : PSM.AUTO,
    preserve_interword_spaces: "1",
    user_defined_dpi: "300",
  });
  return { direction, worker };
}

async function getOcrWorker(direction: "vertical" | "horizontal", signal: AbortSignal): Promise<OcrWorker> {
  if (activeWorker?.direction === direction) return activeWorker.worker;
  if (activeWorker) {
    await activeWorker.worker.terminate();
    activeWorker = null;
  }
  if (!workerPromise) workerPromise = createOcrWorker(direction, signal);
  const pending = workerPromise;
  try {
    const created = await abortable(pending, signal);
    activeWorker = created;
    return created.worker;
  } finally {
    if (workerPromise === pending) workerPromise = null;
  }
}

export async function disposePdfOcrWorker(): Promise<void> {
  workerGeneration += 1;
  activeOcrLogger = null;
  const worker = activeWorker?.worker;
  activeWorker = null;
  const pending = workerPromise;
  workerPromise = null;
  if (worker) await worker.terminate().catch(() => undefined);
  if (pending) {
    void pending.then((created) => created.worker.terminate()).catch(() => undefined);
  }
}

function textFromPdfItems(items: Array<unknown>): string {
  let output = "";
  for (const item of items) {
    if (!item || typeof item !== "object" || !("str" in item)) continue;
    const value = String((item as { str: unknown }).str ?? "");
    if (!value) continue;
    const needsSpace = output && /[A-Za-z0-9]$/.test(output) && /^[A-Za-z0-9]/.test(value);
    output += `${needsSpace ? " " : ""}${value}`;
    if ("hasEOL" in item && Boolean((item as { hasEOL?: boolean }).hasEOL)) output += "\n";
  }
  return cleanPageText(output);
}

function renderScale(width: number, height: number): number {
  const preferred = 2.2;
  const pixelsAtPreferred = width * height * preferred * preferred;
  if (pixelsAtPreferred <= MAX_CANVAS_PIXELS) return preferred;
  return Math.max(1, Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, width * height)));
}

async function ocrPage(
  page: { getViewport(options: { scale: number }): { width: number; height: number }; render(options: Record<string, unknown>): { promise: Promise<unknown> } },
  direction: PdfOcrDirection,
  signal: AbortSignal,
  onOcrProgress: (progress: number, status: string) => void,
): Promise<{ text: string; confidence: number; direction: "vertical" | "horizontal"; width: number; height: number }> {
  const baseViewport = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: renderScale(baseViewport.width, baseViewport.height) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("浏览器无法创建 PDF 页面画布。");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: context, viewport, background: "rgb(255,255,255)" }).promise;
  assertNotAborted(signal);
  activeOcrLogger = (message) => onOcrProgress(message.progress, message.status);
  try {
    const recognize = async (selectedDirection: "vertical" | "horizontal") => {
      const worker = await getOcrWorker(selectedDirection, signal);
      const result = await abortable(worker.recognize(canvas), signal);
      return {
        text: cleanPageText(result.data.text),
        confidence: result.data.confidence,
        direction: selectedDirection,
      };
    };
    const primaryDirection = direction === "horizontal" ? "horizontal" : "vertical";
    let selected = await recognize(primaryDirection);
    if (direction === "auto") {
      const fallback = await recognize("horizontal");
      selected = selectOcrCandidate(selected, fallback);
    }
    assertNotAborted(signal);
    return {
      text: selected.text,
      confidence: selected.confidence,
      direction: selected.direction,
      width: baseViewport.width,
      height: baseViewport.height,
    };
  } finally {
    activeOcrLogger = null;
    canvas.width = 1;
    canvas.height = 1;
  }
}

function emitProgress(
  onProgress: (progress: PdfProgress) => void,
  partial: Omit<PdfProgress, "progress">,
): void {
  const fileProgress = partial.pageCount > 0 ? Math.max(0, partial.pageNumber - 1) / partial.pageCount : 0;
  const progress = Math.min(100, ((partial.fileIndex + fileProgress) / partial.fileCount) * 100);
  onProgress({ ...partial, progress });
}

export interface PdfExtractOptions {
  ocrDirection: PdfOcrDirection;
  onProgress: (progress: PdfProgress) => void;
  signal: AbortSignal;
  fileIndex?: number;
  fileCount?: number;
}

export async function extractPdf(file: File, options: PdfExtractOptions): Promise<PdfDocumentResult> {
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") throw new Error(`${file.name} 不是 PDF 文件。`);
  if (file.size === 0) throw new Error(`${file.name} 是空文件。`);
  if (file.size > MAX_PDF_BYTES) throw new Error(`${file.name} 超过 200 MB，请按册或按卷拆分。`);
  const startedAt = performance.now();
  const fileIndex = options.fileIndex ?? 0;
  const fileCount = options.fileCount ?? 1;
  emitProgress(options.onProgress, {
    stage: "opening", fileIndex, fileCount, fileName: file.name, pageNumber: 0, pageCount: 0, message: `正在打开 ${file.name}`,
  });
  assertNotAborted(options.signal);
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: pdfAssetUrl("cmaps"),
    cMapPacked: true,
    standardFontDataUrl: pdfAssetUrl("standard_fonts"),
    wasmUrl: pdfAssetUrl("wasm"),
    iccUrl: pdfAssetUrl("iccs"),
  });
  const document = await loadingTask.promise;
  const pageCount = document.numPages;
  const pages: PdfPageResult[] = [];
  const warnings: string[] = [];
  let detectedOcrDirection: "vertical" | "horizontal" | null = null;
  try {
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      assertNotAborted(options.signal);
      const page = await document.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      emitProgress(options.onProgress, {
        stage: "extracting", fileIndex, fileCount, fileName: file.name, pageNumber, pageCount, message: `第 ${pageNumber} / ${pageCount} 页：检查文本层`,
      });
      try {
        const content = await page.getTextContent();
        const embeddedText = textFromPdfItems(content.items);
        const embeddedCharacterCount = meaningfulCharacterCount(embeddedText);
        let imageBackedShortText = false;
        if (embeddedCharacterCount >= MIN_TEXT_LAYER_CHARACTERS && embeddedCharacterCount < 40) {
          const operatorList = await page.getOperatorList();
          const imageOperators = new Set([
            pdfjs.OPS.paintImageXObject,
            pdfjs.OPS.paintInlineImageXObject,
            pdfjs.OPS.paintImageMaskXObject,
          ]);
          imageBackedShortText = operatorList.fnArray.some((operator) => imageOperators.has(operator));
        }
        if (embeddedCharacterCount >= MIN_TEXT_LAYER_CHARACTERS && !imageBackedShortText) {
          pages.push({
            pageNumber,
            method: "text_layer",
            text: embeddedText,
            characterCount: embeddedCharacterCount,
            width: baseViewport.width,
            height: baseViewport.height,
          });
          continue;
        }
        emitProgress(options.onProgress, {
          stage: "ocr_loading", fileIndex, fileCount, fileName: file.name, pageNumber, pageCount, message: `第 ${pageNumber} / ${pageCount} 页：正在准备本机 OCR`,
        });
        const pageDirection = options.ocrDirection === "auto" ? detectedOcrDirection ?? "auto" : options.ocrDirection;
        const recognized = await ocrPage(page, pageDirection, options.signal, (progress, status) => {
          const pageFraction = Math.max(0, Math.min(1, progress));
          options.onProgress({
            stage: "ocr",
            fileIndex,
            fileCount,
            fileName: file.name,
            pageNumber,
            pageCount,
            progress: Math.min(100, ((fileIndex + ((pageNumber - 1) + pageFraction) / pageCount) / fileCount) * 100),
            message: `第 ${pageNumber} / ${pageCount} 页：OCR ${Math.round(pageFraction * 100)}% · ${status}`,
          });
        });
        if (options.ocrDirection === "auto" && !detectedOcrDirection) detectedOcrDirection = recognized.direction;
        const count = meaningfulCharacterCount(recognized.text);
        const warning = count === 0 ? "OCR 未识别出正文，该页未计入完整文本。" : recognized.confidence < 55 ? "OCR 置信度偏低，请人工复核。" : undefined;
        if (warning) warnings.push(`第 ${pageNumber} 页：${warning}`);
        pages.push({
          pageNumber,
          method: count === 0 ? "failed" : "ocr",
          text: recognized.text,
          characterCount: count,
          confidence: recognized.confidence,
          ocrDirection: recognized.direction,
          width: recognized.width,
          height: recognized.height,
          warning,
        });
      } catch (error) {
        if (options.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) throw error;
        const message = error instanceof Error ? error.message : "页面处理失败";
        pages.push({
          pageNumber,
          method: "failed",
          text: "",
          characterCount: 0,
          width: baseViewport.width,
          height: baseViewport.height,
          warning: message,
        });
        warnings.push(`第 ${pageNumber} 页处理失败：${message}`);
        await disposePdfOcrWorker();
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await loadingTask.destroy();
  }
  const text = pages.map((page) => page.text).filter(Boolean).join("\n");
  const ocrConfidences = pages.flatMap((page) => page.method === "ocr" && page.confidence !== undefined ? [page.confidence] : []);
  const result: PdfDocumentResult = {
    id: `pdf-${Date.now()}-${fileIndex + 1}`,
    fileName: file.name,
    fileSize: file.size,
    fileLastModified: file.lastModified,
    pageCount,
    processedPages: pages.length,
    textLayerPages: pages.filter((page) => page.method === "text_layer").length,
    ocrPages: pages.filter((page) => page.method === "ocr").length,
    failedPages: pages.filter((page) => page.method === "failed").map((page) => page.pageNumber),
    extractionMethod: extractionMethod(pages),
    text,
    characterCount: meaningfulCharacterCount(text),
    contentHash: await contentHash(text),
    averageOcrConfidence: ocrConfidences.length ? ocrConfidences.reduce((sum, value) => sum + value, 0) / ocrConfidences.length : undefined,
    ocrDirection: options.ocrDirection,
    pages,
    warnings,
    processingMs: performance.now() - startedAt,
  };
  options.onProgress({
    stage: "complete", fileIndex, fileCount, fileName: file.name, pageNumber: pageCount, pageCount,
    progress: Math.min(100, ((fileIndex + 1) / fileCount) * 100), message: `${file.name} 处理完成`,
  });
  return result;
}

export async function extractPdfBatch(
  files: File[],
  ocrDirection: PdfOcrDirection,
  onProgress: (progress: PdfProgress) => void,
  signal: AbortSignal,
): Promise<PdfDocumentResult[]> {
  if (files.length === 0) throw new Error("没有选择 PDF。");
  if (files.length > MAX_PDF_FILES) throw new Error("一次最多处理 8 部 PDF，请分批导入。");
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_BATCH_BYTES) throw new Error("本批 PDF 合计超过 500 MB，请分批导入。");
  const results: PdfDocumentResult[] = [];
  for (let index = 0; index < files.length; index += 1) {
    assertNotAborted(signal);
    results.push(await extractPdf(files[index], { ocrDirection, onProgress, signal, fileIndex: index, fileCount: files.length }));
  }
  return results;
}

function parsePdfFileName(fileName: string, index: number): { siglum: string; label: string; date: DateRange } {
  const stem = fileName.replace(/\.pdf$/i, "");
  const parts = stem.split("__").map((part) => part.trim()).filter(Boolean);
  const year = parts[1] && /^\d{3,4}$/.test(parts[1]) ? Number(parts[1]) : undefined;
  return {
    siglum: parts[0]?.slice(0, 12) || `P${index + 1}`,
    label: parts[2] || (parts.length === 1 ? parts[0] : `PDF 版本 ${index + 1}`),
    date: year === undefined
      ? { label: parts[1] || "年代未标注", precision: "unknown" }
      : { label: `${year} 年`, start: year, end: year, precision: "exact" },
  };
}

export function pdfResultToWitness(result: PdfDocumentResult, index: number, title?: string): RawTextWitness {
  if (!result.text.trim()) throw new Error(`${result.fileName} 没有可用于校勘的文字。`);
  const metadata = parsePdfFileName(result.fileName, index);
  return {
    id: result.id,
    siglum: metadata.siglum,
    label: metadata.label,
    title,
    date: metadata.date,
    text: result.text,
    sourceName: `用户导入 PDF · ${result.extractionMethod === "text_layer" ? "文本层" : result.extractionMethod === "ocr" ? "本机 OCR" : "文本层 + 本机 OCR"}`,
    verification: "derived",
    textScope: result.failedPages.length === 0 && result.processedPages === result.pageCount ? "complete" : "excerpt",
    license: "用户本机提供；权利状态由用户负责确认",
  };
}

export function pdfTextExport(result: PdfDocumentResult): string {
  return result.pages.map((page) => `〔第 ${page.pageNumber} 页 · ${page.method}〕\n${page.text}`).join("\n\n").trimEnd() + "\n";
}

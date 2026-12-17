import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { analyzeSourceContributions, inferTree } from "../src/algorithm";
import { collateWitnesses } from "../src/collation";
import { pdfResultToWitness } from "../src/pdf";
import type { PdfDocumentResult } from "../src/types";

const root = path.resolve(import.meta.dirname, "..");
const directory = path.join(root, "output", "pdf", "天工开物-论文复现盲测");
const files = [
  "A__1637__见本A_论文复现节录.pdf",
  "B__年代未定__见本B_论文复现节录.pdf",
  "C__1771__见本C_论文复现节录.pdf",
];

async function extract(fileName: string, index: number): Promise<PdfDocumentResult> {
  const filePath = path.join(directory, fileName);
  const bytes = new Uint8Array(readFileSync(filePath));
  const loadingTask = getDocument({
    data: bytes,
    cMapUrl: path.join(root, "public", "pdf-runtime", "cmaps") + path.sep,
    cMapPacked: true,
    standardFontDataUrl: path.join(root, "public", "pdf-runtime", "standard_fonts") + path.sep,
    wasmUrl: path.join(root, "public", "pdf-runtime", "wasm") + path.sep,
    useSystemFonts: true,
  });
  const document = await loadingTask.promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = (content.items as Array<{ str?: string; hasEOL?: boolean }>)
      .filter((item) => typeof item.str === "string")
      .map((item) => `${item.str}${item.hasEOL ? "\n" : ""}`)
      .join("")
      .trim();
    const viewport = page.getViewport({ scale: 1 });
    pages.push({
      pageNumber,
      method: "text_layer" as const,
      text,
      characterCount: Array.from(text).length,
      width: viewport.width,
      height: viewport.height,
    });
  }
  await loadingTask.destroy();
  const text = pages.map((page) => page.text).join("\n\n");
  return {
    id: `paper-benchmark-${index}`,
    fileName,
    fileSize: statSync(filePath).size,
    fileLastModified: 0,
    pageCount: pages.length,
    processedPages: pages.length,
    textLayerPages: pages.length,
    ocrPages: 0,
    failedPages: [],
    extractionMethod: "text_layer",
    text,
    characterCount: Array.from(text).length,
    contentHash: `benchmark-${index}`,
    ocrDirection: "auto",
    pages,
    warnings: [],
    processingMs: 0,
  };
}

describe("《天工开物》论文结论复现", () => {
  it("从三份真实馆藏节录 PDF 得到主底本与一次次级来源线索", async () => {
    const documents = await Promise.all(files.map(extract));
    expect(documents.every((document) => document.pageCount === 4)).toBe(true);
    expect(documents.every((document) => document.textLayerPages === 4 && document.ocrPages === 0)).toBe(true);
    expect(documents.every((document) => document.pages.every((page) => page.characterCount >= 40))).toBe(true);
    const witnesses = documents.map((document, index) => pdfResultToWitness(document, index, "天工开物"));
    const { workspace } = collateWitnesses(witnesses, { title: "天工开物论文复现" });
    const tree = inferTree(workspace, undefined, undefined, 200);
    const source = analyzeSourceContributions(workspace);
    const a = workspace.editions.find((edition) => edition.siglum === "A")!;
    const b = workspace.editions.find((edition) => edition.siglum === "B")!;
    const c = workspace.editions.find((edition) => edition.siglum === "C")!;

    expect(workspace.loci.length).toBeGreaterThanOrEqual(4);
    expect(tree.inferable).toBe(true);
    expect(tree.edges.some((edge) => edge.parentId === a.id && edge.childId === c.id)).toBe(true);
    expect(source.targetId).toBe(c.id);
    expect(source.primaryCandidateId).toBe(a.id);
    expect(source.secondaryCandidateIds).toContain(b.id);
    expect(source.conclusion).toBe("mixed_or_consulted");
    expect(source.candidates.find((candidate) => candidate.candidateId === a.id)!.exclusiveMatchCount).toBe(5);
    expect(source.candidates.find((candidate) => candidate.candidateId === b.id)!.exclusiveMatchCount).toBe(1);
    expect(source.warnings.join(" ")).toContain("不能单独证明直接参校");
  });
});

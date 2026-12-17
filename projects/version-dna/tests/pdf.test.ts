import { describe, expect, it } from "vitest";
import { pdfResultToWitness, pdfTextExport, selectOcrCandidate } from "../src/pdf";
import type { PdfDocumentResult } from "../src/types";

function result(overrides: Partial<PdfDocumentResult> = {}): PdfDocumentResult {
  return {
    id: "pdf-test",
    fileName: "A__1000__甲本.pdf",
    fileSize: 1200,
    fileLastModified: 0,
    pageCount: 2,
    processedPages: 2,
    textLayerPages: 1,
    ocrPages: 0,
    failedPages: [2],
    extractionMethod: "text_layer",
    text: "天地玄黃",
    characterCount: 4,
    contentHash: "0123456789abcdef01234567",
    ocrDirection: "auto",
    pages: [
      { pageNumber: 1, method: "text_layer", text: "天地玄黃", characterCount: 4, width: 600, height: 800 },
      { pageNumber: 2, method: "failed", text: "", characterCount: 0, width: 600, height: 800, warning: "未识别" },
    ],
    warnings: ["第 2 页：未识别"],
    processingMs: 400,
    ...overrides,
  };
}

describe("PDF 入库结果", () => {
  it("从约定文件名生成版本元数据，并把失败页标为片段而非完整本", () => {
    const witness = pdfResultToWitness(result(), 0, "测试古籍");
    expect(witness.siglum).toBe("A");
    expect(witness.label).toBe("甲本");
    expect(witness.date.start).toBe(1000);
    expect(witness.title).toBe("测试古籍");
    expect(witness.textScope).toBe("excerpt");
    expect(witness.verification).toBe("derived");
  });

  it("只有全部页面成功时才标记为完整文本", () => {
    const complete = result({
      pageCount: 1,
      processedPages: 1,
      failedPages: [],
      pages: [{ pageNumber: 1, method: "ocr", text: "天地玄黃", characterCount: 4, confidence: 82, width: 600, height: 800 }],
      textLayerPages: 0,
      ocrPages: 1,
      extractionMethod: "ocr",
    });
    expect(pdfResultToWitness(complete, 0).textScope).toBe("complete");
  });

  it("逐页 TXT 导出保留页码与处理方法", () => {
    const exported = pdfTextExport(result());
    expect(exported).toContain("〔第 1 页 · text_layer〕\n天地玄黃");
    expect(exported).toContain("〔第 2 页 · failed〕");
  });

  it("没有取得正文时拒绝进入校勘池", () => {
    expect(() => pdfResultToWitness(result({ text: "", characterCount: 0 }), 0)).toThrow("没有可用于校勘的文字");
  });

  it("自动方向比较首个扫描页的真实候选，不接受中等置信度的错向结果", () => {
    const verticalOnHorizontal = { direction: "vertical" as const, confidence: 54, text: "公層洲明冬文革宇辰秋像黃展往圖天日寒此" };
    const horizontalOnHorizontal = { direction: "horizontal" as const, confidence: 81, text: "SCAN-PDF-271828 天地玄黃宇宙洪荒日月盈昃辰宿列張寒來暑往秋收冬藏" };
    expect(selectOcrCandidate(verticalOnHorizontal, horizontalOnHorizontal).direction).toBe("horizontal");

    const verticalOnVertical = { direction: "vertical" as const, confidence: 73, text: "VERTICAL271828 天地玄黃宇宙洪荒日月盈昃辰宿列張寒來暑往秋收冬藏" };
    const horizontalOnVertical = { direction: "horizontal" as const, confidence: 29, text: "層霸上世電圭拒號呻呔芒如諒品" };
    expect(selectOcrCandidate(verticalOnVertical, horizontalOnVertical).direction).toBe("vertical");
  });
});

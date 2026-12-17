import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inferTree } from "../src/algorithm";
import { collateWitnesses, normalizeWitnessText, parseRawWitnessFile } from "../src/collation";
import type { RawTextWitness } from "../src/types";

const sample = JSON.parse(
  readFileSync(new URL("../public/data/auto-collation-sample.json", import.meta.url), "utf8"),
) as { title: string; sourceLabel: string; sourceUri: string; witnesses: RawTextWitness[] };

describe("整本版本自动校勘", () => {
  it("从三个原始文本自动抽取异文并生成可推断工作包", () => {
    const { workspace, diagnostics } = collateWitnesses(sample.witnesses, sample);
    expect(workspace.dataTier).toBe("curated_apparatus");
    expect(workspace.editions).toHaveLength(3);
    expect(workspace.loci.length).toBeGreaterThanOrEqual(8);
    expect(diagnostics.variantLocusCount).toBe(workspace.loci.length);
    expect(workspace.editions.every((edition) => edition.fullText && edition.contentHash)).toBe(true);
    expect(workspace.audit.fulltextVerifiedRecords).toBe(0);
    expect(workspace.audit.catalogInstanceCount).toBe(0);
    expect(workspace.editions.every((edition) => edition.textScope === "excerpt")).toBe(true);
    expect(workspace.editions.every((edition) => edition.verification === "sample")).toBe(true);

    const inference = inferTree(workspace, undefined, undefined, 100);
    expect(inference.inferable).toBe(true);
    expect(inference.edges).toHaveLength(2);
    expect(inference.method?.bootstrapReplicates).toBe(100);
    expect(inference.edges.every((edge) => edge.supportKind === "bootstrap")).toBe(true);
  });

  it("规范化只移除排版噪声，不擅自简繁转换", () => {
    expect(normalizeWitnessText("三材，\n三才。")) .toBe("三材三才");
    expect(normalizeWitnessText("它 他")) .toBe("它他");
  });

  it("可从文件名读取版本代号、年代和名称", () => {
    const witness = parseRawWitnessFile("S__1162__宋刊本.txt", "有它吉");
    expect(witness.siglum).toBe("S");
    expect(witness.date.start).toBe(1162);
    expect(witness.label).toBe("宋刊本");
  });

  it("同一坐标的多个插入读法只生成一个校勘位置", () => {
    const witnesses: RawTextWitness[] = [
      { siglum: "A", label: "底本", date: { label: "100", start: 100, end: 100, precision: "exact" }, text: "甲乙" },
      { siglum: "B", label: "乙本", date: { label: "200", start: 200, end: 200, precision: "exact" }, text: "甲玄乙" },
      { siglum: "C", label: "丙本", date: { label: "300", start: 300, end: 300, precision: "exact" }, text: "甲黄乙" },
    ];
    const { workspace } = collateWitnesses(witnesses, { title: "插入测试" });
    expect(workspace.loci).toHaveLength(1);
    expect(workspace.editions.map((edition) => edition.readings[workspace.loci[0].id].text)).toEqual(["∅", "玄", "黄"]);
  });

  it("拒绝把三部无关作品拼成伪谱系", () => {
    const witnesses: RawTextWitness[] = [
      { siglum: "X", label: "甲", date: { label: "年代未定", precision: "unknown" }, text: "春眠不觉晓处处闻啼鸟夜来风雨声花落知多少" },
      { siglum: "Y", label: "乙", date: { label: "年代未定", precision: "unknown" }, text: "关关雎鸠在河之洲窈窕淑女君子好逑参差荇菜" },
      { siglum: "Z", label: "丙", date: { label: "年代未定", precision: "unknown" }, text: "大学之道在明明德在亲民在止于至善知止而后有定" },
    ];
    expect(() => collateWitnesses(witnesses, { title: "错误混合" })).toThrow("已拒绝生成伪谱系");
  });
});

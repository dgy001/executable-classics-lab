import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyzeSourceContributions, inferTree, placeUnknown, treeWithPlacement } from "../src/algorithm";
import { parseUnknownEdition } from "../src/data";
import type { Edition, Workspace, WorkspaceCollection } from "../src/types";

const collection = JSON.parse(
  readFileSync(new URL("../public/data/demo-workspaces.json", import.meta.url), "utf8"),
) as WorkspaceCollection;

const apparatus = collection.workspaces.find((workspace) => workspace.id === "zhouyi-critical-apparatus")!;
const catalog = collection.workspaces.find((workspace) => workspace.id === "zhouyi-catalog-audit")!;

describe("版本谱系推断", () => {
  it("区分主底本与少量次级来源线索", () => {
    const loci = ["l1", "l2", "l3", "l4"].map((id, index) => ({
      id,
      citation: `位置 ${index + 1}`,
      lemma: id,
      kind: "reading" as const,
    }));
    const sourceWorkspace: Workspace = {
      ...apparatus,
      id: "source-contribution-test",
      loci,
      editions: [
        {
          ...apparatus.editions[0], id: "chongzhen", siglum: "A", label: "崇祯本",
          date: { label: "1637", start: 1637, end: 1637, precision: "exact" },
          readings: { l1: { text: "自" }, l2: { text: "太" }, l3: { text: "使" }, l4: { text: "尼" } },
        },
        {
          ...apparatus.editions[1], id: "yang", siglum: "B", label: "杨素卿本",
          date: { label: "年代未定", precision: "unknown" },
          readings: { l1: { text: "∅" }, l2: { text: "大" }, l3: { text: "便" }, l4: { text: "尾" } },
        },
        {
          ...apparatus.editions[2], id: "japanese", siglum: "C", label: "和刻本",
          date: { label: "1771", start: 1771, end: 1771, precision: "exact" },
          readings: { l1: { text: "自" }, l2: { text: "太" }, l3: { text: "使" }, l4: { text: "尾" } },
        },
      ],
    };
    const result = analyzeSourceContributions(sourceWorkspace);
    expect(result.targetId).toBe("japanese");
    expect(result.primaryCandidateId).toBe("chongzhen");
    expect(result.secondaryCandidateIds).toEqual(["yang"]);
    expect(result.conclusion).toBe("mixed_or_consulted");
    expect(result.candidates.find((item) => item.candidateId === "chongzhen")?.exclusiveMatchCount).toBe(3);
    expect(result.candidates.find((item) => item.candidateId === "yang")?.exclusiveMatchCount).toBe(1);
    expect(result.warnings.join(" ")).toContain("不能单独证明直接参校");
  });

  it("对校勘级工作包生成一棵无环树", () => {
    const result = inferTree(apparatus);
    expect(result.inferable).toBe(true);
    expect(result.rootId).toBe("song-minqiu");
    expect(result.edges).toHaveLength(apparatus.editions.length - 1);
    expect(result.coverage.comparableLociCount).toBeGreaterThanOrEqual(3);
    expect(result.coverage.evidenceBearingEditionCount).toBeGreaterThanOrEqual(3);

    const parents = new Map(result.edges.map((edge) => [edge.childId, edge.parentId]));
    for (const edition of apparatus.editions) {
      const visited = new Set<string>();
      let cursor: string | undefined = edition.id;
      while (cursor && parents.has(cursor)) {
        expect(visited.has(cursor)).toBe(false);
        visited.add(cursor);
        cursor = parents.get(cursor);
      }
    }
    expect(result.edges.every((edge) => edge.evidence.length > 0)).toBe(true);
  });

  it("目录元数据不足时拒绝伪造谱系", () => {
    const result = inferTree(catalog);
    expect(result.inferable).toBe(false);
    expect(result.edges).toHaveLength(0);
    expect(result.coverage.comparableLociCount).toBe(0);
    expect(result.warnings.join(" ")).toContain("校勘");
  });

  it("空选择不会偷偷恢复为全选", () => {
    const result = inferTree(apparatus, []);
    expect(result.inferable).toBe(false);
    expect(result.coverage.editionCount).toBe(0);
    expect(result.edges).toHaveLength(0);
  });

  it("把未知元刻本放入最相近的已知传统，并保留备选位置", () => {
    const unknown = parseUnknownEdition(
      readFileSync(new URL("../public/data/unknown-sample.json", import.meta.url), "utf8"),
      apparatus,
    );
    const result = inferTree(apparatus);
    const placement = placeUnknown(apparatus, unknown, result);
    expect(placement.parentId).toBe("yuan-yueshi");
    expect(placement.confidence).toBeGreaterThan(0);
    expect(placement.evidence.length).toBeGreaterThan(0);
    expect(placement.alternatives.length).toBeGreaterThan(0);

    const inserted = treeWithPlacement(result, placement);
    expect(inserted.edges.some((edge) => edge.childId === unknown.id && edge.parentId === placement.parentId)).toBe(true);
  });

  it("未知版本落位把年代作为硬约束，不会选择明确晚出的父本", () => {
    const datedWorkspace: Workspace = {
      ...apparatus,
      id: "dated-test",
      loci: apparatus.loci.slice(0, 3),
      editions: [
        { ...apparatus.editions[0], id: "a", siglum: "A", date: { label: "100", start: 100, end: 100, precision: "exact" }, readings: { ...apparatus.editions[0].readings } },
        { ...apparatus.editions[1], id: "b", siglum: "B", date: { label: "200", start: 200, end: 200, precision: "exact" }, readings: { ...apparatus.editions[1].readings } },
        { ...apparatus.editions[2], id: "c", siglum: "C", date: { label: "300", start: 300, end: 300, precision: "exact" }, readings: { ...apparatus.editions[2].readings } },
      ],
    };
    const unknown: Edition = {
      ...datedWorkspace.editions[2],
      id: "u",
      siglum: "U",
      label: "150 年未知本",
      date: { label: "150", start: 150, end: 150, precision: "exact" },
      witnessType: "unknown",
    };
    const tree = inferTree(datedWorkspace, undefined, undefined, 20);
    const placement = placeUnknown(datedWorkspace, unknown, tree, undefined, undefined, 20);
    expect(placement.parentId).toBe("a");
    expect(placement.placementKind).toBe("child");
  });

  it("早于全部已知版本的未知本成为候选祖本", () => {
    const datedWorkspace: Workspace = {
      ...apparatus,
      id: "root-test",
      loci: apparatus.loci.slice(0, 3),
      editions: apparatus.editions.slice(0, 3).map((edition, index) => ({
        ...edition,
        id: `known-${index}`,
        siglum: `K${index}`,
        date: { label: String(100 + index * 50), start: 100 + index * 50, end: 100 + index * 50, precision: "exact" as const },
      })),
    };
    const unknown: Edition = {
      ...datedWorkspace.editions[0],
      id: "earliest",
      siglum: "E",
      label: "50 年未知本",
      date: { label: "50", start: 50, end: 50, precision: "exact" },
      witnessType: "unknown",
    };
    const tree = inferTree(datedWorkspace, undefined, undefined, 20);
    const placement = placeUnknown(datedWorkspace, unknown, tree, undefined, undefined, 20);
    expect(placement.placementKind).toBe("root");
    const inserted = treeWithPlacement(tree, placement);
    expect(inserted.rootId).toBe("earliest");
    expect(inserted.edges.some((edge) => edge.parentId === "earliest" && edge.childId === tree.rootId)).toBe(true);
  });
});

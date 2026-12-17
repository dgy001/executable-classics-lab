import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseUnknownEdition, parseWorkspaceFile, validateWorkspace } from "../src/data";
import type { WorkspaceCollection } from "../src/types";

const collectionText = readFileSync(new URL("../public/data/demo-workspaces.json", import.meta.url), "utf8");
const collection = JSON.parse(collectionText) as WorkspaceCollection;
const apparatus = collection.workspaces[0];

describe("工作包校验", () => {
  it("接受内置工作包并保留真实数据审计边界", () => {
    for (const workspace of collection.workspaces) {
      expect(validateWorkspace(workspace).valid).toBe(true);
      expect(workspace.audit.catalogInstanceCount).toBe(738);
      expect(workspace.audit.fulltextVerifiedRecords).toBe(0);
      expect(workspace.audit.imageVerifiedRecords).toBe(0);
    }
  });

  it("拒绝重复版本代号和不存在的校勘位置", () => {
    const broken = structuredClone(apparatus);
    broken.editions[1].siglum = broken.editions[0].siglum;
    broken.editions[1].readings["not-a-real-locus"] = { text: "误录" };
    const result = validateWorkspace(broken);
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toContain("版本代号重复");
    expect(result.errors.join(" ")).toContain("不存在的校勘位置");
  });

  it("拒绝结构错误的读法，避免运行时崩溃", () => {
    const broken = structuredClone(apparatus) as unknown as Record<string, unknown>;
    const editions = broken.editions as Array<Record<string, unknown>>;
    editions[0].readings = { "bi-6-ta": "有它吉" };
    expect(() => parseWorkspaceFile(JSON.stringify(broken))).toThrow(/非空 text/);
  });

  it("拒绝未知位置和倒置年代的未知版本", () => {
    const payload = {
      id: "bad-unknown",
      siglum: "U",
      label: "错误样例",
      date: { label: "倒置", start: 1400, end: 1300, precision: "dynasty" },
      readings: { missing: { text: "异文" } },
    };
    expect(() => parseUnknownEdition(JSON.stringify(payload), apparatus)).toThrow();
  });
});

import test from "node:test";
import assert from "node:assert/strict";
import { matchAncientCatRules } from "../server/matcher.mjs";

function observation(colors, visible = true) {
  return { visible, colors: visible ? colors : ["unknown"], mark_shape: null, confidence: visible ? 0.95 : 0 };
}

function analysis({ base, pattern = "bicolor", regions = {}, quality = 0.95 }) {
  const names = ["forehead", "back", "belly", "legs", "paws", "tail", "tail_tip", "mouth_area"];
  return {
    photo_quality: { usable: true, score: quality, issues: [] },
    visible_parts: [],
    phenotype: {
      base_colors: base,
      white_coverage: null,
      pattern,
      region_colors: Object.fromEntries(names.map((name) => [name, regions[name] || observation([], false)])),
      eye_colors: ["unknown"],
      ear_shape: "unknown",
      face_shape: "unknown",
      body_length: "unknown",
      tail: { length: "unknown", thickness: "unknown", tip_shape: "unknown" },
    },
    uncertainties: [],
    safety_flags: ["none"],
    plain_summary: "测试猫",
  };
}

test("乌云盖雪需要背黑且腹腿四爪全白", () => {
  const matches = matchAncientCatRules(analysis({
    base: ["black", "white"],
    regions: {
      back: observation(["black"]),
      belly: observation(["white"]),
      legs: observation(["white"]),
      paws: observation(["white"]),
    },
  }));
  assert.equal(matches[0].name, "乌云盖雪");
  assert.ok(matches[0].confidence >= 85);
});

test("纯白黑尾优先匹配雪里拖枪", () => {
  const matches = matchAncientCatRules(analysis({
    base: ["white"],
    regions: { tail: observation(["black"]) },
  }));
  assert.equal(matches[0].name, "雪里拖枪");
});

test("关键视角缺失会限制置信度并请求补拍", () => {
  const matches = matchAncientCatRules(analysis({
    base: ["black", "white"],
    regions: { back: observation(["black"]), paws: observation(["white"]) },
  }));
  const cloud = matches.find((item) => item.name === "乌云盖雪");
  assert.ok(cloud);
  assert.ok(cloud.confidence <= 72);
  assert.ok(cloud.missingViews.includes("补拍腹部"));
});


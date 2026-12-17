import test from "node:test";
import assert from "node:assert/strict";
import { assertGroundedCompilation } from "../lib/source-grounding.mjs";

const poem = "锦瑟无端五十弦，一弦一柱思华年。庄生晓梦迷蝴蝶，望帝春心托杜鹃。沧海月明珠有泪，蓝田日暖玉生烟。此情可待成追忆，只是当时已惘然。";
const resolution = { inputKind: "clue", title: "锦瑟", canonicalText: poem, confidence: "high" };
const schema = { steps: [{ short: "锦瑟思年", quote: "锦瑟无端五十弦" }, { short: "蓝田玉烟", quote: "蓝田日暖玉生烟" }] };

test("confirmed poem keeps clue provenance and passes both fresh and cached validation", () => {
  for (const resolved of [resolution, structuredClone(resolution)]) {
    assert.doesNotThrow(() => assertGroundedCompilation(poem, resolved, schema, resolution));
    assert.equal(resolved.inputKind, "clue");
  }
});

test("unconfirmed copied clues still fail; unrelated or low-confidence confirmation is not accepted", () => {
  for (const confirmed of [undefined, { ...resolution, canonicalText: "另一篇原文" }, { ...resolution, confidence: "low" }]) {
    assert.throws(() => assertGroundedCompilation(poem, resolution, schema, confirmed), /没有找到可靠/);
  }
});

test("confirmation cannot waive source confidence, length or title-only checks", () => {
  for (const resolved of [
    { ...resolution, confidence: "low" },
    { ...resolution, canonicalText: "与山巨源绝交书" },
    { ...resolution, canonicalText: "一".repeat(30) + "书" },
  ]) {
    assert.throws(() => assertGroundedCompilation(resolved.canonicalText, resolved, { steps: [] }, resolved), /没有找到可靠/);
  }
});

test("confirmed source still rejects invented or empty quotations", () => {
  for (const quote of ["李商隐击鼓催军", "", "锦"]) {
    assert.throws(() => assertGroundedCompilation(poem, resolution, { steps: [{ short: "错误动作", quote }] }, resolution), /没有原文依据/);
  }
});

test("existing original prose and independently resolved clues keep working", () => {
  const prose = "宋人有耕者。田中有株。兔走触株，折颈而死。因释其耒而守株，冀复得兔。兔不可复得，而身为宋国笑。";
  const resolved = { ...resolution, canonicalText: prose };
  const game = { steps: [{ short: "守株", quote: "因释其耒而守株" }] };
  assert.doesNotThrow(() => assertGroundedCompilation(prose, resolved, game));
  assert.doesNotThrow(() => assertGroundedCompilation("那个等兔子撞树的人", resolved, game));
});

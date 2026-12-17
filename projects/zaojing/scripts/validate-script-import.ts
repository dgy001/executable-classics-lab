import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parseFinalDraftXml, ScriptImportError } from "../src/script-import.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixture = await readFile(path.join(root, "fixtures/audit-import.fdx"), "utf8");
let assertions = 0;

function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

function expectCode(xml: string, code: ScriptImportError["code"]): void {
  assertions += 1;
  assert.throws(
    () => parseFinalDraftXml(xml),
    (error) => error instanceof ScriptImportError && error.code === code,
    `应拒绝为 ${code}`,
  );
}

const parsed = parseFinalDraftXml(fixture);
check(parsed.format === "final-draft-fdx", "必须明确标记 Final Draft 导入格式");
check(parsed.paragraphCount === 5, "必须读取 Content 中的五个非空剧本段落");
check(parsed.sceneHeadingCount === 1, "必须识别一个 Scene Heading");
check(parsed.text.split("\n").length === 5, "每个 FDX 段落必须映射为一行审计文本");
check(parsed.text.includes("穿着尼龙丝袜。"), "同段多个样式 Text 节点必须无损合并");
check(parsed.text.includes("咖啡 & 蛋糕，价格是一元"), "命名与数字 XML 实体必须解码");
check(!parsed.text.includes("标题页文字"), "TitlePage 不得混入剧本 Content");
check(!parsed.text.includes("<Text"), "导入结果不得残留 XML 标签");

expectCode("not xml", "NOT_FDX");
expectCode("<FinalDraft><Content>", "MALFORMED_FDX");
expectCode("<!DOCTYPE FinalDraft [<!ENTITY x SYSTEM 'file:///tmp/x'>]><FinalDraft><Content></Content></FinalDraft>", "UNSAFE_XML");
expectCode("<FinalDraft><Content><Paragraph Type='Action'><Text></Text></Paragraph></Content></FinalDraft>", "EMPTY_SCRIPT");

const notes = parseFinalDraftXml("<FinalDraft><Content><Paragraph Type='Action'><Text>可见正文</Text><ScriptNote><Text>内部批注</Text></ScriptNote></Paragraph></Content></FinalDraft>");
check(notes.text === "可见正文", "ScriptNote 内部文字不得进入审计正文");

console.log(`Final Draft import assertions passed: ${assertions}`);

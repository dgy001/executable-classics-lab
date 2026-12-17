import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildProductionHandoff } from "../src/production-handoff.ts";
import { createResearchSession } from "../src/research.ts";
import type { SceneResearchData } from "../src/types.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(await readFile(path.join(root, "src/data/scene-1934.json"), "utf8")) as SceneResearchData;
let assertions = 0;

function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const curatedSession = createResearchSession(data.scene.script.join("\n"), data);
const handoff = buildProductionHandoff(curatedSession);
check(handoff.items.length === curatedSession.claims.length, "制作交接不得遗漏范围内原子主张");
check(handoff.counts.stopBeforeLock === 1 && handoff.counts.verifyBeforeCommit === 7 && handoff.counts.referenceReady === 3, "交接三态计数必须与当前会话一致");
check(handoff.counts.activeLanes >= 5, "主演示必须形成多个真实制作责任面");
check(handoff.items[0]?.status === "anachronism" && handoff.items.at(-1)?.status === "supported", "交接必须按穿帮、待核、可用参考排序");

const nylon = handoff.items.find((item) => item.claimId === "claim-nylon");
check(nylon?.lane === "wardrobe" && nylon.gate === "script-lock", "尼龙丝袜穿帮必须交给服装造型并在锁稿前处理");
check(nylon?.lineNumbers.join(",") === "3" && (nylon.sourceCount ?? 0) > 0, "尼龙丝袜交接必须保留剧本行号与来源数量");
check(nylon?.action.includes("改写或替换"), "穿帮项必须给出可执行的改写动作");

const transit = handoff.items.find((item) => item.claimId === "claim-transit");
check(transit?.lane === "transport" && transit.gate === "design-lock", "交通缺口必须在视觉定稿前进入交通责任面");
check(transit?.lineNumbers.join(",") === "2", "交通交接必须回指剧本行号");

const roadName = handoff.items.find((item) => item.claimId === "claim-road-name");
check(roadName?.lane === "script" && roadName.gate === "reference-ready", "道路称谓主张不得被限制说明中的交通词污染责任面");

const cafeDetails = handoff.items.find((item) => item.claimId === "claim-cafe-details");
check(cafeDetails?.lane === "props" && cafeDetails.gate === "procurement", "菜单、价格与陈设必须进入道具责任面而不是平面字效");

const schoolbag = handoff.items.find((item) => item.title.includes("书包"));
check(schoolbag?.lane === "props" && schoolbag.gate === "procurement", "书包缺口必须在采购制作前进入道具责任面");
check(schoolbag?.sourceCount === 0 && schoolbag.action.includes("零命中不得当作不存在"), "零来源交接必须保留检索边界");

const visual = handoff.items.find((item) => item.claimId === "claim-visual-language");
check(visual?.lane === "graphics" && visual.gate === "reference-ready", "有来源视觉语言应进入平面参考板而不是继续阻断制作");

const explicitSession = createResearchSession("1936年南京路电影院门口", data);
const explicitHandoff = buildProductionHandoff(explicitSession);
const dimensionItems = explicitHandoff.items.filter((item) => item.researchDimension);
check(dimensionItems.length === 5, "明确 MVP 输入的五个考据维度必须全部进入制作交接");
check(new Set(dimensionItems.map((item) => item.lane)).has("wardrobe"), "服装维度必须进入服装责任面");
check(new Set(dimensionItems.map((item) => item.lane)).has("transport"), "交通维度必须进入交通责任面");
check(new Set(dimensionItems.map((item) => item.lane)).has("art"), "建筑与店铺维度必须进入美术责任面");
check(new Set(dimensionItems.map((item) => item.lane)).has("graphics"), "广告维度必须进入平面责任面");

const outsideSession = createResearchSession("1956年北京一名记者走出电影院", data);
const outsideHandoff = buildProductionHandoff(outsideSession);
check(outsideHandoff.items.length === 0 && outsideHandoff.counts.activeLanes === 0, "范围外输入不得生成上海制作交接任务");
check(outsideHandoff.note.includes("范围门禁"), "范围外交接必须解释为什么没有生成任务");

console.log(`Production handoff assertions passed: ${assertions}`);

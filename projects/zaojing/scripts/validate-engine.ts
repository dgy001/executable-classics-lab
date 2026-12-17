import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createResearchSession, evaluateProp, parseSceneText, statusCounts } from "../src/research.ts";
import type { SceneResearchData } from "../src/types.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(await readFile(path.join(root, "src/data/scene-1934.json"), "utf8")) as SceneResearchData;
let assertions = 0;

function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const defaultText = data.scene.script.join("\n");
const parsedDefault = parseSceneText(defaultText);
check(parsedDefault.year === 1934, "默认场景必须解析出1934年");
check(parsedDefault.location === "上海", "霞飞路与南京路应推断为上海");
check(parsedDefault.route[0] === "霞飞路" && parsedDefault.route.includes("南京路"), "默认路线解析错误");
check(parsedDefault.route.length === 2, "普通语法中的“书包里”不得被识别成地名");
check(parsedDefault.character.includes("20 岁") || parsedDefault.character.includes("20岁"), "人物年龄未解析");
check(parsedDefault.scope.eligible, "默认场景必须通过MVP范围门禁");

const defaultSession = createResearchSession(defaultText, data);
const defaultCounts = statusCounts(defaultSession.claims);
check(defaultSession.audit.length === 7, "默认场景应以统一提取器定位7个剧本标记");
check(defaultSession.claims.length === 11, "默认校核场景必须保留8条馆藏主张并补入3条制作对象主张");
check(defaultSession.audit.some((item) => item.token === "尼龙丝袜" && item.status === "anachronism"), "1934尼龙丝袜必须判红");
check(defaultSession.audit.some((item) => item.token === "霞飞路" && item.status === "supported"), "1934霞飞路称谓必须判绿");
check(["大衣", "笔记本", "书包"].every((token) => defaultSession.audit.some((item) => item.token === token && item.status === "verify")), "默认主演示不得漏掉显式制作对象");
check(defaultSession.audit.every((item) => defaultSession.claims.some((claim) => claim.id === item.claimRef)), "默认主演示的每个逐行发现必须引用当前会话主张");
const defaultCafeFinding = defaultSession.audit.find((item) => item.token === "咖啡馆");
const defaultCafeClaim = defaultSession.claims.find((claim) => claim.id === defaultCafeFinding?.claimRef);
check(defaultCafeFinding?.status === "verify", "默认剧本未指明咖啡馆时必须保持橙色");
check(defaultCafeClaim?.evidenceKind === "related-reference" && defaultCafeClaim.coverage.includes("不覆盖剧本中的未指名场所"), "默认主演示必须与动态咖啡馆使用同一证据边界");
check(defaultCounts.anachronism === 1, "默认场景必须只有1项确定时代冲突");
check(defaultCounts.supported === 3 && defaultCounts.verify === 7, "默认场景统计必须计入统一审计新增的制作对象缺口");
check(defaultSession.retrievalLabel === "3 项支持 · 7 项待核 · 1 项时代错误", "默认检索标签必须由当前主张统计派生");
const punctuatedDefault = createResearchSession(defaultText.replace("随后从书包里取出笔记本", "随后，她从书包里取出笔记本"), data);
const auditSignature = (session: typeof defaultSession) => session.audit.map(({ line, token, status }) => ({ line, token, status }));
check(JSON.stringify(auditSignature(defaultSession)) === JSON.stringify(auditSignature(punctuatedDefault)), "无语义标点变化不得改变默认剧本的逐行审计结果");

const beforeRoadRename = createResearchSession("1943年10月9日上海，一个记者在地址栏写下霞飞路。", data);
check(beforeRoadRename.audit[0]?.status === "supported", "1943年10月9日霞飞路正式称谓必须获支持");
const roadRenameBoundary = createResearchSession("1943年10月10日上海，一个记者在地址栏写下霞飞路。", data);
check(roadRenameBoundary.audit[0]?.status === "verify", "1943年10月10日名称转换当天必须保持待核");
const roadRenameYearOnly = createResearchSession("1943年上海，一个记者在地址栏写下霞飞路。", data);
check(roadRenameYearOnly.audit[0]?.status === "verify", "只给1943年份时不得覆盖年内改名边界");
const afterRename = createResearchSession("1944年上海，一个记者在地址栏写下霞飞路。", data);
check(afterRename.audit[0]?.status === "anachronism", "1944年继续使用霞飞路正式称谓必须判红");

const outsideYear = createResearchSession("1956年上海南京路，一名记者走出电影院。", data);
check(!outsideYear.parsed.scope.eligible, "1956年必须被范围门禁拒绝");
check(outsideYear.parsed.route.length === 1 && outsideYear.parsed.route[0] === "南京路", "普通谓语“走出电影院”不得被识别成地点实体");
check(outsideYear.claims[0]?.evidenceKind === "coverage-gap", "范围外输入必须返回覆盖缺口而非套用样例");
check(outsideYear.audit.length === 0, "范围外输入不得运行穿帮判断");

const outsidePlace = createResearchSession("1934年北京城，一名学生走进咖啡馆。", data);
check(!outsidePlace.parsed.scope.eligible, "非上海场景必须被范围门禁拒绝");
check(outsidePlace.parsed.location === "北京城", "非上海地点不应被误识别成上海");
const outsidePlacePlain = createResearchSession("1956年，北京一名记者走出电影院。", data);
check(outsidePlacePlain.parsed.location === "北京", "常用城市名“北京”必须被准确识别");
check(outsidePlacePlain.parsed.scope.label === "outside-scope", "年份和地点均明确的范围外输入不得误报为缺少上下文");

const noMatch = createResearchSession("1948年上海，一名工人在杨树浦码头清点木箱。", data);
check(noMatch.parsed.scope.eligible, "1948年上海场景应通过范围门禁");
check(noMatch.claims.length === noMatch.parsed.researchDimensions.length, "零命中场景的每个识别维度都必须形成独立考据主张");
check(noMatch.claims.every((claim) => claim.evidenceKind === "coverage-gap" && claim.sourceRefs.length === 0), "零命中不得伪造历史来源");

const genericAudit = createResearchSession("1936年上海，一名女学生从书包里拿出搪瓷保温杯，又看了一眼手机。", data);
check(genericAudit.audit.some((item) => item.token === "搪瓷保温杯" && item.status === "verify"), "保守抽取器必须把未知道具拆成橙色考据点");
check(genericAudit.audit.some((item) => item.token === "手机" && item.status === "verify"), "受控高风险词必须进入剧本审计队列");
check(genericAudit.audit.every((item) => genericAudit.claims.some((claim) => claim.id === item.claimRef)), "每个剧本审计点必须引用一个原子主张");
check(genericAudit.claims.filter((claim) => claim.id.includes("audit-")).every((claim) => claim.sourceRefs.length === 0), "未裁定的通用考据点不得伪造来源");

const productionScript = [
  "1936年冬天，上海南京路。",
  "一名记者走进电影院。",
  "她从手提包里掏出一部宝丽来折叠相机。",
  "桌上摆着可口可乐铁皮托盘。",
  "她安静地等待朋友。",
].join("\n");
const productionAudit = createResearchSession(productionScript, data);
for (const token of ["电影院", "宝丽来折叠相机", "可口可乐铁皮托盘"]) {
  const finding = productionAudit.audit.find((item) => item.token === token);
  const claim = productionAudit.claims.find((item) => item.id === finding?.claimRef);
  check(finding?.status === "verify", `动作对象“${token}”必须形成橙色逐行考据点`);
  check(claim?.evidenceKind === "coverage-gap" && claim.sourceRefs.length === 0, `动作对象“${token}”不得伪造直接来源`);
  check(Boolean(claim?.query?.includes(token)) && (claim?.suggestedDatasets?.length ?? 0) >= 3, `动作对象“${token}”必须保留完整对象与多源查询计划`);
}
check(productionAudit.audit.some((item) => item.token === "手提包"), "动作对象抽取不得吞掉同一行已有受控词表考据点");
check(productionAudit.audit.filter((item) => item.token === "宝丽来折叠相机").length === 1, "完整品牌物件不得与通用相机词重复标记");
const nylonCueDeduplication = createResearchSession("1934年上海，一名女学生穿上尼龙丝袜。", data);
check(nylonCueDeduplication.audit.filter((item) => item.token.includes("尼龙丝袜")).length === 1, "动作抽取不得复制已有尼龙丝袜精确裁定");
check(nylonCueDeduplication.audit.find((item) => item.token === "尼龙丝袜")?.status === "anachronism", "精确史料规则必须优先于动作对象橙色缺口");
check(!nylonCueDeduplication.audit.find((item) => item.token === "尼龙丝袜")?.message.includes("刚买的"), "动态尼龙丝袜裁定不得复用固定样例中不存在的动作修饰语");

const nearYear = createResearchSession("1936年上海南京路电影院门口，一名记者等待朋友。", data);
check(nearYear.claims.every((claim) => claim.status !== "supported"), "1936近邻视觉材料不得冒充同年直接支持");
check(nearYear.claims.some((claim) => claim.evidenceKind === "related-reference"), "1936场景应标记近邻视觉参考属性");

const explicitMvp = createResearchSession("1936年南京路电影院门口", data);
check(explicitMvp.parsed.researchDimensions.join("|") === "服装|交通|建筑|店铺|广告", "明确MVP输入必须识别五个核心考据维度");
const plannedClaims = explicitMvp.claims.filter((claim) => claim.researchDimension);
check(plannedClaims.length === explicitMvp.parsed.researchDimensions.length, "每个识别维度都必须形成可见原子主张");
check(explicitMvp.parsed.researchDimensions.every((dimension) => plannedClaims.some((claim) => claim.researchDimension === dimension)), "顶部考据标签不得存在没有主张承接的空队列");
check(plannedClaims.every((claim) => claim.status === "verify" && claim.evidenceKind === "coverage-gap" && claim.sourceRefs.length === 0), "未命中的维度主张必须保持橙色且不得伪造来源");
check(plannedClaims.every((claim) => Boolean(claim.query?.trim()) && (claim.suggestedDatasets?.length ?? 0) >= 2), "每个原子考据项必须包含查询词和推荐数据集");
check(plannedClaims.some((claim) => claim.researchDimension === "建筑" && claim.query?.includes("电影院")), "建筑考据项必须保留电影院场景对象");

const unknownProp = evaluateProp("搪瓷保温杯", { year: 1936, location: "上海", identity: "女学生" }, data);
check(unknownProp.status === "verify", "未知道具必须保持待核");
check(unknownProp.evidenceKind === "coverage-gap", "未知道具必须标记证据覆盖缺口");
check(unknownProp.sourceRefs.length === 0, "未知道具不得错误复用交通来源");
check(!unknownProp.title.includes("乘车"), "未知道具不得回落到默认交通判断");

const outsideYearProp = evaluateProp("尼龙丝袜", { year: 1956, location: "上海", identity: "记者" }, data);
check(outsideYearProp.status === "verify" && outsideYearProp.evidenceKind === "coverage-gap", "范围外年份的道具核验必须停止并返回覆盖缺口");
check(outsideYearProp.sourceRefs.length === 0, "范围外道具核验不得复用本地样例来源");
const outsidePlaceProp = evaluateProp("尼龙丝袜", { year: 1934, location: "北京", identity: "学生" }, data);
check(outsidePlaceProp.status === "verify" && outsidePlaceProp.evidenceKind === "coverage-gap", "非上海道具核验必须停止并返回覆盖缺口");

const nylon1934 = evaluateProp("尼龙丝袜", { year: 1934, location: "上海", identity: "女学生" }, data);
check(nylon1934.status === "anachronism", "1934尼龙丝袜道具核验必须判红");
const nylon1941 = evaluateProp("尼龙丝袜", { year: 1941, location: "上海", identity: "女学生" }, data);
check(nylon1941.status === "verify", "1941尼龙丝袜不得仅凭美国上市记录判绿");

const cafeDetails = evaluateProp("大光明咖啡馆菜单价格", { year: 1934, location: "上海", identity: "女学生" }, data);
check(cafeDetails.status === "verify", "菜单价格不得继承场所存在的绿色状态");
const cafeVenue = evaluateProp("大光明咖啡馆", { year: 1934, location: "上海", identity: "女学生" }, data);
check(cafeVenue.status === "supported", "1934大光明附设咖啡馆存在应获支持");

const genericCafeSession = createResearchSession("1936年上海，一名记者在一家咖啡馆等待朋友。", data);
const genericCafeFinding = genericCafeSession.audit.find((item) => item.token === "咖啡馆");
const genericCafeClaim = genericCafeSession.claims.find((claim) => claim.id === genericCafeFinding?.claimRef);
check(genericCafeFinding?.status === "verify", "未指明咖啡馆不得继承大光明候选的绿色状态");
check(genericCafeClaim?.evidenceKind === "related-reference", "大光明对未指明咖啡馆只能作为相关参考");
check(genericCafeClaim?.sourceRefs.includes("src-shl-grand-theatre"), "相关参考必须保留其真实来源，不能伪装成零命中");
check(genericCafeClaim?.coverage.includes("不覆盖剧本中的未指名场所"), "相关参考必须明确声明未覆盖的剧本事实");

const namedCafeSession = createResearchSession("1936年上海，一名记者在大光明咖啡馆等待朋友。", data);
const namedCafeFinding = namedCafeSession.audit.find((item) => item.token === "大光明");
check(namedCafeFinding?.status === "supported", "明确命名的大光明咖啡馆仍应获得场所存在支持");

const genericCafeProp = evaluateProp("咖啡馆", { year: 1936, location: "上海", identity: "记者" }, data);
check(genericCafeProp.status === "verify" && genericCafeProp.sourceRefs.length === 0, "通用咖啡馆道具查询不得自动绑定大光明来源");

for (const claim of [
  ...defaultSession.claims,
  ...beforeRoadRename.claims,
  ...roadRenameBoundary.claims,
  ...roadRenameYearOnly.claims,
  ...afterRename.claims,
  nylon1934,
  nylon1941,
  cafeDetails,
  cafeVenue,
  ...genericCafeSession.claims,
  ...namedCafeSession.claims,
]) {
  if (claim.status === "supported" || claim.status === "anachronism") {
    check(claim.sourceRefs.length > 0, `${claim.id} 的确定性判断必须有直接来源`);
  }
}

console.log(`动态引擎校验通过：${assertions} 项断言`);
console.log("覆盖：范围门禁、边界年份、零命中、近邻材料、未知道具与三态判断");

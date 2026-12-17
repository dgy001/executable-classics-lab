#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "src/data/scene-1934.json");
const raw = await readFile(file, "utf8");
const data = JSON.parse(raw);
const failures = [];
let assertions = 0;

function check(condition, message) {
  assertions += 1;
  if (!condition) failures.push(message);
}

const unique = (values) => new Set(values).size === values.length;
const sourceIds = new Set(data.sources.map((source) => source.id));
const claimIds = new Set(data.claims.map((claim) => claim.id));
const mediaIds = new Set(data.media.map((asset) => asset.id));
const allowedStatuses = new Set(["supported", "verify", "anachronism"]);

check(data.schemaVersion === "1.0.0", "schemaVersion 必须为 1.0.0");
check(data.project.name === "造境", "项目名必须为造境");
check(data.project.promise === "让每一个历史场景，言必有据。", "核心承诺不匹配");
check(data.project.temporalScope.from === 1920, "MVP 年代起点必须为 1920");
check(data.project.temporalScope.to === 1949, "MVP 年代终点必须为 1949");
check(data.project.geographicScope === "上海", "MVP 地域必须为上海");
check(data.scene.year === 1934, "演示场景年份必须为 1934");
check(data.scene.route.join("→") === "霞飞路→南京路", "演示路线不匹配");
check(data.scene.researchDimensions.length === 9, "考据维度必须保留九项");
check(unique([...sourceIds]), "来源 ID 必须唯一");
check(unique([...claimIds]), "判断 ID 必须唯一");
check(unique([...mediaIds]), "媒体 ID 必须唯一");
check(data.media.length >= 37, "默认 Scene Board 必须至少提供 37 张已校核馆藏原图");
const mediaSectionMinimums = { character: 7, street: 9, transport: 9, cafe: 5, visual: 7 };
for (const [section, minimum] of Object.entries(mediaSectionMinimums)) {
  check(data.media.filter((asset) => asset.section === section).length >= minimum, `${section} 原图不得少于 ${minimum} 张`);
}
check(unique(data.media.map((asset) => asset.url)), "馆藏原图 URL 不得重复占位");
check(data.sources.filter((source) => source.provider === "上海图书馆").length >= 6, "至少使用六个上海图书馆来源节点");
check(new Set(data.sources.map((source) => source.dataset)).size >= 6, "必须跨至少六类数据/文档来源");

for (const source of data.sources) {
  check(/^https:\/\//.test(source.uri), `${source.id} 必须提供 HTTPS 来源链接`);
  check(source.fields.length > 0, `${source.id} 缺少使用字段`);
  check(source.rawExcerpt.length > 20, `${source.id} 缺少可读证据摘录`);
  check(Number.isFinite(Date.parse(source.accessedAt)), `${source.id} 访问日期无效`);
}

for (const claim of data.claims) {
  check(allowedStatuses.has(claim.status), `${claim.id} 证据状态无效`);
  check(claim.sourceRefs.length > 0, `${claim.id} 必须至少引用一项来源`);
  for (const ref of claim.sourceRefs) check(sourceIds.has(ref), `${claim.id} 引用了不存在的来源 ${ref}`);
  check(claim.reasoning.length > 20, `${claim.id} 缺少推理链`);
  check(claim.coverage.length > 0, `${claim.id} 缺少证据覆盖说明`);
  check(claim.caveat.length > 0, `${claim.id} 缺少边界说明`);
}

for (const asset of data.media) {
  check(sourceIds.has(asset.sourceRef), `${asset.id} 引用了不存在的来源`);
  check(/^https:\/\/img\.library\.sh\.cn\//.test(asset.url), `${asset.id} 缺少上海图书馆官方 HTTPS 图像路径`);
}
check(!data.media.some((asset) => /金城大戏院外景|北京东路/.test(`${asset.title} ${asset.note ?? ""}`)), "主视觉板不得混入北京东路金城大戏院外景");

for (const group of data.groups) {
  check(group.items.length > 0, `${group.id} 不得为空`);
  for (const item of group.items) {
    check(claimIds.has(item.claimRef), `${item.id} 引用了不存在的判断`);
    if (item.mediaRef) check(mediaIds.has(item.mediaRef), `${item.id} 引用了不存在的媒体`);
  }
}

for (const finding of data.audit) {
  check(allowedStatuses.has(finding.status), `${finding.id} 状态无效`);
  check(claimIds.has(finding.claimRef), `${finding.id} 引用了不存在的判断`);
  check(data.scene.script[finding.line - 1]?.includes(finding.token), `${finding.id} 未命中对应剧本文本`);
  check(data.claims.find((claim) => claim.id === finding.claimRef)?.status === finding.status, `${finding.id} 与引用判断的状态不一致`);
}

const nylon = data.claims.find((claim) => claim.id === "claim-nylon");
check(nylon?.status === "anachronism", "尼龙丝袜必须判定为时代错误");
check(nylon?.text.includes("1934"), "尼龙丝袜判断必须包含目标年份");
const character = data.claims.find((claim) => claim.id === "claim-character-reference");
check(character?.status === "verify", "相邻年份人物照片不得判定为已支持");
check(character?.caveat.includes("女校") || character?.caveat.includes("学生"), "人物参考必须指出身份补证要求");
const transit = data.claims.find((claim) => claim.id === "claim-transit");
check(transit?.status === "verify", "具体交通路线不得在无站点证据时判定为已支持");
const cafe = data.claims.find((claim) => claim.id === "claim-cafe");
check(cafe?.status === "verify", "未指明咖啡馆不得因大光明候选存在而判绿");
check(cafe?.evidenceKind === "related-reference", "大光明对未指明咖啡馆只能是相关参考");
check(cafe?.coverage.includes("不覆盖剧本中的未指名场所"), "咖啡馆候选必须明确声明未覆盖的剧本事实");
const cafeAudit = data.audit.find((finding) => finding.id === "audit-cafe");
check(cafeAudit?.status === "verify" && cafeAudit?.message.includes("不能据此把该场所判绿"), "默认剧本的咖啡馆标记必须保持橙色并说明实体缺口");
const roadName = data.claims.find((claim) => claim.id === "claim-road-name");
check(roadName?.sourceRefs.includes("src-shl-road-joffre-temporal"), "霞飞路判断必须引用道路本体时间终点");
check(roadName?.sourceRefs.includes("src-shl-road-taishan-temporal"), "霞飞路判断必须引用后继泰山路名称区间");
check(roadName?.caveat.includes("口语旧称"), "正式路名判断必须披露人物口语旧称不在覆盖范围");
check(!raw.match(/(?:api[_-]?key|apikey)\s*[:=]\s*["'][A-Za-z0-9_-]{12,}/i), "数据中疑似包含 API 密钥");

if (failures.length) {
  console.error(`证据校验失败：${failures.length} 项（共 ${assertions} 项断言）`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`证据校验通过：${assertions} 项断言`);
  console.log(`来源 ${data.sources.length} 项 · 判断 ${data.claims.length} 项 · 穿帮审计 ${data.audit.length} 项`);
}

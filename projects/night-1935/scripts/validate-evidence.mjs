#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const researchDirectory = path.resolve(scriptDirectory, "../research");

const files = {
  night: path.join(researchDirectory, "night.json"),
  manifest: path.join(researchDirectory, "source-manifest.json"),
  echo: path.join(researchDirectory, "playbill-echo.json"),
  schema: path.join(researchDirectory, "evidence-schema.json")
};

const parsed = {};
const raw = {};
for (const [name, file] of Object.entries(files)) {
  raw[name] = await readFile(file, "utf8");
  parsed[name] = JSON.parse(raw[name]);
}

const { night, manifest, echo, schema } = parsed;
const failures = [];
let assertions = 0;

function check(condition, message) {
  assertions += 1;
  if (!condition) failures.push(message);
}

function unique(values) {
  return new Set(values).size === values.length;
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function checkSourceRefs(owner, refs, sourceIds) {
  check(Array.isArray(refs) && refs.length > 0, `${owner} 必须至少引用一个来源`);
  for (const ref of refs ?? []) {
    check(sourceIds.has(ref), `${owner} 引用了不存在的来源 ${ref}`);
  }
}

check(schema.$defs?.EvidenceClaim?.title === "EvidenceClaim", "JSON Schema 缺少 EvidenceClaim");
check(schema.$defs?.SourceRef?.title === "SourceRef", "JSON Schema 缺少 SourceRef");
check(schema.$defs?.MediaAsset?.title === "MediaAsset", "JSON Schema 缺少 MediaAsset");
check(schema.$defs?.RelationEdge?.title === "RelationEdge", "JSON Schema 缺少 RelationEdge");
check(schema.$defs?.NightScene?.title === "NightScene", "JSON Schema 缺少 NightScene");

check(night.schemaVersion === "1.0.0", "night.json schemaVersion 必须为1.0.0");
check(manifest.schemaVersion === "1.0.0", "source-manifest.json schemaVersion 必须为1.0.0");
check(echo.schemaVersion === "1.0.0", "playbill-echo.json schemaVersion 必须为1.0.0");

check(night.event.date === "1935-05-24", "目标日期必须为1935-05-24");
check(night.event.timezone === "Asia/Shanghai", "目标时区必须为Asia/Shanghai");
check(night.event.historicVenueName === "金城大戏院", "目标历史场馆名必须为金城大戏院");
check(night.event.presentVenueName === "黄浦剧场", "目标现名必须为黄浦剧场");
check(night.event.address === "北京东路780号", "目标地址必须为北京东路780号");
check(
  night.event.theaterUri === "http://data.library.sh.cn/entity/theater/ndyxyk107xfx2ulp",
  "黄浦剧场URI不匹配"
);
check(
  night.event.architectureUri === "http://data.library.sh.cn/entity/architecture/7j13yn6seakvfsgu",
  "黄浦剧场建筑URI不匹配"
);
check(
  night.event.movieUri === "http://data.library.sh.cn/dy/resource/movie/futcughzte0332ie",
  "《风云儿女》URI不匹配"
);
check(
  night.event.musicUri === "http://data.library.sh.cn/dy/resource/music/iq6b3tuy85q25gip",
  "《义勇军进行曲》URI不匹配"
);

const sourceIds = new Set(night.sources.map((source) => source.id));
const manifestSourceIds = new Set(manifest.sources.map((source) => source.id));
check(unique(night.sources.map((source) => source.id)), "night.json 来源ID必须唯一");
check(unique(manifest.sources.map((source) => source.id)), "source-manifest.json 来源ID必须唯一");
check(
  sourceIds.size === manifestSourceIds.size &&
    [...sourceIds].every((sourceId) => manifestSourceIds.has(sourceId)),
  "night.json与source-manifest.json来源集合不一致"
);
check(manifest.usage.sourceCount === manifest.sources.length, "来源清单计数不等于实际数组长度");
check(manifest.usage.officialSourceCount === 7, "官方来源计数必须为7");
check(manifest.usage.localProtocolCount === 1, "本地创作协议计数必须为1");
check(manifest.policy.runtimeApiKeys === false, "运行时不得使用APIKey");
check(manifest.policy.frontEndUsesGeneratedJsonOnly === true, "前端必须只读取生成JSON");

for (const source of night.sources) {
  check(source.id.startsWith("src-"), `来源ID格式错误：${source.id}`);
  check(source.provider.length > 0, `来源 ${source.id} 缺少provider`);
  check(source.uri.length > 0, `来源 ${source.id} 缺少uri`);
  check(Array.isArray(source.fields) && source.fields.length > 0, `来源 ${source.id} 缺少fields`);
  check(Number.isFinite(Date.parse(source.accessedAt)), `来源 ${source.id} accessedAt无效`);

  const manifestSource = manifest.sources.find((candidate) => candidate.id === source.id);
  check(Boolean(manifestSource), `清单缺少来源 ${source.id}`);
  if (manifestSource) {
    check(manifestSource.uri === source.uri, `来源 ${source.id} 在两个文件中的URI不一致`);
    check(
      manifestSource.accessedAt === source.accessedAt,
      `来源 ${source.id} 在两个文件中的访问时间不一致`
    );
  }
}

const requiredClaimIds = [
  "claim-premiere-event",
  "claim-theater-identity",
  "claim-theater-address",
  "claim-movie-record",
  "claim-movie-contributors",
  "claim-song-spread",
  "claim-ticket-unknown",
  "claim-playbill-not-1935"
];
const claimIds = new Set(night.claims.map((claim) => claim.id));
check(unique(night.claims.map((claim) => claim.id)), "Claim ID必须唯一");
for (const claimId of requiredClaimIds) {
  check(claimIds.has(claimId), `缺少前端约定Claim：${claimId}`);
}

const evidenceLevels = new Set(["raw", "derived", "aigc"]);
const confidenceLevels = new Set(["verified", "high", "medium", "low", "not-applicable"]);
for (const claim of night.claims) {
  check(evidenceLevels.has(claim.evidenceLevel), `${claim.id} evidenceLevel无效`);
  check(confidenceLevels.has(claim.confidence), `${claim.id} confidence无效`);
  if (claim.public) checkSourceRefs(claim.id, claim.sourceRefs, sourceIds);

  for (const evidence of claim.fieldEvidence ?? []) {
    check(claim.sourceRefs.includes(evidence.sourceRef), `${claim.id} fieldEvidence越过其sourceRefs`);
    check(
      Array.isArray(evidence.fields) && evidence.fields.length > 0,
      `${claim.id} fieldEvidence.fields为空`
    );
  }
}

const ticketClaim = night.claims.find((claim) => claim.id === "claim-ticket-unknown");
check(ticketClaim?.evidenceLevel === "derived", "票价缺失结论必须标为关联推导");
check(ticketClaim?.text.includes("官方数据未见记录"), "票价缺失必须使用约定措辞");
check(!/票价[^。]{0,12}[0-9一二三四五六七八九十百]/.test(ticketClaim?.text ?? ""), "不得补写目标票价");

const premiereClaim = night.claims.find((claim) => claim.id === "claim-premiere-event");
check(premiereClaim?.evidenceLevel === "raw", "首映事件必须标为原始史料");
check(premiereClaim?.text.includes("1935年5月24日"), "首映事件日期缺失");
check(premiereClaim?.text.includes("金城大戏院"), "首映事件场馆缺失");

const songClaim = night.claims.find((claim) => claim.id === "claim-song-spread");
check(songClaim?.text.includes("《义勇军进行曲》"), "歌曲传播结论缺少歌曲名");
check(songClaim?.sourceRefs.includes("src-theater-huangpu"), "歌曲传播结论必须引用剧场事件记录");

const playbillClaims = night.claims.filter((claim) => claim.sourceRefs.includes("src-playbill-scan"));
check(
  playbillClaims.every((claim) => claim.evidenceLevel === "derived"),
  "night.json中戏单相关结论只允许作为关联推导"
);
check(
  night.claims
    .find((claim) => claim.id === "claim-playbill-not-1935")
    ?.text.includes("1930—1949年记录为0"),
  "戏单年代零命中结论缺失"
);

const mediaIds = new Set(night.media.map((asset) => asset.id));
check(unique(night.media.map((asset) => asset.id)), "MediaAsset ID必须唯一");
for (const asset of night.media) {
  checkSourceRefs(asset.id, asset.sourceRefs, sourceIds);
  if (asset.kind === "aigc-image") {
    check(asset.disclosure === "AIGC情境重构", `${asset.id} 缺少AIGC持续标注`);
    check(asset.caption.includes("不是"), `${asset.id} 必须声明不是现场照片`);
  }
  if (asset.url.endsWith(".m3u8")) {
    check(
      asset.url.startsWith("https://img.library.sh.cn/"),
      `${asset.id} HLS必须使用上海图书馆官方地址`
    );
  }
}

const relationIds = night.relations.map((edge) => edge.id);
check(unique(relationIds), "RelationEdge ID必须唯一");
for (const edge of night.relations) {
  checkSourceRefs(edge.id, edge.sourceRefs, sourceIds);
  check(edge.from.length > 0 && edge.to.length > 0, `${edge.id} 关系端点不能为空`);
  check(edge.relation.length > 0, `${edge.id} relation不能为空`);
}

check(night.scenes.length === 5, "必须恰好有五幕");
check(
  night.scenes.map((scene) => scene.act).join(",") === "1,2,3,4,5",
  "五幕顺序必须为1,2,3,4,5"
);
check(unique(night.scenes.map((scene) => scene.id)), "NightScene ID必须唯一");
for (const scene of night.scenes) {
  check(scene.claimRefs.length > 0, `${scene.id} 必须至少关联一条Claim`);
  for (const claimRef of scene.claimRefs) {
    check(claimIds.has(claimRef), `${scene.id} 引用了不存在的Claim ${claimRef}`);
  }
  for (const mediaRef of scene.mediaRefs) {
    check(mediaIds.has(mediaRef), `${scene.id} 引用了不存在的MediaAsset ${mediaRef}`);
  }
}

check(echo.scan.listedRecords === 897, "戏单总数必须为897");
check(echo.scan.detailRequestsSucceeded === 897, "897条戏单详情必须全部核验成功");
check(echo.scan.detailRequestsFailed === 0, "戏单详情失败数必须为0");
check(echo.scan.coverage.time.present === 849, "有时间字段的戏单必须为849");
check(echo.scan.coverage.venue.present === 579, "有场馆字段的戏单必须为579");
check(echo.scan.coverage.address.present === 277, "有地址字段的戏单必须为277");
check(echo.scan.coverage.ticketMentionInNote.present === 200, "备注提及票务的戏单必须为200");
check(echo.chronology.targetHistoricalWindow.from === 1930, "目标戏单年代起点必须为1930");
check(echo.chronology.targetHistoricalWindow.to === 1949, "目标戏单年代终点必须为1949");
check(echo.chronology.targetHistoricalWindow.count === 0, "1930—1949戏单数必须为0");
check(echo.chronology.outsideTargetOrUndated === 897, "目标年代外或未定年必须为897");

for (const [field, values] of Object.entries({
  time: echo.scan.coverage.time,
  venue: echo.scan.coverage.venue,
  address: echo.scan.coverage.address
})) {
  check(values.present + values.missing === 897, `${field} 覆盖计数之和必须为897`);
  check(
    Math.abs(values.rate - values.present / 897) < 1e-10,
    `${field} 覆盖率与计数不一致`
  );
}
check(
  echo.scan.coverage.ticketMentionInNote.present +
    echo.scan.coverage.ticketMentionInNote.missingOrNotMentioned ===
    897,
  "票务备注计数之和必须为897"
);

for (const distribution of [
  echo.chronology.detailedPeriodDistribution,
  echo.genreDistribution,
  echo.venueDistribution
]) {
  check(distribution.status === "not-computed", "无精确缓存的分布必须标为not-computed");
  check(Array.isArray(distribution.items) && distribution.items.length === 0, "未复算分布不得填入推测值");
}
check(echo.historicVenueAssociation.status === "not-computed", "场馆关联未复算时必须标为not-computed");
check(
  sum(Object.values(echo.historicVenueAssociation.confidenceCounts)) === 897,
  "场馆关联置信度计数之和必须为897"
);
check(
  echo.historicVenueAssociation.confidenceCounts.notComputed === 897,
  "当前897条场馆关联必须全部标为未复算"
);
check(
  echo.displayPolicy.requiredCaveat.includes("只在结尾作为后世余响"),
  "余响墙必须包含用途边界说明"
);

const allRawText = Object.values(raw).join("\n");
check(
  !/(?:api[_-]?key|apikey)\s*[:=]\s*["'][A-Za-z0-9_-]{16,}/i.test(allRawText),
  "研究数据疑似包含APIKey"
);
check(!/真实姓名|成员姓名|team member/i.test(allRawText), "匿名数据中不得出现身份字段");
check(!/手机号|身份证号|phone number/i.test(allRawText), "匿名数据中不得出现联系方式字段");

if (failures.length > 0) {
  console.error(`证据校验失败：${failures.length}项（共${assertions}项断言）`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`证据校验通过：${assertions}项断言`);
  console.log(
    JSON.stringify(
      {
        eventDate: night.event.date,
        theaterUri: night.event.theaterUri,
        movieUri: night.event.movieUri,
        musicUri: night.event.musicUri,
        publicClaims: night.claims.filter((claim) => claim.public).length,
        sources: night.sources.length,
        mediaAssets: night.media.length,
        scenes: night.scenes.length,
        playbillsScanned: echo.scan.listedRecords,
        playbillsIn1930To1949: echo.chronology.targetHistoricalWindow.count,
        runtimeApiKeys: manifest.policy.runtimeApiKeys
      },
      null,
      2
    )
  );
}

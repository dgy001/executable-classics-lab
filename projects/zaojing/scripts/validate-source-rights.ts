import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assessCandidateReuse, assessSourceRights, buildSourceRightsRegister, SOURCE_RIGHTS_SCHEMA_VERSION } from "../src/source-rights.ts";
import type { SceneResearchData, Source } from "../src/types.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(await readFile(path.join(root, "src/data/scene-1934.json"), "utf8")) as SceneResearchData;
let assertions = 0;

function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const register = buildSourceRightsRegister(data.sources, data.media);
const explicitlyClearedSourceIds = new Set(data.sources.filter((source) => /\b(?:public[- ]domain|cc0|cc[- ]by)\b/i.test(source.rightsStatus)).map((source) => source.id));
check(register.schemaVersion === SOURCE_RIGHTS_SCHEMA_VERSION && register.schemaVersion === "1.0.0", "权利台账必须有独立结构版本");
check(register.entries.length === data.sources.length && register.counts.sourceNodes === data.sources.length, "每个当前来源必须且只能生成一条权利记录");
check(register.counts.citationReady === data.sources.length && register.counts.citationIncomplete === 0, "当前固定来源必须具备完整署名与可回查链接");
check(register.counts.licenseCleared === explicitlyClearedSourceIds.size, "只有明确标注公版或开放许可的来源才能进入许可已核状态");
check(register.counts.citationOnly + register.counts.reviewRequired + register.counts.licenseCleared === data.sources.length, "每个来源必须且只能落入引用限定、发布前核权或许可已核之一");
check([...explicitlyClearedSourceIds].every((sourceId) => register.entries.find((entry) => entry.sourceId === sourceId)?.publicationReadiness === "license-cleared"), "明确公版来源必须在权利台账中保持许可已核状态");
check(register.guardrail.includes("不等于可复制发布") && register.guardrail.includes("逐件核验"), "权利台账必须明确区分引用与原件再发布");

const filmPhoto = register.entries.find((entry) => entry.sourceId === "src-shl-film-photo");
check(filmPhoto?.materialKinds.includes("image") && filmPhoto.publicationReadiness === "review-required", "实际进入场景板的电影照片必须标记为发布前核权");
const road = register.entries.find((entry) => entry.sourceId === "src-shl-road-joffre-temporal");
check(road?.materialKinds.join(",") === "metadata" && road.publicationReadiness === "citation-only", "道路元数据应可进入引用链但不得外推原件复用权");
const docs = register.entries.find((entry) => entry.sourceId === "src-shl-api-docs");
check(docs?.materialKinds.join(",") === "metadata", "接口文档里的字段名 article.content 不得被误判为已取得全文材料");
check(register.entries.every((entry) => entry.attributionLine.includes("｜") && entry.requiredAction.length > 20), "每条来源必须生成署名行与可执行权利动作");

const imageCandidate = assessCandidateReuse({
  id: "candidate-image",
  title: "1936年电影照片",
  datasetLabel: "电影照片",
  rawFields: ["date", "imgPath"],
  uri: "https://data.library.sh.cn/entity/photo/example",
  imageUrl: "https://img.library.sh.cn/example.jpg",
});
check(imageCandidate.publicationReadiness === "review-required" && imageCandidate.materialKinds.includes("image"), "图像候选进入判读时必须同时暴露再发布核权边界");
const articleCandidate = assessCandidateReuse({
  id: "candidate-article",
  title: "1936年广告篇章",
  datasetLabel: "民国期刊篇章",
  rawFields: ["title", "article.content"],
  uri: "https://data.library.sh.cn/entity/article/example",
});
check(articleCandidate.publicationReadiness === "review-required" && articleCandidate.materialKinds.includes("fulltext"), "全文候选不得因可检索就冒充可复制发布");
const metadataCandidate = assessCandidateReuse({
  id: "candidate-road",
  title: "霞飞路",
  datasetLabel: "上海地名志道路",
  rawFields: ["foaf:name", "temporal"],
  uri: "https://data.library.sh.cn/entity/road/example",
});
check(metadataCandidate.publicationReadiness === "citation-only" && metadataCandidate.citationReadiness === "ready", "纯元数据候选应只进入可回查引用链");
const incompleteCandidate = assessCandidateReuse({
  id: "candidate-no-uri",
  title: "无链接候选",
  datasetLabel: "电影照片",
  rawFields: ["title"],
});
check(incompleteCandidate.citationReadiness === "incomplete" && incompleteCandidate.publicationReadiness === "review-required", "缺少原始链接的候选不得标成引用就绪");

const explicitlyCleared: Source = {
  ...data.sources[0]!,
  id: "source-cc-by",
  rightsStatus: "CC-BY-4.0",
};
check(assessSourceRights(explicitlyCleared).publicationReadiness === "license-cleared", "只有明确机器可读许可才允许进入许可已核状态");

console.log(`Source rights assertions passed: ${assertions}`);

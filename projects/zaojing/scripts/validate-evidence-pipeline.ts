import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildEvidencePipeline } from "../src/evidence-pipeline.ts";
import { createResearchSession } from "../src/research.ts";
import type { SceneResearchData } from "../src/types.ts";

let assertions = 0;
function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const data = JSON.parse(await readFile(path.join(projectRoot, "src", "data", "scene-1934.json"), "utf8")) as SceneResearchData;
const sourceIndex = new Map(data.sources.map((source) => [source.id, source]));
const mediaIndex = new Map(data.media.map((asset) => [asset.id, asset]));
const session = createResearchSession(data.scene.script.join("\n"), data);
const pipeline = buildEvidencePipeline(session, sourceIndex, mediaIndex);

check(pipeline.lanes.length >= session.audit.length, "pipeline must include every deterministic audit keyword");
check(new Set(pipeline.lanes.map((lane) => lane.keyword)).size === pipeline.lanes.length, "pipeline keyword atoms must be deduplicated");
check(pipeline.lanes.some((lane) => lane.status === "supported"), "pipeline must contain at least one green historical gate");
check(pipeline.lanes.some((lane) => lane.status === "verify"), "pipeline must preserve unresolved keywords as non-green gates");
check(pipeline.lanes.some((lane) => lane.status === "anachronism"), "pipeline must contain the known red anachronism gate");
check(pipeline.supported + pipeline.verify + pipeline.blocked === pipeline.lanes.length, "pipeline status counts must cover every lane exactly once");

const blocked = pipeline.lanes.find((lane) => lane.status === "anachronism");
check(Boolean(blocked) && blocked!.candidates.length === 0 && blocked!.evidenceSourceCount > 0, "red gates must stop before candidates while retaining evidence count for the judgment drawer");

const supported = pipeline.lanes.find((lane) => lane.status === "supported" && lane.candidates.length > 0);
check(Boolean(supported), "a green gate must continue into source-backed candidates");
check(supported!.candidates.every((candidate) => Boolean(candidate.url) && Boolean(candidate.excerpt)), "every source-backed candidate must expose an original URL and readable excerpt");

const unresolved = pipeline.lanes.find((lane) => lane.status === "verify");
check(Boolean(unresolved?.query), "every unresolved keyword must carry the next automatic retrieval query");
check(unresolved!.status !== "supported", "unresolved candidates must never be disguised as a green gate");

const starter = createResearchSession("1934 年冬天，一个 20 岁上海女学生放学后，从霞飞路坐车去南京路，在咖啡馆与朋友见面。", data);
const starterPipeline = buildEvidencePipeline(starter, sourceIndex, mediaIndex);
check(["霞飞路", "坐车", "咖啡馆"].every((keyword) => starterPipeline.lanes.some((lane) => lane.keyword === keyword)), "starter scene must visibly split its three explicit audit keywords");
check(starter.parsed.researchDimensions.every((dimension) => starterPipeline.lanes.some((lane) => lane.keyword === dimension) || starterPipeline.lanes.some((lane) => lane.dimension === dimension)), "starter scene must route every research dimension into the workflow");
check(starterPipeline.lanes.some((lane) => lane.candidates.some((candidate) => candidate.kind === "official-media" && Boolean(candidate.imageUrl))), "starter scene must surface curated official images inside keyword branches");

process.stdout.write(`Evidence pipeline assertions passed: ${assertions}\n`);

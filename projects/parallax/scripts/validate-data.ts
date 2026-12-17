import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { topics } from "../src/data";
import type { SourceRecord } from "../src/types";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors: string[] = [];
const sourceIds = new Set<string>();
const topicIds = new Set<string>();

function fail(message: string): void {
  errors.push(message);
}

function assertHttpUrl(value: string | undefined, label: string): void {
  if (!value) {
    fail(`${label}: missing URL`);
    return;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") fail(`${label}: URL must use HTTPS`);
  } catch {
    fail(`${label}: invalid URL`);
  }
}

function validateSource(source: SourceRecord, topicId: string, perspectiveIds: Set<string>): void {
  if (sourceIds.has(source.id)) fail(`Duplicate source id: ${source.id}`);
  sourceIds.add(source.id);
  if (source.topicId !== topicId) fail(`${source.id}: topicId mismatch`);
  if (!perspectiveIds.has(source.perspectiveId)) fail(`${source.id}: unknown perspective ${source.perspectiveId}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(source.date)) fail(`${source.id}: date must use YYYY-MM-DD`);
  if (!source.excerpt.trim()) fail(`${source.id}: excerpt is empty`);
  if (!source.verification.trim()) fail(`${source.id}: verification note is empty`);

  if (source.transcriptUrl?.includes("Special:PermanentLink")) {
    if (!source.revisionId) fail(`${source.id}: permanent transcript must preserve revisionId`);
    const urlRevision = Number(source.transcriptUrl.split("/").at(-1));
    if (urlRevision !== source.revisionId) fail(`${source.id}: transcript URL and revisionId disagree`);
  }

  if (source.evidenceLevel === "issue-located") {
    assertHttpUrl(source.transcriptUrl, `${source.id} transcript`);
    assertHttpUrl(source.originalUrl, `${source.id} original`);
  }
  if (source.evidenceLevel === "fixed-transcript") {
    assertHttpUrl(source.transcriptUrl, `${source.id} transcript`);
  }
  if (source.evidenceLevel === "index-only") {
    if (!source.recordId) fail(`${source.id}: index-only source must preserve recordId`);
    if (source.originalUrl || source.transcriptUrl) fail(`${source.id}: index-only source cannot claim original/transcript URL`);
    if (!source.verification.includes("原报页未核验")) fail(`${source.id}: index-only boundary is not explicit`);
  }
}

for (const topic of topics) {
  if (topicIds.has(topic.id)) fail(`Duplicate topic id: ${topic.id}`);
  topicIds.add(topic.id);
  const perspectiveIds = new Set(topic.perspectives.map((perspective) => perspective.id));
  const localSourceIds = new Set(topic.sources.map((source) => source.id));
  const maxSourceDate = [...topic.sources].sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.date;
  const maxMilestone = topic.milestones.at(-1)?.at;

  if (topic.processedCount !== topic.sources.length) fail(`${topic.id}: processedCount must equal frozen source count`);
  if (!maxSourceDate || !maxMilestone || maxMilestone < maxSourceDate) fail(`${topic.id}: final milestone does not cover all sources`);
  if (topic.milestones.some((milestone, index) => index > 0 && milestone.at < topic.milestones[index - 1].at)) {
    fail(`${topic.id}: milestones are not sorted`);
  }

  for (const perspective of topic.perspectives) {
    for (const id of perspective.sourceIds) {
      if (!localSourceIds.has(id)) fail(`${topic.id}/${perspective.id}: unknown source ${id}`);
      const source = topic.sources.find((item) => item.id === id);
      if (source && source.perspectiveId !== perspective.id) fail(`${id}: perspective source list mismatch`);
    }
  }

  for (const source of topic.sources) validateSource(source, topic.id, perspectiveIds);
  for (const claim of [...topic.sharedFacts, ...topic.differences]) {
    if (claim.evidenceIds.length === 0) fail(`${topic.id}: claim without evidence`);
    for (const id of claim.evidenceIds) if (!localSourceIds.has(id)) fail(`${topic.id}: claim references unknown source ${id}`);
  }
  for (const row of topic.comparisonRows) {
    for (const id of row.evidenceIds) if (!localSourceIds.has(id)) fail(`${topic.id}/${row.label}: unknown evidence ${id}`);
  }
}

if (errors.length > 0) {
  console.error(`PARALLAX data validation failed (${errors.length}):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const sources = topics.flatMap((topic) => topic.sources);
const manifestCore = {
  schema_version: "1.0.0",
  frozen_at: "2026-08-24",
  claim_boundary: "原刊定位、固定转录、索引候选是三个不同证据等级；索引题名不得被解释为正文观点。",
  topic_count: topics.length,
  source_count: sources.length,
  evidence_counts: {
    issue_located: sources.filter((source) => source.evidenceLevel === "issue-located").length,
    fixed_transcript: sources.filter((source) => source.evidenceLevel === "fixed-transcript").length,
    index_only: sources.filter((source) => source.evidenceLevel === "index-only").length,
  },
  providers: [
    "全国报刊索引编辑部 / 上海图书馆（题名与书目元数据）",
    "中文维基文库（固定修订文本见证与部分原刊页）",
    "University of Chicago ARTFL（民国期刊永久入口）",
  ],
  sources: sources.map((source) => ({
    id: source.id,
    topic_id: source.topicId,
    title: source.title,
    publication: source.publication,
    author: source.author,
    date: source.date,
    issue: source.issue,
    evidence_level: source.evidenceLevel,
    record_id: source.recordId ?? null,
    revision_id: source.revisionId ?? null,
    transcript_url: source.transcriptUrl ?? null,
    original_url: source.originalUrl ?? null,
    excerpt_sha256: createHash("sha256").update(source.excerpt, "utf8").digest("hex"),
    verification: source.verification,
  })),
};
const serialized = `${JSON.stringify(manifestCore, null, 2)}\n`;
const output = resolve(projectRoot, "public/data/source-manifest.json");
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, serialized, "utf8");
console.log(`PARALLAX data valid: ${topics.length} topics, ${sources.length} sources.`);

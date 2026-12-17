import assert from "node:assert/strict";
import { expandHistoricalResearch } from "../server/research-expansion.ts";
import { retrieveAudit } from "../server/retrieval.ts";

let assertions = 0;
function check(condition: unknown, message: string): asserts condition {
  assertions += 1;
  assert.ok(condition, message);
}

const text = "1934 年冬天，一个 20 岁上海女学生放学后，从霞飞路坐车去南京路，在咖啡馆与朋友见面。";
const base = await retrieveAudit({ text, executionPolicy: "verified-local-only" });
const originalStatuses = new Map(base.localSession.claims.map((claim) => [claim.id, claim.status]));
let publicFetches = 0;
const publicFetch: typeof fetch = async (input) => {
  publicFetches += 1;
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.origin === "https://commons.wikimedia.org") {
    const id = publicFetches;
    return new Response(JSON.stringify({ query: { pages: {
      [id]: {
        pageid: id,
        title: `File:Shanghai historical production reference ${id}.jpg`,
        imageinfo: [{
          thumburl: `https://upload.wikimedia.org/wikipedia/commons/a/aa/shanghai-${id}.jpg`,
          descriptionurl: `https://commons.wikimedia.org/wiki/File:Shanghai-${id}.jpg`,
          extmetadata: {
            ObjectName: { value: "Shanghai 1930s production reference" },
            ImageDescription: { value: "Shanghai women fashion tram cafe advertisement street life in the 1930s" },
            DateTimeOriginal: { value: "1934" },
            LicenseShortName: { value: "Public domain" },
          },
        }],
      },
    } } }), { status: 200, headers: { "content-type": "application/json" } });
  }
  if (url.origin === "https://archive.org") {
    return new Response(JSON.stringify({ response: { docs: [{
      identifier: `shanghai-research-${publicFetches}`,
      title: "Shanghai street directory and production guide",
      description: "Shanghai women student fashion tram rickshaw transport traffic cafe restaurant directory guide advertising poster commercial magazine street map",
      date: "1934-01-01",
    }] } }), { status: 200, headers: { "content-type": "application/json" } });
  }
  throw new Error(`unexpected public provider ${url.origin}`);
};

const expansion = await expandHistoricalResearch(base, {
  executionPolicy: "live-official",
  provider: "GPT Luna proxy",
  model: "gpt-5.6-luna",
  apiStyle: "codex-cli",
  publicFetchImpl: publicFetch,
  codexRunner: async (prompt) => {
    const payloadText = prompt.match(/<research_data>\n([\s\S]*?)\n<\/research_data>/)?.[1];
    const payload = JSON.parse(payloadText ?? "{}") as { claims?: Array<{ id: string; localStatus: string; sourceIds?: string[]; officialCandidates?: Array<{ id: string }>; publicSearchCandidates?: Array<{ id: string }> }> };
    return JSON.stringify({ judgments: (payload.claims ?? []).map((claim) => {
      const sourceId = claim.sourceIds?.[0] ?? claim.officialCandidates?.[0]?.id ?? claim.publicSearchCandidates?.[0]?.id;
      return {
        claimId: claim.id,
        state: claim.localStatus === "anachronism" ? "avoid" : "adopt",
        basis: sourceId ? "evidence-and-inference" : "model-prior",
        confidence: 77,
        verdict: "给制作部门一条可执行判断。",
        action: "先按同期同类材料完成可替换版本，再锁定具体实体细节。",
        facts: sourceId ? [{ text: "输入材料提供了一条可回查线索。", sourceIds: [sourceId] }] : [],
        inferences: ["这是制作推断，不改写史料状态。"],
        alternatives: ["保留一个不写死品牌的版本"],
        missing: "仍需锁定具体店名、线路或物件型号。",
      };
    }) });
  },
});

check(expansion.mode === "ai-synthesized", "live expansion must combine public search with Luna synthesis");
check(expansion.queries.length === 5 && expansion.queries.every((query) => query.claimIds.length > 0), "starter scene must automatically search all five production zones");
check(expansion.queries.filter((query) => query.id !== "character").every((query) => !query.query.includes("女学生")), "shared character context must not collapse street, transport, cafe and visual searches into wardrobe queries");
const assignedClaimIds = expansion.queries.flatMap((query) => query.claimIds);
check(new Set(assignedClaimIds).size === assignedClaimIds.length, "each production claim must belong to exactly one public-search zone");
check(publicFetches === expansion.queries.length * 2, "each zone must search both Commons and Internet Archive without user clicks");
check(expansion.stats.candidates >= 10 && expansion.stats.withImages >= 5, "automatic expansion must add both visual and archival materials");
check(expansion.stats.judged === expansion.judgments.length && expansion.judgments.length > 0, "every target claim must receive a production judgment");
check(expansion.judgments.filter((judgment) => originalStatuses.get(judgment.claimId) === "verify").every((judgment) => judgment.state !== "adopt"), "Luna must not turn an orange historical gate into an adopted fact");
check(base.localSession.claims.every((claim) => originalStatuses.get(claim.id) === claim.status), "research expansion must not mutate historical evidence status");
check(expansion.judgments.some((judgment) => judgment.facts.some((fact) => fact.sourceIds.length > 0)), "Luna facts must preserve traceable source identifiers");

let forbiddenFetches = 0;
const localOnly = await expandHistoricalResearch(base, {
  executionPolicy: "verified-local-only",
  provider: "GPT Luna proxy",
  model: "gpt-5.6-luna",
  apiStyle: "codex-cli",
  publicFetchImpl: async () => { forbiddenFetches += 1; throw new Error("must not run"); },
  codexRunner: async () => { throw new Error("must not run"); },
});
check(localOnly.mode === "not-run-policy" && forbiddenFetches === 0, "verified-local-only policy must block public search and model calls");

process.stdout.write(`Research expansion assertions passed: ${assertions}\n`);

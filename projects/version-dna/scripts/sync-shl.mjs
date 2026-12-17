import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ENDPOINT = "https://data1.library.sh.cn/sparql/";
const GRAPH = "http://gj.library.sh.cn/graph/instance";
const INSTANCE_OF = "http://bibframe.org/vocab/instanceOf";
const BF = "http://bibframe.org/vocab/";
const DC = "http://purl.org/dc/elements/1.1/";
const SHL = "http://www.library.sh.cn/ontology/";

function argsFrom(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (!value.startsWith("--")) continue;
    const key = value.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) args[key] = true;
    else {
      args[key] = next;
      index += 1;
    }
  }
  return args;
}

function help() {
  process.stdout.write(`上海图书馆古籍目录同步器\n\n用法：\n  npm run sync:shl -- --work-uri <作品URI> [--title 周易] [--limit 50] [--output 文件.json]\n\n输出是可直接导入版本 DNA 的目录级工作包。目录记录不会被当作全文或影像。\n`);
}

async function sparql(query) {
  const url = new URL(ENDPOINT);
  url.searchParams.set("query", query);
  const response = await fetch(url, {
    headers: {
      Accept: "application/sparql-results+json",
      "User-Agent": "Mozilla/5.0 (compatible; VersionDNA/1.0; research data sync)",
    },
    redirect: "follow",
  });
  if (!response.ok) throw new Error(`SPARQL 请求失败：${response.status}`);
  return response.json();
}

function firstLiteral(node, predicate) {
  const value = node?.[predicate]?.find((item) => item.type === "literal" || item.type === "typed-literal")?.value;
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

async function fetchRecord(uri) {
  let graph;
  try {
    const response = await fetch(`${uri}.json`, {
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; VersionDNA/1.0; research data sync)" },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    graph = await response.json();
  } catch {
    const { stdout } = await execFileAsync("curl", [
      "-L", "--fail", "--silent", "--show-error", "--max-time", "30", `${uri}.json`,
    ], { maxBuffer: 10 * 1024 * 1024 });
    graph = JSON.parse(stdout);
  }
  const node = graph[uri];
  if (!node) throw new Error(`记录缺少主节点：${uri}`);
  const id = uri.split("/").pop();
  const title = firstLiteral(node, `${DC}title`) ?? firstLiteral(node, `${BF}label`) ?? "题名未载";
  const edition = firstLiteral(node, `${BF}label`) ?? firstLiteral(node, `${BF}edition`) ?? title;
  const temporal = firstLiteral(node, `${SHL}temporalValue`) ?? "年代未载";
  return {
    id,
    siglum: id.slice(0, 6).toUpperCase(),
    title,
    label: edition,
    date: { label: temporal, precision: "unknown" },
    creator: firstLiteral(node, `${DC}creator`),
    publisher: firstLiteral(node, `${DC}publisher`),
    extent: firstLiteral(node, `${BF}extent`),
    catalogUri: uri,
    sourceName: "上海图书馆古籍知识库公开 RDF",
    sourceUri: uri,
    verification: "verified",
    witnessType: "physical_edition",
    readings: {},
  };
}

async function inBatches(values, size, task) {
  const output = [];
  for (let index = 0; index < values.length; index += size) {
    output.push(...await Promise.all(values.slice(index, index + size).map(task)));
  }
  return output;
}

async function main() {
  const args = argsFrom(process.argv.slice(2));
  if (args.help || args.h) {
    help();
    return;
  }
  const workUri = String(args["work-uri"] ?? "");
  const match = /^https?:\/\/data\.library\.sh\.cn\/gj\/resource\/work\/([a-z0-9]+)$/i.exec(workUri);
  if (!match) throw new Error("--work-uri 必须是上海图书馆古籍作品稳定 URI。");
  const workId = match[1];
  const requestedLimit = Number(args.limit ?? 50);
  if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 1000) {
    throw new Error("--limit 必须是 1–1000 的整数。");
  }

  const countQuery = `SELECT (COUNT(DISTINCT ?instance) AS ?count) WHERE { GRAPH <${GRAPH}> { ?instance <${INSTANCE_OF}> ?work . FILTER(STRENDS(STR(?work), "${workId}")) } }`;
  const listQuery = `SELECT DISTINCT ?instance WHERE { GRAPH <${GRAPH}> { ?instance <${INSTANCE_OF}> ?work . FILTER(STRENDS(STR(?work), "${workId}")) } } LIMIT ${requestedLimit}`;
  const countPayload = await sparql(countQuery);
  const listPayload = await sparql(listQuery);
  const total = Number(countPayload.results?.bindings?.[0]?.count?.value ?? 0);
  const uris = (listPayload.results?.bindings ?? []).map((binding) => binding.instance?.value).filter(Boolean);
  const editions = await inBatches(uris, 6, fetchRecord);
  const title = String(args.title ?? editions[0]?.title ?? `古籍作品 ${workId}`);
  const retrievedAt = new Date().toISOString().slice(0, 10);
  const workspace = {
    schemaVersion: "1.0.0",
    id: `shl-${workId}-catalog`,
    title,
    subtitle: `目录审计 · 已同步 ${editions.length}/${total} 条`,
    description: "从上海图书馆公开 RDF 同步的版本书目工作包。需补充校勘读法或页图特征后才能推断谱系。",
    dataTier: "catalog",
    sourceLabel: "上海图书馆古籍知识库公开 RDF",
    sourceUri: workUri,
    retrievedAt,
    audit: {
      catalogInstanceCount: total,
      countVerifiedAt: retrievedAt,
      sourceEndpoint: ENDPOINT,
      sourceWorkUri: workUri,
      selectedCatalogRecords: editions.length,
      fulltextVerifiedRecords: 0,
      imageVerifiedRecords: 0,
      statement: `${total} 是作品关联目录实例数；本次同步 ${editions.length} 条。未核验全文与逐页影像。`,
    },
    loci: [],
    editions,
  };
  const output = resolve(String(args.output ?? `shl-${workId}-catalog.json`));
  await writeFile(output, `${JSON.stringify(workspace, null, 2)}\n`, "utf8");
  process.stdout.write(`已写入 ${output}\n目录实例：${total}；本次记录：${editions.length}；全文：0；页图：0\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});

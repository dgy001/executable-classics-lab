const PUBLIC_ROAD_GRAPH = "http://dmz.library.sh.cn/graph/road";
export const PUBLIC_ROAD_SPARQL_ENDPOINT = "https://data1.library.sh.cn/sparql/";
const publicRoadEntityHost = "data.library.sh.cn";
const maximumEntities = 4;

interface PublicRoadMatch {
  uri: string;
  name: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function localKey(value: string): string {
  return value.split(/[\/#:]/).at(-1)?.toLowerCase() ?? value.toLowerCase();
}

function scalarValues(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") return [String(value).trim()].filter(Boolean);
  if (Array.isArray(value)) return value.flatMap(scalarValues);
  if (!isRecord(value)) return [];
  if (typeof value["@value"] === "string" || typeof value["@value"] === "number") return [String(value["@value"]).trim()].filter(Boolean);
  if (typeof value["@id"] === "string") return [value["@id"].trim()].filter(Boolean);
  return Object.values(value).flatMap(scalarValues);
}

function valuesForKeys(value: unknown, accepted: Set<string>, depth = 0): string[] {
  if (depth > 12 || !isRecord(value) && !Array.isArray(value)) return [];
  if (Array.isArray(value)) return value.flatMap((item) => valuesForKeys(item, accepted, depth + 1));
  const results: string[] = [];
  for (const [key, child] of Object.entries(value)) {
    if (accepted.has(localKey(key))) results.push(...scalarValues(child));
    results.push(...valuesForKeys(child, accepted, depth + 1));
  }
  return [...new Set(results.filter(Boolean))];
}

function officialRoadUri(value: string): string | undefined {
  try {
    const uri = new URL(value);
    if (!(uri.protocol === "http:" || uri.protocol === "https:")) return undefined;
    if (uri.hostname !== publicRoadEntityHost || !/^\/entity\/road\/[a-z0-9]+$/i.test(uri.pathname)) return undefined;
    uri.protocol = "https:";
    uri.username = "";
    uri.password = "";
    uri.search = "";
    uri.hash = "";
    return uri.toString();
  } catch {
    return undefined;
  }
}

function entityJsonUrl(uri: string): string {
  const target = new URL(uri);
  target.searchParams.set("output", "application/ld+json");
  return target.toString();
}

function requireJsonResponse(response: Response, label: string): void {
  if (!response.ok) throw new Error(`${label}_HTTP_${response.status}`);
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("json")) throw new Error(`${label}_INVALID_CONTENT_TYPE`);
}

export function buildPublicRoadSparql(term: string): string {
  const literal = JSON.stringify(term.trim().slice(0, 80));
  return `SELECT DISTINCT ?road ?name WHERE { GRAPH <${PUBLIC_ROAD_GRAPH}> { ?road ?predicate ?name . FILTER(STR(?name) = ${literal}) } } LIMIT ${maximumEntities}`;
}

export function parsePublicRoadMatches(payload: unknown): PublicRoadMatch[] {
  if (!isRecord(payload) || !isRecord(payload.results) || !Array.isArray(payload.results.bindings)) return [];
  const seen = new Set<string>();
  const matches: PublicRoadMatch[] = [];
  for (const item of payload.results.bindings) {
    if (!isRecord(item)) continue;
    const road = isRecord(item.road) ? item.road as Record<string, unknown> : undefined;
    const name = isRecord(item.name) ? item.name as Record<string, unknown> : undefined;
    const uri = typeof road?.value === "string" ? officialRoadUri(road.value) : undefined;
    const label = typeof name?.value === "string" ? name.value.trim() : "";
    if (!uri || !label || seen.has(uri)) continue;
    seen.add(uri);
    matches.push({ uri, name: label });
    if (matches.length >= maximumEntities) break;
  }
  return matches;
}

interface RoadEntitySummary {
  uri: string;
  name?: string;
  begin?: string;
  end?: string;
  sources: string[];
  linkedUris: string[];
}

export function summarizePublicRoadEntity(payload: unknown, fallbackUri: string, fallbackName?: string): RoadEntitySummary {
  const embeddedUris = valuesForKeys(payload, new Set(["id"])).map(officialRoadUri).filter((value): value is string => Boolean(value));
  const uri = embeddedUris[0] ?? officialRoadUri(fallbackUri);
  if (!uri) throw new Error("PUBLIC_ROAD_INVALID_ENTITY_URI");
  const names = valuesForKeys(payload, new Set(["name", "preflabel", "label", "title"]))
    .filter((value) => !/^https?:\/\//i.test(value));
  const begin = valuesForKeys(payload, new Set(["begin", "start", "from"]))[0];
  const end = valuesForKeys(payload, new Set(["end", "until", "to"]))[0];
  const sources = valuesForKeys(payload, new Set(["source"]))
    .filter((value) => !/^https?:\/\//i.test(value))
    .slice(0, 8);
  const linkedUris = valuesForKeys(payload, new Set(["historyof", "sameas"]))
    .map(officialRoadUri)
    .filter((value): value is string => Boolean(value) && value !== uri)
    .slice(0, maximumEntities - 1);
  return { uri, name: names[0] ?? fallbackName, begin, end, sources, linkedUris: [...new Set(linkedUris)] };
}

function temporalLabel(entity: RoadEntitySummary): string | undefined {
  if (entity.begin && entity.end) return `${entity.begin}—${entity.end}`;
  if (entity.begin) return `${entity.begin}起`;
  if (entity.end) return `截至${entity.end}`;
  return undefined;
}

function roadRow(primary: RoadEntitySummary, related: RoadEntitySummary[]): Record<string, unknown> {
  const primaryTime = temporalLabel(primary);
  const relationText = related
    .map((entity) => `${entity.name ?? "关联道路"}${temporalLabel(entity) ? `（${temporalLabel(entity)}）` : ""}`)
    .join("；");
  const source = [...new Set([primary, ...related].flatMap((entity) => entity.sources))].join("；");
  return {
    name: primary.name ?? "道路实体",
    temporalValue: primaryTime,
    uri: primary.uri,
    description: [primaryTime ? `正式名称时间区间：${primaryTime}` : "官方道路实体未给出完整时间区间", relationText ? `关联沿革：${relationText}` : ""].filter(Boolean).join("；"),
    source: source || undefined,
    historyOf: related.map((entity) => entity.uri).join("；") || undefined,
  };
}

export async function fetchPublicRoadRows(
  term: string,
  fetchImpl: typeof fetch,
  signal: AbortSignal,
): Promise<{ data: Record<string, unknown>[] }> {
  const normalizedTerm = term.trim().slice(0, 80);
  if (!normalizedTerm) return { data: [] };
  const searchUrl = new URL(PUBLIC_ROAD_SPARQL_ENDPOINT);
  searchUrl.searchParams.set("query", buildPublicRoadSparql(normalizedTerm));
  const searchResponse = await fetchImpl(searchUrl, {
    headers: { accept: "application/sparql-results+json" },
    signal,
  });
  requireJsonResponse(searchResponse, "PUBLIC_ROAD_SEARCH");
  const matches = parsePublicRoadMatches(await searchResponse.json() as unknown);
  const rows: Record<string, unknown>[] = [];
  for (const match of matches) {
    const response = await fetchImpl(entityJsonUrl(match.uri), {
      headers: { accept: "application/ld+json, application/json" },
      signal,
    });
    requireJsonResponse(response, "PUBLIC_ROAD_ENTITY");
    const primary = summarizePublicRoadEntity(await response.json() as unknown, match.uri, match.name);
    const related: RoadEntitySummary[] = [];
    for (const linkedUri of primary.linkedUris) {
      const linkedResponse = await fetchImpl(entityJsonUrl(linkedUri), {
        headers: { accept: "application/ld+json, application/json" },
        signal,
      });
      requireJsonResponse(linkedResponse, "PUBLIC_ROAD_RELATED_ENTITY");
      related.push(summarizePublicRoadEntity(await linkedResponse.json() as unknown, linkedUri));
    }
    rows.push(roadRow(primary, related));
  }
  return { data: rows };
}

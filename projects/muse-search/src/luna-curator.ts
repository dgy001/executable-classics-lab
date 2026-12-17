import { parseQuery, type SearchResult } from "./search";

export type LunaCrop = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type LunaCuratorResult = {
  id: string;
  relevance: number;
  aesthetic: number;
  subjectPresent: boolean;
  usableDetail: boolean;
  isDuplicate: boolean;
  matchedConcepts: string[];
  subject: string;
  crop: LunaCrop;
  materialName: string;
  family: "形" | "线" | "纹" | "势" | "组" | "构";
  features: string[];
  reason: string;
};

type LunaCuratorResponse = {
  curated: boolean;
  cached?: boolean;
  model?: string;
  message?: string;
  results?: LunaCuratorResult[];
};

export async function curateWithLuna(query: string, candidates: SearchResult[], conceptLabels?: string[]) {
  const concepts = conceptLabels?.length
    ? conceptLabels
    : parseQuery(query)
        .filter((concept) => concept.kind === "subject" || concept.kind === "free")
        .map((concept) => concept.label);
  const response = await fetch("/api/luna/curate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query,
      concepts,
      candidates: candidates.slice(0, 8).map(({ artwork }) => ({
        id: String(artwork.id),
        title: artwork.title,
        dynasty: artwork.dynasty,
        medium: artwork.medium,
        image: artwork.image,
        tags: artwork.tags,
      })),
    }),
  });
  const body = await response.json() as LunaCuratorResponse;
  if (!response.ok || !body.curated || !Array.isArray(body.results)) {
    throw new Error(body.message || "Luna 暂时不可用");
  }
  return {
    cached: body.cached === true,
    model: body.model || "gpt-5.6-luna",
    results: body.results,
  };
}

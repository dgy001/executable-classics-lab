// A confirmed source already contains everything the shadow director needs.
// Live-painting role copy is optional interpretation, not a production gate.
export function shadowStoryFromSource(query: string, resolution: Record<string, unknown>, officialEvidence = "") {
  const canonicalText = String(resolution.canonicalText || "").trim();
  const source = String(resolution.work || resolution.source || "").trim();
  if (!source || canonicalText.length < 4) throw new Error("皮影需要已确认的出处与完整原文");
  return {
    query, title: String(resolution.title || query), era: String(resolution.era || ""), source,
    sourceExcerpt: canonicalText, canonicalText, officialEvidence,
    emotionalCore: "", premise: "", prologue: [] as string[], epilogue: [] as string[],
    sceneTitle: "", sceneMoment: "", sceneRationale: "", imagePrompt: "",
    roles: [] as Array<{ id: string; name: string; identity: string; intent: string; sourceAction: string; sourceActionPlain: string; choiceResult: string }>,
  };
}

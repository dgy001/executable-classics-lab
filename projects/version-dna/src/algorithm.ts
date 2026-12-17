import type {
  EdgeEvidence,
  Edition,
  InferenceResult,
  InferenceWeights,
  Locus,
  ParentCandidate,
  SourceCandidateSummary,
  SourceContributionResult,
  TreeEdge,
  UnknownPlacement,
  Workspace,
} from "./types";

export const DEFAULT_WEIGHTS: InferenceWeights = {
  rareReading: 3,
  sharedError: 4.5,
  layout: 1.2,
  chronology: 2,
  correction: 2.5,
  conflict: 0.8,
};

const layoutLabels: Record<string, string> = {
  linesPerHalfLeaf: "每半叶行数",
  charsPerLine: "每行字数",
  annotationCharsPerLine: "注文行字",
  plateFrame: "版框",
  fishTail: "鱼尾",
  elephantNose: "象鼻",
  division: "分卷结构",
  tabooChars: "避讳字组",
};

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function midpoint(edition: Edition): number | undefined {
  const { start, end } = edition.date;
  if (start !== undefined && end !== undefined) return (start + end) / 2;
  return start ?? end;
}

function chronologyAllowsParent(parent: Edition, child: Edition): boolean {
  const parentMid = midpoint(parent);
  const childMid = midpoint(child);
  return parentMid === undefined || childMid === undefined || parentMid <= childMid;
}

function comparableReadings(editions: Edition[], locusId: string): string[] {
  return editions.map((edition) => edition.readings[locusId]?.text.trim()).filter(Boolean);
}

function evidenceVerification(a: Edition, b: Edition): EdgeEvidence["verification"] {
  if (a.verification === "verified" && b.verification === "verified") return "verified";
  if (a.verification === "sample" || b.verification === "sample") return "sample";
  if (a.verification === "unverified" || b.verification === "unverified") return "unverified";
  return "derived";
}

function chronologyEvidence(parent: Edition, child: Edition, weight: number): EdgeEvidence | undefined {
  const parentMid = midpoint(parent);
  const childMid = midpoint(child);
  if (parentMid === undefined || childMid === undefined) return undefined;
  const definitelyEarlier = parent.date.end !== undefined && child.date.start !== undefined
    ? parent.date.end <= child.date.start
    : parentMid < childMid;
  const definitelyLater = parent.date.start !== undefined && child.date.end !== undefined
    ? parent.date.start > child.date.end
    : parentMid > childMid;

  if (definitelyEarlier) {
    return {
      id: `chronology:${parent.id}:${child.id}`,
      kind: "chronology",
      label: "年代方向成立",
      detail: `${parent.label}（${parent.date.label}）早于 ${child.label}（${child.date.label}）。`,
      weight,
      verification: evidenceVerification(parent, child),
      supports: true,
    };
  }
  if (definitelyLater) {
    return {
      id: `chronology:${parent.id}:${child.id}`,
      kind: "conflict",
      label: "年代方向冲突",
      detail: `${parent.label} 的年代晚于 ${child.label}，不支持当前传承方向。`,
      weight: -weight * 2,
      verification: evidenceVerification(parent, child),
      supports: false,
    };
  }
  return {
    id: `chronology:${parent.id}:${child.id}`,
    kind: "chronology",
    label: "年代区间重叠",
    detail: `两者年代区间重叠，年代只能提供弱方向约束。`,
    weight: weight * 0.2,
    verification: evidenceVerification(parent, child),
    supports: true,
  };
}

export function scoreRelationship(
  parent: Edition,
  child: Edition,
  allEditions: Edition[],
  loci: Locus[],
  weights: InferenceWeights = DEFAULT_WEIGHTS,
): ParentCandidate {
  const evidence: EdgeEvidence[] = [];
  let positive = 0;
  let comparable = 0;
  let conflicts = 0;

  for (const locus of loci) {
    const parentReading = parent.readings[locus.id];
    const childReading = child.readings[locus.id];
    if (!parentReading?.text.trim() || !childReading?.text.trim()) continue;
    comparable += 1;
    const same = parentReading.text.trim() === childReading.text.trim();
    if (same) {
      const observed = comparableReadings(allEditions, locus.id);
      const frequency = observed.filter((value) => value === parentReading.text.trim()).length;
      const rarity = observed.length > 0 ? 1 - frequency / observed.length : 0;
      const isError = locus.kind === "error" || parentReading.state === "error" || childReading.state === "error";
      const base = weights.rareReading * (0.55 + rarity);
      const itemWeight = isError ? base + weights.sharedError : base;
      positive += itemWeight;
      evidence.push({
        id: `reading:${locus.id}:${parent.id}:${child.id}`,
        kind: isError ? "shared_error" : "shared_reading",
        label: isError ? "共有特殊讹误" : "共有稀见异文",
        detail: `${locus.citation}：两本同作“${parentReading.text}”${rarity >= 0.5 ? "，在当前见本中较少见" : ""}。`,
        weight: round(itemWeight),
        locusId: locus.id,
        sourceUri: childReading.sourceUri ?? parentReading.sourceUri ?? locus.sourceUri,
        verification: parentReading.verification ?? childReading.verification ?? evidenceVerification(parent, child),
        supports: true,
      });
    } else {
      const parentErroneous = parentReading.state === "error";
      const childCorrected = childReading.state === "corrected";
      if (parentErroneous && childCorrected) {
        positive += weights.correction;
        evidence.push({
          id: `correction:${locus.id}:${parent.id}:${child.id}`,
          kind: "correction",
          label: "后出本可能改正前本",
          detail: `${locus.citation}：${parent.siglum} 作“${parentReading.text}”，${child.siglum} 改作“${childReading.text}”。`,
          weight: weights.correction,
          locusId: locus.id,
          sourceUri: childReading.sourceUri ?? parentReading.sourceUri ?? locus.sourceUri,
          verification: parentReading.verification ?? childReading.verification ?? evidenceVerification(parent, child),
          supports: true,
        });
      } else {
        conflicts += 1;
        evidence.push({
          id: `conflict:${locus.id}:${parent.id}:${child.id}`,
          kind: "conflict",
          label: "异文不一致",
          detail: `${locus.citation}：${parent.siglum} 作“${parentReading.text}”，${child.siglum} 作“${childReading.text}”。`,
          weight: -weights.conflict,
          locusId: locus.id,
          sourceUri: childReading.sourceUri ?? parentReading.sourceUri ?? locus.sourceUri,
          verification: parentReading.verification ?? childReading.verification ?? evidenceVerification(parent, child),
          supports: false,
        });
      }
    }
  }

  const parentLayout = parent.layout ?? {};
  const childLayout = child.layout ?? {};
  for (const key of Object.keys(layoutLabels) as Array<keyof typeof parentLayout>) {
    const parentValue = parentLayout[key];
    const childValue = childLayout[key];
    if (parentValue === undefined || childValue === undefined) continue;
    const parentText = Array.isArray(parentValue) ? parentValue.slice().sort().join("、") : String(parentValue);
    const childText = Array.isArray(childValue) ? childValue.slice().sort().join("、") : String(childValue);
    if (!parentText || parentText !== childText) continue;
    positive += weights.layout;
    evidence.push({
      id: `layout:${String(key)}:${parent.id}:${child.id}`,
      kind: "layout",
      label: `${layoutLabels[String(key)]}一致`,
      detail: `两本的${layoutLabels[String(key)]}均为“${parentText}”。`,
      weight: weights.layout,
      verification: evidenceVerification(parent, child),
      supports: true,
    });
  }

  const chronology = chronologyEvidence(parent, child, weights.chronology);
  if (chronology) {
    evidence.push(chronology);
    if (chronology.supports) positive += chronology.weight;
    else conflicts += Math.abs(chronology.weight) / Math.max(weights.conflict, 0.1);
  }

  const supportCount = evidence.filter((item) => item.supports).length;
  const information = comparable + supportCount + conflicts;
  const raw = information === 0 ? 0 : positive / (positive + conflicts * weights.conflict + 1);
  const coverageFactor = Math.min(1, comparable / Math.max(4, Math.min(10, loci.length)));
  const score = Math.max(0, Math.min(100, 100 * raw * (0.55 + coverageFactor * 0.45)));
  const confidence = Math.max(0, Math.min(100, score * (0.45 + Math.min(1, information / 8) * 0.55)));

  evidence.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
  return {
    parentId: parent.id,
    score: round(score),
    confidence: round(confidence),
    evidence,
  };
}

function rootRank(edition: Edition, editions: Edition[]): number {
  const date = midpoint(edition);
  const dateScore = date === undefined ? Number.MAX_SAFE_INTEGER / 2 : date;
  const coverage = Object.keys(edition.readings).length;
  const agreement = editions.reduce((total, other) => {
    if (other.id === edition.id) return total;
    return total + Object.entries(edition.readings).filter(([id, reading]) => other.readings[id]?.text === reading.text).length;
  }, 0);
  return dateScore - agreement * 0.01 - coverage * 0.001;
}

function candidateAllowed(parent: Edition, child: Edition, rootId: string): boolean {
  if (parent.id === child.id) return false;
  if (child.id === rootId) return false;
  const parentMid = midpoint(parent);
  const childMid = midpoint(child);
  if (parentMid !== undefined && childMid !== undefined && parentMid > childMid) return false;
  if (parentMid === childMid) return parent.id.localeCompare(child.id) < 0;
  return true;
}

function seedFrom(value: string): number {
  let seed = 2166136261;
  for (const character of value) {
    seed ^= character.codePointAt(0) ?? 0;
    seed = Math.imul(seed, 16777619);
  }
  return seed >>> 0;
}

function seededRandom(seed: number): () => number {
  let state = seed || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export function coverageFor(workspace: Workspace, editions = workspace.editions): InferenceResult["coverage"] {
  const comparableLociCount = workspace.loci.filter((locus) => comparableReadings(editions, locus.id).length >= 2).length;
  const comparableLocusIds = new Set(
    workspace.loci
      .filter((locus) => comparableReadings(editions, locus.id).length >= 2)
      .map((locus) => locus.id),
  );
  const evidenceBearingEditionCount = editions.filter((edition) =>
    Object.keys(edition.readings).some((locusId) => comparableLocusIds.has(locusId)),
  ).length;
  const possible = Math.max(1, editions.length * workspace.loci.length);
  const observed = editions.reduce((sum, edition) => sum + Object.keys(edition.readings).length, 0);
  return {
    editionCount: editions.length,
    evidenceBearingEditionCount,
    lociCount: workspace.loci.length,
    comparableLociCount,
    readingCoverage: round((observed / possible) * 100),
  };
}

export function analyzeSourceContributions(
  workspace: Workspace,
  targetId?: string,
  editionIds?: string[],
): SourceContributionResult {
  const editions = editionIds === undefined
    ? workspace.editions.slice()
    : workspace.editions.filter((edition) => editionIds.includes(edition.id));
  const target = targetId
    ? editions.find((edition) => edition.id === targetId)
    : editions.slice().sort((a, b) => (midpoint(b) ?? Number.NEGATIVE_INFINITY) - (midpoint(a) ?? Number.NEGATIVE_INFINITY))[0];
  if (!target) {
    return {
      targetId: "",
      secondaryCandidateIds: [],
      candidates: [],
      exclusiveLociCount: 0,
      ambiguousLociCount: 0,
      independentLociCount: 0,
      conclusion: "insufficient",
      statement: "没有可分析的目标版本。",
      warnings: ["至少需要一个目标版本和两个来源候选。"],
    };
  }

  const candidates = editions.filter((edition) => edition.id !== target.id && chronologyAllowsParent(edition, target));
  const summaries = new Map<string, SourceCandidateSummary>(candidates.map((candidate) => [candidate.id, {
    candidateId: candidate.id,
    comparableLociCount: 0,
    directMatchCount: 0,
    exclusiveMatchCount: 0,
    exclusiveShare: 0,
    evidence: [],
  }]));
  let exclusiveLociCount = 0;
  let ambiguousLociCount = 0;
  let independentLociCount = 0;

  for (const locus of workspace.loci) {
    const targetReading = target.readings[locus.id]?.text.trim();
    if (!targetReading) continue;
    const comparable = candidates.filter((candidate) => candidate.readings[locus.id]?.text.trim());
    if (comparable.length === 0) continue;
    for (const candidate of comparable) summaries.get(candidate.id)!.comparableLociCount += 1;
    const matches = comparable.filter((candidate) => candidate.readings[locus.id].text.trim() === targetReading);
    for (const candidate of matches) summaries.get(candidate.id)!.directMatchCount += 1;
    if (matches.length === 0) {
      independentLociCount += 1;
      continue;
    }
    if (matches.length > 1) {
      ambiguousLociCount += 1;
      continue;
    }
    exclusiveLociCount += 1;
    const candidate = matches[0];
    const candidateReading = candidate.readings[locus.id];
    const summary = summaries.get(candidate.id)!;
    summary.exclusiveMatchCount += 1;
    summary.evidence.push({
      locusId: locus.id,
      citation: locus.citation,
      targetText: targetReading,
      candidateId: candidate.id,
      candidateText: candidateReading.text.trim(),
      sourceUri: candidateReading.sourceUri ?? locus.sourceUri ?? candidate.sourceUri,
    });
  }

  const ranked = [...summaries.values()]
    .map((summary) => ({
      ...summary,
      exclusiveShare: exclusiveLociCount === 0 ? 0 : round((summary.exclusiveMatchCount / exclusiveLociCount) * 100),
    }))
    .sort((a, b) => b.exclusiveMatchCount - a.exclusiveMatchCount || b.directMatchCount - a.directMatchCount);
  const primary = ranked[0]?.exclusiveMatchCount ? ranked[0] : undefined;
  const secondary = ranked.filter((summary, index) => index > 0 && summary.exclusiveMatchCount > 0);
  const conclusion = !primary
    ? "insufficient" as const
    : secondary.length > 0
      ? "mixed_or_consulted" as const
      : "single_source" as const;
  const primaryEdition = primary ? candidates.find((candidate) => candidate.id === primary.candidateId) : undefined;
  const secondaryLabels = secondary.map((summary) => candidates.find((candidate) => candidate.id === summary.candidateId)?.label ?? summary.candidateId);
  const statement = !primary || !primaryEdition
    ? `${target.label} 暂无足够的来源特征位点。`
    : secondary.length === 0
      ? `${target.label} 的独占吻合全部指向 ${primaryEdition.label}；当前未检出第二来源的独占吻合。`
      : `${target.label} 以 ${primaryEdition.label} 为主来源候选，同时对 ${secondaryLabels.join("、")} 存在少量独占吻合，提示局部参校、混合传承或共同中间本的可能。`;
  const warnings: string[] = [];
  if (candidates.length < 2) warnings.push("来源构成分析至少需要两个早出或年代未定的候选版本。");
  if (exclusiveLociCount < 3) warnings.push("独占吻合少于 3 处，来源构成只能作为线索。 ");
  if (secondary.some((summary) => summary.exclusiveMatchCount === 1)) warnings.push("次级来源只有 1 处独占吻合，不能单独证明直接参校。 ");
  warnings.push("独占吻合不能排除独立改字、共同祖本或未收录中间本。 ");

  return {
    targetId: target.id,
    primaryCandidateId: primary?.candidateId,
    secondaryCandidateIds: secondary.map((summary) => summary.candidateId),
    candidates: ranked,
    exclusiveLociCount,
    ambiguousLociCount,
    independentLociCount,
    conclusion,
    statement,
    warnings: warnings.map((warning) => warning.trim()),
  };
}

function inferTreeCore(
  workspace: Workspace,
  editionIds?: string[],
  weights: InferenceWeights = DEFAULT_WEIGHTS,
): InferenceResult {
  const editions = editionIds !== undefined
    ? workspace.editions.filter((edition) => editionIds.includes(edition.id))
    : workspace.editions.slice();
  const coverage = coverageFor(workspace, editions);
  const warnings: string[] = [];
  if (editions.length < 3) warnings.push("至少需要 3 个版本才能推断谱系。");
  if (coverage.evidenceBearingEditionCount < 3) warnings.push("至少需要 3 个版本实际贡献可比校勘证据。");
  if (coverage.comparableLociCount < 3) warnings.push("至少需要 3 个在多个版本中可比较的校勘位置。");
  const inferable = warnings.length === 0;
  if (editions.length === 0) {
    return { rootId: "", edges: [], warnings, inferable: false, coverage };
  }

  const root = editions.slice().sort((a, b) => rootRank(a, editions) - rootRank(b, editions))[0];
  if (!inferable) return { rootId: root.id, edges: [], warnings, inferable, coverage };

  const orderedChildren = editions
    .filter((edition) => edition.id !== root.id)
    .sort((a, b) => rootRank(a, editions) - rootRank(b, editions));
  const attached = new Set<string>([root.id]);
  const edges: TreeEdge[] = [];

  for (const child of orderedChildren) {
    let candidates = editions
      .filter((parent) => attached.has(parent.id) && candidateAllowed(parent, child, root.id))
      .map((parent) => scoreRelationship(parent, child, editions, workspace.loci, weights))
      .sort((a, b) => b.score - a.score || b.confidence - a.confidence);
    if (candidates.length === 0) {
      candidates = [scoreRelationship(root, child, editions, workspace.loci, weights)];
    }
    const best = candidates[0];
    const secondScore = candidates[1]?.score ?? 0;
    const margin = Math.max(0, best.score - secondScore);
    edges.push({
      id: `${best.parentId}->${child.id}`,
      parentId: best.parentId,
      childId: child.id,
      score: best.score,
      confidence: round(Math.min(100, best.confidence * 0.75 + margin * 0.7)),
      evidence: best.evidence,
      alternatives: candidates.slice(1, 4),
    });
    attached.add(child.id);
  }

  return { rootId: root.id, edges, warnings, inferable, coverage };
}

export function inferTree(
  workspace: Workspace,
  editionIds?: string[],
  weights: InferenceWeights = DEFAULT_WEIGHTS,
  bootstrapReplicates = 200,
): InferenceResult {
  const result = inferTreeCore(workspace, editionIds, weights);
  const replicates = result.inferable ? Math.max(0, Math.min(500, Math.floor(bootstrapReplicates))) : 0;
  const seed = seedFrom(`${workspace.id}:${(editionIds ?? workspace.editions.map((edition) => edition.id)).join(",")}:${JSON.stringify(weights)}`);
  if (replicates === 0 || workspace.loci.length < 2) {
    return {
      ...result,
      method: {
        name: "年代约束的可解释异文距离树",
        bootstrapReplicates: 0,
        seed,
        statement: "当前支持度为启发式分值；校勘位置不足，未执行 Bootstrap 重采样。",
      },
    };
  }

  const random = seededRandom(seed);
  const counts = new Map<string, number>();
  for (let replicate = 0; replicate < replicates; replicate += 1) {
    const sampledLoci = Array.from({ length: workspace.loci.length }, () => workspace.loci[Math.floor(random() * workspace.loci.length)]);
    const sampled = inferTreeCore({ ...workspace, loci: sampledLoci }, editionIds, weights);
    for (const edge of sampled.edges) {
      const key = `${edge.parentId}->${edge.childId}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  return {
    ...result,
    edges: result.edges.map((edge) => ({
      ...edge,
      confidence: round(((counts.get(`${edge.parentId}->${edge.childId}`) ?? 0) / replicates) * 100),
      bootstrapReplicates: replicates,
      supportKind: "bootstrap",
    })),
    method: {
      name: "年代约束的可解释异文距离树 + Bootstrap",
      bootstrapReplicates: replicates,
      seed,
      statement: `边上百分比表示 ${replicates} 次校勘位置有放回重采样中该父子关系再次出现的比例，不是版本真伪概率。`,
    },
  };
}

function placeUnknownCore(
  workspace: Workspace,
  unknown: Edition,
  tree: InferenceResult,
  editionIds?: string[],
  weights: InferenceWeights = DEFAULT_WEIGHTS,
): UnknownPlacement {
  const editions = (editionIds !== undefined
    ? workspace.editions.filter((edition) => editionIds.includes(edition.id))
    : workspace.editions
  ).filter((edition) => edition.id !== unknown.id);
  if (editions.length === 0) throw new Error("当前工作区没有可比较的已知版本。");
  const candidates = editions
    .filter((parent) => chronologyAllowsParent(parent, unknown))
    .map((parent) => scoreRelationship(parent, unknown, [...editions, unknown], workspace.loci, weights))
    .sort((a, b) => b.score - a.score || b.confidence - a.confidence);

  if (candidates.length === 0) {
    const oldRoot = editions.find((edition) => edition.id === tree.rootId) ?? editions.slice().sort((a, b) => (midpoint(a) ?? Number.MAX_SAFE_INTEGER) - (midpoint(b) ?? Number.MAX_SAFE_INTEGER))[0];
    const rootRelationship = scoreRelationship(unknown, oldRoot, [...editions, unknown], workspace.loci, weights);
    return {
      edition: unknown,
      parentId: oldRoot.id,
      score: rootRelationship.score,
      confidence: rootRelationship.confidence,
      evidence: rootRelationship.evidence,
      alternatives: [],
      reparentedChildIds: [],
      placementKind: "root",
      supportKind: "heuristic",
    };
  }

  const best = candidates[0];
  const secondScore = candidates[1]?.score ?? 0;
  const margin = Math.max(0, best.score - secondScore);
  const reparentedChildIds = tree.edges
    .filter((edge) => edge.parentId === best.parentId)
    .filter((edge) => {
      const child = editions.find((edition) => edition.id === edge.childId);
      if (!child) return false;
      const unknownToChild = scoreRelationship(unknown, child, [...editions, unknown], workspace.loci, weights);
      const dateFits = chronologyAllowsParent(unknown, child);
      return dateFits && unknownToChild.score > edge.score + 5;
    })
    .map((edge) => edge.childId);

  return {
    edition: unknown,
    parentId: best.parentId,
    score: best.score,
    confidence: round(Math.min(100, best.confidence * 0.75 + margin * 0.7)),
    evidence: best.evidence,
    alternatives: candidates.slice(1, 4),
    reparentedChildIds,
    placementKind: "child",
    supportKind: "heuristic",
  };
}

export function placeUnknown(
  workspace: Workspace,
  unknown: Edition,
  tree: InferenceResult,
  editionIds?: string[],
  weights: InferenceWeights = DEFAULT_WEIGHTS,
  bootstrapReplicates = 200,
): UnknownPlacement {
  const base = placeUnknownCore(workspace, unknown, tree, editionIds, weights);
  const replicates = Math.max(0, Math.min(500, Math.floor(bootstrapReplicates)));
  if (replicates === 0 || workspace.loci.length < 2) return base;
  const seed = seedFrom(`${workspace.id}:${unknown.id}:${unknown.contentHash ?? JSON.stringify(unknown.readings)}:${JSON.stringify(weights)}`);
  const random = seededRandom(seed);
  let matches = 0;
  for (let replicate = 0; replicate < replicates; replicate += 1) {
    const sampledLoci = Array.from({ length: workspace.loci.length }, () => workspace.loci[Math.floor(random() * workspace.loci.length)]);
    const sampledWorkspace = { ...workspace, loci: sampledLoci };
    const sampledTree = inferTreeCore(sampledWorkspace, editionIds, weights);
    const placement = placeUnknownCore(sampledWorkspace, unknown, sampledTree, editionIds, weights);
    if (placement.placementKind === base.placementKind && placement.parentId === base.parentId) matches += 1;
  }
  return {
    ...base,
    confidence: round((matches / replicates) * 100),
    bootstrapReplicates: replicates,
    supportKind: "bootstrap",
  };
}

export function treeWithPlacement(tree: InferenceResult, placement: UnknownPlacement): InferenceResult {
  if (placement.placementKind === "root") {
    const insertedRoot: TreeEdge = {
      id: `${placement.edition.id}->${tree.rootId}`,
      parentId: placement.edition.id,
      childId: tree.rootId,
      score: placement.score,
      confidence: placement.confidence,
      evidence: placement.evidence,
      alternatives: placement.alternatives,
      bootstrapReplicates: placement.bootstrapReplicates,
      supportKind: placement.supportKind,
    };
    return { ...tree, rootId: placement.edition.id, edges: [insertedRoot, ...tree.edges] };
  }
  const retained = tree.edges.filter(
    (edge) => !placement.reparentedChildIds.includes(edge.childId),
  );
  const inserted: TreeEdge = {
    id: `${placement.parentId}->${placement.edition.id}`,
    parentId: placement.parentId,
    childId: placement.edition.id,
    score: placement.score,
    confidence: placement.confidence,
    evidence: placement.evidence,
    alternatives: placement.alternatives,
    bootstrapReplicates: placement.bootstrapReplicates,
    supportKind: placement.supportKind,
  };
  const reparented = tree.edges
    .filter((edge) => placement.reparentedChildIds.includes(edge.childId))
    .map((edge) => ({ ...edge, id: `${placement.edition.id}->${edge.childId}`, parentId: placement.edition.id }));
  return { ...tree, edges: [...retained, inserted, ...reparented] };
}

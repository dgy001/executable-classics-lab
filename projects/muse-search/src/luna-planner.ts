export type LunaPlan = {
  cached: boolean;
  targets: { label: string; aliases: string[] }[];
  sharedConstraints: string[];
  exclusions: string[];
};

type PlannerResponse = {
  planned?: boolean;
  cached?: boolean;
  message?: string;
  targets?: { label?: string; aliases?: string[] }[];
  sharedConstraints?: string[];
  exclusions?: string[];
};

export async function planWithLuna(query: string): Promise<LunaPlan> {
  const response = await fetch("/api/luna/plan", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const body = await response.json() as PlannerResponse;
  const targets = Array.isArray(body.targets)
    ? body.targets.flatMap((target) => {
        const label = target.label?.trim() || "";
        if (!label) return [];
        return [{
          label,
          aliases: Array.isArray(target.aliases) ? target.aliases.map((alias) => alias.trim()).filter(Boolean) : [],
        }];
      })
    : [];
  if (!response.ok || !body.planned || !targets.length) {
    throw new Error(body.message || "Luna 暂时没有完成 brief 拆解");
  }
  return {
    cached: body.cached === true,
    targets,
    sharedConstraints: Array.isArray(body.sharedConstraints) ? body.sharedConstraints : [],
    exclusions: Array.isArray(body.exclusions) ? body.exclusions : [],
  };
}

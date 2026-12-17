// These are the fields actually sent to the background image generator.
export const stageVisualFields = ["background", "midground", "foreground", "lighting", "atmosphere"] as const;

export function hasAffirmativeStagePropMention(text: string, name: string): boolean {
  if (!name || !text.includes(name)) return false;
  return text.split(/[。；;\n]/u).some((sentence) => {
    let from = 0;
    while (from < sentence.length) {
      const index = sentence.indexOf(name, from);
      if (index < 0) return false;
      const prefix = sentence.slice(Math.max(0, index - 96), index);
      const excluded = /(?:无|禁止|避免|不得|严禁|暗示|象征|隐喻|寓意|不(?:出现|摆放|设置|包含|绘制|画出|放置|置入|设有|设|放|摆|留|用|要|可)?)[^。；;\n]{0,96}$/u.test(prefix);
      // Reserving ground for a separately composited prop is not drawing it.
      // Keep this local to the comma clause: a later actual depiction must
      // still be caught even when the sentence also describes empty space.
      const clause = (sentence.slice(0, index).split(/[，,]/u).at(-1) || "")
        + sentence.slice(index).split(/[，,]/u)[0];
      const separatePlacement = /(?:供|为|给)[^，,]{0,60}(?:后续|独立|另行)[^，,]{0,60}(?:配置|摆放|放置|叠加|操纵|表演)/u.test(clause)
        || /(?:留出|预留|保留)[^，,]{0,60}(?:道具|独立)[^，,]{0,40}(?:空间|位置|区域)/u.test(clause);
      if (!excluded && !separatePlacement) return true;
      from = index + name.length;
    }
    return false;
  });
}

interface AssetPlan {
  settings: Array<{ id: string }>;
  props: Array<{ id: string; name: string; ownerRoleId: string; attachTo: string }>;
}

export function inspectStagePropConflicts(plan: AssetPlan): string[] {
  return plan.settings.flatMap((setting) => {
    const visual = setting as unknown as Record<string, unknown>;
    const text = stageVisualFields.map((key) => typeof visual[key] === "string" ? visual[key] : "").join("；");
    return plan.props.filter((prop) => hasAffirmativeStagePropMention(text, prop.name))
      .map((prop) => `场景 ${setting.id} 把独立道具“${prop.name}”画进了背景`);
  });
}

// Repair the asset table, where the conflict lives, while preserving the script.
// Only static stage objects may be merged into scenery; held objects cannot vanish.
export function applyDirectorAssetRepair<T extends AssetPlan & { outline: Array<{ propIds: string[] }> }>(
  foundation: T, repair: Pick<T, "settings" | "props">,
): { foundation: T; removedPropIds: string[] } {
  const settingIds = foundation.settings.map(({ id }) => id);
  const repairedIds = repair.settings.map(({ id }) => id);
  if (new Set(repairedIds).size !== settingIds.length || settingIds.some((id) => !repairedIds.includes(id))) throw new Error("布景修复不能增加、删除或重复场景编号");
  const oldProps = new Map(foundation.props.map((prop) => [prop.id, prop]));
  const keptIds = new Set(repair.props.map(({ id }) => id));
  if (keptIds.size !== repair.props.length || repair.props.some((prop) => !oldProps.has(prop.id))) throw new Error("布景修复不能增加或重复道具编号");
  const removed = foundation.props.filter((prop) => !keptIds.has(prop.id));
  if (removed.some((prop) => prop.ownerRoleId !== "stage" || prop.attachTo !== "stage")) throw new Error("布景修复不能删除人物手持道具");
  const removedIds = new Set(removed.map(({ id }) => id));
  return {
    foundation: { ...foundation, ...repair, outline: foundation.outline.map((scene) => ({ ...scene, propIds: scene.propIds.filter((id) => !removedIds.has(id)) })) },
    removedPropIds: [...removedIds],
  };
}

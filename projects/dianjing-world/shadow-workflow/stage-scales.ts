export const STAGE_DIRECTION_VERSION = "shared-scale-prop-release-and-contact-v2";
export interface StageScale { settingId: string; roleId: string; size: number }

export function applySharedStageScales<T extends { scenes: Array<{ settingId: string; cast: Array<{ roleId: string; size: number }> }> }>(director: T, scales: StageScale[]): T {
  const pairs = new Set(director.scenes.flatMap((scene) => scene.cast.map((actor) => `${scene.settingId}:${actor.roleId}`)));
  const values = new Map(scales.map((entry) => [`${entry.settingId}:${entry.roleId}`, entry.size]));
  if (values.size !== scales.length || values.size !== pairs.size || [...pairs].some((key) => !values.has(key))) throw new Error("角色比例表没有一一对应实际出场人物");
  if (scales.some(({ size }) => !Number.isFinite(size) || size <= 0 || size > 100)) throw new Error("角色比例超出舞台有效范围");
  return { ...director, scenes: director.scenes.map((scene) => ({ ...scene, cast: scene.cast.map((actor) => ({ ...actor, size: values.get(`${scene.settingId}:${actor.roleId}`)! })) })) };
}

export function propReleaseNeeded(prop: {id: string; name: string; attachTo: string}, phrases: Array<{propId: string; action: string}>): boolean {
  if (prop.attachTo === "stage") return false;
  return phrases.some((phrase) => phrase.propId === prop.id && phrase.action.split(/[。；;]/u).some((sentence) =>
    sentence.includes(prop.name) && /落水|落入|掉入|掉进|掉落|滑落|翻坠|坠入|脱手|扔出|投掷|抛出|放下/u.test(sentence)
    && !/没有|并未|不曾|不会|不要|不得|避免|防止/u.test(sentence),
  ));
}

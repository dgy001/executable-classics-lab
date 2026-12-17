// Presentation choices are derived from the returned cast, never a reason to
// throw away an otherwise usable story or invent another character.
export function normalizeStoryMode(output: Record<string, unknown>): boolean {
  const count = Array.isArray(output.roles) ? output.roles.length : 0;
  if (!count) return false;
  const mode = count === 1 ? "revelation"
    : count > 2 ? "perspective"
      : output.experienceMode === "revelation" ? "revelation" : "perspective";
  const changed = output.experienceMode !== mode;
  output.experienceMode = mode;
  return changed;
}

export function assertPlayableStory(output: Record<string, unknown>): void {
  const text = (value: unknown): value is string => typeof value === "string" && Boolean(value.trim());
  const lines = (value: unknown): boolean => Array.isArray(value) && value.some(text) && value.every(item => typeof item === "string");
  if (!text(output.title) || !text(output.sceneMoment) || !text(output.imagePrompt)) throw new Error("故事缺少篇名、现场内容或画面描述");
  if (!text(output.source) || /^(?:待考|整理草稿|未知出处)$/.test(output.source.trim()) || !text(output.sourceExcerpt)) throw new Error("未找到可核对的原典依据");
  if (!lines(output.prologue) || !lines(output.epilogue)) throw new Error("故事缺少前情或结尾内容");
  if (!Array.isArray(output.roles) || !output.roles.length) throw new Error("故事缺少可体验的人物");
  const roles = output.roles as Array<Record<string, unknown>>;
  if (roles.some(role => !role || typeof role !== "object" || !text(role.id) || !text(role.name))) throw new Error("人物缺少标识或名称");
  const ids = new Set(roles.map(role => role.id));
  if (ids.size !== roles.length) throw new Error("人物标识重复，无法对应互动");
  for (const role of roles) {
    if (!Array.isArray(role.known) || !role.known.every(value => typeof value === "string") || !Array.isArray(role.relations)) throw new Error("人物互动数据格式不完整");
    if (role.relations.some(relation => !relation || typeof relation !== "object" || !ids.has(relation.targetId))) throw new Error("人物关系引用了不存在的人物");
  }
}

export function validSceneDuration(value: unknown, fallback = 7000): number {
  const duration = Number(value);
  return Number.isFinite(duration) && duration > 0 ? duration : fallback;
}

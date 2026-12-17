// Migrate the two reviewed legacy casts, whose flip values described screen direction.
export function repairLegacyHumanStaging(data) {
  if (!['南辕北辙','鸿门宴'].includes(data.title)) throw new Error('Only reviewed legacy plays may use this migration');
  for (const scene of data.scenes) for (const entry of scene.cast) {
    entry.facing ??= entry.flip === 1 ? 'right' : 'left';
    entry.bottom ??= 12;
  }
  return data;
}

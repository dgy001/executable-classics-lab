type MotionPart = { id: string; parentId: string | null; legacyJoint: string; jointId?: string };

// Shared by pose-sheet rendering and browser playback. These functions remain
// self-contained because the standalone player embeds their compiled source.
export function rigPartMotionFactor(part: MotionPart, parent?: MotionPart): number {
  if (!parent || parent.legacyJoint !== part.legacyJoint) return 1;
  // A lower limb bends relative to its moving upper limb. Head decorations and
  // other pieces on the same channel inherit their parent's motion only once.
  return ["front", "rear", "tail", "ll", "rl"].includes(part.legacyJoint) ? -0.72 : 0;
}

export function resolveRigChannelBindings(parts: MotionPart[], channel: string): Array<{ partId: string; factor: number }> {
  if (channel === "root") return [];
  const byId = new Map(parts.map(part => [part.id, part]));
  const channelParts = parts.filter(part => part.legacyJoint === channel);
  if (!channelParts.length) return parts.filter(part => part.id === channel || part.jointId === channel)
    .map(part => ({ partId: part.id, factor: 1 }));
  return channelParts
    .map(part => ({ partId: part.id, factor: rigPartMotionFactor(part, part.parentId ? byId.get(part.parentId) : undefined) }));
}

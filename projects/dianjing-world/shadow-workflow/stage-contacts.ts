export interface ShadowContact {
  followerRoleId: string;
  followerAnchor: string;
  targetRoleId: string;
  targetAnchor: string;
  start: number;
  end: number;
}

export function validateSceneContacts(contacts: ShadowContact[], cast: string[], anchors: Map<string, string[]>): void {
  for (const contact of contacts) {
    if (contact.followerRoleId === contact.targetRoleId || ![contact.followerRoleId, contact.targetRoleId].every((id) => cast.includes(id))) throw new Error("接触关系必须引用本幕两个不同的真实人物");
    for (const [id, anchor] of [[contact.followerRoleId, contact.followerAnchor], [contact.targetRoleId, contact.targetAnchor]]) {
      if (!anchors.get(id)?.includes(anchor)) throw new Error(`接触关系引用不存在的身体挂点 ${id}:${anchor}`);
    }
    if (!Number.isFinite(contact.start) || !Number.isFinite(contact.end) || contact.start < 0 || contact.end > 1 || contact.start >= contact.end) throw new Error("接触关系的时间范围非法");
  }
  // Check each interval, allowing a role to change its contact later in the scene.
  const boundaries = [...new Set(contacts.flatMap(({ start, end }) => [start, end]))].sort((a, b) => a - b);
  for (let index = 1; index < boundaries.length; index += 1) {
    const at = (boundaries[index - 1] + boundaries[index]) / 2;
    const active = contacts.filter(({ start, end }) => start <= at && at < end);
    const targets = new Map<string, string>();
    for (const contact of active) {
      if (targets.has(contact.followerRoleId)) throw new Error(`人物 ${contact.followerRoleId} 同时被两处接触关系拉动`);
      targets.set(contact.followerRoleId, contact.targetRoleId);
    }
    for (const role of targets.keys()) {
      const visited = new Set<string>();
      let current: string | undefined = role;
      while (current !== undefined) {
        if (visited.has(current)) throw new Error("同时发生的接触关系形成循环");
        visited.add(current);
        current = targets.get(current);
      }
    }
  }
}

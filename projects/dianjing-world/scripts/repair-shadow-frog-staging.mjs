// Targeted migration for the completed six-scene frog play; no asset regeneration.
export function repairFrogStaging(data) {
  if (data.stagingRevision === 'frog-v43') return data;
  if (data.title !== '坎井之蛙' || data.scenes?.length !== 6 || data.scenes[1].settingId !== 'setting-inside') {
    throw new Error('This migration only applies to the six-scene 坎井之蛙 play');
  }
  for (const index of [0, 2, 5]) {
    for (const role of data.scenes[index].cast) {
      Object.assign(role, role.roleId === 'role-1'
        ? {x: 28, size: 10, flip: -1, bottom: 17}
        : {x: 76, size: 20, flip: -1, bottom: 17});
    }
  }
  for (const track of data.scenes[2].tracks.filter(track => track.joint === 'root')) {
    for (const frame of track.frames) {
      frame.transform = track.roleId === 'role-1'
        ? frame.transform.replace('translateX(-7%)', 'translateX(-20%)')
        : frame.transform.replace(/translateX\((-?[\d.]+)%\)/g, (_, x) => `translateX(${Number(x) * 1.4}%)`);
    }
  }
  for (const track of data.scenes[5].tracks.filter(track => track.roleId === 'role-1' && track.joint === 'root')) {
    for (const frame of track.frames) frame.transform = frame.transform.replace('translateX(-7%)', 'translateX(-20%)');
  }
  const inside = data.scenes[1];
  Object.assign(inside.cast[0], {x: 45, size: 11, flip: -1, bottom: -9});
  // Rest on the stone, spring, enter the water, swim, then climb onto the mud.
  const blocking = [
    [0, 0, -49, 0], [.12, 0, -49, 0], [.20, 2, -58, -8],
    [.28, 8, 0, 4], [.36, 8, 0, 0], [.43, 11, 0, 0],
    [.53, 14, 0, -2], [.63, 20, -27, 2], [.72, 20, -27, 2],
    [.80, 20, -27, 2], [.90, 25, -27, 0], [1, 25, -27, 0],
  ];
  inside.tracks.find(track => track.roleId === 'role-1' && track.joint === 'root').frames = blocking.map(([offset, x, y, rotation]) => ({
    offset, transform: `translateX(${x}%) translateY(${y}%) rotate(${rotation}deg)`, opacity: 1,
  }));
  for (const effect of inside.stageEffects) if (effect.kind === 'water') Object.assign(effect, {x: 56, y: 91});
  // These narrated-sea effects were authored as fractions; the stage uses percent.
  for (const scene of data.scenes.slice(3)) for (const effect of scene.stageEffects) {
    if (effect.x > 0 && effect.x <= 1 && effect.y > 0 && effect.y <= 1) {
      effect.x *= 100; effect.y *= 100;
    }
  }
  data.stagingRevision = 'frog-v43';
  return data;
}

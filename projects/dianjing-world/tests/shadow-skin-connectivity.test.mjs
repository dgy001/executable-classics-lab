import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { constrainSkinToRig } from '../shadow-workflow/index.ts';

const width = 100, height = 120;
const raster = async svg => sharp(Buffer.from(`<svg width="${width}" height="${height}">${svg}</svg>`)).ensureAlpha().raw().toBuffer();
const part = (id, parentId, pivot, maskSvg) => ({
  id, label: id, jointId: id, legacyJoint: id === 'torso' ? 'root' : id === 'sleeve' ? 'lf' : id,
  parentId, pivot, rotation: { min: -45, max: 45 }, zIndex: 1, maskSvg,
});

test('beard and sleeve extensions stay with their connected body parts across transparent gaps', async () => {
  const manifest = {
    schemaVersion: '1.0.0', workflowVersion: '7.0.0', templateId: 'connectivity-fixture',
    roleId: 'figure', roleName: 'figure', rigKind: 'human', canvas: { width, height },
    neutralFacing: 'screen-left', propAnchors: [], testPoses: [],
    parts: [
      part('torso', null, { x: 60, y: 70 }, '<rect x="42" y="30" width="34" height="70"/><rect x="13" y="30" width="35" height="8"/><rect x="13" y="85" width="35" height="15"/>'),
      part('head', 'torso', { x: 47, y: 32 }, '<rect x="8" y="4" width="44" height="31"/>'),
      part('sleeve', 'torso', { x: 46, y: 69 }, '<path d="M12 65H49V73H26V106H16V73H12Z"/>'),
    ],
  };
  const art = '<g fill="#123456"><rect x="8" y="2" width="44" height="18"/><rect x="42" y="18" width="10" height="22"/><rect x="12" y="17" width="6" height="40"/><rect x="42" y="30" width="34" height="72"/><rect x="12" y="65" width="37" height="8"/><rect x="12" y="65" width="14" height="45"/><rect x="65" y="0" width="21" height="5"/></g>';
  const source = await raster(art);
  const input = await sharp(source, { raw: { width, height, channels: 4 } }).png().toBuffer();
  const originalMasks = await Promise.all(manifest.parts.map(p => raster(p.maskSvg)));
  const result = await constrainSkinToRig(input, manifest);
  const masks = await Promise.all(manifest.parts.map(p => raster(p.skinMaskSvg)));
  const at = (data, x, y) => data[(y * width + x) * 4 + 3];

  assert.deepEqual(await sharp(result.bytes).ensureAlpha().raw().toBuffer(), source, 'no original colour or alpha pixel is removed');
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (at(source, x, y)) assert.ok(masks.some(mask => at(mask, x, y)), `visible pixel ${x},${y} must be assigned`);
  }
  // These pixels intersect the torso template but belong to a beard and sleeve
  // separated from the actual torso by transparent background.
  for (const [x, y, owner] of [[14, 35, 1], [15, 90, 2], [12, 105, 2], [12, 55, 1], [10, 2, 1]]) {
    assert.equal(at(masks[owner], x, y), 255, `${x},${y} follows its real body part`);
    assert.equal(at(masks[0], x, y), 0, `${x},${y} must not be stranded on the torso`);
  }
  for (const [x, y, child] of [[47, 32, 1], [46, 69, 2]]) {
    assert.ok(at(originalMasks[0], x, y) && at(originalMasks[child], x, y));
    assert.ok(at(masks[0], x, y) && at(masks[child], x, y), 'existing joint overlap survives');
  }
  const ornamentOwners = new Set();
  for (let y = 0; y < 5; y++) for (let x = 65; x < 86; x++) {
    const owners = masks.flatMap((mask, index) => at(mask, x, y) ? [index] : []);
    assert.equal(owners.length, 1, 'a detached original ornament has a single owner');
    ornamentOwners.add(owners[0]);
  }
  assert.equal(ornamentOwners.size, 1, 'an originally detached ornament is kept whole');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createPrebuiltPuppetManifest, normalizeRigMaskSvg, validatePuppetManifest, validatePuppetManifestGeometry } from '../shadow-workflow/index.ts';

const animal = () => ({
  schemaVersion: '1.0.0', workflowVersion: '7.0.0', templateId: 'gpt-5.6-sol-exceptional-tadpole',
  roleId: 'tadpole', roleName: '蝌蚪', rigKind: 'animal', canvas: { width: 1000, height: 1000 },
  neutralFacing: 'screen-left', propAnchors: [{ id: 'mouth', partId: 'head', point: { x: 400, y: 500 } }], testPoses: [],
  parts: [
    { id: 'body', label: '身体', legacyJoint: 'root', parentId: null, pivot: { x: 500, y: 500 }, rotation: { min: -10, max: 10 }, maskSvg: '<circle cx="500" cy="500" r="80"/>' },
    { id: 'head', label: '头部', legacyJoint: 'head', parentId: 'body', pivot: { x: 475, y: 500 }, rotation: { min: 0, max: 0 }, maskSvg: '<circle cx="445" cy="500" r="65"/>' },
    { id: 'tail', label: '尾部', legacyJoint: 'tail', parentId: 'body', pivot: { x: 570, y: 500 }, rotation: { min: -20, max: 20 }, maskSvg: '<ellipse cx="625" cy="500" rx="80" ry="18"/>' },
  ],
});

test('a legless animal and a fixed joint are valid without inventing legs', async () => {
  assert.equal((await validatePuppetManifestGeometry(animal())).passed, true);
});

test('a small real part is judged by its connection, not a canvas-area quota', async () => {
  const manifest = animal();
  manifest.parts[2].maskSvg = '<circle cx="570" cy="500" r="10"/>';
  assert.equal((await validatePuppetManifestGeometry(manifest)).passed, true);
  manifest.parts[2].maskSvg = '<circle cx="850" cy="500" r="10"/>';
  assert.equal((await validatePuppetManifestGeometry(manifest)).passed, false);
  manifest.parts[2].maskSvg = '<path d="M0 0"/>';
  assert.equal((await validatePuppetManifestGeometry(manifest)).passed, false);
});

test('normalizes an exact-canvas SVG wrapper while preserving geometry', () => {
  const canvas = { width: 1000, height: 1000 }, shape = '<circle cx="500" cy="500" r="80"/>';
  assert.equal(normalizeRigMaskSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">${shape}</svg>`, canvas), shape);
  for (const attrs of ['viewBox="0 0 100 100"', 'viewBox="0 0 1000 1000" onload="alert(1)"', 'viewBox="0 0 1000 1000" transform="scale(2)"']) {
    assert.match(normalizeRigMaskSvg(`<svg ${attrs}>${shape}</svg>`, canvas), /^<svg/);
  }
  const manifest = animal();
  manifest.parts[0].maskSvg = normalizeRigMaskSvg(`<svg viewBox="0 0 1000 1000">${shape}<script>alert(1)</script></svg>`, canvas);
  assert.equal(validatePuppetManifest(manifest).passed, false);
});

test('missing heads and broken parent links remain errors', () => {
  const manifest = createPrebuiltPuppetManifest({ id: 'person', name: 'person', rig: 'human' });
  manifest.parts = manifest.parts.filter(p => p.legacyJoint !== 'head');
  assert.equal(validatePuppetManifest(manifest).passed, false);
  const broken = animal(); broken.parts[2].parentId = 'missing';
  assert.equal(validatePuppetManifest(broken).passed, false);
});

test('a headless species need not invent a head or mouth to pass the rig contract', async () => {
  const manifest = animal();
  manifest.roleName = '蚌';
  manifest.parts = [manifest.parts[0]];
  manifest.propAnchors = [];
  assert.equal((await validatePuppetManifestGeometry(manifest)).passed, true);
});

test('existing human and animal rigs still satisfy the shared geometry checks', async () => {
  for (const rig of ['human', 'warrior', 'elder', 'woman', 'child', 'rabbit', 'tiger', 'dragon']) {
    const manifest = createPrebuiltPuppetManifest({ id: rig, name: rig, rig });
    const audit = await validatePuppetManifestGeometry(manifest);
    assert.deepEqual(audit.issues, [], rig);
  }
});

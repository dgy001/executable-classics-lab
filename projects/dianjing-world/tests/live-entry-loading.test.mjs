import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { loadDecodedImage } from '../src/image-loader.ts';

function images(t, decode = () => Promise.resolve()) {
  const original = globalThis.Image, created = [];
  globalThis.Image = class {
    onload = null; onerror = null; naturalWidth = 1536; naturalHeight = 864;
    constructor() { created.push(this); }
    set src(value) { this.url = value; }
    removeAttribute(name) { if (name === 'src') this.url = ''; }
    decode = decode;
  };
  t.after(() => { if (original === undefined) delete globalThis.Image; else globalThis.Image = original; });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  return created;
}

test('a network request that never finishes times out and releases its image', async t => {
  const created = images(t);
  const promise = loadDecodedImage('/unfinished.png', { timeoutMs: 15000 });
  const rejected = assert.rejects(promise, /加载超时/);
  t.mock.timers.tick(15000);
  await rejected;
  assert.equal(created[0].url, '');
  assert.equal(created[0].onload, null);
});

test('a stalled decoder also times out after the network has completed', async t => {
  const created = images(t, () => new Promise(() => {}));
  const promise = loadDecodedImage('/loaded-but-stalled.png', { timeoutMs: 15000 });
  const rejected = assert.rejects(promise, /加载超时/);
  created[0].onload();
  t.mock.timers.tick(15000);
  await rejected;
});

test('changing work cancels a pending image without waiting for a browser load event', async t => {
  const created = images(t), controller = new AbortController();
  const promise = loadDecodedImage('/old-work.png', { signal: controller.signal });
  const rejected = assert.rejects(promise, { name: 'AbortError' });
  controller.abort();
  await rejected;
  assert.equal(created[0].url, '');
  assert.equal(created[0].onerror, null);
});

test('a loaded image remains usable when explicit decoding is unsupported or rejected', async t => {
  const created = images(t, () => Promise.reject(Error('decode unavailable')));
  const promise = loadDecodedImage('/existing-work.png');
  await created[0].onload();
  assert.equal(await promise, created[0]);
  t.mock.timers.tick(15000);
  assert.equal(created[0].url, '/existing-work.png');
});

const main = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
const source = main.slice(main.indexOf('const playbackImageCache ='), main.indexOf('async function warmPlaybackImages('));
function warmup() {
  const requests = [];
  let active = 0, maxActive = 0;
  const scope = {
    proofAssetUrl: x => x,
    loadDecodedImage: url => new Promise((resolve, reject) => {
      active++; maxActive = Math.max(maxActive, active);
      requests.push({ url, resolve: image => { active--; resolve(image); }, reject: error => { active--; reject(error); } });
    }),
    window: { setTimeout: fn => setTimeout(fn, 0) },
  };
  const code = ts.transpileModule(source + '\n({ warm: warmPlaybackImage, once: warmPlaybackImageOnce, retained: () => playbackDecodedBytes });', { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  return { api: runInNewContext(code, scope), requests, maxActive: () => maxActive };
}
const frame = { naturalWidth: 3072, naturalHeight: 2048 };
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

test('simultaneous shadow and pixel warmups decode at most two images and retain at most 32 MiB', async () => {
  const env = warmup(), tasks = Array.from({ length: 5 }, (_, i) => env.api.warm('/frame-' + i + '.png'));
  assert.equal(env.requests.length, 2);
  for (let i = 0; i < 5; i++) {
    env.requests[i].resolve(frame);
    await flush();
    assert.ok(env.api.retained() <= 32 * 1024 * 1024);
  }
  await Promise.all(tasks);
  assert.equal(env.maxActive(), 2);
  await env.api.warm('/frame-0.png');
  assert.equal(env.requests.length, 5, 'evicting a decoded frame must not repeatedly preload it on progress updates');
});

test('one failed image frees its slot so other completed works can finish warming', async () => {
  const env = warmup();
  const first = env.api.once('/failed.png'), second = env.api.once('/second.png'), third = env.api.once('/third.png');
  const rejected = assert.rejects(first, /timeout/);
  env.requests[0].reject(Error('timeout'));
  await rejected; await flush();
  assert.equal(env.requests[2].url, '/third.png');
  env.requests[1].resolve(frame); env.requests[2].resolve(frame);
  await Promise.all([second, third]);
  assert.equal(env.maxActive(), 2);
});

function transition() {
  const timers = new Map(), classes = new Set(), nodes = [];
  let now = 0, id = 0;
  const element = () => ({ className: '', classList: { add() {} }, setAttribute() {}, getBoundingClientRect() {}, addEventListener() {}, removeEventListener() {}, remove() { this.removed = true; } });
  const scope = {
    app: element(),
    experienceTransitioning: false,
    document: { documentElement: { classList: { add: (...names) => names.forEach(n => classes.add(n)), remove: (...names) => names.forEach(n => classes.delete(n)) } }, createElement: element, querySelectorAll: () => nodes.filter(n => !n.removed), body: { append: n => nodes.push(n), appendChild: n => nodes.push(n) } },
    requestAnimationFrame() {},
  };
  scope.window = { addEventListener() {}, matchMedia: () => ({ matches: false }), setTimeout: (fn, ms) => { timers.set(++id, { fn, due: now + ms }); return id; }, clearTimeout: id => timers.delete(id) };
  const skip = main.slice(main.indexOf('function appendTransitionSkip('), main.indexOf('function beginWithPageTransition('));
  const functions = main.slice(main.indexOf('function waitForAnimation('), main.indexOf('function chooseExperience('));
  const code = ts.transpileModule(skip + functions + '\n({ enter: transitionIntoExperience, busy: () => experienceTransitioning });', { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const api = runInNewContext(code, scope);
  return { api, classes, nodes, advance(ms) { const end = now + ms; while (true) { const next = [...timers].sort((a,b) => a[1].due-b[1].due)[0]; if (!next || next[1].due > end) break; now = next[1].due; timers.delete(next[0]); next[1].fn(); } now = end; } };
}

test('live entry reaches the prologue and releases its curtain even with no RAF or animation events', () => {
  const env = transition(); let entered = 0;
  env.api.enter('single', () => entered++);
  env.advance(3600);
  assert.equal(entered, 1);
  env.advance(1600);
  assert.equal(env.api.busy(), false);
  assert.equal(env.classes.size, 0);
  assert.ok(env.nodes.every(n => n.removed));
});

test('a rendering exception during entry cannot strand the user behind the curtain', () => {
  const env = transition();
  env.api.enter('single', () => { throw Error('broken work'); });
  assert.throws(() => env.advance(3600), /broken work/);
  assert.equal(env.api.busy(), false);
  assert.equal(env.classes.size, 0);
  assert.ok(env.nodes.every(n => n.removed));
});

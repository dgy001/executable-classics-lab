import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { injectShadowPageRecovery } from '../shadow-workflow/page-recovery.ts';

function environment() {
  const nodes = new Map(), timers = new Map(), listeners = new Map(), classes = new Set();
  let now = 0, nextId = 0;
  const root = { dataset: {}, classList: { add: (...names) => names.forEach(n => classes.add(n)), remove: (...names) => names.forEach(n => classes.delete(n)), contains: n => classes.has(n) } };
  for (const id of ['dianjing-player-recovery', 'dianjing-player-recovery-title', 'dianjing-player-recovery-return', 'dianjing-return', 'dianjing-startup', 'dianjing-startup-message', 'dianjing-startup-retry', 'app']) nodes.set(id, { hidden: true, isConnected: true, textContent: '', href: 'https://example.test/dianjing-live/?returningFrom=shadow&realmDone=shadow', querySelector: () => nodes.get('heading') });
  nodes.set('heading', { textContent: '' });
  const scope = {
    document: { documentElement: root, getElementById: id => nodes.get(id) },
    location: { search: '?returningFrom=shadow&realmDone=shadow' }, URLSearchParams,
    requestAnimationFrame() { /* Intentionally never delivers a frame. */ },
    setTimeout(fn, ms) { const id = ++nextId; timers.set(id, { fn, due: now + ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    addEventListener(name, fn) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); },
    MutationObserver: class { observe() {} disconnect() {} },
  };
  scope.window = scope;
  return {
    root, nodes, classes, scope,
    fire(name, event = {}) { for (const fn of listeners.get(name) || []) fn(event); },
    advance(ms) { const end = now + ms; while (true) { const next = [...timers].sort((a,b) => a[1].due-b[1].due)[0]; if (!next || next[1].due > end) break; now = next[1].due; timers.delete(next[0]); next[1].fn(); } now = end; },
  };
}
function runScript(env, html, id) {
  const script = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`))?.[1];
  assert.ok(script, id);
  runInNewContext(script, env.scope);
}
const player = injectShadowPageRecovery('<html><head></head><body><main>Existing work</main></body></html>');

test('a missing player script reveals real retry and return links without animation callbacks', () => {
  const env = environment(); env.classes.add('dianjing-revealing');
  runScript(env, player, 'dianjing-player-recovery-script');
  env.advance(12000);
  assert.equal(env.classes.has('dianjing-revealing'), false);
  assert.equal(env.nodes.get('dianjing-player-recovery').hidden, false);
  assert.match(env.nodes.get('dianjing-player-recovery-return').href, /realmDone=shadow/);
});

test('resource failure is immediate; a late successful load removes recovery and reveals the stage', () => {
  const env = environment(); runScript(env, player, 'dianjing-player-recovery-script');
  env.fire('error', { target: { tagName: 'IMG', src: '/background.webp' } });
  assert.equal(env.nodes.get('dianjing-player-recovery').hidden, true);
  env.fire('error', { target: { tagName: 'SCRIPT', src: 'https://example.test/script.js?v=1' } });
  assert.equal(env.nodes.get('dianjing-player-recovery').hidden, false);
  env.root.dataset.playbackAssetsReady = '1'; env.fire('dianjing:playback-ready'); env.advance(12000);
  assert.equal(env.nodes.get('dianjing-player-recovery').hidden, true);
  assert.equal(env.classes.has('dianjing-revealing'), false);
  env.fire('error', { filename: 'https://example.test/script.js?v=1' });
  assert.equal(env.nodes.get('dianjing-player-recovery-title').textContent, '播放暂时中断');
});

test('homepage white curtain expires even when RAF never runs, and failed boot stays recoverable', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const env = environment(); runScript(env, html, 'dianjing-critical-arrival'); runScript(env, html, 'dianjing-boot-recovery');
  assert.equal(env.classes.has('dianjing-hub-arriving'), true);
  env.advance(5000); assert.equal(env.classes.has('dianjing-hub-arriving'), false);
  env.advance(7000); assert.equal(env.nodes.get('dianjing-startup-retry').hidden, false);
  assert.equal(env.nodes.get('heading').textContent, '页面暂时没能打开');
});

test('successful homepage boot is not replaced by a timeout or unrelated later error', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const env = environment(); runScript(env, html, 'dianjing-boot-recovery');
  env.nodes.get('dianjing-startup').isConnected = false;
  env.advance(12000); env.fire('error');
  assert.equal(env.nodes.get('dianjing-startup-retry').hidden, true);
});

test('upgrading an existing player preserves its work and does not duplicate recovery UI', () => {
  assert.equal(injectShadowPageRecovery(player), player);
  assert.match(player, /<main>Existing work<\/main>/);
});

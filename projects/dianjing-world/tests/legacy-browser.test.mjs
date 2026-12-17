import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { timeoutSignal } from '../src/timeout-signal.ts';

test('a browser without AbortSignal.timeout can start a request and cancel it at its deadline', async t => {
  const descriptor = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout');
  Object.defineProperty(AbortSignal, 'timeout', { value: undefined, configurable: true });
  t.after(() => Object.defineProperty(AbortSignal, 'timeout', descriptor));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const signal = timeoutSignal(5000);
  const request = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  const rejected = assert.rejects(request, { name: 'TimeoutError' });
  t.mock.timers.tick(4999);
  assert.equal(signal.aborted, false);
  t.mock.timers.tick(1);
  await rejected;
});

test('modern browsers retain their native timeout behavior', t => {
  const descriptor = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout');
  const expected = new AbortController().signal;
  Object.defineProperty(AbortSignal, 'timeout', { value: t.mock.fn(ms => { assert.equal(ms, 8000); return expected; }), configurable: true });
  t.after(() => Object.defineProperty(AbortSignal, 'timeout', descriptor));
  assert.equal(timeoutSignal(8000), expected);
  assert.equal(AbortSignal.timeout.mock.calls.length, 1);
});

test('discarding unsupported small viewport heights retains every screen height and scroll bound', async () => {
  for (const name of ['style.css', 'realm-portals.css', 'product-ux.css']) {
    const css = await readFile(new URL('../src/' + name, import.meta.url), 'utf8');
    for (const match of css.matchAll(/((?:min-|max-)?height)\s*:\s*([^;{}]*svh[^;{}]*);/g)) {
      const before = css.slice(0, match.index).trimEnd();
      const fallback = match[1] + ': ' + match[2].replaceAll('svh', 'vh') + ';';
      assert.ok(before.endsWith(fallback), name + ': unsupported ' + match[0] + ' would remove its layout bound');
    }
  }
});

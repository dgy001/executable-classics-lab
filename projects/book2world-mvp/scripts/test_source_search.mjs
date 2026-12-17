import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fetchChatCompletion } from '../lib/chat-transport.mjs';
import { assertGroundedCompilation } from '../lib/source-grounding.mjs';

const resolution = { inputKind: 'clue', title: '季方巧答', work: '《世说新语·德行》', confidence: 'high',
  canonicalText: '客有问陈季方：“足下家君太丘，有何功德，而荷天下重名？”季方曰：“吾家君譬如桂树生泰山之阿，上有万仞之高，下有不测之深。”',
  sourceUrl: 'https://ctext.org/shishuo-xinyu/de-xing/zh', sourceTitle: '世说新语·德行' };
const output = [{ type: 'web_search_call', status: 'completed', action: { type: 'search', sources: [{ url: resolution.sourceUrl }] } },
  { type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ resolution }) }] }];

test('hosted search uses Responses and preserves source evidence; ordinary chat stays unchanged', async () => {
  const calls = [];
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    calls.push({ path: request.url, body: JSON.parse(body) });
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    const data = request.url === '/responses'
      ? { type: 'response.completed', response: { id: 'fixture', output } }
      : { choices: [{ delta: { content: 'ordinary answer' }, finish_reason: 'stop' }] };
    response.end('data: ' + JSON.stringify(data) + '\n\n');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/chat/completions`;
  const request = { model: 'gpt-6-luna', messages: [{ role: 'user', content: 'test' }], reasoning_effort: 'low' };
  try {
    const searched = await fetchChatCompletion(url, { method: 'POST', body: JSON.stringify({ ...request,
      tools: [{ type: 'web_search' }], tool_choice: 'required', include: ['web_search_call.action.sources'] }) });
    const payload = await searched.json();
    assert.deepEqual(payload.output, output);
    assert.equal(JSON.parse(payload.choices[0].message.content).resolution.work, resolution.work);
    assert.equal(calls[0].path, '/responses');
    assert.equal(calls[0].body.tool_choice, 'required');
    assert.deepEqual(calls[0].body.include, ['web_search_call.action.sources']);
    const ordinary = await fetchChatCompletion(url, { method: 'POST', body: JSON.stringify(request) });
    assert.equal((await ordinary.json()).choices[0].message.content, 'ordinary answer');
    assert.equal(calls[1].path, '/chat/completions');
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
});

const source = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
const resolverCode = source.slice(source.indexOf('async function resolveSourceOnly('), source.indexOf('async function resolveAndCompile('));
function fixture(responseOutput = output, reply = resolution) {
  const oldKey = createHash('sha256').update('stream-compiler-v1\0季方巧答').digest('hex');
  const files = new Map([[join('/runs', 'source-resolutions', oldKey + '.json'), JSON.stringify({ resolution: { ...resolution, title: 'wrong cached result' } })]]);
  const calls = [];
  const env = { BOOK2WORLD_TEXT_MODEL: 'downstream-model' };
  const resolve = runInNewContext(resolverCode + '\nresolveSourceOnly', { createHash, join, AbortSignal, URL, process: { env },
    runRoot: '/runs', sourceResolutionInFlight: new Map(), console: { warn() {} },
    normalizeResolution: value => value, parseJsonReply: JSON.parse, assertGroundedCompilation, isTransientTextFailure: () => false,
    fs: { readFile: async path => { if (!files.has(path)) throw Error('ENOENT'); return files.get(path); }, mkdir: async () => {} },
    writeJsonFile: async (path, data) => files.set(path, JSON.stringify(data)),
    fetchCompilerCompletion: async (url, init) => { calls.push(JSON.parse(init.body)); return Response.json({ output: responseOutput,
      choices: [{ message: { content: JSON.stringify({ resolution: reply }) } }] }); },
  });
  return { resolve, files, calls, env };
}

test('new recognition bypasses legacy results, caches valid searches and separates models', async () => {
  const run = fixture();
  assert.equal((await run.resolve('季方巧答', 'fixture')).title, '季方巧答');
  assert.equal(run.calls[0].model, 'gpt-6.1-sol');
  await run.resolve('季方巧答', 'fixture');
  assert.equal(run.calls.length, 1);
  run.env.BOOK2WORLD_SOURCE_MODEL = 'another-model';
  await run.resolve('季方巧答', 'fixture');
  assert.equal(run.calls.length, 2);
  assert.equal(run.calls[1].model, 'another-model');
  assert.ok([...run.files.values()].some(value => value.includes('wrong cached result')));
});

test('missing searches fail; invented URLs are replaced by observed evidence, never displayed', async () => {
  await assert.rejects(fixture([], resolution).resolve('季方巧答', 'fixture'), /可核对的原文来源/);
  const actual = await fixture(output, { ...resolution, sourceUrl: 'https://invented.example/text' }).resolve('季方巧答', 'fixture');
  assert.equal(actual.sourceUrl, resolution.sourceUrl);
  assert.equal(actual.sourceTitle, '本次检索参考');
  await assert.rejects(fixture(output, { ...resolution, confidence: 'low' }).resolve('季方巧答', 'fixture'), /没有找到可靠/);
});

test('Chinese URLs may use equivalent percent encoding and section anchors', async () => {
  const sourceUrl = 'https://zh.wikisource.org/wiki/世說新語/德行#第七則';
  const evidence = [{ type: 'web_search_call', status: 'completed', action: { sources: [{ url: 'https://zh.wikisource.org/wiki/%E4%B8%96%E8%AA%AA%E6%96%B0%E8%AA%9E/%E5%BE%B7%E8%A1%8C' }] } }];
  assert.equal((await fixture(evidence, { ...resolution, sourceUrl }).resolve('季方巧答', 'fixture')).sourceUrl, evidence[0].action.sources[0].url);
});

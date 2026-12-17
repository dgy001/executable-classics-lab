import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../vite.config.ts', import.meta.url), 'utf8');
const parsed = ts.createSourceFile('vite.config.ts', source, ts.ScriptTarget.Latest, true);
const declaration = parsed.statements.find(statement =>
  ts.isFunctionDeclaration(statement) && statement.name?.text === 'beginPersistentDeliveryJob');
assert.ok(declaration, 'test the actual persistent delivery entry point');
const executable = ts.transpileModule(declaration.getText(parsed), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
}).outputText;

const namespace = 'complete-shadow-workflow-v2';
const identity = { text: '鸿门宴', workflow: '2.0.0' };
const jobId = (scope, input) => createHash('sha256')
  .update(`${scope}:${JSON.stringify(input)}`).digest('hex').slice(0, 24);
const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const flushBackground = () => new Promise(resolve => setImmediate(resolve));

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

function harness(initial) {
  let persisted = clone(initial);
  let readCount = 0;
  const writes = [];
  const begin = vm.runInNewContext(`${executable}\nbeginPersistentDeliveryJob`, {
    Error,
    deliveryJobId: jobId,
    readPersistedDeliveryJob: async () => {
      readCount += 1;
      // Each request reads its own snapshot before the asynchronous read ends.
      // Concurrent cold submissions therefore both observe the cache miss.
      const snapshot = clone(persisted);
      await Promise.resolve();
      return snapshot;
    },
    persistDeliveryJob: async (_scope, job) => {
      persisted = clone(job);
      writes.push(persisted);
    },
  });
  return { begin, writes, persisted: () => persisted, readCount: () => readCount };
}

test('concurrent submissions share one producer and one persisted completion', async t => {
  const state = harness();
  const jobs = new Map();
  const work = deferred();
  t.after(() => work.resolve());
  let calls = 0;
  const result = { shadow: { experienceUrl: '/shadow/story/finished/' } };
  const producer = async () => { calls += 1; await work.promise; return result; };

  const [first, second] = await Promise.all([
    state.begin(namespace, identity, jobs, producer),
    state.begin(namespace, identity, jobs, producer),
  ]);
  await flushBackground();
  assert.equal(state.readCount(), 2, 'both requests crossed the cold-cache read');
  assert.equal(first, second, 'both callers receive the same live job');
  assert.equal(calls, 1, 'only one generation starts');
  assert.equal(await state.begin(namespace, identity, jobs, producer), first);

  work.resolve();
  await flushBackground();
  assert.equal(first.status, 'complete');
  assert.equal(first.result, result);
  assert.equal(state.persisted().status, 'complete');
  assert.deepEqual(state.persisted().result, result);
  assert.equal(state.writes.filter(job => job.status === 'complete').length, 1);
});

test('a failed job can resume once when two callers retry together', async t => {
  const state = harness();
  const jobs = new Map();
  const recovery = deferred();
  t.after(() => recovery.resolve());
  let calls = 0;
  const result = { shadow: { experienceUrl: '/shadow/story/recovered/' } };
  const producer = async () => {
    calls += 1;
    if (calls === 1) throw new Error('connection interrupted');
    await recovery.promise;
    return result;
  };

  const failed = await state.begin(namespace, identity, jobs, producer);
  await flushBackground();
  assert.equal(failed.status, 'failed');
  assert.equal(state.persisted().error, 'connection interrupted');

  const [first, second] = await Promise.all([
    state.begin(namespace, identity, jobs, producer),
    state.begin(namespace, identity, jobs, producer),
  ]);
  await flushBackground();
  assert.notEqual(first, failed);
  assert.equal(first.id, failed.id, 'recovery preserves the task address');
  assert.equal(first, second);
  assert.equal(calls, 2, 'one failed attempt and one recovery attempt');

  recovery.resolve();
  await flushBackground();
  assert.equal(first.status, 'complete');
  assert.equal(first.error, undefined);
  assert.deepEqual(state.persisted().result, result);
  assert.equal(state.persisted().status, 'complete');
});

test('a completed persisted job is reused after restart without generation', async () => {
  const saved = {
    id: jobId(namespace, identity), status: 'complete',
    result: { shadow: { experienceUrl: '/shadow/story/saved/' } },
    updatedAt: '2026-09-30T00:00:00.000Z',
  };
  const state = harness(saved);
  const jobs = new Map();
  let calls = 0;
  const producer = async () => { calls += 1; throw new Error('must reuse the saved result'); };
  const [first, second] = await Promise.all([
    state.begin(namespace, identity, jobs, producer),
    state.begin(namespace, identity, jobs, producer),
  ]);
  await flushBackground();
  assert.equal(first, second);
  assert.deepEqual(first, saved);
  assert.equal(jobs.get(saved.id), first);
  assert.equal(calls, 0);
  assert.equal(state.writes.length, 0, 'reuse does not replace the completed snapshot');
  assert.equal(await state.begin(namespace, identity, jobs, producer), first);
  assert.equal(state.readCount(), 2, 'later reuse reads the live job');
});

test('an old completed empty stage resumes once instead of poisoning every future request', async () => {
  const saved = {id:jobId(namespace,identity),status:'complete',result:{shadow:{roles:[]}},updatedAt:'2026-10-08T00:00:00Z'};
  const state=harness(saved),jobs=new Map([[saved.id,saved]]);let calls=0;
  const usable=result=>result.shadow.roles.length>0;
  const producer=async()=>{calls++;return {shadow:{roles:[{id:'actor'}]}};};
  const [a,b]=await Promise.all([state.begin(namespace,identity,jobs,producer,usable),state.begin(namespace,identity,jobs,producer,usable)]);
  await flushBackground();assert.equal(a,b);assert.equal(calls,1);assert.equal(a.status,'complete');assert.equal(a.result.shadow.roles.length,1);
});
test('an incomplete produced result is never persisted as complete',async()=>{
  const state=harness(),jobs=new Map();
  const job=await state.begin(namespace,identity,jobs,async()=>({shadow:{roles:[]}}),result=>result.shadow.roles.length>0);
  await flushBackground();assert.equal(job.status,'failed');assert.equal(state.persisted().status,'failed');
});

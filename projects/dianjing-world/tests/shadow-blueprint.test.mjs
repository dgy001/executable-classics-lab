import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, rm, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const bundle = new URL(`.shadow-blueprint-test-${process.pid}.mjs`, root);
let inspectDirectorBeatTiming, assertShadowBlueprintIntegrity, compileShadowBlueprint;
before(async () => {
  const source = await readFile(new URL('vite.config.ts', root), 'utf8');
  await build({
    stdin: { contents: source + '\nexport { inspectDirectorBeatTiming, assertShadowBlueprintIntegrity, compileShadowBlueprint };', loader: 'ts', resolveDir: fileURLToPath(root) },
    outfile: fileURLToPath(bundle), bundle: true, platform: 'node', format: 'esm', packages: 'external',
    plugins: [{ name: 'vite-config', setup(b) {
      b.onResolve({ filter: /^vite$/ }, () => ({ path: 'vite', namespace: 'test' }));
      b.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: 'export const defineConfig = value => value;' }));
    } }],
  });
  ({ inspectDirectorBeatTiming, assertShadowBlueprintIntegrity, compileShadowBlueprint } = await import(bundle.href));
});
after(() => rm(bundle, { force: true }));

const blueprint = (times) => ({
  roles: [{ id: 'frog' }], settings: [{ id: 'well' }], props: [],
  scenes: [{
    title: '听完之后的停顿', settingId: 'well', duration: 24000,
    cast: [{ roleId: 'frog' }], props: [], propTracks: [], stageEffects: [],
    tracks: [{ roleId: 'frog', joint: 'head' }],
    performance: { phrases: [{ actionId: 'direct-joint-track', actorRoleId: 'frog' }] },
    beats: times.map(at => ({ at })),
  }],
});

test('a playable scene keeps its timing through director review and final assembly', () => {
  for (const times of [[0.5], [0.25, 0.6], [0, 1]]) {
    const plan = blueprint(times);
    assert.deepEqual(inspectDirectorBeatTiming(plan), []);
    assert.doesNotThrow(() => assertShadowBlueprintIntegrity(plan));
    assert.deepEqual(plan.scenes[0].beats.map(beat => beat.at), times);
  }
});

test('final assembly rejects empty, nonfinite, out-of-range and unordered beats', () => {
  for (const times of [[], [NaN], [Infinity], [-0.1], [1.1], [0.7, 0.3], [0.4, 0.4]]) {
    assert.throws(() => assertShadowBlueprintIntegrity(blueprint(times)), /节拍时间非法/);
  }
});

test('removing fixed beat percentages does not allow references to absent actors', () => {
  const plan = blueprint([0.5]);
  plan.scenes[0].tracks[0].roleId = 'absent-actor';
  assert.throws(() => assertShadowBlueprintIntegrity(plan), /引用不完整/);
});

test('an empty cast cannot pass the final gate just because all references are empty', () => {
  const plan = blueprint([0.5]);
  plan.roles = []; plan.scenes[0].cast = []; plan.scenes[0].tracks = []; plan.scenes[0].performance.phrases = [];
  assert.throws(() => assertShadowBlueprintIntegrity(plan), /空舞台/);
});

test('direct performance keeps the story and image plan without entering joint generation', async () => {
  const directory=await mkdtemp(join(tmpdir(),'direct-blueprint-'));
  const fetchBefore=globalThis.fetch;
  globalThis.fetch=()=>{throw Error('This cached story must not request any motion model');};
  try {
    const path=join(directory,'director.json');
    const plan={title:'归家',era:'古代',ending:'到家',storyTreatment:'主人公归家。',roles:[{id:'a',name:'主人公',identity:'旅人',appearance:'旅人',rig:'human'}],settings:[{id:'s',name:'家',description:'院子'}],props:[],scenes:[{title:'归家',settingId:'s',source:'主人公归家。',cast:[{roleId:'a',x:50,size:30,facing:'right',bottom:5}],props:[],beats:[{action:'走回家',line:'到家了。'}]}]};
    await writeFile(path+'.single-director-v1.json',JSON.stringify(plan));
    const story={query:'归家',title:'归家',era:'古代',source:'测试原文',canonicalText:'主人公归家。',sourceExcerpt:'主人公归家。',officialEvidence:'',prologue:[],epilogue:[],roles:[],sceneTitle:'归家',sceneMoment:'',sceneRationale:'',emotionalCore:'',premise:''};
    const result=await compileShadowBlueprint(story,path,async()=>{},true);
    assert.equal(result.deliveryPolicy,'ai-direct-v1');
    assert.equal(result.roles[0].id,'a');
    assert.equal(result.scenes[0].beats[0].line,'到家了。');
    assert.deepEqual(result.scenes[0].tracks,[]);
    assert.deepEqual(result.scenes[0].performance.phrases,[]);
  } finally {globalThis.fetch=fetchBefore;await rm(directory,{recursive:true,force:true});}
});

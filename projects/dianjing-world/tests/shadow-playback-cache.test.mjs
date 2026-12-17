import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, writeFile, stat, rename, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash, randomBytes} from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';

test('repaired images get a new immutable playback URL while unchanged images are reused', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'shadow-playback-'));
  try {
    const source = await readFile(new URL('../vite.config.ts', import.meta.url), 'utf8');
    const ast = ts.createSourceFile('vite.config.ts', source, ts.ScriptTarget.Latest, true);
    const fn = ast.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === 'optimizedShadowPlaybackAssetUrl');
    const code = ts.transpileModule(fn.getText(ast), {compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
    const optimize = vm.runInNewContext(code + ';optimizedShadowPlaybackAssetUrl', {
      shadowAssetDirectory:directory, join, readFile, stat, rename, rm, createHash, randomBytes, sharp,
    });
    const path = join(directory, 'actor.png');
    const url = '/dianjing-live/generated/shadow/actor.png';
    const paint = color => sharp({create:{width:64,height:64,channels:4,background:color}}).png().toBuffer();
    await writeFile(path, await paint('#b12a23'));
    const before = await optimize(url);
    const beforeBytes = await readFile(join(directory, before.split('/').at(-1)));
    assert.equal(await optimize(url), before);
    await writeFile(path, await paint('#217561'));
    const after = await optimize(url);
    assert.notEqual(after, before);
    assert.equal(await optimize(url), after);
    assert.equal(await optimize(after), after);
    assert.deepEqual(await readFile(join(directory, before.split('/').at(-1))), beforeBytes);
    assert.notDeepEqual(await readFile(join(directory, after.split('/').at(-1))), beforeBytes);
  } finally { await rm(directory, {recursive:true, force:true}); }
});

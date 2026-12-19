import { readdirSync, existsSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';

const index = readFileSync('README.md', 'utf8');
for (const dir of readdirSync('projects', {withFileTypes: true})) {
  if (dir.isDirectory()) assert.ok(index.includes('(projects/' + dir.name + '/)'), dir.name);
}
for (const [, target] of index.matchAll(/\]\(((?:projects|docs)\/[^)]+)\)/g)) {
  assert.ok(existsSync(target), target);
}
const workshop = readFileSync('projects/gutenberg-workshop/index.html', 'utf8');
assert.doesNotMatch(workshop, /<script[^>]+\bsrc\s*=/i);
const scripts = [...workshop.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
assert.ok(scripts.length > 0);
for (const [, source] of scripts) new Script(source);
console.log('Checked the project index and offline workshop scripts.');

import test from 'node:test';
import assert from 'node:assert/strict';
import { recentWorks } from '../src/recent-works.ts';
import { readableMomentPrompt } from '../src/readable-copy.ts';
import { shadowStoryFromSource } from '../shadow-workflow/source-story.ts';

test('source-only direction preserves confirmed original without requiring painting roles', () => {
  const canonicalText = '且子独不闻夫寿陵余子之学行于邯郸与？未得国能，又失其故行矣，直匍匐而归耳。';
  const source = shadowStoryFromSource('邯郸学步', { title: '寿陵余子', work: '《庄子·秋水》', canonicalText });
  assert.equal(source.canonicalText, canonicalText);
  assert.equal(source.sourceExcerpt, canonicalText);
  assert.equal(source.source, '《庄子·秋水》');
  assert.deepEqual(source.roles, []);
  assert.throws(() => shadowStoryFromSource('线索', {}), /已确认/);
});

test('old cut-off role question becomes complete; complete long questions remain intact', () => {
  assert.equal(readableMomentPrompt('你明明又看见同样的蛇形，乐广却望向你身后的壁面；他是在等危险重现，还是早已知道杯中并'), '你明明又看见同样的蛇形。你注意到了什么？');
  const complete = '你明明又看见同样的蛇形，乐广却望向你身后的壁面；他是在等危险重现，还是早已知道杯中并没有蛇？';
  assert.equal(readableMomentPrompt(complete), complete);
  assert.equal(readableMomentPrompt(''), '眼前这一幕，你注意到了什么？');
});

test('recent works retain completed and unfinished archives, ordered newest first', () => {
  const prefix = 'works:';
  const data = new Map([
    ['unrelated', '{}'], ['works:latest', 'new'], ['works:broken', '{'],
    ['works:bad-title', JSON.stringify({ story: {}, currentQuery: {}, savedAt: 4 })],
    ['works:old', JSON.stringify({ story: { source: '庄子' }, currentQuery: '井底之蛙', savedAt: 1, singleFlowStatus: 'ready', shadowFlowStatus: 'ready', bookFlowStatus: 'ready' })],
    ['works:new', JSON.stringify({ story: {}, currentQuery: '杯弓蛇影', sourceResolution: { work: '晋书' }, savedAt: 3, singleFlowStatus: 'error', shadowFlowStatus: 'loading', bookFlowStatus: 'ready' })],
  ]);
  const storage = { length: data.size, key: i => [...data.keys()][i], getItem: key => data.get(key) || null };
  assert.deepEqual(recentWorks(storage, prefix), [
    { id: 'new', title: '杯弓蛇影', source: '晋书', savedAt: 3, ready: 1, state: 'working' },
    { id: 'old', title: '井底之蛙', source: '庄子', savedAt: 1, ready: 3, state: 'ready' },
  ]);
  assert.equal(data.size, 6);
});

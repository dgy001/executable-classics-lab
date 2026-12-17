import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPrimaryLibraryRecord } from '../src/library-citation.ts';

const record = (title, kind = 'work') => ({
  id: title, kind, title, dataset: '上海图书馆古籍知识库', description: '',
  url: `https://data.library.sh.cn/example/${encodeURIComponent(title)}`,
  matchedBy: '作品检索', freshness: 'live',
});

test('杯弓蛇影 selects 晋书一百三十卷 instead of a higher-kind related research work', () => {
  const edition = record('晋书一百三十卷', 'instance');
  const records = [record('晉書地理志新補正', 'work-detail'), record('晉書地理志新補正'), edition];
  assert.equal(selectPrimaryLibraryRecord(records, '《晋书·乐广传》'), edition);
});

test('史记 matches traditional catalogue titles and does not confuse studies or other chapters', () => {
  const edition = record('史記一百三十卷', 'instance');
  const records = [record('史記研究'), record('史記·貨殖列傳'), record('史记索隐考证'), edition];
  assert.equal(selectPrimaryLibraryRecord(records, '《史记·项羽本纪》'), edition);
  const chapter = record('《史記·項羽本紀》', 'instance');
  assert.equal(selectPrimaryLibraryRecord([...records, chapter], '《史记·项羽本纪》'), chapter);
});

test('庄子 matches its actual edition, including common annotated editions', () => {
  const edition = record('莊子十卷', 'instance');
  assert.equal(selectPrimaryLibraryRecord([record('莊子思想研究'), edition], '《庄子·秋水》'), edition);
  const annotated = record('莊子集釋十卷', 'instance');
  assert.equal(selectPrimaryLibraryRecord([record('庄子集释研究'), annotated], '《庄子·秋水》'), annotated);
});

test('unrelated research, descriptions, people, and annotations never become the primary source', () => {
  const records = [
    record('晉書地理志新補正', 'work-detail'), record('晋书地理志'), record('晋书研究'),
    record('《晋书》研究'), record('读《晋书》札记'),
    record('晋书', 'annotation'), record('晋书', 'person'),
    { ...record('论语'), description: '原文出自晋书乐广传', matchedBy: '晋书' },
  ];
  assert.equal(selectPrimaryLibraryRecord(records, '《晋书·乐广传》'), undefined);
  assert.equal(selectPrimaryLibraryRecord(records, ''), undefined);
  assert.equal(selectPrimaryLibraryRecord(undefined, '《晋书·乐广传》'), undefined);
});

test('source author labels and full-width volume numbers do not prevent a legitimate match', () => {
  const edition = record('晉書１３０卷', 'instance');
  assert.equal(selectPrimaryLibraryRecord([edition], '唐·房玄龄《晋书·乐广传》'), edition);
});

test('record type breaks ties only after source identity matches', () => {
  const work = record('庄子', 'work-detail');
  assert.equal(selectPrimaryLibraryRecord([record('庄子', 'instance'), work], '《庄子·秋水》'), work);
  const precise = record('庄子·秋水', 'instance');
  assert.equal(selectPrimaryLibraryRecord([work, precise], '《庄子·秋水》'), precise);
});

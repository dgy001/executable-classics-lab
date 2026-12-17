import type { EvidenceBundle, SourceRecord } from './types.js'

const fixtureSource = (recordId: string, fact: string): SourceRecord => ({
  institution: 'ChronoLint',
  dataset: 'development-fixture',
  recordId,
  fact,
  snapshot: '2026-08-25',
  verificationStatus: 'fixture',
  entityLinkMethod: 'fixture',
})

export const bundledEvidence: EvidenceBundle = {
  id: 'chronolint-development-fixture',
  label: 'ChronoLint development fixture — 非官方实时数据',
  version: '2026-08-25.1',
  mode: 'fixture',
  people: [
    {
      id: 'person-sheng-xuanhuai',
      name: '盛宣怀',
      aliases: ['盛杏荪'],
      birthYear: 1844,
      deathYear: 1916,
      roles: [
        {
          title: '轮船招商局督办',
          startYear: 1873,
          endYear: 1885,
          place: '上海',
          source: fixtureSource('FIXTURE-SXH-ROLE-01', '轮船招商局督办 · 1873—1885 · 上海'),
        },
      ],
      source: fixtureSource('FIXTURE-SXH-01', '盛宣怀 · 1844—1916'),
    },
    {
      id: 'person-lu-xun',
      name: '鲁迅',
      aliases: ['周树人'],
      birthYear: 1881,
      deathYear: 1936,
      roles: [
        {
          title: '中山大学教务主任',
          startYear: 1927,
          endYear: 1927,
          place: '广州',
          source: fixtureSource('FIXTURE-LX-ROLE-01', '中山大学教务主任 · 1927 · 广州'),
        },
      ],
      source: fixtureSource('FIXTURE-LX-01', '鲁迅 · 1881—1936'),
    },
    {
      id: 'person-cai-yuanpei',
      name: '蔡元培',
      aliases: ['蔡孑民'],
      birthYear: 1868,
      deathYear: 1940,
      roles: [
        {
          title: '北京大学校长',
          startYear: 1916,
          endYear: 1927,
          place: '北京',
          source: fixtureSource('FIXTURE-CYP-ROLE-01', '北京大学校长 · 1916—1927 · 北京'),
        },
      ],
      source: fixtureSource('FIXTURE-CYP-01', '蔡元培 · 1868—1940'),
    },
  ],
  organizations: [
    {
      id: 'org-commercial-press',
      name: '商务印书馆',
      aliases: [],
      foundedYear: 1897,
      place: '上海',
      source: fixtureSource('FIXTURE-ORG-CP-01', '商务印书馆 · 1897 · 上海'),
    },
    {
      id: 'org-peking-university',
      name: '北京大学',
      aliases: ['京师大学堂'],
      foundedYear: 1898,
      place: '北京',
      source: fixtureSource('FIXTURE-ORG-PKU-01', '北京大学前身 · 1898 · 北京'),
    },
  ],
  events: [
    {
      id: 'event-may-fourth',
      name: '五四运动',
      aliases: ['五四爱国运动'],
      year: 1919,
      month: 5,
      day: 4,
      places: ['北京'],
      source: fixtureSource('FIXTURE-EVENT-0504', '五四运动 · 1919-05-04 · 北京'),
    },
    {
      id: 'event-cpc-first-congress',
      name: '中国共产党第一次全国代表大会',
      aliases: ['中共一大'],
      year: 1921,
      month: 7,
      places: ['上海', '嘉兴'],
      source: fixtureSource('FIXTURE-EVENT-CPC01', '中共一大 · 1921-07 · 上海 / 嘉兴'),
    },
  ],
  places: [
    { id: 'place-shanghai', name: '上海', aliases: [], latitude: 31.2304, longitude: 121.4737 },
    { id: 'place-beijing', name: '北京', aliases: [], latitude: 39.9042, longitude: 116.4074 },
    { id: 'place-guangzhou', name: '广州', aliases: [], latitude: 23.1291, longitude: 113.2644 },
    { id: 'place-jiaxing', name: '嘉兴', aliases: [], latitude: 30.7461, longitude: 120.7555 },
    { id: 'place-nanjing', name: '南京', aliases: [], latitude: 32.0603, longitude: 118.7969 },
    { id: 'place-suzhou', name: '苏州', aliases: [], latitude: 31.2989, longitude: 120.5853 },
  ],
  distances: [],
}

export const sampleText = `1912年，盛宣怀在上海参与汉冶萍公司事务。
1920年，盛宣怀再次在上海主持轮船招商局会议。
1888年，商务印书馆在上海出版了第一批教科书。
1902年，蔡元培以北京大学校长身份在北京主持校务。
1919年5月2日，五四运动在北京爆发。
1919年5月4日，鲁迅在广州主持纪念活动；1919年5月4日，鲁迅也在北京授课。
1919年，一位青年学者在南京整理了相关记录。`

export type DemoVideo = {
  id: string
  title: string
  region: string
  type: string
  year: number
  captureHint: string
  src: string
  thumbnail: string
  fileName: string
  author: string
  license: string
  sourceUrl: string
}

export const DEMO_VIDEOS: DemoVideo[] = [
  {
    id: 'gubei-2024',
    title: '古北水镇 · 传统舞身段',
    region: '北京',
    type: '传统舞',
    year: 2024,
    captureHint: '单人 · 全身清晰',
    src: '/demo/gubei-traditional-dance-2024.mp4',
    thumbnail: '/demo/gubei-traditional-dance-2024.jpg',
    fileName: 'gubei-traditional-dance-2024.mp4',
    author: 'Codas',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Traditional_chinese_dance_in_Gubei.webm',
  },
  {
    id: 'chengdu-2014',
    title: '成都 · 扇舞身段',
    region: '四川',
    type: '民俗舞蹈',
    year: 2014,
    captureHint: '双人 · 扇子道具',
    src: '/demo/chengdu-fan-dance-2014.mp4',
    thumbnail: '/demo/chengdu-fan-dance-2014.jpg',
    fileName: 'chengdu-fan-dance-2014.mp4',
    author: 'RG72',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Danco_kun_teujo_(Ĉengduo)_01.webm',
  },
  {
    id: 'qinqiang-2011',
    title: '黄河公园 · 秦腔票友',
    region: '甘肃',
    type: '地方戏曲',
    year: 2011,
    captureHint: '双人 · 户外唱段',
    src: '/demo/qinqiang-lanzhou-2011.mp4',
    thumbnail: '/demo/qinqiang-lanzhou-2011.jpg',
    fileName: 'qinqiang-lanzhou-2011.mp4',
    author: 'Flickr / Wikimedia Commons',
    license: 'CC BY 2.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Yellow_River_Park_Friends_gather_to_perform_traditional_op%E2%80%A6_.webm',
  },
  {
    id: 'yi-2023',
    title: '祥云县 · 彝族传统舞蹈',
    region: '云南',
    type: '民族舞蹈',
    year: 2023,
    captureHint: '群体 · 大场景',
    src: '/demo/yi-dance-yunnan-2023.mp4',
    thumbnail: '/demo/yi-dance-yunnan-2023.jpg',
    fileName: 'yi-dance-yunnan-2023.mp4',
    author: 'Kcx36',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:%E7%A5%A5%E4%BA%91%E5%8E%BF%E5%BD%9D%E6%97%8F%E4%BC%A0%E7%BB%9F%E8%88%9E%E8%B9%88.webm',
  },
]

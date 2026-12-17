import { extractPersonCandidates } from './shl.js'
import type { StructuredClaimInput } from './types.js'

export type EvidenceCandidates = {
  people: string[]
  organizations: string[]
  events: string[]
  places: string[]
}

const maximumPerType = 16

const unique = (values: string[]): string[] =>
  [...new Set(values.map((value) => value.trim()).filter(Boolean))].slice(0, maximumPerType)

const collect = (text: string, pattern: RegExp, group = 1): string[] => {
  const values: string[] = []
  for (const match of text.matchAll(pattern)) {
    const value = match[group]?.trim()
    if (value) values.push(value)
  }
  return unique(values)
}

const organizationPattern = /(?:^|[。！？；\n，,、\s])([\p{Script=Han}]{2,18}?(?:大学|学院|学校|学堂|印书馆|出版社|书局|公司|银行|研究院|委员会|协会|博物馆|图书馆|政府))(?=(?:在|于|以|由|的|成立|创办|出版|任|担任|校长|总长|部长|主任|督办|参加|参与|主持|，|,|。|；|\s))/gu
const eventPattern = /(?:^|[。！？；\n，,、\s])([\p{Script=Han}一二三四五六七八九十]{2,22}?(?:运动|起义|战争|战役|事变|革命|条约|大会|事件))(?=(?:在|于|由|的|发生|爆发|开始|结束|召开|签订|，|,|。|；|\s))/gu
const placePattern = /(?:在|于|赴|往|至|到|从|前往|返回)([\p{Script=Han}]{2,10}?)(?=(?:参加|参与|主持|会见|访问|授课|活动|爆发|发生|成立|创办|出版|任职|任|担任|召开|推动|出席|工作|居住|逝世|去世|，|,|。|；|\s))/gu

export const extractEvidenceCandidates = (text: string): EvidenceCandidates => ({
  people: extractPersonCandidates(text),
  organizations: collect(text, organizationPattern),
  events: collect(text, eventPattern),
  places: collect(text, placePattern),
})

export const candidatesFromClaims = (claims: StructuredClaimInput[]): EvidenceCandidates => ({
  people: unique(claims.flatMap((claim) => claim.people ?? [])),
  organizations: unique(claims.flatMap((claim) => claim.organizations ?? [])),
  events: unique(claims.flatMap((claim) => claim.events ?? [])),
  places: unique(claims.flatMap((claim) => claim.places ?? [])),
})

import { createHash } from 'node:crypto'
import type { EvidenceBundle, OrganizationRecord, PersonRecord } from './types.js'

const endpoint = (
  process.env.CHRONOLINT_SHL_SPARQL_ENDPOINT ?? 'https://data1.library.sh.cn/sparql/'
).replace(/\/?$/, '/')
const personGraph = 'http://mr.library.sh.cn/graph/person'
const organizationGraph = 'http://data.library.sh.cn/graph/organization'
const foafName = 'http://xmlns.com/foaf/0.1/name'
const shlName = 'http://www.library.sh.cn/ontology/name'
const rdfsLabel = 'http://www.w3.org/2000/01/rdf-schema#label'
const birthday = 'http://www.library.sh.cn/ontology/birthday'
const deathday = 'http://www.library.sh.cn/ontology/deathday'
const created = 'http://purl.org/dc/terms/created'
const timeoutMs = 8_000
const maxCandidates = 12
const officialPersonUri = /^https?:\/\/data\.library\.sh\.cn\/entity\/person\/[a-z0-9]+$/i
const officialOrganizationUri = /^https?:\/\/data\.library\.sh\.cn\/entity\/organization\/[a-z0-9]+$/i

type SparqlBinding = Record<string, { type?: string; value?: string }>

export class OfficialDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'OfficialDataError'
  }
}

const normalizeCandidate = (value: string): string => value.trim().replace(/[·•\s]/g, '')

const isCandidate = (value: string): boolean =>
  /^[\p{Script=Han}·•]{2,8}$/u.test(value) &&
  !/^(某人|一人|此人|其人|有人)$/.test(value) &&
  !/(?:大学|学院|学校|学堂|印书馆|出版社|书局|公司|银行|研究院|委员会|协会|博物馆|图书馆|政府|运动|起义|战争|战役|事变|革命|条约|大会|事件)$/u.test(value)

export const extractPersonCandidates = (text: string): string[] => {
  const candidates: string[] = []
  const patterns = [
    /(?:^|[。！？；\n，,])\s*(?:\d{3,4}年(?:\s*\d{1,2}月)?(?:\s*\d{1,2}日)?[，,、\s]*)?([\p{Script=Han}·•]{2,8}?)(?=(?:也|又|曾|再次)?(?:在|于|以|任|担任|参加|参与|主持|会见|访问|前往|出生|逝世|去世|共同))/gu,
    /(?:与|和|会见|拜访)([\p{Script=Han}·•]{2,8}?)(?=(?:共同|在|于|参加|参与|主持|会见|访问|前往|，|,|。|；|;))/gu,
  ]

  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const candidate = normalizeCandidate(match[1] ?? '')
      if (isCandidate(candidate) && !candidates.includes(candidate)) candidates.push(candidate)
      if (candidates.length >= maxCandidates) return candidates
    }
  }
  return candidates
}

const literal = (value: string): string => JSON.stringify(value)

const queryFor = (name: string): string => `
SELECT DISTINCT ?person ?display ?birth ?death WHERE {
  VALUES ?display { ${literal(name)}@chs ${literal(name)}@cht ${literal(name)}@en ${literal(name)} }
  {
    ?person <${foafName}> ?display .
  } UNION {
    ?person <${shlName}> ?nameNode .
    ?nameNode <${rdfsLabel}> ?display .
  }
  FILTER(STRSTARTS(STR(?person), "http://data.library.sh.cn/entity/person/"))
  OPTIONAL { ?person <${birthday}> ?birth }
  OPTIONAL { ?person <${deathday}> ?death }
}
LIMIT 24`

const queryForUri = (uri: string): string => `
SELECT DISTINCT ?person ?display ?birth ?death WHERE {
  VALUES ?person { <${uri}> }
  OPTIONAL { ?person <${foafName}> ?display }
  OPTIONAL { ?person <${birthday}> ?birth }
  OPTIONAL { ?person <${deathday}> ?death }
}
LIMIT 24`

const valueOf = (row: SparqlBinding, key: string): string | undefined => row[key]?.value

const bestDisplayName = (values: string[], fallback: string): string => {
  const unique = [...new Set(values.map((value) => value.trim()).filter(Boolean))]
  const chinese = unique.filter((value) => /[\p{Script=Han}]/u.test(value))
  return (chinese.length > 0 ? chinese : unique)
    .sort((first, second) => first.localeCompare(second, 'zh-Hans'))[0] ?? fallback
}

const parseYear = (value: string | undefined): number | undefined => {
  const match = value?.trim().match(/^(-?\d{1,4})(?:[.\-/年]|$)/)
  if (!match?.[1]) return undefined
  const year = Number.parseInt(match[1], 10)
  return Number.isInteger(year) ? year : undefined
}

export const resolveShlPeople = async (
  candidates: string[],
): Promise<Array<{ reference: string; records: PersonRecord[] }>> => {
  const requested = uniqueCandidates(candidates)
  return Promise.all(requested.map(async (reference) => ({
    reference,
    records: await fetchPerson(reference),
  })))
}

const organizationQueryFor = (name: string): string => `
SELECT DISTINCT ?organization ?display ?founded WHERE {
  VALUES ?display { ${literal(name)}@chs ${literal(name)}@cht ${literal(name)}@en ${literal(name)} }
  {
    ?organization <${foafName}> ?display .
  } UNION {
    ?organization <${rdfsLabel}> ?display .
  }
  FILTER(STRSTARTS(STR(?organization), "http://data.library.sh.cn/entity/organization/"))
  OPTIONAL { ?organization <${created}> ?founded }
}
LIMIT 24`

const organizationCache = new Map<string, Promise<OrganizationRecord[]>>()

const fetchOrganization = (reference: string): Promise<OrganizationRecord[]> => {
  const existing = organizationCache.get(reference)
  if (existing) return existing

  const pending = (async () => {
    const url = new URL(endpoint)
    url.searchParams.set('query', organizationQueryFor(reference))
    url.searchParams.set('format', 'application/sparql-results+json')
    url.searchParams.set('default-graph-uri', organizationGraph)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(url, {
        headers: {
          accept: 'application/sparql-results+json',
          'user-agent': 'ChronoLint/0.4',
        },
        signal: controller.signal,
      })
      if (!response.ok) throw new OfficialDataError(`上海图书馆 SPARQL 返回 HTTP ${response.status}。`)
      const payload = await response.json() as { results?: { bindings?: SparqlBinding[] } }
      const rows = payload.results?.bindings
      if (!Array.isArray(rows)) throw new OfficialDataError('上海图书馆 SPARQL 返回格式异常。')

      const grouped = new Map<string, { names: string[]; foundedYear?: number }>()
      for (const row of rows) {
        const uri = valueOf(row, 'organization')
        if (!uri?.startsWith('http://data.library.sh.cn/entity/organization/')) continue
        const display = valueOf(row, 'display')
        const foundedYear = parseYear(valueOf(row, 'founded'))
        const current = grouped.get(uri)
        if (current) {
          if (display && !current.names.includes(display)) current.names.push(display)
          if (current.foundedYear === undefined) current.foundedYear = foundedYear
        } else {
          grouped.set(uri, { names: display ? [display] : [], foundedYear })
        }
      }

      return [...grouped].map(([uri, values]): OrganizationRecord => {
        const recordId = uri.split('/').at(-1) ?? createHash('sha256').update(uri).digest('hex').slice(0, 16)
        const displayName = bestDisplayName(values.names, reference)
        return {
          id: `shl-organization-${recordId}`,
          name: displayName,
          aliases: [...new Set([...values.names.filter((value) => value !== displayName), uri])],
          foundedYear: values.foundedYear,
          source: {
            institution: '上海图书馆',
            dataset: '机构规范库',
            recordId,
            fact: `${displayName} · 成立于 ${values.foundedYear ?? '未开放'} 年`,
            snapshot: new Date().toISOString(),
            url: uri,
            verificationStatus: 'official_live',
            entityLinkMethod: 'exact_name_unique',
          },
        }
      })
    } catch (error) {
      if (error instanceof OfficialDataError) throw error
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new OfficialDataError(`上海图书馆 SPARQL 查询超过 ${timeoutMs / 1_000} 秒。`)
      }
      throw new OfficialDataError('上海图书馆 SPARQL 当前不可用。')
    } finally {
      clearTimeout(timer)
    }
  })()

  organizationCache.set(reference, pending)
  pending.catch(() => organizationCache.delete(reference))
  return pending
}

const uniqueOrganizationCandidates = (values: string[]): string[] =>
  [...new Set(values.map((value) => value.trim()).filter((value) =>
    /^[\p{Script=Han}A-Za-z0-9·•（）()\-]{2,40}$/u.test(value) || officialOrganizationUri.test(value),
  ))].slice(0, maxCandidates)

export const resolveShlOrganizations = async (
  candidates: string[],
): Promise<Array<{ reference: string; records: OrganizationRecord[] }>> => {
  const requested = uniqueOrganizationCandidates(candidates)
  return Promise.all(requested.map(async (reference) => ({
    reference,
    records: await fetchOrganization(reference),
  })))
}

const cache = new Map<string, Promise<PersonRecord[]>>()

const fetchPerson = (reference: string): Promise<PersonRecord[]> => {
  const existing = cache.get(reference)
  if (existing) return existing

  const pending = (async () => {
    const stableUri = officialPersonUri.test(reference) ? reference.replace(/^https:/, 'http:') : undefined
    const url = new URL(endpoint)
    url.searchParams.set('query', stableUri ? queryForUri(stableUri) : queryFor(reference))
    url.searchParams.set('format', 'application/sparql-results+json')
    url.searchParams.set('default-graph-uri', personGraph)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(url, {
        headers: {
          accept: 'application/sparql-results+json',
          'user-agent': 'ChronoLint/0.4',
        },
        signal: controller.signal,
      })
      if (!response.ok) throw new OfficialDataError(`上海图书馆 SPARQL 返回 HTTP ${response.status}。`)
      const payload = await response.json() as {
        results?: { bindings?: SparqlBinding[] }
      }
      const rows = payload.results?.bindings
      if (!Array.isArray(rows)) throw new OfficialDataError('上海图书馆 SPARQL 返回格式异常。')

      const grouped = new Map<string, {
        names: string[]
        birthYear?: number
        deathYear?: number
      }>()
      for (const row of rows) {
        const uri = valueOf(row, 'person')
        if (!uri?.startsWith('http://data.library.sh.cn/entity/person/')) continue
        const birthYear = parseYear(valueOf(row, 'birth'))
        const deathYear = parseYear(valueOf(row, 'death'))
        const current = grouped.get(uri)
        if (current) {
          const displayName = valueOf(row, 'display')
          if (displayName && !current.names.includes(displayName)) current.names.push(displayName)
          if (current.birthYear === undefined) current.birthYear = birthYear
          if (current.deathYear === undefined) current.deathYear = deathYear
          continue
        }
        grouped.set(uri, {
          names: valueOf(row, 'display') ? [valueOf(row, 'display')!] : [],
          birthYear,
          deathYear,
        })
      }

      const people: PersonRecord[] = []
      for (const [uri, values] of grouped) {
        const recordId = uri.split('/').at(-1) ?? createHash('sha256').update(uri).digest('hex').slice(0, 16)
        const displayName = bestDisplayName(
          values.names,
          stableUri ? `人物 ${recordId}` : reference,
        )
        const birthYear = values.birthYear
        const deathYear = values.deathYear
        const years = birthYear !== undefined || deathYear !== undefined
          ? `${birthYear ?? '?'}—${deathYear ?? '?'}`
          : '生卒年未开放'
        people.push({
          id: `shl-person-${recordId}`,
          name: displayName,
          aliases: [...new Set([
            ...values.names.filter((value) => value !== displayName),
            ...(stableUri ? [reference] : []),
            uri,
          ])],
          birthYear,
          deathYear,
          roles: [],
          source: {
            institution: '上海图书馆',
            dataset: '人名规范库',
            recordId,
            fact: `${displayName} · ${years}`,
            snapshot: new Date().toISOString(),
            url: uri,
            verificationStatus: 'official_live',
            entityLinkMethod: stableUri ? 'stable_uri' : 'exact_name_unique',
          },
        })
      }
      return people
    } catch (error) {
      if (error instanceof OfficialDataError) throw error
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new OfficialDataError(`上海图书馆 SPARQL 查询超过 ${timeoutMs / 1_000} 秒。`)
      }
      throw new OfficialDataError('上海图书馆 SPARQL 当前不可用。')
    } finally {
      clearTimeout(timer)
    }
  })()

  cache.set(reference, pending)
  pending.catch(() => cache.delete(reference))
  return pending
}

const uniqueCandidates = (values: string[]): string[] =>
  [...new Set(values.map((value) => officialPersonUri.test(value.trim()) ? value.trim() : normalizeCandidate(value))
    .filter((value) => isCandidate(value) || officialPersonUri.test(value)))].slice(0, maxCandidates)

export const loadOfficialEvidence = async (candidates: string[]): Promise<EvidenceBundle> => {
  const requested = uniqueCandidates(candidates)
  const resolved = await Promise.all(requested.map(async (name) => ({ name, people: await fetchPerson(name) })))
  const people: PersonRecord[] = []
  const matched: string[] = []
  const ambiguous: string[] = []
  const notFound: string[] = []

  for (const item of resolved) {
    if (item.people.length === 1 && item.people[0]) {
      people.push(item.people[0])
      matched.push(item.name)
    } else if (item.people.length > 1) {
      ambiguous.push(item.name)
    } else {
      notFound.push(item.name)
    }
  }

  return {
    id: 'shl-person-authority-live',
    label: '上海图书馆人名规范库 · 实时 SPARQL',
    version: new Date().toISOString(),
    mode: 'official_live',
    people,
    organizations: [],
    events: [],
    places: [],
    distances: [],
    lookup: { requested, matched, ambiguous, notFound },
  }
}

export const officialSparqlEndpoint = endpoint

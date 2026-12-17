import type {
  EventRecord,
  OrganizationRecord,
  PersonRecord,
  PlaceRecord,
  RoleRecord,
  SourceRecord,
} from './types.js'

const apiEndpoint = process.env.CHRONOLINT_WIKIDATA_API_ENDPOINT ?? 'https://www.wikidata.org/w/api.php'
const timeoutMs = 10_000
const maximumSearchResults = 8
const humanEntityId = 'Q5'
const chinaEntityId = 'Q148'

type Snak = { datavalue?: { value?: unknown } }
type Statement = {
  mainsnak?: Snak
  qualifiers?: Record<string, Snak[]>
  rank?: string
}
type WikidataEntity = {
  id: string
  labels?: Record<string, { value?: string }>
  aliases?: Record<string, Array<{ value?: string }>>
  descriptions?: Record<string, { value?: string }>
  claims?: Record<string, Statement[]>
}
type SearchResult = { id?: string }

export type WikidataResolution<T> = {
  reference: string
  record?: T
  ambiguous: boolean
}

export class WikidataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'WikidataError'
  }
}

let requestQueue: Promise<void> = Promise.resolve()
let lastRequestAt = 0

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

const queued = <T>(task: () => Promise<T>): Promise<T> => {
  const result = requestQueue.then(task, task)
  requestQueue = result.then(() => undefined, () => undefined)
  return result
}

const requestJson = <T>(url: URL): Promise<T> => queued(async () => {
  const spacing = 160 - (Date.now() - lastRequestAt)
  if (spacing > 0) await pause(spacing)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      lastRequestAt = Date.now()
      const response = await fetch(url, {
        headers: {
          accept: 'application/json',
          'user-agent': 'ChronoLint/0.4 (https://github.com/openai/codex)',
        },
        signal: controller.signal,
      })
      if (response.status === 429 && attempt < 2) {
        const retryAfter = Number.parseInt(response.headers.get('retry-after') ?? '', 10)
        await pause(Number.isFinite(retryAfter) ? Math.min(retryAfter * 1_000, 5_000) : 800 * (attempt + 1))
        continue
      }
      if (!response.ok) throw new WikidataError(`Wikidata API 返回 HTTP ${response.status}。`)
      return await response.json() as T
    } catch (error) {
      if (error instanceof WikidataError) throw error
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new WikidataError(`Wikidata API 查询超过 ${timeoutMs / 1_000} 秒。`)
      }
      throw new WikidataError('Wikidata API 当前不可用。')
    } finally {
      clearTimeout(timer)
    }
  }
  throw new WikidataError('Wikidata API 多次限流，当前不可用。')
})

const searchCache = new Map<string, Promise<string[]>>()

const search = (query: string): Promise<string[]> => {
  const existing = searchCache.get(query)
  if (existing) return existing
  const pending = (async () => {
    const url = new URL(apiEndpoint)
    url.searchParams.set('action', 'wbsearchentities')
    url.searchParams.set('search', query)
    url.searchParams.set('language', 'zh')
    url.searchParams.set('uselang', 'zh')
    url.searchParams.set('format', 'json')
    url.searchParams.set('limit', String(maximumSearchResults))
    url.searchParams.set('origin', '*')
    const payload = await requestJson<{ search?: SearchResult[] }>(url)
    return [...new Set((payload.search ?? []).map((item) => item.id).filter((id): id is string =>
      typeof id === 'string' && /^Q\d+$/.test(id),
    ))]
  })()
  searchCache.set(query, pending)
  pending.catch(() => searchCache.delete(query))
  return pending
}

const entityBatchCache = new Map<string, Promise<WikidataEntity[]>>()

const fetchEntities = (ids: string[]): Promise<WikidataEntity[]> => {
  const key = [...new Set(ids)].sort().join('|')
  if (!key) return Promise.resolve([])
  const existing = entityBatchCache.get(key)
  if (existing) return existing
  const pending = (async () => {
    const url = new URL(apiEndpoint)
    url.searchParams.set('action', 'wbgetentities')
    url.searchParams.set('ids', key)
    url.searchParams.set('props', 'labels|aliases|descriptions|claims')
    url.searchParams.set('languages', 'zh|zh-hans|zh-hant|en')
    url.searchParams.set('languagefallback', '1')
    url.searchParams.set('format', 'json')
    url.searchParams.set('origin', '*')
    const payload = await requestJson<{ entities?: Record<string, WikidataEntity> }>(url)
    return Object.values(payload.entities ?? {}).filter((entity) => /^Q\d+$/.test(entity.id))
  })()
  entityBatchCache.set(key, pending)
  pending.catch(() => entityBatchCache.delete(key))
  return pending
}

const normalize = (value: string): string => value.trim().replace(/[·•\s]/g, '')
const removePlaceSuffix = (value: string): string => value.replace(/(?:特别行政区|自治区|自治州|地区|省|市|县|区)$/u, '')

const strings = (entity: WikidataEntity): string[] => {
  const labels = Object.values(entity.labels ?? {}).map((item) => item.value)
  const aliases = Object.values(entity.aliases ?? {}).flatMap((items) => items.map((item) => item.value))
  return [...new Set([...labels, ...aliases].filter((value): value is string => Boolean(value)))]
}

const preferredName = (entity: WikidataEntity, fallback: string): string => {
  const languageOrder = ['zh-hans', 'zh', 'zh-hant', 'en']
  for (const language of languageOrder) {
    const value = entity.labels?.[language]?.value
    if (value) return value
  }
  return strings(entity)[0] ?? fallback
}

const description = (entity: WikidataEntity): string =>
  entity.descriptions?.['zh-hans']?.value ??
  entity.descriptions?.zh?.value ??
  entity.descriptions?.['zh-hant']?.value ??
  entity.descriptions?.en?.value ??
  ''

const statements = (entity: WikidataEntity, property: string): Statement[] =>
  entity.claims?.[property] ?? []

const entityId = (snak: Snak | undefined): string | undefined => {
  const value = snak?.datavalue?.value
  if (typeof value !== 'object' || value === null || !('id' in value)) return undefined
  const id = (value as { id?: unknown }).id
  return typeof id === 'string' && /^Q\d+$/.test(id) ? id : undefined
}

const statementEntityIds = (entity: WikidataEntity, property: string): string[] =>
  statements(entity, property)
    .map((statement) => entityId(statement.mainsnak))
    .filter((id): id is string => id !== undefined)

type ParsedTime = { year: number; month?: number; day?: number }

const parseTime = (snak: Snak | undefined): ParsedTime | undefined => {
  const value = snak?.datavalue?.value
  if (typeof value !== 'object' || value === null || !('time' in value)) return undefined
  const time = (value as { time?: unknown }).time
  const precision = (value as { precision?: unknown }).precision
  if (typeof time !== 'string') return undefined
  const match = time.match(/^([+-])(\d{1,16})-(\d{2})-(\d{2})T/)
  if (!match?.[1] || !match[2] || !match[3] || !match[4]) return undefined
  const absoluteYear = Number.parseInt(match[2], 10)
  const year = match[1] === '-' ? -absoluteYear : absoluteYear
  if (!Number.isSafeInteger(year)) return undefined
  const numericPrecision = typeof precision === 'number' ? precision : 9
  return {
    year,
    ...(numericPrecision >= 10 ? { month: Number.parseInt(match[3], 10) } : {}),
    ...(numericPrecision >= 11 ? { day: Number.parseInt(match[4], 10) } : {}),
  }
}

const firstTime = (entity: WikidataEntity, property: string): ParsedTime | undefined =>
  statements(entity, property).map((statement) => parseTime(statement.mainsnak)).find(Boolean)

const qualifierYear = (statement: Statement, property: string): number | undefined =>
  statement.qualifiers?.[property]?.map(parseTime).find(Boolean)?.year

const coordinate = (entity: WikidataEntity): { latitude: number; longitude: number } | undefined => {
  for (const statement of statements(entity, 'P625')) {
    const value = statement.mainsnak?.datavalue?.value
    if (typeof value !== 'object' || value === null) continue
    const latitude = (value as { latitude?: unknown }).latitude
    const longitude = (value as { longitude?: unknown }).longitude
    if (typeof latitude === 'number' && typeof longitude === 'number') return { latitude, longitude }
  }
  return undefined
}

type EntityKind = 'person' | 'organization' | 'event' | 'place'

const supportsKind = (entity: WikidataEntity, kind: EntityKind): boolean => {
  if (kind === 'person') return statementEntityIds(entity, 'P31').includes(humanEntityId)
  if (kind === 'organization') return firstTime(entity, 'P571') !== undefined
  if (kind === 'event') return firstTime(entity, 'P585') !== undefined || firstTime(entity, 'P580') !== undefined
  return coordinate(entity) !== undefined
}

const scoreEntity = (
  entity: WikidataEntity,
  reference: string,
  kind: EntityKind,
  searchOrder: Map<string, number>,
): number => {
  if (!supportsKind(entity, kind)) return Number.NEGATIVE_INFINITY
  const target = normalize(reference)
  const names = strings(entity).map(normalize)
  const exact = names.includes(target)
  const placeEquivalent = kind === 'place' && names.some((name) => removePlaceSuffix(name) === removePlaceSuffix(target))
  if (!exact && !placeEquivalent) return Number.NEGATIVE_INFINITY
  let score = exact ? 100 : 72
  score += Math.max(0, 20 - (searchOrder.get(entity.id) ?? maximumSearchResults))
  if (kind === 'place') {
    const countries = statementEntityIds(entity, 'P17')
    const detail = description(entity)
    const primaryLabel = normalize(preferredName(entity, reference))
    if (primaryLabel === `${target}市`) score += 30
    if (countries.includes(chinaEntityId)) score += 60
    if (/中国|中华人民共和国/u.test(detail)) score += 10
    if (/美国|伊利诺伊|United States|Illinois/i.test(detail)) score -= 20
  }
  return score
}

const resolutionCache = new Map<string, Promise<WikidataResolution<WikidataEntity>>>()

const resolveEntity = (reference: string, kind: EntityKind): Promise<WikidataResolution<WikidataEntity>> => {
  const normalizedReference = reference.trim()
  const cacheKey = `${kind}:${normalizedReference}`
  const existing = resolutionCache.get(cacheKey)
  if (existing) return existing
  const pending = (async () => {
    if (!normalizedReference || /^https?:\/\//i.test(normalizedReference)) {
      return { reference: normalizedReference, ambiguous: false }
    }
    const queries = kind === 'place' && /[\p{Script=Han}]{2,6}/u.test(normalizedReference)
      ? [normalizedReference, `${normalizedReference}市`]
      : [normalizedReference]
    const idLists = await Promise.all(queries.map(search))
    const ids = [...new Set(idLists.flat())].slice(0, 16)
    const searchOrder = new Map(ids.map((id, index) => [id, index]))
    const ranked = (await fetchEntities(ids))
      .map((entity) => ({ entity, score: scoreEntity(entity, normalizedReference, kind, searchOrder) }))
      .filter((item) => Number.isFinite(item.score))
      .sort((first, second) => second.score - first.score)
    const first = ranked[0]
    const second = ranked[1]
    if (!first) return { reference: normalizedReference, ambiguous: false }
    if (second && first.score - second.score < 3) {
      return { reference: normalizedReference, ambiguous: true }
    }
    return { reference: normalizedReference, record: first.entity, ambiguous: false }
  })()
  resolutionCache.set(cacheKey, pending)
  pending.catch(() => resolutionCache.delete(cacheKey))
  return pending
}

const sourceFor = (entity: WikidataEntity, dataset: string, fact: string, suffix = ''): SourceRecord => ({
  institution: 'Wikimedia Foundation',
  dataset,
  recordId: entity.id,
  fact,
  snapshot: new Date().toISOString(),
  url: `https://www.wikidata.org/wiki/${entity.id}${suffix}`,
  verificationStatus: 'official_live',
  entityLinkMethod: 'ranked_search_unique',
})

const buildRoles = async (entity: WikidataEntity, personName: string): Promise<RoleRecord[]> => {
  const candidates = statements(entity, 'P39').map((statement, index) => ({
    statement,
    index,
    roleId: entityId(statement.mainsnak),
    startYear: qualifierYear(statement, 'P580'),
    endYear: qualifierYear(statement, 'P582'),
  })).filter((item): item is typeof item & { roleId: string; startYear: number; endYear: number } =>
    item.roleId !== undefined && item.startYear !== undefined && item.endYear !== undefined,
  )
  const roleEntities = await fetchEntities(candidates.map((item) => item.roleId))
  const labels = new Map(roleEntities.map((role) => [role.id, preferredName(role, role.id)]))
  return candidates.map((item) => {
    const title = labels.get(item.roleId) ?? item.roleId
    return {
      title,
      startYear: item.startYear,
      endYear: item.endYear,
      source: {
        ...sourceFor(
          entity,
          'Wikidata · P39 任职与 P580/P582 起止时间限定符',
          `${personName} · ${title} · ${item.startYear}—${item.endYear}`,
          '#P39',
        ),
        recordId: `${entity.id}:P39:${item.index}`,
      },
    }
  })
}

const personFromEntity = async (entity: WikidataEntity, reference: string): Promise<PersonRecord> => {
  const name = preferredName(entity, reference)
  const birth = firstTime(entity, 'P569')
  const death = firstTime(entity, 'P570')
  const roles = await buildRoles(entity, name)
  return {
    id: `wikidata-person-${entity.id}`,
    name,
    aliases: [...new Set([...strings(entity).filter((value) => value !== name), reference])],
    birthYear: birth?.year,
    deathYear: death?.year,
    roles,
    source: sourceFor(entity, 'Wikidata · 人物 P569/P570', `${name} · ${birth?.year ?? '?'}—${death?.year ?? '?'}`),
  }
}

const organizationFromEntity = (entity: WikidataEntity, reference: string): OrganizationRecord => {
  const name = preferredName(entity, reference)
  const founded = firstTime(entity, 'P571')
  return {
    id: `wikidata-organization-${entity.id}`,
    name,
    aliases: [...new Set([...strings(entity).filter((value) => value !== name), reference])],
    foundedYear: founded?.year,
    source: sourceFor(entity, 'Wikidata · P571 成立时间', `${name} · 成立于 ${founded?.year ?? '?'} 年`),
  }
}

const eventFromEntity = (entity: WikidataEntity, reference: string): EventRecord | undefined => {
  const name = preferredName(entity, reference)
  const time = firstTime(entity, 'P585') ?? firstTime(entity, 'P580')
  if (!time) return undefined
  const date = [time.year, time.month, time.day].filter((value) => value !== undefined).join('-')
  return {
    id: `wikidata-event-${entity.id}`,
    name,
    aliases: [...new Set([...strings(entity).filter((value) => value !== name), reference])],
    year: time.year,
    month: time.month,
    day: time.day,
    places: [],
    source: sourceFor(entity, 'Wikidata · P585/P580 事件时间', `${name} · ${date}`),
  }
}

const placeFromEntity = (entity: WikidataEntity, reference: string): PlaceRecord | undefined => {
  const name = preferredName(entity, reference)
  const point = coordinate(entity)
  if (!point) return undefined
  return {
    id: `wikidata-place-${entity.id}`,
    name: reference,
    aliases: [...new Set([...strings(entity).filter((value) => value !== reference), name])],
    latitude: point.latitude,
    longitude: point.longitude,
    source: sourceFor(entity, 'Wikidata · P625 坐标', `${name} · ${point.latitude}, ${point.longitude}`),
  }
}

const resolveMany = async <T>(
  references: string[],
  kind: EntityKind,
  convert: (entity: WikidataEntity, reference: string) => T | undefined | Promise<T | undefined>,
): Promise<Array<WikidataResolution<T>>> =>
  Promise.all([...new Set(references.map((value) => value.trim()).filter(Boolean))].map(async (reference) => {
    const result = await resolveEntity(reference, kind)
    return {
      reference,
      ambiguous: result.ambiguous,
      record: result.record ? await convert(result.record, reference) : undefined,
    }
  }))

export const resolveWikidataPeople = (references: string[]): Promise<Array<WikidataResolution<PersonRecord>>> =>
  resolveMany(references, 'person', personFromEntity)

export const resolveWikidataOrganizations = (
  references: string[],
): Promise<Array<WikidataResolution<OrganizationRecord>>> =>
  resolveMany(references, 'organization', organizationFromEntity)

export const resolveWikidataEvents = (references: string[]): Promise<Array<WikidataResolution<EventRecord>>> =>
  resolveMany(references, 'event', eventFromEntity)

export const resolveWikidataPlaces = (references: string[]): Promise<Array<WikidataResolution<PlaceRecord>>> =>
  resolveMany(references, 'place', placeFromEntity)

export const wikidataApiEndpoint = apiEndpoint

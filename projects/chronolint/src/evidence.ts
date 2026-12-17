import { resolveShlOrganizations, resolveShlPeople, OfficialDataError } from './shl.js'
import type { EvidenceCandidates } from './candidates.js'
import type {
  EvidenceBundle,
  EvidenceLookupSummary,
  OrganizationRecord,
  PersonRecord,
} from './types.js'
import {
  resolveWikidataEvents,
  resolveWikidataOrganizations,
  resolveWikidataPeople,
  resolveWikidataPlaces,
  WikidataError,
} from './wikidata.js'

type ProviderResult<T> = { value: T; error?: undefined } | { value?: undefined; error: string }

export type EvidenceProgress = {
  institution: string
  dataset: string
  status: 'ok' | 'unavailable'
  candidateLookupsCompleted: number
  candidateLookupsTotal: number
  error?: string
}

export type EvidenceProgressHandler = (progress: EvidenceProgress) => void

const safely = async <T>(task: Promise<T>): Promise<ProviderResult<T>> => {
  try {
    return { value: await task }
  } catch (error) {
    if (error instanceof OfficialDataError || error instanceof WikidataError) {
      return { error: error.message }
    }
    return { error: '证据提供方返回未识别错误。' }
  }
}

const unique = (values: string[]): string[] => [...new Set(values)]

const indexShl = <T extends { reference: string; records: unknown[] }>(items: T[] | undefined): Map<string, T> =>
  new Map((items ?? []).map((item) => [item.reference, item]))

const indexWikidata = <T extends { reference: string }>(items: T[] | undefined): Map<string, T> =>
  new Map((items ?? []).map((item) => [item.reference, item]))

const mergePerson = (shl: PersonRecord, wikidata: PersonRecord | undefined, reference: string): PersonRecord => ({
  ...shl,
  aliases: unique([
    ...shl.aliases,
    ...(wikidata?.aliases ?? []),
    ...(reference === shl.name ? [] : [reference]),
  ]),
  birthYear: shl.birthYear ?? wikidata?.birthYear,
  deathYear: shl.deathYear ?? wikidata?.deathYear,
  roles: wikidata?.roles ?? shl.roles,
})

const mergeOrganization = (
  shl: OrganizationRecord,
  wikidata: OrganizationRecord | undefined,
  reference: string,
): OrganizationRecord => ({
  ...shl,
  aliases: unique([
    ...shl.aliases,
    ...(wikidata?.aliases ?? []),
    ...(reference === shl.name ? [] : [reference]),
  ]),
})

type TypeLookup = {
  requested: string[]
  matched: string[]
  ambiguous: string[]
  notFound: string[]
}

const lookup = (requested: string[]): TypeLookup => ({
  requested,
  matched: [],
  ambiguous: [],
  notFound: [],
})

const assertProviderCoverage = (
  candidates: EvidenceCandidates,
  shlPeople: ProviderResult<unknown>,
  shlOrganizations: ProviderResult<unknown>,
  wikidataPeople: ProviderResult<unknown>,
  wikidataOrganizations: ProviderResult<unknown>,
  wikidataEvents: ProviderResult<unknown>,
  wikidataPlaces: ProviderResult<unknown>,
): void => {
  const missing: string[] = []
  if (candidates.people.length > 0 && shlPeople.error && wikidataPeople.error) missing.push('人物')
  if (candidates.organizations.length > 0 && shlOrganizations.error && wikidataOrganizations.error) missing.push('机构')
  if (candidates.events.length > 0 && wikidataEvents.error) missing.push('事件')
  if (candidates.places.length > 0 && wikidataPlaces.error) missing.push('地点')
  if (missing.length > 0) {
    throw new OfficialDataError(`无法查询${missing.join('、')}证据；服务没有把上游故障伪装成“未找到”。`)
  }
}

export const loadLiveEvidence = async (
  candidates: EvidenceCandidates,
  onProgress?: EvidenceProgressHandler,
): Promise<EvidenceBundle> => {
  const candidateLookupsTotal =
    candidates.people.length * 2 +
    candidates.organizations.length * 2 +
    candidates.events.length +
    candidates.places.length
  let candidateLookupsCompleted = 0
  const tracked = async <T>(
    task: Promise<T>,
    institution: string,
    dataset: string,
    candidateCount: number,
  ): Promise<ProviderResult<T>> => {
    const result = await safely(task)
    candidateLookupsCompleted += candidateCount
    if (candidateCount > 0) {
      onProgress?.({
        institution,
        dataset,
        status: result.error ? 'unavailable' : 'ok',
        candidateLookupsCompleted,
        candidateLookupsTotal,
        ...(result.error ? { error: result.error } : {}),
      })
    }
    return result
  }

  const [
    shlPeopleResult,
    shlOrganizationsResult,
    wikidataPeopleResult,
    wikidataOrganizationsResult,
    wikidataEventsResult,
    wikidataPlacesResult,
  ] = await Promise.all([
    tracked(resolveShlPeople(candidates.people), '上海图书馆', '人名规范库', candidates.people.length),
    tracked(resolveShlOrganizations(candidates.organizations), '上海图书馆', '机构规范库', candidates.organizations.length),
    tracked(resolveWikidataPeople(candidates.people), 'Wikimedia Foundation', 'Wikidata 人物与任职声明', candidates.people.length),
    tracked(resolveWikidataOrganizations(candidates.organizations), 'Wikimedia Foundation', 'Wikidata 机构成立声明', candidates.organizations.length),
    tracked(resolveWikidataEvents(candidates.events), 'Wikimedia Foundation', 'Wikidata 事件时间声明', candidates.events.length),
    tracked(resolveWikidataPlaces(candidates.places), 'Wikimedia Foundation', 'Wikidata 地点坐标声明', candidates.places.length),
  ])

  assertProviderCoverage(
    candidates,
    shlPeopleResult,
    shlOrganizationsResult,
    wikidataPeopleResult,
    wikidataOrganizationsResult,
    wikidataEventsResult,
    wikidataPlacesResult,
  )

  const shlPeople = indexShl(shlPeopleResult.value)
  const shlOrganizations = indexShl(shlOrganizationsResult.value)
  const wikidataPeople = indexWikidata(wikidataPeopleResult.value)
  const wikidataOrganizations = indexWikidata(wikidataOrganizationsResult.value)
  const wikidataEvents = indexWikidata(wikidataEventsResult.value)
  const wikidataPlaces = indexWikidata(wikidataPlacesResult.value)

  const peopleLookup = lookup(candidates.people)
  const organizationLookup = lookup(candidates.organizations)
  const eventLookup = lookup(candidates.events)
  const placeLookup = lookup(candidates.places)
  const people: PersonRecord[] = []
  const organizations: OrganizationRecord[] = []

  for (const reference of candidates.people) {
    const shl = shlPeople.get(reference)?.records as PersonRecord[] | undefined
    const wikidata = wikidataPeople.get(reference)
    const shlRecord = shl?.length === 1 ? shl[0] : undefined
    const wikidataRecord = wikidata?.record
    const record = shlRecord ? mergePerson(shlRecord, wikidataRecord, reference) : wikidataRecord
    if (record) {
      if (!people.some((item) => item.id === record.id)) people.push(record)
      peopleLookup.matched.push(reference)
    } else if ((shl?.length ?? 0) > 1 || wikidata?.ambiguous) {
      peopleLookup.ambiguous.push(reference)
    } else {
      peopleLookup.notFound.push(reference)
    }
  }

  for (const reference of candidates.organizations) {
    const shl = shlOrganizations.get(reference)?.records as OrganizationRecord[] | undefined
    const wikidata = wikidataOrganizations.get(reference)
    const shlRecord = shl?.length === 1 ? shl[0] : undefined
    const wikidataRecord = wikidata?.record
    const record = shlRecord?.foundedYear !== undefined
      ? mergeOrganization(shlRecord, wikidataRecord, reference)
      : wikidataRecord ?? shlRecord
    if (record) {
      if (!organizations.some((item) => item.id === record.id)) organizations.push(record)
      organizationLookup.matched.push(reference)
    } else if ((shl?.length ?? 0) > 1 || wikidata?.ambiguous) {
      organizationLookup.ambiguous.push(reference)
    } else {
      organizationLookup.notFound.push(reference)
    }
  }

  const events = candidates.events.flatMap((reference) => {
    const result = wikidataEvents.get(reference)
    if (result?.record) {
      eventLookup.matched.push(reference)
      return [result.record]
    }
    if (result?.ambiguous) eventLookup.ambiguous.push(reference)
    else eventLookup.notFound.push(reference)
    return []
  })

  const places = candidates.places.flatMap((reference) => {
    const result = wikidataPlaces.get(reference)
    if (result?.record) {
      placeLookup.matched.push(reference)
      return [result.record]
    }
    if (result?.ambiguous) placeLookup.ambiguous.push(reference)
    else placeLookup.notFound.push(reference)
    return []
  })

  const byType: Record<'people' | 'organizations' | 'events' | 'places', TypeLookup> = {
    people: peopleLookup,
    organizations: organizationLookup,
    events: eventLookup,
    places: placeLookup,
  }
  const providerResults = [
    { institution: '上海图书馆', dataset: '人名规范库', requested: candidates.people.length > 0, result: shlPeopleResult },
    { institution: '上海图书馆', dataset: '机构规范库', requested: candidates.organizations.length > 0, result: shlOrganizationsResult },
    { institution: 'Wikimedia Foundation', dataset: 'Wikidata 人物与任职声明', requested: candidates.people.length > 0, result: wikidataPeopleResult },
    { institution: 'Wikimedia Foundation', dataset: 'Wikidata 机构成立声明', requested: candidates.organizations.length > 0, result: wikidataOrganizationsResult },
    { institution: 'Wikimedia Foundation', dataset: 'Wikidata 事件时间声明', requested: candidates.events.length > 0, result: wikidataEventsResult },
    { institution: 'Wikimedia Foundation', dataset: 'Wikidata 地点坐标声明', requested: candidates.places.length > 0, result: wikidataPlacesResult },
  ]
  const providers: NonNullable<EvidenceLookupSummary['providers']> = providerResults.map((provider) => ({
    institution: provider.institution,
    dataset: provider.dataset,
    status: provider.requested ? (provider.result.error ? 'unavailable' : 'ok') : 'not_requested',
    ...(provider.result.error ? { error: provider.result.error } : {}),
  }))
  const warnings = providers.flatMap((provider) =>
    provider.error ? [`${provider.institution} ${provider.dataset}：${provider.error}`] : [],
  )

  return {
    id: 'chronolint-live-evidence-v2',
    label: '上海图书馆规范数据 + Wikidata 可追溯声明 · 实时查询',
    version: new Date().toISOString(),
    mode: 'official_live',
    people,
    organizations,
    events,
    places,
    distances: [],
    lookup: {
      requested: unique(Object.values(byType).flatMap((item) => item.requested)),
      matched: unique(Object.values(byType).flatMap((item) => item.matched)),
      ambiguous: unique(Object.values(byType).flatMap((item) => item.ambiguous)),
      notFound: unique(Object.values(byType).flatMap((item) => item.notFound)),
      byType,
      providers,
    },
    warnings,
  }
}

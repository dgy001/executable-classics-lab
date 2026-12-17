import type {
  CompileRequest,
  DistanceRecord,
  EvidenceBundle,
  EventRecord,
  OrganizationRecord,
  PersonRecord,
  PlaceRecord,
  RoleRecord,
  SourceRecord,
  StructuredClaimInput,
} from './types.js'

export const MAX_BODY_BYTES = 262_144
export const MAX_TEXT_CHARACTERS = 50_000
export const MAX_CLAIMS = 1_000
export const MAX_EVIDENCE_RECORDS = 5_000

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const requireObject = (value: unknown, path: string): Record<string, unknown> => {
  if (!isObject(value)) throw new ApiError(422, 'INVALID_REQUEST', `${path} 必须是对象。`)
  return value
}

const requireString = (value: unknown, path: string, maxLength = 500): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ApiError(422, 'INVALID_REQUEST', `${path} 必须是非空字符串。`)
  }
  if (value.length > maxLength) {
    throw new ApiError(422, 'INVALID_REQUEST', `${path} 长度不能超过 ${maxLength}。`)
  }
  return value.trim()
}

const optionalString = (value: unknown, path: string, maxLength = 2_000): string | undefined => {
  if (value === undefined) return undefined
  return requireString(value, path, maxLength)
}

const requireInteger = (
  value: unknown,
  path: string,
  minimum: number,
  maximum: number,
): number => {
  if (!Number.isInteger(value) || (value as number) < minimum || (value as number) > maximum) {
    throw new ApiError(
      422,
      'INVALID_REQUEST',
      `${path} 必须是 ${minimum} 到 ${maximum} 之间的整数。`,
    )
  }
  return value as number
}

const optionalInteger = (
  value: unknown,
  path: string,
  minimum: number,
  maximum: number,
): number | undefined =>
  value === undefined ? undefined : requireInteger(value, path, minimum, maximum)

const optionalNumber = (
  value: unknown,
  path: string,
  minimum: number,
  maximum: number,
): number | undefined => {
  if (value === undefined) return undefined
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) {
    throw new ApiError(
      422,
      'INVALID_REQUEST',
      `${path} 必须是 ${minimum} 到 ${maximum} 之间的有限数字。`,
    )
  }
  return value
}

const parseStringArray = (value: unknown, path: string, maxItems = 100): string[] => {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new ApiError(422, 'INVALID_REQUEST', `${path} 必须是最多 ${maxItems} 项的字符串数组。`)
  }
  return value.map((item, index) => requireString(item, `${path}[${index}]`, 200))
}

const parseSource = (value: unknown, path: string): SourceRecord => {
  const source = requireObject(value, path)
  return {
    institution: requireString(source.institution, `${path}.institution`, 200),
    dataset: requireString(source.dataset, `${path}.dataset`, 200),
    recordId: requireString(source.recordId, `${path}.recordId`, 300),
    fact: requireString(source.fact, `${path}.fact`, 2_000),
    snapshot: optionalString(source.snapshot, `${path}.snapshot`, 200),
    url: optionalString(source.url, `${path}.url`, 2_000),
    verificationStatus: 'client_supplied',
    entityLinkMethod: 'client_supplied',
  }
}

const parseRole = (value: unknown, path: string): RoleRecord => {
  const role = requireObject(value, path)
  const startYear = requireInteger(role.startYear, `${path}.startYear`, -10_000, 10_000)
  const endYear = requireInteger(role.endYear, `${path}.endYear`, -10_000, 10_000)
  if (startYear > endYear) {
    throw new ApiError(422, 'INVALID_REQUEST', `${path}.startYear 不能晚于 endYear。`)
  }
  return {
    title: requireString(role.title, `${path}.title`, 300),
    startYear,
    endYear,
    place: optionalString(role.place, `${path}.place`, 200),
    source: parseSource(role.source, `${path}.source`),
  }
}

const parseRoles = (value: unknown, path: string): RoleRecord[] => {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 200) {
    throw new ApiError(422, 'INVALID_REQUEST', `${path} 必须是最多 200 项的任职数组。`)
  }
  return value.map((item, index) => parseRole(item, `${path}[${index}]`))
}

const parsePerson = (value: unknown, path: string): PersonRecord => {
  const person = requireObject(value, path)
  const birthYear = optionalInteger(person.birthYear, `${path}.birthYear`, -10_000, 10_000)
  const deathYear = optionalInteger(person.deathYear, `${path}.deathYear`, -10_000, 10_000)
  if (birthYear !== undefined && deathYear !== undefined && birthYear > deathYear) {
    throw new ApiError(422, 'INVALID_REQUEST', `${path}.birthYear 不能晚于 deathYear。`)
  }
  return {
    id: requireString(person.id, `${path}.id`, 300),
    name: requireString(person.name, `${path}.name`, 300),
    aliases: parseStringArray(person.aliases, `${path}.aliases`, 100),
    birthYear,
    deathYear,
    roles: parseRoles(person.roles, `${path}.roles`),
    source: parseSource(person.source, `${path}.source`),
  }
}

const parseOrganization = (value: unknown, path: string): OrganizationRecord => {
  const organization = requireObject(value, path)
  return {
    id: requireString(organization.id, `${path}.id`, 300),
    name: requireString(organization.name, `${path}.name`, 300),
    aliases: parseStringArray(organization.aliases, `${path}.aliases`, 100),
    foundedYear: optionalInteger(
      organization.foundedYear,
      `${path}.foundedYear`,
      -10_000,
      10_000,
    ),
    place: optionalString(organization.place, `${path}.place`, 200),
    source: parseSource(organization.source, `${path}.source`),
  }
}

const parseEvent = (value: unknown, path: string): EventRecord => {
  const event = requireObject(value, path)
  return {
    id: requireString(event.id, `${path}.id`, 300),
    name: requireString(event.name, `${path}.name`, 300),
    aliases: parseStringArray(event.aliases, `${path}.aliases`, 100),
    year: requireInteger(event.year, `${path}.year`, -10_000, 10_000),
    month: optionalInteger(event.month, `${path}.month`, 1, 12),
    day: optionalInteger(event.day, `${path}.day`, 1, 31),
    places: parseStringArray(event.places, `${path}.places`, 100),
    source: parseSource(event.source, `${path}.source`),
  }
}

const parsePlace = (value: unknown, path: string): PlaceRecord => {
  const place = requireObject(value, path)
  return {
    id: requireString(place.id, `${path}.id`, 300),
    name: requireString(place.name, `${path}.name`, 300),
    aliases: parseStringArray(place.aliases, `${path}.aliases`, 100),
    latitude: optionalNumber(place.latitude, `${path}.latitude`, -90, 90),
    longitude: optionalNumber(place.longitude, `${path}.longitude`, -180, 180),
    source: place.source === undefined ? undefined : parseSource(place.source, `${path}.source`),
  }
}

const parseDistance = (value: unknown, path: string): DistanceRecord => {
  const distance = requireObject(value, path)
  return {
    from: requireString(distance.from, `${path}.from`, 300),
    to: requireString(distance.to, `${path}.to`, 300),
    kilometers:
      optionalNumber(distance.kilometers, `${path}.kilometers`, 0, 50_000) ??
      (() => {
        throw new ApiError(422, 'INVALID_REQUEST', `${path}.kilometers 必须存在。`)
      })(),
  }
}

const parseArray = <T>(
  value: unknown,
  path: string,
  parser: (item: unknown, itemPath: string) => T,
): T[] => {
  if (value === undefined) return []
  if (!Array.isArray(value)) {
    throw new ApiError(422, 'INVALID_REQUEST', `${path} 必须是数组。`)
  }
  return value.map((item, index) => parser(item, `${path}[${index}]`))
}

const assertUniqueIds = (records: Array<{ id: string }>, path: string): void => {
  const seen = new Set<string>()
  for (const record of records) {
    if (seen.has(record.id)) {
      throw new ApiError(422, 'INVALID_REQUEST', `${path} 中存在重复 id：${record.id}。`)
    }
    seen.add(record.id)
  }
}

export const parseEvidenceBundle = (value: unknown): EvidenceBundle => {
  const evidence = requireObject(value, 'evidence')
  const people = parseArray(evidence.people, 'evidence.people', parsePerson)
  const organizations = parseArray(
    evidence.organizations,
    'evidence.organizations',
    parseOrganization,
  )
  const events = parseArray(evidence.events, 'evidence.events', parseEvent)
  const places = parseArray(evidence.places, 'evidence.places', parsePlace)
  const distances = parseArray(evidence.distances, 'evidence.distances', parseDistance)
  const recordCount = people.length + organizations.length + events.length + places.length
  if (recordCount > MAX_EVIDENCE_RECORDS) {
    throw new ApiError(
      413,
      'EVIDENCE_TOO_LARGE',
      `证据实体总数不能超过 ${MAX_EVIDENCE_RECORDS}。`,
    )
  }
  assertUniqueIds(people, 'evidence.people')
  assertUniqueIds(organizations, 'evidence.organizations')
  assertUniqueIds(events, 'evidence.events')
  assertUniqueIds(places, 'evidence.places')

  return {
    id: requireString(evidence.id, 'evidence.id', 300),
    label: requireString(evidence.label, 'evidence.label', 500),
    version: requireString(evidence.version, 'evidence.version', 200),
    mode: 'client_supplied',
    people,
    organizations,
    events,
    places,
    distances,
  }
}

const parseStructuredClaim = (value: unknown, path: string): StructuredClaimInput => {
  const claim = requireObject(value, path)
  const sentence = requireString(claim.sentence, `${path}.sentence`, 10_000)
  const start = optionalInteger(claim.start, `${path}.start`, 0, MAX_TEXT_CHARACTERS)
  const end = optionalInteger(claim.end, `${path}.end`, 0, MAX_TEXT_CHARACTERS)
  if (start !== undefined && end !== undefined && start > end) {
    throw new ApiError(422, 'INVALID_REQUEST', `${path}.start 不能大于 end。`)
  }
  return {
    id: optionalString(claim.id, `${path}.id`, 300),
    sentence,
    start,
    end,
    year: optionalInteger(claim.year, `${path}.year`, -10_000, 10_000),
    month: optionalInteger(claim.month, `${path}.month`, 1, 12),
    day: optionalInteger(claim.day, `${path}.day`, 1, 31),
    people: parseStringArray(claim.people, `${path}.people`, 100),
    organizations: parseStringArray(claim.organizations, `${path}.organizations`, 100),
    events: parseStringArray(claim.events, `${path}.events`, 100),
    places: parseStringArray(claim.places, `${path}.places`, 100),
    roleMention: optionalString(claim.roleMention, `${path}.roleMention`, 300),
    confidence: optionalNumber(claim.confidence, `${path}.confidence`, 0, 1),
  }
}

export const parseCompileRequest = (value: unknown): CompileRequest => {
  const request = requireObject(value, 'request')
  const hasText = request.text !== undefined
  const hasClaims = request.claims !== undefined
  if (hasText === hasClaims) {
    throw new ApiError(
      422,
      'INVALID_REQUEST',
      '必须且只能提供 text 或 claims 其中之一。',
    )
  }

  let text: string | undefined
  if (hasText) {
    text = requireString(request.text, 'text', MAX_TEXT_CHARACTERS)
  }

  let claims: StructuredClaimInput[] | undefined
  if (hasClaims) {
    if (!Array.isArray(request.claims) || request.claims.length === 0) {
      throw new ApiError(422, 'INVALID_REQUEST', 'claims 必须是非空数组。')
    }
    if (request.claims.length > MAX_CLAIMS) {
      throw new ApiError(413, 'CLAIMS_TOO_LARGE', `claims 不能超过 ${MAX_CLAIMS} 条。`)
    }
    claims = request.claims.map((claim, index) => parseStructuredClaim(claim, `claims[${index}]`))
  }

  let evidenceMode: CompileRequest['evidenceMode']
  if (request.evidenceMode !== undefined) {
    if (request.evidenceMode !== 'official_live' && request.evidenceMode !== 'fixture') {
      throw new ApiError(
        422,
        'INVALID_REQUEST',
        'evidenceMode 只能是 official_live 或 fixture。',
      )
    }
    evidenceMode = request.evidenceMode
  }
  if (request.evidence !== undefined && evidenceMode !== undefined) {
    throw new ApiError(422, 'INVALID_REQUEST', 'evidence 与 evidenceMode 不能同时提供。')
  }

  return {
    text,
    claims,
    evidence: request.evidence === undefined ? undefined : parseEvidenceBundle(request.evidence),
    evidenceMode,
  }
}

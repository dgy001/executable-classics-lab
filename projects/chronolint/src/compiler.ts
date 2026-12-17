import { bundledEvidence } from './data.js'
import type {
  Claim,
  CompilationResult,
  Diagnostic,
  EvidenceBundle,
  EventRecord,
  OrganizationRecord,
  PersonRecord,
  PlaceRecord,
  Severity,
  StructuredClaimInput,
} from './types.js'

const severityRank: Record<Severity, number> = {
  error: 4,
  warning: 3,
  unknown: 2,
  verified: 1,
}

const matchesEntity = (text: string, name: string, aliases: string[]): boolean =>
  [name, ...aliases].some((candidate) => text.includes(candidate))

const findEntities = <T extends { name: string; aliases: string[] }>(text: string, records: T[]): T[] =>
  records.filter((record) => matchesEntity(text, record.name, record.aliases))

const resolveReferences = <T extends { id: string; name: string; aliases: string[] }>(
  references: string[] | undefined,
  records: T[],
): { linked: T[]; unresolved: string[] } => {
  const linked: T[] = []
  const unresolved: string[] = []

  for (const reference of references ?? []) {
    const record = records.find(
      (candidate) =>
        candidate.id === reference ||
        candidate.name === reference ||
        candidate.aliases.includes(reference),
    )
    if (record && !linked.some((item) => item.id === record.id)) linked.push(record)
    else if (!record) unresolved.push(reference)
  }

  return { linked, unresolved }
}

export const extractClaims = (text: string, evidence = bundledEvidence): Claim[] => {
  const claims: Claim[] = []
  const sentencePattern = /[^。！？；\n]+[。！？；]?/g
  let match: RegExpExecArray | null

  while ((match = sentencePattern.exec(text)) !== null) {
    const raw = match[0]
    const leading = raw.length - raw.trimStart().length
    const sentence = raw.trim()
    if (!sentence) continue

    const date = sentence.match(/(\d{3,4})年(?:\s*(\d{1,2})月)?(?:\s*(\d{1,2})日)?/)
    const people = findEntities<PersonRecord>(sentence, evidence.people)
    const organizations = findEntities<OrganizationRecord>(sentence, evidence.organizations)
    const events = findEntities<EventRecord>(sentence, evidence.events)
    const places = findEntities<PlaceRecord>(sentence, evidence.places)
    const roleMention = people
      .flatMap((person) => person.roles)
      .find((role) => sentence.includes(role.title))?.title
    const linkedCount = people.length + organizations.length + events.length + places.length

    claims.push({
      id: `claim-${claims.length + 1}`,
      sentence,
      start: match.index + leading,
      end: match.index + raw.length,
      year: date ? Number(date[1]) : undefined,
      month: date?.[2] ? Number(date[2]) : undefined,
      day: date?.[3] ? Number(date[3]) : undefined,
      people,
      organizations,
      events,
      places,
      unresolvedReferences: [],
      roleMention,
      confidence: linkedCount > 0 && date ? 0.96 : linkedCount > 0 ? 0.76 : 0.42,
    })
  }

  return claims
}

export const linkStructuredClaims = (
  inputs: StructuredClaimInput[],
  evidence = bundledEvidence,
): Claim[] =>
  inputs.map((input, index) => {
    const people = resolveReferences(input.people, evidence.people)
    const organizations = resolveReferences(input.organizations, evidence.organizations)
    const events = resolveReferences(input.events, evidence.events)
    const places = resolveReferences(input.places, evidence.places)
    const unresolvedReferences = [
      ...people.unresolved,
      ...organizations.unresolved,
      ...events.unresolved,
      ...places.unresolved,
    ]

    return {
      id: input.id ?? `claim-${index + 1}`,
      sentence: input.sentence,
      start: input.start ?? 0,
      end: input.end ?? input.sentence.length,
      year: input.year,
      month: input.month,
      day: input.day,
      people: people.linked,
      organizations: organizations.linked,
      events: events.linked,
      places: places.linked,
      unresolvedReferences,
      roleMention: input.roleMention,
      confidence: input.confidence ?? (unresolvedReferences.length === 0 ? 1 : 0.5),
    }
  })

const createDiagnostic = (
  claim: Claim,
  index: number,
  details: Omit<Diagnostic, 'id' | 'claimId'>,
): Diagnostic => ({
  id: `${claim.id}-${details.code.toLowerCase()}-${index}`,
  claimId: claim.id,
  ...details,
})

const calendarDay = (claim: Claim): number | undefined => {
  if (!claim.year || !claim.month || !claim.day) return undefined
  return Math.floor(Date.UTC(claim.year, claim.month - 1, claim.day) / 86_400_000)
}

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180

const haversineKilometers = (from: PlaceRecord, to: PlaceRecord): number | undefined => {
  if (
    from.latitude === undefined ||
    from.longitude === undefined ||
    to.latitude === undefined ||
    to.longitude === undefined
  ) {
    return undefined
  }
  const earthRadius = 6371
  const latitudeDelta = toRadians(to.latitude - from.latitude)
  const longitudeDelta = toRadians(to.longitude - from.longitude)
  const firstLatitude = toRadians(from.latitude)
  const secondLatitude = toRadians(to.latitude)
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDelta / 2) ** 2
  return Math.round(earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

const distanceBetween = (
  from: PlaceRecord,
  to: PlaceRecord,
  evidence: EvidenceBundle,
): number | undefined => {
  const explicit = evidence.distances.find(
    (distance) =>
      (distance.from === from.id || distance.from === from.name) &&
      (distance.to === to.id || distance.to === to.name),
  )
  const reverse = evidence.distances.find(
    (distance) =>
      (distance.from === to.id || distance.from === to.name) &&
      (distance.to === from.id || distance.to === from.name),
  )
  return explicit?.kilometers ?? reverse?.kilometers ?? haversineKilometers(from, to)
}

const checkClaim = (claim: Claim): Diagnostic[] => {
  const diagnostics: Diagnostic[] = []
  let sequence = 0

  for (const person of claim.people) {
    if (claim.year !== undefined && person.deathYear !== undefined && claim.year > person.deathYear) {
      diagnostics.push(
        createDiagnostic(claim, sequence++, {
          code: 'E101',
          rule: 'POST_MORTEM',
          severity: 'error',
          title: '人物在去世后出现',
          summary: `${person.name}于 ${person.deathYear} 年去世，不可能参与 ${claim.year} 年的叙述事件。`,
          formula: `${claim.year} > ${person.deathYear} · claim.year > person.death`,
          nextStep: '核对人物身份、事件年份，或确认是否为同名人物。',
          evidence: [person.source],
        }),
      )
    }

    if (claim.year !== undefined && person.birthYear !== undefined && claim.year < person.birthYear) {
      diagnostics.push(
        createDiagnostic(claim, sequence++, {
          code: 'E102',
          rule: 'PRE_BIRTH',
          severity: 'error',
          title: '人物在出生前出现',
          summary: `${person.name}出生于 ${person.birthYear} 年，不可能参与 ${claim.year} 年的叙述事件。`,
          formula: `${claim.year} < ${person.birthYear} · claim.year < person.birth`,
          nextStep: '核对人物身份或年份。',
          evidence: [person.source],
        }),
      )
    }

    if (claim.roleMention && claim.year !== undefined) {
      const roles = person.roles.filter((candidate) => candidate.title === claim.roleMention)
      if (roles.length > 0) {
        const place = claim.places[0]?.name
        const compatibleRole = roles.find((role) =>
          claim.year !== undefined &&
          claim.year >= role.startYear &&
          claim.year <= role.endYear &&
          (place === undefined || role.place === undefined || place === role.place),
        )
        if (!compatibleRole) {
          const role = roles[0]
          if (!role) continue
          const outsideAllTerms = roles.every((candidate) =>
            claim.year !== undefined && (claim.year < candidate.startYear || claim.year > candidate.endYear),
          )
          const intervals = roles.map((candidate) =>
            candidate.startYear === candidate.endYear
              ? String(candidate.startYear)
              : `${candidate.startYear}—${candidate.endYear}`,
          ).join('、')
          diagnostics.push(
            createDiagnostic(claim, sequence++, {
              code: 'W201',
              rule: 'ROLE_CONFLICT',
              severity: 'warning',
              title: '任职身份与记录冲突',
              summary: `证据记录显示${person.name}担任“${role.title}”的时间为 ${intervals} 年${role.place ? `，地点为${role.place}` : ''}。`,
              formula: outsideAllTerms
                ? `${claim.year} ∉ ${roles.map((candidate) => `[${candidate.startYear}, ${candidate.endYear}]`).join(' ∪ ')}`
                : `${place} ≠ ${role.place}`,
              nextStep: '可能涉及署理、兼任或称谓沿用，需要核对任职原始记录。',
              evidence: [...roles.map((candidate) => candidate.source), person.source],
            }),
          )
        }
      }
    }
  }

  for (const organization of claim.organizations) {
    if (
      claim.year !== undefined &&
      organization.foundedYear !== undefined &&
      claim.year < organization.foundedYear
    ) {
      diagnostics.push(
        createDiagnostic(claim, sequence++, {
          code: 'E401',
          rule: 'PRE_FOUNDATION',
          severity: 'error',
          title: '机构在成立前出现',
          summary: `${organization.name}成立于 ${organization.foundedYear} 年，不可能在 ${claim.year} 年以该机构身份活动。`,
          formula: `${claim.year} < ${organization.foundedYear} · claim.year < organization.founded`,
          nextStep: '核对机构名称、前身关系或事件年份。',
          evidence: [organization.source],
        }),
      )
    }
  }

  for (const event of claim.events) {
    if (claim.year === undefined) continue
    const yearConflict = claim.year !== event.year
    const monthConflict = claim.month !== undefined && event.month !== undefined && claim.month !== event.month
    const dayConflict = claim.day !== undefined && event.day !== undefined && claim.day !== event.day
    if (yearConflict || monthConflict || dayConflict) {
      const canonicalDate = [event.year, event.month, event.day].filter((value) => value !== undefined).join('-')
      const claimDate = [claim.year, claim.month, claim.day].filter((value) => value !== undefined).join('-')
      diagnostics.push(
        createDiagnostic(claim, sequence++, {
          code: 'E301',
          rule: 'EVENT_TIME',
          severity: 'error',
          title: '事件日期与证据记录冲突',
          summary: `${event.name}的证据日期为 ${canonicalDate}，叙述日期为 ${claimDate}。`,
          formula: `${claimDate} ≠ ${canonicalDate}`,
          nextStep: '核对日期，或确认叙述指向的是前置活动而不是事件本身。',
          evidence: [event.source],
        }),
      )
    }
  }

  return diagnostics
}

const checkSpaceTime = (claims: Claim[], evidence: EvidenceBundle): Diagnostic[] => {
  const diagnostics: Diagnostic[] = []

  for (const person of evidence.people) {
    const appearances = claims.filter(
      (claim) => claim.people.some((candidate) => candidate.id === person.id) && claim.places.length > 0,
    )
    for (let firstIndex = 0; firstIndex < appearances.length; firstIndex += 1) {
      for (let secondIndex = firstIndex + 1; secondIndex < appearances.length; secondIndex += 1) {
        const first = appearances[firstIndex]
        const second = appearances[secondIndex]
        if (!first || !second) continue
        const firstDay = calendarDay(first)
        const secondDay = calendarDay(second)
        const firstPlace = first.places[0]
        const secondPlace = second.places[0]
        if (firstDay === undefined || secondDay === undefined || !firstPlace || !secondPlace) continue
        const dayGap = Math.abs(secondDay - firstDay)
        const distance = distanceBetween(firstPlace, secondPlace, evidence)
        if (firstPlace.id === secondPlace.id || dayGap > 1 || distance === undefined || distance < 300) continue

        diagnostics.push(
          createDiagnostic(second, 90 + diagnostics.length, {
            code: 'W501',
            rule: 'SPACE_TIME',
            severity: 'warning',
            title: '存在较强时空冲突',
            summary: `${person.name}在${dayGap === 0 ? '同一天' : `${dayGap} 天内`}分别出现在${firstPlace.name}和${secondPlace.name}，两地参考距离约 ${distance} 公里。`,
            formula: `${firstPlace.name} → ${secondPlace.name} · ${distance} km / ${dayGap} d`,
            nextStep: '核对日期精度、地点指代或同名人物问题。',
            evidence: [person.source, firstPlace.source, secondPlace.source].filter(
              (source): source is NonNullable<typeof source> => source !== undefined,
            ),
          }),
        )
      }
    }
  }

  return diagnostics
}

const compileLinkedClaims = (
  claims: Claim[],
  evidence: EvidenceBundle,
  inputMode: CompilationResult['inputMode'],
  extractor: CompilationResult['extractor'],
): CompilationResult => {
  const diagnostics = claims.flatMap(checkClaim)
  diagnostics.push(...checkSpaceTime(claims, evidence))

  for (const claim of claims) {
    if (diagnostics.some((item) => item.claimId === claim.id)) continue
    const hasLinkedFact =
      claim.year !== undefined &&
      (claim.people.length > 0 || claim.organizations.length > 0 || claim.events.length > 0)
    diagnostics.push(
      createDiagnostic(claim, 99, {
        code: hasLinkedFact ? 'V001' : 'U001',
        rule: hasLinkedFact ? 'CONSTRAINTS_PASSED' : 'INSUFFICIENT_DATA',
        severity: hasLinkedFact ? 'verified' : 'unknown',
        title: hasLinkedFact ? '通过当前硬约束' : '数据不足，无法判断',
        summary: hasLinkedFact
          ? '已链接实体与时间，未发现当前规则覆盖范围内的直接冲突。'
          : claim.unresolvedReferences.length > 0
            ? `未能链接以下引用：${claim.unresolvedReferences.join('、')}。这不代表叙述错误。`
            : '缺少可链接实体或关键时间字段；这不代表叙述错误。',
        formula: hasLinkedFact ? 'deterministic_conflicts = 0' : 'evidence_coverage = insufficient',
        nextStep: hasLinkedFact
          ? '仍需人工核对未结构化内容和证据本身。'
          : '补充明确实体、时间或证据记录。',
        evidence: hasLinkedFact
          ? [
              ...claim.people.map((item) => item.source),
              ...claim.organizations.map((item) => item.source),
              ...claim.events.map((item) => item.source),
              ...claim.places.map((item) => item.source).filter(
                (source): source is NonNullable<typeof source> => source !== undefined,
              ),
            ].slice(0, 3)
          : [],
      }),
    )
  }

  diagnostics.sort((first, second) => {
    const severityDifference = severityRank[second.severity] - severityRank[first.severity]
    if (severityDifference !== 0) return severityDifference
    return claims.findIndex((claim) => claim.id === first.claimId) - claims.findIndex((claim) => claim.id === second.claimId)
  })

  const counts: Record<Severity, number> = {
    error: diagnostics.filter((item) => item.severity === 'error').length,
    warning: diagnostics.filter((item) => item.severity === 'warning').length,
    verified: diagnostics.filter((item) => item.severity === 'verified').length,
    unknown: diagnostics.filter((item) => item.severity === 'unknown').length,
  }
  const linkedEntityIds = new Set(
    claims.flatMap((claim) => [
      ...claim.people.map((item) => item.id),
      ...claim.organizations.map((item) => item.id),
      ...claim.events.map((item) => item.id),
      ...claim.places.map((item) => item.id),
    ]),
  )
  const evidenceRecordCount =
    evidence.people.length + evidence.organizations.length + evidence.events.length + evidence.places.length

  return {
    apiVersion: 'v1',
    inputMode,
    extractor,
    evidence: {
      bundleId: evidence.id,
      label: evidence.label,
      version: evidence.version,
      mode: evidence.mode,
      ...(evidence.lookup === undefined ? {} : { lookup: evidence.lookup }),
    },
    claims,
    diagnostics,
    counts,
    coverage: {
      claimCount: claims.length,
      linkedClaimCount: claims.filter(
        (claim) => claim.people.length + claim.organizations.length + claim.events.length > 0,
      ).length,
      unknownClaimCount: counts.unknown,
      linkedEntityCount: linkedEntityIds.size,
      evidenceRecordCount,
    },
    integrityScore: Math.max(
      0,
      Math.round(100 - counts.error * 14 - counts.warning * 6 - counts.unknown * 2),
    ),
    limitations: [
      extractor === 'deterministic_grammar_v2'
        ? '原始文本使用确定性中文语法候选识别与证据字典链接，不是 LLM 抽取；隐含指代和复杂句仍可能漏抽。'
        : 'Claims 由调用方提供，本服务不验证抽取模型本身的正确性。',
      evidence.mode === 'fixture'
        ? '当前使用开发夹具，不是上海图书馆实时或已核验实体数据。'
        : evidence.mode === 'official_live'
          ? '实时证据按 source 分别来自上海图书馆规范数据或 Wikidata 声明；来源不同不会被合并冒充为同一数据集。'
          : '当前证据由调用方提供；ChronoLint 保留来源字段，但不替调用方证明来源真实性。',
      ...(evidence.warnings ?? []),
      'Verified 只表示通过当前数据与六类硬约束，不代表完整历史真实性。',
    ],
  }
}

export const compileText = (text: string, evidence = bundledEvidence): CompilationResult =>
  compileLinkedClaims(extractClaims(text, evidence), evidence, 'text', 'deterministic_grammar_v2')

export const compileStructuredClaims = (
  claims: StructuredClaimInput[],
  evidence = bundledEvidence,
): CompilationResult =>
  compileLinkedClaims(
    linkStructuredClaims(claims, evidence),
    evidence,
    'structured_claims',
    'caller_supplied_claims',
  )

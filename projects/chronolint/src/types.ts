export type Severity = 'error' | 'warning' | 'verified' | 'unknown'

export type VerificationStatus = 'fixture' | 'official_live' | 'verified' | 'client_supplied'

export type EvidenceMode = 'fixture' | 'client_supplied' | 'official_live'

export type EvidenceLookupSummary = {
  requested: string[]
  matched: string[]
  ambiguous: string[]
  notFound: string[]
  byType?: Partial<Record<'people' | 'organizations' | 'events' | 'places', {
    requested: string[]
    matched: string[]
    ambiguous: string[]
    notFound: string[]
  }>>
  providers?: Array<{
    institution: string
    dataset: string
    status: 'ok' | 'not_requested' | 'unavailable'
    error?: string
  }>
}

export type SourceRecord = {
  institution: string
  dataset: string
  recordId: string
  fact: string
  snapshot?: string
  url?: string
  verificationStatus: VerificationStatus
  entityLinkMethod?: 'fixture' | 'client_supplied' | 'exact_name_unique' | 'ranked_search_unique' | 'stable_uri'
}

export type RoleRecord = {
  title: string
  startYear: number
  endYear: number
  place?: string
  source: SourceRecord
}

export type PersonRecord = {
  id: string
  name: string
  aliases: string[]
  birthYear?: number
  deathYear?: number
  roles: RoleRecord[]
  source: SourceRecord
}

export type OrganizationRecord = {
  id: string
  name: string
  aliases: string[]
  foundedYear?: number
  place?: string
  source: SourceRecord
}

export type EventRecord = {
  id: string
  name: string
  aliases: string[]
  year: number
  month?: number
  day?: number
  places: string[]
  source: SourceRecord
}

export type PlaceRecord = {
  id: string
  name: string
  aliases: string[]
  latitude?: number
  longitude?: number
  source?: SourceRecord
}

export type DistanceRecord = {
  from: string
  to: string
  kilometers: number
}

export type EvidenceBundle = {
  id: string
  label: string
  version: string
  mode: EvidenceMode
  people: PersonRecord[]
  organizations: OrganizationRecord[]
  events: EventRecord[]
  places: PlaceRecord[]
  distances: DistanceRecord[]
  lookup?: EvidenceLookupSummary
  warnings?: string[]
}

export type StructuredClaimInput = {
  id?: string
  sentence: string
  start?: number
  end?: number
  year?: number
  month?: number
  day?: number
  people?: string[]
  organizations?: string[]
  events?: string[]
  places?: string[]
  roleMention?: string
  confidence?: number
}

export type Claim = {
  id: string
  sentence: string
  start: number
  end: number
  year?: number
  month?: number
  day?: number
  people: PersonRecord[]
  organizations: OrganizationRecord[]
  events: EventRecord[]
  places: PlaceRecord[]
  unresolvedReferences: string[]
  roleMention?: string
  confidence: number
}

export type DiagnosticCode =
  | 'E101'
  | 'E102'
  | 'W201'
  | 'E301'
  | 'E401'
  | 'W501'
  | 'V001'
  | 'U001'

export type Diagnostic = {
  id: string
  code: DiagnosticCode
  rule: string
  severity: Severity
  claimId: string
  title: string
  summary: string
  formula?: string
  nextStep: string
  evidence: SourceRecord[]
}

export type Coverage = {
  claimCount: number
  linkedClaimCount: number
  unknownClaimCount: number
  linkedEntityCount: number
  evidenceRecordCount: number
}

export type CompilationResult = {
  apiVersion: 'v1'
  inputMode: 'text' | 'structured_claims'
  extractor: 'deterministic_grammar_v2' | 'caller_supplied_claims'
  evidence: {
    bundleId: string
    label: string
    version: string
    mode: EvidenceBundle['mode']
    lookup?: EvidenceLookupSummary
  }
  claims: Claim[]
  diagnostics: Diagnostic[]
  counts: Record<Severity, number>
  coverage: Coverage
  integrityScore: number
  limitations: string[]
}

export type CompileRequest = {
  text?: string
  claims?: StructuredClaimInput[]
  evidence?: EvidenceBundle
  evidenceMode?: 'official_live' | 'fixture'
}

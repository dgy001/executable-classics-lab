export type TranscriptionStatus = 'official' | 'verified' | 'editorial'

export interface SourceRecord {
  institution: string
  dataset: string
  title: string
  edition: string
  chapter: string
  pageOrLocator: string
  uri: string
  itemUri?: string
  doi?: string
  shelfMark?: string
  accessedAt: string
  license: string
  redistributionStatus: string
}

export interface TextSegment {
  id: string
  text: string
  layer: 'historical-source' | 'editorial-translation'
}

export interface ParameterDefinition {
  id: 'r1' | 's1' | 'r2' | 's2'
  label: string
  classicalLabel: string
  defaultValue: string
  unit: string
  sourceSegmentIds: string[]
}

export interface ExecutionStep {
  id: string
  order: number
  classicalTerm: string
  title: string
  modernExplanation: string
  formulaTemplate: string
  sourceMappingIds: string[]
}

export interface SourceMapping {
  id: string
  segmentIds: string[]
  excerpt: string
  note: string
}

export interface ExecutableUnit {
  id: string
  source: SourceRecord
  transcription: {
    text: string
    status: TranscriptionStatus
    verificationSource: string
    problemSegments: TextSegment[]
    methodSegments: TextSegment[]
  }
  executableUnit: {
    title: string
    originalProblem: string
    parameters: ParameterDefinition[]
    steps: ExecutionStep[]
    outputs: string[]
    sourceMappings: SourceMapping[]
  }
  verification: {
    expectedResult: string
    modernMethod: string
    reviewStatus: string
    originalAnswer: string
  }
}

export interface SourceManifest {
  generatedAt: string
  officialResourceScale: {
    count: number
    unit: string
    meaning: string
    source: string
    accessedAt: string
  }
  records: Array<SourceRecord & { id: string; role: string }>
}

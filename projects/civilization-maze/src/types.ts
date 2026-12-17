export type EntityKind = 'person' | 'book' | 'place' | 'event' | 'organization'

export interface PersonNode {
  id: string
  name: string
  aliases: string[]
  era: string
  years: string
  roomCode: string
  description: string
  uri: string
}

export interface EvidenceRecord {
  level: 'item' | 'instance'
  status: string
  instanceUri: string
  itemUri: string | null
  holding: string
  holdingUri: string | null
  shelfMark: string
  identifier: string
  sourceGraph: string
  personGraph: string
  retrievedAt: string
}

export interface DoorNode {
  id: string
  title: string
  titleTraditional: string
  kind: Exclude<EntityKind, 'person'>
  date: string
  edition: string
  creators: string
  note: string
  connects: string[]
  evidence: EvidenceRecord
}

export interface GraphStats {
  persons: string
  resources: string
  relations: string
  providers: number
}

export interface DemoGraph {
  title: string
  subtitle: string
  source: string
  target: string
  maxGraphSteps: number
  verifiedAt: string
  stats: GraphStats
  people: PersonNode[]
  doors: DoorNode[]
}

export interface GamePayload {
  gameId: string
  mode: 'verified-cache' | 'live-sparql'
  start: string
  target: string
  shortestGraphSteps: number
  maxGraphSteps: number
  path: string[]
  generatedAt: string
  graph: DemoGraph
}

export interface SearchResult {
  id: string
  name: string
  years: string
  uri: string
  source: 'cache' | 'live'
}

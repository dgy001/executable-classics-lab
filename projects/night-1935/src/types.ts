export type EvidenceLevel = "raw" | "derived" | "aigc";
export type Confidence =
  | "verified"
  | "high"
  | "medium"
  | "low"
  | "not-applicable";
export type MediaKind =
  | "image"
  | "audio"
  | "video"
  | "aigc-image"
  | "visualization";

export interface SourceRef {
  id: string;
  dataset: string;
  provider: string;
  interface:
    | "linked-data"
    | "rest-api"
    | "media-hls"
    | "media-file"
    | "local-research";
  endpoint?: string;
  uri: string;
  fields: string[];
  accessedAt: string;
  notes?: string;
}

export interface EvidenceClaim {
  id: string;
  text: string;
  evidenceLevel: EvidenceLevel;
  confidence: Confidence;
  sourceRefs: string[];
  public: boolean;
  caveat?: string;
  displayLabel?: string;
}

export interface MediaAsset {
  id: string;
  kind: MediaKind;
  title: string;
  url: string;
  fallbackUrl?: string;
  caption?: string;
  sourceRefs: string[];
  rightsStatus:
    | "official-competition-data"
    | "project-created"
    | "verify-before-external-reuse";
  disclosure: "原始史料" | "关联推导" | "AIGC情境重构";
  availability: "available" | "planned" | "fallback-only";
}

export interface RelationEdge {
  from: string;
  to: string;
  relation: string;
  matchingMethod:
    | "explicit-linked-data"
    | "official-field-match"
    | "normalized-name-match"
    | "editorial-context";
  confidence: Confidence;
  sourceRefs: string[];
}

export interface NightScene {
  id: string;
  act: number;
  timeLabel: string;
  title: string;
  narrative: string;
  mediaRefs: string[];
  claimRefs: string[];
  interaction: {
    type: string;
    instructions: string;
    requiresUserGesture: boolean;
  };
}

export interface NightData {
  schemaVersion: string;
  generatedAt: string;
  project: {
    id: string;
    title: string;
    subtitle: string;
    primaryTrack: string;
    secondaryDirections: string[];
    evidenceLegend: Record<EvidenceLevel, string>;
  };
  event: {
    date: string;
    timezone: string;
    historicVenueName: string;
    presentVenueName: string;
    address: string;
    coordinates: { latitude: number; longitude: number };
    theaterUri: string;
    architectureUri: string;
    movieUri: string;
    musicUri: string;
  };
  sources: SourceRef[];
  claims: EvidenceClaim[];
  media: MediaAsset[];
  relations: RelationEdge[];
  scenes: NightScene[];
}

export interface PlaybillEcho {
  schemaVersion: string;
  generatedAt: string;
  title: string;
  subtitle: string;
  sourceRef: string;
  scan: {
    listedRecords: number;
    detailRequestsSucceeded: number;
    detailRequestsFailed: number;
    coverage: Record<
      string,
      {
        present: number;
        missing?: number;
        missingOrNotMentioned?: number;
        rate: number;
        caveat?: string;
      }
    >;
  };
  chronology: {
    targetHistoricalWindow: {
      from: number;
      to: number;
      count: number;
    };
    outsideTargetOrUndated: number;
    detailedPeriodDistribution: {
      status: "not-computed";
      items: never[];
      reason: string;
    };
  };
  publicStatements: EvidenceClaim[];
  displayPolicy: {
    headline: string;
    headlineMeaning: string;
    showUnknownAs: string;
    requiredCaveat: string;
  };
}

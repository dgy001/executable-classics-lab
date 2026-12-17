export type EvidenceLevel = "source" | "linked" | "aigc";
export type PortalKind = "curtain" | "strings" | "fan" | "planet" | "ripples" | "spotlight" | "chorus" | "machinery";
export type SoundMode = "street" | "strings" | "planet" | "ripples" | "opera" | "drama" | "chorus" | "bus";

export interface EvidenceItem {
  label: string;
  level: EvidenceLevel;
  text: string;
  field: string;
}

export interface PerformanceEntry {
  title: string;
  nid: string;
  rawTime: string;
  workType: string;
  works: string[];
  note?: string;
}

export interface RouteStop {
  id: string;
  order: number;
  stamp: string;
  venue: string;
  address: string;
  mapX: number;
  mapY: number;
  portal: PortalKind;
  accent: string;
  accentRgb: string;
  headline: string;
  invitation: string;
  transit: string;
  sensoryVerb: string;
  sensoryCue: string;
  gesture: string;
  soundMode: SoundMode;
  scene?: string;
  performances: PerformanceEntry[];
  evidence: EvidenceItem[];
}

export interface NightRoute {
  id: string;
  label: string;
  eraYears: string;
  date: string;
  dateDisplay: string;
  weekday: string;
  title: string;
  subtitle: string;
  accent: string;
  accentRgb: string;
  texture: string;
  routePath: string;
  count: number;
  venueCount: number;
  methodology: string;
  stops: RouteStop[];
}

export interface AtlasData {
  title: string;
  subtitle: string;
  premise: string;
  boundary: string;
  scan: {
    total: number;
    detailsOk: number;
    withTime: number;
    withVenue: number;
    withAddress: number;
  };
  eraRule: string;
  routes: NightRoute[];
  source: {
    provider: string;
    listEndpoint: string;
    detailEndpoint: string;
    accessedAt: string;
  };
}

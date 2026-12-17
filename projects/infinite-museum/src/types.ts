export type EntityKind = "人物" | "书目" | "地点" | "事件" | "古籍" | "电影" | "图像" | "档案";

export interface DataSource {
  id: string;
  dataset: string;
  provider: string;
  recordId: string;
  url: string;
  access: "实时 API" | "开放数据索引" | "关联数据" | "原文链接";
  license: string;
}

export interface RecordRelation {
  target: string;
  label: string;
}

export interface EvidenceRecord {
  id: string;
  title: string;
  subtitle: string;
  kind: EntityKind;
  date: string;
  sortYear: number;
  summary: string;
  excerpt?: string;
  tags: string[];
  people: string[];
  places: string[];
  relations: RecordRelation[];
  source: DataSource;
  media?: {
    src: string;
    alt: string;
    disclosure: string;
  };
  live?: boolean;
}

export type ZoneComponent =
  | "opening"
  | "chronicle"
  | "relation"
  | "archive"
  | "ending";

export interface ExhibitionZone {
  id: string;
  index: number;
  kicker: string;
  title: string;
  narrative: string;
  component: ZoneComponent;
  recordIds: string[];
}

export interface ExhibitionPalette {
  background: string;
  surface: string;
  ink: string;
  accent: string;
  accentSoft: string;
}

export interface DatabaseRun {
  id: string;
  label: string;
  mode: string;
  hits: number;
  status: "ready" | "live" | "fallback";
}

export interface ExhibitionPlan {
  theme: string;
  generatedAt: string;
  seed: number;
  layout: "长卷" | "行迹" | "关系" | "银幕" | "群像";
  palette: ExhibitionPalette;
  records: EvidenceRecord[];
  zones: ExhibitionZone[];
  databases: DatabaseRun[];
  coverage: number;
  entities: number;
  relations: number;
  openingLine: string;
}

export interface GenerationUpdate {
  step: number;
  title: string;
  detail: string;
  count?: number;
}

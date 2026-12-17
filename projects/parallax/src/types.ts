export type EvidenceLevel = "issue-located" | "fixed-transcript" | "index-only";

export interface SourceRecord {
  id: string;
  topicId: string;
  perspectiveId: string;
  title: string;
  publication: string;
  author: string;
  date: string;
  dateLabel: string;
  issue: string;
  location: string;
  sourceKind: string;
  evidenceLevel: EvidenceLevel;
  evidenceLabel: string;
  excerpt: string;
  summary: string;
  terms: string[];
  transcriptUrl?: string;
  originalUrl?: string;
  recordId?: string;
  revisionId?: number;
  verification: string;
}

export interface Perspective {
  id: string;
  label: string;
  kicker: string;
  summary: string;
  color: string;
  sourceIds: string[];
  terms: string[];
}

export interface Claim {
  text: string;
  evidenceIds: string[];
}

export interface ComparisonRow {
  label: string;
  values: Record<string, string>;
  evidenceIds: string[];
}

export interface DivergenceAxis {
  title: string;
  question: string;
  left: string;
  right: string;
  explanation: string;
  positions: Record<string, number>;
}

export interface LanguageMoment {
  at: string;
  label: string;
  note: string;
  terms: Array<{ word: string; weight: number }>;
}

export interface Milestone {
  at: string;
  label: string;
}

export interface Topic {
  id: string;
  title: string;
  subtitle: string;
  aliases: string[];
  period: string;
  question: string;
  corpusLabel: string;
  coverageNote: string;
  processedCount: number;
  candidateCount?: number;
  perspectives: Perspective[];
  sharedFacts: Claim[];
  differences: Claim[];
  comparisonRows: ComparisonRow[];
  divergence: DivergenceAxis;
  language: LanguageMoment[];
  milestones: Milestone[];
  sources: SourceRecord[];
}

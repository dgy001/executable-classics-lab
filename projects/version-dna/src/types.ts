export type VerificationState = "verified" | "derived" | "sample" | "unverified";
export type DataTier = "catalog" | "curated_apparatus" | "fulltext" | "image_aligned";
export type ReviewState = "unreviewed" | "accepted" | "needs_review" | "rejected";
export type TextScope = "complete" | "excerpt" | "unknown";

export interface DateRange {
  label: string;
  start?: number;
  end?: number;
  precision: "exact" | "reign" | "dynasty" | "unknown";
}

export interface Locus {
  id: string;
  citation: string;
  lemma: string;
  kind: "reading" | "error" | "addition" | "omission";
  note?: string;
  sourceUri?: string;
  anchor?: {
    start: number;
    end: number;
    context: string;
  };
}

export interface Reading {
  text: string;
  state?: "variant" | "error" | "corrected" | "addition" | "omission";
  note?: string;
  sourceUri?: string;
  verification?: VerificationState;
}

export interface LayoutFeatures {
  linesPerHalfLeaf?: string;
  charsPerLine?: string;
  annotationCharsPerLine?: string;
  plateFrame?: string;
  fishTail?: string;
  elephantNose?: string;
  division?: string;
  tabooChars?: string[];
}

export interface Edition {
  id: string;
  siglum: string;
  title: string;
  label: string;
  date: DateRange;
  creator?: string;
  publisher?: string;
  extent?: string;
  catalogUri?: string;
  sourceName?: string;
  sourceUri?: string;
  verification: VerificationState;
  witnessType?: "physical_edition" | "reference_witness" | "unknown";
  readings: Record<string, Reading>;
  layout?: LayoutFeatures;
  fullText?: string;
  textScope?: TextScope;
  normalizedCharCount?: number;
  contentHash?: string;
  license?: string;
}

export interface AuditRecord {
  catalogInstanceCount: number;
  countVerifiedAt: string;
  sourceEndpoint: string;
  sourceWorkUri: string;
  selectedCatalogRecords: number;
  fulltextVerifiedRecords: number;
  imageVerifiedRecords: number;
  statement: string;
}

export interface Workspace {
  schemaVersion: "1.0.0";
  id: string;
  title: string;
  subtitle: string;
  description: string;
  dataTier: DataTier;
  sourceLabel: string;
  sourceUri: string;
  retrievedAt: string;
  audit: AuditRecord;
  loci: Locus[];
  editions: Edition[];
}

export interface WorkspaceCollection {
  schemaVersion: "1.0.0";
  workspaces: Workspace[];
}

export interface InferenceWeights {
  rareReading: number;
  sharedError: number;
  layout: number;
  chronology: number;
  correction: number;
  conflict: number;
}

export interface EdgeEvidence {
  id: string;
  kind: "shared_error" | "shared_reading" | "correction" | "layout" | "chronology" | "conflict";
  label: string;
  detail: string;
  weight: number;
  locusId?: string;
  sourceUri?: string;
  verification: VerificationState;
  supports: boolean;
}

export interface ParentCandidate {
  parentId: string;
  score: number;
  confidence: number;
  evidence: EdgeEvidence[];
}

export interface TreeEdge {
  id: string;
  parentId: string;
  childId: string;
  score: number;
  confidence: number;
  evidence: EdgeEvidence[];
  alternatives: ParentCandidate[];
  bootstrapReplicates?: number;
  supportKind?: "bootstrap" | "heuristic";
}

export interface InferenceResult {
  rootId: string;
  edges: TreeEdge[];
  warnings: string[];
  inferable: boolean;
  coverage: {
    editionCount: number;
    evidenceBearingEditionCount: number;
    lociCount: number;
    comparableLociCount: number;
    readingCoverage: number;
  };
  method?: {
    name: string;
    bootstrapReplicates: number;
    seed: number;
    statement: string;
  };
}

export interface SourceMatchEvidence {
  locusId: string;
  citation: string;
  targetText: string;
  candidateId: string;
  candidateText: string;
  sourceUri?: string;
}

export interface SourceCandidateSummary {
  candidateId: string;
  comparableLociCount: number;
  directMatchCount: number;
  exclusiveMatchCount: number;
  exclusiveShare: number;
  evidence: SourceMatchEvidence[];
}

export interface SourceContributionResult {
  targetId: string;
  primaryCandidateId?: string;
  secondaryCandidateIds: string[];
  candidates: SourceCandidateSummary[];
  exclusiveLociCount: number;
  ambiguousLociCount: number;
  independentLociCount: number;
  conclusion: "single_source" | "mixed_or_consulted" | "insufficient";
  statement: string;
  warnings: string[];
}

export interface UnknownPlacement {
  edition: Edition;
  parentId: string;
  score: number;
  confidence: number;
  evidence: EdgeEvidence[];
  alternatives: ParentCandidate[];
  reparentedChildIds: string[];
  placementKind?: "child" | "root";
  bootstrapReplicates?: number;
  supportKind?: "bootstrap" | "heuristic";
}

export interface RawTextWitness {
  id?: string;
  siglum: string;
  label: string;
  title?: string;
  date: DateRange;
  text: string;
  sourceName?: string;
  sourceUri?: string;
  license?: string;
  verification?: VerificationState;
  textScope?: TextScope;
}

export type PdfOcrDirection = "auto" | "vertical" | "horizontal";
export type PdfPageMethod = "text_layer" | "ocr" | "failed";

export interface PdfPageResult {
  pageNumber: number;
  method: PdfPageMethod;
  text: string;
  characterCount: number;
  confidence?: number;
  ocrDirection?: "vertical" | "horizontal";
  width: number;
  height: number;
  warning?: string;
}

export interface PdfDocumentResult {
  id: string;
  fileName: string;
  fileSize: number;
  fileLastModified: number;
  pageCount: number;
  processedPages: number;
  textLayerPages: number;
  ocrPages: number;
  failedPages: number[];
  extractionMethod: "text_layer" | "ocr" | "mixed" | "none";
  text: string;
  characterCount: number;
  contentHash: string;
  averageOcrConfidence?: number;
  ocrDirection: PdfOcrDirection;
  pages: PdfPageResult[];
  warnings: string[];
  processingMs: number;
}

export interface PdfProgress {
  stage: "opening" | "extracting" | "ocr_loading" | "ocr" | "complete" | "error" | "cancelled";
  fileIndex: number;
  fileCount: number;
  fileName: string;
  pageNumber: number;
  pageCount: number;
  progress: number;
  message: string;
}

export interface CollationDiagnostics {
  baseWitnessId: string;
  witnessCount: number;
  normalizedCharacterCount: number;
  variantLocusCount: number;
  identicalWitnessIds: string[];
  warnings: string[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface EdgeReview {
  edgeId: string;
  state: ReviewState;
  note: string;
  updatedAt: string;
}

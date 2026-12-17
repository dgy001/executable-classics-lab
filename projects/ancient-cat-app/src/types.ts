export type PreparedImage = {
  id: string;
  name: string;
  mimeType: string;
  data: string;
  previewUrl: string;
  width: number;
  height: number;
};

export type RegionObservation = {
  visible: boolean;
  colors: string[];
  mark_shape: string | null;
  confidence: number;
};

export type PhotoAnalysis = {
  photo_quality: {
    usable: boolean;
    score: number;
    issues: string[];
  };
  visible_parts: string[];
  phenotype: {
    base_colors: string[];
    white_coverage: number | null;
    pattern: string;
    region_colors: Record<string, RegionObservation>;
    eye_colors: string[];
    ear_shape: string;
    face_shape: string;
    body_length: string;
    tail: {
      length: string;
      thickness: string;
      tip_shape: string;
    };
  };
  uncertainties: Array<{
    field: string;
    reason: string;
    requested_view: string | null;
  }>;
  safety_flags: string[];
  plain_summary: string;
};

export type CanonMatch = {
  id: string;
  name: string;
  confidence: number;
  status: string;
  reasons: string[];
  conflicts: string[];
  missingViews: string[];
  evidence: {
    work: string;
    edition: string;
    instanceUri: string;
    workUri: string;
    pdfResource: string;
    pdfItem: string;
    carrierGrade: string;
    apiPage: number;
    quote: string;
    gloss: string;
  };
};

export type CardProfile = {
  name: string;
  trait: string;
  commonName: string;
  ancientName: string;
  ancientTrait: string;
  rank: string;
  rarity: {
    label: string;
    stars: number;
    color: string;
  };
  stats: {
    vitality: number;
    force: number;
    agility: number;
    spirit: number;
  };
  totalPower: number;
  skills: string[];
  epithet: string;
  cardNo: string;
  disclaimer: string;
};

export type AncientNote = {
  id: string;
  category: string;
  title: string;
  quote: string;
  gloss: string;
  page: string;
  status: string;
  tone: "match" | "related" | "unlock" | "excluded";
};

export type CatLoreRecord = {
  id: string;
  category: string;
  title: string;
  quote: string;
  gloss: string;
  source: string;
  era: string;
  sourceUrl: string;
  relation: "与本猫毛色相关" | "猫典扩展";
};

export type AnalyzeResponse = {
  ok: true;
  analysis: PhotoAnalysis;
  matches: CanonMatch[];
  ancientNotes: {
    totalRecords: number;
    relevantCount: number;
    notes: AncientNote[];
  };
  catLore: {
    strictRecords: number;
    loreRecords: number;
    libraryTotal: number;
    collections: Array<{
      category: string;
      count: number;
      items: CatLoreRecord[];
    }>;
  };
  catDossier: {
    corpus: {
      structuredRecords: number;
      dedicatedWorks: number;
      citedSources: number;
      scope: string[];
    };
    relevantCount: number;
    relevantItems: Array<{
      id: string;
      category: string;
      title: string;
      quote: string;
      gloss: string;
      source: string;
      era: string;
      sourceUrl: string;
      relation: string;
      tone: "match" | "related";
    }>;
    sourceWorks: Array<{
      name: string;
      status: string;
      detail: string;
      sourceUrl: string;
    }>;
    sectionCount: number;
    itemCount: number;
    sections: Array<{
      key: string;
      title: string;
      decision: string;
      summary: string;
      items: Array<{
        id: string;
        title: string;
        quote: string;
        gloss: string;
        source: string;
        era: string;
        sourceUrl: string;
        relation: string;
        tone: "match" | "related" | "unlock" | "excluded" | "owner" | "archive" | "warning";
      }>;
    }>;
  };
  card: CardProfile;
  meta: {
    model: string;
    requestedModel: string;
    fallbackUsed: boolean;
    thinkingLevel: string;
    keySlot: number;
    imageCount: number;
    source: string;
  };
};

export type ApiHealth = {
  ok: boolean;
  gemini: {
    configured: boolean;
    keySlots: number;
    model: string;
    fallbackModel: string;
    thinkingLevel: string;
  };
  image: {
    configured: boolean;
    provider: "codex-proxy" | "openai" | "gemini" | "none";
    model: string;
  };
};

export type CardImageResponse = {
  ok: true;
  image: {
    data: string;
    mimeType: string;
    provider: string;
    model: string;
  };
  promptVersion: string;
};

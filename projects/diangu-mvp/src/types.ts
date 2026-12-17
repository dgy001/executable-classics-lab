export type SceneHotspot = {
  label: string;
  detail: string;
  x: number;
  y: number;
  mobileX: number;
  mobileY: number;
};

export type Allusion = {
  title: string;
  source: string;
  era: string;
  excerpt: string;
  summary: string;
  interpretation: string;
  today: string;
  imageUrl: string;
  imageMobileUrl?: string;
  imageAlt: string;
  imagePosition?: string;
  mobilePosition?: string;
  ink: "light" | "dark";
  hotspots: SceneHotspot[];
  sourceMode: "demo" | "live";
};

export type AllusionDraft = Omit<
  Allusion,
  "imageUrl" | "imageMobileUrl" | "ink" | "hotspots" | "sourceMode"
> & {
  imagePrompt: string;
};


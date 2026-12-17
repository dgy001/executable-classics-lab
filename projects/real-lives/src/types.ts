export type Place = {
  addressId: number;
  name: string;
  x: number | null;
  y: number | null;
};

export type PostingRecord = {
  postingId: number;
  officeId: number;
  office: string;
  firstYear: number | null;
  lastYear: number | null;
  sourceId: number;
  pages: string | null;
  notes: string | null;
  places: Place[];
};

export type Stage = {
  sequence: number;
  family: string;
  familyLabel: string;
  title: string;
  firstYear: number | null;
  lastYear: number | null;
  places: Place[];
  records: PostingRecord[];
};

export type Person = {
  personId: number;
  name: string;
  entry: {
    type: string;
    entryCode: number;
    year: number;
    age: number;
    ageSource: string;
  };
  origin: Place;
  qingPostingCount: number;
  source: { sourceId: number; title: string; url: string | null };
  track: {
    stageCount: number;
    minSequence: number;
    maxSequence: number;
    stages: Stage[];
  };
  cbdbUrl: string;
};

export type Family = {
  label: string;
  short: string;
  description: string;
  color: string;
};

export type CareerData = {
  meta: {
    product: string;
    snapshot: string;
    snapshotDate: string;
    snapshotSha256: string;
    generatedAtUtc: string;
    dataLicense: string;
    citation: string;
    personUrlTemplate: string;
  };
  database: {
    people: number;
    postingRecords: number;
    entryRecords: number;
    qingOfficePeople: number;
    qingOfficePostingRecords: number;
  };
  cohort: {
    dynasty: string;
    origin: string;
    entry: string;
    targetAge: number;
    allEntryPeople: number;
    zhejiangJinshiPeople: number;
    exactAgePeople: number;
    ageBand: [number, number];
    ageBandPeople: number;
    minimumQingPostings: number;
    eligibleExactAgePeople: number;
    eligibleAgeBandPeople: number;
    continuousCareerPeople: number;
    continuousCareerExactAgePeople: number;
    careerPeopleWithSixStages: number;
    entryToFirstKnownStageEdges: number;
    consecutiveTransitionEdges: number;
    method: string;
  };
  families: Record<string, Family>;
  people: Person[];
};

export type CohortDefinition = {
  key: string;
  region: string;
  regionId: number;
  entry: string;
  entryCode: number;
  ageLabel: string;
  ageMin: number;
  ageMax: number;
};

export type CohortCollection = {
  defaultKey: string;
  definitions: CohortDefinition[];
  datasets: Record<string, CareerData>;
};

export type TransitionEdge = {
  person: Person;
  from: Stage | null;
  to: Stage;
  isEntry: boolean;
};

export type TransitionOption = {
  family: string;
  familyInfo: Family;
  edges: TransitionEdge[];
  peopleCount: number;
  transitionCount: number;
  representative: TransitionEdge;
  outgoingCount: number;
  recordedShare: number;
  nextRouteCount: number;
  nextEvidenceCount: number;
};

export type JourneyStep = {
  option: TransitionOption;
  edge: TransitionEdge;
  points: number;
};

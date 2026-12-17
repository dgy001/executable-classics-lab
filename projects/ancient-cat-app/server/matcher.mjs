const evidenceBase = {
  work: "《猫苑》卷上·毛色",
  edition: "清咸丰二年（1852）瓮云草堂刻本",
  instanceUri: "http://data.library.sh.cn/gj/resource/instance/nvsdv8qgq2q8z4i6",
  workUri: "http://data.library.sh.cn/gj/resource/work/wb4v725adll28brr",
  pdfResource: "803290",
  pdfItem: "1252",
  carrierGrade: "A · 比赛官方原页已核",
};

const rules = [
  {
    id: "CAT-COLOR-008",
    name: "乌云盖雪",
    page: 23,
    quote: "乌云盖雪，必身背黑，而肚腿蹄爪皆白者方是。",
    gloss: "背部为黑色，腹部、腿与四爪均为白色，方能入此名。",
    checks: [
      colorCheck("背部为黑", "back", "black", 2),
      colorCheck("腹部为白", "belly", "white", 2, "补拍腹部"),
      colorCheck("腿部为白", "legs", "white", 1.5, "补拍侧面全身"),
      colorCheck("四爪为白", "paws", "white", 2, "补拍四足"),
    ],
  },
  {
    id: "CAT-COLOR-009",
    name: "踏雪寻梅",
    page: 23,
    quote: "若仅止四蹄白者，名踏雪寻梅，其纯黄白爪者同。",
    gloss: "黑身或黄身而只有四爪白；若腹腿也白，则更接近乌云盖雪。",
    checks: [
      anyBaseCheck("主体为黑或黄", ["black", "yellow_or_orange"], 2),
      colorCheck("四爪为白", "paws", "white", 2, "补拍四足"),
      notColorCheck("腹部并非通白", "belly", "white", 1.5, "补拍腹部"),
      notColorCheck("腿部并非通白", "legs", "white", 1, "补拍侧面全身"),
    ],
  },
  {
    id: "CAT-COLOR-010",
    name: "雪里拖枪",
    page: 23,
    quote: "纯白而尾独黑者，名雪里拖枪，最吉。",
    gloss: "身体纯白，唯独整条尾巴为黑色。",
    checks: [
      baseOnlyCheck("通身为白", "white", 3),
      colorCheck("尾巴为黑", "tail", "black", 3, "补拍完整尾巴"),
    ],
  },
  {
    id: "CAT-COLOR-011",
    name: "垂珠",
    page: 23,
    quote: "通身黑而尾尖一点白者，名垂珠。",
    gloss: "身体纯黑，尾尖仅有一点白色。",
    checks: [
      baseOnlyCheck("通身为黑", "black", 3),
      colorCheck("尾尖一点白", "tail_tip", "white", 3, "补拍尾尖"),
    ],
  },
  {
    id: "CAT-COLOR-012",
    name: "挂印拖枪 · 印星猫",
    page: 23,
    quote: "纯白而尾独纯黑，额上一团黑色，此名挂印拖枪，又名印星猫。",
    gloss: "白身、黑尾，额头另有一团黑色圆斑。",
    checks: [
      baseOnlyCheck("主体为白", "white", 2),
      colorCheck("尾巴为黑", "tail", "black", 2, "补拍完整尾巴"),
      colorCheck("额头有黑斑", "forehead", "black", 2, "补拍正面"),
    ],
  },
  {
    id: "CAT-COLOR-013",
    name: "负印拖枪",
    page: 23,
    quote: "尾独黑，背上有一团黑色，额上则无，是可称负印拖枪也。",
    gloss: "白身黑尾，黑印在背而不在额；这是清人据实猫新拟的称法。",
    checks: [
      anyBaseCheck("主体含白", ["white"], 1.5),
      colorCheck("尾巴为黑", "tail", "black", 2, "补拍完整尾巴"),
      colorCheck("背部有黑斑", "back", "black", 2, "补拍背部"),
      notColorCheck("额头无黑斑", "forehead", "black", 1, "补拍正面"),
    ],
  },
  {
    id: "CAT-COLOR-014",
    name: "银枪插铁瓶",
    page: 24,
    quote: "纯乌白尾者亦稀，名银枪插铁瓶。",
    gloss: "身体纯黑而尾巴为白，古人称其稀有。",
    checks: [
      baseOnlyCheck("通身为黑", "black", 3),
      colorCheck("尾巴为白", "tail", "white", 3, "补拍完整尾巴"),
    ],
  },
  {
    id: "CAT-COLOR-018",
    name: "金簪插银瓶",
    page: 24,
    quote: "通身白而尾独黄者，名金簪插银瓶。",
    gloss: "身体为白，唯独尾巴呈黄色或橘色。",
    checks: [
      baseOnlyCheck("通身为白", "white", 3),
      colorCheck("尾巴为黄", "tail", "yellow_or_orange", 3, "补拍完整尾巴"),
    ],
  },
  {
    id: "CAT-COLOR-017",
    name: "金被银床",
    page: 24,
    quote: "黄身白肚者，名金被银床。",
    gloss: "背身为黄色或橘色，腹部为白色。",
    checks: [
      colorCheck("背身为黄", "back", "yellow_or_orange", 3, "补拍背部"),
      colorCheck("腹部为白", "belly", "white", 3, "补拍腹部"),
    ],
  },
  {
    id: "CAT-COLOR-015",
    name: "绣虎",
    page: 24,
    quote: "通身白而有黄点者，名绣虎。",
    gloss: "白色主体上散见黄色或橘色斑点。",
    checks: [
      anyBaseCheck("主体含白", ["white"], 2),
      anyBaseCheck("另有黄点", ["yellow_or_orange"], 2),
      patternCheck("呈斑点或杂色", ["spotted", "bicolor", "mixed", "tricolor"], 1),
    ],
  },
  {
    id: "CAT-COLOR-016",
    name: "梅花豹 · 金钱梅花",
    page: 24,
    quote: "身黑而有白点者，名梅花豹，又名金钱梅花。",
    gloss: "黑色主体上散见白色斑点。",
    checks: [
      anyBaseCheck("主体含黑", ["black"], 2),
      anyBaseCheck("另有白点", ["white"], 2),
      patternCheck("呈斑点或双色", ["spotted", "bicolor", "mixed"], 1),
    ],
  },
  {
    id: "CAT-COLOR-019",
    name: "将军挂印相",
    page: 24,
    quote: "通身或黑或白，背上一点黄毛，名将军挂印相。",
    gloss: "黑色或白色主体，背上另有一点黄色毛斑。",
    checks: [
      anyBaseCheck("主体为黑或白", ["black", "white"], 2),
      colorCheck("背上见黄斑", "back", "yellow_or_orange", 3, "补拍背部"),
      regionAnyColorCheck("黄斑之外仍见黑或白底色", "back", ["black", "white"], 3, "补拍背部"),
    ],
  },
  {
    id: "CAT-COLOR-007",
    name: "玳瑁斑",
    page: 22,
    quote: "一种三色猫，盖兼黄白黑，又名玳瑁斑。",
    gloss: "黄、白、黑三色兼见；古籍分类与现代遗传名词需分栏理解。",
    checks: [
      anyBaseCheck("见黑色", ["black"], 1.5),
      anyBaseCheck("见白色", ["white"], 1.5),
      anyBaseCheck("见黄色", ["yellow_or_orange"], 1.5),
      patternCheck("为三色或玳瑁", ["tricolor", "tortoiseshell", "mixed"], 2),
    ],
  },
  {
    id: "CAT-COLOR-003",
    name: "金丝",
    page: 22,
    quote: "纯黄为金丝，宜母猫；纯黑为铁色，宜公猫。",
    gloss: "古人将纯黄猫称为“金丝”；后半句的性别偏好只是清代品评，不作现代结论。",
    checks: [
      baseOnlyCheck("主体为纯黄或橘黄", "yellow_or_orange", 5),
    ],
  },
  {
    id: "CAT-COLOR-004",
    name: "四时好",
    page: 22,
    quote: "凡纯色无论黄白黑，皆名四时好。",
    gloss: "纯黄、纯白或纯黑均可归入古法所称“四时好”。",
    checks: [
      baseOneOfOnlyCheck("毛色纯一", ["black", "white", "yellow_or_orange"], 4),
      patternCheck("没有明显驳色", ["solid"], 2),
    ],
  },
];

function observation(analysis, region) {
  return analysis?.phenotype?.region_colors?.[region];
}

function colorsOf(analysis, region) {
  const item = observation(analysis, region);
  if (!item?.visible || !Array.isArray(item.colors) || item.colors.includes("unknown")) return null;
  return item.colors;
}

function baseColors(analysis) {
  const colors = analysis?.phenotype?.base_colors;
  if (!Array.isArray(colors) || colors.length === 0 || colors.includes("unknown")) return null;
  return colors;
}

function colorCheck(label, region, color, weight, requestView = null) {
  return {
    label,
    weight,
    requestView,
    required: true,
    test: (analysis) => {
      const colors = colorsOf(analysis, region);
      return colors === null ? null : colors.includes(color);
    },
  };
}

function notColorCheck(label, region, color, weight, requestView = null) {
  return {
    label,
    weight,
    requestView,
    required: true,
    test: (analysis) => {
      const colors = colorsOf(analysis, region);
      return colors === null ? null : !colors.includes(color);
    },
  };
}

function anyBaseCheck(label, expected, weight) {
  return {
    label,
    weight,
    requestView: "补拍自然光全身照",
    required: true,
    test: (analysis) => {
      const colors = baseColors(analysis);
      return colors === null ? null : expected.some((color) => colors.includes(color));
    },
  };
}

function baseOnlyCheck(label, expected, weight) {
  return {
    label,
    weight,
    requestView: "补拍自然光全身照",
    required: true,
    test: (analysis) => {
      const colors = baseColors(analysis);
      if (colors === null) return null;
      const whiteCoverage = Number(analysis?.phenotype?.white_coverage);
      const onlyExpectedOrMinorWhite = colors.every((color) => color === expected || (color === "white" && whiteCoverage <= 0.12));
      return colors.includes(expected) && onlyExpectedOrMinorWhite;
    },
  };
}

function baseOneOfOnlyCheck(label, expected, weight) {
  return {
    label,
    weight,
    requestView: "补拍自然光全身照",
    required: true,
    test: (analysis) => {
      const colors = baseColors(analysis);
      if (colors === null) return null;
      const whiteCoverage = Number(analysis?.phenotype?.white_coverage);
      const dominant = colors.find((color) => color !== "white") || colors[0];
      const onlyDominantOrMinorWhite = colors.every((color) => color === dominant || (color === "white" && whiteCoverage <= 0.12));
      return expected.includes(dominant) && onlyDominantOrMinorWhite;
    },
  };
}

function regionAnyColorCheck(label, region, expected, weight, requestView = null) {
  return {
    label,
    weight,
    requestView,
    required: true,
    test: (analysis) => {
      const colors = colorsOf(analysis, region);
      return colors === null ? null : expected.some((color) => colors.includes(color));
    },
  };
}

function patternCheck(label, expected, weight) {
  return {
    label,
    weight,
    requestView: "补拍完整全身照",
    test: (analysis) => {
      const pattern = analysis?.phenotype?.pattern;
      if (!pattern || pattern === "unknown") return null;
      return expected.includes(pattern);
    },
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function evaluateRule(rule, analysis) {
  const totalWeight = rule.checks.reduce((sum, check) => sum + check.weight, 0);
  let passed = 0;
  let failed = 0;
  let missing = 0;
  let requiredFailed = false;
  let requiredMissing = false;
  const reasons = [];
  const conflicts = [];
  const missingViews = [];

  for (const check of rule.checks) {
    const value = check.test(analysis);
    if (value === true) {
      passed += check.weight;
      reasons.push(check.label);
    } else if (value === false) {
      failed += check.weight;
      conflicts.push(check.label);
      if (check.required) requiredFailed = true;
    } else {
      missing += check.weight;
      if (check.required) requiredMissing = true;
      if (check.requestView && !missingViews.includes(check.requestView)) missingViews.push(check.requestView);
    }
  }

  const quality = clamp(Number(analysis?.photo_quality?.score ?? 0.7), 0.35, 1);
  const support = passed / totalWeight;
  const contradiction = failed / totalWeight;
  const known = (passed + failed) / totalWeight;
  let confidence = (0.1 + support * 0.92 - contradiction * 0.58) * (0.72 + known * 0.28) * quality;

  if (passed === 0) confidence = 0.02;
  if (requiredFailed) confidence = Math.min(confidence, 0.07);
  if (requiredMissing) confidence = Math.min(confidence, 0.28);
  if (missing / totalWeight > 0.35) confidence = Math.min(confidence, 0.72);
  confidence = clamp(confidence, 0.01, 0.98);

  return {
    id: rule.id,
    name: rule.name,
    confidence: Math.round(confidence * 100),
    status: missingViews.length ? "候选·待补视角" : conflicts.length ? "近似匹配" : "符合古法定义",
    reasons,
    conflicts,
    missingViews,
    evidence: {
      ...evidenceBase,
      apiPage: rule.page,
      quote: rule.quote,
      gloss: rule.gloss,
    },
  };
}

export function matchAncientCatRules(analysis) {
  const results = rules
    .map((rule) => evaluateRule(rule, analysis))
    .filter((result) => result.confidence >= 8)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);

  if (results.length > 0) return results;

  return [
    {
      id: "CAT-UNRESOLVED",
      name: "未定相",
      confidence: 0,
      status: "需要更多视角",
      reasons: [],
      conflicts: [],
      missingViews: ["补拍自然光全身照", "补拍背部与完整尾巴", "补拍腹部和四足"],
      evidence: {
        ...evidenceBase,
        apiPage: 21,
        quote: "何物无形，何物无相。形相既具，优劣从分。",
        gloss: "当前照片不足以完成严格的古籍图案判定。",
      },
    },
  ];
}

export { rules as ancientColorRules };

const traitNames = {
  "CAT-COLOR-008": "乌云盖雪",
  "CAT-COLOR-009": "踏雪寻梅",
  "CAT-COLOR-010": "雪里拖枪",
  "CAT-COLOR-011": "玄尾垂珠",
  "CAT-COLOR-012": "挂印拖枪",
  "CAT-COLOR-013": "负印拖枪",
  "CAT-COLOR-014": "银枪铁瓶",
  "CAT-COLOR-018": "金簪银瓶",
  "CAT-COLOR-017": "金被银床",
  "CAT-COLOR-015": "锦纹绣虎",
  "CAT-COLOR-016": "金钱梅花",
  "CAT-COLOR-019": "将军挂印",
  "CAT-COLOR-007": "三彩玳瑁",
  "CAT-COLOR-003": "纯黄金丝",
  "CAT-COLOR-004": "四时皆好",
};

const skillNames = {
  "CAT-COLOR-008": ["雪爪无声", "玄云蔽月"],
  "CAT-COLOR-009": ["踏雪寻梅", "寒枝听风"],
  "CAT-COLOR-010": ["银原拖枪", "霜尾破阵"],
  "CAT-COLOR-011": ["玄夜垂珠", "一点照雪"],
  "CAT-COLOR-012": ["印星镇煞", "墨枪巡夜"],
  "CAT-COLOR-013": ["负印藏锋", "拖枪回雪"],
  "CAT-COLOR-014": ["银枪贯夜", "铁瓶藏锋"],
  "CAT-COLOR-018": ["金簪照雪", "银瓶流光"],
  "CAT-COLOR-017": ["金被护身", "银床回元"],
  "CAT-COLOR-015": ["绣虎生风", "金点逐影"],
  "CAT-COLOR-016": ["梅花踏影", "金钱裂阵"],
  "CAT-COLOR-019": ["将军点印", "黄符镇阵"],
  "CAT-COLOR-007": ["三彩流焰", "玳瑁幻身"],
  "CAT-COLOR-003": ["金丝流光", "暖阳护体"],
  "CAT-COLOR-004": ["四时皆好", "纯元守一"],
};

function hash(text) {
  let value = 2166136261;
  for (const character of text) {
    value ^= character.codePointAt(0) || 0;
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function stat(seed, offset, confidence) {
  const spread = (hash(`${seed}:${offset}`) % 34) + 48;
  return Math.min(99, Math.round(spread + confidence * 0.17));
}

function rarity(confidence) {
  if (confidence >= 88) return { label: "神品", stars: 5, color: "赤金" };
  if (confidence >= 72) return { label: "灵品", stars: 4, color: "青金" };
  if (confidence >= 52) return { label: "逸品", stars: 3, color: "银墨" };
  return { label: "玄品", stars: 2, color: "烟青" };
}

function appearanceIdentity(analysis) {
  const colors = analysis?.phenotype?.base_colors || [];
  const pattern = analysis?.phenotype?.pattern;
  if (pattern === "tricolor" || (colors.includes("black") && colors.includes("white") && colors.includes("yellow_or_orange"))) return { name: "三花猫", trait: "三彩流霞" };
  if (colors.includes("yellow_or_orange")) return { name: "橘猫", trait: pattern === "tabby" ? "橘影金纹" : "流金暖阳" };
  if (colors.includes("black") && colors.includes("white")) return { name: "黑白猫", trait: "玄素分明" };
  if (colors.length === 1 && colors.includes("black")) return { name: "黑猫", trait: "玄夜凝光" };
  if (colors.length === 1 && colors.includes("white")) return { name: "白猫", trait: "霜雪凝华" };
  if (colors.includes("gray_or_blue")) return { name: "灰猫", trait: "烟岚藏影" };
  if (pattern === "tabby") return { name: "狸花猫", trait: "狸纹生风" };
  return { name: "家猫", trait: "灵猫入画" };
}

export function buildCardProfile(analysis, match) {
  const seed = `${match?.id || "CAT-UNRESOLVED"}|${analysis?.phenotype?.base_colors?.join("-") || "unknown"}|${match?.confidence || 0}`;
  const confidence = Number(match?.confidence || 0);
  const grade = rarity(confidence);
  const appearance = appearanceIdentity(analysis);
  const ancientTrait = traitNames[match?.id] || "灵猫未定";
  const trait = appearance.trait;
  const skills = skillNames[match?.id] || ["听风辨影", "伏夜潜行"];
  const vitality = stat(seed, "vitality", confidence);
  const force = stat(seed, "force", confidence);
  const agility = stat(seed, "agility", confidence);
  const spirit = stat(seed, "spirit", confidence);

  return {
    name: appearance.name,
    trait,
    commonName: appearance.name,
    ancientName: match?.name || "未定相",
    ancientTrait,
    rank: `${grade.label} · ${appearance.name}异兽`,
    rarity: grade,
    stats: { vitality, force, agility, spirit },
    totalPower: vitality + force + agility + spirit,
    skills,
    epithet: analysis?.plain_summary || "以本猫真实外观炼成的电子异兽。",
    cardNo: `MY-${String(hash(seed)).slice(0, 8).padStart(8, "0")}`,
    disclaimer: "数值为文化游戏化演绎，不代表真实健康、性格或战斗能力。",
  };
}

const canonNotes = {
  "CAT-COLOR-001": {
    category: "毛色总评",
    title: "纯黄为上",
    quote: "以纯黄为上，纯白次之，纯黑又次之……皆贵乎色之纯也。",
    gloss: "《猫苑》把纯黄色列在毛色品评之首，但特别强调一个“纯”字。",
    page: "21—22",
  },
  "CAT-COLOR-003": {
    category: "毛色古名",
    title: "金丝",
    quote: "纯黄为金丝，宜母猫；纯黑为铁色，宜公猫。",
    gloss: "古人把纯黄猫称作“金丝”；性别偏好只是清代品评，不作现代结论。",
    page: "22",
  },
  "CAT-COLOR-004": {
    category: "纯色总名",
    title: "四时好",
    quote: "凡纯色无论黄白黑，皆名四时好。",
    gloss: "只有毛色纯一时才能直接使用这个古名；明显虎斑只能算同色相关。",
    page: "22",
  },
  "CAT-COLOR-006": {
    category: "纹色品评",
    title: "金丝褐",
    quote: "金丝褐色者尤佳；金丝褐色最威豪。",
    gloss: "褐色中见金丝般纹理被评为佳色。橘色虎斑与它有视觉关联，但不是仅凭一张照片就能下的定名。",
    page: "22",
  },
  "CAT-COLOR-009": {
    category: "四足花色",
    title: "踏雪寻梅",
    quote: "若仅止四蹄白者，名踏雪寻梅，其纯黄白爪者同。",
    gloss: "黄身猫如果只有四只爪子为白，古籍也归入“踏雪寻梅”。",
    page: "23",
  },
  "CAT-COLOR-017": {
    category: "腹背花色",
    title: "金被银床",
    quote: "黄身白肚者，名金被银床。",
    gloss: "黄橘色背身配白色腹部，才可使用这个名称。",
    page: "24",
  },
  "CAT-SHAPE-001": {
    category: "头面",
    title: "头面贵圆",
    quote: "头面贵圆。",
    gloss: "古法把圆整的头脸列为佳相；需正面、无遮挡照片再判。",
    page: "19",
  },
  "CAT-SHAPE-003": {
    category: "耳相",
    title: "耳小而薄",
    quote: "耳贵小贵薄。",
    gloss: "耳朵大小和厚薄属于另一套形相观察，不能由毛色名称代替。",
    page: "19",
  },
  "CAT-EYE-001": {
    category: "眼相",
    title: "金银眼色",
    quote: "眼贵金银色。",
    gloss: "古籍重金、银眼色；闪光灯和室内偏色会误判，需自然光眼部近照。",
    page: "19",
  },
  "CAT-TAIL-001": {
    category: "尾相",
    title: "长细尖尾",
    quote: "尾贵长细尖，尾节贵短。",
    gloss: "需要一张从尾根到尾尖都完整可见的照片，才能按这条细判。",
    page: "20",
  },
};

function note(id, status, tone, extra = {}) {
  return { id, ...canonNotes[id], status, tone, ...extra };
}

/**
 * Build an evidence ledger instead of forcing one photograph into one poetic name.
 * The ledger distinguishes visible support, loose relevance, and views still needed.
 */
export function buildAncientNotes(analysis, primaryMatch) {
  const colors = analysis?.phenotype?.base_colors || [];
  const pattern = analysis?.phenotype?.pattern;
  const regions = analysis?.phenotype?.region_colors || {};
  const visibleParts = new Set(analysis?.visible_parts || []);
  const isOrange = colors.includes("yellow_or_orange");
  const isSolid = pattern === "solid";
  const notes = [];
  const seen = new Set();
  const add = (item) => {
    if (!item || seen.has(item.id)) return;
    notes.push(item);
    seen.add(item.id);
  };

  if (isOrange) {
    add(note("CAT-COLOR-003", isSolid ? "毛色符合" : "橘色相关 · 非纯色", isSolid ? "match" : "related"));
    add(note("CAT-COLOR-001", isSolid ? "符合纯黄条件" : "主色相合 · 纯度待定", isSolid ? "match" : "related"));
    add(note("CAT-COLOR-004", isSolid ? "符合纯色条件" : "同色相关 · 不直接定名", isSolid ? "match" : "related"));

    if (pattern === "tabby" || colors.includes("brown") || colors.includes("black")) {
      add(note("CAT-COLOR-006", "虎斑视觉相关", "related"));
    }

    const bellyColors = regions?.belly?.visible ? regions.belly.colors || [] : null;
    if (bellyColors?.includes("white")) {
      add(note("CAT-COLOR-017", "黄身白腹 · 可对应", "match"));
    } else if (bellyColors) {
      add(note("CAT-COLOR-017", "腹部不白 · 本图不符合", "excluded"));
    } else {
      add(note("CAT-COLOR-017", "补拍腹部可判", "unlock"));
    }

    const pawColors = regions?.paws?.visible ? regions.paws.colors || [] : null;
    if (pawColors?.includes("white")) {
      add(note("CAT-COLOR-009", "见白爪 · 还需核四足", "related"));
    } else if (pawColors) {
      add(note("CAT-COLOR-009", "四爪不白 · 本图不符合", "excluded"));
    } else {
      add(note("CAT-COLOR-009", "补拍四爪可判", "unlock"));
    }
  } else if (primaryMatch?.evidence) {
    add({
      id: primaryMatch.id,
      category: "本图首选",
      title: primaryMatch.name,
      quote: primaryMatch.evidence.quote,
      gloss: primaryMatch.evidence.gloss,
      page: String(primaryMatch.evidence.apiPage),
      status: primaryMatch.status,
      tone: primaryMatch.confidence >= 72 ? "match" : "related",
    });
  }

  const faceShape = analysis?.phenotype?.face_shape;
  if (faceShape === "round") add(note("CAT-SHAPE-001", "圆脸 · 照片可对应", "match"));
  else if (faceShape === "long") add(note("CAT-SHAPE-001", "长脸 · 本条不符合", "excluded"));
  else add(note("CAT-SHAPE-001", visibleParts.has("face") ? "正面无遮挡可细判" : "补拍正面可判", "unlock"));

  const earSize = analysis?.phenotype?.ear_shape;
  if (earSize === "small") add(note("CAT-SHAPE-003", "小耳可见 · 厚薄待判", "related"));
  else if (earSize === "large") add(note("CAT-SHAPE-003", "耳形偏大 · 本条不符合", "excluded"));
  else add(note("CAT-SHAPE-003", visibleParts.has("ears") ? "耳部近照可细判" : "补拍双耳可判", "unlock"));

  const eyeColors = analysis?.phenotype?.eye_colors || [];
  if (eyeColors.some((color) => color === "gold" || color === "silver" || color === "copper")) {
    add(note("CAT-EYE-001", "金银系眼色 · 可对应", "match"));
  } else if (!eyeColors.includes("unknown") && eyeColors.length) {
    add(note("CAT-EYE-001", "眼色已见 · 本条不符合", "excluded"));
  } else {
    add(note("CAT-EYE-001", visibleParts.has("eyes") ? "自然光近照可细判" : "补拍双眼可判", "unlock"));
  }

  const tail = analysis?.phenotype?.tail || {};
  if (tail.length === "long" && tail.thickness === "thin" && tail.tip_shape === "pointed") {
    add(note("CAT-TAIL-001", "长、细、尖 · 可对应", "match"));
  } else if (Object.values(tail).some((value) => value !== "unknown")) {
    add(note("CAT-TAIL-001", "尾部部分可见 · 条件未齐", "related"));
  } else {
    add(note("CAT-TAIL-001", visibleParts.has("full_tail") ? "尾部清晰照可细判" : "补拍完整尾巴可判", "unlock"));
  }

  return {
    totalRecords: 69,
    relevantCount: notes.length,
    notes,
  };
}

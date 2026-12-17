import type {
  AuditFinding,
  Claim,
  EvidenceStatus,
  ParsedScene,
  PropContext,
  ResearchSession,
  SceneResearchData,
  ScopeAssessment,
} from "./types";

const DEFAULT_DIMENSIONS = ["服装", "交通", "建筑", "店铺", "广告", "食物", "物价", "语言", "家具"];
const DIMENSION_KEYS: Record<string, string> = {
  服装: "wardrobe",
  交通: "transport",
  建筑: "architecture",
  店铺: "commerce",
  广告: "advertising",
  食物: "food",
  物价: "prices",
  语言: "dialogue",
  家具: "furniture",
};
const SHANGHAI_PLACES = ["霞飞路", "南京路", "静安寺路", "北京东路", "大光明", "金城大戏院", "黄浦剧场"];
const IDENTITY_TERMS = ["女学生", "男学生", "学生", "教师", "工人", "职员", "商人", "记者", "演员", "警察", "儿童"];
const GENERIC_AUDIT_TOKENS = [
  "笔记本电脑", "搪瓷保温杯", "百雀羚雪花膏", "自动扶梯", "聚酯纤维", "智能手机", "电子邮件",
  "塑料包装", "塑料瓶", "塑料袋", "易拉罐", "圆珠笔", "录音机", "电冰箱", "电视机", "收音机",
  "留声机", "照相机", "信用卡", "驾驶证", "保温杯", "搪瓷杯", "玻璃瓶", "广告牌", "学生装",
  "中山装", "高跟鞋", "运动鞋", "手提包", "雪花膏", "百雀羚", "口红", "香水", "腕表", "手表",
  "冰箱", "空调", "电风扇", "吹风机", "电梯", "身份证", "护照", "电话", "电脑", "手机", "互联网",
  "拉链", "涤纶", "旗袍", "皮鞋", "眼镜", "书包", "铁盒", "纸盒", "香烟", "火柴", "路牌", "菜单",
].sort((a, b) => b.length - a.length);
const PRODUCTION_ACTIONS = [
  "走进", "走出", "拿出", "取出", "掏出", "拿起", "放下", "举起", "端起", "递给", "递出", "打开", "关上",
  "拧开", "点燃", "戴上", "摘下", "穿上", "脱下", "坐上", "摆着", "放着", "挂着", "贴着", "按下", "拨动", "启动",
  "拆开", "塞进", "摆进", "收进", "收好", "放进", "放入", "放在", "换上", "装上", "固定", "敲击", "放辣",
].sort((a, b) => b.length - a.length);
const PREPOSED_OBJECT_ACTIONS = [
  "塞进", "摆进", "收进", "收好", "放进", "放入", "放在", "放辣", "拆开", "打开", "端起", "拿起", "固定", "换上", "装上",
].sort((a, b) => b.length - a.length);
const PRODUCTION_OBJECT_SUFFIXES = [
  "咖啡馆", "咖啡厅", "电影院", "有轨电车", "出租汽车", "黄包车", "折叠相机", "照相机", "学生装", "中山装", "高跟鞋",
  "运动鞋", "手提包", "广告牌", "驾驶证", "身份证", "笔记本电脑", "电风扇", "信用卡", "雪花膏", "圆珠笔", "书包",
  "皮箱", "铁盒", "纸盒", "纸包", "托盘", "方糖夹", "茶缸", "钱夹", "票根", "听诊器", "电键", "闪光灯泡", "罗盘",
  "路牌", "招牌", "海报", "菜单", "唱片", "车票", "门票", "证件", "护照", "相机", "胶卷",
  "手机", "电话", "电报", "电脑", "笔记本", "报纸", "杂志", "手表", "腕表", "眼镜", "香水", "口红", "香烟", "火柴",
  "钢笔", "铅笔", "皮包", "箱子", "旗袍", "大衣", "外套", "衬衫", "裙子", "裤子", "丝袜", "袜子", "皮鞋",
  "帽子", "自行车", "汽车", "电车", "轿车", "卡车", "台灯", "电灯", "扇子", "桌子", "椅子", "凳子", "沙发",
  "柜子", "瓶", "罐", "杯", "壶", "碗", "盘", "筷子", "刀叉", "盒", "书", "床", "灯", "车",
].sort((a, b) => b.length - a.length);
const VENUE_OBJECT = /电影院|戏院|剧场|咖啡馆|咖啡厅|饭店|餐厅|商店$/;
const TRANSPORT_OBJECT = /有轨电车|出租汽车|黄包车|自行车|汽车|电车|轿车|卡车|车$/;

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function firstMatch(text: string, terms: string[]): string | undefined {
  return terms.find((term) => text.includes(term));
}

function findYear(text: string): number | undefined {
  const match = text.match(/(?:18|19|20)\d{2}/);
  return match ? Number(match[0]) : undefined;
}

function findCalendarDate(text: string): { month?: number; day?: number } {
  const match = text.match(/(?:18|19|20)\d{2}\s*年\s*(\d{1,2})\s*月(?:\s*(\d{1,2})\s*[日号])?/);
  if (!match) return {};
  const month = Number(match[1]);
  const day = match[2] ? Number(match[2]) : undefined;
  if (month < 1 || month > 12 || (day !== undefined && (day < 1 || day > 31))) return {};
  return { month, day };
}

function inferLocation(text: string): string {
  if (/上海|沪上|沪西|沪东/.test(text)) return "上海";
  const city = text.match(/(北京城|北京市?|天津|广州|杭州|南京市|苏州|武汉|重庆|成都)/)?.[1];
  if (city) return city;
  if (SHANGHAI_PLACES.some((place) => text.includes(place))) return "上海";
  return "未识别";
}

function extractRoute(text: string): string[] {
  return SHANGHAI_PLACES
    .filter((place) => text.includes(place))
    .map((place) => ({ place, index: text.indexOf(place) }))
    .sort((a, b) => a.index - b.index)
    .map(({ place }) => place)
    .slice(0, 5);
}

function inferDimensions(text: string, character: string[], route: string[]): string[] {
  const dimensions = new Set<string>();
  if (character.length) ["服装", "语言"].forEach((item) => dimensions.add(item));
  if (route.length) ["交通", "建筑", "店铺", "广告"].forEach((item) => dimensions.add(item));
  if (/咖啡|饭店|餐厅|酒吧|茶馆|吃|喝|菜单/.test(text)) ["食物", "物价", "家具", "广告"].forEach((item) => dimensions.add(item));
  if (/电影|戏院|剧场|广告|招牌|海报/.test(text)) ["建筑", "广告", "服装"].forEach((item) => dimensions.add(item));
  if (/车|电车|黄包车|汽车|步行|船/.test(text)) dimensions.add("交通");
  return dimensions.size ? DEFAULT_DIMENSIONS.filter((item) => dimensions.has(item)) : [...DEFAULT_DIMENSIONS];
}

function assessScope(year: number | undefined, location: string): ScopeAssessment {
  const yearInScope = year !== undefined && year >= 1920 && year <= 1949;
  const locationInScope = location === "上海";
  if (year === undefined || location === "未识别") {
    return {
      eligible: false,
      yearInScope,
      locationInScope,
      label: "missing-context",
      message: `还缺${year === undefined ? "明确年份" : ""}${year === undefined && location === "未识别" ? "和" : ""}${location === "未识别" ? "地点" : ""}；补齐后才能执行时间与地域过滤。`,
    };
  }
  if (!yearInScope || !locationInScope) {
    return {
      eligible: false,
      yearInScope,
      locationInScope,
      label: "outside-scope",
      message: `当前 MVP 只覆盖 1920–1949 年上海；该输入为 ${year} · ${location}，不会套用上海样例结论。`,
    };
  }
  return {
    eligible: true,
    yearInScope,
    locationInScope,
    label: "within-scope",
    message: "已通过 1920–1949 上海范围门禁，可进入本地证据切片检索。",
  };
}

export function parseSceneText(rawText: string): ParsedScene {
  const normalized = rawText.trim();
  const lines = normalized ? normalized.split(/\n+/).map((line) => line.trim()).filter(Boolean) : [];
  const year = findYear(normalized);
  const { month, day } = findCalendarDate(normalized);
  const location = inferLocation(normalized);
  const route = extractRoute(normalized);
  const age = normalized.match(/\b(\d{1,2})\s*岁/)?.[0];
  const identity = firstMatch(normalized, IDENTITY_TERMS);
  const classHint = normalized.match(/(?:中产|富裕|贫寒|工薪|商人|知识分子)家庭\??/)?.[0];
  const character = unique([age, identity, classHint].filter((item): item is string => Boolean(item)));
  const season = firstMatch(normalized, ["冬季", "冬天", "夏季", "夏天", "春季", "春天", "秋季", "秋天"]) ?? "季节未识别";
  const timeOfDay = firstMatch(normalized, ["清晨", "早晨", "上午", "中午", "放学后", "下午", "傍晚", "夜晚", "深夜"]) ?? "时段未识别";
  const signalCount = [year !== undefined, location !== "未识别", route.length > 0, character.length > 0, season !== "季节未识别", timeOfDay !== "时段未识别"].filter(Boolean).length;

  return {
    rawText: normalized,
    lines,
    year,
    month,
    day,
    season,
    timeOfDay,
    location,
    route,
    character,
    researchDimensions: inferDimensions(normalized, character, route),
    confidence: Math.round(38 + (signalCount / 6) * 60),
    scope: assessScope(year, location),
  };
}

function cloneClaim(base: Claim, patch: Partial<Claim> & Pick<Claim, "id">): Claim {
  return { ...base, ...patch };
}

function gapClaim(id: string, title: string, text: string, caveat: string): Claim {
  return {
    id,
    title,
    text,
    status: "verify",
    confidence: "low",
    sourceRefs: [],
    reasoning: "当前仅检索项目内已校核的证据切片；零命中只表示这份切片尚未覆盖该主张。",
    coverage: "本地证据切片零命中",
    caveat,
    evidenceKind: "coverage-gap",
  };
}

function genericCafeReferenceClaim(base: Claim, year: number | undefined): Claim {
  const targetYear = year ?? "目标年份";
  const isResearchedSceneYear = year === 1934;
  return cloneClaim(base, {
    id: `claim-runtime-cafe-generic-${year ?? "unknown"}`,
    title: `${targetYear}年未指明咖啡馆的场景定位`,
    text: isResearchedSceneYear
      ? "1934年7月商业名录已给出霞飞路643号 Alcazar、817号 Little Chocolate Shop 与南京路107号 Chocolate Shop 三个候选；剧本没有指定门牌，因此候选存在仍不能把会面地点判绿。"
      : `1934年商业名录与1936年馆藏内外景可以提供咖啡馆候选；但剧本没有指明店名或门牌，因此不能证明${targetYear}年的会面地点就是其中某一家。`,
    status: "verify",
    confidence: isResearchedSceneYear ? "high" : "medium",
    reasoning: isResearchedSceneYear
      ? "1934年原始名录直接支持三个经营实体、地址与经营类型，1936年内外景只补视觉；未指定门牌时，证据不能替用户选择唯一场所。"
      : "商业名录和照片能提供候选实体与空间参考，但不能替代剧本所指场所的实体消歧和目标年份营业证据。",
    coverage: "1934年咖啡馆候选与相邻年份内外景参考；不覆盖剧本中的未指名场所",
    caveat: isResearchedSceneYear
      ? "最少改动方案是把南京路107号 Chocolate Shop 作为候选；若采用，继续补查冬季营业、同店内观、菜单与人物消费能力。霞飞路643号在1934年应先用Alcazar，不沿用旧名Tkachenko Bros.。"
      : "可作为候选与空间美术参考；若创作决定采用某店，仍需补查目标年份的广告、地址、营业信息、菜单与价格。",
    evidenceKind: "related-reference",
  });
}

function dimensionGapClaim(parsed: ParsedScene, dimension: string): Claim {
  const year = parsed.year ?? "目标年份";
  const place = parsed.route.at(-1) ?? parsed.location;
  const identity = parsed.character.find((item) => /学生|教师|工人|职员|商人|记者|演员|警察|儿童/.test(item));
  const sceneSubject = /电影|戏院|剧场/.test(parsed.rawText) ? "电影院门口" : "场景";
  const plans: Record<string, { title: string; query: string; datasets: string[]; reason: string; next: string }> = {
    服装: {
      title: `${year}年${place}${sceneSubject}的${identity ?? "人物"}服装`,
      query: `${year} ${place} ${identity ?? "行人"} 服装 ${sceneSubject}`,
      datasets: ["电影知识库·照片", "民国期刊·书影", "民国期刊·篇章全文"],
      reason: "服装必须同时匹配年份、地点、人物身份与季节，近邻年份的视觉材料只能提供检索线索。",
      next: `按“${identity ?? "行人"}＋${parsed.season}＋${place}”检索照片和报刊插图，并核对图片日期与人物身份。`,
    },
    交通: {
      title: `${year}年到达${place}${sceneSubject}的交通方式`,
      query: `${year} ${place} 电车 黄包车 出租汽车 站点 线路`,
      datasets: ["上海地名志·道路", "民国期刊·篇章全文", "电影知识库·照片"],
      reason: "交通工具存在不等于该线路、站点和到达方式在目标日期与地点成立。",
      next: `先核对${place}道路时间链，再查同期线路、站点和街景照片；未找到站点证据前不判绿色。`,
    },
    建筑: {
      title: `${year}年${place}${sceneSubject}的场馆与入口建筑`,
      query: `${year} ${place} 电影院 戏院 建筑 入口 地址`,
      datasets: ["电影知识库·影剧院", "历史建筑", "上海地名志·经济文化地名"],
      reason: "“电影院门口”需要落到具体场馆、当时名称、地址、开业时间和入口形态。",
      next: `用${place}消歧影剧院实体，逐项核对名称、地址、开业时间与建筑照片。`,
    },
    店铺: {
      title: `${year}年${place}${sceneSubject}周边店铺`,
      query: `${year} ${place} 电影院 附近 商店 公司 行号 营业`,
      datasets: ["上海地名志·经济文化地名", "民国期刊·篇章全文", "民国期刊·书影"],
      reason: "周边商业必须证明店名、地址和营业时间在目标年份同时成立，不能只凭后来的城市记忆补景。",
      next: `检索${place}地址、商店广告和行号记录，建立“店名—门牌—营业年份”三字段对照。`,
    },
    广告: {
      title: `${year}年${place}${sceneSubject}的广告与招牌`,
      query: `${year} ${place} 电影院 广告 招牌 海报 字体`,
      datasets: ["民国期刊·书影", "电影知识库·照片", "民国期刊·篇章全文"],
      reason: "广告内容、品牌包装、字体和张贴位置都可能产生年代错置，需要同年图像或报刊原页支持。",
      next: `优先检索${year}年书影与街景照片，再把品牌、版式和字体分别建成可回查候选。`,
    },
    食物: {
      title: `${year}年${place}${sceneSubject}可见或供应的食物饮品`,
      query: `${year} ${place} 菜单 食品 饮料 咖啡 广告`,
      datasets: ["民国期刊·篇章全文", "民国期刊·书影", "电影知识库·照片"],
      reason: "食品名称、供应场所和人物消费情境需要分别核对。",
      next: "查找同年菜单、食品广告与场所介绍；没有直接菜单时保持待核。",
    },
    物价: {
      title: `${year}年${place}${sceneSubject}相关消费价格`,
      query: `${year} ${place} 价目 菜单 票价 广告`,
      datasets: ["民国期刊·篇章全文", "民国期刊·书影", "电影知识库·影剧院"],
      reason: "价格高度依赖日期、场所与商品规格，不能从相邻年份直接外推。",
      next: "检索带日期的价目、菜单、票价或广告原页，并记录币制与商品规格。",
    },
    语言: {
      title: `${year}年${place}${sceneSubject}中的人物用语`,
      query: `${year} 上海 ${identity ?? "人物"} 口语 称谓 对话`,
      datasets: ["民国期刊·篇章全文", "近代图书", "电影知识库·电影"],
      reason: "称谓与口语需要匹配人物身份和交流情境，单一文学文本不能代表全部社会用语。",
      next: `从${identity ?? "同类人物"}同期文本和电影对白交叉取样，并保留体裁差异。`,
    },
    家具: {
      title: `${year}年${place}${sceneSubject}的室内家具与陈设`,
      query: `${year} ${place} 电影院 室内 家具 陈设 座椅`,
      datasets: ["电影知识库·照片", "民国期刊·书影", "历史建筑"],
      reason: "家具样式必须落到具体场所和使用空间，通用年代风格图不能代替现场证据。",
      next: "检索具体场馆室内照、开业报道和陈设广告，分别标注直接证据与风格参考。",
    },
  };
  const plan = plans[dimension] ?? {
    title: `${year}年${place}的${dimension}考据`,
    query: `${year} ${place} ${dimension}`,
    datasets: ["民国期刊·篇章全文", "民国期刊·书影"],
    reason: "该维度已从输入中识别，但本地证据切片尚未形成可判真的原子主张。",
    next: `围绕“${dimension}”进入官方全文和图像数据继续检索。`,
  };
  return {
    ...gapClaim(
      `claim-runtime-dimension-${DIMENSION_KEYS[dimension] ?? auditTokenKey(dimension)}`,
      plan.title,
      `系统已把“${dimension}”拆成独立考据项；当前本地证据切片尚未直接覆盖${year}年${place}的这一工作面。`,
      plan.next,
    ),
    reasoning: plan.reason,
    coverage: `考据维度：${dimension} · 直接来源 0`,
    researchDimension: dimension,
    query: plan.query,
    suggestedDatasets: plan.datasets,
  };
}

function runtimeClaim(base: Claim, year: number | undefined, calendar: { month?: number; day?: number } = {}): Claim {
  if (base.id === "claim-nylon") {
    if (year !== undefined && year < 1937) {
      return cloneClaim(base, {
        id: `claim-runtime-nylon-${year}`,
        title: `${year}年出现尼龙丝袜`,
        text: `${year}年出现“尼龙丝袜”早于1937年实验品与1940年商业上市记录，属于时代错误。`,
        status: "anachronism",
        confidence: "high",
      });
    }
    return cloneClaim(base, {
      id: `claim-runtime-nylon-${year ?? "unknown"}`,
      title: `${year ?? "目标年份"}尼龙丝袜在上海的流通情况`,
      text: year && year >= 1940
        ? `尼龙丝袜在美国于1940年商业上市，但现有证据不足以证明${year}年已在上海及该人物身份中流通。`
        : "现有材料只覆盖1937年实验品、1939年公开展示和1940年美国商业上市，不能支持该场景中的实际流通。",
      status: "verify",
      confidence: "medium",
      caveat: "必须补查上海同期报刊广告、商店目录或进口记录，不能把海外上市时间直接当成本地可得性。",
    });
  }

  if (base.id === "claim-road-name") {
    if (year === undefined) {
      return cloneClaim(base, {
        id: "claim-runtime-road-unknown",
        title: "目标年份使用“霞飞路”称谓",
        text: "缺少目标年份，无法与霞飞路1943年10月10日的名称终止日比较。",
        status: "verify",
        confidence: "medium",
      });
    }

    if (year === 1943) {
      const beforeTransition = calendar.month !== undefined
        && (calendar.month < 10 || (calendar.month === 10 && calendar.day !== undefined && calendar.day < 10));
      const afterTransition = calendar.month !== undefined
        && (calendar.month > 10 || (calendar.month === 10 && calendar.day !== undefined && calendar.day > 10));
      if (!beforeTransition && !afterTransition) {
        return cloneClaim(base, {
          id: `claim-runtime-road-1943-${calendar.month ?? "year"}-${calendar.day ?? "unknown"}`,
          title: "1943年使用“霞飞路”称谓",
          text: "道路本体记录霞飞路于1943年10月10日结束、泰山路同日开始；当前日期粒度不足以判断场景位于转换前后。",
          status: "verify",
          confidence: "medium",
          caveat: "补齐月日；10月10日当天保持待核，转换前可支持正式称谓，转换后应改用泰山路。",
        });
      }
      if (beforeTransition) {
        return cloneClaim(base, {
          id: `claim-runtime-road-1943-${calendar.month}-${calendar.day ?? "month"}`,
          title: "1943年改名前使用“霞飞路”称谓",
          text: "道路本体显示霞飞路名称截至1943年10月10日；该场景日期位于转换前，可支持正式称谓。",
        });
      }
    }

    if (year > 1943 || (year === 1943 && calendar.month !== undefined)) {
      const targetDate = year === 1943 ? `1943年${calendar.month}月${calendar.day ? `${calendar.day}日` : ""}` : `${year}年`;
      return cloneClaim(base, {
        id: `claim-runtime-road-${year}-${calendar.month ?? "year"}-${calendar.day ?? "unknown"}`,
        title: `${targetDate}仍使用“霞飞路”正式称谓`,
        text: `上海图书馆道路本体显示霞飞路于1943年10月10日结束，后继泰山路同日开始；${targetDate}继续把霞飞路作为正式路名存在时代冲突。`,
        status: "anachronism",
        confidence: "high",
        caveat: "该判断针对路牌、地址、旁白等正式当时称谓；人物沿用口语旧称仍需另行核实，不能自动判红。",
      });
    }
    return cloneClaim(base, {
      id: `claim-runtime-road-${year}`,
      title: `${year}年使用“霞飞路”称谓`,
      text: `上海图书馆道路本体支持${year}年仍使用“霞飞路”这一正式历史路名。`,
    });
  }

  if (base.id === "claim-cafe") {
    if (year !== undefined && year >= 1934 && year <= 1949) {
      return cloneClaim(base, {
        id: `claim-runtime-cafe-${year}`,
        title: `${year}年大光明附设咖啡馆的场所存在`,
        text: `剧本已明确指向大光明；馆藏实体记录1933年重建后的大光明设有咖啡馆，可支持这一命名场所及其附设空间。`,
        status: "supported",
        confidence: "high",
        reasoning: "剧本对象与馆藏命名实体一致；馆藏同时给出重建年代、地点与附设空间类型。",
        coverage: "明确命名的大光明附设咖啡馆：场所存在与空间功能",
        caveat: "只支持命名场所及附设咖啡馆存在；具体营业日、菜单、价格、桌椅和人物消费情境仍需另行补证。",
        evidenceKind: "historical",
      });
    }
    return cloneClaim(base, {
      id: `claim-runtime-cafe-${year ?? "unknown"}`,
      title: `${year ?? "目标年份"}大光明附设咖啡馆`,
      text: year === 1933
        ? "当前材料只证明大光明在1933年落成后设有咖啡馆，缺少月日，不能覆盖1933年内任意具体场景。"
        : "当前材料证明1933年重建后设有咖啡馆，但不足以支持目标年份的具体营业状态。",
      status: "verify",
      confidence: "medium",
    });
  }

  if (base.id === "claim-jincheng-open" && year !== undefined) {
    const beforeOpening = year < 1934 || (year === 1934 && calendar.month !== undefined && calendar.month < 2);
    if (beforeOpening) {
      const targetDate = calendar.month === undefined ? `${year}年` : `${year}年${calendar.month}月${calendar.day ? `${calendar.day}日` : ""}`;
      return cloneClaim(base, {
        id: `claim-runtime-jincheng-${year}-${calendar.month ?? "year"}-${calendar.day ?? "unknown"}`,
        title: `${targetDate}出现金城大戏院`,
        text: `馆藏记录显示金城大戏院于1934年2月1日开业；${targetDate}出现该场馆属于时代错误。`,
        status: "anachronism",
        confidence: "high",
      });
    }
    if (year === 1934 && calendar.month === undefined) {
      return cloneClaim(base, {
        id: "claim-runtime-jincheng-1934-year",
        title: "1934年出现金城大戏院",
        text: "馆藏记录给出1934年2月1日开业；只有年份时无法判断场景位于开业前还是开业后。",
        status: "verify",
        confidence: "medium",
        caveat: "补齐月日；2月1日前应判为时代错误，开业日及之后才有直接支持。",
      });
    }
  }

  if (base.id === "claim-visual-language" && year !== undefined && year !== 1934 && year !== 1935) {
    return cloneClaim(base, {
      id: `claim-runtime-visual-${year}`,
      title: `1934–1935馆藏视觉对${year}年场景的近邻参考`,
      text: `现有海报、剧照与场馆图像集中在1934–1935年，只能作为${year}年场景的近邻视觉线索。`,
      status: "verify",
      confidence: "medium",
      evidenceKind: "related-reference",
      caveat: "必须继续补查目标年份材料；不能把近邻素材直接当成同年现场记录。",
    });
  }

  return cloneClaim(base, { id: `claim-runtime-${base.id.replace("claim-", "")}-${year ?? "unknown"}` });
}

function finding(id: string, line: number, token: string, claim: Claim, message?: string): AuditFinding {
  return {
    id,
    line,
    token,
    status: claim.status,
    message: message ?? claim.text,
    claimRef: claim.id,
  };
}

function addClaim(target: Claim[], claim: Claim): Claim {
  const existing = target.find((item) => item.id === claim.id);
  if (existing) return existing;
  target.push(claim);
  return claim;
}

function auditTokenKey(token: string): string {
  return [...token].map((character) => character.codePointAt(0)?.toString(16) ?? "0").join("-");
}

function uncoveredAuditTokens(line: string, lineNumber: number, audit: AuditFinding[]): string[] {
  const matched: string[] = [];
  for (const token of GENERIC_AUDIT_TOKENS) {
    if (!line.includes(token)) continue;
    const overlapsExisting = audit.some((findingItem) => findingItem.line === lineNumber
      && (findingItem.token.includes(token) || token.includes(findingItem.token)));
    const overlapsMatched = matched.some((existing) => existing.includes(token) || token.includes(existing));
    if (!overlapsExisting && !overlapsMatched) matched.push(token);
  }
  return matched;
}

function normalizeProductionObject(value: string): string {
  const stripClassifier = (input: string) => input
    .replace(/^(?:了|着|过)+/, "")
    .replace(/^(?:这|那|每|各)?(?:一|两|几)?(?:个|件|部|只|把|张|台|辆|本|份|盒|瓶|罐|杯|条|支|枚|块|套|双|顶|面|包)/, "")
    .trim();
  let token = stripClassifier(value.trim())
    .replace(/[里中内外上下前后]$/, "")
    .trim();
  if (token.includes("的")) token = token.slice(token.lastIndexOf("的") + 1).trim();
  return stripClassifier(token).slice(0, 28);
}

function productionObjectsFromActions(line: string): string[] {
  const actionPattern = new RegExp(`(?:${PRODUCTION_ACTIONS.join("|")})([^，。；！？、\\n]{1,36})`, "g");
  const preposedPattern = new RegExp(`(?:把|将)([^，。；！？、\\n]{1,36}?)(?:${PREPOSED_OBJECT_ACTIONS.join("|")})`, "g");
  const objects: string[] = [];
  const capture = (value: string) => {
    const token = normalizeProductionObject(value);
    if (!token || !PRODUCTION_OBJECT_SUFFIXES.some((suffix) => token.endsWith(suffix))) return;
    if (!objects.some((existing) => existing.includes(token) || token.includes(existing))) objects.push(token);
  };
  for (const match of line.matchAll(preposedPattern)) capture(match[1] ?? "");
  for (const match of line.matchAll(actionPattern)) {
    const token = normalizeProductionObject(match[1] ?? "");
    capture(token);
  }
  return objects;
}

interface ComposedProductionObject {
  token: string;
  lineNumber: number;
  evidenceClaimId?: string;
}

function lastLineContaining(lines: string[], terms: string[]): number {
  let lineNumber = 1;
  lines.forEach((line, index) => {
    if (terms.some((term) => term && line.includes(term))) lineNumber = index + 1;
  });
  return lineNumber;
}

function joinDistinctParts(parts: string[]): string {
  return parts.reduce((result, part) => {
    if (!part || result.includes(part)) return result;
    return `${result}${part}`;
  }, "");
}

function crossSentenceProductionObjects(lines: string[]): ComposedProductionObject[] {
  const objects: ComposedProductionObject[] = [];
  const add = (token: string, terms: string[], windowLines: string[], windowStart: number, evidenceClaimId?: string) => {
    if (!token || objects.some((item) => item.token === token)) return;
    objects.push({ token, lineNumber: windowStart + lastLineContaining(windowLines, terms), evidenceClaimId });
  };

  for (let windowStart = 0; windowStart < lines.length; windowStart += 1) {
    const windowLines = lines.slice(windowStart, windowStart + 3);
    const text = windowLines.join("。 ");
    const container = text.match(/(铁皮托盘|铁盒|纸盒|玻璃瓶|木盒)/)?.[1];
    if (container) {
      const content = text.match(/(?:里面|盒内|瓶内|其中)(?:装的|装着|装了)?(?:是)?\s*([\u3400-\u9fffA-Za-z0-9·-]{2,12})/)?.[1];
      const brand = text.match(/(?:印着|写着|标着)\s*([\u3400-\u9fffA-Za-z0-9·-]{2,10})/)?.[1];
      if (content) add(
        joinDistinctParts([brand ?? "", content, container]),
        [container, content, brand ?? ""],
        windowLines,
        windowStart,
      );
    }

    const brandedContainer = text.match(/((?:铁皮|木质|搪瓷|玻璃|纸质|银制)?(?:托盘|铁盒|纸盒|玻璃瓶|木盒))/)?.[1];
    const brandedHead = brandedContainer?.match(/托盘|铁盒|纸盒|玻璃瓶|木盒/)?.[0];
    if (brandedContainer && brandedHead) {
      const pattern = new RegExp(`(?:它|其|${brandedHead})[^，。；！？\\n]{0,14}(?:印着|写着|标着)\\s*([\\u3400-\\u9fffA-Za-z0-9·-]{2,10})`);
      const brand = text.match(pattern)?.[1];
      if (brand) add(joinDistinctParts([brand, brandedContainer]), [brandedContainer, brand], windowLines, windowStart);
    }

    if (/丝袜/.test(text) && /尼龙(?:货|材质)?/.test(text)) {
      add("尼龙丝袜", ["丝袜", "尼龙"], windowLines, windowStart, "claim-nylon");
    }
  }

  return objects;
}

function productionObjectClaim(parsed: ParsedScene, token: string, lineNumber: number, extraction: "action-object" | "cross-sentence" = "action-object"): Claim {
  const year = parsed.year ?? "目标年份";
  const isCrossSentence = extraction === "cross-sentence";
  const datasets = VENUE_OBJECT.test(token)
    ? ["电影知识库·影剧院", "历史建筑", "民国期刊·篇章全文"]
    : TRANSPORT_OBJECT.test(token)
      ? ["上海地名志·道路", "民国期刊·篇章全文", "电影知识库·照片"]
      : ["民国期刊·篇章全文", "民国期刊·书影", "电影知识库·照片"];
  return {
    ...gapClaim(
      `claim-runtime-cue-${lineNumber}-${auditTokenKey(token)}`,
      `${year}年上海场景中的“${token}”`,
      isCrossSentence
        ? `剧本在相邻三行内分别给出“${token}”的品牌、材质、内容物或容器属性；组合对象需要制作部门落实，但当前本地证据切片尚未覆盖它在${year}年上海的外观、流通或使用情境。`
        : `剧本动作把“${token}”变成了制作部门需要落实的场所或物件；当前本地证据切片尚未覆盖它在${year}年上海的外观、流通或使用情境。`,
      `进入同期报刊全文、书影、照片与实体数据核对“${token}”；找到直接材料并完成人工判读前保持橙色。`,
    ),
    reasoning: isCrossSentence
      ? "系统只在最多三行的局部窗口内合并品牌、材质、内容物与容器属性；组合结果只生成查询任务，不是历史存在性或年代正确性的裁定。"
      : "系统只利用“动作谓词—制作对象”结构生成查询任务；这一抽取结果不是历史存在性或年代正确性的裁定。",
    coverage: `剧本 L${String(lineNumber).padStart(2, "0")} ${isCrossSentence ? "跨句属性组合" : "动作对象"} · 直接来源 0`,
    query: `${year} 上海 ${token} 广告 照片 流通`,
    suggestedDatasets: datasets,
  };
}

export function createResearchSession(rawText: string, data: SceneResearchData): ResearchSession {
  const parsed = parseSceneText(rawText);
  const base = new Map(data.claims.map((claim) => [claim.id, claim]));
  const claims: Claim[] = [];
  const audit: AuditFinding[] = [];
  const isSeedScene = parsed.rawText === data.scene.script.join("\n");

  // The seed scene may reuse its curated evidence claims, but its line findings must
  // still be generated by the same extractor as every edited or imported script.
  if (isSeedScene) claims.push(...data.claims);

  if (!parsed.scope.eligible) {
    const claim = gapClaim("claim-runtime-scope", "输入尚未通过 MVP 范围门禁", parsed.scope.message, "补齐年份和地点，或把场景调整到 1920–1949 年上海后再检索。");
    claims.push(claim);
    return { parsed, claims, audit, relatedMediaRefs: [], reviewedTokenCount: 0, retrievalLabel: "未执行证据检索" };
  }

  parsed.lines.forEach((line, lineIndex) => {
    const lineNumber = lineIndex + 1;
    const apply = (token: string, baseId: string, suffix: string, message?: string) => {
      if (!line.includes(token)) return;
      const baseClaim = base.get(baseId);
      if (!baseClaim) return;
      const claim = addClaim(claims, isSeedScene ? baseClaim : runtimeClaim(baseClaim, parsed.year, parsed));
      audit.push(finding(`audit-runtime-${suffix}-${lineNumber}`, lineNumber, token, claim, message));
    };

    apply("霞飞路", "claim-road-name", "road");
    apply("尼龙丝袜", "claim-nylon", "nylon");
    if (!line.includes("尼龙丝袜")) apply("尼龙", "claim-nylon", "nylon-short");
    apply("金城大戏院", "claim-jincheng-open", "jincheng");
    if (/坐车|电车站|有轨电车|黄包车|出租汽车/.test(line)) {
      const token = line.match(/坐车|电车站|有轨电车|黄包车|出租汽车/)?.[0];
      const baseClaim = base.get("claim-transit");
      if (token && baseClaim) {
        const claim = addClaim(claims, isSeedScene ? baseClaim : runtimeClaim(baseClaim, parsed.year, parsed));
        audit.push(finding(`audit-runtime-transit-${lineNumber}`, lineNumber, token, claim));
      }
    }
    if (/大光明/.test(line) && /咖啡馆|咖啡厅|咖啡/.test(line)) {
      const baseClaim = base.get("claim-cafe");
      if (baseClaim) {
        const claim = addClaim(claims, isSeedScene ? baseClaim : runtimeClaim(baseClaim, parsed.year, parsed));
        audit.push(finding(`audit-runtime-cafe-${lineNumber}`, lineNumber, "大光明", claim));
      }
    } else if (/咖啡馆|咖啡厅/.test(line)) {
      const token = line.match(/咖啡馆|咖啡厅/)?.[0];
      const baseClaim = base.get("claim-cafe");
      if (token && baseClaim) {
        const claim = addClaim(claims, isSeedScene ? baseClaim : genericCafeReferenceClaim(baseClaim, parsed.year));
        const message = parsed.year === 1934
          ? "1934年名录已有南京路107号 Chocolate Shop 等候选，但剧本没有指定门牌，不能据此把该场所判绿。"
          : `剧本没有指明具体咖啡馆；现有1934名录与1936内外景只能提供候选，不能据此把${parsed.year ?? "目标年份"}的会面场所判绿。`;
        audit.push(finding(`audit-runtime-cafe-${lineNumber}`, lineNumber, token, claim, message));
      }
    }

    productionObjectsFromActions(line).forEach((token) => {
      const overlapsExisting = audit.some((findingItem) => findingItem.line === lineNumber
        && (findingItem.token.includes(token) || token.includes(findingItem.token)));
      if (overlapsExisting) return;
      const claim = addClaim(claims, productionObjectClaim(parsed, token, lineNumber));
      audit.push(finding(
        `audit-runtime-cue-${lineNumber}-${auditTokenKey(token)}`,
        lineNumber,
        token,
        claim,
        `从动作结构中抽出“${token}”作为制作考据点；当前没有本地史料裁定，零命中不代表历史上不存在。`,
      ));
    });

    uncoveredAuditTokens(line, lineNumber, audit).forEach((token) => {
      const claim = addClaim(claims, {
        ...gapClaim(
          `claim-runtime-audit-${lineNumber}-${auditTokenKey(token)}`,
          `${parsed.year}年上海场景中出现“${token}”`,
          `现有本地证据切片没有覆盖“${token}”在${parsed.year}年上海的出现、流通范围或人物使用情境。`,
          `进入民国期刊全文、书影与照片接口核对“${token}”；找到直接材料前保持橙色。`,
        ),
        coverage: `剧本 L${String(lineNumber).padStart(2, "0")} 高风险词 · 直接来源 0`,
        query: `${parsed.year ?? "目标年份"} 上海 ${token} 广告 照片 流通 使用`,
        suggestedDatasets: ["民国期刊·篇章全文", "民国期刊·书影", "电影知识库·照片"],
      });
      audit.push(finding(
        `audit-runtime-generic-${lineNumber}-${auditTokenKey(token)}`,
        lineNumber,
        token,
        claim,
        `“${token}”尚无本地裁定，已拆成独立考据点；零命中不代表历史上不存在。`,
      ));
    });
  });

  crossSentenceProductionObjects(parsed.lines).forEach(({ token, lineNumber, evidenceClaimId }) => {
    const existing = audit.find((item) => item.token === token);
    if (existing) return;
    const evidenceClaim = evidenceClaimId ? base.get(evidenceClaimId) : undefined;
    const claim = evidenceClaim
      ? addClaim(claims, isSeedScene ? evidenceClaim : runtimeClaim(evidenceClaim, parsed.year, parsed))
      : addClaim(claims, productionObjectClaim(parsed, token, lineNumber, "cross-sentence"));
    audit.push(finding(
      `audit-runtime-composed-${lineNumber}-${auditTokenKey(token)}`,
      lineNumber,
      token,
      claim,
      evidenceClaim
        ? `跨句属性已合并为“${token}”，并交由同一原子史料规则判定。`
        : `跨句品牌、材质或容器属性已合并为“${token}”；当前没有本地史料裁定，零命中不代表历史上不存在。`,
    ));
  });

  if (!isSeedScene && parsed.character.some((item) => item.includes("学生")) && parsed.year && Math.abs(parsed.year - 1935) <= 3) {
    const character = base.get("claim-character-reference");
    if (character) addClaim(claims, runtimeClaim(character, parsed.year));
  }
  if (!isSeedScene && parsed.year && Math.abs(parsed.year - 1935) <= 2) {
    const visual = base.get("claim-visual-language");
    if (visual) addClaim(claims, runtimeClaim(visual, parsed.year));
  }

  if (!isSeedScene) parsed.researchDimensions.forEach((dimension) => addClaim(claims, dimensionGapClaim(parsed, dimension)));

  if (!claims.length) {
    claims.push(gapClaim("claim-runtime-zero-match", "当前证据切片未命中可判定主张", `输入已经通过范围门禁，但项目内现有 ${data.sources.length} 个来源节点没有覆盖其中的具体人物、地点或物件。`, "进入官方报刊、图片、道路与建筑接口继续检索；在命中直接史料前保持橙色。"));
  }

  const relatedMediaRefs = parsed.year && Math.abs(parsed.year - 1935) <= 3
    ? data.media.map((asset) => asset.id)
    : [];
  const directCount = claims.filter((claim) => claim.status === "supported" || claim.status === "anachronism").length;
  const gapCount = claims.filter((claim) => claim.status === "verify").length;
  const counts = statusCounts(claims);

  return {
    parsed,
    claims,
    audit,
    relatedMediaRefs,
    reviewedTokenCount: audit.length,
    retrievalLabel: isSeedScene
      ? `${counts.supported} 项支持 · ${counts.verify} 项待核 · ${counts.anachronism} 项时代错误`
      : `${directCount} 项可判定 · ${gapCount} 项待补证`,
  };
}

export function evaluateProp(query: string, context: PropContext, data: SceneResearchData): Claim {
  const normalized = query.trim();
  const base = new Map(data.claims.map((claim) => [claim.id, claim]));
  const get = (id: string) => base.get(id);

  if (!normalized) return gapClaim("claim-runtime-prop-empty", "请输入需要核验的对象", "没有物件、品牌、车型或场所名称，无法生成可判真的主张。", "至少提供对象名称；年份、地点与身份越完整，判断越可靠。");
  if (context.year === undefined || !context.location.trim()) {
    return gapClaim("claim-runtime-prop-context", `“${normalized}”缺少场景上下文`, "道具核验不能只回答“何时发明”，还需要年份与地域才能判断实际可得性。", "补齐年份和地点后再核验；人物身份用于进一步判断流通与使用可能性。");
  }
  if (context.year < data.project.temporalScope.from || context.year > data.project.temporalScope.to || !/上海|沪上|沪西|沪东/.test(context.location)) {
    return gapClaim(
      "claim-runtime-prop-scope",
      `“${normalized}”超出当前道具核验范围`,
      `当前 MVP 只核验 1920–1949 年上海；该上下文为 ${context.year} 年 ${context.location.trim()}，没有套用上海样例结论。`,
      "把年份和地点调整到当前 MVP 范围，或等待后续扩充新的地域证据库。",
    );
  }

  if (/尼龙|丝袜/.test(normalized) && !/丝袜奶茶|奶茶丝袜/.test(normalized)) {
    const claim = get("claim-nylon");
    if (claim) return runtimeClaim(claim, context.year);
  }
  if (/菜单|价格|桌椅|家具|陈设/.test(normalized) && /咖啡|大光明/.test(normalized)) {
    const claim = get("claim-cafe-details");
    if (claim) return runtimeClaim(claim, context.year);
  }
  if (/大光明/.test(normalized) && /咖啡|咖啡馆|咖啡厅/.test(normalized) && !/大光明牌|咖啡粉|咖啡豆/.test(normalized)) {
    const claim = get("claim-cafe");
    if (claim) return runtimeClaim(claim, context.year);
  }
  if (/霞飞路/.test(normalized) && !/站|电车|线路|车/.test(normalized)) {
    const claim = get("claim-road-name");
    if (claim) return runtimeClaim(claim, context.year);
  }
  if (/黄浦剧场/.test(normalized)) {
    const claim = get("claim-jincheng-open");
    if (claim) {
      return cloneClaim(claim, {
        id: `claim-runtime-huangpu-name-${context.year}`,
        title: `${context.year}年使用“黄浦剧场”称谓`,
        text: "现有来源标题只把“黄浦剧场”标为金城大戏院的现名，没有提供历史改名日期，不能据此支持目标年份使用该称谓。",
        status: "verify",
        confidence: "medium",
        caveat: "补查机构沿革或同期报刊；改名日期确认前保持橙色。",
      });
    }
  }
  if (/金城大戏院/.test(normalized)) {
    const claim = get("claim-jincheng-open");
    if (claim) return runtimeClaim(claim, context.year);
  }
  if (/车|站|线路|黄包车|电车|汽车/.test(normalized)) {
    const claim = get("claim-transit");
    if (claim) return runtimeClaim(claim, context.year);
  }

  return gapClaim(
    `claim-runtime-prop-gap-${normalized.length}`,
    `“${normalized}”当前未命中可判定证据`,
    `现有本地证据切片没有覆盖“${normalized}”在 ${context.year} 年 ${context.location} 的出现或流通情况。`,
    "需要进入官方全文与图像接口继续检索；零命中不能改写为“当时不存在”。",
  );
}

export function statusCounts(claims: Claim[]): Record<EvidenceStatus, number> {
  return claims.reduce<Record<EvidenceStatus, number>>(
    (counts, claim) => ({ ...counts, [claim.status]: counts[claim.status] + 1 }),
    { supported: 0, verify: 0, anachronism: 0 },
  );
}

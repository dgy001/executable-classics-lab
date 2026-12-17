const CAT_CHENG_VOLUME_ONE = "https://ctext.org/wiki.pl?if=gb&chapter=745784";
const CAT_CHENG_VOLUME_THREE = "https://ctext.org/wiki.pl?if=gb&chapter=690716";
const CAT_CHENG_VOLUME_FOUR = "https://ctext.org/wiki.pl?if=gb&chapter=226518";
const CAT_CHENG_VOLUME_FIVE = "https://ctext.org/wiki.pl?if=gb&chapter=591625";
const CAT_CHENG_VOLUME_SIX = "https://ctext.org/wiki.pl?if=gb&chapter=429764";
const CAT_CHENG_VOLUME_SEVEN = "https://ctext.org/wiki.pl?if=gb&chapter=356918";
const CAT_CHENG_VOLUME_EIGHT = "https://ctext.org/wiki.pl?if=gb&chapter=211754";
const PALACE_CAT_HISTORY = "https://img.dpm.org.cn/Uploads/File/2022/06/08/u62a046b5637b3.pdf";
const CAT_YUAN_INSTANCE = "http://data.library.sh.cn/gj/resource/instance/nvsdv8qgq2q8z4i6";
const XIAN_CHAN_SCAN = "https://commons.wikimedia.org/wiki/File:Shanghai_%E9%8A%9C%E8%9F%AC%E5%B0%8F%E9%8C%84%E5%85%AB%E5%8D%B7.pdf";

const records = [
  {
    id: "LORE-NAME-001", category: "名号", title: "狸奴",
    quote: "猫曰狸狌，又曰狸奴，又曰狻猊。",
    gloss: "“狸奴”不是品种，而是古人最有亲昵感的猫称之一。",
    source: "《猫乘》卷一引《事物绀珠》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "LORE-NAME-002", category: "名号", title: "乌圆",
    quote: "猫，一名为乌圆，一名蒙贵。",
    gloss: "“乌圆”常被用作猫的雅称，并不等于今天所说的黑猫品种。",
    source: "《猫乘》卷一引《格古论》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "LORE-NAME-003", category: "名号", title: "白老",
    quote: "家有猫名曰白老。",
    gloss: "故事里的“白老”到任后捕得多只老鼠，是古代有名有姓的家猫。",
    source: "《猫乘》卷一引《唐余录》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "LORE-NAME-004", category: "名号", title: "七只名猫",
    quote: "东守、白凤、紫英、怯愤、锦带、云团、万贯。",
    gloss: "张抟所养名猫的七个名字，说明古人也会认真给猫建立个体身份。",
    source: "《猫乘》卷一引《记事珠》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "LORE-NAME-005", category: "名号", title: "鼠将",
    quote: "其中曰鼠将者，猫也。",
    gloss: "唐人观玩禽兽的“十玩”中，猫被冠以“鼠将”之号。",
    source: "《猫乘》卷一引《清异录》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "LORE-NAME-006", category: "名号", title: "古人也给花色起名",
    quote: "纯白者名一块玉；身黑而腹白者名乌云罩雪；黄尾白身者名金钩挂玉瓶。",
    gloss: "同一花色在不同时期和地方会出现异名，不能强行合并成唯一标准。",
    source: "《猫乘》卷一引《在园杂志》", era: "明代旧闻", sourceUrl: CAT_CHENG_VOLUME_ONE,
    orangeRelated: true,
  },
  {
    id: "LORE-TYPE-001", category: "种类", title: "红叱拨",
    quote: "灵武所产猫，有名红叱拨者。",
    gloss: "“红叱拨”是灵武所产猫的历史名称；名称带“红”，但原文没有给出足够外形细节。",
    source: "《猫乘》卷一引《酉阳杂俎》", era: "唐代旧闻", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "LORE-TYPE-002", category: "种类", title: "海州猫",
    quote: "海州猫，为天下第一。",
    gloss: "陆游笔下极高的一句地域猫评价，但并未给出今天意义上的品种标准。",
    source: "《猫乘》卷五引《剑南诗稿》", era: "宋代", sourceUrl: CAT_CHENG_VOLUME_FIVE,
  },
  {
    id: "LORE-TYPE-003", category: "种类", title: "褐花与青骢",
    quote: "楚州射阳猫，有褐花色者；灵武猫，有青骢色者。",
    gloss: "早期文献已经按地域记录特殊毛色，可扩展成古代猫种地图。",
    source: "《猫乘》卷五引《酉阳杂俎》", era: "唐代旧闻", sourceUrl: CAT_CHENG_VOLUME_FIVE,
    orangeRelated: true,
  },
  {
    id: "LORE-TYPE-004", category: "种类", title: "暹罗狮猫",
    quote: "暹罗产狮猫。",
    gloss: "这是古籍中的地域来源说法，不能直接等同于现代“暹罗猫”品种。",
    source: "《猫乘》卷五引《一统志》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_FIVE,
  },
  {
    id: "LORE-TYPE-005", category: "种类", title: "狮猫形体",
    quote: "狮猫，身大、长毛、蓬尾。",
    gloss: "古代狮猫的三个醒目标志：体大、长毛和蓬松尾巴。",
    source: "《猫乘》卷五引《事物绀珠》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_FIVE,
  },
  {
    id: "LORE-TYPE-006", category: "种类", title: "临安狮猫",
    quote: "都人畜猫，长毛白色者，名狮猫。",
    gloss: "宋代临安把长毛白猫称为狮猫，主要作为观赏猫珍爱。",
    source: "《猫乘》卷五引《咸淳临安志》", era: "宋代", sourceUrl: CAT_CHENG_VOLUME_FIVE,
  },
  {
    id: "LORE-TYPE-007", category: "种类", title: "三脚猫",
    quote: "果有一枚，极善捕鼠，而走不成步，循檐上壁，如飞也。",
    gloss: "“三脚猫”不只有俗语出处，明代笔记还记录了一只行动特殊却善捕鼠的猫。",
    source: "《猫乘》卷五引《七修类稿》", era: "明代", sourceUrl: CAT_CHENG_VOLUME_FIVE,
  },
  {
    id: "LORE-NATURE-001", category: "猫性", title: "如小虎",
    quote: "猫如小虎……其色不一，善捕鼠嗜鱼。",
    gloss: "古人从形貌、毛色、捕鼠和喜食鱼四个方面概括家猫。",
    source: "《猫乘》卷一引《妮古录》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "LORE-NATURE-002", category: "猫性", title: "金银异瞳",
    quote: "猫自番来者，有金眼、银眼，有一金一银。",
    gloss: "古籍已经注意到金眼、银眼以及一金一银的异色瞳现象。",
    source: "《猫乘》卷一引《物理小识》", era: "明清", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "LORE-NATURE-003", category: "猫性", title: "猫眼知时",
    quote: "猫旦暮目睛圆，及午即旋敛如一线。",
    gloss: "这是对猫瞳孔随光照收缩现象的古代观察，后来又被演成“猫眼知时”。",
    source: "《猫乘》卷一引《埤雅》", era: "宋代旧闻", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "LORE-NATURE-004", category: "猫性", title: "洗面客至",
    quote: "猫洗面过耳，则客至。",
    gloss: "猫洗脸被附会成客人将至，是民间观察与占候混合的例子。",
    source: "《猫乘》卷一引《酉阳杂俎》", era: "唐代旧闻", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "LORE-NATURE-005", category: "猫性", title: "护书之职",
    quote: "一入其中，不动声色，顿使群鼠潜踪避去。",
    gloss: "古人养猫不只为捕鼠，也重视它让群鼠避退、保护书籍的威慑作用。",
    source: "《猫乘》卷七录《狸奴说》", era: "明代", sourceUrl: CAT_CHENG_VOLUME_SEVEN,
  },
  {
    id: "LORE-RITE-001", category: "聘猫", title: "迎猫报功",
    quote: "迎猫，为其食田鼠也。",
    gloss: "《礼记》蜡祭把猫作为护田除鼠的有功之物迎祭。",
    source: "《礼记·郊特牲》", era: "先秦礼制文献", sourceUrl: PALACE_CAT_HISTORY,
  },
  {
    id: "LORE-RITE-002", category: "聘猫", title: "买鱼穿柳",
    quote: "闻道狸奴将数子，买鱼穿柳聘衔蝉。",
    gloss: "黄庭坚写下用鱼正式“聘”小猫的风俗，“衔蝉”也是猫的雅称。",
    source: "《猫乘》卷八录黄庭坚《乞猫诗》", era: "宋代", sourceUrl: CAT_CHENG_VOLUME_EIGHT,
  },
  {
    id: "LORE-RITE-003", category: "聘猫", title: "裹盐迎猫",
    quote: "裹盐迎得小狸奴，尽护山房万卷书。",
    gloss: "陆游用盐迎来小猫，希望它守护满屋藏书。",
    source: "《猫乘》卷八录陆游《赠猫诗》", era: "宋代", sourceUrl: CAT_CHENG_VOLUME_EIGHT,
  },
  {
    id: "LORE-RITE-004", category: "聘猫", title: "鱼餐策勋",
    quote: "鱼餐虽薄真无愧，不向花间捕蝶忙。",
    gloss: "一只认真捕鼠、不贪玩扑蝶的猫，在诗中以“策勋”论功。",
    source: "《猫乘》卷八录陆游诗", era: "宋代", sourceUrl: CAT_CHENG_VOLUME_EIGHT,
  },
  {
    id: "LORE-RITE-005", category: "聘猫", title: "猫作暖足",
    quote: "夜常暖足有狸奴。",
    gloss: "短短一句记录了猫从捕鼠动物进入卧榻、陪伴人的日常生活。",
    source: "《猫乘》卷八录陆游诗", era: "宋代", sourceUrl: CAT_CHENG_VOLUME_EIGHT,
  },
  {
    id: "LORE-ART-001", category: "诗画", title: "粉鼻",
    quote: "连夕狸奴磔鼠频，怒髯噀血护残囷。",
    gloss: "“粉鼻”是陆游所养猫的名字，诗里写它连续捕鼠守护粮仓。",
    source: "《猫乘》卷八录陆游《赠粉鼻诗》", era: "宋代", sourceUrl: CAT_CHENG_VOLUME_EIGHT,
  },
  {
    id: "LORE-ART-002", category: "诗画", title: "狸奴衔鱼图",
    quote: "宋徽宗有《狸奴衔鱼图》。",
    gloss: "猫不只进入诗文，也成为宫廷绘画中独立的描绘对象。",
    source: "《猫乘》卷六引《画史》", era: "宋画记载", sourceUrl: CAT_CHENG_VOLUME_SIX,
  },
  {
    id: "LORE-ART-003", category: "诗画", title: "花阴睡猫",
    quote: "花阴闲卧小于菟，堂上氍毹锦绣铺。",
    gloss: "“小于菟”即小虎，睡猫被放在花阴与锦毯构成的富丽场景中。",
    source: "《猫乘》卷八录柳贯《题睡猫图诗》", era: "元代", sourceUrl: CAT_CHENG_VOLUME_EIGHT,
  },
  {
    id: "LORE-ART-004", category: "诗画", title: "人与猫分席",
    quote: "氍毹分坐与狸奴。",
    gloss: "人与猫共享坐席，呈现古代家猫作为伴侣动物的一面。",
    source: "《猫乘》卷八录刘仲尹诗", era: "金代", sourceUrl: CAT_CHENG_VOLUME_EIGHT,
  },
  {
    id: "LORE-ART-005", category: "诗画", title: "花下弄儿",
    quote: "花下狸奴卧弄儿。",
    gloss: "诗句捕捉母猫与幼猫在花下休憩玩耍的生活画面。",
    source: "《猫乘》卷八录沈说诗", era: "宋代", sourceUrl: CAT_CHENG_VOLUME_EIGHT,
  },
  {
    id: "LORE-ART-006", category: "诗画", title: "宣和三猫",
    quote: "一质纯黄，面特白……一杂斑，质为玳瑁……一白者，正面熟寐。",
    gloss: "宋徽宗画猫的旧记同时描述纯黄、玳瑁与白猫三种形象；纯黄猫可作为本猫的古画联想。",
    source: "《猫乘》卷六引祝允明《怀星堂集》", era: "明代记宋画", sourceUrl: CAT_CHENG_VOLUME_SIX,
    orangeRelated: true,
  },
];

const dossierRecords = [
  {
    id: "DOS-BIRTH-001", category: "孕育", title: "两月而生",
    quote: "猫之孕也，两月而生，一乳数子。",
    gloss: "这是古人记录的猫妊娠时长与一胎多子的观察；是否怀孕不能靠普通照片判断。",
    source: "《猫乘》卷一引《本草纲目》", era: "明代旧闻", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "DOS-BIRTH-002", category: "孕育", title: "春生为佳",
    quote: "凡狗秋生者佳；猫，春生者佳。",
    gloss: "这是明清时期的季节性品评，不是现代繁育结论。",
    source: "《猫乘》卷一引《物理小识》", era: "明清", sourceUrl: CAT_CHENG_VOLUME_ONE,
  },
  {
    id: "DOS-BIRTH-003", category: "孕育", title: "两猫互乳",
    quote: "二猫产七子，同一栖，一出则一留，留者均乳之。",
    gloss: "古籍记载两只母猫共同照料幼猫，是对家猫协同育幼的观察。",
    source: "《猫乘》卷四引《江湖长瓮集》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_FOUR,
  },
  {
    id: "DOS-CARE-001", category: "畜养", title: "以盐易猫",
    quote: "吴俗，以盐易猫。",
    gloss: "江南旧俗以盐作为迎猫礼物，和诗里的“裹盐迎猫”互相印证。",
    source: "《猫乘》卷三引《茶烟阁体物集》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_THREE,
  },
  {
    id: "DOS-CARE-002", category: "畜养", title: "每日供鱼",
    quote: "凡宅舍养猫，则每日有人供鱼鳅。",
    gloss: "记录宋代城市中为家猫供应鱼食的日常；不是现代营养配方。",
    source: "《猫乘》卷三引《梦粱录》", era: "宋代", sourceUrl: CAT_CHENG_VOLUME_THREE,
  },
  {
    id: "DOS-CARE-003", category: "畜养", title: "专用猫食盆",
    quote: "今宣炉内有猫食盆者，是也。",
    gloss: "明代宫廷养猫甚至使用专门制作的铜质猫食器。",
    source: "《猫乘》卷三引《在园杂志》", era: "明代旧闻", sourceUrl: CAT_CHENG_VOLUME_THREE,
  },
  {
    id: "DOS-CARE-004", category: "畜养", title: "猫窝与猫鱼",
    quote: "有猫窝、猫鱼。",
    gloss: "城市小商品中已经出现猫窝与猫食，说明养猫形成了稳定的生活需求。",
    source: "《猫乘》卷三引《武林市肆记》", era: "宋代旧闻", sourceUrl: CAT_CHENG_VOLUME_THREE,
  },
  {
    id: "DOS-CURE-001", category: "调治", title: "猫病旧方",
    quote: "《猫乘》卷三辑录猫病、受伤与生虱等旧方。",
    gloss: "这些内容只用于展示古代动物医疗史，未经现代兽医学验证，禁止照方操作。",
    source: "《猫乘》卷三·调治", era: "历史医方", sourceUrl: CAT_CHENG_VOLUME_THREE, safety: "古方禁用",
  },
  {
    id: "DOS-CURE-002", category: "调治", title: "暑月浴猫",
    quote: "京师六月六日，浴猫犬于河。",
    gloss: "这是一条时令风俗记录，不是现代洗护建议，更不能据此把猫带入自然水体。",
    source: "《猫乘》卷三引《野获编》", era: "明代旧闻", sourceUrl: CAT_CHENG_VOLUME_THREE, safety: "仅作史料",
  },
  {
    id: "DOS-CURE-003", category: "调治", title: "古代治虱记录",
    quote: "旧籍曾以植物捣擦处理猫虱。",
    gloss: "成分、浓度与毒性均不可靠；现实中应使用兽医确认的猫用驱虫方案。",
    source: "《猫乘》卷三引《扣钵斋纂》", era: "历史医方", sourceUrl: CAT_CHENG_VOLUME_THREE, safety: "古方禁用",
  },
  {
    id: "DOS-HUNT-001", category: "捕鼠", title: "伏身候鼠",
    quote: "卑身而伏，以俟敖者。",
    gloss: "古籍注意到猫压低身体、等待猎物的伏击姿态。",
    source: "《猫乘》卷四引《庄子》", era: "先秦", sourceUrl: CAT_CHENG_VOLUME_FOUR,
  },
  {
    id: "DOS-HUNT-002", category: "捕鼠", title: "善捕者常静",
    quote: "猫之善捕鼠者，日常睡；终日跳掷者，必不。",
    gloss: "这是古人对捕鼠猫行为的经验判断，只能结合主人长期观察，不能由一张照片推出。",
    source: "《猫乘》卷四引《陈止斋集》", era: "宋代", sourceUrl: CAT_CHENG_VOLUME_FOUR,
  },
  {
    id: "DOS-HUNT-003", category: "捕鼠", title: "蚕猫",
    quote: "蚕时，村人蓄猫驱鼠，谓之蚕猫。",
    gloss: "养蚕季节专门蓄猫驱鼠，体现猫在家庭生产中的职业角色。",
    source: "《猫乘》卷四引《诗传名物集览》", era: "清辑录", sourceUrl: CAT_CHENG_VOLUME_FOUR,
  },
  {
    id: "DOS-HUNT-004", category: "捕鼠", title: "镇鼠胜于食鼠",
    quote: "一入其中，不动声色，顿使群鼠潜踪避去。",
    gloss: "古人也重视猫让鼠群不敢出现的威慑作用，而不仅统计捕杀数量。",
    source: "《猫乘》卷七录《狸奴说》", era: "明代", sourceUrl: CAT_CHENG_VOLUME_SEVEN,
  },
];

const categoryOrder = ["名号", "种类", "猫性", "聘猫", "诗画"];

export function buildCatLore(analysis) {
  const isOrange = analysis?.phenotype?.base_colors?.includes("yellow_or_orange");
  const collections = categoryOrder.map((category) => {
    const items = records
      .filter((record) => record.category === category)
      .sort((a, b) => Number(Boolean(isOrange && b.orangeRelated)) - Number(Boolean(isOrange && a.orangeRelated)))
      .map(({ orangeRelated: _orangeRelated, ...record }) => ({
        ...record,
        relation: isOrange && _orangeRelated ? "与本猫毛色相关" : "猫典扩展",
      }));
    return { category, count: items.length, items };
  });

  return {
    strictRecords: 69,
    loreRecords: records.length,
    libraryTotal: 69 + records.length + dossierRecords.length,
    collections,
  };
}

function mapAncientNote(item) {
  return {
    id: item.id,
    category: item.category,
    title: item.title,
    quote: item.quote,
    gloss: item.gloss,
    source: `《猫苑》卷上 · 比赛官方PDF第${item.page}页`,
    era: "清代辑录",
    sourceUrl: CAT_YUAN_INSTANCE,
    relation: item.status,
    tone: item.tone,
  };
}

function mapDossierRecord(item, relation, tone = "archive") {
  return { ...item, relation, tone };
}

export function buildCatDossier(analysis, ancientNotes) {
  const isOrange = analysis?.phenotype?.base_colors?.includes("yellow_or_orange");
  const shapeIds = new Set(["CAT-SHAPE-001", "CAT-SHAPE-003", "CAT-EYE-001", "CAT-TAIL-001"]);
  const shapeItems = (ancientNotes?.notes || []).filter((item) => shapeIds.has(item.id)).map(mapAncientNote);
  const typeItems = records.filter((item) => item.category === "种类").map((item) => mapDossierRecord(
    item,
    isOrange && item.orangeRelated ? "与本猫毛色相关" : "古代种类参照",
    isOrange && item.orangeRelated ? "related" : "archive",
  ));
  const artItems = records.filter((item) => item.category === "诗画").map((item) => mapDossierRecord(
    item,
    isOrange && item.orangeRelated ? "按本猫花色推荐" : "古代猫画参照",
    isOrange && item.orangeRelated ? "related" : "archive",
  ));
  const directAncientItems = (ancientNotes?.notes || [])
    .filter((item) => item.tone === "match" || item.tone === "related")
    .map(mapAncientNote);
  const relevantItems = [...directAncientItems, ...typeItems, ...artItems]
    .filter((item) => item.tone === "match" || item.tone === "related")
    .filter((item, index, list) => list.findIndex((candidate) => candidate.id === item.id) === index)
    .sort((a, b) => Number(b.tone === "match") - Number(a.tone === "match"));
  const citedSources = new Set([...records, ...dossierRecords].map((item) => item.source));

  const sectionSpecs = [
    { key: "birth", title: "孕育", decision: "需主人信息", summary: "照片不能判断孕育状态，只展示古代观察。", items: dossierRecords.filter((item) => item.category === "孕育").map((item) => mapDossierRecord(item, "需主人补充", "owner")) },
    { key: "shape", title: "形体", decision: "照片可匹配", summary: "依据脸、耳、眼、尾等可见表型逐条对应。", items: shapeItems },
    { key: "care", title: "畜养", decision: "通用猫典", summary: "提供古代迎猫、猫食与日常器物记录。", items: dossierRecords.filter((item) => item.category === "畜养").map((item) => mapDossierRecord(item, "生活史料", "archive")) },
    { key: "cure", title: "调治", decision: "仅作历史", summary: "古方不作为现实诊疗建议，不提供可执行剂量。", items: dossierRecords.filter((item) => item.category === "调治").map((item) => mapDossierRecord(item, item.safety, "warning")) },
    { key: "hunt", title: "捕鼠", decision: "需行为信息", summary: "需结合主人长期观察，不能由外貌虚构战力。", items: dossierRecords.filter((item) => item.category === "捕鼠").map((item) => mapDossierRecord(item, "需行为记录", "owner")) },
    { key: "types", title: "种类", decision: "照片＋古籍", summary: "按花色、毛长和地域名猫提供相关参照。", items: typeItems },
    { key: "art", title: "图画", decision: "按花色推荐", summary: "为本猫推荐相近的古代猫画题材与图像描述。", items: artItems },
  ];

  return {
    corpus: {
      structuredRecords: 69 + records.length + dossierRecords.length,
      dedicatedWorks: 3,
      citedSources: citedSources.size,
      scope: ["《猫苑》", "《猫乘》", "《衔蝉小录》", "《礼记》", "《酉阳杂俎》", "《本草纲目》", "《梦粱录》", "《宣和画谱》", "《剑南诗稿》", "地方志"],
    },
    relevantCount: relevantItems.length,
    relevantItems,
    sourceWorks: [
      { name: "《猫苑》", status: "已结构化", detail: "69 条形相与毛色规则", sourceUrl: CAT_YUAN_INSTANCE },
      { name: "《猫乘》", status: "七栏已接", detail: "卷一、三、四、五、六至八", sourceUrl: CAT_CHENG_VOLUME_ONE },
      { name: "《衔蝉小录》", status: "底本已接", detail: "八卷目录已定位，正文继续逐页标注", sourceUrl: XIAN_CHAN_SCAN },
    ],
    sectionCount: sectionSpecs.length,
    itemCount: sectionSpecs.reduce((sum, section) => sum + section.items.length, 0),
    sections: sectionSpecs,
  };
}

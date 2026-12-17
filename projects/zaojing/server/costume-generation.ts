import { createHash, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { access, copyFile, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export type SceneVisualType = "costume" | "street" | "transport" | "cafe" | "visual" | "scene" | "flipbook";
export type CostumeDirection = "restrained" | "everyday" | "fashionable";
export type SceneVisualDirection =
  | "costume-restrained" | "costume-everyday" | "costume-fashionable"
  | "street-faithful" | "street-lived-in" | "street-cinematic"
  | "transport-conservative" | "transport-commute" | "transport-busy"
  | "cafe-modest" | "cafe-everyday" | "cafe-fashionable"
  | "visual-newspaper" | "visual-street" | "visual-cinema"
  | "scene-faithful" | "scene-lived-in" | "scene-counterfactual"
  | "flipbook-explainer";

export interface CostumeReferenceInput {
  title: string;
  source: string;
  date?: string;
  imageUrl: string;
}

export interface CostumeGenerationInput {
  assetType: SceneVisualType;
  scene: string;
  year?: number;
  location: string;
  character: string[];
  season?: string;
  direction: SceneVisualDirection;
  references: CostumeReferenceInput[];
  constraints: string[];
  exclusions: string[];
  continuityImagePath?: string;
  continuityClickXY?: number[];
}

export interface CostumeGenerationResult {
  schemaVersion: "1.0.0";
  id: string;
  imageUrl: string;
  model: string;
  generatedAt: string;
  usedReferenceCount: number;
  cached: boolean;
  disclosure: string;
  assetType: SceneVisualType;
}

export class CostumeGenerationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 500) {
    super(message);
    this.name = "CostumeGenerationError";
    this.code = code;
    this.status = status;
  }
}

const outputDirectory = path.resolve(process.cwd(), ".cache", "generated-costumes");
const defaultModel = "gemini-3.1-flash-image";
const defaultBaseUrl = "https://generativelanguage.googleapis.com/v1";
const defaultCodexBinary = "/Applications/ChatGPT.app/Contents/Resources/codex";
const defaultCodexImageModel = "gpt-5.6-luna";
const maximumReferenceBytes = 6 * 1024 * 1024;
const allowedReferenceHosts = new Set(["img.library.sh.cn", "upload.wikimedia.org", "archive.org"]);
type ImageExtension = "png" | "jpg" | "webp";
let cachedImageHashIndexPromise: Promise<Map<string, Set<string>>> | undefined;

function imageContentHash(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

function hasExpectedImageSignature(buffer: Buffer, extension: ImageExtension): boolean {
  if (extension === "png") {
    return buffer.byteLength >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (extension === "jpg") return buffer.byteLength >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  return buffer.byteLength >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
}

function cacheFileIdentity(fileName: string): { id: string; extension: ImageExtension } | undefined {
  const match = fileName.match(/^([a-f0-9]{64})\.(png|jpg|webp)$/);
  if (!match) return undefined;
  return { id: match[1]!, extension: match[2] as ImageExtension };
}

async function buildCachedImageHashIndex(): Promise<Map<string, Set<string>>> {
  const index = new Map<string, Set<string>>();
  let fileNames: string[] = [];
  try {
    fileNames = await readdir(outputDirectory);
  } catch {
    return index;
  }
  for (const fileName of fileNames) {
    const identity = cacheFileIdentity(fileName);
    if (!identity) continue;
    try {
      const buffer = await readFile(path.join(outputDirectory, fileName));
      if (!buffer.byteLength || buffer.byteLength > 20 * 1024 * 1024 || !hasExpectedImageSignature(buffer, identity.extension)) continue;
      const hash = imageContentHash(buffer);
      const owners = index.get(hash) ?? new Set<string>();
      owners.add(identity.id);
      index.set(hash, owners);
    } catch {
      // A concurrently replaced cache file is indexed on its next successful write.
    }
  }
  return index;
}

async function cachedImageHashIndex(): Promise<Map<string, Set<string>>> {
  cachedImageHashIndexPromise ??= buildCachedImageHashIndex();
  return cachedImageHashIndexPromise;
}

async function registerCachedImage(id: string, contentHash: string): Promise<void> {
  const index = await cachedImageHashIndex();
  for (const [hash, owners] of index.entries()) {
    owners.delete(id);
    if (!owners.size) index.delete(hash);
  }
  const owners = index.get(contentHash) ?? new Set<string>();
  owners.add(id);
  index.set(contentHash, owners);
}

async function persistGeneratedImage(id: string, extension: ImageExtension, buffer: Buffer): Promise<void> {
  if (!buffer.byteLength || buffer.byteLength > 20 * 1024 * 1024 || !hasExpectedImageSignature(buffer, extension)) {
    throw new Error("CODEX_IMAGE_INVALID");
  }
  const contentHash = imageContentHash(buffer);
  const owners = (await cachedImageHashIndex()).get(contentHash);
  if (owners && [...owners].some((ownerId) => ownerId !== id)) throw new Error("CODEX_IMAGE_REUSED");

  const stagedPath = path.join(outputDirectory, `.${id}.${randomUUID()}.tmp`);
  const outputPath = path.join(outputDirectory, `${id}.${extension}`);
  try {
    await writeFile(stagedPath, buffer, { mode: 0o600 });
    await rename(stagedPath, outputPath);
    await registerCachedImage(id, contentHash);
  } finally {
    await rm(stagedPath, { force: true });
  }
}

function compact(value: string, maximum: number): string {
  return value.trim().replace(/\s+/g, " ").slice(0, maximum);
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function splitKeys(value: string | undefined): string[] {
  return String(value ?? "").split(",").map((item) => item.trim()).filter(Boolean);
}

async function keysFromConfiguredFile(): Promise<string[]> {
  const envFile = process.env.GEMINI_IMAGE_ENV_FILE?.trim();
  if (!envFile) return [];
  try {
    const contents = await readFile(path.resolve(envFile), "utf8");
    const match = contents.match(/^(?:GEMINI_IMAGE_API_KEYS|GEMINI_API_KEYS|GEMINI_API_KEY)\s*=\s*(.+)$/m);
    return splitKeys(match ? unquote(match[1] ?? "") : "");
  } catch {
    return [];
  }
}

async function configuredKeys(): Promise<string[]> {
  const direct = splitKeys(process.env.GEMINI_IMAGE_API_KEYS || process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY);
  return direct.length ? direct : keysFromConfiguredFile();
}

export async function costumeGenerationStatus(): Promise<{ configured: boolean; model: string }> {
  if ((process.env.CODEX_IMAGE_TRANSPORT?.trim() || "codex-cli") === "codex-cli") {
    const binary = process.env.CODEX_BINARY?.trim() || defaultCodexBinary;
    try {
      await access(binary);
      return { configured: true, model: `${process.env.CODEX_IMAGE_MODEL?.trim() || defaultCodexImageModel} · Codex imagegen` };
    } catch {
      return { configured: false, model: `${process.env.CODEX_IMAGE_MODEL?.trim() || defaultCodexImageModel} · Codex imagegen` };
    }
  }
  const keys = await configuredKeys();
  return { configured: keys.length > 0, model: process.env.GEMINI_IMAGE_MODEL?.trim() || defaultModel };
}

function allowedReferenceUrl(value: string): URL | undefined {
  try {
    const url = new URL(value);
    if (
      url.protocol === "http:"
      && url.hostname === "127.0.0.1"
      && url.port === String(process.env.ZAOJING_PORT ?? 8787)
      && /^\/api\/scene-visual-images\/[a-f0-9]{64}\.(?:png|jpg|webp)$/.test(url.pathname)
    ) return url;
    if (url.protocol !== "https:") return undefined;
    if (allowedReferenceHosts.has(url.hostname) || url.hostname.endsWith(".archive.org")) return url;
    return undefined;
  } catch {
    return undefined;
  }
}

async function fetchReference(reference: CostumeReferenceInput): Promise<{ inlineData: { mimeType: string; data: string } } | undefined> {
  const url = allowedReferenceUrl(reference.imageUrl);
  if (!url) return undefined;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(url, { headers: { accept: "image/jpeg,image/png,image/webp" }, signal: controller.signal });
    if (!response.ok) return undefined;
    const mimeType = (response.headers.get("content-type") ?? "").split(";")[0]?.trim();
    if (!mimeType || !["image/jpeg", "image/png", "image/webp"].includes(mimeType)) return undefined;
    const declaredBytes = Number(response.headers.get("content-length") ?? 0);
    if (declaredBytes > maximumReferenceBytes) return undefined;
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.byteLength || buffer.byteLength > maximumReferenceBytes) return undefined;
    return { inlineData: { mimeType, data: buffer.toString("base64") } };
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
  }
}

const directionCopy: Record<SceneVisualDirection, string> = {
  "costume-restrained": "相对保守、适合日常上学，不把摩登杂志造型当成普通学生常态",
  "costume-everyday": "同期城市女学生的典型日常穿着，兼顾身份、季节和通勤动作",
  "costume-fashionable": "在史料边界内略显摩登，但仍符合学生身份，不使用证据显示尚未流通的款式",
  "street-faithful": "最大限度忠于同年、同地史料，缺口保持朴素，不用后世怀旧想象补齐",
  "street-lived-in": "在史料边界内补足真实生活密度，突出通学时段的行人、店面与街道使用",
  "street-cinematic": "保持建筑、招牌和交通史实边界，用更清楚的电影调度呈现场景",
  "transport-conservative": "只采用证据最稳的交通工具，不写死无证据的线号、站牌或车型",
  "transport-commute": "以一名学生从霞飞路前往南京路的实际通勤动作组织车辆与上下车关系",
  "transport-busy": "在史实范围内呈现更繁忙的城市交通层次，但不堆砌稀有车辆",
  "cafe-modest": "普通学生负担得起的克制咖啡馆环境，避免豪华饭店式想象",
  "cafe-everyday": "同期上海咖啡馆的典型日常陈设，兼顾会面、饮品与桌面道具",
  "cafe-fashionable": "在史料边界内偏摩登的商业空间，但不移植后世装饰与品牌",
  "visual-newspaper": "以同期报刊广告的字重、留白、边框和黑白层次为主",
  "visual-street": "以街道招牌、橱窗和中英文字的横竖排关系为主",
  "visual-cinema": "以同期电影广告与海报的构图、色彩和人物比例为主",
  "scene-faithful": "以当前原文与已召回史料为硬边界，缺乏依据的内容保持克制，构成一个可以观察和追问的单一文化现场",
  "scene-lived-in": "在当前原文与已召回史料边界内补足生活密度，让人物、器物与动作关系清楚，但不添加无依据的奇观",
  "scene-counterfactual": "只应用输入中明确写出的条件变化，其余人物身份、器物、建筑、镜头与时代特征保持不变",
  "flipbook-explainer": "把任意主题转化为一张可继续点击探索的高信息密度知识视觉页",
};

const visualPromptCopy: Record<SceneVisualType, { asset: string; request: string; requirements: string[]; avoid: string }> = {
  costume: {
    asset: "historical costume production concept sheet",
    request: "为下面的历史场景生成一张可以直接给影视服化道团队讨论的女性服装概念图。",
    requirements: [
      "纯白摄影棚背景，一张横向服装设计板。",
      "同一个人物的正面全身、背面全身和 2 个服装局部细节并列，重点是服装，不是肖像。",
      "年龄、身份、季节、行动便利性一致；服装、鞋、包、发式与随身物必须属于同一套方案。",
      "真实布料、缝线、层次与穿着逻辑；不要时装秀夸张造型，不要电影滤镜，不要街景。",
    ],
    avoid: "不添加现代面料、现代拉链结构、现代品牌标识或后世复古想象。",
  },
  street: {
    asset: "historical street production design board",
    request: "为下面的历史场景生成一张可以直接给影视美术组讨论的街景与布景概念板。",
    requirements: [
      "一张横向制作板：一个宽幅主街景，旁边并列建筑立面、路面、招牌与街道家具细节。",
      "固定年份、地点、季节和下午放学时段；建筑尺度、店面密度、路面与行人关系必须统一。",
      "参考图用于约束建筑语言与城市密度，不照抄照片损伤、机位或无关地点。",
      "画面服务布景搭建和分镜讨论，空间关系清楚，不做浪漫怀旧滤镜。",
    ],
    avoid: "不添加现代道路标线、玻璃幕墙、LED、现代汽车、现代路灯或未经证实的具体店名。",
  },
  transport: {
    asset: "historical transport production concept sheet",
    request: "为下面的历史场景生成一张可以直接给影视道具与交通调度团队讨论的交通方案板。",
    requirements: [
      "一张横向制作板：主交通场景加车辆侧面、正面、乘坐关系和关键构造细节。",
      "车辆类型、数量、道路占用与人物身份一致，突出从霞飞路去南京路的可执行通勤方案。",
      "参考图用于约束车型、车体比例和道路混行，不照抄照片中的无关路线。",
      "不写死未被证据支持的线路号、站名或具体车型铭牌。",
    ],
    avoid: "不添加现代车型、现代出租车涂装、现代交通标志、现代车牌或后世线路系统。",
  },
  cafe: {
    asset: "historical cafe interior production design board",
    request: "为下面的历史场景生成一张可以直接给影视美术、陈设和道具团队讨论的咖啡馆制作板。",
    requirements: [
      "一张横向制作板：一个宽幅室内主视图，旁边并列桌椅、柜台、灯具、杯具与桌面道具细节。",
      "空间档次必须匹配年轻学生会面；装修、家具、饮品和消费层级属于同一方案。",
      "参考图用于约束同期室内比例与陈设，不把相邻年份或别家店冒充目标店原样。",
      "材质、动线和坐姿空间清楚，能够直接指导置景与道具准备。",
    ],
    avoid: "不添加现代咖啡机、塑料包装、霓虹网红装修、现代菜单板或未经证实的店名价格。",
  },
  visual: {
    asset: "historical graphic language production board",
    request: "为下面的历史场景生成一张可以直接给影视平面美术团队讨论的视觉语言制作板。",
    requirements: [
      "一张横向制作板：主招牌与广告构图，旁边并列字重、横竖排、边框、留白、色彩与印刷质感细节。",
      "只提取参考图中的同期视觉规律，不复刻具体品牌或把现代字体名强加给历史字形。",
      "中文字只作为版式与笔画风格示意，避免生成看似真实却无法核验的店名、价格和文案。",
      "结果服务招牌、海报、菜单和橱窗图形的统一设计。",
    ],
    avoid: "不添加现代无衬线品牌系统、数字屏、现代英文商标、二维码或未经证实的可读文案。",
  },
  scene: {
    asset: "interactive cultural scene",
    request: "把下面的典籍内容重建为一张可供公众观察、点击和追问的单一二维文化现场。",
    requirements: [
      "一张 16:9 横向单场景古画册页，不是拼贴、分镜、展板、设计稿或多视图说明图。",
      "以中国古代册页或手卷的视觉语汇呈现：宋元院体工笔与水墨淡设色，细劲墨线，石青、石绿、赭石与松烟墨的克制色盘，绘于温润旧宣纸或绢本上。",
      "采用古代长卷的散点透视和平远构图，前景、中景、背景可以连续游览，主要人物、动作与关键器物可辨认。",
      "人物造型、衣褶、植被、建筑和器物必须像同一位古代画师在同一册页中所绘，不得呈现当代数字插画、游戏原画、绘本卡通或电影写实质感。",
      "画面中央与左右各保留可识别的观察对象；不绘制按钮、光圈、热点、标签或界面元素。",
      "气氛可以有火光、烟、雨、尘埃或灯影，但不能用氛围掩盖人物、工序和器物关系。",
    ],
    avoid: "不添加现代物件、错误时代服饰、奇幻建筑、游戏 HUD、文字标签、装饰边框、现代数字插画光影、3D 渲染、西方油画或无法由输入支持的具体身份。",
  },
  flipbook: {
    asset: "interactive annotated knowledge page",
    request: "把下面的任意主题生成一张可点击、可继续向下探索的 Flipbook 知识视觉页。",
    requirements: [
      "16:9 横向单页插画，画面自身就是界面，不画浏览器、按钮、卡片外框或其他 HTML 界面。",
      "用清晰的主视觉和 5–6 个连续区域组织主题，不得拼贴成互不相干的卡片。",
      "图中只绘制 12–20 个简短标注，画面叙事优先，不要长段落。",
      "画风固定为《清明上河图》式北宋长卷：绢本淡设色、细密界画、散点透视、人物街市连续叙事。",
    ],
    avoid: "不伪造数据、来源或引用；不添加水印、品牌标识、应用界面或与主题无关的装饰。",
  },
};

function generationPrompt(input: CostumeGenerationInput, usedReferences: CostumeReferenceInput[]): string {
  const copy = visualPromptCopy[input.assetType];
  if (input.assetType === "flipbook") {
    return `Use case: Flipbook infinite visual browser
Asset type: ${copy.asset}
Primary request: ${copy.request}

主题与视觉规划：
${input.scene.trim().slice(0, 12_000)}

${input.continuityImagePath ? `连续性要求：第一张参考图是父页。保持完全相同的绘画者、绢底、色盘、透视、地理和建筑，将父页点击位置 ${JSON.stringify(input.continuityClickXY ?? [])} 无缝放大为子页。不得重置为新海报。` : ""}

画面要求：
${copy.requirements.map((item) => `- ${item}`).join("\n")}
${input.constraints.slice(0, 16).map((item) => `- ${compact(item, 300)}`).join("\n")}

明确排除：
- ${copy.avoid}
${input.exclusions.slice(0, 12).map((item) => `- ${compact(item, 240)}`).join("\n")}

只生成一张完整的知识视觉页。`;
  }
  const constraintLines = input.constraints.slice(0, 12).map((item) => `- ${compact(item, 220)}`).join("\n") || "- 只采用输入场景和参考图能够支持的年代、地域、身份与季节信息。";
  const exclusionLines = input.exclusions.slice(0, 10).map((item) => `- ${compact(item, 180)}`).join("\n") || `- ${copy.avoid}`;
  const referenceLines = usedReferences.map((item, index) => `- 参考图 ${index + 1}：${compact(item.title, 80)}｜${compact(item.source, 80)}${item.date ? `｜${compact(item.date, 30)}` : ""}`).join("\n") || "- 本轮没有成功载入参考图，只能按文字证据做保守重建。";
  return `Use case: historical-scene
Asset type: ${copy.asset}
Primary request: ${copy.request}

场景：${compact(input.scene, 1600)}
年份：${input.year ?? "未识别"}
地点：${compact(input.location, 80)}
人物：${input.character.map((item) => compact(item, 60)).join("、") || "未识别"}
季节：${compact(input.season ?? "未识别", 40)}
创作方向：${directionCopy[input.direction]}

${input.continuityImagePath ? `连续性母图：第一张附图是用户此刻正在观看的上一幕，不是普通参考图。必须延续母图中同一位画师的笔触、宣纸、色盘、人物面容与衣着、树桩造型、地理、天气和时间。${input.continuityClickXY?.length === 2 ? `从母图坐标 ${JSON.stringify(input.continuityClickXY)} 所指对象向内推近。` : ""}只改变本轮明确要求的镜头、局部动作或天气，不得重新设计主角或跳到无关场景。` : ""}

史料约束：
${constraintLines}

明确排除：
${exclusionLines}

输入参考：
${referenceLines}

画面要求：
${copy.requirements.map((item) => `- ${item}`).join("\n")}
- 参考图只作为史料锚点，不照抄具体人物身份、脸、照片损伤或无关地点。
- 不要文字、标题、标签、品牌、水印或装饰边框。
- 这是有史料约束的 AI 创作方案，不得伪装成历史照片。`;
}

async function generateWithCodex(
  id: string,
  prompt: string,
  assetType: SceneVisualType,
  references: Array<{ reference: CostumeReferenceInput; part: { inlineData: { mimeType: string; data: string } } }>,
  continuityImagePath?: string,
  abortSignal?: AbortSignal,
): Promise<{ extension: "png"; model: string }> {
  const binary = process.env.CODEX_BINARY?.trim() || defaultCodexBinary;
  const model = process.env.CODEX_IMAGE_MODEL?.trim() || defaultCodexImageModel;
  const jobDirectory = await mkdtemp(path.join(tmpdir(), `zaojing-${assetType}-job-`));
  const jobOutputPath = path.join(jobDirectory, "result.png");
  const referencePaths: string[] = [];
  try {
    if (continuityImagePath) {
      await access(continuityImagePath);
      const continuityExtension = path.extname(continuityImagePath).toLowerCase() || ".png";
      const isolatedContinuityPath = path.join(jobDirectory, `continuity${continuityExtension}`);
      await copyFile(continuityImagePath, isolatedContinuityPath);
      referencePaths.push(isolatedContinuityPath);
    }
    for (const [index, item] of references.entries()) {
      const extension = extensionFor(item.part.inlineData.mimeType);
      const referencePath = path.join(jobDirectory, `reference-${index + 1}.${extension}`);
      await writeFile(referencePath, Buffer.from(item.part.inlineData.data, "base64"), { mode: 0o600 });
      referencePaths.push(referencePath);
    }
    const attachedCopy = referencePaths.length
      ? assetType === "flipbook"
        ? continuityImagePath
          ? "The first attached image is the parent Flipbook page. Create a seamless spatial zoom into the clicked subject while preserving exactly the same handscroll artist, silk texture, palette, scattered perspective, geography, architecture, lighting and recurring figures. Do not reset into a new poster or unrelated infographic."
          : "The attached images are optional visual references. Preserve useful subject and composition cues without copying a real person's identity or adding unrelated details."
        : continuityImagePath && assetType === "scene"
          ? "The first attached image is the exact parent scene currently shown to the user. Preserve the same ancient Chinese album-leaf artist, aged paper, restrained mineral palette, recurring characters, faces, clothing, props, terrain, lighting, weather and time. Apply only the requested camera move or world change; do not redesign or reset the world."
          : `The attached images are historical reference images in the same order as the prompt's reference list. Use them only as evidence anchors for the requested ${assetType} design; do not copy a photographed person's identity, unrelated location, damage, or later additions.`
      : assetType === "flipbook"
        ? "No reference image is attached; generate the visual page from the supplied topic and visual plan."
        : "No reference image was successfully attached; follow the textual historical constraints conservatively.";
    const agentPrompt = `Use the installed imagegen skill and the built-in image generation tool.\n${attachedCopy}\n\n${prompt}\n\nSave rules:\n- Generate exactly one new final raster image for this request.\n- Copy the selected final image to this exact path: ${jobOutputPath}\n- The current directory is an isolated temporary task directory. Do not reuse any pre-existing image or write outside it.\n- Do not edit source code or create any project files.\n- Return only whether that exact file was saved.`;
    const args = [
      "-a", "never",
      "exec",
      "--ephemeral",
      "--skip-git-repo-check",
      "--enable", "image_generation",
      "-m", model,
      "-c", `model_reasoning_effort=\"${process.env.CODEX_REASONING_EFFORT?.trim() || "low"}\"`,
      "-s", "workspace-write",
      "-C", jobDirectory,
      ...referencePaths.flatMap((referencePath) => ["-i", referencePath]),
      "--",
      agentPrompt,
    ];
    await new Promise<void>((resolve, reject) => {
      const child = spawn(binary, args, {
        cwd: jobDirectory,
        env: { ...process.env, NO_COLOR: "1" },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let stderr = "";
      let timedOut = false;
      let aborted = false;
      child.stderr.on("data", (chunk: Buffer | string) => {
        if (stderr.length < 24_000) stderr += String(chunk).slice(0, 24_000 - stderr.length);
      });
      child.stdout.resume();
      const timeout = setTimeout(() => {
        timedOut = true;
        child.kill("SIGTERM");
        setTimeout(() => child.kill("SIGKILL"), 3_000).unref();
      }, Number(process.env.CODEX_IMAGE_TIMEOUT_MS ?? 240_000));
      const abortChild = (): void => {
        aborted = true;
        child.kill("SIGTERM");
        setTimeout(() => child.kill("SIGKILL"), 3_000).unref();
      };
      if (abortSignal?.aborted) abortChild();
      else abortSignal?.addEventListener("abort", abortChild, { once: true });
      child.once("error", (error) => {
        clearTimeout(timeout);
        abortSignal?.removeEventListener("abort", abortChild);
        reject(error);
      });
      child.once("close", (code, closeSignal) => {
        clearTimeout(timeout);
        abortSignal?.removeEventListener("abort", abortChild);
        if (code === 0) resolve();
        else if (aborted) reject(new Error("CODEX_IMAGE_ABORTED"));
        else if (timedOut) reject(new Error("CODEX_IMAGE_TIMEOUT"));
        else reject(new Error(closeSignal === "SIGTERM" ? "CODEX_IMAGE_TIMEOUT" : `CODEX_IMAGE_EXIT_${code}:${stderr.slice(-500)}`));
      });
    });
    const generated = await readFile(jobOutputPath);
    await persistGeneratedImage(id, "png", generated);
    return { extension: "png", model: `${model} · Codex imagegen` };
  } finally {
    await rm(jobDirectory, { recursive: true, force: true });
  }
}

function responseImage(payload: unknown): { mimeType: string; data: string } | undefined {
  if (typeof payload !== "object" || payload === null) return undefined;
  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates)) return undefined;
  for (const candidate of candidates) {
    if (typeof candidate !== "object" || candidate === null) continue;
    const content = (candidate as { content?: unknown }).content;
    if (typeof content !== "object" || content === null) continue;
    const parts = (content as { parts?: unknown }).parts;
    if (!Array.isArray(parts)) continue;
    for (const part of parts) {
      if (typeof part !== "object" || part === null) continue;
      const inlineData = (part as { inlineData?: unknown }).inlineData;
      if (typeof inlineData !== "object" || inlineData === null) continue;
      const mimeType = (inlineData as { mimeType?: unknown }).mimeType;
      const data = (inlineData as { data?: unknown }).data;
      if (typeof mimeType === "string" && typeof data === "string" && mimeType.startsWith("image/")) return { mimeType, data };
    }
  }
  return undefined;
}

function extensionFor(mimeType: string): "png" | "jpg" | "webp" {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/webp") return "webp";
  return "png";
}

async function findCachedImage(id: string): Promise<{ extension: ImageExtension; buffer: Buffer } | undefined> {
  for (const extension of ["png", "jpg", "webp"] as const) {
    const candidate = path.join(outputDirectory, `${id}.${extension}`);
    try {
      const buffer = await readFile(candidate);
      if (!buffer.byteLength || buffer.byteLength > 20 * 1024 * 1024 || !hasExpectedImageSignature(buffer, extension)) continue;
      const contentHash = imageContentHash(buffer);
      const owners = (await cachedImageHashIndex()).get(contentHash);
      if (owners && owners.size > 1) continue;
      if (!owners?.has(id)) await registerCachedImage(id, contentHash);
      return { extension, buffer };
    } catch {
      // Try the next supported image format.
    }
  }
  return undefined;
}

export async function generateSceneVisual(input: CostumeGenerationInput, options: { signal?: AbortSignal } = {}): Promise<CostumeGenerationResult> {
  const transport = process.env.CODEX_IMAGE_TRANSPORT?.trim() || "codex-cli";
  const model = transport === "codex-cli"
    ? `${process.env.CODEX_IMAGE_MODEL?.trim() || defaultCodexImageModel} · Codex imagegen`
    : process.env.GEMINI_IMAGE_MODEL?.trim() || defaultModel;
  const normalizedInput = {
    ...input,
    scene: compact(input.scene, 20_000),
    location: compact(input.location, 100),
    character: input.character.slice(0, 8).map((item) => compact(item, 80)),
    references: input.references.slice(0, 3).map((item) => ({ ...item, title: compact(item.title, 120), source: compact(item.source, 120) })),
    constraints: input.constraints.slice(0, 20).map((item) => compact(item, 260)),
    exclusions: input.exclusions.slice(0, 12).map((item) => compact(item, 220)),
  };
  const id = createHash("sha256").update(JSON.stringify({ model, input: normalizedInput })).digest("hex");
  await mkdir(outputDirectory, { recursive: true });
  const cached = await findCachedImage(id);
  if (cached) {
    return {
      schemaVersion: "1.0.0",
      id,
      imageUrl: `/api/scene-visual-images/${id}.${cached.extension}`,
      model,
      generatedAt: new Date().toISOString(),
      usedReferenceCount: normalizedInput.references.length,
      cached: true,
      disclosure: "AI 创作方案 · 不是历史原图",
      assetType: normalizedInput.assetType,
    };
  }

  const loadedReferences = (await Promise.all(normalizedInput.references.map(async (reference) => ({ reference, part: await fetchReference(reference) }))))
    .filter((item): item is { reference: CostumeReferenceInput; part: { inlineData: { mimeType: string; data: string } } } => Boolean(item.part));
  const prompt = generationPrompt(normalizedInput, loadedReferences.map((item) => item.reference));
  if (transport === "codex-cli") {
    try {
      const generated = await generateWithCodex(id, prompt, normalizedInput.assetType, loadedReferences, normalizedInput.continuityImagePath, options.signal);
      return {
        schemaVersion: "1.0.0",
        id,
        imageUrl: `/api/scene-visual-images/${id}.${generated.extension}`,
        model: generated.model,
        generatedAt: new Date().toISOString(),
        usedReferenceCount: loadedReferences.length,
        cached: false,
        disclosure: "AI 创作方案 · 不是历史原图",
        assetType: normalizedInput.assetType,
      };
    } catch (error) {
      if (error instanceof Error && error.message.includes("TIMEOUT")) throw new CostumeGenerationError("IMAGE_TIMEOUT", "Codex 图片生成超过时限，已停止等待。", 504);
      if (error instanceof Error && error.message.includes("REUSED")) throw new CostumeGenerationError("IMAGE_RESULT_REUSED", "图片生成返回了其他任务的旧图，系统已拒绝该结果，请重试。", 502);
      throw new CostumeGenerationError("CODEX_IMAGE_FAILED", "Codex 图片生成暂时不可用。", 502);
    }
  }

  const keys = await configuredKeys();
  if (!keys.length) throw new CostumeGenerationError("IMAGE_MODEL_NOT_CONFIGURED", "图片模型尚未配置。", 503);
  const baseUrl = (process.env.GEMINI_IMAGE_BASE_URL?.trim() || defaultBaseUrl).replace(/\/+$/, "");
  const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [
    ...loadedReferences.map((item) => item.part),
    { text: prompt },
  ];
  const keyOffset = Number.parseInt(id.slice(0, 8), 16) % keys.length;
  let lastStatus = 500;

  for (let attempt = 0; attempt < keys.length; attempt += 1) {
    const key = keys[(keyOffset + attempt) % keys.length]!;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90_000);
    try {
      const response = await fetch(`${baseUrl}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseModalities: ["Image"],
            responseFormat: { image: { aspectRatio: "4:3", imageSize: "1K" } },
          },
        }),
        signal: controller.signal,
      });
      lastStatus = response.status;
      const payload = await response.json() as unknown;
      if (!response.ok) {
        if ((response.status === 401 || response.status === 403 || response.status === 429) && attempt + 1 < keys.length) continue;
        throw new CostumeGenerationError("IMAGE_PROVIDER_ERROR", `图片模型返回 ${response.status}。`, 502);
      }
      const image = responseImage(payload);
      if (!image) throw new CostumeGenerationError("IMAGE_MISSING", "图片模型没有返回可用图像。", 502);
      const buffer = Buffer.from(image.data, "base64");
      if (!buffer.byteLength || buffer.byteLength > 20 * 1024 * 1024) throw new CostumeGenerationError("IMAGE_INVALID", "图片模型返回的文件无效。", 502);
      const extension = extensionFor(image.mimeType);
      await persistGeneratedImage(id, extension, buffer);
      return {
        schemaVersion: "1.0.0",
        id,
        imageUrl: `/api/scene-visual-images/${id}.${extension}`,
        model,
        generatedAt: new Date().toISOString(),
        usedReferenceCount: loadedReferences.length,
        cached: false,
        disclosure: "AI 创作方案 · 不是历史原图",
        assetType: normalizedInput.assetType,
      };
    } catch (error) {
      if (error instanceof CostumeGenerationError) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new CostumeGenerationError("IMAGE_TIMEOUT", "图片生成超过 90 秒，已停止等待。", 504);
      }
      if (attempt + 1 >= keys.length) throw new CostumeGenerationError("IMAGE_PROVIDER_UNAVAILABLE", "图片模型暂时不可用。", 502);
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new CostumeGenerationError("IMAGE_PROVIDER_UNAVAILABLE", `图片模型暂时不可用（${lastStatus}）。`, 502);
}

export async function readCostumeImage(id: string, extension: string): Promise<{ buffer: Buffer; mimeType: "image/png" | "image/jpeg" | "image/webp" } | undefined> {
  if (!/^[a-f0-9]{64}$/.test(id) || !["png", "jpg", "webp"].includes(extension)) return undefined;
  try {
    const cached = await findCachedImage(id);
    if (!cached || cached.extension !== extension) return undefined;
    const mimeType = extension === "jpg" ? "image/jpeg" : extension === "webp" ? "image/webp" : "image/png";
    return { buffer: cached.buffer, mimeType };
  } catch {
    return undefined;
  }
}

export async function resolveCostumeImagePath(id: string, extension: string): Promise<string | undefined> {
  if (!/^[a-f0-9]{64}$/.test(id) || !["png", "jpg", "webp"].includes(extension)) return undefined;
  const file = path.join(outputDirectory, `${id}.${extension}`);
  try {
    await access(file);
    return file;
  } catch {
    return undefined;
  }
}

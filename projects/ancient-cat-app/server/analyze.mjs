import { matchAncientCatRules } from "./matcher.mjs";
import { buildAncientNotes, buildCardProfile } from "./card.mjs";
import { buildCatDossier, buildCatLore } from "./lore.mjs";

const MAX_IMAGES = 5;
const MAX_BODY_BYTES = 19 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"]);
const COLORS = ["black", "white", "yellow_or_orange", "brown", "gray_or_blue", "unknown"];
const REGIONS = ["forehead", "back", "belly", "legs", "paws", "tail", "tail_tip", "mouth_area"];
const VISIBLE_PARTS = ["face", "eyes", "ears", "back", "left_side", "right_side", "belly", "front_paws", "hind_paws", "full_tail", "tail_tip"];
const PATTERNS = ["solid", "bicolor", "tricolor", "tabby", "tortoiseshell", "spotted", "mixed", "unknown"];
const EYE_COLORS = ["gold", "silver", "copper", "green", "blue", "brown", "heterochromia", "unknown"];
const FACE_SHAPES = ["round", "intermediate", "long", "unknown"];
const SIZES = ["small", "medium", "large", "unknown"];
const LENGTHS = ["short", "medium", "long", "unknown"];
const THICKNESSES = ["thin", "medium", "thick", "unknown"];
const TIP_SHAPES = ["pointed", "rounded", "crooked", "unknown"];

const responseJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["photo_quality_score", "photo_issues", "visible_parts", "base_colors", "white_coverage", "pattern", "region_colors", "eye_colors", "face_shape", "ear_size", "body_length", "tail_length", "tail_thickness", "tail_tip_shape", "plain_summary"],
  properties: {
    photo_quality_score: { type: "number", minimum: 0, maximum: 1 },
    photo_issues: { type: "array", items: { type: "string" } },
    visible_parts: {
      type: "array",
      items: { type: "string", enum: VISIBLE_PARTS },
    },
    base_colors: { type: "array", items: { type: "string", enum: COLORS } },
    white_coverage: { type: ["number", "null"], minimum: 0, maximum: 1 },
    pattern: { type: "string", enum: PATTERNS },
    region_colors: {
      type: "object",
      additionalProperties: false,
      required: REGIONS,
      properties: Object.fromEntries(REGIONS.map((region) => [region, {
        type: ["array", "null"],
        items: { type: "string", enum: COLORS },
      }])),
    },
    eye_colors: { type: "array", items: { type: "string", enum: EYE_COLORS } },
    face_shape: { type: "string", enum: FACE_SHAPES },
    ear_size: { type: "string", enum: SIZES },
    body_length: { type: "string", enum: LENGTHS },
    tail_length: { type: "string", enum: LENGTHS },
    tail_thickness: { type: "string", enum: THICKNESSES },
    tail_tip_shape: { type: "string", enum: TIP_SHAPES },
    plain_summary: { type: "string" },
  },
};

const prompt = `你是严谨的家猫可见表型观察员。输入是同一只猫的1至5张照片。

只报告照片确实可见的外观，不猜品种、血统、基因、性格、捕鼠力、吉凶或健康诊断。被遮挡、光线不可靠或没有拍到的部位必须返回 unknown 或 visible=false，禁止补想象。

颜色规范：
- black：黑或接近纯黑
- white：白
- yellow_or_orange：黄、金黄或橘
- brown：棕褐
- gray_or_blue：灰、蓝灰

重点观察额头、背部、腹部、腿、四爪、整条尾巴、尾尖和口边，并记录眼色、脸型、耳朵相对大小、身长、尾长粗细与尾尖形状。任何被遮挡或透视不可靠的形体字段必须返回 unknown。region_colors 中拍不到或看不清的部位必须返回 null。若多张照片因光线产生色差，以自然光、清晰、面积更大的视角为准。

plain_summary 用简短中文概括“照片中看见了什么”，不要给任何古籍品名。古籍命名由后续确定性规则引擎完成。`;

function getKeys(env = {}) {
  return [env.GEMINI_API_KEY, env.GEMINI_API_KEY_BACKUP, process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_BACKUP]
    .filter(Boolean)
    .filter((key, index, list) => list.indexOf(key) === index);
}

function validateImages(images) {
  if (!Array.isArray(images) || images.length < 1) throw apiError(400, "请至少上传一张猫照片。", "NO_IMAGES");
  if (images.length > MAX_IMAGES) throw apiError(400, `最多上传${MAX_IMAGES}张照片。`, "TOO_MANY_IMAGES");

  let total = 0;
  return images.map((image, index) => {
    const mimeType = String(image?.mimeType || "").toLowerCase();
    const data = String(image?.data || "").replace(/^data:[^;]+;base64,/, "");
    if (!ALLOWED_MIME.has(mimeType)) throw apiError(400, `第${index + 1}张图片格式暂不支持。`, "UNSUPPORTED_IMAGE");
    if (!/^[a-zA-Z0-9+/=\r\n]+$/.test(data)) throw apiError(400, `第${index + 1}张图片数据无效。`, "INVALID_IMAGE");
    total += data.length;
    return { mimeType, data };
  }).map((image) => {
    if (total > MAX_BODY_BYTES * 1.34) throw apiError(413, "照片总体积过大，请减少张数或使用压缩后的照片。", "IMAGES_TOO_LARGE");
    return image;
  });
}

function extractText(payload) {
  const parts = payload?.candidates?.[0]?.content?.parts || [];
  const textParts = parts.filter((part) => typeof part.text === "string" && part.thought !== true).map((part) => part.text);
  return textParts.at(-1) || "";
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function cleanEnumArray(value, allowed, fallback) {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value.filter((item) => allowed.includes(item));
  return cleaned.length ? [...new Set(cleaned)] : fallback;
}

function normalizeAnalysis(raw) {
  const quality = clamp(Number(raw?.photo_quality_score ?? 0.7), 0, 1);
  const regionColors = {};
  const uncertainties = [];
  const requestedViews = {
    forehead: "补拍正面额头",
    back: "补拍背部",
    belly: "补拍腹部",
    legs: "补拍侧面全身",
    paws: "补拍四足",
    tail: "补拍完整尾巴",
    tail_tip: "补拍尾尖",
    mouth_area: "补拍正面口鼻",
  };

  for (const region of REGIONS) {
    const source = raw?.region_colors?.[region];
    const colors = cleanEnumArray(source, COLORS, []);
    const visible = Array.isArray(source) && colors.length > 0 && !colors.includes("unknown");
    regionColors[region] = {
      visible,
      colors: visible ? colors : ["unknown"],
      mark_shape: null,
      confidence: visible ? quality : 0,
    };
    if (!visible) {
      uncertainties.push({ field: region, reason: "照片中未清楚显示该部位", requested_view: requestedViews[region] });
    }
  }

  const coverage = Number(raw?.white_coverage);
  return {
    photo_quality: {
      usable: quality >= 0.35,
      score: quality,
      issues: Array.isArray(raw?.photo_issues) ? raw.photo_issues.filter((item) => typeof item === "string") : [],
    },
    visible_parts: cleanEnumArray(raw?.visible_parts, VISIBLE_PARTS, []),
    phenotype: {
      base_colors: cleanEnumArray(raw?.base_colors, COLORS, ["unknown"]),
      white_coverage: Number.isFinite(coverage) ? clamp(coverage, 0, 1) : null,
      pattern: PATTERNS.includes(raw?.pattern) ? raw.pattern : "unknown",
      region_colors: regionColors,
      eye_colors: cleanEnumArray(raw?.eye_colors, EYE_COLORS, ["unknown"]),
      ear_shape: SIZES.includes(raw?.ear_size) ? raw.ear_size : "unknown",
      face_shape: FACE_SHAPES.includes(raw?.face_shape) ? raw.face_shape : "unknown",
      body_length: LENGTHS.includes(raw?.body_length) ? raw.body_length : "unknown",
      tail: {
        length: LENGTHS.includes(raw?.tail_length) ? raw.tail_length : "unknown",
        thickness: THICKNESSES.includes(raw?.tail_thickness) ? raw.tail_thickness : "unknown",
        tip_shape: TIP_SHAPES.includes(raw?.tail_tip_shape) ? raw.tail_tip_shape : "unknown",
      },
    },
    uncertainties,
    safety_flags: ["none"],
    plain_summary: typeof raw?.plain_summary === "string" ? raw.plain_summary : "已完成可见毛色观察。",
  };
}

function configuredTimeout(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? clamp(parsed, 5_000, 120_000) : fallback;
}

async function callGemini(key, images, config) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  const model = config.model || "gemini-3.7-flash";
  const thinkingLevel = String(config.thinkingLevel || "medium").toLowerCase();

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [
            ...images.map((image) => ({ inlineData: { mimeType: image.mimeType, data: image.data } })),
            { text: prompt },
          ],
        }],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema,
          thinkingConfig: { thinkingLevel },
          maxOutputTokens: 4096,
        },
      }),
      signal: controller.signal,
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = payload?.error?.message || `Gemini请求失败（${response.status}）`;
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }

    const text = extractText(payload);
    if (!text) throw new Error("Gemini没有返回可解析的表型结果。");

    let analysis;
    try {
      analysis = JSON.parse(text);
    } catch {
      throw new Error("Gemini返回的表型JSON无法解析。");
    }

    return {
      analysis: normalizeAnalysis(analysis),
      usage: payload.usageMetadata || null,
      model,
      thinkingLevel,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function analyzeCatPhotos(body, env = {}) {
  const keys = getKeys(env);
  if (keys.length === 0) throw apiError(503, "服务端尚未配置Gemini密钥。", "GEMINI_NOT_CONFIGURED");

  const images = validateImages(body?.images);
  const preferredModel = env.GEMINI_MODEL || process.env.GEMINI_MODEL || "gemini-3.7-flash";
  const fallbackModel = env.GEMINI_FALLBACK_MODEL || process.env.GEMINI_FALLBACK_MODEL || "gemini-3.6-flash";
  const thinkingLevel = env.GEMINI_THINKING_LEVEL || process.env.GEMINI_THINKING_LEVEL || "medium";
  const attempts = [
    { model: preferredModel, timeoutMs: configuredTimeout(env.GEMINI_PRIMARY_TIMEOUT_MS || process.env.GEMINI_PRIMARY_TIMEOUT_MS, 28_000) },
    { model: fallbackModel, timeoutMs: configuredTimeout(env.GEMINI_FALLBACK_TIMEOUT_MS || process.env.GEMINI_FALLBACK_TIMEOUT_MS, 45_000) },
  ].filter((attempt, index, list) => list.findIndex((item) => item.model === attempt.model) === index);

  let lastError;
  for (const attempt of attempts) {
    for (let slot = 0; slot < keys.length; slot += 1) {
      try {
        const result = await callGemini(keys[slot], images, { ...attempt, thinkingLevel });
        const matches = matchAncientCatRules(result.analysis);
        const ancientNotes = buildAncientNotes(result.analysis, matches[0]);
        return {
          ok: true,
          analysis: result.analysis,
          matches,
          ancientNotes,
          catLore: buildCatLore(result.analysis),
          catDossier: buildCatDossier(result.analysis, ancientNotes),
          card: buildCardProfile(result.analysis, matches[0]),
          meta: {
            model: result.model,
            requestedModel: preferredModel,
            fallbackUsed: result.model !== preferredModel,
            thinkingLevel: result.thinkingLevel,
            keySlot: slot + 1,
            imageCount: images.length,
            source: "Gemini可见表型 + 本地古籍规则",
            usage: result.usage,
          },
        };
      } catch (error) {
        lastError = error;
        if (error?.name === "AbortError") break;
        const canRetryKey = error?.status === 401 || error?.status === 403 || error?.status === 429 || error?.status >= 500;
        if (!canRetryKey) break;
      }
    }
  }

  const message = lastError?.name === "AbortError"
    ? "识别超时，请稍后重试或减少照片张数。"
    : lastError?.message || "识别服务暂时不可用。";
  throw apiError(lastError?.status || 502, message, "GEMINI_ANALYSIS_FAILED");
}

function apiError(status, message, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

export function geminiHealth(env = {}) {
  return {
    configured: getKeys(env).length > 0,
    keySlots: getKeys(env).length,
    model: env.GEMINI_MODEL || process.env.GEMINI_MODEL || "gemini-3.7-flash",
    fallbackModel: env.GEMINI_FALLBACK_MODEL || process.env.GEMINI_FALLBACK_MODEL || "gemini-3.6-flash",
    thinkingLevel: env.GEMINI_THINKING_LEVEL || process.env.GEMINI_THINKING_LEVEL || "medium",
  };
}

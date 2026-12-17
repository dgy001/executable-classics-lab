import express from "express";
import OpenAI from "openai";
import path from "node:path";
import { fileURLToPath } from "node:url";

type GeneratedAllusion = {
  title: string;
  source: string;
  era: string;
  excerpt: string;
  summary: string;
  interpretation: string;
  today: string;
  imageAlt: string;
  imagePrompt: string;
};

const app = express();
const port = Number(process.env.PORT ?? 4173);
const isProduction = process.env.NODE_ENV === "production";
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

app.use(express.json({ limit: "32kb" }));

app.get("/api/status", (_request, response) => {
  response.json({ live: Boolean(process.env.OPENAI_API_KEY) });
});

app.post("/api/generate", async (request, response) => {
  if (!process.env.OPENAI_API_KEY) {
    response.status(503).json({ code: "NO_API_KEY", message: "未配置 OPENAI_API_KEY" });
    return;
  }

  try {
    const avoid = Array.isArray(request.body?.avoid)
      ? request.body.avoid.filter((item: unknown): item is string => typeof item === "string").slice(0, 8)
      : [];
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const textResponse = await client.responses.create({
      model: process.env.OPENAI_TEXT_MODEL ?? "gpt-5.6-luna",
      reasoning: { effort: "none" },
      instructions: [
        "你是一位谨慎而有文采的中国古典文学编辑。",
        "选择一个有明确古籍出处、相对少见、适合画成单幅场景的中国典故。",
        "不要选择耳熟能详的典故，如守株待兔、刻舟求剑、卧薪尝胆、负荆请罪。",
        "所有事实必须与典籍常见版本相符；若对出处或情节不确定，就换一个确定的典故。",
        "介绍使用现代简体中文，克制、清楚，不故作玄虚。",
      ].join("\n"),
      input: `随机挑选一则典故并完成页面文案。避免与这些标题重复：${avoid.join("、") || "无"}。`,
      text: {
        format: {
          type: "json_schema",
          name: "classical_allusion",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              title: { type: "string", description: "2 到 6 个汉字的典故名" },
              source: { type: "string", description: "书名和篇名，如《庄子·骈拇》" },
              era: { type: "string", description: "故事或文本所属时代，2 到 6 个汉字" },
              excerpt: { type: "string", description: "不超过 45 个汉字的关键原文；不得杜撰" },
              summary: { type: "string", description: "55 到 90 个汉字讲清故事" },
              interpretation: { type: "string", description: "75 到 120 个汉字解释原意" },
              today: { type: "string", description: "35 到 65 个汉字说明当代启发" },
              imageAlt: { type: "string", description: "无障碍图片描述，不超过 35 个汉字" },
              imagePrompt: {
                type: "string",
                description: "英文作画提示，准确描述单一历史场景、人物动作和时代物件，不包含文字",
              },
            },
            required: [
              "title",
              "source",
              "era",
              "excerpt",
              "summary",
              "interpretation",
              "today",
              "imageAlt",
              "imagePrompt",
            ],
          },
        },
      },
    });

    if (!textResponse.output_text) {
      throw new Error("文本模型没有返回内容");
    }

    const allusion = JSON.parse(textResponse.output_text) as GeneratedAllusion;
    const imageResponse = await client.images.generate({
      model: process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-2",
      prompt: [
        "Use case: historical-scene",
        "Asset type: full-bleed immersive desktop scene for an interactive Chinese cultural storybook",
        `Primary request: ${allusion.imagePrompt}`,
        "Style/medium: refined Song-dynasty mineral-color painting reimagined as contemporary editorial illustration, silk-paper texture, elegant shapes, delicate ink contour, not photorealistic.",
        "Composition/framing: wide 3:2 landscape, full bleed, one clear focal action in the center-right, layered depth; keep the left third atmospheric and relatively uncluttered for a short storybook caption; no border.",
        "Color palette: muted mineral pigments, ink black, warm paper, one restrained cinnabar accent.",
        "Constraints: historically plausible Chinese clothing, architecture and objects for the stated era; no anachronisms; no text, no calligraphy, no seals, no logos, no watermark.",
      ].join("\n"),
      size: "1536x1024",
      quality: "medium",
      output_format: "webp",
    });

    const encodedImage = imageResponse.data?.[0]?.b64_json;
    if (!encodedImage) {
      throw new Error("图像模型没有返回画面");
    }

    response.json({
      ...allusion,
      imagePrompt: undefined,
      imageUrl: `data:image/webp;base64,${encodedImage}`,
      sourceMode: "live",
    });
  } catch (error) {
    console.error("生成典故失败", error);
    response.status(500).json({
      code: "GENERATION_FAILED",
      message: error instanceof Error ? error.message : "生成失败",
    });
  }
});

if (isProduction) {
  app.use(express.static(path.join(rootDir, "dist")));
  app.get("/{*splat}", (_request, response) => {
    response.sendFile(path.join(rootDir, "dist", "index.html"));
  });
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    root: rootDir,
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}

app.listen(port, "127.0.0.1", () => {
  console.log(`拾典已启动：http://127.0.0.1:${port}`);
});

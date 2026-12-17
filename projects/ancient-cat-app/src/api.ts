import type { AnalyzeResponse, ApiHealth, CardImageResponse, PreparedImage } from "./types";

const MAX_EDGE = 1800;
const JPEG_QUALITY = 0.88;

async function request(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(path, init);
  } catch {
    throw new Error("本地猫谱服务未启动，请刷新页面后再试一次。");
  }
}

function blobToData(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("照片读取失败。"));
    reader.readAsDataURL(blob);
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("照片压缩失败。")), "image/jpeg", JPEG_QUALITY);
  });
}

export async function preparePhoto(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} 不是可识别的图片。`);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    if (file.size > 4 * 1024 * 1024) throw new Error(`${file.name} 无法在浏览器中解码，请改用JPEG、PNG或WebP。`);
    return {
      id: crypto.randomUUID(),
      name: file.name,
      mimeType: file.type || "image/jpeg",
      data: await blobToData(file),
      previewUrl: URL.createObjectURL(file),
      width: 0,
      height: 0,
    };
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("浏览器无法处理这张照片。" );
  context.fillStyle = "#f3efe4";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await canvasToBlob(canvas);
  return {
    id: crypto.randomUUID(),
    name: file.name,
    mimeType: "image/jpeg",
    data: await blobToData(blob),
    previewUrl: URL.createObjectURL(blob),
    width,
    height,
  };
}

export async function analyzePhotos(images: PreparedImage[]): Promise<AnalyzeResponse> {
  const response = await request("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ images: images.map(({ mimeType, data }) => ({ mimeType, data })) }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || "识别失败，请稍后重试。" );
  return payload as AnalyzeResponse;
}

export async function getHealth(): Promise<ApiHealth> {
  const response = await request("/api/health", { cache: "no-store" });
  if (!response.ok) throw new Error("服务状态不可用。" );
  return response.json();
}

export async function generateCardArt(result: AnalyzeResponse, image: PreparedImage): Promise<CardImageResponse> {
  const response = await request("/api/card-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      image: { mimeType: image.mimeType, data: image.data },
      match: result.matches[0],
      card: result.card,
      summary: result.analysis.plain_summary,
    }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || "古风形象生成失败，请再试一次。" );
  return payload as CardImageResponse;
}

export async function generateGameSprites(result: AnalyzeResponse, cardArt: string): Promise<CardImageResponse> {
  const [header, data = ""] = cardArt.split(",", 2);
  const mimeType = header.match(/^data:([^;]+);base64$/)?.[1] || "image/png";
  const response = await request("/api/card-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "game-sprite-sheet",
      image: { mimeType, data },
      match: result.matches[0],
      card: result.card,
      summary: result.analysis.plain_summary,
    }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || "猫猫动作生成失败，请再试一次。" );
  return payload as CardImageResponse;
}

export async function removeSpriteChroma(source: string): Promise<string> {
  const image = new Image();
  image.src = source;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("猫猫动作图读取失败。"));
  });
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return source;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < pixels.data.length; index += 4) {
    const red = pixels.data[index];
    const green = pixels.data[index + 1];
    const blue = pixels.data[index + 2];
    const magenta = Math.min(red, blue) - green;
    if (red > 105 && blue > 105 && magenta > 24) {
      const strength = Math.min(1, (magenta - 24) / 105);
      pixels.data[index + 3] = Math.round(pixels.data[index + 3] * (1 - strength));
      pixels.data[index] = Math.min(red, green + 52);
      pixels.data[index + 2] = Math.min(blue, green + 52);
    }
  }
  context.putImageData(pixels, 0, 0);
  return canvas.toDataURL("image/png");
}

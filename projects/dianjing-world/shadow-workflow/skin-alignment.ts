import sharp from "sharp";
import type { PuppetManifest } from "./index.ts";

export interface SkinAlignment {
  scaleX: number; scaleY: number; offsetX: number; offsetY: number;
  overlapBefore: number; overlapAfter: number;
}

// Image editors sometimes recenter or resize the whole puppet. Register its alpha
// silhouette to the rig before asking for new art; never crop or invent a limb.
export async function alignSkinToRig(bytes: Buffer, manifest: PuppetManifest): Promise<{ bytes: Buffer; alignment?: SkinAlignment }> {
  const { width, height } = manifest.canvas;
  const normalized = await sharp(bytes).resize(width, height, { fit: "fill" }).ensureAlpha().png().toBuffer();
  const raw = await sharp(normalized).raw().toBuffer();
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (raw[(y * width + x) * 4 + 3] === 0) continue;
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  if (maxX < 0) return { bytes };
  const ratio = Math.min(192 / width, 192 / height, 1);
  const w = Math.round(width * ratio), h = Math.round(height * ratio);
  const svg = `<svg width="${width}" height="${height}">${manifest.parts.map(p => `<g fill="white"${p.transform ? ` transform="${p.transform}"` : ""}>${p.maskSvg}</g>`).join("")}</svg>`;
  const rig = await sharp(Buffer.from(svg)).resize(w, h).ensureAlpha().raw().toBuffer();
  const skin = await sharp(normalized).resize(w, h).ensureAlpha().raw().toBuffer();
  const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  let rigArea = 0;
  for (let i = 0; i < a.length; i++) {
    a[i] = Number(skin[i * 4 + 3] > 40); b[i] = Number(rig[i * 4 + 3] > 40); rigArea += b[i];
  }
  if (!rigArea) return { bytes };
  const score = (sx: number, sy: number, dx: number, dy: number): number => {
    // Include every visible tip, including antialiasing, within the output canvas.
    const tx = dx * width / w, ty = dy * height / h;
    if (minX * sx + tx < 1 || minY * sy + ty < 1 || (maxX + 1) * sx + tx > width - 1 || (maxY + 1) * sy + ty > height - 1) return 0;
    let both = 0, area = 0;
    for (let y = 0; y < h; y++) {
      const yy = Math.round((y - dy) / sy);
      if (yy < 0 || yy >= h) continue;
      for (let x = 0; x < w; x++) {
        const xx = Math.round((x - dx) / sx);
        if (xx < 0 || xx >= w || !a[yy * w + xx]) continue;
        area++; both += b[y * w + x];
      }
    }
    return 2 * both / (area + rigArea);
  };
  let best = { sx: 1, sy: 1, dx: 0, dy: 0, score: score(1, 1, 0, 0) };
  const before = best.score;
  for (const [step, move, range, distance] of [[.04, 3, .16, 15], [.01, 1, .04, 3]]) {
    const base = { ...best }, steps = Math.round(range / step);
    for (let ix = -steps; ix <= steps; ix++) for (let iy = -steps; iy <= steps; iy++) {
      const sx = base.sx + ix * step, sy = base.sy + iy * step;
      for (let dx = -distance; dx <= distance; dx += move) for (let dy = -distance; dy <= distance; dy += move) {
        const x = base.dx + dx, y = base.dy + dy, value = score(sx, sy, x, y);
        if (value > best.score) best = { sx, sy, dx: x, dy: y, score: value };
      }
    }
  }
  if (best.score < before + .03) return { bytes };
  const targetWidth = Math.round(width * best.sx), targetHeight = Math.round(height * best.sy);
  const offsetX = Math.round(best.dx * width / w), offsetY = Math.round(best.dy * height / h);
  const left = Math.max(0, -offsetX), top = Math.max(0, -offsetY);
  const patch = await sharp(normalized).resize(targetWidth, targetHeight, { fit: "fill" })
    .extract({ left, top, width: Math.min(targetWidth - left, width - Math.max(0, offsetX)), height: Math.min(targetHeight - top, height - Math.max(0, offsetY)) }).png().toBuffer();
  const fitted = await sharp({ create: { width, height, channels: 4, background: "#00000000" } })
    .composite([{ input: patch, left: Math.max(0, offsetX), top: Math.max(0, offsetY) }]).png().toBuffer();
  return { bytes: fitted, alignment: { scaleX: best.sx, scaleY: best.sy, offsetX, offsetY, overlapBefore: before, overlapAfter: best.score } };
}

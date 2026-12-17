import sharp from "sharp";

// A supplied alpha channel is authoritative. Never key an already cut-out image again.
export async function removeShadowMatte(bytes: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) if (data[i] < 245) return bytes;
  const count = info.width * info.height;
  const magenta = (i: number) => data[i] > 190 && data[i + 2] > 190 && data[i + 1] < 75;
  const green = (i: number) => data[i + 1] > 210 && data[i] < 65 && data[i + 2] < 65;
  let magentaBorder = 0, greenBorder = 0;
  for (let p = 0; p < count; p++) {
    const x = p % info.width, y = Math.floor(p / info.width);
    if (x > 1 && x < info.width - 2 && y > 1 && y < info.height - 2) continue;
    if (magenta(p * 4)) magentaBorder++;
    if (green(p * 4)) greenBorder++;
  }
  // Only the reserved colour actually present on the border is a background.
  // White faces, pale feet and olive green leather must remain opaque.
  if (!magentaBorder && !greenBorder) return bytes;
  const isKey = magentaBorder >= greenBorder ? magenta : green;
  for (let i = 0; i < data.length; i += 4) if (isKey(i)) data[i + 3] = 0;
  return sharp(data, { raw: info }).png().toBuffer();
}

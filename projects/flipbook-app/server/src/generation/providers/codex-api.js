import path from 'node:path';
import fs from 'node:fs/promises';
import { config } from '../../config.js';

export default {
  name: 'codex-api',
  enabled() {
    return Boolean(config.imageApiUrl);
  },
  async generate({ imagePrompt, outputDir, hash, seedImagePath, continuityImagePath, continuityClickXY, onEvent }) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.imageTimeoutMs);
    try {
      onEvent?.({ type: 'image_api_started', model: config.aiModel });
      const response = await fetch(config.imageApiUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          assetType: 'flipbook',
          scene: imagePrompt,
          location: '',
          character: [],
          direction: 'flipbook-explainer',
          references: [],
          constraints: [
            'Keep the visual hierarchy legible at 16:9.',
            'Render short labels as part of the generated pixels.',
            seedImagePath
              ? 'A seed image informed the text plan; preserve the described subject and composition cues.'
              : 'Build the page directly from the supplied subject and visual plan.',
          ],
          exclusions: ['browser chrome', 'HTML controls', 'watermarks', 'unrelated logos'],
          continuityImagePath: continuityImagePath || undefined,
          continuityClickXY: Array.isArray(continuityClickXY) ? continuityClickXY : undefined,
          model: config.aiModel,
        }),
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        return { ok: false, reason: payload?.error || `Codex image API returned ${response.status}` };
      }
      if (!payload?.imageUrl || typeof payload.imageUrl !== 'string') {
        return { ok: false, reason: 'Codex image API returned no image URL' };
      }
      const imageUrl = new URL(payload.imageUrl, config.imageApiUrl).toString();
      const imageResponse = await fetch(imageUrl, { signal: controller.signal });
      if (!imageResponse.ok) {
        return { ok: false, reason: `generated image download returned ${imageResponse.status}` };
      }
      const buffer = Buffer.from(await imageResponse.arrayBuffer());
      if (buffer.byteLength < 512 || buffer.byteLength > 20 * 1024 * 1024) {
        return { ok: false, reason: 'generated image file size is invalid' };
      }
      const outputPath = path.join(outputDir, `codex-api-${hash || Date.now()}.png`);
      await fs.writeFile(outputPath, buffer, { mode: 0o600 });
      onEvent?.({ type: 'image_api_done', model: payload.model || config.aiModel });
      return { ok: true, path: outputPath };
    } catch (error) {
      if (error?.name === 'AbortError') return { ok: false, reason: 'Codex image API timed out' };
      return { ok: false, reason: error?.message || String(error) };
    } finally {
      clearTimeout(timeout);
    }
  },
};

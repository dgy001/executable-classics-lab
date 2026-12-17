import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

const cache = new Map();

export async function loadPrompt(name) {
  if (cache.has(name)) return cache.get(name);
  const p = path.join(config.promptsDir, name);
  const text = await fs.readFile(p, 'utf8');
  cache.set(name, text);
  return text;
}

export async function loadPrompts() {
  const [system, planner, imagePrompt] = await Promise.all([
    loadPrompt('system.md'),
    loadPrompt('planner.md'),
    loadPrompt('image-prompt.md'),
  ]);
  return { system, planner, imagePrompt };
}

// Extract the style suffix line from image-prompt.md (the line beginning with ", isometric ...").
export function extractStyleSuffix(imagePromptMd) {
  const m = imagePromptMd.match(/^>\s*`(,[^`]+)`/m);
  if (m) return m[1];
  // Fallback: hardcoded suffix
  return ', in the visual language of a Northern Song Chinese handscroll reminiscent of Along the River During the Qingming Festival: warm aged silk, delicate gongbi and jiehua linework, restrained mineral colors, scattered perspective, continuous bustling street-and-river narrative, architectural and geographic continuity, 12-20 unobtrusive short Chinese labels integrated beside objects, one seamless 16:9 painted world, never a collage or modern infographic';
}

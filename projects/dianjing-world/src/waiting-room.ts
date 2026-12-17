import type { LiveAssetManifest, ShadowAssetProgress } from './types.ts';

type Status = 'idle' | 'loading' | 'ready' | 'error';
export interface WaitingInput {
  single: Status; shadow: Status; book: Status;
  storyCompiled: boolean; sceneImageReady: boolean;
  live?: LiveAssetManifest; shadowProgress?: ShadowAssetProgress; shadowMessage: string; reconnecting: boolean;
  bookStage: string; bookRules: number;
  startedAt?: number;
  bookArtifacts: Array<{ id: string; kind: string; label: string; previewUrl: string; createdAt: string }>;
}
export interface WaitingProgress {
  mode: 'single' | 'shadow' | 'book'; title: string; mark: string; state: Status; done: string; now: string; estimate?: string;
}
export function waitingEstimate(input: WaitingInput, mode: WaitingProgress['mode'], now = Date.now()): string {
  if (input[mode] !== 'loading' || mode !== 'single') return '';
  if (input.sceneImageReady || input.live?.receipts.some(x => x.id === 'main-image')) return '';
  // Recent generated paintings take about 1–3 minutes after the story arrives.
  // Use the receipt time so restoring an old task cannot restart its estimate.
  const storyAt = Date.parse(input.live?.receipts.find(x => x.id === 'story')?.arrivedAt || '');
  const startedAt = input.storyCompiled && Number.isFinite(storyAt) ? storyAt : input.startedAt;
  if (!startedAt || !Number.isFinite(startedAt)) return '故事正在落笔成画，请稍候。';
  const elapsed = Math.max(0, (now - startedAt) / 60_000);
  const budget = input.storyCompiled && Number.isFinite(storyAt) ? 3 : 6;
  if (elapsed >= budget) return '这一幅比平时慢一些，仍在等待画面完成。';
  const upper = Math.ceil(budget - elapsed);
  const lower = Math.max(1, upper - (budget === 3 ? 2 : 3));
  return upper === 1 ? '预计还需约 1 分钟' : `预计还需约 ${lower}–${upper} 分钟`;
}
export function waitingProgress(input: WaitingInput): WaitingProgress[] {
  const shadow = input.shadowProgress;
  const sceneCount = shadow?.storyPreview?.scenes.length || 0;
  const counts = [sceneCount ? `${sceneCount} 幕剧情已写好` : '', shadow?.roles.completed ? `${shadow.roles.completed} 位影人已完成` : '', shadow?.backgrounds.completed ? `${shadow.backgrounds.completed} 处布景已完成` : '', shadow?.props.completed ? `${shadow.props.completed} 件道具已完成` : ''].filter(Boolean);
  const shadowNow = shadow?.stage === 'assembling' ? '影人已就位，正在合最后一场戏。'
    : shadow?.stage === 'generating' ? '影人裁新衣，山水搭戏台。'
    : shadow?.stage === 'rigging' ? '故事已分幕，正为影人描眉。'
    : /动作|细化|道具/.test(input.shadowMessage) ? '一招一式排好，好戏才不穿帮。'
    : sceneCount ? '谁来登场，在哪开戏？正在张罗。' : '翻开古书，先请故事上台。';
  const rows: WaitingProgress[] = [
    { mode: 'single', title: '活画', mark: '见', state: input.single,
      done: input.sceneImageReady || input.live?.receipts.some(x => x.id === 'main-image') ? '主画面已完成' : input.storyCompiled ? '故事与人物已整理' : '原典已确认',
      now: input.sceneImageReady ? '画卷将启，请君入境。' : input.live?.receipts.some(x => x.id === 'main-image') ? '画已成，正轻轻展开。' : input.storyCompiled ? '画师落笔中，古人请先别动。' : '先理清前尘，再请故人入画。' },
    { mode: 'shadow', title: '皮影', mark: '演', state: input.shadow, done: counts.join(' · ') || '完整原文已交给皮影导演', now: input.reconnecting ? '正在接回进度，已完成内容仍保留' : shadowNow },
    { mode: 'book', title: '运行典籍', mark: '行', state: input.book,
      done: input.bookArtifacts.length ? `${input.bookArtifacts.length} 项像素素材已完成` : input.bookRules ? `${input.bookRules} 个互动步骤已整理` : '原典已确认',
      now: input.bookStage === 'assembling' ? '路已铺好，正试试每扇门能不能开。' : input.bookStage === 'generating' ? '世界正在搭建，主角的位置留给你。' : '把书里的难题，变成你能走的路。' },
  ];
  return rows.map(row => ({ ...row, estimate: waitingEstimate(input, row.mode), now: row.state === 'ready' ? (row.mode === 'single' ? '画中人有话，等你走近。' : row.mode === 'shadow' ? '演出已完成' : '互动世界已完成') : row.state === 'error' ? '这一路暂时中断，已完成内容保留，可接着制作' : row.now }));
}

export interface WaitingAsset { id: string; url: string; label: string; kind: 'background' | 'role'; origin: string; arrivedAt: string; }
// Only unacted scenery and neutral character assets appear outside the sealed
// dossier. Plot, props, live-painting scenes and action sheets stay behind its spoiler warning.
export function waitingAssets(input: WaitingInput): WaitingAsset[] {
  const assets: WaitingAsset[] = (input.shadowProgress?.arrivals || []).flatMap(asset => asset.previewUrl && (asset.kind === 'background' || asset.kind === 'role') ? [{
    id: `shadow-${asset.id}`, url: asset.previewUrl, label: asset.kind === 'role' ? '皮影人物' : '皮影布景', kind: asset.kind,
    origin: asset.origin === 'local-fallback' ? '基础素材' : asset.origin === 'generated-cache' ? '已保存素材' : '本次生成', arrivedAt: asset.arrivedAt,
  }] : []);
  for (const asset of input.bookArtifacts) {
    if (!['world', 'character'].includes(asset.kind) || !asset.previewUrl) continue;
    assets.push({ id: `book-${asset.id}`, url: asset.previewUrl, label: asset.kind === 'world' ? '像素场景' : '像素人物', kind: asset.kind === 'world' ? 'background' : 'role', origin: '已完成素材', arrivedAt: asset.createdAt });
  }
  const seen = new Set<string>();
  return assets.sort((a, b) => a.arrivedAt.localeCompare(b.arrivedAt)).filter(asset => {
    if (seen.has(asset.url)) return false;
    seen.add(asset.url); return true;
  });
}

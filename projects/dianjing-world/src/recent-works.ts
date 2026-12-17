export interface RecentWork {
  id: string;
  title: string;
  source: string;
  savedAt: number;
  ready: number;
  state: RecentWorkState;
}

// Read only this app's existing archives; opening a previous work reuses its
// saved job IDs and completed assets instead of submitting a new generation.
export function recentWorks(storage: Pick<Storage, "length" | "key" | "getItem">, prefix: string): RecentWork[] {
  const works: RecentWork[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(prefix) || key === `${prefix}latest`) continue;
    try {
      const saved = JSON.parse(storage.getItem(key) || "null");
      if (!saved?.story || typeof saved.currentQuery !== "string" || !saved.currentQuery.trim() || !Number.isFinite(saved.savedAt)) continue;
      works.push({ id: key.slice(prefix.length), title: saved.currentQuery, source: String(saved.sourceResolution?.work || saved.story.source || "原典辨认中"), savedAt: saved.savedAt,
        ...recentWorkState(saved) });
    } catch { /* One incomplete archive must not hide the other works. */ }
  }
  return works.sort((left, right) => right.savedAt - left.savedAt);
}

export type RecentWorkState = 'ready' | 'working' | 'paused' | 'pending';
export function recentWorkState(saved: Record<string, unknown>): { ready: number; state: RecentWorkState } {
  const statuses = [saved.singleFlowStatus, saved.shadowFlowStatus, saved.bookFlowStatus];
  const ready = statuses.filter(status => status === 'ready').length;
  return { ready, state: ready === 3 ? 'ready' : saved.sourceConfirmationStatus && saved.sourceConfirmationStatus !== 'confirmed' ? 'pending' : statuses.includes('loading') ? 'working' : 'paused' };
}

// Home checks existing jobs only. It never creates/retries production or changes
// a saved work while another tab might be advancing it.
export async function refreshRecentWorkState(saved: Record<string, unknown>, fetcher: typeof fetch, api: (path: string) => string, signal: AbortSignal): Promise<{ ready: number; state: RecentWorkState }> {
  if (saved.evidenceReadOnly) return recentWorkState(saved);
  const status = { ...saved };
  const read = async (path: string) => {
    try { const response = await fetcher(api(path), { signal, cache: 'no-store' }); return response.ok ? await response.json() : null; } catch { return null; }
  };
  await Promise.all([
    (async () => {
      if (!saved.shadowJobId || saved.shadowFlowStatus === 'ready') return;
      const job = await read(`shadow/workflow/jobs/${encodeURIComponent(String(saved.shadowJobId))}`);
      if (job?.status === 'complete' && job.result?.shadow?.experienceUrl) status.shadowFlowStatus = 'ready';
      else if (job?.status === 'failed') status.shadowFlowStatus = 'error';
    })(),
    (async () => {
      if (!saved.bookJobId || saved.bookFlowStatus === 'ready') return;
      const job = await read(`book2world/jobs/${encodeURIComponent(String(saved.bookJobId))}`);
      if (job?.status === 'complete') status.bookFlowStatus = 'ready';
      else if (job?.status === 'failed') status.bookFlowStatus = 'error';
    })(),
    (async () => {
      if (!saved.liveAssetRunId || !saved.storyCompiled || saved.singleFlowStatus === 'ready') return;
      const manifest = await read(`story/assets/runs/${encodeURIComponent(String(saved.liveAssetRunId))}`);
      if (manifest?.receipts?.some((receipt: { id: string; previewUrl?: string }) => receipt.id === 'main-image' && receipt.previewUrl)) status.singleFlowStatus = 'ready';
    })(),
  ]);
  return recentWorkState(status);
}

export function recentWorkLabel(value: { ready: number; state: RecentWorkState }): string {
  if (value.ready === 3) return '三境已完成';
  if (value.ready) return `已有 ${value.ready} 境可进入${value.state === 'paused' ? ' · 其余待继续' : ''}`;
  return value.state === 'working' ? '制作中 · 已保存' : value.state === 'pending' ? '原典待确认 · 已保存' : '制作已暂停 · 可继续';
}

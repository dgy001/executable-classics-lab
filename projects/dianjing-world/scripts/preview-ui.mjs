import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const compiler = resolve(root, '../book2world-mvp');
const url = 'http://127.0.0.1:8807/review.html';
const children = [];
const stop = () => { for (const child of children) child.kill('SIGTERM'); };
process.on('SIGINT', () => { stop(); process.exit(0); });
process.on('SIGTERM', () => { stop(); process.exit(0); });
const probe = async (target) => {
  try { const r = await fetch(target, { signal: AbortSignal.timeout(1200) }); return r.ok ? await r.text() : ''; } catch { return ''; }
};
function start(args, cwd, extra = {}) {
  const child = spawn(process.execPath, args, { cwd, stdio: 'inherit', env: { ...process.env, ...extra } });
  children.push(child);
  return child;
}
function openReview() { spawn('open', [url], { stdio: 'ignore' }); }
if ((await probe(url)).includes('典境 · 界面预览')) {
  console.log('预览已经运行：' + url); openReview();
} else {
  const build = start([resolve(root, 'node_modules/vite/bin/vite.js'), 'build'], compiler, { PUBLIC_BASE_PATH: 'compiler', PUBLIC_OUT_DIR: 'dist-ui-preview' });
  const code = await new Promise(r => build.on('exit', r));
  if (code !== 0) process.exit(1);
  if (!(await probe('http://127.0.0.1:4187/compiler/api/latest'))) {
    start(['server.mjs'], compiler, { PORT: '4187', PUBLIC_BASE_PATH: 'compiler', BOOK2WORLD_DIST_ROOT: resolve(compiler, 'dist-ui-preview') });
  }
  start([resolve(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '8807'], root, { DIANJING_BOOK2WORLD_UPSTREAM: 'http://127.0.0.1:4187' });
  let ready = false;
  for (let i = 0; i < 30; i++) {
    if ((await probe(url)).includes('典境 · 界面预览')) { ready = true; break; }
    await new Promise(r => setTimeout(r, 300));
  }
  if (ready) { console.log('\n典境界面预览：' + url + '\n关闭此窗口即可停止本次预览。'); openReview(); }
  else { console.error('预览未启动，请查看上方提示。'); stop(); process.exit(1); }
}

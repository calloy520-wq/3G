/* 測試網址和正式網址都用這支部署（從雲端環境；不走 GitHub Actions）。
   雲端代理會擋 Wrangler 的「靜態檔上傳」（它用另一把臨時金鑰），所以這裡把 dist/ 整包當成 Worker 程式裡的資料模組一起上傳，Worker 自己回檔案。
   用法：npx vite build && CLOUDFLARE_API_TOKEN=dummy CLOUDFLARE_ACCOUNT_ID=<現查> node scripts/embed-deploy.mjs [worker 名稱]
   （dummy 由代理換成真金鑰；帳號 ID 用 api.cloudflare.com/client/v4/accounts 現查，不寫進檔案。測試 3g-farm-test、正式 3g-farm，兩次之間隔 90 秒。） */
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
import { buildChars } from './ai-chars.mjs';
import { LORE } from './ai-lore.mjs';

const name = process.argv[2] || '3g-farm-test';
const AI = true;   /* 「多聊幾句」AI 聊天：12-17 她要 20 位都接、測過上正式 */
const OUT = '.embed';
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT);
cpSync('dist', join(OUT, 'site'), { recursive: true });
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(relative(join(OUT, 'site'), p)); } })(join(OUT, 'site'));
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', webm: 'video/webm', json: 'application/json', webmanifest: 'application/manifest+json', mp3: 'audio/mpeg', bin: 'application/octet-stream' };
const lines = files.map((f, i) => `import f${i} from './site/${f}';`);
if (AI) lines.push('const AI_CHARS = ' + JSON.stringify(buildChars()) + ';', 'const LORE = ' + JSON.stringify(LORE) + ';', readFileSync('scripts/ai-chat.mjs', 'utf8').replace(/^export /m, ''));   /* 直接貼進 worker.js（no_bundle 不會帶其他模組） */
lines.push(readFileSync('scripts/invite.mjs', 'utf8').replace(/^export /gm, ''));   /* 邀請碼閘門（她 12-19）：機密 INVITE 放 Cloudflare */
lines.push(readFileSync('scripts/cloudsave.mjs', 'utf8').replace(/^export /gm, ''));   /* 雲端存檔（她 12-19）：D1 或 KV 的 3g-saves */
lines.push(readFileSync('scripts/draw.mjs', 'utf8').replace(/^export /m, ''));   /* 裁縫台當場畫（她 12-17：測試和正式都開；機密 GW_URL／GW_HEADER／GW_TOKEN 放在 Cloudflare） */
lines.push('const F = {' + files.map((f, i) => `${JSON.stringify('/' + f)}: f${i}`).join(',') + '};');
lines.push('const T = ' + JSON.stringify(TYPES) + ';');
lines.push(`export default { async fetch(req, env) {
  ${AI ? "if (new URL(req.url).pathname === '/api/chat') return invOk(req, env) ? aiChat(req, env) : invLocked(req, 'chat');" : ''}
  if (new URL(req.url).pathname === '/api/save') return cloudSave(req, env);
  if (new URL(req.url).pathname.startsWith('/api/draw')) return invOk(req, env) ? aiDraw(req, env) : invLocked(req, 'draw');
  let p = decodeURIComponent(new URL(req.url).pathname); if (p.endsWith('/')) p += 'index.html';
  const body = F[p] ?? F['/index.html']; const ext = (F[p] ? p : '/index.html').split('.').pop();
  return new Response(body, { headers: { 'content-type': T[ext] || 'application/octet-stream', 'cache-control': p.startsWith('/assets/') ? 'public, max-age=86400' : 'no-cache' } });
} };`);
writeFileSync(join(OUT, 'worker.js'), lines.join('\n'));
/* 雲端存檔：先找 D1 資料庫 3g-saves，沒有（或金鑰沒 D1 權限）就找 KV 命名空間 3g-saves；ID 現查、不寫進檔案。都沒有就不綁，遊戲裡顯示「雲端存檔還沒開」。
   建法：npx wrangler d1 create 3g-saves 或 npx wrangler kv namespace create 3g-saves */
const ask = (args) => { try { return JSON.parse(execFileSync('npx', ['wrangler', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })); } catch { return []; } };
const d1 = ask(['d1', 'list', '--json']).find((x) => x.name === '3g-saves');
const kv = d1 ? null : ask(['kv', 'namespace', 'list']).find((x) => x.title === '3g-saves');
console.log(d1 ? '雲端存檔：D1 3g-saves' : kv ? '雲端存檔：KV 3g-saves' : '⚠ 找不到 D1／KV 3g-saves，雲端存檔先不開');
writeFileSync(join(OUT, 'wrangler.json'), JSON.stringify({
  name, main: 'worker.js', compatibility_date: '2026-12-01', workers_dev: true, preview_urls: false, no_bundle: true, ai: { binding: 'AI' },
  ...(d1 ? { d1_databases: [{ binding: 'SAVES', database_name: '3g-saves', database_id: d1.uuid }] } : {}),
  ...(kv ? { kv_namespaces: [{ binding: 'SAVEKV', id: kv.id }] } : {}),
  rules: [{ type: 'Data', globs: ['site/**/*.webp', 'site/**/*.png', 'site/**/*.webm', 'site/**/*.json', 'site/**/*.webmanifest', 'site/**/*.mp3', 'site/**/*.bin'], fallthrough: false }, { type: 'Text', globs: ['site/**/*.html', 'site/**/*.css', 'site/**/*.js'], fallthrough: false }]
}, null, 1));
console.log(files.length + ' 個檔案');
execFileSync('npx', ['wrangler', 'deploy', '-c', join(OUT, 'wrangler.json')], { stdio: 'inherit' });

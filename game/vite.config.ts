import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { cpSync, existsSync, createReadStream, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, join, normalize } from 'node:path';
import { allf } from './allf/plugin.ts';

/* 美術圖放在 repo 根目錄的 assets/（全專案共用一份）：開發時直接提供，打包時複製到 dist/assets/ */
const ART = resolve(import.meta.dirname, '../assets');
const TYPES: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.bin': 'application/octet-stream' };

function sharedArt(): Plugin {
  return {
    name: 'shared-art',
    configureServer(server) {
      server.middlewares.use('/assets/', (req, res, next) => {
        const p = normalize(join(ART, decodeURIComponent((req.url || '').split('?')[0])));
        if (!p.startsWith(ART) || !existsSync(p)) return next();
        const ext = p.slice(p.lastIndexOf('.'));
        res.setHeader('Content-Type', TYPES[ext] || 'application/octet-stream');
        createReadStream(p).pipe(res);
      });
    },
    closeBundle() {
      const dist = resolve(import.meta.dirname, 'dist');
      cpSync(ART, join(dist, 'assets'), { recursive: true });
      offlineList(dist);
    }
  };
}

/* 離線：列出整包檔案給 sw.js 第一次上網時全部先下載；版本號＝全部內容的雜湊，換任何一張圖就換版本、舊快取會清掉 */
function offlineList(dist: string) {
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else files.push(p.slice(dist.length + 1).split('\\').join('/')); } };
  walk(dist);
  const list = files.filter((f) => f !== 'sw.js' && f !== 'precache.json' && !f.startsWith('assets/bgm/')).sort();   /* 背景音樂 17MB 不預先下載：放到哪首才抓哪首（sw 會順手存起來，之後離線也能放） */
  const h = createHash('sha1'), each: Record<string, string> = {};
  for (const f of list) { const b = readFileSync(join(dist, f)); each['./' + f] = createHash('sha1').update(b).digest('hex').slice(0, 12); h.update(f); h.update(b); }
  const ver = h.digest('hex').slice(0, 12);
  writeFileSync(join(dist, 'precache.json'), JSON.stringify(each));   /* 每個檔案的指紋：換版時沒變的直接從舊快取搬，不重下載 */
  const sw = join(dist, 'sw.js'); writeFileSync(sw, readFileSync(sw, 'utf8').replace('__VER__', ver));
}

export default defineConfig({
  base: './',
  plugins: [allf(), sharedArt()],
  build: { target: 'es2022', assetsDir: 'app' },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] }
});

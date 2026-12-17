import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { cpSync, existsSync, createReadStream } from 'node:fs';
import { resolve, join, normalize } from 'node:path';

/* 美術圖放在 repo 根目錄的 assets/（全專案共用一份）：開發時直接提供，打包時複製到 dist/assets/ */
const ART = resolve(import.meta.dirname, '../assets');
const TYPES: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.webm': 'video/webm' };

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
      cpSync(ART, resolve(import.meta.dirname, 'dist/assets'), { recursive: true });
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [sharedArt()],
  build: { target: 'es2022', assetsDir: 'app' },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] }
});

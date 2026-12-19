/* 背景音樂打包（照 ROOM 的做法）：原檔 → 音量拉到一樣大（-18 LUFS）→ 128k mp3 → XOR 混淆 → assets/bgm/<key>.bin
   OpenTracks 規約：不能讓玩家輕易抽出音檔，所以遊戲裡放的是混淆過的 .bin（src/audio.ts 解開再播）。
   原檔不進 git，在專案檔 3g/音樂原檔/（OpenTracks 下載的 mp3＋我們自己做的 wav，自製的用 scripts/music.mjs 產生）。
   用法：node scripts/bgm-pack.mjs <原檔資料夾> */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const KEY = [0x33, 0x47, 0x2d, 0x66, 0x61, 0x72, 0x6d, 0x2d, 0x62, 0x67, 0x6d, 0x2d, 0x31, 0x32, 0x31, 0x39];   /* 跟 src/audio.ts 一樣 */
/* key → 原檔（OpenTracks 的曲名／作者記在 src/audio.ts 的 TRACKS） */
const MAP = {
  farm: '20310_中国茶.mp3', home: '13416_早上好.mp3', wild: '13373_二胡のための小品.mp3', night2: '20021_チャイナ・ビューティフル.mp3',
  town: '14145_華恋.mp3', town2: '9516_伽藍道.mp3', day: 'self_day.wav', night: 'self_night.wav'
};
const src = process.argv[2]; if (!src) { console.log('用法：node scripts/bgm-pack.mjs <原檔資料夾>'); process.exit(1); }
const out = join(import.meta.dirname, '..', '..', 'assets', 'bgm'); mkdirSync(out, { recursive: true });
for (const [k, f] of Object.entries(MAP)) {
  const inp = join(src, f), tmp = join(tmpdir(), 'bgm-' + k + '.mp3');
  /* 先量整首的響度，再整體調音量（不用動態壓縮，循環接縫才不會變） */
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', inp, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const m = [...String(log).matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop(); const gain = m ? -18 - Number(m[1]) : 0;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', inp, '-map_metadata', '-1', '-vn', '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.89:level=false`, '-ac', '2', '-ar', '44100', '-b:a', '128k', tmp]);
  const b = readFileSync(tmp); rmSync(tmp);
  for (let i = 0; i < b.length; i++) b[i] ^= KEY[i & 15];
  writeFileSync(join(out, k + '.bin'), b);
  console.log(k, (b.length / 1024 | 0) + ' KB', '音量 ' + gain.toFixed(1) + ' dB');
}

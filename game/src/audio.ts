/* 背景音樂＋音效（她 12-19 要；設定裡音樂、音效各一個開關，存在這台裝置）
   - 音效全部用程式當場合成（WebAudio），不用下載檔案、不耗流量。
   - 背景音樂是 assets/bgm/ 的檔案；.bin＝OpenTracks 的曲子，照它的規約不能讓人直接拿到音檔，所以打包時 XOR 混淆過（scripts/bgm-pack.mjs），這裡解開再播。
     只解碼正在放的那一首（手機記憶體），換曲淡入淡出；切到別的 App 或關螢幕就整個暫停（省電）。
   - 瀏覽器規定要玩家先點一下畫面才能出聲，所以第一次點擊時才建立 AudioContext。 */

export type Sfx = 'tick' | 'dig' | 'clink' | 'water' | 'pick' | 'harvest' | 'coin' | 'swish' | 'bite' | 'bigbite' | 'catch' | 'fanfare' | 'miss';

/* 曲目：key → 檔案（相對 assets/），音量各自微調。她 12-19 說 8 首全放（OpenTracks 6 首＋我們自己做的 2 首）。
   OpenTracks（舊 DOVA-SYNDROME）免費曲：遊戲裡用 OK、免標示；記下曲名作者備查。 */
export const TRACKS: Record<string, { file: string; vol: number; t: string; by: string }> = {
  farm: { file: 'bgm/farm.bin', vol: 1, t: '中国茶', by: 'Merry bad ending' },
  home: { file: 'bgm/home.bin', vol: 1, t: '早上好', by: 'shimtone' },
  wild: { file: 'bgm/wild.bin', vol: 1, t: '二胡のための小品〜オリエンタリズム〜', by: '小林' },
  town: { file: 'bgm/town.bin', vol: 1, t: '華恋～KALEN～', by: '畑中ゆう' },
  town2: { file: 'bgm/town2.bin', vol: 1, t: '伽藍道', by: 'かずち' },
  night2: { file: 'bgm/night2.bin', vol: 1, t: 'チャイナ・ビューティフル', by: 'ゆうり' },
  day: { file: 'bgm/day.bin', vol: 1, t: '田園（自製）', by: '3G' },
  night: { file: 'bgm/night.bin', vol: 1, t: '月夜（自製）', by: '3G' }
};
/* 哪裡放哪首：晚上（18 點～5 點）一律放夜曲；白天看地圖。兩首的地方單數日、雙數日輪流 */
const FARM_SIDE = new Set(['farm', 'barn', 'coop', 'silkroom', 'greenhouse', 'cellar', 'ranch', 'orchard']);
const WILD = new Set(['hill', 'mine', 'beach', 'forest', 'river']);
export function musicKey(map: string, minutes: number, day: number) {
  const odd = day % 2 === 1;
  if (minutes >= 18 * 60 || minutes < 5 * 60) return odd ? 'night' : 'night2';
  if (map === 'house') return 'home';
  if (FARM_SIDE.has(map)) return odd ? 'farm' : 'day';
  if (WILD.has(map)) return 'wild';
  return odd ? 'town' : 'town2';   /* 鎮上和各家店裡 */
}
const KEY = [0x33, 0x47, 0x2d, 0x66, 0x61, 0x72, 0x6d, 0x2d, 0x62, 0x67, 0x6d, 0x2d, 0x31, 0x32, 0x31, 0x39];   /* 跟 scripts/bgm-pack.mjs 一樣 */
const MUSIC_VOL = 0.32, SFX_VOL = 0.55, FADE = 1.6;

let ctx: AudioContext | null = null, musicBus: GainNode | null = null, sfxBus: GainNode | null = null;
let wantMusic = true, wantSfx = true, want = '';
let cur: { key: string; src: AudioBufferSourceNode; g: GainNode } | null = null;
let loading = '';
const cache = new Map<string, AudioBuffer>();

export function setAudioPrefs(p: { music?: boolean; sfx?: boolean }) {
  wantMusic = p.music !== false; wantSfx = p.sfx !== false;
  if (!wantMusic) stopMusic(); else if (want) { const k = want; want = ''; playMusic(k); }
}

/* 第一次點擊／按鍵才開聲音；之後切到背景暫停、回來繼續 */
let inited = false;
export function initAudio() {
  if (inited || typeof window === 'undefined') return; inited = true;
  (window as unknown as { __audio: () => object }).__audio = () => ({ ctx: ctx?.state || 'none', cur: cur?.key || '', want, loaded: [...cache.keys()], music: wantMusic, sfx: wantSfx });   /* 測試用 */
  const unlock = () => {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
      ctx = new AC(); musicBus = ctx.createGain(); musicBus.gain.value = MUSIC_VOL; musicBus.connect(ctx.destination);
      sfxBus = ctx.createGain(); sfxBus.gain.value = SFX_VOL; sfxBus.connect(ctx.destination);
      if (want) { const k = want; want = ''; playMusic(k); }
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
  };
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  /* 按鈕一律輕輕「嗒」一聲（面板、選單、對話選項都是 button） */
  window.addEventListener('click', (e) => { if ((e.target as Element)?.closest?.('button')) sfx('tick'); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); });
}

/* 換背景音樂（每幀呼叫也沒關係：同一首就什麼都不做） */
export function playMusic(key: string) {
  if (key === want) return; want = key;
  if (!ctx || !wantMusic || !TRACKS[key]) return;
  if (cur?.key === key) return;
  load(key).then((buf) => { if (buf && want === key && wantMusic && cur?.key !== key) start(key, buf); });
}
function stopMusic() {
  if (!cur || !ctx) { cur = null; return; }
  const { src, g } = cur, t = ctx.currentTime; cur = null;
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + FADE);
  setTimeout(() => { try { src.stop(); } catch { /* 已停 */ } src.disconnect(); g.disconnect(); }, FADE * 1000 + 100);
}
async function load(key: string): Promise<AudioBuffer | null> {
  if (cache.has(key)) return cache.get(key)!;
  if (loading === key) return null; loading = key;
  try {
    const f = TRACKS[key].file, r = await fetch('./assets/' + f); if (!r.ok) return null;
    const b = new Uint8Array(await r.arrayBuffer());
    if (f.endsWith('.bin')) for (let i = 0; i < b.length; i++) b[i] ^= KEY[i & 15];
    const buf = await ctx!.decodeAudioData(b.buffer);
    for (const k of cache.keys()) if (k !== cur?.key) cache.delete(k);   /* 只留正在放的和這首 */
    cache.set(key, buf); return buf;
  } catch { return null; } finally { if (loading === key) loading = ''; }
}
/* 頭尾的編碼空白（mp3 會補靜音）跳過，才能無縫循環 */
function edges(buf: AudioBuffer): [number, number] {
  const d = buf.getChannelData(0), n = d.length; let a = 0, z = n - 1;
  while (a < n && Math.abs(d[a]) < 1e-4) a++;
  while (z > a && Math.abs(d[z]) < 1e-4) z--;
  return [a / buf.sampleRate, (z + 1) / buf.sampleRate];
}
function start(key: string, buf: AudioBuffer) {
  const c = ctx!; stopMusic();
  const src = c.createBufferSource(), g = c.createGain(), [a, z] = edges(buf);
  src.buffer = buf; src.loop = true; src.loopStart = a; src.loopEnd = z;
  g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(TRACKS[key].vol, c.currentTime + FADE);
  src.connect(g); g.connect(musicBus!); src.start(c.currentTime, a);
  cur = { key, src, g };
  for (const k of cache.keys()) if (k !== key) cache.delete(k);
}

/* ---------- 音效 ---------- */
let lastAt = 0;
export function sfx(name: Sfx) {
  if (!ctx || !wantSfx || ctx.state !== 'running') return;
  const now = performance.now(); if (now - lastAt < 45 && name !== 'tick') return;   /* 同一下動作只響一種 */
  if (name !== 'tick') lastAt = now;
  SYNTH[name](ctx, sfxBus!, ctx.currentTime + 0.005);
}

type Synth = (c: BaseAudioContext, out: AudioNode, t: number) => void;
let noiseBuf: AudioBuffer | null = null;
function noise(c: BaseAudioContext) {
  if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(); s.buffer = noiseBuf; return s;
}
const env = (c: BaseAudioContext, t: number, peak: number, atk: number, dur: number) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); return g; };
function tone(c: BaseAudioContext, out: AudioNode, t: number, type: OscillatorType, f0: number, f1: number, peak: number, dur: number, atk = 0.004) {
  const o = c.createOscillator(), g = env(c, t, peak, atk, dur); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(c: BaseAudioContext, out: AudioNode, t: number, type: BiquadFilterType, f0: number, f1: number, q: number, peak: number, dur: number, atk = 0.005) {
  const s = noise(c), f = c.createBiquadFilter(), g = env(c, t, peak, atk, dur); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
/* 古箏味的小撥弦：基音＋八度，很快消 */
function pluck(c: BaseAudioContext, out: AudioNode, t: number, f: number, peak: number, dur = 0.5) {
  tone(c, out, t, 'triangle', f, f, peak, dur, 0.003); tone(c, out, t, 'sine', f * 2, f * 2, peak * 0.35, dur * 0.5, 0.002);
}
const NOTE = (m: number) => 440 * 2 ** ((m - 69) / 12);

export const SYNTH: Record<Sfx, Synth> = {
  tick: (c, o, t) => tone(c, o, t, 'sine', 1500, 1100, 0.07, 0.035, 0.002),
  dig: (c, o, t) => { hiss(c, o, t, 'lowpass', 900, 250, 1, 0.5, 0.11); tone(c, o, t, 'sine', 140, 60, 0.45, 0.1, 0.003); },
  clink: (c, o, t) => { tone(c, o, t, 'triangle', 2100, 2050, 0.22, 0.16, 0.001); tone(c, o, t, 'sine', 3350, 3300, 0.12, 0.1, 0.001); hiss(c, o, t, 'highpass', 3000, 3000, 0.7, 0.18, 0.05, 0.001); },
  water: (c, o, t) => { hiss(c, o, t, 'bandpass', 1400, 600, 1.2, 0.32, 0.32, 0.03); hiss(c, o, t + 0.05, 'bandpass', 2600, 1500, 2, 0.12, 0.22, 0.02); },
  pick: (c, o, t) => tone(c, o, t, 'sine', 420, 820, 0.22, 0.07, 0.003),
  harvest: (c, o, t) => { pluck(c, o, t, NOTE(81), 0.2, 0.45); pluck(c, o, t + 0.08, NOTE(88), 0.2, 0.6); },
  coin: (c, o, t) => { tone(c, o, t, 'sine', 1760, 1760, 0.16, 0.18, 0.002); tone(c, o, t + 0.07, 'sine', 2637, 2637, 0.16, 0.35, 0.002); },
  swish: (c, o, t) => hiss(c, o, t, 'bandpass', 700, 3200, 1.5, 0.28, 0.16, 0.03),
  bite: (c, o, t) => { tone(c, o, t, 'sine', 320, 110, 0.4, 0.16, 0.004); hiss(c, o, t + 0.02, 'bandpass', 1800, 700, 1, 0.25, 0.25, 0.01); },
  bigbite: (c, o, t) => { tone(c, o, t, 'sine', 160, 45, 0.6, 0.5, 0.006); hiss(c, o, t, 'lowpass', 1500, 200, 0.8, 0.5, 0.6, 0.01); },
  catch: (c, o, t) => [74, 78, 81].forEach((m, i) => pluck(c, o, t + i * 0.07, NOTE(m), 0.18, 0.5)),
  fanfare: (c, o, t) => [74, 76, 78, 81, 86].forEach((m, i) => pluck(c, o, t + i * 0.08, NOTE(m), 0.16 + i * 0.01, i === 4 ? 1 : 0.5)),
  miss: (c, o, t) => { pluck(c, o, t, NOTE(76), 0.12, 0.3); pluck(c, o, t + 0.1, NOTE(71), 0.12, 0.45); }
};

/* 動作動畫 → 音效 */
export function sfxForAct(act: string) {
  const m: Record<string, Sfx> = { hoe: 'dig', water: 'water', crouch: 'pick', net: 'swish' };
  if (m[act]) sfx(m[act]);
}

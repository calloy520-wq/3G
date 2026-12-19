/* 背景音樂（她 12-19 要）：我們自己用程式作曲、合成，版權是自己的，不用找授權。
   古箏（撥弦）＋笛子／簫（吹管）＋一點點和聲墊底，五聲音階。白天 D 宮調 72 拍，晚上 A 羽調 60 拍、比較稀。
   用法：node scripts/music.mjs [輸出資料夾，預設 ../assets/bgm]  → day.wav／night.wav，再用 ffmpeg 轉 mp3（腳本最後會自己轉）。
   無縫循環：多算幾秒尾巴（餘音、殘響），再疊回開頭，所以從尾巴接回開頭聽不出接縫；遊戲用 WebAudio 從第一個有聲音的樣本起算一圈的長度循環。 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const SR = 44100, TAIL = 7;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

function track(loopSec) {
  const n = Math.ceil((loopSec + TAIL) * SR);
  return { loopSec, L: new Float32Array(n), R: new Float32Array(n), n };
}
const put = (T, i, v, pan) => { if (i < 0 || i >= T.n) return; T.L[i] += v * Math.cos((pan + 1) * Math.PI / 4); T.R[i] += v * Math.sin((pan + 1) * Math.PI / 4); };

/* 古箏：泛音一個一個疊，高泛音消得快；開頭一點撥弦的雜音 */
function pluck(T, t, m, vel, pan = 0, bright = 1) {
  const f = hz(m), td = Math.max(1.1, Math.min(3.6, 3.6 - (m - 40) * 0.055));
  const i0 = Math.round(t * SR), len = Math.min(Math.round(td * 4.5 * SR), T.n - i0);
  const buf = new Float32Array(Math.max(0, len));
  for (let k = 1; k <= 14; k++) {
    const fk = k * f * Math.sqrt(1 + 0.00035 * k * k); if (fk > 9000) break;
    const a = vel * Math.abs(Math.sin(Math.PI * k * 0.22)) / k ** (1.25 - 0.25 * bright);
    const d = Math.exp(-1 / ((td / (1 + 0.85 * (k - 1))) * SR)), w = 2 * Math.PI * fk / SR, c = 2 * Math.cos(w);
    let s1 = Math.sin(-w), s2 = Math.sin(-2 * w), env = a;
    for (let i = 0; i < len; i++) { const s = c * s1 - s2; s2 = s1; s1 = s; buf[i] += s * env; env *= d; if (env < 1e-5) break; }
  }
  const atk = Math.round(0.004 * SR); let lp = 0;
  for (let i = 0; i < Math.min(len, Math.round(0.02 * SR)); i++) { const x = rnd() * 2 - 1; lp += (x - lp) * 0.5; buf[i] += (x - lp) * vel * 0.12 * (1 - i / (0.02 * SR)); }
  for (let i = 0; i < len; i++) put(T, i0 + i, buf[i] * (i < atk ? i / atk : 1), pan);
}

/* 笛子／簫：基音＋幾個泛音、慢慢加上的揉音、氣聲 */
function flute(T, t, m, dur, vel, pan = 0, breathy = 1) {
  const f = hz(m), i0 = Math.round(t * SR), rel = 0.2, len = Math.min(Math.round((dur + rel) * SR), T.n - i0);
  const H = [1, 0.32, 0.11, 0.05]; let ph = 0, lp = 0, lp2 = 0;
  for (let i = 0; i < len; i++) {
    const tt = i / SR, vib = 0.0055 * Math.sin(2 * Math.PI * 5.1 * tt) * Math.min(1, Math.max(0, (tt - 0.22) / 0.4));
    ph += 2 * Math.PI * f * (1 + vib) / SR;
    let env = tt < 0.07 ? tt / 0.07 : tt < dur ? 1 - 0.12 * (tt - 0.07) / Math.max(dur, 0.1) : Math.max(0, 1 - (tt - dur) / rel) * 0.88;
    env = env * env * (3 - 2 * env);
    let s = 0; for (let k = 0; k < H.length; k++) s += H[k] * Math.sin(ph * (k + 1));
    const x = rnd() * 2 - 1; lp += (x - lp) * 0.25; lp2 += (lp - lp2) * 0.05;
    const breath = (lp - lp2) * (0.012 + (tt < 0.1 ? 0.05 * (1 - tt / 0.1) : 0)) * breathy;
    put(T, i0 + i, (s * 0.5 + breath) * env * vel, pan);
  }
}

/* 和聲墊底：很小聲的正弦和弦，慢慢進、慢慢出 */
function pad(T, t, notes, dur, vel) {
  const i0 = Math.round(t * SR), rel = 1.6, len = Math.min(Math.round((dur + rel) * SR), T.n - i0);
  notes.forEach((m, j) => {
    for (const det of [-0.0018, 0.0018]) {
      const w = 2 * Math.PI * hz(m) * (1 + det) / SR, pan = det > 0 ? 0.5 : -0.5;
      for (let i = 0; i < len; i++) {
        const tt = i / SR, env = tt < 1.2 ? tt / 1.2 : tt < dur ? 1 : Math.max(0, 1 - (tt - dur) / rel);
        put(T, i0 + i, Math.sin(w * i + j) * env * vel / notes.length, pan);
      }
    }
  });
}

/* 碰鈴：一聲清脆的小鈴 */
function bell(T, t, m, vel, pan = 0) {
  const f = hz(m), i0 = Math.round(t * SR), P = [[1, 1, 2.4], [2.0, 0.45, 1.4], [3.02, 0.28, 0.9], [4.25, 0.18, 0.6], [5.43, 0.1, 0.4]];
  const len = Math.min(Math.round(3 * SR), T.n - i0);
  for (let i = 0; i < len; i++) { const tt = i / SR; let s = 0; for (const [r, a, d] of P) s += a * Math.exp(-tt / d) * Math.sin(2 * Math.PI * f * r * tt); put(T, i0 + i, s * vel * Math.min(1, tt / 0.002), pan); }
}

/* Freeverb 殘響 */
function reverb(T, room = 0.84, damp = 0.32, wet = 0.3) {
  const sc = SR / 44100, combT = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], apT = [556, 441, 341, 225];
  const out = [new Float32Array(T.n), new Float32Array(T.n)];
  for (const [ch, spread] of [[0, 0], [1, 23]]) {
    const combs = combT.map((d) => ({ b: new Float32Array(Math.round((d + spread) * sc)), i: 0, f: 0 }));
    const aps = apT.map((d) => ({ b: new Float32Array(Math.round((d + spread) * sc)), i: 0 }));
    const o = out[ch];
    for (let n = 0; n < T.n; n++) {
      const x = (T.L[n] + T.R[n]) * 0.015; let s = 0;
      for (const c of combs) { const y = c.b[c.i]; c.f = y * (1 - damp) + c.f * damp; c.b[c.i] = x + c.f * room; if (++c.i >= c.b.length) c.i = 0; s += y; }
      for (const a of aps) { const y = a.b[a.i]; a.b[a.i] = s + y * 0.5; s = y - s; if (++a.i >= a.b.length) a.i = 0; }
      o[n] = s;
    }
  }
  for (let n = 0; n < T.n; n++) { T.L[n] = T.L[n] * (1 - wet * 0.5) + out[0][n] * wet * 3; T.R[n] = T.R[n] * (1 - wet * 0.5) + out[1][n] * wet * 3; }
}

/* 尾巴疊回開頭、正規化、存 16 位元 wav */
function finish(T, file) {
  const L = Math.round(T.loopSec * SR);
  for (let i = 0; i < T.n - L; i++) { T.L[i] += T.L[L + i]; T.R[i] += T.R[L + i]; }
  let pk = 0; for (let i = 0; i < L; i++) pk = Math.max(pk, Math.abs(T.L[i]), Math.abs(T.R[i]));
  const g = 0.89 / pk, b = Buffer.alloc(44 + L * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + L * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L * 4, 40);
  for (let i = 0; i < L; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, T.L[i] * g)) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, T.R[i] * g)) * 32767), 46 + i * 4); }
  writeFileSync(file, b);
}

/* 譜：[音高, 拍數]，0＝休止 */
function play(T, bpm, chords, arp, melody, opt) {
  const beat = 60 / bpm, bar = beat * 4, j = () => (rnd() - 0.5) * 0.016;
  chords.forEach((ch, b) => {
    const t0 = b * bar;
    arp.forEach(([idx, at, v]) => pluck(T, t0 + at * beat + j(), ch[idx], v * (0.85 + rnd() * 0.15) * opt.arpVel, -0.3 + idx * 0.12, 0.8));
    pad(T, t0, ch.slice(1, 4).map((m) => m + 12), bar, opt.padVel);
    if (opt.bellEvery && b % opt.bellEvery === 0) bell(T, t0 + j(), opt.bellNote, 0.06, 0.4);
  });
  for (const part of melody) {
    let t = part.bar * bar;
    for (const [m, d] of part.notes) {
      if (m) part.inst === 'pluck' ? (pluck(T, t + j(), m, 0.55, 0.15, 1), d >= 2 && pluck(T, t + beat * d * 0.5 + j(), m, 0.22, 0.15, 0.7)) : flute(T, t + j(), m, d * beat * 0.96, part.vel ?? 0.5, 0.05, part.breathy ?? 1);
      t += d * beat;
    }
  }
}

/* ---------- 白天：D 宮調、72 拍、24 小節（A 古箏主旋律、B 笛子、A' 笛子） ---------- */
function day() {
  const C = { D: [50, 57, 62, 64, 66], Bm: [47, 54, 59, 62, 66], G: [43, 50, 55, 59, 62], A: [45, 52, 57, 59, 64], Em: [40, 47, 52, 55, 59] };
  const prog = ['D', 'Bm', 'G', 'A', 'D', 'Bm', 'G', 'D', 'Bm', 'G', 'D', 'A', 'Bm', 'G', 'A', 'A', 'D', 'Bm', 'G', 'A', 'D', 'Bm', 'Em', 'A'].map((k) => C[k]);
  const T = track(24 * 4 * 60 / 72);
  const A = [[69, 1.5], [71, .5], [74, 1], [76, 1], [78, 2], [76, 1], [74, 1], [71, 1.5], [74, .5], [76, 1], [74, .5], [71, .5], [69, 3], [0, 1],
    [78, 1.5], [81, .5], [83, 1], [81, 1], [78, 1], [76, .5], [78, .5], [74, 2], [76, 1], [74, .5], [71, .5], [69, 1], [71, 1], [74, 4]];
  const B = [[83, 2], [81, 1], [78, 1], [76, 1.5], [78, .5], [81, 2], [78, 1], [76, 1], [74, 1], [76, 1], [78, 3], [0, 1],
    [83, 1.5], [86, .5], [83, 1], [81, 1], [78, 1], [81, 1], [76, 2], [74, 1], [76, 1], [78, 1], [81, 1], [76, 3], [0, 1]];
  const A2 = A.slice(0, -1).concat([[76, 1], [74, 1], [71, 1], [69, 1]]);
  play(T, 72, prog, [[0, 0, 0.5], [1, 0.5, 0.3], [2, 1, 0.32], [3, 1.5, 0.28], [4, 2, 0.3], [3, 2.5, 0.26], [2, 3, 0.28], [1, 3.5, 0.24]],
    [{ bar: 0, inst: 'pluck', notes: A }, { bar: 8, inst: 'flute', notes: B, vel: 0.42 }, { bar: 16, inst: 'flute', notes: A2, vel: 0.42 }],
    { arpVel: 0.55, padVel: 0.035, bellEvery: 8, bellNote: 98 });
  reverb(T, 0.82, 0.32, 0.28);
  return T;
}

/* ---------- 晚上：A 羽調、60 拍、16 小節，簫（氣聲多一點）＋稀疏古箏 ---------- */
function night() {
  const C = { Am: [45, 52, 57, 60, 64], F: [41, 48, 53, 57, 60], C: [48, 55, 60, 62, 64], G: [43, 50, 55, 59, 62], Em: [40, 47, 52, 55, 59], Dm: [38, 45, 50, 53, 57] };
  const prog = ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'Am', 'F', 'C', 'Dm', 'Em', 'F', 'G', 'Am', 'Am'].map((k) => C[k]);
  const T = track(16 * 4);
  const M = [[76, 2], [74, 1], [72, 1], [69, 3], [0, 1], [67, 1], [69, 1], [72, 1.5], [74, .5], [74, 3], [0, 1],
    [76, 1.5], [79, .5], [81, 1], [79, 1], [76, 1], [74, 1], [72, 2], [74, 1], [72, .5], [69, .5], [67, 2], [69, 4],
    [0, 1], [69, 1], [72, 1], [74, 1], [76, 2], [79, 2], [81, 2], [79, 1], [76, 1], [74, 1], [76, 1], [67, 2],
    [69, 1.5], [72, .5], [74, 1], [76, 1], [74, 1], [72, 1], [74, 2], [72, 1], [69, 1], [67, 1], [64, 1], [69, 4]];
  play(T, 60, prog, [[0, 0, 0.45], [2, 1, 0.26], [3, 2, 0.24], [4, 3, 0.22]],
    [{ bar: 0, inst: 'flute', notes: M, vel: 0.38, breathy: 1.6 }],
    { arpVel: 0.5, padVel: 0.04, bellEvery: 0 });
  reverb(T, 0.88, 0.28, 0.34);
  return T;
}

const out = process.argv[2] || '../assets/bgm';
mkdirSync(out, { recursive: true });
for (const [name, fn] of [['day', day], ['night', night]]) {
  const T = fn(), wav = join(out, name + '.wav');
  finish(T, wav);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '96k', join(out, name + '.mp3')]);
  console.log(name, T.loopSec.toFixed(3) + ' 秒');
}

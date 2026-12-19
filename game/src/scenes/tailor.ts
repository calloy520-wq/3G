import { isMale } from '../core/gender';
/* 裁縫台・自己設計（她 12-17：跟舊版一樣打字 → AI 轉提示詞 → 她電腦當場畫）。
   流程（她 12-17 定）：先畫立繪、不滿意可以重畫 → 就這張 → 用同一份提示畫 9 個 Q 版姿勢（分 3 次、每次一張三格）
   → 哪一格不滿意就單獨重畫那一格 → 換上。立繪和 Q 版三格都用 Anima（12-18 她拿掉 WAI）。
   伺服器在 scripts/draw.mjs；電腦沒開就說畫師休息中，外觀維持原樣。第一次免費，之後換上時用 1 匹萬能布料（重畫不扣）。
   成人模式打開時立繪可以畫成人內容；Q 版一律穿衣服；不畫未成年／幼態、強迫、真人（伺服器擋）。 */
import type { GameState } from '../core/state';
import { genderOf } from '../data/looks';
import { closeSheet, h, sheet, toast } from '../ui/ui';
import { invHeaders, invState } from '../core/invite';
import { inviteSheet } from './invite';

interface Host { S: GameState; save(): Promise<void> | void; }
type Strip = 'A' | 'B' | 'C';
const STRIPS: Record<Strip, string[]> = { A: ['walk', 'show', 'crouch'], B: ['hoe', 'water', 'net'], C: ['fish', 'fish_up', 'fish_down'] };
const POSE_ZH: Record<string, string> = { walk: '走路', show: '舉手歡呼', crouch: '蹲下', hoe: '鋤地', water: '澆水', net: '揮網', fish: '釣魚', fish_up: '釣魚（背面）', fish_down: '釣魚（正面）' };
const OUT_H = 240;   /* 走路圖的高度；其他姿勢照同一個比例縮，拿竿子的就比較高 */
const model = () => 'anima';   /* 12-18 她：WAI 又慢又不照描述畫，拿掉，立繪和 Q 版都用 Anima */

let busy = false;
interface Cell { url: string; ch: number; }
interface Work { text: string; fields: Record<string, string>; zh: string; job: string; hero: string; cells: Record<string, Cell>; free: boolean; face?: 'L' | 'R'; }

/* 去背：從四邊往內把接近背景色、連在一起的像素變透明，再裁掉空白。回傳去背後的畫布和實際內容的高度。
   tol：跟背景差多少算背景；crop＝false 時不裁（立繪要維持原本的框） */
function cutWhite(c: HTMLCanvasElement, tol = 60, crop = true): { c: HTMLCanvasElement; ch: number } {
  const W = c.width, H = c.height, x = c.getContext('2d')!;
  const d = x.getImageData(0, 0, W, H), p = d.data, seen = new Uint8Array(W * H), st: number[] = [];
  /* 背景色取四邊像素的中位數（應該是白底，偶爾畫成灰底也能去；角落剛好壓到線也不會錯） */
  const edge: number[] = []; for (let i = 0; i < W; i += 4) edge.push(i, (H - 1) * W + i); for (let j = 0; j < H; j += 4) edge.push(j * W, j * W + W - 1);
  const bg = [0, 1, 2].map((k) => edge.map((i) => p[i * 4 + k]).sort((x, y) => x - y)[edge.length >> 1]);
  /* 背景＝跟四邊顏色接近，或接近純白（12-19 正式版實測：第 3 張外圍畫了一圈淺灰框，只認四邊顏色的話裡面白底就去不掉） */
  const white = (i: number) => Math.abs(p[i * 4] - bg[0]) + Math.abs(p[i * 4 + 1] - bg[1]) + Math.abs(p[i * 4 + 2] - bg[2]) < tol || (crop && 765 - p[i * 4] - p[i * 4 + 1] - p[i * 4 + 2] < tol);
  for (let i = 0; i < W; i++) st.push(i, (H - 1) * W + i);
  for (let j = 0; j < H; j++) st.push(j * W, j * W + W - 1);
  while (st.length) {
    const i = st.pop()!; if (seen[i] || !white(i)) continue; seen[i] = 1; p[i * 4 + 3] = 0;
    const xx = i % W, yy = (i / W) | 0;
    if (xx > 0) st.push(i - 1); if (xx < W - 1) st.push(i + 1); if (yy > 0) st.push(i - W); if (yy < H - 1) st.push(i + W);
  }
  /* 12-19 她：「去背不夠好」「釣竿中間都白的」——被人物、釣竿、手臂圍起來的白底連不到四邊，上面那步去不掉。
     幾乎純白（畫師的白底是 255）又夠大塊的白洞也當背景；眼白、白衣服的亮面通常不是純白或太小，留著 */
  const holeMin = Math.max(400, W * H * 0.0015), pure = (i: number) => p[i * 4 + 3] > 0 && 765 - p[i * 4] - p[i * 4 + 1] - p[i * 4 + 2] < 10;
  for (let s0 = 0; s0 < W * H; s0++) {
    if (seen[s0] || !pure(s0)) continue;
    const blob: number[] = []; st.push(s0); seen[s0] = 2;
    while (st.length) { const i = st.pop()!; blob.push(i); const xx = i % W, yy = (i / W) | 0; for (const j of [xx > 0 ? i - 1 : -1, xx < W - 1 ? i + 1 : -1, yy > 0 ? i - W : -1, yy < H - 1 ? i + W : -1]) if (j >= 0 && !seen[j] && pure(j)) { seen[j] = 2; st.push(j); } }
    if (blob.length < holeMin) continue;
    /* 分辨白洞和白衣服：白衣服的亮面旁邊是淡淡的陰影（淺灰、淺藍），背景洞旁邊是線稿、竿子、皮膚這些深一點的顏色 */
    let light = 0, edgeN = 0;
    for (const i of blob) { const xx = i % W, yy = (i / W) | 0; for (const j of [xx > 0 ? i - 1 : -1, xx < W - 1 ? i + 1 : -1, yy > 0 ? i - W : -1, yy < H - 1 ? i + W : -1]) if (j >= 0 && seen[j] !== 2) { edgeN++; const v = p[j * 4] + p[j * 4 + 1] + p[j * 4 + 2]; if (p[j * 4 + 3] && v > 600 && Math.max(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]) - Math.min(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]) < 40) light++; } }
    if (light < edgeN * 0.3) for (const i of blob) p[i * 4 + 3] = 0;
  }
  /* 白邊：貼著透明的那一圈若偏白，就淡掉（線稿的反鋸齒留下的白霧） */
  const fringe: number[] = [];
  for (let i = 0; i < W * H; i++) {
    if (!p[i * 4 + 3]) continue; const xx = i % W, yy = (i / W) | 0;
    const nearT = (xx > 0 && !p[(i - 1) * 4 + 3]) || (xx < W - 1 && !p[(i + 1) * 4 + 3]) || (yy > 0 && !p[(i - W) * 4 + 3]) || (yy < H - 1 && !p[(i + W) * 4 + 3]);
    if (nearT && 765 - p[i * 4] - p[i * 4 + 1] - p[i * 4 + 2] < 90) fringe.push(i);
  }
  for (const i of fringe) p[i * 4 + 3] = 0;
  if (crop) keepMain(p, W, H);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (p[(j * W + i) * 4 + 3] > 10) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  x.putImageData(d, 0, 0);
  if (!crop) return { c, ch: H };
  if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d')!.drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return { c: o, ch: o.height };
}
/* 只留人物本身（12-19 她截圖：蹲下那格穿進一條大腿、走路腳邊多一隻腳）：去背後找出一塊塊連在一起的圖，
   留最大的那塊（人＋手上的工具），旁邊的小碎塊（水花、汗滴）只要整個在人物外框附近就留，其他刪掉 */
function keepMain(p: Uint8ClampedArray, W: number, H: number) {
  const lab = new Int32Array(W * H), st: number[] = [], comps: { n: number; x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let s = 0; s < W * H; s++) {
    if (lab[s] || p[s * 4 + 3] <= 10) continue;
    const id = comps.length + 1, c = { n: 0, x0: W, y0: H, x1: 0, y1: 0 }; comps.push(c); lab[s] = id; st.push(s);
    while (st.length) {
      const i = st.pop()!, x = i % W, y = (i / W) | 0; c.n++;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && !lab[j] && p[j * 4 + 3] > 10) { lab[j] = id; st.push(j); }
    }
  }
  if (comps.length < 2) return;
  let b = 0; comps.forEach((c, i) => { if (c.n > comps[b].n) b = i; });
  const m = comps[b], mx = (m.x1 - m.x0) * 0.2, my = (m.y1 - m.y0) * 0.2;
  const keep = comps.map((c, i) => i === b || (c.n < m.n * 0.25 && c.x0 >= m.x0 - mx && c.x1 <= m.x1 + mx && c.y0 >= m.y0 - my && c.y1 <= m.y1 + my));
  for (let i = 0; i < W * H; i++) if (lab[i] && !keep[lab[i] - 1]) p[i * 4 + 3] = 0;
}
/* 一張橫的三格圖切成三格：找出整條都是深色的分隔線，切在線的兩邊；找不到就平均切三等分、各內縮一點 */
let lastLines = 3;   /* 上一張三格圖真的找到幾條分隔線（找不到＝畫師可能只畫了兩格） */
function split3(im: HTMLImageElement): HTMLCanvasElement[] {
  lastLines = 0;
  const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d')!; x.drawImage(im, 0, 0);
  const p = x.getImageData(0, 0, W, H).data, dark = (i: number) => p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2] < 240;
  /* r：容許線歪多少像素。Anima 8 步有時把分隔線畫成手繪的彎彎線（12-18 實測，舊的只找直線會在格子裡留一截黑線） */
  const colLine = (i: number, r = 0): boolean => { let n = 0; for (let j = 0; j < H; j += 2) { for (let k = Math.max(0, i - r); k <= Math.min(W - 1, i + r); k++) if (dark(j * W + k)) { n++; break; } } return n / (H / 2) > 0.85; };
  const rowLine = (j: number, a: number, b: number) => { let n = 0; for (let i = a; i < b; i += 2) if (dark(j * W + i)) n++; return n / ((b - a) / 2) > 0.6; };
  /* 分隔線只在 1/3、2/3 附近找（人物身上也可能有一整條深色，不能全圖找） */
  const cut = (t: number): [number, number] => {
    const lo = Math.round(t - W / 8), hi = Math.round(t + W / 8);
    /* 從 i 往兩邊擴到 colLine(…, r) 不成立為止（只取連著的那一段：放寬後人物身上也可能有一段，12-18 實測黑皮膚蹲姿男生被切半） */
    const grow = (i: number, r: number): [number, number] => { let a = i, b = i; while (a > lo && colLine(a - 1, r)) a--; while (b < hi && colLine(b + 1, r)) b++; return [a - 2, b + 3]; };
    /* 找離 t 最近的一條：先找直線，再放寬到容許歪 16 像素 */
    const near = (r: number) => { let best = -1; for (let i = lo; i <= hi; i++) if (colLine(i, r) && (best < 0 || Math.abs(i - t) < Math.abs(best - t))) best = i; return best; };
    const s0 = near(0); if (s0 >= 0) { lastLines++; return grow(s0, 8); }   /* 直線找到了，再容許歪 8 像素往兩邊擴，彎一點的地方不會留一截 */
    const s1 = near(16); if (s1 >= 0) { lastLines++; return grow(s1, 16); }
    /* 沒畫線：改切在附近最空白的那一直條（兩個人物中間），不平均切 */
    let best = Math.round(t), bn = H;
    for (let i = Math.round(t - W / 8); i <= Math.round(t + W / 8); i++) { let n = 0; for (let j = 0; j < H; j += 2) if (dark(j * W + i) || p[(j * W + i) * 4] + p[(j * W + i) * 4 + 1] + p[(j * W + i) * 4 + 2] < 690) n++; if (n < bn) { bn = n; best = i; } }
    return [best, best + 1];
  };
  let e0 = 0, e1 = W; while (e0 < 40 && colLine(e0)) e0++; while (e1 > W - 40 && colLine(e1 - 1)) e1--;
  const [a1, b1] = cut(W / 3), [a2, b2] = cut(W * 2 / 3);
  const cols = [[e0 + (e0 ? 4 : 0), a1], [b1, a2], [b2, e1 - (e1 < W ? 4 : 0)]];
  return cols.map(([a, b]) => {
    let t = 0, u = H; while (t < H / 4 && rowLine(t, a, b)) t++; while (u > H * 3 / 4 && rowLine(u - 1, a, b)) u--;
    if (t > 0) t += 3; if (u < H) u -= 3;
    const o = document.createElement('canvas'); o.width = b - a; o.height = u - t;
    const ox = o.getContext('2d')!; ox.fillStyle = '#fff'; ox.fillRect(0, 0, o.width, o.height); ox.drawImage(c, a, t, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  });
}
/* 立繪縮小＋去背（她 12-19 問立繪會不會去背：之前白底直接存）。Anima 的白底是純白，容許差 24 就好，白衣服才不會被吃掉 */
function shrink(im: HTMLImageElement, w: number, hh: number): string {
  const c = document.createElement('canvas'); c.width = w; c.height = hh;
  const x = c.getContext('2d')!, s = Math.max(w / im.naturalWidth, hh / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh); x.drawImage(im, (w - dw) / 2, 0, dw, dh);
  return cutWhite(c, 24, false).c.toDataURL('image/webp', 0.82);
}
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
const on = (b: HTMLElement, f: () => void) => { b.onclick = f; return b; };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
class Fail extends Error {}
class Locked extends Error {}   /* 伺服器說沒有正確邀請碼 */
export const post = async (b: object) => (await fetch('./api/draw', { method: 'POST', headers: { 'content-type': 'application/json', ...invHeaders() }, body: JSON.stringify(b) })).json();
/* 送出後一直問到畫好，回傳最新的工作號碼 */
export async function until(r: { ok: boolean; state?: string; job?: string; why?: string; err?: string }, note: (t: string) => void): Promise<string> {
  if (!r.ok && r.err === 'invite') throw new Locked();
  if (!r.ok) throw new Fail(r.why || '畫師那邊連不上，等一下再試');
  if (r.state === 'waking') note('畫師剛起床，等一下喔…');
  const t0 = Date.now();
  while (r.state !== 'done') {
    if (Date.now() - t0 > 6 * 60e3) throw new Fail('畫太久了，畫師可能在忙別的，等一下再試');
    await wait(3000);
    r = await (await fetch('./api/draw?job=' + encodeURIComponent(r.job!), { headers: invHeaders() })).json();
    if (!r.ok) throw new Fail(r.why || '畫師那邊連不上，等一下再試');
    if (r.state === 'drawing') note('畫畫中…（' + Math.round((Date.now() - t0) / 1000) + ' 秒）');
  }
  return r.job!;
}
export async function fetchImg(job: string, k: string) {
  const res = await fetch('./api/draw/img?k=' + k + '&job=' + encodeURIComponent(job), { headers: invHeaders() });
  if (!res.ok) throw new Fail('圖拿不回來，再試一次');
  const u = URL.createObjectURL(await res.blob());
  try { return await load(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
}
/* 畫畫中的面板：可以先關掉，畫好會自己跳出來 */
export function waiting(title: string, t: string) {
  const p = h('p', { class: 'pr' }, t);
  sheet(title, h('div', {}, h('p', {}, '畫好會自己跳出來，可以先關掉這個視窗去做別的事。'), p), [{ text: '先去忙別的', cls: 'ghost' }]);
  return (s: string) => { p.textContent = s; };
}
/* 按鈕按下去面板會先關掉，所以下一個面板晚一拍再開 */
export function run(f: () => Promise<void>) {
  busy = true;
  setTimeout(() => go(f), 0);
}
async function go(f: () => Promise<void>) {
  try { await f(); } catch (e) {
    if (e instanceof Locked) { closeSheet(); setTimeout(() => inviteSheet('畫師只幫有邀請碼的玩家畫。'), 0); return; }
    console.warn('tailor', e);
    sheet('🎨 沒畫成', e instanceof Fail ? e.message : '畫師那邊連不上（可能是電腦沒開，或這個網址沒有畫師），晚點再試。', [{ text: '好' }]);
  } finally { busy = false; }
}

export function tailor(g: Host) {
  const S = g.S, free = !S.me?.made, cloth = S.bag.cloth || 0;
  if (busy) { toast('畫師還在畫，畫好會自己跳出來'); return; }
  if (invState() === false) { inviteSheet('裁縫台的畫師只幫有邀請碼的玩家畫；沒有的話可以先用內建的樣子（選單「衣櫃」換）。', () => tailor(g)); return; }
  /* 分格輸入（她 12-17：照內建人設表的分法比較準；手機要好按）：每格一行輸入＋常用選項，點選項會加進那一格；空著的格子 AI 自己補 */
  const m = isMale(), old = S.me?.fields || {};
  const FIELDS: [string, string, string[]][] = [
    ['外觀', '髮色、髮型、眼睛', m ? ['黑短髮', '黑長髮束髮', '銀白長髮', '棕色短髮', '紅髮馬尾', '琥珀色眼睛', '黑眼睛', '藍眼睛'] : ['黑長髮', '銀白長髮', '粉色長髮', '棕色馬尾', '雙丸子頭', '紅眼睛', '紫眼睛', '琥珀色眼睛']],
    ['身材', '可以空著', m ? ['壯碩', '清瘦', '高挑修長', '結實'] : ['勻稱', '豐滿', '高挑修長', '纖細']],
    ['衣服', '顏色、款式', m ? ['深藍勁裝', '白色書生袍', '黑色俠客服', '紅色錦袍', '粗布短打'] : ['月白長裙', '黑色漢服', '紅色旗袍', '粉色襦裙', '淺綠短打']],
    ['配件', '髮飾、腰帶、首飾', m ? ['紅色腰帶', '玉佩', '髮冠', '斗笠', '摺扇'] : ['金色髮簪', '花朵髮飾', '紅色腰帶', '珍珠耳環', '絲帶']],
    ['表情', '可以空著', ['微笑', '溫柔', '自信', '冷淡', '害羞', '開朗大笑']],
    ['補充', '其他想加的', []]];
  const ins: Record<string, HTMLInputElement> = {};
  const rows = FIELDS.map(([k, ph, opts]) => {
    const inp = h('input', { type: 'text', maxlength: '100', placeholder: ph, class: 'mein' }) as HTMLInputElement; inp.value = old[k] || ''; ins[k] = inp;
    /* 點一下加進去、再點一下拿掉；選到的選項會變色 */
    const parts = () => inp.value.split(/[、，,\s]+/).filter(Boolean);
    const chips = opts.map((o) => { const c = h('button', { class: 'mechip' }, o); c.onclick = () => { const v = parts(); inp.value = (v.includes(o) ? v.filter((x) => x !== o) : [...v, o]).join('、'); mark(); }; return c; });
    const mark = () => { const v = parts(); chips.forEach((c, i) => c.classList.toggle('on', v.includes(opts[i]))); };
    inp.oninput = mark; mark();
    return h('div', { class: 'merow' }, h('label', {}, k), inp, ...(chips.length ? [h('div', { class: 'mechips' }, ...chips)] : []));
  });
  if (!S.me?.fields && S.me?.text) ins['補充'].value = S.me.text.slice(0, 100);
  /* 範例（她 12-19 給的真實玩家描述當第一個）：點一下把各格填好、色塊回到隨便，之後可以再改 */
  const presetRow = h('div', { class: 'merow mepreset' }, h('label', {}, '範例（點一下填好，可再改）'), h('div', { class: 'mechips' }, ...(m ? PRESETS_M : PRESETS_F).map(([name, f]) => {
    const b = h('button', { class: 'mechip' }, name);
    b.onclick = () => { for (const [k] of FIELDS) { ins[k].value = f[k] || ''; ins[k].dispatchEvent(new Event('input')); } for (const [k] of COLOR_PARTS) { pick[k] = ''; } colorRows.forEach((r) => r.querySelectorAll('button').forEach((x) => x.classList.toggle('on', !(x as HTMLElement).dataset.c))); };
    return b;
  })));
  /* 顏色色塊（她 12-19：玩家不會打很細，Q 版才會每張顏色不同）：預設「隨便」＝畫師挑一次、立繪和 Q 版都用同一份；點了色塊就照那個顏色 */
  const pick: Record<string, string> = {};
  const colorRows = COLOR_PARTS.map(([k]) => {
    pick[k] = COLORS.some(([n]) => n === old[k]) ? old[k] : '';
    const btns: HTMLElement[] = [];
    const mark = () => btns.forEach((b) => b.classList.toggle('on', (b.dataset.c || '') === pick[k]));
    btns.push(h('button', { class: 'mechip mecany', 'data-c': '' }, '隨便'));
    for (const [n, hex] of COLORS) btns.push(h('button', { class: 'medot', 'data-c': n, title: n, 'aria-label': n, style: 'background:' + hex }));
    btns.forEach((b) => { b.onclick = () => { pick[k] = b.dataset.c || ''; mark(); }; });
    mark();
    return h('div', { class: 'merow mecolor' }, h('label', {}, k), h('div', { class: 'mechips' }, ...btns));
  });
  const body = h('div', {}, h('p', {}, '每一格寫一點，或點下面的選項；空著的格子畫師會自己搭。先畫立繪，滿意了再畫 9 個 Q 版動作（Q 版只照外觀、衣服、配件，一律穿著衣服）。'), presetRow, ...colorRows, ...rows,
    h('p', { class: 'pr' }, free ? '第一次免費。' : '換上時用 1 匹萬能布料（手上 ' + cloth + ' 匹）；重畫不扣。'),
    h('p', { class: 'pr' }, '立繪可以畫得性感，但不露點，會用頭髮、布料、蒸氣之類自然遮住；Q 版一律穿衣服。不畫未成年、幼態、真人或強迫的內容。畫師休息時畫不了，可以先用內建的樣子，之後到衣櫃的裁縫台再設計。'));
  sheet('🧵 裁縫台・自己設計', body, [
    { text: '請畫師畫立繪', cls: 'main', onClick: () => {
      const fields: Record<string, string> = {}; for (const [k] of FIELDS) { const v = ins[k].value.trim(); if (v) fields[k] = v; }
      for (const [k] of COLOR_PARTS) if (pick[k]) fields[k] = pick[k];
      if (!Object.keys(fields).length) { toast('至少寫一格，或點一個選項'); return false; }
      const text = colorText(FIELDS.map(([k]) => k), fields);
      if (!free && cloth < 1) { toast('要 1 匹萬能布料（棉花或羊毛合成）'); return false; }
      run(async () => {
        const note = waiting('🧵 畫立繪中', '送去給畫師了…');
        const r = await post({ text, g: genderOf(S.look), model: model() });
        const w: Work = { text, fields, zh: r.zh || '', job: '', hero: '', cells: {}, free };
        await heroStep(w, r, note); heroSheet(g, w);
      });
      return true;
    } },
    { text: '關閉', cls: 'ghost' }]);
}

/* 裁縫台範例：[按鈕名, 各格內容] */
const PRESETS_F: [string, Record<string, string>][] = [
  ['奶茶色古著少女', { 外觀: '淺奶茶色長髮及腰、內卷瀏海、大眼睛、長睫毛', 身材: '纖細勻稱、胸不要太大', 衣服: '粉嫩淺色系古著風短袖上衣、短褲或短裙', 配件: '珍珠髮夾、金色手鍊、腰掛玉佩', 表情: '迷人親切的微笑' }],
  ['月白仙子', { 外觀: '銀白長髮、半紮髮、淡藍色眼睛', 身材: '高挑修長', 衣服: '月白色漢服長裙、淡藍腰帶、寬袖', 配件: '白玉髮簪', 表情: '溫柔' }],
  ['紅衣俠女', { 外觀: '黑色高馬尾、琥珀色眼睛', 身材: '勻稱', 衣服: '紅色短打上衣、黑色腰帶、黑色長褲、棕色長靴', 配件: '紅色髮帶', 表情: '自信' }]];
const PRESETS_M: [string, Record<string, string>][] = [
  ['白衣書生', { 外觀: '黑色長髮半紮、黑眼睛', 身材: '清瘦', 衣服: '白色書生袍、淡藍腰帶、黑布鞋', 配件: '摺扇、玉佩', 表情: '溫柔微笑' }],
  ['黑衣俠客', { 外觀: '黑短髮、琥珀色眼睛', 身材: '結實', 衣服: '黑色勁裝、紅色腰帶、黑色長靴', 配件: '斗笠', 表情: '自信' }],
  ['粗布農家郎', { 外觀: '棕色短髮、棕色眼睛', 身材: '壯碩', 衣服: '灰藍粗布短打、捲起袖子、棕色長褲、草鞋', 配件: '白色頭巾', 表情: '開朗大笑' }]];
/* 色塊：名字直接用中文顏色（伺服器照格子檢查有沒有照用），色票只是給人看的 */
const COLORS: [string, string][] = [['黑色', '#2b2b2b'], ['白色', '#ffffff'], ['銀色', '#c9ccd3'], ['棕色', '#7a4b2a'], ['金色', '#e3b23c'], ['紅色', '#d0342c'], ['粉色', '#f4a3c0'], ['橙色', '#f08a24'], ['綠色', '#3f9a4c'], ['藍色', '#3a6fd1'], ['紫色', '#8a55c4']];
/* [格子, 加進哪一格, 說法] */
const COLOR_PARTS: [string, string, string][] = [['髮色', '外觀', '頭髮'], ['眼睛顏色', '外觀', '眼睛'], ['上衣顏色', '衣服', '上衣'], ['下身顏色', '衣服', '裙子或褲子']];
/* 送給畫師的描述：點的顏色接到「外觀」「衣服」那格後面 */
export function colorText(keys: string[], fields: Record<string, string>): string {
  const add: Record<string, string[]> = {};
  for (const [k, to, what] of COLOR_PARTS) if (fields[k]) (add[to] = add[to] || []).push(fields[k] + what);
  return keys.map((k) => k + '：' + [fields[k] || '', ...(add[k] || [])].filter(Boolean).join('、')).join('；');
}

async function heroStep(w: Work, r: { ok: boolean }, note: (t: string) => void) {
  w.job = await until(r, note);
  w.hero = shrink(await fetchImg(w.job, 'hero'), 560, 818);
}
function heroSheet(g: Host, w: Work) {
  sheet('🧵 立繪畫好了', h('div', {}, h('p', {}, w.zh || Object.values(w.fields).join('、')), h('img', { src: w.hero, alt: '', class: 'heropic' }),
    h('p', { class: 'pr' }, '滿意就用這張的樣子畫 9 個 Q 版動作（約一兩分鐘）。')), [
    { text: '就這張，畫 Q 版', cls: 'main', onClick: () => { run(async () => {
      const note = waiting('🧵 畫 Q 版中', '9 個動作分 3 張畫…');
      const job = await until(await post({ job: w.job, step: 'set', model: model() }), note);
      w.job = job;
      for (const k of ['A', 'B', 'C'] as Strip[]) await stripInto(w, k, job);
      setSheet(g, w);
    }); } },
    { text: '重畫立繪', onClick: () => { run(async () => {
      const note = waiting('🧵 重畫立繪中', '送去給畫師了…');
      await heroStep(w, await post({ job: w.job, step: 'hero', model: model() }), note); heroSheet(g, w);
    }); } },
    { text: '不要了', cls: 'ghost', onClick: () => { toast('沒有扣布料'); } }]);
}
/* 把一張三格圖切好、去背，放進對應的格子；only 有給就只換那一格 */
async function stripInto(w: Work, k: Strip, job: string, only?: string, again = true) {
  const cols = split3(await fetchImg(job, k));
  /* 12-19 正式版實測：畫師偶爾只畫兩格（澆水和捕蟲擠成一格），切出來會有一格沒有人。找不到分隔線就自動重畫這張一次 */
  if (lastLines < 2 && again) { const j2 = await until(await post({ job: w.job, step: k, model: model() }), () => {}); w.job = j2; return stripInto(w, k, j2, only, false); }
  const parts = cols.map((c) => cutWhite(c));
  /* 縮到遊戲用的大小：以走路圖的高度為準，其他姿勢照同一個比例（拿竿子的會比較高、蹲下的比較矮） */
  const base = (k === 'A' && (!only || only === 'walk') ? parts[0].ch : w.cells.walk?.ch) || parts[0].ch;
  STRIPS[k].forEach((p, i) => {
    if (only && only !== p) return;
    const c = parts[i].c, oh = Math.round(OUT_H * Math.min(1.8, Math.max(0.5, c.height / base))), o = document.createElement('canvas');
    o.height = oh; o.width = Math.max(1, Math.round(c.width * oh / c.height));
    o.getContext('2d')!.drawImage(c, 0, 0, o.width, o.height);
    w.cells[p] = { url: o.toDataURL('image/webp', 0.85), ch: c.height };
  });
}
function setSheet(g: Host, w: Work) {
  const S = g.S, poses = Object.keys(POSE_ZH);
  const grid = h('div', { class: 'megrid' }, ...poses.map((p) => h('div', { class: 'mecell' },
    /* 走路、側面釣魚照遊戲裡往右走的樣子給她看（畫師畫朝左，face 沒寫就翻過來）；畫反了可以在這裡翻面 */
    h('img', { src: w.cells[p]?.url || '', alt: POSE_ZH[p], style: (p === 'walk' || p === 'fish') && w.face !== 'R' ? 'transform:scaleX(-1)' : '' }), h('span', {}, POSE_ZH[p]),
    ...(p === 'walk' ? [on(h('button', { class: 'flip' }, '↔ 翻面'), () => { w.face = w.face === 'R' ? 'L' : 'R'; closeSheet(); setTimeout(() => setSheet(g, w), 0); })] : []),
    on(h('button', { class: 'redo' }, '🔄 重畫'), () => {
      if (busy) { toast('畫師還在畫上一格'); return; }
      closeSheet();
      const k = (Object.keys(STRIPS) as Strip[]).find((s) => STRIPS[s].includes(p))!;
      run(async () => {
        const note = waiting('🧵 重畫「' + POSE_ZH[p] + '」', '送去給畫師了…');
        const job = await until(await post({ job: w.job, step: k, model: model() }), note);
        w.job = job; await stripInto(w, k, job, p); setSheet(g, w);
      });
    }))));
  sheet('🧵 Q 版畫好了', h('div', {}, h('img', { src: w.hero, alt: '', class: 'heropic mesmall' }), grid,
    h('p', { class: 'pr' }, '哪一格不喜歡就按那一格的重畫（只換那一格）。走路應該要臉朝右，反了就按「↔ 翻面」。' + (w.free ? '這次免費。' : '換上時用 1 匹萬能布料。'))), [
    { text: '換上', cls: 'main', onClick: () => {
      if (!w.free && (S.bag.cloth || 0) < 1) { toast('要 1 匹萬能布料（棉花或羊毛合成）'); return false; }
      if (!w.free) S.bag.cloth = Math.max(0, (S.bag.cloth || 0) - 1);
      const ps: Record<string, string> = {}; for (const p of poses) if (w.cells[p]?.url) ps[p] = w.cells[p].url;
      S.me = { text: w.text, fields: w.fields, tags: jobTags(w.job), zh: w.zh, hero: w.hero, chibi: ps.walk, poses: ps, on: true, made: (S.me?.made || 0) + 1, face: w.face }; g.save(); toast('換上新外觀了！');
      return true;
    } },
    { text: '不要了', cls: 'ghost', onClick: () => { toast('沒有扣布料'); } }]);
}
/* 工作號碼前半是畫師用的標籤（簽過名、讀得到），記下來給「畫這一幕」用 */
function jobTags(job: string) {
  try { const o = JSON.parse(decodeURIComponent(escape(atob(job.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))))); return { look: String(o.look || ''), outfit: String(o.outfit || ''), body: String(o.body || '') }; } catch { return undefined; }
}

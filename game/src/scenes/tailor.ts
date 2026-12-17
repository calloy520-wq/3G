import { isMale } from '../core/gender';
/* 裁縫台・自己設計（她 12-17：跟舊版一樣打字 → AI 轉提示詞 → 她電腦當場畫立繪＋Q 版）。
   伺服器在 scripts/draw.mjs；電腦沒開就說畫師休息中，外觀維持原樣。第一次免費，之後每次 1 匹萬能布料（畫好才扣）。
   成人模式打開時立繪可以畫成人內容；Q 版一律穿衣服；不畫未成年／幼態、強迫、真人（伺服器擋）。 */
import type { GameState } from '../core/state';
import { genderOf } from '../data/looks';
import { adultOn } from './extra';
import { closeSheet, h, sheet, toast } from '../ui/ui';

interface Host { S: GameState; save(): Promise<void> | void; }
let busy = false;

/* 去背：從四邊往內把接近背景色、連在一起的像素變透明，再裁掉空白、縮小 */
function cutWhite(im: HTMLImageElement, outH: number): string {
  const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d')!; x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, W, H), p = d.data, seen = new Uint8Array(W * H), st: number[] = [];
  /* 背景色看四個角（應該是白底，偶爾畫成灰底也能去） */
  const cs = [0, W - 1, (H - 1) * W, H * W - 1], bg = [0, 1, 2].map((k) => cs.reduce((t, i) => t + p[i * 4 + k], 0) / 4);
  const white = (i: number) => Math.abs(p[i * 4] - bg[0]) + Math.abs(p[i * 4 + 1] - bg[1]) + Math.abs(p[i * 4 + 2] - bg[2]) < 60;
  for (let i = 0; i < W; i++) st.push(i, (H - 1) * W + i);
  for (let j = 0; j < H; j++) st.push(j * W, j * W + W - 1);
  while (st.length) {
    const i = st.pop()!; if (seen[i] || !white(i)) continue; seen[i] = 1; p[i * 4 + 3] = 0;
    const xx = i % W, yy = (i / W) | 0;
    if (xx > 0) st.push(i - 1); if (xx < W - 1) st.push(i + 1); if (yy > 0) st.push(i - W); if (yy < H - 1) st.push(i + W);
  }
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (p[(j * W + i) * 4 + 3] > 10) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  x.putImageData(d, 0, 0);
  if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, o = document.createElement('canvas'); o.height = outH; o.width = Math.round(cw * outH / ch);
  o.getContext('2d')!.drawImage(c, x0, y0, cw, ch, 0, 0, o.width, o.height);
  return o.toDataURL('image/webp', 0.85);
}
function shrink(im: HTMLImageElement, w: number, hh: number): string {
  const c = document.createElement('canvas'); c.width = w; c.height = hh;
  const x = c.getContext('2d')!, s = Math.max(w / im.naturalWidth, hh / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh); x.drawImage(im, (w - dw) / 2, 0, dw, dh);
  return c.toDataURL('image/webp', 0.82);
}
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function tailor(g: Host) {
  const S = g.S, free = !S.me?.made, cloth = S.bag.cloth || 0;
  const ta = h('textarea', { maxlength: '120', rows: '4', placeholder: isMale() ? '例如：黑色短髮束成小馬尾、琥珀色眼睛，穿深藍色俠客勁裝，腰繫紅色腰帶' : '例如：及腰的淡金色長髮、紅色眼睛，穿月白色長裙，繡著藍色蝴蝶' }) as HTMLTextAreaElement;
  if (S.me?.text) ta.value = S.me.text;
  const msg = h('p', { class: 'pr' }, free ? '第一次免費。' : '每畫一次用 1 匹萬能布料（手上 ' + cloth + ' 匹，畫好才扣）。');
  const body = h('div', {}, h('p', {}, '用中文寫妳想要的長相和穿著，畫師會照著畫出妳的立繪和 Q 版（約半分鐘到一分鐘）。'), ta, msg,
    h('p', { class: 'pr' }, (adultOn() ? '成人模式開著：立繪可以畫成人內容，Q 版一律穿衣服。' : '全年齡模式。') + '不畫未成年、幼態、真人或強迫的內容。畫師休息時畫不了，可以先用內建的樣子，之後到衣櫃的裁縫台再設計。'));
  sheet('🧵 裁縫台・自己設計', body, [
    { text: busy ? '畫畫中…' : '請畫師畫', cls: 'main', onClick: () => {
      if (busy) { toast('還在畫上一張'); return false; }
      const text = ta.value.trim(); if (!text) { toast('先寫一點描述吧'); return false; }
      if (!free && cloth < 1) { toast('要 1 匹萬能布料（棉花或羊毛合成）'); return false; }
      draw(g, text, free); return true;
    } },
    { text: '關閉', cls: 'ghost' }]);
}

async function draw(g: Host, text: string, free: boolean) {
  const S = g.S; busy = true; toast('送去給畫師了…');
  const fail = (t: string) => { busy = false; sheet('🧵 沒畫成', t, [{ text: '好' }]); };
  try {
    let r = await (await fetch('./api/draw', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, g: genderOf(S.look), adult: adultOn() }) })).json();
    if (!r.ok) return fail(r.why || '畫師那邊連不上，等一下再試');
    if (r.state === 'waking') toast('畫師剛起床，等一下喔…');
    const t0 = Date.now();
    while (r.ok && r.state !== 'done') {
      if (Date.now() - t0 > 5 * 60e3) return fail('畫太久了，畫師可能在忙別的，等一下再試');
      await wait(3000);
      r = await (await fetch('./api/draw?job=' + encodeURIComponent(r.job))).json();
    }
    if (!r.ok) return fail(r.why || '畫師那邊連不上，等一下再試');
    const [a, c] = await Promise.all(['hero', 'chibi'].map(async (k) => {
      const b = await (await fetch('./api/draw/img?k=' + k + '&job=' + encodeURIComponent(r.job))).blob(); const u = URL.createObjectURL(b);
      try { return await load(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
    }));
    const hero = shrink(a, 560, 818), chibi = cutWhite(c, 300);
    busy = false;
    const pv = h('div', { class: 'mepv' }, h('img', { src: hero, alt: '', class: 'heropic' }), h('img', { src: chibi, alt: '', class: 'mechibi' }));
    sheet('🧵 畫好了！', h('div', {}, h('p', {}, '「' + text + '」'), pv), [
      { text: '換上', cls: 'main', onClick: () => {
        if (!free) S.bag.cloth = Math.max(0, (S.bag.cloth || 0) - 1);
        S.me = { text, hero, chibi, on: true, made: (S.me?.made || 0) + 1 }; g.save(); toast('換上新外觀了！');
      } },
      { text: '不要這張', cls: 'ghost', onClick: () => { toast('沒有扣布料'); } }]);
  } catch (e) {
    console.warn('tailor', e);
    fail('畫師那邊連不上（可能是電腦沒開，或這個網址沒有畫師），外觀維持原樣。');
  }
}
export const closeTailor = closeSheet;

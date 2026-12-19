/* 小工具：提示泡泡、底部彈出面板（文字一律經過 gx：男主角時換稱呼） */
import { gx } from '../core/gender';
import { sfx } from '../audio';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function toast(text: string, ms = 2200) {
  const box = $('toasts'), el = document.createElement('div');
  el.className = 'toast'; el.textContent = gx(text); box.appendChild(el);
  while (box.children.length > 3) box.firstChild!.remove();
  setTimeout(() => el.remove(), ms);
}

export interface SheetBtn { text: string; cls?: string; onClick?: () => void | boolean; }
let onClose: (() => void) | null = null;
/* 按鈕常常「關掉面板 → 下一刻開新的」：關的時候畫面先留 80 毫秒（點不到），
   這期間又打開就無縫換內容，不會閃一下；同一個面板重開時捲動位置不跳回最上面 */
let lastTitle = '', holdTimer = 0;

export function sheet(title: string, body: string | HTMLElement, btns: SheetBtn[] = [{ text: '好' }], closed?: () => void) {
  const s = $('sheet'), card = s.querySelector('.card') as HTMLElement;
  const shown = !s.hidden || s.classList.contains('hold');
  const keep = shown && title === lastTitle ? card.scrollTop : 0;
  s.querySelector('h2')!.textContent = gx(title);
  const b = s.querySelector('.body') as HTMLElement;
  b.innerHTML = ''; if (typeof body === 'string') b.textContent = gx(body); else b.appendChild(body);
  const bb = s.querySelector('.btns') as HTMLElement; bb.innerHTML = '';
  for (const x of btns) {
    const el = document.createElement('button'); el.textContent = gx(x.text); if (x.cls) el.className = x.cls;
    el.onclick = () => { if (x.onClick && x.onClick() === false) return; closeSheet(); };
    bb.appendChild(el);
  }
  onClose = closed || null;
  clearTimeout(holdTimer); s.classList.remove('hold');
  s.hidden = false; lastTitle = title;
  card.scrollTop = keep;
}
export function closeSheet() {
  const s = $('sheet'); if (s.hidden) return;
  s.hidden = true;
  s.classList.add('hold'); clearTimeout(holdTimer); holdTimer = window.setTimeout(() => s.classList.remove('hold'), 80);
  const f = onClose; onClose = null; f?.();
}
export const sheetOpen = () => !$('sheet').hidden;

export function h(tag: string, attrs: Record<string, string> = {}, ...kids: (Node | string)[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') el.className = v; else el.setAttribute(k, k === 'placeholder' || k === 'title' ? gx(v) : v); }
  for (const k of kids) el.append(typeof k === 'string' ? gx(k) : k);
  return el;
}

/* 升級、大魚之類的好消息：金色、停久一點 */
/* 同一句 6 秒內只跳一次（技能升級：動作那邊自己跳、畫面排隊那邊也會跳） */
const recent = new Map<string, number>();
export function banner(text: string) {
  const now = Date.now(); if ((recent.get(text) || 0) > now - 6000) return; recent.set(text, now);
  sfx('fanfare');
  const box = $('toasts'), el = document.createElement('div');
  el.className = 'toast gold'; el.textContent = gx(text); box.appendChild(el);
  while (box.children.length > 3) box.firstChild!.remove();
  setTimeout(() => el.remove(), 4200);
}

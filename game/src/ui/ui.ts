/* 小工具：提示泡泡、底部彈出面板 */
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function toast(text: string, ms = 2200) {
  const box = $('toasts'), el = document.createElement('div');
  el.className = 'toast'; el.textContent = text; box.appendChild(el);
  while (box.children.length > 3) box.firstChild!.remove();
  setTimeout(() => el.remove(), ms);
}

export interface SheetBtn { text: string; cls?: string; onClick?: () => void | boolean; }
let onClose: (() => void) | null = null;

export function sheet(title: string, body: string | HTMLElement, btns: SheetBtn[] = [{ text: '好' }], closed?: () => void) {
  const s = $('sheet');
  s.querySelector('h2')!.textContent = title;
  const b = s.querySelector('.body') as HTMLElement;
  b.innerHTML = ''; if (typeof body === 'string') b.textContent = body; else b.appendChild(body);
  const bb = s.querySelector('.btns') as HTMLElement; bb.innerHTML = '';
  for (const x of btns) {
    const el = document.createElement('button'); el.textContent = x.text; if (x.cls) el.className = x.cls;
    el.onclick = () => { if (x.onClick && x.onClick() === false) return; closeSheet(); };
    bb.appendChild(el);
  }
  onClose = closed || null;
  s.hidden = false;
}
export function closeSheet() {
  const s = $('sheet'); if (s.hidden) return;
  s.hidden = true; const f = onClose; onClose = null; f?.();
}
export const sheetOpen = () => !$('sheet').hidden;

export function h(tag: string, attrs: Record<string, string> = {}, ...kids: (Node | string)[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') el.className = v; else el.setAttribute(k, v); }
  for (const k of kids) el.append(k);
  return el;
}

/* 升級、大魚之類的好消息：金色、停久一點 */
export function banner(text: string) {
  const box = $('toasts'), el = document.createElement('div');
  el.className = 'toast gold'; el.textContent = text; box.appendChild(el);
  while (box.children.length > 3) box.firstChild!.remove();
  setTimeout(() => el.remove(), 4200);
}

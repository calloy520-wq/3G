/* 對話框：立繪＋名字＋一句話，點一下換下一句；選擇題用按鈕。 */
export interface Said { name: string; img: string | null; t: string; id?: string; }
import { gx } from '../core/gender';
import { invState } from '../core/invite';
const $ = (id: string) => document.getElementById(id)!;
let busy = false;
export const talking = () => busy;
/* 「📷 畫這一幕」：記住最近幾句（含誰說的），按相機時交給 onSnap */
const recent: Said[] = [];
let onSnap: ((lines: Said[]) => void) | null = null;
export function setSnap(f: (lines: Said[]) => void) { onSnap = f; }
export const recentLines = () => recent.slice();
function snapBtn() {
  const box = $('talk').querySelector('.box') as HTMLElement;
  let b = box.querySelector('.snap') as HTMLButtonElement | null;
  if (!b) { b = document.createElement('button'); b.className = 'snap'; b.textContent = '📷'; b.title = '畫這一幕'; box.appendChild(b); }
  b.onclick = (e) => { e.stopPropagation(); onSnap?.(recent.slice()); };
  b.hidden = !onSnap || invState() === false;   /* 伺服器說沒有邀請碼：相機不出現 */
}

function show(s: Said) {
  const box = $('talk'), por = box.querySelector('.por') as HTMLImageElement;
  box.hidden = false;
  if (s.img) { por.src = s.img; por.hidden = false; } else por.hidden = true;
  (box.querySelector('.nm') as HTMLElement).textContent = s.name;
  (box.querySelector('.nm') as HTMLElement).hidden = !s.name;
  (box.querySelector('.tx') as HTMLElement).textContent = gx(s.t);
  (box.querySelector('.opts') as HTMLElement).innerHTML = '';
  recent.push({ ...s, t: gx(s.t) }); if (recent.length > 8) recent.shift();
  snapBtn();
}
function hide() { $('talk').hidden = true; busy = false; }

export function play(lines: Said[], done?: () => void) {
  if (!lines.length) { done?.(); return; }
  busy = true; let i = 0;
  for (const u of new Set(lines.map((l) => l.img).filter(Boolean))) new Image().src = u!;   /* 先載好這段要換的表情，換圖不會空白一下 */
  show(lines[0]);
  const box = $('talk');
  box.onclick = () => {
    if ((box.querySelector('.opts') as HTMLElement).children.length) return;
    i++;
    if (i < lines.length) show(lines[i]);
    else { box.onclick = null; hide(); done?.(); }
  };
}

/* 最後一句話停在畫面上，下面出按鈕 */
export function ask(prompt: Said, opts: string[], pick: (i: number) => void) {
  busy = true; show(prompt);
  const box = $('talk'), o = box.querySelector('.opts') as HTMLElement;
  box.onclick = null;
  opts.forEach((t, i) => {
    const b = document.createElement('button'); b.textContent = gx(t);
    b.onclick = (e) => { e.stopPropagation(); hide(); pick(i); };
    o.appendChild(b);
  });
}

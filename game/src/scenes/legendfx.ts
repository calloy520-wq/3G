/* 傳說登場特效（她 12-18「傳說特效應該很酷炫的吧？」）：
   上鉤時畫面震動＋拉竿條變金色；拉到／抓到時全螢幕暗下來、金光旋轉放射、神獸大大地登場、名字蓋章、寶物飛進背簍。點一下或 5 秒後收起 */
import { itemIcon } from '../data/items';
import { ASSET_BASE } from '../render/images';

const ICON: Record<string, string> = { leg_dragon: '🐉', leg_whale: '🐋', leg_turtle: '🐢', bug_goldcicada: '✨', bug_lovers: '🦋', leg_carp: '🐟', bug_general: '🦗', bug_frost: '🦋' };
/* 12-19 她：冰魄鳳蝶的 🦋 是橘色的、跟「冰藍色」對不上 → 換成 Gemini 畫的冰藍鳳蝶透明圖（有圖就用圖、沒有就用 emoji） */
const ART: Record<string, string> = { bug_frost: 'fx/bug_frost.webp' };
const TINT: Record<string, string> = { leg_dragon: '#4fd1a5', leg_whale: '#5aa9e6', leg_turtle: '#9fbf6a', bug_goldcicada: '#ffd34d', bug_lovers: '#f39ac7', leg_carp: '#ffb43a', bug_general: '#e0a040', bug_frost: '#9fe0ff' };
export function shake() {
  const c = document.getElementById('cv') || document.body;
  c.classList.remove('lshake'); void c.offsetWidth; c.classList.add('lshake');
  setTimeout(() => c.classList.remove('lshake'), 900);
}
export function legendFx(k: string, name: string, drop: string, text: string, done?: () => void) {
  document.getElementById('lfx')?.remove();
  const d = document.createElement('div'); d.id = 'lfx'; d.style.setProperty('--tint', TINT[k] || '#ffd34d');
  const ip = itemIcon(drop);
  d.innerHTML = '<div class="rays"></div><div class="flash"></div><div class="beast"></div><div class="stamp"><small>傳 說</small><b></b></div><p class="say"></p><div class="drop"></div><div class="tap">點一下繼續</div>';
  const bst = d.querySelector('.beast') as HTMLElement;
  if (ART[k]) { const im = new Image(); im.src = ASSET_BASE + ART[k]; im.alt = name; bst.classList.add('art'); bst.append(im); } else bst.textContent = ICON[k] || '🌟';
  (d.querySelector('.stamp b') as HTMLElement).textContent = name;
  (d.querySelector('.say') as HTMLElement).textContent = text;
  const dr = d.querySelector('.drop') as HTMLElement;
  if (ip) { const im = new Image(); im.src = ASSET_BASE + ip; dr.append(im); } else dr.textContent = '🎁';
  /* 金色小光點 */
  for (let i = 0; i < 26; i++) { const s = document.createElement('i'); s.className = 'spark'; s.style.left = Math.random() * 100 + '%'; s.style.animationDelay = (Math.random() * 2.5).toFixed(2) + 's'; s.style.animationDuration = (2 + Math.random() * 2).toFixed(2) + 's'; d.append(s); }
  let closed = false;
  const close = () => { if (closed) return; closed = true; d.classList.add('out'); setTimeout(() => { d.remove(); done?.(); }, 450); };
  d.addEventListener('pointerdown', () => { if (d.classList.contains('ready')) close(); });
  setTimeout(() => d.classList.add('ready'), 1200);
  setTimeout(close, 6500);
  document.body.append(d);
  shake();
}

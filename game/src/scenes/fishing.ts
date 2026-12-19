import type { FishDef, Water } from '../data/nature';
import { autoCatch, handFish, landFish, legendDone, pickFish } from '../core/craft';
import { handIds } from './hand';
import { CAST } from '../data/cast';
const handNames = (S: GameState) => handIds(S).map((id) => CAST.find((c) => c.id === id)?.name || '');
/* 釣到了：牽著手的人可能也釣到一條，接在訊息後面 */
function landed(S: GameState, fish: FishDef, auto: boolean, water: Water) {
  const r = landFish(S, fish, auto), extra = handFish(S, handNames(S), water);
  return { done: true as const, k: r.legend ? r.legend.drop : fish.k, duck: !!fish.duck, ...r, msg: r.msg + (extra ? '　🤝 ' + extra + '！' : '') };
}
import { skillLv } from '../core/skills';
import { toolLv } from '../core/farm';
import type { GameState } from '../core/state';
import { toast } from '../ui/ui';
import { lakeFrozen } from '../core/seasons';
import { shake } from './legendfx';
import { sfx } from '../audio';

/* 釣魚：拋竿 → 等上鉤 → 自動（預設）或手動拉竿（按住讓綠框往右、放開往左，蓋住魚就累積） */
interface Fishing { phase: 'wait' | 'bite' | 'reel'; auto: boolean; t: number; x: number; y: number; water: Water; fish: FishDef | null; pos: number; target: number; tt: number; zone: number; prog: number; }
let F: Fishing | null = null, hold = false;
/* 她 12-18：「釣到龍王應該不會跑走吧？不想要太多挫敗感」→ 傳說上鉤就一定拉得上來：手動拉照樣有演出，但進度不會掉光、放著也會慢慢拉近；
   中途走開或收竿的話，下次在同一片水域拋竿牠會再上鉤（還沒拿到就不算今年的次數） */
let pendingBoss: { k: string; water: Water; fish: FishDef } | null = null;
export const fishing = () => F;
export const autoFish = () => { try { return localStorage.getItem('farm_autofish') !== '0'; } catch { return true; } };
export function setAutoFish(on: boolean) { try { localStorage.setItem('farm_autofish', on ? '1' : '0'); } catch { /* 無痕模式存不了就算了 */ } }
/* 連續釣魚（她 12-19「一直重複釣魚，可以切換一直釣還是每次釣一次」）：開著的話釣完會自己在同一個地方再拋竿，點畫面、走開、沒體力或傳說上鉤就停。存在這台裝置 */
export const fishLoop = () => { try { return localStorage.getItem('farm_fishloop') === '1'; } catch { return false; } };
export function setFishLoop(on: boolean) { try { localStorage.setItem('farm_fishloop', on ? '1' : '0'); } catch { /* 無痕模式存不了就算了 */ } }
const $ = (id: string) => document.getElementById(id) as HTMLElement;

const WATER_NAME: Record<Water, string> = { river: '河裡', lake: '後山潭裡', sea: '海裡', cave: '地下暗河裡' };
export const waterOfMap = (map: string): Water => (map === 'beach' ? 'sea' : map === 'hill' ? 'lake' : map === 'mine' ? 'cave' : 'river');
export function startFishing(S: GameState, x: number, y: number, water: Water, again = false) {
  const auto = autoFish();
  F = { phase: 'wait', auto, t: auto ? Math.max(1.5, 3.5 - skillLv(S, 'fish') * 0.2) : 1.2 + Math.random() * 2.3, x, y, water, fish: null, pos: 0.5, target: 0.5, tt: 0, zone: 0.3, prog: 0.4 };
  if (again) { toast('🎣 再拋一竿……（點畫面就停）', 1500); return; }
  if (water === 'lake' && lakeFrozen(S.day, y)) toast(auto ? '⛏ 鑿開冰洞，往冰下放線……🎣 自動冰釣中' : '⛏ 鑿開冰洞，往冰下放線……冰下的魚上鉤後按住拉竿條，綠框往右；放開往左');
  else toast(auto ? '往' + WATER_NAME[water] + '拋竿……🎣 自動釣魚中' : '往' + WATER_NAME[water] + '拋竿……等魚上鉤。上鉤後按住拉竿條，綠框往右；放開往左');
}
let endedAt = 0;
export function cancelFishing() { if (F) endedAt = performance.now(); F = null; $('reel').hidden = true; $('reel').classList.remove('boss'); }
/* 拉竿條剛收起來時，手指還在按：這一下不算點地圖（以前會蓋掉「釣到了」變成「走不過去」） */
export const justFished = () => performance.now() - endedAt < 600;
function zoneW(S: GameState) { const df = F?.fish?.diff ?? 1; return Math.max(0.09, 0.21 - 0.055 * df) + skillLv(S, 'fish') * 0.006 + (Math.max(1, toolLv(S, 'rod')) - 1) * 0.02; }
let wired = false;
function wire() {
  if (wired) return; wired = true;
  const r = $('reel');
  r.addEventListener('pointerdown', (e) => { hold = true; e.preventDefault(); });
  addEventListener('pointerup', () => { hold = false; });
  addEventListener('pointercancel', () => { hold = false; });
}
/* 每幀推進；釣到或跑掉時回傳結果 */
export function stepFishing(S: GameState, dt: number): { done: true; k: string; msg: string; big: boolean; banner: string | null; duck: boolean; legend?: { k: string; name: string; drop: string; got: string } } | { done: true; lost: string } | null {
  if (!F) return null;
  if (F.phase === 'wait') { F.t -= dt; if (F.t <= 0) { F.phase = 'bite'; F.t = F.auto ? 0.4 : 0.8; F.fish = pendingBoss && pendingBoss.water === F.water && !legendDone(S, pendingBoss.k) ? pendingBoss.fish : pickFish(S, F.water, !F.auto); if (F.fish.boss) pendingBoss = { k: F.fish.k, water: F.water, fish: F.fish }; sfx(F.fish.boss ? 'bigbite' : 'bite'); toast(F.fish.boss ? '‼ 竿子差點被扯斷——有個大傢伙上鉤了！' : '魚上鉤了！'); if (F.fish.boss) shake(); } return null; }
  if (F.phase === 'bite') {
    F.t -= dt; if (F.t > 0) return null;
    if (F.auto && F.fish?.boss) { F.auto = false; toast('🎣 自動拉不動！換妳親手拉——按住綠框往右、放開往左', 4000); }   /* 她 12-18：神獸上鉤自動切手動 */
    if (F.auto) {
      const fish = F.fish!, water = F.water, ok = autoCatch(S, fish); F = null;
      if (!ok) {   /* 牽著手的人 30% 幫妳一把拉住 */
        const nm = handNames(S)[0];
        if (nm && Math.random() < 0.3) { const r = landed(S, fish, true, water); return { ...r, msg: '🤝 ' + nm + '一把幫妳拉住了！' + r.msg }; }
        return { done: true, lost: '魚跑掉了……（等級越高越不容易跑）' };
      }
      return landed(S, fish, true, water);
    }
    F.phase = 'reel'; wire(); $('reel').hidden = false; $('reel').classList.toggle('boss', !!F.fish?.boss);   /* 神獸：金色拉竿條 */
  }
  const d = Math.pow(F.fish!.diff, 1.3);
  F.tt -= dt; if (F.tt <= 0) { F.target = 0.08 + Math.random() * 0.84; F.tt = (0.7 + Math.random() * 1.1) / d; }
  F.pos += (F.target - F.pos) * Math.min(1, dt * 1.3 * d);
  F.zone = Math.max(0, Math.min(1, F.zone + (hold ? 0.85 : -0.7) * dt));
  const zw = zoneW(S);
  if (Math.abs(F.zone - F.pos) < zw) F.prog += dt * 0.42 * (1 + skillLv(S, 'fish') * 0.04); else F.prog -= dt * (0.08 + 0.07 * F.fish!.diff) * (toolLv(S, 'rod') >= 4 ? 0.5 : 1);   /* 玉竿手動拉也掉得慢一半 */
  if (F.fish!.boss) F.prog = Math.max(0.2, F.prog + dt * 0.03);   /* 傳說不會跑：最低留兩成，放著也慢慢拉近（約半分鐘） */
  const r = $('reel');
  (r.querySelector('.tip') as HTMLElement).textContent = hold ? '按住：綠框往右 →' : '放開：綠框往左 ←（綠框蓋住魚就會累積）';
  const z = r.querySelector('.zone') as HTMLElement; z.style.left = Math.max(0, F.zone - zw) * 100 + '%'; z.style.width = (Math.min(1, F.zone + zw) - Math.max(0, F.zone - zw)) * 100 + '%';
  (r.querySelector('.fish') as HTMLElement).style.left = F.pos * 100 + '%';
  const p = r.querySelector('.prog i') as HTMLElement; p.style.width = Math.max(0, Math.min(1, F.prog)) * 100 + '%';
  p.style.background = F.prog > 0.66 ? '#4f9a3e' : F.prog > 0.33 ? '#c9973b' : '#a8342a';
  if (F.prog >= 1) { const fish = F.fish!, water = F.water; if (fish.boss) pendingBoss = null; cancelFishing(); return landed(S, fish, false, water); }
  if (F.prog <= 0) { cancelFishing(); return { done: true, lost: '魚跑掉了……' }; }
  return null;
}

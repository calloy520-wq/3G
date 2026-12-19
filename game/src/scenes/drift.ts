/* 後山「四季飄飄」：倒數 20 秒點泡泡（規則在 core/drift.ts） */
import { sfx } from '../audio';
import { dateText, seasonOf } from '../core/calendar';
import { DRIFT_COIN, DRIFT_EPIC_COIN, DRIFT_GAP, DRIFT_ICON, DRIFT_SEC, DRIFT_THEME, driftNext, driftPop, driftReady, driftStart, epicSpec, pickTier, TIER_NAME, type Tier } from '../core/drift';
import type { GameState } from '../core/state';
import { EMOJI, GOODS } from '../data/goods';
import { SPECIMENS } from '../data/nature';
import { h, sheet } from '../ui/ui';

const TITLE = '🍃 四季飄飄';
const STYLE: Record<Tier, { size: number; speed: number; ring: string; glow: string }> = {
  common: { size: 54, speed: 62, ring: 'rgba(255,255,255,.85)', glow: 'rgba(170,215,255,.35)' },
  rare: { size: 50, speed: 85, ring: '#7fd3ff', glow: 'rgba(90,180,255,.55)' },
  epic: { size: 42, speed: 135, ring: '#ffd34d', glow: 'rgba(255,200,40,.8)' }
};
const BG = ['linear-gradient(#fde4ef,#e9f6e1)', 'linear-gradient(#1d2a4a,#2f4a3a)', 'linear-gradient(#fbe3c2,#e8b98a)', 'linear-gradient(#dfeaf5,#f7fbff)'];

/* 點後山入口旁的牌子 */
export function driftSign(S: GameState, after: () => void) {
  const s = seasonOf(S.day), specs = SPECIMENS[s].map((x) => (EMOJI[x.k] || '') + GOODS[x.k].name).join('、'), ep = GOODS[epicSpec(s)].name;
  const rules = h('ul', { style: 'padding-left:18px;margin:4px 0' }, ...[
    '山坡上的風會把' + DRIFT_THEME[s] + '吹成一顆顆小泡泡，' + DRIFT_SEC + ' 秒內點破就是妳的。',
    '普通泡泡：' + DRIFT_COIN + ' 文。',
    '💠 稀有泡泡（藍光、飄得快）：這季的標本一樣（' + specs + '）。',
    '🌟 珍稀泡泡（金光、又小又快）：' + ep + '＋' + DRIFT_EPIC_COIN + ' 文。',
    '不花體力。玩過要等 ' + DRIFT_GAP + ' 天風才會再起，沒來玩也沒關係。'
  ].map((t) => h('li', {}, t)));
  if (!driftReady(S)) {
    sheet(TITLE, h('div', {}, h('p', {}, '🍃 今天山坡上很平靜……下次起風：' + dateText(driftNext(S)) + '。'), rules), [{ text: '好', cls: 'ghost' }]);
    return;
  }
  sheet(TITLE, h('div', {}, h('p', {}, '🍃 山坡上起風了！' + DRIFT_ICON[s] + ' 一顆顆泡泡正往上飄。'), rules),
    [{ text: '開始！', cls: 'main', onClick: () => { setTimeout(() => play(S, after), 0); } }, { text: '先不要', cls: 'ghost' }]);
}

function play(S: GameState, after: () => void) {
  if (!driftStart(S)) return;
  const s = seasonOf(S.day);
  const clock = h('b', {}, String(DRIFT_SEC)), score = h('span', {}, '');
  const field = h('div', { style: 'position:relative;height:340px;overflow:hidden;border-radius:12px;touch-action:manipulation;user-select:none;background:' + BG[s] }) as HTMLElement;
  const got = { common: 0, rare: 0, epic: 0 }, items: Record<string, number> = {};
  let money = 0;
  const showScore = () => { score.textContent = '　💰 ' + money + ' 文' + (got.rare + got.epic ? '・💠 ' + got.rare + '・🌟 ' + got.epic : ''); };
  sheet(TITLE, h('div', {}, h('h3', {}, DRIFT_ICON[s] + ' 剩 ', clock, ' 秒', score), field), [{ text: '不玩了', cls: 'ghost' }], () => { stop = true; after(); });
  type B = { el: HTMLElement; x: number; y: number; t: Tier; ph: number; sp: number };
  const list: B[] = [];
  let stop = false, last = performance.now(), spawnAt = 0;
  const t0 = last;
  const spawn = () => {
    const t = pickTier(Math.random()), st = STYLE[t], W = field.clientWidth || 320;
    const el = h('div', { style: 'position:absolute;left:0;top:0;width:' + st.size + 'px;height:' + st.size + 'px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:' + Math.round(st.size * 0.48) + 'px;cursor:pointer;' +
      'background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.95) 0 9%,rgba(255,255,255,.18) 22%,' + st.glow + ' 75%);border:2px solid ' + st.ring + ';box-shadow:0 0 ' + (t === 'common' ? 4 : 14) + 'px ' + st.glow }, t === 'epic' ? '🌟' : DRIFT_ICON[s]) as HTMLElement;
    const b: B = { el, x: Math.random() * (W - st.size), y: field.clientHeight || 340, t, ph: Math.random() * 6.28, sp: st.speed * (0.85 + Math.random() * 0.3) };
    el.onpointerdown = (e) => {
      e.preventDefault(); if (stop || !el.isConnected) return;
      const msg = driftPop(S, t);
      if (t === 'common') money += DRIFT_COIN; else { const k = msg.split('＋')[0]; items[k] = (items[k] || 0) + 1; if (t === 'epic') money += DRIFT_EPIC_COIN; }
      got[t]++; showScore(); sfx(t === 'common' ? 'pick' : t === 'rare' ? 'coin' : 'fanfare');
      const fl = h('div', { style: 'position:absolute;left:' + b.x + 'px;top:' + b.y + 'px;font-weight:bold;font-size:13px;color:' + (t === 'common' ? '#555' : t === 'rare' ? '#1769aa' : '#b8860b') + ';pointer-events:none;transition:all .7s;white-space:nowrap' }, (t === 'common' ? '' : TIER_NAME[t] + '！') + msg);
      field.append(fl); requestAnimationFrame(() => { fl.style.transform = 'translateY(-30px)'; fl.style.opacity = '0'; }); setTimeout(() => fl.remove(), 750);
      el.remove(); list.splice(list.indexOf(b), 1);
    };
    field.append(el); list.push(b);
  };
  const tick = (now: number) => {
    if (stop || !field.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000), el = (now - t0) / 1000; last = now;
    clock.textContent = String(Math.max(0, Math.ceil(DRIFT_SEC - el)));
    if (el >= DRIFT_SEC) { stop = true; finish(); return; }
    if (el >= spawnAt) { spawn(); spawnAt = el + 0.35 + Math.random() * 0.3; }
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i]; b.y -= b.sp * dt; b.ph += dt * 2;
      if (b.y < -STYLE[b.t].size) { b.el.remove(); list.splice(i, 1); continue; }
      b.el.style.transform = 'translate(' + (b.x + Math.sin(b.ph) * 14) + 'px,' + b.y + 'px)';
    }
    requestAnimationFrame(tick);
  };
  const finish = () => {
    for (const b of list) b.el.onpointerdown = null;
    const n = got.common + got.rare + got.epic;
    const lines = [n ? '點破了 ' + n + ' 顆泡泡！' : '風停了，一顆也沒點到……下次再來。', '💰 ' + money + ' 文'];
    for (const [k, v] of Object.entries(items)) lines.push('📚 ' + k + ' ×' + v);
    if (got.epic) lines.push('🌟 抓到珍稀泡泡 ' + got.epic + ' 顆！');
    lines.push('', '風要 ' + DRIFT_GAP + ' 天後才會再起（' + dateText(driftNext(S)) + '）。');
    setTimeout(() => sheet(TITLE, lines.join('\n'), [{ text: '好', cls: 'main' }], after), 400);
  };
  showScore();
  requestAnimationFrame(tick);
}

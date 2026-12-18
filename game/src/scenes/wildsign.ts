/* 釣魚、抓蟲地點的告示牌（她 12-18）：列這一季這裡可能釣到／抓到的東西和條件，拿過的打勾；傳說寫成傳聞小提醒。
   告示牌文字是「@river」「@lake」「@sea」「@cave」時由這裡畫（地圖在 world/ 裡設），其他告示牌照舊顯示文字 */
import { BUGS, FISH, SEA_FISH, TOOL_TIER, type BugAt, type Water } from '../data/nature';
import { GOODS } from '../data/goods';
import { seasonOf, SEASONS, WEATHER_TEXT } from '../core/calendar';
import { legendDone } from '../core/craft';
import type { GameState } from '../core/state';
import { h, sheet } from '../ui/ui';

const WATER: Record<Water, { title: string; bugs: BugAt | null; intro: string }> = {
  river: { title: '🎣 河邊告示牌', bugs: 'farm', intro: '農場的河（鎮上的河也一樣）。' },
  lake: { title: '🎣 瀑布潭告示牌', bugs: 'hill', intro: '後山瀑布潭，還有後山的草地。' },
  sea: { title: '🎣 海邊告示牌', bugs: 'beach', intro: '海邊，還有沙灘上爬來爬去的小東西。' },
  cave: { title: '🎣 地下暗河告示牌', bugs: null, intro: '礦坑最深處的地下暗河，一年四季都一樣。' }
};
const hrs = (hr?: [number, number]) => (hr ? (hr[0] >= 19 ? '晚上' : hr[1] <= 9 ? '清晨 ' + hr[0] + '～' + hr[1] + ' 點' : hr[0] >= 16 ? '傍晚' : hr[0] === 11 ? '正午' : '') : '');
function cond(d: { wx?: string; hours?: [number, number]; lv?: number; rod?: number; net?: number; rain?: number }): string {
  const out: string[] = [];
  if (d.wx) out.push(WEATHER_TEXT[d.wx as 'sun'] + '天');
  if (d.rain) out.push('雨天比較多');
  const t = hrs(d.hours); if (t && !(d.hours![0] === 6 && d.hours![1] === 18)) out.push(t);
  if (d.lv) out.push('釣魚 ' + d.lv + ' 級');
  if (d.rod) out.push(TOOL_TIER[d.rod] + '竿');
  if (d.net) out.push(TOOL_TIER[d.net] + '網');
  return out.length ? '（' + out.join('、') + '）' : '';
}
const seasonsText = (ss: number[]) => (ss.length === 4 ? '全年' : ss.map((i) => SEASONS[i]).join(''));
/* 四季傳說一覽（12-18 她：每季不同的傳說、告示牌要寫）：每季一隻水裡的、一隻蟲，在哪；今年拿過打勾 */
const PLACE: Record<string, string> = { river: '農場的河', lake: '後山瀑布潭', sea: '海邊', cave: '地下暗河', farm: '農場', hill: '後山', beach: '海邊' };
export function legendTable(S: GameState): string {
  return [0, 1, 2, 3].map((s) => {
    const items = [...FISH, ...SEA_FISH].filter((f) => f.boss && f.seasons.includes(s)).map((f) => (legendDone(S, f.k) ? '✓' : '') + f.boss!.name + '（' + PLACE[f.at?.[0] || 'sea'] + '）')
      .concat(BUGS.filter((b) => b.legend && b.seasons.includes(s)).map((b) => (legendDone(S, b.k) ? '✓' : '') + b.legend!.name + '（' + PLACE[b.at[0]] + '）'));
    return SEASONS[s] + '｜' + items.join('、');
  }).join('\n') + '\n每樣一年一次，✓ 是今年遇過的。';
}
export function signText(sign: string): Water | null { const w = sign.startsWith('@') ? sign.slice(1) : ''; return w in WATER ? (w as Water) : null; }
export function wildSign(S: GameState, w: Water) {
  const s = seasonOf(S.day), W = WATER[w], body = h('div');
  const fish = (w === 'sea' ? SEA_FISH : FISH.filter((f) => f.at?.includes(w))).filter((f) => !f.duck);
  const row = (k: string, extra: string) => h('li', {}, (S.dex?.[k] ? '✓ ' : '・') + GOODS[k].name + ' ' + GOODS[k].sell + ' 文' + extra);
  const list = (title: string, items: HTMLElement[]) => { if (items.length) body.append(h('h3', {}, title), h('ul', { style: 'list-style:none;padding-left:6px;margin:4px 0' }, ...items)); };
  body.append(h('p', { class: 'pr' }, W.intro + '現在是' + SEASONS[s] + '天，✓ 是妳拿過的。'));
  const normal = fish.filter((f) => !f.boss);
  list('🐟 ' + SEASONS[s] + '天釣得到', normal.filter((f) => f.seasons.includes(s)).map((f) => row(f.k, cond(f))));
  const later = normal.filter((f) => !f.seasons.includes(s));
  if (later.length) body.append(h('p', { class: 'pr' }, '其他季節還有：' + later.map((f) => GOODS[f.k].name + '（' + seasonsText(f.seasons) + '）').join('、')));
  if (W.bugs) {
    const bugs = BUGS.filter((b) => b.at.includes(W.bugs!) && !b.legend);
    list('🦋 ' + SEASONS[s] + '天抓得到', bugs.filter((b) => b.seasons.includes(s)).map((b) => row(b.k, cond(b))));
    const bl = bugs.filter((b) => !b.seasons.includes(s));
    if (bl.length) body.append(h('p', { class: 'pr' }, '其他季節還有：' + bl.map((b) => GOODS[b.k].name + '（' + seasonsText(b.seasons) + '）').join('、')));
  }
  /* 傳說：傳聞式小提醒，今年遇過就說明年再來 */
  const rumors: string[] = [];
  for (const f of fish) if (f.boss) rumors.push('📜 ' + f.boss.name + '：' + f.boss.rumor + (legendDone(S, f.k) ? '（今年已經遇過了，明年再來碰碰運氣）' : ''));
  if (W.bugs) for (const b of BUGS) if (b.legend && b.at.includes(W.bugs)) rumors.push('📜 ' + b.legend.name + '：' + b.legend.rumor + (legendDone(S, b.k) ? '（今年已經遇過了，明年再來碰碰運氣）' : ''));
  if (rumors.length) body.append(h('h3', {}, '🌟 傳聞'), ...rumors.map((t) => h('p', { class: 'rumor' }, t)));
  body.append(h('h3', {}, '🗓 四季傳說'), h('p', { class: 'pr', style: 'white-space:pre-line' }, legendTable(S)));
  sheet(W.title, body);
}

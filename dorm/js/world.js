// 世界：現實時鐘→時段，角色現在在哪，誰在同一個空間。
import { CHARACTERS, PLACE } from './content/index.js';

export const SLOTS = { morning: '早上', afternoon: '下午', evening: '晚上', night: '深夜' };

export function slotOf(d = new Date()) {
  const h = d.getHours();
  if (h >= 6 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'afternoon';
  if (h >= 17 && h < 23) return 'evening';
  return 'night';
}

// 深夜過了 0 點仍算前一天
export function dayKey(d = new Date()) {
  const x = new Date(d);
  if (x.getHours() < 6) x.setDate(x.getDate() - 1);
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}
function weekday(d = new Date()) {
  const x = new Date(d);
  if (x.getHours() < 6) x.setDate(x.getDate() - 1);
  return x.getDay();
}

// 角色現在的位置：{ at: 地點 id 或 null, away: '外出原因' }
export function whereIs(c, S, d = new Date()) {
  const slot = slotOf(d), key = dayKey(d) + ':' + slot;
  const st = S.chars[c.id];
  if (st.follow && st.follow.key === key && PLACE[st.follow.at]) return { at: st.follow.at, followed: true };
  const r = c.schedule(weekday(d), slot);
  if (String(r).startsWith('out:')) return { at: null, away: r.slice(4) };
  return { at: r };
}

export function whoIsAt(placeId, S, d = new Date()) {
  return CHARACTERS.filter((c) => whereIs(c, S, d).at === placeId);
}

// 給聊天 AI 的「現場小卡」
export function sceneCard(c, S, d = new Date()) {
  const p = PLACE[S.me.at];
  const others = whoIsAt(S.me.at, S, d).filter((x) => x.id !== c.id).map((x) => x.name);
  const lines = [
    '現在時間：' + SLOTS[slotOf(d)] + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'),
    '地點：' + (p ? p.label : '走廊'),
    others.length ? '同一個空間還有：' + others.join('、') : '這裡只有妳們兩個',
  ];
  const elsewhere = CHARACTERS.filter((x) => x.id !== c.id && !others.includes(x.name)).map((x) => {
    const w = whereIs(x, S, d);
    return x.name + (w.at ? '在' + PLACE[w.at].label : '外出（' + w.away + '）');
  });
  if (elsewhere.length) lines.push('其他人：' + elsewhere.join('；'));
  return lines.join('\n');
}

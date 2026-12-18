/* 心願、牽手、溫泉、睡前時光、香凝閣場景的面板 */
import { HAND_SPOTS, SIDE_Q } from '../data/side';
import { castOf, npc } from '../core/people';
import { spouses } from '../core/bonds';
import { BED_LINE, HALL_NAME, SPRING_COST, SPRING_NAME, bedWith, buildSpring, hallPlay, hallScene, sideDone, sideLock, sideNeed, sideOpen, sidePlay, sideReadyOf, sideRec, SOAK_GAIN, SOAK_TICK, soakWith, soakedToday, spaCap, spaInvitable, springNeed, type HandNow } from '../core/side';
import { ta } from '../data/cast';
import { banner, closeSheet, h, sheet, toast } from '../ui/ui';
import { btn, live, row } from './places';
import type { TownHost } from './town';
import { adultFor } from '../data/adult';
import { adultOn } from './extra';

export interface SideHost extends TownHost { handNow(): HandNow; toggleHand(id: string): void; inPool(): boolean; spaWith: string[]; }
const nm = (id: string) => castOf(id).name;

/* 播一段心願：演完跳獎勵 */
export function playSide(g: SideHost, k: string) {
  const r = sidePlay(g.S, k, g.handNow()); if (!r) return;
  g.save(); closeSheet();
  setTimeout(() => g.playScene(r.lines, () => { g.updateHud(); sheet('🌸 ' + SIDE_Q[k].name, SIDE_Q[k].lines[SIDE_Q[k].lines.length - 1][1] + '\n\n（' + r.prize + '）', [{ text: '好', cls: 'main' }]); }), 0);
}

/* 點了牽著的人 */
export function handPanel(g: SideHost, id: string) {
  const S = g.S, H = g.handNow(), sp = H.spot ? HAND_SPOTS[H.spot] : null;
  const body = h('div', {}, h('p', {}, '🤝 牽著' + H.ids.map(nm).join('、') + (sp ? '　' + sp[0] + ' ' + sp[1] : '')), h('p', { class: 'pr' }, '想去哪都行。有些心願要牽著對方走到某個地方（任務簿看得到）。'));
  for (const x of H.ids) { const k = sideReadyOf(S, x, H); if (k) body.append(btn('🌸 心願：' + SIDE_Q[k].name + '（' + nm(x) + '）', () => playSide(g, k))); }
  sheet(nm(id), body, [
    { text: '💬 和' + nm(id) + '聊天', cls: 'main', onClick: () => { setTimeout(() => g.talkTo(id), 0); } },
    { text: '🤝 放開' + nm(id) + '的手', onClick: () => { g.toggleHand(id); } },
    { text: '繼續走', cls: 'ghost' }
  ]);
}

/* 任務簿裡的心願一節 */
export function sideSection(g: SideHost, body: HTMLElement) {
  const S = g.S, H = g.handNow();
  const keys = Object.keys(SIDE_Q).filter((k) => sideRec(S, k) || (npc(S, k.split('_')[0]).met && !k.endsWith('_2')));
  const open = keys.filter((k) => sideOpen(S, k) && sideRec(S, k)), done = keys.filter((k) => sideDone(S, k)), locked = keys.filter((k) => !sideOpen(S, k) && !sideDone(S, k));
  body.append(h('h3', {}, '🌸 心願（' + done.length + '／' + Object.keys(SIDE_Q).length + '）'));
  if (!open.length) body.append(h('p', { class: 'pr' }, '跟認識的人好感 40 以上，對方就會說出一個小心願。'));
  /* 條件湊齊（❗）的放外面，其餘進行中的、還沒出現的摺起來 */
  const line = (k: string, ready: boolean) => { const q = SIDE_Q[k], id = k.split('_')[0]; return h('p', { class: 'pr' }, (ready ? '❗ ' : '🌸 ') + nm(id) + '：' + q.name + '\n　' + q.hint + '（' + sideNeed(S, k, H) + '）'); };
  const ready = open.filter((k) => sideReadyOf(S, k.split('_')[0], H) === k), going = open.filter((k) => !ready.includes(k));
  for (const k of ready) body.append(line(k, true));
  if (going.length) body.append(h('details', { class: 'fold' }, h('summary', {}, '進行中的心願（' + going.length + '）'), ...going.map((k) => line(k, false))));
  if (locked.length) body.append(h('details', { class: 'fold' }, h('summary', {}, '還沒出現的心願（' + locked.length + '）'), h('p', { class: 'pr' }, locked.map((k) => nm(k.split('_')[0]) + '（' + sideLock(S, k) + '）').join('\n'))));
}

/* 溫泉 */
export function spaPanel(g: SideHost) {
  const S = g.S, pick: string[] = [];
  live('♨ ' + SPRING_NAME[S.spring || 0], (body, redraw) => {
    const c = SPRING_COST[(S.spring || 0) + 1];
    if (!S.spring) body.append(h('p', {}, '樹林裡有道石縫一直冒著熱氣。挖開來，就是自家的溫泉。'));
    else {
      body.append(h('p', {}, '直接走進池子就會泡：體力 +' + SOAK_GAIN + '，一天一次（' + (soakedToday(S) ? '今天泡過了' : '今天還沒泡') + '）；泡著每過 10 分鐘再 +' + SOAK_TICK + '，泡多久回多久。'));
      const mates = spaInvitable(S), cap = spaCap(S);
      if (mates.length && g.inPool()) {
        if (!pick.length) pick.push(...g.spaWith);
        body.append(h('p', { class: 'pr' }, '找家人朋友一起泡（' + SPRING_NAME[S.spring || 0] + '最多 ' + cap + ' 位' + (SPRING_COST[(S.spring || 0) + 1] ? '，擴建能坐更多人' : '，大家都坐得下') + '；每人每天第一次好感 +4）：已選 ' + pick.length + '／' + cap));
        if (mates.length > 1) body.append(h('div', { class: 'modes' },
          btn(pick.length >= Math.min(cap, mates.length) ? '全部取消' : '能叫的都叫', () => { const full = pick.length >= Math.min(cap, mates.length); pick.length = 0; if (!full) pick.push(...mates.slice(0, cap)); redraw(); })));
        body.append(h('div', { class: 'modes' }, ...mates.map((id) => { const b = btn((pick.includes(id) ? '☑ ' : '☐ ') + nm(id), () => { const i = pick.indexOf(id); if (i >= 0) pick.splice(i, 1); else if (pick.length < cap) pick.push(id); else toast(SPRING_NAME[S.spring || 0] + '最多坐 ' + cap + ' 位'); redraw(); }); if (pick.includes(id)) b.className = 'main'; return b; })));
        const say = pick.length > 4 ? pick.slice(0, 3).map(nm).join('、') + '等 ' + pick.length + ' 位' : pick.map(nm).join('、');
        body.append(btn(pick.length ? '叫' + say + '下來一起泡' : '自己泡就好', () => {
          g.spaWith = pick.slice(0, cap); const got = soakWith(S, g.spaWith);
          g.save(); closeSheet();
          if (g.spaWith.length) toast('熱氣氤氳，' + (g.spaWith.length > 4 ? '大家' : g.spaWith.map(nm).join('、')) + '泡得臉紅紅的' + (got.length ? '（好感 +4）' : ''), 4000);
        }));
      } else if (mates.length) body.append(h('p', { class: 'pr' }, '泡進池子以後再點一下池子，可以叫家人朋友一起來泡（最多 ' + cap + ' 位）。'));
    }
    if (c) body.append(row(S.spring ? '擴建成' + SPRING_NAME[(S.spring || 0) + 1] : '挖溫泉', springNeed(S) + '・花兩個鐘頭', btn(S.spring ? '擴建' : '挖', () => {
      const err = buildSpring(S); if (err) { toast(err); return; }
      g.rebuild(); g.updateHud(); g.save(); closeSheet(); banner(S.spring === 1 ? '♨ 溫泉挖好了！走進池子就能泡' : S.spring === 2 ? '🏮 竹籬溫泉落成！池子變大了' : S.spring === 3 ? '♨ 大溫泉落成！池子又更大了' : S.spring === 4 ? '🌸 溫泉庭院落成！能坐 17 位了' : '♨ 溫泉山莊落成！大家都能一起泡了');
    })));
  });
}

/* 床：有伴侶的話可以選睡前時光 */
export function bedPanel(g: SideHost) {
  const S = g.S, W = spouses(S), pick: string[] = [];
  live('床', (body, redraw) => {
    body.append(h('p', {}, '要睡了嗎？睡覺會到明天早上、自動存檔。'));
    if (W.length) {
      body.append(h('h3', {}, '🕯 今晚找誰一起度過睡前時光？'), h('p', { class: 'pr' }, '勾 1～3 位。每人好感 +3，早上體力 +20。'));
      body.append(h('div', { class: 'modes' }, ...W.map((id) => { const b = btn((pick.includes(id) ? '☑ ' : '☐ ') + nm(id), () => { const i = pick.indexOf(id); if (i >= 0) pick.splice(i, 1); else if (pick.length < 3) pick.push(id); redraw(); }); if (pick.includes(id)) b.className = 'main'; return b; })));
      const xs = pick.length === 1 && adultOn() ? adultFor(pick[0]) : [];
      if (xs.length) body.append(btn('💗 和' + nm(pick[0]) + '共度良宵', () => {
        const N = npc(S, pick[0]), sc = xs.find((x) => !N.seen.includes(x.id)) || xs[S.day % xs.length];
        if (!N.seen.includes(sc.id)) N.seen.push(sc.id);
        bedWith(S, pick); closeSheet();
        setTimeout(() => g.playScene([{ title: sc.title, t: sc.lines[0].t }, ...sc.lines.slice(1).map((l) => ({ ...l, who: l.who || pick[0] }))], () => g.sleep(false)), 0);
      }));
      if (pick.length) body.append(btn('和' + pick.map(nm).join('、') + '一起睡', () => {
        bedWith(S, pick); closeSheet();
        setTimeout(() => g.playScene(pick.map((id, i) => ({ who: id, t: BED_LINE[(S.day + i) % BED_LINE.length].replace('她', ta(id)) })), () => g.sleep(false)), 0);
      }));
    }
  }, [{ text: W.length ? '一個人睡' : '睡覺（到明天）', cls: 'main', onClick: () => { setTimeout(() => g.sleep(false), 0); } }, { text: '存檔', onClick: () => { g.save(false); return false; } }]);
}

/* 香凝閣：有場景可以看時的按鈕 */
export function hallButton(g: SideHost): HTMLElement | null {
  const k = hallScene(g.S); if (!k) return null;
  return btn('📖 ' + HALL_NAME[k], () => {
    const sc = hallPlay(g.S, k); if (!sc) return;
    closeSheet(); setTimeout(() => g.playScene(sc.lines, () => { sc.done(); g.save(); if (k === 'madam') banner('🪭 香凝閣閣主溫晚舟登場了'); }), 0);
  });
}

/* 📔 回憶錄：日記、劇情回看、圖鑑 */
import { CAST } from '../data/cast';
import { FROM, GOODS } from '../data/goods';
import { DUO } from '../data/duo';
import { SIDE_Q, COUPLE_HEART, COUPLE_SIDE } from '../data/side';
import { COUPLE_INFO } from '../data/bonds';
import { TALK } from '../core/people';
import { DEX_KINDS, dexHas, dexOf, dexScan } from '../core/memo';
import { WILD } from '../data/wildlife';
import { wildMet } from '../core/wildlife';
import { ASSET_BASE } from '../render/images';
import { HALL_NAME, hallPlay } from '../core/side';
import { dateText } from '../core/calendar';
import { AFTER_AFF, AFTER_NAME, afterList } from '../core/after';
import { closeSheet, h, sheet, toast } from '../ui/ui';
import { btn, icon } from './places';
import type { TownHost } from './town';

type L = { who?: string; t: string; title?: string };
let tab: 'diary' | 'replay' | 'dex' = 'diary';

export function memoPanel(g: TownHost) {
  const S = g.S; dexScan(S);
  const body = h('div');
  const tabs = h('div', { class: 'modes' }, ...([['diary', '📔 日記'], ['replay', '📖 劇情回看'], ['dex', '📚 圖鑑']] as const).map(([k, t]) => { const b = btn(t, () => { tab = k; closeSheet(); setTimeout(() => memoPanel(g), 0); }); if (tab === k) b.className = 'main'; return b; }));
  body.append(tabs);
  if (tab === 'diary') {
    const D = (S.diary || []).slice().reverse();
    if (!D.length) body.append(h('p', { class: 'pr' }, '睡一覺起來，日記就會記下今天做了什麼。'));
    for (const d of D.slice(0, 60)) body.append(h('p', { class: 'pr' }, dateText(d.day) + '　' + d.text));
  }
  if (tab === 'replay') {
    const play = (title: string, lines: L[]) => btn(title, () => { closeSheet(); setTimeout(() => g.playScene([{ title, t: '' } as L, ...lines].filter((l) => l.t || l.title), () => memoPanel(g)), 0); });
    const toL = (a: [string, string][]) => a.map(([who, t]) => ({ who, t }));
    let n = 0;
    for (const c of CAST) {
      const N = S.npc[c.id], T = TALK[c.id]; if (!N?.met || !T) continue;
      const items: HTMLElement[] = [];
      for (const e of T.events) if (N.seen.includes(e.id)) items.push(play(e.title, e.lines.map((l) => ({ ...l, who: l.who || c.id }))));
      for (const k of [c.id, c.id + '_2']) if (S.side?.[k]?.done) items.push(play('🌸 ' + SIDE_Q[k].name, toL(SIDE_Q[k].lines)));
      if (items.length) { body.append(h('h3', {}, c.name), h('div', { class: 'modes' }, ...items)); n += items.length; }
    }
    const pairs: HTMLElement[] = [];
    for (const k of Object.keys(S.coupleH || {})) {
      const H = S.coupleH![k], info = COUPLE_INFO[k];
      if (H[60]) pairs.push(play(info.name + '・另一半', toL(COUPLE_HEART[k][60])));
      if (H[80]) pairs.push(play(info.name + '・一起', toL(COUPLE_HEART[k][80])));
      if (H.side) pairs.push(play(COUPLE_SIDE[k][0], toL(COUPLE_SIDE[k][1])));
    }
    for (const d of DUO) if (S.story['duo_' + d.key]) pairs.push(play(d.title, toL(d.lines)));
    for (const k of Object.keys(S.hall || {})) { const sc = hallPlay(S, k, true); if (sc) pairs.push(play(HALL_NAME[k], sc.lines)); }
    if (pairs.length) { body.append(h('h3', {}, '大家的故事'), h('div', { class: 'modes' }, ...pairs)); n += pairs.length; }
    const af = afterList(S);
    if (af.length) {
      body.append(h('h3', {}, '🏡 大家的後來'), h('p', { class: 'pr' }, '當上鎮主以後，每個人的日子怎麼過，看妳跟他多熟：成親、知己（好感 ' + AFTER_AFF + ' 以上）、街坊。關係變了，後來也會跟著變。'));
      for (const a of af) body.append(h('p', { class: 'pr' }, a.name + '（' + AFTER_NAME[a.kind] + '）：' + a.text));
      n += af.length;
    }
    if (!n) body.append(h('p', { class: 'pr' }, '看過的個人劇情、心願、小劇情都會收在這裡，隨時可以重看。'));
  }
  if (tab === 'dex') {
    let got = 0, all = 0;
    for (const [kind, name] of DEX_KINDS) {
      const ks = dexOf(kind); if (!ks.length) continue;
      const have = ks.filter((k) => dexHas(S, k)); got += have.length; all += ks.length;
      body.append(h('h3', {}, name + '（' + have.length + '／' + ks.length + '）'));
      body.append(h('div', { class: 'dex' }, ...ks.map((k) => { const lg: Record<string, string> = FROM[k]?.startsWith('傳說') ? { class: 'legend' } : {}; const el = dexHas(S, k) ? h('span', { title: GOODS[k].name, ...lg }, icon(k), h('small', {}, GOODS[k].name)) : h('span', lg, h('b', {}, lg.class ? '🌟' : '❓'), h('small', {}, lg.class ? '傳說' : '？？？')); if (lg.class) el.addEventListener('click', () => toast('🌟 ' + FROM[k], 5000)); return el; })));
    }
    /* 12-19 野外小動物：見過的才看得到圖和名字 */
    const wm = WILD.filter((w) => wildMet(S, w.k)); got += wm.length; all += WILD.length;
    body.append(h('h3', {}, '野外動物（' + wm.length + '／' + WILD.length + '）'));
    body.append(h('div', { class: 'dex' }, ...WILD.map((w) => { if (!wildMet(S, w.k)) return h('span', {}, h('b', {}, '❓'), h('small', {}, '？？？')); const im = h('img', { src: ASSET_BASE + 'animal/w_' + w.k + '.webp', alt: w.name }); const el = h('span', { title: w.name }, im, h('small', {}, w.name)); el.addEventListener('click', () => toast('🐾 ' + w.name + '：' + ['春', '夏', '秋', '冬'].filter((_, i) => w.seasons.includes(i)).join('、') + '天，愛吃' + GOODS[w.likes].name, 4000)); return el; })));
    body.prepend(h('p', { class: 'pr' }, '拿過的東西都會記在這裡：' + got + '／' + all + '。金框是傳說，每年只會出現一次，點一下看提示。'));
    body.prepend(tabs);
  }
  sheet('📔 回憶錄', body, [{ text: '關閉', cls: 'ghost' }]);
}

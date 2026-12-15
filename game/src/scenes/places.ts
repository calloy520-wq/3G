import { CROPS } from '../data/crops';
import { GOODS } from '../data/goods';
import { itemEmoji, itemIcon, itemName } from '../data/items';
import { ANIMALS, HOME_CAP, HOME_NAME, HOUSES, NEST_MAX, HATCH_DAYS, CHICK_DAYS, SKILLS, SKILL_PERKS, SMITH_Q, TOOLS, TOOL_TIER, XP_NEED, type AnimalKind, type SkillId, type ToolId } from '../data/nature';
import { HOME_DISHES } from '../data/recipes';
import { moneyText } from '../core/calendar';
import { animalPrice, buyAnimal, buyGrass, butcher, hatchEgg, homeCount, isChick, isGift, sellAnimal, takeEggs } from '../core/animals';
import { canMake, cook, eat, houseCost, orderHouse, orderTool, smithOpen, smithTurnIn, toolBy, toolCost, toolEffect } from '../core/craft';
import { canMax, maxEnergy, toolLv } from '../core/farm';
import { off } from '../core/town';
import { BUYERS, KIND_NAME, buySeed, buyerGoods, payDebt, seedStock, sell, sellAll, sellPrice } from '../core/shop';
import { skillLv } from '../core/skills';
import type { GameState } from '../core/state';
import { ASSET_BASE } from '../render/images';
import { banner, closeSheet, h, sheet, toast, type SheetBtn } from '../ui/ui';
import { decorRows, haggleRow, mayorBoard, research, type TownHost } from './town';
import { seedPrice } from '../core/shop';

/* 店家、家裡各種面板。Game 只要提供這幾樣 */
export interface Host {
  S: GameState;
  updateHud(): void;
  save(quiet?: boolean): Promise<void>;
  talkTo(id: string): void;
  here(id: string): boolean;
  met(id: string): boolean;
  sleep(passedOut: boolean): void;
  rebuild(): void;
  afterRepay(): void;
}

export function icon(k: string): HTMLElement {
  const p = itemIcon(k);
  return p ? h('img', { src: ASSET_BASE + p, alt: '' }) : h('span', { class: 'ic' }, itemEmoji(k));
}
export function row(label: string | HTMLElement, sub: string, ...btns: HTMLElement[]) {
  return h('div', { class: 'row3' }, h('span', {}, label, h('br'), h('small', {}, sub)), h('span', { class: 'row2' }, ...btns));
}
export function btn(text: string, on: () => void, disabled = false) { const b = h('button', disabled ? { disabled: '' } : {}, text); b.onclick = on; return b; }
/* 同一個面板重畫：按鈕按了不關掉 */
export function live(title: string, draw: (body: HTMLElement, redraw: () => void) => void, extra: SheetBtn[] = []) {
  const body = h('div');
  const redraw = () => { body.innerHTML = ''; draw(body, redraw); };
  redraw();
  sheet(title, body, extra.concat([{ text: '離開', cls: 'ghost' }]));
}

/* ---------- 收購區塊：每家店收的種類 ---------- */
export function buyBlock(g: Host, shop: string, body: HTMLElement, redraw: () => void) {
  const S = g.S, list = buyerGoods(S, shop);
  body.append(h('h3', {}, '收購'), h('p', { class: 'pr' }, '收' + BUYERS[shop].map((k) => KIND_NAME[k]).join('、') + '，當場付錢。'));
  if (!list.length) { body.append(h('p', { class: 'pr' }, '背簍裡沒有她收的東西。')); return; }
  body.append(btn('全部賣掉', () => { const r = sellAll(S, shop); toast(r.n ? '賣了 ' + r.n + ' 件，' + moneyText(r.got) : '都設定要留著'); g.updateHud(); redraw(); }));
  const grid = h('div', { class: 'grid' });
  for (const k of list) {
    const el = h('div', { class: 'item' }, icon(k), itemName(k) + ' ×' + S.bag[k], h('br'), h('small', {}, sellPrice(S, k) + ' 文' + (S.keep[k] ? '・留 ' + S.keep[k] : '')));
    el.append(h('div', { class: 'row2' },
      btn('賣 1', () => { toast('+' + sell(S, k, 1) + ' 文'); g.updateHud(); redraw(); }),
      btn(S.keep[k] ? '不留' : '留 5', () => { if (S.keep[k]) delete S.keep[k]; else S.keep[k] = 5; redraw(); })));
    grid.appendChild(el);
  }
  body.append(grid);
}

/* ---------- 種子鋪 ---------- */
export function seedShop(g: Host) {
  const S = g.S;
  live('青禾種子鋪', (body, redraw) => {
    body.append(h('p', {}, '手上有 ' + moneyText(S.money) + '。'));
    haggleRow(g, 'seed', false, () => seedShop(g), body);
    body.append(h('h3', {}, '買種子（這季種得活的）'));
    const g1 = h('div', { class: 'grid' });
    for (const c of seedStock(S)) {
      const el = h('div', { class: 'item' }, icon(c), CROPS[c].name + '種子', h('br'), h('small', {}, seedPrice(S, c) + ' 文・' + CROPS[c].days + ' 天熟'));
      el.append(h('div', { class: 'row2' }, btn('買 1', () => { if (!buySeed(S, c, 1)) toast('錢不夠'); g.updateHud(); redraw(); }), btn('買 5', () => { if (!buySeed(S, c, 5)) toast('錢不夠'); g.updateHud(); redraw(); })));
      g1.appendChild(el);
    }
    if (!g1.children.length) body.append(h('p', { class: 'pr' }, '冬天地凍，這季沒有種子可以賣。'));
    body.append(g1);
    decorRows(g, 'seed', body, redraw);
    buyBlock(g, 'seed', body, redraw);
  }, [{ text: '和青禾聊天', onClick: () => { setTimeout(() => g.talkTo('seed'), 0); } }]);
}

/* ---------- 牧歌商行：動物、草料、賣動物、收蛋奶毛 ---------- */
export function ranchShop(g: Host) {
  const S = g.S;
  live('牧歌商行', (body, redraw) => {
    body.append(h('p', {}, '手上有 ' + moneyText(S.money) + '。雞舍 ' + homeCount(S, 'coop') + '／' + HOME_CAP.coop + '、牛棚 ' + homeCount(S, 'barn') + '／' + HOME_CAP.barn + '。'));
    haggleRow(g, 'ranch', false, () => ranchShop(g), body);
    body.append(h('h3', {}, '買動物'));
    for (const k of Object.keys(ANIMALS) as AnimalKind[]) {
      const d = ANIMALS[k], full = homeCount(S, d.home) >= HOME_CAP[d.home];
      body.append(row(h('span', {}, d.name), off(S, 'ranch', d.price) + ' 文・住' + HOME_NAME[d.home] + '・' + (d.nofeed ? '不用餵，' : '') + '每 ' + d.every + ' 天出' + GOODS[d.product].name + (full ? '（住滿了）' : ''),
        btn('買', () => { const e = buyAnimal(S, k); toast(e || (k === 'bee' ? '蜂箱擺到妳家牧場邊了' : d.name + '送到妳家' + HOME_NAME[d.home] + '了')); g.updateHud(); g.save(); redraw(); }, full)));
    }
    body.append(h('h3', {}, '草料'), row('草料 10 份', off(S, 'ranch', 80) + ' 文・放進飼料槽餵動物（有 ' + (S.bag.grass || 0) + '）', btn('買', () => { if (!buyGrass(S, 10)) toast('錢不夠'); g.updateHud(); redraw(); })));
    if (S.animals.length) {
      body.append(h('h3', {}, '賣動物・處理成肉'), h('p', { class: 'pr' }, '越親的動物賣越好（好感每 20 點 +10%）。長大的雞鴨豬羊牛可以處理成肉。'));
      for (const a of S.animals) body.append(isGift(a) ? row(a.name + '（見面禮）', '好感 ' + a.love + '・秦牧歌送的，不賣也不宰') : row(a.name + (isChick(a) ? '（小雞，還要 ' + a.baby + ' 天）' : ''), '好感 ' + a.love + '・賣 ' + animalPrice(a) + ' 文',
        btn('賣', () => { if (confirmTwice('sell' + a.id)) { toast('收下了，' + moneyText(sellAnimal(S, a.id)) + '。牠會過得很好的。'); g.updateHud(); g.save(); } else toast('再按一次確定賣掉' + a.name); redraw(); }),
        ...(['chicken', 'duck', 'pig', 'sheep', 'cow'].includes(a.kind) && !isChick(a) ? [btn('做成肉', () => { if (confirmTwice('meat' + a.id)) { toast('處理好了：' + butcher(S, a.id)); g.save(); } else toast('再按一次確定'); redraw(); })] : [])));
    }
    buyBlock(g, 'ranch', body, redraw);
  }, [{ text: '和秦牧歌聊天', onClick: () => { setTimeout(() => g.talkTo('ranch'), 0); } }]);
}
let armed = '', armedAt = 0;
export function confirmTwice(key: string): boolean { const now = Date.now(); if (armed === key && now - armedAt < 4000) { armed = ''; return true; } armed = key; armedAt = now; return false; }

/* ---------- 工具升級列（鐵匠：鋤頭水壺斧頭十字鎬；木匠：釣竿捕蟲網） ---------- */
function toolRows(g: Host, who: 'smith' | 'carpenter', body: HTMLElement, redraw: () => void) {
  const S = g.S, nm = who === 'carpenter' ? '公輸妍' : '鐵英姊';
  body.append(h('h3', {}, '升級工具'), h('p', { class: 'pr' }, '交給' + nm + '後今天照常用舊的，明天早上送到。一次一把。'));
  for (const k of (Object.keys(TOOLS) as ToolId[]).filter((k) => toolBy(k) === who)) {
    const lv = toolLv(S, k), T = TOOLS[k];
    if (S.toolSend?.k === k) { body.append(row(T.ic + ' ' + TOOL_TIER[S.toolSend.lv] + T.name, nm + '打造中，明天早上送到')); continue; }
    if (!lv) { body.append(row(T.ic + ' ' + T.name, '還沒有' + T.name + '，拿到以後才能升級')); continue; }
    if (lv >= 4) { body.append(row(T.ic + ' 玉' + T.name, '已經是最好的了！' + toolEffect(k, 4))); continue; }
    const c = toolCost(S, k)!;
    body.append(row(T.ic + ' ' + TOOL_TIER[lv] + ' → ' + TOOL_TIER[lv + 1] + T.name, GOODS[c.ore].name + ' ' + (S.bag[c.ore] || 0) + '／' + c.n + '・' + moneyText(c.money) + '・升級後' + toolEffect(k, lv + 1),
      btn('交給' + nm, () => { const e = orderTool(S, k); toast(e || '交給我，明天早上送去！'); g.updateHud(); g.save(); redraw(); })));
  }
}
export function smithShop(g: Host) {
  const S = g.S;
  live('鐵匠鋪', (body, redraw) => {
    if (!smithOpen(S)) {
      const q = SMITH_Q[S.smithQ], it = q.mat || q.ore!;
      body.append(h('h3', {}, '鐵英姊的委託（' + (S.smithQ + 1) + '／3）'), h('p', {}, '「' + q.ask + '」'),
        btn('交給鐵英姊（' + GOODS[it].name + ' ' + (S.bag[it] || 0) + '／' + q.n + '）', () => {
          const r = smithTurnIn(S);
          if (!r.ok) { toast(r.say); return; }
          g.save();
          if (r.done) { closeSheet(); banner('🔨 鐵英鐵匠鋪重新開張！可以用銅、鐵、玉升級工具了'); setTimeout(() => smithShop(g), 0); return; }
          toast(r.say); redraw();
        }, (S.bag[it] || 0) < q.n));
      return;
    }
    haggleRow(g, 'smith', false, () => smithShop(g), body);
    toolRows(g, 'smith', body, redraw);
    buyBlock(g, 'smith', body, redraw);
  }, [{ text: '和鐵英聊天', onClick: () => { setTimeout(() => g.talkTo('smith'), 0); } }]);
}
export function carpenterShop(g: Host) {
  const S = g.S;
  live('公輸木匠鋪', (body, redraw) => {
    const c = houseCost(S), H = HOUSES[S.houseLv];
    haggleRow(g, 'carpenter', false, () => carpenterShop(g), body);
    body.append(h('h3', {}, '房子：' + H.name + '（' + S.houseLv + '／5 級）'), h('p', { class: 'pr' }, H.desc));
    if (S.upgradeDay) body.append(h('p', {}, '🏗 工匠正在蓋，明天早上就好。'));
    else if (c) {
      const N = HOUSES[S.houseLv + 1];
      body.append(row('擴建成' + N.name, '木料 ' + (S.bag.wood || 0) + '／' + c.wood + '・石料 ' + (S.bag.stone || 0) + '／' + c.stone + '・' + moneyText(c.money) + (c.ore ? '・' + GOODS[c.ore].name + ' ' + (S.bag[c.ore] || 0) + '／' + c.oreN : '') + '。' + N.desc,
        btn('請她蓋', () => { const e = orderHouse(S); toast(e || '交給我！今晚連夜趕工，明天早上就好。'); g.updateHud(); g.save(); redraw(); })));
    }
    toolRows(g, 'carpenter', body, redraw);
    decorRows(g, 'carpenter', body, redraw);
  }, [{ text: '和公輸妍聊天', onClick: () => { setTimeout(() => g.talkTo('carpenter'), 0); } }]);
}
export function mayorOffice(g: Host) {
  const S = g.S;
  live('鎮長府', (body, redraw) => {
    body.append(h('p', {}, S.debt > 0 ? '還欠鎮長安家錢 ' + moneyText(S.debt) + '。手上有 ' + moneyText(S.money) + '。不收利息、不限期限。' : '安家錢已經還清了。'));
    const repay = (n: number) => { const p = payDebt(S, n); if (!p) { toast('手上的錢不夠'); return; } toast('還了 ' + moneyText(p)); g.updateHud(); g.afterRepay(); redraw(); };
    if (S.debt > 0) body.append(h('div', { class: 'row2' }, btn('還 1 貫', () => repay(1000)), btn('能還多少還多少', () => repay(S.debt))));
    mayorBoard(g, body, redraw);
  }, [{ text: '和鎮長說話', onClick: () => { setTimeout(() => g.talkTo('mayor'), 0); } }]);
}

/* ---------- 家裡：床、灶台、匾額（擴建說明） ---------- */
export function bed(g: Host) {
  sheet('床', '要睡了嗎？睡覺會到明天早上、自動存檔。', [
    { text: '睡覺（到明天）', cls: 'main', onClick: () => { setTimeout(() => g.sleep(false), 0); } },
    { text: '存檔', onClick: () => { g.save(false); } },
    { text: '還不睏', cls: 'ghost' }
  ]);
}
export function kitchen(g: Host) {
  const S = g.S;
  live('灶台', (body, redraw) => {
    body.append(btn('📒 研究台（穿越者筆記）', () => { closeSheet(); setTimeout(() => research(g as TownHost), 0); }));
    body.append(h('p', { class: 'pr' }, '家常菜：吃了回體力，也可以拿去酒館賣。補品第一次吃，體力上限永久 +5。'));
    const keys = Object.keys(HOME_DISHES), can = keys.filter((k) => canMake(S, HOME_DISHES[k].need)), rest = keys.filter((k) => !can.includes(k));
    const grid = h('div', { class: 'grid' });
    for (const k of can.concat(rest)) {
      const r = HOME_DISHES[k], ok = can.includes(k);
      const el = h('div', { class: 'item' + (ok ? '' : ' dim') }, icon('h_' + k), r.name, h('br'), h('small', {}, Object.keys(r.need).map((n) => itemName(n) + r.need[n] + '（' + (S.bag[n] || 0) + '）').join('、') + '・體力 ' + r.stam + (r.tonic ? '・補品' : '')));
      if (ok) el.append(h('div', { class: 'row2' }, btn('做 1', () => { cook(S, k, false); toast('做好了 ' + r.name); redraw(); }), btn('全做', () => { toast('做了 ' + cook(S, k, true) + ' 份' + r.name); redraw(); })));
      grid.appendChild(el);
    }
    body.append(grid);
  });
}
export function plaque(g: Host) {
  const S = g.S, H = HOUSES[S.houseLv], c = houseCost(S);
  sheet(H.name + '（' + S.houseLv + '／5 級）', H.desc + '\n\n' + (c ? '想擴建，到桃源鎮的公輸木匠鋪找公輸妍。下一級要木料 ' + c.wood + '、石料 ' + c.stone + '、' + moneyText(c.money) + (c.ore ? '、' + GOODS[c.ore].name + ' ' + c.oreN : '') + '。' : '已經是桃源鎮最氣派的府邸了。'));
}
export function nest(g: Host) {
  const S = g.S;
  live('雞窩', (body, redraw) => {
    body.append(h('p', {}, '雞窩裡有 ' + S.nest + '／' + NEST_MAX + ' 顆蛋。' + (S.nest >= NEST_MAX ? '滿了，雞不會再多下了！' : '')),
      h('p', { class: 'pr' }, '吃飽的大雞每天自己下 1 顆蛋（沒餵也有三成機會），滿 ' + NEST_MAX + ' 顆就停。'),
      btn('全部收走', () => { toast('收了 ' + takeEggs(S) + ' 顆雞蛋！'); g.save(); redraw(); }, !S.nest),
      h('h3', {}, '🐣 孵蛋箱'), h('p', { class: 'pr' }, '放 1 顆雞蛋，' + HATCH_DAYS + ' 天孵出小雞；小雞每天吃飽長大一天，' + CHICK_DAYS + ' 天變大雞。'),
      h('p', {}, S.hatch.length ? S.hatch.map((d) => '🥚 還要 ' + d + ' 天').join('　') : '孵蛋箱是空的。'),
      btn('放一顆蛋孵化', () => { const e = hatchEgg(S); toast(e || '把蛋放進溫暖的稻草裡……' + HATCH_DAYS + ' 天後見！'); g.save(); redraw(); }));
  });
}

/* ---------- 背簍（可以吃東西）、技能、工具 ---------- */
export function bag(g: Host) {
  const S = g.S;
  live('背簍', (body, redraw) => {
    const keys = Object.keys(S.bag).filter((k) => S.bag[k] > 0);
    body.append(h('p', { class: 'pr' }, '體力 ' + S.energy + '／' + maxEnergy(S) + '・水壺 ' + S.water + '／' + canMax(S) + '・' + moneyText(S.money)));
    if (!keys.length) { body.append(h('p', {}, '空空的。')); return; }
    const grid = h('div', { class: 'grid' });
    for (const k of keys) {
      const el = h('div', { class: 'item' }, icon(k), itemName(k) + ' ×' + S.bag[k]);
      if (GOODS[k]?.stam) el.append(btn('吃（體力 +' + GOODS[k].stam + '）', () => { const m = eat(S, k); if (m) toast(m); g.updateHud(); redraw(); }));
      grid.appendChild(el);
    }
    body.append(grid);
  });
}
export function skills(g: Host) {
  const S = g.S, body = h('div');
  for (const k of Object.keys(SKILLS) as SkillId[]) {
    const lv = skillLv(S, k), xp = S.skills[k] || 0, next = lv < 10 ? XP_NEED[lv + 1] : 0;
    const perks = Object.entries(SKILL_PERKS[k]).map(([n, t]) => (Number(n) <= lv ? '✓ ' : '　') + n + ' 級：' + t).join('\n');
    body.append(h('h3', {}, SKILLS[k].ic + ' ' + SKILLS[k].name + ' ' + lv + ' 級'), h('p', { class: 'pr' }, lv < 10 ? '經驗 ' + xp + '／' + next : '滿級了！'), h('pre', { class: 'pr' }, perks));
  }
  body.append(h('h3', {}, '工具'));
  for (const k of Object.keys(TOOLS) as ToolId[]) { const lv = toolLv(S, k); body.append(h('p', { class: 'pr' }, TOOLS[k].ic + ' ' + (lv ? TOOL_TIER[lv] + TOOLS[k].name + '：' + toolEffect(k, lv) : TOOLS[k].name + '：還沒有'))); }
  sheet('技能・工具', body, [{ text: '關閉', cls: 'ghost' }]);
}

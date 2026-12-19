import { buySapling, kegCap, seedSaplings } from '../core/orchard';
import { flowerSeedRows } from './greenhouse';
import { CATS, catOf } from '../data/cats';
import { FRUITS } from '../data/orchard';
import { gx } from '../core/gender';
import { isModernFood, makeMat, makeRecipe, timesCan } from '../core/workshop';
import { hasIce, ICE_N, iceLeft, makeIce } from '../core/beachhut';
import { built, buildFacility, canShip, collectTake, FACILITIES, leafMax, leafPut, shipPut, shipTake, shipValue, siloPut, siloMax } from '../core/idle';
import { CROPS } from '../data/crops';
import { GOODS } from '../data/goods';
import { itemEmoji, itemIcon, itemName } from '../data/items';
import { ANIMALS, BARN_KINDS, HOME_NAME, HOUSES, KIND_BUILD, PEN_NAME, HATCH_DAYS, CHICK_DAYS, SKILLS, SKILL_PERKS, SMITH_Q, TOOLS, TOOL_TIER, XP_NEED, type AnimalKind, type SkillId, type ToolId } from '../data/nature';
import { HOME_DISHES, MAT_CRAFTS, RECIPES } from '../data/recipes';
import { moneyText } from '../core/calendar';
import { animalPrice, barnLv, coopCap, coopLv, buyAnimal, buyGrass, buyLeaf, feedHome, silkCap, isBarnKind, kindCap, kindCount, kindHome, LEAF_PRICE, hatchEgg, hatchMany, hatchSlots, homeCount, isChick, isGift, sellAnimal, takeEggs, nestEggs, nestMax, nestText, type PenId } from '../core/animals';
import { canMake, cook, eat, tonicTag, houseCost, orderHouse, orderTool, smithOpen, smithTurnIn, toolBy, toolCost, toolEffect } from '../core/craft';
import { canMax, maxEnergy, toolLv } from '../core/farm';
import { off } from '../core/town';
import { BUYERS, KIND_NAME, buySeed, buyerGoods, payDebt, seedStock, sell, sellAll, sellPrice } from '../core/shop';
import { skillLv } from '../core/skills';
import type { GameState } from '../core/state';
import { ASSET_BASE } from '../render/images';
import { banner, closeSheet, h, sheet, toast, type SheetBtn } from '../ui/ui';
import { spendPanel } from './spend';
import { decorRows, haggleRow, mayorBoard, research, type TownHost } from './town';
import { seedPrice } from '../core/shop';
import { fits, shopTakes } from '../core/business';
import { SHOP_TYPES, type ShopType } from '../data/town';
/* 這樣東西哪種店收（自己開的店）：背簍點東西時提示 */
function shopsFor(S: GameState, k: string): string {
  if (GOODS[k]?.kind === 'relic') return '\n古物：鎮上廣場古董攤當場收；擺自己的珍寶閣賣得更貴但很慢';
  if (!Object.keys(S.shops).length || !GOODS[k]?.sell) return '';
  const t = (Object.keys(SHOP_TYPES) as ShopType[]).filter((x) => shopTakes(x, k)).map((x) => SHOP_TYPES[x].name);
  return '\n自己的店：' + (t.length ? t.join('、') + '收' : '沒有店收（食材和材料放出貨箱，或賣給鎮上店家）');
}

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
/* 小問號：說明先收起來，想看再點開 */
export function qmark(info: string): [HTMLElement, HTMLElement] {
  const box = h('small', { class: 'qinfo', hidden: '' }, info), q = h('button', { class: 'q', 'aria-label': '說明' }, '?');
  q.onclick = (e) => { e.stopPropagation(); box.hidden = !box.hidden; q.classList.toggle('on', !box.hidden); };
  return [q, box];
}
export function qrow(label: string | HTMLElement, sub: string, info: string, ...btns: HTMLElement[]) {
  const [q, box] = qmark(info);
  return h('div', { class: 'row3' }, h('span', {}, label, ' ', q, ...(sub ? [h('br'), h('small', {}, sub)] : []), box), h('span', { class: 'row2' }, ...btns));
}
/* 標題旁邊放問號 */
export function qhead(title: string, info: string) { const [q, box] = qmark(info); return h('div', { class: 'qhead' }, h('h3', {}, title, ' ', q), box); }
/* 點了才選數量：滑桿拖、直接打數字、－／＋／最多（12-19 她要滑桿或直接輸入），按「做 N 份」；有 show 就先跑一段製作畫面再回去 */
export interface MakeShow { ins: string[]; out: string; kind: 'cook' | 'craft'; }
export function qtyPick(title: string, info: HTMLElement | string, max: number, make: (n: number) => string | void, back: () => void, show?: MakeShow) {
  let n = 1; max = Math.max(1, Math.floor(max));
  const num = h('input', { class: 'qtyn', type: 'number', inputmode: 'numeric', min: '1', max: String(max), value: '1', 'aria-label': '數量' }) as HTMLInputElement;
  const bar = h('input', { class: 'qtybar', type: 'range', min: '1', max: String(max), step: '1', value: '1', 'aria-label': '數量滑桿' }) as HTMLInputElement;
  if (max <= 1) bar.disabled = true;
  const body = h('div', {}, typeof info === 'string' ? h('p', { class: 'pr' }, info) : info, h('p', { class: 'pr' }, '最多可以做 ' + max + ' 份'));
  const label = () => { const b = document.querySelector('#sheet .btns button') as HTMLElement | null; if (b) b.textContent = '做 ' + n + ' 份'; };
  const set = (v: number, typing = false) => {
    n = Math.max(1, Math.min(max, Math.round(v) || 1));
    bar.value = String(n); if (!typing || num.value !== '') num.value = String(n);
    label();
  };
  bar.oninput = () => set(+bar.value);
  num.oninput = () => { if (num.value === '') return; set(+num.value, true); };   /* 打字途中清空先不跳回 1 */
  num.onblur = () => set(+num.value || n);
  num.onfocus = () => num.select();
  num.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); (document.querySelector('#sheet .btns button') as HTMLElement | null)?.click(); } };
  body.append(h('div', { class: 'qty' }, btn('－', () => set(n - 1)), num, btn('＋', () => set(n + 1)), btn('最多', () => set(max))), bar);
  sheet(title, body, [{ text: '做 1 份', cls: 'main', onClick: () => {
    set(+num.value || n);
    const msg = make(n);
    if (show) { makeShow(title, show, msg || '', back); return false; }
    if (msg) toast(msg);
    setTimeout(back, 0);
  } }, { text: '← 上一頁', cls: 'ghost', onClick: () => { setTimeout(back, 0); } }]);
}
/* 製作畫面（她 12-17：做菜最好跑個製作畫面）：材料一樣樣下鍋 → 翻炒冒煙 → 出鍋；約 2 秒，按「略過」直接看結果。東西在按下時就做好了，畫面只是過程 */
const STEPS: Record<MakeShow['kind'], string[]> = { cook: ['備料……', '下鍋！滋——', '翻炒中……', '起鍋！'], craft: ['備料……', '敲敲打打……', '再修一修……', '完成！'] };
export function makeShow(title: string, show: MakeShow, msg: string, back: () => void) {
  const ins = show.ins.slice(0, 5), steps = STEPS[show.kind], T = 520;
  const pot = h('div', { class: 'mk-pot ' + show.kind }, h('span', { class: 'mk-base' }, show.kind === 'cook' ? '🍲' : '🧰'),
    ...ins.map((k, i) => { const e = h('span', { class: 'mk-in' }, icon(k)); e.style.animationDelay = i * (T / Math.max(1, ins.length)) + 'ms'; return e; }),
    ...[0, 1, 2].map((i) => { const e = h('span', { class: 'mk-steam' }, show.kind === 'cook' ? '💨' : '✨'); e.style.animationDelay = (T + i * 300) + 'ms'; return e; }),
    show.kind === 'cook' ? h('span', { class: 'mk-fire' }, '🔥') : h('span', { class: 'mk-fire' }, '🔨'));
  const say = h('p', { class: 'mk-say' }, steps[0]), bar = h('div', { class: 'mk-bar' }, h('i')), body = h('div', { class: 'mk' }, pot, say, bar);
  let done = false; const timers: number[] = [];
  const finish = () => {
    if (done) return; done = true; timers.forEach(clearTimeout);
    const got = h('div', { class: 'mk-done' }, icon(show.out), h('p', {}, msg || '做好了！'));
    sheet(title, got, [{ text: '好', cls: 'main', onClick: () => { setTimeout(back, 0); } }]);
  };
  steps.forEach((t, i) => { if (i) timers.push(window.setTimeout(() => { if (!done) say.textContent = gx(t); }, i * T)); });
  timers.push(window.setTimeout(finish, steps.length * T));
  sheet(title, body, [{ text: '略過', cls: 'ghost', onClick: () => { finish(); return false; } }]);
}
/* 同一個面板重畫：按鈕按了不關掉 */
/* back：從家計簿進來的（12-19 她：設定完要回家計簿主頁，不要整個關掉）→ 底下只有「← 回家計簿」 */
export function live(title: string, draw: (body: HTMLElement, redraw: () => void) => void, extra: SheetBtn[] = [], back?: () => void) {
  const body = h('div');
  for (const k in tabAt) delete tabAt[k];   /* 新打開的店從第一頁開始；在店裡按來按去（重畫）才留在同一頁 */
  const redraw = () => { body.innerHTML = ''; draw(body, redraw); };
  redraw();
  sheet(title, body, back ? [{ text: '← 回家計簿', cls: 'main', onClick: () => { setTimeout(back, 0); } }] : extra.concat([{ text: '關閉', cls: 'ghost' }]));
}

/* 長面板分頁（12-18 整理）：重畫時留在同一頁 */
const tabAt: Record<string, string> = {};
export function shopTabs(key: string, list: [string, string][], body: HTMLElement, redraw: () => void): string {
  const cur = list.some(([k]) => k === tabAt[key]) ? tabAt[key] : list[0][0];
  body.append(h('div', { class: 'modes ' + (list.length === 2 ? 'two' : 'three') }, ...list.map(([k, t]) => { const b = btn(t, () => { tabAt[key] = k; redraw(); }); if (k === cur) b.className = 'main'; return b; })));
  return cur;
}

/* 售價說明（12-18 她要賣東西看得到售價）：一個多少、扣掉「留 N」全賣共多少 */
export function priceNote(S: GameState, k: string, unit: number, box?: number): string {
  const keep = box === undefined ? S.keep[k] || 0 : 0, n = Math.max(0, (box ?? S.bag[k] ?? 0) - keep);
  return '一個 ' + unit + ' 文' + (n > 1 ? '・' + (box === undefined ? '全賣 ' : '共 ') + moneyText(unit * n) : '') + (keep ? '・留 ' + keep : '');
}

/* ---------- 收購區塊：每家店收的種類 ---------- */
export function buyBlock(g: Host, shop: string, body: HTMLElement, redraw: () => void) {
  const S = g.S, list = buyerGoods(S, shop);
  body.append(h('h3', {}, '收購'), h('p', { class: 'pr' }, '收' + BUYERS[shop].map((k) => KIND_NAME[k]).join('、') + '，當場付錢。'));
  if (!list.length) { body.append(h('p', { class: 'pr' }, '背簍裡沒有這家收的東西。')); return; }
  const total = list.reduce((t, k) => t + sellPrice(S, k) * Math.max(0, S.bag[k] - (S.keep[k] || 0)), 0);
  body.append(btn('全部賣掉（共 ' + moneyText(total) + '）', () => { const r = sellAll(S, shop); toast(r.n ? '賣了 ' + r.n + ' 件，' + moneyText(r.got) : '都設定要留著'); g.updateHud(); redraw(); }));
  const grid = h('div', { class: 'grid' });
  for (const k of list) {
    const el = h('div', { class: 'item' }, icon(k), itemName(k) + ' ×' + S.bag[k], h('br'), h('small', {}, priceNote(S, k, sellPrice(S, k))));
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
  live('🌱 青禾種子鋪', (body, redraw) => {
    body.append(h('p', {}, '手上有 ' + moneyText(S.money) + '。'));
    const tab = shopTabs('seed', [['seed', '🌱 種子'], ['tree', '🌳 樹苗・花木'], ['sell', '💰 收購']], body, redraw);
    if (tab !== 'sell') haggleRow(g, 'seed', false, () => seedShop(g), body);
    if (tab === 'seed') {
      body.append(h('h3', {}, '買種子（這季種得活的）'));
      const g1 = h('div', { class: 'grid' });
      for (const c of seedStock(S)) {
        const el = h('div', { class: 'item' }, icon(c), CROPS[c].name + '種子', h('br'), h('small', {}, seedPrice(S, c) + ' 文・' + CROPS[c].days + ' 天熟'), h('br'), h('small', {}, '種子 ' + (S.bag['seed_' + c] || 0) + ' 包・收成有 ' + (S.bag[c] || 0)));
        el.append(h('div', { class: 'row2' }, btn('買 1', () => { if (!buySeed(S, c, 1)) toast('錢不夠'); g.updateHud(); redraw(); }), btn('買 5', () => { if (!buySeed(S, c, 5)) toast('錢不夠'); g.updateHud(); redraw(); }), btn('買 20', () => { if (!buySeed(S, c, 20)) toast('錢不夠'); g.updateHud(); redraw(); })));
        g1.appendChild(el);
      }
      if (!g1.children.length) body.append(h('p', { class: 'pr' }, '冬天地凍，這季沒有種子可以賣。'));
      body.append(g1);
    }
    if (tab === 'tree') {
      const saps = seedSaplings(S);   /* 12-18 開墾果園後：桃樹、柑橘樹苗 */
      if (saps.length) { body.append(h('h3', {}, '果樹苗（種在果園）')); for (const f of saps) body.append(row(h('span', {}, icon('sap_' + f), itemName('sap_' + f)), moneyText(FRUITS[f].sap) + '・' + FRUITS[f].seasons.map((x) => '春夏秋冬'[x]).join('、') + '天結果・有 ' + (S.bag['sap_' + f] || 0),
        btn('買 1', () => { if (!buySapling(S, f, 1)) toast('錢不夠'); g.updateHud(); redraw(); }, S.money < FRUITS[f].sap))); }
      else body.append(h('p', { class: 'pr' }, '果樹苗要等公輸木匠鋪開墾果園以後才有賣。'));
      flowerSeedRows(g, body, redraw);
      decorRows(g, 'seed', body, redraw);
    }
    if (tab === 'sell') buyBlock(g, 'seed', body, redraw);
  }, [{ text: '和青禾聊天', onClick: () => { setTimeout(() => g.talkTo('seed'), 0); } }]);
}

/* ---------- 牧歌商行：動物、草料、賣動物、收蛋奶毛 ---------- */
const COOP_KINDS = ['chicken', 'duck', 'goose', 'rabbit', 'pigeon'] as AnimalKind[];
/* 住滿了要告訴玩家去哪擴建（12-19 她以為蠶房沒有新增：擴建在木匠鋪，商行沒寫找不到） */
function moreRoom(S: GameState, k: AnimalKind): string {
  const up = isBarnKind(k) ? (S.builds.barn3 ? '' : S.builds.barn2 ? 'barn3' : 'barn2') : ANIMALS[k].home === 'coop' ? (S.builds.coop3 ? '' : S.builds.coop2 ? 'coop3' : 'coop2') : ANIMALS[k].home === 'silk' ? (S.builds.silkroom3 ? '' : S.builds.silkroom2 ? 'silkroom3' : 'silkroom2') : '';
  return up ? '，到公輸木匠鋪「房子・設施」蓋「' + FACILITIES[up].name + '」就能多養' : '';
}
export function ranchShop(g: Host) {
  const S = g.S;
  live('🐄 牧歌商行', (body, redraw) => {
    const pens = BARN_KINDS.map((k) => PEN_NAME[k] + ' ' + (KIND_BUILD[k] && !S.builds[KIND_BUILD[k]] ? '還沒蓋' : kindCount(S, k) + '／' + kindCap(S, k))).join('、');
    body.append(h('p', {}, '手上有 ' + moneyText(S.money) + '。雞舍（' + coopLv(S) + ' 級，每種各 ' + coopCap(S) + ' 隻）' + COOP_KINDS.filter((k) => kindCount(S, k)).map((k) => ANIMALS[k].name + ' ' + kindCount(S, k)).join('、') + '；大穀倉（' + barnLv(S) + ' 級）' + pens + '；蠶房 ' + (S.builds.silkroom ? homeCount(S, 'silk') + '／' + silkCap(S) : '還沒蓋') + '。'));
    const tab = shopTabs('ranch', [['buy', '🐣 買動物'], ['feed', '🌾 草料・賣動物'], ['sell', '💰 收購']], body, redraw);
    if (tab !== 'sell') haggleRow(g, 'ranch', false, () => ranchShop(g), body);
    if (tab === 'buy') body.append(h('h3', {}, '買動物'));
    if (tab === 'buy') for (const k of Object.keys(ANIMALS) as AnimalKind[]) {
      const d = ANIMALS[k], need = KIND_BUILD[k], nb = !!need && !S.builds[need], full = kindCount(S, k) >= kindCap(S, k), home = kindHome(k);
      body.append(row(h('span', {}, d.name), (nb ? '' : '現在 ' + kindCount(S, k) + (isFinite(kindCap(S, k)) ? '／最多 ' + kindCap(S, k) : '') + (k === 'bee' ? ' 箱・' : ' 隻・')) + off(S, 'ranch', d.price) + ' 文・住' + home + '・' + (d.nofeed ? '不用餵，' : k === 'silkworm' ? '吃桑葉，' : '') + '每 ' + d.every + ' 天出' + GOODS[d.product].name + (nb ? '（要先到公輸木匠鋪蓋' + (PEN_NAME[k] || HOME_NAME[d.home]) + '）' : full ? '（住滿了' + moreRoom(S, k) + '）' : ''),
        btn('買', () => { const e = buyAnimal(S, k); toast(e || (k === 'bee' ? '蜂箱收進「布置」了：回農場打開布置自己擺，擺好就開始釀蜜' : d.name + '送到妳家' + home + '了')); g.updateHud(); g.save(); redraw(); }, full || nb)));
    }
    if (tab === 'feed') body.append(h('h3', {}, '草料・桑葉'), row('草料 10 份', off(S, 'ranch', 80) + ' 文・放進飼料槽餵動物（有 ' + (S.bag.grass || 0) + '）', btn('買', () => { if (!buyGrass(S, 10)) toast('錢不夠'); g.updateHud(); redraw(); }), btn('買 100', () => { if (!buyGrass(S, 100)) toast('錢不夠'); g.updateHud(); redraw(); })),
      row('桑葉 10 片', off(S, 'ranch', LEAF_PRICE * 10) + ' 文・蠶吃的，後山桑樹春夏秋也採得到（有 ' + (S.bag.mulberry_leaf || 0) + '）', btn('買', () => { if (!buyLeaf(S, 10)) toast('錢不夠'); g.updateHud(); redraw(); })));
    if (tab === 'feed' && S.animals.length) {
      body.append(h('h3', {}, '賣動物'), h('p', { class: 'pr how' }, '越親的動物賣越好（好感每 20 點 +10%）。賣回商行，秦牧歌會幫牠找個好人家。'));
      for (const a of S.animals) body.append(isGift(a) ? row(a.name + '（見面禮）', '好感 ' + a.love + '・秦牧歌送的，不賣') : row(a.name + (isChick(a) ? '（小雞，還要 ' + a.baby + ' 天）' : a.bag ? '（收著還沒擺）' : ''), '好感 ' + a.love + '・賣 ' + animalPrice(a) + ' 文',
        btn('賣', () => { if (confirmTwice('sell' + a.id)) { toast('收下了，' + moneyText(sellAnimal(S, a.id)) + '。牠會過得很好的。'); g.updateHud(); g.save(); } else toast('再按一次確定賣掉' + a.name); redraw(); })));
    }
    if (tab === 'sell') buyBlock(g, 'ranch', body, redraw);
  }, [{ text: '和秦牧歌聊天', onClick: () => { setTimeout(() => g.talkTo('ranch'), 0); } }]);
}
let armed = '', armedAt = 0;
export function confirmTwice(key: string): boolean { const now = Date.now(); if (armed === key && now - armedAt < 4000) { armed = ''; return true; } armed = key; armedAt = now; return false; }

/* ---------- 工具升級列（鐵匠：鋤頭水壺斧頭十字鎬；木匠：釣竿捕蟲網） ---------- */
function toolRows(g: Host, who: 'smith' | 'carpenter', body: HTMLElement, redraw: () => void) {
  const S = g.S, nm = who === 'carpenter' ? '公輸妍' : '鐵英姊';
  body.append(h('h3', {}, '升級工具'), h('p', { class: 'pr how' }, who === 'carpenter' ? '材料夠就當場做好。' : '交給' + nm + '後今天照常用舊的，明天早上送到。一次一把。'));
  for (const k of (Object.keys(TOOLS) as ToolId[]).filter((k) => toolBy(k) === who)) {
    const lv = toolLv(S, k), T = TOOLS[k];
    if (S.toolSend?.k === k) { body.append(row(T.ic + ' ' + TOOL_TIER[S.toolSend.lv] + T.name, nm + '打造中，明天早上送到')); continue; }
    if (!lv) { body.append(row(T.ic + ' ' + T.name, '還沒有' + T.name + '，拿到以後才能升級')); continue; }
    if (lv >= 4) { body.append(row(T.ic + ' 玉' + T.name, '已經是最好的了！' + toolEffect(k, 4))); continue; }
    const c = toolCost(S, k)!;
    body.append(row(T.ic + ' ' + TOOL_TIER[lv] + ' → ' + TOOL_TIER[lv + 1] + T.name, GOODS[c.ore].name + ' ' + (S.bag[c.ore] || 0) + '／' + c.n + '・' + moneyText(c.money) + '・升級後' + toolEffect(k, lv + 1),
      btn('交給' + nm, () => { const e = orderTool(S, k); toast(e || (who === 'carpenter' ? '🔧 好了，拿去！' + TOOL_TIER[lv + 1] + T.name + '：' + toolEffect(k, lv + 1) + '。' : '交給我，明天早上送去！')); g.updateHud(); g.save(); redraw(); })));
  }
}
export function smithShop(g: Host) {
  const S = g.S;
  live('⚒ 鐵匠鋪', (body, redraw) => {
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
  live('🪚 公輸木匠鋪', (body, redraw) => {
    const c = houseCost(S), H = HOUSES[S.houseLv];
    const tab = shopTabs('carpenter', [['build', '🏠 房子・設施'], ['tool', '🔧 工具'], ['decor', '🏮 家具']], body, redraw);
    haggleRow(g, 'carpenter', false, () => carpenterShop(g), body);
    if (tab === 'tool') toolRows(g, 'carpenter', body, redraw);
    if (tab === 'decor') decorRows(g, 'carpenter', body, redraw);
    if (tab !== 'build') return;
    body.append(h('h3', {}, '房子：' + H.name + '（' + S.houseLv + '／5 級）'), h('p', { class: 'pr' }, H.desc));
    if (S.upgradeDay) body.append(h('p', {}, '🏗 工匠正在蓋，明天早上就好。'));
    else if (c) {
      const N = HOUSES[S.houseLv + 1];
      body.append(row('擴建成' + N.name, '木料 ' + (S.bag.wood || 0) + '／' + c.wood + '・石料 ' + (S.bag.stone || 0) + '／' + c.stone + '・' + moneyText(c.money) + (c.ore ? '・' + GOODS[c.ore].name + ' ' + (S.bag[c.ore] || 0) + '／' + c.oreN : '') + '。' + N.desc,
        btn('請她蓋', () => { const e = orderHouse(S); if (e) { toast(e); return; } g.rebuild(); banner('🏠 公輸妍帶著工匠一口氣蓋好了！擴建成' + HOUSES[S.houseLv].name + '。' + HOUSES[S.houseLv].desc); g.updateHud(); g.save(); redraw(); })));
    }
    facilityRows(g, body, redraw);
  }, [{ text: '和公輸妍聊天', onClick: () => { setTimeout(() => g.talkTo('carpenter'), 0); } }]);
}
export function mayorOffice(g: Host) {
  const S = g.S;
  live('🏛 鎮長府', (body, redraw) => {
    body.append(h('p', {}, S.debt > 0 ? '還欠鎮長府 ' + moneyText(S.debt) + (S.story.credit ? '（安家錢 1 萬，加上開第一家店時賒的鋪面錢 ' + moneyText(S.story.credit) + '，扣掉已經還的）' : '（安家錢）') + '。手上有 ' + moneyText(S.money) + '。不收利息、不限期限。' : '鎮長府的帳已經還清了。'));
    /* 她 12-17：「能還多少還多少」一按把身上的錢全吸光很坑 → 改成只還按鈕上寫的數目，還清要錢夠才出現 */
    const repay = (n: number) => { if (S.money < n) { toast('手上的錢不夠 ' + moneyText(n)); return; } const p = payDebt(S, n); toast('還了 ' + moneyText(p) + (S.debt > 0 ? '，還欠 ' + moneyText(S.debt) : '，全部還清了！')); g.updateHud(); g.afterRepay(); redraw(); };
    if (S.debt > 0) body.append(h('div', { class: 'row2' }, btn('還 1 貫', () => repay(Math.min(1000, S.debt)), S.money < Math.min(1000, S.debt)), btn('還 5 貫', () => repay(Math.min(5000, S.debt)), S.money < Math.min(5000, S.debt)),
      ...(S.money >= S.debt ? [btn('一次還清 ' + moneyText(S.debt), () => repay(S.debt))] : [])));
    mayorBoard(g, body, redraw);
  }, [{ text: '🏮 建設與請客（花錢的地方）', onClick: () => { setTimeout(() => spendPanel(g), 0); } }, { text: '和鎮長說話', onClick: () => { setTimeout(() => g.talkTo('mayor'), 0); } }]);
}

/* ---------- 家裡：床、灶台、匾額（擴建說明） ---------- */
export function bed(g: Host) {
  sheet('🛏 床', '要睡了嗎？睡覺會到明天早上、自動存檔。', [
    { text: '睡覺（到明天）', cls: 'main', onClick: () => { setTimeout(() => g.sleep(false), 0); } },
    { text: '存檔', onClick: () => { g.save(false); } },
    { text: '還不睏', cls: 'ghost' }
  ]);
}
/* 灶台：分類分頁（預設「做得出來」），材料不夠的排後面變灰；說明收在問號裡。
   12-19 她：食物一律在灶台做——研究台學會的現代料理、磨麵粉也在這裡（合成書只剩手工、材料、現代手工） */
const DISH_CAT: [string, string, (k: string, need: Record<string, number>) => boolean][] = [
  ['補品', '💪', (k) => !!HOME_DISHES[k].tonic],
  ['夏日冰品', '🍧', (_k, n) => !!(n.ice)],   /* 12-19 海邊小屋 */
  ['豆腐豆漿', '🫘', (k, n) => !!n.tofu || k === 'hotsoy'],   /* 12-19 黃豆後續 */
  ['果園與洋味', '🍷', (k) => ['redbeef', 'mulled', 'pepsteak', 'applepie', 'cherrycake', 'peachsoup', 'orangeduck', 'fruitplate'].includes(k)],
  ['甜品茶飲', '🍯', (k) => ['pearp', 'jam', 'htea', 'roastc', 'shuangpi', 'hcake', 'cococake'].includes(k)],
  ['飯麵點心', '🍚', (_k, n) => !!(n.rice || n.flour)],
  ['魚鮮海味', '🐟', (_k, n) => Object.keys(n).some((x) => x.startsWith('fish_') || ['crab', 'seaweed', 'lobster', 'shrimp'].includes(x))],
  ['肉料理', '🍗', (_k, n) => Object.keys(n).some((x) => x.startsWith('meat_'))],
  ['家常小菜', '🥬', () => true]
];
const MODERN_CAT = '現代料理', MAT_CAT = '麵粉豆腐醬油';
const dishCat = (k: string) => DISH_CAT.find(([, , f]) => f(k, HOME_DISHES[k].need))![0];
type KEnt = { key: string; name: string; need: Record<string, number>; out: number; cat: string; extra: string; detail: string; make: (n: number) => number };
function kitchenEnts(S: GameState): KEnt[] {
  const home = Object.keys(HOME_DISHES).map((k): KEnt => {
    const r = HOME_DISHES[k];
    return { key: 'h_' + k, name: r.name, need: r.need, out: 1, cat: dishCat(k), extra: '・體力 ' + r.stam + (r.tonic ? '・' + tonicTag(S, 'h_' + k) : ''), detail: '吃了體力 +' + r.stam + '・賣 ' + r.sell + ' 文' + (r.tonic ? '・' + tonicTag(S, 'h_' + k) : ''), make: (n) => cook(S, k, n) };
  });
  const modern = S.recipes.filter((k) => RECIPES[k] && isModernFood(k)).map((k): KEnt => {
    const r = RECIPES[k], gd = GOODS['m_' + k];
    return { key: 'm_' + k, name: r.name, need: r.need, out: r.out, cat: MODERN_CAT, extra: (r.out > 1 ? '・一次 ' + r.out + ' 份' : '') + (gd?.stam ? '・體力 ' + gd.stam : ''),
      detail: (r.out > 1 ? '一次做出 ' + r.out + ' 份・' : '') + (gd?.stam ? '吃了體力 +' + gd.stam + '・' : '') + '賣 ' + (gd?.sell || r.sell) + ' 文', make: (n) => { let m = 0; for (let i = 0; i < n; i++) m += makeRecipe(S, k, false); return m; } };
  });
  const MILL = { flour: ['・做包子麵點用', '麵粉是做包子、麵、蛋糕的材料'], soy: ['・大阪燒、滷肉飯用', '黃豆醬油是大阪燒、滷肉飯、照燒雞、滷豆乾的材料'], tofu: ['・豆腐湯、麻婆豆腐用', '豆腐是香煎豆腐、豆腐湯、滷豆乾、麻婆豆腐的材料'] } as const;
  const mill = (['flour', 'soy', 'tofu'] as const).map((k): KEnt => ({ key: MAT_CRAFTS[k].out, name: MAT_CRAFTS[k].name, need: MAT_CRAFTS[k].need, out: 1, cat: MAT_CAT, extra: MILL[k][0], detail: MILL[k][1], make: (n) => { let m = 0; for (let i = 0; i < n; i++) m += makeMat(S, k, false); return m; } }));
  /* 12-19 她：冰塊只能在夏天小屋做很難懂 → 研發製冰法後灶台四季都能做（不用材料，一天 5 次，跟小屋共用） */
  const ice: KEnt = { key: 'ice', name: '製冰', need: {}, out: ICE_N, cat: '夏日冰品', extra: hasIce(S) ? '・一次 ' + ICE_N + ' 塊・今天還能 ' + iceLeft(S) + ' 次' : '・要先在研究台研發「製冰法」', detail: '', make: () => 0 };
  return [...modern, ...home, ice, ...mill];
}
let kitchenTab = '', kitchenMode: 'home' | 'modern' = 'home';
/* 灶台分兩頁（12-19 她）：🍳 一般料理（家常菜、補品、磨麵粉）／✨ 穿越者研究（研究台學會的現代料理＋還沒學的） */
export function kitchen(g: Host) {
  const S = g.S;
  live('🍳 灶台', (body, redraw) => {
    const all = kitchenEnts(S);
    const modes = h('div', { class: 'modes two' }, ...([['home', '🍳 一般料理'], ['modern', '✨ 穿越者研究']] as const).map(([k, t]) => { const b = btn(t, () => { kitchenMode = k; redraw(); }); if (kitchenMode === k) b.className = 'main'; return b; }));
    body.append(modes);
    const card = (e: KEnt, ok: boolean) => {
      if (e.key === 'ice') {   /* 製冰：不用材料，點一下做一次 */
        const el = h('div', { class: 'item' + (ok ? ' tap' : ' dim') }, icon('ice'), e.name, h('br'), h('small', {}, '不用材料' + e.extra));
        if (ok) el.onclick = () => { toast(makeIce(S)); g.updateHud(); g.save(); redraw(); };
        return el;
      }
      const el = h('div', { class: 'item' + (ok ? '' : ' dim') }, icon(e.key), e.name, h('br'), h('small', {}, Object.keys(e.need).map((n) => itemName(n) + e.need[n] + '（' + (S.bag[n] || 0) + '）').join('、') + e.extra));
      if (ok) { el.classList.add('tap'); el.onclick = () => qtyPick('🍳 ' + e.name, h('div', {}, icon(e.key), h('p', { class: 'pr' }, '一次要：' + Object.keys(e.need).map((n) => itemName(n) + ' ' + e.need[n] + '（有 ' + (S.bag[n] || 0) + '）').join('、') + '\n' + e.detail)),
        timesCan(S, e.need), (n) => { const m = e.make(n); g.save(); return '做好了 ' + m + ' 份' + e.name + '！'; }, () => kitchen(g), { ins: Object.keys(e.need), out: e.key, kind: 'cook' }); }
      return el;
    };
    if (kitchenMode === 'modern') {
      const learned = all.filter((e) => e.cat === MODERN_CAT), can = learned.filter((e) => canMake(S, e.need));
      body.append(qhead('穿越者研究的現代料理（學會 ' + learned.length + '）', '爆米花、珍珠奶茶這些現代料理，要先按下面「研究台」跟懂行的人一起研究，學會就能在這裡做。賣得比家常菜好，自己的店擺了客人也多。'));
      if (learned.length) body.append(h('div', { class: 'grid' }, ...learned.slice().sort((a, b) => Number(can.includes(b)) - Number(can.includes(a))).map((e) => card(e, can.includes(e)))));
      else body.append(h('p', { class: 'pr' }, '還沒學會任何現代料理。按下面「📒 研究台」看看能跟誰一起研究。'));
      const rest = Object.keys(RECIPES).filter((k) => isModernFood(k) && !S.recipes.includes(k));
      if (rest.length) body.append(h('details', { class: 'fold' }, h('summary', {}, '還沒學的（' + rest.length + '）'), h('div', { class: 'grid' }, ...rest.map((k) => h('div', { class: 'item dim' }, icon('m_' + k), RECIPES[k].name, h('br'), h('small', {}, '到研究台學'))))));
      return;
    }
    const ok = (e: KEnt) => (e.key === 'ice' ? hasIce(S) && iceLeft(S) > 0 : canMake(S, e.need));
    const ents = all.filter((e) => e.cat !== MODERN_CAT), can = ents.filter(ok);
    const cats: [string, string][] = [...DISH_CAT.map(([n, ic]) => [n, ic] as [string, string]).reverse(), [MAT_CAT, '🌾']];
    const tab = kitchenTab && (kitchenTab === 'can' || cats.some(([n]) => n === kitchenTab)) ? kitchenTab : 'can';
    const chip = (id: string, label: string) => { const b = btn(label, () => { kitchenTab = id; redraw(); }); if (tab === id) b.className = 'main'; return b; };
    body.append(h('div', { class: 'chips' }, chip('can', '✅ 做得出來 ' + can.length), ...cats.map(([n, ic]) => chip(n, ic + ' ' + n))));
    body.append(qhead(tab === 'can' ? '現在做得出來的菜' : tab, '點做得出來的菜，選要做幾份。吃了回體力，也可以拿去酒館、自己開的小吃攤賣，或送人。補品第一次吃，體力上限永久 +5。現代料理在上面「✨ 穿越者研究」。括號裡是背簍現有的數量。'));
    const list = (tab === 'can' ? can : ents.filter((e) => e.cat === tab)).slice().sort((a, b) => Number(can.includes(b)) - Number(can.includes(a)));
    if (!list.length) { body.append(h('p', { class: 'pr' }, tab === 'can' ? '背簍裡的材料還不夠做任何一道。點上面的分類看看各道菜要什麼材料。' : '這一類還沒有。')); return; }
    body.append(h('div', { class: 'grid' }, ...list.map((e) => card(e, can.includes(e)))));
  }, [{ text: '📒 研究台（穿越者筆記）', onClick: () => { setTimeout(() => research(g as TownHost, 'dish', () => kitchen(g)), 0); } }]);
}
export function plaque(g: Host) {
  const S = g.S, H = HOUSES[S.houseLv], c = houseCost(S);
  sheet(H.name + '（' + S.houseLv + '／5 級）', H.desc + '\n\n' + (c ? '想擴建，到桃源鎮的公輸木匠鋪找公輸妍。下一級要木料 ' + c.wood + '、石料 ' + c.stone + '、' + moneyText(c.money) + (c.ore ? '、' + GOODS[c.ore].name + ' ' + c.oreN : '') + '。' : '已經是桃源鎮最漂亮的房子了。'));
}
export function nest(g: Host) {
  const S = g.S;
  live('🥚 雞窩', (body, redraw) => {
    const all = nestEggs(S);
    body.append(h('p', {}, '雞窩裡有' + nestText(S) + '（' + all + '／' + nestMax(S) + '）。' + (all >= nestMax(S) ? '滿了，不會再多下了！' : '')),
      h('p', { class: 'pr how' }, '吃飽的大雞、鴨每天各下 1 顆蛋到雞窩（雞沒餵也有三成機會，鴨要吃飽才下），滿 ' + nestMax(S) + ' 顆就停（雞舍擴建會變大）。'),
      btn('全部收走', () => { const t = nestText(S); takeEggs(S); toast('收了' + t + '！'); g.updateHud(); g.save(); redraw(); }, !all),
      h('h3', {}, '🐣 孵蛋（' + S.hatch.length + '／' + hatchSlots(S) + ' 顆）'), h('p', { class: 'pr how' }, '雞蛋直接放進窩裡孵，一個窩 2 顆（擴建雞舍窩會變多）。' + HATCH_DAYS + ' 天孵出小雞；小雞每天吃飽長大一天，' + CHICK_DAYS + ' 天變大雞。'),
      h('p', {}, S.hatch.length ? S.hatch.map((d) => '🥚 還要 ' + d + ' 天').join('　') : '窩裡還沒有在孵的蛋。'),
      btn('放一顆蛋孵化', () => { const e = hatchEgg(S); toast(e || '把蛋放進溫暖的稻草裡……' + HATCH_DAYS + ' 天後見！'); g.save(); redraw(); }, S.hatch.length >= hatchSlots(S)),
      btn('能放的都放', () => { const r = hatchMany(S); toast(r.n ? '放了 ' + r.n + ' 顆蛋進窩裡孵，' + HATCH_DAYS + ' 天後見！' : r.why || ''); g.save(); redraw(); }, S.hatch.length >= hatchSlots(S)));
  });
}

/* ---------- 背簍（可以吃東西）、技能、工具 ---------- */
/* 背簍：依種類分頁（只列有東西的種類），預設全部 */
/* 12-19：分頁＝種子＋data/cats.ts 的 14 類，跟圖鑑、店鋪同一套 */
const BAG_GROUP: [string, string, (k: string) => boolean][] = [
  ['seed', '🌱 種子', (k) => k.startsWith('seed_') || k.startsWith('fseed_')],
  ...CATS.map(([c, name]) => [c, name, (k: string) => catOf(k) === c] as [string, string, (k: string) => boolean])
];
const bagGroup = (k: string) => BAG_GROUP.find(([, , f]) => f(k))![0];
let bagTab = 'all';
export function bag(g: Host) {
  const S = g.S;
  live('🎒 背簍', (body, redraw) => {
    const keys = Object.keys(S.bag).filter((k) => S.bag[k] > 0);
    body.append(h('p', { class: 'pr' }, '體力 ' + S.energy + '／' + maxEnergy(S) + '・水壺 ' + S.water + '／' + canMax(S) + '・' + moneyText(S.money)));
    if (!keys.length) { body.append(h('p', {}, '空空的。')); return; }
    const groups = BAG_GROUP.filter(([id]) => keys.some((k) => bagGroup(k) === id));
    const tab = bagTab === 'all' || bagTab === 'sale' || groups.some(([id]) => id === bagTab) ? bagTab : 'all';
    const chip = (id: string, label: string) => { const b = btn(label, () => { bagTab = id; redraw(); }); if (tab === id) b.className = 'main'; return b; };
    if (groups.length > 1) body.append(h('div', { class: 'chips' }, chip('all', '全部 ' + keys.length), ...groups.map(([id, label]) => chip(id, label)), ...(Object.keys(S.forSale).some((k) => S.bag[k]) ? [chip('sale', '🏷 給掌櫃賣')] : [])));
    const mgrOn = Object.values(S.shops).some((sh) => sh.mgr);
    if (mgrOn) body.append(qhead('🏷 給掌櫃賣', '有掌櫃的店，每天早上會自己從背簍拿標了「🏷」的東西上架（扣掉「留 N」的數量）。沒標的都會留著，掌櫃不會動。點東西就能切換。'));
    const grid = h('div', { class: 'grid' });
    for (const k of keys.filter((k) => tab === 'all' || (tab === 'sale' ? !!S.forSale[k] : bagGroup(k) === tab))) {
      const canEat = !!GOODS[k]?.stam, canTag = mgrOn && Object.values(S.shops).some((sh) => sh.mgr && fits(sh, k));
      const el = h('div', { class: 'item' + (canEat || canTag ? ' tap' : '') }, icon(k), (S.forSale[k] && mgrOn ? '🏷 ' : '') + itemName(k) + ' ×' + S.bag[k], ...(canEat || GOODS[k]?.sell ? [h('br'), h('small', {}, [canEat ? '體力 +' + GOODS[k].stam : '', tonicTag(S, k), GOODS[k]?.sell ? '賣 ' + sellPrice(S, k) + ' 文' : ''].filter(Boolean).join('・'))] : []));
      /* 點了才出選項：吃、給不給掌櫃賣 */
      if (canEat || canTag) el.onclick = () => {
        const btns = [
          ...(canEat ? [{ text: '吃（體力 +' + GOODS[k].stam + '）', cls: 'main', onClick: () => { const m = eat(S, k); if (m) toast(m); g.updateHud(); g.save(); setTimeout(() => bag(g), 0); } }] : []),
          ...(canTag ? [{ text: S.forSale[k] ? '改成自己留著（掌櫃不拿）' : '🏷 給掌櫃賣', onClick: () => { if (S.forSale[k]) delete S.forSale[k]; else S.forSale[k] = 1; g.save(); setTimeout(() => bag(g), 0); } }] : []),
          { text: '← 上一頁', cls: 'ghost', onClick: () => { setTimeout(() => bag(g), 0); } }
        ];
        sheet(itemName(k) + ' ×' + S.bag[k], h('div', {}, icon(k), h('p', { class: 'pr' }, (GOODS[k]?.sell ? '賣價約 ' + sellPrice(S, k) + ' 文' : '') + (canTag ? (S.forSale[k] ? '\n現在：🏷 給掌櫃賣' : '\n現在：自己留著') : '') + shopsFor(S, k))), btns);
      };
      grid.appendChild(el);
    }
    body.append(grid);
  });
}
/* 技能：每項一張小卡（等級、經驗條、下一個能力），點開才看全部能力；工具另一頁 */
export function skills(g: Host, tab: 'skill' | 'tool' = 'skill') {
  const S = g.S, body = h('div');
  const tabs = h('div', { class: 'modes two' }, ...([['skill', '📈 技能'], ['tool', '🧰 工具']] as const).map(([k, t]) => { const b = btn(t, () => { closeSheet(); setTimeout(() => skills(g, k), 0); }); if (tab === k) b.className = 'main'; return b; }));
  body.append(tabs);
  if (tab === 'skill') for (const k of Object.keys(SKILLS) as SkillId[]) {
    const lv = skillLv(S, k), xp = S.skills[k] || 0, next = lv < 10 ? XP_NEED[lv + 1] : 0, prev = XP_NEED[lv] || 0;
    const list = Object.entries(SKILL_PERKS[k]), nx = list.find(([n]) => Number(n) > lv);
    const bar = h('div', { class: 'bar' }, h('i', { style: 'width:' + (lv < 10 ? Math.round(Math.max(0, Math.min(1, (xp - prev) / Math.max(1, next - prev))) * 100) : 100) + '%' }));
    body.append(h('details', { class: 'fold' },
      h('summary', {}, SKILLS[k].ic + ' ' + SKILLS[k].name + ' ' + lv + ' 級', h('small', { class: 'pr' }, lv < 10 ? '經驗 ' + xp + '／' + next : '　滿級'), bar, h('small', { class: 'pr' }, nx ? '下一個：' + nx[0] + ' 級 ' + nx[1] : '全部能力都有了')),
      h('pre', { class: 'pr' }, list.map(([n, t]) => (Number(n) <= lv ? '✓ ' : '　') + n + ' 級：' + t).join('\n'))));
  }
  else for (const k of Object.keys(TOOLS) as ToolId[]) { const lv = toolLv(S, k); body.append(lv ? qrow(TOOLS[k].ic + ' ' + TOOL_TIER[lv] + TOOLS[k].name, '', toolEffect(k, lv)) : row(TOOLS[k].ic + ' ' + TOOLS[k].name, '還沒有')); }
  sheet('📈 技能・工具', body, [{ text: '關閉', cls: 'ghost' }]);
}

/* ---------- 後期放置：出貨箱、收集箱、飼料槽、木匠鋪設施 ---------- */
export function shipPanel(g: Host) {
  const S = g.S;
  live('📦 出貨箱', (body, redraw) => {
    body.append(qhead('箱子裡（明早可得約 ' + shipValue(S) + ' 文）', '放進來的東西，隔天早上商隊照收購價收走、錢直接入帳。放錯了可以取回。背簍裡設了「留 N」的會先留著。'));
    const inBox = Object.keys(S.ship);
    if (inBox.length) body.append(h('div', { class: 'grid' }, ...inBox.map((k) => h('div', { class: 'item' }, icon(k), itemName(k) + ' ×' + S.ship[k], h('br'), h('small', {}, priceNote(S, k, sellPrice(S, k), S.ship[k])), btn('取回', () => { shipTake(S, k); g.save(); redraw(); })))));
    else body.append(h('p', { class: 'pr' }, '還是空的。'));
    const keys = Object.keys(S.bag).filter((k) => S.bag[k] > 0 && canShip(k));
    body.append(h('h3', {}, '從背簍放進去'));
    if (!keys.length) { body.append(h('p', { class: 'pr' }, '背簍裡沒有能賣的東西。')); return; }
    const spare = (k: string) => Math.max(0, (S.bag[k] || 0) - (S.keep[k] || 0));
    body.append(btn('全部放進去（留著的除外）', () => { let n = 0; for (const k of keys) n += shipPut(S, k, spare(k)); toast(n ? '放了 ' + n + ' 件' : '都設定要留著'); g.save(); redraw(); }));
    body.append(h('div', { class: 'grid' }, ...keys.map((k) => h('div', { class: 'item' }, icon(k), itemName(k) + ' ×' + S.bag[k], h('br'), h('small', {}, priceNote(S, k, sellPrice(S, k))),
      h('div', { class: 'row2' }, btn('放 1', () => { shipPut(S, k, 1); g.save(); redraw(); }), btn('全放', () => { shipPut(S, k, spare(k)); g.save(); redraw(); }, !spare(k)))))));
  });
}
export function collectPanel(g: Host) {
  const S = g.S, keys = Object.keys(S.collect);
  sheet('📥 產物收集箱', keys.length ? keys.map((k) => itemName(k) + ' ×' + S.collect[k]).join('、') : '箱子是空的。明天早上動物的產物、雞窩的蛋會自動收進來。',
    keys.length ? [{ text: '全部拿走', cls: 'main', onClick: () => { toast('收了 ' + collectTake(S) + ' 份產物'); g.save(); g.updateHud(); } }, { text: '先放著', cls: 'ghost' }] : [{ text: '好' }]);
}
export function troughPanel(g: Host, home: PenId) {
  const S = g.S, leaf = home === 'silkroom';
  live('🌾 ' + ({ coop: '雞舍', barn: '大穀倉', silkroom: '蠶房' })[home] + '飼料槽', (body, redraw) => {
    const put = (n: number) => { const q = leaf ? leafPut(S, n) : siloPut(S, n); toast(q ? '存了 ' + q + ' 份' : ((leaf ? (S.leafSilo || 0) >= leafMax(S) : S.silo >= siloMax(S)) ? '倉滿了' : '背簍沒有' + (leaf ? '桑葉' : '草料'))); g.save(); redraw(); };
    if (leaf) body.append(qhead('🍃 桑葉 ' + (S.leafSilo || 0) + '／' + leafMax(S) + ' 片', '每晚自動餵還沒吃的蠶。背簍有 ' + (S.bag.mulberry_leaf || 0) + ' 片桑葉。草料倉有 ' + S.silo + ' 份（給雞鴨牛羊豬）。'));
    else body.append(qhead('🌾 草料倉 ' + S.silo + '／' + siloMax(S) + ' 份', '每晚自動餵還沒吃的動物（雞舍、大穀倉共用一個倉；蠶房的蠶另外吃桑葉）。背簍有 ' + (S.bag.grass || 0) + ' 份草料。'));
    body.append(h('div', { class: 'row2' }, btn('存 10 份', () => put(10)), btn('全部存進去', () => put(leaf ? S.bag.mulberry_leaf || 0 : S.bag.grass || 0))));
    body.append(h('h3', {}, '現在就餵'), btn('從背簍拿' + (leaf ? '桑葉' : '草料') + '餵', () => { toast(feedHome(S, home)); g.updateHud(); g.save(); redraw(); }));
  });
}
export function facilityRows(g: Host, body: HTMLElement, redraw: () => void) {
  const S = g.S;
  body.append(h('h3', {}, '農場設施'));
  /* 12-18 整理：能蓋的排前面；要先蓋別的才能蓋的排後面；蓋好的收成最下面一行（點開看） */
  const keys = Object.keys(FACILITIES), done = keys.filter((k) => built(S, k)), locked = keys.filter((k) => !built(S, k) && FACILITIES[k].need && !built(S, FACILITIES[k].need!));
  for (const k of [...keys.filter((k) => !done.includes(k) && !locked.includes(k)), ...locked]) {
    const F = FACILITIES[k];
    if (locked.includes(k)) { body.append(qrow(F.ic + ' ' + F.name, '先蓋好「' + FACILITIES[F.need!].name + '」', F.desc)); continue; }
    body.append(qrow(F.ic + ' ' + F.name, '木料 ' + (S.bag.wood || 0) + '／' + F.wood + '・石料 ' + (S.bag.stone || 0) + '／' + F.stone + (F.ore ? '・' + GOODS[F.ore].name + ' ' + (S.bag[F.ore] || 0) + '／' + F.oreN : '') + '・' + moneyText(F.money), F.desc,
      btn('請她蓋', () => { const e = buildFacility(S, k); toast(e || (k === 'orchard' ? '果園開墾好了！過橋往東南就是：24 個果樹位、西北角有酒窖。樹苗跟西域旅商或種子鋪買。' : k === 'cellar2' || k === 'cellar3' ? '酒窖擴建好了，現在有 ' + kegCap(S) + ' 個酒桶。' : k === 'greenhouse' ? '溫室蓋好了！果樹不是當季也照常每天結果。走進溫室還有 12 個花盆能種花。' : k === 'greenhouse2' ? '溫室加蓋好了！每棵果樹最多能掛 5 顆，溫室裡的花盆變成 30 個。' : k === 'feeder2' ? '草料倉擴建好了！草料能存 400 份、桑葉 200 片。' : k === 'collector2' ? '接好了！明天早上起，果園的果子也會收進牧場門口的收集箱。' : k === 'field2' ? '南田開墾好了！過橋往南就是，記得先清雜草石頭。' : k === 'fold' || k === 'sty' ? '蓋好了！大穀倉裡的' + PEN_NAME[k === 'fold' ? 'sheep' : 'pig'] + '可以用了，到牧歌商行買吧。' : k === 'silkroom' ? '蓋好了！蠶房在家和雞舍中間，現在可以到牧歌商行買蠶了。' : k === 'barn2' || k === 'barn3' ? '擴建好了！大穀倉每一欄現在住得下 ' + (k === 'barn2' ? 6 : 8) + ' 隻。' : k === 'silkroom2' || k === 'silkroom3' ? '擴建好了！蠶房現在放得下 ' + silkCap(S) + ' 箱蠶，到牧歌商行再買吧。' : k === 'coop2' || k === 'coop3' ? '擴建好了！雞舍變大了，雞鴨現在住得下 ' + coopCap(S) + ' 隻。' : '蓋好了！' + F.name + '今晚就開始用。')); g.updateHud(); g.save(); g.rebuild(); redraw(); })));
  }
  if (done.length) body.append(h('details', { class: 'fold' }, h('summary', {}, '✓ 已經蓋好的（' + done.length + '）'), h('p', { class: 'pr' }, done.map((k) => FACILITIES[k].ic + ' ' + FACILITIES[k].name).join('、'))));
}

/* 第 4 段的面板：殺價、委託、金骰坊、黑街、香凝閣、醫館、酒館、攤子、開店、地契、借錢、合成書、研究台、布置、鎮上地圖、換外形 */
import { spendPanel } from './spend';
import { tailor } from './tailor';
import { CROPS } from '../data/crops';
import { GOODS } from '../data/goods';
import { itemName } from '../data/items';
import { LOOKS, genderOf, heroOf, type LookId } from '../data/looks';
import { DECOR, SMITH_Q } from '../data/nature';
import { HANDCRAFTS, HIVE_CRAFT, MAT_CRAFTS, RECIPES, RESEARCH_SCENE, TECHS } from '../data/recipes';
import { DRAMA, dramaLines } from '../data/drama';
import { memoNote } from '../core/memo';
import { DEEDS, DEED_SAY, TRADE_NAME, deedBaseRent, DICE_BETS, DICE_CHIPS, LOTS, VENTURE_MIN, VENTURE_ROUTES, MEAT_STALL, SHOP_FAN, SHOP_PRICE, SHOP_TYPES, STALL_TALK, type PriceLine, type ShopType } from '../data/town';
import { moneyText } from '../core/calendar';
import { needText, p2Chap, p2Deliver, p2Ok, p2Open } from '../core/story2';
import { MARKET_RATE, MARKET_SEEDS, MELON_WINTER, marketBuy, marketBuyable, marketGoods, marketPrice, marketSell, marketSoldOut } from '../core/daily';
import { bagFor, buyLot, clearMisfit, extendShop, extRate, SHOP_EXT, lotRate, canMgr, canStock, fits, shelfPrice, stockItem, unstockItem, isMgr, lotLocked, mgrBonus, setMgr, setPrice, setType, shopCap, stockCount, stockShop, unstockShop } from '../core/business';
import { TONICS, canMake, smithOpen } from '../core/craft';
import { castOf, eventReady, eventWait, isOut, npc } from '../core/people';
import { CAST, ta } from '../data/cast';
import { freeMeal } from '../core/wed';
import { buyRing } from '../core/bonds';
import { RING_PRICE } from '../data/bonds';
import { hallButton, sideSection, whereRow, type SideHost } from './side';
import { HALL_NAME, coupleScene, hallLine, hallScene } from '../core/side';
import { BARTER_TIMES, barterLeft, barterOffers, doBarter } from '../core/barter';
import { STOCKS, buyStock, dayChange, sellStock, spark, stockOf, stockOpen } from '../core/stock';
import { antiqueGoods, antiquePrice, antiqueSell, buySeed, seedPrice } from '../core/shop';
import { ASSET_BASE } from '../render/images';
import {
  GINSENG_PRICE, ginsengSold, VIGOR_MAX, VIGOR_PRICE, blackGoods, blackPrice, blackSell, buyDeed, buyMeat, clinic, dealRate, deedCount, deedsOpen, deliverQuest, ensureQuests,
  hagChance, haggleEnd, haggleMax, haggleMove, haggleMoves, haggleOver, haggledToday, loanLeft, refresh, repayLoan, collectVenture, invest, ventureLeft, ventureOpts, ventureTale, rollDice, rumorOf, startHaggle, stallOpen, townPop, hasTech, type Haggle,
  addRep
} from '../core/town';
import type { GameState } from '../core/state';
import { buyDecor, decorHave, isModernFood, makeHive, decorKeys, decorPrice, elegance, eleganceBonus, inventTech, learnRecipe, makeHand, makeMat, makeRecipe, researchOk, timesCan } from '../core/workshop';
import { banner, closeSheet, h, sheet, toast } from '../ui/ui';
import { afterDeed, c1Feed, c1FeedOk, c4Fight, caseOk, caseWin, deedWait, feast, feastOk, fishCount, lotCredit, modernFood, shopOpened, stepOf, storyGoal, storyLogOf, type StoryEv } from '../core/story';
import { btn, buyBlock, icon, live, priceNote, qhead, qrow, qtyPick, row, type Host } from './places';

export interface TownHost extends Host {
  playScene(lines: { who?: string; t: string; mood?: string; title?: string }[], done: () => void): void;
  runStory(e: StoryEv, after?: () => void): void;
  startPlacing(k: string): void;
  jumpTo(map: string, x: number, y: number): void;
  warp?(w: { to: string; x: number; y: number; name: string }): void;
  whereNow?(id: string): string;
  goToPerson?(id: string): void;
  goBuilding?(id: string): void;
}
const nm = (id: string) => castOf(id).name;
const need = (S: Host['S'], r: Record<string, number>) => Object.keys(r).map((k) => itemName(k) + ' ' + (S.bag[k] || 0) + '／' + r[k]).join('、');

/* ---------- 殺價 ---------- */
let cur: (Haggle & { day: number }) | null = null;   /* 講到一半（電腦按 Esc 關掉）回來可以接著講，不能重來 */
export function haggleRow(g: Host, id: string, sell: boolean, back: () => void, body: HTMLElement) {
  const S = g.S;
  if (cur && cur.id === id && cur.day === S.day && !haggleOver(cur)) { const H = cur; body.append(btn('💬 接著講價', () => { closeSheet(); setTimeout(() => haggle(g, H, back), 0); })); return; }
  if (haggledToday(S, id)) { const r = dealRate(S, id); body.append(h('p', { class: 'pr' }, '今天的殺價結果：' + (r ? (sell ? '收購價 +' : '全部打 ') + (sell ? Math.round(r * 100) + '%' : Math.round((1 - r) * 100) / 10 + ' 折') : '老闆不肯讓價'))); return; }
  body.append(btn('💬 殺價（' + (sell ? '賣得更貴' : '買得更便宜') + '）', () => { closeSheet(); cur = { ...startHaggle(id), day: S.day }; const H = cur; setTimeout(() => haggle(g, H, back), 0); }));
}
function haggle(g: Host, H: Haggle, back: () => void) {
  const S = g.S, who = nm(H.id), max = haggleMax(S);
  const body = h('div');
  body.append(h('p', {}, H.round ? '「還要再便宜呀？」' : '「嗯？想講價？」'),
    h('p', { class: 'pr' }, '已經砍下 ' + Math.round(H.rate * 100) + '%（最多 ' + Math.round(max * 100) + '%）・第 ' + Math.min(3, H.round + 1) + '／3 回合・老闆耐心 ' + '♥'.repeat(Math.max(0, H.patience))),
    ...H.log.slice(-4).map((t, i, a) => h('p', i >= a.length - 2 ? { style: 'font-weight:bold' } : { class: 'pr' }, t)));
  if (haggleOver(H)) {
    const angry = H.patience <= 0, rate = haggleEnd(S, H);
    body.append(h('p', {}, who + '：「' + (angry ? (rate ? '哼，夠了夠了！剛才講好的給妳一半，今天別再跟我講價！' : '哼，不講了不講了！今天別再跟我講價！') : rate ? '好啦好啦，今天就給妳這個價。' : '……就這樣吧。') + '」'));
    if (rate >= 0.25) banner('💰 殺價大成功！' + who + '今天讓 ' + Math.round(rate * 100) + '%');
    if (H.up) banner(H.up);
    g.save();
    sheet('💬 殺價', body, [{ text: '回到店裡', cls: 'main', onClick: () => { setTimeout(back, 0); } }]);
    return;
  }
  body.append(h('p', { class: 'pr how' }, '選一招：前面是成功率，後面是成功能砍多少。失敗扣 1 ♥，扣光老闆就生氣，已砍的只留一半。折扣今天整天有效。'));
  /* 原地換內容、不關掉再開（試玩 12-17：會閃一下、按鈕位置跳動，像沒點到）；「見好就收」一直在，按鈕不會移位 */
  const moves = haggleMoves(S).map((m) => ({ text: m.name + ' ' + Math.round(hagChance(S, m, H.id) * 100) + '%・-' + Math.round(m.gain * 100) + '%', onClick: () => { haggleMove(S, H, m.k, who); haggle(g, H, back); return false; } }));
  moves.push({ text: '✋ 見好就收（' + Math.round(Math.min(max, H.rate) * 100) + '%）', onClick: () => { if (!H.rate) { toast('還沒砍到價，先試一招吧'); return false; } H.stop = true; haggle(g, H, back); return false; } });
  sheet('跟' + who + '講價', body, moves);
}

/* ---------- 鎮長府：還債、委託、地契 ---------- */
export function mayorBoard(g: Host, body: HTMLElement, redraw: () => void) {
  const S = g.S, list = ensureQuests(S), th = g as TownHost, st = stepOf(S);
  const story = (mk: () => StoryEv | null) => { const e = mk(); if (!e) return; closeSheet(); setTimeout(() => th.runStory(e), 0); };
  if (st === 'c3_tasting') body.append(btn('📜 舉辦試吃會（現代料理／飲品 ' + modernFood(S) + '／5）', () => story(() => feast(S)), !feastOk(S)));
  if (st === 'c4_fight') body.append(btn('📜 跟燕長纓去守店！', () => { closeSheet(); setTimeout(() => c4Choose(th), 0); }));
  if (st === 'c5_case') body.append(btn('📜 繳 5 貫保證金（結案退還），請鎮長寫信（好感 ' + npc(S, 'mayor').aff + '／40）', () => story(() => caseWin(S)), !caseOk(S)));
  if (p2Open(S)) body.append(btn('📜 ' + p2Chap(S).title.replace('　', ' ') + '：交差（' + needText(S) + '）', () => story(() => p2Deliver(S)), !p2Ok(S)));
  body.append(h('h3', {}, '委託'), h('p', { class: 'pr' }, h('span', { class: 'how' }, '每天都有新的委託，完成能拿報酬，也會提高聲望。'), '聲望 ' + S.rep, h('span', { class: 'how' }, '：鎮上的人越信任妳，店裡客人越多。')));
  list.forEach((q, i) => {
    const have = S.bag[q.k] || 0;
    body.append(row(h('span', {}, icon(q.k), q.who + '想要 ' + itemName(q.k) + ' ×' + q.n), '報酬 ' + q.reward + ' 文・妳有 ' + have,
      btn(q.done ? '完成' : '交付', () => { const m = deliverQuest(S, i); if (m) { toast(m); g.updateHud(); g.save(); } redraw(); }, q.done || have < q.n)));
  });
  if (!deedsOpen(S)) return;
  body.append(h('h3', {}, '地契（' + deedCount(S) + '／' + Object.keys(DEEDS).length + '）'));
  for (const k of Object.keys(DEEDS)) {
    const d = DEEDS[k], own = S.deeds[k];
    body.append(row((own ? '🏮 ' : '') + DEED_NAME[k], (own ? '妳的・' : moneyText(d.price) + '・') + '每天收租約 ' + deedBaseRent(k) + ' 文起（' + d.where + '・' + d.area + ' 格・' + TRADE_NAME[k] + '）' + (!own && deedWait(S) ? '・先等錢家的事了結' : ''),
      ...(own ? [] : [btn('收購', () => {
        if (deedWait(S)) { toast('程硯之：「最後一張先等等……錢家的事還沒了結，我不想趁人之危。」', 4500); return; }
        if (!buyDeed(S, k)) { redraw(); return; }
        g.updateHud(); g.save(); banner('🏮 收購地契！' + DEED_NAME[k] + '歸妳了');
        const e = afterDeed(S);
        if (e) { closeSheet(); setTimeout(() => th.runStory(e, () => toast(DEED_SAY[k])), 0); } else { toast(DEED_SAY[k]); redraw(); }
      }, S.money < d.price)])));
  }
}

const DEED_NAME: Record<string, string> = { seed: '青禾種子鋪', ranch: '牧歌商行', carpenter: '公輸木匠鋪', tavern: '醉月酒館', black: '黑街', casino: '金骰坊', courtesan: '香凝閣' };
/* 第四章：帶誰去守店 */
export function c4Choose(g: TownHost) {   /* 她 12-19：不選人，固定燕長纓和三郎一起守店（原本能選的人太多、只差一張立繪） */
  const e = c4Fight(g.S, 'hongling'); if (e) setTimeout(() => g.runStory(e), 0);
}
/* 📒 任務簿：主線、今日委託、走過的路 */
export function questBook(g: Host) {
  const S = g.S, body = h('div'), goal = storyGoal(S), list = ensureQuests(S), past = storyLogOf(S).slice().reverse();
  body.append(h('h3', {}, '📜 主線'), h('p', {}, goal || '目前沒有主線任務，好好過日子吧。'));
  body.append(qhead('📋 今日委託', '到鎮長府交付（早上 6 點到半夜 12 點都開），拿報酬＋聲望（目前聲望 ' + S.rep + '）。只會要今天拿得到的東西。❗ 表示背簍裡已經夠了。'));
  for (const q of list) body.append(h('p', { class: 'pr' }, (q.done ? '✓ ' : (S.bag[q.k] || 0) >= q.n ? '❗ ' : '・') + q.who + '要 ' + itemName(q.k) + ' ×' + q.n + (q.done ? '（交過了）' : '（有 ' + (S.bag[q.k] || 0) + '・' + q.reward + ' 文）')));
  const tg = g as TownHost;
  if (list.some((q) => !q.done && (S.bag[q.k] || 0) >= q.n) && tg.goBuilding) body.append(btn('✨ 傳送到鎮長府門口交委託', () => { closeSheet(); setTimeout(() => tg.goBuilding!('mayor'), 0); }));
  /* 12-19 她：鐵匠鋪開爐前的三個委託也列進任務簿 */
  if (!smithOpen(S) && isOut(S, 'smith')) {
    const q = SMITH_Q[S.smithQ], it = q.mat || q.ore!, have = S.bag[it] || 0;
    body.append(qhead('🔥 鐵匠鋪的委託（' + S.smithQ + '／' + SMITH_Q.length + '）', '三個都交了，鐵匠鋪才開爐（升級工具、收礦石）。'));
    const t = (have >= q.n ? '❗ ' : '・') + castOf('smith').name + '要 ' + itemName(it) + ' ×' + q.n + '（有 ' + have + '）：交到鐵匠鋪';
    body.append(whereRow(tg, 'smith', t) || h('p', { class: 'pr' }, t));
  }
  /* 她 12-19：劇情種類多（心事、戀人、香凝閣…），任務簿統一列出現在能看哪段、還要等什麼 */
  const seen = new Set<string>(), story: [string, string][] = [];
  for (const c of CAST) {
    if (!npc(S, c.id).met || !isOut(S, c.id)) continue;
    const cs = coupleScene(S, c.id);
    if (cs) { if (!seen.has(cs.title)) { seen.add(cs.title); story.push(['💕 戀人劇情「' + cs.title + '」：找' + c.name + '聊天', c.id]); } continue; }
    if (eventReady(S, c.id)) story.push(['💭 ' + c.name + '有心事想說：現在去找' + ta(c.id) + '聊天', c.id]);
    else { const w = eventWait(S, c.id); if (w) story.push(['💭 ' + c.name + '好像有話想說：' + w, c.id]); }
  }
  const hk = hallScene(S); if (hk) story.push(['🪕 香凝閣「' + HALL_NAME[hk] + '」：到香凝閣看', '']);
  if (story.length) { body.append(qhead('📖 現在能看的劇情', '好感到了就會有；心事有時要等對的時候。角色之間的小劇情，進鎮時偶爾會碰到。')); for (const [t, id] of story) body.append((id && whereRow(tg, id, t)) || h('p', { class: 'pr' }, t)); }
  sideSection(g as SideHost, body);
  if (past.length) body.append(h('details', { class: 'fold' }, h('summary', {}, '走過的路（' + past.length + '）'), ...past.map((t) => h('p', { class: 'pr' }, '✔ ' + t))));
  sheet('📒 任務簿', body, [{ text: '關閉', cls: 'ghost' }]);
}

/* ---------- 金骰坊 ---------- */
let bet = 100, pick = 'big'; const hist: number[][] = [];
const FACE = '⚀⚁⚂⚃⚄⚅';
export function casino(g: Host, say = '買定離手～押大還是押小？') {
  const S = g.S;
  live('🎲 金骰坊', (body, redraw) => {
    body.append(h('p', {}, '尹玲瓏：「' + say + '」'), h('p', { class: 'pr' }, '手上有 ' + moneyText(S.money) + '。', h('span', { class: 'how' }, '三顆骰子，總和 4～10 小、11～17 大；押大小單雙開出豹子算莊家贏，押豹子 1 賠 24。')));
    if (hist.length) body.append(h('div', { class: 'dice' }, hist[0].map((v) => FACE[v - 1]).join(' ')));
    body.append(h('h3', {}, '籌碼'), h('div', { class: 'row2' }, ...DICE_CHIPS.map((c) => { const b = btn(String(c), () => { bet = c; redraw(); }); if (bet === c) b.className = 'main'; return b; })));
    body.append(h('h3', {}, '押什麼'), h('div', { class: 'row2' }, ...Object.keys(DICE_BETS).map((k) => { const b = btn(DICE_BETS[k].name + '（1 賠 ' + DICE_BETS[k].pay + '）', () => { pick = k; redraw(); }); if (pick === k) b.className = 'main'; return b; })));
    body.append(btn('🎲 搖骰（押' + DICE_BETS[pick].name + ' ' + bet + ' 文）', () => {
      const r = rollDice(S, pick, bet); if (!r) { toast('錢不夠'); return; }
      hist.unshift(r.d); hist.length = Math.min(hist.length, 8);
      say = (r.d[0] === r.d[1] && r.d[1] === r.d[2] ? '豹子！' : '') + '開！' + r.sum + ' 點，' + (r.sum >= 11 ? '大' : '小') + '、' + (r.sum % 2 ? '單' : '雙') + '。' + (r.win ? '恭喜，贏了 ' + (r.pay - bet) + ' 文～' : '可惜，這把歸莊家。');
      g.updateHud(); g.save(); redraw();
    }, S.money < bet));
    if (hist.length > 1) body.append(h('p', { class: 'pr' }, '最近開出：' + hist.map((d) => d.join('') + '（' + (d[0] + d[1] + d[2]) + '）').join('、')));
  });
}

/* ---------- 黑街 ---------- */
export function blackStreet(g: Host) {
  const S = g.S;
  live('🌑 黑街', (body, redraw) => {
    body.append(h('p', {}, '影七：「……蟲子、魚，好貨我高價收。別問來路。」'), h('p', { class: 'pr' }, '手上有 ' + moneyText(S.money) + '。'));
    haggleRow(g, 'black', true, () => blackStreet(g), body);
    body.append(h('h3', {}, '高價收購（賣價的 1.8 倍）'));
    const list = blackGoods(S);
    if (!list.length) body.append(h('p', { class: 'pr' }, '沒帶蟲子或魚來？'));
    for (const k of list) body.append(row(h('span', {}, icon(k), itemName(k) + ' ×' + S.bag[k]), priceNote(S, k, blackPrice(S, k)), btn('全賣', () => { const got = blackSell(S, k); toast(got ? '……成交。' + got + ' 文。' : '都設定要留著'); g.updateHud(); g.save(); redraw(); })));
    const c = CROPS.melon;
    body.append(h('h3', {}, '稀有貨'), row(h('span', {}, icon('melon'), '金瓜種子'), seedPrice(S, 'melon', 'black') + ' 文・' + c.days + ' 天熟・春夏秋・賣 ' + c.sell + '・有 ' + (S.bag.seed_melon || 0),
      btn('買 1', () => { if (!buySeed(S, 'melon', 1, 'black')) toast('錢不夠'); g.updateHud(); redraw(); })));
  });
}

/* ---------- 香凝閣：聽曲、品茶 ---------- */
export function courtesan(g: Host) {
  const S = g.S;
  live('🏯 香凝閣', (body, redraw) => {
    const hb = hallButton(g as SideHost); if (hb) body.append(hb);
    const hl = hallLine(S);
    body.append(h('p', {}, '小松：「' + (hl || (S.minutes >= 17 * 60 ? '客、客官請進！今晚想聽哪一曲？' : '客、客官請進！哥哥姊姊們在練曲，想聽哪一曲？')) + '」'), h('p', { class: 'pr' }, '手上有 ' + moneyText(S.money) + '。'));
    body.append(row('聽一曲琵琶', '120 文・體力 +30・聽到一些消息', btn('聽曲', () => { if (!refresh(S, 120, 30)) { toast('錢不夠'); return; } g.updateHud(); toast('琵琶聲裡，鄰桌的客人在聊：「' + rumorOf(S) + '」', 5000); redraw(); })));
    body.append(row('品一壺清茶', '40 文・體力 +12', btn('品茶', () => { if (!refresh(S, 40, 12)) { toast('錢不夠'); return; } g.updateHud(); toast('清茶回甘，體力 +12'); redraw(); })));
    body.append(row('同心結', RING_PRICE + ' 文・向心儀的人求婚用（有 ' + (S.ring || 0) + ' 個）', btn('買', () => { if (!buyRing(S)) { toast('錢不夠'); return; } g.updateHud(); g.save(); toast('小松：「同心結……祝妳心想事成。」', 3500); redraw(); })));
  });
}

/* ---------- 白芷醫館 ---------- */
export function clinicShop(g: Host) {
  const S = g.S;
  live('🌿 白芷醫館', (body, redraw) => {
    const go = (w: 'acu' | 'soup' | 'vigor' | 'herb' | 'ginseng') => { const m = clinic(S, w); if (m) toast(m); g.updateHud(); g.save(); redraw(); };
    body.append(h('p', { class: 'pr' }, '手上有 ' + moneyText(S.money) + '・體力 ' + S.energy + '／' + S.maxEnergy));
    body.append(row('針灸推拿', '300 文・體力回滿', btn('治療', () => go('acu'))));
    body.append(row('藥膳補湯', '900 文・體力 +80（今天可以超過上限）', btn('喝一碗', () => go('soup'))));
    body.append(row('強身散', moneyText(VIGOR_PRICE) + '・體力上限永久 +10（' + (S.vigor || 0) + '／' + VIGOR_MAX + '）', btn('服用', () => go('vigor'), (S.vigor || 0) >= VIGOR_MAX)));
    body.append(row('人參', moneyText(GINSENG_PRICE) + '・一天一根・妳有 ' + (S.bag.ginseng || 0), btn(ginsengSold(S) ? '明天再來' : '買', () => go('ginseng'), ginsengSold(S))));
    body.append(row('收購草藥', '一株 60 文・妳有 ' + (S.bag.herb || 0) + (S.bag.herb > 1 ? '・全賣 ' + moneyText(60 * S.bag.herb) : ''), btn('全賣', () => go('herb'), !S.bag.herb)));
    body.append(h('p', { class: 'pr' }, '白芷：「龍蝦、人參、珊瑚、龍鬚鯉這些稀罕東西加藥草燉成補品，每一種第一次吃都能把底子補上一點。食譜在家裡灶台。」吃過 ' + S.tonic.length + '／4 種：'), h('p', { class: 'pr' }, TONICS.map((k) => (S.tonic.includes(k) ? '✅ ' : '⬜ ') + itemName(k) + (S.tonic.includes(k) ? '（已吃過）' : '（未吃）')).join('　')));
  }, [{ text: '和白芷聊天', onClick: () => { setTimeout(() => g.talkTo('doctor'), 0); } }]);
}

/* ---------- 醉月酒館：吃飯、聽傳聞、收料理和魚 ---------- */
export function tavern(g: Host) {
  const S = g.S;
  live('🍶 醉月酒館', (body, redraw) => {
    if (stepOf(S) === 'c1_food') body.append(btn('📜 把吃的交給燕長纓（魚 ' + fishCount(S) + '／3、青菜 ' + (S.bag.cabbage || 0) + '／2）', () => { const e = c1Feed(S); if (e) { closeSheet(); setTimeout(() => (g as TownHost).runStory(e), 0); } }, !c1FeedOk(S)));
    haggleRow(g, 'tavern', false, () => tavern(g), body);
    const meal = freeMeal(S) ? 0 : Math.round(80 * (1 - dealRate(S, 'tavern')));
    body.append(row('家常飯菜', meal + ' 文・體力 +40', btn('點一份', () => { if (!refresh(S, meal, 40)) { toast('錢不夠'); return; } g.updateHud(); toast('熱騰騰的飯菜下肚，體力 +40。隔壁桌在聊：「' + rumorOf(S) + '」', 5000); redraw(); })));
    buyBlock(g, 'tavern', body, redraw);
  }, [{ text: '🍶 包場請客', onClick: () => { setTimeout(() => spendPanel(g, 'feast'), 0); } }, { text: '和柳如煙聊天', onClick: () => { setTimeout(() => g.talkTo('tavern'), 0); } }]);
}

/* ---------- 廣場攤子 ---------- */
export function stall(g: Host, kind: string) {
  const S = g.S;
  if (!stallOpen(S)) { toast('🌙 攤子收了，明天早上七點再來'); return; }
  if (kind === 'meat') return meatStall(g);
  if (kind === 'antique') return antiqueStall(g);
  if (kind === 'cloth') return barterStall(g);
  if (kind === 'candy' || kind === 'tea') {
    const cost = kind === 'candy' ? 30 : 20, st = kind === 'candy' ? 15 : 10, n = kind === 'candy' ? '糖葫蘆' : '一碗熱茶';
    const ic = kind === 'candy' ? '🍡 ' : '🍵 ';
    sheet(ic + (kind === 'candy' ? '糖葫蘆攤' : '茶攤'), h('div', {}, h('p', {}, '「' + n + '，' + cost + ' 文！吃了有精神喔～」'), h('p', { class: 'pr' }, '體力 +' + st + '・手上有 ' + moneyText(S.money) + '。')), [
      { text: '買（' + cost + ' 文）', cls: 'main', onClick: () => { if (!refresh(S, cost, st)) { toast('「' + n + '要 ' + cost + ' 文喔～」（錢不夠）'); return; } g.updateHud(); g.save(); toast(ic + '買了' + n + '（' + cost + ' 文），體力 +' + st); } },
      { text: '關閉', cls: 'ghost' }
    ]);
    return;
  }
  const L = STALL_TALK[kind] || ['……']; toast('「' + L[Math.floor(Math.random() * L.length)] + '」', 3500);
}
function meatStall(g: Host) {
  const S = g.S;
  live('🥩 肉攤', (body, redraw) => {
    body.append(h('p', {}, '「新鮮的！今早剛到的貨，姑娘要哪塊？」'), h('p', { class: 'pr' }, '手上有 ' + moneyText(S.money) + '。'));
    for (const [k, p] of MEAT_STALL) body.append(row(h('span', {}, icon(k), itemName(k)), '一份 ' + p + ' 文・有 ' + (S.bag[k] || 0),
      btn('買 1', () => { if (!buyMeat(S, k, 1)) toast('錢不夠'); g.updateHud(); redraw(); }), btn('買 5', () => { if (!buyMeat(S, k, 5)) toast('錢不夠'); g.updateHud(); redraw(); }),
      btn('買 10', () => { if (!buyMeat(S, k, 10)) toast('錢不夠'); g.updateHud(); redraw(); }), btn('買 20', () => { if (!buyMeat(S, k, 20)) toast('錢不夠'); g.updateHud(); redraw(); })));
  });
}

/* 廣場古董攤（12-18 她要古董商）：收礦坑古物，當場付錢；想賣更貴就擺自己的珍寶閣慢慢等識貨的客人 */
const ANTIQUE_SAY = ['這枚錢的鏽色……是真東西。', '好眼力！這可是老坑裡出來的。', '嘖嘖，這紋路，起碼是前朝的。', '姑娘下回再挖到，記得先拿來給老夫瞧瞧。'];
function antiqueStall(g: Host) {
  const S = g.S;
  live('🏺 古董攤', (body, redraw) => {
    body.append(h('p', {}, '戴老花眼鏡的老掌櫃：「礦坑裡挖出來的老東西？拿來給老夫掌掌眼，價錢公道，當場付現。」'),
      h('p', { class: 'pr' }, '手上有 ' + moneyText(S.money) + '。', h('span', { class: 'how' }, '這裡照收購價 ×1.2 當場收；擺在自己開的珍寶閣能賣到更高（約 2 倍以上），但要等識貨的客人，一天賣不到一件。背簍裡設定「留著」的不會賣。')));
    const list = antiqueGoods(S);
    if (!list.length) body.append(h('p', { class: 'pr' }, '老掌櫃：「今天沒帶貨？後山礦坑挖鬆土、敲石頭，偶爾會挖到老東西，越深越值錢。」'));
    for (const k of list) body.append(row(h('span', {}, icon(k), itemName(k) + ' ×' + S.bag[k]), priceNote(S, k, antiquePrice(S, k)),
      btn('賣 1', () => { const got = antiqueSell(S, k, 1); toast(got ? '「' + ANTIQUE_SAY[Math.floor(Math.random() * ANTIQUE_SAY.length)] + '」+' + got + ' 文' : '都設定要留著'); g.updateHud(); g.save(); redraw(); }),
      btn('全賣', () => { const got = antiqueSell(S, k); toast(got ? '成交！+' + got + ' 文' : '都設定要留著'); g.updateHud(); g.save(); redraw(); })));
  });
}

/* 市集日（每 7 天）：廣場中間的外地商人，當季作物收購 1.3 倍、賣幾樣稀罕貨 */
export function marketPanel(g: Host) {
  const S = g.S;
  live('🛍 市集日', (body, redraw) => {
    body.append(h('p', {}, '「外地來的商隊，七天才來一次！當季的好作物我們出高價收，南北稀罕貨也看看！」'), h('p', { class: 'pr' }, '手上有 ' + moneyText(S.money) + '。', h('span', { class: 'how' }, '背簍裡設定「留著」的不會賣。')));
    body.append(h('h3', {}, '高價收購（當季作物 ×' + MARKET_RATE + '）'));
    const can = marketBuyable(S);
    if (!can.length) body.append(h('p', { class: 'pr' }, '背簍裡沒有當季作物。'));
    for (const k of can) body.append(row(h('span', {}, icon(k), itemName(k)), priceNote(S, k, marketPrice(S, k)),
      btn('全賣', () => { const got = marketSell(S, k); toast('賣了 ' + moneyText(got)); g.updateHud(); g.save(); redraw(); })));
    body.append(h('h3', {}, '今天的稀罕貨'));
    marketGoods(S.day).forEach(([k, p], i) => body.append(row(h('span', {}, icon(k), itemName(k) + (k.startsWith('seed_') ? '×' + MARKET_SEEDS : '')), moneyText(p) + (k === 'melon' ? '・冬天限定，一次市集最多 ' + MELON_WINTER[0] + ' 顆' : '') + '・有 ' + (S.bag[k] || 0),
      btn(marketSoldOut(S, k) ? '賣完了' : '買', () => { const e = marketBuy(S, i); if (e) toast(e); else { toast('買到' + itemName(k)); g.save(); } g.updateHud(); redraw(); }, S.money < p || marketSoldOut(S, k)))));
  });
}

/* 廣場行腳商：以物易物，每天三張單 */
function barterStall(g: Host) {
  const S = g.S;
  live('🔄 行腳商・以物易物', (body, redraw) => {
    body.append(h('p', {}, '「南來北往的貨！不收銅錢，拿東西來換。單子每天換新的喔。」'),
      h('p', { class: 'pr how' }, '每張單一天最多換 ' + BARTER_TIMES + ' 次；背簍裡設定「留著」的不會拿去換。'));
    barterOffers(S).forEach((o, i) => {
      const left = barterLeft(S, i), have = Math.max(0, (S.bag[o.give] || 0) - (S.keep[o.give] || 0));
      body.append(row(h('span', {}, icon(o.give), itemName(o.give) + '×' + o.n + ' → ', icon(o.get), itemName(o.get) + '×' + o.m),
        '有 ' + have + '・今天還能換 ' + left + ' 次',
        btn('換', () => { const e = doBarter(S, i); if (e) toast(e); else { toast('換到' + itemName(o.get) + '×' + o.m); g.save(); } g.updateHud(); redraw(); }, left <= 0 || have < o.n)));
    });
  });
}

/* ---------- 自己的店 ---------- */
export function lot(g: Host, id: string, goBack?: () => void) {
  const S = g.S, L = LOTS[id];
  if (!S.shops[id]) {
    const lock = lotLocked(S, id);
    const body = h('div', {}, h('p', {}, L.name + '（待售）：' + L.where + '。鋪面大小 ' + Math.round(L.size * 100) + '%・地段人潮 ' + Math.round(L.spot * 100) + '%・最多放 ' + shopCap(id) + ' 件貨。買下來就能開店，每天早上自動結算收入。'),
      h('p', { class: 'pr' }, '這裡適合開：' + L.fit.map((t) => SHOP_TYPES[t as ShopType].ic + SHOP_TYPES[t as ShopType].name).join('、') + '（客人多三成）。'),
      h('p', {}, '售價 ' + moneyText(L.price) + '，手上有 ' + moneyText(S.money) + '。'), ...(lock ? [h('p', { class: 'pr' }, lock)] : []));
    const cred = lotCredit(S, id);
    if (cred) body.append(h('p', { class: 'pr' }, '鎮長府的空鋪：鋪面錢先記在帳上，跟安家錢一起慢慢還（不收利息）。'));
    sheet(L.name, body, [
      { text: cred ? '賒下鋪面開店' : '買下鋪面', cls: 'main', onClick: () => { const e = buyLot(S, id); if (e) { toast(e); return false; } g.updateHud(); g.save(); banner(cred ? '🏮 賒下' + L.name + '！鋪面錢 ' + moneyText(L.price) + ' 記在鎮長府帳上（現在共欠 ' + moneyText(S.debt) + '）' : '🏮 買下' + L.name + '！選一種店開張吧'); setTimeout(() => pickType(g, id), 0); } },
      { text: '關閉', cls: 'ghost' }
    ]);
    return;
  }
  live(SHOP_TYPES[S.shops[id].type].ic + ' 我的' + SHOP_TYPES[S.shops[id].type].name + '（' + L.name + '）', (body, redraw) => {
    const sh = S.shops[id], T = SHOP_TYPES[sh.type];
    const back = clearMisfit(S, id); if (back) { toast('有 ' + back + ' 件這家店不賣的東西，退回背簍了'); g.save(); }
    body.append(h('p', {}, sh.last ? '昨天賣出 ' + sh.last.sold + ' 件，進帳 ' + moneyText(sh.last.income) + '。' : '明天早上開始營業。'),
      h('p', { class: 'pr how' }, '這家店收：' + T.desc + (T.cats.includes('dish') ? '（料理在家裡的灶台做）' : '') + '。' + (T.cats.includes('crop') ? '自己種的當季作物賣 1.5 倍；' : '') + '店裡擺著研究台做的現代新奇貨，客人多三成。上方狀態列的「📒 家計簿」可以不用跑來就管所有店。'));
    const full = stockCount(sh) >= shopCap(id, sh), done = (n: number, w: string) => { if (n) { toast(w + ' ' + n + ' 件'); g.save(); redraw(); } else toast(full ? '店裡放滿了' : '沒有可以動的'); };
    /* 她 12-17：上架要可以挑，一樣一樣選要放幾個 */
    body.append(h('h3', {}, '店裡的貨 ' + stockCount(sh) + '／' + shopCap(id, sh)));
    const inShop = Object.keys(sh.stock).filter((k) => sh.stock[k] > 0);
    if (!inShop.length) body.append(h('p', { class: 'pr' }, '架上空空的，從下面挑背簍裡的東西放上來。'));
    for (const k of inShop) body.append(row(h('span', {}, icon(k), itemName(k)), '架上 ' + sh.stock[k] + ' 個・一個約 ' + shelfPrice(S, sh, k) + ' 文',
      btn('取 1', () => done(unstockItem(S, id, k, 1), '取回')), btn('全取', () => done(unstockItem(S, id, k, sh.stock[k]), '取回'))));
    body.append(h('h3', {}, '背簍裡可以上架的'));
    const can = Object.keys(S.bag).filter((k) => S.bag[k] > 0 && fits(sh, k));
    if (!can.length) body.append(h('p', { class: 'pr' }, '背簍裡沒有這家店收的東西。'));
    for (const k of can) {
      const n = canStock(S, id, k), kp = S.keep[k] || 0;
      body.append(row(h('span', {}, icon(k), itemName(k)), '有 ' + S.bag[k] + (kp ? '・留著 ' + Math.min(kp, S.bag[k]) : '') + '・可上 ' + n + '・一個約 ' + shelfPrice(S, sh, k) + ' 文',
        btn('上 1', () => done(stockItem(S, id, k, 1), '上架了'), !n || full), btn('上 10', () => done(stockItem(S, id, k, 10), '上架了'), n < 2 || full), btn('全上', () => done(stockItem(S, id, k, n), '上架了'), !n || full)));
    }
    body.append(h('div', { class: 'row2' },
      btn('全部上架', () => { const n = stockShop(S, id); toast(n ? '上架了 ' + n + ' 件' : full ? '店裡放滿了' : '背簍裡沒有這家店收的東西（或都設定要留著）'); g.save(); redraw(); }, !bagFor(S, id) || full),
      btn('全部取回', () => { toast('取回 ' + unstockShop(S, id) + ' 件'); g.save(); redraw(); }, !stockCount(sh))));
    /* 12-19 她：店鋪也能擴充（放貨上限＋客人多一點） */
    const X = SHOP_EXT[sh.ext || 0];
    body.append(h('h3', {}, '鋪面擴建' + (sh.ext ? '（已擴建 ' + sh.ext + ' 次）' : '')), h('p', { class: 'pr' }, X
      ? '再擴建一次：放貨 ' + shopCap(id, sh) + ' → ' + shopCap(id, { ...sh, ext: (sh.ext || 0) + 1 }) + ' 件、客人 ×' + extRate({ ...sh, ext: (sh.ext || 0) + 1 }).toFixed(1) + '。要木料 ' + X.wood + '、石料 ' + X.stone + (X.ore ? '、' + GOODS[X.ore].name + ' ' + X.oreN : '') + '、' + moneyText(X.money) + '。'
      : '已經擴建到最大：放貨 ' + shopCap(id, sh) + ' 件、客人 ×' + extRate(sh).toFixed(1) + '。'));
    if (X) body.append(h('div', { class: 'row2' }, btn('擴建鋪面', () => { const e = extendShop(S, id); toast(e || '擴建好了！現在能放 ' + shopCap(id, sh) + ' 件貨，客人也多了一點。'); if (!e) { g.updateHud(); g.save(); } redraw(); })));
    body.append(h('h3', {}, '定價'), h('div', { class: 'row2' }, ...(Object.keys(SHOP_PRICE) as PriceLine[]).map((p) => btn(SHOP_PRICE[p].name, () => { setPrice(S, id, p); g.save(); redraw(); }, sh.price === p))),
      h('p', { class: 'pr' }, '薄利多銷：客人多、利潤薄。高檔路線：客人少、一件賺很多。現在：' + SHOP_PRICE[sh.price].name + '。'));
    const mgrs = Object.keys(S.npc).filter((k) => canMgr(S, k));
    body.append(h('h3', {}, '掌櫃'), h('p', { class: 'pr' }, sh.mgr ? nm(sh.mgr) + '在顧店（客人 ×' + mgrBonus(sh) + '）' : '沒人顧店。同伴可以當掌櫃，客人變多（擅長的店 ×1.6）。'));
    if (mgrs.length) body.append(h('div', { class: 'row2' }, ...mgrs.map((m) => btn(nm(m) + ((SHOP_FAN[m] || []).includes(sh.type) ? '★' : ''), () => { const from = isMgr(S, m); setMgr(S, id, m); if (from) toast(nm(m) + '從別間店調過來顧了'); g.save(); redraw(); }, sh.mgr === m)),
      ...(sh.mgr ? [btn('不用掌櫃', () => { setMgr(S, id, ''); g.save(); redraw(); })] : [])));
    else body.append(h('p', { class: 'pr' }, '還沒有同伴。'));
    body.append(btn('改店種', () => { closeSheet(); setTimeout(() => pickType(g, id, goBack), 0); }));
  }, [], goBack);   /* 12-19 她：從家計簿進來的，底下是「← 回家計簿」 */
}
function pickType(g: Host, id: string, back?: () => void) {
  const S = g.S, body = h('div');
  for (const t of Object.keys(SHOP_TYPES) as ShopType[]) {
    const T = SHOP_TYPES[t];
    const good = LOTS[id].fit.includes(t);
    body.append(row((good ? '👍 ' : '') + T.ic + ' ' + T.name, '收' + T.desc + '・每天約 ' + Math.round(T.base * lotRate(id, t)) + ' 位客人起跳' + (good ? '・這個地段合適' : ''),
      btn('開這個', () => { const n = setType(S, id, t); closeSheet(); toast(T.name + '開張了！' + (n ? '不收的 ' + n + ' 件退回背簍。' : '')); g.save(); const e = shopOpened(S);   /* 不管是不是第一次選：選店種的面板被關掉、之後從「改店種」再開，主線也要接得上（12-19 試玩卡關） */ setTimeout(() => e ? (g as TownHost).runStory(e, () => lot(g, id, back)) : lot(g, id, back), 0); }, S.shops[id].type === t && !!S.shops[id].last)));
  }
  sheet('🏪 要開什麼店？', body, [{ text: '← 上一頁', cls: 'ghost', onClick: () => { setTimeout(() => lot(g, id, back), 0); } }]);
}

/* ---------- 錢家投資跑商（12-18 取代借錢）：錢交給錢金鈴跑商，幾天後帶回賺賠＋路上見聞 ---------- */
let bankTab: 'venture' | 'stock' = 'venture';
export function loanPanel(g: Host, tab?: 'venture' | 'stock', back?: () => void) {
  const S = g.S;
  let route = 'near';
  if (tab) bankTab = tab;
  live('🏦 黃金樓錢莊', (body, redraw) => {
    body.append(h('div', { class: 'row2' }, btn((bankTab === 'venture' ? '✔ ' : '') + '🐫 跑商投資', () => { bankTab = 'venture'; redraw(); }), btn((bankTab === 'stock' ? '✔ ' : '') + '📈 股票', () => { bankTab = 'stock'; redraw(); })));
    if (bankTab === 'stock') { stockTab(g, body, redraw); return; }
    if (S.loan) {   /* 舊存檔還沒還完的借款：照舊可以還 */
      const left = loanLeft(S);
      body.append(h('p', {}, '以前跟錢夫人借的，還欠 ' + moneyText(S.loan.owe) + (left >= 0 ? '（還剩 ' + left + ' 天）' : '（已經過期 ' + -left + ' 天，她說不急）')),
        h('div', { class: 'row2' }, btn('先還 ' + moneyText(Math.min(1000, S.loan.owe)), () => { const r = repayLoan(S, false); if (!r) toast('錢不夠'); g.updateHud(); g.save(); redraw(); }, S.money < Math.min(1000, S.loan.owe)),
          btn('全部還清', () => { const r = repayLoan(S, true); if (!r) toast('錢不夠'); else toast('（她把帳本上那一筆勾掉）'); g.updateHud(); g.save(); redraw(); }, S.money < S.loan.owe)));
    }
    const V = S.venture;
    if (V && V.back != null) {
      const R0 = VENTURE_ROUTES[V.route] || VENTURE_ROUTES.near, diff = V.back - V.amt;
      body.append(h('p', { class: 'pr' }, R0.ic + ' ' + R0.name + '這一趟回來了。'),
        h('p', {}, '「' + ventureTale(S) + '」'),
        h('p', {}, '本錢 ' + moneyText(V.amt) + ' → 帶回 ' + moneyText(V.back) + '（賺 ' + moneyText(diff) + '）'),
        btn('收下', () => { const r = collectVenture(S); if (r) toast(r.back - r.amt >= r.amt * 0.3 ? '（金扇一收，難得笑出聲）下回還找我。' : '（她把錢數得整整齊齊）下回還找我。'); g.updateHud(); g.save(); redraw(); }));
      return;
    }
    if (V) {
      const R0 = VENTURE_ROUTES[V.route] || VENTURE_ROUTES.near, left = ventureLeft(S);
      body.append(h('p', {}, R0.ic + ' 錢金鈴帶著妳的 ' + moneyText(V.amt) + ' 跑' + R0.name + '去了，' + (left > 0 ? '大約再 ' + left + ' 天回來。' : '明天早上就回來。')));
      return;
    }
    body.append(h('p', { class: 'pr how' }, '把錢交給錢金鈴跑一趟商，回來連本帶利還妳，再講路上的見聞給妳聽。不會賠，運氣再差也多拿 ' + VENTURE_MIN + '%。一次一趟。好感 20 以上最多 5 貫、50 以上 20 貫、80 以上 50 貫。'));
    body.append(h('div', { class: 'row2' }, ...Object.entries(VENTURE_ROUTES).map(([k, R0]) => btn((route === k ? '✔ ' : '') + R0.ic + ' ' + R0.name + '（' + R0.days + ' 天）', () => { route = k; redraw(); }))),
      h('p', {}, (VENTURE_ROUTES[route].tip)));
    const opts = ventureOpts(S);
    if (!opts.length) body.append(h('p', {}, npc(S, 'qianmom').met ? '好感 20 以上她才肯帶妳的錢上路。' : '還不認識錢夫人。'));
    else body.append(h('div', { class: 'row2' }, ...opts.map((v) => btn('投 ' + moneyText(v), () => { if (invest(S, v, route)) toast('（啪地展開金扇）好，' + VENTURE_ROUTES[route].days + ' 天後見。'); else toast('錢不夠'); g.updateHud(); g.save(); redraw(); }, S.money < v))));
  }, [], back);
}

/* 黃金樓錢莊的股票（12-19 她選「有漲有跌像真的」）：紅漲綠跌 */
function stockTab(g: Host, body: HTMLElement, redraw: () => void) {
  const S = g.S;
  if (!stockOpen(S)) { body.append(h('p', {}, '還不認識錢夫人。')); return; }
  const T = stockOf(S);
  body.append(h('p', { class: 'pr how' }, '鎮上和外地鋪子的股份，每天早上股價變一次，有漲有跌。低買高賣就賺，賣在低點就賠。底下的小圖是最近 14 天的走勢。'));
  if (T.news) body.append(h('p', {}, '今日消息：' + T.news));
  let own = 0, cost = 0;
  for (const d of STOCKS) {
    const p = T.p[d.id], ch = dayChange(T, d.id), o = T.own[d.id];
    const pct = (ch >= 0 ? '▲' : '▼') + Math.abs(Math.round(ch * 1000) / 10) + '%';
    const hold = o ? '・持有 ' + o.n + ' 股（成本均價 ' + Math.round(o.cost / o.n) + '，' + (o.n * p - o.cost >= 0 ? '賺 ' : '賠 ') + Math.abs(o.n * p - o.cost) + ' 文）' : '';
    if (o) { own += o.n * p; cost += o.cost; }
    const head = h('span', {}, d.ic + ' ' + d.name + '　' + p + ' 文 ', h('b', { style: 'color:' + (ch >= 0 ? '#c0392b' : '#1e8449') }, pct));
    const can = Math.floor(S.money / p);
    body.append(h('div', {}, head, h('br'), h('small', {}, spark(T.h[d.id]) + '・' + d.tip + hold)), h('div', { class: 'row2' },
      btn('買 1', () => { if (buyStock(S, d.id, 1)) toast('買進 ' + d.name + ' 1 股'); g.updateHud(); g.save(); redraw(); }, can < 1),
      btn('買 10', () => { if (buyStock(S, d.id, 10)) toast('買進 ' + d.name + ' 10 股'); g.updateHud(); g.save(); redraw(); }, can < 10),
      btn('賣 1', () => { const m = sellStock(S, d.id, 1); if (m) toast('賣出 1 股，拿回 ' + moneyText(m)); g.updateHud(); g.save(); redraw(); }, !o),
      btn('全賣', () => { const m = sellStock(S, d.id, o ? o.n : 0); if (m) toast('全部賣出，拿回 ' + moneyText(m)); g.updateHud(); g.save(); redraw(); }, !o)), h('hr'));
  }
  if (cost) body.append(h('p', {}, '股票現值 ' + moneyText(own) + '（本錢 ' + moneyText(cost) + '，' + (own >= cost ? '賺 ' : '賠 ') + moneyText(Math.abs(own - cost)) + '）'));
}

/* ---------- 合成書：手工藝、材料、現代手工（學會的）；吃的都在家裡灶台（12-19 她） ---------- */
export function craftBook(g: Host, back?: () => void) {
  const S = g.S;
  live('🧰 合成書', (body, redraw) => {
    const info = ('點亮起來的那樣，選要做幾份就好。手工品可以賣給牧歌商行、放布莊或珍寶閣。現代手工（香皂、毛衣）要先在穿越者筆記學會。吃的（家常菜、現代料理、磨麵粉、醬油）都在家裡的灶台做。');
    const tile = (key: string, name: string, r: Record<string, number>, out: number, make: (all: boolean) => number) => {
      const n = timesCan(S, r), el = h('div', { class: 'item' + (n ? '' : ' dim') }, icon(key), name + (out > 1 ? ' ×' + out : ''), h('br'), h('small', {}, need(S, r)));
      if (n) { el.classList.add('tap'); el.onclick = () => qtyPick('🧰 ' + name, h('div', {}, icon(key), h('p', { class: 'pr' }, '一次要：' + need(S, r) + (out > 1 ? '\n一次做出 ' + out + ' 份' : ''))), n,
        (q) => { let m = 0; for (let i = 0; i < q; i++) m += make(false); g.save(); return '做好了 ' + name + ' ×' + m + '！'; }, () => craftBook(g, back), { ins: Object.keys(r), out: key, kind: 'craft' }); }
      return { el, n };
    };
    const all = [...Object.keys(MAT_CRAFTS).filter((k) => k !== 'flour' && k !== 'soy' && k !== 'tofu').map((k) => tile(MAT_CRAFTS[k].out, MAT_CRAFTS[k].name, MAT_CRAFTS[k].need, 1, (a) => makeMat(S, k, a))),
      ...Object.keys(HANDCRAFTS).map((k) => tile('k_' + k, HANDCRAFTS[k].name, HANDCRAFTS[k].need, 1, (a) => makeHand(S, k, a))),
      tile('beehive', '蜂箱（做好收進布置）', HIVE_CRAFT, 1, () => makeHive(S)),
      ...S.recipes.filter((k) => RECIPES[k] && !isModernFood(k)).map((k) => tile('m_' + k, RECIPES[k].name, RECIPES[k].need, RECIPES[k].out, (a) => makeRecipe(S, k, a)))];
    const can = all.filter((t) => t.n), rest = all.filter((t) => !t.n);
    body.append(qhead('現在做得出來（' + can.length + '）', info), can.length ? h('div', { class: 'grid' }, ...can.map((t) => t.el)) : h('p', { class: 'pr' }, '材料還不夠做任何一樣，點下面看要什麼材料。'));
    if (rest.length) body.append(h('details', { class: 'fold' }, h('summary', {}, '還差材料的（' + rest.length + '）'), h('div', { class: 'grid' }, ...rest.map((t) => t.el))));
  }, back ? [{ text: '← 上一頁', cls: 'ghost', onClick: () => { setTimeout(back, 0); } }] : []);
}

/* 短劇打賭贏了：錢＋聲望（研究當下就入帳，存檔才一致） */
function winBet(S: GameState, k: string): string {
  const b = DRAMA[k]?.bet; if (!b) return '';
  S.money += b.money; addRep(S, b.rep); memoNote(S, '研究成功，' + b.text);
  return '\n🏆 ' + b.text + '：+' + moneyText(b.money) + '、聲望 +' + b.rep;
}
/* ---------- 研究台：穿越者筆記（灶台旁） ----------
   分「料理／手工／發明」三頁（香皂、毛衣這類不能吃的現代東西放手工，12-18 她說香皂不是料理）；每頁分成：可以研究、還差一點（列出缺什麼）、還沒認識的人（摺起來）、已完成（摺起來） */
let researchTab: 'dish' | 'hand' | 'tech' = 'dish';
const isFood = (key: string) => GOODS[key]?.kind === 'dish' || GOODS[key]?.kind === 'drink';
/* back：從灶台、工作台點進來的，底下多一顆「← 上一頁」回去（12-19 她：進研究台回不去灶台） */
export function research(g: TownHost, tab?: 'dish' | 'hand' | 'tech', back?: () => void) {
  const S = g.S;
  if (tab) researchTab = tab;
  live('📒 穿越者筆記', (body, redraw) => {
    const tabs = h('div', { class: 'modes three' }, ...([['dish', '🍳 現代料理'], ['hand', '🧶 現代手工'], ['tech', '⚙️ 發明']] as const).map(([k, t]) => { const b = btn(t, () => { researchTab = k; redraw(); }); if (researchTab === k) b.className = 'main'; return b; }));
    body.append(tabs);
    const info = ('現代的記憶，光靠妳一個人做不出來，要找懂行的熟人一起試。條件三個：認識對方、跟對方夠熟（好感）、付研究費' + (researchTab === 'tech' ? '，有些還要材料' : '') + '。做成了她也會更喜歡妳。' + (researchTab === 'tech' ? '發明做成就一直有效。' : (researchTab === 'dish' ? '學會的料理到家裡灶台的「🍿 現代料理」做。' : '學會的手工到工作台（或選單）的「合成書」做。')));
    type Ent = { name: string; ic: HTMLElement | string; by: string; ok: boolean; met: boolean; done: boolean; checks: [boolean, string][]; info: string; go: () => void; doneSub: string };
    const ents: Ent[] = researchTab !== 'tech' ? Object.keys(RECIPES).filter((k) => isFood('m_' + k) === (researchTab === 'dish')).map((k) => {
      const r = RECIPES[k], st = npc(S, r.by);
      return { name: r.name, ic: icon('m_' + k), by: r.by, met: st.met, done: S.recipes.includes(k), ok: researchOk(S, r) && S.money >= r.cost,
        checks: [[st.aff >= r.aff, '好感 ' + st.aff + '／' + r.aff], [S.money >= r.cost, moneyText(r.cost)]],
        info: '材料：' + need(S, r.need) + '・一次做 ' + r.out + ' 份・每份賣 ' + GOODS['m_' + k].sell + ' 文', doneSub: (researchTab === 'dish' ? '到灶台做（' : '到合成書做（') + need(S, r.need) + '）',
        go: () => {
          if (!learnRecipe(S, k)) { toast('還不行'); return; }
          const won = winBet(S, k); g.updateHud(); g.save(); closeSheet();
          g.playScene(DRAMA[k] ? dramaLines(k, S.story.step || 0) : RESEARCH_SCENE[k] || [], () => { banner('💡 穿越者的知識！學會了「' + r.name + '」' + won); research(g, undefined, back); });
        } };
    }) : Object.keys(TECHS).map((k) => {
      const t = TECHS[k], st = npc(S, t.by);
      return { name: t.name, ic: '⚙️', by: t.by, met: st.met, done: hasTech(S, k), ok: researchOk(S, t) && S.money >= t.cost && (!t.mat || canMake(S, t.mat)),
        checks: [[st.aff >= t.aff, '好感 ' + st.aff + '／' + t.aff], [S.money >= t.cost, moneyText(t.cost)], ...(t.mat ? [[canMake(S, t.mat), need(S, t.mat)] as [boolean, string]] : [])],
        info: t.desc, doneSub: t.desc,
        go: () => {
          const e = inventTech(S, k); if (e) { toast(e); return; }
          const won = winBet(S, k); g.updateHud(); g.save(); closeSheet();
          g.playScene(DRAMA[k] ? dramaLines(k, S.story.step || 0) : RESEARCH_SCENE[k] || [], () => { banner('⚙️ 發明成功！' + t.name + won); g.rebuild(); research(g, undefined, back); });
        } };
    });
    const label = (e: Ent) => h('span', {}, typeof e.ic === 'string' ? e.ic + ' ' : e.ic, e.name);
    const card = (e: Ent) => qrow(label(e), (researchTab === 'tech' ? e.info + '\n' : '') + '跟' + nm(e.by) + '一起・' + e.checks.map(([ok, t]) => (ok ? '✓' : '✗') + t).join('　'), researchTab === 'tech' ? '✓ 是已經達到的條件，✗ 是還差的；做成後效果一直有效。' : e.info, btn(researchTab === 'tech' ? '發明' : '研究', e.go, !e.ok));
    const ready = ents.filter((e) => !e.done && e.met && e.ok), near = ents.filter((e) => !e.done && e.met && !e.ok), unmet = ents.filter((e) => !e.done && !e.met), done = ents.filter((e) => e.done);
    body.append(qhead('✨ 現在就能做（' + ready.length + '）', info));
    if (ready.length) ready.forEach((e) => body.append(card(e))); else body.append(h('p', { class: 'pr' }, near.length ? '還沒有。看下面差什麼（✗ 的那項）。' : '還沒有。先多認識鎮上的人。'));
    if (near.length) { body.append(h('h3', {}, '⏳ 還差一點（' + near.length + '）')); near.forEach((e) => body.append(card(e))); }
    if (unmet.length) body.append(h('details', { class: 'fold' }, h('summary', {}, '❔ 還沒認識懂行的人（' + unmet.length + '）'), ...unmet.map((e) => row(label(e), '多到鎮上走走、認識新朋友就會出現'))));
    if (done.length) body.append(h('details', { class: 'fold' }, h('summary', {}, '✓ 已經' + (researchTab === 'tech' ? '發明' : '學會') + '（' + done.length + '）'), ...done.map((e) => row(label(e), e.doneSub))));
  }, back ? [{ text: '← 上一頁', cls: 'ghost', onClick: () => { setTimeout(back, 0); } }] : []);
}

/* ---------- 擺設：店裡賣的、背簍收著的、布置模式 ---------- */
/* 12-19 她：圖文要對得上 → 清單直接放擺設本身的圖（跟擺在地上的同一張），載不到才用表情符號 */
function decorLabel(k: string, text: string) {
  const im = h('img', { src: ASSET_BASE + 'decor/' + k + '.webp', alt: '' }) as HTMLImageElement;
  im.onerror = () => im.replaceWith(h('span', { class: 'ic' }, DECOR[k].ic));
  return h('span', {}, im, text);
}
export function decorRows(g: Host, where: string, body: HTMLElement, redraw: () => void) {
  const S = g.S, list = Object.keys(DECOR).filter((k) => DECOR[k].where === where);
  if (!list.length) return;
  body.append(h('h3', {}, where === 'seed' ? '花木' : '家具・擺設'), h('p', { class: 'pr how' }, '擺在家裡或院子（選單 →「布置」），每 10 點雅致，每天早上體力 +5。'));
  for (const k of list) {
    const D = DECOR[k];
    body.append(row(decorLabel(k, D.name), moneyText(decorPrice(S, k)) + '・' + (D.place === 'in' ? '放屋裡' : D.place === 'out' ? '放院子' : '屋裡院子都行') + '・雅致 +' + D.elegance + (S.decorBag[k] ? '・收著 ' + S.decorBag[k] : ''),
      btn('買', () => { if (!buyDecor(S, k)) toast('錢不夠'); else toast('買了' + D.name + '，到家裡用「布置」擺上去'); g.updateHud(); g.save(); redraw(); })));
  }
}
export function decorPanel(g: TownHost) {
  const S = g.S, here = S.map === 'house' ? 'in' : S.map === 'farm' ? 'out' : '';
  const body = h('div', {}, h('p', {}, '雅致度 ' + elegance(S) + '（每 10 點，每天早上體力 +5，最多 +30；現在 +' + eleganceBonus(S) + '）。家具在公輸木匠鋪買，花木在青禾種子鋪買。'));
  const keys = decorKeys(S);
  if (!here) body.append(h('p', { class: 'pr' }, '回到自己家裡或農場才能布置。'));
  else if (!keys.length) body.append(h('p', { class: 'pr' }, '還沒有收著的擺設，先去買幾件吧。'));
  else for (const k of keys) {
    const D = DECOR[k], ok = D.place === 'any' || D.place === here;
    body.append(row(decorLabel(k, D.name + ' ×' + decorHave(S, k)), ok ? (k === 'beehive' ? '農場草地、牧草地都能擺，擺好才會釀蜜；點蜂箱收蜂蜜，派同伴「照顧動物」會每天幫妳收' : '點「擺放」後，在地上點一格放下') : D.place === 'in' ? '要放屋裡' : '要放院子', btn('擺放', () => { closeSheet(); g.startPlacing(k); }, !ok)));
  }
  const btns = [...(here === 'in' ? [{ text: '搬家具', onClick: () => { g.startPlacing('__move'); } }] : []), ...(here ? [{ text: '收回模式', onClick: () => { g.startPlacing('__pick'); } }] : [])];
  sheet('🪴 布置', body, [...btns, { text: '關閉', cls: 'ghost' }]);
}

/* ---------- 鎮上地圖：俯瞰小地圖（她 12-17：新手進鎮不知道哪裡是哪裡）；點店直接到門口 ---------- */
const MAP_IC: Record<string, string> = { seed: '🌱', ranch: '🐄', mayor: '🏛', smith: '⚒', carpenter: '🪚', tavern: '🍶', doctor: '💊', casino: '🎲', courtesan: '🎼', black: '🌑' };
const MAP_COL: Record<string, string> = { g: '#9ccc78', p: '#e8dcc0', q: '#f1e6c8', b: '#b07a44', w: '#6fb3d8', t: '#5f9a4c', y: '#7fb35f', V: '#f0a8c8', o: '#c9b9a0', r: '#d8d2c8', E: '#e8dcc0' };
export function townMap(g: TownHost, M: { w: number; h: number; tiles: string[]; buildings: { id: string; label: string; x: number; y: number; w: number; h: number; front: { x: number; y: number } }[]; homes: { x: number; y: number; w: number; h: number }[] }) {
  const S = g.S, z = 12, W = M.w * z, H = M.h * z;
  const cv = h('canvas', { width: String(W), height: String(H) }) as HTMLCanvasElement, c = cv.getContext('2d')!;
  for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) { c.fillStyle = MAP_COL[M.tiles[y * M.w + x]] || '#9ccc78'; c.fillRect(x * z, y * z, z, z); }
  c.fillStyle = '#a89a86'; for (const o of M.homes) c.fillRect(o.x * z + 1, o.y * z + 1, o.w * z - 2, o.h * z - 2);
  const wrap = h('div', { class: 'tmap', style: 'width:' + W + 'px;height:' + H + 'px' }, cv);
  const tag = (x: number, y: number, text: string, cls: string) => { const e = h('span', { class: 'tm-tag ' + cls, style: 'left:' + x + 'px;top:' + y + 'px' }, text); wrap.append(e); return e; };
  for (const b of M.buildings) {
    const own = S.shops[b.id], lot = b.id.startsWith('lot');
    const label = own ? '我的' + SHOP_TYPES[own.type].name : lot ? '待售' : b.label;
    const blk = h('button', { class: 'tm-bld' + (lot && !own ? ' lot' : own ? ' mine' : ''), style: 'left:' + b.x * z + 'px;top:' + b.y * z + 'px;width:' + b.w * z + 'px;height:' + b.h * z + 'px' }, (own ? '🏮' : MAP_IC[b.id] || '🏷') + ' ' + label);
    blk.onclick = () => { closeSheet(); if (S.map === 'village') g.jumpTo('village', b.front.x, b.front.y); else g.warp?.({ to: 'village', x: b.front.x, y: b.front.y, name: '桃源鎮' }); };
    wrap.append(blk);
  }
  tag(28 * z, 11 * z, '廣場', 'area'); tag(28.5 * z, (M.h - 1.6) * z, '↓ 回農場', 'exit'); tag((M.w - 4) * z, 10.6 * z, '海邊 →', 'exit');
  const me = S.map === 'village' ? tag(S.x * z, S.y * z, '📍妳在這裡', 'me') : null;
  const box = h('div', { class: 'tmap-box' }, wrap);
  const body = h('div', {}, h('p', { class: 'pr' }, h('span', { class: 'how' }, '左右滑動看整個鎮，點一家店就直接到門口。灰色是民家，🏷 待售是可以買下來開店的空鋪面。'), '鎮上人口 ' + townPop(S) + '・聲望 ' + S.rep), box);
  sheet('🗺 桃源鎮', body, [{ text: '關閉', cls: 'ghost' }]);
  requestAnimationFrame(() => { box.scrollLeft = Math.max(0, (me ? S.x : 28) * z - box.clientWidth / 2); me?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); });
}

/* ---------- 換外形（家裡的衣櫃） ---------- */
export function wardrobe(g: Host) {
  const S = g.S, body = h('div', { class: 'looks' });
  const sx = genderOf(S.look);
  const top = h('img', { src: S.me?.on ? S.me.hero : ASSET_BASE + heroOf(S.look), alt: '', class: 'heropic' });   /* 立繪（12-17 她要回來） */
  for (const L of LOOKS.filter((x) => x.g === sx)) {
    const el = h('div', { class: 'item' + (S.look === L.id ? ' on' : '') }, h('img', { src: ASSET_BASE + 'chibi/' + L.id + '/walk.webp', alt: '', class: 'look' }), L.name);
    if (S.me?.on) el.classList.remove('on');
    el.onclick = () => { S.look = L.id as LookId; if (S.me) S.me.on = false; closeSheet(); toast('換好了！'); g.save(); };
    body.appendChild(el);
  }
  if (S.me) {   /* 裁縫台畫的自訂外觀 */
    const el = h('div', { class: 'item' + (S.me.on ? ' on' : '') }, h('img', { src: S.me.chibi, alt: '', class: 'look' }), '✨ 自己設計的');
    el.onclick = () => { S.me!.on = true; closeSheet(); toast('換好了！'); g.save(); };
    body.appendChild(el);
  }
  sheet('🪞 衣櫃・換外形', h('div', {}, top, body), [{ text: '🧵 裁縫台・自己設計', cls: 'main', onClick: () => { setTimeout(() => tailor(g), 0); } },
    /* 畫師偶爾把側面畫成反方向：自己設計的小人走路臉朝後面，按一下翻過來 */
    ...(S.me ? [{ text: '↔ 小人走路方向翻面', onClick: () => { S.me!.face = S.me!.face === 'R' ? 'L' : 'R'; g.save(); toast('翻好了，走走看'); } }] : []),
    { text: '關閉', cls: 'ghost' }]);
}

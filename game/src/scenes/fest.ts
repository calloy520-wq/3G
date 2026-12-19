import { dateOf, dateText, moneyText, seasonOf } from '../core/calendar';
import {
  bringTitle, datable, dragonPower, dragonRace, eveDinner, festBring, festBringList, festBringTier, festBringTip, festDate, festDone, festEve, festInv, festInvAhead,
  festLogLines, festToday, giveHongbao, giveHongbaoCost, laba, chongyang, solstice, newYearHongbao, riddleAnswer, riddleFinish, riddleNight, riddleOrder, riddlePick,
  type FestNow, type FestResult
} from '../core/fest';
import { castOf, npc } from '../core/people';
import { portrait } from '../data/art';
import { DATE_LABEL, FESTS, FEST_BRING, FEST_KEYS, FEST_WAIT, MONTHS, RIDDLES, dayName, festDateName } from '../data/fest';
import { GOODS } from '../data/goods';
import { ASSET_BASE } from '../render/images';
import { banner, h, toast } from '../ui/ui';
import { btn, icon, live, type Host } from './places';

export { FEST_AT, FEST_PROP } from '../data/fest';

type FestHost = Pick<Host, 'S' | 'updateHud' | 'save'>;
const name = (id: string) => castOf(id).name;
const text = (t: string, cls = '') => h('p', cls ? { class: cls, style: 'white-space:pre-line' } : { style: 'white-space:pre-line' }, t);
const note = (...kids: (Node | string)[]) => h('p', { class: 'festnote' }, ...kids);
const wrap = (...kids: HTMLElement[]) => h('div', { class: 'row2', style: 'flex-wrap:wrap' }, ...kids);
const mainBtn = (t: string, on: () => void, disabled = false) => { const b = btn(t, on, disabled); b.className = 'main'; return b; };

/* 節慶面板：點廣場中間的節慶攤（FEST_AT）或選單「節慶」打開。沒有節慶的日子列出一年的節慶和邀約 */
export function openFestival(g: FestHost) {
  const S = g.S, today = festToday(S);
  let msg = '', scene: FestResult['scene'], rid: { list: number[]; i: number; ok: number; ord: number[] } | null = null, rowing = false;
  live(today ? '🏮 ' + today.name : '🏮 節慶', (body, redraw) => {
    const f = festToday(S);
    /* 做完一件事：顯示結果、金色提示、存檔 */
    const act = (r: FestResult | null) => {
      if (r) { msg = r.msg; scene = r.scene; r.banners.forEach((b) => banner(b)); g.updateHud(); void g.save(true); }
      redraw();
    };
    const logBlock = () => { const L = festLogLines(S); if (L.length) body.append(h('h3', {}, '📜 節慶回憶'), ...L.map((t) => h('div', { class: 'pr' }, t))); };

    if (!f) {
      body.append(h('p', {}, '今天沒有節慶。今天是' + dateText(S.day) + '（' + MONTHS[seasonOf(S.day)] + dayName(dateOf(S.day)) + '）。'));
      const up = festInvAhead(S); if (up) body.append(note(up));
      for (const k of FEST_KEYS) { const x = FESTS[k]; body.append(h('div', { class: 'row3' }, h('span', {}, x.name, h('br'), h('small', {}, festDateName(x) + '・' + x.desc)))); }
      logBlock(); return;
    }
    if (rid) return riddleStep(f, redraw, act);
    if (rowing) return rowStep(body, (r) => dragonPower(S, r), (roll) => { rowing = false; act(dragonRace(S, () => roll)); });

    if (scene) {
      const im = h('img', { src: ASSET_BASE + portrait(scene.who), alt: '', style: 'display:block;max-height:180px;margin:0 auto 6px' }) as HTMLImageElement;
      im.onerror = () => im.remove();
      body.append(h('h3', {}, scene.title));
      if (scene.bg) { const bg = h('img', { src: ASSET_BASE + scene.bg, alt: '' }) as HTMLImageElement; bg.onerror = () => bg.remove(); body.append(h('div', { class: 'cg' }, bg)); }
      body.append(im);
    }
    if (msg) body.append(text(msg));
    body.append(h('p', {}, f.desc));

    const done = festDone(S, f.key), iv = festInv(S), late = festEve(S, f);
    const wait = () => h('p', { class: 'pr' }, (FEST_WAIT[f.key] || '') + '，', h('b', {}, '晚上 6 點後'), '再來這裡。');
    if (iv && !done && !late) body.append(note('💌 ', h('b', {}, name(iv.id) + '約了妳'), '，說好晚上見。'), wait());
    else if (iv && !done) {
      body.append(note('💌 ', h('b', {}, name(iv.id) + '約了妳'), '，在人群裡等著。'),
        wrap(f.key === 'eve' ? mainBtn('帶' + name(iv.id) + '回家吃年夜飯', () => act(eveDinner(S))) : mainBtn('赴' + name(iv.id) + '的約', () => act(festDate(S, f.key, iv.id)))));
    }
    /* 約人：晚上才約得到；白天有邀約的話上面已經提醒過 */
    const invite = () => {
      const ids = datable(S), label = DATE_LABEL[f.key] || '';
      if (ids.length && !late) { if (!iv) body.append(h('h3', {}, label), wait()); return; }
      if (!ids.length) { body.append(h('p', { class: 'pr' }, '還沒有夠熟的人可以邀（好感 20 以上）。')); return; }
      body.append(h('h3', {}, label), wrap(...ids.map((id) => btn(name(id) + (npc(S, id).married ? '♥' : ''), () => act(festDate(S, f.key, id))))));
    };

    if (f.key === 'lantern') {
      if (festDone(S, 'lantern_riddle')) body.append(h('p', { class: 'pr' }, '今年的燈謎猜過了。'));
      else if (riddleNight(S)) body.append(h('h3', {}, '🏮 猜燈謎（三題，猜中一題 300 文）'), wrap(btn('開始猜', () => { rid = { list: riddlePick(), i: 0, ok: 0, ord: riddleOrder() }; msg = ''; scene = undefined; redraw(); })));
      else body.append(h('p', {}, '🏮 燈謎攤', h('b', {}, '晚上 6 點後'), '在', h('b', {}, '鎮上廣場中間'), '擺出來，走過去點燈謎攤就能猜（三題，猜中一題 300 文）。'));
      if (done) body.append(h('p', { class: 'pr' }, '今晚已經和人賞過燈了。'));
      else if (riddleNight(S)) invite();
      else body.append(h('p', { class: 'pr' }, '花燈晚上 6 點後才點亮，到時候再來約人一起賞燈。'));
    } else if (done) {
      body.append(h('p', {}, f.key === 'newyear' ? '紅包領了、年也拜過了。今天才認識的人，第一次見面也會互相拜年（好感 +3）。' : '今年的' + f.name + '已經參加過了，好好休息吧。'));
    } else if (f.key === 'newyear') {
      body.append(wrap(mainBtn('領鎮長的紅包、四處拜年', () => act(newYearHongbao(S)))), h('p', { class: 'pr' }, '拜年：已經認識的人好感 +3；今天才認識的人，第一次見面時也 +3。'));
    } else if (f.key === 'dragon') {
      body.append(wrap(mainBtn('組隊參加龍舟賽', () => { rowing = true; redraw(); })), h('p', { class: 'pr' }, '鼓聲一響就拚命點「划！」，點得越快船越快；同伴越多、出發前帶吃的給龍舟隊加油，也會划得更快。拿名次有賞金，參加還送粽子。'));
    } else if (f.key === 'qixi') invite();
    else if (f.key === 'moon') { body.append(h('p', { class: 'pr' }, '鎮上送每戶月餅 3 個。')); invite(); }
    else if (f.key === 'chongyang') {
      body.append(wrap(mainBtn('一個人登後山（花 1.5 小時）', () => act(chongyang(S)))), h('p', { class: 'pr' }, '登高：體力 +30、菊花酒 ×2；一個人去聲望 +1，約人一起去對方好感 +8。'));
      const ids = datable(S); if (ids.length) body.append(h('h3', {}, '約誰一起登高？'), wrap(...ids.map((id) => btn(name(id) + (npc(S, id).married ? '♥' : ''), () => act(chongyang(S, id))))));
    }
    else if (f.key === 'solstice') body.append(wrap(mainBtn('去廣場搓湯圓（花 1 小時）', () => act(solstice(S)))), h('p', { class: 'pr' }, '家裡的伴侶和同伴都一起，大家好感 +3；體力 +40、湯圓 ×4。'));
    else if (f.key === 'laba') body.append(wrap(mainBtn('去醫館喝臘八粥', () => act(laba(S))), btn('幫白芷分粥（花 1 小時）', () => act(laba(S, true)))), h('p', { class: 'pr' }, '幫忙分粥：聲望 +2，白芷好感多 +3。'));
    else if (f.key === 'eve') body.append(wrap(mainBtn('回家吃年夜飯', () => act(eveDinner(S)))), h('p', { class: 'pr' }, '家裡的伴侶和同伴都會一起，大家好感 +5。'));

    if (f.key === 'newyear') {
      const gv = datable(S), cost = giveHongbaoCost(S);
      if (festDone(S, 'newyear_give')) body.append(h('p', { class: 'pr' }, '今年的紅包發完了。'));
      else if (gv.length) body.append(h('h3', {}, '🧧 換妳發紅包'), wrap(btn('發給 ' + gv.length + ' 位熟人（每包 200 文，共 ' + moneyText(cost) + '）', () => act(giveHongbao(S)), S.money < cost)), h('p', { class: 'pr' }, '好感 20 以上的人一人一包，各 +3。'));
    }
    /* 帶東西參加（龍舟賽划完了就不用再帶吃的去加油） */
    if (!(f.key === 'dragon' && done)) {
      if (festDone(S, f.key + '_bring')) body.append(h('p', { class: 'pr' }, bringTitle(f.key) + '：今年帶過了。'));
      else {
        const have = festBringList(S, f.key);
        body.append(h('h3', {}, FEST_BRING[f.key].h + '（可不帶）'));
        if (have.length) body.append(wrap(...have.map((k) => { const b = btn(' ' + GOODS[k].name + (festBringTier(f.key, k) === 3 ? '⭐' : ''), () => act(festBring(S, k))); b.prepend(icon(k)); return b; })));
        else body.append(h('p', { class: 'pr' }, '背簍裡還沒有合適的東西。'));
        body.append(h('p', { class: 'pr' }, festBringTip(f.key)));
      }
    }
    logBlock();

    /* 燈謎：一次一題，三個選項順序打亂 */
    function riddleStep(_f: FestNow, again: () => void, finish: (r: FestResult | null) => void) {
      const R = rid!, qi = R.list[R.i], r = RIDDLES[qi];
      body.append(h('h3', {}, '🏮 燈謎（' + (R.i + 1) + '／3）'), h('p', { class: 'riddle' }, r.q),
        wrap(...R.ord.map((j) => btn(r.a[j], () => {
          const a = riddleAnswer(qi, j); if (a.good) R.ok++;
          toast(a.good ? '猜對了！' : '答案是「' + a.answer + '」');
          R.i++; R.ord = riddleOrder();
          if (R.i >= R.list.length) { const n = R.ok; rid = null; finish(riddleFinish(S, n)); } else again();
        }))));
    }
  });
}

/* 端午龍舟賽小遊戲：8 秒內狂點「划！」，點越多 roll 越高（0～1），交給 dragonRace 算名次 */
export const ROW_SEC = 8, ROW_FULL = 48;
export const rowRoll = (taps: number) => Math.max(0, Math.min(1, taps / ROW_FULL));
function rowStep(body: HTMLElement, power: (roll: number) => number, done: (roll: number) => void) {
  /* 對手的終點位置就是名次門檻（12＝冠軍、8＝第二、5＝第三），妳的船照實力 power 前進，畫面和名次對得上 */
  const lanes = ['妳的隊伍', '漁家隊', '鏢局隊', '書院隊'], speed = [0, 11.9 / 13, 7.9 / 13, 4.9 / 13];
  const bars = lanes.map(() => h('i', { style: 'display:block;height:100%;width:0;background:#c0392b;border-radius:6px;transition:width .1s' }) as HTMLElement);
  bars.slice(1).forEach((b) => { b.style.background = '#8a9aa8'; });
  const clock = h('b', {}, String(ROW_SEC));
  body.append(h('h3', {}, '🐉 龍舟賽・剩 ', clock, ' 秒'),
    ...lanes.map((n, i) => h('div', { style: 'margin:4px 0' }, h('small', {}, (i ? '' : '🚣 ') + n), h('div', { style: 'height:12px;background:#eee3cf;border-radius:6px;overflow:hidden' }, bars[i]))));
  let taps = 0, ended = false;
  const go = h('button', { class: 'main', style: 'width:100%;font-size:1.5em;padding:22px 0;touch-action:manipulation' }, '🥁 划！') as HTMLButtonElement;
  go.onpointerdown = (e) => { e.preventDefault(); if (ended) return; taps++; go.style.transform = 'scale(.96)'; setTimeout(() => { go.style.transform = ''; }, 60); };
  body.append(h('p', { class: 'pr' }, '跟著鼓聲一直點！'), go);
  const t0 = performance.now();
  const tick = () => {
    if (!go.isConnected) return;   /* 中途關掉面板：這次不算 */
    const t = Math.min(ROW_SEC, (performance.now() - t0) / 1000);
    clock.textContent = String(Math.ceil(ROW_SEC - t));
    bars[0].style.width = Math.min(100, power(rowRoll(taps * ROW_SEC / Math.max(t, 0.5))) / 13 * 100 * (t / ROW_SEC)) + '%';
    for (let i = 1; i < 4; i++) bars[i].style.width = Math.min(100, speed[i] * 100 * (t / ROW_SEC)) + '%';
    if (t >= ROW_SEC) { ended = true; go.disabled = true; setTimeout(() => done(rowRoll(taps)), 500); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

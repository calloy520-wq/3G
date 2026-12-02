// 遊戲流程回歸測試（開發用，不推 GAS）：用 Playwright 真的開 Farm.html（假伺服器、不碰任何真存檔），測最容易壞的流程。
// 用法：node tests/play-tests.js（約 1 分鐘）。改到 Farm.html 的換日、金錢、節慶、天氣、存檔 migrate、男主角稱呼時跑一次。
const assert = require('assert');
const { openGame } = require('../tools/pw-play.js');

const HOOKS = ['openLedger', 'gstate', 'newDay', 'repay', 'festBring', 'festBringTier', 'festDate', 'festDo', 'festToday', 'gx', 'fmtMoney', 'weatherToday', 'stamMax', 'migrate', 'dateParts', 'fidx', 'closePanel'];
const EXPOSE = 'FIELD: function () { return FIELD; }';
let pass = 0, fail = 0;
async function game(save) { return openGame({ save, hook: HOOKS, expose: EXPOSE }); }
async function test(name, save, fn) {
  const g = await game(save);
  try {
    await g.page.evaluate(fn);
    assert.deepStrictEqual(g.errors, [], 'JS 錯誤：' + g.errors.join(' / '));
    pass++; console.log('ok  ' + name);
  } catch (e) { fail++; console.log('FAIL ' + name + '\n  ' + String(e.message || e).split('\n').slice(0, 4).join('\n  ')); }
  await g.close();
}
/* 在頁面裡用的小工具：放在每個測試函式開頭 */
const H = `const T = window.__T, S = T.S(), F = T.FIELD(), eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + '：拿到 ' + JSON.stringify(a) + '，應該是 ' + JSON.stringify(b)); }, ok = (v, m) => { if (!v) throw new Error(m || '條件不成立'); }, plot = (i) => S.plots[T.fidx(F.x0 + i, F.y0)];`;
const fn = (body) => new Function(H + body);

(async () => {
  await test('換日：時間體力重設、澆過水才長、昏倒體力 60 診金最多 300、換季枯萎', { day: 6, minutes: 900, money: 1000 }, fn(`
    Object.assign(plot(0), { till: true, crop: 'cabbage', age: 0, wet: true });
    Object.assign(plot(1), { till: true, crop: 'cabbage', age: 0, wet: false });
    S.stamina = 5; T.newDay(false); T.closePanel();
    eq(S.day, 7, '日子 +1'); eq(S.minutes, 360, '早上 6 點'); ok(S.stamina >= T.stamMax(), '睡飽體力全滿');
    eq(plot(0).age, 1, '澆過水的長一天'); eq(plot(1).age, 0, '沒澆的不長'); eq(plot(0).wet, false, '早上田又乾了');
    const m0 = S.money; T.newDay(true); T.closePanel();
    eq(S.stamina, 60, '昏倒體力 60'); ok(m0 - S.money <= 300 && m0 - S.money >= 0, '診金最多 300');
    S.day = 30; Object.assign(plot(2), { till: true, crop: 'cabbage', age: 0, wet: true }); T.newDay(false); T.closePanel();
    eq(T.dateParts().season, '夏', '進夏天'); eq(plot(2).crop, null, '春天的青菜換季枯掉');
  `));

  await test('天氣：雨天早上田自動澆透、當天才種的隔天照長、節慶放晴、冬天才下雪', { day: 7, minutes: 900 }, fn(`
    Object.assign(plot(0), { till: true, crop: 'cabbage', age: 0, wet: false });
    T.newDay(false); T.closePanel(); eq(T.weatherToday(), 'rain', '第 8 天下雨'); eq(plot(0).wet, true, '雨天自動澆透');
    Object.assign(plot(1), { till: true, crop: 'cabbage', age: 0, wet: false }); T.newDay(false); T.closePanel();
    eq(plot(1).age, 1, '下雨天才種的也算澆過');
    S.day = 75; eq(T.weatherToday(), 'sun', '中秋放晴');
    for (let d = 4; d <= 90; d++) { S.day = d; ok(T.weatherToday() !== 'snow', '第 ' + d + ' 天不該下雪'); }
    let snow = 0; for (let d = 91; d <= 120; d++) { S.day = d; const w = T.weatherToday(); ok(w !== 'rain', '冬天不下雨'); if (w === 'snow') snow++; }
    ok(snow > 0, '冬天會下雪');
  `));

  await test('金錢與債：分次還、全部還清送紅衣、沒錢不動、錢的寫法', { day: 10, money: 3000, debt: 2500 }, fn(`
    T.repay(500); eq([S.money, S.debt], [2500, 2000], '還 500');
    T.repay(99999); eq([S.money, S.debt], [500, 0], '最多還到欠的');
    ok(S.avatar.wardrobe.indexOf('red') >= 0, '還清送紅衣');
    S.debt = 100; S.money = 0; T.repay('all'); eq([S.money, S.debt], [0, 100], '沒錢不動');
    eq(T.fmtMoney(1500), '1 貫 500 文'); eq(T.fmtMoney(2000), '2 貫'); eq(T.fmtMoney(-5), '0 文'); eq(T.fmtMoney(999), '999 文');
  `));

  await test('短工拿掉：舊存檔的僱工欄位清掉、換日不扣工錢', { day: 10, money: 500, hire: [0, 1, 2], hands: 3, handsN: 3, handsOn: [0, 1, 2], replant: 'buy' }, fn(`
    ['hire', 'hands', 'handsN', 'handsOn', 'replant'].forEach(k => ok(!(k in S), k + ' 清掉了'));
    T.newDay(false); T.closePanel(); ok(S.money >= 500, '沒扣工錢（' + S.money + '）');
  `));

  await test('節慶：帶東西應景頭名、一年一次、赴約一次、新春發紅包要夠錢、錯過隔天收信', { day: 75, money: 1000, bag: { melon: 2, egg: 2 }, gen: { seed: { met: 1, aff: 40 }, ranch: { met: 1, aff: 30 } } }, fn(`
    eq(T.festToday().key, 'moon'); eq(T.festBringTier('moon', 'melon'), 3); eq(T.festBringTier('moon', 'egg'), 1); eq(T.festBringTier('moon', 'k_sachet'), 0, '手工不算收成');
    T.festBring('melon'); eq([S.bag.melon, S.money], [1, 1800], '頭名 800 文'); T.festBring('melon'); eq(S.bag.melon, 1, '一年只帶一次');
    const a0 = S.gen.seed.aff; S.minutes = 600; T.festDate('moon:seed'); eq(S.gen.seed.aff, a0, '白天約不到賞月'); T.closePanel(); S.minutes = 1100; T.festDate('moon:seed'); const a1 = S.gen.seed.aff; ok(a1 > a0, '赴約加好感'); T.closePanel();
    T.festDate('moon:seed'); eq(S.gen.seed.aff, a1, '今年賞過月不重複加'); T.closePanel();
    ok((S.festLog || []).length >= 2, '節慶回憶有記');
    S.day = 1; S.money = 100; T.festDo('give'); eq(S.money, 100, '錢不夠發紅包不扣'); T.closePanel();
    S.day = 49; S.fest = {}; S.festGo = {}; S.bag.f_qiaoguo = 0; T.newDay(false); eq(T.festToday().key, 'qixi'); T.closePanel(); T.newDay(false); T.closePanel();
    ok(S.bag.f_qiaoguo >= 2, '錯過七夕隔天收到巧果');
  `));

  /* 舊存檔：各種年代、缺欄位、壞值，都要能讀、能玩、不重來 */
  const OLD = [
    ['最早期：只有田和日子', { plots: {}, day: 3 }],
    ['沒有節慶、天氣、提示欄位的中期存檔', { plots: {}, day: 40, money: 5000, gen: { seed: { met: true, aff: 30 } }, fest: { moon: 0 } }],
    ['壞值：錢是負的、日子是字串、好感超界、節慶回憶亂掉', { plots: {}, day: 'x', money: -50, gen: { seed: { met: true, aff: 999 }, doctor: null }, festLog: [{ bad: 1 }, 'x', { y: 0, k: 'moon', t: '賞月' }], festInv: 'oops', tips: 5 }]
  ];
  for (const [name, sv] of OLD) {
    await test('舊存檔 migrate：' + name, Object.assign({ intro: 1 }, sv), fn(`
      ok(typeof S.day === 'number' && S.day >= 1, '日子是數字'); ok(S.money >= 0, '錢不會是負的');
      ok(S.tips && typeof S.tips === 'object', '提示欄位補上'); ok(Array.isArray(S.festLog), '節慶回憶是陣列');
      ok(S.festLog.every(x => x && typeof x.t === 'string'), '壞掉的回憶濾掉'); ok(S.festInv === null || typeof S.festInv === 'object', '邀約欄位正常');
      Object.keys(S.gen || {}).forEach(id => { const g = S.gen[id]; if (g && typeof g.aff === 'number') ok(g.aff <= 100 && g.aff >= -30, id + ' 好感夾在範圍內'); });
      T.newDay(false); T.closePanel(); ok(S.minutes === 360, '舊存檔也能換日');
      const again = T.migrate(JSON.parse(JSON.stringify(S))); ok(again && again.day === S.day, 'migrate 兩次結果一樣');
    `));
  }
  await test('migrate：不是存檔的東西回 null（讀檔、讀回備份才不會蓋掉進度）', {}, fn(`
    eq(T.migrate(null), null); eq(T.migrate({ hello: 1 }), null); eq(T.migrate('abc'), null);
  `));

  await test('男主角稱呼：叫主角的姑娘、妳換掉，鎮上其他姑娘不動', { avatar: { gender: 'm', look: 'm1', outfit: 'farmer', wardrobe: ['farmer'] } }, fn(`
    eq(S.avatar.gender, 'm');
    const a = T.gx('這位姑娘，妳今天也來啦'); ok(a.indexOf('這位公子') >= 0, '這位姑娘→這位公子：' + a); ok(a.indexOf('妳') < 0, '妳→你：' + a);
    S.avatar.gender = 'f'; eq(T.gx('這位姑娘'), '這位姑娘', '女主角不換');
  `));

  { /* 新功能小紙條：老玩家登入後跳一次、關掉不再跳；新玩家不跳 */
    const g = await game({ day: 40 });
    try {
      await g.page.waitForFunction(() => /桃源鎮有新鮮事/.test(document.getElementById('panel').innerText), null, { timeout: 15000 });
      const txt = await g.page.evaluate(() => document.getElementById('panel').innerText);
      assert.ok(!/成人/.test(txt), '不提成人模式');
      await g.page.waitForTimeout(600); await g.page.click('[data-close]');
      assert.strictEqual(await g.page.evaluate(() => window.__T.S().newsSeen), '2026-12a');
      await g.page.waitForTimeout(9000);
      assert.ok(!/桃源鎮有新鮮事/.test(await g.page.evaluate(() => document.getElementById('veil').hidden ? '' : document.getElementById('panel').innerText)), '看過不再跳');
      pass++; console.log('ok  新功能小紙條：老玩家跳一次、不提成人模式、關掉不再跳');
    } catch (e) { fail++; console.log('FAIL 新功能小紙條\n  ' + String(e.message || e).split('\n')[0]); }
    await g.close();
    const g2 = await game({ day: 2 });
    await g2.page.waitForTimeout(9000);
    const shown = await g2.page.evaluate(() => !document.getElementById('veil').hidden && /桃源鎮有新鮮事/.test(document.getElementById('panel').innerText));
    if (shown) { fail++; console.log('FAIL 新玩家不該跳新功能小紙條'); } else { pass++; console.log('ok  新玩家（前三天）不跳新功能小紙條'); }
    await g2.close();
  }

  await test('家計簿：一頁切換夥伴工作、掌櫃可放回田裡、早上做的事記下來（舊存檔沒有紀錄也能開）', { day: 12 }, new Function(H + `return (async () => { const wait = () => new Promise(r => setTimeout(r, 500));
    ['hongling', 'xue'].forEach(id => Object.assign(T.gstate(id), { met: true, joined: true, aff: 60 }));
    T.openLedger(); ok(document.querySelector('[data-lwork="hongling:mine"]'), '列出紅綾的工作'); await wait();
    document.querySelector('[data-lwork="hongling:mine"]').click(); eq(T.gstate('hongling').work, 'mine', '點了就改');
    S.shops = { lotA: { type: 'snack', price: 'fair', stock: {}, mgr: 'xue', name: '', opened: 1, last: null } };
    T.openLedger(); ok(document.querySelector('[data-lwork="xue:auto"]').disabled, '當掌櫃時不能選下田工作'); await wait();
    document.querySelector('[data-lfree="xue"]').click(); eq(S.shops.lotA.mgr, '', '不當掌櫃');
    T.newDay(false); T.closePanel(); eq(S.helpLog.day, S.day, '記下今天'); ok(S.helpLog.lines.some(t => t.indexOf('燕紅綾') === 0), '有紅綾做的事');
    const m = T.migrate(Object.assign(JSON.parse(JSON.stringify(S)), { helpLog: 5 })); eq(m.helpLog, null, '壞掉的紀錄清掉');
  })();`));

  await test('全年齡版退回精簡前：新版材料存檔（matV）換回舊物品、倉庫放回背簍，不讓玩家重來', { matV: 1, bag: { veg: 5, fish: 3, jade: 1, egg: 4 }, mat: { wood: 10, stone: 2, grass: 0 }, store: { egg: 7, wood: 3, pearl: 2 }, keep: { veg: 2 } }, fn(`
    eq(S.matV, undefined, '標記拿掉'); eq(S.store, undefined, '倉庫拿掉');
    eq([S.bag.cabbage, S.bag.fish_crucian, S.bag.ore_jade, S.bag.coral, S.bag.egg], [5, 3, 1, 2, 11], '材料換回舊物品、倉庫的蛋放回背簍');
    eq(S.mat.wood, 13, '倉庫的木頭回木料'); eq(S.keep.cabbage, 2, '保留數量跟著換');
    ok(!('veg' in S.bag) && !('fish' in S.bag), '新版材料代號不留');
    ok(!document.querySelector('[data-imgset]'), '選單沒有生圖設定');
  `));

  console.log('\n' + pass + ' 項通過，' + fail + ' 項失敗');
  process.exit(fail ? 1 : 0);
})();

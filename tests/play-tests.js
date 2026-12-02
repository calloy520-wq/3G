// 遊戲流程回歸測試（開發用，不推 GAS）：用 Playwright 真的開 Farm.html（假伺服器、不碰任何真存檔），測最容易壞的流程。
// 用法：node tests/play-tests.js（約 1 分鐘）。改到 Farm.html 的換日、金錢、節慶、天氣、存檔 migrate、男主角稱呼時跑一次。
const assert = require('assert');
const { openGame } = require('../tools/pw-play.js');

const HOOKS = ['openLedger', 'gstate', 'newDay', 'repay', 'festBring', 'festBringTier', 'festDate', 'festDo', 'festToday', 'gx', 'fmtMoney', 'weatherToday', 'stamMax', 'migrate', 'dateParts', 'fidx', 'closePanel', 'storeTake', 'storePut', 'storeLeft', 'bagSlots', 'refreshHud', 'storeMorning', 'matName', 'openSpringBuild', 'releaseDuck', 'openMeatStall', 'openCraft', 'cfAdd', 'craftGo', 'chatBag', 'chatBagGo', 'haveOf', 'spendOf', 'invById', 'openKitchen', 'openEntrust', 'entrustGo', 'villageMorning', 'hookOf', 'hookDone', 'openLazy', 'lazyGo', 'loveGive', 'loveReqOf', 'openGeneral'];
const EXPOSE = 'FIELD: function () { return FIELD; }, CF: function () { return CF; }, GOODS: function () { return GOODS; }';
let pass = 0, fail = 0;
async function game(save, answers) { return openGame({ save, hook: HOOKS, expose: EXPOSE, answers }); }
async function test(name, save, fn, answers) {
  const g = await game(save, answers);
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
const afn = (body) => new Function(H + 'const wait = (ms) => new Promise(r => setTimeout(r, ms)); return (async () => {' + body + '})();');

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

  await test('新版倉庫：舊物品換成新材料、雞窩的蛋搬進倉庫、每天領 10 點、存東西、動物吃倉庫的菜產東西、包包 20 格', { day: 20, money: 500, nest: 3, bag: { cabbage: 2, radish: 1, fish_carp: 2, ore_copper: 4, ore_jade: 1, bug_butterfly: 1, h_eggrice: 1 }, mat: { wood: 5, stone: 1, grass: 0 }, animals: [{ id: 'a1', kind: 'chicken', name: '雞1', love: 10, fed: false, petted: false, ready: false, days: 0, baby: 0 }, { id: 'a2', kind: 'sheep', name: '羊1', love: 0, fed: false, petted: false, ready: true, days: 0, baby: 0 }] }, fn(`
    eq([S.bag.veg, S.bag.fish, S.bag.jade, S.bag.flower, S.bag.h_eggrice], [3, 2, 1, 1, 1], '舊物品換成新材料');
    ok(!('cabbage' in S.bag) && !('ore_copper' in S.bag), '舊代號清掉'); eq(S.mat.stone, 5, '銅礦併成石');
    eq([S.store.egg, S.store.cloth, S.nest], [3, 1, 0], '雞窩的蛋、待收的羊毛搬進倉庫');
    S.store.veg = 5; S.store.jade = 4;
    T.storeTake('jade'); T.storeTake('jade'); T.storeTake('jade'); eq([S.bag.jade, T.storeLeft()], [4, 1], '稀有 3 點');
    T.storeTake('jade'); eq(S.bag.jade, 4, '額度不夠就不給'); T.storeTake('veg'); eq([S.bag.veg, T.storeLeft()], [4, 0], '基礎 1 點');
    T.closePanel(); T.storePut('fish'); eq([S.bag.fish, S.store.fish], [0, 2], '存進倉庫'); T.closePanel(); S.bag.egg = 3; T.storePut('egg:1'); eq(S.bag.egg, 2, '存 1 只存一個'); T.closePanel();
    S.bag.cabbage = 2; T.refreshHud(); eq(S.bag.veg, 6, '收成的舊代號馬上換');
    T.newDay(false); T.closePanel(); ok(S.animals[0].love > 10 && S.animals[1].days >= 1, '動物吃了倉庫的菜'); ok(S.store.egg >= 4, '雞蛋直接進倉庫'); eq(T.storeLeft(), 10, '隔天額度重來');
    for (let i = 0; i < 25; i++) S.bag['x_test' + i] = 0; for (let i = 0; i < 22; i++) S.bag['h_t' + i] = 1;
    T.refreshHud(); ok(!(S.bag.veg > 0) && !(S.bag.jade > 0) && S.store.jade >= 4, '包包超過 20 格，材料先送倉庫');
  `));

  await test('自由合成接聊天：一定做得出來、價值照材料點數、AI 沒回應用樸素名字、找她一起做會教發明、定情信物送到就記住、支線收自己做的料理、聊天拿出東西', { day: 20, money: 500, bag: { veg: 3, egg: 3, honey: 1 }, mat: { wood: 5, stone: 5, grass: 0 }, gen: { hongling: { met: 1, aff: 85, mem: { summary: '', turns: [] } }, seed: { met: 1, aff: 55 } } }, afn(`
    const CF = T.CF(), G = T.GOODS();
    T.openCraft(); T.cfAdd('veg'); T.cfAdd('veg'); T.cfAdd('honey'); CF.cat = 'food'; CF.helper = 'seed';
    T.craftGo(); await wait(300);
    const x = S.inventions[S.inventions.length - 1];
    eq([x.name, x.cat, x.sell, x.stam, x.pts], ['蜜汁炒青菜', 'food', 200, 65, 5], '料理：名字照 AI、價值＝材料點數');
    eq([S.bag.veg, S.bag.honey || 0, S.bag[x.id]], [1, 0, 1], '只扣放進去的材料');
    ok(S.tech && S.tech.compost, '一起做的青禾教了堆肥法'); eq(S.gen.seed.craftDay, S.day, '一起做記一天一次好感');
    document.querySelectorAll('[data-close]').forEach(b => b.click()); await wait(100);
    while (document.querySelector('.cutscene, [data-cutnext]')) { document.querySelector('[data-cutnext]') ? document.querySelector('[data-cutnext]').click() : document.querySelector('.cutscene').click(); await wait(50); }
    eq(T.haveOf('c:food'), 1, '支線認得自己做的料理');
    CF.helper = ''; CF.cat = 'token'; CF.forId = 'hongling'; CF.mats = {}; T.cfAdd('egg'); T.cfAdd('egg'); document.getElementById('cfIn').value = 'fallback';
    T.craftGo(); await wait(300);
    const t = S.inventions[S.inventions.length - 1];
    ok(/蛋/.test(t.name) && t.cat === 'token' && G[t.id].token === 'hongling', 'AI 沒回應也做得出來，用樸素名字：' + t.name);
    eq(T.haveOf('c:gift'), 1, '定情信物也算小禮物');
    T.chatBag('hongling'); ok(document.querySelector('[data-cbag="hongling:give:' + t.id + '"]'), '聊天能拿出包包的東西');
    T.chatBagGo('hongling:show:' + x.id); await wait(200);
    ok(/給你看/.test(window.__chat.gave) && /蜜汁炒青菜/.test(window.__chat.gave), '給她看：東西寫進這一句的判定'); eq(S.bag[x.id], 1, '看一看不會少');
    T.chatBagGo('hongling:give:' + t.id); await wait(200);
    eq(S.gen.hongling.token.name, t.name, '定情信物永久記名字'); ok(/定情信物/.test(window.__chat.gave), 'AI 知道是定情信物');
    T.chatBagGo('hongling:use:' + x.id); await wait(200); eq(S.bag[x.id] || 0, 0, '一起吃掉一份'); ok(window.__chat.token.indexOf(t.name) === 0, '之後聊天都帶著信物名字');
    S.bag.honey = 2; T.spendOf('c:food', 1); eq(S.bag.honey, 2, '沒有料理時不會亂扣材料');
    T.openKitchen(); ok(/去合成/.test(document.getElementById('panel').innerText) && !document.querySelector('[data-learn]'), '灶台不再研究配方');
  `), { farmCraft: (n, mats, cat, wish) => wish === 'fallback' ? {} : ({ name: '蜜汁炒青菜', emoji: '🥬', desc: '甜甜的', roast: '這也能吃？', wear: false }), farmChat: (n, id, msg, ctx) => { window.__chat = ctx; return { reply: '嗯。', mood: 'smile', affinity: 0, summary: '', scene: '', card: null, ok: null }; } });

  await test('村民生活感：託付隔天送進包包、稀有要好感 30、晨報鉤子當天有效、懶人採集一天 3 次、戀人委託交禮物、舊存檔壞資料清掉', { day: 30, money: 500, stamina: 100, asks: 'bad', hooks: { list: 'x' }, loveReq: { a: 'nobody' }, bag: {}, mat: { wood: 0, stone: 0, grass: 0 }, gen: { hongling: { met: 1, aff: 20, mem: { summary: '', turns: [] } }, seed: { met: 1, aff: 40, mem: { summary: '', turns: [] } }, smith: { met: 1, aff: 35, mem: { summary: '', turns: [] } }, carpenter: { met: 1, aff: 35, mem: { summary: '', turns: [] } } } }, afn(`
    eq([JSON.stringify(S.asks), S.hooks, S.loveReq], ['[]', null, null], '壞掉的短期資料清掉');
    T.entrustGo('hongling:herb:1'); eq(S.asks.length, 0, '好感 20 不能託稀有');
    T.entrustGo('hongling:rice:3'); eq(S.asks.length, 1, '基礎可以託'); T.entrustGo('hongling:rice:3'); eq(S.asks.length, 1, '一天一次');
    T.entrustGo('seed:honey:9'); eq(S.asks[1].n, 1, '稀有只給 1 份');
    S.loveReq = null; const notes = T.villageMorning(); eq(S.asks.length, 2, '當天的還沒送'); S.day++;
    const n2 = T.villageMorning(); eq([S.bag.rice, S.bag.honey, S.asks.length], [3, 1, 0], '隔天早上送進包包'); ok(n2.some(t => /照妳拜託的/.test(t)), '晨報寫出來');
    S.hooks = { day: S.day, list: [{ id: 'seed', i: 3, w: 'talk', m: '' }] }; ok(T.hookOf('seed'), '有鉤子');
    const a0 = S.gen.seed.aff; ok(T.hookDone('seed', 'talk') > 0 && S.gen.seed.aff > a0, '照做多好感'); ok(!T.hookOf('seed'), '只算一次');
    S.hooks.day = S.day - 1; S.hooks.list[0].done = 0; ok(!T.hookOf('seed'), '過夜作廢');
    T.lazyGo('mine:r'); eq(S.bag.jade || 0, 1, '鐵英姊好感 35 開稀有'); T.lazyGo('mine:b'); T.lazyGo('mine:b'); T.lazyGo('mine:b');
    eq([S.mat.stone, S.stamina], [4, 80], '一天 3 次、基礎 2 份 5 體力、稀有 10 體力');
    T.lazyGo('forest:r'); ok(!(S.bag.herb > 0), '翠微沒好感不開稀有');
    S.bag.k_fan = 1; T.closePanel();
    S.loveReq = { a: 'smith', b: 'carpenter', w: 'gift', day: S.day, until: S.day + 2 };
    const ca = S.gen.carpenter.aff; T.loveGive('smith', 'k_fan'); await wait(100);
    ok(!(S.bag.k_fan > 0) && !S.loveReq && S.gen.carpenter.aff > ca, '戀人委託：交出去兩個人都開心');
  `));

  await test('新版材料試玩修正：大溫泉不再要背包的陶土竹子、舊代號顯示新名字、胖鴨帶得回雞舍、肉攤寫清楚算什麼', { day: 30, money: 2000, spring: 2, tools: { hoe: 1, can: 1, axe: 1, pick: 2, rod: 1, net: 1 }, mat: { wood: 100, stone: 100, grass: 0 } }, fn(`
    eq(T.matName('ore_iron'), '石料'); eq(T.matName('fish_koi'), '魚'); eq(T.matName('wood'), '木料');
    T.openSpringBuild(); ok(!document.querySelector('[data-spring]').disabled, '石 100、木 100 就能挖大溫泉'); T.closePanel();
    const n0 = S.animals.length; T.releaseDuck(true); eq(S.animals.length, n0 + 1, '釣到的胖鴨直接住進雞舍');
    S.minutes = 600; T.openMeatStall(); ok(/算「魚」/.test(document.getElementById('panel').innerText), '肉攤寫進包包算魚'); T.closePanel();
  `));

  await test('短工拿掉：舊存檔的僱工欄位清掉、換日不扣工錢', { day: 10, money: 500, hire: [0, 1, 2], hands: 3, handsN: 3, handsOn: [0, 1, 2], replant: 'buy' }, fn(`
    ['hire', 'hands', 'handsN', 'handsOn', 'replant'].forEach(k => ok(!(k in S), k + ' 清掉了'));
    T.newDay(false); T.closePanel(); ok(S.money >= 500, '沒扣工錢（' + S.money + '）');
  `));

  await test('節慶：帶東西應景頭名、一年一次、赴約一次、新春發紅包要夠錢、錯過隔天收信', { day: 75, money: 1000, bag: { veg: 2, egg: 2 }, gen: { seed: { met: 1, aff: 40 }, ranch: { met: 1, aff: 30 } } }, fn(`
    eq(T.festToday().key, 'moon'); eq(T.festBringTier('moon', 'veg'), 3); eq(T.festBringTier('moon', 'egg'), 1); eq(T.festBringTier('moon', 'k_sachet'), 0, '手工不算收成');
    T.festBring('veg'); eq([S.bag.veg, S.money], [1, 1800], '頭名 800 文'); T.festBring('veg'); eq(S.bag.veg, 1, '一年只帶一次');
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

  await test('男主角稱呼：叫主角的姑娘、妳換掉，村裡其他姑娘不動', { avatar: { gender: 'm', look: 'm1', outfit: 'farmer', wardrobe: ['farmer'] } }, fn(`
    eq(S.avatar.gender, 'm');
    const a = T.gx('這位姑娘，妳今天也來啦'); ok(a.indexOf('這位公子') >= 0, '這位姑娘→這位公子：' + a); ok(a.indexOf('妳') < 0, '妳→你：' + a);
    S.avatar.gender = 'f'; eq(T.gx('這位姑娘'), '這位姑娘', '女主角不換');
  `));

  { /* 新功能小紙條：老玩家登入後跳一次、關掉不再跳；新玩家不跳 */
    const g = await game({ day: 40 });
    try {
      await g.page.waitForFunction(() => /桃源村有新鮮事/.test(document.getElementById('panel').innerText), null, { timeout: 15000 });
      const txt = await g.page.evaluate(() => document.getElementById('panel').innerText);
      assert.ok(!/成人/.test(txt), '不提成人模式');
      await g.page.waitForTimeout(600); await g.page.click('[data-close]');
      assert.strictEqual(await g.page.evaluate(() => window.__T.S().newsSeen), '2026-12a');
      await g.page.waitForTimeout(9000);
      assert.ok(!/桃源村有新鮮事/.test(await g.page.evaluate(() => document.getElementById('veil').hidden ? '' : document.getElementById('panel').innerText)), '看過不再跳');
      pass++; console.log('ok  新功能小紙條：老玩家跳一次、不提成人模式、關掉不再跳');
    } catch (e) { fail++; console.log('FAIL 新功能小紙條\n  ' + String(e.message || e).split('\n')[0]); }
    await g.close();
    const g2 = await game({ day: 2 });
    await g2.page.waitForTimeout(9000);
    const shown = await g2.page.evaluate(() => !document.getElementById('veil').hidden && /桃源村有新鮮事/.test(document.getElementById('panel').innerText));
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

  console.log('\n' + pass + ' 項通過，' + fail + ' 項失敗');
  process.exit(fail ? 1 : 0);
})();

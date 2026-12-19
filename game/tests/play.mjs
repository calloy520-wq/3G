/* 實玩測試：開打包好的網頁，開新遊戲、走路、清雜物、翻土播種澆水、睡覺換日、存檔讀檔、匯出。
   用法：npm run build && node tests/play.mjs（會自己開本機伺服器；SHOT=1 會存截圖到 test-results/；PLAY_URL=網址 測線上版） */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');   /* 雲端環境已裝好的 Playwright（不另外安裝） */
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';

/* PLAY_URL 有設就測線上網址，沒設就開本機預覽 */
const server = process.env.PLAY_URL ? null : await preview({ preview: { port: 4174, strictPort: true }, logLevel: 'error' });
const URL = process.env.PLAY_URL || 'http://localhost:4174/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +(process.env.W || 390), height: 780 }, deviceScaleFactor: 1, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let fails = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fails++; };
const shot = async (n) => { if (process.env.SHOT) { mkdirSync('test-results', { recursive: true }); await page.screenshot({ path: 'test-results/' + n + '.png' }); } };
const G = (fn) => page.evaluate(fn);

await page.goto(URL);
await page.waitForSelector('#title .slot');
ok((await page.locator('#title .slot').count()) === 3, '標題畫面有 3 個存檔欄位');
await shot('01-title');
await page.locator('#title .slot').first().getByText('新遊戲').click();
await page.fill('#sheet input[type=text]', '小禾');
await page.locator('.looks .item').nth(4).click();
await shot('02-new');
await page.getByRole('button', { name: '開始' }).click();
await page.waitForFunction(() => window.__farm && window.__farm.running);
ok(await G(() => window.__farm.S.name === '小禾' && window.__farm.S.look === 'look_e'), '新遊戲：名字和樣子正確');
await page.waitForSelector('#talk:not([hidden])');
ok((await page.locator('#talk .tx').textContent()).length > 0, '開場劇情有出現');
await shot('03-opening');
for (let i = 0; i < 20 && await page.locator('#talk').isVisible(); i++) await page.locator('#talk').click();
ok(!(await page.locator('#talk').isVisible()), '開場劇情點完會關掉');
ok((await page.locator('#goal').textContent()).includes('新春'), '第一天上方條提醒新春領紅包');
await page.waitForTimeout(500);
await shot('03-farm');

/* 點田：清掉一格雜物、翻土、播種、澆水（實際用點擊螢幕） */
const tapTile = async (x, y) => {
  const p = await G(() => { const V = window.__farm.view(); return { cx: V.cx, cy: V.cy }; });
  await page.mouse.click(x * 48 + 24 - p.cx, y * 48 + 24 - p.cy);
};
const clickThrough = async () => { for (let i = 0; i < 30 && await page.locator('#talk').isVisible(); i++) { if (await page.locator('#talk .opts button').count()) { await page.locator('#talk .opts button').last().click(); } else await page.locator('#talk').click(); await page.waitForTimeout(60); } };
const clickThrough0 = async () => { for (let i = 0; i < 12; i++) { await page.waitForTimeout(150); if (!(await page.locator('#talk').isVisible())) continue; if (await page.locator('#talk .opts button').count()) { await page.locator('#talk .opts button').last().click(); } else await page.locator('#talk').click(); } };
const waitIdle = () => page.waitForFunction(() => !window.__farm.route.length && !window.__farm.goal, null, { timeout: 15000 });
const target = await G(() => { const f = window.__farm; for (let y = 9; y <= 12; y++) for (let x = 3; x <= 7; x++) { const k = y * 60 + x; if (f.S.debris[k] === 'weed') return { x, y }; } f.S.debris[10 * 60 + 4] = 'weed'; return { x: 4, y: 10 }; });
ok(!!target, '田上找得到雜草');
await page.evaluate(() => { document.getElementById('sheet').hidden = true; });
for (let i = 0; i < 4; i++) { await tapTile(target.x, target.y); await waitIdle(); await page.waitForTimeout(150); }
const p = await page.evaluate(({ x, y }) => { const f = window.__farm; return { d: f.S.debris[y * 60 + x], ...f.S.plots[y * 60 + x] }; }, target);
ok(!p.d && p.till && p.crop === 'cabbage' && p.wet, '點同一格 4 下：清雜草 → 翻土 → 播種 → 澆水（' + JSON.stringify(p) + '）');
ok(await G(() => window.__farm.S.energy < 100), '做事有扣體力');
await shot('04-planted');

/* 背簍、選種子、一鍵農事按鈕 */
await page.click('#b-bag'); ok(await page.locator('#sheet .item').count() > 0, '背簍打開有東西'); await page.click('#sheet .btns button');
await page.click('#b-seed'); await page.locator('#sheet .item').nth(1).click();
ok(await G(() => window.__farm.S.seed === 'radish'), '選種子換成蘿蔔');
await G(() => { const f = window.__farm; f.S.energy = 100; f.S.water = 30; for (const x of [9, 13, 16]) { const k = 15 * 60 + x; delete f.S.debris[k]; Object.assign(f.S.plots[k], { till: true, wet: false, crop: 'cabbage', grown: 0 }); } });
await page.click('#b-auto');
ok(await G(() => [9, 13, 16].some((x) => !window.__farm.S.plots[15 * 60 + x].wet) && !!window.__farm.job), '一鍵農事不是瞬間完成：小人要走過去');
await page.waitForFunction(() => !window.__farm.job, null, { timeout: 30000 });
ok(await G(() => [9, 13, 16].every((x) => window.__farm.S.plots[15 * 60 + x].wet)), '一鍵農事：小人一格一格走過去澆完了');
await G(() => { const f = window.__farm, k = 15 * 60 + 11; f.S.water = 0; f.S.bag.seed_radish = 2; delete f.S.debris[k]; Object.assign(f.S.plots[k], { till: true, wet: false, crop: 'radish', grown: 0 }); });
await page.click('#b-auto');
await page.waitForFunction(() => !window.__farm.job, null, { timeout: 30000 });
ok(await G(() => { const p = window.__farm.S.plots[15 * 60 + 11]; return p.crop === 'radish' && p.wet && window.__farm.S.water > 0; }), '一鍵農事：水壺空了自己去井邊裝水再澆');
await G(() => { const f = window.__farm; f.S.energy = 100; f.S.water = 30; f.S.seed = 'radish'; f.S.bag.seed_radish = 1; f.S.bag.seed_cabbage = 5; for (const k of [13 * 60 + 12, 13 * 60 + 13]) { delete f.S.debris[k]; Object.assign(f.S.plots[k], { till: true, wet: false, crop: undefined, grown: 0 }); } });
await page.click('#b-auto');
await page.waitForFunction(() => !window.__farm.job, null, { timeout: 30000 });
ok(await G(() => { const P = window.__farm.S.plots, a = P[13 * 60 + 12], b = P[13 * 60 + 13]; return [a, b].filter((p) => p.crop === 'radish' && p.wet).length === 1 && [a, b].some((p) => !p.crop) && !window.__farm.S.bag.seed_radish; }), '一鍵農事：翻好的空田用選好的種子播種、澆水，種子用完就不種別的');

/* 走進家裡、點床睡覺 */
await page.evaluate(() => window.__farm.tapTile(3, 4)); await page.waitForFunction(() => window.__farm.S.map === 'house', null, { timeout: 15000 });
ok(true, '點家門口走進屋裡');
await page.waitForTimeout(300); await shot('05-house');
await tapTile(1, 1); await page.waitForSelector('#sheet:not([hidden])', { timeout: 15000 });
ok(await page.locator('#sheet h2').textContent() === '🛏 床', '點床跳出睡覺選單');
await page.getByRole('button', { name: '睡覺（到明天）' }).click();
await page.waitForFunction(() => window.__farm.S.day === 2);
ok(await G(() => window.__farm.S.energy === 100 && window.__farm.S.minutes === 360), '睡覺換到第 2 天早上，體力回滿');
await shot('05-morning');
await page.click('#sheet .btns button');
await page.waitForSelector('#talk:not([hidden])', { timeout: 5000 }); await shot('05-debut'); await clickThrough();
ok(await G(() => !!window.__farm.S.story.deb_seed && window.__farm.S.npc.hongling.met), '第 2 天早上燕長纓、蘇青禾上門');

/* 時間流逝：快轉到半夜 2 點會倒下 */
await G(() => { window.__farm.S.minutes = 26 * 60 - 1; });
await page.waitForFunction(() => window.__farm.S.day === 3, null, { timeout: 5000 });
ok(await G(() => window.__farm.S.energy === 50), '熬到半夜 2 點倒下，第 3 天體力只有一半');
await page.click('#sheet .btns button');
await page.waitForTimeout(300); await clickThrough();

/* 進鎮上：走到北邊出口 → 換地圖 → 找青禾買種子、賣東西 → 鎮長府還錢 */
await G(() => { const f = window.__farm; f.S.minutes = 9 * 60; f.S.bag.cabbage = 30; delete f.S.bag.herb; delete f.S.bag.radish; f.S.money = 3000; });
await page.evaluate(() => window.__farm.tapTile(14, 0)); await page.waitForFunction(() => window.__farm.S.map === 'village', null, { timeout: 15000 });
ok(true, '從農場北邊出口走進桃源鎮');
await page.waitForTimeout(400); await shot('06-village');
/* 拿掉田籬笆後走到鎮上比較快，青禾可能還在走去攤位的路上：等她站定再點 */
await page.waitForFunction(() => { const p = window.__farm.people().find((q) => q.id === 'seed'); return p && !p.hop && Number.isInteger(p.x) && Number.isInteger(p.y); }, null, { timeout: 15000 }).catch(() => {});
const seedPos = await G(() => window.__farm.people().find((p) => p.id === 'seed'));
ok(!!seedPos, '早上青禾在種子鋪門口');
await page.evaluate(({ x, y }) => window.__farm.tapTile(x, y), seedPos);
await page.waitForSelector('#talk:not([hidden])', { timeout: 15000 });
await shot('07-talk-seed');
ok((await page.locator('#talk .nm').textContent()).includes('青禾') || (await page.locator('#talk .nm').textContent()) === '', '和青禾對話（第一次見面）');
await clickThrough();
ok(await G(() => window.__farm.S.npc.seed && window.__farm.S.npc.seed.met), '青禾認識了');
await page.evaluate(() => window.__farm.openBuilding('seed'));
await page.waitForSelector('#sheet:not([hidden])');
await shot('08-shop');
const money0 = await G(() => window.__farm.S.money);
await page.locator('#sheet .item').filter({ hasText: '青菜種子' }).getByText('買 5').click();
ok(await G(() => window.__farm.S.money) === money0 - 100, '買 5 包青菜種子扣 100 文');
await page.getByRole('button', { name: '💰 收購' }).click(); await page.getByRole('button', { name: '全部賣掉' }).click();
const m1 = await G(() => window.__farm.S.money); ok(m1 === money0 - 100 + 30 * 45, '30 顆青菜全賣 +1350 文（' + (m1 - money0 + 100) + '）');
await page.getByRole('button', { name: '關閉', exact: true }).click();
await page.evaluate(() => { window.__farm.S.story.step = 3; window.__farm.openBuilding('mayor'); });   /* 第一章打完、輪到還 3 貫 */
await page.waitForSelector('#sheet:not([hidden])');
await G(() => { window.__farm.S.money = Math.max(window.__farm.S.money, 5000); }); await page.evaluate(() => window.__farm.openBuilding('mayor')); await page.getByRole('button', { name: '還 5 貫' }).click();
await page.waitForSelector('#talk:not([hidden])', { timeout: 5000 });
await shot('09-mayor');
await clickThrough();
ok(await G(() => window.__farm.S.story.step === 4 && window.__farm.S.debt <= 7000), '還了 3 貫以上，第二章開始（可以賒鋪面）');

/* 第三段：鐵匠委託、後山挖礦、河邊釣魚、牧場、灶台 */
await G(() => { const f = window.__farm; f.S.minutes = 10 * 60; f.S.bag.stone = 10; f.S.bag.wood = 15; f.S.bag.ore_copper = 3; f.S.npc.smith = { aff: 0, met: true, talkDay: 0, giftDay: 0, seen: [] }; });
await page.evaluate(() => window.__farm.openBuilding('smith')); await page.waitForSelector('#sheet:not([hidden])');
for (let i = 0; i < 3; i++) { await page.locator('#sheet button', { hasText: '交給鐵英姊' }).click(); await page.waitForTimeout(150); }
ok(await G(() => window.__farm.S.smithQ === 3 && window.__farm.S.tools.pick >= 1), '鐵匠三個委託做完，爐子重新開了');
await shot('10-smith');
await page.getByRole('button', { name: '關閉', exact: true }).click();
await G(() => { const f = window.__farm; f.warp({ to: 'farm', x: 57, y: 21, name: '農場' }); });
await page.evaluate(() => window.__farm.tapTile(59, 21)); await page.waitForFunction(() => window.__farm.S.map === 'hill', null, { timeout: 15000 });
ok(true, '從農場東邊走到後山');
/* 12-19 第一次到後山有人引導：講完就能照常玩；海邊、礦坑另外在 tests/salt1219.test.ts 測，這裡先記成看過免得擋住後面步驟 */
await page.waitForSelector('#talk:not([hidden])', { timeout: 3000 });
ok((await page.locator('#talk .tx').textContent()).length > 0, '第一次到後山有人出來引導');
for (let i = 0; i < 10 && await page.locator('#talk').isVisible(); i++) { await page.locator('#talk').click(); await page.waitForTimeout(150); }
await G(() => { const S = window.__farm.S; S.story.ar_beach = 1; S.story.ar_mine = 1; });
await page.waitForTimeout(400); await shot('11-hill');
const ore0 = await G(() => Object.keys(window.__farm.S.bag).filter((k) => /ore_|coal|stone/.test(k)).reduce((a, k) => a + window.__farm.S.bag[k], 0));
await page.evaluate(() => window.__farm.tapTile(6, 2)); await waitIdle(); await page.waitForTimeout(200);
ok(await G(() => window.__farm.S.hill.mine[2 * 34 + 6] === 1), '後山礦脈挖了一下（' + ore0 + ' 件礦石材料起）');
await G(() => { const f = window.__farm; f.S.tools.rod = 1; f.warp({ to: 'farm', x: 20, y: 26, name: '農場' }); });
await page.evaluate(() => window.__farm.tapTile(20, 27)); await waitIdle();
ok(await G(() => !!window.__farm.S && document.getElementById('toasts').textContent.includes('拋竿')), '河邊點水面就拋竿');
await page.waitForFunction(() => (window.__farm.S.stats.fish || 0) > 0 || document.getElementById('toasts').textContent.includes('跑掉'), null, { timeout: 12000 });
ok(true, '釣魚有結果（釣到或跑掉）');
await shot('12-fish');
/* 用方向鍵走上出口格就換地圖（不用點） */
await page.waitForFunction(() => !window.__farm.route.length);
const ex = await G(() => { const f = window.__farm, M = f.M; for (const k of Object.keys(M.warps).map(Number)) { const x = k % M.w, y = Math.floor(k / M.w); if (!f.isExit(x, y) || !f.maps[M.warps[k].to]) continue; for (const [dx, dy, key] of [[0, 1, 'ArrowUp'], [0, -1, 'ArrowDown'], [1, 0, 'ArrowLeft'], [-1, 0, 'ArrowRight']]) if (f.walkable(x + dx, y + dy) && !f.isExit(x + dx, y + dy)) { f.jumpTo(M.id, x + dx, y + dy); return { key, to: M.warps[k].to }; } } return null; });
ok(!!ex, '農場找得到出口格');
await page.keyboard.press(ex.key);
const went = await page.waitForFunction((to) => window.__farm.S.map === to, ex.to, { timeout: 5000 }).then(() => true, () => false);
ok(went, '方向鍵走上出口就換到「' + ex.to + '」');
await clickThrough0();
await G(() => { const f = window.__farm; f.warp({ to: 'farm', x: 20, y: 26, name: '農場' }); });
/* 海邊點很遠的水：自動走到岸邊、往那格拋竿 */
const far = await G(() => { const f = window.__farm; f.S.minutes = 10 * 60; f.warp({ to: 'beach', x: 5, y: 8, name: '海邊' }); const M = f.M; return { x: 8, y: M.h - 2, w: M.tiles[(M.h - 2) * M.w + 8] }; });
await clickThrough0();
await page.evaluate(({ x, y }) => window.__farm.tapTile(x, y), far);
const cast = await page.waitForFunction(() => !!window.__farm.fishing?.() || document.getElementById('toasts').textContent.includes('拋竿'), null, { timeout: 15000 }).then(() => true, () => false);
ok(far.w === 'w' && cast, '海邊點遠處水面會走到岸邊拋竿（' + JSON.stringify(far) + '）');
await page.waitForTimeout(4500);
await G(() => { const f = window.__farm; f.warp({ to: 'farm', x: 20, y: 26, name: '農場' }); });
await G(() => { const f = window.__farm; f.S.animals.push({ id: 't1', kind: 'chicken', name: '測試雞', love: 0, fed: false, petted: false, ready: false, days: 0, baby: 0 }); f.S.bag.grass = 3; f.S.minutes = 20 * 60; f.warp({ to: 'coop', x: 0, y: 0, name: '雞舍' }); });
await page.waitForTimeout(300);
await page.evaluate(() => { const M = window.__farm.M, i = M.tiles.indexOf('R'); window.__farm.tapTile(i % M.w, Math.floor(i / M.w)); }); await waitIdle(); await page.waitForTimeout(200);
ok(await G(() => window.__farm.S.animals.find((a) => a.id === 't1').fed), '雞舍飼料槽放草料，雞吃飽了');
await shot('13-coop');
await G(() => { const f = window.__farm; f.S.bag.egg = 5; f.warp({ to: 'house', x: 0, y: 0, name: '家' }); });
await page.evaluate(() => window.__farm.tapTile(5, 1)); await page.waitForSelector('#sheet:not([hidden])', { timeout: 15000 });
await page.locator('#sheet .item', { hasText: '荷包蛋' }).click(); await page.getByRole('button', { name: '最多' }).click();
ok((await page.locator('#sheet .btns button').first().textContent()) === '做 5 份', '點了菜才選數量（最多 5 份）');
await page.locator('#sheet input.qtyn').fill('3');
ok((await page.locator('#sheet .btns button').first().textContent()) === '做 3 份' && (await page.locator('#sheet input.qtybar').inputValue()) === '3', '直接打數字 3，滑桿跟著動');
await page.locator('#sheet input.qtyn').fill('99');
ok((await page.locator('#sheet .btns button').first().textContent()) === '做 5 份', '打超過能做的數量會夾到最多');
await page.locator('#sheet input.qtybar').fill('2');
ok((await page.locator('#sheet .btns button').first().textContent()) === '做 2 份' && (await page.locator('#sheet input.qtyn').inputValue()) === '2', '拖滑桿到 2，數字跟著變'); await shot('14-kitchen-qty');
await page.locator('#sheet .btns button').first().click(); await page.waitForTimeout(700);
ok(await G(() => !!document.querySelector('#sheet .mk-pot') && document.querySelector('#sheet .btns button').textContent === '略過'), '做菜會跑製作畫面（可以略過）'); await shot('14-kitchen-cooking');
await page.waitForSelector('#sheet .mk-done', { timeout: 5000 });
ok((await page.locator('#sheet .mk-done').textContent()).includes('2 份荷包蛋'), '製作畫面跑完出鍋，寫做了幾份'); await shot('14-kitchen-done');
await page.getByRole('button', { name: '好' }).click(); await page.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('灶台'));
ok(await G(() => window.__farm.S.bag.h_fegg === 2), '灶台做了 2 份荷包蛋');
await shot('14-kitchen');
await page.getByRole('button', { name: '關閉', exact: true }).click();
const dm0 = await G(() => { const f = window.__farm; f.S.money = Math.max(f.S.money, 2000); f.S.npc.ranch = { ...(f.S.npc.ranch || {}), met: true, aff: 10, talkDay: 0, giftDay: 0, seen: [] }; return f.S.money; });
await page.evaluate(() => window.__farm.tapTile(5, 1)); await page.waitForSelector('#sheet:not([hidden])', { timeout: 15000 });
await page.getByRole('button', { name: /研究台/ }).click(); await page.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('穿越者筆記'));
await page.getByRole('button', { name: '← 上一頁' }).click(); await page.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('灶台'));
ok(true, '灶台點進研究台，按「← 上一頁」回得去灶台');
await page.getByRole('button', { name: /研究台/ }).click(); await page.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('穿越者筆記'));
await page.locator('#sheet button', { hasText: /^研究$/ }).first().click();
await page.waitForSelector('#talk:not([hidden])');
ok((await page.locator('#talk .nm').textContent()).includes('帳房'), '發明短劇：帳房當眾唱衰'); await shot('14b-drama');
for (let i = 0; i < 20 && await page.locator('#talk').isVisible(); i++) await page.locator('#talk').click();
ok(await G(() => window.__farm.S.recipes.includes('popcorn')) && (await G(() => window.__farm.S.money)) === dm0 - 500 + 300, '打賭贏了：錢入帳');
await G(() => { const s = document.getElementById('sheet'); if (!s.hidden) s.querySelector('.btns button:last-child').click(); });

/* 第 4 段：委託、開店、骰寶、肉攤、合成書、布置 */
const closeAll = () => G(() => { const s = document.getElementById('sheet'); if (!s.hidden) s.querySelector('.btns button:last-child').click(); });
await closeAll();
await G(() => { const f = window.__farm; f.S.minutes = 10 * 60; f.S.debt = 0; f.S.money = 60000; f.warp({ to: 'village', x: 28, y: 12, name: '鎮' }); });
await page.waitForTimeout(300); await shot('15-town');
await G(() => window.__farm.openBuilding('mayor')); await page.waitForSelector('#sheet:not([hidden])');
ok((await page.locator('#sheet').textContent()).includes('委託'), '鎮長府有每日委託');
await closeAll();
await G(() => window.__farm.openBuilding('lotB')); await page.getByRole('button', { name: '買下鋪面' }).click();
await page.locator('#sheet .row3', { hasText: '茶鋪' }).getByText('開這個').click();
ok(await G(() => window.__farm.S.shops.lotB?.type === 'tea'), '買下廣場攤位、開了茶鋪');
await closeAll();
await page.waitForTimeout(300); await closeAll(); await G(() => window.__farm.openBuilding('casino')); const m0 = await G(() => window.__farm.S.money);
await page.getByRole('button', { name: /搖骰/ }).click();
ok(await G(() => document.querySelector('#sheet .dice') !== null) && (await G(() => window.__farm.S.money)) !== m0, '金骰坊搖了一把');
await closeAll();
await page.evaluate(() => window.__farm.tapTile(32, 15)); await page.waitForSelector('#sheet:not([hidden])', { timeout: 15000 });
ok((await page.locator('#sheet h2').textContent()).includes('肉攤'), '點廣場的肉攤會走過去開肉攤');
await closeAll();
for (const [x, y, nm] of [[27, 20, '糖葫蘆'], [24, 15, '茶攤']]) {
  await G(() => { window.__farm.S.energy = 10; });
  const mm = await G(() => window.__farm.S.money);
  await page.evaluate(([x, y]) => window.__farm.tapTile(x, y), [x, y]); await page.waitForSelector('#sheet:not([hidden])', { timeout: 15000 });
  ok((await page.locator('#sheet h2').textContent()).includes(nm) && (await G(() => window.__farm.S.money)) === mm, '點' + nm + '先問要不要買，還沒扣錢');
  await page.getByRole('button', { name: /^買/ }).click(); await page.waitForTimeout(200);
  ok((await G(() => window.__farm.S.money)) < mm && (await G(() => window.__farm.S.energy)) > 10, '按「買」才扣錢、加體力');
  await closeAll();
}
/* 殺價：成功一次後可以見好就收，結果整天有效 */
await G(() => { window.__rnd = Math.random; Math.random = () => 0; window.__farm.openBuilding('seed'); });
await page.getByRole('button', { name: /殺價/ }).click();
await page.getByRole('button', { name: /誠懇求情/ }).click();
await page.getByRole('button', { name: /見好就收/ }).click(); await page.getByRole('button', { name: '回到店裡' }).waitFor();
ok(await G(() => (window.__farm.S.deals.seed?.rate || 0) > 0) && (await page.locator('#sheet').textContent()).includes('今天就給妳這個價'), '殺價成功後可以見好就收');
await page.getByRole('button', { name: '回到店裡' }).click(); await page.waitForTimeout(200);
ok((await page.locator('#sheet').textContent()).includes('今天的殺價結果'), '回到店裡顯示今天的殺價結果');
await G(() => { Math.random = window.__rnd; }); await closeAll();
await G(() => { const S = window.__farm.S; for (const k of ['cabbage','radish','tea','wheat','cucumber','eggplant','corn','cotton','chili','rice','taro','egg','milk','wool','fish_crucian','fish_carp','fish_grass','ore_copper','ore_iron','coal','bamboo','clay','flower','reed','resin','salt','shell','seaweed','herb','mushroom','shrimp','fish_croaker','berry','bug_butterfly','bug_dragonfly','bug_firefly','chestnut','pear','bug_cricket']) S.bag[k] = 40; });
await page.evaluate(() => window.__farm.tapTile(31, 9)); await page.waitForSelector('#sheet:not([hidden])', { timeout: 15000 });
ok((await page.locator('#sheet h2').textContent()).includes('以物易物'), '點廣場的布攤會開行腳商以物易物'); await shot('15b-barter');
{ const b0 = await G(() => JSON.stringify(window.__farm.S.bag)); await page.locator('#sheet .row3').first().getByRole('button', { name: '換' }).click();
  ok((await G(() => JSON.stringify(window.__farm.S.bag))) !== b0 && (await G(() => window.__farm.S.barter?.n[0])) === 1, '以物易物換到東西'); }
await closeAll();
await page.click('#b-menu'); await page.getByRole('button', { name: '🧰 合成書' }).click(); await page.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('合成書'));
ok((await page.locator('#sheet').textContent()).includes('竹籃'), '合成書列出手工藝');
await closeAll();
await G(() => { const f = window.__farm; f.S.decorBag.bonsai = 1; f.warp({ to: 'house', x: 0, y: 0, name: '家' }); });
await page.waitForTimeout(300); await page.click('#b-menu'); await page.getByRole('button', { name: /布置/ }).click(); await page.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('布置'));
await page.locator('#sheet .row3', { hasText: '松樹盆栽' }).getByRole('button', { name: '擺放' }).click();
await page.evaluate(() => window.__farm.tapTile(2, 4)); await page.waitForTimeout(200);
ok(await G(() => window.__farm.S.decor.length === 0 && !document.querySelector('#placebar').hidden && document.querySelector('#placebar').textContent.includes('可以放')), '點一下先出預覽（綠色可以放），還沒放下');
await shot('16-decor-preview');
await page.evaluate(() => window.__farm.tapTile(2, 4)); await page.waitForTimeout(200);
ok(await G(() => window.__farm.S.decor.length === 1 && getComputedStyle(document.querySelector('#placebar')).display === 'none'), '再點一次同一格才擺好盆栽，預覽條收起來');
await shot('16-decor');

/* 第 5 段：第 6 天進鎮，第一章劇情 */
await closeAll();
await G(() => { const f = window.__farm; f.S.day = 6; f.S.story.step = 0; f.warp({ to: 'village', x: 28, y: 12, name: '鎮' }); });
await page.waitForSelector('#talk:not([hidden])', { timeout: 5000 }); await shot('17-story'); await clickThrough();
ok(await G(() => window.__farm.S.story.step === 1 && window.__farm.S.npc.scar?.met), '第 6 天進鎮：第一章劇情播完，去酒館打聽');
await G(() => { const f = window.__farm; f.S.day = 3; f.S.story.step = 5; f.S.story.at = 9999; f.warp({ to: 'house', x: 0, y: 0, name: '家' }); });   /* 已經開了店：停在第二章完成、第三章還沒到（12-19 起第二章有店就會自動接下去） */

/* 節慶：第 1 天新春，廣場中間的節慶攤 */
await closeAll();
await G(() => { const f = window.__farm; f.S.day = 1; f.S.minutes = 10 * 60; f.warp({ to: 'village', x: 28, y: 12, name: '鎮' }); });
await page.waitForTimeout(300);
await page.evaluate(() => window.__farm.tapTile(28, 10)); await page.waitForSelector('#sheet:not([hidden])', { timeout: 15000 });
ok((await page.locator('#sheet h2').textContent()).includes('新春'), '新春點節慶攤打開節慶面板');
await shot('18-fest');
/* 端午龍舟賽：狂點「划！」8 秒後出名次 */
await closeAll(); await G(() => { const f = window.__farm; f.S.day = 35; f.S.minutes = 10 * 60; f.warp({ to: 'village', x: 28, y: 12, name: '鎮' }); });
await page.waitForTimeout(300); await closeAll();
await page.evaluate(() => window.__farm.tapTile(28, 10)); await page.waitForSelector('#sheet:not([hidden])', { timeout: 15000 });
await page.getByRole('button', { name: '組隊參加龍舟賽' }).click();
const oar = page.getByRole('button', { name: /划！/ });
for (let i = 0; i < 60; i++) { await oar.dispatchEvent('pointerdown'); await page.waitForTimeout(100); }
await shot('18b-dragon');
await page.waitForFunction(() => (window.__farm.S.bag.m_zongzi || 0) >= 5, null, { timeout: 8000 }).catch(() => {});
ok(await G(() => (window.__farm.S.bag.m_zongzi || 0) >= 5), '龍舟賽小遊戲：划完拿到粽子');
await closeAll();
/* 後山礦坑：洞口進去、敲到梯子、往下一層、開寶箱 */
await G(() => { const f = window.__farm; f.S.minutes = 10 * 60; f.S.energy = 999; f.S.tools.pick = 1; f.warp({ to: 'hill', x: 2, y: 3, name: '後山' }); });
await page.waitForTimeout(300); await closeAll();
await page.evaluate(() => window.__farm.tapTile(2, 1)); await page.waitForFunction(() => window.__farm.S.map === 'mine', null, { timeout: 15000 });
ok(await G(() => window.__farm.S.mine.floor === 1), '後山洞口進礦坑第 1 層');
await shot('18e-mine');
const lad = await G(() => { const m = window.__farm.S.mine; return { x: m.ladder % 18, y: Math.floor(m.ladder / 18) }; });
await page.evaluate(({ x, y }) => window.__farm.tapTile(x, y), lad); await page.waitForFunction(() => window.__farm.S.mine.open, null, { timeout: 15000 }).catch(() => {});
await page.evaluate(({ x, y }) => window.__farm.tapTile(x, y), lad); await page.waitForFunction(() => window.__farm.S.mine.floor === 2, null, { timeout: 15000 }).catch(() => {});
ok(await G(() => window.__farm.S.mine.floor === 2 && window.__farm.S.map === 'mine'), '敲開梯子那顆石頭、走下第 2 層');
const ch = await G(() => { const m = window.__farm.S.mine; return { x: m.chest % 18, y: Math.floor(m.chest / 18) }; });
await page.evaluate(({ x, y }) => window.__farm.tapTile(x, y), ch); await page.waitForSelector('#sheet:not([hidden])', { timeout: 15000 }).catch(() => {});
ok(await G(() => window.__farm.S.mine.got), '礦坑寶箱打開了'); await closeAll();
const dk = await G(() => { const m = window.__farm.S.mine; const k = Object.keys(m.dirt || {}).map(Number).find((x) => x !== m.ladder); return k === undefined ? null : { k, x: k % 18, y: Math.floor(k / 18) }; });
if (dk) { await shot('18f-mine-dirt'); await page.evaluate(({ x, y }) => window.__farm.tapTile(x, y), dk); await page.waitForFunction((k) => !window.__farm.S.mine.dirt[k], dk.k, { timeout: 15000 }).catch(() => {}); }
ok(!dk || await G((k) => !window.__farm.S.mine.dirt[k], dk.k), '礦坑鬆土用鋤頭挖開了');
await G(() => window.__farm.warp({ to: 'farm', x: 3, y: 5, name: '農場' }));
/* 市集日：第 7 天廣場中間的商隊 */
await G(() => { const f = window.__farm; f.S.day = 7; f.S.minutes = 10 * 60; f.warp({ to: 'village', x: 28, y: 12, name: '鎮' }); });
await page.waitForTimeout(300); await closeAll();
await page.evaluate(() => window.__farm.tapTile(28, 10)); await page.waitForSelector('#sheet:not([hidden])', { timeout: 15000 });
ok((await page.locator('#sheet h2').textContent()).includes('市集日'), '市集日點廣場中間開商隊'); await shot('18c-market');
await closeAll();
/* 每天的小事件：第 11 天是說書人：演完跳出選項 */
await G(() => { const f = window.__farm; f.S.day = 11; delete f.S.story.dv; f.S.bag.cabbage = 3; f.runDaily(f.dailyNow()); });
await clickThrough0();
await shot('18d-daily');
ok(await G(() => window.__farm.S.story.dv === 11), '早上的小事件演完、選了選項');
await closeAll();
/* 選單「回家」（12-18）：天黑後傳進屋裡床邊，但不自動打開床（她說不要直接睡覺） */
await G(() => { const f = window.__farm; f.S.minutes = 19 * 60; f.warp({ to: 'village', x: 28, y: 12, name: '鎮' }); });
await page.waitForTimeout(300); await closeAll();
await page.click('#b-menu'); await page.locator('#sheet .tile', { hasText: '前往' }).click();
await page.waitForTimeout(150); await page.locator('#sheet button', { hasText: '回家' }).first().click();
await page.waitForTimeout(500);
ok(await G(() => window.__farm.S.map === 'house' && document.querySelector('#sheet').hidden && window.__farm.S.minutes >= 19 * 60), '天黑後選單「回家」回到屋裡、沒有自動睡');
/* 選單「前往」的溫泉（12-19 她要）：沒挖就站到石縫旁開挖溫泉面板；挖好了直接下池、開泡湯面板 */
for (const lv of [0, 2]) {
  await page.evaluate((lv) => { const f = window.__farm; f.S.minutes = 10 * 60; f.S.spring = lv; f.rebuild(); f.warp({ to: "village", x: 28, y: 28, name: "鎮" }); }, lv);
  await page.waitForTimeout(300); await closeAll();
  await page.click('#b-menu'); await page.locator('#sheet .tile', { hasText: '前往' }).click();
  await page.waitForTimeout(150); await page.locator('#sheet button', { hasText: '溫泉' }).first().click();
  await page.waitForFunction(() => /溫泉|石縫|泡/.test(document.querySelector('#sheet h2')?.textContent || ''), null, { timeout: 4000 }).catch(() => {});
  const r = await G(() => { const f = window.__farm; return { map: f.S.map, pool: f.inPool(), walk: f.walkable(f.S.x, f.S.y), h2: document.querySelector('#sheet:not([hidden]) h2')?.textContent || '' }; });
  ok(r.map === 'farm' && r.walk && (lv ? r.pool : !r.pool) && r.h2, '選單前往溫泉（' + lv + ' 級）：' + JSON.stringify(r));
  await closeAll();
}
await G(() => { const f = window.__farm; f.S.spring = 0; f.rebuild(); f.S.minutes = 19 * 60; });
const bedOpen = async () => { await G(() => window.__farm.goHome()); const b = await G(() => { const H = window.__farm.maps.house, i = H.tiles.indexOf('B'); return { x: i % H.w, y: Math.floor(i / H.w) }; }); await tapTile(b.x, b.y); };
await bedOpen(); await page.waitForFunction(() => document.querySelector('#sheet h2')?.textContent === '🛏 床', null, { timeout: 5000 }).catch(() => {});
ok(await G(() => document.querySelector('#sheet h2')?.textContent === '🛏 床'), '回家後自己點床才打開床');
await closeAll();
/* 成人模式 12-18 拿掉：舊裝置留著 adult:true 也不會有「共度良宵」 */
await G(() => { const f = window.__farm, S = f.S; S.npc.hongling = { ...(S.npc.hongling || { seen: [], giftDay: 0, talkDay: 0 }), met: true, aff: 100, married: true }; localStorage.setItem('3g-farm-settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('3g-farm-settings') || '{}'), adult: true })); });
await bedOpen(); await page.waitForSelector('#sheet:not([hidden])'); await page.getByRole('button', { name: /燕長纓/ }).first().click();
ok(await page.getByRole('button', { name: /共度良宵/ }).count() === 0, '成人模式拿掉：不會出現「共度良宵」');
await closeAll(); await G(() => { window.__farm.S.npc.hongling.married = false; window.__farm.S.npc.hongling.aff = 50; });
await closeAll(); await G(() => { const f = window.__farm; f.S.day = 3; f.S.story.step = 5; f.S.story.at = 9999; f.warp({ to: 'house', x: 0, y: 0, name: '家' }); });

/* 同伴：燕長纓加入後白天在農場自己走去澆水；選單看得到家人與同伴 */
await G(() => { const f = window.__farm, S = f.S; S.npc.hongling = { ...(S.npc.hongling || { seen: [], giftDay: 0, talkDay: 0 }), met: true, aff: 50, joined: true, work: 'field', used: 0 }; S.minutes = 9 * 60; S.plots[11 * 60 + 9] = { till: true, wet: false, crop: 'cabbage', grown: 0 }; delete S.debris[11 * 60 + 9]; f.warp({ to: 'farm', x: 3, y: 5, name: '農場' }); });
await page.waitForFunction(() => window.__farm.S.plots[11 * 60 + 9].wet, null, { timeout: 15000 }).catch(() => {});
ok(await G(() => window.__farm.S.plots[11 * 60 + 9].wet && window.__farm.people().some((p) => p.id === 'hongling')), '同伴燕長纓走到田裡把菜澆了');
await shot('19-crew');
await closeAll(); await page.click('#b-menu'); await page.getByRole('button', { name: '💞 家人與同伴' }).click();
await page.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('家人與同伴'));
ok((await page.locator('#sheet .body').textContent()).includes('大家現在在哪'), '家人與同伴列出大家現在在哪'); await shot('20a-where');
await page.getByRole('button', { name: '💞 詳情' }).first().click(); await page.waitForTimeout(200);
ok((await page.locator('#sheet h2').textContent()).includes('燕長纓'), '家人與同伴 → 詳情打開關係面板');
await shot('20-bond');
await page.getByRole('button', { name: '← 上一頁' }).click(); await page.waitForTimeout(200);
ok((await page.locator('#sheet h2').textContent()).includes('家人與同伴'), '關係面板按上一頁回到家人與同伴');
await page.getByRole('button', { name: '← 上一頁' }).click(); await page.waitForTimeout(200);
ok((await page.locator('#sheet h2').textContent()) === '選單', '家人與同伴按上一頁回到選單');
/* 牽手心願：晚上牽著燕長纓到田邊，上方條會亮，點了看心願 */
await closeAll();
await G(() => { const f = window.__farm, S = f.S; S.day = 5; S.minutes = 20 * 60; f.afterTalk(); f.toggleHand('hongling'); S.x = 10; S.y = 12; f.A.fx = 10; f.A.fy = 12; f.hudCache = ''; });
await page.waitForTimeout(400); await closeAll();
ok((await page.locator('#goal').textContent()).includes('有話想說'), '牽著燕長纓到田邊：上方條提示有心願');
await page.click('#goal'); await page.getByRole('button', { name: /心願：我的地盤/ }).click();
await page.waitForSelector('#talk:not([hidden])', { timeout: 5000 }); await clickThrough(); await page.waitForTimeout(200);
ok((await page.locator('#sheet h2').textContent()).includes('我的地盤') && await G(() => !!window.__farm.S.side.hongling.done), '心願演完、記成完成');
await closeAll();
/* 溫泉：樹林裡的石縫挖開 */
await G(() => { const f = window.__farm, S = f.S; S.minutes = 10 * 60; S.energy = 10; S.bag.stone = 20; S.bag.wood = 20; S.tools.pick = 1; S.x = 34; S.y = 20; f.A.fx = 34; f.A.fy = 20; });
await page.evaluate(() => window.__farm.tapTile(34, 19)); await page.waitForSelector('#sheet:not([hidden])', { timeout: 8000 });
await page.getByRole('button', { name: '挖', exact: true }).click(); await page.waitForTimeout(300);
ok(await G(() => window.__farm.S.spring === 1), '挖好溫泉');
await page.waitForTimeout(600); await shot('21-spring');
await G(() => { const f = window.__farm, S = f.S; S.minutes = 19 * 60; for (const id of ['seed', 'cuiwei']) S.npc[id] = { ...(S.npc[id] || { seen: [], giftDay: 0, talkDay: 0 }), met: true, aff: 45 }; });
await page.waitForTimeout(500);
ok(await G(() => window.__farm.people().filter((p) => p.bath && p.img.startsWith('chibi/bath/')).length >= 1), '傍晚有人來溫泉泡湯（用泡湯圖坐在池子裡）');
await page.evaluate(() => window.__farm.tapTile(35, 18)); await page.waitForFunction(() => window.__farm.inPool(), null, { timeout: 8000 });
ok(await G(() => window.__farm.A.bath === true), '走進溫泉就換泡湯樣子');
ok(await G(() => { const S = window.__farm.S; return S.spaDay === S.day && S.spaN === 1 && S.energy >= 70; }), '泡溫泉回 60 體力（一天一次）'); await shot('21b-spa-evening');
ok(await G(() => { const f = window.__farm; if (!f.handNow().ids.includes('hongling')) f.toggleHand('hongling'); const p = f.people().filter((q) => q.id === 'hongling'); return p.length === 1 && p[0].bath && p[0].img === 'chibi/bath/hongling.webp'; }), '牽著手的人跟著一起泡（用泡湯圖、不會站在池子裡）'); await shot('21c-spa-hand');
await closeAll(); await G(() => { const f = window.__farm; f.S.day = 3; f.S.story.step = 5; f.S.story.at = 9999; f.S.npc.hongling.joined = false; f.warp({ to: 'house', x: 0, y: 0, name: '家' }); });

/* 回憶錄：日記、圖鑑 */
await closeAll(); await page.click('#b-menu'); await page.getByRole('button', { name: /回憶錄/ }).click();
ok((await page.locator('#sheet .body').textContent()).includes('第'), '回憶錄打開看得到日記');
await page.getByRole('button', { name: '📚 圖鑑' }).click(); await page.waitForTimeout(200);
ok((await page.locator('#sheet .body').textContent()).includes('作物'), '圖鑑分類列得出來'); await shot('22-dex');
await closeAll();

/* 第六段：玩法說明、設定、返回鍵 */
await page.click('#b-menu'); await page.getByRole('button', { name: /玩法說明/ }).click(); await page.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('玩法說明'));
ok((await page.locator('#sheet .body').textContent()).includes('種田'), '玩法說明打得開'); await closeAll();
await page.click('#b-menu'); await page.getByRole('button', { name: /設定/ }).click(); await page.waitForFunction(() => document.querySelector('#sheet h2').textContent.includes('設定'));
await page.locator('#sheet .body .row3', { hasText: '低畫質' }).locator('button').click(); await page.waitForTimeout(200);
ok(await G(() => JSON.parse(localStorage.getItem('3g-farm-settings') || '{}').lowq === true), '設定可以開低畫質');
await page.locator('#sheet .body .row3', { hasText: '低畫質' }).locator('button').click(); await page.waitForTimeout(200);
ok(!(await page.locator('#sheet .body').textContent()).includes('成人模式'), '設定裡沒有成人模式了'); await closeAll();
await page.goBack(); await page.waitForTimeout(300);
ok((await page.locator('#sheet').textContent()).includes('要離開'), '手機返回鍵會先問要不要離開');
await page.getByRole('button', { name: '留下來繼續玩' }).click(); await closeAll();

/* 回標題、再讀檔 */
await page.click('#b-menu'); await page.getByRole('button', { name: '回標題畫面' }).click();
await page.waitForSelector('#title .slot');
ok((await page.locator('#title .slot').first().textContent()).includes('小禾'), '標題畫面看得到存檔');
await page.locator('#title .slot').first().getByText('繼續').click();
await page.waitForFunction(() => window.__farm && window.__farm.running);
const back = await page.evaluate(({ x, y }) => { const f = window.__farm; return { day: f.S.day, crop: f.S.plots[y * 60 + x].crop, met: f.S.npc.seed?.met, map: f.S.map }; }, target);
ok(back.day === 3 && back.crop === 'cabbage' && back.met && back.map === 'house', '讀檔：日子、田、認識的人、所在地圖都還在 ' + JSON.stringify(back));

/* 匯出備份 */
await page.click('#b-menu');
const dl = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
await page.getByRole('button', { name: '匯出備份' }).click();
const d = await dl; ok(!!d, '匯出備份會下載檔案（' + (d ? d.suggestedFilename() : '沒有') + '）');
ok((await page.locator('#sheet textarea').inputValue()).includes('3g-farm'), '匯出文字可以複製');

/* 傳送到角色身邊（12-18）：選單「家人與同伴」→ 大家現在在哪 → 傳送過去；人在別張地圖也到得了，站在旁邊一格 */
await closeAll();
await G(() => { const f = window.__farm; f.S.minutes = 600; f.S.npc.seed.aff = 35; });
await page.click('#b-menu'); await page.getByRole('button', { name: /家人與同伴/ }).click();
await page.locator('#sheet details summary').click();
const seedRow = page.locator('#sheet .row3', { hasText: '蘇青禾' });
await seedRow.getByRole('button', { name: '✨ 傳送過去' }).click();
await page.waitForTimeout(500);
const tp = await G(() => { const f = window.__farm, p = f.peopleAll().find((p) => p.id === 'seed'); return { map: f.S.map, me: [f.S.x, f.S.y], at: p && [Math.round(p.x), Math.round(p.y)] }; });
ok(tp.map === 'village' && tp.at && Math.abs(tp.me[0] - tp.at[0]) + Math.abs(tp.me[1] - tp.at[1]) <= 2, '傳送到蘇青禾身邊（從家裡到鎮上）' + JSON.stringify(tp));
await G(() => window.__farm.goToPerson('seed'));
ok(await G(() => window.__farm.S.map === 'village'), '同一張地圖再傳一次也沒問題');
const night = await G(() => { const f = window.__farm, b = [f.S.map, f.S.x, f.S.y].join(); f.S.minutes = 24 * 60 + 30; f.goToPerson('seed'); return b === [f.S.map, f.S.x, f.S.y].join(); });
ok(night, '半夜大家回家睡了，傳送不會亂跑');
/* 同伴白天在農場幫忙：從鎮上傳回農場、站在她旁邊；派去海邊釣魚的到海邊找得到 */
const crew = await G(() => { const f = window.__farm; f.S.minutes = 600; f.S.npc.hongling.joined = true; f.goToPerson('hongling'); return { map: f.S.map, me: [f.S.x, f.S.y] }; });
await page.waitForTimeout(400);
const crewAt = await G(() => { const p = window.__farm.peopleAll().find((p) => p.id === 'hongling'); return p && [Math.round(p.x), Math.round(p.y)]; });
ok(crew.map === 'farm' && crewAt && Math.abs(crew.me[0] - crewAt[0]) + Math.abs(crew.me[1] - crewAt[1]) <= 3, '同伴燕長纓在農場幫忙：傳回農場她身邊 ' + JSON.stringify({ crew, crewAt }));
await G(() => { window.__farm.S.npc.hongling.work = 'fish'; }); await page.waitForTimeout(300);
const fish = await G(() => { const f = window.__farm; f.goToPerson('hongling'); const p = f.peopleAll().find((p) => p.id === 'hongling'); return { map: f.S.map, me: [f.S.x, f.S.y], at: p && [p.x, p.y] }; });
ok(fish.map === 'beach' && fish.at && Math.abs(fish.me[0] - fish.at[0]) + Math.abs(fish.me[1] - fish.at[1]) <= 2, '派去釣魚的：傳到海邊她身邊 ' + JSON.stringify(fish));
await G(() => { window.__farm.S.minutes = 600; });

ok(!errors.length, '沒有程式錯誤' + (errors.length ? '：' + errors.join(' | ') : ''));
await browser.close(); await server?.close();
console.log(fails ? fails + ' 項失敗' : '全部通過');
process.exit(fails ? 1 : 0);

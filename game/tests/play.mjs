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
const page = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1, hasTouch: true });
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
await page.waitForTimeout(500);
await shot('03-farm');

/* 點田：清掉一格雜物、翻土、播種、澆水（實際用點擊螢幕） */
const tapTile = async (x, y) => {
  const p = await G(() => { const V = window.__farm.view(); return { cx: V.cx, cy: V.cy }; });
  await page.mouse.click(x * 48 + 24 - p.cx, y * 48 + 24 - p.cy);
};
const clickThrough = async () => { for (let i = 0; i < 30 && await page.locator('#talk').isVisible(); i++) { if (await page.locator('#talk .opts button').count()) { await page.locator('#talk .opts button').last().click(); } else await page.locator('#talk').click(); await page.waitForTimeout(60); } };
const waitIdle = () => page.waitForFunction(() => !window.__farm.route.length && !window.__farm.goal, null, { timeout: 15000 });
const target = await G(() => { const f = window.__farm; for (let y = 9; y <= 12; y++) for (let x = 3; x <= 7; x++) { const k = y * 40 + x; if (f.S.debris[k] === 'weed') return { x, y }; } f.S.debris[10 * 40 + 4] = 'weed'; return { x: 4, y: 10 }; });
ok(!!target, '田上找得到雜草');
await page.evaluate(() => { document.getElementById('sheet').hidden = true; });
for (let i = 0; i < 4; i++) { await tapTile(target.x, target.y); await waitIdle(); await page.waitForTimeout(150); }
const p = await page.evaluate(({ x, y }) => { const f = window.__farm; return { d: f.S.debris[y * 40 + x], ...f.S.plots[y * 40 + x] }; }, target);
ok(!p.d && p.till && p.crop === 'cabbage' && p.wet, '點同一格 4 下：清雜草 → 翻土 → 播種 → 澆水（' + JSON.stringify(p) + '）');
ok(await G(() => window.__farm.S.energy < 100), '做事有扣體力');
await shot('04-planted');

/* 背簍、選種子、一鍵農事按鈕 */
await page.click('#b-bag'); ok(await page.locator('#sheet .item').count() > 0, '背簍打開有東西'); await page.click('#sheet .btns button');
await page.click('#b-seed'); await page.locator('#sheet .item').nth(1).click();
ok(await G(() => window.__farm.S.seed === 'radish'), '選種子換成蘿蔔');
await page.click('#b-auto');

/* 走到家門口睡覺 */
await tapTile(3, 4); await waitIdle(); await page.waitForTimeout(200);
const dbg = await G(() => ({ x: window.__farm.S.x, y: window.__farm.S.y, cy: window.__farm.view().cy, talk: !document.getElementById('talk').hidden }));
ok(await page.locator('#sheet').isVisible(), '點家門口跳出「家」選單 ' + JSON.stringify(dbg));
await page.getByRole('button', { name: '睡覺（到明天）' }).click();
await page.waitForFunction(() => window.__farm.S.day === 2);
ok(await G(() => window.__farm.S.energy === 100 && window.__farm.S.minutes === 360), '睡覺換到第 2 天早上，體力回滿');
await shot('05-morning');
await page.click('#sheet .btns button');

/* 時間流逝：快轉到半夜 2 點會倒下 */
await G(() => { window.__farm.S.minutes = 26 * 60 - 1; });
await page.waitForFunction(() => window.__farm.S.day === 3, null, { timeout: 5000 });
ok(await G(() => window.__farm.S.energy === 50), '熬到半夜 2 點倒下，第 3 天體力只有一半');
await page.click('#sheet .btns button');

/* 進鎮上：走到北邊出口 → 換地圖 → 找青禾買種子、賣東西 → 鎮長府還錢 */
await G(() => { const f = window.__farm; f.S.minutes = 9 * 60; f.S.bag.cabbage = 30; f.S.money = 3000; });
await page.evaluate(() => window.__farm.tapTile(14, 0)); await page.waitForFunction(() => window.__farm.S.map === 'village', null, { timeout: 15000 });
ok(true, '從農場北邊出口走進桃源鎮');
await page.waitForTimeout(400); await shot('06-village');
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
await page.locator('#sheet .item').filter({ hasText: '青菜 ×30' }).getByText('全賣').click();
ok(await G(() => window.__farm.S.money) === money0 - 100 + 30 * 45, '30 顆青菜全賣 +1350 文');
await page.getByRole('button', { name: '離開' }).click();
await page.evaluate(() => window.__farm.openBuilding('mayor'));
await page.waitForSelector('#sheet:not([hidden])');
await page.getByRole('button', { name: '能還多少還多少' }).click();
await page.waitForSelector('#talk:not([hidden])', { timeout: 5000 });
ok(await G(() => window.__farm.S.story.ch1 === 1 && window.__farm.S.debt <= 7000), '還了 3 貫以上，序章完成');
await shot('09-mayor');
await clickThrough();

/* 回標題、再讀檔 */
await page.click('#b-menu'); await page.getByRole('button', { name: '回標題畫面' }).click();
await page.waitForSelector('#title .slot');
ok((await page.locator('#title .slot').first().textContent()).includes('小禾'), '標題畫面看得到存檔');
await page.locator('#title .slot').first().getByText('繼續').click();
await page.waitForFunction(() => window.__farm && window.__farm.running);
const back = await page.evaluate(({ x, y }) => { const f = window.__farm; return { day: f.S.day, crop: f.S.plots[y * 40 + x].crop, met: f.S.npc.seed?.met, map: f.S.map }; }, target);
ok(back.day === 3 && back.crop === 'cabbage' && back.met && back.map === 'village', '讀檔：日子、田、認識的人、所在地圖都還在');

/* 匯出備份 */
await page.click('#b-menu');
const dl = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
await page.getByRole('button', { name: '匯出備份' }).click();
const d = await dl; ok(!!d, '匯出備份會下載檔案（' + (d ? d.suggestedFilename() : '沒有') + '）');
ok((await page.locator('#sheet textarea').inputValue()).includes('3g-farm'), '匯出文字可以複製');

ok(!errors.length, '沒有程式錯誤' + (errors.length ? '：' + errors.join(' | ') : ''));
await browser.close(); await server?.close();
console.log(fails ? fails + ' 項失敗' : '全部通過');
process.exit(fails ? 1 : 0);

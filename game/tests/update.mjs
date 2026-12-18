/* 無感更新實測（12-18）：假裝線上有新版（攔 index.html 換成另一個程式檔名），看換地圖、睡醒時會不會自己存檔重載、直接回到原本那格接著玩。
   用法：npx vite build && node tests/update.mjs */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { preview } from 'vite';
import { readFileSync, readdirSync } from 'node:fs';

const server = await preview({ preview: { port: 4176, strictPort: true }, logLevel: 'error' });
const URL = 'http://localhost:4176/';
const html = readFileSync('dist/index.html', 'utf8');
const js = readdirSync('dist/app').find((f) => /^index-.*\.js$/.test(f));
const NEW = html.replace(/(<script[^>]*type="module"[^>]*src="\.\/app\/)index-[^"]+\.js/, '$1index-NEWVER.js');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block', hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let fails = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fails++; };
const G = (fn, a) => page.evaluate(fn, a);
const fakeNew = async (on) => {
  if (on) {
    await page.route('**/index.html', (r) => r.fulfill({ body: NEW, contentType: 'text/html' }));
    await page.route('**/app/index-NEWVER.js', (r) => r.fulfill({ body: readFileSync('dist/app/' + js), contentType: 'text/javascript' }));
  } else await page.unrouteAll();
};
const clear = async () => { for (let i = 0; i < 40; i++) { if (await page.locator('#talk').isVisible()) await page.locator('#talk').click(); else if (await page.locator('#sheet').isVisible()) await page.locator('#sheet .btns button').last().click(); else break; await page.waitForTimeout(80); } };

await page.goto(URL);
await page.waitForSelector('#title .slot');
await page.locator('#title .slot').first().getByText('新遊戲').click();
await page.fill('#sheet input[type=text]', '小禾');
await page.getByRole('button', { name: '開始' }).click();
await page.waitForFunction(() => window.__farm && window.__farm.running);
await page.waitForTimeout(500); await clear();

/* 1. 沒新版：換地圖不重載 */
await G(() => { window.__mark = 1; });
await G(() => window.__farm.warp({ to: 'village', x: 30, y: 20, name: '桃源鎮' }));
await page.waitForTimeout(1500); await clear();
ok(await G(() => window.__mark === 1), '沒有新版：換地圖不會重新載入');

/* 2. 有新版但正在對話／面板：先不重載 */
await fakeNew(true);
await G(() => { const n = Date.now.bind(Date); Date.now = () => n() + 120000; });   /* 跳過「一分鐘最多看一次」 */
await G(() => { window.__farm.warp({ to: 'farm', x: 10, y: 10, name: '自家農場' }); window.__farm.showMenu(); });
await page.waitForTimeout(1500);
ok(await G(() => window.__mark === 1), '有新版但面板開著：先不重載');
await clear();

/* 3. 有新版、閒著：換地圖 → 存檔 → 重載 → 直接回到原地 */
await G(() => { window.__farm.S.money = 4321; });
const before = await G(() => ({ day: window.__farm.S.day }));
await G(() => { window.__mark = 1; });
await G(() => window.__farm.warp({ to: 'village', x: 31, y: 21, name: '桃源鎮' }));
await page.waitForEvent('load', { timeout: 8000 }).catch(() => {});
await fakeNew(false);
await page.waitForFunction(() => window.__farm && window.__farm.running, null, { timeout: 8000 }).catch(() => {});
const after = await G(() => window.__farm && { map: window.__farm.S.map, x: window.__farm.S.x, y: window.__farm.S.y, money: window.__farm.S.money, day: window.__farm.S.day });
ok(await G(() => !window.__mark), '有新版：換地圖後重新載入了');
ok(!!after && after.map === 'village' && after.x === 31 && after.y === 21, '重載後直接在新地圖原位（' + JSON.stringify(after) + '）');
ok(!!after && after.money === 4321 && after.day === before.day, '重載前有存檔（錢、日期都在）');
ok(await page.locator('#title').isHidden(), '沒有經過標題畫面');

/* 4. 睡覺換日：按掉早上那張才重載，重載後接著演早上的事 */
await page.waitForTimeout(500); await clear();
await fakeNew(true);
await G(() => { window.__mark = 1; window.__farm.sleep(false); });
await page.waitForTimeout(1500);
ok(await G(() => window.__mark === 1) && await page.locator('#sheet').isVisible(), '睡醒：早上那張還在時不重載');
await page.locator('#sheet .btns button').last().click();
await page.waitForEvent('load', { timeout: 8000 }).catch(() => {});
await fakeNew(false);
await page.waitForFunction(() => window.__farm && window.__farm.running, null, { timeout: 8000 }).catch(() => {});
const a2 = await G(() => window.__farm && { day: window.__farm.S.day, mark: window.__mark });
ok(!!a2 && !a2.mark && a2.day === before.day + 1, '睡醒按「好」後重載、存檔接上（' + JSON.stringify(a2) + '）');
await page.waitForTimeout(800);

/* 5. 全女版：設定存在這台裝置，換版重載後還是全女版、用的是女生版的圖 */
await page.waitForTimeout(500); await clear();
await G(() => { const s = JSON.parse(localStorage.getItem('3g-farm-settings') || '{}'); s.allf = true; localStorage.setItem('3g-farm-settings', JSON.stringify(s)); });
await page.reload(); await page.waitForSelector('#title .slot'); await page.locator('#title .slot').first().getByText('繼續').click();
await page.waitForFunction(() => window.__farm && window.__farm.running); await page.waitForTimeout(800); await clear();
ok(await G(() => globalThis.__FEM === true), '全女版打開了');
await fakeNew(true);
await G(() => { const n = Date.now.bind(Date); Date.now = () => n() + 120000; window.__mark = 1; });
const femImgs = [];
page.on('request', (r) => { if (r.url().includes('/assets/f/')) femImgs.push(r.url()); });
await G(() => window.__farm.warp({ to: 'village', x: 30, y: 20, name: '桃源鎮' }));
await page.waitForEvent('load', { timeout: 8000 }).catch(() => {});
await fakeNew(false);
await page.waitForFunction(() => window.__farm && window.__farm.running, null, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(1500);
ok(await G(() => !window.__mark && globalThis.__FEM === true && window.__farm.S.map === 'village'), '全女版：換版重載後還是全女版、在原地');
ok(femImgs.length > 0, '全女版：重載後載入女生版的圖（' + femImgs.length + ' 張，例 ' + (femImgs[0] || '').split('/assets/')[1] + '）');

ok(!errors.length, '沒有 JS 錯誤' + (errors.length ? '：' + errors.join(' | ') : ''));
await browser.close(); server.httpServer.close();
console.log(fails ? fails + ' 項失敗' : '全部通過'); process.exit(fails ? 1 : 0);

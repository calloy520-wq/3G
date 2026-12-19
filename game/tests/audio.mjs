/* 音樂音效實測：開新遊戲、點畫面解鎖聲音、確認農場放白天曲、各地圖／晚上換曲、設定開關音樂音效、每個音效都不會出錯。
   用法：npx vite build && node tests/audio.mjs */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { preview } from 'vite';

const server = await preview({ preview: { port: 4178, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, serviceWorkers: 'block' });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let fails = 0;
const ok = (c, msg, x = '') => { console.log((c ? '✓ ' : '✗ ') + msg + (x ? ' ' + JSON.stringify(x) : '')); if (!c) fails++; };
const A = () => page.evaluate(() => window.__audio?.());
const until = async (fn, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await page.waitForTimeout(200); } return false; };

await page.goto('http://localhost:4178/');
await page.waitForSelector('#title .slot');
await page.locator('#title .slot').first().getByText('新遊戲').click();
await page.fill('#sheet input[type=text]', '小禾');
await page.getByRole('button', { name: '開始' }).click();
await page.waitForFunction(() => window.__farm && window.__farm.running);
await page.waitForSelector('#talk:not([hidden])');
for (let i = 0; i < 20 && await page.locator('#talk').isVisible(); i++) await page.locator('#talk').click();
ok((await A()).ctx === 'running', '點過畫面以後聲音開了', await A());
const day = await page.evaluate(() => window.__farm.S.day);
ok(await until(async () => (await A()).cur === (day % 2 ? 'farm' : 'day')), '農場白天放農場曲', await A());
await page.evaluate(() => { window.__farm.S.minutes = 19 * 60; });
ok(await until(async () => ['night', 'night2'].includes((await A()).cur)), '晚上換夜曲', await A());
ok((await A()).loaded.length <= 2, '記憶體裡最多留兩首', await A());
await page.evaluate(() => { window.__farm.S.minutes = 9 * 60; window.__farm.warp({ to: 'village', x: 0, y: 0, name: '鎮上' }); });
ok(await until(async () => ['town', 'town2'].includes((await A()).cur)), '鎮上換鎮上的曲子', await A());
await page.evaluate(() => window.__farm.warp({ to: 'hill', x: 0, y: 0, name: '山' }));
ok(await until(async () => (await A()).cur === 'wild'), '野外放二胡', await A());
await page.evaluate(() => window.__farm.warp({ to: 'house', x: 0, y: 0, name: '家' }));
ok(await until(async () => (await A()).cur === 'home'), '家裡放早上好', await A());
/* 8 首都解得開、播得出來 */
const decoded = await page.evaluate(async () => {
  const KEY = [0x33, 0x47, 0x2d, 0x66, 0x61, 0x72, 0x6d, 0x2d, 0x62, 0x67, 0x6d, 0x2d, 0x31, 0x32, 0x31, 0x39], out = {};
  const ac = new OfflineAudioContext(2, 44100, 44100);
  for (const k of ['farm', 'home', 'wild', 'town', 'town2', 'night', 'night2', 'day']) {
    const b = new Uint8Array(await (await fetch('./assets/bgm/' + k + '.bin')).arrayBuffer()); for (let i = 0; i < b.length; i++) b[i] ^= KEY[i & 15];
    try { const buf = await ac.decodeAudioData(b.buffer); out[k] = Math.round(buf.duration); } catch (e) { out[k] = 'ERR'; }
  }
  return out;
});
ok(Object.values(decoded).every((v) => typeof v === 'number' && v > 30), '8 首都解得開', decoded);
/* 設定開關 */
for (let i = 0; i < 8 && await page.locator('#sheet').isVisible(); i++) { await page.locator('#sheet .btns button').last().click(); await page.waitForTimeout(150); }
for (let i = 0; i < 20 && await page.locator('#talk').isVisible(); i++) await page.locator('#talk').click();
await page.click('#b-menu'); await page.getByRole('button', { name: /設定/ }).click();
await page.locator('#sheet .body .row3', { hasText: '背景音樂' }).locator('button').click(); await page.waitForTimeout(300);
ok((await A()).music === false && JSON.parse(await page.evaluate(() => localStorage.getItem('3g-farm-settings'))).music === false, '設定可以關音樂', await A());
await page.waitForTimeout(2000);
ok((await A()).cur === '', '關了就停', await A());
await page.locator('#sheet .body .row3', { hasText: '背景音樂' }).locator('button').click();
ok(await until(async () => (await A()).cur === 'home'), '再開又放回來', await A());
await page.locator('#sheet .body .row3', { hasText: '音效' }).locator('button').click(); await page.waitForTimeout(200);
ok((await A()).sfx === false, '設定可以關音效');
await page.locator('#sheet .body .row3', { hasText: '音效' }).locator('button').click();
ok((await A()).sfx === true, '音效再開回來');
await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelector('#sheet .btns button')?.click());
/* 切背景 → 暫停 */
await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
ok(await until(async () => (await A()).ctx === 'suspended', 3000), '切到別的 App 聲音暫停', await A());
await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
ok(await until(async () => (await A()).ctx === 'running', 3000), '回來繼續放', await A());
ok(errors.length === 0, '沒有程式錯誤', errors.slice(0, 3));
await browser.close(); server.httpServer.close();
console.log(fails ? fails + ' 項失敗' : '全部通過'); process.exit(fails ? 1 : 0);

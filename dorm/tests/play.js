// 實玩測試（Playwright，手機尺寸）：node dorm/tests/play.js [截圖資料夾]
// 聊天 AI 用假回應（測流程，不測 AI 品質），需要 dev 伺服器在 8787。
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';

const base = process.env.DORM_DEV || 'http://localhost:8787';
const shots = process.argv[2] || '';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: shots ? 2 : 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// 固定在週三晚上 8 點：白芷在廚房、玲瓏在顧店
await page.clock.setFixedTime(new Date('2026-12-02T20:00:00'));
let replies = [
  { say: '（抬頭看了妳一眼）新室友？……臉色這麼差，昨晚又熬夜了吧？', expr: 'pout', aff: 1, move: null, memo: '' },
  { say: '……好啦，陪妳去。（把圍裙解下來）只待一下喔。', expr: 'shy', aff: 3, move: 'rooftop', memo: '答應一起去頂樓' }
];
await page.route('**/api/chat', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ text: JSON.stringify(replies.shift() || { say: '嗯。', expr: 'smile', aff: 0 }) }) }));
const shot = async (n) => { if (shots) await page.screenshot({ path: shots + '/' + n + '.png' }); };

await page.goto(base + '/index.html');
await page.fill('#who', '小安');
await shot('0-開場');
await page.click('#ok');
await page.waitForTimeout(400);
assert.ok(await page.isVisible('[data-go="kitchen"] .chip'), '廚房要有白芷');
await shot('1-樓層');

// 玲瓏房間：還不熟進不去
await page.click('[data-go="r301"]');
assert.ok(await page.isVisible('#v-floor.on'), '不熟不能進房');

await page.click('[data-go="kitchen"]');
await page.waitForSelector('#composer');
await page.waitForTimeout(500);
await shot('2-廚房聊天');
await page.fill('#say', '嗨！我是新搬來 302 的小安');
await page.keyboard.press('Enter');
await page.waitForSelector('.msg.her');
await page.waitForTimeout(600);
let save = await page.evaluate(() => JSON.parse(localStorage.getItem('dorm.save')));
assert.equal(save.chars.baizhi.aff, 1);
assert.equal(save.chars.baizhi.expr, 'pout');
await shot('3-回覆');
await page.fill('#say', '那陪我去頂樓吹吹風好不好');
await page.click('#sendbtn');
await page.waitForSelector('#go', { timeout: 5000 });
await shot('4-一起去');
await page.click('#go');
await page.waitForTimeout(600);
save = await page.evaluate(() => JSON.parse(localStorage.getItem('dorm.save')));
assert.equal(save.me.at, 'rooftop');
assert.equal(save.chars.baizhi.aff, 4);
assert.ok(await page.isVisible('#composer'), '頂樓也能繼續聊');
await shot('5-頂樓');

// 換相簿、我的頁、重新整理後存檔還在
await page.click('[data-tab="album"]'); await shot('6-相簿');
await page.click('[data-tab="me"]'); await shot('7-我的');
await page.reload();
await page.waitForTimeout(400);
assert.ok(!(await page.isVisible('#modal .sheet')), '有名字就不再問');
save = await page.evaluate(() => JSON.parse(localStorage.getItem('dorm.save')));
assert.equal(save.chars.baizhi.log.length, 4);

// 深夜：玲瓏在客廳
await page.clock.setFixedTime(new Date('2026-12-03T00:30:00'));
await page.reload();
await page.waitForTimeout(400);
assert.ok(await page.isVisible('[data-go="lounge"] .chip'), '深夜玲瓏在客廳');
await page.click('[data-go="lounge"]');
await page.waitForTimeout(500);
await shot('8-深夜客廳');

// 手機上一頁：聊天 → 樓層 → 問要不要離開 → 留下
assert.ok(await page.isVisible('#v-scene.on'));
await page.goBack(); await page.waitForTimeout(300);
assert.ok(await page.isVisible('#v-floor.on'), '上一頁要回樓層');
assert.ok(page.url().includes('index.html'), '還在遊戲裡');
await page.goBack(); await page.waitForTimeout(300);
assert.ok(await page.isVisible('#stay'), '最上層要問要不要離開');
await shot('9-離開確認');
await page.click('#stay'); await page.waitForTimeout(200);
await page.goBack(); await page.waitForTimeout(300);
assert.ok(await page.isVisible('#stay'), '留下後再按上一頁還是會問');
await page.click('#stay');

assert.deepEqual(errors, [], '頁面錯誤：' + errors.join(' / '));
await browser.close();
console.log('實玩測試通過');

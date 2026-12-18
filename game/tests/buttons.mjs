/* 按鈕巡邏：從每個入口（選單、背簍、每間店、每個人）開始，把面板裡的按鈕一顆一顆按下去，檢查：
   1. 有沒有反應（畫面字、提示泡泡、存檔資料至少一樣要變）
   2. 會不會「閃一下」：面板關掉又打開、內容卻跟按之前一樣 → 玩家會以為沒點到
   3. 有沒有 JS 錯誤
   用法：npm run build && node tests/buttons.mjs（DEPTH=2 控制往下鑽幾層；PLAY_URL=網址 測線上版；ONLY=入口名 只測一個） */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { preview } from 'vite';

const server = process.env.PLAY_URL ? null : await preview({ preview: { port: 4175, strictPort: true }, logLevel: 'error' });
const URL = process.env.PLAY_URL || 'http://localhost:4175/';
const DEPTH = +(process.env.DEPTH || 3);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1, hasTouch: true });
let errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('download', (d) => d.cancel().catch(() => {}));
const G = (fn, a) => page.evaluate(fn, a);
const wait = (ms) => page.waitForTimeout(ms);

/* 開新遊戲、跳過開場 */
await page.goto(URL);
await page.waitForSelector('#title .slot');
await page.locator('#title .slot').first().getByText('新遊戲').click();
await page.fill('#sheet input[type=text]', '小禾');
await page.getByRole('button', { name: '開始' }).click();
await page.waitForFunction(() => window.__farm && window.__farm.running);
await page.waitForSelector('#talk:not([hidden])');
for (let i = 0; i < 40 && await page.locator('#talk').isVisible(); i++) await page.locator('#talk').click();
await wait(300);

/* 監聽面板開關：一次按鍵裡面板「關→開」就是閃一下 */
await G(() => {
  window.__log = [];
  /* 看得到＝沒 hidden，或還在「先留一下」(hold) */
  const mo = new MutationObserver((rs) => { for (const r of rs) { const t = r.target, v = !t.hidden || t.classList.contains('hold'); const e = t.id + (v ? ':open' : ':close'); if (window.__log[window.__log.length - 1] !== e) window.__log.push(e); } });
  for (const id of ['sheet', 'talk']) mo.observe(document.getElementById(id), { attributes: true, attributeFilter: ['hidden', 'class'] });
});

/* 兩種存檔情境：剛開局（真實）＋後期（錢多、人都認識、店都開，才測得到深處的按鈕） */
const SCEN = {
  early: () => { const f = window.__farm; f.S.energy = f.S.maxEnergy; },
  late: () => {
    const f = window.__farm, S = f.S;
    S.day = Math.max(S.day, 60); S.money = 999999; S.energy = S.maxEnergy; S.rep = 500; S.minutes = 10 * 60;
    for (const id of CAST_IDS) { const N = (S.npc[id] ||= { aff: 0, met: false, talkDay: 0, giftDay: 0, seen: [] }); N.met = true; N.aff = Math.max(N.aff, 60); }
    for (const k of ['cabbage', 'radish', 'wood', 'stone', 'copper', 'iron', 'egg', 'milk', 'fish_carp']) S.bag[k] = (S.bag[k] || 0) + 20;
    f.here = () => true;
  },
};

const CAST_IDS = ['hongling', 'seed', 'cuiwei', 'doctor', 'xue', 'mayor', 'carpenter', 'smith', 'ranch', 'tavern', 'xiangning', 'meier', 'lengyue', 'xiaotao', 'madam', 'casino', 'black', 'scar', 'qianmom', 'qiandau'];
SCEN.late = new Function(SCEN.late.toString().replace(/^[^{]*{/, 'const CAST_IDS = ' + JSON.stringify(CAST_IDS) + ';').replace(/}\s*$/, ''));
const snap = () => G(() => {
  const vis = (id) => !document.getElementById(id).hidden;
  const sh = document.getElementById('sheet'), tk = document.getElementById('talk');
  return {
    sheet: vis('sheet') ? sh.querySelector('h2').textContent + '｜' + sh.querySelector('.body').innerText + '｜' + sh.querySelector('.btns').innerText : '',
    title: vis('sheet') ? sh.querySelector('h2').textContent : '',
    talk: vis('talk') ? tk.innerText : '',
    toast: document.getElementById('toasts').innerText,
    hud: document.getElementById('hud').innerText,
    S: JSON.stringify(window.__farm.S),
    map: window.__farm.S.map, route: window.__farm.route.length + (window.__farm.goal ? 1 : 0),
    extra: ['reel', 'goal'].map((id) => vis(id) ? document.getElementById(id).innerText : '').join('|') + (document.querySelector('#title:not([hidden])') ? 'TITLE' : ''),
  };
});
/* 目前畫面上能按的按鈕（面板＋對話選項） */
const buttons = () => G(() => {
  const out = [];
  const sh = document.getElementById('sheet'), tk = document.getElementById('talk');
  if (!sh.hidden) sh.querySelectorAll('button, .item[onclick], .item').forEach((b) => { if (b.tagName !== 'BUTTON' && !b.onclick) return; out.push({ sel: 'sheet', t: (b.innerText || b.textContent).trim().replace(/\s+/g, ' ').slice(0, 30), dis: b.disabled }); });
  if (!tk.hidden) tk.querySelectorAll('.opts button').forEach((b) => out.push({ sel: 'talk', t: b.innerText.trim(), dis: b.disabled }));
  return out;
});
/* 第 n 顆（同一區、同樣順序）按下去 */
const press = (sel, i) => G(({ sel, i }) => {
  const root = document.getElementById(sel);
  const list = [...(sel === 'sheet' ? root.querySelectorAll('button, .item') : root.querySelectorAll('.opts button'))].filter((b) => b.tagName === 'BUTTON' || b.onclick);
  const b = list[i]; if (!b) return false;
  b.scrollIntoView({ block: 'center' });
  const card = document.querySelector('#sheet .card'); window.__scroll0 = card.scrollTop; window.__y0 = b.getBoundingClientRect().top;
  b.click(); return true;
}, { sel, i });

/* 把對話一句句點完（有選項就停） */
const drainTalk = async () => {
  for (let i = 0; i < 60; i++) {
    const s = await G(() => { const t = document.getElementById('talk'); return t.hidden ? 'none' : t.querySelector('.opts').children.length ? 'opts' : 'line'; });
    if (s !== 'line') return s;
    await page.locator('#talk').click({ force: true }); await wait(40);
  }
  return 'stuck';
};
/* 收乾淨：關面板、點完對話（有選項就選最後一個，通常是離開） */
const clear = async () => {
  for (let i = 0; i < 10; i++) {
    const s = await drainTalk();
    if (s === 'opts') { await G(() => { const o = document.querySelectorAll('#talk .opts button'); o[o.length - 1].click(); }); await wait(60); continue; }
    break;
  }
  await G(() => { document.getElementById('sheet').hidden = true; const f = window.__farm; f.route.length = 0; f.goal = null; });
  await wait(30);
};

/* 入口 */
const ENTRIES = {
  '選單': () => window.__farm.showMenu(),
  '背簍': () => document.getElementById('b-bag').click(),
  '種子按鈕': () => document.getElementById('b-seed').click(),
};
const SHOPS = ['seed', 'ranch', 'smith', 'carpenter', 'tavern', 'mayor', 'doctor', 'casino', 'black', 'courtesan'];
for (const id of SHOPS) ENTRIES['店:' + id] = new Function(`const f = window.__farm; f.S.map = 'village'; f.openBuilding('${id}');`);
for (const id of CAST_IDS) { ENTRIES['聊天:' + id] = new Function(`const f = window.__farm; f.S.map = 'village'; f.talkTo('${id}');`); ENTRIES['送禮:' + id] = new Function(`const f = window.__farm; f.S.map = 'village'; f.giftTo('${id}');`); }

const SKIP = /回標題畫面|匯出備份|刪除|刪掉|換成全女版|換回一般版/;   /* 會離開遊戲、重新載入或下載檔案的，另外測 */
const problems = [], seen = new Set();
let pressed = 0;

async function explore(scen, entry, path, depth) {
  const s0 = await snap();
  const key = scen + '|' + s0.title + '|' + (s0.talk ? s0.talk.slice(0, 20) : '');
  if (seen.has(key + depth)) return; seen.add(key + depth);
  const list = await buttons();
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (b.dis || SKIP.test(b.t)) continue;
    /* 回到按之前的畫面：還原存檔→從入口照路徑重按 */
    await reset(scen, entry, path);
    const cur = await buttons();
    const idx = cur.filter((x) => x.sel === b.sel).findIndex((x, j) => x.t === b.t && j === list.filter((y) => y.sel === b.sel).indexOf(b));
    const before = await snap();
    errs = [];
    await G(() => { window.__log = []; document.getElementById('toasts').innerHTML = ''; });
    const bi = list.filter((y) => y.sel === b.sel).indexOf(b);
    if (!(await press(b.sel, bi))) { problems.push({ scen, where: [entry, ...path.map((p) => p.t)].join(' › '), btn: b.t, kind: '找不到按鈕（重畫後順序變了）' }); continue; }
    pressed++;
    await wait(350);
    const after = await snap();
    const log = await G(() => window.__log.slice());
    const sc = await G(() => ({ s0: window.__scroll0, s1: document.querySelector('#sheet .card').scrollTop }));
    const where = [entry, ...path.map((p) => p.t)].join(' › ');
    const changed = before.sheet !== after.sheet || before.talk !== after.talk || after.toast || before.S !== after.S || before.hud !== after.hud || before.extra !== after.extra || after.route || before.map !== after.map;
    const closedAndReopened = log.indexOf('sheet:close') >= 0 && log.lastIndexOf('sheet:open') > log.indexOf('sheet:close');
    const sameLook = before.sheet && before.sheet === after.sheet;
    if (errs.length) problems.push({ scen, where, btn: b.t, kind: 'JS 錯誤', note: errs.join(' / ').slice(0, 200) });
    if (!changed) problems.push({ scen, where, btn: b.t, kind: '沒反應' });
    else if (closedAndReopened && sameLook && before.S === after.S && !after.toast) problems.push({ scen, where, btn: b.t, kind: '閃一下（關掉又開回一模一樣）' });
    else if (closedAndReopened && sameLook && !after.toast) problems.push({ scen, where, btn: b.t, kind: '閃一下（資料有變但畫面看不出來）' });
    else if (b.sel === 'sheet' && before.sheet && after.sheet === before.sheet && !after.toast && before.S !== after.S && before.hud === after.hud) problems.push({ scen, where, btn: b.t, kind: '資料有變但畫面沒變' });
    if (b.sel === 'sheet' && after.title && after.title === before.title && sc.s0 > 40 && sc.s1 === 0) problems.push({ scen, where, btn: b.t, kind: '按完面板跳回最上面（按鈕跑掉，像沒點到）', note: '捲動 ' + sc.s0 + ' → ' + sc.s1 });
    else if (b.sel === 'sheet' && after.title && closedAndReopened) problems.push({ scen, where, btn: b.t, kind: '面板關掉再打開（手機上會閃一下）' });
    /* 開出新面板／新對話選項 → 往下鑽 */
    if (depth < DEPTH && (after.title && after.title !== before.title || (after.talk && (await buttons()).some((x) => x.sel === 'talk')))) {
      const st = await drainTalk();
      if (st === 'stuck') problems.push({ scen, where, btn: b.t, kind: '對話點不完' });
      await explore(scen, entry, path.concat([{ sel: b.sel, i: bi, t: b.t }]), depth + 1);
    }
  }
}

let base = null;
async function reset(scen, entry, path) {
  await clear();
  await G(({ base, fn }) => { const f = window.__farm; f.S = JSON.parse(base); (0, eval)('(' + fn + ')')(); f.updateHud(); }, { base, fn: SCEN[scen].toString() });
  await G(ENTRIES[entry].toString().startsWith('function') ? `(${ENTRIES[entry]})()` : `(${ENTRIES[entry]})()`);
  await wait(250); await drainTalk();
  if (entry.startsWith('店:') && await G(() => document.getElementById('sheet').hidden)) { await clear(); await G(`(${ENTRIES[entry]})()`); await wait(250); await drainTalk(); }
  for (const p of path) { await press(p.sel, p.i); await wait(250); await drainTalk(); }
}

base = await G(() => JSON.stringify(window.__farm.S));
const only = process.env.ONLY;
for (const scen of Object.keys(SCEN)) {
  for (const entry of Object.keys(ENTRIES)) {
    if (only && !entry.includes(only)) continue;
    await reset(scen, entry, []);
    const before = pressed;
    await explore(scen, entry, [], 1);
    console.log(`[${scen}] ${entry}：按了 ${pressed - before} 顆`);
  }
}

console.log('\n共按了 ' + pressed + ' 顆按鈕，發現 ' + problems.length + ' 個問題');
const byKind = {};
for (const p of problems) (byKind[p.kind] ||= []).push(p);
for (const [k, l] of Object.entries(byKind)) {
  console.log('\n== ' + k + '（' + l.length + '）');
  for (const p of l) console.log(`  [${p.scen}] ${p.where} › 「${p.btn}」${p.note ? '：' + p.note : ''}`);
}
await browser.close(); server?.httpServer.close();
process.exit(problems.some((p) => p.kind === 'JS 錯誤') ? 1 : 0);

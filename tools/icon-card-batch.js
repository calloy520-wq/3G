#!/usr/bin/env node
// 開發用（不推 GAS）：把 tools/icon-cards.json 的物品照遊戲同一套圖鑑卡模板（FarmServer.js 的 FARM_ICON_CARD_＋farmIconSpec_）
// 一張一張畫出來。嚴格串行：上一張畫完才送下一張；V4.5 不每張查額度，整批前後各查一次 Anlas（有掉就停），出錯立刻停。
// 用法：node tools/icon-card-batch.js 輸出資料夾 [代號1 代號2 ...] [--dry]
//   不寫代號＝全部；輸出資料夾裡已經有 <代號>.png 的會跳過（中斷後可以接著畫）。
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'FarmServer.js'), 'utf8');
const card = src.match(/const FARM_ICON_CARD_ = \{[\s\S]*?\n\};/)[0];
const spec = src.match(/const FARM_ICON_BAN_RE_[\s\S]*?\nfunction farmIconSpec_[\s\S]*?\n\}\n/)[0];
const ctx = {};
new Function('ctx', card + '\n' + spec + '\nctx.card = FARM_ICON_CARD_; ctx.spec = farmIconSpec_;')(ctx);

const args = process.argv.slice(2), dry = args.includes('--dry');
const out = args.filter(a => a !== '--dry')[0];
if (!out) { console.error('用法：node tools/icon-card-batch.js 輸出資料夾 [代號...] [--dry]'); process.exit(1); }
const table = JSON.parse(fs.readFileSync(path.join(__dirname, 'icon-cards.json'), 'utf8'));
let keys = args.filter(a => a !== '--dry').slice(1);
if (!keys.length) keys = Object.keys(table).filter(k => !k.startsWith('_'));
fs.mkdirSync(out, { recursive: true });

const quota = require('./nai-quota');
if (!dry) quota.guard('start');   /* V4.5 不每張查；整批開始記一次 Anlas、結束再查一次，有掉就停（2026-11-30 Alsea） */
let n = 0;
for (const k of keys) {
  if (!table[k]) { console.error('沒有這個代號：' + k); process.exit(1); }
  const file = path.join(out, k + '.png');
  if (fs.existsSync(file)) { console.log('跳過（已經有了）' + k); continue; }
  const what = ctx.spec(table[k]);
  if (!what) { console.error('描述被清空了：' + k); process.exit(1); }
  const prompt = ctx.card.prompt.replace('{item}', what);
  const a = [path.join(__dirname, 'nai-gen.js'), '--out', file, '--prompt', prompt, '--uc', ctx.card.uc, '--style', 'none', '--model', 'nai-diffusion-4-5-full', '--size', '1024x1024', '--scale', '6'];
  if (dry) { console.log(k + '：' + prompt); continue; }
  console.log('[' + (++n) + '] ' + k + '：' + what);
  try { execFileSync('node', a, { stdio: 'inherit', timeout: 150000 }); }
  catch (e) { console.error('停工：' + k + ' 沒畫成（' + e.message + '）'); process.exit(2); }
}
if (!dry && n) quota.guard('after');
console.log('完成，這次畫了 ' + n + ' 張');

#!/usr/bin/env node
// 開發用：在雲端環境用 NovelAI 生一張圖（請求內容由 Api.js 的 buildNaiPayload_ 產生，和遊戲完全一致）。
// 本檔在 tools/，不在 .claspignore 白名單內，不會被推上 GAS。
// 金鑰由環境的代理自動帶上，程式裡沒有金鑰。
//
// 用法：
//   node tools/nai-gen.js --out 路徑.png --prompt "1girl, ..." [--uc "..."] [--style sweet]
//        [--size portrait|landscape|square] [--seed 123] [--scale 5] [--adult] [--dry]
//   --chars '[{"prompt":"girl, ..."},{"prompt":"boy, ..."}]' 兩人以上時分開描述每個人（NovelAI V5 角色提示詞）
//   --text "青禾種子鋪" 畫面裡要寫的字（NovelAI V5 支援中文），自動放在提示詞最後
//   --scale 聽話指數（NovelAI 的 Prompt Guidance），預設 5，越高越照提示詞畫
//   --adult 不加就是成人模式關閉（性感不露點）
//   --dry   只印出請求內容，不呼叫 NovelAI
//   --size  也可以寫 WxH（例如 768x1344、1536x640），超過免費像素量會自動等比縮小
//   --style 畫風預設組（sweet official anime painterly flat manga ink）；--style none 不加任何預設畫風，完全照 --prompt
//   --raw   不加畫風、不加品質詞，提示詞原封不動（使用者指定特殊畫風時用）
//   --model 模型（例：nai-diffusion-4-5-full），不寫就用遊戲的 NAI_MODEL_
//   --steps 步數（上限 28，免費範圍）
//   --from  上一張圖旁邊的 .json：沿用它的所有參數（含 seed），命令列再寫的參數會覆蓋，方便「同一張改一點」
//   --list-styles 列出畫風預設組
//   --transparent  只在提示詞補 2.1::transparent background::（官方去背只用提示詞；2026-11-29 使用者規定：不送 tag_hint_transparent_background、straight_alpha 或任何額外功能參數）
// 每張圖旁邊會存一份同名 .json（參數＋最終提示詞），之後可以用 --from 重畫或微調。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const os = require('os');
const { execFileSync } = require('child_process');

const args = process.argv.slice(2);
const opt = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('--')) continue;
  const k = a.slice(2);
  const next = args[i + 1];
  if (next === undefined || next.startsWith('--')) opt[k] = true;
  else { opt[k] = next; i++; }
}
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Api.js'), 'utf8') +
  '\nthis.__styles = ART_STYLE_PRESETS_; this.__defStyle = DEFAULT_ART_STYLE_;', ctx, { filename: 'Api.js' });

if (opt['list-styles']) {
  Object.keys(ctx.__styles).forEach(k => console.log((k === ctx.__defStyle ? '* ' : '  ') + k + '：' + ctx.__styles[k]));
  console.log('  none：不加預設畫風（--raw 連品質詞也不加）');
  process.exit(0);
}

// --from：沿用上一張的參數（命令列有寫的優先）
let base = {};
if (typeof opt.from === 'string') base = JSON.parse(fs.readFileSync(opt.from, 'utf8')).args || {};
const pick = k => (opt[k] !== undefined ? opt[k] : base[k]);
const prompt = pick('prompt');
if (typeof prompt !== 'string' || (!opt.out && !opt.dry)) {
  console.error('需要 --prompt（或 --from）與 --out（或 --dry）');
  process.exit(2);
}

const SIZES = { portrait: [832, 1216], landscape: [1216, 832], square: [1024, 1024], tall: [704, 1472], wide: [1472, 704] };
const sizeArg = String(pick('size') || 'portrait');
const m = sizeArg.match(/^(\d+)x(\d+)$/i);
const size = m ? [Number(m[1]), Number(m[2])] : (SIZES[sizeArg] || SIZES.portrait);
const styleArg = pick('style');
const raw = Boolean(pick('raw'));
const used = {
  prompt, uc: pick('uc'), chars: pick('chars'), text: pick('text'), style: styleArg, raw: raw || undefined,
  adult: Boolean(pick('adult')) || undefined, size: sizeArg, seed: pick('seed'), scale: pick('scale'), steps: pick('steps')
};

const payload = ctx.buildNaiPayload_({
  model: typeof pick('model') === 'string' ? pick('model') : undefined,   /* 模型交給 buildNaiPayload_ 組，V4.5 才不會帶到 V5 專用的 complexity 標籤與格式編號 */
  prompt,
  uc: typeof used.uc === 'string' ? used.uc : '',
  characters: typeof used.chars === 'string' ? JSON.parse(used.chars) : undefined,
  text: typeof used.text === 'string' ? used.text : undefined,
  artStyle: typeof styleArg === 'string' ? styleArg : undefined,
  noStyle: raw || styleArg === 'none',
  autoQuality: raw ? false : undefined,
  adultMode: Boolean(used.adult),
  width: size[0],
  height: size[1],
  seed: used.seed ? Number(used.seed) : undefined,
  scale: used.scale ? Number(used.scale) : undefined,
  steps: used.steps ? Number(used.steps) : undefined
});
used.seed = String(payload.parameters.seed);
used.model = pick('model');
if (typeof used.model === 'string') payload.model = used.model;   /* --model nai-diffusion-4-5-full（2026-11-29 使用者指定開發生圖暫用 V4.5 Full；遊戲本身仍是 Api.js 的 NAI_MODEL_） */   /* 隨機 seed 也記下來，才能重畫同一張 */

const p = payload.parameters;
/* 官方去背只用提示詞（2026-11-29 使用者規定）：只寫 2.1::transparent background::，
   絕對不送 tag_hint_transparent_background、straight_alpha 或其他額外功能參數。--transparent 只是幫忙補提示詞。 */
if (opt.transparent && !/transparent background/i.test(payload.input)) payload.input += ', 2.1::transparent background::';
delete p.tag_hint_transparent_background;
delete p.straight_alpha;
console.log('model', payload.model);
console.log('size', p.width + 'x' + p.height, 'steps', p.steps, 'scale', p.scale, 'n', p.n_samples, 'seed', p.seed, 'adult', Boolean(opt.adult));
console.log('prompt:', payload.input);
console.log('uc:', p.negative_prompt);
if (opt.dry) process.exit(0);
const quota = require('./nai-quota');
const V45 = /4-5/.test(String(payload.model));   /* V4.5 不吃 V5 使用量，不用每張查（2026-11-30 Alsea） */
if (!V45) quota.guard('before');   /* 剩餘使用量低於 200 張或 Anlas 被扣就拒絕送出 */

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nai-'));
const req = path.join(tmp, 'req.json');
const zip = path.join(tmp, 'out.zip');
fs.writeFileSync(req, JSON.stringify(payload));
const code = execFileSync('curl', ['-sS', '-o', zip, '-w', '%{http_code}', '-X', 'POST',
  'https:' + '/' + '/image.novelai.net/ai/generate-image',
  '-H', 'Content-Type: application/json', '--data-binary', '@' + req]).toString().trim();
if (code !== '200') {
  console.error('NovelAI HTTP ' + code + ': ' + fs.readFileSync(zip, 'utf8').slice(0, 300));
  process.exit(1);
}
execFileSync('unzip', ['-o', '-q', zip, '-d', tmp]);
const png = fs.readdirSync(tmp).find(f => f.endsWith('.png'));
fs.mkdirSync(path.dirname(path.resolve(opt.out)), { recursive: true });
fs.copyFileSync(path.join(tmp, png), opt.out);
fs.rmSync(tmp, { recursive: true, force: true });
const side = opt.out.replace(/\.[^./]+$/, '') + '.json';
Object.keys(used).forEach(k => used[k] === undefined && delete used[k]);
fs.writeFileSync(side, JSON.stringify({ args: used, final: { prompt: payload.input, uc: p.negative_prompt, width: p.width, height: p.height } }, null, 2));
if (!V45) quota.guard('after');
console.log('saved', path.resolve(opt.out), '（參數：' + path.resolve(side) + '）');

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
if (!opt.prompt || (!opt.out && !opt.dry)) {
  console.error('需要 --prompt 與 --out（或 --dry）');
  process.exit(2);
}

const SIZES = { portrait: [832, 1216], landscape: [1216, 832], square: [1024, 1024] };
const size = SIZES[opt.size || 'portrait'] || SIZES.portrait;

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Api.js'), 'utf8'), ctx, { filename: 'Api.js' });
const payload = ctx.buildNaiPayload_({
  prompt: opt.prompt,
  uc: typeof opt.uc === 'string' ? opt.uc : '',
  characters: typeof opt.chars === 'string' ? JSON.parse(opt.chars) : undefined,
  text: typeof opt.text === 'string' ? opt.text : undefined,
  artStyle: typeof opt.style === 'string' ? opt.style : undefined,
  adultMode: Boolean(opt.adult),
  width: size[0],
  height: size[1],
  seed: opt.seed ? Number(opt.seed) : undefined,
  scale: opt.scale ? Number(opt.scale) : undefined
});

const p = payload.parameters;
console.log('size', p.width + 'x' + p.height, 'steps', p.steps, 'scale', p.scale, 'n', p.n_samples, 'seed', p.seed, 'adult', Boolean(opt.adult));
console.log('prompt:', payload.input);
console.log('uc:', p.negative_prompt);
if (opt.dry) process.exit(0);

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
console.log('saved', path.resolve(opt.out));

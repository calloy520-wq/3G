// 本機直接打 RunPod 出圖（不經過遊戲、不用部署）。金鑰由雲端環境 Network secrets 注入（主機 api.runpod.ai），程式裡不放金鑰。
// 用法：RP_ENDPOINT=<Endpoint ID> node tools/runpod-gen.js out.png '{"prompt":"1girl, ...","width":832,"height":1216}'
//   第二個參數是 buildRunpodPayload_ 的 params（和遊戲同一套轉換）；加 "raw":true 則 prompt/uc 原樣送出不加品質詞
// 一次一張；出圖花她的 RunPod 錢，測試請節制。
const fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process');
const ep = process.env.RP_ENDPOINT;
if (!ep) { console.error('請設 RP_ENDPOINT'); process.exit(1); }
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Api.js'), 'utf8'), ctx);
const params = JSON.parse(process.argv[3] || '{}');
const body = ctx.buildRunpodPayload_(params);
const w = body.input.workflow;
if (params.raw) { w['6'].inputs.text = params.prompt || ''; w['7'].inputs.text = params.uc || ''; }
['steps', 'cfg', 'sampler_name', 'scheduler'].forEach((k) => { if (params[k] !== undefined) w['3'].inputs[k] = params[k]; });
console.log('+', w['6'].inputs.text, '\n-', w['7'].inputs.text, '\n', JSON.stringify({ seed: w['3'].inputs.seed, steps: w['3'].inputs.steps, cfg: w['3'].inputs.cfg, size: [w['5'].inputs.width, w['5'].inputs.height] }));
const base = 'https://api.runpod.ai/v2/' + ep;
/* 用 curl：雲端環境的 proxy 只對走 HTTPS_PROXY 的連線注入金鑰，Node 內建 fetch 不吃 proxy 設定 */
const call = (url, data) => JSON.parse(execFileSync('curl', ['-s', '-m', '60', '-H', 'Content-Type: application/json'].concat(data ? ['-X', 'POST', '--data-binary', '@-'] : []).concat([url]), { input: data || '', maxBuffer: 64 << 20 }).toString());
(async () => {
  const t0 = Date.now();
  let r = call(base + '/run', JSON.stringify(body));
  while (r.status !== 'COMPLETED') {
    if (/FAILED|CANCELLED|TIMED_OUT/.test(r.status) || !r.id) { console.error('失敗', JSON.stringify(r).slice(0, 500)); process.exit(1); }
    if (Date.now() - t0 > 300000) { call(base + '/cancel/' + r.id, '{}'); console.error('逾時已取消'); process.exit(1); }
    await new Promise((s) => setTimeout(s, 3000));
    r = call(base + '/status/' + r.id);
  }
  const imgs = r.output && r.output.images;
  const it = Array.isArray(imgs) ? imgs[0] : imgs;
  const data = String((it && (it.data || it.image)) || (r.output && r.output.message) || '').replace(/^data:image\/\w+;base64,/, '');
  fs.writeFileSync(process.argv[2], Buffer.from(data, 'base64'));
  console.log('OK', ((Date.now() - t0) / 1000).toFixed(1) + 's', process.argv[2]);
})();

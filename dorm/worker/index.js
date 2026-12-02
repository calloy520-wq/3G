// 三樓的燈：中繼站（Cloudflare Worker）
// 只做三件事：轉聊天到 OpenRouter、轉生圖到 RunPod、（第 2 階段）存取 R2 私人相簿。
// 金鑰全部放 Worker 的加密變數（OPENROUTER_KEY、RUNPOD_KEY、RUNPOD_ENDPOINT），不進任何檔案。
// 不留存任何聊天內容或圖片。

const OR_URL = 'https://openrouter.ai/api/v1/chat/completions';
const RP_BASE = 'https://api.runpod.ai/v2/';
const DEFAULT_MODEL = 'google/gemini-3.1-flash-lite';

const QUALITY = 'masterpiece, best quality, newest, absurdres, highres, very aesthetic';
const UC = 'worst quality, low quality, normal quality, lowres, displeasing, very displeasing, oldest, early, bad anatomy, bad hands, missing fingers, extra fingers, fewer digits, extra digits, fused fingers, extra arms, extra legs, deformed, mutated, jpeg artifacts, blurry, signature, watermark, username, artist name, text, logo, speech bubble, child, loli, petite child';
const SFW_UC = 'nsfw, nude, nipples, completely nude, topless, explicit, pussy';

function cors(env, req) {
  const origin = req.headers.get('Origin') || '*';
  const allow = String(env.ALLOW_ORIGINS || '*');
  const ok = allow === '*' || allow.split(',').map((s) => s.trim()).includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : 'null',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Dorm-Pass',
    'Vary': 'Origin'
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });
}

async function chat(body, env) {
  const messages = Array.isArray(body.messages) ? body.messages.slice(-40) : [];
  if (!messages.length) throw new Error('沒有訊息');
  const r = await fetch(OR_URL, {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + (env.OPENROUTER_KEY || 'dev'), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.CHAT_MODEL || DEFAULT_MODEL,
      messages,
      temperature: typeof body.temperature === 'number' ? body.temperature : 0.9,
      max_tokens: 900,
      response_format: { type: 'json_object' }
    })
  });
  const t = await r.text();
  if (!r.ok) throw new Error('聊天 AI 回應 ' + r.status + '：' + t.slice(0, 200));
  const d = JSON.parse(t);
  return { text: d.choices && d.choices[0] && d.choices[0].message ? d.choices[0].message.content : '' };
}

function workflow(p) {
  const w = Math.min(Math.max(512, p.width | 0 || 832), 1216);
  const h = Math.min(Math.max(512, p.height | 0 || 1216), 1216);
  const seed = p.seed > 0 ? Math.floor(p.seed) : Math.floor(Math.random() * 4294967295);
  const steps = Math.min(Math.max(10, p.steps | 0 || 26), 30);
  const prompt = QUALITY + ', ' + String(p.prompt || '');
  const uc = [UC, p.adult === false ? SFW_UC : '', String(p.uc || '')].filter(Boolean).join(', ');
  return {
    seed,
    input: {
      workflow: {
        '3': { class_type: 'KSampler', inputs: { seed, steps, cfg: 5.5, sampler_name: 'euler_ancestral', scheduler: 'normal', denoise: 1, model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } },
        '4': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'wai.safetensors' } },
        '5': { class_type: 'EmptyLatentImage', inputs: { width: w, height: h, batch_size: 1 } },
        '6': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['4', 1] } },
        '7': { class_type: 'CLIPTextEncode', inputs: { text: uc, clip: ['4', 1] } },
        '8': { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
        '9': { class_type: 'SaveImage', inputs: { filename_prefix: 'dorm', images: ['8', 0] } }
      }
    }
  };
}

function pickImage(output) {
  if (!output) return '';
  if (typeof output === 'string') return output;
  let imgs = output.images;
  if (imgs && !Array.isArray(imgs)) imgs = [imgs];
  for (const it of imgs || []) {
    const s = typeof it === 'string' ? it : it && (it.data || it.image || it.base64 || it.url);
    if (s) return /^data:|^https?:/.test(s) ? s : 'data:image/png;base64,' + s;
  }
  return '';
}

// 開始生圖：回傳工作編號，前端再用 /api/image/status 查（避免 Worker 等太久）
async function imageStart(body, env) {
  const wf = workflow(body);
  const r = await fetch(RP_BASE + env.RUNPOD_ENDPOINT + '/run', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + (env.RUNPOD_KEY || 'dev'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ input: wf.input })
  });
  const t = await r.text();
  if (!r.ok) throw new Error('生圖服務回應 ' + r.status + '：' + t.slice(0, 200));
  const d = JSON.parse(t);
  return { id: d.id, status: d.status, seed: wf.seed };
}

async function imageStatus(id, env) {
  if (!/^[\w-]+$/.test(String(id || ''))) throw new Error('工作編號不對');
  const r = await fetch(RP_BASE + env.RUNPOD_ENDPOINT + '/status/' + id, { headers: { 'Authorization': 'Bearer ' + (env.RUNPOD_KEY || 'dev') } });
  const t = await r.text();
  if (!r.ok) throw new Error('生圖服務回應 ' + r.status + '：' + t.slice(0, 200));
  const d = JSON.parse(t);
  const out = { status: d.status };
  if (d.status === 'COMPLETED') out.image = pickImage(d.output);
  if (d.error) out.error = String(typeof d.error === 'string' ? d.error : JSON.stringify(d.error)).slice(0, 200);
  return out;
}

// 網頁靜態檔：從 KV（dorm-static）讀，key 就是 dist/ 裡的相對路徑；找不到就回首頁
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', ico: 'image/x-icon' };
async function serveStatic(url, env) {
  if (!env.STATIC) return new Response('Not found', { status: 404 });
  let key = decodeURIComponent(url.pathname.replace(/^\/+/, '')) || 'index.html';
  let body = await env.STATIC.get(key, 'arrayBuffer');
  if (!body && !/\.[a-z0-9]+$/i.test(key)) { key = 'index.html'; body = await env.STATIC.get(key, 'arrayBuffer'); }
  if (!body) return new Response('Not found', { status: 404 });
  const ext = (key.match(/\.([a-z0-9]+)$/i) || [])[1] || '';
  return new Response(body, { headers: { 'Content-Type': TYPES[ext.toLowerCase()] || 'application/octet-stream', 'Cache-Control': ext === 'html' ? 'no-cache' : 'public, max-age=300' } });
}

export default {
  async fetch(req, env) {
    const h = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (!new URL(req.url).pathname.startsWith('/api/')) return serveStatic(new URL(req.url), env);
    // 簡單通關密語：避免陌生人拿網址狂刷（ACCESS_PASS 沒設就不檢查）
    if (env.ACCESS_PASS && req.headers.get('X-Dorm-Pass') !== env.ACCESS_PASS) return json({ error: '通關密語不對' }, 401, h);
    const url = new URL(req.url);
    try {
      if (url.pathname === '/api/ping') return json({ ok: true }, 200, h);
      if (req.method === 'POST' && url.pathname === '/api/chat') return json(await chat(await req.json(), env), 200, h);
      if (req.method === 'POST' && url.pathname === '/api/image') return json(await imageStart(await req.json(), env), 200, h);
      if (req.method === 'GET' && url.pathname === '/api/image/status') return json(await imageStatus(url.searchParams.get('id'), env), 200, h);
      return json({ error: '找不到' }, 404, h);
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500, h);
    }
  }
};

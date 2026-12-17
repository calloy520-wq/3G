/* 自訂外觀「當場畫」（她 12-17：跟舊版一樣，裁縫台打字 → AI 轉提示詞 → 她電腦 ComfyUI 畫立繪＋Q 版；測試和正式都開）。
   embed-deploy.mjs 把這段貼進 worker.js。需要的 Worker 機密（只放 Cloudflare，不寫進任何檔案）：
     GW_URL＝她電腦閘道的對外網址、GW_HEADER＝閘道收通行碼的 header 名稱、GW_TOKEN＝遊戲專用通行碼（閘道只准畫圖用的路徑）。
   流程：POST /api/draw {text, g, adult} → AI 轉標籤（擋掉不行的）→ 電腦沒開就叫它開 → 送兩張圖 → 回 job（簽名，瀏覽器改不了內容）
         GET /api/draw?job=… → 還在畫／畫好了；GET /api/draw/img?job=…&k=hero|chibi → 圖。
   底線（她的規則）：不畫未成年或幼態、不畫強迫、不畫真人；沒開成人模式是全年齡；Q 版不論模式一律穿衣服。 */
const DRAW_MODEL = '@cf/google/gemma-4-26b-a4b-it';
const DAY_LIMIT = 5, ALL_LIMIT = 60;   /* 每個 IP 每天 5 次、全部玩家每天 60 次（免得別人一直用她的顯卡） */
const BAN = /\b(child|children|kid|kids|loli|lolita|shota|toddler|baby|infant|minor|underage|young girl|little girl|little boy|young boy|teen|teenage|preteen|elementary|middle school|school ?girl|school ?boy|childlike|petite|flat chest|aged down|real person|photorealistic|photo|celebrity|rape|forced|non-?consensual|bondage|restrained|unconscious|sleeping sex|drugged|blood|gore)\b/i;
const NSFW = /\b(nsfw|nude|naked|nipples?|pussy|penis|sex|cum|topless|bottomless|lingerie|underwear|panties|bra)\b/i;
const NEG = 'lowres, bad quality, worst quality, bad anatomy, bad hands, extra fingers, missing fingers, extra arms, text, watermark, signature, frame, border, child, loli, childlike, multiple views';

async function sign(env, obj) {
  /* base64url：工作號碼會放進網址，一般 base64 的「+」在網址裡會變成空白，簽章就對不上 */
  const body = btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c]);
  return body + '.' + await mac(env, body);
}
async function mac(env, s) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.GW_TOKEN + '|draw'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(s)));
  return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c]);
}
async function unsign(env, job) {
  const [body, sig] = String(job || '').split('.');
  if (!body || !sig || sig !== await mac(env, body)) return null;
  try { const o = JSON.parse(decodeURIComponent(escape(atob(body.replace(/-/g, '+').replace(/_/g, '/'))))); return Date.now() - o.t < 30 * 60e3 ? o : null; } catch { return null; }
}
function gw(env, path, init = {}) {
  return fetch(env.GW_URL + path, { ...init, headers: { ...(init.headers || {}), [env.GW_HEADER]: env.GW_TOKEN, 'content-type': 'application/json' } });
}
async function comfyUp(env) {
  try { const r = await gw(env, '/_ctl/status'); if (!r.ok) return null; return !!(await r.json()).comfy; } catch { return null; }
}
/* 每天次數：用 Cache 記（同一個機房內準確、跨機房大概）。回傳 true＝超過了 */
async function over(req) {
  const ip = req.headers.get('cf-connecting-ip') || 'x', d = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), c = caches.default;
  const bump = async (k, max) => {
    const url = 'https://draw-limit.local/' + k + '/' + d, hit = await c.match(url), n = hit ? Number(await hit.text()) || 0 : 0;
    if (n >= max) return true;
    await c.put(url, new Response(String(n + 1), { headers: { 'cache-control': 'max-age=90000' } })); return false;
  };
  return (await bump('all', ALL_LIMIT)) || (await bump(ip, DAY_LIMIT));
}
/* 中文描述 → 英文標籤（AI 判斷能不能畫） */
async function toTags(env, text, g, adult) {
  const who = g === 'm' ? 'an adult man (20+)' : 'an adult woman (20+)';
  const sys = `You turn a player's Chinese description of their own game avatar into English Danbooru-style tags for an anime image model.
The avatar is ${who} living in an ancient Chinese farm town. Output ONLY JSON: {"ok":true,"look":"hair, eyes, face, build tags","outfit":"clothing and accessory tags","zh":"short Traditional Chinese summary"} or {"ok":false,"why":"reason in Traditional Chinese"}.
Rules:
- Only describe what the player wrote; do not invent body-size words they did not write. Keep it under 30 tags total.
- Refuse (ok:false) anything about children, minors, childlike or very young looks, school uniforms, real people or celebrities, non-consent or violence.
- ${adult ? 'Adult mode is on (player confirmed 18+): nudity and adult content between adults are allowed if the player asked for it; put such tags in "outfit".' : 'All-ages mode: refuse nudity, underwear-only or sexual content (ok:false).'}
- If the description is not about appearance or clothing, return ok:false.`;
  const r = await env.AI.run(DRAW_MODEL, { messages: [{ role: 'system', content: sys }, { role: 'user', content: text }], max_tokens: 300, temperature: 0.2, chat_template_kwargs: { enable_thinking: false } });
  const raw = String(r?.response ?? r?.choices?.[0]?.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '');
  const m = raw.match(/\{[\s\S]*\}/); if (!m) return { ok: false, why: '看不懂描述，換個說法試試' };
  let o; try { o = JSON.parse(m[0]); } catch { return { ok: false, why: '看不懂描述，換個說法試試' }; }
  if (!o.ok) return { ok: false, why: String(o.why || '這個沒辦法畫').slice(0, 60) };
  const clean = (s) => String(s || '').replace(/[^a-zA-Z0-9 ,:()._'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);
  const look = clean(o.look), outfit = clean(o.outfit);
  if (BAN.test(look + ' ' + outfit)) return { ok: false, why: '這個描述沒辦法畫（不畫未成年、幼態、真人或強迫的內容）' };
  if (!adult && NSFW.test(look + ' ' + outfit)) return { ok: false, why: '全年齡模式不能畫這個；要的話到設定打開成人模式' };
  return { ok: true, look, outfit, zh: String(o.zh || '').slice(0, 40) };
}
function prompts(j) {
  const one = j.g === 'm' ? '1boy, male focus' : '1girl';
  const hero = `masterpiece, best quality, amazing quality, ${one}, solo, adult, cowboy shot, looking at viewer, ${j.look}, ${j.outfit}, (simple white background:1.2), ancient chinese setting`;
  const clothes = j.outfit.split(',').filter((t) => !NSFW.test(t)).join(',') || 'chinese clothes, hanfu';
  const chibi = `masterpiece, best quality, chibi, super deformed, ${one}, solo, full body, standing, walking, ${j.look}, (${clothes}:1.25), fully clothed, cute, smile, (simple white background:1.3), white outline`;
  const wf = (pos, neg, w, h, seed) => ({
    4: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'wai.safetensors' } },
    5: { class_type: 'EmptyLatentImage', inputs: { width: w, height: h, batch_size: 1 } },
    6: { class_type: 'CLIPTextEncode', inputs: { text: pos, clip: ['4', 1] } },
    7: { class_type: 'CLIPTextEncode', inputs: { text: neg, clip: ['4', 1] } },
    3: { class_type: 'KSampler', inputs: { seed, steps: 28, cfg: 5.5, sampler_name: 'euler_ancestral', scheduler: 'normal', denoise: 1, model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } },
    8: { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
    9: { class_type: 'SaveImage', inputs: { filename_prefix: 'game_avatar', images: ['8', 0] } }
  });
  const seed = Math.floor(Math.random() * 1e9);
  const heroNeg = NEG + (j.adult ? '' : ', nsfw, nude, nipples, underwear, cleavage, bare legs, thighs, revealing clothes') + (j.g === 'm' ? ', 1girl, female' : '');
  const chibiNeg = NEG + ', nsfw, nude, naked, nipples, underwear, swimsuit, background scenery, ground, shadow, grey background, dark background, gradient background' + (j.g === 'm' ? ', 1girl, female' : '');
  return { hero: wf(hero, heroNeg, 832, 1216, seed), chibi: wf(chibi, chibiNeg, 832, 1216, seed + 1) };
}
async function submit(env, j) {
  const P = prompts(j), ids = {};
  for (const k of ['hero', 'chibi']) {
    const r = await gw(env, '/prompt', { method: 'POST', body: JSON.stringify({ prompt: P[k] }) });
    if (!r.ok) throw new Error('submit ' + r.status);
    ids[k] = (await r.json()).prompt_id;
  }
  return ids;
}
async function outOf(env, id) {
  const r = await gw(env, '/history/' + id); if (!r.ok) return null;
  const h = await r.json(), im = h?.[id]?.outputs?.['9']?.images?.[0];
  return im ? '/view?filename=' + encodeURIComponent(im.filename) + '&subfolder=' + encodeURIComponent(im.subfolder || '') + '&type=' + im.type : null;
}

export async function aiDraw(req, env) {
  const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  if (!env.GW_URL || !env.GW_TOKEN || !env.GW_HEADER || !env.AI) return json({ ok: false, err: 'off', why: '畫師還沒上工（伺服器沒設定好）' });
  const u = new URL(req.url);
  try {
    if (req.method === 'POST') {
      let b; try { b = await req.json(); } catch { return json({ ok: false, err: 'bad' }, 400); }
      if (b.ping) return json({ ok: true, up: await comfyUp(env) });
      const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 120); if (!text) return json({ ok: false, why: '先寫一點描述吧' });
      const g = b.g === 'm' ? 'm' : 'f', adult = b.adult === true;
      if (await over(req)) return json({ ok: false, err: 'limit', why: '今天畫太多次了，明天再來吧' });
      const t = await toTags(env, text, g, adult); if (!t.ok) return json(t);
      const j = { g, adult, look: t.look, outfit: t.outfit, zh: t.zh, t: Date.now() };
      const up = await comfyUp(env);
      if (up === null) return json({ ok: false, err: 'pc', why: '畫師休息中（她的電腦沒開），外觀先維持原樣' });
      if (!up) { await gw(env, '/_ctl/start/comfy', { method: 'POST' }).catch(() => {}); return json({ ok: true, state: 'waking', job: await sign(env, j), zh: t.zh }); }
      j.ids = await submit(env, j);
      return json({ ok: true, state: 'drawing', job: await sign(env, j), zh: t.zh });
    }
    const j = await unsign(env, u.searchParams.get('job')); if (!j) return json({ ok: false, err: 'job', why: '這次的畫已經過期了，再畫一次吧' }, 400);
    if (u.pathname.endsWith('/img')) {
      const k = u.searchParams.get('k') === 'chibi' ? 'chibi' : 'hero', v = j.ids && await outOf(env, j.ids[k]);
      if (!v) return json({ ok: false }, 404);
      const r = await gw(env, v); return new Response(r.body, { status: r.status, headers: { 'content-type': 'image/png', 'cache-control': 'no-store' } });
    }
    if (!j.ids) {   /* 剛叫電腦開 ComfyUI：開好了就送圖 */
      const up = await comfyUp(env); if (up === null) return json({ ok: false, err: 'pc', why: '畫師休息中（她的電腦沒開）' });
      if (!up) return json({ ok: true, state: 'waking', job: u.searchParams.get('job') });
      j.ids = await submit(env, j); return json({ ok: true, state: 'drawing', job: await sign(env, j) });
    }
    const [a, c] = [await outOf(env, j.ids.hero), await outOf(env, j.ids.chibi)];
    return json({ ok: true, state: a && c ? 'done' : 'drawing', job: u.searchParams.get('job') });
  } catch (e) {
    const s = String(e);
    return json({ ok: false, err: /4006|neuron|quota/i.test(s) ? 'quota' : 'pc', why: /4006|neuron|quota/i.test(s) ? '今天的免費 AI 額度用完了，明天再來' : '畫師那邊連不上，等一下再試' });
  }
}

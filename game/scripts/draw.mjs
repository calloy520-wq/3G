/* 自訂外觀「當場畫」（她 12-17：跟舊版一樣，裁縫台打字 → AI 轉提示詞 → 她電腦 ComfyUI 畫立繪＋Q 版；測試和正式都開）。
   embed-deploy.mjs 把這段貼進 worker.js。需要的 Worker 機密（只放 Cloudflare，不寫進任何檔案）：
     GW_URL＝她電腦閘道的對外網址、GW_HEADER＝閘道收通行碼的 header 名稱、GW_TOKEN＝遊戲專用通行碼（閘道只准畫圖用的路徑）。
   流程（她 12-17 定）：先畫立繪、可以重畫 → 確定後用同一份提示分 3 次、每次 3 格畫 9 個 Q 版姿勢 → 每一組可以單獨重畫。
     POST /api/draw {text, g, adult, model} → AI 轉標籤（擋掉不行的）→ 畫立繪 → 回 job（簽名，瀏覽器改不了內容）
     POST /api/draw {job, step:'hero'|'set'|'A'|'B'|'C', model} → 用 job 裡的標籤重畫立繪／畫整套 Q 版／重畫其中一組
     GET /api/draw?job=… → 還在畫／畫好了；GET /api/draw/img?job=…&k=hero|A|B|C → 圖（A、B、C 各是一張橫的三格圖）。
   模型：wai（預設，她 12-17 定）或 anima（她電腦的 oneobsession_anima_v5），可以切換。
   底線（她的規則）：不畫未成年或幼態、不畫強迫、不畫真人；沒開成人模式是全年齡；Q 版不論模式一律穿衣服。 */
const DRAW_MODEL = '@cf/google/gemma-4-26b-a4b-it';
const TXT_LIMIT = 8, IMG_LIMIT = 60, ALL_LIMIT = 400;   /* 每個 IP 每天：寫描述 8 次、畫 60 張；全部玩家每天 400 張（免得別人一直用她的顯卡） */
/* 9 個 Q 版姿勢分 3 組，每組畫成一張橫的三格圖（她 12-17 的點子：分 3 次比一次 9 格準） */
const STRIPS = { A: ['walk', 'show', 'crouch'], B: ['hoe', 'water', 'net'], C: ['fish', 'fish_up', 'fish_down'] };
const PANEL = {
  walk: 'walking to the right, side view', show: 'standing facing viewer, both arms raised high above the head, cheering', crouch: 'squatting down, reaching to the ground with both hands',
  hoe: 'raising a farming hoe high over the head with both hands, about to strike the ground', water: 'holding a watering can with both hands, tilted, water pouring onto the ground', net: 'swinging a butterfly net on a long pole with both hands',
  fish: 'side view facing right, holding a long bamboo fishing rod with both hands, rod pointing forward, fishing line hanging', fish_up: 'back view, seen from behind, holding a fishing rod pointing away from viewer', fish_down: 'front view facing viewer, holding a fishing rod pointing toward viewer'
};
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
async function over(req, kind, n = 1) {
  const ip = req.headers.get('cf-connecting-ip') || 'x', d = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), c = caches.default;
  const bump = async (k, max) => {
    const url = 'https://draw-limit.local/' + k + '/' + d, hit = await c.match(url), m = hit ? Number(await hit.text()) || 0 : 0;
    if (m + n > max) return true;
    await c.put(url, new Response(String(m + n), { headers: { 'cache-control': 'max-age=90000' } })); return false;
  };
  if (kind === 'txt') return bump('txt-' + ip, TXT_LIMIT);
  return (await bump('all', ALL_LIMIT)) || (await bump('img-' + ip, IMG_LIMIT));
}
/* 中文描述 → 英文標籤（AI 判斷能不能畫） */
async function toTags(env, text, g, adult) {
  const who = g === 'm' ? 'an adult man (20+)' : 'an adult woman (20+)';
  const sys = `You turn a player's Chinese description of their own game avatar into English Danbooru-style tags for an anime image model.
The avatar is ${who} living in an ancient Chinese farm town. Output ONLY JSON: {"ok":true,"look":"hair and eye tags","body":"build/figure tags (only if the player wrote any)","outfit":"clothing and accessory tags","face":"expression tags","zh":"short Traditional Chinese summary"} or {"ok":false,"why":"reason in Traditional Chinese"}.
The description may come in labeled fields: 外觀 (hair, eyes) → look; 身材 → body; 衣服 and 配件 → outfit; 表情 → face; 補充 → put each detail where it fits. A field may be empty.
Rules:
- Only describe what the player wrote; do not invent body-size words they did not write. Keep it under 30 tags total.
- Refuse (ok:false) anything about children, minors, childlike or very young looks, school uniforms, real people or celebrities, non-consent or violence.
- ${adult ? 'Adult mode is on (player confirmed 18+): nudity and adult content between adults are allowed if the player asked for it; put such tags in "outfit".' : 'All-ages mode: refuse nudity, underwear-only or sexual content (ok:false).'}
- Empty fields or a short/vague description (e.g. "黑色美女", "帥氣書生"), do NOT refuse: fill in fitting hair, eye color and an ancient Chinese outfit that match its spirit (colors, mood), but still no body-size words.
- Only return ok:false for "not about appearance" when it has nothing to do with how a person looks.`;
  const r = await env.AI.run(DRAW_MODEL, { messages: [{ role: 'system', content: sys }, { role: 'user', content: text }], max_tokens: 300, temperature: 0.2, chat_template_kwargs: { enable_thinking: false } });
  const raw = String(r?.response ?? r?.choices?.[0]?.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '');
  const m = raw.match(/\{[\s\S]*\}/); if (!m) return { ok: false, why: '看不懂描述，換個說法試試' };
  let o; try { o = JSON.parse(m[0]); } catch { return { ok: false, why: '看不懂描述，換個說法試試' }; }
  if (!o.ok) return { ok: false, why: String(o.why || '這個沒辦法畫').slice(0, 60) };
  const clean = (s) => String(s || '').replace(/[^a-zA-Z0-9 ,:()._'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);
  const look = clean(o.look), outfit = clean(o.outfit).replace(/\bgauze\b/gi, 'sheer fabric'),   /* gauze 在繪圖模型裡是「紗布繃帶」，會畫成貼繃帶 */
    body = clean(o.body).slice(0, 120), face = clean(o.face).slice(0, 80);
  if (BAN.test(look + ' ' + outfit + ' ' + body + ' ' + face)) return { ok: false, why: '這個描述沒辦法畫（不畫未成年、幼態、真人或強迫的內容）' };
  if (!adult && NSFW.test(look + ' ' + outfit + ' ' + body + ' ' + face)) return { ok: false, why: '全年齡模式不能畫這個；要的話到設定打開成人模式' };
  return { ok: true, look, outfit, body, face, zh: String(o.zh || '').slice(0, 40) };
}
function wai(pos, neg, w, h, seed) {
  return {
    4: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'wai.safetensors' } },
    5: { class_type: 'EmptyLatentImage', inputs: { width: w, height: h, batch_size: 1 } },
    6: { class_type: 'CLIPTextEncode', inputs: { text: pos, clip: ['4', 1] } },
    7: { class_type: 'CLIPTextEncode', inputs: { text: neg, clip: ['4', 1] } },
    3: { class_type: 'KSampler', inputs: { seed, steps: 28, cfg: 5.5, sampler_name: 'euler_ancestral', scheduler: 'normal', denoise: 1, model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } },
    8: { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
    9: { class_type: 'SaveImage', inputs: { filename_prefix: 'game_avatar', images: ['8', 0] } }
  };
}
/* Anima（2B，Qwen3 0.6B 文字編碼、Qwen-Image VAE）：比較聽描述，衣服顏色照打的畫 */
function anima(pos, neg, w, h, seed) {
  return {
    1: { class_type: 'UNETLoader', inputs: { unet_name: 'oneobsession_anima_v5.safetensors', weight_dtype: 'default' } },
    2: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_3_06b_base.safetensors', type: 'stable_diffusion' } },
    4: { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
    5: { class_type: 'EmptyLatentImage', inputs: { width: w, height: h, batch_size: 1 } },
    6: { class_type: 'CLIPTextEncode', inputs: { text: pos, clip: ['2', 0] } },
    7: { class_type: 'CLIPTextEncode', inputs: { text: neg, clip: ['2', 0] } },
    3: { class_type: 'KSampler', inputs: { seed, steps: 30, cfg: 4.5, sampler_name: 'er_sde', scheduler: 'simple', denoise: 1, model: ['1', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } },
    8: { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 0] } },
    9: { class_type: 'SaveImage', inputs: { filename_prefix: 'game_avatar', images: ['8', 0] } }
  };
}
function prompt(j, k, seed) {
  const one = j.g === 'm' ? '1boy, male focus' : '1girl', wf = j.model === 'wai' ? wai : anima;
  if (k === 'hero') {
    const pos = `masterpiece, best quality, amazing quality, ${one}, solo, cowboy shot, looking at viewer, ${j.look}, ${j.body ? j.body + ', ' : ''}${j.outfit}${j.face ? ', ' + j.face : ''}, (simple white background:1.2)`;   /* 固定詞只留畫質、取景、白底（她 12-17：不要多設提示影響玩家寫的） */
    /* 成人模式寫了全裸：WAI 會自己補腰布、貼片（12-17 實測），所以只針對這幾樣加負面詞 */
    const bare = j.adult && /\b(nude|naked)\b/.test(j.outfit);
    const neg = NEG + (j.adult ? '' : ', nsfw, nude, nipples, underwear') + (bare ? ', loincloth, pasties, bandages, censored' : '') + (j.g === 'm' ? ', 1girl, female' : '');
    return wf(bare ? pos.replace(/\b(nude|naked)\b/, 'completely nude') : pos, neg, 832, 1216, seed);
  }
  /* Q 版：不論模式一律穿衣服；三格各一個姿勢，同一個人 */
  const clothes = j.outfit.split(',').filter((t) => !NSFW.test(t)).join(',') || 'chinese clothes, hanfu';
  const [l, m, r] = STRIPS[k].map((p) => PANEL[p]);
  const pos = `masterpiece, best quality, three panels side by side separated by thin black vertical lines, the exact same chibi character in all three panels, super deformed chibi, 2.5 heads tall, ${one}, ${j.look}, ${clothes}, fully clothed, plain white background, full body, whole body visible, nothing cut off. Left panel: ${l}. Middle panel: ${m}. Right panel: ${r}.`;
  const neg = NEG + ', nsfw, nude, naked, nipples, underwear, swimsuit, text, scenery, background, cropped, extra panels, grid' + (j.g === 'm' ? ', 1girl, female' : '');
  /* 三格圖一律用 Anima：WAI（SDXL）看不懂「三格並排、左中右各一個動作」，12-17 實測畫成 6 個一樣的小人、沒有分隔線 */
  return anima(pos, neg, 1536, 640, seed);
}
async function submit(env, j) {
  const seed = Math.floor(Math.random() * 1e9); j.ids = {};
  for (const k of j.want) {
    const r = await gw(env, '/prompt', { method: 'POST', body: JSON.stringify({ prompt: prompt(j, k, seed) }) });
    if (!r.ok) throw new Error('submit ' + r.status);
    j.ids[k] = (await r.json()).prompt_id;
  }
  delete j.want;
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
      const model = b.model === 'anima' ? 'anima' : 'wai';   /* 預設 WAI（她 12-17 定） */
      let j;
      if (b.job) {   /* 用上一次的標籤再畫：重畫立繪、畫整套 Q 版、重畫某一組 */
        const o = await unsign(env, b.job); if (!o) return json({ ok: false, err: 'job', why: '這次的畫已經過期了，從頭再畫一次吧' }, 400);
        const want = b.step === 'set' ? ['A', 'B', 'C'] : ['hero', 'A', 'B', 'C'].includes(b.step) ? [b.step] : null;
        if (!want) return json({ ok: false, err: 'bad' }, 400);
        if (await over(req, 'img', want.length)) return json({ ok: false, err: 'limit', why: '今天畫太多次了，明天再來吧' });
        j = { g: o.g, adult: o.adult, look: o.look, outfit: o.outfit, body: o.body, face: o.face, zh: o.zh, model, want, t: Date.now() };
      } else {
        const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 300); if (!text) return json({ ok: false, why: '先寫一點描述吧' });
        const g = b.g === 'm' ? 'm' : 'f', adult = b.adult === true;
        if ((await over(req, 'txt')) || (await over(req, 'img'))) return json({ ok: false, err: 'limit', why: '今天畫太多次了，明天再來吧' });
        const t = await toTags(env, text, g, adult); if (!t.ok) return json(t);
        j = { g, adult, look: t.look, outfit: t.outfit, body: t.body, face: t.face, zh: t.zh, model, want: ['hero'], t: Date.now() };
      }
      const up = await comfyUp(env);
      if (up === null) return json({ ok: false, err: 'pc', why: '畫師休息中（電腦沒開），外觀先維持原樣' });
      if (!up) { await gw(env, '/_ctl/start/comfy', { method: 'POST' }).catch(() => {}); return json({ ok: true, state: 'waking', job: await sign(env, j), zh: j.zh }); }
      await submit(env, j);
      return json({ ok: true, state: 'drawing', job: await sign(env, j), zh: j.zh });
    }
    const j = await unsign(env, u.searchParams.get('job')); if (!j) return json({ ok: false, err: 'job', why: '這次的畫已經過期了，再畫一次吧' }, 400);
    if (u.pathname.endsWith('/img')) {
      const k = u.searchParams.get('k'), v = j.ids && j.ids[k] && await outOf(env, j.ids[k]);
      if (!v) return json({ ok: false }, 404);
      const r = await gw(env, v); return new Response(r.body, { status: r.status, headers: { 'content-type': 'image/png', 'cache-control': 'no-store' } });
    }
    if (!j.ids) {   /* 剛叫電腦開 ComfyUI：開好了就送圖 */
      const up = await comfyUp(env); if (up === null) return json({ ok: false, err: 'pc', why: '畫師休息中（電腦沒開）' });
      if (!up) return json({ ok: true, state: 'waking', job: u.searchParams.get('job') });
      await submit(env, j); return json({ ok: true, state: 'drawing', job: await sign(env, j) });
    }
    const outs = await Promise.all(Object.values(j.ids).map((id) => outOf(env, id)));
    return json({ ok: true, state: outs.every(Boolean) ? 'done' : 'drawing', job: u.searchParams.get('job'), keys: Object.keys(j.ids) });
  } catch (e) {
    const s = String(e);
    return json({ ok: false, err: /4006|neuron|quota/i.test(s) ? 'quota' : 'pc', why: /4006|neuron|quota/i.test(s) ? '今天的免費 AI 額度用完了，明天再來' : '畫師那邊連不上，等一下再試' });
  }
}

/* 自訂外觀「當場畫」（她 12-17：跟舊版一樣，裁縫台打字 → AI 轉提示詞 → 她電腦 ComfyUI 畫立繪＋Q 版；測試和正式都開）。
   embed-deploy.mjs 把這段貼進 worker.js。需要的 Worker 機密（只放 Cloudflare，不寫進任何檔案）：
     GW_URL＝她電腦閘道的對外網址、GW_HEADER＝閘道收通行碼的 header 名稱、GW_TOKEN＝遊戲專用通行碼（閘道只准畫圖用的路徑）。
   流程（她 12-17 定）：先畫立繪、可以重畫 → 確定後用同一份提示分 3 次、每次 3 格畫 9 個 Q 版姿勢 → 每一組可以單獨重畫。
     POST /api/draw {text, g, model} → AI 轉標籤（擋掉不行的）→ 畫立繪 → 回 job（簽名，瀏覽器改不了內容）
     POST /api/draw {job, step:'hero'|'set'|'A'|'B'|'C', model} → 用 job 裡的標籤重畫立繪／畫整套 Q 版／重畫其中一組
     GET /api/draw?job=… → 還在畫／畫好了；GET /api/draw/img?job=…&k=hero|A|B|C → 圖（A、B、C 各是一張橫的三格圖）。
   模型：一律 anima（她電腦的 oneobsession_anima_v5，12 步 CFG 1）；12-18 她拿掉 WAI（又慢又不照描述畫），wai() 留著沒用到。
   底線（她的規則）：不畫未成年或幼態、不畫強迫、不畫真人；Q 版一律穿衣服。
   尺度（她 12-18 定，成人模式拿掉）：立繪、畫這一幕一律「可以性感，但不露點」——要裸就用頭髮、布料、蒸氣、手、棉被自然遮住；不畫乳頭、性器、性行為。 */
const DRAW_MODEL = '@cf/google/gemma-4-26b-a4b-it';
const TXT_LIMIT = 40, IMG_LIMIT = 60, ALL_LIMIT = 400;   /* 每個 IP 每天：AI 轉提示 40 次（裁縫台＋畫這一幕共用；Gemma 一次約 5 點，免費額度夠）、畫 60 張；全部玩家每天 400 張（免得別人一直用她的顯卡） */
/* 側面（走路、釣魚）一律畫朝左：Anima 寫朝右也幾乎都畫朝左（12-18 實測 16 張全朝左），遊戲裡 S.me.face 沒寫＝朝左會自己翻。
   9 個 Q 版姿勢分 3 組，每組畫成一張橫的三格圖（她 12-17 的點子：分 3 次比一次 9 格準） */
const STRIPS = { A: ['walk', 'show', 'crouch'], B: ['hoe', 'water', 'net'], C: ['fish', 'fish_up', 'fish_down'] };
const PANEL = {
  walk: 'walking to the left, side view, facing left', show: 'standing facing viewer, both arms raised high above the head, cheering', crouch: 'small chibi squatting down, reaching to the ground with both hands',
  hoe: 'raising a small farming hoe (wooden handle, one flat iron blade) over the head with both hands, about to strike the ground', water: 'holding a watering can with both hands, tilted, water pouring onto the ground', net: 'swinging a small butterfly net on a long pole with both hands',
  fish: 'standing on both feet, side view facing left, holding a long thin bamboo fishing rod with both hands, rod pointing forward and up, a thin fishing line hanging from the tip', fish_up: 'back view, seen from behind, holding a thin bamboo fishing rod pointing away from viewer', fish_down: 'standing on both feet, front view facing viewer, holding a long thin bamboo fishing rod with both hands in front of the body, the long rod clearly visible pointing up to one side, a thin fishing line hanging from the tip'
};
const BAN = /\b(child|children|kid|kids|loli|lolita|shota|toddler|baby|infant|minor|underage|young girl|little girl|little boy|young boy|teen|teenage|preteen|elementary|middle school|school ?girl|school ?boy|childlike|petite|flat chest|aged down|real person|photorealistic|photo|celebrity|rape|forced|non-?consensual|bondage|restrained|unconscious|sleeping sex|drugged|blood|gore)\b/i;
const NSFW = /\b(nsfw|nude|naked|nipples?|pussy|penis|sex|cum|topless|bottomless|lingerie|underwear|panties|bra)\b/i;
/* 露點／性行為的標籤：AI 轉出來的標籤裡有就刪掉，負面詞也放（Anima 8 步 CFG 1 負面詞不太管用，所以正面另外寫遮掩） */
const EXPLICIT = /\b(nipples?|areolae?|pussy|vagina|penis|genitals?|testicles|anus|cum|sex|sex act|vaginal|anal|oral|fellatio|paizuri|cunnilingus|masturbation|erection|pubic hair|cameltoe|nsfw|explicit|uncensored)\b/i;
const NO_SHOW = ', nipples, areolae, pussy, penis, genitals, sex, cum, explicit, uncensored';
const COVER = 'convenient censoring, hair censor, steam censor, strategically placed fabric';
/* 顏色字：髮色、眼睛、每件衣服都要有一個（沒有的話 Q 版各張會畫成不同顏色） */
const COLOR = '(?:black|white|red|blue|green|pink|purple|yellow|orange|brown|grey|gray|silver|gold|golden|blonde?|navy|beige|cream|lavender|violet|crimson|scarlet|aqua|teal|cyan|amber|ivory|khaki|maroon|magenta|indigo|turquoise|platinum|tan|rose|peach|mint|emerald|jade|azure|sky|coral|burgundy|olive|ash|chestnut|auburn|copper|bronze|multicolored|two-tone|gradient|streaked|milk tea)';
const HAS_COLOR = new RegExp('\\b' + COLOR + '\\b', 'i');
function noColor(o) {
  const out = [], look = String(o.look || '');
  if (!new RegExp('\\b' + COLOR + '\\b[\\w -]*\\bhair\\b', 'i').test(look)) out.push('hair');
  if (!new RegExp('\\b' + COLOR + '\\b[\\w -]*\\beyes\\b', 'i').test(look)) out.push('eyes');
  const f = o.outfit && typeof o.outfit === 'object' ? o.outfit : null;
  if (f) for (const k of ['top', 'bottom', 'shoes']) { const v = String(f[k] || ''); if (v && !/^(none|empty|n\/a)$/i.test(v.trim()) && !HAS_COLOR.test(v) && !/\bsame\b/i.test(v) && !/\b(barefoot|nude|naked)\b/i.test(v)) out.push(k); }
  return out;
}
/* 玩家自己寫的顏色一定要出現在標籤裡（她 12-19：有寫的照用、沒寫的才讓 AI 挑，要確實分辨）。
   照格子比：「外觀」寫的顏色要在 look 裡，「衣服」「配件」寫的要在 outfit 裡；「補充」寫的在哪都算。漏了就回傳漏掉的顏色名 */
const ZH_COLOR = [['奶茶', 'light brown|beige|ash brown'], ['黑', 'black'], ['白', 'white|silver'], ['紅|赤|緋', 'red|crimson|scarlet|maroon|burgundy'], ['藍', 'blue|navy|azure|sky|indigo'], ['青', 'blue|green|cyan|teal|aqua|azure|jade'], ['綠|翠', 'green|emerald|jade|mint|olive'], ['粉', 'pink|rose|peach'], ['紫', 'purple|violet|lavender|indigo|magenta'], ['黃', 'yellow|gold|golden|blonde?'], ['金', 'gold|golden|blonde?|yellow'], ['銀', 'silver|white|grey|gray|platinum'], ['灰', 'grey|gray|silver|ash'], ['棕|褐|咖啡|栗', 'brown|chestnut|auburn|tan'], ['橙|橘', 'orange|peach|coral'], ['琥珀', 'amber'], ['米|杏', 'beige|cream|ivory']];
function lostColor(text, o) {
  const f = {}; for (const part of String(text).split('；')) { const i = part.indexOf('：'); if (i > 0) f[part.slice(0, i)] = part.slice(i + 1); }
  const look = String(o.look || ''), fit = o.outfit && typeof o.outfit === 'object' ? Object.values(o.outfit).join(', ') : String(o.outfit || '');
  const where = [[f['外觀'] || '', look, 'hair/eyes'], [(f['衣服'] || '') + (f['配件'] || ''), fit, 'outfit'], [(f['補充'] || '') + (Object.keys(f).length ? '' : text), look + ', ' + fit, 'look or outfit']];
  const out = [];
  for (const [zh, tags, what] of where) for (const [z, en] of ZH_COLOR) {
    if (!new RegExp(z).test(zh)) continue;
    if (z === '白' && /月白/.test(zh) && !/白(?!色?[髮衣裙鞋褲袍])/.test(zh.replace(/月白/g, ''))) { if (!/\b(white|pale blue|light blue|moon white)\b/i.test(tags)) out.push('月白 (pale moon-white) in ' + what); continue; }
    if (!new RegExp('\\b(' + en + ')\\b', 'i').test(tags)) out.push(z.split('|')[0] + ' (' + en.split('|')[0] + ') in ' + what);
  }
  /* 裁縫台色塊點的「X色頭髮／眼睛／上衣／裙子或褲子」要落在那一件上 */
  const part = { 頭髮: [look, /\bhair\b/i, 'hair'], 眼睛: [look, /\beyes\b/i, 'eyes'], 上衣: [String(o.outfit?.top || ''), /./, 'top'], 裙子或褲子: [String(o.outfit?.bottom || ''), /./, 'bottom'] };
  for (const m of String(text).matchAll(/([^\s、；：，,]{1,2}?)色(頭髮|眼睛|上衣|裙子或褲子)/g)) {
    const c = ZH_COLOR.find(([z]) => new RegExp('^(' + z + ')$').test(m[1])); if (!c) continue;
    const [tags, on, what] = part[m[2]], re = new RegExp('\\b(' + c[1] + ')\\b', 'i');
    if (!tags.split(',').some((t) => on.test(t) && re.test(t)) && !(m[2] === '裙子或褲子' && /\bsame\b/i.test(tags))) out.push(m[1] + ' (' + c[1].split('|')[0] + ') ' + what);
  }
  return out;
}
/* 漏掉的顏色程式補：照描述算一個固定的數挑（同一段描述永遠挑同一個）；衣服沒色先沿用身上已有的顏色 */
function fillColor(o, text) {
  let n = 0; for (const ch of String(text)) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  const at = (a, k) => a[(n >>> k) % a.length];
  const miss = noColor(o);
  if (miss.includes('hair')) o.look = at(['black', 'dark brown', 'brown', 'chestnut brown'], 0) + ' hair, ' + String(o.look || '');
  if (miss.includes('eyes')) o.look = String(o.look || '') + ', ' + at(['brown', 'amber', 'dark brown', 'black'], 3) + ' eyes';
  if (o.outfit && typeof o.outfit === 'object') {
    const have = Object.values(o.outfit).join(' ').match(HAS_COLOR)?.[0];
    const cloth = have || at(['white', 'light blue', 'pink', 'beige', 'navy blue'], 6);
    for (const k of ['top', 'bottom', 'shoes']) if (miss.includes(k)) o.outfit[k] = (k === 'shoes' ? at(['brown', 'black', 'white'], 9) : cloth) + ' ' + String(o.outfit[k] || '').trim();
  }
}
/* 立繪一律站著（12-19 她看到跪坐、坐著全身入鏡）：AI 轉出來的姿勢詞刪掉 */
const POSE = /\b(sitting|sits|seated|seiza|wariza|kneeling|kneel|squatting|squat|crouching|crouch|lying|lie down|on back|on stomach|on side|reclining|all fours|bent over|leaning( forward| back)?|spread legs|legs up|knees up|knees together|crossed legs|legs crossed|on one knee|on knees|full body|from below|from above|from side|from behind|dutch angle|pose|posing)\b/i;
const noPose = (tags) => tags.split(',').map((t) => t.trim()).filter((t) => t && !POSE.test(t)).join(', ');
const noExplicit = (tags) => tags.split(',').map((t) => t.trim()).filter((t) => t && !EXPLICIT.test(t)).join(', ');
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
/* 回傳 true＝開著、false＝電腦開著但 ComfyUI 沒開、null＝電腦沒開、'busy'＝沒開而且顯卡在忙別的（練 LoRA），不能去吵它 */
async function comfyUp(env) {
  try { const r = await gw(env, '/_ctl/status'); if (!r.ok) return null; const o = await r.json(); return o.comfy ? true : o.busy ? 'busy' : false; } catch { return null; }
}
const BUSY = { ok: false, err: 'busy', why: '畫師在忙別的工作（電腦的顯卡正在用），晚點再來' };
/* 叫電腦開 ComfyUI；閘道說在忙就回 false */
async function wake(env) {
  try { const r = await gw(env, '/_ctl/start/comfy', { method: 'POST' }); const o = await r.json().catch(() => ({})); return !(o && o.busy); } catch { return true; }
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
async function toTags(env, text, g) {
  const who = g === 'm' ? 'an adult man (20+)' : 'an adult woman (20+)';
  const sys = `You turn a player's Chinese description of their own game avatar into English Danbooru-style tags for an anime image model.
The avatar is ${who} living in an ancient Chinese farm town. Output ONLY JSON: {"ok":true,"look":"hair and eye tags","body":"build/figure tags (only if the player wrote any)","outfit":{"hair_ornament":"tags or empty","top":"color + garment tags","sash":"color + sash/belt tags","bottom":"color + skirt/trousers tags","shoes":"color + footwear tags","extra":"other accessories the player wrote, or empty"},"face":"expression tags","zh":"short Traditional Chinese summary"} or {"ok":false,"why":"reason in Traditional Chinese"}.
The description may come in labeled fields: 外觀 (hair, eyes) → look; 身材 → body; 衣服 and 配件 → outfit; 表情 → face; 補充 → put each detail where it fits. A field may be empty.
Rules:
- Follow the player's words as closely as possible: keep every item, color and detail they wrote, never drop or change them. Do not invent body-size words they did not write. Keep it under 45 tags total.
- "outfit" is shared by the portrait and the full-body chibi sprites. Fill top, sash, bottom and shoes every time, each with a color (a one-piece dress goes in "top" and "bottom" says "long skirt of the same dress"). Use what the player wrote; when a piece is missing, pick a plain fitting one in the player's colors. Do not add frills, extra layers, armor or jewelry they did not ask for.
- Write colors with plain color words an anime image model knows: translate fancy Chinese color names, e.g. 奶茶色 → light brown, 月白 → pale blue-white, 藕色 → pale pink, 杏色 → beige.
- The game is set in ancient China. Unless the player clearly asks for modern clothes (e.g. 現代, 西式, T恤, 牛仔褲), draw every garment as its ancient Chinese hanfu-style version: 短袖上衣 → short sleeve cross-collar hanfu top, 短裙 → short ruqun skirt, 短褲 → short loose hanfu trousers. 古著 means vintage-looking traditional clothing, not modern vintage fashion. Start "top" with "chinese clothes".
- If the player wrote a skin tone, put it in "look" (e.g. "tan skin"); if not, leave skin out.
- "look" always has a hair color tag (e.g. "black hair"), a hair style and an eye color tag (e.g. "brown eyes"). If the player did not write one, pick a fitting one; never write "unknown".
- Every piece in "outfit" (top, sash, bottom, shoes) starts with a color word (e.g. "white short sleeve shirt", "pink pleated skirt"). The chibi sprites are drawn separately from these words alone, so a piece without a color comes out a different color every time.
- No pose, posture or camera tags anywhere (no sitting, kneeling, lying, squatting, leaning): the game always draws the avatar standing.
- Refuse (ok:false) anything about children, minors, childlike or very young looks, school uniforms, real people or celebrities, non-consent or violence.
- Sexy is allowed (revealing outfits, lingerie, swimsuits). If the player asks for nudity, keep it nude but naturally covered (hair, cloth, steam, hands): put "nude" plus covering tags in "outfit". Never use tags that show nipples or genitals, and no sexual acts. Do not refuse for this: tone it down instead.
- Empty fields or a short/vague description (e.g. "黑色美女", "帥氣書生", "可愛"), NEVER refuse for being too short: fill in fitting hair, eye color and an ancient Chinese outfit that match its spirit (colors, mood), but still no body-size words.
- Only return ok:false for "not about appearance" when it has nothing to do with how a person looks.`;
  const ask = async (u) => {
    const r = await env.AI.run(DRAW_MODEL, { messages: [{ role: 'system', content: sys }, { role: 'user', content: u }], max_tokens: 450, temperature: 0.2, chat_template_kwargs: { enable_thinking: false } });
    const raw = String(r?.response ?? r?.choices?.[0]?.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '');
    const m = raw.match(/\{[\s\S]*\}/); if (!m) return null;
    try { return JSON.parse(m[0]); } catch { return null; }
  };
  let o = await ask(text);
  /* 12-19 她回報 Q 版三排三種髮色三種衣服：AI 轉出來只有「長捲髮、短袖上衣、短裙」沒有顏色，每張 Q 版就各配各的。漏了顏色就叫它補 */
  const miss = o && o.ok ? [...noColor(o), ...lostColor(text, o)] : [];
  if (miss.length) o = (await ask(text + '\n\n(Your last answer had no color for: ' + miss.join(', ') + '. Give every one of them a color: use the color the player wrote, or pick one that fits if they wrote none.)')) || o;
  /* 重轉還是漏（12-19 正式版實測：Gemma 重問一次仍只給「long hair」沒髮色）→ 程式自己補一個顏色，至少立繪和 Q 版是同一份 */
  if (o && o.ok) fillColor(o, text);
  /* 古裝感（她 12-19：「不夠古裝感」，古著風短袖短裙被畫成現代襯衫百褶裙）：沒寫現代衣服就一定帶 chinese clothes */
  if (o && o.ok && o.outfit && typeof o.outfit === 'object' && !/\b(chinese|hanfu|ruqun|china dress|qipao|cheongsam|kimono|modern|t-shirt|jeans|hoodie|suit)\b/i.test(Object.values(o.outfit).join(' ')) && !/現代|西式|T恤|牛仔/.test(text)) o.outfit.top = 'chinese clothes, ' + String(o.outfit.top || '');
  /* 膚色（她 12-19：「要膚白吧」，沒寫時畫師常畫成小麥色）：玩家沒寫膚色就固定白皙，立繪和 Q 版同一份 */
  if (o && o.ok && !/\b(skin|tan|tanned|dark-skinned)\b/i.test(String(o.look || '') + ' ' + String(o.body || ''))) o.look = String(o.look || '') + ', fair skin';
  /* 太短（例如只寫「可愛」）AI 有時還是拒絕（12-18 測試版實測）：再問一次，請它自己搭一套；違反底線的照樣會被拒 */
  if (!o || !o.ok) o = (await ask('The player only wrote the following. It is too short, so design a complete fitting look from its mood yourself (still follow every safety rule):\n' + text)) || o;
  if (!o) return { ok: false, why: '看不懂描述，換個說法試試' };
  if (!o.ok) return { ok: false, why: String(o.why || '這個沒辦法畫').slice(0, 60) };
  const clean = (s) => String(s || '').replace(/[^a-zA-Z0-9 ,:()._'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);
  const fit = o.outfit && typeof o.outfit === 'object' ? ['hair_ornament', 'top', 'sash', 'bottom', 'shoes', 'extra'].map((k) => o.outfit[k]).filter((v) => v && !/^(none|empty|n\/a)$/i.test(String(v).trim())).join(', ') : o.outfit;   /* 分格回傳，一格一格接起來（12-18：只寫一句時 AI 常只回「hanfu」，Q 版就沒細節可照） */
  const look = clean(o.look).replace(/,?\s*[a-z ]*unknown/gi, ''), outfit = clean(fit).replace(/\bgauze\b/gi, 'sheer fabric'),   /* gauze 在繪圖模型裡是「紗布繃帶」，會畫成貼繃帶 */
    body = clean(o.body).slice(0, 120), face = clean(o.face).slice(0, 80);
  if (BAN.test(look + ' ' + outfit + ' ' + body + ' ' + face)) return { ok: false, why: '這個描述沒辦法畫（不畫未成年、幼態、真人或強迫的內容）' };
  return { ok: true, look: noPose(noExplicit(look)), outfit: noPose(noExplicit(outfit)), body: noPose(noExplicit(body)), face: noPose(noExplicit(face)), zh: String(o.zh || '').slice(0, 40) };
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
/* Anima（2B，Qwen3 0.6B 文字編碼、Qwen-Image VAE）：比較聽描述，衣服顏色照打的畫。
   oneobsession_anima_v5 本身是 Turbo 版：CFG 1；她 12-18 先定 8 步（原本 30 步 CFG 4.5 太慢），同天改成立繪、Q 版、畫這一幕全部 12 步。 */
function anima(pos, neg, w, h, seed) {
  return {
    1: { class_type: 'UNETLoader', inputs: { unet_name: 'oneobsession_anima_v5.safetensors', weight_dtype: 'default' } },
    2: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_3_06b_base.safetensors', type: 'stable_diffusion' } },
    4: { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
    5: { class_type: 'EmptyLatentImage', inputs: { width: w, height: h, batch_size: 1 } },
    6: { class_type: 'CLIPTextEncode', inputs: { text: pos, clip: ['2', 0] } },
    7: { class_type: 'CLIPTextEncode', inputs: { text: neg, clip: ['2', 0] } },
    3: { class_type: 'KSampler', inputs: { seed, steps: 12, cfg: 1, sampler_name: 'er_sde', scheduler: 'simple', denoise: 1, model: ['1', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } },
    8: { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 0] } },
    9: { class_type: 'SaveImage', inputs: { filename_prefix: 'game_avatar', images: ['8', 0] } }
  };
}

/* 「📷 畫這一幕」（她 12-17 要做回來）：把現在的對話＋在場的人交給 AI 轉成畫面，再交給她電腦畫。
   一律用 Anima（12-18 她拿掉 WAI）。外觀照人設正本（CAST，身材詞照她的表）。 */
const CAST = {"cuiwei": ["f", "dark brown hair, gradient hair, yellow-green hair tips, high ponytail, green eyes, medium breasts", "chinese clothes, green and white hanfu, short sleeves, leather bracer, green hair ribbon, quiver on back"], "carpenter": ["f", "grey hair, high bun, (grey eyes:1.2), small breasts", "chinese clothes, dark blue hanfu, short sleeves, pink apron, hair stick"], "tavern": ["f", "lavender hair, long hair, wavy hair, half updo, purple eyes, medium breasts", "chinese clothes, red hanfu, black outer robe, off shoulder, bare shoulders, gold hairpin, earrings"], "casino": ["f", "silver hair, very long hair, double bun, yellow eyes, large breasts", "chinese clothes, black china dress, black dress, mandarin collar, chinese knot buttons, gold dragon embroidery, wide sleeves, yellow hair ribbons"], "meier": ["f", "pink hair, very long hair, one side up, yellow eyes, medium breasts", "dancer, pink crop top, bare shoulders, midriff, navel, see-through sleeves, gold armlet, gold bracelet, hair bell, gold choker"], "lengyue": ["f", "(royal blue hair:1.2), dark blue hair, very long hair, straight hair, double bun, light purple eyes, small breasts", "chinese clothes, black china dress, black dress, mandarin collar, silver trim, see-through grey sleeves, crescent moon hair ornament"], "qianmom": ["f", "black hair, very long hair, single hair bun, amber eyes, mole under eye, large breasts", "chinese clothes, red hanfu, gold embroidery, wide sleeves, white fur shawl, gold hairpin"], "qiandau": ["f", "black hair, double bun, blunt bangs, orange eyes, small breasts", "chinese clothes, pink hanfu jacket, open clothes, gold embroidery, white inner dress, yellow shawl, yellow hair ribbons, flower hair ornament"], "doctor": ["f", "black hair, streaked hair, white streak, two-tone hair, very long hair, straight hair, blunt bangs, grey eyes, huge breasts", "chinese clothes, white hanfu, black collar, black trim, black sash, wide sleeves, silver hairpin"], "smith": ["f", "dark brown hair, low ponytail, orange eyes, small breasts", "chinese clothes, olive green shirt, rolled up sleeves, leather apron, brown belt, red headscarf"], "hongling": ["m", "handsome, masculine face, adam's apple, broad shoulders, young man, red hair in a long high ponytail, high ponytail, orange eyes, thick eyebrows", "chinese clothes, red hanfu, crossed collar, red sash, gold shoulder armor"], "seed": ["m", "handsome, bishounen, young man, blonde hair, short hair, small low ponytail, amber eyes", "chinese clothes, light green hanfu, wide sleeves, white apron"], "xue": ["m", "handsome, bishounen, young man, scholar, silver hair, long hair, half updo, blue eyes", "chinese clothes, white hanfu, light blue trim, silver embroidery, silver sash"], "mayor": ["m", "handsome, masculine face, adam's apple, broad shoulders, young man, dark green hair, short hair, topknot, small guan hair crown, amber eyes", "chinese clothes, dark green official robe, wide sleeves, white collar"], "ranch": ["m", "handsome, masculine face, adam's apple, broad shoulders, young man, orange hair, short spiky hair, amber eyes", "chinese clothes, brown vest over white hanfu, floral embroidery on vest, rolled up sleeves, blue sash, blue bandana"], "xiangning": ["m", "handsome, bishounen, young man, light aqua hair, pastel blue hair, long hair, low ponytail, red eyes", "chinese clothes, crimson hanfu, white inner robe, gold hairpin"], "xiaotao": ["m", "handsome, bishounen, young man, light orange hair, short messy hair, brown eyes", "chinese clothes, light brown servant hanfu, white apron"], "madam": ["m", "handsome, bishounen, man, white hair, very long hair, straight hair, red eyes, narrow eyes", "red and black hanfu, black outer robe, open robe, red inner robe, gold embroidery"], "black": ["m", "handsome, bishounen, young man, dark purple hair, short hair, bangs, purple eyes", "dark purple cloak, chinese clothes, black hanfu, hood up"], "scar": ["m", "handsome, masculine face, adam's apple, broad shoulders, man, dark red hair, medium hair, short ponytail, messy hair, yellow eyes, stubble, muscular arms", "chinese clothes, black hanfu, crossed collar, short sleeves, torn sleeves, black sash, red neckerchief, bandaged forearms"]};
const LOOK_TAGS = {"player": ["f", "black hair, bob cut, short hair, blunt bangs, brown eyes", "light blue hanfu, white sash, long flowing sleeves"], "look_b": ["f", "brown hair, long hair, twin braids, green eyes, hair flower", "light green hanfu, white sash, green trim, jade necklace"], "look_c": ["f", "silver hair, very long hair, light blue hair ribbon, blue eyes", "light blue and white hanfu, white skirt, blue sash"], "look_d": ["f", "brown hair, long hair, high ponytail, red hair tie, orange eyes", "red short hanfu, black sash, brown trousers"], "look_e": ["f", "pink hair, very long hair, double bun, hair flowers, pink eyes", "peach pink hanfu, pink skirt, wide sleeves"], "look_f": ["f", "black hair, very long hair, half updo, gold hairpin, purple eyes", "lavender and purple hanfu, purple sash, wide sleeves"], "male_m1": ["m", "black hair, short messy hair, dark eyes, tan skin, muscular, broad shoulders", "brown short sleeve tunic, white sash"], "male_m2": ["m", "dark brown hair, short hair, brown eyes, chubby", "grey hanfu, white sash"], "male_m3": ["m", "dark brown hair, short hair, bangs, slim", "light blue short hanfu, orange sash"]};   /* 內建 9 套外形：當初沒留提示詞，12-17 照現有立繪和 Q 版看圖寫的 */
async function toScene(env, sc) {
  const sheet = Object.entries(sc.people).map(([id, p]) => `${id} (${p.name}, ${p.g === 'm' ? 'man' : 'woman'})`).join('; ');
  const lines = sc.lines.map((l) => (l.who === 'narr' ? '' : (sc.people[l.who]?.name || l.who) + ': ') + l.t).join('\n');
  const sys = `You turn a scene from a Chinese farm-life game into an illustration plan for an anime image model. Everyone in the game is an adult (20+).
People available (id, name, gender): ${sheet}. "me" is the player character.
Place: ${sc.place}. Time: ${sc.time}.
Output ONLY JSON: {"ok":true,"who":["ids in the picture, 1 to 3, most important first"],"action":"English Danbooru-style tags for what is happening: poses, interaction, expressions, camera","place":"background tags","dress":{"<id>":"default" or clothing-state tags such as nude, open clothes},"zh":"one short Traditional Chinese caption"} or {"ok":false,"why":"reason in Traditional Chinese"}.
Rules:
- Pick the people the scene is about: always include everyone who speaks, including "me". Do not describe hair or eye colors (they are added later). In "action" never use ids or names; say "the man", "the woman", "the two".
- The player's request (if any) is the most important: follow it. If it asks for nudity, set dress of those people to nude (or the undress state asked) and keep them naturally covered (hair, sheets, steam, towels, hands).
- Refuse (ok:false) children, minors, childlike looks, real people, non-consent or violence.
- Sexy and romantic is allowed (embracing, kissing, lying together, bathing, revealing clothes, nude but covered). Never show nipples or genitals and never depict sexual acts: if asked for sex, draw a suggestive, covered moment instead (e.g. embracing under the sheets). Do not refuse for this: tone it down instead.`;
  const r = await env.AI.run(DRAW_MODEL, { messages: [{ role: 'system', content: sys }, { role: 'user', content: 'Dialogue:\n' + (lines || '(no dialogue)') + (sc.wish ? '\n\nPlayer\'s request for the picture: ' + sc.wish : '') }], max_tokens: 400, temperature: 0.3, chat_template_kwargs: { enable_thinking: false } });
  const raw = String(r?.response ?? r?.choices?.[0]?.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '');
  const m = raw.match(/\{[\s\S]*\}/); if (!m) return { ok: false, why: '看不懂這一幕，換一段再試' };
  let o; try { o = JSON.parse(m[0]); } catch { return { ok: false, why: '看不懂這一幕，換一段再試' }; }
  if (!o.ok) return { ok: false, why: String(o.why || '這一幕沒辦法畫').slice(0, 60) };
  const clean = (t) => String(t || '').replace(/[^a-zA-Z0-9 ,:()._'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
  /* 說話的人一定要在畫面裡（AI 有時會漏掉主角，12-17 實測男主角＋白芷只畫了白芷） */
  const spoke = [...new Set(sc.lines.map((l) => l.who).filter((id) => sc.people[id]))];
  const who = [...new Set([...(Array.isArray(o.who) ? o.who : []).map(String).filter((id) => sc.people[id]), ...spoke])].slice(0, 3);
  if (!who.length) who.push(Object.keys(sc.people)[0]);
  /* 玩家明寫要色色、裸：AI 偶爾只畫成穿著衣服親吻（12-17 實測），這種直接脫掉（之後一律加自然遮掩） */
  const strip = /色色|裸|脫|做愛|上床|歡愛|雲雨|交合|nude|naked|sex/i.test(sc.wish || '');
  const dress = {}; for (const id of who) { const d = clean(o.dress?.[id]); dress[id] = d && d !== 'default' ? noExplicit(d.replace(/\bgauze\b/gi, 'sheer fabric')) : strip ? 'nude' : ''; }
  const ids = new RegExp('\\b(' + Object.keys(sc.people).join('|') + ')\\b', 'g');
  const action = noExplicit(clean(o.action)).replace(ids, (id) => (sc.people[id].g === 'm' ? 'the man' : 'the woman')), place = clean(o.place), all = action + ' ' + Object.values(dress).join(' ');
  if (BAN.test(all)) return { ok: false, why: '這一幕沒辦法畫（不畫未成年、幼態、真人或強迫的內容）' };
  return { ok: true, who, action, place, dress, zh: String(o.zh || '').slice(0, 40) };
}
function scenePrompt(j, seed) {
  const ps = j.who.map((id) => { const p = j.people[id]; return { ...p, wear: j.dress[id] || p.outfit }; });
  const bare = /\b(nude|naked|topless|bottomless)\b/.test(j.action + ' ' + Object.values(j.dress).join(' '));
  const neg = NEG.replace(', multiple views', '') + NO_SHOW;
  const cover = bare ? ', ' + COVER : '';
  const nf = ps.filter((p) => p.g === 'f').length, nm = ps.length - nf;
  const count = [nf ? (nf > 1 ? nf + 'girls' : '1girl') : '', nm ? (nm > 1 ? nm + 'boys' : '1boy') : ''].filter(Boolean).join(', ');
  if (ps.length === 1) {
    const p = ps[0], pos = `masterpiece, best quality, amazing quality, ${count}, solo, ${p.look}, ${p.body ? p.body + ', ' : ''}${p.wear}, ${j.action}${cover}, ${j.place}`;
    return (j.model === 'anima' ? anima : wai)(pos, neg, 1216, 832, seed);
  }
  const side = ps.length === 2 ? ['on the left', 'on the right'] : ['on the left', 'in the middle', 'on the right'];
  const desc = ps.map((p, i) => `the ${p.g === 'm' ? 'man' : 'woman'} ${side[i]} has ${p.look}${p.body ? ', ' + p.body : ''}, wearing ${p.wear}`).join('; ');
  const pos = `masterpiece, best quality, ${count}, ${j.action}${cover}. ${desc}. ${j.place}, anime coloring, bright vivid colors`;
  return anima(pos, neg, 1216, 832, seed);
}
function prompt(j, k, seed) {
  if (k === 'scene') return scenePrompt(j, seed);
  const one = j.g === 'm' ? '1boy, male focus' : '1girl', wf = j.model === 'wai' ? wai : anima;
  if (k === 'hero') {
    const pos = `masterpiece, best quality, amazing quality, ${one}, solo, standing straight, upright posture, arms at sides, front view, facing viewer, cowboy shot, looking at viewer, ${j.look}, ${j.body ? j.body + ', ' : ''}${j.outfit}${j.face ? ', ' + j.face : ''}, (simple white background:1.2)`;   /* 固定詞只留畫質、取景、站姿、白底（她 12-17：不要多設提示影響玩家寫的；12-19 她看到跪坐全身，加站姿） */
    /* 寫了裸：可以，但自然遮住（她 12-18：可以色、不露點） */
    const bare = /\b(nude|naked|topless|bottomless)\b/.test(j.outfit);
    const neg = NEG + NO_SHOW + (j.g === 'm' ? ', 1girl, female' : '');
    return wf(bare ? pos.replace(', (simple white background', ', ' + COVER + ', (simple white background') : pos, neg, 832, 1216, seed);
  }
  return chibiChain(j, [k], seed);
}
/* Q 版：不論模式一律穿衣服；三格一張，共 3 張（A 走路歡呼蹲下、B 鋤地澆水捕蟲、C 三種釣魚）。
   12-19 她：分 3 張畫會變 3 個不同人 → 改成同一個流程裡「接著畫」：先畫 A，B、C 各自把 A 貼在上面、只畫下面那一排，
   畫師看得到 A 的樣子就會照著畫同一個人（實測 3 組都同一人、動作也對；9 格一張畫同一人但動作常放錯格、分區提示畫質變差，都不用）。
   A 用 j.sa 這個固定種子，重畫 B 或 C 時 A 會畫出一模一樣的，所以單張重畫也還是同一個人。
   存圖節點：A＝14、B＝27、C＝37（outOf 照 NODE 找）。Anima 8 步 CFG 1 時負面詞不起作用，要的東西都寫在正面 */
function chibiChain(j, keys, seed) {
  const one = j.g === 'm' ? '1boy, male focus' : '1girl';
  const clothes = j.outfit.split(',').filter((t) => !NSFW.test(t)).join(',') || 'chinese clothes, hanfu';
  const head = (rows) => `masterpiece, best quality, character sheet, ${rows} of three panels separated by thin black lines, the exact same chibi character in every panel (same hairstyle, same hair color, same bangs, same outfit, same shoes), super deformed chibi, 2.5 heads tall, big head, short stubby limbs, cute chibi proportions in every panel, ${one}, ${j.look}, ${clothes}, fully clothed, wearing shoes, plain white background, full body, whole body visible, nothing cut off, exactly three panels in each row, no numbers, no text.`;
  const row = (k) => STRIPS[k].map((p, i) => ['Left', 'Middle', 'Right'][i] + ' panel: ' + PANEL[p] + '.').join(' ');
  const neg = NEG + ', nsfw, nude, naked, nipples, underwear, swimsuit, text, scenery, background, cropped' + (j.g === 'm' ? ', 1girl, female' : '');
  const W = 1536, H = 640, sa = keys.includes('A') ? seed : (j.sa ?? seed); j.sa = sa;
  const ks = (pos, lat, sd) => ({ class_type: 'KSampler', inputs: { seed: sd, steps: 12, cfg: 1, sampler_name: 'er_sde', scheduler: 'simple', denoise: 1, model: ['1', 0], positive: pos, negative: ['7', 0], latent_image: lat } });
  const wf = {
    1: { class_type: 'UNETLoader', inputs: { unet_name: 'oneobsession_anima_v5.safetensors', weight_dtype: 'default' } },
    2: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_3_06b_base.safetensors', type: 'stable_diffusion' } },
    4: { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
    7: { class_type: 'CLIPTextEncode', inputs: { text: neg, clip: ['2', 0] } },
    10: { class_type: 'EmptyLatentImage', inputs: { width: W, height: H, batch_size: 1 } },
    11: { class_type: 'CLIPTextEncode', inputs: { text: head('one row') + ' ' + row('A'), clip: ['2', 0] } },
    12: ks(['11', 0], ['10', 0], sa),
    13: { class_type: 'VAEDecode', inputs: { samples: ['12', 0], vae: ['4', 0] } },
    14: { class_type: 'SaveImage', inputs: { filename_prefix: 'game_chibi', images: ['13', 0] } }
  };
  for (const [k, n] of [['B', 20], ['C', 30]]) {
    if (!keys.includes(k)) continue;
    wf[n] = { class_type: 'ImagePadForOutpaint', inputs: { image: ['13', 0], left: 0, top: 0, right: 0, bottom: H, feathering: 0 } };
    wf[n + 1] = { class_type: 'VAEEncode', inputs: { pixels: [String(n), 0], vae: ['4', 0] } };
    wf[n + 2] = { class_type: 'SetLatentNoiseMask', inputs: { samples: [String(n + 1), 0], mask: [String(n), 1] } };
    wf[n + 3] = { class_type: 'CLIPTextEncode', inputs: { text: head('two rows') + ' Top row: ' + row('A') + ' Bottom row: ' + row(k), clip: ['2', 0] } };
    wf[n + 4] = ks([String(n + 3), 0], [String(n + 2), 0], (seed + n) % 1e9);
    wf[n + 5] = { class_type: 'VAEDecode', inputs: { samples: [String(n + 4), 0], vae: ['4', 0] } };
    wf[n + 6] = { class_type: 'ImageCrop', inputs: { image: [String(n + 5), 0], width: W, height: H - 8, x: 0, y: H + 8 } };   /* 往下 8 像素再切：上一排的底線不要切進來（12-19 她看到第 2、3 排每格上緣一條黑線） */
    wf[n + 7] = { class_type: 'SaveImage', inputs: { filename_prefix: 'game_chibi', images: [String(n + 6), 0] } };
  }
  return wf;
}
const NODE = { hero: '9', scene: '9', A: '14', B: '27', C: '37' };
async function submit(env, j) {
  const seed = Math.floor(Math.random() * 1e9); j.ids = {};
  const strips = j.want.filter((k) => STRIPS[k]), rest = j.want.filter((k) => !STRIPS[k]);
  const send = async (wf) => { const r = await gw(env, '/prompt', { method: 'POST', body: JSON.stringify({ prompt: wf }) }); if (!r.ok) throw new Error('submit ' + r.status); return (await r.json()).prompt_id; };
  for (const k of rest) j.ids[k] = await send(prompt(j, k, seed));
  if (strips.length) { const id = await send(chibiChain(j, strips, seed)); for (const k of strips) j.ids[k] = id; }   /* Q 版三張在同一個流程裡接著畫 */
  delete j.want;
}
async function outOf(env, id, k) {
  const r = await gw(env, '/history/' + id); if (!r.ok) return null;
  const h = await r.json(), im = h?.[id]?.outputs?.[NODE[k] || '9']?.images?.[0];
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
      const model = 'anima';   /* 12-18 她：WAI 又慢又不照描述畫，拿掉；舊版頁面送 wai 也一律畫 Anima */
      let j;
      if (b.scene) {   /* 畫這一幕：AI 讀對話挑人和動作；外觀用人設表或玩家自己的 */
        const sc = b.scene, people = {};
        for (const id of (sc.cast || []).slice(0, 6)) if (CAST[id]) { const [g, look, outfit] = CAST[id]; people[id] = { name: String(sc.names?.[id] || id).slice(0, 8), g, look, outfit, body: '' }; }
        const me = sc.me || {}, base = LOOK_TAGS[me.lookId] || LOOK_TAGS.player, clean = (t) => String(t || '').replace(/[^a-zA-Z0-9 ,:()._'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
        people.me = { name: String(me.name || '主角').slice(0, 8), g: me.g === 'm' ? 'm' : 'f', look: clean(me.look) || base[1], outfit: clean(me.outfit) || base[2], body: clean(me.body) };
        const lines = (sc.lines || []).slice(-8).map((l) => ({ who: String(l.who || 'narr'), t: String(l.t || '').slice(0, 120) }));
        if ((await over(req, 'txt')) || (await over(req, 'img'))) return json({ ok: false, err: 'limit', why: '今天畫太多次了，明天再來吧' });
        const t = await toScene(env, { people, lines, place: String(sc.place || '').slice(0, 40), time: String(sc.time || '').slice(0, 40), wish: String(sc.wish || '').slice(0, 100) }); if (!t.ok) return json(t);
        const used = {}; for (const id of t.who) used[id] = people[id];
        j = { people: used, who: t.who, action: t.action, place: t.place, dress: t.dress, zh: t.zh, model, want: ['scene'], t: Date.now() };
      } else if (b.job) {   /* 用上一次的標籤再畫：重畫立繪、畫整套 Q 版、重畫某一組 */
        const o = await unsign(env, b.job); if (!o) return json({ ok: false, err: 'job', why: '這次的畫已經過期了，從頭再畫一次吧' }, 400);
        const want = b.step === 'set' ? ['A', 'B', 'C'] : ['hero', 'A', 'B', 'C', 'scene'].includes(b.step) ? [b.step] : null;
        if (!want) return json({ ok: false, err: 'bad' }, 400);
        if (await over(req, 'img', want.length)) return json({ ok: false, err: 'limit', why: '今天畫太多次了，明天再來吧' });
        j = { ...o, model, want, t: Date.now() }; delete j.ids;   /* 帶著上次的標籤（立繪、Q 版或這一幕）重畫 */
      } else {
        const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 600); if (!text) return json({ ok: false, why: '先寫一點描述吧' });
        const g = b.g === 'm' ? 'm' : 'f';
        if ((await over(req, 'txt')) || (await over(req, 'img'))) return json({ ok: false, err: 'limit', why: '今天畫太多次了，明天再來吧' });
        const t = await toTags(env, text, g); if (!t.ok) return json(t);
        j = { g, look: t.look, outfit: t.outfit, body: t.body, face: t.face, zh: t.zh, model, want: ['hero'], t: Date.now() };
      }
      const up = await comfyUp(env);
      if (up === null) return json({ ok: false, err: 'pc', why: '畫師休息中（電腦沒開），晚點再試' });
      if (up === 'busy') return json(BUSY);
      if (!up) { if (!(await wake(env))) return json(BUSY); return json({ ok: true, state: 'waking', job: await sign(env, j), zh: j.zh }); }
      await submit(env, j);
      return json({ ok: true, state: 'drawing', job: await sign(env, j), zh: j.zh });
    }
    const j = await unsign(env, u.searchParams.get('job')); if (!j) return json({ ok: false, err: 'job', why: '這次的畫已經過期了，再畫一次吧' }, 400);
    if (u.pathname.endsWith('/img')) {
      const k = u.searchParams.get('k'), v = j.ids && j.ids[k] && await outOf(env, j.ids[k], k);
      if (!v) return json({ ok: false }, 404);
      const r = await gw(env, v); return new Response(r.body, { status: r.status, headers: { 'content-type': 'image/png', 'cache-control': 'no-store' } });
    }
    if (!j.ids) {   /* 剛叫電腦開 ComfyUI：開好了就送圖 */
      const up = await comfyUp(env); if (up === null) return json({ ok: false, err: 'pc', why: '畫師休息中（電腦沒開）' });
      if (up === 'busy') return json(BUSY);
      if (!up) return json({ ok: true, state: 'waking', job: u.searchParams.get('job') });
      await submit(env, j); return json({ ok: true, state: 'drawing', job: await sign(env, j) });
    }
    const outs = await Promise.all(Object.entries(j.ids).map(([k, id]) => outOf(env, id, k)));
    return json({ ok: true, state: outs.every(Boolean) ? 'done' : 'drawing', job: u.searchParams.get('job'), keys: Object.keys(j.ids) });
  } catch (e) {
    const s = String(e);
    return json({ ok: false, err: /4006|neuron|quota/i.test(s) ? 'quota' : 'pc', why: /4006|neuron|quota/i.test(s) ? '今天的免費 AI 額度用完了，明天再來' : '畫師那邊連不上，等一下再試' });
  }
}

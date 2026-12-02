// ==================== 外部 API 共用層（OpenRouter 文字、RunPod 繪圖；NovelAI 舊程式留著備用） ====================
// API Key 只放在 GAS「專案設定 -> 指令碼屬性」，程式只用名稱讀取，絕不寫進程式或 repo：
//   OAPIKEY      ：OpenRouter
//   RPAPI        ：RunPod API Key；RPENDPOINT：RunPod Endpoint ID（生圖，2026-12-02 起）
//   NAI_API_KEY  ：NovelAI（已停用）（也接受 NAIKEY、NOVELAI_API_KEY、NAPIKEY；OpenRouter 也接受 OPENROUTER_API_KEY，和 FATE 相同）

const OPENROUTER_URL_ = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODEL_ = 'google/gemini-3.1-flash-lite';
const NAI_URL_ = 'https://image.novelai.net/ai/generate-image';
const NAI_MODEL_ = 'nai-diffusion-5-full';
/* 聊天圖、事件圖、主角立繪：2026-12-01 使用者決定正式遊玩預設 V5、設定可切回 V4.5（FarmServer.js farmSetModel_）；圖鑑卡固定 V4.5；Q 版、去背用 V5 */
const NAI_MODEL_V45_ = 'nai-diffusion-4-5-full';
const NAI_MODELS_ = [NAI_MODEL_, NAI_MODEL_V45_];
/* V5 額度防護：送出前查 NovelAI 剩餘使用量，估計剩不到這麼多張就不送（1% 約 17.3 張，使用者截圖 98% ≈ 1695 張） */
const NAI_USER_URL_ = 'https://image.novelai.net/user/data';
const NAI_MIN_IMAGES_ = 200;
const NAI_PER_PERCENT_ = 1695 / 98;

// NovelAI Opus 免費範圍：一次 1 張、像素量 ≤ 1024×1024、steps ≤ 28、不用底圖。超過會扣 Anlas。
const NAI_MAX_PIXELS_ = 1024 * 1024;
const NAI_MAX_STEPS_ = 28;
const NAI_DEFAULT_WIDTH_ = 832;
const NAI_DEFAULT_HEIGHT_ = 1216;
const NAI_LOCK_WAIT_MS_ = 25000;

// ---------- 金鑰 ----------

/* 和 FATE 一樣接受多個名稱：照順序找，第一個有值的就用 */
const KEY_NAMES_ = {
  openrouter: ['OAPIKEY', 'OPENROUTER_API_KEY'],
  runpod: ['RPAPI'],
  runpodEndpoint: ['RPENDPOINT'],
  novelai: ['NAI_API_KEY', 'NAIKEY', 'NOVELAI_API_KEY', 'NAPIKEY']
};
function getScriptKey_(names) {
  const list = Array.isArray(names) ? names : [names];
  const props = PropertiesService.getScriptProperties();
  for (let i = 0; i < list.length; i++) {
    const key = props.getProperty(list[i]);
    if (key && String(key).trim()) return String(key).trim();
  }
  throw new Error('找不到 ' + list.join(' 或 ') + '，請至 GAS「專案設定 -> 指令碼屬性」新增其中一個。');
}

function getOpenRouterKey_() { return getScriptKey_(KEY_NAMES_.openrouter); }
function getNovelAIKey_() { return getScriptKey_(KEY_NAMES_.novelai); }

// 在 GAS 編輯器手動執行：只檢查兩把金鑰有沒有設定（顯示找到的是哪個名稱），不呼叫任何 API、不花錢
function checkScriptProperties() {
  const props = PropertiesService.getScriptProperties();
  const result = {};
  Object.keys(KEY_NAMES_).forEach(function (k) {
    const found = KEY_NAMES_[k].filter(function (n) { const v = props.getProperty(n); return v && String(v).trim(); })[0];
    result[k] = found ? '已設定（' + found + '）' : '缺少（' + KEY_NAMES_[k].join(' / ') + ' 擇一）';
  });
  Logger.log(JSON.stringify(result));
  return result;
}

// ---------- JSON 容錯解析 ----------

// 模型偶爾多包 ```json 圍欄、前後多吐文字、或被截斷；盡量救回第一個完整的 JSON 物件
function parseJsonLoose_(text) {
  const t = String(text || '').trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/, '')
    .replace(/```\s*$/, '')
    .trim();
  try {
    return JSON.parse(t);
  } catch (e) {
    const s = t.indexOf('{');
    if (s < 0) throw e;
    let depth = 0, inStr = false, esc = false;
    for (let i = s; i < t.length; i++) {
      const ch = t[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          try { return JSON.parse(t.slice(s, i + 1)); } catch (e3) { break; }
        }
      }
    }
    const e2 = t.lastIndexOf('}');
    if (e2 > s) return JSON.parse(t.slice(s, e2 + 1));
    throw e;
  }
}

// ---------- OpenRouter ----------

// 單次呼叫，回傳模型輸出的文字。opts: { temperature, maxTokens, jsonMode, model }
function callOpenRouterOnce_(systemPrompt, userMessage, opts) {
  opts = opts || {};
  const payload = {
    model: opts.model || OPENROUTER_MODEL_,
    messages: [
      { role: 'system', content: String(systemPrompt || '') },
      { role: 'user', content: String(userMessage || '') }
    ],
    temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.8,
    max_tokens: opts.maxTokens || 2048
  };
  /* opts.schema：嚴格 JSON schema（{ name, strict, schema }），模型只能照格式與清單回答；沒有就用一般 JSON 模式 */
  if (opts.schema) payload.response_format = { type: 'json_schema', json_schema: opts.schema };
  else if (opts.jsonMode) payload.response_format = { type: 'json_object' };

  const response = UrlFetchApp.fetch(OPENROUTER_URL_, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + getOpenRouterKey_(),
      'HTTP-Referer': 'https://script.google.com',
      'X-Title': '3G GAS'
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  const code = response.getResponseCode();
  const body = response.getContentText();
  if (code !== 200) throw new Error('OpenRouter (' + code + '): ' + String(body).slice(0, 500));

  const json = JSON.parse(body);
  const content = json && json.choices && json.choices[0] && json.choices[0].message
    ? json.choices[0].message.content
    : '';
  if (!content) throw new Error('OpenRouter 回傳內容為空');
  return String(content).trim();
}

// 文字生成，失敗重試一次
function callOpenRouterText_(systemPrompt, userMessage, opts) {
  try {
    return callOpenRouterOnce_(systemPrompt, userMessage, opts);
  } catch (e) {
    Utilities.sleep(1500);
    return callOpenRouterOnce_(systemPrompt, userMessage, opts);
  }
}

// JSON 生成：容錯解析，HTTP 失敗或解析失敗都重試一次
function callOpenRouterJson_(systemPrompt, userMessage, opts) {
  const o = Object.assign({}, opts || {}, { jsonMode: true });
  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return parseJsonLoose_(callOpenRouterOnce_(systemPrompt, userMessage, o));
    } catch (e) {
      lastErr = e;
      if (attempt < 2) Utilities.sleep(1500);
    }
  }
  throw new Error('AI 回傳格式錯誤：' + (lastErr && lastErr.message ? lastErr.message : String(lastErr)));
}

// ---------- NovelAI V5 ----------

// 把尺寸壓在免費範圍內：64 的倍數、像素量 ≤ 1024×1024；超過就等比縮小，絕不放大
function clampNaiSize_(width, height) {
  let w = Math.round(Number(width) || NAI_DEFAULT_WIDTH_);
  let h = Math.round(Number(height) || NAI_DEFAULT_HEIGHT_);
  if (w < 64) w = 64;
  if (h < 64) h = 64;
  if (w * h > NAI_MAX_PIXELS_) {
    const r = Math.sqrt(NAI_MAX_PIXELS_ / (w * h));
    w = w * r;
    h = h * r;
  }
  w = Math.max(64, Math.floor(w / 64) * 64);
  h = Math.max(64, Math.floor(h / 64) * 64);
  return { width: w, height: h };
}

// 畫風預設組（同 FATE 的做法；之後可依 3G 的風格調整）
const ART_STYLE_PRESETS_ = {
  /* 2026-12-02 RunPod 實測：pastel colors／soft lighting 會讓整張圖變淡變粉、衣服顏色被洗掉，改成鮮豔上色＋官方立繪感 */
  'sweet': 'official art, game cg, anime coloring, vibrant colors, soft shading, shiny hair, glossy lips, blush, detailed eyes, bright, light particles, detailed background, clean lineart',
  'official': 'official art, game cg, detailed shading',
  'anime': 'anime screencap, cinematic lighting, depth of field, soft glow',
  'painterly': 'painterly, impasto, rich colors, high contrast, dramatic lighting',
  'flat': 'anime coloring, clean lineart, vibrant colors, cel shading',
  'manga': 'monochrome, greyscale, manga style, screentones, high contrast',
  'ink': 'ink wash painting, sumi-e, traditional chinese painting, brush strokes, muted colors, red accents, paper texture',
  // 華麗暗光（使用者 2026-11-29 提供參考圖：暗背景、強打光、光澤皮膚與頭髮、金色細節）
  'glam': 'sharp lineart, detailed lineart, dark atmosphere, deep shadows, glossy lips, dark background, dramatic lighting, rim lighting, cinematic lighting, high contrast, shiny skin, glossy, shiny hair, detailed shading, intricate details, gold accents, sparkle, light particles, bokeh, depth of field, sharp focus'
};
// V5 品質已經很穩，共用負面詞保持精簡（舊式一長串會讓畫面變灰、變保守）
const NAI_DEFAULT_UC_ = 'worst quality, bad quality, lowres, jpeg artifacts, watermark, signature, text, speech bubble, censored, mosaic censoring, bar censor';
const NAI_QUALITY_TAGS_ = 'very aesthetic, masterpiece, high complexity, no text';

// 3G 預設畫風：日系甜美（使用者 2026-11-28 選定）
const DEFAULT_ART_STYLE_ = 'sweet';

// 成人模式關閉時要從正面提示詞拿掉的標籤（和 FATE 一樣，負面詞擋不住「正面明寫」的情況）
const NUDE_TAG_RE_ = /^(nsfw|explicit|uncensored|nude|naked|completely nude|topless|bottomless|no clothes|no bra|no panties|nipples?|areolae?|bare breasts|breasts out|exposed breasts|nude female|pussy|vaginal?|genitals?|sex|cum|undressing|clothes removed|wardrobe malfunction|see-through nipples)$/i;

function stripNudeTags_(prompt) {
  return String(prompt || '').split(',')
    .map(function (t) { return t.trim(); })
    .filter(function (t) { return t && !NUDE_TAG_RE_.test(t); })
    .join(', ');
}

// 組出 NovelAI 請求內容。免費範圍的限制在這裡強制套用，呼叫端傳什麼都不會超過
// params: { prompt, characters: [{prompt, uc}], uc, artStyle, noStyle, autoQuality, adultMode, width, height, steps, seed, scale }
//   characters[].uc：角色專用負面詞（保持外觀一致，例如防止髮型、膚色跑掉），寫在角色資料裡
function buildNaiPayload_(params) {
  params = params || {};
  const model = NAI_MODELS_.indexOf(params.model) >= 0 ? params.model : NAI_MODEL_;
  const v45 = model === NAI_MODEL_V45_;
  const size = clampNaiSize_(params.width, params.height);
  const chars = (Array.isArray(params.characters) ? params.characters : [])
    .filter(function (c) { return c && String(c.prompt || '').trim(); })
    .map(function (c) { return params.adultMode === false ? { prompt: stripNudeTags_(String(c.prompt)), uc: c.uc, center: c.center } : c; });   /* 多人時每個人的描述也一樣拿掉裸露標籤 */

  let prompt = String(params.prompt || '').trim();
  if (params.adultMode === false) prompt = stripNudeTags_(prompt);   /* 成人模式關閉：先把裸露標籤從正面提示詞拿掉，負面詞再擋一次 */
  const styleTags = params.noStyle ? '' : (ART_STYLE_PRESETS_[params.artStyle] || ART_STYLE_PRESETS_[DEFAULT_ART_STYLE_]);
  if (styleTags) prompt = prompt ? prompt + ', ' + styleTags : styleTags;
  /* complexity 標籤只有 V5 認得，V4.5 拿掉 */
  const quality = v45 ? NAI_QUALITY_TAGS_.replace(/\s*\b(low|medium|high|ultra) complexity,?/g, '') : NAI_QUALITY_TAGS_;
  if (params.autoQuality !== false) prompt = prompt ? prompt + ', ' + quality : quality;

  /* 畫面裡的字（V5 支援中文、日文、英文）：Text: 一定要放在提示詞最後面，負面詞也不能再擋 text */
  const text = v45 ? '' : String(params.text || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 60);
  if (text) prompt = prompt + ', text, chinese text, Text: ' + text;
  const sfwUc = params.adultMode === false ? 'nsfw, nude, nipples, completely nude, topless' : '';
  let uc = [typeof params.ucBase === 'string' ? params.ucBase : NAI_DEFAULT_UC_, sfwUc, params.uc].filter(Boolean).join(', ');   /* ucBase：呼叫端自帶的基本負面（遊戲聊天圖用超精簡版） */
  if (text) uc = uc.split(/\s*,\s*/).filter(function (t) { return t !== 'text' && t !== 'signature'; }).join(', ');

  const seed = Number(params.seed) > 0 ? Math.floor(Number(params.seed)) : Math.floor(Math.random() * 4294967295);
  const steps = Math.min(Math.max(1, Math.floor(Number(params.steps) || NAI_MAX_STEPS_)), NAI_MAX_STEPS_);
  /* 每人都有座標（導演給的）才開 use_coords，原樣放進 centers；少一個就全部置中、關掉座標 */
  const coords = chars.length > 1 && chars.every(function (c) { return c && c.center && typeof c.center.x === 'number' && typeof c.center.y === 'number'; });
  const at = function (c) { return coords ? { x: c.center.x, y: c.center.y } : { x: 0.5, y: 0.5 }; };
  /* 官方說明：角色欄順序不要和座標位置衝突，所以有座標時依 x（同 x 再依 y）由左到右排好再送 */
  if (coords) chars.sort(function (a, b) { return a.center.x - b.center.x || a.center.y - b.center.y; });

  return {
    input: prompt,
    model: model,
    action: 'generate',
    parameters: {
      params_version: v45 ? 3 : 4,
      width: size.width,
      height: size.height,
      scale: Number(params.scale) || 5.0,
      sampler: 'k_euler_ancestral',
      steps: steps,
      n_samples: 1,
      ucPreset: 0,
      qualityToggle: false,
      autoSmea: false,
      dynamic_thresholding: false,
      controlnet_strength: 1,
      legacy: false,
      add_original_image: true,
      cfg_rescale: 0.25,
      noise_schedule: 'karras',
      legacy_v3_extend: false,
      skip_cfg_above_sigma: null,
      use_coords: coords,
      seed: seed,
      characterPrompts: chars.map(function (c) {
        return { prompt: c.prompt, uc: c.uc || '', center: at(c), enabled: true };
      }),
      v4_prompt: {
        caption: { base_caption: prompt, char_captions: chars.map(function (c) { return { char_caption: c.prompt, centers: [at(c)] }; }) },
        use_coords: coords,
        use_order: true
      },
      v4_negative_prompt: {
        caption: { base_caption: uc, char_captions: chars.map(function (c) { return { char_caption: c.uc || '', centers: [at(c)] }; }) },
        legacy_uc: false
      },
      negative_prompt: uc
    }
  };
}

// V5 剩餘額度：讀 user/data 的 subscription.usage（percent 免費＋purchasedPercent 額外），快取 5 分鐘
// 回傳 { ok, free, extra, images, anlas }；讀不到時 ok:false、images:-1（生圖端當作不足）
function naiQuotaInfo_(key) {
  const cache = CacheService.getScriptCache(), hit = cache.get('nai_quota_info');
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  let q = { ok: false, free: 0, extra: 0, images: -1, anlas: 0 };
  try {
    const res = UrlFetchApp.fetch(NAI_USER_URL_, { method: 'get', headers: { Authorization: 'Bearer ' + key }, muteHttpExceptions: true });
    if (res.getResponseCode() === 200) {
      const sub = (JSON.parse(res.getContentText()) || {}).subscription || {}, u = sub.usage, t = sub.trainingStepsLeft || {};
      const anlas = (Number(t.fixedTrainingStepsLeft) || 0) + (Number(t.purchasedTrainingSteps) || 0);
      if (u && u.isNegative) q = { ok: true, free: 0, extra: 0, images: 0, anlas: anlas };
      else if (u && (isFinite(Number(u.percent)) || isFinite(Number(u.purchasedPercent)))) {
        const free = Number(u.percent) || 0, extra = Number(u.purchasedPercent) || 0;
        q = { ok: true, free: free, extra: extra, images: Math.floor((free + extra) * NAI_PER_PERCENT_), anlas: anlas };
      }
    }
  } catch (e) {}
  cache.put('nai_quota_info', JSON.stringify(q), 300);
  return q;
}
function naiQuotaImages_(key) { return naiQuotaInfo_(key).images; }
function naiQuotaOk_(key) { return naiQuotaImages_(key) >= NAI_MIN_IMAGES_; }

// 生圖：回傳 { base64: 'data:image/png;base64,...', seed, width, height }
// NovelAI 同時只能生成一張，用鎖讓請求排隊。網頁以部署者身分執行，UserLock 實際上全體共用。
function generateNaiImage_(params) {
  const payload = buildNaiPayload_(params);
  const key = getNovelAIKey_();
  if (payload.model === NAI_MODEL_ && !naiQuotaOk_(key)) throw new Error('今天生圖額度不足');
  const lock = LockService.getUserLock();
  if (!lock.tryLock(NAI_LOCK_WAIT_MS_)) throw new Error('目前生圖的人太多，請稍後再試。');

  try {
    let lastError = '';
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = UrlFetchApp.fetch(NAI_URL_, {
          method: 'post',
          contentType: 'application/json',
          headers: { Authorization: 'Bearer ' + key, Accept: '*/*' },
          payload: JSON.stringify(payload),
          muteHttpExceptions: true
        });
        const code = response.getResponseCode();
        if (code === 200) {
          const files = Utilities.unzip(response.getBlob().setContentType('application/zip'));
          if (!files || files.length === 0) { lastError = '(200) 回傳壓縮檔為空'; continue; }
          return {
            base64: 'data:image/png;base64,' + Utilities.base64Encode(files[0].getBytes()),
            seed: payload.parameters.seed,
            width: payload.parameters.width,
            height: payload.parameters.height
          };
        }
        lastError = '(' + code + ') ' + String(response.getContentText()).slice(0, 300);
        if (!(code === 429 || code >= 500)) break;
      } catch (err) {
        lastError = '(例外) ' + (err && err.message ? err.message : String(err));
      }
      if (attempt < 3) Utilities.sleep(2500 * attempt);
    }
    throw new Error('NovelAI 生圖失敗 ' + lastError);
  } finally {
    lock.releaseLock();
  }
}

// ---------- RunPod Serverless（ComfyUI worker）：2026-12-02 NovelAI 帳號被封後改用 ----------
// 指令碼屬性：RPAPI＝RunPod API Key；RPENDPOINT＝Endpoint ID（RunPod 後台 Serverless 頁面上那串，貼整個網址也可以）
// 流程：POST /v2/{id}/run 送出 → 每 3 秒查 /status/{id}，COMPLETED 取圖；超過時間就 /cancel 免得白燒錢
const RP_API_BASE_ = 'https:' + '/' + '/api.runpod.ai/v2/';
const RP_CKPT_ = 'wai.safetensors';   /* WAI-NSFW-illustrious v17（Alsea 2026-12-02 選定，取代 ChenkinNoob-XL-V0.2；兩個都在 volume 裡） */
const RP_STEPS_ = 20;   /* Alsea 2026-12-02：20 步（省錢） */
const RP_MAX_STEPS_ = 40;
const RP_CFG_ = 6;
const RP_POLL_MS_ = 3000;
const RP_DEADLINE_MS_ = 240000;   /* GAS 一次最多 6 分鐘，前面還有聊天和導演，生圖最多等 4 分鐘（含冷啟動） */
/* NoobAI 系（Danbooru 標籤）品質詞與負面詞 */
const RP_QUALITY_ = 'masterpiece, best quality, amazing quality, very aesthetic, absurdres';   /* Illustrious 系品質詞 */
const RP_UC_ = 'worst quality, low quality, normal quality, lowres, displeasing, very displeasing, oldest, early, bad anatomy, bad hands, missing fingers, extra fingers, fewer digits, extra digits, fused fingers, extra arms, extra legs, deformed, mutated, jpeg artifacts, blurry, signature, watermark, username, artist name, text, logo, speech bubble';

function getRunpodKey_() { return getScriptKey_(['RPAPI']); }
function getRunpodEndpoint_() {
  const raw = getScriptKey_(['RPENDPOINT']);
  const m = raw.match(/\/v2\/([A-Za-z0-9_-]+)/);
  const id = m ? m[1] : raw.replace(/[^A-Za-z0-9_-]/g, '');
  if (!id) throw new Error('RPENDPOINT 格式不對，請貼 RunPod Endpoint ID');
  return id;
}

/* NovelAI 寫法轉成 SDXL／ComfyUI 寫法：
   1.3::tag:: → (tag:1.3)（權重壓在 0.6–1.4，負權重整段拿掉）；{tag} → (tag)；[tag] → tag；
   source#／target#／mutual# 前綴拿掉；Text: 之後的畫面文字拿掉；透明背景改白底（ComfyUI 沒有去背）；V5 專用的 complexity 拿掉；重複標籤去掉 */
function naiToSdTags_(s) {
  let t = String(s || '');
  t = t.replace(/,?\s*Text:.*$/i, '');
  t = t.replace(/(-?\d+(?:\.\d+)?)::([\s\S]*?)::/g, function (all, w, body) {
    const n = Number(w);
    if (!(n > 0)) return '';
    const k = Math.min(1.4, Math.max(0.6, n));
    return body.split(',').map(function (x) { x = x.trim(); return x ? (k === 1 ? x : '(' + x + ':' + k + ')') : ''; }).filter(Boolean).join(', ');
  });
  t = t.replace(/::/g, '').replace(/\{/g, '(').replace(/\}/g, ')').replace(/[\[\]]/g, '');
  t = t.replace(/\b(source|target|mutual)#/gi, '');
  const seen = {};
  return t.split(',').map(function (x) {
    x = x.trim().replace(/\s+/g, ' ');
    if (/^\(?transparent background(:[\d.]+)?\)?$/i.test(x)) return 'simple background, white background';
    if (/^(low|medium|high|ultra) complexity$|^no text$|^chinese text$/i.test(x)) return '';
    return x;
  }).join(', ').split(',').map(function (x) { return x.trim(); }).filter(function (x) {
    const k = x.toLowerCase();
    if (!x || seen[k]) return false;
    seen[k] = 1; return true;
  }).join(', ');
}

// 組 ComfyUI workflow（API 格式）。params 和 buildNaiPayload_ 相同：{ prompt, characters, uc, ucBase, artStyle, noStyle, autoQuality, adultMode, width, height, steps, seed }
function buildRunpodPayload_(params) {
  params = params || {};
  const size = clampNaiSize_(params.width, params.height);
  const chars = (Array.isArray(params.characters) ? params.characters : []).filter(function (c) { return c && String(c.prompt || '').trim(); });
  const styleTags = params.noStyle ? '' : (ART_STYLE_PRESETS_[params.artStyle] || ART_STYLE_PRESETS_[DEFAULT_ART_STYLE_]);
  const clean = function (t) { t = naiToSdTags_(t); return params.adultMode === false ? stripNudeTags_(t) : t; };
  /* 多人：SDXL 沒有角色分區，全部接在一起會互相染色（髮色、衣服跑到別人身上）。
     改用 ComfyUI 內建的區域條件：基本描述（人數、場景、畫風）蓋整張，每個人的描述只作用在自己那一條直欄（照導演給的 x 位置） */
  const regional = chars.length >= 2;
  /* 分區時兩人之間的互動（擁抱、親吻、牽手…）也放進基本描述，不然兩欄各畫各的、碰不到對方 */
  const together = regional ? chars.map(function (c) { return naiToSdTags_(c.prompt).split(/\s*,\s*/).filter(function (t) { return RP_TOGETHER_RE_.test(t); }); }).reduce(function (a, b) { return a.concat(b); }, []) : [];
  let prompt = regional ? [String(params.prompt || '')].concat(together).filter(function (x) { return String(x).trim(); }).join(', ') : [String(params.prompt || '')].concat(chars.map(function (c) { return String(c.prompt); })).filter(function (x) { return x.trim(); }).join(', ');
  if (styleTags) prompt = prompt ? prompt + ', ' + styleTags : styleTags;
  prompt = naiToSdTags_(RP_QUALITY_ + ', ' + clean(prompt));   /* 品質詞放最前面 */
  const sfwUc = params.adultMode === false ? 'nsfw, nude, nipples, completely nude, topless, explicit' : '';
  const uc = naiToSdTags_([RP_UC_, sfwUc, params.uc].concat(chars.map(function (c) { return c.uc || ''; })).filter(Boolean).join(', '));
  const seed = Number(params.seed) > 0 ? Math.floor(Number(params.seed)) : Math.floor(Math.random() * 4294967295);
  const steps = Math.min(Math.max(1, Math.floor(Number(params.steps) || RP_STEPS_)), RP_MAX_STEPS_);
  const wf = {
    '3': { class_type: 'KSampler', inputs: { seed: seed, steps: steps, cfg: RP_CFG_, sampler_name: 'euler_ancestral', scheduler: 'normal', denoise: 1, model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } },
    '4': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: RP_CKPT_ } },
    '5': { class_type: 'EmptyLatentImage', inputs: { width: size.width, height: size.height, batch_size: 1 } },
    '6': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['4', 1] } },
    '7': { class_type: 'CLIPTextEncode', inputs: { text: uc, clip: ['4', 1] } },
    '8': { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
    '9': { class_type: 'SaveImage', inputs: { filename_prefix: 'farm', images: ['8', 0] } }
  };
  if (regional) {
    rpRegions_(chars).forEach(function (r, i) {
      const enc = String(20 + i * 3), area = String(21 + i * 3), comb = String(22 + i * 3);
      wf[enc] = { class_type: 'CLIPTextEncode', inputs: { text: naiToSdTags_(RP_QUALITY_ + ', ' + clean(r.prompt)), clip: ['4', 1] } };
      wf[area] = { class_type: 'ConditioningSetAreaPercentage', inputs: { conditioning: [enc, 0], width: r.w, height: 1, x: r.x, y: 0, strength: 1 } };
      wf[comb] = { class_type: 'ConditioningCombine', inputs: { conditioning_1: wf['3'].inputs.positive, conditioning_2: [area, 0] } };
      wf['3'].inputs.positive = [comb, 0];
    });
  }
  return { input: { workflow: wf } };
}

const RP_TOGETHER_RE_ = /\b(hug|hugging|kiss|kissing|french kiss|embrac|cuddl|holding hands|interlocked fingers|lap pillow|carrying|princess carry|on top|straddl|face to face|another|each other|couple|yuri)/i;
/* 多人分區：照 x 由左到右排，每人一條直欄（彼此重疊一點，接縫才自然）。沒給座標的平均分配 */
function rpRegions_(chars) {
  const n = chars.length;
  const list = chars.map(function (c, i) {
    const x = c.center && typeof c.center.x === 'number' ? c.center.x : (i + 0.5) / n;
    return { prompt: String(c.prompt || ''), cx: Math.min(0.95, Math.max(0.05, x)), i: i };
  }).sort(function (a, b) { return a.cx - b.cx || a.i - b.i; });
  const w = Math.min(1, Math.round(Math.min(0.65, 1.4 / n) * 100) / 100);
  return list.map(function (r, k) {
        /* 一律照左右順序平均排開：導演給的座標常擠在一起（擁抱時兩人只差 0.2），欄位疊太多又會互相染色 */
    const cx = (k + 0.5) / n;
    const x = Math.round(Math.min(1 - w, Math.max(0, cx - w / 2)) * 100) / 100;
    return { prompt: r.prompt, x: x, w: w };
  });
}

/* 從 worker 回傳的 output 找出第一張圖，轉成 data:image/...;base64,...
   容錯：output.images 是陣列或單一物件（data／image／base64 欄位、或 s3 網址 url）、output.message 字串、output 本身就是字串 */
function runpodImageFromOutput_(output) {
  const asData = function (s, name) {
    s = String(s || '').trim();
    if (!s) return '';
    if (/^data:image\//i.test(s)) return s.replace(/\s+/g, '');
    if (/^https?:/i.test(s)) {
      const r = UrlFetchApp.fetch(s, { muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) return '';
      const ct = String(r.getHeaders()['Content-Type'] || r.getHeaders()['content-type'] || 'image/png').split(';')[0];
      return 'data:' + ct + ';base64,' + Utilities.base64Encode(r.getContent());
    }
    if (!/^[A-Za-z0-9+\/=\s]+$/.test(s) || s.length < 100) return '';
    const ext = String(name || '').split('.').pop().toLowerCase();
    const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
    return 'data:' + mime + ';base64,' + s.replace(/\s+/g, '');
  };
  if (!output) return '';
  if (typeof output === 'string') return asData(output);
  let imgs = output.images;
  if (imgs && !Array.isArray(imgs)) imgs = [imgs];
  if (Array.isArray(imgs)) {
    for (let i = 0; i < imgs.length; i++) {
      const it = imgs[i];
      const d = typeof it === 'string' ? asData(it) : it ? asData(it.data || it.image || it.base64 || it.url || it.s3_url, it.filename) : '';
      if (d) return d;
    }
  }
  return asData(output.message || output.image || output.data || '');
}

// 生圖（RunPod）：回傳 { base64: 'data:image/png;base64,...', seed, width, height }，格式和舊的 generateNaiImage_ 一樣
function generateImage_(params) {
  const payload = buildRunpodPayload_(params);
  const key = getRunpodKey_(), base = RP_API_BASE_ + getRunpodEndpoint_();
  const call = function (method, path, body) {
    const o = { method: method, headers: { Authorization: 'Bearer ' + key }, muteHttpExceptions: true };
    if (body) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
    const r = UrlFetchApp.fetch(base + path, o), code = r.getResponseCode(), text = String(r.getContentText() || '');
    if (code === 401 || code === 403) throw new Error('RunPod 金鑰被拒（' + code + '），請檢查指令碼屬性 RPAPI');
    if (code === 404) throw new Error('RunPod 找不到這個 Endpoint，請檢查指令碼屬性 RPENDPOINT');
    if (code !== 200) throw new Error('RunPod 回應 ' + code + '：' + text.slice(0, 200));
    try { return JSON.parse(text); } catch (e) { throw new Error('RunPod 回傳不是 JSON：' + text.slice(0, 200)); }
  };
  const node = payload.input.workflow, done = function (res) {
    const img = runpodImageFromOutput_(res.output);
    if (!img) throw new Error('RunPod 完成了但沒有圖片：' + JSON.stringify(res.output || {}).slice(0, 200));
    return { base64: img, seed: node['3'].inputs.seed, width: node['5'].inputs.width, height: node['5'].inputs.height };
  };
  let res = call('post', '/run', payload);
  const id = res.id, start = Date.now();
  while (true) {
    const st = String(res.status || '');
    if (st === 'COMPLETED') return done(res);
    if (st === 'FAILED' || st === 'CANCELLED' || st === 'TIMED_OUT') throw new Error('RunPod 生圖失敗（' + st + '）' + String(res.error ? JSON.stringify(res.error) : '').slice(0, 200));
    if (!id) throw new Error('RunPod 沒有回傳工作編號：' + JSON.stringify(res).slice(0, 200));
    if (Date.now() - start > RP_DEADLINE_MS_) {
      try { call('post', '/cancel/' + id); } catch (e) { /* 取消失敗也照樣回報逾時 */ }
      throw new Error('RunPod 生圖逾時（可能在冷啟動），請稍後再試');
    }
    Utilities.sleep(RP_POLL_MS_);
    res = call('get', '/status/' + id);
  }
}

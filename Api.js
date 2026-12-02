// ==================== 外部 API 共用層（OpenRouter 文字） ====================
// API Key 只放在 GAS「專案設定 -> 指令碼屬性」，程式只用名稱讀取，絕不寫進程式或 repo：
//   OAPIKEY      ：OpenRouter（也接受 OPENROUTER_API_KEY）
// 全年齡無生圖版（2026-12-02）：遊戲不再即時生圖，NovelAI／RunPod 相關程式已刪除。

const OPENROUTER_URL_ = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODEL_ = 'google/gemini-3.1-flash-lite';

// ---------- 金鑰 ----------

/* 和 FATE 一樣接受多個名稱：照順序找，第一個有值的就用 */
const KEY_NAMES_ = {
  openrouter: ['OAPIKEY', 'OPENROUTER_API_KEY']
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

// 在 GAS 編輯器手動執行：只檢查金鑰有沒有設定（顯示找到的是哪個名稱），不呼叫任何 API、不花錢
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

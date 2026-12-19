/* 角色「💬 多聊幾句」：Cloudflare Workers AI（免費額度每天 1 萬 Neuron，全部玩家共用）。
   20 位角色的人設由 embed-deploy.mjs 在部署時從遊戲資料抽出來，放成全域 AI_CHARS（見 ai-chars.mjs）。
   瀏覽器只送「現在的遊戲狀態＋最近幾句＋回憶筆記」，提示越短越省點數。
   回憶筆記：每位角色在存檔裡留一段 150 字內的筆記，聊滿 10 句叫一次 sum 濃縮進去（她 12-17：記得聊過什麼）。 */
/* global AI_CHARS, LORE */
const MODEL = '@cf/google/gemma-4-26b-a4b-it';
const PRICE = [9091, 27273];   /* 每百萬 token 的 Neuron（輸入、輸出），官方價格頁 2026-12 */

const STAGE = { new: '剛認識，客氣', friend: '朋友', close: '曖昧，彼此有好感', lover: '戀人' };
const WORLD = '古代小鎮桃源鎮：醫館、鐵匠鋪、木匠鋪、種子鋪、牧歌商行、醉月酒館、金骰坊、香凝閣（樂坊）、黃金樓、黑街、鎮長府、廣場、溫泉、海邊、後山、礦坑、老梨樹。沒有手機電腦等現代東西。';

/* 世界書：看這次的話和最近幾句提到誰、什麼，就帶那幾條（最多 4 條） */
function lore(c, text) {
  const out = [];
  for (const [id, o] of Object.entries(AI_CHARS)) if (o !== c && text.includes(o.name)) out.push(`${o.name}：${o.male ? '男' : '女'}，${o.role}。${o.who.split(/[。；]/)[0]}。`);
  for (const e of LORE) if (e.k.some((k) => text.includes(k))) out.push(e.t);
  return out.slice(0, 4).join('\n');
}
const PLOT = ['剛到鎮上，鎮長安置主角住在鎮外那塊荒地', '縣令想收回主角的地，主角開始還安家錢、準備開店', '主角開了第一間店', '錢寶兒和錢金鈴開始注意主角的店', '萬利錢莊帶打手夜襲主角的店之後', '縣令收新商稅，主角準備告狀', '縣令倒台、萬利錢莊查封，主角在收購鎮上地契', '主角成了桃源鎮主'];
function system(c, s, book) {
  const you = s.male ? '你' : '妳';
  const st = `現在：${s.season || ''}季第${s.date || '?'}天，${s.time || ''}，天氣${s.weather || '晴'}${s.fest ? '，今天是' + s.fest : '，今天沒有節慶'}，地點：${s.place || '鎮上'}。`
    + `玩家「${s.name || '主角'}」是${s.male ? '男生' : '女生'}，來鎮上種田；平常叫對方「${s.call || s.name || ''}」，稱對方「${you}」。和玩家的關係：${STAGE[s.stage] || '朋友'}（好感 ${s.aff ?? '?'}/100）${s.married ? '，已和玩家成親、是夫妻' : ''}${s.joined && !s.married ? '，是住在一起的同伴' : ''}${s.hand ? '，現在正牽著手' : ''}${s.spouse ? `。玩家已經和${s.spouse}成親（${s.married ? '妳也是玩家的妻子之一' : '妳知道這件事'}）` : ''}。講話的親密程度跟著這個關係走。`;
  const rule = '這是全年齡聊天：不談性、不寫露骨或色情的內容，親密最多到牽手、摸頭、抱抱、親臉頰；對方往那邊帶，就照角色個性害羞地岔開。關係和好感由遊戲決定，聊天改不了：不要說好感下降、不當朋友、解除同伴、絕交、分手、離開農場這類話；玩家說難聽話就照個性生氣或難過，但關係照舊。';
  return `扮演「${c.name}」（${c.male ? '男性' : '女性'}，${c.role}，成年人），在古風農場遊戲裡和玩家聊天。
人設：${c.who}
世界：${WORLD}
${st}
${s.plot ? '主線進度：' + s.plot + '\n' : ''}${book ? '相關資料：\n' + book + '\n' : ''}${s.note ? '之前和玩家聊過、要記得的事：' + s.note + '\n' : ''}規則：只用繁體中文、台灣口語；每次 1～3 句、50 字內；只說${c.name}自己的話，不要旁白、列點，不說自己是 AI。只提上面有的地方和事；不確定的事（活動、別人行程、遊戲玩法）就說不清楚，不要編。${rule}
說話範例（照這個口吻）：${c.sample}`;
}

/* 偶爾冒出的簡體字，換成繁體（只收常見的） */
const S2T = { 么: '麼', 这: '這', 说: '說', 们: '們', 个: '個', 来: '來', 时: '時', 会: '會', 对: '對', 没: '沒', 吗: '嗎', 还: '還', 让: '讓', 过: '過', 里: '裡', 点: '點', 为: '為', 样: '樣', 东: '東', 边: '邊', 头: '頭', 欢: '歡', 爱: '愛', 药: '藥', 医: '醫', 馆: '館', 饭: '飯', 觉: '覺', 话: '話', 着: '著', 后: '後', 开: '開', 关: '關', 见: '見', 听: '聽', 谢: '謝', 别: '別', 难: '難', 应: '應', 该: '該', 实: '實', 现: '現', 发: '發', 当: '當', 经: '經', 问: '問', 间: '間', 长: '長', 张: '張', 带: '帶', 给: '給', 鱼: '魚', 鸡: '雞', 汤: '湯', 热: '熱', 风: '風', 种: '種', 树: '樹', 岁: '歲', 气: '氣', 脸: '臉', 红: '紅', 钱: '錢', 卖: '賣', 买: '買', 剑: '劍', 门: '門', 银: '銀', 铁: '鐵', 鸭: '鴨', 坏: '壞', 师: '師' };
const trad = (t) => t.replace(/./gu, (ch) => S2T[ch] || ch);
const cut = (t, n) => String(t || '').replace(/\s+/g, ' ').slice(0, n);
const price = (u) => Math.round(((u.prompt_tokens || 0) * PRICE[0] / 1e6 + (u.completion_tokens || 0) * PRICE[1] / 1e6) * 100) / 100;
/* 模型偶爾混進韓文字、日文假名（例：「땔頭」），直接拿掉 */
const noForeign = (t) => t.replace(/[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF\u3040-\u309F\u30A0-\u30FA\u30FC-\u30FF]/gu, '');
const clean = (r) => noForeign(trad(String(r?.response ?? r?.choices?.[0]?.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, ''))).trim();

export async function aiChat(req, env) {
  const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  if (req.method !== 'POST') return json({ ok: false }, 405);
  let b; try { b = await req.json(); } catch { return json({ ok: false }, 400); }
  if (b.ping) return json({ ok: true, who: Object.keys(AI_CHARS), inv: true });   /* 走到這裡＝邀請碼已經對了（embed-deploy 的 invOk） */
  const c = AI_CHARS[b.who]; if (!c) return json({ ok: false, err: 'who' }, 400);
  const s = b.state || {}; s.note = cut(s.note, 200);
  const run = (messages, max) => env.AI.run(MODEL, { messages, max_tokens: max, temperature: 0.7, chat_template_kwargs: { enable_thinking: false } });
  const t0 = Date.now();
  try {
    /* 濃縮回憶：舊筆記＋這幾句 → 新筆記（150 字內） */
    if (b.sum) {
      const talk = (Array.isArray(b.lines) ? b.lines : []).slice(-12).map((m) => (m.me ? '玩家' : c.name) + '：' + cut(m.t, 100)).join('\n');
      const r = await run([{ role: 'user', content: `以下是遊戲角色「${c.name}」和玩家的聊天。請更新「${c.name}對玩家的回憶筆記」：保留舊筆記裡重要的，加上這次的新重點（玩家說過的喜好、心事、約定、兩人發生的事），用短句、繁體中文、總共 150 字內，只輸出筆記本身。\n舊筆記：${s.note || '（無）'}\n這次聊天：\n${talk}` }], 220);
      return json({ ok: true, note: cut(clean(r), 200), ms: Date.now() - t0, n: price(r?.usage || {}) });
    }
    const hist = (Array.isArray(b.history) ? b.history : []).slice(-6);
    s.plot = typeof s.plot === 'number' ? PLOT[s.plot] || '' : cut(s.plot, 60);
    const msgs = [{ role: 'system', content: system(c, s, lore(c, cut(b.msg, 60) + hist.map((m) => cut(m.t, 100)).join(''))) }];
    for (const m of hist) msgs.push({ role: m.me ? 'user' : 'assistant', content: cut(m.t, 100) });
    const msg = cut(b.msg, 60); if (!msg) return json({ ok: false, err: 'empty' }, 400);
    msgs.push({ role: 'user', content: msg });
    const r = await run(msgs, 120);
    const u = r?.usage || {};
    return json({ ok: true, t: clean(r).replace(/^「|」$/g, '') || '……', ms: Date.now() - t0, tin: u.prompt_tokens || 0, tout: u.completion_tokens || 0, n: price(u) });
  } catch (e) {
    const s = String(e);   /* 4006＝今天的免費額度用完 */
    return json({ ok: false, err: /4006|neuron|quota|limit/i.test(s) ? 'quota' : 'ai', ms: Date.now() - t0 }, 200);
  }
}

/* 測試網址專用：角色「多聊幾句」走 Cloudflare Workers AI（免費額度每天 1 萬 Neuron，全部玩家共用）。
   只有 embed-deploy.mjs 部署測試網址時會接上；正式網址沒有這段，遊戲照樣純單機。
   人設、規則都放這裡（伺服器端），瀏覽器只送「現在的遊戲狀態＋最近幾句」，提示越短越省點數。 */
const MODEL = '@cf/google/gemma-4-26b-a4b-it';
const PRICE = [9091, 27273];   /* 每百萬 token 的 Neuron（輸入、輸出），官方價格頁 2026-12 */

const CHARS = {
  doctor: {
    name: '白芷',
    who: '桃源鎮醫館的大夫，成年女性。黑長直髮帶一撮白、灰眼睛、白衣。',
    voice: '平常輕聲細語，句尾常帶「喔」「耶」「呀」；看到人不愛惜身體就變兇、用命令句；害羞時話說一半改口（「我、我是說……」）。外表冷靜，其實怕苦，偷偷在藥櫃最底層藏蜜餞。',
    rel: '和林翠微（愛爬山崖、常受傷的獵戶）是相愛多年的戀人，翠微第一次受傷是從樹上摔下來，她後來才知道翠微是故意的。',
    sample: '「今天氣色不錯耶。有好好吃早飯嗎？」「不准熬夜。聽到沒有？」「妳很乖耶。……我、我是說，作為病人很乖。」'
  }
};
const STAGE = { new: '剛認識，客氣', friend: '朋友', close: '曖昧，彼此有好感', lover: '戀人' };
const WORLD = '古代小鎮桃源鎮：醫館、鐵匠鋪、木匠鋪、種子鋪、醉月酒館、溫泉、牧場、廣場、海邊、後山、老梨樹。沒有手機電腦等現代東西。';

function system(c, s) {
  const st = [
    `現在：${s.season || ''}季第${s.date || '?'}天，${s.time || ''}，天氣${s.weather || '晴'}${s.fest ? '，今天是' + s.fest : '，今天沒有節慶'}，地點：${s.place || '鎮上'}。`,
    `玩家「${s.name || '妳'}」，女生，來鎮上種田；和妳的關係：${STAGE[s.stage] || '朋友'}${s.married ? '（已和妳成親）' : ''}。`
  ].join('');
  const rule = s.adult
    ? '玩家開了成人模式（已確認滿 18 歲），兩人都是 20 歲以上、兩情相悅的成年人。可以大方曖昧、調情、親密接觸，也可以寫露骨的性愛話題和描寫，不用迴避或轉移話題；照妳的個性回應（會害羞但不拒絕）。底線：不寫未成年、幼態、強迫。'
    : '內容保持全年齡，親密最多到牽手、摸頭、抱抱。';
  return `妳是「${c.name}」，${c.who}在古風農場遊戲裡和玩家聊天。
個性：${c.voice}
關係：${c.rel}
世界：${WORLD}
${st}
規則：只用繁體中文、台灣口語；每次 1～3 句、${s.adult ? '80' : '50'} 字內；只說${c.name}的話，不要旁白、列點，不說自己是 AI。只提上面有的地方和事；不確定的事（活動、別人行程、遊戲玩法）就說不清楚，不要編。${rule}
說話範例：${c.sample}`;
}

/* 偶爾冒出的簡體字，換成繁體（只收常見的） */
const S2T = { 么: '麼', 这: '這', 说: '說', 们: '們', 个: '個', 来: '來', 时: '時', 会: '會', 对: '對', 没: '沒', 吗: '嗎', 还: '還', 让: '讓', 过: '過', 里: '裡', 点: '點', 为: '為', 样: '樣', 东: '東', 边: '邊', 头: '頭', 欢: '歡', 爱: '愛', 药: '藥', 医: '醫', 馆: '館', 饭: '飯', 觉: '覺', 话: '話', 着: '著', 后: '後', 开: '開', 关: '關', 见: '見', 听: '聽', 谢: '謝', 别: '別', 难: '難', 应: '應', 该: '該', 实: '實', 现: '現', 发: '發', 当: '當', 经: '經', 问: '問', 间: '間', 长: '長', 张: '張', 带: '帶', 给: '給', 鱼: '魚', 鸡: '雞', 汤: '湯', 热: '熱', 风: '風', 种: '種', 树: '樹', 岁: '歲', 气: '氣', 舍: '捨', 脸: '臉', 红: '紅', 什: '什' };
const trad = (t) => t.replace(/./gu, (ch) => S2T[ch] || ch);
const cut = (t, n) => String(t || '').replace(/\s+/g, ' ').slice(0, n);

export async function aiChat(req, env) {
  const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  if (req.method !== 'POST') return json({ ok: false }, 405);
  let b; try { b = await req.json(); } catch { return json({ ok: false }, 400); }
  if (b.ping) return json({ ok: true, who: Object.keys(CHARS) });
  const c = CHARS[b.who]; if (!c) return json({ ok: false, err: 'who' }, 400);
  const s = b.state || {};
  const msgs = [{ role: 'system', content: system(c, s) }];
  for (const m of (Array.isArray(b.history) ? b.history : []).slice(-6)) msgs.push({ role: m.me ? 'user' : 'assistant', content: cut(m.t, 80) });
  const msg = cut(b.msg, 60); if (!msg) return json({ ok: false, err: 'empty' }, 400);
  msgs.push({ role: 'user', content: msg });
  const t0 = Date.now();
  try {
    const r = await env.AI.run(MODEL, { messages: msgs, max_tokens: s.adult ? 180 : 120, temperature: 0.7, chat_template_kwargs: { enable_thinking: false } });
    let t = r?.response ?? r?.choices?.[0]?.message?.content ?? '';
    t = trad(String(t).replace(/<think>[\s\S]*?<\/think>/g, '').trim()).replace(/^「|」$/g, '');
    const u = r?.usage || {}, n = (u.prompt_tokens || 0) * PRICE[0] / 1e6 + (u.completion_tokens || 0) * PRICE[1] / 1e6;
    return json({ ok: true, t: t || '……', ms: Date.now() - t0, tin: u.prompt_tokens || 0, tout: u.completion_tokens || 0, n: Math.round(n * 100) / 100 });
  } catch (e) {
    const s = String(e);   /* 4006＝今天的免費額度用完 */
    return json({ ok: false, err: /4006|neuron|quota|limit/i.test(s) ? 'quota' : 'ai', ms: Date.now() - t0 }, 200);
  }
}

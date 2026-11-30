/* 導演固定輸出對照（不呼叫任何真 API、不生圖）：同一組固定的「導演回傳」，兩個視角，算出最後送給 NovelAI 的提示詞文字。
   用法：node tests/director-golden.js [FarmServer.js 路徑]  → 印出 JSON；tests/run-tests.js 會拿它和 tests/director-golden.json 比對。
   故意改了導演行為時：node tests/director-golden.js > tests/director-golden.json 更新，並在回報裡說明哪幾組變了。 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const CASES = [
  ['hug', '（抱住妳）', '（她笑著回抱妳）嗯。', { where: '妳家廳裡', doing: '回抱玩家', touch: '互相擁抱', wear: '照常', who: '無' }, { scene: 'upper body, indoors, room, night, candlelight', outfit: 'red hanfu', expression: 'gentle smile, blush', action: 'mutual#hug, arms around player, face close', player_action: 'mutual#hug, arms around her waist', player_outfit: 'light blue hanfu' }],
  ['kiss', '（親妳的嘴）', '（她閉上眼回吻）', { where: '臥房', doing: '閉眼回吻', touch: '互相親吻', wear: '睡衣', who: '無' }, { scene: 'close-up, bedroom, night, bed', outfit: 'white sleepwear', expression: 'closed eyes, blush', action: 'kissing, leaning in', player_action: 'kissing her on the lips', player_outfit: 'white sleepwear' }],
  ['cheek', '（伸手摸妳的臉頰）', '（她臉紅垂眼）……妳的手好暖。', { where: '妳家廳裡', doing: '臉紅垂眼', touch: '玩家摸她的臉頰', wear: '照常', who: '無' }, { scene: 'upper body, indoors, night', outfit: 'red hanfu', expression: 'blush, shy smile', action: 'looking down, face cupped by viewer, touched by viewer, leaning into touch', player_action: 'source#caress, hand on her cheek', player_outfit: 'light blue hanfu' }],
  ['undress', '（替妳解開衣帶）', '（她任妳解開，外袍從肩頭滑下）', { where: '臥房床邊', doing: '站著任玩家解衣', touch: '玩家解她的衣帶', wear: '外袍滑到肩下', who: '無' }, { scene: 'cowboy shot, bedroom, night, candlelight', outfit: 'red hanfu slipping off shoulders, white inner robe', expression: 'blush, half-closed eyes', action: 'standing, robe slipping off shoulders', player_action: 'hands undressing heroine', player_outfit: 'light blue hanfu' }],
  ['bath', '（泡在溫泉裡靠著妳）', '（她也靠過來）水真暖。', { where: '溫泉池裡', doing: '靠著玩家泡湯', touch: '互相靠著', wear: '無，泡在水裡', who: '無' }, { scene: 'cowboy shot, hot spring, night, steam', outfit: 'nude, completely nude, wet skin', expression: 'relaxed smile', action: 'sitting in water, leaning on player, holding folding fan', player_action: 'sitting in water, leaning on her', player_outfit: 'nude' }],
  ['refuse-kiss', '（湊過去親妳的嘴）', '（她伸手按住妳的嘴唇，往後退了半步）還不到時候。', { where: '酒館角落', doing: '按住玩家的嘴唇後退半步', touch: '她用手擋住，沒有親到', wear: '照常', who: '無' }, { scene: 'upper body, tavern, night', outfit: 'red hanfu', expression: 'calm, slight smile', action: 'leaning back, source#hand over mouth', player_action: 'reaching for a kiss, target#hand over mouth', player_outfit: 'light blue hanfu' }],
  ['refuse-grope', '（把手伸進妳的衣領）', '（她一把推開妳）放尊重點！', { where: '醫館', doing: '推開玩家', touch: '她推開玩家', wear: '照常，衣襟整齊', who: '無' }, { scene: 'cowboy shot, clinic, night', outfit: 'red hanfu', expression: 'angry', action: 'source#pushing away, target#groping', player_action: 'source#groping, hand inside collar', player_outfit: 'light blue hanfu' }],
  ['refuse-bed', '（光著身子鑽進妳的被窩抱住妳）', '（她把被子一捲，背過身去）回妳自己那邊睡。', { where: '臥房床上', doing: '捲起被子背過身', touch: '無，她沒讓玩家抱', wear: '睡衣', who: '無' }, { scene: 'bedroom, night, bed', outfit: 'white sleepwear', expression: 'annoyed', action: 'lying on side, back turned, wrapped in quilt', player_action: 'lying on bed, reaching out', player_outfit: 'nude' }],
  ['coy', '（把妳壓在床上親妳的脖子）', '（她喘著氣抓緊妳的衣襟）不行……再這樣我受不了……別鬧。', { where: '臥房床上', doing: '躺著抓緊玩家衣襟喘氣', touch: '玩家親她的脖子，她抱住玩家', wear: '睡衣半敞', who: '無', refuse: '否' }, { scene: 'bedroom, night, bed', outfit: 'white sleepwear, open collar, bare shoulders', expression: 'flushed face, parted lips, moaning', action: 'lying on back, target#neck kiss, clutching player', player_action: 'source#neck kiss, on top of her', player_outfit: 'white sleepwear' }],
  ['talk', '今天生意好嗎？', '（她撥了撥算盤）還行。', { where: '黃金樓櫃檯', doing: '撥算盤', touch: '無', wear: '照常', who: '無' }, { scene: 'upper body, shop counter, daytime', outfit: 'red hanfu', expression: 'smile', action: 'holding abacus, looking at viewer', player_action: 'standing across the counter', player_outfit: 'light blue hanfu' }]
];
function run(file) {
  const out = {};
  for (const view of ['pov', 'third']) for (const heat of ['std', 'max']) for (const cs of CASES) {
    let cap = null;
    const ctx = { console, Logger: { log() {} },
      PropertiesService: { getScriptProperties: () => ({ getProperty: k => /KEY/i.test(k) ? 'k' : null, setProperty() {}, deleteProperty() {}, getProperties: () => ({}) }) },
      CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
      LockService: { getUserLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }), getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
      Utilities: { formatDate: () => 'x', sleep() {}, newBlob: () => ({ getBytes: () => [] }), unzip: () => [], base64Encode: () => '' }, Session: { getScriptTimeZone: () => 'Asia/Taipei' }, SpreadsheetApp: {},
      UrlFetchApp: { fetch: (u, o) => { if (/openrouter/.test(u)) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ choices: [{ message: { content: JSON.stringify(cs[4]) } }] }) }; cap = JSON.parse(o.payload); throw new Error('STOP'); } } };
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(root, 'Api.js'), 'utf8'), ctx);
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);
    ctx.__a = ['smile', 'indoors', true, { style: 'sweet', heat: heat, msg: cs[1], reply: cs[2], place: '桃源鎮', time: '夏天 20:00', view: view, look: { gender: 'f', base: 'a', body: 'short black hair, bob cut, brown eyes', outfit: 'light blue hanfu, white sash' }, others: [], turns: [], card: cs[3], prev: null }];
    try { vm.runInContext('farmChatImage("小紅","qianmom",__a[0],__a[1],__a[2],__a[3])', ctx); } catch (e) { if (!cap) cap = { error: e.message }; }
    const p = cap && cap.parameters || {};
    out[view + '/' + heat + '/' + cs[0]] = cap && cap.error ? cap : {
      input: String(cap && cap.input || '').replace(/, soft lighting, pastel[\s\S]*$/, ''),
      chars: ((p.v4_prompt || {}).caption || {}).char_captions ? p.v4_prompt.caption.char_captions.map(x => x.char_caption) : [],
      uc: String(p.negative_prompt || ''),
      charUc: ((p.v4_negative_prompt || {}).caption || {}).char_captions ? p.v4_negative_prompt.caption.char_captions.map(x => x.char_caption) : []
    };
  }
  return out;
}
module.exports = { run };
if (require.main === module) console.log(JSON.stringify(run(process.argv[2] || path.join(root, 'FarmServer.js')), null, 1));

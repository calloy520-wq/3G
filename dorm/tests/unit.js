// 單元測試：node dorm/tests/unit.js
import assert from 'node:assert/strict';
import { CHARACTERS, PLACE, PLACES, FLOOR, stageOf } from '../js/content/index.js';
import { newSave, migrate, SAVE_VERSION } from '../js/state.js';
import { parseCard, applyCard, systemPrompt } from '../js/chat.js';
import { slotOf, dayKey, whereIs } from '../js/world.js';

let n = 0;
const t = (name, fn) => { fn(); n++; };

t('角色資料完整', () => {
  for (const c of CHARACTERS) {
    for (const k of ['id', 'name', 'room', 'look', 'persona', 'voice', 'secret', 'schedule', 'call', 'stage', 'outfits']) assert.ok(c[k], c.id + ' 少 ' + k);
    assert.ok(PLACE[c.room], c.id + ' 房間不存在');
    assert.equal(PLACE[c.room].owner, c.id);
    assert.ok(c.age >= 20, c.id + ' 要成年');
    for (const k of [0, 30, 50, 80]) assert.ok(c.stage[k] && c.call[k], c.id + ' 階段 ' + k);
    for (let d = 0; d < 7; d++) for (const s of ['morning', 'afternoon', 'evening', 'night']) {
      const r = c.schedule(d, s);
      assert.ok(String(r).startsWith('out:') || PLACE[r], c.id + ' 作息地點不存在：' + r);
    }
  }
});
t('樓層圖地點都存在', () => { for (const row of FLOOR) for (const id of row) assert.ok(PLACE[id], id); });
t('階段門檻', () => { assert.equal(stageOf(0).name, '新室友'); assert.equal(stageOf(30).name, '朋友'); assert.equal(stageOf(79).name, '曖昧'); assert.equal(stageOf(80).name, '戀人'); });
t('舊存檔升級：補新角色、不丟資料', () => {
  const old = { me: { name: '小安' }, chars: { baizhi: { aff: 42, log: [], memo: 'x', today: { date: '', gained: 0 } } } };
  const s = migrate(old);
  assert.equal(s.v, SAVE_VERSION); assert.equal(s.chars.baizhi.aff, 42); assert.ok(s.chars.linglong); assert.equal(s.me.name, '小安'); assert.equal(s.settings.adult, true);
  assert.ok(migrate(null).chars.baizhi);
});
t('解析結果卡', () => {
  const c = parseCard('```json\n{"say":"坐下，伸手。","expr":"pout","aff":9,"move":"rooftop","memo":"她熬夜"}\n```');
  assert.equal(c.say, '坐下，伸手。'); assert.equal(c.expr, 'pout'); assert.equal(c.aff, 3); assert.equal(c.move, 'rooftop');
  assert.equal(parseCard('{"say":"嗯","expr":"weird","move":"store"}').expr, 'smile');
  assert.equal(parseCard('{"say":"嗯","move":"store"}').move, null);
  assert.equal(parseCard('純文字回覆').say, '純文字回覆');
});
t('好感每天上限、升級、記憶長度', () => {
  const S = newSave(), c = CHARACTERS[0], now = new Date('2026-12-02T15:00:00');
  S.chars[c.id].aff = 28;
  let fx;
  for (let i = 0; i < 6; i++) fx = applyCard(c, S, { say: '', expr: 'shy', aff: 3, move: null, memo: '約好明天一起煮飯' }, now);
  assert.equal(S.chars[c.id].aff, 38);
  assert.ok(S.chars[c.id].memo.length <= 400);
  const S2 = newSave(); S2.chars[c.id].aff = 29;
  fx = applyCard(c, S2, { say: '', expr: 'smile', aff: 2, move: 'rooftop', memo: '' }, now);
  assert.equal(fx.stageUp.name, '朋友'); assert.equal(fx.moved, 'rooftop');
  assert.equal(whereIs(c, S2, now).at, 'rooftop');
  applyCard(c, S2, { say: '', expr: 'pout', aff: -5, move: null, memo: '' }, now);
  assert.equal(S2.chars[c.id].aff, 26);
});
t('時段與換日', () => {
  assert.equal(slotOf(new Date('2026-12-02T07:00:00')), 'morning');
  assert.equal(slotOf(new Date('2026-12-02T02:00:00')), 'night');
  assert.equal(dayKey(new Date('2026-12-03T02:00:00')), '2026-12-02');
});
t('系統提示詞含現場與尺度', () => {
  const S = newSave(); S.me.at = 'kitchen';
  const p = systemPrompt(CHARACTERS[0], S, new Date('2026-12-02T19:00:00'));
  assert.ok(p.includes('廚房餐廳')); assert.ok(p.includes('成年'));
  S.settings.adult = false;
  assert.ok(systemPrompt(CHARACTERS[0], S).includes('不描寫裸露'));
});
t('地點 id 不重複', () => { assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length); });
console.log('單元測試全部通過：' + n + ' 項');

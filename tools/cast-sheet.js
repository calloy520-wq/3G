#!/usr/bin/env node
/* 角色資料總表：直接從程式讀出來印成一份 Markdown（給人看，不存檔進 repo，所以不會跟程式不一致）
   外觀＝FarmServer.js FARM_CAST_；個性＝FarmServer.js FARM_CARDS_；規則＝Farm.html CAST；世界觀＝FarmServer.js FARM_WORLD_／FARM_LORE_
   用法：node tools/cast-sheet.js > /mnt/project-files/reports/角色總表.md */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'FarmServer.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'Farm.html'), 'utf8');
function grab(name, open, close) {
  const s = src.indexOf('const ' + name + ' = ' + open); if (s < 0) throw new Error('找不到 ' + name);
  const e = src.indexOf('\n' + close + ';', s);
  return eval('(' + src.slice(s + ('const ' + name + ' = ').length, e + 2) + ')');
}
const CAST = grab('FARM_CAST_', '{', '}'), CARDS = grab('FARM_CARDS_', '{', '}'), LORE = grab('FARM_LORE_', '[', ']');
const WORLD = (src.match(/const FARM_WORLD_ = '([^']*)'/) || [])[1] || '';
const rules = {};
html.split('\n').forEach(function (l, i, all) {
  const m = l.match(/^    ([a-z]+): \{ name: '([^']+)', title: '([^']+)', kind:/); if (!m) return;
  const block = all.slice(i, i + 8).join('\n');
  const wed = (block.match(/wed: \{[\s\S]*?text: '([^']*)'/) || [])[1], bonus = (block.match(/bonus: '([^']*)'/) || [])[1];
  rules[m[1]] = { title: m[3], wed: wed || '', bonus: bonus || '' };
});
const out = ['# 角色總表（' + new Date().toISOString().slice(0, 10) + ' 從程式產生）', ''];
Object.keys(CAST).forEach(function (id) {
  const g = CAST[id], c = CARDS[id] || {}, r = rules[id] || {};
  out.push('## ' + g.name + (r.title ? '（' + r.title + '）' : ''), '');
  out.push('- **外觀**：' + g.look, '- **平常衣服**：' + g.outfit);
  ['role:身分', 'persona:人設', 'voice:口吻', 'likes:好惡', 'ties:人際', 'harem:對後宮', 'secret:秘密'].forEach(function (kv) {
    const k = kv.split(':'); if (c[k[0]]) out.push('- **' + k[1] + '**：' + c[k[0]]);
  });
  if (c.stage) out.push('- **各階段**：' + Object.keys(c.stage).map(function (s) { return s + '：' + c.stage[s] + (c.call && c.call[s] ? '（' + c.call[s] + '）' : ''); }).join('；'));
  if (r.wed) out.push('- **結婚條件**：' + r.wed);
  if (r.bonus) out.push('- **婚後加成**：' + r.bonus);
  out.push('');
});
out.push('# 世界觀', '', WORLD, '');
LORE.forEach(function (x) { out.push('- **' + x.n + '**（' + x.w + '；' + x.k.join('、') + '）：' + x.t); });
process.stdout.write(out.join('\n') + '\n');

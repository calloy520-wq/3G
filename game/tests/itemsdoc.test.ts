/* 物品分類正本 docs/物品分類.md 由這支測試從資料產生。加了新東西這支會紅：跑 UPDATE_DOC=1 npx vitest run tests/itemsdoc.test.ts 重新產生，
   並確認新東西的種類（data/cats.ts）、怎麼來（data/goods.ts 的 FROM）、賣哪家店都合理。 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CATS, catItems } from '../src/data/cats';
import { FROM, GOODS } from '../src/data/goods';
import { SHOP_TYPES, TEA_EXTRA, type ShopType } from '../src/data/town';
import { shopTakes } from '../src/core/business';

import { CROPS, isCrop } from '../src/data/crops';
import { ANIMALS, BUGS, FISH, GATHER, SEA_FISH } from '../src/data/nature';
import { FRUITS, WINES } from '../src/data/orchard';
import { HANDCRAFTS, HOME_DISHES, MAT_CRAFTS, RECIPES } from '../src/data/recipes';

const SEASON = ['春', '夏', '秋', '冬'];
const ss = (a: number[]) => (a.length === 4 ? '四季' : a.map((x) => SEASON[x]).join(''));
const need = (n: Record<string, number>) => Object.keys(n).map((k) => (GOODS[k]?.name || k) + ' ' + n[k]).join('＋');
const WATER: Record<string, string> = { river: '農場的河', lake: '後山瀑布潭', cave: '礦坑地下湖' };
const BUGAT: Record<string, string> = { farm: '農場', hill: '後山', beach: '海邊' };
/* 怎麼來：FROM 有寫的照用，沒寫的從資料推（作物季節、魚在哪、配方材料…） */
function fromOf(k: string): string {
  if (FROM[k]) return FROM[k];
  const out: string[] = [];
  if (isCrop(k)) out.push('田裡種（' + ss(CROPS[k].seasons) + '，' + CROPS[k].days + ' 天）');
  if (k in FRUITS) { const f = FRUITS[k as keyof typeof FRUITS]; out.push('果園' + f.tree + '（' + ss(f.seasons) + '當季每天結）'); }
  const fi = FISH.find((f) => f.k === k); if (fi) out.push('釣魚：' + (fi.at || []).map((w) => WATER[w] || w).join('、') + '（' + ss(fi.seasons) + (fi.lv ? '，釣魚 ' + fi.lv + ' 級' : '') + '）');
  const sf = SEA_FISH.find((f) => f.k === k); if (sf) out.push('釣魚：海邊（' + ss(sf.seasons) + (sf.lv ? '，釣魚 ' + sf.lv + ' 級' : '') + '）');
  const bg = BUGS.find((b) => b.k === k); if (bg) out.push('捕蟲網：' + bg.at.map((w) => BUGAT[w] || w).join('、') + '（' + ss(bg.seasons) + '）');
  for (const a of Object.values(ANIMALS)) if (a.product === k) out.push('養' + a.name + '（' + (a.every === 1 ? '每天' : a.every + ' 天一次') + '）');
  for (const g of Object.values(GATHER)) if (g.give === k || g.alt === k) out.push('採集：' + g.name + '（' + ss(g.seasons) + '）');
  if (k.startsWith('h_') && HOME_DISHES[k.slice(2)]) out.push('灶台：' + need(HOME_DISHES[k.slice(2)].need));
  if (k.startsWith('k_') && HANDCRAFTS[k.slice(2)]) out.push('工作台：' + need(HANDCRAFTS[k.slice(2)].need));
  if (k.startsWith('m_') && RECIPES[k.slice(2)]) out.push((GOODS[k].kind === 'craft' ? '工作台' : '灶台') + '（要先研發）：' + need(RECIPES[k.slice(2)].need));
  for (const m of Object.values(MAT_CRAFTS)) if (m.out === k) out.push('工作台：' + need(m.need));
  if (WINES[k]) out.push('酒窖釀：' + (GOODS[WINES[k].from]?.name || WINES[k].from) + ' ' + WINES[k].n + '（' + WINES[k].days + ' 天）');
  return out.join('；');
}
const types = Object.keys(SHOP_TYPES) as ShopType[];
const shopOf = (k: string) => { const t = types.find((x) => shopTakes(x, k)); return t ? SHOP_TYPES[t].name : '不上架'; };
function build(): string {
  const L: string[] = ['# 物品分類正本', '',
    '這份文件由 `tests/itemsdoc.test.ts` 從遊戲資料自動產生，不要手改。背簍分頁、圖鑑、自己店鋪收貨都用同一套 14 類（`src/data/cats.ts`）。', '',
    '## 規則', '',
    '- 每樣東西只屬於一個種類；每個種類只歸一種店；材料類沒有店收，只能放出貨箱。',
    '- 小吃攤：料理、作物、水果、蛋奶肉、食材調味。茶鋪：飲品，另收泡茶材料（' + TEA_EXTRA.map((k) => GOODS[k].name).join('、') + '，這幾樣小吃攤不收）。魚鋪：魚蝦蟹。布莊：布料衣物。珍寶閣：手工藝品、礦石、蟲、草藥、寶物、四季標本。',
    '- 加新東西：①在 `data/goods.ts` 加物品和 `FROM`（怎麼來）；②種類跟 kind 預設不同就在 `data/cats.ts` 的 `CAT_OF` 點名；③跑 `UPDATE_DOC=1 npx vitest run tests/itemsdoc.test.ts` 更新這份文件，看一眼歸類對不對。',
    '- 加工品定價：賣價至少是材料總價的 1.3 倍（`tests/balance1219.test.ts`）。', ''];
  for (const [c, name] of CATS) {
    const ks = catItems(c);
    L.push('## ' + name + '（' + ks.length + ' 樣）', '', '| 物品 | 賣價 | 怎麼來／怎麼做 | 賣哪家店 |', '|---|---|---|---|');
    for (const k of ks) L.push('| ' + GOODS[k].name + ' | ' + GOODS[k].sell + ' | ' + fromOf(k).replace(/\|/g, '／').replace(/\n/g, ' ') + ' | ' + shopOf(k) + ' |');
    L.push('');
  }
  return L.join('\n');
}
it('物品分類正本文件跟資料一致，每樣東西都寫了怎麼來', () => {
  const doc = build(), p = 'docs/物品分類.md';
  if (process.env.UPDATE_DOC) writeFileSync(p, doc);
  expect(Object.keys(GOODS).filter((k) => !fromOf(k)).map((k) => GOODS[k].name)).toEqual([]);
  expect(existsSync(p) && readFileSync(p, 'utf8') === doc, '物品有變：跑 UPDATE_DOC=1 npx vitest run tests/itemsdoc.test.ts 更新 docs/物品分類.md，並檢查新東西的歸類').toBe(true);
});

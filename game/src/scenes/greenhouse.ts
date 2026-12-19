/* 12-19 溫室種花的面板（規則在 core/flowers.ts） */
import { bloomAt, bloomRipe, buyFlowerSeed, flowerStock, pickBlooms, pickText, plantBloom, potCount, seedsHave } from '../core/flowers';
import { moneyText } from '../core/calendar';
import { FLOWERS, FLOWER_YIELD, type FlowerId } from '../data/flowers';
import { closeSheet, h, sheet, toast } from '../ui/ui';
import { btn, icon, live, row, type Host } from './places';

const HOW = '花盆不用澆水，四季都開；開了點任一盆，開好的全部一起收（一盆 ' + FLOWER_YIELD + ' 朵）。花種：路邊的小動物摸摸、餵食時偶爾會給這季的花種（燕子最常叼來），青禾種子鋪也有賣（每季賣那季的花，蘭花四季都有）。';
/* 點花盆：開了就全收；在長就看還要幾天；空的就挑花種 */
export function potTap(g: Host, i: number, act?: (a: string) => void) {
  const S = g.S, b = bloomAt(S, i);
  if (i < 0 || i >= potCount(S)) return;
  if (b && bloomRipe(b)) { const r = pickBlooms(S); act?.('crouch'); toast('🌸 收了 ' + r.n + ' 盆：' + pickText(r)); g.updateHud(); g.save(); return; }
  if (b) { const F = FLOWERS[b.k]; toast(F.ic + ' ' + F.name + '：再 ' + (F.days - b.d) + ' 天開花'); return; }
  const have = seedsHave(S);
  if (!have.length) { sheet('🪴 空花盆', HOW + '\n\n背簍裡還沒有花種。'); return; }
  live('🪴 種花', (body) => {
    body.append(h('p', { class: 'pr' }, HOW));
    const empty = (S.blooms || []).slice(0, potCount(S)).filter((x) => !x).length + Math.max(0, potCount(S) - (S.blooms || []).length);
    for (const f of have) {
      const F = FLOWERS[f], n = S.bag['fseed_' + f] || 0;
      body.append(row(h('span', {}, icon('fseed_' + f), F.name + '花種 ×' + n), F.days + ' 天開・一朵賣 ' + F.sell + ' 文',
        btn('種這盆', () => plant(g, i, f, false, act)),
        ...(n > 1 && empty > 1 ? [btn('空盆全種（' + Math.min(n, empty) + ' 盆）', () => plant(g, i, f, true, act))] : [])));
    }
  });
}
function plant(g: Host, i: number, f: FlowerId, all: boolean, act?: (a: string) => void) {
  const m = plantBloom(g.S, i, f, all); toast(m); if (m.startsWith('種下')) act?.('crouch');
  g.updateHud(); g.save(); closeSheet();
}
/* 種子鋪「樹苗・花木」分頁裡的花種 */
export function flowerSeedRows(g: Host, body: HTMLElement, redraw: () => void) {
  const S = g.S;
  body.append(h('h3', {}, '花種（種在溫室花盆）'));
  if (!S.builds.greenhouse) body.append(h('p', { class: 'pr' }, '花要種在溫室裡：先開墾果園，再到公輸木匠鋪蓋溫室。花種可以先買著。'));
  for (const f of flowerStock(S)) {
    const F = FLOWERS[f];
    body.append(row(h('span', {}, icon('fseed_' + f), F.name + '花種'), moneyText(F.seed) + '・' + F.days + ' 天開・' + (F.season < 0 ? '四季都有' : '這季限定') + '・有 ' + (S.bag['fseed_' + f] || 0),
      btn('買 1', () => { if (!buyFlowerSeed(S, f, 1)) toast('錢不夠'); g.updateHud(); redraw(); }, S.money < F.seed),
      btn('買 5', () => { if (!buyFlowerSeed(S, f, 5)) toast('錢不夠'); g.updateHud(); redraw(); }, S.money < F.seed * 5)));
  }
}

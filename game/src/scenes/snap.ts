/* 「📷 畫這一幕」（她 12-17 要做回來）：對話框右上的相機 → 最近幾句對話＋在場的人＋地點交給 AI 轉成畫面 → 她電腦畫一張。
   一個人用玩家選的立繪畫風（預設 WAI），兩個人以上一律 Anima（WAI 多人會歪）。成人模式才可能畫親密內容；全員成年，不畫幼態、強迫。
   可以順便寫一句「想畫成什麼樣子」。畫好可以重畫、存到手機。伺服器在 scripts/draw.mjs（scene）。 */
import type { GameState } from '../core/state';
import type { Said } from '../ui/dialog';
import { castOf } from '../core/people';
import { FEM } from '../core/allf';
import { genderOf } from '../data/looks';
import { SEASONS, seasonOf } from '../core/calendar';
import { adultOn } from './extra';
import { fetchImg, post, run, until, waiting } from './tailor';
import { h, sheet, toast } from '../ui/ui';

interface Host { S: GameState; }
const PLACE: Record<string, string> = { farm: 'farm field in the countryside', house: 'inside a cozy wooden farmhouse', town: 'ancient chinese town street', beach: 'seaside beach', mine: 'mountain cave', forest: 'forest' };
const model = () => { try { return localStorage.getItem('farm_draw_model') === 'anima' ? 'anima' : 'wai'; } catch { return 'wai'; } };

export function snap(g: Host, lines: Said[]) {
  const S = g.S, ids = [...new Set(lines.map((l) => l.id).filter((x): x is string => !!x && x !== 'me'))];
  const wish = h('input', { type: 'text', maxlength: '60', placeholder: adultOn() ? '可以空著，例如：兩人在床上相擁' : '可以空著，例如：一起看夕陽', class: 'mein' }) as HTMLInputElement;
  const shown = lines.slice(-4).map((l) => h('p', { class: 'pr' }, (l.name ? l.name + '：' : '') + l.t.slice(0, 40)));
  sheet('📷 畫這一幕', h('div', {}, ...shown, h('p', {}, '想畫成什麼樣子（可以空著，畫師會照對話畫）'), wish,
    h('p', { class: 'pr' }, (adultOn() ? '成人模式開著，' : '全年齡模式，') + '畫師是' + (S.name ? '' : '') + '用電腦當場畫的，約 15 秒到 1 分鐘；電腦沒開就畫不了。')), [
    { text: '畫這一幕', cls: 'main', onClick: () => {
      const hr = Math.floor(S.minutes / 60), me = S.me?.on ? S.me.tags : undefined;
      const scene = {
        lines: lines.map((l) => ({ who: l.id || 'narr', t: l.t })), cast: ids, fem: FEM, names: Object.fromEntries(ids.map((id) => [id, castOf(id).name])),
        place: PLACE[S.map] || S.map, time: (hr < 6 || hr >= 19 ? 'night' : hr < 11 ? 'morning' : hr < 17 ? 'daytime' : 'evening') + ', ' + ['spring', 'summer', 'autumn', 'winter'][seasonOf(S.day)],
        wish: wish.value.trim(), me: { name: S.name, g: genderOf(S.look), lookId: S.look, look: me?.look, outfit: me?.outfit, body: me?.body }
      };
      run(async () => {
        const note = waiting('📷 畫這一幕', '送去給畫師了…');
        const r = await post({ scene, adult: adultOn(), model: model() });
        await show(r, note, SEASONS[seasonOf(S.day)]);
      });
      return true;
    } },
    { text: '關閉', cls: 'ghost' }]);
}

async function show(r: { ok: boolean; zh?: string; job?: string }, note: (t: string) => void, _s: string) {
  const zh = r.zh || '';
  const job = await until(r, note), im = await fetchImg(job, 'scene');
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d')!.drawImage(im, 0, 0);
  const url = c.toDataURL('image/jpeg', 0.9);
  const a = h('a', { href: url, download: '桃源鎮_' + Date.now() + '.jpg', class: 'pr' }, '💾 存到手機');
  sheet('📷 ' + (zh || '這一幕'), h('div', {}, h('img', { src: url, alt: zh, class: 'snappic' }), a), [
    { text: '重畫', onClick: () => { run(async () => {
      const note2 = waiting('📷 重畫這一幕', '送去給畫師了…');
      await show({ ...(await post({ job, step: 'scene', model: model() })), zh }, note2, _s);
    }); } },
    { text: '好', cls: 'main', onClick: () => { toast('想留著的話按「存到手機」'); } }]);
}

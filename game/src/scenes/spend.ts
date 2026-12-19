/* 🏮 建設與請客：花錢的地方都收在這一個面板（規則在 core/spend.ts）。鎮長府、醉月酒館都從這裡開 */
import { moneyText } from '../core/calendar';
import { memoNote } from '../core/memo';
import { FEASTS, PROJECTS, feastToday, fundProject, holdFeast, metCount, nextProject, projectCg, projectDone, projectsDone } from '../core/spend';
import { ASSET_BASE } from '../render/images';
import { banner, h, sheet, toast } from '../ui/ui';
import { btn, live, row, type Host } from './places';
import type { Project } from '../core/spend';

/* 完工大圖：剛蓋好時自動播一次，之後在清單按「🖼 看」可以再看 */
function showProject(g: Host, p: Project) {
  sheet(p.ic + ' ' + p.name + '・落成', h('div', { class: 'cg' }, h('img', { src: ASSET_BASE + projectCg(p.k), alt: '' }), h('p', {}, p.scene)), [{ text: '好', cls: 'main' }], () => setTimeout(() => spendPanel(g), 0));
}

export function spendPanel(g: Host, tab = 'build') {
  const S = g.S; let cur = tab;
  live('🏮 建設與請客', (body, redraw) => {
    const tb = (k: string, t: string) => { const b = btn(t, () => { cur = k; redraw(); }); if (k === cur) b.className = 'main'; return b; };
    body.append(h('div', { class: 'modes two' }, tb('build', '🏗 建設桃源鎮'), tb('feast', '🍶 包場請客')));
    body.append(h('p', {}, '手上有 ' + moneyText(S.money) + '。'));
    if (cur === 'build') {
      const nx = nextProject(S);
      body.append(h('p', { class: 'pr' }, '捐錢幫鎮上蓋東西，一項一項來。蓋好鎮上人變多，店裡客人和租金跟著多，聲望也加。已經蓋好 ' + projectsDone(S) + '／' + PROJECTS.length + ' 項。'));
      for (const p of PROJECTS) {
        const done = projectDone(S, p.k), isNext = nx?.k === p.k;
        body.append(row(p.ic + ' ' + p.name + (done ? '　✅' : ''), (done ? '已落成・' : moneyText(p.cost) + '・') + p.desc + '（聲望 +' + p.rep + '、人口 +' + p.pop + '）',
          ...(done ? [btn('🖼 看', () => showProject(g, p))] : [btn(isNext ? '捐錢蓋' : '🔒', () => {
            const e = fundProject(S); if (e) { toast(e); return; }
            memoNote(S, '捐錢' + p.name); g.updateHud(); g.save();
            banner(p.ic + ' ' + p.name + '完工！' + p.done); showProject(g, p);
          }, !isNext || S.money < p.cost)])));
      }
      if (!nx) body.append(h('p', {}, '🎉 該蓋的都蓋了。鎮口立了一塊功德碑，第一個名字就是妳。'));
    } else {
      const used = feastToday(S);
      body.append(h('p', { class: 'pr' }, '在醉月酒館擺席請大家吃飯，一天一次。妳認識的 ' + metCount(S) + ' 個人好感一起加。' + (used ? '今天已經請過了，明天再請。' : '')));
      for (const f of FEASTS) body.append(row(f.ic + ' ' + f.name, moneyText(f.cost) + '・' + f.desc + '・大家好感 +' + f.aff + (f.rep ? '、聲望 +' + f.rep : ''),
        btn('請客', () => {
          const r = holdFeast(S, f.k); if (typeof r === 'string') { toast(r); return; }
          memoNote(S, f.name); g.updateHud(); g.save(); redraw();
          banner(f.ic + ' ' + f.name + '！來了 ' + r + ' 位熟人，吃得滿嘴油，大家好感 +' + f.aff);
        }, used || S.money < f.cost)));
    }
  });
}

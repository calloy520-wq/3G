/* 💞 關係面板（同伴、求婚、工作安排）＋家人與同伴總覽 */
import { JOIN, JOIN_AFF, RING_PRICE, SHOPKEEPERS, SKILL_NAME, WED, WED_AFF, WORK_NAME, type WorkMode } from '../data/bonds';
import { canJoin, canWed, crewPts, heartText, isCrew, isHeartWed, join, partnerOf, propose, setWork, spouses, workOf } from '../core/bonds';
import { isMgr } from '../core/business';
import { castOf, npc } from '../core/people';
import { CAST, ta } from '../data/cast';
import { STAGE_NAME } from '../data/talk/types';
import { stageOf } from '../core/people';
import { banner, closeSheet, h, sheet, toast } from '../ui/ui';
import { btn, live, qhead, row } from './places';
import type { TownHost } from './town';

const nm = (id: string) => castOf(id).name;
const hearts = (aff: number) => '❤️'.repeat(Math.floor(aff / 20)) + '🤍'.repeat(5 - Math.floor(aff / 20));

export function bondPanel(g: TownHost, id: string) {
  const S = g.S;
  live('💞 ' + nm(id), (body, redraw) => {
    const N = npc(S, id), J = JOIN[id], W = WED[id];
    body.append(h('p', {}, hearts(N.aff) + ' ' + N.aff + '・' + (N.married ? '妳的伴侶' : N.joined ? '同伴' : STAGE_NAME[stageOf(N.aff)])));
    if (J) {
      body.append(h('h3', {}, '🧑‍🌾 同伴'));
      if (N.joined || N.married) {
        const mgr = isMgr(S, id);
        body.append(h('p', { class: 'pr' }, mgr ? '現在在妳的店裡當掌櫃，沒空下田。' : (SHOPKEEPERS.includes(id) ? '每天早上開店前來田裡幫忙' : '白天 6～17 點在農場幫忙') + '，力氣 ' + crewPts(S, id) + '（擅長' + J.skill.map((k) => SKILL_NAME[k]).join('、') + '，擅長的事只花一半力氣）。'));
        if (!mgr) body.append(h('div', { class: 'modes' }, ...(Object.keys(WORK_NAME) as WorkMode[]).map((m) => { const b = btn((workOf(S, id) === m ? '✓ ' : '') + WORK_NAME[m], () => { setWork(S, id, m); toast(nm(id) + '：' + WORK_NAME[m] + (m === 'fish' || m === 'bug' ? '（釣魚的白天在海邊、抓蟲的在後山，去那裡找得到人；每天早上把收穫放進妳的背簍；冬天沒蟲就照常下田）' : m === 'wood' || m === 'stone' ? '（白天在後山' + (m === 'wood' ? '南邊樹林' : '北邊石壁下') + '，去那裡找得到人；每天早上把' + (m === 'wood' ? '木料' : '石料') + '放進妳的背簍，一年四季都去）' : '')); g.save(); redraw(); }); if (workOf(S, id) === m) b.className = 'main'; return b; })));
      } else {
        const c = canJoin(S, id);
        body.append(row('邀請' + ta(id) + '當同伴', '好感 ' + JOIN_AFF + '＋' + J.text + '・' + (c.ok ? '可以邀請了' : c.why), btn('邀請', () => {
          const say = join(S, id); if (!say) return;
          g.save(); closeSheet(); setTimeout(() => g.playScene([{ who: id, t: say }], () => { banner('🧑‍🌾 ' + nm(id) + '成了同伴！'); }), 0);
        }, !c.ok)));
      }
    }
    if (W) {
      body.append(h('h3', {}, '💍 成親'));
      if (N.married) body.append(h('p', { class: 'pr' }, '婚後加成：' + W.bonus));
      else {
        const p = partnerOf(id), c = canWed(S, id);
        body.append(h('p', { class: 'pr' }, '條件：好感 ' + WED_AFF + '、' + W.text + '。\n婚後加成：' + W.bonus + (isHeartWed(id) ? '\n真心：' + heartText(S, id) : '') + (c.couple ? '\n' + ta(id) + '和' + nm(p) + '原本就是一對，要兩個一起娶（' + nm(p) + '：好感 ' + npc(S, p).aff + '、' + WED[p].text + '）。' : '')));
        body.append(row('拿出同心結求婚', '手上同心結 ' + (S.ring || 0) + ' 個・' + (c.ok ? ta(id) + '一定會答應' : c.why), btn(c.couple ? '向兩人求婚' : '求婚', () => {
          const r = propose(S, id); if (!r) return;
          g.save(); closeSheet();
          setTimeout(() => g.playScene(r.lines, () => sheet('🎉 成親了！', r.text, [{ text: '好', cls: 'main' }])), 0);
        }, !c.ok)));
      }
    }
  });
}

/* 選單：家人與同伴總覽 */
export function familyPanel(g: TownHost) {
  const S = g.S;
  const sp = spouses(S), crew = Object.keys(S.npc).filter((id) => (S.npc[id].joined || S.npc[id].married) && JOIN[id]);
  const body = h('div');
  body.append(qhead('同伴與成親', '好感 ' + JOIN_AFF + ' 以上可以邀請當同伴（有空來農場幫忙）；好感 ' + WED_AFF + '、各自的條件、一個同心結（香凝閣 ' + RING_PRICE + ' 文）就能求婚。和對方聊天時點「💞 關係」看條件。'));
  if (sp.length) body.append(h('h3', {}, '💍 伴侶'), h('p', {}, sp.map((id) => nm(id) + '：' + WED[id].bonus).join('\n')));
  if (crew.length) {
    body.append(h('h3', {}, '🧑‍🌾 同伴的工作'));
    for (const id of crew) body.append(row(nm(id), isCrew(S, id) ? WORK_NAME[workOf(S, id)] + '・力氣 ' + crewPts(S, id) : '在店裡當掌櫃', btn('安排', () => { closeSheet(); setTimeout(() => bondPanel(g, id), 0); })));
  }
  if (!sp.length && !crew.length) body.append(h('p', {}, '還沒有同伴。多和鎮上的人聊天、送禮吧。'));
  const met = CAST.filter((c) => S.npc[c.id]?.met);
  if (met.length && g.whereNow) {
    body.append(h('details', { class: 'fold' }, h('summary', {}, '📍 大家現在在哪（' + met.length + ' 位）'), h('p', {}, met.map((c) => c.name + '：' + g.whereNow!(c.id)).join('\n'))));
  }
  sheet('💞 家人與同伴', body, [{ text: '關閉', cls: 'ghost' }]);
}

/* 💞 關係面板（同伴、求婚、工作安排）＋家人與同伴總覽 */
import { JOIN, JOIN_AFF, RING_PRICE, SHOPKEEPERS, SKILL_NAME, WED, WED_AFF, WORK_NAME, type WorkMode } from '../data/bonds';
import { canJoin, canMatch, canWed, matchUp, mateOf, crewPts, heartText, isCrew, isHeartWed, join, propose, setWork, spouses, workOf } from '../core/bonds';
import { isMgr, mgrShop, setMgr } from '../core/business';
import { LOTS, SHOP_FAN, SHOP_TYPES } from '../data/town';
import { castOf, npc } from '../core/people';
import { CAST, ta } from '../data/cast';
import { STAGE_NAME } from '../data/talk/types';
import { stageOf } from '../core/people';
import { banner, closeSheet, h, sheet, toast } from '../ui/ui';
import { btn, live, qhead, row } from './places';
import type { TownHost } from './town';

const nm = (id: string) => castOf(id).name;
const hearts = (aff: number) => '❤️'.repeat(Math.floor(aff / 20)) + '🤍'.repeat(5 - Math.floor(aff / 20));

export function bondPanel(g: TownHost, id: string, back?: () => void) {
  const S = g.S;
  const ex = back ? [{ text: '← 上一頁', onClick: () => { setTimeout(back, 0); } }] : [];
  live('💞 ' + nm(id), (body, redraw) => {
    const N = npc(S, id), J = JOIN[id], W = WED[id];
    body.append(h('p', {}, hearts(N.aff) + ' ' + N.aff + '・' + (N.married ? '妳的伴侶' : N.joined ? '同伴' : STAGE_NAME[stageOf(N.aff)])));
    if (g.whereNow && g.goToPerson) body.append(goRow(g, id));
    if (J) {
      body.append(h('h3', {}, '🧑‍🌾 同伴'));
      if (N.joined || N.married) {
        const mgr = isMgr(S, id);
        body.append(h('p', { class: 'pr' }, mgr ? '現在在妳的店裡當掌櫃，沒空下田。' : (SHOPKEEPERS.includes(id) ? '每天早上開店前來田裡幫忙' : '白天 6～17 點在農場幫忙') + '，力氣 ' + crewPts(S, id) + '（擅長' + J.skill.map((k) => SKILL_NAME[k]).join('、') + '，擅長的事只花一半力氣）。'));
        body.append(workModes(g, id, redraw));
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
        const p = mateOf(S, id), c = canWed(S, id), mt = canMatch(S, id);
        body.append(h('p', { class: 'pr' }, '條件：好感 ' + WED_AFF + '、' + W.text + '。\n婚後加成：' + W.bonus + (isHeartWed(id) ? '\n真心：' + heartText(S, id) : '') + (c.couple ? '\n' + ta(id) + '和' + nm(p) + '原本就是一對，要兩個一起娶（' + nm(p) + '：好感 ' + npc(S, p).aff + '、' + WED[p].text + '）。' : '')));
        if (mt.show) body.append(row('💞 幫' + ta(id) + '和' + nm(mt.mate) + '牽紅線', (mt.ok ? '兩人會變成一對' : mt.why) + '。牽了之後兩人會牽手散步、有戀人劇情，要娶就得兩個一起娶（多一份加成）；不牽就各自單身、可以單獨娶。', btn('牽紅線', () => {
          const L = matchUp(S, id); if (!L) return;
          g.save(); closeSheet(); setTimeout(() => g.playScene(L, () => bondPanel(g, id)), 0);
        }, !mt.ok)));
        body.append(row('拿出同心結求婚', '手上同心結 ' + (S.ring || 0) + ' 個・' + (c.ok ? ta(id) + '一定會答應' : c.why), btn(c.couple ? '向兩人求婚' : '求婚', () => {
          const r = propose(S, id); if (!r) return;
          g.save(); closeSheet();
          setTimeout(() => g.playScene(r.lines, () => sheet('🎉 成親了！', r.text, [{ text: '好', cls: 'main' }])), 0);
        }, !c.ok)));
      }
    }
  }, ex);
}

/* 📍 現在在哪＋一鍵傳送到身邊（12-18 她要） */
function goRow(g: TownHost, id: string) {
  return row('📍 ' + nm(id), g.whereNow!(id), btn('✨ 傳送過去', () => { closeSheet(); setTimeout(() => g.goToPerson!(id), 0); }));
}

/* 同伴工作的按鈕（關係面板和總覽共用；按了就地重畫，不用跳頁）。掌櫃也能直接換回下田，或調去顧別間店 */
const shopLabel = (S: TownHost['S'], k: string) => '顧' + (LOTS[k]?.name || '店') + (SHOP_TYPES[S.shops[k].type] ? '（' + SHOP_TYPES[S.shops[k].type].name + '）' : '');
export const jobText = (S: TownHost['S'], id: string) => { const k = mgrShop(S, id); return k ? '顧' + (LOTS[k]?.name || '店') : WORK_NAME[workOf(S, id)]; };
function workModes(g: TownHost, id: string, redraw: () => void) {
  const S = g.S, shop = mgrShop(S, id);
  const farm = (Object.keys(WORK_NAME) as WorkMode[]).map((m) => { const on = !shop && workOf(S, id) === m; const b = btn((on ? '✓ ' : '') + WORK_NAME[m], () => { if (shop) setMgr(S, shop, ''); setWork(S, id, m); toast(nm(id) + '：' + (shop ? '不顧店了，' : '') + WORK_NAME[m] + (m === 'fish' || m === 'bug' ? '（釣魚的白天在海邊、抓蟲的在後山，去那裡找得到人；每天早上把收穫放進妳的背簍；冬天沒蟲就照常下田）' : m === 'wood' || m === 'stone' ? '（白天在後山' + (m === 'wood' ? '南邊樹林' : '北邊石壁下') + '，去那裡找得到人；每天早上把' + (m === 'wood' ? '木料' : '石料') + '放進妳的背簍，一年四季都去）' : m === 'animal' ? '（每天一早餵草料、摸摸、收蛋奶毛和蜂蜜，放進妳的背簍；蓋了收集箱就照舊收進收集箱；草料不夠會自己去割一點。每隻花 0.5 力氣，擅長的一半）' : m === 'auto' ? '（早上有剩的力氣會順手照顧動物，其他時間顧田、開墾）' : '')); g.save(); redraw(); }); if (on) b.className = 'main'; return b; });
  const shops = Object.keys(S.shops).map((k) => { const on = shop === k, who = S.shops[k].mgr; const b = btn((on ? '✓ ' : '') + shopLabel(S, k) + ((SHOP_FAN[id] || []).includes(S.shops[k].type) ? '★' : ''), () => { setMgr(S, k, id); toast(nm(id) + '去' + shopLabel(S, k) + (who && who !== id ? '，' + nm(who) + '回農場幫忙' : '')); g.save(); redraw(); }, on); if (on) b.className = 'main'; return b; });
  return h('div', {}, h('div', { class: 'modes' }, ...farm), ...(shops.length ? [h('div', { class: 'modes two' }, ...shops)] : []));
}

/* 選單：家人與同伴總覽（back＝回選單；同伴工作直接在這頁改，可以連續指派） */
export function familyPanel(g: TownHost, back?: () => void) {
  const S = g.S;
  const self = () => familyPanel(g, back);
  const sp = spouses(S), crew = Object.keys(S.npc).filter((id) => (S.npc[id].joined || S.npc[id].married) && JOIN[id]);
  const body = h('div');
  let open = '';   /* 正在選工作的那位（點名字旁的工作按鈕展開，選好自動收起） */
  const redraw = () => sheet('💞 家人與同伴', draw(), btns);
  const draw = () => {
    body.innerHTML = '';
    body.append(qhead('同伴與成親', '好感 ' + JOIN_AFF + ' 以上可以邀請當同伴（有空來農場幫忙）；好感 ' + WED_AFF + '、各自的條件、一個同心結（香凝閣 ' + RING_PRICE + ' 文）就能求婚。和對方聊天時點「💞 關係」看條件。'));
    if (sp.length) body.append(h('h3', {}, '💍 伴侶'), h('p', {}, sp.map((id) => nm(id) + '：' + WED[id].bonus).join('\n')));
    if (crew.length) {
      body.append(h('h3', {}, '🧑‍🌾 同伴的工作'), h('p', { class: 'pr' }, '點工作按鈕就能換，換好留在這頁，可以一個接一個排；「✨ 傳送」直接到對方身邊。'));
      for (const id of crew) {
        const pick = btn(jobText(S, id) + (open === id ? ' ▴' : ' ▾'), () => { open = open === id ? '' : id; redraw(); });
        pick.className = 'main';
        body.append(row(nm(id), isCrew(S, id) ? '力氣 ' + crewPts(S, id) : '在店裡當掌櫃', pick, ...(g.goToPerson ? [btn('✨ 傳送', () => { closeSheet(); setTimeout(() => g.goToPerson!(id), 0); })] : []), btn('💞 詳情', () => { closeSheet(); setTimeout(() => bondPanel(g, id, self), 0); })));
        if (open === id) body.append(workModes(g, id, () => { open = ''; redraw(); }));
      }
    }
    if (!sp.length && !crew.length) body.append(h('p', {}, '還沒有同伴。多和鎮上的人聊天、送禮吧。'));
    const met = CAST.filter((c) => S.npc[c.id]?.met);
    if (met.length && g.whereNow && g.goToPerson) {
      body.append(h('details', { class: 'fold' }, h('summary', {}, '📍 大家現在在哪・點「傳送過去」直接到身邊（' + met.length + ' 位）'), ...met.map((c) => goRow(g, c.id))));
    }
    return body;
  };
  const btns = [...(back ? [{ text: '← 上一頁', onClick: () => { setTimeout(back, 0); } }] : []), { text: '關閉', cls: 'ghost' }];
  redraw();
}

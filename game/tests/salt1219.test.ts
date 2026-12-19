import { describe, expect, it } from 'vitest';
import { weatherOf } from '../src/core/calendar';
import { ARRIVE, arriveGuide } from '../src/core/guide';
import { migrate, newGame, SAVE_VERSION } from '../src/core/state';
import { doGather, hasSaltPan, saltPan } from '../src/core/wild';
import { inventTech } from '../src/core/workshop';
import { RESEARCH_SCENE, TECHS } from '../src/data/recipes';
import { buildBeach } from '../src/world/wildMaps';

/* 12-19 她：保留穿越者的力量——曬鹽要研發才有、下雨不能收；不影響已經在玩的存檔。第一次到後山、海邊要有人引導 */
const rainy = (from: number) => { let d = from; while (weatherOf(d) !== 'rain') d++; return d; };
const sunny2 = (from: number) => { let d = from; while (weatherOf(d) === 'rain' || weatherOf(d + 1) === 'rain') d++; return d; };

describe('曬鹽法', () => {
  it('新遊戲沒有鹽池：點了只有提示，不扣體力、不記東西', () => {
    const S = newGame('a', 'player', 3), M = buildBeach(), k = Number(Object.keys(M.spots!).find((x) => M.spots![+x] === 'pan'));
    const st = S.energy, r = doGather(S, M, k);
    expect(hasSaltPan(S)).toBe(false); expect(r.msg).toContain('曬鹽法'); expect(r.tool).toBeFalsy(); expect(S.energy).toBe(st); expect(S.saltpans).toEqual({});
  });
  it('研究台研發：認識林翠微、好感 10、1500 文，有短劇', () => {
    const S = newGame('a', 'player', 3); S.money = 5000;
    expect(inventTech(S, 'salt')).not.toBeNull();
    S.npc.cuiwei = { ...(S.npc.cuiwei || {}), met: true, aff: 10 } as never;
    expect(inventTech(S, 'salt')).toBeNull(); expect(S.money).toBe(3500); expect(hasSaltPan(S)).toBe(true);
    expect(TECHS.salt.cost).toBeLessThanOrEqual(3000); expect(RESEARCH_SCENE.salt.length).toBeGreaterThan(2);
  });
  it('下雨天不能倒也不能收，鹽留到放晴', () => {
    const S = newGame('a', 'player', 3); S.tech.push('salt');
    S.day = rainy(2); expect(saltPan(S, 1)).toContain('下雨'); expect(S.saltpans[1]).toBeUndefined();
    S.day = sunny2(S.day); expect(saltPan(S, 1)).toContain('倒好海水');
    const put = S.day; S.day = rainy(put + 1); expect(saltPan(S, 1)).toContain('放晴'); expect(S.saltpans[1]).toBe(put); expect(S.bag.salt || 0).toBe(0);
    while (weatherOf(S.day) === 'rain') S.day++; expect(saltPan(S, 1)).toContain('收到鹽');
  });
  it('舊存檔：一律當作已經會曬鹽，曬到一半的照舊', () => {
    const S = newGame('a', 'player', 3) as unknown as Record<string, unknown>; S.v = 5; S.saltpans = { 3: 1 }; S.day = 9;
    const N = migrate(JSON.parse(JSON.stringify(S)));
    expect(N.v).toBe(SAVE_VERSION); expect(N.tech).toContain('salt'); expect(N.saltpans[3]).toBe(1);
    expect(migrate(JSON.parse(JSON.stringify(N))).tech.filter((x) => x === 'salt').length).toBe(1);
    expect(migrate(JSON.parse(JSON.stringify(newGame('b', 'player', 3)))).tech).not.toContain('salt');   /* 新開的檔不送 */
  });
});

describe('第一次到新地方', () => {
  it('後山、海邊、礦坑各講一次；去過的舊存檔不打擾', () => {
    const S = newGame('a', 'player', 3);
    for (const m of ['hill', 'beach', 'mine']) { const L = arriveGuide(S, m); expect(L?.length, m).toBeGreaterThanOrEqual(2); expect(arriveGuide(S, m)).toBeNull(); }
    const O = newGame('b', 'player', 3); O.hill = { day: 1, gat: {}, mine: {}, herb: {}, deb: {}, finds: {} }; O.beach = O.hill;
    expect(arriveGuide(O, 'hill')).toBeNull(); expect(arriveGuide(O, 'beach')).toBeNull(); expect(arriveGuide(O, 'mine', false)).toBeNull();
    expect(arriveGuide(O, 'village')).toBeNull();
  });
  it('海邊：還沒研發時主角自己想到曬鹽；研發過就不提', () => {
    const S = newGame('a', 'player', 3);
    expect(ARRIVE.beach(S).some(([w, t]) => w === 'me' && t.includes('研究台'))).toBe(true);
    S.tech.push('salt'); expect(ARRIVE.beach(S).some(([w]) => w === 'me')).toBe(false);
  });
  it('台詞不長', () => { const S = newGame('a', 'player', 3); for (const k of Object.keys(ARRIVE)) { const L = ARRIVE[k](S); expect(L.length).toBeLessThanOrEqual(4); for (const [, t] of L) expect(t.length).toBeLessThanOrEqual(70); } });
});

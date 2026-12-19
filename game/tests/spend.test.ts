import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FEASTS, PROJECTS, feastToday, fundProject, holdFeast, nextProject, projectsDone } from '../src/core/spend';
import { migrate, newGame } from '../src/core/state';
import { townPop } from '../src/core/town';

/* 12-19 她：要有地方讓玩家爽爽花錢 */
describe('捐錢建設桃源鎮', () => {
  it('照順序蓋、錢不夠不扣、蓋好加聲望和人口', () => {
    const S = newGame('a', 'player', 3); S.money = 100;
    expect(fundProject(S)).toBe('錢不夠'); expect(S.money).toBe(100); expect(projectsDone(S)).toBe(0);
    S.money = 5000000; const pop0 = townPop(S), rep0 = S.rep || 0;
    expect(nextProject(S)?.k).toBe('bridge'); expect(fundProject(S)).toBeNull();
    expect(S.money).toBe(5000000 - PROJECTS[0].cost); expect(townPop(S)).toBeGreaterThan(pop0); expect(S.rep).toBeGreaterThan(rep0);
    while (nextProject(S)) expect(fundProject(S)).toBeNull();
    expect(projectsDone(S)).toBe(PROJECTS.length); expect(fundProject(S)).toBe('都蓋好了');
    expect(S.money).toBe(5000000 - PROJECTS.reduce((a, p) => a + p.cost, 0));
    const N = migrate(JSON.parse(JSON.stringify(S))); expect(projectsDone(N)).toBe(PROJECTS.length);   /* 存檔讀回來還在 */
  });
  it('價錢一項比一項貴', () => { for (let i = 1; i < PROJECTS.length; i++) expect(PROJECTS[i].cost).toBeGreaterThan(PROJECTS[i - 1].cost); });
});
describe('包場請客', () => {
  it('一天一次、只加認識的人、好感不超過 100', () => {
    const S = newGame('a', 'player', 3); S.money = 100000;
    S.npc.mayor = { met: true, aff: 99 } as never; S.npc.seed = { met: true, aff: 10 } as never; S.npc.smith = { met: false, aff: 0 } as never;
    expect(holdFeast(S, 'grand')).toBe(2); expect(S.npc.mayor.aff).toBe(100); expect(S.npc.seed.aff).toBe(13); expect(S.npc.smith.aff).toBe(0);
    expect(S.money).toBe(100000 - FEASTS[2].cost); expect(feastToday(S)).toBe(true);
    expect(typeof holdFeast(S, 'small')).toBe('string'); expect(S.money).toBe(100000 - FEASTS[2].cost);
    S.day++; S.money = 10; expect(holdFeast(S, 'small')).toBe('錢不夠'); S.money = 3000; expect(holdFeast(S, 'small')).toBe(2);
  });
  it('每項建設都有完工大圖和一段話', async () => {
    const { PROJECTS, projectCg } = await import('../src/core/spend');
    for (const p of PROJECTS) { expect(existsSync('../assets/' + projectCg(p.k)), p.k).toBe(true); expect(p.scene.length).toBeGreaterThan(20); }
  });
  it('蓋好的建設長在鎮上：有圖、蓋好才擋路、不壓到房子和大路', async () => {
    const { PROJECTS, PROJECT_SITES, projectAt, projectProps } = await import('../src/core/spend');
    const { buildVillage } = await import('../src/world/villageMap');
    const { newGame } = await import('../src/core/state');
    const M = buildVillage(), S = newGame('a', 'player', 1);
    expect(projectProps(S)).toEqual([]); expect(projectAt(S, 42, 27)).toBeNull();
    for (const p of PROJECTS) {
      expect(existsSync('../assets/props/pj_' + p.k + '.webp'), p.k).toBe(true);
      for (const [x0, y0, x1, y1] of PROJECT_SITES[p.k].solid) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const t = M.tiles[y * M.w + x]; expect(['g', 'q', 't', 'y'].includes(t), p.k + ' ' + x + ',' + y + ' ' + t).toBe(true); expect(M.bldAt[y * M.w + x]).toBeUndefined();
      }
      S.story['pj_' + p.k] = 1;
    }
    expect(projectProps(S).length).toBe(12); expect(projectAt(S, 42, 27)?.k).toBe('stage'); expect(projectAt(S, 28, 28)).toBeNull();   /* 門樓中間可以走 */
  });
});

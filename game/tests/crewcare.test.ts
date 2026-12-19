import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { npc } from '../src/core/people';
import { CARE_COST, careAnimals, crewAnimals, findTask, join, setWork } from '../src/core/bonds';
import { newAnimal } from '../src/core/animals';
import { nextDay } from '../src/core/day';
import { WORK_NAME } from '../src/data/bonds';

const crew = (S: ReturnType<typeof newGame>, id: string, mode: 'animal' | 'auto' | 'field') => { const N = npc(S, id); N.met = true; N.aff = 60; join(S, id); setWork(S, id, mode); };

describe('同伴照顧動物（12-18）', () => {
  it('有這個工作、不會跑去下田', () => {
    expect(WORK_NAME.animal).toBe('照顧動物');
    const S = newGame('a', 'player', 1); crew(S, 'doctor', 'animal');
    S.debris[0] = 'weed';
    expect(findTask(S, 'doctor', 20, 14)).toBeNull();
  });
  it('餵、摸、收產物和蛋進背簍；擅長的只花一半力氣', () => {
    const S = newGame('a', 'player', 1); crew(S, 'ranch', 'animal');
    const cow = newAnimal('cow', '牛1'); cow.ready = true; S.animals.push(cow, newAnimal('chicken', '雞1'));
    S.nest = 3; S.bag.grass = 5;
    const L = careAnimals(S, 'ranch')!;
    expect(L.fed).toBe(2); expect(L.petted).toBe(2);
    expect(S.bag.egg).toBe(3); expect(S.bag.milk).toBeGreaterThanOrEqual(1); expect(S.nest).toBe(0);
    expect(S.bag.grass).toBe(3); expect(S.animals.every((a) => a.fed && a.petted && !a.ready)).toBe(true);
    expect(npc(S, 'ranch').used).toBe(3 * CARE_COST / 2);   // 雞窩 1 次＋2 隻
  });
  it('草料不夠自己去割，不會讓動物餓', () => {
    const S = newGame('a', 'player', 1); crew(S, 'doctor', 'animal');
    S.animals.push(newAnimal('cow', '牛1'), newAnimal('sheep', '羊1')); S.bag.grass = 0;
    const lines = crewAnimals(S);
    expect(S.animals.every((a) => a.fed)).toBe(true);
    expect(lines.join('')).toContain('割了 2 份草料');
  });
  it('蓋了收集箱就不搶收集箱；看著辦用剩下力氣順手做', () => {
    const S = newGame('a', 'player', 1); crew(S, 'doctor', 'auto'); S.builds.collector = 1;
    const cow = newAnimal('cow', '牛1'); cow.ready = true; S.animals.push(cow); S.bag.grass = 2;
    const lines = crewAnimals(S);
    expect(cow.ready).toBe(true); expect(cow.fed).toBe(true); expect(lines[0]).toContain('白芷');
  });
  it('力氣用完就停；只顧田的人不碰動物', () => {
    const S = newGame('a', 'player', 1); crew(S, 'doctor', 'field');
    S.animals.push(newAnimal('cow', '牛1'));
    expect(crewAnimals(S)).toEqual([]);
    setWork(S, 'doctor', 'animal');
    for (let i = 0; i < 30; i++) S.animals.push(newAnimal('chicken', '雞' + i));
    S.bag.grass = 99; crewAnimals(S);
    expect(S.animals.filter((a) => a.fed).length).toBe(Math.ceil(7 / CARE_COST));
  });
  it('換日早報寫出誰照顧了，隔天好感有加', () => {
    const S = newGame('a', 'player', 1);
    const a = newAnimal('cow', '牛1'); S.animals.push(a, newAnimal('sheep', '羊1')); S.bag.grass = 3;
    crew(S, 'cuiwei', 'animal'); expect(npc(S, 'cuiwei').joined).toBe(true);
    const r1 = nextDay(S, false);
    expect(r1.lines.join('\n')).toContain('林翠微一早去照顧動物');
    const love = a.love; nextDay(S, false);
    expect(a.love).toBe(love + 3);   // 吃飽 +1、摸過 +2
  });
});

describe('換地圖同伴照樣做（12-18）', () => {
  it('妳在鎮上時，下田的同伴每 1.5 秒照樣做一件', async () => {
    const { stepCrew } = await import('../src/scenes/crew');
    const { idx, fieldCells } = await import('../src/world/farmMap');
    const S = newGame('a', 'player', 1); crew(S, 'xiangning', 'auto');
    const cells = fieldCells(false).slice(0, 3);
    for (const [x, y] of cells) S.plots[idx(x, y)] = { till: true, crop: 'cabbage', grown: 0, wet: false } as never;
    S.debris = {}; S.map = 'village'; S.minutes = 9 * 60;
    expect(npc(S, 'xiangning').joined).toBe(true);
    for (let i = 0; i < 10; i++) stepCrew(S, 0.5, () => {});
    expect(cells.every(([x, y]) => S.plots[idx(x, y)].wet)).toBe(true);
  });
  it('蜂箱也照顧：擺好的收蜜、早報寫幾箱；收著沒擺的不算（12-19）', () => {
    const S = newGame('a', 'player', 1); crew(S, 'doctor', 'animal');
    const b1 = newAnimal('bee', '蜂1'), b2 = newAnimal('bee', '蜂2'); b1.ready = true; b2.bag = true; S.animals.push(b1, b2);
    const lines = crewAnimals(S);
    expect(S.bag.honey).toBeGreaterThanOrEqual(1); expect(b1.ready).toBe(false); expect(b1.petted).toBe(true); expect(b2.petted).toBe(false);
    expect(lines[0]).toContain('顧了 1 箱蜂箱'); expect(lines[0]).not.toContain('摸了');
  });
});

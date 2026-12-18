/* 12-18 她要蜂箱變擺設：買了收進布置、自己擺（沒有上限）、擺好才釀蜜、點了收蜂蜜；舊存檔的蜂箱照舊在原地 */
import { describe, expect, it } from 'vitest';
import { migrate, newGame } from '../src/core/state';
import { animalsMorning, animalsOn, buyAnimal, kindCap, sellAnimal, touchAnimal } from '../src/core/animals';
import { decorHave, decorKeys, pickDecor, placeDecor } from '../src/core/workshop';
import { animalAt, stepAnimals } from '../src/scenes/critters';
import { buildFarm } from '../src/world/farmMap';

const G = () => { const S = newGame('測', 'player', 1); S.money = 1e7; S.day = 1; return S; };

describe('蜂箱是自己擺的擺設', () => {
  it('買了收進布置，不出現在農場，也不會釀蜜；沒有上限', () => {
    const S = G();
    for (let i = 0; i < 6; i++) expect(buyAnimal(S, 'bee')).toBeNull();
    expect(kindCap(S, 'bee')).toBe(Infinity);
    expect(decorHave(S, 'beehive')).toBe(6);
    expect(decorKeys(S)).toContain('beehive');
    expect(animalsOn(S, 'farm').filter((a) => a.kind === 'bee')).toHaveLength(0);
    for (let d = 0; d < 4; d++) animalsMorning(S);
    expect(S.animals.some((a) => a.kind === 'bee' && a.ready)).toBe(false);
  });
  it('擺好之後站在那格、會釀蜜、點了收蜂蜜；收回又回到布置；賣掉擺設也拿掉', () => {
    const S = G(); buyAnimal(S, 'bee'); buyAnimal(S, 'bee');
    expect(placeDecor(S, 'farm', 30, 13, 'beehive')).toBe(true);
    expect(placeDecor(S, 'farm', 30, 13, 'beehive')).toBe(false);   /* 同一格不能疊 */
    expect(decorHave(S, 'beehive')).toBe(1);
    const M = buildFarm(1, {});
    stepAnimals(S, M, 0.1);
    const bee = animalAt(S, M, 30, 13)!;
    expect(bee?.kind).toBe('bee');
    animalsMorning(S); animalsMorning(S);
    expect(bee.ready).toBe(true);
    const before = S.bag.honey || 0; touchAnimal(S, bee);
    expect((S.bag.honey || 0)).toBeGreaterThan(before);
    expect(pickDecor(S, 'farm', 30, 13)).toBe('beehive');
    expect(decorHave(S, 'beehive')).toBe(2);
    expect(placeDecor(S, 'farm', 10, 6, 'beehive')).toBe(true);
    sellAnimal(S, S.decor.find((d) => d.k === 'beehive')!.id!);
    expect(S.decor.some((d) => d.k === 'beehive')).toBe(false);
  });
  it('舊存檔的蜂箱：還是在農場、照常釀蜜，第一次到農場就幫她擺在原本那格，之後可以收回再擺', () => {
    const S = G();
    S.animals.push({ id: 'old1', kind: 'bee', name: '蜂箱1', love: 30, fed: false, petted: false, ready: true, days: 0, baby: 0 });
    const T = migrate(JSON.parse(JSON.stringify(S)));
    expect(animalsOn(T, 'farm').map((a) => a.id)).toContain('old1');
    const M = buildFarm(1, {});
    stepAnimals(T, M, 0.1);
    const d = T.decor.find((o) => o.id === 'old1')!;
    expect(d).toBeTruthy();
    expect(animalAt(T, M, d.x, d.y)?.id).toBe('old1');
    expect(T.animals.find((a) => a.id === 'old1')!.ready).toBe(true);
    expect(pickDecor(T, d.m, d.x, d.y)).toBe('beehive');
    expect(decorHave(T, 'beehive')).toBe(1);
    const U = migrate(JSON.parse(JSON.stringify(T)));
    expect(decorHave(U, 'beehive')).toBe(1);
  });
});

describe('蜂箱也能自己做', () => {
  it('合成書用木料、竹子、野花做，做好收進布置；材料不夠做不出來', async () => {
    const { makeHive } = await import('../src/core/workshop');
    const { HIVE_CRAFT } = await import('../src/data/recipes');
    const S = G();
    expect(makeHive(S)).toBe(0);
    for (const k of Object.keys(HIVE_CRAFT)) S.bag[k] = HIVE_CRAFT[k] * 2;
    expect(makeHive(S)).toBe(1); expect(makeHive(S)).toBe(1); expect(makeHive(S)).toBe(0);
    expect(decorHave(S, 'beehive')).toBe(2);
    expect(S.bag.wood || 0).toBe(0);
  });
});

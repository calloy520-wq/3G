import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { animalSound, bonusChance, canTouch, buyAnimal, loveBonus, touchAnimal } from '../src/core/animals';
import { collectMorning } from '../src/core/idle';

const G = () => { const S = newGame('a', 'player', 7); S.money = 99999; S.builds = { ...(S.builds || {}), fold: 1 } as never; return S; };

describe('動物互動與好感多收（12-18）', () => {
  it('好感 50 以下不多收，100 一定多收', () => {
    expect(bonusChance(40)).toBe(0); expect(bonusChance(100)).toBe(1);
    const a = { love: 49 } as never; expect(loveBonus(a, 0)).toBe(0);
    expect(loveBonus({ love: 100 } as never, 0.999)).toBe(1);
  });
  it('擠奶有各自台詞；好感滿多拿一份', () => {
    const S = G(); buyAnimal(S, 'cow'); const cow = S.animals.find((a) => a.kind === 'cow')!;
    cow.ready = true; cow.love = 100;
    const t = touchAnimal(S, cow); expect(t).toContain('牛奶×2'); expect(S.bag.milk).toBe(2);
    cow.ready = true; cow.love = 10; touchAnimal(S, cow); expect(S.bag.milk).toBe(3);
  });
  it('剪羊毛、摸摸會依好感換說法，餓了會討吃', () => {
    const S = G(); buyAnimal(S, 'sheep'); const sh = S.animals.find((a) => a.kind === 'sheep')!;
    sh.ready = true; expect(touchAnimal(S, sh)).toContain('羊毛');
    sh.love = 10; expect(touchAnimal(S, sh)).toContain('還有點怕生');
    expect(touchAnimal(S, sh)).toContain('飼料槽');
    sh.love = 80; expect(animalSound(sh)).toMatch(/咩/);
  });
  it('收集箱也算好感多收', () => {
    const S = G(); buyAnimal(S, 'cow'); const cow = S.animals.find((a) => a.kind === 'cow')!;
    cow.ready = true; cow.love = 100; (S.builds as Record<string, number>).collector = 1;
    collectMorning(S); expect(S.collect.milk).toBe(2);
  });
  it('蓋了自動飼料槽、草料倉有料：白天點動物不會說在看空飼料槽（她 12-18 回報）', () => {
    const S = G(); buyAnimal(S, 'cow'); const cow = S.animals.find((a) => a.kind === 'cow')!;
    (S.builds as Record<string, number>).feeder = 1; S.silo = 5; cow.petted = true;
    const t = touchAnimal(S, cow); expect(t).not.toContain('空'); expect(t).toContain('晚上會吃');
    S.silo = 0; expect(touchAnimal(S, cow)).toContain('飼料槽放');
  });
});

describe('頭上愛心＝點了有東西或加好感（她 12-18）', () => {
  it('沒摸過且好感未滿、或有產物才有愛心', () => {
    const S = G(); buyAnimal(S, 'cow'); const cow = S.animals.find((a) => a.kind === 'cow')!;
    cow.love = 10; cow.petted = false; cow.ready = false;
    expect(canTouch(cow)).toBe(true);
    touchAnimal(S, cow); expect(canTouch(cow)).toBe(false);
    cow.ready = true; expect(canTouch(cow)).toBe(true);
    touchAnimal(S, cow); expect(canTouch(cow)).toBe(false);
    cow.love = 100; cow.petted = false; expect(canTouch(cow)).toBe(false);
  });
});

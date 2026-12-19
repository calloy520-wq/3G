import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { newGame } from '../src/core/state';
import { FROM, GOODS } from '../src/data/goods';
import { ANIMALS, ANIMAL_SELL, BUGS, FISH, PRODUCT_EMOJI, SEA_FISH } from '../src/data/nature';
import { ICONS } from '../src/data/icons';
import { WILD } from '../src/data/wildlife';
import { touchWild, wildHere, wildMet } from '../src/core/wildlife';
import { animalsMorning, buyAnimal, touchAnimal } from '../src/core/animals';
import { ANIMAL_HARVEST, ANIMAL_HUNGRY, ANIMAL_PET, ANIMAL_SOUND } from '../src/data/animalTalk';

const NEW_FISH = ['fish_bitterling', 'fish_snakehead', 'fish_burbot', 'fish_rivershrimp', 'fish_anchovy', 'fish_cuttle', 'fish_saury', 'fish_mullet', 'seacucumber', 'fish_oarfish'];
const NEW_BUGS = ['bug_bumblebee', 'bug_inchworm', 'bug_tigerbeetle', 'bug_mayfly', 'bug_shieldbug', 'bug_bellcricket', 'bug_bagworm', 'bug_winterlady', 'bug_springtail', 'bug_snowfly', 'bug_sandhopper', 'bug_seaangel'];
const NEW_PETS = ['goose', 'rabbit', 'pigeon'] as const;
const asset = (p: string) => existsSync(new URL('../../assets/' + p, import.meta.url));

describe('12-19 更多蟲、魚、動物', () => {
  it('新魚新蟲都有名字、價錢、哪裡拿、圖示', () => {
    const all = [...FISH, ...SEA_FISH].map((f) => f.k), bugs = BUGS.map((b) => b.k);
    for (const k of NEW_FISH) { expect(all, k).toContain(k); expect(GOODS[k].kind, k).toBe('fish'); }
    for (const k of NEW_BUGS) { expect(bugs, k).toContain(k); expect(GOODS[k].kind, k).toBe('bug'); }
    for (const k of [...NEW_FISH, ...NEW_BUGS, 'goose_egg', 'rabbit_fur', 'pigeon_egg']) {
      expect(GOODS[k].sell, k).toBeGreaterThan(0); expect(FROM[k], k).toBeTruthy(); expect(ICONS.has(k), k).toBe(true); expect(asset('icons/i_' + k + '.webp'), k).toBe(true);
    }
  });
  it('冬天、春天的蟲補起來了：每季至少 10 種', () => {
    for (const s of [0, 1, 2, 3]) expect(BUGS.filter((b) => b.seasons.includes(s)).length, '季 ' + s).toBeGreaterThanOrEqual(10);
  });
  it('新牲畜住雞舍、會出產物，台詞都有', () => {
    for (const k of NEW_PETS) {
      const d = ANIMALS[k]; expect(d.home).toBe('coop'); expect(GOODS[d.product].kind).toBe('animal'); expect(PRODUCT_EMOJI[d.product]).toBeTruthy(); expect(ANIMAL_SELL[k]).toBeGreaterThan(0);
      expect(ANIMAL_SOUND[k]).toBeTruthy(); expect(ANIMAL_PET[k]).toBeTruthy(); expect(ANIMAL_HUNGRY[k]).toBeTruthy(); expect(ANIMAL_HARVEST[k]).toBeTruthy();
      expect(asset('animal/' + k + '.webp'), k).toBe(true);
    }
    const S = newGame('a', 'player', 1); S.money = 99999;
    expect(buyAnimal(S, 'rabbit')).toBeNull();
    const r = S.animals.find((a) => a.kind === 'rabbit')!;
    for (let i = 0; i < 2; i++) { r.fed = true; animalsMorning(S); }
    expect(r.ready).toBe(true);
    touchAnimal(S, r); expect(S.bag.rabbit_fur).toBeGreaterThanOrEqual(1);
  });
  it('野外小動物：四季都有、愛吃的和回禮都是真的東西、有圖', () => {
    for (const s of [0, 1, 2, 3]) expect(WILD.filter((w) => w.seasons.includes(s)).length, '季 ' + s).toBeGreaterThanOrEqual(3);
    for (const w of WILD) { expect(GOODS[w.likes], w.k).toBeTruthy(); expect(GOODS[w.gift[0]], w.k).toBeTruthy(); expect(asset('animal/w_' + w.k + '.webp'), w.k).toBe(true); }
  });
  it('摸摸記圖鑑、有愛吃的就餵一次換回禮、一天一次', () => {
    const S = newGame('a', 'player', 1); S.day = 2; S.minutes = 600;   /* 春天早上 */
    expect(wildHere(S, 'hill').map((w) => w.k)).toContain('hare');
    const m1 = touchWild(S, 'hare'); expect(m1).toContain('圖鑑'); expect(wildMet(S, 'hare')).toBe(true);
    expect(m1).toContain('蘿蔔');
    S.bag.radish = 2; const m2 = touchWild(S, 'hare'); expect(m2).toContain('今天已經');
    S.day++; const f0 = S.bag.flower || 0; touchWild(S, 'hare'); expect(S.bag.radish).toBe(1); expect(S.bag.flower).toBe(f0 + 2);
  });
});

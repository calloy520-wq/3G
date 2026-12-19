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

import { turnReef, lowTide, reefPick } from '../src/core/wild';
import { buildBeach } from '../src/world/wildMaps';
import { HOME_DISHES as RECIPES } from '../src/data/recipes';
describe('12-19 趕海：退潮翻礁石', () => {
  it('漲潮翻不了、退潮每塊每天 2 次、四季都有九孔', () => {
    const S = newGame('a', 'player', 1); S.day = 5; S.energy = 99; const M = buildBeach();
    const k = Number(Object.keys(M.spots!).find((x) => M.spots![+x] === 'reef'));
    S.minutes = 12 * 60; expect(lowTide(S)).toBe(false); expect(turnReef(S, M, k).ok).toBe(false);
    S.minutes = 7 * 60; expect(turnReef(S, M, k, 0).ok).toBe(true); expect(turnReef(S, M, k, 0).ok).toBe(true); expect(turnReef(S, M, k, 0).ok).toBe(false);
    expect(S.bag.jiukong).toBe(2);
    for (const s of [0, 1, 2, 3]) expect(reefPick(s, 0)).toBe('jiukong');
    expect(Object.values(M.spots!).filter((v) => v === 'reef').length).toBe(4);
  });
  it('牡蠣偶爾有珍珠；新東西都有圖示、哪裡拿；三道菜賣價至少材料 1.3 倍', () => {
    const S = newGame('a', 'player', 1); S.day = 70; S.energy = 99; S.minutes = 17 * 60; const M = buildBeach();   /* 秋天 */
    const k = Number(Object.keys(M.spots!).find((x) => M.spots![+x] === 'reef'));
    let r = 0; while (reefPick(2, r) !== 'oyster') r += 0.01;
    turnReef(S, M, k, r, 0); expect(S.bag.oyster).toBe(1); expect(S.bag.pearl).toBe(1);
    for (const it of ['jiukong', 'abalone', 'oyster', 'conch', 'laver', 'pearl', 'h_oysteromelet', 'h_laversoup', 'h_abalonecong']) { expect(ICONS.has(it), it).toBe(true); expect(FROM[it], it).toBeTruthy(); }
    for (const id of ['oysteromelet', 'laversoup', 'abalonecong']) { const R = RECIPES[id]; const cost = Object.entries(R.need).reduce((a, [kk, n]) => a + GOODS[kk].sell * n, 0); expect(R.sell, id).toBeGreaterThanOrEqual(cost * 1.3); }
  });
});
import { shopTakes } from '../src/core/business';
import { catOf } from '../src/data/cats';
describe('12-19 新東西歸哪家店', () => {
  it('兔毛跟羊毛一樣歸布莊；鵝蛋鴿蛋、紫菜是生食材（自己的店不收）；珍珠歸珍寶閣；新魚歸魚鋪', () => {
    expect(shopTakes('cloth', 'rabbit_fur')).toBe(true); expect(shopTakes('snack', 'rabbit_fur')).toBe(false);
    for (const k of ['goose_egg', 'pigeon_egg', 'laver']) expect(shopTakes('snack', k), k).toBe(false);
    expect(catOf('laver')).toBe('food'); expect(catOf('pearl')).toBe('treasure'); expect(catOf('goose_egg')).toBe('animal');
    expect(shopTakes('curio', 'pearl')).toBe(true);
    for (const k of ['jiukong', 'abalone', 'fish_oarfish']) expect(shopTakes('fish', k), k).toBe(true);
  });
});
import { coopKindCount, kindCap, kindCount, nestMax } from '../src/core/animals';
describe('12-19 雞舍分類加大', () => {
  it('雞、鴨、鵝、兔、鴿各自 10 隻，互不搶位子；雞窩跟著變大', () => {
    const S = newGame('a', 'player', 1); S.money = 1e9;
    for (const k of ['chicken', 'duck', 'goose', 'rabbit', 'pigeon'] as const) { for (let i = 0; i < 10; i++) buyAnimal(S, k); expect(kindCount(S, k), k).toBe(10); expect(buyAnimal(S, k), k).toContain('住不下'); expect(kindCap(S, k)).toBe(10); }
    expect(coopKindCount(S, 'chicken')).toBe(10); expect(nestMax(S)).toBe(22);
  });
});

/* 12-19 她：「有 4 個窩但只能放 2 個」「雞舍內有把動物分隔嗎」 */
import { hatchMany, hatchSlots } from '../src/core/animals';
import { buildFacility } from '../src/core/idle';
import { buildCoop as coopMap, COOP_KINDS } from '../src/world/interiors';
import { at as tileAt } from '../src/world/types';
describe('雞舍分欄與孵蛋（12-19 第二批）', () => {
  it('一窩孵 2 顆：1～3 級 6／8／10 顆，能放的一次放滿', () => {
    const S = newGame('a', 'player', 3); S.money = 1e7; S.bag.wood = 999; S.bag.stone = 999; S.bag.ore_iron = 9;
    for (let i = 0; i < 3; i++) buyAnimal(S, 'chicken');
    S.bag.egg = 50;
    expect(hatchSlots(S)).toBe(6);
    expect(hatchMany(S).n).toBe(6); expect(S.hatch.length).toBe(6); expect(S.bag.egg).toBe(44);
    buildFacility(S, 'coop2'); expect(hatchSlots(S)).toBe(8); expect(hatchMany(S).n).toBe(2);
    buildFacility(S, 'coop3'); expect(hatchSlots(S)).toBe(10);
    for (const lv of [1, 2, 3]) expect(coopMap(lv).tiles.filter((t) => t === 'N').length * 2).toBe([0, 6, 8, 10][lv]);
  });
  it('孵的蛋算雞：雞住滿就不能再放', () => {
    const S = newGame('a', 'player', 3); S.money = 1e7;
    for (let i = 0; i < 8; i++) buyAnimal(S, 'chicken');
    S.bag.egg = 50; expect(hatchMany(S).n).toBe(2); expect(hatchMany(S).why).toContain('住滿');
  });
  it('雞舍五欄用矮柵欄隔開、前面開口，每欄都走得進去', () => {
    for (const lv of [1, 2, 3]) {
      const M = coopMap(lv);
      expect(Object.keys(M.pens!)).toEqual([...COOP_KINDS]);
      for (const k of COOP_KINDS) {
        const P = M.pens![k];
        for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0; x <= P.x1; x++) expect(tileAt(M, x, y)).toBe('F');
        expect(tileAt(M, P.x1 + 1, P.y0)).toBe(k === 'pigeon' ? 'W' : 'f');
        expect(tileAt(M, P.x0, P.y1 + 1)).toBe('F');   /* 前面是走道 */
      }
    }
  });
});

/* 12-19 真玩家回報「牛棚買過又縮水」：擴建等級和上限讀檔後都在，屋裡也跟著變大 */
import { migrate } from '../src/core/state';
import { barnLv } from '../src/core/animals';
import { buildBarn as barnMap } from '../src/world/interiors';
describe('大穀倉擴建後屋裡跟著變大（12-19）', () => {
  it('存檔讀回來 barn2／barn3 都在、每欄上限照舊', () => {
    for (const lv of [2, 3]) {
      const S = newGame('a', 'player', 3); S.builds.barn2 = 1; if (lv === 3) S.builds.barn3 = 1;
      const T = migrate(JSON.parse(JSON.stringify(S)));
      expect(barnLv(T)).toBe(lv); expect(kindCap(T, 'cow')).toBe([0, 4, 6, 8][lv]);
    }
  });
  it('每升一級屋裡和每一欄都變大，不會比上一級小', () => {
    let prev = barnMap(1);
    for (const lv of [2, 3]) {
      const M = barnMap(lv);
      expect(M.w).toBeGreaterThan(prev.w); expect(M.h).toBeGreaterThanOrEqual(prev.h);
      for (const k of ['cow', 'sheep', 'pig']) { const a = (P: { x0: number; x1: number; y0: number; y1: number }) => (P.x1 - P.x0 + 1) * (P.y1 - P.y0 + 1); expect(a(M.pens![k])).toBeGreaterThan(a(prev.pens![k])); }
      prev = M;
    }
  });
});

/* 12-19 她：「牛要和羊豬一起」：農場上牛羊豬在東牧區，雞鴨鵝兔鴿在原本牧場 */
import { buildFarm as farmMap, EAST as EAST_ZONE } from '../src/world/farmMap';
import { animalSprites as farmSprites, stepAnimals as stepFarm } from '../src/scenes/critters';
describe('農場上動物分區（12-19）', () => {
  it('白天牛羊豬在東邊、雞舍那群在西邊，走一陣子也不會跑過去', () => {
    const S = newGame('a', 'player', 3); S.minutes = 10 * 60; S.builds.fold = 1; S.builds.sty = 1;
    const mk = (id: string, kind: string) => ({ id, kind, name: id, love: 0, fed: true, petted: false, ready: false, days: 3, baby: 0 });
    S.animals = ['cow', 'sheep', 'pig', 'chicken', 'duck', 'goose', 'rabbit', 'pigeon'].map((k, i) => mk('z' + i, k)) as never;
    const M = farmMap(1, S.builds);
    for (let t = 0; t < 300; t++) {
      stepFarm(S, M, 0.25);
      for (const sp of farmSprites(S, M)) expect(sp.x >= EAST_ZONE.x0 - 0.01 && sp.y > 5.01, sp.kind + ' ' + sp.x + ',' + sp.y).toBe(['cow', 'sheep', 'pig', 'rabbit'].includes(sp.kind));
    }
  });
});

describe('雞舍動物的北牧場（12-19）', () => {
  it('大穀倉右邊那塊是牧草地，沿大穀倉前面接到原本牧場；雞會走過去', () => {
    for (const lv of [1, 3]) {
      const M = farmMap(1, lv === 3 ? { barn2: 1, barn3: 1 } : {});
      for (let x = 40; x <= 57; x++) for (let y = 1; y <= 5; y++) expect(M.tiles[y * M.w + x], x + ',' + y).toBe('G');
      for (let x = 24; x <= 57; x++) expect(M.tiles[5 * M.w + x], 'y5 x' + x).toBe('G');
    }
    const S = newGame('a', 'player', 3); S.minutes = 10 * 60;
    S.animals = Array.from({ length: 12 }, (_, i) => ({ id: 'n' + i, kind: 'chicken', name: 'n' + i, love: 0, fed: true, petted: false, ready: false, days: 3, baby: 0 })) as never;
    const M = farmMap(1, {}); let north = false;
    for (let t = 0; t < 600; t++) { stepFarm(S, M, 0.25); for (const sp of farmSprites(S, M)) { if (sp.x >= 41 && sp.y <= 5) north = true; expect(sp.x < 41 || sp.y <= 5.01).toBe(true); } }
    expect(north).toBe(true);
  });
});

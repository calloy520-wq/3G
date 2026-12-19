import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { CROPS, CROP_IDS } from '../src/data/crops';
import { CAST } from '../src/data/cast';
import { LOOKS, POSES, heroOf } from '../src/data/looks';
import { gCall, gx, setGender } from '../src/core/gender';
import { existsSync } from 'node:fs';
import { DAY_START, dateText, moneyText, seasonOf, weatherOf } from '../src/core/calendar';
import { actOn, autoFarm } from '../src/core/farm';
import { nextDay } from '../src/core/day';
import { exportText, importText, listSlots, loadSlot, saveSlot, deleteSlot } from '../src/core/save';
import { migrate, newGame, SAVE_VERSION } from '../src/core/state';
import { buildFarm, FIELD, idx, SOLID, START } from '../src/world/farmMap';
import { findPath } from '../src/world/path';

const clearCell = (S: ReturnType<typeof newGame>, x: number, y: number) => { delete S.debris[idx(x, y)]; };

describe('日曆', () => {
  it('一季 30 天，第 31 天是夏天', () => { expect(seasonOf(30)).toBe(0); expect(seasonOf(31)).toBe(1); expect(seasonOf(91)).toBe(3); });
  it('開頭三天放晴，天氣每次算都一樣', () => { for (let d = 1; d <= 3; d++) expect(weatherOf(d)).toBe('sun'); expect(weatherOf(50)).toBe(weatherOf(50)); });
  it('冬天不下雨', () => { for (let d = 91; d <= 120; d++) expect(weatherOf(d)).not.toBe('rain'); });
  it('錢顯示成貫＋文', () => { expect(moneyText(500)).toBe('500 文'); expect(moneyText(2350)).toBe('2 貫 350 文'); expect(moneyText(3000)).toBe('3 貫'); });
  it('日期文字', () => { expect(dateText(1)).toBe('第1年 春 1日'); expect(dateText(121)).toBe('第2年 春 1日'); });
});

describe('農事', () => {
  it('新遊戲：田上有雜物、有種子、有錢', () => {
    const S = newGame('小禾', 'player', 1);
    expect(Object.keys(S.debris).length).toBeGreaterThan(20);
    expect(S.bag.seed_cabbage).toBe(9);
    expect(S.v).toBe(SAVE_VERSION);
  });
  it('清雜物 → 翻土 → 播種 → 澆水 → 長大 → 收成', () => {
    const S = newGame('小禾', 'player', 1), x = FIELD.x0, y = FIELD.y0;
    S.tools.axe = 0; S.tools.pick = 0;   /* 12-18 起開局就有斧頭；這裡測沒工具的情況 */
    S.debris[idx(x, y)] = 'branch';
    expect(actOn(S, x, y).ok).toBe(false);   /* 徒手只能拔草（她 12-01 定的） */
    S.tools.axe = 1;
    expect(actOn(S, x, y).tool).toBe('axe'); expect(S.bag.wood).toBe(3);
    expect(actOn(S, x, y).tool).toBe('hoe'); expect(S.plots[idx(x, y)].till).toBe(true);
    expect(actOn(S, x, y).tool).toBe('seed'); expect(S.plots[idx(x, y)].crop).toBe('cabbage'); expect(S.bag.seed_cabbage).toBe(8);
    for (let d = 0; d < CROPS.cabbage.days; d++) { const p = S.plots[idx(x, y)]; if (!p.wet) expect(actOn(S, x, y).tool).toBe('can'); nextDay(S, false); }
    const r = actOn(S, x, y);
    expect(r.msg).toContain('收成'); expect(S.bag.cabbage).toBe(2); expect(S.plots[idx(x, y)].crop).toBeUndefined();
  });
  it('沒澆水就不會長', () => {
    const S = newGame('a', 'player', 2), x = FIELD.x0 + 1, y = FIELD.y0; clearCell(S, x, y);
    actOn(S, x, y); actOn(S, x, y);
    nextDay(S, false); nextDay(S, false); /* 第 2、3 天放晴 */
    expect(S.plots[idx(x, y)].grown).toBe(0);
  });
  it('體力不夠不能做事', () => {
    const S = newGame('a', 'player', 3), x = FIELD.x0 + 2, y = FIELD.y0; clearCell(S, x, y); S.energy = 1;
    const r = actOn(S, x, y); expect(r.ok).toBe(false); expect(S.plots[idx(x, y)].till).toBe(false);
  });
  it('冬天只能種四季作物（12-19）；換季時已經種的不枯，照樣長到能收（她 12-15）', () => {
    const S = newGame('a', 'player', 4), x = FIELD.x0 + 4, y = FIELD.y0; clearCell(S, x, y);
    actOn(S, x, y); actOn(S, x, y);
    S.day = 30; const r = nextDay(S, false);
    expect(S.plots[idx(x, y)].crop).toBe('cabbage'); expect(r.lines.join('')).toContain('夏天');
    S.plots[idx(x, y)].grown = 99; expect(actOn(S, x, y).ok).toBe(true);   /* 夏天照樣收得到春天種的 */
    S.day = 91; S.bag.seed_eggplant = 1; S.seed = 'eggplant';
    const p = actOn(S, x, y); expect(p.ok).toBe(false); expect(p.msg).toContain('冬天');
    S.bag.seed_cabbage = 1; S.seed = 'cabbage'; expect(actOn(S, x, y).ok).toBe(true);   /* 青菜冬天也能種 */
  });
  it('一鍵農事：澆乾的、收熟的', () => {
    const S = newGame('a', 'player', 5), y = FIELD.y0 + 1;
    for (let x = FIELD.x0; x < FIELD.x0 + 3; x++) { clearCell(S, x, y); actOn(S, x, y); actOn(S, x, y); }
    expect(autoFarm(S).watered).toBe(3);
    S.plots[idx(FIELD.x0, y)].grown = 99;
    expect(autoFarm(S).harvested).toBe(2);
  });
  it('熬夜倒下體力只回一半；睡覺回滿、回到家門口、早上 6 點', () => {
    const S = newGame('a', 'player', 6); S.energy = 0; S.minutes = 1500;
    nextDay(S, true); expect(S.energy).toBe(50); expect(S.minutes).toBe(DAY_START);
    nextDay(S, false); expect(S.energy).toBe(100);
  });
});

describe('地圖', () => {
  const M = buildFarm();
  it('起點走得到田、鎮上出口、家門口', () => {
    const walk = (x: number, y: number) => x >= 0 && y >= 0 && x < M.w && y < M.h && !SOLID.has(M.tiles[idx(x, y)]) && M.tiles[idx(x, y)] !== 'D';
    expect(findPath(M.w, M.h, walk, START.x, START.y, (x, y) => x === FIELD.x0 && y === FIELD.y0)).not.toBeNull();
    expect(findPath(M.w, M.h, walk, START.x, START.y, (x, y) => M.tiles[idx(x, y)] === 'E')).not.toBeNull();
  });
});

describe('存檔', () => {
  it('三個欄位存、讀、刪', async () => {
    const S = newGame('小禾', 'look_c', 7); S.money = 1234;
    await saveSlot(2, S);
    const list = await listSlots(); expect(list[0]).toBeNull(); expect(list[1]?.name).toBe('小禾');
    const back = await loadSlot(2); expect(back?.money).toBe(1234); expect(back?.look).toBe('look_c');
    await deleteSlot(2); expect(await loadSlot(2)).toBeNull();
  });
  it('匯出再匯入一樣', () => {
    const S = newGame('小禾', 'player', 8); S.day = 12;
    expect(importText(exportText(S))).toEqual(S);
  });
  it('亂貼的文字會擋下來', () => {
    expect(() => importText('hello')).toThrow(); expect(() => importText('{"game":"x"}')).toThrow();
  });
  it('migrate 補上缺的欄位、擋掉未來版本', () => {
    const S = newGame('a', 'player', 9) as unknown as Record<string, unknown>;
    delete S.diary; delete S.stats;
    const m = migrate(S); expect(m.diary).toEqual([]); expect(m.stats).toEqual({}); expect(m.tools.hoe).toBe(1); expect(m.animals).toEqual([]);
    expect(() => migrate({ v: 999 })).toThrow();
  });
});

describe('資料', () => {
  it('作物都有圖', () => { for (const c of CROP_IDS) { expect(existsSync('../assets/props/c_' + c + '.webp')).toBe(true); expect(existsSync('../assets/icons/i_' + c + '.webp')).toBe(true); } });
  it('每套樣子都有走路圖和立繪，登記的姿勢圖都在', () => {
    for (const L of LOOKS) { expect(existsSync('../assets/chibi/' + L.id + '/walk.webp')).toBe(true); expect(existsSync('../assets/' + heroOf(L.id))).toBe(true); }
    for (const k of POSES) expect(existsSync('../assets/chibi/' + k + '.webp')).toBe(true);
    for (const L of LOOKS.filter((x) => x.g === 'f')) for (const a of ['hoe', 'water']) expect(POSES.has(L.id + '/' + a)).toBe(true);
  });
  it('男主角稱呼：妳→你、叫主角的姑娘→公子，鎮上其他姑娘不動', () => {
    setGender('m');
    expect(gx('姑娘，妳的衣角沾到泥了')).toBe('公子，你的衣角沾到泥了');
    expect(gx('一位白衣姑娘正在翻藥')).toBe('一位白衣姑娘正在翻藥');
    expect(gx('香凝閣的姑娘們')).toBe('香凝閣的姑娘們');
    expect(gx('大家離她遠一點。')).toBe('大家離他遠一點。'); expect(gx('如煙，就是她？')).toBe('如煙，就是他？');
    expect(gx('謝謝蘇姑娘！')).toBe('謝謝蘇姑娘！');
    expect(gx('妹子！早啊！')).toBe('小兄弟！早啊！');
    expect(gx('妳就是鎮長安置在鎮南那塊地的姑娘？')).toBe('你就是鎮長安置在鎮南那塊地的公子？');
    expect(gCall('{名}姑娘')).toBe('{名}公子');
    setGender('f');
    expect(gx('姑娘，妳好')).toBe('姑娘，妳好');
  });
  it('首批主要角色 5 位、不重複', () => {
    expect(CAST.filter((c) => c.tier === 'main').length).toBe(5);
    expect(new Set(CAST.map((c) => c.id)).size).toBe(CAST.length);
  });
});

import { isField as isF, isFieldPath } from '../src/world/farmMap';
import { migrate as mig } from '../src/core/state';
describe('田是 12 塊 3×3', () => {
  it('走道不能翻土、舊存檔走道上的作物退回種子', () => {
    let n = 0; for (let y = FIELD.y0; y <= FIELD.y1; y++) for (let x = FIELD.x0; x <= FIELD.x1; x++) if (isF(x, y)) n++;
    expect(n).toBe(108);
    const S = newGame('a', 'player', 9), px = FIELD.x0 + 3, py = FIELD.y0;
    expect(isFieldPath(px, py)).toBe(true); expect(actOn(S, px, py).ok).toBe(false);
    S.plots[idx(px, py)] = { till: true, wet: false, grown: 1, crop: 'cabbage' } as never; S.bag = {};
    mig(S); expect(S.plots[idx(px, py)].crop).toBeUndefined(); expect(S.bag.seed_cabbage).toBe(1);
  });
});

describe('12-16 大整理：材料與配方', () => {
  it('所有配方用到的材料都存在，成品都有名字', async () => {
    const { GOODS } = await import('../src/data/goods');
    const { HOME_DISHES, HANDCRAFTS, RECIPES, MAT_CRAFTS } = await import('../src/data/recipes');
    for (const r of [...Object.values(HOME_DISHES), ...Object.values(HANDCRAFTS), ...Object.values(RECIPES), ...Object.values(MAT_CRAFTS)]) for (const k of Object.keys(r.need)) expect(GOODS[k], k).toBeTruthy();
    for (const k of Object.keys(HOME_DISHES)) expect(GOODS['h_' + k], k).toBeTruthy();
    for (const k of Object.keys(HANDCRAFTS)) expect(GOODS['k_' + k], k).toBeTruthy();
  });
  it('小麥能磨成麵粉、棉花能織布料', async () => {
    const { makeMat } = await import('../src/core/workshop');
    const S = newGame('t', 'player'); S.bag.wheat = 4; S.bag.cotton = 3;
    expect(makeMat(S, 'flour', true)).toBe(2); expect(S.bag.flour).toBe(2); expect(S.bag.wheat || 0).toBe(0);
    expect(makeMat(S, 'cloth_cotton', false)).toBe(1); expect(S.bag.cloth).toBe(1);
  });
});

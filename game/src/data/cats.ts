/* 物品分類正本（她 12-19：種類太亂，背簍、圖鑑、店鋪要同一套）。說明文件：game/docs/物品分類.md。
   GOODS 的 kind 是遊戲規則用的（鎮上店家收購、委託、節慶…），不要拿來分頁；畫面上的分類一律問 catOf()。
   新東西進來：先看 kind 的預設歸哪一類（KIND_CAT），不對就在 CAT_OF 點名；每一類賣哪家店看 data/town.ts 的 SHOP_TYPES。 */
import { GOODS } from './goods';

export type Cat = 'crop' | 'fruit' | 'animal' | 'food' | 'fish' | 'dish' | 'drink' | 'cloth' | 'craft' | 'ore' | 'bug' | 'herb' | 'treasure' | 'specimen' | 'mat';
export const CATS: [Cat, string][] = [
  ['crop', '🥬 作物'], ['fruit', '🍑 水果'], ['animal', '🥚 蛋奶肉'], ['food', '🧂 食材調味'], ['fish', '🐟 魚蝦蟹'], ['dish', '🍲 料理'], ['drink', '🍵 飲品'],
  ['cloth', '🧵 布料衣物'], ['craft', '🧺 手工藝品'], ['ore', '⛏ 礦石'], ['bug', '🦋 蟲'], ['herb', '🌿 草藥'], ['treasure', '💎 寶物'], ['specimen', '🍂 四季標本'], ['mat', '🪵 材料']
];
export const CAT_NAME = Object.fromEntries(CATS) as Record<Cat, string>;
/* 布料衣物：原料（棉花、羊毛、蠶絲）和做出來的布、衣物 */
export const CLOTH_GOODS = ['wool', 'rabbit_fur', 'cotton', 'silk', 'cloth', 'm_sweater', 'k_hanky', 'k_quilt', 'k_sachet', 'k_sandal'];
/* kind 預設歸哪一類；山海採集（forage）東西太雜，沒點名的一律當材料 */
const KIND_CAT: Record<string, Cat> = { crop: 'crop', animal: 'animal', fish: 'fish', ore: 'ore', bug: 'bug', herb: 'herb', relic: 'treasure', specimen: 'specimen', dish: 'dish', drink: 'drink', craft: 'craft', mat: 'mat', forage: 'mat' };
const list = (c: Cat, ks: string[]) => ks.map((k) => [k, c] as [string, Cat]);
/* 點名：跟 kind 預設不一樣的 */
const CAT_OF: Record<string, Cat> = Object.fromEntries([
  ...list('fruit', ['cherry', 'peach', 'grape', 'apple', 'orange', 'persimmon', 'pear', 'berry', 'coconut']),
  ...list('food', ['flour', 'salt', 'pepper', 'soy', 'tofu', 'ice', 'honey', 'mushroom', 'chestnut', 'truffle', 'stone_ear', 'seaweed', 'laver', 'spring_water', 'winter_shoot', 'chrysanth', 'osmanthus']),
  ...list('drink', ['h_htea', 'h_springtea', 'h_mulled', 'h_soymilk', 'h_hotsoy', 'h_chrystea', 'h_jasminetea']),
  ...list('cloth', CLOTH_GOODS),
  ...list('treasure', ['coral', 'pearl', 'shell', 'starfish', 'crystal', 'turtle_shell', 'dragon_scale', 'ambergris', 'golden_scale', 'cicada_shell', 'lover_wings', 'cricket_cage', 'frost_wings'])
]);
export function catOf(k: string): Cat {
  return CAT_OF[k] || KIND_CAT[GOODS[k]?.kind as string] || 'mat';
}
export const catItems = (c: Cat) => Object.keys(GOODS).filter((k) => catOf(k) === c);

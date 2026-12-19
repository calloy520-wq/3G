import type { GameState } from './state';

/* 成親後的加成（只看存檔，不引用其他模組，哪裡都能放心 import） */
export const wed = (S: GameState, id: string) => !!S.npc[id]?.married;
export const sellBonus = (S: GameState) => 1 + (wed(S, 'tavern') ? 0.1 : 0) + (wed(S, 'meier') ? 0.15 : 0) + (wed(S, 'qiandau') ? 0.1 : 0);
export const questMult = (S: GameState) => 1 + (wed(S, 'xue') ? 0.2 : 0) + (wed(S, 'mayor') ? 0.5 : 0);
export const repMult = (S: GameState) => (wed(S, 'mayor') ? 2 : 1);
export const seedMult = (S: GameState) => (wed(S, 'seed') ? 0.7 : 1);
export const animalSellMult = (S: GameState) => (wed(S, 'ranch') ? 1.3 : 1);
export const blackRate = (S: GameState) => (wed(S, 'black') ? 2.5 : 1.8);
export const diceMult = (S: GameState) => (wed(S, 'casino') ? 1.25 : 1);
export const houseMult = (S: GameState) => (wed(S, 'carpenter') ? 0.5 : 1);
export const toolMult = (S: GameState) => (wed(S, 'smith') ? 0.7 : 1);
export const toolOreLess = (S: GameState) => (wed(S, 'smith') ? 1 : 0);
export const shopMult = (S: GameState) => (wed(S, 'qianmom') ? 1.2 : 1);
export const energyBonus = (S: GameState) => (wed(S, 'doctor') ? 50 : 0);
export const freeClear = (S: GameState) => wed(S, 'lengyue');
export const freeMeal = (S: GameState) => wed(S, 'tavern');
export const haggleBonus = (S: GameState) => (wed(S, 'qiandau') ? 0.1 : 0);

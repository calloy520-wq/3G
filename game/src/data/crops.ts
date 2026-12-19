/* 作物：seasons 0 春 1 夏 2 秋 3 冬（冬天不能種）。days＝澆水幾天會熟。 */
export interface CropDef { name: string; seed: number; sell: number; days: number; seasons: number[]; }

export const CROPS = {
  cabbage: { name: '青菜', seed: 20, sell: 45, days: 3, seasons: [0] },
  radish: { name: '蘿蔔', seed: 30, sell: 80, days: 5, seasons: [0] },
  tea: { name: '茶葉', seed: 40, sell: 85, days: 4, seasons: [0, 2] },
  wheat: { name: '小麥', seed: 25, sell: 65, days: 5, seasons: [0, 2] },
  cucumber: { name: '胡瓜', seed: 25, sell: 60, days: 4, seasons: [1] },
  eggplant: { name: '茄子', seed: 35, sell: 90, days: 5, seasons: [1] },
  corn: { name: '玉米', seed: 30, sell: 75, days: 5, seasons: [1] },
  cotton: { name: '棉花', seed: 35, sell: 95, days: 6, seasons: [1, 2] },
  chili: { name: '辣椒', seed: 30, sell: 70, days: 5, seasons: [1] },
  rice: { name: '稻米', seed: 15, sell: 70, days: 6, seasons: [2] },
  taro: { name: '芋頭', seed: 35, sell: 95, days: 5, seasons: [2] },
  melon: { name: '金瓜', seed: 250, sell: 650, days: 8, seasons: [0, 1, 2] }
} satisfies Record<string, CropDef>;

export type CropId = keyof typeof CROPS;
export const CROP_IDS = Object.keys(CROPS) as CropId[];
export const isCrop = (k: string): k is CropId => k in CROPS;

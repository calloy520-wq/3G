// 內容登記處：角色、地點、關係階段。加東西只改這裡和對應資料檔。
import baizhi from './characters/baizhi.js';
import linglong from './characters/linglong.js';

export const CHARACTERS = [baizhi, linglong];
export const CHAR = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

// 地點：kind = room（某人的房間）／shared（共用）／out（外出）
export const PLACES = [
  { id: 'r301', name: '301', label: '玲瓏的房間', kind: 'room', owner: 'linglong', icon: '🎲', tags: 'bedroom, neon lights, card table, liquor cabinet, cozy, night city view' },
  { id: 'r302', name: '302', label: '我的房間', kind: 'room', owner: 'me', icon: '🛏️', tags: 'small modern bedroom, bed, desk, warm lamp' },
  { id: 'r303', name: '303', label: '白芷的房間', kind: 'room', owner: 'baizhi', icon: '🌿', tags: 'bedroom, bookshelf, potted plants, herbal tea set, white curtains, tidy' },
  { id: 'kitchen', name: '廚房餐廳', label: '廚房餐廳', kind: 'shared', icon: '🍳', tags: 'modern apartment kitchen, dining table, warm light' },
  { id: 'lounge', name: '客廳', label: '客廳', kind: 'shared', icon: '🛋️', tags: 'apartment living room, sofa, tv, board games on table' },
  { id: 'bath', name: '浴室', label: '共用浴室', kind: 'shared', icon: '🛁', tags: 'modern bathroom, large bathtub, steam, tiles' },
  { id: 'laundry', name: '洗衣間', label: '洗衣間', kind: 'shared', icon: '🧺', tags: 'laundry room, washing machines, folded towels' },
  { id: 'rooftop', name: '頂樓', label: '頂樓陽台', kind: 'shared', icon: '🌃', tags: 'apartment rooftop, city skyline, string lights, plants' },
  { id: 'store', name: '便利商店', label: '樓下便利商店', kind: 'out', icon: '🏪', tags: 'convenience store interior, bright' }
];
export const PLACE = Object.fromEntries(PLACES.map((p) => [p.id, p]));

// 房間格局（樓層圖用）：一列一列排
export const FLOOR = [['r301', 'r302', 'r303'], ['kitchen', 'lounge'], ['bath', 'laundry', 'rooftop']];

// 關係階段（門檻同 3G：30／50／80）
export const STAGES = [
  { min: 0, key: 0, name: '新室友' },
  { min: 30, key: 30, name: '朋友' },
  { min: 50, key: 50, name: '曖昧' },
  { min: 80, key: 80, name: '戀人' }
];
export function stageOf(aff) {
  let s = STAGES[0];
  for (const x of STAGES) if (aff >= x.min) s = x;
  return s;
}

export const EXPRESSIONS = { smile: '微笑', shy: '害羞', pout: '生氣', surprised: '驚訝', sad: '難過', sleepy: '想睡' };
export const DAILY_AFF_CAP = 10;   // 聊天每人每天最多加的好感

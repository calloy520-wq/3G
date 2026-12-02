// 從角色資料產生立繪／背景清單（照資料，不手寫）：node dorm/tools/sprite-list.js > dorm/tools/sprites.json
import { CHARACTERS, PLACES } from '../js/content/index.js';
const EXPR = { smile: 'smile', shy: 'blush, shy, embarrassed, small smile', pout: 'pout, annoyed, puffed cheeks, blush', surprised: 'surprised, open mouth, wide eyes', sad: 'sad, frown, teary eyes', sleepy: 'sleepy, half-closed eyes, yawning' };
const WANT = { home: ['smile', 'shy', 'pout', 'surprised'], work: ['smile', 'shy'], out: ['smile'] };
const POSE = { smile: 'hands together', shy: 'hand on own cheek', pout: 'arms crossed', surprised: 'hands up', sad: 'hands together', sleepy: 'hand to mouth' };
const out = [];
CHARACTERS.forEach((c, ci) => {
  Object.entries(WANT).forEach(([o, exprs], oi) => {
    exprs.forEach((e) => out.push({
      key: c.id + '/' + o + '_' + e,
      seed: 1000 * (ci + 1) + 10 * oi + 1,
      prompt: '1girl, solo, adult woman, mature female, modern setting, cowboy shot, standing, looking at viewer, ' + c.look + ', ' + c.outfits[o].tags + ', ' + EXPR[e] + ', ' + POSE[e] + ', simple background, white background, anime coloring, soft shading',
      uc: c.spriteUc || ''
    }));
  });
});
PLACES.filter((p) => p.kind !== 'out').forEach((p, i) => out.push({ key: 'places/' + p.id, seed: 9000 + i, width: 1216, height: 832, prompt: 'no humans, scenery, indoors, ' + p.tags + ', modern japanese apartment, detailed background, anime background art, soft lighting', uc: '1girl, people, person' }));
console.log(JSON.stringify(out, null, 1));

/* 點地圖走過去：四方向 BFS 找最短路。goalOk 回傳 true 的格子就是終點（可以是目標旁邊那格） */
/* 八方向：先直後斜（斜走要兩邊都能走） */
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];
export function findPath(w: number, h: number, walkable: (x: number, y: number) => boolean,
  sx: number, sy: number, goalOk: (x: number, y: number) => boolean, limit = 4000): [number, number][] | null {
  if (goalOk(sx, sy)) return [];
  const prev = new Int32Array(w * h).fill(-1), seen = new Uint8Array(w * h);
  const q = [sy * w + sx]; seen[sy * w + sx] = 1;
  for (let qi = 0; qi < q.length && qi < limit; qi++) {
    const cur = q[qi], cx = cur % w, cy = (cur / w) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy, ni = ny * w + nx;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ni] || !walkable(nx, ny)) continue;
      if (dx && dy && !(walkable(cx + dx, cy) && walkable(cx, cy + dy))) continue;   /* 斜走不切牆角 */
      seen[ni] = 1; prev[ni] = cur;
      if (goalOk(nx, ny)) {
        const out: [number, number][] = [];
        for (let k = ni; k !== sy * w + sx; k = prev[k]) out.push([k % w, (k / w) | 0]);
        return out.reverse();
      }
      q.push(ni);
    }
  }
  return null;
}

#!/usr/bin/env python3
"""去掉物品圖示外圍「自帶的一塊底」（草地、圓圈、色塊），保留物品本身。
NovelAI 畫圖示偶爾會在透明背景上多畫一塊底，這支從透明區往內把底色吃掉，碰到物品的深色描邊就停。
用法：python3 tools/strip-backdrop.py 輸入.png 輸出.png [容差=1] [層數=1，底有好幾圈顏色才加；物品描邊不夠深時會吃到物品，要檢查]
      python3 tools/strip-backdrop.py 輸入.png 輸出.png --fill
        只補洞不去底：每一橫排最左到最右的實心範圍內，把半透明（alpha 20～254）補成不透明、全透明的不動（NovelAI 偶爾把白牆畫成半透明，房子這類實心物件用）
      python3 tools/strip-backdrop.py 輸入.png 輸出.png --green
        只吃綠色系（草地、草叢、藍綠描邊）和最外圈純白邊，其他顏色一律不碰；物品顏色跟底很像時用這個最安全
（輸入要已經是透明背景；白底圖先用 tools/cutout-white.py）
本檔在 tools/，不會推上 GAS。
"""
import sys
from collections import Counter, deque
from PIL import Image, ImageFilter

def q(p):
    return (p[0] // 32, p[1] // 32, p[2] // 32)

def main():
    green_mode = '--green' in sys.argv
    if '--fill' in sys.argv:
        a = [x for x in sys.argv[1:] if not x.startswith('--')]
        im = Image.open(a[0]).convert('RGBA'); W, H = im.size; px = im.load(); n = 0
        for y in range(H):
            xs = [x for x in range(W) if px[x, y][3] > 200]
            if len(xs) < 2:
                continue
            for x in range(xs[0], xs[-1] + 1):
                p = px[x, y]
                if 20 < p[3] < 255:
                    px[x, y] = (p[0], p[1], p[2], 255); n += 1
        im.save(a[1]); print('補洞 %d 像素，存好 %s' % (n, a[1])); return
    sys.argv = [a for a in sys.argv if not a.startswith('--')]
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(1)
    tol = int(sys.argv[3]) if len(sys.argv) > 3 else 1
    im = Image.open(sys.argv[1]).convert('RGBA')
    W, H = im.size
    px = im.load()
    solid = lambda x, y: px[x, y][3] > 128
    dark = lambda p: max(p[0], p[1], p[2]) < 90
    # 1)+2) 一層一層往內吃（底常有好幾圈顏色，例如藍綠描邊＋黃綠草），最多 rounds 層；碰到物品深色描邊自然停
    rounds = 0 if green_mode else (int(sys.argv[4]) if len(sys.argv) > 4 else 1)
    eaten_all = 0
    if green_mode:
        isg = lambda p: p[1] >= p[0] + 12 and p[1] >= p[2] - 12 and max(p[0], p[1], p[2]) > 50
        white = lambda p: min(p[0], p[1], p[2]) > 215 and max(p[0], p[1], p[2]) - min(p[0], p[1], p[2]) < 25
        seen = bytearray(W * H); dq = deque()
        for y in range(H):
            for x in range(W):
                if not solid(x, y):
                    seen[y * W + x] = 1; dq.append((x, y, 1))
        while dq:
            x, y, out = dq.popleft()
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < W and 0 <= ny < H and not seen[ny * W + nx] and solid(nx, ny):
                    p = px[nx, ny]
                    # 白邊只在還沒吃到綠色前（最外圈）才吃，免得吃到物品自己的白描邊
                    if isg(p) or (out and white(p)):
                        seen[ny * W + nx] = 1
                        px[nx, ny] = (p[0], p[1], p[2], 0); eaten_all += 1
                        dq.append((nx, ny, out and not isg(p)))
    for _r in range(rounds):
        # 1) 外圈：不透明、旁邊是透明的像素 → 統計底色
        ring = Counter()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if solid(x, y) and (not solid(x + 1, y) or not solid(x - 1, y) or not solid(x, y + 1) or not solid(x, y - 1)):
                    p = px[x, y]
                    if not dark(p):
                        ring[q(p)] += 1
        tot = sum(ring.values())
        pal, acc = set(), 0
        for k, n in ring.most_common():
            if acc > tot * 0.9:
                break
            acc += n
            for dr in range(-tol, tol + 1):
                for dg in range(-tol, tol + 1):
                    for db in range(-tol, tol + 1):
                        pal.add((k[0] + dr, k[1] + dg, k[2] + db))
        # 2) 從透明區往內吃：顏色在底色表裡就變透明（深色描邊會擋住）
        seen = bytearray(W * H)
        dq = deque()
        for y in range(H):
            for x in range(W):
                if not solid(x, y):
                    seen[y * W + x] = 1; dq.append((x, y))
        eaten = 0
        while dq:
            x, y = dq.popleft()
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < W and 0 <= ny < H and not seen[ny * W + nx]:
                    seen[ny * W + nx] = 1
                    p = px[nx, ny]
                    if solid(nx, ny) and not dark(p) and q(p) in pal:
                        px[nx, ny] = (p[0], p[1], p[2], 0); eaten += 1
                        dq.append((nx, ny))
        eaten_all += eaten
        if eaten < 2000:
            break
    eaten = eaten_all
    # 3) 清掉剩下的小碎塊（只留最大的那一塊物品，和面積 ≥ 最大塊 15% 的部分）
    lab = [0] * (W * H); sizes = {}; cur = 0
    for y in range(H):
        for x in range(W):
            if solid(x, y) and not lab[y * W + x]:
                cur += 1; st = [(x, y)]; lab[y * W + x] = cur; n = 0
                while st:
                    a, b = st.pop(); n += 1
                    for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                        if 0 <= c < W and 0 <= d < H and not lab[d * W + c] and solid(c, d):
                            lab[d * W + c] = cur; st.append((c, d))
                sizes[cur] = n
    if sizes:
        big = max(sizes.values())
        keep = {k for k, n in sizes.items() if n >= big * 0.15}
        for y in range(H):
            for x in range(W):
                l = lab[y * W + x]
                if l and l not in keep:
                    p = px[x, y]; px[x, y] = (p[0], p[1], p[2], 0)
    # 4) 邊緣稍微柔化
    a = im.getchannel('A').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    im.putalpha(a)
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    im.save(sys.argv[2])
    print('去掉底色 %d 像素，留下 %d 塊，存好 %s' % (eaten, len(keep) if sizes else 0, sys.argv[2]))

main()

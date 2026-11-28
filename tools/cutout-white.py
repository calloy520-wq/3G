#!/usr/bin/env python3
"""開發用：把 NovelAI「白底」角色圖去背成透明 PNG/WebP（免費，不呼叫 NovelAI 去背）。
從畫面四邊開始，把相連的接近白色的像素變透明，邊緣做柔化。
本檔在 tools/，不會被推上 GAS。
用法：python3 tools/cutout-white.py 輸入.png 輸出.webp [容差=28]
"""
import sys
from collections import deque
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
tol = int(sys.argv[3]) if len(sys.argv) > 3 else 28
im = Image.open(src).convert('RGB')
w, h = im.size
px = im.load()

def near_white(p):
    return (255 - min(p)) <= tol and (max(p) - min(p)) <= tol

bg = bytearray(w * h)
q = deque()
for x in range(w):
    q.append((x, 0)); q.append((x, h - 1))
for y in range(h):
    q.append((0, y)); q.append((w - 1, y))
while q:
    x, y = q.popleft()
    i = y * w + x
    if bg[i] or not near_white(px[x, y]):
        continue
    bg[i] = 1
    if x > 0: q.append((x - 1, y))
    if x < w - 1: q.append((x + 1, y))
    if y > 0: q.append((x, y - 1))
    if y < h - 1: q.append((x, y + 1))

mask = Image.frombytes('L', (w, h), bytes(0 if b else 255 for b in bg))
mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
out = im.convert('RGBA')
out.putalpha(mask)
bbox = mask.getbbox()
if bbox:
    out = out.crop(bbox)
if dst.lower().endswith('.webp'):
    out.save(dst, 'WEBP', quality=88, method=6)
else:
    out.save(dst)
print('saved', dst, out.size)

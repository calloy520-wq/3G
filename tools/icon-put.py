#!/usr/bin/env python3
"""把 NovelAI 畫好的物品圖示放進遊戲：裁透明邊 → 縮到 96px（保留透明）→ 存 assets/icons/i_<代號>.webp，
並檢查 Farm.html 的 ITEM_PIC 清單有沒有登記（沒有就自動補上）。
用法：python3 tools/icon-put.py 圖.png 物品代號 [--no-register]
本檔在 tools/，不會推上 GAS。新圖要上線後（jsDelivr 讀 main）玩家才看得到。
"""
import os, re, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if len(a) < 2:
        print(__doc__); sys.exit(1)
    src, key = a[0], a[1]
    im = Image.open(src).convert('RGBA')
    alpha = im.getchannel('A')
    if alpha.getextrema()[0] == 255:
        print('警告：這張沒有透明背景（白底），先用 tools/cutout-white.py 去背')
    bb = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    if bb:
        im = im.crop(bb)
    im.thumbnail((96, 96), Image.LANCZOS)
    out = os.path.join(ROOT, 'assets', 'icons', 'i_' + key + '.webp')
    old = os.path.getsize(out) if os.path.exists(out) else 0
    im.save(out, 'WEBP', quality=82, method=6)
    print('存好 %s  %dx%d  %d bytes%s' % (os.path.relpath(out, ROOT), im.width, im.height, os.path.getsize(out),
                                          '（取代舊圖 %d bytes）' % old if old else '（新圖）'))
    if '--no-register' in sys.argv:
        return
    fp = os.path.join(ROOT, 'Farm.html')
    h = open(fp, encoding='utf-8').read()
    m = re.search(r"var ITEM_PIC = \{\}; \[(.*?)\]\.forEach", h)
    if not m:
        print('找不到 ITEM_PIC 清單，請手動登記'); return
    keys = re.findall(r"'([^']+)'", m.group(1))
    if key in keys:
        print('ITEM_PIC 已登記')
    else:
        h = h[:m.end(1)] + ", '" + key + "'" + h[m.end(1):]
        open(fp, 'w', encoding='utf-8').write(h)
        print('ITEM_PIC 補上登記：' + key)

main()

#!/usr/bin/env python3
"""開發用：立繪去背（BiRefNet，免費、在本機跑），輸出透明 WebP。
用法：python3 dorm/tools/cutout.py 輸入.png 輸出.webp
"""
import sys
from rembg import new_session, remove
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
session = new_session('birefnet-general')
im = Image.open(src).convert('RGB')
out = remove(im, session=session)
bbox = out.getbbox()
if bbox:
    out = out.crop((0, 0, out.width, out.height))
out.save(dst, 'WEBP', quality=90, method=6)
print('ok', dst, out.size)

#!/usr/bin/env python3
# 開發用：把 icon-card-batch.js 畫好的圖鑑卡（<代號>.png，1024×1024）縮成遊戲用的 assets/icons/i_<代號>.webp（160px）
# 用法：python3 tools/icon-card-install.py 圖片資料夾 [代號...]   不寫代號＝資料夾裡全部
import os, sys
from PIL import Image

src = sys.argv[1]
keys = sys.argv[2:] or sorted(f[:-4] for f in os.listdir(src) if f.endswith('.png'))
out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'icons')
for k in keys:
    if k.startswith('tool_') or k.startswith('work_'):
        print('跳過（工具與工作圖示用舊圖）', k)
        continue
    im = Image.open(os.path.join(src, k + '.png')).convert('RGB')
    w, h = im.size; m = min(w, h)
    im = im.crop(((w - m) // 2, (h - m) // 2, (w + m) // 2, (h + m) // 2)).resize((160, 160), Image.LANCZOS)
    im.save(os.path.join(out, 'i_' + k + '.webp'), quality=82, method=6)
    print('ok', k)

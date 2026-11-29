#!/usr/bin/env python3
# 開發用：把生出來的圖和「實際對話」做成一張卡片給使用者看（檢查圖片技能的固定流程）
# 用法：python3 tools/img-card.py 輸出.jpg 圖.png 標題 "妳：……" "角色：……" ["（檢查）……"]
# 每個文字參數一段；以「妳：」開頭的用灰色、「（檢查）」開頭的用紅色，其餘黑色
# 本檔在 tools/，不在 .claspignore 白名單內，不會推上 GAS
import sys
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'


def wrap(draw, text, font, width):
    lines, cur = [], ''
    for ch in text:
        if draw.textlength(cur + ch, font=font) > width:
            lines.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    return lines


def main():
    out, pic, title, paras = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
    im = Image.open(pic).convert('RGB')
    W = 720
    im = im.resize((W, im.height * W // im.width))
    f_title = ImageFont.truetype(FONT, 30)
    f_body = ImageFont.truetype(FONT, 24)
    tmp = ImageDraw.Draw(Image.new('RGB', (1, 1)))
    blocks = []
    for p in paras:
        color = (110, 92, 72) if p.startswith('妳：') or p.startswith('你：') else (168, 52, 42) if p.startswith('（檢查）') else (40, 30, 20)
        blocks.append((wrap(tmp, p, f_body, W - 48), color))
    tlines = wrap(tmp, title, f_title, W - 48)
    h_text = 24 + 40 * len(tlines) + 8 + sum(len(l) * 34 + 14 for l, _ in blocks) + 16
    card = Image.new('RGB', (W, im.height + h_text), (247, 239, 222))
    card.paste(im, (0, 0))
    d = ImageDraw.Draw(card)
    y = im.height + 20
    for tl in tlines:
        d.text((24, y), tl, font=f_title, fill=(40, 30, 20))
        y += 40
    y += 8
    for lines, color in blocks:
        for ln in lines:
            d.text((24, y), ln, font=f_body, fill=color)
            y += 34
        y += 14
    card.save(out, quality=85)
    print('saved', out)


if __name__ == '__main__':
    main()

"""把若干图拼成一张缩略预览（暖色底，带网格线），用于检查图集排布。
用法：python tools/contact.py out.jpg width img1 [img2 ...]"""
import sys

from PIL import Image, ImageDraw

out, width, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = []
for f in files:
    im = Image.open(f).convert("RGBA")
    s = width / im.width
    im = im.resize((width, max(1, int(im.height * s))))
    bg = Image.new("RGBA", im.size, (236, 226, 205, 255))
    bg.alpha_composite(im)
    ImageDraw.Draw(bg).rectangle([0, 0, im.width - 1, im.height - 1], outline=(180, 60, 60, 255))
    ims.append(bg)
H = max(i.height for i in ims)
sheet = Image.new("RGB", (sum(i.width for i in ims) + 8 * len(ims), H), (255, 255, 255))
x = 0
for i in ims:
    sheet.paste(i.convert("RGB"), (x, 0))
    x += i.width + 8
sheet.save(out, quality=88)

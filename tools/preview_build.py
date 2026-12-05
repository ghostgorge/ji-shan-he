"""把 assets/build 中的素材拼到暖色背景上，输出预览图，方便检查边缘和对齐。"""
import glob
import os
import sys

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.path.join(ROOT, "assets", "build")
out = sys.argv[1]
which = sys.argv[2]

bg = (236, 226, 205, 255)
if which == "char":
    files = sorted(glob.glob(os.path.join(B, "character", "*.png")))
    ims = [Image.open(f) for f in files]
    W = sum(i.width for i in ims)
    H = max(i.height for i in ims)
    sheet = Image.new("RGBA", (W, H), bg)
    d = ImageDraw.Draw(sheet)
    x = 0
    for im in ims:
        sheet.alpha_composite(im, (x, 0))
        for r in range(4):
            y = r * 256 + 248
            d.line([(x, y), (x + im.width, y)], fill=(200, 60, 60, 255))
        x += im.width
    sheet = sheet.resize((W // 2, H // 2))
else:
    files = sorted(glob.glob(os.path.join(B, which, "*.png")))
    ims = [Image.open(f) for f in files]
    ims = [i.resize((max(1, i.width * 300 // max(i.size)), max(1, i.height * 300 // max(i.size)))) for i in ims]
    cols = 5
    rows = (len(ims) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * 320, rows * 320), bg)
    for k, im in enumerate(ims):
        sheet.alpha_composite(im, ((k % cols) * 320 + 10, (k // cols) * 320 + 10))
sheet.convert("RGB").save(out)

"""把一个目录里的图按修改时间排成带编号的网格总览。
用法：python tools/grid.py <dir> <out_prefix> [cell=150] [cols=10] [per_sheet=60]"""
import glob
import os
import sys

from PIL import Image, ImageDraw

d, out = sys.argv[1], sys.argv[2]
cell = int(sys.argv[3]) if len(sys.argv) > 3 else 150
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 10
per = int(sys.argv[5]) if len(sys.argv) > 5 else 60
files = sorted(glob.glob(os.path.join(d, "*.png")), key=os.path.getmtime)
with open(out + "_index.txt", "w", encoding="utf-8") as f:
    for i, p in enumerate(files):
        im = Image.open(p)
        f.write(f"{i}\t{os.path.basename(p)}\t{im.width}x{im.height}\n")
for s in range(0, len(files), per):
    chunk = files[s:s + per]
    rows = (len(chunk) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell, rows * (cell + 16)), (236, 226, 205))
    dr = ImageDraw.Draw(sheet)
    for k, p in enumerate(chunk):
        im = Image.open(p).convert("RGBA")
        im.thumbnail((cell - 4, cell - 4))
        bg = Image.new("RGBA", im.size, (236, 226, 205, 255))
        bg.alpha_composite(im)
        x, y = (k % cols) * cell, (k // cols) * (cell + 16)
        sheet.paste(bg.convert("RGB"), (x + 2, y + 2))
        dr.text((x + 4, y + cell), str(s + k), fill=(160, 40, 30))
    sheet.save(f"{out}_{s // per}.jpg", quality=80)

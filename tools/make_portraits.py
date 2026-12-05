"""对话半身像：从角色序列帧中取一帧，裁出上半身，放大到统一尺寸。

输出 assets/build/portraits/<id>.png（透明底，512 高）。
以后有专门绘制的高清半身像时，同名放进 assets/portraits/ 即可覆盖（优先使用）。
运行：python tools/make_portraits.py
"""
import os
import sys
from PIL import Image
import numpy as np
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.path.join(ROOT, "assets", "build")
OUT = os.path.join(B, "portraits")
CUSTOM = os.path.join(ROOT, "assets", "portraits")

# id: (图集, 列数, 行数, 列, 行, 取上部比例)
SRC = {
    "traveler": ("character/traveler_downright.png", 4, 4, 0, 0, 0.48),
    "woodcutter": ("b2/npc/woodcutter.png", 4, 5, 0, 1, 0.46),
    "messenger": ("b2/npc/messenger.png", 4, 5, 0, 1, 0.46),
    "painter": ("b2/npc/painter_girl.png", 4, 5, 0, 1, 0.46),
    "scholar": ("b2/npc/old_scholar.png", 4, 5, 0, 1, 0.46),
    "zither": ("b2/npc/zither_player.png", 4, 5, 0, 1, 0.46),
    "granny": ("b2/npc/lantern_granny.png", 4, 5, 0, 1, 0.46),
    "father": ("b2/npc/father.png", 4, 5, 0, 1, 0.46),
    "fisher": ("b3/harbor_folk.png", 4, 6, 0, 0, 0.46),
    "girl": ("b3/harbor_folk.png", 4, 6, 0, 2, 0.46),
    "keeper": ("b3/harbor_folk.png", 4, 6, 0, 4, 0.46),
    "sugar": ("b3/vendors.png", 4, 8, 0, 0, 0.46),
    "dough": ("b3/vendors.png", 4, 8, 0, 2, 0.46),
    "cut": ("b3/vendors.png", 4, 8, 0, 4, 0.46),
    "auntie": ("b3/vendors.png", 4, 8, 0, 6, 0.46),
    "drummer": ("b3/lion_drummer.png", 4, 2, 0, 0, 0.46),
}


def bust(path, cols, rows, c, r, frac):
    im = Image.open(os.path.join(B, path)).convert("RGBA")
    cw, ch = im.width // cols, im.height // rows
    cell = im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
    a = np.array(cell)[:, :, 3]
    lab, n = ndimage.label(a > 40)
    if n > 1:  # 只留最大的一块，去掉旁边漏进来的碎片
        big = 1 + int(np.argmax(ndimage.sum(np.ones_like(a), lab, range(1, n + 1))))
        keep = lab == big
        arr0 = np.array(cell); arr0[~keep, 3] = 0; cell = Image.fromarray(arr0); a = arr0[:, :, 3]
    ys, xs = np.nonzero(a > 40)
    if len(ys) == 0:
        return None
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    yb = y0 + int((y1 - y0) * frac)
    # 以上半身的重心为中心取一个 4:5 的框
    sub = a[y0:yb, x0:x1 + 1] > 40
    cx = x0 + (np.nonzero(sub)[1].mean() if sub.any() else (x1 - x0) / 2)
    h = yb - y0 + 6
    w = int(h * 1.0)  # 方形，正好放进对话框里的小像框
    box = (int(cx - w / 2), max(0, y0 - 6), int(cx + w / 2), yb)
    out = Image.new("RGBA", (box[2] - box[0], box[3] - box[1]), (0, 0, 0, 0))
    out.paste(cell.crop(box), (0, 0))
    # 底边渐隐，像从纸上浮出来
    arr = np.array(out).astype(np.float32)
    n = arr.shape[0]
    fade = np.clip((n - np.arange(n)) / (n * 0.04), 0, 1)[:, None]  # 画像放进方框里，底边只留一点点柔边
    arr[:, :, 3] *= fade
    out = Image.fromarray(arr.astype(np.uint8))
    scale = 512 / out.height
    return out.resize((max(1, int(out.width * scale)), 512), Image.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    for pid, (path, cols, rows, c, r, frac) in SRC.items():
        custom = os.path.join(CUSTOM, pid + ".png")
        if os.path.exists(custom):
            Image.open(custom).convert("RGBA").save(os.path.join(OUT, pid + ".png"))
            print(pid, "custom")
            continue
        img = bust(path, cols, rows, c, r, frac)
        if img is None:
            print(pid, "EMPTY", file=sys.stderr)
            continue
        img.save(os.path.join(OUT, pid + ".png"))
        print(pid, img.size)


if __name__ == "__main__":
    main()

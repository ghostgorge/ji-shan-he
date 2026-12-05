"""第四批素材（卷二～卷四）处理：清理透明边、缩小大图、旅人序列帧归一化、半身像与往事画面。

输出：assets/build/b4/<子目录>/...，character/traveler_row|winter|umbrella.png，portraits/<id>.png，b4/meta.json
用法：python tools/build_batch4.py
"""
import glob
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_assets import SRC, OUT, CELL_W, CELL_H, BASELINE, CHAR_H, bleed, clean, save  # noqa: E402

B4 = os.path.join(SRC, "batch4")
DST = os.path.join(OUT, "b4")

# 宽幅大图缩小一半（省显存）；地面贴图保持原尺寸
HALF_MIN = 1536


def process_images(meta, src=None, dst=None):
    src = src or B4
    dst = dst or DST
    for path in glob.glob(os.path.join(src, "**", "*.png"), recursive=True):
        rel = os.path.relpath(path, src).replace(os.sep, "/")
        if rel.startswith("concept/") or rel == "portraits_sheet.png" or "/portrait_" in "/" + rel:
            continue
        name = os.path.basename(rel)
        a = np.array(Image.open(path).convert("RGBA"))
        a[..., 3][a[..., 3] < 14] = 0
        a = bleed(a)
        im = Image.fromarray(a, "RGBA")
        scale = 1.0
        # 单张大建筑 / 远景长卷：缩一半
        is_sheet = os.path.exists(path[:-4] + ".json") and json.load(open(path[:-4] + ".json", encoding="utf-8")).get("columns", 1) > 1
        if not name.startswith("tex_") and not is_sheet and max(im.size) >= 2048:
            scale = 0.5
        if name.startswith(("cloud_sea", "mountains_autumn", "terraces", "cliff_face", "dragon_rowers", "dragon_boat", "hills_summer", "sky_autumn", "wheat_strips")):
            scale = 0.5
        if scale != 1.0:
            im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.LANCZOS)
        out = os.path.join(dst, rel)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        im.save(out, optimize=True)
        meta[rel[:-4]] = {"w": im.width, "h": im.height, "scale": scale}


def process_traveler(rel, out_name, grid, src_h=250):
    """与 build_assets.process_character 相同的对齐方式，但用固定比例（原图旅人高约 250px），
    这样坐姿（摇橹）不会被放大成站立的高度。"""
    a = clean(np.array(Image.open(os.path.join(B4, rel)).convert("RGBA")), alpha_floor=28, kill_red=False, min_area=60)
    H, W = a.shape[:2]
    cols, rows = grid
    cw, ch = W / cols, H / rows
    scale = CHAR_H / src_h
    sheet = np.zeros((CELL_H * rows, CELL_W * cols, 4), np.uint8)
    for r in range(rows):
        cells = []
        for c in range(cols):
            sub = a[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)].copy()
            m = sub[..., 3] > 0
            if not m.any():
                cells.append(None)
                continue
            lab, n = ndimage.label(ndimage.binary_dilation(sub[..., 3] > 40, iterations=3))
            if n > 1:
                sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
                keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > 120])
                sub[..., 3][~keep] = 0
            ys, xs = np.nonzero(sub[..., 3] > 0)
            y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
            piece = sub[y0:y1 + 1, x0:x1 + 1]
            hgt = y1 - y0 + 1
            band = piece[int(hgt * 0.25):int(hgt * 0.55), :, 3].astype(np.float32)
            anchor = (band.sum(0) * np.arange(band.shape[1])).sum() / max(band.sum(), 1)
            cells.append({"img": piece, "bottom": y1, "anchor": anchor})
        valid = [f for f in cells if f]
        if not valid:
            continue
        row_bottom = max(f["bottom"] for f in valid)
        for c, f in enumerate(cells):
            if not f:
                continue
            im = Image.fromarray(bleed(f["img"]), "RGBA")
            nw, nh = max(1, round(im.width * scale)), max(1, round(im.height * scale))
            im = np.array(im.resize((nw, nh), Image.LANCZOS))
            lift = (row_bottom - f["bottom"]) * scale
            top = int(round(BASELINE - nh - lift))
            left = int(round(CELL_W / 2 - f["anchor"] * scale))
            oy, ox = r * CELL_H, c * CELL_W
            y0, x0 = max(top, 0), max(left, 0)
            y1, x1 = min(top + nh, CELL_H), min(left + nw, CELL_W)
            if y1 > y0 and x1 > x0:
                sheet[oy + y0:oy + y1, ox + x0:ox + x1] = im[y0 - top:y1 - top, x0 - left:x1 - left]
    save(bleed(sheet), f"character/{out_name}.png")


PORTRAIT_IDS = {
    # 卷二
    "ch2/portrait_boatwoman": "boatwoman", "ch2/portrait_silk_girl": "silk_girl", "ch2/portrait_dyer": "dyer",
    "ch2/portrait_umbrella_man": "umbrella_man", "ch2/portrait_storyteller": "storyteller",
    "ch2/portrait_old_painter": "old_painter", "ch2/portrait_dragon_drummer": "dragon_drummer",
    # 卷三
    "ch3/portrait_tea_granny": "tea_granny", "ch3/portrait_farmer": "farmer", "ch3/portrait_weaver": "weaver",
    "ch3/portrait_postmaster": "postmaster", "ch3/portrait_caravan_leader": "caravan_leader",
    "ch3/portrait_little_monk": "little_monk", "ch3/portrait_herbalist": "herbalist",
    # 卷四
    "ch4/portrait_woodcutter_winter": "woodcutter_winter", "ch4/portrait_messenger_winter": "messenger_winter",
    "ch4/portrait_painter_winter": "painter_winter", "ch4/portrait_zither_winter": "zither_winter",
    "ch4/portrait_scholar_winter": "scholar_winter", "ch4/portrait_granny_winter": "granny_winter",
    "ch4/portrait_father_winter": "father_winter",
    # 女儿
    "common/portrait_daughter": "daughter", "common/portrait_daughter_faded": "daughter_faded",
}


def process_portraits():
    os.makedirs(os.path.join(OUT, "portraits"), exist_ok=True)
    for rel, pid in PORTRAIT_IDS.items():
        p = os.path.join(B4, rel + ".png")
        if not os.path.exists(p):
            print("  ! 缺少", rel)
            continue
        im = Image.open(p).convert("RGBA")
        a = np.array(im)
        a[..., 3][a[..., 3] < 10] = 0
        Image.fromarray(bleed(a), "RGBA").save(os.path.join(OUT, "portraits", pid + ".png"), optimize=True)


def process_scenes():
    """往事画面与主视觉：转 jpg。"""
    d = os.path.join(DST, "memory")
    os.makedirs(d, exist_ok=True)
    js = json.load(open(os.path.join(B4, "ch2/memory_ch2.json"), encoding="utf-8"))
    sc = Image.open(os.path.join(B4, "ch2/memory_ch2.png")).convert("RGB")
    for i, (x, y, w, h) in enumerate(js["content_rects"], 1):
        sc.crop((x, y, x + w, y + h)).save(os.path.join(d, f"ch2_{i}.jpg"), quality=90)
    for name in ["ch2_key", "ch3_key", "ch4_key", "ending_v4"]:
        Image.open(os.path.join(B4, f"concept/{name}.png")).convert("RGB").resize((1600, 900), Image.LANCZOS) \
            .save(os.path.join(d, f"{name}.jpg"), quality=88)


def process_batch5():
    """第五批：补全的建筑、往事画面，卷二卷三的分层素材，卷四冬天的摊位。"""
    src = os.path.join(SRC, "batch5")
    dst = os.path.join(OUT, "b5")
    meta = {}
    process_images(meta, src, dst)
    d = os.path.join(DST, "memory")
    os.makedirs(d, exist_ok=True)
    for name, prefix, start in [("memory_ch2b", "ch2", 5), ("memory_ch3", "ch3", 1), ("memory_ch4", "ch4", 1)]:
        js = json.load(open(os.path.join(src, f"missing/{name}.json"), encoding="utf-8"))
        sc = Image.open(os.path.join(src, f"missing/{name}.png")).convert("RGB")
        for i, (x, y, w, h) in enumerate(js["content_rects"]):
            sc.crop((x, y, x + w, y + h)).save(os.path.join(d, f"{prefix}_{start + i}.jpg"), quality=90)
    # 一格只画一棵树的图集：去掉从相邻格伸进来的残片（夹竹桃格里有半截乌桕）
    for rel, cols, rows in [("ch2/summer_trees", 4, 2)]:
        keep_main_piece(os.path.join(dst, rel + ".png"), cols, rows)
    with open(os.path.join(dst, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=0)
    print("第五批", len(meta), "张")


def process_batch6():
    """第六批：卷二～卷四的生灵 / 草木图鉴、年货、卷四往事五～七、手账图标与拾遗底纹。"""
    src = os.path.join(SRC, "batch6")
    dst = os.path.join(OUT, "b6")
    meta = {}
    process_images(meta, src, dst)
    # 图鉴条：记下每张的脚底线（放进场景当静止小卡片时用）
    for rel in ["ch2/life_summer", "ch3/life_autumn", "ch4/life_winter", "ch2/plants_summer", "ch3/plants_autumn", "ch4/plants_winter", "ch4/new_year_goods"]:
        a = np.array(Image.open(os.path.join(dst, rel + ".png")))[..., 3]
        ys = np.nonzero(a.max(1) > 40)[0]
        meta[rel]["base"] = int(ys.max()) + 1 if len(ys) else a.shape[0]
    d = os.path.join(DST, "memory")
    js = json.load(open(os.path.join(src, "ch4/memory_ch4b.json"), encoding="utf-8"))
    sc = Image.open(os.path.join(src, "ch4/memory_ch4b.png")).convert("RGB")
    for i, (x, y, w, h) in enumerate(js["content_rects"]):
        sc.crop((x, y, x + w, y + h)).save(os.path.join(d, f"ch4_{5 + i}.jpg"), quality=90)
    with open(os.path.join(dst, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=0)
    print("第六批", len(meta), "张", {k: v.get("base") for k, v in meta.items()})


def keep_main_piece(path, cols, rows):
    a = np.array(Image.open(path).convert("RGBA"))
    H, W = a.shape[:2]
    cw, ch = W // cols, H // rows
    for r in range(rows):
        for c in range(cols):
            sub = a[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
            lab, n = ndimage.label(ndimage.binary_dilation(sub[..., 3] > 40, iterations=2))
            if n < 2:
                continue
            sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
            big = int(np.argmax(sizes)) + 1
            drop = (lab != big) & (lab > 0)
            sub[..., 3][drop] = 0
    Image.fromarray(a, "RGBA").save(path, optimize=True)


def main():
    meta = {}
    print("图片 → build/b4")
    process_images(meta)
    print("旅人：摇橹 / 冬装 / 撑伞")
    process_traveler("common/traveler_row.png", "traveler_row", (4, 4))
    process_traveler("common/traveler_winter.png", "traveler_winter", (4, 4))
    process_traveler("common/traveler_umbrella.png", "traveler_umbrella", (4, 2))
    print("半身像")
    process_portraits()
    print("往事与主视觉")
    process_scenes()
    with open(os.path.join(DST, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=0)
    print("完成", len(meta), "张")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "b5":
        process_batch5()
    elif len(sys.argv) > 1 and sys.argv[1] == "b6":
        process_batch6()
    else:
        main()
        process_batch5()

"""
《山河折页》素材管线：把 assets/ 下的原始图清洗、切分、对齐，输出到 assets/build/。

用法：python tools/build_assets.py
依赖：pillow numpy scipy
"""
import json
import os

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets")
OUT = os.path.join(SRC, "build")

# 角色序列帧单元格（输出）
CELL_W, CELL_H = 224, 256
CHAR_H = 222          # 待机帧角色高度（像素）
BASELINE = CELL_H - 8  # 脚底基线


def load(rel):
    return np.array(Image.open(os.path.join(SRC, rel)).convert("RGBA"))


def save(arr, rel):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray(arr.astype(np.uint8), "RGBA").save(path, optimize=True)
    return path


def bleed(a):
    """把半透明/透明像素的 RGB 替换为最近不透明像素的颜色，避免缩放过滤时出现彩边。"""
    a = a.copy()
    solid = a[..., 3] > 200
    if solid.any():
        _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
        soft = ~solid
        a[..., :3][soft] = a[iy[soft], ix[soft], :3]
    return a


def clean(a, alpha_floor=24, kill_red=True, min_area=0):
    a = a.copy()
    r, g, b = (a[..., i].astype(np.float32) for i in range(3))
    al = a[..., 3]
    if kill_red:
        red = (r > 80) & (g < 0.5 * r) & (b < 0.5 * r)
        al[red] = 0
    al[al < alpha_floor] = 0
    if min_area:
        lab, n = ndimage.label(al > 0)
        if n:
            areas = ndimage.sum(np.ones_like(al), lab, range(1, n + 1))
            for i, s in enumerate(areas, 1):
                if s < min_area:
                    al[lab == i] = 0
    a[..., 3] = al
    return a


def components(a, thresh=100, dilate=10, min_area=3000):
    """按连通域拆分图集中的物件，返回按阅读顺序排序的 bbox 列表。"""
    mask = a[..., 3] > thresh
    mask = ndimage.binary_dilation(mask, iterations=dilate)
    lab, n = ndimage.label(mask)
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        area = (lab[sl] == i).sum()
        if area < min_area:
            continue
        boxes.append((sl, i))
    h = a.shape[0]
    rows = 2 if len(boxes) > 3 else 1

    def key(item):
        sl, _ = item
        cy = (sl[0].start + sl[0].stop) / 2
        cx = (sl[1].start + sl[1].stop) / 2
        return (int(cy // (h / rows)), cx)

    boxes.sort(key=key)
    return lab, boxes


def split_sheet(rel, names, out_dir, alpha_floor=30, blur=None, min_area=3000, rows=None):
    a = clean(load(rel), alpha_floor=alpha_floor, kill_red=False)
    lab, boxes = components(a, min_area=min_area)
    meta = {}
    if len(boxes) != len(names):
        print(f"  ! {rel}: 找到 {len(boxes)} 个物件，期望 {len(names)}")
    for (sl, idx), name in zip(boxes, names):
        piece = a[sl].copy()
        piece[..., 3][lab[sl] != idx] = 0
        ys, xs = np.nonzero(piece[..., 3] > 0)
        piece = piece[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        piece = np.pad(piece, ((6, 6), (6, 6), (0, 0)))
        piece = bleed(piece)
        save(piece, f"{out_dir}/{name}.png")
        meta[name] = {"w": int(piece.shape[1]), "h": int(piece.shape[0])}
        if blur and name in blur:
            im = Image.fromarray(piece.astype(np.uint8), "RGBA")
            pad = 24
            big = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2))
            big.paste(im, (pad, pad))
            # 预乘后模糊，避免黑边
            arr = np.array(big).astype(np.float32)
            al = arr[..., 3:4] / 255
            pre = np.concatenate([arr[..., :3] * al, arr[..., 3:4]], axis=-1)
            pre = np.array(Image.fromarray(pre.astype(np.uint8), "RGBA").filter(ImageFilter.GaussianBlur(7))).astype(np.float32)
            al2 = np.clip(pre[..., 3:4] / 255, 1e-4, 1)
            out = np.concatenate([np.clip(pre[..., :3] / al2, 0, 255), pre[..., 3:4]], axis=-1)
            save(out, f"{out_dir}/{name}_blur.png")
            meta[name + "_blur"] = {"w": big.width, "h": big.height}
    return meta


# ---------------------------------------------------------------- 角色
def process_character(rel, out_name, grid=(4, 4)):
    a = clean(load(rel), alpha_floor=28, kill_red=True, min_area=60)
    H, W = a.shape[:2]
    cols, rows = grid
    cw, ch = W / cols, H / rows
    mask = ndimage.binary_dilation(a[..., 3] > 40, iterations=4)
    lab, n = ndimage.label(mask)
    cells = [[np.zeros(a.shape[:2], bool) for _ in range(cols)] for _ in range(rows)]
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        comp = lab == i
        if comp.sum() < 150:
            continue
        cy, cx = ndimage.center_of_mass(comp)
        r, c = min(int(cy // ch), rows - 1), min(int(cx // cw), cols - 1)
        cells[r][c] |= comp

    frames = []
    for r in range(rows):
        row = []
        for c in range(cols):
            m = cells[r][c] & (a[..., 3] > 0)
            ys, xs = np.nonzero(m)
            if len(ys) == 0:
                row.append(None)
                continue
            y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
            sub = a[y0:y1 + 1, x0:x1 + 1].copy()
            sub[..., 3][~m[y0:y1 + 1, x0:x1 + 1]] = 0
            hgt = y1 - y0 + 1
            # 躯干（25%–55% 高度）的水平重心作为锚点
            band = sub[int(hgt * 0.25):int(hgt * 0.55), :, 3].astype(np.float32)
            cxl = (band.sum(0) * np.arange(band.shape[1])).sum() / max(band.sum(), 1)
            row.append({"img": sub, "h": hgt, "bottom": y1, "anchor": cxl})
        frames.append(row)

    ref = np.median([f["h"] for f in frames[0] if f]) if any(frames[0]) else 300
    scale = CHAR_H / ref
    sheet = np.zeros((CELL_H * rows, CELL_W * cols, 4), np.uint8)
    for r, row in enumerate(frames):
        valid = [f for f in row if f]
        if not valid:
            continue
        row_bottom = max(f["bottom"] for f in valid)
        for c, f in enumerate(row):
            if not f:
                continue
            im = Image.fromarray(bleed(f["img"]), "RGBA")
            nw, nh = max(1, round(im.width * scale)), max(1, round(im.height * scale))
            im = np.array(im.resize((nw, nh), Image.LANCZOS))
            lift = (row_bottom - f["bottom"]) * scale  # 保留跑步腾空
            top = int(round(BASELINE - nh - lift))
            left = int(round(CELL_W / 2 - f["anchor"] * scale))
            # 贴入单元格（裁掉越界部分）
            oy, ox = r * CELL_H, c * CELL_W
            y0, x0 = max(top, 0), max(left, 0)
            y1, x1 = min(top + nh, CELL_H), min(left + nw, CELL_W)
            if y1 <= y0 or x1 <= x0:
                continue
            patch = im[y0 - top:y1 - top, x0 - left:x1 - left]
            sheet[oy + y0:oy + y1, ox + x0:ox + x1] = patch
    save(bleed(sheet), f"character/{out_name}.png")
    return {"cols": cols, "rows": rows, "cellW": CELL_W, "cellH": CELL_H, "baseline": BASELINE}


# ---------------------------------------------------------------- 贴图
def make_seamless(tile):
    h, w = tile.shape[:2]
    shifted = np.roll(np.roll(tile, h // 2, 0), w // 2, 1)
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.minimum(np.minimum(xx, w - 1 - xx) / (w / 2), np.minimum(yy, h - 1 - yy) / (h / 2))
    wgt = np.clip(d * 2.2, 0, 1)[..., None]
    return (tile * wgt + shifted * (1 - wgt)).astype(np.uint8)


def process_tiles():
    a = load("textures/ground_tiles_old.png")
    names = [["gravel", "stone", "wood"], ["moss", "dirt", "water"]]
    th, tw = a.shape[0] // 2, a.shape[1] // 3
    for r in range(2):
        for c in range(3):
            t = a[r * th:(r + 1) * th, c * tw:(c + 1) * tw].astype(np.float32)
            t = t[6:-6, 6:-6]  # 去掉接缝处的分隔线
            t = make_seamless(t)
            t = np.array(Image.fromarray(t, "RGBA").resize((512, 512), Image.LANCZOS))
            t[..., 3] = 255
            save(t, f"textures/{names[r][c]}.png")


def process_paper():
    rng = np.random.default_rng(7)
    n = 512
    base = np.zeros((n, n), np.float32)
    for octave, amp in [(8, 0.5), (32, 0.3), (128, 0.2)]:
        small = rng.random((octave, octave)).astype(np.float32)
        base += np.array(Image.fromarray((small * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC)) / 255 * amp
    fib = Image.new("L", (n, n), 0)
    from PIL import ImageDraw
    dr = ImageDraw.Draw(fib)
    for _ in range(900):
        x, y = rng.random(2) * n
        ang = rng.random() * np.pi
        ln = 6 + rng.random() * 28
        dr.line([(x, y), (x + np.cos(ang) * ln, y + np.sin(ang) * ln)], fill=int(40 + rng.random() * 70), width=1)
    fib = np.array(fib.filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32) / 255
    v = 0.9 + (base - base.mean()) * 0.18 + fib * 0.1
    # 无缝
    v = make_seamless(np.repeat((np.clip(v, 0, 1) * 255)[..., None], 4, -1)).astype(np.float32)[..., 0] / 255
    rgb = np.stack([v * 243, v * 234, v * 215], -1)
    out = np.concatenate([np.clip(rgb, 0, 255), np.full((n, n, 1), 255)], -1)
    save(out, "textures/paper.png")


def process_shadow():
    n = 128
    yy, xx = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1
    d = np.sqrt(xx ** 2 + yy ** 2)
    al = np.clip(1 - d, 0, 1) ** 1.6 * 255
    out = np.zeros((n, n, 4), np.float32)
    out[..., 0], out[..., 1], out[..., 2] = 70, 55, 70
    out[..., 3] = al
    save(out, "fx/shadow_blob.png")


def process_backdrops():
    os.makedirs(os.path.join(OUT, "backdrop"), exist_ok=True)
    for name in ["lake_mountains", "sea_horizon"]:
        im = Image.open(os.path.join(SRC, f"backdrop/{name}.png")).convert("RGBA")
        im.save(os.path.join(OUT, f"backdrop/{name}.png"), optimize=True)
    a = clean(load("backdrop/mountain_layers_old.png"), alpha_floor=70, kill_red=False, min_area=4000)
    # 去掉偏青色的噪点
    r, g, b, al = (a[..., i].astype(np.float32) for i in range(4))
    cyan = (b > r + 40) & (g > r + 30)
    a[..., 3][cyan] = 0
    lab, boxes = components(a, thresh=80, dilate=6, min_area=20000)
    boxes.sort(key=lambda it: it[0][0].start)
    names = ["mountain_far", "mountain_mid", "mist"]
    for (sl, idx), name in zip(boxes, names):
        piece = a[sl].copy()
        piece[..., 3][lab[sl] != idx] = 0
        # 羽化边缘
        al = Image.fromarray(piece[..., 3]).filter(ImageFilter.GaussianBlur(1.5))
        piece[..., 3] = np.array(al)
        save(bleed(piece), f"backdrop/{name}.png")


B2_SHEETS = [
    "npc/woodcutter.png", "npc/messenger.png", "npc/painter_girl.png", "npc/zither_player.png",
    "npc/old_scholar.png", "npc/lantern_granny.png", "npc/father.png", "npc/village_kids.png",
    "interact/paintables.png", "interact/wind_objects.png", "interact/sound_sources.png", "interact/sail_signal.png",
    "items/pigments.png", "items/gifts.png", "items/tools.png",
    "fx/paint_bloom.png", "fx/wind_gust.png", "fx/music_notes.png", "fx/memory_glow.png",
    "ui/emote_icons.png",
    "interact/foldables.png", "interact/river_lanterns.png", "interact/shadow_play.png",
    "fx/paper_crane.png", "ui/photo_frames.png", "character/traveler_cloak_dyes.png",
    "memory/daughter_child.png",
]
ARTPACK_OVERLAYS = [
    "overlays/water/foam_mottles.png", "overlays/water/reflection_glints.png", "overlays/water/ripple_rings.png",
    "overlays/water/river_current.png", "overlays/water/tidal_foam.png", "overlays/water/wave_crests.png",
    "overlays/depth/far_ridge.png", "overlays/depth/forest_foothills.png", "overlays/depth/lake_fog.png",
    "sprites/nature/foreground_pine_branch.png",
]


def process_artpack():
    for rel in ARTPACK_OVERLAYS:
        a = load(f"artpack/{rel}")
        a[..., 3][a[..., 3] < 10] = 0
        save(bleed(a), f"ap/{rel}")
    # 标题封面：开场书页 + 节气概念图，每次翻开随机一张
    os.makedirs(os.path.join(OUT, "b2/concept"), exist_ok=True)
    for name in ["solar_qingming", "solar_duanwu", "solar_qixi", "solar_zhongqiu", "solar_dongzhi"]:
        Image.open(os.path.join(SRC, f"batch2/concept/{name}.png")).convert("RGB").resize((1600, 900), Image.LANCZOS) \
            .save(os.path.join(OUT, f"b2/concept/{name}.jpg"), quality=86)
# memory/scenes.png 中 7 幅往事画面的裁切矩形（来自 shanhai-batch2-layout.json）
SCENE_RECTS = [(32, 32), (736, 32), (1440, 32), (2144, 32), (32, 576), (736, 576), (1440, 576)]


def process_batch2():
    for rel in B2_SHEETS:
        a = load(f"batch2/{rel}")
        a[..., 3][a[..., 3] < 16] = 0
        save(bleed(a), f"b2/{rel}")
    sc = Image.open(os.path.join(SRC, "batch2/memory/scenes.png")).convert("RGB")
    os.makedirs(os.path.join(OUT, "b2/memory"), exist_ok=True)
    for i, (x, y) in enumerate(SCENE_RECTS, 1):
        sc.crop((x, y, x + 640, y + 480)).save(os.path.join(OUT, f"b2/memory/scene_{i}.jpg"), quality=90)
    for name in ["ending_lamp", "ending_book_close"]:
        Image.open(os.path.join(SRC, f"batch2/concept/{name}.png")).convert("RGB").resize((1280, 720), Image.LANCZOS) \
            .save(os.path.join(OUT, f"b2/memory/{name}.jpg"), quality=88)


def process_grass():
    """程序化生成手绘草丛：带粗细变化的笔触与淡墨描边。"""
    from PIL import ImageDraw
    rng = np.random.default_rng(11)
    palettes = [
        [(98, 128, 78), (122, 150, 88), (150, 168, 98), (86, 112, 72)],
        [(130, 150, 86), (160, 170, 100), (182, 176, 112), (110, 134, 80)],
        [(92, 122, 86), (118, 146, 96), (138, 160, 104), (80, 104, 74)],
    ]
    for v, pal in enumerate(palettes + [palettes[1]]):
        S = 2
        W, H = 256 * S, 200 * S
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        dr = ImageDraw.Draw(im)
        n = 22 if v < 3 else 16
        blades = []
        for _ in range(n):
            bx = W * (0.5 + rng.normal(0, 0.15))
            h = H * (0.3 + rng.random() * 0.55)
            lean = rng.normal(0, 0.45) * h
            w = (11 + rng.random() * 10) * S
            blades.append((bx, h, lean, w, pal[rng.integers(len(pal))]))
        blades.sort(key=lambda b: -b[1])
        for bx, h, lean, w, col in blades:
            pts_l, pts_r = [], []
            for k in range(13):
                t = k / 12
                x = bx + lean * t * t
                y = H - 4 * S - h * t
                ww = w * (1 - t) ** 0.9 * 0.5
                pts_l.append((x - ww, y)); pts_r.append((x + ww, y))
            poly = pts_l + pts_r[::-1]
            dr.polygon(poly, fill=col + (255,), outline=(58, 54, 50, 150))
            # 叶脉高光
            dr.line([(bx + lean * 0.05, H - 6 * S), (bx + lean * 0.6, H - 4 * S - h * 0.75)], fill=tuple(min(255, c + 30) for c in col) + (120,), width=S)
        if v == 3:
            # 野花点
            for _ in range(7):
                fx, fy = W * (0.25 + rng.random() * 0.5), H * (0.2 + rng.random() * 0.4)
                c = [(246, 240, 226), (240, 214, 120), (214, 170, 196)][rng.integers(3)]
                for p in range(5):
                    a = p / 5 * np.pi * 2
                    dr.ellipse([fx + np.cos(a) * 5 * S - 4 * S, fy + np.sin(a) * 5 * S - 4 * S, fx + np.cos(a) * 5 * S + 4 * S, fy + np.sin(a) * 5 * S + 4 * S], fill=c + (255,), outline=(90, 80, 70, 140))
                dr.ellipse([fx - 3 * S, fy - 3 * S, fx + 3 * S, fy + 3 * S], fill=(220, 160, 60, 255))
        im = im.resize((256, 200), Image.LANCZOS)
        save(bleed(np.array(im)), f"props/grass_{v + 1}.png")


CODEX_SPLIT = {
    "village_props": ["red_lantern", "palace_lantern", "wind_chime", "laundry_rack", "firewood", "water_jar", "basket", "millstone", "bench", "stone_lion", "chimney"],
    "railings_walls": ["stone_rail", "stone_post", "wood_rail", "wood_post", "bamboo_fence", "bamboo_post", "white_wall", "wall_post", "rubble_wall", "rubble_post", "corridor_rail", "corridor_post"],
    "lake_props": ["boat", "net", "mooring_posts", "stone_table", "stele", "stone_lantern"],
    "coast_props": ["tidepool_a", "tidepool_b", "scallop", "snail_shell", "clam", "conch", "starfish", "driftwood", "anchor", "sail_a", "sail_b"],
    "trees_misc": ["willow_a", "willow_b", "maple_red", "maple_orange", "ginkgo", "plum"],
    "grass_flowers": ["grass_a", "grass_b", "grass_c", "grass_d", "violet", "flower_white", "flower_yellow", "flower_lilac", "mushroom_a", "mushroom_b",
                      "mossstone_a", "mossstone_b", "reeds_a", "reeds_b", "lilypads", "lotus_pink", "lotus_white"],
    "rocks": ["pebbles_a", "pebbles_b", "pebbles_c", "pebbles_d", "boulder_a", "boulder_b", "boulder_c", "boulder_d", "poolrock", "taihu", "reef", "seat_stone"],
    "stream_waterfall": ["stream", "waterfall"],
    "pine_split": ["trunk_a", "trunk_b", "trunk_c", "canopy_a", "canopy_b", "canopy_c"],
    "foreground_set": ["fg_pine2", "fg_reeds2", "fg_willow", "fg_bamboo", "fg_maple", "fg_grass"],
    "wind_notes": [f"note_{i}" for i in range(1, 8)],
    "seals": ["seal_square", "seal_round", "seal_gourd", "seal_rect", "seal_oval"],
}
CODEX_GRIDS = ["creatures_a", "creatures_b", "rubbings", "leaves", "particles"]


def components_rows(a, thresh=100, dilate=8, min_area=1500):
    """按连通域切分，并按“行”聚类后从左到右排序。"""
    mask = ndimage.binary_dilation(a[..., 3] > thresh, iterations=dilate)
    lab, n = ndimage.label(mask)
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        if (lab[sl] == i).sum() < min_area:
            continue
        boxes.append((sl, i))
    if not boxes:
        return lab, []
    hs = sorted(sl[0].stop - sl[0].start for sl, _ in boxes)
    tol = hs[len(hs) // 2] * 0.55
    boxes.sort(key=lambda b: (b[0][0].start + b[0][0].stop) / 2)
    rows, cur, cy0 = [], [], None
    for b in boxes:
        cy = (b[0][0].start + b[0][0].stop) / 2
        if cy0 is not None and cy - cy0 > tol:
            rows.append(cur); cur = []
        if not cur:
            cy0 = cy
        cur.append(b)
    rows.append(cur)
    out = []
    for r in rows:
        out += sorted(r, key=lambda b: b[0][1].start)
    return lab, out


def process_codex(meta):
    meta["cx"] = {}
    for sheet, names in CODEX_SPLIT.items():
        a = clean(load(f"codex/{sheet}.png"), alpha_floor=30, kill_red=False)
        lab, boxes = components_rows(a)
        if len(boxes) != len(names):
            print(f"  ! {sheet}: 找到 {len(boxes)} 个物件，期望 {len(names)}")
        for (sl, idx), name in zip(boxes, names):
            piece = a[sl].copy()
            piece[..., 3][lab[sl] != idx] = 0
            ys, xs = np.nonzero(piece[..., 3] > 0)
            piece = np.pad(piece[ys.min():ys.max() + 1, xs.min():xs.max() + 1], ((6, 6), (6, 6), (0, 0)))
            save(bleed(piece), f"cx/{name}.png")
            meta["cx"][name] = {"w": int(piece.shape[1]), "h": int(piece.shape[0])}
    for sheet in CODEX_GRIDS:
        a = load(f"codex/{sheet}.png")
        a[..., 3][a[..., 3] < 16] = 0
        save(bleed(a), f"cx/{sheet}.png")
    for name in ["journal_open", "book_cover"]:
        Image.open(os.path.join(SRC, f"codex/{name}.png")).save(os.path.join(OUT, f"cx/{name}.png"), optimize=True)


B3_HALF = ["temple_mazu", "opera_stage", "tavern", "tea_stall", "fisher_hut"]  # 大幅建筑缩到一半，省显存


def process_batch3():
    import glob as _g
    for path in _g.glob(os.path.join(SRC, "batch3", "*.png")):
        name = os.path.splitext(os.path.basename(path))[0]
        a = np.array(Image.open(path).convert("RGBA"))
        a[..., 3][a[..., 3] < 14] = 0
        a = bleed(a)
        im = Image.fromarray(a, "RGBA")
        if name in B3_HALF:
            im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
        os.makedirs(os.path.join(OUT, "b3"), exist_ok=True)
        im.save(os.path.join(OUT, "b3", name + ".png"), optimize=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    meta = {"character": {}, "props": {}}
    for d in ["down", "downright", "right", "upright", "up"]:
        print("角色", d)
        meta["character"][d] = process_character(f"character/traveler_{d}.png", f"traveler_{d}")
    print("台阶动作 / 点染 / 召风")
    meta["character"]["stairs"] = process_character("character/traveler_turn.png", "traveler_stairs", grid=(4, 2))
    meta["character"]["paint"] = process_character("batch2/character/traveler_paint.png", "traveler_paint", grid=(4, 5))
    meta["character"]["whistle"] = process_character("batch2/character/traveler_whistle.png", "traveler_whistle", grid=(4, 5))
    meta["character"]["fold"] = process_character("batch2/character/traveler_fold.png", "traveler_fold", grid=(4, 5))
    meta["character"]["hum"] = process_character("batch2/character/traveler_hum.png", "traveler_hum", grid=(4, 5))
    meta["character"]["gestures"] = process_character("batch2/character/traveler_gestures.png", "traveler_gestures", grid=(4, 6))
    print("第二批素材")
    process_batch2()
    process_artpack()
    print("草丛")
    process_grass()
    print("Codex 补充素材")
    process_codex(meta)
    print("第三批素材")
    process_batch3()
    print("建筑")
    meta["props"].update(split_sheet("props/buildings_old.png",
                                     ["arch_bridge", "hex_pavilion", "water_pavilion", "house", "corridor", "tower"], "props"))
    print("植被")
    meta["props"].update(split_sheet("props/plants_rocks_old.png",
                                     ["pine", "pine_branch", "reeds", "rock", "fern", "scholar_rock"], "props",
                                     blur={"pine_branch", "reeds", "fern"}))
    print("路块")
    meta["props"].update(split_sheet("props/ground_pieces_old.png",
                                     ["dirt_ramp", "stone_stairs", "wood_dock", "terrace_path", "grass_path", "wet_sand"], "props"))
    print("水面")
    meta["props"].update(split_sheet("fx/water_decals_old.png",
                                     ["water_glint", "water_ripple", "water_swell", "shore_foam", "water_waves", "water_foam"], "fx",
                                     alpha_floor=60, min_area=20000))
    print("贴图 / 纸纹 / 阴影 / 远景")
    process_tiles()
    process_paper()
    process_shadow()
    process_backdrops()
    with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print("完成 ->", OUT)


if __name__ == "__main__":
    main()

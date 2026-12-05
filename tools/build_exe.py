"""把《寄山河》打包成 Windows 程序：dist/寄山河/寄山河.exe + dist/寄山河/game/（游戏文件）
用法：python tools/build_exe.py
"""
import os
import shutil
import subprocess
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = "寄山河"
OUT = os.path.join(ROOT, "dist", APP)
GAME = os.path.join(OUT, "game")
WORK = os.path.join(ROOT, "build_exe_tmp")

# 游戏运行时用到的文件（原始素材批次 batchN / codex / artpack 不需要）
COPY = [
    "index.html", "src",
    "assets/build", "assets/music", "assets/voice", "assets/ui",
    "node_modules/three/build", "node_modules/three/examples/jsm/postprocessing", "node_modules/three/examples/jsm/shaders",
    "node_modules/three/package.json",
]


def main():
    # 1) 图标：书架上卷一的封面裁成方块
    os.makedirs(WORK, exist_ok=True)
    ico = os.path.join(WORK, "app.ico")
    im = Image.open(os.path.join(ROOT, "assets/build/cx/book_cover_closed.png")).convert("RGBA")
    s = min(im.size)
    im = im.crop(((im.width - s) // 2, (im.height - s) // 2, (im.width + s) // 2, (im.height + s) // 2))
    im.save(ico, sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])

    # 2) 启动器 exe
    subprocess.check_call([sys.executable, "-m", "PyInstaller", "--noconfirm", "--clean", "--onedir", "--windowed",
                           "--name", APP, "--icon", ico, "--distpath", os.path.join(ROOT, "dist"),
                           "--workpath", os.path.join(WORK, "work"), "--specpath", WORK,
                           os.path.join(ROOT, "tools", "launcher.py")])

    # 3) 游戏文件
    if os.path.exists(GAME):
        shutil.rmtree(GAME)
    for rel in COPY:
        src, dst = os.path.join(ROOT, rel), os.path.join(GAME, rel)
        if os.path.isdir(src):
            shutil.copytree(src, dst)
        else:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(src, dst)
    shutil.rmtree(WORK, ignore_errors=True)
    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(OUT) for f in fs)
    print(f"完成：{OUT}　共 {total / 1024 / 1024:.0f} MB")


if __name__ == "__main__":
    main()

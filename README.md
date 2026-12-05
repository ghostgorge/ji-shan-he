# 寄山河

![一本立体书半开着，山水从书页里立起来](故事/img/ending_book_close.jpg)

2.5D 手绘立体书探索游戏，Three.js 制作。

女儿出门学画一年，把走过的山河画成一本书，寄给海边守灯的父亲。书在路上淋了雨，颜色褪了。你是她画在书里的小人，要一页一页替她把颜色补回来，再陪她走完回家的路。

## 开始玩

- **Windows 版**：到 [Releases](https://github.com/ghostgorge/ji-shan-he/releases/latest) 下载 `JiShanHe-v1.0-windows.zip`，解压后双击 `寄山河.exe`。需要电脑上有 Edge 或 Chrome。
- **在线玩**：<https://ghostgorge.github.io/ji-shan-he/>（素材较大，第一次打开要等一会儿，建议用电脑）
- **看故事**：[图文故事网页](https://ghostgorge.github.io/ji-shan-he/%E6%95%85%E4%BA%8B/)，或直接读 [寄山河.md](故事/寄山河.md)

## 四卷

| 春 · 寄往海边的书 | 盛夏 · 弯河 |
|---|---|
| ![楼阁](故事/img/s1_tower.jpg) | ![水乡](故事/img/s2_boat.jpg) |
| **秋 · 麦田与远山** | **冬 · 归** |
| ![麦田](故事/img/s3_wheat.jpg) | ![雪桥](故事/img/s4_bridge.jpg) |

完整剧情见 [故事梗概](故事梗概.md)（有剧透）。

## 操作

| 操作 | 按键 |
|---|---|
| 行走 | WASD / 方向键，按住 Shift 奔跑 |
| 互动 | E |
| 吹口哨召风 | F |
| 哼唱 | Q |
| 拍照 | P |
| 手账、存档、设置 | Esc |

## 从源码运行

需要 Python 3，不用安装其他依赖：

```powershell
python tools/serve.py 5173
```

浏览器打开 <http://localhost:5173>。改动历史和各卷的制作细节见 [开发记录](开发记录.md)。

配音由 ElevenLabs 生成。

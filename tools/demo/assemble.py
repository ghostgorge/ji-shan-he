"""演示视频合成：demo_build/frames（30fps 逐帧画面）+ 分卷配乐（交叉淡入淡出）+ 旁白 → dist/寄山河-演示.mp4
用法：python tools/demo/assemble.py
"""
import json
import os
import subprocess

import imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
B = os.path.join(ROOT, "demo_build")
FF = imageio_ffmpeg.get_ffmpeg_exe()
OUT = os.path.join(ROOT, "dist", "寄山河-演示.mp4")


def main():
    tl = json.load(open(os.path.join(B, "timeline.json"), encoding="utf-8"))
    segs = tl["segments"]
    total = segs[-1]["start"] + segs[-1]["dur"]
    nframes = len([f for f in os.listdir(os.path.join(B, "frames")) if f.endswith(".jpg")])
    start_of = lambda vol: min(s["start"] for s in segs if s["vol"] == vol)
    # 各卷配乐：卷一松林、卷二水乡、卷三秋山、卷四雪夜（片尾再接着放完）
    music = [("forest", 0.0, start_of(2)), ("shuixiang", start_of(2), start_of(3)), ("shan", start_of(3), start_of(4)), ("winter", start_of(4), total)]
    inputs = ["-framerate", "30", "-i", os.path.join(B, "frames", "%05d.jpg")]
    filters, labels = [], []
    xf = 1.2  # 交叉淡入淡出
    for i, (name, a, b) in enumerate(music):
        inputs += ["-i", os.path.join(ROOT, "assets", "music", f"{name}.mp3")]
        n = i + 1
        a0 = max(0.0, a - (xf if i else 0)); length = b - a0 + (xf if i < len(music) - 1 else 0)
        fin = 1.6 if i == 0 else xf
        filters.append(f"[{n}:a]atrim=0:{length:.3f},asetpts=N/SR/TB,afade=t=in:d={fin},afade=t=out:st={max(0, length - (2.5 if i == len(music) - 1 else xf)):.3f}:d={2.5 if i == len(music) - 1 else xf},"
                       f"volume=0.42,adelay={int(a0 * 1000)}|{int(a0 * 1000)}[m{i}]")
        labels.append(f"[m{i}]")
    k = len(music) + 1
    for s in segs:
        if not s.get("text"):
            continue
        inputs += ["-i", os.path.join(B, "voice", s["id"] + ".mp3")]
        d = int((s["start"] + 0.3) * 1000)
        filters.append(f"[{k}:a]loudnorm=I=-15:TP=-1.5:LRA=7,aresample=44100,volume=1.35,adelay={d}|{d}[v{k}]")
        labels.append(f"[v{k}]")
        k += 1
    filters.append(f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:dropout_transition=0,atrim=0:{total:.3f},afade=t=out:st={total - 2:.3f}:d=2[aout]")
    # 画面：片头淡入、片尾淡出
    filters.append(f"[0:v]fade=t=in:st=0:d=1,fade=t=out:st={nframes / 30 - 1.5:.3f}:d=1.5,format=yuv420p[vout]")
    cmd = [FF, "-y", *inputs, "-filter_complex", ";".join(filters), "-map", "[vout]", "-map", "[aout]",
           "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", OUT]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    subprocess.check_call(cmd)
    print("完成：", OUT, f"{os.path.getsize(OUT) / 1024 / 1024:.1f} MB，{nframes / 30:.1f} 秒")


if __name__ == "__main__":
    main()

"""演示视频旁白：用 ElevenLabs 生成每段旁白，量时长，写回 demo_build/timeline.json。
用法（PowerShell）：$env:ELEVENLABS_API_KEY = "…"; python tools/demo/make_voice.py
"""
import json
import os
import re
import subprocess
import urllib.request

import imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "demo_build")
FF = imageio_ffmpeg.get_ffmpeg_exe()


def duration(path):
    r = subprocess.run([FF, "-i", path], capture_output=True, text=True, encoding="utf-8", errors="ignore")
    h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr).groups()
    return int(h) * 3600 + int(m) * 60 + float(s)


def main():
    cfg = json.load(open(os.path.join(ROOT, "tools/demo/script.json"), encoding="utf-8"))
    key = os.environ["ELEVENLABS_API_KEY"]
    os.makedirs(os.path.join(OUT, "voice"), exist_ok=True)
    t = 0.0
    for seg in cfg["segments"]:
        seg["start"] = round(t, 3)
        dur = seg["min"]
        if seg["text"]:
            path = os.path.join(OUT, "voice", seg["id"] + ".mp3")
            if not os.path.exists(path):
                body = json.dumps({"text": seg["text"], "model_id": "eleven_v4", "language_code": "zh",
                                   "voice_settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.35}}).encode()
                req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{cfg['voice']}?output_format=mp3_44100_128",
                                             data=body, headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg"})
                open(path, "wb").write(urllib.request.urlopen(req).read())
            seg["voiceDur"] = round(duration(path), 3)
            dur = max(dur, seg["voiceDur"] + 1.6)
        seg["dur"] = round(dur, 2)
        t += dur
    json.dump(cfg, open(os.path.join(OUT, "timeline.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("总时长", round(t, 1), "秒")
    for s in cfg["segments"]:
        print(s["id"], s["start"], s["dur"], s.get("voiceDur"))


if __name__ == "__main__":
    main()

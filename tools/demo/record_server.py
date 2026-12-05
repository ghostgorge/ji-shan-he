"""演示视频录制用的小服务：提供游戏文件，并接收页面逐帧上传的画面（POST /frame?n=序号，JPEG）。
用法：python tools/demo/record_server.py  → http://127.0.0.1:5182/
"""
import http.server
import os
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FRAMES = os.path.join(ROOT, "demo_build", "frames")


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        if u.path == "/frame":
            os.makedirs(FRAMES, exist_ok=True)
            with open(os.path.join(FRAMES, f"{int(q['n'][0]):05d}.jpg"), "wb") as f:
                f.write(body)
        self.send_response(204)
        self.end_headers()


class S(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


if __name__ == "__main__":
    S(("127.0.0.1", 5182), H).serve_forever()

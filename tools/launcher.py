"""《寄山河》桌面启动器：在本机起一个只给自己用的小服务器，再用 Edge / Chrome 的“应用窗口”打开游戏。
关掉游戏窗口，程序就退出。存档（localStorage）跟着固定端口和独立的浏览器资料夹走，下次打开还在。

打包：python tools/build_exe.py  → dist/寄山河/寄山河.exe（游戏文件在 dist/寄山河/game/）
"""
import http.server
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import webbrowser

APP = "寄山河"
PORTS = [47173, 47174, 47175]  # 端口固定，存档才不会丢（浏览器按“地址+端口”分存档）


def base_dir():
    return os.path.dirname(sys.executable if getattr(sys, "frozen", False) else os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):  # 不输出日志
        pass

    def end_headers(self):  # 每次都核对文件有没有变，换新版本后不会还在用旧代码
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


def start_server(root):
    os.chdir(root)
    for p in PORTS:
        try:
            srv = Server(("127.0.0.1", p), Handler)
        except OSError:
            continue
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        return srv, p
    raise SystemExit("找不到可用的端口")


def find_browser():
    pf = [os.environ.get(k, "") for k in ("ProgramFiles(x86)", "ProgramFiles", "LocalAppData")]
    cands = []
    for root in pf:
        if not root:
            continue
        cands += [os.path.join(root, r"Microsoft\Edge\Application\msedge.exe"), os.path.join(root, r"Google\Chrome\Application\chrome.exe")]
    return next((c for c in cands if os.path.exists(c)), None)


def main():
    root = os.path.join(base_dir(), "game")
    if not os.path.exists(os.path.join(root, "index.html")):
        root = os.path.dirname(base_dir())  # 开发时直接运行 tools/launcher.py
    srv, port = start_server(root)
    url = f"http://127.0.0.1:{port}/"
    browser = find_browser()
    if not browser:
        webbrowser.open(url)
        while True:
            time.sleep(3600)
    profile = os.path.join(os.environ.get("LOCALAPPDATA", base_dir()), APP, "profile")
    os.makedirs(profile, exist_ok=True)
    # v1.0 留下的网页缓存里是旧代码：换一个缓存位置，旧的删掉（存档在别处，不受影响）
    shutil.rmtree(os.path.join(profile, "Default", "Cache"), ignore_errors=True)
    args = [browser, f"--app={url}", f"--user-data-dir={profile}", f"--disk-cache-dir={os.path.join(profile, 'cache')}",
            "--window-size=1440,860", "--no-first-run",
            "--no-default-browser-check", "--autoplay-policy=no-user-gesture-required", "--disable-features=Translate"]
    proc = subprocess.Popen(args)
    proc.wait()  # 游戏窗口关掉，程序结束
    srv.shutdown()


if __name__ == "__main__":
    main()

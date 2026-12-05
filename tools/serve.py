"""本地开发服务：与 python -m http.server 相同，但禁止浏览器缓存，改完代码刷新即生效。
用法：python tools/serve.py [端口，默认 5173]"""
import http.server
import os
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Expires", "0")
        super().end_headers()


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
    # 一卷要同时请求几百张图：默认的连接队列只有 5，会被拒绝连接（页面卡在"纸页铺展中"）
    class Server(http.server.ThreadingHTTPServer):
        request_queue_size = 256
        daemon_threads = True

    Server(("127.0.0.1", port), NoCacheHandler).serve_forever()

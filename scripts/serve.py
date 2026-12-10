"""Servidor estático mínimo com threads.

O `python -m http.server` é single-thread: com 8 texturas de 3-4 MB pedidas em
paralelo ele segura a fila e o jogo fica travado no loading (8%). Este atende
cada requisição numa thread e sai voando.
"""

import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 3011
ROOT = sys.argv[1] if len(sys.argv) > 1 else "out"
# Host padrão é localhost de propósito. Para testar no celular pela tailnet,
# passe 0.0.0.0 como terceiro argumento: `serve.py out 8099 0.0.0.0`.
HOST = sys.argv[3] if len(sys.argv) > 3 else "127.0.0.1"


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # noqa: A002
        pass  # silencioso: não polui o log do processo

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    srv = ThreadingHTTPServer((HOST, PORT), partial(Handler, directory=ROOT))
    srv.daemon_threads = True
    print(f"servindo {os.path.abspath(ROOT)} em http://{HOST}:{PORT}", flush=True)
    srv.serve_forever()

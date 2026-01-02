from http.server import SimpleHTTPRequestHandler
from socketserver import TCPServer

PORT = 8001

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory="static", **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

with TCPServer(("", PORT), Handler) as httpd:
    print(f"Running at http://localhost:{PORT}")
    httpd.serve_forever()

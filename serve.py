"""Serves this folder at http://localhost:5190, on this computer only.

The training room saves its recordings here, into recordings/. They hold hand
positions, never video.
"""
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json

HERE = Path(__file__).resolve().parent
ORIGINS = {"http://localhost:5190", "http://127.0.0.1:5190"}
LIMIT = 40_000_000


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        # Browsers must check for changes, or they mix old and new files.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_POST(self):
        size = int(self.headers.get("Content-Length") or 0)
        # Other websites open in the browser must not be able to write files here.
        if self.path != "/recordings" or self.headers.get("Origin") not in ORIGINS:
            return self.send_error(403)
        if not 0 < size <= LIMIT:
            return self.send_error(413)
        try:
            data = json.loads(self.rfile.read(size))
        except ValueError:
            return self.send_error(400)
        folder = HERE / "recordings"
        folder.mkdir(exist_ok=True)
        name = datetime.now().strftime(("aim" if data.get("kind") == "aim" else "flicks") + "-%Y%m%d-%H%M%S.json")
        (folder / name).write_text(json.dumps(data, separators=(",", ":")))
        body = json.dumps({"saved": name}).encode()
        self.send_response(201)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    print("Open http://localhost:5190")
    ThreadingHTTPServer(("127.0.0.1", 5190), partial(Handler, directory=HERE)).serve_forever()

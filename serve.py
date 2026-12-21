"""Lokalni server igre bez cachea. Prima i prijave bugova iz igre (dev.js) i sprema ih u reports/."""

import base64
import json
import sys
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).parent
REPORTS = ROOT / "reports"
MAX_BYTES = 40_000_000


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        size = int(self.headers.get("Content-Length", 0))
        # Trazi JSON zaglavlje: tudu stranicu preglednik tada zaustavi prije slanja.
        if self.path != "/report" or self.headers.get_content_type() != "application/json" or size > MAX_BYTES:
            self.send_error(400)
            return
        report = json.loads(self.rfile.read(size))
        REPORTS.mkdir(exist_ok=True)
        name = datetime.now().strftime("bug-%m%d-%H%M%S")
        png = report.pop("png", "")
        if png:
            (REPORTS / f"{name}.png").write_bytes(base64.b64decode(png.split(",")[1]))
        (REPORTS / f"{name}.json").write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")
        body = json.dumps({"id": name}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8811
    ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT))).serve_forever()

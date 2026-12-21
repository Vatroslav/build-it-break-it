"""Lokalni server igre bez cachea. Iz igre (dev.js) prima prijave bugova u reports/ i zapise partija u runs/."""

import base64
import json
import sys
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).parent
REPORTS = ROOT / "reports"
RUNS = ROOT / "runs"
MAX_BYTES = 40_000_000


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        size = int(self.headers.get("Content-Length", 0))
        # Trazi JSON zaglavlje: tudu stranicu preglednik tada zaustavi prije slanja.
        if self.path not in ("/report", "/run") or self.headers.get_content_type() != "application/json" or size > MAX_BYTES:
            self.send_error(400)
            return
        data = json.loads(self.rfile.read(size))
        answer = save_runs(data) if self.path == "/run" else save_report(data)
        body = json.dumps(answer).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def save_runs(runs):
    RUNS.mkdir(exist_ok=True)
    with (RUNS / "partije.jsonl").open("a", encoding="utf-8", newline="\n") as f:
        f.writelines(json.dumps(run, ensure_ascii=False) + "\n" for run in runs)
    return {"saved": len(runs)}


def save_report(report):
    REPORTS.mkdir(exist_ok=True)
    name = datetime.now().strftime("bug-%m%d-%H%M%S")
    png = report.pop("png", "")
    if png:
        (REPORTS / f"{name}.png").write_bytes(base64.b64decode(png.split(",")[1]))
    (REPORTS / f"{name}.json").write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")
    return {"id": name}


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8811
    ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT))).serve_forever()

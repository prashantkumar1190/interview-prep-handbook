#!/usr/bin/env python3
"""
Minimal dev server for study.html.
  GET  /api/progress  → returns progress.json (or {} if missing)
  POST /api/progress  → writes request body to progress.json
  *                   → serves static files from this directory
"""
import json
import os
from http.server import HTTPServer, SimpleHTTPRequestHandler

PORT = 8000
HERE = os.path.dirname(os.path.abspath(__file__))
PROGRESS_FILE = os.path.join(HERE, 'progress.json')


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def log_error(self, fmt, *args):
        pass

    # ── routing ──────────────────────────────────────────────

    def do_GET(self):
        if self.path == '/api/progress':
            self._send_json(self._read_progress())
        else:
            super().do_GET()

    def do_POST(self):
        if self.path == '/api/progress':
            length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(length)
            try:
                data = json.loads(body)
                with open(PROGRESS_FILE, 'w') as f:
                    json.dump(data, f, indent=2)
                self._send_json({'ok': True})
            except Exception as e:
                self.send_response(400)
                self.send_header('Content-Type', 'text/plain')
                self.end_headers()
                self.wfile.write(str(e).encode())
        else:
            self.send_response(404)
            self.end_headers()

    # ── helpers ───────────────────────────────────────────────

    def _read_progress(self):
        try:
            with open(PROGRESS_FILE) as f:
                return json.load(f)
        except FileNotFoundError:
            return {}

    def _send_json(self, data):
        body = json.dumps(data).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    import sys
    port = int(sys.argv[1]) if len(sys.argv) > 1 else PORT
    os.chdir(HERE)
    print(f'  http://localhost:{port}/study.html')
    print('  Press Ctrl+C to stop.\n')
    # loopback only: '' would expose the folder (incl. .git) to the whole LAN
    HTTPServer(('127.0.0.1', port), Handler).serve_forever()

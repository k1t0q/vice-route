"""Run the personal VICE ROUTE build on loopback only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
PORT = 8765
URL = f"http://127.0.0.1:{PORT}/?gtamap-preview=1#atlas"
if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    except OSError as exc:
        raise SystemExit(f"Cannot bind personal VICE ROUTE port {PORT}: {exc}")
    with server:
        print(f"Personal VICE ROUTE: {URL}")
        print("Local only. Keep this window open; Ctrl+C stops the server.")
        webbrowser.open(URL)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

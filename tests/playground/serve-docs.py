import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class DocsHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".wasm": "application/wasm",
        ".svg": "image/svg+xml",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--directory", default="build/docs-site")
    args = parser.parse_args()

    directory = Path(args.directory).resolve()

    if not (directory / "index.html").is_file():
        raise SystemExit(f"Documentation site not built: {directory}")

    handler = partial(DocsHandler, directory=str(directory))

    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Serving {directory}")
        print(f"http://127.0.0.1:{args.port}/")

        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

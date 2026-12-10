"""Lokaler Server für Eboria (nur dieser Rechner, nur Python-Standardbibliothek).

    python tools/serve.py              Spiel öffnen
    python tools/serve.py editor.html  Editor öffnen
    python tools/serve.py --no-browser nur Server (z. B. für Werkzeuge)

Der Port ist fest: Der Browser speichert den Editor-Stand je Adresse, ein
anderer Port hätte einen eigenen, leeren Speicher.
"""
import functools
import http.client
import http.server
import pathlib
import sys
import webbrowser

HOST, PORT = "127.0.0.1", 8765
ROOT = pathlib.Path(__file__).resolve().parent.parent
MARKER = "Eboria-Server"


class Handler(http.server.SimpleHTTPRequestHandler):
    server_version = MARKER
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
    }

    def end_headers(self):
        # Ausgetauschte PNGs und Karten sollen beim Neuladen sofort gelten
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        # nur Fehler melden
        if len(args) > 1 and str(args[1])[:1] in "45":
            super().log_message(fmt, *args)


class Server(http.server.ThreadingHTTPServer):
    # Unter Windows könnten sonst zwei Server denselben Port belegen
    allow_reuse_address = sys.platform != "win32"


def already_running():
    """Läuft auf dem Port schon ein Eboria-Server für genau diesen Ordner?"""
    try:
        con = http.client.HTTPConnection(HOST, PORT, timeout=2)
        con.request("HEAD", "/index.html")
        res = con.getresponse()
        return res.status == 200 and MARKER in (res.getheader("Server") or "")
    except OSError:
        return False


def main():
    args = sys.argv[1:]
    browser = "--no-browser" not in args
    page = next((a for a in args if not a.startswith("-")), "index.html")
    url = f"http://{HOST}:{PORT}/{page}"
    try:
        server = Server((HOST, PORT), functools.partial(Handler, directory=str(ROOT)))
    except OSError:
        if already_running():
            print("Der Eboria-Server läuft bereits.")
            if browser:
                webbrowser.open(url)
            return 0
        print(f"Port {PORT} ist von einem anderen Programm belegt. Bitte dieses beenden und neu starten.")
        return 1
    print(f"Eboria läuft auf {url}")
    print("Dieses Fenster offen lassen. Beenden mit Strg+C oder Fenster schließen.")
    if browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""Alle generierten Grafiken als PNGs nach assets/ schreiben (ohne ZIP-Umweg).

    python tools/export_assets.py            schreibt assets/** und assets/manifest.js
    python tools/export_assets.py --check    zeigt nur, was sich ändern würde
    python tools/export_assets.py --out DIR  schreibt in einen anderen Ordner (Vorschau)

Braucht den laufenden Eboria-Server (`python tools/serve.py --no-browser` oder
`Eboria starten.cmd`) und Chrome oder Edge. Der Browser öffnet headless
tools/export-assets.html?dump; die Seite legt alle Dateien als JSON
{ pfad: base64 } in <pre id="dump"> ab. Nur Python-Standardbibliothek.

Ohne Chrome/Edge: tools/export-assets.html im Browser öffnen, ZIP herunterladen
und im Projektordner entpacken.
"""
import base64
import html
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = "http://127.0.0.1:8765/tools/export-assets.html?dump"

CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
]


def find_browser():
    for name in ("chrome", "google-chrome", "chromium", "msedge"):
        p = shutil.which(name)
        if p:
            return p
    for p in CANDIDATES:
        if os.path.exists(p):
            return p
    return None


def dump(browser):
    with tempfile.TemporaryDirectory() as profile:
        cmd = [browser, "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
               f"--user-data-dir={profile}", "--virtual-time-budget=60000", "--dump-dom", URL]
        res = subprocess.run(cmd, capture_output=True, timeout=300)
    dom = res.stdout.decode("utf-8", "replace")
    m = re.search(r'<pre id="dump"[^>]*>(.*?)</pre>', dom, re.S)
    if not m or not m.group(1).strip():
        tail = res.stderr.decode("utf-8", "replace")[-800:]
        raise SystemExit("Kein Export erhalten. Läuft der Eboria-Server auf Port 8765?\n" + tail)
    return json.loads(html.unescape(m.group(1)))


def main():
    args = sys.argv[1:]
    check = "--check" in args
    out = pathlib.Path(args[args.index("--out") + 1]).resolve() if "--out" in args else ROOT
    browser = find_browser()
    if not browser:
        raise SystemExit("Chrome oder Edge nicht gefunden. Bitte tools/export-assets.html im Browser öffnen und das ZIP entpacken.")
    files = dump(browser)
    changed = 0
    for rel, b64 in sorted(files.items()):
        data = base64.b64decode(b64)
        path = out / rel
        if path.exists() and path.read_bytes() == data:
            continue
        changed += 1
        if check:
            print("ändert sich:", rel)
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    print(f"{len(files)} Dateien, {changed} {'würden sich ändern' if check else 'geschrieben'}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

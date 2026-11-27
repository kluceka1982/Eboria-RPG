# assets/ – eigene Pixelgrafiken (optional)

Das Spiel braucht keine Dateien in diesem Ordner, weil alle Grafiken beim Start im
Code erzeugt werden (siehe `docs/ASSETS.md`).

Eigene PNGs legst du so ab:

```
assets/
  tiles/     32×32 (oder 32×48 mit Überhang) – Eintrag `image` in data/tileset.js
  sprites/   Spritesheets für Figuren/Gegner/Objekte – Eintrag `override` in
             data/characters.js bzw. data/entity-types.js
```

Fehlt ein Bild, verwendet das Spiel automatisch die generierte Grafik.

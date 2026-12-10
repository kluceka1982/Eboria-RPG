# assets/ – austauschbare Grafiken

Alle Grafiken des Spiels liegen hier als PNG. Wer eine Datei durch eine eigene im
**gleichen Raster** ersetzt, sieht sie beim nächsten Laden in Spiel und Editor.
Welche Datei welche Grafik ist, steht in `manifest.js`.

Fehlt eine Datei oder lädt sie nicht, erzeugt das Spiel die Grafik wie bisher selbst
im Code (Warnung in der Konsole). Ohne `manifest.js` ist alles generiert.

```
assets/
  manifest.js              Datei → Grafik, Raster, Fußpunkt, Animationen, Prüfsummen (Block hd)
  hd/                      dieselben Dateien doppelt so fein (nur HD-Darstellung)
  sprites/characters/      Figuren (Spieler: wanderer.png, Dorfbewohner: villager_*.png)
  sprites/enemies/         Gegner
  sprites/objects/         Trank, Truhe, Kohlebecken, Startmarker, Fass, Kiste, Laterne,
                           Marktstand, Wegweiser
  ui/                      Herzen (16×16)
  fx/slash.png             Schwerthieb, 72×72 je Frame, Zeilen: down, up, left, right
  tiles/<key>.png          Tiles (key wie in data/tileset.js)
```

## Raster

**Sprite-Sheets** (Figuren, Gegner, Objekte)
- Eine Zeile pro Animation, Frames von links nach rechts, jeder Frame `frameW × frameH`.
- Welche Zeile welche Animation ist und wie viele Frames sie hat, steht in `manifest.js`:
  `anims: { walk_down: [zeile, anzahl], … }`. Wer mehr oder weniger Frames zeichnet, passt dort die Anzahl an.
- `ox`/`oy` ist der Fußpunkt im Frame (dort steht die Figur auf dem Boden).
- Figuren: Ansichten `_down`, `_up`, `_side`. Die Seitenansicht wird **nach rechts** gezeichnet; links wird gespiegelt.
- Gegner: `move`, `idle`, `hurt`, ebenfalls nach rechts gezeichnet.

**Tiles**
- Zellen **32×48**: die oberen 16 px sind der Überhang (Baumkrone, Säulenkopf; wird über
  den Figuren gezeichnet, sonst transparent lassen), darunter die 32×32-Kachel.
- **Spalten = Varianten.** Das Spiel wählt sie nach Position, damit Flächen nicht gekachelt wirken.
  Die Anzahl ergibt sich aus der Bildbreite (Breite / 32), es gehen also 1 bis beliebig viele.
- **Zeilen = Formen:** normale Tiles haben 1 Zeile. Mauern (auch die Palisade) haben 2 Zeilen:
  `face` (Mauerfront, wenn darunter keine Mauer liegt) und `top` (Mauerkrone).
- **Verbindende Tiles** (Dächer, Fachwerkwände, Zäune, Hecken) haben **16 Zeilen** `m0`–`m15`.
  Die Zahl ist die Nachbarmaske: 1 = Nachbar im Norden, 2 = Osten, 4 = Süden, 8 = Westen
  (addiert). `m10` ist also ein Stück mit Nachbarn links und rechts (Zaun quer), `m15` eines
  mitten in der Fläche. Das Spiel wählt die Zeile passend zu den Nachbarn gleicher Gruppe.
- Hindernisse und Deko enthalten ihren Untergrund (z. B. Moos unter dem Baum) bereits im Bild.
- Dorfbewohner verwenden das Blatt ihrer Figur in `sprites/characters/` (Animationen `idle` und `walk`).
- Frameanzahl der mitgelieferten Grafiken: Figuren `idle` 4, `walk` 6, `attack` 5, `hurt` 2
  (Frames 80×80, Fußpunkt 40/72); Gegner `move` 6, `idle` 4, `hurt` 2. Andere Anzahlen
  gehen auch, das Spiel verteilt die Frames anteilig über die Animationsdauer.

**Stil:** Dark Fantasy im modernen 16-Bit-Remake-Look. Licht von oben links, Farben aus
den Rampen in `src/shared/palette.js` (Schatten kühl, Lichter warm), klare
Schattierungsflächen statt Verlauf, selektive dunkle Outline statt Schwarz, keine
halbtransparenten Kantenpixel. Details in `docs/ASSETS.md`.

## HD-Fassungen (`hd/`)

`hd/` spiegelt diesen Ordner mit gleichen Dateinamen, alle Maße verdoppelt: Tile-Zelle
64×96 (32 px Überhang), Spielerframe 160×160, Herzen 32×32, Schwerthieb 144×144.
Genutzt werden sie nur in der HD-Darstellung (Start über `Eboria starten.cmd`).

- **Eigene HD-Grafik:** Datei in `hd/` im doppelten Raster ersetzen.
- **Nur die normale Datei ersetzt:** In HD erscheint sie automatisch kantenglättend verdoppelt,
  die mitgelieferte HD-Fassung wird dann ignoriert. Erkannt wird das über die Prüfsummen in
  `manifest.js`, darum dort nichts von Hand ändern.
- Fehlt `hd/` oder eine Datei darin, wird die normale Grafik verdoppelt.

## Originale wiederherstellen

Bei laufendem Server `python tools/export_assets.py` ausführen: schreibt alle generierten
PNGs (auch `hd/`) und `manifest.js` direkt hierher. Alternativ:
`tools/export-assets.html` im Browser öffnen und „Alle als ZIP herunterladen“ klicken.
Das ZIP enthält `assets/manifest.js` und alle generierten PNGs, auch die in `assets/hd/`. Im Ordner `Eboria-RPG`
entpacken, dabei werden die Dateien hier überschrieben. Einzelne Originale holt man sich
aus dem ZIP heraus.

Nach neuen Figuren, Gegnern oder Tiles in `data/` ebenfalls neu exportieren, damit sie
eine PNG und einen Manifest-Eintrag bekommen. Bis dahin werden sie generiert.

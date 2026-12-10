# Eboria – Dark-Fantasy-Action-RPG + Karteneditor

Online spielen: https://kluceka1982.github.io/Eboria-RPG/ (Editor: https://kluceka1982.github.io/Eboria-RPG/editor.html)

Ein eigenständiges 2D-Action-RPG für den Browser mit schneller Direktsteuerung,
Echtzeitkampf und Erkundung von Raum zu Raum. Die Welt beginnt in einem Dorf
und führt durch verfallene Ruinen, düstere Wälder und alte Verliese. Dazu gibt es einen
separaten Karteneditor. Beide verwenden dasselbe versionierte JSON-Kartenformat.
Es gibt kein Backend, keinen Build-Schritt und keine externen URLs. Alle Grafiken
liegen als austauschbare PNGs in `assets/`.

Über einen kleinen lokalen Server (`Eboria starten.cmd`) läuft das Spiel **in HD**:
1280×720 mit doppelt so fein gezeichneten Grafiken und modernem Licht über PixiJS.
Per Doppelklick auf `index.html` läuft es wie bisher in der klassischen 640×360-Grafik.

## Technische Entscheidungen

| Thema | Entscheidung |
|---|---|
| Interne Auflösung | **HD 1280×720** über den lokalen Server, **Klassisch 640×360** per Doppelklick oder als Rückfall. Beide zeigen denselben Bildausschnitt. Ganzzahlig skaliert in echten Gerätepixeln (Klassisch: 3× bei 1080p, 4× bei 1440p, 6× bei 4K). Bei ungeraden Faktoren verhindert in HD ein Skalierungs-Shader ungleich breite Pixel |
| Tiles | **32×32 px** (in HD 64×64 px), ein Bildschirm = **20×10 Tiles** (640×320) + 40 px HUD-Leiste. Räume sind frei wählbar groß: **8×6 bis 80×60 Tiles** je Raum. Die Spiellogik rechnet immer in 32er-Einheiten |
| Optik | Dark-Fantasy-Pixelkunst im modernen 16-Bit-Remake-Stil: heroisch-schlanke Figuren mit Gelenken und flüssigen Animationen (Laufen 6, Angriff 5 Frames), gemeißelte Cluster-Schattierung, hue-geshiftete Materialrampen, Innenlinien und selektive Outlines, behauene Steine und Laubbüschel, Licht mit Dithering, Partikel, Transparenz. In HD zusätzlich weiches farbiges Licht mit Oberflächenrelief, Lichtkanten und Schlagschatten an Figuren, Glühen, bewegtes Wasser, wiegende Baumkronen, ziehender Nebel, Vignette, Blende beim Raumwechsel und sich auflösende Gegner |
| Grafiken | Prozedural erzeugt (eigene Pixel-Engine) und als PNGs in `assets/` abgelegt, HD-Fassungen doppelt so fein in `assets/hd/`. Datei überschreiben = Grafik austauschen. Fehlt ein PNG, wird die Grafik beim Start erzeugt |
| Technik | Vanilla JavaScript, Canvas 2D und **PixiJS 8** (WebGL2, `vendor/pixi.min.js`, globales `PIXI`, kein Build-Schritt). Klassische `<script>`-Dateien mit Namespace `window.Eboria`, damit das Spiel auch per **Doppelklick** (`file://`) läuft (ES-Module und `fetch()` werden dort vom Browser blockiert) |
| Renderer | `src/game/main.js` wählt HD. Klassisch gilt bei `file://`, fehlendem PixiJS oder WebGL2, Fehler beim Start, verlorenem Grafikkontext oder `?renderer=canvas`. Die Leiste zeigt „HD 1280×720“ oder „Klassisch 640×360 · 3×“, der Tooltip nennt den Grund |
| Spiellogik | Feste 60 Hz (Accumulator), Rendering per `requestAnimationFrame` |
| Kamera | Räume bis Bildschirmgröße stehen still (kleinere mittig). Größere Räume scrollen mit dem Spieler, die Kamera hält am Raumrand. Am Raumrand wird direkt in den verbundenen Raum gewechselt |
| Daten | Karten, Tileset, Gegner- und Objekttypen sowie Figuren liegen als reine Daten in `data/` |

## Projektstruktur

```
index.html              Spiel
editor.html             Karteneditor (läuft eigenständig, ohne das Spiel)
css/                    game.css, editor.css
src/shared/             gemeinsamer Code für Spiel UND Editor
  namespace.js            window.Eboria + Unter-Namespaces
  constants.js            Auflösung, Tile-/Raumgröße, Formatversion, Storage-Keys
  util.js                 Hilfsfunktionen (RNG, Hash, Download, Datei wählen, JSON)
  storage.js              abgesicherter LocalStorage-Zugriff
  palette.js              Materialrampen
  pixel-painter.js        Pixel-Zeichenprimitive mit Schattierung + Outline
  pixel-painter-hd.js     dieselben Primitive in doppelter Dichte (Cluster-Dithering, Materialtexturen)
  pixel-motifs.js         Detailmotive: behauene Steine, Nieten, Rost, Ketten, Nähte, Schädel, Runen, Risse
  sprite-engine.js        Sprite-Sheets, Cache, Spiegeln, Silhouetten, PNG-Overrides
  assets.js               lädt die PNGs aus assets/manifest.js
  asset-export.js         generierte Grafiken → PNG-Raster + manifest.js (ZIP)
  character-rig.js        animierte Figuren aus Körperteilen + Posen
  creature-gen.js         prozeduraler Monster-Generator
  pixel-font.js           Bitmap-Font 5×7 mit Umlauten
  sprites.js              registriert alle Sprites
  tileset.js              Tile-Texturen (Varianten, Mauerfront/-krone, Überhänge)
  lighting.js             Dunkelheit + Lichtquellen (gedithert)
  particles.js            Partikel (Funken, Nebel, Staub, Treffer)
  map-schema.js           Prüfen/Normalisieren/Migrieren des Kartenformats
  world-layout.js         Räume automatisch aus den Ausgängen anordnen + Miniaturen (Karten)
  room-renderer.js        zeichnet Räume (Spiel und Editor-Vorschau), Tile-Auswahl, Lichter, Zeichenliste
  normal-maps.js          Oberflächenrichtungen (Normalen) und Glühen aus den Grafiken (HD)
  pixi-shaders.js         WebGL-Shader: Licht, Wasser, Nebel, Glühen, Vignette, Skalierung (HD)
  pixi-scene.js           PixiJS-Szene für Spiel und Editor-Vorschau, LOOK-Block mit allen Effektstärken
src/game/               nur Spiel
  config.js               zentrale Tastenbelegung + Gameplay-Werte
  input.js                Tastatur → Aktionen, Richtungs-Stack
  collision.js            achsengetrennte Kollision gegen Tiles und Objekte
  entities.js             Player, Enemy, Npc (Dorfbewohner), WorldObject
  enemy-ai.js             Verhalten (wander, chase, stroll für Dorfbewohner)
  combat.js               Angriffsphasen, Treffer, Schaden, Rückstoß
  world.js                Weltzustand, Raumwechsel, Beute
  renderer.js             Zeichenliste der Szene + klassischer Canvas-Renderer
  pixi-renderer.js        HD-Renderer (PixiJS): Blende beim Raumwechsel, Auflösen besiegter Gegner
  map-view.js             Spielerkarte: HUD-Minimap + Weltkarte (M), nur entdeckte Räume
  hud.js                  Herzen, Hinweise, Pause/Tod/Fehler
  game.js                 Spielschleife, Zustände, Kamera, Dialoge
  main.js                 Start, Kartenquelle, Skalierung, Wahl HD/Klassisch
src/editor/             nur Editor
  editor-state.js         Arbeitsstand, Undo/Redo, Autosave
  room-list.js            Räume verwalten, Raum-Eigenschaften, Raumgröße, Dialog „Neuer Raum“
  tile-palette.js         Tile- und Entity-Auswahl
  tools.js                Pinsel, Füllen, Radierer, Pipette, Platzieren, Verschieben
  grid-editor.js          Raster-Canvas mit Overlays, Randbalken und Vorschau-Ausschnitt
  inspector.js            Auswahl-Panel (Typ, Position, Text für Dorfbewohner/Schilder)
  connections.js          Ausgänge + Prüfliste
  world-map.js            Weltübersicht aller Räume (Klick wählt Raum)
  preview.js              Vorschau im Spielmaßstab (HD, Rückfall auf Klassisch)
  io.js                   Import/Export, LocalStorage, „Im Spiel testen“
  editor-main.js          Start + Tastenkürzel
data/                   reine Daten
  tileset.js              Tile-Definitionen
  entity-types.js         Gegner- und Objekttypen
  characters.js           Figuren-Definitionen
  world.js                Beispielwelt (Dorf 60×30 + 5 verbundene Bildschirme)
assets/                 alle Grafiken als PNG + manifest.js (austauschbar, siehe assets/README.md)
assets/hd/              dieselben Grafiken doppelt so fein (nur HD)
vendor/                 pixi.min.js (PixiJS 8.23.0, MIT-Lizenz in pixi.LICENSE.txt)
tools/export-assets.html  Grafiken neu exportieren / Originale wiederherstellen (ZIP)
tools/export_assets.py  dasselbe direkt nach assets/ (Chrome/Edge headless, Server muss laufen)
tools/serve.py          lokaler Server für HD (nur 127.0.0.1:8765)
Eboria starten.cmd      Server starten + Spiel öffnen
Editor starten.cmd      Server starten + Editor öffnen
docs/MAP_FORMAT.md      Kartenformat v2
docs/ASSETS.md          Pixel-Engine, eigene Figuren/Tiles, PNG-Override
```

`src/shared/` enthält alles, was beide Programme brauchen: Format, Prüfung, Tiles,
Sprites und Raum-Rendering. Dadurch sehen Spiel und Editor-Vorschau identisch aus,
und keine Karteninformation steckt im Spielcode.

## Starten

**Online:** https://kluceka1982.github.io/Eboria-RPG/ läuft direkt in HD, der Editor unter
https://kluceka1982.github.io/Eboria-RPG/editor.html. Gehostet über GitHub Pages direkt aus `main`
(Wurzelordner, `.nojekyll` sorgt für unveränderte Auslieferung), jeder Push ist nach ca. einer Minute online.
Spielstände und Editor-Stand liegen im Browser je Adresse, also getrennt von der lokalen Fassung.

**Lokal:**

1. Den Ordner `Eboria-RPG` lokal speichern bzw. entpacken. Für HD wird **Python 3** gebraucht (python.org).
2. **Spiel in HD:** `Eboria starten.cmd` doppelklicken. Das startet einen kleinen Server unter
   `http://127.0.0.1:8765` (nur von diesem Rechner erreichbar) und öffnet das Spiel im Standardbrowser
   (aktuelles Chrome, Edge oder Firefox). Das schwarze Fenster offen lassen, Schließen beendet den Server.
   Läuft er schon, wird nur der Browser geöffnet.
3. **Editor:** `Editor starten.cmd` doppelklicken (derselbe Server). Er funktioniert auch ohne vorherigen Start des Spiels.
4. **Ohne Python:** `index.html` bzw. `editor.html` doppelklicken. Alles funktioniert gleich, nur in der klassischen 640×360-Grafik.
5. Klassische Grafik trotz Server: `http://127.0.0.1:8765/index.html?renderer=canvas`.

**Einmaliger Umzug:** Der Browser speichert Editor-Stand und entdeckte Karte getrennt je Adresse.
Wer bisher per Doppelklick gearbeitet hat, sichert den Stand dort einmal mit „Export JSON“ und
importiert die Datei im Editor unter `http://127.0.0.1:8765/editor.html`.

**Steuerung im Spiel** (anpassbar in `src/game/config.js`):

| Aktion | Tasten |
|---|---|
| Bewegen (4 Richtungen) | WASD / Pfeiltasten |
| Angriff (Schwerthieb) | Leertaste / J |
| Sprechen / Lesen (vor einer Figur oder einem Schild) | Leertaste / Enter, weiter blättern ebenso |
| Pause | Esc / P |
| Weltkarte ein/aus | M |
| Hilfe ein/aus | H |
| Karte (.json) laden | L |
| Neustart nach dem Tod | Enter |

## Raum erstellen, verbinden und ins Spiel laden

1. **Raum anlegen:** Im Editor unter *Bildschirme* auf „+ Neu“ klicken. Im Dialog Name, Größe (Vorlagen 20×10, 40×10, 20×20, 40×20, 60×30 oder frei), Boden und Rand (z. B. Mauer, Palisade oder ohne) wählen. Der Raum bekommt eine eindeutige ID.
   - **Größe ändern:** Unter *Raum-Eigenschaften* Breite × Höhe eingeben, mit dem 3×3-**Anker** festlegen, welcher Teil stehen bleibt (z. B. ↖ = oben links, neue Fläche entsteht rechts/unten), und „Größe ändern“ klicken. Neue Fläche bekommt den häufigsten Boden des Raums. Fallen Figuren heraus, fragt der Editor nach; Strg+Z macht es rückgängig.
   - Bei großen Räumen hilft **Zoom 0,5×**. Das Raster scrollt, dünne helle Linien markieren die Bildschirmgrenzen, und ein gestrichelter Rahmen zeigt den Ausschnitt der Vorschau (er folgt der Maus).
2. **Gestalten:**
   - Links ein Tile wählen und ins Raster klicken oder ziehen. Rechtsklick setzt Boden, „Füllen“ füllt Flächen.
   - Tiles mit rotem **■** sind blockierend. „Kollision (C)“ zeigt alle blockierenden Felder rot.
   - Unter *Raum-Eigenschaften* stellst du Dunkelheit und Atmosphäre (Glut, Nebel, Staub) ein.
3. **Spielerstart, Gegner, Objekte und Dorfbewohner:** Unter *Figuren & Objekte* einen Eintrag wählen und ins Raster klicken. Mit „Verschieben (V)“ ziehst du ihn an eine andere Stelle, Entf löscht ihn.
   - **Texte:** Dorfbewohner und Wegweiser (mit ✎ markiert) zeigen im Spiel einen Text, wenn der Spieler davor Leertaste/Enter drückt. Figur auswählen und im Panel *Auswahl* den Text eingeben. Leer gilt der Standardtext des Typs.
   - **Häuser:** einige Reihen Dach (Stroh, Schiefer, Ziegel) und darunter eine Reihe Fachwerkwand mit Fenstern und Tür. Dächer, Wände, Zäune und Hecken passen sich automatisch an gleichartige Nachbarn an.
4. **Verbinden:**
   - In der rechten Spalte unter *Ausgänge* für Norden, Süden, Osten oder Westen den Zielraum wählen. Mit „beidseitig verbinden“ wird der Rückweg im Zielraum automatisch gesetzt.
   - Wichtig: Öffne die Mauer an beiden Rändern mit begehbaren Tiles. Die Randbalken zeigen begehbare Abschnitte hell an.
   - Farben der Randbalken: grün = gültig, grau = geschlossen, orange = Warnung (einseitig, blockiert, offen ohne Ausgang), rot = Zielraum fehlt. Die Liste *Prüfung* nennt alle Probleme; ein Klick springt zum Raum.
5. **Testen:** „▶ Im Spiel testen“ (F5) speichert den Stand im Browser und öffnet `index.html?source=editor&room=<aktueller Raum>`.
6. **Ins Spiel übernehmen**, auf einem von zwei Wegen:
   - **Export JSON:** Die Datei im Spiel mit Taste **L** bzw. „Karte laden…“ öffnen.
   - **Export world.js:** Die heruntergeladene Datei als `data/world.js` speichern und die alte ersetzen. Ab dann startet das Spiel immer mit dieser Welt, und der Editor bietet sie als „Beispielwelt“ an.

Der Editor speichert den Arbeitsstand automatisch im LocalStorage. Für Sicherungen
und zum Weitergeben exportierst du die Welt.

## HD-Grafik und Effekte

- **Gleiche Welt, feiner gezeichnet:** Figuren, Gegner, Objekte und Tiles entstehen aus
  denselben Generatoren in doppelter Dichte (`assets/hd/`). Motive, Farben und Fußpunkte
  bleiben, Konturen, Schattierung und Details (Gesichter, Nieten, Maserung) werden feiner.
- **Licht:** dieselben Lichtquellen und dieselbe Dunkelheit (`ambient`) wie in der klassischen
  Grafik, aber weich und farbig. Figuren werden von der Seite der Lichtquelle beleuchtet und
  werfen Schlagschatten, Stein, Dächer und Mauern bekommen Relief, Flammen, Fenster und Runen glühen.
- **Bewegung:** Wasser bewegt sich, Eichen wiegen sich (`fx` in `data/tileset.js`), Nebelräume
  haben ziehenden Nebel, Raumwechsel blenden kurz über, besiegte Gegner lösen sich auf.
  Kamera und Figuren bewegen sich in halben Pixeln, Scrollen wirkt dadurch ruhiger.
- **Stärken einstellen:** alle Effekte zentral im Block `LOOK` in `src/shared/pixi-scene.js`
  (z. B. `bloom`, `castShadow`, `fog`, `vignette`, Farbstimmung je Atmosphäre).
- **Editor:** Das Raster bleibt in der klassischen Grafik. Die **Vorschau** zeigt das HD-Bild
  (Kennzeichen „HD“ neben der Größe, bei „2×“ in voller Auflösung). Gibt es dort ein Problem,
  schaltet sie dauerhaft auf „Klassisch“ zurück, der Tooltip nennt den Grund.
- Spiellogik, Kollision und Kartenformat sind in beiden Darstellungen identisch.

## Weltübersicht und Spielerkarte

- **Editor:** Das Panel *Weltübersicht* (rechte Spalte) zeigt alle Räume als
  Miniaturen. Sie werden automatisch aus den Ausgängen angeordnet: Der Startraum
  liegt in der Mitte, Norden ist oben. Die Linienfarben entsprechen den
  Randbalken. Gestrichelte Linien bedeuten, dass der Zielraum nicht direkt
  daneben Platz hatte. Rote Stummel stehen für einen fehlenden Zielraum,
  unverbundene Räume stehen rechts daneben. Ein Klick wählt den Raum aus.
- **Spiel:** Die HUD-Leiste zeigt eine kleine Umgebungskarte, **M** öffnet die
  Weltkarte (das Spiel pausiert dabei). Sichtbar sind nur Räume, die der Spieler
  schon betreten hat. Wohin Ausgänge führen, erscheint als unerforschter Umriss
  mit „?“. Die entdeckten Räume werden je Welt im Browser gespeichert und
  bleiben nach Tod und Neuladen erhalten. Der Button „Neustart“ setzt sie
  zurück. Beim Test aus dem Editor startet die Karte jedes Mal leer und wird
  nicht gespeichert.
- Die Anordnung wird nur berechnet, das Kartenformat bleibt unverändert.

## Beispielwelt

Das Spiel beginnt im **Dorf Eborhain** (60×30 Tiles, 3×3 Bildschirme): Palisade
mit Osttor, Marktplatz mit Brunnen, Marktständen und Laternen, sechs Häuser mit
Stroh-, Schiefer- und Ziegeldächern (eines davon das Gasthaus), ein eingezäunter Kohlacker, ein
Teich mit Steg und ein Pferch. Drei Dorfbewohner (Dorfälteste, Händlerin, Bauer)
spazieren umher und lassen sich ansprechen, vier Wegweiser lassen sich lesen.

Durch das Osttor geht es zu fünf verbundenen Bildschirmen: **Verfallenes Tor**
↔ **Düsterwald** (Norden), **Moorpfad** (Osten) ↔ **Verliestreppe** (Süden) ↔
**Alte Gruft** (Westen). Dort warten die Gegner Grabkriecher, Aschenwicht und
Moorschlund sowie Truhen, Heiltränke und Kohlebecken als Lichtquellen.

## Erweitern

- **Tasten und Werte:** `src/game/config.js` (Geschwindigkeit, Rückstoß, Unverwundbarkeit, Angriffe)
- **Grafik austauschen:** PNG in `assets/` im gleichen Raster überschreiben, für HD in `assets/hd/` (siehe `assets/README.md`)
- **Effektstärken:** `LOOK` in `src/shared/pixi-scene.js`
- **Neues Tile, neue Figur, neues Monster:** siehe `docs/ASSETS.md`
- **Neues Gegnerverhalten:** `src/game/enemy-ai.js` → `behaviors`
- **Neuer Dorfbewohner:** Figur in `data/characters.js` + Eintrag in `data/entity-types.js` → `npcs` (Name, Tempo, `leash`, Standardsätze `lines`)
- **Neue Waffe:** Eintrag in `Config.attacks` und `Combat.startAttack(p, Config.attacks.neu)`
- **Formatänderungen:** `version` erhöhen und `migrate()` in `src/shared/map-schema.js` ergänzen

## Mögliche nächste Ausbauschritte

1. **Sound:** Effekte und Musik per WebAudio (prozedural oder eigene Dateien), Raum-Musik über `onRoomEntered`
2. **Kampf ausbauen:** Ausweichrolle, aufladbarer Hieb, Fernkampf, Gegner-Angriffsmuster mit Vorwarnung, Bossraum
3. **Fortschritt:** Speicherstände in LocalStorage, Schlüssel und verschlossene Türen, Schalter, Erfahrung und Level
4. **Dialoge ausbauen:** Gesprächsbäume, Händler, Aufträge, Türen in Häuser (Innenräume als eigene kleine Räume)
5. **Eingabe:** Gamepad-Unterstützung (Gamepad API), Tastenbelegung im Spiel ändern
6. **Editor-Komfort:** Rechteck-Werkzeug, Kopieren und Einfügen von Bereichen, Eigenschaften pro Entity (z. B. Truhen-Inhalt), Raumpositionen in der Weltübersicht von Hand verschieben
7. **Grafik:** Autotiling für Wasser- und Wegkanten, weitere Körper-Templates (Vierbeiner, Flieger), Sprite-Editor für den CharacterRig, Licht, das von Mauern verdeckt wird

## Lizenz

Copyright © 2026 Philipp Kluck – **alle Rechte vorbehalten**. Spielen und die Nutzung des Editors sind erlaubt, ebenso das Ansehen des Quellcodes; Kopieren, Verändern, Weitergeben oder Verwenden von Code, Grafik, Karten und Texten in anderen Projekten nur mit schriftlicher Erlaubnis. Einzelheiten in [`LICENSE`](LICENSE). Ausgenommen ist [PixiJS](https://github.com/pixijs/pixijs) in `vendor/` (MIT-Lizenz).

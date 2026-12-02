# Eboria – Dark-Fantasy-Action-RPG + Karteneditor

Ein eigenständiges 2D-Action-RPG für den Browser mit schneller Direktsteuerung,
Echtzeitkampf und Erkundung von Raum zu Raum. Die Welt beginnt in einem Dorf
und führt durch verfallene Ruinen, düstere Wälder und alte Verliese. Dazu gibt es einen
separaten Karteneditor. Beide verwenden dasselbe versionierte JSON-Kartenformat.
Es gibt kein Backend, keinen Build-Schritt und keine externen URLs. Alle Grafiken
liegen als austauschbare PNGs in `assets/`.

## Technische Entscheidungen

| Thema | Entscheidung |
|---|---|
| Interne Auflösung | **640×360** (16:9). Ganzzahlig skaliert in echten Gerätepixeln: 3× bei 1080p, 4× bei 1440p, 6× bei 4K. `image-rendering: pixelated` und `imageSmoothingEnabled = false` |
| Tiles | **32×32 px**, ein Bildschirm = **20×10 Tiles** (640×320) + 40 px HUD-Leiste. Räume sind frei wählbar groß: **8×6 bis 80×60 Tiles** je Raum |
| Optik | 2D-Pixelkunst im Stil der 32-Bit-Ära (PSX/Saturn): Materialrampen, schattierte 32–48-px-Sprites, farbige Outlines, Licht mit Dithering, Partikel, Transparenz |
| Grafiken | Prozedural erzeugt (eigene Pixel-Engine) und als PNGs in `assets/` abgelegt; Datei überschreiben = Grafik austauschen. Fehlt ein PNG, wird die Grafik beim Start erzeugt |
| Technik | Vanilla JavaScript + Canvas 2D. Klassische `<script>`-Dateien mit Namespace `window.Eboria`, damit das Spiel per **Doppelklick** (`file://`) läuft (ES-Module und `fetch()` werden dort vom Browser blockiert) |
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
  room-renderer.js        zeichnet Räume (Spiel und Editor-Vorschau)
src/game/               nur Spiel
  config.js               zentrale Tastenbelegung + Gameplay-Werte
  input.js                Tastatur → Aktionen, Richtungs-Stack
  collision.js            achsengetrennte Kollision gegen Tiles und Objekte
  entities.js             Player, Enemy, Npc (Dorfbewohner), WorldObject
  enemy-ai.js             Verhalten (wander, chase, stroll für Dorfbewohner)
  combat.js               Angriffsphasen, Treffer, Schaden, Rückstoß
  world.js                Weltzustand, Raumwechsel, Beute
  renderer.js             Zeichnen der Szene
  map-view.js             Spielerkarte: HUD-Minimap + Weltkarte (M), nur entdeckte Räume
  hud.js                  Herzen, Hinweise, Pause/Tod/Fehler
  game.js                 Spielschleife, Zustände, Kamera, Dialoge
  main.js                 Start, Kartenquelle, Skalierung
src/editor/             nur Editor
  editor-state.js         Arbeitsstand, Undo/Redo, Autosave
  room-list.js            Räume verwalten, Raum-Eigenschaften, Raumgröße, Dialog „Neuer Raum“
  tile-palette.js         Tile- und Entity-Auswahl
  tools.js                Pinsel, Füllen, Radierer, Pipette, Platzieren, Verschieben
  grid-editor.js          Raster-Canvas mit Overlays, Randbalken und Vorschau-Ausschnitt
  inspector.js            Auswahl-Panel (Typ, Position, Text für Dorfbewohner/Schilder)
  connections.js          Ausgänge + Prüfliste
  world-map.js            Weltübersicht aller Räume (Klick wählt Raum)
  preview.js              Vorschau im Spielmaßstab
  io.js                   Import/Export, LocalStorage, „Im Spiel testen“
  editor-main.js          Start + Tastenkürzel
data/                   reine Daten
  tileset.js              Tile-Definitionen
  entity-types.js         Gegner- und Objekttypen
  characters.js           Figuren-Definitionen
  world.js                Beispielwelt (Dorf 60×30 + 5 verbundene Bildschirme)
assets/                 alle Grafiken als PNG + manifest.js (austauschbar, siehe assets/README.md)
tools/export-assets.html  Grafiken neu exportieren / Originale wiederherstellen (ZIP)
docs/MAP_FORMAT.md      Kartenformat v2
docs/ASSETS.md          Pixel-Engine, eigene Figuren/Tiles, PNG-Override
```

`src/shared/` enthält alles, was beide Programme brauchen: Format, Prüfung, Tiles,
Sprites und Raum-Rendering. Dadurch sehen Spiel und Editor-Vorschau identisch aus,
und keine Karteninformation steckt im Spielcode.

## Starten

1. Den Ordner `Eboria-RPG` lokal speichern bzw. entpacken.
2. **Spiel:** `index.html` doppelklicken. Es öffnet sich im Standardbrowser (Chrome, Edge oder Firefox) mit der Beispielwelt.
3. **Editor:** `editor.html` doppelklicken. Er funktioniert auch ohne vorherigen Start des Spiels.
4. Optional, falls ein Browser `file://` einschränkt: einen beliebigen statischen Server im Ordner starten, z. B. `python -m http.server 8765`, und `http://localhost:8765/` öffnen. Nötig ist das nicht.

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
- **Grafik austauschen:** PNG in `assets/` im gleichen Raster überschreiben (siehe `assets/README.md`)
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
7. **Grafik:** Autotiling für Wasser- und Wegkanten, weitere Körper-Templates (Vierbeiner, Flieger), Sprite-Editor für den CharacterRig

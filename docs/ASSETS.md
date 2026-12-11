# Grafiken: Pixel-Engine und eigene Assets

Alle Grafiken liegen als **austauschbare PNGs in `assets/`** (Liste: `assets/manifest.js`).
Erzeugt werden sie von einer eigenen Pixel-Engine im Code. Fehlt ein PNG, erzeugt das
Spiel die Grafik beim Start selbst, deshalb laufen Spiel und Editor auch ganz ohne
Bilddateien. Externe URLs gibt es nicht. Der Look ist **Dark Fantasy im modernen
16-Bit-Remake-Stil**: heroisch-schlanke Figuren mit Gelenken statt Spielzeug-Proportionen,
gemeißelte Cluster-Schattierung mit Kernschatten statt Kunststoffverlauf, hue-geshiftete
Rampen (kühle Tiefen, warme Lichter), Innenlinien zwischen den Teilen, selektive Outlines,
Glanz nur auf Metall, Glas und Chitin.

## Bausteine

| Datei | Aufgabe |
|---|---|
| `src/shared/palette.js` | Materialrampen (Stein, Moos, Eisen, Stoff, Glut …), je 5–8 Stufen von dunkel nach hell. Beim Laden bekommt jede Rampe einen Hue-Shift (`remaster`), `Palette.material()` ordnet sie einer Materialklasse zu (Metall, Stoff, Haut …). |
| `src/shared/pixel-painter.js` | `Surface`: Zeichnen auf Pixelebene ohne Antialiasing. Ellipse, Kapsel (mit `bulge` für Muskeln), Rechteck, Polygon und `fillFn` (freie Form mit eigenen Normalen) werden je Materialklasse schattiert: Bänder, Kernschatten, schmales Reflexlicht, Glanz nur auf Metall/Glas/Chitin. `o.contour` zieht Innenlinien und Kontaktschatten, wo eine Form über Gezeichnetem liegt. `outline()` ist selektiv (oben links hell und farbig, unten rechts dunkel und kühl). |
| `src/shared/pixel-painter-hd.js` | `SurfaceHD`: dieselbe Schnittstelle in doppelter Dichte. Koordinaten bleiben gleich, gerastert wird in halben Pixeln. Gebrochene Rampenstufen werden nur in einem schmalen Band geditert, sonst auf ganze Stufen gerundet (klare Cluster). Materialtexturen je Rampe (Laub, Rinde, Holz, Stein, Metall, Stoff, Haar …) und per `o.tex`: `chain`, `plate`, `weave`, `chipped`, `scales`. Die Outline ist unten rechts 2 HD-Pixel breit. |
| `src/shared/pixel-motifs.js` | Detailmotive für alle Generatoren: behauene Steine (`stoneBlock`, `shardPoly`), Nieten, Kratzer, Rost, Ketten, Nähte, Seile, Schädel, Runen, Risse, Abplatzer, Moos-Tropfen, Grasbüschel. |
| `src/shared/character-rig.js` | Baut animierte Figuren aus Skelett (Zwei-Knochen-IK für Knie und Ellbogen), Ausrüstungsschichten und Posen. |
| `src/shared/creature-gen.js` | Prozeduraler Monster-Generator (Seed + Körperbau + Rampen). |
| `src/shared/sprites.js` | Registriert alle Sprites: Figuren, Gegner, Objekte, Herzen, Schwerthieb. |
| `src/shared/tileset.js` | Erzeugt Tile-Texturen mit mehreren Varianten, Mauerfronten und -kronen sowie Überhängen. |
| `src/shared/lighting.js` | Dunkelheit und Lichtquellen in halber Auflösung mit Bayer-Dithering. |
| `src/shared/sprite-engine.js` | Sprite-Cache, Spiegeln, Treffer-Silhouetten, PNG-Overrides. |
| `src/shared/assets.js` | Lädt beim Start die PNGs aus `assets/manifest.js`. |
| `src/shared/asset-export.js` + `tools/export-assets.html` | Schreibt die generierten Grafiken als PNG-Raster + `manifest.js` (ZIP-Download), normal und HD. |
| `tools/export_assets.py` | Dasselbe ohne ZIP: schreibt alle PNGs und das Manifest direkt nach `assets/` (Chrome/Edge headless, Server muss laufen). |
| `src/shared/normal-maps.js` | Leitet für HD aus jeder Grafik Oberflächenrichtungen (Normalen) und leuchtende Stellen ab. Dafür gibt es keine eigenen Dateien. |
| `src/shared/pixi-scene.js` | PixiJS-Szene: Tiles, Figuren, Licht, Schatten, Effekte. Alle Stärken im Block `LOOK`. |

## Neue Figur erzeugen (ohne Zeichnen)

In `data/characters.js` einen Eintrag hinzufügen, z. B. als Kopie von `wanderer`:

```js
cultist: {
  template: 'humanoid',
  frame: { w: 80, h: 80, ox: 40, oy: 72 },
  body: { torsoLen: 16, hoodR: 6, cloakLen: 28 },
  seed: 77,
  ramps: { skin: 'skinPale', hood: 'ichor', cloak: 'ichor', tunic: 'clothDark', sleeve: 'ichor',
           legs: 'soot', boots: 'leatherDark', belt: 'leatherDark', blade: 'steelDark', guard: 'iron' },
  eyes: [255, 120, 60, 255], eyeGlow: true,
  weapon: { type: 'sword', length: 22 },
},
```

Die Standardproportionen sind ~5 Köpfe hoch (Beine 20, Rumpf 15, Kopfradius 4,4
Einheiten); `body` überschreibt einzelne Werte (Liste in `data/characters.js`).
Ohne Kapuze: `head: 'bare'` zeichnet offenes Haar (Rampe `hair`), `curls: true` Locken,
`beard: true` einen Bart. `armor: { plate, emblem, pauldrons, gorget, tassets, chain,
vambraces, greaves }` ergänzt Brustpanzer, Ornament, Schulterplatten, Halsberge,
Plattenrock, Kettenhemd, Armschienen und Kniekacheln (Rampe `armor`). Beispiel:
`augustus` in `data/characters.js` (Rampen `bronze` und `hairBlond`).

Das Ergebnis ist ein Sheet `char:cultist` mit `idle` (4 Frames), `walk` (6), `attack`
(5) und `hurt` (2), jeweils für die Ansichten `down`, `up` und `side`. Als Gegner
verwendest du die Figur in `data/entity-types.js` mit `sprite: { character: 'cultist' }`.

## Neues Monster erzeugen

In `data/entity-types.js` einen neuen Gegner mit eigenem Seed und eigenen Rampen anlegen:

```js
plague_crawler: {
  name: 'Pestkriecher', hp: 4, speed: 44, damage: 1, behavior: 'wander',
  hitbox: { w: 26, h: 12 },
  sprite: { body: 'beetle', seed: 42, ramps: { shell: 'bog', legs: 'bark', eyes: 'ember', belly: 'bone' } },
  shadow: 34, deathFx: 'ichor',
},
```

Verfügbare Körperbauten sind `beetle`, `wisp` und `brute`. Weitere lassen sich in
`creature-gen.js` → `BODIES` ergänzen. Jeder Körperbau liefert `move` (6 Frames),
`idle` (4) und `hurt` (2); das Spiel wählt die Frames anteilig über die Zyklusdauer.

## Neues Tile

In `data/tileset.js` einen Eintrag mit einer **neuen, stabilen ID** anlegen und
einen vorhandenen Generator verwenden, z. B. eine moosige Verliesmauer:

```js
{ id: 16, key: 'wall_crypt', name: 'Gruftmauer', category: 'wall', solid: true, wall: true,
  gen: 'wall', params: { ramp: 'ash', moss: 'moss' } },
```

Generatoren: `flagstone`, `soil`, `dungeonFloor`, `cobble`, `planks`, `furrows`,
`water`, `wall` (mit `wallStyle: 'palisade'` als Holzpalisade), `roof`, `timberWall`,
`hedge`, `fence`, `deadTree`, `oakTree`, `boulder`, `pillar`, `well`, `bones`,
`grassTufts`, `flowers`, `crops`, `crack`, `rune`.

### Verbindende Tiles (Dächer, Häuser, Zäune, Hecken)

Mit `connect: '<gruppe>'` passt ein Tile seine Grafik an Nachbarn derselben Gruppe an.
Der Generator bekommt eine Nachbarmaske (1 = Norden, 2 = Osten, 4 = Süden, 8 = Westen)
und zeichnet z. B. beim Dach den First oben, die Traufe unten und Giebelkanten an
offenen Seiten. Pro Tile entstehen 16 Formen `m0`–`m15`. `thumbMask` wählt die Form
für das Vorschaubild im Editor. `castShadow: true` lässt das Tile wie eine Mauer
einen Schlagschatten werfen.

```js
{ id: 47, key: 'roof_moss', name: 'Moosdach', category: 'building', solid: true, castShadow: true,
  connect: 'roof_moss', thumbMask: 0, gen: 'roof', params: { style: 'thatch', ramp: 'moss', ridge: 'wood' } },
```

Der Dach-Generator kennt `style: 'thatch'` (Strohbündel mit Wulstfirst) und
`style: 'shingle'`. Bei `shingle` wählt `shape` die Deckung: `'round'`
(Biberschwanz-Ziegel, Standard) oder `'scale'` (kleine Fischschuppen, z. B. Schiefer).

Fachwerkwand, Fenster und Tür teilen sich die Gruppe `house`, damit die Eckbalken
nur an den Hausenden erscheinen. Fenster haben eine Lichtquelle (`light`).

Hauswände sind **zwei Tile-Reihen hoch** (~64 px), damit Türen und Wände zu den ~48 px
großen Figuren passen. Ein Hausteil mit einem Hausteil darunter zeichnet die obere
Hälfte (Rähm, Fenster auf Augenhöhe, Türsturz), sonst die untere (Sockel, Schwelle,
unterer Türteil). Für eine Tür also `house_door` in beide Reihen setzen, Fenster
(`house_window`) nur in die obere Reihe, darunter `house_wall`. Ein Haus besteht damit
aus den Dachreihen und zwei Wandreihen. Einreihige Wände funktionieren weiter, wirken
aber zu klein.

## Neuer Dorfbewohner

Figur in `data/characters.js` anlegen (ohne `weapon` trägt sie kein Schwert) und in
`data/entity-types.js` → `npcs` eintragen:

```js
villager_smith: {
  name: 'Schmied', speed: 20, behavior: 'stroll', leash: 2,
  hitbox: { w: 16, h: 10 }, shadow: 22,
  lines: ['Das Eisen will heute nicht.', 'Brauchst du eine Klinge? Später vielleicht.'],
  sprite: { character: 'villager_smith' },
},
```

`stroll` lässt die Figur gemächlich umhergehen und mit Pausen höchstens `leash` Tiles
von ihrem Platz entfernen. `lines` sind die Standardsätze, die reihum gesagt werden,
wenn in der Karte kein eigener `text` steht. Das Sprite heißt `npc:<typ>` und wird als
Figurenblatt `char:<figur>` exportiert.

Lesbare Objekte (z. B. `signpost`) bekommen in `objects` die Felder
`readable: true` und einen Standardtext `text`.

Neue Figuren, Gegner und Tiles werden zunächst generiert. Damit sie eine eigene PNG
bekommen, bei laufendem Server `python tools/export_assets.py` ausführen (schreibt
`assets/manifest.js` und alle PNGs) oder `tools/export-assets.html` öffnen, das ZIP
herunterladen und daraus die Dateien übernehmen.

## HD-Grafiken (`assets/hd/`)

Für die HD-Darstellung zeichnen dieselben Generatoren jede Grafik ein zweites Mal in
doppelter Dichte (`PixelPainter.withDensity(2, …)`). Koordinaten in `character-rig.js`,
`creature-gen.js`, `sprites.js` und `tileset.js` bleiben gleich. Wo es sich lohnt, gibt es
eigene HD-Details (Abfrage `s.hd`): Augen, Brauen und Mund, Nieten, Maserung, Grashalme,
Fugen. Bei Dichte 1 ist das Ergebnis bitgenau wie die klassische Grafik.

`assets/hd/` hat dieselben Dateinamen und Raster wie `assets/`, alle Maße verdoppelt
(Tile-Zelle 64×96, Spielerframe 160×160). `manifest.js` enthält im Block `hd` für jede
Datei die Prüfsummen der mitgelieferten normalen und HD-PNG. Beim Laden in HD gilt:

1. **Eigene HD-PNG** (Prüfsumme weicht ab): wird verwendet.
2. **Eigene normale PNG**, HD-Datei unverändert: die normale Datei gewinnt und wird mit
   **Scale2x** kantenglättend verdoppelt, damit der Austausch auch in HD sichtbar ist.
3. HD-Datei fehlt oder passt nicht ins Raster: ebenfalls Scale2x der normalen Grafik.
4. Einträge `override` / `image` in `data/` werden in HD immer per Scale2x verdoppelt.

Die Konsole meldet beim Start z. B. `[Assets] 52 HD-PNGs, 1 verdoppelt: …`.
Normalen und Glühen entstehen automatisch: helle, warme Pixel (Flammen, Fenster, Glut) und
kalte bläuliche (Runen, Irrlichter) leuchten. Wer selbst zeichnet, braucht dafür nichts zu tun.

Nach Änderungen an Generatoren oder `data/` neu exportieren (`python tools/export_assets.py`
oder `tools/export-assets.html`): Das Ergebnis umfasst `assets/`, `assets/hd/` und das
Manifest mit neuen Prüfsummen.

## Eigene PNG-Grafiken einsetzen

**Einfachster Weg:** die passende Datei in `assets/` im gleichen Raster überschreiben.
Raster, Ordner und Frame-Zuordnung stehen in `assets/README.md` und `assets/manifest.js`.
Fehlt ein Bild oder lädt es nicht, verwendet das Spiel automatisch die generierte
Grafik. PNGs funktionieren auch beim Start per Doppelklick (`file://`).
Für HD eine Datei in `assets/hd/` mit doppelten Maßen ersetzen (siehe oben). Wer nur die
normale PNG ersetzt, sieht sie in HD automatisch verdoppelt.

Ladereihenfolge beim Start (Spiel und Editor warten darauf, bevor die Welt geladen wird):

1. generierte Grafiken
2. PNGs aus `assets/manifest.js`
3. einzelne Einträge `override` / `image` in `data/` (siehe unten), die gewinnen
4. nur in HD: Fassungen aus `assets/hd/` nach den Regeln oben

Originale wiederherstellen: `tools/export-assets.html` öffnen, ZIP herunterladen und im
Projektordner entpacken.

### Alternativ: PNG direkt in `data/` eintragen

Damit lässt sich ein Bild mit eigenem Pfad und Raster zuweisen, unabhängig vom Manifest:

| Was | Wo eintragen | Format |
|---|---|---|
| Tile | `data/tileset.js` → `image: 'assets/tiles/name.png'` | 32×32 px, oder 32×48 px mit 16 px Überhang oben (Baumkrone, Säulenkopf) |
| Spielerfigur / Figur | `data/characters.js` → `override: { image, frameW, frameH, ox, oy, anims }` | Spritesheet. `anims` ordnet jeder Animation `[Zeile, Anzahl Frames]` zu, z. B. `walk_down: [1, 6]`. Die Frameanzahl ist frei: das Spiel verteilt jede Animation anteilig über ihre Dauer. Seitenansichten nach rechts zeichnen (links wird gespiegelt) oder `walk_left` getrennt angeben. |
| Gegner | `data/entity-types.js` → `override: { … }` | wie bei Figuren; Animationen `move`, `idle`, `hurt` |
| Objekt | `data/entity-types.js` → Objekt → `override: { image }` | Einzelbild, Fußpunkt unten mittig |

Beispiel für den Spieler:

```js
override: {
  image: 'assets/sprites/wanderer.png',
  frameW: 80, frameH: 80, ox: 40, oy: 72,
  anims: { idle_down: [0, 4], walk_down: [1, 6], attack_down: [2, 5], hurt_down: [3, 2],
           idle_up: [4, 4], walk_up: [5, 6], attack_up: [6, 5], hurt_up: [7, 2],
           idle_side: [8, 4], walk_side: [9, 6], attack_side: [10, 5], hurt_side: [11, 2] },
},
```

**Stilregeln für eigene Assets:**
- Tile-Größe 32 px (in `assets/hd/` 64 px)
- Licht von oben links; klare Licht- und Schattenflächen mit dunklem Kernschatten dazwischen,
  kein weicher Verlauf, Glanzlichter nur auf Metall, Glas und Chitin
- Farben aus den Rampen in `palette.js` (Schatten kühl, Lichter warm)
- selektive Outline: oben links eine abgedunkelte Teilfarbe, unten rechts fast schwarz
  (in HD dort 2 Pixel breit); zwischen überlappenden Teilen eine dunkle Innenlinie
- Figuren ~5 Köpfe hoch, mit Knie, Ellbogen, Hals und kantigen Formen
- keine halbtransparenten Kantenpixel (keine Glättung)

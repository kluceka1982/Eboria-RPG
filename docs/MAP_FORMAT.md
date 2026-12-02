# Kartenformat „eboria-world“ – Version 2

Spiel und Editor verwenden dasselbe JSON-Format. Der Editor exportiert es als
`.json`-Datei oder als `data/world.js`. Das Spiel lädt beides und prüft die
Daten mit `src/shared/map-schema.js`.

Neu in Version 2: Jeder Raum hat seine **eigene Größe** (`width` × `height` in Tiles).
Ein Bildschirm zeigt 20×10 Tiles. Größere Räume, etwa ein Dorf mit 60×30 Tiles,
scrollen im Spiel mit dem Spieler. Dazu kommen Dorfbewohner (`kind: "npc"`) und
Texte für Figuren und Schilder (`text`).

## Aufbau

```json
{
  "format": "eboria-world",
  "version": 2,
  "meta": { "name": "Meine Welt", "author": "", "modified": "2026-12-02T12:00:00.000Z" },
  "tileSize": 32,
  "tileset": "eboria-basic",
  "start": { "room": "dorf_eboria", "x": 34, "y": 16, "facing": "left" },
  "rooms": [
    {
      "id": "dorf_eboria",
      "name": "Dorf Eborhain",
      "width": 60,
      "height": 30,
      "ambient": 0.32,
      "fx": "none",
      "tiles": [[16,16,16,…], …],
      "exits": { "north": null, "south": null, "east": "ruin_gate", "west": null },
      "entities": [
        { "id": "n_bauer", "kind": "npc", "type": "villager_farmer", "x": 6, "y": 22 },
        { "id": "o_schild_acker", "kind": "object", "type": "signpost", "x": 11, "y": 25,
          "text": "Acker der Familie Hagen. Finger weg vom Kohl!" },
        { "id": "e3", "kind": "enemy", "type": "grave_crawler", "x": 14, "y": 6 }
      ]
    }
  ]
}
```

## Felder

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `format` | String | ja | Immer `"eboria-world"`. |
| `version` | Zahl | ja | Formatversion, derzeit `2`. Version 1 wird automatisch umgewandelt, neuere Versionen werden abgelehnt. |
| `meta.name` | String | nein | Name der Welt (wird im HUD angezeigt). |
| `meta.author`, `meta.modified` | String | nein | Freitext bzw. ISO-Datum der letzten Änderung. |
| `tileSize` | Zahl | nein | Muss `32` sein, wenn angegeben. |
| `tileset` | String | nein | Tileset-ID, derzeit `"eboria-basic"`. |
| `start` | Objekt | ja* | Spielerstart: Raum-ID, Tile-Koordinaten `x`/`y` innerhalb dieses Raums sowie Blickrichtung `facing` (`down`/`up`/`left`/`right`). |
| `rooms` | Array | ja | Mindestens ein Raum. |

\* Fehlt der Start oder ist er ungültig, startet das Spiel im ersten Raum und gibt eine Warnung aus.

### Raum (`rooms[]`)

| Feld | Typ | Bedeutung |
|---|---|---|
| `id` | String | Eindeutige, stabile ID. Darauf verweisen die Ausgänge. |
| `name` | String | Anzeigename (HUD, Editor). |
| `width`, `height` | Zahl | Größe in Tiles: 8–80 breit, 6–60 hoch. Standard 20×10 (ein Bildschirm). Fehlen die Felder, gilt die Größe des Rasters. |
| `ambient` | Zahl 0–1 | Dunkelheit: 0 = hell, 1 = finster. Lichtquellen hellen auf. |
| `fx` | String | Atmosphäre: `none`, `embers` (Glutfunken), `fog` (Nebel), `dust` (Staub). |
| `tiles` | Zahl[height][width] | `height` Zeilen mit je `width` Tile-IDs aus `data/tileset.js`. |
| `exits` | Objekt | Zielraum-ID je Rand (`north`, `south`, `east`, `west`) oder `null`. |
| `entities` | Array | Gegner, Objekte und Dorfbewohner im Raum. |

### Entity (`entities[]`)

| Feld | Typ | Bedeutung |
|---|---|---|
| `id` | String | Eindeutig innerhalb des Raums. Der Spielstand merkt sich darüber besiegte Gegner und eingesammelte Objekte. Der Editor vergibt die Präfixe `e_` (Gegner), `o_` (Objekt) und `n_` (Dorfbewohner). |
| `kind` | String | `enemy`, `object` oder `npc`. |
| `type` | String | Schlüssel aus `data/entity-types.js` (Tabelle `enemies`, `objects` bzw. `npcs`), z. B. `grave_crawler`, `chest`, `signpost`, `villager_elder`. |
| `x`, `y` | Zahl | Tile-Koordinaten. Die Figur steht unten mittig im Feld. |
| `text` | String | Optional, höchstens 300 Zeichen. Bei Dorfbewohnern der Satz beim Ansprechen, bei lesbaren Objekten (`readable: true`, z. B. Wegweiser) die Aufschrift. Ohne `text` gelten die Standardsätze (`lines`) bzw. der Standardtext (`text`) des Typs. Zeilenumbrüche (`\n`) beginnen einen neuen Absatz. |

## Große Räume und Kamera

- Ist ein Raum größer als ein Bildschirm (640×320 Pixel Spielfeld), folgt die Kamera dem Spieler und bleibt am Raumrand stehen.
- Kleinere Räume (z. B. 8×6) werden mittig gezeigt.
- Weltkarte (Taste M) und Minikarte zeigen große Räume als Fläche mehrerer Felder: ein Feld je angefangene 20×10 Tiles.

## Ausgänge und Raumwechsel

- Verlässt der Spieler den Rand eines Raums und gibt es dort einen Ausgang, wechselt das Spiel sofort in den Zielraum.
- Dort steht der Spieler am gegenüberliegenden Rand. Die Quer-Koordinate bleibt erhalten und wird auf die Größe des Zielraums begrenzt. Ist die Stelle blockiert, wählt das Spiel das **nächste begehbare Randfeld**. So funktionieren auch Übergänge zwischen unterschiedlich großen Räumen, z. B. vom 60×30-Dorf (Tor in Zeile 14–15) zum 20×10-Raum (Öffnung in Zeile 4–5).
- Ohne Ausgang wirkt der Rand wie eine Wand.
- Damit ein Übergang tatsächlich begehbar ist, braucht es **begehbare Tiles an beiden Rändern**. Der Editor warnt bei einseitigen, blockierten und offenen Rändern ohne Ausgang.

## Prüfung und Fehlerbehandlung

**Fatale Fehler** (die Karte wird nicht geladen, das Spiel zeigt einen Fehlerbildschirm):
- kein gültiges JSON
- falsches `format`
- fehlende oder zu neue `version`
- abweichende Tile-Größe
- keine Räume

**Automatische Korrekturen** (die Karte wird geladen und es erscheint eine Warnung):
- Raumgröße außerhalb der Grenzen → wird begrenzt
- unbekannte Tile-ID → Boden
- unvollständiges Raster → wird mit Boden aufgefüllt
- unbekannter Gegner-, Objekt- oder Dorfbewohnertyp → wird übersprungen
- Position außerhalb des Raums → wird an den Rand verschoben
- zu langer `text` → wird gekürzt
- doppelte Raum- oder Entity-IDs → bekommen neue IDs
- Ausgang zu einem fehlenden Raum → wird entfernt (im Spiel; der Editor zeigt ihn stattdessen rot an)
- ungültiger Start → erster Raum

## Versionierung und Umwandlung

Ändert sich das Format, wird `version` erhöht und in `map-schema.js` → `migrate()`
eine Umwandlung von der alten in die neue Version ergänzt. Ältere Karten bleiben
dadurch ladbar.

- **1 → 2:** Die weltweiten Felder `roomWidth`/`roomHeight` (immer 20×10) entfallen. Jeder Raum bekommt stattdessen `width`/`height`. Auch ein im Browser gespeicherter Editor-Stand und exportierte v1-Dateien werden beim Laden so umgewandelt.

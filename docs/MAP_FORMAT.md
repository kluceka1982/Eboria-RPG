# Kartenformat „eboria-world“ – Version 1

Spiel und Editor verwenden dasselbe JSON-Format. Der Editor exportiert es als
`.json`-Datei oder als `data/world.js`. Das Spiel lädt beides und prüft die
Daten mit `src/shared/map-schema.js`.

## Aufbau

```json
{
  "format": "eboria-world",
  "version": 1,
  "meta": { "name": "Meine Welt", "author": "", "modified": "2026-11-27T12:00:00.000Z" },
  "tileSize": 32,
  "roomWidth": 20,
  "roomHeight": 10,
  "tileset": "eboria-basic",
  "start": { "room": "ruin_gate", "x": 5, "y": 5, "facing": "right" },
  "rooms": [
    {
      "id": "ruin_gate",
      "name": "Verfallenes Tor",
      "ambient": 0.45,
      "fx": "embers",
      "tiles": [[10,10,10,…], …],
      "exits": { "north": "dark_forest", "south": null, "east": "moor_path", "west": null },
      "entities": [
        { "id": "e3", "kind": "enemy",  "type": "grave_crawler", "x": 14, "y": 6 },
        { "id": "o1", "kind": "object", "type": "brazier",       "x": 7,  "y": 2 }
      ]
    }
  ]
}
```

## Felder

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `format` | String | ja | Immer `"eboria-world"`. |
| `version` | Zahl | ja | Formatversion, derzeit `1`. Neuere Versionen werden abgelehnt. |
| `meta.name` | String | nein | Name der Welt (wird im HUD angezeigt). |
| `meta.author`, `meta.modified` | String | nein | Freitext bzw. ISO-Datum der letzten Änderung. |
| `tileSize` | Zahl | nein | Muss `32` sein, wenn angegeben. |
| `roomWidth` / `roomHeight` | Zahl | nein | Müssen `20` / `10` sein, wenn angegeben. |
| `tileset` | String | nein | Tileset-ID, derzeit `"eboria-basic"`. |
| `start` | Objekt | ja* | Spielerstart: Raum-ID, Tile-Koordinaten `x` (0–19) und `y` (0–9) sowie Blickrichtung `facing` (`down`/`up`/`left`/`right`). |
| `rooms` | Array | ja | Mindestens ein Raum (Bildschirm). |

\* Fehlt der Start oder ist er ungültig, startet das Spiel im ersten Raum und gibt eine Warnung aus.

### Raum (`rooms[]`)

| Feld | Typ | Bedeutung |
|---|---|---|
| `id` | String | Eindeutige, stabile ID. Darauf verweisen die Ausgänge. |
| `name` | String | Anzeigename (HUD, Editor). |
| `ambient` | Zahl 0–1 | Dunkelheit: 0 = hell, 1 = finster. Lichtquellen hellen auf. |
| `fx` | String | Atmosphäre: `none`, `embers` (Glutfunken), `fog` (Nebel), `dust` (Staub). |
| `tiles` | Zahl[10][20] | 10 Zeilen mit je 20 Tile-IDs aus `data/tileset.js`. |
| `exits` | Objekt | Zielraum-ID je Rand (`north`, `south`, `east`, `west`) oder `null`. |
| `entities` | Array | Gegner und Objekte im Raum. |

### Entity (`entities[]`)

| Feld | Typ | Bedeutung |
|---|---|---|
| `id` | String | Eindeutig innerhalb des Raums. Der Spielstand merkt sich darüber besiegte Gegner und eingesammelte Objekte. |
| `kind` | String | `enemy` oder `object`. |
| `type` | String | Schlüssel aus `data/entity-types.js`, z. B. `grave_crawler`, `ash_wraith`, `bog_brute`, `potion`, `chest`, `brazier`. |
| `x`, `y` | Zahl | Tile-Koordinaten. Die Figur steht unten mittig im Feld. |

## Ausgänge und Bildschirmwechsel

- Verlässt der Spieler den Rand eines Raums und gibt es dort einen Ausgang, wechselt das Spiel sofort in den Zielraum. Dort steht der Spieler am gegenüberliegenden Rand mit derselben Quer-Koordinate. Ist diese Stelle blockiert, sucht das Spiel entlang des Rands den nächsten freien Platz.
- Ohne Ausgang wirkt der Rand wie eine Wand.
- Damit ein Übergang tatsächlich begehbar ist, braucht es **begehbare Tiles an beiden Rändern**. Der Editor warnt bei einseitigen, blockierten und offenen Rändern ohne Ausgang.

## Prüfung und Fehlerbehandlung

**Fatale Fehler** (die Karte wird nicht geladen, das Spiel zeigt einen Fehlerbildschirm):
- kein gültiges JSON
- falsches `format`
- fehlende oder zu neue `version`
- abweichende Raum- oder Tile-Größe
- keine Räume

**Automatische Korrekturen** (die Karte wird geladen und es erscheint eine Warnung):
- unbekannte Tile-ID → Boden
- unvollständiges Raster → wird mit Boden aufgefüllt
- unbekannter Gegner- oder Objekttyp → wird übersprungen
- Position außerhalb des Raums → wird an den Rand verschoben
- doppelte Raum- oder Entity-IDs → bekommen neue IDs
- Ausgang zu einem fehlenden Raum → wird entfernt (im Spiel; der Editor zeigt ihn stattdessen rot an)
- ungültiger Start → erster Raum

## Versionierung

Ändert sich das Format, wird `version` erhöht und in `map-schema.js` → `migrate()`
eine Umwandlung von der alten in die neue Version ergänzt. Ältere Karten bleiben
dadurch ladbar.

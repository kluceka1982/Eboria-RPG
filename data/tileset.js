/*
 * Tileset „eboria-basic“ – reine Daten.
 *
 * Felder:
 *   id        numerische, stabile ID (wird in Karten gespeichert – nie ändern!)
 *             Konvention: 0–9 Boden, 10–19 blockierend, 20+ Dekoration
 *   key       technischer Name
 *   name      Anzeigename im Editor
 *   category  floor | wall | obstacle | deco
 *   solid     true = blockiert Bewegung
 *   wall      true = Mauer (zeigt Front oder Krone je nach Nachbar darunter)
 *   gen       Grafik-Generator in src/shared/tileset.js
 *   params    Parameter für den Generator (z. B. Materialrampe)
 *   base      Untergrund-Tile für Objekt-/Deko-Tiles
 *   light     optionale Lichtquelle { radius, color, intensity }
 *   image     optional: eigenes PNG (32×32 oder 32×48 mit Überhang), z. B. "assets/tiles/stone.png"
 *
 * Neues Tile = neuer Eintrag (bestehenden Generator mit anderen Parametern
 * verwenden oder `image` angeben).
 */
Eboria.Data.tileset = {
  id: 'eboria-basic',
  name: 'Eboria Grundset',
  defaultFloor: 0,
  categories: [
    { id: 'floor', name: 'Boden' },
    { id: 'wall', name: 'Wände' },
    { id: 'obstacle', name: 'Hindernisse' },
    { id: 'deco', name: 'Dekoration' },
  ],
  tiles: [
    { id: 0, key: 'floor_stone', name: 'Steinboden', category: 'floor', solid: false, gen: 'flagstone', params: { ramp: 'stone', moss: 'moss' } },
    { id: 1, key: 'floor_moss', name: 'Moosboden', category: 'floor', solid: false, gen: 'soil', params: { ramp: 'moss', base: 3, spread: 2, noiseSeed: 3, leaves: 'grass' } },
    { id: 2, key: 'floor_dirt', name: 'Erdpfad', category: 'floor', solid: false, gen: 'soil', params: { ramp: 'dirt', base: 3, spread: 1, noiseSeed: 7, pebbles: 'stone' } },
    { id: 3, key: 'floor_dungeon', name: 'Verliesboden', category: 'floor', solid: false, gen: 'dungeonFloor', params: { ramp: 'dungeon' } },

    { id: 10, key: 'wall_ruin', name: 'Ruinenmauer', category: 'wall', solid: true, wall: true, gen: 'wall', params: { ramp: 'stone', moss: 'moss' } },
    { id: 11, key: 'wall_dungeon', name: 'Verliesmauer', category: 'wall', solid: true, wall: true, gen: 'wall', params: { ramp: 'dungeon', regular: true } },
    { id: 12, key: 'tree_dead', name: 'Toter Baum', category: 'obstacle', solid: true, gen: 'deadTree', base: 1 },
    { id: 13, key: 'boulder', name: 'Felsbrocken', category: 'obstacle', solid: true, gen: 'boulder', base: 1 },
    { id: 14, key: 'pillar_broken', name: 'Gebrochene Säule', category: 'obstacle', solid: true, gen: 'pillar', base: 0 },
    { id: 15, key: 'water_dark', name: 'Schwarzes Wasser', category: 'obstacle', solid: true, gen: 'water', params: { ramp: 'water' } },

    { id: 20, key: 'deco_bones', name: 'Knochen', category: 'deco', solid: false, gen: 'bones', base: 0 },
    { id: 21, key: 'deco_grass', name: 'Welkes Gras', category: 'deco', solid: false, gen: 'grassTufts', base: 1 },
    { id: 22, key: 'deco_crack', name: 'Rissiger Boden', category: 'deco', solid: false, gen: 'crack', base: 0 },
    { id: 23, key: 'deco_rune', name: 'Runenplatte', category: 'deco', solid: false, gen: 'rune', base: 0, light: { radius: 56, color: [170, 100, 255], intensity: 0.55, glow: 0.35 } },
  ],
};

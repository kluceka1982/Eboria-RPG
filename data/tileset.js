/*
 * Tileset „eboria-basic“ – reine Daten.
 *
 * Felder:
 *   id          numerische, stabile ID (wird in Karten gespeichert – nie ändern!)
 *               Bereiche: 0–9 Boden, 10–19 blockierend, 20–29 Dekoration,
 *               40–59 Gebäude (Dächer, Hauswände) und weitere Hindernisse
 *   key         technischer Name
 *   name        Anzeigename im Editor
 *   category    floor | wall | obstacle | building | deco
 *   solid       true = blockiert Bewegung
 *   wall        true = Mauer (zeigt Front oder Krone je nach Nachbar darunter)
 *   wallStyle   optional 'palisade' = Holzpalisade statt Steinmauer
 *   connect     optional Gruppenname: verbindende Tiles (Dächer, Zäune, Hecken,
 *               Hauswände) passen ihre Grafik an gleichartige Nachbarn an
 *               (16 Formen m0–m15 je Nachbarmaske 1=N 2=O 4=S 8=W)
 *   thumbMask   Nachbarmaske für das Vorschaubild im Editor
 *   castShadow  true = wirft Schlagschatten wie eine Mauer (Dächer, Hauswände)
 *   gen         Grafik-Generator in src/shared/tileset.js
 *   params      Parameter für den Generator (z. B. Materialrampe)
 *   base        Untergrund-Tile für Objekt-/Deko-Tiles
 *   outline     false = ohne dunkle Kontur (z. B. Blumen)
 *   fx          optional, nur HD-Darstellung: 'water' (bewegte Oberfläche),
 *               'sway' (Überhang wiegt sich im Wind)
 *   light       optionale Lichtquelle { radius, color, intensity, glow, offsetY }
 *   image       optional: eigenes PNG (32×32 oder 32×48 mit Überhang), z. B. "assets/tiles/stone.png"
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
    { id: 'building', name: 'Gebäude' },
    { id: 'obstacle', name: 'Hindernisse' },
    { id: 'deco', name: 'Dekoration' },
  ],
  tiles: [
    { id: 0, key: 'floor_stone', name: 'Steinboden', category: 'floor', solid: false, gen: 'flagstone', params: { ramp: 'stone', moss: 'moss' } },
    { id: 1, key: 'floor_moss', name: 'Moosboden', category: 'floor', solid: false, gen: 'soil', params: { ramp: 'moss', base: 3, spread: 2, noiseSeed: 3, leaves: 'grass' } },
    { id: 2, key: 'floor_dirt', name: 'Erdpfad', category: 'floor', solid: false, gen: 'soil', params: { ramp: 'dirt', base: 3, spread: 1, noiseSeed: 7, pebbles: 'stone' } },
    { id: 3, key: 'floor_dungeon', name: 'Verliesboden', category: 'floor', solid: false, gen: 'dungeonFloor', params: { ramp: 'dungeon' } },
    { id: 4, key: 'floor_grass', name: 'Wiese', category: 'floor', solid: false, gen: 'soil', params: { ramp: 'grass', base: 2, spread: 1, noiseSeed: 5, leaves: 'leaf' } },
    { id: 5, key: 'floor_cobble', name: 'Kopfsteinpflaster', category: 'floor', solid: false, gen: 'cobble', params: { ramp: 'stone', moss: 'moss' } },
    { id: 6, key: 'floor_planks', name: 'Holzdielen', category: 'floor', solid: false, gen: 'planks', params: { ramp: 'wood' } },
    { id: 7, key: 'floor_field', name: 'Acker', category: 'floor', solid: false, gen: 'furrows', params: { ramp: 'dirt' } },

    { id: 10, key: 'wall_ruin', name: 'Ruinenmauer', category: 'wall', solid: true, wall: true, gen: 'wall', params: { ramp: 'stone', moss: 'moss' } },
    { id: 11, key: 'wall_dungeon', name: 'Verliesmauer', category: 'wall', solid: true, wall: true, gen: 'wall', params: { ramp: 'dungeon', regular: true } },
    { id: 16, key: 'wall_palisade', name: 'Palisade', category: 'wall', solid: true, wall: true, wallStyle: 'palisade', gen: 'wall', params: {} },

    { id: 40, key: 'roof_thatch', name: 'Strohdach', category: 'building', solid: true, castShadow: true, connect: 'roof_thatch', thumbMask: 0, gen: 'roof', params: { style: 'thatch', ramp: 'straw', ridge: 'wood' } },
    { id: 41, key: 'roof_slate', name: 'Schieferdach', category: 'building', solid: true, castShadow: true, connect: 'roof_slate', thumbMask: 0, gen: 'roof', params: { style: 'shingle', shape: 'scale', ramp: 'slate', ridge: 'slate' } },
    { id: 46, key: 'roof_clay', name: 'Ziegeldach', category: 'building', solid: true, castShadow: true, connect: 'roof_clay', thumbMask: 0, gen: 'roof', params: { style: 'shingle', ramp: 'roofRed', ridge: 'roofRed' } },
    { id: 42, key: 'house_wall', name: 'Fachwerkwand', category: 'building', solid: true, castShadow: true, connect: 'house', thumbMask: 0, gen: 'timberWall', params: {} },
    { id: 43, key: 'house_window', name: 'Fenster', category: 'building', solid: true, castShadow: true, connect: 'house', thumbMask: 0, gen: 'timberWall', params: { opening: 'window' },
      light: { radius: 54, color: [255, 170, 90], intensity: 0.55, glow: 0.4, offsetY: 18 } },
    { id: 44, key: 'house_door', name: 'Haustür', category: 'building', solid: true, castShadow: true, connect: 'house', thumbMask: 0, gen: 'timberWall', params: { opening: 'door' } },

    { id: 12, key: 'tree_dead', name: 'Toter Baum', category: 'obstacle', solid: true, gen: 'deadTree', base: 1 },
    { id: 13, key: 'boulder', name: 'Felsbrocken', category: 'obstacle', solid: true, gen: 'boulder', base: 1 },
    { id: 14, key: 'pillar_broken', name: 'Gebrochene Säule', category: 'obstacle', solid: true, gen: 'pillar', base: 0 },
    { id: 15, key: 'water_dark', name: 'Schwarzes Wasser', category: 'obstacle', solid: true, gen: 'water', params: { ramp: 'water' }, fx: 'water' },
    { id: 17, key: 'hedge', name: 'Hecke', category: 'obstacle', solid: true, connect: 'hedge', thumbMask: 10, gen: 'hedge', base: 4 },
    { id: 18, key: 'tree_oak', name: 'Eiche', category: 'obstacle', solid: true, gen: 'oakTree', base: 4, fx: 'sway' },
    { id: 19, key: 'well', name: 'Brunnen', category: 'obstacle', solid: true, gen: 'well', base: 5 },
    { id: 45, key: 'fence_wood', name: 'Holzzaun', category: 'obstacle', solid: true, connect: 'fence', thumbMask: 10, gen: 'fence', base: 4 },

    { id: 20, key: 'deco_bones', name: 'Knochen', category: 'deco', solid: false, gen: 'bones', base: 0 },
    { id: 21, key: 'deco_grass', name: 'Welkes Gras', category: 'deco', solid: false, gen: 'grassTufts', base: 1 },
    { id: 22, key: 'deco_crack', name: 'Rissiger Boden', category: 'deco', solid: false, gen: 'crack', base: 0 },
    { id: 23, key: 'deco_rune', name: 'Runenplatte', category: 'deco', solid: false, gen: 'rune', base: 0, light: { radius: 56, color: [170, 100, 255], intensity: 0.55, glow: 0.35 } },
    { id: 24, key: 'deco_flowers', name: 'Blumen', category: 'deco', solid: false, gen: 'flowers', base: 4, outline: false },
    { id: 25, key: 'deco_crops', name: 'Kohlbeet', category: 'deco', solid: false, gen: 'crops', base: 7 },
  ],
};

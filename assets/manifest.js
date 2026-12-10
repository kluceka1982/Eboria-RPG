/*
 * Asset-Manifest – welche PNG-Datei welche Grafik ersetzt.
 * Erzeugt mit tools/export-assets.html. Raster-Regeln: assets/README.md
 *
 * Eigene Grafik: PNG im gleichen Raster überschreiben – fertig.
 * Mehr oder weniger Frames: Anzahl in `anims` ([zeile, anzahl]) anpassen.
 * Fehlt eine Datei, erzeugt das Spiel die Grafik wie bisher selbst.
 */
Eboria.Data.assetManifest = {
  version: 1,

  sprites: [
    { key: 'char:wanderer', kind: 'sheet', file: 'assets/sprites/characters/wanderer.png',
      frameW: 80, frameH: 72, ox: 40, oy: 64,
      anims: {
        idle_down: [0, 2],
        walk_down: [1, 4],
        attack_down: [2, 3],
        hurt_down: [3, 1],
        idle_up: [4, 2],
        walk_up: [5, 4],
        attack_up: [6, 3],
        hurt_up: [7, 1],
        idle_side: [8, 2],
        walk_side: [9, 4],
        attack_side: [10, 3],
        hurt_side: [11, 1],
      } },
    { key: 'char:grave_warden', kind: 'sheet', file: 'assets/sprites/characters/grave_warden.png',
      frameW: 80, frameH: 72, ox: 40, oy: 64,
      anims: {
        idle_down: [0, 2],
        walk_down: [1, 4],
        attack_down: [2, 3],
        hurt_down: [3, 1],
        idle_up: [4, 2],
        walk_up: [5, 4],
        attack_up: [6, 3],
        hurt_up: [7, 1],
        idle_side: [8, 2],
        walk_side: [9, 4],
        attack_side: [10, 3],
        hurt_side: [11, 1],
      } },
    { key: 'char:augustus', kind: 'sheet', file: 'assets/sprites/characters/augustus.png',
      frameW: 80, frameH: 72, ox: 40, oy: 64,
      anims: {
        idle_down: [0, 2],
        walk_down: [1, 4],
        attack_down: [2, 3],
        hurt_down: [3, 1],
        idle_up: [4, 2],
        walk_up: [5, 4],
        attack_up: [6, 3],
        hurt_up: [7, 1],
        idle_side: [8, 2],
        walk_side: [9, 4],
        attack_side: [10, 3],
        hurt_side: [11, 1],
      } },
    { key: 'char:villager_farmer', kind: 'sheet', file: 'assets/sprites/characters/villager_farmer.png',
      frameW: 80, frameH: 72, ox: 40, oy: 64,
      anims: {
        idle_down: [0, 2],
        walk_down: [1, 4],
        attack_down: [2, 3],
        hurt_down: [3, 1],
        idle_up: [4, 2],
        walk_up: [5, 4],
        attack_up: [6, 3],
        hurt_up: [7, 1],
        idle_side: [8, 2],
        walk_side: [9, 4],
        attack_side: [10, 3],
        hurt_side: [11, 1],
      } },
    { key: 'char:villager_elder', kind: 'sheet', file: 'assets/sprites/characters/villager_elder.png',
      frameW: 80, frameH: 72, ox: 40, oy: 64,
      anims: {
        idle_down: [0, 2],
        walk_down: [1, 4],
        attack_down: [2, 3],
        hurt_down: [3, 1],
        idle_up: [4, 2],
        walk_up: [5, 4],
        attack_up: [6, 3],
        hurt_up: [7, 1],
        idle_side: [8, 2],
        walk_side: [9, 4],
        attack_side: [10, 3],
        hurt_side: [11, 1],
      } },
    { key: 'char:villager_merchant', kind: 'sheet', file: 'assets/sprites/characters/villager_merchant.png',
      frameW: 80, frameH: 72, ox: 40, oy: 64,
      anims: {
        idle_down: [0, 2],
        walk_down: [1, 4],
        attack_down: [2, 3],
        hurt_down: [3, 1],
        idle_up: [4, 2],
        walk_up: [5, 4],
        attack_up: [6, 3],
        hurt_up: [7, 1],
        idle_side: [8, 2],
        walk_side: [9, 4],
        attack_side: [10, 3],
        hurt_side: [11, 1],
      } },
    { key: 'enemy:grave_crawler', kind: 'sheet', file: 'assets/sprites/enemies/grave_crawler.png',
      frameW: 48, frameH: 40, ox: 22, oy: 36,
      anims: {
        move: [0, 4],
        idle: [1, 2],
        hurt: [2, 1],
      } },
    { key: 'enemy:ash_wraith', kind: 'sheet', file: 'assets/sprites/enemies/ash_wraith.png',
      frameW: 40, frameH: 52, ox: 20, oy: 50,
      anims: {
        move: [0, 4],
        idle: [1, 2],
        hurt: [2, 1],
      } },
    { key: 'enemy:bog_brute', kind: 'sheet', file: 'assets/sprites/enemies/bog_brute.png',
      frameW: 56, frameH: 52, ox: 26, oy: 50,
      anims: {
        move: [0, 4],
        idle: [1, 2],
        hurt: [2, 1],
      } },
    { key: 'obj:potion', kind: 'sheet', file: 'assets/sprites/objects/potion.png',
      frameW: 16, frameH: 22, ox: 8, oy: 20,
      anims: {
        idle: [0, 4],
      } },
    { key: 'obj:chest', kind: 'sheet', file: 'assets/sprites/objects/chest.png',
      frameW: 32, frameH: 32, ox: 16, oy: 29,
      anims: {
        closed: [0, 1],
        open: [1, 1],
      } },
    { key: 'obj:brazier', kind: 'sheet', file: 'assets/sprites/objects/brazier.png',
      frameW: 32, frameH: 48, ox: 16, oy: 45,
      anims: {
        idle: [0, 4],
      } },
    { key: 'obj:barrel', kind: 'sheet', file: 'assets/sprites/objects/barrel.png',
      frameW: 24, frameH: 32, ox: 12, oy: 29,
      anims: {
        idle: [0, 1],
      } },
    { key: 'obj:crate', kind: 'sheet', file: 'assets/sprites/objects/crate.png',
      frameW: 28, frameH: 30, ox: 14, oy: 27,
      anims: {
        idle: [0, 1],
      } },
    { key: 'obj:lamp_post', kind: 'sheet', file: 'assets/sprites/objects/lamp_post.png',
      frameW: 20, frameH: 58, ox: 10, oy: 55,
      anims: {
        idle: [0, 2],
      } },
    { key: 'obj:market_stall', kind: 'sheet', file: 'assets/sprites/objects/market_stall.png',
      frameW: 64, frameH: 58, ox: 32, oy: 54,
      anims: {
        idle: [0, 1],
      } },
    { key: 'obj:signpost', kind: 'sheet', file: 'assets/sprites/objects/signpost.png',
      frameW: 32, frameH: 40, ox: 16, oy: 37,
      anims: {
        idle: [0, 1],
      } },
    { key: 'obj:start_marker', kind: 'image', file: 'assets/sprites/objects/start_marker.png' },
    { key: 'icon:heart_full', kind: 'image', file: 'assets/ui/heart_full.png' },
    { key: 'icon:heart_half', kind: 'image', file: 'assets/ui/heart_half.png' },
    { key: 'icon:heart_empty', kind: 'image', file: 'assets/ui/heart_empty.png' },
    { kind: 'frames', file: 'assets/fx/slash.png', frameW: 72, frameH: 72,
      keys: {
        'fx:slash_down': [0, 3],
        'fx:slash_up': [1, 3],
        'fx:slash_left': [2, 3],
        'fx:slash_right': [3, 3],
      } },
  ],

  // Zellen 32×48 (oben 16 px Überhang), Spalten = Varianten, Zeilen = forms
  tiles: [
    { id: 0, file: 'assets/tiles/floor_stone.png', forms: ['normal'] }, // Steinboden
    { id: 1, file: 'assets/tiles/floor_moss.png', forms: ['normal'] }, // Moosboden
    { id: 2, file: 'assets/tiles/floor_dirt.png', forms: ['normal'] }, // Erdpfad
    { id: 3, file: 'assets/tiles/floor_dungeon.png', forms: ['normal'] }, // Verliesboden
    { id: 4, file: 'assets/tiles/floor_grass.png', forms: ['normal'] }, // Wiese
    { id: 5, file: 'assets/tiles/floor_cobble.png', forms: ['normal'] }, // Kopfsteinpflaster
    { id: 6, file: 'assets/tiles/floor_planks.png', forms: ['normal'] }, // Holzdielen
    { id: 7, file: 'assets/tiles/floor_field.png', forms: ['normal'] }, // Acker
    { id: 10, file: 'assets/tiles/wall_ruin.png', forms: ['face', 'top'] }, // Ruinenmauer
    { id: 11, file: 'assets/tiles/wall_dungeon.png', forms: ['face', 'top'] }, // Verliesmauer
    { id: 16, file: 'assets/tiles/wall_palisade.png', forms: ['face', 'top'] }, // Palisade
    { id: 40, file: 'assets/tiles/roof_thatch.png', forms: ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'] }, // Strohdach
    { id: 41, file: 'assets/tiles/roof_slate.png', forms: ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'] }, // Schieferdach
    { id: 46, file: 'assets/tiles/roof_clay.png', forms: ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'] }, // Ziegeldach
    { id: 42, file: 'assets/tiles/house_wall.png', forms: ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'] }, // Fachwerkwand
    { id: 43, file: 'assets/tiles/house_window.png', forms: ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'] }, // Fenster
    { id: 44, file: 'assets/tiles/house_door.png', forms: ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'] }, // Haustür
    { id: 12, file: 'assets/tiles/tree_dead.png', forms: ['normal'] }, // Toter Baum
    { id: 13, file: 'assets/tiles/boulder.png', forms: ['normal'] }, // Felsbrocken
    { id: 14, file: 'assets/tiles/pillar_broken.png', forms: ['normal'] }, // Gebrochene Säule
    { id: 15, file: 'assets/tiles/water_dark.png', forms: ['normal'] }, // Schwarzes Wasser
    { id: 17, file: 'assets/tiles/hedge.png', forms: ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'] }, // Hecke
    { id: 18, file: 'assets/tiles/tree_oak.png', forms: ['normal'] }, // Eiche
    { id: 19, file: 'assets/tiles/well.png', forms: ['normal'] }, // Brunnen
    { id: 45, file: 'assets/tiles/fence_wood.png', forms: ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'] }, // Holzzaun
    { id: 20, file: 'assets/tiles/deco_bones.png', forms: ['normal'] }, // Knochen
    { id: 21, file: 'assets/tiles/deco_grass.png', forms: ['normal'] }, // Welkes Gras
    { id: 22, file: 'assets/tiles/deco_crack.png', forms: ['normal'] }, // Rissiger Boden
    { id: 23, file: 'assets/tiles/deco_rune.png', forms: ['normal'] }, // Runenplatte
    { id: 24, file: 'assets/tiles/deco_flowers.png', forms: ['normal'] }, // Blumen
    { id: 25, file: 'assets/tiles/deco_crops.png', forms: ['normal'] }, // Kohlbeet
  ],

  // Prüfsummen der mitgelieferten Dateien: [normal, assets/hd/]. Daran erkennt das Spiel
  // ausgetauschte PNGs. Beim Austauschen NICHT anpassen.
  hd: {
    'assets/sprites/characters/wanderer.png': ['85080ec4', '5c72b033'],
    'assets/sprites/characters/grave_warden.png': ['899815df', 'd6212238'],
    'assets/sprites/characters/augustus.png': ['989f119d', '010de062'],
    'assets/sprites/characters/villager_farmer.png': ['1e9f88a2', '79a9ee4c'],
    'assets/sprites/characters/villager_elder.png': ['78393c20', 'e4f9531d'],
    'assets/sprites/characters/villager_merchant.png': ['7ff54a34', 'd9e0156a'],
    'assets/sprites/enemies/grave_crawler.png': ['3d0e30cb', '3c89c2d4'],
    'assets/sprites/enemies/ash_wraith.png': ['7a1ea71b', '09ed5b69'],
    'assets/sprites/enemies/bog_brute.png': ['47b46207', 'd8df32fd'],
    'assets/sprites/objects/potion.png': ['5e663084', 'd9af4858'],
    'assets/sprites/objects/chest.png': ['b39db840', '5662e991'],
    'assets/sprites/objects/brazier.png': ['b52199ca', '7ed64bbd'],
    'assets/sprites/objects/barrel.png': ['f9dec116', 'f097d891'],
    'assets/sprites/objects/crate.png': ['dc2338b0', 'b5b5a092'],
    'assets/sprites/objects/lamp_post.png': ['cb43e84b', '919c29ec'],
    'assets/sprites/objects/market_stall.png': ['47e48108', '391745d6'],
    'assets/sprites/objects/signpost.png': ['2421cff6', 'fb123183'],
    'assets/sprites/objects/start_marker.png': ['71fda8d8', 'f58062c4'],
    'assets/ui/heart_full.png': ['58c4e7df', '943b862c'],
    'assets/ui/heart_half.png': ['dc84222f', '4450c3b1'],
    'assets/ui/heart_empty.png': ['d170e79e', '75169b06'],
    'assets/fx/slash.png': ['b178ec0f', '14ba74dd'],
    'assets/tiles/floor_stone.png': ['edc2dd22', 'fc63b9d2'],
    'assets/tiles/floor_moss.png': ['65da996f', '6e0832d4'],
    'assets/tiles/floor_dirt.png': ['4847d730', '6f7d8857'],
    'assets/tiles/floor_dungeon.png': ['a80f54c3', '189323b0'],
    'assets/tiles/floor_grass.png': ['4662f402', '12ebe01f'],
    'assets/tiles/floor_cobble.png': ['d1fb9241', 'c797d126'],
    'assets/tiles/floor_planks.png': ['7e7548ce', 'f22d6eff'],
    'assets/tiles/floor_field.png': ['fd024a0d', '227eddef'],
    'assets/tiles/wall_ruin.png': ['0d211d35', 'fa1ceea3'],
    'assets/tiles/wall_dungeon.png': ['d4cfd682', '7f2980b0'],
    'assets/tiles/wall_palisade.png': ['b6bd78a0', '57c733a7'],
    'assets/tiles/roof_thatch.png': ['75555596', 'a81779e7'],
    'assets/tiles/roof_slate.png': ['7acad728', 'aaa3ca3d'],
    'assets/tiles/roof_clay.png': ['0a0478b8', '1e68c066'],
    'assets/tiles/house_wall.png': ['d6204fd8', 'a5f79ea0'],
    'assets/tiles/house_window.png': ['49423503', '6caecf73'],
    'assets/tiles/house_door.png': ['2da02ea0', '7e6fa15c'],
    'assets/tiles/tree_dead.png': ['fb4c5e2a', '57e43afc'],
    'assets/tiles/boulder.png': ['4adc7922', '7e4025fe'],
    'assets/tiles/pillar_broken.png': ['bb681d6d', '242ca6c5'],
    'assets/tiles/water_dark.png': ['31f67728', '48ed3527'],
    'assets/tiles/hedge.png': ['7b49caba', 'ec37ae95'],
    'assets/tiles/tree_oak.png': ['5a97f9af', '059b06e4'],
    'assets/tiles/well.png': ['373cdaf9', 'b1523931'],
    'assets/tiles/fence_wood.png': ['5fe0ba0e', 'c91b4acb'],
    'assets/tiles/deco_bones.png': ['1adb593a', 'b1f06269'],
    'assets/tiles/deco_grass.png': ['8bf452e9', '9ee244b5'],
    'assets/tiles/deco_crack.png': ['9ebcf09b', '9896e1b4'],
    'assets/tiles/deco_rune.png': ['79d7a6f3', '8b2bbc3a'],
    'assets/tiles/deco_flowers.png': ['2cf4a327', 'b2bd6fc3'],
    'assets/tiles/deco_crops.png': ['0ed5d29c', 'a324f72f'],
  },
};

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
    'assets/sprites/characters/wanderer.png': ['cd0312ff', '45d2d7e4'],
    'assets/sprites/characters/grave_warden.png': ['401a5514', '67623d64'],
    'assets/sprites/characters/augustus.png': ['ba033923', '5e31f7c9'],
    'assets/sprites/characters/villager_farmer.png': ['31ffa727', '08fb7a95'],
    'assets/sprites/characters/villager_elder.png': ['63aeefde', '9fcaf9c4'],
    'assets/sprites/characters/villager_merchant.png': ['c9c61ae1', 'a656eb1a'],
    'assets/sprites/enemies/grave_crawler.png': ['9f2e34ed', '412753fc'],
    'assets/sprites/enemies/ash_wraith.png': ['092bc182', 'b826c54d'],
    'assets/sprites/enemies/bog_brute.png': ['6d91b0f6', 'dddef144'],
    'assets/sprites/objects/potion.png': ['16242606', '17be49c2'],
    'assets/sprites/objects/chest.png': ['65ceb261', '380b2bc9'],
    'assets/sprites/objects/brazier.png': ['13eb642b', 'c793d657'],
    'assets/sprites/objects/barrel.png': ['7d5d7570', 'db1b9762'],
    'assets/sprites/objects/crate.png': ['b7d05faf', 'ec8b23dc'],
    'assets/sprites/objects/lamp_post.png': ['46d6d2dc', '278631b5'],
    'assets/sprites/objects/market_stall.png': ['e6b0e4b6', '3b725254'],
    'assets/sprites/objects/signpost.png': ['d6d07921', '7f8e0aae'],
    'assets/sprites/objects/start_marker.png': ['01d56fd6', 'dd4b883e'],
    'assets/ui/heart_full.png': ['3118e09f', 'bb0e1e55'],
    'assets/ui/heart_half.png': ['0619beee', '04769d52'],
    'assets/ui/heart_empty.png': ['ff1f59bf', '47d9ef9e'],
    'assets/fx/slash.png': ['b178ec0f', '14ba74dd'],
    'assets/tiles/floor_stone.png': ['ccb34832', '9d1125c6'],
    'assets/tiles/floor_moss.png': ['201ac6ed', '6b2aa530'],
    'assets/tiles/floor_dirt.png': ['293f9930', 'bde4d0a4'],
    'assets/tiles/floor_dungeon.png': ['f74bc67a', 'ae7e9d41'],
    'assets/tiles/floor_grass.png': ['2c5a05d3', 'db203f11'],
    'assets/tiles/floor_cobble.png': ['6ba0879b', '664a3e85'],
    'assets/tiles/floor_planks.png': ['1faaf563', '5f945835'],
    'assets/tiles/floor_field.png': ['fbebe00d', '8fce13b4'],
    'assets/tiles/wall_ruin.png': ['03c9dc7b', '3de545ef'],
    'assets/tiles/wall_dungeon.png': ['9669b4fd', 'd4a90806'],
    'assets/tiles/wall_palisade.png': ['102db013', '95a3539f'],
    'assets/tiles/roof_thatch.png': ['fa7c36bb', '8b92110e'],
    'assets/tiles/roof_slate.png': ['50225ec6', 'ad92471b'],
    'assets/tiles/roof_clay.png': ['3c1a80b7', '84f2ecc2'],
    'assets/tiles/house_wall.png': ['87db6fae', '743e388d'],
    'assets/tiles/house_window.png': ['629f4b12', 'c6f435b7'],
    'assets/tiles/house_door.png': ['8998d734', '921c8c7e'],
    'assets/tiles/tree_dead.png': ['b1230a52', 'a311615d'],
    'assets/tiles/boulder.png': ['fff286bb', '1e6240fb'],
    'assets/tiles/pillar_broken.png': ['48bd7b4b', 'a93114d3'],
    'assets/tiles/water_dark.png': ['468a25a5', '84127979'],
    'assets/tiles/hedge.png': ['c39d51b7', '659c3d5c'],
    'assets/tiles/tree_oak.png': ['32c14e63', '397bf3fc'],
    'assets/tiles/well.png': ['e6a22e99', 'ac784449'],
    'assets/tiles/fence_wood.png': ['05abc275', '7d02d708'],
    'assets/tiles/deco_bones.png': ['2dcb01a2', '5394bfdc'],
    'assets/tiles/deco_grass.png': ['bd6a17e6', 'c255a9b4'],
    'assets/tiles/deco_crack.png': ['b0e0ff53', '6d4da3bf'],
    'assets/tiles/deco_rune.png': ['adfd1077', '5fec3058'],
    'assets/tiles/deco_flowers.png': ['ad661847', '2fb7ccaa'],
    'assets/tiles/deco_crops.png': ['f9753a4c', 'd46a9271'],
  },
};

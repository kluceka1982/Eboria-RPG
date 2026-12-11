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
      frameW: 80, frameH: 80, ox: 40, oy: 72,
      anims: {
        idle_down: [0, 4],
        walk_down: [1, 6],
        attack_down: [2, 5],
        hurt_down: [3, 2],
        idle_up: [4, 4],
        walk_up: [5, 6],
        attack_up: [6, 5],
        hurt_up: [7, 2],
        idle_side: [8, 4],
        walk_side: [9, 6],
        attack_side: [10, 5],
        hurt_side: [11, 2],
      } },
    { key: 'char:grave_warden', kind: 'sheet', file: 'assets/sprites/characters/grave_warden.png',
      frameW: 80, frameH: 80, ox: 40, oy: 72,
      anims: {
        idle_down: [0, 4],
        walk_down: [1, 6],
        attack_down: [2, 5],
        hurt_down: [3, 2],
        idle_up: [4, 4],
        walk_up: [5, 6],
        attack_up: [6, 5],
        hurt_up: [7, 2],
        idle_side: [8, 4],
        walk_side: [9, 6],
        attack_side: [10, 5],
        hurt_side: [11, 2],
      } },
    { key: 'char:augustus', kind: 'sheet', file: 'assets/sprites/characters/augustus.png',
      frameW: 80, frameH: 80, ox: 40, oy: 72,
      anims: {
        idle_down: [0, 4],
        walk_down: [1, 6],
        attack_down: [2, 5],
        hurt_down: [3, 2],
        idle_up: [4, 4],
        walk_up: [5, 6],
        attack_up: [6, 5],
        hurt_up: [7, 2],
        idle_side: [8, 4],
        walk_side: [9, 6],
        attack_side: [10, 5],
        hurt_side: [11, 2],
      } },
    { key: 'char:villager_farmer', kind: 'sheet', file: 'assets/sprites/characters/villager_farmer.png',
      frameW: 80, frameH: 80, ox: 40, oy: 72,
      anims: {
        idle_down: [0, 4],
        walk_down: [1, 6],
        attack_down: [2, 5],
        hurt_down: [3, 2],
        idle_up: [4, 4],
        walk_up: [5, 6],
        attack_up: [6, 5],
        hurt_up: [7, 2],
        idle_side: [8, 4],
        walk_side: [9, 6],
        attack_side: [10, 5],
        hurt_side: [11, 2],
      } },
    { key: 'char:villager_elder', kind: 'sheet', file: 'assets/sprites/characters/villager_elder.png',
      frameW: 80, frameH: 80, ox: 40, oy: 72,
      anims: {
        idle_down: [0, 4],
        walk_down: [1, 6],
        attack_down: [2, 5],
        hurt_down: [3, 2],
        idle_up: [4, 4],
        walk_up: [5, 6],
        attack_up: [6, 5],
        hurt_up: [7, 2],
        idle_side: [8, 4],
        walk_side: [9, 6],
        attack_side: [10, 5],
        hurt_side: [11, 2],
      } },
    { key: 'char:villager_merchant', kind: 'sheet', file: 'assets/sprites/characters/villager_merchant.png',
      frameW: 80, frameH: 80, ox: 40, oy: 72,
      anims: {
        idle_down: [0, 4],
        walk_down: [1, 6],
        attack_down: [2, 5],
        hurt_down: [3, 2],
        idle_up: [4, 4],
        walk_up: [5, 6],
        attack_up: [6, 5],
        hurt_up: [7, 2],
        idle_side: [8, 4],
        walk_side: [9, 6],
        attack_side: [10, 5],
        hurt_side: [11, 2],
      } },
    { key: 'enemy:grave_crawler', kind: 'sheet', file: 'assets/sprites/enemies/grave_crawler.png',
      frameW: 56, frameH: 44, ox: 26, oy: 40,
      anims: {
        move: [0, 6],
        idle: [1, 4],
        hurt: [2, 2],
      } },
    { key: 'enemy:ash_wraith', kind: 'sheet', file: 'assets/sprites/enemies/ash_wraith.png',
      frameW: 44, frameH: 58, ox: 21, oy: 55,
      anims: {
        move: [0, 6],
        idle: [1, 4],
        hurt: [2, 2],
      } },
    { key: 'enemy:bog_brute', kind: 'sheet', file: 'assets/sprites/enemies/bog_brute.png',
      frameW: 64, frameH: 58, ox: 30, oy: 54,
      anims: {
        move: [0, 6],
        idle: [1, 4],
        hurt: [2, 2],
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
        idle: [0, 6],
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
    'assets/sprites/characters/wanderer.png': ['a3389ac2', '794cddf3'],
    'assets/sprites/characters/grave_warden.png': ['f8b069b7', '94404c9e'],
    'assets/sprites/characters/augustus.png': ['61f531c7', '2b67cb7e'],
    'assets/sprites/characters/villager_farmer.png': ['f1c754f8', 'd3b013be'],
    'assets/sprites/characters/villager_elder.png': ['93e50bb1', '1793fb46'],
    'assets/sprites/characters/villager_merchant.png': ['96b4fcf7', '93f62568'],
    'assets/sprites/enemies/grave_crawler.png': ['4beda7fd', 'e043344e'],
    'assets/sprites/enemies/ash_wraith.png': ['7e8701c3', 'e1230abf'],
    'assets/sprites/enemies/bog_brute.png': ['2532ce2c', '31cdfdba'],
    'assets/sprites/objects/potion.png': ['de07bbca', 'cb66ee64'],
    'assets/sprites/objects/chest.png': ['e2543f39', '053c6168'],
    'assets/sprites/objects/brazier.png': ['07c22189', '9d0f6378'],
    'assets/sprites/objects/barrel.png': ['51e42e18', 'e2b9039d'],
    'assets/sprites/objects/crate.png': ['580eb835', '5d0f7754'],
    'assets/sprites/objects/lamp_post.png': ['1c784cda', 'c5a54e27'],
    'assets/sprites/objects/market_stall.png': ['7caa353f', '5d779650'],
    'assets/sprites/objects/signpost.png': ['636d43a0', '5de5fb25'],
    'assets/sprites/objects/start_marker.png': ['48f68250', '402fe6de'],
    'assets/ui/heart_full.png': ['606e490e', 'da7cfc49'],
    'assets/ui/heart_half.png': ['ed43437e', 'cc3711e2'],
    'assets/ui/heart_empty.png': ['e56e7bdd', '938d68f1'],
    'assets/fx/slash.png': ['70fe24b6', '45702c56'],
    'assets/tiles/floor_stone.png': ['f2ab5562', '85c87375'],
    'assets/tiles/floor_moss.png': ['37b3786d', 'ca1b7507'],
    'assets/tiles/floor_dirt.png': ['f1f1d79c', '974e61b1'],
    'assets/tiles/floor_dungeon.png': ['ec270d6c', 'b87928b9'],
    'assets/tiles/floor_grass.png': ['36d6e451', '738948d1'],
    'assets/tiles/floor_cobble.png': ['17d7e025', '8ca8282b'],
    'assets/tiles/floor_planks.png': ['65973061', '80747a9d'],
    'assets/tiles/floor_field.png': ['305f7c44', '8d6b5ae4'],
    'assets/tiles/wall_ruin.png': ['9abc0467', 'ff0e0ec6'],
    'assets/tiles/wall_dungeon.png': ['8ee77ee3', '96b828a0'],
    'assets/tiles/wall_palisade.png': ['7a2fb86f', '0738185a'],
    'assets/tiles/roof_thatch.png': ['93ba2e17', '554d10fb'],
    'assets/tiles/roof_slate.png': ['32a70db5', '31a938e2'],
    'assets/tiles/roof_clay.png': ['e945136f', '08b6ae29'],
    'assets/tiles/house_wall.png': ['2fc5b34f', 'b37c5dfe'],
    'assets/tiles/house_window.png': ['380bbfa6', '812e7001'],
    'assets/tiles/house_door.png': ['123ccb3a', 'a7ae53d2'],
    'assets/tiles/tree_dead.png': ['16b58997', '3e297721'],
    'assets/tiles/boulder.png': ['5afa115b', '03d52f91'],
    'assets/tiles/pillar_broken.png': ['79ad1cc0', 'c938bc26'],
    'assets/tiles/water_dark.png': ['3f4ab9e7', '1184621e'],
    'assets/tiles/hedge.png': ['0054c09e', 'c7ae402c'],
    'assets/tiles/tree_oak.png': ['642db658', '90a2677f'],
    'assets/tiles/well.png': ['b04be49a', 'be02e2f3'],
    'assets/tiles/fence_wood.png': ['afdb7d34', 'ecd99cf7'],
    'assets/tiles/deco_bones.png': ['6afafcb8', '0d7f02fa'],
    'assets/tiles/deco_grass.png': ['55e01437', 'bce1eb87'],
    'assets/tiles/deco_crack.png': ['49eadecd', '518e25c8'],
    'assets/tiles/deco_rune.png': ['89efde4d', '4e498168'],
    'assets/tiles/deco_flowers.png': ['18e25a49', 'f9506be8'],
    'assets/tiles/deco_crops.png': ['b820f5a9', '2222ba15'],
  },
};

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
    'assets/sprites/characters/wanderer.png': ['404adbd9', 'c0da68d9'],
    'assets/sprites/characters/grave_warden.png': ['a3c22edf', '8bd5e6a1'],
    'assets/sprites/characters/augustus.png': ['e1467674', '8480e7fb'],
    'assets/sprites/characters/villager_farmer.png': ['9e595ee3', '31284db2'],
    'assets/sprites/characters/villager_elder.png': ['d9239f62', '96b6799b'],
    'assets/sprites/characters/villager_merchant.png': ['615e058c', '2112dccb'],
    'assets/sprites/enemies/grave_crawler.png': ['4beda7fd', 'e043344e'],
    'assets/sprites/enemies/ash_wraith.png': ['7e8701c3', 'e1230abf'],
    'assets/sprites/enemies/bog_brute.png': ['2532ce2c', '31cdfdba'],
    'assets/sprites/objects/potion.png': ['de07bbca', 'cb66ee64'],
    'assets/sprites/objects/chest.png': ['e2543f39', '053c6168'],
    'assets/sprites/objects/brazier.png': ['07c22189', '9d0f6378'],
    'assets/sprites/objects/barrel.png': ['51e42e18', 'e2b9039d'],
    'assets/sprites/objects/crate.png': ['580eb835', '5d0f7754'],
    'assets/sprites/objects/lamp_post.png': ['2c76adfc', 'e9457f35'],
    'assets/sprites/objects/market_stall.png': ['7caa353f', '5d779650'],
    'assets/sprites/objects/signpost.png': ['636d43a0', '5de5fb25'],
    'assets/sprites/objects/start_marker.png': ['cf8c535b', 'd848b988'],
    'assets/ui/heart_full.png': ['606e490e', 'da7cfc49'],
    'assets/ui/heart_half.png': ['ed43437e', 'cc3711e2'],
    'assets/ui/heart_empty.png': ['e56e7bdd', '938d68f1'],
    'assets/fx/slash.png': ['70fe24b6', '45702c56'],
    'assets/tiles/floor_stone.png': ['ea32a864', '893dc5c4'],
    'assets/tiles/floor_moss.png': ['05c7e85a', '3e060ad2'],
    'assets/tiles/floor_dirt.png': ['f47a39e5', '2c592ba1'],
    'assets/tiles/floor_dungeon.png': ['1c4b8dbf', '520671f1'],
    'assets/tiles/floor_grass.png': ['3cceaf0e', '71131611'],
    'assets/tiles/floor_cobble.png': ['39499e36', '68d2a0b4'],
    'assets/tiles/floor_planks.png': ['4b2ef3fd', 'debaf292'],
    'assets/tiles/floor_field.png': ['0e79056d', 'c155ff01'],
    'assets/tiles/wall_ruin.png': ['d144715a', '5b130cf1'],
    'assets/tiles/wall_dungeon.png': ['4698b3d6', 'bed42aeb'],
    'assets/tiles/wall_palisade.png': ['35ec5c51', '307eaecb'],
    'assets/tiles/roof_thatch.png': ['f8bb6818', 'dcd4595e'],
    'assets/tiles/roof_slate.png': ['86285114', '8f998f04'],
    'assets/tiles/roof_clay.png': ['d3036ab1', '6741eeb3'],
    'assets/tiles/house_wall.png': ['b92447ee', '1073237c'],
    'assets/tiles/house_window.png': ['cc0eb7af', 'becb256e'],
    'assets/tiles/house_door.png': ['9de89e71', 'bae3497a'],
    'assets/tiles/tree_dead.png': ['5b2dadb0', '1ce0bd82'],
    'assets/tiles/boulder.png': ['1b1a3e1e', '290a2893'],
    'assets/tiles/pillar_broken.png': ['6542c05f', '4f596b3e'],
    'assets/tiles/water_dark.png': ['f77163dc', 'bb92586a'],
    'assets/tiles/hedge.png': ['820bea62', '71bdf9b6'],
    'assets/tiles/tree_oak.png': ['3fe231a3', 'b7e09692'],
    'assets/tiles/well.png': ['4dfbb6ec', '76982c0d'],
    'assets/tiles/fence_wood.png': ['bff6be08', 'e4e32f61'],
    'assets/tiles/deco_bones.png': ['8934a5c9', '0bb47988'],
    'assets/tiles/deco_grass.png': ['21670bf5', '65edef17'],
    'assets/tiles/deco_crack.png': ['ad3e4ba0', '4fc2fd70'],
    'assets/tiles/deco_rune.png': ['5c9f669e', 'd22c4836'],
    'assets/tiles/deco_flowers.png': ['7717210f', 'c63ddf9e'],
    'assets/tiles/deco_crops.png': ['5023dfcb', '7fafab22'],
  },
};

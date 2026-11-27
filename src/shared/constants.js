/*
 * Zentrale Konstanten für Spiel und Editor.
 * Auflösung 640×360 (16:9), Tiles 32×32, ein Raum = 20×10 Tiles + 40 px HUD.
 */
(function () {
  'use strict';
  const TILE = 32;
  const ROOM_W = 20;
  const ROOM_H = 10;
  const HUD_H = 40;

  Eboria.Shared.C = Object.freeze({
    TILE,
    ROOM_W,
    ROOM_H,
    HUD_H,
    FIELD_W: ROOM_W * TILE,          // 640
    FIELD_H: ROOM_H * TILE,          // 320
    VIEW_W: ROOM_W * TILE,           // 640
    VIEW_H: ROOM_H * TILE + HUD_H,   // 360

    FORMAT_ID: 'eboria-world',
    FORMAT_VERSION: 1,
    TILESET_ID: 'eboria-basic',

    // LocalStorage-Schlüssel (Editor-Arbeitsstand wird auch vom Spiel gelesen)
    STORAGE_WORLD: 'eboria.editor.world.v1',
    STORAGE_EDITOR_UI: 'eboria.editor.ui.v1',
    STORAGE_DISCOVERY: 'eboria.game.discovery.v1', // entdeckte Räume je Welt (Spielerkarte)

    DIRS: Object.freeze(['north', 'south', 'east', 'west']),
    OPPOSITE: Object.freeze({ north: 'south', south: 'north', east: 'west', west: 'east' }),
    DIR_LABEL: Object.freeze({ north: 'Norden', south: 'Süden', east: 'Osten', west: 'Westen' }),

    ROOM_FX: Object.freeze(['none', 'embers', 'fog', 'dust']),
    ROOM_FX_LABEL: Object.freeze({ none: 'Keiner', embers: 'Glutfunken', fog: 'Nebel', dust: 'Staub' }),

    // Lichtrichtung für alle generierten Grafiken: von oben links
    LIGHT: Object.freeze([-0.45, -0.65, 0.62]),
  });
})();

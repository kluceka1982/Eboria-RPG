/*
 * Zentrale Konstanten für Spiel und Editor.
 * Auflösung 640×360 (16:9), Tiles 32×32. Sichtbar ist immer ein Bildschirm
 * von 20×10 Tiles + 40 px HUD. Räume dürfen größer (oder kleiner) sein –
 * dann scrollt die Kamera mit dem Spieler (siehe docs/MAP_FORMAT.md).
 */
(function () {
  'use strict';
  const TILE = 32;
  const SCREEN_W = 20;   // Tiles pro Bildschirm (sichtbarer Ausschnitt)
  const SCREEN_H = 10;
  const HUD_H = 40;

  Eboria.Shared.C = Object.freeze({
    TILE,
    SCREEN_W,
    SCREEN_H,
    HUD_H,
    FIELD_W: SCREEN_W * TILE,        // 640 – sichtbares Spielfeld
    FIELD_H: SCREEN_H * TILE,        // 320
    VIEW_W: SCREEN_W * TILE,         // 640
    VIEW_H: SCREEN_H * TILE + HUD_H, // 360

    // Raumgrößen in Tiles (je Raum einstellbar)
    DEFAULT_ROOM_W: 20,
    DEFAULT_ROOM_H: 10,
    MIN_ROOM_W: 8,
    MIN_ROOM_H: 6,
    MAX_ROOM_W: 80,
    MAX_ROOM_H: 60,

    FORMAT_ID: 'eboria-world',
    FORMAT_VERSION: 2,
    TILESET_ID: 'eboria-basic',

    // LocalStorage-Schlüssel (Editor-Arbeitsstand wird auch vom Spiel gelesen)
    STORAGE_WORLD: 'eboria.editor.world.v1',
    STORAGE_EDITOR_UI: 'eboria.editor.ui.v1',
    STORAGE_DISCOVERY: 'eboria.game.discovery.v1', // entdeckte Räume je Welt (Spielerkarte)

    DIRS: Object.freeze(['north', 'south', 'east', 'west']),
    OPPOSITE: Object.freeze({ north: 'south', south: 'north', east: 'west', west: 'east' }),
    DIR_LABEL: Object.freeze({ north: 'Norden', south: 'Süden', east: 'Osten', west: 'Westen' }),

    // Entity-Arten: Gegner, Objekte, Dorfbewohner (freundliche Figuren)
    ENTITY_KINDS: Object.freeze(['enemy', 'object', 'npc']),
    ENTITY_TEXT_MAX: 300,

    ROOM_FX: Object.freeze(['none', 'embers', 'fog', 'dust']),
    ROOM_FX_LABEL: Object.freeze({ none: 'Keiner', embers: 'Glutfunken', fog: 'Nebel', dust: 'Staub' }),

    // Lichtrichtung für alle generierten Grafiken: von oben links
    LIGHT: Object.freeze([-0.45, -0.65, 0.62]),
  });
})();

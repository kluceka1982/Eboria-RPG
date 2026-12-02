/*
 * Zentrale Spielkonfiguration: Tastenbelegung und Gameplay-Werte.
 * Tasten werden über KeyboardEvent.code angegeben (layoutunabhängig,
 * z. B. 'KeyW' ist auf QWERTZ und QWERTY dieselbe Taste).
 */
(function () {
  'use strict';

  Eboria.Game.Config = {
    keys: {
      up:      ['ArrowUp', 'KeyW'],
      down:    ['ArrowDown', 'KeyS'],
      left:    ['ArrowLeft', 'KeyA'],
      right:   ['ArrowRight', 'KeyD'],
      attack:  ['Space', 'KeyJ'],
      pause:   ['Escape', 'KeyP'],
      confirm: ['Enter', 'NumpadEnter'],
      help:    ['KeyH'],
      map:     ['KeyM'],
      loadMap: ['KeyL'],
    },

    // Anzeigenamen für den Steuerungshinweis
    keyLabels: {
      move: 'WASD / Pfeile',
      attack: 'Leertaste / J',
      talk: 'Leertaste / Enter (vor Figur oder Schild)',
      pause: 'Esc / P',
      help: 'H',
      map: 'M',
      loadMap: 'L',
    },

    player: {
      maxHp: 8,              // halbe Herzen (8 = 4 Herzen)
      speed: 112,            // Pixel pro Sekunde
      hitbox: { w: 18, h: 12 },
      invulnTime: 1.0,       // Unverwundbarkeit nach Treffer (s)
      knockback: 230,        // Rückstoß-Geschwindigkeit beim Getroffenwerden
      knockTime: 0.16,
      lantern: { radius: 96, color: [255, 214, 160], intensity: 0.75, glow: 0.12 },
    },

    // Angriffe sind datengetrieben – weitere Waffen hier ergänzen
    attacks: {
      sword: {
        startup: 0.05,       // Ausholen (s)
        active: 0.11,        // Trefferfenster (s)
        recovery: 0.13,      // Nachlauf (s)
        damage: 1,
        knockback: 270,
        reach: 30,           // Reichweite vor dem Körper (px)
        width: 36,           // Breite der Trefferzone (px)
      },
    },

    combat: {
      hitstop: 0.055,        // kurzes Einfrieren bei Treffer (s)
      enemyInvuln: 0.25,
      enemyKnockTime: 0.18,
      shake: 2,              // Screen-Shake in Pixeln
    },

    hintDuration: 7,         // Sekunden, die der Steuerungshinweis anfangs sichtbar ist
    debug: false,            // true = Hitboxen anzeigen
  };
})();

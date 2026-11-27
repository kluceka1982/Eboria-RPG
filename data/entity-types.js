/*
 * Gegner- und Objekttypen – reine Daten.
 * Karten referenzieren Typen über ihren Schlüssel (z. B. "grave_crawler").
 *
 * Gegner:
 *   hp, speed (px/s), damage (halbe Herzen), behavior ('wander' | 'chase'),
 *   sight (Sichtweite für chase), hitbox {w,h} am Fußpunkt, knockbackResist (0–1),
 *   sprite { body:'beetle'|'wisp'|'brute', seed, ramps } oder { character:'name' },
 *   light (optional), shadow (Breite in px), deathFx ('ichor' | 'ash'),
 *   override (optional, eigenes PNG-Spritesheet – siehe docs/ASSETS.md)
 *
 * Objekte:
 *   sprite (Name in src/shared/sprites.js), solid, hitbox, pickup {heal},
 *   hittable (per Schwert auslösbar), loot (Objekttyp, der erscheint), light, emit
 */
Eboria.Data.entityTypes = {
  enemies: {
    grave_crawler: {
      name: 'Grabkriecher',
      hp: 3, speed: 38, damage: 1,
      behavior: 'wander',
      hitbox: { w: 26, h: 12 },
      knockbackResist: 0,
      sprite: { body: 'beetle', seed: 11, ramps: { shell: 'chitin', legs: 'chitin', eyes: 'ichor', belly: 'bone' } },
      shadow: 34,
      deathFx: 'ichor',
    },
    ash_wraith: {
      name: 'Aschenwicht',
      hp: 4, speed: 50, damage: 1,
      behavior: 'chase', sight: 150,
      hitbox: { w: 18, h: 12 },
      knockbackResist: 0.2,
      sprite: { body: 'wisp', seed: 5, ramps: { robe: 'ash', eyes: 'ember', claw: 'bone' } },
      light: { radius: 44, color: [255, 110, 50], intensity: 0.5, offsetY: 30, glow: 0.3 },
      shadow: 20,
      deathFx: 'ash',
    },
    bog_brute: {
      name: 'Moorschlund',
      hp: 7, speed: 30, damage: 2,
      behavior: 'chase', sight: 120,
      hitbox: { w: 30, h: 14 },
      knockbackResist: 0.6,
      sprite: { body: 'brute', seed: 3, ramps: { hide: 'bog', moss: 'moss', eyes: 'ichor', claw: 'bone' } },
      shadow: 42,
      deathFx: 'ichor',
    },
    augustus: {
      name: 'Augustus',
      hp: 8, speed: 46, damage: 2,
      behavior: 'chase', sight: 140,
      hitbox: { w: 18, h: 12 },
      knockbackResist: 0.4,
      sprite: { character: 'augustus' },
      shadow: 24,
      deathFx: 'ash',
    },
  },

  objects: {
    potion: {
      name: 'Heiltrank',
      sprite: 'potion',
      solid: false,
      hitbox: { w: 14, h: 12 },
      pickup: { heal: 4 },
      bob: true,
    },
    chest: {
      name: 'Truhe',
      sprite: 'chest',
      solid: true,
      hitbox: { w: 26, h: 14 },
      hittable: true,
      loot: 'potion',
    },
    brazier: {
      name: 'Kohlebecken',
      sprite: 'brazier',
      solid: true,
      hitbox: { w: 20, h: 12 },
      light: { radius: 140, color: [255, 150, 70], intensity: 1.0, flicker: 0.22, offsetY: 22, glow: 0.28 },
      emit: 'embers',
    },
  },
};

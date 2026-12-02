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
 *   hittable (per Schwert auslösbar), loot (Objekttyp, der erscheint), light, emit,
 *   readable (Text lesbar mit Leertaste/Enter), text (Standardtext; die Karte kann
 *   je Objekt einen eigenen `text` setzen)
 *
 * Dorfbewohner (npcs):
 *   name, sprite { character:'name' } aus data/characters.js, speed (px/s),
 *   behavior ('stroll' = gemächlich um den Startpunkt), leash (max. Abstand in
 *   Tiles), hitbox, shadow, lines (Sätze, die reihum gesagt werden – die Karte
 *   kann je Figur einen eigenen `text` setzen), override (optional, PNG)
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
    barrel: {
      name: 'Fass',
      sprite: 'barrel',
      solid: true,
      hitbox: { w: 18, h: 10 },
    },
    crate: {
      name: 'Kiste',
      sprite: 'crate',
      solid: true,
      hitbox: { w: 22, h: 12 },
    },
    lamp_post: {
      name: 'Laterne',
      sprite: 'lamp_post',
      solid: true,
      hitbox: { w: 8, h: 6 },
      light: { radius: 118, color: [255, 196, 120], intensity: 0.85, flicker: 0.06, offsetY: 44, glow: 0.26 },
    },
    market_stall: {
      name: 'Marktstand',
      sprite: 'market_stall',
      solid: true,
      hitbox: { w: 56, h: 14 },
    },
    signpost: {
      name: 'Wegweiser',
      sprite: 'signpost',
      solid: true,
      hitbox: { w: 10, h: 6 },
      readable: true,
      text: 'Die Schrift ist verwittert und kaum noch zu lesen.',
    },
  },

  npcs: {
    villager_farmer: {
      name: 'Bauer',
      sprite: { character: 'villager_farmer' },
      speed: 26, behavior: 'stroll', leash: 3,
      hitbox: { w: 16, h: 10 },
      shadow: 22,
      lines: [
        'Der Kohl will dieses Jahr nicht recht wachsen. Seit die Lichter in der Gruft brennen, ist der Boden kalt.',
        'Geh nicht nach Osten ohne Klinge. Am alten Tor kriechen Dinge aus der Erde.',
        'Wenn du Truhen findest – schlag sie auf. Die Toten brauchen ihre Tränke nicht mehr.',
      ],
    },
    villager_elder: {
      name: 'Dorfälteste',
      sprite: { character: 'villager_elder' },
      speed: 18, behavior: 'stroll', leash: 2,
      hitbox: { w: 16, h: 10 },
      shadow: 22,
      lines: [
        'Willkommen in Eborhain, Wanderer. Hinter der Palisade bist du sicher – noch.',
        'Die Alte Gruft liegt jenseits des Moores. Was dort erwacht ist, schläft nicht wieder von allein.',
        'Drücke M, um deine Karte zu sehen. Wer sich verirrt, kehrt nicht zurück.',
      ],
    },
    villager_merchant: {
      name: 'Händlerin',
      sprite: { character: 'villager_merchant' },
      speed: 22, behavior: 'stroll', leash: 2,
      hitbox: { w: 16, h: 10 },
      shadow: 22,
      lines: [
        'Äpfel, Kohl, Lampenöl! … Nein? Dann eben nicht.',
        'Seit die Karawanen ausbleiben, verkaufe ich nur noch, was das Dorf selbst hergibt.',
      ],
    },
  },
};

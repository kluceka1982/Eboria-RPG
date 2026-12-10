/*
 * Figuren-Definitionen für den CharacterRig (src/shared/character-rig.js).
 *
 *   template  Körper-Template (derzeit 'humanoid')
 *   frame     Frame-Größe und Fußpunkt { w, h, ox, oy }
 *   body      Proportionen (optional, Standard ~5 Köpfe): legLen, thigh, shin,
 *             torsoLen, headR, hoodR, neck, shoulder, waist, hipW, hipHalf,
 *             upperArm, foreArm, cloakLen
 *   head      'hood' (Standard, spitze Gugel) oder 'bare' (offenes Haar, Rampe `hair`)
 *   curls     true = lockiges Haar (Büschel statt Strähnen)
 *   beard     true = Bart (Rampe `beard`, sonst `hair`)
 *   armor     optional { plate, emblem, pauldrons, gorget, tassets, chain,
 *             vambraces, greaves }: Brustpanzer, Ornament, Schulterplatten,
 *             Halsberge, Plattenrock, Kettenhemd, Armschienen, Kniekacheln
 *             (Rampe `armor`, sonst `tunic`)
 *   ramps     Materialrampen je Teil (Namen aus src/shared/palette.js):
 *             skin, hood, cloak, tunic, sleeve, legs, boots, belt, blade, guard,
 *             optional hair, beard, armor, gloves, bracer, grip
 *   eyes      Augenfarbe [r,g,b,a]; eyeGlow: true lässt sie leuchten
 *   weapon    { type:'sword', length }
 *   cloak     false = ohne Umhang
 *   seed      Zufallswert für Saum, Strähnen, Kratzer
 *   override  optional: eigenes PNG-Spritesheet (siehe docs/ASSETS.md)
 *
 * Neue Figur: Eintrag kopieren, Rampen/Proportionen ändern – fertig.
 */
Eboria.Data.characters = {
  // Der Wanderer (Spieler): Gugel mit Schulterumhang, Lederwams, Schwertgehänge
  wanderer: {
    template: 'humanoid',
    frame: { w: 80, h: 80, ox: 40, oy: 72 },
    body: { cloakLen: 27 },
    seed: 11,
    ramps: {
      skin: 'skin', hood: 'cloak', cloak: 'cloak', tunic: 'leather', sleeve: 'clothDark',
      legs: 'clothDark', boots: 'leatherDark', belt: 'leatherDark', gloves: 'leatherDark',
      bracer: 'leather', blade: 'iron', guard: 'bronze', grip: 'leatherDark',
    },
    eyes: [235, 215, 160, 255],
    weapon: { type: 'sword', length: 21 },
  },

  // Beispiel für eine weitere Figur (wird derzeit nicht im Spiel verwendet):
  // ein Grabwächter in blutroter Gugel über Kettenhemd, mit leuchtenden Augen.
  grave_warden: {
    template: 'humanoid',
    frame: { w: 80, h: 80, ox: 40, oy: 72 },
    body: { legLen: 21, thigh: 11, shin: 10.5, torsoLen: 16, shoulder: 7.4, hoodR: 6, cloakLen: 29 },
    seed: 23,
    armor: { chain: true, vambraces: true, greaves: true },
    ramps: {
      skin: 'bone', hood: 'bloodDry', cloak: 'bloodDry', tunic: 'steelDark', armor: 'steelDark', sleeve: 'steelDark',
      legs: 'soot', boots: 'steelDark', belt: 'leatherDark', gloves: 'steelDark', blade: 'steelDark', guard: 'iron',
    },
    eyes: [200, 140, 255, 255], eyeGlow: true,
    weapon: { type: 'sword', length: 25 },
  },

  // Augustus: blonder Krieger in grün-bronzener Plattenrüstung (Gegner, siehe
  // data/entity-types.js). Zeigt offenes, lockiges Haar und Rüstungsteile.
  augustus: {
    template: 'humanoid',
    frame: { w: 80, h: 80, ox: 40, oy: 72 },
    body: { legLen: 21, thigh: 11, shin: 10.5, shoulder: 7.4, cloakLen: 26 },
    seed: 31,
    head: 'bare', curls: true,
    armor: { plate: true, emblem: true, pauldrons: true, gorget: true, tassets: true, vambraces: true, greaves: true },
    ramps: {
      skin: 'skin', hair: 'hairBlond', armor: 'bronze', hood: 'bronze', cloak: 'clothDark',
      tunic: 'clothDark', sleeve: 'clothDark', legs: 'clothDark', boots: 'bronze', gloves: 'leatherDark',
      belt: 'leatherDark', blade: 'bronze', guard: 'gold',
    },
    eyes: [170, 200, 150, 255],
    weapon: { type: 'sword', length: 19 },
  },

  // Dorfbewohner (data/entity-types.js → npcs). Ohne `weapon` tragen sie kein Schwert.
  villager_farmer: {
    template: 'humanoid',
    frame: { w: 80, h: 80, ox: 40, oy: 72 },
    body: { legLen: 19, thigh: 10, shin: 9.5, shoulder: 6.6, waist: 4.6 },
    seed: 41,
    head: 'bare', beard: true,
    cloak: false,
    ramps: {
      skin: 'skin', hair: 'hairBrown', tunic: 'linen', sleeve: 'linen', legs: 'leather', bracer: 'linen',
      boots: 'leatherDark', belt: 'leatherDark', gloves: 'skin', guard: 'iron', hood: 'linen', cloak: 'linen',
    },
    eyes: [200, 190, 150, 255],
  },

  villager_elder: {
    template: 'humanoid',
    frame: { w: 80, h: 80, ox: 40, oy: 72 },
    body: { legLen: 18, thigh: 9.5, shin: 9, torsoLen: 14.5, shoulder: 6.4, cloakLen: 28 },
    seed: 53,
    beard: true,
    ramps: {
      skin: 'skinPale', hood: 'ash', cloak: 'ash', tunic: 'clothDark', sleeve: 'ash', beard: 'hairGrey',
      legs: 'clothDark', boots: 'leatherDark', belt: 'leather', gloves: 'skinPale', bracer: 'ash', guard: 'bone',
    },
    eyes: [190, 200, 210, 255],
  },

  villager_merchant: {
    template: 'humanoid',
    frame: { w: 80, h: 80, ox: 40, oy: 72 },
    body: { legLen: 19, thigh: 10, shin: 9.5, shoulder: 6.8, waist: 5, hipHalf: 5, cloakLen: 24 },
    seed: 67,
    head: 'bare',
    ramps: {
      skin: 'skin', hair: 'hairBlack', tunic: 'clothRed', sleeve: 'linen', legs: 'clothDark', bracer: 'clothRed',
      boots: 'leatherDark', belt: 'leather', gloves: 'skin', guard: 'gold', hood: 'clothRed', cloak: 'leather',
    },
    eyes: [150, 190, 140, 255],
  },
};

/*
 * Figuren-Definitionen für den CharacterRig (src/shared/character-rig.js).
 *
 *   template  Körper-Template (derzeit 'humanoid')
 *   frame     Frame-Größe und Fußpunkt { w, h, ox, oy }
 *   body      Proportionen (optional): legLen, torsoLen, headR, hoodR, shoulder,
 *             hipW, armLen, cloakLen
 *   head      'hood' (Standard, Kapuze) oder 'bare' (offenes Haar, Rampe `hair`)
 *   armor     optional { pauldrons, gorget, tassets, emblem }: Schulterplatten,
 *             Halsberge, Plattenrock, Brustornament (Rampe `armor`, sonst `tunic`)
 *   ramps     Materialrampen je Körperteil (Namen aus src/shared/palette.js)
 *   eyes      Augenfarbe [r,g,b,a]
 *   weapon    { type:'sword', length }
 *   cloak     false = ohne Umhang
 *   override  optional: eigenes PNG-Spritesheet (siehe docs/ASSETS.md)
 *
 * Neue Figur: Eintrag kopieren, Rampen/Proportionen ändern – fertig.
 */
Eboria.Data.characters = {
  wanderer: {
    template: 'humanoid',
    frame: { w: 80, h: 72, ox: 40, oy: 64 },
    body: { legLen: 14, torsoLen: 17, headR: 6, hoodR: 7.5, shoulder: 8, hipW: 3, armLen: 11, cloakLen: 21 },
    ramps: {
      skin: 'skin',
      hood: 'cloak',
      cloak: 'cloak',
      tunic: 'leather',
      sleeve: 'clothDark',
      legs: 'clothDark',
      boots: 'leatherDark',
      belt: 'leatherDark',
      blade: 'iron',
      guard: 'gold',
    },
    eyes: [235, 215, 160, 255],
    weapon: { type: 'sword', length: 20 },
  },

  // Beispiel für eine weitere Figur (wird derzeit nicht im Spiel verwendet):
  // ein Grabwächter mit rotem Umhang – zeigt, wie Varianten entstehen.
  grave_warden: {
    template: 'humanoid',
    frame: { w: 80, h: 72, ox: 40, oy: 64 },
    body: { legLen: 15, torsoLen: 18, headR: 6, hoodR: 8, shoulder: 9, hipW: 3.5, armLen: 12, cloakLen: 24 },
    ramps: {
      skin: 'bone', hood: 'clothRed', cloak: 'clothRed', tunic: 'iron', sleeve: 'iron',
      legs: 'clothDark', boots: 'iron', belt: 'leatherDark', blade: 'iron', guard: 'iron',
    },
    eyes: [200, 140, 255, 255],
    weapon: { type: 'sword', length: 24 },
  },

  // Augustus: blonder Krieger in grün-bronzener Plattenrüstung (Gegner, siehe
  // data/entity-types.js). Zeigt offenes Haar und Rüstungsteile statt Kapuze.
  augustus: {
    template: 'humanoid',
    frame: { w: 80, h: 72, ox: 40, oy: 64 },
    body: { legLen: 15, torsoLen: 17, headR: 6, shoulder: 9, hipW: 3, armLen: 12, cloakLen: 22 },
    head: 'bare',
    armor: { pauldrons: true, gorget: true, tassets: true, emblem: true },
    ramps: {
      skin: 'skin', hair: 'hairBlond', armor: 'bronze', hood: 'bronze', cloak: 'clothDark',
      tunic: 'bronze', sleeve: 'clothDark', legs: 'clothDark', boots: 'bronze',
      belt: 'leatherDark', blade: 'bronze', guard: 'gold',
    },
    eyes: [170, 200, 150, 255],
    weapon: { type: 'sword', length: 18 },
  },

  // Dorfbewohner (data/entity-types.js → npcs). Ohne `weapon` tragen sie kein Schwert.
  villager_farmer: {
    template: 'humanoid',
    frame: { w: 80, h: 72, ox: 40, oy: 64 },
    body: { legLen: 14, torsoLen: 17, headR: 6, shoulder: 8, hipW: 3, armLen: 11, cloakLen: 18 },
    head: 'bare',
    cloak: false,
    ramps: {
      skin: 'skin', hair: 'hairBrown', tunic: 'linen', sleeve: 'linen', legs: 'leather',
      boots: 'leatherDark', belt: 'leatherDark', guard: 'iron', hood: 'linen', cloak: 'linen',
    },
    eyes: [200, 190, 150, 255],
  },

  villager_elder: {
    template: 'humanoid',
    frame: { w: 80, h: 72, ox: 40, oy: 64 },
    body: { legLen: 13, torsoLen: 17, headR: 6, hoodR: 7.5, shoulder: 8, hipW: 3, armLen: 11, cloakLen: 24 },
    ramps: {
      skin: 'skin', hood: 'ash', cloak: 'ash', tunic: 'clothDark', sleeve: 'ash',
      legs: 'clothDark', boots: 'leatherDark', belt: 'leather', guard: 'bone',
    },
    eyes: [190, 200, 210, 255],
  },

  villager_merchant: {
    template: 'humanoid',
    frame: { w: 80, h: 72, ox: 40, oy: 64 },
    body: { legLen: 13, torsoLen: 17, headR: 6, shoulder: 7.5, hipW: 3, armLen: 11, cloakLen: 22 },
    head: 'bare',
    ramps: {
      skin: 'skin', hair: 'hairBlond', tunic: 'clothRed', sleeve: 'linen', legs: 'clothRed',
      boots: 'leatherDark', belt: 'leather', guard: 'gold', hood: 'clothRed', cloak: 'leather',
    },
    eyes: [150, 190, 140, 255],
  },
};

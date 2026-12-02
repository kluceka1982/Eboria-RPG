/*
 * Materialrampen im Stil der 32-Bit-Ära: pro Material 5–8 Stufen von
 * dunkel nach hell. Alle generierten Grafiken (Figuren, Tiles, Effekte)
 * verwenden ausschließlich diese Rampen – so wirkt alles wie aus einem Guss.
 * Neue Materialien einfach hier ergänzen.
 */
(function () {
  'use strict';

  const HEX = {
    stone:       ['#141419', '#22222a', '#302f38', '#403e47', '#524f57', '#67626a', '#807979', '#9d9490'],
    dungeon:     ['#0c0e15', '#151a25', '#1f2534', '#2a3245', '#374156', '#47526a', '#5d687e', '#7a8597'],
    moss:        ['#0c130e', '#131d14', '#1b291a', '#253621', '#2f4627', '#3c5730', '#4d6c39', '#678344'],
    grass:       ['#141d0d', '#203014', '#2f4419', '#40591f', '#557227', '#708a33'],
    dirt:        ['#16100b', '#241911', '#33241a', '#453223', '#59402d', '#6e523a', '#86684c'],
    bark:        ['#0e0a09', '#1a1311', '#271d18', '#362920', '#47372b', '#5b4838', '#725d49'],
    water:       ['#04070b', '#081018', '#0c1924', '#122433', '#183243', '#224556', '#3b6472'],
    cloak:       ['#0b1115', '#121d24', '#1a2a33', '#233843', '#2e4854', '#3c5c69', '#517682'],
    clothDark:   ['#0f0d12', '#19151d', '#241e29', '#312937', '#403646'],
    clothRed:    ['#1a0709', '#300d11', '#4a1418', '#661c20', '#83272a', '#a33a38'],
    leather:     ['#170f0a', '#261a11', '#372518', '#4a3221', '#5f422c', '#77553a', '#916b4a'],
    leatherDark: ['#0e0907', '#18110d', '#241a14', '#32241b', '#413024'],
    skin:        ['#24130f', '#422519', '#603726', '#7f4b37', '#9b624a', '#b77e63', '#d09f82'],
    iron:        ['#0f1116', '#1b1e26', '#2a2f38', '#3e444d', '#565d66', '#737a83', '#9aa0a6', '#c9cdd0'],
    gold:        ['#241806', '#412c0c', '#644412', '#895f19', '#ae7f25', '#cfa23e', '#ebcb7f'],
    bone:        ['#24211b', '#3d372d', '#5a5242', '#7a705c', '#9a8f78', '#b9ae96', '#d8d0bb'],
    ember:       ['#250705', '#4c1007', '#7b1d09', '#ae330b', '#d95410', '#f38422', '#ffb547', '#ffe388'],
    ichor:       ['#100719', '#1d0e2e', '#2e1545', '#441e60', '#5d2b80', '#7b3fa1', '#9e61c2', '#c590e0'],
    chitin:      ['#09080d', '#131119', '#1e1926', '#2b2435', '#3b3146', '#504259', '#695770', '#87708c'],
    ash:         ['#0b0a0c', '#171518', '#252226', '#353135', '#484346', '#5e585a', '#787172', '#968e8b'],
    bog:         ['#0b0d07', '#15190c', '#212612', '#2e3418', '#3d4520', '#4f5729', '#666d34'],
    blood:       ['#170205', '#33060b', '#560b12', '#7f111a', '#a81a22', '#cf3436', '#ec665c'],
    wood:        ['#130c07', '#20150c', '#302012', '#432c19', '#583b22', '#704d2d', '#8a623b'],
    glass:       ['#151c21', '#25323b', '#3b4e5b', '#5f7887', '#97b3c0', '#d9ecf1'],
    rune:        ['#1d0b33', '#3b1766', '#6a2fb0', '#9d5ce6', '#d2a8ff', '#f3e6ff'],
    bronze:      ['#0b0c08', '#16180f', '#232617', '#323620', '#43482a', '#575b34', '#717343', '#9a9a60'],
    hairBlond:   ['#2a1c0c', '#4a3416', '#715224', '#9a7536', '#c09a52', '#dcc07a', '#f0dca6'],
    // Dorf
    leaf:        ['#0b140c', '#122013', '#1a2e19', '#233d1f', '#2f4f25', '#3f642c', '#557a35', '#6f9240'],
    straw:       ['#1f1608', '#3a2a10', '#5a4419', '#7a5e24', '#977832', '#b39445', '#cdb062', '#e2cb8a'],
    roofRed:     ['#1a0a08', '#2e120d', '#461b13', '#5f251a', '#783224', '#904331', '#a85a43'],
    slate:       ['#0d1016', '#161b24', '#212834', '#2d3645', '#3b4557', '#4d586b', '#646f82'],
    plaster:     ['#2b2620', '#4a4237', '#6b6152', '#8a7f6c', '#a69b86', '#bfb49d', '#d6ccb4'],
    linen:       ['#221d16', '#3b3328', '#574c3c', '#746652', '#90826b', '#ab9e86'],
    hairBrown:   ['#120a06', '#21130b', '#331e11', '#472a18', '#5c3820', '#73492b'],
    hairGrey:    ['#1c1b1d', '#333134', '#4c494c', '#676366', '#848083', '#a3a0a1', '#c4c1c0'],
    flower:      ['#2a0b1c', '#4f1433', '#7c2448', '#a8405c', '#cf6a6e', '#eaa08a'],
  };

  function hexToRgba(hex) {
    const v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255, 255];
  }

  const RAMPS = {};
  for (const name of Object.keys(HEX)) RAMPS[name] = HEX[name].map(hexToRgba);

  const Palette = {
    names: Object.keys(HEX),

    /** Rampe als Array von [r,g,b,a]. Unbekannte Namen → Stein. */
    ramp(name) {
      if (Array.isArray(name)) return name; // bereits eine Rampe
      return RAMPS[name] || RAMPS.stone;
    },

    /** Einzelne Stufe einer Rampe (Index wird begrenzt). */
    color(name, i) {
      const r = Palette.ramp(name);
      return r[Math.max(0, Math.min(r.length - 1, Math.round(i)))];
    },

    css(name, i, alpha) {
      const c = Palette.color(name, i);
      return alpha == null ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
    },

    hex: hexToRgba,

    /** Farbe abdunkeln (für farbige Outlines statt reinem Schwarz). */
    darken(c, f) {
      return [Math.round(c[0] * f), Math.round(c[1] * f), Math.round(c[2] * f), 255];
    },

    /** Neue Rampe registrieren (z. B. aus eigenen Daten). */
    register(name, hexList) {
      HEX[name] = hexList.slice();
      RAMPS[name] = hexList.map(hexToRgba);
      if (!Palette.names.includes(name)) Palette.names.push(name);
    },
  };

  Eboria.Shared.Palette = Palette;
})();

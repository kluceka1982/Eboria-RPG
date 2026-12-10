/*
 * Materialrampen: pro Material 5–8 Stufen von dunkel nach hell. Alle
 * generierten Grafiken (Figuren, Tiles, Effekte) verwenden ausschließlich diese
 * Rampen, so wirkt alles wie aus einem Guss.
 *
 * Stil „modernes 16-Bit-Remake, Dark Fantasy“: Beim Laden bekommt jede Rampe
 * einen Hue-Shift (siehe `remaster`). Tiefen kippen ins Kühle, Violett-Blaue und
 * werden satter, Lichter kippen ins Warme, Mitten werden leicht entsättigt.
 * Leuchtende Rampen (Glut, Runen, Kerzen) bleiben, wie sie sind.
 *
 * Neue Materialien einfach in HEX ergänzen und in MATERIAL einordnen.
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
    clothDark:   ['#0f0d12', '#19151d', '#241e29', '#312937', '#403646', '#52465a'],
    clothRed:    ['#1a0709', '#300d11', '#4a1418', '#661c20', '#83272a', '#a33a38'],
    leather:     ['#170f0a', '#261a11', '#372518', '#4a3221', '#5f422c', '#77553a', '#916b4a'],
    leatherDark: ['#0e0907', '#18110d', '#241a14', '#32241b', '#413024', '#54402f'],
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
    hairBrown:   ['#120a06', '#21130b', '#331e11', '#472a18', '#5c3820', '#73492b', '#8c5e3a'],
    hairGrey:    ['#1c1b1d', '#333134', '#4c494c', '#676366', '#848083', '#a3a0a1', '#c4c1c0'],
    flower:      ['#2a0b1c', '#4f1433', '#7c2448', '#a8405c', '#cf6a6e', '#eaa08a'],
    // Dark-Fantasy-Ergänzungen
    rust:        ['#140806', '#2a120b', '#43200f', '#5e3014', '#7a421b', '#965a26', '#b07a3c'],
    steelDark:   ['#08090c', '#101218', '#1a1d25', '#262a34', '#353a46', '#4a505d', '#6a717d', '#9ea4ab'],
    skinPale:    ['#1d1418', '#352429', '#523a3d', '#715352', '#8f6d67', '#ad8b80', '#c9ab9b'],
    hairBlack:   ['#07070a', '#0e0e13', '#17161d', '#221f28', '#2e2a35', '#3f3a47', '#57505e'],
    bloodDry:    ['#100406', '#22070b', '#370c10', '#4e1215', '#66191a', '#7e2522'],
    candle:      ['#3a1a06', '#7a3a0c', '#c06a14', '#f0a030', '#ffd068', '#fff0b8'],
    soot:        ['#060607', '#0c0c0e', '#141416', '#1e1d20', '#29272b', '#363337'],
  };

  /** Materialklasse je Rampe: bestimmt Glanz, Reflexlicht und Struktur. */
  const MATERIAL = {
    metal: ['iron', 'gold', 'bronze', 'steelDark'],
    glass: ['glass', 'water'],
    glow: ['ember', 'rune', 'candle'],
    glossy: ['chitin', 'blood', 'ichor'],
    skin: ['skin', 'skinPale'],
    hair: ['hairBlond', 'hairBrown', 'hairGrey', 'hairBlack'],
    cloth: ['cloak', 'clothDark', 'clothRed', 'linen', 'ash', 'leather', 'leatherDark', 'soot'],
    stone: ['stone', 'dungeon', 'slate', 'plaster', 'bone'],
  };
  const MAT_OF = {};
  for (const [m, list] of Object.entries(MATERIAL)) for (const n of list) MAT_OF[n] = m;

  /* ---------- Hue-Shift ---------- */

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    if (!s) { const v = Math.round(l * 255); return [v, v, v]; }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => {
      t = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
      return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
    };
    return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
  }
  /** Farbton h um höchstens `amt` Grad in Richtung `target` drehen (kürzester Weg). */
  function toward(h, target, amt) {
    let d = ((target - h + 540) % 360) - 180;
    return h + Math.max(-amt, Math.min(amt, d));
  }

  const COOL = 250, WARM = 36; // Schattenziel (blauviolett), Lichtziel (warmes Ocker)

  /** Rampe im Remake-Stil: kühle, satte Tiefen, warme Lichter, ruhigere Mitten. */
  function remaster(name, ramp) {
    const mat = MAT_OF[name];
    if (mat === 'glow') return ramp;
    const n = ramp.length;
    return ramp.map(([r, g, b, a], i) => {
      const t = n > 1 ? i / (n - 1) : 0.5;
      let [h, s, l] = rgbToHsl(r, g, b);
      if (t < 0.5) {
        const k = (0.5 - t) * 2; // 1 = tiefste Stufe
        h = toward(h, COOL, 28 * k);
        s = Math.min(1, s + 0.12 * k + (s < 0.12 ? 0.08 * k : 0));
        l *= 1 - 0.14 * k;
      } else {
        const k = (t - 0.5) * 2; // 1 = hellste Stufe
        h = toward(h, WARM, (mat === 'metal' ? 6 : 9) * k);
        s = Math.min(1, s + 0.04 * k);
        l = Math.min(0.92, l * (1 + 0.04 * k));
      }
      // Mitten leicht entsättigen (Dark Fantasy), Haut und Glas behalten Farbe
      if (mat !== 'skin' && mat !== 'glass') s *= 1 - 0.08 * (1 - Math.abs(t - 0.5) * 2);
      const [R, G, B] = hslToRgb(h, s, l);
      return [R, G, B, a];
    });
  }

  function hexToRgba(hex) {
    const v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255, 255];
  }

  const RAMPS = {};
  for (const name of Object.keys(HEX)) RAMPS[name] = remaster(name, HEX[name].map(hexToRgba));

  const Palette = {
    names: Object.keys(HEX),

    /** Rampe als Array von [r,g,b,a]. Unbekannte Namen → Stein. */
    ramp(name) {
      if (Array.isArray(name)) return name; // bereits eine Rampe
      return RAMPS[name] || RAMPS.stone;
    },

    /** Materialklasse: metal | glass | glow | glossy | skin | hair | cloth | stone | organic */
    material(name) {
      return (typeof name === 'string' && MAT_OF[name]) || 'organic';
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

    /** Farbe abdunkeln und dabei ins Kühle kippen (Schatten, Kontaktschatten). */
    shadowOf(c, f) {
      return [Math.round(c[0] * f * 0.86), Math.round(c[1] * f * 0.9), Math.min(255, Math.round(c[2] * f * 1.08 + 6 * f)), 255];
    },

    /** Neue Rampe registrieren (z. B. aus eigenen Daten). raw = ohne Hue-Shift. */
    register(name, hexList, raw) {
      HEX[name] = hexList.slice();
      const r = hexList.map(hexToRgba);
      RAMPS[name] = raw ? r : remaster(name, r);
      if (!Palette.names.includes(name)) Palette.names.push(name);
    },

    rgbToHsl, hslToRgb,
  };

  Eboria.Shared.Palette = Palette;
})();

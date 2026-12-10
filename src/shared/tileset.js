/*
 * Tileset – erzeugt die Tile-Grafiken aus data/tileset.js.
 *
 * Jede Tile-Definition nennt einen Generator (`gen`) und Parameter. Generatoren
 * zeichnen auf eine 32×48-Surface: Zeilen 16–47 sind die eigentliche Kachel,
 * Zeilen 0–15 ein optionaler Überhang (Baumkronen, Säulenköpfe), der im Spiel
 * ÜBER den Figuren gezeichnet wird. Pro Tile entstehen mehrere Varianten, die
 * nach Position gewählt werden, damit Flächen nicht gekachelt wirken.
 *
 * Wände haben zwei Formen: 'face' (Mauerfront, wenn darunter keine Wand liegt)
 * und 'top' (Mauerkrone, wenn die Wand nach unten weitergeht).
 */
(function () {
  'use strict';

  const { C, Palette, Util, SpriteEngine } = Eboria.Shared;
  const { Surface } = Eboria.Shared.PixelPainter;
  const T = C.TILE;
  const OY = 16; // Kachel-Ursprung innerhalb der 32×48-Surface
  const VARIANTS = 4;

  /* ---------------- Hilfen ---------------- */

  function shadowBlob(S, cx, cy, rx, ry, alpha) {
    S.fillEllipse(cx, cy, rx, ry, 'clothDark', { index: 0, alpha: alpha == null ? 0.5 : alpha, onlyOpaque: true });
  }

  /** HD: kleine Grasbüschel (bleiben innerhalb der Kachel, daher keine Nähte). */
  function bladesHD(S, ramp, seed, count, lo, hi) {
    const rnd = Util.rng(seed * 31 + 7);
    for (let k = 0; k < count; k++) {
      const x = rnd.range(1.5, T - 2), y = OY + rnd.range(4, T - 0.5), n = rnd.int(2, 4);
      S.dot(x, y, Palette.color(ramp, lo - 1)); S.dot(x + 0.5, y, Palette.color(ramp, lo - 1));
      for (let b = 0; b < n; b++) {
        const l = rnd.range(1, 2.8), lean = (b - (n - 1) / 2) * 0.7;
        S.hair(x + b * 0.5, y, x + b * 0.5 + lean, y - l, Palette.color(ramp, rnd.int(lo, hi)));
      }
    }
  }
  /** HD: feine Risse und Abplatzungen in Stein. */
  function chipsHD(S, ramp, seed, count, y0, h) {
    const rnd = Util.rng(seed * 17 + 3);
    for (let k = 0; k < count; k++) {
      let x = rnd.range(3, T - 4), y = y0 + rnd.range(3, h - 4);
      for (let i = 0, n = rnd.int(2, 5); i < n; i++) {
        const nx = x + rnd.range(-1.6, 1.6), ny = y + rnd.range(0.3, 1.5);
        if (ny > y0 + h - 1) break;
        S.crease(x, y, nx, ny, ramp, -1.6); S.crease(x + 0.5, y, nx + 0.5, ny, ramp, 0.7);
        x = nx; y = ny;
      }
    }
  }

  /* ---------------- Boden-Generatoren ---------------- */

  const GEN = {};

  /** Steinplatten mit Fugen, Fase und Körnung */
  GEN.flagstone = function (S, o) {
    const ramp = o.p.ramp || 'stone', rnd = o.rnd;
    S.fillRect(0, OY, T, T, ramp, { index: 1 });
    const splitY = rnd.int(13, 19);
    const rows = [[0, splitY], [splitY, T - splitY]];
    for (const [ry, rh] of rows) {
      const cut = rnd.int(9, 23);
      const cols = rnd.chance(0.25) ? [[0, T]] : [[0, cut], [cut, T - cut]];
      for (const [rx, rw] of cols) {
        const base = rnd.int(3, 4);
        S.noiseFill(rx + 1, OY + ry + 1, rw - 1, rh - 1, ramp, { seed: 11, tile: T, scale: 8, base, spread: 1, grainSeed: o.seed + rx + ry, grain: 0.9 });
        for (let i = rx + 1; i < rx + rw; i++) { S.shift(i, OY + ry + 1, ramp, 1); S.shift(i, OY + ry + rh - 1, ramp, -1); }
        for (let j = ry + 1; j < ry + rh; j++) { S.shift(rx + 1, OY + j, ramp, 1); S.shift(rx + rw - 1, OY + j, ramp, -1); }
      }
    }
    if (o.p.moss) S.speckle(0, OY, T, T, o.p.moss, { seed: o.seed + 5, density: 0.03, indices: [2, 3, 4] });
    S.speckle(0, OY, T, T, ramp, { seed: o.seed + 9, density: S.hd ? 0.012 : 0.025, indices: [1, 2] });
    if (S.hd) chipsHD(S, ramp, o.seed, 3, OY, T);
  };

  /** Erd-/Moosboden: kachelbares Rauschen + Details je Variante */
  GEN.soil = function (S, o) {
    const p = o.p, rnd = o.rnd;
    S.noiseFill(0, OY, T, T, p.ramp, { seed: p.noiseSeed || 3, tile: T, scale: 8, base: p.base == null ? 3 : p.base, spread: p.spread == null ? 2 : p.spread, grainSeed: o.seed, grain: 1 });
    if (p.pebbles) {
      const n = rnd.int(1, 4);
      for (let k = 0; k < n; k++) {
        const x = rnd.range(3, T - 3), y = OY + rnd.range(3, T - 3), r = rnd.range(0.9, 2);
        S.fillEllipse(x + 0.6, y + 0.8, r, r * 0.8, 'clothDark', { index: 0, alpha: 0.5 });
        S.fillEllipse(x, y, r, r * 0.8, p.pebbles, { bias: 1 });
      }
    }
    if (p.leaves) S.speckle(0, OY, T, T, p.leaves, { seed: o.seed + 2, density: 0.035, indices: [1, 2, 3, 4] });
    if (S.hd && p.leaves) bladesHD(S, p.ramp, o.seed, p.ramp === 'grass' ? 26 : 12, 3, p.ramp === 'grass' ? 4 : 5);
    if (S.hd && p.pebbles) S.speckle(0, OY, T, T, p.pebbles, { seed: o.seed + 6, density: 0.008, indices: [4, 5] });
  };

  /** Verliesboden: 2×2 gefaste Quader */
  GEN.dungeonFloor = function (S, o) {
    const ramp = o.p.ramp || 'dungeon';
    for (let gy = 0; gy < 2; gy++) {
      for (let gx = 0; gx < 2; gx++) {
        const x = gx * 16, y = OY + gy * 16;
        S.fillRect(x, y, 16, 16, ramp, { index: 1 });
        S.noiseFill(x + 1, y + 1, 15, 15, ramp, { seed: 21, tile: T, scale: 8, base: o.rnd.int(2, 3), spread: 1, grainSeed: o.seed + gx * 3 + gy, grain: 0.8 });
        for (let i = 1; i < 16; i++) { S.shift(x + i, y + 1, ramp, 1); S.shift(x + 1, y + i, ramp, 1); S.shift(x + i, y + 15, ramp, -1); S.shift(x + 15, y + i, ramp, -1); }
      }
    }
    S.speckle(0, OY, T, T, 'bog', { seed: o.seed + 4, density: 0.02, indices: [1, 2], alpha: 0.6 });
  };

  /** Schwarzes Wasser mit Kräuselungen */
  GEN.water = function (S, o) {
    const ramp = o.p.ramp || 'water', rnd = o.rnd;
    S.noiseFill(0, OY, T, T, ramp, { seed: 31, tile: T, scale: 8, base: 2, spread: 1, grainSeed: o.seed, grain: 0.3 });
    const hi = Palette.ramp(ramp);
    for (let k = 0; k < 4; k++) {
      const x = rnd.int(1, T - 8), y = OY + rnd.int(2, T - 3), len = rnd.int(3, 7);
      for (let i = 0; i < len; i++) S.set(x + i, y, hi[i === 0 || i === len - 1 ? 4 : 5], 0.8);
    }
    S.speckle(0, OY, T, T, ramp, { seed: o.seed + 3, density: 0.01, indices: [6] });
  };

  /** Mauerfront: Kappstein oben, versetzte Quader, dunkler Fuß, Moos-Schlieren */
  GEN.wallFace = function (S, o) {
    const ramp = o.p.ramp || 'stone', rnd = o.rnd;
    const regular = !!o.p.regular;
    S.fillRect(0, OY, T, T, ramp, { index: 1 });
    // Kappsteine
    S.fillRect(0, OY, T, 5, ramp, { shade: 'bevel', index: 5 });
    S.fillRect(0, OY + 5, T, 1, ramp, { index: 0 });
    // Quaderreihen
    const rowsY = [6, 14, 22];
    rowsY.forEach((ry, r) => {
      let x = regular ? (r % 2 ? -8 : 0) : -rnd.int(0, 9);
      while (x < T) {
        const w = regular ? 16 : rnd.int(9, 15);
        const bias = r === 2 ? -1 : 0;
        const base = rnd.int(3, 4) + bias;
        const x0 = Math.max(0, x + 1), x1 = Math.min(T, x + w);
        if (x1 - x0 > 0) {
          S.noiseFill(x0, OY + ry + 1, x1 - x0, 7, ramp, { seed: 41, tile: T, scale: 8, base, spread: 1, grainSeed: o.seed + x + r * 31, grain: 0.9 });
          for (let i = x0; i < x1; i++) { S.shift(i, OY + ry + 1, ramp, 1); S.shift(i, OY + ry + 7, ramp, -1); }
          for (let j = 1; j < 8; j++) { if (x + 1 >= 0) S.shift(x + 1, OY + ry + j, ramp, 1); if (x + w - 1 < T) S.shift(x + w - 1, OY + ry + j, ramp, -1); }
        }
        x += w;
      }
    });
    // Fuß mit Umgebungsverdeckung
    S.fillRect(0, OY + 30, T, 2, ramp, { index: 0 });
    // Moos-Schlieren vom Kappstein
    if (o.p.moss) {
      const n = rnd.int(1, 3);
      for (let k = 0; k < n; k++) {
        const x = rnd.int(1, T - 2), len = rnd.int(3, 12);
        for (let j = 0; j < len; j++) S.set(x + (j > 6 && rnd.chance(0.3) ? 1 : 0), OY + 4 + j, Palette.color(o.p.moss, 4 - Math.floor(j / 4)), 0.85);
      }
    }
    if (S.hd) {
      chipsHD(S, ramp, o.seed, 4, OY + 6, 24);
      for (let k = 0, hr = Util.rng(o.seed + 70); k < 3; k++) { const x = hr.range(2, T - 3); S.crease(x, OY + 0.5, x + hr.range(-1, 1), OY + hr.range(2, 4.5), ramp, -1.5); } // Kerben im Kappstein
    }
    // gelegentlich ein ausgebrochener Stein
    if (rnd.chance(0.3)) {
      const x = rnd.int(3, T - 9), y = OY + rnd.pick(rowsY) + 2;
      S.fillRect(x, y, rnd.int(3, 6), rnd.int(2, 4), ramp, { index: 0 });
    }
  };

  /** Mauerkrone (Wand setzt sich nach unten fort) */
  GEN.wallTop = function (S, o) {
    const ramp = o.p.ramp || 'stone', rnd = o.rnd;
    S.noiseFill(0, OY, T, T, ramp, { seed: 51, tile: T, scale: 8, base: 1, spread: 1, grainSeed: o.seed, grain: 0.8, max: 3 });
    const n = rnd.int(2, 4);
    for (let k = 0; k < n; k++) {
      S.fillEllipse(rnd.range(4, T - 4), OY + rnd.range(4, T - 4), rnd.range(2, 4), rnd.range(1.5, 3), ramp, { max: 3, bias: -1 });
    }
    if (o.p.moss) S.speckle(0, OY, T, T, o.p.moss, { seed: o.seed + 1, density: 0.05, indices: [1, 2, 3] });
  };

  /* ---------------- Dorf: Böden ---------------- */

  /** Kachelbare Zeichenfläche T×T (Wiederholung über die Ränder), dann in die Kachel kopieren. */
  function tiled(S, fn) {
    const F = new Surface(T, T);
    const wrap = (cb) => { for (const dy of [-T, 0, T]) for (const dx of [-T, 0, T]) cb(dx, dy); };
    fn(F, wrap);
    S.draw(F, 0, OY);
  }

  /** Kopfsteinpflaster: runde Steine in versetzten Reihen, dunkle Fugen */
  GEN.cobble = function (S, o) {
    const ramp = o.p.ramp || 'stone', rnd = o.rnd;
    tiled(S, (F, wrap) => {
      F.noiseFill(0, 0, T, T, 'dirt', { seed: 61, tile: T, scale: 8, base: 1, spread: 1, grainSeed: o.seed, grain: 0.6 });
      const rows = 5, rh = T / rows;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * 4 + rnd.int(-1, 1);
        for (let c = 0; c < 4; c++) {
          const x = c * 8 + off + rnd.range(-0.8, 0.8), y = r * rh + rh / 2 + rnd.range(-0.5, 0.5);
          const rx = rnd.range(3.1, 3.8), ry = rnd.range(2.3, 2.8), bias = rnd.int(-1, 0);
          wrap((dx, dy) => F.fillEllipse(x + dx, y + dy, rx, ry, ramp, { bias, max: 6 }));
        }
      }
      if (o.p.moss) F.speckle(0, 0, T, T, o.p.moss, { seed: o.seed + 3, density: 0.03, indices: [2, 3, 4] });
    });
  };

  /** Holzdielen: waagrechte Bretter mit Fugen, versetzten Stößen und Nägeln */
  GEN.planks = function (S, o) {
    const ramp = o.p.ramp || 'wood', rnd = o.rnd;
    tiled(S, (F) => {
      for (let r = 0; r < 4; r++) {
        const y = r * 8, base = rnd.int(3, 4);
        F.noiseFill(0, y, T, 8, ramp, { seed: 71 + r, tile: T, scale: 8, base, spread: 1, grainSeed: o.seed + r * 13, grain: 0.7 });
        for (let x = 0; x < T; x++) { F.shift(x, y, ramp, -2); F.shift(x, y + 1, ramp, 1); }
        // Maserung
        for (let k = 0; k < 2; k++) {
          const gy = y + rnd.int(3, 6), gx = rnd.int(0, 20), len = rnd.int(6, 12);
          for (let i = 0; i < len; i++) F.shift(gx + i, gy, ramp, -1);
        }
        // Stoß + Nägel
        const jx = (r % 2 ? 20 : 6) + rnd.int(-2, 2);
        for (let j = 1; j < 8; j++) F.shift(jx, y + j, ramp, -2);
        F.set(jx - 2, y + 4, Palette.color('iron', 4)); F.set(jx + 2, y + 4, Palette.color('iron', 4));
      }
    });
  };

  /** Acker: waagrechte Furchen (Kamm hell, Rinne dunkel) */
  GEN.furrows = function (S, o) {
    const ramp = o.p.ramp || 'dirt';
    tiled(S, (F) => {
      F.noiseFill(0, 0, T, T, ramp, { seed: 81, tile: T, scale: 8, base: 3, spread: 1, grainSeed: o.seed, grain: 1 });
      for (let y = 0; y < T; y += 8) {
        for (let x = 0; x < T; x++) {
          F.shift(x, y + 1, ramp, 1); F.shift(x, y + 2, ramp, 1);
          F.shift(x, y + 5, ramp, -1); F.shift(x, y + 6, ramp, -2);
        }
      }
      F.speckle(0, 0, T, T, 'stone', { seed: o.seed + 5, density: 0.015, indices: [3, 4] });
    });
  };

  /* ---------------- Dorf: Palisade, Dächer, Hauswände ---------------- */

  /** Palisade (Front): senkrechte, angespitzte Stämme mit Seilband */
  GEN.palisadeFace = function (S, o) {
    const rnd = o.rnd;
    S.fillRect(0, OY, T, T, 'bark', { index: 0 });
    const logs = 5, lw = T / logs;
    for (let k = 0; k < logs; k++) {
      const x = k * lw, top = OY - rnd.int(3, 6);
      S.fillRect(x + 0.4, top + 3, lw - 0.6, OY + T - top - 3, 'bark', { shade: 'cylV', contrast: 1.15, bias: rnd.int(0, 1) });
      S.fillPoly([[x + 0.4, top + 4], [x + lw / 2, top - 1], [x + lw - 0.2, top + 4]], 'wood', { bias: 1 });
      for (let j = 0; j < 3; j++) S.shift(x + rnd.int(1, 4), OY + rnd.int(4, 26), 'bark', -2);
    }
    // Seilband + dunkler Fuß
    S.fillRect(0, OY + 9, T, 2, 'straw', { shade: 'cylH', bias: -2 });
    S.fillRect(0, OY + 29, T, 3, 'bark', { index: 0 });
    S.speckle(0, OY + 18, T, 12, 'moss', { seed: o.seed, density: 0.05, indices: [2, 3, 4], onlyOpaque: true });
  };

  /** Palisade (Krone, Wand läuft nach unten weiter): Stammenden von oben */
  GEN.palisadeTop = function (S, o) {
    S.fillRect(0, OY, T, T, 'bark', { index: 0 });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = c * 8 + 4 + (r % 2 ? 2 : -1), y = OY + r * 8 + 4;
        S.fillEllipse(x, y, 3.6, 3.4, 'bark', { contrast: 1.2 });
        S.fillEllipse(x - 0.3, y - 0.4, 2.3, 2.1, 'wood', { index: 4 + (o.rnd.chance(0.5) ? 1 : 0) });
        S.set(x, y, Palette.color('wood', 3));
      }
    }
  };

  /**
   * Dach (verbindend). Maske: 1=N 2=O 4=S 8=W gleiche Dachgruppe.
   * Ohne Nachbar oben → First, unten → Traufe mit Schatten, links/rechts → Ortgang.
   * style: 'thatch' (Stroh, Rampe straw) oder 'shingle' (Schindeln, eigene Rampe).
   */
  GEN.roof = function (S, o) {
    const p = o.p, ramp = p.ramp || 'straw', rnd = o.rnd, m = o.mask || 0;
    const N = m & 1, E = m & 2, Sd = m & 4, W = m & 8;
    if (p.style === 'thatch') {
      S.noiseFill(0, OY, T, T, ramp, { seed: 91, tile: T, scale: 8, base: 4, spread: 1, grainSeed: o.seed, grain: 1.2 });
      for (let r = 0; r < 4; r++) {
        const y = OY + r * 8;
        for (let x = 0; x < T; x++) { S.shift(x, y + 6, ramp, -1); S.shift(x, y + 7, ramp, -2); }
        for (let k = 0; k < 10; k++) { const x = rnd.int(0, T - 1), y0 = y + rnd.int(0, 3); for (let j = 0; j < 4; j++) S.shift(x, y0 + j, ramp, k % 2 ? 1 : -1); }
      }
    } else {
      S.fillRect(0, OY, T, T, ramp, { index: 1 });
      for (let r = 0; r < 5; r++) {
        const y = OY + r * 6 + 1, off = (r % 2) * 4;
        for (let x = -off; x < T; x += 8) {
          S.fillRect(x + 1, y, 7, 6, ramp, { shade: 'bevel', index: rnd.int(3, 4) });
          S.fillRect(x + 1, y + 5, 7, 1, ramp, { index: 1 });
          if (S.hd) {
            // abgerundete Unterkante, Riefen
            for (const cx of [x + 1, x + 7.5]) { S.tintRect(cx, y + 4, 0.5, 1, ramp, -2); S.tintRect(cx, y + 4.5, 0.5, 0.5, ramp, -2); }
            S.tintRect(x + 1.5, y + 4.5, 6, 0.5, ramp, 0.6);
            S.crease(x + 3, y + 1, x + 3, y + 4, ramp, -0.6); S.crease(x + 5.5, y + 1.5, x + 5.5, y + 4, ramp, -0.6);
          }
        }
      }
    }
    if (S.hd && p.style === 'thatch') {
      const hr = Util.rng(o.seed + 40);
      for (let k = 0; k < 90; k++) { const x = hr.range(0, T), y = OY + hr.range(0, T - 5); S.crease(x, y, x + hr.range(-0.6, 0.6), y + hr.range(2, 5), ramp, hr.chance(0.5) ? 0.9 : -0.9); }
    }
    // Licht von oben: obere Hälfte leicht heller
    for (let y = OY; y < OY + 6; y++) for (let x = 0; x < T; x++) S.shift(x, y, ramp, 1);
    if (!N) {
      // First: Firstbalken / Firstziegel
      S.fillRect(0, OY, T, 4, p.ridge || 'wood', { shade: 'cylH', contrast: 1.2 });
      S.fillRect(0, OY + 4, T, 1, ramp, { index: 0 });
    }
    if (!Sd) {
      // Traufe: Kante hell, darunter Schatten
      S.fillRect(0, OY + T - 4, T, 2, ramp, { index: Palette.ramp(ramp).length - 2 });
      S.fillRect(0, OY + T - 2, T, 2, ramp, { index: 0 });
    }
    if (!W) { S.fillRect(0, OY, 3, T, 'wood', { shade: 'cylV' }); }
    if (!E) { S.fillRect(T - 3, OY, 3, T, 'wood', { shade: 'cylV', bias: -1 }); }
  };

  /**
   * Fachwerkwand (verbindend in der Gruppe „house“). Putzfelder, Balken,
   * Steinsockel; Eckpfosten dort, wo die Wand links/rechts endet.
   * p.opening: 'window' (beleuchtetes Fenster) oder 'door' (Holztür).
   */
  GEN.timberWall = function (S, o) {
    const p = o.p, rnd = o.rnd, m = o.mask || 0;
    const E = m & 2, W = m & 8;
    S.noiseFill(0, OY, T, T, 'plaster', { seed: 101, tile: T, scale: 8, base: 4, spread: 1, grainSeed: o.seed, grain: 0.8 });
    // Rähm oben (unter der Traufe, im Schatten) und Schwelle
    S.fillRect(0, OY, T, 3, 'wood', { index: 1 });
    S.fillRect(0, OY + 3, T, 2, 'wood', { shade: 'cylH', bias: -1 });
    S.fillRect(0, OY + 22, T, 3, 'wood', { shade: 'cylH' });
    // Steinsockel
    S.fillRect(0, OY + 25, T, 7, 'stone', { index: 3 });
    for (let x = rnd.int(-3, 0); x < T; x += 8) S.fillRect(x + 1, OY + 26, 7, 5, 'stone', { shade: 'bevel', index: rnd.int(3, 4) });
    // Eckpfosten
    if (!W) S.fillRect(0, OY + 3, 4, 22, 'wood', { shade: 'cylV' });
    if (!E) S.fillRect(T - 4, OY + 3, 4, 22, 'wood', { shade: 'cylV', bias: -1 });
    if (p.opening === 'window') {
      const x = 9, y = OY + 7;
      S.fillRect(x - 2, y - 1, 18, 15, 'wood', { shade: 'bevel', index: 3 });     // Rahmen
      S.fillRect(x, y + 1, 14, 11, 'ember', { shade: 'grad', top: 5, bottom: 3 });  // warmes Licht
      S.fillRect(x + 6, y + 1, 2, 11, 'wood', { index: 2 });                        // Sprosse
      S.fillRect(x, y + 5, 14, 2, 'wood', { index: 2 });
      S.set(x + 1, y + 2, Palette.color('ember', 7)); S.set(x + 9, y + 2, Palette.color('ember', 7));
      S.fillRect(x - 3, y + 13, 20, 2, 'wood', { shade: 'cylH', bias: 1 });          // Fensterbank
    } else if (p.opening === 'door') {
      const x = 8, y = OY + 6, w = 16, h = 26;
      S.fillRect(x - 2, y - 2, w + 4, h + 2, 'wood', { index: 1 });                 // Laibung
      S.fillRect(x, y, w, h, 'wood', { shade: 'cylV', bias: -1 });
      for (let k = 1; k < 4; k++) for (let j = 0; j < h; j++) S.shift(x + k * 4, y + j, 'wood', -2);
      for (const hy of [y + 4, y + h - 7]) S.fillRect(x, hy, 9, 2, 'iron', { shade: 'cylH' });
      S.fillEllipse(x + 12, y + 14, 1.3, 1.3, 'gold');
      S.fillRect(x - 3, OY + T - 2, w + 6, 2, 'stone', { shade: 'bevel', index: 4 }); // Stufe
    } else {
      // Fachwerk: Strebe (Variante 0/2) oder Ständer (1/3)
      if (o.variant % 2 === 0) {
        const flip = o.variant === 2;
        for (let t = 0; t <= 1; t += 0.05) {
          const x = (flip ? T - 6 - t * (T - 12) : 4 + t * (T - 12)), y = OY + 5 + t * 16;
          S.fillRect(x, y, 4, 2, 'wood', { index: 3 });
        }
      } else {
        S.fillRect(14, OY + 5, 4, 17, 'wood', { shade: 'cylV' });
      }
    }
  };

  /* ---------------- Objekt-Generatoren (auf eigene Surface, mit Outline) ---------------- */

  const OBJ = {};

  OBJ.deadTree = function (S, o) {
    const rnd = o.rnd;
    const bx = 16 + rnd.range(-1.5, 1.5), by = OY + 28;
    const lean = rnd.range(-2.5, 2.5);
    shadowBlob(o.ground, bx + 2, by + 1, 12, 3.5, 0.55);
    // Wurzeln
    for (const [dx, dy] of [[-8, 3], [8, 3], [-3, 4], [4, 4]]) S.fillCapsule(bx, by - 2, bx + dx + rnd.range(-1, 1), by + dy, 2, 0.8, 'bark', { bias: -1 });
    // Stamm
    const tx = bx + lean, ty = OY + 4;
    S.fillCapsule(bx, by, tx, ty, 4.4, 2.4, 'bark', { contrast: 1.2 });
    // Äste (zweistufig)
    const branch = (x, y, ang, len, r, depth) => {
      const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
      S.fillCapsule(x, y, ex, ey, r, r * 0.55, 'bark');
      if (depth > 0) {
        const k = rnd.int(1, 2);
        for (let i = 0; i < k; i++) branch(ex, ey, ang + rnd.range(-0.7, 0.7), len * rnd.range(0.5, 0.7), r * 0.6, depth - 1);
      }
    };
    const nb = rnd.int(2, 3);
    for (let i = 0; i < nb; i++) {
      const a = -Math.PI / 2 + (i - (nb - 1) / 2) * rnd.range(0.7, 1.0);
      const t = rnd.range(0.0, 0.35);
      branch(tx + (bx - tx) * t, ty + (by - ty) * t, a, rnd.range(8, 12), 2, 1);
    }
    S.speckle(bx - 5, OY + 8, 10, 20, 'moss', { seed: o.seed, density: 0.12, indices: [2, 3, 4], onlyOpaque: true });
    // Astloch
    S.fillEllipse(bx + lean * 0.5, OY + 16, 1.4, 2, 'bark', { index: 0, onlyOpaque: true });
  };

  OBJ.boulder = function (S, o) {
    const rnd = o.rnd;
    const cx = 16 + rnd.range(-1, 1), cy = OY + 18;
    shadowBlob(o.ground, cx + 3, cy + 9, 13, 4, 0.55);
    if (rnd.chance(0.6)) S.fillEllipse(cx - 8, cy + 6, rnd.range(4, 6), rnd.range(3, 4.5), 'stone', { bias: -1 });
    S.fillEllipse(cx, cy, rnd.range(11, 13), rnd.range(9.5, 11), 'stone', { contrast: 1.25 });
    // Risse
    let x = cx + rnd.range(-4, 2), y = cy - 6;
    for (let k = 0; k < 9; k++) { S.shift(x, y, 'stone', -3); x += rnd.range(-0.8, 1.2); y += 1; }
    S.speckle(cx - 10, cy - 10, 20, 8, 'moss', { seed: o.seed, density: 0.25, indices: [3, 4, 5], onlyOpaque: true });
  };

  OBJ.pillar = function (S, o) {
    const rnd = o.rnd;
    shadowBlob(o.ground, 19, OY + 29, 12, 3.5, 0.55);
    S.fillRect(5, OY + 22, 22, 7, 'stone', { shade: 'bevel', index: 4 });
    S.fillRect(4, OY + 27, 24, 3, 'stone', { shade: 'bevel', index: 3 });
    const top = OY - rnd.int(4, 10);
    S.fillRect(9, top, 14, OY + 23 - top, 'stone', { shade: 'cylV', contrast: 1.2 });
    for (const fx of [12, 16, 20]) for (let y = top + 2; y < OY + 22; y++) S.shift(fx, y, 'stone', -1);
    // gebrochene Oberkante
    for (let x = 9; x < 23; x++) {
      const cut = Math.floor(rnd.range(0, 4) + Math.abs(x - 16) * 0.3);
      for (let y = top; y < top + cut; y++) S.erase(x, y);
      S.shift(x, top + cut, 'stone', 2);
    }
    S.speckle(9, OY + 6, 14, 18, 'moss', { seed: o.seed, density: 0.08, indices: [2, 3, 4], onlyOpaque: true });
    // Trümmer am Fuß
    for (let k = 0; k < 2; k++) S.fillEllipse(rnd.pick([3, 27]) + rnd.range(-1, 1), OY + 29, 2, 1.5, 'stone');
  };

  OBJ.bones = function (S, o) {
    const rnd = o.rnd;
    const n = rnd.int(2, 3);
    for (let k = 0; k < n; k++) {
      const x = rnd.range(6, 26), y = OY + rnd.range(8, 26), a = rnd.range(0, Math.PI), l = rnd.range(3, 5);
      const x0 = x - Math.cos(a) * l, y0 = y - Math.sin(a) * l, x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
      S.fillCapsule(x0, y0, x1, y1, 0.9, 0.9, 'bone');
      S.fillEllipse(x0, y0, 1.5, 1.3, 'bone'); S.fillEllipse(x1, y1, 1.5, 1.3, 'bone');
    }
    if (o.variant % 2 === 0) {
      const sx = rnd.range(10, 22), sy = OY + rnd.range(10, 22);
      S.fillEllipse(sx, sy, 4.2, 3.7, 'bone');
      S.fillRect(sx - 2.5, sy + 2.5, 5, 2, 'bone', { index: 3 });
      S.set(sx - 1.5, sy, Palette.color('bone', 0)); S.set(sx - 2.5, sy, Palette.color('bone', 0));
      S.set(sx + 1.5, sy, Palette.color('bone', 0)); S.set(sx + 0.5, sy, Palette.color('bone', 0));
    }
  };

  OBJ.grassTufts = function (S, o) {
    const rnd = o.rnd;
    const g = Palette.ramp('grass');
    const n = rnd.int(4, 7);
    for (let k = 0; k < n; k++) {
      const x = rnd.int(3, 28), y = OY + rnd.int(6, 30);
      const blades = rnd.int(3, 6);
      for (let b = 0; b < blades; b++) {
        const h = rnd.int(3, 7), lean = rnd.range(-1.2, 1.2), bx = x + b - blades / 2;
        if (S.hd) { for (let j = 0; j < h; j += 0.5) { const c = g[Math.min(g.length - 1, 1 + Math.floor((j / h) * 4))], px = bx + lean * 1.4 * (j / h) * (j / h); S.dot(px, y - j, c); if (j < h * 0.5) S.dot(px + 0.5, y - j, g[1 + Math.floor((j / h) * 4)]); } continue; }
        for (let j = 0; j < h; j++) S.set(bx + lean * (j / h), y - j, g[Math.min(g.length - 1, 1 + Math.floor((j / h) * 4))]);
      }
    }
  };

  /* ---------------- Dorf: Objekt-Tiles ---------------- */

  /** Hecke (verbindend): Blattmasse, die zu Nachbarn durchgeht; oben Buckel im Überhang */
  OBJ.hedge = function (S, o) {
    const rnd = o.rnd, m = o.mask || 0;
    const N = m & 1, E = m & 2, Sd = m & 4, W = m & 8;
    const x0 = W ? 0 : 3, x1 = E ? T : T - 3, y0 = N ? OY : OY - 5, y1 = Sd ? OY + T : OY + T - 3;
    if (!Sd) shadowBlob(o.ground, 17, OY + T - 3, 15, 3, 0.5);
    S.fillRect(x0, y0 + 4, x1 - x0, y1 - y0 - 4, 'leaf', { shade: 'grad', top: 4, bottom: 2 });
    // Blattbüschel: Kugeln, die den Umriss weich machen
    for (let k = 0; k < 9; k++) {
      const x = rnd.range(x0 + 3, x1 - 3), y = rnd.range(y0 + 4, y1 - 4), r = rnd.range(4, 6.5);
      S.fillEllipse(x, y, r, r * 0.85, 'leaf', { bias: y < OY + 8 ? 1 : 0 });
    }
    if (!N) for (let x = x0 + 4; x < x1 - 2; x += 7) S.fillEllipse(x + rnd.range(-1, 1), y0 + 4, 4.5, 4, 'leaf', { bias: 1 });
    S.speckle(x0, y0, x1 - x0, y1 - y0, 'leaf', { seed: o.seed, density: 0.08, indices: [6, 7], onlyOpaque: true });
    S.speckle(x0, y0, x1 - x0, y1 - y0, 'leaf', { seed: o.seed + 1, density: 0.06, indices: [1], onlyOpaque: true });
  };

  /** Holzzaun (verbindend): Pfosten in der Mitte, Latten zu den Nachbarn */
  OBJ.fence = function (S, o) {
    const m = o.mask || 0;
    const N = m & 1, E = m & 2, Sd = m & 4, W = m & 8;
    const cx = 16, top = OY + 8, foot = OY + 27;
    shadowBlob(o.ground, cx + 2, foot + 1, 4, 1.5, 0.5);
    // Querlatten (waagrecht) zu Ost/West
    for (const ry of [OY + 13, OY + 20]) {
      if (W) S.fillRect(0, ry, cx, 3, 'wood', { shade: 'cylH' });
      if (E) S.fillRect(cx, ry, T - cx, 3, 'wood', { shade: 'cylH' });
    }
    // Senkrechter Zaunverlauf (Nord/Süd): Latte von oben gesehen
    if (N) S.fillRect(cx - 1, OY, 3, foot - OY - 8, 'wood', { shade: 'cylV', bias: 1 });
    if (Sd) S.fillRect(cx - 1, foot - 6, 3, OY + T - foot + 6, 'wood', { shade: 'cylV', bias: 1 });
    // Pfosten mit Spitze
    S.fillRect(cx - 2.5, top, 5, foot - top, 'wood', { shade: 'cylV', contrast: 1.2 });
    S.fillPoly([[cx - 2.5, top + 1], [cx, top - 3], [cx + 2.5, top + 1]], 'wood', { bias: 1 });
    S.speckle(cx - 2, foot - 6, 4, 6, 'moss', { seed: o.seed, density: 0.2, indices: [3, 4], onlyOpaque: true });
  };

  /** Eiche: kräftiger Stamm, große Laubkrone (reicht in den Überhang) */
  OBJ.oakTree = function (S, o) {
    const rnd = o.rnd;
    const bx = 16 + rnd.range(-1, 1), by = OY + 28;
    shadowBlob(o.ground, bx + 4, by - 1, 14, 5, 0.55);
    for (const [dx, dy] of [[-7, 2], [7, 2], [-2, 3], [3, 3]]) S.fillCapsule(bx, by - 3, bx + dx, by + dy - 1, 2.2, 1, 'bark', { bias: -1 });
    S.fillCapsule(bx, by, bx + rnd.range(-1, 1), OY + 8, 4.8, 3.6, 'bark', { contrast: 1.2 });
    // Krone aus mehreren Laubballen, unten dunkler
    const cy = OY + 2;
    S.fillEllipse(bx, cy + 5, 15, 9, 'leaf', { bias: -2 });
    const clumps = [[-8, 2, 8], [8, 2, 8], [0, -4, 10], [-5, -9, 7], [6, -8, 7], [0, 6, 8]];
    for (const [dx, dy, r] of clumps) S.fillEllipse(bx + dx + rnd.range(-1, 1), cy + dy, r, r * 0.82, 'leaf', { contrast: 1.15 });
    S.speckle(bx - 14, cy - 14, 28, 26, 'leaf', { seed: o.seed, density: 0.1, indices: [6, 7], onlyOpaque: true });
    S.speckle(bx - 14, cy - 10, 28, 24, 'leaf', { seed: o.seed + 1, density: 0.07, indices: [1, 2], onlyOpaque: true });
  };

  /** Brunnen: Steinring mit Wasser, Holzgestell und Dach (Dach im Überhang) */
  OBJ.well = function (S, o) {
    const cx = 16, cy = OY + 21;
    shadowBlob(o.ground, cx + 3, cy + 7, 14, 4, 0.55);
    S.fillEllipse(cx, cy, 13, 8.5, 'stone', { contrast: 1.2 });
    for (let a = 0; a < 360; a += 30) {
      const x = cx + Math.cos((a * Math.PI) / 180) * 11, y = cy + Math.sin((a * Math.PI) / 180) * 6.5;
      S.shift(x, y, 'stone', -2);
    }
    S.fillEllipse(cx, cy - 1, 8.5, 4.5, 'water', { index: 1 });
    S.fillEllipse(cx - 2, cy - 2, 3, 1.2, 'water', { index: 4 });
    // Pfosten, Querbalken, Seil + Eimer
    for (const px of [5, 27]) S.fillRect(px - 1.5, OY - 6, 3, cy - OY + 6, 'wood', { shade: 'cylV' });
    S.fillRect(4, OY - 4, 24, 2.5, 'wood', { shade: 'cylH' });
    S.line(cx, OY - 2, cx, cy - 5, Palette.color('straw', 3));
    S.fillRect(cx - 2.5, cy - 7, 5, 4, 'wood', { shade: 'bevel', index: 3 });
    // Satteldach
    S.fillPoly([[1, OY - 4], [cx, OY - 15], [31, OY - 4]], 'roofRed', { vertical: 0.8 });
    S.fillRect(1, OY - 5, 30, 1.5, 'roofRed', { index: 0 });
  };

  /** Blumen auf der Wiese (ohne Outline) */
  OBJ.flowers = function (S, o) {
    const rnd = o.rnd;
    const cols = [['flower', 4], ['flower', 5], ['gold', 6], ['glass', 5], ['flower', 3]];
    const n = rnd.int(6, 10);
    for (let k = 0; k < n; k++) {
      const x = rnd.int(3, 28), y = OY + rnd.int(5, 29);
      if (S.hd) {
        // Stängel mit Blättern, fünf Blütenblätter, gelbe Mitte
        const [ramp, i] = rnd.pick(cols), hi = Palette.color(ramp, i), lo = Palette.color(ramp, i - 1);
        S.hair(x + 0.5, y + 1, x + 0.5, y + 3, Palette.color('leaf', 4)); S.dot(x, y + 2, Palette.color('leaf', 6)); S.dot(x + 1, y + 2.5, Palette.color('leaf', 5));
        for (const [dx, dy, c] of [[0, -0.5, hi], [0.5, -0.5, hi], [-0.5, 0, hi], [-0.5, 0.5, lo], [1, 0, hi], [1, 0.5, lo], [0, 1, lo], [0.5, 1, lo], [0, 0, hi], [0.5, 0.5, lo]]) S.dot(x + dx, y + dy, c);
        S.dot(x + 0.5, y, Palette.color('gold', 6)); S.dot(x, y + 0.5, Palette.color('gold', 4));
        continue;
      }
      S.set(x, y + 1, Palette.color('leaf', 4)); S.set(x, y + 2, Palette.color('leaf', 3));
      const [ramp, i] = rnd.pick(cols);
      S.set(x, y, Palette.color(ramp, i)); S.set(x - 1, y, Palette.color(ramp, i - 1)); S.set(x + 1, y, Palette.color(ramp, i - 1));
      S.set(x, y - 1, Palette.color(ramp, i - 1)); S.set(x, y, Palette.color('gold', 6), 0.6);
    }
  };

  /** Kohlbeet: Kohlköpfe auf den Ackerfurchen */
  OBJ.crops = function (S, o) {
    const rnd = o.rnd;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        if (rnd.chance(0.12)) continue;
        const x = 6 + c * 10 + (r % 2) * 4 + rnd.range(-1, 1), y = OY + r * 8 + 4;
        S.fillEllipse(x, y, 4, 3.2, 'leaf', { bias: 1, contrast: 1.2 });
        S.fillEllipse(x - 0.5, y - 0.6, 2.2, 1.8, 'leaf', { index: 6 });
        if (S.hd) for (let a = 0; a < 6; a++) { const r = a * 1.05 + c; S.crease(x - 0.3, y - 0.3, x + Math.cos(r) * 3.2, y + Math.sin(r) * 2.5, 'leaf', a % 2 ? 1 : -1.3); } // Blattrippen
      }
    }
  };

  /* ---------------- Direkt-Details (ohne eigene Outline) ---------------- */

  const DETAIL = {};

  DETAIL.crack = function (S, o) {
    const rnd = o.rnd;
    let x = rnd.range(4, 12), y = OY + rnd.range(2, 8);
    const dark = Palette.color('stone', 0), lite = Palette.color('stone', 5);
    for (let k = 0; k < 26; k++) {
      S.set(x, y, dark); S.set(x + 1, y + 1, lite, 0.6);
      x += rnd.range(0, 1.2); y += rnd.range(0.3, 1.1);
      if (rnd.chance(0.12)) { let bx = x, by = y; for (let j = 0; j < 6; j++) { S.set(bx, by, dark); bx -= 1; by += rnd.range(0, 1); } }
      if (y > OY + T - 2 || x > T - 2) break;
    }
  };

  DETAIL.rune = function (S, o) {
    const r = Palette.ramp('rune');
    const cx = 16, cy = OY + 16;
    for (let a = 0; a < 64; a++) {
      const t = (a / 64) * Math.PI * 2;
      S.set(cx + Math.cos(t) * 10, cy + Math.sin(t) * 10, r[3]);
      S.set(cx + Math.cos(t) * 11, cy + Math.sin(t) * 11, r[1], 0.6);
    }
    const glyphs = [[[0, -6], [0, 6]], [[-4, -3], [4, 3]], [[4, -3], [-4, 3]], [[-5, 0], [5, 0]]];
    const rnd = o.rnd;
    for (let g = 0; g < 3; g++) {
      const [[x0, y0], [x1, y1]] = glyphs[(o.variant + g) % glyphs.length];
      S.line(cx + x0, cy + y0, cx + x1, cy + y1, r[4]);
    }
    S.set(cx, cy, r[5]);
    S.speckle(cx - 10, cy - 10, 20, 20, 'rune', { seed: o.seed + rnd.int(0, 9), density: 0.03, indices: [2, 3], alpha: 0.6 });
  };

  /* ---------------- Aufbau ---------------- */

  /* ---------------- Aufbau ---------------- */

  const MASK_FORMS = Array.from({ length: 16 }, (_, m) => 'm' + m);
  const CONNECT_VARIANTS = 2;

  const Tileset = {
    data: null,
    byId: new Map(),
    // id -> { normal:[], face:[], top:[], m0..m15:[] }; jede Variante {base, over}
    images: new Map(),
    defaultFloor: 0,
    VARIANTS,
    MASK_FORMS,
    OVERHANG: OY,

    init(data) {
      data = data || Eboria.Data.tileset;
      if (!data || !Array.isArray(data.tiles)) throw new Error('Tileset-Daten fehlen (data/tileset.js).');
      this.data = data;
      this.byId.clear();
      for (const t of data.tiles) this.byId.set(t.id, t);
      this.defaultFloor = data.defaultFloor == null ? data.tiles[0].id : data.defaultFloor;
      if (typeof document !== 'undefined') {
        for (const t of data.tiles) this.images.set(t.id, this._build(t));
      }
      return this;
    },

    def(id) { return this.byId.get(id) || null; },
    isSolid(id) { const d = this.byId.get(id); return d ? !!d.solid : false; },
    isWall(id) { const d = this.byId.get(id); return d ? !!d.wall : false; },
    /** Verbindungsgruppe (data: connect) oder null. */
    connectGroup(id) { const d = this.byId.get(id); return d && d.connect ? d.connect : null; },
    list() { return this.data ? this.data.tiles.slice() : []; },
    categories() { return (this.data && this.data.categories) || []; },

    /** Formen, in denen ein Tile vorliegt (Zeilen im PNG-Raster). */
    formsOf(def) {
      if (def.wall) return ['face', 'top'];
      if (def.connect) return MASK_FORMS.slice();
      return ['normal'];
    },

    _renderVariant(def, variant, form) {
      const mask = form[0] === 'm' ? Number(form.slice(1)) : 0;
      const seed = def.id * 131 + variant * 17 + (form === 'top' ? 7 : 0);
      const S = new Surface(T, T + OY);
      const ctx = { rnd: Util.rng(seed), seed, variant, mask, p: def.params || {}, def };
      // Untergrund
      if (def.wall) {
        if (def.wallStyle === 'palisade') (form === 'top' ? GEN.palisadeTop : GEN.palisadeFace)(S, ctx);
        else (form === 'top' ? GEN.wallTop : GEN.wallFace)(S, ctx);
      } else if (GEN[def.gen]) {
        GEN[def.gen](S, ctx);
      } else {
        const baseDef = this.byId.get(def.base != null ? def.base : this.defaultFloor);
        if (baseDef && baseDef !== def && GEN[baseDef.gen]) {
          GEN[baseDef.gen](S, { rnd: Util.rng(baseDef.id * 131 + variant * 17), seed: baseDef.id * 131 + variant * 17, variant, mask: 0, p: baseDef.params || {}, def: baseDef });
        }
        if (OBJ[def.gen]) {
          const O = new Surface(T, T + OY);
          OBJ[def.gen](O, Object.assign({}, ctx, { ground: S }));
          if (def.outline !== false && def.gen !== 'grassTufts') O.outline({ factor: 0.3 });
          S.draw(O, 0, 0);
        } else if (DETAIL[def.gen]) {
          DETAIL[def.gen](S, ctx);
        } else {
          console.warn('[Tileset] Unbekannter Generator', def.gen, 'für Tile', def.id);
        }
      }
      const base = S.crop(0, OY, T, T).toCanvas();
      const overS = S.crop(0, 0, T, OY);
      return { base, over: overS.isEmpty() ? null : overS.toCanvas() };
    },

    _build(def) {
      const out = {};
      const n = def.connect ? CONNECT_VARIANTS : VARIANTS;
      for (const form of this.formsOf(def)) {
        out[form] = [];
        for (let v = 0; v < n; v++) out[form].push(this._renderVariant(def, v, form));
      }
      return out;
    },

    /**
     * Grafik für ein Tile an Position (tx,ty).
     * belowIsWall: liegt darunter eine Wand (bzw. Raumrand)? → Mauerkrone.
     * mask: Nachbarmaske verbindender Tiles (1=N, 2=O, 4=S, 8=W).
     */
    variantAt(id, tx, ty, belowIsWall, mask) {
      const set = this.images.get(id) || this.images.get(this.defaultFloor);
      if (!set) return null;
      const def = this.byId.get(id);
      let list;
      if (def && def.wall) list = belowIsWall ? set.top : set.face;
      else if (def && def.connect) list = set['m' + (mask || 0)] || set.m0;
      else list = set.normal;
      if (!list || !list.length) list = Object.values(set).find((l) => l && l.length);
      if (!list) return null;
      return list[Util.hash2(tx, ty, id) % list.length];
    },

    /** Vorschaubild 32×32 für die Editor-Palette. */
    thumbnail(id) {
      const def = this.byId.get(id);
      const v = this.variantAt(id, 0, 0, false, def && def.connect ? (def.thumbMask || 0) : null);
      if (!v) return null;
      if (!v.over) return v.base;
      const cv = document.createElement('canvas');
      cv.width = T; cv.height = T;
      const ctx = cv.getContext('2d');
      ctx.drawImage(v.base, 0, 0);
      ctx.drawImage(v.over, 0, 0, T, OY, 0, 0, T, OY); // Überhang angedeutet
      return cv;
    },

    /**
     * Tile-Grafiken aus einem PNG-Raster übernehmen (assets/tiles/*.png).
     * Zellen 32×48: oben 16 px Überhang, darunter die Kachel. Spalten = Varianten
     * (Anzahl = Bildbreite / 32), Zeilen = Formen: ['normal'], ['face','top']
     * bei Wänden oder ['m0' … 'm15'] bei verbindenden Tiles (Nachbarmaske).
     */
    setImageSheet(id, img, forms) {
      forms = forms && forms.length ? forms : ['normal'];
      const cellH = T + OY;
      const cols = Math.max(1, Math.floor(img.width / T));
      const set = {};
      forms.forEach((form, row) => {
        const y0 = row * cellH;
        if (y0 + cellH > img.height) return;
        set[form] = [];
        for (let c = 0; c < cols; c++) {
          set[form].push({
            over: SpriteEngine.canvasFromImage(img, c * T, y0, T, OY),
            base: SpriteEngine.canvasFromImage(img, c * T, y0 + OY, T, T),
          });
        }
      });
      const any = Object.values(set).find((l) => l.length);
      if (!any) return false;
      const def = this.byId.get(id);
      const need = def ? this.formsOf(def) : forms;
      for (const k of need) if (!set[k] || !set[k].length) set[k] = any;
      this.images.set(id, set);
      return true;
    },

    /** PNG-Overrides (def.image) laden; ersetzt alle Varianten und Formen des Tiles. */
    async applyOverrides() {
      if (!this.data) return;
      const jobs = this.data.tiles.filter((t) => t.image).map(async (t) => {
        const img = await SpriteEngine.loadImage(t.image);
        if (!img) return;
        const over = img.height > T ? SpriteEngine.canvasFromImage(img, 0, 0, T, img.height - T) : null;
        const base = SpriteEngine.canvasFromImage(img, 0, img.height - T, T, T);
        const v = { base, over };
        const set = {};
        for (const k of ['normal', 'face', 'top', ...this.formsOf(t)]) set[k] = [v];
        this.images.set(t.id, set);
      });
      await Promise.all(jobs);
    },
  };

  Eboria.Shared.Tileset = Tileset;
})();

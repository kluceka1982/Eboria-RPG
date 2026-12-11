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

  const M = () => Eboria.Shared.PixelMotifs;
  const col = (r, i) => Palette.color(r, i);
  const rampLen = (r) => Palette.ramp(r).length;

  function shadowBlob(S, cx, cy, rx, ry, alpha) {
    S.fillEllipse(cx, cy, rx, ry, 'soot', { index: 0, alpha: alpha == null ? 0.5 : alpha, onlyOpaque: true });
  }

  /** Kachelbare Zeichenfläche T×T (Wiederholung über die Ränder), dann in die Kachel kopieren. */
  function tiled(S, fn) {
    const F = new Surface(T, T);
    const wrap = (cb) => { for (const dy of [-T, 0, T]) for (const dx of [-T, 0, T]) cb(dx, dy); };
    fn(F, wrap);
    S.draw(F, 0, OY);
  }

  /** Rechteck mit leicht verschobenen Ecken (behauener Quader). */
  function hewn(x0, y0, x1, y1, rnd, j) {
    const J = j == null ? 0.6 : j, r = () => (rnd() - 0.5) * 2 * J;
    return [[x0 + r(), y0 + r()], [x1 + r(), y0 + r()], [x1 + r(), y1 + r()], [x0 + r(), y1 + r()]];
  }

  /** Behauener Stein mit Gesicht in Rampenstufe `face` (± Unebenheit). */
  function block(S, pts, ramp, face, seed, o) {
    M().stoneBlock(S, pts, ramp, Object.assign({ face, bevel: 1.2, seed, rough: 0.5 }, o));
  }

  /** Grashalm-Büschel innerhalb der Kachel. */
  function tufts(S, ramp, seed, count, y0, h, size) {
    const rnd = Util.rng(seed * 31 + 7);
    for (let k = 0; k < count; k++) M().grassTuft(S, rnd.range(2, T - 2), y0 + rnd.range(3, h - 0.5), (size || 2.6) * rnd.range(0.7, 1.2), ramp, seed + k);
  }

  /* ---------------- Boden-Generatoren ---------------- */

  const GEN = {};

  /** Ruinenboden: unregelmäßige Steinplatten mit Mörtelfugen, Rissen, Moos */
  GEN.flagstone = function (S, o) {
    const ramp = o.p.ramp || 'stone', rnd = o.rnd;
    S.noiseFill(0, OY, T, T, ramp, { seed: 11, tile: T, scale: 8, base: 1, spread: 0.6, grainSeed: o.seed, grain: 0.6, max: 2 });
    const splitY = rnd.int(13, 19);
    for (const [ry, rh] of [[0, splitY], [splitY, T - splitY]]) {
      const cut = rnd.int(10, 22);
      const cols = rnd.chance(0.25) ? [[0, T]] : [[0, cut], [cut, T - cut]];
      for (const [rx, rw] of cols) {
        const pts = hewn(rx + 1, OY + ry + 1, rx + rw - 0.6, OY + ry + rh - 0.6, rnd, 0.45);
        block(S, pts, ramp, rnd.int(3, 4) + rnd.range(-0.2, 0.2), o.seed + rx + ry, { tex: 'chipped', bevel: 1.1 });
        if (rnd.chance(0.5)) M().chips(S, pts, ramp, o.seed + rx * 3 + ry, 2);
        if (rnd.chance(0.35)) M().crackLine(S, rx + rw * rnd.range(0.2, 0.6), OY + ry + 1.5, Math.min(rh, rw) * 0.7, rnd.range(0.6, 2.2), ramp, o.seed + rx + ry * 7, true);
      }
    }
    if (o.p.moss) {
      S.speckle(0, OY, T, T, o.p.moss, { seed: o.seed + 5, density: 0.04, indices: [2, 3, 4] });
      if (S.hd && rnd.chance(0.5)) tufts(S, 'grass', o.seed, 2, OY, T, 2);
    }
  };

  /** Erd-/Moos-/Wiesenboden: kachelbares Rauschen, Halme, Steinchen, Laub */
  GEN.soil = function (S, o) {
    const p = o.p, rnd = o.rnd;
    S.noiseFill(0, OY, T, T, p.ramp, { seed: p.noiseSeed || 3, tile: T, scale: 8, base: p.base == null ? 3 : p.base, spread: p.spread == null ? 2 : p.spread, grainSeed: o.seed, grain: 0.7 });
    // dunkle Mulden und helle Kuppen in Clustern
    S.noiseFill(0, OY, T, T, p.ramp, { seed: (p.noiseSeed || 3) + 40, tile: T, scale: 4, base: (p.base == null ? 3 : p.base) - 1, spread: 0.6, grain: 0, onlyOpaque: true, alpha: 0.35 });
    if (p.pebbles) {
      const n = rnd.int(2, 5);
      for (let k = 0; k < n; k++) {
        const x = rnd.range(3, T - 3), y = OY + rnd.range(3, T - 3), r = rnd.range(1, 2.2);
        shadowBlob(S, x + 0.6, y + 0.7, r, r * 0.7, 0.45);
        block(S, M().shardPoly(x, y, r, r * 0.75, o.seed + k, 6, 0.25), p.pebbles, 4, o.seed + k, { bevel: 0.7 });
      }
      if (S.hd) for (let k = 0; k < 3; k++) M().crackLine(S, rnd.range(4, 26), OY + rnd.range(4, 26), rnd.range(3, 6), rnd.range(0, 6.3), p.ramp, o.seed + k * 11);
    }
    if (p.leaves) {
      // Laub und Kleeblätter in kleinen Gruppen
      for (let k = 0; k < 4; k++) {
        const x = rnd.range(3, T - 3), y = OY + rnd.range(3, T - 3);
        for (let j = 0; j < 3; j++) S.fillEllipse(x + rnd.range(-1.5, 1.5), y + rnd.range(-1, 1), 0.9, 0.7, p.leaves, { index: rnd.int(2, 5), rim: false });
      }
      tufts(S, p.ramp, o.seed, p.ramp === 'grass' ? (S.hd ? 9 : 4) : (S.hd ? 4 : 2), OY, T, p.ramp === 'grass' ? 3.2 : 2.4);
    }
  };

  /** Verliesboden: 2×2 gefaste Quader, teils gesprungen, mit Schmutz in den Fugen */
  GEN.dungeonFloor = function (S, o) {
    const ramp = o.p.ramp || 'dungeon', rnd = o.rnd;
    S.fillRect(0, OY, T, T, ramp, { index: 0.6 });
    for (let gy = 0; gy < 2; gy++) {
      for (let gx = 0; gx < 2; gx++) {
        const x = gx * 16, y = OY + gy * 16;
        const face = rnd.int(2, 3) + rnd.range(0, 0.4);
        if (rnd.chance(0.2)) {
          // gesprungene Platte: zwei Scherben
          const cut = rnd.range(5, 11);
          block(S, [[x + 1, y + 1], [x + 15.4, y + 1], [x + 15.4, y + cut - 0.4], [x + 1, y + cut + 2]], ramp, face, o.seed + gx + gy * 2, { bevel: 1 });
          block(S, [[x + 1, y + cut + 2.8], [x + 15.4, y + cut + 0.4], [x + 15.4, y + 15.4], [x + 1, y + 15.4]], ramp, face - 0.5, o.seed + gx + gy * 2 + 9, { bevel: 1 });
        } else {
          const pts = hewn(x + 1, y + 1, x + 15.4, y + 15.4, rnd, 0.3);
          block(S, pts, ramp, face, o.seed + gx + gy * 2, { bevel: 1.2, tex: 'chipped' });
          if (rnd.chance(0.4)) M().chips(S, pts, ramp, o.seed + gx * 5 + gy, 2);
        }
      }
    }
    S.speckle(0, OY, T, T, 'bog', { seed: o.seed + 4, density: 0.02, indices: [1, 2], alpha: 0.6 });
    if (rnd.chance(0.3)) M().crackLine(S, rnd.range(3, 20), OY + rnd.range(3, 12), 12, rnd.range(0.5, 1.5), ramp, o.seed + 3, true);
  };

  /** Schwarzes Wasser: Rauschen in Bändern, Lichtkräusel, schwimmendes Laub */
  GEN.water = function (S, o) {
    const ramp = o.p.ramp || 'water', rnd = o.rnd;
    S.noiseFill(0, OY, T, T, ramp, { seed: 31, tile: T, scale: 8, base: 2, spread: 1, grainSeed: o.seed, grain: 0.2 });
    const hi = Palette.ramp(ramp);
    for (let k = 0; k < 5; k++) {
      const x = rnd.int(1, T - 8), y = OY + rnd.int(2, T - 3), len = rnd.int(3, 7);
      for (let i = 0; i < len; i++) S.set(x + i, y, hi[i === 0 || i === len - 1 ? 4 : 5], 0.8);
      if (S.hd) for (let i = 1; i < len - 1; i++) S.dot(x + i, y + 1, hi[1], 0.6);
    }
    if (rnd.chance(0.4)) S.fillEllipse(rnd.range(6, 26), OY + rnd.range(6, 26), 1.4, 0.9, 'bog', { index: 3, rim: false });
    S.speckle(0, OY, T, T, ramp, { seed: o.seed + 3, density: 0.01, indices: [6] });
  };

  /** Mauerfront: Kappsteine, behauene Quader in versetzten Reihen, Moos-Tropfen, dunkler Fuß */
  GEN.wallFace = function (S, o) {
    const ramp = o.p.ramp || 'stone', rnd = o.rnd;
    const regular = !!o.p.regular;
    S.fillRect(0, OY, T, T, ramp, { index: 0.6 });
    // Kappsteine (Oberseite, im Licht)
    let x = -rnd.int(0, 6);
    while (x < T) {
      const w = rnd.int(7, 11);
      block(S, hewn(x + 0.5, OY + 0.4, x + w - 0.5, OY + 5, rnd, 0.3), ramp, 5.2, o.seed + x, { bevel: 1, tilt: [0, -0.25] });
      x += w;
    }
    S.fillRect(0, OY + 5.4, T, 1, ramp, { index: 0 });
    // Quaderreihen, unten dunkler
    [6.5, 14.2, 21.9].forEach((ry, r) => {
      let x = regular ? (r % 2 ? -8 : 0) : -rnd.int(0, 9);
      while (x < T) {
        const w = regular ? 16 : rnd.int(9, 15);
        const face = rnd.int(3, 4) - (r === 2 ? 0.8 : 0) + rnd.range(-0.2, 0.2);
        const pts = hewn(x + 0.7, OY + ry + 0.6, x + w - 0.3, OY + ry + 7.3, rnd, regular ? 0.2 : 0.5);
        block(S, pts, ramp, face, o.seed + x + r * 31, { tex: 'chipped', bevel: 1 });
        if (rnd.chance(0.3)) M().chips(S, pts, ramp, o.seed + x * 7 + r, 2);
        x += w;
      }
    });
    // ausgebrochener Stein
    if (rnd.chance(0.3)) {
      const bx = rnd.int(4, T - 9), by = OY + rnd.pick([8, 16, 24]);
      S.fillPoly(M().shardPoly(bx + 2.5, by + 2, 3, 2.2, o.seed + 1, 6, 0.4), ramp, { index: 0 });
    }
    // Eisenring mit Kette (Verlies)
    if (regular && o.variant === 1) {
      S.fillEllipse(16, OY + 12, 2.2, 2.2, 'steelDark', { index: 4 });
      S.fillEllipse(16, OY + 12, 1.2, 1.2, ramp, { index: 1 });
      M().chain(S, 16, OY + 14.2, 17, OY + 25, 'steelDark', 0.5);
      M().rustPatch(S, 13, OY + 10, 6, 15, o.seed, 0.25);
    }
    // Fuß mit Umgebungsverdeckung
    S.fillRect(0, OY + 29.6, T, 2.4, ramp, { index: 0 });
    for (let xx = 0; xx < T; xx += S.hd ? 0.5 : 1) S.tint(xx, OY + 29, ramp, -1);
    // Moos-Tropfen vom Kappstein
    if (o.p.moss) {
      const n = rnd.int(1, 3);
      for (let k = 0; k < n; k++) M().drip(S, rnd.range(2, T - 2), OY + 4.5, rnd.range(3, 11), o.p.moss, { index: 4 });
      S.speckle(0, OY, T, 6, o.p.moss, { seed: o.seed + 8, density: 0.12, indices: [3, 4, 5], onlyOpaque: true });
    }
  };

  /** Mauerkrone (Wand setzt sich nach unten fort): dunkler Bruchstein von oben */
  GEN.wallTop = function (S, o) {
    const ramp = o.p.ramp || 'stone', rnd = o.rnd;
    S.noiseFill(0, OY, T, T, ramp, { seed: 51, tile: T, scale: 8, base: 1, spread: 1, grainSeed: o.seed, grain: 0.6, max: 2 });
    const n = rnd.int(4, 6);
    for (let k = 0; k < n; k++) {
      const x = rnd.range(4, T - 4), y = OY + rnd.range(4, T - 4), r = rnd.range(2.5, 4.5);
      block(S, M().shardPoly(x, y, r, r * 0.8, o.seed + k, 6, 0.3), ramp, 1.8, o.seed + k, { bevel: 1, max: 3.4 });
    }
    if (o.p.moss) S.speckle(0, OY, T, T, o.p.moss, { seed: o.seed + 1, density: 0.06, indices: [1, 2, 3] });
  };

  /* ---------------- Dorf: Böden ---------------- */

  /** Kopfsteinpflaster: gefaste Bruchsteine in versetzten Reihen, dunkle Erdfugen */
  GEN.cobble = function (S, o) {
    const ramp = o.p.ramp || 'stone', rnd = o.rnd;
    tiled(S, (F, wrap) => {
      F.noiseFill(0, 0, T, T, 'dirt', { seed: 61, tile: T, scale: 8, base: 1.6, spread: 0.6, grainSeed: o.seed, grain: 0.5, max: 2.5 });
      const rows = 5, rh = T / rows;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * 4 + rnd.int(-1, 1);
        for (let c = 0; c < 4; c++) {
          const x = c * 8 + off + rnd.range(-0.6, 0.6), y = r * rh + rh / 2 + rnd.range(-0.4, 0.4);
          const pts0 = M().shardPoly(0, 0, rnd.range(3.7, 4.1), rnd.range(2.8, 3.1), o.seed * 7 + r * 4 + c, 7, 0.14);
          const face = rnd.int(3, 4) + rnd.range(-0.3, 0.3), sd = o.seed + r * 4 + c;
          wrap((dx, dy) => block(F, pts0.map(([px, py]) => [px + x + dx, py + y + dy]), ramp, face, sd, { bevel: 1.1, rough: 0.3 }));
        }
      }
      if (o.p.moss) F.speckle(0, 0, T, T, o.p.moss, { seed: o.seed + 3, density: 0.035, indices: [2, 3, 4] });
    });
  };

  /** Holzdielen: Bretter mit Fugen, Maserung, Astlöchern, Nägeln */
  GEN.planks = function (S, o) {
    const ramp = o.p.ramp || 'wood', rnd = o.rnd;
    tiled(S, (F) => {
      for (let r = 0; r < 4; r++) {
        const y = r * 8;
        F.fillRect(0, y, T, 8, ramp, { index: rnd.int(3, 4), tex: true, grain: 'h', texSeed: o.seed + r * 13 });
        F.fillRect(0, y, T, 1, ramp, { index: 0.5 });
        if (F.hd) F.tintRect(0, y + 1, T, 0.5, ramp, 1.2);
        // Stoß, Nägel, Astloch
        const jx = (r % 2 ? 20 : 6) + rnd.int(-2, 2);
        F.fillRect(jx, y + 1, 1, 7, ramp, { index: 0.8 });
        for (const nx of [jx - 2, jx + 2.5]) M().rivet(F, nx, y + 4, 'iron', 0.45);
        if (rnd.chance(0.4)) { const kx = rnd.range(4, 28), ky = y + rnd.range(3, 6); F.fillEllipse(kx, ky, 1.3, 0.8, ramp, { index: 1 }); if (F.hd) F.dot(kx - 0.5, ky - 0.5, col(ramp, 5)); }
      }
    });
  };

  /** Acker: Furchen mit hellem Kamm und dunkler Rinne, Erdklumpen */
  GEN.furrows = function (S, o) {
    const ramp = o.p.ramp || 'dirt', rnd = o.rnd;
    tiled(S, (F) => {
      F.noiseFill(0, 0, T, T, ramp, { seed: 81, tile: T, scale: 8, base: 3, spread: 1, grainSeed: o.seed, grain: 0.7 });
      for (let y = 0; y < T; y += 8) {
        F.fillRect(0, y + 1, T, 2, ramp, { index: 4.6, tex: false, onlyOpaque: true, alpha: 0.85 });
        F.fillRect(0, y + 5, T, 2, ramp, { index: 1.4, onlyOpaque: true, alpha: 0.85 });
        for (let k = 0; k < 3; k++) { const x = rnd.range(1, 31); F.fillEllipse(x, y + 2, 1.1, 0.8, ramp, { bias: 1 }); }
      }
      F.speckle(0, 0, T, T, 'stone', { seed: o.seed + 5, density: 0.015, indices: [3, 4] });
    });
  };

  /* ---------------- Dorf: Palisade, Dächer, Hauswände ---------------- */

  /** Palisade (Front): angespitzte, gekerbte Stämme mit Seilband */
  GEN.palisadeFace = function (S, o) {
    const rnd = o.rnd;
    S.fillRect(0, OY, T, T, 'bark', { index: 0 });
    const logs = 5, lw = T / logs;
    for (let k = 0; k < logs; k++) {
      const x = k * lw, top = OY - rnd.int(3, 6);
      S.fillRect(x + 0.4, top + 3, lw - 0.6, OY + T - top - 3, 'bark', { shade: 'cylV', contrast: 1.2, bias: rnd.range(-0.3, 0.6), tex: true });
      S.fillPoly([[x + 0.4, top + 4], [x + lw / 2 + rnd.range(-0.6, 0.6), top - 1.4], [x + lw - 0.2, top + 4]], 'wood', { bias: 1, contour: true });
      if (S.hd) S.crease(x + lw / 2, top - 0.6, x + lw / 2 + 0.3, top + 3, 'wood', -1.4);
      for (let j = 0; j < 2; j++) { const ky = OY + rnd.int(12, 26); S.fillEllipse(x + lw / 2 + rnd.range(-1, 1), ky, 1, 0.6, 'bark', { index: 0 }); }
    }
    M().rope(S, 0, OY + 9.5, T, OY + 9.5, 'straw', 1);
    S.fillRect(0, OY + 29, T, 3, 'bark', { index: 0 });
    S.speckle(0, OY + 18, T, 12, 'moss', { seed: o.seed, density: 0.06, indices: [2, 3, 4], onlyOpaque: true });
  };

  /** Palisade (Krone): Stammenden von oben mit Jahresringen */
  GEN.palisadeTop = function (S, o) {
    S.fillRect(0, OY, T, T, 'bark', { index: 0 });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = c * 8 + 4 + (r % 2 ? 2 : -1), y = OY + r * 8 + 4;
        S.fillEllipse(x, y, 3.6, 3.4, 'bark', { contrast: 1.2, tex: true });
        S.fillEllipse(x - 0.3, y - 0.4, 2.4, 2.2, 'wood', { index: 4 + (o.rnd.chance(0.5) ? 1 : 0) });
        S.fillEllipse(x - 0.3, y - 0.4, 1.4, 1.3, 'wood', { index: 3 });
        S.set(x - 0.3, y - 0.4, col('wood', 2));
      }
    }
  };

  /**
   * Gemeinsames Raster für Dachdeckungen: Reihen (Höhe rh) mit halb versetzten
   * Stücken (Breite w), deren gerundeter Unterrand `tail` die nächste Reihe
   * überlappt. Liefert je Pixel { r, c, u, v } (u quer 0–1, v längs; v > 1 =
   * Schwanz über der Reihe darunter) – passend über Kachelgrenzen, da 32 durch
   * rh und w teilbar ist.
   */
  function roofCell(x, ly, rh, w, tail) {
    const at = (r, vv) => {
      const xs = x + (((r % 2) + 2) % 2) * w * 0.5, c = Math.floor(xs / w), u = xs / w - c;
      return { r, c, u, v: vv };
    };
    const r = Math.floor(ly / rh), v = ly / rh - r;
    const up = at(r - 1, v + 1);                       // Schwanz der Reihe darüber?
    if (v < tail(up.u)) return up;
    return at(r, v);
  }

  /**
   * Dach (verbindend). Maske: 1=N 2=O 4=S 8=W gleiche Dachgruppe.
   * Ohne Nachbar oben → First, unten → Traufe mit Schatten, links/rechts → Ortgang.
   * style: 'thatch' (Strohbündel) oder 'shingle' (Ziegel/Schiefer, eigene Rampe);
   * shape bei 'shingle': 'round' (Biberschwanz, Standard) oder 'scale' (Fischschuppe).
   */
  GEN.roof = function (S, o) {
    const p = o.p, ramp = p.ramp || 'straw', m = o.mask || 0;
    const N = m & 1, E = m & 2, Sd = m & 4, W = m & 8;
    const n = rampLen(ramp);
    const VN = Eboria.Shared.PixelPainter.valueNoise;
    const H = (a, b, k) => VN(a * 1.37 + 0.5, b * 1.91 + 0.5, k);  // fester Zufall je Stück (gleich in allen Varianten)
    const thatch = p.style === 'thatch';

    if (thatch) {
      // Strohbündel: gewölbte Kissen mit Halmstreifen, runder Unterrand, Schatten darunter
      const rh = 8, w = 6.4, tail = (u) => 0.22 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
      S.fillFn(0, OY, T, OY + T, (x, y) => {
        const ly = y - OY, q = roofCell(x, ly, rh, w, tail);
        const edge = tail(q.u);
        const seed = H(q.c, q.r, 401);
        // Halme: schräge Streifen, die nach unten auslaufen
        const sx = x * 2.4 + q.v * 1.6 + seed * 9;
        const strand = (H(Math.floor(sx), q.r, 402) - 0.5) * 1.8 + (Math.floor(sx) % 3 === 0 ? -0.6 : 0);
        let idx = 4.6 - q.v * 2.6 + (0.5 - q.u) * 1.1 + strand + (seed - 0.5) * 0.8;
        if (q.v > 1 + edge - 0.12) idx -= 1.6;                                    // dunkler Rand des Kissens
        else if (q.v < 0.14 && q.r >= 0) idx = Math.min(idx, 1.4 + strand * 0.3); // Schatten unter der Reihe darüber
        return idx;
      }, ramp, { max: n - 1.4 });
      // abstehende Halme am Unterrand mancher Bündel, Moospolster
      const hr = Util.rng(o.seed + 11);
      for (let k = 0; k < (S.hd ? 14 : 5); k++) {
        const r = hr.int(0, 3), x = hr.range(0, T), y = OY + (r + 1) * 8 + hr.range(-0.4, 1);
        S.hair(x, y - 1.2, x + hr.range(-0.8, 0.8), y + hr.range(0.6, 1.8), col(ramp, hr.int(4, 6)));
      }
      // Moospolster: wenige weiche Flecken, bevorzugt am feuchten Unterrand der Bündel
      S.fillFn(0, OY, T, OY + T, (x, y) => {
        const ly = y - OY, v = (ly % 8) / 8;
        const k = VN(x * 0.16, ly * 0.2, 409 + o.variant) + v * 0.1 + (VN(x * 0.9, ly * 0.9, 410) - 0.5) * 0.25;
        return k > 0.92 ? 2.2 + (k - 0.92) * 14 : null;
      }, 'moss', { onlyOpaque: true });
    } else {
      // Ziegel (Biberschwanz) oder Schiefer (Fischschuppe), je Stück eigene Tönung
      const scale = p.shape === 'scale';
      const rh = scale ? 4 : 6.4, w = scale ? T / 6 : 6.4;
      const tail = scale ? (u) => 0.55 * (1 - Math.abs(2 * u - 1) ** 1.6) : (u) => 0.4 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
      S.fillFn(0, OY, T, OY + T, (x, y) => {
        const ly = y - OY, q = roofCell(x, ly, rh, w, tail);
        const tone = H(q.c, q.r, scale ? 421 : 431), edge = tail(q.u);
        if (q.u < 0.07 || q.u > 0.95) return 0.8;                                 // Fuge zwischen den Stücken
        let idx = (scale ? 3.2 : 3.4) + (tone - 0.5) * (scale ? 2.2 : 1.5) + (0.5 - q.u) * (scale ? 1.2 : 1.6);
        idx -= q.v * 0.6;
        if (q.v > 1 + edge - (scale ? 0.16 : 0.1)) idx = Math.max(0.8, idx - 2);  // Unterkante (Schattenseite)
        else if (q.v < 0.16) idx = 1;                                             // Schatten unter der Reihe darüber
        else if (q.v < 0.3) idx -= 0.7;
        if (q.u > 0.1 && q.u < (scale ? 0.24 : 0.22) && q.v > 0.3 && q.v < 1) idx += 0.9;  // Lichtkante links
        return idx;
      }, ramp, { max: n - 1.4 });
      // vereinzelt gesprungene oder fehlende Stücke, Moos in den Fugen
      const hr = Util.rng(o.seed + 7);
      if (hr.chance(0.45)) {
        const x = hr.range(4, T - 4), y = OY + hr.range(6, T - 6);
        M().crackLine(S, x, y, scale ? 3 : 4, hr.range(1, 2.2), ramp, o.seed + 3);
      }
      if (hr.chance(0.25)) {
        const x = hr.range(5, T - 6), y = OY + hr.range(5, T - 8);
        S.fillPoly(M().shardPoly(x, y, 2, 1.4, o.seed + 5, 5, 0.3), ramp, { index: 0 });
        S.fillRect(x - 1.2, y - 0.3, 2.4, 0.6, 'wood', { index: 2 });                // Lattung darunter
      }
      // Moos nur in wenigen Polstern entlang der Fugen
      S.fillFn(0, OY, T, OY + T, (x, y) => {
        const q = roofCell(x, y - OY, rh, w, tail);
        const k = VN(x * 0.18, (y - OY) * 0.18, 439 + o.variant) + (q.v < 0.35 || q.u < 0.15 || q.u > 0.85 ? 0.1 : -0.1);
        return k > 0.9 ? 2 + (k - 0.9) * 14 : null;
      }, 'moss', { onlyOpaque: true });
    }

    // First: Wulst aus Stroh mit Bindehölzern bzw. Firstziegel als Halbrohre
    if (!N) {
      if (thatch) {
        S.fillRect(0, OY, T, 5, ramp, { shade: 'cylH', contrast: 1.1, tex: true, grain: 'h', bias: -0.6 });
        for (let x = 2; x < T; x += 8) {
          S.fillPoly([[x, OY + 0.4], [x + 1, OY + 0.4], [x + 3.4, OY + 4.6], [x + 2.4, OY + 4.6]], p.ridge || 'wood', { index: 2.5 });
          S.fillPoly([[x + 3.4, OY + 0.4], [x + 2.4, OY + 0.4], [x, OY + 4.6], [x + 1, OY + 4.6]], p.ridge || 'wood', { index: 3.5 });
        }
        S.fillRect(0, OY + 5, T, 1, ramp, { index: 0.5 });
      } else {
        const rr = p.ridge || ramp;
        for (let x = 0; x < T; x += 6.4) {
          S.fillRect(x, OY, 6.4, 4.2, rr, { shade: 'cylH', contrast: 1.25 });
          S.fillRect(x + 5.8, OY + 0.4, 0.6, 3.4, rr, { index: 1 });
        }
        S.fillRect(0, OY + 4.2, T, 1, ramp, { index: 0 });
      }
    }
    // Traufe: Schnittkante (Stroh: Halmenden) und Schlagschatten
    if (!Sd) {
      if (thatch) {
        S.fillFn(0, OY + T - 4.5, T, OY + T - 1.6, (x) => 3.4 + (((Math.floor(x * 2.4) * 7) % 5) - 2) * 0.45, ramp, {});
        S.fillRect(0, OY + T - 4.5, T, 0.6, ramp, { index: 1.6 });
      }
      S.fillRect(0, OY + T - 1.6, T, 1.6, ramp, { index: 0 });
    }
    // Ortgang: Windbretter mit Holznägeln (Stroh: gerundete Kante)
    const verge = (x0, bias) => {
      if (thatch) S.fillRect(x0, OY, 3, T, ramp, { shade: 'cylV', bias: bias - 0.6, tex: true, grain: 'v' });
      else {
        S.fillRect(x0, OY, 2.6, T, 'wood', { shade: 'cylV', bias, tex: true, grain: 'v' });
        for (let y = OY + 4; y < OY + T; y += 8) M().rivet(S, x0 + 1.3, y, 'iron', 0.4);
      }
    };
    if (!W) verge(0, 0);
    if (!E) verge(T - (thatch ? 3 : 2.6), -1);
  };

  /**
   * Fachwerkwand (verbindend in der Gruppe „house“). Rissiger Putz, Balken mit
   * Holznägeln, Bruchsteinsockel; Eckpfosten dort, wo die Wand links/rechts endet.
   * p.opening: 'window' (Bleiglasfenster mit Kerzenlicht) oder 'door' (Holztür).
   */
  GEN.timberWall = function (S, o) {
    const m = o.mask || 0;
    // Hauswände sind zwei Tile-Reihen hoch (~64 px, passend zu ~48 px großen Figuren):
    // Liegt ein Hausteil darunter, ist dies die obere Hälfte, sonst die untere.
    if (m & 4) return timberUpper(S, o);
    if (m & 1) return timberLower(S, o);
    return timberSingle(S, o);
  };

  const TW = {
    plaster(S, o, y0, h) {
      S.noiseFill(0, OY + y0, T, h, 'plaster', { seed: 101, tile: T, scale: 8, base: 4, spread: 1, grainSeed: o.seed, grain: 0.6 });
    },
    beam(S, y, h, o2) { S.fillRect(0, OY + y, T, h, 'wood', Object.assign({ shade: 'cylH', tex: true, grain: 'h', contour: true }, o2)); },
    posts(S, m, y, h) {
      if (!(m & 8)) S.fillRect(0, OY + y, 4, h, 'wood', { shade: 'cylV', tex: true, grain: 'v', contour: true });
      if (!(m & 2)) S.fillRect(T - 4, OY + y, 4, h, 'wood', { shade: 'cylV', bias: -1, tex: true, grain: 'v', contour: true });
    },
    strut(S, o, y0, y1) {
      if (o.variant % 2 === 0) {
        const a = [5, OY + y0], b = [T - 5, OY + y1];
        S.fillPoly([[a[0] - 1.8, a[1]], [a[0] + 1.8, a[1]], [b[0] + 1.8, b[1]], [b[0] - 1.8, b[1]]], 'wood', { index: 3, tex: true, contour: true });
        M().rivet(S, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 'wood', 0.5);
      } else {
        S.fillRect(14, OY + y0, 4, y1 - y0, 'wood', { shade: 'cylV', tex: true, grain: 'v', contour: true });
        M().rivet(S, 16, OY + y0 + 2, 'wood', 0.5);
      }
    },
    socle(S, o, rnd) {
      S.fillRect(0, OY + 25, T, 7, 'stone', { index: 1 });
      for (let x = rnd.int(-3, 0); x < T; x += 8) block(S, hewn(x + 0.6, OY + 25.6, x + 7.6, OY + 31.6, rnd, 0.4), 'stone', rnd.int(3, 4), o.seed + x, { bevel: 1 });
    },
    // Tür: 20 px breit (x 6–26), über beide Hälften ~54 px hoch.
    door(S, o, y0, y1, part) {
      const x = 6, w = 20;
      S.fillRect(x - 2, OY + y0 - (part === 'upper' ? 2 : 0), w + 4, y1 - y0 + (part === 'upper' ? 2 : 0), 'wood', { index: 1 });   // Laibung
      S.fillRect(x, OY + y0, w, y1 - y0, 'wood', { shade: 'cylV', bias: -1, tex: true, grain: 'v' });
      for (let k = 1; k < 4; k++) S.fillRect(x + k * 5, OY + y0, 0.6, y1 - y0, 'wood', { index: 0.6 });
      const band = (hy) => { S.fillRect(x, OY + hy, 13, 2, 'steelDark', { shade: 'cylH', contour: true }); for (const rx of [2, 6.5, 11]) M().rivet(S, x + rx, OY + hy + 1, 'iron', 0.45); };
      if (part === 'upper') {
        S.fillRect(x - 3, OY + y0 - 3, w + 6, 3, 'wood', { shade: 'cylH', bias: 1, tex: true, grain: 'h', contour: true });    // Sturz
        band(y0 + 7);
      } else {
        band(y1 - 9);
        S.fillEllipse(x + 16, OY + y0 + 6, 1.8, 1.8, 'steelDark', { index: 4 }); S.fillEllipse(x + 16, OY + y0 + 6, 0.9, 0.9, 'wood', { index: 1 }); // Türring
        block(S, [[x - 3, OY + T - 2], [x + w + 3, OY + T - 2], [x + w + 3, OY + T], [x - 3, OY + T]], 'stone', 4, o.seed, { bevel: 0.7 }); // Schwelle
      }
    },
    window(S, x, y, gw, gh) {
      S.fillRect(x - 2, y - 2, gw + 4, gh + 4, 'wood', { shade: 'bevel', index: 3, contour: true });       // Rahmen
      S.fillRect(x, y, gw, gh, 'candle', { shade: 'grad', top: 4, bottom: 2 });                            // warmes Licht
      const inside = (X, Y) => X >= x * S.d && X < (x + gw) * S.d && Y >= y * S.d && Y < (y + gh) * S.d;
      for (let k = -gh; k < gw; k += 3.5) {                                                                  // Bleiglas: Rautengitter
        S.hair(x + k, y, x + k + gh, y + gh, (X, Y) => { if (inside(X, Y)) S[S.hd ? '_px' : 'set'](X, Y, col('steelDark', 2)); });
        S.hair(x + k + gh, y, x + k, y + gh, (X, Y) => { if (inside(X, Y)) S[S.hd ? '_px' : 'set'](X, Y, col('steelDark', 2)); });
      }
      const mx = x + Math.floor(gw / 2) - 1;
      S.fillRect(mx, y, 2, gh, 'wood', { index: 2 });                                                        // Sprosse
      S.fillRect(x, y + Math.floor(gh / 2), gw, 1.5, 'wood', { index: 2 });                                 // Kämpfer
      S.set(x + 2, y + 2, col('candle', 5)); S.set(mx + 4, y + 2, col('candle', 5));
      S.fillRect(x - 3, y + gh + 1, gw + 6, 2, 'wood', { shade: 'cylH', bias: 1, contour: true });          // Fensterbank
    },
  };

  /** Obere Wandhälfte: Rähm unter der Traufe, Fenster auf Augenhöhe, Brustriegel. */
  function timberUpper(S, o) {
    const p = o.p, rnd = o.rnd, m = o.mask || 0;
    TW.plaster(S, o, 0, T);
    if (rnd.chance(0.5)) M().crackLine(S, rnd.range(6, 26), OY + 8, 8, rnd.range(1.2, 2), 'plaster', o.seed + 2, true);
    S.fillRect(0, OY, T, 3, 'wood', { index: 1 });                                       // Schatten der Traufe
    S.fillRect(0, OY + 3, T, 2, 'wood', { shade: 'cylH', bias: -1, tex: true, grain: 'h' }); // Rähm
    TW.beam(S, 23, 3);                                                                     // Brustriegel
    TW.posts(S, m, 3, T - 3);
    if (p.opening === 'window') TW.window(S, 8, OY + 8, 16, 12);
    else if (p.opening === 'door') TW.door(S, o, 10, T, 'upper');
    else TW.strut(S, o, 5, 23);
  }

  /** Untere Wandhälfte: Putz mit Feuchte, Schwelle, Bruchsteinsockel. */
  function timberLower(S, o) {
    const p = o.p, rnd = o.rnd, m = o.mask || 0;
    TW.plaster(S, o, 0, T);
    S.noiseFill(0, OY + 12, T, 10, 'plaster', { seed: 105, tile: T, scale: 4, base: 2, spread: 1, grain: 0.4, alpha: 0.45 });
    if (rnd.chance(0.5)) M().crackLine(S, rnd.range(6, 26), OY + 4, 9, rnd.range(1.2, 2), 'plaster', o.seed + 2, true);
    TW.beam(S, 22, 3);                                                                     // Schwelle
    TW.socle(S, o, rnd);
    TW.posts(S, m, 0, 25);
    if (p.opening === 'door') TW.door(S, o, 0, T - 2, 'lower');
    else TW.strut(S, o, 0, 22);
  }

  /** Einreihige Wand (ältere Karten): alles in einem Tile, kompakt. */
  function timberSingle(S, o) {
    const p = o.p, rnd = o.rnd, m = o.mask || 0;
    const E = m & 2, W = m & 8;
    S.noiseFill(0, OY, T, T, 'plaster', { seed: 101, tile: T, scale: 8, base: 4, spread: 1, grainSeed: o.seed, grain: 0.6 });
    // Schmutz und Feuchte von unten, Risse im Putz
    S.noiseFill(0, OY + 14, T, 8, 'plaster', { seed: 105, tile: T, scale: 4, base: 2, spread: 1, grain: 0.4, alpha: 0.45 });
    if (rnd.chance(0.6)) M().crackLine(S, rnd.range(6, 26), OY + 6, 10, rnd.range(1.2, 2), 'plaster', o.seed + 2, true);
    // Rähm oben (unter der Traufe, im Schatten) und Schwelle
    S.fillRect(0, OY, T, 3, 'wood', { index: 1 });
    S.fillRect(0, OY + 3, T, 2, 'wood', { shade: 'cylH', bias: -1, tex: true, grain: 'h' });
    S.fillRect(0, OY + 22, T, 3, 'wood', { shade: 'cylH', tex: true, grain: 'h', contour: true });
    // Bruchsteinsockel
    S.fillRect(0, OY + 25, T, 7, 'stone', { index: 1 });
    for (let x = rnd.int(-3, 0); x < T; x += 8) block(S, hewn(x + 0.6, OY + 25.6, x + 7.6, OY + 31.6, rnd, 0.4), 'stone', rnd.int(3, 4), o.seed + x, { bevel: 1 });
    // Eckpfosten
    if (!W) S.fillRect(0, OY + 3, 4, 22, 'wood', { shade: 'cylV', tex: true, grain: 'v', contour: true });
    if (!E) S.fillRect(T - 4, OY + 3, 4, 22, 'wood', { shade: 'cylV', bias: -1, tex: true, grain: 'v', contour: true });
    if (p.opening === 'window') {
      const x = 9, y = OY + 7;
      S.fillRect(x - 2, y - 1, 18, 15, 'wood', { shade: 'bevel', index: 3, contour: true });             // Rahmen
      S.fillRect(x, y + 1, 14, 11, 'candle', { shade: 'grad', top: 4, bottom: 2 });                       // warmes Licht
      // Bleiglas: Rautengitter
      for (let k = -14; k < 14; k += 3.5) {
        S.hair(x + k, y + 1, x + k + 11, y + 12, (X, Y) => { if (X >= x * S.d && X < (x + 14) * S.d && Y >= (y + 1) * S.d && Y < (y + 12) * S.d) S[S.hd ? '_px' : 'set'](X, Y, col('steelDark', 2)); });
        S.hair(x + k + 11, y + 1, x + k, y + 12, (X, Y) => { if (X >= x * S.d && X < (x + 14) * S.d && Y >= (y + 1) * S.d && Y < (y + 12) * S.d) S[S.hd ? '_px' : 'set'](X, Y, col('steelDark', 2)); });
      }
      S.fillRect(x + 6, y + 1, 2, 11, 'wood', { index: 2 });                                              // Sprosse
      S.set(x + 2, y + 3, col('candle', 5)); S.set(x + 10, y + 3, col('candle', 5));
      S.fillRect(x - 3, y + 13, 20, 2, 'wood', { shade: 'cylH', bias: 1, contour: true });              // Fensterbank
    } else if (p.opening === 'door') {
      const x = 8, y = OY + 6, w = 16, h = 26;
      S.fillRect(x - 2, y - 2, w + 4, h + 2, 'wood', { index: 1 });                                       // Laibung
      S.fillRect(x, y, w, h, 'wood', { shade: 'cylV', bias: -1, tex: true, grain: 'v' });
      for (let k = 1; k < 4; k++) S.fillRect(x + k * 4, y, 0.6, h, 'wood', { index: 0.6 });
      for (const hy of [y + 4, y + h - 7]) { S.fillRect(x, hy, 10, 2, 'steelDark', { shade: 'cylH', contour: true }); M().rivet(S, x + 2, hy + 1, 'iron', 0.45); M().rivet(S, x + 7, hy + 1, 'iron', 0.45); }
      S.fillEllipse(x + 12, y + 14, 1.6, 1.6, 'steelDark', { index: 4 }); S.fillEllipse(x + 12, y + 14, 0.8, 0.8, 'wood', { index: 1 }); // Türring
      block(S, [[x - 3, OY + T - 2], [x + w + 3, OY + T - 2], [x + w + 3, OY + T], [x - 3, OY + T]], 'stone', 4, o.seed, { bevel: 0.7 });
    } else if (o.variant % 2 === 0) {
      // Fachwerk-Strebe (Variante 0/2) mit Holznagel
      const flip = o.variant === 2;
      const a = flip ? [T - 5, OY + 5] : [4, OY + 5], b = flip ? [5, OY + 22] : [T - 5, OY + 22];
      S.fillPoly([[a[0] - 1.8, a[1]], [a[0] + 1.8, a[1]], [b[0] + 1.8, b[1]], [b[0] - 1.8, b[1]]], 'wood', { index: 3, tex: true, contour: true });
      M().rivet(S, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 'wood', 0.5);
    } else {
      S.fillRect(14, OY + 5, 4, 17, 'wood', { shade: 'cylV', tex: true, grain: 'v', contour: true });
      M().rivet(S, 16, OY + 7, 'wood', 0.5);
    }
  }

  /* ---------------- Objekt-Generatoren (auf eigene Surface, mit Outline) ---------------- */

  const OBJ = {};

  /** Toter Baum: verdrehter Stamm, knorrige Äste, Wurzeln, Astloch */
  OBJ.deadTree = function (S, o) {
    const rnd = o.rnd;
    const bx = 16 + rnd.range(-1.5, 1.5), by = OY + 28;
    const lean = rnd.range(-2.5, 2.5);
    shadowBlob(o.ground, bx + 2, by + 1, 12, 3.5, 0.55);
    for (const [dx, dy] of [[-8, 3], [8, 3], [-3, 4], [4, 4]]) S.fillCapsule(bx, by - 2, bx + dx + rnd.range(-1, 1), by + dy, 2.2, 0.7, 'bark', { bias: -1, bulge: 0.4 });
    const tx = bx + lean, ty = OY + 4;
    S.fillCapsule(bx, by, tx, ty, 4.6, 2.2, 'bark', { contrast: 1.25, tex: true, bulge: 0.5 });
    const branch = (x, y, ang, len, r, depth) => {
      const mx = x + Math.cos(ang) * len * 0.5 + rnd.range(-1, 1), my = y + Math.sin(ang) * len * 0.5;
      const ex = x + Math.cos(ang + rnd.range(-0.3, 0.3)) * len, ey = y + Math.sin(ang) * len;
      S.fillCapsule(x, y, mx, my, r, r * 0.75, 'bark', { contour: true, tex: true });
      S.fillCapsule(mx, my, ex, ey, r * 0.75, r * 0.4, 'bark', { contour: true });
      if (depth > 0) {
        const k = rnd.int(1, 2);
        for (let i = 0; i < k; i++) branch(ex, ey, ang + rnd.range(-0.8, 0.8), len * rnd.range(0.5, 0.7), r * 0.6, depth - 1);
      }
    };
    const nb = rnd.int(2, 3);
    for (let i = 0; i < nb; i++) {
      const a = -Math.PI / 2 + (i - (nb - 1) / 2) * rnd.range(0.7, 1.0);
      const t = rnd.range(0.0, 0.35);
      branch(tx + (bx - tx) * t, ty + (by - ty) * t, a, rnd.range(8, 12), 2, 1);
    }
    // Rindenfurchen
    if (S.hd) for (let k = 0; k < 4; k++) { const x = bx - 2.5 + k * 1.6 + lean * 0.3; S.crease(x, by - 2, x + lean * 0.6, OY + 10, 'bark', -1.5); }
    S.speckle(bx - 5, OY + 8, 10, 20, 'moss', { seed: o.seed, density: 0.1, indices: [2, 3, 4], onlyOpaque: true });
    S.fillEllipse(bx + lean * 0.5, OY + 16, 1.4, 2, 'bark', { index: 0, onlyOpaque: true });
  };

  /** Felsbrocken: facettiert aus mehreren Flächen, Risse, Moos obenauf */
  OBJ.boulder = function (S, o) {
    const rnd = o.rnd;
    const cx = 16 + rnd.range(-1, 1), cy = OY + 18;
    shadowBlob(o.ground, cx + 3, cy + 9, 13, 4, 0.55);
    if (rnd.chance(0.6)) block(S, M().shardPoly(cx - 8.5, cy + 6, rnd.range(4, 5.5), rnd.range(3, 4), o.seed + 5, 6, 0.25), 'stone', 3, o.seed + 5, { bevel: 1.4, tilt: [-0.1, -0.2] });
    const pts = M().shardPoly(cx, cy, rnd.range(11, 12.5), rnd.range(9.5, 10.5), o.seed, 8, 0.18);
    // Facetten: obere Fläche hell, Front mittel, rechte Flanke dunkel
    block(S, pts, 'stone', 3.4, o.seed, { bevel: 3.2, tex: 'chipped', contour: true });
    const topPts = pts.filter(([, y]) => y < cy - 2).concat([[cx + 6, cy - 3], [cx - 7, cy - 2.5]]);
    if (topPts.length > 2) S.fillPoly(topPts, 'stone', { index: 5, onlyOpaque: true, tex: 'chipped' });
    M().crackLine(S, cx + rnd.range(-4, 2), cy - 6, 12, Math.PI / 2 + rnd.range(-0.4, 0.4), 'stone', o.seed + 2, true);
    M().chips(S, pts, 'stone', o.seed + 3, 3);
    S.speckle(cx - 10, cy - 10, 20, 7, 'moss', { seed: o.seed, density: 0.3, indices: [3, 4, 5], onlyOpaque: true });
    for (let k = 0; k < 2; k++) M().drip(S, cx + rnd.range(-6, 6), cy - 5, rnd.range(2, 4), 'moss', { index: 4 });
  };

  /** Gebrochene Säule: kannelierter Schaft, Sockelstufen, Bruchkante, Trümmer */
  OBJ.pillar = function (S, o) {
    const rnd = o.rnd;
    shadowBlob(o.ground, 19, OY + 29, 12, 3.5, 0.55);
    block(S, [[5, OY + 22], [27, OY + 22], [27, OY + 28], [5, OY + 28]], 'stone', 4, o.seed, { bevel: 1.2, tilt: [0, -0.2] });
    block(S, [[4, OY + 27], [28, OY + 27], [28, OY + 30.5], [4, OY + 30.5]], 'stone', 3, o.seed + 1, { bevel: 1 });
    const top = OY - rnd.int(4, 10);
    S.fillRect(9, top, 14, OY + 23 - top, 'stone', { shade: 'cylV', contrast: 1.2, tex: 'chipped', contour: true });
    for (const fx of [11.5, 14.5, 17.5, 20.5]) { S.tintRect(fx, top + 2, S.hd ? 0.5 : 1, OY + 20 - top, 'stone', -1.6); if (S.hd) S.tintRect(fx + 0.5, top + 2, 0.5, OY + 20 - top, 'stone', 0.8); }
    // gebrochene Oberkante
    for (let x = 9; x < 23; x += S.hd ? 0.5 : 1) {
      const cut = Math.floor((rnd.range(0, 3.5) + Math.abs(x - 16) * 0.3) * (S.hd ? 2 : 1)) / (S.hd ? 2 : 1);
      for (let y = top; y < top + cut; y += S.hd ? 0.5 : 1) S.erase(x, y);
      S.tint(x, top + cut, 'stone', 2); S.tint(x, top + cut + (S.hd ? 0.5 : 1), 'stone', 1);
    }
    M().crackLine(S, 14, top + 4, 10, 1.4, 'stone', o.seed + 7);
    S.speckle(9, OY + 6, 14, 18, 'moss', { seed: o.seed, density: 0.08, indices: [2, 3, 4], onlyOpaque: true });
    for (let k = 0; k < 2; k++) { const tx = rnd.pick([3, 27]) + rnd.range(-1, 1); block(S, M().shardPoly(tx, OY + 29, 2.2, 1.5, o.seed + k, 5, 0.3), 'stone', 3.5, o.seed + k, { bevel: 0.8 }); }
  };

  /** Knochen mit Gelenkköpfen, in jeder zweiten Variante ein Schädel */
  OBJ.bones = function (S, o) {
    const rnd = o.rnd;
    const n = rnd.int(2, 3);
    for (let k = 0; k < n; k++) {
      const x = rnd.range(6, 26), y = OY + rnd.range(8, 26), a = rnd.range(0, Math.PI), l = rnd.range(3, 5);
      const x0 = x - Math.cos(a) * l, y0 = y - Math.sin(a) * l, x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
      S.fillCapsule(x0, y0, x1, y1, 0.8, 0.8, 'bone', { contour: true });
      for (const [ex, ey] of [[x0, y0], [x1, y1]]) { S.fillEllipse(ex - Math.sin(a) * 0.7, ey + Math.cos(a) * 0.7, 1.1, 1.1, 'bone', { contour: true }); S.fillEllipse(ex + Math.sin(a) * 0.7, ey - Math.cos(a) * 0.7, 1.1, 1.1, 'bone', { contour: true }); }
    }
    if (o.variant % 2 === 0) M().skull(S, rnd.range(10, 22), OY + rnd.range(10, 22), 7, 'bone', { cracked: rnd.chance(0.5) });
  };

  /** Welkes Gras: hohe, trockene Büschel */
  OBJ.grassTufts = function (S, o) {
    const rnd = o.rnd;
    const n = rnd.int(4, 7);
    for (let k = 0; k < n; k++) {
      const x = rnd.int(3, 28), y = OY + rnd.int(6, 30), h = rnd.range(4, 7);
      M().grassTuft(S, x, y, h, rnd.chance(0.35) ? 'straw' : 'grass', o.seed + k);
      M().grassTuft(S, x + 1, y + 0.5, h * 0.7, 'grass', o.seed + k + 50);
    }
  };

  /* ---------------- Dorf: Objekt-Tiles ---------------- */

  /** Blattbüschel: Laubmasse aus vielen Blattgruppen, unten dunkel, oben links Licht. */
  function foliage(S, cx, cy, r, seed, bias, soft) {
    S.fillEllipse(cx, cy, r, r * 0.85, 'leaf', { bias: (bias || 0) - 0.3, tex: 'leaf', texAmp: 1, contour: !soft });
    const rnd = Util.rng(seed);
    for (let k = 0; k < 4; k++) {
      const a = (200 + k * 30 + rnd.range(-10, 10)) * Math.PI / 180;
      S.fillEllipse(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.5, r * 0.42, r * 0.36, 'leaf', { bias: (bias || 0) + (soft ? 0.2 : 0.6), tex: 'leaf', texAmp: 1 });
    }
  }

  /** Hecke (verbindend): Blattmasse, die zu Nachbarn durchgeht; oben Buckel im Überhang */
  OBJ.hedge = function (S, o) {
    const rnd = o.rnd, m = o.mask || 0;
    const N = m & 1, E = m & 2, Sd = m & 4, W = m & 8;
    const x0 = W ? 0 : 3, x1 = E ? T : T - 3, y0 = N ? OY : OY - 5, y1 = Sd ? OY + T : OY + T - 3;
    if (!Sd) shadowBlob(o.ground, 17, OY + T - 3, 15, 3, 0.5);
    S.fillRect(x0, y0 + 4, x1 - x0, y1 - y0 - 4, 'leaf', { shade: 'grad', top: 4, bottom: 1.5, tex: 'leaf', texAmp: 1 });
    for (let k = 0; k < 7; k++) {
      const x = rnd.range(x0 + 4, x1 - 4), y = rnd.range(y0 + 5, y1 - 4);
      foliage(S, x, y, rnd.range(4, 5.5), o.seed + k, y < OY + 8 ? 0.3 : -0.6, true);
    }
    if (!N) for (let x = x0 + 4; x < x1 - 2; x += 7) foliage(S, x + rnd.range(-1, 1), y0 + 4, 4.4, o.seed + x, 0.5, true);
  };

  /** Holzzaun (verbindend): verwitterte Pfosten, Latten, Seilbindung */
  OBJ.fence = function (S, o) {
    const m = o.mask || 0;
    const N = m & 1, E = m & 2, Sd = m & 4, W = m & 8;
    const cx = 16, top = OY + 8, foot = OY + 27;
    shadowBlob(o.ground, cx + 2, foot + 1, 4, 1.5, 0.5);
    for (const ry of [OY + 13, OY + 20]) {
      if (W) S.fillRect(0, ry, cx, 3, 'wood', { shade: 'cylH', tex: true, grain: 'h' });
      if (E) S.fillRect(cx, ry, T - cx, 3, 'wood', { shade: 'cylH', tex: true, grain: 'h' });
    }
    if (N) S.fillRect(cx - 1, OY, 3, foot - OY - 8, 'wood', { shade: 'cylV', bias: 1, tex: true });
    if (Sd) S.fillRect(cx - 1, foot - 6, 3, OY + T - foot + 6, 'wood', { shade: 'cylV', bias: 1, tex: true });
    S.fillRect(cx - 2.5, top, 5, foot - top, 'wood', { shade: 'cylV', contrast: 1.2, tex: true, grain: 'v', contour: true });
    S.fillPoly([[cx - 2.5, top + 1], [cx + 0.3, top - 3], [cx + 2.5, top + 1]], 'wood', { bias: 1, contour: true });
    if (W || E) for (const ry of [OY + 13, OY + 20]) M().rope(S, cx - 2.6, ry + 0.4, cx + 2.6, ry + 2.6, 'straw', 0.5);
    M().crackLine(S, cx - 0.5, top + 4, 8, Math.PI / 2, 'wood', o.seed);
    S.speckle(cx - 2, foot - 6, 4, 6, 'moss', { seed: o.seed, density: 0.25, indices: [3, 4], onlyOpaque: true });
  };

  /** Eiche: knorriger Stamm mit Wurzeln, Krone aus Laubbüscheln (reicht in den Überhang) */
  OBJ.oakTree = function (S, o) {
    const rnd = o.rnd;
    const bx = 16 + rnd.range(-1, 1), by = OY + 28;
    shadowBlob(o.ground, bx + 4, by - 1, 14, 5, 0.55);
    for (const [dx, dy] of [[-7, 2], [7, 2], [-2, 3], [3, 3]]) S.fillCapsule(bx, by - 3, bx + dx, by + dy - 1, 2.4, 0.9, 'bark', { bias: -1, bulge: 0.4 });
    S.fillCapsule(bx, by, bx + rnd.range(-1, 1), OY + 8, 5, 3.6, 'bark', { contrast: 1.25, tex: true, bulge: 0.4 });
    if (S.hd) for (let k = 0; k < 4; k++) { const x = bx - 3 + k * 2; S.crease(x, by - 2, x + 0.4, OY + 9, 'bark', -1.6); }
    // Krone: dunkler Kern, dann Laubbüschel von hinten nach vorn
    const cy = OY + 2;
    S.fillEllipse(bx, cy + 4, 14.5, 9, 'leaf', { bias: -2.2, tex: 'leaf', texAmp: 1 });
    const clumps = [[-9, 3, 6.5], [9, 3, 6.5], [-5, -7, 6.5], [6, -6, 6.5], [0, -1, 7.5], [-3, 6, 6], [4, 6, 6]];
    clumps.forEach(([dx, dy, r], k) => foliage(S, bx + dx + rnd.range(-1, 1), cy + dy, r, o.seed + k, dy < -3 ? 0.5 : dy > 4 ? -0.8 : 0));
    S.speckle(bx - 14, cy - 14, 28, 26, 'leaf', { seed: o.seed, density: 0.04, indices: [6, 7], onlyOpaque: true });
  };

  /** Brunnen: gemauerter Ring, Wasser, Holzgestell mit Seil und Eimer, Schindeldach */
  OBJ.well = function (S, o) {
    const cx = 16, cy = OY + 21;
    shadowBlob(o.ground, cx + 3, cy + 7, 14, 4, 0.55);
    S.fillEllipse(cx, cy, 13, 8.5, 'stone', { index: 1 });
    // Steinring aus einzelnen Blöcken
    for (let a = 0; a < 360; a += 30) {
      const r = (a * Math.PI) / 180, x = cx + Math.cos(r) * 10.4, y = cy + Math.sin(r) * 6.2;
      block(S, M().shardPoly(x, y, 3, 2.2, a + 3, 6, 0.15), 'stone', a > 180 ? 4.5 : 3.2, a, { bevel: 0.9 });
    }
    S.fillEllipse(cx, cy - 1, 7.6, 4, 'water', { index: 1 });
    S.fillEllipse(cx - 2, cy - 2, 3, 1.1, 'water', { index: 4 });
    for (const px of [5, 27]) S.fillRect(px - 1.5, OY - 6, 3, cy - OY + 6, 'wood', { shade: 'cylV', tex: true, grain: 'v', contour: true });
    S.fillRect(4, OY - 4, 24, 2.5, 'wood', { shade: 'cylH', tex: true, contour: true });
    M().rope(S, cx, OY - 2, cx, cy - 6.5, 'straw', 0.45);
    S.fillRect(cx - 2.5, cy - 7, 5, 4, 'wood', { shade: 'bevel', index: 3, contour: true });
    S.fillRect(cx - 2.5, cy - 6, 5, 0.8, 'steelDark', { index: 3 });
    // Satteldach mit Schindelreihen
    S.fillPoly([[1, OY - 4], [cx, OY - 15], [31, OY - 4]], 'roofRed', { vertical: 0.8, contour: true });
    for (let r = 0; r < 3; r++) { const y = OY - 13 + r * 3.2; S.crease(cx - (r + 1) * 4.6, y + 2.6, cx + (r + 1) * 4.6, y + 2.6, 'roofRed', -1.8); }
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

  /** Kohlbeet: Kohlköpfe mit Außenblättern und Blattrippen */
  OBJ.crops = function (S, o) {
    const rnd = o.rnd;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        if (rnd.chance(0.12)) continue;
        const x = 6 + c * 10 + (r % 2) * 4 + rnd.range(-1, 1), y = OY + r * 8 + 4;
        for (const s of [-1, 1]) S.fillEllipse(x + s * 2.6, y + 0.8, 2.2, 1.6, 'leaf', { bias: -0.6, contour: true });
        S.fillEllipse(x, y, 3.4, 2.8, 'leaf', { bias: 1, contrast: 1.2, contour: true });
        S.fillEllipse(x - 0.5, y - 0.6, 1.9, 1.5, 'leaf', { index: 6 });
        if (S.hd) for (let a = 0; a < 6; a++) { const rr = a * 1.05 + c; S.crease(x - 0.3, y - 0.3, x + Math.cos(rr) * 3, y + Math.sin(rr) * 2.3, 'leaf', a % 2 ? 1 : -1.3); }
      }
    }
  };

  /* ---------------- Direkt-Details (ohne eigene Outline) ---------------- */

  const DETAIL = {};

  DETAIL.crack = function (S, o) {
    const rnd = o.rnd;
    M().crackLine(S, rnd.range(4, 12), OY + rnd.range(2, 8), 26, rnd.range(0.7, 1.2), 'stone', o.seed, true);
    if (rnd.chance(0.5)) M().crackLine(S, rnd.range(16, 26), OY + rnd.range(14, 22), 9, rnd.range(2, 3), 'stone', o.seed + 5);
  };

  DETAIL.rune = function (S, o) {
    const r = Palette.ramp('rune');
    const cx = 16, cy = OY + 16;
    // Doppelter Bannkreis mit Runen dazwischen
    for (let a = 0; a < 96; a++) {
      const t = (a / 96) * Math.PI * 2;
      S.set(cx + Math.cos(t) * 11, cy + Math.sin(t) * 11, r[3]);
      S.set(cx + Math.cos(t) * 11.8, cy + Math.sin(t) * 11.8, r[1], 0.6);
      if (a % 2 === 0) S.set(cx + Math.cos(t) * 7.6, cy + Math.sin(t) * 7.6, r[2], 0.8);
    }
    for (let k = 0; k < 6; k++) {
      const t = (k / 6) * Math.PI * 2 + o.variant * 0.3;
      M().runeGlyph(S, cx + Math.cos(t) * 9.4, cy + Math.sin(t) * 9.4, 2.4, 'rune', o.seed + k);
    }
    M().runeGlyph(S, cx, cy, 7, 'rune', o.seed + 20 + o.variant);
    S.speckle(cx - 10, cy - 10, 20, 20, 'rune', { seed: o.seed + 3, density: 0.025, indices: [2, 3], alpha: 0.6 });
  };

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

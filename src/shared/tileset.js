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
    S.speckle(0, OY, T, T, ramp, { seed: o.seed + 9, density: 0.025, indices: [1, 2] });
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
        for (let j = 0; j < h; j++) S.set(bx + lean * (j / h), y - j, g[Math.min(g.length - 1, 1 + Math.floor((j / h) * 4))]);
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

  const Tileset = {
    data: null,
    byId: new Map(),
    images: new Map(), // id → { face:[], top:[] } oder { normal:[] }; jede Variante {base, over}
    defaultFloor: 0,
    VARIANTS,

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
    list() { return this.data ? this.data.tiles.slice() : []; },
    categories() { return (this.data && this.data.categories) || []; },

    _renderVariant(def, variant, form) {
      const seed = def.id * 131 + variant * 17 + (form === 'top' ? 7 : 0);
      const S = new Surface(T, T + OY);
      const ctx = { rnd: Util.rng(seed), seed, variant, p: def.params || {}, def };
      // Untergrund
      if (def.wall) {
        (form === 'top' ? GEN.wallTop : GEN.wallFace)(S, ctx);
      } else if (GEN[def.gen]) {
        GEN[def.gen](S, ctx);
      } else {
        const baseDef = this.byId.get(def.base != null ? def.base : this.defaultFloor);
        if (baseDef && baseDef !== def && GEN[baseDef.gen]) {
          GEN[baseDef.gen](S, { rnd: Util.rng(baseDef.id * 131 + variant * 17), seed: baseDef.id * 131 + variant * 17, variant, p: baseDef.params || {}, def: baseDef });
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
      const out = { normal: [], face: [], top: [] };
      for (let v = 0; v < VARIANTS; v++) {
        if (def.wall) {
          out.face.push(this._renderVariant(def, v, 'face'));
          out.top.push(this._renderVariant(def, v, 'top'));
        } else {
          out.normal.push(this._renderVariant(def, v, 'normal'));
        }
      }
      return out;
    },

    /**
     * Grafik für ein Tile an Position (tx,ty).
     * belowIsWall: liegt darunter eine Wand (bzw. Raumrand)? → Mauerkrone.
     */
    variantAt(id, tx, ty, belowIsWall) {
      const set = this.images.get(id) || this.images.get(this.defaultFloor);
      if (!set) return null;
      const def = this.byId.get(id);
      const list = def && def.wall ? (belowIsWall ? set.top : set.face) : set.normal;
      return list[Util.hash2(tx, ty, id) % list.length];
    },

    /** Vorschaubild 32×32 für die Editor-Palette. */
    thumbnail(id) {
      const v = this.variantAt(id, 0, 0, false);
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
     * (Anzahl = Bildbreite / 32), Zeilen = Formen (z. B. ['face', 'top'] bei Wänden).
     */
    setImageSheet(id, img, forms) {
      forms = forms && forms.length ? forms : ['normal'];
      const cellH = T + OY;
      const cols = Math.max(1, Math.floor(img.width / T));
      const set = { normal: [], face: [], top: [] };
      forms.forEach((form, row) => {
        const y0 = row * cellH;
        if (!set[form] || y0 + cellH > img.height) return;
        for (let c = 0; c < cols; c++) {
          set[form].push({
            over: SpriteEngine.canvasFromImage(img, c * T, y0, T, OY),
            base: SpriteEngine.canvasFromImage(img, c * T, y0 + OY, T, T),
          });
        }
      });
      const any = set.normal.length ? set.normal : set.face.length ? set.face : set.top;
      if (!any.length) return false;
      for (const k of ['normal', 'face', 'top']) if (!set[k].length) set[k] = any;
      this.images.set(id, set);
      return true;
    },

    /** PNG-Overrides (def.image) laden; ersetzt alle Varianten des Tiles. */
    async applyOverrides() {
      if (!this.data) return;
      const jobs = this.data.tiles.filter((t) => t.image).map(async (t) => {
        const img = await SpriteEngine.loadImage(t.image);
        if (!img) return;
        const over = img.height > T ? SpriteEngine.canvasFromImage(img, 0, 0, T, img.height - T) : null;
        const base = SpriteEngine.canvasFromImage(img, 0, img.height - T, T, T);
        const v = { base, over };
        const set = { normal: [v], face: [v], top: [v] };
        this.images.set(t.id, set);
      });
      await Promise.all(jobs);
    },
  };

  Eboria.Shared.Tileset = Tileset;
})();

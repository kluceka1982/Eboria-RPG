/*
 * PixelPainter HD – dieselben Zeichenprimitive wie Surface, aber mit doppelter
 * Dichte: Generatoren rechnen weiter in den gewohnten Koordinaten (Tile = 32),
 * gerastert wird auf 2×2 Pixel je Einheit. Formen bekommen dadurch glattere
 * Konturen, halbe Rampenstufen, feinere Körnung und eine dünnere Outline.
 *
 *   PixelPainter.withDensity(2, () => CharacterRig.build(def))
 *
 * Innerhalb von withDensity liefert `new Surface(w, h)` eine SurfaceHD. Die
 * normale Surface bleibt unverändert. Schattierung, Innenlinien und Outline
 * teilen sich beide (pixel-painter.js). In HD werden gebrochene Rampenstufen nur
 * in einem schmalen Band geditert, sonst auf ganze Stufen gerundet: klare
 * Pixel-Cluster statt weicher Kunststoffverläufe. Wo ein Generator einzelne Pixel setzt
 * (Augen, Nieten, Maserung), fragt er `S.hd` ab und zeichnet feiner.
 */
(function () {
  'use strict';

  const { Palette, Util } = Eboria.Shared;
  const PP = Eboria.Shared.PixelPainter;
  const { valueNoise, shadeValue, quantize, applyContour, applyOutline } = PP;
  const D = 2;

  /* ---------- feine Rampen: jede Stufe in Achtel geteilt ---------- */

  const SUB = 8;
  const fineCache = new WeakMap();
  function fine(ramp) {
    let f = fineCache.get(ramp);
    if (!f) {
      f = [];
      for (let k = 0; k <= (ramp.length - 1) * SUB; k++) {
        const i = Math.min(ramp.length - 1, Math.floor(k / SUB)), t = k / SUB - i, a = ramp[i], b = ramp[Math.min(ramp.length - 1, i + 1)];
        f.push([0, 1, 2, 3].map((q) => Math.round(a[q] + (b[q] - a[q]) * t)));
      }
      fineCache.set(ramp, f);
    }
    return f;
  }
  /** Farbe an gebrochener Rampenposition (zwischen den Stufen gemischt). */
  function rampColor(ramp, idx) {
    const f = fine(ramp), k = Math.round(idx * SUB);
    return f[k < 0 ? 0 : k >= f.length ? f.length - 1 : k];
  }

  /* ---------- Materialstrukturen ----------
   * Je Rampe eine Funktion (u, v) → Abweichung in Rampenstufen. u/v sind Pixel
   * relativ zum Körperteil (u quer, v längs), damit Strukturen beim Laufen
   * mitwandern statt zu flimmern. Neue Rampe ohne Eintrag bleibt glatt.
   */

  const N = (x, y, s) => valueNoise(x, y, s) - 0.5;

  /** Blattwerk: überlappende kleine Blätter, oben links hell, unten dunkel. */
  function leafage(u, v) {
    const cw = 5, ch = 4;
    let best = -1.5, top = -1e9;
    const gy = Math.floor(v / ch);
    for (let j = gy - 1; j <= gy + 1; j++) {
      const gx = Math.floor((u - (j & 1) * cw * 0.5) / cw);
      for (let i = gx - 1; i <= gx + 1; i++) {
        const h1 = valueNoise(i, j, 301), h2 = valueNoise(i, j, 302);
        const x = u - ((i + 0.5 + (h1 - 0.5) * 0.9) * cw + (j & 1) * cw * 0.5), y = v - (j + 0.5 + (h2 - 0.5) * 0.9) * ch;
        const a = (h1 - 0.5) * 2.4, c = Math.cos(a), q = Math.sin(a);
        const lx = (x * c + y * q) / 3.1, ly = (-x * q + y * c) / 2;
        const d = lx * lx + ly * ly;
        if (d > 1) continue;
        const z = j + h2; // weiter unten liegende Blätter überdecken
        if (z > top) { top = z; best = (h2 - 0.5) * 1.3 + (-x * 0.22 - y * 0.34) + (d > 0.72 ? -0.5 : 0.25); }
      }
    }
    return best;
  }
  const folds = (amp, freq, seed) => (u, v) =>
    Math.sin(u * freq + N(v * 0.06, u * 0.05, seed) * 5) * amp * Math.min(1, 0.35 + Math.abs(v) * 0.03) + (((u + v) & 1) ? 0.1 : -0.1) + N(u * 0.5, v * 0.5, seed + 3) * 0.3;
  const strands = (amp) => (u, v) => Math.sin(u * 1.15 + Math.sin(v * 0.42 + u * 0.16) * 1.7) * amp + N(u * 0.8, v * 0.16, 77) * amp;
  const grain = (amp) => (u, v) => {
    const w = N(u * 0.75 + N(u * 0.1, v * 0.05, 91) * 2.5, v * 0.07, 93) * amp * 2;
    return w + (valueNoise(u * 1.1, v * 0.045, 95) > 0.8 ? -0.7 * amp : 0);
  };

  const TEX = {
    leaf: leafage,
    bark: (u, v) => Math.sin(u * 1.05 + N(u * 0.2, v * 0.14, 61) * 6) * 0.75 + N(u * 0.5, v * 0.18, 62) * 1.2,
    wood: grain(0.8),
    straw: grain(1.1),
    stone: (u, v) => N(u * 0.22, v * 0.22, 41) * 1.3 + N(u * 0.7, v * 0.7, 42) * 0.8,
    iron: (u, v) => N(u * 0.6, v * 0.16, 51) * 0.55,
    bronze: (u, v) => N(u * 0.35, v * 0.35, 52) * 0.8,
    leather: (u, v) => N(u * 0.45, v * 0.45, 53) * 1 + N(u * 1.1, v * 1.1, 54) * 0.4,
    leatherDark: (u, v) => N(u * 0.45, v * 0.3, 55) * 0.9,
    cloak: folds(0.6, 0.34, 11), clothRed: folds(0.55, 0.34, 13), clothDark: folds(0.4, 0.5, 15),
    ash: folds(0.6, 0.36, 17), linen: folds(0.4, 0.42, 19),
    hairBlond: strands(0.95), hairBrown: strands(0.75), hairGrey: strands(0.8),
    chitin: (u, v) => Math.sin(u * 0.5 + v * 0.1) * 0.35 + N(u * 0.5, v * 0.5, 31) * 0.8,
    bog: (u, v) => { const k = valueNoise(u * 0.28, v * 0.28, 33); return (k > 0.7 ? 0.8 : k < 0.28 ? -0.7 : 0) + N(u * 0.7, v * 0.7, 34) * 0.7; },
    bone: (u, v) => N(u * 0.4, v * 0.4, 35) * 0.6,
    roofRed: (u, v) => N(u * 0.35, v * 0.35, 36) * 0.8, slate: (u, v) => N(u * 0.25, v * 0.6, 37) * 0.8,
    rust: (u, v) => { const k = valueNoise(u * 0.3, v * 0.3, 38); return (k > 0.66 ? -1 : k < 0.3 ? 0.6 : 0) + N(u * 0.9, v * 0.9, 39) * 0.5; },
    steelDark: (u, v) => N(u * 0.6, v * 0.16, 56) * 0.5,
    // explizite Strukturen über o.tex: 'chain' | 'plate' | 'weave' | 'chipped' | 'scales'
    chain: (u, v) => { const r = ((v >> 1) & 1) * 1, x = (u + r) & 3, y = v & 1; return x === 3 ? -1.4 : (x === 1 && y === 0 ? 0.9 : 0) - y * 0.4; },
    plate: (u, v) => (valueNoise(u * 0.9 + v * 0.35, v * 0.08, 57) > 0.83 ? 0.9 : 0) + (valueNoise(u * 0.08, v * 0.9 - u * 0.3, 58) > 0.86 ? -0.9 : 0),
    weave: (u, v) => (((u >> 1) + (v >> 1)) & 1 ? 0.35 : -0.35) + N(u * 0.15, v * 0.15, 59) * 0.8,
    chipped: (u, v) => { const k = valueNoise(u * 0.35, v * 0.35, 43); return (k > 0.74 ? -1.2 : k > 0.68 ? 0.8 : 0) + N(u * 0.5, v * 0.5, 44) * 0.6; },
    scales: (u, v) => { const r = (Math.floor(v / 3) & 1) * 2, x = ((u + r) % 4 + 4) % 4, y = ((v % 3) + 3) % 3; return y === 2 ? -1.1 : x === 0 ? -0.8 : y === 0 ? 0.7 : 0; },
  };
  /** Struktur einer Füllung oder null (flächige/halbtransparente Füllungen bleiben glatt). */
  function texFor(name, o) {
    if (o.tex === false || o.alpha != null) return null;
    const amp = o.texAmp == null ? 0.7 : o.texAmp;
    let fn = typeof o.tex === 'string' ? TEX[o.tex] : null;
    if (!fn) {
      if (typeof name !== 'string' || (o.index != null && !o.tex)) return null;
      fn = TEX[name];
    }
    return fn ? (u, v) => fn(u, v) * amp : null;
  }

  /** Normalenvektor → gebrochene Rampenposition (gemeinsam mit der 1×-Surface). */
  const shade = (nx, ny, nz, n, o, name) => shadeValue(nx, ny, nz, n, o, name);

  function polyArea(pts) {
    let a = 0;
    for (let k = 0, m = pts.length; k < m; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[(k + 1) % m]; a += x0 * y1 - x1 * y0; }
    return Math.abs(a) / 2;
  }

  class SurfaceHD {
    /** w/h in gewohnten Einheiten; pw/ph = echte Pixel. */
    constructor(w, h) {
      this.w = w | 0; this.h = h | 0;
      this.hd = true; this.d = D;
      this.pw = this.w * D; this.ph = this.h * D;
      this.data = new Uint8ClampedArray(this.pw * this.ph * 4);
      this._mask = null;
      this._dither = true;
    }

    _begin(o, big) {
      this._dither = o.dither == null ? !!big : !!o.dither;
      if (!o.contour) return null;
      const n = this.pw * this.ph, before = new Uint8Array(n);
      for (let i = 0; i < n; i++) before[i] = this.data[i * 4 + 3];
      this._mask = new Uint8Array(n);
      return before;
    }
    _end(before, ramp, o) {
      this._dither = true;
      if (!before) return;
      const mask = this._mask;
      this._mask = null;
      applyContour(this, mask, before, ramp, o);
    }

    /* ---------- echte Pixel ---------- */

    _a(X, Y) { return X < 0 || Y < 0 || X >= this.pw || Y >= this.ph ? 0 : this.data[(Y * this.pw + X) * 4 + 3]; }

    _px(X, Y, c, alpha) {
      if (X < 0 || Y < 0 || X >= this.pw || Y >= this.ph || !c) return;
      const i = (Y * this.pw + X) * 4, d = this.data;
      const a = (alpha == null ? (c[3] == null ? 255 : c[3]) : alpha * 255) / 255;
      if (a >= 1 || d[i + 3] === 0) {
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
        d[i + 3] = d[i + 3] === 0 ? Math.round(a * 255) : 255;
        return;
      }
      d[i] = d[i] + (c[0] - d[i]) * a;
      d[i + 1] = d[i + 1] + (c[1] - d[i + 1]) * a;
      d[i + 2] = d[i + 2] + (c[2] - d[i + 2]) * a;
      d[i + 3] = Math.max(d[i + 3], a * 255);
    }

    _put(X, Y, ramp, idx, o) {
      if (o.onlyOpaque && !this._a(X, Y)) return;
      if (o.onlyEmpty && this._a(X, Y)) return;
      if (this._mask && X >= 0 && Y >= 0 && X < this.pw && Y < this.ph) this._mask[Y * this.pw + X] = 1;
      this._px(X, Y, o.smooth ? rampColor(ramp, idx) : ramp[quantize(idx, X, Y, ramp.length, this._dither)], o.alpha);
    }

    _shiftPx(X, Y, ramp, delta) {
      if (!this._a(X, Y)) return;
      const i = (Y * this.pw + X) * 4, d = this.data;
      const f = fine(ramp);
      let best = 0, bd = 1e9;
      for (let k = 0; k < f.length; k++) {
        const c = f[k], dd = Math.abs(c[0] - d[i]) + Math.abs(c[1] - d[i + 1]) + Math.abs(c[2] - d[i + 2]);
        if (dd < bd) { bd = dd; best = k; }
      }
      this._px(X, Y, ramp[quantize(best / SUB + delta, X, Y, ramp.length, true)]);
    }

    /* ---------- Einzelpixel in gewohnten Koordinaten (2×2 Block) ---------- */

    inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
    alphaAt(x, y) { return this._a(Math.floor(x * D), Math.floor(y * D)); }
    get(x, y) {
      const X = Math.floor(x * D), Y = Math.floor(y * D);
      if (X < 0 || Y < 0 || X >= this.pw || Y >= this.ph) return [0, 0, 0, 0];
      const i = (Y * this.pw + X) * 4, d = this.data;
      return [d[i], d[i + 1], d[i + 2], d[i + 3]];
    }
    set(x, y, c, alpha) {
      const X = Math.floor(x * D), Y = Math.floor(y * D);
      for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) this._px(X + i, Y + j, c, alpha);
    }
    erase(x, y) {
      const X = Math.floor(x * D), Y = Math.floor(y * D);
      for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) {
        if (X + i >= 0 && Y + j >= 0 && X + i < this.pw && Y + j < this.ph) this.data[((Y + j) * this.pw + X + i) * 4 + 3] = 0;
      }
    }
    shift(x, y, rampName, delta) {
      const ramp = Palette.ramp(rampName), X = Math.floor(x * D), Y = Math.floor(y * D);
      for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) this._shiftPx(X + i, Y + j, ramp, delta);
    }

    /* ---------- feine Details (nur HD) ---------- */

    /** Ein einzelner HD-Pixel. */
    dot(x, y, c, alpha) { this._px(Math.floor(x * D), Math.floor(y * D), c, alpha); }
    /** Einen einzelnen HD-Pixel aufhellen/abdunkeln (delta darf gebrochen sein). */
    tint(x, y, rampName, delta) { this._shiftPx(Math.floor(x * D), Math.floor(y * D), Palette.ramp(rampName), delta); }
    /** Rechteck in Einheiten (halbe erlaubt) aufhellen/abdunkeln. */
    tintRect(x, y, w, h, rampName, delta) {
      const ramp = Palette.ramp(rampName);
      const x0 = Math.round(x * D), y0 = Math.round(y * D), x1 = Math.round((x + w) * D), y1 = Math.round((y + h) * D);
      for (let Y = y0; Y < y1; Y++) for (let X = x0; X < x1; X++) this._shiftPx(X, Y, ramp, delta);
    }
    /** Feine Linie (1 HD-Pixel), je Pixel fn(X, Y, t) oder Farbe. */
    hair(x0, y0, x1, y1, c, alpha) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * D));
      let lx = null, ly = null;
      for (let k = 0; k <= n; k++) {
        const X = Math.floor((x0 + ((x1 - x0) * k) / n) * D), Y = Math.floor((y0 + ((y1 - y0) * k) / n) * D);
        if (X === lx && Y === ly) continue;
        lx = X; ly = Y;
        if (typeof c === 'function') c(X, Y, k / n); else this._px(X, Y, c, alpha);
      }
    }
    /** Feine Linie, die vorhandene Farbe verschiebt (Falten, Fugen, Maserung). */
    crease(x0, y0, x1, y1, rampName, delta) {
      const ramp = Palette.ramp(rampName);
      this.hair(x0, y0, x1, y1, (X, Y) => this._shiftPx(X, Y, ramp, delta));
    }

    /* ---------- Formen ---------- */

    fillEllipse(cx, cy, rx, ry, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName), n = ramp.length;
      const before = this._begin(o, rx * ry > 14);
      rx = Math.max(0.5, rx) * D; ry = Math.max(0.5, ry) * D; cx *= D; cy *= D;
      const tex = rx > 3 ? texFor(rampName, o) : null, rcx = Math.round(cx), rcy = Math.round(cy), sd = o.texSeed || 0;
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
          if (d > 1) continue;
          let idx = o.index != null ? o.index : shade(dx, dy, Math.sqrt(1 - d), n, o, rampName);
          if (tex) idx = Math.max(o.min || 0, Math.min(o.max == null ? n - 1 : o.max, idx + tex(x - rcx + sd, y - rcy + sd)));
          this._put(x, y, ramp, idx, o);
        }
      }
      this._end(before, ramp, o);
      return this;
    }

    fillCapsule(x0, y0, x1, y1, r0, r1, rampName, o) {
      o = o || {};
      if (r1 == null) r1 = r0;
      const ramp = Palette.ramp(rampName), n = ramp.length;
      const before = this._begin(o, Math.max(r0, r1) > 2.6);
      x0 *= D; y0 *= D; x1 *= D; y1 *= D; r0 *= D; r1 *= D;
      const rmax = Math.max(r0, r1) + 1 + (o.bulge ? Math.abs(o.bulge) * D : 0);
      const minX = Math.floor(Math.min(x0, x1) - rmax), maxX = Math.ceil(Math.max(x0, x1) + rmax);
      const minY = Math.floor(Math.min(y0, y1) - rmax), maxY = Math.ceil(Math.max(y0, y1) + rmax);
      const vx = x1 - x0, vy = y1 - y0, len2 = vx * vx + vy * vy || 1e-6, len = Math.sqrt(len2);
      const tex = Math.max(r0, r1) > 2.4 ? texFor(rampName, o) : null;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5, py = y + 0.5;
          let t = ((px - x0) * vx + (py - y0) * vy) / len2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const r = Math.max(0.9, r0 + (r1 - r0) * t + (o.bulge ? o.bulge * D * Math.sin(Math.PI * t) : 0)) + 0.2;
          const ddx = px - (x0 + vx * t), ddy = py - (y0 + vy * t);
          if (Math.hypot(ddx, ddy) > r) continue;
          const nx = ddx / r, ny = ddy / r, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          let idx = o.index != null ? o.index : shade(nx, ny, nz, n, o, rampName);
          if (tex) idx = Math.max(0, Math.min(n - 1, idx + tex(Math.round(((px - x0) * -vy + (py - y0) * vx) / len), Math.round(t * len))));
          this._put(x, y, ramp, idx, o);
        }
      }
      this._end(before, ramp, o);
      return this;
    }

    fillRect(x, y, w, h, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName), n = ramp.length;
      const before = this._begin(o, w * h > 30 && o.shade !== 'bevel');
      const mode = o.shade || (o.index != null ? 'flat' : 'cylV');
      const base = o.index != null ? o.index : Math.floor(n / 2);
      const X = Math.round(x * D), Y = Math.round(y * D), W = Math.round(w * D), H = Math.round(h * D);
      const tex = Math.min(W, H) > 3 ? texFor(rampName, o) : null;
      const along = o.grain === 'h' || (o.grain !== 'v' && W > H); // Maserung entlang der langen Seite
      const sd = o.texSeed == null ? X * 3 + Y * 5 : o.texSeed;
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          let idx = base;
          if (mode === 'cylV' || mode === 'cylH') {
            const nn = (mode === 'cylV' ? (i + 0.5) / W : (j + 0.5) / H) * 2 - 1;
            const nz = Math.sqrt(Math.max(0, 1 - nn * nn));
            idx = mode === 'cylV' ? shade(nn, 0, nz, n, o, rampName) : shade(0, nn, nz, n, o, rampName);
          } else if (mode === 'bevel') {
            // zweistufige Fase: außen voll, innen halb
            const bw = (o.bevel || 1) * D;
            const lit = Math.min(i, j), dark = Math.min(W - 1 - i, H - 1 - j);
            if (lit < bw) idx = base + (lit < bw / 2 ? 1.2 : 0.5);
            if (dark < bw) idx = base - (dark < bw / 2 ? 1.2 : 0.5);
            if (i < bw && j < bw && lit < bw / 2) idx = base + 1.8;
            idx += o.bias || 0;
          } else if (mode === 'grad') {
            const t = H > 1 ? j / (H - 1) : 0;
            idx = Math.round((o.top + (o.bottom - o.top) * t) * 2) / 2;
          } else {
            idx = base + (o.bias || 0);
          }
          if (tex) idx += along ? tex(j + sd, i + sd) : tex(i + sd, j + sd);
          this._put(X + i, Y + j, ramp, Math.max(0, Math.min(n - 1, idx)), o);
        }
      }
      this._end(before, ramp, o);
      return this;
    }

    fillPoly(pts, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName), n = ramp.length;
      const before = this._begin(o, pts.length > 2 && polyArea(pts) > 30);
      pts = pts.map(([x, y]) => [x * D, y * D]);
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (const [px, py] of pts) { minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py); }
      const bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
      const tex = bw > 6 ? texFor(rampName, o) : null, tx = Math.round((pts[0][0] + pts[1][0]) / 2), ty = Math.round(pts[0][1]);
      for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
        const sy = y + 0.5, xs = [];
        for (let k = 0, m = pts.length; k < m; k++) {
          const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % m];
          if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) {
            let idx;
            if (o.index != null) idx = o.index + (o.bias || 0);
            else {
              const nx = ((x + 0.5 - minX) / bw) * 2 - 1;
              const ny = (((sy - minY) / bh) * 2 - 1) * (o.vertical == null ? 0.6 : o.vertical);
              const nz = Math.sqrt(Math.max(0, 1 - nx * nx * 0.7 - ny * ny));
              idx = shade(nx * 0.85, ny, nz, n, o, rampName);
            }
            if (tex) idx += tex(x - tx, y - ty);
            this._put(x, y, ramp, Math.max(0, Math.min(n - 1, idx)), o);
          }
        }
      }
      this._end(before, ramp, o);
      return this;
    }

    /**
     * Freie Form: fn(x, y) bekommt Pixelmitten in gewohnten Einheiten und liefert
     * null (leer), eine Rampenposition (Zahl) oder eine Normale [nx, ny, nz].
     * Grundlage für behauene Steine, Blätter, Panzerplatten (pixel-motifs.js).
     */
    fillFn(x0, y0, x1, y1, fn, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName), n = ramp.length;
      const before = this._begin(o, (x1 - x0) * (y1 - y0) > 30);
      const d = D;
      for (let Y = Math.floor(y0 * d); Y < Math.ceil(y1 * d); Y++) {
        for (let X = Math.floor(x0 * d); X < Math.ceil(x1 * d); X++) {
          const r = fn((X + 0.5) / d, (Y + 0.5) / d);
          if (r == null) continue;
          let idx = typeof r === 'number' ? r : shade(r[0], r[1], r[2], n, o, rampName);
          if (typeof r === 'number') idx += o.bias || 0;
          idx = Math.max(0, Math.min(n - 1, idx));
          this._put(X, Y, ramp, idx, o);
        }
      }
      this._end(before, ramp, o);
      return this;
    }

    /** Linie in voller Einheitsbreite (2 HD-Pixel), jeder Pixel nur einmal. */
    line(x0, y0, x1, y1, c, alpha) {
      const ax = (Math.round(x0) + 0.5) * D, ay = (Math.round(y0) + 0.5) * D;
      const bx = (Math.round(x1) + 0.5) * D, by = (Math.round(y1) + 0.5) * D;
      const vx = bx - ax, vy = by - ay, len2 = vx * vx + vy * vy || 1e-6;
      for (let y = Math.floor(Math.min(ay, by)) - 2; y <= Math.max(ay, by) + 2; y++) {
        for (let x = Math.floor(Math.min(ax, bx)) - 2; x <= Math.max(ax, bx) + 2; x++) {
          const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * vx + (y + 0.5 - ay) * vy) / len2));
          if (Math.hypot(x + 0.5 - ax - vx * t, y + 0.5 - ay - vy * t) <= 0.95) this._px(x, y, c, alpha);
        }
      }
      return this;
    }

    /* ---------- Texturen ---------- */

    noiseFill(x, y, w, h, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName), n = ramp.length;
      const scale = o.scale || 8, seed = o.seed || 1, spread = o.spread == null ? 2 : o.spread;
      const base = o.base == null ? Math.floor(n / 2) : o.base;
      const per = (s) => (o.tile ? o.tile / s : 0);
      const rnd = Util.rng(o.grainSeed || seed * 7 + 3);
      const X0 = Math.floor(x * D), Y0 = Math.floor(y * D), W = Math.round(w * D), H = Math.round(h * D);
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          const u = (X0 + i) / D, v = (Y0 + j) / D;
          // dritte, feinere Oktave: zusätzliche Struktur statt bloßer Vergrößerung
          const s = valueNoise(u / scale, v / scale, seed, per(scale)) * 0.62 +
                    valueNoise(u / (scale / 2), v / (scale / 2), seed + 17, per(scale / 2)) * 0.26 +
                    valueNoise(u / (scale / 8), v / (scale / 8), seed + 41, per(scale / 8)) * 0.12;
          let idx = base + Math.round((s - 0.5) * 2 * spread + (rnd() - 0.5) * (o.grain || 0.6));
          idx = Math.max(o.min || 0, Math.min(o.max == null ? n - 1 : o.max, idx));
          this._put(X0 + i, Y0 + j, ramp, idx, o);
        }
      }
      return this;
    }

    /** Körnung: gleich viel Fläche wie früher, aber in kleineren Tupfen. */
    speckle(x, y, w, h, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName);
      const rnd = Util.rng(o.seed || 9);
      const count = Math.round(w * h * (o.density || 0.05) * 1.7);
      const idxs = o.indices || [Math.floor(ramp.length / 2)];
      const X0 = Math.floor(x * D), Y0 = Math.floor(y * D), W = Math.round(w * D), H = Math.round(h * D);
      const shapes = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [0, 1]]];
      for (let k = 0; k < count; k++) {
        const px = Math.floor(rnd() * W), py = Math.floor(rnd() * H);
        const idx = Math.max(0, Math.min(ramp.length - 1, idxs[Math.floor(rnd() * idxs.length)]));
        for (const [dx, dy] of shapes[Math.floor(rnd() * shapes.length)]) {
          if (px + dx < W && py + dy < H) this._put(X0 + px + dx, Y0 + py + dy, ramp, idx - dy * 0.5, o);
        }
      }
      return this;
    }

    /** Selektive Outline (siehe PixelPainter.applyOutline). */
    outline(o) { applyOutline(this, o); return this; }

    /* ---------- Kopieren ---------- */

    draw(src, dx, dy, o) {
      o = o || {};
      const X = Math.round(dx * D), Y = Math.round(dy * D);
      for (let y = 0; y < src.ph; y++) {
        for (let x = 0; x < src.pw; x++) {
          const i = (y * src.pw + (o.flipX ? src.pw - 1 - x : x)) * 4;
          if (src.data[i + 3] === 0) continue;
          this._px(X + x, Y + y, [src.data[i], src.data[i + 1], src.data[i + 2], src.data[i + 3]], o.alpha);
        }
      }
      return this;
    }

    crop(x, y, w, h) {
      const s = new SurfaceHD(w, h);
      for (let j = 0; j < s.ph; j++) {
        for (let i = 0; i < s.pw; i++) {
          const X = x * D + i, Y = y * D + j;
          if (X < 0 || Y < 0 || X >= this.pw || Y >= this.ph) continue;
          const a = (Y * this.pw + X) * 4, b = (j * s.pw + i) * 4;
          for (let k = 0; k < 4; k++) s.data[b + k] = this.data[a + k];
        }
      }
      return s;
    }

    isEmpty() {
      for (let i = 3; i < this.data.length; i += 4) if (this.data[i]) return false;
      return true;
    }

    clone() {
      const s = new SurfaceHD(this.w, this.h);
      s.data.set(this.data);
      return s;
    }

    toCanvas() {
      const cv = document.createElement('canvas');
      cv.width = this.pw; cv.height = this.ph;
      cv.getContext('2d').putImageData(new ImageData(this.data, this.pw, this.ph), 0, 0);
      return cv;
    }
  }

  PP.SurfaceHD = SurfaceHD;
  PP.textures = TEX; // eigene Materialien: PixelPainter.textures.meineRampe = (u, v) => …

  /** fn mit anderer Zeichendichte ausführen (1 = normal, 2 = HD). */
  PP.withDensity = function (d, fn) {
    const prev = PP.Surface.impl;
    PP.Surface.impl = d > 1 ? SurfaceHD : null;
    try { return fn(); } finally { PP.Surface.impl = prev; }
  };
})();

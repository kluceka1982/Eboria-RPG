/*
 * PixelPainter – Zeichenprimitive auf Pixelebene (ohne Antialiasing).
 *
 * Eine Surface ist ein RGBA-Puffer. Formen (Ellipse, Kapsel, Rechteck, Polygon)
 * werden mit einer Materialrampe und der globalen Lichtrichtung schattiert:
 * so entstehen Volumen, Kernschatten, Reflexlicht und Glanzpunkte wie bei
 * handgepixelten Sprites der 32-Bit-Ära. Danach sorgt outline() für eine
 * selektive, farbige Kontur.
 */
(function () {
  'use strict';

  const { C, Palette } = Eboria.Shared;

  // Lichtvektor normalisieren
  const L = (function () {
    const [x, y, z] = C.LIGHT;
    const len = Math.hypot(x, y, z);
    return [x / len, y / len, z / len];
  })();
  const LXY = Math.hypot(L[0], L[1]);

  /* ---------- Rauschen für Texturen ---------- */
  function latticeHash(ix, iy, seed) {
    let h = (ix * 374761393 + iy * 668265263 + seed * 2246822519) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  /** Value-Noise in [0,1], kachelbar über `period` (in Gitterzellen). */
  function valueNoise(x, y, seed, period) {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const p = period || 0;
    const w = (v) => (p ? ((v % p) + p) % p : v);
    const a = latticeHash(w(x0), w(y0), seed), b = latticeHash(w(x0 + 1), w(y0), seed);
    const c = latticeHash(w(x0), w(y0 + 1), seed), d = latticeHash(w(x0 + 1), w(y0 + 1), seed);
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
  }

  class Surface {
    constructor(w, h) {
      // Innerhalb von PixelPainter.withDensity(2, …) entsteht eine SurfaceHD
      if (Surface.impl) return new Surface.impl(w, h);
      this.w = w | 0;
      this.h = h | 0;
      this.data = new Uint8ClampedArray(this.w * this.h * 4);
    }

    inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }

    alphaAt(x, y) {
      x |= 0; y |= 0;
      return this.inside(x, y) ? this.data[(y * this.w + x) * 4 + 3] : 0;
    }

    get(x, y) {
      x |= 0; y |= 0;
      if (!this.inside(x, y)) return [0, 0, 0, 0];
      const i = (y * this.w + x) * 4, d = this.data;
      return [d[i], d[i + 1], d[i + 2], d[i + 3]];
    }

    /** Pixel setzen; Farben mit Alpha < 255 werden über den Bestand geblendet. */
    set(x, y, c, alpha) {
      x = Math.floor(x); y = Math.floor(y);
      if (!this.inside(x, y) || !c) return;
      const i = (y * this.w + x) * 4, d = this.data;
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

    erase(x, y) {
      x |= 0; y |= 0;
      if (this.inside(x, y)) this.data[(y * this.w + x) * 4 + 3] = 0;
    }

    /** Pixel um n Rampenstufen aufhellen/abdunkeln (nur wo schon etwas ist). */
    shift(x, y, ramp, delta) {
      const a = this.alphaAt(x, y);
      if (!a) return;
      const r = Palette.ramp(ramp);
      const c = this.get(x, y);
      // nächste Rampenstufe suchen
      let best = 0, bd = 1e9;
      for (let k = 0; k < r.length; k++) {
        const dd = Math.abs(r[k][0] - c[0]) + Math.abs(r[k][1] - c[1]) + Math.abs(r[k][2] - c[2]);
        if (dd < bd) { bd = dd; best = k; }
      }
      this.set(x, y, r[Math.max(0, Math.min(r.length - 1, best + delta))]);
    }

    /* ---------- Schattierung ---------- */

    /** Normalenvektor → Rampenindex (Licht oben links, Reflexlicht am Rand). */
    static shadeIndex(nx, ny, nz, n, o) {
      const lit = nx * L[0] + ny * L[1] + nz * L[2];
      const contrast = o.contrast == null ? 1 : o.contrast;
      let v = 0.5 + 0.58 * lit * contrast;
      let idx = Math.floor(v * n);
      if (o.rim !== false) {
        // Reflexlicht: schmaler, leicht aufgehellter Saum auf der Schattenseite
        const edge = Math.hypot(nx, ny);
        const away = -(nx * L[0] + ny * L[1]) / LXY;
        if (edge > 0.84 && away > 0.55) idx += 1;
      }
      if (o.spec !== false && lit > 0.93) idx = n - 1; // Glanzpunkt
      idx += o.bias || 0;
      const lo = o.min == null ? 0 : o.min;
      const hi = o.max == null ? n - 1 : o.max;
      return idx < lo ? lo : idx > hi ? hi : idx;
    }

    _put(x, y, ramp, idx, o) {
      if (o.onlyOpaque && !this.alphaAt(x, y)) return;
      if (o.onlyEmpty && this.alphaAt(x, y)) return;
      this.set(x, y, ramp[idx], o.alpha);
    }

    /** Gefüllte, kugelig schattierte Ellipse. */
    fillEllipse(cx, cy, rx, ry, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName), n = ramp.length;
      rx = Math.max(0.5, rx); ry = Math.max(0.5, ry);
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
          const d = dx * dx + dy * dy;
          if (d > 1) continue;
          const idx = o.index != null ? o.index : Surface.shadeIndex(dx, dy, Math.sqrt(1 - d), n, o);
          this._put(x, y, ramp, idx, o);
        }
      }
      return this;
    }

    /** Kapsel (Segment mit Radius, optional verjüngt) – ideal für Gliedmaßen, Äste, Klingen. */
    fillCapsule(x0, y0, x1, y1, r0, r1, rampName, o) {
      o = o || {};
      if (r1 == null) r1 = r0;
      const ramp = Palette.ramp(rampName), n = ramp.length;
      const rmax = Math.max(r0, r1) + 1;
      const minX = Math.floor(Math.min(x0, x1) - rmax), maxX = Math.ceil(Math.max(x0, x1) + rmax);
      const minY = Math.floor(Math.min(y0, y1) - rmax), maxY = Math.ceil(Math.max(y0, y1) + rmax);
      const vx = x1 - x0, vy = y1 - y0, len2 = vx * vx + vy * vy || 1e-6;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5, py = y + 0.5;
          let t = ((px - x0) * vx + (py - y0) * vy) / len2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const qx = x0 + vx * t, qy = y0 + vy * t;
          const r = Math.max(0.5, r0 + (r1 - r0) * t);
          const ddx = px - qx, ddy = py - qy;
          const dist = Math.hypot(ddx, ddy);
          if (dist > r + 0.2) continue;
          const nx = ddx / (r + 0.2), ny = ddy / (r + 0.2);
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          const idx = o.index != null ? o.index : Surface.shadeIndex(nx, ny, nz, n, o);
          this._put(x, y, ramp, idx, o);
        }
      }
      return this;
    }

    /**
     * Rechteck. o.shade: 'flat' (o.index), 'cylV' / 'cylH' (zylindrisch),
     * 'bevel' (Fase: hell oben/links, dunkel unten/rechts), 'grad' (o.top → o.bottom).
     */
    fillRect(x, y, w, h, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName), n = ramp.length;
      const shade = o.shade || (o.index != null ? 'flat' : 'cylV');
      const base = o.index != null ? o.index : Math.floor(n / 2);
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          let idx = base;
          if (shade === 'cylV' || shade === 'cylH') {
            const t = shade === 'cylV' ? (i + 0.5) / w : (j + 0.5) / h;
            const nn = t * 2 - 1;
            const nz = Math.sqrt(Math.max(0, 1 - nn * nn));
            idx = shade === 'cylV'
              ? Surface.shadeIndex(nn, 0, nz, n, o)
              : Surface.shadeIndex(0, nn, nz, n, o);
          } else if (shade === 'bevel') {
            const bw = o.bevel || 1;
            if (j < bw || i < bw) idx = base + 1;
            if (j >= h - bw || i >= w - bw) idx = base - 1;
            if (j < bw && i < bw) idx = base + 2;
            idx += o.bias || 0;
          } else if (shade === 'grad') {
            const t = h > 1 ? j / (h - 1) : 0;
            idx = Math.round(o.top + (o.bottom - o.top) * t);
          } else {
            idx = base + (o.bias || 0);
          }
          idx = Math.max(0, Math.min(n - 1, idx));
          this._put(x + i, y + j, ramp, idx, o);
        }
      }
      return this;
    }

    /** Polygon (Scanline, gerade-ungerade-Regel). Schattierung: flat oder Lichtverlauf. */
    fillPoly(pts, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName), n = ramp.length;
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (const [px, py] of pts) {
        if (px < minX) minX = px; if (px > maxX) maxX = px;
        if (py < minY) minY = py; if (py > maxY) maxY = py;
      }
      const bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
      for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
        const sy = y + 0.5;
        const xs = [];
        for (let k = 0, m = pts.length; k < m; k++) {
          const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % m];
          if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) {
            xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
          }
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) {
            let idx;
            if (o.index != null) idx = o.index + (o.bias || 0);
            else {
              // Pseudo-Volumen: horizontal zylindrisch + vertikaler Lichtabfall
              const nx = ((x + 0.5 - minX) / bw) * 2 - 1;
              const ny = (((sy - minY) / bh) * 2 - 1) * (o.vertical == null ? 0.6 : o.vertical);
              const nz = Math.sqrt(Math.max(0, 1 - nx * nx * 0.7 - ny * ny));
              idx = Surface.shadeIndex(nx * 0.85, ny, nz, n, Object.assign({ rim: o.rim }, o));
            }
            idx = Math.max(0, Math.min(n - 1, idx));
            this._put(x, y, ramp, idx, o);
          }
        }
      }
      return this;
    }

    /** Bresenham-Linie in fester Farbe. */
    line(x0, y0, x1, y1, c, alpha) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        this.set(x0, y0, c, alpha);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
      return this;
    }

    /** Textur per Value-Noise: Rampenindex = base ± spread. */
    noiseFill(x, y, w, h, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName), n = ramp.length;
      // o.tile (z. B. 32): Rauschen kachelbar machen – scale muss die Kachelgröße teilen
      const scale = o.scale || 8, seed = o.seed || 1, spread = o.spread == null ? 2 : o.spread;
      const base = o.base == null ? Math.floor(n / 2) : o.base;
      const p1 = o.tile ? o.tile / scale : 0, p2 = o.tile ? o.tile / (scale / 2) : 0;
      const rnd = Eboria.Shared.Util.rng(o.grainSeed || seed * 7 + 3);
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const v = valueNoise((x + i) / scale, (y + j) / scale, seed, p1) * 0.7 +
                    valueNoise((x + i) / (scale / 2), (y + j) / (scale / 2), seed + 17, p2) * 0.3;
          let idx = base + Math.round((v - 0.5) * 2 * spread + (rnd() - 0.5) * (o.grain || 0.6));
          idx = Math.max(o.min || 0, Math.min(o.max == null ? n - 1 : o.max, idx));
          this._put(x + i, y + j, ramp, idx, o);
        }
      }
      return this;
    }

    /** Streut einzelne Pixel (Körnung, Funken, Moosflecken). */
    speckle(x, y, w, h, rampName, o) {
      o = o || {};
      const ramp = Palette.ramp(rampName);
      const rnd = Eboria.Shared.Util.rng(o.seed || 9);
      const count = Math.round(w * h * (o.density || 0.05));
      const idxs = o.indices || [Math.floor(ramp.length / 2)];
      for (let k = 0; k < count; k++) {
        const px = x + Math.floor(rnd() * w), py = y + Math.floor(rnd() * h);
        const idx = idxs[Math.floor(rnd() * idxs.length)];
        this._put(px, py, ramp, Math.max(0, Math.min(ramp.length - 1, idx)), o);
      }
      return this;
    }

    /**
     * Selektive Outline: transparente Pixel neben deckenden Pixeln bekommen
     * eine stark abgedunkelte Version der Nachbarfarbe (kein reines Schwarz).
     */
    outline(o) {
      o = o || {};
      const f = o.factor == null ? 0.32 : o.factor;
      const src = new Uint8ClampedArray(this.data);
      const w = this.w, h = this.h;
      const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[(y * w + x) * 4 + 3]);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (at(x, y) >= 128) continue;
          let nb = -1;
          if (at(x, y + 1) >= 128) nb = ((y + 1) * w + x) * 4;
          else if (at(x, y - 1) >= 128) nb = ((y - 1) * w + x) * 4;
          else if (at(x - 1, y) >= 128) nb = (y * w + x - 1) * 4;
          else if (at(x + 1, y) >= 128) nb = (y * w + x + 1) * 4;
          if (nb < 0) continue;
          const i = (y * w + x) * 4;
          const c = o.color || [src[nb] * f, src[nb + 1] * f, src[nb + 2] * f];
          this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2];
          this.data[i + 3] = 255;
        }
      }
      return this;
    }

    /** Andere Surface hineinkopieren (optional gespiegelt / mit Alpha). */
    draw(src, dx, dy, o) {
      o = o || {};
      for (let y = 0; y < src.h; y++) {
        for (let x = 0; x < src.w; x++) {
          const sx = o.flipX ? src.w - 1 - x : x;
          const i = (y * src.w + sx) * 4;
          if (src.data[i + 3] === 0) continue;
          this.set(dx + x, dy + y, [src.data[i], src.data[i + 1], src.data[i + 2], src.data[i + 3]], o.alpha);
        }
      }
      return this;
    }

    crop(x, y, w, h) {
      const s = new Surface(w, h);
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          if (!this.inside(x + i, y + j)) continue;
          const a = ((y + j) * this.w + x + i) * 4, b = (j * w + i) * 4;
          s.data[b] = this.data[a]; s.data[b + 1] = this.data[a + 1];
          s.data[b + 2] = this.data[a + 2]; s.data[b + 3] = this.data[a + 3];
        }
      }
      return s;
    }

    isEmpty() {
      for (let i = 3; i < this.data.length; i += 4) if (this.data[i]) return false;
      return true;
    }

    clone() {
      const s = new Surface(this.w, this.h);
      s.data.set(this.data);
      return s;
    }

    toCanvas() {
      const cv = document.createElement('canvas');
      cv.width = this.w; cv.height = this.h;
      const ctx = cv.getContext('2d');
      ctx.putImageData(new ImageData(this.data, this.w, this.h), 0, 0);
      return cv;
    }
  }

  Surface.impl = null; // siehe pixel-painter-hd.js

  Eboria.Shared.PixelPainter = { Surface, valueNoise, LIGHT: L };
})();

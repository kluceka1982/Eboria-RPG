/*
 * Lighting – Dunkelheit + Lichtquellen im 32-Bit-Stil.
 *
 * Die Lichtkarte wird in halber Auflösung berechnet (2×2-Pixelblöcke),
 * in Stufen quantisiert und mit einer 4×4-Bayer-Matrix gedithert – wie bei
 * PSX-Spielen. Ergebnis: harte, pixelige Lichtringe statt weicher Verläufe.
 * Zusätzlich gibt es einen additiven Glüh-Layer in der Lichtfarbe.
 *
 * Licht: { x, y, radius, color:[r,g,b], intensity, flicker }
 */
(function () {
  'use strict';

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);
  const AMBIENT_COLOR = [7, 5, 16];

  /** Flackerfaktor einer Lichtquelle (1 = ruhig); auch für PixiScene. */
  function flicker(L, time) {
    return L.flicker ? 1 + L.flicker * (Math.sin(time * 9.1 + L.x) * 0.5 + Math.sin(time * 23.7 + L.y) * 0.35) : 1;
  }

  class LightLayer {
    constructor(w, h, scale) {
      this.w = w; this.h = h;
      this.scale = scale || 2;
      this.lw = Math.ceil(w / this.scale); this.lh = Math.ceil(h / this.scale);
      this.steps = 6;
      this.lum = new Float32Array(this.lw * this.lh);
      this.cr = new Float32Array(this.lw * this.lh);
      this.cg = new Float32Array(this.lw * this.lh);
      this.cb = new Float32Array(this.lw * this.lh);
      if (typeof document !== 'undefined') {
        this.dark = document.createElement('canvas');
        this.dark.width = this.lw; this.dark.height = this.lh;
        this.darkCtx = this.dark.getContext('2d');
        this.darkImg = this.darkCtx.createImageData(this.lw, this.lh);
        this.glow = document.createElement('canvas');
        this.glow.width = this.lw; this.glow.height = this.lh;
        this.glowCtx = this.glow.getContext('2d');
        this.glowImg = this.glowCtx.createImageData(this.lw, this.lh);
      }
    }

    /** Lichtkarte berechnen. ambient: 0 (hell) … 1 (finster). */
    render(ambient, lights, time) {
      const { lw, lh, scale, lum, cr, cg, cb, steps } = this;
      lum.fill(0); cr.fill(0); cg.fill(0); cb.fill(0);
      for (const L of lights) {
        if (!L || !(L.radius > 0)) continue;
        const fl = flicker(L, time);
        const inten = (L.intensity == null ? 1 : L.intensity) * fl;
        const r = (L.radius * (L.flicker ? 0.97 + 0.03 * fl : 1)) / scale;
        const cx = L.x / scale, cy = L.y / scale;
        const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(lw - 1, Math.ceil(cx + r));
        const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(lh - 1, Math.ceil(cy + r));
        const col = L.color || [255, 200, 140];
        const glow = L.glow == null ? 0.22 : L.glow;
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
            if (d >= 1) continue;
            const f = (1 - d) * (1 - d * 0.35);
            const i = y * lw + x;
            lum[i] += f * inten;
            const g = f * f * inten * glow;
            cr[i] += col[0] * g; cg[i] += col[1] * g; cb[i] += col[2] * g;
          }
        }
      }
      if (!this.dark) return;
      const dd = this.darkImg.data, gd = this.glowImg.data;
      for (let y = 0; y < lh; y++) {
        for (let x = 0; x < lw; x++) {
          const i = y * lw + x, p = i * 4;
          const b = BAYER[(y & 3) * 4 + (x & 3)];
          let q = Math.floor(Math.min(1, lum[i]) * steps + b + 0.5) / steps;
          if (q < 0) q = 0; else if (q > 1) q = 1;
          dd[p] = AMBIENT_COLOR[0]; dd[p + 1] = AMBIENT_COLOR[1]; dd[p + 2] = AMBIENT_COLOR[2];
          dd[p + 3] = Math.round(255 * ambient * (1 - q));
          const gq = (v) => Math.min(255, Math.floor(v / 12 + b) * 12);
          gd[p] = gq(cr[i]); gd[p + 1] = gq(cg[i]); gd[p + 2] = gq(cb[i]); gd[p + 3] = 255;
        }
      }
      this.darkCtx.putImageData(this.darkImg, 0, 0);
      this.glowCtx.putImageData(this.glowImg, 0, 0);
    }

    /** Auf das Spielfeld legen (ohne Weichzeichnung skaliert). */
    draw(ctx, x, y) {
      if (!this.dark) return;
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.dark, x, y, this.lw * this.scale, this.lh * this.scale);
      const prev = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.glow, x, y, this.lw * this.scale, this.lh * this.scale);
      ctx.globalCompositeOperation = prev;
      ctx.imageSmoothingEnabled = prevSmooth;
    }
  }

  Eboria.Shared.Lighting = { LightLayer, flicker };
})();

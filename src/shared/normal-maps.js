/*
 * NormalMaps – leitet aus einer fertigen Grafik ab, wohin ihre Oberfläche zeigt
 * und welche Stellen selbst leuchten. PixiScene beleuchtet Figuren damit von der
 * richtigen Seite. Funktioniert mit jeder PNG, Zusatzdateien sind nicht nötig.
 *
 * Kodierung je Pixel:
 *   R, G  Richtung x/y (128 = zum Betrachter)
 *   B     Art: 0 Boden (Relief berechnet der Shader), 64 Wasser,
 *         128–255 Figur/Objekt, darüber hinaus Leuchtkraft 0–1
 *   A     255 = gilt, 0 = durchsichtig
 */
(function () {
  'use strict';

  const ROUND = 7;      // Breite der Rundung am Umriss (HD-Pixel)
  const DETAIL = 0.011; // Einfluss der Helligkeit (Falten, Kanten)
  const CODE = { GROUND: 0, WATER: 64, SPRITE: 128 };

  function makeCanvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    return [cv, cv.getContext('2d')];
  }

  function pixels(canvas) {
    return canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
  }

  /** Leuchtkraft 0–1. warm: Glut/Feuer/Fensterlicht, cold: violette Runen und Augen. */
  function glowOf(r, g, b, warm, cold) {
    if (warm && r > 200 && r > b * 1.7 && r - g > 18) return Math.min(1, (r - 165) / 80);
    if (cold && b > 150 && b > g * 1.3 && r > g) return Math.min(1, (b - 110) / 110);
    return 0;
  }

  const NormalMaps = {
    CODE,
    pixels,

    /** Normalen einer Figur. o = { flip, warm, cold } */
    sprite(canvas, o) {
      const w = canvas.width, h = canvas.height;
      const src = pixels(canvas);
      const [cv, ctx] = makeCanvas(w, h);
      const img = ctx.createImageData(w, h), dst = img.data;
      const solid = (i) => src[i * 4 + 3] >= 150;

      // Abstand zum Umriss (Chamfer, zwei Durchläufe)
      const dist = new Float32Array(w * h);
      const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : dist[y * w + x]);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        dist[i] = solid(i) ? Math.min(ROUND, at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41) : 0;
      }
      for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
        const i = y * w + x;
        if (dist[i]) dist[i] = Math.min(dist[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41);
      }
      // Wölbung: Viertelkreis vom Rand zur Mitte
      const height = new Float32Array(w * h);
      for (let i = 0; i < height.length; i++) { const t = 1 - dist[i] / ROUND; height[i] = Math.sqrt(Math.max(0, 1 - t * t)); }
      const H = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : height[y * w + x]);
      const lum = (x, y, fallback) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return fallback;
        const i = y * w + x;
        return solid(i) ? src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11 : fallback;
      };
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!solid(i)) continue;
          const c = lum(x, y, 0);
          let nx = (H(x - 2, y) - H(x + 2, y)) * 0.9 - (lum(x - 1, y, c) - lum(x + 1, y, c)) * DETAIL * 0.6;
          let ny = (H(x, y - 2) - H(x, y + 2)) * 0.9 - (lum(x, y - 1, c) - lum(x, y + 1, c)) * DETAIL * 0.6;
          const len = Math.hypot(nx, ny);
          if (len > 1) { nx /= len; ny /= len; }
          const k = (y * w + (o.flip ? w - 1 - x : x)) * 4, s = i * 4;
          dst[k] = 128 + Math.round((o.flip ? -nx : nx) * 127);
          dst[k + 1] = 128 + Math.round(ny * 127);
          dst[k + 2] = CODE.SPRITE + Math.round(glowOf(src[s], src[s + 1], src[s + 2], o.warm, o.cold) * 127);
          dst[k + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return cv;
    },

    /** Tile: 'flat' deckt Figuren dahinter ab, 'water' markiert Wasser, 'glow' nur leuchtende Pixel. */
    tile(canvas, mode) {
      const w = canvas.width, h = canvas.height;
      const src = pixels(canvas);
      const [cv, ctx] = makeCanvas(w, h);
      const img = ctx.createImageData(w, h), dst = img.data;
      for (let i = 0; i < src.length; i += 4) {
        if (src[i + 3] < 128) continue;
        let code = CODE.GROUND;
        if (mode === 'water') code = CODE.WATER;
        else if (mode === 'glow') {
          const g = glowOf(src[i], src[i + 1], src[i + 2], true, true);
          if (!g) continue;
          code = CODE.SPRITE + Math.round(g * 127);
        }
        dst[i] = dst[i + 1] = 128; dst[i + 2] = code; dst[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return cv;
    },
  };

  Eboria.Shared.NormalMaps = NormalMaps;
})();

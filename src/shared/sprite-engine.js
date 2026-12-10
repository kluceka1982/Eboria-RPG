/*
 * SpriteEngine – Verwaltung aller Grafiken.
 *  - Sheet: benannte Animationen (Liste von Canvas-Frames) + Ursprungspunkt (Füße)
 *  - Cache für gespiegelte Frames und weiße Treffer-Silhouetten
 *  - PNG-Override: eigene Bilder aus assets/ ersetzen generierte Grafiken
 *  - HD: jeder Frame kann eine doppelt so große Fassung haben (nur der
 *    PixiJS-Renderer fragt danach; Canvas-Grafik und Editor-Raster nutzen 1×)
 */
(function () {
  'use strict';

  const registry = new Map();
  const originals = new Map(); // erste (generierte) Fassung je Name, auch nach PNG-Ersatz
  const flipCache = new WeakMap();
  const silCache = new WeakMap();
  const hdCache = new WeakMap();  // 1×-Canvas → 2×-Canvas

  /** Kantenglättendes Verdoppeln (Scale2x): keine Mischfarben, schräge Kanten werden feiner. */
  function scale2x(canvas) {
    const w = canvas.width, h = canvas.height;
    const out = document.createElement('canvas');
    out.width = w * 2; out.height = h * 2;
    const octx = out.getContext('2d');
    try {
      const src = new Uint32Array(canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data.buffer);
      const img = octx.createImageData(w * 2, h * 2), dst = new Uint32Array(img.data.buffer);
      const at = (x, y) => src[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const p = src[y * w + x], a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1);
          const i = y * 2 * w * 2 + x * 2;
          dst[i] = c === a && c !== d && a !== b ? a : p;
          dst[i + 1] = a === b && a !== c && b !== d ? b : p;
          dst[i + w * 2] = d === c && d !== b && c !== a ? c : p;
          dst[i + w * 2 + 1] = b === d && b !== a && d !== c ? d : p;
        }
      }
      octx.putImageData(img, 0, 0);
    } catch (e) { // gesperrte Pixel (file://): einfach vergrößern
      octx.imageSmoothingEnabled = false;
      octx.drawImage(canvas, 0, 0, w * 2, h * 2);
    }
    return out;
  }

  class Sheet {
    /** @param {{frameW:number, frameH:number, ox:number, oy:number}} o  ox/oy = Fußpunkt im Frame */
    constructor(o) {
      this.frameW = o.frameW;
      this.frameH = o.frameH;
      this.ox = o.ox;
      this.oy = o.oy;
      this.anims = {};
    }
    add(name, frames) { this.anims[name] = frames; return this; }
    has(name) { return !!(this.anims[name] && this.anims[name].length); }
    frames(name) { return this.anims[name] || []; }
    frame(name, i) {
      const f = this.anims[name];
      if (!f || !f.length) return null;
      return f[((i % f.length) + f.length) % f.length];
    }
  }

  const SpriteEngine = {
    Sheet,

    register(name, sprite) {
      if (!originals.has(name)) originals.set(name, sprite);
      registry.set(name, sprite);
      return sprite;
    },
    get(name) { return registry.get(name) || null; },
    /** Generierte Fassung (vor PNG-Ersatz) – z. B. für Pixel-Auswertungen unter file://. */
    original(name) { return originals.get(name) || null; },
    has(name) { return registry.has(name); },
    names() { return Array.from(registry.keys()); },

    /** HD-Fassung (doppelte Größe) eines Frames; ohne eigene wird sie per Scale2x erzeugt. */
    hd(canvas) {
      let c = hdCache.get(canvas);
      if (!c) { c = scale2x(canvas); hdCache.set(canvas, c); }
      return c;
    },
    setHd(canvas, hdCanvas) { hdCache.set(canvas, hdCanvas); },

    /** Bild zeichnen; auf HD-Flächen (ctx.eboriaHd, z. B. HUD) in der HD-Fassung. */
    blit(ctx, canvas, x, y) {
      if (ctx.eboriaHd) ctx.drawImage(SpriteEngine.hd(canvas), x, y, canvas.width, canvas.height);
      else ctx.drawImage(canvas, x, y);
    },

    /** Horizontal gespiegelte Kopie (gecacht). */
    flip(canvas) {
      let f = flipCache.get(canvas);
      if (!f) {
        f = document.createElement('canvas');
        f.width = canvas.width; f.height = canvas.height;
        const ctx = f.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(canvas, 0, 0);
        flipCache.set(canvas, f);
      }
      return f;
    },

    /**
     * Einfarbige Silhouette für Treffer-Blitze. Verwendet Composite-Operationen
     * statt getImageData, damit es auch mit PNGs unter file:// funktioniert.
     */
    silhouette(canvas, color) {
      color = color || '#ffffff';
      let byColor = silCache.get(canvas);
      if (!byColor) { byColor = {}; silCache.set(canvas, byColor); }
      if (!byColor[color]) {
        const s = document.createElement('canvas');
        s.width = canvas.width; s.height = canvas.height;
        const ctx = s.getContext('2d');
        ctx.drawImage(canvas, 0, 0);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, s.width, s.height);
        byColor[color] = s;
      }
      return byColor[color];
    },

    /**
     * Passenden Frame für eine Figur wählen.
     * Gesucht wird `${anim}_${richtung}`, dann `${anim}`, dann Idle/Move.
     * Seitenansichten sind nach rechts gezeichnet und werden für links gespiegelt.
     * progress (0–1, optional) wählt den Frame anteilig – unabhängig davon, wie
     * viele Frames die Animation hat (z. B. eigene PNGs mit weniger Frames).
     */
    actorFrame(sheet, anim, facing, frameIndex, progress) {
      if (!sheet) return null;
      const dir = facing === 'left' || facing === 'right' ? 'side' : facing;
      const candidates = [
        [anim + '_' + facing, false],
        [anim + '_' + dir, facing === 'left'],
        [anim, facing === 'left'],
        ['idle_' + dir, facing === 'left'],
        ['idle', facing === 'left'],
        ['move', facing === 'left'],
      ];
      for (const [name, flip] of candidates) {
        if (sheet.has(name)) {
          const n = sheet.frames(name).length;
          const c = sheet.frame(name, progress == null ? frameIndex : Math.min(n - 1, Math.floor(progress * n)));
          return { canvas: flip ? SpriteEngine.flip(c) : c, src: c, flip, ox: flip ? sheet.frameW - sheet.ox : sheet.ox, oy: sheet.oy, count: sheet.frames(name).length };
        }
      }
      return null;
    },

    /** Bild laden; liefert null statt Fehler, damit generierte Grafik als Fallback bleibt. */
    loadImage(path) {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => { console.warn('[SpriteEngine] Bild nicht gefunden, nutze generierte Grafik:', path); resolve(null); };
        img.src = path;
      });
    },

    /** Einzelbild als Canvas. */
    canvasFromImage(img, sx, sy, w, h) {
      const cv = document.createElement('canvas');
      cv.width = w || img.width; cv.height = h || img.height;
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, sx || 0, sy || 0, cv.width, cv.height, 0, 0, cv.width, cv.height);
      return cv;
    },

    /**
     * Spritesheet aus PNG schneiden.
     * def = { frameW, frameH, ox, oy, anims: { walk_down: [zeile, anzahl], ... } }
     */
    sheetFromImage(img, def) {
      const sheet = new Sheet({ frameW: def.frameW, frameH: def.frameH, ox: def.ox, oy: def.oy });
      for (const [name, spec] of Object.entries(def.anims || {})) {
        const [row, count] = spec;
        const frames = [];
        for (let i = 0; i < count; i++) {
          frames.push(SpriteEngine.canvasFromImage(img, i * def.frameW, row * def.frameH, def.frameW, def.frameH));
        }
        sheet.add(name, frames);
      }
      return sheet;
    },

    /**
     * Optionales PNG-Override für einen registrierten Namen.
     * spec.image = Pfad; bei Sheets zusätzlich frameW/frameH/ox/oy/anims.
     */
    async applyOverride(name, spec) {
      if (!spec || !spec.image) return false;
      const img = await SpriteEngine.loadImage(spec.image);
      if (!img) return false;
      if (spec.anims) SpriteEngine.register(name, SpriteEngine.sheetFromImage(img, spec));
      else SpriteEngine.register(name, SpriteEngine.canvasFromImage(img));
      return true;
    },
  };

  Eboria.Shared.SpriteEngine = SpriteEngine;
})();

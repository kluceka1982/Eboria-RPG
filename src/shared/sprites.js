/*
 * Sprites – registriert alle Grafiken beim Start:
 *  - Figuren aus data/characters.js (CharacterRig)
 *  - Gegner aus data/entity-types.js (CharacterRig oder CreatureGen)
 *  - Objekte (Trank, Truhe, Kohlebecken), HUD-Icons, Schwerthieb, Schatten
 * Alles wird über SpriteEngine.get(name) abgerufen. PNG-Overrides siehe docs/ASSETS.md.
 */
(function () {
  'use strict';

  const { Palette, SpriteEngine, CharacterRig, CreatureGen, Util } = Eboria.Shared;
  const { Surface } = Eboria.Shared.PixelPainter;
  const DEG = Math.PI / 180;

  /* ---------------- Objekte ---------------- */

  const OBJECTS = {
    potion() {
      const sheet = new SpriteEngine.Sheet({ frameW: 16, frameH: 22, ox: 8, oy: 20 });
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const S = new Surface(16, 22);
        S.fillRect(6, 3, 4, 3, 'wood', { shade: 'cylV' });                       // Korken
        S.fillCapsule(8, 6, 8, 9, 2, 2, 'glass', { alpha: 0.85 });               // Hals
        S.fillEllipse(8, 14, 6, 5.5, 'glass', { alpha: 0.7 });                   // Kolben
        S.fillEllipse(8, 15.5, 5, 3.8, 'blood', { bias: 1 });                    // Inhalt
        S.fillRect(4, 13, 8, 1, 'blood', { index: 6, onlyOpaque: true, alpha: 0.7 });
        S.outline({ factor: 0.3 });
        const g = Palette.color('glass', 5);
        S.set(5, 11, g); S.set(5, 12, g); S.set(6, 10, g);                       // Glanz
        if (f === 1 || f === 2) S.set(10, 15 - f, Palette.color('blood', 6));     // Blubbern
        frames.push(S.toCanvas());
      }
      return sheet.add('idle', frames);
    },

    chest() {
      const sheet = new SpriteEngine.Sheet({ frameW: 32, frameH: 32, ox: 16, oy: 29 });
      const make = (open) => {
        const S = new Surface(32, 32);
        S.fillEllipse(17, 29, 13, 2.5, 'clothDark', { index: 0, alpha: 0.5 });
        S.fillRect(4, 15, 24, 13, 'wood', { shade: 'bevel', index: 3 });          // Korpus
        for (let y = 18; y < 28; y += 4) for (let x = 5; x < 27; x++) S.shift(x, y, 'wood', -1);
        if (open) {
          S.fillRect(5, 12, 22, 5, 'wood', { index: 0 });                        // dunkles Innere
          S.fillRect(4, 5, 24, 8, 'wood', { shade: 'cylH', bias: -1 });          // aufgeklappter Deckel
          S.fillRect(9, 13, 14, 2, 'gold', { shade: 'cylV' });                   // Glanz im Inneren
        } else {
          S.fillRect(4, 8, 24, 8, 'wood', { shade: 'cylH' });                    // gewölbter Deckel
        }
        for (const bx of [7, 23]) S.fillRect(bx, open ? 5 : 8, 3, open ? 23 : 20, 'iron', { shade: 'cylV' }); // Eisenbänder
        if (!open) S.fillRect(14, 13, 5, 6, 'gold', { shade: 'bevel', index: 4 });      // Schloss
        S.outline({ factor: 0.3 });
        if (!open) S.set(16, 16, Palette.color('gold', 0));
        return S.toCanvas();
      };
      sheet.add('closed', [make(false)]);
      sheet.add('open', [make(true)]);
      return sheet;
    },

    brazier() {
      const sheet = new SpriteEngine.Sheet({ frameW: 32, frameH: 48, ox: 16, oy: 45 });
      const base = new Surface(32, 48);
      base.fillEllipse(17, 45, 11, 2.5, 'clothDark', { index: 0, alpha: 0.5 });
      for (const [x0, x1] of [[10, 7], [22, 25], [16, 16]]) base.fillCapsule(x0, 30, x1, 44, 1.4, 1.1, 'iron');
      base.fillEllipse(16, 28, 11, 5, 'iron', { contrast: 1.2 });
      base.fillEllipse(16, 26.5, 8.5, 2.6, 'ember', { index: 2 });
      base.speckle(9, 25, 15, 3, 'ember', { seed: 3, density: 0.4, indices: [4, 5, 6], onlyOpaque: true });
      base.outline({ factor: 0.3 });
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const S = base.clone();
        const rnd = Util.rng(100 + f * 13);
        // Flammenzungen in Schichten: außen dunkelrot, innen hellgelb
        const layers = [[8, 15, 2], [6, 11, 4], [4, 7, 6]];
        for (const [w, h, idx] of layers) {
          const pts = [[16 - w, 26]];
          const tips = 3;
          for (let i = 0; i <= tips; i++) {
            const x = 16 - w + (2 * w * i) / tips;
            pts.push([x + rnd.range(-1.5, 1.5), 26 - h * rnd.range(0.6, 1.05)]);
            if (i < tips) pts.push([x + w / tips, 26 - h * 0.45]);
          }
          pts.push([16 + w, 26]);
          S.fillPoly(pts, 'ember', { index: idx });
        }
        S.set(16 + rnd.int(-3, 3), 9 + rnd.int(0, 3), Palette.color('ember', 7));
        frames.push(S.toCanvas());
      }
      return sheet.add('idle', frames);
    },

    start_marker() {
      const S = new Surface(32, 32);
      S.fillEllipse(16, 27, 9, 3, 'moss', { index: 5, alpha: 0.7 });
      S.fillCapsule(16, 26, 16, 6, 1, 1, 'iron');
      S.fillPoly([[17, 6], [27, 9], [17, 13]], 'moss', { index: 6 });
      S.outline({ factor: 0.3 });
      return S.toCanvas();
    },
  };

  /* ---------------- HUD-Icons ---------------- */

  function heart(fill) {
    const S = new Surface(16, 16);
    const draw = (ramp, o) => {
      S.fillEllipse(5, 6, 4, 4, ramp, o);
      S.fillEllipse(11, 6, 4, 4, ramp, o);
      S.fillPoly([[1.2, 7], [14.8, 7], [8, 14.5]], ramp, Object.assign({ index: o && o.index != null ? o.index : 4 }, o));
    };
    draw('clothDark', { index: 1 });
    if (fill > 0) {
      const F = new Surface(16, 16);
      F.fillEllipse(5, 6, 4, 4, 'blood');
      F.fillEllipse(11, 6, 4, 4, 'blood');
      F.fillPoly([[1.2, 7], [14.8, 7], [8, 14.5]], 'blood', { index: 3 });
      F.fillEllipse(5, 6, 4, 4, 'blood');
      for (let y = 0; y < 16; y++) for (let x = fill < 1 ? 8 : 16; x < 16; x++) F.erase(x, y);
      S.draw(F, 0, 0);
    }
    S.outline({ color: [12, 6, 8] });
    if (fill > 0) { S.set(4, 4, Palette.color('blood', 6)); S.set(5, 4, Palette.color('blood', 6)); S.set(4, 5, Palette.color('blood', 5)); }
    return S.toCanvas();
  }

  /* ---------------- Schwerthieb (3 Frames je Richtung) ---------------- */

  function slashFrames(dir) {
    const base = { down: 90, up: -90, right: 0, left: 180 }[dir];
    // Bogensegmente je Frame (relativ zur Blickrichtung)
    const arcs = [[-80, -30], [-75, 45], [-10, 80]];
    const frames = [];
    for (let f = 0; f < 3; f++) {
      const S = new Surface(72, 72);
      const [a0, a1] = arcs[f];
      for (let a = a0; a <= a1; a += 1.5) {
        const t = (a - a0) / (a1 - a0); // 0 = Schweif, 1 = Spitze
        const ang = (base + (dir === 'left' || dir === 'up' ? -a : a)) * DEG;
        const r0 = 14, r1 = 14 + 4 + t * 12;
        for (let r = r0; r <= r1; r += 0.7) {
          const edge = (r - r0) / (r1 - r0);
          const alpha = (0.25 + 0.65 * t) * (edge > 0.75 ? 1 : 0.55) * (f === 2 ? 0.7 : 1);
          const col = edge > 0.8 ? [255, 250, 230, 255] : [170, 200, 230, 255];
          S.set(36 + Math.cos(ang) * r, 36 + Math.sin(ang) * r, col, alpha);
        }
      }
      frames.push(S.toCanvas());
    }
    return frames;
  }

  /* ---------------- Schatten (halbtransparente Ellipse) ---------------- */

  const shadowCache = new Map();
  function shadow(w) {
    w = Math.max(6, Math.round(w));
    if (!shadowCache.has(w)) {
      const h = Math.max(3, Math.round(w / 3.2));
      const S = new Surface(w, h);
      S.fillEllipse(w / 2, h / 2, w / 2, h / 2, [[0, 0, 0, 255]], { index: 0 });
      // Innenbereich etwas dunkler (zweistufig statt weichem Verlauf)
      const cv = S.toCanvas();
      const out = document.createElement('canvas');
      out.width = w; out.height = h;
      const c = out.getContext('2d');
      c.globalAlpha = 0.28; c.drawImage(cv, 0, 0);
      c.globalAlpha = 0.2; c.drawImage(cv, Math.round(w * 0.15), Math.round(h * 0.2), Math.round(w * 0.7), Math.round(h * 0.6));
      shadowCache.set(w, out);
    }
    return shadowCache.get(w);
  }

  /* ---------------- Initialisierung ---------------- */

  const Sprites = {
    ready: false,

    init() {
      if (this.ready) return;
      const chars = Eboria.Data.characters || {};
      for (const [name, def] of Object.entries(chars)) {
        try { SpriteEngine.register('char:' + name, CharacterRig.build(def)); }
        catch (e) { console.error('[Sprites] Figur fehlerhaft:', name, e); }
      }
      const types = Eboria.Data.entityTypes || { enemies: {}, objects: {} };
      for (const [name, t] of Object.entries(types.enemies || {})) {
        const spec = t.sprite || {};
        try {
          let sheet;
          if (spec.character) sheet = SpriteEngine.get('char:' + spec.character);
          else sheet = CreatureGen.generate({ body: spec.body || 'beetle', seed: spec.seed || 1, ramps: spec.ramps });
          SpriteEngine.register('enemy:' + name, sheet);
        } catch (e) { console.error('[Sprites] Gegner fehlerhaft:', name, e); }
      }
      for (const [name, fn] of Object.entries(OBJECTS)) SpriteEngine.register('obj:' + name, fn());
      SpriteEngine.register('icon:heart_full', heart(1));
      SpriteEngine.register('icon:heart_half', heart(0.5));
      SpriteEngine.register('icon:heart_empty', heart(0));
      for (const d of ['down', 'up', 'left', 'right']) SpriteEngine.register('fx:slash_' + d, slashFrames(d));
      this.ready = true;
    },

    /** PNG-Overrides aus den Daten anwenden (asynchron, Fallback bleibt erhalten). */
    async applyOverrides() {
      const jobs = [];
      for (const [name, def] of Object.entries(Eboria.Data.characters || {})) if (def.override) jobs.push(SpriteEngine.applyOverride('char:' + name, def.override));
      const types = Eboria.Data.entityTypes || {};
      for (const [name, t] of Object.entries(types.enemies || {})) if (t.override) jobs.push(SpriteEngine.applyOverride('enemy:' + name, t.override));
      for (const [, t] of Object.entries(types.objects || {})) if (t.override) jobs.push(SpriteEngine.applyOverride('obj:' + t.sprite, t.override));
      await Promise.all(jobs);
    },

    /**
     * Gegner, die eine Figur verwenden (sprite.character), neu auf deren Sheet
     * zeigen lassen, nachdem PNGs geladen wurden. Eigene Overrides bleiben.
     */
    relinkAliases() {
      const types = Eboria.Data.entityTypes || {};
      for (const [name, t] of Object.entries(types.enemies || {})) {
        const ch = t.sprite && t.sprite.character;
        if (!ch || t.override) continue;
        const sheet = SpriteEngine.get('char:' + ch);
        if (sheet) SpriteEngine.register('enemy:' + name, sheet);
      }
    },

    shadow,
  };

  Eboria.Shared.Sprites = Sprites;
})();

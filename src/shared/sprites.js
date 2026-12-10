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
        if (S.hd) {
          for (const bx of [7, 23]) {
            for (const y of open ? [6, 11, 17, 21, 26] : [9, 13.5, 17, 21, 26]) {                // Nieten
              S.dot(bx + 1, y, Palette.color('iron', 7)); S.dot(bx + 1.5, y, Palette.color('iron', 5)); S.dot(bx + 1, y + 0.5, Palette.color('iron', 3)); S.dot(bx + 1.5, y + 0.5, Palette.color('iron', 1));
            }
            S.tintRect(bx - 0.5, 16, 0.5, 12, 'wood', -1.5); S.tintRect(bx + 3, 16, 0.5, 12, 'wood', -1.5);
          }
          for (const x of [4, 27]) for (const y of [16, 26]) S.fillRect(x - (x > 9 ? 1 : 0), y, 2, 2, 'iron', { shade: 'bevel', index: 4, bevel: 0.5 }); // Eckbeschläge
        }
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

    /* ---- Dorf ---- */

    barrel() {
      const sheet = new SpriteEngine.Sheet({ frameW: 24, frameH: 32, ox: 12, oy: 29 });
      const S = new Surface(24, 32);
      S.fillEllipse(13, 29, 10, 2.5, 'clothDark', { index: 0, alpha: 0.5 });
      S.fillRect(3, 9, 18, 19, 'wood', { shade: 'cylV', contrast: 1.15, grain: 'v' });
      // bauchige Mitte
      S.fillRect(2, 13, 20, 11, 'wood', { shade: 'cylV', contrast: 1.15, grain: 'v' });
      for (let x = 5; x < 20; x += 4) for (let y = 10; y < 27; y++) S.shift(x, y, 'wood', -1);
      for (const hy of [11, 25]) S.fillRect(2, hy, 20, 2, 'iron', { shade: 'cylV' });
      if (S.hd) for (const hy of [11, 25]) for (let x = 4; x < 21; x += 4) { S.dot(x, hy + 0.5, Palette.color('iron', 7)); S.dot(x + 0.5, hy + 1, Palette.color('iron', 1)); }
      S.fillEllipse(12, 9, 9, 3, 'wood', { index: 4 });
      S.fillEllipse(12, 9, 6.5, 1.8, 'wood', { index: 2 });
      S.outline({ factor: 0.3 });
      return sheet.add('idle', [S.toCanvas()]);
    },

    crate() {
      const sheet = new SpriteEngine.Sheet({ frameW: 28, frameH: 30, ox: 14, oy: 27 });
      const S = new Surface(28, 30);
      S.fillEllipse(15, 27, 12, 2.5, 'clothDark', { index: 0, alpha: 0.5 });
      S.fillPoly([[3, 11], [7, 6], [25, 6], [25, 11]], 'wood', { index: 5, tex: true });     // Deckel (Aufsicht)
      S.fillRect(3, 11, 22, 15, 'wood', { shade: 'bevel', index: 3, tex: true });           // Front
      S.fillRect(3, 11, 22, 2, 'wood', { index: 5 });
      S.fillRect(3, 24, 22, 2, 'wood', { index: 1 });
      for (let t = 0; t <= 1; t += 0.04) S.fillRect(4 + t * 18, 12 + t * 11, 2, 2, 'wood', { index: 2 }); // Strebe
      for (const x of [3, 23]) S.fillRect(x, 11, 2, 15, 'wood', { index: 2 });
      if (S.hd) {
        for (const y of [16, 20]) { S.tintRect(5, y, 18, 0.5, 'wood', -1.5); S.tintRect(5, y + 0.5, 18, 0.5, 'wood', 0.8); } // Brettfugen
        for (const x of [3.5, 23.5]) for (const y of [12, 24.5]) { S.dot(x, y, Palette.color('iron', 6)); S.dot(x + 0.5, y + 0.5, Palette.color('iron', 1)); }
      }
      S.outline({ factor: 0.3 });
      return sheet.add('idle', [S.toCanvas()]);
    },

    lamp_post() {
      const sheet = new SpriteEngine.Sheet({ frameW: 20, frameH: 58, ox: 10, oy: 55 });
      const frames = [];
      for (let f = 0; f < 2; f++) {
        const S = new Surface(20, 58);
        S.fillEllipse(11, 55, 6, 1.8, 'clothDark', { index: 0, alpha: 0.5 });
        S.fillRect(7, 50, 6, 5, 'stone', { shade: 'bevel', index: 3 });              // Sockel
        S.fillRect(8.5, 14, 3, 37, 'iron', { shade: 'cylV' });                      // Pfahl
        S.fillRect(4, 15, 12, 2, 'iron', { shade: 'cylH' });                        // Träger
        S.fillRect(5, 3, 10, 2, 'iron', { index: 3 });                              // Kappe
        S.fillPoly([[4, 4], [10, -1], [16, 4]], 'iron', { bias: 1 });
        S.fillRect(5, 5, 10, 10, 'iron', { index: 2 });                             // Gehäuse
        S.fillRect(6, 6, 8, 8, 'ember', { shade: 'grad', top: f ? 7 : 6, bottom: 4 }); // Glut
        S.fillRect(9.5, 6, 1, 8, 'iron', { index: 2 });
        S.outline({ factor: 0.3 });
        frames.push(S.toCanvas());
      }
      return sheet.add('idle', frames);
    },

    market_stall() {
      const sheet = new SpriteEngine.Sheet({ frameW: 64, frameH: 58, ox: 32, oy: 54 });
      const S = new Surface(64, 58);
      S.fillEllipse(33, 54, 29, 3, 'clothDark', { index: 0, alpha: 0.5 });
      for (const px of [6, 57]) S.fillRect(px, 14, 3, 40, 'wood', { shade: 'cylV' });   // Pfosten
      S.fillRect(4, 38, 56, 15, 'wood', { shade: 'bevel', index: 3, tex: true, grain: 'v' }); // Theke
      for (let x = 8; x < 60; x += 8) for (let y = 39; y < 52; y++) S.shift(x, y, 'wood', -1);
      S.fillRect(3, 36, 58, 3, 'wood', { shade: 'cylH', bias: 1 });                    // Thekenbrett
      // Waren: Äpfel, Kohl, Brot
      for (let k = 0; k < 6; k++) S.fillEllipse(10 + k * 3, 34, 1.8, 1.8, 'blood', { bias: 1 });
      for (let k = 0; k < 3; k++) S.fillEllipse(30 + k * 5, 33.5, 2.6, 2.4, 'leaf', { bias: 1 });
      for (let k = 0; k < 2; k++) S.fillEllipse(49 + k * 6, 34, 3, 2, 'straw', { bias: 1 });
      // gestreifte Markise
      for (let i = 0; i < 8; i++) {
        const x0 = 2 + i * 7.5;
        S.fillPoly([[x0 + 3, 6], [x0 + 10.5, 6], [x0 + 7.5, 20], [x0, 20]], i % 2 ? 'linen' : 'clothRed', { bias: 1 });
      }
      for (let i = 0; i < 8; i++) S.fillEllipse(5.5 + i * 7.5, 20.5, 3.6, 2, i % 2 ? 'linen' : 'clothRed', { index: 3 });
      S.outline({ factor: 0.3 });
      return sheet.add('idle', [S.toCanvas()]);
    },

    signpost() {
      const sheet = new SpriteEngine.Sheet({ frameW: 32, frameH: 40, ox: 16, oy: 37 });
      const S = new Surface(32, 40);
      S.fillEllipse(17, 37, 6, 1.8, 'clothDark', { index: 0, alpha: 0.5 });
      S.fillRect(14.5, 8, 3, 29, 'wood', { shade: 'cylV' });
      S.fillPoly([[3, 7], [25, 7], [29, 12], [25, 17], [3, 17]], 'wood', { index: 4 });
      if (S.hd) for (const [y, a, b] of [[9, 4, 12], [11.5, 16, 27], [14.5, 3, 9], [15.5, 14, 24]]) S.crease(a, y, b, y + 0.3, 'wood', -0.9); // Maserung
      for (let x = 4; x < 28; x++) { S.shift(x, 7, 'wood', 1); S.shift(x, 16, 'wood', -2); }
      for (const [x, w] of [[6, 5], [12, 7], [6, 9]]) S.fillRect(x, w === 7 ? 10 : w === 5 ? 10 : 13, w, 1, 'wood', { index: 1 });
      S.fillRect(14, 13, 8, 1, 'wood', { index: 1 });
      S.set(5, 9, Palette.color('iron', 4)); S.set(5, 15, Palette.color('iron', 4));
      S.speckle(3, 7, 26, 10, 'moss', { seed: 4, density: 0.04, indices: [3, 4], onlyOpaque: true });
      S.outline({ factor: 0.3 });
      return sheet.add('idle', [S.toCanvas()]);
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

  /** HD-Hieb: Sichel, je Pixel einmal gerechnet (Schweif läuft aus, Schneide hell). */
  function slashHD(S, base, a0, a1, f, sign) {
    for (let Y = 0; Y < S.ph; Y++) {
      for (let X = 0; X < S.pw; X++) {
        const x = (X + 0.5) / S.d - 36, y = (Y + 0.5) / S.d - 36, r = Math.hypot(x, y);
        let a = (Math.atan2(y, x) / DEG - base) * sign;
        a = ((a % 360) + 540) % 360 - 180;
        const t = (a - a0) / (a1 - a0);
        if (t < 0 || t > 1) continue;
        const r0 = 15 + (1 - t) * 4, r1 = 18 + t * 12, e = (r - r0) / (r1 - r0);
        if (e < 0 || e > 1) continue;
        const streak = 0.75 + 0.25 * Math.sin(r * 3.1);
        const alpha = Math.ceil((0.15 + 0.85 * t) * (e > 0.82 ? 1 : 0.2 + e * 0.6 * streak) * (f === 2 ? 0.7 : 1) * 8) / 8;
        S.dot(X / S.d, Y / S.d, e > 0.82 ? [255, 250, 230, 255] : [170, 200, 230, 255], Math.min(0.95, alpha));
      }
    }
  }

  function slashFrames(dir) {
    const base = { down: 90, up: -90, right: 0, left: 180 }[dir];
    // Bogensegmente je Frame (relativ zur Blickrichtung)
    const arcs = [[-80, -30], [-75, 45], [-10, 80]];
    // Schwungrichtung passend zum Rig: nach unten von links nach rechts, sonst wie gehabt
    const sign = dir === 'right' ? 1 : -1;
    const frames = [];
    for (let f = 0; f < 3; f++) {
      const S = new Surface(72, 72);
      const [a0, a1] = arcs[f];
      if (S.hd) { slashHD(S, base, a0, a1, f, sign); frames.push(S.toCanvas()); continue; }
      for (let a = a0; a <= a1; a += 1.5) {
        const t = (a - a0) / (a1 - a0); // 0 = Schweif, 1 = Spitze
        const ang = (base + sign * a) * DEG;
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
      for (const [name, t] of Object.entries(types.npcs || {})) {
        const ch = t.sprite && t.sprite.character;
        const sheet = ch ? SpriteEngine.get('char:' + ch) : null;
        if (sheet) SpriteEngine.register('npc:' + name, sheet);
        else console.error('[Sprites] Dorfbewohner ohne Figur:', name);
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
      for (const [name, t] of Object.entries(types.npcs || {})) if (t.override) jobs.push(SpriteEngine.applyOverride('npc:' + name, t.override));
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
      for (const [name, t] of Object.entries(types.npcs || {})) {
        const ch = t.sprite && t.sprite.character;
        if (!ch || t.override) continue;
        const sheet = SpriteEngine.get('char:' + ch);
        if (sheet) SpriteEngine.register('npc:' + name, sheet);
      }
    },

    shadow,
  };

  Eboria.Shared.Sprites = Sprites;
})();

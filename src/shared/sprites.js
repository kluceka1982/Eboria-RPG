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

  const M = () => Eboria.Shared.PixelMotifs;
  const col = (r, i) => Palette.color(r, i);
  /** Weicher Bodenschatten unter Objekten (halbtransparent). */
  const groundShadow = (S, cx, cy, rx, ry) => S.fillEllipse(cx, cy, rx, ry, 'soot', { index: 0, alpha: 0.5 });

  const OBJECTS = {
    potion() {
      const sheet = new SpriteEngine.Sheet({ frameW: 16, frameH: 22, ox: 8, oy: 20 });
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const S = new Surface(16, 22);
        groundShadow(S, 8.5, 20, 5, 1.4);
        S.fillEllipse(8, 14.5, 5.8, 5.3, 'glass', { alpha: 0.55, rim: false });            // Kolben (Glas)
        S.fillEllipse(8, 16, 4.8, 3.6, 'blood', { bias: 1.2, contour: true });             // Trank
        S.fillRect(3.6, 13, 8.8, 1, 'blood', { index: 6, onlyOpaque: true });              // Oberfläche
        S.fillCapsule(8, 5.5, 8, 9.5, 1.9, 2.1, 'glass', { alpha: 0.7, rim: false });       // Hals
        S.fillRect(6.2, 2.5, 3.6, 3, 'wood', { shade: 'cylV', contour: true });            // Korken
        S.fillEllipse(8, 5.2, 2.6, 1.1, 'blood', { index: 2, contour: true });             // Wachssiegel
        S.fillCapsule(9.4, 5.4, 9.8, 7.4, 0.5, 0.4, 'blood', { index: 2 });                 // Wachstropfen
        M().rope(S, 5.6, 8.6, 10.4, 8.6, 'linen', 0.55);                                    // Schnur
        S.outline({ factor: 0.3 });
        const g = col('glass', 5);
        S.set(4.6, 11.5, g); S.set(4.6, 12.5, g); S.set(5.4, 10.6, g);                       // Glanz
        if (S.hd) { S.dot(5, 14, g, 0.7); S.dot(5, 14.5, g, 0.5); }
        // aufsteigende Bläschen
        const by = 17.5 - f * 1.2;
        S.set(9.8 - (f % 2), by, col('blood', 6)); if (f > 1) S.set(7, 18.5 - (f - 2) * 1.5, col('blood', 5));
        frames.push(S.toCanvas());
      }
      return sheet.add('idle', frames);
    },

    chest() {
      const sheet = new SpriteEngine.Sheet({ frameW: 32, frameH: 32, ox: 16, oy: 29 });
      const make = (open) => {
        const S = new Surface(32, 32);
        groundShadow(S, 17, 29, 14, 2.6);
        // Korpus: senkrechte Bretter mit Fugen
        S.fillRect(4, 15, 24, 13, 'wood', { shade: 'bevel', index: 3, tex: true, grain: 'v' });
        for (let x = 8; x < 28; x += 4) { S.tintRect(x, 15.5, S.hd ? 0.5 : 1, 12, 'wood', -2); if (S.hd) S.tintRect(x + 0.5, 15.5, 0.5, 12, 'wood', 0.8); }
        if (open) {
          S.fillRect(5, 11.5, 22, 5, 'soot', { index: 1 });                                   // dunkles Innere
          S.fillRect(4, 4, 24, 8, 'wood', { shade: 'cylH', bias: -1, tex: true, grain: 'h' });  // aufgeklappter Deckel
          S.fillRect(4, 11, 24, 1.5, 'wood', { index: 1 });
          // Goldhaufen mit Glanz
          for (let k = 0; k < 9; k++) S.fillEllipse(8 + (k % 5) * 3.8 + (k > 4 ? 1.9 : 0), 15 - (k > 4 ? 1.4 : 0), 2, 1.3, 'gold', { contrast: 1.4, contour: true });
          if (S.hd) for (const [x, y] of [[10, 13], [17.5, 12.6], [23, 13.4]]) { S.dot(x, y, col('gold', 6)); S.dot(x + 0.5, y - 0.5, [255, 250, 220, 255]); }
        } else {
          S.fillRect(4, 8, 24, 8, 'wood', { shade: 'cylH', tex: true, grain: 'h' });         // gewölbter Deckel
          S.fillRect(4, 15, 24, 1, 'soot', { index: 2 });                                     // Deckelfuge
        }
        // Eisenbänder mit Nieten und Rost
        for (const bx of [6.5, 22.5]) {
          S.fillRect(bx, open ? 4 : 8, 3, open ? 24 : 20, 'steelDark', { shade: 'cylV', contour: true });
          for (const y of open ? [5.5, 10, 17, 21.5, 26] : [9.5, 13.5, 17, 21.5, 26]) M().rivet(S, bx + 1.5, y, 'iron', 0.6);
        }
        for (const bx of [6.5, 22.5]) M().rustPatch(S, bx, open ? 4 : 8, 3, open ? 24 : 20, 13 + bx, 0.3);
        // Eckbeschläge
        for (const [x, y] of [[4, 25.5], [26, 25.5]]) S.fillRect(x, y, 2, 2.5, 'steelDark', { shade: 'bevel', index: 4, bevel: 0.5 });
        if (!open) {
          // Schloss mit Schädelmotiv
          S.fillRect(13.5, 12.5, 5, 6, 'steelDark', { shade: 'bevel', index: 4, contour: true });
          M().skull(S, 16, 15, 3.6, 'iron', {});
          S.set(16, 17.6, col('soot', 0));
        }
        if (S.hd) M().scratches(S, 4, 15, 24, 13, 'wood', 21, 6);
        S.outline({ factor: 0.3 });
        return S.toCanvas();
      };
      sheet.add('closed', [make(false)]);
      sheet.add('open', [make(true)]);
      return sheet;
    },

    brazier() {
      const sheet = new SpriteEngine.Sheet({ frameW: 32, frameH: 48, ox: 16, oy: 45 });
      const base = new Surface(32, 48);
      groundShadow(base, 17, 45, 11, 2.4);
      // drei geschwungene Beine mit Klauenfüßen
      for (const [x0, x1, b] of [[11, 6.5, 0], [21, 25.5, -0.6], [16, 16, -1.2]]) {
        base.fillCapsule(x0, 30, (x0 + x1) / 2 + (x1 - x0) * 0.2, 38, 1.4, 1.1, 'steelDark', { bias: b, contour: true });
        base.fillCapsule((x0 + x1) / 2 + (x1 - x0) * 0.2, 38, x1, 43.5, 1.1, 0.9, 'steelDark', { bias: b, contour: true });
        base.fillEllipse(x1 + (x1 - x0) * 0.1, 44, 1.8, 1, 'steelDark', { bias: b });
      }
      base.fillCapsule(9, 37, 23, 37, 0.6, 0.6, 'steelDark', { bias: -0.5 });                // Querstrebe
      // Becken mit Dornenkranz
      base.fillEllipse(16, 28.5, 11, 5.2, 'steelDark', { contrast: 1.3, contour: true });
      base.fillRect(5.5, 26.5, 21, 1.5, 'iron', { shade: 'cylH' });
      for (let k = 0; k < 7; k++) {
        const x = 6 + k * 3.33;
        base.fillPoly([[x - 0.9, 26.6], [x, 23.2 - (k % 2)], [x + 0.9, 26.6]], 'steelDark', { bias: 0.8, contour: true });
      }
      base.fillEllipse(16, 26.6, 8.6, 2.4, 'ember', { index: 2 });                          // Glutbett
      base.speckle(8.5, 25, 15, 3, 'ember', { seed: 3, density: 0.45, indices: [4, 5, 6], onlyOpaque: true });
      M().rustPatch(base, 5, 26, 22, 8, 7, 0.3);
      base.outline({ factor: 0.3 });
      const frames = [];
      for (let f = 0; f < 6; f++) {
        const S = base.clone();
        const rnd = Util.rng(100 + f * 13), ph = (f / 6) * Math.PI * 2;
        // Flammenzungen in Schichten: außen dunkelrot, innen hellgelb, scharfe Spitzen
        const layers = [[8.5, 17, 2.6], [6.5, 13, 4.2], [4.5, 9, 5.6], [2.4, 5.5, 7]];
        layers.forEach(([w, h, idx], li) => {
          const pts = [[16 - w, 26.5]], tips = li < 2 ? 4 : 3;
          for (let i = 0; i <= tips; i++) {
            const x = 16 - w + (2 * w * i) / tips;
            pts.push([x + Math.sin(ph + i * 1.9 + li) * 1.3, 26.5 - h * (0.62 + 0.4 * Math.abs(Math.sin(ph * 1 + i * 2.3 + li * 0.7)))]);
            if (i < tips) pts.push([x + w / tips, 26.5 - h * 0.38]);
          }
          pts.push([16 + w, 26.5]);
          S.fillPoly(pts, 'ember', { index: idx, dither: false });
        });
        for (let k = 0; k < 3; k++) S.set(16 + rnd.range(-5, 5), 6 + rnd.range(0, 8) - k * 2, col('ember', 6 + (k % 2)));
        frames.push(S.toCanvas());
      }
      return sheet.add('idle', frames);
    },

    /* ---- Dorf ---- */

    barrel() {
      const sheet = new SpriteEngine.Sheet({ frameW: 24, frameH: 32, ox: 12, oy: 29 });
      const S = new Surface(24, 32);
      groundShadow(S, 13, 29, 10, 2.4);
      S.fillRect(3, 9, 18, 19, 'wood', { shade: 'cylV', contrast: 1.15, grain: 'v', tex: true });
      S.fillRect(2, 13, 20, 11, 'wood', { shade: 'cylV', contrast: 1.15, grain: 'v', tex: true });     // bauchige Mitte
      for (let x = 5; x < 20; x += 3.5) { S.tintRect(x, 10, S.hd ? 0.5 : 1, 17, 'wood', -2); if (S.hd) S.tintRect(x + 0.5, 10, 0.5, 17, 'wood', 0.7); }
      for (const hy of [11, 24.5]) {
        S.fillRect(2, hy, 20, 2, 'steelDark', { shade: 'cylV', contour: true });
        for (let x = 4; x < 21; x += 4) M().rivet(S, x, hy + 1, 'iron', 0.5);
      }
      for (const hy of [11, 24.5]) M().rustPatch(S, 2, hy, 20, 2, 17 + hy, 0.35);
      S.fillEllipse(12, 9, 9, 3, 'wood', { index: 4 });
      S.fillEllipse(12, 9, 7.5, 2.2, 'wood', { index: 2.5 });
      if (S.hd) { for (const x of [9, 12, 15]) S.crease(x, 7.2, x, 10.8, 'wood', -1.6); M().crackLine(S, 7, 8.5, 4, 0.2, 'wood', 5); }
      M().drip(S, 4, 26, 2, 'moss'); M().drip(S, 19, 25.5, 2.5, 'moss');
      S.speckle(2, 25, 20, 3, 'moss', { seed: 9, density: 0.2, indices: [3, 4], onlyOpaque: true });
      S.outline({ factor: 0.3 });
      return sheet.add('idle', [S.toCanvas()]);
    },

    crate() {
      const sheet = new SpriteEngine.Sheet({ frameW: 28, frameH: 30, ox: 14, oy: 27 });
      const S = new Surface(28, 30);
      groundShadow(S, 15, 27, 12, 2.4);
      S.fillPoly([[3, 11], [7, 6], [25, 6], [25, 11]], 'wood', { index: 4.5, tex: true });        // Deckel (Aufsicht)
      for (const x of [11, 17]) S.crease(x + 1, 6.4, x - 1.5, 10.8, 'wood', -1.6);
      S.fillRect(3, 11, 22, 15, 'wood', { shade: 'bevel', index: 3, tex: true, grain: 'h' });      // Front
      for (const y of [15.6, 20.4]) { S.tintRect(4.5, y, 19, S.hd ? 0.5 : 1, 'wood', -2); if (S.hd) S.tintRect(4.5, y + 0.5, 19, 0.5, 'wood', 0.8); }
      // Rahmen und Strebe
      S.fillRect(3, 11, 22, 2, 'wood', { index: 4.5, contour: true });
      S.fillRect(3, 24, 22, 2, 'wood', { index: 2, contour: true });
      for (const x of [3, 23]) S.fillRect(x, 11, 2, 15, 'wood', { index: 2.6, contour: true });
      S.fillPoly([[5, 13], [7, 13], [23, 24], [21, 24]], 'wood', { index: 3.2, contour: true });
      for (const [x, y] of [[4, 12], [24, 12], [4, 25], [24, 25], [6, 14], [22, 23]]) M().rivet(S, x, y, 'iron', 0.45);
      // abgeschlagene Ecke, Kratzer
      M().chips(S, [[3, 11], [25, 11], [25, 26], [3, 26]], 'wood', 6, 3);
      if (S.hd) M().scratches(S, 5, 13, 18, 11, 'wood', 8, 4);
      S.outline({ factor: 0.3 });
      return sheet.add('idle', [S.toCanvas()]);
    },

    lamp_post() {
      const sheet = new SpriteEngine.Sheet({ frameW: 20, frameH: 58, ox: 10, oy: 55 });
      const frames = [];
      for (let f = 0; f < 2; f++) {
        const S = new Surface(20, 58);
        groundShadow(S, 11, 55, 6, 1.6);
        M().stoneBlock(S, [[5.5, 49.5], [14.5, 49.5], [15, 55.4], [5, 55.4]], 'stone', { bevel: 1.2, seed: 3 });   // Sockel
        M().chips(S, [[5.5, 49.5], [14.5, 49.5], [15, 55.4], [5, 55.4]], 'stone', 4, 2);
        S.fillRect(8.5, 15, 3, 35, 'steelDark', { shade: 'cylV', contour: true });                   // Pfahl
        for (let y = 18; y < 48; y += S.hd ? 2 : 3) S.crease(8.6, y, 11.4, y + 1.2, 'steelDark', S.hd ? 1.2 : 1);  // gedreht
        S.fillRect(8, 47, 4, 2.5, 'steelDark', { shade: 'bevel', index: 3 });
        // Ausleger mit Schnörkel
        S.fillCapsule(10, 15.5, 4.5, 15.5, 0.7, 0.7, 'steelDark', { contour: true });
        S.fillEllipse(5, 17.5, 1.6, 1.6, 'steelDark', { index: 1 }); S.fillEllipse(5, 17.5, 0.7, 0.7, 'steelDark', { index: 4 });
        // gotische Laterne: Spitzdach mit Knauf, Glas, Gitterstäbe
        S.fillPoly([[3.6, 5], [10, -0.5], [16.4, 5]], 'steelDark', { contrast: 1.2, contour: true });
        S.fillEllipse(10, 0.6, 1, 1, 'steelDark', { contrast: 1.3 });
        S.fillRect(4.5, 5, 11, 1.5, 'steelDark', { shade: 'cylH' });
        S.fillRect(5, 6.5, 10, 8, 'candle', { shade: 'grad', top: f ? 4 : 3, bottom: 2 });          // Licht
        S.fillPoly([[9, 13.5], [10, 8.6 - f * 0.6], [11, 13.5]], 'candle', { index: 5 });          // Flamme
        for (const x of [5, 9.5, 14]) S.fillRect(x, 6.5, 1, 8, 'steelDark', { index: 2 });
        S.fillRect(4.5, 14, 11, 1.5, 'steelDark', { shade: 'cylH', contour: true });
        S.fillPoly([[6, 15.5], [14, 15.5], [10, 18]], 'steelDark', { index: 2 });
        S.outline({ factor: 0.3 });
        frames.push(S.toCanvas());
      }
      return sheet.add('idle', frames);
    },

    market_stall() {
      const sheet = new SpriteEngine.Sheet({ frameW: 64, frameH: 58, ox: 32, oy: 54 });
      const S = new Surface(64, 58);
      groundShadow(S, 33, 54, 29, 3);
      for (const px of [6, 57]) S.fillRect(px, 14, 3, 40, 'wood', { shade: 'cylV', tex: true, grain: 'v' });        // Pfosten
      S.fillRect(4, 38, 56, 15, 'wood', { shade: 'bevel', index: 3, tex: true, grain: 'v' });                      // Theke
      for (let x = 8; x < 60; x += 7) { S.tintRect(x, 39, S.hd ? 0.5 : 1, 13, 'wood', -2); if (S.hd) S.tintRect(x + 0.5, 39, 0.5, 13, 'wood', 0.7); }
      S.fillRect(3, 36, 58, 3, 'wood', { shade: 'cylH', bias: 1, contour: true });                                  // Thekenbrett
      for (const x of [5, 59]) M().rivet(S, x, 37.5, 'iron', 0.5);
      // Waren: Äpfel, Kohl, Brotlaibe, Tonkrüge
      for (let k = 0; k < 7; k++) S.fillEllipse(9 + k * 2.6, 34.3 - (k % 2) * 0.8, 1.6, 1.6, 'blood', { bias: 1, contour: true });
      for (let k = 0; k < 3; k++) { S.fillEllipse(29 + k * 4.6, 33.5, 2.4, 2.3, 'leaf', { bias: 1, contour: true }); if (S.hd) S.crease(29 + k * 4.6, 31.6, 29 + k * 4.6 + 0.6, 35, 'leaf', -1.4); }
      for (let k = 0; k < 2; k++) { S.fillEllipse(45 + k * 5.4, 34.2, 2.6, 1.7, 'straw', { bias: 0.5, contour: true }); if (S.hd) for (const d of [-1, 0.2, 1.4]) S.crease(45 + k * 5.4 + d, 33, 45 + k * 5.4 + d + 0.6, 35, 'straw', -1.5); }
      S.fillCapsule(56, 31.5, 56, 35.5, 1.6, 1.9, 'roofRed', { contour: true });
      // zerschlissene, gestreifte Markise mit Durchhang
      for (let i = 0; i < 8; i++) {
        const x0 = 2 + i * 7.5;
        S.fillPoly([[x0 + 3, 6], [x0 + 10.5, 6], [x0 + 7.5, 19.5], [x0, 19.5]], i % 2 ? 'linen' : 'clothRed', { bias: 0.6, contour: true, tex: 'weave', texAmp: 0.5 });
      }
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? 'linen' : 'clothRed';
        S.fillPoly([[2 + i * 7.5, 19.5], [9.5 + i * 7.5, 19.5], [8.6 + i * 7.5, 22.5 + (i % 3 === 1 ? 1.2 : 0)], [6 + i * 7.5, 21.2], [3.4 + i * 7.5, 22.8]], r, { index: 2.5, contour: true });
      }
      S.fillRect(2, 5, 60, 1.6, 'wood', { shade: 'cylH' });
      M().rope(S, 7.5, 6, 7.5, 14, 'linen', 0.5); M().rope(S, 58.5, 6, 58.5, 14, 'linen', 0.5);
      S.outline({ factor: 0.3 });
      return sheet.add('idle', [S.toCanvas()]);
    },

    signpost() {
      const sheet = new SpriteEngine.Sheet({ frameW: 32, frameH: 40, ox: 16, oy: 37 });
      const S = new Surface(32, 40);
      groundShadow(S, 17, 37, 6, 1.6);
      S.fillRect(14.5, 7, 3, 30, 'wood', { shade: 'cylV', tex: true, grain: 'v', contour: true });
      M().crackLine(S, 15.5, 20, 9, Math.PI / 2, 'wood', 3);
      // Pfeilbrett mit Schnitzkante
      S.fillPoly([[3, 7], [25, 7], [29.5, 12], [25, 17], [3, 17]], 'wood', { index: 4, tex: true, grain: 'h', contour: true });
      for (let x = 4; x < 28; x++) { S.shift(x, 7, 'wood', 1); S.shift(x, 16, 'wood', -2); }
      // eingeritzte Zeichen
      for (const [x, w, y] of [[6, 5, 10], [12, 7, 10], [6, 9, 13], [16, 6, 13]]) { S.tintRect(x, y, w, S.hd ? 0.5 : 1, 'wood', -2.5); if (S.hd) S.tintRect(x, y + 0.5, w, 0.5, 'wood', 1); }
      M().rivet(S, 5, 9, 'iron', 0.5); M().rivet(S, 5, 15, 'iron', 0.5);
      M().chips(S, [[3, 7], [25, 7], [29.5, 12], [25, 17], [3, 17]], 'wood', 11, 2);
      S.speckle(3, 7, 26, 10, 'moss', { seed: 4, density: 0.06, indices: [3, 4], onlyOpaque: true });
      M().drip(S, 8, 17, 2, 'moss'); M().drip(S, 22, 16.5, 1.6, 'moss');
      S.outline({ factor: 0.3 });
      return sheet.add('idle', [S.toCanvas()]);
    },

    start_marker() {
      // Runenstein: behauener Monolith mit leuchtender Rune und Moos am Fuß
      const S = new Surface(32, 32);
      groundShadow(S, 17, 28, 9, 2.4);
      const pts = [[10.5, 28], [11, 12], [14, 6.5], [19, 7.5], [21.5, 13], [21.6, 28]];
      M().stoneBlock(S, pts, 'stone', { bevel: 1.8, seed: 7 });
      M().chips(S, pts, 'stone', 3, 3);
      M().runeGlyph(S, 16.2, 17, 8, 'rune', 4);
      S.speckle(10, 23, 12, 5, 'moss', { seed: 2, density: 0.4, indices: [3, 4, 5], onlyOpaque: true });
      S.outline({ factor: 0.3 });
      return S.toCanvas();
    },
  };

  /* ---------------- HUD-Icons ---------------- */

  /** Herz in dunklem Eisenrahmen, Blutfüllung mit Glanzstreifen. */
  function heart(fill) {
    const S = new Surface(16, 16);
    const shape = (Sf, ramp, o) => {
      Sf.fillEllipse(5, 6, 4, 4, ramp, o);
      Sf.fillEllipse(11, 6, 4, 4, ramp, o);
      Sf.fillPoly([[1.2, 7], [14.8, 7], [8, 14.8]], ramp, Object.assign({ index: o && o.index != null ? o.index : 3 }, o));
    };
    shape(S, 'steelDark', { index: 3 });
    const inner = new Surface(16, 16);
    const iS = (r, o) => { inner.fillEllipse(5, 6.2, 2.9, 2.9, r, o); inner.fillEllipse(11, 6.2, 2.9, 2.9, r, o); inner.fillPoly([[2.4, 7], [13.6, 7], [8, 13.2]], r, Object.assign({ index: 2 }, o)); };
    iS('soot', { index: 1 });
    S.draw(inner, 0, 0);
    if (fill > 0) {
      const F = new Surface(16, 16);
      F.fillEllipse(5, 6.2, 2.9, 2.9, 'blood', { bias: 0.5 });
      F.fillEllipse(11, 6.2, 2.9, 2.9, 'blood', { bias: 0.5 });
      F.fillPoly([[2.4, 7], [13.6, 7], [8, 13.2]], 'blood', { index: 3 });
      for (let y = 0; y < 16; y++) for (let x = fill < 1 ? 8 : 16; x < 16; x++) F.erase(x, y);
      S.draw(F, 0, 0);
    }
    S.outline({ color: [10, 5, 8] });
    // Rahmenlicht oben links, Glanz auf dem Blut
    S.set(3, 3, col('steelDark', 6)); S.set(4, 2.5, col('steelDark', 7));
    if (fill > 0) { S.set(4, 5, col('blood', 6)); S.set(5, 4.5, col('blood', 6)); S.set(4, 6, col('blood', 5)); }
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
        // drei Bänder: helle Schneide, kühle Mitte, ausfransender Schweif mit Schlieren
        const streak = Math.sin(r * 3.1 + t * 4) > -0.2 ? 1 : 0.45;
        const band = e > 0.84 ? 0 : e > 0.55 ? 1 : 2;
        const c = [[255, 248, 226, 255], [176, 204, 232, 255], [96, 120, 176, 255]][band];
        const alpha = Math.ceil((0.12 + 0.88 * t) * [1, 0.62, 0.34 * streak][band] * (f === 2 ? 0.7 : 1) * 6) / 6;
        if (alpha > 0) S.dot(X / S.d, Y / S.d, c, Math.min(0.95, alpha));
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

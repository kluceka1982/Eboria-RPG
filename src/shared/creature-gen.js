/*
 * CreatureGen – prozeduraler Monster-Generator.
 *
 * Aus einem Seed, einem Körperbau und Materialrampen entstehen schattierte,
 * outline-versehene Kreaturen mit Laufanimation. Gleicher Seed = gleiches
 * Monster, andere Seeds/Rampen = neue Varianten. Grafiken schauen nach rechts
 * (links wird gespiegelt).
 *
 *   CreatureGen.generate({ body: 'beetle'|'wisp'|'brute', seed, ramps:{...}, scale })
 *   → SpriteEngine.Sheet mit den Animationen 'move' (4 Frames) und 'hurt' (1)
 */
(function () {
  'use strict';

  const { Surface } = Eboria.Shared.PixelPainter;
  const { Palette, SpriteEngine, Util } = Eboria.Shared;

  function glowEyes(S, pts, rampName) {
    const r = Palette.ramp(rampName);
    for (const [x, y] of pts) {
      S.set(x, y, r[r.length - 1]);
      S.set(x - 1, y, r[r.length - 3], 0.8);
      S.set(x, y + 1, r[r.length - 4], 0.7);
    }
  }

  const BODIES = {
    /* Käferartiger Krabbler, flach, sechs Beine */
    beetle(o, frame, hurt) {
      const rnd = Util.rng(o.seed);
      const W = 48, H = 40, S = new Surface(W, H);
      const R = Object.assign({ shell: 'chitin', legs: 'chitin', eyes: 'ichor', belly: 'bone' }, o.ramps);
      const len = 12 + rnd() * 3, tall = 7 + rnd() * 2;
      const cx = 22, cy = 25 + (hurt ? -1 : 0);
      const horn = rnd() * 4;
      const spots = rnd.int(0, 4);
      const ph = (frame / 4) * Math.PI * 2;
      // hintere Beine (dunkler)
      for (let i = 0; i < 3; i++) {
        const bx = cx - 8 + i * 8, a = Math.sin(ph + i * 2.1) * 2.5;
        S.fillCapsule(bx, cy + 2, bx - 3 + a, cy + 9, 1.3, 0.9, R.legs, { bias: -2 });
      }
      // Panzer
      S.fillEllipse(cx, cy, len, tall, R.shell, { contrast: 1.2 });
      // Panzernaht + Glanz
      for (let x = Math.round(cx - len + 3); x < cx + len - 2; x++) S.shift(x, Math.round(cy - 1 + Math.sin(x * 0.3) * 0.4), R.shell, -2);
      if (S.hd) {
        // Segmentbögen mit Lichtkante, Stacheln auf dem Rücken
        for (const k of [-0.55, -0.15, 0.28, 0.66]) {
          for (let a = -80; a <= 80; a += 4) {
            const r = (a * Math.PI) / 180, e = Math.sqrt(1 - k * k);
            const x = cx + (k + Math.cos(r) * 0.13) * len, y = cy + Math.sin(r) * tall * e * 0.97;
            S.tint(x, y, R.shell, -1.5); S.tint(x + 0.5, y, R.shell, 0.9);
          }
          S.fillCapsule(cx + k * len, cy - tall * Math.sqrt(1 - k * k) + 0.6, cx + k * len - 1, cy - tall * Math.sqrt(1 - k * k) - 1.4, 0.8, 0.4, R.shell, { bias: 1 });
        }
      }
      for (let k = 0; k < spots; k++) {
        const sx = cx - len / 2 + rnd() * len, sy = cy - tall / 2 + rnd() * tall * 0.6;
        S.fillEllipse(sx, sy, 1.6, 1.2, R.eyes, { onlyOpaque: true, bias: -2 });
      }
      // Kopf mit Mandibeln
      const hx = cx + len - 1, hy = cy + 1;
      S.fillEllipse(hx, hy, 5, 4.2, R.shell, { bias: -1 });
      S.fillCapsule(hx + 3, hy + 1, hx + 7 + horn * 0.5, hy + 3, 1.1, 0.6, R.belly, { bias: -1 });
      S.fillCapsule(hx + 3, hy - 1, hx + 6 + horn, hy - 4 - horn * 0.4, 1.1, 0.5, R.belly);
      // vordere Beine
      for (let i = 0; i < 3; i++) {
        const bx = cx - 6 + i * 8, a = Math.sin(ph + i * 2.1 + Math.PI) * 2.5;
        S.fillCapsule(bx, cy + 3, bx + 2 + a, cy + 11, 1.4, 1, R.legs);
      }
      S.outline({ factor: 0.28 });
      glowEyes(S, [[hx + 2, hy - 1]], R.eyes);
      return S;
    },

    /* Schwebender Aschgeist mit zerfetztem Gewand */
    wisp(o, frame, hurt) {
      const rnd = Util.rng(o.seed);
      const W = 40, H = 52, S = new Surface(W, H);
      const R = Object.assign({ robe: 'ash', eyes: 'ember', claw: 'bone' }, o.ramps);
      const float = [0, -1, -2, -1][frame] + (hurt ? -2 : 0);
      const cx = 20, top = 10 + float;
      const width = 9 + rnd() * 2;
      const ph = frame * 1.6;
      // Gewand mit ausgefranstem Saum
      const pts = [[cx - 6, top + 6], [cx + 6, top + 6], [cx + width, top + 26]];
      const teeth = 7;
      for (let i = teeth; i >= 0; i--) {
        const x = cx - width + (2 * width * i) / teeth;
        const y = top + 30 + (i % 2 ? -4 : 2) + Math.sin(ph + i) * 1.5;
        pts.push([x, y]);
      }
      pts.push([cx - width, top + 26]);
      S.fillPoly(pts, R.robe, { vertical: 0.8 });
      // Klauenarme
      const armA = Math.sin(ph) * 2;
      S.fillCapsule(cx + 5, top + 10, cx + 12, top + 18 + armA, 2, 1.2, R.robe, { bias: -1 });
      S.fillCapsule(cx + 12, top + 18 + armA, cx + 15, top + 20 + armA, 1, 0.5, R.claw);
      S.fillCapsule(cx - 5, top + 10, cx - 10, top + 19 - armA, 2, 1.2, R.robe, { bias: -2 });
      // Kapuze + finsteres Gesicht
      S.fillEllipse(cx, top + 4, 7, 7.5, R.robe);
      S.fillEllipse(cx + 1.5, top + 5, 4.2, 4.6, R.robe, { index: 0 });
      if (S.hd) {
        // Gewandfalten, Kapuzensaum, Risse
        for (const [x0, x1] of [[-3, -6], [-0.5, -1.5], [2.5, 4], [4.5, 7.5]]) {
          S.crease(cx + x0, top + 12, cx + x1 + Math.sin(ph + x0) * 0.6, top + 27, R.robe, -1.5);
          S.crease(cx + x0 + 0.5, top + 13, cx + x1 + 0.5 + Math.sin(ph + x0) * 0.6, top + 26, R.robe, 0.9);
        }
        for (let a = 0; a < 360; a += 6) { const r = (a * Math.PI) / 180; S.tint(cx + 1.5 + Math.cos(r) * 4.7, top + 5 + Math.sin(r) * 5.1, R.robe, a > 130 && a < 320 ? 1.6 : 0.6); }
      }
      S.outline({ factor: 0.3 });
      glowEyes(S, [[cx, top + 5], [cx + 3, top + 5]], R.eyes);
      // Glutfunken im Saum
      S.speckle(cx - width, top + 20, width * 2, 10, R.eyes, { seed: o.seed + frame, density: 0.02, indices: [4, 5, 6], onlyOpaque: true });
      return S;
    },

    /* Massige, gebückte Moorbestie */
    brute(o, frame, hurt) {
      const rnd = Util.rng(o.seed);
      const W = 56, H = 52, S = new Surface(W, H);
      const R = Object.assign({ hide: 'bog', moss: 'moss', eyes: 'ichor', claw: 'bone' }, o.ramps);
      const ph = (frame / 4) * Math.PI * 2;
      const bob = Math.abs(Math.sin(ph)) * 1.5 + (hurt ? -1 : 0);
      const cx = 26, cy = 28 - bob;
      const bulk = 13 + rnd() * 3;
      // hinterer Arm
      S.fillCapsule(cx - 4, cy - 4, cx - 6 + Math.sin(ph) * 4, cy + 16, 3.5, 2.6, R.hide, { bias: -2 });
      // Beine
      S.fillCapsule(cx - 5, cy + 8, cx - 6 - Math.sin(ph) * 3, cy + 18 + bob, 3.6, 3, R.hide, { bias: -1 });
      S.fillCapsule(cx + 5, cy + 8, cx + 6 + Math.sin(ph) * 3, cy + 18 + bob, 3.6, 3, R.hide);
      // Rumpf + Buckel
      S.fillEllipse(cx, cy, bulk, bulk - 2, R.hide, { contrast: 1.15 });
      S.fillEllipse(cx - 4, cy - 7, bulk * 0.6, bulk * 0.45, R.hide, { bias: 1 });
      // Moosbewuchs auf dem Rücken
      S.noiseFill(cx - bulk, cy - bulk, bulk * 1.6, bulk * 0.9, R.moss, { seed: o.seed, scale: 3, base: 3, spread: 2, onlyOpaque: true, alpha: 0.75 });
      if (S.hd) {
        // herabhängendes Moos und Rippenfalten
        const hr = Util.rng(o.seed + 5);
        for (let k = 0; k < 16; k++) {
          const x = cx - bulk * 0.8 + hr() * bulk * 1.3, y = cy - 3 + hr.range(-2, 1.5), l = hr.range(2, 5);
          S.hair(x, y, x + hr.range(-0.6, 0.6), y + l, Palette.color(R.moss, hr.int(3, 6)));
        }
        for (const k of [3, 6, 9]) S.crease(cx - 7, cy + k - 1, cx + 6, cy + k + 1, R.hide, -1);
      }
      // Kopf nach vorne gestreckt
      const hx = cx + bulk - 2, hy = cy - 4;
      S.fillEllipse(hx, hy, 6, 5, R.hide);
      S.fillCapsule(hx + 2, hy + 3, hx + 7, hy + 4, 1.5, 1, R.claw, { bias: -1 });
      // vorderer Arm mit Klauen
      const ax = cx + 6 - Math.sin(ph) * 4;
      S.fillCapsule(cx + 4, cy - 4, ax + 4, cy + 15, 3.8, 2.8, R.hide);
      for (let k = -1; k <= 1; k++) S.fillCapsule(ax + 4 + k * 1.5, cy + 16, ax + 6 + k * 2, cy + 19, 0.9, 0.5, R.claw);
      S.outline({ factor: 0.28 });
      glowEyes(S, [[hx + 2, hy - 1], [hx - 1, hy - 1]], R.eyes);
      return S;
    },
  };

  const ORIGIN = { beetle: [22, 36], wisp: [20, 50], brute: [26, 50] };

  const CreatureGen = {
    bodies: BODIES,

    generate(o) {
      const body = BODIES[o.body];
      if (!body) throw new Error('Unbekannter Körperbau: ' + o.body);
      const first = body(o, 0, false);
      const [ox, oy] = ORIGIN[o.body] || [first.w / 2, first.h - 2];
      const sheet = new SpriteEngine.Sheet({ frameW: first.w, frameH: first.h, ox, oy });
      const move = [first.toCanvas()];
      for (let f = 1; f < 4; f++) move.push(body(o, f, false).toCanvas());
      sheet.add('move', move);
      sheet.add('idle', [move[0], move[1]]);
      sheet.add('hurt', [body(o, 2, true).toCanvas()]);
      return sheet;
    },
  };

  Eboria.Shared.CreatureGen = CreatureGen;
})();

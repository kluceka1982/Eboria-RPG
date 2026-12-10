/*
 * CreatureGen – prozeduraler Monster-Generator im Dark-Fantasy-Stil.
 *
 * Aus einem Seed, einem Körperbau und Materialrampen entstehen schattierte
 * Kreaturen mit Innenlinien, Outline und Animation. Gleicher Seed = gleiches
 * Monster, andere Seeds/Rampen = neue Varianten. Grafiken schauen nach rechts
 * (links wird gespiegelt).
 *
 *   CreatureGen.generate({ body: 'beetle'|'wisp'|'brute', seed, ramps:{...} })
 *   → SpriteEngine.Sheet mit 'move' (6 Frames), 'idle' (4) und 'hurt' (2)
 *
 * Jeder Körperbau bekommt (o, t, mode): t = Phase 0–1 im Zyklus,
 * mode = 'move' | 'idle' | 'hurt'.
 */
(function () {
  'use strict';

  const { Surface } = Eboria.Shared.PixelPainter;
  const { Palette, SpriteEngine, Util, CharacterRig } = Eboria.Shared;
  const M = () => Eboria.Shared.PixelMotifs;
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  const ik = (...a) => CharacterRig.ik(...a);

  /** Glühende Augen: heller Kern, Schein daneben. */
  function glowEyes(S, pts, rampName) {
    const r = Palette.ramp(rampName), n = r.length;
    for (const [x, y] of pts) {
      if (S.hd) {
        S.dot(x, y, r[n - 1]); S.dot(x + 0.5, y, r[n - 2]); S.dot(x, y + 0.5, r[n - 3]);
        S.dot(x - 0.5, y, r[n - 3], 0.7); S.dot(x + 1, y, r[n - 4], 0.5);
      } else {
        S.set(x, y, r[n - 1]);
        S.set(x - 1, y, r[n - 3], 0.7);
      }
    }
  }

  const BODIES = {
    /* Grabkriecher: gepanzerter Aaskäfer mit Stacheln, Gelenkbeinen und Mandibeln */
    beetle(o, t, mode) {
      const rnd = Util.rng(o.seed);
      const W = 56, H = 44, S = new Surface(W, H);
      const R = Object.assign({ shell: 'chitin', legs: 'chitin', eyes: 'ichor', belly: 'bone' }, o.ramps);
      const len = 12.5 + rnd() * 2, tall = 7.5 + rnd() * 1.2, horn = rnd() * 2.5;
      const ph = t * TAU, hurt = mode === 'hurt', idle = mode === 'idle';
      const bob = idle ? Math.sin(ph) * 0.4 : Math.abs(Math.sin(ph * 2)) * -0.6;
      const cx = 24, cy = 29.5 + bob + (hurt ? -1.5 : 0), ground = 40;
      const tilt = hurt ? -0.12 : 0;

      // Beine: drei Glieder, Dreifußgang (Gruppe A/B im Gegentakt)
      const legAt = (i, far) => {
        const grp = (i + (far ? 1 : 0)) % 2, step = idle ? 0 : Math.sin(ph + grp * Math.PI);
        const lift = idle ? 0 : Math.max(0, Math.cos(ph + grp * Math.PI)) * 2.2;
        const hx = cx - 7 + i * 7.5 + (far ? 1.5 : 0), hy = cy + 3 + i * tilt * 10;
        const fx = hx + (i - 1) * 4.5 + step * 3.2 + (hurt ? (i - 1) * 2 : 0), fyy = ground - lift - (far ? 1.6 : 0);
        const [kx, ky] = ik(hx, hy, fx, fyy, 5.4, 7.2, i === 0 ? 1 : -1);
        const lo = { bias: far ? -1.6 : 0, contour: !far };
        S.fillCapsule(hx, hy, kx, ky - 1, 1.5, 1.05, R.legs, lo);
        S.fillCapsule(kx, ky - 1, fx, fyy, 1.05, 0.5, R.legs, lo);
        S.fillEllipse(kx, ky - 1, 1.1, 1.1, R.legs, Object.assign({ bias: (far ? -1.6 : 0) + 0.6 }, lo));
        if (S.hd && !far) S.dot(fx + 0.5, fyy, Palette.color(R.belly, 5));
      };
      for (let i = 0; i < 3; i++) legAt(i, true);

      // Hinterleib mit Deckflügeln, Brust, Kopf
      S.fillEllipse(cx - 2, cy, len, tall, R.shell, { contrast: 1.25, tex: 'chipped', contour: true });
      S.fillEllipse(cx - 1, cy + tall * 0.55, len * 0.85, 2.2, R.belly, { bias: -1.5, onlyOpaque: true });  // Bauchplatten
      const thx = cx + len - 3, thy = cy + 0.6;
      S.fillEllipse(thx, thy, 5.2, 5, R.shell, { contrast: 1.2, contour: true });
      const hx = thx + 5, hy = thy + 1.5;
      S.fillEllipse(hx, hy, 3.8, 3.4, R.shell, { bias: -0.5, contour: true });
      // Mandibeln: gebogene Haken
      for (const [s, b] of [[-1, 0], [1, -1]]) {
        const pts = [[hx + 2, hy + s * 0.8], [hx + 6 + horn, hy + s * 1.6 - 0.5], [hx + 7.6 + horn, hy + s * 0.2 + 0.6], [hx + 5.4 + horn, hy + s * 0.3], [hx + 2.4, hy + s * 1.8]];
        S.fillPoly(pts, R.belly, { bias: b, contour: true });
      }
      // Deckflügelnaht, Segmentkanten, Rückenstacheln
      S.crease(cx - len + 2, cy - 0.5, cx + len - 4, cy - 1.4, R.shell, -2.5);
      if (S.hd) S.crease(cx - len + 2.5, cy, cx + len - 4, cy - 0.9, R.shell, 1.2);
      for (const k of [-0.6, -0.25, 0.1, 0.45]) {
        const x = cx - 2 + k * len, yTop = cy - tall * Math.sqrt(Math.max(0, 1 - k * k)) + 0.6;
        S.fillPoly([[x - 1.2, yTop + 1], [x - 1.8 - 0.6, yTop - 3.2 - (k < 0 ? 1 : 0)], [x + 1, yTop + 0.6]], R.shell, { bias: 0.8, contour: true });
        if (S.hd) for (let a = -70; a <= 70; a += 7) { const r = a * DEG; S.tint(x + Math.cos(r) * 1.4 + 1, cy + Math.sin(r) * tall * 0.9, R.shell, -1.2); }
      }
      // Grabschmutz und Knochensplitter auf dem Panzer
      for (let k = 0; k < 4; k++) {
        const bx = cx - len * 0.7 + rnd() * len * 1.2, by = cy - tall * 0.2 + rnd() * tall * 0.6;
        S.fillEllipse(bx, by, 1.4 + rnd(), 0.9, 'dirt', { onlyOpaque: true, bias: -1, rim: false });
      }
      M().drip(S, cx - len * 0.3, cy + tall * 0.6, 2.4, 'dirt', { index: 2 });
      if (S.hd) M().scratches(S, cx - len, cy - tall, len * 2, tall, R.shell, o.seed + 3, 5);
      for (let i = 0; i < 3; i++) legAt(i, false);
      S.outline({ factor: 0.28 });
      glowEyes(S, [[hx + 1.2, hy - 1.2], [hx + 2.2, hy - 0.2], [hx + 0.2, hy - 0.4]], R.eyes);
      return S;
    },

    /* Aschenwicht: schwebendes Leichentuch mit Glutrissen, Knochenarmen und Rauch */
    wisp(o, t, mode) {
      const rnd = Util.rng(o.seed);
      const W = 44, H = 58, S = new Surface(W, H);
      const R = Object.assign({ robe: 'ash', eyes: 'ember', claw: 'bone' }, o.ramps);
      const ph = t * TAU, hurt = mode === 'hurt';
      const float = Math.sin(ph) * 1.6 + (hurt ? -2.5 : 0);
      const cx = 21 + (hurt ? -1.5 : 0), top = 12 + float;
      const width = 10 + rnd() * 1.5;
      // Hinterer Gewandteil (länger, dunkler)
      const back = [[cx - 5, top + 5], [cx + 5, top + 5], [cx + width + 1, top + 28]];
      for (let i = 8; i >= 0; i--) {
        const x = cx - width - 2 + ((2 * width + 3) * i) / 8;
        back.push([x - Math.sin(ph) * 1.5, top + 36 + (i % 2 ? -5 : 2.5) + Math.sin(ph * 1 + i * 1.3) * 1.6]);
      }
      back.push([cx - width - 2, top + 26]);
      S.fillPoly(back, R.robe, { bias: -1.6, vertical: 0.8 });
      // Hinterer Knochenarm
      const armA = Math.sin(ph + 1) * 2;
      const claw = (x0, y0, x1, y1, far) => {
        S.fillCapsule(x0, y0, x1, y1, 0.7, 0.55, R.claw, { bias: far ? -1.5 : 0, contour: !far });
        for (const k of [-1, 0, 1]) {
          const a = Math.atan2(y1 - y0, x1 - x0) + k * 0.45;
          const ex = x1 + Math.cos(a) * 3.4, ey = y1 + Math.sin(a) * 3.4;
          S.fillCapsule(x1, y1, ex, ey + 0.6, 0.45, 0.2, R.claw, { bias: far ? -1.5 : 0 });
        }
      };
      S.fillCapsule(cx - 4, top + 10, cx - 9, top + 18 - armA, 2.3, 1.6, R.robe, { bias: -1.6 });
      claw(cx - 9, top + 18 - armA, cx - 11, top + 22 - armA, true);
      // Vorderes Gewand mit Zacken
      const front = [[cx - 6, top + 5], [cx + 6, top + 5], [cx + width, top + 24]];
      for (let i = 7; i >= 0; i--) {
        const x = cx - width + (2 * width * i) / 7;
        front.push([x, top + 30 + (i % 2 ? -4.5 : 2) + Math.sin(ph + i * 1.1) * 1.4]);
      }
      front.push([cx - width, top + 24]);
      S.fillPoly(front, R.robe, { vertical: 0.75, contour: true });
      // Falten und Glutrisse
      if (S.hd) {
        for (const [x0, x1] of [[-4, -7], [-1, -2.5], [2.5, 3.5], [5, 8]]) {
          S.crease(cx + x0, top + 11, cx + x1 + Math.sin(ph + x0) * 0.8, top + 29, R.robe, -1.6);
          S.crease(cx + x0 + 0.5, top + 12, cx + x1 + 0.5 + Math.sin(ph + x0) * 0.8, top + 27, R.robe, 1);
        }
      }
      const er = Palette.ramp(R.eyes), crack = Util.rng(o.seed + 9);
      for (let k = 0; k < 3; k++) {
        let x = cx - width * 0.6 + crack() * width * 1.2, y = top + 14 + crack() * 10;
        for (let s = 0; s < 6; s++) {
          const nx = x + crack.range(-1.2, 1.2), ny = y + crack.range(0.6, 1.6);
          if (S.alphaAt(nx, ny)) S.hair(x, y, nx, ny, er[Math.min(er.length - 1, 4 + (s % 3) + (Math.sin(ph * 2 + k) > 0.3 ? 1 : 0))]);
          x = nx; y = ny;
        }
      }
      // Kapuze: Spitze nach hinten geknickt, Öffnung nach vorn
      S.fillPoly([[cx - 4.5, top + 1], [cx - 9 - Math.sin(ph) * 1.2, top - 6], [cx - 1, top - 3]], R.robe, { vertical: 0.4 });
      S.fillEllipse(cx, top + 4, 7, 7.6, R.robe, { contour: true });
      S.fillEllipse(cx + 2, top + 5, 4.3, 4.8, R.robe, { index: 0 });
      if (S.hd) for (let a = 0; a < 360; a += 6) { const r = a * DEG; S.tint(cx + 2 + Math.cos(r) * 4.8, top + 5 + Math.sin(r) * 5.3, R.robe, a > 130 && a < 320 ? 1.7 : -0.6); }
      // Vorderer Arm, greift nach vorn
      const armB = Math.sin(ph) * 2.2;
      S.fillCapsule(cx + 4, top + 13, cx + 9.5, top + 20 + armB, 2.4, 1.8, R.robe, { contour: true });
      for (let k = 0; k < 3; k++) S.fillPoly([[cx + 8 + k, top + 20.5 + armB], [cx + 9 + k, top + 24 + armB + k], [cx + 10 + k, top + 20 + armB]], R.robe, { bias: -0.5 });
      claw(cx + 9.5, top + 20.5 + armB, cx + 13, top + 21 + armB, false);
      // Rauch- und Ascheschwaden
      const sm = Util.rng(o.seed + Math.round(t * 60));
      for (let k = 0; k < 10; k++) {
        const x = cx - width + sm() * width * 2, y = top + 28 + sm() * 12;
        S.set(x - Math.sin(ph) * 2, y, Palette.color(R.robe, 3 + (k % 3)), 0.35 + sm() * 0.3);
      }
      S.outline({ factor: 0.3 });
      glowEyes(S, [[cx + 1, top + 4.6], [cx + 4, top + 4.8]], R.eyes);
      S.speckle(cx - width, top + 22, width * 2, 12, R.eyes, { seed: o.seed + Math.round(t * 6), density: 0.025, indices: [5, 6, 7], onlyOpaque: true });
      return S;
    },

    /* Moorschlund: gebückte Bestie mit Hauern, Knochenspornen, Rippen und Moos */
    brute(o, t, mode) {
      const rnd = Util.rng(o.seed);
      const W = 64, H = 58, S = new Surface(W, H);
      const R = Object.assign({ hide: 'bog', moss: 'moss', eyes: 'ichor', claw: 'bone' }, o.ramps);
      const ph = t * TAU, hurt = mode === 'hurt', idle = mode === 'idle';
      const sw = idle ? Math.sin(ph) * 0.25 : Math.sin(ph);
      const bob = idle ? Math.sin(ph) * 0.6 : Math.abs(Math.sin(ph)) * 1.6;
      const cx = 29 + (hurt ? -2 : 0), cy = 30 - bob + (hurt ? -1 : 0), ground = 54;
      const bulk = 13 + rnd() * 2.5;

      // hinterer Arm und hinteres Bein (dunkler)
      const armLimb = (sx, sy, fwd, far) => {
        const hx = sx + 6 + fwd * 5, hy = ground - 2 - Math.max(0, -fwd) * 2.5;
        const [ex, ey] = ik(sx, sy, hx, hy, 10, 11, 1);
        const lo = { bias: far ? -1.8 : 0, contour: !far, tex: 'bog', texAmp: 0.35 };
        S.fillCapsule(sx, sy, ex, ey, 3.6, 2.6, R.hide, Object.assign({ bulge: 0.9 }, lo));
        S.fillCapsule(ex, ey, hx, hy - 1.5, 3, 2.2, R.hide, Object.assign({ bulge: 0.7 }, lo));
        if (!far && S.hd) S.crease(ex - 1.5, ey - 0.5, ex + 1.5, ey + 0.8, R.hide, -1.6);
        for (let k = -1; k <= 1; k++) S.fillPoly([[hx + k * 1.6 - 0.8, hy - 1.5], [hx + k * 1.8 + 2.6, hy + 1.4], [hx + k * 1.6 + 0.8, hy - 1]], R.claw, { bias: far ? -1.5 : 0, contour: !far });
      };
      const legLimb = (hx, fwd, far) => {
        const fx = hx + fwd * 4, fyy = ground - Math.max(0, fwd) * 2;
        const [kx, ky] = ik(hx, cy + 9, fx, fyy - 1.5, 7, 7, -1);
        const lo = { bias: far ? -1.8 : 0, contour: !far };
        S.fillCapsule(hx, cy + 9, kx, ky, 4, 3, R.hide, Object.assign({ bulge: 0.6 }, lo));
        S.fillCapsule(kx, ky, fx, fyy - 1.5, 3, 2.4, R.hide, lo);
        S.fillEllipse(fx + 1.4, fyy - 1, 3.4, 1.6, R.hide, lo);
      };
      armLimb(cx - 3, cy - 6, -sw, true);
      legLimb(cx - 6, sw, true);
      legLimb(cx - 2, -sw, false);

      // Rumpf mit Buckel
      S.fillEllipse(cx - 1, cy + 1, bulk, bulk - 2.5, R.hide, { contrast: 1.15, tex: 'bog', texAmp: 0.4, contour: true });
      S.fillEllipse(cx - 4, cy - 6, bulk * 0.72, bulk * 0.5, R.hide, { bias: 0.6, tex: 'bog', texAmp: 0.4, contour: true });
      // freiliegende Rippen an der Flanke
      const rx0 = cx - 1, ry0 = cy + 2;
      S.fillEllipse(rx0 - 1, ry0 + 1, 4.2, 3.2, 'bloodDry', { index: 1, onlyOpaque: true });
      for (let k = 0; k < 3; k++) {
        const yy = ry0 - 0.6 + k * 1.7;
        for (let a = 200; a <= 340; a += S.hd ? 8 : 20) {
          const r = a * DEG, x = rx0 - 1 + Math.cos(r) * (3.6 - k * 0.4), y = yy + 2.2 + Math.sin(r) * 1.6;
          if (S.alphaAt(x, y)) S.set(x, y, Palette.color(R.claw, a < 260 ? 5 : 3));
        }
      }
      // Knochensporne am Rücken
      for (let k = 0; k < 4; k++) {
        const a = (200 + k * 28) * DEG, bx = cx - 3 + Math.cos(a) * bulk * 0.78, by = cy - 4 + Math.sin(a) * bulk * 0.58;
        S.fillPoly([[bx - 1.4, by + 1], [bx + Math.cos(a) * 4.5 - 1.2, by + Math.sin(a) * 4.5 - 0.8], [bx + 1.4, by + 0.6]], R.claw, { contour: true, bias: k === 0 ? -0.8 : 0 });
      }
      // Moos auf dem Rücken, herabhängende Ranken
      S.noiseFill(cx - bulk - 2, cy - bulk - 2, bulk * 1.7, bulk * 0.95, R.moss, { seed: o.seed, scale: 3, base: 3, spread: 2, onlyOpaque: true, alpha: 0.8 });
      const hr = Util.rng(o.seed + 5);
      for (let k = 0; k < (S.hd ? 14 : 7); k++) {
        const x = cx - bulk * 0.9 + hr() * bulk * 1.4, y = cy - 4 + hr.range(-2, 2);
        M().drip(S, x, y, hr.range(2.5, 6), R.moss, { sway: Math.sin(ph + k) * 0.6, index: hr.int(2, 4) });
      }
      if (S.hd) for (const k of [5, 8, 11]) S.crease(cx - 9, cy + k - 1, cx + 6, cy + k + 1.5, R.hide, -1.3);

      // Kopf tief und vorgestreckt, Unterkiefer mit Hauern
      const hx = cx + bulk - 1, hy = cy - 2 + (idle ? Math.sin(ph) * 0.4 : sw * 0.5);
      S.fillEllipse(hx, hy, 5.6, 4.6, R.hide, { contour: true, tex: 'bog' });
      S.fillPoly([[hx - 2, hy + 1.5], [hx + 6.5, hy + 2], [hx + 6, hy + 5], [hx - 1, hy + 4.6]], R.hide, { bias: -0.8, contour: true });
      S.fillPoly([[hx + 3.6, hy + 2.4], [hx + 5.6, hy - 1.6], [hx + 5.2, hy + 2.6]], R.claw, { contour: true });
      S.fillPoly([[hx + 0.8, hy + 2.6], [hx + 2, hy - 0.6], [hx + 2.4, hy + 2.8]], R.claw, { contour: true, bias: -0.6 });
      S.fillEllipse(hx + 0.6, hy - 2.4, 3.6, 1.6, R.hide, { bias: 0.8 });                              // Stirnwulst
      // vorderer Arm mit Klauen (Knöchelgang)
      armLimb(cx + bulk * 0.45, cy - 3, sw, false);
      S.outline({ factor: 0.28 });
      glowEyes(S, [[hx + 2.4, hy - 1], [hx - 0.2, hy - 1.2]], R.eyes);
      return S;
    },
  };

  const ORIGIN = { beetle: [26, 40], wisp: [21, 55], brute: [30, 54] };

  const CreatureGen = {
    bodies: BODIES,

    generate(o) {
      const body = BODIES[o.body];
      if (!body) throw new Error('Unbekannter Körperbau: ' + o.body);
      const first = body(o, 0, 'move');
      const [ox, oy] = ORIGIN[o.body] || [first.w / 2, first.h - 2];
      const sheet = new SpriteEngine.Sheet({ frameW: first.w, frameH: first.h, ox, oy });
      const move = [first.toCanvas()];
      for (let f = 1; f < 6; f++) move.push(body(o, f / 6, 'move').toCanvas());
      sheet.add('move', move);
      sheet.add('idle', [0, 1, 2, 3].map((f) => body(o, f / 4, 'idle').toCanvas()));
      sheet.add('hurt', [body(o, 0.3, 'hurt').toCanvas(), body(o, 0.55, 'hurt').toCanvas()]);
      return sheet;
    },
  };

  Eboria.Shared.CreatureGen = CreatureGen;
})();

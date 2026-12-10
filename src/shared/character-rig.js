/*
 * CharacterRig – erzeugt animierte Figuren aus Daten (data/characters.js).
 *
 * Stil: Dark Fantasy im modernen 16-Bit-Remake-Look. Heroisch-schlanke
 * Proportionen (~5 Köpfe), Skelett mit Gelenken (Knie, Ellbogen über
 * Zwei-Knochen-IK), 3/4-Ansicht von vorn, Ausrüstung in Schichten (Wams,
 * Gürtel, Tasche, Scheide, Armschienen, Stiefel, Platten), Innenlinien
 * zwischen den Teilen (o.contour) und Folgebewegung von Umhang und Kapuze.
 *
 * Ergebnis ist ein Sheet mit den Animationen
 *   idle_{down,up,side} (4), walk_* (6), attack_* (5), hurt_* (2)
 * Seitenansichten sind nach rechts gezeichnet; links = gespiegelt.
 *
 * Neue Figur = neuer Eintrag in data/characters.js (Rampen, Proportionen,
 * Ausrüstung). Weitere Körper-Templates können in `templates` ergänzt werden.
 */
(function () {
  'use strict';

  const { Surface, LIGHT } = Eboria.Shared.PixelPainter;
  const { Palette, SpriteEngine, Util } = Eboria.Shared;
  const DEG = Math.PI / 180;
  const col = (r, i) => Palette.color(r, i);
  const top = (r) => Palette.ramp(r).length - 1;

  /** Zwei-Knochen-IK: Gelenk zwischen (ax, ay) und (bx, by); bend ±1 wählt die Seite. */
  function ik(ax, ay, bx, by, l1, l2, bend) {
    let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.01;
    const maxd = l1 + l2 - 0.05;
    if (d > maxd) { bx = ax + (dx / d) * maxd; by = ay + (dy / d) * maxd; dx = bx - ax; dy = by - ay; d = maxd; }
    d = Math.max(d, Math.abs(l1 - l2) + 0.05);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const ux = dx / d, uy = dy / d;
    return [ax + ux * a - uy * h * bend, ay + uy * a + ux * h * bend, bx, by];
  }

  /** Ausgefranster Saum: Punkte von rechts nach links, unregelmäßige Zacken. */
  function tatter(xL, xR, y, teeth, amp, phase, seed) {
    const rnd = Util.rng(seed || 7), pts = [];
    for (let i = teeth; i >= 0; i--) {
      const t = i / teeth, x = xL + (xR - xL) * t;
      const deep = i % 2 === 0 ? amp * (0.6 + rnd() * 0.7) : -amp * (0.2 + rnd() * 0.3);
      pts.push([x + (rnd() - 0.5) * 0.8, y + deep + Math.sin(phase + i * 1.7) * 0.7]);
    }
    return pts;
  }

  /* ---------------- Schwert ---------------- */

  /**
   * Schwert: Knauf, umwickelter Griff, geschwungene Parierstange, Klinge mit
   * zweifarbiger Fase (Lichtseite hell, Schattenseite dunkel) und Hohlkehle.
   */
  function drawSword(S, hx, hy, ang, len, R, o) {
    o = o || {};
    const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx;
    const P = (t, s) => [hx + dx * t + px * s, hy + dy * t + py * s];
    const blade = R.blade || 'iron', guard = R.guard || 'iron', grip = R.grip || 'leatherDark';
    const nb = top(blade);
    // Lichtseite der Klinge
    const sLit = px * LIGHT[0] + py * LIGHT[1] > 0 ? 1 : -1;
    const bw = o.width || 1.25;
    // Klinge (zwei Hälften)
    for (const s of [-1, 1]) {
      const pts = [P(2.3, 0), P(2.3, bw * s), P(len - 3.2, bw * 0.8 * s), P(len, 0)];
      S.fillPoly(pts, blade, { index: s === sLit ? nb - 1.5 : 2.5, dither: false });
    }
    if (S.hd) {
      S.hair(...P(2.8, 0), ...P(len * 0.72, 0), col(blade, 1));                 // Hohlkehle
      S.hair(...P(2.6, bw * sLit * 0.95), ...P(len - 3.4, bw * 0.75 * sLit), col(blade, nb)); // Schneide im Licht
      S.dot(...P(len * 0.45, bw * 0.5 * sLit), col(blade, nb));
    } else {
      for (let t = 3; t < len - 2; t++) S.set(...P(t, 0), col(blade, 1));
    }
    // Parierstange mit nach vorn gebogenen Enden
    S.fillCapsule(...P(1.7, -3.3), ...P(1.7, 3.3), 0.75, 0.75, guard, { contrast: 1.3 });
    S.fillEllipse(...P(2.4, -3.6), 0.85, 0.85, guard);
    S.fillEllipse(...P(2.4, 3.6), 0.85, 0.85, guard);
    // Griff + Knauf
    S.fillCapsule(...P(-2.6, 0), ...P(1, 0), 0.85, 0.85, grip, { rim: false });
    if (S.hd) for (const t of [-2, -1.2, -0.4, 0.4]) S.crease(...P(t, -0.9), ...P(t + 0.6, 0.9), grip, 1.2);
    S.fillEllipse(...P(-3.3, 0), 1.15, 1.15, guard, { contrast: 1.3 });
  }

  /** Scheide am Gürtel (leer bei gezogenem Schwert: nur Mundblech und Ortband). */
  function drawScabbard(S, x0, y0, x1, y1, R) {
    S.fillCapsule(x0, y0, x1, y1, 1.15, 0.85, R.belt, { contour: true });
    S.fillEllipse(x0, y0, 1.5, 0.9, R.guard, { contrast: 1.2 });
    S.fillEllipse(x1, y1, 1.1, 1.1, R.guard);
    if (S.hd) S.crease(x0 + 0.5, y0 + 1, x1 + 0.2, y1 - 1, R.belt, 1);
  }

  /* ---------------- Template: Humanoid ---------------- */

  const BODY = {
    legLen: 20, thigh: 10.5, shin: 10, torsoLen: 15, headR: 4.4, hoodR: 5.6, neck: 1.6,
    shoulder: 6.8, waist: 4.2, hipW: 2.9, hipHalf: 4.6, upperArm: 7.4, foreArm: 7, cloakLen: 26,
  };

  function humanoidFrame(def, dir, pose) {
    const F = def.frame;
    const B = Object.assign({}, BODY, def.body);
    const R = Object.assign({ gloves: def.ramps.belt, bracer: def.ramps.belt, grip: 'leatherDark' }, def.ramps);
    const S = new Surface(F.w, F.h);
    const seed = def.seed || 11;

    const cx = F.ox + (pose.lean || 0);
    const fy = F.oy;
    const bob = pose.bob || 0;
    const hip = fy - B.legLen + bob;
    const sh = hip - B.torsoLen - (pose.breathe || 0) * 0.5;
    const hy = sh - B.neck - B.headR + 0.6 + (pose.headBob || 0);
    const eye = def.eyes || [230, 210, 160, 255];
    const hasCloak = def.cloak !== false;
    const bare = def.head === 'bare';
    const A = Object.assign({}, def.armor);
    if (A.emblem) A.plate = true;
    const RA = R.armor || R.tunic;
    const RH = R.hair || 'hairBrown';
    const wlen = def.weapon ? def.weapon.length : 0;
    const sway = pose.sway || 0, flare = pose.flare || 0, phase = pose.phase || 0;
    const atk = pose.attack;

    /* ---------- Glieder ---------- */

    const leg = (hx, sideX, legPose, o) => {
      o = o || {};
      const fwd = legPose.fwd || 0, lift = legPose.lift || 0;
      let fx, fyy, kx, ky;
      if (dir === 'side') {
        fx = hx + fwd * 5.2; fyy = fy - lift * 3.2;
        [kx, ky] = ik(hx, hip + 0.5, fx, fyy - 0.4, B.thigh, B.shin, -1);
      } else {
        const toward = dir === 'down' ? 1 : -1;
        fx = hx + sideX * 0.35; fyy = fy + fwd * 1.3 * toward - lift * 2.6;
        kx = (hx + fx) / 2 + sideX * 0.35; ky = hip + (fyy - hip) * 0.5 + lift * 0.4;
      }
      const lo = { bias: o.bias || 0, contour: true };
      S.fillCapsule(hx, hip + 0.5, kx, ky, 2.5, 1.9, R.legs, Object.assign({ bulge: 0.35 }, lo));
      S.fillCapsule(kx, ky, fx, fyy - 2, 1.9, 1.4, R.legs, Object.assign({ bulge: 0.35 }, lo));
      // Stiefel: Schaft ab halber Wade, Stulpe, Fuß
      const bx = kx + (fx - kx) * 0.38, by = ky + (fyy - ky) * 0.38;
      S.fillCapsule(bx, by, fx, fyy - 1.6, 2.05, 1.8, R.boots, lo);
      S.fillEllipse(bx, by + 0.2, 2.4, 0.95, R.boots, { bias: (o.bias || 0) + 1, contour: true });
      if (dir === 'side') S.fillEllipse(fx + 1.5, fyy - 0.9, 2.9, 1.25, R.boots, lo);
      else S.fillEllipse(fx, fyy - 0.7 + (dir === 'down' ? 0.3 : 0), 2.15, 1.35, R.boots, lo);
      if (A.greaves) {
        S.fillEllipse(kx, ky, 2.1, 1.7, RA, { contrast: 1.3, contour: true });
        if (S.hd) S.dot(kx - 0.5, ky - 0.5, col(RA, top(RA)));
      }
      if (S.hd) {
        // Sohle, Riemen am Schaft
        const toe = dir === 'side' ? 4.3 : 2;
        S.crease(fx - 2, fyy + 0.3, fx + toe, fyy + 0.3, R.boots, -2);
        const m1 = 0.55, sx1 = bx + (fx - bx) * m1, sy1 = by + (fyy - 1.6 - by) * m1;
        S.crease(sx1 - 2, sy1, sx1 + 2, sy1 + 0.4, R.boots, -1.5);
        S.crease(sx1 - 2, sy1 - 0.5, sx1 + 2, sy1 - 0.1, R.boots, 1.1);
      }
    };

    /** Arm von der Schulter (sx, sy) zur Hand (hx, hy); bend wählt die Ellbogenseite. */
    const arm = (sx, sy, hx, hy, bend, o) => {
      o = o || {};
      const [ex, ey] = ik(sx, sy, hx, hy, B.upperArm, B.foreArm, bend);
      const lo = { bias: o.bias || 0, contour: true };
      S.fillCapsule(sx, sy, ex, ey, 2.15, 1.65, R.sleeve, Object.assign({ bulge: 0.3 }, lo));
      S.fillCapsule(ex, ey, hx, hy, 1.7, 1.35, R.sleeve, Object.assign({ bulge: 0.2 }, lo));
      // Armschiene auf dem Unterarm
      const t0 = 0.3, t1 = 0.85;
      S.fillCapsule(ex + (hx - ex) * t0, ey + (hy - ey) * t0, ex + (hx - ex) * t1, ey + (hy - ey) * t1, 1.85, 1.6, A.vambraces ? RA : R.bracer, Object.assign({ contrast: A.vambraces ? 1.25 : 1 }, lo));
      if (S.hd && !A.vambraces) {
        const mx = ex + (hx - ex) * 0.58, my = ey + (hy - ey) * 0.58, L = Math.hypot(hx - ex, hy - ey) || 1, ux = (hx - ex) / L, uy = (hy - ey) / L;
        S.crease(mx - uy * 1.6, my + ux * 1.6, mx + uy * 1.6, my - ux * 1.6, R.bracer, -1.6);
      }
      // Hand (Handschuh oder Haut)
      S.fillEllipse(hx, hy, 1.5, 1.45, R.gloves, lo);
      if (A.pauldrons && o.pauldron !== false) pauldron(sx, sy - 0.4, o.mirror, o.bias);
      return [ex, ey];
    };

    /** Schulterplatte aus drei Lagen mit Niete. */
    const pauldron = (x, y, mirror, bias) => {
      const o = { contrast: 1.3, contour: true, bias: bias || 0 };
      S.fillEllipse(x, y + 2.6, 2.9, 1.7, RA, Object.assign({}, o, { bias: (bias || 0) - 0.5 }));
      S.fillEllipse(x, y + 1.3, 3.3, 1.9, RA, o);
      S.fillEllipse(x, y, 3.6, 2.4, RA, o);
      if (S.hd) {
        Eboria.Shared.PixelMotifs.rivet(S, x + (mirror ? 1.2 : -1.2), y - 0.3, R.guard, 0.6);
        Eboria.Shared.PixelMotifs.scratches(S, x - 3, y - 2, 6, 3, RA, seed + (mirror ? 3 : 5), 2);
      }
    };

    /* ---------- Rumpf ---------- */

    const torso = () => {
      const side = dir === 'side';
      const shW = side ? 3.6 : B.shoulder, wW = side ? 3.2 : B.waist, hW = side ? 3.4 : B.hipHalf;
      const turn = dir === 'down' ? 0.7 : dir === 'up' ? -0.7 : 0;
      const pts = [
        [cx - shW + 0.6 + turn, sh - 0.4], [cx + shW - 0.6 + turn * 0.3, sh - 0.4],
        [cx + shW + 0.5 - turn * 0.5, sh + 2.4], [cx + wW - turn * 0.4, hip - 4.6],
        [cx + hW, hip + 0.6], [cx - hW, hip + 0.6], [cx - wW, hip - 4.6], [cx - shW - 0.4, sh + 2.4],
      ];
      if (side) { pts[0][0] -= 0.6; pts[3][0] += 0.6; } // Brust nach vorn, Rücken gerade
      S.fillPoly(pts, R.tunic, { vertical: 0.55, contour: true, tex: A.chain ? 'chain' : undefined });
      // Unterteil: Waffenrock / Kettensaum / Plattenrock
      const skirtTop = hip - 1.2, skirtLen = A.tassets ? 5.2 : 4.6;
      if (A.chain || A.tassets) {
        S.fillPoly([[cx - hW - 0.3, skirtTop], [cx + hW + 0.3, skirtTop], [cx + hW + 1, skirtTop + skirtLen + 1.2], [cx - hW - 1, skirtTop + skirtLen + 1.2]], 'iron', { tex: 'chain', texAmp: 1, bias: -1, contour: true });
      }
      if (A.tassets) {
        const n = side ? 2 : 3, w = (hW * 2 + 1.5) / n;
        for (let k = 0; k < n; k++) {
          const x0 = cx - hW - 0.75 + k * w;
          S.fillPoly([[x0 + 0.2, skirtTop], [x0 + w - 0.2, skirtTop], [x0 + w + 0.1, skirtTop + skirtLen], [x0 - 0.1, skirtTop + skirtLen]], RA, { contrast: 1.2, contour: true, bias: k === n - 1 ? -0.6 : 0 });
          if (S.hd) S.crease(x0 + 0.4, skirtTop + skirtLen - 0.6, x0 + w - 0.4, skirtTop + skirtLen - 0.6, RA, 1.3);
        }
      } else if (!A.chain) {
        const slit = dir === 'side' ? 0 : 0.4;
        for (const s of side ? [0] : [-1, 1]) {
          const xa = side ? cx - hW : s < 0 ? cx - hW - 0.2 : cx + slit, xb = side ? cx + hW : s < 0 ? cx - slit : cx + hW + 0.2;
          S.fillPoly([[xa, skirtTop], [xb, skirtTop], [xb + (s >= 0 ? 0.9 : 0.2), skirtTop + skirtLen], [xa - (s <= 0 ? 0.9 : 0.2), skirtTop + skirtLen + 0.4]], R.tunic, { bias: -0.6, contour: true, vertical: 0.3 });
        }
      }
      // Brustpanzer
      if (A.plate && dir !== 'up') {
        const pw = side ? 3.4 : B.shoulder - 1.1;
        const pp = [[cx - pw + turn, sh + 0.2], [cx + pw + turn * 0.3, sh + 0.2], [cx + pw - 0.6, sh + 5], [cx + wW - 0.6, hip - 3.2], [cx + (side ? 1.5 : 0), hip - 2.2], [cx - wW + 0.6, hip - 3.2], [cx - pw + 0.4, sh + 5]];
        S.fillPoly(pp, RA, { contrast: 1.35, vertical: 0.7, contour: true });
        if (dir === 'down') {
          for (let y = sh + 1; y < hip - 3; y += S.hd ? 0.5 : 1) { S.tint(cx + turn * 0.6 - 0.2, y, RA, 1.3); S.tint(cx + turn * 0.6 + 0.4, y, RA, -1.3); }
          if (A.emblem) {
            const ey = sh + 5;
            for (let a = 0; a < 360; a += S.hd ? 12 : 30) S.tint(cx + turn * 0.6 + Math.cos(a * DEG) * 2.1, ey + Math.sin(a * DEG) * 1.9, RA, a > 200 && a < 340 ? -1.6 : 1.6);
            S.fillEllipse(cx + turn * 0.6, ey, 0.9, 0.9, R.guard, { contrast: 1.4 });
          }
        }
        if (S.hd) Eboria.Shared.PixelMotifs.scratches(S, cx - pw, sh + 1, pw * 2, hip - sh - 4, RA, seed + 9, 4);
      } else if (dir === 'down') {
        // Wams: Mittelnaht mit Schnürung, Brustriemen
        const mx = cx + turn * 0.6;
        Eboria.Shared.PixelMotifs.stitch(S, mx, sh + 3.2, mx - 0.3, hip - 2.2, R.tunic);
        if (S.hd) {
          for (let y = sh + 3.6; y < sh + 8; y += 1.4) { S.dot(mx - 0.6, y, col(R.belt, 1)); S.dot(mx + 0.4, y + 0.5, col(R.belt, 1)); S.dot(mx, y + 0.3, col('linen', 4)); }
          // Faltenwurf zur Taille
          for (const [fx, k] of [[-3.5, 1], [3, -1]]) { S.crease(cx + fx, hip - 2.5, cx + fx * 0.75 + k, hip - 7, R.tunic, -1.4); S.crease(cx + fx + 0.5, hip - 2.5, cx + fx * 0.75 + k + 0.5, hip - 6.5, R.tunic, 0.9); }
        }
        if (def.weapon) {
          // Schwertgehänge: Riemen von der rechten Schulter zur linken Hüfte
          const sx0 = cx - B.shoulder + 1.6, sy0 = sh + 0.3, ex1 = cx + B.hipHalf - 0.6, ey1 = hip - 1.8;
          for (let t = 0; t <= 1; t += S.hd ? 0.02 : 0.05) {
            const x = sx0 + (ex1 - sx0) * t, y = sy0 + (ey1 - sy0) * t;
            S.set(x, y, col(R.belt, 2)); S.set(x + 0.5, y + (S.hd ? 0.5 : 1), col(R.belt, 1));
            if (S.hd) S.dot(x, y - 0.5, col(R.belt, 4));
          }
          S.fillRect(sx0 + (ex1 - sx0) * 0.45 - 0.8, sy0 + (ey1 - sy0) * 0.45 - 0.8, 1.6, 1.6, R.guard, { shade: 'bevel', index: 4, bevel: 0.5 });
        }
      } else if (dir === 'up' && S.hd) {
        S.crease(cx, sh + 1, cx, hip - 2, R.tunic, -1.2);                       // Rückennaht
        for (const fx of [-3, 3]) S.crease(cx + fx, sh + 2, cx + fx * 0.7, hip - 3, R.tunic, -0.9);
      }
      // Gürtel mit Schnalle, Tasche
      const bw = side ? 3.6 : B.hipHalf + 0.2;
      S.fillPoly([[cx - bw, hip - 2.6], [cx + bw, hip - 2.6], [cx + bw + 0.1, hip - 0.6], [cx - bw - 0.1, hip - 0.6]], R.belt, { index: 2.5, contour: true });
      if (S.hd) { S.crease(cx - bw, hip - 2.4, cx + bw, hip - 2.4, R.belt, 1.4); Eboria.Shared.PixelMotifs.stitch(S, cx - bw + 0.5, hip - 1.4, cx + bw - 0.5, hip - 1.4, R.belt, 1.2); }
      if (dir !== 'up') {
        const bx = side ? cx + 2.2 : cx + turn * 0.6;
        S.fillRect(bx - 1, hip - 2.9, 2, 2.6, R.guard, { shade: 'bevel', index: 4, bevel: 0.5 });
        if (S.hd) S.dot(bx - 0.1, hip - 1.8, col(R.guard, 0));
      }
      if (dir === 'down' || dir === 'side') {
        // Gürteltasche mit Lasche
        const px = dir === 'side' ? cx - 2.6 : cx - B.hipHalf + 1.3;
        S.fillRect(px - 1.5, hip - 1.4, 3, 3, R.belt, { shade: 'bevel', index: 3, bevel: 0.5, contour: true });
        S.fillPoly([[px - 1.7, hip - 1.6], [px + 1.7, hip - 1.6], [px + 1.4, hip + 0.2], [px - 1.4, hip + 0.2]], R.belt, { index: 4, contour: true });
        if (S.hd) S.dot(px, hip - 0.2, col(R.guard, 5));
      }
    };

    /* ---------- Kopf ---------- */

    const neck = () => {
      if (dir === 'up') S.fillCapsule(cx, sh + 0.5, cx, hy + 2, 1.6, 1.5, bare ? R.skin : R.hood, { bias: -1 });
      else S.fillCapsule(cx + (dir === 'side' ? 0.8 : 0), sh + 0.5, cx + (dir === 'side' ? 1 : 0), hy + 2.5, 1.5, 1.4, R.skin, { bias: -1, contour: true });
    };

    /** Gesicht von vorn (3/4): tiefe Augenhöhlen, Brauen, Nase mit Schattenseite, Mund. */
    const faceDown = (fx, fyc, shadowed) => {
      const sk = (i) => col(R.skin, i);
      const ey = fyc + 0.2;
      for (const m of [-1, 1]) {
        const ex = fx + m * 1.6 + (m > 0 ? -0.2 : 0);
        if (S.hd) {
          if (!shadowed) {
            S.hair(ex - 0.8, ey - 1.1, ex + 0.6, ey - 1.1 + (m > 0 ? 0.2 : 0), bare ? col(RH, 1) : sk(1)); // Braue
            S.dot(ex - 0.5, ey - 0.5, sk(2)); S.dot(ex, ey - 0.5, sk(2)); S.dot(ex + 0.5, ey - 0.5, sk(2)); // Augenhöhle
          }
          if (shadowed || def.eyeGlow) {
            // Augenglanz im Schatten der Kapuze
            S.dot(ex, ey, eye); S.dot(ex - 0.5, ey, Palette.darken(eye, 0.5)); S.dot(ex + 0.5, ey, Palette.darken(eye, 0.3));
            if (def.eyeGlow) { S.dot(ex, ey - 0.5, eye, 0.6); S.dot(ex + 0.5, ey - 0.5, eye, 0.35); }
          } else {
            // dunkle Iris mit Lichtpunkt, Unterlid
            S.dot(ex - 0.5, ey, Palette.darken(eye, 0.55)); S.dot(ex, ey, Palette.darken(eye, 0.22)); S.dot(ex - 0.5, ey - 0.5, Palette.darken(eye, 0.9));
            S.dot(ex, ey + 0.5, sk(3));
          }
        } else {
          S.set(ex, ey, eye);
        }
      }
      if (S.hd && !shadowed) {
        S.dot(fx + 0.3, ey + 1, sk(2)); S.dot(fx + 0.3, ey + 1.5, sk(2)); S.dot(fx - 0.2, ey + 1.5, sk(5)); // Nase
        S.hair(fx - 0.9, ey + 2.6, fx + 0.9, ey + 2.6, sk(1));                                        // Mund
        S.dot(fx, ey + 3.1, sk(4));
        S.tint(fx + 2.6, ey + 1.5, R.skin, -1); S.tint(fx + 2.6, ey + 2, R.skin, -1);                 // Wangenschatten
      } else if (S.hd && shadowed) {
        S.hair(fx - 0.6, ey + 2.6, fx + 0.6, ey + 2.6, sk(1));
      } else if (!shadowed) S.set(fx, ey + 2.5, sk(1));
    };

    const faceSide = (fx, fyc) => {
      const sk = (i) => col(R.skin, i);
      const ex = fx + 1.2, ey = fyc + 0.2;
      if (S.hd) {
        if (bare) S.hair(ex - 0.5, ey - 1.1, ex + 1, ey - 1.1, col(RH, 1));
        S.dot(ex, ey, eye); S.dot(ex - 0.5, ey, Palette.darken(eye, 0.4)); S.dot(ex, ey - 0.5, sk(2));
        if (def.eyeGlow) S.dot(ex + 0.5, ey, eye, 0.6);
        S.hair(ex + 0.2, ey + 2.6, ex + 1.5, ey + 2.6, sk(1));
      } else S.set(ex, ey, eye);
    };

    /** Haar-Strähnen als spitze Büschel entlang eines Bogens. */
    const locks = (hx, hyc, r, from, to, count, len, o) => {
      o = o || {};
      const rnd = Util.rng(seed + (o.seed || 0));
      for (let k = 0; k < count; k++) {
        const a = (from + ((to - from) * k) / Math.max(1, count - 1) + (rnd() - 0.5) * 8) * DEG;
        const bx = hx + Math.cos(a) * r * 0.7, by = hyc + Math.sin(a) * r * 0.7;
        const l = len * (0.75 + rnd() * 0.5), w = o.w || 1.3;
        const tx = hx + Math.cos(a) * (r + l) + (o.sweep || 0), ty = hyc + Math.sin(a) * (r + l) + (o.droop || 0) + (pose.hairLag || 0) * 0.4;
        const pxp = -Math.sin(a) * w, pyp = Math.cos(a) * w;
        if (o.curl) {
          // Locke: Knubbel in der Haarfarbe, heller Bogen oben links, dunkle Sichel unten rechts
          const lx = (bx + tx) / 2, ly = (by + ty) / 2;
          S.fillEllipse(lx, ly, 1.4, 1.25, RH, { rim: false, bias: rnd() < 0.3 ? -0.5 : 0 });
          for (let q = 0; q < 360; q += S.hd ? 30 : 90) {
            const qx = lx + Math.cos(q * DEG) * 1.05, qy = ly + Math.sin(q * DEG) * 0.95;
            S.tint(qx, qy, RH, q > 160 && q < 290 ? 1.3 : q > 330 || q < 110 ? -1.3 : 0);
          }
        }
        else S.fillPoly([[bx + pxp, by + pyp], [tx, ty], [bx - pxp, by - pyp]], RH, { contour: true, bias: rnd() < 0.3 ? -1 : 0, vertical: 0.3 });
      }
    };

    const bareHead = () => {
      const hx = cx + (dir === 'side' ? 0.6 : dir === 'down' ? -0.3 : 0);
      const curly = !!def.curls;
      if (dir === 'down') {
        S.fillEllipse(hx, hy - 0.2, B.headR + 0.5, B.headR + 0.3, RH, { bias: -1 });              // Haar hinten
        S.fillEllipse(hx, hy + 0.4, B.headR - 0.6, B.headR, R.skin, { contour: true });            // Schädel/Gesicht
        S.fillEllipse(hx + 0.2, hy + 3, 2.4, 1.5, R.skin, { contour: false });                     // Kinn
        S.fillEllipse(hx - B.headR + 0.5, hy + 1, 0.7, 1.1, R.skin, { bias: -1 });                 // Ohr
        S.fillEllipse(hx + B.headR - 0.6, hy + 1, 0.7, 1.1, R.skin, { bias: -1 });
        if (def.beard) {
          const RB = R.beard || RH;
          S.fillPoly([[hx - 2.9, hy + 1.6], [hx + 2.9, hy + 1.6], [hx + 2, hy + 4.6], [hx + 0.3, hy + 6.4], [hx - 1.6, hy + 4.8]], RB, { contour: true, vertical: 0.6 });
        }
        faceDown(hx, hy + 0.2, false);
        // Schopf und Stirnsträhnen
        S.fillEllipse(hx, hy - 2.3, B.headR - 0.2, 2.6, RH, { contour: true });
        locks(hx, hy - 1.6, B.headR - 1.4, 200, 340, curly ? 9 : 6, curly ? 1.4 : 1.2, { curl: curly, droop: curly ? 1.3 : 0.5, w: 1.2 });
        if (curly) { locks(hx, hy - 0.8, B.headR - 0.4, 178, 362, 9, 0.9, { curl: true, seed: 5 }); locks(hx, hy + 0.6, B.headR - 0.6, 150, 175, 2, 0.6, { curl: true, seed: 6 }); locks(hx, hy + 0.6, B.headR - 0.6, 365, 390, 2, 0.6, { curl: true, seed: 9 }); }
        if (curly) locks(hx, hy - 1.4, B.headR - 3, 205, 335, 4, 0.8, { curl: true, seed: 11 });
        else {
          // Haar über den Ohren
          S.fillPoly([[hx - B.headR - 0.2, hy - 1.6], [hx - B.headR + 1.6, hy - 1.2], [hx - B.headR + 0.9, hy + 2.2], [hx - B.headR - 0.4, hy + 1.6]], RH, { contour: true, vertical: 0.4 });
          S.fillPoly([[hx + B.headR + 0.2, hy - 1.6], [hx + B.headR - 1.6, hy - 1.2], [hx + B.headR - 0.9, hy + 2.2], [hx + B.headR + 0.4, hy + 1.6]], RH, { contour: true, vertical: 0.4, bias: -0.5 });
        }
      } else if (dir === 'side') {
        S.fillEllipse(hx - 0.8, hy, B.headR + 0.3, B.headR + 0.2, RH, { bias: -1 });
        S.fillPoly([[hx - 0.6, hy - 3.6], [hx + 3.6, hy - 1.6], [hx + 4.4, hy + 1.1], [hx + 3.4, hy + 1.6], [hx + 3.6, hy + 2.6], [hx + 2.4, hy + 4.4], [hx - 0.4, hy + 3.6]], R.skin, { contour: true, vertical: 0.4 });
        if (def.beard) S.fillPoly([[hx + 0.4, hy + 2], [hx + 3.4, hy + 2.6], [hx + 2.6, hy + 5.8], [hx + 0.4, hy + 4.2]], R.beard || RH, { contour: true });
        S.fillEllipse(hx - 0.2, hy + 1, 0.9, 1.3, R.skin, { bias: -1, contour: true });              // Ohr
        faceSide(hx + 1.4, hy + 0.2);
        S.fillEllipse(hx - 0.6, hy - 2.2, B.headR - 0.4, 2.6, RH, { contour: true });
        locks(hx - 0.8, hy - 1, B.headR - 1, 150, 290, curly ? 8 : 5, curly ? 1.2 : 2.2, { curl: curly, droop: 1, sweep: -0.6 });
        if (curly) locks(hx - 1, hy, B.headR, 100, 230, 6, 0.8, { curl: true, seed: 3 });
      } else {
        S.fillEllipse(hx, hy, B.headR + 0.2, B.headR + 0.1, RH, { contrast: 0.9 });
        S.fillEllipse(hx - B.headR - 0.1, hy + 1.2, 0.7, 1.1, R.skin, { bias: -1 });
        S.fillEllipse(hx + B.headR + 0.1, hy + 1.2, 0.7, 1.1, R.skin, { bias: -1 });
        locks(hx, hy, B.headR - 1, curly ? 0 : 20, curly ? 360 : 160, curly ? 14 : 7, curly ? 1 : 2.4, { curl: curly, droop: 1.6 });
      }
    };

    /** Spitze Gugel mit tiefem Schatten; das Gesicht liegt fast ganz im Dunkeln. */
    const hoodHead = () => {
      const tipLag = (pose.sway || 0) * -0.9;
      if (dir === 'down') {
        const hx = cx - 0.3;
        S.fillPoly([[hx - 2.6, hy - B.hoodR + 1.6], [hx + 0.9 + tipLag, hy - B.hoodR - 3], [hx + 2.6, hy - B.hoodR + 1.4]], R.hood, { vertical: 0.3 });
        S.fillEllipse(hx, hy, B.hoodR, B.hoodR + 0.3, R.hood, { contour: true });
        S.fillEllipse(hx + 0.1, hy + 1.1, 3.7, 4, R.hood, { index: 0 });                               // Öffnung
        S.fillEllipse(hx + 0.2, hy + 3.1, 2.3, 1.7, R.skin, { bias: -1.2, onlyOpaque: true });         // Kinn im Schatten
        faceDown(hx + 0.1, hy + 0.6, true);
        if (def.beard) S.fillPoly([[hx - 2.2, hy + 2.8], [hx + 2.4, hy + 2.8], [hx + 1.6, hy + 5.8], [hx + 0.2, hy + 7.2], [hx - 1.4, hy + 5.8]], R.beard || 'hairGrey', { contour: true, vertical: 0.7 });
        // heller Saum der Öffnung oben links, dunkler unten rechts
        for (let a = 0; a < 360; a += S.hd ? 5 : 12) {
          const x = hx + 0.1 + Math.cos(a * DEG) * 4.2, y = hy + 1.1 + Math.sin(a * DEG) * 4.5;
          S.tint(x, y, R.hood, a > 150 && a < 300 ? 1.6 : -0.9);
        }
      } else if (dir === 'side') {
        const hx = cx - 0.2;
        S.fillPoly([[hx - 4.4, hy - 1.6], [hx - 3 + tipLag, hy - B.hoodR - 2.6], [hx + 0.6, hy - B.hoodR + 0.6]], R.hood, { vertical: 0.3 });
        S.fillEllipse(hx, hy, B.hoodR - 0.2, B.hoodR + 0.3, R.hood, { contour: true });
        S.fillPoly([[hx + 1.6, hy - 2.6], [hx + 5.2, hy - 0.4], [hx + 5.4, hy + 3.4], [hx + 2, hy + 4.6]], R.hood, { index: 0 });
        S.fillPoly([[hx + 2.8, hy + 0.6], [hx + 4.8, hy + 1.2], [hx + 4.6, hy + 3.4], [hx + 2.6, hy + 4]], R.skin, { bias: -2 });
        faceSide(hx + 2.4, hy + 0.8);
        if (def.beard) S.fillPoly([[hx + 2.4, hy + 2.6], [hx + 4.8, hy + 3], [hx + 3.8, hy + 6.4], [hx + 2.2, hy + 4.8]], R.beard || 'hairGrey', { contour: true });
        if (S.hd) for (let t = 0; t <= 1; t += 0.05) S.tint(hx + 1.6 + t * 0.4, hy - 2.6 + t * 7.2, R.hood, 1.6);
      } else {
        const hx = cx;
        S.fillPoly([[hx - 2.4, hy - B.hoodR + 1.4], [hx - 0.6 + tipLag, hy - B.hoodR - 3.2], [hx + 2.4, hy - B.hoodR + 1.4]], R.hood, { vertical: 0.3 });
        S.fillEllipse(hx, hy, B.hoodR, B.hoodR + 0.4, R.hood, { contour: true });
        if (S.hd) { S.crease(hx, hy - B.hoodR, hx, hy + B.hoodR, R.hood, -1.5); S.crease(hx + 0.5, hy - B.hoodR + 1, hx + 0.5, hy + B.hoodR - 1, R.hood, 0.8); }
      }
    };

    /** Schulterumhang (Kapuzenkragen) mit gezacktem Saum. */
    const mantle = () => {
      const w = dir === 'side' ? 4.6 : B.shoulder + 1.6, off = dir === 'side' ? -0.8 : dir === 'down' ? -0.2 : 0;
      const hem = tatter(cx - w + off, cx + w + off, sh + 4.6, dir === 'side' ? 4 : 7, 1.2, phase, seed + 2);
      S.fillPoly([[cx - 3 + off, hy + 3.2], [cx + 3 + off, hy + 3.2], [cx + w + off, sh + 2.4]].concat(hem).concat([[cx - w + off, sh + 2.4]]), R.hood, { vertical: 0.8, contour: true });
      if (S.hd) for (const k of [-0.55, -0.1, 0.4]) S.crease(cx + off + k * w * 0.4, hy + 4, cx + off + k * w, sh + 4, R.hood, -1.3);
    };

    const head = () => (bare ? bareHead() : hoodHead());
    const collar = () => {
      if (!bare) return mantle();
      if (A.gorget) {
        if (dir === 'side') S.fillEllipse(cx + 0.6, sh + 0.3, 2.6, 1.6, RA, { contrast: 1.3, contour: true });
        else S.fillCapsule(cx - 2.8, sh + 0.2, cx + 2.8, sh + 0.2, 1.6, 1.6, RA, { contrast: 1.3, contour: true });
      }
    };

    /* ---------- Umhang ---------- */

    const cloakBack = () => {
      if (!hasCloak) return;
      const cl = B.cloakLen;
      if (dir === 'down') {
        const w0 = B.shoulder + 0.5, w1 = B.shoulder + 3 + flare * 0.6;
        S.fillPoly([[cx - w0, sh + 0.6], [cx + w0, sh + 0.6], [cx + w1 + sway, sh + cl - 3]].concat(tatter(cx - w1 + sway, cx + w1 + sway, sh + cl, 7, 1.6, phase, seed)).concat([[cx - w1 + sway, sh + cl - 3]]), R.cloak, { bias: -1.2, vertical: 0.3 });
      } else if (dir === 'side') {
        const back = 3 + flare * 3.5 + Math.abs(sway) * 0.6;
        S.fillPoly([[cx + 1.2, sh - 0.2], [cx - 2.8, sh + 0.4], [cx - 3.5 - back * 0.5, sh + cl * 0.55], [cx - 2.5 - back, sh + cl - 2.5]].concat(tatter(cx - 3 - back, cx + 0.8, sh + cl - flare * 1.5, 5, 1.6, phase, seed)).concat([[cx + 1.4, sh + cl * 0.5]]), R.cloak, { bias: -0.6, vertical: 0.5 });
        if (S.hd) for (const k of [0.3, 0.6]) S.crease(cx - 1 - back * k * 0.5, sh + 3, cx - 2 - back * k, sh + cl - 3, R.cloak, -1.5);
      }
    };

    const cloakFront = () => {
      // Rückansicht: Umhang deckt den Rücken
      if (!hasCloak || dir !== 'up') return;
      const cl = B.cloakLen, w0 = B.shoulder - 0.2, w1 = B.shoulder + 2.4 + flare * 0.5;
      S.fillPoly([[cx - w0, sh + 0.2], [cx + w0, sh + 0.2], [cx + w1 + sway, sh + cl - 3]].concat(tatter(cx - w1 + sway, cx + w1 + sway, sh + cl, 7, 1.6, phase, seed)).concat([[cx - w1 + sway, sh + cl - 3]]), R.cloak, { vertical: 0.35, contour: true });
      if (S.hd) {
        for (const k of [-0.6, -0.2, 0.25, 0.65]) {
          S.crease(cx + k * w0 * 0.7, sh + 3, cx + k * w1 + sway * 0.7, sh + cl - 2, R.cloak, -1.6);
          S.crease(cx + k * w0 * 0.7 + 0.5, sh + 3, cx + k * w1 + sway * 0.7 + 0.5, sh + cl - 3, R.cloak, 1);
        }
      }
    };

    /* ---------- Zusammensetzen ---------- */

    const legs = pose.legs || [{}, {}];
    const arms = pose.arms || [0, 0];
    const sword = (hx, hy, ang, len) => { if (def.weapon) drawSword(S, hx, hy, ang, len, R); };
    const scabbard = (x0, y0, x1, y1) => { if (def.weapon) drawScabbard(S, x0, y0, x1, y1, R); };
    const hand = (sx, sy, a) => [sx + Math.cos(a.angle) * (B.upperArm + B.foreArm) * a.reach * 0.92, sy + Math.sin(a.angle) * (B.upperArm + B.foreArm) * a.reach * 0.92];

    if (dir === 'down') {
      const nsx = cx - B.shoulder + 0.9, fsx = cx + B.shoulder - 1.2, shY = sh + 1.4;
      cloakBack();
      scabbard(cx + B.hipHalf - 0.2, hip - 1, cx + B.hipHalf + 2.6, hip + 10);
      leg(cx + B.hipW - 0.3, 1, legs[1], { bias: -0.4 });
      leg(cx - B.hipW, -1, legs[0]);
      // hinterer Arm (Schildseite)
      arm(fsx, shY, fsx + 1.2 + arms[1] * 0.4, shY + 13.6 + arms[1] * 1.4, -1, { bias: -0.4, mirror: true });
      torso();
      neck();
      if (atk) {
        const [hx, hy] = hand(nsx, shY, atk);
        if (atk.behind) { sword(hx, hy, atk.angle, wlen); arm(nsx, shY, hx, hy, 1); collar(); head(); }
        else { collar(); head(); arm(nsx, shY, hx, hy, 1); sword(hx, hy, atk.angle, wlen); }
      } else {
        collar(); head();
        const hx = nsx - 1.4 - arms[0] * 0.4, hy = shY + 13.6 + arms[0] * 1.4;
        arm(nsx, shY, hx, hy, 1);
        sword(hx, hy, (100 + arms[0] * 4) * DEG, wlen - 1);
      }
    } else if (dir === 'up') {
      const nsx = cx + B.shoulder - 0.9, fsx = cx - B.shoulder + 0.9, shY = sh + 1.4;
      let hx, hy, ang;
      if (atk) { [hx, hy] = hand(nsx, shY, atk); ang = atk.angle; }
      else { hx = nsx + 1.2 - arms[0] * 0.4; hy = shY + 13.6 + arms[0] * 1.4; ang = 80 * DEG; }
      if (!atk || !atk.front) sword(hx, hy, ang, wlen - (atk ? 0 : 1));  // hinter dem Körper
      leg(cx - B.hipW, -1, legs[1]);
      leg(cx + B.hipW, 1, legs[0]);
      scabbard(cx - B.hipHalf + 0.4, hip - 1, cx - B.hipHalf - 2.2, hip + 9.5);
      torso();
      neck();
      arm(fsx, shY, fsx - 1.2 - arms[1] * 0.4, shY + 13.6 + arms[1] * 1.4, 1, { bias: -0.3 });
      if (!atk) arm(nsx, shY, hx, hy, -1, { mirror: true });
      cloakFront();
      if (atk) { arm(nsx, shY, hx, hy, -1, { mirror: true }); if (atk.front) sword(hx, hy, ang, wlen); }
      collar();
      head();
    } else {
      const shX = cx - 0.6, shY = sh + 2;
      arm(cx + 0.8, sh + 1.8, cx + 0.8 - arms[1] * 4, sh + 15.4 - Math.abs(arms[1]) * 0.8, 1, { bias: -1.2, pauldron: false });
      leg(cx - 0.3, 0, legs[1], { bias: -1 });
      cloakBack();
      scabbard(cx - 2.2, hip - 1.4, cx - 6.5, hip + 8.5);
      torso();
      leg(cx + 0.3, 0, legs[0]);
      neck();
      if (!bare) mantle(); else collar();
      head();
      if (atk) {
        const [hx, hy] = hand(shX, shY, atk);
        arm(shX, shY, hx, hy, 1);  // Ellbogen nach hinten/unten (Blick nach rechts)
        sword(hx, hy, atk.angle, wlen);
      } else {
        const hx = shX + 1.4 + arms[0] * 4, hy = shY + 13.6 - Math.abs(arms[0]) * 0.8;
        sword(hx, hy, (62 + arms[0] * 6) * DEG, wlen - 1);
        arm(shX, shY, hx, hy, 1);
      }
    }

    S.outline({ factor: def.outline == null ? 0.3 : def.outline });
    return S.toCanvas();
  }

  /**
   * Posen pro Animation. Winkel in Bildschirmkoordinaten (0° = rechts, 90° = unten).
   * legs[i] = { fwd (−1…1 Schritt), lift (0…1 Fuß gehoben) }, arms[i] = Schwung.
   * sway/flare/hairLag folgen der Bewegung mit Verzögerung (Umhang, Kapuze, Haar).
   */
  const POSES = {
    idle: () => [0, 1, 2, 3].map((i) => {
      const b = Math.sin((i / 4) * Math.PI * 2);
      return { breathe: (b + 1) / 2, sway: Math.sin((i / 4) * Math.PI * 2 - 1.2) * 0.5, phase: i * 0.4, arms: [b * 0.15, -b * 0.15], hairLag: b * 0.3 };
    }),
    walk: () => [0, 1, 2, 3, 4, 5].map((i) => {
      const th = (i / 6) * Math.PI * 2, s = Math.sin(th), c = Math.cos(th);
      return {
        legs: [{ fwd: s, lift: Math.max(0, c) * 0.9 }, { fwd: -s, lift: Math.max(0, -c) * 0.9 }],
        arms: [-s, s],
        bob: -(1 - Math.abs(s)) * 0.9 + 0.3,
        sway: Math.sin(th - 1.3) * 0.9, flare: 0.6 + 0.4 * Math.abs(Math.sin(th - 1)), hairLag: Math.sin(th - 1.3),
        phase: i * 1.05,
      };
    }),
    attack: (dir) => {
      const arcs = {
        down: [[210, 0.75, true], [165, 0.95, false], [95, 1, false], [30, 0.95, false], [55, 0.8, false]],
        up: [[25, 0.75, false, false], [-20, 0.95, false, false], [-90, 1, false, true], [-160, 0.95, false, true], [-140, 0.8, false, true]],
        side: [[-125, 0.75], [-80, 0.95], [-10, 1], [55, 0.95], [40, 0.8]],
      }[dir];
      const lean = { side: [-1, -0.4, 1.2, 1.4, 0.6], down: [0, 0, 0, 0, 0], up: [0, 0, 0, 0, 0] }[dir];
      return arcs.map(([a, reach, behind, front], i) => ({
        attack: { angle: a * DEG, reach, behind, front },
        lean: lean[i], bob: i === 2 || i === 3 ? 0.8 : 0, breathe: i === 0 ? 1 : 0,
        legs: [{ fwd: i >= 2 ? 0.5 : -0.2 }, { fwd: i >= 2 ? -0.3 : 0.2 }],
        arms: [0, i >= 2 ? 0.6 : -0.3], sway: [0.2, -0.3, -0.9, -0.6, -0.2][i], flare: i >= 2 ? 0.8 : 0.3, phase: i,
        hairLag: [0.3, 0, -0.8, -0.6, -0.2][i],
      }));
    },
    hurt: (dir) => [
      { lean: dir === 'side' ? -2 : 0, bob: 0.8, headBob: -0.8, arms: [0.9, -0.9], legs: [{ fwd: -0.4 }, { fwd: 0.3 }], sway: 1, flare: 0.8, phase: 2, hairLag: 1 },
      { lean: dir === 'side' ? -1 : 0, bob: 0.4, headBob: 0.3, arms: [0.4, -0.3], legs: [{ fwd: -0.2 }, { fwd: 0.1 }], sway: 0.4, flare: 0.4, phase: 2.6, hairLag: 0.4 },
    ],
  };

  const templates = {
    humanoid(def) {
      const F = def.frame;
      const sheet = new SpriteEngine.Sheet({ frameW: F.w, frameH: F.h, ox: F.ox, oy: F.oy });
      for (const dir of ['down', 'up', 'side']) {
        for (const anim of Object.keys(POSES)) {
          sheet.add(anim + '_' + dir, POSES[anim](dir).map((p) => humanoidFrame(def, dir, p)));
        }
      }
      return sheet;
    },
  };

  const CharacterRig = {
    templates,
    /** Figur aus Definition bauen → SpriteEngine.Sheet */
    build(def) {
      const t = templates[def.template || 'humanoid'];
      if (!t) throw new Error('Unbekanntes Figuren-Template: ' + def.template);
      return t(def);
    },
    drawSword,
    ik,
  };

  Eboria.Shared.CharacterRig = CharacterRig;
})();

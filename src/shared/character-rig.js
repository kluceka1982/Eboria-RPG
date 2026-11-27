/*
 * CharacterRig – erzeugt animierte Figuren aus Daten (data/characters.js).
 *
 * Eine Figur besteht aus Körperteilen (Beine, Torso, Arme, Kopf/Kapuze, Umhang,
 * Waffe), die mit PixelPainter-Primitiven gezeichnet und schattiert werden.
 * Pro Frame berechnet eine Pose die Teil-Positionen (Schrittweite, Armschwung,
 * Wippen, Schwertwinkel). Ergebnis ist ein Sheet mit den Animationen
 *   idle_{down,up,side} (2), walk_* (4), attack_* (3), hurt_* (1)
 * Seitenansichten sind nach rechts gezeichnet; links = gespiegelt.
 *
 * Neue Figur = neuer Eintrag in data/characters.js (andere Rampen, Proportionen,
 * Ausrüstung). Weitere Körper-Templates können in `templates` ergänzt werden.
 */
(function () {
  'use strict';

  const { Surface } = Eboria.Shared.PixelPainter;
  const { Palette, SpriteEngine } = Eboria.Shared;
  const DEG = Math.PI / 180;

  /** Ausgefranster Saum (für Umhänge): Punkte von rechts nach links. */
  function tatter(xL, xR, y, teeth, amp, phase) {
    const pts = [];
    for (let i = teeth; i >= 0; i--) {
      const t = i / teeth;
      const x = xL + (xR - xL) * t;
      const dy = (i % 2 === 0 ? amp : -amp * 0.3) + Math.sin(phase + i * 1.7) * 0.8;
      pts.push([x, y + dy]);
    }
    return pts;
  }

  /** Schwert: Knauf, Griff, Parierstange, Klinge mit Hohlkehle. */
  function drawSword(S, hx, hy, ang, len, R) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const px = -dy, py = dx; // senkrecht
    S.fillEllipse(hx - dx * 3, hy - dy * 3, 1.4, 1.4, R.guard);
    S.fillCapsule(hx - dx * 2.5, hy - dy * 2.5, hx + dx * 1.5, hy + dy * 1.5, 1.1, 1.1, R.belt);
    const gx = hx + dx * 2.2, gy = hy + dy * 2.2;
    S.fillCapsule(gx - px * 3.6, gy - py * 3.6, gx + px * 3.6, gy + py * 3.6, 1, 1, R.guard);
    S.fillCapsule(hx + dx * 3.2, hy + dy * 3.2, hx + dx * len, hy + dy * len, 1.7, 0.6, R.blade, { contrast: 1.35 });
    // Hohlkehle: helle Mittellinie
    const hi = Palette.color(R.blade, 7);
    for (let t = 5; t < len - 3; t += 1) S.set(hx + dx * t, hy + dy * t, hi, 0.75);
  }

  /* ---------------- Template: Humanoid ---------------- */

  function humanoidFrame(def, dir, pose) {
    const F = def.frame;
    const B = Object.assign({ legLen: 14, torsoLen: 17, headR: 6, hoodR: 7.5, shoulder: 8, hipW: 3, armLen: 11, cloakLen: 20 }, def.body);
    const R = def.ramps;
    const S = new Surface(F.w, F.h);

    const cx = F.ox + (pose.lean || 0);
    const fy = F.oy;
    const bob = pose.bob || 0;
    const hip = fy - B.legLen + bob;
    const sh = hip - B.torsoLen;
    const head = sh - B.headR - 1 + (pose.headBob || 0);
    const eye = def.eyes || [230, 210, 160, 255];
    const hasCloak = def.cloak !== false;
    const cl = B.cloakLen;

    const leg = (hx, sL, side, bias) => {
      const lift = Math.max(0, -sL) * 2.5;
      const fwd = Math.max(0, sL) * 1;
      const fx = hx + (dir === 'side' ? sL * 5 : 0);
      const fyy = fy - lift + (dir === 'side' ? 0 : fwd);
      const o = { bias: bias || 0 };
      S.fillCapsule(hx, hip, fx, fyy - 4, 2.7, 2.3, R.legs, o);
      S.fillCapsule(fx, fyy - 5, fx, fyy - 1.5, 2.6, 2.6, R.boots, o);
      S.fillEllipse(fx + (dir === 'side' ? 1.5 : 0), fyy - 1, dir === 'side' ? 3.6 : 2.9, 2, R.boots, o);
    };

    const arm = (sx, sy, hx, hy, bias) => {
      const o = { bias: bias || 0 };
      S.fillCapsule(sx, sy, hx, hy, 2.5, 2, R.sleeve, o);
      S.fillEllipse(hx, hy + 0.5, 1.9, 1.9, R.skin, o);
    };

    const torso = (w, front) => {
      S.fillPoly([[cx - w, sh], [cx + w, sh], [cx + w - 1, hip + 1], [cx - w + 1, hip + 1]], R.tunic);
      if (front && dir === 'down') {
        // Brustriemen
        S.line(cx - w + 1, sh + 1, cx + w - 2, hip - 3, Palette.color(R.belt, 1));
        S.line(cx - w + 2, sh + 1, cx + w - 1, hip - 3, Palette.color(R.belt, 3));
      }
      // Gürtel + Schnalle
      S.fillRect(cx - w + 0.5, hip - 3, (w - 0.5) * 2, 2, R.belt, { shade: 'bevel', index: 2 });
      if (dir !== 'up') S.fillRect(cx + (dir === 'side' ? 2 : -1), hip - 3, 2, 2, R.guard, { index: 5 });
      // Waffenrock unter dem Gürtel
      S.fillPoly([[cx - w + 0.5, hip - 1], [cx + w - 0.5, hip - 1], [cx + w + 0.5, hip + 4], [cx - w - 0.5, hip + 4]], R.tunic, { bias: -1 });
    };

    const mantle = (xL, xR, sideShift) => {
      S.fillPoly([[cx + xL + 2, head + 3], [cx + xR - 2, head + 3], [cx + xR + 2 + sideShift, sh + 4], [cx + xL - 2 + sideShift, sh + 5]], R.hood, { vertical: 0.9 });
    };

    const hoodHead = (face) => {
      const hx = cx + (face === 'side' ? -0.5 : 0);
      S.fillEllipse(hx, head, B.hoodR - (face === 'side' ? 0.3 : 0), B.hoodR, R.hood);
      // Kapuzenspitze
      S.fillCapsule(hx - (face === 'side' ? 2 : 0), head - B.hoodR + 1, hx - (face === 'side' ? 3.5 : 0), head - B.hoodR - 1.2, 1.4, 0.7, R.hood);
      if (face === 'down') {
        S.fillEllipse(cx, head + 1.6, 4.6, 4.9, R.skin);
        for (let x = -4; x <= 4; x++) { S.shift(cx + x, head - 2, R.skin, -3); S.shift(cx + x, head - 1, R.skin, -2); }
        S.set(cx - 2, head + 2, eye); S.set(cx + 2, head + 2, eye);
        S.set(cx - 2, head + 3, Palette.darken(eye, 0.45)); S.set(cx + 2, head + 3, Palette.darken(eye, 0.45));
      } else if (face === 'side') {
        S.fillEllipse(cx + 3, head + 1.6, 3.1, 4.6, R.skin);
        for (let x = 1; x <= 6; x++) S.shift(cx + x, head - 2, R.skin, -3);
        S.fillCapsule(cx + 0.5, head - 4.5, cx + 5.5, head - 2.8, 1.4, 1, R.hood);
        S.set(cx + 4, head + 2, eye);
        S.set(cx + 4, head + 3, Palette.darken(eye, 0.45));
      } else {
        // Rückseite: Naht der Kapuze
        for (let y = -5; y <= 5; y++) S.shift(cx, head + y, R.hood, -1);
      }
    };

    const s = pose.stride || 0;
    const sw = pose.swing || 0;
    const atk = pose.attack;
    const phase = pose.phase || 0;

    if (dir === 'down') {
      if (hasCloak) {
        S.fillPoly([[cx - B.shoulder, sh + 1], [cx + B.shoulder, sh + 1]].concat(
          tatter(cx - B.shoulder - 3, cx + B.shoulder + 3, sh + cl, 6, 2, phase)), R.cloak, { bias: -1 });
      }
      leg(cx - B.hipW, s, 'l');
      leg(cx + B.hipW, -s, 'r');
      torso(7, true);
      // Linker Arm (Schildseite, Bildschirm rechts)
      arm(cx + B.shoulder, sh + 2, cx + B.shoulder + 1, sh + B.armLen + 1 + sw * 1.5);
      const shX = cx - B.shoulder, shY = sh + 2;
      if (atk) {
        const hx = shX + Math.cos(atk.angle) * B.armLen * atk.reach, hy = shY + Math.sin(atk.angle) * B.armLen * atk.reach;
        mantle(-8, 8, 0);
        hoodHead('down');
        arm(shX, shY, hx, hy);
        drawSword(S, hx, hy, atk.angle, def.weapon.length, R);
      } else {
        const hx = shX - 1, hy = sh + B.armLen + 1 - sw * 1.5;
        arm(shX, shY, hx, hy);
        drawSword(S, hx, hy, 100 * DEG, def.weapon.length - 2, R);
        mantle(-8, 8, 0);
        hoodHead('down');
      }
    } else if (dir === 'up') {
      const shX = cx + B.shoulder, shY = sh + 2;
      let hx, hy, ang;
      if (atk) {
        hx = shX + Math.cos(atk.angle) * B.armLen * atk.reach; hy = shY + Math.sin(atk.angle) * B.armLen * atk.reach; ang = atk.angle;
      } else {
        hx = shX + 1; hy = sh + B.armLen + 1 + sw * 1.5; ang = 80 * DEG;
      }
      drawSword(S, hx, hy, ang, def.weapon.length - (atk ? 0 : 2), R); // hinter dem Körper
      leg(cx - B.hipW, s, 'l');
      leg(cx + B.hipW, -s, 'r');
      torso(7, false);
      if (hasCloak) {
        S.fillPoly([[cx - B.shoulder + 1, sh + 2], [cx + B.shoulder - 1, sh + 2]].concat(
          tatter(cx - B.shoulder - 2, cx + B.shoulder + 2, sh + cl, 6, 2, phase)), R.cloak, { vertical: 0.4 });
      }
      arm(cx - B.shoulder, sh + 2, cx - B.shoulder - 1, sh + B.armLen + 1 - sw * 1.5);
      arm(shX, shY, hx, hy);
      mantle(-8, 8, 0);
      hoodHead('up');
    } else {
      // Seitenansicht (nach rechts)
      arm(cx + 1, sh + 2, cx + 1 - sw * 4, sh + B.armLen + 1, -1); // hinterer Arm
      leg(cx, -s, 'b', -1);                                         // hinteres Bein
      if (hasCloak) {
        S.fillPoly([[cx - 3, sh + 1], [cx + 3, sh + 1], [cx + 2, sh + cl - 3]].concat(
          tatter(cx - 10 - Math.abs(s) * 1.5, cx + 1, sh + cl, 4, 2, phase)), R.cloak, { bias: -1 });
      }
      torso(4.5, true);
      leg(cx, s, 'f');
      mantle(-5, 5, -1);
      hoodHead('side');
      const shX = cx - 1, shY = sh + 3;
      if (atk) {
        const hx = shX + Math.cos(atk.angle) * B.armLen * atk.reach, hy = shY + Math.sin(atk.angle) * B.armLen * atk.reach;
        arm(shX, shY, hx, hy);
        drawSword(S, hx, hy, atk.angle, def.weapon.length, R);
      } else {
        const hx = shX + 2 + sw * 4, hy = sh + B.armLen + 1;
        drawSword(S, hx, hy, 65 * DEG, def.weapon.length - 2, R);
        arm(shX, shY, hx, hy);
      }
    }

    S.outline({ factor: def.outline == null ? 0.3 : def.outline });
    return S.toCanvas();
  }

  /** Posen pro Animation. Winkel in Bildschirmkoordinaten (0° = rechts, 90° = unten). */
  const POSES = {
    idle: () => [{ bob: 0, phase: 0 }, { bob: 0, headBob: 1, phase: 0.6 }],
    walk: () => [
      { stride: 1, swing: -1, bob: 0, phase: 0 },
      { stride: 0, swing: 0, bob: -1, phase: 1 },
      { stride: -1, swing: 1, bob: 0, phase: 2 },
      { stride: 0, swing: 0, bob: -1, phase: 3 },
    ],
    attack: (dir) => {
      const arcs = {
        down: [160, 95, 25],
        up: [-15, -90, -165],
        side: [-80, -10, 60],
      }[dir];
      return arcs.map((a, i) => ({ attack: { angle: a * DEG, reach: i === 1 ? 1 : 0.85 }, lean: dir === 'side' ? (i - 0.5) : 0, bob: i === 1 ? 1 : 0, phase: i }));
    },
    hurt: (dir) => [{ lean: dir === 'side' ? -2 : 0, bob: -1, swing: 1, stride: 0.4, headBob: -1, phase: 2 }],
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
  };

  Eboria.Shared.CharacterRig = CharacterRig;
})();

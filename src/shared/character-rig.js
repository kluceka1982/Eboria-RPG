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
    if (S.hd) {
      // feine Hohlkehle mit Schattenkante, Griffwicklung
      const at = (t, o) => [hx + dx * t + px * o, hy + dy * t + py * o];
      S.hair(...at(4.5, 0), ...at(len - 4, 0), hi);
      S.hair(...at(4.5, 0.55), ...at(len * 0.72, 0.4), Palette.color(R.blade, 2));
      for (const t of [-1.8, -0.6, 0.6]) S.hair(...at(t, -0.9), ...at(t + 0.5, 0.9), Palette.color(R.belt, 4));
      return;
    }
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
    // Optionale Ausrüstung: offenes Haar statt Kapuze, Rüstungsteile
    const bare = def.head === 'bare';
    const A = def.armor || {};
    const RA = R.armor || R.tunic;
    const RH = R.hair || 'hairBlond';
    // Waffe optional (z. B. Dorfbewohner ohne Schwert)
    const wlen = def.weapon ? def.weapon.length : 0;
    const sword = (...args) => { if (def.weapon) drawSword(...args); };

    const leg = (hx, sL, side, bias) => {
      const lift = Math.max(0, -sL) * 2.5;
      const fwd = Math.max(0, sL) * 1;
      const fx = hx + (dir === 'side' ? sL * 5 : 0);
      const fyy = fy - lift + (dir === 'side' ? 0 : fwd);
      const o = { bias: bias || 0 };
      S.fillCapsule(hx, hip, fx, fyy - 4, 2.7, 2.3, R.legs, o);
      S.fillCapsule(fx, fyy - 5, fx, fyy - 1.5, 2.6, 2.6, R.boots, o);
      S.fillEllipse(fx + (dir === 'side' ? 1.5 : 0), fyy - 1, dir === 'side' ? 3.6 : 2.9, 2, R.boots, o);
      if (S.hd) {
        // Stiefelschaft, Schnürung, Sohle
        S.crease(fx - 2.5, fyy - 6.5, fx + 2.5, fyy - 6.5, R.boots, 1.6);
        S.crease(fx - 2.5, fyy - 6, fx + 2.5, fyy - 6, R.boots, -1.2);
        if (dir !== 'up') for (const k of [5, 3.8]) S.crease(fx - 1 + (dir === 'side' ? 1 : 0), fyy - k, fx + 1 + (dir === 'side' ? 1 : 0), fyy - k + 0.5, R.boots, 1.3);
        const toe = dir === 'side' ? 4.5 : 2.5;
        S.crease(fx - 2.5, fyy + 0.4, fx + toe, fyy + 0.4, R.boots, -1.5);
      }
    };

    const arm = (sx, sy, hx, hy, bias) => {
      const o = { bias: bias || 0 };
      S.fillCapsule(sx, sy, hx, hy, 2.5, 2, R.sleeve, o);
      S.fillEllipse(hx, hy + 0.5, 1.9, 1.9, R.skin, o);
      if (S.hd) {
        // Ärmelbund und Finger
        const L = Math.hypot(hx - sx, hy - sy) || 1, ux = (hx - sx) / L, uy = (hy - sy) / L;
        const b = L - 1.8, cxA = sx + ux * b, cyA = sy + uy * b;
        S.crease(cxA - uy * 2, cyA + ux * 2, cxA + uy * 2, cyA - ux * 2, R.sleeve, -1.4);
        S.crease(cxA - ux * 0.6 - uy * 2, cyA - uy * 0.6 + ux * 2, cxA - ux * 0.6 + uy * 2, cyA - uy * 0.6 - ux * 2, R.sleeve, 1);
        for (const k of [-0.7, 0.4]) S.crease(hx + k - uy * 0.2, hy + 1, hx + k + ux * 0.6, hy + 1.8, R.skin, -1.1);
      }
    };

    const torso = (w, front) => {
      S.fillPoly([[cx - w, sh], [cx + w, sh], [cx + w - 1, hip + 1], [cx - w + 1, hip + 1]], R.tunic);
      if (front && dir === 'down' && A.emblem) {
        // Brustpanzer: Mittelgrat + rundes Ornament
        for (let y = sh + 1; y < hip - 3; y++) S.shift(cx, y, R.tunic, 1);
        const ey = sh + 6.5, hi = Palette.color(R.guard, 4), lo = Palette.color(R.guard, 2);
        for (let a = 0; a < 360; a += 20) {
          const px = cx + Math.cos(a * DEG) * 2.6, py = ey + Math.sin(a * DEG) * 2.4;
          S.set(px, py, a > 180 ? hi : lo);
        }
        S.set(cx, ey, Palette.color(R.guard, 6));
        // Brustplattenkante
        for (let x = -w + 1; x <= w - 1; x++) S.shift(cx + x, sh + 3 + Math.round(Math.abs(x) * 0.3), R.tunic, -1);
      } else if (S.hd && front && dir === 'down') {
        // Kragen, Faltenwurf zur Taille, Brustriemen mit Naht und Schnalle
        S.crease(cx - 2.5, sh + 1, cx, sh + 3.5, R.tunic, -1.6); S.crease(cx + 2.5, sh + 1, cx, sh + 3.5, R.tunic, -1.6);
        for (const [fx, k] of [[-4.5, 1], [-1.5, -1], [2.5, 1], [5, -1]]) {
          S.crease(cx + fx, hip - 3.5, cx + fx * 0.8 + k * 0.5, hip - 8, R.tunic, -1);
          S.crease(cx + fx + 0.5, hip - 3.5, cx + fx * 0.8 + 0.5 + k * 0.5, hip - 7, R.tunic, 0.8);
        }
        S.fillPoly([[cx - w + 0.5, sh + 1], [cx - w + 3, sh + 1], [cx + w - 0.5, hip - 4.5], [cx + w - 0.5, hip - 2.5]], R.belt, { index: 2 });
        S.hair(cx - w + 1.2, sh + 1, cx + w - 1, hip - 3, Palette.color(R.belt, 4));
        S.fillRect(cx - 1, sh + 5.5, 2, 2, R.guard, { shade: 'bevel', index: 4, bevel: 0.5 });
      } else if (front && dir === 'down') {
        // Brustriemen
        S.line(cx - w + 1, sh + 1, cx + w - 2, hip - 3, Palette.color(R.belt, 1));
        S.line(cx - w + 2, sh + 1, cx + w - 1, hip - 3, Palette.color(R.belt, 3));
      }
      // Gürtel + Schnalle
      S.fillRect(cx - w + 0.5, hip - 3, (w - 0.5) * 2, 2, R.belt, { shade: 'bevel', index: 2 });
      if (dir !== 'up') S.fillRect(cx + (dir === 'side' ? 2 : -1), hip - 3, 2, 2, R.guard, { index: 5 });
      if (S.hd) {
        // Gürtelnaht und gefasste Schnalle
        for (let x = -w + 1.5; x < w - 1; x += 1.5) S.tint(cx + x, hip - 2.5, R.belt, 1.4);
        if (dir !== 'up') S.dot(cx + (dir === 'side' ? 2.5 : 0), hip - 2.5, Palette.color(R.belt, 0));
      }
      if (A.tassets) {
        // Plattenrock: Streifen mit dunklen Fugen und hellem Saum
        S.fillPoly([[cx - w + 0.5, hip - 1], [cx + w - 0.5, hip - 1], [cx + w + 1, hip + 6], [cx - w - 1, hip + 6]], RA, { bias: -1 });
        for (let x = Math.round(cx - w) + 2; x < cx + w; x += 3) for (let y = Math.round(hip); y <= hip + 6; y++) S.shift(x, y, RA, -2);
        for (let x = Math.round(cx - w - 1); x <= cx + w + 1; x++) S.shift(x, Math.round(hip + 5), RA, 1);
      } else {
        // Waffenrock unter dem Gürtel
        S.fillPoly([[cx - w + 0.5, hip - 1], [cx + w - 0.5, hip - 1], [cx + w + 0.5, hip + 4], [cx - w - 0.5, hip + 4]], R.tunic, { bias: -1 });
      }
    };

    /** Schulterplatten (statt Kapuzenkragen), zweilagig mit Nietenpunkt. */
    const pauldron = (x, y, mirror) => {
      S.fillEllipse(x, y + 2.4, 3.2, 2.6, RA, { bias: -1 });
      S.fillEllipse(x, y, 3.9, 3.1, RA, { contrast: 1.3 });
      for (let k = -3; k <= 3; k++) S.shift(x + k, Math.round(y + 2.2 - Math.abs(k) * 0.25), RA, -2);
      if (S.hd) {
        S.dot(x + (mirror ? 1 : -1), y - 0.5, Palette.color(R.guard, 6)); S.dot(x + (mirror ? 1 : -1), y, Palette.color(R.guard, 3));
        S.crease(x - 3, y + 1.5, x + 3, y + 1.5, RA, 1.2);
        for (const k of [-2.5, 0, 2.5]) S.tint(x + k, y + 3.6, RA, 1.8);
      } else S.set(x + (mirror ? 1 : -1), y - 0.5, Palette.color(R.guard, 5));
    };
    const shoulders = (face) => {
      if (A.gorget) {
        if (face === 'side') S.fillEllipse(cx + 0.5, sh + 0.5, 2.8, 1.7, RA);
        else S.fillCapsule(cx - 3, sh + 0.5, cx + 3, sh + 0.5, 1.7, 1.7, RA);
      }
      if (!A.pauldrons) return;
      if (face === 'side') pauldron(cx - 0.5, sh + 2, false);
      else { pauldron(cx - B.shoulder + 0.5, sh + 1.5, false); pauldron(cx + B.shoulder - 0.5, sh + 1.5, true); }
    };

    /** HD-Gesicht: Brauen, Lidschatten, Iris mit Glanzpunkt, Nase, Mund, Wangen. */
    const faceHD = (face) => {
      const sk = (i) => Palette.color(R.skin, i), y = head + 2;
      const brow = bare ? Palette.color(RH, 1) : sk(1), dark = Palette.darken(eye, 0.28);
      if (face === 'down') {
        for (const m of [-1, 1]) {
          const ex = cx + m * 2 - 0.5;
          S.hair(ex - 0.5, y - 1, ex + 1, y - 1, brow);
          for (const k of [-0.5, 0, 0.5, 1]) S.dot(ex + k, y - 0.5, sk(1));
          S.dot(ex - 0.5 + (m > 0 ? 1.5 : 0), y, Palette.color('bone', 5));
          S.dot(ex, y, eye); S.dot(ex + 0.5, y, dark); S.dot(ex, y + 0.5, Palette.darken(eye, 0.6)); S.dot(ex + 0.5, y + 0.5, dark);
          S.tint(ex + m * 0.5, y + 1.5, R.skin, 0.6); // Wange
        }
        S.dot(cx, y + 1, sk(5)); S.dot(cx - 0.5, y + 1.5, sk(6)); S.dot(cx, y + 1.5, sk(3)); S.dot(cx - 0.5, y + 2, sk(2)); S.dot(cx, y + 2, sk(2));
        S.hair(cx - 1, y + 3, cx + 0.8, y + 3, sk(1)); S.hair(cx - 0.5, y + 3.5, cx + 0.5, y + 3.5, sk(5));
      } else {
        const ex = cx + 4;
        S.hair(ex - 0.5, y - 1, ex + 1, y - 1, brow);
        S.dot(ex - 0.5, y - 0.5, sk(1)); S.dot(ex, y - 0.5, sk(1)); S.dot(ex + 0.5, y - 0.5, sk(1));
        S.dot(ex - 0.5, y, Palette.color('bone', 5)); S.dot(ex, y, eye); S.dot(ex + 0.5, y, dark); S.dot(ex, y + 0.5, dark); S.dot(ex + 0.5, y + 0.5, dark);
        S.hair(ex, y + 3, ex + 1.5, y + 3, sk(1)); S.dot(ex + 0.5, y + 3.5, sk(5));
      }
    };

    /** Offenes, lockiges Haar ohne Kapuze. */
    const hairRamp = Palette.ramp(RH);
    const isHair = (x, y) => {
      const c = S.get(x, y);
      return c[3] && hairRamp.some((h) => h[0] === c[0] && h[1] === c[1] && h[2] === c[2]);
    };
    const bareHead = (face) => {
      const ccx = Math.round(cx);
      if (face === 'down') {
        S.fillEllipse(cx, head + 0.8, B.headR, B.headR - 0.5, RH);                // Haar hinten
        S.fillEllipse(cx, head + 1.4, 4.4, 4.9, R.skin);                          // Gesicht
        S.set(cx - 5, head + 2, Palette.color(R.skin, 3)); S.set(cx + 5, head + 2, Palette.color(R.skin, 4)); // Ohren
        S.fillEllipse(cx, head - 2.6, 5.2, 2.8, RH);                              // Schopf
        S.fillEllipse(cx - 2.5, head - 0.6, 1.4, 1.1, RH);                        // Stirnlocken
        S.fillEllipse(cx + 2, head - 0.9, 1.2, 1, RH);
        for (let x = -3; x <= 3; x++) S.shift(cx + x, head + 0.6, R.skin, -2);    // Schatten unter dem Haar
        if (S.hd) faceHD('down');
        else {
          S.set(cx - 2, head + 2, eye); S.set(cx + 2, head + 2, eye);
          S.set(cx - 2, head + 3, Palette.darken(eye, 0.45)); S.set(cx + 2, head + 3, Palette.darken(eye, 0.45));
          S.set(cx, head + 4.6, Palette.color(R.skin, 2));                        // Mund
        }
      } else if (face === 'side') {
        S.fillEllipse(cx - 1, head + 0.5, B.headR - 0.5, B.headR - 0.3, RH);
        S.fillCapsule(cx - 3, head + 2, cx - 3.5, head + 5.5, 2.4, 1.8, RH);      // Nacken
        S.fillEllipse(cx + 2.6, head + 1.6, 3.4, 4.6, R.skin);
        S.set(cx + 6, head + 2.5, Palette.color(R.skin, 4));                      // Nase
        S.fillEllipse(cx - 0.5, head - 2.5, 5, 3, RH);
        S.fillEllipse(cx + 3.5, head - 1, 1.6, 1.2, RH);                          // Stirnlocke
        S.fillEllipse(cx - 0.3, head + 1.8, 1.1, 1.4, R.skin, { bias: -1 });      // Ohr
        if (S.hd) faceHD('side');
        else {
          S.set(cx + 4, head + 2, eye);
          S.set(cx + 4, head + 3, Palette.darken(eye, 0.45));
        }
      } else {
        S.fillEllipse(cx, head, B.headR + 0.2, B.headR, RH);
        S.fillCapsule(cx, head + 3, cx, head + 5.5, 3.2, 2.4, RH);
        S.set(cx - 6.5, head + 1.5, Palette.color(R.skin, 3)); S.set(cx + 6.5, head + 1.5, Palette.color(R.skin, 4));
      }
      if (S.hd) {
        // Locken am Umriss: kleine Büschel, damit das Haar nicht wie ein Helm wirkt
        const back = face === 'side';
        for (let k = 0; k < 9; k++) {
          const a = (back ? 150 + k * 22 : 178 + k * 23) * DEG, rr = B.headR - 0.3 + ((k * 37) % 5) * 0.14;
          const lx = cx + (back ? -0.8 : 0) + Math.cos(a) * rr, ly = head + (back ? 0 : -0.4) + Math.sin(a) * (rr - 0.4);
          S.fillEllipse(lx, ly, 1.35, 1.2, RH, { bias: (k % 3) - 1, spec: false });
        }
        return;
      }
      // Locken: Muster aus hellen und dunklen Pixeln, nur auf Haarpixeln
      for (let y = Math.floor(head - B.headR - 2); y <= head + B.headR + 2; y++) {
        for (let x = ccx - 9; x <= ccx + 9; x++) {
          if (!isHair(x, y)) continue;
          // Wellenmuster: versetzte Bögen statt gleichmäßiger Punkte
          const k = (((x * 2 + y * 3 + ((y >> 1) & 1) * 2) % 9) + 9) % 9;
          if (k === 0) S.shift(x, y, RH, -2);
          else if (k === 1) S.shift(x, y, RH, -1);
          else if (k === 5) S.shift(x, y, RH, 1);
        }
      }
    };
    const headPart = (face) => (bare ? bareHead(face) : hoodHead(face));
    const collar = (xL, xR, sideShift, face) => (bare ? shoulders(face) : mantle(xL, xR, sideShift));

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
        if (S.hd) {
          faceHD('down');
          // Kapuzensaum
          for (let a = 160; a <= 380; a += 5) S.tint(cx + Math.cos(a * DEG) * 5.1, head + 1.4 + Math.sin(a * DEG) * 5.4, R.hood, a < 270 ? 1.5 : 0.8);
        } else {
          S.set(cx - 2, head + 2, eye); S.set(cx + 2, head + 2, eye);
          S.set(cx - 2, head + 3, Palette.darken(eye, 0.45)); S.set(cx + 2, head + 3, Palette.darken(eye, 0.45));
        }
      } else if (face === 'side') {
        S.fillEllipse(cx + 3, head + 1.6, 3.1, 4.6, R.skin);
        for (let x = 1; x <= 6; x++) S.shift(cx + x, head - 2, R.skin, -3);
        S.fillCapsule(cx + 0.5, head - 4.5, cx + 5.5, head - 2.8, 1.4, 1, R.hood);
        if (S.hd) faceHD('side');
        else {
          S.set(cx + 4, head + 2, eye);
          S.set(cx + 4, head + 3, Palette.darken(eye, 0.45));
        }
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
        if (bare) {
          arm(shX, shY, hx, hy);
          sword(S, hx, hy, atk.angle, wlen, R);
          collar(-8, 8, 0, 'down');
          headPart('down');
        } else {
          mantle(-8, 8, 0);
          hoodHead('down');
          arm(shX, shY, hx, hy);
          sword(S, hx, hy, atk.angle, wlen, R);
        }
      } else {
        const hx = shX - 1, hy = sh + B.armLen + 1 - sw * 1.5;
        arm(shX, shY, hx, hy);
        sword(S, hx, hy, 100 * DEG, wlen - 2, R);
        collar(-8, 8, 0, 'down');
        headPart('down');
      }
    } else if (dir === 'up') {
      const shX = cx + B.shoulder, shY = sh + 2;
      let hx, hy, ang;
      if (atk) {
        hx = shX + Math.cos(atk.angle) * B.armLen * atk.reach; hy = shY + Math.sin(atk.angle) * B.armLen * atk.reach; ang = atk.angle;
      } else {
        hx = shX + 1; hy = sh + B.armLen + 1 + sw * 1.5; ang = 80 * DEG;
      }
      sword(S, hx, hy, ang, wlen - (atk ? 0 : 2), R); // hinter dem Körper
      leg(cx - B.hipW, s, 'l');
      leg(cx + B.hipW, -s, 'r');
      torso(7, false);
      if (hasCloak) {
        S.fillPoly([[cx - B.shoulder + 1, sh + 2], [cx + B.shoulder - 1, sh + 2]].concat(
          tatter(cx - B.shoulder - 2, cx + B.shoulder + 2, sh + cl, 6, 2, phase)), R.cloak, { vertical: 0.4 });
      }
      arm(cx - B.shoulder, sh + 2, cx - B.shoulder - 1, sh + B.armLen + 1 - sw * 1.5);
      arm(shX, shY, hx, hy);
      collar(-8, 8, 0, 'up');
      headPart('up');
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
      if (!bare) mantle(-5, 5, -1);
      headPart('side');
      const shX = cx - 1, shY = sh + 3;
      if (atk) {
        const hx = shX + Math.cos(atk.angle) * B.armLen * atk.reach, hy = shY + Math.sin(atk.angle) * B.armLen * atk.reach;
        arm(shX, shY, hx, hy);
        sword(S, hx, hy, atk.angle, wlen, R);
      } else {
        const hx = shX + 2 + sw * 4, hy = sh + B.armLen + 1;
        sword(S, hx, hy, 65 * DEG, wlen - 2, R);
        arm(shX, shY, hx, hy);
      }
      if (bare) shoulders('side');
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

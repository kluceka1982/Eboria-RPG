/*
 * PixelMotifs – wiederverwendbare Detailmotive für Figuren, Monster, Objekte und
 * Tiles im Dark-Fantasy-Stil: behauene Steine, Nieten, Kratzer, Rost, Nähte,
 * Seile, Ketten, Schädel, Runen, Risse, Moos-Tropfen.
 *
 * Alle Koordinaten in gewohnten Einheiten (Tile = 32). Auf einer HD-Surface
 * (S.hd) zeichnen die Motive feiner, in 1× vereinfacht.
 */
(function () {
  'use strict';

  const { Palette, Util } = Eboria.Shared;
  const DEG = Math.PI / 180;

  /* ---------- Geometrie ---------- */

  /** Unregelmäßiges Polygon um (cx, cy): Steine, Scherben, Felsen. */
  function shardPoly(cx, cy, rx, ry, seed, corners, jag) {
    const rnd = Util.rng(seed * 31 + 7);
    const k = corners || 6, j = jag == null ? 0.22 : jag;
    const a0 = rnd() * Math.PI * 2, pts = [];
    for (let i = 0; i < k; i++) {
      const a = a0 + (i / k) * Math.PI * 2 + (rnd() - 0.5) * (Math.PI / k) * 0.8;
      const r = 1 - rnd() * j;
      pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
    }
    return pts;
  }

  function inPoly(pts, x, y) {
    let c = false;
    for (let i = 0, m = pts.length, k = m - 1; i < m; k = i++) {
      const [xi, yi] = pts[i], [xk, yk] = pts[k];
      if ((yi > y) !== (yk > y) && x < ((xk - xi) * (y - yi)) / (yk - yi) + xi) c = !c;
    }
    return c;
  }

  /** Abstand zur nächsten Kante und deren Außennormale. */
  function edgeInfo(pts, x, y) {
    let best = 1e9, nx = 0, ny = 0;
    let area = 0;
    for (let i = 0, m = pts.length; i < m; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % m]; area += a * d - c * b; }
    const sgn = area > 0 ? 1 : -1;
    for (let i = 0, m = pts.length; i < m; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % m];
      const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1e-6;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2));
      const dx = x - ax - vx * t, dy = y - ay - vy * t, d = Math.hypot(dx, dy);
      if (d < best) { best = d; const l = Math.sqrt(l2); nx = (vy / l) * sgn; ny = (-vx / l) * sgn; }
    }
    return [best, nx, ny];
  }

  /**
   * Behauener Block: flache Fläche, gefaste Kanten (oben links hell, unten
   * rechts dunkel), leicht geneigte Front. o.bevel (Einheiten), o.tilt, o.tex.
   */
  function stoneBlock(S, pts, ramp, o) {
    o = o || {};
    const bev = o.bevel == null ? 1.6 : o.bevel, tilt = o.tilt || [0, 0];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const n = Palette.ramp(ramp).length;
    const face = o.face == null ? null : o.face;
    const seed = o.seed || 1;
    const PP = Eboria.Shared.PixelPainter, L = PP.LIGHT, LXY = Math.hypot(L[0], L[1]);
    S.fillFn(x0 - 1, y0 - 1, x1 + 1, y1 + 1, (x, y) => {
      if (!inPoly(pts, x, y)) return null;
      const [d, ex, ey] = edgeInfo(pts, x, y);
      // leichte Unebenheit auf der Fläche
      const bump = (PP.valueNoise(x * 0.35, y * 0.35, seed) - 0.5) * (o.rough == null ? 0.35 : o.rough);
      if (d < bev && face != null) {
        // Fase relativ zur Fläche: Lichtkante 1–2 Stufen heller, Schattenkante dunkler
        const lit = (ex * L[0] + ey * L[1]) / LXY, k = 0.55 + 0.45 * (1 - d / bev);
        return face + bump + lit * k * (lit > 0 ? (o.edgeLit || 1.5) : (o.edgeDark || 1.8));
      }
      if (d < bev) {
        const k = 1 - d / bev, s = (o.edge == null ? 0.42 : o.edge) + 0.3 * k;
        return [ex * s + tilt[0], ey * s + tilt[1] + bump * 0.3, Math.sqrt(Math.max(0.05, 1 - s * s))];
      }
      if (face != null) return face + bump * 2;
      return [tilt[0] + bump * 0.4, tilt[1] + bump * 0.4, 0.9];
    }, ramp, Object.assign({ rim: false, max: n - 2 }, o));
  }

  /* ---------- Metall ---------- */

  /** Niete: heller Kopf oben links, Schatten unten rechts. */
  function rivet(S, x, y, ramp, size) {
    ramp = ramp || 'iron';
    const n = Palette.ramp(ramp).length;
    if (S.hd) {
      const r = size || 0.75;
      S.fillEllipse(x, y, r, r, ramp, { rim: false });
      S.dot(x - r * 0.4, y - r * 0.4, Palette.color(ramp, n - 1));
      S.dot(x + r * 0.6, y + r, Palette.shadowOf(Palette.color(ramp, 1), 0.7), 0.7);
    } else {
      S.set(x, y, Palette.color(ramp, n - 2));
      S.set(x + 1, y + 1, Palette.color(ramp, 1), 0.6);
    }
  }

  /** Feine Kratzer (hell mit dunkler Unterkante) in einem Bereich, nur auf Deckendem. */
  function scratches(S, x, y, w, h, ramp, seed, count) {
    const rnd = Util.rng(seed || 3);
    const c = count || Math.round((w * h) / 18);
    for (let k = 0; k < c; k++) {
      const sx = x + rnd() * w, sy = y + rnd() * h, a = (rnd() * 60 - 30 + (rnd() < 0.5 ? 0 : 90)) * DEG, l = 1 + rnd() * 2.5;
      const ex = sx + Math.cos(a) * l, ey = sy + Math.sin(a) * l;
      if (!S.alphaAt(sx, sy) || !S.alphaAt(ex, ey)) continue;
      if (S.hd) { S.crease(sx, sy, ex, ey, ramp, 1.2); S.crease(sx + 0.5, sy + 0.5, ex + 0.5, ey + 0.5, ramp, -1); }
      else if (rnd() < 0.5) S.shift(Math.round(sx), Math.round(sy), ramp, 1);
    }
  }

  /** Rostflecken auf Metall (nur auf deckenden Pixeln). */
  function rustPatch(S, x, y, w, h, seed, density) {
    const PP = Eboria.Shared.PixelPainter;
    const dens = density == null ? 0.35 : density;
    S.fillFn(x, y, x + w, y + h, (u, v) => {
      if (!S.alphaAt(u, v)) return null;
      const k = PP.valueNoise(u * 0.45, v * 0.45, seed || 5) * 0.75 + PP.valueNoise(u * 1.3, v * 1.3, (seed || 5) + 1) * 0.25;
      return k > 1 - dens ? 1.5 + (k - (1 - dens)) * 6 : null;
    }, 'rust', { onlyOpaque: true });
  }

  /** Kette: ovale Glieder entlang einer Linie (mit Durchhang). */
  function chain(S, x0, y0, x1, y1, ramp, sag) {
    ramp = ramp || 'iron';
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / 2.2));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * (sag || 0);
      if (i % 2) S.fillEllipse(x, y, 0.6, 1.3, ramp, { contrast: 1.3 });
      else { S.fillEllipse(x, y, 1.4, 1, ramp, { contrast: 1.3 }); if (S.hd) S.dot(x, y, Palette.color(ramp, 0)); }
    }
  }

  /* ---------- Stoff, Leder, Seil ---------- */

  /** Gestrichelte Naht (helle Stiche mit dunklem Einstich). */
  function stitch(S, x0, y0, x1, y1, ramp, gap) {
    const L = Math.hypot(x1 - x0, y1 - y0), g = gap || (S.hd ? 1.5 : 2);
    const ux = (x1 - x0) / (L || 1), uy = (y1 - y0) / (L || 1);
    for (let t = 0; t < L; t += g) {
      const x = x0 + ux * t, y = y0 + uy * t;
      if (!S.alphaAt(x, y)) continue;
      if (S.hd) { S.tint(x, y, ramp, 1.4); S.tint(x + ux * 0.5, y + uy * 0.5, ramp, 1.4); S.tint(x + ux * 1, y + uy * 1 + 0.5, ramp, -1.2); }
      else S.shift(Math.floor(x), Math.floor(y), ramp, 1);
    }
  }

  /** Gedrehtes Seil. */
  function rope(S, x0, y0, x1, y1, ramp, r) {
    ramp = ramp || 'straw';
    r = r || 1;
    S.fillCapsule(x0, y0, x1, y1, r, r, ramp, { rim: false });
    const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / (L || 1), uy = (y1 - y0) / (L || 1);
    const step = S.hd ? 1.2 : 2;
    for (let t = 0.6; t < L; t += step) {
      const x = x0 + ux * t, y = y0 + uy * t;
      S.crease(x - uy * r + ux * 0.6, y + ux * r + uy * 0.6, x + uy * r - ux * 0.6, y - ux * r - uy * 0.6, ramp, -1.5);
    }
  }

  /* ---------- Knochen, Runen ---------- */

  /** Kleiner Schädel (s = Breite in Einheiten, ca. 4–8). */
  function skull(S, cx, cy, s, ramp, o) {
    ramp = ramp || 'bone';
    o = o || {};
    const k = s / 6;
    S.fillEllipse(cx, cy - 0.5 * k, 3 * k, 2.7 * k, ramp, { contrast: 1.2 });
    S.fillRect(cx - 1.8 * k, cy + 1 * k, 3.6 * k, 1.8 * k, ramp, { shade: 'cylV' });
    const dark = Palette.color(ramp, 0), eye = o.eye;
    for (const m of [-1, 1]) {
      S.fillEllipse(cx + m * 1.2 * k, cy + 0.1 * k, 0.85 * k, 0.75 * k, ramp, { index: 0 });
      if (eye) S.dot(cx + m * 1.2 * k, cy + 0.1 * k, eye);
    }
    S.set(cx - 0.2, cy + 1.1 * k, dark);
    if (S.hd) for (let x = -1.2; x <= 1.2; x += 0.6) S.dot(cx + x * k, cy + 2.4 * k, dark);
    if (o.cracked) S.crease(cx + 0.4 * k, cy - 3 * k, cx + 1.4 * k, cy - 1.2 * k, ramp, -2);
  }

  /** Kantige Rune aus 3–5 Strichen, optional leuchtend (rune-Rampe). */
  function runeGlyph(S, cx, cy, size, ramp, seed) {
    ramp = ramp || 'rune';
    const rnd = Util.rng(seed || 1), h = size, w = size * 0.6;
    const n = Palette.ramp(ramp).length;
    const strokes = [[[0, -h / 2], [0, h / 2]]];
    const opts = [[[0, -h / 2], [w / 2, -h / 6]], [[0, -h / 6], [-w / 2, h / 6]], [[0, 0], [w / 2, h / 3]], [[-w / 2, -h / 3], [0, -h / 6]], [[0, h / 6], [w / 2, h / 2]]];
    for (const st of opts) if (rnd() < 0.55) strokes.push(st);
    const col = Palette.color(ramp, n - 2), hi = Palette.color(ramp, n - 1);
    for (const [[ax, ay], [bx, by]] of strokes) {
      if (S.hd) { S.hair(cx + ax, cy + ay, cx + bx, cy + by, col); S.hair(cx + ax + 0.5, cy + ay, cx + bx + 0.5, cy + by, hi); }
      else S.line(cx + ax, cy + ay, cx + bx, cy + by, col);
    }
  }

  /* ---------- Stein, Erde ---------- */

  /** Gezackter Riss: dunkle Spalte mit heller Unterkante, optional verzweigt. */
  function crackLine(S, x, y, len, ang, ramp, seed, branch) {
    const rnd = Util.rng(seed || 9);
    let px = x, py = y, a = ang;
    const step = S.hd ? 0.75 : 1;
    for (let t = 0; t < len; t += step) {
      a += (rnd() - 0.5) * 0.9;
      const nx = px + Math.cos(a) * step, ny = py + Math.sin(a) * step;
      if (S.hd) { S.crease(px, py, nx, ny, ramp, -2.5); S.crease(px + 0.5, py + 0.5, nx + 0.5, ny + 0.5, ramp, 1); }
      else S.shift(Math.round(nx), Math.round(ny), ramp, -2);
      px = nx; py = ny;
      if (branch && rnd() < 0.08) crackLine(S, px, py, len * 0.35, a + (rnd() < 0.5 ? -0.9 : 0.9), ramp, seed + t * 13, false);
    }
  }

  /** Abplatzer an einer Polygonkante: kleine dunkle Kerben mit heller Bruchkante. */
  function chips(S, pts, ramp, seed, count) {
    const rnd = Util.rng(seed || 4);
    const c = count == null ? 3 : count;
    for (let k = 0; k < c; k++) {
      const i = Math.floor(rnd() * pts.length), [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      const t = 0.2 + rnd() * 0.6, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      const r = 0.6 + rnd() * 0.9;
      S.fillEllipse(x, y, r, r * 0.8, ramp, { index: 0, onlyOpaque: true });
      if (S.hd) S.tint(x + r * 0.3, y + r, ramp, 2);
    }
  }

  /** Herabhängender Tropfen/Strang (Moos, Schleim, Ranken). */
  function drip(S, x, y, len, ramp, o) {
    o = o || {};
    const n = Palette.ramp(ramp).length;
    const hi = Palette.color(ramp, Math.min(n - 1, (o.index || 4) + 1)), mid = Palette.color(ramp, o.index || 3), lo = Palette.color(ramp, 1);
    if (S.hd) {
      S.hair(x, y, x + (o.sway || 0), y + len, mid);
      S.hair(x - 0.5, y, x - 0.5 + (o.sway || 0) * 0.7, y + len * 0.6, hi);
      S.dot(x + (o.sway || 0), y + len + 0.5, lo);
    } else {
      S.line(x, y, x + (o.sway || 0), y + len, mid);
    }
  }

  /** Grashalm-Büschel (für Boden-Tiles und Ränder): wenige, ungleich lange Halme mit gemeinsamer Neigung. */
  function grassTuft(S, x, y, h, ramp, seed) {
    const rnd = Util.rng(seed || 2);
    const n = Palette.ramp(ramp).length, blades = 2 + Math.floor(rnd() * (S.hd ? 3 : 2));
    const lean = (rnd() - 0.5) * 2.2;
    for (let k = 0; k < blades; k++) {
      const dx = (k - (blades - 1) / 2) * (S.hd ? 0.5 : 1) + (rnd() - 0.5) * 0.5;
      const hh = h * (0.45 + rnd() * 0.55), l = lean * (0.6 + rnd() * 0.8) + dx * 0.4;
      const c = Palette.color(ramp, Math.min(n - 2, 2 + Math.floor(rnd() * (n - 3)))), tip = Palette.color(ramp, n - 2);
      S.hair(x + dx, y, x + dx + l, y - hh, (X, Y, t) => {
        const cc = t > 0.7 && hh > h * 0.8 ? tip : t < 0.25 ? Palette.color(ramp, 1) : c;
        if (S.hd) S._px(X, Y, cc); else S.set(X, Y, cc);
      });
    }
  }

  Eboria.Shared.PixelMotifs = {
    shardPoly, inPoly, edgeInfo, stoneBlock,
    rivet, scratches, rustPatch, chain,
    stitch, rope, skull, runeGlyph,
    crackLine, chips, drip, grassTuft,
  };
})();

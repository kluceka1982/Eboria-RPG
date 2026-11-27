/*
 * WorldLayout – ordnet alle Räume einer Welt automatisch auf einem Raster an
 * (Weltübersicht im Editor, Karte im Spiel). Die Anordnung wird nur aus den
 * Ausgängen berechnet und nicht gespeichert; das Kartenformat bleibt gleich.
 *
 *  compute(world) → { pos: Map<roomId,{gx,gy}>, bounds, links }
 *     pos    Rasterzelle je Raum (Startraum = 0,0; Norden = y−1)
 *     bounds { minX, minY, maxX, maxY } in Rasterzellen
 *     links  [{ a, b, dir, adjacent }] – je Raumpaar einmal; adjacent=false,
 *            wenn der Zielraum wegen Platzmangel nicht direkt daneben liegt
 *
 *  drawRoomThumb(ctx, room, x, y, w, h) zeichnet einen Raum als Pixel-Miniatur
 *  (eine Farbe je Tile). Anordnung ist DOM-frei, die Miniatur braucht Canvas.
 */
(function () {
  'use strict';

  const { C, Palette } = Eboria.Shared;
  const DELTA = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

  /** Nächste freie Zelle spiralförmig um (x,y). */
  function nearestFree(occupied, x, y) {
    for (let r = 1; r < 200; r++) {
      let best = null, bestD = Infinity;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (occupied.has((x + dx) + ',' + (y + dy))) continue;
          const d = dx * dx + dy * dy;
          if (d < bestD) { bestD = d; best = [x + dx, y + dy]; }
        }
      }
      if (best) return best;
    }
    return [x, y];
  }

  let colorCache = null;

  /** Farbe je Tile, ohne Pixelzugriff (Fallback, z. B. bei file://-PNGs). */
  function fallbackColor(def, byId) {
    if (!def) return Palette.css('stone', 3);
    if (def.params && def.params.ramp) return Palette.css(def.params.ramp, def.solid ? 4 : 3);
    if (def.key === 'tree_dead') return Palette.css('bark', 3);
    if (def.base != null && byId.get(def.base)) return fallbackColor(byId.get(def.base), byId);
    return Palette.css('stone', def.solid ? 4 : 3);
  }

  const WorldLayout = {
    DELTA,

    compute(world) {
      const rooms = world.rooms;
      const byId = new Map(rooms.map((r) => [r.id, r]));
      // Ungerichtete Nachbarschaft (einseitige Ausgänge zählen auch rückwärts)
      const adj = new Map(rooms.map((r) => [r.id, []]));
      for (const r of rooms) {
        for (const d of C.DIRS) {
          const t = r.exits[d];
          if (!t || t === r.id || !byId.has(t)) continue;
          adj.get(r.id).push({ to: t, dir: d });
          adj.get(t).push({ to: r.id, dir: C.OPPOSITE[d] });
        }
      }

      const pos = new Map();

      /** Eine zusammenhängende Gruppe per BFS anordnen (eigenes Raster). */
      const layoutComponent = (rootId) => {
        const local = new Map();
        const occupied = new Set();
        const place = (id, x, y) => { local.set(id, { gx: x, gy: y }); occupied.add(x + ',' + y); };
        place(rootId, 0, 0);
        const queue = [rootId];
        while (queue.length) {
          const id = queue.shift();
          const p = local.get(id);
          for (const n of adj.get(id)) {
            if (local.has(n.to)) continue;
            let x = p.gx + DELTA[n.dir][0], y = p.gy + DELTA[n.dir][1];
            if (occupied.has(x + ',' + y)) [x, y] = nearestFree(occupied, x, y);
            place(n.to, x, y);
            queue.push(n.to);
          }
        }
        return local;
      };

      const startId = world.start && byId.has(world.start.room) ? world.start.room : rooms[0].id;
      for (const [id, p] of layoutComponent(startId)) pos.set(id, p);
      // Unverbundene Teile rechts daneben (1 Zelle Abstand), oben bündig mit dem Start
      for (const r of rooms) {
        if (pos.has(r.id)) continue;
        const comp = layoutComponent(r.id);
        let prevMax = -Infinity, prevMinY = Infinity, cMinX = Infinity, cMinY = Infinity;
        for (const p of pos.values()) { prevMax = Math.max(prevMax, p.gx); prevMinY = Math.min(prevMinY, p.gy); }
        for (const p of comp.values()) { cMinX = Math.min(cMinX, p.gx); cMinY = Math.min(cMinY, p.gy); }
        const sx = prevMax + 2 - cMinX, sy = prevMinY - cMinY;
        for (const [id, p] of comp) pos.set(id, { gx: p.gx + sx, gy: p.gy + sy });
      }

      const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
      for (const p of pos.values()) {
        bounds.minX = Math.min(bounds.minX, p.gx); bounds.maxX = Math.max(bounds.maxX, p.gx);
        bounds.minY = Math.min(bounds.minY, p.gy); bounds.maxY = Math.max(bounds.maxY, p.gy);
      }

      // Verbindungen (je Raumpaar und Richtung einmal; Hin- und Rückweg = eine Linie)
      const links = [];
      const seen = new Set();
      for (const r of rooms) {
        for (const d of C.DIRS) {
          const t = r.exits[d];
          if (!t || t === r.id || !byId.has(t)) continue;
          const key = r.id < t ? r.id + '\u0000' + t + '\u0000' + d : t + '\u0000' + r.id + '\u0000' + C.OPPOSITE[d];
          if (seen.has(key)) continue;
          seen.add(key);
          const a = pos.get(r.id), b = pos.get(t);
          const adjacent = b.gx === a.gx + DELTA[d][0] && b.gy === a.gy + DELTA[d][1];
          links.push({ a: r.id, b: t, dir: d, adjacent });
        }
      }
      return { pos, bounds, links };
    },

    /** Durchschnittsfarbe je Tile-ID (einmal berechnet). */
    tileColors() {
      if (colorCache) return colorCache;
      const Tileset = Eboria.Shared.Tileset;
      const map = new Map();
      const list = Tileset.list();
      const byId = new Map(list.map((d) => [d.id, d]));
      const cv = document.createElement('canvas');
      cv.width = C.TILE; cv.height = C.TILE;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      for (const def of list) {
        let css = null;
        try {
          const img = Tileset.thumbnail(def.id);
          if (img) {
            ctx.clearRect(0, 0, C.TILE, C.TILE);
            ctx.drawImage(img, 0, 0);
            const d = ctx.getImageData(0, 0, C.TILE, C.TILE).data;
            let r = 0, g = 0, b = 0, n = 0;
            for (let i = 0; i < d.length; i += 4) {
              if (d[i + 3] < 128) continue;
              r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
            }
            if (n) css = `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
          }
        } catch (e) {
          css = null; // z. B. Canvas durch file://-PNG „tainted“
        }
        map.set(def.id, css || fallbackColor(def, byId));
      }
      colorCache = map;
      return map;
    },

    /** Raum als Miniatur (eine Farbe je Tile) in das Rechteck zeichnen. */
    drawRoomThumb(ctx, room, x, y, w, h) {
      const colors = WorldLayout.tileColors();
      for (let ty = 0; ty < C.ROOM_H; ty++) {
        const y0 = y + Math.round((ty * h) / C.ROOM_H), y1 = y + Math.round(((ty + 1) * h) / C.ROOM_H);
        if (y1 <= y0) continue;
        for (let tx = 0; tx < C.ROOM_W; tx++) {
          const x0 = x + Math.round((tx * w) / C.ROOM_W), x1 = x + Math.round(((tx + 1) * w) / C.ROOM_W);
          if (x1 <= x0) continue;
          ctx.fillStyle = colors.get(room.tiles[ty][tx]) || '#222';
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        }
      }
    },
  };

  Eboria.Shared.WorldLayout = WorldLayout;
})();

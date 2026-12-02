/*
 * WorldLayout – ordnet alle Räume einer Welt automatisch auf einem Raster an
 * (Weltübersicht im Editor, Karte im Spiel). Die Anordnung wird nur aus den
 * Ausgängen berechnet und nicht gespeichert; das Kartenformat bleibt gleich.
 *
 * Eine Rasterzelle entspricht einem Bildschirm (20×10 Tiles). Größere Räume
 * belegen mehrere Zellen: ceil(width/20) × ceil(height/10) – ein Dorf mit
 * 60×30 Tiles ist also 3×3 Zellen groß. Nachbarräume werden an der Zelle
 * angelegt, in der die begehbaren Randfelder liegen.
 *
 *  compute(world) → { pos: Map<roomId,{gx,gy,fw,fh}>, bounds, links }
 *     pos    linke obere Rasterzelle + Größe in Zellen (Startraum bei 0,0)
 *     bounds { minX, minY, maxX, maxY } in Rasterzellen (inklusive)
 *     links  [{ a, b, dir, adjacent, cellA:[gx,gy], cellB:[gx,gy] }] – je Raumpaar
 *            einmal; cellA/cellB = Zellen, zwischen denen die Verbindung liegt;
 *            adjacent=false, wenn der Zielraum nicht direkt anliegt
 *
 *  drawRoomThumb(ctx, room, x, y, w, h) zeichnet einen Raum als Pixel-Miniatur
 *  (eine Farbe je Tile). Anordnung ist DOM-frei, die Miniatur braucht Canvas.
 */
(function () {
  'use strict';

  const { C, Palette } = Eboria.Shared;
  const DELTA = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

  /** Größe eines Raums in Rasterzellen. */
  function footprint(room) {
    return { fw: Math.max(1, Math.ceil(room.width / C.SCREEN_W)), fh: Math.max(1, Math.ceil(room.height / C.SCREEN_H)) };
  }

  /**
   * Zelle entlang eines Randes, an der der Übergang liegt (Mittel der
   * begehbaren Randfelder), als Index 0 … fw-1 bzw. 0 … fh-1.
   */
  function edgeCell(room, dir, fp) {
    const MapSchema = Eboria.Shared.MapSchema;
    const along = dir === 'north' || dir === 'south';
    const n = along ? fp.fw : fp.fh;
    if (n <= 1) return 0;
    const cells = MapSchema ? MapSchema.openEdgeCells(room, dir) : [];
    if (!cells.length) return Math.floor((n - 1) / 2);
    const mean = cells.reduce((s, [x, y]) => s + (along ? x : y), 0) / cells.length;
    return Math.max(0, Math.min(n - 1, Math.floor(mean / (along ? C.SCREEN_W : C.SCREEN_H))));
  }

  function rectFree(occupied, x, y, fw, fh) {
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) if (occupied.has((x + i) + ',' + (y + j))) return false;
    return true;
  }

  /** Nächste freie Position für ein fw×fh-Rechteck spiralförmig um (x,y). */
  function nearestFree(occupied, x, y, fw, fh) {
    if (rectFree(occupied, x, y, fw, fh)) return [x, y];
    for (let r = 1; r < 200; r++) {
      let best = null, bestD = Infinity;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (!rectFree(occupied, x + dx, y + dy, fw, fh)) continue;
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
    footprint,

    compute(world) {
      const rooms = world.rooms;
      const byId = new Map(rooms.map((r) => [r.id, r]));
      const fps = new Map(rooms.map((r) => [r.id, footprint(r)]));
      // Zelle je Raum und Rand, an der der Übergang liegt
      const edgeOf = new Map();
      const edge = (id, d) => {
        const k = id + '|' + d;
        if (!edgeOf.has(k)) edgeOf.set(k, edgeCell(byId.get(id), d, fps.get(id)));
        return edgeOf.get(k);
      };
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

      /** Wunschposition von Raum b, wenn er von a aus in Richtung d liegt. */
      const wish = (a, pa, b, d) => {
        const fa = fps.get(a), fb = fps.get(b);
        const offA = edge(a, d), offB = edge(b, C.OPPOSITE[d]);
        if (d === 'east') return [pa.gx + fa.fw, pa.gy + offA - offB];
        if (d === 'west') return [pa.gx - fb.fw, pa.gy + offA - offB];
        if (d === 'south') return [pa.gx + offA - offB, pa.gy + fa.fh];
        return [pa.gx + offA - offB, pa.gy - fb.fh];
      };

      const pos = new Map();

      /** Eine zusammenhängende Gruppe per BFS anordnen (eigenes Raster). */
      const layoutComponent = (rootId) => {
        const local = new Map();
        const occupied = new Set();
        const place = (id, x, y) => {
          const f = fps.get(id);
          local.set(id, { gx: x, gy: y, fw: f.fw, fh: f.fh });
          for (let j = 0; j < f.fh; j++) for (let i = 0; i < f.fw; i++) occupied.add((x + i) + ',' + (y + j));
        };
        place(rootId, 0, 0);
        const queue = [rootId];
        while (queue.length) {
          const id = queue.shift();
          const p = local.get(id);
          for (const n of adj.get(id)) {
            if (local.has(n.to)) continue;
            const f = fps.get(n.to);
            const [wx, wy] = wish(id, p, n.to, n.dir);
            const [x, y] = nearestFree(occupied, wx, wy, f.fw, f.fh);
            place(n.to, x, y);
            queue.push(n.to);
          }
        }
        return local;
      };

      const extent = (list) => {
        const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
        for (const p of list) {
          b.minX = Math.min(b.minX, p.gx); b.maxX = Math.max(b.maxX, p.gx + p.fw - 1);
          b.minY = Math.min(b.minY, p.gy); b.maxY = Math.max(b.maxY, p.gy + p.fh - 1);
        }
        return b;
      };

      const startId = world.start && byId.has(world.start.room) ? world.start.room : rooms[0].id;
      for (const [id, p] of layoutComponent(startId)) pos.set(id, p);
      // Unverbundene Teile rechts daneben (1 Zelle Abstand), oben bündig mit dem Start
      for (const r of rooms) {
        if (pos.has(r.id)) continue;
        const comp = layoutComponent(r.id);
        const prev = extent(pos.values()), cb = extent(comp.values());
        const sx = prev.maxX + 2 - cb.minX, sy = prev.minY - cb.minY;
        for (const [id, p] of comp) pos.set(id, { gx: p.gx + sx, gy: p.gy + sy, fw: p.fw, fh: p.fh });
      }

      const bounds = extent(pos.values());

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
          const oa = edge(r.id, d), ob = edge(t, C.OPPOSITE[d]);
          let cellA, cellB;
          if (d === 'east') { cellA = [a.gx + a.fw - 1, a.gy + oa]; cellB = [b.gx, b.gy + ob]; }
          else if (d === 'west') { cellA = [a.gx, a.gy + oa]; cellB = [b.gx + b.fw - 1, b.gy + ob]; }
          else if (d === 'south') { cellA = [a.gx + oa, a.gy + a.fh - 1]; cellB = [b.gx + ob, b.gy]; }
          else { cellA = [a.gx + oa, a.gy]; cellB = [b.gx + ob, b.gy + b.fh - 1]; }
          const adjacent = cellB[0] === cellA[0] + DELTA[d][0] && cellB[1] === cellA[1] + DELTA[d][1];
          links.push({ a: r.id, b: t, dir: d, adjacent, cellA, cellB });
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
      const RW = room.width, RH = room.height;
      for (let ty = 0; ty < RH; ty++) {
        const y0 = y + Math.round((ty * h) / RH), y1 = y + Math.round(((ty + 1) * h) / RH);
        if (y1 <= y0) continue;
        for (let tx = 0; tx < RW; tx++) {
          const x0 = x + Math.round((tx * w) / RW), x1 = x + Math.round(((tx + 1) * w) / RW);
          if (x1 <= x0) continue;
          ctx.fillStyle = colors.get(room.tiles[ty][tx]) || '#222';
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        }
      }
    },
  };

  Eboria.Shared.WorldLayout = WorldLayout;
})();

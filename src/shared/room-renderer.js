/*
 * RoomRenderer – zeichnet einen Raum. Wird von Spiel UND Editor-Vorschau genutzt,
 * damit beide exakt gleich aussehen.
 *
 *  buildLayers(room) → { ground, over, lights }
 *     ground: Boden/Wände/Hindernisse inkl. Wandschatten (room.width×32 × room.height×32)
 *     over:   Überhänge (Baumkronen, Säulenköpfe) – im Spiel über den Figuren
 *     lights: statische Lichtquellen aus Tiles (z. B. Runen, Fenster)
 *
 * Verbindende Tiles (data/tileset.js: connect) bekommen eine Nachbarmaske
 * (1 = Norden, 2 = Osten, 4 = Süden, 8 = Westen), damit Dächer, Zäune und
 * Hauswände nahtlos ineinander übergehen.
 */
(function () {
  'use strict';

  const { C, Tileset, SpriteEngine, Palette, Sprites } = Eboria.Shared;
  const T = C.TILE;

  function makeCanvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return [cv, ctx];
  }

  const RoomRenderer = {
    /** Fußpunkt einer Entity (Tile-Koordinaten → Pixel). */
    anchor(tx, ty) { return { x: tx * T + T / 2, y: ty * T + T - 4 }; },

    tileAt(room, x, y) {
      if (x < 0 || y < 0 || x >= room.width || y >= room.height) return null;
      return room.tiles[y][x];
    },

    /** Nachbarmaske eines verbindenden Tiles (gleiche connect-Gruppe). */
    connectMask(room, x, y, group) {
      const same = (nx, ny) => {
        const id = RoomRenderer.tileAt(room, nx, ny);
        return id != null && Tileset.connectGroup(id) === group;
      };
      return (same(x, y - 1) ? 1 : 0) | (same(x + 1, y) ? 2 : 0) | (same(x, y + 1) ? 4 : 0) | (same(x - 1, y) ? 8 : 0);
    },

    buildLayers(room) {
      const W = room.width, H = room.height;
      const [ground, g] = makeCanvas(W * T, H * T);
      const [over, o] = makeCanvas(W * T, H * T);
      const lights = [];
      const isWall = (x, y) => {
        const id = RoomRenderer.tileAt(room, x, y);
        return id == null ? true : Tileset.isWall(id);
      };
      // wirft Schlagschatten: Mauern und Tiles mit castShadow (Dächer, Hauswände)
      const casts = (x, y) => {
        const id = RoomRenderer.tileAt(room, x, y);
        if (id == null) return true;
        const d = Tileset.def(id);
        return !!(d && (d.wall || d.castShadow));
      };
      const edgeDark = Palette.css('stone', 0), edgeLite = Palette.css('stone', 5);

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const id = room.tiles[y][x];
          const def = Tileset.def(id);
          const wall = def && def.wall;
          const below = y === H - 1 ? true : isWall(x, y + 1);
          const group = def && def.connect;
          const mask = group ? RoomRenderer.connectMask(room, x, y, group) : 0;
          const v = Tileset.variantAt(id, x, y, wall && below, group ? mask : null);
          if (!v) continue;
          g.drawImage(v.base, x * T, y * T);
          if (v.over) o.drawImage(v.over, x * T, y * T - v.over.height);
          if (wall && below && def.wallStyle !== 'palisade') {
            // Mauerkrone: Kanten zu Nicht-Wänden betonen
            g.fillStyle = edgeDark;
            if (x > 0 && !isWall(x - 1, y)) g.fillRect(x * T, y * T, 1, T);
            if (x < W - 1 && !isWall(x + 1, y)) g.fillRect(x * T + T - 1, y * T, 1, T);
            g.fillStyle = edgeLite;
            if (y > 0 && !isWall(x, y - 1)) g.fillRect(x * T, y * T, T, 1);
          }
          if (def && def.light) lights.push(Object.assign({ x: x * T + T / 2, y: y * T + (def.light.offsetY != null ? T - def.light.offsetY : T / 2) }, def.light));
        }
      }

      // Schlagschatten (Licht von oben links → Schatten nach unten/rechts), gestuft
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (casts(x, y)) continue;
          const px = x * T, py = y * T;
          if (y > 0 && casts(x, y - 1)) {
            g.fillStyle = 'rgba(4,3,10,0.42)'; g.fillRect(px, py, T, 2);
            g.fillStyle = 'rgba(4,3,10,0.28)'; g.fillRect(px, py + 2, T, 3);
            g.fillStyle = 'rgba(4,3,10,0.14)'; g.fillRect(px, py + 5, T, 3);
          }
          if (x > 0 && casts(x - 1, y)) {
            g.fillStyle = 'rgba(4,3,10,0.3)'; g.fillRect(px, py, 2, T);
            g.fillStyle = 'rgba(4,3,10,0.15)'; g.fillRect(px + 2, py, 2, T);
          }
        }
      }
      return { ground, over, lights };
    },

    /** Lichtquellen der Objekte eines Raums (z. B. Kohlebecken, Laternen). */
    entityLights(room) {
      const types = (Eboria.Data.entityTypes || {});
      const out = [];
      for (const e of room.entities) {
        const table = e.kind === 'object' ? types.objects : e.kind === 'enemy' ? types.enemies : types.npcs;
        const t = (table || {})[e.type];
        if (t && t.light) {
          const a = RoomRenderer.anchor(e.x, e.y);
          out.push(Object.assign({ x: a.x, y: a.y - (t.light.offsetY || 16) }, t.light));
        }
      }
      return out;
    },

    /** Sprite einer Entity im Ruhezustand zeichnen (Editor, Vorschau). */
    drawEntity(ctx, e, ox, oy, time) {
      const types = Eboria.Data.entityTypes || {};
      const a = RoomRenderer.anchor(e.x, e.y);
      const f = Math.floor((time || 0) * 6);
      if (e.kind === 'enemy' || e.kind === 'npc') {
        const t = ((e.kind === 'enemy' ? types.enemies : types.npcs) || {})[e.type] || {};
        const sheet = SpriteEngine.get(e.kind + ':' + e.type);
        const sw = t.shadow || 24;
        ctx.drawImage(Sprites.shadow(sw), Math.round(a.x - sw / 2) + ox, Math.round(a.y - 3) + oy);
        const fr = SpriteEngine.actorFrame(sheet, 'idle', 'down', e.kind === 'npc' ? Math.floor((time || 0) * 1.4) : f);
        if (fr) ctx.drawImage(fr.canvas, Math.round(a.x - fr.ox) + ox, Math.round(a.y - fr.oy) + oy);
      } else if (e.kind === 'object') {
        const t = (types.objects || {})[e.type] || {};
        const sheet = SpriteEngine.get('obj:' + (t.sprite || e.type));
        if (!sheet) return;
        const anim = sheet.has('idle') ? 'idle' : 'closed';
        const c = sheet.frame(anim, f);
        if (c) ctx.drawImage(c, Math.round(a.x - sheet.ox) + ox, Math.round(a.y - sheet.oy) + oy);
      }
    },

    /** Komplette statische Ansicht eines Raums (Editor-Vorschau). */
    drawStatic(ctx, room, layers, ox, oy, opts) {
      opts = opts || {};
      ctx.drawImage(layers.ground, ox, oy);
      const sorted = room.entities.slice().sort((a, b) => a.y - b.y);
      for (const e of sorted) RoomRenderer.drawEntity(ctx, e, ox, oy, opts.time);
      if (opts.start) {
        const sheet = SpriteEngine.get('char:wanderer');
        const a = RoomRenderer.anchor(opts.start.x, opts.start.y);
        const fr = SpriteEngine.actorFrame(sheet, 'idle', opts.start.facing || 'down', 0);
        ctx.drawImage(Sprites.shadow(22), Math.round(a.x - 11) + ox, Math.round(a.y - 3) + oy);
        if (fr) ctx.drawImage(fr.canvas, Math.round(a.x - fr.ox) + ox, Math.round(a.y - fr.oy) + oy);
      }
      ctx.drawImage(layers.over, ox, oy);
    },
  };

  Eboria.Shared.RoomRenderer = RoomRenderer;
})();

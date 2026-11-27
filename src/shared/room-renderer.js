/*
 * RoomRenderer – zeichnet einen Raum. Wird von Spiel UND Editor-Vorschau genutzt,
 * damit beide exakt gleich aussehen.
 *
 *  buildLayers(room) → { ground, over, lights }
 *     ground: Boden/Wände/Hindernisse inkl. Wandschatten (640×320)
 *     over:   Überhänge (Baumkronen, Säulenköpfe) – im Spiel über den Figuren
 *     lights: statische Lichtquellen aus Tiles (z. B. Runen)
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
      if (x < 0 || y < 0 || x >= C.ROOM_W || y >= C.ROOM_H) return null;
      return room.tiles[y][x];
    },

    buildLayers(room) {
      const [ground, g] = makeCanvas(C.FIELD_W, C.FIELD_H);
      const [over, o] = makeCanvas(C.FIELD_W, C.FIELD_H);
      const lights = [];
      const isWall = (x, y) => {
        const id = RoomRenderer.tileAt(room, x, y);
        return id == null ? true : Tileset.isWall(id);
      };
      const edgeDark = Palette.css('stone', 0), edgeLite = Palette.css('stone', 5);

      for (let y = 0; y < C.ROOM_H; y++) {
        for (let x = 0; x < C.ROOM_W; x++) {
          const id = room.tiles[y][x];
          const def = Tileset.def(id);
          const wall = def && def.wall;
          const below = y === C.ROOM_H - 1 ? true : isWall(x, y + 1);
          const v = Tileset.variantAt(id, x, y, wall && below);
          if (!v) continue;
          g.drawImage(v.base, x * T, y * T);
          if (v.over) o.drawImage(v.over, x * T, y * T - v.over.height);
          if (wall && below) {
            // Mauerkrone: Kanten zu Nicht-Wänden betonen
            g.fillStyle = edgeDark;
            if (x > 0 && !isWall(x - 1, y)) g.fillRect(x * T, y * T, 1, T);
            if (x < C.ROOM_W - 1 && !isWall(x + 1, y)) g.fillRect(x * T + T - 1, y * T, 1, T);
            g.fillStyle = edgeLite;
            if (y > 0 && !isWall(x, y - 1)) g.fillRect(x * T, y * T, T, 1);
          }
          if (def && def.light) lights.push(Object.assign({ x: x * T + T / 2, y: y * T + T / 2 }, def.light));
        }
      }

      // Schlagschatten der Wände (Licht von oben links → Schatten nach unten/rechts), gestuft
      for (let y = 0; y < C.ROOM_H; y++) {
        for (let x = 0; x < C.ROOM_W; x++) {
          if (isWall(x, y)) continue;
          const px = x * T, py = y * T;
          if (y > 0 && isWall(x, y - 1)) {
            g.fillStyle = 'rgba(4,3,10,0.42)'; g.fillRect(px, py, T, 2);
            g.fillStyle = 'rgba(4,3,10,0.28)'; g.fillRect(px, py + 2, T, 3);
            g.fillStyle = 'rgba(4,3,10,0.14)'; g.fillRect(px, py + 5, T, 3);
          }
          if (x > 0 && isWall(x - 1, y)) {
            g.fillStyle = 'rgba(4,3,10,0.3)'; g.fillRect(px, py, 2, T);
            g.fillStyle = 'rgba(4,3,10,0.15)'; g.fillRect(px + 2, py, 2, T);
          }
        }
      }
      return { ground, over, lights };
    },

    /** Lichtquellen der Objekte eines Raums (z. B. Kohlebecken). */
    entityLights(room) {
      const types = (Eboria.Data.entityTypes || {});
      const out = [];
      for (const e of room.entities) {
        const t = e.kind === 'object' ? (types.objects || {})[e.type] : (types.enemies || {})[e.type];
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
      if (e.kind === 'enemy') {
        const t = (types.enemies || {})[e.type] || {};
        const sheet = SpriteEngine.get('enemy:' + e.type);
        ctx.drawImage(Sprites.shadow(t.shadow || 24), Math.round(a.x - (t.shadow || 24) / 2) + ox, Math.round(a.y - 3) + oy);
        const fr = SpriteEngine.actorFrame(sheet, 'idle', 'down', f);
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

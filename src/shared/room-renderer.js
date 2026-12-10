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

    /**
     * Alles, was zum Zeichnen eines Feldes nötig ist – für buildLayers (Canvas)
     * und PixiScene (zeichnet nur sichtbare Felder):
     *   v      Grafik { base, over }          edges  Kanten der Mauerkrone (Bits 1=links 2=rechts 4=oben)
     *   shade  Schlagschatten (Bits 1=von oben 2=von links)
     */
    cell(room, x, y) {
      const W = room.width, H = room.height;
      const isWall = (cx, cy) => {
        const t = RoomRenderer.tileAt(room, cx, cy);
        return t == null ? true : Tileset.isWall(t);
      };
      // wirft Schlagschatten: Mauern und Tiles mit castShadow (Dächer, Hauswände)
      const casts = (cx, cy) => {
        const t = RoomRenderer.tileAt(room, cx, cy);
        if (t == null) return true;
        const d = Tileset.def(t);
        return !!(d && (d.wall || d.castShadow));
      };
      const id = room.tiles[y][x], def = Tileset.def(id);
      const wall = def && def.wall;
      const below = y === H - 1 ? true : isWall(x, y + 1);
      const group = def && def.connect;
      const mask = group ? RoomRenderer.connectMask(room, x, y, group) : 0;
      const v = Tileset.variantAt(id, x, y, wall && below, group ? mask : null);
      let edges = 0, shade = 0;
      if (wall && below && def.wallStyle !== 'palisade') {
        if (x > 0 && !isWall(x - 1, y)) edges |= 1;
        if (x < W - 1 && !isWall(x + 1, y)) edges |= 2;
        if (y > 0 && !isWall(x, y - 1)) edges |= 4;
      }
      if (!casts(x, y)) {
        if (y > 0 && casts(x, y - 1)) shade |= 1;
        if (x > 0 && casts(x - 1, y)) shade |= 2;
      }
      return { id, def, v, edges, shade };
    },

    /** Statische Lichtquellen aus Tiles (z. B. Runen, Fenster). */
    tileLights(room) {
      const lights = [];
      for (let y = 0; y < room.height; y++) {
        for (let x = 0; x < room.width; x++) {
          const def = Tileset.def(room.tiles[y][x]);
          if (def && def.light) lights.push(Object.assign({ x: x * T + T / 2, y: y * T + (def.light.offsetY != null ? T - def.light.offsetY : T / 2) }, def.light));
        }
      }
      return lights;
    },

    buildLayers(room) {
      const W = room.width, H = room.height;
      const [ground, g] = makeCanvas(W * T, H * T);
      const [over, o] = makeCanvas(W * T, H * T);
      const edgeDark = Palette.css('stone', 0), edgeLite = Palette.css('stone', 5);
      const shaded = [];

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const { v, edges, shade } = RoomRenderer.cell(room, x, y);
          if (shade) shaded.push([x * T, y * T, shade]);
          if (!v) continue;
          g.drawImage(v.base, x * T, y * T);
          if (v.over) o.drawImage(v.over, x * T, y * T - v.over.height);
          // Mauerkrone: Kanten zu Nicht-Wänden betonen
          g.fillStyle = edgeDark;
          if (edges & 1) g.fillRect(x * T, y * T, 1, T);
          if (edges & 2) g.fillRect(x * T + T - 1, y * T, 1, T);
          g.fillStyle = edgeLite;
          if (edges & 4) g.fillRect(x * T, y * T, T, 1);
        }
      }

      // Schlagschatten (Licht von oben links → Schatten nach unten/rechts), gestuft
      for (const [px, py, shade] of shaded) {
        if (shade & 1) {
          g.fillStyle = 'rgba(4,3,10,0.42)'; g.fillRect(px, py, T, 2);
          g.fillStyle = 'rgba(4,3,10,0.28)'; g.fillRect(px, py + 2, T, 3);
          g.fillStyle = 'rgba(4,3,10,0.14)'; g.fillRect(px, py + 5, T, 3);
        }
        if (shade & 2) {
          g.fillStyle = 'rgba(4,3,10,0.3)'; g.fillRect(px, py, 2, T);
          g.fillStyle = 'rgba(4,3,10,0.15)'; g.fillRect(px + 2, py, 2, T);
        }
      }
      return { ground, over, lights: RoomRenderer.tileLights(room) };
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
          out.push(Object.assign({ x: a.x, y: a.y - (t.light.offsetY || 16), ground: a.y }, t.light));
        }
      }
      return out;
    },

    /* ---------- Zeichenliste ----------
     * Einträge beschreiben, WAS zu sehen ist; gezeichnet wird von drawItems
     * (Canvas) oder PixiScene. px/py = linke obere Ecke in Raum-Pixeln, ungerundet.
     *   { kind:'shadow', w, px, py, x, y }                  Bodenschatten (Mitte x/y)
     *   { kind:'sprite', canvas, src, flip, px, py, x, y,   Figur/Objekt (Fußpunkt x/y)
     *     bob, alpha, flash, light, ref }
     *   { kind:'slash', canvas, px, py }                    leuchtender Schwerthieb
     */

    shadowItem(w, x, y, px, py) { return { kind: 'shadow', w, x, y, px, py }; },

    /** Einträge einer Entity im Ruhezustand (Editor, Vorschau). */
    entityItems(e, time) {
      const types = Eboria.Data.entityTypes || {};
      const a = RoomRenderer.anchor(e.x, e.y);
      const f = Math.floor((time || 0) * 6);
      const out = [];
      if (e.kind === 'enemy' || e.kind === 'npc') {
        const t = ((e.kind === 'enemy' ? types.enemies : types.npcs) || {})[e.type] || {};
        const sheet = SpriteEngine.get(e.kind + ':' + e.type);
        const sw = t.shadow || 24;
        out.push(RoomRenderer.shadowItem(sw, a.x, a.y, a.x - sw / 2, a.y - 3));
        const fr = SpriteEngine.actorFrame(sheet, 'idle', 'down', e.kind === 'npc' ? Math.floor((time || 0) * 1.4) : f);
        if (fr) out.push({ kind: 'sprite', canvas: fr.canvas, src: fr.src, flip: fr.flip, px: a.x - fr.ox, py: a.y - fr.oy, x: a.x, y: a.y, light: !!t.light });
      } else if (e.kind === 'object') {
        const t = (types.objects || {})[e.type] || {};
        const sheet = SpriteEngine.get('obj:' + (t.sprite || e.type));
        if (!sheet) return out;
        const c = sheet.frame(sheet.has('idle') ? 'idle' : 'closed', f);
        if (c) out.push({ kind: 'sprite', canvas: c, src: c, flip: false, px: a.x - sheet.ox, py: a.y - sheet.oy, x: a.x, y: a.y, light: !!t.light });
      }
      return out;
    },

    /** Einträge aller Entities eines Raums plus Spielerstart. opts = { start, time } */
    staticItems(room, opts) {
      opts = opts || {};
      const out = [];
      for (const e of room.entities.slice().sort((a, b) => a.y - b.y)) out.push(...RoomRenderer.entityItems(e, opts.time));
      if (opts.start) {
        const a = RoomRenderer.anchor(opts.start.x, opts.start.y);
        const fr = SpriteEngine.actorFrame(SpriteEngine.get('char:wanderer'), 'idle', opts.start.facing || 'down', 0);
        out.push(RoomRenderer.shadowItem(22, a.x, a.y, a.x - 11, a.y - 3));
        if (fr) out.push({ kind: 'sprite', canvas: fr.canvas, src: fr.src, flip: fr.flip, px: a.x - fr.ox, py: a.y - fr.oy, x: a.x, y: a.y, player: true });
      }
      return out;
    },

    /** Zeichenliste auf ein Canvas bringen (ganze Pixel). */
    drawItems(ctx, items, ox, oy) {
      for (const it of items) {
        const x = Math.round(it.px) + ox;
        const y = Math.round(it.py) + oy + (it.bob != null ? Math.round(it.bob) - 1 : 0);
        if (it.kind === 'shadow') {
          ctx.drawImage(Sprites.shadow(it.w), x, y);
        } else if (it.kind === 'slash') {
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(it.canvas, x, y);
          ctx.globalCompositeOperation = 'source-over';
        } else {
          if (it.alpha != null) ctx.globalAlpha = it.alpha;
          ctx.drawImage(it.canvas, x, y);
          ctx.globalAlpha = 1;
          if (it.flash) {
            ctx.globalAlpha = 0.85;
            ctx.drawImage(SpriteEngine.silhouette(it.canvas, '#fff4e0'), x, y);
            ctx.globalAlpha = 1;
          }
        }
      }
    },

    /** Sprite einer Entity im Ruhezustand zeichnen (Editor, Vorschau). */
    drawEntity(ctx, e, ox, oy, time) { RoomRenderer.drawItems(ctx, RoomRenderer.entityItems(e, time), ox, oy); },

    /** Komplette statische Ansicht eines Raums (Editor-Vorschau). */
    drawStatic(ctx, room, layers, ox, oy, opts) {
      ctx.drawImage(layers.ground, ox, oy);
      RoomRenderer.drawItems(ctx, RoomRenderer.staticItems(room, opts), ox, oy);
      ctx.drawImage(layers.over, ox, oy);
    },
  };

  Eboria.Shared.RoomRenderer = RoomRenderer;
})();

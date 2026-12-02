/*
 * Spielerkarte: kleine Umgebungskarte in der HUD-Leiste und große Weltkarte
 * (Taste M). Gezeigt werden nur besuchte Räume; Räume, zu denen ein Ausgang
 * eines besuchten Raums führt, erscheinen als unerforschter Umriss mit „?“.
 * Die Anordnung kommt aus Shared.WorldLayout (wie die Editor-Weltübersicht).
 * Eine Rasterzelle = ein Bildschirm; große Räume (z. B. ein Dorf) belegen
 * mehrere Zellen.
 */
(function () {
  'use strict';

  const { C, PixelFont, Palette, WorldLayout } = Eboria.Shared;

  /** Text auf maximale Pixelbreite kürzen (mit „.“ am Ende). */
  function fit(text, maxW) {
    text = String(text || '');
    if (PixelFont.measure(text) <= maxW) return text;
    while (text.length > 1 && PixelFont.measure(text + '.') > maxW) text = text.slice(0, -1);
    return text.trimEnd() + '.';
  }

  /** Position des Spielers im aktuellen Raum als Bruchteil 0…1. */
  function playerFrac(game) {
    const p = game.player, r = game.room;
    return {
      fx: Math.max(0, Math.min(0.999, p.x / (r.width * C.TILE))),
      fy: Math.max(0, Math.min(0.999, (p.y - 8) / (r.height * C.TILE))),
    };
  }

  const MapView = {
    fit,

    /** Besuchte (known) und angedeutete (unknown) Räume sowie sichtbare Verbindungen. */
    visibility(game) {
      const ws = game.ws;
      const known = ws.discovered;
      const unknown = new Set();
      for (const id of known) {
        const r = ws.room(id);
        if (!r) continue;
        for (const d of C.DIRS) {
          const t = r.exits[d];
          if (t && !known.has(t) && ws.room(t)) unknown.add(t);
        }
      }
      const visible = (id) => known.has(id) || unknown.has(id);
      const links = game.layout.links.filter((l) => (known.has(l.a) || known.has(l.b)) && visible(l.a) && visible(l.b));
      return { known, unknown, links };
    },

    /** Kleine 5×3-Umgebungskarte um die Zelle des Spielers; (cx, cy) = Mittelpunkt. Liefert die Breite. */
    drawHud(ctx, game, cx, cy) {
      if (!game.layout || !game.room || !game.ws) return 0;
      const CW = 12, CH = 6, G = 2, COLS = 5, ROWS = 3;
      const w = COLS * CW + (COLS - 1) * G, h = ROWS * CH + (ROWS - 1) * G;
      const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
      // Rahmen
      ctx.fillStyle = '#07060a';
      ctx.fillRect(x0 - 3, y0 - 3, w + 6, h + 6);
      ctx.fillStyle = Palette.css('stone', 2);
      ctx.fillRect(x0 - 3, y0 - 3, w + 6, 1); ctx.fillRect(x0 - 3, y0 + h + 2, w + 6, 1);
      ctx.fillRect(x0 - 3, y0 - 3, 1, h + 6); ctx.fillRect(x0 + w + 2, y0 - 3, 1, h + 6);

      const { pos } = game.layout;
      const hp = pos.get(game.room.id);
      const pf = game.player ? playerFrac(game) : { fx: 0, fy: 0 };
      // Zelle, in der der Spieler steht, liegt in der Mitte
      const hereX = hp.gx + Math.floor(pf.fx * hp.fw), hereY = hp.gy + Math.floor(pf.fy * hp.fh);
      const vis = MapView.visibility(game);
      const cellX = (gx) => x0 + (gx - hereX + 2) * (CW + G);
      const cellY = (gy) => y0 + (gy - hereY + 1) * (CH + G);

      ctx.save();
      ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
      /** Ganze Raumfläche (über mehrere Zellen) als Rechteck. */
      const roomRect = (id) => {
        const p = pos.get(id);
        if (!p) return null;
        const x = cellX(p.gx), y = cellY(p.gy);
        return { x, y, w: p.fw * CW + (p.fw - 1) * G, h: p.fh * CH + (p.fh - 1) * G };
      };

      // Verbindungen (nur direkt anliegende) als Steg in der Lücke
      for (const l of vis.links) {
        if (!l.adjacent) continue;
        const ax = cellX(l.cellA[0]), ay = cellY(l.cellA[1]), bx = cellX(l.cellB[0]), by = cellY(l.cellB[1]);
        ctx.fillStyle = vis.known.has(l.a) && vis.known.has(l.b) ? Palette.css('stone', 5) : Palette.css('stone', 3);
        if (ay === by) ctx.fillRect(Math.min(ax, bx) + CW, ay + CH / 2 - 1, G, 2);
        else ctx.fillRect(ax + CW / 2 - 1, Math.min(ay, by) + CH, 2, G);
      }
      for (const id of vis.unknown) {
        const c = roomRect(id);
        if (!c) continue;
        ctx.fillStyle = Palette.css('stone', 2);
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.fillStyle = '#0b0a10';
        ctx.fillRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
      }
      for (const id of vis.known) {
        const c = roomRect(id);
        if (!c) continue;
        if (id === game.room.id) {
          const blink = Math.floor(game.time * 2.5) % 2 === 0;
          ctx.fillStyle = Palette.css('gold', blink ? 5 : 4);
          ctx.fillRect(c.x, c.y, c.w, c.h);
          if (game.player) {
            const px = c.x + Math.max(0, Math.min(c.w - 2, Math.floor(pf.fx * c.w) - 1));
            const py = c.y + Math.max(0, Math.min(c.h - 2, Math.floor(pf.fy * c.h) - 1));
            ctx.fillStyle = '#1a1208';
            ctx.fillRect(px, py, 2, 2);
          }
        } else {
          ctx.fillStyle = Palette.css('stone', 5);
          ctx.fillRect(c.x, c.y, c.w, c.h);
          ctx.fillStyle = Palette.css('stone', 4);
          ctx.fillRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
        }
      }
      ctx.restore();
      return w + 6;
    },

    /** Große Weltkarte über dem Spielfeld. */
    drawOverlay(ctx, game) {
      if (!game.layout || !game.room) return;
      const HUD = Eboria.Game.HUD;
      ctx.fillStyle = 'rgba(4,3,8,0.72)';
      ctx.fillRect(0, C.HUD_H, C.VIEW_W, C.FIELD_H);
      const PX = 16, PY = C.HUD_H + 8, PW = C.VIEW_W - 32, PH = C.FIELD_H - 16;
      HUD.panel(ctx, PX, PY, PW, PH);
      PixelFont.draw(ctx, 'WELTKARTE', PX + 10, PY + 8, { color: Palette.css('gold', 6) });
      PixelFont.draw(ctx, fit(game.worldName, 300), PX + PW - 10, PY + 8, { color: Palette.css('stone', 5), align: 'right' });
      PixelFont.draw(ctx, '? = UNERFORSCHT', PX + 10, PY + PH - 14, { color: Palette.css('stone', 5) });
      PixelFont.draw(ctx, 'M / ESC: ZURÜCK', PX + PW - 10, PY + PH - 14, { color: Palette.css('gold', 5), align: 'right' });

      // Kartenbereich
      const AX = PX + 10, AY = PY + 22, AW = PW - 20, AH = PH - 42;
      const { pos } = game.layout;
      const vis = MapView.visibility(game);
      const ids = [...vis.known, ...vis.unknown].filter((id) => pos.has(id));
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const id of ids) {
        const p = pos.get(id);
        minX = Math.min(minX, p.gx); maxX = Math.max(maxX, p.gx + p.fw - 1);
        minY = Math.min(minY, p.gy); maxY = Math.max(maxY, p.gy + p.fh - 1);
      }
      // Zellgröße: 60×30 (3 px je Tile); bei großen Welten kleiner, damit mehr passt
      let CW = 60, CH = 30, GX = 22, GY = 20;
      const cols = maxX - minX + 1, rows = maxY - minY + 1;
      const needW = cols * CW + (cols - 1) * GX, needH = rows * CH + (rows - 1) * GY + 10;
      if (needW > AW || needH > AH) { CW = 40; CH = 20; GX = 14; GY = 16; }
      const totalW = cols * CW + (cols - 1) * GX;
      const totalH = rows * CH + (rows - 1) * GY;
      const here = pos.get(game.room.id);
      const pf = game.player ? playerFrac(game) : { fx: 0.5, fy: 0.5 };
      const hereX = here.gx + Math.floor(pf.fx * here.fw), hereY = here.gy + Math.floor(pf.fy * here.fh);
      let ox, oy;
      // Passt alles hinein → zentrieren; sonst auf den Spieler zentrieren
      if (totalW <= AW) ox = AX + Math.round((AW - totalW) / 2) - minX * (CW + GX);
      else ox = AX + Math.round(AW / 2 - CW / 2) - hereX * (CW + GX);
      if (totalH + 10 <= AH) oy = AY + Math.round((AH - totalH - 10) / 2) - minY * (CH + GY);
      else oy = AY + Math.round(AH / 2 - CH / 2) - hereY * (CH + GY);
      const cell = (gx, gy) => ({ x: ox + gx * (CW + GX), y: oy + gy * (CH + GY) });
      const rect = (id) => {
        const p = pos.get(id), c = cell(p.gx, p.gy);
        return { x: c.x, y: c.y, w: p.fw * CW + (p.fw - 1) * GX, h: p.fh * CH + (p.fh - 1) * GY };
      };

      ctx.save();
      ctx.beginPath(); ctx.rect(AX, AY, AW, AH); ctx.clip();

      // Verbindungen
      for (const l of vis.links) {
        const a = cell(l.cellA[0], l.cellA[1]), b = cell(l.cellB[0], l.cellB[1]);
        const both = vis.known.has(l.a) && vis.known.has(l.b);
        const col = both ? Palette.css('stone', 5) : Palette.css('stone', 3);
        if (l.adjacent) {
          ctx.fillStyle = col;
          if (a.y === b.y) ctx.fillRect(Math.min(a.x, b.x) + CW, a.y + CH / 2 - 2, GX, 4);
          else ctx.fillRect(a.x + CW / 2 - 2, Math.min(a.y, b.y) + CH, 4, GY);
        } else {
          ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(a.x + CW / 2, a.y + CH / 2); ctx.lineTo(b.x + CW / 2, b.y + CH / 2); ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Unerforschte Räume
      for (const id of vis.unknown) {
        const c = rect(id);
        ctx.fillStyle = Palette.css('stone', 2);
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.fillStyle = '#0b0a10';
        ctx.fillRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
        PixelFont.draw(ctx, '?', c.x + c.w / 2, c.y + c.h / 2 - 7, { scale: 2, color: Palette.css('stone', 4), align: 'center' });
      }

      // Besuchte Räume
      for (const id of vis.known) {
        const room = game.ws.room(id);
        const c = rect(id);
        WorldLayout.drawRoomThumb(ctx, room, c.x, c.y, c.w, c.h);
        const cur = id === game.room.id;
        ctx.fillStyle = cur ? Palette.css('gold', Math.floor(game.time * 2.5) % 2 === 0 ? 6 : 4) : Palette.css('stone', 5);
        const t = cur ? 2 : 1;
        ctx.fillRect(c.x - t, c.y - t, c.w + 2 * t, t); ctx.fillRect(c.x - t, c.y + c.h, c.w + 2 * t, t);
        ctx.fillRect(c.x - t, c.y, t, c.h); ctx.fillRect(c.x + c.w, c.y, t, c.h);
        PixelFont.draw(ctx, fit(room.name, c.w + GX - 4), c.x + c.w / 2, c.y + c.h + 4, { color: cur ? Palette.css('gold', 6) : Palette.css('bone', 4), align: 'center' });
        if (cur && game.player) {
          const px = c.x + Math.round(pf.fx * c.w), py = c.y + Math.round(pf.fy * c.h);
          ctx.fillStyle = '#000';
          ctx.fillRect(px - 2, py - 2, 5, 5);
          ctx.fillStyle = Palette.css('bone', 6);
          ctx.fillRect(px - 1, py - 1, 3, 3);
        }
      }
      ctx.restore();
    },
  };

  Eboria.Game.MapView = MapView;
})();

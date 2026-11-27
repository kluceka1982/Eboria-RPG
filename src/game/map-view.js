/*
 * Spielerkarte: kleine Umgebungskarte in der HUD-Leiste und große Weltkarte
 * (Taste M). Gezeigt werden nur besuchte Räume; Räume, zu denen ein Ausgang
 * eines besuchten Raums führt, erscheinen als unerforschter Umriss mit „?“.
 * Die Anordnung kommt aus Shared.WorldLayout (wie die Editor-Weltübersicht).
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

    /** Kleine 5×3-Umgebungskarte; (cx, cy) = Mittelpunkt. Liefert die Breite. */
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
      const here = pos.get(game.room.id);
      const vis = MapView.visibility(game);
      const cell = (id) => {
        const p = pos.get(id);
        if (!p) return null;
        const dx = p.gx - here.gx, dy = p.gy - here.gy;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 1) return null;
        return { x: x0 + (dx + 2) * (CW + G), y: y0 + (dy + 1) * (CH + G) };
      };

      // Verbindungen (nur direkte Nachbarn) als Steg in der Lücke
      for (const l of vis.links) {
        if (!l.adjacent) continue;
        const a = cell(l.a), b = cell(l.b);
        if (!a || !b) continue;
        ctx.fillStyle = vis.known.has(l.a) && vis.known.has(l.b) ? Palette.css('stone', 5) : Palette.css('stone', 3);
        if (a.y === b.y) ctx.fillRect(Math.min(a.x, b.x) + CW, a.y + CH / 2 - 1, G, 2);
        else ctx.fillRect(a.x + CW / 2 - 1, Math.min(a.y, b.y) + CH, 2, G);
      }
      for (const id of vis.unknown) {
        const c = cell(id);
        if (!c) continue;
        ctx.fillStyle = Palette.css('stone', 2);
        ctx.fillRect(c.x, c.y, CW, CH);
        ctx.fillStyle = '#0b0a10';
        ctx.fillRect(c.x + 1, c.y + 1, CW - 2, CH - 2);
      }
      for (const id of vis.known) {
        const c = cell(id);
        if (!c) continue;
        if (id === game.room.id) {
          const blink = Math.floor(game.time * 2.5) % 2 === 0;
          ctx.fillStyle = Palette.css('gold', blink ? 5 : 4);
          ctx.fillRect(c.x, c.y, CW, CH);
          const p = game.player;
          if (p) {
            const px = c.x + Math.max(0, Math.min(CW - 2, Math.floor((p.x / C.FIELD_W) * CW) - 1));
            const py = c.y + Math.max(0, Math.min(CH - 2, Math.floor(((p.y - 8) / C.FIELD_H) * CH) - 1));
            ctx.fillStyle = '#1a1208';
            ctx.fillRect(px, py, 2, 2);
          }
        } else {
          ctx.fillStyle = Palette.css('stone', 5);
          ctx.fillRect(c.x, c.y, CW, CH);
          ctx.fillStyle = Palette.css('stone', 4);
          ctx.fillRect(c.x + 1, c.y + 1, CW - 2, CH - 2);
        }
      }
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
      const CW = 60, CH = 30, GX = 22, GY = 20; // 3 px je Tile
      const { pos } = game.layout;
      const vis = MapView.visibility(game);
      const ids = [...vis.known, ...vis.unknown].filter((id) => pos.has(id));
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const id of ids) {
        const p = pos.get(id);
        minX = Math.min(minX, p.gx); maxX = Math.max(maxX, p.gx);
        minY = Math.min(minY, p.gy); maxY = Math.max(maxY, p.gy);
      }
      const totalW = (maxX - minX + 1) * CW + (maxX - minX) * GX;
      const totalH = (maxY - minY + 1) * CH + (maxY - minY) * GY;
      const here = pos.get(game.room.id);
      let ox, oy;
      // Passt alles hinein → zentrieren; sonst auf den aktuellen Raum zentrieren
      if (totalW <= AW) ox = AX + Math.round((AW - totalW) / 2) - minX * (CW + GX);
      else ox = AX + Math.round(AW / 2 - CW / 2) - here.gx * (CW + GX);
      if (totalH + 10 <= AH) oy = AY + Math.round((AH - totalH - 10) / 2) - minY * (CH + GY);
      else oy = AY + Math.round(AH / 2 - CH / 2) - here.gy * (CH + GY);
      const rect = (id) => { const p = pos.get(id); return { x: ox + p.gx * (CW + GX), y: oy + p.gy * (CH + GY) }; };

      ctx.save();
      ctx.beginPath(); ctx.rect(AX, AY, AW, AH); ctx.clip();

      // Verbindungen
      for (const l of vis.links) {
        const a = rect(l.a), b = rect(l.b);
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
        ctx.fillRect(c.x, c.y, CW, CH);
        ctx.fillStyle = '#0b0a10';
        ctx.fillRect(c.x + 1, c.y + 1, CW - 2, CH - 2);
        PixelFont.draw(ctx, '?', c.x + CW / 2, c.y + CH / 2 - 7, { scale: 2, color: Palette.css('stone', 4), align: 'center' });
      }

      // Besuchte Räume
      for (const id of vis.known) {
        const room = game.ws.room(id);
        const c = rect(id);
        WorldLayout.drawRoomThumb(ctx, room, c.x, c.y, CW, CH);
        const cur = id === game.room.id;
        ctx.fillStyle = cur ? Palette.css('gold', Math.floor(game.time * 2.5) % 2 === 0 ? 6 : 4) : Palette.css('stone', 5);
        const t = cur ? 2 : 1;
        ctx.fillRect(c.x - t, c.y - t, CW + 2 * t, t); ctx.fillRect(c.x - t, c.y + CH, CW + 2 * t, t);
        ctx.fillRect(c.x - t, c.y, t, CH); ctx.fillRect(c.x + CW, c.y, t, CH);
        PixelFont.draw(ctx, fit(room.name, CW + GX - 4), c.x + CW / 2, c.y + CH + 4, { color: cur ? Palette.css('gold', 6) : Palette.css('bone', 4), align: 'center' });
        if (cur && game.player) {
          const p = game.player;
          const px = c.x + Math.round((p.x / C.FIELD_W) * CW), py = c.y + Math.round(((p.y - 8) / C.FIELD_H) * CH);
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

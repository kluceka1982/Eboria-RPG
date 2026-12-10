/*
 * HUD und Bildschirm-Overlays: Herzen, Raumname, Steuerungshinweis,
 * Meldungen, Pause, Tod und Fehlerbildschirm. Alles mit dem Pixelfont.
 */
(function () {
  'use strict';

  const { C, SpriteEngine, PixelFont, Palette } = Eboria.Shared;

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,6,12,0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = Palette.css('gold', 2);
    ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    ctx.fillStyle = Palette.css('gold', 4);
    for (const [cx, cy] of [[x, y], [x + w - 2, y], [x, y + h - 2], [x + w - 2, y + h - 2]]) ctx.fillRect(cx, cy, 2, 2);
  }

  const HUD = {
    panel,

    drawBar(ctx, game) {
      // Hintergrund in Stufen (kein weicher Verlauf)
      const bands = ['#0b0a10', '#100e16', '#14111b', '#18141f', '#1b1722'];
      const bh = C.HUD_H / bands.length;
      bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, Math.round(i * bh), C.VIEW_W, Math.ceil(bh)); });
      ctx.fillStyle = Palette.css('gold', 1); ctx.fillRect(0, C.HUD_H - 3, C.VIEW_W, 1);
      ctx.fillStyle = Palette.css('gold', 3); ctx.fillRect(0, C.HUD_H - 2, C.VIEW_W, 1);
      ctx.fillStyle = '#050407'; ctx.fillRect(0, C.HUD_H - 1, C.VIEW_W, 1);

      // Herzen (je Herz 2 HP)
      const p = game.player;
      if (p) {
        const hearts = Math.ceil(p.maxHp / 2);
        for (let i = 0; i < hearts; i++) {
          const v = p.hp - i * 2;
          const icon = v >= 2 ? 'icon:heart_full' : v === 1 ? 'icon:heart_half' : 'icon:heart_empty';
          SpriteEngine.blit(ctx, SpriteEngine.get(icon), 12 + i * 19, 11);
        }
        PixelFont.draw(ctx, 'LEBEN', 13 + hearts * 19 + 4, 16, { color: Palette.css('bone', 4) });
      }
      // Umgebungskarte mittig, Tastenhinweis links daneben
      const mapCx = C.VIEW_W / 2, mapW = game.room ? Eboria.Game.MapView.drawHud(ctx, game, mapCx, 18) : 0;
      const mapL = mapCx - mapW / 2, mapR = mapCx + mapW / 2;
      PixelFont.draw(ctx, mapW ? 'H: HILFE · M: KARTE' : 'H: HILFE', mapW ? mapL - 12 : C.VIEW_W / 2, 16, { color: Palette.css('stone', 5), align: mapW ? 'right' : 'center' });
      if (game.room) {
        const fit = Eboria.Game.MapView.fit, maxW = C.VIEW_W - 14 - mapR - 12;
        PixelFont.draw(ctx, fit(game.room.name, maxW), C.VIEW_W - 14, 12, { color: Palette.css('bone', 6), align: 'right' });
        PixelFont.draw(ctx, fit(game.worldName || '', maxW), C.VIEW_W - 14, 23, { color: Palette.css('stone', 5), align: 'right' });
      }
    },

    drawHint(ctx, game) {
      const show = game.showHelp || game.hintTimer > 0;
      if (!show) return;
      const L = game.config.keyLabels;
      const lines = [
        `BEWEGEN: ${L.move}`,
        `ANGRIFF: ${L.attack}`,
        `SPRECHEN/LESEN: ${L.talk}`,
        `PAUSE: ${L.pause}   HILFE: ${L.help}`,
        `KARTE: ${L.map}`,
        `KARTE LADEN (.JSON): ${L.loadMap}`,
      ];
      const w = Math.max(250, ...lines.map((l) => PixelFont.measure(l) + 18)), h = lines.length * 11 + 14;
      const x = 10, y = C.VIEW_H - h - 10;
      ctx.globalAlpha = game.showHelp ? 1 : Math.min(1, game.hintTimer);
      panel(ctx, x, y, w, h);
      lines.forEach((l, i) => PixelFont.draw(ctx, l, x + 9, y + 8 + i * 11, { color: Palette.css('bone', 5) }));
      ctx.globalAlpha = 1;
    },

    drawToast(ctx, game) {
      if (!game.toast || game.toast.t <= 0) return;
      const t = game.toast;
      const w = PixelFont.measure(t.text) + 20;
      const x = Math.round((C.VIEW_W - w) / 2), y = C.HUD_H + 10;
      ctx.globalAlpha = Math.min(1, t.t * 2);
      panel(ctx, x, y, w, 19);
      PixelFont.draw(ctx, t.text, C.VIEW_W / 2, y + 6, { color: t.color || Palette.css('gold', 6), align: 'center' });
      ctx.globalAlpha = 1;
    },

    /** Textbox unten: Name des Sprechers/Schilds, umbrochener Text, Blätter-Hinweis. */
    drawDialog(ctx, game) {
      const d = game.dialog;
      if (!d) return;
      const per = Eboria.Game.DIALOG_LINES || 3;
      const x = 16, w = C.VIEW_W - 32, h = 30 + per * 11 + 4, y = C.VIEW_H - h - 8;
      panel(ctx, x, y, w, h);
      PixelFont.draw(ctx, d.name, x + 12, y + 8, { color: Palette.css('gold', 6) });
      const lines = d.lines.slice(d.page * per, d.page * per + per);
      lines.forEach((l, i) => PixelFont.draw(ctx, l, x + 12, y + 22 + i * 11, { color: Palette.css('bone', 6) }));
      const more = (d.page + 1) * per < d.lines.length;
      const blink = Math.floor(game.time * 2.5) % 2 === 0;
      PixelFont.draw(ctx, more ? (blink ? 'WEITER ↓' : 'WEITER') : 'SCHLIESSEN', x + w - 12, y + h - 12, { color: Palette.css('stone', 5), align: 'right' });
    },

    drawCenter(ctx, title, sub, color, tint) {
      ctx.fillStyle = tint || 'rgba(4,3,8,0.7)';
      ctx.fillRect(0, C.HUD_H, C.VIEW_W, C.FIELD_H);
      PixelFont.draw(ctx, title, C.VIEW_W / 2, C.VIEW_H / 2 - 18, { scale: 3, color: color || Palette.css('bone', 6), align: 'center' });
      if (sub) PixelFont.draw(ctx, sub, C.VIEW_W / 2, C.VIEW_H / 2 + 14, { color: Palette.css('bone', 4), align: 'center' });
    },

    drawError(ctx, game) {
      ctx.fillStyle = '#0a0709';
      ctx.fillRect(0, C.HUD_H, C.VIEW_W, C.FIELD_H);
      PixelFont.draw(ctx, 'KARTE KONNTE NICHT GELADEN WERDEN', C.VIEW_W / 2, C.HUD_H + 22, { scale: 2, color: Palette.css('blood', 6), align: 'center' });
      let y = C.HUD_H + 56;
      for (const msg of (game.errors || []).slice(0, 8)) {
        for (const line of PixelFont.wrap('· ' + msg, C.VIEW_W - 80, 1)) {
          PixelFont.draw(ctx, line, 40, y, { color: Palette.css('bone', 5) });
          y += 11;
        }
      }
      PixelFont.draw(ctx, 'ENTER: BEISPIELWELT LADEN    L: ANDERE KARTE (.JSON) WÄHLEN', C.VIEW_W / 2, C.VIEW_H - 30, { color: Palette.css('gold', 5), align: 'center' });
    },

    draw(ctx, game) {
      HUD.drawBar(ctx, game);
      if (game.state === 'error') { HUD.drawError(ctx, game); return; }
      if (game.state === 'boot') { HUD.drawCenter(ctx, 'EBORIA', 'LADE …'); return; }
      if (game.state === 'map') { Eboria.Game.MapView.drawOverlay(ctx, game); return; }
      HUD.drawToast(ctx, game);
      if (game.state === 'dialog') { HUD.drawDialog(ctx, game); return; }
      if (game.state === 'pause') HUD.drawCenter(ctx, 'PAUSE', 'ESC / P: WEITER');
      if (game.state === 'dead') HUD.drawCenter(ctx, 'DU BIST GEFALLEN', game.deadTimer > 0.8 ? 'ENTER: NEUSTART AM STARTPUNKT' : '', Palette.css('blood', 6), 'rgba(30,2,6,0.62)');
      HUD.drawHint(ctx, game);
    },
  };

  Eboria.Game.HUD = HUD;
})();

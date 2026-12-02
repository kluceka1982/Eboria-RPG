/*
 * Renderer des Spiels. Zeichenreihenfolge pro Frame:
 *  Boden-Layer → Schatten + Figuren/Objekte (nach Y sortiert) → Schwerthieb →
 *  Partikel → Überhänge (Baumkronen) → Licht/Dunkelheit → leuchtende Partikel → HUD
 * Alles in interner Auflösung 640×360; die Skalierung übernimmt CSS (pixelated).
 * Große Räume werden über die Kamera (game.cam) als Ausschnitt gezeichnet.
 */
(function () {
  'use strict';

  const { C, SpriteEngine, Sprites, Lighting } = Eboria.Shared;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      canvas.width = C.VIEW_W;
      canvas.height = C.VIEW_H;
      this.ctx = canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.light = new Lighting.LightLayer(C.FIELD_W, C.FIELD_H, 2);
    }

    drawShadow(ctx, x, y, w, ox, oy) {
      const s = Sprites.shadow(w);
      ctx.drawImage(s, Math.round(x - s.width / 2) + ox, Math.round(y - s.height / 2 - 1) + oy);
    }

    drawActorSprite(ctx, actor, anim, frame, ox, oy, opts) {
      const fr = SpriteEngine.actorFrame(actor.sheet, anim, actor.facing, frame);
      if (!fr) return;
      const dx = Math.round(actor.x - fr.ox) + ox, dy = Math.round(actor.y - fr.oy) + oy;
      if (opts && opts.alpha != null) ctx.globalAlpha = opts.alpha;
      ctx.drawImage(fr.canvas, dx, dy);
      ctx.globalAlpha = 1;
      if (actor.flash > 0) {
        ctx.globalAlpha = 0.85;
        ctx.drawImage(SpriteEngine.silhouette(fr.canvas, '#fff4e0'), dx, dy);
        ctx.globalAlpha = 1;
      }
    }

    playerAnim(p) {
      if (p.attack) return ['attack', { startup: 0, active: 1, recovery: 2 }[p.attack.phase]];
      if (p.knockT > 0) return ['hurt', 0];
      if (p.moving) return ['walk', Math.floor(p.animT * 8)];
      return ['idle', Math.floor(p.animT * 1.6)];
    }

    /** Ausschnitt einer Raum-Ebene an der Kamera zeichnen. */
    drawLayer(ctx, layer, cam, sx, sy) {
      const x0 = Math.max(0, cam.x), y0 = Math.max(0, cam.y);
      const w = Math.min(layer.width - x0, C.FIELD_W - (x0 - cam.x));
      const h = Math.min(layer.height - y0, C.FIELD_H - (y0 - cam.y));
      if (w <= 0 || h <= 0) return;
      ctx.drawImage(layer, x0, y0, w, h, x0 - cam.x + sx, y0 - cam.y + C.HUD_H + sy, w, h);
    }

    render(game) {
      const ctx = this.ctx;
      ctx.fillStyle = '#050407';
      ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
      if (!game.room || !game.layers) { Eboria.Game.HUD.draw(ctx, game); return; }

      // Screen-Shake (ganzzahlig, damit Pixel scharf bleiben)
      let sx = 0, sy = 0;
      if (game.shake > 0) {
        const m = Math.ceil(game.shake);
        sx = Math.round((Math.random() * 2 - 1) * m);
        sy = Math.round((Math.random() * 2 - 1) * m);
      }
      const cam = game.cam;
      const ox = sx - cam.x, oy = C.HUD_H + sy - cam.y; // Raum-Pixel → Bildschirm

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, C.HUD_H, C.FIELD_W, C.FIELD_H);
      ctx.clip();
      this.drawLayer(ctx, game.layers.ground, cam, sx, sy);

      // Y-sortierte Zeichenliste (nur, was im Bild ist)
      const vx0 = cam.x - 64, vx1 = cam.x + C.FIELD_W + 64, vy0 = cam.y - 16, vy1 = cam.y + C.FIELD_H + 80;
      const visible = (a) => a.x > vx0 && a.x < vx1 && a.y > vy0 && a.y < vy1;
      const list = [];
      for (const o of game.objects) if (visible(o)) list.push({ y: o.y, kind: 'obj', ref: o });
      for (const e of game.enemies) if (visible(e)) list.push({ y: e.y, kind: 'enemy', ref: e });
      for (const n of game.npcs) if (visible(n)) list.push({ y: n.y, kind: 'npc', ref: n });
      if (!game.player.dead) list.push({ y: game.player.y, kind: 'player', ref: game.player });
      list.sort((a, b) => a.y - b.y);

      for (const it of list) {
        if (it.kind === 'obj') {
          const o = it.ref;
          if (!o.sheet) continue;
          const anim = o.sheet.has('idle') ? 'idle' : o.opened ? 'open' : 'closed';
          const c = o.sheet.frame(anim, Math.floor(o.animT * 7));
          const bob = o.type.bob ? Math.round(Math.sin(o.animT * 3) * 1.5) - 1 : 0;
          if (o.type.bob) this.drawShadow(ctx, o.x, o.y, 12, ox, oy);
          if (c) ctx.drawImage(c, Math.round(o.x - o.sheet.ox) + ox, Math.round(o.y - o.sheet.oy) + oy + bob);
        } else if (it.kind === 'enemy') {
          const e = it.ref;
          this.drawShadow(ctx, e.x, e.y, e.type.shadow || 24, ox, oy);
          // Kreaturen haben 'move', Rig-Figuren 'walk_*'
          const anim = e.knockT > 0 ? 'hurt' : (e.sheet && e.sheet.has('move') ? 'move' : 'walk');
          const fps = e.type.sprite && e.type.sprite.body === 'wisp' ? 6 : 9;
          this.drawActorSprite(ctx, e, anim, Math.floor(e.animT * fps), ox, oy);
        } else if (it.kind === 'npc') {
          const n = it.ref;
          this.drawShadow(ctx, n.x, n.y, n.type.shadow || 22, ox, oy);
          const anim = n.moving ? 'walk' : 'idle';
          this.drawActorSprite(ctx, n, anim, Math.floor(n.animT * (n.moving ? 7 : 1.4)), ox, oy);
        } else {
          const p = it.ref;
          this.drawShadow(ctx, p.x, p.y, 22, ox, oy);
          const [anim, frame] = this.playerAnim(p);
          // Blinken während Unverwundbarkeit
          const blink = p.invuln > 0 && p.knockT <= 0 && Math.floor(p.invuln * 16) % 2 === 0;
          this.drawActorSprite(ctx, p, anim, frame, ox, oy, blink ? { alpha: 0.35 } : null);
          if (p.attack && p.attack.phase !== 'startup') {
            const frames = SpriteEngine.get('fx:slash_' + p.facing);
            const fi = p.attack.phase === 'active' ? (p.attack.t - p.attack.def.startup < p.attack.def.active / 2 ? 0 : 1) : 2;
            const off = { left: [-8, 0], right: [8, 0], up: [0, -6], down: [0, 6] }[p.facing];
            if (frames) {
              ctx.globalCompositeOperation = 'lighter';
              ctx.drawImage(frames[fi], Math.round(p.x - 36 + off[0]) + ox, Math.round(p.y - 18 - 36 + off[1]) + oy);
              ctx.globalCompositeOperation = 'source-over';
            }
          }
        }
      }

      game.particles.draw(ctx, ox, oy, false);
      this.drawLayer(ctx, game.layers.over, cam, sx, sy);

      // Licht: Lichtkarte ist bildschirmgroß → Lichter in Bildschirm-Koordinaten
      const lights = [];
      for (const L of game.collectLights()) {
        const x = L.x - cam.x, y = L.y - cam.y, r = L.radius || 0;
        if (x + r < 0 || y + r < 0 || x - r > C.FIELD_W || y - r > C.FIELD_H) continue;
        lights.push(Object.assign({}, L, { x, y }));
      }
      this.light.render(game.room.ambient, lights, game.time);
      this.light.draw(ctx, sx, C.HUD_H + sy);
      game.particles.draw(ctx, ox, oy, true);

      if (game.config.debug) this.drawDebug(ctx, game, ox, oy);
      ctx.restore();

      Eboria.Game.HUD.draw(ctx, game);
    }

    drawDebug(ctx, game, ox, oy) {
      const r = (b, c) => { ctx.strokeStyle = c; ctx.strokeRect(Math.round(b.x) + ox + 0.5, Math.round(b.y) + oy + 0.5, Math.round(b.w) - 1, Math.round(b.h) - 1); };
      r(game.player.box(), '#0f0');
      r(game.player.hurtBox(), '#060');
      for (const e of game.enemies) { r(e.box(), '#f00'); r(e.hurtBox(), '#800'); }
      for (const n of game.npcs) r(n.box(), '#0ff');
      for (const s of game.solids) r(s, '#ff0');
      if (game.player.attack && game.player.attack.phase === 'active') r(Eboria.Game.Combat.attackBox(game.player), '#0ff');
    }
  }

  Eboria.Game.Renderer = Renderer;
})();

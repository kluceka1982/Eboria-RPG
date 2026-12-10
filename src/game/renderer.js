/*
 * Renderer des Spiels. Zeichenreihenfolge pro Frame:
 *  Boden-Layer → Schatten + Figuren/Objekte (nach Y sortiert) → Schwerthieb →
 *  Partikel → Überhänge (Baumkronen) → Licht/Dunkelheit → leuchtende Partikel → HUD
 * Alles in interner Auflösung 640×360; die Skalierung übernimmt CSS (pixelated).
 * Große Räume werden über die Kamera (game.cam) als Ausschnitt gezeichnet.
 *
 * Dies ist die klassische Canvas-Darstellung: Rückfall, wenn PixiJS nicht
 * verfügbar ist (file://, kein WebGL, ?renderer=canvas). Was zu sehen ist,
 * liefert collectItems(game) – dieselbe Liste nutzt src/game/pixi-renderer.js.
 */
(function () {
  'use strict';

  const { C, SpriteEngine, Sprites, Lighting, RoomRenderer } = Eboria.Shared;
  const LAYER_CACHE_MAX = 6; // große Räume erzeugen große Canvases

  /** Anteil (0–1) innerhalb eines Zyklus der Länge `period` Sekunden. */
  const cyc = (t, period) => ((t / period) % 1 + 1) % 1;

  /** [Animation, Fortschritt 0–1]: Frames werden anteilig gewählt, egal wie viele es sind. */
  function playerAnim(p) {
    if (p.attack) {
      const d = p.attack.def, total = d.startup + d.active + d.recovery;
      return ['attack', Math.min(0.999, p.attack.t / total)];
    }
    if (p.knockT > 0) return ['hurt', cyc(p.animT, 0.24)];
    if (p.moving) return ['walk', cyc(p.animT, 0.5)];
    return ['idle', cyc(p.animT, 2.4)];
  }

  /** Nach Y sortierte Zeichenliste (Format: RoomRenderer), nur was im Bild ist. */
  function collectItems(game) {
    const cam = game.cam;
    const vx0 = cam.x - 64, vx1 = cam.x + C.FIELD_W + 64, vy0 = cam.y - 16, vy1 = cam.y + C.FIELD_H + 80;
    const visible = (a) => a.x > vx0 && a.x < vx1 && a.y > vy0 && a.y < vy1;
    const list = [], out = [];
    for (const o of game.objects) if (visible(o)) list.push({ y: o.y, kind: 'obj', ref: o });
    for (const e of game.enemies) if (visible(e)) list.push({ y: e.y, kind: 'enemy', ref: e });
    for (const n of game.npcs) if (visible(n)) list.push({ y: n.y, kind: 'npc', ref: n });
    if (!game.player.dead) list.push({ y: game.player.y, kind: 'player', ref: game.player });
    list.sort((a, b) => a.y - b.y);

    const shadow = (a, w) => {
      const s = Sprites.shadow(w);
      out.push(RoomRenderer.shadowItem(w, a.x, a.y, a.x - s.width / 2, a.y - s.height / 2 - 1));
    };
    const actor = (a, anim, progress, extra) => {
      const fr = SpriteEngine.actorFrame(a.sheet, anim, a.facing, 0, progress);
      if (fr) out.push(Object.assign({ kind: 'sprite', canvas: fr.canvas, src: fr.src, flip: fr.flip, px: a.x - fr.ox, py: a.y - fr.oy, x: a.x, y: a.y, flash: a.flash > 0, light: !!(a.type && a.type.light), ref: a }, extra));
    };

    for (const { kind, ref: a } of list) {
      if (kind === 'obj') {
        if (!a.sheet) continue;
        const anim = a.sheet.has('idle') ? 'idle' : a.opened ? 'open' : 'closed';
        const c = a.sheet.frame(anim, Math.floor(a.animT * 7));
        if (a.type.bob) shadow(a, 12);
        if (c) out.push({ kind: 'sprite', canvas: c, src: c, flip: false, px: a.x - a.sheet.ox, py: a.y - a.sheet.oy, x: a.x, y: a.y, bob: a.type.bob ? Math.sin(a.animT * 3) * 1.5 : null, light: !!a.type.light, ref: a });
      } else if (kind === 'enemy') {
        shadow(a, a.type.shadow || 24);
        // Kreaturen haben 'move', Rig-Figuren 'walk_*'
        const anim = a.knockT > 0 ? 'hurt' : (a.sheet && a.sheet.has('move') ? 'move' : 'walk');
        // Zyklusdauer: Schweben langsamer als Laufen
        const period = anim === 'hurt' ? 0.24 : a.type.sprite && a.type.sprite.body === 'wisp' ? 0.8 : 0.5;
        actor(a, anim, cyc(a.animT, period), { enemy: true });
      } else if (kind === 'npc') {
        shadow(a, a.type.shadow || 22);
        actor(a, a.moving ? 'walk' : 'idle', cyc(a.animT, a.moving ? 0.6 : 2.8));
      } else {
        shadow(a, 22);
        const [anim, progress] = playerAnim(a);
        // Blinken während Unverwundbarkeit
        const blink = a.invuln > 0 && a.knockT <= 0 && Math.floor(a.invuln * 16) % 2 === 0;
        actor(a, anim, progress, { player: true, alpha: blink ? 0.35 : null });
        if (a.attack && a.attack.phase !== 'startup') {
          const frames = SpriteEngine.get('fx:slash_' + a.facing);
          const fi = a.attack.phase === 'active' ? (a.attack.t - a.attack.def.startup < a.attack.def.active / 2 ? 0 : 1) : 2;
          const off = { left: [-8, 0], right: [8, 0], up: [0, -6], down: [0, 6] }[a.facing];
          if (frames) out.push({ kind: 'slash', canvas: frames[fi], px: a.x - 36 + off[0], py: a.y - 18 - 36 + off[1] });
        }
      }
    }
    return out;
  }

  /** Screen-Shake in ganzen Pixeln (damit Pixel scharf bleiben). */
  function shakeOffset(game) {
    if (!(game.shake > 0)) return [0, 0];
    const m = Math.ceil(game.shake);
    return [Math.round((Math.random() * 2 - 1) * m), Math.round((Math.random() * 2 - 1) * m)];
  }

  /** Lichter im Bild, in Bildschirm-Koordinaten (Spielfeld ohne HUD). */
  function visibleLights(game, cam) {
    const out = [];
    for (const L of game.collectLights()) {
      const x = L.x - cam.x, y = L.y - cam.y, r = L.radius || 0;
      if (x + r < 0 || y + r < 0 || x - r > C.FIELD_W || y - r > C.FIELD_H) continue;
      out.push(Object.assign({}, L, { x, y }));
    }
    return out;
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.label = 'Canvas';
      canvas.width = C.VIEW_W;
      canvas.height = C.VIEW_H;
      this.ctx = canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.light = new Lighting.LightLayer(C.FIELD_W, C.FIELD_H, 2);
      this.layerCache = new Map(); // Raum → Ebenen (LRU)
    }

    /** Die Skalierung übernimmt CSS. */
    resize() {}

    layersFor(room) {
      const cache = this.layerCache;
      let layers = cache.get(room);
      if (layers) { cache.delete(room); cache.set(room, layers); return layers; }
      layers = RoomRenderer.buildLayers(room);
      cache.set(room, layers);
      while (cache.size > LAYER_CACHE_MAX) cache.delete(cache.keys().next().value);
      return layers;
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
      if (!game.room) { Eboria.Game.HUD.draw(ctx, game); return; }

      const [sx, sy] = shakeOffset(game);
      const cam = game.cam, layers = this.layersFor(game.room);
      const ox = sx - cam.x, oy = C.HUD_H + sy - cam.y; // Raum-Pixel → Bildschirm

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, C.HUD_H, C.FIELD_W, C.FIELD_H);
      ctx.clip();
      this.drawLayer(ctx, layers.ground, cam, sx, sy);
      RoomRenderer.drawItems(ctx, collectItems(game), ox, oy);
      game.particles.draw(ctx, ox, oy, false);
      this.drawLayer(ctx, layers.over, cam, sx, sy);

      this.light.render(game.room.ambient, visibleLights(game, cam), game.time);
      this.light.draw(ctx, sx, C.HUD_H + sy);
      game.particles.draw(ctx, ox, oy, true);

      if (game.config.debug) drawDebug(ctx, game, ox, oy);
      ctx.restore();

      Eboria.Game.HUD.draw(ctx, game);
    }
  }

  /** Hitboxen (Config.debug). */
  function drawDebug(ctx, game, ox, oy) {
    const r = (b, c) => { ctx.strokeStyle = c; ctx.strokeRect(Math.round(b.x) + ox + 0.5, Math.round(b.y) + oy + 0.5, Math.round(b.w) - 1, Math.round(b.h) - 1); };
    r(game.player.box(), '#0f0');
    r(game.player.hurtBox(), '#060');
    for (const e of game.enemies) { r(e.box(), '#f00'); r(e.hurtBox(), '#800'); }
    for (const n of game.npcs) r(n.box(), '#0ff');
    for (const s of game.solids) r(s, '#ff0');
    if (game.player.attack && game.player.attack.phase === 'active') r(Eboria.Game.Combat.attackBox(game.player), '#0ff');
  }

  Eboria.Game.Renderer = Renderer;
  Eboria.Game.SceneItems = { collectItems, visibleLights, shakeOffset, drawDebug };
})();

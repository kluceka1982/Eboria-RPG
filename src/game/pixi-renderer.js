/*
 * HD-Renderer des Spiels (PixiJS). Gleiche Schnittstelle wie Renderer (Canvas):
 * render(game) und resize(scale). Übersetzt den Spielzustand in ein Bild für
 * PixiScene und ergänzt reine Darstellungseffekte (Blende beim Raumwechsel,
 * Auflösen besiegter Gegner). Spielregeln werden hier nicht verändert.
 */
(function () {
  'use strict';

  const { C, PixiScene, SpriteEngine, NormalMaps } = Eboria.Shared;
  const { collectItems, visibleLights, shakeOffset, drawDebug } = Eboria.Game.SceneItems;
  const FADE_TIME = 0.28, GHOST_TIME = 0.5, GHOST_STEPS = 8;

  /** Auflösen: Pixel verschwinden von unten nach oben, die Bruchkante glüht. */
  function dissolveFrames(hd, ash) {
    const w = hd.width, h = hd.height;
    const src = NormalMaps.pixels(hd);
    let top = h, bottom = 0;
    for (let i = 3; i < src.length; i += 4) if (src[i]) { const y = Math.floor(i / 4 / w); top = Math.min(top, y); bottom = Math.max(bottom, y); }
    const noise = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const edge = ash ? [255, 150, 50] : [170, 90, 230];
    const make = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const frames = [];
    for (let k = 0; k < GHOST_STEPS; k++) {
      const cut = (k + 0.5) / GHOST_STEPS, dim = 1 - cut * 0.5;
      const body = make(), glow = make();
      const bi = new ImageData(w, h), gi = new ImageData(w, h);
      for (let y = top; y <= bottom; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (!src[i + 3]) continue;
        const v = noise(x >> 1, y >> 1) * 0.45 + noise(x >> 3, y >> 3) * 0.2 + ((y - top) / Math.max(1, bottom - top)) * 0.35;
        if (v < cut) continue;
        bi.data[i] = src[i] * dim; bi.data[i + 1] = src[i + 1] * dim; bi.data[i + 2] = src[i + 2] * dim; bi.data[i + 3] = src[i + 3];
        if (v < cut + 0.1) { gi.data[i] = edge[0]; gi.data[i + 1] = edge[1]; gi.data[i + 2] = edge[2]; gi.data[i + 3] = 220; }
      }
      body.getContext('2d').putImageData(bi, 0, 0);
      glow.getContext('2d').putImageData(gi, 0, 0);
      frames.push({ body, glow });
    }
    return frames;
  }

  class PixiRenderer {
    static async create(canvas, onLost) { return new PixiRenderer(await PixiScene.create(canvas, onLost)); }

    constructor(scene) {
      this.scene = scene;
      this.canvas = scene.canvas;
      this.label = 'HD';
      this.last = new Map();   // Gegner → zuletzt gezeichneter Eintrag
      this.ghosts = [];
      this.room = null;
      this.fadeFrom = -1;
      this.hudTick = 0; this.hudKey = '';
    }

    resize(scale) { this.scene.resize(scale); this.hudKey = ''; }

    /** HUD bei Änderungen sofort, sonst jedes dritte Bild (Blinken, Ausblenden). */
    updateHud(game) {
      const p = game.player, d = game.dialog;
      const key = [game.state, p && p.hp, game.room && game.room.id, game.toast && game.toast.text, d && d.page, d && d.name, game.showHelp, game.config.debug].join('|');
      if (key === this.hudKey && this.hudTick++ % 3 && !game.config.debug) return;
      this.hudKey = key;
      this.scene.drawHud((ctx) => {
        Eboria.Game.HUD.draw(ctx, game);
        if (game.config.debug && game.room) {
          ctx.save();
          ctx.beginPath(); ctx.rect(0, C.HUD_H, C.FIELD_W, C.FIELD_H); ctx.clip();
          drawDebug(ctx, game, -game.cam.x, C.HUD_H - game.cam.y);
          ctx.restore();
        }
      });
    }

    /** Verschwundene, besiegte Gegner zerfallen noch kurz als Geist. */
    updateGhosts(game, items) {
      const now = new Map();
      for (const it of items) if (it.enemy) now.set(it.ref, it);
      for (const [e, it] of this.last) {
        if (!e.dead || now.has(e)) continue;
        this.ghosts.push({ it, start: game.time, frames: dissolveFrames(SpriteEngine.hd(it.src), e.type.deathFx === 'ash') });
      }
      this.last = now;
      this.ghosts = this.ghosts.filter((g) => game.time - g.start < GHOST_TIME && game.time >= g.start);
      for (const g of this.ghosts) {
        const t = (game.time - g.start) / GHOST_TIME, fr = g.frames[Math.max(0, Math.min(GHOST_STEPS - 1, Math.floor(t * GHOST_STEPS)))];
        const ghost = { kind: 'ghost', src: g.it.src, flip: g.it.flip, px: g.it.px, py: g.it.py - t * 3, x: g.it.x, y: g.it.y, hd: fr.body, glow: fr.glow };
        const at = items.findIndex((i) => i.kind === 'sprite' && i.y > ghost.y);
        if (at < 0) items.push(ghost); else items.splice(at, 0, ghost);
      }
    }

    render(game) {
      this.updateHud(game);
      if (!game.room || !game.player) { this.scene.render(null); return; }
      if (this.room !== game.room) {
        this.room = game.room;
        this.fadeFrom = game.time;
        this.last.clear(); this.ghosts = [];
      }
      const items = collectItems(game);
      this.updateGhosts(game, items);
      const cam = game.cameraAt(2); // halbe statt ganze Einheiten: ruhigeres Scrollen
      const fade = Math.max(0, 1 - (game.time - this.fadeFrom) / FADE_TIME);
      this.scene.render({
        room: game.room, cam, shake: shakeOffset(game), items,
        particles: game.particles.list, lights: visibleLights(game, cam),
        ambient: game.room.ambient, fx: game.room.fx, time: game.time, lit: true, fade: fade * fade,
      });
    }
  }

  Eboria.Game.PixiRenderer = PixiRenderer;
})();

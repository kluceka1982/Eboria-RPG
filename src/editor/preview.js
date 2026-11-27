/*
 * Vorschau des gewählten Bildschirms im Spielmaßstab (640×360 inkl. HUD-Leiste),
 * gezeichnet mit demselben RoomRenderer und Lichtsystem wie im Spiel.
 * Läuft mit ~12 fps, damit Flackerlicht und Animationen sichtbar sind.
 */
(function () {
  'use strict';

  const { C, RoomRenderer, Lighting, PixelFont, Palette } = Eboria.Shared;
  const State = Eboria.Editor.State;
  const $ = (id) => document.getElementById(id);

  const Preview = {
    canvas: null, ctx: null, light: null, layers: null, key: null, dirty: true,

    init() {
      this.canvas = $('preview-canvas');
      this.canvas.width = C.VIEW_W; this.canvas.height = C.VIEW_H;
      this.ctx = this.canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.light = new Lighting.LightLayer(C.FIELD_W, C.FIELD_H, 2);

      const scale = $('preview-scale'), light = $('preview-light');
      scale.value = String(State.previewScale);
      light.checked = State.previewLight;
      scale.addEventListener('change', () => { State.previewScale = Number(scale.value); Preview.applyScale(); State.emit('ui'); });
      light.addEventListener('change', () => { State.previewLight = light.checked; State.emit('ui'); });
      this.applyScale();

      State.on((reason) => {
        if (['tiles', 'world', 'room-select'].includes(reason)) this.key = null;
        if (reason !== 'saved') Preview.render(true);
      });
      setInterval(() => Preview.render(), 80); // Animation (Flackerlicht) nur bei sichtbarem Tab
      Preview.render();
    },

    applyScale() {
      const s = State.previewScale;
      this.canvas.style.width = C.VIEW_W * s + 'px';
      this.canvas.style.height = C.VIEW_H * s + 'px';
    },

    render(force) {
      if (!State.world || (document.hidden && !force)) return;
      const ctx = this.ctx, room = State.room();
      if (this.key !== room.id || !this.layers) { this.layers = RoomRenderer.buildLayers(room); this.key = room.id; }
      const t = performance.now() / 1000;

      // vereinfachte HUD-Leiste
      ctx.fillStyle = '#14111b';
      ctx.fillRect(0, 0, C.VIEW_W, C.HUD_H);
      ctx.fillStyle = Palette.css('gold', 3);
      ctx.fillRect(0, C.HUD_H - 2, C.VIEW_W, 1);
      PixelFont.draw(ctx, 'VORSCHAU', 14, 16, { color: Palette.css('stone', 5) });
      PixelFont.draw(ctx, room.name, C.VIEW_W - 14, 16, { color: Palette.css('bone', 6), align: 'right' });

      const s = State.world.start;
      const start = s.room === room.id ? s : null;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, C.HUD_H, C.FIELD_W, C.FIELD_H); ctx.clip();
      RoomRenderer.drawStatic(ctx, room, this.layers, 0, C.HUD_H, { start, time: t });
      if (State.previewLight) {
        const lights = this.layers.lights.concat(RoomRenderer.entityLights(room));
        if (start) {
          const a = RoomRenderer.anchor(start.x, start.y);
          // Laterne des Spielers (gleiche Werte wie Config.player.lantern im Spiel)
          lights.push({ radius: 96, color: [255, 214, 160], intensity: 0.75, glow: 0.12, x: a.x, y: a.y - 16 });
        }
        this.light.render(room.ambient, lights, t);
        this.light.draw(ctx, 0, C.HUD_H);
      }
      ctx.restore();
    },
  };

  Eboria.Editor.Preview = Preview;
})();

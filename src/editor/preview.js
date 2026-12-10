/*
 * Vorschau im Spielmaßstab (640×360 inkl. HUD-Leiste). Bei großen Räumen zeigt
 * sie den Ausschnitt um das zuletzt überfahrene Tile (State.previewCam, wie die
 * Spielkamera). Läuft mit ~12 fps, damit Flackerlicht und Animationen sichtbar sind.
 *
 * Zwei Wege, gleicher Inhalt:
 *  - HD (PixiScene, wie im Spiel), wenn PixiJS und WebGL verfügbar sind
 *  - Canvas (RoomRenderer + Lichtsystem): Rückfall bei file://, ohne WebGL oder
 *    sobald HD einen Fehler meldet. Das Raster des Editors ist davon unabhängig.
 */
(function () {
  'use strict';

  const { C, RoomRenderer, Lighting, PixelFont, Palette } = Eboria.Shared;
  const State = Eboria.Editor.State;
  const $ = (id) => document.getElementById(id);

  /** Laterne des Spielers (gleiche Werte wie Config.player.lantern im Spiel). */
  const LANTERN = { radius: 96, color: [255, 214, 160], intensity: 0.75, glow: 0.12 };

  /** Vereinfachte HUD-Leiste (beide Wege). */
  function drawBar(ctx, room) {
    ctx.fillStyle = '#14111b';
    ctx.fillRect(0, 0, C.VIEW_W, C.HUD_H);
    ctx.fillStyle = Palette.css('gold', 3);
    ctx.fillRect(0, C.HUD_H - 2, C.VIEW_W, 1);
    PixelFont.draw(ctx, 'VORSCHAU', 14, 16, { color: Palette.css('stone', 5) });
    PixelFont.draw(ctx, room.name, C.VIEW_W - 14, 16, { color: Palette.css('bone', 6), align: 'right' });
  }

  /** Lichter des Raums in Bildschirm-Koordinaten (Spielfeld), weit entfernte weggelassen. */
  function viewLights(room, start, layersLights, cam) {
    const lights = layersLights.concat(RoomRenderer.entityLights(room));
    if (start) {
      const a = RoomRenderer.anchor(start.x, start.y);
      lights.push(Object.assign({ x: a.x, y: a.y - 16, ground: a.y }, LANTERN));
    }
    return lights
      .map((l) => Object.assign({}, l, { x: l.x - cam.x, y: l.y - cam.y }))
      .filter((l) => l.x > -l.radius && l.y > -l.radius && l.x < C.FIELD_W + l.radius && l.y < C.FIELD_H + l.radius);
  }

  const Preview = {
    canvas: null, ctx: null, light: null, layers: null, key: null,
    hd: null, hdCanvas: null, hdLights: null, pending: 0,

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
        if (['tiles', 'world', 'room-select', 'room-size'].includes(reason)) {
          this.key = null;
          if (this.hd) this.hd.invalidate();
        }
        if (reason !== 'saved') Preview.render(true);
      });
      setInterval(() => Preview.render(), 80); // Animation (Flackerlicht) nur bei sichtbarem Tab
      Preview.render();
      this.startHd();
    },

    /** HD-Vorschau versuchen; bleibt still beim Canvas-Weg, wenn es nicht geht. */
    async startHd() {
      const { PixiScene } = Eboria.Shared;
      const reason = PixiScene && PixiScene.unavailable();
      if (!PixiScene || reason) { this.setMode(null, reason || 'PixiScene fehlt'); return; }
      const cv = document.createElement('canvas');
      cv.id = 'preview-hd';
      cv.hidden = true;
      this.canvas.after(cv);
      try {
        this.hd = await PixiScene.create(cv, () => Preview.disableHd('Grafikkontext verloren'));
        this.hdCanvas = cv;
        this.applyScale();
        this.setMode('HD');
        Preview.render(true);
      } catch (e) {
        cv.remove();
        this.disableHd(e && e.message);
      }
    },

    /** Zurück zum Canvas-Weg (dauerhaft für diese Sitzung). */
    disableHd(reason) {
      console.warn('[Vorschau] HD aus:', reason);
      if (this.pending) cancelAnimationFrame(this.pending);
      this.pending = 0;
      if (this.hd) { try { this.hd.destroy(); } catch (e) { /* egal */ } }
      this.hd = null;
      if (this.hdCanvas) { this.hdCanvas.remove(); this.hdCanvas = null; }
      this.canvas.hidden = false;
      this.setMode(null, reason);
      Preview.render(true);
    },

    setMode(mode, reason) {
      if (this.hdCanvas) this.hdCanvas.hidden = mode !== 'HD';
      this.canvas.hidden = mode === 'HD';
      const tag = $('preview-mode');
      if (tag) {
        tag.textContent = mode === 'HD' ? 'HD' : 'Klassisch';
        tag.title = mode === 'HD' ? 'Wie im Spiel (PixiJS)' : 'HD nicht aktiv: ' + (reason || 'unbekannt');
      }
    },

    applyScale() {
      const s = State.previewScale;
      for (const cv of [this.canvas, this.hdCanvas]) {
        if (!cv) continue;
        cv.style.width = C.VIEW_W * s + 'px';
        cv.style.height = C.VIEW_H * s + 'px';
      }
      if (this.hd) this.hd.resize(s * (window.devicePixelRatio || 1));
    },

    render(force) {
      if (!State.world || (document.hidden && !force)) return;
      if (this.hd) {
        // höchstens ein Bild pro Animationsframe (z. B. bei langen Pinselstrichen)
        if (!this.pending) this.pending = requestAnimationFrame(() => { this.pending = 0; this.renderHd(); });
        return;
      }
      this.renderCanvas();
    },

    renderHd() {
      if (!this.hd || !State.world) return;
      try {
        const room = State.room(), cam = State.previewCam();
        const t = performance.now() / 1000;
        const s = State.world.start, start = s.room === room.id ? s : null;
        if (!this.hdLights || this.hdLights.room !== room || this.key === null) this.hdLights = { room, list: RoomRenderer.tileLights(room) };
        this.key = this.key || 'hd';
        this.hd.drawHud((ctx) => drawBar(ctx, room));
        this.hd.render({
          room, cam, shake: [0, 0], items: RoomRenderer.staticItems(room, { start, time: t }), particles: [],
          lights: viewLights(room, start, this.hdLights.list, cam),
          ambient: room.ambient, fx: room.fx, time: t, lit: State.previewLight, fade: 0,
        });
      } catch (e) {
        this.disableHd(e && e.message);
      }
    },

    renderCanvas() {
      const ctx = this.ctx, room = State.room();
      const key = room.id + ':' + room.width + 'x' + room.height;
      if (this.key !== key || !this.layers) { this.layers = RoomRenderer.buildLayers(room); this.key = key; }
      const cam = State.previewCam();
      const t = performance.now() / 1000;

      drawBar(ctx, room);
      const s = State.world.start;
      const start = s.room === room.id ? s : null;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, C.HUD_H, C.FIELD_W, C.FIELD_H); ctx.clip();
      ctx.fillStyle = '#050407';
      ctx.fillRect(0, C.HUD_H, C.FIELD_W, C.FIELD_H);
      RoomRenderer.drawStatic(ctx, room, this.layers, -cam.x, C.HUD_H - cam.y, { start, time: t });
      if (State.previewLight) {
        this.light.render(room.ambient, viewLights(room, start, this.layers.lights, cam), t);
        this.light.draw(ctx, 0, C.HUD_H);
      }
      ctx.restore();
    },
  };

  Eboria.Editor.Preview = Preview;
})();

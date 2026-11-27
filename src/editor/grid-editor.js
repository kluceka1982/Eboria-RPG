/*
 * Raster-Canvas des Editors: zeigt den gewählten Raum mit Gitter,
 * Kollisions-Overlay, Entities und farbigen Randbalken für die Ausgänge.
 * Mausbedienung wird an tools.js weitergereicht.
 */
(function () {
  'use strict';

  const { C, Tileset, RoomRenderer, MapSchema } = Eboria.Shared;
  const State = Eboria.Editor.State;
  const Tools = Eboria.Editor.Tools;
  const $ = (id) => document.getElementById(id);
  const T = C.TILE;
  const M = 18; // Rand (in 1×-Pixeln) für die Ausgangs-Balken

  const STATUS = {
    ok:      { color: '#4caf63', label: (t) => '→ ' + t },
    none:    { color: '#3a3441', label: () => 'kein Ausgang' },
    missing: { color: '#e0a040', label: () => '⚠ begehbar, aber kein Ausgang' },
    oneway:  { color: '#e0a040', label: (t) => '⚠ einseitig → ' + t },
    blocked: { color: '#e0a040', label: (t) => '⚠ blockiert → ' + t },
    self:    { color: '#e0a040', label: () => '⚠ führt in sich selbst' },
    invalid: { color: '#e04848', label: (t) => '✖ Raum fehlt: ' + t },
  };

  const GridEditor = {
    canvas: null, ctx: null, scene: null, sctx: null,
    layers: null, layersKey: null,
    hover: null, pointerDown: false,

    init() {
      this.canvas = $('grid-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.scene = document.createElement('canvas');
      this.scene.width = C.FIELD_W; this.scene.height = C.FIELD_H;
      this.sctx = this.scene.getContext('2d');
      this.sctx.imageSmoothingEnabled = false;

      const cv = this.canvas;
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      cv.addEventListener('pointerdown', (e) => {
        cv.setPointerCapture(e.pointerId);
        this.pointerDown = true;
        const [tx, ty] = this.toTile(e);
        Tools.handle('down', tx, ty, e);
      });
      cv.addEventListener('pointermove', (e) => {
        const [tx, ty] = this.toTile(e);
        const changed = !this.hover || this.hover[0] !== tx || this.hover[1] !== ty;
        this.hover = [tx, ty];
        if (this.pointerDown && changed) Tools.handle('drag', tx, ty, e);
        if (changed) { this.render(); this.updateInfo(); }
      });
      const end = (e) => {
        if (!this.pointerDown) return;
        this.pointerDown = false;
        const [tx, ty] = this.toTile(e);
        Tools.handle('up', tx, ty, e);
      };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
      cv.addEventListener('pointerleave', () => { this.hover = null; this.render(); this.updateInfo(); });

      State.on((reason) => {
        if (['tiles', 'world', 'room-select'].includes(reason)) this.layersKey = null;
        if (reason === 'ui') this.resize();
        if (reason !== 'saved') { this.render(); this.updateInfo(); }
      });
      this.resize();
    },

    resize() {
      const z = State.zoom;
      const w = (C.FIELD_W + 2 * M) * z, h = (C.FIELD_H + 2 * M) * z;
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w; this.canvas.height = h;
        this.ctx.imageSmoothingEnabled = false;
      }
    },

    toTile(e) {
      const r = this.canvas.getBoundingClientRect();
      const z = State.zoom;
      const px = ((e.clientX - r.left) * (this.canvas.width / r.width)) / z - M;
      const py = ((e.clientY - r.top) * (this.canvas.height / r.height)) / z - M;
      return [Math.floor(px / T), Math.floor(py / T)];
    },

    getLayers() {
      const room = State.room();
      if (!this.layers || this.layersKey !== room.id) {
        this.layers = RoomRenderer.buildLayers(room);
        this.layersKey = room.id;
      }
      return this.layers;
    },

    render() {
      if (!this.ctx || !State.world) return;
      this.resize();
      const ctx = this.ctx, z = State.zoom, room = State.room();
      const layers = this.getLayers();
      ctx.fillStyle = '#0c0b10';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      // Szene in 1× zeichnen, dann ohne Glättung hochskalieren
      this.sctx.clearRect(0, 0, C.FIELD_W, C.FIELD_H);
      const s = State.world.start;
      RoomRenderer.drawStatic(this.sctx, room, layers, 0, 0, { start: s.room === room.id ? s : null });
      ctx.drawImage(this.scene, M * z, M * z, C.FIELD_W * z, C.FIELD_H * z);

      const X = (tx) => (M + tx * T) * z, Y = (ty) => (M + ty * T) * z, S = T * z;

      if (State.showCollision) {
        for (let y = 0; y < C.ROOM_H; y++) for (let x = 0; x < C.ROOM_W; x++) {
          const solid = Tileset.isSolid(room.tiles[y][x]);
          ctx.fillStyle = solid ? 'rgba(230,50,50,0.38)' : 'rgba(80,220,120,0.10)';
          ctx.fillRect(X(x), Y(y), S, S);
        }
      }
      if (State.showGrid) {
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        for (let x = 0; x <= C.ROOM_W; x++) ctx.fillRect(X(x), Y(0), 1, C.FIELD_H * z);
        for (let y = 0; y <= C.ROOM_H; y++) ctx.fillRect(X(0), Y(y), C.FIELD_W * z, 1);
      }

      // Hover-Vorschau
      if (this.hover) {
        const [hx, hy] = this.hover;
        if (hx >= 0 && hy >= 0 && hx < C.ROOM_W && hy < C.ROOM_H) {
          if (State.tool === 'brush' || State.tool === 'fill') {
            const th = Tileset.thumbnail(State.tileId);
            if (th) { ctx.globalAlpha = 0.6; ctx.drawImage(th, X(hx), Y(hy), S, S); ctx.globalAlpha = 1; }
          }
          ctx.strokeStyle = '#ffe6a0';
          ctx.lineWidth = 1;
          ctx.strokeRect(X(hx) + 0.5, Y(hy) + 0.5, S - 1, S - 1);
        }
      }

      // Auswahl
      const sel = State.selected ? Tools.getEntity(State.selected) : null;
      if (sel && (State.selected !== 'start' || s.room === room.id)) {
        ctx.strokeStyle = '#5fd3ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(X(sel.x) + 1, Y(sel.y) + 1, S - 2, S - 2);
        ctx.lineWidth = 1;
      }

      this.drawEdges(ctx, room, z);
    },

    /** Randbalken: Status je Ausgang + hellere Abschnitte an begehbaren Randfeldern. */
    drawEdges(ctx, room, z) {
      const analysis = MapSchema.analyzeConnections(State.world).rooms[room.id];
      const bw = (M - 6) * z;
      ctx.font = `${10 * z}px system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      for (const d of C.DIRS) {
        const a = analysis[d];
        const st = STATUS[a.status] || STATUS.none;
        const target = a.target ? (State.roomById(a.target) ? State.roomById(a.target).name : a.target) : '';
        let rect;
        if (d === 'north') rect = [M * z, 3 * z, C.FIELD_W * z, bw];
        if (d === 'south') rect = [M * z, (M + C.FIELD_H + 3) * z, C.FIELD_W * z, bw];
        if (d === 'west') rect = [3 * z, M * z, bw, C.FIELD_H * z];
        if (d === 'east') rect = [(M + C.FIELD_W + 3) * z, M * z, bw, C.FIELD_H * z];
        ctx.fillStyle = st.color;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(...rect);
        // begehbare Randfelder hervorheben
        ctx.globalAlpha = 0.9;
        for (const [x, y] of MapSchema.edgeCells(d)) {
          if (Tileset.isSolid(room.tiles[y][x])) continue;
          if (d === 'north' || d === 'south') ctx.fillRect((M + x * T + 2) * z, rect[1], (T - 4) * z, bw);
          else ctx.fillRect(rect[0], (M + y * T + 2) * z, bw, (T - 4) * z);
        }
        ctx.globalAlpha = 1;
        // Beschriftung
        const text = `${C.DIR_LABEL[d]}: ${st.label(target)}`;
        ctx.fillStyle = '#f4ecdc';
        ctx.save();
        if (d === 'north' || d === 'south') {
          ctx.textAlign = 'center';
          ctx.fillText(text, rect[0] + rect[2] / 2, rect[1] + bw / 2 + z);
        } else {
          ctx.translate(rect[0] + bw / 2 + z, rect[1] + rect[3] / 2);
          ctx.rotate(d === 'west' ? -Math.PI / 2 : Math.PI / 2);
          ctx.textAlign = 'center';
          ctx.fillText(text, 0, 0);
        }
        ctx.restore();
      }
    },

    updateInfo() {
      const el = $('cursor-info');
      if (!el) return;
      const parts = [];
      const room = State.room();
      if (this.hover) {
        const [x, y] = this.hover;
        if (x >= 0 && y >= 0 && x < C.ROOM_W && y < C.ROOM_H) {
          const d = Tileset.def(room.tiles[y][x]);
          parts.push(`Feld ${x},${y} · ${d ? d.name : '?'} (${d && d.solid ? 'blockierend' : 'begehbar'})`);
        }
      }
      if (State.selected) {
        const e = Tools.getEntity(State.selected);
        if (State.selected === 'start') parts.push(`Ausgewählt: Spielerstart (${e.x},${e.y})`);
        else if (e) {
          const t = (e.kind === 'enemy' ? Eboria.Data.entityTypes.enemies : Eboria.Data.entityTypes.objects)[e.type];
          parts.push(`Ausgewählt: ${t ? t.name : e.type} (${e.x},${e.y}) – Entf löscht`);
        }
      }
      el.textContent = parts.join('   ·   ') || 'Maus über das Raster bewegen …';
    },
  };

  Eboria.Editor.GridEditor = GridEditor;
})();

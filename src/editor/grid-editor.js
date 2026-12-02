/*
 * Raster-Canvas des Editors: zeigt den gewählten Raum (beliebige Größe) mit
 * Gitter, Kollisions-Overlay, Entities, farbigen Randbalken für die Ausgänge
 * und – bei Räumen größer als ein Bildschirm – dem Ausschnitt der Vorschau.
 * Mausbedienung wird an tools.js weitergereicht.
 */
(function () {
  'use strict';

  const { C, Tileset, RoomRenderer, MapSchema } = Eboria.Shared;
  const State = Eboria.Editor.State;
  const Tools = Eboria.Editor.Tools;
  const $ = (id) => document.getElementById(id);
  const T = C.TILE;
  const M = 18; // Rand in Bildschirmpixeln für die Ausgangs-Balken (unabhängig vom Zoom)

  const STATUS = {
    ok:      { color: '#4caf63', label: (t) => '→ ' + t },
    none:    { color: '#3a3441', label: () => 'kein Ausgang' },
    missing: { color: '#e0a040', label: () => '⚠ begehbar, aber kein Ausgang' },
    oneway:  { color: '#e0a040', label: (t) => '⚠ einseitig → ' + t },
    blocked: { color: '#e0a040', label: (t) => '⚠ blockiert → ' + t },
    self:    { color: '#e0a040', label: () => '⚠ führt in sich selbst' },
    invalid: { color: '#e04848', label: (t) => '✖ Raum fehlt: ' + t },
  };

  function typeDef(e) {
    const types = Eboria.Data.entityTypes || {};
    const table = e.kind === 'enemy' ? types.enemies : e.kind === 'npc' ? types.npcs : types.objects;
    return (table || {})[e.type] || null;
  }

  const GridEditor = {
    canvas: null, ctx: null, scene: null, sctx: null,
    layers: null, layersKey: null,
    hover: null, pointerDown: false,

    init() {
      this.canvas = $('grid-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.scene = document.createElement('canvas');
      this.sctx = this.scene.getContext('2d');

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
        if (MapSchema.inRoom(State.room(), tx, ty)) State.focus = [tx, ty];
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
        if (['tiles', 'world', 'room-select', 'room-size'].includes(reason)) this.layersKey = null;
        if (reason !== 'saved') { this.render(); this.updateInfo(); }
      });
      this.render();
    },

    /** Raumgröße in Pixeln (1×). */
    roomPx() {
      const r = State.room();
      return { w: r.width * T, h: r.height * T };
    },

    resize() {
      const z = State.zoom, px = this.roomPx();
      const w = Math.round(px.w * z) + 2 * M, h = Math.round(px.h * z) + 2 * M;
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w; this.canvas.height = h;
      }
      if (this.scene.width !== px.w || this.scene.height !== px.h) {
        this.scene.width = px.w; this.scene.height = px.h;
        this.sctx.imageSmoothingEnabled = false;
      }
      // Verkleinert (0,5×) wird geglättet, sonst bleiben die Pixel scharf
      this.ctx.imageSmoothingEnabled = z < 1;
    },

    toTile(e) {
      const r = this.canvas.getBoundingClientRect();
      const s = T * State.zoom;
      const px = (e.clientX - r.left) * (this.canvas.width / r.width) - M;
      const py = (e.clientY - r.top) * (this.canvas.height / r.height) - M;
      return [Math.floor(px / s), Math.floor(py / s)];
    },

    getLayers() {
      const room = State.room();
      const key = room.id + ':' + room.width + 'x' + room.height;
      if (!this.layers || this.layersKey !== key) {
        this.layers = RoomRenderer.buildLayers(room);
        this.layersKey = key;
      }
      return this.layers;
    },

    render() {
      if (!this.ctx || !State.world) return;
      this.resize();
      const ctx = this.ctx, z = State.zoom, room = State.room();
      const px = this.roomPx(), W = px.w * z, H = px.h * z;
      const layers = this.getLayers();
      ctx.fillStyle = '#0c0b10';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      // Szene in 1× zeichnen, dann skaliert übertragen
      this.sctx.clearRect(0, 0, px.w, px.h);
      const s = State.world.start;
      RoomRenderer.drawStatic(this.sctx, room, layers, 0, 0, { start: s.room === room.id ? s : null });
      ctx.drawImage(this.scene, M, M, W, H);
      ctx.imageSmoothingEnabled = false;

      const S = T * z;
      const X = (tx) => M + tx * S, Y = (ty) => M + ty * S;

      if (State.showCollision) {
        for (let y = 0; y < room.height; y++) for (let x = 0; x < room.width; x++) {
          const solid = Tileset.isSolid(room.tiles[y][x]);
          ctx.fillStyle = solid ? 'rgba(230,50,50,0.38)' : 'rgba(80,220,120,0.10)';
          ctx.fillRect(X(x), Y(y), S, S);
        }
      }
      if (State.showGrid) {
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        for (let x = 0; x <= room.width; x++) ctx.fillRect(Math.round(X(x)), M, 1, H);
        for (let y = 0; y <= room.height; y++) ctx.fillRect(M, Math.round(Y(y)), W, 1);
        // Bildschirmgrenzen (alle 20×10 Tiles) etwas kräftiger
        if (room.width > C.SCREEN_W || room.height > C.SCREEN_H) {
          ctx.fillStyle = 'rgba(255,230,160,0.18)';
          for (let x = C.SCREEN_W; x < room.width; x += C.SCREEN_W) ctx.fillRect(Math.round(X(x)), M, 1, H);
          for (let y = C.SCREEN_H; y < room.height; y += C.SCREEN_H) ctx.fillRect(M, Math.round(Y(y)), W, 1);
        }
      }

      // Ausschnitt der Vorschau (nur wenn der Raum größer als ein Bildschirm ist)
      if (px.w > C.FIELD_W || px.h > C.FIELD_H) {
        const cam = State.previewCam();
        ctx.save();
        ctx.strokeStyle = 'rgba(95,211,255,0.85)';
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(M + cam.x * z) + 0.5, Math.round(M + cam.y * z) + 0.5, Math.round(C.FIELD_W * z) - 1, Math.round(C.FIELD_H * z) - 1);
        ctx.restore();
      }

      // Hover-Vorschau
      if (this.hover) {
        const [hx, hy] = this.hover;
        if (MapSchema.inRoom(room, hx, hy)) {
          if (State.tool === 'brush' || State.tool === 'fill') {
            const th = Tileset.thumbnail(State.tileId);
            if (th) { ctx.globalAlpha = 0.6; ctx.drawImage(th, X(hx), Y(hy), S, S); ctx.globalAlpha = 1; }
          }
          ctx.strokeStyle = '#ffe6a0';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(X(hx)) + 0.5, Math.round(Y(hy)) + 0.5, Math.round(S) - 1, Math.round(S) - 1);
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

      this.drawEdges(ctx, room, z, W, H);
    },

    /** Randbalken: Status je Ausgang + hellere Abschnitte an begehbaren Randfeldern. */
    drawEdges(ctx, room, z, W, H) {
      const analysis = MapSchema.analyzeConnections(State.world).rooms[room.id];
      const bw = M - 6, S = T * z;
      ctx.font = '10px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      for (const d of C.DIRS) {
        const a = analysis[d];
        const st = STATUS[a.status] || STATUS.none;
        const target = a.target ? (State.roomById(a.target) ? State.roomById(a.target).name : a.target) : '';
        let rect;
        if (d === 'north') rect = [M, 3, W, bw];
        if (d === 'south') rect = [M, M + H + 3, W, bw];
        if (d === 'west') rect = [3, M, bw, H];
        if (d === 'east') rect = [M + W + 3, M, bw, H];
        ctx.fillStyle = st.color;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(...rect);
        // begehbare Randfelder hervorheben
        ctx.globalAlpha = 0.9;
        const inset = Math.max(1, 2 * z);
        for (const [x, y] of MapSchema.edgeCells(room, d)) {
          if (Tileset.isSolid(room.tiles[y][x])) continue;
          if (d === 'north' || d === 'south') ctx.fillRect(M + x * S + inset, rect[1], S - 2 * inset, bw);
          else ctx.fillRect(rect[0], M + y * S + inset, bw, S - 2 * inset);
        }
        ctx.globalAlpha = 1;
        // Beschriftung
        const text = `${C.DIR_LABEL[d]}: ${st.label(target)}`;
        ctx.fillStyle = '#f4ecdc';
        ctx.save();
        if (d === 'north' || d === 'south') {
          ctx.textAlign = 'center';
          ctx.fillText(text, rect[0] + rect[2] / 2, rect[1] + bw / 2 + 1);
        } else {
          ctx.translate(rect[0] + bw / 2 + 1, rect[1] + rect[3] / 2);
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
        if (MapSchema.inRoom(room, x, y)) {
          const d = Tileset.def(room.tiles[y][x]);
          parts.push(`Feld ${x},${y} · ${d ? d.name : '?'} (${d && d.solid ? 'blockierend' : 'begehbar'})`);
        }
      }
      if (State.selected) {
        const e = Tools.getEntity(State.selected);
        if (State.selected === 'start') parts.push(`Ausgewählt: Spielerstart (${e.x},${e.y})`);
        else if (e) {
          const t = typeDef(e);
          parts.push(`Ausgewählt: ${t ? t.name : e.type} (${e.x},${e.y}) – Entf löscht`);
        }
      }
      parts.push(`Raum ${room.width}×${room.height}`);
      el.textContent = parts.join('   ·   ');
    },
  };

  GridEditor.typeDef = typeDef;
  Eboria.Editor.GridEditor = GridEditor;
})();

/*
 * Weltübersicht im Editor: alle Räume als Miniaturen, automatisch aus den
 * Ausgängen angeordnet (Shared.WorldLayout). Linien zeigen die Verbindungen
 * in den Farben der Randbalken. Klick auf einen Raum wählt ihn aus.
 */
(function () {
  'use strict';

  const { C, MapSchema, WorldLayout } = Eboria.Shared;
  const State = Eboria.Editor.State;
  const $ = (id) => document.getElementById(id);

  const COLOR = { ok: '#4caf63', warn: '#e0a040', error: '#e04848', frame: '#3a3042', active: '#cfa23e', start: '#ffe6a0' };
  const WARN = new Set(['oneway', 'blocked', 'self']);
  const MIN_W = 20, MAX_W = 60;

  const WorldMap = {
    canvas: null, ctx: null, layout: null, cell: null, hover: null,

    init() {
      this.canvas = $('world-map');
      this.ctx = this.canvas.getContext('2d');
      this.canvas.addEventListener('mousemove', (e) => WorldMap.onMove(e));
      this.canvas.addEventListener('mouseleave', () => { WorldMap.hover = null; WorldMap.canvas.title = ''; WorldMap.canvas.style.cursor = ''; });
      this.canvas.addEventListener('click', (e) => {
        const id = WorldMap.hit(e);
        if (id && id !== State.roomId) State.setRoom(id);
      });
      State.on((reason) => {
        if (reason === 'saved' || reason === 'selection') return;
        if (['exits', 'rooms', 'world'].includes(reason)) WorldMap.layout = null;
        WorldMap.render();
      });
      window.addEventListener('resize', () => WorldMap.render());
      this.render();
    },

    /** Zellgeometrie aus Panelbreite und Weltgröße. */
    geometry() {
      const b = this.layout.bounds;
      const cols = b.maxX - b.minX + 1, rows = b.maxY - b.minY + 1;
      const wrap = this.canvas.parentElement;
      const avail = Math.max(120, (wrap.clientWidth || 276) - 2);
      // Breite einer Zelle inkl. ¼ Abstand: cols*w + (cols+1)*w/4 = avail
      let w = Math.floor(avail / (cols + (cols + 1) / 4));
      w = Math.max(MIN_W, Math.min(MAX_W, w));
      w -= w % 2; // gerade → Höhe ganzzahlig
      const h = w / 2, gap = Math.max(4, Math.round(w / 4));
      return { w, h, gap, cols, rows, width: cols * w + (cols + 1) * gap, height: rows * h + (rows + 1) * gap };
    },

    /** Rechteck einer einzelnen Rasterzelle. */
    gridRect(gx, gy) {
      const g = this.cell, b = this.layout.bounds;
      return { x: g.gap + (gx - b.minX) * (g.w + g.gap), y: g.gap + (gy - b.minY) * (g.h + g.gap), w: g.w, h: g.h };
    },

    /** Rechteck eines Raums (große Räume belegen mehrere Zellen). */
    cellRect(id) {
      const p = this.layout.pos.get(id), g = this.cell;
      const c = this.gridRect(p.gx, p.gy);
      return { x: c.x, y: c.y, w: p.fw * g.w + (p.fw - 1) * g.gap, h: p.fh * g.h + (p.fh - 1) * g.gap };
    },

    hit(e) {
      if (!this.layout) return null;
      const r = this.canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      for (const id of this.layout.pos.keys()) {
        const c = this.cellRect(id);
        if (mx >= c.x && mx < c.x + c.w && my >= c.y && my < c.y + c.h) return id;
      }
      return null;
    },

    onMove(e) {
      const id = this.hit(e);
      if (id === this.hover) return;
      this.hover = id;
      const room = id && State.roomById(id);
      this.canvas.title = room ? `${room.name} (${room.id})` : '';
      this.canvas.style.cursor = room ? 'pointer' : '';
      this.render();
    },

    /** Farbe einer Verbindung: schlechtester Status beider Richtungen. */
    linkColor(analysis, link) {
      const a = analysis.rooms[link.a] && analysis.rooms[link.a][link.dir];
      const opp = C.OPPOSITE[link.dir];
      const back = analysis.rooms[link.b] && analysis.rooms[link.b][opp];
      const sts = [a && a.target === link.b ? a.status : null, back && back.target === link.a ? back.status : null];
      if (sts.some((s) => WARN.has(s)) || sts.includes(null)) return COLOR.warn;
      return COLOR.ok;
    },

    render() {
      const world = State.world;
      if (!world || !this.canvas) return;
      if (!this.layout) this.layout = WorldLayout.compute(world);
      const g = this.cell = this.geometry();
      const dpr = window.devicePixelRatio || 1;
      const cv = this.canvas, ctx = this.ctx;
      cv.style.width = g.width + 'px'; cv.style.height = g.height + 'px';
      cv.width = Math.round(g.width * dpr); cv.height = Math.round(g.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0d0b10';
      ctx.fillRect(0, 0, g.width, g.height);

      const analysis = MapSchema.analyzeConnections(world);
      const center = (cell) => { const c = this.gridRect(cell[0], cell[1]); return [c.x + c.w / 2, c.y + c.h / 2]; };

      // Verbindungen
      ctx.lineWidth = 2;
      for (const l of this.layout.links) {
        const [ax, ay] = center(l.cellA), [bx, by] = center(l.cellB);
        ctx.strokeStyle = this.linkColor(analysis, l);
        ctx.setLineDash(l.adjacent ? [] : [4, 3]);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      }
      ctx.setLineDash([]);

      // Räume
      for (const room of world.rooms) {
        const c = this.cellRect(room.id);
        WorldLayout.drawRoomThumb(ctx, room, c.x, c.y, c.w, c.h);
        const active = room.id === State.roomId;
        ctx.lineWidth = active ? 2 : 1;
        ctx.strokeStyle = active ? COLOR.active : room.id === this.hover ? '#8d8276' : COLOR.frame;
        const o = active ? 1 : 0.5;
        ctx.strokeRect(c.x - o, c.y - o, c.w + 2 * o, c.h + 2 * o);

        // Ausgänge zu fehlenden Räumen: roter Stummel
        for (const d of C.DIRS) {
          const a = analysis.rooms[room.id][d];
          if (a.status !== 'invalid') continue;
          const [dx, dy] = WorldLayout.DELTA[d];
          const sx = c.x + c.w / 2 + dx * c.w / 2, sy = c.y + c.h / 2 + dy * c.h / 2;
          const len = g.gap * 0.9;
          ctx.strokeStyle = COLOR.error; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dx * len, sy + dy * len); ctx.stroke();
        }
      }

      // Startraum markieren (kleines Dreieck oben links)
      const s = world.start;
      if (s && this.layout.pos.has(s.room)) {
        const c = this.cellRect(s.room);
        const room = State.roomById(s.room);
        const k = Math.max(5, Math.round(Math.min(c.w, c.h) / 3));
        ctx.fillStyle = COLOR.start;
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + k, c.y); ctx.lineTo(c.x, c.y + k); ctx.closePath(); ctx.fill();
        // Startposition als Punkt
        const px = c.x + ((s.x + 0.5) / room.width) * c.w, py = c.y + ((s.y + 0.5) / room.height) * c.h;
        ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
      }
    },
  };

  Eboria.Editor.WorldMap = WorldMap;
})();

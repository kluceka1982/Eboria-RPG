/*
 * MapSchema – Laden, Prüfen und Normalisieren des Kartenformats „eboria-world“.
 * Dokumentation des Formats: docs/MAP_FORMAT.md
 *
 * validate(raw) liefert immer { ok, world, errors, warnings }:
 *  - errors   = fatale Probleme → world ist null, Laden abbrechen
 *  - warnings = automatisch korrigierte Probleme (Karte trotzdem nutzbar)
 * Läuft ohne DOM (auch in Node für Tests).
 *
 * Seit Version 2 hat jeder Raum eine eigene Größe (width × height in Tiles).
 */
(function () {
  'use strict';

  const { C, Util } = Eboria.Shared;
  const FACINGS = ['down', 'up', 'left', 'right'];
  const KIND_LABEL = { enemy: 'Gegner', object: 'Objekt', npc: 'Dorfbewohner' };
  const ID_PREFIX = { enemy: 'e', object: 'o', npc: 'n' };

  function tilesetInfo() {
    const ts = Eboria.Data.tileset;
    const ids = new Map();
    if (ts && Array.isArray(ts.tiles)) for (const t of ts.tiles) ids.set(t.id, t);
    const floor = ts && ts.defaultFloor != null ? ts.defaultFloor : 0;
    return { ids, floor };
  }

  function typesInfo() {
    const t = Eboria.Data.entityTypes || {};
    return { enemies: t.enemies || null, objects: t.objects || null, npcs: t.npcs || null };
  }

  /** Ganzzahl im Bereich oder null. */
  function sizeOr(v, lo, hi) {
    return Number.isFinite(v) ? Util.clamp(Math.round(v), lo, hi) : null;
  }

  /**
   * Migrationen älterer Versionen.
   *  v1 → v2: Die Raumgröße war global (roomWidth/roomHeight, immer 20×10);
   *           jetzt hat jeder Raum eigene width/height.
   */
  function migrate(raw) {
    if (raw.version === 1) {
      const w = Number.isFinite(raw.roomWidth) ? raw.roomWidth : C.DEFAULT_ROOM_W;
      const h = Number.isFinite(raw.roomHeight) ? raw.roomHeight : C.DEFAULT_ROOM_H;
      if (Array.isArray(raw.rooms)) {
        for (const r of raw.rooms) {
          if (!r || typeof r !== 'object') continue;
          if (r.width == null) r.width = w;
          if (r.height == null) r.height = h;
        }
      }
      raw.version = 2;
    }
    delete raw.roomWidth; delete raw.roomHeight;
    return raw;
  }

  const MapSchema = {
    FORMAT_ID: C.FORMAT_ID,
    VERSION: C.FORMAT_VERSION,
    KIND_LABEL,
    ID_PREFIX,

    /** Raumgröße auf die erlaubten Grenzen bringen. */
    clampSize(w, h) {
      return {
        w: sizeOr(w, C.MIN_ROOM_W, C.MAX_ROOM_W) || C.DEFAULT_ROOM_W,
        h: sizeOr(h, C.MIN_ROOM_H, C.MAX_ROOM_H) || C.DEFAULT_ROOM_H,
      };
    },

    /** Liegt das Tile (x,y) im Raum? */
    inRoom(room, x, y) { return x >= 0 && y >= 0 && x < room.width && y < room.height; },

    createRoom(id, name, fill, w, h) {
      const { floor } = tilesetInfo();
      const f = fill == null ? floor : fill;
      const size = MapSchema.clampSize(w, h);
      return {
        id,
        name: name || id,
        width: size.w,
        height: size.h,
        ambient: 0.5,
        fx: 'none',
        tiles: Array.from({ length: size.h }, () => Array(size.w).fill(f)),
        exits: { north: null, south: null, east: null, west: null },
        entities: [],
      };
    },

    /** Leerer Raum mit Wandrand. */
    createWalledRoom(id, name, wallId, w, h, fill) {
      const room = MapSchema.createRoom(id, name, fill, w, h);
      const wall = wallId == null ? 10 : wallId;
      for (let y = 0; y < room.height; y++) {
        for (let x = 0; x < room.width; x++) {
          if (x === 0 || y === 0 || x === room.width - 1 || y === room.height - 1) room.tiles[y][x] = wall;
        }
      }
      return room;
    },

    createEmptyWorld(name) {
      const room = MapSchema.createWalledRoom('raum_1', 'Neuer Raum');
      return {
        format: C.FORMAT_ID,
        version: C.FORMAT_VERSION,
        meta: { name: name || 'Neue Welt', author: '', modified: new Date().toISOString() },
        tileSize: C.TILE,
        tileset: C.TILESET_ID,
        start: { room: room.id, x: Math.floor(room.width / 2), y: Math.floor(room.height / 2), facing: 'down' },
        rooms: [room],
      };
    },

    /**
     * Raumgröße ändern. anchor bestimmt, wo der bisherige Inhalt bleibt:
     * 'nw' 'n' 'ne' / 'w' 'c' 'e' / 'sw' 's' 'se' ('nw' = oben links bleibt,
     * neue Fläche entsteht rechts/unten). Neue Felder bekommen fillId.
     * Liefert { dx, dy, removed } – dx/dy = Verschiebung des Inhalts in Tiles,
     * removed = Entities, die außerhalb gelandet sind (wurden entfernt).
     */
    resizeRoom(room, w, h, anchor, fillId) {
      const size = MapSchema.clampSize(w, h);
      const { floor } = tilesetInfo();
      const fill = fillId == null ? floor : fillId;
      const a = anchor || 'nw';
      const ow = room.width, oh = room.height;
      const dx = a.includes('w') ? 0 : a.includes('e') ? size.w - ow : Math.floor((size.w - ow) / 2);
      const dy = a.includes('n') ? 0 : a.includes('s') ? size.h - oh : Math.floor((size.h - oh) / 2);
      const tiles = [];
      for (let y = 0; y < size.h; y++) {
        const row = [];
        for (let x = 0; x < size.w; x++) {
          const sx = x - dx, sy = y - dy;
          row.push(sx >= 0 && sy >= 0 && sx < ow && sy < oh ? room.tiles[sy][sx] : fill);
        }
        tiles.push(row);
      }
      const removed = [], kept = [];
      for (const e of room.entities) {
        const nx = e.x + dx, ny = e.y + dy;
        if (nx < 0 || ny < 0 || nx >= size.w || ny >= size.h) removed.push(e);
        else { e.x = nx; e.y = ny; kept.push(e); }
      }
      room.tiles = tiles;
      room.width = size.w;
      room.height = size.h;
      room.entities = kept;
      return { dx, dy, removed };
    },

    /** JSON-Text parsen und prüfen. */
    parse(text, opts) {
      let raw;
      try {
        raw = JSON.parse(text);
      } catch (e) {
        return { ok: false, world: null, errors: ['Die Datei ist kein gültiges JSON: ' + e.message], warnings: [] };
      }
      return MapSchema.validate(raw, opts);
    },

    /**
     * Prüft und normalisiert eine Welt.
     * opts.keepInvalidExits: Verweise auf fehlende Räume behalten (Editor zeigt sie rot an).
     */
    validate(raw, opts) {
      opts = opts || {};
      const errors = [], warnings = [];
      const fail = (msg) => ({ ok: false, world: null, errors: errors.concat(msg), warnings });

      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fail('Kartendaten fehlen oder sind kein Objekt.');
      if (raw.format !== C.FORMAT_ID) return fail(`Unbekanntes Format „${raw.format}“ – erwartet „${C.FORMAT_ID}“.`);
      if (typeof raw.version !== 'number' || raw.version < 1) return fail('Formatversion fehlt oder ist ungültig.');
      if (raw.version > C.FORMAT_VERSION) return fail(`Formatversion ${raw.version} ist neuer als unterstützt (${C.FORMAT_VERSION}).`);
      raw = migrate(Util.deepClone(raw), warnings);

      if (raw.tileSize != null && raw.tileSize !== C.TILE) return fail(`Tile-Größe ${raw.tileSize} wird nicht unterstützt (erwartet ${C.TILE}).`);
      if (!Array.isArray(raw.rooms) || raw.rooms.length === 0) return fail('Die Karte enthält keine Räume.');

      const { ids: tileIds, floor } = tilesetInfo();
      const types = typesInfo();
      const rooms = [];
      const seenIds = new Set();

      raw.rooms.forEach((r, index) => {
        if (!r || typeof r !== 'object') { warnings.push(`Raum #${index + 1} ist ungültig und wurde übersprungen.`); return; }
        let id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : '';
        if (!id) { id = 'raum_' + (index + 1); warnings.push(`Raum #${index + 1} hatte keine ID → „${id}“.`); }
        if (seenIds.has(id)) {
          let n = 2; while (seenIds.has(id + '_' + n)) n++;
          warnings.push(`Doppelte Raum-ID „${id}“ → umbenannt in „${id}_${n}“.`);
          id = id + '_' + n;
        }
        seenIds.add(id);
        const label = `Raum „${id}“`;

        // Größe: eigene Angabe, sonst aus dem Raster abgeleitet
        const grid = Array.isArray(r.tiles) ? r.tiles : [];
        const gridW = grid.reduce((m, row) => Math.max(m, Array.isArray(row) ? row.length : 0), 0);
        let W = sizeOr(r.width, C.MIN_ROOM_W, C.MAX_ROOM_W);
        let H = sizeOr(r.height, C.MIN_ROOM_H, C.MAX_ROOM_H);
        if (W != null && W !== r.width) warnings.push(`${label}: Breite ${r.width} liegt außerhalb ${C.MIN_ROOM_W}–${C.MAX_ROOM_W} → ${W}.`);
        if (H != null && H !== r.height) warnings.push(`${label}: Höhe ${r.height} liegt außerhalb ${C.MIN_ROOM_H}–${C.MAX_ROOM_H} → ${H}.`);
        if (W == null) W = sizeOr(gridW || C.DEFAULT_ROOM_W, C.MIN_ROOM_W, C.MAX_ROOM_W);
        if (H == null) H = sizeOr(grid.length || C.DEFAULT_ROOM_H, C.MIN_ROOM_H, C.MAX_ROOM_H);
        if (grid.length > H || gridW > W) warnings.push(`${label}: Tile-Raster größer als ${W}×${H} – überzählige Felder abgeschnitten.`);

        // Tiles
        const tiles = [];
        let unknown = 0, padded = false;
        for (let y = 0; y < H; y++) {
          const row = Array.isArray(grid[y]) ? grid[y] : null;
          if (!row || row.length < W) padded = true;
          const out = [];
          for (let x = 0; x < W; x++) {
            const v = row ? row[x] : undefined;
            if (Number.isInteger(v) && (tileIds.size === 0 || tileIds.has(v))) out.push(v);
            else { if (v !== undefined) unknown++; out.push(floor); }
          }
          tiles.push(out);
        }
        if (padded) warnings.push(`${label}: Tile-Raster unvollständig – mit Boden aufgefüllt.`);
        if (unknown) warnings.push(`${label}: ${unknown} unbekannte Tile-ID(s) durch Boden ersetzt.`);

        // Ausgänge
        const exits = { north: null, south: null, east: null, west: null };
        const rex = r.exits && typeof r.exits === 'object' ? r.exits : {};
        for (const d of C.DIRS) {
          const t = rex[d];
          if (typeof t === 'string' && t) exits[d] = t;
        }

        // Entities
        const entities = [];
        const seenE = new Set();
        (Array.isArray(r.entities) ? r.entities : []).forEach((e, i) => {
          if (!e || typeof e !== 'object') return;
          const kind = e.kind;
          const table = kind === 'enemy' ? types.enemies : kind === 'object' ? types.objects : kind === 'npc' ? types.npcs : undefined;
          if (table === undefined) { warnings.push(`${label}: Entity #${i + 1} hat unbekannte Art „${kind}“ – übersprungen.`); return; }
          if (table && !table[e.type]) { warnings.push(`${label}: Unbekannter ${KIND_LABEL[kind]}-Typ „${e.type}“ – übersprungen.`); return; }
          const x = Number.isFinite(e.x) ? Math.round(e.x) : NaN, y = Number.isFinite(e.y) ? Math.round(e.y) : NaN;
          if (!Number.isFinite(x) || !Number.isFinite(y)) { warnings.push(`${label}: „${e.type}“ ohne Position – übersprungen.`); return; }
          const cx = Util.clamp(x, 0, W - 1), cy = Util.clamp(y, 0, H - 1);
          if (cx !== x || cy !== y) warnings.push(`${label}: „${e.type}“ lag außerhalb des Raums – an den Rand verschoben.`);
          let eid = typeof e.id === 'string' && e.id ? e.id : '';
          if (!eid || seenE.has(eid)) eid = ID_PREFIX[kind] + '_' + id + '_' + i;
          seenE.add(eid);
          const ent = { id: eid, kind, type: e.type, x: cx, y: cy };
          if (typeof e.text === 'string' && e.text.trim()) ent.text = e.text.trim().slice(0, C.ENTITY_TEXT_MAX);
          entities.push(ent);
        });

        const fx = C.ROOM_FX.includes(r.fx) ? r.fx : 'none';
        const ambient = Number.isFinite(r.ambient) ? Util.clamp(r.ambient, 0, 1) : 0.5;
        rooms.push({ id, name: typeof r.name === 'string' && r.name.trim() ? r.name : id, width: W, height: H, ambient, fx, tiles, exits, entities });
      });

      if (rooms.length === 0) return fail('Die Karte enthält keine gültigen Räume.');

      // Ausgänge auf fehlende Räume
      const roomIds = new Set(rooms.map((r) => r.id));
      for (const r of rooms) {
        for (const d of C.DIRS) {
          const t = r.exits[d];
          if (t && !roomIds.has(t)) {
            if (opts.keepInvalidExits) continue;
            warnings.push(`Raum „${r.id}“: Ausgang ${C.DIR_LABEL[d]} zeigt auf fehlenden Raum „${t}“ – entfernt.`);
            r.exits[d] = null;
          }
        }
      }

      // Startpunkt
      const s = raw.start && typeof raw.start === 'object' ? raw.start : {};
      let startRoom = roomIds.has(s.room) ? s.room : null;
      if (!startRoom) { startRoom = rooms[0].id; warnings.push(`Startraum fehlt oder ist ungültig → „${startRoom}“.`); }
      const sr = rooms.find((r) => r.id === startRoom);
      const sx = Number.isFinite(s.x) ? Util.clamp(Math.round(s.x), 0, sr.width - 1) : Math.floor(sr.width / 2);
      const sy = Number.isFinite(s.y) ? Util.clamp(Math.round(s.y), 0, sr.height - 1) : Math.floor(sr.height / 2);
      const facing = FACINGS.includes(s.facing) ? s.facing : 'down';
      const sdef = tileIds.get(sr.tiles[sy][sx]);
      if (sdef && sdef.solid) warnings.push('Der Spielerstart liegt auf einem blockierenden Tile.');

      const meta = raw.meta && typeof raw.meta === 'object' ? raw.meta : {};
      const world = {
        format: C.FORMAT_ID,
        version: C.FORMAT_VERSION,
        meta: { name: typeof meta.name === 'string' ? meta.name : 'Unbenannte Welt', author: typeof meta.author === 'string' ? meta.author : '', modified: typeof meta.modified === 'string' ? meta.modified : '' },
        tileSize: C.TILE,
        tileset: typeof raw.tileset === 'string' ? raw.tileset : C.TILESET_ID,
        start: { room: startRoom, x: sx, y: sy, facing },
        rooms,
      };
      if (world.tileset !== C.TILESET_ID) warnings.push(`Tileset „${world.tileset}“ ist unbekannt – verwende „${C.TILESET_ID}“.`);
      return { ok: true, world, errors, warnings };
    },

    /** Randkoordinaten eines Raums für eine Richtung. */
    edgeCells(room, dir) {
      const cells = [];
      if (dir === 'north' || dir === 'south') {
        const y = dir === 'north' ? 0 : room.height - 1;
        for (let x = 0; x < room.width; x++) cells.push([x, y]);
      } else {
        const x = dir === 'west' ? 0 : room.width - 1;
        for (let y = 0; y < room.height; y++) cells.push([x, y]);
      }
      return cells;
    },

    /** Begehbare Randfelder als Liste von [x,y]. */
    openEdgeCells(room, dir) {
      const { ids } = tilesetInfo();
      return MapSchema.edgeCells(room, dir).filter(([x, y]) => {
        const d = ids.get(room.tiles[y][x]);
        return !(d && d.solid);
      });
    },

    /** Ist am Rand mindestens ein begehbares Tile? */
    edgeOpen(room, dir) {
      return MapSchema.openEdgeCells(room, dir).length > 0;
    },

    /**
     * Verbindungen analysieren (für Editor-Anzeige und Warnungen).
     * Status je Rand: ok | none | missing | invalid | oneway | blocked | self
     */
    analyzeConnections(world) {
      const byId = new Map(world.rooms.map((r) => [r.id, r]));
      const result = {};
      const issues = [];
      for (const r of world.rooms) {
        result[r.id] = {};
        for (const d of C.DIRS) {
          const t = r.exits[d];
          const open = MapSchema.edgeOpen(r, d);
          let status = 'ok', level = null, msg = '';
          if (!t) {
            if (open) { status = 'missing'; level = 'warn'; msg = `Rand ${C.DIR_LABEL[d]} ist begehbar, hat aber keinen Ausgang (wirkt wie eine unsichtbare Wand).`; }
            else status = 'none';
          } else if (t === r.id) {
            status = 'self'; level = 'warn'; msg = `Ausgang ${C.DIR_LABEL[d]} führt in denselben Raum.`;
          } else if (!byId.has(t)) {
            status = 'invalid'; level = 'error'; msg = `Ausgang ${C.DIR_LABEL[d]} zeigt auf fehlenden Raum „${t}“.`;
          } else {
            const target = byId.get(t);
            const back = target.exits[C.OPPOSITE[d]];
            if (!open) { status = 'blocked'; level = 'warn'; msg = `Ausgang ${C.DIR_LABEL[d]} → „${target.name}“, aber der Rand ist komplett blockiert.`; }
            else if (back !== r.id) { status = 'oneway'; level = 'warn'; msg = `Ausgang ${C.DIR_LABEL[d]} → „${target.name}“ ist einseitig (kein Rückweg ${C.DIR_LABEL[C.OPPOSITE[d]]}).`; }
            else if (!MapSchema.edgeOpen(target, C.OPPOSITE[d])) { status = 'blocked'; level = 'warn'; msg = `Ziel „${target.name}“ ist am Rand ${C.DIR_LABEL[C.OPPOSITE[d]]} komplett blockiert.`; }
          }
          result[r.id][d] = { status, target: t, msg };
          if (level) issues.push({ roomId: r.id, dir: d, level, msg });
        }
      }
      // Erreichbarkeit vom Start
      const seen = new Set();
      const start = world.start && byId.has(world.start.room) ? world.start.room : null;
      if (start) {
        const queue = [start];
        while (queue.length) {
          const id = queue.shift();
          if (seen.has(id)) continue;
          seen.add(id);
          const r = byId.get(id);
          for (const d of C.DIRS) if (r.exits[d] && byId.has(r.exits[d])) queue.push(r.exits[d]);
        }
        for (const r of world.rooms) {
          if (!seen.has(r.id)) issues.push({ roomId: r.id, dir: null, level: 'warn', msg: `Raum „${r.name}“ ist vom Start aus nicht erreichbar.` });
        }
      } else {
        issues.push({ roomId: null, dir: null, level: 'error', msg: 'Kein gültiger Spielerstart gesetzt.' });
      }
      return { rooms: result, issues };
    },
  };

  Eboria.Shared.MapSchema = MapSchema;
})();

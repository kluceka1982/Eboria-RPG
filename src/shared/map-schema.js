/*
 * MapSchema – Laden, Prüfen und Normalisieren des Kartenformats „eboria-world“.
 * Dokumentation des Formats: docs/MAP_FORMAT.md
 *
 * validate(raw) liefert immer { ok, world, errors, warnings }:
 *  - errors   = fatale Probleme → world ist null, Laden abbrechen
 *  - warnings = automatisch korrigierte Probleme (Karte trotzdem nutzbar)
 * Läuft ohne DOM (auch in Node für Tests).
 */
(function () {
  'use strict';

  const { C, Util } = Eboria.Shared;
  const FACINGS = ['down', 'up', 'left', 'right'];

  function tilesetInfo() {
    const ts = Eboria.Data.tileset;
    const ids = new Map();
    if (ts && Array.isArray(ts.tiles)) for (const t of ts.tiles) ids.set(t.id, t);
    const floor = ts && ts.defaultFloor != null ? ts.defaultFloor : 0;
    return { ids, floor };
  }

  function typesInfo() {
    const t = Eboria.Data.entityTypes || {};
    return { enemies: t.enemies || null, objects: t.objects || null };
  }

  /** Migrationen älterer Versionen (Platzhalter für künftige Formatänderungen). */
  function migrate(raw, warnings) {
    // Beispiel für später: if (raw.version === 1) { …umbauen…; raw.version = 2; }
    return raw;
  }

  const MapSchema = {
    FORMAT_ID: C.FORMAT_ID,
    VERSION: C.FORMAT_VERSION,

    createRoom(id, name, fill) {
      const { floor } = tilesetInfo();
      const f = fill == null ? floor : fill;
      return {
        id,
        name: name || id,
        ambient: 0.5,
        fx: 'none',
        tiles: Array.from({ length: C.ROOM_H }, () => Array(C.ROOM_W).fill(f)),
        exits: { north: null, south: null, east: null, west: null },
        entities: [],
      };
    },

    /** Leerer Raum mit Wandrand. */
    createWalledRoom(id, name, wallId) {
      const room = MapSchema.createRoom(id, name);
      const w = wallId == null ? 10 : wallId;
      for (let y = 0; y < C.ROOM_H; y++) {
        for (let x = 0; x < C.ROOM_W; x++) {
          if (x === 0 || y === 0 || x === C.ROOM_W - 1 || y === C.ROOM_H - 1) room.tiles[y][x] = w;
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
        roomWidth: C.ROOM_W,
        roomHeight: C.ROOM_H,
        tileset: C.TILESET_ID,
        start: { room: room.id, x: Math.floor(C.ROOM_W / 2), y: Math.floor(C.ROOM_H / 2), facing: 'down' },
        rooms: [room],
      };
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
      if ((raw.roomWidth != null && raw.roomWidth !== C.ROOM_W) || (raw.roomHeight != null && raw.roomHeight !== C.ROOM_H)) {
        return fail(`Raumgröße ${raw.roomWidth}×${raw.roomHeight} wird nicht unterstützt (erwartet ${C.ROOM_W}×${C.ROOM_H}).`);
      }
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

        // Tiles
        const tiles = [];
        let unknown = 0, padded = false;
        for (let y = 0; y < C.ROOM_H; y++) {
          const row = Array.isArray(r.tiles) && Array.isArray(r.tiles[y]) ? r.tiles[y] : null;
          if (!row || row.length < C.ROOM_W) padded = true;
          const out = [];
          for (let x = 0; x < C.ROOM_W; x++) {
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
          const table = kind === 'enemy' ? types.enemies : kind === 'object' ? types.objects : undefined;
          if (table === undefined) { warnings.push(`${label}: Entity #${i + 1} hat unbekannte Art „${kind}“ – übersprungen.`); return; }
          if (table && !table[e.type]) { warnings.push(`${label}: Unbekannter ${kind === 'enemy' ? 'Gegner' : 'Objekt'}-Typ „${e.type}“ – übersprungen.`); return; }
          let x = Number.isFinite(e.x) ? Math.round(e.x) : NaN, y = Number.isFinite(e.y) ? Math.round(e.y) : NaN;
          if (!Number.isFinite(x) || !Number.isFinite(y)) { warnings.push(`${label}: „${e.type}“ ohne Position – übersprungen.`); return; }
          const cx = Util.clamp(x, 0, C.ROOM_W - 1), cy = Util.clamp(y, 0, C.ROOM_H - 1);
          if (cx !== x || cy !== y) warnings.push(`${label}: „${e.type}“ lag außerhalb des Raums – an den Rand verschoben.`);
          let eid = typeof e.id === 'string' && e.id ? e.id : '';
          if (!eid || seenE.has(eid)) eid = (kind === 'enemy' ? 'e' : 'o') + '_' + id + '_' + i;
          seenE.add(eid);
          entities.push({ id: eid, kind, type: e.type, x: cx, y: cy });
        });

        const fx = C.ROOM_FX.includes(r.fx) ? r.fx : 'none';
        const ambient = Number.isFinite(r.ambient) ? Util.clamp(r.ambient, 0, 1) : 0.5;
        rooms.push({ id, name: typeof r.name === 'string' && r.name.trim() ? r.name : id, ambient, fx, tiles, exits, entities });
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
      const sx = Number.isFinite(s.x) ? Util.clamp(Math.round(s.x), 0, C.ROOM_W - 1) : Math.floor(C.ROOM_W / 2);
      const sy = Number.isFinite(s.y) ? Util.clamp(Math.round(s.y), 0, C.ROOM_H - 1) : Math.floor(C.ROOM_H / 2);
      const facing = FACINGS.includes(s.facing) ? s.facing : 'down';
      const sr = rooms.find((r) => r.id === startRoom);
      const sdef = tileIds.get(sr.tiles[sy][sx]);
      if (sdef && sdef.solid) warnings.push('Der Spielerstart liegt auf einem blockierenden Tile.');

      const meta = raw.meta && typeof raw.meta === 'object' ? raw.meta : {};
      const world = {
        format: C.FORMAT_ID,
        version: C.FORMAT_VERSION,
        meta: { name: typeof meta.name === 'string' ? meta.name : 'Unbenannte Welt', author: typeof meta.author === 'string' ? meta.author : '', modified: typeof meta.modified === 'string' ? meta.modified : '' },
        tileSize: C.TILE,
        roomWidth: C.ROOM_W,
        roomHeight: C.ROOM_H,
        tileset: typeof raw.tileset === 'string' ? raw.tileset : C.TILESET_ID,
        start: { room: startRoom, x: sx, y: sy, facing },
        rooms,
      };
      if (world.tileset !== C.TILESET_ID) warnings.push(`Tileset „${world.tileset}“ ist unbekannt – verwende „${C.TILESET_ID}“.`);
      return { ok: true, world, errors, warnings };
    },

    /** Randkoordinaten eines Raums für eine Richtung. */
    edgeCells(dir) {
      const cells = [];
      if (dir === 'north' || dir === 'south') {
        const y = dir === 'north' ? 0 : C.ROOM_H - 1;
        for (let x = 0; x < C.ROOM_W; x++) cells.push([x, y]);
      } else {
        const x = dir === 'west' ? 0 : C.ROOM_W - 1;
        for (let y = 0; y < C.ROOM_H; y++) cells.push([x, y]);
      }
      return cells;
    },

    /** Ist am Rand mindestens ein begehbares Tile? */
    edgeOpen(room, dir) {
      const { ids } = tilesetInfo();
      return MapSchema.edgeCells(dir).some(([x, y]) => {
        const d = ids.get(room.tiles[y][x]);
        return !(d && d.solid);
      });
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

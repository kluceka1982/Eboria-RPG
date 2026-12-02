/*
 * Werkzeuge des Rastereditors. Jedes Werkzeug reagiert auf
 * down / drag / up mit Tile-Koordinaten (tx, ty) und dem Maus-Event.
 *
 *   brush   Tile setzen (Klick oder Ziehen)       – Rechtsklick: Boden
 *   fill    zusammenhängende Fläche füllen
 *   eraser  Boden-Tile setzen
 *   picker  Tile aufnehmen (auch Alt+Klick)
 *   entity  Spielerstart/Gegner/Objekt/Dorfbewohner platzieren – Klick auf vorhandenes wählt es aus
 *   move    Entities auswählen und verschieben    – Rechtsklick löscht
 */
(function () {
  'use strict';

  const { Tileset, Util, MapSchema } = Eboria.Shared;
  const State = Eboria.Editor.State;

  function inRoom(tx, ty) { return MapSchema.inRoom(State.room(), tx, ty); }
  /** Tile-Koordinaten auf den Raum begrenzen (Ziehen über den Rand hinaus). */
  function clampToRoom(tx, ty) {
    const r = State.room();
    return [Util.clamp(tx, 0, r.width - 1), Util.clamp(ty, 0, r.height - 1)];
  }

  /** Entity (oder Spielerstart) an Tile-Position finden. */
  function entityAt(tx, ty) {
    const r = State.room();
    for (let i = r.entities.length - 1; i >= 0; i--) {
      const e = r.entities[i];
      if (e.x === tx && e.y === ty) return e.id;
    }
    const s = State.world.start;
    if (s.room === r.id && s.x === tx && s.y === ty) return 'start';
    return null;
  }

  function setTile(tx, ty, id) {
    if (!inRoom(tx, ty)) return false;
    const row = State.room().tiles[ty];
    if (row[tx] === id) return false;
    row[tx] = id;
    return true;
  }

  /** Linie zwischen zwei Rasterpunkten (damit schnelles Ziehen keine Lücken lässt). */
  function cellsBetween(x0, y0, x1, y1) {
    const out = [];
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      out.push([x0, y0]);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return out;
  }

  function floodFill(tx, ty, id) {
    const tiles = State.room().tiles;
    const from = tiles[ty][tx];
    if (from === id) return false;
    const stack = [[tx, ty]];
    while (stack.length) {
      const [x, y] = stack.pop();
      if (!inRoom(x, y) || tiles[y][x] !== from) continue;
      tiles[y][x] = id;
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    return true;
  }

  function getEntity(id) {
    if (id === 'start') return State.world.start;
    return State.room().entities.find((e) => e.id === id) || null;
  }

  const Tools = {
    entityAt,
    getEntity,

    deleteSelected() {
      const id = State.selected;
      if (!id || id === 'start') return false;
      State.snapshot();
      const r = State.room();
      r.entities = r.entities.filter((e) => e.id !== id);
      State.selected = null;
      State.emit('entities');
      return true;
    },

    paint: {
      last: null,
      changed: false,
      down(tx, ty, ev, tileId) {
        State.snapshot();
        this.last = [tx, ty];
        this.changed = setTile(tx, ty, tileId);
        if (this.changed) State.emit('tiles');
      },
      drag(tx, ty, ev, tileId) {
        if (!this.last) return;
        let changed = false;
        for (const [x, y] of cellsBetween(this.last[0], this.last[1], tx, ty)) changed = setTile(x, y, tileId) || changed;
        this.last = [tx, ty];
        if (changed) { this.changed = true; State.emit('tiles'); }
      },
      up() {
        if (this.last && !this.changed) State.undoStack.pop(); // kein leerer Undo-Schritt
        this.last = null;
      },
    },

    handle(phase, tx, ty, ev) {
      const right = ev.button === 2 || (ev.buttons & 2) === 2;
      let tool = State.tool;
      if (ev.altKey || tool === 'picker') {
        if (phase === 'down' && inRoom(tx, ty)) {
          State.tileId = State.room().tiles[ty][tx];
          if (State.tool === 'picker') State.tool = 'brush';
          State.emit('ui');
        }
        return;
      }
      if (tool === 'brush' || tool === 'eraser') {
        const id = tool === 'eraser' || right ? Tileset.defaultFloor : State.tileId;
        if (phase === 'down') { if (inRoom(tx, ty)) Tools.paint.down(tx, ty, ev, id); }
        else if (phase === 'drag') Tools.paint.drag(...clampToRoom(tx, ty), ev, id);
        else Tools.paint.up();
        return;
      }
      if (tool === 'fill') {
        if (phase === 'down' && inRoom(tx, ty)) {
          State.snapshot();
          if (floodFill(tx, ty, right ? Tileset.defaultFloor : State.tileId)) State.emit('tiles');
          else State.undoStack.pop();
        }
        return;
      }
      if (tool === 'entity' || tool === 'move') return Tools.entityTool(phase, tx, ty, ev, right, tool);
    },

    drag: null,

    entityTool(phase, tx, ty, ev, right, tool) {
      if (phase === 'down') {
        if (!inRoom(tx, ty)) return;
        const hit = entityAt(tx, ty);
        if (right) {
          if (hit && hit !== 'start') { State.selected = hit; Tools.deleteSelected(); }
          return;
        }
        if (hit) {
          State.selected = hit;
          Tools.drag = { id: hit, moved: false, ox: tx, oy: ty };
          State.emit('selection');
          return;
        }
        if (tool === 'entity') {
          State.snapshot();
          const b = State.entityBrush;
          if (b.kind === 'start') {
            State.world.start = { room: State.room().id, x: tx, y: ty, facing: State.world.start.facing || 'down' };
            State.selected = 'start';
          } else {
            const e = { id: Util.uid(MapSchema.ID_PREFIX[b.kind] || 'o'), kind: b.kind, type: b.type, x: tx, y: ty };
            State.room().entities.push(e);
            State.selected = e.id;
          }
          State.emit('entities');
        } else {
          State.selected = null;
          State.emit('selection');
        }
      } else if (phase === 'drag' && Tools.drag) {
        const [cx, cy] = clampToRoom(tx, ty);
        const e = getEntity(Tools.drag.id);
        if (!e || (e.x === cx && e.y === cy)) return;
        if (!Tools.drag.moved) { State.snapshot(); Tools.drag.moved = true; }
        e.x = cx; e.y = cy;
        State.emit('entities');
      } else if (phase === 'up') {
        Tools.drag = null;
      }
    },
  };

  Eboria.Editor.Tools = Tools;
})();

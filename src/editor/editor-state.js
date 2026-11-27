/*
 * Editor-Zustand: Arbeitsstand (Welt), Auswahl, Werkzeug, Undo/Redo,
 * Änderungs-Events und automatisches Speichern in LocalStorage.
 *
 * Änderungsgründe (für gezieltes Neuzeichnen):
 *   'tiles' | 'entities' | 'exits' | 'rooms' | 'room-select' | 'world' | 'ui' | 'selection'
 */
(function () {
  'use strict';

  const { C, Util, Storage } = Eboria.Shared;
  const UNDO_LIMIT = 80;

  const State = {
    world: null,
    roomId: null,
    tool: 'brush',
    tileId: 0,
    entityBrush: { kind: 'start' },
    selected: null,            // Entity-ID oder 'start'
    showGrid: true,
    showCollision: false,
    zoom: 1,
    previewScale: 1,
    previewLight: true,
    exitBoth: true,
    undoStack: [],
    redoStack: [],
    listeners: [],
    lastSaved: null,
    saveOk: true,

    init(world) {
      this.world = world;
      this.roomId = world.start && world.rooms.some((r) => r.id === world.start.room) ? world.start.room : world.rooms[0].id;
      const ui = Storage.load(C.STORAGE_EDITOR_UI);
      if (ui) {
        if (ui.zoom === 1 || ui.zoom === 2) this.zoom = ui.zoom;
        if (typeof ui.showGrid === 'boolean') this.showGrid = ui.showGrid;
        if (typeof ui.showCollision === 'boolean') this.showCollision = ui.showCollision;
        if (ui.previewScale === 1 || ui.previewScale === 2) this.previewScale = ui.previewScale;
        if (typeof ui.previewLight === 'boolean') this.previewLight = ui.previewLight;
        if (ui.roomId && world.rooms.some((r) => r.id === ui.roomId)) this.roomId = ui.roomId;
      }
      this.tileId = Eboria.Shared.Tileset.defaultFloor;
    },

    room() { return this.roomById(this.roomId) || this.world.rooms[0]; },
    roomById(id) { return this.world.rooms.find((r) => r.id === id) || null; },

    on(fn) { this.listeners.push(fn); },

    emit(reason) {
      for (const fn of this.listeners) {
        try { fn(reason); } catch (e) { console.error('[Editor] Fehler bei Aktualisierung:', e); }
      }
      if (reason !== 'ui' && reason !== 'selection' && reason !== 'room-select') this.autosave();
      this.saveUi();
    },

    /** Vor jeder Änderung aufrufen → Undo-Schritt. */
    snapshot() {
      this.undoStack.push({ world: Util.deepClone(this.world), roomId: this.roomId });
      if (this.undoStack.length > UNDO_LIMIT) this.undoStack.shift();
      this.redoStack.length = 0;
    },

    undo() {
      const s = this.undoStack.pop();
      if (!s) return false;
      this.redoStack.push({ world: Util.deepClone(this.world), roomId: this.roomId });
      this.world = s.world; this.roomId = s.roomId; this.selected = null;
      this.emit('world');
      return true;
    },

    redo() {
      const s = this.redoStack.pop();
      if (!s) return false;
      this.undoStack.push({ world: Util.deepClone(this.world), roomId: this.roomId });
      this.world = s.world; this.roomId = s.roomId; this.selected = null;
      this.emit('world');
      return true;
    },

    setRoom(id) {
      if (!this.roomById(id)) return;
      this.roomId = id;
      this.selected = null;
      this.emit('room-select');
    },

    replaceWorld(world) {
      this.snapshot();
      this.world = world;
      this.roomId = world.start && this.roomById(world.start.room) ? world.start.room : world.rooms[0].id;
      this.selected = null;
      this.emit('world');
    },

    setTool(tool) { this.tool = tool; this.emit('ui'); },

    /* ---------- Speichern ---------- */

    saveNow() {
      this.world.meta.modified = new Date().toISOString();
      this.saveOk = Storage.save(C.STORAGE_WORLD, this.world);
      this.lastSaved = new Date();
      for (const fn of this.listeners) { try { fn('saved'); } catch (e) { /* ignorieren */ } }
      return this.saveOk;
    },

    saveUi() {
      Storage.save(C.STORAGE_EDITOR_UI, {
        zoom: this.zoom, showGrid: this.showGrid, showCollision: this.showCollision,
        previewScale: this.previewScale, previewLight: this.previewLight, roomId: this.roomId,
      });
    },
  };

  State.autosave = Util.debounce(() => State.saveNow(), 400);

  Eboria.Editor.State = State;
})();

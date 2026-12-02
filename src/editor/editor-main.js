/*
 * Einstiegspunkt des Karteneditors: Grafiken erzeugen, Arbeitsstand laden
 * (LocalStorage → Beispielwelt → leere Welt), Module verdrahten, Tastenkürzel.
 */
(function () {
  'use strict';

  const { C, Tileset, Sprites, MapSchema, Storage } = Eboria.Shared;
  const E = Eboria.Editor;
  const State = E.State;
  const $ = (id) => document.getElementById(id);

  function loadInitialWorld() {
    const saved = Storage.load(C.STORAGE_WORLD);
    if (saved) {
      const res = MapSchema.validate(saved, { keepInvalidExits: true });
      if (res.ok) return { world: res.world, source: 'Lokaler Arbeitsstand geladen' };
      console.warn('[Editor] Gespeicherter Stand ungültig:', res.errors);
    }
    if (Eboria.Data.defaultWorld) {
      const res = MapSchema.validate(Eboria.Data.defaultWorld, { keepInvalidExits: true });
      if (res.ok) return { world: res.world, source: 'Beispielwelt geladen' };
    }
    return { world: MapSchema.createEmptyWorld('Neue Welt'), source: 'Neue Welt angelegt' };
  }

  function bindToolbar() {
    document.querySelectorAll('[data-tool]').forEach((b) => {
      b.addEventListener('click', () => State.setTool(b.dataset.tool));
    });
    const grid = $('opt-grid'), coll = $('opt-collision'), zoom = $('opt-zoom');
    grid.checked = State.showGrid; coll.checked = State.showCollision; zoom.value = String(State.zoom);
    grid.addEventListener('change', () => { State.showGrid = grid.checked; State.emit('ui'); });
    coll.addEventListener('change', () => { State.showCollision = coll.checked; State.emit('ui'); });
    zoom.addEventListener('change', () => { State.zoom = Number(zoom.value); State.emit('ui'); });
    $('btn-undo').addEventListener('click', () => State.undo());
    $('btn-redo').addEventListener('click', () => State.redo());

    $('btn-new-world').addEventListener('click', () => E.IO.newWorld());
    $('btn-load-sample').addEventListener('click', () => E.IO.loadSample());
    $('btn-import').addEventListener('click', () => E.IO.importJSON());
    $('btn-export-json').addEventListener('click', () => E.IO.exportJSON());
    $('btn-export-js').addEventListener('click', () => E.IO.exportWorldJs());
    $('btn-save').addEventListener('click', () => E.IO.save());
    $('btn-test').addEventListener('click', () => E.IO.testInGame());
    $('btn-help').addEventListener('click', () => { const d = $('help-details'); d.open = !d.open; d.scrollIntoView({ block: 'nearest' }); });

    State.on((reason) => {
      if (reason === 'saved') return;
      document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === State.tool));
      grid.checked = State.showGrid; coll.checked = State.showCollision; zoom.value = String(State.zoom);
      $('btn-undo').disabled = !State.undoStack.length;
      $('btn-redo').disabled = !State.redoStack.length;
    });
  }

  function bindKeys() {
    const toolKeys = { KeyB: 'brush', KeyF: 'fill', KeyE: 'entity', KeyI: 'picker', KeyV: 'move', KeyR: 'eraser' };
    window.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (document.querySelector('dialog[open]')) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) State.redo(); else State.undo(); return; }
      if (ctrl && e.code === 'KeyY') { e.preventDefault(); State.redo(); return; }
      if (ctrl && e.code === 'KeyS') { e.preventDefault(); E.IO.save(); return; }
      if (ctrl) return;
      if (toolKeys[e.code]) { State.setTool(toolKeys[e.code]); return; }
      if (e.code === 'KeyG') { State.showGrid = !State.showGrid; State.emit('ui'); return; }
      if (e.code === 'KeyC') { State.showCollision = !State.showCollision; State.emit('ui'); return; }
      if (e.code === 'Delete' || e.code === 'Backspace') { if (E.Tools.deleteSelected()) e.preventDefault(); return; }
      if (e.code === 'Escape') { State.selected = null; State.emit('selection'); return; }
      if (e.code === 'F5' && !e.shiftKey) { e.preventDefault(); E.IO.testInGame(); }
    });
  }

  async function boot() {
    try {
      Tileset.init(Eboria.Data.tileset);
      Sprites.init();
    } catch (e) {
      console.error(e);
      document.body.innerHTML = `<p class="fatal">Editor konnte nicht starten: ${e.message}</p>`;
      return;
    }
    await Eboria.Shared.Assets.load(); // PNGs aus assets/ (Fallback: generierte Grafik)
    const { world, source } = loadInitialWorld();
    State.init(world);

    E.RoomList.init();
    E.TilePalette.init();
    E.GridEditor.init();
    E.Inspector.init();
    E.Connections.init();
    E.WorldMap.init();
    E.Preview.init();
    E.IO.init();
    bindToolbar();
    bindKeys();
    State.emit('ui');

    const st = $('status');
    st.textContent = source + (Storage.available() ? '' : ' – Achtung: LocalStorage nicht verfügbar, bitte regelmäßig exportieren!');
    st.className = Storage.available() ? 'ok' : 'error';

    window.addEventListener('beforeunload', () => State.autosave.flush());
    window.EboriaEditor = State; // zum Debuggen in der Konsole
  }

  window.addEventListener('DOMContentLoaded', boot);
})();

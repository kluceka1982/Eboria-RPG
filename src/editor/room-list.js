/*
 * Raumliste und Raum-Eigenschaften: anlegen (Dialog mit Größe, Boden, Rand),
 * auswählen, umbenennen, duplizieren, löschen; Name, Größe (mit Anker),
 * Dunkelheit (ambient) und Atmosphäre (fx).
 */
(function () {
  'use strict';

  const { C, Util, MapSchema, Tileset } = Eboria.Shared;
  const State = Eboria.Editor.State;
  const $ = (id) => document.getElementById(id);

  function uniqueRoomId(base) {
    let id = Util.slugify(base);
    if (!State.roomById(id)) return id;
    let n = 2;
    while (State.roomById(id + '_' + n)) n++;
    return id + '_' + n;
  }

  /** Größenvorlagen in Tiles (1 Bildschirm = 20×10). */
  const PRESETS = [
    { w: 20, h: 10, label: '1 Bildschirm' },
    { w: 40, h: 10, label: '2×1 Bildschirme' },
    { w: 20, h: 20, label: '1×2 Bildschirme' },
    { w: 40, h: 20, label: '2×2 Bildschirme' },
    { w: 60, h: 30, label: '3×3 Bildschirme (Dorf)' },
  ];
  const ANCHORS = ['nw', 'n', 'ne', 'w', 'c', 'e', 'sw', 's', 'se'];
  const ANCHOR_LABEL = { nw: '↖', n: '↑', ne: '↗', w: '←', c: '•', e: '→', sw: '↙', s: '↓', se: '↘' };

  /** Häufigstes begehbares Tile eines Raums (Füllung beim Vergrößern). */
  function commonFloor(room) {
    const count = new Map();
    for (const row of room.tiles) for (const id of row) if (!Tileset.isSolid(id)) count.set(id, (count.get(id) || 0) + 1);
    let best = Tileset.defaultFloor, n = -1;
    for (const [id, c] of count) if (c > n) { best = id; n = c; }
    return best;
  }

  function sizeLabel(w, h) { return w + '×' + h; }

  /** Vorlagen-Buttons, die zwei Zahlenfelder füllen. */
  function presetButtons(host, wIn, hIn, onPick) {
    host.innerHTML = '';
    for (const p of PRESETS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = sizeLabel(p.w, p.h);
      b.title = p.label + ' (' + p.w * C.TILE + '×' + p.h * C.TILE + ' px)';
      b.addEventListener('click', () => { wIn.value = p.w; hIn.value = p.h; if (onPick) onPick(); });
      host.appendChild(b);
    }
  }

  function limitInputs(wIn, hIn) {
    wIn.min = C.MIN_ROOM_W; wIn.max = C.MAX_ROOM_W;
    hIn.min = C.MIN_ROOM_H; hIn.max = C.MAX_ROOM_H;
  }

  const RoomList = {
    anchor: 'c',

    init() {
      $('btn-room-new').addEventListener('click', () => RoomList.create());
      $('btn-room-rename').addEventListener('click', () => RoomList.rename());
      $('btn-room-dup').addEventListener('click', () => RoomList.duplicate());
      $('btn-room-delete').addEventListener('click', () => RoomList.remove());

      const fx = $('room-fx');
      for (const k of C.ROOM_FX) {
        const o = document.createElement('option');
        o.value = k; o.textContent = C.ROOM_FX_LABEL[k];
        fx.appendChild(o);
      }

      // Eigenschaften: Undo-Schritt beim Fokussieren, Änderungen live übernehmen
      const name = $('room-name');
      name.addEventListener('focus', () => State.snapshot());
      name.addEventListener('input', () => { State.room().name = name.value || State.room().id; State.emit('rooms'); });

      const amb = $('room-ambient');
      amb.addEventListener('pointerdown', () => State.snapshot());
      amb.addEventListener('keydown', () => State.snapshot());
      amb.addEventListener('input', () => { State.room().ambient = Number(amb.value) / 100; State.emit('room-props'); });

      fx.addEventListener('change', () => { State.snapshot(); State.room().fx = fx.value; State.emit('room-props'); });

      // Raumgröße
      const rw = $('room-w'), rh = $('room-h');
      limitInputs(rw, rh);
      presetButtons($('room-size-presets'), rw, rh, () => RoomList.updateResizeHint());
      rw.addEventListener('input', () => RoomList.updateResizeHint());
      rh.addEventListener('input', () => RoomList.updateResizeHint());
      const grid = $('room-anchor');
      for (const a of ANCHORS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.anchor = a;
        b.textContent = ANCHOR_LABEL[a];
        b.title = 'Anker: dieser Teil des Raums bleibt stehen';
        b.addEventListener('click', () => { RoomList.anchor = a; RoomList.updateResizeHint(); });
        grid.appendChild(b);
      }
      $('btn-room-resize').addEventListener('click', () => RoomList.applyResize());
      RoomList.initCreateDialog();

      const wn = $('world-name');
      wn.addEventListener('focus', () => State.snapshot());
      wn.addEventListener('input', () => { State.world.meta.name = wn.value; State.emit('world-meta'); });

      State.on((reason) => {
        if (['rooms', 'room-select', 'world', 'exits', 'tiles', 'entities', 'saved', 'room-size'].includes(reason)) RoomList.render();
        if (['room-select', 'world', 'room-size'].includes(reason)) RoomList.renderProps();
        if (reason === 'room-props') $('room-ambient-out').textContent = Math.round(State.room().ambient * 100) + ' %';
      });
      RoomList.render();
      RoomList.renderProps();
    },

    render() {
      const ul = $('room-list');
      const analysis = MapSchema.analyzeConnections(State.world);
      ul.innerHTML = '';
      for (const r of State.world.rooms) {
        const li = document.createElement('li');
        li.className = r.id === State.roomId ? 'active' : '';
        const issues = analysis.issues.filter((i) => i.roomId === r.id);
        const level = issues.some((i) => i.level === 'error') ? 'error' : issues.length ? 'warn' : 'ok';
        const isStart = State.world.start && State.world.start.room === r.id;
        li.innerHTML = `<span class="dot ${level}" title="${issues.length ? issues.length + ' Hinweis(e)' : 'OK'}"></span>
          <span class="rname"></span><span class="rsize"></span><span class="rid"></span>${isStart ? '<span class="badge" title="Spielerstart">Start</span>' : ''}`;
        li.querySelector('.rname').textContent = r.name;
        li.querySelector('.rid').textContent = r.id;
        li.querySelector('.rsize').textContent = sizeLabel(r.width, r.height);
        li.querySelector('.rsize').title = 'Größe in Tiles';
        li.addEventListener('click', () => State.setRoom(r.id));
        ul.appendChild(li);
      }
    },

    renderProps() {
      const r = State.room();
      $('room-name').value = r.name;
      $('room-id').textContent = r.id;
      $('room-ambient').value = Math.round(r.ambient * 100);
      $('room-ambient-out').textContent = Math.round(r.ambient * 100) + ' %';
      $('room-fx').value = r.fx;
      $('world-name').value = State.world.meta.name || '';
      $('room-w').value = r.width;
      $('room-h').value = r.height;
      RoomList.updateResizeHint();
    },

    /** Anker-Gitter und Hinweis zur geplanten Größenänderung aktualisieren. */
    updateResizeHint() {
      const r = State.room();
      const size = MapSchema.clampSize(Number($('room-w').value), Number($('room-h').value));
      document.querySelectorAll('#room-anchor button').forEach((b) => b.classList.toggle('active', b.dataset.anchor === RoomList.anchor));
      const same = size.w === r.width && size.h === r.height;
      $('btn-room-resize').disabled = same;
      const screens = Math.ceil(r.width / C.SCREEN_W) * Math.ceil(r.height / C.SCREEN_H);
      $('room-size-hint').textContent = same
        ? `${sizeLabel(r.width, r.height)} Tiles · ${r.width * C.TILE}×${r.height * C.TILE} px · ${screens} Bildschirm${screens > 1 ? 'e' : ''}`
        : `${sizeLabel(r.width, r.height)} → ${sizeLabel(size.w, size.h)} · Anker ${ANCHOR_LABEL[RoomList.anchor]} bleibt stehen`;
    },

    /** Raumgröße ändern (mit Rückfrage, wenn Entities/Start herausfallen). */
    applyResize() {
      const r = State.room();
      const size = MapSchema.clampSize(Number($('room-w').value), Number($('room-h').value));
      if (size.w === r.width && size.h === r.height) return;
      const fill = commonFloor(r);
      // Probelauf an einer Kopie, um Verluste vorab zu zeigen
      const probe = MapSchema.resizeRoom(Util.deepClone(r), size.w, size.h, RoomList.anchor, fill);
      const s = State.world.start;
      let startOut = false;
      if (s.room === r.id) {
        const nx = s.x + probe.dx, ny = s.y + probe.dy;
        startOut = nx < 0 || ny < 0 || nx >= size.w || ny >= size.h;
      }
      const lost = [];
      if (probe.removed.length) lost.push(probe.removed.length + ' Figur(en)/Objekt(e) werden entfernt');
      if (startOut) lost.push('der Spielerstart wird an den Rand verschoben');
      if (lost.length && !confirm(`Raum „${r.name}“ auf ${sizeLabel(size.w, size.h)} ändern?\n\nAußerhalb der neuen Fläche: ${lost.join(', ')}.\n(Rückgängig mit Strg+Z)`)) return;

      State.snapshot();
      const res = MapSchema.resizeRoom(r, size.w, size.h, RoomList.anchor, fill);
      if (s.room === r.id) {
        s.x = Util.clamp(s.x + res.dx, 0, r.width - 1);
        s.y = Util.clamp(s.y + res.dy, 0, r.height - 1);
      }
      if (State.selected && State.selected !== 'start' && !r.entities.some((e) => e.id === State.selected)) State.selected = null;
      State.focus = null;
      State.emit('room-size');
    },

    /* ---------- Dialog „Neuer Raum“ ---------- */

    initCreateDialog() {
      const dlg = $('dlg-room-new');
      const w = $('new-room-w'), h = $('new-room-h');
      limitInputs(w, h);
      presetButtons($('new-room-presets'), w, h);
      const floor = $('new-room-floor'), border = $('new-room-border');
      const opt = (sel, value, text) => { const o = document.createElement('option'); o.value = value; o.textContent = text; sel.appendChild(o); };
      for (const t of Tileset.list().filter((d) => !d.solid && d.category === 'floor')) opt(floor, t.id, t.name);
      opt(border, '', 'ohne Rand');
      for (const t of Tileset.list().filter((d) => d.wall || (d.category === 'obstacle' && !d.connect))) opt(border, t.id, t.name);
      $('btn-new-room-cancel').addEventListener('click', () => dlg.close());
      dlg.addEventListener('submit', (e) => {
        e.preventDefault();
        RoomList.createFromDialog();
        dlg.close();
      });
    },

    create() {
      const dlg = $('dlg-room-new');
      const cur = State.room();
      $('new-room-name').value = 'Neuer Raum';
      $('new-room-w').value = C.DEFAULT_ROOM_W;
      $('new-room-h').value = C.DEFAULT_ROOM_H;
      // Boden/Rand vom aktuellen Raum übernehmen, wenn möglich
      const floor = $('new-room-floor'), border = $('new-room-border');
      const f = String(commonFloor(cur));
      floor.value = [...floor.options].some((o) => o.value === f) ? f : String(Tileset.defaultFloor);
      const edge = String(cur.tiles[0][0]);
      border.value = [...border.options].some((o) => o.value === edge) ? edge : (border.options[1] ? border.options[1].value : '');
      if (typeof dlg.showModal === 'function') { dlg.showModal(); $('new-room-name').select(); }
      else RoomList.createFromDialog(); // sehr alte Browser: direkt mit Standardwerten
    },

    createFromDialog() {
      const name = $('new-room-name').value.trim() || 'Neuer Raum';
      const size = MapSchema.clampSize(Number($('new-room-w').value), Number($('new-room-h').value));
      const fill = Number($('new-room-floor').value);
      const borderVal = $('new-room-border').value;
      State.snapshot();
      const id = uniqueRoomId(name);
      const room = borderVal === ''
        ? MapSchema.createRoom(id, name, fill, size.w, size.h)
        : MapSchema.createWalledRoom(id, name, Number(borderVal), size.w, size.h, fill);
      State.world.rooms.push(room);
      State.roomId = id;
      State.selected = null;
      State.emit('world');
    },

    rename() {
      const r = State.room();
      const name = prompt('Neuer Name für „' + r.name + '“:', r.name);
      if (name == null || !name.trim()) return;
      State.snapshot();
      r.name = name.trim();
      State.emit('world');
    },

    duplicate() {
      const src = State.room();
      State.snapshot();
      const copy = Util.deepClone(src);
      copy.id = uniqueRoomId(src.id + '_kopie');
      copy.name = src.name + ' (Kopie)';
      copy.exits = { north: null, south: null, east: null, west: null };
      copy.entities.forEach((e) => { e.id = Util.uid(MapSchema.ID_PREFIX[e.kind] || 'o'); });
      State.world.rooms.splice(State.world.rooms.indexOf(src) + 1, 0, copy);
      State.roomId = copy.id;
      State.emit('world');
    },

    remove() {
      const r = State.room();
      if (State.world.rooms.length <= 1) { alert('Der letzte Bildschirm kann nicht gelöscht werden.'); return; }
      if (!confirm(`Bildschirm „${r.name}“ (${r.id}) wirklich löschen?\nVerbindungen anderer Räume dorthin werden entfernt.`)) return;
      State.snapshot();
      const w = State.world;
      w.rooms = w.rooms.filter((x) => x !== r);
      for (const other of w.rooms) for (const d of C.DIRS) if (other.exits[d] === r.id) other.exits[d] = null;
      const first = w.rooms[0];
      if (w.start.room === r.id) w.start = { room: first.id, x: Math.floor(first.width / 2), y: Math.floor(first.height / 2), facing: 'down' };
      State.roomId = w.rooms[0].id;
      State.selected = null;
      State.emit('world');
    },
  };

  Eboria.Editor.RoomList = RoomList;
})();

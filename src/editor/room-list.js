/*
 * Raumliste und Raum-Eigenschaften: anlegen, auswählen, umbenennen,
 * duplizieren, löschen; Name, Dunkelheit (ambient) und Atmosphäre (fx).
 */
(function () {
  'use strict';

  const { C, Util, MapSchema } = Eboria.Shared;
  const State = Eboria.Editor.State;
  const $ = (id) => document.getElementById(id);

  function uniqueRoomId(base) {
    let id = Util.slugify(base);
    if (!State.roomById(id)) return id;
    let n = 2;
    while (State.roomById(id + '_' + n)) n++;
    return id + '_' + n;
  }

  const RoomList = {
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

      const wn = $('world-name');
      wn.addEventListener('focus', () => State.snapshot());
      wn.addEventListener('input', () => { State.world.meta.name = wn.value; State.emit('world-meta'); });

      State.on((reason) => {
        if (['rooms', 'room-select', 'world', 'exits', 'tiles', 'entities', 'saved'].includes(reason)) RoomList.render();
        if (['room-select', 'world'].includes(reason)) RoomList.renderProps();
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
          <span class="rname"></span><span class="rid"></span>${isStart ? '<span class="badge" title="Spielerstart">Start</span>' : ''}`;
        li.querySelector('.rname').textContent = r.name;
        li.querySelector('.rid').textContent = r.id;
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
    },

    create() {
      const name = prompt('Name des neuen Bildschirms:', 'Neuer Raum');
      if (name == null) return;
      State.snapshot();
      const id = uniqueRoomId(name || 'raum');
      const wall = Eboria.Data.tileset.tiles.find((t) => t.wall);
      const room = MapSchema.createWalledRoom(id, name || id, wall ? wall.id : undefined);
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
      copy.entities.forEach((e) => { e.id = Util.uid(e.kind === 'enemy' ? 'e' : 'o'); });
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
      if (w.start.room === r.id) w.start = { room: w.rooms[0].id, x: Math.floor(C.ROOM_W / 2), y: Math.floor(C.ROOM_H / 2), facing: 'down' };
      State.roomId = w.rooms[0].id;
      State.selected = null;
      State.emit('world');
    },
  };

  Eboria.Editor.RoomList = RoomList;
})();

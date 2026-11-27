/*
 * Ausgänge (Bildschirmverbindungen) und Prüfliste.
 * Pro Rand ein Zielraum; „beidseitig verbinden“ setzt automatisch den
 * Rückweg im Zielraum und entfernt veraltete Gegenverbindungen.
 */
(function () {
  'use strict';

  const { C, Tileset, MapSchema } = Eboria.Shared;
  const State = Eboria.Editor.State;
  const $ = (id) => document.getElementById(id);

  const STATUS_TEXT = {
    ok: ['ok', 'verbunden'], none: ['none', 'geschlossen'], missing: ['warn', 'offen ohne Ausgang'],
    oneway: ['warn', 'einseitig'], blocked: ['warn', 'Rand blockiert'], self: ['warn', 'sich selbst'], invalid: ['error', 'Ziel fehlt'],
  };

  const Connections = {
    init() {
      const both = $('exit-both');
      both.checked = State.exitBoth;
      both.addEventListener('change', () => { State.exitBoth = both.checked; });
      State.on((reason) => { if (reason !== 'saved' && reason !== 'selection') Connections.render(); });
      Connections.render();
    },

    /** Ausgang setzen; bei `both` auch den Rückweg pflegen. */
    setExit(room, dir, target, both) {
      State.snapshot();
      const opp = C.OPPOSITE[dir];
      const old = room.exits[dir];
      room.exits[dir] = target || null;
      if (both) {
        if (old && old !== target) {
          const o = State.roomById(old);
          if (o && o.exits[opp] === room.id) o.exits[opp] = null;
        }
        if (target) {
          const t = State.roomById(target);
          if (t) {
            const prev = t.exits[opp];
            if (prev && prev !== room.id) {
              const p = State.roomById(prev);
              if (p && p.exits[dir] === t.id) p.exits[dir] = null;
            }
            t.exits[opp] = room.id;
          }
        }
      }
      State.emit('exits');
    },

    render() {
      const room = State.room();
      const analysis = MapSchema.analyzeConnections(State.world);
      const host = $('exits');
      host.innerHTML = '';
      for (const d of C.DIRS) {
        const a = analysis.rooms[room.id][d];
        const row = document.createElement('div');
        row.className = 'exit-row';
        const label = document.createElement('label');
        label.textContent = C.DIR_LABEL[d];
        const sel = document.createElement('select');
        sel.innerHTML = '<option value="">— kein Ausgang —</option>';
        for (const r of State.world.rooms) {
          if (r.id === room.id) continue;
          const o = document.createElement('option');
          o.value = r.id; o.textContent = `${r.name} (${r.id})`;
          sel.appendChild(o);
        }
        if (room.exits[d] && !State.roomById(room.exits[d])) {
          const o = document.createElement('option');
          o.value = room.exits[d]; o.textContent = `✖ fehlt: ${room.exits[d]}`;
          sel.appendChild(o);
        }
        if (room.exits[d] === room.id) {
          const o = document.createElement('option');
          o.value = room.id; o.textContent = '⚠ dieser Raum';
          sel.appendChild(o);
        }
        sel.value = room.exits[d] || '';
        sel.addEventListener('change', () => Connections.setExit(room, d, sel.value, State.exitBoth));
        const [cls, txt] = STATUS_TEXT[a.status] || STATUS_TEXT.none;
        const badge = document.createElement('span');
        badge.className = 'status ' + cls;
        badge.textContent = txt;
        badge.title = a.msg || txt;
        row.append(label, sel, badge);
        host.appendChild(row);
      }
      Connections.renderIssues(analysis);
    },

    /** Prüfliste: Verbindungsprobleme + Entities auf blockierenden Tiles. */
    renderIssues(analysis) {
      const issues = analysis.issues.slice();
      const types = Eboria.Data.entityTypes;
      for (const r of State.world.rooms) {
        for (const e of r.entities) {
          if (Tileset.isSolid(r.tiles[e.y][e.x])) {
            const t = (e.kind === 'enemy' ? types.enemies : types.objects)[e.type];
            issues.push({ roomId: r.id, level: 'warn', msg: `„${t ? t.name : e.type}“ in „${r.name}“ steht auf einem blockierenden Tile (${e.x},${e.y}).` });
          }
        }
      }
      const s = State.world.start;
      const sr = State.roomById(s.room);
      if (sr && Tileset.isSolid(sr.tiles[s.y][s.x])) issues.push({ roomId: sr.id, level: 'error', msg: 'Der Spielerstart steht auf einem blockierenden Tile.' });

      const ul = $('issues');
      ul.innerHTML = '';
      if (!issues.length) {
        const li = document.createElement('li');
        li.className = 'ok';
        li.textContent = '✓ Keine Probleme gefunden.';
        ul.appendChild(li);
        return;
      }
      issues.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1));
      for (const i of issues) {
        const li = document.createElement('li');
        li.className = i.level;
        li.textContent = i.msg;
        if (i.roomId) { li.title = 'Zum Raum springen'; li.addEventListener('click', () => State.setRoom(i.roomId)); }
        ul.appendChild(li);
      }
    },
  };

  Eboria.Editor.Connections = Connections;
})();

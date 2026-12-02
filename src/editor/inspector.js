/*
 * Auswahl-Panel: zeigt die gewählte Entity (bzw. den Spielerstart) mit Typ und
 * Position. Bei Dorfbewohnern und lesbaren Objekten (z. B. Wegweiser) lässt sich
 * hier der Text bearbeiten, den das Spiel beim Ansprechen/Lesen zeigt.
 */
(function () {
  'use strict';

  const { C, MapSchema } = Eboria.Shared;
  const State = Eboria.Editor.State;
  const Tools = Eboria.Editor.Tools;
  const $ = (id) => document.getElementById(id);

  const FACING_LABEL = { down: 'unten', up: 'oben', left: 'links', right: 'rechts' };

  function typeDef(e) {
    const types = Eboria.Data.entityTypes || {};
    const table = e.kind === 'enemy' ? types.enemies : e.kind === 'npc' ? types.npcs : types.objects;
    return (table || {})[e.type] || null;
  }

  /** Hat diese Entity einen bearbeitbaren Text? */
  function hasText(e, t) { return e.kind === 'npc' || (e.kind === 'object' && t && t.readable); }

  const Inspector = {
    shownId: undefined,

    init() {
      State.on((reason) => {
        if (reason === 'saved' || reason === 'entity-props') return;
        Inspector.render();
      });
      Inspector.render();
    },

    render() {
      const host = $('inspector');
      if (!host) return;
      const id = State.selected;
      const e = id ? Tools.getEntity(id) : null;
      // Während im Textfeld getippt wird, nicht neu aufbauen (Fokus bleibt erhalten)
      const ta = host.querySelector('textarea');
      if (ta && document.activeElement === ta && this.shownId === id && e) { this.updatePos(e); return; }
      this.shownId = id;
      host.innerHTML = '';

      if (!e || (id === 'start' && e.room !== State.room().id)) {
        host.innerHTML = '<p class="muted">Nichts ausgewählt. Mit <b>Verschieben (V)</b> oder <b>Platzieren (E)</b> eine Figur, ein Objekt oder den Spielerstart anklicken.</p>';
        return;
      }

      const head = document.createElement('div');
      head.className = 'insp-head';
      const pos = document.createElement('span');
      pos.className = 'insp-pos';
      const title = document.createElement('b');

      if (id === 'start') {
        title.textContent = 'Spielerstart';
        head.append(title, pos);
        host.appendChild(head);
        const lab = document.createElement('label');
        lab.className = 'field';
        lab.textContent = 'Blickrichtung ';
        const sel = document.createElement('select');
        for (const d of ['down', 'up', 'left', 'right']) {
          const o = document.createElement('option');
          o.value = d; o.textContent = FACING_LABEL[d];
          sel.appendChild(o);
        }
        sel.value = e.facing || 'down';
        sel.addEventListener('change', () => { State.snapshot(); State.world.start.facing = sel.value; State.emit('entities'); });
        lab.appendChild(sel);
        host.appendChild(lab);
        this.updatePos(e);
        return;
      }

      const t = typeDef(e);
      title.textContent = t ? t.name : e.type;
      const kind = document.createElement('span');
      kind.className = 'insp-kind';
      kind.textContent = MapSchema.KIND_LABEL[e.kind] || e.kind;
      head.append(title, kind, pos);
      host.appendChild(head);

      const idLine = document.createElement('div');
      idLine.className = 'field';
      idLine.innerHTML = 'ID <code></code>';
      idLine.querySelector('code').textContent = e.id;
      host.appendChild(idLine);

      if (hasText(e, t)) {
        const lab = document.createElement('label');
        lab.className = 'insp-text';
        lab.textContent = e.kind === 'npc' ? 'Text beim Ansprechen' : 'Aufschrift';
        const area = document.createElement('textarea');
        area.rows = 4;
        area.maxLength = C.ENTITY_TEXT_MAX;
        area.spellcheck = true;
        area.value = e.text || '';
        const fallback = e.kind === 'npc' ? (t && t.lines ? t.lines.join(' / ') : '') : (t && t.text) || '';
        area.placeholder = fallback ? 'Leer = Standard: ' + fallback : 'Text …';
        const count = document.createElement('span');
        count.className = 'insp-count';
        const upd = () => { count.textContent = `${area.value.length}/${C.ENTITY_TEXT_MAX} · Absatz = neue Zeile`; };
        upd();
        area.addEventListener('focus', () => State.snapshot());
        area.addEventListener('input', () => {
          const target = Tools.getEntity(this.shownId);
          if (!target) return;
          if (area.value.trim()) target.text = area.value; else delete target.text;
          upd();
          State.emit('entity-props');
        });
        lab.append(area, count);
        host.appendChild(lab);
      }

      const row = document.createElement('div');
      row.className = 'row';
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'danger';
      del.textContent = 'Löschen (Entf)';
      del.addEventListener('click', () => Tools.deleteSelected());
      row.appendChild(del);
      host.appendChild(row);
      this.updatePos(e);
    },

    updatePos(e) {
      const pos = $('inspector').querySelector('.insp-pos');
      if (pos) pos.textContent = `Feld ${e.x},${e.y}`;
    },
  };

  Eboria.Editor.Inspector = Inspector;
})();

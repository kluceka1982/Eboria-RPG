/*
 * Paletten: Tiles (nach Kategorie, mit Kennzeichnung begehbar/blockierend)
 * sowie Spielerstart, Gegner, Objekte und Dorfbewohner zum Platzieren.
 * Neue Tiles/Typen erscheinen automatisch, sobald sie in data/ eingetragen sind.
 */
(function () {
  'use strict';

  const { Tileset, SpriteEngine } = Eboria.Shared;
  const State = Eboria.Editor.State;
  const $ = (id) => document.getElementById(id);

  /** Sprite in eine quadratische Kachel einpassen (ganzzahlig skaliert). */
  function thumb(src, size, crop) {
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (!src) return cv;
    const sw = crop ? crop.w : src.width, sh = crop ? crop.h : src.height;
    const sx = crop ? crop.x : 0, sy = crop ? crop.y : 0;
    const s = Math.max(1, Math.floor(Math.min(size / sw, size / sh)));
    const dw = sw * s, dh = sh * s;
    ctx.drawImage(src, sx, sy, sw, sh, Math.floor((size - dw) / 2), Math.floor((size - dh) / 2), dw, dh);
    return cv;
  }

  /** Bounding-Box der deckenden Pixel (damit Figuren groß dargestellt werden). */
  function opaqueBounds(canvas) {
    try {
      const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let x0 = canvas.width, y0 = canvas.height, x1 = -1, y1 = -1;
      for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
        if (d[(y * canvas.width + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
      }
      if (x1 < 0) return null;
      return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    } catch (e) { return null; } // z. B. PNG-Override unter file:// (tainted)
  }

  const TilePalette = {
    init() {
      TilePalette.renderTiles();
      TilePalette.renderEntities();
      State.on((reason) => { if (reason === 'ui' || reason === 'world') TilePalette.updateActive(); });
    },

    renderTiles() {
      const host = $('tile-palette');
      host.innerHTML = '';
      for (const cat of Tileset.categories()) {
        const tiles = Tileset.list().filter((t) => t.category === cat.id);
        if (!tiles.length) continue;
        const h = document.createElement('h3');
        h.textContent = cat.name;
        host.appendChild(h);
        const grid = document.createElement('div');
        grid.className = 'swatches';
        for (const t of tiles) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'swatch' + (t.solid ? ' solid' : ' walkable');
          b.dataset.tile = t.id;
          b.title = `${t.name} (ID ${t.id}) – ${t.solid ? 'blockierend' : 'begehbar'}`;
          b.appendChild(thumb(Tileset.thumbnail(t.id), 40));
          const tag = document.createElement('span');
          tag.className = 'tag';
          tag.textContent = t.solid ? '■' : '';
          b.appendChild(tag);
          const label = document.createElement('span');
          label.className = 'label';
          label.textContent = t.name;
          b.appendChild(label);
          b.addEventListener('click', () => {
            State.tileId = t.id;
            if (!['brush', 'fill'].includes(State.tool)) State.tool = 'brush';
            State.emit('ui');
          });
          grid.appendChild(b);
        }
        host.appendChild(grid);
      }
    },

    renderEntities() {
      const host = $('entity-palette');
      host.innerHTML = '';
      const types = Eboria.Data.entityTypes || { enemies: {}, objects: {}, npcs: {} };
      // `gen` = generierte Fassung: liefert den Zuschnitt, falls ein PNG unter file:// nicht auslesbar ist
      const actor = (key, facing) => ({
        sprite: SpriteEngine.actorFrame(SpriteEngine.get(key), 'idle', facing, 0),
        gen: SpriteEngine.actorFrame(SpriteEngine.original(key), 'idle', facing, 0),
      });
      const objFrame = (sh) => (sh && sh.frame ? sh.frame(sh.has('idle') ? 'idle' : 'closed', 0) : null);

      const groups = [
        { name: 'Start & Gegner', items: [Object.assign({ kind: 'start', type: null, name: 'Spielerstart' }, actor('char:wanderer', 'down'))] },
        { name: 'Objekte', items: [] },
        { name: 'Dorfbewohner', items: [] },
      ];
      for (const [k, t] of Object.entries(types.enemies || {})) {
        groups[0].items.push(Object.assign({ kind: 'enemy', type: k, name: t.name || k }, actor('enemy:' + k, 'right')));
      }
      for (const [k, t] of Object.entries(types.objects || {})) {
        const key = 'obj:' + (t.sprite || k);
        const c = objFrame(SpriteEngine.get(key)), g = objFrame(SpriteEngine.original(key));
        groups[1].items.push({ kind: 'object', type: k, name: t.name || k, readable: !!t.readable, sprite: c ? { canvas: c } : null, gen: g ? { canvas: g } : null });
      }
      for (const [k, t] of Object.entries(types.npcs || {})) {
        groups[2].items.push(Object.assign({ kind: 'npc', type: k, name: t.name || k }, actor('npc:' + k, 'down')));
      }

      for (const group of groups) {
        if (!group.items.length) continue;
        const h = document.createElement('h3');
        h.textContent = group.name;
        host.appendChild(h);
        const grid = document.createElement('div');
        grid.className = 'swatches';
        for (const it of group.items) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'swatch entity ' + it.kind;
          b.dataset.kind = it.kind;
          b.dataset.type = it.type || '';
          const hint = it.kind === 'npc' || it.readable ? ' – Text im Auswahl-Panel änderbar' : '';
          b.title = `${it.name}${it.type ? ' (' + it.type + ')' : ''} – zum Platzieren klicken${hint}`;
          const src = it.sprite ? it.sprite.canvas : null;
          const gen = it.gen ? it.gen.canvas : null;
          let crop = src ? opaqueBounds(src) : null;
          if (src && !crop && gen && gen.width === src.width && gen.height === src.height) crop = opaqueBounds(gen);
          b.appendChild(thumb(src, 40, crop));
          if (it.kind === 'npc' || it.readable) {
            const tag = document.createElement('span');
            tag.className = 'tag talk';
            tag.textContent = '✎';
            b.appendChild(tag);
          }
          const label = document.createElement('span');
          label.className = 'label';
          label.textContent = it.name;
          b.appendChild(label);
          b.addEventListener('click', () => {
            State.entityBrush = { kind: it.kind, type: it.type };
            State.tool = 'entity';
            State.emit('ui');
          });
          grid.appendChild(b);
        }
        host.appendChild(grid);
      }
      TilePalette.updateActive();
    },

    updateActive() {
      document.querySelectorAll('#tile-palette .swatch').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.tile) === State.tileId && ['brush', 'fill'].includes(State.tool));
      });
      document.querySelectorAll('#entity-palette .swatch').forEach((b) => {
        const br = State.entityBrush;
        b.classList.toggle('active', State.tool === 'entity' && b.dataset.kind === br.kind && (b.dataset.type || null) === (br.type || null));
      });
    },
  };

  Eboria.Editor.TilePalette = TilePalette;
})();

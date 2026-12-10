/*
 * AssetExport – schreibt die GENERIERTEN Grafiken als PNG-Raster plus
 * assets/manifest.js. Wird von tools/export-assets.html verwendet.
 *
 * Wichtig: Auf der Export-Seite werden keine PNGs geladen. Die Canvases bleiben
 * dadurch "untainted", und toDataURL funktioniert auch unter file://.
 */
(function () {
  'use strict';

  const { C, SpriteEngine, Tileset } = Eboria.Shared;
  const T = C.TILE;
  const OY = 16; // Überhang über der Kachel

  const FOLDERS = { char: 'sprites/characters', enemy: 'sprites/enemies', npc: 'sprites/npcs', obj: 'sprites/objects', icon: 'ui', fx: 'fx' };

  function splitKey(key) {
    const i = key.indexOf(':');
    return { prefix: key.slice(0, i), name: key.slice(i + 1) };
  }
  function pathFor(key) {
    const { prefix, name } = splitKey(key);
    return 'assets/' + (FOLDERS[prefix] || 'misc') + '/' + name + '.png';
  }
  function makeCanvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, w); cv.height = Math.max(1, h);
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return [cv, ctx];
  }
  function pngBytes(cv) {
    const b64 = cv.toDataURL('image/png').split(',')[1];
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  const q = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";

  /* ---------------- Raster ---------------- */

  // d = Dichte (1 normal, 2 HD): gleiche Raster, d-fache Pixelmaße
  function sheetGrid(sheet, d) {
    const names = Object.keys(sheet.anims).filter((n) => sheet.anims[n].length);
    const cols = Math.max(1, ...names.map((n) => sheet.anims[n].length));
    const [cv, ctx] = makeCanvas(cols * sheet.frameW * d, names.length * sheet.frameH * d);
    const anims = {};
    names.forEach((n, row) => {
      sheet.anims[n].forEach((f, i) => ctx.drawImage(f, i * sheet.frameW * d, row * sheet.frameH * d));
      anims[n] = [row, sheet.anims[n].length];
    });
    return { cv, anims };
  }

  function framesGrid(groups, d) {
    const keys = Object.keys(groups);
    const fw = Math.max(...keys.map((k) => groups[k][0].width));
    const fh = Math.max(...keys.map((k) => groups[k][0].height));
    const cols = Math.max(...keys.map((k) => groups[k].length));
    const [cv, ctx] = makeCanvas(cols * fw, keys.length * fh);
    const rows = {};
    keys.forEach((k, row) => {
      groups[k].forEach((f, i) => ctx.drawImage(f, i * fw, row * fh));
      rows[k] = [row, groups[k].length];
    });
    return { cv, frameW: fw / d, frameH: fh / d, keys: rows };
  }

  function tileGrid(def, d) {
    const set = Tileset.images.get(def.id);
    const forms = Tileset.formsOf(def); // normal | face/top (Mauern) | m0–m15 (verbindende Tiles)
    const cols = Math.max(1, ...forms.map((f) => set[f].length));
    const [cv, ctx] = makeCanvas(cols * T * d, forms.length * (T + OY) * d);
    forms.forEach((form, row) => {
      set[form].forEach((v, c) => {
        const y0 = row * (T + OY) * d;
        if (v.over) ctx.drawImage(v.over, c * T * d, y0 + OY * d - v.over.height);
        ctx.drawImage(v.base, c * T * d, y0 + OY * d);
      });
    });
    return { cv, forms };
  }

  /* ---------------- Manifest-Text ---------------- */

  function manifestText(sprites, tiles, sums) {
    const L = [];
    L.push('/*');
    L.push(' * Asset-Manifest – welche PNG-Datei welche Grafik ersetzt.');
    L.push(' * Erzeugt mit tools/export-assets.html. Raster-Regeln: assets/README.md');
    L.push(' *');
    L.push(' * Eigene Grafik: PNG im gleichen Raster überschreiben – fertig.');
    L.push(' * Mehr oder weniger Frames: Anzahl in `anims` ([zeile, anzahl]) anpassen.');
    L.push(' * Fehlt eine Datei, erzeugt das Spiel die Grafik wie bisher selbst.');
    L.push(' */');
    L.push('Eboria.Data.assetManifest = {');
    L.push('  version: 1,');
    L.push('');
    L.push('  sprites: [');
    for (const s of sprites) {
      if (s.kind === 'image') {
        L.push(`    { key: ${q(s.key)}, kind: 'image', file: ${q(s.file)} },`);
      } else if (s.kind === 'frames') {
        L.push(`    { kind: 'frames', file: ${q(s.file)}, frameW: ${s.frameW}, frameH: ${s.frameH},`);
        L.push('      keys: {');
        for (const [k, [r, n]] of Object.entries(s.keys)) L.push(`        ${q(k)}: [${r}, ${n}],`);
        L.push('      } },');
      } else {
        L.push(`    { key: ${q(s.key)}, kind: 'sheet', file: ${q(s.file)},`);
        L.push(`      frameW: ${s.frameW}, frameH: ${s.frameH}, ox: ${s.ox}, oy: ${s.oy},`);
        L.push('      anims: {');
        for (const [k, [r, n]] of Object.entries(s.anims)) L.push(`        ${k}: [${r}, ${n}],`);
        L.push('      } },');
      }
    }
    L.push('  ],');
    L.push('');
    L.push('  // Zellen 32×48 (oben 16 px Überhang), Spalten = Varianten, Zeilen = forms');
    L.push('  tiles: [');
    for (const t of tiles) {
      L.push(`    { id: ${t.id}, file: ${q(t.file)}, forms: [${t.forms.map(q).join(', ')}] }, // ${t.name}`);
    }
    L.push('  ],');
    if (sums) {
      L.push('');
      L.push('  // Prüfsummen der mitgelieferten Dateien: [normal, assets/hd/]. Daran erkennt das Spiel');
      L.push('  // ausgetauschte PNGs. Beim Austauschen NICHT anpassen.');
      L.push('  hd: {');
      for (const [file, [a, b]] of Object.entries(sums)) L.push(`    ${q(file)}: [${q(a)}, ${q(b)}],`);
      L.push('  },');
    }
    L.push('};');
    L.push('');
    return L.join('\n');
  }

  /* ---------------- ZIP (nur "stored", ohne Kompression) ---------------- */

  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(b) {
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function zip(files) {
    const enc = new TextEncoder();
    const now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const local = [], central = [];
    let offset = 0, cdSize = 0;
    for (const f of files) {
      const name = enc.encode(f.path), data = f.data, crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint16(8, 0, true); h.setUint16(10, time, true); h.setUint16(12, date, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      local.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true);
      c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, time, true); c.setUint16(14, date, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + data.length;
      cdSize += 46 + name.length;
    }
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
    return new Blob([...local, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }

  /* ---------------- Export ---------------- */

  const AssetExport = {
    /**
     * Alle registrierten (generierten) Grafiken als Dateien.
     * @returns {{files: {path:string, data:Uint8Array, canvas?:HTMLCanvasElement, label:string}[]}}
     */
    build() {
      const normal = this.collect(1);
      // Dieselben Generatoren noch einmal in doppelter Dichte
      const { PixelPainter, Sprites, Assets } = Eboria.Shared;
      const hd = PixelPainter.withDensity(2, () => {
        Tileset.init(Eboria.Data.tileset);
        Sprites.ready = false;
        Sprites.init();
        return this.collect(2);
      });
      const sums = {};
      normal.files.forEach((f, i) => {
        sums[f.path] = [Assets.checksum(f.data), Assets.checksum(hd.files[i].data)];
        hd.files[i].path = Assets.hdPath(f.path);
      });
      const text = manifestText(normal.sprites, normal.tiles, sums);
      const files = normal.files.concat(hd.files);
      files.unshift({ path: 'assets/manifest.js', data: new TextEncoder().encode(text), text, label: 'manifest.js' });
      return { files };
    },

    /** Registrierte Grafiken als PNG-Raster in Dichte d einsammeln. */
    collect(d) {
      const files = [];
      const sprites = [];
      const seen = new Set();
      const frameGroups = {}; // 'fx:slash' → { 'fx:slash_down': [...], ... }

      for (const key of SpriteEngine.names()) {
        const v = SpriteEngine.get(key);
        if (!v || seen.has(v)) continue; // Aliase (Gegner = Figur) nur einmal
        seen.add(v);
        if (v instanceof SpriteEngine.Sheet) {
          const g = sheetGrid(v, d);
          const file = pathFor(key);
          sprites.push({ key, kind: 'sheet', file, frameW: v.frameW, frameH: v.frameH, ox: v.ox, oy: v.oy, anims: g.anims });
          files.push({ path: file, canvas: g.cv, label: key });
        } else if (Array.isArray(v)) {
          if (!v.length) continue;
          const group = key.replace(/_[^_:]+$/, '');
          (frameGroups[group] = frameGroups[group] || {})[key] = v;
        } else if (v.getContext) {
          const file = pathFor(key);
          sprites.push({ key, kind: 'image', file });
          files.push({ path: file, canvas: v, label: key });
        }
      }
      for (const [group, members] of Object.entries(frameGroups)) {
        const g = framesGrid(members, d);
        const file = pathFor(group);
        sprites.push({ kind: 'frames', file, frameW: g.frameW, frameH: g.frameH, keys: g.keys });
        files.push({ path: file, canvas: g.cv, label: group });
      }

      const tiles = [];
      for (const def of Tileset.list()) {
        if (!Tileset.images.get(def.id)) continue;
        const g = tileGrid(def, d);
        const file = 'assets/tiles/' + (def.key || 'tile_' + def.id) + '.png';
        tiles.push({ id: def.id, file, forms: g.forms, name: def.name || '' });
        files.push({ path: file, canvas: g.cv, label: 'tile ' + def.id + ' ' + (def.key || '') });
      }

      for (const f of files) f.data = pngBytes(f.canvas);
      return { files, sprites, tiles };
    },

    zip,

    /** Base64 einer Bytefolge (für den Headless-Export). */
    base64(bytes) {
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(s);
    },
  };

  Eboria.Shared.AssetExport = AssetExport;
})();

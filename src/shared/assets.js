/*
 * Assets – lädt die PNG-Grafiken aus assets/ (Liste in assets/manifest.js).
 *
 * Reihenfolge beim Start:
 *   1. generierte Grafiken (Sprites.init, Tileset.init)
 *   2. PNGs aus assets/manifest.js ersetzen sie
 *   3. einzelne `override`/`image`-Einträge in data/ ersetzen sie erneut
 * Fehlt eine Datei oder lädt sie nicht, bleibt die generierte Grafik erhalten.
 *
 * Manifest-Einträge (siehe assets/README.md):
 *   sprites: { key, file, kind:'sheet', frameW, frameH, ox, oy, anims:{ name:[zeile, anzahl] } }
 *            { key, file, kind:'image' }                      Einzelbild
 *            { file, kind:'frames', frameW, frameH, keys:{ key:[zeile, anzahl] } }  Frame-Listen
 *   tiles:   { id, file, forms:['normal'] | ['face','top'] | ['m0',…,'m15'] }  Zellen 32×48,
 *            Spalten = Varianten, Zeilen = Formen (m0–m15 = Nachbarmaske 1=N 2=O 4=S 8=W)
 *   hd:      { '<datei>': [prüfsumme normal, prüfsumme hd] }  siehe loadHd()
 *   Dorfbewohner (npc:<typ>) nutzen das Blatt ihrer Figur (char:<figur>).
 */
(function () {
  'use strict';

  const { SpriteEngine } = Eboria.Shared;

  function framesFromImage(img, frameW, frameH, row, count) {
    const out = [];
    for (let i = 0; i < count; i++) out.push(SpriteEngine.canvasFromImage(img, i * frameW, row * frameH, frameW, frameH));
    return out;
  }

  async function loadSprite(entry, report) {
    const img = await SpriteEngine.loadImage(entry.file);
    if (!img) { report.missing.push(entry.file); return; }
    if (entry.kind === 'image') {
      SpriteEngine.register(entry.key, SpriteEngine.canvasFromImage(img));
    } else if (entry.kind === 'frames') {
      for (const [key, [row, count]] of Object.entries(entry.keys || {})) {
        SpriteEngine.register(key, framesFromImage(img, entry.frameW, entry.frameH, row, count));
      }
    } else {
      SpriteEngine.register(entry.key, SpriteEngine.sheetFromImage(img, entry));
    }
    report.loaded.push(entry.file);
  }

  async function loadTile(entry, report) {
    const { Tileset } = Eboria.Shared;
    if (!Tileset.def(entry.id)) return; // Tile existiert in data/tileset.js nicht (mehr)
    const img = await SpriteEngine.loadImage(entry.file);
    if (!img) { report.missing.push(entry.file); return; }
    Tileset.setImageSheet(entry.id, img, entry.forms);
    report.loaded.push(entry.file);
  }

  /* ---------------- HD ---------------- */

  const hdPath = (file) => file.replace(/^assets\//, 'assets/hd/');

  /** Paare [1×-Canvas, x, y, w, h] eines Eintrags (Koordinaten im 1×-Raster). */
  function framesOf(entry) {
    const { Tileset, C } = Eboria.Shared;
    const out = [];
    const row = (frames, r, w, h) => (frames || []).forEach((c, i) => out.push([c, i * w, r * h, w, h]));
    if (entry.forms) {
      const set = Tileset.images.get(entry.id), T = C.TILE, OY = Tileset.OVERHANG;
      entry.forms.forEach((form, r) => ((set && set[form]) || []).forEach((v, i) => {
        const y = r * (T + OY);
        if (v.over) out.push([v.over, i * T, y, T, OY]);
        out.push([v.base, i * T, y + OY, T, T]);
      }));
    } else if (entry.kind === 'image') {
      const c = SpriteEngine.get(entry.key);
      if (c) out.push([c, 0, 0, c.width, c.height]);
    } else if (entry.kind === 'frames') {
      for (const [key, [r]] of Object.entries(entry.keys || {})) row(SpriteEngine.get(key), r, entry.frameW, entry.frameH);
    } else {
      const sheet = SpriteEngine.get(entry.key);
      if (sheet) for (const [name, [r]] of Object.entries(entry.anims || {})) row(sheet.anims[name], r, sheet.frameW, sheet.frameH);
    }
    return out;
  }

  /** Prüfsumme der Dateibytes (FNV-1a), null = Datei fehlt. */
  async function fileSum(path) {
    try {
      const res = await fetch(path);
      if (!res.ok) return null;
      return Assets.checksum(new Uint8Array(await res.arrayBuffer()));
    } catch (e) { return null; }
  }

  async function loadHdEntry(entry, sums, report) {
    const file = hdPath(entry.file), known = sums[entry.file];
    if (!known) { report.scaled.push(entry.file); return; }
    const [base, hd] = await Promise.all([fileSum(entry.file), fileSum(file)]);
    // Eigene normale PNG schlägt die mitgelieferte HD-Fassung, eigene HD-PNG schlägt alles
    const baseOwn = base !== null && base !== known[0];
    if (hd === null || (baseOwn && hd === known[1])) { report.scaled.push(entry.file); return; }
    const img = await SpriteEngine.loadImage(file);
    if (!img) { report.scaled.push(entry.file); return; }
    for (const [canvas, x, y, w, h] of framesOf(entry)) {
      if ((x + w) * 2 > img.width || (y + h) * 2 > img.height) continue;
      SpriteEngine.setHd(canvas, SpriteEngine.canvasFromImage(img, x * 2, y * 2, w * 2, h * 2));
    }
    report.hd.push(file);
  }

  const Assets = {
    report: { loaded: [], missing: [] },

    checksum(bytes) {
      let h = 0x811c9dc5;
      for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193);
      return (h >>> 0).toString(16).padStart(8, '0');
    },
    hdPath,

    /**
     * HD-Fassungen aus assets/hd/ den geladenen Frames zuordnen. Nur für den
     * PixiJS-Renderer und nur über http (braucht fetch). Wurde eine normale PNG
     * ausgetauscht, wird sie beim Zeichnen per Scale2x verdoppelt.
     */
    async loadHd() {
      const manifest = Eboria.Data.assetManifest, report = { hd: [], scaled: [] };
      if (manifest) {
        const sums = manifest.hd || {};
        await Promise.all([...(manifest.sprites || []), ...(manifest.tiles || [])].map((e) => loadHdEntry(e, sums, report).catch((err) => {
          console.warn('[Assets] HD', e.file, err); report.scaled.push(e.file);
        })));
      }
      console.info(`[Assets] ${report.hd.length} HD-PNGs` + (report.scaled.length ? `, ${report.scaled.length} verdoppelt: ${report.scaled.join(', ')}` : ''));
      this.hdReport = report;
      return report;
    },

    /** Alle PNGs laden. Wirft nie; Fehler landen in der Konsole. */
    async load() {
      const { Tileset, Sprites } = Eboria.Shared;
      const manifest = Eboria.Data.assetManifest;
      const report = { loaded: [], missing: [] };
      if (manifest) {
        const jobs = [];
        for (const e of manifest.sprites || []) jobs.push(loadSprite(e, report).catch((err) => console.error('[Assets]', e.file, err)));
        for (const e of manifest.tiles || []) jobs.push(loadTile(e, report).catch((err) => console.error('[Assets]', e.file, err)));
        await Promise.all(jobs);
        Sprites.relinkAliases();
      } else {
        console.info('[Assets] Kein assets/manifest.js gefunden – nutze generierte Grafiken.');
      }
      try {
        await Promise.all([Tileset.applyOverrides(), Sprites.applyOverrides()]);
        Sprites.relinkAliases();
      } catch (err) { console.error('[Assets] Override fehlgeschlagen:', err); }
      this.report = report;
      if (manifest) {
        console.info(`[Assets] ${report.loaded.length} PNGs geladen` + (report.missing.length ? `, ${report.missing.length} fehlen (generierte Grafik verwendet)` : ''));
      }
      return report;
    },
  };

  Eboria.Shared.Assets = Assets;
})();

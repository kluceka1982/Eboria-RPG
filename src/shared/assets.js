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

  const Assets = {
    report: { loaded: [], missing: [] },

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

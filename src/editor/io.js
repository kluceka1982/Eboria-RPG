/*
 * Import/Export und Speichern:
 *  - Export .json  (versioniertes Format „eboria-world“, lädt im Spiel per Taste L)
 *  - Export world.js (ersetzt die Beispielwelt data/world.js → Standardkarte des Spiels)
 *  - Import .json  (mit Prüfung und verständlichen Fehlermeldungen)
 *  - LocalStorage-Arbeitsstand und „Im Spiel testen“
 */
(function () {
  'use strict';

  const { C, Util, MapSchema } = Eboria.Shared;
  const State = Eboria.Editor.State;

  function status(text, cls) {
    const el = document.getElementById('status');
    if (!el) return;
    el.textContent = text;
    el.className = cls || '';
  }

  /** Exportierbare, bereinigte Kopie (prüft vorher und fragt bei Problemen nach). */
  function exportable() {
    const res = MapSchema.validate(State.world);
    if (!res.ok) { alert('Export nicht möglich:\n\n' + res.errors.join('\n')); return null; }
    const analysis = MapSchema.analyzeConnections(State.world);
    const errors = analysis.issues.filter((i) => i.level === 'error');
    if (errors.length && !confirm(`Es gibt ${errors.length} Fehler (z. B. „${errors[0].msg}“).\nUngültige Ausgänge werden beim Export entfernt. Trotzdem exportieren?`)) return null;
    const w = res.world;
    w.meta.modified = new Date().toISOString();
    return w;
  }

  const IO = {
    init() {
      // Spiel-Fenster (index.html?source=editor) kann den Stand per postMessage anfordern
      window.addEventListener('message', (ev) => {
        if (!ev.data || ev.data.type !== 'eboria-request-world' || !ev.source) return;
        try { ev.source.postMessage({ type: 'eboria-world', world: Util.deepClone(State.world) }, '*'); } catch (e) { /* ignorieren */ }
      });
      State.on((reason) => {
        if (reason === 'saved') {
          const t = State.lastSaved ? State.lastSaved.toLocaleTimeString() : '';
          status(State.saveOk ? `Lokal gespeichert ${t}` : 'Speichern im Browser nicht möglich – bitte als JSON exportieren!', State.saveOk ? 'ok' : 'error');
        }
      });
    },

    exportJSON() {
      const w = exportable();
      if (!w) return;
      const name = Util.slugify(w.meta.name || 'welt') + '.json';
      Util.downloadText(name, Util.prettyJSON(w) + '\n', 'application/json');
      status('Exportiert: ' + name, 'ok');
    },

    exportWorldJs() {
      const w = exportable();
      if (!w) return;
      const text = `/*
 * Welt im Format „eboria-world“ v${C.FORMAT_VERSION} (siehe docs/MAP_FORMAT.md).
 * Erzeugt vom Eboria-Karteneditor am ${new Date().toLocaleString()}.
 * Diese Datei als data/world.js speichern, um sie zur Standardkarte des Spiels zu machen.
 */
Eboria.Data.defaultWorld = ${Util.prettyJSON(w)};
`;
      Util.downloadText('world.js', text, 'text/javascript');
      status('Exportiert: world.js – nach data/world.js kopieren', 'ok');
    },

    async importJSON() {
      let f;
      try { f = await Util.pickTextFile('.json,application/json'); } catch (e) { return; }
      const res = MapSchema.parse(f.text, { keepInvalidExits: true });
      if (!res.ok) {
        alert(`„${f.name}“ konnte nicht importiert werden:\n\n` + res.errors.join('\n'));
        status('Import fehlgeschlagen', 'error');
        return;
      }
      State.replaceWorld(res.world);
      if (res.warnings.length) alert(`„${f.name}“ importiert – mit ${res.warnings.length} Hinweis(en):\n\n` + res.warnings.slice(0, 15).join('\n'));
      status('Importiert: ' + f.name, 'ok');
    },

    save() { State.autosave.flush(); },

    newWorld() {
      if (!confirm('Neue, leere Welt anlegen? (Der aktuelle Stand kann mit Strg+Z wiederhergestellt werden.)')) return;
      State.replaceWorld(MapSchema.createEmptyWorld('Neue Welt'));
      status('Neue Welt angelegt', 'ok');
    },

    loadSample() {
      if (!Eboria.Data.defaultWorld) { alert('data/world.js fehlt.'); return; }
      if (!confirm('Beispielwelt laden? (Der aktuelle Stand kann mit Strg+Z wiederhergestellt werden.)')) return;
      const res = MapSchema.validate(Eboria.Data.defaultWorld, { keepInvalidExits: true });
      if (!res.ok) { alert(res.errors.join('\n')); return; }
      State.replaceWorld(res.world);
      status('Beispielwelt geladen', 'ok');
    },

    testInGame() {
      State.autosave.flush();
      const url = 'index.html?source=editor&room=' + encodeURIComponent(State.roomId);
      const win = window.open(url, 'eboria-game');
      if (!win) status('Pop-up blockiert – index.html?source=editor manuell öffnen', 'error');
    },
  };

  Eboria.Editor.IO = IO;
})();

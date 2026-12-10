/*
 * Einstiegspunkt des Spiels.
 *  1. Grafiken erzeugen (Tileset, Sprites)
 *  2. Kartenquelle wählen:
 *       index.html                      → Beispielwelt aus data/world.js
 *       index.html?source=editor        → Arbeitsstand des Editors (LocalStorage
 *                                         oder per postMessage vom Editor-Fenster)
 *       index.html?source=editor&room=x → Start in Raum x (zum Testen)
 *       Taste L / Button                → exportierte .json-Datei wählen
 *  3. Daten prüfen (MapSchema) – bei Fehlern Fehlerbildschirm statt Absturz
 *  4. Ganzzahlige Skalierung an Fenstergröße anpassen
 *
 * Gezeichnet wird in HD mit PixiJS; geht das nicht (file://, kein WebGL,
 * ?renderer=canvas), übernimmt die klassische Canvas-Darstellung.
 */
(function () {
  'use strict';

  const { C, Tileset, Sprites, MapSchema, Storage, Util } = Eboria.Shared;

  function $(id) { return document.getElementById(id); }

  /** Ganzzahlig skalieren – in echten Gerätepixeln (berücksichtigt Windows-Skalierung). */
  function fitCanvas(renderer) {
    const canvas = renderer.canvas;
    const dpr = window.devicePixelRatio || 1;
    const bar = $('toolbar');
    const availW = window.innerWidth;
    const availH = window.innerHeight - (bar ? bar.offsetHeight : 0) - 8;
    const scale = Math.max(1, Math.floor(Math.min((availW * dpr) / C.VIEW_W, (availH * dpr) / C.VIEW_H)));
    canvas.style.width = (C.VIEW_W * scale) / dpr + 'px';
    canvas.style.height = (C.VIEW_H * scale) / dpr + 'px';
    renderer.resize(scale);
    const info = $('scale-info');
    if (info) {
      const hd = renderer.label === 'HD';
      info.textContent = hd ? `HD ${C.VIEW_W * 2}×${C.VIEW_H * 2}` : `Klassisch ${C.VIEW_W}×${C.VIEW_H} · ${scale}×`;
      info.title = hd ? '' : 'HD-Grafik nicht aktiv: ' + renderer.reason;
    }
  }

  /** Canvas-Element ersetzen: Es behält für immer die Kontextart, mit der es begonnen hat. */
  function freshCanvas() {
    const old = $('game'), cv = old.cloneNode(false);
    old.replaceWith(cv);
    return cv;
  }

  function classicRenderer(canvas, reason) {
    const r = new Eboria.Game.Renderer(canvas);
    r.reason = reason;
    console.info('[Grafik] Klassische Canvas-Darstellung:', reason);
    return r;
  }

  async function createRenderer(onLost) {
    const reason = Eboria.Shared.PixiScene.unavailable();
    if (reason) return classicRenderer($('game'), reason + (location.protocol === 'file:' ? ' – für HD „Eboria starten.cmd“ verwenden' : ''));
    try {
      return await Eboria.Game.PixiRenderer.create($('game'), onLost);
    } catch (e) {
      console.warn('[Grafik] HD nicht möglich:', e);
      return classicRenderer(freshCanvas(), e.message);
    }
  }

  function report(res, label) {
    const box = $('messages');
    if (!box) return;
    box.innerHTML = '';
    const add = (cls, text) => { const li = document.createElement('li'); li.className = cls; li.textContent = text; box.appendChild(li); };
    if (res.errors.length) res.errors.forEach((m) => add('err', m));
    res.warnings.forEach((m) => add('warn', m));
    box.hidden = !box.children.length;
    if (res.warnings.length) console.warn('[Karte] Warnungen (' + label + '):', res.warnings);
    if (res.errors.length) console.error('[Karte] Fehler (' + label + '):', res.errors);
  }

  async function boot() {
    try {
      Tileset.init(Eboria.Data.tileset);
      Sprites.init();
    } catch (e) {
      console.error(e);
      document.body.insertAdjacentHTML('afterbegin', `<p class="fatal">Grafiken konnten nicht erzeugt werden: ${e.message}</p>`);
      return;
    }
    // PNGs aus assets/ laden, BEVOR Entities ihre Sheets übernehmen
    await Eboria.Shared.Assets.load();

    let game = null;
    const focus = () => $('game').focus();
    const renderer = await createRenderer(() => {
      // Grafikkontext verloren (Treiber, Energiesparen): klassisch weiterspielen
      if (!game) return;
      game.renderer = classicRenderer(freshCanvas(), 'Grafikkontext verloren');
      fitCanvas(game.renderer);
      focus();
    });
    game = new Eboria.Game.Game(renderer);
    const params = new URLSearchParams(location.search);
    const startRoom = params.get('room');

    function load(raw, label, opts) {
      const res = MapSchema.validate(raw);
      report(res, label);
      if (!res.ok) { game.showError(res.errors); return false; }
      try {
        game.loadWorld(res.world, Object.assign({ startRoom }, opts));
        game.showToast(label + (res.warnings.length ? ` (${res.warnings.length} Warnungen)` : ''), null, 2.5);
        $('source-info').textContent = label;
        return true;
      } catch (e) {
        console.error(e);
        game.showError(['Interner Fehler beim Laden: ' + e.message]);
        return false;
      }
    }

    function loadDefault() {
      if (!Eboria.Data.defaultWorld) { game.showError(['data/world.js fehlt oder enthält keine Welt (Eboria.Data.defaultWorld).']); return; }
      load(Eboria.Data.defaultWorld, 'Beispielwelt');
    }

    async function loadFile() {
      try {
        const f = await Util.pickTextFile('.json,application/json');
        const res = MapSchema.parse(f.text);
        report(res, f.name);
        if (!res.ok) { game.showError(res.errors); return; }
        game.loadWorld(res.world, {});
        game.showToast('Geladen: ' + f.name, null, 2.5);
        $('source-info').textContent = f.name;
      } catch (e) {
        if (e && e.message !== 'Keine Datei gewählt.') game.showError([e.message]);
      }
    }

    function loadFromEditor() {
      // Testläufe aus dem Editor starten mit leerer Karte und speichern nichts
      const editorOpts = { persistDiscovery: false };
      const raw = Storage.load(C.STORAGE_WORLD);
      if (raw) { load(raw, 'Editor-Stand', editorOpts); return; }
      // Fallback: Daten direkt vom Editor-Fenster anfordern (z. B. wenn der
      // Browser LocalStorage zwischen file://-Seiten nicht teilt)
      if (window.opener) {
        let done = false;
        window.addEventListener('message', (ev) => {
          const d = ev.data;
          if (done || !d || d.type !== 'eboria-world' || !d.world) return;
          done = true;
          load(d.world, 'Editor-Stand', editorOpts);
        });
        try { window.opener.postMessage({ type: 'eboria-request-world' }, '*'); } catch (e) { /* ignorieren */ }
        setTimeout(() => { if (!done) game.showError(['Kein Editor-Stand gefunden. Im Editor „Im Spiel testen“ verwenden oder eine exportierte .json laden.']); }, 1500);
      } else {
        game.showError(['Kein Editor-Stand im Browser-Speicher gefunden. Öffne den Editor und klicke „Im Spiel testen“ – oder lade eine exportierte .json (Taste L).']);
      }
    }

    game.onRequestLoadFile = loadFile;
    game.onRequestDefault = loadDefault;

    $('btn-load').addEventListener('click', () => { loadFile(); focus(); });
    $('btn-default').addEventListener('click', () => { history.replaceState(null, '', location.pathname); loadDefault(); focus(); });
    $('btn-restart').addEventListener('click', () => { if (game.world) { game.newGame({ resetDiscovery: true }); game.showToast('Neustart – Karte zurückgesetzt', null, 2.2); } focus(); });

    if (params.get('source') === 'editor') loadFromEditor();
    else loadDefault();

    fitCanvas(game.renderer);
    window.addEventListener('resize', () => fitCanvas(game.renderer));
    game.start();
    focus();

    window.EboriaGame = game; // zum Debuggen in der Konsole
  }

  window.addEventListener('DOMContentLoaded', boot);
})();

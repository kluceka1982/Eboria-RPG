/*
 * Kleine Hilfsfunktionen ohne Abhängigkeiten.
 */
(function () {
  'use strict';

  const U = {};

  U.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

  /** Achsenparallele Rechtecke {x,y,w,h} überlappen? */
  U.rectsOverlap = (a, b) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  /** Deterministischer Zufallsgenerator (mulberry32). Liefert Funktion → [0,1). */
  U.rng = function (seed) {
    let s = (seed >>> 0) || 1;
    const f = function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (lo, hi) => lo + f() * (hi - lo);
    f.int = (lo, hi) => Math.floor(lo + f() * (hi - lo + 1));
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    return f;
  };

  /** Ganzzahliger Hash für Kachel-Positionen (Variantenwahl). */
  U.hash2 = function (x, y, seed) {
    let h = (x * 374761393 + y * 668265263 + (seed | 0) * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  };

  U.deepClone = (obj) => JSON.parse(JSON.stringify(obj));

  let uidCounter = 0;
  U.uid = (prefix) =>
    (prefix || 'id') + '_' + Date.now().toString(36).slice(-4) + (uidCounter++).toString(36) +
    Math.floor(Math.random() * 1296).toString(36);

  /** Name → technische ID (Kleinbuchstaben, Umlaute ersetzt). */
  U.slugify = function (text) {
    return String(text || '')
      .toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'raum';
  };

  U.debounce = function (fn, ms) {
    let timer = null;
    const d = function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
    d.flush = function (...args) { clearTimeout(timer); fn.apply(this, args); };
    return d;
  };

  /** Text als Datei herunterladen (funktioniert auch unter file://). */
  U.downloadText = function (filename, text, mime) {
    const blob = new Blob([text], { type: mime || 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 0);
  };

  /** Datei über einen versteckten <input type=file> wählen und als Text lesen. */
  U.pickTextFile = function (accept) {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = accept || '.json,application/json';
      input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        if (!file) { reject(new Error('Keine Datei gewählt.')); return; }
        const reader = new FileReader();
        reader.onload = () => resolve({ name: file.name, text: String(reader.result) });
        reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
        reader.readAsText(file);
      });
      input.click();
    });
  };

  /**
   * JSON hübsch formatieren, aber Zahlen-Arrays (Tile-Zeilen) einzeilig lassen,
   * damit exportierte Karten lesbar bleiben.
   */
  U.prettyJSON = function (obj) {
    return JSON.stringify(obj, null, 2).replace(
      /\[\s*(-?\d+(?:\s*,\s*-?\d+)*)\s*\]/g,
      (m, nums) => '[' + nums.replace(/\s+/g, '') + ']'
    );
  };

  Eboria.Shared.Util = U;
})();

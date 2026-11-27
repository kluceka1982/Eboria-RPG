/*
 * Eboria – globaler Namespace.
 * Alle Module registrieren sich hier, damit das Projekt ohne Build-Schritt
 * und ohne ES-Module direkt per Doppelklick (file://) läuft.
 * Ladereihenfolge: siehe index.html bzw. editor.html.
 */
(function (global) {
  'use strict';
  const Eboria = global.Eboria || {};
  Eboria.Shared = Eboria.Shared || {}; // gemeinsamer Code (Spiel + Editor)
  Eboria.Game = Eboria.Game || {};     // nur Spiel
  Eboria.Editor = Eboria.Editor || {}; // nur Editor
  Eboria.Data = Eboria.Data || {};     // reine Daten (Tileset, Typen, Welt)
  global.Eboria = Eboria;
})(typeof window !== 'undefined' ? window : globalThis);

/*
 * LocalStorage-Wrapper. Jeder Zugriff ist abgesichert, weil LocalStorage
 * in privaten Fenstern oder bei file:// je nach Browser fehlen kann.
 */
(function () {
  'use strict';

  const Storage = {
    available() {
      try {
        const k = '__eboria_test__';
        window.localStorage.setItem(k, '1');
        window.localStorage.removeItem(k);
        return true;
      } catch (e) {
        return false;
      }
    },

    /** Liest JSON; liefert null bei Fehler oder fehlendem Eintrag. */
    load(key) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw == null ? null : JSON.parse(raw);
      } catch (e) {
        console.warn('[Storage] Laden fehlgeschlagen:', key, e);
        return null;
      }
    },

    /** Speichert JSON; liefert true bei Erfolg. */
    save(key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        console.warn('[Storage] Speichern fehlgeschlagen:', key, e);
        return false;
      }
    },

    remove(key) {
      try { window.localStorage.removeItem(key); } catch (e) { /* ignorieren */ }
    },
  };

  Eboria.Shared.Storage = Storage;
})();

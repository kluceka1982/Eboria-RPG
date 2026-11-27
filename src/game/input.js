/*
 * Tastatureingabe. Übersetzt Tasten (KeyboardEvent.code) über Config.keys in
 * Aktionen. Für die 4-Richtungs-Bewegung gilt: die zuletzt gedrückte, noch
 * gehaltene Richtung gewinnt (Richtungs-Stack).
 */
(function () {
  'use strict';

  const MOVE = ['up', 'down', 'left', 'right'];

  class Input {
    constructor(config) {
      this.codeToAction = new Map();
      for (const [action, codes] of Object.entries(config.keys)) {
        for (const code of codes) {
          if (!this.codeToAction.has(code)) this.codeToAction.set(code, []);
          this.codeToAction.get(code).push(action);
        }
      }
      this.down = new Set();
      this.pressed = new Set();
      this.heldCodes = new Set();
      this.dirStack = [];
      this._onDown = this._onDown.bind(this);
      this._onUp = this._onUp.bind(this);
      this._onBlur = () => this.reset();
    }

    attach(target) {
      target.addEventListener('keydown', this._onDown);
      target.addEventListener('keyup', this._onUp);
      window.addEventListener('blur', this._onBlur);
    }

    detach(target) {
      target.removeEventListener('keydown', this._onDown);
      target.removeEventListener('keyup', this._onUp);
      window.removeEventListener('blur', this._onBlur);
    }

    _onDown(e) {
      const actions = this.codeToAction.get(e.code);
      if (!actions) return;
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      e.preventDefault(); // z. B. kein Scrollen mit Leertaste/Pfeilen
      this.heldCodes.add(e.code);
      for (const a of actions) {
        if (!this.down.has(a)) this.pressed.add(a);
        this.down.add(a);
        if (MOVE.includes(a)) {
          this.dirStack = this.dirStack.filter((d) => d !== a);
          this.dirStack.push(a);
        }
      }
    }

    _onUp(e) {
      const actions = this.codeToAction.get(e.code);
      if (!actions) return;
      this.heldCodes.delete(e.code);
      for (const a of actions) {
        // Aktion bleibt aktiv, falls eine zweite Taste derselben Aktion noch gehalten wird
        const stillHeld = Array.from(this.heldCodes).some((code) => (this.codeToAction.get(code) || []).includes(a));
        if (!stillHeld) {
          this.down.delete(a);
          this.dirStack = this.dirStack.filter((d) => d !== a);
        }
      }
    }

    isDown(action) { return this.down.has(action); }
    wasPressed(action) { return this.pressed.has(action); }

    /** Aktuelle Bewegungsrichtung ('up'|'down'|'left'|'right') oder null. */
    moveDir() {
      for (let i = this.dirStack.length - 1; i >= 0; i--) if (this.down.has(this.dirStack[i])) return this.dirStack[i];
      return null;
    }

    /** Am Ende jedes Logik-Schritts aufrufen. */
    endFrame() { this.pressed.clear(); }

    reset() { this.down.clear(); this.pressed.clear(); this.heldCodes.clear(); this.dirStack = []; }
  }

  Eboria.Game.Input = Input;
})();

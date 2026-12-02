/*
 * Gegnerverhalten als Registry. Jedes Verhalten liefert die gewünschte
 * Geschwindigkeit {x, y} in px/s; Bewegung + Kollision übernimmt game.js.
 * Neues Verhalten: EnemyAI.behaviors.meinVerhalten = (enemy, dt, game) => ({x, y})
 * und in data/entity-types.js als `behavior` eintragen.
 */
(function () {
  'use strict';

  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

  const behaviors = {
    /** Zufälliges Umherstreifen mit Pausen; bei Wandkontakt neue Richtung. */
    wander(e, dt) {
      const s = e.ai;
      s.t = (s.t || 0) - dt;
      if (s.t <= 0 || s.bumped) {
        s.bumped = false;
        if (Math.random() < 0.3) { s.dir = null; s.t = 0.5 + Math.random() * 1.0; }
        else { s.dir = DIRS[Math.floor(Math.random() * DIRS.length)]; s.t = 0.8 + Math.random() * 1.6; }
      }
      if (!s.dir) return { x: 0, y: 0 };
      return { x: s.dir[0] * e.type.speed, y: s.dir[1] * e.type.speed };
    },

    /**
     * Gemächliches Schlendern für Dorfbewohner: nur gerade Richtungen, lange
     * Pausen, und nie weiter als `leash` Tiles vom Heimatpunkt entfernt.
     */
    stroll(e, dt) {
      const s = e.ai;
      const leash = (e.type.leash || 3) * 32;
      const hx = e.home ? e.home.x - e.x : 0, hy = e.home ? e.home.y - e.y : 0;
      const far = Math.hypot(hx, hy) > leash;
      s.t = (s.t || 0) - dt;
      if (s.t <= 0 || s.bumped || (far && !s.homing)) {
        s.bumped = false;
        s.homing = far;
        if (far) {
          // zurück Richtung Heimat (dominante Achse)
          s.dir = Math.abs(hx) > Math.abs(hy) ? [Math.sign(hx), 0] : [0, Math.sign(hy)];
          s.t = 0.6 + Math.random() * 0.6;
        } else if (Math.random() < 0.55) { s.dir = null; s.t = 1.2 + Math.random() * 2.4; }
        else { s.dir = DIRS[Math.floor(Math.random() * 4)]; s.t = 0.7 + Math.random() * 1.3; }
      }
      if (!s.dir) return { x: 0, y: 0 };
      return { x: s.dir[0] * e.type.speed, y: s.dir[1] * e.type.speed };
    },

    /** Verfolgt den Spieler innerhalb der Sichtweite, sonst Umherstreifen. */
    chase(e, dt, game) {
      const p = game.player;
      const s = e.ai;
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      const sight = e.type.sight || 140;
      if (!p.dead && dist < sight) s.alert = true;
      else if (dist > sight * 1.7) s.alert = false;
      if (s.alert && dist > 2) {
        // leichtes Schlingern wirkt lebendiger
        s.wob = (s.wob || Math.random() * 6) + dt * 3;
        const wx = Math.sin(s.wob) * 0.25;
        const nx = dx / dist + (-dy / dist) * wx, ny = dy / dist + (dx / dist) * wx;
        const n = Math.hypot(nx, ny) || 1;
        return { x: (nx / n) * e.type.speed, y: (ny / n) * e.type.speed };
      }
      return behaviors.wander(e, dt, game);
    },
  };

  const EnemyAI = {
    behaviors,
    update(e, dt, game) {
      const fn = behaviors[e.type.behavior] || behaviors.wander;
      return fn(e, dt, game);
    },
  };

  Eboria.Game.EnemyAI = EnemyAI;
})();

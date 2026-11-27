/*
 * Kampfsystem: Angriffsphasen, Trefferzonen, Schaden, Rückstoß, i-Frames.
 *
 * Ein Angriff durchläuft startup → active → recovery (Zeiten aus Config.attacks).
 * Nur in der active-Phase erzeugt er eine Trefferzone vor dem Spieler; jedes
 * Ziel wird pro Angriff höchstens einmal getroffen.
 */
(function () {
  'use strict';

  const { Util } = Eboria.Shared;

  const Combat = {
    startAttack(p, def) {
      if (p.attack || p.knockT > 0) return false;
      p.attack = { def, t: 0, phase: 'startup', hit: new Set() };
      return true;
    },

    updateAttack(p, dt) {
      const a = p.attack;
      if (!a) return;
      a.t += dt;
      const d = a.def;
      if (a.t < d.startup) a.phase = 'startup';
      else if (a.t < d.startup + d.active) a.phase = 'active';
      else if (a.t < d.startup + d.active + d.recovery) a.phase = 'recovery';
      else p.attack = null;
    },

    /** Trefferzone vor dem Spieler (abhängig von der Blickrichtung). */
    attackBox(p) {
      const d = p.attack.def;
      const cy = p.y - 15;
      switch (p.facing) {
        case 'right': return { x: p.x + 2, y: cy - d.width / 2, w: d.reach, h: d.width };
        case 'left':  return { x: p.x - 2 - d.reach, y: cy - d.width / 2, w: d.reach, h: d.width };
        case 'down':  return { x: p.x - d.width / 2, y: p.y - 10, w: d.width, h: d.reach };
        default:      return { x: p.x - d.width / 2, y: p.y - 22 - d.reach, w: d.width, h: d.reach };
      }
    },

    /**
     * Treffer anwenden. Rückstoß zeigt vom Angreifer weg.
     * @returns {boolean} true, wenn das Ziel dadurch besiegt wurde
     */
    applyHit(target, fromX, fromY, damage, knockback, invuln, knockTime, resist) {
      let dx = target.x - fromX, dy = target.y - fromY;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const k = knockback * (1 - (resist || 0));
      target.hp -= damage;
      target.kvx = dx * k; target.kvy = dy * k;
      target.knockT = knockTime;
      target.invuln = invuln;
      target.flash = 0.12;
      return target.hp <= 0;
    },

    /** Alle Kampf-Interaktionen eines Logik-Schritts auflösen. */
    resolve(game) {
      const cfg = game.config;
      const p = game.player;
      // 1) Schwert gegen Gegner und Truhen
      if (p.attack && p.attack.phase === 'active') {
        const box = Combat.attackBox(p);
        const d = p.attack.def;
        for (const e of game.enemies) {
          if (e.dead || e.invuln > 0 || p.attack.hit.has(e)) continue;
          if (!Util.rectsOverlap(box, e.hurtBox())) continue;
          p.attack.hit.add(e);
          const killed = Combat.applyHit(e, p.x, p.y - 8, d.damage, d.knockback, cfg.combat.enemyInvuln, cfg.combat.enemyKnockTime, e.type.knockbackResist);
          game.onEnemyHit(e, killed);
        }
        for (const o of game.objects) {
          if (!o.type.hittable || o.opened || p.attack.hit.has(o)) continue;
          if (!Util.rectsOverlap(box, o.hitZone())) continue;
          p.attack.hit.add(o);
          game.onObjectHit(o);
        }
      }
      // 2) Gegnerkontakt verletzt den Spieler
      if (p.invuln <= 0 && !p.dead) {
        const pb = p.box();
        for (const e of game.enemies) {
          if (e.dead || e.knockT > 0) continue;
          const eb = e.box();
          const shrink = { x: eb.x + 2, y: eb.y - 6, w: eb.w - 4, h: eb.h + 6 };
          if (!Util.rectsOverlap(pb, shrink)) continue;
          const killed = Combat.applyHit(p, e.x, e.y, e.type.damage, cfg.player.knockback, cfg.player.invulnTime, cfg.player.knockTime, 0);
          if (p.attack) p.attack = null;
          game.onPlayerHit(e, killed);
          break;
        }
      }
    },
  };

  Eboria.Game.Combat = Combat;
})();

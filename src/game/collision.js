/*
 * Kollision: achsengetrennte Bewegung von Hitboxen gegen das Tile-Raster
 * und gegen feste Objekte (Truhen, Kohlebecken).
 *
 * Ablauf je Achse: bewegen → bei Überlappung schrittweise zurück, bis frei.
 * Große Bewegungen werden in Teilschritte (max. 4 px) zerlegt, damit nichts
 * durch Wände „tunnelt“ – auch nicht bei Rückstoß.
 *
 * Kontext: { room, solids:[{x,y,w,h,owner}], exits:{north,…}, canExit:boolean }
 * Raumränder sind blockiert, außer es gibt dort einen Ausgang und canExit ist true.
 */
(function () {
  'use strict';

  const { C, Tileset, Util } = Eboria.Shared;
  const T = C.TILE;

  const Collision = {
    /** Ist Tile (tx,ty) für diesen Kontext blockiert? */
    tileBlocked(ctx, tx, ty) {
      const room = ctx.room;
      const outX = tx < 0 || tx >= room.width;
      const outY = ty < 0 || ty >= room.height;
      if (outX && outY) return true;
      if (outX || outY) {
        if (!ctx.canExit) return true;
        const dir = tx < 0 ? 'west' : tx >= room.width ? 'east' : ty < 0 ? 'north' : 'south';
        return !ctx.exits || !ctx.exits[dir];
      }
      return Tileset.isSolid(room.tiles[ty][tx]);
    },

    /** Überlappt die Box ein blockiertes Tile oder ein festes Objekt? */
    boxBlocked(ctx, box, self) {
      const tx0 = Math.floor(box.x / T), tx1 = Math.floor((box.x + box.w - 0.001) / T);
      const ty0 = Math.floor(box.y / T), ty1 = Math.floor((box.y + box.h - 0.001) / T);
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          if (Collision.tileBlocked(ctx, tx, ty)) return true;
        }
      }
      if (ctx.solids) {
        for (const s of ctx.solids) {
          if (s.owner !== self && Util.rectsOverlap(box, s)) return true;
        }
      }
      return false;
    },

    _axis(actor, ctx, axis, d) {
      if (!d) return false;
      const start = actor[axis];
      actor[axis] = start + d;
      if (!Collision.boxBlocked(ctx, actor.box(), actor)) return false;
      // Zurücktasten in 0,25-px-Schritten bis zur freien Position
      const step = Math.sign(d) * 0.25;
      let moved = d;
      while (Math.abs(moved) > 0) {
        moved -= step;
        if (Math.sign(moved) !== Math.sign(d)) { moved = 0; }
        actor[axis] = start + moved;
        if (!Collision.boxBlocked(ctx, actor.box(), actor)) break;
        if (moved === 0) break;
      }
      return true;
    },

    /**
     * Bewegt einen Actor um (dx,dy). Liefert { hitX, hitY }.
     * Steckt ein Actor bereits fest (z. B. nach Raumwechsel), wird nur geprüft, nicht korrigiert.
     */
    moveActor(actor, dx, dy, ctx) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4));
      let hitX = false, hitY = false;
      for (let i = 0; i < steps; i++) {
        if (Collision._axis(actor, ctx, 'x', dx / steps)) hitX = true;
        if (Collision._axis(actor, ctx, 'y', dy / steps)) hitY = true;
      }
      return { hitX, hitY };
    },

    /**
     * Ecken-Hilfe für 4-Richtungs-Bewegung: Bleibt der Spieler knapp an einer
     * Ecke hängen, wird er seitlich daran vorbeigeschoben (max. `range` px).
     */
    cornerAssist(actor, ctx, dir, amount, range) {
      const horizontal = dir === 'left' || dir === 'right';
      const probe = dir === 'left' || dir === 'up' ? -2 : 2;
      for (let k = 1; k <= range; k++) {
        for (const s of [-1, 1]) {
          const b = actor.box();
          if (horizontal) { b.x += probe; b.y += s * k; } else { b.y += probe; b.x += s * k; }
          if (!Collision.boxBlocked(ctx, b, actor)) {
            const axis = horizontal ? 'y' : 'x';
            Collision._axis(actor, ctx, axis, s * Math.min(amount, k));
            return true;
          }
        }
      }
      return false;
    },

    /**
     * Freie Position nahe (x,y) suchen – spiralförmig in 4-px-Schritten.
     * Wird beim Raumwechsel und beim Spawnen genutzt.
     */
    findFree(actor, ctx, preferAxis) {
      // Kandidaten müssen vollständig im Raum liegen (sonst Raumwechsel-Schleife)
      const RW = ctx.room.width * T, RH = ctx.room.height * T;
      const ok = () => {
        const b = actor.box();
        return b.x >= 0 && b.y >= 0 && b.x + b.w <= RW && b.y + b.h <= RH && !Collision.boxBlocked(ctx, b, actor);
      };
      if (ok()) return true;
      const ox = actor.x, oy = actor.y;
      const maxR = Math.max(320, RW, RH);
      for (let r = 4; r <= maxR; r += 4) {
        const tries = preferAxis === 'x'
          ? [[r, 0], [-r, 0], [0, r], [0, -r]]
          : preferAxis === 'y'
            ? [[0, r], [0, -r], [r, 0], [-r, 0]]
            : [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]];
        for (const [dx, dy] of tries) {
          actor.x = ox + dx; actor.y = oy + dy;
          if (ok()) return true;
        }
      }
      actor.x = ox; actor.y = oy;
      return false;
    },
  };

  Eboria.Game.Collision = Collision;
})();

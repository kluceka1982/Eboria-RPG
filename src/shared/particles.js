/*
 * Partikelsystem – Funken, Staub, Nebel, Treffer-Effekte.
 * Partikel sind kleine Pixelquadrate an ganzzahligen Positionen; Transparenz
 * wird in Stufen ausgeblendet, damit der Pixel-Look erhalten bleibt.
 */
(function () {
  'use strict';

  const { Util } = Eboria.Shared;
  const rnd = Util.rng(12345);

  class Particles {
    constructor(max) {
      this.max = max || 500;
      this.list = [];
    }

    clear() { this.list.length = 0; }

    emit(p) {
      if (this.list.length >= this.max) this.list.shift();
      this.list.push(Object.assign({ vx: 0, vy: 0, life: 1, size: 1, gravity: 0, drag: 0, alpha: 1, additive: false, age: 0 }, p));
    }

    /* ---------- Voreinstellungen ---------- */

    hitSpark(x, y, dirX, dirY) {
      for (let i = 0; i < 9; i++) {
        const a = Math.atan2(dirY, dirX) + rnd.range(-0.9, 0.9), s = rnd.range(90, 220);
        this.emit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd.range(0.12, 0.25), size: rnd.chance(0.3) ? 2 : 1, drag: 6, color: rnd.pick([[255, 250, 220], [255, 210, 120], [200, 220, 255]]), additive: true });
      }
    }

    ichor(x, y) {
      for (let i = 0; i < 12; i++) {
        const a = rnd.range(0, Math.PI * 2), s = rnd.range(30, 110);
        this.emit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: rnd.range(0.3, 0.6), size: rnd.pick([1, 2, 2]), gravity: 260, drag: 2, color: rnd.pick([[93, 43, 128], [123, 63, 161], [68, 30, 96]]) });
      }
    }

    ash(x, y) {
      for (let i = 0; i < 18; i++) {
        const a = rnd.range(0, Math.PI * 2), s = rnd.range(10, 60);
        this.emit({ x: x + rnd.range(-8, 8), y: y + rnd.range(-20, 0), vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: rnd.range(0.5, 1.1), size: rnd.pick([1, 2]), drag: 1.5, gravity: -20, color: rnd.pick([[94, 88, 90], [72, 67, 70], [243, 132, 34]]), additive: rnd.chance(0.15) });
      }
    }

    dust(x, y) {
      for (let i = 0; i < 3; i++) {
        this.emit({ x: x + rnd.range(-4, 4), y, vx: rnd.range(-15, 15), vy: rnd.range(-12, -4), life: rnd.range(0.25, 0.45), size: rnd.pick([1, 2]), drag: 3, color: [96, 88, 82], alpha: 0.6 });
      }
    }

    sparkle(x, y, color) {
      for (let i = 0; i < 10; i++) {
        const a = rnd.range(0, Math.PI * 2), s = rnd.range(20, 70);
        this.emit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: rnd.range(0.3, 0.7), size: 1, drag: 2, color: color || [255, 120, 110], additive: true });
      }
    }

    ember(x, y) {
      this.emit({ x: x + rnd.range(-5, 5), y, vx: rnd.range(-8, 8), vy: rnd.range(-45, -20), life: rnd.range(0.6, 1.3), size: 1, drag: 0.5, color: rnd.pick([[255, 181, 71], [243, 132, 34], [255, 227, 136]]), additive: true });
    }

    /**
     * Raum-Atmosphäre (fx: 'embers' | 'fog' | 'dust') im sichtbaren Bereich.
     * view = { x, y, w, h } in Raum-Pixeln (Kamera-Ausschnitt).
     */
    ambient(fx, dt, view) {
      const { x, y, w, h } = view;
      if (fx === 'embers' && rnd() < dt * 6) {
        this.emit({ x: x + rnd.range(0, w), y: y + h + 2, vx: rnd.range(-10, 10), vy: rnd.range(-30, -14), life: rnd.range(3, 6), size: 1, color: rnd.pick([[243, 132, 34], [217, 84, 16]]), additive: true, alpha: 0.8 });
      } else if (fx === 'fog' && rnd() < dt * 3) {
        this.emit({ x: x - 20, y: y + rnd.range(10, h - 10), vx: rnd.range(8, 18), vy: rnd.range(-2, 2), life: rnd.range(14, 22), size: rnd.int(10, 22), color: [120, 130, 140], alpha: 0.07, fog: true });
      } else if (fx === 'dust' && rnd() < dt * 4) {
        this.emit({ x: x + rnd.range(0, w), y: y + rnd.range(0, h), vx: rnd.range(-4, 4), vy: rnd.range(2, 6), life: rnd.range(3, 5), size: 1, color: [150, 140, 120], alpha: 0.45 });
      }
    }

    update(dt) {
      const L = this.list;
      for (let i = L.length - 1; i >= 0; i--) {
        const p = L[i];
        p.age += dt;
        if (p.age >= p.life) { L.splice(i, 1); continue; }
        p.vy += p.gravity * dt;
        if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
    }

    /** additive=false: normale Partikel, true: leuchtende (nach dem Licht gezeichnet). */
    draw(ctx, ox, oy, additive) {
      const prev = ctx.globalCompositeOperation;
      if (additive) ctx.globalCompositeOperation = 'lighter';
      for (const p of this.list) {
        if (!!p.additive !== !!additive) continue;
        const t = 1 - p.age / p.life;
        // Ausblenden in 4 Stufen; Nebel blendet weich ein und aus
        const stepT = p.fog ? Math.min(1, Math.min(p.age, p.life - p.age) / 3) : Math.ceil(t * 4) / 4;
        ctx.globalAlpha = Math.max(0, p.alpha * stepT);
        ctx.fillStyle = `rgb(${p.color[0]},${p.color[1]},${p.color[2]})`;
        const s = p.size;
        ctx.fillRect(Math.round(p.x - s / 2) + ox, Math.round(p.y - s / 2) + oy, s, p.fog ? Math.max(2, Math.round(s / 2.5)) : s);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = prev;
    }
  }

  Eboria.Shared.Particles = Particles;
})();

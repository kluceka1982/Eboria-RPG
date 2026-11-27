/*
 * Spielschleife und Zustände (boot, play, pause, dead, error).
 * Logik läuft mit festen 60 Hz (Accumulator), gezeichnet wird pro Animationsframe.
 */
(function () {
  'use strict';

  const { C, Particles, RoomRenderer, WorldLayout } = Eboria.Shared;
  const { Input, Config, Renderer, Collision, Combat, EnemyAI, World } = Eboria.Game;
  const { Player } = Eboria.Game.Entities;
  const STEP = 1 / 60;

  class Game {
    constructor(canvas) {
      this.config = Config;
      this.input = new Input(Config);
      this.input.attach(window);
      this.renderer = new Renderer(canvas);
      this.particles = new Particles(600);
      this.state = 'boot';
      this.time = 0;
      this.hintTimer = Config.hintDuration;
      this.showHelp = false;
      this.hitstop = 0;
      this.shake = 0;
      this.toast = null;
      this.layerCache = new Map();
      this.enemies = []; this.objects = []; this.solids = [];
      this.player = null;
      this.room = null;
      this.errors = [];
      // Callbacks, die main.js setzt
      this.onRequestLoadFile = null;
      this.onRequestDefault = null;
    }

    /* ---------- Welt laden ---------- */

    loadWorld(world, opts) {
      opts = opts || {};
      this.world = world;
      this.worldName = world.meta && world.meta.name ? world.meta.name : '';
      this.ws = new World.WorldState(world);
      // Entdeckte Räume je Welt dauerhaft merken (außer beim Test aus dem Editor)
      const key = (this.worldName || 'welt') + '|' + (world.start && world.start.room);
      this.ws.loadDiscovery(opts.persistDiscovery === false ? null : key);
      this.layout = WorldLayout.compute(world);
      this.layerCache.clear();
      this.startRoomOverride = opts.startRoom && this.ws.room(opts.startRoom) ? opts.startRoom : null;
      this.newGame();
    }

    /** Neues Spiel am Start. opts.resetDiscovery löscht auch die Karte (Button „Neustart“). */
    newGame(opts) {
      if (opts && opts.resetDiscovery) this.ws.clearDiscovery();
      this.ws.reset();
      const s = this.world.start;
      const startRoom = this.startRoomOverride || s.room;
      this.player = new Player(0, 0, Config.player);
      this.player.facing = s.facing || 'down';
      let a;
      if (startRoom === s.room) a = RoomRenderer.anchor(s.x, s.y);
      else a = RoomRenderer.anchor(Math.floor(C.ROOM_W / 2), Math.floor(C.ROOM_H / 2));
      World.enterRoom(this, startRoom, a.x, a.y);
      this.state = 'play';
      this.deadTimer = 0;
    }

    showError(errors) {
      this.errors = errors && errors.length ? errors : ['Unbekannter Fehler.'];
      this.state = 'error';
    }

    showToast(text, color, duration) { this.toast = { text, color, t: duration || 2.2 }; }

    /* ---------- Schleife ---------- */

    start() {
      let last = performance.now(), acc = 0;
      const frame = (now) => {
        acc += Math.min(0.1, (now - last) / 1000);
        last = now;
        while (acc >= STEP) { this.update(STEP); acc -= STEP; }
        this.renderer.render(this);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }

    update(dt) {
      const inp = this.input;
      this.time += dt;
      if (inp.wasPressed('help')) this.showHelp = !this.showHelp;
      if (inp.wasPressed('loadMap') && this.onRequestLoadFile) this.onRequestLoadFile();

      if (this.state === 'play') {
        if (inp.wasPressed('pause')) this.state = 'pause';
        else if (inp.wasPressed('map')) this.state = 'map';
        else this.stepPlay(dt);
      } else if (this.state === 'map') {
        if (inp.wasPressed('map') || inp.wasPressed('pause') || inp.wasPressed('confirm')) this.state = 'play';
      } else if (this.state === 'pause') {
        if (inp.wasPressed('pause') || inp.wasPressed('confirm')) this.state = 'play';
      } else if (this.state === 'dead') {
        this.deadTimer += dt;
        this.particles.update(dt);
        if (this.deadTimer > 0.8 && (inp.wasPressed('confirm') || inp.wasPressed('attack'))) {
          this.newGame();
          this.showToast('Du erhebst dich erneut …', null, 2.5);
        }
      } else if (this.state === 'error') {
        if (inp.wasPressed('confirm') && this.onRequestDefault) this.onRequestDefault();
      }

      if (this.hintTimer > 0 && this.state === 'play') this.hintTimer -= dt;
      if (this.toast) this.toast.t -= dt;
      inp.endFrame();
    }

    stepPlay(dt) {
      if (this.hitstop > 0) { this.hitstop -= dt; return; }
      this.updatePlayer(dt);
      this.updateEnemies(dt);
      this.updateObjects(dt);
      Combat.resolve(this);
      this.checkPickups();
      if (this.state === 'play') World.checkTransition(this);
      this.particles.ambient(this.room.fx, dt, C.FIELD_W, C.FIELD_H);
      this.particles.update(dt);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 14);
    }

    updatePlayer(dt) {
      const p = this.player, inp = this.input;
      const ctx = World.playerCtx(this);
      p.invuln = Math.max(0, p.invuln - dt);
      p.flash = Math.max(0, p.flash - dt);
      p.animT += dt;
      p.moving = false;

      if (p.knockT > 0) {
        p.knockT -= dt;
        Collision.moveActor(p, p.kvx * dt, p.kvy * dt, ctx);
        p.kvx *= 0.86; p.kvy *= 0.86;
        return;
      }
      if (inp.wasPressed('attack')) Combat.startAttack(p, Config.attacks.sword);
      if (p.attack) { Combat.updateAttack(p, dt); return; }

      const dir = inp.moveDir();
      if (!dir) return;
      p.facing = dir;
      const sp = Config.player.speed * dt;
      const dx = dir === 'left' ? -sp : dir === 'right' ? sp : 0;
      const dy = dir === 'up' ? -sp : dir === 'down' ? sp : 0;
      const res = Collision.moveActor(p, dx, dy, ctx);
      if (res.hitX || res.hitY) Collision.cornerAssist(p, ctx, dir, sp, 8);
      p.moving = true;
      p.dustT -= dt;
      if (p.dustT <= 0) { this.particles.dust(p.x, p.y); p.dustT = 0.32; }
    }

    updateEnemies(dt) {
      const ctx = World.enemyCtx(this);
      for (const e of this.enemies) {
        e.invuln = Math.max(0, e.invuln - dt);
        e.flash = Math.max(0, e.flash - dt);
        e.animT += dt;
        if (e.knockT > 0) {
          e.knockT -= dt;
          Collision.moveActor(e, e.kvx * dt, e.kvy * dt, ctx);
          e.kvx *= 0.85; e.kvy *= 0.85;
          continue;
        }
        const v = EnemyAI.update(e, dt, this);
        const res = Collision.moveActor(e, v.x * dt, v.y * dt, ctx);
        if (res.hitX || res.hitY) e.ai.bumped = true;
        if (v.x > 1) e.facing = 'right'; else if (v.x < -1) e.facing = 'left';
      }
    }

    updateObjects(dt) {
      for (const o of this.objects) {
        o.animT += dt;
        if (o.pickupDelay > 0) o.pickupDelay -= dt;
        if (o.type.emit === 'embers') {
          o.emitT -= dt;
          if (o.emitT <= 0) { this.particles.ember(o.x, o.y - 30); o.emitT = 0.12 + Math.random() * 0.2; }
        }
      }
    }

    checkPickups() {
      const p = this.player;
      const pb = p.box();
      for (const o of this.objects.slice()) {
        if (!o.type.pickup || o.pickupDelay > 0) continue;
        const b = o.box();
        if (!(pb.x < b.x + b.w && pb.x + pb.w > b.x && pb.y - 10 < b.y + b.h && pb.y + pb.h > b.y)) continue;
        if (o.type.pickup.heal) {
          const before = p.hp;
          p.hp = Math.min(p.maxHp, p.hp + o.type.pickup.heal);
          this.showToast(p.hp > before ? `${o.type.name}: +${(p.hp - before) / 2} Herz${p.hp - before > 2 ? 'en' : ''}` : `${o.type.name} (volle Gesundheit)`, '#f0a0a0');
        }
        this.ws.state(this.room.id).collected.add(o.spawnId);
        this.objects.splice(this.objects.indexOf(o), 1);
        this.particles.sparkle(o.x, o.y - 8);
      }
    }

    /** Alle Lichtquellen für diesen Frame. */
    collectLights() {
      const L = this.layers.lights.slice();
      for (const o of this.objects) {
        if (o.type.light) L.push(Object.assign({}, o.type.light, { x: o.x, y: o.y - (o.type.light.offsetY || 16) }));
      }
      for (const e of this.enemies) {
        if (e.type.light) L.push(Object.assign({}, e.type.light, { x: e.x, y: e.y - (e.type.light.offsetY || 16) }));
      }
      const p = this.player;
      if (p && !p.dead) L.push(Object.assign({}, Config.player.lantern, { x: p.x, y: p.y - 16 }));
      return L;
    }

    /* ---------- Ereignisse aus dem Kampfsystem ---------- */

    onEnemyHit(e, killed) {
      const c = e.center();
      const p = this.player;
      this.particles.hitSpark(c.x, c.y, e.x - p.x, e.y - p.y);
      this.hitstop = Config.combat.hitstop;
      this.shake = Config.combat.shake;
      if (killed) {
        e.dead = true;
        if (e.type.deathFx === 'ash') this.particles.ash(c.x, c.y);
        else this.particles.ichor(c.x, c.y);
        this.ws.state(this.room.id).defeated.add(e.spawnId);
        this.enemies.splice(this.enemies.indexOf(e), 1);
      }
    }

    onObjectHit(o) {
      if (o.type.hittable && !o.opened) {
        o.opened = true;
        this.ws.state(this.room.id).opened.add(o.spawnId);
        this.particles.sparkle(o.x, o.y - 14, [255, 210, 120]);
        this.shake = 1;
        if (o.type.loot) World.spawnLoot(this, o);
        this.showToast(`${o.type.name} geöffnet`);
      }
    }

    onPlayerHit(e, killed) {
      this.shake = Config.combat.shake + 1;
      this.particles.hitSpark(this.player.x, this.player.y - 16, this.player.x - e.x, this.player.y - e.y);
      if (killed) {
        this.player.dead = true;
        this.player.hp = 0;
        this.particles.ash(this.player.x, this.player.y - 16);
        this.state = 'dead';
        this.deadTimer = 0;
      }
    }

    onRoomEntered(room) {
      // Platz für Musikwechsel, Raumtitel-Einblendung usw.
    }
  }

  Eboria.Game.Game = Game;
  Eboria.Game.STEP = STEP;
})();

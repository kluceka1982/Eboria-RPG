/*
 * Spielschleife und Zustände (boot, play, pause, map, dialog, dead, error).
 * Logik läuft mit festen 60 Hz (Accumulator), gezeichnet wird pro Animationsframe.
 *
 * Kamera: Räume dürfen größer als der Bildschirm (640×320) sein. this.cam ist
 * die linke obere Ecke des sichtbaren Ausschnitts in Raum-Pixeln; sie folgt dem
 * Spieler und bleibt am Raumrand stehen. Kleinere Räume werden mittig gezeigt.
 */
(function () {
  'use strict';

  const { C, Particles, RoomRenderer, WorldLayout, PixelFont } = Eboria.Shared;
  const { Input, Config, Collision, Combat, EnemyAI, World } = Eboria.Game;
  const { Player } = Eboria.Game.Entities;
  const STEP = 1 / 60;
  const DIALOG_TEXT_W = C.VIEW_W - 72;
  const DIALOG_LINES = 3;

  class Game {
    /** @param renderer { render(game), resize(scale) } – Canvas oder PixiJS, siehe main.js */
    constructor(renderer) {
      this.config = Config;
      this.input = new Input(Config);
      this.input.attach(window);
      this.renderer = renderer;
      this.particles = new Particles(600);
      this.state = 'boot';
      this.time = 0;
      this.hintTimer = Config.hintDuration;
      this.showHelp = false;
      this.hitstop = 0;
      this.shake = 0;
      this.toast = null;
      this.dialog = null;
      this.cam = { x: 0, y: 0 };
      this.tileLights = [];
      this.enemies = []; this.objects = []; this.npcs = []; this.solids = []; this.npcSolids = [];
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
      this.startRoomOverride = opts.startRoom && this.ws.room(opts.startRoom) ? opts.startRoom : null;
      this.newGame();
    }

    /** Neues Spiel am Start. opts.resetDiscovery löscht auch die Karte (Button „Neustart“). */
    newGame(opts) {
      if (opts && opts.resetDiscovery) this.ws.clearDiscovery();
      this.ws.reset();
      const s = this.world.start;
      const startRoom = this.startRoomOverride || s.room;
      const room = this.ws.room(startRoom);
      this.player = new Player(0, 0, Config.player);
      this.player.facing = s.facing || 'down';
      let a;
      if (startRoom === s.room) a = RoomRenderer.anchor(s.x, s.y);
      else a = RoomRenderer.anchor(Math.floor(room.width / 2), Math.floor(room.height / 2));
      this.dialog = null;
      World.enterRoom(this, startRoom, a.x, a.y);
      this.state = 'play';
      this.deadTimer = 0;
    }

    showError(errors) {
      this.errors = errors && errors.length ? errors : ['Unbekannter Fehler.'];
      this.state = 'error';
    }

    showToast(text, color, duration) { this.toast = { text, color, t: duration || 2.2 }; }

    /* ---------- Kamera ---------- */

    /** Kamera auf den Spieler ausrichten (ganzzahlig, am Raumrand begrenzt). */
    updateCamera() {
      if (!this.room || !this.player) return;
      this.cam = this.cameraAt(1);
    }

    /** Kameraposition, gerundet auf 1/steps Einheiten (HD-Renderer: halbe). */
    cameraAt(steps) {
      const round = (v) => Math.round(v * steps) / steps;
      const RW = this.room.width * C.TILE, RH = this.room.height * C.TILE;
      const p = this.player;
      const axis = (size, view, focus) => {
        if (size <= view) return -Math.floor((view - size) / 2); // kleiner Raum: mittig
        return Math.max(0, Math.min(size - view, round(focus - view / 2)));
      };
      return { x: axis(RW, C.FIELD_W, p.x), y: axis(RH, C.FIELD_H, p.y - 16) };
    }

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
      } else if (this.state === 'dialog') {
        this.stepDialog(dt);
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
      World.refreshNpcSolids(this);
      this.updatePlayer(dt);
      if (this.state !== 'play') return; // Dialog wurde geöffnet
      this.updateEnemies(dt);
      this.updateNpcs(dt);
      this.updateObjects(dt);
      Combat.resolve(this);
      this.checkPickups();
      if (this.state === 'play') World.checkTransition(this);
      this.updateCamera();
      this.particles.ambient(this.room.fx, dt, { x: this.cam.x, y: this.cam.y, w: C.FIELD_W, h: C.FIELD_H });
      this.particles.update(dt);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 14);
    }

    /** Dialog offen: Welt steht still (außer Animationen), Taste blättert weiter. */
    stepDialog(dt) {
      const inp = this.input;
      const d = this.dialog;
      for (const n of this.npcs) n.animT += dt;
      for (const o of this.objects) o.animT += dt;
      this.particles.update(dt);
      if (!d) { this.state = 'play'; return; }
      d.t += dt;
      if (d.t < 0.15) return; // versehentliches Doppel-Drücken abfangen
      if (inp.wasPressed('pause')) { this.closeDialog(); return; }
      if (inp.wasPressed('attack') || inp.wasPressed('confirm')) {
        if ((d.page + 1) * DIALOG_LINES < d.lines.length) { d.page++; d.t = 0; }
        else this.closeDialog();
      }
    }

    closeDialog() {
      if (this.dialog && this.dialog.npc) this.dialog.npc.talkT = 1.2;
      this.dialog = null;
      this.state = 'play';
    }

    /** NPC oder lesbares Objekt direkt vor dem Spieler? */
    findInteractable() {
      const p = this.player;
      const reach = 22, width = 26, cy = p.y - 14;
      let box;
      switch (p.facing) {
        case 'right': box = { x: p.x + 4, y: cy - width / 2, w: reach, h: width }; break;
        case 'left':  box = { x: p.x - 4 - reach, y: cy - width / 2, w: reach, h: width }; break;
        case 'down':  box = { x: p.x - width / 2, y: p.y - 6, w: width, h: reach }; break;
        default:      box = { x: p.x - width / 2, y: p.y - 18 - reach, w: width, h: reach };
      }
      const hit = (b) => box.x < b.x + b.w && box.x + box.w > b.x && box.y < b.y + b.h && box.y + box.h > b.y;
      for (const n of this.npcs) if (hit(n.hurtBox())) return { npc: n };
      for (const o of this.objects) if (o.type.readable && hit(o.hitZone())) return { obj: o };
      return null;
    }

    /** Dialogfenster öffnen (Text wird für die Textbox umbrochen). */
    openDialog(target) {
      let name, text;
      if (target.npc) {
        const n = target.npc, p = this.player;
        name = n.type.name;
        text = n.nextLine();
        const dx = p.x - n.x, dy = p.y - n.y;
        n.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        n.moving = false;
        n.ai.dir = null;
      } else {
        const o = target.obj;
        name = o.type.name;
        text = o.text || o.type.text || '…';
      }
      const lines = [];
      for (const para of String(text).split(/\n/)) lines.push(...PixelFont.wrap(para, DIALOG_TEXT_W, 1));
      this.dialog = { name, lines: lines.length ? lines : ['…'], page: 0, t: 0, npc: target.npc || null };
      this.state = 'dialog';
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
      // Sprechen/Lesen hat Vorrang vor dem Schwerthieb
      if (!p.attack && (inp.wasPressed('attack') || inp.wasPressed('confirm'))) {
        const target = this.findInteractable();
        if (target) { this.openDialog(target); return; }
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

    updateNpcs(dt) {
      if (!this.npcs.length) return;
      const ctx = World.npcCtx(this);
      for (const n of this.npcs) {
        n.animT += dt;
        n.moving = false;
        if (n.talkT > 0) { n.talkT -= dt; continue; }
        const v = EnemyAI.update(n, dt, this);
        if (!v.x && !v.y) continue;
        const ox = n.x, oy = n.y;
        const res = Collision.moveActor(n, v.x * dt, v.y * dt, ctx);
        if (res.hitX || res.hitY) n.ai.bumped = true;
        n.moving = Math.abs(n.x - ox) + Math.abs(n.y - oy) > 0.01;
        n.facing = Math.abs(v.x) > Math.abs(v.y) ? (v.x > 0 ? 'right' : 'left') : (v.y > 0 ? 'down' : 'up');
      }
      World.refreshNpcSolids(this);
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

    /** Alle Lichtquellen für diesen Frame (in Raum-Pixeln). */
    collectLights() {
      const L = this.tileLights.slice();
      for (const o of this.objects) {
        if (o.type.light) L.push(Object.assign({}, o.type.light, { x: o.x, y: o.y - (o.type.light.offsetY || 16), ground: o.y }));
      }
      for (const e of this.enemies) {
        if (e.type.light) L.push(Object.assign({}, e.type.light, { x: e.x, y: e.y - (e.type.light.offsetY || 16), ground: e.y }));
      }
      const p = this.player;
      if (p && !p.dead) L.push(Object.assign({}, Config.player.lantern, { x: p.x, y: p.y - 16, ground: p.y }));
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
  Eboria.Game.DIALOG_LINES = DIALOG_LINES;
})();

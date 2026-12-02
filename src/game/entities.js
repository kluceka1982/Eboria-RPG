/*
 * Spielobjekte. Position (x,y) ist immer der Fußpunkt (Mitte unten) in
 * Spielfeld-Pixeln; die Kollisions-Hitbox sitzt an den Füßen, die Trefferzone
 * (Hurtbox) deckt den Körper ab.
 */
(function () {
  'use strict';

  const { RoomRenderer, SpriteEngine } = Eboria.Shared;

  class Actor {
    constructor(x, y, w, h) {
      this.x = x; this.y = y;
      this.w = w; this.h = h;
      this.hp = 1; this.maxHp = 1;
      this.facing = 'down';
      this.kvx = 0; this.kvy = 0; this.knockT = 0; // Rückstoß
      this.invuln = 0; this.flash = 0;
      this.animT = 0;
      this.dead = false;
      this.bodyH = 28;
    }
    box(x, y) {
      x = x == null ? this.x : x; y = y == null ? this.y : y;
      return { x: x - this.w / 2, y: y - this.h, w: this.w, h: this.h };
    }
    hurtBox() {
      const w = this.w + 4;
      return { x: this.x - w / 2, y: this.y - this.bodyH, w, h: this.bodyH };
    }
    center() { return { x: this.x, y: this.y - this.bodyH / 2 }; }
  }

  class Player extends Actor {
    constructor(x, y, cfg) {
      super(x, y, cfg.hitbox.w, cfg.hitbox.h);
      this.maxHp = cfg.maxHp; this.hp = cfg.maxHp;
      this.attack = null;
      this.moving = false;
      this.bodyH = 34;
      this.dustT = 0;
      this.sheet = SpriteEngine.get('char:wanderer');
    }
  }

  class Enemy extends Actor {
    constructor(spawn, type) {
      const a = RoomRenderer.anchor(spawn.x, spawn.y);
      super(a.x, a.y, type.hitbox.w, type.hitbox.h);
      this.spawnId = spawn.id;
      this.typeId = spawn.type;
      this.type = type;
      this.hp = type.hp; this.maxHp = type.hp;
      this.ai = {};
      this.bodyH = type.sprite && type.sprite.body === 'wisp' ? 34 : type.sprite && type.sprite.body === 'brute' ? 34 : 20;
      this.facing = Math.random() < 0.5 ? 'left' : 'right';
      this.sheet = SpriteEngine.get('enemy:' + spawn.type);
      this.animT = Math.random() * 2;
    }
  }

  /**
   * Dorfbewohner: läuft gemächlich um seinen Heimatpunkt, blockiert den Weg,
   * kann nicht verletzt werden und spricht, wenn man ihn anspricht.
   */
  class Npc extends Actor {
    constructor(spawn, type) {
      const a = RoomRenderer.anchor(spawn.x, spawn.y);
      super(a.x, a.y, type.hitbox.w, type.hitbox.h);
      this.spawnId = spawn.id;
      this.typeId = spawn.type;
      this.type = type;
      this.home = { x: a.x, y: a.y };
      this.text = spawn.text || '';
      this.lineIndex = 0;
      this.ai = {};
      this.bodyH = 34;
      this.facing = 'down';
      this.moving = false;
      this.talkT = 0; // > 0: bleibt stehen und schaut den Spieler an
      this.sheet = SpriteEngine.get('npc:' + spawn.type);
      this.animT = Math.random() * 2;
    }
    /** Nächster Satz: eigener Text aus der Karte, sonst reihum aus dem Typ. */
    nextLine() {
      if (this.text) return this.text;
      const lines = this.type.lines || [];
      if (!lines.length) return '…';
      const l = lines[this.lineIndex % lines.length];
      this.lineIndex++;
      return l;
    }
  }

  class WorldObject {
    constructor(spawn, type, overrideXY) {
      const a = overrideXY || RoomRenderer.anchor(spawn.x, spawn.y);
      this.x = a.x; this.y = a.y;
      this.spawnId = spawn.id;
      this.typeId = spawn.type;
      this.type = type;
      this.w = type.hitbox.w; this.h = type.hitbox.h;
      this.opened = false;
      this.animT = Math.random() * 3;
      this.sheet = SpriteEngine.get('obj:' + (type.sprite || spawn.type));
      this.emitT = 0;
      this.text = spawn.text || '';
    }
    box() { return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }; }
    /** Größere Zone, um das Objekt mit dem Schwert zu treffen. */
    hitZone() { return { x: this.x - this.w / 2 - 2, y: this.y - 26, w: this.w + 4, h: 26 }; }
    solidRect() { return this.type.solid ? Object.assign(this.box(), { owner: this }) : null; }
  }

  Eboria.Game.Entities = { Actor, Player, Enemy, Npc, WorldObject };
})();

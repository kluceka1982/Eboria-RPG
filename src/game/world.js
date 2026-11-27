/*
 * Welt & Bildschirmwechsel.
 *
 * WorldState merkt sich pro Raum-ID, welche Gegner besiegt, welche Objekte
 * eingesammelt und welche Truhen geöffnet wurden. Beim Wiederbetreten eines
 * Raums bleiben diese weg; lebende Gegner starten wieder an ihrer Position.
 *
 * Verlässt der Spieler den Bildschirm über einen Rand mit Ausgang, wird sofort
 * (ohne Scrollen) der Zielraum geladen und der Spieler am gegenüberliegenden
 * Rand mit gleicher Quer-Koordinate platziert.
 */
(function () {
  'use strict';

  const { C, RoomRenderer, Storage } = Eboria.Shared;
  const { Enemy, WorldObject } = Eboria.Game.Entities;
  const Collision = Eboria.Game.Collision;

  class WorldState {
    constructor(world) {
      this.world = world;
      this.byId = new Map(world.rooms.map((r) => [r.id, r]));
      this.discovered = new Set();   // besuchte Räume (Karte) – übersteht reset()/Tod
      this.discoveryKey = null;      // null = nicht speichern
      this.reset();
    }
    reset() { this.states = new Map(); }
    room(id) { return this.byId.get(id) || null; }
    state(id) {
      if (!this.states.has(id)) this.states.set(id, { defeated: new Set(), collected: new Set(), opened: new Set() });
      return this.states.get(id);
    }

    /* ---------- Entdeckte Räume (Spielerkarte) ---------- */

    /** Gespeicherte Entdeckungen für diese Welt laden; key=null → nur im Speicher. */
    loadDiscovery(key) {
      this.discoveryKey = key || null;
      this.discovered = new Set();
      if (!this.discoveryKey) return;
      const all = Storage.load(C.STORAGE_DISCOVERY);
      const list = all && Array.isArray(all[this.discoveryKey]) ? all[this.discoveryKey] : [];
      for (const id of list) if (this.byId.has(id)) this.discovered.add(id);
    }
    discover(id) {
      if (this.discovered.has(id)) return;
      this.discovered.add(id);
      this.saveDiscovery();
    }
    clearDiscovery() {
      this.discovered.clear();
      this.saveDiscovery();
    }
    saveDiscovery() {
      if (!this.discoveryKey) return;
      const all = Storage.load(C.STORAGE_DISCOVERY) || {};
      if (this.discovered.size) all[this.discoveryKey] = Array.from(this.discovered);
      else delete all[this.discoveryKey];
      Storage.save(C.STORAGE_DISCOVERY, all);
    }
  }

  const World = {
    WorldState,

    /** Kollisionskontext für den Spieler im aktuellen Raum. */
    playerCtx(game) {
      return { room: game.room, solids: game.solids, exits: game.room.exits, canExit: true };
    },
    enemyCtx(game) {
      return { room: game.room, solids: game.solids, exits: null, canExit: false };
    },

    /** Raum betreten und Spieler an (x,y) platzieren. */
    enterRoom(game, roomId, x, y, preferAxis) {
      const room = game.ws.room(roomId);
      if (!room) throw new Error('Raum „' + roomId + '“ existiert nicht.');
      const types = Eboria.Data.entityTypes;
      const st = game.ws.state(roomId);
      game.ws.discover(roomId);
      game.room = room;
      if (!game.layerCache.has(roomId)) game.layerCache.set(roomId, RoomRenderer.buildLayers(room));
      game.layers = game.layerCache.get(roomId);

      game.enemies = [];
      game.objects = [];
      for (const e of room.entities) {
        if (e.kind === 'enemy' && !st.defeated.has(e.id) && types.enemies[e.type]) {
          game.enemies.push(new Enemy(e, types.enemies[e.type]));
        } else if (e.kind === 'object' && !st.collected.has(e.id) && types.objects[e.type]) {
          const o = new WorldObject(e, types.objects[e.type]);
          if (st.opened.has(e.id)) o.opened = true;
          game.objects.push(o);
        }
      }
      World.refreshSolids(game);
      // Beute bereits geöffneter Truhen erneut auslegen, falls noch nicht eingesammelt
      for (const o of game.objects.slice()) {
        if (o.opened && o.type.loot && !st.collected.has(o.spawnId + ':loot')) World.spawnLoot(game, o);
      }

      game.particles.clear();
      const p = game.player;
      p.x = x; p.y = y;
      p.kvx = p.kvy = 0; p.knockT = 0; p.attack = null;
      Collision.findFree(p, World.playerCtx(game), preferAxis);
      game.onRoomEntered(room);
    },

    refreshSolids(game) {
      game.solids = game.objects.map((o) => o.solidRect()).filter(Boolean);
    },

    /** Beute einer Truhe neben der Truhe erscheinen lassen. */
    spawnLoot(game, chest) {
      const type = Eboria.Data.entityTypes.objects[chest.type.loot];
      if (!type) return null;
      const spawn = { id: chest.spawnId + ':loot', type: chest.type.loot, x: 0, y: 0 };
      const loot = new WorldObject(spawn, type, { x: chest.x, y: chest.y + 20 });
      // freien Platz rund um die Truhe suchen
      const ctx = World.enemyCtx(game);
      const probe = { x: loot.x, y: loot.y, w: loot.w, h: loot.h, box() { return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }; } };
      for (const [dx, dy] of [[0, 20], [24, 4], [-24, 4], [0, -18]]) {
        probe.x = chest.x + dx; probe.y = chest.y + dy;
        if (!Collision.boxBlocked(ctx, probe.box(), null)) break;
      }
      loot.x = probe.x; loot.y = probe.y;
      loot.pickupDelay = 0.6; // kurz sichtbar, bevor er eingesammelt werden kann
      game.objects.push(loot);
      return loot;
    },

    /** Prüft, ob der Spieler den Bildschirm verlässt, und wechselt ggf. den Raum. */
    checkTransition(game) {
      const p = game.player;
      const cx = p.x, cy = p.y - p.h / 2;
      let dir = null;
      if (cx < 0) dir = 'west';
      else if (cx > C.FIELD_W) dir = 'east';
      else if (cy < 0) dir = 'north';
      else if (cy > C.FIELD_H) dir = 'south';
      if (!dir) return false;
      const target = game.room.exits[dir];
      if (!target || !game.ws.room(target)) {
        // Sollte durch die Kollision nicht passieren – zur Sicherheit zurück ins Feld
        p.x = Math.max(p.w / 2, Math.min(C.FIELD_W - p.w / 2, p.x));
        p.y = Math.max(p.h, Math.min(C.FIELD_H, p.y));
        return false;
      }
      let nx = p.x, ny = p.y;
      const m = 1;
      if (dir === 'east') nx = p.w / 2 + m;
      if (dir === 'west') nx = C.FIELD_W - p.w / 2 - m;
      if (dir === 'north') ny = C.FIELD_H - m;
      if (dir === 'south') ny = p.h + m;
      World.enterRoom(game, target, nx, ny, dir === 'east' || dir === 'west' ? 'y' : 'x');
      return true;
    },
  };

  Eboria.Game.World = World;
})();

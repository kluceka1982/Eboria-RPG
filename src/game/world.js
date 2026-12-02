/*
 * Welt & Raumwechsel.
 *
 * WorldState merkt sich pro Raum-ID, welche Gegner besiegt, welche Objekte
 * eingesammelt und welche Truhen geöffnet wurden. Beim Wiederbetreten eines
 * Raums bleiben diese weg; lebende Gegner starten wieder an ihrer Position.
 *
 * Räume können größer als der Bildschirm sein – dann scrollt die Kamera
 * (Game.updateCamera). Verlässt der Spieler den Raum über einen Rand mit
 * Ausgang, wird sofort der Zielraum geladen und der Spieler am
 * gegenüberliegenden Rand platziert: gleiche Quer-Koordinate (auf den
 * Zielraum begrenzt), dann das nächste begehbare Randfeld. So funktionieren
 * auch Übergänge zwischen verschieden großen Räumen (z. B. 20×10 ↔ 60×30).
 */
(function () {
  'use strict';

  const { C, RoomRenderer, Storage, Tileset } = Eboria.Shared;
  const { Enemy, WorldObject, Npc } = Eboria.Game.Entities;
  const Collision = Eboria.Game.Collision;
  const T = C.TILE;
  const LAYER_CACHE_MAX = 6; // große Räume erzeugen große Canvases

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

    /** Raumgröße in Pixeln. */
    roomPx(room) { return { w: room.width * T, h: room.height * T }; },

    /** Kollisionskontext für den Spieler im aktuellen Raum. */
    playerCtx(game) {
      return { room: game.room, solids: game.solids.concat(game.npcSolids || []), exits: game.room.exits, canExit: true };
    },
    enemyCtx(game) {
      return { room: game.room, solids: game.solids.concat(game.npcSolids || []), exits: null, canExit: false };
    },
    /** Dorfbewohner weichen auch dem Spieler aus. */
    npcCtx(game) {
      const p = game.player;
      const extra = p && !p.dead ? [Object.assign(p.box(), { owner: p })] : [];
      return { room: game.room, solids: game.solids.concat(game.npcSolids || [], extra), exits: null, canExit: false };
    },

    /** Kollisionsrechtecke der Dorfbewohner (pro Logikschritt neu). */
    refreshNpcSolids(game) {
      game.npcSolids = (game.npcs || []).map((n) => Object.assign(n.box(), { owner: n }));
    },

    /** Ebenen eines Raums aus dem Cache (höchstens LAYER_CACHE_MAX Räume, LRU). */
    layersFor(game, room) {
      const cache = game.layerCache;
      let layers = cache.get(room.id);
      if (layers) { cache.delete(room.id); cache.set(room.id, layers); return layers; }
      layers = RoomRenderer.buildLayers(room);
      cache.set(room.id, layers);
      while (cache.size > LAYER_CACHE_MAX) cache.delete(cache.keys().next().value);
      return layers;
    },

    /** Raum betreten und Spieler an (x,y) platzieren. */
    enterRoom(game, roomId, x, y, preferAxis) {
      const room = game.ws.room(roomId);
      if (!room) throw new Error('Raum „' + roomId + '“ existiert nicht.');
      const types = Eboria.Data.entityTypes;
      const st = game.ws.state(roomId);
      game.ws.discover(roomId);
      game.room = room;
      game.layers = World.layersFor(game, room);

      game.enemies = [];
      game.objects = [];
      game.npcs = [];
      for (const e of room.entities) {
        if (e.kind === 'npc' && types.npcs && types.npcs[e.type]) {
          game.npcs.push(new Npc(e, types.npcs[e.type]));
        } else if (e.kind === 'enemy' && !st.defeated.has(e.id) && types.enemies[e.type]) {
          game.enemies.push(new Enemy(e, types.enemies[e.type]));
        } else if (e.kind === 'object' && !st.collected.has(e.id) && types.objects[e.type]) {
          const o = new WorldObject(e, types.objects[e.type]);
          if (st.opened.has(e.id)) o.opened = true;
          game.objects.push(o);
        }
      }
      World.refreshSolids(game);
      World.refreshNpcSolids(game);
      // Beute bereits geöffneter Truhen erneut auslegen, falls noch nicht eingesammelt
      for (const o of game.objects.slice()) {
        if (o.opened && o.type.loot && !st.collected.has(o.spawnId + ':loot')) World.spawnLoot(game, o);
      }

      game.particles.clear();
      const p = game.player;
      p.x = x; p.y = y;
      p.kvx = p.kvy = 0; p.knockT = 0; p.attack = null;
      Collision.findFree(p, World.playerCtx(game), preferAxis);
      game.dialog = null;
      if (game.updateCamera) game.updateCamera();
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

    /**
     * Ankunftsposition (Fußpunkt in Pixeln) im Zielraum, wenn der Spieler den
     * Quellraum in Richtung dir verlässt. crossPx = Quer-Koordinate in Pixeln
     * (x bei Nord/Süd, Körpermitte y bei Ost/West). Liegt dort am
     * gegenüberliegenden Rand kein begehbares Feld, wird das nächste gesucht.
     */
    arrivalPoint(target, dir, crossPx, actor) {
      const { w: RW, h: RH } = World.roomPx(target);
      const m = 1;
      const vertical = dir === 'north' || dir === 'south'; // Quer-Achse = x
      const edge = C.OPPOSITE[dir];
      const len = vertical ? target.width : target.height;
      const want = Math.max(0, Math.min(len - 1, Math.floor(crossPx / T)));
      const open = (i) => {
        const x = edge === 'west' ? 0 : edge === 'east' ? target.width - 1 : i;
        const y = edge === 'north' ? 0 : edge === 'south' ? target.height - 1 : i;
        return !Tileset.isSolid(target.tiles[y][x]);
      };
      let cell = want;
      if (!open(want)) {
        for (let d = 1; d < len; d++) {
          if (want - d >= 0 && open(want - d)) { cell = want - d; break; }
          if (want + d < len && open(want + d)) { cell = want + d; break; }
        }
      }
      // Quer-Koordinate beibehalten, wenn sie im gewählten Feld liegt, sonst Feldmitte
      let cross = Math.max(0, Math.min((vertical ? RW : RH) - 1, crossPx));
      if (Math.floor(cross / T) !== cell) cross = cell * T + T / 2;
      if (vertical) return { x: cross, y: dir === 'north' ? RH - m : actor.h + m };
      return { x: dir === 'west' ? RW - actor.w / 2 - m : actor.w / 2 + m, y: cross + actor.h / 2 };
    },

    /** Prüft, ob der Spieler den Raum verlässt, und wechselt ggf. den Raum. */
    checkTransition(game) {
      const p = game.player;
      const { w: RW, h: RH } = World.roomPx(game.room);
      const cx = p.x, cy = p.y - p.h / 2;
      let dir = null;
      if (cx < 0) dir = 'west';
      else if (cx > RW) dir = 'east';
      else if (cy < 0) dir = 'north';
      else if (cy > RH) dir = 'south';
      if (!dir) return false;
      const targetId = game.room.exits[dir];
      const target = targetId ? game.ws.room(targetId) : null;
      if (!target) {
        // Sollte durch die Kollision nicht passieren – zur Sicherheit zurück in den Raum
        p.x = Math.max(p.w / 2, Math.min(RW - p.w / 2, p.x));
        p.y = Math.max(p.h, Math.min(RH, p.y));
        return false;
      }
      const cross = dir === 'north' || dir === 'south' ? p.x : cy;
      const a = World.arrivalPoint(target, dir, cross, p);
      World.enterRoom(game, targetId, a.x, a.y, dir === 'east' || dir === 'west' ? 'y' : 'x');
      return true;
    },
  };

  Eboria.Game.World = World;
})();

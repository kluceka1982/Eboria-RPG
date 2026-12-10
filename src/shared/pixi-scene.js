/*
 * PixiScene – zeichnet einen Raum in HD (1280×720) mit PixiJS/WebGL 2.
 * Genutzt vom Spiel (src/game/pixi-renderer.js) und von der Editor-Vorschau.
 *
 * Ablauf je Bild:
 *   1. Welt     1280×640: sichtbare Tiles, Schatten, Figuren, Partikel, Überhänge
 *   2. Normalen 1280×640: Oberflächenrichtung und Leuchtkraft (normal-maps.js)
 *   3. Glühen   leuchtende Pixel verkleinert und weichgezeichnet
 *   4. Bild     Licht, Wasser, Nebel, Farbstimmung in Bildschirmauflösung,
 *               darüber leuchtende Partikel und das HUD
 *
 * Alle Koordinaten sind die gewohnten Einheiten (Tile = 32). Braucht http:
 * WebGL darf per file:// geladene PNGs nicht verwenden.
 */
(function () {
  'use strict';

  const { C, Tileset, SpriteEngine, RoomRenderer, NormalMaps, Lighting, Palette } = Eboria.Shared;
  const S = Eboria.Shared.PixiShaders;
  const T = C.TILE, D = 2; // D = HD-Pixel je Einheit
  const FW = C.FIELD_W * D, FH = C.FIELD_H * D;

  /** Alle Stärken der HD-Darstellung an einer Stelle. 0 schaltet einen Effekt ab. */
  const LOOK = {
    spriteLight: 0.7,    // wie stark Licht Figuren von einer Seite trifft
    groundRelief: 0.45,  // Relief auf Stein, Dächern, Mauern
    rim: 0.6,            // Lichtkante an Figuren (Sprites haben eigenes Reflexlicht)
    bloom: 0.9,          // Glühen um leuchtende Stellen
    halo: 0.55,          // farbiger Schein um Lichtquellen
    lightColor: 0.55,    // wie stark Licht die Umgebung färbt
    castShadow: 0.6,     // Schlagschatten der Figuren
    blobShadow: 1,       // Bodenschatten
    fog: 0.5,            // Nebel bei fx 'fog'
    sway: 0.055,         // Baumkronen im Wind
    vignette: 0.36,
    saturation: 1.0,
    // Farbstimmung je Atmosphäre (Raum-Eigenschaft fx)
    tint: { none: [1, 1, 1], embers: [1.04, 0.99, 0.95], fog: [0.95, 1.01, 1.03], dust: [1.0, 0.99, 1.01] },
  };

  const snap = (v) => Math.round(v * D) / D; // auf HD-Pixel

  /* ---------------- Texturen ---------------- */

  function canvasTexture(canvas, scaleMode) {
    return new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: canvas, scaleMode: scaleMode || 'nearest' }) });
  }

  function hasPixels(canvas) {
    const d = NormalMaps.pixels(canvas);
    for (let i = 3; i < d.length; i += 4) if (d[i]) return true;
    return false;
  }

  /** Alle Tile-Grafiken in einem Atlas (Farbe) plus passendem Normalen-Atlas. */
  class TileAtlas {
    constructor() {
      const WIDTH = 2048;
      const jobs = [];
      for (const [id, set] of Tileset.images) {
        const def = Tileset.def(id) || {};
        for (const form of Object.keys(set)) {
          for (const v of set[form]) {
            jobs.push({ key: v.base, mode: def.fx === 'water' ? 'water' : def.light ? 'glow' : null });
            if (v.over) jobs.push({ key: v.over, mode: 'flat' });
          }
        }
      }
      const seen = new Set(), place = [];
      let x = 0, y = 0, rowH = 0;
      jobs.sort((a, b) => b.key.height - a.key.height); // gleiche Höhen in eine Reihe
      for (const j of jobs) {
        if (seen.has(j.key)) continue;
        seen.add(j.key);
        const hd = SpriteEngine.hd(j.key);
        if (j.mode === 'flat' && !hasPixels(hd)) continue;
        if (x + hd.width > WIDTH) { x = 0; y += rowH; rowH = 0; }
        place.push({ key: j.key, mode: j.mode, hd, x, y });
        x += hd.width; rowH = Math.max(rowH, hd.height);
      }
      const make = () => { const c = document.createElement('canvas'); c.width = WIDTH; c.height = Math.max(1, y + rowH); return c; };
      const color = make(), normal = make();
      const cc = color.getContext('2d'), nc = normal.getContext('2d');
      for (const p of place) {
        cc.drawImage(p.hd, p.x, p.y);
        if (p.mode) nc.drawImage(NormalMaps.tile(p.hd, p.mode), p.x, p.y);
      }
      this.colorTex = canvasTexture(color);
      this.normalTex = canvasTexture(normal);
      this.map = new Map();
      for (const p of place) {
        const frame = () => new PIXI.Rectangle(p.x, p.y, p.hd.width, p.hd.height);
        this.map.set(p.key, {
          color: new PIXI.Texture({ source: this.colorTex.source, frame: frame() }),
          normal: p.mode ? new PIXI.Texture({ source: this.normalTex.source, frame: frame() }) : null,
        });
      }
    }
    get(canvas) { return this.map.get(canvas) || null; }
  }

  /** Weicher, leicht gestufter Bodenschatten (HD). */
  function blobCanvas(w) {
    const cv = document.createElement('canvas');
    cv.width = w * D; cv.height = Math.max(6, Math.round((w / 3.2) * D) + 2);
    const ctx = cv.getContext('2d'), img = ctx.createImageData(cv.width, cv.height);
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
      const dx = ((x + 0.5) / cv.width) * 2 - 1, dy = ((y + 0.5) / cv.height) * 2 - 1;
      const a = Math.max(0, 1 - dx * dx - dy * dy);
      img.data[(y * cv.width + x) * 4 + 3] = Math.round(Math.min(1, Math.ceil(a * 6) / 5) * 0.5 * 255);
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }

  /** Verlauf für Schlagschatten von Mauern: dir 'v' nach unten, 'h' nach rechts. */
  function shadeCanvas(dir, len, strength) {
    const cv = document.createElement('canvas');
    const L = len * D, A = T * D;
    cv.width = dir === 'v' ? A : L; cv.height = dir === 'v' ? L : A;
    const ctx = cv.getContext('2d');
    for (let i = 0; i < L; i++) {
      ctx.fillStyle = `rgba(4,3,10,${(strength * Math.pow(1 - i / L, 1.4)).toFixed(3)})`;
      if (dir === 'v') ctx.fillRect(0, i, A, 1); else ctx.fillRect(i, 0, 1, A);
    }
    return cv;
  }

  /* ---------------- Hilfen für PixiJS ---------------- */

  /** Container, dessen Sprites wiederverwendet werden (begin → next … → end). */
  class Pool {
    constructor() { this.view = new PIXI.Container(); this.n = 0; }
    begin() { this.n = 0; }
    next(texture) {
      let s = this.view.children[this.n];
      if (!s) { s = new PIXI.Sprite(texture); this.view.addChild(s); }
      this.n++;
      s.texture = texture;
      s.visible = true; s.alpha = 1; s.tint = 0xffffff; s.blendMode = 'normal';
      s.anchor.set(0); s.rotation = 0; s.skew.set(0, 0); s.scale.set(1 / D);
      return s;
    }
    end() { for (let i = this.n; i < this.view.children.length; i++) this.view.children[i].visible = false; }
  }

  /** Rechteck mit eigenem Shader (Koordinaten in Pixeln des Ziels). */
  function quad(w, h, fragment, resources) {
    const geometry = new PIXI.MeshGeometry({
      positions: new Float32Array([0, 0, w, 0, w, h, 0, h]),
      uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    });
    const shader = PIXI.Shader.from({ gl: { vertex: S.VERT, fragment }, resources });
    return new PIXI.Mesh({ geometry, shader });
  }

  const target = (w, h, scaleMode) => PIXI.RenderTexture.create({ width: w, height: h, scaleMode, antialias: false, resolution: 1 });
  const U = (value, type, size) => Object.assign({ value, type }, size ? { size } : null);

  /* ---------------- Szene ---------------- */

  class PixiScene {
    /** Grund, warum PixiJS hier nicht geht, oder null. */
    static unavailable() {
      if (new URLSearchParams(location.search).get('renderer') === 'canvas') return 'per Adresse abgeschaltet (?renderer=canvas)';
      if (location.protocol === 'file:') return 'per Doppelklick geöffnet';
      if (typeof PIXI === 'undefined') return 'vendor/pixi.min.js fehlt';
      return null;
    }

    /** Wirft, wenn WebGL 2 nicht verfügbar ist. onLost: Grafikkontext ging verloren. */
    static async create(canvas, onLost) {
      await Eboria.Shared.Assets.loadHd();
      const renderer = new PIXI.WebGLRenderer();
      await renderer.init({ canvas, width: C.VIEW_W, height: C.VIEW_H, resolution: 1, antialias: false, backgroundColor: 0x050407, preferWebGLVersion: 2, powerPreference: 'high-performance', hello: false });
      if (typeof WebGL2RenderingContext === 'undefined' || !(renderer.gl instanceof WebGL2RenderingContext)) {
        renderer.destroy();
        throw new Error('WebGL 2 nicht verfügbar');
      }
      const scene = new PixiScene(canvas, renderer);
      canvas.addEventListener('webglcontextlost', () => { if (!scene.dead) { scene.dead = true; if (onLost) onLost(); } });
      return scene;
    }

    constructor(canvas, renderer) {
      this.canvas = canvas;
      this.renderer = renderer;
      this.dead = false;
      this.scale = 1;
      this.textures = new WeakMap();   // HD-Canvas → Textur
      this.normals = new WeakMap();    // 1×-Canvas → { Variante: Textur }
      this.blobs = new Map();
      this.atlas = new TileAtlas();
      this.shadeTop = canvasTexture(shadeCanvas('v', 10, 0.5));
      this.shadeLeft = canvasTexture(shadeCanvas('h', 6, 0.36));
      this.swaying = [];

      this.world = target(FW, FH, 'linear');
      this.normal = target(FW, FH, 'nearest');
      this.bloomA = [target(FW / 4, FH / 4, 'linear'), target(FW / 4, FH / 4, 'linear')];
      this.bloomB = [target(FW / 8, FH / 8, 'linear'), target(FW / 8, FH / 8, 'linear')];

      // Weltbild
      this.ground = new Pool(); this.shadows = new Pool(); this.actors = new Pool(); this.dust = new Pool(); this.over = new Pool();
      this.worldRoot = new PIXI.Container();
      this.worldRoot.addChild(this.ground.view, this.shadows.view, this.actors.view, this.dust.view, this.over.view);
      // Normalenbild
      this.nGround = new Pool(); this.nActors = new Pool(); this.nOver = new Pool();
      this.normalRoot = new PIXI.Container();
      this.normalRoot.addChild(this.nGround.view, this.nActors.view, this.nOver.view);
      // Leuchtendes: einmal ins Glühen, einmal aufs fertige Bild
      this.sparks = new Pool();
      this.sparkRoot = new PIXI.Container();
      this.sparkRoot.addChild(this.sparks.view);

      this.extract = quad(FW / 4, FH / 4, S.EXTRACT, { uWorld: this.world.source, uNormal: this.normal.source });
      const blur = (src, w, h, dx, dy) => quad(w, h, S.BLUR, { uImage: src.source, u: { uStep: U(new Float32Array([dx / w, dy / h]), 'vec2<f32>') } });
      const [a0, a1] = this.bloomA, [b0, b1] = this.bloomB, aw = FW / 4, ah = FH / 4, bw = FW / 8, bh = FH / 8;
      this.blurPasses = [
        [blur(a0, aw, ah, 1, 0), a1], [blur(a1, aw, ah, 0, 1), a0],
        [blur(a0, bw, bh, 2.2, 0), b1], [blur(b1, bw, bh, 0, 2.2), b0],
      ];
      this.lightPos = new Float32Array(S.MAX_LIGHTS * 4);
      this.lightCol = new Float32Array(S.MAX_LIGHTS * 4);
      this.compose = quad(C.FIELD_W, C.FIELD_H, S.COMPOSE, {
        uWorld: this.world.source, uNormal: this.normal.source, uBloomA: a0.source, uBloomB: b0.source,
        u: {
          uLightPos: U(this.lightPos, 'vec4<f32>', S.MAX_LIGHTS), uLightCol: U(this.lightCol, 'vec4<f32>', S.MAX_LIGHTS),
          uCount: U(0, 'f32'), uCam: U(new Float32Array(2), 'vec2<f32>'), uTime: U(0, 'f32'), uAmbient: U(0, 'f32'), uLit: U(1, 'f32'),
          uTexel: U(1, 'f32'), uFog: U(0, 'f32'), uFade: U(0, 'f32'), uTint: U(new Float32Array([1, 1, 1]), 'vec3<f32>'),
          uLook: U(new Float32Array(4), 'vec4<f32>'), uLook2: U(new Float32Array(4), 'vec4<f32>'),
        },
      });
      this.compose.y = C.HUD_H;
      this.screen = new PIXI.Container();
      this.screen.addChild(this.compose);

      // HUD: die vorhandenen Canvas-Zeichenroutinen, in doppelter Auflösung
      this.hud = document.createElement('canvas');
      this.hud.width = C.VIEW_W * D; this.hud.height = C.VIEW_H * D;
      this.hudCtx = this.hud.getContext('2d');
      this.hudCtx.eboriaHd = true;
      this.hudTex = canvasTexture(this.hud, 'linear');
      this.hudQuad = quad(C.VIEW_W, C.VIEW_H, S.IMAGE, { uImage: this.hudTex.source, u: { uSize: U(new Float32Array([this.hud.width, this.hud.height]), 'vec2<f32>'), uTexel: U(1, 'f32') } });
      this.hudRoot = new PIXI.Container();
      this.hudRoot.addChild(this.hudQuad);
      this.windowKey = null;
    }

    /** scale = Bildschirmpixel je Einheit (2 = HD-Pixel treffen genau). */
    resize(scale) {
      this.scale = Math.max(1, scale);
      this.renderer.resize(Math.round(C.VIEW_W * this.scale), Math.round(C.VIEW_H * this.scale), 1);
      this.screen.scale.set(this.scale);
      this.hudRoot.scale.set(this.scale);
    }

    /** HUD neu zeichnen: fn(ctx) malt in gewohnten 640×360-Koordinaten. */
    drawHud(fn) {
      const ctx = this.hudCtx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.hud.width, this.hud.height);
      ctx.setTransform(D, 0, 0, D, 0, 0);
      ctx.imageSmoothingEnabled = false;
      fn(ctx);
      this.hudTex.source.update();
    }

    /** Tiles haben sich geändert (Editor). */
    invalidate() { this.windowKey = null; }

    /* ---------- Texturen ---------- */

    tex(hdCanvas) {
      let t = this.textures.get(hdCanvas);
      if (!t) { t = canvasTexture(hdCanvas); this.textures.set(hdCanvas, t); }
      return t;
    }
    normalTex(it) {
      let byKey = this.normals.get(it.src);
      if (!byKey) { byKey = {}; this.normals.set(it.src, byKey); }
      const key = (it.flip ? 'f' : '') + (it.light ? 'w' : '') + (it.enemy ? 'c' : '');
      if (!byKey[key]) byKey[key] = canvasTexture(NormalMaps.sprite(SpriteEngine.hd(it.src), { flip: it.flip, warm: it.light, cold: it.enemy }));
      return byKey[key];
    }
    blob(w) {
      w = Math.max(6, Math.round(w));
      if (!this.blobs.has(w)) this.blobs.set(w, canvasTexture(blobCanvas(w)));
      return this.blobs.get(w);
    }

    /* ---------- Tiles ---------- */

    /** Felder rund um die Kamera belegen; nur wenn sich der Ausschnitt ändert. */
    layTiles(room, cam) {
      const x0 = Math.floor(cam.x / T) - 1, y0 = Math.floor(cam.y / T) - 1;
      const key = x0 + ',' + y0;
      if (this.windowKey === key && this.windowRoom === room) return;
      this.windowKey = key; this.windowRoom = room;
      const { ground, over, nGround, nOver } = this;
      ground.begin(); over.begin(); nGround.begin(); nOver.begin();
      this.swaying = [];
      const shades = [];
      const rgb = (c) => (c[0] << 16) | (c[1] << 8) | c[2];
      const dark = rgb(Palette.color('stone', 0)), lite = rgb(Palette.color('stone', 5));
      const line = (x, y, w, h, tint) => { const s = ground.next(PIXI.Texture.WHITE); s.position.set(x, y); s.width = w; s.height = h; s.tint = tint; };
      for (let y = Math.max(0, y0); y < Math.min(room.height, y0 + C.SCREEN_H + 4); y++) {
        for (let x = Math.max(0, x0); x < Math.min(room.width, x0 + C.SCREEN_W + 3); x++) {
          const c = RoomRenderer.cell(room, x, y);
          if (c.shade) shades.push([x * T, y * T, c.shade]);
          if (!c.v) continue;
          const base = this.atlas.get(c.v.base);
          if (base) {
            ground.next(base.color).position.set(x * T, y * T);
            if (base.normal) nGround.next(base.normal).position.set(x * T, y * T);
          }
          if (c.edges & 1) line(x * T, y * T, 0.5, T, dark);
          if (c.edges & 2) line(x * T + T - 0.5, y * T, 0.5, T, dark);
          if (c.edges & 4) line(x * T, y * T, T, 0.5, lite);
          const top = c.v.over && this.atlas.get(c.v.over);
          if (top) {
            for (const [pool, tex] of [[over, top.color], [nOver, top.normal]]) {
              const s = pool.next(tex);
              s.anchor.set(0, 1);
              s.position.set(x * T, y * T);
              if (c.def && c.def.fx === 'sway') this.swaying.push([s, x * 1.7 + y * 2.3]);
            }
          }
        }
      }
      for (const [x, y, shade] of shades) {
        if (shade & 1) ground.next(this.shadeTop).position.set(x, y);
        if (shade & 2) ground.next(this.shadeLeft).position.set(x, y);
      }
      ground.end(); over.end(); nGround.end(); nOver.end();
    }

    /* ---------- Figuren ---------- */

    /** Schlagschatten: Silhouette, vom Licht weg auf den Boden gelegt. */
    castShadows(it, f) {
      if (!LOOK.castShadow || it.alpha != null) return;
      const near = [];
      for (const L of f.lights) {
        const gx = L.x + f.cam.x, gy = L.ground != null ? L.ground : L.y + f.cam.y + 16;
        const dx = it.x - gx, dy = (it.y - gy) * 2; // Boden ist in der Höhe gestaucht
        const dist = Math.hypot(dx, dy);
        if (dist < 9 || dist > L.radius * 1.15) continue; // eigene Lichtquelle oder zu weit weg
        const t = dist / (L.radius * 1.15);
        near.push({ dx: dx / dist, dy: dy / dist, a: (1 - t) * Math.min(1, (dist - 9) / 14) * (L.intensity == null ? 1 : L.intensity), t });
      }
      near.sort((a, b) => b.a - a.a);
      const hd = SpriteEngine.hd(it.src), w = it.src.width, h = it.src.height;
      for (const n of near.slice(0, 2)) {
        const s = this.shadows.next(this.tex(hd));
        const len = 0.55 + n.t * 0.5;
        s.anchor.set((it.flip ? w - (it.x - it.px) : it.x - it.px) / w, (it.y - it.py - 1) / h);
        // Breite quer zur Lichtrichtung, Höhe vom Licht weg auf den Boden
        let ax = -n.dy, ay = n.dx * 0.5;
        if (ax < 0) { ax = -ax; ay = -ay; }
        const fx = (it.flip ? -1 : 1) / D;
        s.setFromMatrix(new PIXI.Matrix(ax * fx, ay * fx, (-n.dx * len) / D, (-n.dy * 0.5 * len) / D, snap(it.x), snap(it.y - 1)));
        s.tint = 0x000000;
        s.alpha = Math.min(0.7, n.a * LOOK.castShadow * (0.9 + f.ambient * 1.2));
      }
    }

    /** Sprite an Position setzen, bei Bedarf gespiegelt. */
    flipTo(s, it, x, y) {
      if (it.flip) { s.scale.x = -1 / D; s.position.set(x + it.src.width, y); } else s.position.set(x, y);
    }

    layItems(f) {
      const { shadows, actors, nActors, sparks } = this;
      shadows.begin(); actors.begin(); nActors.begin(); sparks.begin();
      for (const it of f.items) {
        const x = snap(it.px), y = snap(it.py + (it.bob != null ? it.bob - 1 : 0));
        if (it.kind === 'shadow') {
          const t = this.blob(it.w), s = shadows.next(t);
          s.position.set(snap(it.x - t.width / D / 2), snap(it.y - t.height / D / 2 - 1));
          s.alpha = LOOK.blobShadow;
        } else if (it.kind === 'slash') {
          const s = sparks.next(this.tex(SpriteEngine.hd(it.canvas)));
          s.position.set(x, y); s.blendMode = 'add';
        } else if (it.kind === 'ghost') {
          this.flipTo(actors.next(this.tex(it.hd)), it, x, y);
          const g = sparks.next(this.tex(it.glow));
          this.flipTo(g, it, x, y); g.blendMode = 'add';
        } else {
          if (f.lit && it.x != null) this.castShadows(it, f);
          const hd = SpriteEngine.hd(it.src);
          const s = actors.next(this.tex(hd));
          this.flipTo(s, it, x, y);
          if (it.alpha != null) s.alpha = it.alpha;
          nActors.next(this.normalTex(it)).position.set(x, y);
          if (it.flash) {
            const sil = this.tex(SpriteEngine.silhouette(hd, '#fff4e0'));
            const a = actors.next(sil); this.flipTo(a, it, x, y); a.alpha = 0.85;
            const b = sparks.next(sil); this.flipTo(b, it, x, y); b.alpha = 0.45; b.blendMode = 'add';
          }
        }
      }
      shadows.end(); actors.end(); nActors.end();
      // Partikel: normale in die Welt, leuchtende über das Licht
      this.dust.begin();
      for (const p of f.particles || []) {
        if (p.fog) continue; // Nebel übernimmt der Shader
        const s = (p.additive ? sparks : this.dust).next(PIXI.Texture.WHITE);
        const t = 1 - p.age / p.life, size = p.size === 1 ? 1 : p.size - 0.5;
        s.position.set(snap(p.x - size / 2), snap(p.y - size / 2));
        s.width = size; s.height = size;
        s.tint = (p.color[0] << 16) | (p.color[1] << 8) | p.color[2];
        s.alpha = Math.max(0, p.alpha * Math.ceil(t * 8) / 8);
        if (p.additive) s.blendMode = 'add';
      }
      this.dust.end(); sparks.end();
    }

    /* ---------- Licht ---------- */

    /** Die wichtigsten Lichter (nah an der Bildmitte, stark) in die Uniforms. */
    setLights(f) {
      const list = f.lights.filter((L) => L && L.radius > 0)
        .map((L) => ({ L, w: (L.intensity == null ? 1 : L.intensity) * L.radius / (80 + Math.hypot(L.x - C.FIELD_W / 2, L.y - C.FIELD_H / 2)) }))
        .sort((a, b) => b.w - a.w).slice(0, S.MAX_LIGHTS);
      list.forEach(({ L }, i) => {
        // Flackern hängt an der Raumposition, sonst ändert es sich beim Scrollen
        const fl = Lighting.flicker({ flicker: L.flicker, x: L.x + f.cam.x, y: L.y + f.cam.y }, f.time);
        const col = L.color || [255, 200, 140];
        this.lightPos.set([L.x + f.shake[0], L.y + f.shake[1], L.radius * (L.flicker ? 0.97 + 0.03 * fl : 1) * 1.06, (L.intensity == null ? 1 : L.intensity) * fl], i * 4);
        this.lightCol.set([col[0] / 255, col[1] / 255, col[2] / 255, L.glow == null ? 0.22 : L.glow], i * 4);
      });
      return list.length;
    }

    /* ---------- Bild ---------- */

    /**
     * f = { room, cam, shake:[x,y], items, particles, lights (Bildschirm-Koordinaten),
     *       ambient, fx, time, lit, fade } oder null (nur HUD)
     */
    render(f) {
      if (this.dead) return;
      const r = this.renderer;
      if (f && f.room) {
        this.layTiles(f.room, f.cam);
        this.layItems(f);
        for (const [s, phase] of this.swaying) s.skew.x = (Math.sin(f.time * 1.15 + phase) * 0.7 + Math.sin(f.time * 2.3 + phase * 1.9) * 0.3) * LOOK.sway;

        const ox = (f.shake[0] - f.cam.x) * D, oy = (f.shake[1] - f.cam.y) * D;
        for (const root of [this.worldRoot, this.normalRoot]) { root.scale.set(D); root.position.set(ox, oy); }
        r.render({ container: this.worldRoot, target: this.world, clear: true, clearColor: [5 / 255, 4 / 255, 7 / 255, 1] });
        r.render({ container: this.normalRoot, target: this.normal, clear: true, clearColor: [128 / 255, 128 / 255, 0, 1] });

        if (f.lit) {
          r.render({ container: this.extract, target: this.bloomA[0], clear: true, clearColor: [0, 0, 0, 1] });
          this.sparkRoot.scale.set(D / 4); this.sparkRoot.position.set(ox / 4, oy / 4);
          r.render({ container: this.sparkRoot, target: this.bloomA[0], clear: false });
          for (const [mesh, to] of this.blurPasses) r.render({ container: mesh, target: to, clear: true, clearColor: [0, 0, 0, 1] });
        }

        const g = this.compose.shader.resources.u, u = g.uniforms;
        u.uCount = this.setLights(f);
        u.uCam[0] = f.cam.x - f.shake[0]; u.uCam[1] = f.cam.y - f.shake[1];
        u.uTime = f.time % 3600; u.uAmbient = f.ambient; u.uLit = f.lit ? 1 : 0;
        u.uTexel = this.scale / D; u.uFade = f.fade || 0;
        u.uFog = f.fx === 'fog' ? LOOK.fog : 0;
        u.uTint.set(LOOK.tint[f.fx] || LOOK.tint.none);
        u.uLook.set([LOOK.spriteLight, LOOK.groundRelief, LOOK.rim, LOOK.bloom]);
        u.uLook2.set([LOOK.vignette, LOOK.saturation, LOOK.lightColor, LOOK.halo]);
        g.update();
        r.render({ container: this.screen, clear: true });
        const k = this.scale;
        this.sparkRoot.scale.set(k); this.sparkRoot.position.set((f.shake[0] - f.cam.x) * k, (f.shake[1] - f.cam.y + C.HUD_H) * k);
        r.render({ container: this.sparkRoot, clear: false });
      }
      const hg = this.hudQuad.shader.resources.u;
      hg.uniforms.uTexel = this.scale / D;
      hg.update();
      r.render({ container: this.hudRoot, clear: !(f && f.room) });
    }

    destroy() {
      this.dead = true;
      try { this.renderer.destroy(); } catch (e) { /* Kontext schon weg */ }
    }
  }

  PixiScene.LOOK = LOOK;
  Eboria.Shared.PixiScene = PixiScene;
})();

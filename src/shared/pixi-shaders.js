/*
 * Shader der PixiScene (GLSL ES 3.0, WebGL 2).
 * Koordinaten: vUV 0–1 über das Spielfeld, links oben = 0/0.
 */
(function () {
  'use strict';

  const MAX_LIGHTS = 32;

  const VERT = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 m = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((m * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}`;

  /** Vergrößern mit scharfen Pixeln: Übergänge sind nur einen Bildschirmpixel breit. */
  const SHARP = `
vec2 sharpUV(vec2 tx, vec2 size, float k) {
  if (k < 1.0) return tx / size;
  vec2 seam = floor(tx + 0.5);
  return (seam + clamp((tx - seam) * k, -0.5, 0.5)) / size;
}`;

  const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 1.7) * 0.15; }`;

  /** Einfaches Bild (HUD), scharf skaliert. */
  const IMAGE = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 finalColor;
uniform sampler2D uImage;
uniform vec2 uSize;
uniform float uTexel;
${SHARP}
void main() { finalColor = texture(uImage, sharpUV(vUV * uSize, uSize, uTexel)); }`;

  /** Leuchtende Pixel der Szene verkleinert herausziehen (Vorlage fürs Glühen). */
  const EXTRACT = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 finalColor;
uniform sampler2D uWorld;
uniform sampler2D uNormal;
void main() {
  ivec2 size = textureSize(uWorld, 0);
  ivec2 p = ivec2(vUV * vec2(size)) - 2;
  vec3 sum = vec3(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    ivec2 q = clamp(p + ivec2(x, y), ivec2(0), size - 1);
    float e = max(0.0, texelFetch(uNormal, q, 0).b - 0.51) * 2.0;
    vec3 c = texelFetch(uWorld, q, 0).rgb;
    sum += c * c * e;
  }
  finalColor = vec4(sum / 16.0 * 1.6, 1.0);
}`;

  const BLUR = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 finalColor;
uniform sampler2D uImage;
uniform vec2 uStep;
void main() {
  vec3 c = texture(uImage, vUV).rgb * 0.1964;
  c += (texture(uImage, vUV + uStep * 1.41).rgb + texture(uImage, vUV - uStep * 1.41).rgb) * 0.2969;
  c += (texture(uImage, vUV + uStep * 3.29).rgb + texture(uImage, vUV - uStep * 3.29).rgb) * 0.0945;
  c += (texture(uImage, vUV + uStep * 5.18).rgb + texture(uImage, vUV - uStep * 5.18).rgb) * 0.0104;
  finalColor = vec4(c, 1.0);
}`;

  /** Szene + Licht + Wasser + Nebel + Farbstimmung in Bildschirmauflösung. */
  const COMPOSE = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 finalColor;
uniform sampler2D uWorld;
uniform sampler2D uNormal;
uniform sampler2D uBloomA;
uniform sampler2D uBloomB;
uniform vec4 uLightPos[${MAX_LIGHTS}];   // x, y, Radius, Stärke (Einheiten: 640×320)
uniform vec4 uLightCol[${MAX_LIGHTS}];   // r, g, b, Schein
uniform float uCount;
uniform vec2 uCam;
uniform float uTime;
uniform float uAmbient;
uniform float uLit;        // 0 = ohne Licht (Vorschau)
uniform float uTexel;      // Bildschirmpixel je HD-Pixel
uniform float uFog;
uniform float uFade;
uniform vec3 uTint;
uniform vec4 uLook;        // Figurenlicht, Bodenrelief, Lichtkante, Glühen
uniform vec4 uLook2;       // Vignette, Sättigung, Lichtfarbe, Schein
${SHARP}
${NOISE}
const vec3 NIGHT = vec3(7.0, 5.0, 16.0) / 255.0;
float luma(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
bool isWater(float code) { return code > 0.15 && code < 0.35; }

void main() {
  ivec2 isize = textureSize(uWorld, 0);
  vec2 size = vec2(isize);
  vec2 tx = vUV * size;
  ivec2 top = isize - 1;
  ivec2 ip = clamp(ivec2(tx), ivec2(0), top);
  vec2 p = tx * 0.5;                          // Spielfeld-Einheiten
  vec2 wp = floor((p + uCam) * 2.0) * 0.5;    // Raum-Koordinate im HD-Raster

  vec4 nm = texelFetch(uNormal, ip, 0);
  bool water = isWater(nm.b), figure = nm.b > 0.45;
  float emis = figure ? clamp((nm.b - 0.502) * 2.0, 0.0, 1.0) : 0.0;
  vec3 base = texture(uWorld, sharpUV(tx, size, uTexel)).rgb;

  float glint = 0.0;
  if (water) {
    // Oberfläche zieht in ganzen HD-Pixeln, damit der Pixel-Look bleibt
    float wave = sin(wp.y * 0.55 + uTime * 1.3) + sin(wp.y * 0.21 - uTime * 0.8 + wp.x * 0.05);
    ivec2 q = clamp(ip + ivec2(int(floor(wave * 1.6)), 0), ivec2(0), top);
    if (isWater(texelFetch(uNormal, q, 0).b)) base = texelFetch(uWorld, q, 0).rgb;
    float n1 = noise(vec2(wp.x * 0.075 + uTime * 0.22, wp.y * 0.42 - uTime * 0.13));
    float n2 = noise(vec2(wp.x * 0.11 - uTime * 0.17, wp.y * 0.5 + 9.0));
    glint = smoothstep(0.62, 0.8, n1 * 0.6 + n2 * 0.5);
    base = base * 1.15 + vec3(0.035, 0.085, 0.11) * glint;
    // Uferlinie
    float shore = 0.0;
    float reach = 3.0 + 1.5 * sin(uTime * 1.1 + wp.x * 0.18 + wp.y * 0.13);
    for (int k = 1; k <= 5; k++) {
      if (float(k) > reach) break;
      bool dry = !isWater(texelFetch(uNormal, clamp(ip + ivec2(0, -k), ivec2(0), top), 0).b) ||
                 !isWater(texelFetch(uNormal, clamp(ip + ivec2(k, 0), ivec2(0), top), 0).b) ||
                 !isWater(texelFetch(uNormal, clamp(ip + ivec2(-k, 0), ivec2(0), top), 0).b) ||
                 !isWater(texelFetch(uNormal, clamp(ip + ivec2(0, k), ivec2(0), top), 0).b);
      if (dry) { shore = 1.0 - float(k - 1) / 5.0; break; }
    }
    base += vec3(0.07, 0.11, 0.12) * shore;
  }

  // Oberflächenrichtung: Figuren aus der Normalen-Textur, Boden aus Helligkeitskanten
  vec2 n = nm.rg * 2.0 - 1.004;
  if (!figure) {
    float l = luma(texelFetch(uWorld, clamp(ip - ivec2(1, 0), ivec2(0), top), 0).rgb);
    float r = luma(texelFetch(uWorld, clamp(ip + ivec2(1, 0), ivec2(0), top), 0).rgb);
    float u = luma(texelFetch(uWorld, clamp(ip - ivec2(0, 1), ivec2(0), top), 0).rgb);
    float d = luma(texelFetch(uWorld, clamp(ip + ivec2(0, 1), ivec2(0), top), 0).rgb);
    n = clamp(vec2(r - l, d - u) * -4.0, -0.8, 0.8);
  }
  float strength = figure ? uLook.x : uLook.y;
  float edge = figure ? smoothstep(0.55, 0.95, length(n)) : 0.0;

  float lum = 0.0;
  vec3 col = vec3(0.0), halo = vec3(0.0), rim = vec3(0.0);
  int count = int(uCount);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= count) break;
    vec4 L = uLightPos[i], K = uLightCol[i];
    vec2 d = L.xy - p;
    float dist = length(d), t = dist / L.z;
    if (t >= 1.0) continue;
    float f = (1.0 - t) * (1.0 - t * 0.35);
    f *= smoothstep(1.0, 0.75, t) * 0.35 + 0.65;
    float k = dot(n, d / (dist + 10.0));
    float a = f * L.w * max(0.0, 1.0 + k * strength);
    lum += a;
    col += K.rgb * a;
    halo += K.rgb * f * f * L.w * K.a;
    rim += K.rgb * pow(max(k, 0.0), 1.5) * edge * f * L.w;
  }

  vec3 c = base;
  if (uLit > 0.5) {
    float lit = 1.0 - pow(1.0 - min(lum, 1.0), 1.2);
    vec3 night = base * vec3(0.10, 0.13, 0.21) + NIGHT;
    c = mix(base, night, uAmbient * (1.0 - lit));
    vec3 hue = col / max(max(col.r, max(col.g, col.b)), 0.001);
    float warm = clamp(uAmbient * 1.25, 0.0, 1.0) * lit;
    c *= mix(vec3(1.0), hue * 1.14, warm * uLook2.z);
    c += base * col * 0.22 * warm;                                   // Lichtkern überstrahlt leicht
    c += halo * uLook2.w * (0.35 + luma(base) * 1.6) * (1.0 + glint * 3.0);
    c += rim * uLook.z * (base * 1.2 + 0.06);
    c = mix(c, base * 1.25, emis);
    c += (texture(uBloomA, vUV).rgb * 0.75 + texture(uBloomB, vUV).rgb * 0.9) * uLook.w;
    if (uFog > 0.0) {
      vec2 fp = (p + uCam) * vec2(0.0085, 0.017);
      float a = fbm(fp + vec2(uTime * -0.035, uTime * 0.006)), b = fbm(fp * 1.7 + vec2(uTime * -0.06, 3.0));
      float dens = smoothstep(0.36, 0.85, a * 0.65 + b * 0.45) * uFog;
      vec3 fog = vec3(0.34, 0.39, 0.42) * (1.0 - uAmbient * 0.55) + col * 0.16 + halo * 0.5;
      c = mix(c, fog, dens * (figure ? 0.75 : 1.0));
    }
    c = mix(vec3(luma(c)), c, uLook2.y) * uTint;
    vec2 v = (vUV - 0.5) * vec2(1.75, 1.45);
    c *= 1.0 - uLook2.x * smoothstep(0.45, 1.25, length(v));
  }
  c *= 1.0 - uFade;
  c += (hash(gl_FragCoord.xy * 0.37 + fract(uTime)) - 0.5) / 255.0;  // gegen Farbstufen
  finalColor = vec4(c, 1.0);
}`;

  Eboria.Shared.PixiShaders = { VERT, IMAGE, EXTRACT, BLUR, COMPOSE, MAX_LIGHTS };
})();

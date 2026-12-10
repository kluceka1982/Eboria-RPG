/*
 * Bitmap-Pixelfont 5×7 (Großbuchstaben, Ziffern, Umlaute, Satzzeichen, Pfeile).
 * Text wird automatisch in Großbuchstaben gesetzt (ß bleibt erhalten).
 * Skalierung 1 = kleine HUD-Schrift, 2 = Überschriften. Mit Schlagschatten.
 */
(function () {
  'use strict';

  // Jede Glyphe: 7 Zeilen à 5 Bit, Leerzeichen-getrennt
  const GLYPHS = {
    'A': '01110 10001 10001 11111 10001 10001 10001',
    'B': '11110 10001 10001 11110 10001 10001 11110',
    'C': '01110 10001 10000 10000 10000 10001 01110',
    'D': '11100 10010 10001 10001 10001 10010 11100',
    'E': '11111 10000 10000 11110 10000 10000 11111',
    'F': '11111 10000 10000 11110 10000 10000 10000',
    'G': '01110 10001 10000 10111 10001 10001 01111',
    'H': '10001 10001 10001 11111 10001 10001 10001',
    'I': '01110 00100 00100 00100 00100 00100 01110',
    'J': '00111 00010 00010 00010 00010 10010 01100',
    'K': '10001 10010 10100 11000 10100 10010 10001',
    'L': '10000 10000 10000 10000 10000 10000 11111',
    'M': '10001 11011 10101 10101 10001 10001 10001',
    'N': '10001 10001 11001 10101 10011 10001 10001',
    'O': '01110 10001 10001 10001 10001 10001 01110',
    'P': '11110 10001 10001 11110 10000 10000 10000',
    'Q': '01110 10001 10001 10001 10101 10010 01101',
    'R': '11110 10001 10001 11110 10100 10010 10001',
    'S': '01111 10000 10000 01110 00001 00001 11110',
    'T': '11111 00100 00100 00100 00100 00100 00100',
    'U': '10001 10001 10001 10001 10001 10001 01110',
    'V': '10001 10001 10001 10001 10001 01010 00100',
    'W': '10001 10001 10001 10101 10101 10101 01010',
    'X': '10001 10001 01010 00100 01010 10001 10001',
    'Y': '10001 10001 10001 01010 00100 00100 00100',
    'Z': '11111 00001 00010 00100 01000 10000 11111',
    'Ä': '01010 00000 01110 10001 11111 10001 10001',
    'Ö': '01010 00000 01110 10001 10001 10001 01110',
    'Ü': '01010 00000 10001 10001 10001 10001 01110',
    'ß': '01100 10010 10010 10110 10001 10001 10110',
    '0': '01110 10001 10011 10101 11001 10001 01110',
    '1': '00100 01100 00100 00100 00100 00100 01110',
    '2': '01110 10001 00001 00010 00100 01000 11111',
    '3': '11111 00010 00100 00010 00001 10001 01110',
    '4': '00010 00110 01010 10010 11111 00010 00010',
    '5': '11111 10000 11110 00001 00001 10001 01110',
    '6': '00110 01000 10000 11110 10001 10001 01110',
    '7': '11111 00001 00010 00100 01000 01000 01000',
    '8': '01110 10001 10001 01110 10001 10001 01110',
    '9': '01110 10001 10001 01111 00001 00010 01100',
    '.': '00000 00000 00000 00000 00000 01100 01100',
    ',': '00000 00000 00000 00000 01100 00100 01000',
    ':': '00000 01100 01100 00000 01100 01100 00000',
    ';': '00000 01100 01100 00000 01100 00100 01000',
    '!': '00100 00100 00100 00100 00100 00000 00100',
    '?': '01110 10001 00001 00010 00100 00000 00100',
    '-': '00000 00000 00000 11111 00000 00000 00000',
    '+': '00000 00100 00100 11111 00100 00100 00000',
    '/': '00000 00001 00010 00100 01000 10000 00000',
    '(': '00010 00100 01000 01000 01000 00100 00010',
    ')': '01000 00100 00010 00010 00010 00100 01000',
    "'": '01100 00100 01000 00000 00000 00000 00000',
    '"': '01010 01010 01010 00000 00000 00000 00000',
    '%': '11000 11001 00010 00100 01000 10011 00011',
    '=': '00000 00000 11111 00000 11111 00000 00000',
    '_': '00000 00000 00000 00000 00000 00000 11111',
    '<': '00010 00100 01000 10000 01000 00100 00010',
    '>': '01000 00100 00010 00001 00010 00100 01000',
    '#': '01010 01010 11111 01010 11111 01010 01010',
    '↑': '00100 01110 10101 00100 00100 00100 00100',
    '↓': '00100 00100 00100 00100 10101 01110 00100',
    '←': '00000 00100 01000 11111 01000 00100 00000',
    '→': '00000 00100 00010 11111 00010 00100 00000',
    '×': '00000 10001 01010 00100 01010 10001 00000',
    '·': '00000 00000 00000 01100 01100 00000 00000',
    '♥': '00000 01010 11111 11111 01110 00100 00000',
    ' ': '00000 00000 00000 00000 00000 00000 00000',
  };
  const ALIAS = { '–': '-', '—': '-', '„': '"', '“': '"', '”': '"', '‚': "'", '‘': "'", '’': "'", '…': '.' };

  const ROWS = {};
  for (const [ch, s] of Object.entries(GLYPHS)) ROWS[ch] = s.split(' ').map((r) => parseInt(r, 2));

  const cache = new Map();

  function glyphCanvas(ch, color, scale) {
    const key = ch + '|' + color + '|' + scale;
    let cv = cache.get(key);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = 5 * scale; cv.height = 7 * scale;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = color;
    const rows = ROWS[ch] || ROWS['?'];
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 5; x++) {
        if (rows[y] & (1 << (4 - x))) ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    cache.set(key, cv);
    return cv;
  }

  function normalize(text) {
    let out = '';
    for (const ch of String(text)) {
      if (ch === 'ß' || ROWS[ch]) { out += ch; continue; }
      const a = ALIAS[ch];
      if (a) { out += a; continue; }
      const up = ch.toUpperCase();
      out += ROWS[up] ? up : (up === 'SS' ? 'ß' : '?');
    }
    return out;
  }

  const PixelFont = {
    CHAR_W: 5,
    CHAR_H: 7,

    measure(text, scale) {
      scale = scale || 1;
      const n = normalize(text).length;
      return n ? n * 6 * scale - scale : 0;
    },

    /**
     * Text zeichnen. o = { color, shadow (Farbe oder false), scale, align: 'left'|'center'|'right' }
     */
    draw(ctx, text, x, y, o) {
      o = o || {};
      const scale = o.scale || 1;
      const t = normalize(text);
      let w = t.length * 6 * scale - scale;
      if (o.align === 'center') x -= Math.floor(w / 2);
      else if (o.align === 'right') x -= w;
      x = Math.round(x); y = Math.round(y);
      const { blit } = Eboria.Shared.SpriteEngine;
      const color = o.color || '#e8dcc0';
      const shadow = o.shadow === false ? null : (o.shadow || 'rgba(0,0,0,0.85)');
      for (let i = 0; i < t.length; i++) {
        const ch = t[i];
        if (ch === ' ') continue;
        const gx = x + i * 6 * scale;
        if (shadow) blit(ctx, glyphCanvas(ch, shadow, scale), gx + scale, y + scale);
        blit(ctx, glyphCanvas(ch, color, scale), gx, y);
      }
      return w;
    },

    /** Zeilenumbruch nach maximaler Breite (in Pixeln). */
    wrap(text, maxW, scale) {
      const words = String(text).split(/\s+/);
      const lines = [];
      let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (PixelFont.measure(test, scale) > maxW && line) { lines.push(line); line = w; }
        else line = test;
      }
      if (line) lines.push(line);
      return lines;
    },
  };

  Eboria.Shared.PixelFont = PixelFont;
})();

// The World in One Day — Friday 27 November 2026.
// Node 22, standard library only. Draws a 1024x1024 newspaper front page
// with a hand-built 5x7 bitmap font and a small PNG encoder (node:zlib).
// No network, no randomness, no clock: two runs write identical bytes.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

type RGB = [number, number, number];
const PAPER: RGB = [248, 243, 230];
const INK: RGB = [22, 22, 22];
const RED: RGB = [176, 30, 36];
const BLUE: RGB = [29, 78, 137];
const SKY: RGB = [213, 231, 240];
const SEA: RGB = [168, 203, 219];
const GREY: RGB = [96, 96, 90];
const LIGHT: RGB = [234, 227, 206];
const YELLOW: RGB = [232, 180, 40];

// ---------------------------------------------------------------- canvas
const buf = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  buf[i * 3] = PAPER[0];
  buf[i * 3 + 1] = PAPER[1];
  buf[i * 3 + 2] = PAPER[2];
}

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPx(i, j, c);
}

function frame(x: number, y: number, w: number, h: number, c: RGB, t = 2): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  fillRect(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  fillRect(x, y, t, h, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  for (let s = 0; s <= n; s++) {
    const x = Math.round(x0 + (dx * s) / n);
    const y = Math.round(y0 + (dy * s) / n);
    fillRect(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, c);
  }
}

function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let j = -r; j <= r; j++) {
    for (let i = -r; i <= r; i++) {
      if (i * i + j * j <= r * r) setPx(cx + i, cy + j, c);
    }
  }
}

function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const edges: Array<[number, number, number, number]> = [
    [x0, y0, x1, y1],
    [x1, y1, x2, y2],
    [x2, y2, x0, y0],
  ];
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
    }
    if (xs.length >= 2) {
      const a = Math.min(...xs);
      const b = Math.max(...xs);
      for (let x = Math.ceil(a); x <= Math.floor(b); x++) setPx(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- 5x7 font
// Each glyph is 7 rows of 5 cells ('#' = ink, '.' = blank).
const GLYPHS: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '..#..', '.#...'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '—': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '–': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '•': ['.....', '.....', '.###.', '.###.', '.###.', '.....', '.....'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '%': ['##..#', '##.#.', '....#', '...#.', '..#..', '.#.##', '#.##.'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  $: ['..#..', '.####', '#.#.#', '.###.', '..#.#', '####.', '..#..'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '*': ['.....', '.#.#.', '.###.', '#####', '.###.', '.#.#.', '.....'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '[': ['.###.', '.#...', '.#...', '.#...', '.#...', '.#...', '.###.'],
  ']': ['.###.', '...#.', '...#.', '...#.', '...#.', '...#.', '.###.'],
};

function glyphFor(ch: string): string[] {
  if (ch === '’' || ch === '‘') return GLYPHS["'"];
  return GLYPHS[ch] ?? GLYPHS[' '];
}

function textWidth(s: string, scale: number): number {
  const up = s.toUpperCase();
  let w = 0;
  for (const _ch of up) w += 6 * scale;
  return w > 0 ? w - scale : 0;
}

function drawText(
  x: number,
  y: number,
  s: string,
  scale: number,
  c: RGB,
  align: 'left' | 'center' = 'left',
): void {
  const up = s.toUpperCase();
  const w = textWidth(up, scale);
  let cx = align === 'center' ? x - Math.floor(w / 2) : x;
  for (const ch of up) {
    const g = glyphFor(ch);
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === '#') fillRect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}

function wrap(s: string, scale: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (textWidth(t, scale) <= maxW) {
      cur = t;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawLines(x: number, y: number, lines: string[], scale: number, c: RGB, leading: number): void {
  lines.forEach((ln, i) => drawText(x, y + i * leading, ln, scale, c));
}

// ---------------------------------------------------------------- PNG encoder
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(buf.subarray(y * W * 3, (y + 1) * W * 3)).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- pictograms
// Every picture on the page is drawn by code: a drone, a capsized tanker,
// a storm cloud, a chessboard. No image is pasted in from outside.

function drawBlast(cx: number, cy: number, r: number, c: RGB): void {
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    line(cx, cy, Math.round(cx + r * Math.cos(ang)), Math.round(cy + r * Math.sin(ang)), c, 3);
  }
  disc(cx, cy, Math.max(3, Math.floor(r / 3)), c);
}

function drawDrone(cx: number, cy: number): void {
  // Four rotor arms and spinning rotors.
  line(cx - 34, cy - 16, cx + 34, cy + 16, INK, 3);
  line(cx + 34, cy - 16, cx - 34, cy + 16, INK, 3);
  for (const [rx, ry] of [
    [cx - 34, cy - 16],
    [cx + 34, cy - 16],
    [cx - 34, cy + 16],
    [cx + 34, cy + 16],
  ] as Array<[number, number]>) {
    hline(rx - 16, ry - 2, 32, INK, 3);
    disc(rx, ry, 4, INK);
  }
  // Body, camera eye and tail fin.
  fillRect(cx - 26, cy - 9, 52, 18, INK);
  disc(cx + 12, cy, 5, RED);
  tri(cx - 26, cy - 9, cx - 40, cy - 2, cx - 26, cy + 4, INK);
  // Dotted flight path trailing behind it.
  for (let i = 0; i < 5; i++) disc(cx - 58 - i * 12, cy + 26 + i * 3, 2, GREY);
}

function drawSkyline(x: number, y: number, w: number, h: number): void {
  // Simple city blocks with lit windows.
  const base = y + h;
  // Four blocks that stay inside the box: they span x+0 .. x+124 at most.
  const blocks: Array<[number, number, number]> = [
    [0, 28, 26],
    [32, 34, 40],
    [70, 26, 22],
    [100, 24, 34],
  ];
  for (const [bx, bw, bh] of blocks) {
    fillRect(x + bx, base - bh, bw, bh, INK);
    for (let wy = base - bh + 6; wy < base - 6; wy += 10) {
      for (let wx = x + bx + 6; wx < x + bx + bw - 4; wx += 10) {
        fillRect(wx, wy, 4, 5, YELLOW);
      }
    }
  }
  void w;
}

function drawTanker(cx: number, cy: number): void {
  // Sea, waves and a hull rolled on its side.
  fillRect(cx - 62, cy + 18, 124, 30, SEA);
  for (let i = 0; i < 3; i++) {
    hline(cx - 58 + i * 8, cy + 26 + i * 8, 26, PAPER, 2);
    hline(cx + 6 - i * 4, cy + 30 + i * 8, 22, PAPER, 2);
  }
  // Capsized hull: dark keel up, red belly showing.
  tri(cx - 52, cy + 14, cx + 52, cy + 14, cx + 40, cy - 12, INK);
  fillRect(cx - 40, cy - 12, 80, 8, RED);
  line(cx - 52, cy + 14, cx - 40, cy - 12, INK, 3);
  // Smoke curling from the wreck.
  disc(cx + 44, cy - 22, 7, GREY);
  disc(cx + 54, cy - 32, 9, GREY);
  disc(cx + 40, cy - 34, 5, GREY);
}

function drawStorm(cx: number, cy: number): void {
  // Heavy cloud, rain and a lightning bolt.
  disc(cx - 22, cy - 8, 18, GREY);
  disc(cx + 6, cy - 16, 22, GREY);
  disc(cx + 28, cy - 6, 16, GREY);
  fillRect(cx - 38, cy - 8, 76, 16, GREY);
  for (let i = 0; i < 5; i++) {
    line(cx - 36 + i * 16, cy + 14, cx - 42 + i * 16, cy + 34, BLUE, 3);
  }
  line(cx + 8, cy + 6, cx - 2, cy + 26, YELLOW, 4);
  line(cx - 2, cy + 26, cx + 8, cy + 26, YELLOW, 4);
  line(cx + 8, cy + 26, cx - 4, cy + 44, YELLOW, 4);
}

function drawChess(cx: number, cy: number): void {
  // A 4x4 board with a white king standing on it.
  const s = 24;
  const x0 = cx - 2 * s;
  const y0 = cy - 2 * s;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if ((r + c) % 2 === 0) fillRect(x0 + c * s, y0 + r * s, s, s, INK);
      else fillRect(x0 + c * s, y0 + r * s, s, s, PAPER);
    }
  }
  frame(x0, y0, 4 * s, 4 * s, INK, 2);
  // King: a small white piece standing on a dark square, fully inside it.
  const kx = cx - 12;
  const ky = cy - 12;
  disc(kx, ky - 6, 5, PAPER);
  fillRect(kx - 6, ky, 12, 3, PAPER);
  tri(kx - 7, ky + 8, kx, ky + 2, kx + 7, ky + 8, PAPER);
  fillRect(kx - 8, ky + 8, 16, 3, PAPER);
}

// ---------------------------------------------------------------- the page
function panel(
  px: number,
  py: number,
  kicker: string,
  head1: string,
  head2: string,
  deck: string,
  tag: string,
  icon: 'gaza' | 'tanker' | 'storm' | 'chess',
  caption: string,
): void {
  const W_P = 480;
  const H_P = 176;
  frame(px, py, W_P, H_P, INK, 2);
  const tx = px + 14;
  drawText(tx, py + 12, kicker, 1, RED);
  drawText(tx, py + 30, head1, 2, INK);
  drawText(tx, py + 52, head2, 2, INK);
  const deckLines = wrap(deck, 1, 296);
  drawLines(tx, py + 78, deckLines, 1, INK, 13);
  hline(tx, py + 148, 296, LIGHT, 2);
  drawText(tx, py + 156, tag, 1, GREY);
  // Illustration box on the right.
  const ix = px + 322;
  const iy = py + 12;
  fillRect(ix, iy, 144, 152, LIGHT);
  frame(ix, iy, 144, 152, INK, 1);
  const icx = ix + 72;
  const icy = iy + 62;
  if (icon === 'gaza') {
    drawSkyline(ix + 8, iy + 34, 128, 84);
    drawBlast(ix + 112, iy + 26, 16, RED);
    disc(ix + 26, iy + 22, 6, GREY);
    disc(ix + 40, iy + 14, 8, GREY);
  } else if (icon === 'tanker') {
    drawTanker(icx, icy + 6);
  } else if (icon === 'storm') {
    drawStorm(icx, icy + 4);
  } else {
    drawChess(icx, icy + 10);
  }
  drawText(icx, iy + 132, caption, 1, INK, 'center');
}

function buildPage(): void {
  // Outer double border.
  frame(14, 14, 996, 996, INK, 3);
  frame(22, 22, 980, 980, INK, 1);

  // Dateline and masthead.
  drawText(512, 30, 'FRIDAY 27 NOVEMBER 2026', 2, RED, 'center');
  hline(24, 52, 976, INK, 1);
  drawText(512, 60, 'THE WORLD IN ONE DAY', 5, INK, 'center');
  hline(24, 106, 976, INK, 3);
  hline(24, 112, 976, INK, 1);
  drawText(512, 120, "THE DAY'S WORLD NEWS — IN ONE PICTURE", 2, INK, 'center');

  // ---- Lead story: Iran drone strike in Kuwait.
  drawText(32, 152, 'LEAD — MIDDLE EAST', 1, RED);
  drawText(32, 172, 'IRAN DRONE STRIKE', 4, INK);
  drawText(32, 204, 'KILLS TWO IN KUWAIT', 4, INK);
  hline(32, 242, 560, RED, 3);
  const leadDeck = wrap(
    'Two Italian workers are killed in a drone attack in Kuwait. Kuwait and Italy confirm the deaths; Iran denies responsibility.',
    2,
    560,
  );
  drawLines(32, 254, leadDeck, 2, INK, 19);
  drawText(32, 322, 'REPORTED FRIDAY 27 NOVEMBER 2026', 1, GREY);
  // Drone illustration on the right of the lead.
  fillRect(624, 150, 368, 246, SKY);
  frame(624, 150, 368, 246, INK, 2);
  drawDrone(800, 240);
  drawBlast(908, 318, 18, RED);
  drawSkyline(636, 296, 344, 100);
  fillRect(624, 368, 368, 28, INK);
  drawText(808, 376, 'A DRONE ATTACK IN KUWAIT', 1, PAPER, 'center');

  hline(24, 412, 976, INK, 2);

  // ---- Four stories in a 2x2 grid.
  panel(
    24, 424, 'GAZA', 'GAZA: ISRAEL KILLS', 'HAMAS OFFICIAL',
    'An Israeli strike in Gaza kills a Hamas official, his wife and children. Hamas weighs its response.',
    'MIDDLE EAST', 'gaza', 'GAZA CITY',
  );
  panel(
    520, 424, 'MEDITERRANEAN', 'TANKER CAPSIZES', 'OFF IBIZA',
    'A diesel tanker carrying up to 7,000 tonnes capsizes near Ibiza. One person is killed.',
    'SPAIN', 'tanker', 'OFF IBIZA',
  );
  panel(
    24, 612, 'UNITED STATES', 'STORMS WRECK U.S.', 'THANKSGIVING',
    "Macy's 100th Thanksgiving Parade is delayed for the first time. 800,000+ homes lose power; 1,000+ flights cancelled or delayed.",
    'WEATHER', 'storm', 'NEW YORK',
  );
  panel(
    520, 612, 'WORLD CHESS', 'GUKESH HOLDS SINDAROV', 'IN MARATHON DRAW',
    'Game 3 of the World Chess Championship ends in a marathon draw.',
    'CHAMPIONSHIP', 'chess', 'GAME 3',
  );

  // ---- Britain strip.
  fillRect(24, 800, 976, 68, LIGHT);
  frame(24, 800, 976, 68, INK, 2);
  drawText(36, 810, 'BRITAIN', 1, RED);
  drawText(36, 826, 'UK MIGRATION LOWEST SINCE 1997', 2, INK);
  drawText(36, 848, 'Net migration falls to its lowest since 1997, outside the pandemic years.', 1, INK);

  // ---- Also today strip.
  drawText(24, 884, 'ALSO TODAY', 2, RED);
  hline(24, 904, 976, INK, 2);
  const also: string[] = [
    'Depardieu to stand trial over alleged 2018 rape',
    "Trump demands probe into 'fake' GDP figures; growth revised to 4.3%",
    'Musk: two SpaceX shares for every US child',
    'Brent crude holds above $90',
    'France faces presidential vote debacle',
    "Spain's De Cos chosen as next ECB president",
  ];
  const colX = [24, 524];
  const rowY = [910, 943, 976];
  also.forEach((item, i) => {
    const x = colX[i % 2];
    const y = rowY[Math.floor(i / 2)];
    const lines = wrap('•  ' + item, 1, 460);
    drawLines(x, y, lines, 1, INK, 11);
  });
}

// ---------------------------------------------------------------- run
function main(): void {
  buildPage();
  const png = encodePNG();
  // Self-check: a valid PNG signature and the 1 MiB size cap, before writing.
  const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!PNG_SIG.every((b, i) => png[i] === b)) throw new Error('PNG signature missing');
  if (png.length > 1048576) throw new Error(`entry.png too big: ${png.length} bytes`);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? './out';
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'entry.png'), png);
}

main();

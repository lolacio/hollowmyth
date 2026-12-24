// Every block texture, painted in code at 16x16. Each also gets a bump, glow and gloss map
// so the shaders can light individual pixels.
import { TEX, COLOURS } from './blocks.js';
import { rng, strSeed, clamp, lerp } from './noise.js';

export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const pal = (s) => s.split(' ').map((h) => hex('#' + h));

export class Px {
  constructor(name) { this.c = new Uint8ClampedArray(1024); this.h = new Float32Array(256); this.e = new Float32Array(256); this.s = new Float32Array(256); this.r = rng(strSeed(name)); this.bump = 1; }
  set(x, y, c, h, e, s) { x &= 15; y &= 15; const i = y * 16 + x; this.c[i * 4] = c[0]; this.c[i * 4 + 1] = c[1]; this.c[i * 4 + 2] = c[2]; this.c[i * 4 + 3] = c[3] ?? 255; if (h !== undefined) this.h[i] = h; if (e !== undefined) this.e[i] = e; if (s !== undefined) this.s[i] = s; }
  get(x, y) { const i = ((y & 15) * 16 + (x & 15)) * 4; return [this.c[i], this.c[i + 1], this.c[i + 2], this.c[i + 3]]; }
  mul(x, y, f) { const c = this.get(x, y); this.set(x, y, [c[0] * f, c[1] * f, c[2] * f, c[3]]); }
  clear(x, y) { this.set(x, y, [0, 0, 0, 0], 0, 0); }
  each(f) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) f(x, y); }
}
// tileable value noise, 0..1
function vnoise(r, cells) {
  const g = Array.from({ length: cells * cells }, () => r());
  return (x, y) => {
    const u = (x / 16) * cells, v = (y / 16) * cells, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, G = (p, q) => g[((q % cells) + cells) % cells * cells + ((p % cells) + cells) % cells];
    const s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
    return lerp(lerp(G(i, j), G(i + 1, j), s), lerp(G(i, j + 1), G(i + 1, j + 1), s), t);
  };
}
const mixed = (r) => { const a = vnoise(r, 4), b = vnoise(r, 8); return (x, y) => clamp((a(x, y) * 0.5 + b(x, y) * 0.35 + r() * 0.3 - 0.075), 0, 0.999); };
function ground(T, p, o = {}) { const n = mixed(T.r); T.each((x, y) => { const v = n(x, y); T.set(x, y, p[Math.floor(v * p.length)], v * (o.h ?? 1), 0, o.s ?? 0.05); }); }

function bricks(T, p, mortar, { bh = 4, bw = 8, glow = null, s = 0.15 } = {}) {
  const n = mixed(T.r), tone = Array.from({ length: 32 }, () => 0.86 + T.r() * 0.24);
  T.each((x, y) => {
    const row = Math.floor(y / bh), off = (row & 1) * (bw / 2), bx = Math.floor((x + off) / bw) % (16 / bw), lx = (x + off) % bw, ly = y % bh;
    if (lx === bw - 1 || ly === bh - 1) { T.set(x, y, glow ?? mortar, 0, glow ? 0.9 : 0, 0); return; }
    const f = tone[(row * 5 + bx) & 31] * (ly === 0 ? 1.12 : ly === bh - 2 ? 0.86 : 1) * (lx === 0 ? 1.05 : 1), c = p[Math.floor(n(x, y) * p.length)];
    T.set(x, y, c.map((v) => v * f), 0.75 + n(x, y) * 0.25, 0, s);
  });
}
function planks(T, p) {
  const n = vnoise(T.r, 4), t = [1, 0.92, 1.05, 0.96], cut = [3, 11, 6, 14];
  T.each((x, y) => {
    const b = y >> 2, ly = y & 3, g = (n(x * 0.5, y * 3) + T.r() * 0.25);
    let c = p[clamp(Math.floor(g * p.length * 0.85), 0, p.length - 1)], f = t[b], h = 0.8;
    if (ly === 3) { f *= 0.62; h = 0.2; } else if (x === cut[b]) { f *= 0.68; h = 0.3; } else if ((x === cut[b] + 1 || x === cut[b] - 1) && ly === 1) { f *= 0.75; }
    T.set(x, y, c.map((v) => v * f), h, 0, 0.12);
  });
}
function bark(T, p, o = {}) {
  const col = Array.from({ length: 16 }, () => T.r()), n = vnoise(T.r, 8);
  T.each((x, y) => { const v = clamp(col[x] * 0.6 + n(x * 2, y * 0.7) * 0.5, 0, 0.999); T.set(x, y, p[Math.floor(v * p.length)], v, 0, 0.03); });
  if (o.marks) for (let i = 0; i < 7; i++) { const x = T.r.int(0, 15), y = T.r.int(0, 15), w = T.r.int(1, 4); for (let k = 0; k < w; k++) T.set(x + k, y, o.marks, 0.1); }
  if (o.glow) for (let i = 0; i < 3; i++) { let x = T.r.int(0, 15), y = T.r.int(0, 15); for (let k = 0; k < 4; k++) { T.set(x, y, o.glow, 0.1, 0.8); y++; if (T.r() < 0.4) x += T.r() < 0.5 ? 1 : -1; } }
}
function rings(T, inner, b) {
  T.each((x, y) => {
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    if (d > 6.6) T.set(x, y, b[(x * 7 + y * 3) % b.length], 0.9); else { const v = Math.floor(d + T.r() * 0.5) & 1; T.set(x, y, inner[v ? 0 : Math.min(1 + (T.r() * 1.3 | 0), inner.length - 1)], v ? 0.4 : 0.6); }
  });
}
function leaves(T, p, o = {}) {
  const n = mixed(T.r), m = vnoise(T.r, 8);
  T.each((x, y) => { const v = n(x, y); if (m(x, y) + T.r() * 0.3 < 0.33) { T.set(x, y, [...p[0].map((q) => q * 0.6), 0], 0); return; } T.set(x, y, p[Math.floor(v * p.length)], v * 1.4, o.glow && v > 0.8 ? 0.7 : 0, 0.18); });
}
function sideOver(T, p, body, deep = 4) {
  body(T);
  const n = mixed(T.r);
  for (let x = 0; x < 16; x++) { const d = deep - 1 + T.r.int(-1, 1) + (T.r() < 0.2 ? 1 : 0); for (let y = 0; y <= d; y++) T.set(x, y, p[Math.floor(n(x, y) * p.length)].map((v) => v * (y === d ? 0.78 : 1)), 0.9); T.mul(x, d + 1, 0.72); }
}
function oreTex(T, base, p, glow, shape) {
  BASE[base](T);
  const spots = [[3, 3], [10, 2], [6, 8], [12, 9], [2, 12], [9, 13]];
  for (const [a, b] of spots) {
    const x = a + T.r.int(-1, 1), y = b + T.r.int(-1, 1), pts = shape === 'gem' ? [[0, 0], [1, 0], [0, 1], [1, 1], [0, -1], [1, 2]] : [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [2, 1], [1, -1]].slice(0, 4 + T.r.int(0, 3));
    for (const [i, j] of pts) { T.mul(x + i + 1, y + j + 1, 0.72); }
    pts.forEach(([i, j], k) => { const c = p[(i + j < 1 ? 2 : i + j > 1 ? 0 : 1)]; T.set(x + i, y + j, k === 0 ? p[3] ?? p[2] : c, 1, glow ? (k === 0 ? glow : glow * 0.6) : 0, 0.9); });
  }
}
// draw from ascii: each char maps to a colour
function art(T, rows, map, ox = 0, oy = 0, glow = {}) {
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (map[ch]) T.set(x + ox, y + oy, map[ch], 0.7, glow[ch] ?? 0, 0.1); }));
}
const blank = (T) => T.each((x, y) => T.clear(x, y));
function blades(T, p, n, hmin, hmax, tip) {
  blank(T);
  for (let i = 0; i < n; i++) {
    let x = 1 + (i / Math.max(1, n - 1)) * 13 + (T.r() - 0.5) * 1.6, h = T.r.int(hmin, hmax), lean = (T.r() - 0.5) * 0.45;
    for (let k = 0; k < h; k++) { const c = p[clamp(Math.floor((k / h) * p.length), 0, p.length - 1)]; T.set(Math.round(x), 15 - k, k === h - 1 && tip ? tip : c, 0.5, 0, 0.1); x = clamp(x + lean * (k / h) * 1.6, 0, 15); }
  }
}
function flower(T, stem, cols, glow = 0, tall = 0) {
  blank(T);
  for (const [bx, top] of [[7, 5 - tall], [4, 8], [11, 9]]) {
    for (let y = top + 1; y < 16; y++) T.set(bx, y, stem[(y >> 1) & 1], 0.4);
    if (top + 5 < 15) { T.set(bx - 1, top + 5, stem[1], 0.4); T.set(bx + 1, top + 6, stem[1], 0.4); }
    for (const [i, j, k] of [[0, 0, 2], [-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 0], [-1, -1, 0], [1, -1, 0]]) T.set(bx + i, top + j, cols[k], 0.8, glow, 0.2);
  }
}
function shroom(T, cap, stem, glow = 0) {
  blank(T);
  for (const [x, y, w] of [[8, 6, 3], [3, 10, 2], [12, 11, 1]]) {
    for (let k = y; k < 16; k++) { T.set(x, k, stem[0], 0.4); if (w > 2) T.set(x - 1, k, stem[1], 0.4); }
    for (let i = -w; i <= w; i++) { T.set(x + i, y, cap[0], 0.7, glow * 0.7); if (Math.abs(i) < w) T.set(x + i, y - 1, cap[1], 0.9, glow); if (Math.abs(i) < w - 1) T.set(x + i, y - 2, cap[2], 1, glow); }
    if (w > 1) { T.set(x - 1, y - 1, cap[3], 1, glow); T.set(x + w - 1, y, cap[3], 1, glow); }
  }
}

const P = {
  grass: pal('46692f 517637 5f843f 6e914a 839f5a'), dirt: pal('5a3f2a 6b4b32 7a573b 896446 97724f'), stone: pal('6d7078 797c84 84888f 90949a 9ca0a5'),
  deep: pal('35363f 3f414b 4a4c57 555864 616473'), sand: pal('d3bb84 dcc690 e4d09c ebdaa9 f2e4b8'), sandst: pal('c3a56b cfb27a d8bd87 e1c995'),
  gravel: pal('5f5b58 716c69 827d79 958f8a 6b6472'), clay: pal('8d93a3 979dac a1a7b5 abb1be'), snow: pal('dfe9f2 e8f0f7 f0f6fb f8fcff'), ice: pal('86b7e0 97c5e9 a9d3f1 c0e2f8'),
  amber: pal('9a5a1c b56d22 cc822b dd9a3a ecb455'), mire: pal('3d4d27 48592c 556733 63763b 728546'), mud: pal('3b2f28 47392f 524237 5e4c3f'), glim: pal('1d5450 23645e 2c766c 3c8a7c 59a792'),
  bed: pal('17161d 25242e 34323f 464353'), ash: pal('4b4749 575254 635d5f 706a6b 7d7777'), basalt: pal('25252d 2e2e37 383842 43434f'), ember: pal('3d2422 4b2c28 5a3530 693f38'), moss: pal('7a2f18 963b1b b34a1f cf6126 e8843a'),
  crypt: pal('3a4146 444d52 4f585d 5a6468'), forge: pal('2c2223 372a2a 433332 4f3d3a'), brick: pal('72757c 7e8188 898d93 95999e'),
};
const WOOD = {
  oak: ['5b4027 6b4c2f 7b5938 8a6641', '9c7a4a a98654 b5925f bf9e6b', '2c5a28 376a2f 437a38 528a43 669a53'],
  silver: ['c3c6c4 d2d5d2 dfe1de eaebe8', 'cbbf9d d5caa9 dfd5b6 e8dfc3', '4b8040 5b904b 6da058 83b069 9cc27e'],
  amber: ['4d3328 5b3d2f 6a4837 785340', 'b0713a bd7d43 c98a4e d5985c', 'a5481a c05a1e d97224 ea8f33 f6b04c'],
  pine: ['3a2c22 463529 523f31 5f4a3a', '80603f 8c6a47 987551 a4815c', '1f4a37 285a42 326a4d 3e7b5a 4d8d69'],
  mire: ['3a3a2b 454534 51513d 5d5e47', '6b6a44 77764d 838257 908f62', '3b5a24 486b2b 567d34 66903f 78a34c'],
  glim: ['2a3550 33405f 3d4c6f 485a80', '4a5f8f 566c9d 637aab 7189b9', '155e78 1b7489 268c9b 3aa6ac 8ff0e8'],
  dawn: ['8a5a1c a8742a c8923c e0b058', 'e0b860 ecc878 f4d890 fbe8ac', 'c8820a e4a014 f8c030 ffdc60 fff2a8'], dream: ['4a2a5a 5e3872 74488a 8a5aa0', 'b884c8 c898d6 d8b0e4 e8c8f0', 'b83a88 d85aa8 f080c4 ffa8dc ffd8f0'],
  auric: ['7a5a34 8a683e 9a774a a98858', 'c9a458 d6b368 e2c27a eccf8e', 'c58a14 dba21e eebb34 f8d25a ffe99a'],
  gloom: ['b9bfd0 c8cedd d6dbe8 e4e8f2', '5a5f7e 686e90 767ca2 868cb2', '1a4a6e 226088 2f7ca4 46a0c4 a8f4ff'],
};
const BASE = {
  blankstone: (T) => { ground(T, pal('b8ac94 c4b9a2 d0c6b0 dcd3bf'), { s: 0.2, h: 0.9 }); for (let i = 0; i < 5; i++) { let x = T.r.int(0, 15), y = T.r.int(0, 15); for (let k = 0; k < 4; k++) { T.mul(x, y, 0.8); if (T.r() < 0.7) x++; else y++; } } }, ink_stone: (T) => { const n = mixed(T.r); T.each((x, y) => { const v = clamp(n(x * 1.3, y * 0.6), 0, 0.99); T.set(x, y, pal('0e0e16 16161f 20202e 2c2c40 44446a')[Math.floor(v * 5)], v * 1.3, 0, 0.85); }); },
  gilt_soil: (T) => { ground(T, pal('6a4a2c 7a5834 8a663e 9a764a'), { h: 1 }); for (let i = 0; i < 4; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#e0b850'), 1.1, 0.1); },
  skystone: (T) => { ground(T, pal('8f98b4 9ca6c0 aab4cc b8c2d8 c8d1e4'), { s: 0.15 }); for (let i = 0; i < 4; i++) { let x = T.r.int(0, 15), y = T.r.int(0, 15); for (let k = 0; k < 5; k++) { T.mul(x, y, 0.84); x++; if (T.r() < 0.3) y++; } } },
  sky_soil: (T) => ground(T, pal('9a8fa0 a89cab b5a9b6 c2b7c1'), { h: 1 }),
  voidstone: (T) => { const n = mixed(T.r); T.each((x, y) => { const v = clamp(n(x * 0.7, y * 1.3), 0, 0.99); T.set(x, y, pal('1d1a2a 262236 302b42 3a354e 47415c')[Math.floor(v * 5)], v * 1.3, 0, 0.35); }); },
  stone: (T) => { ground(T, P.stone, { s: 0.12 }); for (let i = 0; i < 4; i++) { let x = T.r.int(0, 15), y = T.r.int(0, 15); for (let k = 0; k < 4; k++) { T.mul(x, y, 0.82); T.h[((y & 15) * 16) + (x & 15)] = 0; x++; if (T.r() < 0.4) y++; } } },
  deepstone: (T) => { const n = mixed(T.r); T.each((x, y) => { const v = clamp(n(x * 0.6, y * 1.7), 0, 0.99); T.set(x, y, P.deep[Math.floor(v * 5)], v * 1.2, 0, 0.18); }); },
  emberrock: (T) => ground(T, P.ember, { h: 1.3 }),
  basalt: (T) => bark(T, P.basalt),
  dirt: (T) => { ground(T, P.dirt); for (let i = 0; i < 5; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#a88a66'), 1); },
  mud: (T) => ground(T, P.mud, { s: 0.6 }),
};
const chestArt = (T, w, dark, metal, top, glow) => {
  planks(T, w);
  T.each((x, y) => { if (x < 2 || x > 13 || y === 2 || y === 15 || (!top && y === 7)) T.set(x, y, x === 0 || y === 15 || x === 15 ? dark : metal[(x + y) & 1], 1, 0, 0.8); });
  if (!top) for (let y = 6; y < 10; y++) for (let x = 7; x < 9; x++) T.set(x, y, metal[2], 1, glow, 1);
};
const runeGlyphs = [['1.1', '111', '.1.', '.1.'], ['11.', '1.1', '11.', '1..'], ['.1.', '111', '1.1', '1.1'], ['1..', '11.', '1.1', '1..'], ['111', '.1.', '1.1', '.1.']];
function rune(T, i, x, y, c) { runeGlyphs[i % 5].forEach((r, b) => [...r].forEach((ch, a) => ch === '1' && T.set(x + a, y + b, c, 0.1, 1))); }

const PAINT = {
  grass_top: (T) => ground(T, P.grass, { h: 1.2 }), dirt: BASE.dirt, stone: BASE.stone, deepstone: BASE.deepstone, mud: BASE.mud, emberrock: BASE.emberrock,
  grass_side: (T) => sideOver(T, P.grass, BASE.dirt),
  cobble: (T) => { const pts = Array.from({ length: 11 }, () => [T.r() * 16, T.r() * 16, 0.8 + T.r() * 0.35]); T.each((x, y) => { let a = 99, b = 99, f = 1; for (const [px, py, t] of pts) { let dx = Math.abs(x - px), dy = Math.abs(y - py); dx = Math.min(dx, 16 - dx); dy = Math.min(dy, 16 - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; f = t; } else if (d < b) b = d; } const e = b - a; T.set(x, y, e < 0.65 ? hex('#565860') : P.stone[clamp(Math.floor(e * 0.9 + T.r()), 0, 4)].map((v) => v * f), e < 0.65 ? 0 : Math.min(1, 0.5 + e * 0.2), 0, 0.12); }); T.bump = 1.5; },
  bedrock: (T) => { ground(T, P.bed, { h: 2 }); for (let i = 0; i < 4; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#7a4fd0'), 0.2, 0.7); },
  sand: (T) => { ground(T, P.sand, { h: 0.6, s: 0.2 }); T.each((x, y) => { if ((y + Math.round(Math.sin(x * 0.8) * 1.2)) % 5 === 0) T.mul(x, y, 0.95); }); },
  sandstone_top: (T) => ground(T, P.sandst, { h: 0.6 }),
  sandstone: (T) => { ground(T, P.sandst); T.each((x, y) => { if (y === 4 || y === 10 || y === 15) { T.mul(x, y, 0.8); T.h[y * 16 + x] = 0; } if (y === 5 || y === 11) T.mul(x, y, 1.08); }); },
  gravel: (T) => { ground(T, P.gravel, { h: 1.8 }); }, clay: (T) => ground(T, P.clay, { h: 0.4, s: 0.4 }),
  snow: (T) => ground(T, P.snow, { h: 0.7, s: 0.45 }), snow_side: (T) => sideOver(T, P.snow, BASE.dirt, 5),
  ice: (T) => { ground(T, P.ice, { h: 0.3, s: 1 }); for (let i = 0; i < 5; i++) { let x = T.r.int(0, 15), y = T.r.int(0, 15); for (let k = 0; k < 6; k++) { T.set(x, y, hex('#e4f5ff'), 0.9, 0, 1); x++; y += T.r.int(-1, 1); } } },
  amber_grass_top: (T) => ground(T, P.amber, { h: 1.2 }), amber_grass_side: (T) => sideOver(T, P.amber, BASE.dirt),
  mire_grass_top: (T) => ground(T, P.mire, { h: 1.2, s: 0.3 }), mire_grass_side: (T) => sideOver(T, P.mire, BASE.mud),
  glim_top: (T) => { ground(T, P.glim); for (let i = 0; i < 5; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#9fead8'), 1, 0.7); }, glim_side: (T) => { sideOver(T, P.glim, BASE.dirt); for (let i = 0; i < 4; i++) T.set(T.r.int(0, 15), T.r.int(0, 3), hex('#b8fff0'), 1, 1); },
  water: (T) => { ground(T, pal('2f6fa8 3478b0 3a82b9'), { h: 0.4, s: 1 }); }, 
  lava: (T) => { const n = mixed(T.r), p = pal('b32a08 d8460c f26a14 fd9a28 ffd35a'); T.each((x, y) => { const v = n(x, y); T.set(x, y, p[Math.floor(v * 5)], v, 0.55 + v * 0.45, 0.1); }); },
  coal_ore: (T) => oreTex(T, 'stone', pal('15151a 222229 32323c 4a4a57')), copper_ore: (T) => oreTex(T, 'stone', pal('9a4a24 c4683a e28a55 ffb98a')),
  iron_ore: (T) => oreTex(T, 'stone', pal('9a7a64 c4a488 dcc2a8 f3e2d0')), moonsilver_ore: (T) => oreTex(T, 'deepstone', pal('7f9fc8 a9c6ea d3e6ff ffffff'), 0.7),
  sunstone_ore: (T) => oreTex(T, 'deepstone', pal('c46a10 f09a1c ffc84a fff0a8'), 0.9, 'gem'), frost_ore: (T) => oreTex(T, 'stone', pal('2f8fd0 56bdf0 9fe2ff e8fbff'), 0.9, 'gem'),
  runegold_ore: (T) => oreTex(T, 'deepstone', pal('b07a14 dca428 ffd24f fff3b0'), 0.75), emberite_ore: (T) => oreTex(T, 'emberrock', pal('b8280c ea4a14 ff8a30 ffd980'), 1),
  ruby_ore: (T) => oreTex(T, 'basalt', pal('7d0c22 b8142f e8354a ff9aa0'), 0.7, 'gem'), giantsteel_ore: (T) => oreTex(T, 'basalt', pal('4b4f86 6d74b8 98a2e2 d5dcff'), 0.7),
  tall_grass: (T) => blades(T, P.grass, 13, 6, 14), fern: (T) => { blades(T, pal('2c6330 387a38 479044 5aa552'), 9, 7, 13); T.each((x, y) => { if (T.get(x, y)[3] && (y & 1) && T.r() < 0.6) T.set(x + (T.r() < 0.5 ? 1 : -1), y, hex('#4d9a48'), 0.4); }); },
  amber_tuft: (T) => blades(T, P.amber, 12, 5, 13), reeds: (T) => { blades(T, P.mire, 8, 12, 16); for (const x of [4, 8, 12]) for (let y = 1; y < 5; y++) T.set(x, y, hex('#6b4526'), 0.8); },
  ember_shoot: (T) => { blades(T, pal('4a1e14 7d2c14 bd4a18 ff8a2e'), 9, 5, 13); T.each((x, y) => { const c = T.get(x, y); if (c[3] && c[0] > 180) T.e[y * 16 + x] = 0.9; }); }, ashweed: (T) => blades(T, pal('3a3436 4c4547 625a5c 7a7072'), 9, 4, 11),
  bluebell: (T) => flower(T, pal('3c7a34 4d9040'), pal('3d5fd0 5f86f0 b4ccff')), sunpetal: (T) => flower(T, pal('3c7a34 4d9040'), pal('e08a12 ffc02e fff0a0'), 0.1, 1),
  frostbloom: (T) => flower(T, pal('4a7f86 5f9aa0'), pal('4fb4ea 9fe0ff ffffff'), 0.8), redcap: (T) => shroom(T, pal('8f1d1d b92a26 d9433a fbe9dc'), pal('e6dac4 cbbca2')), glowcap: (T) => shroom(T, pal('1c8f9a 2fc3c6 6ff0e4 ffffff'), pal('bfe8e2 93c7c4'), 0.95),
  deadbush: (T) => { blank(T); const c = pal('6b4a2c 86613c'); const br = (x, y, dx, n) => { for (let i = 0; i < n; i++) { T.set(Math.round(x), y, c[i & 1], 0.5); x += dx; y--; } }; br(8, 15, 0, 7); br(8, 12, 1, 6); br(8, 11, -1, 6); br(8, 9, 0.5, 6); br(6, 10, -0.5, 6); },
  berry_bush: (T) => { leaves(T, pal('2f6b26 3b7d2e 499038 58a344')); T.each((x, y) => { if (Math.hypot(x - 7.5, (y - 10) * 1.1) > 7) T.clear(x, y); }); for (const [x, y] of [[4, 9], [8, 7], [11, 10], [6, 13], [10, 13]]) { T.set(x, y, hex('#e0304a'), 1, 0.15, 0.8); T.set(x + 1, y, hex('#b01c38'), 1, 0.1, 0.8); T.set(x, y + 1, hex('#8f1430'), 1); } },
  crystal: (T) => { blank(T); const p = pal('5a2bb0 8a4fe8 b88aff eedcff'); for (const [x, top, w] of [[7, 2, 3], [3, 8, 2], [12, 7, 2]]) for (let y = top; y < 16; y++) for (let i = 0; i < w; i++) { if (y === top && i !== w >> 1) continue; T.set(x + i - 1, y, p[i === 0 ? 3 : i === w - 1 ? 0 : 1 + (y & 1)], 0.6, 0.85, 1); } },
  cactus_top: (T) => { ground(T, pal('4f8a3a 5c9a44 6aaa4f')); T.each((x, y) => { if (Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) > 6) T.mul(x, y, 0.75); }); }, cactus: (T) => { T.each((x, y) => { const v = x % 4; T.set(x, y, pal('3a6e2b 4f8a3a 63a04a 4f8a3a')[v], v === 2 ? 1 : 0.4); if (v === 2 && (y + x) % 5 === 0) T.set(x, y, hex('#f4ecc8'), 1.2); }); },
  stone_brick: (T) => bricks(T, P.brick, hex('#54565d'), { bh: 8, bw: 16 }), mossy_brick: (T) => { bricks(T, P.brick, hex('#4c5348'), { bh: 8, bw: 16 }); const n = vnoise(T.r, 4); T.each((x, y) => { if (n(x, y) + T.r() * 0.25 > 0.72) T.set(x, y, P.mire[T.r.int(1, 4)], 1.1, 0, 0); }); },
  cracked_brick: (T) => { bricks(T, P.brick, hex('#54565d'), { bh: 8, bw: 16 }); for (let i = 0; i < 3; i++) { let x = T.r.int(1, 14), y = i * 5; for (let k = 0; k < 7; k++) { T.set(x, y, hex('#45474e'), 0); y++; x += T.r.int(-1, 1); } } },
  rune_brick: (T) => { bricks(T, pal('4a5360 545e6c 5f6a79 6a7686'), hex('#333a45'), { bh: 16, bw: 16 }); rune(T, 0, 3, 3, hex('#7fe0ff')); rune(T, 1, 10, 3, hex('#7fe0ff')); rune(T, 2, 3, 9, hex('#7fe0ff')); rune(T, 3, 10, 9, hex('#7fe0ff')); },
  crypt_brick: (T) => bricks(T, P.crypt, hex('#262c30'), { bh: 4, bw: 8 }), crypt_tile: (T) => bricks(T, P.crypt, hex('#2b3135'), { bh: 8, bw: 8, s: 0.4 }),
  pillar: (T) => { const n = mixed(T.r); T.each((x, y) => { const v = x % 4, f = [0.72, 1.05, 1.12, 0.9][v]; T.set(x, y, P.brick[Math.floor(n(x, y) * 4)].map((q) => q * (y < 2 || y > 13 ? 1.05 : f)), y < 2 || y > 13 ? 1.2 : [0, 0.8, 1, 0.6][v]); if (y === 2 || y === 13) T.mul(x, y, 0.7); }); }, pillar_top: (T) => rings(T, pal('7e8188 95999e 898d93'), P.brick),
  glass: (T) => { T.each((x, y) => { const e = x === 0 || y === 0 || x === 15 || y === 15; e ? T.set(x, y, hex('#d6ecf2'), 1, 0, 1) : T.clear(x, y); }); for (const [x, y] of [[3, 5], [4, 4], [5, 3], [4, 6], [5, 5], [6, 4], [10, 12], [11, 11], [12, 10]]) T.set(x, y, hex('#eafaff'), 0.5, 0, 1); },
  lantern: (T) => T.each((x, y) => { const m = x === 5 || x === 10 || y === 7 || y === 15 || y === 5 || y === 10 || x < 5 || x > 10; T.set(x, y, m ? hex(((x + y) & 1) ? '#3a3230' : '#4b403c') : pal('ffb84a ffd980 fff2c0')[(x + y) % 3], m ? 1 : 0.4, m ? 0 : 1, 0.6); }),
  torch: (T) => T.each((x, y) => T.set(x, y, y < 8 ? pal('ff9a2a ffce5a fff0b0')[(x + y) % 3] : pal('6b4c2f 8a6641')[x & 1], 0.5, y < 8 ? 1 : 0)),
  thatch: (T) => { const p = pal('a88438 bd9845 cfac56 dfc06b'); T.each((x, y) => T.set(x, y, p[Math.floor(T.r() * 4)].map((v) => v * ((y + (x >> 2)) % 5 === 0 ? 0.68 : 1)), T.r())); },
  web: (T) => { blank(T); const c = [225, 230, 238]; T.each((x, y) => { const a = x - 7.5, b = y - 7.5, d = Math.hypot(a, b); if (Math.abs(a - b) < 0.8 || Math.abs(a + b) < 0.8 || Math.abs(a) < 0.6 || Math.abs(b) < 0.6 || (Math.abs((d % 3.2) - 1.6) < 0.45)) T.set(x, y, c, 0.5); }); },
  bone_block: (T) => { ground(T, pal('4a4238 574e42')); for (let i = 0; i < 8; i++) { const x = T.r.int(0, 15), y = T.r.int(0, 15), h = T.r() < 0.5; for (let k = 0; k < 5; k++) T.set(x + (h ? k : 0), y + (h ? 0 : k), pal('d8cdb2 efe6cf')[k & 1], 1); } },
  workbench_top: (T) => { planks(T, pal(WOOD.oak[1])); T.each((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) T.set(x, y, hex('#5b4027'), 1); }); art(T, ['mmm...', '.h....', '.h..ss', '.h.s..', '...s..'], { m: hex('#9aa0a8'), h: hex('#5b3b20'), s: hex('#d8dce2') }, 5, 5); },
  workbench: (T) => { planks(T, pal(WOOD.oak[1])); T.each((x, y) => { if (y < 3) T.set(x, y, pal(WOOD.oak[0])[x & 3], 1); if (y > 3 && (x < 2 || x > 13)) T.set(x, y, hex('#5b4027'), 1); }); art(T, ['ii...h', 'ii..hh', '.h..ii', '.h..ii', '.h....'], { i: hex('#b8bec6'), h: hex('#6b4526') }, 5, 7); },
  furnace_top: (T) => { BASE.stone(T); T.each((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) T.mul(x, y, 0.7); }); },
  furnace: (T) => { bricks(T, P.stone, hex('#4c4e55')); T.each((x, y) => { if (x > 3 && x < 12 && y > 7 && y < 14) { const f = y > 10; T.set(x, y, f ? pal('ff6a14 ffa62e ffe07a')[(x * 3 + y) % 3] : hex('#1c1618'), 0, f ? 1 : 0); } if (x > 3 && x < 12 && y === 7) T.set(x, y, hex('#3a3c42'), 1.2); }); },
  anvil_top: (T) => { ground(T, pal('3f434c 4a4f59 555b66'), { s: 0.9 }); rune(T, 0, 4, 6, hex('#ffb84a')); rune(T, 2, 9, 6, hex('#ffb84a')); }, anvil: (T) => { ground(T, pal('353942 3f434c 4a4f59'), { s: 0.8 }); T.each((x, y) => { if (y === 6) T.mul(x, y, 0.6); }); rune(T, 3, 6, 9, hex('#ffb84a')); },
  chest_top: (T) => chestArt(T, pal(WOOD.oak[1]), hex('#33302c'), pal('5a5248 6b6256 c9b26a'), true, 0), chest: (T) => chestArt(T, pal(WOOD.oak[1]), hex('#33302c'), pal('5a5248 6b6256 c9b26a'), false, 0),
  loot_chest_top: (T) => chestArt(T, pal('4a2a2a 5a3333 6b3d3c'), hex('#5a4210'), pal('b8892a d9a93c ffe08a'), true, 1), loot_chest: (T) => chestArt(T, pal('4a2a2a 5a3333 6b3d3c'), hex('#5a4210'), pal('b8892a d9a93c ffe08a'), false, 1),
  waystone_top: (T) => { ground(T, P.deep); T.each((x, y) => { if (Math.abs(x - 7.5) + Math.abs(y - 7.5) < 4) T.set(x, y, hex('#a8f4ff'), 0.4, 1); }); }, waystone: (T) => { ground(T, P.deep, { s: 0.3 }); for (let i = 0; i < 3; i++) rune(T, i, 6, 1 + i * 5, hex('#8fecff')); T.each((x, y) => { if (x === 4 || x === 11) T.mul(x, y, 1.35); }); },
  altar_top: (T) => { ground(T, P.crypt); T.each((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); if (Math.abs(d - 5) < 0.6 || d < 1.6) T.set(x, y, hex('#d58aff'), 0.2, 1); }); }, altar: (T) => { bricks(T, P.crypt, hex('#262c30'), { bh: 16, bw: 16 }); T.each((x, y) => { if (y < 4 || y > 12) T.mul(x, y, 1.18); }); rune(T, 1, 4, 6, hex('#d58aff')); rune(T, 4, 9, 6, hex('#d58aff')); },
  gate_frame: (T) => { ground(T, pal('2b2438 352c45 403553 4b3f61'), { s: 0.4 }); T.each((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) T.mul(x, y, 0.7); }); rune(T, T.r.int(0, 4), 6, 6, hex('#c78aff')); }, gate: (T) => { const n = mixed(T.r), p = pal('4a16a0 6d2bd0 9a55f5 c79bff'); T.each((x, y) => { const v = n(x, y); T.set(x, y, p[Math.floor(v * 4)], v, 0.9); }); },
  spawner_top: (T) => T.each((x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); d > 4.6 ? T.set(x, y, P.basalt[(x + y) & 3], 1) : T.set(x, y, pal('1fa8a0 44e0d0 b0fff0')[Math.min(2, Math.floor(T.r() * 3))], 0.3, 1); }), spawner: (T) => { ground(T, P.basalt); T.each((x, y) => { if (y > 5 && y < 12 && x % 4 !== 2 && x > 2 && x < 13) T.set(x, y, pal('1fa8a0 44e0d0')[y & 1], 0, 1); }); },
  ash: (T) => ground(T, P.ash, { h: 0.7 }), basalt: BASE.basalt, basalt_top: (T) => ground(T, P.basalt, { h: 1.2, s: 0.3 }),
  magma: (T) => { ground(T, P.ember, { h: 1.3 }); const n = vnoise(T.r, 4); T.each((x, y) => { const d = Math.abs(n(x, y) - 0.5); if (d < 0.06) T.set(x, y, hex(d < 0.03 ? '#ffb040' : '#f05a14'), 0, 1); }); },
  ember_top: (T) => { ground(T, P.moss); for (let i = 0; i < 8; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#ffd060'), 1, 1); }, ember_side: (T) => sideOver(T, P.moss, BASE.emberrock),
  char_log: (T) => bark(T, pal('17151a 211e23 2c282d 38343a'), { glow: hex('#ff7a24') }), char_log_top: (T) => { rings(T, pal('5a2a1c 7d3c22 3a221c'), pal('17151a 211e23')); T.each((x, y) => { if (Math.hypot(x - 7.5, y - 7.5) < 2) T.set(x, y, hex('#ff8a30'), 0.2, 1); }); }, char_planks: (T) => planks(T, pal('2f2628 3a2f30 463938 524441')),
  ember_leaves: (T) => leaves(T, pal('8f2410 b8380f e05a14 ff8a2a ffc65a'), { glow: 1 }),
  forge_brick: (T) => bricks(T, P.forge, hex('#1a1314')), forge_tile: (T) => bricks(T, P.forge, hex('#1e1617'), { bh: 8, bw: 8, s: 0.5 }), forge_glow: (T) => bricks(T, P.forge, hex('#ff7a1e'), { bh: 8, bw: 16, glow: hex('#ff8a2a') }),
  banner: (T) => { blank(T); T.each((x, y) => { if (x > 3 && x < 12 && y < 13 + (x & 1)) T.set(x, y, pal('7d1420 a01c28 b82a34')[(x + (y >> 2)) % 3], 0.6); if (y === 0) T.set(x, y, hex('#4a3526'), 1); if (x === 4 || x === 11) if (y < 13) T.set(x, y, hex('#d9a93c'), 0.8); }); art(T, ['.g.g.', 'g.g.g', '.ggg.', '..g..', '..g..'], { g: hex('#f0c850') }, 5, 4); },
  farm_top: (T) => { ground(T, pal('3d2a1c 4a3322 573d2a')); T.each((x, y) => { if (y % 4 < 1) T.mul(x, y, 0.7); if (y % 4 === 2) T.mul(x, y, 1.15); T.h[y * 16 + x] = y % 4 === 0 ? 0 : 1; }); },
  // ---- 0.2
  sky_top: (T) => { ground(T, pal('4f9e96 5cb0a4 6cc0b0 80cfbe 9adfcd'), { h: 1.2 }); for (let i = 0; i < 4; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#fff0a8'), 1.2, 0.2); }, sky_side: (T) => sideOver(T, pal('4f9e96 5cb0a4 6cc0b0 80cfbe'), BASE.sky_soil), sky_soil: BASE.sky_soil, skystone: BASE.skystone, voidstone: BASE.voidstone,
  cloud: (T) => ground(T, pal('e6ecf8 eef3fc f6f9ff ffffff'), { h: 0.5 }), skybloom: (T) => flower(T, pal('4f9e96 6cc0b0'), pal('4a7af0 8ab4ff ffffff'), 0.7, 1), gold_tuft: (T) => blades(T, pal('a87818 c99a28 e6bd44 f8dc80'), 11, 5, 13),
  sky_crystal: (T) => { blank(T); const p = pal('2a6ac0 4aa0f0 8ad4ff e8faff'); for (const [x, top, w] of [[8, 1, 3], [4, 7, 2], [12, 6, 2]]) for (let y = top; y < 16; y++) for (let i = 0; i < w; i++) { if (y === top && i !== w >> 1) continue; T.set(x + i - 1, y, p[i === 0 ? 3 : i === w - 1 ? 0 : 1 + (y & 1)], 0.6, 0.9, 1); } },
  aether_ore: (T) => oreTex(T, 'skystone', pal('2a8fb0 4ac8e0 9af4ff ffffff'), 0.9, 'gem'), stormsteel_ore: (T) => oreTex(T, 'skystone', pal('2c4a9a 4a78d8 8ab8ff f0f8ff'), 0.9),
  marble: (T) => { ground(T, pal('dcdad6 e4e2de ecebe7 f4f3f0'), { h: 0.4, s: 0.6 }); let x = 2, y = 0; for (let k = 0; k < 22; k++) { T.mul(x, y, 0.84); x += T.r() < 0.6 ? 1 : 0; y++; } }, marble_brick: (T) => bricks(T, pal('dad8d3 e3e1dc ecebe6 f3f2ee'), hex('#a8a59e'), { bh: 8, bw: 16, s: 0.55 }), marble_tile: (T) => bricks(T, pal('d6d4d0 e2e0dc eeede9'), hex('#b4b0a8'), { bh: 8, bw: 8, s: 0.7 }),
  marble_pillar: (T) => { const n = mixed(T.r); T.each((x, y) => { const v = x % 4, f = [0.74, 1, 1.06, 0.9][v]; T.set(x, y, pal('dcdad6 e4e2de ecebe7')[Math.floor(n(x, y) * 3)].map((q) => q * (y < 2 || y > 13 ? 1.04 : f)), y < 2 || y > 13 ? 1.2 : [0, 0.8, 1, 0.6][v], 0, 0.5); if (y === 2 || y === 13) T.set(x, y, hex('#d9a93c'), 1, 0.05, 0.9); }); }, marble_pillar_top: (T) => rings(T, pal('dcdad6 ecebe7 e4e2de'), pal('d9a93c c4952c')),
  gilded_marble: (T) => { bricks(T, pal('dad8d3 e3e1dc ecebe6'), hex('#c89a30'), { bh: 16, bw: 16, s: 0.6 }); T.each((x, y) => { const d = Math.abs(x - 7.5) + Math.abs(y - 7.5); if (Math.abs(d - 5) < 0.6 || d < 1.6) T.set(x, y, hex('#f0c040'), 1.2, 0.5, 1); }); },
  storm_brick: (T) => bricks(T, pal('3a4a70 465880 526690 6076a2'), hex('#222c48'), { bh: 4, bw: 8, s: 0.35 }), storm_tile: (T) => bricks(T, pal('445578 506388 5e7298'), hex('#2a3654'), { bh: 8, bw: 8, s: 0.6 }), storm_glow: (T) => { bricks(T, pal('3a4a70 465880 526690'), hex('#222c48'), { bh: 16, bw: 16 }); for (const [x, y] of [[8, 1], [8, 2], [7, 3], [7, 4], [6, 5], [6, 6], [7, 6], [8, 6], [9, 6], [8, 7], [8, 8], [7, 9], [7, 10], [6, 11], [6, 12], [5, 13]]) T.set(x, y, hex('#a8e8ff'), 0.1, 1); },
  pale_dust: (T) => { ground(T, pal('a8a49c b4b0a6 c0bcb0 ccc8bc'), { h: 0.6 }); for (let i = 0; i < 4; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#ece8da'), 1.2); }, gloom_top: (T) => { ground(T, pal('1c2f48 223c58 2a4a68 346078'), { h: 1.2 }); for (let i = 0; i < 6; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#7ae8ff'), 1, 0.9); }, gloom_side: (T) => sideOver(T, pal('1c2f48 223c58 2a4a68 346078'), BASE.voidstone),
  old_bone: (T) => { bark(T, pal('b8b098 c8c0a8 d8d1ba e6e0cc')); for (const y of [4, 11]) T.each((x, q) => q === y && T.mul(x, y, 0.86)); }, old_bone_top: (T) => rings(T, pal('8a8270 6a6454 a49c88'), pal('d8d1ba c8c0a8')),
  gloom_sprout: (T) => { blades(T, pal('16324a 1e4a68 2c7a98 7af0ff'), 9, 4, 12); T.each((x, y) => { const c = T.get(x, y); if (c[3] && c[2] > 200) T.e[y * 16 + x] = 1; }); }, dead_reed: (T) => blades(T, pal('4a4654 5e5a68 78748a'), 8, 7, 14),
  watcher: (T) => { blank(T); for (let y = 8; y < 16; y++) T.set(7 + (y > 11 ? 1 : 0), y, hex('#3a2a4a'), 0.4); T.each((x, y) => { const d = Math.hypot(x - 7.5, (y - 5) * 1.2); if (d < 5) T.set(x, y, d > 4 ? hex('#5a1a3a') : d > 2.2 ? hex('#e8dcd8') : d > 1 ? hex('#e02850') : hex('#180410'), 0.8, d < 2.2 && d > 1 ? 1 : 0.1); }); },
  soulglass_ore: (T) => oreTex(T, 'voidstone', pal('0f7a64 22c8a0 8affdc f0fff8'), 1, 'gem'), umbrite_ore: (T) => oreTex(T, 'voidstone', pal('6a1470 b02cb8 f070f0 ffe0ff'), 1), myth_ore: (T) => oreTex(T, 'deepstone', pal('c87ae0 f0b0ff ffe8c0 ffffff'), 1, 'gem'),
  void_brick: (T) => bricks(T, pal('2a2238 342a46 3e3352 4a3e60'), hex('#120e1c'), { s: 0.45 }), void_tile: (T) => bricks(T, pal('30283e 3a304a 463a58'), hex('#171222'), { bh: 8, bw: 8, s: 0.7 }), void_glow: (T) => { bricks(T, pal('2a2238 342a46 3e3352'), hex('#120e1c'), { bh: 16, bw: 16 }); T.each((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); if (Math.abs(d - 4.6) < 0.7) T.set(x, y, hex('#ff6ad0'), 0.1, 1); if (d < 3.4) T.set(x, y, hex('#0a0610'), 0); }); },
  sun_brick: (T) => bricks(T, pal('b8884a c89858 d8a968 e4b97a'), hex('#7a5528')), sun_tile: (T) => bricks(T, pal('c09050 d0a160 e0b374'), hex('#8a6230'), { bh: 8, bw: 8, s: 0.4 }), sun_glow: (T) => { bricks(T, pal('b8884a c89858 d8a968'), hex('#7a5528'), { bh: 16, bw: 16 }); T.each((x, y) => { const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy); if (d < 2.6 || (d < 6.5 && (Math.abs(dx) < 0.7 || Math.abs(dy) < 0.7 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.6) && d > 3.4)) T.set(x, y, hex('#ffd24a'), 0.2, 1); }); },
  maze_brick: (T) => { bricks(T, pal('6a6258 787066 867e72 948c80'), hex('#3e3830'), { bh: 8, bw: 8 }); for (let x = 1; x < 15; x++) { const q = [0, 0, 0, 2, 2, 2, 0, 0][x % 8]; T.set(x, 3 + q, hex('#4a4238'), 0); } }, maze_tile: (T) => bricks(T, pal('5a544a 665f54 726a5e'), hex('#38332b'), { bh: 16, bw: 16, s: 0.3 }),
  sky_frame: (T) => { ground(T, pal('3a4c78 465a88 546a9a 627aac'), { s: 0.5 }); T.each((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) T.mul(x, y, 0.7); }); rune(T, T.r.int(0, 4), 6, 6, hex('#a8f0ff')); }, void_frame: (T) => { ground(T, pal('1a1424 241c30 2e243c 382c48'), { s: 0.5 }); T.each((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) T.mul(x, y, 0.7); }); rune(T, T.r.int(0, 4), 6, 6, hex('#ff70c8')); },
  gate_sky: (T) => { const n = mixed(T.r), p = pal('1a5ac0 3a8af0 7ac4ff d8f4ff'); T.each((x, y) => { const v = n(x, y); T.set(x, y, p[Math.floor(v * 4)], v, 0.9); }); }, gate_void: (T) => { const n = mixed(T.r), p = pal('2a0418 6a0a40 c0247a ff8ad0'); T.each((x, y) => { const v = n(x, y); T.set(x, y, p[Math.floor(v * 4)], v, 0.9); }); },
  cauldron: (T) => { ground(T, pal('2a2c34 34373f 3f434c'), { s: 0.7 }); T.each((x, y) => { if (y === 5 || y === 14) T.mul(x, y, 1.4); if (y > 5 && y < 9 && (x === 5 || x === 10)) T.set(x, y, hex('#7aff8a'), 1, 0.7); }); }, cauldron_top: (T) => T.each((x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); d > 4.6 ? T.set(x, y, hex(d > 5.6 ? '#2a2c34' : '#4a4e58'), 1, 0, 0.7) : T.set(x, y, pal('2f9a48 4ac860 9aff9a')[Math.min(2, Math.floor(T.r() * 3))], 0.3, 0.7, 1); }),
  board: (T) => { planks(T, pal(WOOD.oak[1])); T.each((x, y) => { if (x === 0 || x === 15 || y === 0 || y === 15) T.set(x, y, hex('#5b4027'), 1); }); for (const [x, y, w, h] of [[2, 2, 5, 6], [9, 3, 5, 5], [3, 9, 4, 5], [9, 10, 4, 4]]) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) T.set(x + i, y + j, j === 0 && i === (w >> 1) ? hex('#c03030') : j % 2 && i > 0 && i < w - 1 ? hex('#a89870') : hex('#efe4c0'), 1.2); },
  bookshelf: (T) => { planks(T, pal(WOOD.oak[1])); const c = pal('8a2a2a 2a5a8a 3a7a3a 8a6a2a 5a2a7a 2a6a6a c8b888'); for (const y0 of [2, 9]) { let x = 1; while (x < 15) { const w = 1 + (T.r() * 2 | 0), h = 4 + (T.r() * 2 | 0), q = c[T.r() * 7 | 0]; for (let i = 0; i < w && x < 15; i++, x++) for (let j = 0; j < 5; j++) T.set(x, y0 + j, j >= 5 - h ? q.map((v) => v * (j === 2 ? 1.4 : i ? 0.85 : 1)) : hex('#2a1c10'), 0.6); } } },
  hay: (T) => { const p = pal('b8923a cda74a e0bd5c ecd078'); T.each((x, y) => T.set(x, y, y === 4 || y === 11 ? hex('#8a3a2a') : p[Math.floor(T.r() * 4)].map((v) => v * (x % 3 ? 1 : 0.86)), T.r())); }, hay_top: (T) => rings(T, pal('c8a248 dcb858 e8cc70'), pal('b8923a cda74a')),
  barrel: (T) => { planks(T, pal(WOOD.oak[1])); T.each((x, y) => { const c = T.get(x, y); T.set(x, y, c.map((v, i) => i < 3 ? v * (x % 4 === 3 ? 0.7 : 1) : v)); if (y === 3 || y === 12) T.set(x, y, hex('#5a5e66'), 1, 0, 0.8); }); }, barrel_top: (T) => { planks(T, pal(WOOD.oak[1])); T.each((x, y) => { if (Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) > 5.6) T.set(x, y, hex('#5b4027'), 1); }); },
  plaster: (T) => ground(T, pal('dccfb4 e4d8be ebe0c8'), { h: 0.4 }), timber: (T) => { ground(T, pal('dccfb4 e4d8be ebe0c8'), { h: 0.4 }); T.each((x, y) => { if (x < 2 || x > 13 || y < 2 || y > 13 || Math.abs(x - y) < 1.5) T.set(x, y, pal(WOOD.oak[0])[(x * 3 + y) & 3], 1); }); }, roof_tile: (T) => { T.each((x, y) => { const r = y >> 2, lx = (x + (r & 1) * 2) % 4, ly = y & 3; T.set(x, y, pal('8a3a28 a04830 b4583a')[(r * 7 + ((x + (r & 1) * 2) >> 2) * 5) % 3].map((v) => v * (ly === 3 ? 0.62 : lx === 0 ? 0.8 : 1)), ly === 3 ? 0 : 0.5 + ly * 0.2); }); },
  trial_top: (T) => { bricks(T, pal('5a4a3a 6a5846 786450'), hex('#2e251c'), { bh: 16, bw: 16 }); T.each((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); if (Math.abs(d - 5) < 0.7 || (x === y && d < 5) || (x === 15 - y && d < 5)) T.set(x, y, hex('#ffc450'), 0.2, 1); }); }, trial_side: (T) => { bricks(T, pal('5a4a3a 6a5846 786450'), hex('#2e251c'), { bh: 16, bw: 16 }); rune(T, 1, 3, 5, hex('#ffc450')); rune(T, 3, 9, 5, hex('#ffc450')); },
  ladder: (T) => { blank(T); T.each((x, y) => { if (x === 2 || x === 3 || x === 12 || x === 13) T.set(x, y, pal(WOOD.oak[1])[x & 1], 0.8); else if (y % 4 === 1 && x > 3 && x < 12) T.set(x, y, pal(WOOD.oak[0])[2], 1); }); },
  fire_lily: (T) => flower(T, pal('3c7a34 4d9040'), pal('c02a10 f06a20 ffe080'), 0.6, 1), mint: (T) => { leaves(T, pal('2f8a5a 3fa06c 58b882 7ad0a0')); T.each((x, y) => { if (Math.hypot(x - 7.5, (y - 11) * 1.3) > 6) T.clear(x, y); }); }, nightshade: (T) => { flower(T, pal('2f4a34 3f5e40'), pal('2a1040 5a2a80 b080e0'), 0.15); },
  // ---- 1.0
  gilt_top: (T) => { ground(T, pal('b08018 c8961e dcae30 ecc650 f8dc80'), { h: 1.2 }); for (let i = 0; i < 5; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#fff6c0'), 1.2, 0.3); }, gilt_side: (T) => sideOver(T, pal('b08018 c8961e dcae30 ecc650'), BASE.gilt_soil), gilt_soil: BASE.gilt_soil, blankstone: BASE.blankstone, ink_stone: BASE.ink_stone,
  ink_sand: (T) => { ground(T, pal('0c0c14 12121c 1a1a28 242436'), { h: 0.6, s: 0.7 }); for (let i = 0; i < 6; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), pal('5a5aa0 8a8ad8')[i & 1], 1, 0.25, 1); },
  star_top: (T) => { ground(T, pal('2a1c50 34245f 402e72 4e3a88'), { h: 1.2 }); for (let i = 0; i < 7; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), pal('fff6c8 c8b0ff')[i & 1], 1.2, 1); }, star_side: (T) => sideOver(T, pal('2a1c50 34245f 402e72 4e3a88'), BASE.blankstone),
  dream_top: (T) => { ground(T, pal('8a3a78 a44c90 bc62a6 d480bc'), { h: 1.2 }); for (let i = 0; i < 6; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), pal('ffd8f0 9af0e0')[i & 1], 1.2, 0.8); }, dream_side: (T) => sideOver(T, pal('8a3a78 a44c90 bc62a6 d480bc'), BASE.gilt_soil),
  star_rock: (T) => { const n = mixed(T.r); T.each((x, y) => { const v = n(x, y), f = Math.abs(((x + y * 2) % 9) - 4) < 0.6 || Math.abs(((x * 2 - y + 32) % 11) - 5) < 0.6; T.set(x, y, f ? hex('#fffbe0') : pal('6a4ad0 8a68f0 b094ff d8c8ff')[Math.floor(v * 4)], v, f ? 0.8 : 0.28, 1); }); },
  gilt_tuft: (T) => blades(T, pal('a07010 c89020 ecc050 fff0a0'), 12, 6, 14), dawnbell: (T) => flower(T, pal('a88018 c8a030'), pal('f0901c ffc040 fffbd0'), 0.9, 1), star_bloom: (T) => flower(T, pal('34245f 5a44a0'), pal('8a6af0 d0c0ff fffbe0'), 1, 1), dream_lily: (T) => flower(T, pal('3a8a80 5ab8a8'), pal('d050a0 ffa0dc fff0a0'), 0.9, 1), ink_reed: (T) => blades(T, pal('0a0a12 16162a 2a2a50 6a6ac8'), 9, 7, 15),
  star_crystal: (T) => { blank(T); const p = pal('5a3ac0 8a6af0 c8b4ff fffbe8'); for (const [x, top, w] of [[7, 0, 4], [3, 6, 2], [12, 5, 3]]) for (let y = top; y < 16; y++) for (let i = 0; i < w; i++) { if (y === top && i !== w >> 1) continue; T.set(x + i - 1, y, p[i === 0 ? 3 : i === w - 1 ? 0 : 1 + (y & 1)], 0.6, 1, 1); } },
  star_ore: (T) => oreTex(T, 'blankstone', pal('5a3ac0 8a6af0 c8b4ff fffbe8'), 1, 'gem'), aeonite_ore: (T) => oreTex(T, 'blankstone', pal('b87808 f0b020 ffe070 ffffff'), 1),
  myth_brick: (T) => bricks(T, pal('d8ccb0 e2d8be ece4ce f6f0e0'), hex('#a88a48'), { bh: 8, bw: 16, s: 0.5 }), myth_tile: (T) => { bricks(T, pal('d4c8ac e0d6bc ebe3cd'), hex('#c0963c'), { bh: 16, bw: 16, s: 0.65 }); for (let i = 0; i < 4; i++) for (let k = 2; k < 13 - (i * 3) % 5; k++) if (k % 5) T.set(k, 3 + i * 3, hex('#a89878'), 0.3); }, myth_glow: (T) => { bricks(T, pal('d8ccb0 e2d8be ece4ce'), hex('#a88a48'), { bh: 16, bw: 16 }); T.each((x, y) => { const dx = Math.abs(x - 7.5), dy = Math.abs(y - 7.5), d = dx + dy; if (Math.abs(d - 6) < 0.6 || (dx < 1 && dy < 4) || (dy < 1 && dx < 3)) T.set(x, y, hex('#ffb820'), 0.2, 1); }); },
  myth_pillar: (T) => { const n = mixed(T.r); T.each((x, y) => { const v = x % 4, f = [0.74, 1, 1.06, 0.9][v], e = y < 2 || y > 13; T.set(x, y, pal('e0d6bc ebe3cd f6f0e0')[Math.floor(n(x, y) * 3)].map((q) => q * (e ? 1.04 : f)), e ? 1.2 : [0, 0.8, 1, 0.6][v], 0, 0.5); if (y === 2 || y === 13 || y === 4 || y === 11) T.set(x, y, hex('#e8b030'), 1, 0.15, 0.9); }); }, myth_pillar_top: (T) => rings(T, pal('e0d6bc f6f0e0 ebe3cd'), pal('e8b030 d09a20')),
  ink_brick: (T) => bricks(T, pal('16161f 1e1e2c 28283a 34344a'), hex('#07070c'), { bh: 8, bw: 8, s: 0.8 }), ink_tile: (T) => { bricks(T, pal('1a1a26 242434 2e2e42'), hex('#0a0a12'), { bh: 16, bw: 16, s: 0.95 }); for (let i = 3; i < 13; i++) { for (const [x, y] of [[i, 3], [i, 12], [3, i], [12, i]]) T.set(x, y, hex('#4a4a78'), 1.2, 0, 0.9); } for (const [x, y] of [[7, 6], [8, 6], [6, 7], [9, 7], [6, 8], [9, 8], [7, 9], [8, 9]]) T.set(x, y, hex('#5c5a9a'), 1.2, 0.12, 0.9); }, ink_glow: (T) => { bricks(T, pal('16161f 1e1e2c 28283a'), hex('#07070c'), { bh: 16, bw: 16, s: 0.8 }); for (let i = 0; i < 4; i++) for (let k = 2; k < 14; k++) if ((k * 7 + i * 5) % 6) T.set(k, 3 + i * 3 + ((k * 3 + i) % 5 === 0 ? 1 : 0), hex('#8a80ff'), 0.1, 1); },
  tide_brick: (T) => { bricks(T, pal('2a5a5c 34686a 407a7a 508c88'), hex('#173638'), { bh: 4, bw: 8, s: 0.6 }); for (let i = 0; i < 9; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#8ac0a0'), 1.1); }, tide_tile: (T) => bricks(T, pal('306264 3c7272 4a8482'), hex('#1c4042'), { bh: 8, bw: 8, s: 0.8 }), tide_glow: (T) => { bricks(T, pal('2a5a5c 34686a 407a7a'), hex('#173638'), { bh: 16, bw: 16 }); T.each((x, y) => { const v = 5 + Math.round(Math.sin(x * 0.8) * 1.6); if (y === v || y === v + 5) T.set(x, y, hex('#7affec'), 0.1, 1); }); },
  clock_brick: (T) => { bricks(T, pal('6a4a24 7e5a2c 946c36 a87e42'), hex('#33210e'), { bh: 8, bw: 8, s: 0.8 }); for (let y = 1; y < 16; y += 8) for (let x = 1; x < 16; x += 8) T.set(x, y, hex('#e8c070'), 1.3, 0, 1); }, clock_tile: (T) => { bricks(T, pal('5a4630 6a5438 7c6444'), hex('#2c1f10'), { bh: 16, bw: 16, s: 0.8 }); T.each((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5), a = Math.atan2(y - 7.5, x - 7.5); if (Math.abs(d - 5.6) < 0.5) T.set(x, y, hex('#b88a44'), 1.3, 0, 1); else if (d > 3.6 && d < 4.9 && Math.cos(a * 12) > 0.75) T.set(x, y, hex('#d8a850'), 1.3, 0, 1); }); for (let i = 0; i < 4; i++) T.set(7, 7 - i, hex('#e8c070'), 1.3, 0, 1); for (let i = 0; i < 3; i++) T.set(8 + i, 8 + (i >> 1), hex('#e8c070'), 1.3, 0, 1); }, clock_glow: (T) => { bricks(T, pal('6a4a24 7e5a2c 946c36'), hex('#33210e'), { bh: 16, bw: 16, s: 0.8 }); T.each((x, y) => { const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if ((d > 3.4 && d < 5) || (d >= 5 && d < 6.6 && Math.cos(a * 8) > 0.2)) T.set(x, y, hex('#ffc860'), 1.2, 0.9, 1); if (d < 1.5) T.set(x, y, hex('#ffe8b0'), 1.2, 1); }); },
  geode: (T) => { const n = vnoise(T.r, 5); T.each((x, y) => { const v = n(x, y), f = ((x * 3 + y * 5) >> 2) & 3; T.set(x, y, v > 0.68 ? hex('#f4d8ff') : pal('4a2078 6a34a4 8a4ccc b070f0')[(f + (v * 4 | 0)) & 3], v, v > 0.68 ? 1 : 0.35, 1); }); }, rib_brick: (T) => bricks(T, pal('8a7c70 9c8e80 aea090 c0b4a2'), hex('#4a3e44'), { bh: 8, bw: 16, s: 0.4 }),
  palisade: (T) => { const p = pal('4a3420 5e442a 745636 8a6a44'); T.each((x, y) => { const v = x % 5; T.set(x, y, p[v === 0 ? 0 : v === 4 ? 1 : 2 + (T.r() < 0.4 ? 1 : 0)], v === 0 ? 0 : v === 2 ? 1 : 0.7); if (y === 4 || y === 12) T.set(x, y, (x & 1) ? hex('#b89a60') : hex('#8a6c3a'), 1.2); }); }, palisade_top: (T) => rings(T, pal('8a6a44 a98654 745636'), pal('4a3420 5e442a')),
  coral: (T) => { blank(T); const p = pal('b03a70 e86aa0 ffb0d0'); for (const [x, t] of [[4, 6], [8, 2], [12, 7], [6, 9], [10, 10]]) for (let y = t; y < 16; y++) { T.set(x + (y > 11 ? Math.sign(8 - x) : 0), y, p[(x + y) % 3], 0.7, y < t + 2 ? 1 : 0.1); if (y === t + 1 || (y - t) % 4 === 2) T.set(x + 1, y, p[2], 0.8, 0.5); } }, crow_nest: (T) => { blank(T); for (let i = 0; i < 9; i++) { let x = T.r.int(2, 13), y = 15; const d = T.r() < 0.5 ? 1 : -1; for (let k = 0; k < 12; k++) { T.set(x, y, pal('1a1418 2c2228 40323a')[k % 3], 0.6); y--; if (T.r() < 0.5) x += d; if (x < 0 || x > 15) break; } } },
  myth_frame: (T) => { ground(T, pal('c8b070 d8c48a e8d8a8 f4eac8'), { s: 0.6 }); T.each((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) T.mul(x, y, 0.7); }); rune(T, T.r.int(0, 4), 6, 6, hex('#ff9a10')); }, gate_myth: (T) => { const n = mixed(T.r), p = pal('c87808 f0b030 ffe080 fffbe8'); T.each((x, y) => { const v = n(x, y); T.set(x, y, p[Math.floor(v * 4)], v, 0.9); }); },
  wheat0: (T) => blades(T, P.grass, 9, 3, 5), wheat1: (T) => blades(T, pal('4a8f36 7aa53c a8b848'), 10, 7, 10), wheat2: (T) => blades(T, pal('9a8a34 c9a83c e2c452 f2dc7a'), 13, 10, 15, hex('#fff0a8')),
};
for (const [k, [b, p, l]] of Object.entries(WOOD)) {
  PAINT[k + '_log'] = (T) => bark(T, pal(b), k === 'silver' ? { marks: hex('#3c3f42') } : k === 'glim' ? { glow: hex('#66f0ff') } : k === 'dawn' ? { glow: hex('#ffd860') } : k === 'dream' ? { glow: hex('#ff9ae0') } : k === 'gloom' ? { marks: hex('#6a7090'), glow: hex('#8af4ff') } : {});
  PAINT[k + '_log_top'] = (T) => rings(T, pal(p), pal(b));
  PAINT[k + '_planks'] = (T) => planks(T, pal(p));
  PAINT[k + '_leaves'] = (T) => leaves(T, pal(l), { glow: k === 'glim' || k === 'gloom' || k === 'dream' });
}
PAINT.gloom_leaves = (T) => { ground(T, pal('1a4a6e 226088 2f7ca4 46a0c4'), { h: 0.8, s: 0.4 }); for (const [x, y] of [[3, 3], [11, 5], [6, 10], [13, 13], [1, 12]]) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) T.set(x + i, y + j, hex('#b8f8ff'), 1.2, 1); };
for (const [k, , c] of COLOURS) {
  const a = hex('#' + c), sh = (f) => a.map((v) => Math.min(255, v * f));
  if (k === 'red') { const sh2 = (c, f) => hex('#' + c).map((v) => Math.min(255, v * f)), W = (T, n, x, y) => sh2('e9e4d6', 0.88 + n(x, y) * 0.16), RD = (T, n, x, y) => sh2('b02c2c', 0.84 + n(x, y) * 0.26 + ((x + y) & 1 ? 0.03 : -0.03)); PAINT.bed_top = (T) => { const n = mixed(T.r); T.each((x, y) => T.set(x, y, RD(T, n, x, y), 0.3)); }; for (const d of [0, 1, 2, 3]) PAINT['bed_top_' + d] = (T) => { const n = mixed(T.r); T.each((x, y) => { const v = [y, 15 - x, 15 - y, x][d]; T.set(x, y, v < 9 ? W(T, n, x, y) : v === 9 ? sh2('8a1f1f', 1) : RD(T, n, x, y), 0.3); }); }; for (const h of ['', '_h']) PAINT['bed_side' + h] = (T) => { const n = mixed(T.r); T.each((x, y) => T.set(x, y, y < 7 ? W(T, n, x, y) : y < 11 ? (h ? W(T, n, x, y) : RD(T, n, x, y)) : sh2('8a6641', 0.8 + n(x, y) * 0.3 - (y === 11 ? 0.12 : 0)), 0.3)); }; }
  PAINT['cloth_' + k] = (T) => { const n = mixed(T.r); T.each((x, y) => T.set(x, y, sh(0.86 + n(x, y) * 0.24 + ((x + y) & 1 ? 0.03 : -0.03) - (x % 4 === 3 || y % 4 === 3 ? 0.06 : 0)), ((x & 3) + (y & 3)) / 8)); };
  PAINT['lamp_' + k] = (T) => T.each((x, y) => { const e = x === 0 || y === 0 || x === 15 || y === 15 || x === 7 || y === 7; e ? T.set(x, y, hex((x + y) & 1 ? '#4a4038' : '#5a4e44'), 1, 0, 0.6) : T.set(x, y, a.map((v) => Math.min(255, v * 0.75 + 90 - Math.hypot(x % 8 - 3.5, y % 8 - 3.5) * 14)), 0.4, 1, 1); });
  PAINT['glass_' + k] = (T) => { T.each((x, y) => { const e = x === 0 || y === 0 || x === 15 || y === 15; e ? T.set(x, y, sh(1.1), 1, 0, 1) : ((x + y) & 1) ? T.set(x, y, sh(0.95 + ((x * 3 + y) % 5) * 0.03), 0.6, 0.05, 1) : T.clear(x, y); }); };
}
for (const [k, w] of [['oak', WOOD.oak[1]], ['auric', WOOD.auric[1]], ['gloom', WOOD.gloom[1]]]) for (const up of [0, 1]) PAINT[`${k}_door_${up ? 'u' : 'l'}`] = (T) => { planks(T, pal(w)); T.each((x, y) => { if (x < 2 || x > 13 || (up ? y < 2 : y > 13)) T.mul(x, y, 0.72); if (up && y > 3 && y < 11 && x > 3 && x < 12) { if (x === 7 || x === 8 || y === 7) T.mul(x, y, 0.7); else T.clear(x, y); } if (!up && (y === 5 || y === 11)) T.set(x, y, hex('#4a4e56'), 1.2, 0, 0.8); if (!up && x > 10 && x < 13 && y < 3) T.set(x, y, hex('#d9a93c'), 1.3, 0, 1); }); };

export const texPx = new Map();
export function buildTextures() {
  const n = TEX.length, color = new Uint8Array(n * 1024), mat = new Uint8Array(n * 1024);
  TEX.forEach((name, i) => {
    const T = new Px(name);
    if (PAINT[name]) PAINT[name](T); else T.each((x, y) => T.set(x, y, (x ^ y) & 4 ? [255, 0, 255] : [0, 0, 0]));
    texPx.set(name, T);
    color.set(T.c, i * 1024);
    const hh = (x, y) => T.h[(y & 15) * 16 + (x & 15)];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const o = i * 1024 + (y * 16 + x) * 4, k = 0.55 * T.bump;
      mat[o] = clamp(128 + (hh(x - 1, y) - hh(x + 1, y)) * 127 * k, 0, 255);
      mat[o + 1] = clamp(128 + (hh(x, y - 1) - hh(x, y + 1)) * 127 * k, 0, 255);
      mat[o + 2] = clamp(T.e[y * 16 + x] * 255, 0, 255);
      mat[o + 3] = clamp(T.s[y * 16 + x] * 255, 0, 255);
    }
  });
  return { color, mat, n };
}
{ const IR = pal('3c4048 4a4f58 5a606a 6e7580'), frame = (T, p, rim) => { ground(T, p, { h: 0.5, s: 0.5 }); T.each((x, y) => { const e = Math.min(x, y, 15 - x, 15 - y); if (e === 0) T.set(x, y, rim[0], 0.9, 0, 0.6); else if (e === 1) T.set(x, y, rim[1], 0.2, 0, 0.3); }); for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) T.set(x, y, rim[2], 1, 0, 0.9); }, RIM = pal('7a828e 2a2d34 c4ccd6');
  PAINT.ward_side = (T) => { ground(T, IR, { h: 0.6, s: 0.6 }); T.each((x, y) => { if (y % 5 === 4) T.set(x, y, hex('#24272e'), 0, 0, 0.2); if (y % 5 === 0) T.mul(x, y, 1.25); if (x % 8 === 3 && y % 5 === 2) T.set(x, y, hex('#d9a93c'), 1, 0, 0.9); }); };
  PAINT.ward_top = (T) => { frame(T, IR, RIM); T.each((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 5.4 && d > 4) T.set(x, y, hex('#d9a93c'), 0.9, 0, 0.9); else if (d <= 4) T.set(x, y, hex('#24272e'), 0.1, 0, 0.3); }); };
  PAINT.spike_trap = (T) => { ground(T, pal('6a707a 8a929c a8b0ba c6ced6'), { h: 0.5, s: 0.8 }); for (let i = 0; i < 9; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#7a2a24'), 0.4, 0, 0.2); };
  PAINT.flame_trap = (T) => { frame(T, IR, RIM); T.each((x, y) => { if (x > 2 && x < 13 && y > 2 && y < 13) { if (y % 3 === 1) { const c = T.r(); T.set(x, y, c > 0.5 ? hex('#ffb040') : hex('#ff6a1a'), 0, 1, 0.1); } else T.set(x, y, hex('#3a2a28'), 0.8, 0, 0.5); } }); };
  PAINT.frost_trap = (T) => { frame(T, pal('3a4a5e 46586e 54688a'), RIM); const c = hex('#a8f0ff'), d = hex('#5ac8f0'); for (let i = -5; i <= 5; i++) { T.set(7 + (i > 0), 7.5 + i | 0, c, 0.4, 1, 0.4); T.set(7.5 + i | 0, 7 + (i > 0), c, 0.4, 1, 0.4); if (Math.abs(i) < 5) { T.set(7.5 + i | 0, 7.5 + i | 0, d, 0.4, 0.8, 0.4); T.set(7.5 + i | 0, 7.5 - i | 0, d, 0.4, 0.8, 0.4); } } for (const [x, y] of [[6, 4], [9, 4], [6, 11], [9, 11], [4, 6], [4, 9], [11, 6], [11, 9]]) T.set(x, y, c, 0.4, 1, 0.4); };
  const rock = (T) => { ground(T, pal('1e181c 2a2228 362c32 463a40'), { h: 1.6, s: 0.25 }); }; PAINT.meteor_rock = (T) => { rock(T); for (let i = 0; i < 4; i++) { let x = T.r.int(0, 15), y = T.r.int(0, 15); for (let k = 0; k < 6; k++) { T.set(x, y, hex(k & 1 ? '#ff7a1a' : '#ffb040'), 0, 0.9, 0.1); if (T.r() < 0.5) x += 1; else y += T.r() < 0.5 ? 1 : -1; } } };
  PAINT.skyiron_ore = (T) => { rock(T); const p = ['#3a6ad0', '#6aa8f8', '#b8e4ff', '#ffffff']; for (const [cx, cy, r] of [[4, 4, 2.4], [11, 6, 2.8], [6, 11, 2.6], [13, 13, 1.8]]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.abs(x) + Math.abs(y) * 0.8; if (d < r) T.set(cx + x, cy + y, hex(p[Math.min(3, Math.max(0, Math.floor(3.6 - d * 1.4 + T.r() * 0.8)))]), 0.9, 0.75, 0.9); } }; }
// ---- Olympus
{ const M = pal('e2ddd2 ebe6db f1ede3 f7f4ec'), GD = pal('b07a1c d29a2c ecbc44 ffe07a'), BZ = pal('60431c 7f5a26 9f7434 c39648'), AZ = pal('1c4a8c 2560a8 3478c0'), CR = pal('7a1c1c 942626 ac3430');
  const edge = (T, l, d) => T.each((x, y) => { if (x === 0 || y === 0) T.mul(x, y, l); if (x === 15 || y === 15) T.mul(x, y, d); }), vein = (T, n, f) => { for (let i = 0; i < n; i++) { let x = T.r.int(0, 15), y = 0; for (let k = 0; k < 18; k++) { T.mul(x, y, f); if (T.r() < 0.55) x += T.r() < 0.7 ? 1 : -1; y++; } } };
  // the Greek key, 8 pixels wide
  const KEY = ['11111111', '10000000', '10111110', '10100010', '10101010', '10101110', '10100000', '10111111'], key = (T, bg, fg, e = 0) => { T.each((x, y) => { const v = y - 4, on = v >= 0 && v < 8 && KEY[v][x & 7] === '1', bar = y === 1 || y === 14, c = on || bar ? fg[2 + ((x + y) & 1)] ?? fg[0] : bg[(x * 3 + y * 5) % bg.length]; T.set(x, y, c, on || bar ? 1.2 : 0.3, on ? e : 0, on || bar ? 0.95 : 0.5); }); };
  PAINT.oly_marble = (T) => { ground(T, M, { h: 0.25, s: 0.6 }); vein(T, 1, 0.93); };
  PAINT.oly_brick = (T) => { bricks(T, M, hex('#c2baa8'), { bh: 16, bw: 16, s: 0.55 }); T.each((x, y) => { if (y === 7) T.mul(x, y, 0.8); if (y === 8) T.mul(x, y, 1.05); if (x === (y < 8 ? 11 : 3) && y !== 7) T.mul(x, y, 0.82); }); };
  const tile = (T, p, in2) => { ground(T, p, { h: 0.2, s: 0.85 }); edge(T, 1.05, 0.84); T.each((x, y) => { const d = Math.abs(x - 7.5) + Math.abs(y - 7.5); if (d > 13.4 && d < 14.6 && x > 0 && y > 0 && x < 15 && y < 15) T.set(x, y, in2, 0.5, 0, 0.95); }); };
  PAINT.oly_floor = (T) => tile(T, M, hex('#d9a93c')); PAINT.oly_floor2 = (T) => tile(T, pal('d0a898 dab4a4 e4c2b2 eaccbe'), hex('#d9a93c'));
  PAINT.oly_statue = (T) => { ground(T, pal('efebe2 f3efe7 f7f4ed'), { h: 0.12, s: 0.45 }); }; PAINT.oly_shade = (T) => { ground(T, pal('c6bfb2 cdc7ba d5cfc3'), { h: 0.12, s: 0.35 }); };
  PAINT.oly_meander = (T) => key(T, M, GD, 0.25); PAINT.oly_meander_blue = (T) => key(T, AZ, M);
  PAINT.oly_trig = (T) => { ground(T, M, { h: 0.2, s: 0.5 }); T.each((x, y) => { if (y < 2) T.set(x, y, GD[2], 1, 0, 0.9); else if (x < 9) { const g = x % 3; T.mul(x, y, g === 1 ? 0.68 : g === 0 ? 1.04 : 0.95); if (g === 1) T.h[y * 16 + x] = 0; } else { T.set(x, y, AZ[(x + y) % 3], 0.1, 0, 0.3); if (Math.abs(x - 12) + Math.abs(y - 8.5) < 3) T.set(x, y, GD[2], 1, 0, 0.9); } }); };
  PAINT.oly_relief = (T) => { ground(T, AZ, { h: 0.1, s: 0.3 }); const F = ['0001100000011000', '0011110000111100', '0001100000011000', '0011100000011100', '0111110110111110', '1011101101011101', '0011100000011100', '0011110000111100', '0010010000100100', '0110011001100110']; T.each((x, y) => { if (y < 2 || y > 13) T.set(x, y, GD[1 + (y & 1)], 1, 0, 0.9); else if (F[y - 3]?.[x] === '1') T.set(x, y, M[(x + y) % 4], 1.2, 0, 0.6); }); };
  PAINT.oly_gold = (T) => { ground(T, GD.slice(1), { h: 0.8, s: 0.95 }); edge(T, 1.12, 0.8); }; PAINT.oly_gold_tile = (T) => { T.each((x, y) => { const v = x % 8, r = y % 8, c = GD[Math.min(3, Math.max(0, Math.round(2.6 - Math.abs(v - 3) * 0.6 - (r === 7 ? 1.4 : 0) + T.r() * 0.6)))]; T.set(x, y, c, 1 - Math.abs(v - 3.5) * 0.22 - (r === 7 ? 0.4 : 0), 0, 0.85); }); };
  PAINT.oly_mosaic = (T) => { const n = mixed(T.r), p = pal('1a4a7a 2468a0 2f8ab8 58b4cc a8dce0'); T.each((x, y) => { const w = Math.sin((x + 16 * 0) / 16 * 6.283) * 2.4 + y, b = ((Math.floor(w) % 6) + 6) % 6; T.set(x, y, (x & 1) + (y & 1) === 0 ? p[Math.min(4, b === 0 ? 4 : Math.floor(n(x, y) * 4))].map((q) => q * 1.08) : p[b === 0 ? 4 : b === 1 ? 3 : Math.floor(n(x, y) * 3)], 0.5, 0, 0.9); }); };
  PAINT.oly_mosaic_sun = (T) => { T.each((x, y) => { const X = x - 7.5, Y = y - 7.5, d = Math.hypot(X, Y), a = Math.cos(Math.atan2(Y, X) * 8); const c = d < 3 ? GD[3] : d < 7.6 && a > -0.1 + d * 0.06 ? GD[2 - (d > 5.4)] : CR[(x * 3 + y) % 3]; T.set(x, y, c, 0.5, d < 3 ? 0.5 : 0, 0.9); }); };
  PAINT.oly_coffer = (T) => { T.each((x, y) => { const e = Math.min(x, y, 15 - x, 15 - y); T.set(x, y, e < 2 ? M[2] : e === 2 ? GD[2] : e < 5 ? AZ[0].map((v) => v * 0.9) : AZ[1], [1, 1, 1.2, 0.1, 0][Math.min(4, e)], 0, e === 2 ? 0.95 : 0.4); }); for (const [x, y] of [[7, 7], [8, 7], [7, 8], [8, 8], [7, 5], [8, 10], [5, 8], [10, 7]]) T.set(x, y, GD[3], 1.2, 0.35, 1); };
  PAINT.oly_bronze = (T) => { ground(T, BZ, { h: 0.7, s: 0.9 }); const n = vnoise(T.r, 4); T.each((x, y) => { if (n(x, y) > 0.9) T.set(x, y, hex('#6a8a64'), 0.3, 0, 0.3); }); edge(T, 1.15, 0.72); }; PAINT.oly_bronze_rivet = (T) => { ground(T, BZ, { h: 0.5, s: 0.9 }); edge(T, 1.2, 0.6); for (const [x, y] of [[2, 2], [12, 2], [2, 12], [12, 12]]) { T.set(x, y, GD[3], 1.4, 0, 1); T.set(x + 1, y, GD[1], 1.2, 0, 1); T.set(x, y + 1, GD[1], 1.2, 0, 1); T.set(x + 1, y + 1, BZ[0], 0.6, 0, 0.6); } T.each((x, y) => { if ((x === 7 || x === 8) && y > 3 && y < 12) T.mul(x, y, x === 7 ? 1.25 : 0.7); }); };
  PAINT.oly_bronze_col = (T) => T.each((x, y) => { const v = x % 4; T.set(x, y, BZ[[0, 2, 3, 1][v]].map((q) => q * (0.92 + T.r() * 0.14)), [0, 0.8, 1, 0.5][v], 0, 0.95); }); PAINT.oly_verdigris = (T) => { ground(T, pal('3f7a6c 4f8f7e 62a490 7ab8a2'), { h: 0.6, s: 0.4 }); T.each((x, y) => { if (T.r() < 0.1) T.set(x, y, BZ[2], 0.7, 0, 0.8); }); };
  PAINT.oly_ichor = (T) => { const n = mixed(T.r), p = pal('ff9a1a ffb838 ffd868 fff4b0'); T.each((x, y) => T.set(x, y, p[Math.floor(n(x, y) * 4)], n(x, y), 1, 0.3)); }; PAINT.oly_sand = (T) => ground(T, pal('d0b07a dabb86 e4c893 ecd3a2'), { h: 0.5, s: 0.05 }); PAINT.oly_sand_red = (T) => ground(T, pal('a8674a b47252 c28260 d09a74'), { h: 0.5, s: 0.05 });
  PAINT.oly_light = (T) => { ground(T, pal('ffe8a8 fff2c8 fffbe8'), { h: 0.2, s: 0.4 }); T.each((x, y) => { const e = Math.min(x, y, 15 - x, 15 - y); T.e[y * 16 + x] = 0.8; if (e === 0 || (e < 3 && (x === y || x === 15 - y))) T.set(x, y, GD[2], 1.2, 0.1, 1); }); }; PAINT.oly_flame = (T) => { const n = mixed(T.r), p = pal('ff5a10 ff8a20 ffba40 fff0a0'); T.each((x, y) => T.set(x, y, p[Math.min(3, Math.floor(n(x, y) * 3 + y / 9))], n(x, y), 1, 0)); };
  PAINT.oly_black = (T) => { ground(T, pal('16151c 1c1b24 24222e 2c2a38'), { h: 0.25, s: 0.9 }); vein(T, 2, 1.7); edge(T, 1.3, 0.7); }; PAINT.oly_azure = (T) => ground(T, AZ, { h: 0.3, s: 0.3 }); PAINT.oly_crimson = (T) => ground(T, CR, { h: 0.3, s: 0.3 });
  const flute = (T, p) => T.each((x, y) => { const v = x % 4; T.set(x, y, p[Math.floor(T.r() * 2) + [0, 1, 2, 1][v]].map((q) => q * [0.84, 0.97, 1.02, 0.94][v]), [0, 0.8, 1, 0.6][v], 0, 0.55); }); PAINT.oly_col = (T) => flute(T, M); PAINT.oly_col_gold = (T) => flute(T, GD); PAINT.oly_col_top = (T) => { ground(T, M, { h: 0.2, s: 0.5 }); T.each((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); if (d > 5.4 && d < 6.6) T.mul(x, y, 0.84); }); };
  PAINT.oly_capital = (T) => { ground(T, M, { h: 0.3, s: 0.5 }); T.each((x, y) => { if (y < 3) T.set(x, y, GD[1 + (y & 1)], 1.2, 0, 0.95); else if (y > 12) T.set(x, y, GD[2 - ((x >> 1) & 1)], 1, 0, 0.9); else { const c = x < 8 ? 3.5 : 11.5, d = Math.hypot(x - c, y - 7.5); if (d < 1.2) T.set(x, y, GD[3], 1.3, 0, 1); else if (Math.abs(d - 3.6) < 0.7) T.set(x, y, GD[1], 1.2, 0, 0.9); else if (d < 3) T.mul(x, y, 0.78); } }); };
  const leaf = (T, p, hole) => T.each((x, y) => { if (T.r() < hole) return T.clear(x, y); T.set(x, y, p[Math.floor(T.r() * p.length)], T.r(), 0, 0.05); }); PAINT.cypress_leaves = (T) => { leaf(T, pal('16351f 1d4427 27542f 326538'), 0.1); T.each((x, y) => { if ((x + (y >> 2)) % 4 === 0) T.mul(x, y, 0.72); }); }; PAINT.olive_leaves = (T) => leaf(T, pal('5a6e3c 6e8449 86995a a2b274'), 0.24); PAINT.oly_grass = (T) => ground(T, pal('4a7a2e 568a36 64993f 74a84a'), { h: 1, s: 0.05 });
  // older than the gods on the throne: what the Titans built
  const OS = pal('92897a a19888 b0a796 bfb6a4'), OD = pal('6a6358 787063 867d70 948b7d'), MS = pal('3f5230 4d6238 5f7644 73894f'), moss = (T, k) => { const n = vnoise(T.r, 4); T.each((x, y) => { if (n(x, y) + T.r() * 0.25 > k) T.set(x, y, MS[Math.floor(T.r() * 4)], 0.9, 0, 0.05); }); }, pit = (T, n) => { for (let i = 0; i < n; i++) { const x = T.r.int(0, 15), y = T.r.int(0, 15); T.mul(x, y, 0.72); if (T.r() < 0.5) T.mul((x + 1) & 15, y, 0.84); } };
  const old = (T) => { bricks(T, OS, hex('#5a5347'), { bh: 8, bw: 16, s: 0.15 }); pit(T, 16); }, crack = (T, n) => { for (let i = 0; i < n; i++) { let x = T.r.int(2, 13), y = T.r.int(0, 5); for (let k = 0; k < 13; k++) { T.set(x & 15, y & 15, hex('#2b2722'), 0, 0, 0); if (T.r() < 0.6) x += T.r() < 0.5 ? 1 : -1; if (T.r() < 0.75) y++; } } };
  PAINT.old_brick = old; PAINT.old_moss = (T) => { old(T); moss(T, 0.62); }; PAINT.old_crack = (T) => { old(T); crack(T, 3); };
  PAINT.old_block = (T) => { ground(T, OS, { h: 0.7, s: 0.12 }); pit(T, 12); T.each((x, y) => { if (y === 15 || x === 15 || (y === 9 && x < 9) || (x === 9 && y > 5)) T.set(x, y, hex('#575044'), 0, 0, 0); else if (y === 0 || x === 0) T.mul(x, y, 1.14); }); };
  PAINT.old_relief = (T) => { ground(T, OD, { h: 0.1, s: 0.1 }); const F = ['0000110000001100', '0100110010001101', '0110010110011111', '0011111100111100', '0000110000001100', '0001111000011110', '0001001000010010', '0011001100110011']; T.each((x, y) => { if (y < 2 || y > 13) T.set(x, y, OS[3 - (y & 1)], 1, 0, 0.3); else if (F[y - 4]?.[x] === '1') T.set(x, y, OS[2 + ((x + y) & 1)], 1.3, 0, 0.3); }); pit(T, 14); };
  PAINT.old_rune = (T) => { ground(T, OD, { h: 0.2, s: 0.15 }); const L = ['01101110', '10100100', '11100100', '10100100', '10101110', '00000000', '11101010', '01001110']; T.each((x, y) => { const v = (y - 2) >> 0; if (y > 1 && y < 14 && L[v % 8]?.[(x + (y > 9 ? 3 : 0)) & 7] === '1' && x > 0 && x < 15) T.set(x, y, hex('#e0a040'), 0, 0.55, 0.3); }); };
  PAINT.old_statue = (T) => { ground(T, pal('aaa293 b5ad9e c0b8a9 cbc3b4'), { h: 0.35, s: 0.12 }); pit(T, 12); }; PAINT.old_shade = (T) => { ground(T, OD, { h: 0.35, s: 0.1 }); moss(T, 0.86); }; PAINT.old_floor = (T) => { ground(T, OS.slice(1), { h: 0.3, s: 0.25 }); edge(T, 1.1, 0.62); pit(T, 10); crack(T, 1); moss(T, 0.95); };
  PAINT.oly_rock = (T) => { const n = mixed(T.r), p = pal('6e6a6c 7e7a7a 908b88 a39d97 b4ada5'); T.each((x, y) => T.set(x, y, p[Math.floor(n(x, y * 0.6) * 5)], n(x, y), 0, 0.1)); crack(T, 1); }; PAINT.oly_rock2 = (T) => { const n = mixed(T.r), p = pal('5c5860 6a656c 7a747a 8a8486'); T.each((x, y) => T.set(x, y, p[Math.floor(n(x * 1.4 % 16, y * 0.5) * 4)], n(x, y), 0, 0.1)); }; PAINT.oly_scree = (T) => { ground(T, pal('6a6258 7b7266 8d8375 a0957f'), { h: 1, s: 0.05 }); pit(T, 22); moss(T, 0.9); };
  PAINT.old_col = (T) => { flute(T, OS); pit(T, 14); crack(T, 1); }; PAINT.oly_fall = (T) => { const p = pal('5f9fc4 86bfda b4dcec e2f4fa'), c = [...Array(16)].map(() => T.r() * 1.6); T.each((x, y) => T.set(x, y, p[Math.min(3, Math.floor(c[x] + Math.max(0, Math.sin((y / 16) * 6.283 + c[x] * 9)) * 1.4 + T.r() * 0.5))], 0.4, 0, 0.7)); }; PAINT.oly_ivy = (T) => T.each((x, y) => { const k = Math.sin(x * 1.7 + y * 0.35) + T.r() * 1.5; if (k < 0.45) return T.clear(x, y); T.set(x, y, MS[Math.floor(T.r() * 4)], T.r(), 0, 0.05); });
  PAINT.oly_barrier = (T) => T.each((x, y) => { const on = (x + y) % 16 === 0 || (x - y + 16) % 16 === 0 || (Math.abs(x - 7.5) + Math.abs(y - 7.5) < 2.1); if (!on) return T.clear(x, y); T.set(x, y, GD[2 + ((x + y) & 1)], 0.5, 0.9, 0.5); }); }
// ---- The Last Horizon
{ const RK = pal('1b1a2a 26243a 33304c 433f60'), BD = pal('2f2b46 3d3858 4e4870 635c8a'), DG = pal('5a3a1a 8a5a24 c08838 f0c468'), IR = pal('1a1a20 2a2a34 3e3e4c 5a5a6c'), ln = (T, x, y, n, c, e) => { for (let k = 0; k < n; k++) { T.set(x & 15, y & 15, c, 0, e, 0.4); T.r() < 0.5 ? (x += T.r() < 0.5 ? 1 : -1) : y++; } }, rim = (T, l, d) => T.each((x, y) => { if (x === 0 || y === 0) T.mul(x, y, l); if (x === 15 || y === 15) T.mul(x, y, d); });
  const rk = (T) => { ground(T, RK, { h: 1.1, s: 0.2 }); for (let i = 0; i < 3; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#b8b4ff'), 0.5, 0.5, 0.5); }; PAINT.hz_rock = rk;
  PAINT.hz_band = (T) => { const n = vnoise(T.r, 4); T.each((x, y) => { const v = (y + Math.round(n(x, y) * 3)) & 7; T.set(x, y, v < 3 ? RK[1 + (v & 1)] : v < 6 ? BD[v - 3] : BD[3], v < 3 ? 0.2 : 0.8, 0, 0.25); }); };
  PAINT.hz_dust = (T) => { ground(T, pal('4a4658 5c576c 716b80 8a8498'), { h: 0.6, s: 0.08 }); for (let i = 0; i < 5; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#e8e0ff'), 0.6, 0.35, 0.3); };
  PAINT.hz_crack = (T) => { rk(T); for (let i = 0; i < 5; i++) { const x = T.r.int(0, 15), y = T.r.int(0, 15); ln(T, x, y, 11, hex(['#ff5a10', '#ffa030', '#ffe080'][i % 3]), 1); } };
  PAINT.hz_glass = (T) => { const p = pal('1c2a8a 2a5ac8 4ab0f0 a8ecff'); T.each((x, y) => { const f = ((x * 2 + y * 3) >> 3) + ((x * 3 - y * 2 + 48) >> 3), e = (x * 2 + y * 3) % 8 === 0 || (x * 3 - y * 2 + 48) % 8 === 0; T.set(x, y, e ? p[3] : p[f % 3], e ? 1 : 0.4, e ? 0.9 : 0.34, 1); }); };
  PAINT.hz_void = (T) => { ground(T, pal('07070e 0c0c18 131324 1c1c34'), { h: 0.15, s: 1 }); rim(T, 1.5, 0.7); }; PAINT.hz_brick = (T) => bricks(T, pal('2a2740 353150 423d62 524c78'), hex('#0e0d18'), { bh: 8, bw: 16, s: 0.45 });
  PAINT.hz_tile = (T) => { ground(T, pal('2c2944 36324f 403c5e'), { h: 0.2, s: 0.85 }); rim(T, 1.4, 0.6); T.each((x, y) => { const d = Math.abs(x - 7.5) + Math.abs(y - 7.5); if (d > 6.5 && d < 7.6) T.set(x, y, DG[2], 0.8, 0, 0.95); }); };
  PAINT.hz_rune = (T) => { ground(T, pal('1c1a2e 262340 302c4e'), { h: 0.2, s: 0.5 }); rim(T, 1.3, 0.6); const L = ['0111010', '0100110', '1100010', '0111011', '0001000', '1101110', '0100100', '0111010', '0010000', '1110110']; T.each((x, y) => { if (L[y - 3]?.[x - 4] === '1') T.set(x, y, hex('#9ad8ff'), 0, 1, 0.4); }); };
  PAINT.hz_gold = (T) => { ground(T, DG.slice(1), { h: 0.6, s: 0.95 }); rim(T, 1.2, 0.65); T.each((x, y) => { if (x === y || x === 15 - y) T.mul(x, y, 0.86); }); }; PAINT.hz_mirror = (T) => { T.each((x, y) => { const g = 1 - (x + y) / 60; T.set(x, y, [66 * g, 84 * g, 112 * g], 0, 0.02, 1); }); T.each((x, y) => { if (x === 0 || y === 0) T.set(x, y, hex('#8aa4c8'), 0, 0.05, 1); }); };
  PAINT.hz_star = (T) => { const n = mixed(T.r), p = pal('ff9a28 ffd060 fff0b0 ffffff'); T.each((x, y) => T.set(x, y, p[Math.floor(n(x, y) * 4)], n(x, y), 1, 0.2)); }; PAINT.hz_iron = (T) => { ground(T, IR, { h: 1, s: 0.7 }); rim(T, 1.4, 0.6); for (let i = 0; i < 4; i++) T.set(T.r.int(0, 15), T.r.int(0, 15), hex('#ff8a30'), 0.2, 0.7, 0.2); };
  PAINT.hz_dial = (T) => { ground(T, pal('ddd2b4 e8dec4 f2ead4'), { h: 0.15, s: 0.8 }); rim(T, 1.05, 0.72); T.each((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); if (Math.abs(d - 5.5) < 0.5) T.set(x, y, DG[1], 0.6, 0, 0.9); }); }; PAINT.hz_hand = (T) => { ground(T, pal('d89020 f0b438 ffd868 fff0b0'), { h: 0.5, s: 1 }); T.each((x, y) => { T.e[y * 16 + x] = 0.55; }); rim(T, 1.1, 0.7); };
  PAINT.hz_page = (T) => { ground(T, pal('e4dac0 ece3cc f4edda'), { h: 0.1, s: 0.05 }); }; PAINT.hz_ink = (T) => { ground(T, pal('e4dac0 ece3cc f4edda'), { h: 0.1, s: 0.05 }); T.each((x, y) => { if (y % 3 === 1 && x > 0 && x < 15 && T.r() < 0.78) T.set(x, y, hex('#1c1a38'), 0, 0, 0.3); }); };
  PAINT.hz_bone = (T) => { const n = mixed(T.r); T.each((x, y) => T.set(x, y, pal('9a8c78 b4a68e ccc0a6 e2d8c2')[Math.floor(n(x * 1.5 % 16, y * 0.4) * 4)], n(x, y), 0, 0.25)); ln(T, 3, 0, 14, hex('#6a5c4c'), 0); ln(T, 11, 2, 12, hex('#6a5c4c'), 0); }; PAINT.hz_blank = (T) => T.each((x, y) => T.set(x, y, [244, 244, 250], 0, 0.55, 0));
  PAINT.hz_col = (T) => T.each((x, y) => { const v = x % 4; T.set(x, y, y === 0 || y === 15 ? DG[2] : BD[[0, 2, 3, 1][v]].map((q) => q * (0.94 + T.r() * 0.12)), [0, 0.8, 1, 0.5][v], 0, 0.6); });
  const or = (T, p, k) => { rk(T); for (const [cx, cy, r] of [[4, 4, 2.6], [11, 5, 2.4], [6, 11, 2.8], [13, 12, 2.2]]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = k === 'gem' ? Math.abs(x) + Math.abs(y) : Math.hypot(x, y * 1.3); if (d <= r) T.set(cx + x, cy + y, p[d < 1 ? 3 : d < 1.9 ? 2 : (x + y < 0 ? 1 : 0)], 1, d < 1.2 ? 1 : 0.4, 0.9); } };
  PAINT.riftsteel_ore = (T) => or(T, pal('0c5a78 1c9ac0 5ae0ff e0ffff'), 'gem'); PAINT.starblood_ore = (T) => or(T, pal('6a0418 c81432 ff5a50 ffd0b0')); PAINT.lastlight_ore = (T) => or(T, pal('c88a20 ffd050 fff4c0 ffffff'), 'gem'); }
export const missingTextures = () => TEX.filter((n) => !PAINT[n]);

// Every block texture, painted in code at 16x16. Each also gets a bump, glow and gloss map
// so the shaders can light individual pixels.
import { TEX } from './blocks.js';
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
};
const BASE = {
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
  wheat0: (T) => blades(T, P.grass, 9, 3, 5), wheat1: (T) => blades(T, pal('4a8f36 7aa53c a8b848'), 10, 7, 10), wheat2: (T) => blades(T, pal('9a8a34 c9a83c e2c452 f2dc7a'), 13, 10, 15, hex('#fff0a8')),
};
for (const [k, [b, p, l]] of Object.entries(WOOD)) {
  PAINT[k + '_log'] = (T) => bark(T, pal(b), k === 'silver' ? { marks: hex('#3c3f42') } : k === 'glim' ? { glow: hex('#66f0ff') } : {});
  PAINT[k + '_log_top'] = (T) => rings(T, pal(p), pal(b));
  PAINT[k + '_planks'] = (T) => planks(T, pal(p));
  PAINT[k + '_leaves'] = (T) => leaves(T, pal(l), { glow: k === 'glim' });
}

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
export const missingTextures = () => TEX.filter((n) => !PAINT[n]);

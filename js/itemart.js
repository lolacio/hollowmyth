// 16x16 item icons, drawn in code, then auto-shaded with a lit edge and a dark edge.
import { ITEMS } from './items.js';
import { BLOCKS } from './blocks.js';
import { texPx, hex } from './textures.js';
import { rng, strSeed } from './noise.js';

const pl = (s) => s.split(' ').map((h) => hex('#' + h));
class Ic {
  constructor(k) { this.p = new Array(256).fill(null); this.r = rng(strSeed(k)); }
  s(x, y, c, e = 0) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < 16 && y < 16) this.p[y * 16 + x] = c ? { c, e } : null; }
  g(x, y) { return x < 0 || y < 0 || x > 15 || y > 15 ? null : this.p[y * 16 + x]; }
  line(x0, y0, x1, y1, c, w = 1, e = 0) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 || 1; for (let i = 0; i <= n; i++) for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) this.s(x0 + ((x1 - x0) * i) / n + a, y0 + ((y1 - y0) * i) / n + b, c, e); }
  disc(cx, cy, r, f) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - cx, y - cy); if (d <= r) { const v = f(x, y, d / r); if (v) Array.isArray(v[0]) ? this.s(x, y, v[0], v[1] ?? 0) : this.s(x, y, v); } } }
  art(rows, map, ox = 0, oy = 0) { rows.forEach((r, y) => [...r].forEach((ch, x) => { const m = map[ch]; if (m) this.s(x + ox, y + oy, Array.isArray(m[0]) ? m[0] : m, Array.isArray(m[0]) ? m[1] : 0); })); }
  shade() { const o = this.p.map((v) => v && { c: v.c.slice(), e: v.e }); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = o[y * 16 + x]; if (!v) continue; let f = 1; if (!this.g(x - 1, y) || !this.g(x, y - 1)) f *= 1.14; if (!this.g(x + 1, y) || !this.g(x, y + 1)) f *= 0.62; f *= 0.95 + this.r() * 0.1; v.c = v.c.map((q) => Math.min(255, q * f)); } this.p = o; }
}
const WOOD = pl('5b4027 7b5938 9c7a4a');
const handle = (I, a, b) => I.line(a, 15 - a, b, 15 - b, WOOD[1], 1), dk = (I, a, b) => { for (let i = a; i <= b; i++) { I.s(i, 15 - i, WOOD[1]); I.s(i + 1, 15 - i, WOOD[2]); } };
const DRAW = {
  pickaxe(I, p, g) { dk(I, 1, 10); I.line(4, 2, 9, 2, p[2], 2, g); I.line(9, 2, 13, 6, p[2], 2, g); I.line(13, 7, 13, 11, p[1], 1, g); I.line(2, 3, 4, 2, p[1], 1, g); I.s(8, 3, p[3], g); I.s(12, 5, p[3], g); I.s(14, 10, p[1], g); },
  axe(I, p, g) { dk(I, 1, 11); I.art(['...33...', '..3322..', '.33222..', '332222..', '3222221.', '222.221.', '22...11.'], { 1: [p[0], g * 0.4], 2: [p[1], g * 0.6], 3: [p[3], g] }, 4, 1); },
  shovel(I, p, g) { dk(I, 1, 9); for (const [y, a, b] of [[1, 11, 13], [2, 10, 14], [3, 9, 14], [4, 9, 14], [5, 9, 13], [6, 10, 12]]) for (let x = a; x <= b; x++) I.s(x, y, p[x < 11 ? 3 : 2], g); },
  sword(I, p, g) { dk(I, 1, 3); I.line(2, 9, 6, 13, p[1], 1); I.line(3, 9, 6, 12, p[2], 1); for (let i = 5; i <= 14; i++) { I.s(i, 15 - i, p[2], g); if (i < 14) I.s(i + 1, 15 - i, p[1], g * 0.5); if (i < 14) I.s(i, 14 - i, p[3], g); } },
  greatsword(I, p, g) { dk(I, 0, 3); I.line(1, 8, 7, 14, p[1], 1); I.line(2, 8, 7, 13, p[2], 1); for (let i = 5; i <= 13; i++) for (const [a, b, c] of [[0, 0, 2], [1, 0, 1], [0, -1, 3], [1, 1, 1], [-1, -1, 3]]) I.s(i + a, 15 - i + b, p[c], g * (c === 2 ? 1 : 0.4)); I.s(15, 0, p[3], g); I.s(14, 0, p[3], g); I.s(15, 1, p[1], g); },
  spear(I, p, g) { dk(I, 0, 10); for (const [x, y, c] of [[11, 4, 2], [12, 4, 1], [11, 3, 3], [12, 3, 2], [13, 3, 1], [12, 2, 3], [13, 2, 2], [14, 1, 3], [15, 0, 3], [14, 2, 1], [13, 1, 3], [10, 3, 1], [12, 5, 1]]) I.s(x, y, p[c], g); I.s(9, 7, hex('#a01c28')); I.s(8, 8, hex('#7d1420')); I.s(10, 7, hex('#a01c28')); },
  dagger(I, p, g) { dk(I, 3, 5); I.line(5, 8, 8, 11, p[1], 1); for (let i = 7; i <= 12; i++) { I.s(i, 15 - i, p[2], g); I.s(i + 1, 15 - i, p[1], g * 0.5); I.s(i, 14 - i, p[3], g); } },
  hammer(I, p, g) { dk(I, 0, 9); for (let a = 0; a < 7; a++) for (let b = 0; b < 5; b++) { const x = 7 + a * 0.75 + b * 0.75, y = 1 + a * 0.75 - b * 0.75 + 2.6; I.s(x, y, p[a === 0 || a === 6 ? 3 : b < 2 ? 1 : 2], a === 3 ? g : g * 0.3); } },
  bow(I, p, g) { for (let i = 0; i <= 24; i++) { const t = i / 24, a = -0.35 + t * 2.27; I.s(3 + Math.cos(a - 0.0) * 9.6, 12.5 - Math.sin(a) * 9.6, p[1 + (i & 1)], g); I.s(3 + Math.cos(a) * 8.8, 12.5 - Math.sin(a) * 8.8, p[1], g); } I.line(1, 3, 12, 14, hex('#e8e4d8')); },
  helm(I, p, g) { I.art(['..222222..', '.23333222.', '2333222221', '2332222221', '2222222221', '22aaaaaa11', '2a1.22.1a1', '22..22..11', '22..21..11', '.2......1.'], { 1: p[0], 2: p[1], 3: p[2], a: [p[3], g] }, 3, 3); },
  chest(I, p, g) { I.art(['22......11', '222....111', '2332222211', '2333222211', '.23a22a21.', '.232aa221.', '.23322221.', '.2aaaaaa1.', '.23322221.', '.23222221.', '..222221..'], { 1: p[0], 2: p[1], 3: p[2], a: [p[3], g] }, 3, 3); },
  legs(I, p, g) { I.art(['22222221', '2aaaaaa1', '23322221', '233..221', '232..221', '2a2..2a1', '232..221', '232..221', '232..221', '222..211'], { 1: p[0], 2: p[1], 3: p[2], a: [p[3], g] }, 4, 3); },
  boots(I, p, g) { I.art(['222..211', '232..231', '2a2..2a1', '232..231', '2332.2331', '3332.3331', '1111.1111'], { 1: p[0], 2: p[1], 3: p[2], a: [p[3], g] }, 3, 5); },
  ingot(I, p, g) { I.art(['....3333333.', '...33322222.', '..333222222.', '.2222222211.', '.1111111111.', '.111111111..'], { 1: p[0], 2: p[1], 3: p[2] }, 2, 5); I.s(7, 6, p[3], g); I.s(8, 6, p[3], g); I.s(6, 7, p[3], g); },
  lump(I, p, g) { I.disc(7.5, 8.5, 5.2, (x, y, d) => (d > 0.85 && I.r() < 0.5 ? null : [p[I.r() < 0.3 ? 3 : I.r() < 0.5 ? 2 : 1], 0])); },
  gem(I, p, g) { I.art(['...4433...', '..443332..', '.44333222.', '4433332221', '4333332221', '.33332221.', '..333221..', '...3221...', '....21....'], { 1: [p[0], g * 0.5], 2: [p[1], g * 0.7], 3: [p[2], g], 4: [p[3], g] }, 3, 4); },
  shard(I, p, g) { I.art(['.....43.', '....433.', '...4332.', '..43322.', '.433322.', '.33322..', '4332221.', '33221.1.', '3221....', '.21.....'], { 1: [p[0], g * 0.5], 2: [p[1], g * 0.7], 3: [p[2], g], 4: [p[3], g] }, 4, 3); },
  ring(I, p, g) { I.disc(7.5, 9, 4.6, (x, y, d) => (d > 0.62 ? pl('b8892a d9a93c')[(x + y) & 1] : null)); I.disc(7.5, 4, 2.3, () => [p[1], g]); I.s(7, 3, [255, 255, 255], 1); },
  heart(I, p, g) { I.art(['.332..322.', '34332322221', '3433332222', '3333322221', '.333322221', '..3332221.', '...33221..', '....321...', '.....1....'], { 1: [p[0], g * 0.4], 2: [p[1], g * 0.7], 3: [p[2], g], 4: [p[3], g] }, 3, 4); },
  sigil(I, p, g) { I.disc(7.5, 7.5, 6, (x, y, d) => [p[d > 0.82 ? 0 : 1], 0]); I.art(['1...1', '11.11', '.1.1.', '..1..', '.1.1.', '11.11', '1...1'], { 1: [p[3], g] }, 5, 4); },
  horn(I, p, g) { for (let i = 0; i <= 20; i++) { const t = i / 20, a = 0.3 + t * 2.1; const w = 2 + Math.round((1 - t) * 3); for (let k = 0; k < w; k++) I.s(4 + Math.cos(a) * (8 - k), 13 - Math.sin(a) * (8 - k) + 1, p[i % 5 === 0 ? 3 : 1 + (k & 1)], i % 5 === 0 ? g : 0); } },
  key(I, p, g) { I.disc(5, 5, 3.6, (x, y, d) => (d > 0.5 ? [p[2], g] : null)); I.line(7, 7, 13, 13, p[1], 2, g * 0.6); I.s(13, 10, p[2], g); I.s(12, 10, p[2], g); I.s(14, 11, p[2], g); I.s(11, 9, p[2], g); },
  crown(I, p, g) { I.art(['3..33..32', '33.33.332', '333333222', '3a33a32a2', '222222221', '111111111'], { 1: p[0], 2: p[1], 3: p[2], a: [p[3], g] }, 3, 5); },
  drop(I, p, g) { I.art(['....3....', '....3....', '...433...', '...433...', '..43332..', '.4433322.', '.4333322.', '.3333221.', '..33221..', '...221...'], { 1: [p[0], g], 2: [p[1], g], 3: [p[2], g], 4: [p[3], g] }, 3, 3); },
  eye(I, p, g) { I.disc(7.5, 7.5, 5.6, (x, y, d) => [d > 0.8 ? p[0] : d > 0.45 ? p[1] : d > 0.2 ? p[3] : [10, 5, 15], d > 0.2 && d < 0.8 ? g : 0]); },
};
const MISC = {
  stick: (I) => dk(I, 3, 12), coal: (I) => DRAW.lump(I, pl('15151a 25252d 383843 5a5a68'), 0), charcoal: (I) => DRAW.lump(I, pl('231c18 342a24 463a32 6a584c'), 0),
  fiber: (I) => { for (let i = 0; i < 5; i++) I.line(3 + i * 2, 13, 5 + i * 1.6, 2 + (i & 1), pl('6a8a3a 86a84c a8c46a')[i % 3]); I.line(3, 9, 12, 9, hex('#c9b26a')); },
  silk: (I) => { I.disc(7.5, 7.5, 5.5, (x, y, d) => pl('c8ccd8 e2e6ee f8faff')[(x * 2 + y) % 3]); I.line(12, 11, 15, 14, hex('#e2e6ee')); }, bone: (I) => { I.line(4, 11, 11, 4, hex('#e8dfc6'), 2); for (const [x, y] of [[2, 11], [3, 13], [4, 13], [12, 2], [13, 3], [13, 4], [2, 12], [12, 3]]) I.s(x, y, hex('#f4eed8')); },
  hide: (I) => I.art(['.22....22.', '2222222222', '.22222222.', '.22333322.', '.22333322.', '.22222222.', '.22222222.', '2222222222', '22.2222.22'], { 2: hex('#8a5a38'), 3: hex('#a8774c') }, 3, 3), fang: (I) => { for (let y = 0; y < 11; y++) { const w = Math.max(1, Math.round(4 - y * 0.36)); for (let x = 0; x < w; x++) I.s(5 + x + y * y * 0.045, 2 + y, y > 8 ? hex('#8ae05a') : hex('#efe6cc'), y > 8 ? 0.8 : 0); } },
  feather: (I) => { for (let i = 0; i < 11; i++) { I.s(3 + i, 13 - i, hex('#c8c0b0')); for (let k = 1; k < 4 - Math.abs(i - 6) * 0.45; k++) { I.s(3 + i + k, 13 - i + k * 0.2, hex('#e8e2d6')); I.s(3 + i - k * 0.2, 13 - i - k, hex('#f8f4ec')); } } },
  wisp_dust: (I) => { for (let i = 0; i < 26; i++) { const a = I.r() * 6.28, d = I.r() * 5.5; I.s(7.5 + Math.cos(a) * d, 9 + Math.sin(a) * d * 0.7, pl('5ae0c8 a0fff0 ffffff')[i % 3], 1); } }, cinder_gland: (I) => DRAW.heart(I, pl('7a1a08 c83c0c ff7a20 ffd070'), 1), slag_plate: (I) => I.art(['.2222222..', '223322221.', '2332222211', '2222332221', '2222222211', '.222222211', '..1111111.'], { 1: hex('#2a2428'), 2: hex('#4a4046'), 3: [hex('#ff7a20'), 0.8] }, 3, 4),
  seeds: (I) => { for (const [x, y] of [[4, 5], [8, 4], [11, 7], [5, 10], [9, 9], [7, 12]]) { I.s(x, y, hex('#d8b860')); I.s(x, y + 1, hex('#a88438')); } }, wheat: (I) => { for (const x of [5, 8, 11]) { I.line(x, 14, x, 5, hex('#c9a83c')); for (let k = 0; k < 4; k++) { I.s(x - 1, 3 + k * 2, hex('#f2dc7a')); I.s(x + 1, 2 + k * 2, hex('#e2c452')); } } },
  berries: (I) => { for (const [x, y] of [[5, 9], [10, 8], [7, 12]]) { I.disc(x, y, 2.2, () => hex('#c8243f')); I.s(x - 1, y - 1, hex('#ff8a9a')); } I.line(6, 7, 9, 3, hex('#4d8a3c')); I.s(10, 3, hex('#6cb653')); I.s(10, 4, hex('#6cb653')); }, raw_meat: (I) => meat(I, pl('a83440 c84a54 e07a80')), cooked_meat: (I) => meat(I, pl('6a3418 8f4d24 b8703a')), ember_roast: (I) => { meat(I, pl('7a2408 b84414 e8782c')); for (const [x, y] of [[6, 5], [9, 7], [7, 9]]) I.s(x, y, hex('#ffd060'), 1); },
  bread: (I) => { I.art(['..222222..', '.23333322.', '2333333321', '2232232221', '2222222211', '.11111111.'], { 1: hex('#8a5424'), 2: hex('#c0813c'), 3: hex('#e0a85c') }, 3, 5); }, redcap_stew: (I) => bowl(I, '#b8402c', '#f0d8c0'), glow_broth: (I) => bowl(I, '#2fb8b8', '#c8fff4', 0.8),
  verdant_offering: (I) => { DRAW.sigil(I, pl('2e5a2a 4d8a3c 86c45a e8ffa0'), 1); }, verdant_heart: (I) => DRAW.heart(I, pl('1f5a24 3a8a34 74d050 e8ffa0'), 1), barrow_sigil: (I) => DRAW.sigil(I, pl('2b3338 48555c 6a7a82 8ff0ff'), 1), jarl_summons: (I) => { DRAW.crown(I, pl('2f4850 4a6e78 7aa8b4 a8ffff'), 1); }, jarl_crown: (I) => DRAW.crown(I, pl('7a5a18 b8892a f0c850 8ff0ff'), 1),
  weaver_eye: (I) => DRAW.eye(I, pl('2a1038 5a2a78 a050d0 f0a0ff'), 1), frost_horn: (I) => DRAW.horn(I, pl('3a6a8a 6aa8cc a8dcf4 ffffff'), 1), frost_heart: (I) => DRAW.heart(I, pl('1f5f9a 3a9ae0 8ad8ff ffffff'), 1), ember_key: (I) => DRAW.key(I, pl('8f2208 d8430f ffa030 ffe28a'), 1), cinder_brand: (I) => DRAW.sigil(I, pl('2a1c1c 4a2f2c 6a4038 ff9a3a'), 1), tyrant_challenge: (I) => DRAW.crown(I, pl('3a1a14 6a2a1c a8401c ffc050'), 1), tyrant_core: (I) => DRAW.heart(I, pl('8f1a04 e84a0c ffa030 fff0b0'), 1),
  dewdrop: (I) => DRAW.drop(I, pl('2a8f6a 4ad0a0 a0ffd8 ffffff'), 0.9), echo_stone: (I) => DRAW.gem(I, pl('3a3f8a 6a70d8 a8b0ff ffffff'), 0.9), recall_rune: (I) => DRAW.sigil(I, pl('2a3a5a 3f5a8a 5a7ab8 a8f0ff'), 1),
  arrow: (I) => { I.line(3, 12, 11, 4, WOOD[2]); for (const [x, y] of [[12, 3], [13, 2], [12, 2], [13, 3], [11, 3], [12, 4]]) I.s(x, y, hex('#c8ccd4')); for (const [x, y] of [[2, 12], [3, 13], [2, 11], [4, 13], [1, 13], [2, 14]]) I.s(x, y, hex('#e8e2d6')); },
  sunstone: (I) => DRAW.gem(I, pl('b85a0c f0901c ffc84a fff4b8'), 0.9), frost_core: (I) => DRAW.gem(I, pl('1f7ac0 4ab4f0 a0e4ff ffffff'), 0.9), ruby: (I) => DRAW.gem(I, pl('6a0818 b01430 f0405a ffb0b8'), 0.6), rune_shard: (I) => DRAW.shard(I, pl('4a1f9a 7d45e0 b48aff f0e0ff'), 0.9),
};
function meat(I, p) { I.disc(8.5, 6.5, 5, (x, y, d) => p[d > 0.75 ? 0 : d > 0.4 ? 1 : 2]); I.line(3, 12, 5, 10, hex('#f0e6d0'), 2); I.s(2, 13, hex('#f8f2e2')); I.s(3, 14, hex('#f8f2e2')); }
function bowl(I, c, d, e = 0) { for (let y = 0; y < 6; y++) for (let x = y >> 1; x < 12 - (y >> 1); x++) I.s(2 + x, 7 + y, WOOD[y < 2 ? 1 : 0]); for (let x = 1; x < 11; x++) { I.s(2 + x, 6, hex(c), e); I.s(2 + x, 7, hex(c), e); } for (const x of [4, 7, 10]) I.s(x, 6, hex(d), e); I.line(5, 3, 5, 4, [220, 220, 220]); I.line(9, 2, 9, 4, [220, 220, 220]); }

const cache = new Map();
export function iconPixels(key) {      // -> array of 256 {c:[r,g,b], e} or null
  if (cache.has(key)) return cache.get(key);
  const it = ITEMS[key], I = new Ic(key); let out;
  if (it.kind === 'block') { const b = BLOCKS[it.block], T = texPx.get(b.texNames[2]); out = Array.from({ length: 256 }, (_, i) => (T.c[i * 4 + 3] < 100 ? null : { c: [T.c[i * 4], T.c[i * 4 + 1], T.c[i * 4 + 2]], e: T.e[i] })); if (b.key === 'torch') out = out.map((v, i) => (i % 16 > 6 && i % 16 < 9 && i > 47 ? v : null)); }
  else {
    const p = pl(it.pal ?? '6b4c2f 8a6641 a98654 c9a878'), g = it.glow ?? 0; while (p.length < 4) p.push(p[p.length - 1]);
    if (MISC[key]) MISC[key](I);
    else if (it.kind === 'tool') DRAW[it.tool](I, p, g); else if (it.kind === 'weapon') DRAW[it.cls](I, p, g); else if (it.kind === 'bow') DRAW.bow(I, p, g); else if (it.kind === 'armor') DRAW[it.slot](I, p, g); else if (it.kind === 'charm') DRAW.ring(I, p, g);
    else if (key.endsWith('_ingot')) DRAW.ingot(I, p, g); else if (key.startsWith('raw_')) DRAW.lump(I, p, g); else { console.warn('no icon for', key); DRAW.gem(I, p, g); }
    I.shade(); out = I.p;
  }
  cache.set(key, out); return out;
}
const urls = new Map();
export function iconURL(key) {
  if (urls.has(key)) return urls.get(key);
  const it = ITEMS[key], c = document.createElement('canvas'); let u;
  const b = it.kind === 'block' ? BLOCKS[it.block] : null;
  if (b && b.shape !== 'cross' && b.key !== 'torch') { // little isometric block
    c.width = c.height = 64; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const face = (n, f) => { const t = document.createElement('canvas'); t.width = t.height = 16; const q = t.getContext('2d'), d = q.createImageData(16, 16), T = texPx.get(n); for (let i = 0; i < 256; i++) { const k = T.e[i] > 0.4 ? 1 : f; d.data[i * 4] = T.c[i * 4] * k; d.data[i * 4 + 1] = T.c[i * 4 + 1] * k; d.data[i * 4 + 2] = T.c[i * 4 + 2] * k; d.data[i * 4 + 3] = T.c[i * 4 + 3]; } q.putImageData(d, 0, 0); return t; };
    const bx = b.box ?? [0, 0, 0, 16, 16, 16], [X0, Y0, Z0, X1, Y1, Z1] = bx, S = 1.75, P = (a, y, z) => [32 + (a - z) * S * 0.98, 18.5 + (a + z) * S * 0.5 + (16 - y) * S - 14 + 0];
    const quad = (img, sx, sy, sw, sh, o, u1, v1) => { x.setTransform((u1[0] - o[0]) / sw, (u1[1] - o[1]) / sw, (v1[0] - o[0]) / sh, (v1[1] - o[1]) / sh, o[0], o[1]); x.drawImage(img, sx, sy, sw, sh, 0, 0, sw + 0.2, sh + 0.2); };
    quad(face(b.texNames[2], 0.72), X0, 16 - Y1, X1 - X0, Y1 - Y0, P(X0, Y1, Z1), P(X1, Y1, Z1), P(X0, Y0, Z1));
    quad(face(b.texNames[2], 0.5), Z0, 16 - Y1, Z1 - Z0, Y1 - Y0, P(X1, Y1, Z1), P(X1, Y1, Z0), P(X1, Y0, Z1));
    quad(face(b.texNames[0], 1.05), X0, Z0, X1 - X0, Z1 - Z0, P(X0, Y1, Z0), P(X1, Y1, Z0), P(X0, Y1, Z1));
  } else {
    c.width = c.height = 16; const x = c.getContext('2d'), d = x.createImageData(16, 16);
    iconPixels(key).forEach((v, i) => { if (v) { d.data.set([...v.c, 255], i * 4); } }); x.putImageData(d, 0, 0);
  }
  u = c.toDataURL(); urls.set(key, u); return u;
}

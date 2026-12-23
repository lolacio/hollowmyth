// Dungeons, arenas, ruins. Each is a pure function of the seed, so any chunk can build its slice.
import { MONUMENTS } from './monuments.js';
import { hash2, rng, lerp } from './noise.js';
import { B, H, SEA, cidx, doorId } from './blocks.js';

// spacing in chunks, r = reach in blocks, clear = no trees within this many blocks
export const STRUCTS = {
  waystone: { name: 'Waystone', dims: [0, 1, 2, 3, 4], spacing: 10, r: 6, clear: 5 },
  camp: { name: 'Gnarl Camp', dims: [0], spacing: 12, r: 12, clear: 11, biomes: [2, 3, 4, 5] },
  tower: { name: 'Ruined Watchtower', dims: [0], spacing: 15, r: 9, clear: 8, biomes: [2, 3, 4, 5, 6, 7, 10] },
  barrow: { name: 'Barrow Crypt', dims: [0], spacing: 17, r: 92, clear: 8, biomes: [2, 3, 4, 5, 6, 7, 10] },
  grove: { name: 'Heartgrove', dims: [0], spacing: 34, r: 24, clear: 19, biomes: [3, 4, 5, 2] },
  weaver: { name: "Weaver's Hollow", dims: [0], spacing: 28, r: 44, clear: 5, biomes: [2, 3, 4, 5, 6, 10] },
  frostring: { name: 'Rimegrim’s Ring', dims: [0], spacing: 40, r: 26, clear: 20, biomes: [7, 9] },
  gate: { name: 'Ancient Realm Gate', dims: [0], spacing: 36, r: 10, clear: 9, biomes: [2, 3, 4, 5, 6, 10, 7] },
  bastion: { name: 'Cinder Bastion', dims: [1], spacing: 15, r: 92, clear: 8, biomes: [11, 12, 13] },
  // ---- 0.2. The order matters: each type's place in this list is part of where it stands, so only ever add to the end.
  village: { name: 'Hearthhold Village', dims: [0], spacing: 22, r: 34, clear: 26, biomes: [2, 3, 4, 5], rough: 14 },
  labyrinth: { name: 'The Labyrinth', dims: [0], spacing: 38, r: 68, clear: 8, biomes: [2, 4, 5, 6, 10], deep: 1 },
  suntomb: { name: 'Sun Tomb', dims: [0], spacing: 16, r: 92, clear: 8, biomes: [6], deep: 1 },
  hydramire: { name: 'The Hydra Mire', dims: [0], spacing: 20, r: 28, clear: 22, biomes: [8] },
  roost: { name: 'Wyrm Roost', dims: [0], spacing: 22, r: 28, clear: 22, biomes: [9] },
  skygate: { name: 'Storm Gate', dims: [0], spacing: 34, r: 12, clear: 10, biomes: [2, 3, 4, 5, 6, 7, 9, 10] },
  spire: { name: 'Hanging Citadel', dims: [2], spacing: 15, r: 92, clear: 8, biomes: [15, 16, 17], deep: 1 },
  eyrie: { name: 'Griffon Eyrie', dims: [2], spacing: 20, r: 28, clear: 20, biomes: [15, 16, 17] },
  voidgate: { name: 'Umbral Gate', dims: [2], spacing: 22, r: 12, clear: 10, biomes: [15, 16, 17] },
  ossuary: { name: 'Eclipse Ossuary', dims: [3], spacing: 16, r: 92, clear: 8, biomes: [19, 20, 21, 22], deep: 1 },
  titancourt: { name: "The Colossus' Court", dims: [3], spacing: 24, r: 30, clear: 24, biomes: [19, 21, 22] },
  trial: { name: 'Trial Ring', dims: [0, 1, 2, 3, 4], spacing: 27, r: 22, clear: 17 },
  // ---- 1.0
  crowmoor: { name: 'The Crow Gibbet', dims: [0], spacing: 30, r: 27, clear: 20, biomes: [3, 5, 7, 8, 2] },
  sunken: { name: 'Sunken Temple', dims: [0], spacing: 20, r: 92, clear: 17, rough: 10, biomes: [1, 2, 4, 8, 10], deep: 1 },
  fort: { name: 'Raider Fort', dims: [0], spacing: 19, r: 21, clear: 18, biomes: [2, 3, 4, 5, 6, 7], rough: 13 },
  hexring: { name: 'Witches’ Hollow', dims: [0], spacing: 23, r: 16, clear: 13, biomes: [3, 5, 8, 10] },
  firstforge: { name: 'The First Forge', dims: [1], spacing: 21, r: 92, clear: 17, rough: 10, biomes: [11, 12, 13], deep: 1 },
  clockspire: { name: 'The Stopped Observatory', dims: [2], spacing: 20, r: 92, clear: 16, rough: 9, biomes: [15, 16, 17], deep: 1 },
  skywreck: { name: 'Skyship Wreck', dims: [2], spacing: 17, r: 24, clear: 13, biomes: [15, 16, 17] },
  mythgate: { name: 'The First Gate', dims: [3], spacing: 22, r: 12, clear: 10, biomes: [19, 20, 21, 22] },
  library: { name: 'The Blank Library', dims: [4], spacing: 15, r: 92, clear: 17, rough: 10, biomes: [23, 25, 26, 27], deep: 1 },
  dreamvault: { name: 'The Dreaming Vault', dims: [4], spacing: 18, r: 92, clear: 18, rough: 10, biomes: [23, 25, 26, 27], deep: 1 },
  starcourt: { name: 'Court of Last Stars', dims: [4], spacing: 17, r: 22, clear: 17, biomes: [23, 25, 26, 27] },
  mythhall: { name: 'Hall of Lost Heroes', dims: [4], spacing: 19, r: 26, clear: 18, biomes: [23, 25, 26, 27] },
  firstpage: { name: 'The First Page', dims: [4], spacing: 25, r: 36, clear: 29, biomes: [23, 25, 26, 27], rough: 12 },
};
const OLD = 9, OLD2 = 21; // how many types existed before 0.2, and before 1.0
const KEYS = Object.keys(STRUCTS);

export class Structures {
  constructor(gen) { this.gen = gen; this.sites = new Map(); this.built = new Map(); this.near = new Map(); }
  // the one possible site for a structure type in a region, or null
  site(type, rx, rz) {
    const k = type + rx + ',' + rz;
    if (this.sites.has(k)) return this.sites.get(k);
    const T = STRUCTS[type], g = this.gen, sp = T.spacing * 16;
    let res = null;
    if (T.dims.includes(g.dim)) {
      const r = rng(hash2(rx, rz, g.seed + KEYS.indexOf(type) * 7919 + g.dim * 31));
      for (let i = 0; i < 14 && !res; i++) {
        const x = Math.floor((rx + 0.12 + r() * 0.76) * sp), z = Math.floor((rz + 0.12 + r() * 0.76) * sp);
        const [h, b] = g.raw(x, z);
        if (h < g.minY || h > 128) continue;
        if (T.biomes && !T.biomes.includes(b)) continue;
        let rough = 0; const w = T.rough ?? 7; for (const [a, c] of [[w, 0], [-w, 0], [0, w], [0, -w]]) rough = Math.max(rough, Math.abs(g.raw(x + a, z + c)[0] - h));
        if (rough > (i < 9 ? 4 : 8) || this.crowded(type, T, x, z)) continue;
        res = { type, x, z, y: h, seed: hash2(x, z, g.seed + 5), key: `${type}@${x},${z}` };
      }
    }
    this.sites.set(k, res);
    return res;
  }
  // newer structures keep clear of older ones, and of land already built on when an older world was updated
  crowded(type, T, x, z) {
    const ix = KEYS.indexOf(type), g = this.gen; if (ix < OLD) return false;
    const hit = (k) => g.avoid.has(k) || (ix >= OLD2 && g.avoid2.has(k)); if ((g.dim < 2 && g.avoid.size) || (ix >= OLD2 && g.avoid2.size)) { const q = Math.ceil((T.r + 40) / 64); for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) if (hit(g.dim + '|' + ((x >> 6) + a) + ',' + ((z >> 6) + b))) return true; }
    for (let i = 0; i < ix; i++) { const k = KEYS[i], O = STRUCTS[k]; if (!O.dims.includes(g.dim)) continue; const deep = T.deep && (O.deep || k === 'barrow' || k === 'bastion' || k === 'weaver'); if (this.around(x, z, deep ? T.r * 0.7 + O.r * 0.7 : T.clear + O.clear + 6, k).length) return true; }
    return false;
  }
  around(x, z, reach, type) {
    const sp = STRUCTS[type].spacing * 16, out = [];
    for (let a = Math.floor((x - reach) / sp); a <= Math.floor((x + reach) / sp); a++)
      for (let b = Math.floor((z - reach) / sp); b <= Math.floor((z + reach) / sp); b++) {
        const s = this.site(type, a, b);
        if (s && Math.abs(s.x - x) <= reach && Math.abs(s.z - z) <= reach) out.push(s);
      }
    return out;
  }
  nearest(type, x, z, skip = null) {
    const sp = STRUCTS[type].spacing * 16; let best = null, bd = Infinity;
    const rx = Math.floor(x / sp), rz = Math.floor(z / sp);
    for (let q = 0; q <= 5; q++) {
      for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== q) continue;
        const s = this.site(type, rx + a, rz + b);
        if (!s || (skip && skip(s))) continue;
        const d = (s.x - x) ** 2 + (s.z - z) ** 2;
        if (d < bd) { bd = d; best = s; }
      }
      if (best && bd < (q * sp) ** 2) break;
    }
    return best;
  }
  blocked(x, z) {
    const k = (x >> 4) + ',' + (z >> 4); let l = this.near.get(k);
    if (!l) {
      l = [];
      for (const t of KEYS) if (STRUCTS[t].dims.includes(this.gen.dim)) l.push(...this.around((x >> 4) * 16 + 8, (z >> 4) * 16 + 8, 32, t));
      if (this.near.size > 2000) this.near.clear();
      this.near.set(k, l);
    }
    for (const s of l) { const c = STRUCTS[s.type].clear + 3; if ((s.x - x) ** 2 + (s.z - z) ** 2 < c * c) return true; }
    return false;
  }
  // build a site into per-chunk op lists, cached
  build(s) {
    let c = this.built.get(s.key);
    if (c) return c;
    c = { chunks: new Map(), specials: new Map() };
    const slot = (m, x, z) => { const k = (x >> 4) + ',' + (z >> 4); let a = m.get(k); if (!a) m.set(k, (a = [])); return a; };
    const g = this.gen, T = {
      g, s, r: rng(s.seed),
      set: (x, y, z, id) => { if (y > 0 && y < H) slot(c.chunks, x, z).push(cidx(x & 15, y, z & 15), id); },
      fill: (x0, y0, z0, x1, y1, z1, id) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) T.set(x, y, z, typeof id === 'function' ? id(x, y, z) : id); },
      spec: (k, x, y, z, d = {}) => slot(c.specials, x, z).push({ k, x, y, z, site: s.key, ...d }),
      // level a disc of ground: clear above, fill below
      plate: (cx, cz, y, R, top, under) => {
        for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
          if (x * x + z * z > R * R + 1) continue;
          T.fill(cx + x, y + 1, cz + z, cx + x, y + 9, cz + z, 0);
          T.set(cx + x, y, cz + z, typeof top === 'function' ? top(x, z) : top);
          const d = Math.max(1, y - g.height(cx + x, cz + z) + 1);
          for (let i = 1; i <= Math.min(d, 14); i++) T.set(cx + x, y - i, cz + z, under);
        }
      },
    };
    BUILD[s.type](T, s);
    if (this.built.size > 24) this.built.delete(this.built.keys().next().value);
    this.built.set(s.key, c);
    return c;
  }
  apply(cx, cz, out) {
    const specials = [], key = cx + ',' + cz;
    for (const t of KEYS) {
      const T = STRUCTS[t]; if (!T.dims.includes(this.gen.dim)) continue;
      for (const s of this.around(cx * 16 + 8, cz * 16 + 8, T.r + 8, t)) {
        const b = this.build(s), ops = b.chunks.get(key);
        if (ops) for (let i = 0; i < ops.length; i += 2) out[ops[i]] = ops[i + 1];
        const sp = b.specials.get(key); if (sp) specials.push(...sp);
      }
    }
    return specials;
  }
}

const brick = (r) => () => { const v = r(); return v < 0.62 ? B.stone_brick : v < 0.82 ? B.mossy_brick : v < 0.95 ? B.cracked_brick : B.cobble; };

const BUILD = {
  waystone({ g, r, set, plate, spec }, s) {
    const { x, y, z } = s, br = brick(r);
    plate(x, z, y, 3, (a, b) => (Math.abs(a) + Math.abs(b) < 2 ? B.rune_brick : g.dim ? [0, B.basalt, B.marble_tile, B.void_tile, B.myth_tile][g.dim] : br()), [B.stone, B.basalt, B.skystone, B.voidstone, B.blankstone][g.dim]);
    set(x, y + 1, z, B.waystone); spec('waystone', x, y + 1, z);
    for (const [a, b] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) { const n = r.int(1, 3); for (let i = 1; i <= n; i++) set(x + a, y + i, z + b, B.pillar); if (n > 1) set(x + a, y + n + 1, z + b, B.lantern); }
  },
  camp({ g, r, set, fill, spec }, s) {
    const { x, z } = s, G = (a, b) => g.height(a, b);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + r() * 0.5, X = Math.round(x + Math.cos(a) * 7), Z = Math.round(z + Math.sin(a) * 7), y = G(X, Z);
      fill(X - 2, y + 1, Z - 2, X + 2, y + 4, Z + 2, 0);
      for (let k = -2; k <= 2; k++) { set(X - 2, y + 1, Z + k, B.thatch); set(X + 2, y + 1, Z + k, B.thatch); set(X - 1, y + 2, Z + k, B.thatch); set(X + 1, y + 2, Z + k, B.thatch); set(X, y + 3, Z + k, B.oak_log); }
      fill(X - 2, y, Z - 2, X + 2, y, Z + 2, B.oak_planks);
      if (i === 0) { set(X, y + 1, Z - 1, B.loot_chest); spec('loot', X, y + 1, Z - 1, { table: 'camp' }); }
    }
    const y = G(x, z); set(x, y + 1, z, B.spawner); spec('spawner', x, y + 1, z, { mobs: ['gnarl', 'gnarl', 'gnarl_shaman'], max: 3, total: 7 });
    for (const [a, b] of [[4, 4], [-4, 3], [3, -5]]) { const h = G(x + a, z + b); set(x + a, h + 1, z + b, B.oak_log); set(x + a, h + 2, z + b, B.torch); }
  },
  tower({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s, br = brick(r), top = 15 + r.int(0, 5), R = 5;
    plate(x, z, y, 6, () => br(), B.cobble);
    for (let j = 1; j <= top; j++) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
      const d = Math.sqrt(a * a + b * b);
      if (d > R + 0.3) continue;
      const wall = d > R - 0.8, broken = j > top - 4 && r() < (j - top + 5) * 0.2;
      let id = 0;
      if (wall && !broken) id = j % 5 === 3 && (a === 0 || b === 0) ? 0 : br();
      if (j <= 3 && b === -R && Math.abs(a) < 2) id = 0;
      if (b === -R + 1 && j <= 3 && Math.abs(a) < 2) id = 0;
      set(x + a, y + j, z + b, id);
    }
    // stair of slabs hugging the wall, 28 half steps
    const n = (top - 5) * 2; let last = null;
    for (let i = 0; i < n; i++) {
      const a = i * 0.262 + 0.4, X = Math.round(Math.cos(a) * 3.4), Z = Math.round(Math.sin(a) * 3.4), j = 1 + (i >> 1), id = i & 1 ? B.cobble : B.stone_slab;
      for (const f of [1, 0.72]) { const p = [x + Math.round(X * f), y + j, z + Math.round(Z * f)]; fill(p[0], p[1] + 1, p[2], p[0], p[1] + 3, p[2], 0); set(...p, id); }
      last = [X, j, Z];
    }
    const fy = y + (n >> 1);
    for (let a = -R + 1; a < R; a++) for (let b = -R + 1; b < R; b++) if (a * a + b * b < 17 && (a * last[0] + b * last[2] < 3)) set(x + a, fy, z + b, B.oak_planks);
    const cx = x - Math.sign(last[0]) * 2, cz = z - Math.sign(last[2]) * 2;
    set(cx, fy + 1, cz, B.loot_chest); spec('loot', cx, fy + 1, cz, { table: 'tower' });
    set(x, fy + 1, z, B.lantern);
    set(x + 1, y + 1, z + 1, B.spawner); spec('spawner', x + 1, y + 1, z + 1, { mobs: ['draugr', 'bone_archer'], max: 3, total: 6 });
  },
  grove({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s;
    plate(x, z, y, 17, (a, b) => { const d = Math.hypot(a, b); return d < 3 ? B.mossy_brick : Math.abs(d - 9) < 0.7 ? B.mossy_brick : r() < 0.1 ? B.glim_grass : B.grass; }, B.dirt);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283, X = Math.round(x + Math.cos(a) * 15), Z = Math.round(z + Math.sin(a) * 15), h = 3 + r.int(0, 3);
      fill(X, y + 1, Z, X + 1, y + h, Z + 1, () => (r() < 0.6 ? B.mossy_brick : B.stone));
      set(X, y + h + 1, Z, i % 3 === 0 ? B.lantern : B.oak_leaves);
      if (i % 2) for (let q = 0; q < 5; q++) { const f = 15 - q * 0.9; set(Math.round(x + Math.cos(a + q * 0.07) * f), y + (q < 3 ? 1 : 0), Math.round(z + Math.sin(a + q * 0.07) * f), B.oak_log); }
    }
    for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = 4 + r() * 9; set(Math.round(x + Math.cos(a) * d), y + 1, Math.round(z + Math.sin(a) * d), r.pick([B.fern, B.glowcap, B.bluebell, B.tall_grass])); }
    set(x, y + 1, z, B.altar); spec('altar', x, y + 1, z, { boss: 'eldhorn', arena: 17 });
  },
  frostring({ r, set, fill, plate, spec }, s) {
    const { x, y, z } = s;
    plate(x, z, y, 19, (a, b) => { const d = Math.hypot(a, b); return d < 3 ? B.rune_brick : Math.abs(d - 11) < 1.2 ? B.ice : B.snow; }, B.stone);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.283, h = 4 + r.int(0, 7), X = Math.round(x + Math.cos(a) * 17), Z = Math.round(z + Math.sin(a) * 17);
      for (let j = 0; j <= h; j++) { const w = j < h * 0.4 ? 1 : 0; fill(X - w, y + j, Z - w, X + (j < h * 0.75 ? 1 : 0), y + j, Z + w, () => (r() < 0.75 ? B.ice : B.snow)); }
    }
    for (const [a, b] of [[8, 8], [-8, 8], [8, -8], [-8, -8]]) { set(x + a, y + 1, z + b, B.pillar); set(x + a, y + 2, z + b, B.pillar); set(x + a, y + 3, z + b, B.lantern); }
    set(x, y + 1, z, B.altar); spec('altar', x, y + 1, z, { boss: 'rimegrim', arena: 19 });
  },
  weaver({ g, r, set, fill, spec }, s) {
    const { x, z } = s, y = 28, ball = (X, Y, Z, R, id = 0) => { const q = Math.ceil(R); for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) for (let c = -q; c <= q; c++) if (a * a + b * b + c * c < R * R) set(Math.round(X) + a, Math.round(Y) + b, Math.round(Z) + c, id); };
    // sloping tunnel spiralling down from the surface
    const n = Math.max(20, (s.y - y) * 2), end = [x + 14, y + 2, z];
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * 9, R = 14; ball(x + Math.cos(a) * lerp(3, R, t), lerp(s.y + 2, end[1], t), z + Math.sin(a) * lerp(3, R, t), i < 6 ? 2.6 : 2.3); }
    ball(x + Math.cos(9) * 14, y + 2, z + Math.sin(9) * 14, 4);
    for (let a = -16; a <= 16; a++) for (let c = -16; c <= 16; c++) for (let b = 0; b <= 11; b++) if ((a * a + c * c) / 256 + (b * b) / 121 < 1) set(x + a, y + b, z + c, 0);
    for (let a = -17; a <= 17; a++) for (let c = -17; c <= 17; c++) if (a * a + c * c < 289) set(x + a, y - 1, z + c, r() < 0.2 ? B.bone_block : r() < 0.3 ? B.gravel : B.deepstone);
    for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = 9 + r() * 6; set(Math.round(x + Math.cos(a) * d), y + r.int(0, 4), Math.round(z + Math.sin(a) * d), B.web); }
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 5 + r() * 9; set(Math.round(x + Math.cos(a) * d), y, Math.round(z + Math.sin(a) * d), r() < 0.5 ? B.glowcap : B.crystal); }
    spec('boss', x, y, z, { mob: 'matriarch', range: 13, arena: 18 });
    set(x - 12, y, z - 4, B.loot_chest); spec('loot', x - 12, y, z - 4, { table: 'weaver' });
    for (let i = 0; i < 5; i++) set(x + r.int(-3, 3), s.y + 1, z + r.int(-3, 3), B.web);
  },
  gate({ r, set, fill, plate, spec }, s) {
    const { x, y, z } = s, br = brick(r);
    plate(x, z, y, 7, (a, b) => (Math.abs(a) < 4 && Math.abs(b) < 2 ? B.rune_brick : br()), B.stone);
    for (let a = -3; a <= 3; a++) for (let j = 1; j <= 8; j++) { const edge = Math.abs(a) === 3 || j === 8 || j === 1; if (edge) { set(x + a, y + j, z, B.gate_frame); if (Math.abs(a) === 3) for (const k of [-1, 1]) set(x + a, y + j, z + k, j < 6 ? B.pillar : j === 6 ? B.lantern : 0); } }
    for (const [a, b] of [[6, 3], [-6, 3], [6, -3], [-6, -3]]) { const n = r.int(2, 5); for (let j = 1; j <= n; j++) set(x + a, y + j, z + b, B.pillar); }
    spec('gate', x, y + 2, z, {});
  },
  skygate(T, s) { realmGate(T, s, 'sky', B.sky_frame, B.marble_pillar, B.lamp_blue, B.marble_tile, B.marble_brick, B.stone); },
  voidgate(T, s) { realmGate(T, s, 'void', B.void_frame, B.old_bone, B.lamp_purple, B.void_tile, B.void_brick, B.skystone); },
  trial({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s, M = [[B.cobble, B.stone_brick, B.stone], [B.forge_tile, B.forge_brick, B.basalt], [B.marble_tile, B.marble_brick, B.skystone], [B.void_tile, B.void_brick, B.voidstone], [B.myth_tile, B.myth_brick, B.blankstone]][g.dim];
    plate(x, z, y, 15, (a, b) => { const d = Math.hypot(a, b); return d < 2.5 || Math.abs(d - 12) < 0.7 ? M[1] : M[0]; }, M[2]);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, X = Math.round(x + Math.cos(a) * 14), Z = Math.round(z + Math.sin(a) * 14), h = i % 4 === 2 ? 0 : 2 + r.int(0, 3); fill(X, y + 1, Z, X, y + h, Z, M[1]); if (h) set(X, y + h + 1, Z, i % 2 ? B.lamp_orange : M[1]); }
    set(x, y + 1, z, B.trial_stone); spec('trial', x, y + 1, z, { arena: 14 });
  },
  village({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s;
    plate(x, z, y, 8, (a, b) => (r() < 0.7 ? B.cobble : B.stone_brick), B.dirt);
    // well
    fill(x - 1, y + 1, z - 1, x + 1, y + 1, z + 1, B.stone_brick); fill(x, y - 2, z, x, y + 1, z, B.water); set(x, y - 3, z, B.stone);
    for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) fill(x + a, y + 2, z + b, x + a, y + 3, z + b, B.oak_log); fill(x - 1, y + 4, z - 1, x + 1, y + 4, z + 1, B.roof_tile); set(x, y + 3, z, B.lantern);
    set(x + 5, y + 1, z - 5, B.board); set(x + 5, y + 2, z - 5, B.lantern); spec('board', x + 5, y + 1, z - 5);
    const roles = ['smith', 'alchemist', 'hunter', 'scholar', 'farmer', 'mason'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + 0.35, X = Math.round(x + Math.cos(a) * 18), Z = Math.round(z + Math.sin(a) * 18), Y = Math.max(SEA + 1, Math.min(y + 4, Math.max(y - 4, g.height(X, Z))));
      house({ g, r, set, fill }, X, Y, Z, Math.abs(Math.cos(a)) > 0.7 ? (Math.cos(a) > 0 ? 3 : 1) : Math.sin(a) > 0 ? 0 : 2, i);
      spec('folk', X, Y + 1, Z, { role: roles[i] });
      // path to the square
      for (let q = 7; q < 14; q++) for (const w of [0, 1]) { const px = Math.round(x + Math.cos(a) * q) + w, pz = Math.round(z + Math.sin(a) * q), h = g.height(px, pz); if (h > SEA) set(px, h, pz, r() < 0.7 ? B.gravel : B.cobble); }
    }
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 1.1, X = Math.round(x + Math.cos(a) * 9.5), Z = Math.round(z + Math.sin(a) * 9.5), h = g.height(X, Z); fill(X, h + 1, Z, X, h + 3, Z, B.oak_log); set(X, h + 4, Z, B.lamp_orange); }
  },
  hydramire({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s;
    plate(x, z, y, 20, (a, b) => { const d = Math.hypot(a, b); return d < 3 ? B.mossy_brick : d > 13 && d < 18 ? B.water : r() < 0.12 ? B.mossy_brick : B.mud; }, B.mud);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, X = Math.round(x + Math.cos(a) * 19), Z = Math.round(z + Math.sin(a) * 19), h = 4 + r.int(0, 5); for (let j = 0; j <= h; j++) { const f = j / h; set(Math.round(X - Math.cos(a) * f * f * 5), y + j, Math.round(Z - Math.sin(a) * f * f * 5), B.old_bone); } set(X, y + 1, Z + 1, B.reeds); }
    for (let i = 0; i < 30; i++) { const a = r() * 6.28, d = 5 + r() * 7; set(Math.round(x + Math.cos(a) * d), y + 1, Math.round(z + Math.sin(a) * d), r.pick([B.reeds, B.glowcap, B.redcap])); }
    set(x, y + 1, z, B.altar); spec('altar', x, y + 1, z, { boss: 'lernath', arena: 19 });
  },
  roost({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s;
    plate(x, z, y, 21, (a, b) => { const d = Math.hypot(a, b); return d < 3 ? B.rune_brick : r() < 0.12 ? B.bone_block : r() < 0.3 ? B.basalt : B.stone; }, B.stone);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283, h = 5 + r.int(0, 9); for (let j = 0; j <= h; j++) { const w = Math.round((1 - j / h) * 1.6), X = Math.round(x + Math.cos(a) * (21 - j * 0.35)), Z = Math.round(z + Math.sin(a) * (21 - j * 0.35)); fill(X - w, y + j, Z - w, X + w, y + j, Z + w, () => (r() < 0.8 ? B.basalt : B.stone)); } }
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 12 + r() * 4; set(Math.round(x + Math.cos(a) * d), y + 1, Math.round(z + Math.sin(a) * d), r() < 0.2 ? B.gilded_marble : r() < 0.6 ? B.bone_block : B.crystal); }
    for (const q of [-1, 1]) { set(x + q * 15, y + 1, z, B.loot_chest); spec('loot', x + q * 15, y + 1, z, { table: 'roost' }); }
    set(x, y + 1, z, B.altar); spec('altar', x, y + 1, z, { boss: 'vhalgrym', arena: 21 });
  },
  eyrie({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s;
    plate(x, z, y, 18, (a, b) => { const d = Math.hypot(a, b); return d < 3 ? B.gilded_marble : Math.abs(d - 10) < 0.8 ? B.marble_brick : B.marble_tile; }, B.skystone);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, X = Math.round(x + Math.cos(a) * 16), Z = Math.round(z + Math.sin(a) * 16), h = i % 3 === 1 ? r.int(2, 4) : 8; fill(X, y + 1, Z, X, y + h, Z, B.marble_pillar); if (h === 8) { fill(X - 1, y + 9, Z - 1, X + 1, y + 9, Z + 1, B.marble); set(X, y + 10, Z, B.lamp_yellow); } }
    for (let i = 0; i < 20; i++) { const a = r() * 6.28, d = 12 + r() * 3; set(Math.round(x + Math.cos(a) * d), y + 1, Math.round(z + Math.sin(a) * d), r() < 0.5 ? B.hay : B.gold_tuft); }
    set(x, y + 1, z, B.altar); spec('altar', x, y + 1, z, { boss: 'aurelion', arena: 18 });
  },
  titancourt({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s;
    plate(x, z, y, 23, (a, b) => { const d = Math.hypot(a, b); return d < 3 ? B.void_glow : Math.abs(d - 14) < 0.8 ? B.void_brick : r() < 0.1 ? B.bone_block : B.pale_dust; }, B.voidstone);
    for (let i = 0; i < 8; i++) for (const m of [-1, 1]) for (let q = 0; q <= 24; q++) { const u = (q / 24) * 1.45, r2 = Math.cos(u) * 21, Y = y + Math.sin(u) * 19, Z = z - 18 + i * 5; if (Math.hypot(r2, Z - z) < 12 && Y < y + 6) continue; set(Math.round(x + m * r2), Math.round(Y), Z, B.old_bone); if (q < 14) set(Math.round(x + m * r2), Math.round(Y), Z + 1, B.old_bone); }
    for (const [a, b] of [[9, 9], [-9, 9], [9, -9], [-9, -9]]) { fill(x + a, y + 1, z + b, x + a, y + 3, z + b, B.void_brick); set(x + a, y + 4, z + b, B.lamp_purple); }
    set(x, y + 1, z, B.altar); spec('altar', x, y + 1, z, { boss: 'ymirgan', arena: 22 });
  },
  labyrinth(T, s) {
    const { r, set, fill, spec } = T, { x, z } = s, y0 = Math.max(14, s.y - 22), N = 13, C = 4, cz = z + 34, ox = x - 26, oz = cz - 26, wall = () => (r() < 0.03 ? B.lamp_orange : B.maze_brick);
    const P = { wall: B.maze_brick, floor: B.maze_tile, slab: B.crypt_slab, accent: B.lantern, hut: B.stone_brick };
    fill(ox - 1, y0 - 1, oz - 1, ox + N * C + 1, y0 + 5, oz + N * C + 1, (X, Y) => (Y === y0 - 1 ? B.maze_tile : wall()));
    const open = (a, b) => fill(ox + a * C + 1, y0, oz + b * C + 1, ox + a * C + 3, y0 + 3, oz + b * C + 3, 0), seen = new Set(), mid = (a, b) => a > 3 && a < 9 && b > 3 && b < 9;
    for (let a = 4; a < 9; a++) for (let b = 4; b < 9; b++) seen.add(a + ',' + b);
    const st = [[6, 0]]; seen.add('6,0'); open(6, 0); const ends = [];
    while (st.length) {
      const [a, b] = st[st.length - 1], n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([i, k]) => a + i >= 0 && b + k >= 0 && a + i < N && b + k < N && !seen.has(a + i + ',' + (b + k)));
      if (!n.length) { if (st.fresh) ends.push([a, b]); st.fresh = 0; st.pop(); continue; }
      const [i, k] = r.pick(n); st.fresh = 1; seen.add(a + i + ',' + (b + k)); st.push([a + i, b + k]); open(a + i, b + k);
      const X = ox + a * C + 2, Z = oz + b * C + 2; fill(X + Math.min(0, i * 2) - (k ? 1 : 0), y0, Z + Math.min(0, k * 2) - (i ? 1 : 0), X + Math.max(0, i * 2) + (k ? 1 : 0), y0 + 3, Z + Math.max(0, k * 2) + (i ? 1 : 0), 0);
    }
    // the bull's court, open on three sides away from the way in
    fill(ox + 17, y0, oz + 17, ox + 35, y0 + 3, oz + 35, 0); fill(ox + 18, y0 + 4, oz + 18, ox + 34, y0 + 9, oz + 34, 0);
    fill(ox + 17, y0 + 4, oz + 17, ox + 35, y0 + 10, oz + 35, (X, Y, Z) => (Y === y0 + 10 || X === ox + 17 || X === ox + 35 || Z === oz + 17 || Z === oz + 35 ? wall() : 0));
    fill(ox + 25, y0, oz + 34, ox + 27, y0 + 3, oz + 37, 0); fill(ox + 15, y0, oz + 25, ox + 18, y0 + 3, oz + 27, 0); fill(ox + 34, y0, oz + 25, ox + 37, y0 + 3, oz + 27, 0);
    for (const [a, b] of [[20, 20], [32, 20], [20, 32], [32, 32]]) { fill(ox + a, y0, oz + b, ox + a, y0 + 9, oz + b, B.pillar); set(ox + a, y0 + 3, oz + b, B.lamp_orange); }
    fill(ox + 24, y0 - 1, oz + 24, ox + 28, y0 - 1, oz + 28, B.rune_brick); spec('boss', ox + 26, y0, oz + 26, { mob: 'asterax', range: 9, arena: 11 });
    for (const q of [-2, 2]) { set(ox + 26 + q, y0, oz + 19, B.loot_chest); spec('loot', ox + 26 + q, y0, oz + 19, { table: 'labyrinth_end' }); }
    ends.forEach(([a, b], i) => { if (mid(a, b)) return; const X = ox + a * C + 2, Z = oz + b * C + 2; if (i % 5 < 2) { set(X, y0, Z, B.loot_chest); spec('loot', X, y0, Z, { table: 'labyrinth' }); } else if (i % 5 < 4) { set(X, y0, Z, B.spawner); spec('spawner', X, y0, Z, { mobs: r.pick([['draugr', 'draugr', 'scuttler'], ['weaver', 'scuttler'], ['draugr', 'bone_archer'], ['maze_hound', 'maze_hound']]), max: 2, total: 4, deep: 1 }); } else set(X, y0, Z, B.bone_block); });
    for (let i = 0; i < 40; i++) { const a = r.int(0, 12), b = r.int(0, 12); if (!mid(a, b)) set(ox + a * C + r.int(1, 3), y0 + (r() < 0.6 ? 3 : 0), oz + b * C + r.int(1, 3), r() < 0.7 ? B.web : B.bone_block); }
    fill(x - 3, y0 - 1, z - 3, x + 3, y0 + 5, z + 3, P.wall); fill(x - 2, y0, z - 2, x + 2, y0 + 4, z + 2, 0); fill(x - 2, y0 - 1, z - 2, x + 2, y0 - 1, z + 2, P.floor);
    stair(T, s, P, y0, y0 + 5); fill(x - 2, y0 - 1, z + 3, x + 2, y0 + 4, oz + 1, (X, Y) => (Y === y0 - 1 ? P.floor : Math.abs(X - x) === 2 || Y === y0 + 4 ? P.wall : 0));
  },
  mythgate(T, s) { realmGate(T, s, 'myth', B.myth_frame, B.myth_pillar, B.lamp_yellow, B.myth_tile, B.myth_brick, B.voidstone); },
  sunken(T, s) { dungeon(T, s, { wall: B.tide_brick, floor: B.tide_tile, slab: B.tide_slab, accent: B.tide_glow, light: B.lamp_teal, junk: B.barrel, decor: B.coral, hazard: B.water, depth: 28, rooms: 12, tables: 'sunken', mobs: [['draugr', 'draugr', 'bone_archer'], ['mirelurk', 'draugr'], ['cave_bat', 'cave_bat', 'cave_bat'], ['crystalback'], ['gargoyle', 'draugr']], elite: 'tide_captain', boss: 'thalassor', hut: B.tide_brick, hut2: B.mossy_brick }); },
  firstforge(T, s) { dungeon(T, s, { wall: B.basalt, floor: B.forge_tile, slab: B.forge_slab, accent: B.forge_glow, light: B.lamp_orange, junk: B.anvil, decor: B.ember_shoot, hazard: B.lava, depth: 24, rooms: 13, tables: 'firstforge', mobs: [['fire_elemental', 'fire_elemental'], ['furnace_knight'], ['charred', 'charred', 'ash_wraith'], ['magma_crab', 'lava_slug'], ['chain_devil', 'charred']], elite: 'forge_keeper', boss: 'pyrrhaxis', hut: B.forge_brick, hut2: B.basalt }); },
  clockspire(T, s) { dungeon(T, s, { wall: B.clock_brick, floor: B.clock_tile, slab: B.clock_slab, accent: B.clock_glow, light: B.lamp_yellow, junk: B.bookshelf, decor: B.sky_crystal, hazard: B.water, depth: 24, rooms: 14, tables: 'clockspire', pillar: B.marble_pillar, mobs: [['clockwork_soldier', 'clockwork_soldier'], ['clockwork_hound', 'clockwork_hound', 'volt_orb'], ['rune_sentry', 'clockwork_soldier'], ['volt_orb', 'volt_orb', 'volt_orb']], elite: 'star_knight', boss: 'orrery', hut: B.clock_brick, hut2: B.marble_brick }); },
  library(T, s) { dungeon(T, s, { wall: B.ink_brick, floor: B.ink_tile, slab: B.ink_slab, accent: B.ink_glow, light: B.lamp_white, junk: B.bookshelf, decor: B.bookshelf, hazard: B.water, depth: 26, rooms: 16, tables: 'library', pillar: B.myth_pillar, mobs: [['page_swarm', 'page_swarm'], ['ink_knight', 'ink_blot'], ['ink_blot', 'ink_blot', 'ink_blot'], ['ink_knight', 'page_swarm']], elite: 'inkbound', boss: 'seraphel', hut: B.myth_brick, hut2: B.ink_brick }); },
  dreamvault(T, s) { dungeon(T, s, { wall: B.rib_brick, floor: B.void_tile, slab: B.void_slab, accent: B.geode, light: B.lamp_purple, junk: B.geode, decor: B.star_crystal, hazard: B.lava, depth: 26, rooms: 15, tables: 'dreamvault', pillar: B.old_bone, mobs: [['dream_moth', 'dream_moth'], ['paradox', 'dream_moth'], ['chimera'], ['star_scorpion', 'dream_moth'], ['paradox', 'paradox']], elite: 'titan_shard', boss: 'velkaroth', hut: B.rib_brick, hut2: B.geode }); },
  // cages, dead trees and a great many crows
  crowmoor({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s; plate(x, z, y, 19, (a, b) => { const d = Math.hypot(a, b); return d < 3 ? B.crypt_brick : Math.abs(d - 11) < 0.7 ? B.cracked_brick : r() < 0.16 ? B.gravel : r() < 0.3 ? B.mire_grass : B.mud; }, B.dirt);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.2, X = Math.round(x + Math.cos(a) * 16), Z = Math.round(z + Math.sin(a) * 16), h = 8 + r.int(0, 4), dx = -Math.sign(Math.round(Math.cos(a))), dz = dx ? 0 : -Math.sign(Math.sin(a)); fill(X, y + 1, Z, X, y + h, Z, B.char_log); for (let q = 1; q < 5; q++) set(X + dx * q, y + h - (q === 1 ? 1 : 0), Z + dz * q, B.char_log); const cx = X + dx * 4, cz = Z + dz * 4, cy = y + h - 5; fill(cx, cy + 3, cz, cx, y + h - 1, cz, B.old_bone); for (let j = 0; j < 3; j++) for (const [p, q] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) set(cx + p, cy + j, cz + q, B.char_log); for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) { set(cx + p, cy + 3, cz + q, B.char_log); if (!p || !q) set(cx + p, cy - 1, cz + q, B.char_log); } set(cx, cy, cz, i % 2 ? B.bone_block : B.lamp_purple); }
    for (let i = 0; i < 44; i++) { const a = r() * 6.28, d = 5 + r() * 13; set(Math.round(x + Math.cos(a) * d), y + 1, Math.round(z + Math.sin(a) * d), r.pick([B.crow_nest, B.crow_nest, B.deadbush, B.nightshade, B.redcap])); }
    for (const [a, b] of [[7, 0], [-7, 0], [0, 7], [0, -7]]) { fill(x + a, y + 1, z + b, x + a, y + 2, z + b, B.crypt_brick); set(x + a, y + 3, z + b, B.lamp_purple); }
    set(x, y + 1, z, B.altar); spec('altar', x, y + 1, z, { boss: 'morrigane', arena: 19 });
  },
  // a square of sharpened logs with a tower at each corner and the spoils in the longhouse
  fort({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s, W = 12; for (let a = -W - 1; a <= W + 1; a++) for (let b = -W - 1; b <= W + 1; b++) { fill(x + a, y + 1, z + b, x + a, y + 13, z + b, 0); const h = g.height(x + a, z + b), e = Math.max(Math.abs(a), Math.abs(b)); set(x + a, y, z + b, e < W && r() < 0.5 ? B.gravel : B.dirt); for (let i = 1; i <= Math.min(12, Math.max(1, y - h)); i++) set(x + a, y - i, z + b, B.cobble); if (e === W && !(b === -W && Math.abs(a) < 2)) { const t = 4 + ((a + b) & 1); fill(x + a, y + 1, z + b, x + a, y + t, z + b, B.palisade); } if (e === W - 1 && !(b === -W + 1 && Math.abs(a) < 3)) set(x + a, y + 3, z + b, B.wood_slab); }
    for (const [p, q] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = x + p * W, Z = z + q * W; for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) fill(X + a, y - 3, Z + b, X + a, y + 11, Z + b, B.oak_log); fill(X - 2, y + 8, Z - 2, X + 2, y + 8, Z + 2, B.oak_planks); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { if (Math.max(Math.abs(a), Math.abs(b)) === 2 && (a + b) & 1) set(X + a, y + 9, Z + b, B.palisade); set(X + a, y + 12, Z + b, B.thatch); } fill(X - 1, y + 13, Z - 1, X + 1, y + 13, Z + 1, B.thatch); set(X, y + 9, Z, B.lantern); for (let j = 1; j <= 8; j++) set(X - p, y + j, Z, B.oak_log); for (let j = 1; j <= 8; j++) set(X - p * 2, y + j, Z, p > 0 ? B.ladder_1 : B.ladder_3); }
    for (const p of [-2, 2]) { fill(x + p, y + 1, z - W, x + p, y + 7, z - W, B.oak_log); set(x + p, y + 8, z - W, B.lantern); } fill(x - 2, y + 6, z - W, x + 2, y + 6, z - W, B.oak_log);
    // longhouse
    for (let a = -6; a <= 6; a++) for (let b = 4; b <= 10; b++) { const e = Math.abs(a) === 6 || b === 4 || b === 10, ro = Math.abs(b - 7); set(x + a, y, z + b, B.oak_planks); if (e && !(b === 4 && Math.abs(a) < 1)) fill(x + a, y + 1, z + b, x + a, y + 3, z + b, (Math.abs(a) === 6 && (b === 4 || b === 10)) || a % 3 === 0 ? B.oak_log : B.timber); if (Math.abs(a) === 6 && ro < 3) fill(x + a, y + 4, z + b, x + a, y + 6 - ro, z + b, B.timber); set(x + a, y + 7 - ro, z + b, B.thatch); }
    set(x, y + 4, z + 7, B.lantern); for (const p of [-4, 4]) { set(x + p, y + 1, z + 8, B.loot_chest); spec('loot', x + p, y + 1, z + 8, { table: 'fort' }); set(x + p - 1, y + 1, z + 6, B.barrel); set(x + p, y + 1, z + 5, B.hay); }
    for (const [a, b] of [[-6, -4], [6, -3]]) { const X = x + a, Z = z + b; for (let k = -2; k <= 2; k++) { for (const [p, j] of [[-2, 1], [2, 1], [-1, 2], [1, 2]]) set(X + p, y + j, Z + k, B.cloth_red); set(X, y + 3, Z + k, B.oak_log); } set(X, y + 1, Z + 1, B.hay); }
    set(x, y + 1, z - 2, B.spawner); spec('spawner', x, y + 1, z - 2, { mobs: ['raider', 'raider', 'raider_archer', 'raider'], max: 4, total: 11 }); for (const p of [-9, 9]) { set(x + p, y + 1, z + 1, B.banner); set(x + p, y + 1, z - 8, B.banner); }
  },
  hexring({ g, r, set, fill, plate, spec }, s) {
    const { x, y, z } = s; plate(x, z, y, 12, (a, b) => { const d = Math.hypot(a, b); return Math.abs(d - 6) < 0.6 ? B.rune_brick : r() < 0.2 ? B.mud : B.mire_grass; }, B.dirt);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, X = Math.round(x + Math.cos(a) * 10), Z = Math.round(z + Math.sin(a) * 10), h = 3 + r.int(0, 3); fill(X, y + 1, Z, X, y + h, Z, r() < 0.5 ? B.mossy_brick : B.stone); if (i % 3 === 0) set(X, y + h + 1, Z, B.lamp_green); }
    for (const q of [0.8, 3.4]) { const X = Math.round(x + Math.cos(q) * 7), Z = Math.round(z + Math.sin(q) * 7); for (const [a, b] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) fill(X + a, y - 2, Z + b, X + a, y + 3, Z + b, B.mire_log); fill(X - 2, y + 3, Z - 2, X + 2, y + 3, Z + 2, B.mire_planks); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const e = Math.max(Math.abs(a), Math.abs(b)); if (e === 2 && !(a === 0 && b === -2)) fill(X + a, y + 4, Z + b, X + a, y + 5, Z + b, B.mire_planks); if (e < 3) set(X + a, y + 6, Z + b, B.thatch); if (e < 2) set(X + a, y + 7, Z + b, B.thatch); } set(X, y + 8, Z, B.thatch); set(X, y + 5, Z + 1, B.lamp_green); set(X + 1, y + 4, Z + 1, B.loot_chest); spec('loot', X + 1, y + 4, Z + 1, { table: 'hexring' }); fill(X, y + 1, Z - 3, X, y + 4, Z - 3, B.ladder_2); set(X, y + 3, Z - 2, B.mire_planks); }
    set(x, y + 1, z, B.cauldron); set(x + 1, y + 1, z + 2, B.spawner); spec('spawner', x + 1, y + 1, z + 2, { mobs: ['bog_hag', 'gloam_moth', 'myconid', 'bog_hag'].filter((k) => k !== 'gloam_moth'), max: 3, total: 7 });
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 3 + r() * 8; set(Math.round(x + Math.cos(a) * d), y + 1, Math.round(z + Math.sin(a) * d), r.pick([B.redcap, B.glowcap, B.nightshade, B.fern])); }
  },
  // she came down a long time ago and nobody has told the crew
  skywreck({ g, r, set, fill, spec }, s) {
    const { x, z } = s, y = s.y + 1; for (let k = -13; k <= 13; k++) { const u = k / 13, w = Math.round(5 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), k < 0 ? 2.2 : 4)))), lift = Math.round(u * u * 3) + (k > 0 ? 1 : 0), gone = Math.abs(k - 2) < 2; for (let a = -w; a <= w; a++) { const d = Math.abs(a) / Math.max(1, w), b = Math.round(d * d * 3); fill(x + a, y + lift + 1, z + k, x + a, y + lift + 10, z + k, 0); if (gone && a > 0) continue; for (let j = b; j <= (Math.abs(a) === w ? 4 : b); j++) set(x + a, y + lift + j, z + k, (j + k) % 5 === 0 ? B.auric_log : B.auric_planks); if (Math.abs(a) < w && r() < 0.88) set(x + a, y + lift + 4, z + k, B.auric_planks); if (Math.abs(a) === w && k % 2 === 0) set(x + a, y + lift + 5, z + k, B.wood_slab); } }
    for (const [k, h] of [[-6, 13], [6, 7]]) { fill(x, y + 4, z + k, x, y + 5 + h, z + k, B.auric_log); if (h > 9) for (let j = 0; j < 7; j++) for (let a = -5; a <= 5; a++) if (r() < 0.8 - j * 0.03) set(x + a, y + 9 + j, z + k + 1 + (Math.abs(a) < 4 ? 1 : 0), (a + 5) % 4 < 2 ? B.cloth_white : B.cloth_blue); set(x, y + 6 + h, z + k, B.lantern); }
    for (let a = -3; a <= 3; a++) for (let j = 5; j <= 7; j++) set(x + a, y + 4 + j - 4, z + 10, Math.abs(a) < 3 && j === 6 && a % 2 ? B.glass_yellow : B.auric_planks);
    set(x, y + 6, z + 8, B.loot_chest); spec('loot', x, y + 6, z + 8, { table: 'skywreck' }); set(x - 2, y + 5, z - 3, B.loot_chest); spec('loot', x - 2, y + 5, z - 3, { table: 'skywreck' }); for (const q of [-2, 2]) set(x + q, y + 5, z - 8, B.barrel);
    set(x, y + 5, z - 1, B.spawner); spec('spawner', x, y + 5, z - 1, { mobs: ['sky_pirate', 'sky_pirate', 'sky_pirate', 'harrier'], max: 4, total: 9 });
  },
  starcourt({ r, set, fill, plate, spec }, s) {
    const { x, y, z } = s; plate(x, z, y, 16, (a, b) => { const d = Math.hypot(a, b), q = Math.atan2(b, a); return d < 2.6 || Math.abs(d - 12) < 0.7 || (d < 12 && Math.abs(Math.sin(q * 2.5)) < 0.12) ? B.star_rock : r() < 0.2 ? B.ink_brick : B.ink_tile; }, B.blankstone);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, X = Math.round(x + Math.cos(a) * 15), Z = Math.round(z + Math.sin(a) * 15), h = i % 2 ? 11 : 7; fill(X, y + 1, Z, X, y + h, Z, B.ink_brick); set(X, y + h + 1, Z, B.star_rock); if (i % 2) for (const q of [1, 2]) { set(Math.round(X - Math.cos(a) * q), y + h - q + 1, Math.round(Z - Math.sin(a) * q), B.ink_brick); } }
    for (const q of [-1, 1]) { set(x + q * 7, y + 1, z, B.loot_chest); spec('loot', x + q * 7, y + 1, z, { table: 'starcourt' }); } set(x, y + 1, z, B.spawner); spec('spawner', x, y + 1, z, { mobs: ['star_archer', 'star_scorpion', 'star_archer', 'paradox'], max: 3, total: 8 });
  },
  // an open hall with a row of statues whose names have been cut away
  mythhall({ r, set, fill, plate, spec }, s) {
    const { x, y, z } = s; plate(x, z, y, 20, (a, b) => (Math.abs(a) < 3 && Math.abs(b) < 19 ? B.gilded_marble : (a + b) % 5 === 0 ? B.myth_brick : B.myth_tile), B.blankstone);
    for (const m of [-1, 1]) for (let i = -2; i <= 2; i++) { const X = x + m * 10, Z = z + i * 7, whole = r() < 0.7; if (Math.hypot(10, i * 7) > 19) continue; fill(X, y + 1, Z + 3, X, y + (whole ? 11 : r.int(3, 8)), Z + 3, B.myth_pillar); if (whole) fill(X - 1, y + 12, Z, X + 1, y + 12, Z + 6, B.myth_brick);
      const sx = x + m * 7; fill(sx - 1, y + 1, Z - 1, sx + 1, y + 1, Z + 1, B.gilded_marble); fill(sx, y + 2, Z - 1, sx, y + 4, Z + 1, B.marble); set(sx, y + 3, Z, B.marble); fill(sx, y + 5, Z - 1, sx, y + 6, Z + 1, B.marble); if (r() < 0.7) set(sx, y + 7, Z, B.marble); fill(sx - m, y + 2, Z + 1, sx - m, y + 7, Z + 1, B.marble_pillar); }
    set(x, y + 1, z + 12, B.loot_chest); spec('loot', x, y + 1, z + 12, { table: 'mythhall' }); set(x, y + 1, z - 12, B.loot_chest); spec('loot', x, y + 1, z - 12, { table: 'mythhall' });
    set(x, y + 1, z, B.spawner); spec('spawner', x, y + 1, z, { mobs: ['unsung_hero', 'golden_sentinel', 'unsung_hero', 'sphinx'], max: 3, total: 7 });
  },
  // where every story starts: one white page, a ring of quills, and the thing that wrote itself
  firstpage({ r, set, fill, plate, spec }, s) {
    const { x, y, z } = s; plate(x, z, y, 28, (a, b) => { const d = Math.hypot(a, b); return d < 4 ? B.gilded_marble : Math.abs(d - 9) < 0.7 || Math.abs(d - 25) < 0.8 ? B.myth_glow : d > 25 ? B.myth_brick : Math.abs(b) % 4 === 2 && Math.abs(a) < 20 - Math.abs(b) * 0.4 && (a * 7 + b * 3) % 6 ? B.ink_tile : B.myth_tile; }, B.blankstone);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, big = i % 3 === 0, h = big ? 24 : 13 + r.int(0, 3); for (let j = 0; j <= h; j++) { const u = j / h, R2 = 28 - u * u * (big ? 9 : 5), X = Math.round(x + Math.cos(a) * R2), Z = Math.round(z + Math.sin(a) * R2), w = big && u < 0.8 ? 1 : 0; for (let p = 0; p <= w; p++) for (let q = 0; q <= w; q++) set(X + p, y + j, Z + q, j > h - 2 ? B.lamp_yellow : u < 0.18 ? B.ink_brick : j % 6 === 5 ? B.gilded_marble : B.myth_pillar); if (big && u > 0.25 && u < 0.92 && j % 2) for (const m of [-1, 1]) { const l = Math.round(3.4 * Math.sin((u - 0.2) * 3.6)); for (let q = 1; q <= l; q++) set(Math.round(X - Math.sin(a) * m * q), y + j + (q >> 1), Math.round(Z + Math.cos(a) * m * q), B.cloth_white); } } }
    for (const [a, b] of [[13, 13], [-13, 13], [13, -13], [-13, -13]]) { fill(x + a, y + 1, z + b, x + a, y + 2, z + b, B.myth_pillar); set(x + a, y + 3, z + b, B.lamp_yellow); }
    set(x, y + 1, z, B.altar); spec('altar', x, y + 1, z, { boss: 'aeonyx', arena: 27 });
  },
  suntomb(T, s) { dungeon(T, s, { wall: B.sun_brick, floor: B.sun_tile, slab: B.sun_slab, accent: B.sun_glow, light: B.lamp_yellow, junk: B.barrel, decor: B.web, hazard: B.lava, depth: 26, rooms: 12, tables: 'suntomb', mobs: [['mummy', 'mummy', 'scarab'], ['scarab', 'scarab', 'scarab'], ['mummy', 'bone_archer']], elite: 'jackal', boss: 'nekhar', hut: B.sun_brick }); },
  spire(T, s) { dungeon(T, s, { wall: B.storm_brick, floor: B.storm_tile, slab: B.marble_slab, accent: B.storm_glow, light: B.lamp_blue, junk: B.barrel, decor: B.sky_crystal, hazard: B.water, depth: 24, rooms: 13, tables: 'spire', mobs: [['storm_sentinel', 'storm_sentinel'], ['storm_sentinel', 'zephyr', 'zephyr'], ['griffling', 'griffling'], ['harpy', 'harpy', 'zephyr']], elite: 'valkyr', boss: 'astrapheus', hut: B.marble_brick }); },
  ossuary(T, s) { dungeon(T, s, { wall: B.void_brick, floor: B.void_tile, slab: B.void_slab, accent: B.void_glow, light: B.lamp_purple, junk: B.old_bone, decor: B.watcher, hazard: B.lava, depth: 25, rooms: 15, tables: 'ossuary', mobs: [['shade', 'shade', 'shade'], ['bonehound', 'bonehound', 'shade'], ['watcher_eye', 'shade'], ['gloomcrawler', 'gloomcrawler', 'gloomcrawler']], elite: 'reaper', boss: 'nyxara', hut: B.void_brick }); },
  barrow(T, s) { dungeon(T, s, { wall: B.crypt_brick, floor: B.crypt_tile, slab: B.crypt_slab, accent: B.rune_brick, light: B.lantern, junk: B.bone_block, decor: B.web, hazard: B.water, depth: 27, rooms: 11, tables: 'barrow', mobs: [['draugr', 'draugr', 'bone_archer'], ['draugr', 'weaver'], ['bone_archer', 'bone_archer', 'draugr']], elite: 'warden', boss: 'hrodvar', hut: B.mossy_brick }); },
  bastion(T, s) { dungeon(T, s, { wall: B.forge_brick, floor: B.forge_tile, slab: B.forge_slab, accent: B.forge_glow, light: B.lantern, junk: B.basalt, decor: B.banner, hazard: B.lava, depth: 22, rooms: 13, tables: 'bastion', mobs: [['ashen_knight', 'imp', 'imp'], ['ashen_knight', 'ashen_knight'], ['hound', 'hound', 'imp'], ['golem']], elite: 'castellan', boss: 'surtrak', hut: B.forge_brick }); },
};

// Room-graph dungeon: spiral stair, a walk of rooms, elite hall with an altar at the end.
function dungeon(T, s, P) {
  const { g, r, set, fill, spec } = T;
  const { x, z } = s, y0 = Math.max(16, s.y - P.depth), cell = 15;
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], rooms = new Map(), order = [], links = [];
  const add = (a, b, from) => { const o = { a, b, dist: from ? from.dist + 1 : 0, w: r.int(4, 5), d: r.int(4, 5), tall: r.int(5, 6) }; rooms.set(a + ',' + b, o); order.push(o); if (from) links.push([from, o]); return o; };
  add(0, 0, null);
  for (let guard = 0; order.length < P.rooms && guard < 400; guard++) {
    const f = r() < 0.6 ? order[order.length - 1] : r.pick(order), [dx, dz] = r.pick(D), a = f.a + dx, b = f.b + dz;
    if (Math.abs(a) > 3 || Math.abs(b) > 3 || rooms.has(a + ',' + b)) continue;
    add(a, b, f);
  }
  for (const o of order) for (const [dx, dz] of [[1, 0], [0, 1]]) { const q = rooms.get(o.a + dx + ',' + (o.b + dz)); if (q && r() < 0.22 && !links.some((l) => l.includes(o) && l.includes(q))) links.push([o, q]); }
  // elite hall: beyond the farthest room that has a free outward side
  let hall = null;
  for (const o of [...order].sort((p, q) => q.dist - p.dist)) {
    for (const [dx, dz] of D) {
      const cx = o.a * cell + dx * (cell + 6), cz = o.b * cell + dz * (cell + 6);
      const clash = order.some((q) => q !== o && Math.abs(q.a * cell - cx) < 19 && Math.abs(q.b * cell - cz) < 19) || (o === order[0]);
      if (!clash && Math.abs(cx) < 76 && Math.abs(cz) < 76) { hall = { o, cx, cz, dx, dz }; break; }
    }
    if (hall) break;
  }
  const wall = () => (r() < 0.05 ? P.accent : P.wall);
  const box = (cx, cz, w, d, h) => {
    fill(cx - w - 1, y0 - 1, cz - d - 1, cx + w + 1, y0 + h, cz + d + 1, (X, Y, Z) => {
      if (Y === y0 - 1) return P.floor;
      if (Y === y0 + h || X === cx - w - 1 || X === cx + w + 1 || Z === cz - d - 1 || Z === cz + d + 1) return wall();
      return 0;
    });
  };
  for (const o of order) box(x + o.a * cell, z + o.b * cell, o.w, o.d, o.tall);
  if (hall) box(x + hall.cx, z + hall.cz, 11, 11, 11);
  const tunnel = (ax, az, bx, bz) => {
    const alongX = ax !== bx, lo = alongX ? Math.min(ax, bx) : Math.min(az, bz), hi = alongX ? Math.max(ax, bx) : Math.max(az, bz);
    for (let t = lo; t <= hi; t++) for (let q = -2; q <= 2; q++) for (let j = -1; j <= 4; j++) {
      const X = alongX ? t : ax + q, Z = alongX ? az + q : t;
      const inside = Math.abs(q) < 2 && j >= 0 && j < 4 && !(Math.abs(q) === 1 && j === 3);
      if (inside) passage.set(X + ',' + (y0 + j) + ',' + Z, [X, y0 + j, Z]);
      else shell.push([X, y0 + j, Z, j === -1 ? P.floor : 0]);
    }
  };
  const passage = new Map(), shell = [];
  for (const [p, q] of links) tunnel(x + p.a * cell, z + p.b * cell, x + q.a * cell, z + q.b * cell);
  if (hall) tunnel(x + hall.o.a * cell, z + hall.o.b * cell, x + hall.cx, z + hall.cz);
  const inRoom = (X, Z) => order.some((o) => Math.abs(X - x - o.a * cell) <= o.w && Math.abs(Z - z - o.b * cell) <= o.d) || (hall && Math.abs(X - x - hall.cx) <= 11 && Math.abs(Z - z - hall.cz) <= 11);
  for (const [X, Y, Z, id] of shell) if (!inRoom(X, Z)) set(X, Y, Z, id || wall());
  for (const p of passage.values()) set(...p, 0);
  // furnish rooms
  for (const o of order.slice(1)) {
    const cx = x + o.a * cell, cz = z + o.b * cell, k = r();
    for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (r() < 0.8) { const X = cx + a * (o.w - 1), Z = cz + b * (o.d - 1); fill(X, y0, Z, X, y0 + o.tall - 1, Z, P.pillar ?? B.pillar); }
    set(cx, y0 + o.tall - 1, cz, P.light);
    for (let i = 0; i < 4; i++) { const a = r() < 0.5 ? -1 : 1, b = r() < 0.5 ? -1 : 1; set(cx + a * o.w, y0 + (P.decor === B.web ? r.int(0, o.tall - 1) : 1), cz + b * r.int(2, o.d), r() < 0.6 ? P.decor : P.junk); }
    if (k < 0.62) { set(cx, y0, cz, B.spawner); spec('spawner', cx, y0, cz, { mobs: r.pick(P.mobs), max: 3, total: 5 + r.int(0, 3), deep: 1 }); }
    if (k > 0.45) {
      const X = cx + (r() < 0.5 ? -2 : 2), Z = cz + (r() < 0.5 ? -2 : 2);
      set(X, y0, Z, B.loot_chest); spec('loot', X, y0, Z, { table: P.tables });
      if (k > 0.86) { fill(cx - 3, y0 - 1, cz - 3, cx + 3, y0 - 1, cz + 3, (a, b, c) => (Math.abs(a - cx) === 3 || Math.abs(c - cz) === 3 || a === cx || c === cz ? P.floor : P.hazard)); fill(cx - 3, y0 - 2, cz - 3, cx + 3, y0 - 2, cz + 3, P.wall); set(X, y0 - 1, Z, P.accent); }
    }
  }
  if (hall) {
    const cx = x + hall.cx, cz = z + hall.cz;
    for (const a of [-7, -2, 3, 8]) for (const b of [-8, 8]) { const h1 = Math.abs(hall.dx) ? [a, b] : [b, a]; fill(cx + h1[0], y0, cz + h1[1], cx + h1[0], y0 + 10, cz + h1[1], P.pillar ?? B.pillar); set(cx + h1[0], y0 + 3, cz + h1[1] - Math.sign(h1[1] || 1), P.light === B.lantern ? B.lantern : P.light); }
    fill(cx - 2, y0 - 1, cz - 2, cx + 2, y0 - 1, cz + 2, P.accent);
    const X = cx + hall.dx * 9, Z = cz + hall.dz * 9;
    set(X, y0, Z, B.altar); spec('altar', X, y0, Z, { boss: P.boss, arena: 14, center: [cx, y0, cz] });
    for (const q of [-3, 3]) { const A = X + (hall.dx ? 0 : q), C = Z + (hall.dx ? q : 0); set(A, y0, C, B.loot_chest); spec('loot', A, y0, C, { table: P.tables + '_end' }); set(A + (hall.dx ? 0 : Math.sign(q)), y0, C + (hall.dx ? Math.sign(q) : 0), B.lantern); }
    spec('boss', cx, y0, cz, { mob: P.elite, range: 10, arena: 14, elite: 1 });
  }
  const M = MONUMENTS[s.type]; M?.site(T, s); stair({ g, r, set, fill }, s, P, y0, y0 + order[0].tall); M?.crown(T, s);
}

// spiral stair from a dungeon floor up to a small hut on the surface
function stair({ g, r, set, fill }, s, P, y0, ceil0) {
  const { x, z } = s;
  const top = s.y + 1, P5 = [];
  for (let i = -2; i < 2; i++) P5.push([i, -2]); for (let i = -2; i < 2; i++) P5.push([2, i]); for (let i = 2; i > -2; i--) P5.push([i, 2]); for (let i = 2; i > -2; i--) P5.push([-2, i]);
  const P3 = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
  fill(x - 3, ceil0, z - 3, x + 3, top - 1, z + 3, (X, Y, Z) => (Math.max(Math.abs(X - x), Math.abs(Z - z)) === 3 ? P.wall : 0));
  fill(x - 2, y0, z - 2, x + 2, top + 2, z + 2, 0);
  fill(x, y0, z, x, top + 2, z, P.pillar ?? B.pillar);
  const steps = (top - y0) * 2;
  for (let i = 0; i < steps; i++) {
    const hh = top - (i + 1) / 2, p = P5[i % 16], full = Number.isInteger(hh), Y = full ? hh - 1 : Math.floor(hh), id = full ? P.floor : P.slab;
    set(x + p[0], Y, z + p[1], id);
    if (i % 2 === 0) { const q = P3[(i % 16) / 2]; set(x + q[0], Y, z + q[1], id); }
    if (i % 16 === 7) set(x + 3, Y + 3, z + 3, P.accent);
    if (i % 12 === 5) { const a = p[0] === 2 ? 3 : p[0] === -2 ? -3 : p[0], b = a !== p[0] ? p[1] : p[1] === 2 ? 3 : -3; if (Y + 3 < top) set(x + a, Y + 3, z + b, P.accent); }
  }
  const hut = () => (r() < 0.75 ? P.hut : P.hut2 ?? B.cracked_brick);
  for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
    const m = Math.max(Math.abs(a), Math.abs(b)), X = x + a, Z = z + b;
    if (m >= 3) { set(X, s.y, Z, P.floor); for (let i = 1; i <= Math.min(12, s.y - g.height(X, Z)); i++) set(X, s.y - i, Z, B.cobble); fill(X, top, Z, X, top + 4, Z, 0); }
    if (m === 5) for (let j = 0; j < 4; j++) if (!(Math.abs(a) < 2 && b === -5 && j < 3)) set(X, top + j, Z, hut());
    if (m <= 5) set(X, top + 4, Z, hut()); if (m <= 3) set(X, top + 5, Z, hut()); if (m <= 1) set(X, top + 6, Z, hut());
  }
  fill(x, top, z, x, top + 3, z, P.pillar ?? B.pillar);
  for (const [a, b] of [[4, 4], [-4, 4], [-4, -4], [4, -4]]) set(x + a, top, z + b, B.lantern);
  // steps from the door to the ground, up or down
  if (!MONUMENTS[s.type]) for (let i = 1, up = 0, Y = s.y; i <= 12; i++) { const Z = z - 5 - i, h = g.height(x, Z); if (i > 1) { if (h < Y) { if (up > 0) break; up = -1; Y--; } else if (h > Y) { if (up < 0) break; up = 1; Y++; } else break; } for (let a = -1; a <= 1; a++) { const q = g.height(x + a, Z); set(x + a, Y, Z, P.floor); for (let j = 1; j <= 14 && Y - j > q - 1; j++) set(x + a, Y - j, Z, B.cobble); if (q > Y || i === 1) fill(x + a, Y + 1, Z, x + a, Math.max(Y + 3, q + 1), Z, 0); } }
  for (const a of [-3, 3]) { set(x + a, top, z - 6, B.pillar); set(x + a, top + 1, z - 6, B.lantern); }
}
function realmGate({ r, set, fill, plate, spec }, s, to, frame, pil, lamp, tile, br, under) {
  const { x, y, z } = s; plate(x, z, y, 8, (a, b) => (Math.abs(a) < 4 && Math.abs(b) < 2 ? tile : r() < 0.75 ? br : tile), under);
  for (let a = -3; a <= 3; a++) for (let j = 1; j <= 8; j++) if (Math.abs(a) === 3 || j === 8 || j === 1) { set(x + a, y + j, z, frame); if (Math.abs(a) === 3) for (const k of [-1, 1]) if (j < 7) set(x + a, y + j, z + k, j < 6 ? pil : lamp); }
  for (const [a, b] of [[6, 4], [-6, 4], [6, -4], [-6, -4]]) { const n = r.int(3, 6); fill(x + a, y + 1, z + b, x + a, y + n, z + b, pil); if (n > 4) set(x + a, y + n + 1, z + b, lamp); }
  spec('gate', x, y + 2, z, { to });
}
// a gabled house. dir is where the door looks: 0 north, 1 east, 2 south, 3 west
function house({ g, r, set, fill }, x, y, z, dir, n) {
  const wall = (X, Y, Z) => (Y === y + 1 ? B.stone_brick : Math.abs(X - x) === 3 && Math.abs(Z - z) === 3 ? B.oak_log : Y === y + 4 ? B.oak_planks : (X + Z) & 1 ? B.plaster : B.timber);
  for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { fill(x + a, y + 1, z + b, x + a, y + 9, z + b, 0); const h = g.height(x + a, z + b); for (let i = 0; i <= Math.min(10, Math.max(0, y - h)); i++) set(x + a, y - i, z + b, i ? B.cobble : Math.max(Math.abs(a), Math.abs(b)) < 4 ? B.oak_planks : B.gravel); }
  fill(x - 3, y, z - 3, x + 3, y, z + 3, B.oak_planks);
  fill(x - 3, y + 1, z - 3, x + 3, y + 4, z + 3, (X, Y, Z) => (Math.abs(X - x) === 3 || Math.abs(Z - z) === 3 ? wall(X, Y, Z) : 0));
  for (let i = 0; i <= 4; i++) for (let b = -4; b <= 4; b++) { if (i < 4) { set(x - 4 + i, y + 4 + i, z + b, B.roof_stairs_1); set(x + 4 - i, y + 4 + i, z + b, B.roof_stairs_3); if (Math.abs(b) === 3) for (let a = -3 + i; a <= 3 - i; a++) set(x + a, y + 4 + i, z + b, B.plaster); } else set(x, y + 8, z + b, B.oak_planks); }
  for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) for (const q of [-1, 1]) set(x + a + (a ? 0 : q), y + 2, z + b + (b ? 0 : q), B['glass_' + ['yellow', 'white', 'teal'][n % 3]]);
  const [dx, dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir], X = x + dx * 3, Z = z + dz * 3; for (const q of [-1, 1]) set(X + (dz ? q : 0), y + 2, Z + (dx ? q : 0), B.timber);
  const ax = dx ? 1 : 0; set(X, y + 1, Z, doorId('oak', ax, 0, 0)); set(X, y + 2, Z, doorId('oak', ax, 0, 1)); set(X, y + 3, Z, B.oak_planks); set(X + dx, y, Z + dz, B.cobble); fill(X + dx, y + 1, Z + dz, X + dx, y + 2, Z + dz, 0); set(X + dx + (dz ? 1 : 0), y + 2, Z + dz + (dx ? 1 : 0), 0);
  set(x, y + 4, z, B.lantern); const put = [[B.anvil, B.furnace, B.barrel], [B.cauldron, B.bookshelf, B.barrel], [B.workbench, B.hay, B.barrel], [B.bookshelf, B.bookshelf, B.workbench], [B.hay, B.barrel, B.workbench], [B.furnace, B.workbench, B.barrel]][n % 6];
  put.forEach((id, i) => { const a = -dx * 2 + (dz ? i * 2 - 2 : 0), b = -dz * 2 + (dx ? i * 2 - 2 : 0); set(x + a, y + 1, z + b, id); });
}

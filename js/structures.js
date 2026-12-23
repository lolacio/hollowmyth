// Dungeons, arenas, ruins. Each is a pure function of the seed, so any chunk can build its slice.
import { hash2, rng, lerp } from './noise.js';
import { B, H, SEA, cidx } from './blocks.js';

// spacing in chunks, r = reach in blocks, clear = no trees within this many blocks
export const STRUCTS = {
  waystone: { name: 'Waystone', dims: [0, 1], spacing: 10, r: 6, clear: 5 },
  camp: { name: 'Gnarl Camp', dims: [0], spacing: 12, r: 12, clear: 11, biomes: [2, 3, 4, 5] },
  tower: { name: 'Ruined Watchtower', dims: [0], spacing: 15, r: 9, clear: 8, biomes: [2, 3, 4, 5, 6, 7, 10] },
  barrow: { name: 'Barrow Crypt', dims: [0], spacing: 17, r: 92, clear: 8, biomes: [2, 3, 4, 5, 6, 7, 10] },
  grove: { name: 'Heartgrove', dims: [0], spacing: 34, r: 24, clear: 19, biomes: [3, 4, 5, 2] },
  weaver: { name: "Weaver's Hollow", dims: [0], spacing: 28, r: 44, clear: 5, biomes: [2, 3, 4, 5, 6, 10] },
  frostring: { name: 'Rimegrim’s Ring', dims: [0], spacing: 40, r: 26, clear: 20, biomes: [7, 9] },
  gate: { name: 'Ancient Realm Gate', dims: [0], spacing: 36, r: 10, clear: 9, biomes: [2, 3, 4, 5, 6, 10, 7] },
  bastion: { name: 'Cinder Bastion', dims: [1], spacing: 15, r: 92, clear: 8, biomes: [11, 12, 13] },
};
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
        if ((g.dim === 0 ? h <= SEA + 1 : h < 42) || h > 128) continue;
        if (T.biomes && !T.biomes.includes(b)) continue;
        let rough = 0; for (const [a, c] of [[7, 0], [-7, 0], [0, 7], [0, -7]]) rough = Math.max(rough, Math.abs(g.raw(x + a, z + c)[0] - h));
        if (rough > (i < 9 ? 4 : 8)) continue;
        res = { type, x, z, y: h, seed: hash2(x, z, g.seed + 5), key: `${type}@${x},${z}` };
      }
    }
    this.sites.set(k, res);
    return res;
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
    plate(x, z, y, 3, (a, b) => (Math.abs(a) + Math.abs(b) < 2 ? B.rune_brick : g.dim ? B.basalt : br()), g.dim ? B.basalt : B.stone);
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
  barrow(T, s) { dungeon(T, s, { wall: B.crypt_brick, floor: B.crypt_tile, slab: B.crypt_slab, accent: B.rune_brick, light: B.lantern, junk: B.bone_block, decor: B.web, hazard: B.water, depth: 27, rooms: 11, tables: 'barrow', mobs: [['draugr', 'draugr', 'bone_archer'], ['draugr', 'weaver'], ['bone_archer', 'bone_archer', 'draugr']], elite: 'warden', boss: 'hrodvar', hut: B.mossy_brick }); },
  bastion(T, s) { dungeon(T, s, { wall: B.forge_brick, floor: B.forge_tile, slab: B.forge_slab, accent: B.forge_glow, light: B.lantern, junk: B.basalt, decor: B.banner, hazard: B.lava, depth: 22, rooms: 13, tables: 'bastion', mobs: [['ashen_knight', 'imp', 'imp'], ['ashen_knight', 'ashen_knight'], ['hound', 'hound', 'imp'], ['golem']], elite: 'castellan', boss: 'surtrak', hut: B.forge_brick }); },
};

// Room-graph dungeon: spiral stair, a walk of rooms, elite hall with an altar at the end.
function dungeon({ g, r, set, fill, spec }, s, P) {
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
    for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (r() < 0.8) { const X = cx + a * (o.w - 1), Z = cz + b * (o.d - 1); fill(X, y0, Z, X, y0 + o.tall - 1, Z, B.pillar); }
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
    for (const a of [-7, -2, 3, 8]) for (const b of [-8, 8]) { const h1 = Math.abs(hall.dx) ? [a, b] : [b, a]; fill(cx + h1[0], y0, cz + h1[1], cx + h1[0], y0 + 10, cz + h1[1], B.pillar); set(cx + h1[0], y0 + 3, cz + h1[1] - Math.sign(h1[1] || 1), P.light === B.lantern ? B.lantern : P.light); }
    fill(cx - 2, y0 - 1, cz - 2, cx + 2, y0 - 1, cz + 2, P.accent);
    const X = cx + hall.dx * 9, Z = cz + hall.dz * 9;
    set(X, y0, Z, B.altar); spec('altar', X, y0, Z, { boss: P.boss, arena: 14, center: [cx, y0, cz] });
    for (const q of [-3, 3]) { const A = X + (hall.dx ? 0 : q), C = Z + (hall.dx ? q : 0); set(A, y0, C, B.loot_chest); spec('loot', A, y0, C, { table: P.tables + '_end' }); set(A + (hall.dx ? 0 : Math.sign(q)), y0, C + (hall.dx ? Math.sign(q) : 0), B.lantern); }
    spec('boss', cx, y0, cz, { mob: P.elite, range: 10, arena: 14, elite: 1 });
  }
  // spiral stair up to the surface, inside a small hut
  const top = s.y + 1, P5 = [];
  for (let i = -2; i < 2; i++) P5.push([i, -2]); for (let i = -2; i < 2; i++) P5.push([2, i]); for (let i = 2; i > -2; i--) P5.push([i, 2]); for (let i = 2; i > -2; i--) P5.push([-2, i]);
  const P3 = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
  const ceil0 = y0 + order[0].tall;
  fill(x - 3, ceil0, z - 3, x + 3, top - 1, z + 3, (X, Y, Z) => (Math.max(Math.abs(X - x), Math.abs(Z - z)) === 3 ? P.wall : 0));
  fill(x - 2, y0, z - 2, x + 2, top + 2, z + 2, 0);
  fill(x, y0, z, x, top + 2, z, B.pillar);
  const steps = (top - y0) * 2;
  for (let i = 0; i < steps; i++) {
    const hh = top - (i + 1) / 2, p = P5[i % 16], full = Number.isInteger(hh), Y = full ? hh - 1 : Math.floor(hh), id = full ? P.floor : P.slab;
    set(x + p[0], Y, z + p[1], id);
    if (i % 2 === 0) { const q = P3[(i % 16) / 2]; set(x + q[0], Y, z + q[1], id); }
    if (i % 16 === 7) set(x + 3, Y + 3, z + 3, P.accent);
    if (i % 12 === 5) { const a = p[0] === 2 ? 3 : p[0] === -2 ? -3 : p[0], b = a !== p[0] ? p[1] : p[1] === 2 ? 3 : -3; if (Y + 3 < top) set(x + a, Y + 3, z + b, P.accent); }
  }
  const hut = () => (r() < 0.75 ? P.hut : B.cracked_brick);
  for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
    const m = Math.max(Math.abs(a), Math.abs(b)), X = x + a, Z = z + b;
    if (m >= 3) { set(X, s.y, Z, P.floor); for (let i = 1; i <= Math.min(12, s.y - g.height(X, Z)); i++) set(X, s.y - i, Z, B.cobble); fill(X, top, Z, X, top + 4, Z, 0); }
    if (m === 5) for (let j = 0; j < 4; j++) if (!(Math.abs(a) < 2 && b === -5 && j < 3)) set(X, top + j, Z, hut());
    if (m <= 5) set(X, top + 4, Z, hut()); if (m <= 3) set(X, top + 5, Z, hut()); if (m <= 1) set(X, top + 6, Z, hut());
  }
  fill(x, top, z, x, top + 3, z, B.pillar);
  for (const [a, b] of [[4, 4], [-4, 4], [-4, -4], [4, -4]]) set(x + a, top, z + b, B.lantern);
  for (const a of [-3, 3]) { set(x + a, top, z - 6, B.pillar); set(x + a, top + 1, z - 6, B.lantern); }
}

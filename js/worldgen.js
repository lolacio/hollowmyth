// Terrain for every realm. Pure functions of the world seed, so it runs in workers and on the page.
import { Noise, hash2, rng, smooth, clamp, lerp } from './noise.js';
import { B, H, SEA, cidx } from './blocks.js';
import { Structures } from './structures.js';
import { buildOlympus, DECK } from './olympus.js';
import { buildHorizon, hzRaw, ARRIVE } from './horizon.js';

export const BIOMES = [
  { key: 'ocean', name: 'Sunken Coast' }, { key: 'beach', name: 'Pale Shore' }, { key: 'meadow', name: 'Verdant Meadow' },
  { key: 'elderwood', name: 'The Elderwood' }, { key: 'silvergrove', name: 'Silver Grove' }, { key: 'amberwood', name: 'Amberwood' },
  { key: 'desert', name: 'Sunscour Desert' }, { key: 'frostfell', name: 'Frostfell' }, { key: 'mirefen', name: 'The Mirefen' },
  { key: 'peaks', name: 'Titan Peaks' }, { key: 'glimmerglade', name: 'Glimmerglade' },
  { key: 'ashlands', name: 'The Ashlands' }, { key: 'cinderwood', name: 'Cinderwood' }, { key: 'spires', name: 'Basalt Spires' }, { key: 'magmafields', name: 'Magma Fields' },
  { key: 'skymeadow', name: 'Gilded Meadows' }, { key: 'auricgrove', name: 'The Auric Grove' }, { key: 'stormcrags', name: 'Storm Crags' }, { key: 'cloudsea', name: 'The Cloudsea' },
  { key: 'bonewastes', name: 'The Bone Wastes' }, { key: 'gloomwood', name: 'The Gloomwood' }, { key: 'titangrave', name: "Titan's Grave" }, { key: 'shatterdark', name: 'The Shattered Dark' },
  { key: 'goldenbough', name: 'The Goldenbough' }, { key: 'inksea', name: 'The Sea of Ink' }, { key: 'starfall', name: 'Starfall Steppe' }, { key: 'pantheon', name: 'The Shattered Pantheon' }, { key: 'everbloom', name: 'The Everbloom' },
  { key: 'olympus', name: 'The Road of the Gods' },
  { key: 'hz_camp', name: 'The Last Camp' }, { key: 'hz_verdant', name: 'Shard of the Verdant' }, { key: 'hz_ember', name: 'Shard of the Forge' }, { key: 'hz_sky', name: 'Shard of the Heights' }, { key: 'hz_hollow', name: 'Shard of the Dead' }, { key: 'hz_unwritten', name: 'Shard of the Book' }, { key: 'hz_olympus', name: 'Shard of the Gods' },
  { key: 'hz_mirror', name: 'The Still Mirror' }, { key: 'hz_grave', name: 'The Sky’s Grave' }, { key: 'hz_dial', name: 'The Last Dial' }, { key: 'hz_wound', name: 'The Eaten World' }, { key: 'hz_star', name: 'The Dying Star' }, { key: 'hz_void', name: 'Between the Shards' },
];
const [OCEAN, BEACH, MEADOW, ELDER, SILVER, AMBER, DESERT, FROST, MIRE, PEAKS, GLIM, ASHL, CINDER, SPIRES, MAGMA, SKYM, AURIC, CRAGS, CSEA, WASTE, GLOOM, TITAN, SHATTER, GOLD, INKS, STAR, PANTH, DREAM] = BIOMES.map((_, i) => i);
export const DIMS = [
  { key: 'verdance', name: 'The Verdant Realm' },
  { key: 'emberdeep', name: 'Emberdeep, Realm of the Forge' },
  { key: 'skyreach', name: 'Skyreach, the Shattered Heights' },
  { key: 'hollow', name: 'The Hollow, Realm Beneath Death' },
  { key: 'unwritten', name: 'The Unwritten, Where Myths Begin' },
  { key: 'olympus', name: 'Olympus, the Road of the Gods' },
  { key: 'horizon', name: 'The Last Horizon' },
];
export const LAVA_SEA = 34, CLOUD_Y = 64;
// liquid level of each realm, and the lowest ground a structure may stand on
export const SEAS = [SEA, LAVA_SEA, 0, 46, 58, 0, 0], MINY = [SEA + 2, 42, 66, 50, 62, 0, 40];

// ore table: block, tries per chunk, vein size, minY, maxY
const ORES = [
  [['coal_ore', 14, 9, 8, 150], ['copper_ore', 11, 7, 20, 110], ['iron_ore', 9, 6, 6, 70], ['iron_ore', 6, 6, 90, 170],
   ['moonsilver_ore', 4, 5, 6, 34], ['sunstone_ore', 2.2, 4, 6, 40], ['runegold_ore', 1.3, 4, 5, 20]],
  [['emberite_ore', 6, 5, 6, 60], ['ruby_ore', 3, 4, 6, 50], ['giantsteel_ore', 1.8, 4, 5, 26], ['runegold_ore', 3, 5, 6, 60], ['coal_ore', 8, 9, 10, 120]],
  [['aether_ore', 7, 5, 50, 130], ['stormsteel_ore', 5, 4, 46, 120], ['coal_ore', 9, 8, 50, 140], ['copper_ore', 6, 6, 50, 140], ['runegold_ore', 4, 5, 46, 110]],
  [['soulglass_ore', 4.5, 4, 6, 60], ['umbrite_ore', 3, 4, 5, 34], ['giantsteel_ore', 3, 5, 6, 50], ['coal_ore', 9, 9, 10, 110], ['ruby_ore', 2.5, 4, 6, 50]],
  [['star_ore', 5, 4, 6, 70], ['aeonite_ore', 2.6, 4, 5, 36], ['umbrite_ore', 2.5, 4, 5, 34], ['stormsteel_ore', 2.5, 4, 10, 60], ['soulglass_ore', 2, 4, 6, 60], ['myth_ore', 0.8, 3, 5, 24], ['coal_ore', 9, 9, 10, 110]],
];
const HOST = [[B.stone, B.deepstone], [B.emberrock, B.basalt], [B.skystone], [B.voidstone], [B.blankstone, B.ink_stone]];

export class WorldGen {
  constructor(seed, dim = 0, avoid = '') {
    this.seed = seed; this.dim = dim; this.avoidRaw = avoid; [this.avoid, this.avoid2] = [0, 1].map((i) => new Set((avoid || '').split('#')[i]?.split(';').filter(Boolean) ?? [])); this.sea = SEAS[dim]; this.minY = MINY[dim];
    const s = (k) => new Noise(hash2(seed, k, dim * 991 + 5));
    this.nC = s(1); this.nH = s(2); this.nM = s(3); this.nR = s(4); this.nT = s(5); this.nW = s(6); this.nA = s(7);
    this.n1 = s(8); this.n2 = s(9); this.n3 = s(10); this.nD = s(11);
    this.cols = new Map();
    this.structs = new Structures(this);
  }
  // terrain height and biome for one column
  raw(x, z) {
    if (this.dim === 5) return [DECK, 28]; if (this.dim === 6) { const r = hzRaw(x, z); r[1] += 29; return r; }
    if (this.dim) return this.dim === 1 ? this.rawEmber(x, z) : this.dim === 2 ? this.rawSky(x, z) : this.dim === 3 ? this.rawHollow(x, z) : this.rawMyth(x, z);
    const c = this.nC.fbm2(x / 760, z / 760, 4) + 0.13;
    const hill = this.nH.fbm2(x / 190, z / 190, 4);
    const mMask = smooth(0.06, 0.34, this.nM.fbm2(x / 620 + 40, z / 620, 3)) * smooth(-0.02, 0.15, c);
    const rid = 1 - Math.abs(this.nR.fbm2(x / 230, z / 230, 5)) * 2.1;
    const t = this.nT.fbm2(x / 700, z / 700, 3), w = this.nW.fbm2(x / 560, z / 560, 3), a = this.nA.fbm2(x / 420, z / 420, 2);
    const mire = smooth(0.16, 0.26, w) * smooth(-0.1, 0.02, t) * (1 - mMask);
    let h = c < 0 ? SEA + 2 + c * 95 : SEA + 2 + Math.min(c, 0.35) * 46;
    h += hill * 17 * smooth(-0.1, 0.1, c) * (1 - mire * 0.9) + this.nD.n2(x / 34, z / 34) * 1.6 * (1 - mire);
    h += mMask * (Math.pow(Math.max(rid, 0), 2.1) * 92 + 12);
    const rv = Math.abs(this.nR.fbm2(x / 480 + 90, z / 480 - 30, 3));
    const river = (1 - smooth(0.012, 0.055, rv)) * smooth(0, 0.05, c) * (1 - smooth(0.2, 0.7, mMask));
    h = lerp(h, SEA - 4, river * 0.92);
    if (mire > 0) h = lerp(h, SEA + 1.2 + hill * 5 + this.nD.n2(x / 12, z / 12) * 1.6, mire * 0.9);
    h = clamp(Math.round(h), 12, H - 24);
    let b;
    if (h < SEA - 1) b = OCEAN;
    else if (c < 0.03 && h <= SEA + 2) b = BEACH;
    else if (mMask > 0.35 && h > 96) b = PEAKS;
    else if (t < -0.16) b = FROST;
    else if (mire > 0.5) b = MIRE;
    else if (t > 0.17 && w < 0.06) b = DESERT;
    else if (a > 0.27) b = GLIM;
    else if (a < -0.2) b = AMBER;
    else if (w > 0.03) b = ELDER;
    else if (w < -0.17) b = SILVER;
    else b = MEADOW;
    return [h, b];
  }
  rawEmber(x, z) {
    const c = this.nC.fbm2(x / 330, z / 330, 4), hill = this.nH.fbm2(x / 90, z / 90, 4);
    const m = smooth(0.08, 0.3, this.nM.fbm2(x / 260, z / 260, 3));
    const a = this.nA.fbm2(x / 300, z / 300, 3);
    let h = 47 + c * 70 + hill * 16;
    // stepped basalt columns
    const cellx = Math.floor((x + (Math.floor(z / 3) & 1)) / 3), cellz = Math.floor(z / 3);
    const spike = (hash2(cellx, cellz, this.seed) & 255) / 255;
    h += m * (26 + spike * 26 + hill * 40);
    h = clamp(Math.round(h), 14, H - 30);
    const b = m > 0.4 ? SPIRES : h < LAVA_SEA + 5 ? MAGMA : a > 0.08 ? CINDER : ASHL;
    return [h, b];
  }
  // islands: [top, biome, underside]. Where there is no land the top is 0.
  rawSky(x, z) {
    const c = this.nC.fbm2(x / 230, z / 230, 4) + 0.045, lvl = 92 + this.nM.fbm2(x / 480, z / 480, 2) * 46, a = this.nA.fbm2(x / 260, z / 260, 3);
    if (c <= 0) {
      const q = this.nR.fbm2(x / 44, z / 44, 2) - 0.2; if (q <= 0 || c < -0.2) return [0, CSEA, 0];
      const h = Math.round(lvl + 4 + this.nD.n2(x / 60, z / 60) * 14 + q * 10); return [h, a > 0.12 ? CRAGS : SKYM, h - 1 - Math.round(q * 60)];
    }
    const e = smooth(0, 0.1, c), hill = this.nH.fbm2(x / 80, z / 80, 4), crag = smooth(0.08, 0.22, a) * e, rid = Math.max(0, 1 - Math.abs(this.nR.fbm2(x / 70, z / 70, 4)) * 2.4);
    const h = clamp(Math.round(lvl + hill * 16 * e + crag * rid * rid * 44), 60, H - 34), t = 2 + Math.pow(c, 0.8) * 120 + Math.abs(this.nD.n2(x / 16, z / 16)) * 16 * e + Math.max(0, this.nD.n2(x / 7, z / 7)) * 8 * e;
    return [h, crag > 0.4 ? CRAGS : this.nT.fbm2(x / 240, z / 240, 3) > 0.03 ? AURIC : SKYM, Math.max(20, Math.round(lvl + hill * 8 - t))];
  }
  rawHollow(x, z) {
    const c = this.nC.fbm2(x / 380, z / 380, 4), hill = this.nH.fbm2(x / 110, z / 110, 4), a = this.nA.fbm2(x / 330, z / 330, 3), t = this.nT.fbm2(x / 360, z / 360, 3);
    const m = smooth(0.1, 0.2, a); let h = 60 + c * 64 + hill * 15;
    if (m > 0) { const p = 66 + Math.round((c + hill * 0.7 + 0.3) * 7) * 9 + this.nD.n2(x / 18, z / 18) * 1.5; h = lerp(h, p, m); } // broken terraces
    h = clamp(Math.round(h), 14, H - 34);
    return [h, m > 0.5 ? SHATTER : a < -0.17 ? TITAN : t > -0.02 ? GLOOM : WASTE];
  }
  rawMyth(x, z) {
    const c = this.nC.fbm2(x / 420, z / 420, 4) + 0.05, hill = this.nH.fbm2(x / 120, z / 120, 4), a = this.nA.fbm2(x / 350, z / 350, 3), t = this.nT.fbm2(x / 330, z / 330, 3);
    let h = 71 + c * 66 + hill * 15 * smooth(-0.12, 0.08, c); const land = smooth(-0.13, -0.02, c), pm = smooth(0.12, 0.2, a) * land, dm = smooth(0.13, 0.22, -a) * land;
    if (pm > 0) h = lerp(h, 72 + Math.round((c + hill * 0.5 + 0.25) * 6) * 6, pm); // wide marble steps
    if (dm > 0) { const w = Math.abs(this.nR.fbm2(x / 150, z / 150, 3)), rim = smooth(0.05, 0.17, w); h = lerp(h, 64 + this.nD.n2(x / 26, z / 26) * 2 + rim * (34 + hill * 26), dm); } // a chasm full of flowers
    let b = h < 60 ? INKS : pm > 0.5 ? PANTH : dm > 0.5 ? DREAM : t > -0.01 ? GOLD : STAR;
    if (b === STAR) { // craters
      const gx = Math.floor(x / 56), gz = Math.floor(z / 56), q = hash2(gx, gz, this.seed + 909); if ((q & 3) < 2) { const R = 7 + ((q >> 3) & 7), X = gx * 56 + 18 + ((q >> 7) & 15), Z = gz * 56 + 18 + ((q >> 12) & 15), d = Math.hypot(x - X, z - Z) / R; if (d < 1.35) h += d < 1 ? (d * d - 1) * R * 0.55 + 2 : (1.35 - d) * 5.7; }
    }
    if (b === INKS && this.nD.n2(x / 40, z / 40) > 0.42) h = 60 + this.nD.n2(x / 9, z / 9) * 1.5;
    return [clamp(Math.round(h), 40, H - 40), b];
  }
  chunkCols(cx, cz) {
    const k = cx * 100003 + cz; let c = this.cols.get(k);
    if (c) return c;
    c = { h: new Int16Array(256), b: new Uint8Array(256), d: this.dim === 2 ? new Int16Array(256) : null };
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { const r = this.raw(cx * 16 + x, cz * 16 + z); c.h[z + 16 * x] = r[0]; c.b[z + 16 * x] = r[1]; if (c.d) c.d[z + 16 * x] = r[2]; }
    if (this.cols.size > 900) this.cols.delete(this.cols.keys().next().value);
    this.cols.set(k, c);
    return c;
  }
  height(x, z) { return this.chunkCols(x >> 4, z >> 4).h[(z & 15) + 16 * (x & 15)]; }
  biome(x, z) { return this.chunkCols(x >> 4, z >> 4).b[(z & 15) + 16 * (x & 15)]; }
  caveMouth(x, z) { return this.nD.n2(x / 70 + 300, z / 70) > 0.28; }

  spawnPoint() {
    if (this.dim === 5) return [0, DECK + 1, 30]; if (this.dim === 6) return [Math.floor(ARRIVE.x), ARRIVE.y, Math.floor(ARRIVE.z)];
    if (this.dim === 1) { for (let r = 0; r < 500; r += 16) for (let a = 0; a < 10; a++) { const x = Math.round(Math.cos(a * 0.628) * r), z = Math.round(Math.sin(a * 0.628) * r), h = this.height(x, z); if (h > 42 && h < 80 && Math.abs(this.height(x + 5, z) - h) < 3 && Math.abs(this.height(x, z + 5) - h) < 3) return [x, h + 1, z]; } return [0, Math.max(45, this.height(0, 0)) + 1, 0]; }
    if (this.dim > 1) { for (let r = 0; r < 900; r += 14) for (let a = 0; a < 12; a++) { const x = Math.round(Math.cos(a * 0.5236) * r), z = Math.round(Math.sin(a * 0.5236) * r), h = this.height(x, z); if (h >= this.minY && h < 126 && !this.caveMouth(x, z) && [[6, 0], [-6, 0], [0, 6], [0, -6]].every(([i, k]) => Math.abs(this.height(x + i, z + k) - h) < 4)) return [x, h + 1, z]; } return [0, Math.max(90, this.height(0, 0)) + 1, 0]; }
    for (let r = 0; r < 900; r += 12) for (let a = 0; a < 16; a++) {
      const x = Math.round(Math.cos(a * 0.3927) * r), z = Math.round(Math.sin(a * 0.3927) * r);
      const b = this.biome(x, z), h = this.height(x, z);
      if ((b === MEADOW || b === ELDER || b === SILVER || b === AMBER) && h > SEA + 1 && h < 90 && !this.caveMouth(x, z)
        && Math.abs(this.height(x + 6, z) - h) < 3 && Math.abs(this.height(x, z + 6) - h) < 3) return [x, h + 1, z];
    }
    return [0, this.height(0, 0) + 1, 0];
  }

  generate(cx, cz) {
    if (this.dim === 5) { const out = new Uint16Array(256 * H); return { blocks: out, specials: buildOlympus(out, cx, cz, this.avoid) }; }
    if (this.dim === 6) { const out = new Uint16Array(256 * H); return { blocks: out, specials: buildHorizon(out, cx, cz, new Set((this.avoidRaw ?? '').split(';')), this.seed) }; }
    const out = new Uint16Array(16 * 16 * H), col = this.chunkCols(cx, cz);
    const X0 = cx * 16, Z0 = cz * 16;
    this.fillBase(out, col, X0, Z0);
    this.carve(out, col, X0, Z0);
    this.ores(out, cx, cz);
    this.plants(out, col, cx, cz);
    // trees from the neighbourhood, clipped to this chunk
    const set = (x, y, z, id, soft) => {
      x -= X0; z -= Z0;
      if (x < 0 || z < 0 || x > 15 || z > 15 || y < 1 || y >= H) return;
      const i = cidx(x, y, z);
      if (soft) { const o = out[i]; if (o !== 0 && !SOFT.has(o)) return; }
      out[i] = id;
    };
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) this.trees(cx + dx, cz + dz, set);
    const specials = this.structs.apply(cx, cz, out);
    return { blocks: out, specials };
  }

  fillBase(out, col, X0, Z0) {
    const ember = this.dim === 1; if (this.dim > 1) return this.dim === 2 ? this.fillSky(out, col, X0, Z0) : this.dim === 3 ? this.fillHollow(out, col, X0, Z0) : this.fillMyth(out, col, X0, Z0);
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      const h = col.h[z + 16 * x], b = col.b[z + 16 * x], base = H * (z + 16 * x);
      const jit = hash2(X0 + x, Z0 + z, this.seed) & 3;
      if (ember) {
        const top = b === SPIRES ? B.basalt : b === CINDER ? B.ember_grass : b === MAGMA ? (jit ? B.emberrock : B.magma) : B.ash;
        const sub = b === SPIRES ? B.basalt : b === ASHL ? B.ash : B.emberrock;
        for (let y = 0; y <= h; y++) out[base + y] = y < 2 ? B.bedrock : y === h ? top : y > h - 4 ? sub : b === SPIRES && y > 30 ? B.basalt : y < 24 + jit ? B.basalt : B.emberrock;
        for (let y = h + 1; y <= LAVA_SEA; y++) out[base + y] = B.lava;
        continue;
      }
      let top = B.grass, sub = B.dirt, depth = 3 + (jit & 1);
      switch (b) {
        case OCEAN: top = sub = h < SEA - 12 ? (jit === 0 ? B.clay : B.gravel) : B.sand; break;
        case BEACH: top = sub = B.sand; break;
        case DESERT: top = B.sand; sub = B.sand; depth = 5; break;
        case FROST: top = B.snow_grass; break;
        case MIRE: top = B.mire_grass; sub = B.mud; break;
        case AMBER: top = B.amber_grass; break;
        case GLIM: top = B.glim_grass; break;
        case PEAKS: { const line = 122 + jit * 2 + this.nD.n2((X0 + x) / 20, (Z0 + z) / 20) * 12; top = h > line ? B.snow : h > 104 + jit ? B.stone : B.grass; sub = h > line ? B.snow : B.stone; depth = 2; break; }
      }
      if (h < SEA && top !== B.sand && b !== OCEAN) top = sub = jit ? B.sand : B.clay;
      const deep = 30 + jit;
      for (let y = 0; y <= h; y++) {
        out[base + y] = y < 2 || (y < 4 && jit > y - 2) ? B.bedrock : y === h ? top : y > h - depth ? sub : b === DESERT && y > h - 12 ? B.sandstone : y < deep ? B.deepstone : B.stone;
      }
      for (let y = h + 1; y <= SEA; y++) out[base + y] = B.water;
      if (b === FROST && h < SEA) out[base + SEA] = B.ice;
    }
  }

  fillSky(out, col, X0, Z0) {
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      const q = z + 16 * x, h = col.h[q], b = col.b[q], base = H * q, jit = hash2(X0 + x, Z0 + z, this.seed) & 3;
      const cn = this.nR.fbm2((X0 + x) / 90 + 40, (Z0 + z) / 90, 3); if (cn > 0.02) { const n = 1 + Math.floor((cn - 0.02) * 14); for (let y = CLOUD_Y - (n >> 1); y < CLOUD_Y + n; y++) if (y > 1) out[base + y] = B.cloud; }
      if (!h) continue; const crag = b === CRAGS && h > 84 + jit;
      for (let y = col.d[q]; y <= h; y++) out[base + y] = y === h ? (crag ? B.skystone : B.sky_grass) : y > h - 3 - (jit & 1) && !crag ? B.sky_soil : B.skystone;
    }
  }
  fillHollow(out, col, X0, Z0) {
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      const q = z + 16 * x, h = col.h[q], b = col.b[q], base = H * q, jit = hash2(X0 + x, Z0 + z, this.seed) & 3;
      const top = h < this.sea + 1 ? B.pale_dust : b === GLOOM ? B.gloom_moss : b === SHATTER ? (jit ? B.voidstone : B.gloom_moss) : B.pale_dust, sub = b === WASTE || b === TITAN ? B.pale_dust : B.voidstone;
      for (let y = 0; y <= h; y++) out[base + y] = y < 2 ? B.bedrock : y === h ? top : y > h - 4 ? sub : B.voidstone;
      for (let y = h + 1; y <= this.sea; y++) out[base + y] = B.water;
    }
  }

  fillMyth(out, col, X0, Z0) {
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      const q = z + 16 * x, h = col.h[q], b = col.b[q], base = H * q, X = X0 + x, Z = Z0 + z, jit = hash2(X, Z, this.seed) & 3, tiled = b === PANTH && this.nD.n2(X / 22, Z / 22) + (jit - 1.5) * 0.06 > -0.05;
      const top = h <= this.sea ? B.ink_sand : b === GOLD ? B.gilt_grass : b === STAR ? B.star_grass : b === DREAM ? B.dream_grass : b === INKS ? B.ink_sand : tiled ? B.myth_tile : B.gilt_grass, sub = b === INKS || h <= this.sea ? B.ink_sand : b === STAR ? B.blankstone : tiled ? B.myth_brick : B.gilt_soil;
      for (let y = 0; y <= h; y++) out[base + y] = y < 2 ? B.bedrock : y === h ? top : y > h - 4 ? sub : y < 26 + jit || (b === INKS && y < 50) ? B.ink_stone : B.blankstone;
      for (let y = h + 1; y <= this.sea; y++) out[base + y] = B.water;
    }
  }

  // caves: noise sampled on a coarse grid then interpolated
  carve(out, col, X0, Z0) {
    const NY = H / 8 + 1, g = [new Float32Array(25 * NY), new Float32Array(25 * NY), new Float32Array(25 * NY)];
    const top = Math.min(NY - 1, 19);
    for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) for (let j = 0; j <= top; j++) {
      const x = X0 + i * 4, y = j * 8, z = Z0 + k * 4, q = j + NY * (k + 5 * i);
      g[0][q] = this.n1.n3(x / 46, y / 32, z / 46);
      g[1][q] = this.n2.n3(x / 46, y / 32, z / 46);
      g[2][q] = this.n3.n3(x / 74, y / 38, z / 74);
    }
    const lavaY = [9, 12, 0, 8, 7][this.dim], S = (a, x, y, z) => {
      const i = x >> 2, k = z >> 2, j = y >> 3, fx = (x & 3) / 4, fz = (z & 3) / 4, fy = (y & 7) / 8;
      const q = j + NY * (k + 5 * i), qx = q + NY * 5, qz = q + NY, qxz = qx + NY;
      const e = (p) => a[p] + (a[p + 1] - a[p]) * fy;
      const l0 = e(q) + (e(qx) - e(q)) * fx, l1 = e(qz) + (e(qxz) - e(qz)) * fx;
      return l0 + (l1 - l0) * fz;
    };
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      const h = col.h[z + 16 * x], base = H * (z + 16 * x);
      const wet = this.dim === 1 ? h < LAVA_SEA + 6 : h < this.sea + 3;
      const mouth = this.caveMouth(X0 + x, Z0 + z);
      const lim = wet ? h - 9 : mouth ? h : h - 5;
      for (let y = 4; y <= lim && y < 150; y++) {
        const a = S(g[0], x, y, z), b = S(g[1], x, y, z);
        const r = 0.0042 + (y < 45 ? 0.0032 : 0);
        let c = a * a + b * b < r;
        if (!c && y < 50) { const d = S(g[2], x, y, z); c = d > 0.3 + Math.max(0, y - 36) * 0.012; }
        if (c) out[base + y] = y <= lavaY ? B.lava : 0;
      }
    }
  }

  ores(out, cx, cz) {
    const r = rng(hash2(cx, cz, this.seed + 77)), host = HOST[this.dim];
    const vein = (id, size, y0, y1) => {
      let x = r() * 16, y = lerp(y0, y1, r()), z = r() * 16;
      for (let i = 0; i < size; i++) {
        const xi = x | 0, yi = y | 0, zi = z | 0;
        if (xi >= 0 && zi >= 0 && xi < 16 && zi < 16 && yi > 2 && yi < H) { const q = cidx(xi, yi, zi); if (host.includes(out[q])) out[q] = id; }
        x += (r() - 0.5) * 2.4; y += (r() - 0.5) * 2; z += (r() - 0.5) * 2.4;
      }
    };
    for (const [k, n, size, y0, y1] of ORES[this.dim]) { let c = Math.floor(n + r()); while (c-- > 0) vein(B[k], size, y0, y1); }
    if (this.dim === 0) {
      for (let i = 0; i < 3; i++) vein(B.gravel, 22, 10, 80);
      if (this.chunkCols(cx, cz).b[136] === FROST || this.chunkCols(cx, cz).b[136] === PEAKS) for (let i = 0; i < 5; i++) vein(B.frost_ore, 5, 12, 100);
    } else if (this.dim === 1) for (let i = 0; i < 5; i++) vein(B.magma, 14, 12, 90);
    // crystals and glowcaps on cave floors
    for (let i = 0; i < 26; i++) {
      const x = r.int(0, 15), z = r.int(0, 15), base = H * (z + 16 * x); let y = this.dim === 2 ? r.int(56, 130) : r.int(8, 52);
      if (out[base + y] || (this.dim === 2 && !out[base + y + 1] && y > this.chunkCols(cx, cz).h[z + 16 * x])) continue;
      while (y > 4 && !out[base + y - 1]) y--;
      const f = out[base + y - 1];
      if (y > 10 && host.includes(f)) out[base + y] = r() < 0.22 ? (this.dim === 2 ? B.sky_crystal : this.dim === 4 ? B.star_crystal : B.crystal) : this.dim === 1 ? B.ember_shoot : this.dim === 2 ? B.skybloom : this.dim === 3 ? (r() < 0.8 ? B.gloom_sprout : B.watcher) : this.dim === 4 ? (r() < 0.6 ? B.star_bloom : B.dream_lily) : r() < 0.75 ? B.glowcap : B.redcap;
    }
    // Mythcore sits at the very bottom of the Verdant Realm. It has its own dice so nothing older moves.
    if (this.dim === 0) { const q = rng(hash2(cx, cz, this.seed + 4242)); if (q() < 0.4) { const x = q.int(1, 14), y = q.int(5, 13), z = q.int(1, 14); for (let i = 0; i < 3; i++) { const j = cidx(x + (i === 1 ? 1 : 0), y + (i === 2 ? 1 : 0), z); if (host.includes(out[j])) out[j] = B.myth_ore; } } }
  }

  plants(out, col, cx, cz) {
    const r = rng(hash2(cx, cz, this.seed + 131));
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      const h = col.h[z + 16 * x], b = col.b[z + 16 * x], i = H * (z + 16 * x) + h, p = r(), q = r();
      if (!out[i] || out[i + 1]) continue;
      let id = 0;
      switch (b) {
        case MEADOW: id = p < 0.3 ? B.tall_grass : p < 0.325 ? B.bluebell : p < 0.35 ? B.sunpetal : p < 0.354 ? B.berry_bush : 0; break;
        case ELDER: id = p < 0.2 ? B.tall_grass : p < 0.32 ? B.fern : p < 0.33 ? B.redcap : p < 0.34 ? B.berry_bush : p < 0.35 ? B.bluebell : p > 0.994 ? B.mint : 0; break;
        case SILVER: id = p < 0.24 ? B.tall_grass : p < 0.3 ? B.bluebell : p < 0.306 ? B.berry_bush : p > 0.99 ? B.mint : 0; break;
        case AMBER: id = p < 0.26 ? B.amber_tuft : p < 0.28 ? B.sunpetal : p < 0.29 ? B.redcap : 0; break;
        case GLIM: id = p < 0.12 ? B.glowcap : p < 0.2 ? B.fern : p < 0.23 ? B.bluebell : p < 0.236 ? B.crystal : 0; break;
        case FROST: id = p < 0.03 ? B.frostbloom : p < 0.05 ? B.fern : 0; break;
        case MIRE: id = p < 0.2 ? B.reeds : p < 0.32 ? B.tall_grass : p < 0.35 ? B.redcap : p < 0.36 ? B.glowcap : p > 0.985 ? B.nightshade : 0; break;
        case DESERT: id = p < 0.012 ? B.deadbush : p < 0.018 ? B.cactus : 0;
          if (id === B.cactus) { const n = 2 + (q * 2 | 0); for (let k = 1; k <= n; k++) out[i + k] = id; continue; } break;
        case PEAKS: id = out[i] === B.grass && p < 0.15 ? B.tall_grass : 0; break;
        case ASHL: id = p < 0.05 ? B.ashweed : 0; break;
        case CINDER: id = p < 0.16 ? B.ember_shoot : p < 0.26 ? B.ashweed : p > 0.985 ? B.fire_lily : 0; break;
        case SKYM: id = out[i] !== B.sky_grass ? 0 : p < 0.2 ? B.gold_tuft : p < 0.24 ? B.skybloom : p < 0.25 ? B.sunpetal : p < 0.254 ? B.berry_bush : 0; break;
        case AURIC: id = out[i] !== B.sky_grass ? 0 : p < 0.12 ? B.gold_tuft : p < 0.2 ? B.skybloom : p < 0.206 ? B.mint : 0; break;
        case CRAGS: id = p < 0.012 ? B.sky_crystal : p < 0.05 && out[i] === B.sky_grass ? B.gold_tuft : 0; break;
        case WASTE: id = p < 0.06 ? B.dead_reed : p < 0.064 ? B.watcher : 0; break;
        case GLOOM: id = p < 0.2 ? B.gloom_sprout : p < 0.21 ? B.watcher : p < 0.218 ? B.nightshade : 0; break;
        case TITAN: id = p < 0.03 ? B.dead_reed : p < 0.034 ? B.bone_block : 0; break;
        case GOLD: id = p < 0.24 ? B.gilt_tuft : p < 0.27 ? B.dawnbell : p < 0.275 ? B.berry_bush : p > 0.994 ? B.mint : 0; break;
        case INKS: id = h > this.sea && p < 0.1 ? B.ink_reed : 0; break;
        case STAR: id = p < 0.06 ? B.star_bloom : p < 0.12 ? B.gilt_tuft : p < 0.132 ? B.star_crystal : 0; break;
        case PANTH: id = out[i] === B.gilt_grass ? (p < 0.3 ? B.gilt_tuft : p < 0.34 ? B.dawnbell : 0) : p < 0.01 ? B.dawnbell : 0; break;
        case DREAM: id = p < 0.16 ? B.dream_lily : p < 0.2 ? B.fern : p < 0.215 ? B.star_bloom : p > 0.99 ? B.nightshade : 0; break;
        case SHATTER: id = p < 0.03 ? B.gloom_sprout : p < 0.036 ? B.crystal : 0; break;
      }
      if (id) out[i + 1] = id;
    }
  }

  trees(cx, cz, set) {
    const r = rng(hash2(cx, cz, this.seed + 303)), mid = this.chunkCols(cx, cz).b[136];
    const n = { [ELDER]: 8, [SILVER]: 7, [AMBER]: 6, [MEADOW]: r() < 0.35 ? 1 : 0, [FROST]: 4, [MIRE]: 4, [GLIM]: 5, [PEAKS]: 2, [CINDER]: 6, [SKYM]: 1, [AURIC]: 7, [CRAGS]: 1, [GLOOM]: 5, [TITAN]: this.dim === 3 && r() < 0.5 ? 1 : 0, [WASTE]: this.dim === 3 && r() < 0.12 ? 1 : 0, [GOLD]: 5, [STAR]: this.dim === 4 && r() < 0.45 ? 1 : 0, [PANTH]: 2, [DREAM]: 4, [INKS]: this.dim === 4 && r() < 0.35 ? 1 : 0 }[mid] ?? 0;
    for (let i = 0; i < n; i++) {
      const x = cx * 16 + r.int(0, 15), z = cz * 16 + r.int(0, 15), s = rng(hash2(x, z, this.seed));
      const b = this.biome(x, z), h = this.height(x, z);
      if (this.caveMouth(x, z) || (this.dim === 1 ? h < LAVA_SEA + 2 : (h < this.sea && b !== INKS) || !h) || this.structs.blocked(x, z)) continue;
      if (b === ELDER || b === MEADOW) (s() < 0.14 ? bigOak : oak)(set, s, x, h, z, 'oak');
      else if (b === SILVER) tall(set, s, x, h, z, 'silver');
      else if (b === AMBER) (s() < 0.1 ? bigOak : oak)(set, s, x, h, z, 'amber');
      else if (b === FROST || (b === PEAKS && h < 112)) pine(set, s, x, h, z);
      else if (b === MIRE) mireTree(set, s, x, h, z);
      else if (b === GLIM) glimTree(set, s, x, h, z);
      else if (b === CINDER) charTree(set, s, x, h, z);
      else if (b === SKYM || b === AURIC) (s() < 0.18 ? bigOak : s() < 0.4 ? oak : tall)(set, s, x, h, z, 'auric');
      else if (b === CRAGS) { const n = s.int(3, 8); for (let y = 0; y <= n; y++) for (const [i, k, f] of [[0, 0, 1], [1, 0, 0.6], [0, 1, 0.45], [-1, 0, 0.3]]) if (y <= n * f) set(x + i, h + y, z + k, y > n * f - 1 && f === 1 ? B.storm_glow : B.skystone); }
      else if (b === GLOOM) gloomTree(set, s, x, h, z);
      else if (b === GOLD) (s() < 0.07 ? giantTree : s() < 0.4 ? bigOak : oak)(set, s, x, h, z, 'dawn');
      else if (b === DREAM) (s() < 0.34 ? giantBloom : s() < 0.5 ? glimLike : tall)(set, s, x, h, z, 'dream');
      else if (b === STAR) starShard(set, s, x, h, z);
      else if (b === PANTH) ruin(set, s, x, h, z);
      else if (b === INKS) inkSpire(set, s, x, h, z);
      else if (b === TITAN || b === WASTE) (b === WASTE && s() < 0.6 ? deadTree : ribs)(set, s, x, h, z);
    }
  }
}
const SOFT = new Set([B.tall_grass, B.fern, B.amber_tuft, B.bluebell, B.sunpetal, B.redcap, B.reeds, B.ember_shoot, B.ashweed, B.berry_bush, B.glowcap, B.frostbloom, B.mint, B.fire_lily, B.nightshade, B.skybloom, B.gold_tuft, B.gloom_sprout, B.watcher, B.dead_reed, B.gilt_tuft, B.dawnbell, B.star_bloom, B.dream_lily, B.ink_reed]);

function blob(set, s, x, y, z, rx, ry, id, hole = 0.12) {
  const R = Math.ceil(rx), Y = Math.ceil(ry);
  for (let i = -R; i <= R; i++) for (let j = -Y; j <= Y; j++) for (let k = -R; k <= R; k++) {
    const d = (i * i + k * k) / (rx * rx) + (j * j) / (ry * ry);
    if (d < 1 && !(d > 0.62 && s() < hole * 3)) set(x + i, y + j, z + k, id, true);
  }
}
function line(set, x0, y0, z0, x1, y1, z1, id) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0))) || 1;
  for (let i = 0; i <= n; i++) set(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), Math.round(lerp(z0, z1, i / n)), id);
}
function oak(set, s, x, h, z, w) {
  const t = 5 + s.int(0, 3), L = B[w + '_leaves'], G = B[w + '_log'];
  blob(set, s, x, h + t, z, 2.9, 2.1, L);
  blob(set, s, x + s.int(-1, 1), h + t + 1, z + s.int(-1, 1), 2.1, 1.9, L);
  for (let y = 1; y <= t; y++) set(x, h + y, z, G);
}
function bigOak(set, s, x, h, z, w) {
  const t = 14 + s.int(0, 6), L = B[w + '_leaves'], G = B[w + '_log'];
  const tips = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + s(), l = 4 + s() * 2.4; tips.push([x + Math.cos(a) * l, h + t - 5 + s() * 5, z + Math.sin(a) * l]); }
  for (const p of tips) blob(set, s, Math.round(p[0]), Math.round(p[1]) + 1, Math.round(p[2]), 3.3, 2.3, L);
  blob(set, s, x, h + t + 2, z, 4.6, 3.1, L);
  for (let y = 0; y <= t; y++) for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) set(x + i, h + y, z + k, G);
  for (const p of tips) line(set, x, h + t - 7, z, p[0], p[1], p[2], G);
  for (const [i, k] of [[-1, 0], [2, 1], [0, 2], [1, -1]]) { const n = s.int(1, 3); for (let y = -2; y <= n; y++) set(x + i, h + y, z + k, G); }
}
function tall(set, s, x, h, z, w) {
  const t = 8 + s.int(0, 5), L = B[w + '_leaves'];
  for (let y = 3; y <= t + 2; y += 2) blob(set, s, x, h + y + 1, z, 1.4 + 1.3 * Math.sin((y / (t + 2)) * 3.0), 1.7, L);
  for (let y = 1; y <= t; y++) set(x, h + y, z, B[w + '_log']);
}
function pine(set, s, x, h, z) {
  const t = 9 + s.int(0, 7);
  for (let y = 3; y <= t; y++) {
    const f = 1 - (y - 3) / (t - 2), r = (y % 3 === 0 ? 3.6 : y % 3 === 1 ? 2.6 : 1.7) * f + 0.5;
    for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) if (i * i + k * k <= r * r) {
      set(x + i, h + y, z + k, B.pine_leaves, true);
      if (y % 3 === 0 && s() < 0.7 && i * i + k * k > (r - 1.4) * (r - 1.4)) set(x + i, h + y + 1, z + k, B.snow, true);
    }
  }
  set(x, h + t + 1, z, B.pine_leaves, true); set(x, h + t + 2, z, B.snow, true);
  for (let y = 1; y <= t; y++) set(x, h + y, z, B.pine_log);
}
function mireTree(set, s, x, h, z) {
  const t = 7 + s.int(0, 4), G = B.mire_log, L = B.mire_leaves;
  blob(set, s, x, h + t + 1, z, 4.2, 1.9, L, 0.2);
  for (let i = 0; i < 16; i++) { const a = s() * 6.28, r = 2 + s() * 2.2, X = Math.round(x + Math.cos(a) * r), Z = Math.round(z + Math.sin(a) * r), n = s.int(1, 4); for (let y = 0; y < n; y++) set(X, h + t - y, Z, L, true); }
  for (let y = 1; y <= t; y++) set(x, h + y, z, G);
  for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (s() < 0.8) for (let y = -2; y <= s.int(0, 2); y++) set(x + i, h + y, z + k, G);
}
function glimTree(set, s, x, h, z) {
  const t = 9 + s.int(0, 6), c = s() * 6.28, dx = Math.cos(c) * 2.4, dz = Math.sin(c) * 2.4;
  const X = Math.round(x + dx), Z = Math.round(z + dz);
  blob(set, s, X, h + t + 1, Z, 4.3, 1.8, B.glim_leaves, 0.06);
  blob(set, s, X, h + t + 3, Z, 2.7, 1.5, B.glim_leaves, 0.06);
  for (let i = 0; i < 9; i++) { const a = s() * 6.28, n = s.int(1, 4); for (let y = 0; y < n; y++) set(Math.round(X + Math.cos(a) * 3.6), h + t - y, Math.round(Z + Math.sin(a) * 3.6), B.glim_leaves, true); }
  line(set, x, h + 1, z, x, h + (t >> 1), z, B.glim_log); line(set, x, h + (t >> 1), z, X, h + t + 1, Z, B.glim_log);
}
function charTree(set, s, x, h, z) {
  const t = 6 + s.int(0, 6);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + s() * 1.2, l = 2 + s() * 2.6, X = Math.round(x + Math.cos(a) * l), Y = h + t - 2 + s.int(0, 4), Z = Math.round(z + Math.sin(a) * l);
    if (s() < 0.75) blob(set, s, X, Y + 1, Z, 1.9, 1.4, B.ember_leaves, 0.25);
    line(set, x, h + t - 3, z, X, Y, Z, B.char_log);
  }
  for (let y = 0; y <= t; y++) set(x, h + y, z, B.char_log);
}

function gloomTree(set, s, x, h, z) {
  const t = 7 + s.int(0, 9), R = 3 + s() * 2.4;
  for (let i = -6; i <= 6; i++) for (let k = -6; k <= 6; k++) {
    const d = Math.hypot(i, k); if (d > R + 0.4) continue; const y = h + t + 2 - Math.round((d * d) / (R * 1.6));
    set(x + i, y, z + k, B.gloom_leaves, true); if (d > R - 1) set(x + i, y - 1, z + k, B.gloom_leaves, true);
    if (d > R - 0.5 && s() < 0.3) for (let j = 2; j < 2 + s.int(1, 4); j++) set(x + i, y - j, z + k, B.gloom_leaves, true);
  }
  const f = t > 11 ? 1 : 0; for (let y = 0; y <= t + (f ? 0 : 1); y++) for (let i = 0; i <= f; i++) for (let k = 0; k <= f; k++) set(x + i, h + y, z + k, B.gloom_log);
}
// a dead giant, one rib at a time
function ribs(set, s, x, h, z) {
  const R = 6 + s() * 5, a = s() * 3.14, cx = Math.cos(a), cz = Math.sin(a), H2 = R * (1.2 + s() * 0.5);
  for (const m of [-1, 1]) for (let i = 0; i <= 26; i++) { const u = (i / 26) * (m > 0 ? 1.42 : 1.2 + s() * 0.02), r = Math.cos(u) * R * m, y = h - 1 + Math.sin(u) * H2; for (let q = 0; q < (i < 12 ? 2 : 1); q++) set(Math.round(x + cx * r - cz * q), Math.round(y), Math.round(z + cz * r + cx * q), B.old_bone); }
  line(set, x - cz * 4, h, z + cx * 4, x + cz * 4, h, z - cx * 4, B.old_bone);
}
// a golden tree the size of a tower
function giantTree(set, s, x, h, z) {
  const t = 26 + s.int(0, 8), L = B.dawn_leaves, G = B.dawn_log, n = 7; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + s(), l = 5 + s() * 4, y = h + t - 9 + s() * 9, X = Math.round(x + Math.cos(a) * l), Z = Math.round(z + Math.sin(a) * l); blob(set, s, X, Math.round(y) + 1, Z, 4.6, 3, L, 0.08); line(set, x, h + t - 12, z, X, Math.round(y), Z, G); for (let k = 0; k < 5; k++) { const q = s() * 6.28, m = s.int(2, 6); for (let j = 0; j < m; j++) set(Math.round(X + Math.cos(q) * 3.6), Math.round(y) - 1 - j, Math.round(Z + Math.sin(q) * 3.6), j === m - 1 && k === 0 ? B.lamp_yellow : L, true); } }
  blob(set, s, x, h + t + 1, z, 7, 4.2, L, 0.06);
  for (let y = -1; y <= t; y++) { const w = y < 3 ? 2 : 1; for (let i = -w; i <= w; i++) for (let k = -w; k <= w; k++) if (Math.abs(i) + Math.abs(k) < w * 2) set(x + i, h + y, z + k, G); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + s() * 0.5; for (let q = 2; q < 7; q++) { const Y = Math.max(0, 3 - (q - 2)); for (let j = -2; j <= Y; j++) set(Math.round(x + Math.cos(a) * q), h + j, Math.round(z + Math.sin(a) * q), G); } }
}
// a flower you can stand under
function giantBloom(set, s, x, h, z) {
  const t = 10 + s.int(0, 9), a = s() * 6.28, X = Math.round(x + Math.cos(a) * 2), Z = Math.round(z + Math.sin(a) * 2), Y = h + t, R = 5 + s() * 2; line(set, x, h, z, x, h + (t >> 1), z, B.dream_log); line(set, x, h + (t >> 1), z, X, Y, Z, B.dream_log);
  for (let i = -8; i <= 8; i++) for (let k = -8; k <= 8; k++) { const d = Math.hypot(i, k), q = Math.atan2(k, i), lobe = R * (0.62 + 0.38 * Math.abs(Math.cos(q * 2.5 + a))); if (d > lobe) continue; set(X + i, Y + 1 + Math.round((d * d) / (R * 1.9)), Z + k, d < 1.8 ? B.lamp_yellow : B.dream_leaves, d >= 1.8); }
  for (const q of [0.33, 0.6]) { const b = a + q * 9; for (let i = 1; i < 4; i++) for (const w of [0, 1]) set(Math.round(x + Math.cos(b) * i + (w ? Math.sin(b) : 0)), h + Math.round(t * q) + (i > 2 ? 0 : 1), Math.round(z + Math.sin(b) * i - (w ? Math.cos(b) : 0)), B.dream_leaves, true); }
}
function glimLike(set, s, x, h, z) { const t = 8 + s.int(0, 5); blob(set, s, x, h + t + 1, z, 4.4, 2, B.dream_leaves, 0.1); for (let i = 0; i < 14; i++) { const a = s() * 6.28, r = 2 + s() * 2.2, n = s.int(2, 6); for (let y = 0; y < n; y++) set(Math.round(x + Math.cos(a) * r), h + t - y, Math.round(z + Math.sin(a) * r), B.dream_leaves, true); } for (let y = 1; y <= t; y++) set(x, h + y, z, B.dream_log); }
// a splinter of a star, still leaning the way it fell
function starShard(set, s, x, h, z) { const n = 5 + s.int(0, 9), a = s() * 6.28, q = 0.25 + s() * 0.35; for (let y = -2; y <= n; y++) { const r = 1.7 * (1 - y / (n + 1)) + 0.2, X = x + Math.cos(a) * y * q, Z = z + Math.sin(a) * y * q; for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) if (Math.abs(i) + Math.abs(k) <= r * 1.3) set(Math.round(X) + i, h + y, Math.round(Z) + k, B.star_rock); } for (let i = 0; i < 5; i++) { const b = s() * 6.28, d = 2 + s() * 3; set(Math.round(x + Math.cos(b) * d), h + 1, Math.round(z + Math.sin(b) * d), B.star_crystal, true); } }
// columns, arches and steps of a temple nobody finished telling
function ruin(set, s, x, h, z) {
  const k = s(), C = (X, Z, n) => { set(X, h, Z, B.myth_brick); for (let y = 1; y <= n; y++) set(X, h + y, Z, B.myth_pillar); };
  if (k < 0.45) { const n = 3 + s.int(0, 9); C(x, z, n); if (n > 8) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) set(x + i, h + n + 1, z + j, i || j ? B.myth_slab : B.myth_brick); }
  else if (k < 0.75) { const n = 7 + s.int(0, 5), w = 5, d = s() < 0.5, whole = s() < 0.6; for (const m of [0, w]) C(x + (d ? m : 0), z + (d ? 0 : m), n); for (let i = -1; i <= w + 1; i++) if (whole || i < 3) { set(x + (d ? i : 0), h + n + 1, z + (d ? 0 : i), B.myth_brick); set(x + (d ? i : 0), h + n + 2, z + (d ? 0 : i), i % 2 ? B.myth_slab : B.gilded_marble); } }
  else { const l = 5 + s.int(0, 5), a = s() < 0.5; for (let i = 0; i < l; i++) if (i % 4 !== 3) set(x + (a ? i : 0), h + 1, z + (a ? 0 : i), B.myth_pillar); set(x, h + 1, z + (a ? 1 : 0), B.myth_glow); }
}
function inkSpire(set, s, x, h, z) { const n = 14 + s.int(0, 16) + Math.max(0, 58 - h), a = s() * 6.28; for (let y = -2; y <= n; y++) { const u = y / n, r = 2.6 * (1 - u) + 0.3, X = Math.round(x + Math.cos(a) * u * u * 5), Z = Math.round(z + Math.sin(a) * u * u * 5); for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) if (i * i + k * k <= r * r) set(X + i, h + y, Z + k, y > n - 3 ? B.ink_glow : B.ink_stone); } }
function deadTree(set, s, x, h, z) { const t = 4 + s.int(0, 4); for (let y = 0; y <= t; y++) set(x, h + y, z, B.old_bone); for (let i = 0; i < 3; i++) { const a = i * 2.1 + s(), l = 2 + s() * 2; line(set, x, h + t - 1, z, x + Math.cos(a) * l, h + t + s.int(0, 2), z + Math.sin(a) * l, B.old_bone); } }

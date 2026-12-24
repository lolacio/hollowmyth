// The living world: who wanders where, packs and herds, wars between creatures, and the twelve Terrors that walk the map.
import { H } from './blocks.js';
import { BIOMES } from './worldgen.js';
import { MOBS, SPAWNS } from './mobs.js';
import { RIVALS, TERRORS, TERROR_DIM } from './horde.js';
import { clamp, rng } from './noise.js';

// how far a Terror stays from your base: it appears no closer than FAR and never walks closer than NEAR
export const FAR = 200, NEAR = 100;
const DAY = 1200, NAMES = (v) => (typeof v === 'number' ? BIOMES[v].key : v);
const PASSIVE = ['day', 'emberDay', 'skyDay', 'hollowDay', 'mythDay'], FOES = ['night', 'ember', 'sky', 'hollow', 'myth'], CAVES = ['cave', 'emberCave', 'skyCave', 'hollowCave', 'mythCave'];
const pick = (L) => { let s = L.reduce((q, l) => q + l[1], 0) * Math.random(); for (const l of L) if ((s -= l[1]) <= 0) return l[0]; return L[0][0]; };

const W = {
  get crowd() { return this.opts.crowd ?? 1; },
  get mobCap() { return Math.round(26 + 28 * this.crowd); },
  naturalSpawn() {
    if (this.dim > 4) return; const P = this.player, W = this.world, c = this.crowd; if (P.dead || this.boss || this.trial || !c || (this.creative && !this.opts.spawns)) return; if (this.mobs.length >= this.mobCap) return;
    if (this.dim === 0 && !this.cave && !this.creative && this.flock()) return;
    let foes = 0, pas = 0; for (const m of this.mobs) { if (m.dead || m.D.folk || m.src || m.D.terror) continue; if (m.D.passive) pas++; else foes++; }
    const storm = this.wxFoes(), cap = this.diff.cap * 1.7 * c, calm = this.dim === 0 && !this.night && !this.cave;
    if (!this.cave && foes < cap - 7 && Math.random() < 0.011 * c && this.clock > 200) if (this.skirmish()) return;
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * 6.283, r = (this.cave ? 20 : 28) + Math.random() * 24, x = Math.floor(P.x + Math.cos(a) * r) + 0.5, z = Math.floor(P.z + Math.sin(a) * r) + 0.5; if (!W.ready(Math.floor(x), Math.floor(z))) continue; const bk = NAMES(W.gen.biome(Math.floor(x), Math.floor(z))); let list, y;
      if (this.cave) {
        if (foes >= cap * 0.75) return; y = this.floor(x, P.y + Math.random() * 12 - 4, z); const L = this.dim === 0 && y < 34 ? SPAWNS.deep : SPAWNS[CAVES[this.dim]] ?? SPAWNS.sky[bk]; list = Array.isArray(L) ? L : L?.[bk];
        const l = W.light(x, y + 0.5, z, this.lv); if (Math.max(l.x, l.y, l.z) > 0.42 || l.w > 0.2) continue;
      } else {
        y = W.surface(Math.floor(x), Math.floor(z), Math.min(H - 2, Math.floor(P.y) + 40)); if (this.dim === 2 && y < 20) continue; if (W.block(Math.floor(x), y, Math.floor(z)).liquid || W.block(Math.floor(x), y - 1, Math.floor(z)).liquid) continue;
        if (pas < (this.dim === 0 || this.dim === 2 ? 13 : 7) * c && Math.random() < (calm ? 0.62 : 0.3)) list = SPAWNS[PASSIVE[this.dim]]?.[bk];
        if (!list?.length) { if (calm) { if (foes >= (storm ? 9 : 7) * c || Math.random() > (P.level < 4 ? 0.12 : 0.3) * (storm ? 1.6 : 1)) continue; list = storm && Math.random() < 0.7 ? storm : SPAWNS.dayFoe[bk]; } else { if (foes >= cap * (this.dim ? 0.85 : 1) || (this.dim && Math.random() < 0.4)) return; list = storm && Math.random() < 0.45 ? storm : SPAWNS[FOES[this.dim]][bk]; if (!this.dim) { const l = W.light(x, y + 0.5, z, this.lv); if (Math.max(l.x, l.y, l.z) > 0.5) continue; } } }
      }
      if (!list?.length) continue; const k = this.variety(list), D = MOBS[k]; if (P.level < 5 && this.clock < DAY * 0.9 && k === 'revenant') continue; if (this.cave && D.passive && pas >= 6 * c) continue; if (!this.fits(x, y, z, D.h, D.w)) continue; if (!D.passive && this.safeAt(x, z)) continue; if (this.group(k, x, y, z).length) (this.lately = [k, ...(this.lately ?? [])]).length = Math.min(6, this.lately.length); return;
    }
  },
  // the same face twice in a row is rare: whatever came lately, or is still around, waits its turn
  variety(list) { const n = {}; for (const m of this.mobs) if (!m.dead && !m.gone) n[m.key] = 1; const L = this.lately ?? []; return pick(list.map(([k, w]) => { const i = L.indexOf(k); return [k, w * (n[k] ? 0.3 : 1) * (i < 0 ? 1 : 0.1 + i * 0.14)]; })); },
  // there is always a flock within a short walk: until you own a bed it comes quickly, later now and then
  flock() {
    const P = this.player, W = this.world; let n = 0; for (const m of this.mobs) if (m.key === 'sheep' && !m.dead && !m.gone) n++; if (n >= (this.log.bed ? 3 : 5) || this.clock < (this.flockAt ?? 0)) return false;
    for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, r = 24 + Math.random() * 18, x = Math.floor(P.x + Math.cos(a) * r) + 0.5, z = Math.floor(P.z + Math.sin(a) * r) + 0.5; if (!W.ready(Math.floor(x), Math.floor(z)) || !SPAWNS.day[NAMES(W.gen.biome(Math.floor(x), Math.floor(z)))]?.some((l) => l[0] === 'sheep')) continue; const y = W.surface(Math.floor(x), Math.floor(z)), b = W.block(Math.floor(x), y - 1, Math.floor(z)); if (b.liquid || b.key.endsWith('_leaves') || W.block(Math.floor(x), y, Math.floor(z)).liquid || !this.fits(x, y, z, 1.15, 0.9)) continue; if (this.group('sheep', x, y, z).length) { this.flockAt = this.clock + (this.log.bed ? 150 : 25); return true; } }
    return false;
  },
  safeAt(x, z, r = 14) { if (this.log.bed && this.log.bed.dim === this.dim && Math.hypot(this.log.bed.x - x, this.log.bed.z - z) < 10) return true; return this.log.ways.some((q) => q.dim === this.dim && Math.hypot(q.x - x, q.z - z) < r); },
  // a pack or a herd, or one alone. The first one leads and the rest keep close to it
  group(k, x, y, z, o = {}) {
    const D = MOBS[k], P = this.player, R = D.pack ?? (D.herd ? [2, 5] : D.passive && !D.big ? [1, 2] : [1, 1]), n = o.n ?? Math.round(R[0] + Math.random() * (R[1] - R[0])), pack = { m: [] }, up = D.fly && D.passive ? (D.big ? 16 : 5) : D.fly ? 1.5 : 0;
    for (let i = 0; i < n; i++) { let X = x, Z = z, Y = y; if (i) { let ok = 0; for (let t = 0; t < 5 && !ok; t++) { const a = Math.random() * 6.283, r = D.w + 1 + Math.random() * (2 + n * 0.7); X = x + Math.cos(a) * r; Z = z + Math.sin(a) * r; Y = this.floor(X, y + 2.5, Z); ok = Math.abs(Y - y) < 4 && this.fits(X, Y, Z, D.h, D.w); } if (!ok) continue; }
      const m = this.spawn(k, X, Y + up, Z, { champ: !D.passive && !i && P.level > 7 && Math.random() < 0.05 + this.myth * 0.015 }); if (!m) break; m.yaw = o.yaw ?? m.yaw; m.pack = pack; pack.m.push(m); } return pack.m;
  },
  // two sides that hate each other meet, and you happen to be near
  skirmish(force) {
    if (this.dim > 4) return;    const P = this.player, W = this.world; for (let t = 0; t < 8; t++) {
      const a = Math.random() * 6.283, r = 30 + Math.random() * 12, x = Math.floor(P.x + Math.cos(a) * r) + 0.5, z = Math.floor(P.z + Math.sin(a) * r) + 0.5; if (!W.ready(Math.floor(x), Math.floor(z)) || this.safeAt(x, z, 24)) continue; const bk = NAMES(W.gen.biome(Math.floor(x), Math.floor(z))), L = (this.dim ? SPAWNS[FOES[this.dim]][bk] : [...(SPAWNS.dayFoe[bk] ?? []), ...(SPAWNS.night[bk] ?? [])]) ?? [], ks = [...new Set(L.map((l) => l[0]))].filter((k) => MOBS[k].side && !MOBS[k].neutral && MOBS[k].hp < 2200);
      const pairs = ks.flatMap((p) => ks.filter((q) => p < q && RIVALS[MOBS[p].side]?.includes(MOBS[q].side)).map((q) => [p, q])); if (!pairs.length) continue; const [p, q] = pairs[(Math.random() * pairs.length) | 0], y = W.surface(Math.floor(x), Math.floor(z)); if (this.dim === 2 && y < 20) continue; const b = Math.random() * 6.283, X = x + Math.cos(b) * 9, Z = z + Math.sin(b) * 9, Y = W.surface(Math.floor(X), Math.floor(Z)); if (Math.abs(Y - y) > 4 || !this.fits(x, y, z, MOBS[p].h, MOBS[p].w) || !this.fits(X, Y, Z, MOBS[q].h, MOBS[q].w) || W.block(Math.floor(x), y - 1, Math.floor(z)).liquid || W.block(Math.floor(X), Y - 1, Math.floor(Z)).liquid) continue;
      const strength = (k, n) => MOBS[k].hp * MOBS[k].dmg * n * n, np = Math.max(1, MOBS[p].pack ? 3 : 1), nq = clamp(Math.round(Math.sqrt(strength(p, np) / strength(q, 1))), 1, 5), A = this.group(p, x, y, z, { n: np }), C = this.group(q, X, Y, Z, { n: nq }); if (!A.length || !C.length) return true; A.forEach((m, i) => (m.foe = C[i % C.length])); C.forEach((m, i) => (m.foe = A[i % A.length])); return true;
    } return false;
  },
  // push a body around without letting it into walls
  drag(e, vx, vz, dt) { const b = { x: e.x, y: e.y, z: e.z, vx, vy: 0, vz, w: e.w, h: e.h, ground: e.ground }; this.world.move(b, dt, 0.6); e.x = b.x; e.z = b.z; e.y = Math.max(e.y, b.y); },

  // ---- Terrors. Each has a place on the map even while you are far away, and drifts through its own lands
  runTerrors() {
    if (this.dim > 4) return;    if (this.creative && !this.opts.spawns) return; const P = this.player, W = this.world, L = (this.log.terrors ??= {}); this.tlive ??= {};
    for (const k of TERRORS) {
      if (TERROR_DIM[k] !== this.dim) continue; const D = MOBS[k]; let t = L[k]; const m = this.tlive[k];
      if (m) { if (m.gone || m.dead) { this.tlive[k] = null; if (!m.dead && t) { t.x = m.x; t.z = m.z; } } else { t.x = m.x; t.z = m.z; if (m.aggro) t.met = this.clock; if ((D.night && !this.night && !m.aggro) || Math.hypot(m.x - P.x, m.z - P.z) > 150) m.gone = true; } continue; }
      if (t?.dead) { if (this.clock - t.dead < DAY * 5) continue; t = L[k] = null; }
      if (!t) { const q = this.placeTerror(k, t === null ? 300 : 170, t === null ? 700 : 460); if (!q) continue; t = L[k] = { x: Math.round(q[0]), z: Math.round(q[1]) }; }
      // one that you track or have fought lately stays where it is, the others follow you through the world
      const d = Math.hypot(t.x - P.x, t.z - P.z), move = (lo, hi) => { const q = this.placeTerror(k, lo, hi); if (q) { t.x = Math.round(q[0]); t.z = Math.round(q[1]); t.miss = 0; } }; if (d > (this.tracking('mob:' + k) ? Infinity : t.met !== undefined && this.clock - t.met < DAY * 3 ? 2500 : 850)) { move(260, 560); continue; }
      const own = (x, z) => D.lands.includes(NAMES(W.gen.biome(Math.floor(x), Math.floor(z)))), b = this.baseAt(t.x, t.z); if (b && b.d < FAR + 5) { const l = b.d || 1; t.x += b.d ? ((t.x - b.x) / l) * 5 : 5; t.z += ((t.z - b.z) / l) * 5; continue; }
      t.a = (t.a ?? Math.random() * 6.28) + (Math.random() - 0.5) * 0.3; const nx = t.x + Math.cos(t.a) * 1.1, nz = t.z + Math.sin(t.a) * 1.1; if ((own(nx, nz) || !own(t.x, t.z)) && this.baseD(nx, nz) > FAR + 5) { t.x = nx; t.z = nz; } else t.a += 2.2;
      if (d > 122 || this.boss || this.trial || (D.night && !this.night)) continue; let seen = 0, q = null; for (let i = 0; i < 18; i++) { const x = Math.floor(t.x + (Math.random() - 0.5) * i * 6) + 0.5, z = Math.floor(t.z + (Math.random() - 0.5) * i * 6) + 0.5; if (!W.ready(Math.floor(x), Math.floor(z))) continue; seen++; if (Math.hypot(x - P.x, z - P.z) < 28 || this.safeAt(x, z, 40) || this.baseD(x, z) < FAR) continue; const y = W.surface(Math.floor(x), Math.floor(z)); if (W.block(Math.floor(x), y - 1, Math.floor(z)).liquid || !this.fits(x, y + 0.6, z, D.h, D.w)) continue; q = this.spawn(k, x, y + 0.7, z); if (q) { this.tlive[k] = q; q.keep = 1; t.miss = 0; } else seen = 0; break; }
      // no room for it here: it moves on, so that the compass never points at an empty place
      if (!q && seen > 9 && (t.miss = (t.miss ?? 0) + 1) > 5) move(180, 480);
    }
  },
  // your base: the bed you wake up in and every Home marker on your map. Without either, the place where the world began
  bases() { const L = this.log, o = (L.pins ?? []).filter((p) => p.i === 'home' && p.dim === this.dim).map((p) => [p.x, p.z]); if (L.bed?.dim === this.dim) o.push([L.bed.x, L.bed.z]); if (!o.length && !this.dim && !L.bed && this.home) o.push([this.home[0], this.home[2]]); return o; },
  baseAt(x, z) { let b = null; for (const [i, j] of this.bases()) { const d = Math.hypot(x - i, z - j); if (!b || d < b.d) b = { x: i, z: j, d }; } return b; },
  baseD(x, z) { return this.baseAt(x, z)?.d ?? Infinity; },
  // a Terror stops at the edge of your lands, and lets go of you once you are inside
  fence(m, ox, oz) {
    const b = this.baseAt(m.x, m.z); if (!b || b.d > 260) return; const P = this.player, home = this.baseD(P.x, P.z) < NEAR; if (b.d < NEAR && b.d < Math.hypot(ox - b.x, oz - b.z)) { m.x = ox; m.z = oz; m.vx = m.vz = 0; }
    if (home) { m.seen = Math.min(m.seen, 0); if (m.aggro) { m.aggro = false; m.atk = null; m.clearMarks(); m.state = 'walk'; m.away = 8; if ((this.fenceT ?? -99) < this.clock - 20) { this.fenceT = this.clock; this.ui.toast(`${m.D.name.split(',')[0]} will not follow you home`); } } }
    if (b.d < NEAR + 8 && !m.aggro && !(m.away > 1)) { m.away = 4; m.foe = null; } if (m.away > 0) m.dir = Math.atan2(-(m.x - b.x), -(m.z - b.z));
  },
  // when you die, everything around you stays there until you come back
  leaveBehind() {
    const A = (this.log.left ??= []), ids = new Map(), n = (v) => Math.round(v * 100) / 100; for (const m of this.mobs) { if (m.dead || m.gone || m.D.terror || m.D.boss || m.D.folk || m.owner || m.src || m.trial || m.life || m === this.boss?.m) continue; const r = { k: m.key, d: this.dim, x: n(m.x), y: n(m.y), z: n(m.z), h: n(m.hp / m.maxHp), t: Math.round(this.clock) }; if (m.o.champ) r.c = 1; if (m.o.scale) r.s = m.o.scale; if (m.o.boost) r.b = m.o.boost; if (m.keep) r.keep = 1; if (m.loot) r.l = m.loot; if (m.fed) r.f = m.fed; if (m.pack?.m.length > 1) { if (!ids.has(m.pack)) ids.set(m.pack, Math.round(this.clock * 10) + '.' + ids.size); r.p = ids.get(m.pack); } A.push(r); }
    if (A.length > 90) A.splice(0, A.length - 90);
  },
  comeBack() {
    const P = this.player, W = this.world, L = this.log; if (!L.left?.length || P.dead || (this.boss && this.dim > 4)) return; const packs = (this.packs ??= new Map()); L.left = L.left.filter((r) => {
      const D = MOBS[r.k]; if (!D || this.clock - r.t > DAY * 3) return false; if (r.d !== this.dim) return true; const d = Math.hypot(r.x - P.x, r.y - P.y, r.z - P.z); if (d > 66 || !W.ready(Math.floor(r.x), Math.floor(r.z)) || (!D.passive && (d < 14 || this.safeAt(r.x, r.z)))) return true;
      let y = r.y + 0.02; for (let i = 0; i < 6 && !this.fits(r.x, y, r.z, D.h, D.w); i++) y++; const o = {}; if (r.c) o.champ = 1; if (r.s) o.scale = r.s; if (r.b) o.boost = r.b; const m = this.spawn(r.k, r.x, y, r.z, o); if (!m) return true; m.hp = Math.max(1, m.maxHp * r.h); if (r.keep) m.keep = 1; if (r.l) m.loot = r.l; if (r.f) m.fed = r.f; if (r.p) { let q = packs.get(r.p); if (!q) packs.set(r.p, (q = { m: [] })); m.pack = q; q.m.push(m); } return false; });
  },
  placeTerror(k, lo, hi) { const P = this.player, g = this.world.gen, D = MOBS[k], h = this.home, r = this.log.terrors[k] === undefined && this.meta.time < 60 ? rng((this.meta.seed ^ (k.length * 7919 + k.charCodeAt(1) * 131)) >>> 0) : Math.random; for (let i = 0; i < 90; i++) { const a = r() * 6.283, d = lo + r() * (hi - lo) * (0.6 + i / 60), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (D.lands.includes(NAMES(g.biome(Math.floor(x), Math.floor(z)))) && (this.dim || Math.hypot(x - h[0], z - h[2]) > 130) && this.baseD(x, z) > FAR + 10) return [x, z]; } return null; },
  // what the compass and the skull over the horizon need to know
  terrorsNear(r = 170) { const P = this.player, out = []; for (const k in this.log.terrors ?? {}) { const t = this.log.terrors[k]; if (!t || t.dead || TERROR_DIM[k] !== this.dim) continue; let m = this.tlive?.[k]; if (m && (m.gone || m.dead)) m = null; if (!m && ((MOBS[k].night && !this.night) || (this.creative && !this.opts.spawns) || this.baseD(t.x, t.z) < FAR)) continue; const x = m?.x ?? t.x, z = m?.z ?? t.z, d = Math.hypot(x - P.x, z - P.z); if (d < r) out.push({ k, m, x, z, d }); } return out; },
  terrorKilled(m) { const L = this.log, first = !L.bosses[m.key]; if (!this.creative) L.bosses[m.key] = (L.bosses[m.key] ?? 0) + 1; (L.terrors ??= {})[m.key] = { dead: this.clock, x: Math.round(m.x), z: Math.round(m.z) }; if (this.tlive) this.tlive[m.key] = null; this.stop = 0.25; this.shake(1.2); this.ui.banner('Terror Slain', m.D.name, 'gold'); this.sfx('win'); if (first) this.log.stat.terrors = (this.log.stat.terrors ?? 0) + 1; },
};
export const extendWild = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(W));

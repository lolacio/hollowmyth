// The game itself: owns the world, the hero, every creature and all the rules between them.
import { Renderer, QUALITY, T } from './render.js';
import { World } from './world.js';
import { BLOCKS, B, SEA, H, chunkKey } from './blocks.js';
import { BIOMES, DIMS, LAVA_SEA } from './worldgen.js';
import { STRUCTS } from './structures.js';
import { ITEMS, LOOT, RECIPES, FUEL } from './items.js';
import { MOBS, SPAWNS } from './mobs.js';
import { Mob, Drop, Particles, blockColor, wrap } from './entities.js';
import { Player } from './player.js';
import { Inventory } from './inventory.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { QUESTS } from './quests.js';
import { texPx } from './textures.js';
import { clamp, lerp, strSeed } from './noise.js';
import * as Save from './save.js';

export const DAY = 1200;
export const DIFFS = {
  easy: { name: 'Story', desc: 'Gentle fights. You keep your echoes when you die and heal quickly.', dmg: 0.6, hp: 0.8, ai: 0.8, parry: 0.3, stam: 0.5, iframe: 0.45, warn: 1, heal: 2, keep: 1, cap: 7, sight: 0.8 },
  normal: { name: 'Adventurer', desc: 'A fair challenge. Echoes drop where you fall and can be recovered once.', dmg: 1, hp: 1, ai: 1, parry: 0.24, stam: 0.8, iframe: 0.4, warn: 1, heal: 0.8, cap: 9, sight: 1 },
  hard: { name: 'Veteran', desc: 'Enemies hit 50% harder and last longer. Very little healing without your flask.', dmg: 1.5, hp: 1.25, ai: 1.15, parry: 0.2, stam: 1, iframe: 0.36, warn: 1, heal: 0.25, cap: 11, sight: 1.15 },
  brutal: { name: 'Brutal', desc: 'For soulslike veterans. More than double damage, faster and more relentless enemies, tight parries, no attack glow, no natural healing.', dmg: 2.2, hp: 1.45, ai: 1.35, parry: 0.16, stam: 1.15, iframe: 0.32, warn: 0, heal: 0, cap: 14, sight: 1.3 },
};
const OPTS = { quality: 'high', auto: true, sens: 1, fov: 72, vol: 0.8, music: 0.5, autojump: true, bob: true, lockcam: true, numbers: true, invert: false, fps: false, view: 0 };

export class Game {
  constructor(canvas) {
    this.canvas = canvas; this.B = B; this.lv = new T.Vector4(0, 0, 0, 1); this.opts = { ...OPTS, ...Save.prefs.get('opts', {}) }; this.R = new Renderer(canvas); this.audio = new Audio(); this.audio.set(this.opts.vol, this.opts.music);
    this.mobs = []; this.shots = []; this.drops = []; this.rings = new Set(); this.waves = []; this.parts = new Particles(this.R); this.state = 'title'; this.stop = 0; this.shakeAmt = 0; this.hurtAmt = 0; this.under = 0; this.gateT = 0; this.specials = new Map(); this.decay = []; this.diff = DIFFS.normal; this.clock = 90; this.dim = 0; this.player = null; this.fpsN = 0; this.fpsT = 0; this.capDyn = 1; this.flat = 0; this.tryDn = null;
    this.ui = new UI(this); this.input = new Input(this); this.setOpts(); this.R.resize(innerWidth, innerHeight, true); addEventListener('resize', () => this.R.resize(innerWidth, innerHeight, true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.player && !this.dying) { this.ui.open('pause'); this.save(); } } else this.last = performance.now(); }); addEventListener('pagehide', () => this.save());
    this.last = performance.now(); this.backdrop(); requestAnimationFrame((t) => this.frame(t)); Save.cloud.init().then((ok) => ok && this.ui.worlds?.());
  }
  get playing() { return this.state === 'play' && !this.ui.panel && !this.dying; }
  setOpts(o = {}) { Object.assign(this.opts, o); Save.prefs.set('opts', this.opts); if (this.R.qKey !== this.opts.quality) { this.R.dyn = 1; this.capDyn = 1; this.flat = 0; this.tryDn = null; this.R.setQuality(this.opts.quality); } this.audio.set(this.opts.vol, this.opts.music); this.input.sens = this.opts.sens; if (this.world) this.world.view = this.viewDist(); }
  viewDist() { return this.opts.view || this.R.q.view; }

  // ---- worlds
  backdrop() { // a slow flight behind the title
    this.clear(); this.bd = Math.random() * 6; this.dim = 0; this.world = new World(this.R, 7341, 0, new Map(), () => {}); this.world.view = 7; const s = this.world.gen.spawnPoint(); this.bdp = s;
  }
  clear() { for (const m of this.mobs) m.free(); for (const d of this.drops) d.free(); this.mobs = []; this.drops = []; this.shots = []; for (const w of this.waves) w.ring.free(); this.waves = []; for (const r of this.rings) r.free(); this.rings.clear(); this.boss = null; this.specials.clear(); this.decay = []; this.world?.dispose(); this.world = null; this.R.crack.visible = false; }
  async create(name, seed, diff, hardcore) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); const n = seed.trim() ? (/^-?\d+$/.test(seed.trim()) ? parseInt(seed, 10) | 0 : strSeed(seed.trim())) : (Math.random() * 2 ** 31) | 0;
    this.begin({ id, name: name.trim() || 'New Realm', seed: n, diff, hardcore, created: Date.now(), savedAt: 0, time: 0, level: 1 }, null, []);
  }
  async load(id) { this.ui.loading('Reading the world'); try { const w = await Save.loadWorld(id); if (!w.meta || !w.state) throw Error('missing'); this.begin(w.meta, w.state, w.chunks); } catch (e) { console.warn(e); this.ui.title(); this.ui.toast('This world could not be opened'); } }
  begin(meta, st, chunks) {
    this.player?.free(); this.meta = meta; this.diff = DIFFS[meta.diff] ?? DIFFS.normal; st = st ? structuredClone(st) : {}; this.clock = st.clock ?? 90; this.log = { got: {}, kills: {}, bosses: {}, stat: {}, done: {}, spent: {}, open: {}, ways: [], gates: {}, seen: {}, ...(st.log ?? {}) }; this.crops = st.crops ?? { 0: {}, 1: {} }; this.chests = st.chests ?? { 0: {}, 1: {} };
    this.edits = { 0: new Map(), 1: new Map() }; this.dirty = new Set(); for (const [k, v] of chunks) { const [d, c] = k.split('|'), m = new Map(); for (let i = 0; i < v.length; i += 2) m.set(v[i], v[i + 1]); this.edits[d].set(c, m); }
    this.inv = new Inventory(st.inv); this.inv.onAdd = (k, n) => { this.log.got[k] = (this.log.got[k] ?? 0) + n; }; this.inv.changed = () => (this.ui.stale = true); this.fresh = !st.player; this.player = new Player(this, st.player); this.dim = st.dim ?? 0; this.dying = false; this.ui.reset(); this.saveT = 0; this.cloudT = 60; this.enter(this.dim, null);
  }
  enter(dim, arrive) {
    this.clear(); this.dim = dim; this.world = new World(this.R, this.meta.seed, dim, this.edits[dim], (s) => this.special(s)); this.world.view = this.viewDist(); this.world.edited = (k) => this.dirty.add(dim + '|' + k); this.world.onDrop = (c) => { for (const s of c.specials ?? []) this.specials.delete(s.k + s.x + ',' + s.y + ',' + s.z); }; this.state = 'load'; this.arrive = arrive; this.loadT = 0; this.ui.loading(DIMS[dim].name); this.gateCd = 3; this.player.lock = null;
    if (this.fresh) { const s = this.world.gen.spawnPoint(); this.player.x = s[0] + 0.5; this.player.z = s[2] + 0.5; this.player.y = s[1] + 1; this.home = s; } else this.home = this.world.gen.spawnPoint(); this.input.reset(); this.R.exposure = 1;
  }
  quit() { return this.save(true).then(() => { this.player?.free(); this.player = null; this.state = 'title'; this.backdrop(); this.ui.title(); }); }
  snapshot() {
    const P = this.player, keep = ['x', 'y', 'z', 'yaw', 'pitch', 'stats', 'echoes', 'flaskMax', 'flask', 'sel', 'spawn', 'buffs', 'stain', 'hp', 'third']; const p = {}; for (const k of keep) p[k] = P[k]; Object.assign(this.meta, { savedAt: Date.now(), level: P.level, dim: this.dim, quest: this.quest?.t ?? null });
    return structuredClone({ player: p, inv: this.inv.json(), log: this.log, clock: this.clock, crops: this.crops, chests: this.chests, dim: this.dim });
  }
  chunkRec(k) { const [d, c] = k.split('|'), m = this.edits[d].get(c), a = new Uint32Array(m.size * 2); let i = 0; for (const [x, v] of m) { a[i++] = x; a[i++] = v; } return [k, a]; }
  async save(cloudNow) {
    if (!this.player || this.state !== 'play' || this.player.dead) return; const st = this.snapshot(), ch = [...this.dirty].map((k) => this.chunkRec(k)); this.dirty.clear(); this.saveT = 0;
    try { await Save.saveWorld({ ...this.meta }, st, ch); } catch (e) { console.warn('save failed', e); for (const [k] of ch) this.dirty.add(k); if (!this.warned) { this.warned = true; this.ui.toast('Saving failed on this device. Free some storage.'); } }
    if (cloudNow || this.cloudT <= 0) { this.cloudT = 300; const all = []; for (const d of [0, 1]) for (const k of this.edits[d].keys()) all.push(this.chunkRec(d + '|' + k)); const p = Save.cloud.push({ ...this.meta }, st, all); if (cloudNow) await Promise.race([p, new Promise((r) => setTimeout(r, 6000))]); }
  }

  // ---- main loop
  frame(now) {
    requestAnimationFrame((t) => this.frame(t)); const raw = Math.min(0.1, Math.max(0.001, (now - this.last) / 1000)); this.last = now; if (this.freeze) return;
    try { this.step(raw); } catch (e) { console.error(e); this.errs = (this.errs ?? 0) + 1; if (this.errs === 1) this.ui.toast('Something went wrong, but the game is still running'); window.lastErr = e.stack; }
  }
  step(raw) {
    this.pace(raw); const W = this.world, R = this.R; let dt = Math.min(0.05, raw);
    if (this.state === 'title') { this.bd += dt * 0.02; const s = this.bdp, r = 26, x = s[0] + Math.cos(this.bd) * r, z = s[2] + Math.sin(this.bd) * r; W.update(s[0], s[2]); const gy = Math.max(SEA, W.gen.height(Math.floor(x), Math.floor(z)), W.gen.height(s[0], s[2])) + 13; this.bdy = lerp(this.bdy ?? gy, gy, dt * 0.4); R.cam.position.set(x, this.bdy, z); R.cam.rotation.set(-0.16, Math.PI - this.bd + 0.9, 0); R.U.uUnder.value = 0; R.pMesh.geometry.instanceCount = 0; R.atmosphere(0.055, 0, dt, { cave: 0, cloud: 0.55, view: 7 }); R.render(dt); return; }
    const P = this.player; if (!P) return;
    if (this.state === 'load') { W.update(P.x, P.z); this.loadT += raw; const far = W.missing; this.loadMax = Math.max(this.loadMax ?? 1, far); this.ui.progress(1 - far / this.loadMax); if (far === 0 && W.ready(Math.floor(P.x), Math.floor(P.z)) && this.loadT > 0.4) { this.loadMax = 1; if (this.arrive) { const f = this.arrive; this.arrive = null; f(); } if (this.fresh) { P.y = W.surface(Math.floor(P.x), Math.floor(P.z)); P.spawn = null; this.fresh = false; } this.unstick(); this.state = 'play'; this.ui.play(); this.enterT = 0; } return; }
    const live = !this.ui.panel; this.input.poll(); if (this.stop > 0 && live) { this.stop -= raw; dt *= 0.06; }
    if (live) this.sim(dt, raw); else P.pose(0.0001);
    W.update(P.x, P.z); const s = W.light(P.x, P.y + 1.5, P.z, (this.lv ??= new T.Vector4())); this.cave = this.dim === 0 ? s.w < 0.22 && P.y < W.gen.height(Math.floor(P.x), Math.floor(P.z)) - 3 : s.w < 0.12 && P.y < W.gen.height(Math.floor(P.x), Math.floor(P.z)) - 3; W.deep = this.cave || P.y < SEA - 14;
    const t = (this.clock / DAY) % 1, b = BIOMES[this.biome ?? 2].key; R.U.uUnder.value = this.under; R.atmosphere(t, this.dim, live ? dt : 0.001, { cave: this.cave ? 1 : 0, cloud: 0.45 + 0.25 * Math.sin(this.clock / 340), aurora: b === 'frostfell' || b === 'peaks' ? 1 : 0, view: W.view, fog: b === 'mirefen' ? 1.7 : 1 });
    if (P.fx('sight') && this.cave) R.exposure = Math.max(R.exposure, 2.6);
    const F = R.pFinal.uniforms; F.uHurt.value = Math.max(this.hurtAmt * 0.8, P.hp < P.maxHp * 0.28 && !P.dead ? 0.35 + 0.12 * Math.sin(now5()) : 0); F.uFlash.value.multiplyScalar(Math.pow(0.02, raw)); F.uDesat.value = P.dead ? Math.min(0.9, (P.deadT ?? 0) * 0.6) : 0; R.render(live ? dt : 0.0001); this.ui.hud(raw);
  }
  // Lowers the resolution when frames are slow and raises it again when there is room.
  // If two steps down do not help, the frame rate is being limited by something else (Low Power Mode, for example), so the sharpness is given back.
  pace(raw) {
    this.fpsN++; this.fpsT += raw; if (this.fpsT < 2) return;
    const ms = (this.fpsT / this.fpsN) * 1000; this.fps = 1000 / ms; this.fpsN = this.fpsT = 0;
    if (!this.opts.auto || this.state !== 'play' || document.hidden) { this.tryDn = null; return; }
    const d = this.R.dyn ?? 1, MIN = 0.45; let n = d, t = this.tryDn;
    if (this.flat && ms < this.flat * 0.8) this.flat = 0;
    if (t) {
      if (ms < t.ms * 0.88) { this.capDyn = Math.min(this.capDyn, t.d * 0.96); this.tryDn = t = null; }
      else if (t.n >= 2 || d <= MIN) { n = t.d; this.flat = ms; this.tryDn = null; this.good = 0; this.setDyn(n); return; }
    }
    if (ms > Math.max(21, this.flat * 1.2)) { if (d > MIN) { n = Math.max(MIN, d * (ms > 28 || t ? 0.78 : 0.88)); this.tryDn = t ? { ...t, n: t.n + 1 } : { d, ms, n: 1 }; } this.good = 0; }
    else { this.tryDn = null; if (ms < 17.6 && d < this.capDyn) { this.good = (this.good ?? 0) + 1; if (this.good > 2) { n = Math.min(this.capDyn, d * 1.08); this.good = 0; } } else this.good = 0; }
    this.setDyn(n);
  }
  setDyn(n) { if (Math.abs(n - (this.R.dyn ?? 1)) > 0.02) { this.R.dyn = n; this.R.resize(innerWidth, innerHeight, true); } }
  sim(dt, raw) {
    const P = this.player, W = this.world; this.clock += dt; this.meta.time = (this.meta.time ?? 0) + dt; this.saveT += dt; this.cloudT -= dt; if (this.saveT > 30 && !this.boss) this.save(); this.gateCd -= dt; this.hurtAmt = Math.max(0, this.hurtAmt - raw * 2.2); this.shakeAmt = Math.max(0, this.shakeAmt - raw * 2.4);
    P.update(dt, this.input); if (!P.dead && P.ground && !W.block(Math.floor(P.x), Math.floor(P.y), Math.floor(P.z)).liquid) this.safe = { x: P.x, y: P.y, z: P.z };
    if (P.venom > 0) { P.venom -= dt; this.hurtRaw((3 + P.maxHp * 0.012) * dt, 'venom', true); } if (P.burn > 0) { P.burn -= dt; this.hurtRaw((4 + P.maxHp * 0.02) * dt * (1 - P.fx('fire')), 'fire', true); if (Math.random() < dt * 20) this.parts.add(P.x + Math.random() - 0.5, P.y + Math.random() * 1.6, P.z + Math.random() - 0.5, 0, 1.5, 0, 0.09, 0.6, [1, 0.5, 0.1], 1, -2); }
    for (const m of this.mobs) m.update(dt); this.mobs = this.mobs.filter((m) => { if (m.gone || (!m.big && !this.near(m, 74))) { m.gone = true; m.free(); return false; } return true; });
    for (const d of this.drops) d.update(dt); this.drops = this.drops.filter((d) => !d.gone || (d.free(), false)); this.updateShots(dt); this.updateWaves(dt); this.ambient(dt); this.parts.update(dt, W, this.shots); this.think(dt); if (this.playing) { /* drained by the player */ } this.input.pressed.delete('jump'); this.input.pressed.delete('guard');
  }
  think(dt) { // slower world rules
    const P = this.player, W = this.world; this.t1 = (this.t1 ?? 0) + dt; this.t2 = (this.t2 ?? 0) + dt; this.runSpecials(dt);
    if (this.boss) this.runBoss(dt); if (P.stain && P.stain.dim === this.dim && !P.dead && Math.hypot(P.stain.x - P.x, P.stain.y - P.y, P.stain.z - P.z) < 1.8) { P.echoes += P.stain.n; this.ui.banner('Echoes Recovered', '+' + P.stain.n, 'soft'); this.sfx('heal'); P.stain = null; }
    if (this.t1 > 1) { this.t1 = 0; this.biome = W.gen.biome === undefined ? 2 : biomeIx(W.gen.biome(Math.floor(P.x), Math.floor(P.z))); this.naturalSpawn(); this.quests(); this.discover(); const f = this.mobs.some((m) => m.aggro && !m.dead && !m.D.passive && this.near(m, 16)); if (f) P.combat = Math.max(P.combat, 3); this.audio.music(this.boss ? 'boss' : f ? 'fight' : this.dim ? 'ember' : this.cave ? 'cave' : this.night ? 'night' : 'calm'); }
    if (this.t2 > 3) { this.t2 = 0; const C = this.crops[this.dim]; for (const k in C) { const [x, y, z] = k.split(',').map(Number); if (!W.ready(x, z)) continue; const b = W.block(x, y, z).key; if (!b.startsWith('wheat')) { delete C[k]; continue; } const s = Math.min(2, Math.floor((this.clock - C[k]) / 200)); if (b !== 'wheat' + s) W.set(x, y, z, B['wheat' + s]); } }
    for (let i = 0; i < 2 && this.decay.length; i++) if (Math.random() < 0.35) { const [x, y, z] = this.decay.splice((Math.random() * this.decay.length) | 0, 1)[0], b = W.block(x, y, z); if (b.key.endsWith('_leaves')) { this.leafDrop(x, y, z); W.set(x, y, z, 0); this.parts.burst(x + 0.5, y + 0.5, z + 0.5, blockColor(b, texPx), 3, 1, 0.09); } }
  }
  get night() { const t = (this.clock / DAY) % 1; return t > 0.53 && t < 0.965; }
  ambient(dt) { const P = this.player, b = BIOMES[this.biome ?? 2].key, a = this.parts; const r = () => (Math.random() - 0.5) * 34; let n = 0, f = null; if (this.dim) { n = 16; f = () => a.add(P.x + r(), P.y + Math.random() * 12 - 4, P.z + r(), 0.4, 0.8 + Math.random(), 0.2, 0.045, 4, [1, 0.4 + Math.random() * 0.2, 0.1], 1, -0.1); } else if (this.cave) { n = 2; f = () => a.add(P.x + r() * 0.5, P.y + 3, P.z + r() * 0.5, 0, 0, 0, 0.025, 4, [0.6, 0.6, 0.6], 0, 0.1); } else if (b === 'frostfell' || b === 'peaks') { n = 50; f = () => a.add(P.x + r(), P.y + 11, P.z + r(), 0.6, -2 - Math.random(), 0.3, 0.05, 6, [0.95, 0.97, 1], 0, 0.02); } else if (b === 'glimmerglade' || (this.night && (b === 'mirefen' || b === 'meadow' || b === 'elderwood'))) { n = 6; f = () => a.add(P.x + r(), P.y + Math.random() * 4, P.z + r(), Math.random() - 0.5, Math.random() * 0.4, Math.random() - 0.5, 0.05, 5, b === 'glimmerglade' ? [0.4, 0.9, 1] : [0.8, 1, 0.35], 1, -0.02); } else if (b === 'amberwood') { n = 6; f = () => a.add(P.x + r(), P.y + 9, P.z + r(), 0.7, -1, 0.4, 0.08, 8, [0.85, 0.45 + Math.random() * 0.2, 0.12], 0, 0.02); } if (f && this.parts.p.length < 420 && Math.random() < n * dt) f(); if (n * dt > 1 && f && this.parts.p.length < 420) f(); const s = P.stain; if (s && s.dim === this.dim && Math.random() < dt * 26) a.add(s.x + (Math.random() - 0.5) * 0.8, s.y + 0.1, s.z + (Math.random() - 0.5) * 0.8, 0, 1.6, 0, 0.08, 1.4, [0.4, 1, 0.85], 1, -0.5); }

  // ---- creatures
  spawn(key, x, y, z, o = {}) { if (this.mobs.length > 38 && !MOBS[key].boss) return null; const m = new Mob(this, key, x, y, z, o); this.mobs.push(m); return m; }
  fits(x, y, z, h, w = 0.8) { return !this.world.hits(x - w / 2, y + 0.05, z - w / 2, x + w / 2, y + h, z + w / 2); }
  floor(x, y, z) { const X = Math.floor(x), Z = Math.floor(z); let Y = Math.floor(y); for (let i = 0; i < 4 && this.world.block(X, Y, Z).solid; i++) Y++; for (let i = 0; i < 14; i++) { const b = this.world.block(X, Y - 1, Z); if (b.solid) return Y - (b.box ? 1 - b.box[4] / 16 : 0); Y--; } return Math.floor(y); }
  naturalSpawn() {
    const P = this.player, W = this.world; if (P.dead || this.boss) return; const foes = this.mobs.filter((m) => !m.D.passive && !m.src && !m.dead).length, pas = this.mobs.filter((m) => m.D.passive).length, key = BIOMES[this.biome].key;
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * 6.283, r = 24 + Math.random() * 20, x = Math.floor(P.x + Math.cos(a) * r) + 0.5, z = Math.floor(P.z + Math.sin(a) * r) + 0.5; if (!W.ready(Math.floor(x), Math.floor(z))) continue; let list, y; const bk = BIOMES[biomeIx(W.gen.biome(Math.floor(x), Math.floor(z)))]?.key ?? key;
      if (this.cave) { y = this.floor(x, P.y + Math.random() * 12 - 4, z); if (foes >= this.diff.cap) return; list = this.dim ? SPAWNS.emberCave : y < 34 ? SPAWNS.deep : SPAWNS.cave; const l = W.light(x, y + 0.5, z, this.lv); if (Math.max(l.x, l.y, l.z) > 0.42 || l.w > 0.2) continue; }
      else { y = W.surface(Math.floor(x), Math.floor(z), Math.min(H - 2, Math.floor(P.y) + 40)); if (W.block(Math.floor(x), y, Math.floor(z)).liquid) continue; if (this.dim) { if (foes >= this.diff.cap * 0.8 || Math.random() < 0.5) return; list = SPAWNS.ember[bk]; } else if (this.night) { if (foes >= this.diff.cap) return; list = Math.random() < 0.9 ? SPAWNS.night[bk] : SPAWNS.day[bk]; const l = W.light(x, y + 0.5, z, this.lv); if (Math.max(l.x, l.y, l.z) > 0.5) continue; } else { if (pas < 8 && Math.random() < 0.6) list = SPAWNS.day[bk]; else if (foes < 4 && Math.random() < 0.12) list = SPAWNS.dayFoe[bk]; } }
      if (!list) continue; let s = list.reduce((q, l) => q + l[1], 0) * Math.random(), k = list[0][0]; for (const l of list) if ((s -= l[1]) <= 0) { k = l[0]; break; } if (P.level < 5 && this.clock < DAY * 0.9 && k === 'revenant') continue; const D = MOBS[k]; if (!this.fits(x, y, z, D.h, D.w)) continue; if (this.log.ways.some((q) => q.dim === this.dim && Math.hypot(q.x - x, q.z - z) < 14) && !D.passive) continue; this.spawn(k, x, y, z); if (D.passive && Math.random() < 0.6) this.spawn(k, x + 1.5, this.floor(x + 1.5, y + 1, z + 1), z + 1); return;
    }
  }
  near(e, d) { const P = this.player; return (e.x - P.x) ** 2 + (e.y - P.y) ** 2 + (e.z - P.z) ** 2 < d * d; }
  tokens() { let n = 0; for (const m of this.mobs) if (m.atk && !m.big && m.atk.a.k !== 'shoot') n++; return n < (this.diff.warn ? 2 : 3); }
  sfx(n, e = null, v = 1, p = 1) { if (!e) return this.audio.play(n, v, p); const P = this.player, dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); if (d > 40) return; const a = Math.atan2(-dx, -dz) - P.yaw; this.audio.play(n, v / (1 + d * d * 0.012), p, clamp(-Math.sin(a) * 0.7, -0.7, 0.7)); }
  shake(a) { this.shakeAmt = Math.min(1.4, this.shakeAmt + a); }
  puff(x, y, z, c, n) { this.parts.burst(x, y, z, c, n, 2.2, 0.13, 0.6, -1, 0.8); }
  sparks(x, y, z, c, n) { this.parts.burst(x, y, z, c, n, 5, 0.05, 1, 12, 0.4); }
  number(m, d, o) { if (this.opts.numbers) this.ui.number(m.x, m.y + m.h + 0.15, m.z, Math.max(1, Math.round(d)), o.crit ? 'crit' : o.dot ? 'dot' : ''); }

  // ---- damage to the hero
  hitPlayer(dmg, mob, o = {}) {
    const P = this.player; if (P.dead) return false; if (P.iframe > 0) { if (P.roll >= 0 && !P.dodged) { P.dodged = true; setTimeout(() => (P.dodged = false), 400); } return false; } const dx = mob.x - P.x, dz = mob.z - P.z, l = Math.hypot(dx, dz) || 1, front = Math.cos(wrap(Math.atan2(-dx, -dz) - P.yaw)) > 0.1; P.combat = 9;
    if (P.guard > 0 && front) {
      const win = this.diff.parry + P.fx('parry'); if (P.guard < win && !o.np) { this.sfx('parry', null, 0.9); this.stop = 0.12; this.shake(0.15); this.sparks(P.x + dx / l * 0.8, P.y + 1.3, P.z + dz / l * 0.8, [1, 0.9, 0.6], 26); P.st = Math.min(P.maxSt, P.st + 22); P.iframe = 0.35; this.log.stat.parries = (this.log.stat.parries ?? 0) + 1; if (o.shot) return 'parry'; if (mob.big) { mob.poise += (mob.D.poise ?? 60) * 0.38; if (mob.poise > mob.D.poise) mob.stagger(2.8, true); else { mob.clearMarks(); mob.atk = null; mob.cool = 0.9; } } else mob.stagger?.(1.9, true); return 'parry'; }
      const raw = dmg * this.diff.dmg; P.st -= (raw * 0.75 + 8) * this.diff.stam * (o.np ? 1.7 : 1); P.stWait = 0.9; this.sfx('block', null, 0.8); this.sparks(P.x + dx / l * 0.7, P.y + 1.2, P.z + dz / l * 0.7, [1, 0.8, 0.5], 8); this.knock(-dx, -dz, 3); if (P.st <= 0) { P.st = 0; P.stun = 0.9; P.guard = 0; this.sfx('stagger', null, 0.8); this.ui.pulse('st'); } this.applyHurt(raw * (o.np ? 0.55 : 0.18), mob.D?.name); P.iframe = 0.2; return true;
    }
    const raw = dmg * this.diff.dmg * (o.fx === 'fire' ? 1 - P.fx('fire') : 1); this.applyHurt(raw, mob.D?.name); this.knock(-dx, -dz, o.kb ?? 4); P.iframe = 0.38; P.eat = 0; P.drawing = 0; P.charging = false; const big = raw * (1 - P.defence) > P.maxHp * 0.2; if (big || !P.atk?.heavy) { P.atk = null; P.stun = big ? 0.42 : 0.16; } this.shake(big ? 0.7 : 0.35); this.sfx('hurt', null, 0.8); this.parts.burst(P.x, P.y + 1.2, P.z, [0.6, 0.06, 0.06], 8, 2.5, 0.06); if (!P.dead) { if (o.fx === 'fire') P.burn = 2.5; if (o.fx === 'venom') P.venom = 4; if (o.fx === 'frost' || o.fx === 'root') { P.slow = 2.5; P.st -= 12; } } return true;
  }
  applyHurt(raw, by) { const P = this.player; if (this.god) return; P.hp -= raw * (1 - P.defence); this.hurtAmt = Math.min(1, this.hurtAmt + 0.35 + (raw / P.maxHp) * 0.8); if (P.hp <= 0) this.die(by); }
  hurtRaw(d, cause, cont) { const P = this.player; if (P.dead || this.god) return; P.hp -= d; this.hurtAmt = Math.min(1, this.hurtAmt + (cont ? d * 0.02 : 0.6)); if (!cont) { this.shake(0.4); this.sfx('hurt', null, 0.7); } if (P.hp <= 0) this.die({ fall: 'A long fall', lava: 'Molten rock', drown: 'Drowning', cactus: 'A cactus', venom: 'Venom', fire: 'Fire' }[cause] ?? null); }
  knock(dx, dz, f) { const P = this.player, l = Math.hypot(dx, dz) || 1; P.vx += (dx / l) * f; P.vz += (dz / l) * f; if (P.ground) P.vy = Math.max(P.vy, f * 0.35); }
  die(by) {
    const P = this.player; if (this.dying) return; P.hp = 0; this.dying = true; this.input.reset(); P.lock = null; P.atk = null; P.venom = P.burn = 0; P.regenT = 0; this.sfx('dead'); this.log.stat.deaths = (this.log.stat.deaths ?? 0) + 1; let lost = 0; if (!this.diff.keep && P.echoes > 0) { const s = this.safe ?? P; lost = P.echoes; P.stain = { x: s.x, y: s.y, z: s.z, dim: this.dim, n: P.echoes }; P.echoes = 0; } if (this.meta.hardcore) { Save.dropLocal(this.meta.id); Save.cloud.drop(this.meta.id).catch(() => {}); } setTimeout(() => this.ui.death(by, lost, this.meta.hardcore), 1500);
  }
  respawn() { const P = this.player, s = P.spawn; P.hp = P.maxHp; P.st = P.maxSt; P.flask = P.flaskMax; P.vx = P.vy = P.vz = 0; P.air = 12; P.deadT = 0; P.stun = 0; P.iframe = 2; this.dying = false; this.hurtAmt = 0; const d = s?.dim ?? 0; const go = () => { if (s) { P.x = s.x; P.y = s.y; P.z = s.z; } else { const h = this.home; P.x = h[0] + 0.5; P.z = h[2] + 0.5; P.y = this.world.surface(h[0], h[2]); } this.unstick(); this.save(); }; const h = this.home; if (s) { P.x = s.x; P.y = s.y; P.z = s.z; } else { P.x = h[0] + 0.5; P.z = h[2] + 0.5; } this.enter(d, go); if (!s) { P.x = this.home[0] + 0.5; P.z = this.home[2] + 0.5; } }
  unstick() { const P = this.player; for (let i = 0; i < 90 && !this.fits(P.x, P.y, P.z, 1.8, 0.6); i++) P.y += 1; P.vy = 0; }
  onKill(m) {
    const P = this.player, D = m.D, L = this.log; L.kills[m.key] = (L.kills[m.key] ?? 0) + 1; this.sfx('die', m, 0.8, m.big ? 0.6 : 1); this.parts.burst(m.x, m.y + m.h * 0.5, m.z, m.D.col ?? [0.6, 0.9, 0.85], m.big ? 60 : 16, m.big ? 7 : 3, 0.08, 1, -1, 1.2); if (P.lock === m) { P.lock = null; P.findLock(true); }
    if (!m.owner) { const e = Math.round((D.echoes ?? 0) * (1 + P.fx('echo') + (P.def?.mat === 'runegold' ? 0.2 : 0))); if (e) { P.echoes += e; this.ui.echo(e); } for (const [k, a, b, c] of D.drops ?? []) if (Math.random() < c) { const n = a + Math.floor(Math.random() * (b - a + 1)); if (n > 0) this.drops.push(new Drop(this, k, n, m.x, m.y + m.h * 0.5, m.z)); } } if (m.src) m.src.killed++;
    if (this.boss?.m === m) { const s = this.boss.s; L.spent[s.id] = this.clock; delete L.open[s.id]; for (const q of this.mobs) if (q.owner === m && !q.dead) { q.hp = 0; q.die(); } this.boss = null; this.stop = 0.25; this.shake(1); if (D.boss) { const first = !L.bosses[m.key]; L.bosses[m.key] = (L.bosses[m.key] ?? 0) + 1; this.ui.banner('Legend Felled', D.name, 'gold'); this.sfx('win'); if (m.key === 'surtrak' && first) setTimeout(() => this.ui.open('ending'), 7000); } else { this.ui.banner('Hall Cleared', D.name, 'soft'); this.sfx('quest'); } }
  }

  // ---- projectiles and shockwaves
  updateShots(dt) {
    const P = this.player, W = this.world; for (const s of this.shots) {
      s.life -= dt; const mine = s.owner === P; if (s.home && !mine) { const dx = P.x - s.x, dy = P.y + 1 - s.y, dz = P.z - s.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, s.home * dt); s.vx = lerp(s.vx, (dx / l) * s.sp, k); s.vy = lerp(s.vy, (dy / l) * s.sp, k); s.vz = lerp(s.vz, (dz / l) * s.sp, k); } s.vy -= (s.grav ?? 0) * dt; const n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy, s.vz) * dt / 0.35));
      for (let i = 0; i < n && s.life > 0; i++) { s.x += s.vx * dt / n; s.y += s.vy * dt / n; s.z += s.vz * dt / n; const b = W.block(Math.floor(s.x), Math.floor(s.y), Math.floor(s.z)); if (b.solid && (b.shape === 'cube' || !b.box || s.y % 1 < b.box[4] / 16)) { if (s.wave && !W.block(Math.floor(s.x), Math.floor(s.y + 1), Math.floor(s.z)).solid) { s.y += 1; continue; } this.land(s); break; }
        if (mine) { for (const m of this.mobs) { if (m.dead || s.pierce?.has(m)) continue; const r = m.w / 2 + (s.wave ? 1.2 : 0.2); if (Math.abs(m.x - s.x) < r && Math.abs(m.z - s.z) < r && s.y > m.y - 0.3 && s.y < m.y + m.h + 0.2) { const l = Math.hypot(s.vx, s.vz) || 1, head = s.y > m.y + m.h * 0.8 && !s.wave; const open = m.state === 'stagger' && m.open; m.hurt(s.dmg * (head ? 1.5 : 1) * (open ? 1.4 : 1), 8, { x: s.vx / l, z: s.vz / l }, { crit: head, kb: 3 }); this.sfx(head ? 'crit' : 'hit', m, 0.7); if (s.pierce) s.pierce.add(m); else { s.life = 0; if (Math.random() < 0.4 && s.arrow) this.drops.push(new Drop(this, 'arrow', 1, m.x, m.y + 0.5, m.z)); } break; } } }
        else { const r = s.wave ? 1.5 : 0.45 + s.size * 0.5, dy = s.y - P.y; if (Math.abs(P.x - s.x) < r && Math.abs(P.z - s.z) < r && dy > (s.wave ? -0.4 : -0.2) && dy < (s.wave ? 1.3 : 2)) { const h = this.hitPlayer(s.dmg, { x: s.owner.x, z: s.owner.z, D: s.owner.D }, { fx: s.fx, shot: 1, kb: 3 }); if (h === 'parry') { s.vx *= -1.4; s.vy = Math.abs(s.vy) * 0.2; s.vz *= -1.4; s.owner = P; s.dmg = P.power() * 1.5; s.home = 0; s.life = 3; } else if (h) { s.life = 0; if (s.blast) this.land(s); } } } }
      if (!s.arrow && Math.random() < dt * 40) this.parts.add(s.x, s.y, s.z, 0, 0.3, 0, s.size * 0.5, 0.35, s.col, 1, -1); }
    this.shots = this.shots.filter((s) => s.life > 0);
  }
  land(s) { s.life = 0; if (s.blast) this.blast(s.x, s.y - 0.5, s.z, s.blast, s.dmg, s.owner, { fx: s.fx, small: 1, np: 1 }); else { this.parts.burst(s.x - s.vx * 0.01, s.y - s.vy * 0.01, s.z - s.vz * 0.01, s.col, s.arrow ? 4 : 9, 2, 0.06, s.arrow ? 0 : 1, 4, 0.5); if (s.arrow && s.owner === this.player && Math.random() < 0.6) this.drops.push(new Drop(this, 'arrow', 1, s.x - s.vx * 0.02, s.y - s.vy * 0.02 + 0.2, s.z - s.vz * 0.02, { vx: 0, vz: 0, vy: 1 })); } }
  blastFx(x, y, z, r, c) { const ring = this.R.ring(x, y, z, r * 1.25, c, 1); this.waves.push({ ring, t: 0, len: 0.5 }); this.parts.burst(x, y + 0.3, z, c, Math.min(40, 8 + r * 6), 3 + r, 0.12, 0.8, 9, 0.7); const b = this.world.block(Math.floor(x), Math.floor(y - 0.5), Math.floor(z)); if (b.id && !b.liquid) this.parts.burst(x, y + 0.2, z, blockColor(b, texPx), Math.min(30, 6 + r * 4), 2 + r, 0.14); }
  blast(x, y, z, r, dmg, owner, a = {}) { const P = this.player, c = owner.D?.col ?? (owner.D?.fire ? [1, 0.45, 0.12] : [0.9, 0.75, 0.55]), d = Math.hypot(P.x - x, P.z - z); this.blastFx(x, y, z, r, a.fx === 'root' ? [0.45, 0.8, 0.25] : c); this.sfx('boom', { x, z }, a.small ? 0.5 : 0.9, a.small ? 1.5 : 1); this.shake(clamp((a.small ? 0.35 : 0.8) - d * 0.03, 0, 1)); if (d < r + 0.3 && P.y - y < 2.6 && P.y - y > -2) this.hitPlayer(dmg, owner, { fx: a.fx ?? owner.D?.fx, np: a.np ?? 1, kb: 9 }); if (a.ring) this.waves.push({ ring: this.R.ring(x, y, z, a.ring, c, 1), t: 0, len: a.ring / 9, x, y, z, max: a.ring, dmg: dmg * 0.6, owner, hit: d < r }); }
  updateWaves(dt) { const P = this.player; for (const w of this.waves) { w.t += dt; const u = w.t / w.len; w.ring.t(clamp(u, 0, 1)); if (w.max && !w.hit) { const d = Math.hypot(P.x - w.x, P.z - w.z); if (Math.abs(d - w.max * u) < 0.75 && Math.abs(P.y - w.y) < 0.55) { w.hit = true; this.hitPlayer(w.dmg, w.owner, { np: 1, kb: 6 }); } } } this.waves = this.waves.filter((w) => w.t < w.len || (w.ring.free(), false)); }
  playerBlast(x, y, z, r, dmg, c) { this.blastFx(x, y, z, r, c); this.sfx('boom', null, 0.7); this.shake(0.5); for (const m of this.mobs) { const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz); if (!m.dead && d < r + m.w / 2 && Math.abs(m.y - y) < 3) m.hurt(dmg, 30, { x: dx / (d || 1), z: dz / (d || 1) }, { heavy: true, kb: 8 }); } }

  // ---- places: braziers, altars, bosses, chests, waystones, gates
  special(s) { const id = s.k + s.x + ',' + s.y + ',' + s.z; if (!this.specials.has(id)) this.specials.set(id, { ...s, id: this.dim + s.k + s.x + ',' + s.y + ',' + s.z, n: 0, killed: 0, cd: 0, live: [] }); }
  runSpecials(dt) {
    const P = this.player; if (P.dead) return; for (const s of this.specials.values()) { const dx = s.x + 0.5 - P.x, dy = s.y - P.y, dz = s.z + 0.5 - P.z, d = Math.hypot(dx, dz);
      if (s.k === 'spawner') { const sp = this.log.spent[s.id]; if (sp !== undefined && this.clock - sp < DAY * 2) { continue; } if (sp !== undefined && d > 30) { delete this.log.spent[s.id]; s.n = s.killed = 0; } if (d > 40 || this.world.block(s.x, s.y, s.z).key !== 'spawner') continue; if (Math.random() < dt * 9) this.parts.add(s.x + 0.5 + (Math.random() - 0.5) * 0.5, s.y + 0.8, s.z + 0.5 + (Math.random() - 0.5) * 0.5, 0, 1.2, 0, 0.08, 1, [0.4, 1, 0.9], 1, -1); if (d > 12 || Math.abs(dy) > 5) continue;
        s.live = s.live.filter((m) => !m.dead && !m.gone); s.cd -= dt; if (s.killed >= s.total) { this.log.spent[s.id] = this.clock; this.log.stat.spawners = (this.log.stat.spawners ?? 0) + 1; const e = Math.round(40 + s.total * (this.dim ? 60 : 9)); P.echoes += e; this.ui.echo(e); this.ui.banner('Brazier Silenced', '+' + e + ' echoes', 'soft'); this.sfx('quest'); this.puff(s.x + 0.5, s.y + 1, s.z + 0.5, [0.4, 1, 0.9], 30); continue; }
        if (s.n - s.killed > s.live.length) s.n = s.killed + s.live.length; if (s.cd <= 0 && s.live.length < s.max && s.n < s.total) { s.cd = 1.1 + Math.random(); const k = s.mobs[(Math.random() * s.mobs.length) | 0], D = MOBS[k]; for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283, r = 2 + Math.random() * 4, x = s.x + 0.5 + Math.cos(a) * r, z = s.z + 0.5 + Math.sin(a) * r, y = this.floor(x, s.y + 1, z); if (Math.abs(y - s.y) > 3 || Math.hypot(x - P.x, z - P.z) < 2 || !this.fits(x, y, z, D.h, D.w)) continue; const m = this.spawn(k, x, y, z); if (m) { m.src = s; m.fade = 1; s.live.push(m); s.n++; this.puff(x, y + 1, z, [0.4, 1, 0.9], 12); } break; } } }
      else if (s.k === 'boss') { if (this.boss || this.log.spent[s.id] !== undefined || d > s.range || Math.abs(dy) > 6) continue; this.startBoss(s, s.mob, s.x + 0.5, s.y, s.z + 0.5); }
    }
  }
  startBoss(s, key, x, y, z) { const m = this.spawn(key, x, this.floor(x, y + 1, z), z); m.aggro = true; m.state = 'chase'; m.cool = 1.4; m.yaw = Math.atan2(-(this.player.x - x), -(this.player.z - z)); this.boss = { m, s, x, z, r: s.arena + 12, id: s.id }; this.ui.bossBar(m); this.sfx('roar', null, 0.9, 0.9); this.shake(0.7); if (m.D.boss) this.ui.banner(m.D.name, m.D.title, 'boss'); return m; }
  runBoss() { const b = this.boss, P = this.player; if (!b) return; if (P.dead || Math.hypot(P.x - b.x, P.z - b.z) > b.r) { for (const m of this.mobs) if (m === b.m || m.owner === b.m) m.gone = true; this.boss = null; if (!P.dead) this.ui.toast('You left the arena. The fight resets.'); } }
  useAltar(t) { const s = this.specials.get('altar' + t.x + ',' + t.y + ',' + t.z); if (!s || this.boss) return; const D = MOBS[s.boss], it = Object.values(ITEMS).find((i) => i.summon === s.boss); if (!this.log.open[s.id]) { if (!this.inv.take(it.key)) { this.ui.toast(`This altar waits for a ${it.name}`); return; } this.log.open[s.id] = 1; } const c = s.center ?? [s.x, s.y, s.z + 9], y = this.floor(c[0] + 0.5, c[1] + 2, c[2] + 0.5); this.puff(s.x + 0.5, s.y + 1.4, s.z + 0.5, [0.8, 0.4, 1], 40); this.startBoss(s, s.boss, c[0] + 0.5, y, c[2] + 0.5); return D; }
  interact(b, t) {
    switch (b.use) {
      case 'craft': case 'smelt': case 'anvil': this.ui.open('bag', { tab: b.use === 'anvil' ? 'forge' : 'craft' }); return true;
      case 'chest': { const k = `${t.x},${t.y},${t.z}`; this.chests[this.dim][k] ??= Array(24).fill(null); this.sfx('chest', null, 0.3); this.ui.open('chest', { slots: this.chests[this.dim][k] }); return true; }
      case 'loot': { const s = this.specials.get('loot' + t.x + ',' + t.y + ',' + t.z), L = LOOT[s?.table ?? 'camp'], got = new Map(); const put = (k, n) => got.set(k, (got.get(k) ?? 0) + n); if (L.first) put(L.first, 1); for (let i = 0; i < L.rolls; i++) { let q = L.t.reduce((a, r) => a + r[3], 0) * Math.random(); for (const r of L.t) if ((q -= r[3]) <= 0) { put(r[0], r[1] + Math.floor(Math.random() * (r[2] - r[1] + 1))); break; } } this.world.set(t.x, t.y, t.z, B.chest); this.sfx('chest'); this.parts.burst(t.x + 0.5, t.y + 1, t.z + 0.5, [1, 0.85, 0.4], 26, 3, 0.06, 1, 3, 1); this.log.stat.loot = (this.log.stat.loot ?? 0) + 1; for (const [k, n] of got) this.give(k, n, t.x + 0.5, t.y + 1, t.z + 0.5); return true; }
      case 'waystone': this.rest(t); return true; case 'altar': this.useAltar(t); return true;
    } return false;
  }
  give(k, n, x, y, z) { const left = this.inv.add(k, n); if (n - left) this.ui.got(k, n - left); if (left) this.drops.push(new Drop(this, k, left, x, y, z)); }
  rest(t) {
    if (this.boss) return this.ui.toast('You cannot rest during a boss fight'); if (this.mobs.some((m) => m.aggro && !m.dead && this.near(m, 14))) return this.ui.toast('You cannot rest while enemies are near'); const P = this.player, L = this.log; let w = L.ways.find((q) => q.dim === this.dim && q.x === t.x && q.z === t.z); if (!w) { const n = L.ways.filter((q) => q.dim === this.dim).length + 1, b = BIOMES[biomeIx(this.world.gen.biome(t.x, t.z))].name.replace(/^The /, ''); w = { dim: this.dim, x: t.x, y: t.y, z: t.z, name: `${b} Waystone ${n}` }; L.ways.push(w); this.ui.banner('Waystone Kindled', w.name, 'soft'); }
    P.spawn = { x: P.x, y: P.y, z: P.z, dim: this.dim }; P.hp = P.maxHp; P.st = P.maxSt; P.flask = P.flaskMax; P.venom = P.burn = 0; L.stat.rests = (L.stat.rests ?? 0) + 1; this.sfx('rest'); this.puff(t.x + 0.5, t.y + 1, t.z + 0.5, [0.5, 0.9, 1], 30); for (const m of this.mobs) if (!m.D.passive) m.gone = true; for (const s of this.specials.values()) if (s.k === 'spawner') { s.n = s.killed = 0; s.live = []; } this.way = w; this.save(); this.ui.open('waystone', { way: w });
  }
  travel(w) { const P = this.player; P.x = w.x + 0.5; P.y = w.y; P.z = w.z + 2.5; this.sfx('gate', null, 0.6); this.ui.close(); this.enter(w.dim, () => { P.y = this.floor(P.x, w.y + 2, P.z); this.unstick(); P.spawn = { x: P.x, y: P.y, z: P.z, dim: w.dim }; }); }
  dawn() { const t = this.clock % DAY; this.clock += DAY - t + 30; this.ui.close(); this.ui.banner('A New Dawn', 'Day ' + (Math.floor(this.clock / DAY) + 1), 'soft'); }
  levelUp(k) { const P = this.player, c = P.cost; if (P.echoes < c) return false; const a = P.maxHp; P.echoes -= c; P.stats[k]++; P.hp += P.maxHp - a; this.sfx('level'); return true; }
  equip(i) { const s = this.inv.slots[i]; if (!s) return; const d = ITEMS[s.k]; if (d.kind === 'armor') { const old = this.inv.armor[d.slot]; this.inv.armor[d.slot] = s.k; this.inv.slots[i] = old ? { k: old, n: 1 } : null; } else { const c = this.inv.charms; if (c.includes(s.k)) return this.ui.toast('You already wear this charm'); const j = c[0] ? (c[1] ? 0 : 1) : 0, old = c[j]; c[j] = s.k; this.inv.slots[i] = old ? { k: old, n: 1 } : null; } const P = this.player; P.hp = Math.min(P.hp, P.maxHp); this.inv.changed(); this.sfx('craft', null, 0.6); }
  unequip(slot, ix) { const c = slot === 'charm', k = c ? this.inv.charms[ix] : this.inv.armor[slot]; if (!k) return; const i = this.inv.slots.indexOf(null); if (i < 0) return this.ui.toast('Your bag is full'); this.inv.slots[i] = { k, n: 1 }; if (c) this.inv.charms[ix] = null; else this.inv.armor[slot] = null; this.player.hp = Math.min(this.player.hp, this.player.maxHp); this.inv.changed(); }
  useItem(i) { const P = this.player, k = this.inv.slots[i].k; if (k === 'dewdrop') { P.flaskMax++; P.flask++; this.inv.use(i); this.sfx('level'); this.ui.banner('Flask Deepened', `It now holds ${P.flaskMax} drinks`, 'soft'); } if (k === 'echo_stone') { P.echoes += 150; this.inv.use(i); this.ui.echo(150); this.sfx('heal'); } if (k === 'recall_rune') { if (this.boss) return this.ui.toast('The rune will not answer during a boss fight'); if (!P.spawn) return this.ui.toast('Rest at a waystone first'); this.inv.use(i); this.ui.close(); this.sfx('gate', null, 0.6); const s = P.spawn; P.x = s.x; P.y = s.y; P.z = s.z; this.enter(s.dim, () => this.unstick()); } }
  select(i) { this.player.sel = i; this.ui.stale = true; }

  // ---- blocks
  breakBlock(x, y, z, ok) {
    const W = this.world, b = W.block(x, y, z), c = [x + 0.5, y + 0.4, z + 0.5]; if (!b.id) return; const wet = y <= SEA && this.dim === 0 && [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].some(([i, j, k]) => W.block(x + i, y + j, z + k).key === 'water'); W.set(x, y, z, wet ? B.water : 0); this.sfx('break', null, 0.5, b.snd === 'glass' ? 1.8 : b.snd === 'grass' ? 1.4 : 1); this.parts.burst(...c, blockColor(b, texPx), 14, 2.6, 0.1); const S = this.log.stat; S.mined = (S.mined ?? 0) + 1;
    const drop = (d) => { if (!d) return; const [k, a, q] = Array.isArray(d) ? d : [d, 1, 1], n = a + Math.floor(Math.random() * (q - a + 1)); if (n > 0) this.drops.push(new Drop(this, k, n, ...c, { wait: 0.15 })); };
    if (ok) { drop(b.drop); drop(b.extra); if (b.key === 'tall_grass' && Math.random() < 0.14) drop('seeds'); if (b.xp) this.player.echoes += b.xp; } else if (b.tier) this.ui.toast(`You need a stronger ${b.tool ?? 'tool'} to collect ${b.name}`);
    if (b.key.endsWith('_leaves')) this.leafDrop(x, y, z); if (b.key === 'chest') { const k = `${x},${y},${z}`; for (const s of this.chests[this.dim][k] ?? []) if (s) this.drops.push(new Drop(this, s.k, s.n, ...c, { lv: s.lv })); delete this.chests[this.dim][k]; } if (b.key === 'spawner') S.spawners = (S.spawners ?? 0) + 1;
    const up = W.block(x, y + 1, z); if (up.shape === 'cross' && !up.solid && !up.hidden) this.breakBlock(x, y + 1, z, true); if (b.key.endsWith('_log')) { S.logs = (S.logs ?? 0) + 1; if (this.player.def?.tool === 'axe') this.fell(x, y, z, b); else this.rot(x, y, z); }
  }
  leafDrop(x, y, z) { const r = Math.random(), k = r < 0.05 ? 'stick' : r < 0.075 ? 'berries' : null; if (k) this.drops.push(new Drop(this, k, 1, x + 0.5, y + 0.3, z + 0.5)); }
  fell(x, y, z, b) { const W = this.world, q = [[x, y, z]], seen = new Set([x + ',' + y + ',' + z]), logs = []; while (q.length && logs.length < 60) { const [a, c, d] = q.shift(); for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) for (let j = 0; j < 2; j++) { const X = a + i, Y = c + j, Z = d + k, s = X + ',' + Y + ',' + Z; if (seen.has(s)) continue; seen.add(s); if (W.get(X, Y, Z) === b.id) { logs.push([X, Y, Z]); q.push([X, Y, Z]); } } } logs.forEach(([a, c, d], i) => { W.set(a, c, d, 0); if (i % 3 === 0) this.parts.burst(a + 0.5, c + 0.5, d + 0.5, blockColor(b, texPx), 6, 2, 0.1); }); if (logs.length) { this.log.stat.logs += logs.length; this.drops.push(new Drop(this, itemKey(b), logs.length, x + 0.5, y + 0.8, z + 0.5)); this.shake(0.15); } const top = logs.reduce((m, l) => (l[1] > m[1] ? l : m), [x, y, z]); this.rot(...top); }
  rot(x, y, z) { const W = this.world, R = 5, logs = []; for (let i = -R - 3; i <= R + 3; i++) for (let j = -R - 3; j <= R + 3; j++) for (let k = -R - 3; k <= R + 3; k++) if (W.block(x + i, y + j, z + k).key.endsWith('_log')) logs.push([x + i, y + j, z + k]); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) if (W.block(x + i, y + j, z + k).key.endsWith('_leaves') && !logs.some((l) => Math.abs(l[0] - x - i) + Math.abs(l[1] - y - j) + Math.abs(l[2] - z - k) < 6)) this.decay.push([x + i, y + j, z + k]); if (this.decay.length > 900) this.decay.length = 900; }
  openGate(t) { let s = null; for (const q of this.specials.values()) if (q.k === 'gate' && Math.abs(q.x - t.x) < 6 && Math.abs(q.z - t.z) < 6) s = q; if (!s) return false; if (this.world.block(s.x, s.y, s.z).key === 'gate') return true; if (!this.inv.count('ember_key')) { this.ui.toast('The gate is cold. It needs an Ember Key.'); return true; } for (let i = -2; i <= 2; i++) for (let j = 0; j < 6; j++) this.world.set(s.x + i, s.y + j, s.z, B.gate); this.sfx('gate'); this.shake(0.8); this.puff(s.x + 0.5, s.y + 3, s.z + 0.5, [1, 0.4, 0.15], 60); this.log.stat.gate = (this.log.stat.gate ?? 0) + 1; this.log.gates[0] = { x: s.x, y: s.y, z: s.z }; this.ui.banner('The Realm Gate Burns', 'Step through to Emberdeep', 'gold'); this.gateCd = 1.5; return true; }
  inGate(dt) { if (this.gateCd > 0) return; this.gateT += dt; this.R.pFinal.uniforms.uFlash.value.set(0.5, 0.15, 0.05).multiplyScalar(Math.min(1, this.gateT)); if (this.gateT > 0.9) { this.gateT = 0; this.sfx('gate'); this.cross(); } }
  cross() {
    const P = this.player, L = this.log; if (this.dim === 1) { const g = L.gates[0] ?? { x: this.home[0], y: 90, z: this.home[2] }; P.x = g.x + 0.5; P.y = g.y; P.z = g.z + 2; this.enter(0, () => { P.y = this.floor(P.x, g.y + 1, P.z); }); return; }
    let near = null; for (const q of this.specials.values()) if (q.k === 'gate' && Math.hypot(q.x - P.x, q.z - P.z) < 9) near = q; if (near) L.gates[0] = { x: near.x, y: near.y, z: near.z }; const g1 = L.gates[1];
    if (g1) { P.x = g1.x + 0.5; P.y = g1.y; P.z = g1.z + 2; this.enter(1, () => { P.y = this.floor(P.x, g1.y + 1, P.z); }); return; }
    P.x = 0.5; P.z = 0.5; P.y = 100; this.enter(1, null); const [x, , z] = this.world.gen.spawnPoint(), y = Math.max(LAVA_SEA + 4, this.world.gen.height(x, z)) + 1; P.x = x + 0.5; P.z = z + 2; P.y = y + 1;
    this.arrive = () => { const W = this.world; for (let i = -5; i <= 5; i++) for (let k = -4; k <= 5; k++) { for (let j = 0; j < 11; j++) W.set(x + i, y + j, z + k, 0); W.set(x + i, y - 1, z + k, Math.abs(i) === 5 || k === -4 || k === 5 ? B.forge_brick : B.forge_tile); for (let j = 2; j < 5; j++) if (W.block(x + i, y - j, z + k).key !== 'emberrock') W.set(x + i, y - j, z + k, B.basalt); } for (let i = -3; i <= 3; i++) for (let j = 0; j < 8; j++) W.set(x + i, y + j, z, Math.abs(i) === 3 || j === 0 || j === 7 ? B.gate_frame : B.gate); L.gates[1] = { x, y: y + 1, z }; P.x = x + 0.5; P.z = z + 2.4; P.y = y; P.yaw = Math.PI; this.ui.banner('Emberdeep', 'Realm of the Forge', 'gold'); };
  }

  // ---- crafting
  stations() { const P = this.player, W = this.world, s = new Set(['hand']), m = { workbench: 'craft', furnace: 'smelt', anvil: 'anvil' }; const X = Math.floor(P.x), Y = Math.floor(P.y), Z = Math.floor(P.z); for (let i = -5; i <= 5; i++) for (let k = -5; k <= 5; k++) for (let j = -3; j <= 4; j++) { const q = m[W.block(X + i, Y + j, Z + k).key]; if (q) s.add(q); } return s; }
  fuel() { let n = 0; for (const f of ['coal', 'charcoal', '#log', '#planks']) n += this.inv.count(f) * FUEL[f]; return n + (this.heat ?? 0); }
  craft(r, times = 1) { let n = 0; for (let i = 0; i < times; i++) { if (!this.inv.can(r)) break; if (r.at === 'smelt') { if (!(this.heat > 0)) { const f = ['coal', 'charcoal', '#planks', '#log'].find((k) => this.inv.count(k) > (r.inp[k] ?? 0)); if (!f) { this.ui.toast('You need fuel: coal, charcoal, logs or planks'); break; } this.inv.take(f); this.heat = FUEL[f]; } this.heat--; } for (const k in r.inp) this.inv.take(k, r.inp[k]); const left = this.inv.add(r.out, r.n); if (left) this.drops.push(new Drop(this, r.out, left, this.player.x, this.player.y + 1, this.player.z)); n++; } if (n) { this.sfx('craft', null, 0.7); this.log.stat.crafted = (this.log.stat.crafted ?? 0) + n; } return n; }
  upCost(s) { const lv = s.lv ?? 0, d = ITEMS[s.k], t = d.tier ?? 1; return { shards: 1 + lv, echoes: Math.round((30 + 22 * t) * Math.pow(1.38, lv)) }; }
  upgrade(i) { const s = this.inv.slots[i], c = this.upCost(s), P = this.player; if ((s.lv ?? 0) >= 10 || P.echoes < c.echoes || !this.inv.take('rune_shard', c.shards)) return false; P.echoes -= c.echoes; s.lv = (s.lv ?? 0) + 1; this.sfx('level', null, 0.8); this.inv.changed(); return true; }

  // ---- quests and discovery
  quests() { const L = this.log; let cur = null; for (const q of QUESTS) { if (L.done[q.id]) continue; if (q.ok(this)) { L.done[q.id] = Math.round(this.meta.time); const e = 25 + QUESTS.indexOf(q) * 22; this.player.echoes += e; this.ui.questDone(q, e); this.sfx('quest', null, 0.8); continue; } cur ??= q; } if (cur !== this.quest) { this.quest = cur; this.ui.quest(cur); this.mark = null; } this.trackT = (this.trackT ?? 0) - 1; if (this.trackT <= 0) { this.trackT = 3; this.track(); } }
  track() { const q = this.quest, P = this.player, L = this.log, g = this.world.gen.structs; this.marks = []; const add = (type, skip, col, label) => { if (!STRUCTS[type]?.dims.includes(this.dim)) return null; const s = g.nearest(type, P.x, P.z, skip); if (s) this.marks.push({ x: s.x + 0.5, z: s.z + 0.5, y: s.y, col, label }); return s; }; const spent = (k) => (s) => Object.keys(L.spent).some((id) => { const m = id.match(new RegExp('^' + this.dim + k + '(-?\\d+),-?\\d+,(-?\\d+)$')); return m && Math.hypot(m[1] - s.x, m[2] - s.z) < 110; });
    const t = L.track ?? q?.track; if (t === 'waystone') add('waystone', q?.id === 'level' ? null : (s) => L.ways.some((w) => w.dim === this.dim && Math.hypot(w.x - s.x, w.z - s.z) < 9), 'q', 'Waystone'); else if (t === 'camp') add('camp', spent('spawner'), 'q', 'Gnarl Camp'); else if (t === 'barrow') add('barrow', q?.id === 'hrodvar' && this.inv.count('jarl_summons') ? null : spent('boss'), 'q', 'Barrow Crypt'); else if (t === 'bastion') add('bastion', q?.id === 'surtrak' ? null : spent('boss'), 'q', 'Cinder Bastion'); else if (t) add(t, null, 'q', STRUCTS[t]?.name); if (t && !STRUCTS[t]?.dims.includes(this.dim) && L.gates[this.dim]) this.marks.push({ ...L.gates[this.dim], col: 'q', label: 'Realm Gate' });
    if (t !== 'waystone') add('waystone', null, 'w', 'Waystone'); }
  discover() { const P = this.player, k = BIOMES[this.biome].key; if (!this.cave && !this.log.seen[k] && !this.dying) { this.log.seen[k] = 1; if (this.enterT > 2) this.ui.banner(BIOMES[this.biome].name, 'Discovered', 'soft'); } this.enterT = (this.enterT ?? 0) + 1; }
}
const itemKey = (b) => b.key, now5 = () => performance.now() / 190;
const biomeIx = (v) => (typeof v === 'number' ? v : Math.max(0, BIOMES.findIndex((b) => b.key === v)));
Game.prototype.dropItem = function (s, d) { const P = this.player; this.drops.push(new Drop(this, s.k, s.n, P.x + d.x * 0.6, P.y + 1.2, P.z + d.z * 0.6, { lv: s.lv, vx: d.x * 5, vz: d.z * 5, vy: 2, wait: 1.8 })); };

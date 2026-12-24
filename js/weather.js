// Weather: fronts that move over a realm, what falls from the sky, lightning, and what all of it does to a fight.
import { BIOMES } from './worldgen.js';
import { MOBS } from './mobs.js';
import { FXC } from './entities.js';
import { clamp, lerp } from './noise.js';

const DAY = 1200;
// over: how grey the sky is. vis: how far you see, in blocks. dim: sunlight taken away. col: colour of the air. fall: what comes down
const RAIN = { col: [0.62, 0.7, 0.8], size: [0.022, 0.62], sway: 0, kind: 0 }, SNOW = { col: [1.15, 1.2, 1.3], size: [0.055, 0.055], sway: 0.35, kind: 1 };
export const WEATHER = {
  clear: { name: '', over: 0, vis: 0, dim: 0, wet: 0, snow: 0, amt: 0, wind: 0 },
  flurry: { name: 'Light snow', over: 0.25, vis: 0, dim: 0.1, wet: 0, snow: 0.12, amt: 0.16, wind: 1, v: [0.7, -2.4, 0.4], fall: SNOW },
  rain: { name: 'Rain', over: 0.7, vis: 190, dim: 0.6, wet: 1, snow: 0, amt: 0.72, wind: 2, col: [0.42, 0.49, 0.57], v: [1.6, -21, 0.9], fall: RAIN, hiss: 0.5, gust: 0.12 },
  storm: { name: 'Thunderstorm', over: 1, vis: 120, dim: 0.86, wet: 1, snow: 0, amt: 1, wind: 6, col: [0.22, 0.26, 0.34], v: [6, -25, 3.4], fall: RAIN, hiss: 1, gust: 0.4, fierce: 1, bolts: 1 },
  snow: { name: 'Snow', over: 0.75, vis: 130, dim: 0.5, wet: 0, snow: 0.95, amt: 0.6, wind: 2, col: [0.72, 0.79, 0.88], v: [1.4, -2.8, 0.8], fall: SNOW, gust: 0.12 },
  blizzard: { name: 'Blizzard', over: 1, vis: 36, dim: 0.8, wet: 0, snow: 1, amt: 1, wind: 11, col: [0.74, 0.81, 0.9], v: [12, -4.4, 6.5], fall: { ...SNOW, sway: 0.2, size: [0.05, 0.085] }, gust: 1, fierce: 1 },
  sand: { name: 'Sandstorm', over: 0.4, vis: 32, dim: 0.62, wet: 0, snow: 0, amt: 1, wind: 14, col: [0.82, 0.58, 0.32], v: [17, -0.8, 7], fall: { col: [1.1, 0.78, 0.42], size: [0.045, 0.3], sway: 0.1, kind: 0 }, gust: 1, fierce: 1 },
  ash: { name: 'Ashstorm', over: 0, vis: 46, dim: 0.35, wet: 0, snow: 0, amt: 0.9, wind: 7, col: [0.4, 0.17, 0.1], v: [7, -3, 3], fall: { col: [2.6, 0.85, 0.2], size: [0.05, 0.05], sway: 0.4, kind: 2 }, gust: 0.8, fierce: 1 },
  souls: { name: 'Soulfall', over: 0, vis: 48, dim: 0.3, wet: 0, snow: 0, amt: 0.55, wind: 1, col: [0.1, 0.3, 0.32], v: [0.5, 1.7, 0.3], fall: { col: [0.5, 2.4, 2], size: [0.06, 0.13], sway: 0.6, kind: 2 }, gust: 0.35, fierce: 1 },
  // Olympus: every stretch of the road has its own sky
  gilded: { name: '', over: 0, vis: 0, dim: 0, wet: 0, snow: 0, amt: 0.22, wind: 2, v: [1.6, -0.5, 1.1], fall: { col: [2.2, 1.45, 0.5], size: [0.035, 0.035], sway: 0.7, kind: 2 }, gust: 0.05 },
  warsand: { name: 'The Sands of War', say: 1, over: 0.05, vis: 118, tint: 0.88, dim: 0.42, wet: 0, snow: 0, amt: 1, wind: 14, col: [0.95, 0.55, 0.22], v: [19, -0.9, 8], fall: { col: [1.25, 0.8, 0.4], size: [0.045, 0.36], sway: 0.12, kind: 0 }, gust: 1 },
  embers: { name: '', over: 0.1, vis: 0, dim: 0, wet: 0, snow: 0, amt: 0.45, wind: 4, v: [3.4, 1.1, 1.8], fall: { col: [2.8, 0.95, 0.2], size: [0.045, 0.045], sway: 0.5, kind: 2 }, gust: 0.25 },
  styx: { name: 'Breath of the Dead', say: 1, over: 0.15, vis: 250, tint: 0.5, dim: 0.1, wet: 0, snow: 0, amt: 0.6, wind: 1, col: [0.08, 0.26, 0.3], v: [0.6, 2.1, 0.4], fall: { col: [0.45, 2.2, 1.9], size: [0.06, 0.15], sway: 0.6, kind: 2 }, gust: 0.4 },
  wrath: { name: 'The Wrath of Zeus', say: 1, over: 0.5, vis: 210, tint: 0.7, dim: 0.35, wet: 1, snow: 0, amt: 1, wind: 8, col: [0.10, 0.13, 0.24], v: [9, -27, 5], fall: RAIN, hiss: 1, gust: 0.7, wrath: 1 },
  hours: { name: 'The Sand Falls Up', say: 1, over: 0.2, vis: 230, tint: 0.62, dim: 0.2, wet: 0, snow: 0, amt: 0.85, wind: 1, col: [0.46, 0.27, 0.12], v: [0.3, 3.2, 0.2], fall: { col: [2.4, 1.5, 0.5], size: [0.03, 0.16], sway: 0.25, kind: 2 }, gust: 0.3 },
  embers6: { name: 'Falling Embers', over: 0, vis: 0, dim: 0, wet: 0, snow: 0, amt: 0.4, wind: 2, v: [0.8, -1.4, 0.6], fall: { col: [2.2, 0.9, 0.3], size: [0.03, 0.1], sway: 0.7, kind: 2 }, gust: 0.12 },
  stars: { name: 'Star shower', over: 0, vis: 0, dim: 0, wet: 0, snow: 0, amt: 0.5, wind: 3, v: [4, -9, 2], fall: { col: [1.7, 1.2, 0.5], size: [0.02, 0.6], sway: 0, kind: 2 }, gust: 0.06, fierce: 1 },
};
// which creatures a kind of weather brings out: [key, weight, lowest level of the hero]
const OUT = {
  rain: [['croaker', 3, 1], ['dew_slime', 3, 1], ['drowned', 2, 5], ['mirelurk', 2, 8]], storm: [['drowned', 3, 1], ['croaker', 2, 1], ['mirelurk', 3, 6], ['wight', 2, 8], ['mothman', 1.4, 10], ['werewolf', 1, 14], ['ogre', 1, 14]],
  snow: [['frost_sprite', 4, 1], ['gloomwolf', 3, 3], ['snow_lynx', 2, 7], ['revenant', 1.4, 10]], blizzard: [['revenant', 4, 1], ['frost_sprite', 3, 1], ['snow_lynx', 3, 1], ['yeti', 1.4, 12]], sand: [['scuttler', 4, 1], ['sand_wraith', 3, 6], ['mummy', 2, 6], ['basilisk', 0.8, 14]],
  ash: [['ash_wraith', 3, 1], ['imp', 2, 1], ['phoenixling', 1.4, 1], ['fire_elemental', 1.4, 1], ['charred', 2, 1]], souls: [['banshee', 3, 1], ['shade', 2, 1], ['lich', 0.8, 1], ['grave_knight', 1, 1], ['nightmare', 1, 1]], stars: [['star_archer', 2, 1], ['dream_moth', 2, 1], ['star_scorpion', 1.4, 1], ['ink_knight', 1.4, 1]],
};
const SKY = { storm: [['thunderbird', 3, 1], ['storm_djinn', 2, 1], ['volt_orb', 3, 1], ['zephyr', 3, 1]], rain: [['zephyr', 3, 1], ['volt_orb', 2, 1], ['harrier', 2, 1]], snow: [['zephyr', 3, 1], ['harrier', 2, 1]] };
const COLD = new Set(['frostfell', 'peaks']);
// what a front means in one place
function local(front, dim, bk, z) {
  if (dim === 6) return 'embers6'; if (dim === 5) { z = -z; return z < 350 ? 'gilded' : z < 575 ? 'warsand' : z < 880 ? 'gilded' : z < 1090 ? 'embers' : z < 1306 ? 'styx' : z < 1482 ? 'hours' : 'wrath'; } if (dim === 1) return front === 'fierce' || front === 'cold' ? 'ash' : 'clear'; if (dim === 3) return front === 'fair' ? 'clear' : 'souls'; if (dim === 4) return front === 'fair' ? 'clear' : 'stars';
  if (dim === 0 && bk === 'desert') return front === 'fierce' ? 'sand' : 'clear'; if (dim === 0 && COLD.has(bk)) return { fair: 'flurry', wet: 'snow', cold: 'snow', fierce: 'blizzard' }[front];
  return { fair: 'clear', wet: 'rain', cold: 'snow', fierce: 'storm' }[front];
}
export const WX_BUTTONS = [['auto', 'Changing'], ['clear', 'Clear'], ['rain', 'Rain'], ['storm', 'Thunder'], ['snow', 'Snow'], ['blizzard', 'Blizzard'], ['sand', 'Sandstorm'], ['ash', 'Ash'], ['souls', 'Souls'], ['stars', 'Stars']];

const W = {
  // the kind of weather over your head right now
  get wx() { return this.air && this.air.a > 0.35 ? this.air.k : 'clear'; },
  get raining() { return (this.wx === 'rain' || this.wx === 'storm') && !this.cave; },
  get fierce() { return !!WEATHER[this.wx].fierce; },
  // how well creatures see and hear in this weather, and you them
  get wxSight() { return { rain: 0.85, storm: 0.7, blizzard: 0.5, sand: 0.5, ash: 0.7, souls: 0.8 }[this.cave ? 'clear' : this.wx] ?? 1; },
  get wxPace() { return this.sheltered || this.creative ? 1 : { blizzard: 0.86, sand: 0.88, storm: 0.96 }[this.wx] ?? 1; },
  get wxStamina() { return this.sheltered || this.wx !== 'blizzard' || this.warm ? 1 : 0.68; },
  setWeather(k) { const L = (this.log.wx ??= { f: 'fair', until: this.clock + 200 }); L.hold = k === 'auto' ? null : k; if (k === 'auto') { L.f = 'fair'; L.until = this.clock + 60; } if (this.air) this.air.rush = 4; },
  // called four times a second: which front is over the realm, is there a roof over you
  weatherTick() {
    const L = (this.log.wx ??= { f: 'fair', until: this.clock + 260 + Math.random() * 200 }), P = this.player, W = this.world; if (this.clock > L.until) { if (L.f === 'fair') { const r = Math.random(); L.f = r < 0.4 ? 'wet' : r < 0.78 ? 'fierce' : 'cold'; L.until = this.clock + 170 + Math.random() * 190; } else { L.f = 'fair'; L.until = this.clock + 260 + Math.random() * 420; } }
    const X = Math.floor(P.x), Z = Math.floor(P.z), bk = BIOMES[this.biome ?? 2].key; this.sheltered = W.ready(X, Z) && W.surface(X, Z, Math.min(188, Math.floor(P.y) + 40)) > P.y + 1.6; this.warm = this.lv && Math.max(this.lv.x, this.lv.y, this.lv.z) > 0.55;
    const k = L.hold ?? local(L.f, this.dim, bk, P.z), A = this.air; if (k !== A.want) { A.want = k; const D = WEATHER[k]; if (this.meta.time > 5 && (D.fierce || D.say) && !this.cave && !A.quiet) { this.ui.note(`${D.name}`); (this.log.stat.wx ??= {})[k] = 1; } A.quiet = 0; }
    if (D_ON(this) && this.raining) for (const c in this.crops[this.dim]) this.crops[this.dim][c] -= 0.25; // rain makes crops grow twice as fast
  },
  // every frame: fade from one kind of weather to the next
  weather(dt, live) {
    const A = (this.air ??= { k: 'clear', want: 'clear', a: 0, over: 0, vis: 0, dim: 0, wet: 0, snow: 0, col: [0.5, 0.55, 0.6], flash: 0, quiet: 1, rush: 0 }), P = this.player; this.wt = (this.wt ?? 0) - dt; if (live && this.wt <= 0) { this.wt = 0.25; this.weatherTick(); }
    if (A.realm !== this.dim) { A.realm = this.dim; A.a = 0; A.over = A.wet = A.snow = A.vis = A.dim = A.tint = 0; A.k = 'clear'; A.rush = 3; A.quiet = 1; this.wt = 0; } A.rush = Math.max(0, A.rush - dt); const r = dt * (A.rush > 0 ? 1.6 : 0.16);
    if (A.k !== A.want) { A.a = Math.max(0, A.a - r); if (A.a <= 0) A.k = A.want; } else A.a = Math.min(1, A.a + r); const D = WEATHER[A.k], q = Math.min(1, dt * (A.rush > 0 ? 2.4 : 0.35)), T = WEATHER[A.want]; for (const k of ['over', 'dim', 'wet']) A[k] = lerp(A[k], T[k], q); A.tint = lerp(A.tint ?? 0, T.tint ?? 0, q); A.snow = lerp(A.snow, T.snow, q * (T.snow > A.snow ? 0.35 : 0.2)); A.vis = lerp(A.vis, T.vis ? 1 / T.vis : 0, q); if (T.col) for (let i = 0; i < 3; i++) A.col[i] = lerp(A.col[i], T.col[i], q);
    A.flash = Math.max(0, A.flash - dt * (A.flash > 0.5 ? 9 : 2.2)); this.R.weather(A, this.redMoon ?? 0); this.R.precip(dt, D, A.a * D.amt * (this.cave || this.under ? 0 : 1), this.world, P);
    const sh = this.sheltered || this.cave ? (this.cave ? 0 : 0.35) : 1, on = live && this.state === 'play' ? sh * (this.under ? 0.2 : 1) * A.a : 0; this.audio.air((D.hiss ?? 0) * on, Math.max((D.gust ?? 0) * on, this.state === 'play' ? this.player?.wind ?? 0 : 0), sh < 1); if (live && D.bolts && A.a > 0.7) this.thunder(dt); if (live && this.dim === 5) this.wrath(dt);
    if (live && A.a > 0.6 && D.wind > 9 && !this.sheltered && !this.cave && Math.random() < dt * 9) { const v = D.v; this.parts.add(P.x - v[0] * 0.7 + (Math.random() - 0.5) * 18, P.y + Math.random() * 3, P.z - v[2] * 0.7 + (Math.random() - 0.5) * 18, v[0], 0.4, v[2], 0.1, 1.4, A.k === 'sand' ? [0.85, 0.62, 0.36] : [0.92, 0.95, 1], 0, 0); }
  },
  // Olympus: lightning crawls through the wheel over the throne. Close to Zeus it hits the mountains, the giants and the road
  wrath(dt) {
    this.wrT = (this.wrT ?? 3) - dt; if (this.wrT > 0) return; const P = this.player, W = this.world, U = this.R.U, F = U.uOfl.value, s = U.uOly.value.x, A = this.air; this.wrT = lerp(5.5, 1.5, s) * (0.65 + Math.random() * 0.9);
    const r = Math.random(), a = Math.random() * 6.283, q = Math.random() * lerp(500, 1500, s); F.set(Math.cos(a) * q, lerp(-3300, -2350, s) + Math.sin(a) * q, lerp(0.7, 1, s), r < 0.45 ? 0.02 + Math.random() : 0); const d = Math.hypot(P.x, P.z + 3000); if (s < 0.6) { if (Math.random() < 0.3) this.audio.thunder(105); return; }
    if (r < 0.62) { A.flash = Math.max(A.flash, 0.22); this.audio.thunder(70 + Math.random() * 40); return; } if (r > 0.95 && !this.boss && !this.trial && !this.sheltered && !P.dead) { this.boltT = 0; return this.thunder(0); }
    for (let i = 0; i < 12; i++) { const an = P.yaw + (Math.random() - 0.5) * (Math.random() < 0.75 ? 1.5 : 6.283), q2 = 60 + Math.random() * 130, x = P.x - Math.sin(an) * q2, z = P.z - Math.cos(an) * q2; if (Math.abs(x) < 34 && i < 10) continue; const X = Math.floor(x), Z = Math.floor(z); if (!W.ready(X, Z)) continue; const y = W.surface(X, Z, 188); if (y < 44 && i < 11) continue; const D = Math.hypot(x - P.x, z - P.z); this.R.bolt(x, y, z, { h: 260, w: 1.5, len: 0.8, col: [0.7, 0.85, 1.25] }); A.flash = clamp(1.05 - D / 260, 0.35, 0.8); this.audio.thunder(D * 0.6); this.shake(clamp(0.6 - D * 0.003, 0.1, 0.45)); this.blastFx(x, y, z, 6, FXC.storm); return; }
  },
  thunder(dt) {
    this.boltT = (this.boltT ?? 4) - dt; if (this.boltT > 0) return; const P = this.player, W = this.world, A = this.air; this.boltT = 4 + Math.random() * 9; if (Math.random() < 0.4) { A.flash = 0.35 + Math.random() * 0.3; this.audio.thunder(60 + Math.random() * 60); return; }
    // now and then it goes for you, more often for a creature out in the open
    let x, z, own = 0; const r = Math.random(), out = (m) => W.surface(Math.floor(m.x), Math.floor(m.z)) <= m.y + m.h + 1; if (r < 0.2 && !this.sheltered && !this.cave && !this.boss && !P.dead) { x = P.x; z = P.z; own = 1; } else { const L = r < 0.65 ? this.mobs.filter((m) => !m.dead && !m.D.folk && !m.pal && !m.D.boss && this.near(m, 60) && !this.near(m, 7) && out(m)) : []; if (L.length) { const m = L[(Math.random() * L.length) | 0]; x = m.x; z = m.z; } else { const a = Math.random() * 6.283, d = 14 + Math.random() * 60; x = P.x + Math.cos(a) * d; z = P.z + Math.sin(a) * d; } }
    if (!W.ready(Math.floor(x), Math.floor(z))) return; const y = W.surface(Math.floor(x), Math.floor(z)); if (!own && Math.hypot(x - P.x, z - P.z) > 12) return this.strikeAt(x, y, z); const ring = this.R.ring(x, y, z, 3, FXC.storm); this.rings.add(ring); let t = 0; const step = () => { t += 0.05; ring.t(Math.min(1, t / 1.3)); if (this.world !== W) return; if (Math.random() < 0.6) this.sparks(x + (Math.random() - 0.5) * 3, y + 0.2, z + (Math.random() - 0.5) * 3, FXC.storm, 2); if (t < 1.3) return this.later(0.05, step); ring.free(); this.rings.delete(ring); this.strikeAt(x, y, z); }; this.later(0.05, step);
  },
  // a bolt that lands: hurts whatever stands there, friend or foe
  strikeAt(x, y, z, o = {}) {
    const P = this.player, d = Math.hypot(P.x - x, P.y - y, P.z - z), A = this.air; this.R.bolt(x, y, z); if (A) A.flash = clamp(1.25 - d / 90, 0.3, 1); this.audio.thunder(d); this.blastFx(x, y, z, 3, FXC.storm); this.shake(clamp(0.8 - d * 0.02, 0, 0.7)); if (o.show) return;
    for (const m of this.mobs) if (!m.dead && !m.D.folk && !m.pal && Math.hypot(m.x - x, m.z - z) < 3 + m.w / 2 && Math.abs(m.y - y) < 4) m.hurt(m.maxHp * (m.big ? 0.05 : 0.45), 40, { x: 0, z: 0 }, { env: 1 });
    if (Math.hypot(P.x - x, P.z - z) < 2.9 && Math.abs(P.y - y) < 3) this.hitPlayer(P.maxHp * 0.24, { x, z: z + 0.01, D: { name: 'A bolt of lightning' } }, { fx: 'storm', np: 1, kb: 6 });
  },
  // foes that only come out in this weather
  wxFoes() { if (this.cave) return null; const L = (this.dim === 2 ? SKY : OUT)[this.wx], lv = this.creative ? 99 : this.player.level; if (!L) return null; const o = L.filter((l) => lv >= l[2] && MOBS[l[0]]).map((l) => [l[0], l[1]]); return o.length ? o : null; },
};
const D_ON = (G) => !G.creative || !G.opts.stopclock;
export const extendWeather = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(W));

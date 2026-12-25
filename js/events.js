// Things that happen to you: a star falls, a wanderer passes by, someone from another world steps into yours.
import { MOBS } from './mobs.js';
import { BLOCKS, B } from './blocks.js';
import { SHOPS, ITEMS } from './items.js';
import { FXC } from './entities.js';
import { Rig, getModel } from './models.js';
import { INVADERS } from './night.js';
import { scaled } from './moon.js';
import { clamp } from './noise.js';

const DAY = 1200, FIRE = [1, 0.55, 0.16];
const NAMES = { invader_knight: ['Ser Aldric the Unburied', 'Knight-Captain Vess', 'Garrow Ironvow', 'Oathless Bertrand'], invader_reaver: ['Skaldi Two-Axes', 'Red Hroth', 'Ulfa the Unfed', 'Maneater Dagna'], invader_witch: ['Mother Quill', 'Ilsabet of the Ninth Page', 'Witch-Judge Corvina', 'Old Nan Cinder'], invader_ranger: ['Silent Teodric', 'Wren the Patient', 'Huntsman Kael', 'Lady Hawkmoth'] };
// [item, how many, price, earliest realm]
const WARES = [['skyiron_ingot', 2, 720], ['blood_shard', 6, 520], ['star_glass', 3, 430], ['bolt_turret', 1, 380], ['spike_trap', 6, 220], ['barricade', 8, 170], ['flame_trap', 2, 260], ['potion_heal', 3, 330], ['echo_stone', 3, 470], ['rune_shard', 8, 380], ['silk', 10, 140], ['sunstone', 4, 360], ['ruby', 2, 640], ['dewdrop', 1, 3300], ['wolf_ring', 1, 4200], ['pack_charm', 1, 5200], ['ring_vigor', 1, 1600], ['moonsilver_ingot', 3, 620], ['arrow', 40, 110], ['glider', 1, 5200, 1], ['emberite_ingot', 2, 1500, 1], ['myth_essence', 1, 4400, 1], ['storm_shard', 6, 1900, 2], ['aetherglass', 4, 1900, 2], ['soulglass', 4, 3600, 3], ['griffon_charm', 1, 9000, 2], ['star_dust', 5, 7000, 4]];

SHOPS.merchant.t = [['golden_treat', 2, 240], ...WARES.slice(0, 7).map((w) => w.slice(0, 3))];
const E = {
  get evLog() { return (this.log.ev ??= { next: this.clock + 460, n: 0 }); },
  clearEvents() { this.comet?.rig.free(); this.comet = null; this.invader = null; this.wander = null; },
  // once a second
  eventTick() {
    this.deepest();
    if (this.dim > 4) return;    const L = this.evLog, P = this.player, c = L.cur; if (c) { this.eventNow(c); return; } if (this.clock < L.next || P.dead || this.boss || this.trial || this.host || this.cave || (this.creative && !this.opts.spawns) || (this.dim === 0 && this.redDay === Math.floor(this.clock / DAY) && (this.clock / DAY) % 1 > 0.42)) return;
    const o = ['meteor', 'merchant']; if (P.level >= 7 && !this.creative && this.baseD(P.x, P.z) > 120) o.push('invader', 'invader'); const k = o.filter((q) => q !== L.last)[(Math.random() * o.filter((q) => q !== L.last).length) | 0]; if (this.callEvent(k)) { L.last = k; L.n++; } else L.next = this.clock + 25;
  },
  endEvent() { const L = this.evLog; L.cur = null; L.next = this.clock + 480 + Math.random() * 560; },
  spot(lo, hi, h, w, f) { const P = this.player, W = this.world; for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, r = lo + Math.random() * (hi - lo), x = Math.floor(P.x + Math.cos(a) * r) + 0.5, z = Math.floor(P.z + Math.sin(a) * r) + 0.5, X = Math.floor(x), Z = Math.floor(z); if (!W.ready(X, Z)) continue; const y = W.surface(X, Z); if (y < 8 || W.block(X, y - 1, Z).liquid || W.block(X, y, Z).liquid || !this.fits(x, y, z, h, w) || (f && !f(x, y, z))) continue; return { x, y, z }; } return null; },
  callEvent(k) {
    const L = this.evLog, P = this.player; if (this.cave) { this.ui.toast('Go up to the open sky first'); return false; } if (L.cur) { this.wander && (this.wander.gone = true); this.invader && (this.invader.gone = true); this.clearEvents(); L.cur = null; }
    if (k === 'meteor') { const W = this.world, flat = (x, y, z) => { for (const [i, j] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const s = W.surface(Math.floor(x + i), Math.floor(z + j)); if (Math.abs(s - y) > 3 || W.block(Math.floor(x + i), s, Math.floor(z + j)).liquid || W.block(Math.floor(x + i), s - 1, Math.floor(z + j)).liquid) return false; } for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (let q = -3; q < 3; q++) if (W.touched(Math.floor(x) + i, y + q, Math.floor(z) + j)) return false; return this.baseD(x, z) > 40; }, s = this.spot(38, 72, 1, 0.8, flat) ?? this.spot(30, 90, 1, 0.8, flat); if (!s) return false; L.cur = { k, ...s, dim: this.dim, until: this.clock + DAY * 0.8 }; this.dropStar(L.cur); return true; }
    if (k === 'merchant') { const s = this.spot(20, 36, 2.1, 0.8, (x, y, z) => this.fits(x, y, z, 3, 2)); if (!s) return false; const best = Math.max(this.dim, 0, ...this.log.ways.map((w) => w.dim)), pool = WARES.filter((w) => (w[3] ?? 0) <= best && !this.tooSoon(w[0])), t = [['golden_treat', 2, 240]]; while (t.length < 8) t.push(pool.splice((Math.random() * pool.length) | 0, 1)[0].slice(0, 3)); L.cur = { k, ...s, dim: this.dim, until: this.clock + 420, t }; this.ui.banner('A Traveller', 'Zahir the Wanderer has set down his pack nearby', 'soft'); this.sfx('quest', null, 0.6, 1.3); return true; }
    if (k === 'invader') { const key = INVADERS[(Math.random() * 4) | 0], D = MOBS[key], s = this.spot(20, 30, D.h, D.w) ?? this.spot(12, 34, D.h, D.w); if (!s) return false; const m = this.spawn(key, s.x, s.y, s.z, { scale: 1 }); if (!m) return false; const name = NAMES[key][(Math.random() * 4) | 0]; scaled(m, Math.max(1, P.level * 0.92), { D: { name } }); m.src = { killed: 0 }; m.keep = 1; m.aggro = true; m.state = 'chase'; m.fade = 1; m.cool = 1.6; this.invader = m; L.cur = { k, dim: this.dim, until: this.clock + 260 }; this.far = 0; this.ui.banner('You Have Been Invaded', name, 'boss'); this.sfx('gate', null, 1, 0.55); this.audio.play('howl', 0.5, 0.8); this.shake(0.35); this.parts.burst(m.x, m.y + 1, m.z, [1, 0.12, 0.08], 60, 4, 0.14, 1, -1, 1.2); return true; }
    return false;
  },
  eventNow(c) {
    const P = this.player, W = this.world, X = Math.floor(c.x), Z = Math.floor(c.z), here = c.dim === this.dim;
    if (c.k === 'meteor') { if (!here) { if (this.clock > c.until) this.endEvent(); return; } if (!c.hit && !this.comet && W.ready(X, Z)) this.impact(c); if (c.hit && this.near(c, 60) && W.ready(X, Z) && c.ores && !c.ores.some(([x, y, z]) => W.block(x, y, z).key === 'skyiron_ore')) { this.log.stat.meteors = (this.log.stat.meteors ?? 0) + 1; this.ui.note('You took everything the star had'); this.endEvent(); } else if (this.clock > c.until && !this.near(c, 50)) this.endEvent(); }
    else if (c.k === 'merchant') { SHOPS.merchant.t = c.t; if (this.clock > c.until && (!here || !this.near(c, 9)) && this.ui.panel !== 'shop') { if (this.wander && !this.wander.gone) { this.wander.gone = true; this.puff(this.wander.x, this.wander.y + 1, this.wander.z, [1, 0.85, 0.5], 40); } if (here && this.near(c, 70)) this.ui.note('The wanderer has moved on'); this.wander = null; return this.endEvent(); } if (here && this.near(c, 60) && W.ready(X, Z) && (!this.wander || this.wander.gone)) { this.wander = this.spawn('folk_merchant', c.x, this.floor(c.x, c.y + 1.5, c.z), c.z, { home: { x: c.x, z: c.z }, scale: 1 }); if (this.wander) { this.wander.keep = 1; this.puff(c.x, c.y + 1, c.z, [1, 0.85, 0.5], 30); } } }
    else if (c.k === 'invader') { const m = this.invader; if (!m || !here) { this.invader = null; return this.endEvent(); } if (m.dead) { this.log.stat.invaders = (this.log.stat.invaders ?? 0) + 1; this.invader = null; this.stop = 0.2; this.ui.banner('Invader Defeated', m.D.name, 'gold'); this.sfx('win'); for (const [k, n] of this.rollLoot('bloodmoon', 3)) this.give(k, n, m.x, m.y + 1, m.z); return this.endEvent(); }
      const go = (t) => { m.gone = true; this.parts.burst(m.x, m.y + 1, m.z, [1, 0.12, 0.08], 50, 3, 0.13, 1, -1, 1.2); this.invader = null; if (t) this.ui.note(t); this.endEvent(); }; if (P.dead) return go(); if (m.gone) return go('The invader is gone'); this.far = this.near(m, 55) ? 0 : (this.far ?? 0) + 1; if (this.baseD(P.x, P.z) < 100) return go('The invader will not follow you home'); if (this.far > 12 || this.clock > c.until) return go('The invader has lost you'); if (!m.aggro && !m.foe) { m.aggro = true; m.state = 'chase'; } this.ui.bossBar(m); }
  },
  // ---- the falling star
  dropStar(c) { const a = Math.random() * 6.283; this.comet = { c, t: 0, len: 5, x: c.x + Math.cos(a) * 95, y: c.y + 125, z: c.z + Math.sin(a) * 95, rig: new Rig(this.R, getModel('meteor'), { shadow: false }) }; this.ui.banner('A Star Is Falling', 'Look up', 'soft'); this.sfx('gate', null, 0.7, 0.7); },
  runEvents(dt) {
    const C = this.comet; if (!C) return; C.t += dt; const u = Math.min(1, C.t / C.len), c = C.c, x = C.x + (c.x - C.x) * u, y = C.y + (c.y + 1 - C.y) * (u * 0.8 + u * u * 0.2), z = C.z + (c.z - C.z) * u; C.rig.place(x, y, z, C.t * 3, 1.9, C.t * 2.2); C.rig.u.uLt.value.set(1, 0.8, 0.5, 1);
    for (let i = 0; i < 5; i++) { const q = Math.random(); this.parts.add(x + (Math.random() - 0.5) * 2.4 + (C.x - c.x) * 0.01 * q, y + (Math.random() - 0.5) * 2.4 + q, z + (Math.random() - 0.5) * 2.4 + (C.z - c.z) * 0.01 * q, (Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2, 0.5 + Math.random() * 0.7, 1.1 + Math.random() * 0.8, q < 0.3 ? [0.6, 0.85, 1] : FIRE, 1, -0.3); }
    if (u > 0.6 && Math.random() < dt * 14) this.shake(0.06 * u); if (u >= 1) { C.rig.free(); this.comet = null; this.impact(c); }
  },
  impact(c) {
    const P = this.player, W = this.world, X = Math.floor(c.x), Z = Math.floor(c.z), y0 = Math.floor(c.y), R = 5.6, own = (x, y, z) => W.touched(x, y, z) && !c.hit, seen = !c.hit; c.hit = 1; c.ores = [];
    for (let i = -6; i <= 6; i++) for (let k = -6; k <= 6; k++) { const d = Math.hypot(i, k) + (Math.random() - 0.5) * 0.7; if (d > R) continue; const x = X + i, z = Z + k, f = y0 - Math.round(3.4 * (1 - (d / R) ** 2)), s = Math.min(180, W.surface(x, z) + 9); for (let y = s; y >= f; y--) { const b = W.block(x, y, z); if (!b.id || !isFinite(b.hard) || own(x, y, z)) continue; W.set(x, y, z, 0); } if (W.block(x, f - 1, z).solid && Math.random() < 1.25 - d / R) W.set(x, f - 1, z, B.meteor_rock); }
    const by = y0 - 4; for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) for (let j = 0; j < 4; j++) { const d = Math.hypot(i, (j - 1) * 1.1, k); if (d > 2.15 + Math.random() * 0.3) continue; const x = X + i, y = by + j, z = Z + k, ore = Math.random() < 0.52; if (W.set(x, y, z, ore ? B.skyiron_ore : B.meteor_rock) && ore) c.ores.push([x, y, z]); } if (!c.ores.length) { W.set(X, by + 2, Z, B.skyiron_ore); c.ores.push([X, by + 2, Z]); }
    const d = Math.hypot(P.x - c.x, P.z - c.z); if (this.air) this.air.flash = clamp(1.3 - d / 120, 0.2, 1); this.audio.thunder(d * 0.5); this.shake(clamp(1.3 - d / 90, 0.2, 1.1)); this.blastFx(c.x, y0, c.z, 9, FIRE); for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, v = 3 + Math.random() * 11; this.parts.add(c.x, y0, c.z, Math.cos(a) * v, 5 + Math.random() * 13, Math.sin(a) * v, 0.2 + Math.random() * 0.25, 1.8, i % 3 ? FIRE : [0.6, 0.85, 1], 1, 9); } if (d < 8) this.hitPlayer(P.maxHp * 0.45, { x: c.x, z: c.z, D: { name: 'A falling star' } }, { np: 1, kb: 14, fx: 'fire' });
    if (seen) for (let i = 0; i < 4; i++) { const a = i * 1.57 + Math.random(), x = c.x + Math.cos(a) * 4, z = c.z + Math.sin(a) * 4, m = this.spawn('starspawn', x, W.surface(Math.floor(x), Math.floor(z)) + 0.02, z, { scale: 1 }); if (m) { scaled(m, Math.max(1, P.level * 0.85)); m.keep = 1; m.fade = 1; } }
  },
  // compass and map: what is going on, and where
  eventMark() { const c = this.log.ev?.cur; if (!c || c.dim !== this.dim || c.k === 'invader') return null; return c.k === 'meteor' ? { x: c.x, y: c.y, z: c.z, col: 'w', ev: 'star_glass', hue: '#9fd8ff', label: 'Fallen star' } : { x: c.x, y: c.y, z: c.z, col: 'w', ev: 'egg_folk_merchant', hue: '#ffd27a', label: 'Zahir the Wanderer' }; },
};
export const extendEvents = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(E));

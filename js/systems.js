// Everything that sits on top of the basic world rules: Creative mode, realm gates, spells, gadgets, villagers, bounties, trials, mastery and Myth tiers.
import { BLOCKS, B, H, DOORS, doorId, torchHold, HANG } from './blocks.js';
import { DIMS, BIOMES, LAVA_SEA } from './worldgen.js';
import { STRUCTS } from './structures.js';
import { ITEMS, SPELLS, SHOPS, LOOT } from './items.js';
import { MOBS } from './mobs.js';
import { Drop, FXC, wrap } from './entities.js';
import { clamp, rng } from './noise.js';

import { extendWild } from './wild.js';
import { CAST } from './specials.js';

export const GATES = {
  ember: { from: 0, to: 1, key: 'ember_key', block: 'gate', frame: 'gate_frame', col: [0.5, 0.15, 0.05], open: 'The Realm Gate Burns', step: 'Step through to Emberdeep', cold: 'The gate is cold. It needs an Ember Key.', name: 'Emberdeep', sub: 'Realm of the Forge', build: ['forge_tile', 'forge_brick', 'basalt'] },
  sky: { from: 0, to: 2, key: 'storm_key', block: 'gate_sky', frame: 'sky_frame', col: [0.2, 0.4, 0.6], open: 'The Storm Gate Wakes', step: 'Step through to Skyreach', cold: 'The gate is silent. It needs a Storm Key.', name: 'Skyreach', sub: 'The Shattered Heights', build: ['marble_tile', 'marble_brick', 'skystone'] },
  void: { from: 2, to: 3, key: 'umbral_key', block: 'gate_void', frame: 'void_frame', col: [0.45, 0.1, 0.35], open: 'The Umbral Gate Opens', step: 'Step through to the Hollow', cold: 'The gate drinks your light. It needs an Umbral Key.', name: 'The Hollow', sub: 'Realm Beneath Death', build: ['void_tile', 'void_brick', 'voidstone'] },
  myth: { from: 3, to: 4, key: 'first_key', block: 'gate_myth', frame: 'myth_frame', col: [0.6, 0.42, 0.12], open: 'The First Gate Opens', step: 'Step through to The Unwritten', cold: 'The gate is older than keys. It wants the First Key.', name: 'The Unwritten', sub: 'Where Myths Begin', build: ['myth_tile', 'myth_brick', 'blankstone'] },
};
// old worlds keep the first gate under the plain numbers 0 and 1
export const gateSlot = (k, dim) => (k === 'ember' ? dim : k + dim);
export const RANKS = [10, 50, 150], BOSS_RANKS = [1, 3, 8], MYTH_MAX = 10;
const TRIALS = [
  { mobs: ['draugr', 'bone_archer', 'gnarl', 'scuttler', 'weaver'], elite: 'warden', echo: 60 },
  { mobs: ['hound', 'imp', 'ashen_knight', 'golem'], elite: 'castellan', echo: 260 },
  { mobs: ['harpy', 'zephyr', 'storm_sentinel', 'griffling'], elite: 'valkyr', echo: 700 },
  { mobs: ['shade', 'bonehound', 'watcher_eye', 'gloomcrawler'], elite: 'reaper', echo: 1300 },
  { mobs: ['ink_knight', 'star_archer', 'page_swarm', 'dream_moth', 'paradox', 'star_scorpion', 'unsung_hero'], elite: 'inkbound', echo: 2600 },
].map((t) => ({ ...t, mobs: t.mobs.filter((k) => MOBS[k]) }));
// what the boards ask for: creature, how many, echoes, reward, realm
const BOUNTY = [['gnarl', 6, 120], ['draugr', 6, 160], ['scuttler', 6, 160], ['weaver', 5, 220], ['gloomwolf', 6, 180], ['bone_archer', 5, 200], ['wisp', 4, 260], ['harpy', 5, 420], ['mummy', 6, 520], ['scarab', 6, 460], ['troll', 3, 700], ['mirelurk', 4, 640], ['warden', 1, 900], ['hound', 6, 1600, 1], ['imp', 6, 1500, 1], ['castellan', 1, 4200, 1], ['zephyr', 5, 3600, 2], ['storm_sentinel', 4, 4400, 2], ['griffling', 4, 4200, 2], ['valkyr', 1, 12000, 2], ['shade', 5, 7000, 3], ['bonehound', 6, 7000, 3], ['watcher_eye', 4, 8000, 3], ['reaper', 1, 24000, 3], ['raider', 8, 240], ['werewolf', 2, 620], ['cyclops', 2, 900], ['basilisk', 2, 800], ['yeti', 2, 900], ['bog_hag', 3, 560], ['fire_elemental', 5, 1900, 1], ['chain_devil', 3, 2100, 1], ['drake', 2, 3000, 1], ['clockwork_soldier', 6, 4200, 2], ['sky_pirate', 6, 4000, 2], ['cloud_giant', 2, 6000, 2], ['ghoul', 8, 7600, 3], ['grave_knight', 4, 8600, 3], ['nightmare', 4, 8200, 3], ['ink_knight', 5, 15000, 4], ['star_scorpion', 4, 16000, 4], ['golden_sentinel', 3, 18000, 4], ['chimera', 3, 18000, 4], ['astral_drake', 2, 24000, 4]].filter((b) => MOBS[b[0]]);
const GIFTS = [['rune_shard', 3], ['potion_heal', 2], ['echo_stone', 2], ['iron_ingot', 6], ['moonsilver_ingot', 2], ['recall_rune', 1], ['cooked_meat', 6]], GIFTS2 = [['myth_essence', 1], ['rune_shard', 8], ['potion_wrath', 2], ['runegold_ingot', 3], ['dewdrop', 1], ['echo_stone', 6]];

const M = {
  // ---- modes
  get creative() { return this.meta?.mode === 'creative'; },
  setMode(m) { const P = this.player; this.meta.mode = m; if (m === 'creative') { this.meta.touched = 1; P.hp = P.maxHp; P.venom = P.burn = P.slow = P.hex = 0; } else if (P.flying) { P.flying = false; } document.body.classList.toggle('creative', m === 'creative'); document.body.classList.toggle('flying', !!P.flying); this.inv.free = m === 'creative'; this.ui.stale = true; this.ui.reset(); },
  later(t, f) { this.timers.push({ t: t + (this.over ?? 0), f, w: this.world }); },
  // what is started by a timer begins where that timer ended, so slow frames neither rush nor delay it
  runTimers(dt) {
    for (const q of this.timers) q.t -= dt; for (let i = 0; i < 40; i++) { const due = this.timers.filter((q) => q.t <= 0); if (!due.length) break; this.timers = this.timers.filter((q) => q.t > 0); for (const q of due) if (q.w === this.world) { this.over = Math.max(-0.2, q.t); try { q.f(); } finally { this.over = 0; } } } this.timers = this.timers.filter((q) => q.w === this.world);
  },

  // ---- Myth tiers and mastery
  get myth() { return this.log?.myth ?? 0; },
  get mythHp() { return this.dim > 4 ? 1 : 1 + this.myth * 0.45; },
  get mythDmg() { return this.dim > 4 ? 1 : 1 + this.myth * 0.2; },
  rank(k) { const n = this.log.kills[k] ?? 0, R = MOBS[k]?.boss || MOBS[k]?.elite ? BOSS_RANKS : RANKS; return R.filter((q) => n >= q).length; },

  // ---- falling out of the world
  fellOut() {
    const P = this.player; if (P.flying || (this.creative && this.dim !== 2)) { P.y = Math.max(P.y, this.dim === 2 ? 10 : 2); P.vy = Math.max(0, P.vy); return; }
    const s = this.safe; if (P.ride) P.dismount(); if (!this.creative) { this.hurtRaw(P.maxHp * (this.dim === 2 ? 0.35 : this.dim > 4 ? 0.2 : 9), 'void'); if (P.dead) { P.vx = P.vy = P.vz = 0; return; } }
    if (s) { P.x = s.x; P.y = s.y + 0.1; P.z = s.z; } P.vx = P.vy = P.vz = 0; P.gliding = false; P.pull = null; P.iframe = 1.5; this.R.pFinal.uniforms.uFlash.value.set(0.5, 0.6, 0.8); this.sfx('gate', null, 0.5, 1.4); this.unstick(); if (!this.creative) this.ui.toast('The wind throws you back');
  },

  // ---- gates between realms
  gateSpec(x, z, r = 9) { for (const q of this.specials.values()) if (q.k === 'gate' && Math.hypot(q.x - x, q.z - z) < r) return q; return null; },
  openGate(t) {
    const kind = Object.keys(GATES).find((k) => GATES[k].frame === BLOCKS[t.id].key), D = GATES[kind], s = this.gateSpec(t.x, t.z, 7); if (!D || !s) return false; if (this.world.block(s.x, s.y, s.z).key === D.block) return true;
    if (!this.creative && !this.inv.count(D.key)) { this.ui.toast(D.cold); return true; }
    for (let i = -2; i <= 2; i++) for (let j = 0; j < 6; j++) this.world.set(s.x + i, s.y + j, s.z, B[D.block]); this.sfx('gate'); this.shake(0.8); this.puff(s.x + 0.5, s.y + 3, s.z + 0.5, D.col.map((v) => Math.min(1, v * 2.2)), 60);
    const S = this.log.stat; if (kind === 'ember') S.gate = (S.gate ?? 0) + 1; else S['gate_' + kind] = (S['gate_' + kind] ?? 0) + 1; this.log.gates[gateSlot(kind, this.dim)] = { x: s.x, y: s.y, z: s.z }; this.ui.banner(D.open, D.step, 'gold'); this.gateCd = 1.5; return true;
  },
  inGate(dt, key) { const kind = Object.keys(GATES).find((k) => GATES[k].block === key); if (!kind || this.gateCd > 0 || this.boss) return; if (this.player.ride) this.player.dismount(); this.gateT += dt; this.R.pFinal.uniforms.uFlash.value.set(...GATES[kind].col).multiplyScalar(Math.min(1, this.gateT)); if (this.gateT > 0.9) { this.gateT = 0; this.sfx('gate'); this.cross(kind); } },
  cross(kind) {
    const P = this.player, L = this.log, D = GATES[kind], here = this.dim, there = here === D.to ? D.from : D.to; this.pickTimer = 0;
    const near = this.gateSpec(P.x, P.z); if (near) L.gates[gateSlot(kind, here)] = { x: near.x, y: near.y, z: near.z };
    const g = L.gates[gateSlot(kind, there)]; if (g) { P.x = g.x + 0.5; P.y = g.y; P.z = g.z + 2; this.enter(there, () => { P.y = this.floor(P.x, g.y + 1, P.z); }); return; }
    if (there === D.from) { this.enter(there, null); const h = this.home; P.x = h[0] + 0.5; P.z = h[2] + 0.5; P.y = 90; this.arrive = () => { P.y = this.world.surface(h[0], h[2]); }; return; }
    P.x = 0.5; P.z = 0.5; P.y = 100; this.enter(there, null); const [x, , z] = this.world.gen.spawnPoint(), y = Math.max(there === 1 ? LAVA_SEA + 4 : 20, this.world.gen.height(x, z)) + 1, [tile, brick, base] = D.build.map((k) => B[k]); P.x = x + 0.5; P.z = z + 2; P.y = y + 1;
    this.arrive = () => {
      const W = this.world; for (let i = -5; i <= 5; i++) for (let k = -4; k <= 5; k++) { for (let j = 0; j < 11; j++) W.set(x + i, y + j, z + k, 0); W.set(x + i, y - 1, z + k, Math.abs(i) === 5 || k === -4 || k === 5 ? brick : tile); for (let j = 2; j < 5; j++) if (W.block(x + i, y - j, z + k).key !== 'emberrock') W.set(x + i, y - j, z + k, base); }
      for (let i = -3; i <= 3; i++) for (let j = 0; j < 8; j++) W.set(x + i, y + j, z, Math.abs(i) === 3 || j === 0 || j === 7 ? B[D.frame] : B[D.block]);
      L.gates[gateSlot(kind, there)] = { x, y: y + 1, z }; P.x = x + 0.5; P.z = z + 2.4; P.y = y; P.yaw = Math.PI; this.ui.banner(D.name, D.sub, 'gold');
    };
  },
  // the compass mark for a thing that stands in another realm: the gate that leads towards it
  gateTowards(dim) {
    const up = { 1: 'ember', 2: 'sky', 3: 'void', 4: 'myth' }, par = { 1: 0, 2: 0, 3: 2, 4: 3 }, path = []; for (let d = dim; d; d = par[d]) path.push(d); if (dim === this.dim) return null; let next = path.find((d) => par[d] === this.dim), kind = next !== undefined ? up[next] : up[this.dim]; if (!kind) return null;
    const g = this.log.gates[gateSlot(kind, this.dim)]; if (g) return { ...g, name: 'Realm Gate' }; const type = { ember: 'gate', sky: 'skygate', void: 'voidgate', myth: 'mythgate' }[kind]; if (!STRUCTS[type].dims.includes(this.dim)) return null; const s = this.world.gen.structs.nearest(type, this.player.x, this.player.z); return s && { x: s.x, y: s.y, z: s.z, name: STRUCTS[type].name };
  },

  // ---- spells
  aim(r = 24) { const P = this.player; if (P.lock && !P.lock.dead) return { x: P.lock.x, y: P.lock.y, z: P.lock.z }; const e = P.eye(), d = P.dir(), f = P.foeAhead(r, 0.94); if (f) return { x: f.x, y: f.y, z: f.z }; const h = this.world.ray(e, d, r), l = h ? Math.max(1, h.d - 0.4) : r * 0.6, x = e.x + d.x * l, z = e.z + d.z * l; return { x, y: this.floor(x, e.y + d.y * l + 0.5, z), z }; },
  castSpell(k) {
    const P = this.player, S = SPELLS[k], dmg = P.spell() * S.d, e = P.eye(), f = P.lock ?? P.foeAhead(24, 0.9), yw = P.yaw; let d = P.dir(); if (f) { const c = f.center(), l = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z) || 1; d = { x: (c.x - e.x) / l, y: (c.y - e.y) / l, z: (c.z - e.z) / l }; } const o = { x: e.x + d.x * 0.7, y: e.y - 0.2 + d.y * 0.7, z: e.z + d.z * 0.7 }; P.combat = Math.max(P.combat, 4);
    const shot = (q, v, s) => { const c = Math.cos(q), n = Math.sin(q); this.shots.push({ ...o, vx: (d.x * c + d.z * n) * v, vy: d.y * v, vz: (d.z * c - d.x * n) * v, sp: v, life: 3, owner: P, spell: 1, dmg, ...s }); };
    if (CAST[k]) return CAST[k](this, P, dmg); if (k === 'firebolt') { shot(0, 25, { col: FXC.fire, size: 0.34, blast: 2.3, mfx: 'fire' }); this.sfx('cast', null, 0.8, 0.8); }
    else if (k === 'frostfan') { for (let i = -3; i <= 3; i++) shot(i * 0.11, 23, { col: FXC.frost, size: 0.2, mfx: 'frost' }); this.sfx('cast', null, 0.8, 1.5); }
    else if (k === 'souls') { for (let i = 0; i < 5; i++) shot((i - 2) * 0.42, 9, { col: FXC.soul, size: 0.26, seek: 5, life: 5, sp: 15 }); this.sfx('cast', null, 0.8, 1.1); }
    else if (k === 'mend') { P.hp = Math.min(P.maxHp, P.hp + (24 + P.maxHp * 0.24 + dmg) * (P.hex > 0 ? 0.5 : 1)); P.regen = P.maxHp * 0.04; P.regenT = 5; this.parts.burst(P.x, P.y + 1, P.z, [0.6, 1, 0.5], 34, 2, 0.08, 1, -2, 1.2); this.sfx('heal'); }
    else if (k === 'chain') { const h = { x: o.x - Math.cos(yw) * -0.3, y: o.y - 0.4, z: o.z, h: 0 }; if (!this.chain(h, dmg, 5, 20, d)) { this.zap(h, { x: o.x + d.x * 12, y: o.y + d.y * 12, z: o.z + d.z * 12 }); } this.sfx('boom', null, 0.5, 2.4); this.sfx('cast', null, 0.6, 1.8); }
    else if (k === 'sunfall') { const t = f ? null : this.aim(); for (let i = 0; i < 3; i++) this.later(0.1 + i * 0.32, () => { const m = f && !f.dead ? f : P.foeAhead(24, 0.3), c = m ? { x: m.x, y: this.floor(m.x, m.y + 1, m.z), z: m.z } : t ?? this.aim(), q = Math.random() * 6.28, r = i && !m ? 1.8 : 0, x = c.x + Math.cos(q) * r, z = c.z + Math.sin(q) * r; for (let j = 0; j < 70; j++) this.parts.add(x + (Math.random() - 0.5) * 1.1, c.y + Math.random() * 16, z + (Math.random() - 0.5) * 1.1, 0, -9, 0, 0.2, 0.55, [1, 0.85, 0.4], 1, 0); this.playerBlast(x, c.y, z, 3, dmg, FXC.sun, 'fire'); }); this.sfx('cast', null, 0.8, 0.7); }
    else if (k === 'collapse') { const t = this.aim(26); this.wells.push({ x: t.x, y: t.y + 1.4, z: t.z, t: 1.25, dmg }); this.sfx('gate', null, 0.7, 1.6); }
  },
  runWells(dt) { const c = FXC.void; for (const w of this.wells) { w.t -= dt; for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28, r = 1 + Math.random() * 4.5, h = (Math.random() - 0.5) * 3; this.parts.add(w.x + Math.cos(a) * r, w.y + h, w.z + Math.sin(a) * r, -Math.cos(a) * r * 2.4, -h * 2.4, -Math.sin(a) * r * 2.4, 0.1, 0.42, [c[0] * 0.8, c[1], c[2]], 1, 0); } this.parts.add(w.x, w.y, w.z, 0, 0, 0, 0.7 + Math.sin(w.t * 30) * 0.1, 0.06, [0.25, 0.02, 0.35], 1, 0); for (const m of this.mobs) { if (m.dead || m.D.folk) continue; const dx = w.x - m.x, dz = w.z - m.z, d = Math.hypot(dx, dz); if (d < 7 && d > 0.6) { const k = (m.big ? 7 : 42) * dt; m.vx += (dx / d) * k; m.vz += (dz / d) * k; } } if (w.t <= 0) this.playerBlast(w.x, w.y - 1.4, w.z, 5.2, w.dmg, c); } this.wells = this.wells.filter((w) => w.t > 0); },
  // lightning that hops from foe to foe
  chain(from, dmg, n, range, dir = null) {
    if (this.raining) { dmg *= 1.25; range *= 1.3; n++; } // wet things carry lightning further
    const P = this.player, hit = new Set([from]); let a = from, c = 0; for (let i = 0; i < n; i++) { let b = null, bd = i ? 9 : range; for (const m of this.mobs) { if (m.dead || hit.has(m) || m.D.folk || m.D.passive) continue; const dx = m.x - a.x, dz = m.z - a.z, d = Math.hypot(dx, m.y - a.y, dz); if (d > bd) continue; if (!i && dir && (dx * dir.x + dz * dir.z) / (Math.hypot(dx, dz) || 1) < 0.72) continue; if (!i && P.lock && !P.lock.dead && dir) { b = P.lock; break; } b = m; bd = d; } if (!b) break; hit.add(b); this.zap(a, b); const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; b.hurt(dmg * P.mastery(b), 7, { x: (b.x - a.x) / l, z: (b.z - a.z) / l }, { kb: 2 }); dmg *= 0.82; a = b; c++; } return c;
  },
  zap(a, b) { const ay = a.y + (a.h ?? 0) * 0.55, by = b.y + (b.h ?? 0) * 0.55, d = Math.hypot(b.x - a.x, by - ay, b.z - a.z), n = Math.min(60, Math.ceil(d * 5)); let jx = 0, jy = 0, jz = 0; for (let i = 0; i <= n; i++) { const u = i / n, k = Math.sin(u * Math.PI); if (i % 3 === 0) { jx = (Math.random() - 0.5) * 0.9; jy = (Math.random() - 0.5) * 0.9; jz = (Math.random() - 0.5) * 0.9; } this.parts.add(a.x + (b.x - a.x) * u + jx * k, ay + (by - ay) * u + jy * k, a.z + (b.z - a.z) * u + jz * k, 0, 0, 0, 0.09, 0.22 + Math.random() * 0.1, [0.75, 0.92, 1], 1, 0); } },

  // ---- gadgets
  gadget(k, t) {
    const P = this.player, W = this.world; if (k === 'whistle') { if (P.ride) return P.dismount(); if (!this.log.steed && !this.creative) return this.ui.toast('You have no steed yet. Feed a wild one in the meadows.'); if (this.boss) return this.ui.toast('Your steed will not come near this foe'); this.sfx('pickup', null, 0.8, 1.7); return P.mount(); }
    if (P.ride) return this.ui.toast('Dodge to get off your steed first');
    if (k === 'glider') return this.ui.toast('Keep the glider in your bag. Hold Jump while falling to glide.');
    if (k === 'hook') { if (P.pull || P.hookCd > this.clock) return; const h = W.ray(P.eye(), P.dir(), 30); if (!h || !BLOCKS[h.id].solid) return this.ui.toast('Nothing in reach to hook'); P.hookCd = this.clock + 0.7; const l = h.d / 27 + 0.5; P.pull = { x: h.x + 0.5 + h.nx * 0.7, y: h.y + 0.5 + (h.ny > 0 ? 1.6 : h.ny * 0.8 + 0.6), z: h.z + 0.5 + h.nz * 0.7, t: l, len: l }; P.gliding = false; P.roll = -1; return this.sfx('bow', null, 0.7, 0.6); }
    if (k === 'rod') { if (P.fish) { const f = P.fish; P.fish = null; if (f.bite) return this.landFish(f); return this.sfx('swing', null, 0.3); } const h = W.ray(P.eye(), P.dir(), 11, true); if (!h || BLOCKS[h.id].key !== 'water') return this.ui.toast('Point at water to fish'); P.fish = { x: h.x + 0.5, y: h.y + 0.9, z: h.z + 0.5, t: 2 + Math.random() * 5, bite: 0 }; this.parts.burst(h.x + 0.5, h.y + 1, h.z + 0.5, [0.7, 0.85, 1], 10, 1.4, 0.05, 0, 9, 0.5); return this.sfx('swing', null, 0.4, 1.3); }
    if (k === 'sky_voice') { if (P.skyCd > this.clock) return this.ui.toast('The sky is still gathering itself'); const o = P.eye(), d = P.dir(), h = W.ray(o, d, 90), l = h ? h.d : 90; let m = P.lock, bd = 5; if (!m) for (const q of this.mobs) { if (q.dead || q.D.folk || q.pal) continue; const c = q.center(), dx = c.x - o.x, dy = c.y - o.y, dz = c.z - o.z, u = dx * d.x + dy * d.y + dz * d.z; if (u < 2 || u > l + 2) continue; const off = Math.hypot(dx - d.x * u, dy - d.y * u, dz - d.z * u) - q.w / 2; if (off < Math.min(bd, 1 + u * 0.06)) { bd = off; m = q; } } if (!m && !h) return this.ui.toast('Point at the ground or at an enemy'); P.skyCd = this.clock + 3; const x = m ? m.x : h.x + 0.5, y = m ? m.y : h.y + 1, z = m ? m.z : h.z + 0.5; P.swing = 0.35; P.swingT = 0.2; for (let i = 0; i < 3; i++) this.later(i * 0.07, () => this.R.bolt(x, y, z, { w: 1.1 - i * 0.3, h: 100 })); if (this.air) this.air.flash = 0.7; this.audio.thunder(Math.hypot(x - P.x, z - P.z) * 0.4); this.shake(0.5); return this.playerBlast(x, y, z, 5, (this.dim === 6 ? 420 : 900) * (1 + P.level * 0.02), [0.6, 0.85, 1], 'storm'); }
    if (k === 'build_wand') return this.wand(t);
  },
  landFish(f) { const P = this.player; let q = LOOT.fish.t.reduce((a, r) => a + r[3], 0) * Math.random(); for (const r of LOOT.fish.t) if ((q -= r[3]) <= 0) { const n = r[1] + Math.floor(Math.random() * (r[2] - r[1] + 1)), dx = P.x - f.x, dz = P.z - f.z; const [k, c] = this.fair(r[0], n); this.drops.push(new Drop(this, k, c, f.x, f.y + 0.2, f.z, { vx: dx * 1.35, vz: dz * 1.35, vy: 6.6, wait: 0.35 })); this.log.stat.fish = (this.log.stat.fish ?? 0) + 1; this.ui.toast(`You caught ${ITEMS[k].name}`); break; } this.parts.burst(f.x, f.y, f.z, [0.8, 0.92, 1], 24, 2.6, 0.06, 0, 10, 0.6); this.sfx('pickup', null, 0.8, 0.8); },
  wand(t) {
    const P = this.player; if (!this.creative) return this.ui.toast('The wand only works in Creative'); if (!t) return; const r = BLOCKS[t.id].repl, c = { x: t.x + (r ? 0 : t.nx), y: t.y + (r ? 0 : t.ny), z: t.z + (r ? 0 : t.nz) }; if (!this.corner) { this.corner = c; this.puff(c.x + 0.5, c.y + 0.5, c.z + 0.5, [1, 0.85, 0.4], 14); return this.ui.toast('First corner set. Use the wand on the other corner.'); }
    const a = this.corner; this.corner = null; const s = this.inv.slots[(P.sel + 1) % 8], id = s && ITEMS[s.k].kind === 'block' ? ITEMS[s.k].block : null; if (id === null) return this.ui.toast('Put a block in the hotbar slot to the right of the wand first'); const lo = [Math.min(a.x, c.x), Math.max(1, Math.min(a.y, c.y)), Math.min(a.z, c.z)], hi = [Math.max(a.x, c.x), Math.min(H - 2, Math.max(a.y, c.y)), Math.max(a.z, c.z)], n = (hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1);
    if (n > 8000) return this.ui.toast(`That box holds ${n.toLocaleString('en')} blocks. The limit is 8,000.`); this.undo = []; for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const old = this.world.get(x, y, z); if (old < 0) continue; let put = id; if (id === B.torch) { const q = torchHold((i, j, k) => this.world.block(x + i, y + j, z + k)); if (q < 0) continue; if (q < 4) put = HANG[q]; } if (this.world.set(x, y, z, put)) this.undo.push([x, y, z, old]); } this.undoDim = this.dim; this.sfx('place', null, 0.8, 0.7); this.ui.toast(`Placed ${n.toLocaleString('en')} blocks`); this.unstick();
  },
  undoWand() { if (!this.undo?.length || this.undoDim !== this.dim) return this.ui.toast('Nothing to undo'); for (const [x, y, z, id] of this.undo) this.world.set(x, y, z, id); this.ui.toast('Undone'); this.undo = null; },
  tame(m) { const P = this.player, it = P.item; this.inv.use(P.sel); m.fed = (m.fed ?? 0) + 1; m.scare = 0; this.parts.burst(m.x, m.y + 1.6, m.z, [1, 0.4, 0.5], 12, 1.4, 0.08, 1, -1, 0.9); this.sfx('eat', null, 0.6); if (m.fed < 3) return this.ui.toast(m.fed === 1 ? 'It sniffs your hand and stays' : 'It is almost yours'); m.gone = true; this.log.steed = 1; this.ui.banner('A Steed of Your Own', 'Call it again any time with a Steed Whistle', 'soft'); this.sfx('quest'); P.mount(); },

  // ---- villagers, bounties
  talk(m) { const r = m.D.folk; if (r === 'titan') { this.sfx('ui', null, 0.5, 0.8); this.ui.open('kleos'); return true; } this.log.met ??= {}; if (!this.log.met[r]) this.log.met[r] = 1; this.sfx('ui', null, 0.5, 0.8); this.ui.open('shop', { role: r }); return true; },
  buy(role, i) { const [k, n, price] = SHOPS[role].t[i], P = this.player; if (!this.creative && (P.echoes < price || this.tooSoon(k))) return false; const left = this.inv.add(k, n); if (left === n) { this.ui.toast('Your bag is full'); return false; } if (left) this.dropItem({ k, n: left }, P.dir()); if (!this.creative) P.echoes -= price; this.sfx('craft', null, 0.7); this.log.stat.bought = (this.log.stat.bought ?? 0) + 1; return true; },
  // three contracts a day at every board, always for creatures of realms you have reached
  bounties(t) {
    const day = Math.floor(this.clock / 1200), r = rng((this.meta.seed ^ (day * 7919) ^ (t.x * 31 + t.z * 17)) >>> 0), best = Math.max(0, ...this.log.ways.map((w) => w.dim), this.dim), lv = this.player.level, pool = BOUNTY.map((b, i) => ({ b, i })).filter(({ b }) => (b[3] ?? 0) <= best && (b[3] || b[2] <= 160 + lv * 45)), out = [];
    while (out.length < 3 && pool.length) { const { b, i } = pool.splice(Math.floor(r() * pool.length), 1)[0], g = (b[3] ? GIFTS2 : GIFTS)[Math.floor(r() * (b[3] ? GIFTS2 : GIFTS).length)]; out.push({ id: `${day}:${t.x},${t.z}:${i}`, k: b[0], n: b[1], echoes: Math.round(b[2] * (1 + this.myth * 0.5)), gift: this.fair(...g) }); } return out;
  },
  takeBounty(b) { const L = (this.log.bounty ??= []); if (L.length >= 3) return this.ui.toast('You can hold three bounties at a time'); L.push({ ...b, base: this.log.kills[b.k] ?? 0 }); this.sfx('quest', null, 0.5); },
  bountyLeft(b) { return Math.max(0, b.n - ((this.log.kills[b.k] ?? 0) - b.base)); },
  claimBounty(id) { const L = this.log.bounty, i = L.findIndex((b) => b.id === id), b = L[i]; if (!b || this.bountyLeft(b)) return; L.splice(i, 1); (this.log.claimed ??= []).push(id); if (this.log.claimed.length > 40) this.log.claimed.shift(); const P = this.player; P.echoes += b.echoes; this.ui.echo(b.echoes); this.give(b.gift[0], b.gift[1], P.x, P.y + 1, P.z); this.log.stat.bounties = (this.log.stat.bounties ?? 0) + 1; this.sfx('win', null, 0.6); },

  // ---- trial rings: waves without end
  startTrial(t) {
    if (this.trial) return this.endTrial('You step out of the trial'); if (this.boss) return; const s = this.specials.get('trial' + t.x + ',' + t.y + ',' + t.z) ?? { ...t, arena: 14 }; this.trial = { s, x: t.x + 0.5, y: t.y, z: t.z + 0.5, r: s.arena + 7, wave: 0, live: [], wait: 1.5, dim: this.dim }; this.ui.banner('The Trial Begins', 'Leave the ring to end it and claim your reward', 'boss'); this.sfx('roar', null, 0.8, 0.8);
  },
  runTrial(dt) {
    const T = this.trial, P = this.player; if (!T) return; if (P.dead) { for (const m of T.live) m.gone = true; this.trial = null; return; } if (Math.hypot(P.x - T.x, P.z - T.z) > T.r) return this.endTrial();
    T.live = T.live.filter((m) => !m.dead && !m.gone); if (T.live.length || T.queue?.length) { if (T.queue?.length && T.live.length < 5 && (T.gap = (T.gap ?? 0) - dt) < 0) { T.gap = 0.45; this.trialMob(T, ...T.queue.shift()); } return; }
    T.wait -= dt; if (T.wait > 0) return; if (T.wave && !T.paid) { T.paid = 1; const e = Math.round(TRIALS[this.dim].echo * (1 + T.wave * 0.35) * (1 + this.myth * 0.5)); P.echoes += e; this.ui.echo(e); this.log.best ??= {}; this.log.best[this.dim] = Math.max(this.log.best[this.dim] ?? 0, T.wave); this.ui.banner(`Wave ${T.wave} Cleared`, `+${e.toLocaleString('en')} echoes`, 'soft'); this.sfx('quest', null, 0.7); P.flask = Math.min(P.flaskMax, P.flask + 1); T.wait = 3.5; return; }
    T.wave++; T.paid = 0; T.wait = 1.2; const D = TRIALS[this.dim], n = Math.min(12, 2 + Math.ceil(T.wave * 0.8)), boost = 1 + (T.wave - 1) * 0.1; T.queue = Array.from({ length: n }, () => [D.mobs[(Math.random() * D.mobs.length) | 0], boost, Math.random() < T.wave * 0.015]); if (T.wave % 5 === 0) T.queue.unshift([D.elite, boost * 0.7, false]); this.ui.banner(`Wave ${T.wave}`, T.wave % 5 === 0 ? MOBS[D.elite].name : '', 'soft');
  },
  trialMob(T, k, boost, champ) { const D = MOBS[k]; for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283, r = 5 + Math.random() * 7, x = T.x + Math.cos(a) * r, z = T.z + Math.sin(a) * r, y = this.floor(x, T.y + 1.5, z); if (Math.abs(y - T.y) > 3 || !this.fits(x, y, z, D.h, D.w)) continue; const m = this.spawn(k, x, y, z, { boost, champ }); if (m) { m.aggro = true; m.state = 'chase'; m.fade = 1; m.src = m.trial = T; T.killed = T.killed ?? 0; T.live.push(m); this.puff(x, y + 1, z, [1, 0.7, 0.3], 14); } return; } },
  endTrial(msg) { const T = this.trial, P = this.player; for (const m of T.live) m.gone = true; this.trial = null; const w = T.paid ? T.wave : T.wave - 1; if (w < 1) return this.ui.toast(msg ?? 'The trial fades'); const n = Math.floor(w / 2) + (w >= 10 ? 2 : 0); for (let i = 0; i < Math.max(1, n); i++) this.rollLoot('trial' + this.dim, 1).forEach(([k, c]) => this.give(k, c, P.x, P.y + 1, P.z)); this.log.stat.trials = (this.log.stat.trials ?? 0) + 1; this.ui.banner('Trial Over', `You cleared ${w} wave${w > 1 ? 's' : ''}`, 'gold'); this.sfx('win', null, 0.8); },
  rollLoot(table, rolls) { const L = LOOT[table] ?? LOOT.camp, got = new Map(), put = (k, n) => got.set(k, (got.get(k) ?? 0) + n); if (L.first && !rolls) put(L.first, 1); const n = (rolls ?? L.rolls) + (rolls ? 0 : Math.min(3, this.myth >> 1)); for (let i = 0; i < n; i++) { let q = L.t.reduce((a, r) => a + r[3], 0) * Math.random(); for (const r of L.t) if ((q -= r[3]) <= 0) { put(r[0], r[1] + Math.floor(Math.random() * (r[2] - r[1] + 1))); break; } } if (!rolls && this.myth && Math.random() < 0.12 * this.myth) put('myth_essence', 1); const out = new Map(); for (const [k, c] of got) { const [a, b] = this.fair(k, c); out.set(a, (out.get(a) ?? 0) + b); } return [...out]; },

  // ---- doors
  door(t) { const W = this.world, d = DOORS[t.id], y = d.up ? t.y - 1 : t.y, op = d.op ? 0 : 1; for (const u of [0, 1]) if (DOORS[W.get(t.x, y + u, t.z)]) W.set(t.x, y + u, t.z, doorId(d.k, d.ax, op, u)); this.sfx('chest', null, 0.25, op ? 1.3 : 0.9); return true; },

  // ---- Creative tools
  setTime(t) { const day = Math.floor(this.clock / 1200); this.clock = (day + t) * 1200 + (t * 1200 < this.clock % 1200 ? 1200 : 0); },
  place(key, champ, at) {
    const P = this.player, D = MOBS[key], d = 4 + D.w * 1.5; let x = at?.x ?? P.x - Math.sin(P.yaw) * d, z = at?.z ?? P.z - Math.cos(P.yaw) * d, y = at?.y ?? (D.fly ? P.y + 1.5 : this.floor(x, P.y + 1, z)); const o = D.folk ? { home: { x, z } } : { champ }; const m = this.spawn(key, x, y, z, o); if (!m) return this.ui.toast('Too many creatures nearby. Clear some first.');
    m.keep = m.made = 1; m.fade = 1; for (let i = 0; i < 8 && !this.fits(m.x, m.y, m.z, D.h, D.w); i++) m.y++; if (at) m.yaw = Math.atan2(-(P.x - m.x), -(P.z - m.z)); if (D.boss) { this.madeBoss(m); m.aggro = !!this.opts.hostile; this.ui.banner(D.name, D.title ?? '', 'boss'); this.sfx('roar', null, 0.9, 0.9); } this.puff(x, y + 1, z, [1, 0.85, 0.5], 18); return m;
  },
  madeBoss(m) { const s = { id: 'made' + m.id, k: 'made', arena: 40 }; this.boss = { m, s, x: m.x, y: m.y, z: m.z, r: 60, id: s.id }; this.ui.bossBar(m); },
  // a spawn egg: the creature comes out where you point, up to 36 blocks away, and never on top of you
  hatch(key) {
    if (!this.creative) return this.ui.toast('Spawn eggs only work in Creative'); const P = this.player, D = MOBS[key], W = this.world, e = P.eye(), v = P.dir(), wet = W.block(Math.floor(e.x), Math.floor(e.y), Math.floor(e.z)).key === 'water', h = W.ray(e, v, 36, !wet); let at = null;
    if (h) { const r = BLOCKS[h.id].repl && BLOCKS[h.id].key !== 'water', q = r ? 0 : 0.5 + D.w / 2 + 0.05; at = { x: h.x + 0.5 + (r ? 0 : h.nx * q), y: h.y + (r ? 0 : h.ny > 0 ? 1 : h.ny < 0 ? -D.h : 0), z: h.z + 0.5 + (r ? 0 : h.nz * q) }; const l = Math.hypot(at.x - P.x, at.z - P.z), min = D.w / 2 + (D.boss || D.terror ? 4 + D.h * 1.2 : 1.3); if (l < min) { at.x = P.x - Math.sin(P.yaw) * min; at.z = P.z - Math.cos(P.yaw) * min; at.y = Math.max(at.y, this.floor(at.x, at.y + 1, at.z)); } if (h.ny >= 0 && !D.fly && BLOCKS[h.id].key !== 'water') at.y = Math.min(at.y + 1, this.floor(at.x, at.y + 0.5, at.z)); }
    const m = this.place(key, false, at); if (!m) return; P.swing = 0.35; P.swingT = 0.2; const c = ITEMS['egg_' + key].pal.split(' ').map((q) => [0, 2, 4].map((i) => parseInt(q.slice(i, i + 2), 16) / 255)); for (const q of c) this.parts.burst(m.x, m.y + 0.4, m.z, q, 9, 3.4, 0.09); this.sfx('pickup', null, 0.7, 0.7); return m;
  },
  wipe() { for (const m of this.mobs) m.gone = true; this.boss = null; this.trial = null; },
  goStruct(type) { const P = this.player, s = this.world.gen.structs.nearest(type, P.x, P.z, (q) => Math.hypot(q.x - P.x, q.z - P.z) < 30); if (!s) return this.ui.toast('None found within reach. Fly further and try again.'); this.jumpTo(this.dim, s.x + 0.5, s.y + 2, s.z + (STRUCTS[type].clear > 12 ? STRUCTS[type].clear - 3 : 7) + 0.5, s); },
  goRealm(d) { this.fresh = false; const P = this.player; P.x = P.z = 0.5; this.enter(d, null); const h = this.home; P.x = h[0] + 0.5; P.z = h[2] + 0.5; P.y = h[1] + 1; this.arrive = () => { P.y = this.world.surface(h[0], h[2]); }; this.ui.panel = null; },
  jumpTo(dim, x, y, z, look) { const P = this.player; P.x = x; P.y = y; P.z = z; P.vx = P.vy = P.vz = 0; if (P.ride) P.dismount(); this.ui.close(); this.sfx('gate', null, 0.5); this.enter(dim, () => { P.y = this.world.surface(Math.floor(x), Math.floor(z)); if (look) { P.yaw = Math.atan2(-(look.x + 0.5 - x), -(look.z + 0.5 - z)); P.pitch = 0; } this.unstick(); }); },
};
export const extend = (C) => (extendWild(C), Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(M)));

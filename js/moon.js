// Blood moons: a night when the horde walks to your door. And what stops it: walls, traps and turrets.
import { MOBS } from './mobs.js';
import { BLOCKS, B } from './blocks.js';
import { FXC, blockColor } from './entities.js';
import { texPx } from './textures.js';
import { Rig, getModel } from './models.js';
import { stir } from './arsenal.js';
import { WAR } from './night.js';
import { clamp, lerp } from './noise.js';

const DAY = 1200, RED = [1, 0.16, 0.12];
// how a creature that grows with you gets stronger
export const grow = (lv) => ({ hp: 1 + (lv - 1) * 0.13, dmg: 1 + (lv - 1) * 0.085, e: 1 + (lv - 1) * 0.3 });
export function scaled(m, lv, o = {}) { const D = m.D, g = grow(lv), k = o.k ?? 1; m.D = Object.assign(Object.create(D), { dmg: Math.round(D.dmg * g.dmg * k), echoes: Math.round((D.echoes ?? 0) * g.e), ...(o.D ?? {}) }); m.maxHp = m.hp = Math.round(m.maxHp * g.hp * (o.hp ?? 1)); m.lv = lv; return m; }
// who marches, by the level of the hero: [level, [creature, weight]...]
const HOSTS = [[1, ['blood_thrall', 5], ['draugr', 3], ['gloomwolf', 3], ['gnarl', 2], ['bone_archer', 2]], [9, ['blood_thrall', 5], ['raider', 3], ['raider_archer', 2], ['gloomwolf', 2], ['gnarl_shaman', 1.4], ['wight', 1.6]], [18, ['blood_thrall', 5], ['raider', 2], ['raider_archer', 2], ['werewolf', 1], ['wight', 2], ['ogre', 0.8], ['gargoyle', 1]], [34, ['blood_thrall', 6], ['werewolf', 2], ['ogre', 1.6], ['wight', 2], ['wicker_man', 1], ['mothman', 1.4], ['raider_archer', 2]]];
const pick = (L) => { let q = L.reduce((a, l) => a + l[1], 0) * Math.random(); for (const l of L) if ((q -= l[1]) <= 0) return l[0]; return L[0][0]; };
export const wardIds = new Set(BLOCKS.filter((b) => b.ward).map((b) => b.id));

const N = {
  // ---- the calendar
  get redDay() { return this.log.moon?.next ?? 99; },
  get red() { return !!this.host; },
  hostAway() { const H = this.host; if (!H) return; for (const m of H.live) if (!m.dead) H.queue.push([m.key, !!m.o.champ, m === H.lead]); H.live = []; },
  moonInit() { const L = this.log, d = Math.floor(this.clock / DAY); L.moon ??= { next: Math.max(6, d + 2), n: 0, broke: [] }; L.moon.broke ??= []; },
  callMoon() { const t = (this.clock / DAY) % 1; this.moonInit(); if (this.dim) return this.ui.toast('The moon only turns red over the Verdant Realm'); if (this.host) return this.endMoon(); this.log.moon.next = Math.floor(this.clock / DAY); if (!(t > 0.53 && t < 0.8)) this.setTime(0.55); this.log.moon.next = Math.floor(this.clock / DAY); this.log.moon.forced = 1; },
  // once a second
  moonTick() {
    this.moonInit(); const L = this.log.moon, P = this.player, d = Math.floor(this.clock / DAY), t = (this.clock / DAY) % 1; if (this.host) { if (this.dim || !this.night) this.endMoon(); return; }
    if (this.creative && !L.forced) { if (d >= L.next) L.next = d + 7; } else if (d === L.next && P.level < 5 && !L.forced && !L.n) L.next++; else if (d > L.next) L.next = d + 6 + Math.floor(Math.random() * 3);
    else if (d === L.next && !this.dim && this.opts.moons !== false) { if (t < 0.5 && t > 0.02 && L.told !== d) { L.told = d; this.ui.banner('A Red Dawn', 'Tonight the moon turns red. Go home and get ready', 'boss'); this.sfx('gate', null, 0.6, 0.5); } if (t > 0.535 && t < 0.9 && !P.dead) this.startMoon(); }
    if (!this.host && L.broke.length) this.mendWalls();
  },
  startMoon() {
    const P = this.player, L = this.log.moon, lv = P.level, n = Math.min(8, 4 + Math.min(3, L.n) + (lv > 25 ? 1 : 0)); L.forced = 0; this.host = { wave: 0, waves: n, wait: 9, live: [], queue: [], gap: 0, lv, cleared: 0 }; this.ui.banner('The Blood Moon Rises', 'Something is walking towards your home', 'boss'); this.audio.play('howl', 1); this.shake(0.3); if (this.log.wx && !this.log.wx.hold) { this.log.wx.f = 'fair'; this.log.wx.until = this.clock + 640; }
    for (const m of this.mobs) if (!m.D.passive && !m.keep && !m.pal && !m.D.folk && !m.D.terror && !m.aggro && !m.D.boss) m.gone = true;
  },
  hostMob() {
    const H = this.host, P = this.player, W = this.world, [k, champ, lead] = H.queue[0], D = MOBS[k], b = this.baseAt(P.x, P.z), home = b && b.d < 60 ? b : null;
    for (let i = 0; i < 16; i++) { const a = H.side + (Math.random() - 0.5) * (H.wave > 2 ? 6.28 : 1.9), r = 25 + Math.random() * 12, cx = home ? (home.x + P.x) / 2 : P.x, cz = home ? (home.z + P.z) / 2 : P.z, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, X = Math.floor(x), Z = Math.floor(z); if (!W.ready(X, Z) || Math.hypot(x - P.x, z - P.z) < 15) continue; const y = W.surface(X, Z); if (W.block(X, y - 1, Z).liquid || W.block(X, y, Z).liquid || !this.fits(x, y, z, D.h, D.w)) continue;
      const m = this.spawn(k, x, y, z, { scale: 1, champ }); if (!m) return; H.queue.shift(); if (D.horde) scaled(m, Math.max(1, H.lv * (lead ? 1 : 0.8)), { hp: lead ? 1 + H.wave * 0.12 : 1 }); else { const top = HOSTS.filter((h) => H.lv >= h[0]).pop()[0]; if (H.lv > top + 6) scaled(m, 1 + (H.lv - top) * 0.55); }
      m.src = H; H.killed ??= 0; m.keep = 1; m.horde = 1; m.aggro = true; m.state = 'chase'; m.fade = 1; H.live.push(m); this.parts.burst(x, y + 0.4, z, RED, 22, 2.6, 0.12, 1, -2, 1.1); if (lead) { H.lead = m; this.ui.banner(D.name, D.title, 'boss'); this.sfx('roar', m, 1.4, 0.8); } return; }
  },
  // every frame of a red night
  runMoon(dt) {
    this.redMoon = lerp(this.redMoon ?? 0, this.host && !this.dim ? 1 : 0, Math.min(1, dt * 0.7)); if (this.redMoon < 0.002 && !this.host) this.redMoon = 0; const H = this.host, P = this.player; if (!H || this.state !== 'play') return;
    H.live = H.live.filter((m) => !m.dead && !m.gone); if (P.dead) return; H.tick = (H.tick ?? 0) - dt; if (H.tick < 0) { H.tick = 1; for (const m of H.live) { if (!m.aggro && !m.foe) { m.aggro = true; m.state = 'chase'; m.seen = 1; } if (!this.near(m, 64)) { m.gone = true; H.queue.push([m.key, !!m.o.champ, m === H.lead]); } } }
    if (this.cave && !H.live.length) { if (!H.hid) { H.hid = 1; this.ui.note('The horde waits for you above'); } return; } H.hid = 0;
    if (H.queue.length) { H.gap -= dt; if (H.gap < 0 && H.live.length < Math.min(17, 9 + H.wave * 1.5)) { H.gap = 0.5 + Math.random() * 0.5; this.hostMob(); } return; } if (H.live.length > (H.wave === H.waves ? 0 : 1) && (H.long = (H.long ?? 0) + dt) < 110) return; H.long = 0;
    if (H.wave > H.cleared) { H.cleared = H.wave; H.wait = 13; const e = Math.round(35 * H.wave * grow(H.lv).e * (1 + this.myth * 0.5)); if (!this.creative) { P.echoes += e; this.ui.echo(e); } this.give('blood_shard', 1 + Math.ceil(H.wave / 2), P.x, P.y + 1, P.z); P.flask = Math.min(P.flaskMax, P.flask + 1); this.sfx('quest', null, 0.8); if (H.wave >= H.waves) return this.wonMoon(); this.ui.banner(`Wave ${H.wave} of ${H.waves} Broken`, 'The next one is already on its way', 'soft'); return; }
    H.wait -= dt; if (H.wait > 0) return; H.wave++; H.side = Math.random() * 6.283; H.gap = 0; const T = HOSTS.filter((h) => H.lv >= h[0]).pop().slice(1), n = Math.round((4 + H.wave * 1.9) * clamp(this.diff.cap / 10, 0.75, 1.5)); H.queue = Array.from({ length: Math.min(24, n) }, () => [pick(T), Math.random() < 0.03 + H.wave * 0.012, false]); if (H.wave === H.waves) H.queue.unshift(['red_herald', false, true]); this.ui.banner(`Wave ${H.wave} of ${H.waves}`, H.wave === H.waves ? 'Their herald walks with them' : '', 'boss'); this.audio.play('howl', 0.8, 1.15);
  },
  wonMoon() { const L = this.log, P = this.player, H = this.host; L.stat.moons = (L.stat.moons ?? 0) + 1; for (const [k, n] of this.rollLoot('bloodmoon')) this.give(k, n, P.x, P.y + 1, P.z); if (!L.got.redmoon && L.stat.moons >= 3 && !this.creative) this.give('redmoon', 1, P.x, P.y + 1, P.z); this.ui.banner('The Night Is Yours', `All ${H.waves} waves broken`, 'gold'); this.sfx('win'); this.closeMoon(); },
  endMoon() { const H = this.host; if (!H) return; for (const m of H.live) if (!m.dead) { m.gone = true; this.parts.burst(m.x, m.y + 1, m.z, RED, 26, 2, 0.12, 1, -2, 1.2); } if (this.night || H.cleared < 1) this.ui.banner('The Red Moon Sets', H.cleared ? `You broke ${H.cleared} of ${H.waves} waves` : 'You lived', 'soft'); else this.ui.banner('Dawn', `You broke ${H.cleared} of ${H.waves} waves`, 'soft'); this.closeMoon(); },
  closeMoon() { const L = this.log.moon, d = Math.floor(this.clock / DAY); this.host = null; this.evLog.next = Math.max(this.evLog.next, this.clock + 100); L.n++; L.next = d + 7 + Math.floor(Math.random() * 3); this.save(); },
  // what the horde broke stands again in the morning
  mendWalls() { const L = this.log.moon, W = this.world, P = this.player; let n = 0; L.broke = L.broke.filter(([d, x, y, z, id]) => { if (n > 5 || d !== this.dim || !W.ready(x, z)) return true; if (!W.block(x, y, z).repl && W.get(x, y, z) !== 0) return false; if (Math.abs(P.x - x - 0.5) < 1 && Math.abs(P.z - z - 0.5) < 1 && P.y < y + 1.1 && P.y + 1.9 > y) return true; n++; W.set(x, y, z, id); this.parts.burst(x + 0.5, y + 0.5, z + 0.5, [1, 0.85, 0.5], 8, 1.2, 0.07, 1, -1, 0.8); return false; }); if (n) this.sfx('place', null, 0.5, 0.9); if (n && !L.broke.length) this.ui.note('Your walls stand again'); },

  // ---- a creature of the horde claws at whatever stands in its way
  bash(m, dt) {
    if (!(m.hitX || m.hitZ) || m.D.fly) { m.push = Math.max(0, (m.push ?? 0) - dt); return; } m.push = (m.push ?? 0) + dt; if (m.push < 0.9) return; m.push = 0; const W = this.world, a = m.yaw, x = Math.floor(m.x - Math.sin(a) * (m.w / 2 + 0.55)), z = Math.floor(m.z - Math.cos(a) * (m.w / 2 + 0.55)), y0 = Math.floor(m.y + 0.1); let y = -1; for (const j of [1, 0, 2]) { const b = W.block(x, y0 + j, z); if (b.solid && isFinite(b.hard)) { y = y0 + j; break; } } if (y < 0) return;
    const b = W.block(x, y, z), key = x + ',' + y + ',' + z, H = (this.wallHp ??= new Map()); if ((b.use && b.use !== 'door') || b.liquid || (!W.touched(x, y, z) && !/plank|log|brick|door|glass|fence|timber/.test(b.key))) return; m.state !== 'stagger' && !m.atk && m.begin?.(m.D.atk.find((q) => q.k === 'melee') ?? m.D.atk[0]);
    const max = Math.min(1600, 34 + b.hard * 26) * b.tough * (1 + this.player.level * 0.05), hp = (H.get(key) ?? max) - m.D.dmg * (m.o.champ ? 1.6 : 1); this.parts.burst(x + 0.5, y + 0.6, z + 0.5, blockColor(b, texPx), 9, 2.6, 0.1); this.sfx('dig_' + b.snd, { x: x + 0.5, z: z + 0.5 }, 0.9, 0.7); if (b.ward === 'thorn') m.hurt(m.maxHp * 0.06 + 6, 14, null, {}); if (hp > 0) return void H.set(key, hp); H.delete(key);
    if (this.creative && !this.opts.hostile) return; this.log.moon.broke.push([this.dim, x, y, z, W.get(x, y, z)]); if (this.log.moon.broke.length > 600) this.log.moon.broke.shift(); W.set(x, y, z, 0); this.sfx('break', { x: x + 0.5, z: z + 0.5 }, 1, 0.7); this.shake(0.12);
    if (b.use === 'door') for (const j of [-1, 1]) if (W.block(x, y + j, z).use === 'door') { this.log.moon.broke.push([this.dim, x, y + j, z, W.get(x, y + j, z)]); W.set(x, y + j, z, 0); }
  },

  // ---- traps and turrets. The list is read from what you built, so nothing has to be saved
  wardsInit() { this.wards = new Map(); for (const w of this.guns?.values() ?? []) w.rig?.free(); this.guns = new Map(); for (const [c, m] of this.edits[this.dim]) { const [cx, cz] = c.split(',').map(Number); for (const [i, id] of m) if (wardIds.has(id)) { const y = i % 192, r = Math.floor(i / 192); this.wardAt(cx * 16 + (r >> 4), y, cz * 16 + (r & 15), id); } } },
  wardAt(x, y, z, id) { const k = x + ',' + y + ',' + z, on = wardIds.has(id); if (!on) { const w = this.wards?.get(k); if (w) { w.rig?.free(); this.wards.delete(k); } return; } const o = this.wards.get(k); o?.rig?.free(); this.wards.set(k, { x, y, z, w: BLOCKS[id].ward, cd: Math.random(), yaw: 0, pit: 0, t: Math.random() * 9, kick: 0 }); },
  runWards(dt) {
    if (!this.wards?.size) return; const P = this.player, W = this.world, pw = 1 + (P.level - 1) * 0.075 + this.dim * 0.5; let shots = 0;
    for (const w of this.wards.values()) { const X = w.x + 0.5, Z = w.z + 0.5, d = Math.hypot(X - P.x, Z - P.z), gun = WAR[w.w]; if (gun) { const vis = d < 90 && W.ready(w.x, w.z); if (vis && !w.rig) w.rig = new Rig(this.R, getModel(gun)); if (w.rig) w.rig.mesh.visible = vis; } if (d > 62 || !W.ready(w.x, w.z)) continue; w.cd -= dt; w.t += dt;
      if (!gun) { if (w.w === 'thorn') continue; const top = w.y + 0.12; let hit = 0; if (w.w === 'flame' && d < 30 && Math.random() < dt * 5) this.parts.add(X + (Math.random() - 0.5) * 0.6, top, Z + (Math.random() - 0.5) * 0.6, 0, 0.9, 0, 0.05, 0.6, FXC.fire, 1, -0.6); if (w.cd > 0) continue; for (const m of this.mobs) { if (m.dead || m.pal || m.D.folk || m.D.passive || m.D.fly || Math.abs(m.x - X) > 0.5 + m.w / 2 || Math.abs(m.z - Z) > 0.5 + m.w / 2 || m.y > w.y + 1.4 || m.y < w.y - 0.5) continue; hit = 1; const big = m.big ? 0.3 : 1; if (w.w === 'spike') { m.hurt(9 * pw * big, 5, null, {}); m.vx *= 0.3; m.vz *= 0.3; } else if (w.w === 'chill') { m.hurt(4 * pw * big, 3, null, {}); if (!m.big) { this.infect(m, 'frost', 1); m.fx.frost = 3.4; } } else { this.infect(m, 'fire', 60 * pw * big); m.hurt(12 * pw * big, 8, null, {}); } }
        w.cd = hit ? (w.w === 'flame' ? 1.6 : w.w === 'chill' ? 1.2 : 0.55) : 0.12; if (hit) { const c = w.w === 'flame' ? FXC.fire : w.w === 'chill' ? FXC.frost : [0.75, 0.8, 0.88]; for (let i = 0; i < (w.w === 'flame' ? 26 : 10); i++) this.parts.add(X + (Math.random() - 0.5) * 0.8, top, Z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.4, 2 + Math.random() * (w.w === 'flame' ? 5 : 2), (Math.random() - 0.5) * 1.4, w.w === 'flame' ? 0.18 : 0.08, 0.6, c, 1, -1); this.sfx(w.w === 'flame' ? 'cast' : 'hit', { x: X, z: Z }, 0.4, w.w === 'flame' ? 0.7 : 1.4); } continue; }
      // a turret looks for the nearest enemy it can see
      const ey = w.y + 0.85, R = w.w === 'storm' ? 13 : w.w === 'ember' ? 17 : 22; w.scan = (w.scan ?? 0) - dt; if (w.scan < 0 || !w.m || w.m.dead || w.m.gone) { w.scan = 0.3 + Math.random() * 0.15; let b = null, bd = R; for (const m of this.mobs) { if (m.dead || m.pal || m.D.folk || m.D.passive || (m.D.neutral && !m.aggro) || (m.D.sleeper && !m.woke) || m.D.phantom === 2) continue; const q = Math.hypot(m.x - X, m.y - ey, m.z - Z) - (m.aggro ? 3 : 0); if (q < bd && W.clear({ x: X, y: ey + 0.35, z: Z }, m.center())) { bd = q; b = m; } } w.m = b; }
      const m = w.m, rig = w.rig; if (m) { const c = m.center(), dx = c.x + m.vx * 0.18 - X, dy = c.y - ey, dz = c.z + m.vz * 0.18 - Z, l = Math.hypot(dx, dz), ty = Math.atan2(-dx, -dz); let q = ty - w.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); w.yaw += clamp(q, -6 * dt, 6 * dt); w.pit = lerp(w.pit, clamp(Math.atan2(dy, l), -0.7, 0.9), Math.min(1, dt * 9)); if (w.cd <= 0 && (Math.abs(q) < 0.2 || w.w === 'storm') && shots < 5) { shots++; this.fireWard(w, m, dx, dy, dz, pw * (m.big ? 0.35 : 1), ey, X, Z); } } else { w.yaw += Math.sin(w.t * 0.5) * dt * 0.35; w.pit = lerp(w.pit, 0, dt * 2); }
      if (rig?.mesh.visible) { w.kick = Math.max(0, w.kick - dt * 4); const I = rig.model.ix; if (w.w === 'storm') stir(rig, w.t); else { rig.pose[I.head * 3] = w.pit; rig.pose[I.arm * 3] = 0; rig.off[2] = 0; rig.apply(); } const s = Math.sin(w.yaw), k = w.kick * 0.14; rig.place(X + s * k, w.y, Z + Math.cos(w.yaw) * k, w.yaw, 1); W.light(X, w.y + 1, Z, rig.u.uLt.value); if (w.w !== 'bolt') { const L = rig.u.uLt.value; L.x = Math.max(L.x, 0.4); L.y = Math.max(L.y, 0.35); } } }
  },
  fireWard(w, m, dx, dy, dz, k, ey, X, Z) {
    const P = this.player, l = Math.hypot(dx, dy, dz) || 1, e = { x: X, z: Z }; w.kick = 1; this.log.stat.turret = (this.log.stat.turret ?? 0) + 1; if (w.w === 'storm') { w.cd = 1.7; const a = { x: X, y: w.y + 1.75, z: Z }; let from = a, L = [m]; for (const q of this.mobs) if (L.length < 4 && q !== m && !q.dead && !q.pal && !q.D.folk && !q.D.passive && Math.hypot(q.x - m.x, q.z - m.z) < 6) L.push(q); L.forEach((q, i) => { const c = q.center(); this.zap(from, c); from = c; q.hurt(21 * k * (1 - i * 0.18) * (this.raining ? 1.3 : 1), 14, null, {}); }); this.sparks(X, a.y, Z, FXC.storm, 8); return this.sfx('cast', e, 0.6, 1.8); }
    const sp = w.w === 'bolt' ? 38 : 19, g = w.w === 'bolt' ? 3 : 7, t = l / sp, s = { owner: P, life: 2.4, x: X + (dx / l) * 0.8, y: ey + 0.1 + (dy / l) * 0.8, z: Z + (dz / l) * 0.8, vx: (dx / l) * sp, vy: (dy / l) * sp + g * t * 0.5, vz: (dz / l) * sp, sp, grav: g, free: 1 }; if (w.w === 'bolt') { w.cd = 0.95; this.shots.push({ ...s, arrow: 1, size: 0.16, col: [0.9, 0.92, 1], dmg: 15 * k }); this.sfx('bow', e, 0.7, 0.8); } else { w.cd = 2; this.shots.push({ ...s, spell: 1, size: 0.34, col: [1, 0.5, 0.14], dmg: 17 * k, blast: 2.6, mfx: 'fire' }); this.sfx('cast', e, 0.7, 0.7); }
  },
};
export const extendMoon = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(N));

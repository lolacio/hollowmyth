// Creatures in the world: movement, choosing and landing attacks, taking hits. Also projectiles, drops, particles.
import { MOBS } from './mobs.js';
import { ITEMS } from './items.js';
import { getModel, getItemGeo, Rig } from './models.js';
import { animate } from './anim.js';
import { stir } from './arsenal.js';
import { BLOCKS, B } from './blocks.js';
import { T } from './render.js';
import { clamp, lerp } from './noise.js';

const V = new T.Vector3(), TAU = Math.PI * 2;
export const wrap = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
let nextId = 1;
// the colour of each kind of harm
export const FXC = { fire: [1, 0.45, 0.12], frost: [0.55, 0.85, 1], venom: [0.5, 1, 0.3], root: [0.45, 0.8, 0.25], storm: [0.5, 0.8, 1], void: [1, 0.35, 0.85], soul: [0.4, 1, 0.8], sun: [1, 0.8, 0.25] };

export class Mob {
  constructor(G, key, x, y, z, o = {}) {
    const D = MOBS[key]; this.G = G; this.D = D; this.key = key; this.id = nextId++; this.x = x; this.y = y; this.z = z; this.vx = this.vy = this.vz = 0; const el = (this.champ = o.champ ? 1.22 : 1); this.w = D.w * el; this.h = D.h * el; this.s = (D.s ?? 1) * el;
    this.maxHp = this.hp = Math.round(D.hp * (D.passive ? 1 : G.diff.hp * G.mythHp * (o.champ ? 2.4 : 1)) * (o.boost ?? 1)); this.yaw = Math.random() * TAU; this.rig = new Rig(G.R, getModel(key)); this.big = D.boss || D.elite;
    this.state = 'idle'; this.think = 0; this.walk = 0; this.sp = 0; this.cds = {}; this.cool = 0.6; this.poise = 0; this.flash = 0; this.fx = {}; this.age = 0; this.phase = 1; this.home = o.home ?? null; this.fade = D.boss ? 0 : 1; this.t = Math.random() * 9; this.owner = o.owner ?? null; this.strafe = 1; this.aggro = false; this.seen = 0; this.o = o;
  }
  get dead() { return this.state === 'dead'; }
  center() { return { x: this.x, y: this.y + this.h * 0.55, z: this.z }; }
  update(dt) {
    const G = this.G, D = this.D, P = G.player, W = G.world; this.age += dt; this.t += dt; this.fade = Math.max(0, this.fade - dt * 2.5); this.flash = Math.max(0, this.flash - dt * 5);
    if (this.fx.frost > 0) { this.fx.frost -= dt; dt *= this.big ? 0.8 : 0.55; }
    if (D.regen && !this.dead && !(this.fx.fire > 0)) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * D.regen * dt);
    if (this.champ > 1 && !this.dead && Math.random() < dt * 7) G.parts.add(this.x + (Math.random() - 0.5) * this.w, this.y + Math.random() * this.h, this.z + (Math.random() - 0.5) * this.w, 0, 0.9, 0, 0.07, 0.8, [1, 0.8, 0.3], 1, -0.5);
    if (this.fx.venom > 0 || this.fx.fire > 0) { this.dot = (this.dot ?? 0) + dt; if (this.dot > 0.5) { this.dot = 0; const v = this.fx.venom > 0; this.hurt((v ? this.fx.vd : this.fx.fd) * 0.5, 0, null, { dot: true, col: v ? '#9aff5a' : '#ffa040' }); } this.fx.venom -= dt; this.fx.fire -= dt; if (this.dead) return; }
    const dx = P.x - this.x, dz = P.z - this.z, dy = P.y - this.y, dist = Math.hypot(dx, dz), d3 = Math.hypot(dist, dy);
    if (this.state === 'dead') { this.deadT += dt; if (this.deadT > (D.boss ? 2.6 : 0.9)) this.gone = true; this.vx *= 0.9; this.vz *= 0.9; }
    else this.brain(dt, dx, dy, dz, dist, d3);
    // physics
    const inW = W.block(Math.floor(this.x), Math.floor(this.y + 0.4), Math.floor(this.z)); 
    if (D.fly) { this.vy = lerp(this.vy, this.wantY ?? 0, dt * 3); if (this.dead) this.vy -= 12 * dt; } else if (inW.liquid) { this.vy = lerp(this.vy, 2.2, dt * 4); if (inW.key === 'lava' && !D.fire) this.hurt(20 * dt, 0, null, { dot: true }); } else this.vy = Math.max(-40, this.vy - 24 * dt);
    if (W.ready(Math.floor(this.x), Math.floor(this.z))) W.move(this, dt, this.big ? 1.05 : 0.6);
    if ((this.hitX || this.hitZ) && this.ground && !this.dead && this.wants && !D.fly) this.vy = this.big ? 9 : 8.1;
    if (this.y < (G.dim === 2 ? 4 : -10)) { const b = G.boss; if (b?.m === this) { this.x = b.x; this.z = b.z; this.y = b.y ?? G.player.y; this.vy = 0; } else this.gone = true; }
    // animate
    const sp = Math.hypot(this.vx, this.vz); this.sp = lerp(this.sp, clamp(sp / (D.speed * 0.8), 0, 1.15), Math.min(1, dt * 9)); this.walk += sp * dt * (D.anim === 'human' ? 3.4 : 2.9) / this.s;
    if (!G.near(this, 60)) { this.rig.mesh.visible = false; return; } this.rig.mesh.visible = true;
    const look = this.aggro && !this.dead ? [wrap(yawTo(dx, dz) - this.yaw), clamp(Math.atan2(dy + 1.2 - this.h * 0.8, dist), -0.6, 0.6)] : null, a = this.atk;
    animate(this.rig, D.anim, { t: this.t, walk: this.walk, sp: Math.min(1, this.sp), air: !this.ground && !D.fly, look, graze: this.graze ?? 0, guard: this.guarding, stagger: this.state === 'stagger' ? Math.min(1, this.st * 4, 1) : 0, atk: a ? { pose: a.a.p, phase: a.phase, t: clamp(a.t / a.len, 0, 1) } : null });
    const spin = a && a.a.k === 'spin' && a.phase === 'act' ? (a.a.still ? clamp(a.t / a.len, 0, 1) * TAU : a.t * 13) : 0;
    this.rig.place(this.x, this.y, this.z, this.yaw + spin, this.s * (D.anim === 'human' ? 0.98 : 1), this.dead ? Math.min(1.45, this.deadT * 3.4) * (D.boss ? 0.5 : 1) : 0);
    W.light(this.x, this.y + this.h * 0.6, this.z, this.rig.u.uLt.value); if (D.glow || D.boss) { const l = this.rig.u.uLt.value; l.x = Math.max(l.x, 0.45); l.y = Math.max(l.y, 0.45); l.z = Math.max(l.z, 0.45); }
    const tn = this.rig.u.uTint.value, warn = a && a.phase === 'wind' && a.t / a.len > 0.55 && G.diff.warn ? (a.a.np ? 2 : a.a.k === 'melee' ? 1 : 0) : 0;
    if (this.flash > 0) tn.set(1, 0.9, 0.85, this.flash * 0.7); else if (warn) { const k = Math.sin((a.t / a.len - 0.55) * 7) * 0.35; warn === 2 ? tn.set(1, 0.1, 0.05, k) : tn.set(1, 0.85, 0.4, k * 0.7); } else if (this.fx.frost > 0) tn.set(0.4, 0.7, 1, 0.25); else if (this.fx.venom > 0) tn.set(0.4, 1, 0.2, 0.15); else if (this.fx.fire > 0) tn.set(1, 0.4, 0.05, 0.2); else tn.w = 0;
    this.rig.u.uFade.value = this.dead ? clamp((this.deadT - (D.boss ? 1.3 : 0.4)) * (D.boss ? 0.8 : 2), 0, 1) : this.fade;
  }
  go(x, z, sp, dt) { const l = Math.hypot(x, z) || 1, k = Math.min(1, dt * (this.big ? 6 : 9)); this.vx = lerp(this.vx, (x / l) * sp, k); this.vz = lerp(this.vz, (z / l) * sp, k); this.wants = sp > 0.2; }
  turn(a, dt, rate = 7) { this.yaw += clamp(wrap(a - this.yaw), -rate * dt, rate * dt); }
  cliff(dt) { // do not walk off high ledges
    const l = Math.hypot(this.vx, this.vz); if (l < 0.3 || !this.ground) return false; const x = Math.floor(this.x + (this.vx / l) * (this.w / 2 + 0.6)), z = Math.floor(this.z + (this.vz / l) * (this.w / 2 + 0.6)), y = Math.floor(this.y), W = this.G.world;
    for (let i = 0; i <= 4; i++) { const b = W.block(x, y - i, z); if (b.key === 'lava' && !this.D.fire) return true; if (b.solid || b.key === 'water') return false; } return true;
  }
  brain(dt, dx, dy, dz, dist, d3) {
    const G = this.G, D = this.D, P = G.player, ai = G.diff.ai; this.wants = false; this.guarding = false; this.cool -= dt; for (const k in this.cds) this.cds[k] -= dt; this.poise = Math.max(0, this.poise - dt * (this.big ? 5 : 7));
    if (this.state === 'stagger') { this.st -= dt; this.go(0, 0, 0, dt); if (this.st <= 0) { this.state = 'chase'; this.cool = 0.25; this.open = false; } return; }
    if (D.folk) return this.folk(dt, dx, dz, dist);
    if (D.passive || (D.neutral && !this.aggro)) { this.graze = this.state === 'graze' ? Math.min(1, (this.graze ?? 0) + dt * 2) : Math.max(0, (this.graze ?? 0) - dt * 3); this.think -= dt;
      if (this.scare > 0) { this.scare -= dt; this.turn(yawTo(-dx, -dz) + Math.sin(this.t) * 0.6, dt, 6); this.go(-Math.sin(this.yaw), -Math.cos(this.yaw), D.speed, dt); return; }
      if (this.think <= 0) { const r = Math.random(); this.state = r < 0.4 ? 'walk' : r < 0.75 ? 'graze' : 'idle'; this.think = 2 + Math.random() * 4; this.dir = Math.random() * TAU; if (D.fly) { this.state = 'walk'; this.alt = Math.max(G.world.surface(Math.floor(this.x), Math.floor(this.z), 170), P.y - 6) + 5 + Math.random() * 9; } }
      if (D.fly) this.wantY = clamp((this.alt ?? this.y) - this.y, -1.6, 1.6);
      if (this.state === 'walk') { this.turn(this.dir, dt, 2.5); this.go(-Math.sin(this.yaw), -Math.cos(this.yaw), D.speed * 0.3, dt); if (this.cliff()) { this.vx = this.vz = 0; this.dir += 2; } } else this.go(0, 0, 0, dt); return; }
    // notice the player
    if (!this.aggro) { const sight = (this.big ? 26 : 17) * (G.diff.sight ?? 1); this.seen = P.dead ? 0 : d3 < sight && (d3 < 5 || (Math.abs(dy) < 9 && G.world.clear(this.center(), { x: P.x, y: P.y + 1.5, z: P.z }))) ? this.seen + dt * (d3 < 7 ? 5 : 1.6) : Math.max(0, this.seen - dt);
      if (this.seen > 0.7) { this.aggro = true; this.state = 'chase'; if (!this.big) G.sfx('growl', this, 0.5, 1.2 - this.s * 0.3); }
      this.think -= dt; if (this.think <= 0) { this.think = 2 + Math.random() * 3; this.dir = Math.random() * TAU; this.state = Math.random() < 0.5 ? 'walk' : 'idle'; } if (this.state === 'walk') { this.turn(this.dir, dt, 2); this.go(-Math.sin(this.yaw), -Math.cos(this.yaw), D.speed * 0.3, dt); if (this.cliff()) { this.vx = this.vz = 0; this.dir += 2; } } else this.go(0, 0, 0, dt); this.wantY = D.fly ? Math.sin(this.t) * 0.4 : 0; return; }
    if (P.dead || (d3 > 44 && !this.big)) { this.aggro = false; this.seen = 0; this.atk = null; this.state = 'idle'; return; }
    if (this.atk) return this.attacking(dt, dx, dy, dz, dist);
    const face = yawTo(dx, dz); this.turn(face, dt, this.big ? 4 : 8);
    if (D.fly) { const g = this.keepY ?? (this.keepY = 1.6 + Math.random() * 1.6); this.wantY = clamp(P.y + g - this.y, -2.4, 2.4); }
    // phases
    if (D.phases && this.phase <= D.phases.length && this.hp / this.maxHp < D.phases[this.phase - 1]) { this.phase++; this.begin({ p: 'roar', k: 'phase', t: [0.7, 0.6, 0.3], d: 0, reach: 0, r: [0, 99] }); G.sfx('roar', this, 1, 0.8); return; }
    // pick an attack
    if (this.cool <= 0 && (dy < this.h + 2.5 || D.fly) && dy > -4) {
      const see = d3 < 6 || G.world.clear(this.center(), { x: P.x, y: P.y + 1.2, z: P.z }), pool = D.atk.filter((a, i) => dist >= a.r[0] - 0.2 && dist <= a.r[1] + this.w * 0.5 && this.phase >= Math.min(a.ph, (D.phases?.length ?? 1) + 1) && !(D.elite && a.ph > 1 && this.hp > this.maxHp * 0.6) && !(this.cds[i] > 0) && (see || a.k === 'summon'));
      if (pool.length && (G.tokens() || this.big || dist > 5)) { let s = pool.reduce((q, a) => q + a.w, 0) * Math.random(); for (const a of pool) if ((s -= a.w) <= 0) { this.begin(a); return; } }
    }
    // footwork
    let sp = D.speed * (0.92 + 0.12 * ai), fx = dx, fz = dz; const near = D.keep ?? (this.w * 0.5 + 1.5 * Math.max(1, this.s * 0.8));
    if (D.keep && dist < D.keep - 2) { fx = -dx; fz = -dz; sp *= 0.75; } else if (dist < near + 0.4) { if ((this.think -= dt) < 0) { this.think = 0.8 + Math.random() * 1.6; this.strafe = Math.random() < 0.5 ? 1 : -1; } fx = -dz * this.strafe + dx * 0.12 * Math.sign(dist - near); fz = dx * this.strafe + dz * 0.12 * Math.sign(dist - near); sp *= this.D.anim === 'human' || D.keep ? 0.34 : 0.15; this.guarding = D.guard && Math.sin(this.t * 1.3 + this.id) > 1 - D.guard * 2.2; }
    for (const m of G.mobs) if (m !== this && !m.dead) { const ax = this.x - m.x, az = this.z - m.z, d = Math.hypot(ax, az), n = (this.w + m.w) * 0.62; if (d < n && d > 0.01) { this.vx += (ax / d) * (n - d) * 9 * dt * 6; this.vz += (az / d) * (n - d) * 9 * dt * 6; } }
    this.go(fx, fz, sp, dt); if (!D.fly && P.y > this.y - 3 && this.cliff()) { this.vx *= 0.1; this.vz *= 0.1; }
  }
  folk(dt, dx, dz, dist) { // villagers keep to their house, and look up when you come near
    const h = this.o.home; this.think -= dt; if (dist < 6) { this.turn(yawTo(dx, dz), dt, 5); this.go(0, 0, 0, dt); this.near6 = true; return; }
    if (this.think <= 0) { this.think = 3 + Math.random() * 5; this.state = Math.random() < 0.45 ? 'walk' : 'idle'; const a = Math.random() * TAU; this.goal = h ? { x: h.x + Math.cos(a) * 1.6, z: h.z + Math.sin(a) * 1.6 } : { x: this.x, z: this.z }; }
    const gx = (this.goal?.x ?? this.x) - this.x, gz = (this.goal?.z ?? this.z) - this.z; if (this.state === 'walk' && Math.hypot(gx, gz) > 0.4) { this.turn(yawTo(gx, gz), dt, 4); this.go(gx, gz, 1.1, dt); } else this.go(0, 0, 0, dt);
  }
  blink(a) { // step through the dark, to the side of or behind the hero
    const G = this.G, P = G.player, c = FXC[this.D.fx] ?? this.D.col ?? [0.8, 0.6, 1], back = P.yaw + (Math.random() < 0.6 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.4, r = 1.6 + this.w * 0.7; G.puff(this.x, this.y + this.h * 0.5, this.z, c, 26);
    for (let i = 0; i < 10; i++) { const q = back + i * 0.63, x = P.x + Math.sin(q) * r, z = P.z + Math.cos(q) * r, y = this.D.fly ? P.y + 0.3 : G.floor(x, P.y + 1.5, z); if (Math.abs(y - P.y) > 3 || !G.fits(x, y, z, this.h, this.w)) continue; this.x = x; this.z = z; this.y = y + 0.02; this.vx = this.vy = this.vz = 0; break; }
    this.yaw = yawTo(P.x - this.x, P.z - this.z); this.fade = 0.7; G.puff(this.x, this.y + this.h * 0.5, this.z, c, 26); G.sfx('cast', this, 0.8, 1.4);
    if (a.then !== undefined) { this.atk = null; this.begin(this.D.atk[a.then]); }
  }
  breathe(a, k, dt, dist, face, dy) { // a cone that keeps burning while it lasts
    const G = this.G, D = this.D, c = FXC[a.fx] ?? D.col ?? [1, 0.6, 0.3], hy = this.y + this.h * (D.anim === 'human' ? 0.8 : 0.62), w = Math.acos(clamp(a.arc, -1, 1));
    this.turn(face, dt, this.big ? 0.95 : 0.7); this.go(0, 0, 0, dt); k.puff = (k.puff ?? 0) + dt * 95;
    while (k.puff > 1) { k.puff--; const q = this.yaw + (Math.random() - 0.5) * w * 1.7, v = a.reach * (1.1 + Math.random() * 0.5), e = clamp((G.player.y + 0.9 - hy) / Math.max(3, dist), -0.8, 0.5); G.parts.add(this.x - Math.sin(this.yaw) * this.w * 0.7, hy, this.z - Math.cos(this.yaw) * this.w * 0.7, -Math.sin(q) * v, e * v + (Math.random() - 0.5) * 1.6, -Math.cos(q) * v, 0.16 + Math.random() * 0.2, 0.75, [c[0], c[1] * (0.7 + Math.random() * 0.5), c[2]], 1, -0.4); }
    k.tick = (k.tick ?? 0.12) - dt; if (k.tick < 0) { k.tick = 0.2; G.sfx('cast', this, 0.35, 0.5); if (dist < a.reach && Math.cos(wrap(face - this.yaw)) > a.arc && dy < this.h + 3 && dy > -5 && G.world.clear(this.center(), { x: G.player.x, y: G.player.y + 1, z: G.player.z })) G.hitPlayer(D.dmg * a.d, this, { fx: a.fx, np: 1, kb: 2, soft: 1 }); }
  }
  begin(a) { const q = this.G.diff.ai; this.atk = { a, phase: 'wind', t: 0, len: a.t[0] / (a.np ? 1 : 0.9 + 0.1 * q) / (this.phase > 1 ? 1.08 : 1), hit: false }; const i = this.D.atk?.indexOf(a) ?? -1; if (i >= 0) this.cds[i] = a.cd; this.telegraph(a); if (this.big && a.k !== 'phase') this.G.sfx('grunt', this, 0.6, 0.7); }
  telegraph(a) {
    const G = this.G, P = G.player, c = FXC[a.fx] ?? this.D.col ?? (this.D.fire ? [1, 0.4, 0.1] : [1, 0.25, 0.15]); this.marks = [];
    if (a.k === 'slam') { const f = this.w * 0.5 + (a.rad ?? 3) * 0.45; this.marks.push({ x: this.x - Math.sin(this.yaw) * f, y: this.y, z: this.z - Math.cos(this.yaw) * f, r: a.rad, follow: f }); }
    if (a.k === 'erupt') for (let i = 0; i < a.n; i++) { const r = i ? 1.5 + Math.random() * 6 : 0, q = Math.random() * TAU, x = P.x + P.vx * 0.35 * (i === 0) + Math.cos(q) * r, z = P.z + P.vz * 0.35 * (i === 0) + Math.sin(q) * r; this.marks.push({ x, y: G.floor(x, P.y + 1.5, z), z, r: a.rad }); }
    for (const m of this.marks) { m.ring = G.R.ring(m.x, m.y, m.z, m.r, c); G.rings.add(m.ring); }
  }
  clearMarks() { for (const m of this.marks ?? []) { m.ring.free(); this.G.rings.delete(m.ring); } this.marks = []; }
  attacking(dt, dx, dy, dz, dist) {
    const G = this.G, D = this.D, P = G.player, k = this.atk, a = k.a, first = k.t === 0; k.t += dt; const face = yawTo(dx, dz), u = k.t / k.len; this.wantY = 0;
    if (k.phase === 'wind') {
      if (u < 0.72) this.turn(face, dt, this.big ? 3.6 : 6.5); this.go(dx, dz, a.k === 'melee' && dist > a.reach * 0.7 ? D.speed * 0.5 : 0, dt);
      for (const m of this.marks) { if (m.follow && u < 0.72) { m.x = this.x - Math.sin(this.yaw) * m.follow; m.z = this.z - Math.cos(this.yaw) * m.follow; m.ring.place(m.x, this.y, m.z, m.r); } m.ring.t(clamp(u, 0, 1)); }
      if (a.k === 'leap' && u > 0.7 && !k.tgt) { k.tgt = { x: P.x + P.vx * 0.25, z: P.z + P.vz * 0.25 }; k.tgt.y = G.floor(k.tgt.x, P.y + 1.5, k.tgt.z); if (a.rad > 2) { const r = G.R.ring(k.tgt.x, k.tgt.y, k.tgt.z, a.rad, FXC[a.fx] ?? D.col ?? [1, 0.25, 0.15]); G.rings.add(r); this.marks.push({ ...k.tgt, r: a.rad, ring: r }); } }
      if (u >= 1) { k.phase = 'act'; k.t = 0; k.len = a.t[1]; this.strike(a, k, dx, dy, dz, dist, face); }
    } else if (k.phase === 'act') {
      const dmg = D.dmg * a.d;
      if (a.lunge) { this.vx = -Math.sin(this.yaw) * a.lunge; this.vz = -Math.cos(this.yaw) * a.lunge; } else if (a.k === 'breath') this.breathe(a, k, dt, dist, face, dy); else if (a.k === 'spin') this.go(dx, dz, a.still ? 0 : D.speed * 1.1, dt); else if (a.k !== 'leap') this.go(0, 0, 0, dt);
      if ((a.k === 'melee' || a.k === 'charge' || a.k === 'spin') && !k.hit) { const reach = (a.k === 'charge' ? this.w * 0.5 + 0.9 : a.reach), ang = Math.cos(wrap(face - this.yaw)); if (dist < reach + 0.35 && (a.k === 'spin' || ang > a.arc) && dy < this.h + 0.6 && dy > -2.2) { k.hit = true; G.hitPlayer(dmg, this, { fx: D.fx, np: a.np, kb: this.big ? 9 : 5 }); } }
      if (a.k === 'spin' && k.hit && k.t - (k.last ?? 0) > 0.45) { k.hit = false; k.last = k.t; }
      if (a.k === 'leap') { const t = k.tgt ?? this, r = Math.max(0.05, k.len - k.t); this.vx = clamp((t.x - this.x) / r, -26, 26); this.vz = clamp((t.z - this.z) / r, -26, 26); if (k.t > k.len * 0.5) this.vy = Math.min(this.vy, -9); }
      if (k.t >= k.len) { if (a.k === 'leap') { this.vx = this.vz = 0; G.blast(this.x, this.y, this.z, a.rad, dmg, this, a); } this.clearMarks(); k.phase = 'rec'; k.t = 0; k.len = a.t[2] / (0.85 + 0.15 * G.diff.ai); }
    } else { this.go(0, 0, 0, dt); if (a.chain !== undefined && u > 0.4 && dist < a.reach + 1.6 && Math.random() < 0.5 + 0.2 * G.diff.ai && !k.done && (this.combo ?? 0) < 4) { this.combo = (this.combo ?? 0) + 1; this.atk = null; this.begin(D.atk[a.chain]); return; } k.done = u > 0.4; if (u >= 1) { this.atk = null; this.combo = 0; this.cool = (this.big ? 0.35 : 0.9) * (0.6 + Math.random() * 0.8) / G.diff.ai; } }
  }
  strike(a, k, dx, dy, dz, dist, face) {
    const G = this.G, D = this.D, P = G.player, dmg = D.dmg * a.d, top = this.y + this.h * 0.72; if (a.k === 'melee' || a.k === 'spin') G.sfx('swing', this, 0.7, this.big ? 0.55 : 0.9);
    if (a.k === 'slam') { const m = this.marks[0]; G.blast(m.x, this.y, m.z, a.rad, dmg, this, a); this.clearMarks(); }
    if (a.k === 'erupt') { for (const m of this.marks) G.blast(m.x, m.y, m.z, m.r, dmg, this, { ...a, small: 1 }); this.clearMarks(); }
    if (a.k === 'leap') { this.vy = Math.min(13, 6 + dist * 0.35); this.ground = false; this.y += 0.05; }
    if (a.k === 'shoot' || a.k === 'wave') { const pr = a.proj, n = a.n ?? 1, ox = this.x - Math.sin(this.yaw) * this.w * 0.8, oz = this.z - Math.cos(this.yaw) * this.w * 0.8, oy = a.k === 'wave' ? this.y + 0.9 : top, tx = P.x + P.vx * (dist / pr.sp) * 0.55, tz = P.z + P.vz * (dist / pr.sp) * 0.55, fl = Math.hypot(tx - ox, tz - oz) || 1, tt = fl / pr.sp, vy = a.k === 'wave' ? 0 : (P.y + 1 - oy) / tt + (pr.grav ?? 0) * tt * 0.5, base = yawTo(tx - ox, tz - oz);
      for (let i = 0; i < n; i++) { const q = base + (i - (n - 1) / 2) * (a.spread ?? 0); G.shots.push({ x: ox, y: oy, z: oz, vx: -Math.sin(q) * pr.sp, vy, vz: -Math.cos(q) * pr.sp, ...pr, dmg, owner: this, life: 5 }); } G.sfx(pr.arrow ? 'bow' : 'cast', this, 0.6); }
    if (a.k === 'blink') return this.blink(a); if (a.k === 'breath') G.sfx('roar', this, 0.6, 1.5);
    if (a.k === 'summon') { for (let i = 0; i < a.n; i++) { const q = Math.random() * TAU, x = this.x + Math.cos(q) * 5, z = this.z + Math.sin(q) * 5; const m = G.spawn(a.mob, x, G.floor(x, this.y + 2, z), z, { owner: this }); if (m) { m.aggro = true; m.state = 'chase'; G.puff(m.x, m.y + 1, m.z, D.col ?? [1, 0.5, 0.3], 14); } } G.sfx('roar', this, 0.8, 1); }
    if (a.k === 'phase') { G.shake(0.6); G.blastFx(this.x, this.y, this.z, 7, D.col ?? [1, 0.4, 0.2]); if (dist < 6) G.knock(dx, dz, 9); G.R.pFinal.uniforms.uFlash.value.set(...(D.col ?? [1, 1, 1])).multiplyScalar(0.18); }
  }
  hurt(dmg, poise, dir, o = {}) {
    if (this.dead || this.D.folk) return 0; const G = this.G, D = this.D; if (this.phaseGuard) return 0;
    if (!o.dot) { dmg *= 1 - (D.armor ?? 0); if (this.guarding && dir && !o.crit && !o.heavy) { dmg *= 0.25; poise *= 0.6; G.sfx('block', this, 0.7); G.sparks(this.x + (G.player.x - this.x) * 0.3, this.y + this.h * 0.6, this.z + (G.player.z - this.z) * 0.3, [1, 0.8, 0.5], 6); } }
    dmg = Math.max(o.dot ? 0 : 1, dmg); this.hp -= dmg; if (!o.dot) this.flash = 1; G.number(this, dmg, o);
    if (D.passive || D.neutral) { this.scare = D.passive ? 5 : 0; if (D.neutral) this.aggro = true; } else if (!this.aggro) { this.aggro = true; if (this.state !== 'stagger') this.state = 'chase'; }
    if (this.hp <= 0) return this.die();
    if (dir) { const k = (o.kb ?? 4) * (this.big ? 0.12 : 1) * (this.atk && !o.heavy ? 0.4 : 1); this.vx += dir.x * k; this.vz += dir.z * k; if (!this.big) this.vy = Math.max(this.vy, 2.2); }
    this.poise += poise; if (poise && this.poise > (D.poise ?? 8) && this.state !== 'stagger') this.stagger(this.big ? 2.4 : 1.1, true);
  }
  stagger(t, open) { this.poise = 0; this.state = 'stagger'; this.st = t; this.open = open; this.clearMarks(); this.atk = null; this.G.sfx('stagger', this, 0.8, this.big ? 0.7 : 1); }
  die() { const G = this.G, D = this.D; this.state = 'dead'; this.deadT = 0; this.atk = null; this.clearMarks(); G.onKill(this); }
  free() { this.clearMarks(); this.rig.free(); }
}

export class Drop {
  constructor(G, key, n, x, y, z, o = {}) { this.G = G; this.key = key; this.n = n; this.lv = o.lv; this.x = x; this.y = y; this.z = z; const a = Math.random() * TAU; this.vx = o.vx ?? Math.cos(a) * 1.4; this.vz = o.vz ?? Math.sin(a) * 1.4; this.vy = o.vy ?? 3.4; this.w = 0.25; this.h = 0.25; this.age = 0; this.wait = o.wait ?? 0.5; this.rig = new Rig(G.R, getItemGeo(key)); this.flat = getItemGeo(key).flat; this.ph = Math.random() * 6; }
  update(dt) {
    const G = this.G, P = G.player; this.age += dt; const dx = P.x - this.x, dy = P.y + 0.8 - this.y, dz = P.z - this.z, d = Math.hypot(dx, dy, dz);
    if (this.age > this.wait && d < 2.6 && !P.dead && G.inv.room(this.key, this.lv)) { this.vx = dx / d * 9; this.vy = dy / d * 9; this.vz = dz / d * 9; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; if (d < 0.7) { const left = G.inv.add(this.key, this.n, this.lv); G.sfx('pickup', null, 0.4, 0.9 + Math.random() * 0.4); G.ui.got(this.key, this.n - left); if (left) this.n = left; else this.gone = true; } }
    else { this.vy -= 18 * dt; if (G.world.block(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z)).liquid) this.vy = 1.2; if (G.world.ready(Math.floor(this.x), Math.floor(this.z))) G.world.move(this, dt, 0); if (this.ground) { this.vx *= 0.8; this.vz *= 0.8; } }
    if (this.age > 420 || this.y < -5) this.gone = true; const s = this.flat ? 0.5 : 0.28; if (this.rig.model.motion) stir(this.rig, this.age); this.rig.place(this.x, this.y + (this.rig.model.arm ? 0.42 : 0.08) + Math.sin(this.age * 2.4 + this.ph) * 0.05, this.z, this.age * 1.6, s); this.rig.mesh.visible = d < 40; G.world.light(this.x, this.y + 0.4, this.z, this.rig.u.uLt.value);
  }
  free() { this.rig.free(); }
}

export class Particles {
  constructor(R) { this.R = R; this.p = []; }
  add(x, y, z, vx, vy, vz, size, life, col, glow = 0, grav = 14) { if (this.p.length > 1100) this.p.shift(); this.p.push({ x, y, z, vx, vy, vz, size, life, max: life, col, glow, grav }); }
  burst(x, y, z, col, n, sp = 3, size = 0.08, glow = 0, grav = 14, life = 0.7) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), k = sp * (0.4 + Math.random() * 0.8), v = 0.8 + Math.random() * 0.4; this.add(x, y, z, Math.cos(a) * s * k, u * k + sp * 0.35, Math.sin(a) * s * k, size * (0.6 + Math.random() * 0.8), life * (0.5 + Math.random()), [col[0] * v, col[1] * v, col[2] * v], glow, grav); } }
  update(dt, world, extra) {
    const P = this.R.iP.array, C = this.R.iC.array; let n = 0; const put = (x, y, z, s, c, g) => { if (n >= this.R.pMax) return; const o = n * 4; P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = s; C[o] = Math.min(1, c[0]); C[o + 1] = Math.min(1, c[1]); C[o + 2] = Math.min(1, c[2]); C[o + 3] = g; n++; };
    let w = 0; for (const p of this.p) { p.life -= dt; if (p.life <= 0) continue; p.vy -= p.grav * dt; const ny = p.y + p.vy * dt; if (p.grav > 0 && world.block(Math.floor(p.x), Math.floor(ny), Math.floor(p.z)).opaque) { p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } else p.y = ny; p.x += p.vx * dt; p.z += p.vz * dt; put(p.x, p.y, p.z, p.size * Math.min(1, (p.life / p.max) * 2), p.col, p.glow); this.p[w++] = p; } this.p.length = w;
    for (const e of extra) { if (e.arrow) { const l = Math.hypot(e.vx, e.vy, e.vz) || 1; for (let i = 0; i < 7; i++) put(e.x - (e.vx / l) * i * 0.09, e.y - (e.vy / l) * i * 0.09, e.z - (e.vz / l) * i * 0.09, i === 0 ? 0.11 : 0.055, i > 4 ? [0.95, 0.93, 0.88] : i ? [0.45, 0.3, 0.18] : [0.8, 0.82, 0.86], 0); } else if (e.wave) { const l = Math.hypot(e.vx, e.vz) || 1; for (let i = -7; i <= 7; i++) put(e.x - (e.vz / l) * i * 0.2 - (e.vx / l) * Math.abs(i) * 0.09, e.y + Math.sin(i + e.life * 20) * 0.12, e.z + (e.vx / l) * i * 0.2 - (e.vz / l) * Math.abs(i) * 0.09, 0.3 - Math.abs(i) * 0.02, e.col, 1); } else { put(e.x, e.y, e.z, e.size, e.col, 1); put(e.x, e.y, e.z, e.size * 1.5, e.col, 0.7); } }
    this.R.pMesh.geometry.instanceCount = n; this.R.iP.needsUpdate = this.R.iC.needsUpdate = true;
  }
}
export const blockColor = (() => { const c = new Map(); return (b, tex) => { if (!c.has(b.id)) { const T = tex.get(b.texNames[2]); let r = 0, g = 0, l = 0, n = 0; for (let i = 0; i < 256; i++) if (T.c[i * 4 + 3] > 100) { r += T.c[i * 4]; g += T.c[i * 4 + 1]; l += T.c[i * 4 + 2]; n++; } c.set(b.id, [r / n / 255, g / n / 255, l / n / 255]); } return c.get(b.id); }; })();

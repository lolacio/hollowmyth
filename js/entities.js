// Creatures in the world: movement, choosing and landing attacks, taking hits. Also projectiles, drops, particles.
import { MOBS } from './mobs.js';
import { ITEMS } from './items.js';
import { getModel, getItemGeo, Rig } from './models.js';
import { animate } from './anim.js';
import { stir } from './arsenal.js';
import { BLOCKS, B } from './blocks.js';
import { T } from './render.js';
import { clamp, lerp } from './noise.js';
import { RIVALS } from './horde.js';

const V = new T.Vector3(), TAU = Math.PI * 2;
export const wrap = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
let nextId = 1;
// the colour of each kind of harm
export const FXC = { fire: [1, 0.45, 0.12], frost: [0.55, 0.85, 1], venom: [0.5, 1, 0.3], root: [0.45, 0.8, 0.25], storm: [0.5, 0.8, 1], void: [1, 0.35, 0.85], soul: [0.4, 1, 0.8], sun: [1, 0.8, 0.25] };

export class Mob {
  constructor(G, key, x, y, z, o = {}) {
    const D = MOBS[key]; o ??= {}; this.G = G; this.D = D; this.key = key; this.id = nextId++; this.x = x; this.y = y; this.z = z; this.vx = this.vy = this.vz = 0; const el = (this.champ = o.champ ? 1.22 : 1) * (o.scale ?? 1); this.w = D.w * el; this.h = D.h * el; this.s = (D.s ?? 1) * el;
    this.maxHp = this.hp = Math.round(D.hp * (D.passive ? 1 : G.diff.hp * G.mythHp * (o.champ ? 2.4 : 1)) * (o.boost ?? 1)); this.yaw = Math.random() * TAU; this.rig = new Rig(G.R, getModel(key)); this.big = D.boss || D.elite || D.terror; if (o.ghost) { this.maxHp = this.hp = 1; this.life = 15; }
    this.state = 'idle'; this.think = 0; this.walk = 0; this.sp = 0; this.cds = {}; this.cool = 0.6; this.poise = 0; this.flash = 0; this.fx = {}; this.age = 0; this.phase = 1; this.home = o.home ?? null; this.fade = D.boss ? 0 : 1; this.t = Math.random() * 9; this.owner = o.owner ?? null; this.strafe = 1; this.aggro = false; this.seen = 0; this.o = o;
  }
  get dead() { return this.state === 'dead'; }
  get fury() { return (this.D.rage ? 1 + this.D.rage * (1 - this.hp / this.maxHp) : 1) * (this.wrath ? 1.18 : 1); }
  // who it is fighting: the hero, unless a rival has its attention
  get target() { const f = this.foe; if (f && (f.dead || f.gone)) this.foe = null; return this.foe ?? this.G.player; }
  harm(P, dmg, o) { if (this.o.ghost) dmg *= 0.4; return P === this.G.player ? this.G.hitPlayer(dmg, this, o) : P.struck(dmg, this, o); }
  struck(dmg, by, o = {}) { if (this.dead || (this.D.folk && !this.pal) || (this.D.boss && !by.pal)) return; if (this.pal) dmg *= 0.55 * (this.G.player.fx('pack') ? 0.75 : 1); if (by.pal) { if (this.big) dmg *= 0.6; if (!this.foe && Math.random() < (this.D.boss ? 0.1 : 0.3)) { this.foe = by; this.palT = this.D.boss ? 3 : 5; } } const l = Math.hypot(this.x - by.x, this.z - by.z) || 1; this.hurt(dmg * (by.D.terror ? 3 : 0.75), 7, { x: (this.x - by.x) / l, z: (this.z - by.z) / l }, { by, kb: o.kb ? 3 : 2 }); if (Math.random() < 0.6) this.G.sfx('hit', this, 0.4, 0.8); }
  rival(m) { if (this.pal) return !m.D.folk && !m.D.passive && !m.dead; return !m.D.folk && !m.dead && !m.src && !m.owner && !m.trial && !m.keep && (this.D.terror ? !m.big && !m.D.passive : !!RIVALS[this.D.side]?.includes(m.D.side)); }
  // looks around now and then for something to hunt, to fight or to run from
  scan(dt) {
    this.scanT = (this.scanT ?? Math.random() * 1.6) - dt; if (this.scanT > 0) return; this.scanT = 1.2 + Math.random() * 0.9; const G = this.G, D = this.D; if (this.src || this.owner || this.trial || G.boss || D.folk) return; let best = null, bd = 15; for (const m of G.mobs) { if (m === this || m.dead || m.D.folk || (m.D.sleeper && !m.woke)) continue; const d = Math.hypot(m.x - this.x, m.z - this.z) + Math.abs(m.y - this.y); if (m.D.terror && !this.big && d < 17) { this.scare = 2.6; this.fear = m; return; } if (d > bd || D.passive) continue; if (m.D.passive ? D.hunts && !m.D.big && Math.random() < 0.22 : this.rival(m) && (!D.terror || Math.random() < 0.5)) { best = m; bd = d; } }
    if (best && G.world.clear(this.center(), best.center())) { this.foe = best; this.state = 'chase'; if (!best.D.passive && !best.aggro && !best.foe) best.foe = this; }
  }
  alert() { for (const m of this.pack?.m ?? []) if (m !== this && !m.dead && !m.aggro && Math.hypot(m.x - this.x, m.z - this.z) < 26) { m.aggro = true; m.foe = null; m.state = 'chase'; m.cool = 0.4 + Math.random(); } }
  get lead() { return this.pack?.m.find((m) => !m.dead && !m.gone); }
  roam(dt, sp) { // wander, but never far from the one who leads
    const D = this.D; this.think -= dt; if (this.think <= 0) { const r = Math.random(); this.state = r < (D.terror ? 0.85 : 0.5) ? 'walk' : D.passive && r < 0.8 ? 'graze' : 'idle'; this.think = 2 + Math.random() * (D.terror ? 6 : 3.5); this.dir = D.terror ? (this.dir ?? 0) + (Math.random() - 0.5) * 1.6 : Math.random() * TAU; const q = this.lead; if (q && q !== this) { const x = q.x - this.x, z = q.z - this.z, l = Math.hypot(x, z); if (l > 5) { this.dir = yawTo(x, z) + (Math.random() - 0.5) * 0.7; this.state = 'walk'; this.think = 1 + l / 6; } } if (D.fly && D.passive) { this.state = 'walk'; this.alt = Math.max(this.G.world.surface(Math.floor(this.x), Math.floor(this.z), 170), this.G.player.y - 6) + (D.big ? 15 : 5) + Math.random() * 9; } }
    if (this.state === 'walk') { this.turn(this.dir, dt, D.big || D.terror ? 1 : 2.5); this.go(-Math.sin(this.yaw), -Math.cos(this.yaw), D.speed * sp, dt); if ((this.hitX || this.hitZ) && D.terror) this.dir += dt * 2; if (this.cliff()) { this.vx = this.vz = 0; this.dir += 2; } } else this.go(0, 0, 0, dt);
  }
  center() { return { x: this.x, y: this.y + this.h * 0.55, z: this.z }; }
  update(dt) {
    if (this.D.part) return this.G.partTick(this); if (this.D.mind) return this.G.hugeTick(this, dt);
    const G = this.G, D = this.D, P = this.target, W = G.world; this.age += dt; const ox = this.x, oz = this.z; if (this.life && (this.life -= dt) < 0) { this.gone = true; G.puff(this.x, this.y + this.h * 0.5, this.z, D.col ?? [1, 1, 1], 30); return; } this.t += dt; this.fade = Math.max(0, this.fade - dt * 2.5); this.flash = Math.max(0, this.flash - dt * 5);
    if (this.fx.frost > 0) { this.fx.frost -= dt; dt *= this.big ? 0.8 : 0.55; }
    if (D.regen && !this.dead && !(this.fx.fire > 0)) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * D.regen * dt);
    if (this.champ > 1 && !this.dead && Math.random() < dt * 7) G.parts.add(this.x + (Math.random() - 0.5) * this.w, this.y + Math.random() * this.h, this.z + (Math.random() - 0.5) * this.w, 0, 0.9, 0, 0.07, 0.8, [1, 0.8, 0.3], 1, -0.5);
    if (this.fx.venom > 0 || this.fx.fire > 0) { this.dot = (this.dot ?? 0) + dt; if (this.dot > 0.5) { this.dot = 0; const v = this.fx.venom > 0; this.hurt((v ? this.fx.vd : this.fx.fd) * 0.5, 0, null, { dot: true, col: v ? '#9aff5a' : '#ffa040' }); } this.fx.venom -= dt; this.fx.fire -= dt; if (this.dead) return; }
    const dx = P.x - this.x, dz = P.z - this.z, dy = P.y - this.y, dist = Math.hypot(dx, dz), d3 = Math.hypot(dist, dy);
    if (this.state === 'dead') { this.deadT += dt; if (this.deadT > (D.boss ? 2.6 : 0.9)) this.gone = true; this.vx *= 0.9; this.vz *= 0.9; }
    else this.brain(dt, dx, dy, dz, dist, d3);
    // physics
    const inW = W.block(Math.floor(this.x), Math.floor(this.y + 0.4), Math.floor(this.z)); 
    if (D.fly) { this.vy = lerp(this.vy, this.wantY ?? 0, dt * 3); if (this.dead) this.vy -= 12 * dt; } else if (inW.liquid) { this.vy = lerp(this.vy, 2.2, dt * 4); if (inW.key === 'lava' && !D.fire) this.hurt(20 * dt, 0, null, { dot: true, env: 1 }); } else this.vy = Math.max(-40, this.vy - 24 * dt);
    if (W.ready(Math.floor(this.x), Math.floor(this.z))) W.move(this, dt, this.big ? 1.05 : 0.6); if (D.terror && !this.made && !this.dead) G.fence(this, ox, oz);
    if ((this.hitX || this.hitZ) && this.ground && !this.dead && this.wants && !D.fly) this.vy = this.big ? 9 : 8.1;
    if (this.y < (G.dim === 2 ? 4 : -10)) { const b = G.boss; if (b?.m === this) { this.x = b.x; this.z = b.z; this.y = b.y ?? G.player.y; this.vy = 0; } else this.gone = true; }
    // animate
    const sp = Math.hypot(this.vx, this.vz); this.sp = lerp(this.sp, clamp(sp / (D.speed * 0.8), 0, 1.15), Math.min(1, dt * 9)); this.walk += sp * dt * (D.anim === 'human' ? 3.4 : 2.9) / this.s;
    if (D.terror || this.w > 2.3) { const q = Math.floor(this.walk / Math.PI); if (q !== this.foot) { this.foot = q; if (this.sp > 0.12 && this.ground && !D.fly && !this.dead) { const d = Math.hypot(G.player.x - this.x, G.player.z - this.z); if (d < 46) { G.sfx('land', this, D.terror ? 1.6 : 0.7, 0.45); if (d < 30) G.shake((D.terror ? 0.2 : 0.08) * (1 - d / 32)); } } } }
    { const c = G.R.cam.position, l = G.look, x = this.x - c.x, z = this.z - c.z, d = Math.hypot(x, z); if (!G.near(this, D.terror || D.big || D.boss ? 170 : 62) || (l && d > 14 + this.w * 2 && x * l.x + z * l.z < d * 0.1)) { this.rig.mesh.visible = false; return; } this.rig.mesh.visible = true; if (this.shadowMat === undefined) this.shadowMat = this.rig.mesh.userData.shadow ?? null; this.rig.mesh.userData.shadow = d < (this.big || D.big ? 100 : 38) ? this.shadowMat : null; }
    const look = (this.aggro || this.foe) && !this.dead ? [wrap(yawTo(dx, dz) - this.yaw), clamp(Math.atan2(dy + 1.2 - this.h * 0.8, dist), -0.6, 0.6)] : null, a = this.atk;
    animate(this.rig, D.anim, { t: this.t, walk: this.walk, sp: Math.min(1, this.sp), sleep: D.sleeper && !this.woke ? D.nap ?? 1 : 0, air: !this.ground && !D.fly, look, graze: this.graze ?? 0, guard: this.guarding, stagger: this.state === 'stagger' ? Math.min(1, this.st * 4, 1) : 0, atk: a ? { pose: a.a.p, phase: a.phase, t: clamp(a.t / a.len, 0, 1) } : null });
    const spin = a && a.a.k === 'spin' && a.phase === 'act' ? (a.a.still ? clamp(a.t / a.len, 0, 1) * TAU : a.t * 13) : 0;
    this.rig.place(this.x, this.y, this.z, this.yaw + spin, this.s * (D.anim === 'human' ? 0.98 : 1), this.dead ? Math.min(1.45, this.deadT * 3.4) * (D.boss ? 0.5 : 1) : 0);
    W.light(this.x, this.y + this.h * 0.6, this.z, this.rig.u.uLt.value); if (D.glow || D.boss) { const l = this.rig.u.uLt.value; l.x = Math.max(l.x, 0.45); l.y = Math.max(l.y, 0.45); l.z = Math.max(l.z, 0.45); }
    const tn = this.rig.u.uTint.value, warn = a && a.phase === 'wind' && a.t / a.len > 0.55 && G.diff.warn && !this.pal ? (a.a.np ? 2 : a.a.k === 'melee' ? 1 : 0) : 0;
    if (this.flash > 0) tn.set(1, 0.9, 0.85, this.flash * 0.7); else if (warn) { const k = Math.sin((a.t / a.len - 0.55) * 7) * 0.35; warn === 2 ? tn.set(1, 0.1, 0.05, k) : tn.set(1, 0.85, 0.4, k * 0.7); } else if (this.fx.frost > 0) tn.set(0.4, 0.7, 1, 0.25); else if (this.fx.venom > 0) tn.set(0.4, 1, 0.2, 0.15); else if (this.fx.fire > 0) tn.set(1, 0.4, 0.05, 0.2); else if (this.o.ghost) tn.set(...(D.col ?? [0.7, 0.6, 1]), 0.45); else if (D.phantom) { tn.set(0.85, 0.035, 0.03, -0.82 - Math.sin(this.t * 3) * 0.05); } else tn.w = 0;
    this.rig.u.uFade.value = this.o.ghost && !this.dead ? 0.45 : this.dead ? clamp((this.deadT - (D.boss ? 1.3 : 0.4)) * (D.boss ? 0.8 : 2), 0, 1) : this.fade; if (this.held) G.holdIt(this);
  }
  go(x, z, sp, dt) { const l = Math.hypot(x, z) || 1, k = Math.min(1, dt * (this.big ? 6 : 9)); this.vx = lerp(this.vx, (x / l) * sp, k); this.vz = lerp(this.vz, (z / l) * sp, k); this.wants = sp > 0.2; }
  turn(a, dt, rate = 7) { this.yaw += clamp(wrap(a - this.yaw), -rate * dt, rate * dt); }
  cliff(dt) { // do not walk off high ledges
    const l = Math.hypot(this.vx, this.vz); if (l < 0.3 || !this.ground) return false; const x = Math.floor(this.x + (this.vx / l) * (this.w / 2 + 0.6)), z = Math.floor(this.z + (this.vz / l) * (this.w / 2 + 0.6)), y = Math.floor(this.y), W = this.G.world;
    for (let i = 0; i <= 4; i++) { const b = W.block(x, y - i, z); if (b.key === 'lava' && !this.D.fire) return true; if (b.solid || b.key === 'water') return false; } return true;
  }
  brain(dt, dx, dy, dz, dist, d3) {
    const G = this.G, D = this.D, P = this.target, hero = G.player, ai = G.diff.ai; this.wants = false; this.guarding = false; this.cool -= dt; for (const k in this.cds) this.cds[k] -= dt; this.poise = Math.max(0, this.poise - dt * (this.big ? 5 : 7));
    if (this.state === 'stagger') { this.st -= dt; this.go(0, 0, 0, dt); if (this.st <= 0) { this.state = 'chase'; this.cool = 0.25; this.open = false; } return; }
    if (this.pal && !G.palThink(this, dt)) return; if (D.folk && !this.pal) return this.folk(dt, dx, dz, dist);
    if (this.away > 0) { this.away -= dt; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.05 * dt); this.turn(this.dir, dt, 3); this.go(-Math.sin(this.yaw), -Math.cos(this.yaw), D.speed, dt); this.wantY = 0; return; } // on its way out of your lands
    const hx = hero.x - this.x, hz = hero.z - this.z, hy = hero.y - this.y, hd = Math.hypot(hx, hy, hz);
    if (D.sleeper && !this.woke) { if (this.aggro || (hd < (hero.crouch ? 1.6 : 3.2) && !hero.dead && !G.creative)) { this.woke = 1; this.aggro = true; this.state = 'chase'; this.cool = 0.15; G.sfx('growl', this, 1, 0.7); G.puff(this.x, this.y + 0.6, this.z, [0.8, 0.6, 0.3], 14); } this.go(0, 0, 0, dt); return; }
    if (!this.aggro && !this.pal) this.scan(dt); if (!D.passive && this.scare > 0) { this.scare -= dt; const f = this.fear ?? hero; this.turn(yawTo(this.x - f.x, this.z - f.z), dt, 7); this.go(-Math.sin(this.yaw), -Math.cos(this.yaw), D.speed, dt); this.wantY = 0; return; }
    if (D.passive || (D.neutral && !this.aggro && !this.foe)) { this.graze = this.state === 'graze' ? Math.min(1, (this.graze ?? 0) + dt * 2) : Math.max(0, (this.graze ?? 0) - dt * 3);
      if (this.scare > 0) { this.scare -= dt; const f = this.fear && !this.fear.gone ? this.fear : hero; this.turn(yawTo(this.x - f.x, this.z - f.z) + Math.sin(this.t) * 0.6, dt, 6); this.go(-Math.sin(this.yaw), -Math.cos(this.yaw), D.speed, dt); return; }
      if (D.fly) this.wantY = D.passive ? clamp((this.alt ?? this.y) - this.y, -1.6, 1.6) : Math.sin(this.t) * 0.4; this.roam(dt, D.big ? 0.8 : 0.3); return; }
    // notice the player
    if (!this.aggro && !this.pal) { const sight = (D.terror ? 30 : this.big ? 26 : 17) * G.wxSight * (G.diff.sight ?? 1) * Math.max(0.25, 1 - hero.fx('hide')) * (hero.crouch ? 0.5 : 1); this.seen = hero.dead || (G.creative && !G.opts.hostile) ? 0 : hd < sight && (hd < (hero.crouch ? 2.5 : 5) || (Math.abs(hy) < 12 && G.world.clear(this.center(), { x: hero.x, y: hero.y + (hero.crouch ? 1.1 : 1.5), z: hero.z }))) ? this.seen + dt * (hd < 7 ? 5 : D.terror ? 0.55 : 1.6) * (hero.crouch ? 0.5 : 1) : Math.max(0, this.seen - dt);
      if (this.seen > 0.7 && (!this.foe || hd < d3 + 2)) { this.aggro = true; this.foe = null; this.state = 'chase'; this.lost = 0; this.alert(); if (D.terror) { G.sfx('roar', this, 1.6, 0.6); G.shake(0.5); G.ui.banner(D.name, 'It has seen you', 'boss'); } else if (!this.big) G.sfx('growl', this, 0.5, 1.2 - this.s * 0.3); return; }
      if (!this.foe) { this.roam(dt, 0.3); this.wantY = D.fly ? Math.sin(this.t) * 0.4 : 0; return; } }
    if (this.foe) { if (d3 > 32) { this.foe = null; this.atk = null; this.clearMarks(); this.state = 'idle'; return; } } else if (D.terror) { this.lost = hd < 8 || G.world.clear(this.center(), { x: hero.x, y: hero.y + 1.5, z: hero.z }) ? 0 : (this.lost ?? 0) + dt; if (hero.dead || hd > 62 || this.lost > 7) { this.aggro = false; this.seen = -4; this.atk = null; this.clearMarks(); this.state = 'idle'; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.25); if (!hero.dead) G.ui.toast(`${D.name.split(',')[0]} has lost you`); return; } this.smash(); }
    if (P.dead || (d3 > 48 && !this.big)) { this.clearMarks(); this.aggro = false; this.seen = 0; this.atk = null; this.state = 'idle'; return; }
    if (this.atk) return this.attacking(dt, dx, dy, dz, dist);
    const face = yawTo(dx, dz); this.turn(face, dt, D.slow ? 1.15 : this.big ? 4 : 8);
    if (D.fly) { const g = this.keepY ?? (this.keepY = 1.6 + Math.random() * 1.6); this.wantY = D.hz ? clamp((P.y + g - this.y) * 1.6, -11, 11) : clamp(P.y + g - this.y, -2.4, 2.4); }
    // phases
    if (D.phases && this.phase <= D.phases.length && this.hp / this.maxHp < D.phases[this.phase - 1]) { this.phase++; this.begin({ p: 'roar', k: 'phase', t: [0.7, 0.6, 0.3], d: 0, reach: 0, r: [0, 99] }); G.sfx('roar', this, 1, 0.8); return; }
    // pick an attack
    if (this.cool <= 0 && (dy < this.h + 2.5 || D.fly) && dy > -4) {
      const see = d3 < 6 || G.world.clear(this.center(), { x: P.x, y: P.y + 1.2, z: P.z }), pool = D.atk.filter((a, i) => dist >= a.r[0] - 0.2 && dist <= a.r[1] + this.w * 0.5 && this.phase >= Math.min(a.ph, (D.phases?.length ?? 1) + 1) && !(D.elite && a.ph > 1 && this.hp > this.maxHp * 0.6) && !(this.cds[i] > 0) && (see || a.k === 'summon') && (!a.echo || G.log.bosses[a.echo] || G.creative) && !(this.o.ghost && (a.k === 'mirror' || a.k === 'summon' || a.k === 'pull')) && !(this.foe && a.k === 'summon'));
      if (pool.length && (this.foe || G.tokens() || this.big || dist > 5)) { let s = pool.reduce((q, a) => q + a.w, 0) * Math.random(); for (const a of pool) if ((s -= a.w) <= 0) { this.begin(a); return; } }
    }
    if (this.horde) G.bash(this, dt);
    // footwork
    let sp = D.speed * (0.92 + 0.12 * ai) * this.fury, fx = dx, fz = dz; const near = D.keep ?? (this.w * 0.5 + 1.5 * Math.max(1, this.s * 0.8));
    if (D.keep && dist < D.keep - 2) { fx = -dx; fz = -dz; sp *= 0.75; } else if (dist < near + 0.4) { if ((this.think -= dt) < 0) { this.think = 0.8 + Math.random() * 1.6; this.strafe = Math.random() < 0.5 ? 1 : -1; } fx = -dz * this.strafe + dx * 0.12 * Math.sign(dist - near); fz = dx * this.strafe + dz * 0.12 * Math.sign(dist - near); sp *= this.D.anim === 'human' || D.keep ? 0.34 : 0.15; this.guarding = D.guard && Math.sin(this.t * 1.3 + this.id) > 1 - D.guard * 2.2; }
    for (const m of G.mobs) if (m !== this && !m.dead) { const ax = this.x - m.x, az = this.z - m.z, d = Math.hypot(ax, az), n = (this.w + m.w) * 0.62; if (d < n && d > 0.01) { this.vx += (ax / d) * (n - d) * 9 * dt * 6; this.vz += (az / d) * (n - d) * 9 * dt * 6; } }
    this.go(fx, fz, sp, dt); if (!D.fly && P.y > this.y - 3 && this.cliff()) { this.vx *= 0.1; this.vz *= 0.1; }
  }
  smash() { // a Terror does not walk around trees
    if ((!this.hitX && !this.hitZ) || this.G.creative) return; const W = this.G.world, x = this.x - Math.sin(this.yaw) * this.w * 0.62, z = this.z - Math.cos(this.yaw) * this.w * 0.62; for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) for (let j = 0; j < this.h + 1; j++) { const X = Math.floor(x + i * 0.8), Y = Math.floor(this.y + j), Z = Math.floor(z + k * 0.8), b = W.block(X, Y, Z); if ((b.key.endsWith('_leaves') || b.key.endsWith('_log')) && !W.touched(X, Y, Z)) { if (b.key.endsWith('_log')) (this.felled ??= []).push([X, Y, Z]); W.set(X, Y, Z, 0); if (Math.random() < 0.3) this.G.parts.burst(X + 0.5, Y + 0.5, Z + 0.5, [0.4, 0.3, 0.16], 5, 3, 0.12); this.crash = 1; } } if (this.crash) { this.crash = 0; this.G.sfx('break', this, 1, 0.5); } if (this.felled?.length) { this.G.topple(this.felled); this.felled = null; }
  }
  folk(dt, dx, dz, dist) { // villagers keep to their house, and look up when you come near
    const h = this.o.home; this.think -= dt; if (dist < 6) { this.turn(yawTo(dx, dz), dt, 5); this.go(0, 0, 0, dt); this.near6 = true; return; }
    if (this.D.folk === 'titan') return this.go(0, 0, 0, dt);
    if (this.think <= 0) { this.think = 3 + Math.random() * 5; this.state = Math.random() < 0.45 ? 'walk' : 'idle'; const a = Math.random() * TAU; this.goal = h ? { x: h.x + Math.cos(a) * 1.6, z: h.z + Math.sin(a) * 1.6 } : { x: this.x, z: this.z }; }
    const gx = (this.goal?.x ?? this.x) - this.x, gz = (this.goal?.z ?? this.z) - this.z; if (this.state === 'walk' && Math.hypot(gx, gz) > 0.4) { this.turn(yawTo(gx, gz), dt, 4); this.go(gx, gz, 1.1, dt); } else this.go(0, 0, 0, dt);
  }
  blink(a) { // step through the dark, to the side of or behind the hero
    const G = this.G, P = this.target, c = FXC[this.D.fx] ?? this.D.col ?? [0.8, 0.6, 1], back = P.yaw + (Math.random() < 0.6 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.4, r = 1.6 + this.w * 0.7; G.puff(this.x, this.y + this.h * 0.5, this.z, c, 26);
    for (let i = 0; i < 10; i++) { const q = back + i * 0.63, x = P.x + Math.sin(q) * r, z = P.z + Math.cos(q) * r, y = this.D.fly ? P.y + 0.3 : G.floor(x, P.y + 1.5, z); if (Math.abs(y - P.y) > 3 || !G.fits(x, y, z, this.h, this.w)) continue; this.x = x; this.z = z; this.y = y + 0.02; this.vx = this.vy = this.vz = 0; break; }
    this.yaw = yawTo(P.x - this.x, P.z - this.z); this.fade = 0.7; G.puff(this.x, this.y + this.h * 0.5, this.z, c, 26); G.sfx('cast', this, 0.8, 1.4);
    if (a.then !== undefined) { this.atk = null; this.begin(this.D.atk[a.then]); }
  }
  breathe(a, k, dt, dist, face, dy) { // a cone that keeps burning while it lasts
    const G = this.G, D = this.D, c = FXC[a.fx] ?? D.col ?? [1, 0.6, 0.3], hy = this.y + this.h * (D.anim === 'human' ? 0.8 : 0.62), w = Math.acos(clamp(a.arc, -1, 1));
    this.turn(face, dt, this.big ? 0.95 : 0.7); this.go(0, 0, 0, dt); k.puff = (k.puff ?? 0) + dt * 95;
    while (k.puff > 1) { k.puff--; const q = this.yaw + (Math.random() - 0.5) * w * 1.7, v = a.reach * (1.1 + Math.random() * 0.5), e = clamp((this.target.y + 0.9 - hy) / Math.max(3, dist), -0.8, 0.5); G.parts.add(this.x - Math.sin(this.yaw) * this.w * 0.7, hy, this.z - Math.cos(this.yaw) * this.w * 0.7, -Math.sin(q) * v, e * v + (Math.random() - 0.5) * 1.6, -Math.cos(q) * v, 0.16 + Math.random() * 0.2, 0.75, [c[0], c[1] * (0.7 + Math.random() * 0.5), c[2]], 1, -0.4); }
    k.tick = (k.tick ?? 0.12) - dt; if (k.tick < 0) { k.tick = 0.2; G.sfx('cast', this, 0.35, 0.5); if (dist < a.reach && Math.cos(wrap(face - this.yaw)) > a.arc && dy < this.h + 3 && dy > -5 && G.world.clear(this.center(), { x: this.target.x, y: this.target.y + 1, z: this.target.z })) this.harm(this.target, D.dmg * a.d, { fx: a.fx, np: 1, kb: 2, soft: 1 }); }
  }
  begin(a) { const q = this.G.diff.ai; this.atk = { a, phase: 'wind', t: 0, len: a.t[0] / (a.np ? 1 : 0.9 + 0.1 * q) / (this.phase > 1 ? 1.08 : 1) / this.fury, hit: false }; const i = this.D.atk?.indexOf(a) ?? -1; if (i >= 0) this.cds[i] = a.cd; this.telegraph(a); if (a.echo) this.G.ui.toast(`It fights like ${MOBS[a.echo].name.split(',')[0]}`); if (this.big && a.k !== 'phase') this.G.sfx('grunt', this, 0.6, 0.7); }
  telegraph(a) {
    const G = this.G, P = this.target; let c = FXC[a.fx] ?? this.D.col ?? (this.D.fire ? [1, 0.4, 0.1] : [1, 0.25, 0.15]); this.marks = []; if (this.pal) c = [0.4, 1, 0.65];
    if (a.k === 'slam') { const f = this.w * 0.5 + (a.rad ?? 3) * 0.45; this.marks.push({ x: this.x - Math.sin(this.yaw) * f, y: this.y, z: this.z - Math.cos(this.yaw) * f, r: a.rad, follow: f }); }
    if (a.k === 'erupt') for (let i = 0; i < a.n; i++) { const r = i ? 1.5 + Math.random() * (a.rain ? 10 : 6) : 0, q = Math.random() * TAU, x = P.x + P.vx * 0.35 * (i === 0) + Math.cos(q) * r, z = P.z + P.vz * 0.35 * (i === 0) + Math.sin(q) * r; this.marks.push({ x, y: G.floor(x, P.y + 1.5, z), z, r: a.rad }); }
    if (a.k === 'pull' && a.rad) this.marks.push({ x: this.x, y: this.y, z: this.z, r: a.rad, follow: 0.01 });
    for (const m of this.marks) { m.ring = G.R.ring(m.x, m.y, m.z, m.r, c); G.rings.add(m.ring); }
  }
  clearMarks() { for (const m of this.marks ?? []) { m.ring.free(); this.G.rings.delete(m.ring); } this.marks = []; }
  attacking(dt, dx, dy, dz, dist) {
    const G = this.G, D = this.D, P = this.target, k = this.atk, a = k.a, first = k.t === 0; k.t += dt; const face = yawTo(dx, dz), u = k.t / k.len; this.wantY = 0;
    if (k.phase === 'wind') {
      if (u < 0.72) this.turn(face, dt, D.slow ? 1.3 : this.big ? 3.6 : 6.5); this.go(dx, dz, a.k === 'melee' && dist > a.reach * 0.7 ? D.speed * 0.5 : 0, dt);
      for (const m of this.marks) { if (m.follow && u < 0.72) { m.x = this.x - Math.sin(this.yaw) * m.follow; m.z = this.z - Math.cos(this.yaw) * m.follow; m.ring.place(m.x, this.y, m.z, m.r); } m.ring.t(clamp(u, 0, 1) * (a.k === 'pull' ? 0.4 : 1)); if (a.rain && u > 0.5) { const c = FXC[a.fx] ?? D.col ?? [1, 0.7, 0.4], q = (u - 0.5) * 2; for (let i = 0; i < 2; i++) G.parts.add(m.x + (Math.random() - 0.5) * 0.5 + (1 - q) * 3, m.y + (1 - q) * 17 + Math.random(), m.z + (Math.random() - 0.5) * 0.5, 0, 1, 0, 0.26, 0.3, c, 1, 0); } }
      if (a.k === 'leap' && u > 0.7 && !k.tgt) { k.tgt = { x: P.x + P.vx * 0.25, z: P.z + P.vz * 0.25 }; k.tgt.y = G.floor(k.tgt.x, P.y + 1.5, k.tgt.z); if (a.rad > 2) { const r = G.R.ring(k.tgt.x, k.tgt.y, k.tgt.z, a.rad, FXC[a.fx] ?? D.col ?? [1, 0.25, 0.15]); G.rings.add(r); this.marks.push({ ...k.tgt, r: a.rad, ring: r }); } }
      if (u >= 1) { k.phase = 'act'; k.t = 0; k.len = a.t[1]; this.strike(a, k, dx, dy, dz, dist, face); }
    } else if (k.phase === 'act') {
      const dmg = D.dmg * a.d;
      if (a.lunge) { this.vx = -Math.sin(this.yaw) * a.lunge; this.vz = -Math.cos(this.yaw) * a.lunge; } else if (a.k === 'breath') this.breathe(a, k, dt, dist, face, dy); else if (a.k === 'pull') this.tow(a, k, P, dt, dist, dx, dz); else if (a.k === 'spin') this.go(dx, dz, a.still ? 0 : D.speed * 1.1, dt); else if (a.k !== 'leap') this.go(0, 0, 0, dt);
      if ((a.k === 'melee' || a.k === 'charge' || a.k === 'spin') && !k.hit) { const reach = (a.k === 'charge' ? this.w * 0.5 + 0.9 : a.reach), ang = Math.cos(wrap(face - this.yaw)); if (dist < reach + 0.35 && (a.k === 'spin' || ang > a.arc) && dy < this.h + 0.6 && dy > -2.2) { k.hit = true; this.harm(P, dmg, { fx: D.fx, np: a.np, kb: this.big ? 9 : 5 }); } }
      if (a.k === 'spin' && k.hit && k.t - (k.last ?? 0) > 0.45) { k.hit = false; k.last = k.t; }
      if (a.k === 'leap') { const t = k.tgt ?? this, r = Math.max(0.05, k.len - k.t); this.vx = clamp((t.x - this.x) / r, -26, 26); this.vz = clamp((t.z - this.z) / r, -26, 26); if (k.t > k.len * 0.5) this.vy = Math.min(this.vy, -9); }
      if (k.t >= k.len) { if (a.k === 'leap') { this.vx = this.vz = 0; G.blast(this.x, this.y, this.z, a.rad, dmg, this, a); } if (a.k === 'pull' && a.rad) G.blast(this.x, this.y, this.z, a.rad, dmg, this, a); this.clearMarks(); k.phase = 'rec'; k.t = 0; k.len = a.t[2] / (0.85 + 0.15 * G.diff.ai) / this.fury; }
    } else { this.go(0, 0, 0, dt); if (a.chain !== undefined && u > 0.4 && dist < a.reach + 1.6 && Math.random() < 0.5 + 0.2 * G.diff.ai && !k.done && (this.combo ?? 0) < 4) { this.combo = (this.combo ?? 0) + 1; this.atk = null; this.begin(D.atk[a.chain]); return; } k.done = u > 0.4; if (u >= 1) { this.atk = null; this.combo = 0; this.cool = (this.big ? 0.35 : 0.9) * (0.6 + Math.random() * 0.8) / G.diff.ai; } }
  }
  tow(a, k, P, dt, dist, dx, dz) { // everything near is dragged in, unless it rolls
    const G = this.G, c = FXC[a.fx ?? this.D.fx] ?? this.D.col ?? [0.8, 0.6, 1]; this.go(0, 0, 0, dt); for (let i = 0; i < 4; i++) { const q = Math.random() * TAU, r = a.reach * (0.3 + Math.random() * 0.7), y = Math.random() * this.h; G.parts.add(this.x + Math.cos(q) * r, this.y + y, this.z + Math.sin(q) * r, -Math.cos(q) * r * 2.2, (this.h * 0.5 - y) * 2, -Math.sin(q) * r * 2.2, 0.11, 0.42, c, 1, 0); }
    for (const m of this.marks) { m.ring.place(this.x, this.y, this.z, m.r); m.ring.t(0.4 + 0.6 * clamp(k.t / k.len, 0, 1)); } if (dist < a.reach && dist > this.w * 0.5 + 0.8 && !(P.iframe > 0) && !P.flying && !G.creative) { const v = 6.4 + (1 - dist / a.reach) * 2.6; G.drag(P, (dx / dist) * -v, (dz / dist) * -v, dt); }
  }
  strike(a, k, dx, dy, dz, dist, face) {
    const G = this.G, D = this.D, P = this.target, dmg = D.dmg * a.d, top = this.y + this.h * 0.72; if (a.k === 'melee' || a.k === 'spin') G.sfx('swing', this, 0.7, this.big ? 0.55 : 0.9);
    if (a.k === 'slam') { const m = this.marks[0]; G.blast(m.x, this.y, m.z, a.rad, dmg, this, a); this.clearMarks(); }
    if (a.k === 'erupt') { for (const m of this.marks) G.blast(m.x, m.y, m.z, m.r, dmg, this, { ...a, small: 1 }); this.clearMarks(); }
    if (a.k === 'leap') { this.vy = Math.min(13, 6 + dist * 0.35); this.ground = false; this.y += 0.05; }
    if (a.k === 'shoot' || a.k === 'wave') { const pr = a.proj, n = a.n ?? 1, ox = this.x - Math.sin(this.yaw) * this.w * 0.8, oz = this.z - Math.cos(this.yaw) * this.w * 0.8, oy = a.k === 'wave' ? (D.fly ? G.floor(ox, this.y, oz) : this.y) + 0.9 : top, tx = P.x + P.vx * (dist / pr.sp) * 0.55, tz = P.z + P.vz * (dist / pr.sp) * 0.55, fl = Math.hypot(tx - ox, tz - oz) || 1, tt = fl / pr.sp, vy = a.k === 'wave' ? 0 : (P.y + 1 - oy) / tt + (pr.grav ?? 0) * tt * 0.5, base = yawTo(tx - ox, tz - oz);
      for (let i = 0; i < n; i++) { const q = base + (i - (n - 1) / 2) * (a.spread ?? 0); G.shots.push({ x: ox, y: oy, z: oz, vx: -Math.sin(q) * pr.sp, vy, vz: -Math.cos(q) * pr.sp, ...pr, dmg, owner: this, life: 5 }); } G.sfx(pr.arrow ? 'bow' : 'cast', this, 0.6); }
    if (a.k === 'mirror') { for (let i = 0; i < a.n; i++) { const q = (i / a.n) * TAU + Math.random(), x = P.x + Math.cos(q) * 7, z = P.z + Math.sin(q) * 7, y = D.fly ? this.y : G.floor(x, P.y + 1.5, z), m = G.spawn(this.key, x, y, z, { owner: this, ghost: 1 }); if (m) { m.aggro = true; m.state = 'chase'; m.phase = 2; m.cool = 0.6 + i * 0.7; G.puff(x, y + 1.4, z, D.col ?? [1, 0.6, 1], 26); } } G.sfx('gate', this, 0.8, 1.3); }
    if (a.k === 'pull') { G.sfx('gate', this, 0.8, 0.7); G.shake(0.3); } if (a.k === 'blink') return this.blink(a); if (a.k === 'breath') G.sfx('roar', this, 0.6, 1.5);
    if (a.k === 'summon') { for (let i = 0; i < a.n; i++) { const q = Math.random() * TAU, x = this.x + Math.cos(q) * 5, z = this.z + Math.sin(q) * 5; const m = G.spawn(a.mob, x, G.floor(x, this.y + 2, z), z, { owner: this }); if (m) { m.aggro = true; m.state = 'chase'; G.puff(m.x, m.y + 1, m.z, D.col ?? [1, 0.5, 0.3], 14); } } G.sfx('roar', this, 0.8, 1); }
    if (a.k === 'phase') { G.shake(0.6); G.blastFx(this.x, this.y, this.z, 7, D.col ?? [1, 0.4, 0.2]); if (dist < 6 && P === G.player) G.knock(dx, dz, 9); G.R.pFinal.uniforms.uFlash.value.set(...(D.col ?? [1, 1, 1])).multiplyScalar(0.18); }
  }
  hurt(dmg, poise, dir, o = {}) {
    if (this.D.part) return this.G.partHurt(this, dmg, poise, dir, o); if (this.D.huge && !o.part) return 0;
    if (this.dead || (this.D.folk && !this.pal)) return 0; const G = this.G, D = this.D; if (this.pal) o = { ...o, env: 1 }; if (o.by?.pal) this.byHero = (this.byHero ?? 0) + dmg; if (this.phaseGuard || (this.reb && this.state === 'reborn')) return 0; if (!o.by && !o.env) { this.byHero = (this.byHero ?? 0) + dmg; if (!o.dot || !G.fought) G.fought = { m: this, t: 8 }; else if (G.fought.m === this) G.fought.t = 8; }
    if (D.hz && G.dim === 6 && !o.env && (!o.by || o.by.pal)) dmg = G.hzHit(this, dmg, o); if (D.olymp && G.dim === 5 && !o.env && (!o.by || o.by.pal)) { dmg = G.olyHit(this, dmg, o); poise *= 1 + G.olyUp('atlas') * 0.16; } if (D.weak && !o.dot && !o.by) dmg = G.weakHit(this, dmg, o);
    if (!o.dot) { dmg *= 1 - (D.armor ?? 0); if (this.guarding && dir && !o.crit && !o.heavy) { dmg *= 0.25; poise *= 0.6; G.sfx('block', this, 0.7); G.sparks(this.x + (G.player.x - this.x) * 0.3, this.y + this.h * 0.6, this.z + (G.player.z - this.z) * 0.3, [1, 0.8, 0.5], 6); } }
    dmg = Math.max(o.dot ? 0 : 1, dmg); this.hp -= dmg; if (!o.dot) this.flash = 1; if (this.pal) G.parts.burst(this.x, this.y + this.h * 0.6, this.z, [0.55, 0.08, 0.07], 5, 2.4, 0.06); else if (!o.by || o.by.pal) G.number(o.part ?? this, dmg, o.by ? { ...o, pal: 1 } : o); else G.parts.burst(this.x, this.y + this.h * 0.6, this.z, [0.55, 0.08, 0.07], 5, 2.4, 0.06);
    if (o.by) { if (D.passive) { this.scare = 5; this.fear = o.by; for (const m of this.pack?.m ?? []) { m.scare = 5; m.fear = o.by; } } else if (!this.aggro && !this.foe) this.foe = o.by; if (this.hp <= 0) return this.die(o.by); } else if (o.env) { if (this.hp <= 0) return this.die(o.by); } else { this.foe = null; if (D.passive) { this.fear = null; for (const m of this.pack?.m ?? []) if (m !== this) { m.scare = 4; m.fear = null; } } else if (!this.aggro) this.alert();
    if (D.passive || D.neutral) { this.scare = D.passive ? 5 : 0; if (D.neutral) this.aggro = true; } else if (!this.aggro) { this.aggro = true; if (this.state !== 'stagger') this.state = 'chase'; }
    if (this.hp <= 0) return this.die(); }
    if (dir) { const k = (o.kb ?? 4) * (this.big ? 0.12 : 1) * (this.atk && !o.heavy ? 0.4 : 1); this.vx += dir.x * k; this.vz += dir.z * k; if (!this.big) this.vy = Math.max(this.vy, 2.2); }
    this.poise += poise; if (poise && this.poise > (D.poise ?? 8) && this.state !== 'stagger') this.stagger(this.big ? 2.4 : 1.1, true);
  }
  stagger(t, open) { this.poise = 0; this.state = 'stagger'; this.st = t; this.open = open; this.clearMarks(); this.atk = null; this.G.sfx('stagger', this, 0.8, this.big ? 0.7 : 1); }
  die(by) { const G = this.G, D = this.D; if (D.part) { this.gone = true; return; } if (this.pal) return G.palDown(this);
    if (D.reborn && !this.reb && !this.o.ghost) { this.reb = 1; this.hp = Math.round(this.maxHp * (D.boss ? 0.4 : 0.5)); this.clearMarks(); this.atk = null; this.poise = 0; this.fade = 1; G.blastFx(this.x, this.y, this.z, D.boss ? 9 : 3.5, FXC.fire); for (let i = 0; i < 60; i++) G.parts.add(this.x + (Math.random() - 0.5) * this.w * 2, this.y + Math.random() * 2, this.z + (Math.random() - 0.5) * this.w * 2, 0, 5 + Math.random() * 6, 0, 0.18, 1, [1, 0.55, 0.15], 1, -2); G.sfx('roar', this, 1, 1.2); G.shake(0.6); if (D.boss) G.ui.banner('She Rises From the Ash', D.name, 'boss'); this.state = 'chase'; this.cool = 1.2; return; }
    if (D.splits && !this.o.scale) for (let i = 0; i < 2; i++) { const q = Math.random() * TAU, x = this.x + Math.cos(q), z = this.z + Math.sin(q), m = G.spawn(this.key, x, G.floor(x, this.y + 1, z), z, { scale: 0.62, boost: 0.3 }); if (m) { m.aggro = this.aggro; m.foe = this.foe; m.state = 'chase'; m.vy = 6; m.vx = Math.cos(q) * 5; m.vz = Math.sin(q) * 5; m.pack = this.pack; if (this.src) m.owner = this; } }
    if (by && (this.byHero ?? 0) < this.maxHp * 0.25) this.taken = by; this.state = 'dead'; this.deadT = 0; this.atk = null; this.clearMarks(); G.onKill(this); }
  free() { this.clearMarks(); if (this.H) this.G.hugeBeams(this); this.held?.free(); this.rig.free(); }
}

export class Drop {
  constructor(G, key, n, x, y, z, o = {}) { this.G = G; this.key = key; this.n = n; this.lv = o.lv; this.mine = o.mine; /* thrown away by hand: stays until you have walked off */ this.x = x; this.y = y; this.z = z; const a = Math.random() * TAU; this.vx = o.vx ?? Math.cos(a) * 1.4; this.vz = o.vz ?? Math.sin(a) * 1.4; this.vy = o.vy ?? 3.4; this.w = 0.25; this.h = 0.25; this.age = 0; this.wait = o.wait ?? 0.5; this.rig = new Rig(G.R, getItemGeo(key)); this.flat = getItemGeo(key).flat; this.ph = Math.random() * 6; }
  update(dt) {
    const G = this.G, P = G.player; this.age += dt; const dx = P.x - this.x, dy = P.y + 0.8 - this.y, dz = P.z - this.z, d = Math.hypot(dx, dy, dz);
    if (this.mine && d > 3.4) this.mine = false; if (!this.mine && this.age > this.wait && d < 2.6 && !P.dead && G.inv.room(this.key, this.lv)) { this.vx = dx / d * 9; this.vy = dy / d * 9; this.vz = dz / d * 9; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; if (d < 0.7) { const left = G.inv.add(this.key, this.n, this.lv); G.sfx('pickup', null, 0.4, 0.9 + Math.random() * 0.4); G.ui.got(this.key, this.n - left); if (left) this.n = left; else this.gone = true; } }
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
    const P = this.R.iP.array, C = this.R.iC.array; let n = 0; const E = this.R.cam.position; /* nothing small may cover the view: what gets close to the eye shrinks */ const put = (x, y, z, s, c, g) => { if (n >= this.R.pMax) return; const q = (Math.hypot(x - E.x, y - E.y, z - E.z) - 0.45) * 0.17; if (q <= 0) return; if (s > q) s = q; const o = n * 4; P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = s; C[o] = Math.min(1, c[0]); C[o + 1] = Math.min(1, c[1]); C[o + 2] = Math.min(1, c[2]); C[o + 3] = g; n++; };
    let w = 0; for (const p of this.p) { p.life -= dt; if (p.life <= 0) continue; p.vy -= p.grav * dt; const ny = p.y + p.vy * dt; if (p.grav > 0 && world.block(Math.floor(p.x), Math.floor(ny), Math.floor(p.z)).opaque) { p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } else p.y = ny; p.x += p.vx * dt; p.z += p.vz * dt; put(p.x, p.y, p.z, p.size * Math.min(1, (p.life / p.max) * 2), p.col, p.glow); this.p[w++] = p; } this.p.length = w;
    for (const e of extra) { if (e.arrow) { const l = Math.hypot(e.vx, e.vy, e.vz) || 1; for (let i = 0; i < 7; i++) put(e.x - (e.vx / l) * i * 0.09, e.y - (e.vy / l) * i * 0.09, e.z - (e.vz / l) * i * 0.09, i === 0 ? 0.11 : 0.055, i > 4 ? [0.95, 0.93, 0.88] : i ? [0.45, 0.3, 0.18] : [0.8, 0.82, 0.86], 0); } else if (e.wave) { const l = Math.hypot(e.vx, e.vz) || 1; for (let i = -7; i <= 7; i++) put(e.x - (e.vz / l) * i * 0.2 - (e.vx / l) * Math.abs(i) * 0.09, e.y + Math.sin(i + e.life * 20) * 0.12, e.z + (e.vx / l) * i * 0.2 - (e.vz / l) * Math.abs(i) * 0.09, 0.3 - Math.abs(i) * 0.02, e.col, 1); } else { put(e.x, e.y, e.z, e.size, e.col, 1); put(e.x, e.y, e.z, e.size * 1.5, e.col, 0.7); } }
    this.R.pMesh.geometry.instanceCount = n; this.R.iP.needsUpdate = this.R.iC.needsUpdate = true;
  }
}
export const blockColor = (() => { const c = new Map(); return (b, tex) => { if (!c.has(b.id)) { const T = tex.get(b.texNames[2]); let r = 0, g = 0, l = 0, n = 0; for (let i = 0; i < 256; i++) if (T.c[i * 4 + 3] > 100) { r += T.c[i * 4]; g += T.c[i * 4 + 1]; l += T.c[i * 4 + 2]; n++; } c.set(b.id, [r / n / 255, g / n / 255, l / n / 255]); } return c.get(b.id); }; })();

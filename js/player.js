// The hero: movement, camera, combat, digging, building.
import { T } from './render.js';
import { BLOCKS, B, H, blockBox } from './blocks.js';
import { ITEMS, TIERS, CLASSES } from './items.js';
import { heroModel, getModel, getItemGeo, Rig } from './models.js';
import { animate } from './anim.js';
import { Drop, wrap, blockColor } from './entities.js';
import { texPx } from './textures.js';
import { clamp, lerp } from './noise.js';
const COMBO = ['sweepR', 'sweepL', 'overhead'], THRUST = ['thrust', 'thrust', 'sweepR'], M4 = new T.Matrix4(), M5 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler();

export class Player {
  constructor(G, d = {}) {
    this.G = G; Object.assign(this, { x: 0, y: 80, z: 0, vx: 0, vy: 0, vz: 0, w: 0.6, h: 1.8, yaw: 0, pitch: 0, bodyYaw: 0, stats: { vigor: 0, endurance: 0, might: 0, finesse: 0 }, echoes: 0, flaskMax: 3, sel: 0, spawn: null, buffs: {}, stain: null }, d);
    this.vx = this.vy = this.vz = 0; this.hp = d.hp ?? this.maxHp; this.st = this.maxSt; this.flask = d.flask ?? this.flaskMax; this.atk = null; this.roll = -1; this.iframe = 0; this.guard = 0; this.regen = 0; this.regenT = 0; this.air = 12; this.swing = 0; this.bob = 0; this.walk = 0; this.third = d.third ?? false; this.lock = null; this.charge = 0; this.stun = 0; this.combat = 0; this.camD = 0; this.t = 0; this.eat = 0;
    this.hero = new Rig(G.R, heroModel(G.inv.armor)); this.held = new Rig(G.R, getItemGeo('stick')); this.held.mesh.visible = false; this.hand = new Rig(G.R, handModel()); this.hand.apply();
    this.wearing = JSON.stringify(G.inv.armor);
    const gl = G.R.ctx; for (const r of [this.held, this.hand]) { r.mesh.renderOrder = 60; r.mesh.onBeforeRender = () => { if (this.fp) gl.depthRange(0, 0.03); }; r.mesh.onAfterRender = () => gl.depthRange(0, 1); }
  }
  get level() { const s = this.stats; return 1 + s.vigor + s.endurance + s.might + s.finesse; }
  get cost() { return Math.round(70 * Math.pow(1.09, this.level - 1) + this.level * 12); }
  get maxHp() { return 100 + this.stats.vigor * 9 + this.fx('hp'); }
  get maxSt() { return 100 + this.stats.endurance * 4; }
  fx(k) { let v = 0; for (const c of this.G.inv.charms) if (c) v += ITEMS[c].fx[k] ?? 0; return v; }
  get defence() { let d = 0; for (const s in this.G.inv.armor) { const k = this.G.inv.armor[s]; if (k) d += ITEMS[k].def; } return Math.min(0.8, d / 100); }
  get item() { return this.G.inv.slots[this.sel]; }
  get def() { return this.item ? ITEMS[this.item.k] : null; }
  get weapon() { const d = this.def; return d && d.cls ? d : { cls: 'dagger', dmg: 2.2, key: 'fist', name: 'Fist' }; }
  get cls() { return CLASSES[this.weapon.cls]; }
  get dead() { return this.hp <= 0; }
  power() { const w = this.weapon; return w.dmg * (1 + 0.09 * (this.item?.lv ?? 0)) * (1 + this.stats.might * 0.035 + this.fx('dmg') + (this.buffs.might > 0 ? 0.15 : 0)); }
  eye() { return { x: this.x, y: this.y + 1.62 - (this.stepped ?? 0) - (this.roll >= 0 && this.fp ? 0.7 * Math.sin(this.roll * Math.PI) : 0), z: this.z }; }
  dir() { const c = Math.cos(this.pitch); return { x: -Math.sin(this.yaw) * c, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * c }; }
  spend(n) { if (this.st <= 0) return false; this.st -= n * this.G.diff.stam; this.stWait = 0.7; return true; }

  update(dt, I) {
    const G = this.G, W = G.world; this.t += dt; this.combat = Math.max(0, this.combat - dt); this.iframe -= dt; this.stun -= dt; this.stepped = Math.max(0, (this.stepped ?? 0) - dt * 5);
    for (const k in this.buffs) if (this.buffs[k] > 0) this.buffs[k] -= dt;
    if (this.dead) this.regenT = 0; else if (this.regenT > 0) { this.regenT -= dt; this.hp = Math.min(this.maxHp, this.hp + this.regen * dt); } else if (this.combat <= 0 && G.diff.heal) this.hp = Math.min(this.maxHp, this.hp + G.diff.heal * dt);
    this.stWait = (this.stWait ?? 0) - dt; if (this.stWait <= 0) this.st = Math.min(this.maxSt, this.st + (this.guard > 0 ? 14 : 44) * (1 + this.fx('stam') + (this.buffs.stamina > 0 ? 0.35 : 0)) * dt);
    if (this.dead) { this.vx *= 0.9; this.vz *= 0.9; this.vy -= 24 * dt; W.move(this, dt); this.pose(dt); return; }
    // look
    this.yaw = wrap(this.yaw - I.lookX); this.pitch = clamp(this.pitch - I.lookY, -1.54, 1.54); I.lookX = I.lookY = 0;
    if (this.lock) { const m = this.lock; if (m.dead || m.gone || Math.hypot(m.x - this.x, m.z - this.z) > 34) { this.lock = null; this.findLock(true); } else { const dx = m.x - this.x, dz = m.z - this.z, d = Math.hypot(dx, dz), a = Math.atan2(-dx, -dz), p = Math.atan2(m.y + m.h * 0.55 - this.y - 1.5, d) * 0.8 - (this.third ? 0.12 : 0), k = Math.min(1, dt * 10); this.yaw = wrap(this.yaw + wrap(a - this.yaw) * k); this.pitch = lerp(this.pitch, clamp(p, -0.9, 0.7), k); } }
    // movement
    const feet = W.block(Math.floor(this.x), Math.floor(this.y + 0.3), Math.floor(this.z)), body = W.block(Math.floor(this.x), Math.floor(this.y + 0.95), Math.floor(this.z)), head = W.block(Math.floor(this.x), Math.floor(this.eye().y), Math.floor(this.z)), swim = feet.liquid && body.liquid;
    let mx = I.mx, mz = I.mz, ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; ml = 1; }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), wx = mx * c + mz * s, wz = -mx * s + mz * c, busy = this.atk && this.atk.phase !== 'rec';
    this.sprint = (I.sprint || ml > 0.97) && ml > 0.6 && !this.atk && !(this.guard > 0) && this.st > 1 && (I.sprint || I.touch);
    let sp = 4.3 * (1 + this.fx('speed')); if (this.sprint) { sp *= 1.5; if (this.combat > 0) { this.st -= 9 * dt * G.diff.stam; this.stWait = 0.3; } } if (this.guard > 0 || this.eat > 0 || this.drawing) sp *= 0.45; if (this.atk) sp *= busy ? 0.3 : 0.55; if (this.charging) sp *= 0.5; if (feet.liquid) sp *= feet.key === 'lava' ? 0.35 : 0.65; if (feet.key === 'web') sp *= 0.3; if (this.stun > 0) sp = 0; if (this.slow > 0) { this.slow -= dt; sp *= 0.7; }
    if (this.roll >= 0) { this.roll += dt / this.rollLen; const v = (this.rollBack ? 7 : 9.4) * (1 - this.roll * 0.62); this.vx = this.rx * v; this.vz = this.rz * v; if (this.roll >= 1) this.roll = -1; }
    else { const k = Math.min(1, dt * (this.ground ? 13 : 4)); this.vx = lerp(this.vx, wx * sp, k); this.vz = lerp(this.vz, wz * sp, k); }
    if (swim || (feet.liquid && I.jump)) { this.vy = lerp(this.vy, I.jump ? 3.4 : -1.1, dt * 5); this.fall = 0; if (I.jump && (this.hitX || this.hitZ)) this.vy = 6; } else { this.vy = Math.max(-52, this.vy - 25 * dt); if (I.jump && this.ground && this.stun <= 0 && this.roll < 0 && this.jumpT <= 0) { this.vy = 8.3; this.jumpT = 0.25; G.sfx('jump', null, 0.25); } }
    this.jumpT = (this.jumpT ?? 0) - dt;
    if (G.opts.autojump && this.ground && (this.hitX || this.hitZ) && ml > 0.3 && !I.jump && this.roll < 0 && !feet.liquid) { const X = this.x + wx * 0.7, Z = this.z + wz * 0.7; if (!W.hits(X - 0.29, this.y + 1.02, Z - 0.29, X + 0.29, this.y + 2.75, Z + 0.29) && !W.hits(this.x - 0.29, this.y + 1.8, this.z - 0.29, this.x + 0.29, this.y + 2.8, this.z + 0.29)) this.vy = 8.0; }
    const vy0 = this.vy; if (W.ready(Math.floor(this.x), Math.floor(this.z))) W.move(this, dt, 0.6); else this.vy = 0;
    if (this.ground && vy0 < -14.5 && !feet.liquid) { const d = (-vy0 - 13.5) * 6.2 * (this.fx('fall') ? 0.5 : 1); G.hurtRaw(d, 'fall'); G.sfx('land', null, 0.8); }
    const gs = Math.hypot(this.vx, this.vz); if (this.ground) { this.walk += gs * dt * 3.1; this.stepD = (this.stepD ?? 0) + gs * dt; if (this.stepD > 2.1) { this.stepD = 0; const b = W.block(Math.floor(this.x), Math.floor(this.y - 0.1), Math.floor(this.z)); if (b.id) G.sfx('step_' + b.snd, null, 0.16, 0.9 + Math.random() * 0.2); } }
    // hazards
    if (feet.key === 'lava' || body.key === 'lava') { G.hurtRaw(26 * dt * (1 - this.fx('fire')), 'lava', true); this.burn = 1; } if (feet.key === 'cactus' || W.block(Math.floor(this.x + this.vx * 0.02 + 0.32 * Math.sign(wx)), Math.floor(this.y + 0.5), Math.floor(this.z + 0.32 * Math.sign(wz))).key === 'cactus') G.hurtRaw(6 * dt, 'cactus', true);
    if (head.key === 'water') { this.air -= dt; if (this.air < 0) G.hurtRaw(12 * dt, 'drown', true); } else this.air = Math.min(12, this.air + dt * 6); G.under = head.key === 'lava' ? 2 : head.key === 'water' ? 1 : 0;
    if (feet.key === 'gate' || body.key === 'gate') G.inGate(dt); else G.gateT = 0;
    if (this.y < -20) G.hurtRaw(999, 'fall');
    // actions
    if (I.take('dodge')) this.dodge(wx, wz, ml); if (I.take('lock')) this.lock ? (this.lock = null) : this.findLock(); if (I.take('flask')) this.drink(); if (I.take('view')) { this.third = !this.third; G.ui.toast(this.third ? 'Third-person view' : 'First-person view'); }
    if (I.guard && !this.atk && this.roll < 0 && this.stun <= 0 && this.eat <= 0) { this.guard = this.guard > 0 ? this.guard + dt : dt; } else this.guard = 0;
    this.target = this.findTarget(); if (this.eat > 0) this.eating(dt); this.attack(dt, I); this.dig(dt, I); if (I.take('use')) this.use();
    this.pose(dt);
  }
  findTarget() { const e = this.eye(), d = this.dir(); return this.G.world.ray(e, d, 5.2); }
  foeAhead(r, cos = 0.35) { let best = null, bd = 1e9; const G = this.G; for (const m of G.mobs) { if (m.dead) continue; const dx = m.x - this.x, dz = m.z - this.z, d = Math.hypot(dx, dz), e = Math.max(0, d - m.w / 2); if (e > r || m.y > this.y + 3.2 || m.y + m.h < this.y - 1.2) continue; const a = Math.cos(wrap(Math.atan2(-dx, -dz) - this.yaw)); if (a < cos && d > m.w * 0.6 + 0.3) continue; if (e < bd) { bd = e; best = m; } } return best; }
  findLock(auto) { const G = this.G; let b = null, bs = 1e9; for (const m of G.mobs) { if (m.dead || m.D.passive || (auto && !m.aggro)) continue; const dx = m.x - this.x, dz = m.z - this.z, d = Math.hypot(dx, dz); if (d > (auto ? 12 : 24)) continue; const a = Math.abs(wrap(Math.atan2(-dx, -dz) - this.yaw)); if (a > 1.2 && !auto) continue; const s = d + a * 9 - (m.big ? 8 : 0); if (s < bs && G.world.clear(this.eye(), m.center())) { bs = s; b = m; } } this.lock = b; if (!auto && !b) G.ui.toast('No enemy in view to lock on to'); else if (b) G.sfx('ui', null, 0.3, 1.4); }
  dodge(wx, wz, ml) {
    if (this.roll >= 0 || this.stun > 0 || (this.atk && this.atk.phase === 'act') || !this.spend(20)) return; this.eat = 0; this.atk = null; this.charging = false; this.charge = 0; this.drawing = 0; const back = ml < 0.15, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.rollBack = back; this.rx = back ? s : wx / ml; this.rz = back ? c : wz / ml; this.roll = 0; this.rollLen = back ? 0.36 : 0.52; this.iframe = this.G.diff.iframe * (back ? 0.7 : 1); if (!back) this.bodyYaw = Math.atan2(-this.rx, -this.rz); this.G.sfx('roll', null, 0.5);
  }
  drink() { if (this.flask <= 0) return this.G.ui.toast('Your flask is empty. Rest at a waystone.'); if (this.eat > 0 || this.roll >= 0 || this.stun > 0 || this.hp >= this.maxHp) return; this.atk = null; this.eat = this.eatLen = 0.85; this.eatWhat = 'flask'; this.G.sfx('drink', null, 0.6); }
  eating(dt) { const G = this.G; this.eat -= dt; if (this.eat > 0) { if (this.eatWhat !== 'flask' && Math.random() < dt * 9) G.sfx('eat', null, 0.3, 0.9 + Math.random() * 0.3); return; } if (this.eatWhat === 'flask') { this.flask--; this.hp = Math.min(this.maxHp, this.hp + 38 + this.maxHp * 0.22); G.sfx('heal', null, 0.6); G.parts.burst(this.x, this.y + 1, this.z, [0.6, 1, 0.8], 14, 1.6, 0.06, 1, -2, 0.9); } else { const d = ITEMS[this.eatWhat]; if (!G.inv.take(this.eatWhat, 1)) return; this.regen = d.heal / d.time; this.regenT = d.time; if (d.buff) { this.buffs[d.buff] = 120; G.ui.toast(d.buff === 'might' ? 'Might: +15% damage for 2 minutes' : 'Vigour: faster stamina for 2 minutes'); } } }

  attack(dt, I) {
    const G = this.G, C = this.cls, a = this.atk; if (this.stun > 0 || this.roll >= 0 || this.eat > 0) { this.charging = false; this.charge = 0; I.pressed.delete('attack'); return; }
    if (this.def?.kind === 'bow') { if (I.attack) { if (!this.drawing) { if (!G.inv.count('arrow')) { if (I.take('attack')) G.ui.toast('You have no arrows'); return; } G.sfx('draw', null, 0.4); } this.drawing = Math.min(1, (this.drawing ?? 0) + dt / 0.9); } else if (this.drawing) { if (this.drawing > 0.25 && G.inv.take('arrow', 1)) { const p = this.drawing, d = this.lock ? this.aimAt(this.lock, 34 * p + 8) : this.dir(), e = this.eye(), v = 14 + 30 * p; G.shots.push({ x: e.x + d.x * 0.5, y: e.y - 0.12 + d.y * 0.5, z: e.z + d.z * 0.5, vx: d.x * v, vy: d.y * v + 0.6, vz: d.z * v, grav: 9, arrow: 1, col: [0.9, 0.85, 0.7], sp: v, size: 0.1, life: 5, owner: this, dmg: this.def.dmg * (1 + 0.09 * (this.item.lv ?? 0)) * (0.35 + 0.65 * p) * (1 + this.stats.finesse * 0.035), crit: p >= 1 }); G.sfx('bow', null, 0.6); } this.drawing = 0; } I.pressed.delete('attack'); return; } this.drawing = 0;
    if (a) { a.t += dt; const u = a.t / a.len; if (a.phase === 'wind' && u >= 1) { a.phase = 'act'; a.t = 0; a.len = C.act; this.strike(a, C); } else if (a.phase === 'act' && u >= 1) { a.phase = 'rec'; a.t = 0; a.len = C.rec * (a.heavy ? 1.5 : 1); } else if (a.phase === 'rec') { if (I.pressed.has('attack')) this.queue = true; if (u > 0.55 && this.queue && a.i < 2 && !a.heavy) { this.queue = false; I.pressed.delete('attack'); this.start(false, a.i + 1); } else if (u >= 1) { this.atk = null; this.lastI = a.i; } } return; }
    const foe = this.lock || this.foeAhead(this.combat > 0 ? 9 : 4.6, 0.45), mine = this.target && !foe && !this.lock;
    if (this.mining || (mine && I.attack)) { this.mining = I.attack && !!this.target; I.pressed.delete('attack'); this.charging = false; return; }
    if (I.take('attack')) { this.charging = true; this.charge = 0; }
    if (this.charging) { this.charge += dt; if (!I.attack) { this.charging = false; this.start(this.charge > 0.6, 0); } else if (this.charge > 0.95) { this.charging = false; this.start(true, 0); } }
  }
  aimAt(m, v) { const e = this.eye(), c = m.center(), d = Math.hypot(c.x - e.x, c.z - e.z), t = d / v; const x = c.x + m.vx * t * 0.7 - e.x, z = c.z + m.vz * t * 0.7 - e.z, y = c.y - e.y + 4.5 * t * t, l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; }
  start(heavy, i) { const C = this.cls; if (!this.spend(C.st * (heavy ? 1.7 : 1))) return this.G.ui.pulse('st'); this.atk = { heavy, i, phase: 'wind', t: 0, len: C.wind * (heavy ? 0.7 : i ? 0.85 : 1), pose: heavy ? (this.weapon.cls === 'spear' || this.weapon.cls === 'dagger' ? 'thrust' : 'slam') : (this.weapon.cls === 'spear' ? THRUST : COMBO)[i] }; this.bodyYaw = this.yaw; }
  strike(a, C) {
    const G = this.G; G.sfx('swing', null, 0.5, (a.heavy ? 0.65 : 1) * (1.25 - C.wind * 1.4)); if (this.ground && this.lock) { this.vx -= Math.sin(this.yaw) * (a.heavy ? 5 : 3); this.vz -= Math.cos(this.yaw) * (a.heavy ? 5 : 3); }
    let n = 0; const reach = C.reach + (a.heavy ? 0.5 : 0), pw = this.power(), W = this.weapon;
    for (const m of G.mobs) { if (m.dead) continue; const dx = m.x - this.x, dz = m.z - this.z, d = Math.hypot(dx, dz), e = Math.max(0, d - m.w / 2); if (e > reach || m.y > this.y + 3.4 || m.y + m.h < this.y - 1.4) continue; const dot = Math.cos(wrap(Math.atan2(-dx, -dz) - this.yaw)); if (dot < C.arc - (a.heavy ? 0.1 : 0) && d > m.w * 0.55 + 0.35) continue; if (!G.world.clear(this.eye(), m.center())) continue;
      const open = m.state === 'stagger' && m.open, fin = this.stats.finesse; let dmg = pw * C.mul * (a.heavy ? 1.75 : [1, 1.05, 1.3][a.i]), crit = false; if (open) { dmg *= C.crit * (1 + this.fx('crit') + fin * 0.02); m.open = false; m.st = Math.min(m.st, m.big ? 1.1 : 0.5); crit = true; } else if (Math.random() < 0.04 + fin * 0.006) { dmg *= 1.6; crit = true; }
      if (m.D.undead && (W.mat === 'moonsilver' || W.perk === 'undead')) dmg *= 1.25; dmg *= 0.94 + Math.random() * 0.12; const l = d || 1, dir = { x: dx / l, z: dz / l };
      m.hurt(dmg, C.poise * (a.heavy ? 2.1 : 1) * (W.mat === 'giantsteel' ? 1.35 : 1), dir, { crit, heavy: a.heavy, kb: 3 + C.poise * 0.13 }); if (!m.dead) { if (W.mat === 'emberite' || W.perk === 'fire') { m.fx.fire = 3; m.fx.fd = pw * 0.16; } if (W.perk === 'venom') { m.fx.venom = 5; m.fx.vd = pw * 0.2; } if (W.perk === 'frost') m.fx.frost = 2.5; } if (W.perk === 'leech') this.hp = Math.min(this.maxHp, this.hp + 2 + dmg * 0.04);
      const hy = clamp(this.y + 1.3, m.y + 0.3, m.y + m.h * 0.9), c = m.D.col ?? (m.D.undead ? [0.75, 0.8, 0.7] : m.D.fire ? [1, 0.5, 0.15] : [0.65, 0.08, 0.08]); G.parts.burst(m.x - dir.x * m.w * 0.4, hy, m.z - dir.z * m.w * 0.4, c, crit ? 22 : 9, crit ? 5 : 3.2, 0.07, m.D.fire || m.D.col ? 1 : 0); G.sfx(crit ? 'crit' : 'hit', null, 0.7, 0.9 + Math.random() * 0.2); n++; if (crit || a.heavy) { G.stop = crit && open ? 0.13 : 0.06; G.shake(crit ? 0.35 : 0.2); } else G.stop = Math.max(G.stop, 0.03); this.combat = 8; }
    if (a.heavy) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); if (W.perk === 'undead') { G.shots.push({ x: this.x - s, y: this.y + 0.9, z: this.z - c, vx: -s * 17, vy: 0, vz: -c * 17, col: [0.5, 0.95, 1], sp: 17, size: 0.8, wave: 1, life: 1.2, owner: this, dmg: pw * 1.1, pierce: new Set() }); G.sfx('cast', null, 0.6); } if (W.perk === 'fire') G.playerBlast(this.x - s * 2.6, this.y, this.z - c * 2.6, 3.4, pw * 1.3, [1, 0.45, 0.1]); }
    if (!n && a.heavy && (this.weapon.cls === 'hammer' || this.weapon.cls === 'greatsword')) { G.shake(0.12); }
  }
  dig(dt, I) {
    const G = this.G, t = this.target, cr = G.R.crack, u = G.R.crackU; if (!t || this.dead) { cr.visible = false; this.prog = 0; return; }
    const b = BLOCKS[t.id], bx = blockBox(b); cr.visible = !b.liquid; u.uPos.value.set(t.x, t.y, t.z); u.uMin.value.set(bx[0], bx[1], bx[2]); u.uMax.value.set(bx[3], bx[4], bx[5]);
    const k = t.x + ',' + t.y + ',' + t.z; if (!this.mining || this.atk) { this.prog = Math.max(0, (this.prog ?? 0) - dt * 2); u.uProg.value = this.prog; this.digK = k; return; } if (this.digK !== k) { this.digK = k; this.prog = 0; }
    this.swing = (this.swing + dt * 2.9) % 1; this.digSnd = (this.digSnd ?? 0) - dt; const d = this.def, match = d?.kind === 'tool' && d.tool === b.tool, tier = match ? d.tier : 0, ok = tier >= b.tier; if (!isFinite(b.hard)) { if (this.digSnd < 0) { this.digSnd = 0.4; G.sfx('block', null, 0.3); } u.uProg.value = 0; return; }
    const sec = (b.hard / (match ? d.speed * (1 + 0.1 * (this.item.lv ?? 0)) : 1)) * (ok ? 1 : 3) * (this.ground || this.vy > -1 ? 1 : 2) * 0.95; this.prog += dt / Math.max(0.05, sec); u.uProg.value = this.prog;
    if (this.digSnd < 0) { this.digSnd = 0.24; G.sfx('dig_' + b.snd, null, 0.35, 0.9 + Math.random() * 0.2); G.parts.burst(t.x + 0.5 + t.nx * 0.55, t.y + 0.5 + t.ny * 0.55, t.z + 0.5 + t.nz * 0.55, blockColor(b, texPx), 4, 1.6, 0.07); }
    if (this.prog >= 1) { this.prog = 0; G.breakBlock(t.x, t.y, t.z, ok); }
  }
  use() {
    const G = this.G, t = this.target, W = G.world, it = this.item, d = this.def; if (this.stun > 0 || this.roll >= 0 || this.dead) return;
    if (t) { const b = BLOCKS[t.id]; if (b.use && G.interact(b, t)) return; if (b.key === 'gate_frame' && G.openGate(t)) return; if (b.key === 'berry_bush') { G.world.set(t.x, t.y, t.z, B.fern); G.give('berries', 2 + (Math.random() * 2 | 0), t.x + 0.5, t.y + 0.5, t.z + 0.5); return G.sfx('dig_grass', null, 0.4); } if (b.key === 'wheat2') return G.breakBlock(t.x, t.y, t.z, true); }
    if (!it) return; if (d.kind === 'food') { if (this.eat <= 0) { this.eat = this.eatLen = 0.9; this.eatWhat = it.k; } return; }
    if (d.kind === 'tool' && d.tool === 'shovel' && t && t.ny === 1 && ['dirt', 'grass', 'amber_grass', 'mire_grass', 'glim_grass'].includes(BLOCKS[t.id].key)) { W.set(t.x, t.y, t.z, B.farm_soil); return G.sfx('dig_grass', null, 0.5); }
    if (d.kind === 'seed' && t && BLOCKS[t.id].key === 'farm_soil' && W.get(t.x, t.y + 1, t.z) === 0) { W.set(t.x, t.y + 1, t.z, B.wheat0); G.crops[G.dim][`${t.x},${t.y + 1},${t.z}`] = G.clock; G.inv.use(this.sel); return G.sfx('place', null, 0.4); }
    if (d.kind === 'armor' || d.kind === 'charm') return G.equip(this.sel); if (d.kind === 'use') return G.useItem(this.sel); if (d.kind === 'quest') { if (t && BLOCKS[t.id].key === 'altar') return; return G.ui.toast(d.desc); }
    if (d.kind === 'block' && t) { const r = BLOCKS[t.id].repl; const x = t.x + (r ? 0 : t.nx), y = t.y + (r ? 0 : t.ny), z = t.z + (r ? 0 : t.nz), nb = BLOCKS[d.block], old = W.block(x, y, z); if (!old.repl || y < 1 || y >= H - 1) return; const q = blockBox(nb); if (nb.solid) { const hit = (e) => e.x + e.w / 2 > x + q[0] && e.x - e.w / 2 < x + q[3] && e.y + e.h > y + q[1] + 0.01 && e.y < y + q[4] - 0.01 && e.z + e.w / 2 > z + q[2] && e.z - e.w / 2 < z + q[5]; if (hit(this) || G.mobs.some((m) => !m.dead && hit(m))) return; } if (nb.shape === 'cross' && !W.block(x, y - 1, z).solid) return; if (W.set(x, y, z, nb.id)) { G.inv.use(this.sel); this.swing = 0.35; this.swingT = 0.2; G.sfx('place', null, 0.5, nb.snd === 'wood' ? 0.8 : 1); G.log.stat.placed = (G.log.stat.placed ?? 0) + 1; } }
  }
  pose(dt) {
    const G = this.G, R = G.R, cam = R.cam, e = this.eye(), sp = Math.hypot(this.vx, this.vz); if (this.wearing !== JSON.stringify(G.inv.armor)) { this.wearing = JSON.stringify(G.inv.armor); this.hero.setModel(heroModel(G.inv.armor)); }
    const want = this.third || (this.lock && G.opts.lockcam) || this.dead; this.camD = lerp(this.camD, want ? (this.lock?.D.boss ? 5.6 : this.lock ? 4.8 : 4.2) : 0, Math.min(1, dt * 9)); this.fp = this.camD < 0.6; const d = this.dir();
    this.bob = lerp(this.bob, this.ground && this.roll < 0 ? clamp(sp / 6, 0, 1) : 0, Math.min(1, dt * 8)); const sk = G.shakeAmt * 0.12, bx = Math.sin(this.walk * 0.5 * 2) * 0.03 * this.bob * (G.opts.bob ? 1 : 0), by = Math.abs(Math.cos(this.walk)) * 0.045 * this.bob * (G.opts.bob ? 1 : 0);
    let cx = e.x, cy = e.y, cz = e.z; if (!this.fp) { const so = this.lock ? 1.9 : 0.6, rx = Math.cos(this.yaw) * so, rz = -Math.sin(this.yaw) * so, b = { x: -d.x + (rx * 0.9) / this.camD, y: -d.y + (this.lock ? 1.1 : 0.32) / this.camD, z: -d.z + (rz * 0.9) / this.camD }, l = Math.hypot(b.x, b.y, b.z), n = { x: b.x / l, y: b.y / l, z: b.z / l }; let D = this.camD * l; for (const [i, j] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22]]) { const h = G.world.ray({ x: e.x + rx * i, y: e.y + j, z: e.z + rz * i }, n, D + 0.3); if (h && BLOCKS[h.id].solid) D = Math.min(D, Math.max(0.35, h.d - 0.25)); } cx += n.x * D; cy += n.y * D; cz += n.z * D; }
    cam.position.set(cx + (this.fp ? bx * Math.cos(this.yaw) : 0) + (Math.random() - 0.5) * sk, cy + (this.fp ? by : 0) + (Math.random() - 0.5) * sk, cz - (this.fp ? bx * Math.sin(this.yaw) : 0) + (Math.random() - 0.5) * sk); this.lk = lerp(this.lk ?? 0, this.lock && !this.fp ? 1 : 0, Math.min(1, dt * 7)); let cy2 = this.yaw, cp = this.pitch; if (this.lk > 0.01) { if (this.lock) { const m = this.lock, dx = m.x - cam.position.x, dz = m.z - cam.position.z, D = Math.hypot(dx, dz); this.lkY = wrap(Math.atan2(-dx, -dz) - this.yaw) * 0.72; this.lkP = clamp(Math.atan2(m.y + m.h * 0.5 - cam.position.y, D) - this.pitch, -0.6, 0.6) * 0.6; } cy2 += this.lkY * this.lk; cp += this.lkP * this.lk; }
    cam.rotation.set(cp, cy2, this.dead ? 0 : this.fp && this.roll >= 0 ? Math.sin(this.roll * Math.PI) * 0.12 : 0);
    const fov = G.opts.fov * (this.sprint ? 1.07 : 1) * (this.drawing ? 1 - this.drawing * 0.12 : 1); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = lerp(cam.fov, fov, Math.min(1, dt * 8)); cam.updateProjectionMatrix(); }
    // body
    const mv = sp > 0.6 && this.roll < 0; if (this.lock || this.atk || this.guard > 0 || this.drawing || this.mining || this.fp) this.bodyYaw = wrap(this.bodyYaw + wrap(this.yaw - this.bodyYaw) * Math.min(1, dt * 14)); else if (mv) this.bodyYaw = wrap(this.bodyYaw + wrap(Math.atan2(-this.vx, -this.vz) - this.bodyYaw) * Math.min(1, dt * 11));
    const a = this.atk, h = this.hero; let atk = a ? { pose: a.pose, phase: a.phase, t: clamp(a.t / a.len, 0, 1) } : null; if (!atk && this.charging && this.charge > 0.15) atk = { pose: 'overhead', phase: 'wind', t: Math.min(1, this.charge * 1.6) }; if (!atk && this.mining) atk = { pose: 'overhead', phase: this.swing < 0.6 ? 'wind' : 'act', t: this.swing < 0.6 ? this.swing / 0.6 : (this.swing - 0.6) / 0.4 }; if (!atk && this.drawing) atk = { pose: 'shoot', phase: 'wind', t: this.drawing };
    if (this.eat > 0) atk = { pose: 'cast', phase: 'wind', t: 0.8 };
    this.sp2 = lerp(this.sp2 ?? 0, clamp(sp / 5.4, 0, 1.1), Math.min(1, dt * 10)); animate(h, 'human', { t: this.t, walk: this.walk, sp: Math.min(1, this.sp2), air: !this.ground, look: [wrap(this.yaw - this.bodyYaw), this.pitch * 0.7], guard: this.guard > 0, stagger: this.stun > 0 ? this.stun * 2 : 0, roll: this.roll, atk });
    h.place(this.x, this.y - (this.stepped ?? 0) * 0.8, this.z, this.bodyYaw, 0.95, this.dead ? Math.min(1.5, (this.deadT = (this.deadT ?? 0) + dt) * 3) : 0); if (!this.dead) this.deadT = 0; h.mesh.visible = !this.fp; h.mesh.userData.shadowOnly = true; const lt = h.u.uLt.value; G.world.light(this.x, this.y + 1.2, this.z, lt); h.u.uTint.value.set(1, 0.3, 0.2, Math.max(0, G.hurtAmt) * 0.4); if (this.iframe > 0 && this.roll >= 0) h.u.uRim.value = 1.4; else h.u.uRim.value = 0.4;
    // held item
    const it = this.item, key = it?.k ?? null; if (key !== this.heldKey) { this.heldKey = key; if (key) this.held.setModel(getItemGeo(key)); this.equipT = 0; } this.equipT = Math.min(1, (this.equipT ?? 1) + dt * 5); this.held.u.uLt.value.copy(lt); this.hand.u.uLt.value.copy(lt); const light = key && ITEMS[key].kind === 'block' ? BLOCKS[ITEMS[key].block].light : null; R.U.uHeld.value = lerp(R.U.uHeld.value, light ? Math.max(...light) / 15 : 0, Math.min(1, dt * 6)); if (light && light[0] > 9) { for (const r of [this.held, this.hand, h]) { r.u.uLt.value.x = Math.max(r.u.uLt.value.x, 0.6); r.u.uLt.value.y = Math.max(r.u.uLt.value.y, 0.45); } }
    this.held.mesh.visible = !!key && !this.dead && this.eatWhat !== undefined | true; this.hand.mesh.visible = this.fp && !key && !this.dead; const bl = key && !getItemGeo(key).flat; if (this.swingT > 0) { this.swingT -= dt; }
    if (this.fp) {
      const E = (t) => 1 - Math.pow(1 - t, 3), o = [0.5 + bx * 0.6, -0.5 - by * 0.6 - (1 - this.equipT) * 0.5, -0.74, 0, 0, 0]; let q = null, tip = 0;   // x y z, then pitch yaw roll of the arm
      if (a) {
        const P = { sweepR: [[0.05, 0.24, 0, 0.1, -0.5, -0.9], [-0.72, 0.02, -0.12, -0.75, 0.55, 1.15]], sweepL: [[-0.62, 0.12, 0.05, 0.1, 0.5, 1.1], [-0.05, 0.06, -0.14, -0.7, -0.35, -0.95]], overhead: [[-0.12, 0.34, 0.12, 0.85, 0, -0.15], [-0.22, 0.02, -0.2, -1.25, 0.1, 0.25]], slam: [[-0.24, 0.42, 0.16, 1.1, 0, 0.1], [-0.32, -0.02, -0.26, -1.4, 0.05, 0.1]], thrust: [[0, 0.06, 0.34, -0.2, 0, 0], [-0.26, 0.14, -0.55, -0.1, 0.05, 0]] }[a.pose], u = clamp(a.t / a.len, 0, 1), w = a.phase === 'wind' ? E(u) : 1, k = a.phase === 'act' ? E(u) : a.phase === 'rec' ? 1 : 0, f = a.phase === 'rec' ? 1 - u * u * (3 - 2 * u) : 1;
        q = P[0].map((v, i) => lerp(v * w, P[1][i], k) * f); if (a.pose === 'thrust') tip = -0.85 * w * f;
      } else if (this.mining || this.swingT > 0) { const k = this.mining ? Math.sin(Math.min(1, this.swing * 1.25) * Math.PI) : Math.sin((this.swingT / 0.2) * Math.PI) * 0.6; q = [-0.16 * k, 0.12 * k, -0.18 * k, -0.95 * k, 0.15 * k, 0.1 * k]; }
      else if (this.charging) { const k = Math.min(1, this.charge * 1.6); q = [-0.14 * k, 0.34 * k, 0.1 * k, 0.9 * k, 0, -0.1 * k]; }
      if (q) for (let i = 0; i < 6; i++) o[i] += q[i]; if (this.guard > 0) { o[0] -= 0.2; o[1] += 0.12; o[5] += 0.75; o[4] -= 0.3; } if (this.drawing) { o[0] -= 0.24; o[1] += 0.16; o[2] += this.drawing * 0.1; o[5] += 0.6; } if (this.eat > 0) { const k = 1 - this.eat / this.eatLen; o[0] -= 0.28; o[1] += 0.16 + Math.sin(k * 26) * 0.03; o[3] += 0.35; }
      const S = bl ? 0.3 : BLOCKS[ITEMS[key ?? 'stick'].block]?.shape === 'cross' || key === 'torch' ? 0.5 : 0.62; M4.compose(cam.position, cam.quaternion, new T.Vector3(1, 1, 1)); M5.makeRotationFromEuler(EU.set(o[3], o[4], o[5], 'YXZ')); M5.setPosition(o[0], o[1], o[2]); M4.multiply(M5);
      if (!key) M4.multiply(M5.makeRotationFromEuler(EU.set(0.5, 0.35, 0, 'YXZ'))); else if (bl) M4.multiply(M5.makeRotationFromEuler(EU.set(0.12, -0.72, 0, 'YXZ'))); else { M4.multiply(M5.makeRotationFromEuler(EU.set(tip, tip ? 1.15 + tip * 1.1 : 1.15, 0, 'YXZ'))); M4.multiply(M5.makeTranslation(0, 0.17, -0.19)); }
      M4.scale(new T.Vector3(S, S, S)); this.held.u.uModel.value.copy(M4); if (!key) this.hand.u.uModel.value.copy(M4);
    } else if (key) { const i = h.model.ix.handR * 16; M4.fromArray(h.bones, i); M5.multiplyMatrices(h.u.uModel.value, M4); const L = bl ? M4.makeTranslation(0, -0.18, -0.2) : M4.makeTranslation(0, -0.09, 0); M5.multiply(L); if (!bl) M5.multiply(M4.makeRotationX(-0.78)).multiply(M4.makeTranslation(0, -0.24, -0.26)); const S = bl ? 0.34 : ITEMS[key].cls === 'greatsword' || ITEMS[key].cls === 'hammer' || ITEMS[key].cls === 'spear' ? 1.35 : 1; M5.scale(new T.Vector3(S, S, S)); this.held.u.uModel.value.copy(M5); }
  }
  free() { this.hero.free(); this.held.free(); this.hand.free(); }
}
let hm = null;
function handModel() { if (hm) return hm; const g = getModel('hero'); hm = { bones: [{ name: 'a', parent: -1, pivot: [0, 0, 0] }], ix: { a: 0 }, geo: armGeo() }; return hm; }
import { armGeo } from './arm.js';

// What makes each god different: one thing no other enemy can do, and one way to live through it.
import { B, BLOCKS } from './blocks.js';
import { DECK, TEMPLES } from './olympus.js';
import { ARENAS } from './olympians.js';
import { wrap } from './entities.js';
import { MOBS } from './mobs.js';
const { hypot, sin, cos, PI, random, min, max, floor, ceil, abs, atan2 } = Math, TAU = PI * 2;
const act = (k, p, t, o = {}) => ({ p, k, r: [0, 99], t, d: 0, reach: 0, arc: 0, np: 1, ...o });

// key: seconds between two uses in each phase, the pose, and what happens. `on` runs while it lasts, `tick` always
export const TRICKS = {
  medusa: { every: [15, 11, 8], atk: act('gaze', 'cast', [1.7, 1.9, 0.7]),
    wind(G) { G.ui.banner('Look Away', 'Turn your back on her eyes', 'boss'); G.sfx('gate', G.boss.m, 1, 1.6); },
    on(G, m, dt, k) {
      const P = G.player, hx = m.x - sin(m.yaw) * 0.8, hy = m.y + m.h * 0.86, hz = m.z - cos(m.yaw) * 0.8, dx = hx - P.x, dy = hy - P.y - 1.5, dz = hz - P.z, l = hypot(dx, dy, dz) || 1, d = P.dir(), dot = (d.x * dx + d.y * dy + d.z * dz) / l;
      m.turn(atan2(-(P.x - m.x), -(P.z - m.z)), dt, 3); for (let i = 0; i < 7; i++) { const u = random(), w = u * l * 0.16; G.parts.add(hx - dx * u + (random() - 0.5) * w, hy - dy * u + (random() - 0.5) * w, hz - dz * u + (random() - 0.5) * w, -dx / l * 9, -dy / l * 9, -dz / l * 9, 0.1 + u * 0.1, 0.35, [0.65, 1, 0.2], 1, 0); }
      if (dot > 0.42 && !P.dead && !G.creative && G.world.clear(P.eye(), { x: hx, y: hy, z: hz })) { P.stone = (P.stone ?? 0) + dt * (0.55 + dot * 0.6) * (0.8 + 0.25 * G.diff.ai); if (P.stone >= 1) { P.stone = 0; P.stun = 2.4; P.iframe = 0; P.roll = -1; k.a = { ...k.a, t: k.a.t }; k.t = k.len; G.stoneT = 2.4; G.sfx('break', null, 1, 0.5); G.shake(0.8); G.ui.banner('Stone', 'You looked', 'boss'); G.later(0.7, () => { if (!P.dead && !m.dead) { P.iframe = 0; G.hitPlayer(m.D.dmg * 1.1, m, { np: 1, kb: 1 }); } }); } }
    },
    tick(G, m, dt) { const P = G.player; if (!(m.atk?.a.k === 'gaze' && m.atk.phase === 'act')) P.stone = max(0, (P.stone ?? 0) - dt * 0.45); if (G.stoneT > 0) G.stoneT -= dt; G.dull = max(P.stone, G.stoneT > 0 ? 1 : 0) * 0.92; } },
  poseidon: { every: [40, 34, 30], first: 14, atk: act('flood', 'roar', [1.8, 1, 0.7]),
    wind(G) { G.ui.banner('The Tide Comes In', 'The water steals your stamina. Find a shoal', 'boss'); G.sfx('roar', null, 1, 0.6); },
    go(G, m) { G.tideUp(20); }, tick(G, m, dt) { if (G.tide?.r > 4) { const P = G.player; if (P.ground && G.world.block(floor(P.x), floor(P.y + 0.2), floor(P.z)).liquid) { P.stWait = max(P.stWait ?? 0, 0.25); if (random() < 0.2) G.parts.add(P.x + random() - 0.5, P.y + 0.6, P.z + random() - 0.5, 0, 2.4, 0, 0.1, 0.4, [0.4, 0.95, 1], 1, 5); } } } },
  // ---- the sun comes down to look at you. Stand behind something
  apollo: { every: [24, 20, 15], first: 12, atk: act('noon', 'cast', [2, 3.2, 0.3]),
    wind(G, m) { G.ui.banner('Noon', 'Hide in the shadow of a pillar', 'boss'); G.sfx('gate', m, 1, 1.4); },
    on(G, m, dt, k) {
      const P = G.player, sx = m.x, sy = m.y + m.h * 0.8, sz = m.z, lit = G.world.clear(P.eye(), { x: sx, y: sy, z: sz }) || G.world.clear({ x: P.x, y: P.y + 0.6, z: P.z }, { x: sx, y: sy, z: sz }); m.vx = m.vz = 0; for (let i = 0; i < 6; i++) { const a = random() * TAU, b = random() * TAU, c = cos(b); G.parts.add(sx, sy, sz, cos(a) * c * 22, sin(b) * 22, sin(a) * c * 22, 0.22, 0.5, [1, 0.75, 0.2], 1, 0); } G.shake(0.05);
      if (!lit || P.dead) return; k.burn = (k.burn ?? 0.2) - dt; for (let i = 0; i < 2; i++) G.parts.add(P.x + random() - 0.5, P.y + random() * 1.8, P.z + random() - 0.5, 0, 2, 0, 0.12, 0.4, [1, 0.5, 0.1], 1, 0); if (k.burn < 0) { k.burn = 0.45; P.iframe = 0; G.hitPlayer(m.D.dmg * 0.22, m, { np: 1, kb: 0, fx: 'fire' }); }
    },
    done(G, m) { m.stagger(5.5, true); G.ui.toast('He has burned himself out. Strike'); },
    tick(G, m, dt) { const T = TEMPLES.apollo; if (m.falling) m.y = max(T.y + 3, m.y - dt * 13); if (m.state === 'stagger') m.wantY = -7; else { m.keepY = 3.2; if (m.atk?.a.k === 'noon') { m.vy = 0; m.y += min(dt * 8, max(0, T.y + 13 - m.y)); const x = T.x - m.x, z = T.z - m.z; m.x += x * dt * 0.8; m.z += z * dt * 0.8; } } } },
  // ---- she lifts the shield, and whatever you do to it you do to yourself
  athena: { every: [17, 13, 10], first: 11, atk: act('aegis', 'cast', [0.9, 2.8, 0.4]),
    wind(G, m) { G.ui.banner('The Aegis', 'Do not strike', 'boss'); G.sfx('gate', m, 0.8, 2); },
    on(G, m) { const P = G.player; m.yaw = atan2(-(P.x - m.x), -(P.z - m.z)); for (let i = 0; i < 5; i++) { const a = random() * TAU, r = m.w * 1.3; G.parts.add(m.x + cos(a) * r, m.y + random() * m.h, m.z + sin(a) * r, 0, 1, 0, 0.13, 0.4, [0.5, 0.8, 1], 1, 0); } },
    done(G, m) { m.openT = 2.4; m.cool = 1.6; } },
  // ---- everyone you ever killed is his now
  hades: { every: [34, 28, 22], first: 13, atk: act('raise', 'roar', [1.7, 0.6, 0.8]),
    wind(G, m) { G.ui.banner('The Dead Remember You', 'He calls back what you have killed', 'boss'); G.sfx('gate', m, 1, 0.5); },
    go(G, m) {
      const K = Object.keys(G.log.kills).filter((k) => { const D = MOBS[k]; return D && !D.boss && !D.elite && !D.terror && !D.folk && !D.passive && !D.tame && D.atk?.length && D.h < 3.4 && D.w < 2.4; }), L = K.length > 3 ? K : ['hoplite', 'stygian', 'draugr', 'bone_archer'].filter((k) => MOBS[k]), n = 3 + min(2, m.phase); if (G.mobs.filter((q) => q.owner === m && !q.dead).length > 5) return;
      for (let i = 0; i < n; i++) { const k = L.splice(floor(random() * L.length), 1)[0]; if (!k) break; const a = (i / n) * TAU + random(), x = G.player.x + cos(a) * 8, z = G.player.z + sin(a) * 8, y = G.floor(x, m.y + 2, z), D = MOBS[k], q = G.spawn(k, x, y + (D.fly ? 2 : 0), z, { owner: m, ghost: 1 }); if (!q) continue; q.maxHp = q.hp = 2600 * G.diff.hp; q.life = 26; q.D = Object.assign(Object.create(D), { dmg: 1500, armor: 0.05, col: [0.3, 1, 0.75] }); q.aggro = true; q.state = 'chase'; q.keep = 1; q.cool = 1 + random(); for (let j = 0; j < 26; j++) G.parts.add(x + random() - 0.5, y, z + random() - 0.5, 0, 2 + random() * 5, 0, 0.12, 0.9, [0.3, 1, 0.75], 1, 0); }
    } },
  // ---- three mouths, one lung
  cerberus: { every: [21, 15], first: 9, atk: act('howl', 'roar', [1.3, 4.4, 0.9]),
    wind(G, m) { G.ui.banner('Three Heads', 'Stay between the flames', 'boss'); },
    go(G, m, k) { k.sp = m.yaw; k.dir = random() < 0.5 ? 1 : -1; },
    on(G, m, dt, k) { m.vx = m.vz = 0; k.sp += dt * 0.62 * k.dir; m.yaw = k.sp; for (let i = 0; i < 3; i++) G.spoke(m, k, i, m.x, m.y + 0.55, m.z, k.sp + (i - 1) * (TAU / 3), 26, 0.75, [1, 0.42, 0.1], 0.5, 'fire'); } },
  // ---- the hands of the clock, and an echo of every blow
  kronos: { every: [30, 24, 18], first: 15, atk: act('hands', 'overhead', [1.8, 9, 1]),
    wind(G, m) { G.ui.banner('The Hands of the Hour', 'Jump over them', 'boss'); G.sfx('gate', m, 1, 0.7); const T = TEMPLES.kronos; G.puff(m.x, m.y + 3, m.z, [1, 0.7, 0.2], 40); m.x = T.x; m.z = T.z; m.vx = m.vz = 0; G.puff(m.x, m.y + 3, m.z, [1, 0.7, 0.2], 40); },
    go(G, m, k) { const P = G.player, a = atan2(-(P.x - m.x), -(P.z - m.z)); k.a1 = a + PI; k.a2 = a + PI * 0.6; k.tick = 0; },
    on(G, m, dt, k) {
      const u = min(1, k.t / 1.2), v = 0.75 + 0.18 * m.phase; m.vx = m.vz = 0; k.a1 += dt * v * u; k.a2 -= dt * v * 0.62 * u; G.spoke(m, k, 0, m.x, m.y + 0.3, m.z, k.a1, 37, 0.85, [1, 0.72, 0.2], 0.62); G.spoke(m, k, 1, m.x, m.y + 0.3, m.z, k.a1 + PI, 10, 0.6, [1, 0.72, 0.2], 0.62); if (m.phase > 1) G.spoke(m, k, 2, m.x, m.y + 0.3, m.z, k.a2, 24, 1.1, [1, 0.5, 0.15], 0.62); k.tick -= dt; if (k.tick < 0) { k.tick = 0.5; G.sfx('ui', m, 1, 0.5); }
    },
    done(G, m) { m.stagger(3.4, true); },
    tick(G, m, dt) {
      const k = m.atk, a = k?.a; if (k && !k.ech && ((a.k === 'melee' && k.phase === 'act') || ((a.k === 'slam' || a.k === 'leap') && k.phase === 'rec'))) { k.ech = 1; const far = a.k === 'leap' ? 0 : a.k === 'slam' ? 4.4 : a.reach * 0.5, r = a.k === 'melee' ? 5 : a.rad; G.markAt(m.x - sin(m.yaw) * far, m.y, m.z - cos(m.yaw) * far, r, 1.15, [1, 0.72, 0.2], (x, y, z) => { if (!m.dead) G.blast(x, y, z, r, m.D.dmg * a.d * 0.6, m, { small: 1, np: 1 }); }); }
      // pools of slow time
      if (m.phase < 2) return; m.poolT = (m.poolT ?? 5) - dt; const P = G.player; if (m.poolT < 0) { m.poolT = 11; (m.pools ??= []).push({ x: P.x, y: m.y, z: P.z, t: 9, ring: G.R.ring(P.x, m.y, P.z, 5.5, [1, 0.75, 0.3], 1) }); G.rings.add(m.pools.at(-1).ring); G.sfx('gate', { x: P.x, z: P.z }, 0.6, 2); }
      for (const q of m.pools ?? []) { q.t -= dt; q.ring.t(min(1, q.t) * 0.55); if (hypot(P.x - q.x, P.z - q.z) < 5.5) P.slow = max(P.slow ?? 0, 0.3); const b = random() * TAU, r = random() * 5.4; G.parts.add(q.x + cos(b) * r, q.y + random() * 3, q.z + sin(b) * r, 0, 0.12, 0, 0.08, 1.4, [1, 0.78, 0.35], 1, 0); if (q.t <= 0) { q.ring.free(); G.rings.delete(q.ring); } } if (m.pools) m.pools = m.pools.filter((q) => q.t > 0);
    } },
  // ---- the king of the sky
  zeus: { every: [27, 22, 20], first: 14, atk: act('judge', 'overhead', [3.1, 1, 1]),
    wind(G, m) {
      const T = TEMPLES.zeus, P = G.player, a = random() * TAU; let x = P.x + cos(a) * 11, z = P.z + sin(a) * 11; const d = hypot(x - T.x, z - T.z), l = T.r - 6; if (d > l) { x = T.x + ((x - T.x) / d) * l; z = T.z + ((z - T.z) / d) * l; } m.safe = { x, z, t: 4.3 }; m.safe.ring = G.R.ring(x, T.y, z, 4, [1, 0.85, 0.4], 1); G.rings.add(m.safe.ring); m.safe.beam = G.R.beam([1, 0.8, 0.4]); G.ui.banner('Judgement', 'Get into the light', 'boss'); G.sfx('gate', null, 1, 1.2);
    },
    go(G, m) {
      const T = TEMPLES.zeus, P = G.player, s = m.safe; for (let i = 0; i < 11; i++) G.later(i * 0.05, () => { const a = random() * TAU, r = 6 + random() * 32; G.R.bolt(T.x + cos(a) * r, T.y, T.z + sin(a) * r, { w: 0.9, h: 110 }); }); if (G.air) G.air.flash = 1; G.audio.thunder(3); G.shake(1.4); if (s && hypot(P.x - s.x, P.z - s.z) > 4.2 && !P.dead) { P.iframe = 0; G.hitPlayer(m.D.dmg * 1.15, m, { np: 1, kb: 10, fx: 'storm' }); P.stun = max(P.stun, 0.6); }
    },
    done(G, m) { m.openT = 1; },
    tick(G, m, dt) {
      const T = TEMPLES.zeus, P = G.player, s = m.safe; if (s) { s.t -= dt; s.ring.t(0.75 + 0.25 * sin(m.t * 9)); s.beam.set([s.x, T.y, s.z], [s.x + 0.01, T.y + 90, s.z], 2.6, min(1, s.t) * 0.55); for (let i = 0; i < 3; i++) { const a = random() * TAU; G.parts.add(s.x + cos(a) * 4, T.y + random() * (m.sky ? 50 : 6), s.z + sin(a) * 4, 0, 3, 0, 0.11, 0.8, [1, 0.88, 0.5], 1, 0); } if (s.t <= 0 || m.dead) { s.ring.free(); G.rings.delete(s.ring); s.beam.free(); m.safe = null; } }
      // bolts that follow you
      if (!m.falling && m.state !== 'stagger') { m.hunt = (m.hunt ?? 6) - dt; if (m.hunt < 0 && !P.dead) { const n = 2 + m.phase; m.hunt = [9, 7, 6][min(2, m.phase - 1)]; for (let i = 0; i < n; i++) G.later(i * 0.5, () => { if (m.dead || G.boss?.m !== m) return; const up = P.y > T.y + 5, y = up ? P.y - 0.5 : T.y, x = P.x + P.vx * 0.35, z = P.z + P.vz * 0.35; G.markAt(x, y, z, 2.8, 0.95, [0.62, 0.84, 1], () => { if (m.dead) return; G.R.bolt(x, y, z); G.audio.thunder(6); G.blast(x, y, z, 2.8, m.D.dmg * 0.5, m, { small: 1, np: 1, fx: 'storm' }); }); }); } }
      // the last third of the fight happens where he is strongest
      if (m.phase >= 3 && !m.sky && m.state !== 'dead' && !(m.atk && m.atk.a.k === 'phase')) { m.sky = 1; m.skyT = 0; m.atk = null; m.clearMarks(); m.cds = {}; m.cool = 3.6; m.trT = 16; m.D = Object.assign(Object.create(m.D), { fly: 1, speed: 12, atk: m.D.sky }); G.lent = 1; G.ui.banner('Hermes Throws You His Wings', 'Fly up to him. You cannot win this from the ground', 'gold'); G.sfx('win', null, 1); G.later(1.3, () => { if (!P.dead && G.lent) { P.soarOn(26); P.lock = m; } }); }
      if (!m.sky || m.dead) return; m.skyT += dt; const y = max(T.y + 14, min(T.y + 48, P.y - m.h * 0.3 + sin(m.skyT * 0.6) * 1.6)); if (m.state !== 'stagger') { m.vy = 0; m.wantY = 0; m.y += max(-9 * dt, min(9 * dt, y - m.y)); } else { m.wantY = 0; m.vy = 0; }
      if (P.y > T.y + 58) { P.y = T.y + 58; if (P.soar) P.soar.v[1] = min(0, P.soar.v[1]); } if (P.dead) return; if (P.y < T.y + 6 && !P.soar) { m.low = (m.low ?? 0) + dt; if (m.low > 5) { m.low = 0; G.ui.toast('Tap Fly, or tap Jump twice'); } } else m.low = 0;
    } },
};
const M = {
  // a blow on the raised aegis comes straight back
  aegisHit(m) { const P = this.player, k = m.atk; if (!k || k.a.k !== 'aegis' || k.phase !== 'act') return false; if (!k.paid) { k.paid = 1; this.sfx('parry', m, 1, 0.7); this.shake(0.7); this.stop = 0.1; this.sparks((m.x + P.x) / 2, P.y + 1.4, (m.z + P.z) / 2, [0.6, 0.85, 1], 40); this.zap({ x: m.x, y: m.y + m.h * 0.6, z: m.z }, { x: P.x, y: P.y + 1, z: P.z }); P.iframe = 0; this.hitPlayer(m.D.dmg * 1.05, m, { np: 1, kb: 12 }); P.stun = max(P.stun, 0.7); } return true; },
  // ---- two gods, one fight
  olyTwo(id) { const b = this.boss, A = ARENAS[id]; if (!A.twin || !b) return; const T = TEMPLES[id], a = Math.atan2(b.m.z - T.z, b.m.x - T.x) + PI * 0.7, m = this.spawn(A.twin, T.x + cos(a) * 12, T.y, T.z + sin(a) * 12); if (!m) return; m.y += 30; m.vy = -14; m.falling = 1; m.aggro = true; m.state = 'chase'; m.cool = 3.4; m.keep = 1; b.two = [b.m, m]; this.ui.banner(A.duo, m.D.title, 'boss'); },
  // true while the other one still stands
  olyTwin(m) {
    const b = this.boss; if (!b?.two?.includes(m)) return false; const L = this.log, q = b.two.find((e) => e !== m && !e.dead && !e.gone); if (!q) { b.m = m; return false; } if (!this.creative) L.bosses[m.key] ??= 0; for (const e of this.mobs) if (e.owner === m && !e.dead) { e.hp = 0; e.die(); } b.m = q; q.wrath = 1; q.hp = min(q.maxHp, q.hp + q.maxHp * 0.15); q.cool = 1.6; q.clearMarks?.(); q.atk = null; this.ui.bossBar(q); this.stop = 0.2; this.shake(1); this.sfx('roar', q, 1.2, 0.7);
    this.ui.banner(`${m.D.name} Falls`, `${q.D.name} will not forgive this`, 'boss'); this.blastFx(q.x, q.y, q.z, 10, q.D.col); return true;
  },
  runTrick(m, dt) {
    const K = TRICKS[m.key]; if (!K || m.dead) return; if (m.openT > 0) m.openT -= dt; const k = m.atk, on = k && k.a.k === K.atk.k; K.tick?.(this, m, dt); m.trT = (m.trT ?? K.first ?? K.every[0] * 0.7) - dt;
    if (on) { if (k.phase === 'act') { if (!k.went) { k.went = 1; K.go?.(this, m, k); } K.on?.(this, m, dt, k); } m.trick = K; return; }
    if (m.trick) { m.trick = null; if (m.state !== 'stagger') K.done?.(this, m); }
    if (m.trT < 0 && !k && m.state === 'chase' && !m.falling && !this.player.dead) { m.trT = K.every[min(m.phase, K.every.length) - 1] * (m.wrath ? 0.7 : 1); m.begin(K.begin ? K.begin(this, m) : K.atk); K.wind?.(this, m); }
  },
  // a line of fire or light that turns round someone. Between or above it you are safe
  spoke(m, k, i, x, y, z, a, len, w, col, d, fx) {
    const P = this.player, B = (k.bars ??= []), sx = -sin(a), cz = -cos(a); if (!B[i]) { B[i] = this.R.beam(col); (this.bars ??= new Set()).add(B[i]); B[i].of = m; B[i].k = k; } const f = min(1, k.t * 1.4) * (0.8 + 0.2 * sin(this.clock * 31)); B[i].set([x + sx * 1.6, y, z + cz * 1.6], [x + sx * len, y, z + cz * len], w * 1.5, f); for (let j = 0; j < 3; j++) { const u = 2 + random() * (len - 2); this.parts.add(x + sx * u, y + (random() - 0.5) * 0.4, z + cz * u, sx * (fx ? 9 : 0) + random() - 0.5, 0.8 + random(), cz * (fx ? 9 : 0) + random() - 0.5, 0.1 + random() * 0.12, 0.5, col, 1, 0); }
    if (k.t < 0.55 || P.dead) return; const dx = P.x - x, dz = P.z - z, t = dx * sx + dz * cz, off = abs(dx * cz - dz * sx); if (t < 1.4 || t > len || off > w * 0.55 + 0.25 || P.y > y + 0.35 || P.y + 1.8 < y || P.iframe > 0) return; if ((k.sore ?? 0) > this.clock) return; k.sore = this.clock + 0.7; this.hitPlayer(m.D.dmg * d, m, { np: 1, kb: 6, fx });
  },
  runBars() { for (const b of this.bars ?? []) if (b.of.dead || b.of.gone || b.of.atk !== b.k || b.k.phase !== 'act') { b.free(); this.bars.delete(b); } },
  // a ring on the ground that fills up, and then something happens there
  markAt(x, y, z, r, sec, col, fn) { const W = this.world, ring = this.R.ring(x, y, z, r, col); this.rings.add(ring); let t = 0; const step = () => { t += 0.04; ring.t(min(1, t / sec)); if (this.world === W && t < sec && !this.player.dead) return this.later(0.04, step); ring.free(); this.rings.delete(ring); if (this.world === W && t >= sec) fn(x, y, z); }; this.later(0.04, step); },
  // ---- the sea comes in from the edge, stays, and goes back out
  tideUp(t) { const b = this.boss; if (this.tide || !b) return; const T = b.T; this.tide = { x: floor(T.x), z: floor(T.z), R: T.r + 2, y: T.y, r: 0, t, up: 1 }; },
  runTide(dt) {
    const S = this.tide; if (!S) return; const W = this.world, ring = (r, on) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const d = hypot(a, b); if (d > r + 0.5 || d <= r - 0.5) continue; const x = S.x + a, z = S.z + b, q = W.get(x, S.y, z); if (on ? q === 0 : q === B.water) W.set(x, S.y, z, on ? B.water : 0, false); } };
    if (S.up > 0) { S.r += dt * 13; while (S.up <= S.R && S.up < S.r + 1) { ring(S.R - S.up + 1, 1); S.up++; } if (S.up > S.R) { S.up = 0; ring(0, 1); } } else if ((S.t -= dt) < 0 || !this.boss) { S.dn = (S.dn ?? 0) + dt * (this.boss ? 13 : 40); S.q ??= 0; while (S.q <= S.R && S.q < S.dn) { ring(S.q, 0); S.q++; } if (S.q > S.R) this.tide = null; }
  },
};
export const extendTricks = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(M));

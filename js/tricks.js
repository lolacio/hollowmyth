// What makes each god different: one thing no other enemy can do, and one way to live through it.
import { B, BLOCKS } from './blocks.js';
import { DECK, TEMPLES } from './olympus.js';
import { ARENAS } from './olympians.js';
import { wrap } from './entities.js';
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
    if (m.trT < 0 && !k && m.state === 'chase' && !m.falling && !this.player.dead) { m.trT = K.every[min(m.phase, K.every.length) - 1] * (m.wrath ? 0.7 : 1); m.begin(K.atk); K.wind?.(this, m); }
  },
  // ---- the sea comes in from the edge, stays, and goes back out
  tideUp(t) { const b = this.boss; if (this.tide || !b) return; const T = b.T; this.tide = { x: floor(T.x), z: floor(T.z), R: T.r + 2, y: T.y, r: 0, t, up: 1 }; },
  runTide(dt) {
    const S = this.tide; if (!S) return; const W = this.world, ring = (r, on) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const d = hypot(a, b); if (d > r + 0.5 || d <= r - 0.5) continue; const x = S.x + a, z = S.z + b, q = W.get(x, S.y, z); if (on ? q === 0 : q === B.water) W.set(x, S.y, z, on ? B.water : 0, false); } };
    if (S.up > 0) { S.r += dt * 13; while (S.up <= S.R && S.up < S.r + 1) { ring(S.R - S.up + 1, 1); S.up++; } if (S.up > S.R) { S.up = 0; ring(0, 1); } } else if ((S.t -= dt) < 0 || !this.boss) { S.dn = (S.dn ?? 0) + dt * (this.boss ? 13 : 40); S.q ??= 0; while (S.q <= S.R && S.q < S.dn) { ring(S.q, 0); S.q++; } if (S.q > S.R) this.tide = null; }
  },
};
export const extendTricks = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(M));

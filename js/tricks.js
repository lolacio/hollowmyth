// What makes each god different: one thing no other enemy can do, and one way to live through it.
import { B, BLOCKS } from './blocks.js';
import { DECK } from './olympus.js';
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
};
const M = {
  runTrick(m, dt) {
    const K = TRICKS[m.key]; if (!K || m.dead) return; const k = m.atk, on = k && k.a.k === K.atk.k; K.tick?.(this, m, dt); m.trT = (m.trT ?? K.first ?? K.every[0] * 0.7) - dt;
    if (on) { if (k.phase === 'act') { if (!k.went) { k.went = 1; K.go?.(this, m, k); } K.on?.(this, m, dt, k); } return; }
    if (m.trT < 0 && !k && m.state === 'chase' && !m.falling && !this.player.dead) { m.trT = K.every[min(m.phase, K.every.length) - 1]; m.begin(K.atk); K.wind?.(this, m); }
  },
  // ---- the sea comes in from the edge, stays, and goes back out
  tideUp(t) { const b = this.boss; if (this.tide || !b) return; const T = b.T; this.tide = { x: floor(T.x), z: floor(T.z), R: T.r + 2, y: T.y, r: 0, t, up: 1 }; },
  runTide(dt) {
    const S = this.tide; if (!S) return; const W = this.world, ring = (r, on) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const d = hypot(a, b); if (d > r + 0.5 || d <= r - 0.5) continue; const x = S.x + a, z = S.z + b, q = W.get(x, S.y, z); if (on ? q === 0 : q === B.water) W.set(x, S.y, z, on ? B.water : 0, false); } };
    if (S.up > 0) { S.r += dt * 13; while (S.up <= S.R && S.up < S.r + 1) { ring(S.R - S.up + 1, 1); S.up++; } if (S.up > S.R) { S.up = 0; ring(0, 1); } } else if ((S.t -= dt) < 0 || !this.boss) { S.dn = (S.dn ?? 0) + dt * (this.boss ? 13 : 40); S.q ??= 0; while (S.q <= S.R && S.q < S.dn) { ring(S.q, 0); S.q++; } if (S.q > S.R) this.tide = null; }
  },
};
export const extendTricks = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(M));

// Procedural animation. Each function writes joint angles into rig.pose.
import { clamp, lerp } from './noise.js';
import { sway } from './arsenal.js';
const set = (r, b, x, y = 0, z = 0) => { const i = r.model.ix[b]; if (i === undefined) return; const p = r.pose; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; };
const add = (r, b, x, y = 0, z = 0) => { const i = r.model.ix[b]; if (i === undefined) return; const p = r.pose; p[i * 3] += x; p[i * 3 + 1] += y; p[i * 3 + 2] += z; };
// attack poses: w = end of wind-up, s = end of strike
export const POSES = {
  overhead: { w: { armR: [2.9, 0, 0.2], foreR: [0.7], chest: [-0.25, -0.3], armL: [0.7, 0, -0.3], head: [0.2] }, s: { armR: [0.55, 0, -0.1], foreR: [0.15], chest: [0.5, 0.25], armL: [-0.5, 0, -0.3], head: [-0.3], legR: [-0.4], legL: [0.45] } },
  sweepR: { w: { armR: [1.4, 1.1, 0.5], foreR: [0.6], chest: [0.05, 0.9], armL: [0.5, 0, -0.5], hips: [0, 0.25] }, s: { armR: [1.45, -0.8, 1.1], foreR: [0.1], chest: [0.15, -0.9], armL: [-0.5, 0, -0.7], hips: [0, -0.25] } },
  sweepL: { w: { armR: [1.5, -0.9, 0.9], foreR: [0.4], chest: [0.05, -0.95], armL: [0.6, 0, -0.4], hips: [0, -0.25] }, s: { armR: [1.35, 1.2, 0.2], foreR: [0.2], chest: [0.1, 0.8], armL: [-0.3, 0, -0.9], hips: [0, 0.25] } },
  thrust: { w: { armR: [-0.5, 0, 0.25], foreR: [1.9], handR: [-1.3], chest: [0, -0.6], armL: [1.2, 0, -0.1], legR: [-0.4], legL: [0.4] }, s: { armR: [1.5, 0, 0], foreR: [0.05], handR: [-1.5], chest: [0.3, 0.6], armL: [-0.6, 0, -0.3], legR: [0.6], legL: [-0.6] } },
  slam: { w: { armR: [3.0, 0, -0.35], armL: [3.0, 0, 0.35], foreR: [0.5], foreL: [0.5], chest: [-0.45], head: [0.35] }, s: { armR: [0.5, 0, -0.35], armL: [0.5, 0, 0.35], foreR: [0.1], foreL: [0.1], chest: [0.85], hips: [0.15], head: [-0.5], legR: [0.4], legL: [0.4], shinR: [-0.6], shinL: [-0.6] } },
  stomp: { w: { legR: [1.25, 0, 0.1], shinR: [-1.1], chest: [-0.2, 0.15], armR: [0.4, 0, 0.8], armL: [0.3, 0, -0.8], head: [-0.25] }, s: { legR: [0.35], shinR: [0], legL: [-0.25], shinL: [-0.35], chest: [0.4], armR: [-0.3, 0, 0.6], armL: [-0.3, 0, -0.6], head: [-0.35] } },
  leap: { w: { armR: [2.4, 0, 0.4], armL: [-0.6, 0, -0.5], chest: [0.5], legR: [0.9], legL: [0.9], shinR: [-1.5], shinL: [-1.5] }, s: { armR: [0.4, 0, 0], armL: [0.3, 0, -0.6], chest: [0.8], legR: [0.5], legL: [-0.4], shinR: [-0.8] } },
  roar: { w: { armR: [0.4, 0, 1.2], armL: [0.4, 0, -1.2], chest: [0.35], head: [-0.4] }, s: { armR: [-0.5, 0, 1.5], armL: [-0.5, 0, -1.5], foreR: [0.9], foreL: [0.9], chest: [-0.45], head: [0.6], jaw: [-0.6], neck: [0.5], wingR: [0, 0, 0.9], wingL: [0, 0, -0.9], n0: [0.5], n1: [0.5], n2: [0.5], n3: [0.4], n4: [0.4], j0: [0.8], j1: [0.8], j2: [0.8], j3: [0.8], j4: [0.8] } },
  cast: { w: { armR: [2.4, 0, 0.3], armL: [1.0, 0, -0.5], chest: [-0.15, -0.3] }, s: { armR: [1.5, 0, 0], armL: [1.5, 0, 0], chest: [0.2, 0.1] } },
  shoot: { w: { armL: [1.55, 0.1, 0], armR: [1.5, -0.7, 0.2], foreR: [1.3], chest: [0, -0.5], head: [0, 0.4] }, s: { armL: [1.55, 0.1, 0], armR: [1.2, -0.3, 0.8], foreR: [0.6], chest: [0, -0.5], head: [0, 0.4] } },
  bite: { w: { neck: [0.5], head: [0.25], jaw: [-0.8], chest: [-0.1], flegR: [0.3], flegL: [0.3], body: [0.12] }, s: { neck: [-0.5], head: [-0.2], jaw: [0], flegR: [-0.4], flegL: [-0.4], body: [-0.12] } },
  pounce: { w: { body: [-0.15], neck: [0.2], blegR: [0.8], blegL: [0.8], flegR: [-0.5], flegL: [-0.5], jaw: [-0.4] }, s: { body: [0.3], flegR: [1.4], flegL: [1.4], blegR: [-1], blegL: [-1], jaw: [-0.9], neck: [0.3] } },
  sbite: { w: { body: [0.4], head: [0.4], jaw: [-0.4], l0R: [0, 0, 0.8], l0L: [0, 0, -0.8] }, s: { body: [-0.25], head: [-0.4], jaw: [0.4], l0R: [0, 0, -0.3], l0L: [0, 0, 0.3] } },
  sslam: { w: { body: [0.75], l0R: [0, 0.4, 1.1], l0L: [0, -0.4, -1.1], l1R: [0, 0, 0.7], l1L: [0, 0, -0.7], head: [-0.3] }, s: { body: [-0.3], l0R: [0, 0, -0.4], l0L: [0, 0, 0.4], head: [-0.2] } },
  spit: { w: { abdomen: [-0.7], head: [0.4], body: [0.2] }, s: { abdomen: [-1.2], head: [-0.2], jaw: [0.7] } },
  sting: { w: { tail: [0.5], body: [0.1] }, s: { tail: [-0.9], body: [-0.15] } },
  float: { w: { armR: [1.2, 0, 0.9], armL: [1.2, 0, -0.9], body: [-0.3] }, s: { armR: [1.8, 0, 0], armL: [1.8, 0, 0], body: [0.35] } },
  // winged beasts
  claw: { w: { body: [0.35], chest: [0.2], flegR: [1.7], fshinR: [-0.6], neck: [0.3], wingR: [0, 0, 0.5], wingL: [0, 0, -0.5] }, s: { body: [-0.12], chest: [-0.15, 0.3], flegR: [-0.5], fshinR: [0.2], neck: [-0.4], head: [-0.2] } },
  peck: { w: { neck: [0.7], neck2: [0.5], head: [-0.5], jaw: [-0.5], chest: [0.15] }, s: { neck: [-0.7], neck2: [-0.5], head: [0.3], jaw: [0], chest: [-0.2] } },
  breath: { w: { neck: [0.7], neck2: [0.5], head: [-0.5], jaw: [-0.1], chest: [0.2], wingR: [0, 0, 0.7], wingL: [0, 0, -0.7] }, s: { neck: [-0.4], neck2: [-0.3], head: [0.35], jaw: [-0.75], chest: [-0.1], wingR: [0, 0, 0.3], wingL: [0, 0, -0.3] } },
  tailsweep: { w: { body: [0, 0.7], tail: [0, -0.9], tail2: [0, -0.6], tail3: [0, -0.5] }, s: { body: [0, -0.6], tail: [0, 1], tail2: [0, 0.8], tail3: [0, 0.7] } },
  gust: { w: { body: [0.5], wingR: [0, 0.3, 1.2], wingL: [0, -0.3, -1.2], wing2R: [0, 0, 0.5], wing2L: [0, 0, -0.5], neck: [0.3] }, s: { body: [0.2], wingR: [0, -0.5, -0.6], wingL: [0, 0.5, 0.6], wing2R: [0, 0, -0.4], wing2L: [0, 0, 0.4], neck: [-0.3] } },
  chomp: { w: { jaw: [0.9], body: [0.3], t1: [0.3], armR: [0, 0, 0.6], armL: [0, 0, -0.6] }, s: { jaw: [0], body: [-0.35], armR: [0, 0.7, -0.2], armL: [0, -0.7, 0.2] } },
  rstab: { w: { armR: [1.9, 0, 0.3], foreR: [0.7], rider: [0.15, -0.4], neck: [0.25], body: [0.06] }, s: { armR: [0.9, 0, 0], foreR: [0.05], rider: [-0.25, 0.4], neck: [-0.2], body: [-0.05] } },
  // worm: rears back, then hammers down
  wbite: { w: { s1: [0.12], s2: [0.2], s3: [0.26], s4: [0.26], s5: [0.2], s6: [0.1] }, s: { s1: [-0.3], s2: [-0.42], s3: [-0.46], s4: [-0.4], s5: [-0.3], s6: [-0.2] } },
  wspit: { w: { s2: [0.16], s3: [0.2], s4: [0.2], s5: [0.1], s6: [-0.5] }, s: { s2: [0.02], s3: [-0.05], s4: [-0.2], s5: [-0.35], s6: [-0.6] } },
  // hydra: heads take turns
  nbite: { w: { n0: [0.6], m0: [0.5], h0: [-0.7], j0: [0.6], n1: [0.3], n2: [0.3] }, s: { n0: [-1.0], m0: [-0.8], h0: [0.9], j0: [0], n1: [-0.2], n2: [-0.2] } },
  nmaul: { w: { n1: [0.6], n2: [0.6], n3: [0.6], n4: [0.6], m1: [0.4], m2: [0.4], m3: [0.4], m4: [0.4], j1: [0.6], j2: [0.6], j3: [0.6], j4: [0.6] }, s: { n1: [-0.9], n2: [-0.9], n3: [-0.8], n4: [-0.8], m1: [-0.7], m2: [-0.7], m3: [-0.6], m4: [-0.6], h1: [0.8], h2: [0.8], h3: [0.7], h4: [0.7] } },
  nspit: { w: { n0: [0.4], n1: [0.4], n2: [0.4], n3: [0.4], n4: [0.4], h0: [-0.3], h1: [-0.3], h2: [-0.3], h3: [-0.3], h4: [-0.3] }, s: { n0: [-0.3], n1: [-0.3], n2: [-0.3], n3: [-0.3], n4: [-0.3], h0: [0.2], h1: [0.2], h2: [0.2], h3: [0.2], h4: [0.2], j0: [0.8], j1: [0.8], j2: [0.8], j3: [0.8], j4: [0.8] } },
  gaze: { w: { body: [0.25] }, s: { body: [-0.15] } },
  guard: { w: { armL: [1.2, 0.5, 0], foreL: [1.1], chest: [0.1, -0.2] }, s: { armL: [1.2, 0.5, 0], foreL: [1.1], chest: [0.1, -0.2] } },
};
const TAU5 = Math.PI * 2, E = (t) => 1 - Math.pow(1 - t, 3);
// a: {pose, phase:'wind'|'act'|'rec', t:0..1}
function attack(r, a) {
  const P = POSES[a.pose]; if (!P) return; const w = a.phase === 'wind' ? E(Math.min(1, a.t * 1.35)) : 1, k = a.phase === 'act' ? E(a.t) : a.phase === 'rec' ? 1 : 0, out = a.phase === 'rec' ? 1 - Math.pow(a.t, 2) * (3 - 2 * a.t) : w;
  const names = new Set([...Object.keys(P.w), ...Object.keys(P.s)]);
  for (const b of names) { const i = r.model.ix[b]; if (i === undefined) continue; const A = P.w[b] ?? [0, 0, 0], S = P.s[b] ?? [0, 0, 0]; for (let j = 0; j < 3; j++) { const v = lerp(A[j] ?? 0, S[j] ?? 0, k), q = i * 3 + j; r.pose[q] = lerp(r.pose[q], v, out); } }
}
export function animate(r, kind, s) {
  // s: {t time, walk phase, sp speed 0..1, atk, stagger 0..1, look:[yaw,pitch], air, dead 0..1}
  r.pose.fill(0); r.off[0] = r.off[1] = r.off[2] = 0; const { t, walk: w, sp } = s, S = Math.sin(w), C = Math.cos(w);
  if (kind === 'human') {
    set(r, 'legR', S * 0.75 * sp); set(r, 'legL', -S * 0.75 * sp); set(r, 'shinR', -Math.max(0, C) * 1.0 * sp - 0.04); set(r, 'shinL', -Math.max(0, -C) * 1.0 * sp - 0.04);
    set(r, 'armR', -S * 0.6 * sp + 0.12, 0, 0.1 + Math.sin(t * 1.3) * 0.02); set(r, 'armL', S * 0.6 * sp + 0.12, 0, -0.1 - Math.sin(t * 1.3) * 0.02); set(r, 'foreR', 0.35 + 0.35 * sp); set(r, 'foreL', 0.35 + 0.35 * sp);
    set(r, 'chest', -0.10 * sp + Math.sin(t * 1.6) * 0.015, S * 0.14 * sp); set(r, 'hips', 0, -S * 0.1 * sp); set(r, 'cape', -0.12 - sp * 0.65 - Math.sin(t * 3) * 0.05 * (1 + sp)); r.off[1] = Math.abs(C) * 0.045 * sp - 0.02;
    if (s.ride) { set(r, 'legR', 1.15, 0, 0.42); set(r, 'legL', 1.15, 0, -0.42); set(r, 'shinR', -1.05); set(r, 'shinL', -1.05); set(r, 'armR', 0.75); set(r, 'armL', 0.75); r.off[1] = Math.abs(S) * 0.05 * sp; } else if (s.glide) { set(r, 'legR', -0.35); set(r, 'legL', -0.2); set(r, 'shinR', -0.4); set(r, 'shinL', -0.6); set(r, 'armR', 2.7, 0, 0.35); set(r, 'armL', 2.7, 0, -0.35); set(r, 'foreR', 0.2); set(r, 'foreL', 0.2); }
    else if (s.air) { set(r, 'legR', 0.6); set(r, 'legL', -0.35); set(r, 'shinR', -0.8); set(r, 'shinL', -0.5); add(r, 'armR', 0, 0, 0.5); add(r, 'armL', 0, 0, -0.5); }
  } else if (kind === 'quad') {
    const A = 0.75 * sp; for (const [n, p] of [['flegR', 0], ['blegL', 0.5], ['flegL', Math.PI], ['blegR', Math.PI + 0.5]]) { set(r, n, Math.sin(w + p) * A); set(r, n.replace('leg', 'shin'), (n[0] === 'f' ? -1 : 1) * Math.max(0, Math.cos(w + p)) * A * 0.9); }
    set(r, 'body', S * 0.03 * sp); r.off[1] = Math.abs(C) * 0.06 * sp; set(r, 'neck', Math.sin(t * 1.2) * 0.04 - (s.graze ?? 0) * 1.1); set(r, 'tail', 0.2 + Math.sin(t * 2) * 0.08, Math.sin(t * 2.6) * 0.25); set(r, 'tail2', 0, Math.sin(t * 2.6 - 0.7) * 0.3); set(r, 'jaw', -0.05);
  } else if (kind === 'wing') {
    const A = 0.62 * sp; for (const [n, p] of [['flegR', 0], ['blegL', 0.5], ['flegL', Math.PI], ['blegR', Math.PI + 0.5]]) { set(r, n, Math.sin(w + p) * A); set(r, n.replace('leg', 'shin'), (n[0] === 'f' ? -1 : 1) * Math.max(0, Math.cos(w + p)) * A * 0.9); }
    r.off[1] = Math.abs(C) * 0.05 * sp; set(r, 'neck', Math.sin(t * 1.1) * 0.05); set(r, 'neck2', Math.sin(t * 1.1 - 0.8) * 0.06); set(r, 'jaw', -0.04 - Math.max(0, Math.sin(t * 0.7)) * 0.06); for (const [n, p] of [['tail', 0], ['tail2', 0.7], ['tail3', 1.4]]) set(r, n, Math.sin(t * 1.3 - p) * 0.05, Math.sin(t * 1.5 - p) * 0.22);
    const up = s.air || s.flying, f = up ? Math.sin(t * 9) : Math.sin(t * 1.2) * 0.06, base = up ? 0.15 : 0.62, fold = up ? 0 : 1; for (const [q, k] of [['R', 1], ['L', -1]]) { set(r, 'wing' + q, 0, -0.62 * fold * k, (base + f * 0.7) * k); set(r, 'wing2' + q, 0, -1.15 * fold * k, (up ? Math.sin(t * 9 - 0.9) * 0.6 : -0.5) * k); }
    if (up) { for (const q of ['R', 'L']) { set(r, 'fleg' + q, 0.7); set(r, 'fshin' + q, -1); set(r, 'bleg' + q, -0.7); set(r, 'bshin' + q, 0.6); } }
  } else if (kind === 'ray') {
    r.off[1] = Math.sin(t * 1.5) * 0.15; const f = Math.sin(t * 2.4), g = Math.sin(t * 2.4 - 0.9); for (const [q, k] of [['R', 1], ['L', -1]]) { set(r, 'wing' + q, 0, 0, f * 0.42 * k); set(r, 'wing2' + q, 0, 0, g * 0.55 * k); } set(r, 'body', Math.sin(t * 2.4 + 1) * 0.05); set(r, 'tail', 0, Math.sin(t * 1.6) * 0.2); set(r, 'tail2', 0, Math.sin(t * 1.6 - 0.8) * 0.3);
  } else if (kind === 'hydra') {
    const A = 0.4 * sp; for (const [n, p] of [['flegR', 0], ['blegL', 0.5], ['flegL', Math.PI], ['blegR', Math.PI + 0.5]]) { set(r, n, Math.sin(w + p) * A); set(r, n.replace('leg', 'shin'), Math.max(0, Math.cos(w + p)) * A * 0.6); }
    for (let i = 0; i < 5; i++) { const p = i * 1.9, y = [0, -0.32, 0.32, -0.62, 0.62][i], lk = s.look ?? [0, 0]; set(r, 'n' + i, Math.sin(t * 1.1 + p) * 0.12 - (i > 2 ? 0.15 : 0), y * 0.6 + Math.sin(t * 0.8 + p) * 0.12, y * 0.9 + Math.sin(t * 0.9 + p) * 0.08); set(r, 'm' + i, Math.sin(t * 1.1 + p - 0.9) * 0.16, Math.sin(t * 0.8 + p - 0.9) * 0.16); set(r, 'h' + i, 0.1 + Math.sin(t * 1.3 + p) * 0.1, clamp(lk[0] * 0.6, -0.7, 0.7) - y * 0.5); set(r, 'j' + i, 0.08 + Math.max(0, Math.sin(t * 0.9 + p * 2)) * 0.25); }
    for (const [n, p] of [['tail', 0], ['tail2', 0.7], ['tail3', 1.4]]) set(r, n, 0, Math.sin(t * 1.2 - p) * 0.25);
  } else if (kind === 'spider') {
    for (let i = 0; i < 4; i++) for (const [q, k] of [['R', 1], ['L', -1]]) { const p = w * 1.4 + i * 1.7 + (k > 0 ? 0 : Math.PI), a = Math.sin(p) * 0.38 * sp, u = Math.max(0, Math.cos(p)) * 0.4 * sp + Math.sin(t * 1.5 + i) * 0.02; set(r, 'l' + i + q, 0, a, u * k); set(r, 'k' + i + q, 0, 0, u * 0.5 * k); }
    r.off[1] = Math.sin(t * 2) * 0.02 + Math.abs(S) * 0.03 * sp; set(r, 'abdomen', Math.sin(t * 1.4) * 0.06); set(r, 'tail', Math.sin(t * 1.7) * 0.08); set(r, 'jaw', 0, 0, Math.sin(t * 5) * 0.06);
  } else if (kind === 'float') {
    r.off[1] = Math.sin(t * 2) * 0.12; set(r, 'body', -0.25 * sp, 0, Math.sin(t * 1.4) * 0.08); set(r, 'tail', 0.2 + Math.sin(t * 3) * 0.2 + sp * 0.4); set(r, 'tail2', Math.sin(t * 3 - 1) * 0.3); set(r, 'armR', Math.sin(t * 2.2) * 0.25, 0, 0.3); set(r, 'armL', Math.sin(t * 2.2 + 1) * 0.25, 0, -0.3); set(r, 'head', 0, t * 0.8);
  } else if (kind === 'fly') { r.off[1] = Math.sin(t * 5) * 0.1; const f = Math.sin(t * 16); set(r, 'cape', 0, f * 0.35, 0); set(r, 'legR', -0.3 + Math.sin(t * 2) * 0.1); set(r, 'legL', -0.2 - Math.sin(t * 2) * 0.1); set(r, 'shinR', -0.6); set(r, 'shinL', -0.7); set(r, 'chest', -0.25 * sp); set(r, 'armR', 0.3, 0, 0.35); set(r, 'armL', 0.3, 0, -0.35); set(r, 'foreR', 0.8); set(r, 'foreL', 0.8); const g = Math.sin(t * 8), h = Math.sin(t * 8 - 0.9); for (const [q, k] of [['R', 1], ['L', -1]]) { set(r, 'wing' + q, 0, 0.25 * k, (0.2 + g * 0.75) * k); set(r, 'wing2' + q, 0, 0, h * 0.6 * k); }
  } else if (kind === 'bird') { set(r, 'legR', S * 0.8 * sp); set(r, 'legL', -S * 0.8 * sp); set(r, 'head', Math.sin(w * 2) * 0.15 * sp - (s.graze ?? 0) * 1.3); if (s.air) { set(r, 'armR', 0, 0, 1 + Math.sin(t * 30) * 0.7); set(r, 'armL', 0, 0, -1 - Math.sin(t * 30) * 0.7); } }
  if (kind === 'centaur') { const A = 0.75 * sp; for (const [n, p] of [['flegR', 0], ['blegL', 0.5], ['flegL', Math.PI], ['blegR', Math.PI + 0.5]]) { set(r, n, Math.sin(w + p) * A); set(r, n.replace('leg', 'shin'), (n[0] === 'f' ? -1 : 1) * Math.max(0, Math.cos(w + p)) * A * 0.9); } r.off[1] = Math.abs(C) * 0.06 * sp; set(r, 'body', S * 0.03 * sp); set(r, 'tail', 0.2 + Math.sin(t * 2) * 0.08, Math.sin(t * 2.6) * 0.25); set(r, 'chest', -0.08 - 0.1 * sp + Math.sin(t * 1.6) * 0.015); set(r, 'armR', 0.2 - S * 0.2 * sp, 0, 0.12); set(r, 'armL', 0.3 + S * 0.2 * sp, 0, -0.14); set(r, 'foreR', 0.5); set(r, 'foreL', 0.8); }
  if (kind === 'hop') { // hares, frogs, chests with teeth: gather, spring, land
    const p = (w * 0.55) % 1, up = sp > 0.08 ? Math.sin(p * Math.PI) : 0, g = up * Math.min(1, sp * 1.6); r.off[1] = g * 0.3; set(r, 'body', (sp > 0.08 ? Math.cos(p * Math.PI) * 0.28 : 0) * Math.min(1, sp * 1.6)); for (const q of ['R', 'L']) { set(r, 'fleg' + q, -0.7 * g); set(r, 'bleg' + q, 0.9 * g); set(r, 'bshin' + q, -0.8 * g); set(r, 'arm' + q, Math.sin(t * 2.2) * 0.12, 0, Math.sin(t * 1.7) * 0.14); set(r, 'fore' + q, 0.2 + Math.sin(t * 2.6) * 0.15); } set(r, 'neck', -(s.graze ?? 0) * 0.7 + Math.sin(t * 1.4) * 0.03); set(r, 'jaw', r.model.ix.t0 !== undefined ? 0.3 + Math.sin(t * 3) * 0.08 + g * 0.3 : -0.04 - Math.max(0, Math.sin(t * 5)) * 0.03); set(r, 't0', Math.sin(t * 2) * 0.06); set(r, 't1', -0.1 + Math.sin(t * 2 - 0.6) * 0.14, Math.sin(t * 1.3) * 0.2); set(r, 't2', -0.2 + Math.sin(t * 2 - 1.2) * 0.2); if (s.sleep) { r.off[1] = -0.2; set(r, 'jaw', 0); set(r, 't0', 0, Math.PI); set(r, 't1', 0); set(r, 't2', 0); for (const q of ['R', 'L']) { set(r, 'arm' + q, 0, 0, 0); set(r, 'fore' + q, -2.6); } } set(r, 'tail', Math.sin(t * 3) * 0.1);
  }
  if (kind === 'ghost') { // legless: hangs in the air, arms like the living
    r.off[1] = 0.18 + Math.sin(t * 1.8) * 0.09; set(r, 'chest', -0.12 - 0.35 * sp, Math.sin(t * 0.9) * 0.08, Math.sin(t * 1.2) * 0.05); set(r, 'hips', -0.1 * sp); set(r, 'head', 0.1 + Math.sin(t * 1.1) * 0.05); set(r, 'cape', -0.2 - sp * 0.6 - Math.sin(t * 2.4) * 0.08); for (const [q, k] of [['R', 1], ['L', -1]]) { set(r, 'arm' + q, 0.45 + Math.sin(t * 1.5 + k) * 0.14 + sp * 0.3, 0, (0.22 + Math.sin(t * 1.2 + k) * 0.08) * k); set(r, 'fore' + q, 0.7 + Math.sin(t * 1.5 + k * 2) * 0.12); } for (let i = 0; i < 4; i++) set(r, 'c' + i, -0.08 - sp * 0.18 - Math.sin(t * 2.2 - i * 0.7) * 0.1, 0, Math.sin(t * 1.6 - i * 0.6) * 0.08);
  }
  if (kind === 'naga') { // a warrior above, a snake below
    set(r, 'armR', 0.15 - S * 0.1 * sp, 0, 0.12 + Math.sin(t * 1.3) * 0.03); set(r, 'armL', 0.15 + S * 0.1 * sp, 0, -0.12 - Math.sin(t * 1.3) * 0.03); set(r, 'foreR', 0.5); set(r, 'foreL', 0.5); set(r, 'chest', -0.08 - 0.12 * sp + Math.sin(t * 1.5) * 0.02, -Math.sin(w * 0.8) * 0.16 * sp); set(r, 'hips', 0, Math.sin(w * 0.8) * 0.14 * sp); for (let i = 0; i < 6; i++) set(r, 't' + i, 0, Math.sin(t * 1.2 - i * 0.8) * 0.1 + Math.sin(w * 0.8 - 0.6 - i * 0.9) * 0.42 * sp);
  }
  if (kind === 'slug') { const g = Math.sin(t * 2.2 + w); r.off[1] = 0; set(r, 'head', Math.sin(t * 1.3) * 0.08); set(r, 'body', g * 0.03, Math.sin(w * 0.7) * 0.06 * sp); for (let i = 0; i < 4; i++) set(r, 't' + i, 0, Math.sin(t * 0.9 - i) * 0.08 + Math.sin(w * 0.7 - 0.8 - i * 0.9) * 0.22 * sp); }
  if (kind === 'worm') { // rears out of the ground; petals open when it bites
    const n = 7, a = s.atk, k = a ? (a.phase === 'wind' ? a.t : a.phase === 'act' ? 1 : 1 - a.t) : 0, bite = a && a.pose !== 'wdive', lean = 0.06 + 0.1 * sp; for (let i = 0; i < n; i++) set(r, 's' + i, (i > 0 ? -(i < 3 ? lean * 0.6 : lean * 1.9) : 0) + Math.sin(t * 1.3 - i * 0.7) * 0.045, 0, Math.sin(t * 0.9 - i * 0.6) * 0.06);
    const open = 0.22 + Math.sin(t * 1.7) * 0.08 + (bite ? (a.phase === 'act' ? 0.95 - a.t * 0.9 : 0.75 * k) : 0); for (let j = 0; j < 5; j++) { const q = (j / 5) * TAU5 - Math.PI / 2; set(r, 'p' + j, Math.sin(q) * open, 0, -Math.cos(q) * open); }
    if (a && a.pose === 'wdive') r.off[1] = -4.6 * (a.phase === 'wind' ? Math.pow(a.t, 3) : a.phase === 'act' ? 1 - Math.pow(a.t, 0.4) : 0); set(r, 'hole', 0, 0, 0); if (r.lift) r.lift[r.model.ix.hole] = -r.off[1];
  }
  if (kind === 'quad' && r.model.ix.wingR !== undefined) for (const [q, k] of [['R', 1], ['L', -1]]) { const f = s.air ? Math.sin(t * 9) : 0; set(r, 'wing' + q, 0, -0.75 * k, (0.85 + Math.sin(t * 1.3) * 0.05 + f * 0.6) * k); set(r, 'wing2' + q, 0, -0.75 * k, (-0.55 + f * 0.4) * k); }
  if ((kind === 'human' || kind === 'ghost') && r.model.ix.wingR !== undefined) for (const [q, k] of [['R', 1], ['L', -1]]) { set(r, 'wing' + q, 0, (0.7 + Math.sin(t * 1.4) * 0.06) * k, (0.55 + Math.sin(t * 1.4) * 0.08 + (s.air ? Math.sin(t * 9) * 0.6 : 0)) * k); set(r, 'wing2' + q, 0, 0.5 * k, -0.9 * k); }
  if (s.sleep && kind === 'human') { if (s.sleep === 'cross') { set(r, 'armR', 0, 0, 1.52); set(r, 'armL', 0, 0, -1.52); set(r, 'foreR', 0); set(r, 'foreL', 0); set(r, 'head', -0.45, 0, 0.2); } else { r.off[1] = -1.92; set(r, 'armR', 0); set(r, 'armL', 0); } } // on its pole, or in the ground up to its leaves
  if (s.low > 0.01 && kind === 'human') { const k = s.low; add(r, 'legR', 0.75 * k); add(r, 'legL', 0.75 * k); add(r, 'shinR', -1.25 * k); add(r, 'shinL', -1.25 * k); add(r, 'chest', -0.45 * k); add(r, 'head', 0.4 * k); r.off[1] -= 0.2 * k; }
  if (s.look && r.model.ix.head !== undefined && kind !== 'float') add(r, 'head', clamp(s.look[1], -0.7, 0.7), clamp(s.look[0], -0.9, 0.9));
  if (s.guard) attack(r, { pose: 'guard', phase: 'wind', t: 1 });
  if (s.atk) attack(r, s.atk);
  if (s.stagger) { const k = Math.min(1, s.stagger); add(r, 'chest', 0.55 * k); add(r, 'head', -0.5 * k, Math.sin(t * 3) * 0.1 * k); add(r, 'legR', 0.5 * k); add(r, 'shinR', -1.1 * k); add(r, 'legL', -0.1 * k); add(r, 'shinL', -0.9 * k); add(r, 'neck', -0.7 * k); if (kind === 'human') r.off[1] -= 0.18 * k; else r.off[1] -= 0.1 * k; }
  if (s.roll !== undefined && s.roll >= 0) { const k = s.roll; set(r, 'hips', -k * Math.PI * 2); set(r, 'chest', -0.9); set(r, 'head', -0.6); set(r, 'legR', 1.7); set(r, 'legL', 1.7); set(r, 'shinR', -2); set(r, 'shinL', -2); set(r, 'armR', 1.4); set(r, 'armL', 1.4); r.off[1] -= 0.35 * Math.sin(k * Math.PI); }
  if (r.model.motion) sway(r, t);
  r.apply();
}

// Olympus: one long road of the gods above the clouds. The same in every world, built from shapes, any chunk on its own.
import { B, H } from './blocks.js';
import { hash2, Noise, smooth } from './noise.js';
import { gorgoneion, drowned, sunMoon, parthenon, barriers } from './olympus2.js';
import { houseOfHades, brokenHours, throne } from './olympus3.js';
const { sin, cos, PI, hypot, abs, round, floor, ceil, min, max, sqrt, atan2 } = Math, TAU = PI * 2;
export const DECK = 40, ROAD = 27, Z0 = 56, Z1 = -1520, END = -1770;     // the road runs from +z to -z, its middle is x = 0
const mod = (a, n) => ((a % n) + n) % n;

// A drawing frame: a runs right, h up, b towards the front. rot turns the whole building
export class Frame {
  constructor(out, X0, Z0) { this.out = out; this.X0 = X0; this.Z0 = Z0; this.x = this.y = this.z = 0; this.rot = 0; this.lim(); }
  at(x, y, z, rot = 0) { const f = Object.create(Frame.prototype); f.out = this.out; f.X0 = this.X0; f.Z0 = this.Z0; f.x = round(x); f.y = round(y); f.z = round(z); f.rot = rot; f.lim(); return f; }
  // which part of this frame lies in the chunk
  lim() { const x0 = this.X0 - this.x, x1 = x0 + 15, z0 = this.Z0 - this.z, z1 = z0 + 15; [this.a0, this.a1, this.b0, this.b1] = this.rot === 0 ? [x0, x1, z0, z1] : this.rot === 1 ? [z0, z1, -x1, -x0] : this.rot === 2 ? [-x1, -x0, -z1, -z0] : [-z1, -z0, x0, x1]; }
  hit(a0, b0, a1, b1) { return a1 >= this.a0 && a0 <= this.a1 && b1 >= this.b0 && b0 <= this.b1; }
  ix(a, b) { const r = this.rot, x = (r === 0 ? a : r === 1 ? -b : r === 2 ? -a : b) + this.x - this.X0, z = (r === 0 ? b : r === 1 ? a : r === 2 ? -b : -a) + this.z - this.Z0; return x < 0 || z < 0 || x > 15 || z > 15 ? -1 : H * (z + 16 * x); }
  set(a, h, b, id) { const y = h + this.y; if (y < 1 || y >= H) return; const i = this.ix(a, b); if (i >= 0) this.out[i + y] = id; }
  get(a, h, b) { const y = h + this.y, i = this.ix(a, b); return i < 0 || y < 0 || y >= H ? 0 : this.out[i + y]; }
  // every column of a rectangle that lies in this chunk
  cols(a0, b0, a1, b1, f) { a0 = max(ceil(a0), this.a0); a1 = min(floor(a1), this.a1); b0 = max(ceil(b0), this.b0); b1 = min(floor(b1), this.b1); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) f(a, b, this.ix(a, b) + this.y); }
  fill(a0, h0, b0, a1, h1, b1, id) { h0 = max(round(h0), 1 - this.y); h1 = min(round(h1), H - 1 - this.y); const F = typeof id === 'function'; this.cols(a0, b0, a1, b1, (a, b, i) => { for (let h = h0; h <= h1; h++) { const v = F ? id(a, h, b) : id; if (v >= 0) this.out[i + h] = v; } }); }
  disc(ca, cb, R, f) { this.cols(ca - R, cb - R, ca + R, cb + R, (a, b, i) => { const d = hypot(a - ca, b - cb); if (d <= R + 0.3) f(a - ca, b - cb, d, i); }); }
  // round pillars and drums. id may look at the angle and the height
  drum(ca, cb, h0, h1, R, id, hollow = 0) { const F = typeof id === 'function'; this.disc(ca, cb, R, (a, b, d, i) => { if (d < hollow) return; for (let h = max(h0, 1 - this.y); h <= min(h1, H - 1 - this.y); h++) { const v = F ? id(a, h, b, d) : id; if (v >= 0) this.out[i + h] = v; } }); }
  // a limb that gets thinner
  limb(p, q, r0, r1, id) {
    const R = max(r0, r1) + 1, [ax, ay, az] = p, dx = q[0] - ax, dy = q[1] - ay, dz = q[2] - az, L = dx * dx + dy * dy + dz * dz || 1, y0 = max(floor(min(ay, q[1]) - R), 1 - this.y), y1 = min(ceil(max(ay, q[1]) + R), H - 1 - this.y), F = typeof id === 'function';
    this.cols(min(ax, q[0]) - R, min(az, q[2]) - R, max(ax, q[0]) + R, max(az, q[2]) + R, (a, b, i) => { for (let h = y0; h <= y1; h++) { const t = max(0, min(1, ((a - ax) * dx + (h - ay) * dy + (b - az) * dz) / L)), x = ax + dx * t - a, y = ay + dy * t - h, z = az + dz * t - b, r = r0 + (r1 - r0) * t; if (x * x + y * y + z * z <= r * r + 0.2) { const v = F ? id(a, h, b, t) : id; if (v >= 0) this.out[i + h] = v; } } });
  }
  egg(c, r, id, cut) { const [ca, ch, cb] = c, [ra, rh, rb] = r, F = typeof id === 'function'; this.cols(ca - ra, cb - rb, ca + ra, cb + rb, (a, b, i) => { const k = 1.04 - ((a - ca) / ra) ** 2 - ((b - cb) / rb) ** 2; if (k <= 0) return; const v = sqrt(k) * rh; for (let h = max(ceil(ch - v), 1 - this.y); h <= min(floor(ch + v), H - 1 - this.y); h++) { if (cut && cut(a - ca, h - ch, b - cb)) continue; const q = F ? id(a - ca, h - ch, b - cb) : id; if (q >= 0) this.out[i + h] = q; } }); }
  // cloth: a cone with folds
  robe(ca, cb, h0, h1, r0, r1, n, id, dark, o = {}) { const R = max(r0[0], r1[0], r0[1], r1[1]) * 1.16 + 1; this.cols(ca - R, cb - R, ca + R, cb + R, (a, b, i) => { const x = a - ca, z = b - cb, an = atan2(z, x); for (let h = max(round(h0), 1 - this.y); h <= min(round(h1), H - 1 - this.y); h++) { const t = (h - h0) / (h1 - h0), s = sin(an * n + (o.sw ?? 0) * t * 3 + sin(h * 0.13) * 0.4), k = 1 + s * 0.1 * (1 - t * 0.55), ra = (r0[0] + (r1[0] - r0[0]) * t) * k, rb = (r0[1] + (r1[1] - r0[1]) * t) * k; if ((x / ra) ** 2 + (z / rb) ** 2 <= 1) this.out[i + h] = s < -0.42 ? dark : id; } }); }
}

// ================= columns and temples
export function column(F, ca, cb, h0, h1, R, o = {}) {
  const s = o.shaft ?? B.oly_col, g = o.trim ?? B.oly_gold, m = o.stone ?? B.oly_marble, q = ceil(R); if (!F.hit(ca - q - 2, cb - q - 2, ca + q + 2, cb + q + 2)) return;
  F.fill(ca - q - 1, h0, cb - q - 1, ca + q + 1, h0, cb + q + 1, m); F.drum(ca, cb, h0 + 1, h0 + 1, R + 0.8, g);
  F.drum(ca, cb, h0 + 2, h1 - 3, R, R > 2.2 ? (a, h, b, d) => (d > R - 0.75 && mod(round(atan2(b, a) * R * 1.02), 3) === 0 ? B.oly_shade : s) : s);
  if (R > 1.4) { F.drum(ca, cb, h1 - 3, h1 - 3, R + 0.3, g); F.drum(ca, cb, h1 - 2, h1 - 2, R + 0.9, o.cap ?? B.oly_capital); } F.fill(ca - q - 1, h1 - 1, cb - q - 1, ca + q + 1, h1 - 1, cb + q + 1, o.cap ?? B.oly_capital); if (R > 2.2) { for (const k of [-1, 1]) for (const l of [-1, 1]) F.drum(ca + k * (q + 1.4), cb + l * (q + 1.4), h1 - 2, h1 - 1, 0.9, g); } F.fill(ca - q - 1, h1, cb - q - 1, ca + q + 1, h1, cb + q + 1, m);
}
// beam, frieze and cornice round a rectangle, `t` thick
export function entablature(F, w, l, h, t, o = {}) {
  if (!F.hit(-w - 3, -l - 3, w + 3, l + 3)) return h + 7; const ring = (g, y0, y1, id, th = t) => F.cols(-w - g, -l - g, w + g, l + g, (a, b, i) => { if (abs(a) <= w - th && abs(b) <= l - th) return; for (let y = y0; y <= y1; y++) F.out[i + y] = typeof id === 'function' ? id(a, y, b) : id; });
  ring(0, h, h + 1, B.oly_brick); ring(1, h + 2, h + 2, B.oly_gold); ring(0, h + 3, h + 4, (a, y, b) => (y === h + 4 ? B.oly_trig : o.frieze ?? B.oly_trig)); if (o.tall) ring(0, h + 3, h + 4, o.frieze ?? B.oly_relief); ring(1, h + 5, h + 5, B.oly_meander); ring(2, h + 6, h + 6, B.oly_marble); return h + 7;
}
// a gabled roof with its two pediments. The ridge runs along b
export function gable(F, w, l, h, o = {}) {
  const s = o.slope ?? 0.5, top = floor((w + 2) * s), tile = o.tile ?? B.oly_gold_tile; if (!F.hit(-w - 4, -l - 4, w + 4, l + 4)) return h + top;
  F.cols(-w - 2, -l - 2, w + 2, l + 2, (a, b, i) => { const y = h + floor((w + 2 - abs(a)) * s), e = l + 2 - abs(b); for (let k = max(h, y - 1); k <= y; k++) F.out[i + k] = e < 1 ? B.oly_gold : tile; if (e >= 2 && e < 4) for (let k = h; k < y - 1; k++) F.out[i + k] = y - 1 - k < 2 || k === h ? B.oly_marble : B.oly_azure; if (e < 2) for (let k = max(h, y - 2); k < y; k++) F.out[i + k] = B.oly_marble; if (abs(a) < 1 && mod(b, 4) === 0) F.out[i + y + 1] = B.oly_gold; });
  for (const q of [-1, 1]) { // ornaments, and a relief in the triangle
    for (const [a, y, r] of [[0, h + top, 1], [-w - 1, h + 1, 0.7], [w + 1, h + 1, 0.7]]) { const b = q * (l + 1), n = round(w * 0.16 * r) + 2; for (let k = 0; k < n; k++) { const v = round(sin(((k + 0.6) / n) * PI) * n * 0.42); F.fill(a - v, y + k + 1, b, a + v, y + k + 1, b, k === n - 1 || (k + v) % 3 ? B.oly_gold : B.oly_light); } }
    if (!o.plain) { const n = round(w * 0.36); for (let k = -3; k <= 3; k++) { const a = round((k * w) / 4.4), t = floor((w - abs(a)) * s) - 3; if (t < 3) continue; const b = q * l, g = k ? B.oly_statue : B.oly_gold, z = min(t, n + 2); F.fill(a - 1, h + 1, b, a + 1, h + z - 2, b, g); F.fill(a, h + z - 1, b, a, h + z, b, g); F.fill(a - 2, h + max(2, z - 3), b, a + 2, h + max(2, z - 3), b, g); } F.fill(-w + 6, h + 1, q * l, w - 6, h + 1, q * l, B.oly_statue); } }
  return h + top;
}
export function steps(F, w, l, h, n, id = B.oly_marble) { for (let i = 0; i < n; i++) F.fill(-w - (n - i) * 2, h + i, -l - (n - i) * 2, w + (n - i) * 2, h + i, l + (n - i) * 2, i === n - 1 ? id : B.oly_brick); return h + n; }
export function brazier(F, a, h, b, r = 2) { const R = round(r); if (!F.hit(a - R - 1, b - R - 1, a + R + 1, b + R + 1)) return; F.drum(a, b, h, h, R, B.oly_marble); F.drum(a, b, h + 1, h + R + 1, R * 0.4, B.oly_bronze_col); F.drum(a, b, h + R + 2, h + R + 2, R * 0.8, B.oly_bronze); F.drum(a, b, h + R + 3, h + R + 3, R + 0.2, (x, y, z, d) => (d > R - 0.8 ? B.oly_gold : B.oly_ichor)); F.drum(a, b, h + R + 4, h + R + 4, R * 0.7, B.oly_flame); F.drum(a, b, h + R + 5, h + R + 5 + (R >> 1), R * 0.35, B.oly_flame); }
export function cypress(F, a, h, b, n = 22) { if (!F.hit(a - 3, b - 3, a + 3, b + 3)) return; F.fill(a - 2, h, b - 2, a + 2, h, b + 2, (x, y, z) => (max(abs(x - a), abs(z - b)) === 2 ? B.oly_meander_blue : B.oly_grass)); F.fill(a, h + 1, b, a, h + 3, b, B.pine_log); for (let k = 2; k < n; k++) { const t = (k - 2) / (n - 2), r = t < 0.12 ? 1.3 : t < 0.62 ? 2.05 : t < 0.84 ? 1.42 : 1; F.drum(a, b, h + k, h + k, r, B.cypress_leaves); } F.fill(a, h + n, b, a, h + n + 1, b, B.cypress_leaves); }

// ================= colossal statues, S blocks tall, looking towards +b
const ST = () => ({ m: B.oly_statue, d: B.oly_shade, g: B.oly_gold, l: B.oly_light });
function plinth(F, S, w, h, o = {}) { const n = round(h); F.fill(-w - 2, 0, -w - 2, w + 2, 1, w + 2, B.oly_brick); F.fill(-w, 2, -w, w, n - 4, w, (a, y, b) => (max(abs(a), abs(b)) < w - 1 ? B.oly_marble : (abs(a) === w && abs(b) === w) || y < 4 ? B.oly_col : B.oly_brick)); F.fill(-w - 1, n - 3, -w - 1, w + 1, n - 3, w + 1, B.oly_gold); F.fill(-w - 1, n - 2, -w - 1, w + 1, n - 2, w + 1, o.band ?? B.oly_meander); F.fill(-w - 2, n - 1, -w - 2, w + 2, n - 1, w + 2, B.oly_marble); }
export function statue(F, S, kind, o = {}) {
  const c = { ...ST(), ...(o.c ?? {}) }, P = (x, y, z) => [x * S, y * S, z * S], r = (v) => v * S, w = r(0.62); if (!F.hit(-w, -w, w, w)) return; const { m, d, g, l } = c;
  const armor = kind === 'ares' || kind === 'athena', woman = kind === 'athena' || kind === 'nike', beard = kind === 'zeus' || kind === 'poseidon' || kind === 'atlas' || kind === 'hades', long = kind !== 'ares' && kind !== 'hermes';
  const J = { hr: [0.055, 0.5, 0], hl: [-0.055, 0.5, 0], kr: [0.075, 0.27, 0.025], kl: [-0.07, 0.27, 0.05], fr: [0.085, 0.02, -0.005], fl: [-0.1, 0.02, 0.05] };
  if (kind === 'ares' || kind === 'hermes') { J.kl = [-0.085, 0.28, 0.1]; J.fl = [-0.11, 0.02, 0.1]; J.kr = [0.07, 0.27, -0.03]; J.fr = [0.1, 0.02, -0.1]; }
  // legs, then cloth over them
  for (const [h, k, f] of [['hr', 'kr', 'fr'], ['hl', 'kl', 'fl']]) { F.limb(P(...J[h]), P(...J[k]), r(0.058), r(0.038), m); F.limb(P(J[k][0], J[k][1] + 0.01, J[k][2]), P(J[f][0], J[f][1] + 0.03, J[f][2]), r(0.041), r(0.023), m); F.egg(P(J[k][0], J[k][1] - 0.09, J[k][2] - 0.012), [r(0.035), r(0.07), r(0.036)], m); F.limb(P(J[f][0], 0.016, J[f][2] - 0.015), P(J[f][0] * 1.1, 0.012, J[f][2] + 0.07), r(0.024), r(0.02), m); if (armor || kind === 'hermes') { F.limb(P(J[k][0], J[k][1] - 0.02, J[k][2] + 0.012), P(J[f][0], J[f][1] + 0.05, J[f][2] + 0.012), r(0.04), r(0.028), g); } }
  if (long) { F.robe(0, r(0.012), 0, r(0.55), [r(0.165), r(0.135)], [r(0.098), r(0.078)], 13, m, d, { sw: 0.5 }); F.limb(P(-0.12, 0.52, 0.03), P(0.09, 0.3, 0.1), r(0.026), r(0.03), m); F.limb(P(0.09, 0.3, 0.1), P(0.13, 0.1, 0.1), r(0.03), r(0.02), d); }
  else F.robe(0, 0, r(0.4), r(0.545), [r(0.13), r(0.112)], [r(0.088), r(0.068)], armor ? 12 : 9, armor ? g : m, armor ? B.oly_crimson : d);
  // torso
  F.egg(P(0, 0.56, 0), [r(0.085), r(0.075), r(0.062)], m); F.egg(P(0, 0.68, 0), [r(woman ? 0.092 : 0.112), r(0.11), r(0.07)], armor ? g : m); F.limb(P(-0.085, 0.79, 0), P(0.085, 0.79, 0), r(0.046), r(0.046), armor ? g : m); const bare = !woman && !armor;
  if (woman) { F.egg(P(0, 0.725, 0.03), [r(0.09), r(0.07), r(0.052)], armor ? g : m); if (!armor) { F.robe(0, r(0.012), r(0.6), r(0.8), [r(0.1), r(0.078)], [r(0.106), r(0.062)], 15, m, d); F.limb(P(0.1, 0.82, 0.02), P(-0.08, 0.61, 0.075), r(0.018), r(0.02), g); } F.robe(0, 0, r(0.545), r(0.6), [r(0.108), r(0.085)], [r(0.09), r(0.066)], 14, m, d); }
  else { for (const k of [-1, 1]) { F.egg(P(k * 0.047, 0.742, 0.048), [r(0.05), r(0.036), r(0.03)], armor ? g : m); for (let i = 0; i < 3; i++) F.egg(P(k * 0.024, 0.675 - i * 0.034, 0.063 - i * 0.004), [r(0.022), r(0.015), r(0.012)], armor ? g : m); } if (bare) { F.fill(0, r(0.6), r(0.066), 0, r(0.7), r(0.09), (a, h, b) => (F.get(a, h, b) ? d : -1)); } }
  if (armor) { F.fill(-r(0.1), r(0.545), -r(0.09), r(0.1), r(0.565), r(0.09), (a, h, b) => ((a / r(0.1)) ** 2 + (b / r(0.08)) ** 2 < 1.1 ? B.oly_bronze : -1)); F.egg(P(0, 0.735, 0.075), [r(0.03), r(0.034), r(0.016)], kind === 'athena' ? B.oly_verdigris : B.oly_crimson); }
  if (long && !woman) { F.limb(P(0.095, 0.83, -0.02), P(-0.02, 0.7, 0.075), r(0.034), r(0.03), m); F.limb(P(-0.02, 0.7, 0.075), P(-0.105, 0.54, 0.05), r(0.032), r(0.034), d); F.robe(r(0.02), -r(0.05), r(0.12), r(0.82), [r(0.13), r(0.05)], [r(0.11), r(0.035)], 9, m, d); }
  if (kind === 'ares' || kind === 'hermes' || kind === 'athena') F.robe(0, -r(0.075), r(kind === 'hermes' ? 0.42 : 0.1), r(0.82), [r(0.17), r(0.045)], [r(0.115), r(0.03)], 10, kind === 'ares' ? B.oly_crimson : m, kind === 'ares' ? B.cloth_red : d, { sw: 0.8 });
  // arms
  const arm = (s, e, h) => { if (o.arm === s) return F.limb(P(s * 0.125, 0.79, 0), P(s * 0.19, 0.69, 0), r(0.042), r(0.035), m); const S0 = [s * 0.125, 0.79, 0]; F.egg(P(...S0), [r(0.05), r(0.05), r(0.048)], armor ? g : m); F.limb(P(...S0), P(...e), r(0.04), r(0.031), m); F.limb(P(...e), P(...h), r(0.033), r(0.022), m); F.egg(P(...h), [r(0.028), r(0.028), r(0.028)], m); if (armor || kind === 'hermes') { const q = [0, 1, 2].map((i) => e[i] + (h[i] - e[i]) * 0.3), v = [0, 1, 2].map((i) => e[i] + (h[i] - e[i]) * 0.8); F.limb(P(...q), P(...v), r(0.036), r(0.028), g); } };
  const rod = (p, q, w0, id) => F.limb(P(...p), P(...q), max(0.6, r(w0)), max(0.6, r(w0)), id);
  if (kind === 'zeus') { arm(1, [0.25, 0.87, -0.05], [0.29, 1.03, 0.02]); arm(-1, [-0.23, 0.7, 0.05], [-0.31, 0.71, 0.17]); let p = [0.06, 1.12, 0.03]; for (const q of [[0.18, 1.02, 0.03], [0.17, 1.09, 0.03], [0.4, 0.99, 0.02], [0.38, 1.06, 0.02], [0.56, 0.95, 0.02]]) { rod(p, q, 0.019, l); p = q; } }
  if (kind === 'poseidon') { arm(1, [0.22, 0.66, 0.02], [0.27, 0.8, 0.12]); arm(-1, [-0.2, 0.62, -0.02], [-0.23, 0.5, 0.06]); rod([0.27, 0, 0.13], [0.27, 1.12, 0.13], 0.013, g); rod([0.18, 1.1, 0.13], [0.36, 1.1, 0.13], 0.014, g); for (const k of [-0.09, 0, 0.09]) { rod([0.27 + k, 1.1, 0.13], [0.27 + k, 1.25 + (k ? 0 : 0.05), 0.13], 0.013, g); F.limb(P(0.27 + k, 1.24 + (k ? 0 : 0.05), 0.13), P(0.27 + k, 1.3 + (k ? 0 : 0.05), 0.13), r(0.022), 0.4, l); } }
  if (kind === 'athena') { arm(1, [0.22, 0.68, -0.01], [0.27, 0.8, 0.1]); arm(-1, [-0.2, 0.62, -0.01], [-0.23, 0.48, 0.06]); rod([0.27, 0, 0.11], [0.27, 1.18, 0.11], 0.012, B.oly_bronze_col); F.limb(P(0.27, 1.17, 0.11), P(0.27, 1.32, 0.11), r(0.026), 0.4, g); const C = P(-0.27, 0.25, 0.1), R = r(0.215); F.cols(C[0] - R, C[2] - R, C[0] + R, C[2] + R, (a, b, i) => { const z = b - C[2]; for (let h = ceil(C[1] - R); h <= C[1] + R; h++) { const q = hypot(a - C[0], h - C[1]); if (q > R || abs(z - r(0.03) * (1 - (q / R) ** 2)) > max(0.7, r(0.012))) continue; const an = mod(round((atan2(h - C[1], a - C[0]) / TAU) * 16), 2); F.out[i + h] = q > R * 0.86 ? g : q > R * 0.74 ? B.oly_azure : q < R * 0.2 ? l : q < R * 0.3 ? g : an ? B.oly_bronze : g; } }); }
  if (kind === 'ares') { arm(1, [0.24, 0.76, -0.04], [0.3, 0.9, 0.06]); arm(-1, [-0.21, 0.66, 0.05], [-0.19, 0.66, 0.17]); rod([0.34, 0.5, -0.22], [0.26, 1.24, 0.3], 0.014, B.oly_bronze_col); F.limb(P(0.262, 1.23, 0.29), P(0.245, 1.38, 0.4), r(0.03), 0.4, g); const C = P(-0.2, 0.62, 0.21), R = r(0.2); F.cols(C[0] - R, C[2] - 3, C[0] + R, C[2] + r(0.07), (a, b, i) => { for (let h = ceil(C[1] - R); h <= C[1] + R; h++) { const q = hypot(a - C[0], h - C[1]); if (q > R || abs(b - C[2] - r(0.05) * (1 - (q / R) ** 2)) > max(0.8, r(0.013))) continue; const X = a - C[0], Y = h - C[1]; F.out[i + h] = q > R * 0.85 ? g : abs(abs(X) - (R * 0.55 - Y) * 0.5) < R * 0.09 && Y > -R * 0.6 && Y < R * 0.6 ? l : B.oly_crimson; } }); }
  if (kind === 'hermes') { arm(1, [0.23, 0.88, 0], [0.26, 1.04, 0.03]); arm(-1, [-0.21, 0.66, 0], [-0.24, 0.55, 0.12]); rod([0.26, 0.92, 0.03], [0.26, 1.24, 0.03], 0.012, g); for (let i = 0; i <= 16; i++) { const t = i / 16; for (const k of [-1, 1]) F.egg(P(0.26 + k * sin(t * 9) * 0.045, 0.98 + t * 0.2, 0.03), [r(0.013) + 0.5, r(0.013) + 0.5, r(0.013) + 0.5], k > 0 ? g : l); } F.egg(P(0.26, 1.25, 0.03), [r(0.024), r(0.024), r(0.024)], l); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) F.limb(P(0.26 + k * 0.02, 1.215 + i * 0.012, 0.03), P(0.26 + k * (0.13 - i * 0.015), 1.22 + i * 0.03, 0.03), r(0.013), 0.5, m); for (const [f, k] of [[J.fl, -1], [J.fr, 1]]) for (let i = 0; i < 3; i++) F.limb(P(f[0] + k * 0.02, 0.05 + i * 0.012, f[2] - 0.02), P(f[0] + k * 0.05, 0.09 + i * 0.03, f[2] - 0.1), r(0.012), 0.5, g); }
  if (kind === 'atlas') { if (o.reach) { arm(1, [0.27, 0.9, 0.1], [0.3, 1.02, 0.27]); arm(-1, [-0.26, 0.74, 0.12], [-0.27, 0.86, 0.3]); for (const [x, y, z] of [[0.3, 1.02, 0.27], [-0.27, 0.86, 0.3]]) for (let i = -2; i <= 2; i++) { F.limb(P(x + i * 0.013, y, z), P(x + i * 0.02, y + 0.035 - abs(i) * 0.004, z + 0.035), r(0.011), r(0.009), m); F.limb(P(x + i * 0.02, y + 0.035 - abs(i) * 0.004, z + 0.035), P(x + i * 0.021, y + 0.022, z + 0.066), r(0.009), r(0.006), d); } } else arm(1, [0.27, 0.86, 0.02], [0.22, 1.04, 0]); if (!o.reach) arm(-1, [-0.27, 0.86, 0.02], [-0.22, 1.04, 0]); if (o.bare) return head(); const R = r(0.27), y = 1.21; F.egg(P(0, y, -0.02), [R * 0.72, R * 0.72, R * 0.72], (a, h, b) => (sin(a * 0.31 + 1.2) + sin(h * 0.37) + cos(b * 0.29 + a * 0.11) > 0.55 ? B.oly_verdigris : B.oly_azure)); for (const t of [0, 1, 2]) for (let i = 0; i < 260; i++) { const q = (i / 260) * TAU, u = cos(q), v = sin(q), p = t === 0 ? [u, v * 0.3, v * 0.95] : t === 1 ? [u * 0.8, v, u * 0.6] : [v * 0.55, u, -v * 0.83]; F.egg([p[0] * R, r(y) + p[1] * R, r(-0.02) + p[2] * R], [1.2, 1.2, 1.2], i % 13 ? g : l); } }
  if (kind === 'nike') { arm(1, [0.22, 0.87, 0.03], [0.24, 1.05, 0.09]); arm(-1, [-0.23, 0.72, 0.04], [-0.3, 0.8, 0.14]); for (let i = 0; i < 26; i++) { const q = (i / 26) * TAU; F.egg(P(0.24 + cos(q) * 0.075, 1.12 + sin(q) * 0.075, 0.1), [r(0.016) + 0.4, r(0.016) + 0.4, r(0.012) + 0.4], i & 1 ? g : B.olive_leaves); } for (const k of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 8, x0 = 0.05 + t * 0.32, y0 = 0.82 + sin(t * 2.2) * 0.2; F.limb(P(k * x0, y0, -0.09 - t * 0.05), P(k * (x0 + 0.07 + t * 0.11), y0 - 0.3 + t * 0.16, -0.14 - t * 0.07), r(0.03), r(0.014), i & 1 ? m : d); F.limb(P(k * x0, y0 + 0.02, -0.08 - t * 0.05), P(k * (x0 + 0.05), y0 + 0.02, -0.09 - t * 0.05), r(0.026), r(0.024), g); } }
  if (!o.headless) head(); else F.limb(P(0, 0.81, 0), P(0.004, 0.85, 0.004), r(0.036), r(0.03), d);
  function head() {
  F.limb(P(0, 0.81, 0), P(0, 0.88, 0.006), r(0.034), r(0.03), m); const hy = 0.925, HR = [r(0.05), r(0.064), r(0.056)]; F.egg(P(0, hy, 0.006), HR, m); F.egg(P(0, hy - 0.035, 0.024), [r(0.036), r(0.033), r(0.036)], m); F.limb(P(0, hy + 0.012, 0.062), P(0, hy - 0.012, 0.074), r(0.008), r(0.012), m);
  for (const k of [-1, 1]) { F.egg(P(k * 0.021, hy + 0.008, 0.058), [r(0.012), r(0.009), r(0.012)], S > 40 ? l : d); F.limb(P(k * 0.008, hy + 0.022, 0.062), P(k * 0.036, hy + 0.024, 0.052), r(0.009), r(0.008), m); } if (S > 40) F.fill(-r(0.014), r(hy - 0.031), r(0.055), r(0.014), r(hy - 0.031), r(0.075), (a, h, b) => (F.get(a, h, b) ? d : -1));
  if (beard) { for (let i = -3; i <= 3; i++) F.limb(P(i * 0.012, hy - 0.03, 0.045 - abs(i) * 0.006), P(i * 0.009, hy - 0.115 + abs(i) * 0.012, 0.055), r(0.017), r(0.009), i & 1 ? d : m); }
  if (kind === 'ares' || kind === 'athena') { F.egg(P(0, hy + 0.012, 0), [r(0.064), r(0.07), r(0.068)], g, (a, h, b) => b > r(0.018) && h < r(0.012) && abs(a) < r(kind === 'ares' ? 0.034 : 0.05)); if (kind === 'ares') F.fill(-1, r(hy - 0.03), r(0.066), 1, r(hy + 0.05), r(0.076), g); const cr = kind === 'ares' ? [B.cloth_red, B.oly_crimson] : [B.oly_azure, B.cloth_blue]; for (let i = 0; i <= 30; i++) { const t = i / 30, q = -0.5 + t * 3.5, R = 0.082; F.limb(P(0, hy + 0.012 + sin(q + 0.6) * R, 0.0 + cos(q + 0.6) * R), P(0, hy + 0.012 + sin(q + 0.6) * (R + 0.055), cos(q + 0.6) * (R + 0.055)), max(0.8, r(0.013)), max(0.8, r(0.013)), cr[(i >> 1) & 1]); } }
  else if (kind === 'hermes') { F.egg(P(0, hy + 0.035, 0), [r(0.064), r(0.05), r(0.07)], g, (a, h) => h < -r(0.012)); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) F.limb(P(k * 0.055, hy + 0.03 + i * 0.012, 0), P(k * (0.12 + i * 0.012), hy + 0.05 + i * 0.03, -0.05), r(0.014), 0.5, m); }
  else { for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU; if (sin(q) > 0.75) continue; F.limb(P(cos(q) * 0.045, hy + 0.05, sin(q) * 0.045), P(cos(q) * 0.056, hy - (sin(q) < 0.2 ? 0.05 : 0.0), sin(q) * 0.058), r(0.019), r(0.015), i & 1 ? d : m); } F.egg(P(0, hy + 0.045, 0), [r(0.052), r(0.03), r(0.055)], m); for (let i = 0; i < 22; i++) { const q = (i / 22) * TAU; F.egg(P(cos(q) * 0.057, hy + 0.043, 0.004 + sin(q) * 0.06), [r(0.011) + 0.35, r(0.013) + 0.35, r(0.011) + 0.35], g); if (kind !== 'nike' && kind !== 'atlas' && i % 2 === 0) F.limb(P(cos(q) * 0.058, hy + 0.045, sin(q) * 0.061), P(cos(q) * 0.074, hy + 0.082, sin(q) * 0.078), r(0.008), 0.4, g); } }
  }
}

// ================= the road
const STATUES = [[-34, 1, 'athena'], [-34, -1, 'poseidon'], [-330, 1, 'nike'], [-330, -1, 'atlas'], [-655, -1, 'zeus'], [-925, -1, 'nike'], [-1240, -1, 'hermes']];
// what stands where. A temple's front looks at the road. r: arena radius, out: where you wait
export const TEMPLES = {
  talos: { name: 'The Bronze Gate', god: 'talos', x: 0, z: -196, rot: 0, r: 33, y: DECK + 1, out: [4, -141], hearth: [15, -141] },
  ares: { name: 'The Colosseum of Ares', god: 'ares', x: 104, z: -470, rot: 1, r: 31, y: DECK + 1, out: [12, -456], hearth: [22, -456], gate: -556 },
  medusa: { name: 'The Garden of Medusa', god: 'medusa', x: 104, z: -644, rot: 1, r: 31, y: DECK + 1, out: [12, -630], hearth: [22, -630], gate: -716 },
  poseidon: { name: 'The Drowned Hall of Poseidon', god: 'poseidon', x: -104, z: -800, rot: 3, r: 33, y: DECK + 1, out: [-12, -786], hearth: [-22, -786], gate: -884 },
  apollo: { name: 'The Temple of Sun and Moon', god: 'apollo', x: 104, z: -936, rot: 1, r: 34, y: DECK + 1, out: [12, -920], hearth: [22, -920], gate: -980 },
  athena: { name: 'The Great Parthenon', god: 'athena', x: 0, z: -1078, rot: 0, r: 34, y: DECK + 1, out: [10, -988], hearth: [22, -988], gate: -1150 },
  hades: { name: 'The House of Hades', god: 'hades', x: 104, z: -1230, rot: 1, r: 34, y: DECK + 1, out: [12, -1214], hearth: [22, -1214], gate: -1302 },
  kronos: { name: 'The Broken Hours', god: 'kronos', x: 0, z: -1398, rot: 0, r: 36, y: DECK + 1, out: [10, -1314], hearth: [22, -1314], gate: -1478 },
  zeus: { name: 'The Throne of Zeus', god: 'zeus', x: 0, z: -1640, rot: 0, r: 38, y: DECK + 31, out: [8, -1590], hearth: [19, -1590] },
};
const near = (z, l) => l.some(([a, b]) => z >= a && z <= b);
const GAPS = [[-242, -146], [-498, -442], [-560, -552], [-672, -616], [-720, -712], [-828, -772], [-888, -880], [-964, -908], [-1156, -980], [-1258, -1202], [-1480, -1296], [-1800, -1504], [30, 90]];           // no colonnade here
function road(F) {
  const X0 = F.X0, Zc = F.Z0; if (X0 > ROAD + 6 || X0 + 15 < -ROAD - 6 || Zc > Z0 || Zc + 15 < Z1) return;
  F.cols(-ROAD - 3, Z1, ROAD + 3, Z0, (x, z, i) => {
    const o = F.out, a = abs(x), D = DECK, s = mod(z, 40), pier = s < 9, t = s - 24.5, arch = pier ? 0 : D - 7 - (15.5 - sqrt(max(0, 240 - t * t))) * 1.35;   // round arches carry it over the clouds
    if (a <= ROAD) { for (let y = pier ? 1 : max(1, ceil(arch)); y < D; y++) o[i + y] = a >= ROAD - 1 ? (y >= D - 3 ? (y === D - 2 ? B.oly_meander : B.oly_marble) : !pier && y < arch + 2 ? B.oly_gold : B.oly_brick) : B.oly_brick; if (pier && a > ROAD - 5) for (let y = 1; y < D - 4; y++) if (a === ROAD && (s === 0 || s === 8)) o[i + y] = B.oly_col; }
    if (pier && a > ROAD && a <= ROAD + 2) for (let y = 1; y < D - 6 - (a - ROAD) * 2; y++) o[i + y] = B.oly_brick; if (a === ROAD + 1) { o[i + D - 1] = B.oly_marble; o[i + D - 4] = B.oly_marble; } if (a > ROAD) { if (a === ROAD + 1) o[i + D] = B.oly_marble; return; }
    // the pavement
    const m = mod(z, 20), q = mod(x + z, 8) === 0 || mod(x - z, 8) === 0; let id = a < 3 ? ((abs(m - 10) + a) < 4 ? B.oly_mosaic_sun : B.oly_mosaic) : a === 3 ? B.oly_gold : a === 4 ? B.oly_meander : a < 13 ? (a === 12 ? B.oly_gold : q ? B.oly_floor2 : B.oly_floor) : a === 13 ? B.oly_meander_blue : a < 17 ? (a > 13 ? B.oly_floor : 0) : B.oly_brick;
    if (m === 0 && a < 13 && a > 4) id = B.oly_mosaic; o[i + D] = id; if (a > 16 && a < 20 && !near(z, GAPS)) { o[i + D] = a === 18 ? B.water : B.oly_marble; o[i + D - 1] = B.oly_mosaic; if (a !== 18) o[i + D + 1] = B.oly_slab; } if (a >= 21) o[i + D + 1] = a === 21 ? B.oly_slab : B.oly_floor; if (a === ROAD) { o[i + D + 2] = m % 2 ? 0 : B.oly_col; o[i + D + 2] = B.oly_col; o[i + D + 3] = B.oly_marble; }
  });
  // colonnades on both sides, with vases and small bronzes on the roof line
  const z0 = floor((Zc - 12) / 10) * 10; for (let z = z0; z <= Zc + 28; z += 10) { if (z > 48 || z < Z1 + 8) continue; for (const k of [-1, 1]) {
    const open = near(z, GAPS); if (!open) { column(F, k * 24, z, DECK + 2, DECK + 21, 1.6); if (mod(z + k * 20, 80) === 20) { const G = F.at(k * 24, DECK + 28, z, k > 0 ? 1 : 3); G.fill(-4, 0, -4, 4, 2, 4, (a, y) => (y === 1 ? B.oly_meander : B.oly_marble)); statue(G.at(k * 24, DECK + 31, z, k > 0 ? 1 : 3), 26, ['athena', 'nike', 'hermes', 'ares', 'poseidon'][mod(floor(z / 80) * 2 + (k > 0 ? 1 : 0), 5)], { c: { m: B.oly_bronze, d: B.oly_verdigris, g: B.oly_gold, l: B.oly_light } }); } else if (mod(z, 20) === 0) { F.drum(k * 24, z, DECK + 28, DECK + 28, 1.3, B.oly_marble); F.drum(k * 24, z, DECK + 29, DECK + 30, 1.6, B.oly_gold); F.drum(k * 24, z, DECK + 31, DECK + 31, 1, B.oly_flame); } }
    if (mod(z, 40) === 20 && !open) brazier(F, k * 15, DECK + 1, z, 1.6); if (mod(z, 40) === 0 && !open) cypress(F, k * 15, DECK + 1, z, 21); } }
  F.cols(-27, Z1 + 6, 27, 50, (x, z, i) => { const a = abs(x); if (a < 21 || near(z, GAPS.map(([p, q]) => [p + 6, q - 6]))) return; const o = F.out, D = DECK; for (let y = 22; y <= 27; y++) { const g = y === 27 ? 0 : y === 26 ? 0 : 1; if (a < 21 + g || a > 27 - g) continue; o[i + D + y] = y < 24 ? B.oly_brick : y === 24 ? B.oly_trig : y === 25 ? B.oly_relief : y === 26 ? B.oly_gold : B.oly_marble; } if (a > 21 && a < 27) o[i + D + 22] = B.oly_coffer; });
}
// colossi beside the road, standing on towers that rise out of the clouds
function colossi(F) { for (const [z, k, kind] of STATUES) { const x = k * 56; if (!F.hit(x - 62, z - 62, x + 62, z + 62)) continue; const G = F.at(x, 1, z, k > 0 ? 1 : 3); plinth(G, 0, 17, DECK + 6, {}); statue(F.at(x, DECK + 7, z, k > 0 ? 1 : 3), 92, kind); } }

// ---- the square where you arrive
function arrival(F) {
  if (!F.hit(-58, -10, 58, 90)) return; const D = DECK, cz = 34, R = 46;
  F.drum(0, cz, 1, D - 1, R, (a, y, b, d) => { const n = mod(round((atan2(b, a) / TAU) * 32 * 9), 9); return d < R - 5 ? (y > D - 6 ? B.oly_brick : -1) : y === D - 2 ? B.oly_meander : y === D - 4 ? B.oly_gold : d > R - 1.2 && n > 2 && n < 8 && y < D - 8 && y > 4 ? -1 : d > R - 1.2 && n < 2 ? B.oly_col : B.oly_brick; });
  F.disc(0, cz, R, (a, b, d, i) => { const an = atan2(b, a), ray = cos(an * 16); F.out[i + D] = d < 5 ? B.oly_mosaic_sun : d < 6.2 ? B.oly_gold : d < 20 ? (ray > 0.35 - (20 - d) * 0.03 ? B.oly_floor2 : B.oly_mosaic) : d < 21.4 ? B.oly_gold : d < 23 ? B.oly_meander_blue : d < 38 ? (mod(round(d), 5) === 0 || abs(sin(an * 12)) * d < 1 ? B.oly_floor2 : B.oly_floor) : d < 39.4 ? B.oly_meander : B.oly_brick; });
  for (let k = 0; k < 28; k++) { const q = (k / 28) * TAU + TAU / 56, x = round(cos(q) * 42), z = round(cz + sin(q) * 42); if (abs(x) < 25 && z < cz) continue; column(F, x, z, D + 1, D + 20, 1.6); }
  F.disc(0, cz, R, (a, b, d, i) => { if (d < 39 || d > 45.2 || (abs(a) < 25 && b < 0)) return; const o = F.out; for (let y = 21; y <= 26; y++) { if ((y < 25 && (d < 40 || d > 44.4))) continue; o[i + D + y] = y < 23 ? B.oly_brick : y === 23 ? B.oly_trig : y === 24 ? B.oly_relief : y === 25 ? B.oly_gold : B.oly_marble; } });
  // the fire that was stolen: a hearth under a small round temple is where Prometheus waits
}
// the little round temple with the stolen fire: one stands outside every arena
export function hearth(F, x, z, y) { if (!F.hit(x - 8, z - 8, x + 8, z + 8)) return; F.drum(x, z, y, y, 6.4, B.oly_brick); F.drum(x, z, y, y, 5.4, (a, h, b, d) => (d < 2 ? B.oly_ichor : d < 3 ? B.oly_gold : B.oly_floor)); for (let k = 0; k < 8; k++) { const q = (k / 8) * TAU + PI / 8; F.fill(x + round(cos(q) * 5), y + 1, z + round(sin(q) * 5), x + round(cos(q) * 5), y + 8, z + round(sin(q) * 5), B.oly_col); F.set(x + round(cos(q) * 5), y + 8, z + round(sin(q) * 5), B.oly_capital); } F.drum(x, z, y + 9, y + 9, 6.2, (a, h, b, d) => (d > 5.2 ? B.oly_meander : B.oly_coffer)); for (let j = 0; j < 5; j++) F.drum(x, z, y + 10 + j, y + 10 + j, sqrt(33 - j * j * 1.3), (a, h, b, d) => (d > sqrt(33 - j * j * 1.3) - 1.9 ? B.oly_gold_tile : -1)); F.fill(x, y + 15, z, x, y + 17, z, B.oly_gold); F.set(x, y + 18, z, B.oly_flame); F.drum(x, z, y + 1, y + 1, 1.6, B.oly_bronze); F.drum(x, z, y + 2, y + 2, 1.2, B.oly_flame); }

// ---- Talos: a fortress of bronze across the road
function bronzeGate(F0, open) {
  const T = TEMPLES.talos, F = F0.at(T.x, DECK, T.z, 0); if (!F.hit(-74, -62, 74, 62)) return; const R = 45;
  F.drum(0, 0, 1 - DECK, -1, R + 3, (a, y, b, d) => { const q = mod(round((atan2(b, a) / TAU) * 24 * 12), 12), Y = y + DECK; return d < R - 3 ? (Y > 30 ? B.oly_brick : -1) : Y > 36 ? (Y === 38 ? B.oly_meander : B.oly_marble) : q < 3 ? B.oly_bronze_col : Y > 30 || Y < 5 ? B.oly_brick : d > R + 1.4 ? -1 : B.oly_brick; });
  // the forge yard, with rivers of ichor in the floor
  F.disc(0, 0, R + 3, (a, b, d, i) => { const o = F.out, an = atan2(b, a), sp = abs(sin(an * 4)) * d; o[i] = d < 7 ? (d < 4 ? B.oly_ichor : B.oly_bronze_rivet) : abs(d - 20) < 0.8 ? B.oly_ichor : d > 7 && d < 20 && sp < 0.8 ? B.oly_ichor : abs(d - 20) < 2.2 || (d < 20 && sp < 2.2) ? B.oly_bronze_rivet : abs(d - 32) < 1 ? B.oly_meander : mod(round(d), 6) === 0 ? B.oly_bronze : B.oly_floor; if (d < 3.4) o[i + 1] = B.oly_bronze_rivet; for (let y = 1; y < 110; y++) if (d < R - 9 && !(d < 3.4 && y === 1)) o[i + y] = 0; });
  // the ring wall: bronze below, arches above, statues of automata between them
  F.disc(0, 0, R + 3, (a, b, d, i) => { if (d < R - 8.4 || (abs(a) < 12 && b !== 0 && abs(b) > 20)) return; const o = F.out, an = (atan2(b, a) / TAU) * 32, q = abs(an - round(an)) * (TAU * R / 32), pil = q > 3.1; for (let y = 1; y <= 38; y++) { const lv = y > 20 ? y - 20 : y, op = !pil && lv > 3 && lv < 13 + sqrt(max(0, 9.6 - q * q)) - 3; if (op && d < R - 4.5) { if (y > 20 && lv === 4 && d > R - 7) o[i + y] = B.oly_marble; continue; } o[i + y] = y === 19 || y === 37 ? B.oly_gold : y === 20 ? B.oly_meander : y === 38 ? B.oly_marble : pil && (d < R - 7.4 || d > R + 1.6) ? B.oly_bronze_col : lv < 3 ? B.oly_bronze_rivet : op ? (y < 20 && d < R - 3.4 ? B.oly_ichor : B.oly_bronze) : B.oly_brick; } if (mod(round(an * 4), 4) < 2 && (d > R + 1.6 || d < R - 7.4)) { o[i + 39] = o[i + 40] = B.oly_bronze_rivet; } });
  // two gatehouses: the one you enter by, and the great doors behind him
  for (const [zb, big, s] of [[44, 0, 1], [-46, 1, -1]]) {
    const G = F.at(0, DECK, T.z + zb, s > 0 ? 0 : 0), w = big ? 14 : 9, hh = big ? 58 : 27, W = big ? 40 : 26, Ht = big ? 80 : 44, dp = big ? 9 : 6;
    G.fill(-W, 0, -dp, W, Ht, dp, (a, y, b) => { const q = abs(a), op = q <= w && y > 0 && y < hh + sqrt(max(0, w * w - q * q)), ed = q <= w + 3 && y < hh + sqrt(max(0, (w + 3) ** 2 - q * q)); if (op) return y > 0 && abs(b) > 0 ? 0 : -1; const f = abs(b) === dp; if (ed) return f || abs(b) > dp - 2 ? (mod(y, 6) < 2 && q > w + 1 ? B.oly_bronze_rivet : B.oly_gold) : B.oly_bronze; if (q > W - 11) return mod(y, 20) === 19 ? B.oly_gold : mod(y, 20) === 0 ? B.oly_meander : y < 6 ? B.oly_bronze_rivet : B.oly_brick; if (y > Ht - 7) return y === Ht - 6 ? B.oly_gold : y === Ht - 5 ? B.oly_meander : y > Ht - 3 ? B.oly_marble : B.oly_relief; return mod(y, 14) === 0 ? B.oly_bronze_rivet : B.oly_bronze; });
    for (const k of [-1, 1]) { // towers
      const X = k * (W - 5), r = big ? 11 : 8, th = big ? 118 : 60; G.drum(X, 0, 0, th, r, (a, y, b, d) => (d < r - 3 && y < th - 1 ? -1 : y < 5 ? B.oly_bronze_rivet : mod(y, 24) === 22 ? B.oly_gold : mod(y, 24) === 23 ? B.oly_meander : mod(round(atan2(b, a) * r), 5) === 0 ? B.oly_bronze_col : mod(y, 24) > 8 && mod(y, 24) < 17 && mod(round((atan2(b, a) / TAU) * 32), 4) === 0 && d > r - 1.5 ? B.oly_ichor : B.oly_brick)); G.drum(X, 0, th + 1, th + 1, r + 2, B.oly_marble); G.drum(X, 0, th + 2, th + 2, r + 1.4, B.oly_gold);
      for (let q = 0; q < 10; q++) { const an = (q / 10) * TAU; G.fill(X + round(cos(an) * r), th + 3, round(sin(an) * r), X + round(cos(an) * r), th + 9, round(sin(an) * r), B.oly_bronze_col); } G.drum(X, 0, th + 3, th + 7, r * 0.55, (a, y, b, d) => (y > th + 5 ? B.oly_flame : B.oly_bronze)); G.drum(X, 0, th + 10, th + 10, r + 1.6, B.oly_gold); for (let j = 0; j < r; j++) G.drum(X, 0, th + 11 + j, th + 11 + j, sqrt(max(0.5, (r + 0.6) ** 2 - (j * 1.02) ** 2)), (a, y, b, d) => (mod(round((atan2(b, a) / TAU) * 24), 3) === 0 ? B.oly_gold : B.oly_bronze)); G.fill(X, th + 11 + r, 0, X, th + 20 + r, 0, B.oly_gold);
    }
    if (big) { // the great doors, cast with a sun and studs. They open when Talos falls
      if (!open) G.fill(-w, 1, 0, w, hh + w, 0, (a, y) => { const q = abs(a); if (y >= hh + sqrt(max(0, w * w - q * q))) return -1; const d = hypot(a, y - 34), an = atan2(y - 34, a); return q === 0 ? B.oly_shade : d < 4 ? B.oly_ichor : d < 5.4 ? B.oly_gold : d < 11 && cos(an * 12) > 0.1 + d * 0.05 ? B.oly_gold : abs(d - 12.4) < 0.7 ? B.oly_gold : mod(y, 8) === 0 || q === w ? B.oly_bronze_rivet : mod(y, 8) === 4 && mod(q, 4) === 2 ? B.oly_gold : B.oly_verdigris; });
      // above the doors: four bronze horses pull the sun
      for (let i = 0; i < 4; i++) { const x = -13.5 + i * 9, y = Ht + 1, m = B.oly_gold, e = B.oly_bronze; G.egg([x, y + 9, 1], [2.6, 3.2, 5.6], m); G.limb([x, y + 11, 5], [x, y + 18, 8.6], 2.4, 1.6, m); G.limb([x, y + 18, 8.6], [x, y + 16.4, 13], 1.7, 1.1, m); G.limb([x, y + 12, 3.4], [x, y + 20, 7], 0.8, 0.8, e); for (const s2 of [-1, 1]) { G.limb([x + s2 * 1.6, y + 8, 5], [x + s2 * 1.8, y + 6.6, 10], 1.2, 0.8, m); G.limb([x + s2 * 1.8, y + 6.6, 10], [x + s2 * 1.8, y + 3, 9], 0.8, 0.8, e); G.limb([x + s2 * 1.6, y + 8, -3.6], [x + s2 * 1.6, y, -5], 1.4, 0.9, m); } G.limb([x, y + 10, -4.6], [x, y + 5, -8], 1, 0.5, e); } G.fill(-6, Ht + 3, -8, 6, Ht + 8, -6, (a, y) => (abs(a) === 6 || y === Ht + 8 ? B.oly_gold : B.oly_bronze)); G.egg([0, Ht + 24, -7], [9, 9, 2.2], B.oly_light); for (let i = 0; i < 16; i++) { const q = (i / 16) * TAU; G.limb([cos(q) * 10.5, Ht + 24 + sin(q) * 10.5, -7], [cos(q) * (i & 1 ? 14 : 18), Ht + 24 + sin(q) * (i & 1 ? 14 : 18), -7], 1.3, 0.5, B.oly_gold); }
    }
  }
  // bronze bulls that breathe fire, either side of the way in
  for (const k of [-1, 1]) { const G = F.at(k * 36, DECK + 1, T.z + 62 - 4, 0); if (!G.hit(-14, -16, 14, 16)) continue; G.fill(-7, -40, -13, 7, -1, 13, (a, y) => (y > -4 ? (y === -2 ? B.oly_meander : B.oly_marble) : B.oly_brick)); G.fill(-6, 0, -12, 6, 4, 12, B.oly_marble); const m = B.oly_bronze, y = 5; G.egg([0, y + 10, 0], [5.2, 5.6, 9.6], m); G.egg([0, y + 13, 6], [5.4, 6, 5], m); G.egg([0, y + 14, 12.4], [3.4, 3.6, 4], m); G.fill(-1, y + 12, 16, 1, y + 13, 16, B.oly_ichor); for (const s of [-1, 1]) { G.limb([s * 2.6, y + 17, 12], [s * 7, y + 19, 13], 1.3, 1, B.oly_gold); G.limb([s * 7, y + 19, 13], [s * 7.6, y + 24, 14.6], 1, 0.4, B.oly_gold); G.set(s * 3, y + 15, 14, B.oly_ichor); for (const b of [6, -6]) { G.limb([s * 3, y + 8, b], [s * 3.2, y, b], 1.8, 1.3, m); } } G.limb([0, y + 12, -9], [0, y + 4, -11.6], 0.8, 0.8, B.oly_gold); }
}

// ---- Ares: an amphitheatre with the god himself looking over the wall
function colosseum(F0) {
  const T = TEMPLES.ares, F = F0.at(T.x, DECK, T.z, T.rot); if (!F.hit(-84, -118, 84, 100)) return; const R = 66, A = T.r + 2;
  F.drum(0, 0, 1 - DECK, 0, R + 9, (a, y, b, d) => { const q = mod(round((atan2(b, a) / TAU) * 40 * 12), 12), Y = y + DECK; return Y === DECK ? (d > R + 7 ? B.oly_marble : mod(round(d), 6) === 0 || abs(sin(atan2(b, a) * 20)) * d < 1 ? B.oly_floor2 : B.oly_floor) : d < R + 4 ? (Y > 32 ? B.oly_brick : -1) : Y > 36 ? (Y === 38 ? B.oly_meander : B.oly_marble) : q < 3 ? B.oly_col : Y > 30 || Y < 5 ? B.oly_brick : d > R + 7.4 ? -1 : B.oly_brick; });
  F.disc(0, 0, R, (a, b, d, i) => {
    const o = F.out, an = (atan2(b, a) / TAU) * 40, k = round(an), q = abs(an - k) * ((TAU * R) / 40), pil = q > 3.3, way = b > 0 && abs(a) <= 7, blood = B.oly_sand_red;
    if (d <= A) { const s = min(abs(a * 0.9 + b * 0.44), abs(a * 0.9 - b * 0.44)); o[i] = d < 9 && d > 7.4 ? B.oly_crimson : d < 12 && s < 1 && b < 6 ? blood : hash2(a + 900, b + 900, 5) % 23 === 0 ? blood : B.oly_sand; return; }
    // the seats
    if (d < R - 13) { const h = min(33, 6 + floor((d - A) * 1.35)), st = mod(round(an * 5), 25) === 0; for (let y = 1; y <= h; y++) o[i + y] = way && y < 13 + sqrt(max(0, 49 - a * a)) ? 0 : y === h && d > A + 1.4 ? (st ? B.oly_floor2 : mod(floor(d), 2) ? B.oly_marble : B.oly_brick) : d < A + 1.2 ? (y === h ? B.oly_gold : y === h - 1 ? B.oly_meander : y < 3 ? B.oly_bronze_rivet : B.oly_crimson) : B.oly_brick; return; }
    // the outer ring: four storeys, three of arches
    for (let y = 1; y <= 50; y++) { const lv = y > 44 ? 9 : floor((y - 1) / 13), h = (y - 1) - lv * 13, op = lv < 3 && !pil && h > 0 && h < 6 + sqrt(max(0, 11 - q * q)); if (way && y < 16 + sqrt(max(0, 49 - a * a))) { o[i + y] = 0; continue; }
      if (op) { if (d > R - 4.6 || d < R - 9) continue; o[i + y] = d < R - 8.4 ? 0 : d > R - 5.6 ? (lv === 1 ? B.oly_crimson : lv === 2 ? B.oly_azure : h > 6 ? B.oly_shade : B.oly_black) : B.oly_brick; continue; }
      const f = d > R - 1.2; o[i + y] = lv === 9 ? (y === 46 ? B.oly_gold : y === 45 ? B.oly_meander : B.oly_marble) : h === 12 ? B.oly_marble : h === 11 ? (lv & 1 ? B.oly_gold : B.oly_trig) : pil && f && q > 3.9 ? (h === 10 ? B.oly_capital : B.oly_col) : h === 0 ? B.oly_marble : lv === 3 && !pil && f && h > 2 && h < 9 && q < 2.4 ? (hypot(q, h - 5.5) < 2.4 ? B.oly_gold : B.oly_brick) : B.oly_brick; if (pil && !f && q <= 3.9 && lv < 3 && d < R - 8 && h > 0 && h < 9) o[i + y] = B.oly_brick; }
    for (let y = 51; y <= 53; y++) if (mod(round(an * 4), 4) < 2 && d > R - 1.4) o[i + y] = B.oly_marble;
  });
  // bronze warriors in the second row of arches, awnings on masts above the seats
  for (let k = 0; k < 40; k++) { const q = (k / 40) * TAU, a = cos(q), b = sin(q), way = b > 0 && abs(a * R) < 9; if (!way) { const x = round(a * (R - 2.6)), z = round(b * (R - 2.6)); if (F.hit(x - 3, z - 3, x + 3, z + 3)) { F.fill(x - 1, 15, z - 1, x + 1, 15, z + 1, B.oly_gold); F.fill(x, 16, z, x, 19, z, B.oly_bronze); F.fill(x - (abs(b) > 0.7 ? 1 : 0), 18, z - (abs(b) > 0.7 ? 0 : 1), x + (abs(b) > 0.7 ? 1 : 0), 18, z + (abs(b) > 0.7 ? 0 : 1), B.oly_bronze); F.set(x, 20, z, B.oly_gold); F.set(x, 21, z, B.cloth_red); } } const q2 = ((k + 0.5) / 40) * TAU; F.limb([cos(q2) * (R - 1), 46, sin(q2) * (R - 1)], [cos(q2) * (R - 1), 66, sin(q2) * (R - 1)], 0.6, 0.6, B.oly_bronze_col); F.set(round(cos(q2) * (R - 1)), 67, round(sin(q2) * (R - 1)), B.oly_gold); }
  F.disc(0, 0, R + 1, (a, b, d, i) => { if (d < 41 || d > R - 0.8 || (b < 0 && abs(a) < 20)) return; const an = (atan2(b, a) / TAU) * 40, k = mod(floor(an), 40), u = an - floor(an); if (k % 5 === 4 || u < 0.07 || u > 0.93) return; const sag = sin(((d - 41) / (R - 42)) * PI) * 5 + sin(u * PI) * 1.4, y = round(53 + ((d - 41) / (R - 42)) * 11 - sag); F.out[i + y] = d < 43 || d > R - 3 ? B.cloth_yellow : k % 2 ? B.cloth_white : B.cloth_red; });
  // the way in: a triumphal front with two bronze guards
  { const G = F.at(T.x - R - 0, DECK, T.z, T.rot); G.fill(-15, 1, -5, 15, 34, 3, (a, y) => (abs(a) <= 7 && y < 16 + sqrt(max(0, 49 - a * a)) ? 0 : abs(a) <= 9 && y < 16 + sqrt(max(0, 81 - a * a)) ? B.oly_gold : y > 28 ? (y === 29 ? B.oly_gold : y < 32 ? B.oly_relief : y === 32 ? B.oly_meander : B.oly_marble) : abs(a) > 12 ? B.oly_col : y < 3 ? B.oly_marble : B.oly_crimson)); const P = F.at(T.x - R + 1, DECK + 35, T.z, T.rot); gable(P, 15, 5, 0, { plain: 1 }); for (const k of [-1, 1]) { const S = F.at(T.x - R - 2, DECK + 1, T.z + k * 25, T.rot); S.fill(-6, 0, -6, 6, 7, 6, (a, y, b) => (y === 7 ? B.oly_marble : y === 6 ? B.oly_gold : y === 5 ? B.oly_meander : B.oly_brick)); statue(S.at(S.x, S.y + 8, S.z, T.rot), 38, 'ares', { c: { m: B.oly_bronze, d: B.oly_verdigris, l: B.oly_ichor } }); } }
  // swords left standing in the sand
  for (const [a, b, s, l] of [[-21, -14, 1, 15], [20, -18, -1, 18], [23, 9, 1, 12], [-24, 10, -1, 13]]) { F.limb([a, 1, b], [a + s * 1.6, l, b], 1, 1, B.oly_bronze); F.limb([a + s * 1.6 - 3.4, l, b], [a + s * 1.6 + 3.4, l + 0.4, b], 0.8, 0.8, B.oly_gold); F.limb([a + s * 1.6, l, b], [a + s * 2, l + 4, b], 0.7, 0.7, B.oly_crimson); }
  // the god
  { const G = F.at(T.x + R + 24, DECK - 6, T.z, T.rot); G.fill(-26, 6 - DECK + 1, -20, 26, 0, 22, (a, y) => (y > -4 ? (y === -2 ? B.oly_meander : B.oly_marble) : mod(a, 9) < 2 ? B.oly_col : B.oly_brick)); statue(F.at(T.x + R + 24, DECK - 5, T.z, T.rot), 116, 'ares', { c: { l: B.oly_ichor } }); }
}

// ================= the mountains on both sides, and what the Titans built into them
const N1 = new Noise(7741), N2 = new Noise(911);
const TITANS = [[-104, -1], [-548, -1], [-800, 1], [-1165, -1]];              // half sunk in the clouds, reaching for the road
const NICHES = [[-20, 1, 'atlas', {}], [-262, -1, 'hades', { headless: 1 }], [-300, 1, 'poseidon', { arm: 1 }], [-425, -1, 'atlas', {}], [-705, -1, 'athena', { arm: -1 }], [-880, 1, 'zeus', { arm: 1 }], [-1020, 1, 'ares', {}], [-1300, 1, 'hades', {}]];
const FRONTS = [[-128, 1], [-206, -1], [-372, -1], [-640, 1], [-820, -1], [-1050, -1], [-1200, 1], [-1420, -1]];
const VIADUCTS = [[-88, 116, 1], [-290, 124, -1], [-722, 118, 1], [-888, 122, -1]];
const bump = (z, c, w, f) => 1 - smooth(w, w + f, abs(z - c));
function edge(z, k) { let e = 100 + N1.n2(z / 47, k * 9.3) * 15 + N1.n2(z / 13, k * 5.1) * 4; for (const q in TEMPLES) { const T = TEMPLES[q]; if (T.x * k > 0) e = max(e, 100 + 140 * bump(z, T.z, 92, 46)); } for (const [t, s] of TITANS) if (s === k) e = max(e, 100 + 92 * bump(z, t, 50, 52)); return e; }
function mount(x, z) {
  const k = x < 0 ? -1 : 1, d = abs(x) - edge(z, k); if (d < 0) return 0; const pass = smooth(-0.42, -0.2, N2.n2(z / 150, k * 4.7)), rg = 1 - abs(N1.n2(z / 64, x / 80)) * 1.9;
  let h = 52 + N2.n2(z / 38, x / 38) * 26 + smooth(2, 74, d) * (52 + rg * 56) + N1.n2(z / 11, x / 11) * 6; const t = h / 17, f = floor(t); h = 17 * (f + smooth(0.5, 0.95, t - f)); return min(186, round(h * (0.22 + 0.78 * pass) * (1 - 0.5 * smooth(150, 215, d))));
}
function mountains(F) {
  const x0 = F.X0; if (x0 < 80 && x0 + 15 > -80) return; const out = F.out;
  F.cols(x0, F.Z0, x0 + 15, F.Z0 + 15, (x, z, i) => {
    const k = x < 0 ? -1 : 1, h = mount(x, z); if (h < 2) return; const sl = max(abs(mount(x + 1, z) - h), abs(mount(x, z + 1) - h), abs(mount(x - 1, z) - h), abs(mount(x, z - 1) - h)), w = N1.n2(x / 21, z / 21) * 9 + N2.n2(x / 6, z / 6) * 4, v = hash2(x, z, 3) % 5, brk = N1.n2(z / 17 + 40, x / 17) > -0.1;
    for (let y = 1; y <= h; y++) { const l = mod(floor((y + w + v * 0.4) / 4), 9); out[i + y] = (l === 0 && brk) || (l === 4 && !brk) ? B.oly_rock2 : l === 6 && v < 3 ? B.oly_scree : B.oly_rock; }
    const cold = h + w > 140; if (sl < 4) { out[i + h] = cold ? B.snow : v < 4 ? B.oly_grass : B.oly_scree; if (!cold && v === 1) out[i + h + 1] = B.tall_grass; } else if (cold && sl < 9) out[i + h] = B.snow;
  });
  // olives, cypresses and what is left of small shrines, on every ledge
  const G = 11; for (let gx = floor((x0 - 8) / G); gx <= floor((x0 + 24) / G); gx++) for (let gz = floor((F.Z0 - 8) / G); gz <= floor((F.Z0 + 24) / G); gz++) {
    const q = hash2(gx, gz, 77), x = gx * G + (q % 7), z = gz * G + ((q >> 4) % 7); if (abs(x) < 96) continue; const h = mount(x, z); if (h < 24 || h > 142 || abs(mount(x + 2, z) - h) > 2 || abs(mount(x, z + 2) - h) > 2 || abs(mount(x - 2, z) - h) > 2) continue; const t = (q >> 9) % 10;
    if (t < 3) { F.fill(x, h + 1, z, x, h + 3, z, B.oak_log); F.egg([x, h + 5, z], [3.2, 2.1, 3], B.olive_leaves); F.egg([x + 1, h + 6, z - 1], [2, 1.6, 2], B.olive_leaves); } else if (t < 5) { for (let y = 1; y < 13; y++) F.drum(x, z, h + y, h + y, y < 2 ? 0.4 : y < 8 ? 1.4 : y < 11 ? 1 : 0.3, y < 2 ? B.pine_log : B.cypress_leaves); }
    else if (t === 5) for (let a = 0; a < 6; a++) { const u = (a / 6) * TAU, n = 3 + ((q >> (a + 12)) % 7); F.fill(x + round(cos(u) * 4), h - 2, z + round(sin(u) * 4), x + round(cos(u) * 4), h + n, z + round(sin(u) * 4), B.old_col); if (n > 7) F.set(x + round(cos(u) * 4), h + n + 1, z + round(sin(u) * 4), B.old_statue); }
    else if (t === 6) { F.limb([x - 3, h + 1, z], [x + 4, h + 1, z + 2], 1, 1, B.old_col); F.fill(x + 2, h + 1, z - 3, x + 3, h + 2, z - 2, B.old_block); }
  }
}
function waterfall(F, k, z0, w) { F.cols(k > 0 ? 84 : -260, z0 - w, k > 0 ? 260 : -84, z0 + w, (x, z, i) => { const d = abs(x) - edge(z, k); if (d < -2.4 || d >= 0.8) return; const h = max(mount(k * (edge(z, k) + 5), z), 30) - (abs(z - z0) > w - 1 ? 3 : 0); for (let y = 1; y <= h; y++) if (d < 0) F.out[i + y] = y < 9 && d < -1.4 ? B.cloud : B.oly_fall; }); }
// one great link after another, every second one turned
export function chain(F, p, q, sag, S, id = B.oly_bronze) {
  const L = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = max(2, round(L / (S * 1.5))), at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sin(t * PI) * sag, p[2] + (q[2] - p[2]) * t];
  for (let i = 0; i < n; i++) { const c = at((i + 0.5) / n); if (!F.hit(c[0] - S * 1.4, c[2] - S * 1.4, c[0] + S * 1.4, c[2] + S * 1.4)) continue; const a = at(i / n), b = at((i + 1) / n); let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = hypot(...t); t = t.map((v) => v / l); const s = hypot(t[0], t[2]) || 1, u = i & 1 ? [-t[2] / s, 0, t[0] / s] : [(-t[0] * t[1]) / s, s, (-t[2] * t[1]) / s];
    let o = null; for (let j = 0; j <= 12; j++) { const g = (j / 12) * TAU, A = cos(g) * S, C = sin(g) * S * 0.55, e = [0, 1, 2].map((m) => c[m] + t[m] * A + u[m] * C); if (o) F.limb(o, e, S * 0.17, S * 0.17, id); o = e; } }
}
// a giant carved out of the cliff, in a niche with an arch over it
const taken = (z, k) => Object.values(TEMPLES).some((T) => (T.x * k > 0 || !T.x) && (T.gate !== undefined || T.god === 'zeus') && abs(T.z - z) < 92) || TITANS.some(([t, s]) => s === k && abs(t - z) < 74);
function niche(F0, z, k, kind, o) {
  const x = k * (edge(z, k) + 9), F = F0.at(x, 0, z, k > 0 ? 1 : 3); if (!F.hit(-52, -34, 52, 40)) return; const W = 33, Ht = 128;
  F.fill(-W - 9, 1, -26, W + 9, 184, 12, (a, y, b) => { const q = abs(a), arch = Ht + sqrt(max(0, W * W - q * q)) * 0.9, top = 172 - floor(q / 6) * 2 + (hash2(a, b, 9) % 3); if (q <= W && y <= arch && b > -22) return y < 22 ? B.old_block : 0; if (y > top) return -1; if (q > W + 7 && mod(b, 7) < 3) return -1; if (b < 8 - (q > W + 6 ? 4 : 0)) return b > 3 && q <= W + 3 && y <= Ht + sqrt(max(0, (W + 3) ** 2 - q * q)) * 0.9 ? B.old_rune : mod(y, 30) === 29 ? B.old_relief : mod(y, 30) === 28 ? B.old_block : q > W + 2 && mod(q - W, 3) === 0 ? B.old_shade : B.old_brick; return -1; });
  F.fill(-W - 3, 18, -20, W + 3, 23, 14, (a, y) => (y === 23 ? B.old_floor : y === 21 ? B.old_rune : B.old_block)); F.fill(-W, 1, 12, W, 17, 14, (a) => (mod(a, 8) < 2 ? B.old_col : B.old_brick));
  statue(F.at(x, 24, z, k > 0 ? 1 : 3), 116, kind, { ...o, bare: 1, c: { m: B.old_statue, d: B.old_shade, g: B.oly_verdigris, l: B.oly_ichor } }); for (const s of [-1, 1]) { F.drum(s * 27, 10, 24, 30, 1.6, B.old_col); F.drum(s * 27, 10, 31, 31, 3.4, B.oly_bronze); F.drum(s * 27, 10, 32, 32, 2.8, B.oly_ichor); F.drum(s * 27, 10, 33, 34, 1.8, B.oly_flame); }
}
// an old temple whose back half is still mountain
function cliffTemple(F0, z, k) {
  const x = k * (edge(z, k) + 12), D = DECK + 8, F = F0.at(x, D, z, k > 0 ? 1 : 3); if (!F.hit(-44, -40, 44, 44)) return; const w = 27, H1 = 40;
  F.fill(-w - 5, 1 - D, -24, w + 5, -1, 22, (a, y, b) => (abs(a) > w + 2 && b > 19 ? B.old_col : mod(y, 11) === 0 ? B.old_relief : B.old_brick)); for (let i = 0; i < 8; i++) F.fill(-w + 8, -1 - i, 22, w - 8, -1 - i, 24 + i, B.old_floor);
  F.fill(-w - 5, 0, -24, w + 5, H1 + 26, 22, 0); F.fill(-w - 5, 0, -24, w + 5, 0, 22, B.old_floor); F.fill(-w - 2, 1, -24, w + 2, H1 + 6, 2, (a, y, b) => { const q = abs(a), d = q <= 8 && y < 26 + sqrt(max(0, 64 - q * q)) - 4; if (d) return b < -2 ? (b === -3 ? (q === 0 ? B.oly_ichor : mod(y, 7) === 3 || q === 8 ? B.oly_bronze_rivet : B.oly_verdigris) : B.old_brick) : 0; return b === 2 ? (q < 12 && y < 32 ? B.old_rune : mod(y, 13) === 12 ? B.old_relief : B.old_brick) : B.old_brick; });
  for (const a of [-24, -15, 15, 24]) for (const b of [18, 9]) column(F, a, b, 1, H1, 2.4, { shaft: B.old_col, trim: B.oly_verdigris, stone: B.old_block, cap: B.old_statue }); const h = entablature(F, w, 21, H1 + 1, 6); gable(F, w, 21, h, { tile: B.old_block }); for (const s of [-1, 1]) brazier(F, s * 10, 1, 17, 3);
}
// aqueducts from an age before the road. One arch of each has fallen, and its water still pours out
function viaduct(F, z0, y, broke) {
  if (F.Z0 > z0 + 8 || F.Z0 + 15 < z0 - 8) return; F.cols(-250, z0 - 6, 250, z0 + 6, (x, z, i) => {
    const a = abs(x), s = x < 0 ? -1 : 1, E = edge(z, s) + 7, o = F.out; if (a > E) return; const P = [[33, 43], [74, 84], [116, 126], [158, 168], [200, 210]], b = abs(z - z0); let pier = 0, lo = 0, hi = 33; for (const [p, q] of P) { if (a >= p && a <= q) pier = 1; if (a > q) lo = q; if (a < p) { hi = p; break; } hi = 400; }
    const gone = s === broke && a > 47 + (hash2(z, 1, 4) % 4) && a < 71 - (hash2(z, 2, 4) % 4), c = lo ? (lo + hi) / 2 : 0, r = lo ? (hi - lo) / 2 : 33, under = y - 7 - r * 0.86 + (hi > 300 ? 0 : sqrt(max(0, 1 - ((a - c) / r) ** 2)) * r * 0.86);
    const wide = pier ? 6 : 5; if (b > wide) return; if (pier) { for (let v = 1; v < y; v++) { const w = b === 6 || a === 33 || a === 43 || a === 74 || a === 84; if (b > 3 && w && mod(v, 24) > 3 && mod(a, 10) > 5) continue; o[i + v] = mod(v, 24) < 2 ? B.old_relief : B.old_brick; } } if (gone) { return; } if (!pier) for (let v = ceil(under); v < y; v++) o[i + v] = v < under + 2 ? B.old_block : B.old_brick;
    if (b > 4 && !pier) { o[i + y - 1] = B.old_rune; } o[i + y] = b < 3 ? B.water : B.old_block; if (b >= 3 && b < 5) o[i + y + 1] = B.old_block; if (b === 5) o[i + y] = B.old_relief; if (b === 4 && mod(a, 6) === 0) o[i + y + 2] = B.old_col;
  });
  for (const a of [48, 70]) F.fill(broke * a - 1, 6, z0 - 2, broke * a + 1, y, z0 + 2, B.oly_fall);
}
// everything old turns to old stone: all of it on the mountains, some of it on the road
const AGE = new Uint16Array(4096), OLDB = [B.old_brick, B.old_brick, B.old_moss, B.old_crack];
for (const [a, b] of [['oly_brick', 'old_brick'], ['oly_marble', 'old_block'], ['oly_col', 'old_col'], ['oly_col_top', 'old_statue'], ['oly_capital', 'old_statue'], ['oly_trig', 'old_relief'], ['oly_relief', 'old_relief'], ['oly_meander', 'old_rune'], ['oly_meander_blue', 'old_relief'], ['oly_floor', 'old_floor'], ['oly_floor2', 'old_floor'], ['oly_gold', 'oly_bronze'], ['oly_gold_tile', 'oly_verdigris'], ['oly_coffer', 'old_block'], ['oly_azure', 'old_brick'], ['oly_statue', 'old_statue'], ['oly_shade', 'old_shade'], ['old_brick', 'old_brick']]) if (B[a]) AGE[B[a]] = B[b];
const WORN = new Set([B.oly_brick, B.oly_marble, B.oly_col, B.oly_floor, B.oly_floor2, B.oly_trig, B.oly_relief, B.oly_capital]);
function age(F) {
  const out = F.out; F.cols(F.X0, F.Z0, F.X0 + 15, F.Z0 + 15, (x, z, i) => { const a = abs(x); let wild = a > 76; if (wild) for (const q in TEMPLES) { const T = TEMPLES[q]; if (T.x * x > 0 && abs(z - T.z) < 104 || (!T.x && hypot(x, z - T.z) < 100)) wild = false; } const n = N1.n2(x / 9, z / 9), m = N2.n2(x / 23, z / 23);
    for (let y = 1; y < H; y++) { const v = out[i + y]; if (!v || !AGE[v]) continue; if (v !== B.old_brick && !wild && !(WORN.has(v) && (y < DECK - 4 || m + N1.n2((x + z) / 7, y / 7) * 0.75 + (y > DECK + 20 ? 0.1 : 0) > 0.36))) continue; let t = AGE[v]; if (t === B.old_brick) t = OLDB[n + N2.n2((x - z) / 6, y / 8) * 1.1 > 0.28 ? 2 : (hash2(x * 3 + y, z, 6) % 11 === 0 ? 3 : 0)]; out[i + y] = t; } });
}
function ivy(F) { F.cols(-29, Z1, 29, 40, (x, z, i) => { const a = abs(x); if (a !== 20 && a !== 28 && a !== 22 && a !== 26) return; const q = hash2(x, z, 21), g = N1.n2(z / 11, x), n = g > 0.16 && q % 5 < 3 ? round((g - 0.1) * 22) + (q >> 5) % 6 : 0; for (let y = DECK + (a === 20 || a === 28 ? 26 : 21), k = 0; k < n; k++, y--) if (!F.out[i + y]) { if (!k && !F.out[i + y + 1]) break; F.out[i + y] = B.oly_ivy; } }); }

export function buildOlympus(out, cx, cz, open) {
  const F = new Frame(out, cx * 16, cz * 16), specials = []; if (abs(F.X0 + 8) > 320 || F.Z0 > Z0 + 60 || F.Z0 + 16 < END) return specials;
  // torn banks of cloud below
  F.cols(-250, END, 250, Z0 + 60, (x, z, i) => { const n = sin(x * 0.041 + sin(z * 0.023) * 2) + sin(z * 0.037 + 1.7 + sin(x * 0.019) * 2) + sin((x + z) * 0.013); if (n > 1.05) { const t = min(5, floor((n - 1.05) * 6) + 1); for (let y = 7 - (t >> 2); y < 7 + t; y++) out[i + y] = B.cloud; } });
  mountains(F); for (let i = 0; i < 19; i++) for (const k of [-1, 1]) { const z = 20 - i * 96 - (hash2(i, k, 8) % 40); waterfall(F, k, z, 2 + (hash2(i, k, 9) % 4)); }
  for (const [z, k, kind, o] of NICHES) if (!taken(z, k)) niche(F, z, k, kind, o); for (const [z, k] of FRONTS) if (!taken(z, k)) cliffTemple(F, z, k);
  for (const [z, k] of TITANS) statue(F.at(k * 126, -152, z, k > 0 ? 1 : 3), 232, 'atlas', { reach: 1, bare: 1, c: { m: B.old_statue, d: B.old_shade, g: B.oly_bronze, l: B.oly_ichor } });
  colossi(F); for (const [z, y, b] of VIADUCTS) viaduct(F, z, y, b); road(F); arrival(F); bronzeGate(F, open?.has('talos')); colosseum(F); gorgoneion(F); drowned(F); sunMoon(F); parthenon(F); houseOfHades(F); brokenHours(F); throne(F);
  age(F); ivy(F); for (const k of [-1, 1]) { chain(F, [k * 42, DECK + 100, -242], [k * 118, 150, -318], 16, 8); chain(F, [k * 26, DECK + 52, -152], [k * 112, 128, -88], 12, 6); }
  for (const k in TEMPLES) { const T = TEMPLES[k]; hearth(F, T.hearth[0], T.hearth[1], T.y - 1); }
  barriers(F, open); return specials;
}

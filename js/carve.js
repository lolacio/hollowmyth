// Weapons carved cell by cell: 32 cells to a block, blade up +v, edges along u, bevelled in depth.
import { hex } from './textures.js';
const mix = new Map(), tone = (p, x) => { x = Math.round(Math.max(0, Math.min(3, x)) * 4) / 4; const i = Math.min(2, x | 0), f = x - i; if (!f) return p[i]; const k = p[i] + p[i + 1] + f; let r = mix.get(k); if (!r) { const a = hex('#' + p[i]), b = hex('#' + p[i + 1]); mix.set(k, (r = a.map((q, j) => Math.round(q + (b[j] - q) * f).toString(16).padStart(2, '0')).join(''))); } return r; };
const rnd = (a, b, s = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); };
const K = (u, v) => (u + 512) * 2048 + v + 1024;
const mem = new Map(), rgb = (c) => { let r = mem.get(c); if (!r) mem.set(c, (r = hex('#' + c).map((q) => q | 0))); return r; };
// a smooth line through points
export function curve(P, n = 40) {
  const o = [], m = P.length - 1; for (let i = 0; i <= n; i++) { const q = (i / n) * m, k = Math.min(m - 1, q | 0), t = q - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(m, k + 2)]; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
  return o;
}
export class Carve {
  constructor() { this.c = new Map(); }
  put(u, v, col, t = 2, e = 0) { this.c.set(K(u, v), { u, v, col, t, e }); return this; }
  get(u, v) { return this.c.get(K(u, v)); }
  cut(u, v) { this.c.delete(K(u, v)); return this; }
  // shade a set of cells as one bevelled piece. s: p palette dark→light, t depth, b bevel steps, e glow of the whole, ee glow of the edge, eg edge colour
  piece(cells, s) {
    const D = new Map(); let ring = []; for (const [u, v] of cells) D.set(K(u, v), 0); const has = (u, v) => D.has(K(u, v));
    for (const [u, v] of cells) if (!has(u - 1, v) || !has(u + 1, v) || !has(u, v - 1) || !has(u, v + 1)) { D.set(K(u, v), 1); ring.push([u, v]); }
    for (let d = 2; ring.length; d++) { const nx = []; for (const [u, v] of ring) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(u + a, v + b); if (D.get(k) === 0) { D.set(k, d); nx.push([u + a, v + b]); } } ring = nx; }
    const p = s.p, T = s.t ?? 3, bev = s.b ?? 1, g = (u, v) => D.get(K(u, v)) ?? 0;
    for (const [u, v] of cells) {
      const d = g(u, v), l = (g(u + 1, v) - g(u - 1, v)) * 0.75 + (g(u, v - 1) - g(u, v + 1)) * 0.65, r = rnd(u, v, s.s ?? 1), k = Math.max(-1, Math.min(1, l * 0.7)); let i = d === 1 ? 2.25 + k * 0.5 : 1.15 + k * 0.85 + (k > 0 ? -1 : 1) * Math.min(3, d - 2) * 0.12; if (d > 1 && r < 0.14) i -= 0.35; else if (d > 1 && r > 0.88) i += 0.3;
      const edge = d === 1; this.put(u, v, edge && s.eg ? s.eg : tone(p, i), Math.min(T, 1 + Math.floor((d - 1) * bev + (s.t0 ?? 0))), edge ? s.ee ?? s.e ?? 0 : s.e ?? 0);
    }
    return this;
  }
  rows(v0, v1, f, s) { const o = []; for (let v = v0; v <= v1; v++) { const q = f(v, (v - v0) / (v1 - v0 || 1)); if (!q) continue; for (let u = Math.round(q[0]); u <= Math.round(q[1]); u++) o.push([u, v]); } return this.piece(o, s); }
  poly(P, s) { const o = []; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [u, v] of P) { a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v); }
    for (let v = Math.floor(c); v <= Math.ceil(d); v++) for (let u = Math.floor(a); u <= Math.ceil(b); u++) { let k = false; const x = u + 0.01, y = v + 0.013; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) k = !k; if (k) o.push([u, v]); } return this.piece(o, s); }
  // a band following a curve; w(t) gives [left, right] half widths
  ribbon(P, w, s, n = 48) { const C = curve(P, n), L = [], R = []; C.forEach((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(n, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, q = w(i / n), [p0, p1] = Array.isArray(q) ? q : [q, q]; L.push([p[0] - (y / l) * p0, p[1] + (x / l) * p0]); R.push([p[0] + (y / l) * p1, p[1] - (x / l) * p1]); }); return this.poly([...L, ...R.reverse()], s); }
  disc(u, v, r, s) { const o = []; for (let y = Math.ceil(v - r); y <= v + r; y++) for (let x = Math.ceil(u - r); x <= u + r; x++) if ((x - u) ** 2 + (y - v) ** 2 <= r * r + 0.3) o.push([x, y]); return this.piece(o, s); }
  ring(u, v, r, w, s) { const o = []; for (let y = Math.ceil(v - r); y <= v + r; y++) for (let x = Math.ceil(u - r); x <= u + r; x++) { const d = Math.hypot(x - u, y - v); if (d <= r + 0.2 && d >= r - w) o.push([x, y]); } return this.piece(o, s); }
  gem(u, v, r, c, e = 1, t = 5) { const [a, b, d] = c; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r + (r > 1 ? 0.5 : 0)) this.put(u + x, v + y, x + y * -1 < -0.5 ? d : x - y > 1 ? a : b, t - (Math.abs(x) + Math.abs(y) === r && r ? 1 : 0), e); return this; }
  // leather wound round a handle
  grip(v0, v1, c, w = 1, t = 3) { for (let v = v0; v <= v1; v++) for (let u = -w; u <= w; u++) this.put(u, v, c[(v + u + 400) % 4 < 2 ? 0 : 1], t - (Math.abs(u) === w && w > 0 ? 1 : 0)); return this; }
  // glowing marks sunk into the metal
  runes(pts, c, e = 1, s = 3) { const G = ['101010111', '010111010', '110010011', '101111001', '011010110', '111010010']; pts.forEach(([u, v], i) => { const g = G[(i * 5 + s) % 6]; for (let k = 0; k < 9; k++) if (g[k] === '1') { const q = this.get(u - 1 + (k % 3), v + 1 - ((k / 3) | 0)); if (q) { q.col = c; q.e = e; q.t = Math.max(1, q.t - 1); } } }); return this; }
  // tint cells that pass a test
  stain(f, c, e = 0, dt = 0) { for (const q of this.c.values()) if (f(q.u, q.v, q)) { q.col = c; q.e = e; q.t = Math.max(1, q.t + dt); } return this; }
  mirror() { for (const q of [...this.c.values()]) this.c.set(K(-q.u, q.v), { ...q, u: -q.u }); return this; }
  // hand quads to emit(points in pixels, normal, rgb, glow)
  mesh(emit) {
    const U = 0.5, C = this.c, T = (u, v) => C.get(K(u, v))?.t ?? 0, done = new Set(), all = [...C.values()].sort((a, b) => a.u - b.u || a.v - b.v), same = (a, b) => b && a.col === b.col && a.t === b.t && a.e === b.e;
    for (const q of all) { const k = K(q.u, q.v); if (done.has(k)) continue; let h = 1; while (same(q, C.get(K(q.u, q.v + h))) && !done.has(K(q.u, q.v + h))) h++; let w = 1; out: for (;; w++) for (let i = 0; i < h; i++) if (!same(q, C.get(K(q.u + w, q.v + i))) || done.has(K(q.u + w, q.v + i))) break out; for (let a = 0; a < w; a++) for (let i = 0; i < h; i++) done.add(K(q.u + a, q.v + i));
      const z0 = (q.u - 0.5) * U, z1 = z0 + w * U, y0 = q.v * U, y1 = y0 + h * U, x = q.t * 0.25, c = rgb(q.col); emit([[x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]], [1, 0, 0], c, q.e); emit([[-x, y0, z0], [-x, y0, z1], [-x, y1, z1], [-x, y1, z0]], [-1, 0, 0], c, q.e); }
    const sides = (q, a, b, len) => { const n = T(q.u + a, q.v + b); if (n >= q.t) return; const x1 = q.t * 0.25, x0 = n * 0.25, c = rgb(q.col), z0 = (q.u - 0.5) * U, z1 = z0 + (a ? U : len * U), y0 = q.v * U, y1 = y0 + (b ? U : len * U);
      for (const [p0, p1] of n ? [[x0, x1], [-x1, -x0]] : [[-x1, x1]]) if (a > 0) emit([[p0, y0, z1], [p1, y0, z1], [p1, y1, z1], [p0, y1, z1]], [0, 0, 1], c, q.e); else if (a < 0) emit([[p1, y0, z0], [p0, y0, z0], [p0, y1, z0], [p1, y1, z0]], [0, 0, -1], c, q.e); else if (b > 0) emit([[p0, y1, z1], [p1, y1, z1], [p1, y1, z0], [p0, y1, z0]], [0, 1, 0], c, q.e); else emit([[p0, y0, z0], [p1, y0, z0], [p1, y0, z1], [p0, y0, z1]], [0, -1, 0], c, q.e); };
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const seen = new Set(); for (const q of all) { const k = K(q.u, q.v); if (seen.has(k)) continue; const n = T(q.u + a, q.v + b); if (n >= q.t) continue; let l = 1; for (;; l++) { const u = q.u + (b ? l : 0), v = q.v + (a ? l : 0), z = C.get(K(u, v)); if (!same(q, z) || T(u + a, v + b) !== n) break; seen.add(K(u, v)); } sides(q, a, b, l); } }
  }
}
export { rnd };

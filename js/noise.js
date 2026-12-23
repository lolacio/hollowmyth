// Seeded randomness and gradient noise. Shared by the page and the workers.
export function hash2(a, b, s = 0) {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return (h ^ (h >>> 15)) >>> 0;
}
export const hash3 = (a, b, c, s = 0) => hash2(hash2(a, b, s), c, s + 17);
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
  f.pick = (a) => a[Math.floor(f() * a.length)];
  return f;
}
export function strSeed(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const G2 = [1, 1, -1, 1, 1, -1, -1, -1, 1.4, 0, -1.4, 0, 0, 1.4, 0, -1.4];
const G3 = [1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1,1,1,0,-1,1,0,0,-1,1,0,-1,-1];
export class Noise {
  constructor(seed) {
    const r = rng(seed), p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    this.p = new Uint8Array(512);
    for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
  }
  n2(x, y) {
    const p = this.p, X0 = Math.floor(x), Y0 = Math.floor(y), X = X0 & 255, Y = Y0 & 255;
    x -= X0; y -= Y0;
    const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10);
    const g = (h, a, b) => { h = (h & 7) << 1; return G2[h] * a + G2[h + 1] * b; };
    const A = p[X] + Y, B = p[X + 1] + Y;
    const a = g(p[A], x, y), b = g(p[B], x - 1, y), c = g(p[A + 1], x, y - 1), d = g(p[B + 1], x - 1, y - 1);
    const e = a + u * (b - a), f = c + u * (d - c);
    return e + v * (f - e);
  }
  n3(x, y, z) {
    const p = this.p, X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z);
    const X = X0 & 255, Y = Y0 & 255, Z = Z0 & 255;
    x -= X0; y -= Y0; z -= Z0;
    const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z);
    const g = (h, a, b, c) => { h = (h & 15) * 3; return G3[h] * a + G3[h + 1] * b + G3[h + 2] * c; };
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    const l = (t, a, b) => a + t * (b - a);
    return l(w,
      l(v, l(u, g(p[AA], x, y, z), g(p[BA], x - 1, y, z)), l(u, g(p[AB], x, y - 1, z), g(p[BB], x - 1, y - 1, z))),
      l(v, l(u, g(p[AA + 1], x, y, z - 1), g(p[BA + 1], x - 1, y, z - 1)), l(u, g(p[AB + 1], x, y - 1, z - 1), g(p[BB + 1], x - 1, y - 1, z - 1))));
  }
  fbm2(x, y, oct = 4) {
    let s = 0, a = 1, t = 0;
    for (let i = 0; i < oct; i++) { s += a * this.n2(x, y); t += a; a *= 0.5; x = x * 2 + 17.3; y = y * 2 - 9.1; }
    return s / t;
  }
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

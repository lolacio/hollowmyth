// Turns a chunk plus its 8 neighbours into packed vertex data with smooth sky light,
// coloured block light and corner shading. Runs in workers.
import { BLOCKS, B, H, torchHold, SIDES } from './blocks.js';
import { hash2 } from './noise.js';

const N = BLOCKS.length;
const OPAQUE = new Uint8Array(N), SHAPE = new Uint8Array(N), ATT = new Uint8Array(N), LIT = new Uint8Array(N);
const LR = new Uint8Array(N), LG = new Uint8Array(N), LB = new Uint8Array(N);
const SH = { none: 0, cube: 1, cross: 2, liquid: 3, box: 4 };
for (const b of BLOCKS) {
  OPAQUE[b.id] = b.opaque ? 1 : 0; SHAPE[b.id] = SH[b.shape];
  ATT[b.id] = b.key === 'water' ? 2 : b.wave === 2 ? 1 : b.liquid ? 15 : 0;
  if (b.light) { LIT[b.id] = 1; [LR[b.id], LG[b.id], LB[b.id]] = b.light; }
}
const S = 48, L = H * S * S;               // padded region, index = y + H*(z + 48*x)
const DX = H * S, DZ = H, DY = 1;
const R = new Uint16Array(L), SKY = new Uint8Array(L), CR = new Uint8Array(L), CG = new Uint8Array(L), CB = new Uint8Array(L);
const Q = new Int32Array(1 << 21), QM = Q.length - 1;
const inQ = new Uint8Array(L);

class Buf {
  constructor(n) { this.a = new Uint32Array(n * 3); this.n = 0; }
  push(a, b, c) { if (this.n + 3 > this.a.length) { const o = this.a; this.a = new Uint32Array(o.length * 2); this.a.set(o); } this.a[this.n++] = a; this.a[this.n++] = b; this.a[this.n++] = c; }
  out() { return this.a.slice(0, this.n); }
}
const LITB = new Buf(60000), DARK = new Buf(60000), WATER = new Buf(12000);

function light() {
  SKY.fill(0); CR.fill(0); CG.fill(0); CB.fill(0);
  const top = new Int16Array(S * S);
  for (let c = 0; c < S * S; c++) {
    const b = c * H; let y = H - 1, l = 15;
    while (y >= 0) { const id = R[b + y]; if (OPAQUE[id]) break; l -= ATT[id]; if (l <= 0) break; SKY[b + y] = l; y--; }
    top[c] = y;
  }
  let qh = 0, qt = 0;
  for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) {
    const c = z + S * x, b = c * H; let hi = top[c] + 1;
    if (x > 0) hi = Math.max(hi, top[c - S]); if (x < S - 1) hi = Math.max(hi, top[c + S]);
    if (z > 0) hi = Math.max(hi, top[c - 1]); if (z < S - 1) hi = Math.max(hi, top[c + 1]);
    for (let y = top[c] + 1; y <= hi && y < H; y++) { Q[qt] = b + y; qt = (qt + 1) & QM; }
  }
  const edge = (i, d) => { // stay in the region
    if (d === DX) return i < L - DX; if (d === -DX) return i >= DX;
    const z = ((i / H) | 0) % S; if (d === DZ) return z < S - 1; if (d === -DZ) return z > 0;
    const y = i % H; return d === 1 ? y < H - 1 : y > 0;
  };
  const DIR = [DX, -DX, DZ, -DZ, 1, -1];
  while (qh !== qt) {
    const i = Q[qh]; qh = (qh + 1) & QM; const l = SKY[i]; if (l < 2) continue;
    for (const d of DIR) {
      if (!edge(i, d)) continue; const j = i + d, id = R[j]; if (OPAQUE[id]) continue;
      const v = l - 1 - ATT[id]; if (v > SKY[j]) { SKY[j] = v; Q[qt] = j; qt = (qt + 1) & QM; }
    }
  }
  qh = qt = 0;
  for (let i = 0; i < L; i++) {
    const id = R[i]; if (!LIT[id]) continue;
    let open = false; for (const d of DIR) if (edge(i, d) && !OPAQUE[R[i + d]] && R[i + d] !== id) { open = true; break; }
    CR[i] = LR[id]; CG[i] = LG[id]; CB[i] = LB[id];
    if (open) { Q[qt] = i; qt = (qt + 1) & QM; inQ[i] = 1; }
  }
  while (qh !== qt) {
    const i = Q[qh]; qh = (qh + 1) & QM; inQ[i] = 0;
    const r = CR[i] - 1, g = CG[i] - 1, b = CB[i] - 1; if (r < 1 && g < 1 && b < 1) continue;
    for (const d of DIR) {
      if (!edge(i, d)) continue; const j = i + d; if (OPAQUE[R[j]]) continue;
      let ch = 0; if (r > CR[j]) { CR[j] = r; ch = 1; } if (g > CG[j]) { CG[j] = g; ch = 1; } if (b > CB[j]) { CB[j] = b; ch = 1; }
      if (ch && !inQ[j]) { inQ[j] = 1; Q[qt] = j; qt = (qt + 1) & QM; }
    }
  }
}

// faces: normal offset, tangent offsets, corner table, normal code
const F = [
  { n: DX, u: DZ, v: DY, c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], k: 0, t: 2 },   // +x
  { n: -DX, u: DZ, v: DY, c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], k: 1, t: 2 },  // -x
  { n: DY, u: DX, v: DZ, c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], k: 2, t: 0 },   // +y
  { n: -DY, u: DX, v: DZ, c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], k: 3, t: 1 },  // -y
  { n: DZ, u: DX, v: DY, c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], k: 4, t: 2 },   // +z
  { n: -DZ, u: DX, v: DY, c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], k: 5, t: 2 },  // -z
];
const UV = [[0, 16], [16, 16], [16, 0], [0, 0]];
const ROT = [[0, 1, 2, 3], [1, 2, 3, 0], [2, 3, 0, 1], [3, 0, 1, 2]];
const lv = [0, 0, 0, 0], ao = [0, 0, 0, 0], sk = [0, 0, 0, 0];

function corner(i, f, c, n) {           // i = cell in front of the face
  const cu = f.u === DX ? c[0] : c[2], cv = f.v === DY ? c[1] : c[2];
  const u = cu ? f.u : -f.u, v = cv ? f.v : -f.v;
  const a = i + u, b = i + v, d = i + u + v;
  const oa = OPAQUE[R[a]], ob = OPAQUE[R[b]], od = OPAQUE[R[d]];
  let s = SKY[i], r = CR[i], g = CG[i], bl = CB[i], k = 1;
  if (!oa) { s += SKY[a]; r += CR[a]; g += CG[a]; bl += CB[a]; k++; }
  if (!ob) { s += SKY[b]; r += CR[b]; g += CG[b]; bl += CB[b]; k++; }
  if (!od && !(oa && ob)) { s += SKY[d]; r += CR[d]; g += CG[d]; bl += CB[d]; k++; }
  const m = 2.0667 / k;
  sk[n] = s; ao[n] = oa && ob ? 0 : 3 - oa - ob - od;
  lv[n] = Math.round(r * m) | (Math.round(g * m) << 5) | (Math.round(bl * m) << 10) | (Math.round(s * m) << 15);
}
const TORCH = B.torch, STICK = [[7, 0, 7, 9, 10, 9]], ZERO = [0, 0];
const pk = (x, y, z, a) => (x | (y << 9) | (z << 21) | (a << 30)) >>> 0;

export function mesh(chunks, cx, cz) {
  // chunks: 9 arrays, index (dx+1)*3 + (dz+1)
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const c = chunks[a * 3 + b];
    for (let x = 0; x < 16; x++) R.set(c.subarray(x * 16 * H, (x + 1) * 16 * H), H * (b * 16 + S * (a * 16 + x)));
  }
  light();
  LITB.n = DARK.n = WATER.n = 0;
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
    const base = H * (z + 16 + S * (x + 16));
    for (let y = 1; y < H - 1; y++) {
      const i = base + y, id = R[i]; if (!id) continue;
      const sh = SHAPE[id], b = BLOCKS[id];
      if (sh === 1) {
        for (let q = 0; q < 6; q++) {
          const f = F[q], j = i + f.n, o = R[j];
          if (OPAQUE[o] || (o === id && (b.wave || b.cutout)) || (y === 1 && q === 3)) continue;
          for (let c = 0; c < 4; c++) corner(j, f, f.c[c], c);
          const lit = sk[0] + sk[1] + sk[2] + sk[3] > 0, out = lit ? LITB : DARK;
          const rot = b.rot && (q === 2 || q === 3 || b.layers[0] === b.layers[2]) ? ROT[hash2(x + cx * 16, z + cz * 16, y) & 3] : ROT[0];
          const w1 = (b.layers[f.t] | (f.k << 10) | (b.wave << 13) | (b.use === 'gate' ? 2 << 15 : b.fall ? 3 << 15 : 0)) >>> 0;
          const flip = ao[0] + ao[2] < ao[1] + ao[3];
          for (let c = 0; c < 4; c++) { const n = flip ? (c + 1) & 3 : c, p = f.c[n], uv = UV[rot[n]]; out.push(pk((x + p[0]) * 16, (y + p[1]) * 16, (z + p[2]) * 16, ao[n]), w1, (lv[n] | (uv[0] << 20) | (uv[1] << 25)) >>> 0); }
        }
      } else if (sh === 2) {
        const h = hash2(x + cx * 16, z + cz * 16, 9), ox = b.wave === 1 && b.repl ? (h & 7) - 3 : 0, oz = b.wave === 1 && b.repl ? ((h >> 3) & 7) - 3 : 0;
        const l = cell(i), out = SKY[i] ? LITB : DARK, w = (b.layers[0] | (6 << 10)) >>> 0, wt = (w | ((b.wave ? 1 : 0) << 13)) >>> 0;
        const X = x * 16, Y = y * 16, Z = z * 16, cl = (v) => Math.max(0, Math.min(256, v));
        for (const [x0, z0, x1, z1] of [[1, 1, 15, 15], [15, 1, 1, 15]]) {
          const A = [cl(X + x0 + ox), cl(Z + z0 + oz)], C = [cl(X + x1 + ox), cl(Z + z1 + oz)];
          out.push(pk(A[0], Y, A[1], 3), w, (l | (0 << 20) | (16 << 25)) >>> 0);
          out.push(pk(C[0], Y, C[1], 3), w, (l | (16 << 20) | (16 << 25)) >>> 0);
          out.push(pk(C[0], Y + 16, C[1], 3), wt, (l | (16 << 20)) >>> 0);
          out.push(pk(A[0], Y + 16, A[1], 3), wt, l >>> 0);
        }
      } else if (sh === 3) {
        const lava = b.key === 'lava', out = lava ? (SKY[i] || SKY[i + 1] ? LITB : DARK) : WATER;
        const full = R[i + 1] === id, hy = full ? 16 : 14, fl = lava ? 1 : 3;
        for (let q = 0; q < 6; q++) {
          const f = F[q], j = i + f.n, o = R[j];
          if (o === id || (OPAQUE[o] && !(q === 2 && !full))) continue;
          const src = OPAQUE[o] ? i : j, l = cell(src), w1 = (b.layers[0] | (f.k << 10) | (fl << 15)) >>> 0;
          for (let c = 0; c < 4; c++) { const p = f.c[c], uv = UV[c]; out.push(pk((x + p[0]) * 16, y * 16 + p[1] * hy, (z + p[2]) * 16, 3), w1, (l | (uv[0] << 20) | (uv[1] << 25)) >>> 0); }
        }
      } else if (sh === 4) {
        const l0 = cell(i); let ln = b.lean; if (id === TORCH) { ln = torchHold((a, u, c) => BLOCKS[R[i + a * DX + u * DY + c * DZ]]); if (ln > 3) ln = -1; } // an old torch left in the air hangs on the wall beside it
        const tilt = ln >= 0, [wx, wz] = tilt ? SIDES[ln] : ZERO;
        for (const bx of tilt ? STICK : b.boxes ?? [b.box]) for (let q = 0; q < 6; q++) {
          const f = F[q], j = i + f.n;
          const flush = !tilt && (q === 0 ? bx[3] === 16 : q === 1 ? bx[0] === 0 : q === 2 ? bx[4] === 16 : q === 3 ? bx[1] === 0 : q === 4 ? bx[5] === 16 : bx[2] === 0);
          if (flush && (OPAQUE[R[j]] || (R[j] === id && q !== 2 && q !== 3 && !b.boxes))) continue;
          let l = l0; if (flush || (q === 2 && !OPAQUE[R[j]])) { const m = cell(j); l = Math.max(l & 31, m & 31) | (Math.max((l >> 5) & 31, (m >> 5) & 31) << 5) | (Math.max((l >> 10) & 31, (m >> 10) & 31) << 10) | (Math.max((l >> 15) & 31, (m >> 15) & 31) << 15); }
          const out = l >> 15 ? LITB : DARK, w1 = (b.layers[f.t] | (f.k << 10)) >>> 0;
          for (let c = 0; c < 4; c++) {
            const p = f.c[c], X = p[0] ? bx[3] : bx[0], Y = p[1] ? bx[4] : bx[1], Z = p[2] ? bx[5] : bx[2];
            const U = q < 2 ? (q === 0 ? 16 - Z : Z) : q === 5 ? 16 - X : X, V = q === 2 || q === 3 ? (tilt && q === 3 ? Z + 5 : Z) : 16 - Y;
            const o = Y ? 3 : 7; // foot against the wall, flame leaning out
            out.push(tilt ? pk(x * 16 + X + wx * o, y * 16 + Y + 3, z * 16 + Z + wz * o, 3) : pk(x * 16 + X, y * 16 + Y, z * 16 + Z, 3), w1, (l | (U << 20) | (V << 25)) >>> 0);
          }
        }
      }
    }
  }
  // light volume for creatures: r,g,b,sky packed 4 bits each
  const lt = new Uint16Array(16 * 16 * H);
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { const s = H * (z + 16 + S * (x + 16)), d = H * (z + 16 * x); for (let y = 0; y < H; y++) lt[d + y] = CR[s + y] | (CG[s + y] << 4) | (CB[s + y] << 8) | (SKY[s + y] << 12); }
  return { lit: LITB.out(), dark: DARK.out(), water: WATER.out(), light: lt };
}
const cell = (i) => (CR[i] * 2) | ((CG[i] * 2) << 5) | ((CB[i] * 2) << 10) | ((SKY[i] ? SKY[i] * 2 + 1 : 0) << 15);

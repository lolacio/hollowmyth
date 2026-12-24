// The far view of the Last Horizon: 8 by 8 chunks at a quarter of their detail, one coloured square for every open side.
import { H } from './blocks.js';
export function small(gen, si, sj, pal) {
  const N = 32, HH = H / 4, g = new Int32Array((N + 2) * (N + 2) * HH).fill(-1), ix = (x, y, z) => y + HH * (z + 1 + (N + 2) * (x + 1)), cnt = new Map(); let any = 0;
  for (let i = -1; i < 9; i++) for (let j = -1; j < 9; j++) { const b = gen.generate(si * 8 + i, sj * 8 + j).blocks; let has = 0; for (let k = 0; k < b.length; k += 7) if (b[k]) { has = 1; break; } if (!has) continue;
    for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) { const X = i * 4 + x, Z = j * 4 + z; if (X < -1 || Z < -1 || X > N || Z > N) continue; for (let y = 0; y < HH; y++) { let n = 0; cnt.clear(); for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) { const o = H * (z * 4 + q + 16 * (x * 4 + p)) + y * 4; for (let h = 3; h >= 0; h--) { const v = b[o + h]; if (v) { n++; cnt.set(v, (cnt.get(v) ?? 0) + (h === 3 || !b[o + h + 1] ? 3 : 1)); } } } if (n < 13) continue; let best = 0, m = 0; for (const [v, c] of cnt) if (c > m) { m = c; best = v; } g[ix(X, y, Z)] = best; any = 1; } } }
  if (!any) return new Uint32Array(0); const out = [], D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], ox = (si * 8 + 48) * 4, oz = (sj * 8 + 48) * 4;
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) for (let y = 0; y < HH; y++) { const v = g[ix(x, y, z)]; if (v < 0) continue; for (let d = 0; d < 6; d++) { const [a, b, c] = D[d], Y = y + b; if (Y < 0 || (Y < HH && g[ix(x + a, Y, z + c)] >= 0)) continue; const o = v * 8 + (d === 2 ? 0 : 4); out.push((x + ox) | (y << 9) | ((z + oz) << 15) | (d << 24), (pal[o] | (pal[o + 1] << 8) | (pal[o + 2] << 16) | (pal[o + 3] << 24)) >>> 0); } }
  return new Uint32Array(out);
}

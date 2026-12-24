// How every recipe lies on the 3x3 table, and what the items on the table make.
// Amounts decide what can be made. Where two recipes need the same things (pickaxe and axe, slab and stairs) the shape decides.
import { RECIPES, GROUPS } from './items.js';

// M: main material, S: stick, E: the extra (hide or runes). Amounts are shared out over the squares of a letter
const T = { pickaxe: 'MMM.S..S.', axe: 'MM.MS..S.', shovel: '.M..S..S.', sword: '.M..M..S.', greatsword: '.MMMMMSS.', spear: '..M.MSSS.', dagger: '.M..S....', hammer: 'MMMMMM.S.', scythe: 'MMM.SMSS.', twinblades: 'M.MM.MS.S', helm: 'MEMM.M...', chest: 'M.MMMMMEM', legs: 'MEMM.MM.M', boots: 'M.EM.M...', stairs: 'M..MM....', slab: '...MMM...', door: 'MM.MM.MM.' };
const OWN = { torch: ['.C..S....', { S: 'stick' }], bed: ['WWWPPP...', { W: 'wool', P: '#planks' }], bow: ['SSTS.T.ST', { S: 'stick', T: 'silk' }], stick: ['.M..M....', {}] };
const SPOTS = [[], [4], [1, 4], [3, 4, 5], [0, 1, 3, 4], [4, 1, 3, 5, 7], [0, 1, 2, 3, 4, 5], [4, 1, 3, 5, 0, 2, 7], [0, 1, 2, 3, 5, 6, 7, 8], [4, 1, 3, 5, 7, 0, 2, 6, 8]];
const SUIT = { helm: [1, 0, 2, 3, 5, 4], boots: [3, 5, 6, 8, 7, 4] };

const memo = new Map();
// nine squares of [ingredient, amount] or null, and which ingredients must lie in this shape
export function shapeOf(r) {
  let s = memo.get(r); if (s) return s; const c = Array(9).fill(null), left = { ...r.inp }, core = new Set(), ks = Object.keys(r.inp), end = r.out.split('_').pop(), sum = ks.reduce((a, k) => a + r.inp[k], 0);
  const share = (at, k) => { const n = r.inp[k], l = at.slice(0, n); l.forEach((i, j) => (c[i] = [k, Math.floor(n / l.length) + (j < n % l.length ? 1 : 0)])); delete left[k]; };
  const lay = (t, m) => { const by = {}; [...t].forEach((q, i) => q !== '.' && (by[q] ??= []).push(i)); for (const q in by) { const k = m[q]; if (!k || !(k in r.inp) || (by[q].length > r.inp[k] && q !== 'M')) continue; share(by[q], k); if (q !== 'E') core.add(k); } };
  const main = ks.find((k) => k !== 'stick' && k !== 'rune_shard' && k !== 'hide'), extra = ks.find((k) => k === 'hide' || k === 'rune_shard'), tpl = T[end], fits = tpl && main && [...tpl].filter((q) => q === 'M').length <= r.inp[main] && (!tpl.includes('S') || r.inp.stick);
  if (OWN[r.out]) lay(OWN[r.out][0], { ...OWN[r.out][1], C: main, M: main }); else if (SUIT[end] && ks.length > 3) { ks.forEach((k, i) => { share([SUIT[end][i]], k); core.add(k); }); } else if (fits && r.out !== 'chest') lay(tpl, { M: main, S: 'stick', E: extra });
  else if (ks.length === 1) { share(SPOTS[Math.min(9, sum)], ks[0]); core.add(ks[0]); }
  else if (sum <= 9) { const at = sum === 8 ? [1, 0, 2, 3, 5, 6, 7, 8] : [...SPOTS[sum]]; for (const k of [...ks].sort((a, b) => r.inp[a] - r.inp[b])) { share(at.splice(0, r.inp[k]), k); core.add(k); } }
  // whatever has no square yet lies as a stack in a free one, the middle first
  for (const k in left) { const i = [4, 1, 7, 3, 5, 0, 2, 6, 8].find((j) => !c[j]); share([i], k); }
  s = { c, core: core.size ? core : new Set(ks) }; memo.set(r, s); return s;
}
export const kindOf = (r, k) => (k in r.inp ? k : Object.keys(r.inp).find((g) => g[0] === '#' && GROUPS[g].includes(k)));
const outline = (cells, flip) => { const l = cells.map((g, i) => g && [flip ? 2 - (i % 3) : i % 3, (i / 3) | 0, g]).filter(Boolean); if (!l.length) return ''; const x = Math.min(...l.map((q) => q[0])), y = Math.min(...l.map((q) => q[1])); return l.map(([a, b, g]) => `${b - y}${a - x}${g}`).sort().join(); };
export function inShape(r, table) { const { c, core } = shapeOf(r), t = outline(table.map((s) => { const g = s && kindOf(r, s.k); return core.has(g) ? g : null; })); return t === outline(c.map((q) => (q && core.has(q[0]) ? q[0] : null))) || t === outline(c.map((q) => (q && core.has(q[0]) ? q[0] : null)), 1); }
// how many of each ingredient of r lie on the table; null when something there does not belong
export function onTable(r, table) { const n = {}; for (const s of table) if (s) { const g = kindOf(r, s.k); if (!g) return null; n[g] = (n[g] ?? 0) + s.n; } return n; }
export const setsOn = (r, table) => { const n = onTable(r, table); if (!n) return 0; let m = Infinity; for (const k in r.inp) m = Math.min(m, Math.floor((n[k] ?? 0) / r.inp[k])); return m === Infinity ? 0 : m; };
// everything the table makes, the likeliest first
export function made(table) {
  const o = []; if (!table.some(Boolean)) return o;
  RECIPES.forEach((r, i) => { const t = setsOn(r, table); if (!t) return; const n = onTable(r, table), even = Object.keys(r.inp).every((k) => n[k] === r.inp[k] * t), need = Object.values(r.inp).reduce((a, b) => a + b); o.push({ r, i, t, score: (inShape(r, table) ? 1000 : 0) + (even ? 200 : 0) + (even && t === 1 ? 100 : 0) + (Object.keys(r.inp).some((k) => k[0] === '#') ? 0 : 50) + need }); });
  return o.sort((a, b) => b.score - a.score);
}
// what the table could still become
export const couldBe = (table) => { const o = []; if (table.some(Boolean)) RECIPES.forEach((r, i) => { if (onTable(r, table)) o.push({ r, i }); }); return o; };

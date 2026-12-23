// bare arm for first person
import * as T from '../vendor/three.module.min.js';
import { hex } from './textures.js';
export function armGeo() {
  const g = new T.BufferGeometry(), v = { p: [], n: [], l: [], a: [], b: [], m: [] }, ix = [];
  const box = (x, y, z, w, h, d, c, c2, pat) => { const a = hex('#' + c), b = hex('#' + c2), G = new T.BoxGeometry(w, h, d), P = G.attributes.position, N = G.attributes.normal, s = v.p.length / 3; for (let i = 0; i < P.count; i++) { v.p.push(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z); v.n.push(N.getX(i), N.getY(i), N.getZ(i)); v.l.push((P.getX(i) + w / 2) * 16 + 64, (P.getY(i) + h / 2) * 16 + 64, (P.getZ(i) + d / 2) * 16 + 64); v.a.push(...a, 0); v.b.push(...b, 0); v.m.push(0, pat, 7, 0); } for (const i of G.index.array) ix.push(s + i); };
  box(0, 0, 0.35, 0.3, 0.3, 0.75, '8a7a5c', '75674c', 5); box(0, 0, -0.16, 0.27, 0.27, 0.32, 'd9a679', 'c48f63', 0); box(0, 0, 0.05, 0.33, 0.33, 0.12, '4a382b', '3d2e24', 5);
  const f = (n, a, s, A = Float32Array, no = false) => g.setAttribute(n, new T.BufferAttribute(new A(a), s, no)); f('position', v.p, 3); f('normal', v.n, 3); f('lp', v.l, 3); f('cA', v.a, 4, Uint8Array, true); f('cB', v.b, 4, Uint8Array, true); f('mt', v.m, 4, Uint8Array); g.setIndex(ix); return g;
}

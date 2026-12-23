import { WorldGen } from './worldgen.js';
import { mesh } from './mesher.js';
let gen = null, key = '';
export function run(m) {
  if (m.t === 'gen') {
    const k = m.seed + ':' + m.dim + ':' + (m.avoid ?? '');
    if (k !== key) { gen = new WorldGen(m.seed, m.dim, m.avoid); key = k; }
    const r = gen.generate(m.cx, m.cz);
    return [{ id: m.id, t: 'gen', blocks: r.blocks, specials: r.specials }, [r.blocks.buffer]];
  }
  const r = mesh(m.chunks, m.cx, m.cz);
  return [{ id: m.id, t: 'mesh', ...r }, [r.lit.buffer, r.dark.buffer, r.water.buffer, r.light.buffer]];
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = (e) => { const [r, tr] = run(e.data); self.postMessage(r, tr); };
  self.postMessage({ t: 'ready' });
}

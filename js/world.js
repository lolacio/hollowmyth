// Chunk streaming, block access, collisions, ray casts.
import { BLOCKS, B, H, chunkKey, cidx, torchHold, HANG } from './blocks.js';
import { WorldGen } from './worldgen.js';

// Far chunks are kept folded up (runs of equal blocks) and unfold on their own when anything reads them.
const FAR = 11.5;
class Chunk {
  constructor(cx, cz) { this.cx = cx; this.cz = cz; this.raw = this.runs = null; this.meshed = this.pending = this.far = false; this.light = null; }
  get blocks() { return this.raw ?? (this.runs ? this.unfold() : null); }
  set blocks(b) { this.raw = b; this.runs = null; }
  get has() { return !!(this.raw || this.runs); }
  unfold() { const b = new Uint16Array(256 * H), r = this.runs; for (let i = 0, p = 0; i < r.length; i += 2) { b.fill(r[i], p, p + r[i + 1]); p += r[i + 1]; } this.runs = null; return (this.raw = b); }
  fold() { const b = this.raw, o = []; for (let i = 0; i < b.length;) { const v = b[i]; let j = i + 1; while (j < b.length && b[j] === v && j - i < 65535) j++; o.push(v, j - i); i = j; } this.runs = Uint16Array.from(o); this.raw = null; }
}
export class World {
  touched(x, y, z) { const e = this.edits?.get((x >> 4) + ',' + (z >> 4)); return !!e && e.has(y + H * ((z & 15) + 16 * (x & 15))); }
  constructor(R, seed, dim, edits, onSpecial, avoid = '') {
    this.R = R; this.seed = seed; this.dim = dim; this.avoid = avoid; this.gen = new WorldGen(seed, dim, avoid);
    this.edits = edits;                  // Map chunkKey -> Map(index -> id)
    this.chunks = new Map(); this.jobs = new Map(); this.jobId = 1; this.dirty = new Map(); this.onSpecial = onSpecial;
    this.done = []; this.workers = []; this.view = 8; this.alive = true; this.order = [];
    this.startWorkers();
  }
  startWorkers() {
    const n = Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 4) - 1));
    const fail = () => { if (this.local) return; this.local = true; for (const w of this.workers) w.w.terminate(); this.workers = []; import('./worker.js').then((m) => { this.localRun = m.run; for (const j of this.jobs.values()) (this.queue ??= []).push(j.msg); }); };
    for (let i = 0; i < n; i++) {
      try {
        const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), o = { w, busy: 0 };
        w.onmessage = (e) => { if (e.data.t === 'ready') { o.ready = true; return; } o.busy--; this.done.push(e.data); };
        w.onerror = (e) => { console.warn('worker failed, building terrain on the page instead', e.message); fail(); };
        this.workers.push(o);
      } catch (e) { fail(); break; }
    }
    this.watch = setTimeout(() => { if (this.alive && !this.workers.some((w) => w.ready)) fail(); }, 7000);
  }
  send(msg, meta) {
    msg.id = this.jobId++; this.jobs.set(msg.id, { ...meta, msg });
    if (this.local) { (this.queue ??= []).push(msg); return; }
    let b = this.workers[0]; for (const w of this.workers) if (w.busy < b.busy) b = w;
    b.busy++; b.w.postMessage(msg);
  }
  get(x, y, z) {
    if (y < 0) return B.bedrock; if (y >= H) return 0;
    const c = this.chunkAt(x >> 4, z >> 4); return c?.blocks ? c.blocks[y + H * ((z & 15) + 16 * (x & 15))] : -1;
  }
  block(x, y, z) { const id = this.get(x, y, z); return id < 0 ? BLOCKS[0] : BLOCKS[id]; }
  chunkAt(cx, cz) { if (this.lc && this.lc.cx === cx && this.lc.cz === cz) return this.lc; const c = this.chunks.get(chunkKey(cx, cz)); if (c) this.lc = c; return c; }
  light(x, y, z, out) {     // r,g,b,sky as 0..1
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    const c = this.chunkAt(x >> 4, z >> 4);
    if (!c?.light || y < 0) return out.set(0, 0, 0, 1);
    if (y >= H) return out.set(0, 0, 0, 1);
    const v = c.light[cidx(x & 15, y, z & 15)]; return out.set((v & 15) / 15, ((v >> 4) & 15) / 15, ((v >> 8) & 15) / 15, (v >> 12) / 15);
  }
  ready(x, z) { return !!this.chunkAt(x >> 4, z >> 4)?.has; }
  set(x, y, z, id, record = true) {
    if (y < 1 || y >= H || (this.locked && record)) return false;
    const cx = x >> 4, cz = z >> 4, c = this.chunkAt(cx, cz); if (!c?.blocks) return false;
    const i = cidx(x & 15, y, z & 15), old = c.blocks[i]; if (old === id) return false;
    c.blocks[i] = id; this.placed?.(x, y, z, id, old);
    if (record) { const k = chunkKey(cx, cz); let m = this.edits.get(k); if (!m) this.edits.set(k, (m = new Map())); m.set(i, id); this.edited?.(k); }
    const lx = x & 15, lz = z & 15, now = performance.now();
    this.mark(cx, cz, 0);
    if (lx === 0) this.mark(cx - 1, cz, 0); if (lx === 15) this.mark(cx + 1, cz, 0); if (lz === 0) this.mark(cx, cz - 1, 0); if (lz === 15) this.mark(cx, cz + 1, 0);
    const a = BLOCKS[old], b = BLOCKS[id];
    if (a.light || b.light || a.opaque !== b.opaque) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) this.mark(cx + i, cz + j, 1);
    return true;
  }
  mark(cx, cz, pr) { const k = chunkKey(cx, cz), c = this.chunks.get(k); if (!c || (!c.meshed && !c.pending)) return; const p = this.dirty.get(k); if (p === undefined || pr < p) this.dirty.set(k, pr); }
  neighbours(cx, cz) { const a = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const c = this.chunks.get(chunkKey(cx + i, cz + j)); if (!c?.has) return null; } for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) a.push(this.chunks.get(chunkKey(cx + i, cz + j)).blocks); return a; }

  update(px, pz) {
    const cx = Math.floor(px / 16), cz = Math.floor(pz / 16), V = this.view; this.px = px; this.pz = pz;
    if (this.queue?.length && this.localRun) { const m = this.queue.shift(); this.done.push(this.localRun(m)[0]); }
    // finished work
    let budget = V > 16 ? 9 : 5;
    while (this.done.length && budget > 0) {
      const r = this.done.shift(), j = this.jobs.get(r.id); if (!j) continue; this.jobs.delete(r.id);
      const c = this.chunks.get(j.k); if (!c) continue;
      if (r.t === 'gen') {
        c.blocks = r.blocks; const e = this.edits.get(j.k); if (e) for (const [i, id] of e) c.blocks[i] = id;
        c.specials = r.specials; for (const s of r.specials) this.onSpecial(s, c); budget -= 0.3;
      } else {
        c.pending = false; c.far = Math.hypot(c.cx - cx, c.cz - cz) > FAR; c.light = c.far ? null : r.light; budget--;
        if (c.stamp !== j.stamp && c.meshed) { /* a newer edit is on its way, still show this one */ }
        this.R.freeMesh(c.m0); this.R.freeMesh(c.m1); this.R.freeMesh(c.m2);
        c.m0 = this.R.chunkMesh(r.lit, c.cx, c.cz, 'lit'); c.m1 = c.far ? null : this.R.chunkMesh(r.dark, c.cx, c.cz, 'dark'); c.m2 = this.R.chunkMesh(r.water, c.cx, c.cz, 'water'); c.meshed = true;
      }
    }
    // edits first
    for (const [k, p] of [...this.dirty].sort((a, b) => a[1] - b[1])) {
      const c = this.chunks.get(k); if (!c) { this.dirty.delete(k); continue; }
      if (c.pending) continue; if (p > 0 && this.jobs.size > 6) break;
      const n = this.neighbours(c.cx, c.cz); if (!n) continue;
      this.dirty.delete(k); c.pending = true; this.send({ t: 'mesh', cx: c.cx, cz: c.cz, chunks: n }, { k });
    }
    // stream in, nearest first
    if (this.order.V !== V) { this.order = []; for (let i = -V - 1; i <= V + 1; i++) for (let j = -V - 1; j <= V + 1; j++) { const d = Math.hypot(i, j); if (d <= V + 1.6) this.order.push([i, j, d]); } this.order.sort((a, b) => a[2] - b[2]); this.order.V = V; }
    const cap = this.local ? 3 : this.workers.length * 3; let missing = 0;
    if (this.at !== cx + ',' + cz + ',' + V) { this.at = cx + ',' + cz + ',' + V; this.full = 0; } let solid = true;   // `full`: how many of the nearest chunks are known to be finished
    for (let q = this.full; q < this.order.length; q++) { const [i, j, d] = this.order[q];
      const X = cx + i, Z = cz + j, k = chunkKey(X, Z); let c = this.chunks.get(k);
      if (c?.meshed || (d > V && c?.has)) { if (solid) this.full = q + 1; continue; } solid = false;
      if (d <= Math.min(V, 4)) missing++;
      if (this.jobs.size >= cap) { if (d > 4) break; continue; }
      if (!c) { c = new Chunk(X, Z); this.chunks.set(k, c); this.send({ t: 'gen', seed: this.seed, dim: this.dim, avoid: this.avoid, cx: X, cz: Z }, { k }); }
      else if (c.has && !c.pending && d <= V) { const n = this.neighbours(X, Z); if (n) { c.pending = true; this.send({ t: 'mesh', cx: X, cz: Z, chunks: n }, { k }); } }
    }
    this.missing = missing;
    // drop far chunks, hide deep geometry that cannot be seen
    this.tick = (this.tick ?? 0) + 1;
    if (this.tick % 30 === 0) for (const [k, c] of this.chunks) if (Math.hypot(c.cx - cx, c.cz - cz) > V + 3.5) { this.R.freeMesh(c.m0); this.R.freeMesh(c.m1); this.R.freeMesh(c.m2); this.chunks.delete(k); this.dirty.delete(k); if (this.lc === c) this.lc = null; this.onDrop?.(c); }
    if (V > FAR) this.thrift(cx, cz);
    const deepR = this.deep ? 7 : 3.6;
    if (this.tick % 6 === 0) for (const c of this.chunks.values()) if (c.m1) c.m1.visible = Math.hypot(c.cx + 0.5 - px / 16, c.cz + 0.5 - pz / 16) < deepR;
  }
  // A long view distance means thousands of chunks: far ones give back their light, their caves and most of their memory.
  thrift(cx, cz) {
    if (this.tick % 20 === 0) this.sweep = [...this.chunks.values()]; const S = this.sweep; if (!S) return; let n = 6;
    for (let i = 0; i < 260 && S.length && n; i++) { const c = S.pop(), d = Math.hypot(c.cx - cx, c.cz - cz); if (!c.meshed) continue;
      if (c.far) { if (d < FAR - 1) { if (!c.pending) this.mark(c.cx, c.cz, 1); } else if (c.raw && this.ringDone(c)) { c.fold(); n--; } }
      else if (d > FAR + 1 && !c.pending) { c.far = true; c.light = null; this.R.freeMesh(c.m1); c.m1 = null; } }
  }
  ringDone(c) { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = this.chunks.get(chunkKey(c.cx + i, c.cz + j)); if (!q || (!q.meshed && Math.hypot(q.cx * 16 + 8 - this.px, q.cz * 16 + 8 - this.pz) < this.view * 16)) return false; } return true; }
  dispose() { this.alive = false; clearTimeout(this.watch); for (const w of this.workers) w.w.terminate(); for (const c of this.chunks.values()) { this.R.freeMesh(c.m0); this.R.freeMesh(c.m1); this.R.freeMesh(c.m2); } this.chunks.clear(); }

  // walk a ray through blocks. returns {x,y,z,nx,ny,nz,id,d}
  ray(o, d, max, liquids = false) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z); const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
    const ix = 1 / Math.abs(d.x || 1e-9), iy = 1 / Math.abs(d.y || 1e-9), iz = 1 / Math.abs(d.z || 1e-9);
    let tx = (sx > 0 ? x + 1 - o.x : o.x - x) * ix, ty = (sy > 0 ? y + 1 - o.y : o.y - y) * iy, tz = (sz > 0 ? z + 1 - o.z : o.z - z) * iz, t = 0, n = [0, 0, 0];
    for (let i = 0; i < 200 && t <= max; i++) {
      const id = this.get(x, y, z);
      if (id > 0) {
        let b = BLOCKS[id]; if (id === B.torch) { const q = torchHold((i, j, k) => this.block(x + i, y + j, z + k)); if (q >= 0 && q < 4) b = BLOCKS[HANG[q]]; }
        if (b.box) { let h = null; for (const q of b.boxes ?? [b.box]) { const r = rayBox(o, d, x, y, z, q); if (r && (!h || r.t < h.t)) h = r; } if (h && h.t <= max) return { x, y, z, nx: h.n[0], ny: h.n[1], nz: h.n[2], id, d: h.t }; }
        else if (!b.liquid || liquids) return { x, y, z, nx: n[0], ny: n[1], nz: n[2], id, d: t };
      }
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += ix; n = [-sx, 0, 0]; } else if (ty < tz) { y += sy; t = ty; ty += iy; n = [0, -sy, 0]; } else { z += sz; t = tz; tz += iz; n = [0, 0, -sz]; }
    }
    return null;
  }
  clear(a, b) { // line of sight between two points
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1, n = Math.ceil(l * 2);
    for (let i = 1; i < n; i++) { const t = i / n, id = this.get(Math.floor(a.x + dx * t), Math.floor(a.y + dy * t), Math.floor(a.z + dz * t)); if (id > 0 && BLOCKS[id].opaque) return false; } return true;
  }
  hits(x0, y0, z0, x1, y1, z1) {
    for (let x = Math.floor(x0); x <= Math.floor(x1); x++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) for (let y = Math.floor(y0); y <= Math.floor(y1); y++) {
      const id = this.get(x, y, z); if (id === 0) continue; if (id < 0) return true;
      const b = BLOCKS[id]; if (!b.solid) continue; if (!b.box) return true;
      for (const q of b.boxes ?? [b.box]) if (x1 > x + q[0] / 16 && x0 < x + q[3] / 16 && y1 > y + q[1] / 16 && y0 < y + q[4] / 16 && z1 > z + q[2] / 16 && z0 < z + q[5] / 16) return true;
    }
    return false;
  }
  // move a body {x,y,z,vx,vy,vz,w,h}. Steps up ledges of half a block on its own.
  move(e, dt, step = 0.6) {
    const w = e.w / 2, h = e.h, E = 1e-4; const at = (x, y, z) => this.hits(x - w, y, z - w, x + w - E, y + h - E, z + w - E);
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(e.vx), Math.abs(e.vy), Math.abs(e.vz)) * dt / 0.4)); const was = e.ground; e.hitX = e.hitZ = false; e.ground = false;
    for (let i = 0; i < n; i++) {
      const dx = e.vx * dt / n, dy = e.vy * dt / n, dz = e.vz * dt / n;
      if (dy) { if (!at(e.x, e.y + dy, e.z)) e.y += dy; else { let lo = 0, hi = 1; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; at(e.x, e.y + dy * m, e.z) ? (hi = m) : (lo = m); } e.y += dy * lo; if (dy < 0) { e.ground = true; e.fall = e.vy; } e.vy = 0; } }
      for (const ax of ['x', 'z']) {
        const d = ax === 'x' ? dx : dz; if (!d) continue; const X = ax === 'x' ? e.x + d : e.x, Z = ax === 'z' ? e.z + d : e.z;
        if (!at(X, e.y, Z)) { e.x = X; e.z = Z; continue; }
        let up = false;
        if ((e.ground || was) && step) for (const s of [0.26, 0.51, step]) if (s <= step && !at(X, e.y + s, Z) && !at(e.x, e.y + s, e.z)) { e.y += s; e.x = X; e.z = Z; e.stepped = (e.stepped ?? 0) + s; up = true; e.ground = true; break; }
        if (!up) { if (ax === 'x') { e.vx = 0; e.hitX = true; } else { e.vz = 0; e.hitZ = true; } }
      }
    }
    if (!e.ground && e.vy <= 0 && at(e.x, e.y - 0.02, e.z)) e.ground = true;
  }
  surface(x, z, from = H - 2) { for (let y = from; y > 1; y--) { const b = this.block(x, y, z); if (b.solid && b.wave !== 2) return y + 1; } return 2; }
}
function rayBox(o, d, x, y, z, b) {
  let t0 = 0, t1 = 1e9, n = [0, 0, 0]; const p = [o.x, o.y, o.z], v = [d.x, d.y, d.z], c = [x, y, z];
  for (let i = 0; i < 3; i++) { const lo = c[i] + b[i] / 16, hi = c[i] + b[i + 3] / 16; if (Math.abs(v[i]) < 1e-9) { if (p[i] < lo || p[i] > hi) return null; continue; } let a = (lo - p[i]) / v[i], q = (hi - p[i]) / v[i], s = -1; if (a > q) { [a, q] = [q, a]; s = 1; } if (a > t0) { t0 = a; n = [0, 0, 0]; n[i] = s; } t1 = Math.min(t1, q); if (t0 > t1) return null; }
  return { t: t0, n };
}

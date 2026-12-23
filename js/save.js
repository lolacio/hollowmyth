// Worlds live in IndexedDB on the device. When the page has a private database, a compressed copy goes there too.
const NAME = 'hollowmyth'; let dbp = null; const mem = { worlds: new Map(), state: new Map(), chunks: new Map() };
const open = () => (dbp ??= new Promise((ok) => { try { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { for (const s of ['worlds', 'state', 'chunks']) r.result.createObjectStore(s); }; r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null); } catch { ok(null); } }));
export const storageOk = async () => !!(await open());
async function tx(store, mode, fn) { const d = await open(); if (!d) return null; return new Promise((ok, no) => { const t = d.transaction(store, mode); let r; t.oncomplete = () => ok(r?.result ?? r); t.onerror = t.onabort = () => no(t.error); r = fn(t); }); }
const get = async (s, k) => (await open()) ? tx(s, 'readonly', (t) => t.objectStore(s).get(k)) : mem[s].get(k);
const range = (id) => IDBKeyRange.bound(id + '|', id + '|\uffff');
export async function listLocal() { return (await open()) ? ((await tx('worlds', 'readonly', (t) => t.objectStore('worlds').getAll())) ?? []) : [...mem.worlds.values()]; }
export async function saveWorld(meta, state, chunks) { // chunks: [[key, Uint32Array]]
  if (!(await open())) { mem.worlds.set(meta.id, meta); mem.state.set(meta.id, state); for (const [k, v] of chunks) mem.chunks.set(meta.id + '|' + k, v); return; }
  await tx(['worlds', 'state', 'chunks'], 'readwrite', (t) => { t.objectStore('worlds').put(meta, meta.id); t.objectStore('state').put(state, meta.id); const c = t.objectStore('chunks'); for (const [k, v] of chunks) c.put(v, meta.id + '|' + k); });
}
export async function loadChunks(id) { if (!(await open())) return [...mem.chunks].filter(([k]) => k.startsWith(id + '|')).map(([k, v]) => [k.slice(id.length + 1), v]); const [ks, vs] = await Promise.all([tx('chunks', 'readonly', (t) => t.objectStore('chunks').getAllKeys(range(id))), tx('chunks', 'readonly', (t) => t.objectStore('chunks').getAll(range(id)))]); return ks.map((k, i) => [k.slice(id.length + 1), vs[i]]); }
export async function loadWorld(id) { return { meta: await get('worlds', id), state: await get('state', id), chunks: await loadChunks(id) }; }
export async function dropLocal(id) { if (!(await open())) { mem.worlds.delete(id); mem.state.delete(id); return; } await tx(['worlds', 'state', 'chunks'], 'readwrite', (t) => { t.objectStore('worlds').delete(id); t.objectStore('state').delete(id); t.objectStore('chunks').delete(range(id)); }); }

// ---- the cloud copy
const PART = 180000; let col = null, busy = false;
export const cloud = {
  ready: false,
  async init() { try { const c = window.claude; if (!c?.use) return false; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return false; const id = await user.id(); if (!id) return false; col = { db, base: 'data/users/' + id }; this.ready = true; return true; } catch { return false; } },
  doc(n) { return col.db.doc(col.base + '/' + n); },
  async list() { if (!this.ready) return []; try { const s = await col.db.collection(col.base).where('kind', '==', 'meta').get(); return s.docs.map((d) => ({ ...d.data() })).filter((m) => m.meta?.id); } catch { return []; } },
  async push(meta, state, chunks) {
    if (!this.ready || busy) return false; busy = true;
    try { const b = await pack({ state, chunks: chunks.map(([k, v]) => [k, Array.from(v)]) }), n = Math.ceil(b.length / PART) || 1, old = await this.doc(`w-${meta.id}-meta`).get(), slot = old.exists && old.data().slot === 'a' ? 'b' : 'a';
      for (let i = 0; i < n; i++) await this.doc(`w-${meta.id}-${slot}${i}`).set({ kind: 'part', d: b.slice(i * PART, (i + 1) * PART) });
      await this.doc(`w-${meta.id}-meta`).set({ kind: 'meta', slot, parts: n, most: Math.max(n, old.exists ? old.data().most ?? 0 : 0), meta }); return true;
    } catch (e) { console.warn('cloud save skipped:', e?.message); return false; } finally { busy = false; }
  },
  async pull(id) { const m = (await this.doc(`w-${id}-meta`).get()).data(); let s = ''; for (let i = 0; i < m.parts; i++) { const p = await this.doc(`w-${id}-${m.slot}${i}`).get(); if (!p.exists) throw Error('part missing'); s += p.data().d; } const d = await unpack(s); const chunks = d.chunks.map(([k, v]) => [k, Uint32Array.from(v)]); await dropLocal(id); await saveWorld(m.meta, d.state, chunks); return m.meta; },
  async drop(id) { if (!this.ready) return; const r = this.doc(`w-${id}-meta`), s = await r.get(); if (!s.exists) return; const n = s.data().most ?? s.data().parts; await r.delete(); for (const k of ['a', 'b']) for (let i = 0; i < n; i++) try { await this.doc(`w-${id}-${k}${i}`).delete(); } catch { /* never written */ } },
};
async function pack(o) { const s = JSON.stringify(o); if (!window.CompressionStream) return 'j' + s; const b = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); let r = ''; for (let i = 0; i < b.length; i += 24576) r += String.fromCharCode(...b.subarray(i, i + 24576)); return 'z' + btoa(r); }
async function unpack(s) { if (s[0] === 'j') return JSON.parse(s.slice(1)); const b = atob(s.slice(1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text()); }
export const prefs = { get(k, d) { try { return JSON.parse(localStorage.getItem('hm-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hm-' + k, JSON.stringify(v)); } catch { /* private mode */ } } };

// Every world is kept in up to three places: IndexedDB on the device, a packed spare in localStorage, and a private copy in the
// player's account when the page has one. Whichever is newest wins. status says what really happened, so the game never pretends.
const NAME = 'hollowmyth', mem = { worlds: new Map(), state: new Map(), chunks: new Map() };
export const status = { local: 0, spare: 0, cloud: 0, disk: null, fail: null, cloudFail: null };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), limit = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Error(what + ' did not answer')), ms); })]).finally(() => clearTimeout(t)); };
// iPads drop the connection when the app goes to the background. A dead one is thrown away and opened again
let dbp = null, dbErr = null;
const open = () => (dbp ??= limit(new Promise((ok, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { for (const s of ['worlds', 'state', 'chunks']) r.result.createObjectStore(s); }; r.onsuccess = () => { const d = r.result; d.onclose = () => (dbp = null); d.onversionchange = () => { d.close(); dbp = null; }; ok(d); }; r.onerror = () => no(r.error); r.onblocked = () => no(Error('blocked')); }), 5000, 'Device storage').catch((e) => { dbErr = e; dbp = null; throw e; }));
const once = async (store, mode, fn) => { const d = await open(); return limit(new Promise((ok, no) => { const t = d.transaction(store, mode); let r; t.oncomplete = () => ok(r?.result ?? r); t.onerror = t.onabort = () => no(t.error ?? Error('aborted')); r = fn(t); }), 9000, 'Device storage'); };
async function tx(store, mode, fn) { try { const r = await once(store, mode, fn); status.disk = true; return r; } catch { const d = dbp; dbp = null; d?.then((q) => q.close()).catch(() => {}); try { const r = await once(store, mode, fn); status.disk = true; return r; } catch (e) { status.disk = false; throw e; } } }
const range = (id) => IDBKeyRange.bound(id + '|', id + '|\uffff');
const spareKey = (id) => 'hm-w-' + id, spares = () => { const o = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('hm-m-')) try { o.push(JSON.parse(localStorage.getItem(k))); } catch { /* broken */ } } } catch { /* no storage */ } return o; };
export async function listLocal() { const m = new Map(mem.worlds); let l = []; try { l = (await tx('worlds', 'readonly', (t) => t.objectStore('worlds').getAll())) ?? []; } catch { /* the spare is next */ } for (const w of [...l, ...spares()]) if (w?.id && !((m.get(w.id)?.savedAt ?? -1) >= w.savedAt)) m.set(w.id, w); return [...m.values()]; }
export async function saveWorld(meta, state, chunks) { // chunks: [[key, Uint32Array]]
  mem.worlds.set(meta.id, meta); mem.state.set(meta.id, state); for (const [k, v] of chunks) mem.chunks.set(meta.id + '|' + k, v);
  const left = [...mem.chunks].filter(([k]) => k.startsWith(meta.id + '|')); // with whatever an earlier try could not write
  try { await tx(['worlds', 'state', 'chunks'], 'readwrite', (t) => { t.objectStore('worlds').put(meta, meta.id); t.objectStore('state').put(state, meta.id); const c = t.objectStore('chunks'); for (const [k, v] of left) c.put(v, k); }); status.local = Date.now(); status.fail = null; if (mem.worlds.get(meta.id) === meta) { mem.state.delete(meta.id); mem.worlds.delete(meta.id); } for (const [k, v] of left) if (mem.chunks.get(k) === v) mem.chunks.delete(k); } catch (e) { status.fail = e?.message || String(e); throw e; }
}
async function fromDisk(id) { const [meta, state, ks, vs] = await Promise.all([tx('worlds', 'readonly', (t) => t.objectStore('worlds').get(id)), tx('state', 'readonly', (t) => t.objectStore('state').get(id)), tx('chunks', 'readonly', (t) => t.objectStore('chunks').getAllKeys(range(id))), tx('chunks', 'readonly', (t) => t.objectStore('chunks').getAll(range(id)))]); return { meta, state, chunks: (ks ?? []).map((k, i) => [k.slice(id.length + 1), vs[i]]) }; }
export const loadChunks = async (id) => (await loadWorld(id)).chunks;
export async function loadWorld(id) {
  let w = null; try { w = await fromDisk(id); } catch { /* look at the others */ } if (!w?.meta || !w.state) w = null;
  if (!w && mem.state.has(id)) return { meta: mem.worlds.get(id), state: mem.state.get(id), chunks: [...mem.chunks].filter(([k]) => k.startsWith(id + '|')).map(([k, v]) => [k.slice(id.length + 1), v]) };
  // what the device wrote last may be older than what is still in memory or in the spare
  if (w && mem.state.has(id) && mem.worlds.get(id).savedAt > w.meta.savedAt) { const c = new Map(w.chunks); for (const [k, v] of mem.chunks) if (k.startsWith(id + '|')) c.set(k.slice(id.length + 1), v); w = { meta: mem.worlds.get(id), state: mem.state.get(id), chunks: [...c] }; }
  const s = spares().find((q) => q.id === id); if (s && !(w?.meta.savedAt >= s.savedAt)) try { const p = await unwrap(localStorage.getItem(spareKey(id))); return p; } catch { /* broken spare */ }
  return w ?? { meta: null, state: null, chunks: [] };
}
export async function dropLocal(id) { mem.worlds.delete(id); mem.state.delete(id); for (const k of [...mem.chunks.keys()]) if (k.startsWith(id + '|')) mem.chunks.delete(k); try { localStorage.removeItem(spareKey(id)); localStorage.removeItem('hm-m-' + id); } catch { /* no storage */ } try { await tx(['worlds', 'state', 'chunks'], 'readwrite', (t) => { t.objectStore('worlds').delete(id); t.objectStore('state').delete(id); t.objectStore('chunks').delete(range(id)); }); } catch { /* it was never there */ } }

// ---- a whole world as one string: for the spare, the account and the backup code
export const wrap = (meta, state, chunks) => pack({ hm: 1, meta, state, chunks: chunks.map(([k, v]) => [k, Array.from(v)]) });
export async function unwrap(s) { const d = await unpack(s.trim()); if (!d?.meta?.id || !d.state || !Array.isArray(d.chunks)) throw Error('not a world'); return { meta: d.meta, state: d.state, chunks: d.chunks.map(([k, v]) => [k, Uint32Array.from(v)]) }; }
export function putSpare(meta, str) { try { localStorage.setItem(spareKey(meta.id), str); localStorage.setItem('hm-m-' + meta.id, JSON.stringify(meta)); status.spare = Date.now(); return true; } catch { try { localStorage.removeItem(spareKey(meta.id)); localStorage.removeItem('hm-m-' + meta.id); } catch { /* no storage */ } return false; } }
// can anything be written here that is still there after closing? asked once at the start
let asked = false;
export async function check() { try { if (status.disk !== true) await tx('worlds', 'readonly', (t) => t.objectStore('worlds').count()); if (!asked) try { asked = true; navigator.storage?.persist?.()?.catch?.(() => {}); } catch { /* not offered */ } return true; } catch { try { localStorage.setItem('hm-t', '1'); localStorage.removeItem('hm-t'); return true; } catch { return false; } } }

// ---- the copy in the player's account
const PART = 180000; let col = null, busy = null;
const call = async (f) => { try { return await limit(f(), 15000, 'Your account'); } catch (e) { if (e?.code !== 'unavailable') throw e; await wait(900 + Math.random() * 900); return limit(f(), 15000, 'Your account'); } };
export const cloud = {
  ready: false,
  async init() { if (this.ready) return true; try { const c = window.claude; if (!c?.use) { status.cloudFail = 'none'; return false; } const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) { status.cloudFail = 'closed'; return false; } const id = await user.id(); if (!id) { status.cloudFail = 'closed'; return false; } col = { db, base: 'data/users/' + id }; this.ready = true; status.cloudFail = null; return true; } catch (e) { status.cloudFail = e?.message ?? 'closed'; return false; } },
  // the app can take a minute to answer, so ask again for a while
  async connect(then) { for (const s of [0, 3, 8, 20, 45, 90]) { await wait(s * 1000); if (await this.init()) { then?.(); return true; } if (!window.claude?.use && s > 8) return false; } return false; },
  doc(n) { return col.db.doc(col.base + '/' + n); },
  async list() { if (!this.ready) return []; try { const s = await call(() => col.db.collection(col.base).where('kind', '==', 'meta').get()); return s.docs.map((d) => ({ ...d.data() })).filter((m) => m.meta?.id); } catch (e) { status.cloudFail = e?.message ?? 'closed'; return []; } },
  async push(meta, b) {
    if (!this.ready || busy) return false; busy = meta.id;
    try { const n = Math.ceil(b.length / PART) || 1, got = await call(() => this.doc(`w-${meta.id}-meta`).get()), old = got.exists ? got.data() : null, slot = old?.slot === 'a' ? 'b' : 'a', st = meta.savedAt;
      for (let i = 0; i < n; i++) await call(() => this.doc(`w-${meta.id}-${slot}${i}`).set({ kind: 'part', st, d: b.slice(i * PART, (i + 1) * PART) }));
      await call(() => this.doc(`w-${meta.id}-meta`).set({ kind: 'meta', slot, st, parts: n, most: Math.max(n, old?.most ?? 0), prev: old ? { slot: old.slot, st: old.st ?? null, parts: old.parts } : null, meta })); status.cloud = Date.now(); status.cloudFail = null; return true;
    } catch (e) { console.warn('cloud save skipped:', e?.message); status.cloudFail = e?.message ?? 'closed'; if (e?.code === 'revoked') this.ready = false; return false; } finally { busy = null; }
  },
  async read(id, m) { let s = ''; for (let i = 0; i < m.parts; i++) { const p = await call(() => this.doc(`w-${id}-${m.slot}${i}`).get()); if (!p.exists || (m.st && p.data().st !== m.st)) throw Error('part missing'); s += p.data().d; } return s; },
  // if the newest copy was cut off half way, the one before it is still whole
  async pull(id) { const m = (await call(() => this.doc(`w-${id}-meta`).get())).data(); let d, now = 1; try { d = await unpack(await this.read(id, m)); } catch (e) { if (!m.prev) throw e; d = await unpack(await this.read(id, m.prev)); now = 0; } const meta = now ? m.meta : d.meta ?? m.meta, chunks = d.chunks.map(([k, v]) => [k, Uint32Array.from(v)]); await dropLocal(id); await saveWorld(meta, d.state, chunks).catch(() => {}); return meta; },
  async drop(id) { if (!this.ready) return; for (let i = 0; busy === id && i < 40; i++) await wait(250); const r = this.doc(`w-${id}-meta`), s = await call(() => r.get()); if (!s.exists) return; const n = s.data().most ?? s.data().parts; await call(() => r.delete()); for (const k of ['a', 'b']) for (let i = 0; i < n; i++) try { await call(() => this.doc(`w-${id}-${k}${i}`).delete()); } catch { /* never written */ } },
};
async function pack(o) { const s = JSON.stringify(o); if (!window.CompressionStream) return 'j' + s; const b = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); let r = ''; for (let i = 0; i < b.length; i += 24576) r += String.fromCharCode(...b.subarray(i, i + 24576)); return 'z' + btoa(r); }
async function unpack(s) { if (s[0] === 'j') return JSON.parse(s.slice(1)); const b = atob(s.slice(1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text()); }
export const prefs = { get(k, d) { try { return JSON.parse(localStorage.getItem('hm-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hm-' + k, JSON.stringify(v)); } catch { /* private mode */ } } };

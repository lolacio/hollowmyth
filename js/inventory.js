import { ITEMS, GROUPS } from './items.js';
export class Inventory {
  constructor(d = {}) { this.slots = Array.from({ length: 40 }, (_, i) => d.slots?.[i] ?? null).map((s) => (s && ITEMS[s.k] ? s : null)); this.armor = { helm: null, chest: null, legs: null, boots: null, ...(d.armor ?? {}) }; this.charms = d.charms ?? [null, null]; }
  max(k) { return ITEMS[k].stack; }
  room(k, lv) { return this.slots.some((s) => !s || (s.k === k && (s.lv ?? 0) === (lv ?? 0) && s.n < this.max(k))); }
  add(k, n = 1, lv) {
    const m = this.max(k), total = n;
    for (const s of this.slots) if (n && s && s.k === k && (s.lv ?? 0) === (lv ?? 0) && s.n < m) { const t = Math.min(n, m - s.n); s.n += t; n -= t; }
    for (let i = 0; i < 40 && n > 0; i++) if (!this.slots[i]) { const t = Math.min(n, m); this.slots[i] = { k, n: t, ...(lv ? { lv } : {}) }; n -= t; }
    this.changed?.(); if (total > n) this.onAdd?.(k, total - n); return n;
  }
  has(k) { return this.slots.some((s) => s?.k === k); }
  match(k) { return k[0] === '#' ? GROUPS[k] : [k]; }
  count(k) { const m = this.match(k); return this.slots.reduce((a, s) => a + (s && m.includes(s.k) ? s.n : 0), 0); }
  take(k, n = 1) { if (this.free) return true; if (this.count(k) < n) return false; const m = this.match(k); for (let i = 39; i >= 0 && n > 0; i--) { const s = this.slots[i]; if (!s || !m.includes(s.k)) continue; const t = Math.min(n, s.n); s.n -= t; n -= t; if (!s.n) this.slots[i] = null; } this.changed?.(); return true; }
  can(r, times = 1) { if (this.free) return true; for (const k in r.inp) if (this.count(k) < r.inp[k] * times) return false; return true; }
  use(i, n = 1) { const s = this.slots[i]; if (!s || this.free) return; s.n -= n; if (s.n <= 0) this.slots[i] = null; this.changed?.(); }
  json() { return { slots: this.slots, armor: this.armor, charms: this.charms }; }
}

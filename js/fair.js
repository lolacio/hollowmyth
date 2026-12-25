// The world never hands you metal you could not dig up yourself yet. Chests, corpses, shops, bounties, trials and fishing all ask here first.
import { TIERS, ITEMS } from './items.js';

const CEIL = [5, 7, 8, 9, 10, 10, 13], REALM = ['the Verdant Realm', 'Emberdeep', 'Skyreach', 'the Hollow', 'The Unwritten', 'Olympus', 'the Last Horizon'];
const METAL = Object.keys(TIERS).filter((k) => ITEMS[k + '_ingot']);
// things that are not metal but still belong to a later part of the journey
const LATE = { skyiron_ingot: 4, ember_staff: 4, rime_staff: 4, ruby: 5, myth_essence: 6, glider: 8 };
const metalIn = (k) => { const m = /^(?:raw_)?([a-z]+)(?:_|$)/.exec(k)?.[1]; return METAL.includes(m) ? m : null; };
export const tierOf = (k) => { const m = metalIn(k); return m ? TIERS[m].tier : LATE[k] ?? (ITEMS[k]?.relic && ITEMS[k].dmg ? ITEMS[k].tier ?? 0 : 0); };

export const extendFair = (G) => Object.defineProperties(G.prototype, Object.getOwnPropertyDescriptors({
  deepest() { let d = Math.max(this.dim, this.log.deep ?? 0); for (const w of this.log.ways) d = Math.max(d, w.dim); if (!this.creative) this.log.deep = d; return d; },
  // the best metal you can get by yourself: one above your best pickaxe, and never from a realm you have not set foot in
  reach() { if (this.creative) return 99; let t = 2; for (const m in TIERS) if (this.log.got[m + '_pickaxe']) t = Math.max(t, TIERS[m].tier + 1); return Math.min(t, CEIL[this.deepest()] ?? 13); },
  tooSoon(k) { return tierOf(k) > this.reach(); },
  // swaps what comes too early for the best you may have. `sure`: it was won from something that always carries it
  fair(k, n = 1, sure = false) {
    const t = tierOf(k), r = this.reach(); if (t <= r) return [k, n];
    const m = metalIn(k); if (m) { let best = METAL[0]; for (const q of METAL) if (TIERS[q].tier <= r) best = q; const s = k.replace(m, best); return ITEMS[s] ? [s, n] : [best + '_ingot', 3]; }
    if (ITEMS[k].relic) return sure || t <= r + 1 ? [k, n] : ['rune_shard', 4]; return k === 'myth_essence' ? ['echo_stone', n * 2] : ['rune_shard', n + 1];
  },
  whyNot(k) { const t = tierOf(k), D = this.deepest(); if (t > (CEIL[D] ?? 13)) return `Sold once you have been to ${REALM[CEIL.findIndex((c) => c >= t)]}`; const p = Object.values(TIERS).find((q) => q.tier >= t - 1); return `Sold once you have made ${/^[AEIOU]/.test(p.name) ? 'an' : 'a'} ${p.name} Pickaxe`; },
}));

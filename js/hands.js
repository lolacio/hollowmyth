// Everything you do to the screen itself: dragging items between slots, and moving or hiding the buttons.
import { ITEMS } from './items.js';
import { offOk } from './inventory.js';
import { icon } from './ui.js';
import { clamp } from './noise.js';
const $ = (id) => document.getElementById(id);
// what can be moved. `keep`: may not be hidden, because it leads to this very menu
const PARTS = [...[['attack', 'Attack'], ['dodge', 'Dodge'], ['jump', 'Jump'], ['guard', 'Guard'], ['use', 'Use'], ['flask', 'Flask'], ['lock', 'Lock on'], ['view', 'View'], ['scope', 'Scope'], ['run', 'Auto-run'], ['crouch', 'Crouch'], ['soar', 'Fly']].map(([k, n]) => [k, n, `#pads [data-act=${k}]`]), ...[['map', 'Map'], ['bag', 'Bag'], ['journal', 'Quests'], ['world', 'Create'], ['guide', 'Guide'], ['pause', 'Pause']].map(([k, n]) => ['t_' + k, n, `#tools [data-open=${k}]`, k === 'pause']), ['hot', 'Hotbar', '#hot'], ['compass', 'Compass', '#compass'], ['where', 'Place name', '#where'], ['vitals', 'Your health', '#vitals'], ['foe', 'Enemy health', '#foe'], ['tracker', 'Quest list', '#tracker']];
const els = PARTS.map(([id, name, q, keep]) => ({ id, name, el: document.querySelector(q), keep })), side = () => (innerWidth > innerHeight ? 'l' : 'p');

export const extendHands = (UI) => Object.assign(UI.prototype, {
  handsInit() {
    const el = this.el; for (const p of els) p.el.dataset.ed = p.id; this.layApply(); addEventListener('resize', () => { this.layApply(); if (this.panel === 'layout') this.layBar(); });
    el.addEventListener('pointerdown', (e) => this.grab(e)); addEventListener('pointermove', (e) => { this.haul(e); this.layMove(e); }); addEventListener('pointerup', (e) => { this.letGo(e); this.layEnd(e); }); addEventListener('pointercancel', (e) => { this.letGo(e, 1); this.layEnd(e); });
    el.addEventListener('click', (e) => { if (this.noClick) { this.noClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('pointerdown', (e) => { if (this.panel === 'layout') this.layDown(e); }, true);
  },
  // ---- dragging
  // slots are named b0 (bag), x0 (chest), ahelm (worn), c0 (charm), o (off hand). `new:key` comes from the Creative catalogue, h0 is its hotbar
  grab(e) {
    if (this.dg || this.pt || (e.button ?? 0) > 0 || !['bag', 'chest'].includes(this.panel)) return; const s = e.target.closest?.('[data-slot]'); if (this.paint(e, s?.dataset.slot)) return; const n = this.panel === 'bag' && this.tab === 'all' && !s ? e.target.closest?.('[data-do=take],[data-do=hsel]') : null; if (!s && !n) return;
    const key = s ? s.dataset.slot : n.dataset.do === 'take' ? 'new:' + n.dataset.v : 'b' + n.dataset.v, it = key.startsWith('new:') ? { k: key.slice(4), n: ITEMS[key.slice(4)].stack } : this.benchOn() ? (key[0] === 'b' ? this.bagView()[+key.slice(1)] : key[0] === 't' ? this.tbl[+key.slice(1)] : this.tableOut()) : this.at(key); if (!it) return;
    const d = (this.dg = { id: e.pointerId, from: key, it, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', el: s ?? n, half: false, wait: key.startsWith('new:') && e.pointerType !== 'mouse' }); this.noClick = false;
    d.timer = setTimeout(() => { if (this.dg !== d || d.on) return; if (!d.wait && it.n > 1 && key[0] !== 'r') d.half = true; d.wait = false; this.lift(d); }, d.wait ? 230 : 380);
  },
  lift(d) {
    d.on = true; this.dragging = true; const n = d.half ? Math.ceil(d.it.n / 2) : d.it.n, g = (this.ghost ??= document.createElement('div')); g.id = 'ghost'; g.innerHTML = `<img src="${icon(d.it.k)}" alt="">${n > 1 ? `<em>${n}</em>` : ''}`; document.body.append(g); this.el.classList.add('drag'); d.el.classList.add('lifted'); const h = this.el.querySelector('.win>header'); if (h && !h.querySelector('#dropz')) h.insertAdjacentHTML('beforeend', '<div id="dropz">Drop on the ground</div>'); this.G.sfx('ui', null, 0.5, 1.4); this.carry(d.x, d.y); this.creep();
  },
  carry(x, y) {
    const d = this.dg; d.x = x; d.y = y; this.ghost.style.transform = `translate(${x - 32}px,${y - (d.touch ? 62 : 32)}px)`; const t = this.under(x, y); if (t.el !== d.over) { d.over?.classList.remove('over'); d.over = t.el; t.el?.classList.add('over'); } $('dropz')?.classList.toggle('hot', !!t.out); this.ghost.classList.toggle('out', !!t.out);
  },
  under(x, y) { const e = document.elementFromPoint(x, y), s = e?.closest?.('[data-slot]'); if (s) return { el: s, to: s.dataset.slot }; const h = e?.closest?.('[data-do=hsel]'); if (h) return { el: h, to: 'b' + h.dataset.v }; if (!e?.closest?.('.win') || e.closest('#dropz') || (this.tab !== 'all' && this.tab !== 'craft' && this.panel === 'bag' && e.closest('.info'))) return { out: true }; return {}; },
  // near the top or bottom edge of a list the list moves along
  creep() { const d = this.dg; if (!d?.on) return; requestAnimationFrame(() => this.creep()); for (const s of this.el.querySelectorAll('.scroll')) { const r = s.getBoundingClientRect(); if (s.scrollHeight <= s.clientHeight + 1 || d.x < r.left || d.x > r.right || d.y < r.top - 6 || d.y > r.bottom + 20) continue; const v = d.y > r.bottom - 14 ? 6 : d.y < r.top + 14 ? -6 : 0; if (v) { const t = s.scrollTop; s.scrollTop += v; if (s.scrollTop !== t) this.carry(d.x, d.y); } } },
  haul(e) {
    const d = this.dg; if (this.pt) return this.paintOn(e); if (!d || d.id !== e.pointerId) return; if (!d.on) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return; if (d.wait) { clearTimeout(d.timer); this.dg = null; return; } clearTimeout(d.timer); this.lift(d); } this.carry(e.clientX, e.clientY);
  },
  letGo(e, lost) {
    if (this.pt) return this.paintEnd(e); const d = this.dg; if (!d || d.id !== e.pointerId) return; clearTimeout(d.timer); this.dg = null; if (!d.on) return; const t = this.under(d.x, d.y); this.dragging = false; this.ghost.remove(); this.el.classList.remove('drag'); $('dropz')?.remove(); this.noClick = true; setTimeout(() => (this.noClick = false), 60);
    if (!lost) { this.sel = null; if (t.to && t.to !== d.from) this.putItem(d, t.to); else if (t.out) this.toss(d); } if (this.panel === 'bag' || this.panel === 'chest') this.draw();
  },
  place1(s) { const I = this.G.inv; if (s === 'o') return [I, 'off']; const i = +s.slice(1), L = s[0] === 'x' ? this.o.slots : I.slots; return [L, i]; },
  putItem(d, to) {
    if (this.benchOn() && ('tr'.includes(d.from[0]) || 'tr'.includes(to[0]))) return this.tDrop(d, to); const G = this.G, I = G.inv, f = d.from, it = this.at(f) ?? (f.startsWith('new:') ? d.it : null); if (!it) return; const worn = f[0] === 'a' || f[0] === 'c', box = (s) => 'bxo'.includes(s[0]);
    if (f.startsWith('new:')) { if (box(to)) { if (to === 'o' && !offOk(it.k)) return; const [L, i] = this.place1(to); L[i] = { k: it.k, n: it.n }; this.took = it.k; I.changed(); G.sfx('pickup', null, 0.6); } return; }
    if (worn) { if (!box(to) || to === 'o') return; const [L, i] = this.place1(to), was = L[i]; if (was) return this.toast('Drag it to an empty slot'); if (f[0] === 'a') I.armor[f.slice(1)] = null; else I.charms[+f[1]] = null; L[i] = { k: it.k, n: 1 }; G.player.hp = Math.min(G.player.hp, G.player.maxHp); I.changed(); return G.sfx('pickup', null, 0.6); }
    const [A, i] = this.place1(f), D = ITEMS[it.k];
    if (!box(to)) { if (D.kind !== (to[0] === 'a' ? 'armor' : 'charm') || (to[0] === 'a' && D.slot !== to.slice(1))) return this.toast(to[0] === 'a' ? 'That does not go there' : 'Only charms go there'); if (A !== I.slots) return; if (to[0] === 'c') { const j = +to[1], c = I.charms; if (c.includes(it.k)) return this.toast('You already wear this charm'); const old = c[j]; c[j] = it.k; A[i] = old ? { k: old, n: 1 } : null; G.player.hp = Math.min(G.player.hp, G.player.maxHp); I.changed(); return G.sfx('craft', null, 0.6); } return G.equip(i); }
    const [L, j] = this.place1(to), q = L[j]; if ((to === 'o' && !offOk(it.k)) || (f === 'o' && q && q.k !== it.k && !offOk(q.k))) return this.toast('Your off hand holds torches, blocks, food, potions and gadgets'); const n = Math.min(it.n, d.half ? Math.ceil(it.n / 2) : it.n), same = q && q.k === it.k && (q.lv ?? 0) === (it.lv ?? 0) && D.stack > 1;
    if (!q) { L[j] = { ...it, n }; it.n -= n; if (it.n <= 0) A[i] = null; } else if (same) { const t = Math.min(n, D.stack - q.n); q.n += t; it.n -= t; if (it.n <= 0) A[i] = null; } else if (n === it.n) { L[j] = it; A[i] = q; } else return this.toast('That slot is taken');
    I.changed(); G.sfx('pickup', null, 0.6);
  },
  toss(d) {
    const G = this.G, I = G.inv, f = d.from; if (f.startsWith('new:') || (this.benchOn() && f[0] === 'r')) return; if (this.benchOn() && f[0] === 't') return this.tCut(+f.slice(1), d); const it = this.at(f); if (!it) return; let n = 1; if (f[0] === 'a') I.armor[f.slice(1)] = null; else if (f[0] === 'c') I.charms[+f[1]] = null; else { const [L, i] = this.place1(f); n = d.half ? Math.ceil(d.it.n / 2) : d.it.n; const r = it.n - n; L[i] = r > 0 ? { ...it, n: r } : null; }
    G.dropItem({ ...it, n }, G.player.dir()); G.player.hp = Math.min(G.player.hp, G.player.maxHp); I.changed(); G.sfx('pickup', null, 0.7, 0.7);
  },
  // ---- moving the buttons. Saved apart for a screen held sideways and upright, in shares of the screen, so it fits any device
  layOf() { const o = (this.G.opts.lay ??= {}); return (o[side()] ??= {}); },
  layApply() {
    const L = this.layOf(); for (const p of els) { const s = p.el.style, q = L[p.id]; s.translate = s.scale = ''; s.zIndex = q?.x || q?.y ? 1 : ''; /* a moved button is never covered by one that stayed */ p.el.classList.toggle('off', !!q?.h && !p.keep); if (!q) continue; if (q.s && q.s !== 1) { const base = parseFloat(getComputedStyle(p.el).scale) || 1; s.scale = String(+(base * q.s).toFixed(3)); } if (q.x || q.y) s.translate = `${(q.x * innerWidth).toFixed(1)}px ${(q.y * innerHeight).toFixed(1)}px`; }
    for (const p of els) if (L[p.id]) this.layFit(p, L[p.id]);
  },
  // never let a part leave the screen
  layFit(p, q) { const r = p.el.getBoundingClientRect(); if (!r.width) return; const dx = r.left < 2 ? 2 - r.left : r.right > innerWidth - 2 ? Math.max(innerWidth - 2 - r.right, 2 - r.left) : 0, dy = r.top < 2 ? 2 - r.top : r.bottom > innerHeight - 2 ? Math.max(innerHeight - 2 - r.bottom, 2 - r.top) : 0; if (!dx && !dy) return; q.x = (q.x ?? 0) + dx / innerWidth; q.y = (q.y ?? 0) + dy / innerHeight; p.el.style.translate = `${(q.x * innerWidth).toFixed(1)}px ${(q.y * innerHeight).toFixed(1)}px`; },
  layout() { document.body.classList.add('edit'); $('hud').hidden = false; this.stale = true; this.show('<div id="lbar"></div>', 'lay'); this.edSel ??= 'attack'; this.layBar(); },
  layBar() {
    const p = els.find((q) => q.id === this.edSel), q = this.layOf()[p.id] ?? {}; for (const e of els) e.el.classList.toggle('sel', e === p); const b = $('lbar'); if (!b) return;
    b.innerHTML = `<p>Drag anything to move it. Tap it to change it.</p><div class="row"><b>${p.name}</b><button class="btn" data-do="lsize" data-v="-1" aria-label="Smaller">−</button><output>${Math.round((q.s ?? 1) * 100)}%</output><button class="btn" data-do="lsize" data-v="1" aria-label="Bigger">+</button><button class="btn" data-do="lhide" ${p.keep ? 'disabled' : ''}>${q.h ? 'Show' : 'Hide'}</button></div><div class="row"><button class="btn" data-do="lreset" data-v="1">Reset ${p.name}</button><button class="btn" data-do="lreset">Reset all</button><button class="btn go" data-do="ldone">Done</button></div>`;
  },
  layDown(e) {
    const t = e.target.closest?.('[data-ed]'); if (!t || e.target.closest('#lbar')) return; e.preventDefault(); e.stopPropagation(); if (this.ld) return; const p = els.find((q) => q.id === t.dataset.ed); this.edSel = p.id; const L = this.layOf(), q = (L[p.id] ??= {}); this.ld = { id: e.pointerId, p, q, sx: e.clientX, sy: e.clientY, x: q.x ?? 0, y: q.y ?? 0 }; this.layBar();
  },
  layMove(e) { const d = this.ld; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.sx, dy = e.clientY - d.sy; if (!d.on && Math.hypot(dx, dy) < 6) return; d.on = true; d.q.x = d.x + dx / innerWidth; d.q.y = d.y + dy / innerHeight; d.p.el.style.translate = `${(d.q.x * innerWidth).toFixed(1)}px ${(d.q.y * innerHeight).toFixed(1)}px`; this.layFit(d.p, d.q); },
  layEnd(e) { if (this.ld?.id !== e.pointerId) return; this.ld = null; this.G.setOpts({}); },
  layAct(a, v) {
    const L = this.layOf(), id = this.edSel; if (a === 'ldone') { this.G.setOpts({}); this.close(); return true; }
    if (a === 'lsize') { const q = (L[id] ??= {}); q.s = clamp(Math.round(((q.s ?? 1) + v * 0.1) * 10) / 10, 0.6, 1.8); } else if (a === 'lhide') { const q = (L[id] ??= {}); q.h = q.h ? 0 : 1; } else if (a === 'lreset') { if (v) delete L[id]; else this.G.opts.lay[side()] = {}; } else return false; this.layApply(); this.G.setOpts({}); this.layBar(); return true;
  },
});

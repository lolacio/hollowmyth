// The crafting table: a book of recipes you can search, nine squares you lay things on, and your bag.
// Things on the table stay in the bag until you craft, they are only held back. So nothing is ever lost by closing it.
import { ITEMS, RECIPES, GROUPS } from './items.js';
import { icon, nameOf } from './ui.js';
import { canTrack } from './codex.js';
import { shapeOf, kindOf, onTable, setsOn, made, couldBe } from './shapes.js';
const $ = (i) => document.getElementById(i), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const CATS = ['All', 'Tools', 'Weapons', 'Armour', 'Stations', 'Defence', 'Blocks', 'Materials', 'Food', 'Potions', 'Charms', 'Summons', 'Smelting', 'Brewing'], ATCAT = { Smelting: 'smelt', Brewing: 'brew' };
const NEAR = { brew: 'Needs a cauldron nearby', hand: 'Made by hand', craft: 'Needs a workbench nearby', smelt: 'Needs a furnace nearby', anvil: 'Needs a runed anvil nearby' }, HERE = { brew: 'Cauldron in reach', craft: 'Workbench in reach', smelt: 'Furnace in reach. Fuel is used from your bag', anvil: 'Runed anvil in reach', hand: 'Made by hand' };
const VERB = { smelt: 'Smelt', brew: 'Brew' }, PIN = '<svg viewBox="0 0 24 24"><path d="M12 21c5-6 7-8.500 7-12a7 7 0 0 0-14 0c0 3.500 2 6 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z"/></svg>';
const inner = (s) => (s ? `<img src="${icon(s.k)}" alt="${esc(nameOf(s.k))}">${s.n > 1 ? `<em>${s.n}</em>` : ''}${s.lv ? `<u>+${s.lv}</u>` : ''}` : '');

const B = {
  benchOn() { return this.panel === 'bag' && this.tab === 'craft'; },
  benchOpen(o = {}) { this.tbl = Array(9).fill(null); this.rq = ''; this.stn = o.st; this.cat = { smelt: 'Smelting', brew: 'Brewing' }[o.st] ?? (ATCAT[this.cat] ? 'All' : this.cat); if (o.st) this.recipe = null; },
  // ---- what is where
  held(k) { return this.tbl.reduce((a, s) => a + (s?.k === k ? s.n : 0), 0); },
  spare(k) { return this.G.inv.free ? 999 : this.G.inv.count(k) - this.held(k); },
  // the bag as you see it: without what lies on the table. Crafting takes from the last slot first, so this does too
  bagView() { const I = this.G.inv, v = I.slots.map((s) => s && { ...s }); if (I.free) return v; const h = {}; for (const s of this.tbl) if (s) h[s.k] = (h[s.k] ?? 0) + s.n; for (let i = 39; i >= 0; i--) { const s = v[i]; if (!s || !h[s.k]) continue; const t = Math.min(s.n, h[s.k]); h[s.k] -= t; s.n -= t; if (!s.n) v[i] = null; } return v; },
  tidy() { this.tbl ??= Array(9).fill(null); if (this.G.inv.free) return; for (let i = 8; i >= 0; i--) { const s = this.tbl[i]; if (!s) continue; const over = -this.spare(s.k); if (over > 0) { s.n -= over; if (s.n <= 0) this.tbl[i] = null; } } },
  // what the table makes now. The recipe you chose in the book comes first, then what the shape says
  makes() { const l = made(this.tbl), w = l.find((q) => q.i === this.recipe); const near = (q) => (q.r.at === this.stn && this.stn !== 'craft' ? 2 : this.near.has(q.r.at) ? 1 : 0); l.sort((a, b) => near(b) - near(a) || b.score - a.score); return w ? [w, ...l.filter((q) => q !== w)] : l; },
  tableOut() { const m = this.makes()[0]; return m && (this.recipe === null || m.i === this.recipe) && this.near.has(m.r.at) ? { k: m.r.out, n: m.r.n } : null; },
  // ---- laying things down
  lay1(c, k) { const s = this.tbl[c]; if (this.spare(k) < 1) return false; if (s?.k === k) { if (s.n >= ITEMS[k].stack) return false; s.n++; } else this.tbl[c] = { k, n: 1 }; this.wants(k); return true; },
  wants(k) { if (this.recipe !== null && !kindOf(RECIPES[this.recipe], k)) this.recipe = null; },
  // one square under your finger, with the item you chose in the bag
  tPut(c) {
    const it = this.bagView()[+this.sel?.slice(1)]; if (!it) return; if (!this.lay1(c, it.k)) return; this.G.sfx('pickup', null, 0.5, 1.2);
    const v = this.bagView(), i = +this.sel.slice(1); if (!v[i]) { const j = v.findIndex((s) => s?.k === it.k); this.sel = j < 0 ? null : 'b' + j; }
  },
  // the recipe itself, one more set each time. False when the bag has not enough for a whole one
  tFill(only) {
    const r = RECIPES[this.recipe]; if (!r) return; if (!onTable(r, this.tbl)) this.tbl.fill(null); const { c } = shapeOf(r); if (only === undefined && !setsOn(r, this.tbl) && this.tbl.some((s, i) => s && c[i]?.[0] !== kindOf(r, s.k))) this.tbl.fill(null); const n = onTable(r, this.tbl), sets = setsOn(r, this.tbl), pick = (g) => (g[0] === '#' ? [...GROUPS[g]].sort((a, b) => this.spare(b) - this.spare(a))[0] : g);
    const goal = {}; for (const g in r.inp) goal[g] = r.inp[g] * (only === undefined ? sets + 1 : 99) - (n[g] ?? 0); if (only === undefined && sets && Object.keys(goal).some((g) => (g[0] === '#' ? GROUPS[g].reduce((a, k) => a + Math.max(0, this.spare(k)), 0) : this.spare(g)) < goal[g])) return this.toast('You have no more for another one');
    const put = (i, g, m) => { while (m > 0 && goal[g] > 0) { const s = this.tbl[i], k = s ? s.k : pick(g); if ((s && kindOf(r, k) !== g) || !this.lay1(i, k)) return m; m--; goal[g]--; } return m; };
    c.forEach((q, i) => { if (q && (only === undefined || only === i)) put(i, q[0], q[1]); }); if (only !== undefined) return; for (const g in goal) for (let i = 0; i < 9 && goal[g] > 0; i++) if (!c[i] || c[i][0] === g) put(i, g, goal[g]);
  },
  pickRec(i) { this.recipe = i; const r = RECIPES[i]; if (!onTable(r, this.tbl)) this.tbl.fill(null); this.sel = null; this.draw(); },
  // drops: bag to table, square to square, table back to the bag, and the finished thing into the bag
  tDrop(d, to) {
    const f = d.from, c = +to.slice(1); if (f[0] === 'r') return void this.tMake(1); if (to[0] === 'r') return;
    if (to[0] !== 't') { this.tCut(+f.slice(1), d); return; }
    if (f[0] === 't') { const a = this.tbl[+f.slice(1)], b = this.tbl[c]; if (!a) return; const n = d.half ? Math.ceil(a.n / 2) : a.n; if (b && b.k !== a.k) { if (n === a.n) [this.tbl[+f.slice(1)], this.tbl[c]] = [b, a]; } else { const m = Math.min(n, ITEMS[a.k].stack - (b?.n ?? 0)); this.tbl[c] = { k: a.k, n: (b?.n ?? 0) + m }; a.n -= m; if (!a.n) this.tbl[+f.slice(1)] = null; } }
    else { if (f[0] !== 'b' || d.it.lv) return f[0] === 'b' && this.toast('Upgraded gear can not be used up'); const k = d.it.k, b = this.tbl[c]; if (b && b.k !== k) this.tbl[c] = null; const n = Math.min(d.half ? Math.ceil(d.it.n / 2) : d.it.n, this.spare(k), ITEMS[k].stack - (this.tbl[c]?.n ?? 0)); if (n > 0) this.tbl[c] = { k, n: (this.tbl[c]?.n ?? 0) + n }; this.wants(k); }
    this.G.sfx('pickup', null, 0.6);
  },
  tCut(i, d) { const s = this.tbl[i]; if (!s) return; s.n -= d?.half ? Math.ceil(s.n / 2) : s.n; if (s.n <= 0) this.tbl[i] = null; this.G.sfx('pickup', null, 0.5, 0.8); },
  benchTap(s) {
    const i = +s.slice(1); if (s[0] === 'b') this.sel = this.sel === s || !this.bagView()[i] ? null : s;
    else if (s[0] === 'r') { if (this.tableOut()) this.tMake(1); } else if (this.sel?.[0] === 'b') this.tPut(i); else if (this.tbl[i]) this.tCut(i); else if (this.recipe !== null && shapeOf(RECIPES[this.recipe]).c[i]) this.tFill(i); this.draw();
  },
  // slide a finger over the squares to lay one on each
  paint(e, s) { if (!this.benchOn() || s?.[0] !== 't' || this.sel?.[0] !== 'b') return false; this.pt = { id: e.pointerId, last: s, x: e.clientX, y: e.clientY }; this.tPut(+s.slice(1)); this.benchLive(); return true; },
  // a quick finger jumps far between two events: look at the way in between as well
  paintOn(e) { const p = this.pt; if (p?.id !== e.pointerId) return; const X = p.x, Y = p.y, n = Math.ceil(Math.hypot(e.clientX - X, e.clientY - Y) / 16); p.x = e.clientX; p.y = e.clientY; for (let i = 1; i <= n; i++) { const s = document.elementFromPoint(X + ((p.x - X) * i) / n, Y + ((p.y - Y) * i) / n)?.closest?.('[data-slot]')?.dataset.slot; if (!s || s === p.last) continue; p.last = s; if (s[0] === 't' && this.sel) { this.tPut(+s.slice(1)); this.benchLive(); } } },
  paintEnd(e) { if (this.pt?.id !== e.pointerId) return; if (e.type === 'pointerup') this.paintOn(e); this.pt = null; this.noClick = true; setTimeout(() => (this.noClick = false), 60); if (this.benchOn()) this.draw(); },
  // ---- making
  tMake(times) {
    const G = this.G, m = this.makes()[0]; if (!m || !this.near.has(m.r.at)) return; const r = m.r, free = G.inv.free;
    const n = G.craft(r, Math.min(times, m.t), () => { if (free) return Object.entries(r.inp); const use = {}; for (const g in r.inp) for (let j = r.inp[g]; j > 0; j--) { let b = null; for (const s of this.tbl) if (s?.n && kindOf(r, s.k) === g && (!b || s.n > b.n)) b = s; b.n--; use[b.k] = (use[b.k] ?? 0) + 1; } return Object.entries(use); });
    this.tbl = this.tbl.map((s) => (s?.n ? s : null)); this.tidy(); if (n) { this.recipe = m.i; this.gave = true; } return n;
  },
  benchAct(a, v) {
    const G = this.G; switch (a) {
      case 'can': this.can = !this.can; this.fresh = true; break; case 'rclear': this.rq = ''; break; case 'fill': this.tFill(); G.sfx('pickup', null, 0.6); break;
      case 'tclear': if (this.tbl.some(Boolean)) this.tbl.fill(null); else this.recipe = null; this.sel = null; break; case 'make': this.tMake(+v); break;
      case 'makeall': { const r = RECIPES[this.recipe]; this.tbl.fill(null); this.gave = G.craft(r, +v) > 0; this.tidy(); break; }
      default: return false;
    } this.draw(); return true;
  },
  // ---- drawing
  benchList() {
    const I = this.G.inv, near = this.near, q = (this.rq ?? '').trim().toLowerCase(), all = RECIPES.map((r, i) => ({ r, i, nm: ITEMS[r.out].name.toLowerCase(), ok: near.has(r.at) && I.can(r) })).filter((o) => !this.can || o.ok), row = ({ r, i, ok }) => `<button class="rr ${ok ? '' : 'no'} ${i === this.recipe ? 'on' : ''}" data-rec="${i}"><img src="${icon(r.out)}" alt=""><span><b>${esc(ITEMS[r.out].name)}${r.n > 1 ? ` × ${r.n}` : ''}</b><small>${Object.entries(r.inp).map(([k, n]) => `${n} ${esc(nameOf(k))}`).join(', ')}</small></span></button>`, part = (t, l) => (l.length ? `<h4>${t}</h4>${l.map(row).join('')}` : '');
    if (q) { const w = q.split(/\s+/), hit = all.filter((o) => w.every((x) => o.nm.includes(x))).sort((a, b) => b.nm.startsWith(q) - a.nm.startsWith(q) || b.ok - a.ok), use = q.length < 3 ? [] : all.filter((o) => !hit.includes(o) && Object.keys(o.r.inp).some((k) => nameOf(k).toLowerCase().includes(q))).sort((a, b) => b.ok - a.ok); return hit.map(row).join('') + part('Made with it', use) || `<p class="dim">Nothing you can craft has that name${this.can ? ', or you do not have what it needs yet' : ''}.</p>`; }
    const l = all.filter(({ r }) => this.cat === 'All' || (ATCAT[this.cat] ? r.at === ATCAT[this.cat] : r.cat === this.cat)); return part('You can make these now', l.filter((o) => o.ok)) + part('Still missing something', l.filter((o) => !o.ok)) || '<p class="dim">Nothing here can be made with what you carry.</p>';
  },
  benchCells() {
    const r = RECIPES[this.recipe], sh = r && shapeOf(r).c, n = r && onTable(r, this.tbl); return this.tbl.map((s, i) => { const q = !s && sh?.[i] && (n[sh[i][0]] ?? 0) < r.inp[sh[i][0]] ? { k: sh[i][0], n: sh[i][1] } : null; return `<button class="slot ${q ? 'want' : ''}" data-slot="t${i}" aria-label="Square ${i + 1}">${inner(s ?? q)}</button>`; }).join('');
  },
  benchState() {
    const I = this.G.inv, l = this.makes(), w = RECIPES[this.recipe] ?? null, m = l[0] && (!w || l[0].i === this.recipe) ? l[0] : null, r = m?.r ?? w, here = r && this.near.has(r.at), some = this.tbl.some(Boolean); let mx = 0; if (w) { mx = 99; for (const k in w.inp) mx = Math.min(mx, Math.floor(I.count(k) / w.inp[k])); }
    return { l, w, m, r, here, some, mx: here && ITEMS[r.out].stack > 1 ? mx : 0 };
  },
  // the finished thing next to the squares, and what you can do now
  benchOut() {
    const { l, w, m, r, here, some, mx } = this.benchState(), vb = VERB[r?.at] ?? 'Craft', go = m && here, others = (m ? l.slice(1) : l).slice(0, 5), hints = !l.length && !w && some ? couldBe(this.tbl).sort((a, b) => this.G.inv.can(b.r) - this.G.inv.can(a.r)).slice(0, 6) : [], chip = (q) => `<button class="slot alt" data-rec="${q.i}" aria-label="${esc(ITEMS[q.r.out].name)}">${inner({ k: q.r.out, n: q.r.n })}</button>`;
    return `<div class="tres"><svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h10V4l8 8-8 8v-5H3z"/></svg><button class="slot out ${go ? 'go' : r ? 'want' : ''} ${this.gave ? 'gave' : ''}" data-slot="r0" aria-label="Result">${r ? inner({ k: r.out, n: r.n }) : ''}</button></div>`
      + (r ? `<b class="nm">${esc(ITEMS[r.out].name)}${r.n > 1 ? ` × ${r.n}` : ''}</b>${here ? '' : `<p class="lack">${NEAR[r.at]}</p>`}<div class="row">${m ? `<button class="btn go" data-do="make" data-v="1" ${go ? '' : 'disabled'}>${vb}</button>${m.t > 1 ? `<button class="btn" data-do="make" data-v="${m.t}" ${go ? '' : 'disabled'}>${vb} ${m.t * r.n}</button>` : ''}` : `<button class="btn go" data-do="fill">Put items in</button>`}${m && w ? '<button class="btn" data-do="fill">Add more</button>' : ''}${!m && mx > 1 ? `<button class="btn" data-do="makeall" data-v="${mx}">Make ${mx * r.n}</button>` : ''}<button class="btn" data-do="tclear">Clear</button></div>`
        : some ? `<p class="dim">${hints.length ? 'Add more to make one of these:' : 'These make nothing together.'}</p><div class="alts">${hints.map(chip).join('')}</div><div class="row"><button class="btn" data-do="tclear">Clear</button></div>` : '<p class="dim">Tap an item in your bag, then tap the squares. You can also drag it here, or pick a recipe from the list.</p>')
      + (others.length && r ? `<p class="dim">This also makes:</p><div class="alts">${others.map(chip).join('')}</div>` : '') + (r ? `<div class="ton">${this.benchInfo()}</div>` : '');
  },
  benchInfo() {
    const { r, here } = this.benchState(), I = this.G.inv; if (!r) return '<h3>How to craft</h3><p>Lay items on the nine squares. When they make something, it shows next to the arrow.</p><p class="dim">Drag a stack to put it all in one square. Tap an item first, then slide over the squares to lay one on each. Tap a square to take its items back.</p>';
    return `<h3>${esc(ITEMS[r.out].name)}</h3>${this.describe({ k: r.out })}<div class="need">${Object.entries(r.inp).map(([k, n]) => `<div><img src="${icon(k)}" alt=""><span>${nameOf(k)}</span><b class="${I.count(k) < n ? 'lack' : ''}">${I.count(k)} / ${n}</b>${k[0] !== '#' && canTrack('item', k) ? `<button class="pt ${this.G.tracking('item:' + k) ? 'on' : ''}" data-do="trk" data-v="item:${k}" aria-label="Track ${esc(nameOf(k))}">${PIN}</button>` : ''}</div>`).join('')}</div><p class="${here ? 'done' : 'dim'}">${here ? HERE[r.at] : NEAR[r.at]}</p><div class="row">${this.recBtn(r.out)}${this.trkBtn('item', r.out)}</div>`;
  },
  benchBag() { const v = this.bagView(), S = (i) => `<button class="slot ${this.sel === 'b' + i ? 'pick' : ''}" data-slot="b${i}">${inner(v[i])}</button>`; return `<div class="grid">${Array.from({ length: 32 }, (_, i) => S(i + 8)).join('')}</div><div class="grid hotrow">${Array.from({ length: 8 }, (_, i) => S(i)).join('')}</div>`; },
  benchLive() { $('tcells').querySelectorAll('.slot').forEach((e, i) => { const s = this.tbl[i]; e.innerHTML = inner(s); if (s) e.classList.remove('want'); }); $('tout').innerHTML = this.benchOut(); $('tbag').innerHTML = this.benchBag(); },
  craft() {
    this.tidy(); this.win('Bag', `<div class="bench"><div class="bk"><div class="bsrch"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L21 21"/></svg><input id="rq" value="${esc(this.rq ?? '')}" placeholder="Search recipes" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Search recipes"><button data-do="rclear" id="rx" aria-label="Clear the search" ${this.rq ? '' : 'hidden'}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="bf"><select id="rcat" aria-label="Kind of recipe">${CATS.map((c) => `<option ${this.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select><button data-do="can" class="${this.can ? 'on' : ''}" aria-pressed="${!!this.can}">Can make</button></div><div class="bl scroll" id="rl">${this.benchList()}</div></div><div class="tb"><div class="tg" id="tcells">${this.benchCells()}</div><div class="to scroll" id="tout">${this.benchOut()}</div></div><div class="bp scroll" id="tbag">${this.benchBag()}</div><div class="bi info scroll">${this.benchInfo()}</div></div>`, this.tabs()); this.gave = false;
  },
  benchInit() {
    const list = () => { const l = $('rl'); if (l) { l.innerHTML = this.benchList(); l.scrollTop = 0; } };
    this.el.addEventListener('input', (e) => { if (e.target.id !== 'rq') return; this.rq = e.target.value; $('rx').hidden = !this.rq; clearTimeout(this.rt); this.rt = setTimeout(list, 90); });
    this.el.addEventListener('keydown', (e) => { if (e.target.id !== 'rq') return; e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); });
    this.el.addEventListener('change', (e) => { if (e.target.id !== 'rcat') return; this.cat = e.target.value; this.rq = $('rq').value = ''; $('rx').hidden = true; list(); });
  },
};
export const extendBench = (UI) => Object.assign(UI.prototype, B);

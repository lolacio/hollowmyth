// "Show recipes": one page for any item. How it is made, where it comes from and everything it goes into. Tap a thing to follow it.
import { ITEMS, RECIPES, GROUPS } from './items.js';
import { BLOCKS } from './blocks.js';
import { icon, nameOf } from './ui.js';
import { shapeOf } from './shapes.js';
import { whereItem } from './codex.js';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), IDX = new Map(RECIPES.map((r, i) => [r, i]));
const AT = { hand: ['Made by hand'], craft: ['At a workbench', 'workbench'], smelt: ['In a furnace, with fuel', 'furnace'], anvil: ['At a runed anvil', 'anvil'], brew: ['In a cauldron', 'cauldron'] };
for (const a of Object.values(AT)) if (a[1] && !ITEMS[a[1]]) a.length = 1;
const makes = (k) => RECIPES.filter((r) => r.out === k), uses = (k) => RECIPES.filter((r) => Object.keys(r.inp).some((q) => q === k || (q[0] === '#' && GROUPS[q].includes(k))));
const tile = (k, n = 1) => `<button class="rk" data-do="recs" data-v="${k}"><img src="${icon(k)}" alt="" loading="lazy"><span>${esc(nameOf(k))}${n > 1 ? ` × ${n}` : ''}</span></button>`;

const R = {
  recBtn(k) { return `<button class="btn rsh" data-do="recs" data-v="${k}">Show recipes</button>`; },
  recAct(a, v) {
    if (a === 'recs') {
      if (this.panel === 'recipes') (this.rtrail ??= []).push([this.rk, this.recTop()]);
      else { this.rfrom = { panel: this.panel, top: [...this.el.querySelectorAll('.scroll')].map((s) => s.scrollTop) }; this.rtrail = []; this.panel = 'recipes'; }
      this.rk = v; this.fresh = true; this.draw(); return true;
    }
    if (a === 'recback') {
      const p = this.rtrail?.pop(); this.fresh = true; if (p) { this.rk = p[0]; this.draw(); const s = this.el.querySelector('.rmain'); if (s) s.scrollTop = p[1]; return true; }
      const f = this.rfrom; this.panel = f.panel; this.draw(); [...this.el.querySelectorAll('.scroll')].forEach((s, i) => { if (f.top[i]) s.scrollTop = f.top[i]; }); return true;
    }
    if (a === 'recgo') { if (this.rfrom?.panel !== 'bag' || this.tab !== 'craft') this.open('bag', { tab: 'craft' }); this.panel = 'bag'; this.rq = ''; this.cat = 'All'; this.can = false; this.fresh = true; this.pickRec(+v); this.el.querySelector('.rr.on')?.scrollIntoView({ block: 'center' }); return true; }
    return false;
  },
  recTop() { return this.el.querySelector('.rmain')?.scrollTop ?? 0; },
  recCard(r) {
    const I = this.G.inv, at = AT[r.at], here = this.near.has(r.at);
    return `<div class="rcard"><div class="rtop"><span class="mg">${shapeOf(r).c.map((q) => (q ? `<i><img src="${icon(q[0])}" alt="">${q[1] > 1 ? `<em>${q[1]}</em>` : ''}</i>` : '<i></i>')).join('')}</span><svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h10V4l8 8-8 8v-5H3z"/></svg><span class="slot"><img src="${icon(r.out)}" alt="">${r.n > 1 ? `<em>${r.n}</em>` : ''}</span><button class="btn go" data-do="recgo" data-v="${IDX.get(r)}">Craft this</button></div><div class="rneed">${Object.entries(r.inp).map(([k, n]) => `<button data-do="recs" data-v="${k}"><img src="${icon(k)}" alt=""><span>${esc(nameOf(k))}</span><b class="${I.count(k) < n ? 'lack' : ''}">${Math.min(I.count(k), 9999)} / ${n}</b></button>`).join('')}</div><div class="rat ${here ? 'done' : ''}">${at[1] ? `<button data-do="recs" data-v="${at[1]}"><img src="${icon(at[1])}" alt=""><span>${at[0]}${here ? '. In reach' : ''}</span></button>` : `<span>${at[0]}</span>`}</div></div>`;
  },
  recipesPage() {
    const k = this.rk, g = k[0] === '#', d = g ? null : ITEMS[k], M = g ? [] : makes(k), U = g ? RECIPES.filter((r) => k in r.inp) : uses(k), out = new Map(); for (const r of U) if (r.out !== k && !out.has(r.out)) out.set(r.out, r.n);
    const egg = d?.kind === 'egg', only = egg || d?.creative, how = g ? `<h3>Any of these will do</h3><div class="rks">${GROUPS[k].map((q) => tile(q)).join('')}</div>` : M.length ? `<h3>${M.length > 1 ? `${M.length} ways to make it` : 'How to make it'}</h3><div class="rcards">${M.map((r) => this.recCard(r)).join('')}</div>` : `<h3>How to get it</h3><p>${only ? 'It has no recipe. It is only in Creative: open Bag, then Everything.' : `It has no recipe, you have to find it. ${whereItem(k)}`}</p>`;
    const wh = !g && M.length ? whereItem(k).replace(/ ?You can make it\.$/, '') : '';
    this.win('Recipes', `<div class="recv"><div class="info scroll"><img class="icon" src="${icon(k)}" alt=""><h3>${esc(nameOf(k))}</h3>${g ? '' : this.describe({ k }).replace(/<p class="dim">Used for .*?<\/p>/, '')}${wh ? `<p><b>Where to find it:</b> ${wh}</p>` : ''}${g ? '' : `<p class="dim">You carry ${this.G.inv.free ? 'as many as you like' : this.G.inv.count(k).toLocaleString('en')}.</p><div class="row">${this.trkBtn('item', k)}</div>`}</div><div class="rmain scroll">${how}<h3>${out.size ? `Used to make ${out.size} thing${out.size > 1 ? 's' : ''}` : 'Used to make'}</h3>${out.size ? `<div class="rks">${[...out].map(([q]) => tile(q)).join('')}</div>` : `<p class="dim">Nothing is made from it.${d?.kind === 'block' && !BLOCKS[d.block].use ? ' You can build with it.' : ''}</p>`}</div></div>`, `<button class="btn rbk" data-do="recback"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Back</button>`);
  },
};
export const extendRecipes = (UI) => Object.assign(UI.prototype, R);

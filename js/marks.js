// Your own places: waypoints and named areas. They stay on the map, in the save of the world, until you remove them.
import { PINS, pinShape } from './atlas.js';
import { DIMS } from './worldgen.js';

export const INKS = ['#ffe9b0', '#ff9b52', '#ff7f8c', '#e58cff', '#6ad0ff', '#7fe3b0', '#c4e86a'];
export const SIZES = [['Small', 20], ['Medium', 45], ['Large', 90], ['Huge', 180]];
const MAXPIN = 200, MAXAREA = 60, REALM = ['Verdant Realm', 'Emberdeep', 'Skyreach', 'The Hollow', 'The Unwritten', 'Olympus', 'The Last Horizon'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), $ = (i) => document.getElementById(i);
export const pinName = (p) => p.n || (PINS.find((q) => q[0] === p.i) ?? PINS[0])[1];
export const areaName = (a) => a.n || 'Unnamed area';
const X = '<button class="btn x" data-do="mx" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
const FONT = "'Grenze Gotisch','Palatino Linotype',Palatino,serif";

const M = {
  // every change goes into the save a moment later, so a marker is never lost
  mapSaved() { this.mdirty = 1; clearTimeout(this.mst); this.mst = setTimeout(() => this.G.save(), 700); },
  // on a small screen the card takes the left side or the top, so the spot moves into the free half
  mapCentre(x, z) { const w = $('mcv')?.clientWidth ?? 999; this.mv.x = x - (w < 900 && w > 560 ? 180 / this.mv.s : 0); this.mv.z = z - (w <= 560 ? 120 / this.mv.s : 0); },
  newId: (c) => c + Date.now().toString(36) + ((Math.random() * 1296) | 0).toString(36),
  addPin(x, z, i, y) { const L = this.G.log; if (L.pins.length >= MAXPIN) { this.toast(`You have ${MAXPIN} waypoints. Remove one first.`); return null; } const p = { id: this.newId('p'), dim: this.mv.dim, x: Math.floor(x), z: Math.floor(z), i }; if (y !== undefined) p.y = Math.round(y); L.pins.push(p); this.mapSaved(); return p; },
  addArea(x, z) { const L = this.G.log; if (L.areas.length >= MAXAREA) { this.toast(`You have ${MAXAREA} areas. Remove one first.`); return null; } const a = { id: this.newId('a'), dim: this.mv.dim, x: Math.floor(x), z: Math.floor(z), r: 45, n: '' }; L.areas.push(a); this.mapSaved(); return a; },
  marksAct(a, v, b) {
    const G = this.G, L = G.log, P = G.player, s = this.msel, find = () => (s?.pin ? L.pins.find((p) => p.id === s.pin) : L.areas.find((p) => p.id === s?.area)), done = () => { this.mapSide(); this.mapSaved(); return true; }, home = () => { if (this.mv.dim !== G.dim) { this.mv = null; this.mapInit(G.dim); this.map(); } this.mapCentre(P.x, P.z); };
    switch (a) {
      case 'here': { home(); const p = this.addPin(P.x, P.z, 'mark', P.y); if (!p) return true; this.msel = { pin: p.id, x: p.x, z: p.z }; this.mlook = true; return done(); }
      case 'harea': { home(); const p = this.addArea(P.x, P.z); if (!p) return true; this.msel = { area: p.id, x: p.x, z: p.z }; if (this.mv.s * p.r < 60) this.mv.s = this.ms = 60 / p.r; this.mapCentre(P.x, P.z); done(); $('pn')?.focus(); return true; }
      case 'pin': { if (!s) return true; const p = this.addPin(s.x, s.z, v); if (!p) return true; this.msel = { pin: p.id, x: p.x, z: p.z }; this.mlook = false; return done(); }
      case 'parea': { if (!s) return true; const p = this.addArea(s.x, s.z); if (!p) return true; this.msel = { area: p.id, x: p.x, z: p.z }; done(); $('pn')?.focus(); return true; }
      case 'msign': { const p = find(); if (p) p.i = v; return done(); } case 'mink': { const p = find(); if (p) p.c = +v; return done(); } case 'msize': { const p = find(); if (p) p.r = +v; return done(); }
      case 'mlook': this.mlook = !this.mlook; this.mapSide(); return true; case 'mshow': { const p = find(); if (p) p.off = p.off ? undefined : 1; return done(); }
      case 'mmove': this.mmove = s.pin ?? s.area; this.mapSide(); return true; case 'mstay': this.mmove = null; this.mapSide(); return true;
      case 'munpin': if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to remove'; return true; } L.pins = L.pins.filter((p) => p.id !== v); L.areas = L.areas.filter((p) => p.id !== v); L.trk = L.trk.filter((t) => t.t !== 'pin' || t.k !== v); this.msel = null; G.areaT = 0; return done();
      case 'mown': this.mown = !this.mown; b.classList.toggle('on', this.mown); this.mapSide(); return true;
      case 'mfind': { const p = L.pins.find((q) => q.id === v), r = L.areas.find((q) => q.id === v), o = p ?? r; if (!o) return true; if (this.mv.dim !== o.dim) { this.mv = null; this.mapInit(o.dim); this.msel = null; this.map(); } this.mapCentre(o.x, o.z); this.msel = { [p ? 'pin' : 'area']: o.id, x: o.x, z: o.z }; this.mlook = false; if (innerWidth < 700) this.mown = false; this.map(); return true; }
    } return false;
  },
  // a tap on the map while something is being moved puts it down there
  marksTap(x, z) { const L = this.G.log, o = L.pins.find((p) => p.id === this.mmove) ?? L.areas.find((p) => p.id === this.mmove); this.mmove = null; if (!o) return; o.x = Math.floor(x); o.z = Math.floor(z); o.dim = this.mv.dim; delete o.y; this.wy?.delete(o.id); this.msel = { ...this.msel, x: o.x, z: o.z }; this.mapSide(); this.mapSaved(); },
  marksCard(s, cd, dist) {
    const L = this.G.log; if (this.mmove) { cd.innerHTML = `<header><b>Tap the new spot</b></header><p>Drag the map to look around first if you like.</p><button class="btn" data-do="mstay">Leave it where it is</button>`; return; }
    const p = s.pin && L.pins.find((q) => q.id === s.pin), a = s.area && L.areas.find((q) => q.id === s.area), o = p || a; if (!o) { cd.hidden = true; return; } const ink = `<div class="inks">${INKS.map((c, i) => `<button data-do="mink" data-v="${i}" class="${(o.c ?? 0) === i ? 'on' : ''}" style="--c:${c}" aria-label="Colour ${i + 1}"></button>`).join('')}</div>`, rm = `<button class="btn bad" data-do="munpin" data-v="${o.id}">Remove</button>`;
    cd.innerHTML = `<header><input id="pn" maxlength="24" aria-label="Name" placeholder="${p ? 'Name this waypoint' : 'Name this area'}" value="${esc(o.n ?? '')}" autocomplete="off" enterkeyhint="done">${X}</header>`
      + (p ? `${this.mlook ? `<div class="signs">${PINS.map(([k, n]) => `<button data-do="msign" data-v="${k}" class="${p.i === k ? 'on' : ''}" aria-label="${n}"><canvas width="44" height="44" data-pin="${k}" data-ink="${INKS[o.c ?? 0]}"></canvas></button>`).join('')}</div>${ink}` : ''}<p>${dist}</p><div class="row">${this.trkBtn('pin', p.id, 'go')}<button class="btn" data-do="mlook">${this.mlook ? 'Done' : 'Sign and colour'}</button><button class="btn" data-do="mshow">${p.off ? 'Show in the world' : 'Hide in the world'}</button><button class="btn" data-do="mmove">Move</button>${rm}</div>`
        : `<div class="seg">${SIZES.map(([n, r]) => `<button data-do="msize" data-v="${r}" class="${o.r === r ? 'on' : ''}">${n}</button>`).join('')}</div>${ink}<p>${dist}</p><div class="row"><button class="btn" data-do="mmove">Move</button>${rm}</div>`);
    const i = $('pn'); i.addEventListener('input', () => { o.n = i.value.trim().slice(0, 24); this.G.areaT = 0; this.mapSaved(); }); i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); });
  },
  marksList() {
    const G = this.G, L = G.log, P = G.player, d = (o) => (o.dim === G.dim ? `${Math.round(Math.hypot(o.x - P.x, o.z - P.z))} m` : REALM[o.dim]), by = (l) => [...l].sort((a, b) => (b.dim === G.dim) - (a.dim === G.dim) || Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)), row = (o, n) => `<div class="tr" style="--c:${INKS[o.c ?? 0]}"><button data-do="mfind" data-v="${o.id}"><b>${esc(n)}</b><span>${d(o)}</span></button></div>`;
    return `<h4>Waypoints</h4>${by(L.pins).map((p) => row(p, pinName(p))).join('') || '<h4>None yet</h4>'}<h4>Areas</h4>${by(L.areas).map((p) => row(p, areaName(p))).join('') || '<h4>None yet</h4>'}`;
  },
  // named areas lie under everything else on the map, their names above the land at every zoom
  areasDraw(g, sx, sy, w, h, hit) {
    const v = this.mv, sel = this.msel, L = this.G.log.areas.filter((a) => a.dim === v.dim).sort((a, b) => b.r - a.r);
    for (const a of L) { const x = sx(a.x + 0.5), y = sy(a.z + 0.5), r = a.r * v.s, c = INKS[a.c ?? 0]; if (x + r < 0 || y + r < 0 || x - r > w || y - r > h || r < 5) continue; g.beginPath(); g.arc(x, y, r, 0, 6.284); g.globalAlpha = 0.16; g.fillStyle = c; g.fill(); g.globalAlpha = 0.85; g.strokeStyle = c; g.lineWidth = sel?.area === a.id ? 3.5 : 2; g.setLineDash([9, 6]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    for (const a of L) { let x = sx(a.x + 0.5), y = sy(a.z + 0.5); const r = a.r * v.s, t = areaName(a), px = Math.round(Math.max(18, Math.min(40, r * 0.3))); g.font = `700 ${px}px ${FONT}`; const tw = g.measureText(t).width / 2, ny = r > 55 ? y - r * 0.5 : y - Math.max(r, 16) - px * 0.75, cx = Math.max(tw + 10, Math.min(w - tw - 10, x)), cy = Math.max(px, Math.min(h - px, ny)); if (Math.hypot(cx - x, cy - y) > Math.max(r, 24) + px) continue; x = cx; y = cy;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, px * 0.2); g.strokeStyle = '#0a0f11e0'; g.strokeText(t, x, y); g.fillStyle = INKS[a.c ?? 0]; g.fillText(t, x, y); hit.push({ sx: x, sy: y, x: a.x, z: a.z, area: a.id, hw: tw, pr: px * 0.4 }); }
  },
  // which named area you stand in: the smallest one wins
  areaTick(dt) {
    const G = this.G, P = G.player; G.areaT = (G.areaT ?? 0) - dt; if (G.areaT > 0) return; G.areaT = 0.6; let b = null; for (const a of G.log.areas) if (a.dim === G.dim && (!b || a.r < b.r) && Math.hypot(a.x + 0.5 - P.x, a.z + 0.5 - P.z) < a.r + (G.areaIn === a.id ? 3 : 0)) b = a;
    this.areaN = b?.n ?? ''; if (b?.id !== G.areaIn) { const was = G.areaIn; G.areaIn = b?.id; if (b?.n && was !== null && !G.boss) this.note(b.n); }
  },
  // the signs that float over your waypoints while you play
  waysHUD() {
    const G = this.G, P = G.player, box = $('ways'), on = G.opts.signs !== false && !G.scope; const L = on ? G.log.pins.filter((p) => !p.off && p.dim === G.dim).map((p) => ({ p, d: Math.hypot(p.x + 0.5 - P.x, p.z + 0.5 - P.z) })).filter((o) => o.d > 7).sort((a, b) => a.d - b.d).slice(0, 16) : []; if (!L.length && !box.children.length) return;
    while (box.children.length < L.length) { const e = document.createElement('div'); e.innerHTML = '<canvas width="60" height="60"></canvas><b></b><span></span>'; box.append(e); } while (box.children.length > L.length) box.lastChild.remove();
    const top = innerHeight * 0.13 + 24; L.forEach(({ p, d }, i) => {
      const e = box.children[i], c = INKS[p.c ?? 0], key = p.i + c; let y = p.y ?? this.wy?.get(p.id); if (y === undefined) { try { y = Math.max(62, G.world.gen.height(p.x, p.z) + 1); if (G.dim > 1 && y < 50) y = P.y; } catch { y = P.y; } (this.wy ??= new Map()).set(p.id, y); }
      const q = this.proj(p.x + 0.5, y + 2.4, p.z + 0.5); if (!q || q[1] < top || q[0] < -60 || q[0] > innerWidth + 60 || q[1] > innerHeight + 60) { e.style.display = 'none'; return; } e.style.display = '';
      if (e.k !== key) { e.k = key; const g = e.firstChild.getContext('2d'); g.clearRect(0, 0, 60, 60); g.lineJoin = 'round'; pinShape(g, p.i, 30, 28, 17); g.lineWidth = 8; g.strokeStyle = '#0a0f11'; g.stroke(); g.fillStyle = c; g.fill(); e.style.color = c; }
      const near = d < 40 || Math.abs(q[0] - innerWidth / 2) < 150, n = near ? pinName(p) : '', m = `${Math.round(d)} m`; if (e.children[1].textContent !== n) e.children[1].textContent = n; if (e.children[2].textContent !== m) e.children[2].textContent = m; e.style.opacity = near ? 0.95 : 0.6; e.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-100%)`; });
  },
};
export const extendMarks = (UI) => Object.assign(UI.prototype, M);

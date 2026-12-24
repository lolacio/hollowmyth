// Companions: creatures that decided to walk with you. They fight, learn, fall asleep on their feet, and some of them carry you.
import { MOBS } from './mobs.js';
import { ITEMS } from './items.js';
import { petBite } from './night.js';
import { grow } from './moon.js';
import { iconURL } from './itemart.js';
import { clamp } from './noise.js';

const MEAT = ['raw_meat', 'cooked_meat'], FISH = ['raw_fish', 'cooked_fish', 'moonfish', 'goldcarp'], GREEN = ['wheat', 'berries', 'bread'];
// eat: what wins it over. hp, dmg: at level 1. fx: what it gives you while it is with you. ride: it can carry you
export const PALS = {
  fox: { eat: [...MEAT, 'berries'], hp: 55, dmg: 8, sp: 7, fx: { echo: 0.1 }, gives: '+10% echoes', at: 'Meadows and amber woods', calm: 1 },
  gloomwolf: { eat: MEAT, hp: 85, dmg: 12, sp: 7.4, fx: { dmg: 0.05 }, gives: '+5% damage', at: 'Forests at night' },
  boar: { eat: GREEN, hp: 125, dmg: 11, sp: 6.4, fx: { def: 4 }, gives: 'Blocks 4% of damage', at: 'Forests', calm: 1 },
  bear: { eat: [...FISH, 'sky_honey', 'berries'], hp: 200, dmg: 17, sp: 6.6, fx: { def: 6 }, gives: 'Blocks 6% of damage', at: 'Forests and mountains' },
  snow_lynx: { eat: [...FISH, ...MEAT], hp: 105, dmg: 16, sp: 8, fx: { crit: 0.12 }, gives: '+12% critical damage', at: 'Frostfell and the peaks' },
  griffling: { eat: MEAT, hp: 180, dmg: 20, sp: 7.6, fx: { fall: 0.5 }, gives: 'Half fall damage', at: 'Skyreach' },
  hound: { eat: ['coal', 'cinder_gland'], hp: 150, dmg: 20, sp: 8, fx: { fire: 0.3 }, gives: '30% less fire damage', at: 'Emberdeep' },
  phoenixling: { eat: ['cinder_gland', 'sunstone'], hp: 130, dmg: 18, sp: 8, fx: { regen: 0.8 }, gives: 'You slowly regrow health', at: 'Emberdeep' },
  clockwork_hound: { eat: ['copper_ingot', 'iron_ingot'], hp: 250, dmg: 24, sp: 8.4, fx: { stam: 0.15 }, gives: '+15% stamina recovery', at: 'Skyreach and its ruins' },
  marble_lion: { eat: MEAT, hp: 320, dmg: 27, sp: 7.6, fx: { def: 8 }, gives: 'Blocks 8% of damage', at: 'Skyreach' },
  thunderbird: { eat: [...FISH, ...MEAT], hp: 220, dmg: 26, sp: 8.6, fx: { spell: 0.12 }, gives: '+12% spell power', at: 'Stormcrags in Skyreach' },
  bonehound: { eat: ['bone'], hp: 240, dmg: 29, sp: 8.6, fx: { echo: 0.2 }, gives: '+20% echoes', at: 'The Hollow' },
  starhart: { eat: [...GREEN, 'star_dust'], hp: 230, dmg: 20, sp: 9, fx: { regen: 0.7 }, gives: 'You slowly regrow health', at: 'The Unwritten', calm: 1, ride: { run: 13.5, seat: 0.98 } },
  nightmare: { eat: ['bone', 'grave_marrow'], hp: 310, dmg: 31, sp: 9.4, fx: { dmg: 0.08 }, gives: '+8% damage', at: 'The Hollow', ride: { run: 15, seat: 0.95, fx: 'void' } },
  drake: { eat: ['cinder_gland', 'ruby'], hp: 390, dmg: 33, sp: 8.4, fx: { fire: 0.4 }, gives: '40% less fire damage', at: 'The peaks and Emberdeep', ride: { run: 9, air: 17, seat: 1.32, back: 0.1, breath: 'fire' } },
  astral_drake: { eat: ['star_dust', 'star_glass'], hp: 640, dmg: 46, sp: 9, fx: { spell: 0.15, dmg: 0.05 }, gives: '+15% spell power and +5% damage', at: 'The Unwritten', ride: { run: 9, air: 21, seat: 1.55, back: 0.1, breath: 'star' } },
  cerberus: { eat: ['bone', ...MEAT], hp: 1500, dmg: 120, sp: 11, scale: 0.5, fx: { dmg: 0.12, def: 6 }, gives: '+12% damage and blocks 6% of damage', at: 'A gift for the one who beats Zeus', gift: 1, ride: { run: 19, seat: 1.5, back: 0.1, breath: 'fire' } },
};
export const PAL_KEYS = Object.keys(PALS), MAX_OUT = 2, TOP = 50;
const COL = { fire: [1, 0.5, 0.12], star: [0.62, 0.6, 1], void: [0.7, 0.3, 1] }, BAD = ['summon', 'mirror', 'pull', 'phase'], short = (k) => ({ gloomwolf: 'Wolf', boar: 'Boar', bear: 'Bear', fox: 'Fox', snow_lynx: 'Lynx', griffling: 'Griffon', drake: 'Drake' }[k] ?? MOBS[k].name.split(' ').pop());
export const need = (lv) => Math.round(38 * lv ** 1.45);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const L = {
  get palLog() { return (this.log.pals ??= []); },
  palFx(k) { let v = 0; for (const r of this.palLog) if (r.out && !(r.down > this.clock) && PALS[r.k]) v += PALS[r.k].fx[k] ?? 0; return v; },
  palHp(r) { return Math.round(PALS[r.k].hp * grow(r.lv).hp); }, palDmg(r) { return Math.round(PALS[r.k].dmg * grow(r.lv).dmg * (1 + this.player.fx('pack'))); },
  palMob(r) { return this.pals?.find((m) => m.pal === r && !m.gone && !m.dead) ?? null; },
  // ---- winning one over
  addPal(k, lv) { const A = this.palLog, r = { id: (A.reduce((a, q) => Math.max(a, q.id), 0) || 0) + 1, k, name: short(k), lv: clamp(Math.round(lv), 1, TOP), xp: 0, hp: 1, out: A.filter((q) => q.out).length < MAX_OUT ? 1 : 0, mode: 'follow' }; A.push(r); this.log.stat.tamed = (this.log.stat.tamed ?? 0) + 1; this.log.beasts[k] = 1; return r; },
  // the Use button on a creature that could be yours, or already is. true: handled
  palUse(it) {
    const P = this.player, t = P.target, m = P.mobAhead(4.6, (q) => q.pal || (PALS[q.key] && !q.D.boss && !q.src && !q.owner && !q.o.ghost)); if (!m || P.ride || (t && t.d < 1.4)) return false; const k = it?.k, S = PALS[m.key], d = it && ITEMS[k];
    if (m.pal) { const r = m.pal; if (k === 'golden_treat') { if (r.lv >= this.palCap) return this.ui.toast(r.lv >= TOP ? `${r.name} cannot grow any further` : `${r.name} will not outgrow you by more than 5 levels`) ?? true; this.inv.use(P.sel); this.palUp(r, m); return true; } if (S.eat.includes(k) && m.hp < m.maxHp) { this.inv.use(P.sel); m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.4); this.hearts(m); this.sfx('eat', m, 0.7); return true; } if (d && ['block', 'bow', 'staff', 'potion', 'food', 'gadget', 'use'].includes(d.kind)) return false; this.ui.open('pals', { id: r.id }); return true; }
    if (!S.eat.includes(k)) { if (d || (S.calm ? this.creative : !this.palWeak(m))) return false; this.ui.toast(`Hold ${this.palFood(m.key)} to win over the ${m.D.name}`); return true; }
    if (!this.creative && !S.calm && !this.palWeak(m)) { this.ui.toast(`The ${m.D.name} is still too strong to listen. Wear it down first`); return true; }
    if (m.o.champ) { this.ui.toast('A champion bows to nobody'); return true; } if (!this.creative) this.inv.use(P.sel); m.fed = (m.fed ?? 0) + 1; m.fedT = this.clock; this.hearts(m); this.sfx('eat', m, 0.7); m.scare = 0; m.atk = null; m.clearMarks(); m.state = 'stagger'; m.st = 2.4; m.open = false; m.aggro = false; m.foe = null; m.fx = {}; const n = S.calm ? 3 : 2; if (m.fed < n && !this.creative) { this.ui.toast(m.fed === 1 ? 'It eats out of your hand' : 'It is almost yours'); return true; }
    const first = !this.palLog.length, r = this.addPal(m.key, Math.max(1, P.level * 0.7)); if (P.lock === m) P.lock = null; m.gone = true; if (r.out) this.callPal(r, m); this.ui.banner(`${m.D.name} Tamed`, r.out ? 'It fights at your side from now on' : 'It waits at home. Call it from the Companions page', 'gold'); this.sfx('quest'); if (first) this.later(4, () => this.ui.toast('Tap the picture under your health bar to see your companions')); this.save(); return true;
  },
  palWeak(m) { return m.hp < m.maxHp * 0.4; },
  palFood(k) { const n = PALS[k].eat.slice(0, 3).map((q) => ITEMS[q].name.toLowerCase()); return n.length > 1 ? n.slice(0, -1).join(', ') + ' or ' + n.at(-1) : n[0]; },
  hearts(m) { this.parts.burst(m.x, m.y + m.h * 0.9, m.z, [1, 0.35, 0.5], 14, 1.5, 0.09, 1, -1, 1); },
  get palCap() { return Math.min(TOP, this.player.level + 5); },
  palUp(r, m) { r.lv++; r.xp = 0; if (m) { this.palStats(m, r); m.hp = m.maxHp; this.parts.burst(m.x, m.y + m.h * 0.5, m.z, [1, 0.85, 0.35], 40, 3, 0.1, 1, -1, 1.2); } this.sfx('quest', null, 0.5, 1.3); this.ui.toast(`${r.name} reached level ${r.lv}`); },
  palXp(n) { for (const m of this.pals ?? []) { const r = m.pal; if (m.dead || r.lv >= this.palCap) continue; r.xp += n; while (r.xp >= need(r.lv) && r.lv < this.palCap) { const left = r.xp - need(r.lv); this.palUp(r, m); r.xp = left; } } const P = this.player; if (P.ride && P.mount0 && P.mount0.lv < this.palCap) { const r = P.mount0; r.xp += n; if (r.xp >= need(r.lv)) this.palUp(r); } },
  // ---- there it is
  palStats(m, r) { const S = PALS[r.k], D = MOBS[r.k], f = m.maxHp ? m.hp / m.maxHp : 1; m.D = Object.assign(Object.create(D), { name: r.name, folk: 'pal', side: 'pal', passive: 0, neutral: 0, sleeper: 0, tame: 0, hunts: 0, elite: 0, big: 0, regen: 0, reborn: 0, splits: 0, phases: null, armor: 0.05, poise: 30, speed: S.sp, dmg: this.palDmg(r), drops: [], echoes: 0, atk: (D.atk?.length ? D.atk : petBite).filter((a) => !BAD.includes(a.k) && !a.echo) }); m.big = 0; m.maxHp = this.palHp(r); m.hp = m.maxHp * f; },
  callPal(r, at) { const P = this.player, D = MOBS[r.k]; let x = at?.x, y = at?.y, z = at?.z; if (!at) { let ok = 0; for (let i = 0; i < 14 && !ok; i++) { const a = P.yaw + 2.2 + i * 0.45, d = 2.2 + D.w + (i % 3); x = P.x + Math.sin(a) * d; z = P.z + Math.cos(a) * d; y = this.floor(x, P.y + 2, z); ok = Math.abs(y - P.y) < 4 && this.fits(x, y + 0.02, z, D.h, D.w); } if (!ok) return null; } const m = this.spawn(r.k, x, y + 0.02, z, { scale: PALS[r.k].scale ?? 1 }); if (!m) return null; m.pal = r; m.keep = 1; m.maxHp = 1; m.hp = clamp(r.hp || 1, 0.1, 1); this.palStats(m, r); m.fade = 1; this.pals = [...(this.pals ?? []).filter((q) => q.pal !== r), m]; if (!at) this.puff(x, y + D.h * 0.5, z, [0.7, 1, 0.8], 22); return m; },
  homePal(r) { const m = this.palMob(r); if (m) { r.hp = m.hp / m.maxHp; this.puff(m.x, m.y + m.h * 0.5, m.z, [0.7, 1, 0.8], 24); m.gone = true; } r.out = 0; },
  palDown(m) { const r = m.pal; m.gone = true; r.hp = 0.5; r.down = this.clock + 200; this.parts.burst(m.x, m.y + m.h * 0.5, m.z, [0.7, 0.9, 1], 40, 2.6, 0.1, 1, -2, 1.3); this.sfx('die', m, 0.7, 1.3); this.ui.note(`${r.name} is worn out and went home to rest`); },
  restPals() { for (const r of this.palLog) { r.down = 0; r.hp = 1; } for (const m of this.pals ?? []) m.hp = m.maxHp; },
  // once a second
  palTick() {
    const P = this.player; this.pals = (this.pals ?? []).filter((m) => !m.gone && !m.dead); if (P.dead) return; for (const m of this.pals) { const r = m.pal; if (!r.out || !this.palLog.includes(r) || (P.ride && P.mount0 === r)) { m.gone = true; continue; } if (!m.foe) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.025); r.hp = m.hp / m.maxHp; }
    if (!this.trial) for (const r of this.palLog) if (r.out && !(r.down > this.clock) && !(P.ride && P.mount0 === r) && !this.palMob(r) && this.world.ready(Math.floor(P.x), Math.floor(P.z)) && PALS[r.k]) { if (r.down) { r.down = 0; this.ui.note(`${r.name} is back on its feet`); } this.callPal(r); }
    for (const m of this.mobs) if (m.foe?.pal && !m.pal && (m.palT = (m.palT ?? 5) - 1) <= 0) { m.palT = 5 + Math.random() * 3; m.foe = null; m.aggro = true; m.state = m.state === 'dead' ? 'dead' : 'chase'; }
    if (P.ride && P.mount0 && this.boss) { P.dismount(); this.ui.toast('It will not carry you into this fight'); }
  },
  // what a companion does this moment. true: let it fight on by itself
  palThink(m, dt) {
    const P = this.player, r = m.pal, W = this.world, dx = P.x - m.x, dz = P.z - m.z, dy = P.y - m.y, d = Math.hypot(dx, dz), stay = r.mode === 'stay'; m.aggro = false; m.seen = 0; m.scare = 0; m.away = 0; m.wantY = 0;
    if (!stay && (d > 30 || Math.abs(dy) > 14) && !P.flying && (P.ground || P.ride)) { m.gone = true; r.hp = m.hp / m.maxHp; const q = this.callPal(r); if (!q) m.gone = false; return false; }
    m.palT = (m.palT ?? 0) - dt; let f = m.foe; if (f && (f.dead || f.gone || f.D.folk || Math.hypot(f.x - P.x, f.z - P.z) > (stay ? 40 : 24))) f = m.foe = null;
    if (m.palT < 0) { m.palT = 0.35 + Math.random() * 0.2; const F = this.fought?.t > 4 ? this.fought.m : null; let b = null, bs = 1e9; for (const q of this.mobs) { if (q.dead || q.gone || q.D.folk || q.D.passive || (q.D.sleeper && !q.woke)) continue; const e = Math.hypot(q.x - m.x, q.z - m.z), hot = q === P.lock || q === F, mad = q.foe === m || (q.aggro && !q.foe) || q.horde; if (!hot && !mad) continue; if (e > (hot ? 22 : stay ? 11 : 15) || Math.abs(q.y - m.y) > (m.D.fly ? 14 : 7)) continue; const s = e - (hot ? 9 : 0) - (q === f ? 3 : 0); if (s < bs) { bs = s; b = q; } } if (b !== f) { m.foe = b; if (b) m.state = 'chase'; if (m.atk && !b) { m.atk = null; m.clearMarks(); } return false; } }
    if (f) return true; if (m.atk) { m.atk = null; m.clearMarks(); } m.state = 'idle'; const near = 2.4 + m.w, S = m.D.speed;
    if (m.D.fly) m.wantY = clamp(P.y + 1.9 + Math.sin(m.t) * 0.3 - m.y, -5, 5); if (stay || d < near + (m.idle ? 2 : 0)) { m.idle = 1; m.go(0, 0, 0, dt); if (d < 9) m.turn(Math.atan2(-dx, -dz), dt, 2); m.graze = 0; return false; } m.idle = 0; m.turn(Math.atan2(-dx, -dz), dt, 9); m.go(dx, dz, S * clamp((d - near) / 5 + 0.35, 0.35, 1.7), dt); if (!m.D.fly && dy > -3 && m.cliff()) { m.vx *= 0.1; m.vz *= 0.1; } return false;
  },
  // every frame
  runPals(dt) {
    const P = this.player; for (const m of this.pals ?? []) if (!m.dead && !m.gone && m.foe && Math.random() < dt * 2) this.parts.add(m.x, m.y + m.h + 0.2, m.z, 0, 0.5, 0, 0.06, 0.6, [0.5, 1, 0.7], 1, -0.5);
    const el = (this.palEl ??= document.getElementById('pals')); this.palHud = (this.palHud ?? 0) - dt; if (this.palHud < 0 && el) { this.palHud = 0.25; const A = this.palLog, out = A.filter((r) => r.out), h = !A.length ? '' : out.length ? out.map((r) => { const m = this.palMob(r), on = P.ride && P.mount0 === r, f = on ? r.hp || 1 : m ? m.hp / m.maxHp : r.down > this.clock ? 0 : r.hp; return `<i class="${r.down > this.clock ? 'down' : f < 0.3 ? 'low' : ''}" style="--p:${Math.round(clamp(f, 0, 1) * 100)}"><img src="img/mob_${r.k}.jpg" alt="${esc(r.name)}"></i>`; }).join('') : '<i class="none"><svg viewBox="0 0 24 24"><path d="M12 12c-3 0-5 2.500-5 5s2.500 2.500 5 2.500 5 0 5-2.500-2-5-5-5zM5 9.500v2M9.500 5v2.500M14.500 5v2.500M19 9.500v2"/></svg></i>'; if (h !== this.palH) { this.palH = h; el.innerHTML = h; el.hidden = !h; } }
  },
  // ---- on its back
  ridePal(r) { const P = this.player, S = PALS[r.k]; if (!S.ride) return; if (P.ride) P.dismount(); if (r.down > this.clock) return this.ui.toast(`${r.name} is still resting`); if (this.boss) return this.ui.toast('It will not carry you into this fight'); if (!P.mount(r)) return; if (!r.out) { const o = this.palLog.filter((q) => q.out); if (o.length >= MAX_OUT) this.homePal(o[0]); r.out = 1; } const m = this.palMob(r); if (m) { r.hp = m.hp / m.maxHp; m.gone = true; } this.ui.toast(S.ride.air ? 'Hold Jump to climb, Guard to sink, Attack to breathe fire, Dodge to get off' : S.ride.breath ? 'Hold Attack to breathe fire, Dodge to get off' : 'Attack to strike with its hooves, Dodge to get off'); },
  // Attack, while you sit on it
  palStrike(dt, I) {
    const P = this.player, r = P.mount0, S = PALS[r.k].ride, dmg = this.palDmg(r); P.rideCd = Math.max(0, (P.rideCd ?? 0) - dt);
    if (S.breath) { const go = I.attack && (this.creative || P.fo > 1); I.pressed.delete('attack'); if (I.attack && !go && !P.rideTold) { P.rideTold = 1; this.ui.pulse('fo'); this.ui.toast('It is out of breath. Focus returns over time'); } if (!I.attack) P.rideTold = 0; if (!go) return; if (!this.creative) P.fo = Math.max(0, P.fo - 13 * dt); P.combat = 6; const c = COL[S.breath], d = P.dir(), e = { x: P.x - Math.sin(P.yaw) * 2, y: P.y + S.seat + 0.3, z: P.z - Math.cos(P.yaw) * 2 }; P.puff = (P.puff ?? 0) + dt * 110; while (P.puff > 1) { P.puff--; const v = 19 + Math.random() * 7, j = () => (Math.random() - 0.5) * 6; this.parts.add(e.x, e.y, e.z, d.x * v + j(), d.y * v + j() * 0.7, d.z * v + j(), 0.2 + Math.random() * 0.3, 0.8, [c[0], c[1] * (0.7 + Math.random() * 0.5), c[2]], 1, -0.5); }
      if (P.rideCd > 0) return; P.rideCd = 0.22; this.sfx('cast', null, 0.4, 0.5); for (const m of this.mobs) { if (m.dead || m.D.folk) continue; const q = m.center(), x = q.x - e.x, y = q.y - e.y, z = q.z - e.z, l = Math.hypot(x, y, z); if (l > 17 + m.w || (x * d.x + y * d.y + z * d.z) / (l || 1) < 0.86 - Math.min(0.4, m.w / (l + 1)) || !this.world.clear(e, q)) continue; m.hurt(dmg * 0.42 * P.mastery(m), 5, { x: x / l, z: z / l }, { kb: 1 }); if (!m.dead) this.infect(m, 'fire', dmg); } return; }
    if (!I.take('attack') || P.rideCd > 0) return; P.rideCd = 0.9; const s = Math.sin(P.yaw), c = Math.cos(P.yaw); P.vx -= s * 9; P.vz -= c * 9; P.combat = 6; this.playerBlast(P.x - s * 2.2, P.y, P.z - c * 2.2, 2.8, dmg * 1.5, COL[S.fx] ?? [0.8, 0.85, 1]);
  },
  // Companions page
  palPage() {
    const A = this.palLog, o = this.ui.o, tab = o.tab ?? (A.length ? 'mine' : 'who'), T = [['mine', 'Mine'], ['who', 'Who you can tame']].map(([k, n]) => `<button class="tab ${tab === k ? 'on' : ''}" data-do="ptab" data-v="${k}">${n}</button>`).join(''); let h;
    if (tab === 'who') h = `<p class="dim" style="margin-bottom:12px">Calm animals follow you after three meals. Wild ones have to be worn down below 40% health first, then fed twice: hold the food and tap Use.</p><div class="pals">${PAL_KEYS.map((k) => { const S = PALS[k], n = A.filter((r) => r.k === k).length; return `<div class="pal"><img src="img/mob_${k}.jpg" alt="" loading="lazy"><div><b>${MOBS[k].name}</b>${S.ride ? `<em>${S.ride.air ? 'You can fly on it' : 'You can ride it'}</em>` : ''}<p>${S.at}. ${S.gives}.</p><p class="eat">${S.eat.slice(0, 4).map((q) => `<img src="${iconURL(q)}" alt="">${ITEMS[q].name}`).join(' ')}</p>${this.creative ? `<button class="btn" data-do="pget" data-v="${k}">Take one</button>` : n ? `<p class="ok">You have ${n}</p>` : ''}</div></div>`; }).join('')}</div>`;
    else h = !A.length ? '<p>You have no companions yet.</p>' : `<p class="dim" style="margin-bottom:12px">Two of them can walk with you at a time. Give one its favourite food to heal it, or a Golden Treat for a whole level.</p><div class="pals">${[...A].sort((a, b) => b.out - a.out || b.lv - a.lv).map((r) => { const S = PALS[r.k], m = this.palMob(r), dn = r.down > this.clock, f = m ? m.hp / m.maxHp : dn ? 0 : r.hp, on = this.player.ride && this.player.mount0 === r, b = (a, t, c = '') => `<button class="btn ${c}" data-do="${a}" data-v="${r.id}">${t}</button>`; return `<div class="pal ${r.id === o.id ? 'sel' : ''}"><img src="img/mob_${r.k}.jpg" alt=""><div>${o.ren === r.id ? `<div class="row"><input id="pname" maxlength="18" value="${esc(r.name)}" autocomplete="off">${b('pok', 'Save', 'go')}</div>` : `<b>${esc(r.name)}</b><em>${on ? 'You are riding it' : dn ? `Resting, ${Math.ceil((r.down - this.clock) / 60)} min left` : r.out ? (r.mode === 'stay' ? 'Waiting' : 'With you') : 'At home'}</em>`}<p>${MOBS[r.k].name}, level ${r.lv}. ${this.palHp(r)} health, ${this.palDmg(r)} damage. ${S.gives}.</p><div class="bar hp"><b style="transform:scaleX(${clamp(f, 0, 1)})"></b></div><div class="bar xp"><b style="transform:scaleX(${r.lv >= this.palCap ? 1 : clamp(r.xp / need(r.lv), 0, 1)})"></b></div><div class="btns">${on ? '' : r.out ? b('phome', 'Send home') : b('pcall', 'Call', 'go')}${r.out && !on && !dn ? b('pstay', r.mode === 'stay' ? 'Follow me' : 'Wait here') : ''}${S.ride && !on && !dn ? b('pride', S.ride.air ? 'Fly' : 'Ride', 'go') : ''}${b('pren', 'Rename')}${o.del === r.id ? b('pgone', 'Really let go?', 'bad') : b('pdel', 'Set free')}</div></div></div>`; }).join('')}</div>`;
    this.ui.win('Companions', `<div class="body scroll">${h}</div>`, T); const n = document.getElementById('pname'); if (n) n.focus();
  },
  palAct(a, v) {
    const ui = this.ui, o = ui.o, r = this.palLog.find((q) => q.id === +v), draw = () => (ui.draw(), true); switch (a) {
      case 'ptab': o.tab = v; ui.fresh = true; return draw(); case 'pget': { const q = this.addPal(v, this.player.level); this.ui.toast(`${MOBS[v].name} is yours`); if (q.out) this.callPal(q); return draw(); }
      case 'pcall': { const L = this.palLog.filter((q) => q.out); if (L.length >= MAX_OUT) this.homePal(L[0]); r.out = 1; r.mode = 'follow'; if (r.down > this.clock) ui.toast(`${r.name} is still resting and comes when it is ready`); else this.callPal(r); return draw(); } case 'phome': this.homePal(r); return draw(); case 'pstay': r.mode = r.mode === 'stay' ? 'follow' : 'stay'; return draw();
      case 'pride': ui.close(); this.ridePal(r); return true; case 'pren': o.ren = r.id; return draw(); case 'pok': { const n = document.getElementById('pname')?.value.trim(); if (n) { r.name = n.slice(0, 18); const m = this.palMob(r); if (m) m.D.name = r.name; } o.ren = 0; return draw(); } case 'pdel': o.del = r.id; return draw();
      case 'pgone': if (this.player.ride && this.player.mount0 === r) this.player.dismount(); this.homePal(r); this.log.pals = this.palLog.filter((q) => q !== r); o.del = 0; ui.toast(`${r.name} walks back into the wild`); return draw(); } return false;
  },
};
export const extendPals = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(L));

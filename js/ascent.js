// Playing Olympus: endless waves in every temple, Kleos for how far you got, the gifts of the gods, and the gods themselves.
import { MOBS } from './mobs.js';
import { Drop } from './entities.js';
import { ITEMS } from './items.js';
import { icon } from './ui.js';
import { ARENAS } from './olympians.js';
import { TEMPLES, DECK } from './olympus.js';
import { iconURL } from './itemart.js';
import { B } from './blocks.js';
import { TEAR } from './laststand.js';

const { hypot, min, max, round, floor, random, sin, cos, PI, pow } = Math, START = { x: 0.5, y: DECK + 1, z: 30.5 };
// what Prometheus can kindle in you: [god, name, picture, shelf, levels (0: no end), first price, growth, what it does at level n]
const pc = (v) => Math.round(v * 100) + '%';
export const GIFTS = {
  ares: ['Ares', 'Wrath of Ares', 'ring_might', 'power', 10, 80, 1.42, (n) => `+${pc(n * 0.4)} damage`],
  artemis: ['Artemis', 'Eye of the Huntress', 'moonbow', 'power', 5, 120, 1.55, (n) => `${pc(n * 0.05)} of your hits strike for double`],
  zeus: ['Zeus', 'Chain Lightning', 'keraunos', 'power', 3, 600, 2.2, (n) => (n ? `Every fourth hit jumps to ${1 + n * 2} enemies for ${pc(0.3 + n * 0.2)} of its damage` : 'Your hits do not jump')],
  nike: ['Nike', 'Song of Victory', 'king_plume', 'power', 5, 150, 1.6, (n) => `+${pc(n * 0.03)} damage for each wave you have cleared in this run, up to ten`],
  atlas: ['Atlas', 'Shoulders of Atlas', 'giant_belt', 'power', 5, 110, 1.5, (n) => `Your hits break a stance ${pc(n * 0.16)} faster`],
  hecate: ['Hecate', 'Torches of Hecate', 'ring_focus', 'power', 5, 100, 1.5, (n) => `Every hit gives back ${n * 2} more focus`],
  athena: ['Athena', 'Aegis Heart', 'ring_vigor', 'life', 8, 80, 1.45, (n) => `+${pc(n * 0.25)} health`],
  hephaestus: ['Hephaestus', 'Tempered Skin', 'forgebreaker', 'life', 6, 120, 1.55, (n) => `${pc(n * 0.05)} less damage taken`],
  hera: ['Hera', 'Crown of Hera', 'myth_crown', 'life', 5, 140, 1.55, (n) => `Every wave and every god begins with a shield of ${pc(n * 0.1)} of your health`],
  apollo: ['Apollo', 'Sun in a Bottle', 'sun_signet', 'life', 5, 160, 1.5, (n) => `+${n} flask charge${n === 1 ? '' : 's'}`],
  poseidon: ['Poseidon', 'Pull of the Tide', 'ring_tide', 'life', 5, 130, 1.5, (n) => `Every kill heals ${n * 1.5}% of your health`],
  hades: ['Hades', 'Not Yet', 'reaper_coin', 'life', 3, 500, 2.4, (n) => (n ? `You rise again ${n === 1 ? 'once' : n + ' times'} in each run and each boss fight` : 'Death is death')],
  hermes: ['Hermes', 'Winged Sandals', 'ring_wind', 'luck', 5, 90, 1.5, (n) => `+${pc(n * 0.04)} speed and stamina`],
  dionysus: ['Dionysus', 'Feast of Dionysus', 'myth_feast', 'luck', 5, 200, 1.6, (n) => `+${pc(n * 0.1)} Kleos`],
  tyche: ['Tyche', 'Horn of Plenty', 'bull_horn', 'luck', 5, 110, 1.5, (n) => `${pc(n * 0.03)} of your kills refill a flask charge`],
  flame: ['Prometheus', 'The Stolen Fire', 'ember_heart', 'luck', 0, 900, 1.13, (n) => `+${pc(n * 0.05)} damage and +${pc(n * 0.03)} health. It never stops growing`],
};
export const giftPrice = (k, n) => { const [, , , , , a, g] = GIFTS[k]; return round((a * pow(g, n)) / 5) * 5; };
export const kleosFor = (n) => 5 * n * (n + 1);
const LINES = ['They chained me for one flame. I have been counting debts ever since.', 'You came back. Most only fall once.', 'The gods fight with everything they have. So take a little of it.', 'Talos has one vein. It ends at his right heel, behind him.', 'Ares gets faster as he bleeds. Do not get greedy at the end.', 'Every god up there was afraid of someone once.'];

const M = {
  get oly() { const O = (this.log.oly ??= { k: 0, up: {}, best: {} }); return O; },
  olyUp(k) { return this.dim === 5 ? this.oly.up[k] ?? 0 : 0; },
  get olyDone() { return !!this.log.bosses?.zeus; },
  // the road opens once every legend of the five realms has fallen
  get olyNeeds() { return Object.keys(MOBS).filter((k) => MOBS[k].boss && !MOBS[k].terror && !MOBS[k].olymp && !MOBS[k].hz && !this.log.bosses[k]); },
  get olyReady() { return !!this.oly.in || this.creative || !this.olyNeeds.length; },
  get olyName() { return this.dim === 5 ? TEMPLES[this.olyAt]?.name : null; },
  olyOpened() { return Object.keys(TEMPLES).filter((k) => this.log.bosses[k]).join(';'); },
  olyFx(k) { return k === 'speed' ? this.olyUp('hermes') * 0.04 + this.hzUp('comet') * 0.06 : 0; },
  olyMul() { return (1 + this.olyUp('ares') * 0.4) * (1 + this.olyUp('flame') * 0.05) * (1 + this.olyUp('nike') * 0.03 * min(10, this.run?.done ?? 0)); },
  get olyLife() { return this.dim === 5 ? (1 + this.olyUp('athena') * 0.25) * (1 + this.olyUp('flame') * 0.03) : 1; },
  // every blow the hero lands here
  olyHit(m, dmg, o) { if (m.D.aegis) { if (this.aegisHit(m)) return 0; if (!o.dot && m.state !== 'stagger' && !(m.openT > 0) && m.atk?.phase !== 'rec') { dmg *= 1 - m.D.aegis; this.sparks(m.x, m.y + m.h * 0.6, m.z, [0.6, 0.85, 1], 3); } }
    dmg *= this.olyMul(); if (o.by || o.dot) return dmg; const P = this.player; if (!o.crit && random() < this.olyUp('artemis') * 0.05) { dmg *= 2; o.crit = true; }
    if (!this.olyArc) { P.fo = min(P.maxFo, P.fo + this.olyUp('hecate') * 2); const z = this.olyUp('zeus'); if (z && (this.olyN = (this.olyN ?? 0) + 1) % 4 === 0) { this.olyArc = 1; try { this.chain(m, (dmg / this.olyMul()) * (0.3 + z * 0.2), 1 + z * 2, 11); } finally { this.olyArc = 0; } this.sfx('cast', null, 0.5, 1.7); } }
    return dmg;
  },
  // the soft place behind the bronze heel
  weakHit(m, dmg, o) {
    const w = m.D.weak, s = o.at ?? this.player, x = s.x - m.x, z = s.z - m.z, l = hypot(x, z) || 1, back = (x * sin(m.yaw) + z * cos(m.yaw)) / l; if (back < 0.3 || s.y > m.y + 4) { if (!m.told && (m.dull = (m.dull ?? 0) + 1) > 6) { m.told = 1; this.ui.note('Bronze all the way through. Get behind him: ' + w.say.toLowerCase()); } return dmg; }
    const down = m.state === 'stagger'; dmg *= down ? 1.5 : w.k; o.crit = true; for (let i = 0; i < 14; i++) this.parts.add(m.x + sin(m.yaw) * m.w * 0.3 + random() - 0.5, m.y + 1 + random(), m.z + cos(m.yaw) * m.w * 0.3 + random() - 0.5, sin(m.yaw) * (3 + random() * 5), 2 + random() * 4, cos(m.yaw) * (3 + random() * 5), 0.16, 0.8, [1, 0.7, 0.15], 1, 9);
    if (down || this.clock < (m.wkT ?? 0)) return dmg; m.wk = (m.wk ?? 0) + dmg; if (m.wk > m.maxHp * 0.12) { m.wk = 0; m.wkT = this.clock + 18; m.stagger(5.5, true); this.shake(1); this.sfx('boom', m, 1, 0.5); this.ui.banner('He Goes Down', 'Hit him while the ichor runs out', 'gold'); } return dmg;
  },
  olyShield() { const n = this.olyUp('hera'); this.ward5 = n ? round(this.player.maxHp * n * 0.1) : 0; },
  olyTake(d) { d *= 1 - this.olyUp('hephaestus') * 0.05; if (this.ward5 > 0) { const a = min(this.ward5, d); this.ward5 -= a; d -= a; const P = this.player; this.sparks(P.x, P.y + 1.2, P.z, [1, 0.85, 0.4], 12); if (this.ward5 <= 0) this.sfx('break', null, 0.6, 1.7); } return d; },
  olyRevive() { if (this.dim !== 5 || !(this.revs > 0)) return false; const P = this.player; this.revs--; P.hp = P.maxHp * 0.6; P.iframe = 2.6; P.stun = 0; P.venom = P.burn = P.hex = 0; this.playerBlast(P.x, P.y, P.z, 9, P.power() * 3, [0.45, 1, 0.75], 'soul'); this.ui.banner('Not Yet', this.revs ? `Hades will let you go ${this.revs === 1 ? 'once' : this.revs + ' times'} more` : 'That was the last one', 'gold'); this.sfx('heal'); return true; },
  olyKill(m) { const P = this.player, t = this.olyUp('poseidon'); if (t && !P.dead) P.hp = min(P.maxHp, P.hp + P.maxHp * 0.015 * t); if (random() < this.olyUp('tyche') * 0.03 && P.flask < P.flaskTop) { P.flask++; this.ui.note('Tyche fills your flask'); } },

  // ---- the endless waves
  olyStart(id) {
    if (this.run || this.boss) return; const T = TEMPLES[id], A = ARENAS[id], P = this.player; if (P.ride) P.dismount(); this.run = { id, T, A, n: 0, done: 0, live: [], queue: [], size: 0, wait: 1.2, rest: 0 }; this.revs = this.olyUp('hades'); this.oly.run = { id, n: 0 };
    this.ui.banner(T.name, 'They will not stop coming. Neither should you', 'boss'); this.sfx('roar', null, 0.8, 0.8); this.save();
  },
  olyNext() {
    const R = this.run, A = R.A; R.n++; R.rest = 0; const n = R.n, mini = n % 5 === 0, total = min(26, 4 + round(n * 1.1)), L = A.mobs.filter((q) => q[2] <= n), sum = L.reduce((s, q) => s + q[1], 0); R.boost = pow(1.08, n - 1) * (A.hp ?? 1); R.pow = pow(1.05, n - 1) * (A.dmg ?? 1);
    R.queue = Array.from({ length: mini ? round(total * 0.6) : total }, () => { let r = random() * sum; for (const q of L) if ((r -= q[1]) <= 0) return [q[0], n > 5 && random() < min(0.25, n * 0.012)]; return [L[0][0]]; }); if (mini) for (let i = 0; i < 1 + floor(n / 15); i++) R.queue.unshift([A.minis[((n / 5 - 1 + i) | 0) % A.minis.length]]); R.size = R.queue.length; R.gap = 0; R.old = 0; this.olyShield();
    this.ui.banner(`Wave ${n}`, mini ? MOBS[R.queue[0][0]].name : `${R.size} enemies`, mini ? 'boss' : 'soft'); this.sfx(mini ? 'roar' : 'quest', null, 0.7, 0.8);
  },
  olySpawn(k, champ) {
    const R = this.run, T = R.T, D = MOBS[k], P = this.player; for (let i = 0; i < 18; i++) { const a = random() * 2 * PI, r = T.r * (0.35 + random() * 0.45), x = T.x + cos(a) * r, z = T.z + sin(a) * r, y = this.floor(x, T.y + 1.5, z) + (D.fly ? 2.5 : 0); if (hypot(x - P.x, z - P.z) < 7 && i < 14) continue; if (Math.abs(y - T.y) > 4 || !this.fits(x, y, z, D.h, D.w)) continue; const m = this.spawn(k, x, y, z, { boost: R.boost, champ }); if (!m) return false; this.olyArm(m, R.pow); m.src = m.trial = R; R.live.push(m); this.puff(x, y + D.h * 0.5, z, D.col ?? [1, 0.7, 0.3], 18); return true; } return false;
  },
  olyArm(m, k) { if (k !== 1) m.D = Object.assign(Object.create(m.D), { dmg: m.D.dmg * k }); m.aggro = true; m.state = 'chase'; m.fade = 1; m.keep = 1; m.cool = 0.5 + random(); },
  get olyFar() { const R = this.run; return R ? R.done + (R.size && R.n > R.done ? min(0.95, 1 - (R.live.length + R.queue.length) / R.size) : 0) : 0; },
  olyPay(id, n) { const v = round(kleosFor(n) * ARENAS[id].kleos * (1 + 0.1 * (this.oly.up.dionysus ?? 0))); this.oly.k += v; this.oly.all = (this.oly.all ?? 0) + v; return v; },
  // dying, walking out and calling the god all end a run and pay for it
  olyEnd(why) {
    const R = this.run, O = this.oly; if (!R) return 0; const n = this.olyFar; for (const m of R.live) if (!m.dead) { m.gone = true; this.puff(m.x, m.y + m.h * 0.5, m.z, m.D.col ?? [1, 0.7, 0.3], 14); } this.run = null; O.run = null; const v = this.olyPay(R.id, n), rec = R.done > (O.best[R.id] ?? 0); if (rec) O.best[R.id] = R.done; this.ward5 = 0;
    this.olyPaid = { v, n: R.done, rec }; if (why === 'left') { this.ui.banner(`+${v.toLocaleString('en')} Kleos`, `You held for ${R.done} wave${R.done === 1 ? '' : 's'}${rec && R.done ? '. Your best here' : ''}`, 'gold'); this.sfx('win', null, 0.7); } this.save(); return v;
  },
  olyCan(id) { return this.creative || (this.oly.best[id] ?? 0) >= 10 || (this.run?.id === id && this.run.done >= 10); },
  olyBoss(id) {
    if (this.boss || !this.olyCan(id)) return; const T = TEMPLES[id], A = ARENAS[id], P = this.player; if (this.run) this.olyEnd('god'); this.revs = this.olyUp('hades'); this.olyShield(); const a = Math.atan2(T.z - P.z, T.x - P.x), x = T.x + cos(a) * 9, z = T.z + sin(a) * 9;
    const m = this.startBoss({ id: 'oly' + id, k: 'oly', arena: T.r, oly: id }, A.boss, x, T.y, z); m.keep = 1; m.y += 30; m.vy = -14; m.cool = 2.4; m.falling = 1; this.olyPaid = null; this.olyTwo(id);
  },
  olyWon(m) { const id = this.boss?.s.oly; if (!id) return; if (this.boss.two && !this.creative) for (const q of this.boss.two) if (q !== m || q.key !== id) this.log.bosses[q.key] = (this.log.bosses[q.key] ?? 0) + (q === m ? 0 : 1); const O = this.oly, first = !O.won?.[id], v = round((first ? 3000 : 900) * ARENAS[id].kleos * (1 + 0.1 * (O.up.dionysus ?? 0))); (O.won ??= {})[id] = (O.won[id] ?? 0) + 1; O.k += v; O.all = (O.all ?? 0) + v; this.ward5 = 0; this.later(3.2, () => { this.ui.banner(`+${v.toLocaleString('en')} Kleos`, first ? (id === 'talos' ? 'The great doors are opening' : 'The road is open') : 'The gods have noticed you', 'gold'); if (first) this.doors5 = { t: 0, c: 0, id }; }); if (id === 'zeus' && !this.log.gifted) this.olyGift(); this.save(); },
  // what the king of the gods leaves behind
  olyGift() { this.log.gifted = 1; const P = this.player; for (const k of ['thunderbolt', 'sky_voice', 'olympian_helm', 'olympian_chest', 'olympian_legs', 'olympian_boots']) { this.log.got[k] = 1; if (this.inv.add(k, 1) > 0) this.drops.push(new Drop(this, k, 1, P.x, P.y + 1, P.z)); } if (!this.palLog.some((r) => r.k === 'cerberus')) { const r = this.addPal('cerberus', min(50, P.level * 0.8)); if (!r.out) r.out = 0; } this.later(7.5, () => { if (this.state === 'play' && !this.player.dead) this.ui.open('olywin'); }); },
  // the great bronze doors slide apart, one column at a time
  olyDoors(dt) {
    const D = this.doors5; if (!D) return; D.t += dt; const W = this.world; if (!D.set) { D.set = 1; W.avoid = this.olyOpened(); } if (D.t < D.c * 0.32) return; const c = D.c++, T = TEMPLES[D.id], tl = D.id === 'talos', gz = tl ? -242 : T.gate; if (gz === undefined || c > (tl ? 14 : 25)) { this.doors5 = null; return; } for (const x of c ? [-c, c] : [0]) for (let y = DECK + 1; y < DECK + (tl ? 74 : 32); y++) if (tl ? y - DECK < 58 + Math.sqrt(max(0, 196 - c * c)) : W.get(x, y, gz) === B.oly_barrier) W.set(x, y, gz, 0, false); this.shake(0.25); this.sfx('boom', { x: 0, z: gz }, 0.8, 0.45); for (let i = 0; i < 40; i++) this.parts.add((random() < 0.5 ? -c : c) + random(), DECK + 1 + random() * (tl ? 60 : 30), gz + 0.6, (random() - 0.5) * 2, -1, random() * 3, 0.16, 1.4, i % 3 ? [0.75, 0.6, 0.35] : [1, 0.75, 0.3], i % 3 ? 0 : 1, 4);
  },

  // ---- every frame on the road
  runOly(dt) {
    if (this.dim !== 5) { this.run = null; return; } const P = this.player, O = this.oly; if (!O.in) { O.in = 1; this.later(2.5, () => this.ui.banner('Olympus', 'The Road of the Gods', 'gold')); this.save(); } this.olyDoors(dt);
    if (O.run && !this.run) { const { id, n } = O.run, T = TEMPLES[id]; O.run = null; if (T) { const v = this.olyPay(id, n); if (!P.dead) this.olyPut(T); if (v) this.ui.banner(`+${v.toLocaleString('en')} Kleos`, 'For the run you left behind', 'gold'); } }
    let at = null; for (const k in TEMPLES) { const T = TEMPLES[k]; if (hypot(P.x - T.x, P.z - T.z) < T.r - 1 && P.y > T.y - 3 && P.y < T.y + 26) at = k; } this.olyAt = at;
    const R = this.run; if (R && !P.dead) {
      if (hypot(P.x - R.T.x, P.z - R.T.z) > R.T.r + 7) return void this.olyEnd('left'); R.live = R.live.filter((m) => !m.dead && !m.gone); for (const m of R.live) this.olyPen(m, R.T);
      if (R.live.length || R.queue.length) { R.gap -= dt; R.old += dt; const cap = min(14, 5 + floor(R.n * 0.5)); if (R.queue.length && R.live.length < cap && R.gap <= 0) { R.gap = 0.28; if (this.olySpawn(...R.queue[0])) R.queue.shift(); } if (R.live.length && R.live.length < 3 && !R.queue.length && R.old > 45) { R.old = 30; for (const m of R.live) if (hypot(m.x - P.x, m.z - P.z) > 14 && !m.atk) { m.x = R.T.x; m.z = R.T.z; m.y = R.T.y + 1; } } }
      else if (R.n > R.done) { R.done = R.n; O.run.n = R.done; R.rest = 9; P.flask = min(P.flaskTop, P.flask + 1); const c = R.done === 10 && (O.best[R.id] ?? 0) < 10; if (R.done > (O.best[R.id] ?? 0)) O.best[R.id] = R.done; this.ui.banner(`Wave ${R.done} Cleared`, c ? `${R.A.duo ?? MOBS[R.A.boss].name} ${R.A.duo ? 'have' : 'has'} seen enough. You can begin the challenge now` : `${round(kleosFor(R.done) * R.A.kleos).toLocaleString('en')} Kleos so far`, c ? 'gold' : 'soft'); this.sfx('quest', null, 0.7); this.saveT = 99; }
      else if (R.rest > 0) { R.rest -= dt; if (R.rest <= 0) this.olyNext(); } else if ((R.wait -= dt) < 0) this.olyNext();
    }
    this.runTide(dt); this.runBars(); const b = this.boss; if (!b) { this.dull = 0; if (this.lent) { this.lent = 0; if (!this.canSoar) this.player.soarOff(); } } if (b?.s.oly) { const T = (b.T = TEMPLES[b.s.oly]); const two = b.two ?? [b.m]; for (const m of two) this.runTrick(m, dt); for (const m of this.mobs) if ((two.includes(m) || two.includes(m.owner)) && !m.dead) this.olyPen(m, T); for (const m of two) if (m.falling && (m.ground || (m.D.fly && m.y < T.y + 12))) { m.falling = 0; this.blastFx(m.x, m.y, m.z, 12, m.D.col); this.shake(1.2); this.sfx('boom', m, 1.2, 0.5); }
      // no god lets you walk away
      const x = P.x - T.x, z = P.z - T.z, d = hypot(x, z), lim = T.r + 0.6; if (!P.dead && d > lim) { P.x = T.x + (x / d) * lim; P.z = T.z + (z / d) * lim; for (let i = 0; i < 5; i++) { const q = (random() - 0.5) * 5; this.parts.add(P.x - (z / d) * q, P.y + random() * 3, P.z + (x / d) * q, 0, 0.6, 0, 0.12, 0.5, [1, 0.82, 0.4], 1, 0); } } }
    if (!this.creative && !P.dead) for (const k in TEMPLES) { const T = TEMPLES[k]; if (this.log.bosses[k] || this.doors5?.id === k) continue; const g = (T.gate ?? T.z - T.r - 13) + 1.2; if (P.z < g) { P.z = g; P.vz = max(0, P.vz); if (!((this.wallT ?? 0) > this.clock)) { this.wallT = this.clock + 6; this.ui.toast(`The road stays closed until ${ARENAS[k].duo ?? MOBS[ARENAS[k].boss].name} ${ARENAS[k].duo ? 'fall' : 'falls'}`); } } break; }
    this.olyTitan(dt); this.cardT = (this.cardT ?? 0) - dt; if (this.cardT < 0) { this.cardT = 0.2; this.ui.olyCard(); }
  },
  olyPen(m, T) { const x = m.x - T.x, z = m.z - T.z, d = hypot(x, z), l = T.r - m.w * 0.4; if (d > l) { m.x = T.x + (x / d) * l; m.z = T.z + (z / d) * l; } if (m.y < T.y - 5) { m.x = T.x; m.z = T.z; m.y = T.y + 1; m.vy = 0; } },
  // Prometheus is wherever you need him next
  olyTitan(dt) {
    this.titT = (this.titT ?? 0) - dt; if (this.titT > 0) return; this.titT = 0.5; const P = this.player; let T = null, bd = 1e9; for (const k in TEMPLES) { const q = TEMPLES[k], d = hypot(q.out[0] - P.x, q.out[1] - P.z); if (d < bd) { bd = d; T = q; } } let m = this.titan; if (m && (m.gone || m.at !== T)) { m.gone = true; m = this.titan = null; }
    if (m || !T || bd > 60 || !this.world.ready(T.out[0], T.out[1])) return; const [x, z] = T.out; const e = { x: x + 0.5, y: T.y + 1.6, z: z + 0.5 }, w = Math.atan2(T.hearth[1] - z, T.hearth[0] - x); for (const u of [0.35, -0.35, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, PI]) { const i = cos(w + u) * 3.1, j = sin(w + u) * 3.1; const X = x + 0.5 + i, Z = z + 0.5 + j, y = this.floor(X, T.y + 1.5, Z); if (!this.fits(X, y, Z, 3.1, 1) || !this.world.clear(e, { x: X, y: y + 1.6, z: Z })) continue; const q = this.spawn('prometheus', X, y, Z, { home: { x: X, z: Z } }); if (q) { q.at = T; q.keep = 1; this.titan = q; } return; }
  },
  olyPut(T) { const P = this.player; P.x = T.out[0] + 0.5; P.z = T.out[1] + 0.5; P.y = this.world.ready(T.out[0], T.out[1]) ? this.floor(P.x, T.y + 2, P.z) : T.y; P.vx = P.vy = P.vz = 0; const t = this.titan; P.yaw = t && !t.gone ? Math.atan2(-(t.x - P.x), -(t.z - P.z)) : Math.atan2(-2.6, 1.4); P.pitch = 0; this.unstick(); },
  // you fell here, so you stand up here, right beside the shop
  olyRise() {
    const P = this.player, id = this.olyLost; let T = TEMPLES[id]; if (!T) for (const k in TEMPLES) if (P.z < TEMPLES[k].out[1] + 20 || !T) T = TEMPLES[k]; for (const m of this.mobs) if (!m.pal && !m.D.folk) m.gone = true; this.boss = null; this.shots = []; P.fo = P.maxFo; P.hp = P.maxHp; P.st = P.maxSt; P.flask = P.flaskTop; P.air = 12; P.deadT = 0; P.stun = 0; P.iframe = 2; this.dying = false; this.hurtAmt = 0; this.olyLost = null; this.olyPut(T); this.titT = 0; this.ui.close(); this.R.pFinal.uniforms.uFlash.value.set(1, 0.8, 0.45); this.sfx('heal'); this.save();
  },
  // ---- between the road and home
  olyGo() {
    const P = this.player, O = this.oly; if (this.run || this.boss || this.trial || this.host || P.dead) return this.ui.toast('Not in the middle of a fight'); if (P.ride) P.dismount(); this.ui.close(); this.sfx('gate');
    if (this.dim === 5) { O.at = { x: P.x, y: P.y, z: P.z }; this.leaveBehind(); this.wakeUp(); P.hp = min(P.hp, P.maxHp); P.flask = min(P.flask, P.flaskMax); return; }
    if (!this.olyReady) return; this.fresh = false; const a = O.at ?? START; P.x = a.x; P.y = a.y; P.z = a.z; P.vx = P.vy = P.vz = 0; P.flask = P.flaskTop; this.enter(5, () => { P.x = a.x; P.z = a.z; P.y = this.floor(a.x, a.y + 1, a.z); P.hp = P.maxHp; P.flask = P.flaskTop; this.save(); });
  },
  olyBuy(k) { const O = this.oly, g = GIFTS[k], n = O.up[k] ?? 0, c = giftPrice(k, n); if (!g || (g[4] && n >= g[4]) || (!this.creative && O.k < c)) return false; if (!this.creative) O.k -= c; O.up[k] = n + 1; const P = this.player; if (k === 'athena' || k === 'flame') P.hp = P.maxHp; if (k === 'apollo') P.flask = P.flaskTop; this.sfx('craft', null, 0.7, 1.2); this.save(); return true; },
  olyMarks() { this.marks = []; for (const k in TEMPLES) if (!this.log.bosses[k]) { const T = TEMPLES[k]; this.marks.push({ x: T.x, z: T.z, y: T.y, col: 'q', label: T.name }); break; } if (this.olyDone && !this.hzDone) this.marks.push({ x: TEAR.x, z: TEAR.z, y: TEAR.y, col: 'q', label: 'The tear in the sky' }); },
};
const U = {
  olyInit() { const e = document.createElement('div'); e.id = 'olyc'; e.hidden = true; e.addEventListener('click', (v) => { const b = v.target.closest('[data-o]'); if (!b) return; const G = this.G, [a, k] = b.dataset.o.split(':'); G.sfx('ui', null, 0.5); if (a === 'go') G.olyStart(k); if (a === 'god') G.olyBoss(k); if (a === 'next' && G.run) G.run.rest = 0.01; if (a === 'shop') this.open('kleos'); if (a === 'chart') this.open('chart'); if (a === 'hz') G.hzStart(k); if (a === 'hzback') G.hzBack(k); G.cardT = 0; }); document.getElementById('hud').append(e); return e; },
  // what you can do right here, as buttons above the hotbar
  olyCard() {
    const G = this.G, e = (this.olyE ??= this.olyInit()), R = G.run, id = G.olyAt, P = G.player; let h = ''; const god = (k) => `<button class="btn ${G.olyCan(k) ? 'bad' : ''}" data-o="god:${k}" ${G.olyCan(k) ? '' : 'disabled'}>Challenge ${ARENAS[k].duo ?? MOBS[ARENAS[k].boss].name}</button>`;
    if (!G.boss && !P.dead) { if (R) { if (R.rest > 0) h = `<p>Wave ${R.done + 1} in ${Math.ceil(R.rest)}</p><button class="btn go" data-o="next">Send them now</button>${G.olyCan(R.id) ? god(R.id) : ''}`; } else if (id) { const b = G.oly.best[id] ?? 0; h = `<p>${TEMPLES[id].name}. ${b ? `Your best: wave ${b}` : ''}${G.olyCan(id) ? '' : `${b ? '. ' : ''}Clear wave 10 to call the god`}</p><button class="btn go" data-o="go:${id}">Begin the waves</button>${god(id)}`; } else if (G.titan && !G.titan.gone && Math.hypot(G.titan.x - P.x, G.titan.z - P.z) < 5.5) h = '<p>Prometheus</p><button class="btn go" data-o="shop">Gifts of the gods</button>'; }
    if (h !== this.olyH) { this.olyH = h; e.innerHTML = h; e.hidden = !h; document.body.classList.toggle('olyc', !!h); }
  },
  kleos() {
    const G = this.G, O = G.oly, t = this.o.tab ?? 'power', L = Object.entries(GIFTS).filter(([, g]) => g[3] === t);
    this.win('Prometheus', `<div class="body scroll"><p style="margin-bottom:6px">“${LINES[(this.o.line ??= floor(random() * LINES.length))]}”</p><p class="dim" style="margin-bottom:14px">You have <b class="done">${O.k.toLocaleString('en')} Kleos</b>. These gifts only work on Olympus, and you keep them for good.</p><div class="list">${L.map(([k, g]) => { const n = O.up[k] ?? 0, full = g[4] && n >= g[4], c = giftPrice(k, n); return `<div class="item gift"><img src="${iconURL(g[2])}" alt=""><div><b>${g[1]}</b><em>${g[4] ? `<i class="pips">${'<u></u>'.repeat(n)}${'<s></s>'.repeat(g[4] - n)}</i>` : `Level ${n}`}</em><p>${n ? `Now: ${g[7](n)}.` : ''}${full ? '' : `${n ? '<br>Next: ' : ''}${g[7](n + 1)}.`}</p></div><button class="btn go" data-do="gift" data-v="${k}" ${full || !(G.creative || O.k >= c) ? 'disabled' : ''}>${full ? 'Full' : c.toLocaleString('en')}</button></div>`; }).join('')}</div></div>`, [['power', 'Power'], ['life', 'Life'], ['luck', 'Fortune']].map(([k, n]) => `<button class="tab ${t === k ? 'on' : ''}" data-do="wtab" data-v="${k}">${n}</button>`).join(''), 'small');
  },
  olywin() {
    const G = this.G, L = G.log, S = L.stat, gift = (k, n, t) => `<div class="gift"><img src="${k === 'fly' ? iconURL('feather') : k === 'dog' ? iconURL('egg_cerberus') : icon(k)}" alt=""><div><b>${n}</b><p>${t}</p></div></div>`;
    this.win('Olympus Has Fallen', `<div class="body scroll"><p>The throne is empty and the storm has nobody left to obey. So it listens to you. Everything the gods kept for themselves is yours now.</p><div class="gifts">${gift('fly', 'The flight of Hermes', 'Tap Fly or tap Jump twice, look where you want to go and push the stick. Push it all the way for full speed. Dive hard into the ground to crush what stands there.')}${gift('thunderbolt', ITEMS.thunderbolt.name, 'The strongest weapon in these realms. A charged blow brings down the whole sky.')}${gift('sky_voice', ITEMS.sky_voice.name, 'Point, use it, and lightning strikes up to 90 blocks away.')}${gift('olympian_helm', 'Olympian armour', 'All four pieces. ' + 'Wear them together for the full power.')}${gift('dog', 'Cerberus', 'He needed a new home. He waits on your Companions page, and you can ride him.')}</div><p style="margin-top:14px">Far above the throne something has torn. Behind it a star is dying, and it is taking every realm with it. <b>Fly into the tear</b> when you are ready.</p><div class="stats" style="margin-top:14px">${[['Deaths', S.deaths ?? 0], ['Kleos earned', Math.round(G.oly.all ?? 0).toLocaleString('en')], ['Best run', Math.max(0, ...Object.values(G.oly.best)) + ' waves']].map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('')}</div><div class="row" style="margin-top:18px"><button class="btn go" data-do="close">Take what is yours</button></div></div>`, '', 'small');
  },
  // the way there, on the waystone and bed screen, until you have been there once
  olyWay() { const G = this.G; return G.dim !== 5 && G.olyReady && (!G.oly.in || G.olyDone) ? '<div class="row" style="margin:14px 0 4px"><button class="btn go" data-do="olygo">Climb the Road of the Gods</button></div>' : ''; },
  olyBtn() { const G = this.G; return G.oly.in && (!G.olyDone || G.dim === 5) ? `<button class="btn oly" data-do="olygo">${G.dim === 5 ? 'Go home' : 'To Olympus'}</button>` : ''; },
};
const put = (C, o) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(o));
export const extendOly = (C) => put(C, M);
export const extendOlyUI = (C) => put(C, U);

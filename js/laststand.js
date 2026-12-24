// Playing the Last Horizon: the tear, the camp, the star chart, what roams between the pieces, the last five and the end.
import * as T from '../vendor/three.module.min.js';
import * as SH from './shaders.js';
import { STAR, LAIRS, ISLES, ARRIVE, near as nearLand } from './horizon.js';
import { HZ_LIFE } from './lasts.js';
import { MOBS } from './mobs.js';
import { ITEMS, SETS } from './items.js';
import { BLOCKS, B, H } from './blocks.js';
import { Drop } from './entities.js';
import { iconURL } from './itemart.js';
const { hypot, min, max, round, floor, random, sin, cos, PI, atan2, abs, pow } = Math, TAU = PI * 2, clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const TEAR = { x: 0.5, y: 172, z: -1640 }, HOMEGATE = { x: 0, y: 111, z: 584 }, CHART = { x: -17, y: 97, z: 546 };
const FOUR = ['reflection', 'vael', 'ithra', 'karn'], pc = (v) => round(v * 100) + '%';
// the star chart: [name, picture, shelf, levels (0: no end), first price, growth, what it does]
export const STARS = {
  blade: ['Edge of the Horizon', 'sky_splinter', 'power', 10, 60, 1.36, (n) => `+${pc(n * 0.12)} damage`],
  twins: ['Twin Stars', 'star_dust', 'power', 5, 90, 1.5, (n) => `${pc(n * 0.05)} of your hits strike for double`],
  orbit: ['Captured Stars', 'sun_signet', 'power', 3, 320, 2.1, (n) => (n ? `${n * 2} small stars circle you and strike what comes near for ${pc(0.2 + n * 0.1)} of your damage` : 'Nothing circles you')],
  heart: ['Heart of Iron', 'ring_vigor', 'life', 8, 60, 1.42, (n) => `+${pc(n * 0.15)} health`],
  shield: ['Night Mantle', 'horizon_shard', 'life', 6, 90, 1.5, (n) => `${pc(n * 0.05)} less damage taken`],
  well: ['Starwell', 'raw_starblood', 'life', 4, 120, 1.55, (n) => `+${n} flask charge${n === 1 ? '' : 's'}, and every hit gives back ${n * 2} more focus`],
  dawn: ['Second Dawn', 'phoenix_plume', 'life', 2, 500, 2.4, (n) => (n ? `You stand up again ${n === 1 ? 'once' : 'twice'} in each of the last fights` : 'Death is death')],
  comet: ['Comet Blood', 'ring_wind', 'fate', 4, 80, 1.5, (n) => `+${pc(n * 0.06)} speed and stamina`],
  lantern: ['Lantern of the Lost', 'ember_heart', 'fate', 5, 100, 1.5, (n) => `+${pc(n * 0.15)} Light from everything`],
  miner: ['Ear for Metal', 'raw_riftsteel', 'fate', 4, 90, 1.5, (n) => `${pc(n * 0.2)} chance that an ore of this realm gives twice as much`],
  endless: ['The Endless Star', 'last_second', 'fate', 0, 700, 1.12, (n) => `+${pc(n * 0.04)} damage and +${pc(n * 0.03)} health. It never stops growing`],
};
const picOf = (k) => (ITEMS[k] ? k : 'horizon_shard');
export const starPrice = (k, n) => { const [, , , , a, g] = STARS[k]; return round((a * pow(g, n)) / 5) * 5; };
const lightOf = (D) => (D.boss ? 0 : D.elite ? round(120 + (D.echoes ?? 0) / 120) : round(12 + (D.echoes ?? 0) / 160)), ORES = { riftsteel_ore: 8, starblood_ore: 18, lastlight_ore: 45 };

const M = {
  get hz() { return (this.log.hz ??= { k: 0, up: {}, in: 0 }); },
  get hzDead() { return [...FOUR, 'oblivar'].filter((k) => this.log.bosses[k]).join(';'); },
  get hzFour() { return FOUR.filter((k) => this.log.bosses[k]).length; },
  get hzDone() { return !!this.log.bosses?.oblivar; },
  get hzReady() { return this.creative || this.olyDone; },
  hzUp(k) { return this.dim === 6 ? this.hz.up[k] ?? 0 : 0; },
  get hzLife() { return this.dim === 6 ? (1 + this.hzUp('heart') * 0.15) * (1 + this.hzUp('endless') * 0.03) : 1; },
  hzMul() { return (1 + this.hzUp('blade') * 0.12) * (1 + this.hzUp('endless') * 0.04); },
  // every blow the hero lands here. The gods never reached this far, and their gifts know it
  hzHit(m, dmg, o) { dmg *= this.hzMul(); if (o.by || o.dot) return dmg; const P = this.player; if (P.def?.god) dmg *= 0.5; if (!o.crit && random() < this.hzUp('twins') * 0.05) { dmg *= 2; o.crit = true; } P.fo = min(P.maxFo, P.fo + this.hzUp('well') * 2); return dmg; },
  hzTake(d) { d *= 1 - this.hzUp('shield') * 0.05; let n = 0; for (const s in this.inv.armor) if (ITEMS[this.inv.armor[s]]?.god) n++; return d * (1 + n * 0.15); },
  hzRevive() { if (this.dim !== 6 || !(this.revs6 > 0) || !this.boss) return false; const P = this.player; this.revs6--; P.hp = P.maxHp * 0.6; P.iframe = 2.6; P.stun = 0; P.venom = P.burn = P.hex = 0; this.playerBlast(P.x, P.y, P.z, 9, P.power() * 3, [1, 0.8, 0.4], 'sun'); this.ui.banner('Second Dawn', this.revs6 ? 'One more after this' : 'That was the last one', 'gold'); this.sfx('heal'); return true; },
  hzPay(n, say) { if (this.creative || !(n > 0)) return 0; const v = round(n * (1 + 0.15 * (this.hz.up.lantern ?? 0))); this.hz.k += v; this.hz.all = (this.hz.all ?? 0) + v; if (say) this.ui.note(`+${v} Light`); return v; },
  hzKill(m) { if (m.owner || m.D.boss || m.D.passive) return; this.hzPay(lightOf(m.D) * (m.champ > 1 ? 2 : 1), 1); },
  hzOre(b) { const v = ORES[b.key]; if (this.dim !== 6 || !v) return 1; this.hzPay(v, 1); return random() < this.hzUp('miner') * 0.2 ? 2 : 1; },
  hzBuy(k) { const O = this.hz, S = STARS[k], n = O.up[k] ?? 0, c = starPrice(k, n); if (!S || (S[3] && n >= S[3]) || (!this.creative && O.k < c)) return false; if (!this.creative) O.k -= c; O.up[k] = n + 1; const P = this.player; if (k === 'heart' || k === 'endless') P.hp = P.maxHp; if (k === 'well') P.flask = P.flaskTop; this.sfx('craft', null, 0.7, 1.4); this.save(); return true; },

  // ---- the star
  get star6() { return (this._star6 ??= this.star6At()); },
  star6At() { const open = this.hzFour > 3; return this.hzDone ? { life: 1, dawn: 1, beat: 0, r: STAR.r, tear: 1 } : open ? { life: 0, dawn: 0, beat: 0, r: 0, tear: 1 } : { life: 1 - this.hzFour * 0.12, dawn: 0, beat: 0, r: STAR.r, tear: 1 }; },
  runHz(dt) {
    const R = this.R; if (this.dim === 5) this.tear5(dt); else if (R.tear) R.tear.m.visible = false; if (this.dim !== 6) { R.firmOff(); return; } const S = this.star6; R.star6 = S; R.firmament(this.world, this.world.avoid); R.runFirm(dt, S);
  },
  // a rip in the sky over the empty throne
  tear5(dt) {
    const R = this.R, on = this.olyDone, P = this.player; if (!on) { if (R.tear) R.tear.m.visible = false; return; } const Q = (R.tear ??= R.makeTear()), d = hypot(P.x - TEAR.x, P.z - TEAR.z); Q.m.visible = d < 700; Q.u.uAt.value.set(TEAR.x, TEAR.y, TEAR.z, 1); if (d > 260 || !dt) return; for (let i = 0; i < 3; i++) { const a = random() * TAU, r = 16 + random() * 26; this.parts.add(TEAR.x + cos(a) * r * 0.5, TEAR.y + sin(a) * r, TEAR.z + (random() - 0.5) * 12, -cos(a) * r * 0.3, -sin(a) * r * 0.6, 0, 0.3 + random() * 0.4, 1.5, i ? [1, 0.7, 0.3] : [0.6, 0.6, 1], 1, 0); }
    if (d < 9 && abs(P.y - TEAR.y) < 22 && !P.dead && !this.run && !this.boss) this.hzGo();
  },
  // ---- between here and home
  hzGo() {
    const P = this.player, O = this.hz; if (this.run || this.boss || this.trial || this.host || this.nova || P.dead) return this.ui.toast('Not in the middle of a fight'); if (P.ride) P.dismount(); P.soarOff?.(); this.ui.close(); this.sfx('gate', null, 1.2, 0.6); this.R.pFinal.uniforms.uFlash.value.set(1, 0.9, 0.7);
    if (this.dim === 6) { this.leaveBehind(); if (this.log.bed?.dim === 6) { const h = this.home; this.enter(0, () => { P.x = h[0] + 0.5; P.z = h[2] + 0.5; P.y = this.world.surface(h[0], h[2]); this.unstick(); this.save(); }); P.x = h[0] + 0.5; P.z = h[2] + 0.5; } else this.wakeUp(); P.hp = min(P.hp, P.maxHp); P.flask = min(P.flask, P.flaskMax); return; }
    if (!this.hzReady) return; if (this.dim === 5) this.oly.at = null; else this.leaveBehind(); this.fresh = false; const a = ARRIVE, put = () => { P.x = a.x; P.y = a.y; P.z = a.z; P.vx = P.vy = P.vz = 0; P.yaw = 0; P.pitch = 0.1; }; put(); this.enter(6, () => { put(); P.y = this.floor(a.x, a.y + 2, a.z); this.unstick(); P.hp = P.maxHp; P.flask = P.flaskTop; this.save(); }); void O;
  },
  hzRise() {
    const P = this.player, bed = this.log.bed?.dim === 6; for (const m of this.mobs) if (!m.pal && (m.owner || m.D.boss || this.near(m, 60))) m.gone = true; this.boss = null; this.shots = []; P.fo = P.maxFo; P.hp = P.maxHp; P.st = P.maxSt; P.flask = P.flaskTop; P.air = 12; P.deadT = 0; P.stun = 0; P.iframe = 2.5; P.vx = P.vy = P.vz = 0; this.dying = false; this.hurtAmt = 0; this.healScars(); this.world.locked = false; if (bed) { this.leaveBehind(); return this.wakeUp(); }
    P.x = ARRIVE.x; P.z = ARRIVE.z; P.y = ARRIVE.y; P.yaw = 0; P.pitch = 0.1; const W = this.world, go = () => { if (this.world !== W || P.dead) return; if (!W.ready(floor(P.x), floor(P.z))) { P.x = ARRIVE.x; P.z = ARRIVE.z; P.y = ARRIVE.y + 1; P.vy = 0; return this.later(0.05, go); } P.y = this.floor(P.x, ARRIVE.y + 2, P.z); this.unstick(); }; go(); this.safe = { x: ARRIVE.x, y: ARRIVE.y, z: ARRIVE.z }; this.ui.close(); this.R.pFinal.uniforms.uFlash.value.set(1, 0.8, 0.45); this.sfx('heal'); this.save();
  },
  hzSafe(k) { const L = LAIRS[k], W = this.world; for (let r = k === 'dial' || k === 'mirror' ? L.r * 0.55 : k === 'heart' ? 26 : 0; r < L.r; r += 6) for (let i = 0; i < 12; i++) { const a = atan2(-L.x, -L.z) + (i & 1 ? 1 : -1) * i * 0.27, x = floor(L.x + sin(a) * r), z = floor(L.z + cos(a) * r), y = W.surface(x, z, floor(min(H - 4, L.y + 40))); if (y > L.y - 40 && y > 12 && this.fits(x + 0.5, y, z + 0.5, 1.9, 0.6)) return { x: x + 0.5, y, z: z + 0.5 }; } return { x: L.x, y: L.y + 20, z: L.z }; },
  hzBack(k) { const P = this.player, L = LAIRS[k]; if (this.boss || P.dead) return; const u = atan2(-L.x, -L.z), r = L.air ? 0 : k === 'heart' ? 30 : L.r - 7; P.x = L.x + sin(u) * r; P.z = L.z + cos(u) * r; P.y = L.y + 34; P.vx = P.vy = P.vz = 0; const W = this.world; this.sfx('gate'); this.R.pFinal.uniforms.uFlash.value.set(0.8, 0.8, 1); let n = 0; const go = () => { if (this.world !== W || P.dead) return; if (!W.ready(floor(P.x), floor(P.z)) || n++ < 6) { P.y = L.y + 34; P.vy = 0; return this.later(0.08, go); } const s = this.hzSafe(k); P.x = s.x; P.y = s.y; P.z = s.z; P.iframe = 1; this.safe = s; }; go(); },

  // ---- the last five
  hzCan(k) { return k !== 'heart' || this.creative || this.hzFour > 3; },
  hzStart(k) {
    const L = LAIRS[k], P = this.player; if (this.boss || this.nova || !L || !this.hzCan(k) || P.dead) return; if (P.ride) P.dismount(); this.leaveBehind(); for (const m of this.mobs) if (!m.pal) m.gone = true; this.safe = this.hzSafe(k); this.scars = []; this.revs6 = this.hzUp('dawn'); this.hz.last = k;
    if (k === 'heart' && this.star6.r > 1) { this.star6.r = 0; this.star6.life = 0; this.star6.dawn = 0; const s = this.hzSafe(k); P.x = s.x; P.y = s.y; P.z = s.z; P.soarOff(); }
    let a = atan2(P.x - L.x, P.z - L.z) + PI, x = L.x + sin(a) * 12, z = L.z + cos(a) * 12; const m = this.startBoss({ id: 'hz' + k, k: 'hz', arena: 9999, hz: k }, L.boss, x, L.y, z); m.keep = 1; m.cool = 2.6; this.boss.L = L; this.boss.hz = k; this.world.locked = !this.creative; if (!L.air) { m.y = L.y + 26; m.vy = -12; m.falling = 1; } this.save();
  },
  hzWon(m) {
    const k = this.boss.hz, L = this.boss.L, first = !(this.hz.won ??= {})[k]; this.world.locked = false; this.hz.won[k] = (this.hz.won[k] ?? 0) + 1; this.hz.last = null; const v = this.hzPay(first ? 2500 : 700); this.later(2, () => this.healScars()); if (v) this.later(3, () => this.ui.note(`+${v.toLocaleString('en')} Light`)); if (k === 'heart') { if (!this.creative) this.log.bosses.oblivar = (this.log.bosses.oblivar ?? 0) + 1; this.later(4.5, () => this.hzEnd(first)); return; }
    this.later(m.D.huge ? 6.5 : 4, () => { if (this.dim !== 6) return; if (!this.creative && this.log.bosses[L.boss] > 1) return; this.snap = { k, t: 0, n: 0 }; const n = this.hzFour; this.ui.banner('The Chain Breaks', n > 3 ? 'That was the last one' : `${4 - n} still hold the star`, 'gold'); this.sfx('boom', null, 1.5, 0.4); this.shake(1); });
  },
  // the first form does not count
  hzRewrite(m) {
    const b = this.boss, P = this.player, L = b.L; b.m = m; b.wait = 1; this.ui.banner('No', 'That is not how it ends', 'boss'); this.stop = 0.3; this.shake(1.3); for (const q of this.mobs) if (q.owner === m) q.gone = true; this.shots = []; this.sfx('boom', null, 1.4, 0.4); this.healScars();
    this.later(3.4, () => { if (this.boss !== b || P.dead) return; this.R.pFinal.uniforms.uFlash.value.set(2, 0.5, 0.25); const q = this.spawn('oblivar_true', L.x, L.y + 14, L.z); q.keep = 1; q.aggro = true; q.state = 'chase'; q.cool = 3; q.falling = 1; b.m = q; b.wait = 0; this.ui.bossBar(q); this.ui.banner(q.D.name, q.D.title, 'boss'); this.sfx('roar', null, 1.5, 0.6); this.shake(1.2); this.blastFx(L.x, L.y, L.z, 24, [1, 0.4, 0.2]); P.flask = min(P.flaskTop, P.flask + 3); });
  },
  // take a block away for as long as the fight lasts
  scar(x, y, z) { const W = this.world, o = W.get(x, y, z); if (!o) return 0; (this.scars ??= []).push([x, y, z, o]); W.set(x, y, z, 0, false); return 1; },
  healScars() { const W = this.world, S = this.scars ?? []; for (let i = S.length - 1; i >= 0; i--) { const [x, y, z, o] = S[i]; if (!W.get(x, y, z)) W.set(x, y, z, o, false); } this.scars = []; },
  // a chain lets go, one stretch at a time, from the island to the star
  runSnap(dt) {
    const S = this.snap; if (!S) return; const L = LAIRS[S.k], W = this.world, d = hypot(L.x, L.z), u = [L.x / d, L.z / d], r0 = S.k === 'grave' || S.k === 'wound' ? 66 : 54, len = d - r0 - STAR.r + 12; S.t += dt; const to = min(len, S.t * 62); if (!S.set) { S.set = 1; }
    while (S.n < to) { const e = S.n, f = e / len, x = u[0] * (d - r0 - e), z = u[1] * (d - r0 - e), y = lerp(L.y - 8, 104, f) - sin(f * PI) * 34; for (let a = -9; a <= 9; a++) for (let q = -1; q <= 1; q++) { const X = round(x + -u[1] * a + u[0] * q), Z = round(z + u[0] * a + u[1] * q); if (!W.ready(X, Z)) continue; for (let h = -13; h <= 13; h++) if (W.get(X, round(y) + h, Z) === B.hz_iron) W.set(X, round(y) + h, Z, 0, false); } if ((e | 0) % 3 === 0 && this.near({ x, y, z }, 260)) for (let i = 0; i < 9; i++) this.parts.add(x + (random() - 0.5) * 12, y + (random() - 0.5) * 12, z + (random() - 0.5) * 12, (random() - 0.5) * 8, random() * 6, (random() - 0.5) * 8, 0.4 + random() * 0.6, 1.8, i % 2 ? [1, 0.7, 0.3] : [0.4, 0.36, 0.42], i % 2, 16); S.n += 2; }
    if (S.n < len) return; this.snap = null; W.avoid = this.hzDead; this.star6.beat = 1; this.shake(0.8); this.sfx('boom', null, 1.3, 0.35); if (this.hzFour > 3 && !this.hzDone) { this.nova = { t: 0 }; this.hz.fell = 1; }
  },
  // with nothing left to hold it, the star goes out
  runNova(dt) {
    const N = this.nova, S = this.star6; if (!N) { const want = this.hzDone ? 1 : 1 - this.hzFour * 0.12; if (S.r > 1) S.life += (want - S.life) * min(1, dt); S.beat = max(0, S.beat - dt * 0.7); if (S.r > 1 && !this.hzDone && (this.beatT = (this.beatT ?? 0) - dt) < 0) { this.beatT = [5, 4, 3, 2.2, 2][this.hzFour]; S.beat = 1; } return; }
    N.t += dt; const t = N.t, U = this.R.pFinal.uniforms.uFlash.value; if (N.dawn) { const k = clamp(t / 9, 0, 1), e = k * k * (3 - 2 * k); S.r = STAR.r * e; S.life = e; S.dawn = e; S.beat = max(0, sin(t * 2)) * 0.5; if (t < 1.4) U.set(2.2, 2, 1.6).multiplyScalar(1 - t / 1.4 + 0.2); if (k >= 1) { this.nova = null; if (N.first) this.later(2.5, () => this.state === 'play' && this.ui.open('hzend')); this.save(); } return; }
    if (!N.a) { N.a = 1; this.ui.banner('The Star Goes Out', 'Nothing is holding it now', 'boss'); this.sfx('roar', null, 1.4, 0.3); } this.shake(0.1 + min(0.5, t * 0.05)); if (t < 5) { S.beat = abs(sin(t * (2 + t))); S.life = max(0.15, S.life - dt * 0.1); S.r = STAR.r * (1 + 0.06 * sin(t * 9)); } else { const k = clamp((t - 5) / 2.6, 0, 1); S.r = STAR.r * (1 - k * k); S.life = 0.4 * (1 - k); S.beat = 1; if (k >= 1 && !N.b) { N.b = 1; S.r = 0; S.life = 0; S.beat = 0; U.set(2.4, 2, 1.8); this.shake(1.6); this.sfx('boom', null, 1.8, 0.3); this.audio?.thunder?.(20); } if (N.b && t > 10.5) { this.nova = null; this.ui.banner('Someone Was Sitting Inside It', 'Seven empty thrones, and one who never sat down', 'gold'); this.save(); } }
  },
  hzEnd(first) {
    const P = this.player; if (this.dim !== 6 || P.dead) return; P.soarOff(); P.x = ARRIVE.x; P.z = ARRIVE.z - 6; P.y = ARRIVE.y; P.vx = P.vy = P.vz = 0; P.yaw = 0; P.pitch = 0.08; P.hp = P.maxHp; for (const d of this.drops) { d.x = P.x + random() * 3; d.y = P.y + 1; d.z = P.z + 3; d.age = min(d.age, 60); } const W = this.world, hold = () => { if (this.world !== W) return; if (!W.ready(floor(P.x), floor(P.z))) { P.y = ARRIVE.y + 1; P.vy = 0; return this.later(0.05, hold); } P.y = this.floor(P.x, ARRIVE.y + 2, P.z); this.unstick(); }; hold(); this.star6.r = 0; this.nova = { t: 0, dawn: 1, first }; this.R.pFinal.uniforms.uFlash.value.set(3, 2.8, 2.4); this.later(2.4, () => this.ui.banner('Dawn', 'The first one nobody wrote', 'gold')); this.sfx('win', null, 1.2); W.avoid = this.hzDead;
  },

  // ---- what lives here
  hzSpawn() {
    const P = this.player, W = this.world, c = this.opts.crowd ?? 1; if (P.dead || this.boss || this.nova || !c || (this.creative && !this.opts.spawns) || hypot(P.x - ISLES.camp.x, P.z - ISLES.camp.z) < 40) return; let foes = 0, big = 0, moth = 0; for (const m of this.mobs) if (!m.dead && !m.pal) { if (m.D.passive) moth++; else foes++; if (m.D.elite) big++; } if (this.mobs.length > this.mobCap) return;
    let isle = null, bd = 1e9; for (const k in ISLES) { const I = ISLES[k], d = hypot(P.x - I.x, P.z - I.z) - I.r; if (d < bd) { bd = d; isle = k; } } const elite = !big && random() < 0.05, pick = (L) => { let r = random() * L.reduce((s, q) => s + q[1], 0); for (const [k, w] of L) if ((r -= w) <= 0) return k; return L[0][0]; }, camp = (x, z) => hypot(x - ISLES.camp.x, z - ISLES.camp.z) < 46;
    const under = W.surface(floor(P.x), floor(P.z), clamp(floor(P.y) + 2, 4, H - 2)), high = P.y - under > 16 || under < 8;
    if (!high && isle !== 'camp') { if (foes >= 11 * c) return; for (let i = 0; i < 8; i++) { const a = random() * TAU, r = 20 + random() * 22, x = floor(P.x + sin(a) * r) + 0.5, z = floor(P.z + cos(a) * r) + 0.5; if (!W.ready(floor(x), floor(z)) || camp(x, z)) continue; const y = W.surface(floor(x), floor(z), clamp(floor(P.y) + 24, 4, H - 2)); if (y < 12 || abs(y - P.y) > 26 || W.block(floor(x), y, floor(z)).liquid) continue; const k = elite ? pick(HZ_LIFE.elite.ground) : pick(HZ_LIFE[isle] ?? HZ_LIFE.verdant), D = MOBS[k]; if (!this.fits(x, y, z, D.h, D.w) || this.safeAt(x, z)) continue; if (this.group(k, x, y, z).length) return; } return; }
    if (foes >= 7 * c) return; const a = P.yaw + PI + (random() - 0.5) * 3.4, r = 34 + random() * 26, x = P.x + sin(a) * r, z = P.z + cos(a) * r, y = clamp(P.y + (random() - 0.5) * 24, 40, 178); if (camp(x, z) || hypot(x, z) < STAR.r + 14 || !W.ready(floor(x), floor(z))) return; let k = elite ? pick(HZ_LIFE.elite.air) : pick(HZ_LIFE.air); if (k === 'star_moth' && moth > 8) k = 'void_ray'; if (this.fits(x, y, z, MOBS[k].h, MOBS[k].w)) for (const m of this.group(k, x, y - 14, z)) { m.y = y + (random() - 0.5) * 5; }
  },
  // small stars that circle you and do not like strangers
  hzOrbit(dt) {
    const n = this.hzUp('orbit') * 2, P = this.player; if (!n || P.dead) return; this.orbA = (this.orbA ?? 0) + dt * 2.6; for (let i = 0; i < n; i++) { const a = this.orbA + (i / n) * TAU, y = P.y + 1.1 + sin(this.orbA * 1.3 + i * 2) * 0.5; this.parts.add(P.x + cos(a) * 1.9, y, P.z + sin(a) * 1.9, 0, 0, 0, 0.17, 0.2, [1, 0.85, 0.5], 1, 0); }
    if ((this.orbT = (this.orbT ?? 0) - dt) > 0) return; let b = null, bd = 13; for (const m of this.mobs) { if (m.dead || m.pal || m.D.folk || m.D.passive || m.D.huge || (m.D.part && !m.live) || (!m.aggro && !m.D.part)) continue; const c = m.center(), d = hypot(c.x - P.x, c.y - P.y - 1, c.z - P.z) - m.w / 2; if (d < bd) { bd = d; b = m; } } if (!b) return; this.orbT = 1.5 / n; const c = b.center(); this.zap({ x: P.x, y: P.y + 1.3, z: P.z }, c); b.hurt(P.power() * (0.2 + this.hzUp('orbit') * 0.1), 3, null, { crit: false }); this.sfx('cast', null, 0.25, 1.9);
  },

  // ---- every frame
  runLast(dt) {
    if (this.dim !== 6) { if (this.hzW) { this.hzW = null; this._star6 = null; this.nova = this.snap = null; this.scars = []; this.ui.hzHide(); } return; }
    const P = this.player, O = this.hz, W = this.world; if (this.hzW !== W) { this.hzW = W; this._star6 = null; this.nova = this.snap = null; this.scars = []; P.hp = min(P.hp, P.maxHp); if (this.hzFour > 3 && !this.hzDone && !O.fell) { this.nova = { t: 0 }; this._star6 = { life: 0.5, dawn: 0, beat: 0, r: STAR.r, tear: 1 }; O.fell = 1; } }
    if (!O.in) { O.in = 1; this.later(2.5, () => this.ui.banner('The Last Horizon', 'Where every story ends', 'gold')); this.later(8, () => this.ui.toast('Four chains hold the star. Break them in any order. The star chart in the camp makes you stronger', 7)); this.save(); }
    this.runNova(dt); this.runSnap(dt); this.runBars(); this.hzOrbit(dt); const S = this.star6; let at = null; for (const k in LAIRS) { const L = LAIRS[k]; if (hypot(P.x - L.x, P.z - L.z) < L.r - (L.air ? 0 : 2) && P.y > L.y - (L.low ?? 4) - 26 && P.y < L.y + L.up) at = k; } if (S.r > 1 && hypot(P.x, P.y - STAR.y, P.z) > STAR.r + 26) at = at === 'heart' ? null : at; if (S.r > 1 && this.hzDone && hypot(P.x, P.y - STAR.y, P.z) < STAR.r + 30) at = 'heart'; if (this.nova && at === 'heart') at = null; this.hzAt = at;
    // nobody walks on the star
    if (S.r > 1 && !P.dead) { const x = P.x, y = P.y - STAR.y, z = P.z, d = hypot(x, y, z) || 1, l = S.r + 7; if (d < l) { P.x = (x / d) * l; P.y = STAR.y + (y / d) * l; P.z = (z / d) * l; if (P.soar) { const v = P.soar.v, q = (v[0] * x + v[1] * y + v[2] * z) / d; if (q < 0) for (let i = 0; i < 3; i++) v[i] -= ([x, y, z][i] / d) * q * 1.6; } if (!this.hzDone && (this.sunT ?? 0) < this.clock) { this.sunT = this.clock + 0.8; this.hurtRaw(P.maxHp * 0.08, 'fire'); this.ui.toast('Too close. The star still burns'); } } }
    const b = this.boss; if (b?.hz) { const L = b.L, m = b.m; if (!b.wait) this.runTrick(m, dt); if (m.falling && !m.D.huge) { if (m.ground || m.y < L.y + 3) { m.falling = 0; m.vy = 0; this.blastFx(m.x, L.y, m.z, 14, m.D.col); this.shake(1.2); this.sfx('boom', m, 1.2, 0.5); } else if (m.D.fly) m.y -= dt * 13; }
      for (const q of this.mobs) if (!q.dead && !q.D.huge && !q.D.part && (q === m || q.owner === m)) { const x = q.x - L.x, z = q.z - L.z, d = hypot(x, z), l = L.r - q.w * 0.5; if (d > l) { q.x = L.x + (x / d) * l; q.z = L.z + (z / d) * l; } if (q.y < L.y - 6 && !L.air) { q.x = L.x; q.z = L.z; q.y = L.y + 2; q.vy = 0; } q.y = min(q.y, L.y + L.up - 6); }
      if (!P.dead) { const x = P.x - L.x, z = P.z - L.z, d = hypot(x, z), l = L.r + 0.5, wall = (X, Y, Z, u, w) => { for (let i = 0; i < 7; i++) { const q = (random() - 0.5) * 6, e = (random() - 0.5) * 5; this.parts.add(X + u * q, Y + 1 + e, Z + w * q, 0, 0.4, 0, 0.14, 0.5, m.D.col, 1, 0); } }; if (d > l) { P.x = L.x + (x / d) * l; P.z = L.z + (z / d) * l; if (P.soar) { const v = P.soar.v, q = (v[0] * x + v[2] * z) / d; if (q > 0) { v[0] -= (x / d) * q * 1.4; v[2] -= (z / d) * q * 1.4; } } wall(P.x, P.y, P.z, -z / d, x / d); } if (P.y > L.y + L.up) { P.y = L.y + L.up; P.vy = min(0, P.vy); if (P.soar) P.soar.v[1] = min(0, P.soar.v[1]); wall(P.x, P.y + 2, P.z, 1, 0); }
        const lo = L.y - (L.low ?? 0) - 22; if (P.y < lo) { if (P.soar) { P.y = lo; P.soar.v[1] = max(4, P.soar.v[1]); } else { P.vy = 0; this.fellOut(); } } if (L.air && !P.soar && !P.ground && P.y < L.y - 6) { b.low = (b.low ?? 0) + dt; if (b.low > 0.5) { b.low = -5; P.soarOn(); } } } }
    else if (W.locked) { W.locked = false; this.healScars(); }
    // fly into the ring over the camp and you are home
    if (!b && !P.dead && hypot(P.x - HOMEGATE.x, P.y + 1 - HOMEGATE.y, P.z - HOMEGATE.z) < 5 && P.soar) { this.homeT = (this.homeT ?? 0) + dt; if (this.homeT > 0.25) { this.homeT = -9; return void this.hzGo(); } } else this.homeT = 0;
    if ((this.hzT = (this.hzT ?? 0) + dt) > 0.9) { this.hzT = 0; this.hzSpawn(); } this.cardT = (this.cardT ?? 0) - dt; if (this.cardT < 0) { this.cardT = 0.2; this.ui.hzCard(); }
  },
  hzMarks() { const c = ISLES.camp; this.marks = [{ x: c.x, z: c.z, y: c.y, col: 'q', label: 'Camp' }]; for (const k in LAIRS) { const L = LAIRS[k]; if (k === 'heart' ? this.hzFour > 3 && !this.hzDone && !this.nova : !this.log.bosses[L.boss]) this.marks.push({ x: L.x, z: L.z, y: L.y, col: 'q', label: L.name }); } },
};
const U = {
  hzHide() { if (this.olyE && this.olyH) { this.olyH = ''; this.olyE.innerHTML = ''; this.olyE.hidden = true; document.body.classList.remove('olyc'); } },
  hzCard() {
    const G = this.G, e = (this.olyE ??= this.olyInit()), P = G.player, k = G.hzAt; let h = ''; if (!G.boss && !P.dead && !G.nova && !G.snap) { const L = LAIRS[k], camp = hypot(P.x - CHART.x, P.z - CHART.z) < 9 && P.y < 112; if (camp) h = `<p>The star chart. ${G.hz.k.toLocaleString('en')} Light</p><button class="btn go" data-o="chart">Read the stars</button>`; else if (G.hz.last && hypot(P.x - ISLES.camp.x, P.z - ISLES.camp.z) < 34 && G.hzCan(G.hz.last)) h = `<p>${LAIRS[G.hz.last].name} is waiting</p><button class="btn go" data-o="hzback:${G.hz.last}">Take me back</button><button class="btn" data-o="chart">Star chart</button>`; else if (L && G.hzCan(k)) { const D = MOBS[L.boss], n = G.log.bosses[L.boss]; h = `<p>${L.name}${n ? '. You have won here' : ''}</p><button class="btn bad" data-o="hz:${k}">${n ? 'Fight again:' : 'Challenge'} ${D.name.split(',')[0]}</button>`; } }
    if (h !== this.olyH) { this.olyH = h; e.innerHTML = h; e.hidden = !h; document.body.classList.toggle('olyc', !!h); }
  },
  chart() {
    const G = this.G, O = G.hz, t = this.o.tab ?? 'power', L = Object.entries(STARS).filter(([, g]) => g[2] === t);
    this.win('Star Chart', `<div class="body scroll"><p class="dim" style="margin-bottom:14px">You have <b class="done">${O.k.toLocaleString('en')} Light</b>. Enemies, ore and the last five give it to you. These stars only shine in the Last Horizon, and you keep them for good.</p><div class="list">${L.map(([k, g]) => { const n = O.up[k] ?? 0, full = g[3] && n >= g[3], c = starPrice(k, n); return `<div class="item gift"><img src="${iconURL(picOf(g[1]))}" alt=""><div><b>${g[0]}</b><em>${g[3] ? `<i class="pips">${'<u></u>'.repeat(n)}${'<s></s>'.repeat(g[3] - n)}</i>` : `Level ${n}`}</em><p>${n ? `Now: ${g[6](n)}.` : ''}${full ? '' : `${n ? '<br>Next: ' : ''}${g[6](n + 1)}.`}</p></div><button class="btn go" data-do="star" data-v="${k}" ${full || !(G.creative || O.k >= c) ? 'disabled' : ''}>${full ? 'Full' : c.toLocaleString('en')}</button></div>`; }).join('')}</div></div>`, [['power', 'Power'], ['life', 'Life'], ['fate', 'Fate']].map(([k, n]) => `<button class="tab ${t === k ? 'on' : ''}" data-do="wtab" data-v="${k}">${n}</button>`).join(''), 'small');
  },
  hzWay() { const G = this.G; return G.dim !== 6 && G.hzReady && G.hz.in ? '<div class="row" style="margin:14px 0 4px"><button class="btn go" data-do="hzgo">Fly to the Last Horizon</button></div>' : ''; },
  hzBtn() { const G = this.G; return G.hz.in && (!G.hzDone || G.dim === 6) ? `<button class="btn oly" data-do="hzgo">${G.dim === 6 ? 'Go home' : 'To the Horizon'}</button>` : ''; },
  hzend() {
    const G = this.G, L = G.log, S = L.stat, n = Object.values(L.kills).reduce((a, b) => a + b, 0), t = G.meta.time, hm = t >= 3600 ? `${floor(t / 3600)} h ${floor((t % 3600) / 60)} min` : `${floor(t / 60)} min`, own = Object.keys(L.bosses).filter((k) => MOBS[k] && k !== 'oblivar_true').length, all = Object.keys(MOBS).filter((k) => (MOBS[k].boss || MOBS[k].terror) && k !== 'oblivar_true').length;
    this.win('The Last Word', `<div class="body scroll"><img class="hero" src="img/dawn.jpg" alt="The star burns again over the camp"><p>Oblivar wrote the first line so that he could write the last. Every king, wyrm and god between them was only there to keep the page full. Then you walked onto it with a stone axe.</p><p style="margin-top:12px">The star is burning again and nobody lit it. The pieces of the realms are still broken, but they have stopped falling. In Hearthhold the sun comes up a little early, and nobody can say why.</p><p style="margin-top:12px">There is no next page. Whatever happens now, you decide.</p><div class="stats" style="margin-top:16px">${[['Time', hm], ['Deaths', S.deaths ?? 0], ['Enemies slain', n.toLocaleString('en')], ['Bosses and Terrors felled', `${own} of ${all}`], ['Kleos earned', round(G.oly.all ?? 0).toLocaleString('en')], ['Light gathered', round(G.hz.all ?? 0).toLocaleString('en')]].map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('')}</div><p style="margin-top:16px">This is the true end of Hollowmyth. Thank you for playing it. Your world stays open, and everyone you beat out here can be fought again.</p><div class="row" style="margin-top:20px"><button class="btn go" data-do="close">Watch the sun come up</button></div></div>`, '', 'small');
  },
};
const TVS = SH.COMMON + `in vec3 position; uniform vec4 uAt; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec2 vP; void main(){ vP=position.xy*2.-1.; vec3 f=normalize(vec3(uCam.x-uAt.x,0.,uCam.z-uAt.z)+.0001), r=vec3(f.z,0.,-f.x); gl_Position=projectionMatrix*viewMatrix*vec4(uAt.xyz+r*vP.x*15.+vec3(0.,vP.y*36.,0.),1.); }`;
const TFS = SH.COMMON + `in vec2 vP; out vec4 oC; void main(){ float y=vP.y, w=(1.-y*y)*.3*(1.+.25*sin(uTime*.9))+.001, e=(fbmN(vec2(y*5.,uTime*.12))-.5)*.34*(1.-abs(y)), x=abs(vP.x-e), k=x/w; if(abs(y)>.99) discard; float in1=smoothstep(1.,.86,k), g=exp(-max(k-1.,0.)*2.2)*smoothstep(1.,.5,abs(y))*smoothstep(1.,.6,abs(vP.x)); vec2 s=vec2(vP.x*15.,y*36.); vec2 c=floor(s*1.6), f=fract(s*1.6)-.5; float h=fract(sin(dot(c,vec2(12.98,78.23)))*43758.5), st=step(.9,h)*smoothstep(.28,.0,length(f))*(.6+.4*sin(uTime*3.+h*40.)); float sun=exp(-length(s-vec2(e*15.,-4.))*.34); vec3 inn=vec3(.012,.008,.03)+vec3(.9,.95,1.)*st*1.6+vec3(3.4,1.3,.35)*sun+vec3(.35,.12,.5)*fbmN(s*.09+uTime*.02)*.5, ed=mix(vec3(1.9,1.1,.45),vec3(.6,.5,1.7),fbmN(vec2(y*7.,uTime*.3)))*1.5; float rim=smoothstep(.72,1.,k)*in1; oC=vec4(mix(ed*g,inn+ed*rim,in1),max(in1,g*.75)); if(oC.a<.01) discard; }`;
const RR = { makeTear() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const u = { uAt: { value: new T.Vector4() } }, m = new T.Mesh(g, this.mat(TVS, TFS, u, { transparent: true, depthWrite: false, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = 60; this.scene.add(m); return { m, u }; } };
const put = (C, o) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(o));
export const extendHz = (C) => put(C, M);
export const extendHzUI = (C) => put(C, U);
export const extendTear = (C) => put(C, RR);

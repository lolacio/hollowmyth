// The three who fight you on foot at the end: your reflection, the last hour, and the one who wrote all of it.
import * as T from '../vendor/three.module.min.js';
import { TRICKS } from './tricks.js';
import { LAIRS } from './horizon.js';
import { MOBS } from './mobs.js';
import { ITEMS } from './items.js';
import { getItemGeo, heroModel, Rig } from './models.js';
const { hypot, sin, cos, PI, random, min, max, floor, abs, atan2 } = Math, TAU = PI * 2, clamp = (v, a, b) => max(a, min(b, v)), M4 = new T.Matrix4(), M5 = new T.Matrix4(), V = new T.Vector3();
const act = (k, p, t, o = {}) => ({ p, k, r: [0, 99], t, d: 0, reach: 0, arc: 0, np: 1, ...o }), PALE = [0.86, 0.92, 1], TIME = [1, 0.8, 0.35], INK = [1, 0.5, 0.25];
const TP = { sword: 0.9, greatsword: 0.94, spear: 0.78, dagger: 0.95, hammer: 0.95, scythe: 0.86, twinblades: 0.8, staff: 0.8, bow: 0.95 };
const pickOne = (m, L) => { const o = L.filter((v) => v !== m.lastV); return (m.lastV = o[floor(random() * o.length)] ?? L[0]); };
const holdStill = (G, m, dt, x, y, z) => { const k = min(1, dt * 2.4); m.vx = m.vz = 0; m.x += (x - m.x) * k; m.z += (z - m.z) * k; m.wantY = 0; m.vy = 0; m.y += (y - m.y) * k; };

const L3 = {
  // ================= Your Reflection
  reflection: { every: [22, 17, 13], first: 12, atk: act('mirrors', 'cast', [1.1, 0.4, 0.6]),
    wind(G, m) { G.ui.banner('Which One Are You', 'Only one of them bleeds', 'boss'); G.sfx('gate', m, 1, 1.5); },
    go(G, m) {
      const P = G.player, n = 2 + m.phase, me = floor(random() * (n + 1)), y0 = P.y; for (let i = 0; i <= n; i++) { const a = (i / (n + 1)) * TAU + random() * 0.4, r = 7, L = LAIRS.mirror; let x = P.x + cos(a) * r, z = P.z + sin(a) * r; const d = hypot(x - L.x, z - L.z); if (d > L.r - 2) { x = L.x + ((x - L.x) / d) * (L.r - 2); z = L.z + ((z - L.z) / d) * (L.r - 2); } G.puff(x, y0 + 1, z, PALE, 26); if (i === me) { m.x = x; m.z = z; m.y = y0; m.vy = 0; continue; } const q = G.spawn('reflection', x, y0, z, { owner: m, ghost: 1 }); if (!q) continue; G.beMe(q); q.aggro = true; q.state = 'chase'; q.keep = 1; q.life = 13; q.cool = 0.5 + i * 0.5; q.D = Object.assign(Object.create(MOBS.reflection), { fly: m.D.fly }); }
      if (P.lock === m) { P.lock = null; } G.R.pFinal.uniforms.uFlash.value.set(0.7, 0.8, 1);
    },
    tick(G, m, dt) {
      if (!m.held) G.beMe(m); const P = G.player, d = hypot(P.x - m.x, P.y - m.y, P.z - m.z); m.dodge = (m.dodge ?? 0) - dt; if (m.phaseGuard && m.dodge < m.dgEnd) m.phaseGuard = 0;
      // it knows when you swing, because it would swing too
      if (P.atk && !P.atk.spell && P.atk.phase === 'wind' && P.atk !== m.seenA) { m.seenA = P.atk; if (d < 7.5 && m.dodge <= 0 && !m.atk && m.state === 'chase' && random() < [0.35, 0.45, 0.55][m.phase - 1]) { m.dodge = 2.2; m.dgEnd = 1.75; m.phaseGuard = 1; const s = random() < 0.5 ? 1 : -1, a = atan2(m.x - P.x, m.z - P.z) + s * 1.2; m.vx = sin(a) * 19; m.vz = cos(a) * 19; m.cool = min(m.cool, 0.35); G.sfx('swing', m, 0.6, 1.5); for (let i = 0; i < 16; i++) G.parts.add(m.x + random() - 0.5, m.y + random() * 1.9, m.z + random() - 0.5, 0, 0, 0, 0.14, 0.45, PALE, 1, 0); } }
      // it flies when you fly
      const up = P.soar && P.y > LAIRS.mirror.y + 5; if (up && !m.D.fly) { m.D = Object.assign(Object.create(MOBS.reflection), { fly: 1, speed: 15 }); m.ground = false; m.vy = 9; G.puff(m.x, m.y, m.z, PALE, 40); G.sfx('jump', m, 1, 0.6); m.airT = 0; } if (m.D.fly) { m.keepY = 0; m.airT = up ? 0 : m.airT + dt; if (m.airT > 1.2) { m.D = MOBS.reflection; m.wantY = 0; } }
      // it drinks when you drink
      if (P.eat > 0 && !m.sip && m.hp < m.maxHp * 0.85 && (m.sipT ?? 0) < G.clock && m.state === 'chase') { m.sip = 0.001; m.sipT = G.clock + 26; } if (m.sip) { m.sip += dt; m.vx = m.vz = 0; G.parts.add(m.x + random() - 0.5, m.y + random() * 2, m.z + random() - 0.5, 0, 1.6, 0, 0.12, 0.5, [0.5, 1, 0.7], 1, 0); if (m.state !== 'chase') m.sip = 0; else if (m.sip > 0.9) { m.sip = 0; m.hp = min(m.maxHp, m.hp + m.maxHp * 0.045); G.sfx('heal', m, 0.7); G.ui.toast('It drank when you drank. Hit it to stop that'); } }
    } },
  // ================= Ithra
  ithra: { every: [15, 12, 9.5], first: 8,
    begin(G, m) { const v = pickOne(m, (m.rwT ?? 0) < G.clock && m.hp < m.maxHp * 0.86 ? ['stop', 'clock', 'rewind', 'rewind'] : ['stop', 'clock']); return { stop: act('hours', 'cast', [1, 4.4, 0.6], { v }), clock: act('hours', 'cast', [1.5, 9, 0.8], { v }), rewind: act('hours', 'roar', [0.8, 3.4, 0.6], { v }) }[v]; }, atk: { k: 'hours' },
    wind(G, m) { const [a, b] = { stop: ['Time Stops', 'It starts again all at once. Move'], clock: ['The Hands Move', 'Jump them, fly over them, never stand on the hour'], rewind: ['Time Turns Back', 'Strike her now or all of it is undone'] }[m.atk.a.v]; G.ui.banner(a, b, 'boss'); G.sfx('gate', m, 1.1, m.atk.a.v === 'rewind' ? 0.5 : 1.8); },
    go(G, m, k) { if (k.a.v === 'rewind') { k.h0 = m.hp; m.rwT = G.clock + 34; } if (k.a.v === 'stop') { k.kn = []; G.R.pFinal.uniforms.uFlash.value.set(0.8, 0.7, 0.4); } if (k.a.v === 'clock') { k.a0 = random() * TAU; k.tk = 0; k.st = 0; } },
    on(G, m, dt, k) {
      const P = G.player, L = LAIRS.dial, v = k.a.v;
      if (v === 'stop') { // knives hang in the air around you, then they do not
        const n = 16 + m.phase * 6; G.dull = min(0.85, (G.dull ?? 0) + dt * 3); if (k.t < 2.2) { while (k.kn.length < n && k.kn.length < (k.t / 1.9) * n) { const i = k.kn.length, a = i * 2.4 + random() * 0.3, e = P.y > L.y + 5 ? (random() - 0.5) * 1.8 : random() * 0.7, r = 9 + (i % 3) * 2.6; k.kn.push({ x: P.x + cos(a) * cos(e) * r, y: max(L.y + 0.6, P.y + 1 + sin(e) * r), z: P.z + sin(a) * cos(e) * r }); if (i % 3 === 0) G.sfx('ui', null, 0.6, 1.6 + i * 0.02); } }
        for (const q of k.kn) { if (q.gone) continue; const x = P.x - q.x, y = P.y + 1 - q.y, z = P.z - q.z, l = hypot(x, y, z) || 1; for (let i = 0; i < 4; i++) G.parts.add(q.x - (x / l) * i * 0.24, q.y - (y / l) * i * 0.24, q.z - (z / l) * i * 0.24, 0, 0, 0, i ? 0.09 : 0.14, 0.06, i ? TIME : [1, 0.97, 0.85], 1, 0); if (k.t > 2.5 + k.kn.indexOf(q) * 0.045) { q.gone = 1; G.shots.push({ x: q.x, y: q.y, z: q.z, vx: (x / l) * 40, vy: (y / l) * 40, vz: (z / l) * 40, col: TIME, sp: 40, size: 0.26, arrow: 0, dmg: m.D.dmg * 0.46, owner: m, life: 1.6 }); if (k.kn.indexOf(q) % 2 === 0) G.sfx('bow', { x: q.x, z: q.z }, 0.5, 1.3); } }
        m.vx = m.vz = 0;
      } else if (v === 'clock') { // two hands, and they jump from hour to hour
        holdStill(G, m, dt, L.x, L.y + 11, L.z); const step = [0.62, 0.52, 0.42][m.phase - 1]; k.tk -= dt; if (k.tk < 0) { k.tk = step; k.st++; G.sfx('ui', null, 1, k.st & 1 ? 0.7 : 0.9); if (k.t > 0.6) for (let i = 0; i < 18; i++) G.parts.add(L.x + (random() - 0.5) * 4, L.y + 1 + random() * 8, L.z + (random() - 0.5) * 4, 0, 2, 0, 0.16, 0.5, TIME, 1, 0); }
        const e = 1 - min(1, (step - k.tk) / 0.13), a = k.a0 + (k.st - e) * 0.31, b = k.a0 + PI * 0.7 - (k.st - e) * 0.2; G.spoke(m, k, 0, L.x, L.y + 0.55, L.z, a, L.r - 1, 0.9, TIME, 0.55); G.spoke(m, k, 1, L.x, L.y + 0.55, L.z, a + PI, 15, 0.7, TIME, 0.55); G.spoke(m, k, 2, L.x, L.y + 7, L.z, b, L.r - 1, 1.6, [1, 0.55, 0.25], 0.55); if (m.phase > 1) G.spoke(m, k, 3, L.x, L.y + 0.55, L.z, b + 2.2, L.r - 1, 0.9, [1, 0.55, 0.25], 0.55); if (m.phase > 2) G.spoke(m, k, 4, L.x, L.y + 14, L.z, a + 1.2, L.r - 1, 1.6, TIME, 0.55);
      } else { // everything you did to her runs backwards
        m.vx = m.vz = 0; m.wantY = 0; for (let i = 0; i < 8; i++) { const a = m.t * 5 - i * 0.8, r = 2 + i * 0.8; G.parts.add(m.x + cos(a) * r, m.y + 0.4 + i * 0.6, m.z + sin(a) * r, -cos(a) * r, 1, -sin(a) * r, 0.2, 0.5, i % 2 ? TIME : [0.6, 0.9, 1], 1, 0); } G.dull = min(0.5, (G.dull ?? 0) + dt); if (k.h0 - m.hp > m.maxHp * 0.03) { m.stagger(5, true); G.ui.banner('Time Moves On', 'She lost her place', 'gold'); G.stop = 0.18; G.shake(1); G.sfx('break', m, 1, 0.6); }
      }
    },
    done(G, m) { if (m.lastV === 'rewind' && m.hist) { const h = m.hist[0] ?? m.hp, to = clamp(h, m.hp + m.maxHp * 0.05, m.hp + m.maxHp * 0.13); m.hp = min(m.maxHp, to); G.R.pFinal.uniforms.uFlash.value.set(1.2, 1, 0.6); G.sfx('heal', m, 1, 0.6); G.shake(0.8); G.ui.banner('Undone', 'She took back the last minute', 'boss'); } if (m.lastV === 'clock') m.cool = 1; },
    tick(G, m, dt) { m.hsT = (m.hsT ?? 0) - dt; if (m.hsT < 0) { m.hsT = 2; (m.hist ??= []).push(m.hp); if (m.hist.length > 10) m.hist.shift(); } if (m.atk?.a.k !== 'hours' || m.atk.a.v === 'clock') G.dull = max(0, (G.dull ?? 0) - dt * 2); if (m.atk?.a.k !== 'hours') m.keepY = 1.4; if (m.falling) m.y = max(LAIRS.dial.y + 2, m.y); } },
};
// ================= Oblivar. He says a word and it is so
const WORDS = {
  BURN: { say: 'Leave the ground', bad: (G, P, y) => P.ground || P.y < y + 2.2, fx: (G, L) => { for (let i = 0; i < 16; i++) { const a = random() * TAU, r = Math.sqrt(random()) * L.r; G.parts.add(L.x + cos(a) * r, L.y + 0.2, L.z + sin(a) * r, 0, 5 + random() * 6, 0, 0.35 + random() * 0.4, 0.7, i % 3 ? [1, 0.42, 0.1] : [1, 0.8, 0.3], 1, 2); } }, tip: 'fire' },
  FALL: { say: 'Stand on the ground', bad: (G, P, y) => P.y > y + 1.6 && !P.ground, fx: (G, L) => { for (let i = 0; i < 14; i++) { const a = random() * TAU, r = random() * L.r; G.parts.add(L.x + cos(a) * r, L.y + 26 + random() * 14, L.z + sin(a) * r, 0, -34, 0, 0.25, 0.9, [0.7, 0.6, 1], 1, 10); } }, tip: 'void' },
  STILL: { say: 'Do not move', bad: (G, P) => hypot(P.vx, P.soar ? P.vy : 0, P.vz) > 1.5 || P.roll >= 0, fx: (G, L, P) => { for (let i = 0; i < 6; i++) { const a = random() * TAU; G.parts.add(P.x + cos(a) * 1.5, P.y + random() * 2, P.z + sin(a) * 1.5, 0, 0, 0, 0.12, 0.3, [0.8, 0.9, 1], 1, 0); } }, tip: 'frost' },
  RUN: { say: 'Do not stop', bad: (G, P) => hypot(P.vx, P.soar ? P.vy : 0, P.vz) < 3.2, fx: (G, L, P) => { for (let i = 0; i < 5; i++) G.parts.add(P.x + (random() - 0.5) * 3, P.y + 0.1, P.z + (random() - 0.5) * 3, 0, 4, 0, 0.2, 0.35, [1, 0.25, 0.2], 1, 0); }, tip: 'void' },
};
const LEGENDS = ['nyxara', 'aeonyx', 'ares', 'kronos', 'zeus', 'hades', 'athena', 'talos'];
const oblivar = (hard) => ({ every: hard ? [11, 8.5] : [14, 11], first: hard ? 6 : 8, atk: { k: 'verdict' },
  begin(G, m) { const v = pickOne(m, hard ? ['word', 'word2', 'strike', 'erase', 'legends'] : ['word', 'strike', 'erase', 'word2']), n = v === 'word' ? (m.phase > 1 ? 2 : 1) : (hard ? 3 : 2) + (m.phase > 1 ? 1 : 0), S = (hard ? 1.35 : 1.75) - (m.phase - 1) * 0.15; return v.startsWith('word') ? act('verdict', 'cast', [0.5, n * (S + 1.1) + 0.05, 0.8], { v: 'word', n, S }) : v === 'strike' ? act('verdict', 'cast', [0.7, 3.6, 0.6], { v }) : v === 'erase' ? act('verdict', 'roar', [0.7, 3.4, 0.7], { v }) : act('verdict', 'roar', [1, 1, 0.7], { v }); },
  wind(G, m) { const v = m.atk.a.v; if (v !== 'word') G.ui.banner(...{ strike: ['Struck Out', 'Do not stand on a line'], erase: ['Erased', 'The page is going under your feet'], legends: ['Say Their Names', 'He reads out everyone you ever beat'] }[v], 'boss'); G.sfx('gate', m, 1.2, 0.5); },
  go(G, m, k) {
    const P = G.player, L = LAIRS.heart; if (k.a.v === 'word') { k.i = -1; k.ws = []; let p = null; for (let i = 0; i < k.a.n; i++) { const o = Object.keys(WORDS).filter((w) => w !== p); k.ws.push((p = o[floor(random() * o.length)])); } } if (k.a.v === 'strike') { k.ln = []; } if (k.a.v === 'erase') k.er = 0;
    if (k.a.v === 'legends') { const all = LEGENDS.filter((q) => MOBS[q]), n = 2 + m.phase; for (let i = 0; i < n; i++) { const key = all.splice(floor(random() * all.length), 1)[0], a = (i / n) * TAU + random(), x = L.x + cos(a) * 17, z = L.z + sin(a) * 17, q = G.spawn(key, x, G.floor(x, L.y + 3, z), z, { owner: m, ghost: 1 }); if (!q) continue; q.D = Object.assign(Object.create(MOBS[key]), { dmg: 1500, phases: null, boss: 0, elite: 1, reborn: 0, aegis: 0, weak: 0, col: INK, atk: MOBS[key].atk.filter((e) => !['mirror', 'summon', 'pull', 'phase'].includes(e.k)) }); q.life = 13; q.keep = 1; q.aggro = true; q.state = 'chase'; q.cool = 0.8 + i * 0.7; G.blastFx(x, L.y, z, 5, INK); } G.sfx('roar', m, 1.2, 0.7); }
  },
  on(G, m, dt, k) {
    const P = G.player, L = LAIRS.heart, D = m.D, v = k.a.v; if (v !== 'legends') holdStill(G, m, dt, L.x + (m.x - L.x) * 0.98, L.y + 5, L.z + (m.z - L.z) * 0.98); m.turn(atan2(-(P.x - m.x), -(P.z - m.z)), dt, 3);
    if (v === 'word') {
      const len = k.a.S + 1.1, i = min(k.a.n - 1, floor(k.t / len)), u = k.t - i * len, w = WORDS[k.ws[i]]; if (i !== k.i) { k.i = i; k.off = 0; k.sore = 0; k.said = 0; G.ui.banner(k.ws[i], w.say, 'boss'); G.sfx('boom', null, 0.9, 1.6); } if (u < k.a.S) { if (random() < 0.5) { const a = random() * TAU, b = m.y + m.h * 0.8; G.parts.add(m.x + cos(a) * 5, b + sin(a) * 5, m.z, -cos(a) * 7, -sin(a) * 7, 0, 0.25, 0.7, D.col, 1, 0); } return; }
      if (!k.said) { k.said = 1; G.sfx('boom', null, 1.2, 0.5); G.shake(0.7); G.R.pFinal.uniforms.uFlash.value.set(...D.col).multiplyScalar(0.35); } w.fx(G, L, P); if (P.dead) return; k.off = w.bad(G, P, L.y) ? k.off + dt : max(0, k.off - dt); if (k.off > (k.ws[i] === 'RUN' ? 0.3 : 0.16) && k.sore < G.clock) { k.sore = G.clock + 0.7; P.iframe = 0; if (k.ws[i] === 'FALL' && P.soar) { P.soarOff(); P.vy = -40; } G.hitPlayer(D.dmg * 0.55, m, { np: 1, kb: 1, fx: w.tip }); }
    } else if (v === 'strike') { // long red lines, and whatever they cross out is gone
      const n = (hard ? 7 : 5) + m.phase; if (k.ln.length < n && k.t > k.ln.length * 0.26) { const a = random() * PI, b = k.ln.length % 2 ? (random() - 0.5) * 50 : 0, c = k.ln.length % 2 ? 0 : 1, x0 = (c ? P.x : L.x - sin(a) * b), z0 = (c ? P.z : L.z + cos(a) * b); const q = { a, x: x0, z: z0, y: P.y > L.y + 5 ? P.y + 0.9 : L.y + 0.5, t: 0, b: G.R.beam([1, 0.16, 0.12]) }; q.b.of = m; q.b.k = k; (G.bars ??= new Set()).add(q.b); k.ln.push(q); G.sfx('ui', null, 0.8, 0.5); }
      for (const q of k.ln) { if (q.t > 1.3) { q.b.set([0, -99, 0], [0.1, -99, 0], 0, 0); continue; } q.t += dt; const c = cos(q.a), s = sin(q.a), hot = q.t > 0.95; q.b.set([q.x - c * 75, q.y, q.z - s * 75], [q.x + c * 75, q.y, q.z + s * 75], hot ? 2.2 : 0.28, hot ? 1 : 0.4 + q.t * 0.5); if (hot && !q.hit) { q.hit = 1; G.sfx('swing', null, 1.3, 0.4); G.shake(0.45); const off = abs((P.x - q.x) * -s + (P.z - q.z) * c); if (!P.dead && off < 1.7 && abs(P.y + 0.9 - q.y) < 2.4) G.hitPlayer(D.dmg * 0.8, m, { np: 1, kb: 4 }); for (let i = 0; i < 50; i++) { const e = (random() - 0.5) * 90; if (hypot(q.x + c * e - L.x, q.z + s * e - L.z) < L.r) G.parts.add(q.x + c * e, q.y, q.z + s * e, (random() - 0.5) * 3, random() * 6, (random() - 0.5) * 3, 0.25, 0.7, INK, 1, 9); } } }
    } else if (v === 'erase') { const n = (hard ? 6 : 4) + m.phase; if (k.er < n && k.t > k.er * 0.42) { const lead = k.er % 2 ? 0 : 1, a = random() * TAU, r = lead ? 0 : 10 + random() * 20, x = clamp(lead ? P.x + P.vx * 0.4 : L.x + cos(a) * r, L.x - 48, L.x + 48), z = clamp(lead ? P.z + P.vz * 0.4 : L.z + sin(a) * r, L.z - 48, L.z + 48); k.er++; G.markAt(x, L.y, z, 7, 1.35, [1, 0.3, 0.2], () => { if (G.boss?.hz !== 'heart') return; if (hypot(P.x - x, P.z - z) < 7 && abs(P.y - L.y) < 3) G.hitPlayer(D.dmg * 0.6, m, { np: 1, kb: 3 }); G.eraseAt(x, L.y - 1, z, 7); }); } }
  },
  tick(G, m, dt) { if (m.falling) m.y = max(LAIRS.heart.y + 1, m.y); if (m.atk?.a.k !== 'verdict') m.keepY = 1.5; if (random() < dt * (hard ? 40 : 18)) { const a = random() * TAU, r = 2 + random() * 3; G.parts.add(m.x + cos(a) * r, m.y + random() * m.h, m.z + sin(a) * r, 0, 1.5, 0, 0.14, 1, m.D.col, 1, 0); } },
});
L3.oblivar = oblivar(0); L3.oblivar_true = oblivar(1); Object.assign(TRICKS, L3);

const M = {
  // it wears what you wear and holds what you hold
  beMe(m) { m.rig.setModel(heroModel(this.inv.armor)); m.wears = JSON.stringify(this.inv.armor); m.heldK = null; this.holdIt(m); },
  holdIt(m) {
    const it = this.player.item, d = it && ITEMS[it.k], key = d && (d.kind === 'weapon' || d.kind === 'bow') ? it.k : m.heldK ?? (this.inv.slots.find((s) => s && ITEMS[s.k]?.kind === 'weapon')?.k ?? 'iron_sword'); if (key !== m.heldK || !m.held) { m.heldK = key; if (m.held) m.held.setModel(getItemGeo(key)); else m.held = new Rig(this.R, getItemGeo(key)); }
    const w = JSON.stringify(this.inv.armor); if (w !== m.wears) { m.wears = w; m.rig.setModel(heroModel(this.inv.armor)); } const r = m.rig, i = r.model.ix.handR * 16, c = ITEMS[key].cls ?? 'sword', S = TP[c] ?? 0.9; M4.fromArray(r.bones, i); M5.multiplyMatrices(r.u.uModel.value, M4); M5.multiply(M4.makeTranslation(0, -0.07, 0)).multiply(M4.makeRotationX(m.atk ? -PI / 2 : -1.1)); M5.scale(V.set(S, S, S)); m.held.u.uModel.value.copy(M5); m.held.u.uLt.value.copy(r.u.uLt.value); m.held.u.uFade.value = r.u.uFade.value; const t = r.u.uTint.value; if (t.w === 0) t.set(0.72, 0.84, 1.05, 0.42); m.held.u.uTint.value.copy(t); m.held.mesh.visible = r.mesh.visible;
  },
  // a round piece of the page is gone for a while
  eraseAt(x, y, z, r) { const X = floor(x), Z = floor(z), S = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (hypot(a, b) < r) for (let h = 0; h > -7; h--) { const o = this.world.get(X + a, floor(y) + h, Z + b); if (o && this.scar(X + a, floor(y) + h, Z + b)) S.push(this.scars[this.scars.length - 1]); } this.sfx('break', { x, z }, 1, 0.5); this.shake(0.5); for (let i = 0; i < 60; i++) { const a = random() * TAU, q = random() * r; this.parts.add(x + cos(a) * q, y + 1, z + sin(a) * q, 0, -3 - random() * 6, 0, 0.3, 1.2, i % 2 ? INK : [0.05, 0.04, 0.08], i % 2, 4); } this.later(11, () => { const W = this.world, P = this.player; for (const q of S) { const i = this.scars.indexOf(q); if (i < 0) continue; this.scars.splice(i, 1); if (!W.get(q[0], q[1], q[2])) W.set(q[0], q[1], q[2], q[3], false); } if (!P.dead && hypot(P.x - x, P.z - z) < r && P.y > y - 8 && P.y < y + 1) { P.y = y + 1.1; P.vy = 0; } }); },
};
export const extendLast = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(M));

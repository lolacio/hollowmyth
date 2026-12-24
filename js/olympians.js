// The numbers of Olympus: what stands in the arenas of the gods, how it fights and what it leaves behind. Data only.
import { FIRE, BONE, BOLT } from './shot.js';
import { A, J, P, two, duel, smash, stab, jump, cast, erupt, breath, rush, spin, wave, call, pounce, ram, WAVE } from './horde.js';

const QUILL = P([1, 0.75, 0.35], 27, 0.14, { arrow: 1, grav: 1.5 }), ICHOR = P([1, 0.62, 0.15], 16, 0.42, { fx: 'fire' }), SLAG = P([1, 0.5, 0.12], 15, 0.5, { grav: 9, fx: 'fire', blast: 2.4 }), DREAD = P([0.65, 0.42, 1], 14, 0.32, { home: 1.2, fx: 'void' }), WARSPEAR = P([1, 0.42, 0.14], 30, 0.3, { arrow: 1, fx: 'fire' }), BOULDER = P([0.85, 0.6, 0.3], 19, 0.9, { grav: 11, blast: 4.2 });
const RED = [1, 0.3, 0.12], GOLD = [1, 0.72, 0.25], VIO = [0.65, 0.42, 1];
// key: [name, anim, scale, width, height, hp, speed, damage, poise, echoes, options, attacks]
const S = {
  // ---- the Bronze Gate
  automaton: ['Automaton', 'human', 1.12, 0.85, 2.3, 2500, 4.4, 480, 120, 300, { guard: 0.34, armor: 0.12, fx: 'fire', col: GOLD }, J(duel(3.9, 0.95), stab(3, 8, 11), smash(2.6, { cd: 7 }))],
  stymphalian: ['Stymphalian Bird', 'fly', 1.15, 1.5, 1.8, 1700, 7.6, 420, 46, 280, { fly: 1, keep: 7, col: GOLD }, J(cast(QUILL, 5, 0.32, 2.6, {}, 'gust'), jump(4, 13, 2, { cd: 4 }, 'pounce'), cast(QUILL, 11, 0.62, 9, {}, 'gust'))],
  khalkotauros: ['Khalkotauros', 'quad', 1.5, 1.7, 2.7, 5600, 5.8, 560, 260, 700, { armor: 0.16, fire: 1, fx: 'fire', col: RED }, J(ram(19, { np: 1 }), breath(8.5, 0.72, 'fire'), smash(3.4, { cd: 4 }, 'pounce'))],
  brontes: ['Brontes the Smith', 'human', 2.5, 2, 5, 14500, 4.2, 660, 520, 2600, { elite: 1, armor: 0.14, fire: 1, fx: 'fire', col: RED, title: 'He cast the giant in one pour' }, J(smash(4.8, { ring: 11 }), two(6.4, 0.85), cast(SLAG, 5, 0.3, 5), erupt(8, 2, 'fire', { cd: 8 }), jump(8, 20, 5, { np: 1, ring: 12 }))],
  // ---- the Colosseum
  spartoi: ['Spartoi', 'human', 1.04, 0.75, 2.1, 2300, 5.4, 470, 80, 280, { guard: 0.2, col: RED }, J(two(3.4, 1.1), duel(3.4, 1.1), jump(5, 11, 2, { cd: 6 }))],
  myrmidon: ['Myrmidon', 'human', 1.12, 0.85, 2.3, 2900, 5, 510, 130, 340, { guard: 0.42, armor: 0.14, pack: [2, 3], col: RED }, J(stab(0, 7.5, 12, { cd: 1.6 }), duel(4.4, 1), rush(16, 6, 15), smash(2.4, { cd: 8 }))],
  war_centaur: ['War Centaur', 'centaur', 1.36, 1.5, 3, 4900, 7.4, 550, 200, 620, { armor: 0.1, col: RED }, J(rush(21, 6, 18, { np: 1 }), stab(0, 6.5, 7, { cd: 1.8 }), [A('sweepR', 'melee', [0, 5], [0.55, 0.16, 0.5], 1.1, { reach: 5.4, arc: -0.2 })], cast({ ...BONE, col: [1, 0.6, 0.3], sp: 32 }, 3, 0.1, 5, {}, 'cast'))],
  deimos: ['Deimos, Terror of War', 'human', 1.9, 1.4, 3.9, 13500, 6.2, 640, 420, 2600, { elite: 1, armor: 0.12, fx: 'fire', col: RED, title: 'He runs in front of his father' }, J(duel(5.4, 1.15), spin(5.4, 1.5, { cd: 6 }), jump(5, 18, 4, { np: 1, cd: 5 }), wave(RED, 3, { cd: 5 }, 'fire'))],
  phobos: ['Phobos, Fear of War', 'human', 1.9, 1.4, 3.9, 13500, 5.4, 640, 420, 2600, { elite: 1, armor: 0.12, guard: 0.3, fx: 'void', col: VIO, title: 'Every army he meets has already lost' }, J(duel(5.6, 1), cast(DREAD, 7, 0.34, 4.5), erupt(8, 1.9, 'void', { cd: 7 }), stab(5, 13, 18), smash(4.4, { ring: 12 }))],
};
const B = {
  talos: ['Talos', 'human', 6.4, 5, 13.4, 90000, 4.6, 820, 900, 60000, { armor: 0.3, title: 'The bronze giant who was only ever told to wait', big: 1, slow: 1, fx: 'fire', col: GOLD, phases: [0.66, 0.33], weak: { bone: 'shinR', at: [0, 0.9, 0.4], r: 2.4, k: 3.3, say: 'The nail in his heel' } },
    J([A('slam', 'slam', [0, 13], [1.35, 0.18, 1.1], 1.4, { rad: 7.5, np: 1, ring: 26, cd: 5 })], [A('sweepR', 'melee', [0, 12.5], [1.15, 0.26, 0.7], 1.1, { reach: 14, arc: -0.1, cd: 2.4 })], [A('overhead', 'slam', [2, 15], [1.2, 0.16, 0.9], 1.25, { rad: 5.6, np: 1, cd: 2.6 })], [A('stomp', 'slam', [0, 9], [0.85, 0.14, 0.6], 1, { rad: 6.4, np: 1, ring: 18, cd: 3.4 })],
      cast(BOULDER, 1, 0, 5, { r: [14, 60], t: [1.1, 0.2, 0.7] }, 'overhead'), [A('roar', 'erupt', [0, 60], [1.2, 0.3, 0.7], 1, { cd: 9, n: 12, rad: 2.8, ph: 2, fx: 'fire' })], [A('thrust', 'charge', [10, 34], [1.1, 1, 1], 1.35, { lunge: 19, cd: 8, ph: 2, np: 1 })], cast(ICHOR, 11, 0.55, 7, { r: [8, 60], ph: 2 }, 'roar'), breath(17, 0.7, 'fire', { ph: 3, cd: 9, r: [2, 17] }), [A('leap', 'leap', [12, 40], [1.2, 1, 1.2], 1.6, { cd: 13, rad: 9, np: 1, ring: 30, ph: 3 })])],
  ares: ['Ares', 'human', 2.35, 1.7, 4.9, 130000, 5.8, 940, 640, 90000, { armor: 0.26, title: 'God of War. He gets faster as he bleeds', fx: 'fire', col: RED, phases: [0.7, 0.35], rage: 0.55 },
    J([A('sweepR', 'melee', [0, 7.4], [0.62, 0.16, 0.18], 0.95, { reach: 8, arc: -0.25, chain: 1 }), A('sweepL', 'melee', [0, 7.4], [0.36, 0.16, 0.16], 0.95, { reach: 8, arc: -0.25, chain: 2 }), A('thrust', 'melee', [0, 9], [0.42, 0.18, 0.2], 1.05, { reach: 8.6, arc: 0.6, lunge: 14, chain: 3 }), A('overhead', 'slam', [0, 8], [0.7, 0.14, 0.85], 1.4, { rad: 4.6, np: 1, ring: 14 })], stab(6, 19, 27, { reach: 8, cd: 3.4, t: [0.55, 0.22, 0.6] }), [A('overhead', 'slam', [0, 6.6], [0.95, 0.14, 0.75], 1.4, { rad: 5, np: 1, ring: 16, cd: 4 })], cast(WARSPEAR, 1, 0, 4, { r: [9, 50], t: [0.7, 0.16, 0.4], d: 1.2 }, 'overhead'), jump(8, 30, 5.4, { np: 1, ring: 18, cd: 7 }),
      cast(WARSPEAR, 7, 0.5, 8, { r: [6, 50], ph: 2 }), wave(RED, 3, { cd: 5, ph: 2, r: [4, 40] }, 'fire'), [A('sweepR', 'spin', [0, 9], [0.8, 1.6, 0.7], 0.75, { cd: 9, reach: 8, np: 1, ph: 2 })], [A('roar', 'erupt', [0, 60], [1, 0.3, 0.5], 1, { cd: 8, n: 16, rad: 2.4, ph: 3, fx: 'fire' })], call('spartoi', 3, { cd: 40, ph: 2 }))],
};
// who comes in which arena: [creature, weight, first wave], and the minis of every fifth wave
export const ARENAS = {
  talos: { mobs: [['automaton', 3, 1], ['stymphalian', 2, 2], ['khalkotauros', 1, 4]], minis: ['brontes'], boss: 'talos', kleos: 1 },
  ares: { mobs: [['spartoi', 3, 1], ['myrmidon', 2.4, 2], ['war_centaur', 1.2, 4]], minis: ['deimos', 'phobos'], boss: 'ares', kleos: 1.3 },
};
export const OLYMPIANS = [...Object.keys(S), ...Object.keys(B)];
export function addOlympians(M) {
  for (const [T, x] of [[S, {}], [B, { boss: 1, music: 'boss' }]]) for (const k in T) { const [name, anim, s, w, h, hp, speed, dmg, poise, echoes, o, atk] = T[k]; M[k] = { key: k, name, anim, s, w, h, hp, speed, dmg, poise, echoes, drops: [], atk, side: 'olymp', glow: 1, olymp: 1, ...x, ...o }; }
  M.prometheus = { key: 'prometheus', name: 'Prometheus', title: 'He keeps the fire', anim: 'human', passive: 1, folk: 'titan', glow: 1, s: 1.5, w: 1, h: 3.1, hp: 100, speed: 1.6, drops: [] };
}

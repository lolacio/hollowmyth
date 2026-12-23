// Items, recipes, loot. Data only. New content goes here.
import { BLOCKS, B } from './blocks.js';
export const ITEMS = {};
const add = (key, name, kind, o = {}) => (ITEMS[key] = { key, name, kind, stack: 64, ...o });
export const TIERS = {
  wood: { name: 'Wooden', tier: 1, speed: 2, dmg: 4, pal: '6b4c2f 8a6641 a98654 c9a878', mat: 'oak_planks', dur: 1 },
  stone: { name: 'Stone', tier: 2, speed: 3.4, dmg: 5.5, pal: '5e6168 7e8188 9a9ea5 bcc0c6', mat: 'cobble' },
  copper: { name: 'Copper', tier: 2, speed: 5, dmg: 7.5, pal: '8a3f20 b8623a dd8a58 ffbe95', mat: 'copper_ingot', def: 14 },
  iron: { name: 'Iron', tier: 3, speed: 6.5, dmg: 10.5, pal: '7b8088 a9afb8 d0d5db f6f8fa', mat: 'iron_ingot', def: 24 },
  moonsilver: { name: 'Moonsilver', tier: 4, speed: 8.5, dmg: 15, pal: '5f7fb0 8fb2e2 c3dcff ffffff', mat: 'moonsilver_ingot', def: 34, glow: 0.35, perk: 'Extra damage to the undead' },
  runegold: { name: 'Runegold', tier: 5, speed: 10.5, dmg: 21, pal: '9a6a10 d69c24 ffd04a fff2b0', mat: 'runegold_ingot', def: 43, glow: 0.4, perk: 'More echoes from every kill' },
  emberite: { name: 'Emberite', tier: 6, speed: 13, dmg: 30, pal: '8f2208 d8430f ff8428 ffdc80', mat: 'emberite_ingot', def: 52, glow: 0.9, perk: 'Burns what it strikes' },
  giantsteel: { name: 'Giantsteel', tier: 7, speed: 16, dmg: 42, pal: '3d4278 656db4 99a4ea e2e8ff', mat: 'giantsteel_ingot', def: 61, glow: 0.5, perk: 'Breaks a foe’s stance faster' },
};
// weapon classes: dmg multiplier, stamina, timings in seconds, reach, stance damage
export const CLASSES = {
  sword: { name: 'Sword', mul: 1, st: 13, wind: 0.14, act: 0.1, rec: 0.2, reach: 3.1, arc: 0.55, poise: 12, crit: 2.6, desc: 'Balanced. Quick three-hit combo.' },
  greatsword: { name: 'Greatsword', mul: 1.85, st: 25, wind: 0.34, act: 0.14, rec: 0.36, reach: 3.7, arc: 0.2, poise: 32, crit: 2.3, desc: 'Slow and wide. Breaks stances.' },
  spear: { name: 'Spear', mul: 0.95, st: 12, wind: 0.17, act: 0.1, rec: 0.22, reach: 4.4, arc: 0.86, poise: 11, crit: 2.5, desc: 'Long, narrow thrusts.' },
  dagger: { name: 'Dagger', mul: 0.62, st: 7, wind: 0.08, act: 0.07, rec: 0.12, reach: 2.6, arc: 0.6, poise: 5, crit: 4.4, desc: 'Very fast. Huge ripostes.' },
  hammer: { name: 'Warhammer', mul: 2.1, st: 29, wind: 0.42, act: 0.14, rec: 0.42, reach: 3.3, arc: 0.35, poise: 46, crit: 2, desc: 'Crushing blows that stagger giants.' },
};
for (const b of BLOCKS) if (!b.hidden) add(b.key, b.name, 'block', { block: b.id });
add('stick', 'Stick', 'mat'); add('fiber', 'Plant Fiber', 'mat'); add('coal', 'Coal', 'mat'); add('charcoal', 'Charcoal', 'mat');
for (const m of ['copper', 'iron', 'moonsilver', 'runegold', 'emberite', 'giantsteel']) { add('raw_' + m, 'Raw ' + TIERS[m].name, 'mat', { pal: TIERS[m].pal }); add(m + '_ingot', TIERS[m].name + ' Ingot', 'mat', { pal: TIERS[m].pal, glow: TIERS[m].glow }); }
add('sunstone', 'Sunstone', 'mat', { glow: 0.8 }); add('frost_core', 'Frostcore', 'mat', { glow: 0.8 }); add('ruby', 'Dragonblood Ruby', 'mat', { glow: 0.5 }); add('rune_shard', 'Rune Shard', 'mat', { glow: 0.8 });
add('silk', 'Weaver Silk', 'mat'); add('bone', 'Bone', 'mat'); add('hide', 'Hide', 'mat'); add('fang', 'Venom Fang', 'mat'); add('feather', 'Feather', 'mat'); add('wisp_dust', 'Wisp Dust', 'mat', { glow: 0.9 }); add('cinder_gland', 'Cinder Gland', 'mat', { glow: 0.8 }); add('slag_plate', 'Slag Plate', 'mat');
add('seeds', 'Wheat Seeds', 'seed', { desc: 'Use on tilled soil. Till dirt or grass with a shovel.' }); add('wheat', 'Wheat', 'mat');
// food
const food = (k, n, heal, time, o = {}) => add(k, n, 'food', { heal, time, stack: 16, desc: `Restores ${heal} health over ${time} seconds.`, ...o });
food('berries', 'Wild Berries', 12, 6); food('raw_meat', 'Raw Meat', 8, 8); food('cooked_meat', 'Roast Meat', 40, 10); food('bread', 'Hearth Bread', 30, 8); food('redcap_stew', 'Redcap Stew', 60, 12); food('glow_broth', 'Glowcap Broth', 45, 8, { buff: 'stamina', desc: 'Restores 45 health. Stamina returns faster for 2 minutes.' }); food('ember_roast', 'Ember Roast', 90, 10, { buff: 'might', desc: 'Restores 90 health. Deal 15% more damage for 2 minutes.' });
// boss and quest items
const quest = (k, n, desc, o = {}) => add(k, n, 'quest', { desc, glow: 0.7, stack: 16, ...o });
quest('verdant_offering', 'Verdant Offering', 'Place on the altar in a Heartgrove to wake Eldhorn.', { summon: 'eldhorn' });
quest('verdant_heart', 'Verdant Heart', 'The beating core of Eldhorn. One of three hearts for the Ember Key.');
quest('barrow_sigil', 'Barrow Sigil', 'Taken from a Barrow Warden. Three of these make a Jarl’s Summons.');
quest('jarl_summons', 'Jarl’s Summons', 'Place on the altar at the end of any Barrow Crypt.', { summon: 'hrodvar' });
quest('jarl_crown', 'Crown of the Unburied', 'Hrodvar’s cold crown. One of three hearts for the Ember Key.');
quest('weaver_eye', 'Weaver’s Eye', 'Cut from the Matriarch. It sees in the dark.');
quest('frost_horn', 'Frostbound Horn', 'Place on the altar in Rimegrim’s Ring, high in the cold.', { summon: 'rimegrim' });
quest('frost_heart', 'Heart of Rime', 'Rimegrim’s frozen heart. One of three hearts for the Ember Key.');
quest('ember_key', 'Ember Key', 'Use it on an Ancient Realm Gate to open the way to Emberdeep.', { stack: 1 });
quest('cinder_brand', 'Cinder Brand', 'Taken from a Bastion Castellan. Three make a Tyrant’s Challenge.');
quest('tyrant_challenge', 'Tyrant’s Challenge', 'Place on the altar at the end of a Cinder Bastion.', { summon: 'surtrak' });
quest('tyrant_core', 'Tyrant’s Core', 'Still burning. It hums toward a realm nobody has mapped yet.');
add('dewdrop', 'Worldtree Dewdrop', 'use', { desc: 'Drink to hold one more flask charge, forever.', glow: 0.8, stack: 16 });
add('echo_stone', 'Echo Stone', 'use', { desc: 'Crush it to gain 150 echoes.', glow: 0.8 });
add('recall_rune', 'Recall Rune', 'use', { desc: 'Returns you to the last waystone where you rested.', glow: 0.8, stack: 16 });
add('arrow', 'Arrow', 'ammo');
add('bow', 'Hunting Bow', 'bow', { stack: 1, dmg: 11, pal: '6b4c2f 8a6641 a98654 c9a878', desc: 'Hold attack to draw, release to shoot. Uses arrows.' });
add('moonbow', 'Moonsilver Bow', 'bow', { stack: 1, dmg: 24, pal: '5f7fb0 8fb2e2 c3dcff ffffff', glow: 0.4, desc: 'Hold attack to draw, release to shoot. Uses arrows.' });
// tools, weapons, armour for each metal
for (const [k, t] of Object.entries(TIERS)) {
  for (const [c, n] of [['pickaxe', 'Pickaxe'], ['axe', 'Axe'], ['shovel', 'Shovel']]) add(`${k}_${c}`, `${t.name} ${n}`, 'tool', { tool: c, tier: t.tier, speed: t.speed, dmg: t.dmg * 0.6, cls: 'sword', mat: k, pal: t.pal, glow: t.glow, stack: 1 });
  for (const c of ['sword', 'greatsword', 'spear', 'dagger', 'hammer']) if (k !== 'wood' || c === 'sword' || c === 'spear') add(`${k}_${c}`, `${t.name} ${CLASSES[c].name}`, 'weapon', { cls: c, tier: t.tier, dmg: t.dmg, mat: k, pal: t.pal, glow: t.glow, stack: 1, desc: CLASSES[c].desc + (t.perk ? ' ' + t.perk + '.' : '') });
  if (t.def) for (const [s, n, f] of [['helm', 'Helm', 0.2], ['chest', 'Cuirass', 0.4], ['legs', 'Greaves', 0.25], ['boots', 'Boots', 0.15]]) add(`${k}_${s}`, `${t.name} ${n}`, 'armor', { slot: s, def: t.def * f, mat: k, pal: t.pal, glow: t.glow, stack: 1, desc: `Blocks ${(t.def * f).toFixed(1)}% of damage.` });
}
const relic = (k, n, cls, dmg, pal, perk, desc) => add(k, n, 'weapon', { cls, dmg, pal, perk, glow: 0.8, stack: 1, relic: true, tier: 5, desc: CLASSES[cls].desc + ' ' + desc });
relic('rootfang', 'Rootfang Glaive', 'spear', 18, '2e5a2a 4d8a3c 86c45a dcff9a', 'leech', 'Heals you a little with each hit.');
relic('oathblade', 'Hrodvar’s Oathblade', 'greatsword', 19, '2f5560 4f8a96 8fd0d8 e2ffff', 'undead', 'Its charged blow sends out a wave of cold light.');
relic('weaver_fang', 'Fang of the Weaver', 'dagger', 17, '4a1f5e 7d3aa0 b56ae0 f0c8ff', 'venom', 'Venom keeps working after the cut.');
relic('rimebite', 'Rimebite', 'sword', 21, '2f7fb8 5ab8ea a8e6ff ffffff', 'frost', 'Slows whatever it strikes.');
relic('forgebreaker', 'Forgebreaker', 'hammer', 38, '7a1f0a c8410f ff8a2c ffe28a', 'fire', 'The Tyrant’s own hammer. Its charged blow erupts.');
// charms, two may be worn
const charm = (k, n, desc, fx, pal) => add(k, n, 'charm', { desc, fx, pal, stack: 1, glow: 0.5 });
charm('ring_vigor', 'Ring of the Oak', '+25 health.', { hp: 25 }, '3f7a34 6cb653'); charm('ring_wind', 'Windrunner Band', 'Move 10% faster and take half fall damage.', { speed: 0.1, fall: 0.5 }, '7fb8d8 d6f4ff'); charm('ring_might', 'Band of the Bear', '+12% melee damage.', { dmg: 0.12 }, '8a4a24 d08a4a');
charm('ring_tide', 'Endless Loop', 'Stamina returns 25% faster.', { stam: 0.25 }, '3a8a5a 8fe0a8'); charm('ring_echo', 'Hollow Signet', '+25% echoes from kills.', { echo: 0.25 }, '5a3a9a b08af0'); charm('eye_charm', 'Weaver’s Eye Charm', 'See clearly in the dark.', { sight: 1 }, '6a2f8a d08aff'); charm('ember_ward', 'Ember Ward', 'Fire and lava hurt 60% less.', { fire: 0.6 }, 'a8300c ffa040'); charm('ring_parry', 'Duelist’s Ring', 'Wider parry timing and +30% riposte damage.', { parry: 0.07, crit: 0.3 }, 'b8892a ffe08a');

// ---- recipes: [output, count, inputs, station]
export const RECIPES = [];
const rec = (out, n, inp, at = 'hand', cat = null) => { if (!ITEMS[out]) throw Error('recipe ' + out); for (const k in inp) if (!ITEMS[k] && k !== '#planks' && k !== '#log') throw Error('ingredient ' + k); RECIPES.push({ out, n, inp, at, cat: cat ?? ({ tool: 'Tools', weapon: 'Weapons', bow: 'Weapons', ammo: 'Weapons', armor: 'Armour', food: 'Food', charm: 'Charms', quest: 'Summons', use: 'Summons', block: 'Blocks' }[ITEMS[out].kind] ?? 'Materials') }); };
export const WOODS = ['oak', 'silver', 'amber', 'pine', 'mire', 'glim', 'char'];
export const GROUPS = { '#planks': WOODS.map((w) => w + '_planks'), '#log': WOODS.map((w) => w + '_log') };
export const GROUP_NAMES = { '#planks': 'Any Planks', '#log': 'Any Log' };
for (const w of WOODS) rec(w + '_planks', 4, { [w + '_log']: 1 });
rec('stick', 4, { '#planks': 2 }); rec('workbench', 1, { '#planks': 4 }, 'hand', 'Stations'); rec('torch', 4, { stick: 1, coal: 1 }); rec('torch', 4, { stick: 1, charcoal: 1 });
rec('wood_pickaxe', 1, { '#planks': 3, stick: 2 }, 'hand'); rec('wood_sword', 1, { '#planks': 2, stick: 1 }, 'hand');
rec('furnace', 1, { cobble: 8 }, 'craft', 'Stations'); rec('anvil', 1, { iron_ingot: 6, rune_shard: 4, cobble: 8 }, 'craft', 'Stations'); rec('chest', 1, { '#planks': 8 }, 'craft', 'Stations');
rec('lantern', 2, { copper_ingot: 1, torch: 1 }, 'craft'); rec('stone_brick', 4, { stone: 4 }, 'craft'); rec('mossy_brick', 4, { stone_brick: 4, fiber: 1 }, 'craft'); rec('cracked_brick', 4, { cobble: 4 }, 'craft'); rec('pillar', 2, { stone_brick: 2 }, 'craft'); rec('stone_slab', 6, { stone_brick: 3 }, 'craft'); rec('wood_slab', 6, { '#planks': 3 }, 'craft'); rec('rune_brick', 4, { stone_brick: 4, rune_shard: 1 }, 'craft'); rec('thatch', 2, { fiber: 4 }, 'craft'); rec('sandstone', 2, { sand: 4 }, 'craft');
rec('arrow', 8, { stick: 2, cobble: 1, feather: 1 }, 'craft'); rec('arrow', 8, { stick: 2, bone: 1, fiber: 1 }, 'craft'); rec('bow', 1, { stick: 4, silk: 3 }, 'craft'); rec('moonbow', 1, { moonsilver_ingot: 4, silk: 6, wisp_dust: 2 }, 'anvil');
const cost = { pickaxe: 3, axe: 3, shovel: 1, sword: 2, greatsword: 5, spear: 2, dagger: 1, hammer: 6 }, wood = { pickaxe: 2, axe: 2, shovel: 2, sword: 1, greatsword: 2, spear: 3, dagger: 1, hammer: 3 };
for (const [k, t] of Object.entries(TIERS)) {
  const at = t.tier >= 4 ? 'anvil' : 'craft';
  for (const c in cost) { const key = `${k}_${c}`; if (!ITEMS[key]) continue; const m = k === 'wood' ? '#planks' : t.mat; const inp = { [m]: cost[c], stick: wood[c] }; if (t.tier >= 5) inp.rune_shard = 2; if (k !== 'wood' || (c !== 'pickaxe' && c !== 'sword')) rec(key, 1, inp, at); }
  if (t.def) for (const [s, n] of [['helm', 4], ['chest', 7], ['legs', 6], ['boots', 3]]) { const inp = { [t.mat]: n }; if (k === 'copper' || k === 'iron') inp.hide = 1; else inp.rune_shard = 2; if (k === 'giantsteel') inp.slag_plate = 1; rec(`${k}_${s}`, 1, inp, at); }
}
for (const m of ['copper', 'iron', 'moonsilver', 'runegold', 'emberite', 'giantsteel']) rec(m + '_ingot', 1, { ['raw_' + m]: 1 }, 'smelt');
rec('charcoal', 1, { '#log': 1 }, 'smelt', 'Materials'); rec('stone', 1, { cobble: 1 }, 'smelt'); rec('glass', 1, { sand: 1 }, 'smelt'); rec('cooked_meat', 1, { raw_meat: 1 }, 'smelt');
rec('bread', 1, { wheat: 3 }, 'craft'); rec('redcap_stew', 1, { redcap: 3, cooked_meat: 1 }, 'craft'); rec('glow_broth', 1, { glowcap: 3, berries: 2 }, 'craft'); rec('ember_roast', 1, { cooked_meat: 2, cinder_gland: 1 }, 'craft');
rec('recall_rune', 1, { rune_shard: 3, bluebell: 1 }, 'craft'); rec('verdant_offering', 1, { sunpetal: 4, glowcap: 4, rune_shard: 5, hide: 3 }, 'craft'); rec('jarl_summons', 1, { barrow_sigil: 3, moonsilver_ingot: 2, bone: 8 }, 'anvil'); rec('frost_horn', 1, { frost_core: 6, moonsilver_ingot: 3, bone: 6 }, 'anvil'); rec('ember_key', 1, { verdant_heart: 1, jarl_crown: 1, frost_heart: 1, runegold_ingot: 3 }, 'anvil'); rec('tyrant_challenge', 1, { cinder_brand: 3, emberite_ingot: 4, ruby: 3 }, 'anvil');
rec('ring_vigor', 1, { copper_ingot: 3, sunstone: 2, berries: 6 }, 'anvil'); rec('ring_wind', 1, { moonsilver_ingot: 2, feather: 8, wisp_dust: 3 }, 'anvil'); rec('ring_might', 1, { iron_ingot: 4, fang: 6, sunstone: 2 }, 'anvil'); rec('ring_parry', 1, { runegold_ingot: 2, ruby: 1 }, 'anvil'); rec('eye_charm', 1, { weaver_eye: 1, moonsilver_ingot: 2 }, 'anvil'); rec('ember_ward', 1, { sunstone: 4, frost_core: 4, runegold_ingot: 1 }, 'anvil');

export const FUEL = { coal: 8, charcoal: 8, '#log': 2, '#planks': 1 };
// ---- chest loot: [item, min, max, weight]
export const LOOT = {
  camp: { rolls: 4, t: [['cooked_meat', 1, 3, 5], ['copper_ingot', 2, 5, 5], ['arrow', 6, 16, 4], ['iron_ingot', 1, 3, 3], ['torch', 4, 10, 4], ['echo_stone', 1, 1, 3], ['copper_sword', 1, 1, 1], ['hide', 1, 4, 3], ['recall_rune', 1, 1, 2]] },
  tower: { rolls: 5, t: [['iron_ingot', 2, 5, 5], ['bow', 1, 1, 2], ['arrow', 8, 20, 4], ['rune_shard', 2, 5, 4], ['echo_stone', 1, 2, 4], ['iron_sword', 1, 1, 1], ['iron_helm', 1, 1, 1], ['recall_rune', 1, 2, 3], ['sunstone', 1, 2, 2], ['ring_wind', 1, 1, 0.3]] },
  barrow: { rolls: 4, t: [['iron_ingot', 2, 5, 5], ['bone', 2, 6, 3], ['rune_shard', 2, 6, 5], ['echo_stone', 1, 2, 5], ['raw_moonsilver', 1, 3, 3], ['iron_greatsword', 1, 1, 1], ['iron_spear', 1, 1, 1], ['iron_chest', 1, 1, 0.8], ['dewdrop', 1, 1, 0.5], ['glow_broth', 1, 2, 2], ['ring_tide', 1, 1, 0.35]] },
  barrow_end: { rolls: 5, first: 'dewdrop', t: [['moonsilver_ingot', 1, 3, 5], ['echo_stone', 2, 4, 5], ['sunstone', 2, 4, 4], ['rune_shard', 4, 9, 4], ['moonsilver_dagger', 1, 1, 0.8], ['ring_echo', 1, 1, 0.6], ['ring_tide', 1, 1, 0.8], ['recall_rune', 1, 3, 3]] },
  weaver: { rolls: 6, first: 'dewdrop', t: [['silk', 6, 14, 5], ['fang', 3, 7, 5], ['moonsilver_ingot', 2, 5, 4], ['echo_stone', 2, 4, 4], ['ring_might', 1, 1, 0.8], ['rune_shard', 4, 10, 4]] },
  bastion: { rolls: 5, t: [['emberite_ingot', 1, 3, 4], ['runegold_ingot', 2, 5, 5], ['ruby', 1, 3, 4], ['echo_stone', 3, 6, 5], ['ember_roast', 1, 2, 3], ['cinder_gland', 1, 3, 3], ['runegold_greatsword', 1, 1, 0.8], ['emberite_spear', 1, 1, 0.4], ['dewdrop', 1, 1, 0.4], ['ring_parry', 1, 1, 0.4]] },
  bastion_end: { rolls: 6, first: 'dewdrop', t: [['emberite_ingot', 3, 7, 5], ['raw_giantsteel', 2, 4, 4], ['ruby', 2, 5, 4], ['echo_stone', 5, 9, 5], ['emberite_dagger', 1, 1, 0.8], ['ring_parry', 1, 1, 0.8]] },
};
export const itemOfBlock = (id) => BLOCKS[id].key;

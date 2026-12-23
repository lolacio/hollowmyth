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
  stormsteel: { name: 'Stormsteel', tier: 8, speed: 19, dmg: 56, pal: '1f3a8a 3f68d8 86b4ff f0f8ff', mat: 'stormsteel_ingot', def: 68, glow: 0.8, perk: 'Lightning may leap to other foes' },
  umbrite: { name: 'Umbrite', tier: 9, speed: 23, dmg: 74, pal: '2c0a38 6a1a80 c050d8 ffc8ff', mat: 'umbrite_ingot', def: 75, glow: 0.8, perk: 'Drinks life from what it cuts' },
};
export const METALS = ['copper', 'iron', 'moonsilver', 'runegold', 'emberite', 'giantsteel', 'stormsteel', 'umbrite'];
// wearing all four pieces of one metal
export const SETS = { copper: [{ speed: 0.05 }, 'Move 5% faster'], iron: [{ hp: 15 }, '+15 health'], moonsilver: [{ focus: 25 }, '+25 focus'], runegold: [{ echo: 0.15 }, '+15% echoes'], emberite: [{ fire: 0.4 }, 'Fire hurts 40% less'], giantsteel: [{ hp: 50 }, '+50 health'], stormsteel: [{ speed: 0.08, focus: 40 }, 'Move 8% faster, +40 focus'], umbrite: [{ dmg: 0.12, hp: 40 }, '+12% damage, +40 health'] };
// timed effects from potions and food. might and stamina are the two older ones.
export const BUFFS = {
  might: { n: 'Might', fx: {} }, stamina: { n: 'Vigour', fx: {} }, swift: { n: 'Swiftness', fx: { speed: 0.25 } }, stone: { n: 'Stoneskin', fx: { def: 12 } }, night: { n: 'Owl Sight', fx: { sight: 1 } }, fireward: { n: 'Fireward', fx: { fire: 0.7 } },
  feather: { n: 'Featherfall', fx: { fall: 1, glide: 1 } }, wrath: { n: 'Wrath', fx: { dmg: 0.25 } }, clarity: { n: 'Clarity', fx: { fregen: 1.5 } }, luck: { n: 'Fortune', fx: { echo: 0.5 } },
};
// weapon classes: dmg multiplier, stamina, timings in seconds, reach, stance damage
export const CLASSES = {
  sword: { name: 'Sword', mul: 1, st: 13, wind: 0.14, act: 0.1, rec: 0.2, reach: 3.1, arc: 0.55, poise: 12, crit: 2.6, desc: 'Balanced. Quick three-hit combo.' },
  greatsword: { name: 'Greatsword', mul: 1.85, st: 25, wind: 0.34, act: 0.14, rec: 0.36, reach: 3.7, arc: 0.2, poise: 32, crit: 2.3, desc: 'Slow and wide. Breaks stances.' },
  spear: { name: 'Spear', mul: 0.95, st: 12, wind: 0.17, act: 0.1, rec: 0.22, reach: 4.4, arc: 0.86, poise: 11, crit: 2.5, desc: 'Long, narrow thrusts.' },
  dagger: { name: 'Dagger', mul: 0.62, st: 7, wind: 0.08, act: 0.07, rec: 0.12, reach: 2.6, arc: 0.6, poise: 5, crit: 4.4, desc: 'Very fast. Huge ripostes.' },
  hammer: { name: 'Warhammer', mul: 2.1, st: 29, wind: 0.42, act: 0.14, rec: 0.42, reach: 3.3, arc: 0.35, poise: 46, crit: 2, desc: 'Crushing blows that stagger giants.' },
  scythe: { name: 'Scythe', mul: 1.45, st: 20, wind: 0.26, act: 0.14, rec: 0.3, reach: 4, arc: -0.35, poise: 18, crit: 2.4, desc: 'Sweeps all around you. Best against crowds.' },
  twinblades: { name: 'Twinblades', mul: 0.8, st: 10, wind: 0.1, act: 0.08, rec: 0.13, reach: 2.9, arc: 0.3, poise: 8, crit: 3, desc: 'A storm of quick cuts.' },
};
// spells: focus cost, cast time, power against the staff's own damage
export const SPELLS = {
  firebolt: { n: 'Firebolt', cost: 9, t: 0.42, d: 1.25, desc: 'A bolt that bursts into flame.' }, frostfan: { n: 'Frost Fan', cost: 12, t: 0.5, d: 0.5, desc: 'Seven shards of ice that slow.' }, mend: { n: 'Mend', cost: 26, t: 0.8, d: 0, desc: 'Closes your wounds.' },
  chain: { n: 'Chain Lightning', cost: 15, t: 0.46, d: 1.1, desc: 'Leaps between up to five foes.' }, souls: { n: 'Soul Swarm', cost: 16, t: 0.55, d: 0.55, desc: 'Five spirits that hunt on their own.' }, lanterns: { n: 'Lanterns of the Lost', cost: 20, t: 0.5, d: 0.9, desc: 'Lights three wandering lanterns that burn every foe they pass.' }, bloom: { n: 'World Bloom', cost: 34, t: 0.8, d: 1.7, desc: 'Roots and blossom burst up around you, wounding foes and healing you.' }, collapse: { n: 'Collapse', cost: 30, t: 0.8, d: 2.6, desc: 'Drags foes into a dying star.' }, sunfall: { n: 'Sunfall', cost: 24, t: 0.7, d: 1.5, desc: 'Calls down three pillars of light.' },
};
for (const b of BLOCKS) if (!b.hidden) add(b.key, b.name, 'block', { block: b.id });
add('stick', 'Stick', 'mat'); add('fiber', 'Plant Fiber', 'mat'); add('coal', 'Coal', 'mat'); add('charcoal', 'Charcoal', 'mat');
for (const m of METALS) { add('raw_' + m, 'Raw ' + TIERS[m].name, 'mat', { pal: TIERS[m].pal }); add(m + '_ingot', TIERS[m].name + ' Ingot', 'mat', { pal: TIERS[m].pal, glow: TIERS[m].glow }); }
add('sunstone', 'Sunstone', 'mat', { glow: 0.8 }); add('frost_core', 'Frostcore', 'mat', { glow: 0.8 }); add('ruby', 'Dragonblood Ruby', 'mat', { glow: 0.5 }); add('rune_shard', 'Rune Shard', 'mat', { glow: 0.8 });
add('silk', 'Weaver Silk', 'mat'); add('bone', 'Bone', 'mat'); add('hide', 'Hide', 'mat'); add('fang', 'Venom Fang', 'mat'); add('feather', 'Feather', 'mat'); add('wisp_dust', 'Wisp Dust', 'mat', { glow: 0.9 }); add('cinder_gland', 'Cinder Gland', 'mat', { glow: 0.8 }); add('slag_plate', 'Slag Plate', 'mat');
add('seeds', 'Wheat Seeds', 'seed', { desc: 'Use on tilled soil. Till dirt or grass with a shovel.' }); add('wheat', 'Wheat', 'mat');
add('storm_shard', 'Storm Shard', 'mat', { glow: 0.8 }); add('aetherglass', 'Aetherglass', 'mat', { glow: 0.8 }); add('soulglass', 'Soulglass', 'mat', { glow: 0.9 }); add('myth_essence', 'Myth Essence', 'mat', { glow: 1, desc: 'What legends are made of. Raises gear beyond +10. Mythcore ore and mythic bosses hold it.' });
add('linen', 'Grave Linen', 'mat'); add('scarab_shell', 'Scarab Shell', 'mat', { glow: 0.3 }); add('troll_hide', 'Troll Hide', 'mat'); add('storm_feather', 'Storm Feather', 'mat', { glow: 0.3 }); add('griffon_down', 'Griffon Down', 'mat'); add('shade_veil', 'Shade Veil', 'mat', { glow: 0.4 }); add('watcher_lens', 'Watcher Lens', 'mat', { glow: 0.8 }); add('grave_marrow', 'Grave Marrow', 'mat', { glow: 0.5 }); add('vial', 'Glass Vial', 'mat');
// food
const food = (k, n, heal, time, o = {}) => add(k, n, 'food', { heal, time, stack: 16, desc: `Restores ${heal} health over ${time} seconds.`, ...o });
food('berries', 'Wild Berries', 12, 6); food('raw_meat', 'Raw Meat', 8, 8); food('cooked_meat', 'Roast Meat', 40, 10); food('bread', 'Hearth Bread', 30, 8); food('redcap_stew', 'Redcap Stew', 60, 12); food('glow_broth', 'Glowcap Broth', 45, 8, { buff: 'stamina', desc: 'Restores 45 health. Stamina returns faster for 2 minutes.' }); food('ember_roast', 'Ember Roast', 90, 10, { buff: 'might', desc: 'Restores 90 health. Deal 15% more damage for 2 minutes.' });
food('sky_honey', 'Auric Honeycake', 130, 10, { buff: 'swift', desc: 'Restores 130 health. Move 25% faster for 2 minutes.' }); food('gloom_stew', 'Gloomcap Stew', 170, 10, { buff: 'stone', desc: 'Restores 170 health. Blocks 12% more damage for 2 minutes.' });
food('raw_fish', 'Silverfin', 6, 6); food('cooked_fish', 'Grilled Silverfin', 34, 6); food('moonfish', 'Moonfish', 20, 6, { buff: 'night', desc: 'A glowing fish. Lets you see in the dark for 2 minutes.' }); food('goldcarp', 'Golden Carp', 50, 8, { buff: 'luck', desc: 'Restores 50 health. +50% echoes for 2 minutes.' });
const potion = (k, n, buff, secs, desc, pal, o = {}) => add('potion_' + k, n, 'potion', { buff, secs, desc, pal, glow: 0.8, stack: 8, ...o });
potion('heal', 'Draught of Mending', null, 0, 'Restores 60% of your health at once.', '7a0f1c d02a3a ff7a80 ffd8d8', { heal: 0.6 }); potion('focus', 'Draught of Clarity', 'clarity', 90, 'Fills your focus and makes it return much faster for 90 seconds.', '1a3a9a 3a78f0 8ac0ff f0f8ff', { focus: 1 });
potion('swift', 'Swiftness Potion', 'swift', 240, 'Move 25% faster for 4 minutes.', '1a7a8a 3ac8d8 9af4ff ffffff'); potion('stone', 'Stoneskin Potion', 'stone', 240, 'Blocks 12% more damage for 4 minutes.', '4a4238 8a7a64 c8b898 f4ead8'); potion('night', 'Owl Sight Potion', 'night', 480, 'See clearly in the dark for 8 minutes.', '3a1a6a 7a3ac8 c08aff f4e4ff');
potion('fire', 'Fireward Potion', 'fireward', 300, 'Fire and lava hurt 70% less for 5 minutes.', '8a2a08 e06a10 ffb040 fff0c0'); potion('feather', 'Featherfall Potion', 'feather', 300, 'Fall slowly and never take fall damage for 5 minutes.', '7a8ab0 b0c4e8 e0ecff ffffff'); potion('wrath', 'Wrath Potion', 'wrath', 180, 'Deal 25% more damage for 3 minutes.', '6a0a30 b8184a ff5a7a ffc0c8'); potion('luck', 'Fortune Potion', 'luck', 300, '+50% echoes from kills for 5 minutes.', '8a6a08 d8a818 ffe060 fffbd0');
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
quest('tyrant_core', 'Tyrant’s Core', 'Still burning. It hums toward the sky. One of three parts of the Storm Key.');
quest('bull_horn', 'Horn of Asterax', 'The Maze Bull’s horn. It opens the way to the Eclipse Queen.'); quest('jackal_seal', 'Jackal Seal', 'Taken from a Jackal Sentinel. Three make a Scarab of Dawn.'); quest('dawn_scarab', 'Scarab of Dawn', 'Place on the altar at the end of a Sun Tomb.', { summon: 'nekhar' }); quest('sun_disc', 'Disc of the Undying Sun', 'Nekhar’s crown jewel. One of three parts of the Storm Key.');
quest('hydra_lure', 'Hydra Lure', 'Place on the altar in the Hydra Mire.', { summon: 'lernath' }); quest('hydra_heart', 'Hydra’s Last Heart', 'It has stopped nine times and started again. One of three parts of the Umbral Key.'); quest('wyrm_horn', 'Wyrmcall Horn', 'Place on the altar in a Wyrm Roost, high in the Titan Peaks.', { summon: 'vhalgrym' }); quest('wyrm_heart', 'Wyrm Heart', 'Vhalgrym’s heart still beats like thunder. One of three parts of the Storm Key.');
quest('storm_key', 'Storm Key', 'Use it on a Storm Gate to open the way to Skyreach.', { stack: 1 }); quest('griffon_call', 'Griffon’s Call', 'Place on the altar in a Griffon Eyrie in Skyreach.', { summon: 'aurelion' }); quest('king_plume', 'Plume of the Griffon King', 'Warm and golden. One of three parts of the Umbral Key.'); quest('valkyr_wing', 'Valkyr Wing', 'Taken from a Valkyr of the Citadel. Three make a Writ of Challenge.'); quest('storm_writ', 'Writ of Challenge', 'Place on the altar at the end of a Hanging Citadel.', { summon: 'astrapheus' }); quest('storm_crown', 'The Storm Crown', 'Heavy, and loud. One of three parts of the Umbral Key.');
quest('umbral_key', 'Umbral Key', 'Use it on an Umbral Gate in Skyreach to open the way to the Hollow.', { stack: 1 }); quest('bone_drum', 'Bone Drum', 'Place on the altar in the Colossus’ Court in the Hollow.', { summon: 'ymirgan' }); quest('titan_heart', 'Heart of the First Titan', 'Cold for an age. It is needed to call the Eclipse Queen.'); quest('reaper_coin', 'Reaper’s Coin', 'Taken from a Reaper of the Ossuary. Three are the price of an audience.'); quest('eclipse_summons', 'Eclipse Invitation', 'Place on the altar at the end of an Eclipse Ossuary.', { summon: 'nyxara' }); quest('eclipse_heart', 'The Last Eclipse', 'Nyxara’s heart. The world will never be quite as safe, or quite as dull, again.');
add('dewdrop', 'Worldtree Dewdrop', 'use', { desc: 'Drink to hold one more flask charge, forever.', glow: 0.8, stack: 16 });
add('echo_stone', 'Echo Stone', 'use', { desc: 'Crush it to gain 150 echoes.', glow: 0.8 });
add('recall_rune', 'Recall Rune', 'use', { desc: 'Returns you to the last waystone where you rested.', glow: 0.8, stack: 16 });
add('glider', 'Griffon Glider', 'gadget', { stack: 1, desc: 'Keep it in your bag. Hold Jump while falling to glide.' }); add('hook', 'Storm Hook', 'gadget', { stack: 1, glow: 0.5, desc: 'Use it on a block up to 30 blocks away to be pulled there.' }); add('rod', 'Fishing Rod', 'gadget', { stack: 1, desc: 'Use it on water. Use it again the moment the float dips.' }); add('whistle', 'Steed Whistle', 'gadget', { stack: 1, glow: 0.3, desc: 'Calls your steed. Use it again, or dodge, to get off.' });
add('build_wand', 'Builder’s Wand', 'gadget', { stack: 1, glow: 0.8, creative: 1, desc: 'Fills a box of blocks. Use it on one corner, then the other. It places the block beside it in your hotbar, to the right.' });
add('arrow', 'Arrow', 'ammo');
add('bow', 'Hunting Bow', 'bow', { stack: 1, dmg: 11, pal: '6b4c2f 8a6641 a98654 c9a878', desc: 'Hold attack to draw, release to shoot. Uses arrows.' });
add('moonbow', 'Moonsilver Bow', 'bow', { stack: 1, dmg: 24, pal: '5f7fb0 8fb2e2 c3dcff ffffff', glow: 0.4, desc: 'Hold attack to draw, release to shoot. Uses arrows.' });
add('griffon_bow', 'Skysplitter', 'bow', { stack: 1, dmg: 46, pal: 'a87818 e0b030 ffe070 fffbe0', glow: 0.8, relic: true, multi: 3, desc: 'The Griffon King’s bow. Looses three arrows for the price of one.' });
const staff = (k, n, spell, tier, dmg, pal, o = {}) => add(k, n, 'staff', { spell, tier, dmg, pal, glow: 0.9, stack: 1, desc: `${SPELLS[spell].n}: ${SPELLS[spell].desc}`, ...o });
staff('ember_staff', 'Cinder Staff', 'firebolt', 3, 16, '8f2208 d8430f ff8428 ffdc80'); staff('rime_staff', 'Rime Staff', 'frostfan', 4, 22, '2f7fb8 5ab8ea a8e6ff ffffff'); staff('bough_staff', 'Bough of Renewal', 'mend', 3, 10, '2e5a2a 4d8a3c 86c45a dcff9a'); staff('soul_staff', 'Shepherd of Souls', 'souls', 5, 34, '1a6a5a 2ab89a 8affdc f0fff8'); staff('storm_staff', 'Stormcaller', 'chain', 7, 50, '1f3a8a 3f68d8 86b4ff f0f8ff');
staff('sun_staff', 'Sceptre of the Undying Sun', 'sunfall', 5, 30, '9a5a08 e09a18 ffd850 fffbd8', { relic: true }); staff('keraunos', 'Keraunos', 'chain', 8, 76, '2a4ac8 5a8aff b8dcff ffffff', { relic: true }); staff('void_staff', 'Eclipse Rod', 'collapse', 9, 92, '2c0a38 6a1a80 c050d8 ffc8ff');
// tools, weapons, armour for each metal
for (const [k, t] of Object.entries(TIERS)) {
  for (const [c, n] of [['pickaxe', 'Pickaxe'], ['axe', 'Axe'], ['shovel', 'Shovel']]) add(`${k}_${c}`, `${t.name} ${n}`, 'tool', { tool: c, tier: t.tier, speed: t.speed, dmg: t.dmg * 0.6, cls: 'sword', mat: k, pal: t.pal, glow: t.glow, stack: 1 });
  for (const c of ['sword', 'greatsword', 'spear', 'dagger', 'hammer', 'scythe', 'twinblades']) if ((k !== 'wood' || c === 'sword' || c === 'spear') && (t.tier >= 3 || (c !== 'scythe' && c !== 'twinblades'))) add(`${k}_${c}`, `${t.name} ${CLASSES[c].name}`, 'weapon', { cls: c, tier: t.tier, dmg: t.dmg, mat: k, pal: t.pal, glow: t.glow, stack: 1, desc: CLASSES[c].desc + (t.perk ? ' ' + t.perk + '.' : '') });
  if (t.def) for (const [s, n, f] of [['helm', 'Helm', 0.2], ['chest', 'Cuirass', 0.4], ['legs', 'Greaves', 0.25], ['boots', 'Boots', 0.15]]) add(`${k}_${s}`, `${t.name} ${n}`, 'armor', { slot: s, def: t.def * f, mat: k, pal: t.pal, glow: t.glow, stack: 1, desc: `Blocks ${(t.def * f).toFixed(1)}% of damage. Full set: ${SETS[k][1]}.` });
}
const relic = (k, n, cls, dmg, pal, perk, desc) => add(k, n, 'weapon', { cls, dmg, pal, perk, glow: 0.8, stack: 1, relic: true, tier: 5, desc: CLASSES[cls].desc + ' ' + desc });
relic('rootfang', 'Rootfang Glaive', 'spear', 18, '2e5a2a 4d8a3c 86c45a dcff9a', 'leech', 'Heals you a little with each hit.');
relic('oathblade', 'Hrodvar’s Oathblade', 'greatsword', 19, '2f5560 4f8a96 8fd0d8 e2ffff', 'undead', 'Its charged blow sends out a wave of cold light.');
relic('weaver_fang', 'Fang of the Weaver', 'dagger', 17, '4a1f5e 7d3aa0 b56ae0 f0c8ff', 'venom', 'Venom keeps working after the cut.');
relic('rimebite', 'Rimebite', 'sword', 21, '2f7fb8 5ab8ea a8e6ff ffffff', 'frost', 'Slows whatever it strikes.');
relic('forgebreaker', 'Forgebreaker', 'hammer', 38, '7a1f0a c8410f ff8a2c ffe28a', 'fire', 'The Tyrant’s own hammer. Its charged blow erupts.');
relic('labrys', 'Labrys of the Maze', 'hammer', 21, '5a4a3a 8a7250 c8a868 ffe8b0', 'quake', 'Its charged blow splits the ground.');
relic('khopesh', 'Khopesh of Dawn', 'sword', 24, '9a5a08 e09a18 ffd850 fffbd8', 'fire', 'Sets the dead alight.');
relic('ninefold', 'Ninefold Fangs', 'twinblades', 25, '1a5a3a 2f9a5a 7ae08a e0ffd0', 'venom', 'Hydra venom on both edges.');
relic('wyrmcleaver', 'Wyrmcleaver', 'greatsword', 34, '2a3a5a 4a6a9a 8ab8e8 f0f8ff', 'storm', 'Lightning leaps from every wound.');
relic('worldbone', 'Worldbone Maul', 'hammer', 78, '8a8270 b8b098 e0dac4 ffffff', 'quake', 'A knuckle of the first titan. The ground gives way to it.');
relic('nightfall', 'Nightfall', 'scythe', 88, '1a0a24 4a1a5a b03ac8 ffb0ff', 'void', 'The Eclipse Queen’s scythe. Its charged blow swallows the light and heals you.');
// ---- the last chapter: spoils of the Terrors, the new lords, their keepers, and rare forgings. sp is the special of a charged blow (specials.js)
const legend = (k, n, cls, dmg, pal, sp, desc, o = {}) => add(k, n, 'weapon', { cls, dmg, pal, sp, glow: 0.8, stack: 1, relic: true, tier: 6, desc: CLASSES[cls].desc + ' ' + desc, ...o });
legend('hillbreaker', 'Hillbreaker', 'hammer', 46, '565c50 7e8478 b0a080 f4ecd4', 'rockfall', 'Grimtusk’s own tusks on a piece of its hill. Its charged blow brings boulders down in a line.');
legend('gravewarden', 'Gravewarden', 'greatsword', 40, '3a3e42 60666a 8c9494 8affd0', 'graves', 'A giant’s headstone. Its charged blow calls the buried to strike with you.');
legend('dunemaw', 'Dunemaw', 'twinblades', 38, '6a4a22 a87c3c d8ac60 fff0c0', 'buzzsaw', 'Two rings of worm teeth that never stop turning. Its charged blow sends both spinning out and back.');
legend('rotbloom', 'Rotbloom', 'scythe', 44, '2a3018 4e5a28 8a9a44 d4e07a', 'spores', 'Mother Rot still grows on it. Its charged blow leaves a cloud of killing spores.', { perk: 'venom' });
legend('winterantler', 'Winterantler', 'spear', 48, '7a6c52 b0a080 b4ecff ffffff', 'blizzard', 'The Hollowhorn’s crown, frozen hard. Its charged thrust looses a blizzard.', { perk: 'frost' });
legend('magmaw_jaw', 'Jaw of Magmaw', 'greatsword', 62, '1c1210 5e4034 ff8a20 fff0a0', 'lavaline', 'It still bites. Its charged blow tears a burning seam through the ground.', { perk: 'fire' });
legend('last_word', 'The Last Word', 'greatsword', 66, '2a2c34 868c9a c81828 ff4a50', 'execute', 'The Headsman’s axe. Its charged blow kills outright when a foe is nearly dead, and hits the rest far harder.');
legend('tempest_talon', 'Tempest Talon', 'dagger', 80, '141a2c 5a78b0 7aa8f0 c0e4ff', 'flash', 'One claw of the Thunder Roc. Its charged thrust carries you through your foe in a flash.', { perk: 'storm' });
legend('starfall', 'Starfall', 'sword', 84, '1c1450 5038b8 b0a0ff fff6c8', 'meteors', 'Five pieces of a fallen star that refuse to part. Its charged blow calls down more.');
legend('wyrmspine', 'Wyrmspine', 'sword', 98, '7a6c52 d8caa8 5ae0b8 e0fff4', 'lashout', 'A dragon’s backbone that bends like a whip. Its charged blow lashes out in a great circle.', { perk: 'undead' });
legend('nameless_edge', 'The Nameless Edge', 'sword', 102, '050508 2a2a38 6a6a88 e8e8ff', 'unseen', 'Parts of the blade are missing. They still cut. Its charged blow lands seven times at once.');
legend('unmaking', 'The Unmaking', 'hammer', 128, '14121e ff5a8a 5affd0 ffe05a', 'unmake', 'It takes the world apart into cubes. Its charged blow pulls foes in and undoes them.', { perk: 'void' });
legend('murder', 'Murder of Crows', 'twinblades', 26, '08080e 3a3a58 8a86c0 c0b0ff', 'crows', 'Made of feathers that cut. Its charged blow sets six crows on your foes.');
legend('tidecaller', 'Tidecaller', 'spear', 28, '0c4a50 1f8a8a 6adcd0 e8fff8', 'tidewave', 'The Drowned King’s trident. Its charged thrust sends a wall of water.');
legend('dawnash', 'Ashes of Dawn', 'sword', 52, 'b8300a ff7a18 ffc040 fff8c8', 'rebirth', 'A living flame. Its charged blow burns a ring round you and heals you for each foe it catches.', { perk: 'fire' });
legend('orrery', 'Hand of Hours', 'greatsword', 72, '6a4210 b07a24 e8b850 a0e0ff', 'stillness', 'The hour hand of a clock that kept the stars. Its charged blow slows time for everyone but you.');
legend('dreameater', 'Dreameater', 'scythe', 108, '2a0a24 5a1a48 a03a78 f090c0', 'devour', 'It is watching. Its charged blow drags foes in and feeds you their life.', { perk: 'leech' });
legend('verdict', 'Seraph’s Verdict', 'greatsword', 116, 'b0a890 fbf8ee d8a030 fff2b0', 'judgement', 'Six wings and no mercy. Its charged blow calls pillars of light onto every foe near you.');
legend('first_word', 'The First Word', 'greatsword', 150, '1a1238 4a3aa8 b8a8ff fff0a0', 'firstword', 'The word that began every legend, still ringing. Its charged blow does what all the others do.');
legend('reckoning', 'Captain’s Reckoning', 'sword', 20, '3a5a5e 6a9294 e05a6a f0fffa', 'broadside', 'A drowned captain’s cutlass. Its charged blow fires a ghostly broadside.');
legend('cinderkiss', 'Cinderkiss', 'dagger', 40, '1a0c0c 6a302a ff8a30 ffe080', 'cinders', 'Still hot from the first forge. Its charged thrust bursts into embers that seek your foes.', { perk: 'fire' });
legend('zenith', 'Zenith', 'spear', 64, '3a50c0 7a9af8 e8b850 ffffff', 'starlance', 'Three small worlds circle its point. Its charged thrust throws a lance of starlight through everything.');
legend('red_quill', 'The Red Quill', 'dagger', 94, '6a0c18 b01c2c ee4450 ffc0b8', 'erasure', 'What it writes comes true. Its charged thrust writes a foe’s wounds a second time.');
legend('mountainheart', 'Mountainheart', 'hammer', 104, '564e6a 766e62 b070ff ffd0ff', 'crystals', 'A geode with a heartbeat. Its charged blow raises crystals under every foe nearby.', { perk: 'quake' });
legend('moonsorrow', 'Moonsorrow', 'sword', 22, '4a5a8a 8aa0d0 d0e0ff ffffff', 'crescent', 'Folded a hundred times under a full moon. Its charged blow throws two crossed crescents.', { perk: 'frost' });
legend('wolfsong', 'Wolfsong', 'twinblades', 24, '3a3e4a 6e7686 b0bccc ffd040', 'frenzy', 'Six claws and an old howl. Its charged blow sends you into a frenzy: faster and stronger for eight seconds.');
legend('dragontooth', 'Dragontooth Lance', 'spear', 46, '4a0e10 8a2018 d04a28 f4ecd4', 'dragonfire', 'The tooth remembers the fire. Its charged thrust breathes it.', { perk: 'fire' });
add('stormcoil', 'Stormcoil', 'bow', { stack: 1, dmg: 62, pal: '16285a 3a60c8 90c0ff ffffff', glow: 0.8, relic: true, sp: 'chainshot', desc: 'Copper, crystal and bad weather. A full draw leaps from foe to foe.' });
add('heartseeker', 'Heartseeker', 'bow', { stack: 1, dmg: 104, pal: '3a0410 8a0c24 e02a48 ffb0b8', glow: 0.8, relic: true, sp: 'seeker', desc: 'Its arrows know where to go. A full draw bends towards the nearest foe.' });
staff('lost_lantern', 'Lantern of the Lost', 'lanterns', 9, 106, '1a5a6a 3aa8b8 90f0f0 ffffff', { relic: true }); staff('worldbranch', 'Branch of the World Tree', 'bloom', 10, 126, 'b8901c ffd040 fff0a0 ffa8cc', { relic: true });
// charms, two may be worn
const charm = (k, n, desc, fx, pal) => add(k, n, 'charm', { desc, fx, pal, stack: 1, glow: 0.5 });
charm('ring_vigor', 'Ring of the Oak', '+25 health.', { hp: 25 }, '3f7a34 6cb653'); charm('ring_wind', 'Windrunner Band', 'Move 10% faster and take half fall damage.', { speed: 0.1, fall: 0.5 }, '7fb8d8 d6f4ff'); charm('ring_might', 'Band of the Bear', '+12% melee damage.', { dmg: 0.12 }, '8a4a24 d08a4a');
charm('ring_tide', 'Endless Loop', 'Stamina returns 25% faster.', { stam: 0.25 }, '3a8a5a 8fe0a8'); charm('ring_echo', 'Hollow Signet', '+25% echoes from kills.', { echo: 0.25 }, '5a3a9a b08af0'); charm('eye_charm', 'Weaver’s Eye Charm', 'See clearly in the dark.', { sight: 1 }, '6a2f8a d08aff'); charm('ember_ward', 'Ember Ward', 'Fire and lava hurt 60% less.', { fire: 0.6 }, 'a8300c ffa040'); charm('ring_parry', 'Duelist’s Ring', 'Wider parry timing and +30% riposte damage.', { parry: 0.07, crit: 0.3 }, 'b8892a ffe08a');

charm('ring_focus', 'Stargazer Ring', '+40 focus.', { focus: 40 }, '2a4ac8 8ab8ff'); charm('griffon_charm', 'Griffon Feather', 'Jump once more in mid-air.', { air: 1 }, 'c89018 ffe070'); charm('hydra_ring', 'Hydra Ring', 'Slowly regrow health, even in battle.', { regen: 1.6 }, '1a6a3a 7ae08a'); charm('wyrm_scale', 'Wyrmscale Pendant', 'Blocks 7% more damage.', { def: 7 }, '3a5a9a a8d0ff');
charm('sun_signet', 'Sun Signet', '+20% spell damage.', { spell: 0.2 }, 'b8780c ffd850'); charm('eclipse_ring', 'Ring of the Eclipse', '+22% damage, but 40 less health.', { dmg: 0.22, hp: -40 }, '4a1a5a ff6ad0'); charm('bull_ring', 'Ring of the Bull', 'Breaks stances 35% faster.', { poise: 0.35 }, '6a4a2a e0b070'); charm('miner_ring', 'Dwarrow Signet', 'Dig 30% faster.', { dig: 0.3 }, '5a5e68 ffb040');

// ---- recipes: [output, count, inputs, station]
export const RECIPES = [];
const rec = (out, n, inp, at = 'hand', cat = null) => { if (!ITEMS[out]) throw Error('recipe ' + out); for (const k in inp) if (!ITEMS[k] && k !== '#planks' && k !== '#log') throw Error('ingredient ' + k); RECIPES.push({ out, n, inp, at, cat: cat ?? ({ tool: 'Tools', weapon: 'Weapons', bow: 'Weapons', ammo: 'Weapons', armor: 'Armour', food: 'Food', potion: 'Potions', staff: 'Weapons', gadget: 'Tools', charm: 'Charms', quest: 'Summons', use: 'Summons', block: 'Blocks' }[ITEMS[out].kind] ?? 'Materials') }); };
export const WOODS = ['oak', 'silver', 'amber', 'pine', 'mire', 'glim', 'char', 'auric', 'gloom'];
export const GROUPS = { '#planks': WOODS.map((w) => w + '_planks'), '#log': WOODS.map((w) => w + '_log') };
export const GROUP_NAMES = { '#planks': 'Any Planks', '#log': 'Any Log' };
for (const w of WOODS) rec(w + '_planks', 4, { [w + '_log']: 1 });
rec('stick', 4, { '#planks': 2 }); rec('workbench', 1, { '#planks': 4 }, 'hand', 'Stations'); rec('torch', 4, { stick: 1, coal: 1 }); rec('torch', 4, { stick: 1, charcoal: 1 });
rec('wood_pickaxe', 1, { '#planks': 3, stick: 2 }, 'hand'); rec('wood_sword', 1, { '#planks': 2, stick: 1 }, 'hand');
rec('furnace', 1, { cobble: 8 }, 'craft', 'Stations'); rec('anvil', 1, { iron_ingot: 6, rune_shard: 4, cobble: 8 }, 'craft', 'Stations'); rec('chest', 1, { '#planks': 8 }, 'craft', 'Stations');
rec('lantern', 2, { copper_ingot: 1, torch: 1 }, 'craft'); rec('stone_brick', 4, { stone: 4 }, 'craft'); rec('mossy_brick', 4, { stone_brick: 4, fiber: 1 }, 'craft'); rec('cracked_brick', 4, { cobble: 4 }, 'craft'); rec('pillar', 2, { stone_brick: 2 }, 'craft'); rec('stone_slab', 6, { stone_brick: 3 }, 'craft'); rec('wood_slab', 6, { '#planks': 3 }, 'craft'); rec('rune_brick', 4, { stone_brick: 4, rune_shard: 1 }, 'craft'); rec('thatch', 2, { fiber: 4 }, 'craft'); rec('sandstone', 2, { sand: 4 }, 'craft');
rec('arrow', 8, { stick: 2, cobble: 1, feather: 1 }, 'craft'); rec('arrow', 8, { stick: 2, bone: 1, fiber: 1 }, 'craft'); rec('bow', 1, { stick: 4, silk: 3 }, 'craft'); rec('moonbow', 1, { moonsilver_ingot: 4, silk: 6, wisp_dust: 2 }, 'anvil');
const cost = { pickaxe: 3, axe: 3, shovel: 1, sword: 2, greatsword: 5, spear: 2, dagger: 1, hammer: 6, scythe: 4, twinblades: 4 }, wood = { pickaxe: 2, axe: 2, shovel: 2, sword: 1, greatsword: 2, spear: 3, dagger: 1, hammer: 3, scythe: 3, twinblades: 2 };
for (const [k, t] of Object.entries(TIERS)) {
  const at = t.tier >= 4 ? 'anvil' : 'craft';
  for (const c in cost) { const key = `${k}_${c}`; if (!ITEMS[key]) continue; const m = k === 'wood' ? '#planks' : t.mat; const inp = { [m]: cost[c], stick: wood[c] }; if (t.tier >= 5) inp.rune_shard = 2; if (k !== 'wood' || (c !== 'pickaxe' && c !== 'sword')) rec(key, 1, inp, at); }
  if (t.def) for (const [s, n] of [['helm', 4], ['chest', 7], ['legs', 6], ['boots', 3]]) { const inp = { [t.mat]: n }; if (k === 'copper' || k === 'iron') inp.hide = 1; else inp.rune_shard = 2; if (k === 'giantsteel') inp.slag_plate = 1; if (k === 'stormsteel') inp.storm_feather = 2; if (k === 'umbrite') inp.shade_veil = 2; rec(`${k}_${s}`, 1, inp, at); }
}
for (const m of METALS) rec(m + '_ingot', 1, { ['raw_' + m]: 1 }, 'smelt');
rec('charcoal', 1, { '#log': 1 }, 'smelt', 'Materials'); rec('stone', 1, { cobble: 1 }, 'smelt'); rec('glass', 1, { sand: 1 }, 'smelt'); rec('cooked_meat', 1, { raw_meat: 1 }, 'smelt');
rec('bread', 1, { wheat: 3 }, 'craft'); rec('redcap_stew', 1, { redcap: 3, cooked_meat: 1 }, 'craft'); rec('glow_broth', 1, { glowcap: 3, berries: 2 }, 'craft'); rec('ember_roast', 1, { cooked_meat: 2, cinder_gland: 1 }, 'craft');
rec('recall_rune', 1, { rune_shard: 3, bluebell: 1 }, 'craft'); rec('verdant_offering', 1, { sunpetal: 4, glowcap: 4, rune_shard: 5, hide: 3 }, 'craft'); rec('jarl_summons', 1, { barrow_sigil: 3, moonsilver_ingot: 2, bone: 8 }, 'anvil'); rec('frost_horn', 1, { frost_core: 6, moonsilver_ingot: 3, bone: 6 }, 'anvil'); rec('ember_key', 1, { verdant_heart: 1, jarl_crown: 1, frost_heart: 1, runegold_ingot: 3 }, 'anvil'); rec('tyrant_challenge', 1, { cinder_brand: 3, emberite_ingot: 4, ruby: 3 }, 'anvil');
rec('ring_vigor', 1, { copper_ingot: 3, sunstone: 2, berries: 6 }, 'anvil'); rec('ring_wind', 1, { moonsilver_ingot: 2, feather: 8, wisp_dust: 3 }, 'anvil'); rec('ring_might', 1, { iron_ingot: 4, fang: 6, sunstone: 2 }, 'anvil'); rec('ring_parry', 1, { runegold_ingot: 2, ruby: 1 }, 'anvil'); rec('eye_charm', 1, { weaver_eye: 1, moonsilver_ingot: 2 }, 'anvil'); rec('ember_ward', 1, { sunstone: 4, frost_core: 4, runegold_ingot: 1 }, 'anvil');

// ---- 0.2 recipes
rec('cooked_fish', 1, { raw_fish: 1 }, 'smelt'); rec('vial', 3, { glass: 1 }, 'craft'); rec('cauldron', 1, { iron_ingot: 5, coal: 2 }, 'craft', 'Stations'); rec('rod', 1, { stick: 3, silk: 2 }, 'craft'); rec('whistle', 1, { copper_ingot: 2, wheat: 4, hide: 3 }, 'craft'); rec('glider', 1, { griffon_down: 6, stick: 6, silk: 6 }, 'craft'); rec('hook', 1, { stormsteel_ingot: 2, storm_shard: 6, silk: 8 }, 'anvil');
rec('sky_honey', 1, { gold_tuft: 4, bread: 1, berries: 2 }, 'craft'); rec('gloom_stew', 1, { gloom_sprout: 4, cooked_meat: 1 }, 'craft');
for (const [k, inp] of Object.entries({ heal: { berries: 4, mint: 1 }, focus: { bluebell: 3, wisp_dust: 1 }, swift: { feather: 3, mint: 2 }, stone: { slag_plate: 1, mint: 1, bone: 2 }, night: { nightshade: 2, glowcap: 2 }, fire: { fire_lily: 3, frost_core: 1 }, feather: { feather: 4, skybloom: 1 }, wrath: { nightshade: 2, fang: 2, fire_lily: 1 }, luck: { sunpetal: 4, runegold_ingot: 1 } })) rec('potion_' + k, k === 'luck' ? 2 : 1, { vial: k === 'luck' ? 2 : 1, ...inp }, 'brew');
rec('ember_staff', 1, { stick: 4, sunstone: 3, rune_shard: 4 }, 'anvil'); rec('bough_staff', 1, { stick: 4, dewdrop: 1, rune_shard: 4 }, 'anvil'); rec('rime_staff', 1, { moonsilver_ingot: 2, frost_core: 6, stick: 3 }, 'anvil'); rec('soul_staff', 1, { runegold_ingot: 3, wisp_dust: 12, linen: 6 }, 'anvil'); rec('storm_staff', 1, { stormsteel_ingot: 4, storm_shard: 10, aetherglass: 4 }, 'anvil'); rec('void_staff', 1, { umbrite_ingot: 5, watcher_lens: 6, soulglass: 6 }, 'anvil');
rec('dawn_scarab', 1, { jackal_seal: 3, scarab_shell: 6, sunstone: 6 }, 'anvil'); rec('hydra_lure', 1, { raw_meat: 12, nightshade: 6, fang: 8 }, 'craft'); rec('wyrm_horn', 1, { troll_hide: 4, frost_core: 8, runegold_ingot: 4 }, 'anvil'); rec('storm_key', 1, { tyrant_core: 1, sun_disc: 1, wyrm_heart: 1, giantsteel_ingot: 4 }, 'anvil');
rec('griffon_call', 1, { griffon_down: 8, aetherglass: 5, stormsteel_ingot: 2 }, 'anvil'); rec('storm_writ', 1, { valkyr_wing: 3, stormsteel_ingot: 5, storm_shard: 12 }, 'anvil'); rec('umbral_key', 1, { storm_crown: 1, king_plume: 1, hydra_heart: 1, stormsteel_ingot: 6 }, 'anvil'); rec('bone_drum', 1, { grave_marrow: 10, soulglass: 6, umbrite_ingot: 2 }, 'anvil'); rec('eclipse_summons', 1, { reaper_coin: 3, titan_heart: 1, bull_horn: 1, umbrite_ingot: 6 }, 'anvil');
rec('ring_focus', 1, { aetherglass: 4, runegold_ingot: 2 }, 'anvil'); rec('miner_ring', 1, { iron_ingot: 4, ruby: 1, rune_shard: 4 }, 'anvil'); rec('recall_rune', 2, { soulglass: 1, rune_shard: 1 }, 'craft');
// building
export const DYES = { white: 'bone', red: 'redcap', orange: 'amber_tuft', yellow: 'sunpetal', green: 'fern', teal: 'glowcap', blue: 'bluebell', purple: 'nightshade', black: 'coal' };
for (const [c, d] of Object.entries(DYES)) { rec('cloth_' + c, 4, { fiber: 6, [d]: 1 }, 'craft'); if (c !== 'black') { rec('lamp_' + c, 2, { glass: 2, sunstone: 1, [d]: 1 }, 'craft'); rec('glass_' + c, 4, { glass: 4, [d]: 1 }, 'craft'); } }
for (const [k, m] of [['oak', '#planks'], ['stone', 'stone_brick'], ['marble', 'marble_tile'], ['roof', 'roof_tile'], ['crypt', 'stone_brick'], ['auric', 'auric_planks'], ['gloom', 'gloom_planks']]) rec(k + '_stairs', 4, k === 'crypt' ? { [m]: 3, coal: 1 } : { [m]: 3 }, 'craft');
rec('oak_door', 1, { '#planks': 6 }, 'craft'); rec('auric_door', 1, { auric_planks: 6 }, 'craft'); rec('gloom_door', 1, { gloom_planks: 6 }, 'craft'); rec('ladder', 4, { stick: 7 }, 'craft'); rec('bookshelf', 1, { '#planks': 6, hide: 1 }, 'craft'); rec('hay', 1, { wheat: 6 }, 'craft'); rec('barrel', 1, { '#planks': 7, copper_ingot: 1 }, 'craft', 'Stations'); rec('plaster', 6, { sand: 4, clay: 1 }, 'craft'); rec('timber', 4, { plaster: 4, stick: 2 }, 'craft'); rec('roof_tile', 4, { clay: 4 }, 'smelt', 'Blocks');
rec('marble', 1, { skystone: 1 }, 'smelt'); rec('marble_brick', 4, { marble: 4 }, 'craft'); rec('marble_tile', 4, { marble_brick: 4 }, 'craft'); rec('marble_pillar', 2, { marble: 2 }, 'craft'); rec('marble_slab', 6, { marble: 3 }, 'craft'); rec('gilded_marble', 4, { marble: 4, runegold_ingot: 1 }, 'craft'); rec('storm_brick', 4, { skystone: 4, storm_shard: 1 }, 'craft'); rec('storm_tile', 4, { storm_brick: 4 }, 'craft'); rec('storm_glow', 2, { storm_brick: 2, storm_shard: 1 }, 'craft'); rec('void_brick', 4, { voidstone: 4 }, 'craft'); rec('void_tile', 4, { void_brick: 4 }, 'craft'); rec('void_glow', 2, { void_brick: 2, soulglass: 1 }, 'craft'); rec('void_slab', 6, { void_brick: 3 }, 'craft'); rec('sun_brick', 4, { sandstone: 4 }, 'craft'); rec('sun_tile', 4, { sun_brick: 4 }, 'craft'); rec('sun_glow', 2, { sun_brick: 2, sunstone: 1 }, 'craft'); rec('sun_slab', 6, { sun_brick: 3 }, 'craft');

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
  labyrinth: { rolls: 4, t: [['iron_ingot', 2, 6, 5], ['rune_shard', 2, 6, 5], ['raw_moonsilver', 1, 4, 3], ['echo_stone', 1, 3, 5], ['potion_heal', 1, 2, 4], ['potion_night', 1, 1, 2], ['iron_scythe', 1, 1, 0.8], ['iron_twinblades', 1, 1, 0.8], ['dewdrop', 1, 1, 0.5], ['miner_ring', 1, 1, 0.4], ['recall_rune', 1, 2, 2]] },
  labyrinth_end: { rolls: 6, first: 'dewdrop', t: [['moonsilver_ingot', 2, 5, 5], ['echo_stone', 2, 5, 5], ['rune_shard', 4, 9, 4], ['sunstone', 3, 6, 3], ['moonsilver_scythe', 1, 1, 0.8], ['bull_ring', 1, 1, 1], ['potion_wrath', 1, 3, 3]] },
  suntomb: { rolls: 4, t: [['sunstone', 1, 4, 5], ['linen', 2, 5, 4], ['raw_runegold', 1, 3, 3], ['echo_stone', 1, 3, 5], ['scarab_shell', 1, 3, 3], ['potion_fire', 1, 2, 3], ['potion_luck', 1, 1, 2], ['moonsilver_spear', 1, 1, 0.7], ['dewdrop', 1, 1, 0.5], ['ember_staff', 1, 1, 0.5]] },
  suntomb_end: { rolls: 6, first: 'dewdrop', t: [['runegold_ingot', 2, 5, 5], ['sunstone', 4, 8, 4], ['echo_stone', 3, 5, 5], ['sun_signet', 1, 1, 0.8], ['runegold_twinblades', 1, 1, 0.8], ['potion_luck', 1, 3, 3]] },
  roost: { rolls: 6, t: [['runegold_ingot', 3, 7, 5], ['ruby', 1, 3, 3], ['echo_stone', 3, 6, 5], ['sunstone', 3, 6, 4], ['runegold_scythe', 1, 1, 0.8], ['potion_feather', 1, 3, 3], ['dewdrop', 1, 1, 1]] },
  spire: { rolls: 5, t: [['raw_stormsteel', 1, 4, 5], ['aetherglass', 2, 5, 5], ['storm_shard', 3, 8, 4], ['echo_stone', 5, 9, 5], ['potion_focus', 1, 3, 3], ['potion_heal', 1, 3, 4], ['sky_honey', 1, 3, 3], ['giantsteel_scythe', 1, 1, 0.8], ['stormsteel_dagger', 1, 1, 0.5], ['ring_focus', 1, 1, 0.5], ['dewdrop', 1, 1, 0.5]] },
  spire_end: { rolls: 7, first: 'dewdrop', t: [['stormsteel_ingot', 3, 7, 5], ['aetherglass', 4, 8, 4], ['echo_stone', 8, 14, 5], ['stormsteel_twinblades', 1, 1, 0.8], ['griffon_charm', 1, 1, 0.8], ['myth_essence', 1, 2, 2], ['potion_wrath', 2, 4, 3]] },
  ossuary: { rolls: 5, t: [['raw_umbrite', 1, 3, 4], ['soulglass', 2, 5, 5], ['grave_marrow', 2, 5, 4], ['echo_stone', 8, 14, 5], ['potion_heal', 2, 4, 4], ['potion_stone', 1, 3, 3], ['gloom_stew', 1, 3, 3], ['stormsteel_greatsword', 1, 1, 0.8], ['umbrite_dagger', 1, 1, 0.4], ['myth_essence', 1, 2, 2], ['dewdrop', 1, 1, 0.6]] },
  ossuary_end: { rolls: 8, first: 'dewdrop', t: [['umbrite_ingot', 3, 7, 5], ['soulglass', 4, 8, 4], ['echo_stone', 14, 24, 5], ['umbrite_twinblades', 1, 1, 0.8], ['eclipse_ring', 1, 1, 0.8], ['myth_essence', 2, 5, 4], ['potion_wrath', 2, 5, 3]] },
  // reeled in with a rod
  fish: { rolls: 1, t: [['raw_fish', 1, 2, 60], ['moonfish', 1, 1, 12], ['goldcarp', 1, 1, 6], ['stick', 1, 3, 5], ['bone', 1, 2, 4], ['echo_stone', 1, 2, 6], ['rune_shard', 1, 3, 5], ['raw_moonsilver', 1, 2, 2], ['dewdrop', 1, 1, 0.8], ['ring_tide', 1, 1, 0.6]] },
  // trial rings, one table for each realm
  trial0: { rolls: 3, t: [['echo_stone', 1, 3, 5], ['rune_shard', 3, 7, 5], ['moonsilver_ingot', 1, 3, 3], ['potion_heal', 1, 2, 4], ['myth_essence', 1, 1, 0.8]] }, trial1: { rolls: 3, t: [['echo_stone', 4, 8, 5], ['emberite_ingot', 1, 4, 5], ['ruby', 1, 3, 3], ['giantsteel_ingot', 1, 2, 2], ['myth_essence', 1, 2, 1.5]] },
  trial2: { rolls: 3, t: [['echo_stone', 8, 14, 5], ['stormsteel_ingot', 1, 4, 5], ['aetherglass', 2, 6, 3], ['myth_essence', 1, 3, 2]] }, trial3: { rolls: 3, t: [['echo_stone', 14, 24, 5], ['umbrite_ingot', 1, 4, 5], ['soulglass', 2, 6, 3], ['myth_essence', 2, 4, 3]] },
};
// what villagers sell: [item, how many, price in echoes]
export const SHOPS = {
  smith: { name: 'Brenna the Smith', line: 'Metal does not lie. People do. Buy metal.', t: [['iron_ingot', 4, 90], ['coal', 16, 40], ['rune_shard', 3, 160], ['iron_scythe', 1, 320], ['iron_twinblades', 1, 320], ['moonsilver_ingot', 2, 420], ['miner_ring', 1, 1400], ['runegold_ingot', 1, 900]] },
  alchemist: { name: 'Oswin the Alchemist', line: 'Drink it all. The last third is where the magic settles.', t: [['potion_heal', 1, 120], ['potion_focus', 1, 140], ['potion_swift', 1, 160], ['potion_night', 1, 110], ['potion_fire', 1, 200], ['mint', 3, 60], ['nightshade', 3, 90], ['cauldron', 1, 260], ['ember_staff', 1, 1200]] },
  hunter: { name: 'Yrsa the Hunter', line: 'If it has a track, I have a price.', t: [['arrow', 24, 60], ['bow', 1, 160], ['hide', 6, 70], ['feather', 8, 60], ['silk', 6, 90], ['whistle', 1, 380], ['rod', 1, 120], ['troll_hide', 1, 700]] },
  scholar: { name: 'Ansel the Scholar', line: 'Every ruin was somebody’s good idea.', t: [['recall_rune', 2, 140], ['echo_stone', 1, 170], ['wisp_dust', 3, 180], ['bookshelf', 4, 60], ['dewdrop', 1, 3200], ['ring_echo', 1, 2400], ['myth_essence', 1, 5000]] },
  farmer: { name: 'Mildred the Farmer', line: 'Eat something. You look like a draugr.', t: [['bread', 4, 50], ['cooked_meat', 4, 60], ['seeds', 8, 20], ['wheat', 12, 50], ['berries', 10, 30], ['hay', 6, 40], ['redcap_stew', 2, 90], ['glow_broth', 2, 110]] },
  mason: { name: 'Tobin the Mason', line: 'Straight walls, warm hearth, thick door. In that order.', t: [['stone_brick', 32, 40], ['timber', 24, 50], ['roof_tile', 32, 60], ['roof_stairs', 32, 60], ['oak_door', 2, 30], ['lantern', 6, 50], ['lamp_yellow', 6, 90], ['glass', 16, 40], ['sandstone', 32, 40], ['cloth_red', 16, 50]] },
};
export const itemOfBlock = (id) => BLOCKS[id].key;

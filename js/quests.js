// The saga: a guided line from the first tree to the Tyrant. Each step can be checked, tracked on the compass, and opened in the guide.
const has = (G, ...k) => k.some((q) => G.log.got[q]);
const boss = (G, k) => !!G.log.bosses[k];
export const QUESTS = [
  { id: 'wood', ch: 'Chapter 1: The Verdant Realm', t: 'Gather wood', d: 'Look at a tree trunk and hold Attack until the log breaks. Collect 5 logs.', page: 'start', ok: (G) => (G.log.stat.logs ?? 0) >= 5 },
  { id: 'pick', t: 'Craft a workbench and a wooden pickaxe', d: 'Open your bag, tap Craft, turn logs into planks and planks into sticks. Then craft both.', page: 'start', ok: (G) => has(G, 'workbench') && has(G, 'wood_pickaxe') },
  { id: 'stone', t: 'Make stone tools', d: 'Dig stone with the wooden pickaxe. Place your workbench, stand near it and craft a stone pickaxe and a stone weapon.', page: 'tools', ok: (G) => has(G, 'stone_pickaxe') && has(G, 'stone_sword', 'stone_greatsword', 'stone_spear', 'stone_dagger', 'stone_hammer') },
  { id: 'rest', t: 'Rest at a waystone', d: 'Follow the yellow marker on your compass to a glowing waystone and touch it. It heals you, refills your flask and becomes your respawn point.', page: 'waystones', track: 'waystone', ok: (G) => G.log.stat.rests > 0 },
  { id: 'copper', t: 'Forge copper', d: 'Mine copper and coal, craft a furnace from 8 cobblestone, then smelt copper ingots. Craft a copper weapon.', page: 'ores', ok: (G) => has(G, 'copper_sword', 'copper_greatsword', 'copper_spear', 'copper_dagger', 'copper_hammer') },
  { id: 'camp', t: 'Clear a Gnarl camp', d: 'Find a camp of thatched tents and break its soul brazier by defeating every Gnarl it calls.', page: 'dungeons', track: 'camp', ok: (G) => (G.log.stat.spawners ?? 0) >= 1 },
  { id: 'iron', t: 'Wear iron', d: 'Iron lies below ground, best under height 50. Craft an iron pickaxe and an iron cuirass.', page: 'ores', ok: (G) => has(G, 'iron_pickaxe') && has(G, 'iron_chest') },
  { id: 'level', t: 'Grow stronger', d: 'Spend echoes at a waystone to raise a stat 5 times.', page: 'levels', track: 'waystone', ok: (G) => G.player.level >= 6 },
  { id: 'eldhorn', t: 'Defeat Eldhorn, the Rootbound King', d: 'Craft a Verdant Offering, carry it to a Heartgrove and place it on the altar.', page: 'eldhorn', track: 'grove', ok: (G) => boss(G, 'eldhorn') },
  { id: 'anvil', t: 'Build a Runed Anvil', d: 'Rune shards come from purple crystals in caves. The anvil upgrades weapons and forges the strongest metals.', page: 'upgrades', ok: (G) => has(G, 'anvil') },
  { id: 'barrow', t: 'Conquer a Barrow Crypt', d: 'Descend a crypt and defeat the Barrow Warden in its last hall.', page: 'dungeons', track: 'barrow', ok: (G) => (G.log.kills.warden ?? 0) >= 1 },
  { id: 'moon', t: 'Forge moonsilver', d: 'Moonsilver glows pale blue below height 34. You need an iron pickaxe to mine it.', page: 'ores', ok: (G) => has(G, 'moonsilver_pickaxe') },
  { id: 'matriarch', t: 'Slay the Weaver Matriarch', d: 'Follow a webbed tunnel down into a Weaver’s Hollow.', page: 'matriarch', track: 'weaver', ok: (G) => boss(G, 'matriarch') },
  { id: 'hrodvar', t: 'Bury Jarl Hrodvar', d: 'Collect 3 Barrow Sigils from wardens, forge a Jarl’s Summons, and place it on a crypt altar.', page: 'hrodvar', track: 'barrow', ok: (G) => boss(G, 'hrodvar') },
  { id: 'rimegrim', t: 'Break Rimegrim', d: 'Forge a Frostbound Horn from frostcores and carry it to a ring of ice in the cold lands.', page: 'rimegrim', track: 'frostring', ok: (G) => boss(G, 'rimegrim') },
  { id: 'gold', t: 'Forge a runegold pickaxe', d: 'Runegold hides below height 20 and needs a moonsilver pickaxe. You need it for the Ember Key and everything beyond.', page: 'ores', ok: (G) => has(G, 'runegold_pickaxe') },
  { id: 'gate', t: 'Open the Realm Gate', d: 'Forge the Ember Key from three boss hearts, then use it on an Ancient Realm Gate.', page: 'gate', track: 'gate', ok: (G) => G.log.stat.gate > 0 },
  { id: 'emberite', ch: 'Chapter 2: Emberdeep', t: 'Forge emberite', d: 'Emberdeep burns. Mine emberite with a runegold pickaxe and arm yourself before you raid a bastion.', page: 'ores', ok: (G) => has(G, 'emberite_pickaxe') },
  { id: 'bastion', t: 'Fell three Castellans', d: 'Raid Cinder Bastions. Each Castellan carries a Cinder Brand.', page: 'dungeons', track: 'bastion', ok: (G) => (G.log.kills.castellan ?? 0) >= 3 },
  { id: 'surtrak', t: 'Dethrone Surtrak, Tyrant of the Forge', d: 'Forge the Tyrant’s Challenge and place it on a bastion altar. Bring your best.', page: 'surtrak', track: 'bastion', ok: (G) => boss(G, 'surtrak') },
  { id: 'giant', t: 'Forge giantsteel', d: 'The last metal of this chapter lies at the bottom of Emberdeep, under height 26.', page: 'ores', ok: (G) => has(G, 'giantsteel_sword', 'giantsteel_greatsword', 'giantsteel_spear', 'giantsteel_dagger', 'giantsteel_hammer') },
];

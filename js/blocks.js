// Every block in the game. Shared by the page and the workers.
// IDs are the order in this list. Saved worlds store IDs, so only ever ADD to the end.
export const H = 192, SEA = 62, CS = 16;
export const BLOCKS = [];
export const B = {};         // key -> id
export const TEX = [];       // texture names, index = array layer
const texIx = new Map();
const tex = (n) => { if (!texIx.has(n)) { texIx.set(n, TEX.length); TEX.push(n); } return texIx.get(n); };
export const texLayer = (n) => texIx.get(n) ?? 0;

// opts: t texture (string | [top,bottom,side]), hard seconds by hand, tool, tier needed, drop key or [key,min,max], light [r,g,b] 0-15
function def(key, name, o = {}) {
  const id = BLOCKS.length;
  let t = o.t ?? key;
  if (!Array.isArray(t)) t = [t, t, t];
  const b = {
    id, key, name, layers: key === 'air' ? [0, 0, 0] : t.map(tex), texNames: t,
    shape: o.shape ?? 'cube', solid: o.solid ?? true, cutout: !!o.cutout, light: o.light ?? null,
    hard: o.hard ?? 1, tool: o.tool ?? null, tier: o.tier ?? 0, drop: o.drop === undefined ? key : o.drop,
    wave: o.wave ?? 0, liquid: !!o.liquid, use: o.use ?? null, xp: o.xp ?? 0, snd: o.snd ?? 'stone', rot: !!o.rot,
    box: o.box ?? null, hidden: !!o.hidden, cat: o.cat ?? 'block', item: null, repl: !!o.repl, glow: !!o.glow, extra: o.extra ?? null, boxes: o.boxes ?? null, climb: !!o.climb, ward: o.ward ?? null, tough: o.tough ?? 1, lean: o.lean ?? -1,
  };
  b.opaque = o.opaque ?? (b.solid && b.shape === 'cube' && !b.cutout);
  BLOCKS.push(b); B[key] = id;
  return id;
}
const plant = (key, name, o = {}) => def(key, name, { shape: 'cross', solid: false, cutout: true, hard: 0.05, snd: 'grass', wave: 1, repl: true, ...o });
const ore = (key, name, tier, o = {}) => def(key, name, { hard: 3 + tier * 0.6, tool: 'pickaxe', tier, xp: 2 + tier, ...o });

def('air', 'Air', { solid: false, opaque: false, shape: 'none', hidden: true, repl: true });
// --- terrain
def('grass', 'Grass Block', { t: ['grass_top', 'dirt', 'grass_side'], hard: 0.7, tool: 'shovel', drop: 'dirt', snd: 'grass', rot: true });
def('dirt', 'Dirt', { hard: 0.6, tool: 'shovel', snd: 'grass', rot: true });
def('stone', 'Stone', { hard: 1.6, tool: 'pickaxe', tier: 1, drop: 'cobble', rot: true });
def('cobble', 'Cobblestone', { hard: 1.8, tool: 'pickaxe', tier: 1 });
def('deepstone', 'Deepstone', { hard: 2.6, tool: 'pickaxe', tier: 1, rot: true });
def('bedrock', 'Worldroot', { hard: Infinity, drop: null });
def('sand', 'Sand', { hard: 0.5, tool: 'shovel', snd: 'sand', rot: true });
def('sandstone', 'Sandstone', { t: ['sandstone_top', 'sandstone_top', 'sandstone'], hard: 1.2, tool: 'pickaxe', tier: 1 });
def('gravel', 'Gravel', { hard: 0.6, tool: 'shovel', snd: 'sand', rot: true });
def('clay', 'Clay', { hard: 0.6, tool: 'shovel', snd: 'sand', rot: true });
def('snow', 'Snow Block', { hard: 0.4, tool: 'shovel', snd: 'sand' });
def('snow_grass', 'Frosted Grass', { t: ['snow', 'dirt', 'snow_side'], hard: 0.7, tool: 'shovel', drop: 'dirt', snd: 'sand' });
def('ice', 'Ice', { hard: 0.8, tool: 'pickaxe', snd: 'glass' });
def('amber_grass', 'Amber Grass', { t: ['amber_grass_top', 'dirt', 'amber_grass_side'], hard: 0.7, tool: 'shovel', drop: 'dirt', snd: 'grass', rot: true });
def('mire_grass', 'Mire Grass', { t: ['mire_grass_top', 'mud', 'mire_grass_side'], hard: 0.7, tool: 'shovel', drop: 'mud', snd: 'grass', rot: true });
def('mud', 'Mud', { hard: 0.6, tool: 'shovel', snd: 'sand', rot: true });
def('glim_grass', 'Glimmer Moss', { t: ['glim_top', 'dirt', 'glim_side'], hard: 0.7, tool: 'shovel', drop: 'dirt', snd: 'grass', rot: true, light: [0, 2, 3] });
def('water', 'Water', { shape: 'liquid', solid: false, opaque: false, liquid: true, hard: Infinity, drop: null, hidden: true, repl: true });
def('lava', 'Lava', { shape: 'liquid', solid: false, opaque: false, liquid: true, hard: Infinity, drop: null, hidden: true, light: [15, 7, 2], repl: true, glow: true });
// --- wood
for (const [k, n] of [['oak', 'Oak'], ['silver', 'Silverbark'], ['amber', 'Amberwood'], ['pine', 'Frostpine'], ['mire', 'Mirewood'], ['glim', 'Glimmerwood']]) {
  def(k + '_log', n + ' Log', { t: [k + '_log_top', k + '_log_top', k + '_log'], hard: 1.8, tool: 'axe', snd: 'wood' });
  def(k + '_planks', n + ' Planks', { hard: 1.6, tool: 'axe', snd: 'wood' });
  def(k + '_leaves', n + ' Leaves', { hard: 0.25, tool: null, cutout: true, snd: 'grass', wave: 2, drop: null, light: k === 'glim' ? [1, 5, 7] : null });
}
// --- ores
ore('coal_ore', 'Coal Ore', 1, { drop: ['coal', 1, 2] });
ore('copper_ore', 'Copper Ore', 1, { drop: ['raw_copper', 1, 2] });
ore('iron_ore', 'Iron Ore', 2, { drop: ['raw_iron', 1, 1] });
ore('moonsilver_ore', 'Moonsilver Ore', 3, { drop: ['raw_moonsilver', 1, 1], light: [2, 3, 5] });
ore('sunstone_ore', 'Sunstone Ore', 3, { drop: ['sunstone', 1, 2], light: [6, 4, 1] });
ore('frost_ore', 'Frostcore Ore', 3, { drop: ['frost_core', 1, 2], light: [1, 4, 7] });
ore('runegold_ore', 'Runegold Ore', 4, { drop: ['raw_runegold', 1, 1], light: [5, 4, 1] });
// --- plants
plant('tall_grass', 'Tall Grass', { drop: ['fiber', 0, 1] });
plant('fern', 'Fern', { drop: ['fiber', 0, 1] });
plant('amber_tuft', 'Amber Tuft', { drop: ['fiber', 0, 1] });
plant('bluebell', 'Bluebell');
plant('sunpetal', 'Sunpetal');
plant('redcap', 'Redcap Mushroom', { wave: 0 });
plant('glowcap', 'Glowcap', { wave: 0, light: [2, 9, 10] });
plant('reeds', 'Reeds', { drop: ['fiber', 1, 2] });
plant('deadbush', 'Dry Shrub', { drop: ['stick', 0, 2], wave: 0 });
plant('frostbloom', 'Frostbloom', { light: [2, 4, 7] });
plant('berry_bush', 'Berry Bush', { drop: ['berries', 1, 3] });
plant('crystal', 'Rune Crystal', { wave: 0, hard: 0.8, tool: 'pickaxe', drop: ['rune_shard', 1, 2], light: [8, 3, 12], snd: 'glass', repl: false });
def('cactus', 'Cactus', { t: ['cactus_top', 'cactus_top', 'cactus'], hard: 0.5, snd: 'grass', shape: 'box', box: [1, 0, 1, 15, 16, 15] });
// --- building
def('stone_brick', 'Stone Bricks', { hard: 2, tool: 'pickaxe', tier: 1 });
def('mossy_brick', 'Mossy Bricks', { hard: 2, tool: 'pickaxe', tier: 1 });
def('cracked_brick', 'Cracked Bricks', { hard: 2, tool: 'pickaxe', tier: 1 });
def('rune_brick', 'Rune Bricks', { hard: 3, tool: 'pickaxe', tier: 2, light: [2, 5, 8] });
def('crypt_brick', 'Barrow Bricks', { hard: 4, tool: 'pickaxe', tier: 3 });
def('crypt_tile', 'Barrow Tiles', { hard: 4, tool: 'pickaxe', tier: 3 });
def('pillar', 'Carved Pillar', { t: ['pillar_top', 'pillar_top', 'pillar'], hard: 2.5, tool: 'pickaxe', tier: 1 });
def('glass', 'Glass', { cutout: true, hard: 0.4, snd: 'glass' });
def('lantern', 'Lantern', { shape: 'box', box: [5, 0, 5, 11, 9, 11], hard: 0.4, light: [15, 11, 6], snd: 'glass', glow: true });
def('torch', 'Torch', { shape: 'box', box: [7, 0, 7, 9, 10, 9], solid: false, hard: 0.05, light: [14, 9, 4], snd: 'wood', glow: true });
def('stone_slab', 'Stone Slab', { t: 'stone_brick', shape: 'box', box: [0, 0, 0, 16, 8, 16], hard: 1.8, tool: 'pickaxe', tier: 1 });
def('wood_slab', 'Wooden Slab', { t: 'oak_planks', shape: 'box', box: [0, 0, 0, 16, 8, 16], hard: 1.4, tool: 'axe', snd: 'wood' });
def('crypt_slab', 'Barrow Slab', { t: 'crypt_tile', shape: 'box', box: [0, 0, 0, 16, 8, 16], hard: 3, tool: 'pickaxe', tier: 2 });
def('thatch', 'Thatch', { hard: 0.6, snd: 'grass' });
def('web', 'Cobweb', { shape: 'cross', solid: false, cutout: true, hard: 0.6, drop: ['silk', 1, 2], snd: 'grass', cat: 'block' });
def('bone_block', 'Bone Pile', { hard: 1.2, tool: 'pickaxe', drop: ['bone', 2, 4], hidden: true });
// --- stations
def('workbench', 'Workbench', { t: ['workbench_top', 'oak_planks', 'workbench'], hard: 1.6, tool: 'axe', use: 'craft', snd: 'wood' });
def('furnace', 'Furnace', { t: ['furnace_top', 'furnace_top', 'furnace'], hard: 2, tool: 'pickaxe', tier: 1, use: 'smelt', light: [6, 3, 1] });
def('anvil', 'Runed Anvil', { t: ['anvil_top', 'anvil_top', 'anvil'], shape: 'box', box: [2, 0, 3, 14, 13, 13], hard: 2.5, tool: 'pickaxe', tier: 1, use: 'anvil' });
def('chest', 'Chest', { t: ['chest_top', 'chest_top', 'chest'], shape: 'box', box: [1, 0, 1, 15, 14, 15], hard: 1.6, tool: 'axe', use: 'chest', snd: 'wood' });
def('loot_chest', 'Ancient Chest', { t: ['loot_chest_top', 'loot_chest_top', 'loot_chest'], shape: 'box', box: [1, 0, 1, 15, 14, 15], hard: Infinity, drop: null, use: 'loot', hidden: true, light: [5, 4, 2] });
def('waystone', 'Waystone', { t: ['waystone_top', 'waystone_top', 'waystone'], shape: 'box', box: [4, 0, 4, 12, 16, 12], hard: Infinity, drop: null, use: 'waystone', light: [6, 12, 15], hidden: true, glow: true });
def('altar', 'Summoning Altar', { t: ['altar_top', 'altar', 'altar'], shape: 'box', box: [1, 0, 1, 15, 14, 15], hard: Infinity, drop: null, use: 'altar', light: [10, 4, 12], hidden: true });
def('gate_frame', 'Gate Runestone', { hard: Infinity, drop: null, hidden: true, light: [8, 3, 12] });
def('gate', 'Realm Gate', { shape: 'cube', solid: false, opaque: false, cutout: true, hard: Infinity, drop: null, hidden: true, use: 'gate', light: [12, 5, 15], glow: true });
def('spawner', 'Soul Brazier', { t: ['spawner_top', 'spawner', 'spawner'], shape: 'box', box: [2, 0, 2, 14, 12, 14], hard: 6, tool: 'pickaxe', tier: 1, drop: ['rune_shard', 2, 4], light: [3, 10, 12], hidden: true, xp: 40, glow: true });
// --- Emberdeep
def('ash', 'Ash', { hard: 0.5, tool: 'shovel', snd: 'sand', rot: true });
def('basalt', 'Basalt', { t: ['basalt_top', 'basalt_top', 'basalt'], hard: 2.2, tool: 'pickaxe', tier: 1 });
def('emberrock', 'Emberrock', { hard: 1.8, tool: 'pickaxe', tier: 1, rot: true });
def('magma', 'Magma Rock', { hard: 2, tool: 'pickaxe', tier: 1, light: [9, 4, 1], rot: true });
def('ember_grass', 'Cinder Moss', { t: ['ember_top', 'emberrock', 'ember_side'], hard: 0.8, tool: 'pickaxe', drop: 'emberrock', snd: 'grass', rot: true, light: [3, 1, 0] });
def('char_log', 'Charwood Log', { t: ['char_log_top', 'char_log_top', 'char_log'], hard: 2, tool: 'axe', snd: 'wood', light: [4, 2, 0] });
def('char_planks', 'Charwood Planks', { hard: 1.8, tool: 'axe', snd: 'wood' });
def('ember_leaves', 'Ember Leaves', { hard: 0.25, cutout: true, snd: 'grass', wave: 2, drop: null, light: [9, 4, 1] });
plant('ember_shoot', 'Ember Shoot', { light: [8, 4, 1] });
plant('ashweed', 'Ashweed', { drop: ['fiber', 0, 1] });
ore('emberite_ore', 'Emberite Ore', 5, { drop: ['raw_emberite', 1, 1], light: [9, 3, 1] });
ore('ruby_ore', 'Dragonblood Ruby Ore', 4, { drop: ['ruby', 1, 2], light: [6, 1, 1] });
ore('giantsteel_ore', 'Giantsteel Ore', 6, { drop: ['raw_giantsteel', 1, 1], light: [3, 2, 6] });
def('forge_brick', 'Forge Bricks', { hard: 5, tool: 'pickaxe', tier: 4 });
def('forge_tile', 'Forge Tiles', { hard: 5, tool: 'pickaxe', tier: 4 });
def('forge_glow', 'Molten Rune Bricks', { hard: 5, tool: 'pickaxe', tier: 4, light: [13, 6, 2] });
def('forge_slab', 'Forge Slab', { t: 'forge_tile', shape: 'box', box: [0, 0, 0, 16, 8, 16], hard: 4, tool: 'pickaxe', tier: 4 });
def('banner', 'War Banner', { shape: 'cross', solid: false, cutout: true, hard: 0.3, drop: null, wave: 1, snd: 'wood', hidden: true });
def('farm_soil', 'Tilled Soil', { t: ['farm_top', 'dirt', 'dirt'], shape: 'box', box: [0, 0, 0, 16, 15, 16], hard: 0.6, tool: 'shovel', drop: 'dirt', snd: 'grass', hidden: true });
plant('wheat0', 'Young Wheat', { drop: 'seeds', hidden: true, repl: false });
plant('wheat1', 'Growing Wheat', { drop: 'seeds', hidden: true, repl: false });
plant('wheat2', 'Ripe Wheat', { drop: ['wheat', 1, 3], extra: ['seeds', 1, 2], hidden: true, repl: false });

// ======== 0.2: Shattered Skies. New blocks are only ever added below this line, never above it.
const wood = (k, n) => {
  def(k + '_log', n + ' Log', { t: [k + '_log_top', k + '_log_top', k + '_log'], hard: 1.9, tool: 'axe', snd: 'wood', light: k === 'gloom' ? [1, 2, 4] : null });
  def(k + '_planks', n + ' Planks', { hard: 1.7, tool: 'axe', snd: 'wood' });
  def(k + '_leaves', n + ' Leaves', { hard: 0.25, cutout: true, snd: 'grass', wave: 2, drop: null, light: k === 'gloom' ? [2, 7, 9] : k === 'dream' ? [5, 2, 5] : [3, 2, 0] });
};
// --- Skyreach
def('sky_grass', 'Skyreach Turf', { t: ['sky_top', 'sky_soil', 'sky_side'], hard: 0.7, tool: 'shovel', drop: 'sky_soil', snd: 'grass', rot: true });
def('sky_soil', 'Pale Soil', { hard: 0.6, tool: 'shovel', snd: 'grass', rot: true });
def('skystone', 'Skystone', { hard: 2.8, tool: 'pickaxe', tier: 1, rot: true });
def('cloud', 'Cloud', { hard: 0.3, snd: 'grass' });
wood('auric', 'Auric');
plant('skybloom', 'Skybloom', { light: [2, 4, 8] }); plant('gold_tuft', 'Gilded Tuft', { drop: ['fiber', 1, 2] });
plant('sky_crystal', 'Storm Crystal', { wave: 0, hard: 0.9, tool: 'pickaxe', drop: ['storm_shard', 1, 2], light: [4, 9, 14], snd: 'glass', repl: false });
ore('aether_ore', 'Aetherglass Ore', 6, { drop: ['aetherglass', 1, 2], light: [3, 8, 11] });
ore('stormsteel_ore', 'Stormsteel Ore', 7, { drop: ['raw_stormsteel', 1, 1], light: [4, 7, 12] });
for (const [k, n, h, t] of [['marble', 'Marble', 2.4, 1], ['marble_brick', 'Marble Bricks', 2.6, 1], ['marble_tile', 'Marble Tiles', 2.6, 1]]) def(k, n, { hard: h, tool: 'pickaxe', tier: t, rot: k === 'marble' });
def('marble_pillar', 'Marble Pillar', { t: ['marble_pillar_top', 'marble_pillar_top', 'marble_pillar'], hard: 2.6, tool: 'pickaxe', tier: 1 });
def('gilded_marble', 'Gilded Marble', { hard: 3, tool: 'pickaxe', tier: 2, light: [5, 4, 2] });
def('marble_slab', 'Marble Slab', { t: 'marble_tile', shape: 'box', box: [0, 0, 0, 16, 8, 16], hard: 2.2, tool: 'pickaxe', tier: 1 });
def('storm_brick', 'Stormspire Bricks', { hard: 6, tool: 'pickaxe', tier: 6 }); def('storm_tile', 'Stormspire Tiles', { hard: 6, tool: 'pickaxe', tier: 6 });
def('storm_glow', 'Thunder Rune Bricks', { hard: 6, tool: 'pickaxe', tier: 6, light: [4, 9, 14] });
// --- The Hollow
def('pale_dust', 'Bone Dust', { hard: 0.5, tool: 'shovel', snd: 'sand', rot: true });
def('gloom_moss', 'Gloom Moss', { t: ['gloom_top', 'voidstone', 'gloom_side'], hard: 0.9, tool: 'pickaxe', drop: 'voidstone', snd: 'grass', rot: true, light: [0, 2, 3] });
def('voidstone', 'Voidstone', { hard: 3.2, tool: 'pickaxe', tier: 1, rot: true });
def('old_bone', 'Titan Bone', { t: ['old_bone_top', 'old_bone_top', 'old_bone'], hard: 2.4, tool: 'pickaxe', tier: 1 });
wood('gloom', 'Gloomcap');
plant('gloom_sprout', 'Gloom Sprout', { light: [2, 6, 8] }); plant('watcher', 'Watcher Bloom', { wave: 0, light: [9, 2, 5] }); plant('dead_reed', 'Dead Reed', { drop: ['fiber', 0, 2] });
ore('soulglass_ore', 'Soulglass Ore', 7, { drop: ['soulglass', 1, 2], light: [2, 10, 8] });
ore('umbrite_ore', 'Umbrite Ore', 8, { drop: ['raw_umbrite', 1, 1], light: [9, 2, 10] });
def('void_brick', 'Hollow Bricks', { hard: 7, tool: 'pickaxe', tier: 7 }); def('void_tile', 'Hollow Tiles', { hard: 7, tool: 'pickaxe', tier: 7 });
def('void_glow', 'Eclipse Rune Bricks', { hard: 7, tool: 'pickaxe', tier: 7, light: [11, 3, 9] });
def('void_slab', 'Hollow Slab', { t: 'void_tile', shape: 'box', box: [0, 0, 0, 16, 8, 16], hard: 6, tool: 'pickaxe', tier: 7 });
// --- the older realms
ore('myth_ore', 'Mythcore Ore', 5, { drop: ['myth_essence', 1, 1], light: [12, 9, 13], xp: 60 });
def('sun_brick', 'Sun Tomb Bricks', { hard: 4, tool: 'pickaxe', tier: 3 }); def('sun_tile', 'Sun Tomb Tiles', { hard: 4, tool: 'pickaxe', tier: 3 });
def('sun_glow', 'Sun Glyph Bricks', { hard: 4, tool: 'pickaxe', tier: 3, light: [14, 10, 3] });
def('sun_slab', 'Sun Tomb Slab', { t: 'sun_tile', shape: 'box', box: [0, 0, 0, 16, 8, 16], hard: 3, tool: 'pickaxe', tier: 2 });
def('maze_brick', 'Labyrinth Stone', { hard: Infinity, drop: null }); def('maze_tile', 'Labyrinth Floor', { hard: Infinity, drop: null });
def('sky_frame', 'Storm Gate Runestone', { hard: Infinity, drop: null, hidden: true, light: [3, 8, 14] }); def('gate_sky', 'Storm Gate', { solid: false, opaque: false, cutout: true, hard: Infinity, drop: null, hidden: true, use: 'gate', light: [5, 10, 15], glow: true });
def('void_frame', 'Umbral Gate Runestone', { hard: Infinity, drop: null, hidden: true, light: [12, 3, 8] }); def('gate_void', 'Umbral Gate', { solid: false, opaque: false, cutout: true, hard: Infinity, drop: null, hidden: true, use: 'gate', light: [14, 4, 10], glow: true });
// --- stations and village things
def('cauldron', 'Cauldron', { t: ['cauldron_top', 'cauldron', 'cauldron'], shape: 'box', box: [2, 0, 2, 14, 12, 14], hard: 2, tool: 'pickaxe', tier: 1, use: 'brew', light: [3, 9, 4] });
def('board', 'Bounty Board', { t: ['oak_planks', 'oak_planks', 'board'], shape: 'box', box: [0, 0, 6, 16, 16, 10], hard: Infinity, drop: null, use: 'board', snd: 'wood' });
def('bookshelf', 'Bookshelf', { t: ['oak_planks', 'oak_planks', 'bookshelf'], hard: 1.5, tool: 'axe', snd: 'wood' });
def('hay', 'Hay Bale', { t: ['hay_top', 'hay_top', 'hay'], hard: 0.5, snd: 'grass' });
def('barrel', 'Barrel', { t: ['barrel_top', 'barrel_top', 'barrel'], shape: 'box', box: [1, 0, 1, 15, 16, 15], hard: 1.5, tool: 'axe', use: 'chest', snd: 'wood' });
def('plaster', 'Plaster', { hard: 1.2, tool: 'pickaxe' }); def('timber', 'Timbered Plaster', { hard: 1.4, tool: 'axe', snd: 'wood' }); def('roof_tile', 'Clay Roof Tiles', { hard: 1.6, tool: 'pickaxe' });
export const COLOURS = [['white', 'White', 'e8e6de'], ['red', 'Red', 'b03030'], ['orange', 'Orange', 'dd7a28'], ['yellow', 'Yellow', 'e2bf3c'], ['green', 'Green', '4f8f3c'], ['teal', 'Teal', '2f9a92'], ['blue', 'Blue', '3a5fc0'], ['purple', 'Purple', '7d44b8'], ['black', 'Black', '2c2c34']];
for (const [k, n] of COLOURS) def('cloth_' + k, n + ' Cloth', { hard: 0.5, snd: 'grass' });
for (const [k, n, c] of COLOURS) if (k !== 'black') { const v = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)), m = Math.max(...v); def('lamp_' + k, n + ' Rune Lamp', { hard: 0.6, tool: 'pickaxe', snd: 'glass', light: v.map((q) => Math.max(1, Math.round((q / m) ** 1.5 * 15))), glow: true }); def('glass_' + k, n + ' Glass', { cutout: true, hard: 0.4, snd: 'glass' }); }
// --- shapes that turn: the plain key faces north, _1 east, _2 south, _3 west. They all drop and count as the plain one.
export const TURN = {};
const turned = (key, name, f, o = {}) => { const ids = [0, 1, 2, 3].map((d) => { const x = f(d); return def(d ? key + '_' + d : key, name, { ...o, ...x, shape: 'box', drop: o.drop ?? key, hidden: d > 0 }); }); for (const i of ids) TURN[i] = ids; };
const HALF = [[0, 8, 0, 16, 16, 8], [8, 8, 0, 16, 16, 16], [0, 8, 8, 16, 16, 16], [0, 8, 0, 8, 16, 16]];
for (const [k, n, t, m, h] of [['oak', 'Oak', 'oak_planks', 'axe', 1.5], ['stone', 'Stone', 'stone_brick', 'pickaxe', 1.9], ['marble', 'Marble', 'marble_tile', 'pickaxe', 2.2], ['roof', 'Roof', 'roof_tile', 'pickaxe', 1.6], ['crypt', 'Barrow', 'crypt_tile', 'pickaxe', 3], ['auric', 'Auric', 'auric_planks', 'axe', 1.5], ['gloom', 'Gloomcap', 'gloom_planks', 'axe', 1.5]]) turned(k + '_stairs', n + ' Stairs', (d) => ({ boxes: [[0, 0, 0, 16, 8, 16], HALF[d]], box: [0, 0, 0, 16, 16, 16] }), { t, hard: h, tool: m, tier: m === 'axe' ? 0 : 1, snd: m === 'axe' ? 'wood' : 'stone' });
turned('ladder', 'Ladder', (d) => ({ box: [[0, 0, 0, 16, 16, 1], [15, 0, 0, 16, 16, 16], [0, 0, 15, 16, 16, 16], [0, 0, 0, 1, 16, 16]][d] }), { t: 'ladder', solid: false, cutout: true, hard: 0.4, tool: 'axe', snd: 'wood', climb: true });
// doors: lower and upper half, along x or z, closed or open
export const DOORS = {};
for (const [k, n] of [['oak', 'Oak'], ['auric', 'Auric'], ['gloom', 'Gloomcap']]) for (const ax of [0, 1]) for (const op of [0, 1]) for (const up of [0, 1]) { const first = !ax && !op && !up, key = `${k}_door` + (first ? '' : `_${ax}${op}${up}`), along = ax ^ op; const id = def(key, n + ' Door', { t: `${k}_door_${up ? 'u' : 'l'}`, shape: 'box', box: along ? [0, 0, 0, 3, 16, 16] : [0, 0, 0, 16, 16, 3], hard: 1.4, tool: 'axe', snd: 'wood', drop: up ? null : k + '_door', hidden: !first, use: 'door', cutout: true }); DOORS[id] = { k, ax, op, up }; }
export const doorId = (k, ax, op, up) => B[`${k}_door` + (!ax && !op && !up ? '' : `_${ax}${op}${up}`)];
plant('fire_lily', 'Fire Lily', { light: [6, 3, 1] }); plant('mint', 'Kingsmint'); plant('nightshade', 'Nightshade');

def('trial_stone', 'Trial Stone', { t: ['trial_top', 'maze_tile', 'trial_side'], hard: Infinity, drop: null, use: 'trial', light: [12, 8, 3] });

// ======== 1.0: the First Myth
// --- The Unwritten
def('blankstone', 'Blankstone', { hard: 3.6, tool: 'pickaxe', tier: 1, rot: true });
def('gilt_grass', 'Gilded Turf', { t: ['gilt_top', 'gilt_soil', 'gilt_side'], hard: 0.7, tool: 'shovel', drop: 'gilt_soil', snd: 'grass', rot: true });
def('gilt_soil', 'Rich Soil', { hard: 0.6, tool: 'shovel', snd: 'grass', rot: true });
def('ink_sand', 'Inkglass Sand', { hard: 0.5, tool: 'shovel', snd: 'sand', rot: true });
def('ink_stone', 'Inkstone', { hard: 3.8, tool: 'pickaxe', tier: 1, rot: true });
def('star_grass', 'Starfall Turf', { t: ['star_top', 'blankstone', 'star_side'], hard: 0.8, tool: 'shovel', drop: 'blankstone', snd: 'grass', rot: true, light: [2, 1, 4] });
def('dream_grass', 'Dreaming Turf', { t: ['dream_top', 'gilt_soil', 'dream_side'], hard: 0.7, tool: 'shovel', drop: 'gilt_soil', snd: 'grass', rot: true, light: [2, 1, 2] });
def('star_rock', 'Fallen Star', { hard: 3, tool: 'pickaxe', tier: 1, light: [10, 9, 14], snd: 'glass', glow: true });
wood('dawn', 'Dawnwood'); wood('dream', 'Dreamwood');
plant('gilt_tuft', 'Golden Fern', { drop: ['fiber', 1, 2] }); plant('dawnbell', 'Dawnbell', { light: [7, 5, 1] }); plant('star_bloom', 'Star Bloom', { light: [6, 5, 10] }); plant('dream_lily', 'Dream Lily', { light: [9, 4, 8] }); plant('ink_reed', 'Ink Reed', { drop: ['fiber', 0, 2] });
plant('star_crystal', 'Star Crystal', { wave: 0, hard: 0.9, tool: 'pickaxe', drop: ['star_dust', 1, 2], light: [9, 7, 14], snd: 'glass', repl: false });
ore('star_ore', 'Stardust Ore', 8, { drop: ['star_dust', 1, 3], light: [8, 7, 11] });
ore('aeonite_ore', 'Aeonite Ore', 9, { drop: ['raw_aeonite', 1, 1], light: [14, 11, 5], xp: 40 });
for (const [k, n, h, t, l] of [['myth', 'Story', 8, 8, [14, 11, 4]], ['ink', 'Ink', 8, 8, [5, 4, 14]], ['tide', 'Sunken Temple', 4, 3, [3, 12, 12]], ['clock', 'Clockwork', 6, 6, [13, 9, 3]]]) { def(k + '_brick', n + ' Bricks', { hard: h, tool: 'pickaxe', tier: t }); def(k + '_tile', n + ' Tiles', { hard: h, tool: 'pickaxe', tier: t }); def(k + '_glow', n + ' Rune Bricks', { hard: h, tool: 'pickaxe', tier: t, light: l }); def(k + '_slab', n + ' Slab', { t: k + '_tile', shape: 'box', box: [0, 0, 0, 16, 8, 16], hard: h - 1, tool: 'pickaxe', tier: t }); }
def('myth_pillar', 'Story Pillar', { t: ['myth_pillar_top', 'myth_pillar_top', 'myth_pillar'], hard: 5, tool: 'pickaxe', tier: 4 });
def('geode', 'Geode', { hard: 5, tool: 'pickaxe', tier: 6, light: [8, 3, 12], snd: 'glass' }); def('rib_brick', 'Titan Rib Bricks', { hard: 8, tool: 'pickaxe', tier: 8 });
def('palisade', 'Palisade', { t: ['palisade_top', 'palisade_top', 'palisade'], hard: 2.2, tool: 'axe', snd: 'wood' });
plant('coral', 'Moon Coral', { wave: 0, light: [8, 3, 6], hard: 0.4 }); plant('crow_nest', 'Crow Thorns', { wave: 0, drop: ['stick', 1, 2] });
def('myth_frame', 'First Gate Runestone', { hard: Infinity, drop: null, hidden: true, light: [13, 10, 4] }); def('gate_myth', 'First Gate', { solid: false, opaque: false, cutout: true, hard: Infinity, drop: null, hidden: true, use: 'gate', light: [15, 13, 7], glow: true });
for (const [k, n, t] of [['myth', 'Story', 'myth_tile'], ['ink', 'Ink', 'ink_tile']]) turned(k + '_stairs', n + ' Stairs', (d) => ({ boxes: [[0, 0, 0, 16, 8, 16], HALF[d]], box: [0, 0, 0, 16, 16, 16] }), { t, hard: 4, tool: 'pickaxe', tier: 4, snd: 'stone' });

// a bed: the foot stands where you place it, the head one block further in the direction you look
export const BEDS = {}, STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];
{ const PIL = [[2, 9, 1, 14, 11, 7], [9, 9, 2, 15, 11, 14], [2, 9, 9, 14, 11, 15], [1, 9, 2, 7, 11, 14]], LEG = [[[0, 0, 0, 3, 3, 3], [13, 0, 0, 16, 3, 3]], [[13, 0, 0, 16, 3, 3], [13, 0, 13, 16, 3, 16]], [[0, 0, 13, 3, 3, 16], [13, 0, 13, 16, 3, 16]], [[0, 0, 0, 3, 3, 3], [0, 0, 13, 3, 3, 16]]];
  for (const head of [0, 1]) for (const d of [0, 1, 2, 3]) { const key = 'bed' + (head ? '_head' : '') + (d ? '_' + d : ''), id = def(key, 'Bed', { t: [head ? 'bed_top_' + d : 'bed_top', 'oak_planks', head ? 'bed_side_h' : 'bed_side'], shape: 'box', box: [0, 0, 0, 16, 9, 16], boxes: [[0, 3, 0, 16, 9, 16], ...LEG[head ? d : (d + 2) & 3], ...(head ? [PIL[d]] : [])], hard: 0.6, tool: 'axe', snd: 'wood', drop: 'bed', hidden: !!(head || d), use: 'bed' }); BEDS[id] = { head, d }; } }
export const bedId = (head, d) => B['bed' + (head ? '_head' : '') + (d ? '_' + d : '')];

// defences for the red nights. ward: what the block does, tough: how much longer it holds against claws
{ const sp = []; for (const [x, z, h] of [[2, 2, 7], [7, 1, 6], [12, 3, 8], [4, 6, 8], [9, 6, 9], [13, 8, 6], [1, 10, 6], [6, 11, 8], [11, 12, 7], [3, 13, 7], [8, 14, 6]]) sp.push([x, 2, z, x + 2, 2 + h * 0.6, z + 2], [x + 0.5, 2 + h * 0.6, z + 0.5, x + 1.5, 2 + h, z + 1.5]);
  const trap = (k, n, o) => def(k, n, { t: [k, 'ward_side', 'ward_side'], shape: 'box', box: [0, 0, 0, 16, 2, 16], hard: 1.2, tool: 'pickaxe', ...o }), gun = (k, n, o) => def(k, n, { t: ['ward_top', 'ward_side', 'ward_side'], shape: 'box', box: [2, 0, 2, 14, 11, 14], boxes: [[1, 0, 1, 15, 3, 15], [3, 3, 3, 13, 4, 13], [5, 4, 5, 11, 9, 11], [3, 9, 3, 13, 11, 13]], hard: 2.4, tool: 'pickaxe', tough: 3, ...o });
  trap('spike_trap', 'Iron Spikes', { boxes: [[0, 0, 0, 16, 2, 16], ...sp], ward: 'spike' }); trap('flame_trap', 'Flame Vent', { ward: 'flame', light: [5, 2, 1] }); trap('frost_trap', 'Frost Rune', { ward: 'chill', light: [1, 3, 4] });
  def('barricade', 'Spiked Barricade', { t: ['palisade_top', 'palisade_top', 'palisade'], shape: 'box', box: [0, 0, 0, 16, 16, 16], boxes: [[0, 4, 5, 16, 7, 11], [5, 10, 0, 11, 13, 16], ...[[1, 1], [11, 1], [1, 11], [11, 11]].flatMap(([x, z]) => [[x, 0, z, x + 4, 14, z + 4], [x + 1, 14, z + 1, x + 3, 16, z + 3]]), [6, 0, 6, 10, 15, 10]], hard: 2.6, tool: 'axe', snd: 'wood', tough: 4, ward: 'thorn' });
  gun('bolt_turret', 'Bolt Turret', { ward: 'bolt' }); gun('ember_turret', 'Ember Turret', { ward: 'ember', light: [6, 4, 1] }); gun('storm_turret', 'Storm Coil', { ward: 'storm', light: [3, 5, 6] }); }
// what falls from the sky
def('meteor_rock', 'Meteor Rock', { hard: 3.2, tool: 'pickaxe', tier: 1, rot: true, light: [4, 2, 0] });
def('skyiron_ore', 'Skyiron Ore', { hard: 4, tool: 'pickaxe', tier: 3, drop: ['skyiron_lump', 1, 2], extra: ['star_glass', 0, 1], light: [5, 9, 14], xp: 12, glow: true });

// a torch on a wall. HANG[d]: 0 the wall is north of it, 1 east, 2 south, 3 west
export const HANG = [0, 1, 2, 3].map((d) => def('torch_wall_' + d, 'Torch', { t: 'torch', shape: 'box', box: [[6, 3, 0, 10, 14, 6], [10, 3, 6, 16, 14, 10], [6, 3, 10, 10, 14, 16], [0, 3, 6, 6, 14, 10]][d], solid: false, hard: 0.05, light: [14, 9, 4], snd: 'wood', glow: true, drop: 'torch', hidden: true, lean: d }));
export const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
// ---- Olympus. Nothing here can be dug: the road is not yours to change
{ const o = { hard: 6, tool: 'pickaxe', tier: 3 };
  for (const [k, n, x] of [['oly_marble', 'Olympian Marble'], ['oly_brick', 'Olympian Ashlar'], ['oly_floor', 'Processional Tile'], ['oly_floor2', 'Rose Marble Tile'], ['oly_statue', 'Statuary Marble', { rot: true }], ['oly_shade', 'Shaded Marble', { rot: true }], ['oly_meander', 'Golden Meander', { light: [3, 2, 1] }], ['oly_meander_blue', 'Azure Meander'], ['oly_trig', 'Triglyph Frieze'], ['oly_relief', 'Carved Frieze'], ['oly_gold', 'Hammered Gold'], ['oly_gold_tile', 'Golden Roof Tile'], ['oly_mosaic', 'Sea Mosaic'], ['oly_mosaic_sun', 'Sun Mosaic', { light: [3, 2, 0] }], ['oly_coffer', 'Coffered Ceiling'], ['oly_bronze', 'Aged Bronze'], ['oly_bronze_rivet', 'Riveted Bronze'], ['oly_verdigris', 'Verdigris'], ['oly_ichor', 'Molten Ichor', { light: [13, 8, 3], glow: true }], ['oly_sand', 'Arena Sand', { snd: 'sand', rot: true }], ['oly_sand_red', 'Red Arena Sand', { snd: 'sand', rot: true }], ['oly_light', 'Heavenly Lamp', { light: [15, 13, 9], glow: true }], ['oly_flame', 'Stolen Fire', { light: [15, 10, 4], glow: true }], ['oly_black', 'Stygian Marble'], ['oly_azure', 'Lapis Plaster'], ['oly_crimson', 'Crimson Plaster'], ['old_brick', 'Titan Ashlar'], ['old_moss', 'Mossy Titan Ashlar'], ['old_crack', 'Broken Titan Ashlar'], ['old_block', 'Cyclopean Stone'], ['old_relief', 'Titanomachy Relief'], ['old_rune', 'Old Greek Script', { light: [4, 3, 1] }], ['old_statue', 'Worn Statuary', { rot: true }], ['old_shade', 'Dark Statuary', { rot: true }], ['old_floor', 'Worn Flagstone'], ['oly_rock', 'Olympian Limestone', { rot: true }], ['oly_rock2', 'Olympian Cliff', { rot: true }], ['oly_scree', 'Olympian Scree', { rot: true }]]) def(k, n, { ...o, ...(x ?? {}) });
  def('oly_col', 'Fluted Column', { ...o, t: ['oly_col_top', 'oly_col_top', 'oly_col'] }); def('oly_col_gold', 'Gilded Column', { ...o, t: ['oly_gold', 'oly_gold', 'oly_col_gold'] }); def('oly_capital', 'Ionic Capital', { ...o, t: ['oly_marble', 'oly_col_top', 'oly_capital'] }); def('oly_bronze_col', 'Bronze Column', { ...o, t: ['oly_bronze_rivet', 'oly_bronze_rivet', 'oly_bronze_col'] });
  def('old_col', 'Worn Column', { ...o, t: ['old_statue', 'old_statue', 'old_col'] });
  def('oly_slab', 'Olympian Slab', { ...o, t: 'oly_floor', shape: 'box', box: [0, 0, 0, 16, 8, 16] }); turned('oly_stairs', 'Olympian Stairs', (d) => ({ boxes: [[0, 0, 0, 16, 8, 16], HALF[d]], box: [0, 0, 0, 16, 16, 16] }), { ...o, t: 'oly_brick' });
  def('cypress_leaves', 'Cypress', { cutout: true, hard: 0.2, snd: 'grass', wave: 2, drop: null }); def('olive_leaves', 'Olive Leaves', { cutout: true, hard: 0.2, snd: 'grass', wave: 2, drop: null }); def('oly_grass', 'Garden Turf', { t: ['oly_grass', 'dirt', 'oly_grass'], hard: 0.6, snd: 'grass' });
  def('oly_fall', 'Falling Water', { solid: false, fall: 1, hard: 999, hidden: true, snd: 'glass', drop: null });
  def('oly_ivy', 'Ivy', { cutout: true, hard: 0.2, snd: 'grass', wave: 2, drop: null });
  def('oly_barrier', 'Will of the Gods', { cutout: true, hard: 999, light: [6, 5, 3], glow: true, hidden: true }); }
// ---- The Last Horizon: what is left when a star has eaten six realms
{ const o = { hard: 3.4, tool: 'pickaxe', tier: 3 };
  for (const [k, n, x] of [['hz_rock', 'Horizon Stone', { rot: true }], ['hz_band', 'Banded Horizon Stone'], ['hz_dust', 'Star Ash', { hard: 0.8, tool: 'shovel', tier: 0, snd: 'sand', rot: true }], ['hz_crack', 'Bleeding Stone', { light: [13, 6, 2], glow: true, rot: true }], ['hz_glass', 'Rift Glass', { light: [5, 8, 14], glow: true, snd: 'glass' }], ['hz_void', 'Void Obsidian', { hard: 6 }], ['hz_brick', 'Horizon Brick'], ['hz_tile', 'Horizon Tile'], ['hz_rune', 'Last Script', { light: [6, 9, 14], glow: true }], ['hz_gold', 'Dusk Gold'], ['hz_mirror', 'Still Mirror', { snd: 'glass', light: [2, 3, 4] }], ['hz_star', 'Star Core', { light: [15, 13, 9], glow: true }], ['hz_iron', 'Star Chain'], ['hz_dial', 'Hour Tile'], ['hz_hand', 'Hour Gold', { light: [12, 8, 3], glow: true }], ['hz_page', 'Unwritten Page', { hard: 1.2, snd: 'grass' }], ['hz_ink', 'Written Page', { hard: 1.2, snd: 'grass' }], ['hz_bone', 'Dragon Bone', { rot: true }], ['hz_blank', 'Nothing', { light: [9, 9, 10], glow: true }]]) def(k, n, { ...o, ...(x ?? {}) });
  def('hz_col', 'Horizon Pillar', { ...o, t: ['hz_tile', 'hz_tile', 'hz_col'] });
  ore('riftsteel_ore', 'Riftsteel Ore', 10, { drop: ['raw_riftsteel', 1, 2], light: [3, 9, 12], xp: 80 }); ore('starblood_ore', 'Starblood Ore', 11, { drop: ['raw_starblood', 1, 2], light: [14, 4, 3], xp: 120 }); ore('lastlight_ore', 'Lastlight Ore', 12, { drop: ['raw_lastlight', 1, 1], light: [15, 13, 9], xp: 200 }); }

const holdsSide = (b, d) => b.solid && b.use !== 'door' && (!b.box || (b.boxes ?? [b.box]).some((q) => (d === 0 ? q[5] === 16 : d === 1 ? q[0] === 0 : d === 2 ? q[2] === 0 : q[3] === 16) && q[1] < 5 && q[4] > 7 && (d & 1 ? q[2] < 8 && q[5] > 8 : q[0] < 8 && q[3] > 8)));
const holdsTop = (b) => b.solid && b.use !== 'door' && (!b.box || (b.boxes ?? [b.box]).some((q) => q[4] === 16 && q[0] < 9 && q[3] > 7 && q[2] < 9 && q[5] > 7));
// what carries a torch: 4 the ground, 0 to 3 a wall, -1 nothing. at(i, j, k) reads a block next to it, want is the wall you tapped
export const torchHold = (at, want = -1) => (want >= 0 && holdsSide(at(SIDES[want][0], 0, SIDES[want][1]), want) ? want : holdsTop(at(0, -1, 0)) ? 4 : [0, 1, 2, 3].find((d) => holdsSide(at(SIDES[d][0], 0, SIDES[d][1]), d)) ?? -1);
export const isTorch = (b) => b.key === 'torch' || b.lean >= 0;

export const boxesOf = (b) => b.boxes ?? (b.box ? [b.box] : null);

export const blockBox = (b) => b.box ? b.box.map((v) => v / 16) : [0, 0, 0, 1, 1, 1];
export const chunkKey = (x, z) => x + ',' + z;
// chunk arrays are column-first: y is contiguous
export const cidx = (x, y, z) => y + H * (z + 16 * x);

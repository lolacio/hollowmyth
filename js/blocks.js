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
    box: o.box ?? null, hidden: !!o.hidden, cat: o.cat ?? 'block', item: null, repl: !!o.repl, glow: !!o.glow, extra: o.extra ?? null,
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

export const blockBox = (b) => b.box ? b.box.map((v) => v / 16) : [0, 0, 0, 1, 1, 1];
export const chunkKey = (x, z) => x + ',' + z;
// chunk arrays are column-first: y is contiguous
export const cidx = (x, y, z) => y + H * (z + 16 * x);

// Where every ore lies. The numbers belong to the ore table in worldgen.js and to ores() in horizon.js: change them together.
import { ITEMS } from './items.js';
import { BLOCKS, B } from './blocks.js';
export const NEED = ['any tool', 'a wooden pickaxe', 'a stone or copper pickaxe', 'an iron pickaxe', 'a moonsilver pickaxe', 'a runegold pickaxe', 'an emberite pickaxe', 'a giantsteel pickaxe', 'a stormsteel pickaxe', 'an umbrite pickaxe', 'an aeonite pickaxe', 'a riftsteel pickaxe', 'a starblood pickaxe'];
export const REALMS = ['Verdant Realm', 'Emberdeep', 'Skyreach', 'The Hollow', 'The Unwritten', 'Olympus', 'The Last Horizon'];
// ore: [realm, lowest Y, highest Y, richest from, richest to, where exactly]
export const LODE = {
  coal_ore: [[0, 8, 150, 10, 60, 'In stone under every land. The Titan Peaks hold twice as much, up to their tops.'], [1, 10, 120, 10, 40, 'In emberrock, most of all inside the Basalt Spires.'], [2, 50, 140, 60, 90, 'Inside the islands. The Storm Crags hold twice as much.'], [3, 10, 110, 10, 60, 'In voidstone, most of all under the Shattered Dark.'], [4, 10, 110, 10, 70, 'In the pale stone under every land.']],
  copper_ore: [[0, 20, 110, 20, 60, 'In stone under every land. You can start in any hillside.'], [2, 50, 140, 60, 90, 'Inside the islands, most of all in the Storm Crags.']],
  iron_ore: [[0, 6, 70, 10, 60, 'In stone under every land, evenly spread. A cave or a staircase down to Y 30 finds it quickly.'], [0, 90, 170, 90, 120, 'A second layer inside the tall mountains of the Titan Peaks.']],
  moonsilver_ore: [[0, 6, 34, 10, 30, 'Deep under every land, where the stone turns dark. It glows pale blue.']],
  sunstone_ore: [[0, 6, 40, 10, 40, 'Deep under every land. It glows orange, so look into dark caves.']],
  frost_ore: [[0, 12, 100, 30, 70, 'Only under Frostfell and inside the Titan Peaks. Nowhere else.']],
  runegold_ore: [[0, 5, 20, 10, 20, 'Near the bottom of the world, under every land. Lava fills the caves from Y 9 down.'], [1, 6, 60, 10, 40, 'In emberrock under every land, twice as much as in the Verdant Realm.'], [2, 46, 110, 60, 90, 'Inside the islands, most of all in the Storm Crags.']],
  myth_ore: [[0, 5, 14, 5, 10, 'Right above the bedrock, one small vein in every second or third chunk. Lava fills the caves from Y 9 down.'], [4, 5, 24, 10, 20, 'At the bottom, in small veins.']],
  emberite_ore: [[1, 6, 60, 10, 40, 'In emberrock under every land, most of all under the Basalt Spires. The Magma Fields have the least.']],
  ruby_ore: [[1, 6, 50, 10, 30, 'In emberrock, below the lava sea more often than above it.'], [3, 6, 50, 10, 50, 'In voidstone under every land, evenly spread.']],
  giantsteel_ore: [[1, 5, 26, 10, 20, 'At the bottom, below the lava sea at Y 34. Dig down from dry land, never through the lava. Caves hold lava from Y 12 down.'], [3, 6, 50, 10, 50, 'In voidstone under every land, evenly spread.']],
  aether_ore: [[2, 50, 130, 60, 90, 'Inside the islands. Dig in from the side. The Storm Crags hold twice as much.']],
  stormsteel_ore: [[2, 46, 120, 60, 90, 'Inside the islands. Dig in from the side. The Storm Crags hold twice as much.'], [4, 10, 60, 10, 60, 'Under every land, evenly spread.']],
  soulglass_ore: [[3, 6, 60, 10, 50, 'In voidstone under every land. It glows green.'], [4, 6, 60, 10, 60, 'Under every land, in smaller amounts.']],
  umbrite_ore: [[3, 5, 34, 10, 30, 'Deep under every land. Lava fills the caves from Y 8 down.'], [4, 5, 34, 10, 30, 'Deep under every land, next to the aeonite.']],
  star_ore: [[4, 6, 70, 10, 60, 'Under every land, evenly spread. The Sea of Ink has the least.']],
  aeonite_ore: [[4, 5, 36, 10, 30, 'Deep under every land. Lava fills the caves from Y 7 down.']],
  riftsteel_ore: [[6, 20, 107, 60, 90, 'Inside every large piece of land except the last four arenas, five blocks or more under the grass. The sky piece holds it higher, from Y 64 to 107. Orbiters carry a little too.']],
  starblood_ore: [[6, 14, 97, 40, 80, 'Inside the ember, hollow and unwritten pieces, five blocks or more under the ground. The fallen temple has a little. Comet Wyrms, last drakes and echo giants carry it too.']],
  lastlight_ore: [[6, 51, 148, 80, 130, 'In the small floating stones that circle close to the star, one to five blocks under their top.']],
  skyiron_ore: [[0, 0, 0, 0, 0, 'Only in the crater of a fallen star. When one comes down, the compass shows you where.']],
};
// which ore an item comes out of: the ore itself, what it drops, and the ingot
const FROM = {}; for (const o in LODE) { FROM[o] = o; const d = BLOCKS[B[o]].drop[0]; FROM[d] ??= o; const i = o.replace('_ore', '_ingot'); if (ITEMS[i]) FROM[i] = o; }
export const lodeOf = (k) => FROM[k];
export const span = (l) => (l[2] ? `Y ${l[1]} to ${l[2]}` : 'On the surface');
// one realm as a table cell
export const lodeCell = (l) => `<b>${span(l)}</b>${l[2] ? `, most between ${l[3]} and ${l[4]}` : ''}<br>${l[5]}`;
// the block that every description of an ore shows
export function lodeHTML(k) {
  const o = FROM[k]; if (!o) return ''; const sky = o === 'skyiron_ore'; return `<div class="lode">${k === o ? '' : `<p>Comes from <b>${ITEMS[o].name}</b>.</p>`}${LODE[o].map((l, i, a) => `<p>${i && a[i - 1][0] === l[0] ? '' : `<b>${sky ? 'Any of the first five realms' : REALMS[l[0]]}</b><br>`}<span class="yl">${span(l)}</span>${l[2] ? `. Most between ${l[3]} and ${l[4]}.` : ''}<br>${l[5]}</p>`).join('')}<p class="dim">You need ${NEED[BLOCKS[B[o]].tier]}${NEED[BLOCKS[B[o]].tier].includes(' or ') ? ',' : ''} or better.</p></div>`;
}
const IN = REALMS.map((r) => (r[0] === 'V' ? 'the ' + r : r.replace(/^The /, 'the ')));
// one line. With a realm: only the levels there, or else only the first realm that has it
export function lodeText(k, dim) {
  const o = FROM[k]; if (o === 'skyiron_ore') return 'Dig out the crater of a fallen star'; let l = LODE[o]; if (dim !== undefined) { const h = l.filter((q) => q[0] === dim); l = h.length ? h : l.filter((q) => q[0] === l[0][0]); }
  return `Dig for ${ITEMS[o].name}: ${[...new Set(l.map((q) => q[0]))].map((d) => `Y ${l.filter((q) => q[0] === d).map((q) => `${q[1]} to ${q[2]}`).join(' and ')} in ${IN[d]}`).join(', ')}`;
}

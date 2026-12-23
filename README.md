# Hollowmyth

A single-player voxel fantasy game that runs in the browser: 16x16 pixel blocks, shader lighting, soulslike combat, dungeons and bosses. Built for touch on iPad and iPhone, with keyboard and mouse as a fallback.

[![Play in your browser](img/play.svg)](https://lolacio.github.io/hollowmyth/)

Play it at **https://lolacio.github.io/hollowmyth/**. On a phone, hold it sideways.

![A meadow at the start of a new world](img/start.jpg)

## What is in version 0.2

- Survival and **Creative mode**: fly, take any block or item, place any creature or boss, jump to any realm or dungeon, and fill large boxes with the Builder's Wand
- Four realms: the Verdant Realm, Emberdeep, Skyreach and the Hollow, with 23 lands, caves, ores and farming
- 57 creatures, 13 of them bosses, plus rare champions
- Villages with six traders and a daily bounty board, labyrinths, tombs, citadels, ossuaries and endless Trial Rings
- Stamina, dodge rolls, parries, lock-on, healing flasks, and echoes you drop when you die
- Magic staffs, potions, set bonuses, charms, a steed, a glider, a grappling hook and fishing
- Four difficulties per world, from Story to Brutal, and seven Myth tiers after the last boss
- 454 items, crafting, and weapon upgrades to +20
- A 44-page illustrated guide inside the game

| | |
| --- | --- |
| ![Skyreach](img/eyrie.jpg) | ![The Hollow](img/titancourt.jpg) |
| ![A village](img/village.jpg) | ![Vhalgrym, the Storm Wyrm](img/boss_vhalgrym.jpg) |

The goal is at least 100 hours of play. Nobody has played it through yet, so the real length is not known.

## Run it yourself

There is no build step and nothing to install. The game uses JavaScript modules, so it needs a web server; opening `index.html` directly will not work.

```
python3 -m http.server 8000
```

Then open http://localhost:8000 in a browser with WebGL 2.

## Saves

Worlds are saved in the browser you play in, so clearing that site's data deletes them. The cloud backup only works in the claude.ai version of the game.

## Where things are

| Path | What it does |
| --- | --- |
| `js/game.js` | Main loop, combat, spawning, bosses, travel |
| `js/player.js`, `js/input.js` | Player movement, weapons, touch controls |
| `js/worldgen.js`, `js/structures.js` | Terrain, biomes, dungeons |
| `js/render.js`, `js/shaders.js` | Graphics |
| `js/systems.js` | Gates, spells, gadgets, shops, bounties, trials, Creative tools |
| `js/blocks.js`, `js/items.js`, `js/mobs.js`, `js/bestiary.js` | Blocks, items and creatures |
| `js/ui.js`, `js/guide.js`, `js/quests.js` | Menus, guide, quests |

Block numbers are saved inside worlds, so only add new blocks at the end of the list in `js/blocks.js`.

## Credits

Uses [three.js](https://threejs.org) (MIT licence, in `vendor/LICENSE`).

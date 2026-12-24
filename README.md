# Hollowmyth

A single-player voxel fantasy game that runs in the browser: 16x16 pixel blocks, shader lighting, soulslike combat, dungeons and bosses. Built for touch on iPad and iPhone, with keyboard and mouse as a fallback.

[![Play in your browser](img/play.svg)](https://lolacio.github.io/hollowmyth/)

Play it at **https://lolacio.github.io/hollowmyth/**. On a phone, hold it sideways.

![A meadow at the start of a new world](img/start.jpg)

## What is in version 1.4

- Five realms: the Verdant Realm, Emberdeep, Skyreach, the Hollow and The Unwritten, with 28 lands, caves, ores and farming
- Weather in every realm: rain, thunderstorms with bolts that strike, snow, blizzards, sandstorms, ash and soulfall. It changes fights, sight and what comes out
- Blood moons: a horde marches on your base in waves, led by the Red Herald. Hold it off with walls, spikes, flame vents, frost runes and three kinds of turret
- Surprise events: falling stars with rare ore, a travelling merchant, and red phantoms that invade your world
- 16 creatures to tame, from a fox to dragons you can ride and breathe fire with. They level up and fight beside you
- 215 creatures: packs hunt, herds move on, and rival kinds fight each other whether you are there or not
- 20 bosses, ending with Aeonyx, the First Myth, who fights with the moves of everyone you beat before him
- 12 roaming Terrors that can kill a new hero in one blow, from the first day
- 43 legendary weapons, each a 3D model with its own special blow, and five lost suits of armour
- 34 kinds of places to find: villages, labyrinths, drowned temples, observatories, a library under a giant book
- Your own waypoints and named areas, kept on the map until you remove them and shown in the world as you play
- A map that grows as you see the land, a compass bar, tracking for creatures, places, items and recipes, and an index of all 935 things you can discover
- Beds: craft one from the wool of your sheep, sleep through the night, level up there, and wake up beside it when you die
- A scope with 4x and 10x zoom that tells you how strong a creature far away is, compared to you
- Crouching: slow and quiet, safe at every edge, and enemies notice you from half as far
- Auto-run, an always-run setting and a brightness (gamma) slider
- An enemy card with a live 3D portrait, health and stance of whoever you are fighting
- Buttons and screen parts you can move, resize or hide, and items you drag between slots or out of the bag
- View distance up to 32 chunks
- 80 quests, two endings, and ten Myth tiers after the story
- Stamina, dodge rolls, parries, lock-on, healing flasks, and echoes you drop when you die
- Magic, potions, set bonuses, charms, a steed, a glider, a grappling hook and fishing
- Four difficulties per world, from Story to Brutal, and a **Creative mode** with every block and item, and a spawn egg for each of the 215 creatures and bosses
- A real 3x3 crafting table with drag and drop, a recipe book you can search, and a Show recipes button on every item
- 659 items, 384 recipes, and weapon upgrades to +20
- A 95-page illustrated guide inside the game, sorted into sections, with a 25-part walkthrough from the first log to the last boss

| | |
| --- | --- |
| ![Aeonyx, the First Myth](img/boss_aeonyx.jpg) | ![A roaming Terror](img/terror.jpg) |
| ![The Unwritten](img/unwritten.jpg) | ![Legendary weapons](img/arsenal.jpg) |
| ![A blood moon](img/bloodmoon.jpg) | ![Riding an Emberscale Drake](img/dragon.jpg) |
| ![A thunderstorm](img/storm.jpg) | ![A fallen star](img/meteor.jpg) |
| ![The map](img/map.jpg) | ![The index](img/index.jpg) |
| ![A Blank Library](img/library.jpg) | ![Lost suits of armour](img/suits.jpg) |

The goal is at least 100 hours of play. Nobody has played it through yet, so the real length is not known.

## Run it yourself

There is no build step and nothing to install. The game uses JavaScript modules, so it needs a web server; opening `index.html` directly will not work.

```
python3 -m http.server 8000
```

Then open http://localhost:8000 in a browser with WebGL 2.

## Saves

The game saves every few seconds in the browser you play in, and keeps a spare copy there. The claude.ai version also saves to your account. Clearing the site's data deletes the copies on the device. Pause, then Save and backup shows where your world is saved and gives you a backup code you can keep and load anywhere.

## Where things are

| Path | What it does |
| --- | --- |
| `js/game.js` | Main loop, combat, spawning, bosses, travel |
| `js/player.js`, `js/input.js` | Player movement, weapons, touch controls |
| `js/worldgen.js`, `js/structures.js` | Terrain, biomes, dungeons |
| `js/render.js`, `js/shaders.js` | Graphics |
| `js/systems.js` | Gates, spells, gadgets, shops, bounties, trials, Creative tools |
| `js/atlas.js`, `js/codex.js` | Map, compass, index; what lives where, discoveries and tracking |
| `js/blocks.js`, `js/items.js` | Blocks and items |
| `js/mobs.js`, `js/horde.js`, `js/swarm.js` | What every creature can do |
| `js/firstborn.js`, `js/bestiary.js`, `js/beasts.js`, `js/wilds.js`, `js/embers.js`, `js/skies.js`, `js/hollows.js`, `js/myths.js`, `js/gods.js`, `js/terrors.js`, `js/fauna.js`, `js/deeps.js` | Creature models |
| `js/arsenal.js`, `js/legends.js`, `js/carve.js`, `js/suits.js`, `js/specials.js` | Weapon and armour models, special blows |
| `js/wild.js` | The living world and the Terrors |
| `js/weather.js`, `js/moon.js`, `js/night.js`, `js/events.js`, `js/pals.js` | Weather, blood moons and defences, night creatures, surprise events, companions |
| `js/ui.js`, `js/quests.js` | Menus, quests |
| `js/guide.js`, `js/tale.js` | The guide and the walkthrough |
| `js/foe.js`, `js/hands.js` | Enemy card; dragging items and moving buttons |

Block numbers are saved inside worlds, so only add new blocks at the end of the list in `js/blocks.js`.

## Credits

Uses [three.js](https://threejs.org) (MIT licence, in `vendor/LICENSE`).

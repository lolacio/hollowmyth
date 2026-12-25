# Hollowmyth

A single-player voxel fantasy game that runs in the browser: 16x16 pixel blocks, shader lighting, soulslike combat, dungeons and bosses. Built for touch on iPad and iPhone, with keyboard and mouse as a fallback.

[![Play in your browser](img/play.svg)](https://lolacio.github.io/hollowmyth/)

Play it at **https://lolacio.github.io/hollowmyth/**. On a phone, hold it sideways.

![A meadow at the start of a new world](img/start.jpg)

## What is new in version 2.0: the end of the story

![The Road of the Gods](img/olympus.jpg)

- **Olympus**, the sixth realm: one colossal road above the clouds with nine temples, mountains and ruins at its sides, sandstorms, and lightning around the throne. Every temple holds waves of enemies that never end, and a god you can challenge
- Eleven Greek gods and giants, from Talos to Zeus, and 43 creatures out of Greek myth
- Kleos, earned by how far you get, and a shop of upgrades that only work on that road, sold by Prometheus outside every temple
- Flight for whoever beats Zeus: fast, forwards, with wind and shock waves, in every realm
- **The Last Horizon**, the seventh realm and the true end: the pieces of every realm chained to a dying star, three new metals, a star chart, and the last five bosses. One is fought in the air, one stands 130 metres tall

| | |
| --- | --- |
| ![Zeus](img/boss_zeus.jpg) | ![Medusa](img/boss_medusa.jpg) |
| ![The Last Horizon](img/horizon.jpg) | ![Karn, the World Eater](img/boss_karn.jpg) |
| ![Vael](img/boss_vael.jpg) | ![Flying](img/flight.jpg) |

## What is in the game

- Seven realms: the Verdant Realm, Emberdeep, Skyreach, the Hollow, The Unwritten, Olympus and the Last Horizon, with 42 lands, caves, ores and farming
- Weather in every realm: rain, thunderstorms with bolts that strike, snow, blizzards, sandstorms, ash and soulfall. It changes fights, sight and what comes out
- Blood moons: a horde marches on your base in waves, led by the Red Herald. Hold it off with walls, spikes, flame vents, frost runes and three kinds of turret
- Surprise events: falling stars with rare ore, a travelling merchant, and red phantoms that invade your world
- 16 creatures to tame, from a fox to dragons you can ride and breathe fire with. They level up and fight beside you
- 290 creatures and bosses: packs hunt, herds move on, and rival kinds fight each other whether you are there or not
- 36 bosses. Aeonyx, the First Myth, ends the story of the first five realms with the moves of everyone you beat before him
- 12 roaming Terrors that can kill a new hero in one blow, from the first day
- 46 legendary weapons, each a 3D model with its own special blow, and five lost suits of armour
- 34 kinds of places to find: villages, labyrinths, drowned temples, observatories, a library under a giant book
- Your own waypoints and named areas, kept on the map until you remove them and shown in the world as you play
- A map that grows as you see the land, a compass bar, tracking for creatures, places, items and recipes, and an index of all 1,111 things you can discover
- Beds: craft one from the wool of your sheep, sleep through the night, level up there, and wake up beside it when you die
- A scope with 4x and 10x zoom that tells you how strong a creature far away is, compared to you
- Crouching: slow and quiet, safe at every edge, and enemies notice you from half as far
- Auto-run, an always-run setting and a brightness (gamma) slider
- An enemy card with a live 3D portrait, health and stance of whoever you are fighting
- Buttons and screen parts you can move, resize or hide, and items you drag between slots or out of the bag
- View distance up to 32 chunks
- 101 quests, four endings, and ten Myth tiers after the story
- Stamina, dodge rolls, parries, lock-on, healing flasks, and echoes you drop when you die
- Magic, potions, set bonuses, charms, a steed, a glider, a grappling hook and fishing
- Four difficulties per world, from Story to Brutal, and a **Creative mode** with every block and item, and a spawn egg for each of the 290 creatures and bosses
- A real 3x3 crafting table with drag and drop, a recipe book you can search, and a Show recipes button on every item
- 795 items, 433 recipes, and weapon upgrades to +20
- An off hand: carry a torch, a lantern, food or a potion next to your weapon
- Weapons that grow evenly from the first sword to the last, and a world that never hands out metal from a later realm too early
- A 121-page illustrated guide inside the game, sorted into sections, with a 29-part walkthrough from the first log to the last boss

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
| `js/guide.js`, `js/guide2.js`, `js/tale.js` | The guide and the walkthrough |
| `js/olympus.js`, `js/olympus2.js`, `js/olympus3.js`, `js/olympians.js`, `js/ascent.js`, `js/tricks.js` | Olympus: buildings, enemies, waves and upgrades, what makes each god different |
| `js/horizon.js`, `js/lasts.js`, `js/laststand.js`, `js/lastfight.js`, `js/giants.js` | The Last Horizon: land, enemies, progression, the last five bosses |
| `js/foe.js`, `js/hands.js` | Enemy card; dragging items and moving buttons |

Block numbers are saved inside worlds, so only add new blocks at the end of the list in `js/blocks.js`.

## Credits

Uses [three.js](https://threejs.org) (MIT licence, in `vendor/LICENSE`).

# Pixel Sprite Lab

A small, dependency-free engine that builds layered pixel-art characters, foes, effects and dungeon tiles, and exports them as sprite sheets with a JSON manifest. It runs in the browser and from a Node CLI.

**Live demo: <https://pixel-sprite-lab.farhanfath.com/>**

![Sample room rendered by the engine](docs/demo-room.gif)

## Features

- **Characters at 32×48 and 24×32**: built from layers (body, hair, clothes, shoes, accessories), shaded automatically from one base colour per material. 27 example characters ship with the engine.
- **18 poses in 4 directions**: from `idle` and `walk` to the actions `cast`, `attack`, `hurt`, `jump` and `ko`, with key frames marked in the manifest. RPG classes (wizard, warrior, archer) and six advanced classes grown from them (paladin, berserker, archmage, priest, hunter, thief) add a weapon, class gear and a head piece to any character.
- **Foes**: seven built-in non-human enemies (slime, mushroom, boar, elite boar, cave bat, temple golem and a two-phase cave serpent boss), drawn native at their own frame size, plus the Golem Penjaga floor boss, exported by id.
- **Skill effects**: fireball, explosion, slash, arrow, ice spike, thunder, poison rain and heal in five elements or any colour; five status effects; a procedural sound for every skill and status; skills as JSON presets you can edit and play in a turn-based battle; optional big one-shot sheet effects, including a level-up effect.
- **Village and forest kit**: an opt-in 16 px tileset for ELYVANE chapter 1 (grass, dirt paths, an animated river, cliffs, three trees, bushes, thorn bushes, fences, a bridge, a well, three houses and a hunter's hut), with paths, water and cliffs named by position so a map picks each tile from its neighbours.
- **Cave kit and map**: an opt-in 16 px cave tileset (floors, walls, corners, doors, and stairs down with `--floors`) with a sample room, and the map walk of the roaming foes (the dungeon's Lendir Lumut; chapter 1's Jamur Racun and Babi Hutan with `--map-foes chapter1`).
- **Godot exporter**: `--godot` adds what a Godot 4 game needs to load the export folder at run time (PNG and JSON only); `--godot --floors` adds the three-floor adventure (stairs down, floor bosses, map collision boxes). See [docs/godot-mapping.md](docs/godot-mapping.md).

## Quick start

### In the browser

Open the [live site](https://pixel-sprite-lab.farhanfath.com/), or open `index.html` from a clone (`file://` works: no build, no modules). The pages:

| Page | What it shows |
|---|---|
| [`index.html`](https://pixel-sprite-lab.farhanfath.com/) | the character stage (pick a character, pose, direction, size; mix clothes; download a sheet), the example characters, the sample room and the environment kit |
| [`rpg.html`](https://pixel-sprite-lab.farhanfath.com/rpg.html) | the RPG Kit: arena, Skill Editor, turn-based battle, status effects, classes and effects |
| [`foes.html`](https://pixel-sprite-lab.farhanfath.com/foes.html) | every built-in foe in every pose, and the battle line-ups |
| [`map.html`](https://pixel-sprite-lab.farhanfath.com/map.html) | a sample cave room, every cave item and the map walk |

### From the CLI

Requires Node.js 18 or newer. No `npm install` needed.

```bash
# the 27 example characters -> ./export (same as npm run export)
node skills/pixel-sprite-lab/export-sheet.mjs

# your own characters
node skills/pixel-sprite-lab/export-sheet.mjs --chars skills/pixel-sprite-lab/examples/characters.json --out out/custom

# characters with RPG classes; the ones without a class become warriors
node skills/pixel-sprite-lab/export-sheet.mjs --chars skills/pixel-sprite-lab/examples/rpg.json --class warrior --out out/rpg

# the mascot in the six advanced classes (manifest 1.13)
node skills/pixel-sprite-lab/export-sheet.mjs --chars skills/pixel-sprite-lab/examples/advanced.json --out out/adv

# add the built-in foes, or the cave kit and the map walk
node skills/pixel-sprite-lab/export-sheet.mjs --foes builtin --out out/foes
node skills/pixel-sprite-lab/export-sheet.mjs --env cave --map-foes builtin --out out/map

# everything a Godot 4 game loads from res://assets/sprite_lab/
node skills/pixel-sprite-lab/export-sheet.mjs --chars skills/pixel-sprite-lab/examples/rpg.json \
  --skills skills/pixel-sprite-lab/examples/skills.json --fx-sheets all \
  --foes builtin --map-foes builtin --godot --out out/godot

# the three-floor adventure (manifest 1.12): floor boss, level-up effect, stairs down
node skills/pixel-sprite-lab/export-sheet.mjs --foes builtin,golem-penjaga --fx-sheets level-up --godot --floors --out out/floors

# map foes with the box whose touch starts a fight (manifest 1.14)
node skills/pixel-sprite-lab/export-sheet.mjs --map-foes builtin --godot --body --out out/body

# ELYVANE skill variants by name and the Lindungi shield icon (manifest 1.15)
node skills/pixel-sprite-lab/export-sheet.mjs --fx-sheets tebasan-suci,badai-pedang,curi --icons all --godot --out out/w2

# ELYVANE equipment and skill tree icons (16x16, by the game's ids) and the Desa Watu hub with its two villagers (manifest 1.16)
node skills/pixel-sprite-lab/export-sheet.mjs --icons all,weapon,armor,accessory,node --village --godot --out out/village

# ELYVANE battle backdrop Gua Lumut, 480x270, one for every cave floor (manifest 1.17)
node skills/pixel-sprite-lab/export-sheet.mjs --battle-bg --godot --out out/battle

# ELYVANE chapter 1 Hutan Tepi: the 16 px village and forest tileset by the game's names (manifest 1.18)
# (the houses, the hut and the well have a side wall, eave shadow, shutters, stone steps and a lit and shaded roof slope; same names, sizes and footprints)
node skills/pixel-sprite-lab/export-sheet.mjs --godot --hutan --out out/hutan

# ... with its lights (street lamp, torch, campfire, lit windows) and chapter 1 objects (Batu Ukir, notice board, cave seal, glowing moss), manifest 1.20
node skills/pixel-sprite-lab/export-sheet.mjs --godot --hutan --lights --out out/hutan

# ... plus props for density (bench, crates, rocks, fallen log, grass tufts...), the tree fern and mossy trees for the forest, and ambient.png: butterflies, a bird, smoke puffs, a hen and a cat, manifest 1.21
node skills/pixel-sprite-lab/export-sheet.mjs --godot --hutan --lights --ambient --out out/hutan

# ELYVANE chapter 1 villagers (Mbah Darmo, Pak Wiryo, Nyi Laras, Tole) with idle and walk, and Tole's goat Si Belang, manifest 1.22
node skills/pixel-sprite-lab/export-sheet.mjs --npcs --out out/villagers

# ELYVANE chapter 1 P2: 48x48 dialogue portraits of the heroes and villagers, the Babi Hutan Raja walking the map, and the glowing moss on its back as its own layer, manifest 1.23
node skills/pixel-sprite-lab/export-sheet.mjs --chars skills/pixel-sprite-lab/examples/rpg.json --npcs --portraits farhan-warrior,farhan-wizard,farhan-archer,mbah-darmo,pak-wiryo,nyi-laras,tole --foes babi-hutan-raja --map-foes chapter1,babi-hutan-raja --moss --godot --out out/p2

# ELYVANE battle HUD and the forest's battle backdrops: hutan-tepi (day) and hutan-gelap (deep forest), the crit plate and the EXP icon, manifest 1.24
node skills/pixel-sprite-lab/export-sheet.mjs --godot --battle-bg --battle-bg-hutan --battle-ui --out out/battle

# ELYVANE's four basic skills redrawn (Fireball, Ice Spike, Thunder, Poison Rain: 20 fps, a layer behind and one over the units) and the Koin and potion icons, manifest 1.25
node skills/pixel-sprite-lab/export-sheet.mjs --godot --fx-basic --icons hud --out out/basic

# battle frames for the classes and the chapter 1 foes (stance, wind-up, run and home, the Thief's stab), with the Mage's bolt, manifest 1.26
node skills/pixel-sprite-lab/export-sheet.mjs --chars skills/pixel-sprite-lab/examples/advanced.json --foes builtin --moss --godot --battle-poses --out out/battle-poses

# ELYVANE's advanced skills (Badai Es, Rantai Petir, Meteor, Hujan Panah Api) against every row of chapter 1's foes, as lossless WebP (12.5 MB in 237 sheets, about two minutes), manifest 1.27
node skills/pixel-sprite-lab/export-sheet.mjs --godot --fx-advanced --out out/advanced

# ELYVANE chapter 1 roamers on the map: Jamur Racun (hops) and Babi Hutan (trots; front and back views), manifest 1.19
node skills/pixel-sprite-lab/export-sheet.mjs --map-foes chapter1 --godot --out out/chapter1

# every flag
node skills/pixel-sprite-lab/export-sheet.mjs --help

# ELYVANE's real-time prototype (source repository, needs ffmpeg; not part of the exporter): Warrior, the first Archer actions, Lendir, Jamur Racun, Babi Hutan, Babi Taring Tua and Babi Hutan Raja in three views
node scripts/rt-contoh.mjs out/realtime pasang
# only the Warrior as layers (body, faces, hair styles) with a colour table, for a character creator
node scripts/rt-contoh.mjs out/realtime lapisan
# only the Archer: idle, run, and a shot as an upper body over separate legs
node scripts/rt-contoh.mjs out/archer archer
```

The first command prints:

```
exported 27 characters, 5 VFX, 5 statuses: 67 PNG (2134 KB) + manifest.json -> export
```

The exporter can also be installed as an agent skill (`npx skills add farhanfath/pixel-sprite-lab`), so a coding agent can make sprites for you. See [Install as an agent skill](docs/reference.md#install-as-an-agent-skill).

## Documentation

- [docs/reference.md](docs/reference.md): the full reference: page URL options, every CLI flag and output file, character, skill and foe preset fields, the cave kit, the `--godot` output, sheet effects, the manifest format, the file list and what `npm test` checks.
- [docs/godot-mapping.md](docs/godot-mapping.md): how the sheets, manifest, skills and `--godot` data map to Godot 4; [docs/godot/fx_sheet.gd](docs/godot/fx_sheet.gd) is a tested importer for sheet effects, [docs/godot/fx_basic.gd](docs/godot/fx_basic.gd) a player for the basic skill effects.
- [skills/pixel-sprite-lab/SKILL.md](skills/pixel-sprite-lab/SKILL.md): instructions for coding agents.

## For developers

```
skills/pixel-sprite-lab/   everything the exporter needs (the folder an agent skill install copies)
  engine/                  the engine: palette, raster, body parts, poses, effects, foes, cave kit, atlas and PNG writer
  examples/                --chars, --skills and --foes example files
  fx-sheets/               the rendered sheet effects (PNG + JSON) and NOTICE.md
  export-sheet.mjs         the CLI exporter
  SKILL.md                 instructions for coding agents
index.html, rpg.html, foes.html, map.html, lab.*, rpg*.js   the browser pages
scripts/                   npm run stamp, assets, avatar and fx-sheets, and a test helper
fixtures/                  one sample manifest per version (1.0 to 1.27) and keys.json, the manifest keys that may not go missing
docs/                      reference, Godot mapping and screenshots
selfcheck.mjs, selfcheck-rt.mjs, selfcheck-archer.mjs   npm test
```

Every file is listed in [Files](docs/reference.md#files).

```bash
npm test          # renders every character, foe, effect and tile in Node and checks them
npm run stamp     # after changing a .js or .css file a page loads: refreshes its ?v=<hash> (npm test fails while one is stale)
```

**Contributing.** Issues and pull requests are welcome. Keep the engine dependency-free, run `npm run stamp` and `npm test` before you push, and update [docs/reference.md](docs/reference.md) when you add a flag, a field or a file. A new manifest key also goes into `fixtures/keys.json` (`node selfcheck-keys.mjs --add`); a key that is there may not disappear. CI ([.github/workflows/test.yml](.github/workflows/test.yml)) runs `npm test` and the CLI exports on Node 18, the oldest version supported.

## Licence and ownership of output

The code is released under the MIT licence; see [LICENSE](LICENSE) (Copyright (c) 2026 farhanfath).

Sprites, sheets and manifests you generate with this tool belong to you. You can use them for any purpose, commercial or not, without attribution. The project makes no claim of any kind on generated output.

One exception: the **pixelfx sheet effects** (`fire-burst`, `fire-ring`, `ice-fall`, `thunder-strike`, `acid-splash`, `heal-pillar` and `hit-spark` in `skills/pixel-sprite-lab/fx-sheets/`, exported with `--fx-sheets`) are rendered from [pixelfx](https://github.com/patch-gg/pixelfx), MIT licensed, © 2026 Patch and © 2026 Hugo Duprez. They are free to use, commercially too, but keep the pixelfx licence with them (`fx-sheets/NOTICE.md`, which the exporter writes) and credit pixelfx. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Our own sheets (`fireball-blast`, `keris-batik`, `wayang-gunungan`, `meteor-rain`, `flash-cut`, `arrow-rain`, `black-hole` and `level-up`) are covered by the rule above: yours, no attribution.

The page font, [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans), is under the SIL Open Font License 1.1 ([assets/fonts/OFL.txt](assets/fonts/OFL.txt)); see [Fonts](docs/reference.md#fonts).

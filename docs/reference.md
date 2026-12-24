# Pixel Sprite Lab: reference

The full reference for Sprite Lab: every page option, CLI flag, preset field, manifest field and file. The short introduction is the [README](../README.md); the Godot 4 mapping is [godot-mapping.md](godot-mapping.md).

## Overview

A small, dependency-free engine that builds layered pixel-art characters and exports them as sprite sheets with a JSON manifest.

![Example characters](screenshot-characters.png)

Each character is assembled from layers (body, hair, top, bottom, shoes, accessories), shaded automatically from one base colour per material, and animated in 18 poses × 4 directions at two sizes (32×48 and 24×32), including the one-shot actions `cast`, `attack`, `hurt`, `jump` and `ko` whose key frames (`release`, `hit`, `takeoff`, `land`) are marked in the manifest. RPG classes (wizard, warrior, archer) add a weapon (staff, sword or bow) and class clothes on top of any character. The same engine draws a 16 px environment kit (floors, walls, desks, chairs, monitors, plants, sofa, shelves), effects (fireball, explosion, slash, arrow, ice spike, thunder, poison rain, heal) in any element colour, and status effects (burn, freeze, poison, stun, power up) that sit on any character. Every skill and status also has a procedural retro sound effect, built from numbers with no audio files. Skills are JSON presets (pose, effect, timing, hit-stop, shake, damage, status, sound) that the RPG Kit edits, plays in a turn-based battle and the exporter can ship; [godot-mapping.md](godot-mapping.md) maps all of it to Godot 4.

## Use it in the browser

Live: <https://pixel-sprite-lab.farhanfath.com/>

Open `index.html` directly (`file://` works: classic scripts, no modules, no fetch, no build). Or serve the folder:

```bash
python -m http.server 8000   # then open http://localhost:8000/
```

The page has a stage (pick character, pose, direction, size, zoom; mix body parts and clothes; download a sheet PNG), a grid of the example characters, an animated sample room, the environment kit and a small teaser for the RPG Kit.

`rpg.html` (the **RPG Kit** tab in the page header; live at <https://pixel-sprite-lab.farhanfath.com/rpg.html>) has the arena (pick a character, a class and a move: slash, arrow, the element skills fireball, ice spike, thunder bolt, poison rain and heal, explosion, hurt, KO or jump, in one of five elements; picking a skill picks its element, and the element buttons recolour it. The dummy reacts when the effect's hitbox meets its own, each skill in its own way: knocked back by fire, frozen blue by ice, flickering and shaking from thunder, green and twitching on every poison tick, while heal makes the hero glow green and white), the **Skill Editor** (every field of a skill preset and the milliseconds of every frame in its wind-up, impact and recovery, and its sounds (wave, pitch and slide, envelope, noise, filter, volume, with a Play sound button and a WAV download), checked as you type, with a live preview, a phase timeline, editable JSON, copy, save in the browser, download and load), the **Battle** (a side-view, turn-based fight: Farhan, Nova and Maya on the right against Theo, Zara and Ezra on the left, speed order, Attack / Skill / Defend and a target, HP bars, turn order, status overlays and icons, damage numbers, hit-stop and shake; enemies act on their own and Autoplay runs both sides), the five **Status effects** on the mascot and Nova in four directions and both sizes, the three classes on the mascot and on Nova, the four action poses in four directions, every effect from the engine's effect registry, and the export commands. Animations run only while on screen and while the tab is visible, the arena has a Pause button, and everything starts on a still frame when the system asks for reduced motion.

Optional URL parameters, handy for repeatable screenshots:
`?char=nova&pose=walk&dir=left&size=S&zoom=3&view=dirs&grid=walk&focus=scene`
(`size`: `S` = 24×32, `L` = 32×48; `view`: `single`, `compare`, `dirs`; `focus`: `studio`, `rpg`, `characters`, `scene`, `kit`, `notes`, `format`).
On `rpg.html`: `?char=nova&class=archer&move=arrow&el=ice&focus=arena` (`class`: `none`, `wizard`, `warrior`, `archer`; `move`: `slash`, `arrow`, `fireball`, `icespike`, `thunder`, `poisonrain`, `heal`, `explosion`, `hurt`, `ko`, `jump`; `el`: `fire`, `ice`, `electric`, `poison`, `light`; `focus`: `arena`, `skills`, `battle`, `status`, `classes`, `poses`, `effects`, `use`), `?skill=thunder` (preset opened in the Skill Editor), `?seed=12` (battle number), `?auto=0` (battle starts with Autoplay off) and `?foes=elite` (the battle's enemies are a foe line-up instead of Theo, Zara and Ezra: `lendir`, `kelelawar`, `babi`, `golem`, `golem-jamur`, `elite`; see [Foes](#foes-non-human-enemies)).

The local scripts and the stylesheet are linked with `?v=<hash>` so a new deploy is not hidden behind the browser cache. After changing a `.js` or `.css` file the page loads, run `npm run stamp` (`npm test` fails while a stamp is stale).

## Install as an agent skill

The CLI and its instructions for coding agents ship as a skill that the [`skills` CLI](https://github.com/vercel-labs/skills) can install (Claude Code, Codex, Cursor, OpenCode and other agents):

```bash
npx skills add farhanfath/pixel-sprite-lab                       # pick agents interactively
npx skills add farhanfath/pixel-sprite-lab -a claude-code -y      # non-interactive, current project
npx skills add farhanfath/pixel-sprite-lab -a claude-code -g -y   # for every project (user level)
```

This copies the whole `skills/pixel-sprite-lab/` folder (instructions, CLI, engine, presets, example file) into the agent's skill folder, e.g. `.claude/skills/pixel-sprite-lab/` (when you pick several agents, one copy goes to `.agents/skills/` and the agent folders link to it). Then ask the agent for sprites ("make a red-haired pixel character with a hoodie and export a sprite sheet"); it runs `node <skill-dir>/export-sheet.mjs` from your project and writes the output there. The `skills` CLI itself needs Node.js 22.20 or newer; the exporter needs Node.js 18 or newer.

Without the `skills` CLI, copy `skills/pixel-sprite-lab/` into your agent's skill folder yourself (for Claude Code: `.claude/skills/pixel-sprite-lab/` in a project, or `~/.claude/skills/pixel-sprite-lab/`).

## Use the CLI

Requires Node.js 18 or newer. No `npm install` needed.

```bash
node skills/pixel-sprite-lab/export-sheet.mjs     # built-in example characters -> ./export (same as npm run export)
node skills/pixel-sprite-lab/export-sheet.mjs --chars skills/pixel-sprite-lab/examples/characters.json --out out/custom
node skills/pixel-sprite-lab/export-sheet.mjs --chars my.json --out out/fx --vfx fire,arcane=#9a6ae0   # effect colours
node skills/pixel-sprite-lab/export-sheet.mjs --hitbox                                                 # per-frame hitboxes in the manifest
node skills/pixel-sprite-lab/export-sheet.mjs --class wizard --out out/wizards                         # every character as a wizard
node skills/pixel-sprite-lab/export-sheet.mjs --chars skills/pixel-sprite-lab/examples/rpg.json --out out/rpg   # classes per character
node skills/pixel-sprite-lab/export-sheet.mjs --chars skills/pixel-sprite-lab/examples/advanced.json --out out/adv   # the six advanced classes (manifest 1.13)
node skills/pixel-sprite-lab/export-sheet.mjs --skills my-skills.json --out out/game                    # check skill presets, copy them into the manifest
node skills/pixel-sprite-lab/export-sheet.mjs --fx-sheets all --out out/game                           # add the sheet effects (ours, MIT; pixelfx ones: keep fx-sheets/NOTICE.md)
node skills/pixel-sprite-lab/export-sheet.mjs --foes builtin --out out/game                            # add the non-human foes (slime, mushroom, boar, elite boar, cave bat, temple golem)
node skills/pixel-sprite-lab/export-sheet.mjs --foes builtin,golem-penjaga --fx-sheets level-up --godot --floors --out out/game   # ELYVANE wave 1 (1.12): floor boss, level-up, stairs down
node skills/pixel-sprite-lab/export-sheet.mjs --help
npm test                                          # node selfcheck.mjs, then selfcheck-rt.mjs
```

`--chars` and `--out` are relative to the current directory, and `./export` is created in the current directory. Output of the first command:

```
exported 27 characters, 5 VFX, 5 statuses: 67 PNG (2134 KB) + manifest.json -> export
```

`--vfx` takes a comma-separated list of effect colours: the built-in elements `fire`, `ice`, `electric`, `poison`, `light` (the green and white of healing), or `name=#hex` for any other colour (`arcane=#9a6ae0`; the name becomes the file name). Every sheet holds every effect in that colour, so `--vfx ice` also gives a blue fireball and `--vfx fire` a fiery ice spike. The default is all five elements; `--vfx none` writes no effects.

`--hitbox` adds a `hitbox` to every character and effect frame in the manifest. It is off by default because it makes the manifest about 1.6 times larger (default export: about 2.2 MB; with `--hitbox`: about 3.6 MB). The PNGs are the same either way. Without `--hitbox` the `hit` events still carry their point, only the damage box is left out.

`--skills <file.json>` reads skill presets (one object or an array; see [Skill presets](#skill-presets)), checks each one and copies them into `manifest.skills`; the first broken preset stops the export with its index, id and every problem (`Error: my-skills.json[0] (frost): hitStop: 900 must be a whole number from 0 to 500`). `--skills builtin` copies the seven built-in presets. With `--skills` the export also writes every skill's and status's sound as `sfx/*.wav` (16-bit PCM mono, 44.1 kHz) and lists them in `manifest.sfx`. Without `--skills` the manifest has no `skills` and no `sfx`, and no WAV files are written.

`--class <id>` gives every character that has no `class` of its own the class `wizard`, `warrior` or `archer` (see [RPG classes](#rpg-classes)), or an advanced class (`paladin`, `berserker`, `archmage`, `priest`, `hunter`, `thief`, see [Advanced classes](#advanced-classes-manifest-113)); an unknown id stops the export with an error.

Output folder:

```
export/
  manifest.json
  env.png                  # environment atlas, 256 px wide
  chars-32x48/<id>.png     # 128×3456: 4 columns × 72 rows of 32×48 cells
  chars-24x32/<id>.png     # 96×2304:  4 columns × 72 rows of 24×32 cells
  vfx-32x48/<name>.png     # 288×492: fireball 16×16 (4 rows: down, up, left, right), explosion 32×32, slash 32×32 (4 rows), arrow 16×16 (4 rows),
                           #          icespike 32×32, thunder 32×64, poisonrain 48×60, heal 32×48
  vfx-24x32/<name>.png     # 216×369: the same at 3/4 scale (thunder 24×48, poisonrain 36×45, heal 24×36)
  status-32x48.png         # 128×960: 4 columns × 20 rows (5 statuses × 4 directions) of 32×48 overlays
  status-24x32.png         # 96×640
  sfx/<skill>_<event>.wav  # with --skills: cast, travel (projectiles), impact; 16-bit mono 44.1 kHz
  sfx/status_<id>.wav      # with --skills: burn, freeze, poison, stun, buff
  env-cave.png             # with --env cave: the cave kit for the dungeon map, 256 px wide
  map-foes/<id>.png        # with --map-foes: idle and walk in 4 directions (8 rows x 4 columns of the foe's frame size)
  fx-sheets/<id>.png       # with --fx-sheets: the sheet effect, and fx-sheets/<id>.json next to it (read by docs/godot/fx_sheet.gd)
  env-cave-godot.png       # with --godot: the cave tiles, rock and objects by the game's names (manifest.env.cave), 256 px wide; --floors adds the stairs in a strip below
  status-icons.png         # with --godot: the 7x7 HUD icon of each status in one row (manifest.status.icons)
  icons-<group>.png        # with --icons: 16x16 icons in one row (manifest.icons[group])
  village-desa-watu.png    # with --village: the 480x270 backdrop of Desa Watu (manifest.village)
  battle-gua-lumut.png     # with --battle-bg: the 480x270 battle backdrop (manifest.battleBg)
  env-hutan-godot.png      # with --godot --hutan: the chapter 1 village and forest kit by the game's names (manifest.env.hutan), 256 px wide
  npcs-<WxH>/<id>.png      # with --village: a villager's idle, 4 rows (down, up, left, right) x 4 frames (manifest.npcs)
  battle-hutan-tepi.png    # with --battle-bg-hutan: the forest's 480x270 battle backdrops, day and dark (manifest.battleBgs)
  battle-hutan-gelap.png
  battle-ui.png            # with --battle-ui: the crit plate and the EXP icon in one row (manifest.battleUi)
  fx-basic/<skill>-<piece>-<layer>.png  # with --fx-basic: 20 fps strips of fireball, icespike, thunder and poisonrain; piece = cast, fly,
                           #          ground or ground_party, layer = back or front (manifest.fxBasic)
  fx-advanced/<piece>-<layer>.webp  # with --fx-advanced: the advanced skills against chapter 1's foes, lossless WebP; layer = back or front
  fx-advanced.json               # with --fx-advanced: their index (pieces, and which one each row of foes needs)
  chars-battle-32x48/<id>.png    # with --battle-poses: a character's battle frames, left and right, up to 7 columns (manifest.battlePoses)
  foes-battle-<WxH>/<id>.png     # with --battle-poses: a chapter 1 foe's battle frames (and <id>-moss.png with --moss)
```

### Character definition (`--chars`)

`--chars` takes a JSON array. Each entry uses the same fields as `skills/pixel-sprite-lab/presets.js`:

| Field | Required | Values |
|---|---|---|
| `name` | yes | display name; the file id is the lowercased name with non-alphanumerics turned into `-` (`"Sam Lee"` → `sam-lee`) |
| `id` | no | overrides the file id |
| `hair` | yes | `{ style, color }`; style: `crop`, `sidepart`, `spiky`, `bob`, `long`, `ponytail`, `bun`, `curly`, `buzz`, `textured` (short, thick, standing up), `frenchcrop` (flat textured top, blunt fringe), `quiff` (front swept up, forehead open), `comma` (fringe swept to one side, curled tip), `hijab` |
| `top` | yes | `{ style, color, color2?, shirt?, sleeve?, open? }`; style: `tee`, `kemeja` (shirt), `batik`, `suit`, `hoodie`, `cardigan`, `vest`, `jacket`, `flannel` (buffalo check of `color` and `color2`, worn open over a tee in `shirt`; `open: false` buttons it) |
| `bottom` | yes | `{ style, color, leg? }`; style: `slacks`, `jeans`, `cargo`, `skirt`, `longskirt`, `shorts` |
| `shoes` | yes | `{ style, color }`; style: `sneakers`, `formal`, `boots`, `flats` |
| `skin` | no | `porselen`, `terang`, `kuning`, `sawo`, `cokelat`, `gelap` (light to dark) or a hex colour |
| `eye` | no | `cokelat`, `hitam`, `hijau`, `biru` or a hex colour |
| `acc` | no | array of: `glasses`, `roundGlasses`, `headset`, `beanie`, `cap`, `tie`, `lanyard`, `scarf`, `watch` (left wrist), `backpack`, `sling` (strap on the left shoulder, bag on the right hip), `hairclip`, `earrings`, `pen` |
| `colors` | no | per-accessory colours: `hat`, `tie`, `scarf`, `bag`, `frame`, `prop` |
| `prop` | no | item held in `read`: `book` (default), `tablet`, `clipboard` |
| `accent` | no | team colour used by lanyards, prints and similar details (default `#d9a441`) |
| `team`, `teamName` | no | grouping written to the manifest (default `custom` / `Custom`) |
| `class` | no | RPG class: `wizard`, `warrior`, `archer`, or an advanced class `paladin`, `berserker`, `archmage`, `priest`, `hunter`, `thief` (see below); written to the manifest |
| `gear` | no | explicit list of class layers (`robe`, `wizardHat`, `armor`, `pauldrons`, `quiver`, `bracer`). Rarely needed: when it is set the class is **not** applied, so weapon, class colours and the class accessory must come from the character itself. Refused together with an advanced class (it would skip the class and its head piece); they do not need it (`priest` and `archmage` already drop the wizard hat) |
| `weapon` | no | `sword`, `staff` or `bow`; overrides the class weapon, or gives a weapon without a class |
| `lashes`, `blush`, `smile` | no | booleans (`smile`: smiling mouth wherever a pose would keep it closed) |

Colours accept hex (`#3f78c0`) or a palette key from `skills/pixel-sprite-lab/engine/palette.js`. Some keys are Indonesian words (`hitam` black, `cokelat` brown, `cokelatTua` dark brown, `pirang` blond, `merah` red, `abu` grey, `biru` blue, `ungu` purple). See `skills/pixel-sprite-lab/examples/characters.json` and `examples/farhan.json` (the author's mascot `farhan`: flannel over a white tee, rolled sleeves, quiff; plus the earlier variants A, B and C and two more haircuts on C).

### RPG classes

A class only adds or replaces layers; the body, face, hair and clothes underneath stay as they are, so it works on any character (the self-check renders every class on the mascot and four presets in every pose and checks that the face is unchanged).

| Class | Weapon | Adds | Replaces | Colours (`colors.*`) | Skill on the page |
|---|---|---|---|---|---|
| `wizard` | `staff` (gem on top) | robe over the bottom, pointed hat | `cap`, `beanie`, `headset` | `robe` `#4b3d8f`, `gem` `#7fd8ff` | fireball |
| `warrior` | `sword` | light armour over the top, pauldrons | nothing | `armor` `#a9b2bf` | slash |
| `archer` | `bow` (shoots an arrow) | quiver on the back, bracer | `backpack` | `leather` `#7a4e2e` | arrow |

Override a class colour in the character's `colors` (`"colors": { "robe": "#2d5a3d" }`). The weapon is held in the hand in `idle`, `walk`, `run`, `attack`, `hurt` and `jump` (the staff also in `cast`, but on the back in `jump`); in the other poses, `ko` included, it is stowed on the back or at the hip. `skills/pixel-sprite-lab/examples/rpg.json` has the mascot in all three classes, Robin as an archer with darker leather and Sam Lee as a warrior with a staff instead of a sword.

### Skill presets

A skill preset is one JSON object (`skills/pixel-sprite-lab/examples/skills.json` holds the seven built-in ones: fireball, icespike, thunder, poisonrain, heal, slash, arrow). It puts a caster pose, a projectile and/or an effect, the feel of the hit and a status into one move, timed in three phases:

- **wind-up**: the caster's frames before the trigger frame (`cast`: `release`; `attack`: `hit`, or `release` with a bow);
- **impact**: from the trigger frame on: the caster's remaining impact frames, the projectile's flight, the effect and its damage frames (the caster holds its last impact frame until they are done);
- **recovery**: the caster's remaining frames, then `rest` ms of idle before the next actor.

```json
{
  "format": "pixel-sprite-skill", "version": 1,
  "id": "fireball", "name": "Fireball", "element": "fire", "target": "enemy",
  "pose": "cast", "trigger": "release",
  "phases": { "windup": { "frames": [180, 140] }, "impact": { "frames": [120] }, "recovery": { "frames": [260], "rest": 240 } },
  "projectile": { "effect": "fireball", "speed": 150 },
  "effect": { "id": "explosion", "at": "contact", "delay": 0, "frames": [60, 80, 90, 110, 130, 150] },
  "hitStop": 70, "shake": { "amp": 2, "ms": 220 },
  "damage": { "kind": "damage", "power": 26, "crit": 0.1 },
  "status": { "id": "burn", "chance": 0.5, "turns": 3 },
  "react": "hit"
}
```

| Field | Required | Values |
|---|---|---|
| `format`, `version` | yes | `"pixel-sprite-skill"`, `1` |
| `id`, `name` | yes | id: lowercase letters, digits, `-` (up to 32); name: 1 to 32 characters |
| `element` | yes | `fire`, `ice`, `electric`, `poison`, `light` or a hex colour: the effect colour (the vfx sheet to use) and the damage number colour |
| `target` | yes | `enemy` (damage), `ally` or `self` (heal) |
| `pose`, `trigger` | yes | `cast` + `release`, or `attack` + `hit` (`release` with `"weapon": "bow"` or `"staff"`) |
| `weapon` | no | `sword`, `staff`, `bow`: the weapon the move needs (lent to a caster without it) |
| `phases` | yes | `windup.frames` (exactly the frames before the trigger: 2 for `cast` and `attack`), `impact.frames` and `recovery.frames` (at least 1 each; together all 4 frames of the pose), `recovery.rest`; every frame 16 to 2000 ms, `rest` 0 to 3000 |
| `projectile` | one of the two | `{ effect: "fireball" \| "arrow", speed: 40..800 px/s }`; needs `trigger: "release"` |
| `effect` | one of the two | `{ id, at, delay, frames }`: `id` any non-projectile effect; `at`: `contact` (where the move connects: the weapon's hit point or where the projectile lands), `target` (target's feet for ground effects, centre otherwise), `self` (caster's feet; ground effects only); `delay` 0 to 2000 ms after the trigger or landing; `frames`: one ms value per effect frame |
| `hitStop` | yes | 0 to 500 ms: everything freezes at the first hit |
| `shake` | yes | `{ amp: 0..8 px, ms: 0..1500 }` from the first hit (off under reduced motion) |
| `damage` | yes | `{ kind: "damage" \| "heal", power: 0..999, crit: 0..1 }`; the amount is split over the hits (the effect's `impact`/`tick` frames, else one hit) |
| `status` | no | `{ id: burn \| freeze \| poison \| stun \| buff, chance: 0..1, turns: 1..9 }` |
| `react` | yes | `hit`, `freeze`, `shock`, `poison`, `heal` (heal moves react with `heal`, damage never does) |
| `sfx` | no | `{ cast?, travel?, impact? }`, each a sound (see [Sound effects](#sound-effects)); `travel` needs a projectile. Without `sfx` the preset plays its element's kit, so presets written before sounds existed stay valid |

Unknown fields, missing references (a pose, effect or status that does not exist), wrong frame counts and out-of-range numbers are refused with the field named: `SE.Skills.validate(preset)` returns the list, the Skill Editor shows it as you type, `--skills` stops on it and `npm test` checks every built-in preset. `SE.Skills.timeline(preset, { travel, dir })` turns a preset into times: phase bounds, caster frames, projectile flight, effect frames, hit times, hit-stop and shake; the Godot mapping uses the same numbers.

To make a skill with an agent or the CLI: copy a preset from `examples/skills.json`, change it, and run `node skills/pixel-sprite-lab/export-sheet.mjs --skills my-skills.json --vfx fire --out out/check`; the export fails with every problem listed until the preset is valid. Or build it in the Skill Editor and use Download JSON. Load JSON there (or Save) puts it in the battle's Skill menu.

### Status effects

`burn`, `freeze`, `poison`, `stun` and `buff` are looping overlays drawn from the body metrics of each size (flames along the sides and feet, an ice shell over the feet with frost on the shoulders, bubbles beside the head and drips, stars circling the head, a ring of light at the feet with rising light), 4 frames in four directions at 32×48 and 24×32, the size of a character frame with the same foot anchor: draw one on top of any character, facing the same way. They are always exported (`status-*.png`, `manifest.status`). What they do in a fight is data too: `tick` (burn 6 %, poison 8 % of max HP at the start of each turn), `skip` (freeze, stun: the turn is lost), `atk` (buff: damage × 1.3). A new status is one entry in `STATUS` in `engine/status.js` (`frames`, `element`, `draw`, the rules, a 5×5 `icon`); sheets, manifest, gallery and battle follow.

### Sound effects

`engine/sfx.js` makes every sound from one small object, in the style of old sound chips:

```json
{ "wave": "noise", "freq": 420, "slide": -24, "attack": 2, "hold": 50, "release": 420, "noise": 1, "filter": 2600, "volume": 0.8 }
```

| Field | Values |
|---|---|
| `wave` | `square`, `saw`, `triangle`, `sine` or `noise` (a random level held for one period of `freq`, so noise has a pitch too) |
| `freq` | 20 to 8000 Hz at the start |
| `slide` | -48 to 48 semitones of pitch change over the whole sound |
| `attack`, `hold`, `release` | ms of linear rise, full level and fall (0 to 1000, 2000, 2000); their sum, 10 to 3000 ms, is the length |
| `noise` | 0 to 1: white noise mixed into the wave |
| `filter` | 100 to 20000 Hz low-pass cutoff |
| `volume` | 0 to 1 |

`SE.Sfx.synth(sound)` returns the same 44.1 kHz samples on every run (the noise uses a fixed seed), and `SE.Sfx.wav(samples)` writes them as 16-bit PCM mono WAV. The page plays these samples, and `--skills` and the editor's Download WAV write them, so what you hear is what `npm test` checks. Each element has a kit (`SE.Sfx.KITS`): fire whoosh and boom, ice chime and clink, electric charge and crack, poison gurgle, light chime, plus slash and arrow for the plain weapon moves. Each status has its own sound in `engine/status.js`. A skill plays `cast` when the wind-up starts, `travel` when the projectile leaves and `impact` on every hit, then the status sound if the status lands. In a fight, burn and poison sound again on each tick, and freeze and stun when they cost a turn.

On the page, sound is **off** until you press a **Sound** button (Arena, Skill Editor or Battle). The choice is remembered in this browser. No audio plays before you click or press a key, even when a remembered "on" is set and autoplay is running, and the volume is low. Reduced motion pauses the animations but does not change the sound setting.

### Battle rules

`engine/battle.js` holds the turn-based rules without drawing, so they run in Node: each round orders the living units by speed; at the start of a unit's turn its statuses tick, a skip status loses the turn and every status counts down; an action rolls the crit, a 0.9 to 1.1 spread, defend (half damage until the unit's next turn), buff and the status chance from one seeded generator, so the same seed and the same choices replay the same fight. An area skill (preset `area`) hits every living unit on the target side, each with its own crit, spread and status roll in unit order, and `Battle.act` returns one result per target in `all` (the first target's result is the top level, so single-target callers are unchanged). The enemy AI heals below 40 % HP (never twice in a row) and otherwise picks a damaging move and, 60 % of the time, the weakest target. The page only animates what these functions return.

### Original sheet effects

Seven sheet effects are our own work (three here, four more in round 5 below), drawn by our own generator `skills/pixel-sprite-lab/fx-forge.mjs` (MIT, like the rest of the tool; no pixelfx code and no NOTICE needed):

| Sheet | Element | Skill | Frames | Why |
|---|---|---|---|---|
| `fireball-blast` | fire | `fireball` | 21, 208×163 | the upgrade of our own explosion (6 frames, 32×32) to the size and life of a sheet effect, on par with pixelfx's `fire-burst` (shown next to it in the gallery): the ball arrives, a white-hot flash, a boiling dome of fire in a saturated heat ramp (white, yellow, orange, red) that cools into a column and cap of smoke lit from below, tongues of flame and small fires left on the ground, sharp sparks on short tails, a ring of dust and stone chips rolling out over the ground, embers and glowing cracks |
| `keris-batik` | `batik` (sogan brown `#a8642f` to mori cream `#f6e7c8`) | `keris` (opt-in) | 12, 57×107 | a warrior's keris thrust-slash: the wavy (luk) blade with pamor lines leaves a trail printed with the parang batik motif (diagonal bands of slanted blades along a dotted soga divider, sized to read at 1:1) that breaks into kawung flowers |
| `wayang-gunungan` | `shadow` (indigo `#5d4a92` to lamp gold `#ffc65e`) | `wayang` (opt-in) | 18, 57×118 | a wizard's shadow spell told as wayang kulit: the blencong lamp lights the screen, the gunungan (kayon) rises, sways, is twirled and falls apart into leaves of shadow |

Why the fireball and not the thunder bolt: the fireball blast had the biggest gap (our explosion is 6 small frames, the skill every class meets first) and shows every technique at once (glow, particles, smoke, dithering). The battle's **Sheet effects** box now plays `fireball-blast` for Fireball and pixelfx's `thunder-strike` for Thunder. The flying ball stays the engine's: a sheet is a one-shot, a looping projectile would be a new kind of sheet.

The keris and wayang skills are **opt-in presets** (`Skills.OPTIN`, also in `skills/pixel-sprite-lab/examples/skills-sheets.json`): not in `Skills.BUILTIN`, so the default battle and `--skills builtin` are unchanged. With the battle's Sheet effects box on, warriors get Keris and wizards get Wayang; their timing (phases, `hitStop`, `shake`, the hit at 200 ms and 950 ms) comes from the preset, as for every skill.

How they are made (`npm run fx-sheets`, no clone needed; `--check` re-renders and compares bytes): each effect is code in `fx-forge.mjs` with a fixed seed (`mulberry32`), so the same seed gives the same bytes. Each frame has three layers: an opaque colour layer of ramp steps with 4×4 ordered dithering between steps, a translucent haze layer (smoke) and an additive light layer (glow) laid over it (the haze blends colours, so smoke is lit from its top and warm from the fire below); they are composited to straight alpha with the same rules as the pixelfx sheets (alpha below 12 dropped, translucent pixels in steps of 8; the fireball uses steps of 24, which keeps its sheet under pixelfx's at the same size). Particles move at 60 Hz (four steps per 15 fps frame). The rhythm is windup, hit, freeze, recovery, with the hit on the registry's frame (`hits` in `engine/vfx-sheet.js`); the last frame is empty and the one before fades. The batik motif is supersampled 3×3 so the parang hooks stay readable at 1:1. Drawing outside the frame throws instead of clipping.

**Technique credits.** The techniques, not code, were learned from [pixelfx](https://github.com/patch-gg/pixelfx) (MIT, by Patch and Hugo Duprez) through its README and authoring notes: an additive light buffer for glow, particle simulation, ordered dithering, seeded randomness, and the windup, hit, freeze, recovery rhythm. All of it is written again in our own code; no pixelfx code was read or copied for these effects, and their shapes, motion and designs are our own. The cultural sources are the Javanese keris and batik (parang, kawung, sogan and mori colours) and wayang kulit (blencong, gunungan).

#### Round 5: meteor rain, flash cut, arrow rain, black hole

Four more original effects, each a move the others lack: a telegraph before an area hit, a caster who moves, a volley from above, and a pull. All four are opt-in presets like keris and wayang (`Skills.OPTIN`, `examples/skills-sheets.json`); with **Sheet effects** on, wizards also get Meteor rain and Black hole, warriors Flash cut and archers Arrow rain.

| Sheet | Element (ramp) | Skill, class | Frames | Staging (preset) |
|---|---|---|---|---|
| `meteor-rain` | `meteor` (`#c64a2a` to `#ffd27a`) | `meteor`, wizard | 21, 111×151, hit frame 9 | `area: { stagger: 200 }`: a shadow spreads and heats where it will land (the telegraph), the meteor drops in steeply on a flame tail, a crown of flame, a ring of fire and dust, bouncing rock chunks and a smoking crater; one per foe, 200 ms apart, a hit-stop and a shake on each |
| `flash-cut` | `flash` (`#3f7fd6` to `#e2f3ff`) | `flashcut`, warrior | 14, 65×57, hits 1, 3, 5, 7 | `multiHit: { count: 4, every: 134 }`, `moves`: the warrior vanishes and blinks to four points around the foe (an afterimage at each), cuts once from each with a 50 ms hit-stop, the four lines of light flare and shatter, then the warrior is home |
| `arrow-rain` | `gale` (`#8a6a3a` to `#e4f1d2`) | `arrowrain`, archer | 18, 72×134, hits 4, 6, 8 | `projectile.path: "up"`, `area: { stagger: 100 }`, `multiHit: { count: 3, every: 134 }`: one arrow shot straight up off the stage bursts high above each foe; then three salvos, one on each hit: three parallel arrows (white barbed head, dark shaft with a light rim that reads on the wall and the floor, pale fletching) fall on one crisp streak, one strikes with a white spark and stays stuck, two stick in the ground within 15 px with a notch and dust (round 5b: 9 arrows in three beats instead of a 12-arrow volley) |
| `black-hole` | `void` (`#5b2d8e` to `#ff8fd8`) | `blackhole`, wizard (finisher) | 28, 142×78, hit frame 17 | `area: { stagger: 0 }`, sheet `at: "group"`, `moves`: once on the middle of the foes; light bends into closing rings, a black disc with a photon edge and a tilted disc of matter grows while dust and sparks spiral in and the foes are pulled 9 px towards it, then it collapses to a point and bursts on all of them at once |

**Why black hole is a wizard finisher.** It is the slowest move (hit at 1470 ms, 2430 ms in all) and the strongest area hit (power 22 on every foe, 25 % stun), so it belongs to the class that already trades speed for power; giving it to the wizard keeps the archer's and the warrior's new moves about speed and position. The preset is class-free: any unit whose skill list names `blackhole` can use it.

**Multi-target.** The battle already had three heroes against three foes, but every skill hit one target. `area` skills now hit every living foe (no target picking in the menu); the page plays a sheet on each target `area.stagger` ms apart, or once on the middle of their feet when the sheet is `at: "group"`, shows each target's numbers, HP, reaction and KO, and puts a hit-stop and a shake on every strike. The timeline (`Skills.timeline`) lists every strike as `{ at, target, hit }` and every stop.

**Choreography.** `moves` in a preset are keyframes `{ at, who, do, x, y, ms }`: the caster `blink`s beside the target (x along the caster's facing: positive is past the target, negative on the caster's side) and goes `home`; targets are `pull`ed x px over ms and go `home`. Each blink leaves a trail on the page (round 5b): three afterimages of the attack pose stepping back along the dash in the sheet element's ramp, the nearest the new spot lightest and most opaque, and a smear of three streaks (shoulder, waist, knee) from the old spot to the new, all fading over 220 ms. In Godot they map to method keys (`FxSheet.key_moves`, see `docs/godot-mapping.md`).

**Stage headroom.** Meteors and the arrow volley start high above their targets, past the old 132 px stage top. While **Sheet effects** is on, the battle stage gets 56 px more wall at the top and everything is drawn 56 px lower; with it off the stage is unchanged (the same frames, byte for byte, as before this change).

**Technique credits (round 5).** Again techniques only, learned from pixelfx's README and authoring notes (MIT, Patch and Hugo Duprez): the additive light buffer, particle simulation at 60 Hz, ordered dithering, seeded randomness and the windup, hit, freeze, recovery rhythm. No pixelfx code or sheet was opened or copied, and none of these four shapes or motions comes from a pixelfx effect. The ideas are genre staples drawn our own way: a meteor shower with a ground shadow as its telegraph, a flash-step duel cut, an archer's volley loosed upwards, a black hole.

#### Level up (1.12, a UI effect)

`level-up` is our own (`fx-forge.mjs`, seed 23, element `gold`: a sheet-only ramp from warm gold to pale cream), 18 frames at 15 fps, 47×92: a ring of gold light flashes at the hero's feet and spreads, a soft column of light and thin streaks rise through the body with motes on a slight sway, then five small four-point stars pop one after another above the head, twinkle and drift up. Mostly translucent glow, so the hero stays visible under it. No text: "Level Up!" is not readable at 1x in a few pixels, so the game writes it. It is a UI effect, not a spell: `skill: null`, `hit: null`, no frame events, `hitStop` 0 and no shake; its anchor goes on the hero's foot anchor and it is drawn over the hero. It is exported only by name (`--fx-sheets level-up`, or in a list); `--fx-sheets all` stays the 14 spell sheets and writes what it did. An export that names it is manifest 1.12.

#### Skill variants and the Lindungi icon (ELYVANE, GDD v0.5 6c)

The GDD's 15 skill variants are an existing effect in another colour (or the same one with other numbers), with no new frames. 13 are sheet effects drawn by `fx-forge.mjs` (registry `VARIANTS` in `engine/vfx-sheet.js`): `tebasan-suci` (slash, gold), `perisai-doa` (heal, gold), `tebasan-darah` (slash, `blood`), `badai-pedang` (flash-cut, `blood`), `rantai-petir` (thunder), `badai-es` (ice spike), `berkah` (heal, `yellow`), `penyucian` (heal, `white`), `doa-bersama` (heal), `hujan-panah-api` (arrow-rain, fire), `tusukan-bayangan` (keris-batik, `purple`), `curi` (the 24x32 slash) and `tarian-bayangan` (wayang-gunungan, `purple`). A variant of one of our sheets is that effect re-drawn with the same seed in the variant's ramp; a variant of an engine effect is its frames facing right, each held `round(ms / 67)` sheet frames (at least one). They take their base's skill, anchor, `at` and hit frames, carry `meta.spriteLab.variant` (`of`, `name`, `class`) and are exported only by name (`--fx-sheets all` and the manifest version are unchanged). Panah Api and Panah Es are projectiles: `vfx.fire` and `vfx.ice` `arrow_<dir>`, already in the default export. `npm test` checks that each variant's opaque pixels are its base's, frame for frame, and that its colour is the GDD's word.

`--icons all` (opt-in, manifest 1.15) writes `icons-skill.png` and `manifest.icons.skill` = `{ sheet, sheetW, sheetH, frameW: 16, frameH: 16, icons: { lindungi: { x, y, w, h } } }`: the Paladin's Lindungi shield (gold rim, blue face, gold cross), drawn over the guarded ally for the round.

#### Equipment and skill tree icons (1.16, ELYVANE GDD v0.5 6 and 7)

`--icons weapon,armor,accessory,node` (opt-in, by name only: `--icons all` stays the 1.15 group `skill`, byte for byte; `all` can be in the list) writes one sheet per group, `icons-<group>.png`, and `manifest.icons[group]` in the shape of `icons.skill`. Drawn by us in `engine/icons-elyvane.js`, one 14×14 pixel map each, shaded and outlined by the engine. The ids are the game's:

| Group | Icons | Ids |
|---|---|---|
| `weapon` | 12 | `pedang_besi`, `pedang_baja`, `pedang_lumut`, `keris_naga`; `tongkat_kayu`, `tongkat_kristal`, `tongkat_akar`, `tongkat_naga`; `busur_kayu`, `busur_tanduk`, `busur_gua`, `busur_taring` (`data/equipment.json`) |
| `armor` | 12 | `zirah_1` to `zirah_4`, `jubah_1` to `jubah_4`, `baju_kulit_1` to `baju_kulit_4`: one cut per class, each tier its own materials and ornament |
| `accessory` | 5 | `jimat_es`, `sabuk_tenaga`, `gunungan_kecil`, `cincin_lumut`, `kalung_taring` |
| `node` | 51 | the 48 nodes of `data/skill_tree.json`, plus `fireball` and `arrow` (start skills two upgrades grow from) and `plus` (a plus sign standing alone, larger than the one on an upgrade and without its plate) |

So 45 different node icons and `plus` (the game's count): the five upgrades (`keris_plus`, `fireball_plus`, `heal_plus`, `arrow_plus`, `racun_pekat`) are their skill's icon with a "+" on a dark plate in the bottom right corner, and `node.lindungi` is `skill.lindungi`. Draw them at whole-number scales with nearest filtering on a dark panel.

#### Desa Watu (1.16, `--village`)

ELYVANE's hub (GDD v0.5 3 and 9), in `engine/village.js`, opt-in. `village-desa-watu.png` is one opaque 480×270 picture: the Penginapan (a joglo inn) on the left, the Toko (a thatched stall) on the right, a split gate (candi bentar) with penjor in front of the volcano, and the village's stone in its checkered cloth. The middle is kept calm because the game's menu covers it. `manifest.village` = `{ id: "desa-watu", name, sheet, w, h, spots }`.

The two villagers are character presets from the existing parts: `npc-penginapan` (Penjaga Penginapan: a bun, kebaya and gold selendang) and `npc-toko` (Penjaga Toko: an udeng, batik shirt and sarong). `npcs-<WxH>/<id>.png` holds the idle pose only (row = direction, 4 frames: rest, breathe, rest, blink) and `manifest.npcs[id]` = `{ name, accent, sizes }` with `sizes` as a character's. Put a villager's anchor on `village.spots[id]`. The two ids are Sprite Lab's proposal; the game has none yet.

#### Battle backdrop Gua Lumut (1.17, `--battle-bg`)

ELYVANE's battle stage (`src/view/battle.tscn`), in `engine/battle-bg.js`, opt-in. `battle-gua-lumut.png` is one opaque 480×270 picture, the same for all three cave floors: the cave kit's temple wall with a dark gate in the middle, the cave's rock and hanging moss above it, and paving in perspective below. Its colours are the kit's (`rock`, `rtop`, `moss`, `damp`, `void`, `floor`), mixed towards `void`, so it stays dark and low in contrast behind foes, HP bars, numbers and effects. The wall ends at y 110 (`floorY`); below it the floor is flat, with nothing standing on it, and moss only at the far sides. Nothing important is drawn behind the turn queue (x 172 to 302, y 3 to 23) or the party rows (from x 194, y 214). `manifest.battleBg` = `{ id: "gua-lumut", name, sheet, w, h, floorY }`.

#### Forest battle backdrops, crit plate and EXP icon (1.24, `--battle-bg-hutan`, `--battle-ui`)

Two opt-in parts; either one makes the export 1.24. `battleBg` (Gua Lumut) is unchanged beside them.

- **Backdrops** (`--battle-bg-hutan`, `engine/battle-bg-hutan.js`): `battle-hutan-tepi.png` and `battle-hutan-gelap.png`, and `manifest.battleBgs[id]`, each shaped and used like `battleBg` (480×270, opaque, `floorY` 110).
  - `hutan-tepi` is the forest's edge by day: the chapter 1 kit's own trees at 1:1 in layers that fade into the light, and pale bare earth with trails to the back and to both sides. Turf, roots and fallen leaves keep clear of the spots where the game puts units.
  - `hutan-gelap` is the finished `hutan-tepi` picture graded darker and cooler, with a little of the kit's glowing moss laid over it. It is not drawn separately, so a change to the day picture carries over.
- **HUD pieces** (`--battle-ui`, `engine/battle-ui.js`): `battle-ui.png` and `manifest.battleUi` `{ sheet, sheetW, sheetH, sprites }`, `sprites[id]` = `{ x, y, w, h }`.
  - `crit_plate` (52×20) is the slanted plate behind a critical hit's number. Centre the number on the centre of its `text` box, given in px from the plate's top left.
  - `exp` (16×16) is the EXP icon, a violet star.

#### Basic skill effects, Koin and potion icons (1.25, `--fx-basic`, `--icons hud`)

Two opt-in parts; either one makes the export 1.25.

- **Basic skill effects** (`--fx-basic`, `fx-dasar.mjs`): new art for ELYVANE's `fireball`, `icespike`, `thunder` and `poisonrain`, drawn at export time and always the same. `manifest.fxBasic` = `{ fps: 20, skills }`, `skills[id][piece]` = `{ at, count, lead?, loopFrom?, back?, front }`.

  | Piece | `at` | What it is |
  |---|---|---|
  | `cast` | `hand` | the element gathering in the hand, 7 frames: the 320 ms wind-up |
  | `fly` (fireball) | `projectile` | the rolling ball (17 px) and the scraps of fire it leaves hanging in the air, at most 1.5 balls behind it, anchor on the ball's centre: 12 frames out of the hand, then a loop of 12 from `loopFrom`. The scraps stay in place at the preset's 150 px/s |
  | `ground` | `target` | everything at the target, anchor on its feet: `lead` frames of warning, the hit on frame `lead`, then the aftermath |
  | `ground_party` (thunder, poisonrain) | `target` | `ground` at 56% width, for a target in the party (they stand 22 px apart) |

  - A layer (`back` behind the units, `front` over them) = `{ sheet, sheetW, sheetH, frameW, frameH, anchor, frames }`, `frames[i]` = `{ x, y, w, h, duration: 50, events? }`. Both layers have `count` frames and run together; an empty layer is left out. No sheet is over 2048 px.
  - The damage is on the front frames: one `impact`, and for poisonrain three `tick`s 100 ms apart. They fall on the presets' own hit times, so no preset changed and a turn is as long as before.
  - Skills that borrow one of these presets (Rantai Petir, Badai Es, Panah Api, Panah Es, Napas Api) are not covered: `vfx`, `fxSheets` and `skills` are the same with and without `--fx-basic`.
  - `icespike` and `fireball` have no narrow version: no foe casts them.
- **Icons** (`--icons hud`, by name only): `icons-hud.png` and `manifest.icons.hud` with `koin` (a gold coin) and `ramuan` (one potion, a red flask), 16×16.

#### Battle frames and the Mage's bolt (1.26, `--battle-poses`)

More frames for the battle stage, on sheets of their own. The character, foe and map sheets are the same with and without the flag, so the battle stance (sword drawn, knees bent) never shows on the map or in the village.

- `manifest.battlePoses` = `{ characters, foes, skillPhases }`. A unit is `{ sheet, sheetW, sheetH, frameW, frameH, anchor, animations, phases }`, with the frame size, anchor and events of its other sheet; a character also has `class`, a foe `size` and, with `--moss`, `moss: { sheet }`.

  | Units | Poses (frames) |
  |---|---|
  | warrior, paladin, berserker | idle 6, attack 7, hurt 4, run 5, home 6, cast 7 |
  | wizard, archmage, priest, archer, hunter | idle 6, attack 7, cast 7, hurt 4 |
  | thief | the archer's, and stab 7 (a knife thrust, the bow on the back), run 5, home 6 |
  | `lendir-lumut` | idle 6, attack 7, run 4, home 4 |
  | `jamur-racun`, `babi-hutan`, `babi-hutan-raja` | idle 6, attack 7, cast 7, run 4, home 4 |

  - Every exported character with one of these classes is in it. The frames are drawn for the mascot of `examples/rpg.json` and `advanced.json`; on other characters big hair or a hat can lose a few pixels at the frame's edge.
  - Characters have every pose in `_left` and `_right`. `home_<dir>` runs towards that side, away from the fight, and faces the enemy again on its last frame. Foes have `_right`, and `home_left`. A foe's hurt and ko stay in `foes[id]`.
  - The attack and stab hit (or release) on frame 3, 200 ms in; the cast releases on frame 3, 320 ms in. `run` lasts 260 ms (characters and foes), `home` 300 ms.
- `phases[pose]` (attack, cast, stab) = the `phases` of a skill preset for these 7 frames. Put them in place of the preset's: every hit, release and turn length stays the same. `skillPhases[skill id][pose]` wins over it (`flashcut`, whose hit frame is held through the four cuts). Units without battle frames keep the preset's own phases.
- **Peluru Sihir** (`magicbolt`, `SE.Skills.BATTLE`), the basic attack of wizard, archmage and priest, comes with the flag: `manifest.skills.magicbolt`, its sounds in `sfx/`, and the effects `magicbolt_<dir>`, `spark` and `flash` as extra rows of the `vfx` sheet `7fd8ff` (no other colour has them). `flash` is not in the preset: play it once at the release event.
- `--battle-poses` without a character with a class or one of these foes is an error (exit 1).
- How a game plays them: [godot-mapping](godot-mapping.md#3d-battle-frames---battle-poses-126).

#### Advanced skill effects (1.27, `--fx-advanced`)

New art for ELYVANE's Badai Es, Rantai Petir, Meteor and Hujan Panah Api (`fx-lanjutan.mjs`), laid out on the feet of the foes that stand. Chapter 1 only: every row of `examples/elyvane-lineups.json` with `"chapter": 1`, each with every set of its foes that can still be standing. Other fights keep the sheet effects `badai-es`, `rantai-petir`, `meteor-rain` and `hujan-panah-api`, which do not change.

- `manifest.fxAdvanced` = `{ index: "fx-advanced.json", fps: 20, sheets, rows }`: how many sheets there are, and the rows they cover. The rest is in the index file, because it is large and only a battle needs it.
- `fx-advanced.json` = `{ fps, pieces, rows }`.
  - `rows["id,id,id"]` (back, middle, front; `calls` = how many at the end are called in by a lone boss) = `{ formations, bolts, leaps }`: `formations["101"]` = the piece suffix for the foes standing, `bolts[i]` for a bolt on foe i, `leaps["i-j"]` for the leap from i to j.
  - `pieces[name]` = `{ skill, at, lead, count, back?, front? }`, a layer = `{ sheet, sheetW, sheetH, frames: [{ x, y, w, h, ox, oy }] }`. `at` is `middle`, `target` or `hand`; frame `lead` is the first hit; a layer with nothing in it is missing.
- The sheets are lossless WebP, at most 2048 px a side, written by `webp.mjs` (no dependency, the same bytes on every computer); a PNG of the same picture is about a third larger.
- They are large (12.5 MB in 237 sheets) and always the same, so they are not in this repository: export them where they are used. Drawing them takes about two minutes.
- `node fx-lanjutan-sheets.mjs --sizes` lists what each piece costs, for every row in the file; `--lineups <file>` takes other rows.
- How a game plays them: [godot-mapping](godot-mapping.md#3e-advanced-skill-effects---fx-advanced-127).

#### Hutan Tepi, the chapter 1 kit (1.18, `--godot --hutan`)

ELYVANE chapter 1 (Desa Watu and the forest around it), in `engine/env-hutan.js`, opt-in and only with `--godot` (else exit 1). `env-hutan-godot.png` + `manifest.env.hutan`, shaped like `env.cave`: `tiles[name] = { item, x, y, w, h, anchor, footprint, animation? }`, `objects`, `animations`, with the same placement rule (top-left at `(col * 16, (row + 1) * 16 - h)`, anchor bottom centre, footprint in tiles, `null` = walkable). Names were agreed with the game:

- `grass_a`, `grass_b`, `grass_flower`: 16x16, walkable; the grass repeats every 16 px, so the grass inside every edge tile joins them.
- `path_*`, `water_*`, `cliff_*` by position, picked from the neighbour cells: `<t>_center` (all four sides the same terrain), `<t>_n|s|w|e` (that side is not), `<t>_corner_outer_<nw|ne|sw|se>` (both those sides are not), `<t>_corner_inner_<d>` (all four sides are, only the diagonal d is not). Path (dirt on grass) is walkable; its edge waves by 1 px and joins across tiles. Water (the river) blocks and loops 4 frames of 180 ms (`animations[name] = { tile, loop, frames }`): sparkles flow south, its bank on the north side shows as earth, the bank and grass do not move. Cliff is the raised ground's rim (blocks; the inside of the raised ground is grass): its south side is a 28 px rock face, so `cliff_s`, `cliff_corner_outer_sw|se` and `cliff_corner_inner_sw|se` are 16x32 with footprint 1x2 (the face reaches up into the cell above, only with rock); the others are 16x16. `cliff_stairs` (16x32, walkable) takes the place of one `cliff_s`.
- Props (outline, transparent background): `tree_rindang` 64x88, `tree_cemara` 40x80, `tree_kelapa` 48x96 (1x1 at the trunk; about twice a 32x48 hero), `bush`, `fence_h`, `fence_v` (1x1), `fence_h_broken` (walkable gap), `well` 32x32 (2x1), `house_darmo` (Mbah Darmo's joglo) and `house_shop` (Pak Kerto's shop) 112x96 (7x2), `house_inn` (Bu Sari's inn) 128x96 (8x2), `hut_laras` (Nyi Laras's hut on stilts) 96x88 (6x2); walls 40 px and doors 32 px, so a 32x48 hero stands as tall as a door: one picture each, footprint on the bottom two rows only, so the roof is drawn over a hero standing behind it (y-sort on the anchor). The buildings stand out like the portfolio village: a shaded right side wall, the eave's shadow on the front wall, window frames with shutters, sills and flower boxes, a stone footing with two steps at the door, corner bushes, and a roof with a lit left slope and a shaded right one under a thick fascia. These were redrawn after the first 1.18 export (Sprite Lab PR #25); the names, sizes and footprints did not change, the pixels and the window light positions (1.20) did.
- Objects with states: `thorn_bush` `{ closed (blocks), cut (walkable) }` (tiles `thorn_bush_closed`, `thorn_bush_cut`) and `bridge_mid` `{ intact (walkable), broken (blocks) }` (tiles `bridge_mid`, `bridge_mid_broken`); `bridge_end_w` and `bridge_end_e` are plain walkable tiles. The bridge runs west to east over water tiles. `bridge_mid_broken` has its middle planks gone (about 12 of its 16 px open, the river seen through the gap), splintered ends and its ropes snapped; the gap is one cell. For a wider break, place `bridge_broken_l` then `bridge_broken_r` (1.21): one gap across two cells, about 18 px of water, the splintered stubs on its outer sides.

`SE.EnvHutan.sampleMap()` lays one 30x17 screen (480x270) out of them; `SE.EnvHutan.TILES` and `OBJECTS` map the game's names to the kit's ids.

#### Lights and chapter 1 objects (1.20, `--godot --hutan --lights`)

`--lights` (only with `--godot --hutan`, else exit 1 and nothing written) adds to `env.hutan`, in the same atlas:

- `street_lamp` 16x48 (1x1), `torch` 16x32 (walkable, 4 frames x 120 ms), `campfire` 32x24 (2x1, 4 frames x 110 ms).
- Objects: `batu_ukir` 32x40 `{ dim, lit }` (2x1; lit: 4 frames x 220 ms, the kawung relief glows jade), `papan` 32x32 `{ blank, posted }` (2x1), `segel_gua` 48x48 `{ sealed, lit }` (both 3x1: in chapter 1 the seal wakes after the boss but the cave stays shut; lit: 4 frames x 240 ms), `lumut` 16x16 `{ glow }` (walkable, 4 frames x 260 ms). An animated state shares its name with its tile (`batu_ukir_lit`), and `tiles[name].animation` is that object animation.
- Light metadata on every tile and object state that has some (absent = none): `lights` `[{ x, y, rx, ry, a, c }]` (px from the frame top-left; an elliptic pool of colour `c`, strength `a`, that the game adds after dark; it may reach past the frame), `panes` `[{ x, y, w, h }]` (glass that stays lit: the house windows, the lamp glass), `smoke` `{ x, y }` (the campfire, the kitchens of `house_darmo` and `house_inn`), `flicker: 1` (the torch and the campfire). The engine notes them while drawing (`cv.shines`, `cv.pane`, `cv.smokeAt`), so they cannot drift from the pixels. Colours: lamp `#ffd98a`, fire `#ffa04a`, Gua Lumut jade `#5fd0b8`.

**The atlas is laid out again:** with `--lights`, `env-hutan-godot.png` is 256x496 instead of 256x376, and most tiles move (their `x`, `y`). Each tile keeps its pixels, `w`, `h`, anchor and footprint (pinned in the tests). Read every rect from the manifest of the same export, and copy the PNG and `manifest.json` together; never pair a 1.20 PNG with a 1.18 manifest or the other way round. Without `--lights` nothing changes. The darkening itself (air colour, pools of light, dither) is the game's: see the portfolio village notes in the stage 23 report.

#### Props for density and ambient sprites (1.21, `--godot --hutan --lights --ambient`)

`--ambient` (only with `--godot --hutan --lights`, else exit 1 and nothing written) adds:

- To `env.hutan`, props to fill the map, with an outline and a soft ground shadow like the others: `bench` 32x16 (2x1), `crate` 16x16 (1x1), `barrel` 16x24 (1x1), `pot` 16x16 (1x1, potted flowers), `woodpile` 32x16 (2x1), `stump` 16x16 (1x1), `rock` 16x16 (1x1), `rock_big` 32x24 (2x1), `rock_mossy` 16x16 (1x1, a boulder under a cap of moss), `rock_standing` 16x24 (1x1, a mossy standing stone for the cells near Batu Ukir), `bridge_broken_l` and `bridge_broken_r` 16x16 (1x1, blocking: side by side, left then right, one wide gap across two cells), `fallen_log` 48x16 (3x1), `flowerbed` 32x32 (2x2), and walkable ground dressing: `mushrooms`, `stepping_stones`, `wildflowers` and `grass_tuft` (16x16, sways: `animations.grass_tuft`, 3 frames x 420 ms).
- Forest trees, sized and placed like `tree_rindang` (1x1 at the trunk): `tree_pakis` 64x88, a tree fern (fibrous trunk, an umbrella of arching fronds) for the forest screens, where Game Designer replaces `tree_kelapa` (the coconut stays in the village, 1 or 2 a screen); and mossy variants for the screens near the moss's source (A2, A3): `tree_pakis_mossy` and `tree_rindang_mossy` 64x88, `tree_cemara_mossy` 40x80.
- `ambient.png` and `manifest.ambient` `{ sheet, sheetW, sheetH, sprites, critters }`, things the game moves about: `sprites[name]` `{ item, w, h, anchor, loop, frames [{ x, y, w, h, duration }] }` for `smoke_puff_s` 5x5, `smoke_puff` 8x8 and `smoke_puff_l` 14x14 (one frame each: rise a puff from a `smoke` point, swap it for the next size as it grows, fade it), `butterfly_pink|gold|blue` 9x7 (wings open and folded, 2 x 110 ms) and `bird` 11x7 (2 x 160 ms); `critters.chicken` and `critters.cat` 16x16 `{ sheet, frameW, frameH, anchor, animations }` with `idle_left|right` (2 frames x 420 ms: the hen pecks, the cat flicks its tail) and `walk_left|right` (4 frames x 140 ms). None blocks or carries a light.

Sizes follow the portfolio village (butterfly 9x7 at 110 ms, grass tuft at 420 ms); critters are 16x16 so a hen or a cat stands a third of a 32x48 hero. With `--ambient` the atlas is laid out again (256x592), and most tiles move once more, with the same pixels, sizes, anchors and footprints: as with 1.20, read the rects from the manifest and copy the PNG and the manifest together. Without `--ambient` the 1.20 export is unchanged.

#### Chapter 1 villagers and Si Belang (1.22, `--npcs`)

`--npcs` (with or without the other flags) adds the villagers of ELYVANE chapter 1, from the existing character parts:

- `manifest.villagers[id]` `{ name, role, accent, sizes }`:
  - `mbah-darmo` (kepala desa: white buzz hair, batik, udeng and round glasses);
  - `pak-wiryo` (tukang kayu: shirt, cargo trousers, boots, a sling bag);
  - `nyi-laras` (pemburu: the Hunter's caping hat, bow and quiver, a vest and a scarf);
  - `tole` (anak desa: a red tee and shorts).
- Each size is shaped like a character's: sheet `villagers-<WxH>/<id>.png`, `frameW`, `frameH`, `anchor`, and only the poses idle and walk. The rows are `idle_down|up|left|right`, then `walk_down|up|left|right`, with looping animations of the same names.
- Tole is a child. His 32x48 frames hold the 24x32 body on the same foot anchor, so he stands about two thirds as tall as the grown-ups.
- `manifest.animals["si-belang"]`: Tole's goat, 24x24, anchor (12, 22) on its hooves' last row, sheet `animals/si-belang.png`. It has the same eight animations: idle in 2 frames x 420 ms (chewing, a tail flick) and walk in 4 frames x 140 ms.

`--village` (1.16) and its `npcs` are unchanged beside it. Each frame is the character's render (Tole's large frames excepted), and each goat frame is its item's render.

#### Chapter 1 P2: portraits, the boss on the map, its moss (1.23)

ELYVANE chapter 1's second-priority assets. Each part is opt-in, and any one of them makes the export 1.23:

- **Portraits** (`--portraits`): `portraits.png` and `manifest.portraits` `{ sheet, sheetW, sheetH, size: 48, faces }`. `faces[id]` is `{ name, x, y, w: 48, h: 48 }`, one cell per exported character in `manifest.characters` order, then one per villager with `--npcs`; `--portraits id,id` keeps only those (in that same order; an unknown id is refused), so a game can leave out the demo characters (Robin and Sam Lee in `examples/rpg.json` are not ELYVANE's cast).
  - A face is the head and shoulders of the character's own 32x48 `idle_down` frame 0 (24x24 from x 4, y 1), doubled with Scale2x. Scale2x adds no colour and keeps the outline round, so the face matches the character's 32x48 render.
  - The face stands on a plate in its class colour (warrior red, wizard blue, archer green, anything else grey; a 1 px lighter edge, the corners cut), drawn only where the figure is transparent. ELYVANE's Warrior, Mage and Archer all wear Farhan's look, so the plate is what tells the class apart in the dialogue box.
  - Limits of the fixed crop: a wide hat brim (Nyi Laras's and Sam Lee's caping) is cut at the cell's sides, and a weapon or a bow tip held high can show in a corner. Tole's face comes from the 32x48 (grown-up) render of his preset, not from his small map body, so it holds a few colours his map sprite does not.
  - Every face needs its own id: a `--chars` character whose id is a villager's (`mbah-darmo`, `pak-wiryo`, `nyi-laras`, `tole`) is refused with `--npcs --portraits`.
  - With ELYVANE's `examples/rpg.json`, the three heroes are `farhan-warrior`, `farhan-wizard` and `farhan-archer` (the dialogue's Warrior, Mage and Archer). The villagers are Mbah Darmo, Pak Wiryo, Nyi Laras and Tole.
- **The boss on the map** (`--map-foes ...,babi-hutan-raja`): the Babi Hutan Raja walks like the Babi Hutan (idle and walk, four directions) at its own 64x40, its gold crown drawn in the front and back views too. `builtin` and `chapter1` may stand in a comma list (`chapter1,babi-hutan-raja`). `--map-foes builtin` and `--map-foes chapter1` stay without the boss; name it to add it.
- **The moss** (`--moss`, needs `babi-hutan-raja` in `--foes` or `--map-foes`): the glowing moss on the boss's back (green lumps with jade glow points) as its own layer.
  - Each of its sheets (battle `foes-64x40/babi-hutan-raja.png`, map `map-foes/babi-hutan-raja.png`) gets `<sheet>-moss.png` beside it, the same size and frame rects, with only the moss (and the body pixels it covers).
  - The entry carries `moss: { sheet }`. Draw frame i of it over frame i of the body.
  - Hide it when the boss is beaten and the moss falls (GDD chapter 1, S6). The body sheets are the same as without `--moss`.



Two new original effects go with the ultimates `cahaya` (Cahaya Penghakiman, Paladin) and `kebangkitan` (Kebangkitan, Priest), opt-in presets in `examples/skills-elyvane.json` (`SE.Skills.ELYVANE`): `pilar-cahaya`, a gold seal on the ground under each foe that a column of light shoots up out of (impact on frame 8), and `sinar-turun`, a white halo high above each ally and a ray that comes down to the feet (heal ticks on frames 10 and 11, the preset's two). Both are named only, like the variants; export them with their presets, e.g. `--skills skills/pixel-sprite-lab/examples/skills-elyvane.json --fx-sheets pilar-cahaya,sinar-turun`. In Battle, with "Sheet effects" on, warriors also know `cahaya` and wizards `kebangkitan`. Reviving a KO ally is the game's logic, not a preset field.

### Foes (non-human enemies)

`--foes builtin` (or a file of `"pixel-sprite-foe"` v1 presets: one object or an array; `examples/foes.json` holds the built-ins) adds non-human foes to the export: one sheet each at `foes-<WxH>/<id>.png` and `manifest.foes`. The page `foes.html` shows them live. A preset picks a **family**, its colours, a few parts and a frame size; the engine draws it native at that size (never scaled), facing right only, on the same material canvas as the characters (ramps, outline, AO, floor shadow), so every pixel is still one ramp step of a material. Animation is procedural: rigid parts whose size and place change per frame (squash and stretch, bob, lean, sway), not a limb rig.

```json
{ "format": "pixel-sprite-foe", "version": 1, "id": "babi-hutan", "name": "Babi Hutan", "family": "quadruped", "size": "48x32",
  "element": "#8a5a3a", "colors": { "body": "#6e4a32", "snout": "#c08a78", "mane": "#33231c", "tusk": "#f1e6cc", "hoof": "#2e2228", "eye": "#e0a040" },
  "parts": { "tusks": "short", "mane": "ridge" }, "stats": { "hp": 60, "spd": 9 }, "poses": ["idle", "attack", "hurt", "ko"], "skills": ["seruduk"] }
```

| Field | Values |
|---|---|
| `family` | `blob` (colours `body`, `belly`, `accent`, `eye`; parts `cap` `none`/`dome` (a mushroom), `tuft` `none`/`moss`, `spots` 0 to 6; at least 24×20, see `size`) or `quadruped` (colours `body`, `snout`, `mane`, `tusk`, `hoof`, `eye`; parts `tusks` `short`/`long`/`great`, `mane` `ridge`/`crest`, `crown` `none`/`gold`, `scar` `none`/`eye`, `moss` `none`/`glow` (glowing moss on the back); at least 40×28, see `size`), `flyer` (colours `body`, `wing`, `belly`, `fang`, `eye`; no parts; hovers above its shadow in idle, attack and hurt and falls to the floor on ko; at least 28×28, see `size`), `golem` (colours `body`, `moss`, `glow`; parts `relief` `kawung`/`plain` (carved temple relief: a kawung medallion and a tumpal band that light up in `glow` when it casts), `moss` `none`/`patch`; at least 40×40, see `size`) or `serpent` (round A3, a crowned cave dragon for a boss: colours `body`, `belly`, `accent` (crown, whiskers), `fin`, `fang`, `gem`, `eye`; no parts; a coiled body with belly plates and dorsal fins, a horned head with a curled lip, a crown and whiskers; its cast breathes fire from the mouth; at least 64×56, see `size`; the only family with a `phase2` pose) |
| `size` | `"WxH"`, 16 to 96 each, no leading zeros; one size per foe. Every pose the preset lists must fit its size: the validator draws them (a boss in both phases: its `_p2` rows and the `phase2` transition too) and refuses a `size` where a frame reaches the frame edge, naming the pose and frame. The family minimum alone is not enough, and a larger size is not always safer: whether a frame fits depends on the width and height together and on which poses are listed. Examples from the validator: a slime fits at 32×22 and 36×96 but not at 35×96 (hurt); a mushroom needs height 30 at any width; a quadruped fits at 46×32, 48×30, 52×28 and most even widths from 52 up, but not at odd widths such as 53×40 (attack), and with a `cast` pose also not at 60×28 or 96×28; a flyer fits at 30×28 and 32×32 but not 28×28, 31×32 or 32×36 (attack); a golem has no simple minimum, the validator decides: 40×42, 42×42, 48×48, 54×48 and 96×96 fit, 40×43, 40×48, 47×48, 49×48 and 51×42 do not; the serpent boss fits at 96×80, 80×75 or 86×75 but not at 64×56 (idle frame 2), 80×64 or 80×72 (idle in phase 2, frame 2: the flames round its lit crown reach higher than phase 1). Try the size and read the error, which names the pose and frame. The anchor is the bottom centre of the feet (`x = W/2`, `y = H - 2`), on the characters' floor line |
| `element` | an element name or `#hex`, as in skill presets |
| `stats` | optional `{ hp, spd }`, copied to the manifest; the damage (power) lives in the foe's skill |
| `poses` | from `idle` (4 frames, loop), `attack` (4, `hit` on frame 2), `cast` (4, `release` on frame 2), `hurt` (3), `ko` (4, held on its last frame); `idle`, `hurt` and `ko` are required; a flyer has no `cast` (listing it is refused at that `poses` entry). `phase2` (serpent only, a two-phase boss) adds a phase-2 copy of every other listed pose (`<pose>_p2`: the same motion with the crown alight, a ring of flame pixels round it, sparks and flame-tipped fins) and the one-shot transition `phase2` (4 frames: 220, 180, 320, 420 ms, held on its last frame: the head dips, rears and roars as the crown lights). Attack, cast, hurt and ko keep the character timings, so one skill preset fits heroes and foes |
| `skills` | 1 to 4 skill preset ids; each skill's pose must be in `poses` |

A mistake stops the export with the field named, e.g. `skills[0]: semburan-spora uses the cast pose, which poses does not list`.

| Foe (GDD v0.2) | Family, size | HP, speed | Skill (`SE.Foes.SKILLS`) |
|---|---|---|---|
| `lendir-lumut` Lendir Lumut | blob with moss, 32×24 | 30, 8 | `tabrak`: blink to the target, hit (power 6), home |
| `jamur-racun` Jamur Racun | blob with a spotted cap, 32×32, no attack pose | 35, 7 | `semburan-spora`: cast, a poison rain tinted like the spores (power 4, poison 100 %, 3 turns) |
| `babi-hutan` Babi Hutan | quadruped, 48×32 | 60, 9 | `seruduk`: blink, charge (power 14, stun 25 %), home |
| `babi-hutan-raja` Babi Hutan Raja (elite) | quadruped, 64×40, drawn native; boss markers that change the head's silhouette: great tusks hooked up over the snout and a small gold crown, plus a crest | 160, 11 | `seruduk-raja`: as Seruduk, power 18, stun 40 %; `raungan`: a roar in its attack pose (it has no cast) that gives itself and every living ally `buff` for 2 turns (`target: "ally"`, `area`; one `home` move keeps it in place) |
| `kelelawar-gua` Kelelawar Gua | flyer, 32×32: wide membrane wings with finger bones, small body, orange eyes and fangs; hovers, attack is a dive, ko falls to the floor | 28, 15 | `gigitan`: blink, bite (power 7), home. The GDD's 50 % lifesteal is not in the preset (v1 has no drain field): the game's logic adds it |
| `naga-gua` Naga Gua (boss, two phases) | serpent, 96×80, drawn native: deep blue (`#34508a`) coils, cream belly plates, red fins, a gold crown with a red gem, horns and whiskers; phase 2 at half HP lights the crown | 400, 10 (13 in phase 2) | `gigitan-naga`: blink, bite (power 20), home; `napas-api`: cast, fire breath from the mouth, an explosion on every hero (`area`, power 12, burn 50 %, 3 turns) |
| `golem-batu-candi` Golem Batu Candi | golem, 48×48: stacked andesite blocks under a two-tier candi roof, carved kawung relief and tumpal band, moss; cast lights the relief, ko crumbles to a mound | 90, 5 | `hantam`: blink, slam (power 12), home; `kulit-batu`: cast, `buff` on itself for 3 turns (`target: "self"`, a heal of power 0 that the battle rounds up to 1 HP) |

The foe skills are plain `"pixel-sprite-skill"` v1 presets that use existing effects (`slash` with `moves` blink and home, `poisonrain`, `heal`); they are not built-in, so `examples/skills.json` is unchanged, and `--foes` copies them into `manifest.skills` (and their sounds into `manifest.sfx`). Not in the presets, for the game's logic: Gigitan's lifesteal and the boss's summon. The boss's phase 2 is not a preset field either: the preset only lists the `phase2` pose; when it starts and the speed it moves to are `SE.Foes.PHASE2` (`naga-gua`: at 50 % HP, spd 13, summons two `lendir-lumut`), a reference for the game.

**In the RPG Kit battle.** The battle's **Enemies** menu (or `rpg.html?foes=<id>`) swaps Theo, Zara and Ezra for a foe line-up from the GDD (`SE.Foes.ROSTERS`: 3 Lendir Lumut; 2 Kelelawar Gua + Jamur Racun; Babi Hutan + 2 Lendir; Golem Batu Candi; Golem + Jamur Racun; the elite Babi Hutan Raja + 2 Kelelawar; the boss Naga Gua alone; Naga Gua in phase 2 with the 2 Lendir it summons). Off by default: with the menu on Heroes the battle draws exactly as before. Foes stand on the left, facing right as drawn (never mirrored), each where `SE.Foes.place` puts it: one foe takes the middle slot, two the outer ones, three all of them with the widest in the middle (a back foe moves right when a wide middle foe would cover it, and any foe moves right until its frame clears the stage's left edge). A boss (a frame wider than 64 px, Naga Gua) always takes the middle slot; the foes with it stand in the gap in front of it, on the front and back rows, 25 px clear of its frame (`SE.Foes.BOSS_GAP`: room for a hero striking the boss in melee, so that hero stands on none of them). When the boss falls to half its HP (from a hit, or from a burn or poison tick at the start of its own turn) it enters phase 2 once that HP is shown, and nothing acts until the transition is over, the boss's own turn included: a big PHASE 2 number and a caption, the `phase2` pose, then its `_p2` poses (its afterimages and its turn-order head too), and spd 13 from the next round. The Naga Gua phase 2 line-up starts there: the boss at half HP, lit, with two Lendir (a preview of the summon, which stays the game's logic). Effects land on a foe's `center`, damage numbers and status icons sit above its `top`, and a melee strike stops by the target's half width. A foe's charge (its `moves` blink) stops where `SE.Foes.strikeX` says: no nearer than the preset's blink, far enough that the front of its hit frame stays 2 px short of the target's body, and further back while its frame would cover 8 or more rows of another living hero (so the golem's Hantam on the back hero no longer covers the middle one). A foe wider than 32 px leaves a lighter trail (`SE.Foes.trail`: one faint afterimage and three thin streaks round its centre instead of three afterimages and streaks at a character's height); heroes and narrow foes keep the trail above. A status on a foe shows as a pulsing tint in the status colour plus its icon over the foe, and the status overlay (flames, frost, bubbles, stars, the buff ring) drawn round the foe's own box from its marks (`SE.Status.render(id, { marks })`), so it fits a 32×24 slime and the 96×80 boss alike. Damage numbers above a tall foe stay on the stage. The foes page shows every line-up on a small battle stage; a click opens it in the battle.

### Dungeon map (cave kit and map walk)

Two opt-in exports for a top-down 3/4 dungeon map (ELYVANE GDD v0.4: 16×16 tiles, 16×32 walls, 32×48 characters, one room = one screen). Neither changes the default export: without them `env.png`, every other sheet and the manifest stay byte for byte as before, and the manifest stays 1.8. The page `map.html` shows both live, with a sample room.

`--env cave` writes `env-cave.png` and `manifest.envKits.cave`, the **Gua Lumut** kit (`engine/env-cave.js`, 26 items from 9 drawings). Items are built like `env` items (frames, anchor, footprint) and add `side` and `state`. Tiles have no outline and join edge to edge; every pixel is one ramp step of a cave material.

| Items | Size | Blocks | Notes |
|---|---|---|---|
| `cave_floor_a`, `cave_floor_b` | 16×16 | no | stone floor; b has moss in the joints. The joints cross every edge at the same place, so a and b mix freely |
| `cave_wall_up` | 16×32 | 1×2 | the north wall, whose face shows: a 5 px rock top, three courses of stone, a damp foot with moss |
| `cave_wall_down`, `_left`, `_right` | 16×16 | 1×1 | the south, west and east walls seen from above, with a lit lip on the side that faces the room |
| `cave_corner_in_up_left`, `_up_right` | 16×32 | 1×2 | inner (concave) corners where a side wall meets the north wall |
| `cave_corner_in_down_left`, `_down_right` | 16×16 | 1×1 | inner corners where a side wall meets the south wall |
| `cave_corner_out_up_left`, `_up_right` | 16×16 | 1×1 | outer (convex) top corners of a rock or a wall end (lip on the top and the outer side) |
| `cave_corner_out_down_left`, `_down_right` | 16×32 | 1×2 | the face under them; up_left + up_right over down_left + down_right is a 2×3 rock |
| `cave_door_<side>_<state>` | up 32×32, down 32×16, left/right 16×32 | open: no; closed, sealed: all | sides `up`, `down`, `left`, `right`; states `open`, `closed`, `sealed`. The north door has a stepped candi frame; the others are gaps in the wall band with the door seen from above. Sealed: a glowing kawung seal and rajah lines, 4 frames that loop (260 ms) |

Placement: draw an item with its top-left at `(col * 16, (row + 1) * 16 - h)`, where `col` is its leftmost tile and `row` its bottom tile. `anchor` is the bottom centre (y-sort on it); `footprint` `{ w, h }` is the tiles that block walking, with its bottom row on `row`, from `col`; `null` is walkable. `SE.EnvCave.sampleRoom()` is the 12×8 sample room of the page.

`--map-foes builtin` (or a comma list of foe ids) writes `map-foes/<id>.png` and `manifest.mapFoes`, the walk on the map of a roaming foe (`engine/foes-map.js`). `builtin` is `lendir-lumut`, as since 1.10; `chapter1` (manifest 1.19) is ELYVANE chapter 1's `jamur-racun` and `babi-hutan`, and the three names can be mixed in a list (so can the boss `babi-hutan-raja` since 1.23; Kelelawar Gua has no map walk). The Lendir is the battle slime itself, drawn by the same code at the same 32×24 frame: two tiles wide beside a 32×48 leader, so the player knows what they will fight (the GDD rules out separate 16–24 px map sprites). Directions `down` (face), `up` (back, moss only), `left`, `right` (the face turns, the light stays top left); animations `idle_<dir>` (2 frames, 320 ms) and `walk_<dir>` (one hop per cycle: squash, take off, top 4 px up, land; 110, 90, 120, 140 ms), all looping. The battle sheets do not change.

Chapter 1 (1.19, `--map-foes chapter1`, `conventions.mapWalk`): Jamur Racun (32×32) is drawn by the blob family too and hops the same way (its cap flatter on landing); its face moves like the slime's and `up` shows the back of the stem. Babi Hutan (48×32, three tiles wide, two high) trots one stride per 460 ms cycle: `right` is the battle side view and `left` the same plan mirrored, so the light stays top left (not a pixel flip); `down` is a front view (snout disc, both eyes under angry brows, both tusks) and `up` a back view (rump, tail, the ridge's bristles, ear tips), a diagonal pair of hooves lifted per step. Same anchor rule (bottom centre, `y = h - 2`), the same soft ground shadow, and `--godot` / `--body` give them `footprint` / `body` like the Lendir. An export without them stays what it was, byte for byte.

`--body` (only with `--godot --map-foes`, else exit 1 and nothing written; manifest 1.14) adds `manifest.mapFoes[id].body`, the box whose touch starts a fight (GDD v0.5 section 11; `footprint` stays the box that is hit, stops at walls and keeps foes apart): `{ x, y, w, h }` px from the frame's top-left with the same anchor, the bounding box of the opaque pixels (alpha 255, so not the soft ground shadow) of all the idle frames, the four directions together. It is the measured box, not shrunk: a game that wants a tighter touch shrinks it itself. Lendir Lumut 32×24: `{ x: 4, y: 6, w: 24, h: 17 }` (anchor 16, 22). Without `--body` nothing changes.

The leaders' swing on the map (GDD 4b) is the existing `attack_<dir>` of the 32×48 character sheets, in all four directions for every class; `npm test` checks it for the warrior, wizard and archer of `examples/rpg.json`.

### Godot export (`--godot`, round B; `--floors`, 1.12)

`--godot` (opt-in, manifest 1.11) adds what a Godot 4 game needs to load the export folder at run time as `res://assets/sprite_lab/`: PNG and JSON only, no `.tres`, `.tscn`, TileSet, autotile, plugin or import step beyond the PNGs. The game builds `SpriteFrames` itself (ELYVANE: `src/view/sprite_lab.gd`, `AtlasTexture` per frame at 10 fps, a frame lasting `duration / 100`). Without `--godot` none of this is written, and every file the exporter wrote before is the same, byte for byte. The one change outside `--godot`: `--fx-sheets` now also writes `fx-sheets/<id>.json` (the repo's sheet JSON plus `meta.spriteLab.at`) next to each sheet PNG. The command the game syncs with:

    node skills/pixel-sprite-lab/export-sheet.mjs --chars skills/pixel-sprite-lab/examples/rpg.json --skills <presets.json> --fx-sheets all \
      --foes builtin --map-foes builtin --godot --out <game>/assets/sprite_lab

It adds:

- `env-cave-godot.png` and `manifest.env.cave`: the cave kit by the names the game uses, packed with the new rock and objects in one atlas. `tiles[name]` = `{ item, x, y, w, h, anchor, footprint, animation? }` (frame 0; `footprint` in tiles as in `envKits`, `null` walkable). The names: `floor_a`, `floor_b`, `wall_straight_<n|s|w|e>`, `wall_corner_outer_<nw|ne|sw|se>`, `wall_corner_inner_<nw|ne|sw|se>`, `door_<up|down|left|right>_<open|closed|sealed>` and `rock`. They are the P1a items (n = `up`, nw = `up_left`, ...; outer nw/ne are the 16×16 tops, sw/se the 16×32 faces under them) plus `rock`, a new 16×32 mossy temple stone that blocks 1×2 tiles (the template's `o`). `objects[name]` = `{ frameW, frameH, anchor, states: { <state>: { animation, footprint } } }` for `door_up`, `door_down`, `door_left`, `door_right` (`open` walkable, `closed`, `sealed` looping its 4-frame pulse), `chest` and `chest_relic` (`closed`; `open` = 3 frames, 100, 100, 200 ms, held on the last) and `campfire` (`lit`, 4 frames looping). `animations["<object>_<state>"]` = `{ object, state, loop, hold?, frames }` on `env.cave.sheet`, so the game's `frames_of(manifest.env.cave)` builds one `SpriteFrames` with all of them; a door tile has the name of its animation. A still frame lasts 100 ms. The chests and the campfire are new drawings in the P1a style (outlined props on the 16 px grid, the kit's ramps plus fire and flame for the campfire).
- `status-icons.png` and `manifest.status.icons`: `{ sheet, sheetW, sheetH, frameW: 7, frameH: 7, icons: { <status>: { x, y, w, h } } }`.
- `manifest.mapFoes[id].footprint`: the collision box `{ x, y, w, h }` in px from the frame's top-left, on the feet (3/4 of the frame wide, 2/3 high, bottom on the anchor row; the Lendir 32×24: 24×16 at 4, 7).
- `manifest.fxSheets[id].at` on every sheet: `ground` (on the target's feet, the default), `contact` (`keris-batik`, `hit-spark`: the weapon's contact point) or `group` (`black-hole`). The copied `fx-sheets/<id>.json` carry it as `meta.spriteLab.at` with or without `--godot`.
- an effect sheet for the element of every skill in the export (built-in names as themselves, a hex element `#9a6ae0` as `--vfx 9a6ae0=#9a6ae0` would write it), the foes' skills included, so `vfx_name(element)` always finds one. This happens even with `--vfx none`, and a hex element is written under its hex name even when `--vfx` already gave the same colour another name (`--vfx arcane=#9a6ae0` plus a `#9a6ae0` skill writes both `arcane` and `9a6ae0`), because `vfx_name` looks the hex name up.
- `manifest.godot`: `{ root: "res://assets/sprite_lab/", fps: 10, textureFilter: "nearest" }`.

`--floors` (only with `--godot`; alone it stops with `Error: --floors needs --godot`, exit 1, nothing written) adds the 3-floor adventure of GDD v0.5 and makes the manifest 1.12. Without it the `--godot` export is the 1.11 one, byte for byte:

- **Stairs down** (a beaten boss room becomes stairs): tiles `stairs_down` (still) and `stairs_down_glow` (4 frames looping, 160, 120, 160, 120 ms: gold motes rise from the dark and the kawung on the rim pulses, for the moment the stairs open) and the object `stairs_down` (states `still`, `glow`; animations `stairs_down_still`, `stairs_down_glow`). 32×32 (2×2 tiles), drawn like the cave floor (no outline, the kit's ramps): a temple-stone rim on the west, north and east, five treads going down to the north, darker each step, into the dark at the foot of the inner wall; the south side is level with the floor. Walkable: `footprint: null`; the game moves the party down a floor when it steps on it. They are packed in their own strip **below** the 1.11 atlas, so `env-cave-godot.png` keeps every 1.11 rect where it was (`npm test` compares the top of the atlas byte for byte) and `env-cave.png` (`--env cave`) does not change.
- `manifest.foes[id].sizes[WxH].footprint`: a collision box `{ x, y, w, h }` in px from the frame's top-left for a foe standing on the map (a floor boss in its room, a guard): as wide as the opaque pixels of its idle frame 0, a third of their height, bottom on the anchor row. Golem Penjaga 64×64: `{ x: 4, y: 43, w: 57, h: 20 }`, Babi Hutan Raja 64×40: `{ x: 4, y: 28, w: 55, h: 11 }`.
- `manifest.godot.floors: true` and `conventions.floors`.

**Floor bosses** (GDD v0.5): floor 1 `golem-penjaga`, floor 2 `babi-hutan-raja`, floor 3 `naga-gua` (`SE.Foes.FLOOR_BOSSES`). Golem Penjaga is new: the temple golem drawn at 64×64 instead of 48×48 (the golem scales from its 48×48 plan), darker stone, gold eyes (its carvings light up gold when it casts), and a gilded candi roof (the golem's new part `crown: "gold"`); HP 200, spd 6, skills `hantam` and `kulit-batu`. It is kept out of `--foes builtin` (and the battle and bestiary) and exported by id: `--foes builtin,golem-penjaga` (a comma list of built-in ids and `builtin`; anything else is read as a file), which makes the manifest 1.12. Babi Hutan Raja is the built-in elite boar as it is (64×40 against the boar's 48×32, great tusks, a crest and a gold crown), so its sheet stays byte for byte what it was; the Naga Gua too. The game maps each floor's boss to one of these ids.

Characters (18 poses × 4 directions, `<pose>_<dir>`), foes (the boss Naga Gua: 96×80, 11 animations with `_p2` and `phase2_right`) and map foes (`idle_<dir>`, `walk_<dir>`) need nothing new: every sized entry already has `sheet`, `frameW`, `frameH`, `anchor` and `animations` with frames in ms, which `npm test` checks as the importer reads them.

### Sheet effects (pixelfx)

Big one-shot spell effects can come from [pixelfx](https://github.com/patch-gg/pixelfx) (MIT, by Patch and Hugo Duprez) as **rendered sheets**: the repository holds only the PNG + JSON in `skills/pixel-sprite-lab/fx-sheets/` and the script that renders them, no pixelfx code and no font. The engine stays the source for characters, small effects, effects on the body, the status overlays and every skill on the RPG Kit page; a sheet effect is opt-in (`--fx-sheets`, the page's Sheet effects gallery, and the battle's **Sheet effects** box).

| Sheet | pixelfx effect | Element | Suits | Why |
|---|---|---|---|---|
| `fire-burst` | `explosions/small-explosion` | fire | `fireball` | the blast where a fireball lands: flash, fire puffs, debris, smoke |
| `fire-ring` | `fire/fire-ring` | fire | none | a ring of flame around the target; its two hits come from pixelfx's act timing |
| `ice-fall` | `ice/icicle-fall` | ice | `icespike` | an icicle drops on the target and shatters |
| `thunder-strike` | `lightning/lightning-strike` | electric | `thunder` | a bolt from the sky with a ground flash and sparks |
| `acid-splash` | `nature/acid-splash` | poison | `poisonrain` | a drop that bursts into a bubbling pool: three ticks |
| `heal-pillar` | `holy/holy-pillar` | light | `heal` | a pillar of light with a ground ring on the caster |
| `hit-spark` | `impacts/hit-spark` | `#d3dae3` | `slash` | sparks and a flash at a weapon's contact point |

They were picked from about 160 pixelfx effects that suit a JRPG, one per element skill plus a generic hit and one effect with act data. Left out: effects drawn on pixelfx's own dummy body (`holy/heal`, status effects), effects with extra colours our ramp cannot reach (the pink mushroom of `spore-burst`, the flower of `healing-bloom`) and screen-sized ones.

How they are made (`npm run fx-sheets -- --pixelfx <clone>`, `scripts/render-fx-sheets.mjs`): the script runs pixelfx's own `tools/render.mjs` from a clone you point it at, pinned to commit `5294518`, nothing installed. Each effect is drawn with our element ramp plus white as its palette, at **15 fps**, **1:1** (no scaling), facing right (mirror for left; side view only). The output is then adapted: straight alpha (pixelfx's sheet writer premultiplies, which leaves a dark fringe), alpha below 12 dropped and translucent pixels in steps of 8, colours far from every ramp hue (pixelfx's own smoke ramp) turned grey, cut to a turn's length (0.6 to 1.6 s) with the last two frames fading out, cropped to the pixels used, and the hits written as frame events: from pixelfx's `act.hits` where the effect has them (`fire-ring`), otherwise on the frames named in the registry (`engine/vfx-sheet.js`). `--check` re-renders and compares bytes with the committed sheets.

**Timing stays with the skill preset**: line the sheet's first `impact`/`tick` frame up with the preset's first hit; the preset's `hitStop` and `shake` win over the sheet's suggestions; pixelfx's poses are not used. Sheets hold alpha and glow, so they have their own rules in `npm test` (below) instead of the palette rule for characters, which is unchanged. Godot: `docs/godot-mapping.md` section 3b and the tested importer `docs/godot/fx_sheet.gd`.

### Real-time frames (ELYVANE prototype)

Frames for ELYVANE's real-time prototype, drawn for its phases (wind-up, blow, recovery) instead of the turn-based poses. They are **not** in the exporter, the pages or `manifest.json`: load `engine/rt.js` and then `engine/rt-foes.js` after `engine/node-load.cjs`.

- Hero: `SE.renderCharacter(ch, { rt: true, pose, dir, frame })`, class `warrior` only. Poses `idle`, `run`, `light1` to `light3`, `heavy`, `spin`, `thrust`, `riposte` (the counter after a perfect dodge), `pull` and `slam` (combo finishers: the sword hooks the small foes in; two hands drive it into the floor), `dodge`, `parry`, `cast`, `hurt`, `die` (`SE.RT.WARRIOR.side`, `.down`, `.up`). `SE.RT.slash(pose, f)` draws the sweep of a blow and `SE.RT.dust(dir, f)` the dust of a step, each a sheet of its own. `SE.RT.crack(f)` is the cracked floor of `slam`: one row, drawn under the figures and never turned, its rim on the edge of the area hit (`SE.RT.CRACK`: radius 46, centre 24 px ahead); it refuses a frame outside 0 to 7.
- Foes: `SE.RT.slime`, `SE.RT.fungus`, `SE.RT.boar`, `SE.RT.elder` (the Babi Taring Tua, on the poses and times of `.BOAR`) and `SE.RT.king` `(pose, dir, frame)`, with their poses and times in `SE.RT.SLIME`, `.FUNGUS`, `.BOAR` and `.KING`. The Raja is drawn without his moss; `SE.RT.kingMoss(pose, dir, frame)` is the moss as a layer of the same size. `SE.RT.flakes(dir, frame)` is that moss falling off his back, once, in 0.4 s (`SE.RT.FLAKES`): the Raja's own frame and anchor, drawn over him as his moss layer goes out; the entry `serpihan` stands beside his `actions`.
- Jamur Racun's effects: `SE.RT.spore(f)` is the thrown spore (`SE.RT.SPORE`, a loop around its centre). It leaves the crown in frame `off` of `toss`, half way through the wind-up, and lands when the mark is full; the sheet's entry `spora` has that moment and place as `lepas`. `SE.RT.pool(f)` is the poison pool on the floor (`SE.RT.POOL`: a full circle of radius 24; phases `muncul`, `loop`, `hilang`), one sheet for the Jamur and the Raja's moss rain. The entries `spora` and `genangan` stand beside `actions`. The red marks are the game's code, not pictures.
- `ms` holds the time of every frame, `parts` how many frames each phase has. The times come from the game's design, and `selfcheck-rt.mjs` compares the length of each phase; for the Jamur, its spore and its pool, the Babi Taring Tua and the moss flakes it compares every frame's time, in the entry that `rt-contoh.mjs pasang` writes.
- A new Warrior action is a pose in the three views with a `name` (its sheet) on the `side` one. The sheets, the layers and the checks all read `SE.RT.WARRIOR`; there is no other list.

**Layers** (`engine/rt-layers.js`, after `rt.js`): `SE.RT.layers` splits a frame into `body`, `face` and `hair`, one byte per pixel: 0 is empty, else material * 5 + shade + 1 (shade 0 is the outline). 255, in hair only, makes the pixel below one shade darker: with `v` the number below, `v - 1` if `(v - 1) % 5 > 1`, else `v`. 254, in hair only, empties the pixel below, for a hat that cuts into hair and head; the Warrior does not use it. The order is body, face, hair in every direction, because a layer holds only what is seen: a sword in front of the hair is already cut out of it. `compose` puts them together and `colors(ch)` gives the ramp of every material and, for each skin, hair, eye and shirt colour, the ramps it changes (`buzz` and `hijab` have darker brows, so a table of their own). The mode `lapisan` writes one 8-bit grey PNG per choice (`farhan-warrior/lapisan/`), all actions in it, and the entry `lapisan` for `anim_realtime.json`.

**Archer** (`engine/rt-archer.js`, after `rt.js`): `SE.renderCharacter(archer, { rt: true, pose, dir, frame, part })`, with the poses in `SE.RT.ARCHER`. `idle` and `run` are the whole body. A shot on the move is two pictures on the same anchor: the legs (`legsRun`, 5 px of ground a frame; `legsWalk`, 2.5 px, its first frame standing) with `part: 'legs'` and the row of the walk, then the upper body (`quick`) with `part: 'upper'` and the row of the aim, moved down by the legs frame's `SE.RT.bob(pose)`. The parts are cut from a finished figure, so there is no outline across the waist, and the bob is one list for all directions, so any upper frame fits any legs frame. A picture drawn with `part` also has `tip`, the arrow's point. The mode `archer` writes the five sheets, and entries with `part`, `stride_px`, `bob` and `lepas` (the point where the arrow leaves, from the anchor); `pasang` includes them.

`node scripts/rt-contoh.mjs <out> [mode] [sheet names]` writes the game's sheets (`assets/realtime/<sprite>/<action>.png`: a column for each frame, rows right, down, up; left is the mirror; no shadow), the entries for the game's own `anim_realtime.json`, pose sheets and sample GIFs. Modes: `pasang` (everything the game loads and nothing else: all sheets, the Archer's too, the Warrior's layers and the full `anim_realtime.usulan.json`), `warrior`, `jalan` (walk and dust), `musuh` (foes), `lapisan` (the Warrior's layers), `archer` (the Archer's sheets), `pose`, or `1` to `4` for one sample scene; any other word is refused. With sheet names (`pasang tangkis,api`) only those sheets are written, without the layers. Only a run without a mode, or `pasang` without names, writes the entries anew; every other run adds its own to the file that is there. It needs `ffmpeg`; the labels on the pose sheets use the Arial of Windows.

## Manifest format

`manifest.json` as written by `export-sheet.mjs`:

- `format`: `"pixel-sprite-atlas"`; `version`: `1`; `minorVersion`: `8` (`9` when a foe has a phase 2, `10` with `--env` or `--map-foes`, `11` with `--godot`, `12` with `--godot --floors`, `--fx-sheets` naming `level-up` or `--foes` naming `golem-penjaga`, `13` with an advanced class, `14` with `--body`, `15` with `--icons`, `16` with the icon groups `weapon`, `armor`, `accessory` or `node` or with `--village`, `17` with `--battle-bg`, `18` with `--godot --hutan`, `19` with `--map-foes chapter1`, `20` with `--godot --hutan --lights`, `21` with `--godot --hutan --lights --ambient`, `22` with `--npcs`, `23` with `--portraits`, `--moss` or `babi-hutan-raja` in `--map-foes`, `24` with `--battle-bg-hutan` or `--battle-ui`, `25` with `--fx-basic` or `--icons hud`, `26` with `--battle-poses`, `27` with `--fx-advanced`; the highest wins); `generator`: `"export-sheet.mjs"`.
  Minor versions only add optional fields and append rows at the end of each sheet, so every rect an older reader uses is unchanged. 1.1 added the `cast` pose, `hitbox`, `events` and `vfx`; 1.2 adds the `attack`, `hurt`, `jump` and `ko` poses, the `hit`, `takeoff` and `land` events, `hold`, the `slash` and `arrow` effects, and `class` and `weapon` per character; 1.3 adds the element skills `icespike`, `thunder`, `poisonrain` and `heal` with their `impact` and `tick` events, the `light` element and `conventions.vfxAnchor`; 1.4 adds `status` (the status overlays, in their own sheets) and, with `--skills`, `skills`; 1.5 adds, with `--fx-sheets`, `fxSheets`; 1.6 lets `fxSheets` hold our original sheets (`source.lib: "pixel-sprite-lab"`); 1.7 adds `fxSheets[id].at: "group"` and, in `skills` presets, the optional `area`, `multiHit`, `moves` and `projectile.path`; 1.8 adds, with `--foes`, `foes`; 1.9 adds a foe's phase 2 (the `phase2` pose, `<pose>_p2_right` animations with `phase: 2`), written only when a foe has one, so an export without the boss stays 1.8; 1.10 adds, with `--env` and `--map-foes`, `envKits` and `mapFoes` (written only when one of them is asked for, and then it wins over 9: a 1.10 reader knows phase 2); 1.11 adds, with `--godot`, `env.cave`, `status.icons`, `godot`, `mapFoes[id].footprint` and `at` on every `fxSheets` entry (written only with `--godot`, and then it wins over 10, 9 and 8; the ternary below it is unchanged). A 1.0 manifest has no `minorVersion`; it stays valid, and so do 1.1 to 1.4 ones (`fixtures/manifest-v1.0.json` to `manifest-v1.4.json` are unchanged exports that `npm test` validates; the 1.1 to 1.4 rects, frames and events must also match a current export; `manifest-v1.5.json` is a 1.5 export with every pixelfx sheet effect, `manifest-v1.6.json` a 1.6 export with all of them, `manifest-v1.7.json` a 1.7 export with every sheet effect, `manifest-v1.8.json` a 1.8 export with the four built-in foes and `manifest-v1.9.json` a 1.9 export with every built-in foe, the boss included, `manifest-v1.10.json` a 1.10 export with the cave kit and the Lendir's map walk and `manifest-v1.11.json` a 1.11 export with `--godot`, the Lendir's map walk and two sheet effects, `manifest-v1.12.json` a 1.12 export with `--godot --floors`, `level-up` and the floor bosses Golem Penjaga and Babi Hutan Raja, `manifest-v1.13.json` a 1.13 export with the advanced Thief alone, `--vfx none`). 1.12 adds, each only when asked, the stairs, foe footprints and `godot.floors` (`--floors`), the UI sheet `level-up` (`skill: null`, no events, `conventions.uiSheets`) and the floor boss `golem-penjaga`. The versions after 1.16 are listed [below](#manifest-format) with their fields. A key that a version has does not disappear from it: `npm test` compares the samples from 1.8 on with `fixtures/keys.json`, which may only grow. Readers should ignore fields they do not know.

  1.13 adds `characters[id].baseClass` for an advanced class (`paladin`, `berserker`, `archmage`, `priest`, `hunter`, `thief`; see [Advanced classes](#advanced-classes-manifest-113)), written only when a character has one; then it wins over 12 and below (a 1.13 reader knows them all). 1.14 adds `mapFoes[id].body` and `conventions.body`, written only with `--godot --map-foes --body`; then it wins over 13 and below, so an export without `--body` stays what it was (`fixtures/manifest-v1.14.json`: the map foes alone, no characters). 1.15 adds `icons[group]` and `conventions.icons`, written only with `--icons`; then it wins over 14 and below, and with `--body` too the file has both (`fixtures/manifest-v1.15.json`: the icons alone, no characters). 1.16 adds the icon groups `weapon`, `armor`, `accessory` and `node`, and `village`, `npcs` and `conventions.village`, written only when a group is named or with `--village`; then it wins over 15 and below, and `--icons all` alone stays 1.15 (`fixtures/manifest-v1.16.json`: every icon group and the village, no characters).
- `conventions`:
  - `directions`: `["down", "up", "left", "right"]` (`down` faces the viewer, `up` is the back view).
  - `poses`: `["idle", "walk", "sit", "type", "talk", "read", "run", "cheer", "stretch", "play", "game", "use", "sleep", "cast", "attack", "hurt", "jump", "ko"]` (1.0 manifests stop at `sleep`, 1.1 at `cast`).
  - `events`, `vfxAnchor`, `hold`: one-line descriptions of the fields below; `hitbox` too, only with `--hitbox`.
  - `animationName`: `"<pose>_<dir>"`, e.g. `walk_left`.
  - `sheetLayout`, `anchor`: one-line descriptions of the layout and anchor below.
  - `durationUnit`: `"ms"`; `tile`: `16` (environment grid in pixels).
- `teams`: `{ <team>: { name, accent } }` for every team used.
- `characters`: `{ <id>: { name, team, teamName, accent, class?, baseClass?, weapon?, sizes } }` (`class` and `weapon` only when set; `baseClass` (1.13) only for an advanced class). `sizes` has keys `"32x48"` and `"24x32"`, each:
  - `sheet` (path relative to the manifest), `sheetW`, `sheetH`, `frameW`, `frameH`.
  - `anchor`: `{ x, y }` foot point (bottom centre of the feet) from the frame's top-left: `{16, 46}` for 32×48, `{12, 30}` for 24×32. Put it on the floor position and use its y for depth sorting.
  - `animations`: 72 entries, `<pose>_<dir>: { pose, dir, loop, hold?, frames: [{ x, y, w, h, duration, hitbox?, events? }] }`. Rows follow `poses` order, then `directions` order; columns are frames. Unused cells are transparent. `loop` is `false` for `cast`, `attack`, `hurt`, `jump` and `ko` (play once, then go back to `idle`); `ko` also has `hold: true`: stay on its last frame.
  - `hitbox` (1.1, only with `--hitbox`): `{ x, y, w, h }` from the frame's top-left, the bounding box of the opaque pixels (the semi-transparent ground shadow is not included).
  - `events` (1.1, only on frames that have one): `[{ type, x, y }]`, `x, y` from the frame's top-left. `cast` has one `release` event on its third frame (index 2): when that frame starts, spawn the projectile with its anchor on `(x, y)` (in front of the hands; subtract `anchor` for an offset from the feet). `attack` has one event on its third frame too: `hit` (the contact point of the sword, staff or fist: apply damage and play `slash` there; with `--hitbox` the event also has a `hitbox`, the damage area) or, with a bow, `release` at the arrow tip (spawn `arrow`). `jump` has `takeoff` on frame 2 and `land` on frame 4, both on the foot point: move the sprite up between them. Facing `right` is the mirror of `left`: `x_right = frameW - 1 - x_left`.
- `vfx` (1.1, absent with `--vfx none`): `{ <name>: { base, core, sizes } }`. `base` and `core` are the effect colours (`core` is the bright centre); `sizes` has keys `"32x48"` and `"24x32"` (effects drawn at the scale of that character size), each `{ sheet, sheetW, sheetH, animations }`:
  - `fireball_down`, `fireball_up`, `fireball_left`, `fireball_right`: 4 frames × 90 ms, `loop: true`, 16×16 (12×12 at 24×32). The ball flies toward `dir` with its tail behind.
  - `explosion`: 6 frames (60, 80, 90, 110, 130, 150 ms), `loop: false`, 32×32 (24×24). Flash, fireball, ring breaking into smoke, smoke thinning.
  - `slash_down`, `slash_up`, `slash_left`, `slash_right` (1.2): 4 frames (50, 60, 70, 90 ms), `loop: false`, 32×32 (24×24). A crescent swept toward `dir` that grows and fades; put its anchor on the `hit` point.
  - `arrow_down`, `arrow_up`, `arrow_left`, `arrow_right` (1.2): 2 frames × 80 ms, `loop: true`, 16×16 (12×12). An arrow with a short element-coloured trail; spawn it on the bow's `release` point.
  - The element skills (1.3), all `loop: false`, one row each, standing on the ground: their `anchor` is the ground point, so put it on the target's foot anchor (heal: on the caster's).
    - `icespike`: 6 frames (70, 70, 110, 160, 90, 110 ms), 32×32 (24×24). Ice spikes grow out of the ground under the target, hold with a glint, then shatter into shards. `impact` on frame 3.
    - `thunder`: 5 frames (70, 60, 70, 90, 120 ms), 32×64 (24×48). A cloud above the target, a leader, the zig-zag bolt down to the ground with a flash, a second fork with sparks, then fading sparks and a scorch mark. `impact` on frame 2.
    - `poisonrain`: 6 frames (90, 90, 100, 100, 120, 150 ms), 48×60 (36×45), the widest area. A cloud forms, drops fall over the whole area, a bubbling puddle spreads and gives off smoke, then dries up. `tick` on frames 3, 4 and 5 (one damage pulse each).
    - `heal`: 6 frames (80, 80, 90, 100, 110, 130 ms), 32×48 (24×36), the size of a character. Rings of light rise from the feet to the head with plus signs and sparkles. `tick` on frames 3 and 4 (one heal pulse each).
  - Each animation: `{ effect, dir?, loop, frameW, frameH, anchor, frames: [{ x, y, w, h, duration, events?, hitbox? }] }`. `anchor` is the centre of the ball (fireball), of the blast (explosion), the apex of the arc (slash), the arrow head (arrow) or the ground point (element skills). `events` (1.3, element skills only): `[{ type, x, y }]` from the frame's top-left; `impact` = the effect strikes now, damage what its frame `hitbox` covers; `tick` = one damage or heal pulse; the point lies inside the frame's hitbox (show a hit number or play a sound there). `hitbox` (only with `--hitbox`) is the damage area (heal: the area that is healed); explosion frames after the third, the last slash frame and the build-up and fade-out frames of the element skills have none.
- `status` (1.4): `{ effects, sizes }`. `effects[id]`: `{ name, tick?, skip?, atk? }` (the rules above). `sizes["32x48" | "24x32"]`: `{ sheet, sheetW, sheetH, frameW, frameH, anchor, animations }` with `<status>_<dir>: { status, dir, loop: true, frames: [{ x, y, w, h, duration }] }` (burn 4 × 110 ms, freeze 170/140/170/140, poison 4 × 150, stun 4 × 100, buff 4 × 120); frame size and `anchor` equal the character's, so draw the overlay at the character's position.
- `skills` (1.4, only with `--skills`): `{ <id>: <skill preset> }`, each exactly as in [Skill presets](#skill-presets).
- `sfx` (1.4, only with `--skills`): `{ rate: 44100, bits: 16, channels: 1, sounds }`, where `sounds["<skill>_cast" | "<skill>_travel" | "<skill>_impact" | "status_<id>"]` is `{ file: "sfx/<name>.wav", ms }`.
- `fxSheets` (1.5, only with `--fx-sheets`): `{ <id>: { sheet: "fx-sheets/<id>.png", sheetW, sheetH, element, skill, fps: 15, loop: false, frameW, frameH, anchor, blend: "mix", hitStop, shake, frames: [{ x, y, w, h, duration: 67, events? }], source } }`. `anchor` is the effect's ground point (on the target's feet; heal: the caster's) or, for `hit-spark`, the contact point. `events` are `impact` or `tick` (the hits). `hitStop` and `shake` are suggestions. `source` names the pixelfx effect, commit and licence, and `fx-sheets/NOTICE.md` is exported next to the sheets; for our own sheets (1.6) `source` is `{ lib: "pixel-sprite-lab", generator, effect, seed, license: "MIT" }` and needs no notice.
- `env`: `{ sheet: "env.png", sheetW, sheetH, tile, items }`. Each item:
  - `name` (a human-readable label, currently in Indonesian), `kind` (`"tile"` for floors/walls, drawn without outline so they join; `"prop"` for furniture, with 1 px transparent padding).
  - `frames`: `[{ x, y, w, h, duration }]` in the atlas; `duration` is `260` for animated items, otherwise `0`. `loop`: true when there is more than one frame (e.g. `monitor_front`).
  - `anchor`: floor point for depth sorting. `footprint`: `{ w, h }` in 16 px tiles that block walking, or `null`.
  - `seats`: `[{ id, dx, dy, dir }]` sitting points relative to the anchor plus the facing direction, or `null`.
  - `onDesk`: true for items placed on a desk (monitor, keyboard, mug, papers); draw them right after their desk.
- `envKits` (1.10, only with `--env`): `{ <kit>: { name, sheet: "env-<kit>.png", sheetW, sheetH, tile: 16, items } }`. Items as in `env`, plus `side` (`up`, `down`, `left`, `right`, or for corners `up_left` ...; `null` for floors) and `state` (doors: `open`, `closed`, `sealed`; else `null`). See [Dungeon map](#dungeon-map-cave-kit-and-map-walk) for placement.
- `mapFoes` (1.10, only with `--map-foes`): `{ <id>: { name, size, directions: ["down", "up", "left", "right"], sheet: "map-foes/<id>.png", sheetW, sheetH, frameW, frameH, anchor, animations } }`; `animations["idle_<dir>" | "walk_<dir>"]`: `{ pose, dir, loop: true, frames: [{ x, y, w, h, duration }] }`. Row = pose × direction (idle then walk, directions in that order), column = frame. `anchor` = the feet, as for battle foes. With `--godot` (1.11) also `footprint` `{ x, y, w, h }`; with `--body` (1.14) also `body` `{ x, y, w, h }`, the box of the opaque pixels of the idle frames (see [Dungeon map](#dungeon-map-cave-kit-and-map-walk)).
- `env.cave`, `status.icons`, `godot` and `fxSheets[id].at` on every sheet (1.11, only with `--godot`): see [Godot export](#godot-export---godot-round-b---floors-112).
- 1.12: `env.cave` stairs, `foes[id].sizes[WxH].footprint` and `godot.floors` (only with `--godot --floors`), `fxSheets["level-up"]` (only when named) and `foes["golem-penjaga"]` (only when named): see the same section and [Level up](#level-up-112-a-ui-effect).
- 1.13: `characters[id].baseClass` (only for an advanced class): see [Advanced classes](#advanced-classes-manifest-113).
- 1.14: `mapFoes[id].body` and `conventions.body` (only with `--godot --map-foes --body`): see [Dungeon map](#dungeon-map-cave-kit-and-map-walk).
- 1.15: `icons[group]` (only with `--icons`): see [Skill variants and the Lindungi icon](#skill-variants-and-the-lindungi-icon-elyvane-gdd-v05-6c).
- 1.16: the icon groups `weapon`, `armor`, `accessory`, `node` (only when named) and `village`, `npcs` (only with `--village`): see [Equipment and skill tree icons](#equipment-and-skill-tree-icons-116-elyvane-gdd-v05-6-and-7) and [Desa Watu](#desa-watu-116---village).
- 1.17: `battleBg` (only with `--battle-bg`): see [Battle backdrop Gua Lumut](#battle-backdrop-gua-lumut-117---battle-bg).
- 1.18: `env.hutan` and `conventions.hutan` (only with `--godot --hutan`): see [Hutan Tepi](#hutan-tepi-the-chapter-1-kit-118---godot---hutan).
- 1.20: in `env.hutan`, the light props, the chapter 1 objects and `lights` / `panes` / `smoke` / `flicker`, with `conventions.lights` (only with `--godot --hutan --lights`): see [Lights and chapter 1 objects](#lights-and-chapter-1-objects-120---godot---hutan---lights).
- 1.27: `fxAdvanced` and `conventions.fxAdvanced` (only with `--fx-advanced`): see [Advanced skill effects](#advanced-skill-effects-127---fx-advanced).
- 1.26: `battlePoses` and `conventions.battlePoses`, `skills.magicbolt` and its effect rows in `vfx["7fd8ff"]` (only with `--battle-poses`): see [Battle frames](#battle-frames-and-the-mages-bolt-126---battle-poses).
- 1.25: `fxBasic` and `conventions.fxBasic` (with `--fx-basic`), `icons.hud` (with `--icons hud`): see [Basic skill effects](#basic-skill-effects-koin-and-potion-icons-125---fx-basic---icons-hud).
- 1.24: `battleBgs` and `conventions.battleBgs` (with `--battle-bg-hutan`), `battleUi` and `conventions.battleUi` (with `--battle-ui`): see [Forest battle backdrops](#forest-battle-backdrops-crit-plate-and-exp-icon-124---battle-bg-hutan---battle-ui).
- 1.23: `portraits` and `conventions.portraits` (with `--portraits`), the boss `babi-hutan-raja` in `mapFoes`, and `moss` in its `foes` and `mapFoes` entries with `conventions.moss` (with `--moss`): see [Chapter 1 P2](#chapter-1-p2-portraits-the-boss-on-the-map-its-moss-123).
- 1.22: `villagers`, `animals` and `conventions.villagers` (only with `--npcs`): see [Chapter 1 villagers and Si Belang](#chapter-1-villagers-and-si-belang-122---npcs).
- 1.21: in `env.hutan`, the props for density, and `ambient` with `conventions.ambient` (only with `--godot --hutan --lights --ambient`): see [Props for density and ambient sprites](#props-for-density-and-ambient-sprites-121---godot---hutan---lights---ambient).
- 1.19: `mapFoes["jamur-racun"]`, `mapFoes["babi-hutan"]` and `conventions.mapWalk` (only when `--map-foes` names one of them, e.g. `chapter1`): see [Dungeon map](#dungeon-map-cave-kit-and-map-walk).

Frame durations per pose (ms):

| Pose | Frames | Durations |
|---|---|---|
| idle | 4 | 700, 450, 700, 130 |
| walk | 4 | 140 × 4 |
| sit | 3 | 900, 600, 130 |
| type | 4 | 110 × 4 |
| talk | 4 | 150 × 4 |
| read | 4 | 900, 900, 900, 140 |
| run | 4 | 95 × 4 |
| cheer | 2 | 260 × 2 |
| stretch | 2 | 800 × 2 |
| play | 2 | 200 × 2 |
| game | 2 | 150 × 2 |
| use | 2 | 380 × 2 |
| sleep | 2 | 1000 × 2 |
| cast | 4 | 180, 140, 120, 260 (one-shot; `release` on frame 3) |
| attack | 4 | 130, 70, 110, 220 (one-shot; `hit` or, with a bow, `release` on frame 3) |
| hurt | 3 | 90, 170, 220 (one-shot) |
| jump | 4 | 110, 150, 170, 130 (one-shot; `takeoff` on frame 2, `land` on frame 4) |
| ko | 4 | 130, 150, 170, 900 (one-shot, `hold`: stays down on frame 4) |

To play an animation: pick `characters[id].sizes["32x48"].animations["walk_left"]`, choose the frame by summing `duration`, draw that rect with the anchor at the character's floor position, and sort characters and furniture by floor y before drawing.

To throw a spell (what the arena on the page does):

```js
const ch = manifest.characters.farhan.sizes['32x48'], cast = ch.animations.cast_right;
const fx = manifest.vfx.fire.sizes['32x48'].animations;
// play cast once; when a frame with a "release" event starts:
const ev = frame.events.find((e) => e.type === 'release');
const spawn = { x: charFootX - ch.anchor.x + ev.x, y: charFootY - ch.anchor.y + ev.y };
// draw fx.fireball_right with its anchor on spawn and move it right; when its frame hitbox (export with
// --hitbox, offset by the same anchor) overlaps the target's hitbox, play fx.explosion once at the contact point
```

A melee attack is the same without the flight: when the `attack` frame with a `hit` event starts, play `fx.slash_<dir>` once with its anchor on the event point and test the event's `hitbox` (with `--hitbox`) against the target. A bow attack has `release` instead: spawn `fx.arrow_<dir>` there. An element skill such as ice spike: at the `release` frame of `cast`, play `fx.icespike` once with its anchor on the target's foot point, and apply damage when the frame with the `impact` event starts (`poisonrain` and `heal` repeat on every `tick`). Heal goes on the caster's own feet.

To add an effect or a skill: add the effect to the `EFFECTS` registry in `engine/vfx.js`, after the existing ones so older rects stay put (`frames` in ms, `loop`, `dirs`, `size` per character size, `h` if the frame is not square, `ground` if the anchor is a ground point, and a `draw(cv, k, frame, dir)` that returns `{ anchor, hitbox, events }`), then add it to `VFX_SPEC` in `selfcheck.mjs` (frame count, size, which frames carry events). The exporter, the manifest and the Effects gallery pick it up from there. To make it a move in the arena, add a skill to `SKILLS` in `engine/rpg.js` (`name`, `element`, `pose`, the trigger event `on`, `projectile` and/or `impact`, `at: 'target' | 'self'`, `react`); a new element is one entry in `ELEMENTS` in `engine/vfx.js`.

### Advanced classes (manifest 1.13)

Six advanced classes grow from the three base classes (ELYVANE GDD, option a): the same default weapon (a character may set its own, see below), poses, events and gear as the base class (gear can only be taken away), new gear colours, and exactly one new head piece. `engine/rpg-advanced.js` adds them to `Rpg.classes` (so `class`, `--class` and `Rpg.applyClass` take them) and lists them in `Rpg.advancedList`; `Rpg.classList` and `Acc.list` stay the base lists, so the browser pages do not change. Every piece is drawn at both sizes and in four directions.

| Class | Base | Head piece (`acc`) | Gear | Colours (`colors.*`) | Skill on the page |
|---|---|---|---|---|---|
| `paladin` | `warrior` | `jamang`: gold wayang crown band, red stone | armour, pauldrons | `armor` `#e3cf8c` | slash |
| `berserker` | `warrior` | `ikat`: red headband, ends flying back | armour, pauldrons | `armor` `#4c4852`, `hat` `#cf3229` | slash |
| `archmage` | `wizard` | none: the Mage's own pointed hat (wide brim, drooping tip, gold band) in blue, the stage 13 concept | robe, wizard hat | `robe` `#2a78b8`, `gem` `#ffe25a` | thunder |
| `priest` | `wizard` | `udeng`: white Balinese head cloth with an upright knot | robe (no wizard hat) | `robe` `#ece5d3`, `gem` `#8fe07a`, `hat` `#f7f3ea` | heal |
| `hunter` | `archer` | `caping`: wide bamboo farmer's hat | quiver, bracer | `leather` `#5a3a20`, `hat` `#d2ad62` | arrow |
| `thief` | `archer` | `cadar`: purple veil from nose to chin with a gold edge, knot at the back | quiver, bracer (gold-tan straps) | `leather` `#b8924e`, `scarf` `#9a6ae0` | arrow |

The GDD's advanced "Wizard" is `archmage` here, because `wizard` is already the base class (the Mage). Its hat is the stage 13 concept (Farhan's call): the Mage's hat geometry in blue, so the Archmage has the Mage's silhouette exactly (opaque XOR 0 in every direction on all 44 presets and examples, both sizes). It differs in colour only: blue robe and hat instead of purple, a gold staff gem instead of cyan (231 px or more of the frame change colour at 32x48, 106 or more at 24x32), and the `thunder` skill instead of `fireball`. Every advanced class drops every other head piece (`cap`, `beanie`, `headset`, the other new pieces and, except on the Archmage, `wizardHat`; listed in `Rpg.headwear`), so a character wears exactly one even when its `acc` lists another; `hunter` and `thief` also drop `backpack`. `skills/pixel-sprite-lab/examples/advanced.json` has the mascot in all six (`farhan-paladin` ... `farhan-thief`, outfit recoloured per class; the Thief's sling bag is cream so the strap reads in a dark cave): 6 characters x 2 sizes x 232 frames = 2784 frames in 12 sheets.

An export with an advanced class writes `minorVersion: 13` and `characters[id].baseClass` (`paladin` -> `warrior`), so a reader that only knows the base classes can treat the character as its base class (same poses and events). `weapon` works as on any character: the class weapon unless the character sets its own, and the `hit`/`release` events follow the weapon written. Without an advanced class nothing changes, byte for byte.

## Example characters

The 27 built-in characters (Aria, Milo, Nova, …) are examples. Their names live in one list, `NAMES` at the top of `skills/pixel-sprite-lab/presets.js`: entry *i* names preset *i*, and the id is the lowercased name. Rename them there; nothing else needs to change. The sample room in `lab.js` refers to a few of them by id (`actors`), so update those ids if you rename them.

## Files

Everything the exporter needs lives in `skills/pixel-sprite-lab/` (the folder an agent skill install copies); the browser page, self-check and docs stay at the repository root. Paths below without a folder are at the root.

| Path | Contents |
|---|---|
| `skills/pixel-sprite-lab/engine/palette.js` | colour conversion, 5-step ramps, skin/hair/cloth/environment palettes |
| `skills/pixel-sprite-lab/engine/raster.js` | material canvas, shapes, automatic shading (light from the top left), ambient occlusion, selective outline, floor shadow |
| `skills/pixel-sprite-lab/engine/parts-body.js`, `parts-hair.js`, `parts-outfit.js`, `parts-acc.js` | body metrics for both sizes, face and expressions, hair, clothes, accessories and held props |
| `skills/pixel-sprite-lab/engine/poses.js` | rig per pose × direction × frame and frame durations |
| `skills/pixel-sprite-lab/engine/character.js` | `renderCharacter(preset, { size, pose, dir, frame })` → `{ w, h, data, anchor, events, palette }`; `palette` lists every colour the frame may contain |
| `skills/pixel-sprite-lab/engine/env-kit.js` | 27 environment items; `Env.addKit` for opt-in kits |
| `skills/pixel-sprite-lab/engine/env-cave.js` | the opt-in `cave` kit (Gua Lumut, 34 items: the 26 of `env-cave.png`, plus the rock, chests and campfire `--godot` packs and the two stairs `--floors` adds) and `EnvCave.sampleRoom()` |
| `skills/pixel-sprite-lab/engine/foes-map.js` | map walk of roaming foes (Lendir; chapter 1: Jamur, Babi): `MapFoes.buildSheet(preset)`, `MapFoes.supports(preset)`, `MapFoes.list` / `chapter1` / `all` |
| `map.html` | the Map page: a sample cave room with the Lendir patrolling, every cave item at 3x and 1x, the Lendir's map walk, the leaders' attack in four directions |
| `skills/pixel-sprite-lab/engine/atlas.js` | CRC32, PNG encoder, sheet builder, per-animation manifest entries (`buildAnimation`: frames with events, and hitboxes on request) |
| `skills/pixel-sprite-lab/engine/vfx.js` | effects (`fireball`, `explosion`, `slash`, `arrow`, `icespike`, `thunder`, `poisonrain`, `heal`) in the `EFFECTS` registry: `Vfx.render(effect, { element, size, dir, frame })`, `Vfx.buildSheet(element, size)`; elements `fire`, `ice`, `electric`, `poison` or a hex colour |
| `skills/pixel-sprite-lab/engine/rpg.js` | weapons (`sword`, `staff`, `bow`), class gear (robe, wizard hat, armour, pauldrons, quiver, bracer) and classes: `Rpg.applyClass(preset, id)`; the element skills (`Rpg.skills`: pose, effect, element, reaction) that the RPG Kit arena lists |
| `skills/pixel-sprite-lab/engine/rpg-advanced.js` | the advanced classes (`Rpg.advancedList`) and their head pieces `jamang`, `ikat`, `udeng`, `caping`, `cadar` (in `Acc.items`, not in `Acc.list`; the Archmage wears the base `wizardHat`) |
| `skills/pixel-sprite-lab/examples/advanced.json` | `--chars` example: the mascot in the six advanced classes |
| `selfcheck-advanced.mjs` | the advanced-class checks, called by `selfcheck.mjs` |
| `selfcheck-body.mjs` | the map foe body checks (`--body`), called by `selfcheck.mjs` |
| `selfcheck-elyvane.mjs` | the skill variant and icon checks (`--icons`, alone and with `--body`), called by `selfcheck.mjs` |
| `skills/pixel-sprite-lab/engine/icons.js`, `icons-elyvane.js` | the 16×16 icons: `Icons.render(group, id)`, `Icons.list(group)`; `Icons.groups` = what `--icons all` writes, `Icons.named` = the ELYVANE groups exported by name only, `Icons.named125` = `hud` (1.25), also by name only |
| `skills/pixel-sprite-lab/engine/village.js` | Desa Watu: `Village.render()` (the backdrop), `Village.NPCS` (the villagers' presets), `Village.spots` |
| `selfcheck-wave2.mjs` | the 1.16 checks (equipment and node icons against the game's id lists, the village), called by `selfcheck.mjs` |
| `skills/pixel-sprite-lab/engine/battle-bg.js` | the battle backdrop Gua Lumut: `BattleBg.render()`, `BattleBg.floorY` (drawn with `Village.Art`) |
| `skills/pixel-sprite-lab/engine/battle-bg-hutan.js` | the forest's battle backdrops: `BattleBgHutan.list`, `BattleBgHutan.render(id)` |
| `skills/pixel-sprite-lab/engine/battle-ui.js` | the crit plate and the EXP icon: `BattleUi.list`, `BattleUi.render(id)` |
| `skills/pixel-sprite-lab/fx-dasar.mjs` | the basic skill effects: `buildFxBasic()` (the sheets and `manifest.fxBasic`), `PIECES` |
| `skills/pixel-sprite-lab/fx-lanjutan.mjs` | the art of the four advanced ELYVANE skills (Badai Es, Rantai Petir, Meteor, Hujan Panah Api), laid out on the feet of the foes standing |
| `skills/pixel-sprite-lab/fx-lanjutan-sheets.mjs` | that art as sheets, every frame cut to its own pixels, one piece per skill and formation: `plan(lineups)`, `sheet()`, `buildFxAdvanced()` (`--fx-advanced`), and a command line (`--list`, `--sizes`, `--out`). `examples/elyvane-lineups.json` holds every row of foes in the game; a new fight needs its row there |
| `skills/pixel-sprite-lab/webp.mjs` | a lossless WebP writer without dependencies: `encodeWebP(w, h, rgba)` |
| `selfcheck-webp.mjs` | reads its files back with a small reader of its own; run by `selfcheck.mjs` |
| `selfcheck-fx-lanjutan.mjs` | their checks (pinned art, timing against the presets, what they cover, every formation in the index, every row of chapter 1 in the export, cut frames equal to the drawn ones), run by `selfcheck.mjs` and on its own |
| `selfcheck-fx-dasar.mjs` | the 1.25 checks (`checkFxBasic`: strips, damage events on the presets' hits, the pinned art and icons, opt-in beside 1.22 to 1.24, fixture, command line, mutants), called by `selfcheck.mjs` |
| `selfcheck-battle-poses.mjs` | the battle frames of the three base and six advanced classes (`renderCharacter` with `battle: true`, `Poses.BATTLE`; side view, 32x48; the Thief's `stab` is a knife thrust) and of Lendir, Jamur, Babi Hutan and Babi Hutan Raja (`Foes.render` with `battle: true`, `Foes.BATTLE`, with a `run` and a mirrored `home`) and the Mage's bolt effect: frame counts, hit and release at the same ms as before, nothing cut by the frame, palette, mirror; run on import by `selfcheck.mjs`, which also calls its 1.26 checks (`checkBattlePoses`: the sheets against the drawn frames, the moss layer, phases that keep every preset's hits and turn length, opt-in, fixture, command line, mutants) |
| `docs/godot/fx_basic.gd` | Godot 4 example player for `manifest.fxBasic` |
| `selfcheck-battle-bg.mjs` | the 1.24 checks (`checkBattleBgHutan`: foes against the pictures, pinned pictures and HUD pieces, 1.23 and 1.24 in one export, the command line) and the 1.17 checks (size, darkness, a calm floor and turn queue, the dark foes' outlines at the game's spots, the export), called by `selfcheck.mjs` |
| `skills/pixel-sprite-lab/engine/env-hutan.js` | the chapter 1 kit Hutan Tepi (`SE.Env.kits.hutan`): `EnvHutan.TILES`, `OBJECTS` (the game's names), `sampleMap()`, `place(id, col, row)` |
| `selfcheck-mapwalk.mjs` | the 1.19 export checks (chapter 1 map walks: version, opt-in, nothing else changed, fixture, command line, mutants), called by `selfcheck.mjs` |
| `selfcheck-hutan.mjs` | the 1.18 checks (ground opaque, props on their feet, path and river edges joined, cliff faces aligned, the river moving and its banks still, the manifest block, the export), called by `selfcheck.mjs` |
| `skills/pixel-sprite-lab/engine/status.js` | status overlays (`burn`, `freeze`, `poison`, `stun`, `buff`) in the `STATUS` registry: `Status.render(id, { size, dir, frame })`, `Status.buildSheet(size)`, `Status.icon(id)`, and their battle rules (`tick`, `skip`, `atk`) |
| `skills/pixel-sprite-lab/engine/sfx.js` | procedural sound effects: `Sfx.synth(sound)` (deterministic samples), `Sfx.wav(samples)` (16-bit WAV), `Sfx.validate`, `Sfx.KITS` (one kit per element plus slash and arrow) |
| `skills/pixel-sprite-lab/engine/skills.js` | skill presets: `Skills.BUILTIN`, `Skills.validate(preset)`, `Skills.timeline(preset, { travel, dir })`, `Skills.clock` (hit-stop) |
| `skills/pixel-sprite-lab/engine/battle.js` | turn-based rules: `Battle.create`, `begin`, `act`, `ai`, `next`, `winner`, seeded |
| `skills/pixel-sprite-lab/engine/foes.js` | non-human foes: families `blob`, `quadruped`, `flyer` and `golem`, `Foes.render(preset, { pose, frame })`, `Foes.buildSheet(preset)`, `Foes.validate(preset)`, `Foes.marks(preset)` (anchor, center, top, box), the built-in foes (`Foes.BUILTIN`), the opt-in floor bosses (`Foes.BOSSES`; `Foes.FLOOR_BOSSES` = the three floor-boss ids in floor order), their skill presets (`Foes.SKILLS`) and the battle line-ups (`Foes.ROSTERS`, `Foes.place`, `Foes.units`) |
| `skills/pixel-sprite-lab/examples/foes.json` | the seven built-in foes (equal to `Foes.BUILTIN`; `--foes` example) |
| `foes.html` | the Foes page (bestiary): every built-in foe in every pose (the boss in both phases and its transition), at 4x and 1x, and every battle line-up on a small battle stage |
| `skills/pixel-sprite-lab/engine/vfx-sheet.js` | the sheet effect registry (`VfxSheet.SHEETS`: source (`lib`), pixelfx effect, element, skill, hit frames, cut length, reason, origin), the sheet-only ramps (`gold`, `batik`, `shadow`, `meteor`, `flash`, `gale`, `void`), `ui` sheets (level-up), `VfxSheet.ramp(element)` and the browser's lazy `VfxSheet.load(id)` |
| `skills/pixel-sprite-lab/fx-sheets/` | the sheet effects (`<id>.png` + `<id>.json`): our eight originals and the ones rendered from pixelfx, and `NOTICE.md` (pixelfx licence and credits, for the pixelfx ones) |
| `skills/pixel-sprite-lab/fx-forge.mjs` | Node: our own sheet effect generator (`forgeSheet(id)`: `fireball-blast`, `keris-batik`, `wayang-gunungan`, `meteor-rain`, `flash-cut`, `arrow-rain`, `black-hole`), seeded and deterministic |
| `skills/pixel-sprite-lab/examples/skills-sheets.json` | the opt-in `keris`, `wayang`, `meteor`, `flashcut`, `arrowrain` and `blackhole` presets (`Skills.OPTIN`) |
| `skills/pixel-sprite-lab/fx-sheets.mjs` | Node: PNG decoder, `readSheet`, the VFX sheet rules (`checkSheet`) and the manifest entry for `--fx-sheets` |
| `scripts/render-fx-sheets.mjs` | `npm run fx-sheets [-- --pixelfx <clone>] [--only id] [--check]`: renders our sheet effects, and with `--pixelfx` the ones from a pixelfx clone |
| `THIRD_PARTY_NOTICES.md`, `third_party/pixelfx/` | what comes from pixelfx, its MIT licence and notice |
| `skills/pixel-sprite-lab/engine/node-load.cjs` | loads the engine in Node (no DOM) |
| `skills/pixel-sprite-lab/presets.js` | example characters and team colours |
| `index.html`, `lab.css`, `lab.js` | the browser page |
| `rpg.html`, `rpg.js`, `rpg-skills.js`, `rpg-sheets.js` | the RPG Kit page (arena, classes, action poses, effects; `rpg-skills.js`: Skill Editor, battle, status gallery; `rpg-sheets.js`: the sheet effects gallery, loaded when reached); shares `lab.css` |
| `docs/godot-mapping.md` | how sheets, manifest, status overlays, skill presets, sheet effects and the `--godot` data map to Godot 4 (`SpriteFrames`, `AnimationPlayer`, scene layout) |
| `docs/godot/fx_sheet.gd` | example GDScript importer for sheet effects, tested on Godot 4.8 (a bad file: `push_error` and `{}`, not `assert`, which release builds strip) |
| `scripts/battle-node.cjs` | for `npm test`: runs the RPG Kit battle (`rpg-skills.js`) in Node with a stand-in DOM and a 2D context that records what it draws, so the boss tests check what the page does |
| `scripts/stamp.mjs` | `npm run stamp`: writes `?v=<hash>` on the local script and stylesheet links of `index.html`, `rpg.html`, `foes.html` and `map.html` |
| `skills/pixel-sprite-lab/export-sheet.mjs` | CLI exporter |
| `skills/pixel-sprite-lab/examples/characters.json` | two-character `--chars` example |
| `skills/pixel-sprite-lab/examples/rpg.json` | `--chars` example with classes: the mascot as wizard, warrior and archer, an archer and a warrior with a staff |
| `skills/pixel-sprite-lab/examples/skills.json` | the seven built-in skill presets (equal to `Skills.BUILTIN`; `--skills` example) |
| `skills/pixel-sprite-lab/examples/farhan.json` | `--chars` example: the author's mascot `farhan` (variant C with the `quiff` haircut), the earlier variants A, B and C, and C with the `frenchcrop` and `comma` haircuts |
| `scripts/make-avatar.mjs` | `node scripts/make-avatar.mjs --chars <file> --out <dir>`: a larger bust portrait (avatar, logo, favicons) for characters in `flannel` or `tee`; hair `textured`, `crop`, `frenchcrop`, `quiff` or `comma`; optional `face` `v1` (closed smile as on the sprite, default), `v2` (wider smile, no teeth) or `v3` (bolder brows, lash flick) |
| `selfcheck.mjs` | `npm test` (followed by `selfcheck-rt.mjs` and `selfcheck-archer.mjs`) |
| `selfcheck-rt.mjs` | the real-time frames: the length of every phase, frames inside their box and unlike the one before, planted feet that move back as fast as the body goes, both shoes in every walk frame facing down or up and in every pull and slam frame, the crack's size, place, times and rim, sweeps within reach, every anchor on the feet, who faces where, the Raja's moss layer, the Jamur's foot on the floor in every frame, its puff's cloud filling the edge of its mark (36 px from the foot box) from the frame of the hit on, and the poison pool's full circle of 24 px with a still rim, the Babi Taring Tua's grey hair in every frame, the Raja's moss flakes falling to the floor in 0.4 s; the Warrior's layers put together are the whole picture, 0 pixels off, in every action (other hair and faces take turns, `--lapisan` tries all of them), no hair is loose from the head, the shape of every face and the base tone of every skin, hair, eye and shirt colour are the ones written in the test, every hair and face file keeps its picture, the files and the entry of `rt-contoh.mjs lapisan` give the same picture, `pasang` without sheet names replaces a stale manifest and names every file it writes, the list of all its sheets and the entries of the Jamur, the Babi Taring Tua and the moss flakes are the ones written in the test, the entries of the Babi Hutan and the Raja and every foe's file keep their hash, mode `musuh` writes the foes' part of it and `pasang serpihan` only the flakes (needs `ffmpeg`; without it this part is skipped, except in CI), and the approved actions, the crack, the Jamur, its spore and its pool, the three boars, the Raja's moss and the moss flakes keep their pictures |
| `selfcheck-archer.mjs` | the Archer's real-time frames, measured on the pixels: phase times, planted feet that move back one `stride_px` a frame, both shoes in every walk frame, a straight planted leg, arms close to the body, open ground between string and bow, no hole at the waist for any upper frame on any legs frame, the files and entries of `rt-contoh.mjs`, modes `archer` and `pasang`, and the approved pictures; `--ukur` prints the numbers |
| `scripts/rt-contoh.mjs` | sheets, manifest entries, pose sheets and sample GIFs of the real-time frames; needs `ffmpeg` |
| `skills/pixel-sprite-lab/engine/rt.js`, `rt-foes.js`, `rt-layers.js`, `rt-archer.js` | the real-time frames of ELYVANE's prototype: Warrior; Lendir, Jamur Racun, Babi Hutan, Babi Taring Tua and Babi Hutan Raja; the Warrior's layers; the Archer |
| `fixtures/manifest-v1.0.json` to `manifest-v1.27.json` | one sample manifest per minor version, which `npm test` validates. 1.0 to 1.7 were written by those exporters (one character each) and stay as they are: today's exporter writes 1.8 or higher. From 1.8 on, a sample is what today's exporter writes with that version's options, and it is regenerated when an export changes on purpose, so `fixtures/keys.json` watches its keys. 1.8: the A1 foes; 1.9: `--foes builtin` (the boss's phase 2); 1.10: `--env cave --map-foes builtin`; 1.11: `--godot`; 1.12: `--godot --floors`, `level-up` and the floor bosses; 1.13: the advanced Thief; 1.14: `--map-foes builtin --godot --body`; 1.15: `--icons all`; 1.16: every icon group and `--village`; 1.17: `--battle-bg`; 1.18: `--godot --hutan`; 1.19: `--map-foes chapter1 --godot`; 1.20: `--godot --hutan --lights`; 1.21: `--godot --hutan --lights --ambient`; 1.22: `--npcs`; 1.23: `--npcs --portraits`, `--moss` and the boss on the map; 1.24: `--battle-bg-hutan --battle-ui`; 1.25: `--fx-basic --icons hud`; 1.26: `--battle-poses` with the Thief and the mossy Babi Hutan Raja; 1.27: the advanced skill effects against one Jamur Racun |
| `fixtures/keys.json` | every manifest key of the samples from 1.8 on, per version; it may only grow |
| `selfcheck-keys.mjs` | fails when a sample has lost a key of `fixtures/keys.json` or has one that is not in it yet; run by `selfcheck.mjs`. `--add` adds the new keys and never removes one; `--since <older keys.json>` also refuses a list that lost a key (CI compares with the one on `main`). The items of a list share one place, so it does not see a key that only some items lose, a list that became one object, or a list that got shorter |
| `selfcheck-npcs.mjs` | the 1.22 checks (the chapter 1 villagers and Si Belang), called by `selfcheck.mjs` |
| `selfcheck-p2.mjs` | the 1.23 checks (portraits, the Babi Hutan Raja on the map, its moss), called by `selfcheck.mjs` |
| `skills/pixel-sprite-lab/package.json` | marks the engine's `.js` files as CommonJS, so that Node 18 loads them inside a project with `"type": "module"`, as this repository is |
| `package.json`, `.github/workflows/test.yml` | the npm scripts and the oldest Node version supported (18); CI, on that version. A push to a branch that is behind `main` can be red only because `main` has newer manifest keys (merge `main` into it), and `main` has no branch protection: a red check does not stop a merge |
| `.gitattributes` | keeps `NOTICE.md` on LF, so that `--fx-sheets` exports the same bytes from a Windows checkout |
| `scripts/make-assets.mjs` | `npm run assets`: renders `favicon.ico` and `assets/` (favicon, apple-touch-icon, 1200×630 social preview) with the engine |
| `skills/pixel-sprite-lab/SKILL.md` | instructions for coding agents |

Engine comments and some palette keys are in Indonesian.

## Self-check

`npm test` renders every preset and every character in `examples/` × pose × direction × frame at both sizes in Node and checks frame size, empty frames, pixels outside or touching the frame edge, feet on the anchor, that animations actually move, every environment item, and that every style and accessory is drawn by some preset or example, the flannel check (both colours, moves with the body), the sides of the sling bag and the watch, the `cast` release event (one per direction, on the release frame, inside the frame, in front of the body from the side, mirrored left/right), the action poses (frame counts, one-shot, `hold`, the `hit`/`release`/`takeoff`/`land` events per frame and direction, inside the frame, mirrored), every class on the mascot and every preset in every pose, direction and size (inside the frame, feet on the anchor; on the mascot and four presets also gear actually drawn, face unchanged, base character not changed; unknown class or weapon rejected), that every pixel of every frame and exported sheet comes from the engine palette (opaque: a ramp step of a material the frame defined; semi-transparent: the ground shadow) and that no debug marker colour (the magenta/cyan event dots or red marks of preview overlays) reaches a sheet, every effect frame for every element and size (frame count and size, not empty, inside the frame, hitbox inside the frame, elements differ; the element skills' `impact`/`tick` events on the right frames, inside the frame and its hitbox, nothing drawn below a ground anchor), the skill registry (each skill's pose has its trigger event, its effects and element exist, every element skill has its own effect), the status overlays (4 looping frames in every direction and size, inside the frame, palette only, every frame different, drawn on and around the body of the mascot and Nova), the skill presets (all built-ins valid, equal to `examples/skills.json`, consistent with the skill registry and with the pose and effect frame timings; 36 kinds of broken preset refused at the right field (12 of them in the round-5 fields `area`, `multiHit`, `moves` and `projectile.path`); timelines in order, hits inside the impact phase, hit-stop pausing the clock; `--skills` stopping on a broken file), the sound effects (every kit, status and built-in sound valid, rendered twice to the same samples, as long as its envelope, not silent, never clipping, no NaN, with a valid 16-bit mono 44.1 kHz WAV header that decodes to the same level; broken sounds refused at the right field; presets without `sfx` still valid; `--skills` writing every WAV), the sheet effects (every registered sheet: PNG size and frame count as its JSON says, 15 fps, one-shot ending on an empty frame, 67 ms frames, `impact`/`tick` events inside the frame, no pixel outside a frame cell or on a frame's edge, no debug marker colour, at most 2 % of coloured pixels more than 24° of hue from the element's ramp, the PNG's sha1 as recorded when it was rendered, its pixelfx source and `NOTICE.md` credit, the licence files present, nothing unregistered in `fx-sheets/`; for our own sheets also their source (our generator, seed, MIT, not in `NOTICE.md`), the ramp of their element, hits on the registry's frames, multi-strike events within half a frame of their preset's `multiHit` beat, and a re-render that gives the same bytes; the opt-in presets valid, equal to `examples/skills-sheets.json` and not built-in; and a mutation test: 14 broken pixelfx copies and 9 broken copies of an original, each caught by its own rule), the battle rules (the same seed replays the same fight, other seeds differ, every fight ends, turn order by speed, freeze skips, burn ticks, defend halves, poison rain splits its damage over three ticks; an area skill hits every living foe with its own roll, skips a KO foe, refuses an ally and replays with the seed; arrow rain splits each foe's damage over its three strikes), that the page copies of the mascot (`lab.js`, `rpg.js`) match `examples/farhan.json`, the foes (every built-in foe × pose × frame: frame size, palette only, inside the frame and off its edge, the same bytes when drawn twice, not empty, feet on the anchor except in the air, the bottom-centre anchor, `hit`/`release` only on frame 2 of attack/cast and inside the frame, every pose animated, hurt different from idle, ko held on a non-empty frame, the elite's crown and great tusks in every frame; the boss's crown dark in phase 1, lit in every `_p2` frame and lighting up through `phase2`, its idle head moving at least 2 px; the flyer clear of the floor in idle, attack and hurt and on it at the end of ko, the golem's relief lit on its cast; each of these rules shown to catch a render broken in its own way (23 mutations, among them a battle line-up of 4 foes, an unknown foe, a dark phase-2 crown and summons on the usual slots); every battle line-up 1 to 3 known foes placed inside the enemy half of the stage, playing to a winner on 10 seeds; the boss alone in the middle slot and its Lendir clear of its frame, every foe's top and damage numbers on the stage, phase 2 entered once at half HP with spd 13 from the next round, foe status overlays palette-only, deterministic and round the foe's box (on the boss the buff ring and the frost span most of it), `phase2Due` refusing a knocked-out boss and inherited keys; and the battle as the page plays it (`scripts/battle-node.cjs` runs `rpg-skills.js` in Node on 32 seeds): the transition only once the HP that caused it is shown, its `phase2` pose for its whole time and no action until it ends (also after a tick at the boss's own turn start), phase-1 sprites before it and only `_p2` ones after it (afterimages and the turn-order head, cut from the serpent's front end, included), the phase-2 line-up starting at half HP, lit, at spd 13, and no hero striking the boss while standing on a Lendir; Raungan buffing the elite and both bats; the battle's default path unchanged; their sheets palette-only; 40 kinds of broken foe preset (a flyer listing `cast`, `phase2` on a blob, the boss at 64×56, 80×64 or 80×72 (its phase-2 crown on the frame edge), and names of `Object.prototype` members such as `constructor` as family, part or element, among them) refused at the right field (among them sizes too small for a pose, checked against sizes around the limits that are accepted only if they pass the frame rules); `--skills` refused when it would replace a foe's skill; their skill presets valid and not built-in; stats, size and power as in the GDD; `examples/foes.json` equal to the built-ins; `--foes` stopping on a broken file; `--hitbox` on foe frames), the cave kit (every item and frame: every pixel opaque and one ramp step of a cave material, nothing drawn outside the item, whole tiles, bottom-centre anchor, footprint inside the item; walls and closed doors block, floors and open doors do not, a door of every state on every side; sealed doors pulse with 4 different frames (brightness rising to one peak and falling back) and differ clearly from closed ones; every east item is the mirror of its west twin and a wall's lip is on the side that faces the room; floor joints meet at every edge; the sample room in its grid; 9 mutations each caught by its rule), the Lendir's map walk (every frame palette only, inside the frame and off its edge, feet on the anchor, a face in every direction but `up`, with the eyes on the side it faces, leaning the way it walks, frames all different, the hop at least 4 px high, four different directions; the six battle foe sheets pinned to their pixels), the leaders' `attack_<dir>` in four directions (warrior, wizard, archer: four non-empty frames each, every direction different and the right one: wind-up and recovery nearest the idle of the same direction (from the back every frame), the swing and the hit point toward the side it faces, the down hit below the up one, a left/right swap and a front frame in the back swing caught), `--env`/`--map-foes` refusing unknown names (`constructor`, `__proto__` and `toString` too, with the option named) and 1.10 written only with them, the `--godot` data (round B: the rock, chests and campfire palette only, outlined with no half-transparent pixel, inside the item, bottom-centre anchor, a footprint, every frame different, the chest opening held on a frame unlike the closed one, flame in every campfire frame, 8 render mutations each caught; every agreed tile name present and each one the right item by side, state and size, exactly the 7 agreed objects with their states, footprints, loops and holds, nothing overlapping in the atlas, the atlas pixels of every tile and object frame equal to the render of its item and every status icon equal to `SE.Status.icon`, map foe boxes 3/4 of the frame wide and 2/3 high on the feet, `at` on every sheet (all 14 with `--fx-sheets all`), `--godot foo` refused with exit 2, every sized entry as the game's `frames_of` reads it; the sheet JSON copies equal to the repo's plus `at`, `fx_sheet.gd` with no `assert` in `load_sheet`, every preset and foe skill element with its effect sheet; the Naga's 11 animations; `--godot` changing nothing outside its own keys and files; the 1.11 fixture exact; 50 mutations each caught), that `index.html`, `rpg.html`, `foes.html` and `map.html` have the nav tabs and up-to-date `?v=` stamps, and the manifest (in memory with and without `--hitbox` and with `--class`, with `--skills`, with `--fx-sheets`, with `--foes`, with `--env` and `--map-foes`, with `--godot`, with `--godot --floors`, `level-up` and the floor bosses, the 1.0 to 1.27 fixtures and the keys they may not lose, and `export/manifest.json` on disk if it exists; the default has no hitboxes and stays well under the `--hitbox` size; hitboxes and events must lie inside their frames). If `export/` holds an older or `--chars` export, the disk check fails as stale: run `npm run export` again or delete `export/`.

The advanced classes (`selfcheck-advanced.mjs`): the registry (base class, the base class's weapon as default, gear taken from the base, exactly one head piece: a new one, or the Archmage's `wizardHat` from the base gear, `Rpg.classList` and `Acc.list` unchanged), `applyClass` adding exactly that piece and leaving the preset alone, every pose x direction x frame x size on the mascot, four presets and `examples/advanced.json` (idle on every preset) inside the frame, on the palette and on the anchor, the piece drawn in every direction and size and only on the head, the face equal to the base class's (Thief: down to the nose), the Archmage's hat in the stage 13 concept shape on the mascot and four presets (pointed: its top row at most a quarter of its widest row; a wide brim: at least 5 px wider than the head at 32x48, 4 at 24x32; a tall peak: at least 7 rows from the top row to the brim, 5 at 24x32; measured: top row 1-3 px, brim 21-22 px on a 16 px head and 7-8 rows, at 24x32 1-2 px, 16-17 px on 12 and 5 rows), the Archmage's silhouette equal to the Mage's on every character (all presets and every example; measured XOR 0, so no larger difference can be asked) and at least 220 px of another colour (24x32: 100; measured 231 and 106 at the least), nothing opaque on any advanced frame's top row, exactly one head piece per class (its own) even when the preset lists others in `acc`, and only that piece drawing pixels (the render equals the render with every other head piece's draw switched off), the Thief's bright accents (luma 140+) and dark body and its key colours (gold-tan straps in every direction, the veil's gold edge, the cream bag), the 1.13 export (6 x 464 frames, `baseClass`; a character's own weapon valid; 1.13 also with 1.12 or `--godot` content), 1.13 only when asked, `gear` with an advanced class refused, `constructor`/`__proto__`/`toString` refused as unknown class (also next to `gear`), weapon or style, the 1.13 sample (`fixtures/manifest-v1.13.json`, the Thief alone, `--vfx none`) exact; 39 mutations each caught by its rule (among them the hat flattened to a pillbox, without its brim, as a low cone, back to the 64d4f27 kuluk, and the Archmage in the Mage's colours).

## Fonts

The page bundles one font file and links none: `assets/fonts/pixelify-sans-600.woff2` (about 4 KB), a Latin subset of [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans) at weight 600, used for headings and buttons. It is licensed under the SIL Open Font License 1.1; the licence text is in [`assets/fonts/OFL.txt`](../assets/fonts/OFL.txt). Body text uses the system font stack (`system-ui`, `Segoe UI`, `Roboto`, `sans-serif`; `ui-monospace`, `Consolas` for code).

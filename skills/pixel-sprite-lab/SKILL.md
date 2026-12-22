---
name: pixel-sprite-lab
description: "Generate pixel-art character sprite sheets (32x48 and 24x32, 18 poses x 4 directions, including cast, attack, hurt, jump and KO actions) with optional RPG classes (wizard with staff, warrior with sword, archer with bow, and six advanced classes on top of them: paladin, berserker, archmage, priest, hunter, thief), plus effect sheets in any element colour (fireball, explosion, slash, arrow and the element skills ice spike, thunder bolt, poison rain and heal), status effect overlays (burn, freeze, poison, stun, power up), validated JSON skill presets (pose, effect, timing, hit-stop, shake, damage, status, procedural sound effects exported as WAV), non-human foes (slime, mushroom, wild boar, elite boar, cave bat, temple stone golem and the two-phase crowned cave dragon boss Naga Gua from blob, quadruped, flyer, golem and serpent families, facing right, idle/attack/cast/hurt/KO plus phase-2 poses), an opt-in top-down 3/4 cave tileset for a dungeon map (16 px floors, 16x32 walls, corners, open/closed/sealed doors on four sides) with a four-way map walk for the moss slime, and a JSON manifest with frame events (and hitboxes with --hitbox), using Pixel Sprite Lab's dependency-free Node CLI. Use when someone wants game-ready pixel characters, walk cycles, RPG heroes, attack or spell effects, enemy monsters, skill or status data for a turn-based battle, or a sprite atlas built from a description of hair, clothes, colours and accessories."
---

# Pixel Sprite Lab

Turns a JSON description of characters into PNG sprite sheets and a `manifest.json`. Needs Node.js 18+ and nothing else (no `npm install`).

**`<skill-dir>`** below is the folder that contains this `SKILL.md`; everything the CLI needs (`export-sheet.mjs`, `engine/`, `presets.js`, `examples/`) is inside it. Use the absolute path you loaded this file from, for example `.claude/skills/pixel-sprite-lab` (project install), `~/.claude/skills/pixel-sprite-lab` (global install) or `skills/pixel-sprite-lab` (source repository). Run commands from the user's project folder, not from `<skill-dir>`, and never write output into `<skill-dir>`: a skill update replaces it.

## 1. Write the characters file

A JSON array; one object per character. Required: `name`, `hair.style`, `top.style`, `bottom.style`, `shoes.style`.

```json
[
  {
    "name": "Robin",
    "accent": "#3f78c0",
    "skin": "terang",
    "eye": "biru",
    "hair": { "style": "ponytail", "color": "merah" },
    "top": { "style": "hoodie", "color": "#3f78c0", "color2": "#eeeae2" },
    "bottom": { "style": "jeans", "color": "#33384a" },
    "shoes": { "style": "sneakers", "color": "#eeeae2" },
    "acc": ["headset", "watch"],
    "prop": "tablet",
    "blush": true
  }
]
```

Allowed values (exact strings):

- `hair.style`: crop, sidepart, spiky, bob, long, ponytail, bun, curly, buzz, textured (short, thick, standing up), frenchcrop (flat textured top, blunt fringe), quiff (front swept up), comma (side-swept fringe with a curled tip), hijab
- `top.style`: tee, kemeja (button shirt), batik, suit, hoodie, cardigan, vest, jacket, flannel (buffalo check: `color` x `color2`, open over a tee in `top.shirt`; `"open": false` buttons it; `"sleeve": { "cover": 0.55, "roll": true }` rolls the sleeves)
- `bottom.style`: slacks, jeans, cargo, skirt, longskirt, shorts
- `shoes.style`: sneakers, formal, boots, flats
- `acc` (array): glasses, roundGlasses, headset, beanie, cap, tie, lanyard, scarf, watch (left wrist), backpack, sling (crossbody bag: strap on the left shoulder, bag on the right hip), hairclip, earrings, pen
- `skin`: porselen, terang, kuning, sawo, cokelat, gelap (light to dark), or a hex colour
- `eye`: cokelat, hitam, hijau, biru, or hex
- `prop` (held while reading): book, tablet, clipboard
- Colours: hex like `#3f78c0` is always safe. Palette keys from `<skill-dir>/engine/palette.js` also work (`hitam` black, `cokelat` brown, `cokelatTua` dark brown, `pirang` blond, `merah` red, `abu` grey, `biru` blue, `ungu` purple).
- Optional: `id` (file name; default is the lowercased name, `"Sam Lee"` -> `sam-lee`), `accent` (team colour for lanyards and prints), `team`, `teamName`, `colors` (`hat`, `tie`, `scarf`, `bag`, `frame`, `prop`; `bag` also colours the sling), `lashes`, `blush`, `smile` (smiling mouth at rest).
- RPG (optional): `class`: wizard (staff, robe, pointed hat; drops cap/beanie/headset), warrior (sword, light armour, pauldrons), archer (bow, quiver, bracer; drops backpack). A class only adds layers, so it works on any character. `weapon`: sword, staff or bow, overrides the class weapon or gives one without a class. Class colours go in `colors`: `robe`, `gem` (staff orb), `armor`, `leather`.
- Advanced classes (optional, manifest 1.13): `class`: paladin or berserker (warrior + gold `jamang` crown band / red `ikat` headband), archmage or priest (wizard in blue with its own pointed wide-brim hat, the same silhouette as the Mage / wizard without the pointed hat + white `udeng` head cloth), hunter or thief (archer + `caping` bamboo hat / purple `cadar` veil with a gold edge). Same default weapon, poses and events as the base class, exactly one head piece: they drop every other one (cap, beanie, headset, the new pieces, and the wizard hat except on the archmage), hunter and thief also the backpack. `weapon` may be set as on any character (events follow it). The GDD's advanced "Wizard" is `archmage` (`wizard` is the base Mage). `<skill-dir>/examples/advanced.json` has all six. Do not set `gear` for them: `--chars` refuses `gear` with an advanced class (a character with `gear` skips its class).

`<skill-dir>/examples/characters.json` is a working two-character file to copy from; `<skill-dir>/examples/rpg.json` shows classes and a weapon override. Write the user's file in their project (e.g. `sprites/characters.json`), not in `<skill-dir>`.

## 2. Export

```bash
node <skill-dir>/export-sheet.mjs --chars <skill-dir>/examples/characters.json --out out/custom
```

Prints `exported 2 characters, 5 VFX, 5 statuses: 17 PNG (230 KB) + manifest.json -> out/custom` (path separator depends on the OS) and exits 0. `--chars` and `--out` are relative to the current directory. Without `--chars` it exports the 27 built-in example characters; without `--out` it writes to `./export` in the current directory.

Effects (fireball, explosion, slash, arrow, icespike, thunder, poisonrain, heal) come in the colours given by `--vfx`: built-in elements `fire`, `ice`, `electric`, `poison`, `light` (healing green and white), or `name=#hex` for any colour. Each sheet holds every effect in that colour. Default: all five elements. `--vfx none` skips effects. Each element has its own skill: fire = fireball + explosion, ice = icespike, electric = thunder, poison = poisonrain, light = heal.

```bash
node <skill-dir>/export-sheet.mjs --chars sprites/characters.json --out out/game --vfx fire,ice,arcane=#9a6ae0
```

`--hitbox` adds `hitbox: { x, y, w, h }` to every frame in the manifest, and the damage box to each `hit` event (off by default; it makes the manifest about 1.6 times larger). Use it when the game needs collision boxes from the manifest.

`--class wizard|warrior|archer` gives that class to every character without a `class` of its own (`node <skill-dir>/export-sheet.mjs --class warrior --out out/warriors` turns all 27 built-in characters into warriors). The manifest records `class` and `weapon` per character. An advanced class (`--class paladin`, `berserker`, `archmage`, `priest`, `hunter`, `thief`) also writes `baseClass` and `minorVersion: 13`; without one nothing changes.

`--skills <file.json>` checks skill presets (see [Skill presets](#skill-presets)) and copies them into `manifest.skills`; `--skills builtin` uses the seven built-in ones. It also writes each skill's and status's sound to `sfx/*.wav` (16-bit PCM mono, 44.1 kHz), listed in `manifest.sfx.sounds[name] = { file, ms }` (`<skill>_cast`, `<skill>_travel`, `<skill>_impact`, `status_<id>`).

`--fx-sheets all` (or a comma list of ids) adds the **sheet effects**: big one-shot spell effects in our element colours plus white, at 15 fps, 1:1, facing right, listed in `manifest.fxSheets` (manifest minorVersion 7). Two kinds:

- **Ours** (`fireball-blast`, `keris-batik`, `wayang-gunungan`): drawn by our own seeded generator `fx-forge.mjs`, MIT like the rest of the tool, no attribution needed. `fireball-blast` is a big fireball landing (fire); `keris-batik` a keris thrust-slash whose wavy trail is printed with parang batik and breaks into kawung flowers (element `batik`, sogan brown to mori cream); `wayang-gunungan` a wayang kulit shadow spell: lamp, a gunungan rising, twirling and falling apart (element `shadow`, indigo to lamp gold); `meteor-rain` a meteor on each foe after a heating shadow on the ground (element `meteor`); `flash-cut` four cuts of light from the points a warrior blinks to (element `flash`); `arrow-rain` an arrow volley falling on each foe (element `gale`); `black-hole` a vortex on the middle of the foes that pulls and bursts (element `void`, manifest `at: "group"`). Only the techniques (additive glow, particles, ordered dithering, seeds, windup/hit/freeze/recovery) were learned from pixelfx's documentation; no pixelfx code.
- **pixelfx** (`fire-burst`, `fire-ring`, `ice-fall`, `thunder-strike`, `acid-splash`, `heal-pillar`, `hit-spark`): rendered from [pixelfx](https://github.com/patch-gg/pixelfx) (MIT, © 2026 Patch and Hugo Duprez). Exporting any of them also copies `fx-sheets/NOTICE.md`; they may be used commercially but **keep `fx-sheets/NOTICE.md` with them and credit pixelfx**.

`--fx-sheets` copies `fx-sheets/<id>.png` into `<out>`. Off by default: everything else the tool makes needs no attribution. Unlike characters, these sheets hold alpha and glow; their own checks (15 fps, one-shot ending empty, hits as `impact`/`tick` events, colours near the element's ramp) run in the source repository's `npm test`.

**`level-up`** (ours, 1.12) is a UI effect, not a spell: the "Level Up!" moment over a hero (a gold ring at the feet, light and motes rising through the body, small stars above the head; no text, the game writes it), 18 frames at 15 fps, element `gold` (a sheet-only ramp), `skill: null`, no events, anchor on the hero's feet, drawn over the hero. It is exported only by name (`--fx-sheets level-up` or in a list), never by `all`, so `--fx-sheets all` writes what it did; naming it makes the manifest minorVersion 12.

**Skill variants** (ours, ELYVANE GDD v0.5 6c): `tebasan-suci`, `perisai-doa`, `tebasan-darah`, `badai-pedang`, `rantai-petir`, `badai-es`, `berkah`, `penyucian`, `doa-bersama`, `hujan-panah-api`, `tusukan-bayangan`, `curi`, `tarian-bayangan`: an existing effect (slash, heal, thunder, icespike, flash-cut, arrow-rain, keris-batik, wayang-gunungan) in another colour, same frames, same skill, anchor and hits as their base. Only by name, never by `all`; the manifest version does not change. Panah Api / Panah Es are the `fire` / `ice` arrows of `--vfx`. `--icons all` (opt-in, minorVersion 15) adds `icons-skill.png` + `manifest.icons.skill.icons.lindungi` `{ x, y, w, h }` (16x16 shield for Lindungi). Two new effects, also named only: `pilar-cahaya` (a pillar of light from the ground, for the `cahaya` preset) and `sinar-turun` (a ray from above, healing, for `kebangkitan`); the presets are in `examples/skills-elyvane.json`.

**ELYVANE icons and village** (ours, GDD v0.5 6, 7 and 9; minorVersion 16, each opt-in by name): `--icons weapon,armor,accessory,node` adds 16x16 icons with the game's own ids: 12 weapons (`pedang_besi` ... `busur_taring`), 12 armours (`zirah_1` ... `baju_kulit_4`), 5 accessories (`jimat_es`, `sabuk_tenaga`, `gunungan_kecil`, `cincin_lumut`, `kalung_taring`) and all 48 skill tree nodes (`keris` ... `tarian_bayangan`; the five upgrades are their skill's icon with a "+"), plus `fireball`, `arrow` and `plus` (a plus sign standing alone, larger than the one on an upgrade and without its plate). One sheet per group, `icons-<group>.png` + `manifest.icons.<group>.icons[id]`. `--icons all` stays the 1.15 group (`skill`); combine as `--icons all,weapon,armor,accessory,node`. `--village` adds `village-desa-watu.png` (the 480x270 backdrop of Desa Watu) + `manifest.village` (`spots[npc id]` = where each villager's feet go) and `npcs-<WxH>/<id>.png` + `manifest.npcs` (`npc-penginapan`, `npc-toko`: idle in four directions, both sizes).

**ELYVANE battle backdrop** (ours, opt-in, minorVersion 17): `--battle-bg` adds `battle-gua-lumut.png` + `manifest.battleBg` `{ id: "gua-lumut", name, sheet, w: 480, h: 270, floorY: 110 }`: the side view of Gua Lumut in the cave kit's colours, dark and low in contrast, one picture for all three cave floors. Draw it at (0, 0) 1:1 behind the units; the wall ends at `floorY` and everything below is flat floor. `SE.BattleBg.render()` gives the pixels.

**ELYVANE chapter 1 Hutan Tepi** (ours, opt-in, minorVersion 18): `--godot --hutan` (without `--godot`: exit 1) adds `env-hutan-godot.png` + `manifest.env.hutan`, shaped like `env.cave`: the 16 px village and forest kit by the game's names. Terrain by position (`path_*` walkable, `water_*` 4-frame river that blocks, `cliff_*` the raised ground's rim): `<t>_center`, `<t>_n|s|w|e` (that side is another terrain), `<t>_corner_outer_<nw|ne|sw|se>`, `<t>_corner_inner_<nw|ne|sw|se>`; `cliff_s`, `cliff_corner_outer_sw|se` and `cliff_corner_inner_sw|se` are 16x32 (a rock face, footprint 1x2), `cliff_stairs` walkable. Plus `grass_a|b|flower`, `tree_rindang|cemara|kelapa`, `bush`, `fence_h|v`, `fence_h_broken`, `well`, `house_darmo|inn|shop`, `hut_laras`, `bridge_end_w|e`, and objects `thorn_bush { closed, cut }`, `bridge_mid { intact, broken }`. `SE.EnvHutan.sampleMap()` lays out one 480x270 screen. The houses, `hut_laras` and `well` are drawn to stand out (a shaded side wall, an eave shadow, window shutters and flower boxes, a stone footing with steps, a lit and a shaded roof slope); this changed their pixels after the first 1.18 export, not their names, sizes or footprints.

`--foes builtin` (or `--foes <file.json>`: `"pixel-sprite-foe"` v1 presets, one object or an array; see [Foes](#foes)) adds non-human foes: one sheet each at `foes-<WxH>/<id>.png`, `manifest.foes`, and their skill presets in `manifest.skills` (manifest minorVersion 8, or 9 when a foe has a phase 2). `--foes` also takes a comma list of built-in ids and `builtin`, which may name the **floor bosses** of the 3-floor adventure (GDD v0.5): `--foes builtin,golem-penjaga`. Floor 1 `golem-penjaga` (Golem Penjaga: the temple golem drawn at 64x64, darker stone, gold eyes (its carvings light up gold when it casts), a gilded roof; HP 200, spd 6, `hantam`, `kulit-batu`) is new and only exported when named (minorVersion 12); floor 2 is the built-in `babi-hutan-raja` (64x40, gold crown) and floor 3 `naga-gua`, both unchanged. `SE.Foes.FLOOR_BOSSES` lists the three ids in floor order.

`--env cave` adds the Gua Lumut cave kit for a top-down 3/4 dungeon map (`env-cave.png`, `manifest.envKits.cave`: stone floors a/b, the north wall face 16x32, south/west/east walls seen from above, inner and outer corners, doors `cave_door_<up|down|left|right>_<open|closed|sealed>`, sealed ones looping 4 frames). `--map-foes builtin` adds the map walk of roaming foes (`map-foes/<id>.png`, `manifest.mapFoes`; so far `lendir-lumut`, 32x24 like its battle sprite): `idle_<dir>` and `walk_<dir>` for down, up, left, right. Either one makes the manifest minorVersion 10; without them nothing changes. The leaders' map swing is the existing `attack_<dir>` of the 32x48 sheet.

`--godot` (opt-in, manifest minorVersion 11; without it none of this is written) adds what a Godot 4 game needs to load `<out>` at run time as `res://assets/sprite_lab/` (PNG + JSON only: no `.tres`, `.tscn`, TileSet or plugin; the game builds `SpriteFrames` itself, 10 fps, a frame lasting `duration / 100`): `env-cave-godot.png` + `manifest.env.cave` (the cave tiles `floor_a`, `floor_b`, `wall_straight_<n|s|w|e>`, `wall_corner_outer_<nw|ne|sw|se>`, `wall_corner_inner_<nw|ne|sw|se>`, `door_<up|down|left|right>_<open|closed|sealed>` and `rock` (16x32, blocks 1x2) as `{ item, x, y, w, h, anchor, footprint, animation? }`; objects `door_<side>`, `chest`, `chest_relic`, `campfire` as `{ frameW, frameH, anchor, states: { <state>: { animation, footprint } } }`; animations `<object>_<state>` with frames, `loop`, `hold`), `status-icons.png` + `manifest.status.icons` (7x7 HUD icons), `manifest.mapFoes[id].footprint` (collision box `{ x, y, w, h }` px on the feet), `at` on every `fxSheets` entry (`ground`, `contact`, `group`), an effect sheet for every skill element (a hex `#9a6ae0` as `9a6ae0`, even with `--vfx none` or when `--vfx` already named that colour) and `manifest.godot` (`root`, `fps: 10`, `textureFilter: "nearest"`). `--fx-sheets` also copies `fx-sheets/<id>.json` (with `meta.spriteLab.at`), which `docs/godot/fx_sheet.gd` reads; it does so with or without `--godot`, the one new file outside it.

`--floors` (with `--godot` only, else `Error: --floors needs --godot`, exit 1, nothing written; manifest minorVersion 12) adds the 3-floor adventure's map data: the **stairs down** a beaten boss room becomes, as tiles `stairs_down` (still) and `stairs_down_glow` (4 frames looping: gold motes rising, the kawung on the rim pulsing) and the object `stairs_down` (states `still`, `glow`), 32x32, walkable (`footprint: null`: the game moves the party down when it steps on it), packed in a strip **below** the 1.11 atlas in `env-cave-godot.png`, so every 1.11 rect stays where it was; a collision box `footprint` `{ x, y, w, h }` on every `manifest.foes[id].sizes[WxH]` (where the foe stands on the map: as wide as its idle frame, a third of its height, bottom on the anchor row); and `manifest.godot.floors: true`. Without `--floors` the `--godot` export is the 1.11 one, byte for byte.

An unknown class fails with `Error: --class: unknown class "mage" (one of: wizard, warrior, archer, paladin, berserker, archmage, priest, hunter, thief)`; an unknown element fails with `Error: unknown element: lava (one of: fire, ice, electric, poison, light, or a hex colour)` before anything is written.

## 3. Output

```
<out>/manifest.json
<out>/env.png                 # environment atlas (floors, walls, furniture)
<out>/chars-32x48/<id>.png    # 128x3456: 4 frame columns x 72 rows (18 poses x 4 directions)
<out>/chars-24x32/<id>.png    # 96x2304
<out>/vfx-32x48/<name>.png    # 288x492: fireball 16x16 (rows down, up, left, right; 4 frames), explosion 32x32 (6 frames), slash 32x32 (4 rows, 4 frames), arrow 16x16 (4 rows, 2 frames),
                              #          icespike 32x32 (6), thunder 32x64 (5), poisonrain 48x60 (6), heal 32x48 (6)
<out>/vfx-24x32/<name>.png    # 216x369: the same at 3/4 scale
<out>/status-32x48.png        # 128x960: 4 frames x 20 rows (burn, freeze, poison, stun, buff x down, up, left, right)
<out>/status-24x32.png        # 96x640
<out>/fx-sheets/<id>.png      # with --fx-sheets: one sheet effect per file (frames in a grid; rects in manifest.fxSheets[id].frames)
<out>/fx-sheets/<id>.json     # with --fx-sheets: its sheet JSON (meta.spriteLab.at added), for docs/godot/fx_sheet.gd
<out>/foes-<WxH>/<id>.png     # with --foes: one sheet per foe, rows = its poses (idle, attack, cast, hurt, ko; a boss then the same poses in phase 2 and the phase2 transition), 4 frame columns, facing right
<out>/env-cave.png            # with --env cave: the cave kit (items, rects, side, state in manifest.envKits.cave)
<out>/map-foes/<id>.png       # with --map-foes: 8 rows (idle, walk x down, up, left, right) x 4 frame columns
<out>/env-cave-godot.png      # with --godot: cave tiles, rock, doors, chests, campfire (manifest.env.cave); --floors adds the stairs in a strip below
<out>/status-icons.png        # with --godot: 7x7 status icons in one row (manifest.status.icons)
<out>/icons-<group>.png       # with --icons: 16x16 icons in one row (manifest.icons[group])
<out>/village-desa-watu.png   # with --village: the 480x270 backdrop (manifest.village)
<out>/battle-gua-lumut.png    # with --battle-bg: the 480x270 battle backdrop (manifest.battleBg)
<out>/env-hutan-godot.png     # with --godot --hutan: the chapter 1 village and forest kit (manifest.env.hutan)
<out>/npcs-<WxH>/<id>.png     # with --village: a villager, 4 rows (idle down, up, left, right) x 4 frames (manifest.npcs)
<out>/fx-sheets/NOTICE.md     # with --fx-sheets and a pixelfx id: pixelfx licence and credits, keep it with the sheets
```

Read frame rects from the manifest instead of computing them:
`manifest.characters[id].sizes["32x48"].animations["walk_left"].frames` -> `[{ x, y, w, h, duration }]` (duration in ms).
Anchor (feet) is `sizes[...].anchor`: `{16, 46}` at 32x48, `{12, 30}` at 24x32. Poses: idle, walk, sit, type, talk, read, run, cheer, stretch, play, game, use, sleep, cast, attack, hurt, jump, ko. Directions: down (front), up (back), left, right. `manifest.conventions` restates the layout, anchor and duration unit; `manifest.env` describes the environment atlas (`items[id].frames`, `anchor`, `footprint`, `seats`).

Manifest `version: 1, minorVersion: 8` (`9` when a foe has a phase 2, `10` with `--env` or `--map-foes`, which wins over 9, `11` with `--godot`, which wins over both, `12` with `--floors`, `--fx-sheets` naming `level-up` or `--foes` naming a floor boss, which wins over those, `13` with an advanced class, which wins over those, `14` with `--body`, which wins over those, `15` with `--icons`, which wins over those, `16` with the icon groups `weapon`, `armor`, `accessory`, `node` or `--village`, which wins over those, `17` with `--battle-bg`, which wins over those, `18` with `--godot --hutan`, `19` with `--map-foes chapter1`, `20` with `--godot --hutan --lights`, `21` with `--godot --hutan --lights --ambient`, which wins over those, `22` with `--npcs`, which wins over all). Additions over 1.0 are optional fields only, and older rects do not move (new pose rows come after `cast`, new effect rows after the existing effects):

- With `--hitbox`, every character frame has `hitbox: { x, y, w, h }` (opaque pixels, from the frame top-left).
- `cast_<dir>` (4 frames: 180, 140, 120, 260 ms, `loop: false`) has `events: [{ type: "release", x, y }]` on frame index 2: spawn the projectile with its anchor on that point when the frame starts. Play `cast` once, then return to `idle`.
- `attack_<dir>` (4 frames: 130, 70, 110, 220 ms, one-shot) has one event on frame index 2: `hit` (contact point of the weapon or fist; with `--hitbox` it also carries `hitbox`, the damage area) or, for a bow, `release` at the arrow tip.
- `hurt_<dir>` (3 frames: 90, 170, 220 ms, one-shot). `jump_<dir>` (4 frames: 110, 150, 170, 130 ms, one-shot) has `takeoff` on frame index 1 and `land` on index 3 (foot point): raise the sprite between them. `ko_<dir>` (4 frames: 130, 150, 170, 900 ms) has `hold: true`: stay on the last frame.
- `manifest.characters[id].class` / `.weapon` are present when set; `.baseClass` (1.13) for an advanced class (`paladin` -> `warrior`): treat the character as that base class if you only know the three.
- Element skills (1.3, one-shot, one row each): `icespike` (spikes grow from the ground under the target, hold, shatter; `impact` on frame index 2), `thunder` (bolt from a cloud down to the target, flash, sparks; `impact` on index 1), `poisonrain` (cloud, rain over a wide area, bubbling puddle and smoke; `tick` on indexes 2, 3, 4), `heal` (rings and plus signs rising around the caster; `tick` on indexes 2, 3). Their `anchor` is a ground point: put it on the target's foot anchor (heal: the caster's). Frame `events: [{ type, x, y }]` mark when damage (or healing) applies; with `--hitbox` those frames also carry the area. `conventions.vfxAnchor` restates where each effect's anchor goes.
- Status overlays (1.4, always): `manifest.status.effects[id]` = `{ name, tick?, skip?, atk? }` (tick: share of max HP lost at the start of each turn, burn 0.06, poison 0.08; skip: the turn is lost, freeze and stun; atk: damage multiplier, buff 1.3) and `manifest.status.sizes["32x48" | "24x32"]` = `{ sheet, frameW, frameH, anchor, animations }` with looping `<status>_<dir>` animations. Frame size and anchor equal the character's: draw the overlay over the character at the same position and facing.
- `manifest.skills` (1.4, only with `--skills`): the skill presets by id.
- `manifest.fxSheets[id]` (1.5, only with `--fx-sheets`): `{ sheet, sheetW, sheetH, element, skill, fps: 15, loop: false, frameW, frameH, anchor, blend: "mix", hitStop, shake, frames: [{ x, y, w, h, duration, events? }], source }`. Put `anchor` on the target's feet (`heal-pillar`: the caster's; `hit-spark`: the weapon's contact point), mirror for left. Line the first `impact`/`tick` frame up with the skill's first hit; the skill preset's `hitStop`/`shake` win over the suggestions here. Draw with normal alpha blending (`"add"` glows more on dark backgrounds). `source.lib` is `"pixel-sprite-lab"` for our own sheets (1.6: `generator`, `effect`, `seed`, `license: "MIT"`) or `"pixelfx"` (effect, commit, licence, notice). `at: "group"` (1.7, `black-hole`): play it once on the middle of the targets' feet; otherwise an area skill plays it on each target. Godot importer: `docs/godot/fx_sheet.gd` in the source repository.
- `manifest.envKits[kit]` (1.10, only with `--env`): `{ name, sheet, sheetW, sheetH, tile: 16, items }`, items as in `manifest.env` plus `side` and `state`. Place an item with its top-left at `(col * 16, (row + 1) * 16 - h)` (col = leftmost tile, row = bottom tile); `anchor` = bottom centre for y-sort; `footprint` = tiles that block walking (bottom row on row), `null` = walkable.
- `manifest.mapFoes[id]` (1.10, only with `--map-foes`): `{ name, size, directions, sheet, sheetW, sheetH, frameW, frameH, anchor, animations }`, animations `idle_<dir>` (2 frames, 320 ms) and `walk_<dir>` (4 frames: 110, 90, 120, 140 ms, one hop), all looping. 1.11 (`--godot`): `footprint` `{ x, y, w, h }`. 1.14 (`--godot --map-foes --body`, else exit 1): `body` `{ x, y, w, h }` px, the box whose touch starts a fight = the bounding box of the opaque pixels (alpha 255, not the soft ground shadow) of all idle frames, four directions together, not shrunk (Lendir: 24x17 at 4, 6).
- `manifest.env.cave`, `manifest.status.icons`, `manifest.godot` and `fxSheets[id].at` on every sheet (1.11, only with `--godot`): see `--godot` above.
- 1.16, each only when asked: `manifest.icons.weapon|armor|accessory|node` as `icons.skill`; `manifest.village` `{ id, name, sheet, w: 480, h: 270, spots: { <npc id>: { x, y } } }`; `manifest.npcs[id]` `{ name, accent, sizes }`, `sizes` as a character's with `idle_<dir>` only.
- 1.17, only with `--battle-bg`: `manifest.battleBg` `{ id, name, sheet, w: 480, h: 270, floorY }`.
- 1.22, only with `--npcs`: `manifest.villagers[id]` `{ name, role, accent, sizes }` for `mbah-darmo`, `pak-wiryo`, `nyi-laras`, `tole` (sheets `villagers-<WxH>/<id>.png`, shaped like a character's sizes with only `idle_<dir>` and `walk_<dir>`; Tole is a child drawn with the small body in the large frame, about two thirds as tall); `manifest.animals["si-belang"]` `{ name, sheet: "animals/si-belang.png", sheetW, sheetH, frameW: 24, frameH: 24, anchor, animations }` (idle 2 x 420 ms, walk 4 x 140 ms, four directions); `conventions.villagers`. Separate from `--village` (1.16), which stays unchanged.
- 1.21, only with `--godot --hutan --lights --ambient`: in `env.hutan`, the props `bench`, `crate`, `barrel`, `pot`, `woodpile`, `stump`, `rock`, `rock_big`, `mushrooms`, `fallen_log`, `flowerbed`, `stepping_stones`, `grass_tuft` (3 frames x 420 ms), `wildflowers`, the forest trees `tree_pakis` (tree fern, 64x88) and the mossy `tree_pakis_mossy`, `tree_rindang_mossy` (64x88), `tree_cemara_mossy` (40x80); `manifest.ambient` `{ sheet: "ambient.png", sheetW, sheetH, sprites, critters }`: `sprites[name]` `{ item, w, h, anchor, loop, frames }` for `smoke_puff_s`, `smoke_puff`, `smoke_puff_l` (5, 8, 14 px), `butterfly_pink|gold|blue`, `bird`; `critters.chicken|cat` `{ sheet, frameW, frameH, anchor, animations: { idle_left, idle_right, walk_left, walk_right } }`; `conventions.ambient`. The atlas grows to 256x592 and is laid out again, with the same pixels and the rects moved, so copy the PNG and the manifest together. The 1.20 export is unchanged without `--ambient`.
- 1.20, only with `--godot --hutan --lights`: in `env.hutan`, `street_lamp`, `torch`, `campfire` and the objects `batu_ukir {dim, lit}`, `papan {blank, posted}`, `segel_gua {sealed, lit}`, `lumut {glow}`; tiles and object states that shine carry `lights` `[{ x, y, rx, ry, a, c }]`, `panes` `[{ x, y, w, h }]`, `smoke` `{ x, y }` and `flicker: 1`, noted by the engine while drawing; `conventions.lights`. The atlas grows to 256x496 and is laid out again. Each tile keeps its pixels, size, anchor and footprint, but its rect moves, so read `x`/`y` from the manifest and copy the PNG and the manifest together.
- 1.19, only when `--map-foes` names `chapter1` (or `jamur-racun`, `babi-hutan`): their `mapFoes[id]` entries (same shape; Jamur 32x32, Babi 48x32) and `conventions.mapWalk`. Jamur hops like the slime; Babi trots (`left`/`right` = the battle side view, the plan mirrored for left so the light stays top left; `down`/`up` = front and back views, a diagonal pair of hooves lifted per step). `--map-foes builtin` is still the Lendir only, unchanged. The boss Babi Hutan Raja has no map walk yet.
- 1.18, only with `--godot --hutan`: `manifest.env.hutan` `{ name, sheet, sheetW, sheetH, tile: 16, tiles, objects, animations }` as `env.cave`; a river tile's animation is `{ tile, loop, frames }`.
- 1.12, each only when asked: with `--godot --floors` the stairs in `env.cave` (tiles `stairs_down`, `stairs_down_glow`, object `stairs_down`, animations `stairs_down_still`, `stairs_down_glow`), `foes[id].sizes[WxH].footprint`, `godot.floors: true` and `conventions.floors`; with `level-up`, `fxSheets["level-up"]` (`skill: null`, no frame events) and `conventions.uiSheets`; with `golem-penjaga`, that foe.
- `manifest.foes[id]` (1.8, only with `--foes`): `{ name, family, element, stats?: { hp, spd }, skills: [skill ids in manifest.skills], poses, directions: ["right"], sizes: { "WxH": { sheet, sheetW, sheetH, frameW, frameH, anchor, center, top, animations } } }`. One size per foe, drawn facing right only (mirror it yourself if a foe must face left). Animations `<pose>_right` use the character timings and events (`attack` `hit` / `cast` `release` on frame index 2, `ko` `hold: true`); `idle` is 4 looping frames (240, 180, 240, 180 ms). `anchor` = bottom centre of the feet (`{ W/2, H-2 }`), put it on the characters' floor line; `center` = where an effect at the target lands; `top` = top of the body, draw damage numbers and the status icon above it. 1.9: a foe listing `phase2` (the boss) has, after its phase-1 rows, `<pose>_p2_right` for every other pose (`phase: 2`, same frames, timings and events, crown alight) and last `phase2_right` (4 frames: 220, 180, 320, 420 ms, `hold: true`): play `phase2_right` once when the boss enters phase 2, then use the `_p2` animations.
- `manifest.vfx[name].sizes["32x48" | "24x32"]` = `{ sheet, sheetW, sheetH, animations }` with `fireball_<dir>` (loop), `explosion` (one-shot), `slash_<dir>` (one-shot crescent, 50/60/70/90 ms) and `arrow_<dir>` (loop, 2 x 80 ms); each animation has `frameW`, `frameH`, `anchor` (ball/blast centre, slash apex, arrow head) and, with `--hitbox`, frames with `hitbox` (damage area; late explosion frames and the last slash frame have none). `base`/`core` give the colours used.

Spell loop for a game: play `cast_right`; at the `release` frame put `vfx.fire...fireball_right` at `characterTopLeft + event`; move it; when its frame `hitbox` (needs `--hitbox`) overlaps the target's `hitbox`, play `explosion` once at the contact point. Melee: play `attack_right`; at the `hit` frame play `slash_right` with its anchor on the event and test the event `hitbox`. Bow: at `release` spawn `arrow_right` and move it like the fireball. The target plays `hurt`, or `ko` when it runs out of health. Element skill: play `cast_right`; at `release` play `icespike` (or `thunder`, `poisonrain`) once on the target's feet and apply damage on each frame with an `impact` or `tick` event; `heal` goes on the caster's own feet and restores health on each `tick`.

Adding an effect (source repository): one entry in `EFFECTS` in `engine/vfx.js`, appended after the existing ones (`frames` in ms, `loop`, `dirs`, `size: { L, S }`, optional `h` for a non-square frame and `ground` for a ground anchor, and `draw(cv, k, frame, dir)` returning `{ anchor, hitbox, events }`), plus its frame count, size and event frames in `VFX_SPEC` in `selfcheck.mjs`. Sheets, manifest and the RPG Kit Effects gallery follow automatically. A skill for the arena is one entry in `SKILLS` in `engine/rpg.js` (`element`, `pose`, `on`, `projectile`/`impact`, `at: 'target' | 'self'`, `react`); a new element is one entry in `ELEMENTS` in `engine/vfx.js`.

## Skill presets

A skill preset is one JSON object that combines a caster pose, a projectile and/or effect, timing and the hit. `<skill-dir>/examples/skills.json` holds fireball, icespike, thunder, poisonrain, heal, slash and arrow; copy one and change it. `<skill-dir>/examples/skills-sheets.json` holds two opt-in presets made for our own sheet effects: `keris` (warrior, `attack` + `hit`, hit at 200 ms; its engine effect is `slash`, the `keris-batik` sheet replaces it at the contact point) and `wayang` (wizard, `cast` + `release`, hit at 950 ms; engine effect `thunder`, replaced by `wayang-gunungan` on the target). The same file holds four round-5 presets: `meteor` (Meteor rain, wizard, every foe, sheet `meteor-rain`), `flashcut` (Flash cut, warrior, four cuts, `flash-cut`), `arrowrain` (Arrow rain, archer, every foe, `arrow-rain`) and `blackhole` (Black hole, wizard finisher but usable by any class, every foe at once, `black-hole`). They are not in `--skills builtin`; pass the file with `--skills` and the sheets with `--fx-sheets` (e.g. `keris-batik,wayang-gunungan,meteor-rain,flash-cut,arrow-rain,black-hole`).

```json
{ "format": "pixel-sprite-skill", "version": 1, "id": "frostbolt", "name": "Frost Bolt", "element": "ice", "target": "enemy",
  "pose": "cast", "trigger": "release",
  "phases": { "windup": { "frames": [180, 140] }, "impact": { "frames": [120] }, "recovery": { "frames": [260], "rest": 240 } },
  "projectile": { "effect": "fireball", "speed": 180 },
  "effect": { "id": "explosion", "at": "contact", "delay": 0, "frames": [60, 80, 90, 110, 130, 150] },
  "hitStop": 80, "shake": { "amp": 1, "ms": 160 },
  "damage": { "kind": "damage", "power": 24, "crit": 0.1 },
  "status": { "id": "freeze", "chance": 0.3, "turns": 1 }, "react": "freeze" }
```

- `element`: `fire`, `ice`, `electric`, `poison`, `light` or `#hex`; `target`: `enemy` (damage) or `ally`/`self` (heal); `pose` + `trigger`: `cast` + `release` or `attack` + `hit` (`release` with `"weapon": "bow"`).
- `phases`: the pose's 4 frames split into wind-up (the 2 frames before the trigger), impact (from the trigger) and recovery (at least 1 frame), each 16 to 2000 ms; `recovery.rest` 0 to 3000 ms of idle afterwards.
- `projectile` (`fireball` or `arrow`, `speed` 40 to 800 px/s, needs `release`) and/or `effect` (`id`, `at`: `contact`, `target` or `self` (ground effects only), `delay` 0 to 2000 ms, `frames`: one ms value per effect frame). At least one of the two.
- `hitStop` 0 to 500 ms; `shake` `{ amp 0..8, ms 0..1500 }`; `damage` `{ kind: damage|heal, power 0..999, crit 0..1 }` (split over the effect's `impact`/`tick` frames); optional `status` `{ id, chance 0..1, turns 1..9 }`; `react`: `hit`, `freeze`, `shock`, `poison` or `heal` (heal moves only).
- Optional (manifest 1.7) staging: `area` `{ stagger 0..1000 }` = hit every living unit on the target side, target i `stagger * i` ms after the first (not with `self`); `multiHit` `{ count 2..8, every 40..1000 }` = the effect's single hit repeated, damage split over the strikes; `projectile.path: "up"` = the projectile leaves straight up off the stage (needs an `effect` at `target`); `moves` = 1 to 12 keyframes in time order, `{ at, who: caster, do: blink, x, y }` (appear at the target's feet + (x, y), x along the caster's facing), `{ at, who: caster, do: home }`, `{ at, who: target, do: pull, x, ms }`, `{ at, who: target, do: home, ms }`. Area and multiHit skills get the hit-stop and shake on every strike.
- Optional `sfx` `{ cast, travel, impact }`: sounds played when the wind-up starts, when the projectile leaves (needs a projectile) and on every hit. Each sound is `{ wave: square|saw|triangle|sine|noise, freq 20..8000 Hz, slide -48..48 semitones, attack 0..1000, hold 0..2000, release 0..2000 ms (sum 10..3000), noise 0..1, filter 100..20000 Hz, volume 0..1 }`. Without `sfx` the preset plays its element's built-in kit.

Check presets with `node <skill-dir>/export-sheet.mjs --skills my-skills.json --vfx none --out out/check` (one object or an array): a bad preset fails before anything is written, with every problem and its field, e.g. `Error: my-skills.json[0] (frostbolt): hitStop: 900 must be a whole number from 0 to 500`. Unknown fields are refused too. The RPG Kit page has a Skill Editor that builds the same JSON with a live preview and timeline. Mapping to Godot 4 (SpriteFrames, AnimationPlayer tracks, status overlay child, hit-stop and shake): `docs/godot-mapping.md` in the source repository.

## Foes

A foe preset picks a family, colours, parts, one frame size (drawn native, never scaled), its poses and skills. `<skill-dir>/examples/foes.json` holds the seven built-ins: `lendir-lumut` (moss slime, 32x24, skill `tabrak`), `jamur-racun` (poison mushroom, 32x32, cast only, `semburan-spora`), `babi-hutan` (wild boar, 48x32, `seruduk`), `babi-hutan-raja` (elite boar, 64x40, `seruduk-raja` and `raungan`: buff on itself and every ally), `kelelawar-gua` (cave bat, flyer, 32x32, `gigitan`), `golem-batu-candi` (temple stone golem, 48x48, `hantam` and `kulit-batu`: buff on itself) and the boss `naga-gua` (crowned cave dragon, serpent, 96x80, HP 400, spd 10, `gigitan-naga` bite power 20 and `napas-api` fire breath on every hero, power 12, burn 50 %; poses include `phase2`). When phase 2 starts (50 % HP) and its speed (13) are `SE.Foes.PHASE2`, a reference for the game, not a preset field. Lifesteal (Gigitan) and summons are not preset fields: the game's logic adds them.

```json
{ "format": "pixel-sprite-foe", "version": 1, "id": "lendir-lumut", "name": "Lendir Lumut", "family": "blob", "size": "32x24", "element": "#6fae4a",
  "colors": { "body": "#4fb39a", "belly": "#9ee0c8", "accent": "#93b33c", "eye": "#2a2234" },
  "parts": { "cap": "none", "tuft": "moss", "spots": 0 }, "stats": { "hp": 30, "spd": 8 }, "poses": ["idle", "attack", "hurt", "ko"], "skills": ["tabrak"] }
```

- `family`: `blob` (colours `body`, `belly`, `accent`, `eye`; parts `cap` `none`/`dome`, `tuft` `none`/`moss`, `spots` 0..6; at least 24x20) or `quadruped` (colours `body`, `snout`, `mane`, `tusk`, `hoof`, `eye`; parts `tusks` `short`/`long`/`great`, `mane` `ridge`/`crest`, `crown` `none`/`gold`, `scar` `none`/`eye`; at least 40x28), `flyer` (colours `body`, `wing`, `belly`, `fang`, `eye`; no parts; hovers, falls to the floor on ko; at least 28x28), `golem` (colours `body`, `moss`, `glow`; parts `relief` `kawung`/`plain`, `moss` `none`/`patch`, `crown` `none`/`gold` (a gilded roof, the floor boss); the relief glows on cast; at least 40x40; 64x64 fits) or `serpent` (colours `body`, `belly`, `accent`, `fin`, `fang`, `gem`, `eye`; no parts; a crowned dragon for a boss; at least 64x56). Colours are `#rrggbb`; every one the family lists is required.
- `size` `"WxH"` (16..96 each, no leading zeros; every listed pose must fit: the validator draws them and refuses a size where a frame reaches the edge and names the pose and frame; fit depends on width and height together and on the listed poses, not just on being large: a slime fits at 32x22 but not 35x96, a mushroom needs height 30, a quadruped fits at 46x32, 48x30, 52x28 and most even widths from 52 but not odd widths like 53x40, and with `cast` not 60x28 or 96x28; a flyer fits at 30x28 and 32x32 but not 28x28, 31x32 or 32x36; a golem has no simple minimum, the validator decides: 40x42, 42x42 and 48x48 fit, 40x43, 40x48, 47x48, 49x48 and 51x42 do not; the serpent fits at 96x80, not 64x56, 80x64 or 80x72: the validator draws both phases, and the lit crown is taller); `element` as in skill presets; optional `stats` `{ hp 1..9999, spd 1..99 }` (damage lives in the skill).
- `poses`: `idle`, `hurt`, `ko` required, plus what the family has: `attack` and/or `cast` for blob, quadruped and golem, only `attack` for a flyer (a flyer listing `cast` is refused at that `poses` entry); a serpent may also list `phase2` (a phase-2 copy of every pose plus the held transition), no other family may; `skills`: 1 to 4 different ids of foe skills (`tabrak`, `seruduk`, `seruduk-raja`, `semburan-spora`, `gigitan`, `hantam`, `kulit-batu`, `raungan`, `gigitan-naga`, `napas-api`) or built-in skills, each skill's pose must be listed. A `--skills` file may not hold a different preset under a foe skill's id (the export stops); the same preset unchanged is fine.

A bad foe stops the export with its field, e.g. `Error: /abs/path/to/foes.json[0] (lendir-lumut): skills[0]: semburan-spora uses the cast pose, which poses does not list`.

## 4. Verify

Exit code 0 plus the `exported N characters` line means every sheet was written (with `--chars`, each character is test-rendered first, so bad input fails with its name before anything is written). Then check that `<out>/manifest.json` lists your ids under `characters` and open one sheet PNG; each row is one `<pose>_<dir>` animation.

In the source repository, `npm test` additionally checks the engine and built-in presets and ends with `RESULT: PASS`.

## Common errors

| Message | Fix |
|---|---|
| `Error: <file>[i] (Name): unknown hair.style "mohawk" (one of: ...)` | use a value from the list above; same for `shoes.style` |
| `... unknown top.style: tank` / `unknown bottom.style: ...` / `unknown accessory: hat` | check spelling against the lists (`cap` or `beanie`, not `hat`) |
| `"name" is required` / `"hair.style" is required` | every character needs `name` and the four `style` fields |
| `expected a non-empty JSON array of characters` | wrap a single object in `[ ... ]` |
| `duplicate id "x"` | two characters lowercase to the same id; set a distinct `id` |
| `Unknown or incomplete argument` (exit 2) | `--chars`, `--out`, `--vfx` and `--class` each need a value |
| `unknown class "..."` / `unknown weapon "..."` | class: wizard, warrior, archer, paladin, berserker, archmage, priest, hunter, thief; weapon: sword, staff, bow |
| `unknown element: ...` / `--vfx: bad name` | use fire, ice, electric, poison, light or `name=#hex` (name: letters, digits, `-`) |
| `--fx-sheets: unknown sheet effect "..."` | use `all` or ids from the list above |
| `<file>[i] (id): <field>: ...` with `--skills` | fix that field of the preset; the message names the allowed values or range |
| `Cannot find module .../export-sheet.mjs` | `<skill-dir>` is wrong; use the folder that holds this `SKILL.md` |
| `npm test` (source repo only) reports `export/manifest.json is stale` | `./export` holds an older or custom export; run `npm run export` again or delete `export/` (use `--out` elsewhere for custom exports) |

Generated sprites belong to the user; the code is MIT.

# Pixel Sprite Lab

A small, dependency-free engine that builds layered pixel-art characters and exports them as sprite sheets with a JSON manifest.

![Sample room rendered by the engine](docs/demo-room.gif)

![Example characters](docs/screenshot-characters.png)

Each character is assembled from layers (body, hair, top, bottom, shoes, accessories), shaded automatically from one base colour per material, and animated in 18 poses × 4 directions at two sizes (32×48 and 24×32), including the one-shot actions `cast`, `attack`, `hurt`, `jump` and `ko` whose key frames (`release`, `hit`, `takeoff`, `land`) are marked in the manifest. RPG classes (wizard, warrior, archer) add a weapon (staff, sword or bow) and class clothes on top of any character. The same engine draws a 16 px environment kit (floors, walls, desks, chairs, monitors, plants, sofa, shelves) and effects (fireball, explosion, slash and arrow) in any element colour.

## Use it in the browser

Live: <https://pixel-sprite-lab.farhanfath.com/>

Open `index.html` directly (`file://` works: classic scripts, no modules, no fetch, no build). Or serve the folder:

```bash
python -m http.server 8000   # then open http://localhost:8000/
```

The page has a stage (pick character, pose, direction, size, zoom; mix body parts and clothes; download a sheet PNG), a grid of the example characters, an animated sample room, the environment kit and a small teaser for the RPG Kit.

`rpg.html` (the **RPG Kit** tab in the page header; live at <https://pixel-sprite-lab.farhanfath.com/rpg.html>) has the arena (pick a character, a class and a move: slash, arrow, the element skills fireball, ice spike, thunder bolt, poison rain and heal, explosion, hurt, KO or jump, in one of five elements; picking a skill picks its element, and the element buttons recolour it. The dummy reacts when the effect's hitbox meets its own, each skill in its own way: knocked back by fire, frozen blue by ice, flickering and shaking from thunder, green and twitching on every poison tick, while heal makes the hero glow green and white), the three classes on the mascot and on Nova, the four action poses in four directions, every effect from the engine's effect registry, and the export commands. Animations run only while on screen and while the tab is visible, the arena has a Pause button, and everything starts on a still frame when the system asks for reduced motion.

Optional URL parameters, handy for repeatable screenshots:
`?char=nova&pose=walk&dir=left&size=S&zoom=3&view=dirs&grid=walk&focus=scene`
(`size`: `S` = 24×32, `L` = 32×48; `view`: `single`, `compare`, `dirs`; `focus`: `studio`, `rpg`, `characters`, `scene`, `kit`, `notes`, `format`).
On `rpg.html`: `?char=nova&class=archer&move=arrow&el=ice&focus=arena` (`class`: `none`, `wizard`, `warrior`, `archer`; `move`: `slash`, `arrow`, `fireball`, `icespike`, `thunder`, `poisonrain`, `heal`, `explosion`, `hurt`, `ko`, `jump`; `el`: `fire`, `ice`, `electric`, `poison`, `light`; `focus`: `arena`, `classes`, `poses`, `effects`, `use`).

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
node skills/pixel-sprite-lab/export-sheet.mjs --help
npm test                                          # node selfcheck.mjs
```

`--chars` and `--out` are relative to the current directory, and `./export` is created in the current directory. Output of the first command:

```
exported 27 characters, 5 VFX: 65 PNG (2125 KB) + manifest.json -> export
```

`--vfx` takes a comma-separated list of effect colours: the built-in elements `fire`, `ice`, `electric`, `poison`, `light` (the green and white of healing), or `name=#hex` for any other colour (`arcane=#9a6ae0`; the name becomes the file name). Every sheet holds every effect in that colour, so `--vfx ice` also gives a blue fireball and `--vfx fire` a fiery ice spike. The default is all five elements; `--vfx none` writes no effects.

`--hitbox` adds a `hitbox` to every character and effect frame in the manifest. It is off by default because it makes the manifest about 1.6 times larger (default export: about 2.2 MB; with `--hitbox`: about 3.6 MB). The PNGs are the same either way. Without `--hitbox` the `hit` events still carry their point, only the damage box is left out.

`--class <id>` gives every character that has no `class` of its own the class `wizard`, `warrior` or `archer` (see [RPG classes](#rpg-classes)); an unknown id stops the export with an error.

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
| `class` | no | RPG class: `wizard`, `warrior`, `archer` (see below); written to the manifest |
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

## Manifest format

`manifest.json` as written by `export-sheet.mjs`:

- `format`: `"pixel-sprite-atlas"`; `version`: `1`; `minorVersion`: `3`; `generator`: `"export-sheet.mjs"`.
  Minor versions only add optional fields and append rows at the end of each sheet, so every rect an older reader uses is unchanged. 1.1 added the `cast` pose, `hitbox`, `events` and `vfx`; 1.2 adds the `attack`, `hurt`, `jump` and `ko` poses, the `hit`, `takeoff` and `land` events, `hold`, the `slash` and `arrow` effects, and `class` and `weapon` per character; 1.3 adds the element skills `icespike`, `thunder`, `poisonrain` and `heal` with their `impact` and `tick` events, the `light` element and `conventions.vfxAnchor`. A 1.0 manifest has no `minorVersion`; it stays valid, and so do 1.1 and 1.2 ones (`fixtures/manifest-v1.0.json`, `manifest-v1.1.json` and `manifest-v1.2.json` are unchanged exports that `npm test` validates; the 1.1 and 1.2 rects, frames and events must also match a current export). Readers should ignore fields they do not know.
- `conventions`:
  - `directions`: `["down", "up", "left", "right"]` (`down` faces the viewer, `up` is the back view).
  - `poses`: `["idle", "walk", "sit", "type", "talk", "read", "run", "cheer", "stretch", "play", "game", "use", "sleep", "cast", "attack", "hurt", "jump", "ko"]` (1.0 manifests stop at `sleep`, 1.1 at `cast`).
  - `events`, `vfxAnchor`, `hold`: one-line descriptions of the fields below; `hitbox` too, only with `--hitbox`.
  - `animationName`: `"<pose>_<dir>"`, e.g. `walk_left`.
  - `sheetLayout`, `anchor`: one-line descriptions of the layout and anchor below.
  - `durationUnit`: `"ms"`; `tile`: `16` (environment grid in pixels).
- `teams`: `{ <team>: { name, accent } }` for every team used.
- `characters`: `{ <id>: { name, team, teamName, accent, class?, weapon?, sizes } }` (`class` and `weapon` only when set). `sizes` has keys `"32x48"` and `"24x32"`, each:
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
- `env`: `{ sheet: "env.png", sheetW, sheetH, tile, items }`. Each item:
  - `name` (a human-readable label, currently in Indonesian), `kind` (`"tile"` for floors/walls, drawn without outline so they join; `"prop"` for furniture, with 1 px transparent padding).
  - `frames`: `[{ x, y, w, h, duration }]` in the atlas; `duration` is `260` for animated items, otherwise `0`. `loop`: true when there is more than one frame (e.g. `monitor_front`).
  - `anchor`: floor point for depth sorting. `footprint`: `{ w, h }` in 16 px tiles that block walking, or `null`.
  - `seats`: `[{ id, dx, dy, dir }]` sitting points relative to the anchor plus the facing direction, or `null`.
  - `onDesk`: true for items placed on a desk (monitor, keyboard, mug, papers); draw them right after their desk.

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
| `skills/pixel-sprite-lab/engine/env-kit.js` | 27 environment items |
| `skills/pixel-sprite-lab/engine/atlas.js` | CRC32, PNG encoder, sheet builder, per-animation manifest entries (`buildAnimation`: frames with events, and hitboxes on request) |
| `skills/pixel-sprite-lab/engine/vfx.js` | effects (`fireball`, `explosion`, `slash`, `arrow`, `icespike`, `thunder`, `poisonrain`, `heal`) in the `EFFECTS` registry: `Vfx.render(effect, { element, size, dir, frame })`, `Vfx.buildSheet(element, size)`; elements `fire`, `ice`, `electric`, `poison` or a hex colour |
| `skills/pixel-sprite-lab/engine/rpg.js` | weapons (`sword`, `staff`, `bow`), class gear (robe, wizard hat, armour, pauldrons, quiver, bracer) and classes: `Rpg.applyClass(preset, id)`; the element skills (`Rpg.skills`: pose, effect, element, reaction) that the RPG Kit arena lists |
| `skills/pixel-sprite-lab/engine/node-load.cjs` | loads the engine in Node (no DOM) |
| `skills/pixel-sprite-lab/presets.js` | example characters and team colours |
| `index.html`, `lab.css`, `lab.js` | the browser page |
| `rpg.html`, `rpg.js` | the RPG Kit page (arena, classes, action poses, effects); shares `lab.css` |
| `scripts/stamp.mjs` | `npm run stamp`: writes `?v=<hash>` on the local script and stylesheet links of `index.html` and `rpg.html` |
| `skills/pixel-sprite-lab/export-sheet.mjs` | CLI exporter |
| `skills/pixel-sprite-lab/examples/characters.json` | two-character `--chars` example |
| `skills/pixel-sprite-lab/examples/rpg.json` | `--chars` example with classes: the mascot as wizard, warrior and archer, an archer and a warrior with a staff |
| `skills/pixel-sprite-lab/examples/farhan.json` | `--chars` example: the author's mascot `farhan` (variant C with the `quiff` haircut), the earlier variants A, B and C, and C with the `frenchcrop` and `comma` haircuts |
| `scripts/make-avatar.mjs` | `node scripts/make-avatar.mjs --chars <file> --out <dir>`: a larger bust portrait (avatar, logo, favicons) for characters in `flannel` or `tee`; hair `textured`, `crop`, `frenchcrop`, `quiff` or `comma`; optional `face` `v1` (closed smile as on the sprite, default), `v2` (wider smile, no teeth) or `v3` (bolder brows, lash flick) |
| `selfcheck.mjs` | `npm test` |
| `fixtures/manifest-v1.0.json`, `fixtures/manifest-v1.1.json` | unchanged manifests from the 1.0 and 1.1 exporters (one character each), kept to prove old manifests still validate |
| `scripts/make-assets.mjs` | `npm run assets`: renders `favicon.ico` and `assets/` (favicon, apple-touch-icon, 1200×630 social preview) with the engine |
| `skills/pixel-sprite-lab/SKILL.md` | instructions for coding agents |

Engine comments and some palette keys are in Indonesian.

## Self-check

`npm test` renders every preset and every character in `examples/` × pose × direction × frame at both sizes in Node and checks frame size, empty frames, pixels outside or touching the frame edge, feet on the anchor, that animations actually move, every environment item, and that every style and accessory is drawn by some preset or example, the flannel check (both colours, moves with the body), the sides of the sling bag and the watch, the `cast` release event (one per direction, on the release frame, inside the frame, in front of the body from the side, mirrored left/right), the action poses (frame counts, one-shot, `hold`, the `hit`/`release`/`takeoff`/`land` events per frame and direction, inside the frame, mirrored), every class on the mascot and every preset in every pose, direction and size (inside the frame, feet on the anchor; on the mascot and four presets also gear actually drawn, face unchanged, base character not changed; unknown class or weapon rejected), that every pixel of every frame and exported sheet comes from the engine palette (opaque: a ramp step of a material the frame defined; semi-transparent: the ground shadow) and that no debug marker colour (the magenta/cyan event dots or red marks of preview overlays) reaches a sheet, every effect frame for every element and size (frame count and size, not empty, inside the frame, hitbox inside the frame, elements differ; the element skills' `impact`/`tick` events on the right frames, inside the frame and its hitbox, nothing drawn below a ground anchor), the skill registry (each skill's pose has its trigger event, its effects and element exist, every element skill has its own effect), that the page copies of the mascot (`lab.js`, `rpg.js`) match `examples/farhan.json`, that `index.html` and `rpg.html` have the nav tabs and up-to-date `?v=` stamps, and the manifest (in memory with and without `--hitbox` and with `--class`, the 1.0, 1.1 and 1.2 fixtures, and `export/manifest.json` on disk if it exists; the default has no hitboxes and stays well under the `--hitbox` size; hitboxes and events must lie inside their frames). If `export/` holds an older or `--chars` export, the disk check fails as stale: run `npm run export` again or delete `export/`.

## Fonts

The page bundles one font file and links none: `assets/fonts/pixelify-sans-600.woff2` (about 4 KB), a Latin subset of [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans) at weight 600, used for headings and buttons. It is licensed under the SIL Open Font License 1.1; the licence text is in [`assets/fonts/OFL.txt`](assets/fonts/OFL.txt). Body text uses the system font stack (`system-ui`, `Segoe UI`, `Roboto`, `sans-serif`; `ui-monospace`, `Consolas` for code).

## Licence and ownership of output

The code is released under the MIT licence; see [LICENSE](LICENSE) (Copyright (c) 2026 farhanfath).

Sprites, sheets and manifests you generate with this tool belong to you. You can use them for any purpose, commercial or not, without attribution. The project makes no claim of any kind on generated output.

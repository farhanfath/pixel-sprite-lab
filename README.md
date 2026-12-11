# Pixel Sprite Lab

A small, dependency-free engine that builds layered pixel-art characters and exports them as sprite sheets with a JSON manifest.

![Sample room rendered by the engine](docs/demo-room.gif)

![Example characters](docs/screenshot-characters.png)

Each character is assembled from layers (body, hair, top, bottom, shoes, accessories), shaded automatically from one base colour per material, and animated in 13 poses × 4 directions at two sizes (32×48 and 24×32). The same engine draws a 16 px environment kit (floors, walls, desks, chairs, monitors, plants, sofa, shelves).

## Use it in the browser

Live: <https://pixel-sprite-lab.farhanfath.com/>

Open `index.html` directly (`file://` works: classic scripts, no modules, no fetch, no build). Or serve the folder:

```bash
python -m http.server 8000   # then open http://localhost:8000/
```

The page has a stage (pick character, pose, direction, size, zoom; mix body parts and clothes; download a sheet PNG), a grid of the example characters, an animated sample room and the environment kit.

Optional URL parameters, handy for repeatable screenshots:
`?char=nova&pose=walk&dir=left&size=S&zoom=3&view=dirs&grid=walk&focus=scene`
(`size`: `S` = 24×32, `L` = 32×48; `view`: `single`, `compare`, `dirs`; `focus`: `studio`, `characters`, `scene`, `kit`, `notes`, `format`).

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
node skills/pixel-sprite-lab/export-sheet.mjs --help
npm test                                          # node selfcheck.mjs
```

`--chars` and `--out` are relative to the current directory, and `./export` is created in the current directory. Output of the first command:

```
exported 27 characters: 55 PNG (1389 KB) + manifest.json -> export
```

Output folder:

```
export/
  manifest.json
  env.png                  # environment atlas, 256 px wide
  chars-32x48/<id>.png     # 128×2496: 4 columns × 52 rows of 32×48 cells
  chars-24x32/<id>.png     # 96×1664:  4 columns × 52 rows of 24×32 cells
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
| `lashes`, `blush`, `smile` | no | booleans (`smile`: smiling mouth wherever a pose would keep it closed) |

Colours accept hex (`#3f78c0`) or a palette key from `skills/pixel-sprite-lab/engine/palette.js`. Some keys are Indonesian words (`hitam` black, `cokelat` brown, `cokelatTua` dark brown, `pirang` blond, `merah` red, `abu` grey, `biru` blue, `ungu` purple). See `skills/pixel-sprite-lab/examples/characters.json` and `examples/farhan.json` (the author's mascot `farhan`: flannel over a white tee, rolled sleeves, quiff; plus the earlier variants A, B and C and two more haircuts on C).

## Manifest format

`manifest.json` as written by `export-sheet.mjs`:

- `format`: `"pixel-sprite-atlas"`; `version`: `1`; `generator`: `"export-sheet.mjs"`.
- `conventions`:
  - `directions`: `["down", "up", "left", "right"]` (`down` faces the viewer, `up` is the back view).
  - `poses`: `["idle", "walk", "sit", "type", "talk", "read", "run", "cheer", "stretch", "play", "game", "use", "sleep"]`.
  - `animationName`: `"<pose>_<dir>"`, e.g. `walk_left`.
  - `sheetLayout`, `anchor`: one-line descriptions of the layout and anchor below.
  - `durationUnit`: `"ms"`; `tile`: `16` (environment grid in pixels).
- `teams`: `{ <team>: { name, accent } }` for every team used.
- `characters`: `{ <id>: { name, team, teamName, accent, sizes } }`. `sizes` has keys `"32x48"` and `"24x32"`, each:
  - `sheet` (path relative to the manifest), `sheetW`, `sheetH`, `frameW`, `frameH`.
  - `anchor`: `{ x, y }` foot point (bottom centre of the feet) from the frame's top-left: `{16, 46}` for 32×48, `{12, 30}` for 24×32. Put it on the floor position and use its y for depth sorting.
  - `animations`: 52 entries, `<pose>_<dir>: { pose, dir, loop, frames: [{ x, y, w, h, duration }] }`. Rows follow `poses` order, then `directions` order; columns are frames. Unused cells are transparent.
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

To play an animation: pick `characters[id].sizes["32x48"].animations["walk_left"]`, choose the frame by summing `duration`, draw that rect with the anchor at the character's floor position, and sort characters and furniture by floor y before drawing.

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
| `skills/pixel-sprite-lab/engine/character.js` | `renderCharacter(preset, { size, pose, dir, frame })` |
| `skills/pixel-sprite-lab/engine/env-kit.js` | 27 environment items |
| `skills/pixel-sprite-lab/engine/atlas.js` | CRC32, PNG encoder, sheet builder |
| `skills/pixel-sprite-lab/engine/node-load.cjs` | loads the engine in Node (no DOM) |
| `skills/pixel-sprite-lab/presets.js` | example characters and team colours |
| `index.html`, `lab.css`, `lab.js` | the browser page |
| `skills/pixel-sprite-lab/export-sheet.mjs` | CLI exporter |
| `skills/pixel-sprite-lab/examples/characters.json` | two-character `--chars` example |
| `skills/pixel-sprite-lab/examples/farhan.json` | `--chars` example: the author's mascot `farhan` (variant C with the `quiff` haircut), the earlier variants A, B and C, and C with the `frenchcrop` and `comma` haircuts |
| `scripts/make-avatar.mjs` | `node scripts/make-avatar.mjs --chars <file> --out <dir>`: a larger bust portrait (avatar, logo, favicons) for characters in `flannel` or `tee`; hair `textured`, `crop`, `frenchcrop`, `quiff` or `comma` |
| `selfcheck.mjs` | `npm test` |
| `scripts/make-assets.mjs` | `npm run assets`: renders `favicon.ico` and `assets/` (favicon, apple-touch-icon, 1200×630 social preview) with the engine |
| `skills/pixel-sprite-lab/SKILL.md` | instructions for coding agents |

Engine comments and some palette keys are in Indonesian.

## Self-check

`npm test` renders every preset and every character in `examples/` × pose × direction × frame at both sizes in Node and checks frame size, empty frames, pixels outside or touching the frame edge, feet on the anchor, that animations actually move, every environment item, and that every style and accessory is drawn by some preset or example, the flannel check (both colours, moves with the body), the sides of the sling bag and the watch, the manifest (in memory, and `export/manifest.json` on disk if it exists). If `export/` holds an older or `--chars` export, the disk check fails as stale: run `npm run export` again or delete `export/`.

## Fonts

The page bundles one font file and links none: `assets/fonts/pixelify-sans-600.woff2` (about 4 KB), a Latin subset of [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans) at weight 600, used for headings and buttons. It is licensed under the SIL Open Font License 1.1; the licence text is in [`assets/fonts/OFL.txt`](assets/fonts/OFL.txt). Body text uses the system font stack (`system-ui`, `Segoe UI`, `Roboto`, `sans-serif`; `ui-monospace`, `Consolas` for code).

## Licence and ownership of output

The code is released under the MIT licence; see [LICENSE](LICENSE) (Copyright (c) 2026 farhanfath).

Sprites, sheets and manifests you generate with this tool belong to you. You can use them for any purpose, commercial or not, without attribution. The project makes no claim of any kind on generated output.

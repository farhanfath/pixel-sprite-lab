---
name: pixel-sprite-lab
description: Generate pixel-art character sprite sheets (32x48 and 24x32, 14 poses x 4 directions, including a spell-cast action) plus fireball/explosion effect sheets in any element colour and a JSON manifest with frame events (and hitboxes with --hitbox), using Pixel Sprite Lab's dependency-free Node CLI. Use when someone wants game-ready pixel characters, walk cycles, spell effects or a sprite atlas built from a description of hair, clothes, colours and accessories.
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

`<skill-dir>/examples/characters.json` is a working two-character file to copy from. Write the user's file in their project (e.g. `sprites/characters.json`), not in `<skill-dir>`.

## 2. Export

```bash
node <skill-dir>/export-sheet.mjs --chars <skill-dir>/examples/characters.json --out out/custom
```

Prints `exported 2 characters, 4 VFX: 13 PNG (137 KB) + manifest.json -> out/custom` (path separator depends on the OS) and exits 0. `--chars` and `--out` are relative to the current directory. Without `--chars` it exports the 27 built-in example characters; without `--out` it writes to `./export` in the current directory.

Effects (fireball + explosion) come in the colours given by `--vfx`: built-in elements `fire`, `ice`, `electric`, `poison`, or `name=#hex` for any colour. Default: all four elements. `--vfx none` skips effects.

```bash
node <skill-dir>/export-sheet.mjs --chars sprites/characters.json --out out/game --vfx fire,ice,arcane=#9a6ae0
```

`--hitbox` adds `hitbox: { x, y, w, h }` to every frame in the manifest (off by default; it makes the manifest about 1.6 times larger). Use it when the game needs collision boxes from the manifest.

An unknown element fails with `Error: unknown element: lava (one of: fire, ice, electric, poison, or a hex colour)` before anything is written.

## 3. Output

```
<out>/manifest.json
<out>/env.png                 # environment atlas (floors, walls, furniture)
<out>/chars-32x48/<id>.png    # 128x2688: 4 frame columns x 56 rows (14 poses x 4 directions)
<out>/chars-24x32/<id>.png    # 96x1792
<out>/vfx-32x48/<name>.png    # 192x96: fireball 16x16 (rows down, up, left, right; 4 frames) + explosion 32x32 (6 frames)
<out>/vfx-24x32/<name>.png    # 144x72: fireball 12x12 + explosion 24x24
```

Read frame rects from the manifest instead of computing them:
`manifest.characters[id].sizes["32x48"].animations["walk_left"].frames` -> `[{ x, y, w, h, duration }]` (duration in ms).
Anchor (feet) is `sizes[...].anchor`: `{16, 46}` at 32x48, `{12, 30}` at 24x32. Poses: idle, walk, sit, type, talk, read, run, cheer, stretch, play, game, use, sleep, cast. Directions: down (front), up (back), left, right. `manifest.conventions` restates the layout, anchor and duration unit; `manifest.env` describes the environment atlas (`items[id].frames`, `anchor`, `footprint`, `seats`).

Manifest `version: 1, minorVersion: 1`. Additions over 1.0 are optional fields only, and older rects do not move:

- With `--hitbox`, every character frame has `hitbox: { x, y, w, h }` (opaque pixels, from the frame top-left).
- `cast_<dir>` (4 frames: 180, 140, 120, 260 ms, `loop: false`) has `events: [{ type: "release", x, y }]` on frame index 2: spawn the projectile with its anchor on that point when the frame starts. Play `cast` once, then return to `idle`.
- `manifest.vfx[name].sizes["32x48" | "24x32"]` = `{ sheet, sheetW, sheetH, animations }` with `fireball_<dir>` (loop) and `explosion` (one-shot); each animation has `frameW`, `frameH`, `anchor` (ball/blast centre) and, with `--hitbox`, frames with `hitbox` (damage area; late explosion frames have none). `base`/`core` give the colours used.

Spell loop for a game: play `cast_right`; at the `release` frame put `vfx.fire...fireball_right` at `characterTopLeft + event`; move it; when its frame `hitbox` (needs `--hitbox`) overlaps the target's `hitbox`, play `explosion` once at the contact point.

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
| `Unknown or incomplete argument` (exit 2) | `--chars`, `--out` and `--vfx` each need a value |
| `unknown element: ...` / `--vfx: bad name` | use fire, ice, electric, poison or `name=#hex` (name: letters, digits, `-`) |
| `Cannot find module .../export-sheet.mjs` | `<skill-dir>` is wrong; use the folder that holds this `SKILL.md` |
| `npm test` (source repo only) reports `export/manifest.json is stale` | `./export` holds an older or custom export; run `npm run export` again or delete `export/` (use `--out` elsewhere for custom exports) |

Generated sprites belong to the user; the code is MIT.

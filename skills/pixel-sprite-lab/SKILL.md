---
name: pixel-sprite-lab
description: Generate pixel-art character sprite sheets (32x48 and 24x32, 13 poses x 4 directions) plus a JSON manifest with Pixel Sprite Lab's dependency-free Node CLI. Use when someone wants game-ready pixel characters, walk cycles or a sprite atlas built from a description of hair, clothes, colours and accessories.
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

Prints `exported 2 characters: 5 PNG (116 KB) + manifest.json -> out/custom` (path separator depends on the OS) and exits 0. `--chars` and `--out` are relative to the current directory. Without `--chars` it exports the 27 built-in example characters; without `--out` it writes to `./export` in the current directory.

## 3. Output

```
<out>/manifest.json
<out>/env.png                 # environment atlas (floors, walls, furniture)
<out>/chars-32x48/<id>.png    # 128x2496: 4 frame columns x 52 rows (13 poses x 4 directions)
<out>/chars-24x32/<id>.png    # 96x1664
```

Read frame rects from the manifest instead of computing them:
`manifest.characters[id].sizes["32x48"].animations["walk_left"].frames` -> `[{ x, y, w, h, duration }]` (duration in ms).
Anchor (feet) is `sizes[...].anchor`: `{16, 46}` at 32x48, `{12, 30}` at 24x32. Poses: idle, walk, sit, type, talk, read, run, cheer, stretch, play, game, use, sleep. Directions: down (front), up (back), left, right. `manifest.conventions` restates the layout, anchor and duration unit; `manifest.env` describes the environment atlas (`items[id].frames`, `anchor`, `footprint`, `seats`).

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
| `Unknown or incomplete argument` (exit 2) | `--chars` and `--out` each need a value |
| `Cannot find module .../export-sheet.mjs` | `<skill-dir>` is wrong; use the folder that holds this `SKILL.md` |
| `npm test` (source repo only) reports `export/manifest.json is stale` | `./export` holds an older or custom export; run `npm run export` again or delete `export/` (use `--out` elsewhere for custom exports) |

Generated sprites belong to the user; the code is MIT.

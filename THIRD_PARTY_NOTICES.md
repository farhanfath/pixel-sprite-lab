# Third-party notices

Pixel Sprite Lab is MIT licensed (see `LICENSE`). It ships one kind of third-party material.

## pixelfx: rendered sheet effects

- **What:** the sprite sheets in `skills/pixel-sprite-lab/fx-sheets/` (`*.png` + `*.json`), rendered from
  [pixelfx](https://github.com/patch-gg/pixelfx) commit `5294518` (v0.3.1) by `scripts/render-fx-sheets.mjs`, with
  Sprite Lab's element colours. The table of sheets and the pixelfx effect each comes from is in
  `skills/pixel-sprite-lab/fx-sheets/NOTICE.md`.
- **Not included:** no pixelfx source code and no font. The render script runs pixelfx's own `tools/render.mjs` from a
  clone you point it at (`--pixelfx <dir>`); nothing is copied from it except the notices below.
- **Licence:** MIT, Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez. Full text:
  [`third_party/pixelfx/LICENSE`](third_party/pixelfx/LICENSE).
- **Notice:** pixelfx's `NOTICE.md`, kept as [`third_party/pixelfx/NOTICE.md`](third_party/pixelfx/NOTICE.md). Its
  effects adapt Sprite Fusion's pixel art VFX (Hugo Duprez, MIT) and its act timing adapts Hollow Crown
  (rehan-remade, MIT). The Patch Pixel font it mentions is not MIT and is not in this repository.

If you ship these sheets in a game, keep the pixelfx licence with them and credit pixelfx (Patch, Hugo Duprez). The
exporter does this for you: `--fx-sheets` writes `fx-sheets/NOTICE.md` next to the sheets it copies.

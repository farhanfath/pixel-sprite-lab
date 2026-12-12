# Mapping Pixel Sprite Lab output to Godot 4

This is a plan, not an exporter. It says how the files `export-sheet.mjs` writes (sprite sheets, `manifest.json` 1.4 with `status`, and `skills` when exported with `--skills`) become Godot 4 resources and nodes for a side-view, turn-based battle. A `--godot` option that writes these resources is planned for the next stage (see the end); nothing here exists in Godot form yet.

Coordinates in the manifest are pixels from a frame's top-left corner. Times are milliseconds. Godot wants seconds, so divide by 1000.

## 1. Sprite sheets to `SpriteFrames`

Every animation in the manifest (`characters[id].sizes["32x48"].animations["cast_left"]`, `vfx[name].sizes[...].animations["fireball_left"]`, `status.sizes[...].animations["burn_left"]`) becomes one animation of a `SpriteFrames` resource with the same name.

| Manifest | Godot |
|---|---|
| `sheet` (PNG path next to the manifest) | one `Texture2D`; import with **Filter: Nearest**, mipmaps off |
| frame `{ x, y, w, h }` | an `AtlasTexture` with `atlas` = the sheet and `region = Rect2(x, y, w, h)` |
| frame `duration` (ms) | `SpriteFrames.add_frame(anim, tex, duration / 100.0)` with `set_animation_speed(anim, 10.0)`: Godot frame durations are multiples of `1 / speed`, so 10 FPS makes `1.0` = 100 ms and every ms value fits |
| `loop` | `set_animation_loop(anim, loop)` |
| `hold: true` (`ko`) | `loop = false`; Godot stops on the last frame, which is what `hold` asks for |
| `anchor` (`sizes[..].anchor` for characters and status, per animation for vfx) | `AnimatedSprite2D.centered = false`, `offset = -anchor`: the node's position is then the feet (characters, status, ground effects) or the effect centre / contact point |
| direction | separate animations per direction (`_down`, `_up`, `_left`, `_right`); no `flip_h` needed |

`frameW`/`frameH` are the same for every frame of an animation, so one `AnimatedSprite2D` per character holds all its animations. Sort characters by their y position (`y_sort_enabled` on the parent) because the anchor is the floor point.

Frame events (`frames[i].events: [{ type, x, y }]`) do not exist in `SpriteFrames`. Two ways to use them:

- Playing sheet animations directly: connect `AnimatedSprite2D.frame_changed`, look up `(animation, frame)` in a table built from the manifest, and react (`release`: spawn the projectile at `position - anchor + Vector2(x, y)`; `hit`: apply damage there; `impact`/`tick` on an effect: apply one hit or pulse).
- Playing a skill: the skill preset already turns those events into times (section 3), so an `AnimationPlayer` calls the methods at the right moment.

## 2. Status overlays

`manifest.status.sizes["32x48"]` is a sheet of looping overlays the size of a character frame with the character's anchor, in four directions (`burn_left`, `freeze_down`, ...). Give every unit a second `AnimatedSprite2D` child named `Status`, with a `SpriteFrames` built from the status sheet, the same `offset` as the body and `z_index` one above it. While a status lasts, play `<status>_<dir>` with the unit's facing; hide it when the status ends. One status is shown at a time in this plan (the newest); the HUD can show icons for all of them.

`manifest.status.effects[id]` carries the battle rules the RPG Kit uses: `tick` (share of max HP lost at the start of each of the unit's turns: burn 0.06, poison 0.08), `skip: true` (the turn is lost: freeze, stun), `atk` (damage multiplier while it lasts: buff 1.3). A skill applies a status with `status: { id, chance, turns }`; `turns` counts down at the start of the affected unit's turns.

## 3. Skill presets to `AnimationPlayer`

A skill preset (`"format": "pixel-sprite-skill", "version": 1`) holds everything a player needs, without reading code:

| Preset field | What it means | Godot |
|---|---|---|
| `pose` + facing | caster animation name `<pose>_<dir>` | value track on `Body:animation` at 0 s |
| `trigger` | the pose event that starts the impact phase (`release` or `hit`), at the first frame of `phases.impact` | method key `on_trigger()` at the trigger time |
| `phases.windup/impact/recovery.frames` | ms per caster frame; overrides the sheet durations for this skill | discrete value track on `Body:frame`, one key per frame |
| `phases.recovery.rest` | idle time after the recovery frames | animation length |
| `projectile.effect`, `.speed` | animation `<effect>_<dir>` (loops) flown from the trigger point to the target at `speed` px/s | method key `spawn_projectile(anim, speed)`; a `Tween` moves it; it frees itself on arrival |
| `effect.id`, `.at`, `.delay`, `.frames` | one-shot effect `id` (`id_<dir>` when it has directions); `at`: `contact` (where the move connects), `target` (target's feet, or centre for non-ground effects), `self` (caster's feet); `delay` ms after the projectile lands or the trigger; `frames` ms per frame | method key `play_effect(anim, at, frames)` |
| effect frames with `impact`/`tick` events (manifest) | hit times; no events = one hit when the effect starts; no effect = one hit when the projectile lands | method keys `apply_hit(i)` |
| `hitStop` | ms the whole scene freezes at the first hit | method key `hit_stop(ms)` at the first hit |
| `shake` `{ amp, ms }` | screen shake from the first hit | method key `shake(amp, ms)` |
| `damage` `{ kind, power, crit }` | numbers for the battle rules; the damage is split over the hits | game logic + `damage_number(...)` |
| `status` `{ id, chance, turns }` | status applied on a hit that lands (rolled once) | game logic + the `Status` overlay |
| `react` | how the target looks when hit (`hit`, `freeze`, `shock`, `poison`, `heal`) | target plays `hurt` (or a tint) |
| `element` | colour: the vfx sheet name (`fire`, `ice`, ...; a hex colour needs `--vfx name=#hex`) and the number colour | which `SpriteFrames` to load |
| `weapon` | the caster needs this weapon (an `arrow` lends a bow) | swap the caster's frames |

The times come from `SE.Skills.timeline(preset, { travel, dir })` in `engine/skills.js` (a short function to port to GDScript). `travel` is the projectile's flight in px, known only at run time. Fireball facing left with 96 px of flight:

| Time (ms) | Event |
|---|---|
| 0 | wind-up: `cast_left` frame 0 (180 ms), frame 1 at 180 |
| 320 | impact phase: frame 2 (the `release` frame), `spawn_projectile("fireball_left", 150)` |
| 960 | projectile lands (96 px / 150 px/s = 640 ms): `play_effect("explosion", "contact")`, `apply_hit(0)`, `hit_stop(70)`, `shake(2, 220)` |
| 960 to 1580 | explosion frames 60, 80, 90, 110, 130, 150 ms; the caster holds frame 2 |
| 1580 | recovery phase: frame 3 (260 ms) |
| 1840 | caster back to `idle`; 240 ms rest |
| 2080 (+70 hit-stop) | next turn |

Build one `Animation` per skill and facing at load time (or when `travel` is known): `length = end / 1000`, keys at `t / 1000`. Times in the table do not include hit-stop: the `hit_stop` method pauses playback, so later keys move back by itself. Poison rain shows multiple hits: its `tick` frames give three `apply_hit` keys (660, 760 and 860 ms with no projectile), and the damage is split into three parts.

```gdscript
# skill_player.gd: on the battle scene; the AnimationPlayer calls these
func hit_stop(ms: int) -> void:
    $SkillPlayer.pause()  # only the skill freezes; menus and idle loops keep running
    await get_tree().create_timer(ms / 1000.0, true, false, true).timeout
    $SkillPlayer.play()

func shake(amp: int, ms: int) -> void:
    var cam := $Camera2D
    var steps := int(ms / 32.0)
    for i in steps:
        var a := maxf(1.0, round(amp * (1.0 - float(i) / steps)))  # fades out
        cam.offset = Vector2([1, -1, 1, 0, -1, 1][i % 6] * a, [0, 1, -1, 1, 0, -1][i % 6] * ceilf(a / 2.0))
        await get_tree().create_timer(0.032).timeout
    cam.offset = Vector2.ZERO

func damage_number(at: Vector2, value: int, crit: bool, heal: bool, element_core: Color) -> void:
    var l := Label.new()  # a pixel font (Pixelify Sans or a 3x5 bitmap font), no smoothing
    l.text = ("+" if heal else "") + str(value) + ("!" if crit else "")
    l.modulate = Color("#9be3a0") if heal else (Color("#ffd86b") if crit else element_core)
    l.scale = Vector2(2, 2) if crit else Vector2.ONE
    l.position = at + Vector2(-8, -52)
    $Numbers.add_child(l)
    var tw := create_tween()
    tw.tween_property(l, "position:y", l.position.y - 14, 0.45)
    tw.tween_interval(0.2)
    tw.tween_property(l, "modulate:a", 0.0, 0.25)
    tw.tween_callback(l.queue_free)
```

Melee moves (`trigger: "hit"`, no projectile) look better if the caster runs to the target first and back after (the RPG Kit battle uses 260 ms each way with the `run` animation). That is staging, not part of the preset.

## 4. Suggested scene for a turn-based battle

```
Battle (Node2D, battle.gd: turn order, menus, AI, the rules from engine/battle.js)
├── Background (Sprite2D or TileMap from env.png)
├── Camera2D (shake)
├── Units (Node2D, y_sort_enabled)
│   ├── Hero (Node2D, unit.gd: hp, speed, statuses, facing = "left")
│   │   ├── Body (AnimatedSprite2D, SpriteFrames from chars-32x48/<id>.png, offset = -anchor)
│   │   ├── Status (AnimatedSprite2D, SpriteFrames from status-32x48.png, same offset)
│   │   └── HPBar (TextureProgressBar)
│   └── Foe ... (facing = "right")
├── Effects (Node2D: projectiles and effects, AnimatedSprite2D from vfx-32x48/<element>.png)
├── SkillPlayer (AnimationPlayer: one Animation per skill preset and facing)
└── UI (CanvasLayer)
    ├── TurnOrder (HBoxContainer of portraits)
    ├── ActionMenu (Attack / Skill / Defend, then targets)
    └── Numbers (damage numbers)
```

Turn loop, as in the RPG Kit: order the living units by speed each round; at the start of a unit's turn tick its statuses (damage, skip, count down); the unit picks an action (menu for the party, AI for foes); roll damage and the status once, then play the skill's `Animation`, showing each part of the damage at its `apply_hit`; then the next unit. Use one seeded random generator (`RandomNumberGenerator.seed`) so a battle can be replayed.

## 5. Planned exporter (`--godot`, next stage)

Not built yet. The plan:

- `--godot <dir>` next to the normal export, no new dependencies, text resources only:
  - `characters/<id>.tres`: `SpriteFrames` with `ext_resource` links to the PNGs and one `AtlasTexture` sub-resource per frame (the mapping in section 1), plus `<id>_events.json` or a `Resource` with the frame events.
  - `vfx/<name>.tres` and `status.tres`: the same for effects and status overlays.
  - `skills/<id>.tres`: the preset as a `Resource` (or the JSON as is) and `skill_player.gd`, which builds the `Animation` at run time because `travel` and facing are only known then.
  - `battle_rules.gd`: a port of `engine/battle.js` (turn order, ticks, damage roll, AI) with the same seeded results, checked against the JS version.
- `npm test` would parse the written `.tres` files back (header, resource ids, every region inside its sheet) and compare frame counts and times with the manifest.
- Open questions for that stage: one `SpriteFrames` per character or per size, how to ship hex-coloured effects, and whether skill `Animation` resources should be baked per facing.

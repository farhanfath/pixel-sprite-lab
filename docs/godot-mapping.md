# Mapping Pixel Sprite Lab output to Godot 4

Sections 1 to 4 are a plan: they say how the files `export-sheet.mjs` writes (sprite sheets, `manifest.json` 1.4 with `status`, and `skills` when exported with `--skills`) become Godot 4 resources and nodes for a side-view, turn-based battle. Round B added `--godot` (manifest 1.11, section 5): not `.tres` resources but the data a game needs to build them at run time from PNG + JSON (ELYVANE's `src/view/sprite_lab.gd` does). The tested GDScript in this repository is `docs/godot/fx_sheet.gd`.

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

## 1a. Foes (`--foes`, manifest 1.8; a boss's phase 2, 1.9)

Foes are on the `--godot` path as they are (section 5): their sizes have what a runtime `SpriteFrames` builder needs, and `npm test` checks them as one reads them. Round A3 checked only that Godot 4.8 can load the boss: a throwaway headless script outside the repository read a 1.9 manifest and `foes-96x80/naga-gua.png`, built `SpriteFrames` from the 11 animations with `AtlasTexture` regions (frame counts, loops, `hold`, `hit`/`release` events) and saved the held frames pixel-identical to the sheet. The plan:

- **Same structure as characters.** `manifest.foes[id].sizes["WxH"]` is built like a character size: `sheet`, `frameW`/`frameH`, `anchor`, `animations` with frames, durations, `loop`, `hold` and events (`hit` on attack frame 2 with its hitbox, `release` on cast frame 2). Build its `SpriteFrames` the same way as in section 1.
- **One size and one direction.** Each foe has exactly one size, the one key of `sizes` (for example `"32x24"`, `"64x40"`). Read the key rather than assuming `32x48`. The only direction is `right` (`idle_right`, `attack_right`, ...). Foes stand on the left of the battle facing right; a foe that has to face left can use `flip_h` with `offset.x = anchor.x - frameW`.
- **`center` and `top` on each size.** `center` is the middle of the body: aim projectiles and hit effects there. `top` is the highest drawn row: put damage numbers and status icons above it. A big foe (a boss) is taller than a character, so the character's fixed offsets do not fit it.
- **Skills and stats.** `skills` lists ids from `manifest.skills` (copied there by `--foes`), so section 3 applies unchanged. `stats` (`hp`, `spd`) is optional data for the battle rules. The first skill is the foe's attack, the rest its skills (`SE.Foes.units` in the web battle).
- **What the web battle does (a reference, round A2).** `rpg.html?foes=<id>` fields a line-up from `SE.Foes.ROSTERS`. Each foe is drawn unflipped at `feet - anchor`, so it faces right towards the party. Placement (`SE.Foes.place`): the enemy feet are the three character slots; one foe takes the middle, two the outer ones, three all of them with the widest in the middle, a back foe pushed right by half the extra width of a wide middle foe, and every foe moved right until its frame clears the stage's left edge by 2 px. Hit effects land on `feet - anchor + center`; numbers and status icons go above `feet - anchor + top`; a melee strike involving a foe stops `reach(caster) + reach(target) + 6` px from the target (reach: half the frame width of a foe, 8 for a character; between characters it stays 22). A foe's blink (its charge) lands at `SE.Foes.strikeX(foe, pose, target, others, sign, dx)`: at least the preset's `dx` from the target, the hit frame's front 2 px short of the target's body (a character's body is 9 px either side of its feet, 40 px tall), then stepped back while the frame covers 8 or more rows of another living unit on the target's side. A foe wider than 32 px gets `SE.Foes.trail(foe)`: one afterimage at 25 % and three thin streaks round its `center`; characters and foes up to 32 px wide keep the trail described under `moves` below. A status on a foe is a pulsing tint plus its icon above `top`, plus (round A3) the overlay drawn round the foe's own box from its marks (`SE.Status.render(id, { marks })`); the overlay sheets of section 2 are shaped like a character, so in Godot either scale an overlay node to the foe's box or draw a simpler effect. Draw a foe that is mid-blink (its charge) in front of the units it passes.
- **A boss and its phase 2 (round A3).** `naga-gua` is 96×80, wider than two character slots. In the web battle a boss (wider than 64 px) always stands in the middle slot, alone; foes with it (its summons) stand in the gap in front of it on the front and back rows, 25 px clear of its frame (`SE.Foes.BOSS_GAP`, room for a hero striking it in melee). Damage numbers go above `top` but never above the stage (`max(20, ...)`). Its poses include `phase2`, so the manifest (1.9) has `<pose>_p2_right` (`phase: 2`) for each other pose and `phase2_right` (one-shot, `hold: true`). `SE.Foes.PHASE2['naga-gua'] = { at: 0.5, spd: 13, summon: ['lendir-lumut', 'lendir-lumut'] }`: when its HP falls to half or less (after the hit that did it lands, or after a burn or poison tick at its own turn start), play `phase2_right` once before anything acts (its own turn waits too), then switch every animation to its `_p2` name and set its speed to 13 from the next round; spawn the two Lendir in the game (the web battle does not summon; its "phase 2 + 2 Lendir" line-up starts there instead). `napas-api` is an `area` skill (an explosion on every hero, burn 50 %), `gigitan-naga` a blink-bite like the other charges.
- **Gaps for the game's logic.** Gigitan's 50 % lifesteal, the boss's summon, its lifesteal and when its phase 2 starts are not preset fields; Raungan (the elite) and Kulit Batu (the golem) are `buff` skills with a heal of power 0, which the web battle rounds up to 1 HP.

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
| `sfx` `{ cast, travel, impact }` (optional) | procedural sounds: `cast` as the wind-up starts, `travel` as the projectile leaves, `impact` on every hit; without `sfx` the element's kit plays | `AudioStreamPlayer` keys on an audio track (section 3a) |

The times come from `SE.Skills.timeline(preset, { travel, dir })` in `engine/skills.js` (a short function to port to GDScript). `travel` is the projectile's flight in px, known only at run time. Fireball facing left with 96 px of flight:

| Time (ms) | Event |
|---|---|
| 0 | wind-up: `cast_left` frame 0 (180 ms), frame 1 at 180; sound `fireball_cast` |
| 320 | impact phase: frame 2 (the `release` frame), `spawn_projectile("fireball_left", 150)`; sound `fireball_travel` |
| 960 | projectile lands (96 px / 150 px/s = 640 ms): `play_effect("explosion", "contact")`, `apply_hit(0)`, `hit_stop(70)`, `shake(2, 220)`; sound `fireball_impact`, and `status_burn` if the burn lands |
| 960 to 1580 | explosion frames 60, 80, 90, 110, 130, 150 ms; the caster holds frame 2 |
| 1580 | recovery phase: frame 3 (260 ms) |
| 1840 | caster back to `idle`; 240 ms rest |
| 2080 (+70 hit-stop) | next turn |

Build one `Animation` per skill and facing at load time (or when `travel` is known): `length = end / 1000`, keys at `t / 1000`. Give each method its own method track (all pointing at the same node): `Animation.track_insert_key` at a time that already holds a key replaces it, so `apply_hit(0)`, `hit_stop(70)` and `shake(2, 220)` at 960 ms on one track would leave only the last (found when testing in Godot 4.8). Times in the table do not include hit-stop: the `hit_stop` method pauses playback, so later keys move back by itself. Poison rain shows multiple hits: its `tick` frames give three `apply_hit` keys (660, 760 and 860 ms with no projectile), and the damage is split into three parts.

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

## 3a. Sound effects

Every skill and status has a procedural sound: `engine/sfx.js` turns a small object (`wave`, `freq`, `slide` in semitones, `attack`/`hold`/`release` ms, `noise`, low-pass `filter` Hz, `volume`) into samples. No audio files ship with the engine. The browser plays those samples, and `--skills` writes the same samples as WAV files:

```
<out>/sfx/<skill>_cast.wav      # wind-up starts
<out>/sfx/<skill>_travel.wav    # projectile leaves (skills with a projectile)
<out>/sfx/<skill>_impact.wav    # every hit (poison rain: three times)
<out>/sfx/status_<id>.wav       # burn hiss, freeze clink, poison bubble, stun buzz, power-up chime
```

All files are 16-bit PCM mono at 44.1 kHz. `manifest.sfx.sounds[name]` gives `{ file, ms }`. Godot imports them as `AudioStreamWAV` with no conversion.

- **Skill sounds:** add an audio track (`Animation.TYPE_AUDIO`) to the skill's `Animation`, pointing at an `AudioStreamPlayer` (or `AudioStreamPlayer2D` on the caster). Put one key per entry of `SE.Skills.timeline(preset).sounds` (`{ event, at }`, at `at / 1000` s): `cast` at 0, `travel` at the trigger time, and `impact` at each hit. A sound that has already started keeps playing while `hit_stop` pauses the `AnimationPlayer`, so the impact rings through the freeze, as on the page. Poison rain has three impact keys, so use a player with `max_polyphony` 3 or more.
- **Status sounds:** play `status_<id>` from the `Status` child when the status lands (about 120 ms after the hit), when it ticks (burn, poison) or when it costs a turn (freeze, stun).
- **Volume and mute:** route the players to an `SFX` bus, keep its default low (the page uses a 0.35 master gain) and give players a mute toggle.

## 3b. Sheet effects (`--fx-sheets`: our own, and rendered from pixelfx)

`--fx-sheets all` (or a list of ids) copies the sheet effects to `<out>/fx-sheets/<id>.png`, with `fx-sheets/NOTICE.md` when a pixelfx sheet is among them (pixelfx is MIT: keep the notice with the sheets and credit Patch and Hugo Duprez; our own `fireball-blast`, `keris-batik`, `wayang-gunungan`, `meteor-rain`, `flash-cut`, `arrow-rain` and `black-hole` need no notice) and adds `manifest.fxSheets[id]`: `sheet`, `frameW`/`frameH`, `anchor`, `fps` (15), `loop` (false), `frames[]` `{ x, y, w, h, duration }` with `events` (`impact`/`tick`), `element`, `skill`, suggested `hitStop` and `shake`, `blend` and `source` (manifest 1.7: `at: "group"` on a sheet played once on the middle of the targets' feet). They are bigger effects for the moments that should feel big (a fireball blast, a bolt from the sky, a pillar of light); characters, small effects and status overlays stay on the engine's sheets above.

The tested importer is [`docs/godot/fx_sheet.gd`](godot/fx_sheet.gd) (class `FxSheet`, tested on Godot 4.8 with `gl_compatibility`: frames, 15 fps, events, pivot and flip by viewport readback, a one-shot that frees itself, and the hit keys called by a real `AnimationPlayer`). It reads the sheet's own JSON (`skills/pixel-sprite-lab/fx-sheets/<id>.json`, Aseprite-style frames plus `meta.spriteLab` and the playback block: `meta.sheet` in our own sheets, `meta.pixelfx` in the pixelfx ones, same fields) and raw pixelfx sheets. Tested again on Godot 4.8 with the three originals, and with all fourteen sheets after round 5 (with `every_hit`, area targets and `key_moves`).

| Sheet field | Godot |
|---|---|
| `frames[i].frame` | `AtlasTexture.region`, one `SpriteFrames` frame of duration 1.0 |
| `meta.sheet.fps` / `meta.pixelfx.fps` (15) | `set_animation_speed(anim, 15)`. Do not sum `duration` (67 ms rounds 1/15 s) |
| `meta.sheet.pivot` / `meta.pixelfx.pivot` | `centered = false`, `offset = -pivot`. The pivot is a ground point (put it on the target's feet, or the caster's for heal) except `hit-spark` (contact point) |
| facing left | `flip_h = true`, `offset.x = -(w - pivot.x)`: sheets face right |
| `loop: false`, last frame empty | connect `animation_finished` to `queue_free`; the effect may outlive the skill's `Animation`, so parent it under `Effects`, not the `AnimationPlayer` |
| `frames[i].events` | the effect's hits: `apply_hit(i)` at `effect_start + frame / 15` |
| `meta.spriteLab.hitStop`, `.shake` | suggestions only; the preset's `hitStop` and `shake` win |

**Timing follows the preset.** The preset decides when the first hit lands (its effect's `impact`/`tick` frames, or the projectile's arrival). Start the sheet `FxSheet.first_hit(fx)` seconds earlier so its first event plays on that hit, then key the hits:

```gdscript
var fx := FxSheet.load_sheet("res://vfx/thunder-strike.json")
var start := preset_first_hit_s - FxSheet.first_hit(fx)       # the preset's timeline decides preset_first_hit_s
anim.track_insert_key(effect_track, start, {"method": "play_sheet", "args": ["thunder-strike", "target"]})
FxSheet.key_hits(anim, method_track, fx, start, preset.hitStop, preset.shake.amp, preset.shake.ms)
# apply_hit on method_track; hit_stop and shake on method tracks of their own (same node), at the first hit
```

With a sheet, use its events for the hit times instead of the engine effect's. The sheet is cut to a turn's length at render time (about 1 to 1.6 s, the last two frames fading out); `hit_stop` pausing the `AnimationPlayer` does not pause a free `AnimatedSprite2D`, so set its `speed_scale` to 0 during the stop if it should freeze with the scene (the RPG Kit page freezes it).

**Blend.** The sheets hold straight alpha with soft glow (pixelfx's own sheet writer premultiplies; the render script undoes that, so the default Mix blend shows no dark fringe). For more glow on a dark stage, give the sprite `FxSheet.glow_material()` (`CanvasItemMaterial`, `BLEND_MODE_ADD`): light adds to what is behind it. Add washes out over light floors and walls, so keep Mix there.

**Opt-in skills.** `examples/skills-sheets.json` holds `keris` (warrior, hit at 200 ms, `keris-batik` on the contact point) and `wayang` (wizard, hit at 950 ms, `wayang-gunungan` on the target), and the four round-5 presets below. They map like any preset (section 3); their own `effect` is the engine's `slash` and `thunder`, the sheet replaces it when the game has it: the sheet's `impact` frame lines up with the preset's hit, and the preset's `hitStop` and `shake` win.

**Round 5: area, multiHit, moves.** Four more opt-in presets in `examples/skills-sheets.json` use optional preset fields (manifest 1.7; a reader that ignores them still plays a sound single-target skill):

| Preset | Class | Sheet | Fields |
|---|---|---|---|
| `meteor` (Meteor rain) | wizard | `meteor-rain` on each foe | `area: { stagger: 200 }`: hits every living foe, the second 200 ms after the first, and so on |
| `flashcut` (Flash cut) | warrior | `flash-cut` on the target | `multiHit: { count: 4, every: 134 }`, `moves`: four `blink`s beside the target, then `home` |
| `arrowrain` (Arrow rain) | archer | `arrow-rain` on each foe | `area: { stagger: 100 }`, `multiHit: { count: 3, every: 134 }`, `projectile.path: "up"` |
| `blackhole` (Black hole) | wizard | `black-hole`, `at: "group"` | `area: { stagger: 0 }`, `moves`: the foes `pull` 9 px towards it, then `home` |

- `area`: the skill hits every living unit on the target side, each with its own damage, crit and status roll (the engine's `Battle.act` returns `all[]`, one result per target, in unit order). Target `i` takes its hits `area.stagger * i` ms after target 0's; a sheet plays on each target, `area.stagger * i` later, unless the manifest says `at: "group"` (once, on the middle of the targets' feet). Hit-stop and shake land on every strike of an area or multiHit skill (`key_hits(..., every_hit = true, target = i)`), not only the first.
- `multiHit`: `count` strikes, `every` ms apart, from the effect's first hit (the effect must have one hit of its own). Damage is split over them like the engine's multi-hit effects. With a sheet, its events are those strikes (`npm test` checks they line up within half a frame).
- `projectile.path: "up"`: the projectile leaves the caster straight up and off the stage; the effect at the target brings it down. There is no flight to the target, so the preset's hit time does not depend on distance.
- `moves`: keyframes `{ at, who, do, x, y, ms }` in preset time (ms from the action start). `caster` `blink` = vanish and appear at the target's foot point + (x, y), x along the caster's facing (positive = past the target, negative = the caster's side), leaving an afterimage (the page draws three afterimages of the attack pose stepping back along the dash in the element's ramp and a smear of three streaks from the old spot to the new, fading over 220 ms; in Godot, a few tinted copies or a `GPUParticles2D` trail on the tween); `caster` `home` = back to its place. `target` `pull` = slide x px towards the effect over ms; `target` `home` = slide back over ms. Map them with `FxSheet.key_moves(anim, method_track, preset)`, which keys `move(who, do, x, y, ms)`; a tween on the unit's node is enough.
- **Stage headroom.** Meteors and the arrow volley start high above the target: the RPG Kit page adds 56 px of wall above its battle stage while "Sheet effects" is on, so nothing is cut at the top. In Godot keep about 60 px of room above the targets' heads (or let the effect draw over the UI layer).

```gdscript
# meteor: one sheet per target, staggered, a hit-stop and shake on each strike
for i in targets.size():
	var start := preset_first_hit_s + preset.area.stagger / 1000.0 * i - FxSheet.first_hit(fx)
	anim.track_insert_key(effect_track, start, {"method": "play_sheet", "args": ["meteor-rain", i]})
	FxSheet.key_hits(anim, method_track, fx, start, preset.hitStop, preset.shake.amp, preset.shake.ms, true, i)
FxSheet.key_moves(anim, move_track, preset)   # flashcut, blackhole
```

**Making more.** `npm run fx-sheets` re-renders our own sheets from `fx-forge.mjs` (seeded, no clone needed); `npm run fx-sheets -- --pixelfx <clone>` re-renders every registered sheet (`engine/vfx-sheet.js`) from a pixelfx clone at the pinned commit; `--check` confirms the committed sheets are byte-identical. A new sheet is one registry entry (pixelfx effect, element, skill, hit frames, cut length), then a render; `npm test` applies the VFX sheet rules to it.

## 3c. Basic skill effects (`--fx-basic`, 1.25)

`manifest.fxBasic` holds the new art of `fireball`, `icespike`, `thunder` and `poisonrain` (fields: [reference](reference.md#basic-skill-effects-koin-and-potion-icons-125---fx-basic---icons-hud)). It replaces what these four skills draw today (the engine effect; for fireball also the small ball and the `fire-burst` sheet). The example player is [`docs/godot/fx_basic.gd`](godot/fx_basic.gd), run on Godot 4.8 headless (nodes, frames, anchors both ways, self-freeing, the ball's loop); ELYVANE plays these pieces with it.

- **Layers.** Draw `back` before every unit and `front` after every unit, not y-sorted with them: the crystals, the pool's far side and the glow go behind the bodies. Both layers of a piece start on the same frame.
- **20 fps**, not the 10 of `manifest.godot.fps` or the 15 of `fxSheets`: `set_animation_speed(anim, fxBasic.fps)`, every frame with duration 1.0.
- **Which way.** The art faces right (the caster on the left). For a caster facing left, `flip_h = true` and `offset.x = -(frameW - 1 - anchor.x)`; else `offset = -anchor`.

When to start each piece, in ms after the wind-up starts (`hit` = the preset's first hit, as the game already works it out):

| Piece | Where | Start | End |
|---|---|---|---|
| `cast` | the caster's hand, `hand` below | 0 | frees itself at the release (320) |
| `fly` | the ball's centre, moving to the contact point | the release | free it at `hit` |
| `ground` | the target's foot anchor | `hit - lead * 50` | frees itself after `count` frames |

- `hand`: the approved GIFs put it on the Mage's staff tip, foot anchor + 11 px to the front and 34 px up (the `release` event's point is 12 px lower, at the waist), and let the ball leave from there. For a foe: `frameW / 2 - 6` px to the front, `frameH / 2 + 4` px up.
- A start before 0 (a short flight) begins at 0, `-start / 50` frames in: `FxBasic.play(..., from)`. The other three skills fit as they are: icespike starts at 20 ms, thunder at 0, poisonrain at 10.
- **Damage** falls on the frames with `events`: `FxBasic.hits(piece, fps)` gives their times (thunder 0.55 s after `ground` starts, poisonrain 0.65, 0.75 and 0.85). These are the preset's own hits, so keep one source: the preset's timeline or the events, not both.
- **Hit-stop.** Set `speed_scale = 0` on both layers for the preset's `hitStop`, as for the bodies: the hit frame stays on screen that long.
- **Party target**: use `ground_party` when the skill has one and the target is in the party.
- **Do not wait for the end.** The ground remains (scorch, frost, pool) fade for one to two seconds after the hit, past the end of the turn. Start the next turn when the preset's timeline ends; the nodes free themselves.
- **Only these four skill ids.** Rantai Petir, Badai Es, Panah Api, Panah Es and Napas Api borrow a preset or an effect and keep their present look: pick `fxBasic` by the skill's own id, not by `base_skill` or by `effect.id`.
- **Texture memory**: all strips together are about 45 MB uncompressed (540 KB as PNG). Load the skills the fight can use, not all four.
- `icons.hud.icons.koin` and `ramuan` (`--icons hud`): one `AtlasTexture` each, like the other icons.

## 3d. Battle frames (`--battle-poses`, 1.26)

`manifest.battlePoses` holds more frames for the battle stage (fields: [reference](reference.md#battle-frames-and-the-mages-bolt-126---battle-poses)). ELYVANE uses these frames and phases in its battles.

- **Which sheet.** In battle, build a unit's `SpriteFrames` from `battlePoses.characters[id]` or `foes[id]` and add the poses it lacks (ko; a foe's hurt) from the usual sheet. Frame size and anchor are the same. The map and the village keep the usual sheets.
- **Phases.** Before the timeline is built, `preset.phases = skillPhases[skill][pose]` if it is there, else `unit.phases[pose]`, else the preset's own. Do this per caster: a foe without battle frames casts the same preset with 4 frames. A pose frame index is then the frame's number in the animation, as before.
- **Stab.** For the thief, a skill that hits in melee (`attack` + `hit`) plays `stab` in place of `attack`; its phases are `phases.stab`.
- **Run and home.** `run_<dir>` while the unit moves to its target, `home_<dir>` while it moves back, both once. `<dir>` is the way it moves: a party member that fights facing left goes `run_left`, then `home_right`. The last home frame faces the enemy again, so do not flip it. A foe has `run_right` and `home_left` only, so look both names up exactly.
- **Missing poses.** A foe without `cast` casts with `attack`, and the other way round.
- **Peluru Sihir.** `skills.magicbolt` for wizard, archmage and priest: projectile and spark come from the preset. Look its animations up in the sheet of the preset's own element (`7fd8ff`): the other colours do not have them. At the trigger, play `flash` once with its anchor on the release event.
- **The boss's moss** (`--moss`): `battlePoses.foes["babi-hutan-raja"].moss.sheet` goes over the battle frames, frame by frame, with the same animations.

## 3e. Advanced skill effects (`--fx-advanced`, 1.27)

New art for the game's `badai_es`, `rantai_petir`, `meteor` and `hujan_panah_api` against the foes of chapter 1, one set of sheets for every row of foes and every part of it still standing (fields: [reference](reference.md#advanced-skill-effects-127---fx-advanced)). The sheets were put together again on a drawn battle stage and compared with the approved GIFs; none of this has run in the game yet.

**Which sheet, and when there is none.**

- Load `fx-advanced.json` once. The row is the fight's foes in their own order (back, middle, front), the sprite ids joined with commas: `rows["jamur-racun,babi-hutan-raja,jamur-racun"]`. Each wave is a row of its own. If a lone boss calls foes in phase 2, their ids come after the boss's, and that row is used from the start of the fight (no chapter 1 boss does this).
- The key of `formations` is one character per foe of the row, `1` standing, `0` down, taken when the skill starts: `"101"` = the middle one is down. The foes left do not move, so never look the smaller row up instead.
- **A row that is not in `rows` plays the old sheet effect**, exactly as today (`data/view.json`: `badai-es`, `rantai-petir`, `meteor-rain`, `hujan-panah-api`). This is so for most fights of Gua Lumut, the debug fights and every later chapter, until their rows are exported. Three fights of Gua Lumut (`peta_lendir`, `jaga_jamur`, `peta_babi`) have the same foes in the same order as a chapter 1 row, so they play the new pieces already. Decide it once for the whole skill: never mix a new piece with the old sheet in one cast.
- Write a test in the game that builds the row of every chapter 1 fight and wave from its data and looks for it in `rows`. A new fight would otherwise fall back without anyone noticing. The list this export is made from is `examples/elyvane-lineups.json`; a new chapter 1 fight needs its row there, with `"chapter": 1`.

| Skill | Pieces | Anchor (`at`) |
|---|---|---|
| `badai_es`, `meteor` | `<skill>-<formation>`, once for the whole group | `middle`: the feet of the row's middle place (`ORIGIN + (FOE_X, FOE_ROWS[1])`), also when nobody stands there |
| `hujan_panah_api` | `hujan_panah_api-<formation>`, and `hujan_panah_api-loose` at the release | `middle`; loose: `hand`, the bow, 9 px in front of the Hunter's foot anchor and 21 above it |
| `rantai_petir` | `rantai_petir-<bolts[i]>` on the first target i, `rantai_petir-<leaps["i-j"]>` on to the second target j | `target`: the feet of foe i, for both |

- **Start** a piece `hit - lead * 50` ms after the wind-up starts, `hit` = the preset's first hit as the game already works it out. No piece needs to start before 0. The leap has `lead` -1, so it starts 50 ms after the first hit and enters the second foe on its damage (`CHAIN_MS`). `loose` starts at the release.
- **Damage** stays with the preset; there are no events in these frames. Do not play the area pieces once per target: the wave from foe to foe is already drawn in.
- **Layers, 20 fps, hit-stop, not waiting for the end**: as in [3c](#3c-basic-skill-effects---fx-basic-125). `back` before every unit, `front` after every unit.
- **Placing a frame.** Every frame is cut to its own pixels, so its size and offset change. `ox, oy` = its top left pixel from the anchor, as drawn (facing right). The party faces left, so mirror it: `flip_h`, left edge at `anchor.x - (ox + w - 1)`, top at `anchor.y + oy`. Not mirrored: `anchor + (ox, oy)`. A `Sprite2D` with `centered = false`, `region_enabled` and these three values set per frame does it; one offset for an `AnimatedSprite2D` does not.
- **Memory.** A piece takes 0.1 to 13 MB unpacked. Load the pieces of the skills this party has, for the formation at hand, when the turn starts or in a thread (`ResourceLoader.load_threaded_request`), and free those of formations that are gone. All of chapter 1 at once is 655 MB.
- **WebP.** Godot 4.8 imports these sheets (lossless, the default) to the same texture as a PNG of the same picture, checked byte for byte. Its size in the game's pack is therefore the same as with PNG; only the repository gets smaller. Leave Compress > Mode at Lossless.
- **Syncing.** Piece names follow the list of rows, so a new row can rename others: empty `fx-advanced/` (and its `.import` files) before copying a new export over it.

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
├── Effects (Node2D: projectiles and effects, AnimatedSprite2D from vfx-32x48/<element>.png or a sheet effect from fx-sheets/)
├── SkillPlayer (AnimationPlayer: one Animation per skill preset and facing)
└── UI (CanvasLayer)
    ├── TurnOrder (HBoxContainer of portraits)
    ├── ActionMenu (Attack / Skill / Defend, then targets)
    └── Numbers (damage numbers)
```

Turn loop, as in the RPG Kit: order the living units by speed each round; at the start of a unit's turn tick its statuses (damage, skip, count down); the unit picks an action (menu for the party, AI for foes); roll damage and the status once, then play the skill's `Animation`, showing each part of the damage at its `apply_hit`; then the next unit. Use one seeded random generator (`RandomNumberGenerator.seed`) so a battle can be replayed.

## 4a. Dungeon map: cave kit and map walk (1.10, opt-in)

There is no TileSet `.tres` and no autotile, on purpose: the game picks tiles by name from `manifest.env.cave` (`--godot`, section 5) and draws them itself. How `envKits` (`--env cave`) and `mapFoes` map by hand:

- **Tiles.** `manifest.envKits.cave` items are built like `env` items. Every item is whole tiles (16 px). Floors (`cave_floor_a/b`, footprint `null`) go on a floor `TileMapLayer`. Walls, corners and doors go on a second layer, or as `Sprite2D` children of a `y_sort_enabled` node when they must sort against characters: draw an item with its top-left at `(col * 16, (row + 1) * 16 - h)` (`col` = leftmost tile, `row` = bottom tile), sort on its anchor (bottom centre). A 16x32 wall therefore covers its own tile and the one above it.
- **Collision.** `footprint { w, h }` = the tiles that block walking, bottom row on `row`, from `col`; give those cells a physics polygon in the TileSet (or a `StaticBody2D`). `null` = walkable (floors, open doors).
- **Sides and doors.** `side` says which wall of the room an item belongs to (`up` = the north wall whose face shows; corners `up_left` ...). Doors: `cave_door_<side>_<state>`, `state` `open` / `closed` / `sealed`, sized 2 tiles along the wall (up 32x32, down 32x16, left/right 16x32) to match the GDD's 2-tile doors at the middle of each side. A sealed door has 4 frames of 260 ms (`loop: true`): an animated tile or an `AnimatedSprite2D`. Swap `sealed` for `open` when the room is cleared.
- **Map foes.** `manifest.mapFoes[id]` is built like a character size: one `SpriteFrames` with `idle_<dir>` and `walk_<dir>` (all looping) for `down`, `up`, `left`, `right`, `offset = -anchor`. Move the node while `walk_<dir>` plays (one hop, or for Babi Hutan one trot stride, per 460 ms cycle). The frame is the battle foe's own size (Lendir 32x24; 1.19, `--map-foes chapter1`: Jamur 32x32, Babi 48x32), so the battle can use `manifest.foes[id]` for the same creature.
- **Leader swing.** `characters[id].sizes["32x48"].animations["attack_<dir>"]` (4 frames, `hit` event on frame 2) in the facing direction; nothing new is exported for it.

## 5. `--godot` (round B, manifest 1.11)

`--godot` adds, next to the normal export and only when asked for, what a game needs to load the folder at run time as `res://assets/sprite_lab/` (paths in the manifest are relative to it). PNG + JSON only: no `.tres`, `.tscn`, TileSet, autotile, plugin, GDExtension or C#, and nothing that needs an editor import step beyond the PNGs (import them with Filter Nearest, as `manifest.godot.textureFilter` says).

- **One builder for everything.** Every sized entry (`characters[id].sizes[...]`, `foes[id].sizes[...]`, `status.sizes[...]`, `mapFoes[id]`, `vfx[name].sizes[...]` and `env.cave`) has `sheet` and `animations` whose frames are `{ x, y, w, h, duration }` in ms with `loop` and `hold`: one `SpriteFrames` per sheet, one `AtlasTexture` per frame, speed `manifest.godot.fps` (10) and frame duration `duration / 100`. Body sprites: `centered = false`, `offset = -anchor`, the node on the feet.
- **Cave tiles** (`env.cave.tiles[name]`, on `env.cave.sheet` = `env-cave-godot.png`): `{ item, x, y, w, h, anchor, footprint, animation? }` by the names the game uses: `floor_a`, `floor_b`, `wall_straight_<n|s|w|e>`, `wall_corner_outer_<nw|ne|sw|se>`, `wall_corner_inner_<nw|ne|sw|se>`, `door_<up|down|left|right>_<open|closed|sealed>`, `rock`. Placement and `footprint` as in section 4a (`rock` = 16×32, blocks 1×2: the template's `o`). Floors on the ground layer; walls, rocks and doors y-sorted with the characters on their anchor. A sealed door animates: its tile names its animation (same name).
- **Interactive objects** (`env.cave.objects[name]`): `{ frameW, frameH, anchor, states: { <state>: { animation, footprint } } }` for `door_<side>` (`open` walkable, `closed`, `sealed`), `chest` and `chest_relic` (`closed`, `open`) and `campfire` (`lit`). One `AnimatedSprite2D` per object with the `SpriteFrames` of `env.cave` (all `<object>_<state>` animations in one): play `states[state].animation`; `chest_open` is one-shot and holds its last frame; the collision is the state's `footprint` (tiles, as for tiles). The game's core decides the state; the view picks the name.
- **Map foes**: `mapFoes[id].footprint` = the collision box `{ x, y, w, h }` in px from the frame's top-left, on the feet (`Rect2(position - anchor + Vector2(x, y), Vector2(w, h))`).
- **Effects**: `fxSheets[id].at` on every sheet (`ground`, `contact`, `group`), and `--fx-sheets` copies `fx-sheets/<id>.json` next to the PNG with `meta.spriteLab.at`, which `FxSheet.load_sheet` returns as `at`. Every skill element has its engine effect sheet: a hex element `#9a6ae0` is `vfx["9a6ae0"]`.
- **Status icons**: `status.icons` = 7×7 icons in `status-icons.png`, `icons[status] = { x, y, w, h }`.
- **Equipment and skill tree icons** (`--icons weapon,armor,accessory,node`, 1.16): `icons[slot].icons[item id]` and `icons.node.icons[node id]` = `{ x, y, w, h }` in `icons[group].sheet`: one `AtlasTexture` each, on a `TextureRect` at a whole-number scale.
- **Portraits and the boss's moss** (1.23): `portraits.faces[id]` is one `AtlasTexture` region of `portraits.png` for the dialogue box (48x48, nearest, 1:1). `mapFoes["babi-hutan-raja"]` builds its `SpriteFrames` like any map foe. For `moss`, build a second `SpriteFrames` from `moss.sheet` with the entry's own animations, put it on an `AnimatedSprite2D` child with the same `offset`, and play the same animation and frame (or copy `frame` every frame). Hide it, or drop it with a short fall, when the boss is beaten.
- **Chapter 1 villagers** (`--npcs`, 1.22): `villagers[id].sizes["32x48"]` builds a `SpriteFrames` like a character's (`idle_<dir>`, `walk_<dir>`) on an `AnimatedSprite2D` with `offset = -anchor`, y-sorted with the map; Tole's frames are full size, so place him like the others. `animals["si-belang"]` builds one from its own sheet (24x24 frames, `duration` in ms).
- **Desa Watu** (`--village`, 1.16): `village.sheet` is a 480×270 `TextureRect` or `Sprite2D` (`centered = false`) at (0, 0). `npcs[id].sizes["32x48"]` builds a `SpriteFrames` like a character's: play `idle_down` with `offset = -anchor` at `village.spots[id]`.
- **Forest backdrops and HUD pieces** (1.24): `battleBgs[id].sheet` is used exactly like `battleBg.sheet` below; pick `hutan-tepi` or `hutan-gelap` by where the fight is. `battleUi.sprites.crit_plate` is one `AtlasTexture` behind a critical hit's number: centre the number on the centre of its `text` box (px from the plate's top-left). `exp` is a 16x16 icon.
- **Battle backdrop** (`--battle-bg`, 1.17): `battleBg.sheet` is a 480×270 `Sprite2D` (`centered = false`) or `TextureRect` at (0, 0), drawn before the units; in ELYVANE it replaces the `Wall` and `Floor` `ColorRect`s of `battle.tscn`. `floorY` is where the wall ends: keep foot anchors below it. A camera shake shows a few pixels past its edge: set `rendering/environment/defaults/default_clear_color` to `#2a2232` so that strip is dark.

- **Hutan atlas rects move between versions**: 1.18 (256x376), 1.20 (256x496) and 1.21 (256x592) lay `env-hutan-godot.png` out again. The tiles keep their pixels and sizes, but not their `x`/`y`. Build the `AtlasTexture` regions from the manifest that came with that PNG, and copy both from the same export.
- **Lights** (`--godot --hutan --lights`, 1.20): a tile or object state with `lights` gets, after dark, one pool per light at `position - anchor + Vector2(x, y)` (a `PointLight2D` with a radial texture scaled to `rx`/`ry` and `color = c`, `energy` from `a`, or the same baked into a multiply texture); `panes` are rects to leave undarkened (draw them again above the `CanvasModulate`, or mask them); `flicker: 1` varies the light's energy; `smoke` is where a smoke particle emitter goes. The frames already carry their soft ground shadow.
- **Ambient** (`--godot --hutan --lights --ambient`, 1.21): `ambient.sprites[name]` is a `SpriteFrames` animation (one `AtlasTexture` per frame, `duration` in ms) on an `AnimatedSprite2D` with `offset = -anchor`, that the game moves: butterflies and the bird along a wandering path, smoke puffs from a `smoke` point (swap `smoke_puff_s` to `smoke_puff` to `smoke_puff_l` as one grows, fade out; no fractional scaling). `ambient.critters.chicken|cat.animations` give `idle_left|right` and `walk_left|right`; walk them a few px per walk frame between idles. The new `env.hutan` props place like any other prop (y-sorted, `-anchor`).
- **Hutan Tepi** (`--godot --hutan`, 1.18): `env.hutan` reads like `env.cave` (one `AtlasTexture` per tile rect, an `AnimatedSprite2D` or a timer for a tile with `animation`: the river, 4 frames of 180 ms). Pick `path_*`, `water_*` and `cliff_*` from the cell's neighbours, as the cave walls: n/s/w/e = that side is another terrain, `corner_outer_<d>` = both sides of d are, `corner_inner_<d>` = only the diagonal d is. Draw flat tiles first and the 16x32 cliff faces, props and objects in the y-sorted layer (offset `-anchor`), so a house's roof covers the party behind it. Footprints are a reference; collision comes from the map's cells.

Not covered: skill `Animation` resources (built at run time from the preset, section 3) and a port of the battle rules.

## 5a. `--floors`, level-up and floor bosses (ELYVANE wave 1, manifest 1.12)

Each is opt-in; a manifest holding any of them is 1.12, one holding none is exactly what 1.11 (or older) wrote.

- **Stairs down** (`--godot --floors`; `manifest.godot.floors == true`): `env.cave.tiles` gains `stairs_down` and `stairs_down_glow`, `env.cave.objects` gains `stairs_down` with states `still` and `glow` (animations `stairs_down_still`, one 100 ms frame, and `stairs_down_glow`, 4 looping frames). 32×32, anchor bottom centre, `footprint: null` (walkable). When a floor's boss is beaten, put an `AnimatedSprite2D` with the `env.cave` `SpriteFrames` on the boss room's 2×2 stair cells (placement as in section 4a), play `stairs_down_glow` when it opens and `stairs_down_still` when the party comes back, and add an `Area2D` over its 2×2 cells that moves the party down a floor. The stairs sit in a strip below the 1.11 atlas: `env.cave.sheetH` grows by 32, every 1.11 region is unchanged.
- **Foe boxes** (`--godot --floors`): `foes[id].sizes[WxH].footprint` = `{ x, y, w, h }` px from the frame's top-left, on the feet: `Rect2(position - anchor + Vector2(x, y), Vector2(w, h))` for a foe standing on the map (the floor boss in its room, a guard) drawn with its battle `idle_right`.
- **Level up** (`--fx-sheets level-up`): `fxSheets["level-up"]` with `skill: null` and no frame events; `FxSheet.load_sheet("res://assets/sprite_lab/fx-sheets/level-up.json")` returns it with `events: []` and `at: "ground"`. Play it once on the hero's feet, over the hero (`z_index` above the body sprite), when the level rises; write "Level Up!" with a `Label` yourself, the sheet has no text.
- **Floor bosses** (`--foes builtin,golem-penjaga`): floor 1 `golem-penjaga` (64×64), floor 2 `babi-hutan-raja` (64×40), floor 3 `naga-gua` (96×80, phase 2). Each is a normal `foes[id]` entry (`idle_right` ... `ko_right`), so the game's floor table maps a floor to an id in one line.

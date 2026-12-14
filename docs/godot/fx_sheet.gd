# fx_sheet.gd: Godot 4 (GDScript 2) importer for Pixel Sprite Lab sheet effects (skills/pixel-sprite-lab/fx-sheets/<id>.json:
# our original ones drawn by fx-forge.mjs and the ones rendered from pixelfx, both by scripts/render-fx-sheets.mjs) and for raw
# pixelfx sheets (tools/render.mjs --sheet). Original sheets keep their layout in meta.sheet, pixelfx ones in meta.pixelfx:
# the fields are the same, so meta.pixelfx.* below means whichever of the two the JSON has.
# Tested on Godot 4.8 stable (gl_compatibility). Copy it into your project; it is an example, not an addon.
#
#   var fx := FxSheet.load_sheet("res://vfx/thunder-strike.json")   # { name, frames, fps, loop, pivot, size, events, act, at, ... };
#                                                                    # {} (and an error in the log) if the file is not a sheet JSON
#   var spr := FxSheet.make_sprite(fx, "left")                     # pivot on the node position, mirrored for left
#   add_child(spr); spr.global_position = target_feet; spr.play(fx.name)
#   # glow on a dark stage: spr.material = FxSheet.glow_material()
#
# Field mapping (JSON -> Godot):
#   meta.image                      -> Texture2D (import: Filter Nearest, Mipmaps off, Compress Lossless)
#   frames[i].frame {x,y,w,h}       -> AtlasTexture.region; one frame of the animation, duration 1.0
#   meta.pixelfx.fps                -> SpriteFrames animation speed (Sprite Lab sheets are 15 fps; frames[i].duration is
#                                      round(1000/fps) = 67 ms, summing it drifts, so fps is the exact source). A raw 30 fps
#                                      pixelfx sheet can be loaded at 15 with load_sheet(path, 15): every 2nd frame
#   meta.pixelfx.loop               -> animation loop (sheet effects are one-shot: the node frees itself when done)
#   meta.frameTags[0].name          -> animation name
#   meta.pixelfx.pivot [px,py]      -> centered = false, offset = -pivot (ground or contact point). Left: flip_h + offset.x = -(w - px)
#   frames[i].events [{type,x,y}]   -> "impact"/"tick": the effect's hits, at frame i / fps (Sprite Lab sheets)
#   meta.pixelfx.act.hits[i].t      -> the same, for raw pixelfx sheets (effect time in s)
#   meta.spriteLab.hitStop, .shake  -> suggested hit-stop (ms) and shake {amp, ms}; the skill preset's own values win
#   meta.pixelfx.act.poses          -> ignored: they drive pixelfx's own dummy, not our characters
#   meta.spriteLab.at               -> "at" in the result: "ground" (the target's feet), "contact" (the contact point) or
#                                      "group" (written by export-sheet.mjs --fx-sheets; "" in a sheet JSON without it)
#   manifest fxSheets[id].at "group" -> play once on the middle of the targets' feet (black-hole); otherwise an area preset
#                                      plays it on each target, area.stagger ms apart (key_hits with target = i)
#   preset multiHit / area          -> every event is a strike: key_hits(..., every_hit = true) for hit-stop and shake on each
#   preset moves [{at, who, do, ...}] -> key_moves: move(who, do, x, y, ms) on a method track (blink, home, pull)
class_name FxSheet
extends RefCounted


static func load_sheet(json_path: String, target_fps: float = 0.0) -> Dictionary:
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(json_path))
	# a plain check, not assert: release builds strip asserts and would go on with a bad file
	if not (parsed is Dictionary and parsed.has("frames") and parsed.has("meta")):
		push_error("FxSheet: not a sprite sheet JSON: " + json_path)
		return {}
	var data: Dictionary = parsed
	var meta: Dictionary = data.meta
	var px: Dictionary = meta.get("sheet", meta.get("pixelfx", {}))
	var sl: Dictionary = meta.get("spriteLab", {})
	var tex: Texture2D = load(json_path.get_base_dir().path_join(meta.image))
	var anim: String = meta.frameTags[0].name if meta.get("frameTags", []).size() > 0 else json_path.get_file().get_basename()
	var src_fps: float = float(px.get("fps", 15))
	var fps: float = target_fps if target_fps > 0.0 else src_fps
	var src_frames: Array = data.frames  # array form; Aseprite's hash form would need data.frames.values()
	# shortcut: resampling keeps source frames at k * src_fps / fps; exact only for integer ratios (30 -> 15),
	# other rates should be rendered natively (render.mjs --fps)
	var keep: Array = []
	for k in int(round(src_frames.size() * fps / src_fps)):
		keep.append(mini(int(floor(k * src_fps / fps)), src_frames.size() - 1))
	var sf := SpriteFrames.new()
	sf.remove_animation("default")
	sf.add_animation(anim)
	sf.set_animation_speed(anim, fps)
	sf.set_animation_loop(anim, bool(px.get("loop", false)))
	var step_ms := 1000.0 / fps
	var events: Array = []  # [{ "t": seconds into the effect, "type": "impact"/"tick" }]
	for i in keep.size():
		var f: Dictionary = src_frames[keep[i]]
		var r: Dictionary = f.frame
		var at := AtlasTexture.new()
		at.atlas = tex
		at.region = Rect2(r.x, r.y, r.w, r.h)
		var dur := float(f.duration) * src_fps / fps  # a kept frame stands for src_fps / fps source frames
		sf.add_frame(anim, at, 1.0 if absf(dur - step_ms) < 1.0 else dur / step_ms)
		for e in f.get("events", []):
			events.append({"t": i / fps, "type": e.type})
	var size: Array = px.get("frameSize", [src_frames[0].frame.w, src_frames[0].frame.h])
	var shake: Dictionary = sl.get("shake", {})
	return {
		"name": anim, "frames": sf, "fps": fps, "loop": bool(px.get("loop", false)),
		"pivot": Vector2(px.get("pivot", [0, 0])[0], px.get("pivot", [0, 0])[1]),
		"size": Vector2(size[0], size[1]), "events": events, "act": px.get("act", null),
		"at": str(sl.get("at", "")), "hit_stop": int(sl.get("hitStop", 0)), "shake_amp": int(shake.get("amp", 0)), "shake_ms": int(shake.get("ms", 0)),
	}


static func make_sprite(fx: Dictionary, dir: String = "right") -> AnimatedSprite2D:
	var s := AnimatedSprite2D.new()
	s.sprite_frames = fx.frames
	s.centered = false
	s.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	# sheet effects are drawn facing right; mirror for left instead of a second sheet
	s.flip_h = dir == "left"
	s.offset = Vector2(-(fx.size.x - fx.pivot.x) if s.flip_h else -fx.pivot.x, -fx.pivot.y)
	if not fx.loop:
		s.animation_finished.connect(s.queue_free)
	return s


# The sheets hold straight alpha (Sprite Lab un-premultiplies pixelfx's output), so the default Mix blend shows them as
# rendered, with no dark fringe. Add makes the glow light up the stage behind it; it suits dark stages and washes out
# on light ones.
static func glow_material() -> CanvasItemMaterial:
	var m := CanvasItemMaterial.new()
	m.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	return m


# Seconds from the effect's frame 0 to its first hit: start the effect this long before the skill preset's first hit,
# so the two line up (the preset is the timing source).
static func first_hit(fx: Dictionary) -> float:
	if fx.events.size() > 0:
		return float(fx.events[0].t)
	if fx.act != null and fx.act.get("hits", []).size() > 0:
		return float(fx.act.hits[0].t)
	return 0.0


# Keys the effect's hits into a skill Animation built from a Sprite Lab preset (docs/godot-mapping.md):
# apply_hit(i) on method_track at effect_start + each hit; hit_stop(ms) and shake(amp, ms) on the first hit, each on a
# method track of its own (track_insert_key at a time that already has a key replaces it, so three methods at one time
# on one track would leave only the last). hit_stop_ms / shake < 0 = use the sheet's suggestion.
# every_hit: hit-stop and shake on every hit (a preset with multiHit or area). target >= 0: the hits are on target i of an
# area skill, keyed as apply_hit(i, target) (call once per target, effect_start + area.stagger * target).
static func key_hits(anim: Animation, method_track: int, fx: Dictionary, effect_start: float, hit_stop_ms: int = -1, shake_amp: int = -1, shake_ms: int = -1, every_hit: bool = false, target: int = -1) -> void:
	var times: Array = []
	if fx.events.size() > 0:
		for e in fx.events:
			times.append(float(e.t))
	elif fx.act != null:
		for h in fx.act.get("hits", []):
			times.append(float(h.t))
	if times.is_empty():
		times.append(0.0)  # no events: one hit when the effect starts
	for i in times.size():
		anim.track_insert_key(method_track, effect_start + times[i], {"method": "apply_hit", "args": [i] if target < 0 else [i, target]})
	var stop := hit_stop_ms if hit_stop_ms >= 0 else int(fx.hit_stop)
	var amp := shake_amp if shake_amp >= 0 else int(fx.shake_amp)
	var ms := shake_ms if shake_ms >= 0 else int(fx.shake_ms)
	if fx.act != null and fx.events.size() == 0 and fx.act.get("hits", []).size() > 0:  # raw pixelfx: act.hits[0] suggests them
		var h0: Dictionary = fx.act.hits[0]
		if hit_stop_ms < 0: stop = int(round(float(h0.get("freeze", 0)) * 1000.0))
		if shake_amp < 0: amp = int(h0.get("amp", 0))
		if shake_ms < 0: ms = int(round(float(h0.get("shake", 0)) * 1000.0))
	var path := anim.track_get_path(method_track)
	var at: Array = times if every_hit else [times[0]]
	if stop > 0:
		var ts := anim.add_track(Animation.TYPE_METHOD)
		anim.track_set_path(ts, path)
		for t in at:
			anim.track_insert_key(ts, effect_start + float(t), {"method": "hit_stop", "args": [stop]})
	if amp > 0 and ms > 0:
		var tk := anim.add_track(Animation.TYPE_METHOD)
		anim.track_set_path(tk, path)
		for t in at:
			anim.track_insert_key(tk, effect_start + float(t), {"method": "shake", "args": [amp, ms]})


# Keys a preset's moves (pixel-sprite-skill v1, optional) on a method track: move(who, do, x, y, ms) at action_start + at.
# who "caster": "blink" = vanish and appear at the target's foot point + (x, y) (x along the caster's facing: positive is
# past the target, negative on the caster's side), leaving an afterimage; "home" = back to its place. who "target": "pull" = slide x px towards the
# effect over ms; "home" = slide back over ms. x, y, ms are 0 when the move has none. Times are preset time: a hit-stop
# that pauses the AnimationPlayer pauses them too.
static func key_moves(anim: Animation, method_track: int, preset: Dictionary, action_start: float = 0.0) -> void:
	for m in preset.get("moves", []):
		anim.track_insert_key(method_track, action_start + float(m.at) / 1000.0, {"method": "move", "args": [m.who, m.do, int(m.get("x", 0)), int(m.get("y", 0)), int(m.get("ms", 0))]})

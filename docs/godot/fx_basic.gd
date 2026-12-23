# fx_basic.gd: Godot 4 (GDScript 2) player for manifest.fxBasic (export-sheet.mjs --fx-basic, Pixel Sprite Lab 1.25): the new art of
# ELYVANE's fireball, icespike, thunder and poisonrain, 20 fps strips in a back and a front layer. An example to copy, not an addon.
# Timing and layers: docs/godot-mapping.md section 3c.
#
#   var basic: Dictionary = manifest.fxBasic
#   var p: Dictionary = basic.skills.thunder.ground           # .ground_party for a target in the party
#   var t := FxBasic.start(p, basic.fps, first_hit_s)          # seconds after the wind-up starts; negative = begin that far in
#   # at max(t, 0):
#   var nodes := FxBasic.play(p, basic.fps, root, behind_units, over_units, target_feet, "left", maxf(-t, 0.0))
#   # hit-stop: for n in nodes: if is_instance_valid(n): n.speed_scale = 0.0   (then 1.0)
class_name FxBasic
extends RefCounted


# When to start a piece so that its frame `lead` lands on the preset's first hit (0 for a piece without lead).
static func start(piece: Dictionary, fps: float, first_hit: float) -> float:
	return first_hit - float(piece.lead) / fps if piece.has("lead") else 0.0


# Seconds after the piece starts at which it does damage: the events of its front layer.
static func hits(piece: Dictionary, fps: float) -> Array[float]:
	var out: Array[float] = []
	var frames: Array = piece.front.frames
	for i in frames.size():
		if frames[i].has("events"):
			out.append(i / fps)
	return out


# Plays both layers at `at` (the hand, the ball's centre or the target's feet, see piece.at) and returns their nodes. behind: a node
# drawn before the units; over: one drawn after them. from: seconds into the piece to begin at. A piece with loopFrom repeats from
# that frame until the caller frees the nodes; the others free themselves.
static func play(piece: Dictionary, fps: float, root: String, behind: Node, over: Node, at: Vector2, dir: String = "right", from: float = 0.0) -> Array[AnimatedSprite2D]:
	var out: Array[AnimatedSprite2D] = []
	for side in ["back", "front"]:
		if not piece.has(side):
			continue
		var layer: Dictionary = piece[side]
		var s := AnimatedSprite2D.new()
		s.sprite_frames = _frames(layer, fps, int(piece.get("loopFrom", -1)), root)
		s.centered = false
		s.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		s.flip_h = dir == "left"
		var a := Vector2(layer.anchor.x, layer.anchor.y)
		# mirrored, the anchor's pixel a.x is pixel w - 1 - a.x
		s.offset = Vector2(-(layer.frameW - 1 - a.x) if s.flip_h else -a.x, -a.y)
		(behind if side == "back" else over).add_child(s)
		s.global_position = at
		if piece.has("loopFrom"):
			s.animation_finished.connect(s.play.bind("loop"))
		else:
			s.animation_finished.connect(s.queue_free)
		s.play("once")
		s.frame = mini(int(from * fps), int(piece.count) - 1)
		out.append(s)
	return out


static func _frames(layer: Dictionary, fps: float, loop_from: int, root: String) -> SpriteFrames:
	var sf := SpriteFrames.new()
	var tex: Texture2D = load(root.path_join(layer.sheet))
	sf.rename_animation("default", "once")
	sf.set_animation_speed("once", fps)
	sf.set_animation_loop("once", false)
	if loop_from >= 0:
		sf.add_animation("loop")
		sf.set_animation_speed("loop", fps)
		sf.set_animation_loop("loop", true)
	for i in layer.frames.size():
		var f: Dictionary = layer.frames[i]
		var t := AtlasTexture.new()
		t.atlas = tex
		t.region = Rect2(f.x, f.y, f.w, f.h)
		sf.add_frame("once", t)
		if loop_from >= 0 and i >= loop_from:
			sf.add_frame("loop", t)
	return sf

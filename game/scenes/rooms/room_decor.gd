# Author: Karl Bien Madrid
class_name RoomDecor
extends Node2D
## Paints a room from a BiomeData: painted ground (shader), a carved stone
## circle with Baybayin script at the centre, ferns, flowers, stones and
## fallen leaves, obstacles (trees and boulders block movement; pools don't)
## and a thick border of foliage, reeds or cliffs. Everything comes from a
## seed, so the same room looks the same each time.

const CENTER_CLEAR := 280.0
const DOOR_CLEAR := 230.0
const EDGE_CLEAR := 140.0
const OBSTACLE_GAP := 200.0
const OUTLINE := Color(0.03, 0.03, 0.04, 0.85)
## Baybayin letters carved around the stone circle.
const GLYPHS := "ᜀᜁᜂᜃᜄᜅᜆᜇᜈᜉᜊᜋᜌᜎᜏᜐᜑ"

var biome: BiomeData
var room_size := Vector2(2400, 1600)
var wall_thickness := 32.0
var seed_value := 0

var _tufts: Array[Dictionary] = []
var _details: Array[Dictionary] = []
var _obstacles: Array[Dictionary] = []
var _border: Array[Dictionary] = []
var _glyph_font: Font = preload("res://fonts/NotoSansTagalog-Regular.ttf")
var _glyph_order: Array[int] = []


## Build the room's look and obstacles. Call once, after setting the fields.
func build(arena: Node2D) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value
	var half := room_size / 2.0
	var area := room_size.x * room_size.y
	for i in 24:
		_glyph_order.append(rng.randi() % GLYPHS.length())
	_add_ground(arena, rng)
	for i in int(area / 7000.0):
		_tufts.append({"at": _random_point(rng, half), "s": rng.randf_range(0.7, 1.4), "lean": rng.randf_range(-0.3, 0.3)})
	var kinds := ["fern", "flower", "stone", "leaf", "leaf", "mushroom"] if biome.obstacle_kind == "tree" \
			else ["reed", "lily", "stone", "leaf", "flower"] if biome.obstacle_kind == "pool" \
			else ["stone", "stone", "crystal", "flower", "leaf"]
	for i in int(area / 26000.0):
		var at := _random_point(rng, half * 0.97)
		if at.length() < 230.0:
			continue
		_details.append({"at": at, "kind": kinds[rng.randi() % kinds.size()], "rot": rng.randf_range(0, TAU),
				"s": rng.randf_range(0.7, 1.3), "color": biome.detail_colors[rng.randi() % biome.detail_colors.size()]})
	var tries := 0
	var wanted := rng.randi_range(4, 8)
	while _obstacles.size() < wanted and tries < 200:
		tries += 1
		var at := Vector2(rng.randf_range(-half.x + EDGE_CLEAR, half.x - EDGE_CLEAR), rng.randf_range(-half.y + EDGE_CLEAR, half.y - EDGE_CLEAR))
		if at.length() < CENTER_CLEAR or (at.y < -half.y + DOOR_CLEAR + 120.0 and absf(at.x) < 500.0):
			continue
		if _obstacles.any(func(o: Dictionary) -> bool: return o.at.distance_to(at) < OBSTACLE_GAP):
			continue
		var lobes: Array[Vector3] = []
		for k in 11:
			lobes.append(Vector3(rng.randf_range(0, TAU), rng.randf_range(0.45, 0.85), rng.randf_range(0.42, 0.62)))
		var rock: Array[float] = []
		for k in 9:
			rock.append(rng.randf_range(0.8, 1.15))
		_obstacles.append({"at": at, "r": rng.randf_range(24, 38), "lobes": lobes, "rock": rock, "tilt": rng.randf_range(-0.4, 0.4)})
	for obstacle in _obstacles:
		if biome.obstacle_kind != "pool":
			_add_blocker(arena, obstacle.at, obstacle.r)
	# A thick border (foliage, reeds or cliffs) hides the room's hard edges.
	var step := 46.0
	for side in 4:
		var length := room_size.x + 200.0 if side < 2 else room_size.y + 200.0
		var count := int(length / step) + 1
		for k in count:
			var along := -length / 2.0 + k * step + rng.randf_range(-14, 14)
			for layer in 2:
				var out := rng.randf_range(-6, 26) + layer * 46.0
				var at := Vector2(along, -half.y - out) if side == 0 else Vector2(along, half.y + out) if side == 1 \
						else Vector2(-half.x - out, along) if side == 2 else Vector2(half.x + out, along)
				_border.append({"at": at, "r": rng.randf_range(34, 54), "shade": rng.randf_range(0.0, 0.3) + layer * 0.2,
						"rot": rng.randf_range(0, TAU), "layer": layer})
	_border.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.layer > b.layer)
	_add_canopies(arena)
	if not SaveData.low_effects:
		_add_motes(arena)
		var tint := CanvasModulate.new()
		tint.color = biome.ambient
		arena.add_child(tint)
	queue_redraw()


func _random_point(rng: RandomNumberGenerator, half: Vector2) -> Vector2:
	return Vector2(rng.randf_range(-half.x, half.x), rng.randf_range(-half.y, half.y))


func _add_ground(arena: Node2D, rng: RandomNumberGenerator) -> void:
	var ground := Node2D.new()
	ground.z_index = -10
	var material := ShaderMaterial.new()
	material.shader = preload("res://shaders/ground.gdshader")
	material.set_shader_parameter("base_color", biome.floor_color)
	material.set_shader_parameter("dark_color", biome.floor_dark)
	material.set_shader_parameter("light_color", biome.floor_light)
	material.set_shader_parameter("half_size", room_size / 2.0)
	material.set_shader_parameter("seed", rng.randf_range(0, 100))
	ground.material = material
	var half := room_size / 2.0 + Vector2.ONE * 40.0
	ground.draw.connect(func() -> void: ground.draw_rect(Rect2(-half, half * 2.0), Color.WHITE))
	arena.add_child(ground)
	arena.move_child(ground, 0)


func _add_blocker(arena: Node2D, at: Vector2, radius: float) -> void:
	var shape := CircleShape2D.new()
	shape.radius = radius
	var collision := CollisionShape2D.new()
	collision.shape = shape
	var body := StaticBody2D.new()
	body.position = at
	body.add_child(collision)
	arena.add_child(body)


func _add_canopies(arena: Node2D) -> void:
	# Tree tops sit above everyone, slightly see-through, for depth.
	if biome.obstacle_kind != "tree":
		return
	var tops := Node2D.new()
	tops.z_index = 20
	tops.modulate = Color(1, 1, 1, 0.86)
	tops.draw.connect(func() -> void:
		for obstacle in _obstacles:
			_draw_canopy(tops, obstacle.at + Vector2(0, -56), obstacle.r * 2.5, obstacle.lobes))
	arena.add_child(tops)


func _draw_canopy(canvas: CanvasItem, at: Vector2, r: float, lobes: Array[Vector3]) -> void:
	var leaf := biome.canopy_color
	canvas.draw_circle(at + Vector2(14, 20), r * 1.02, Color(0, 0, 0, 0.28))
	# Outline pass, then three tones from shadow to sunlit.
	for lobe in lobes:
		canvas.draw_circle(at + Vector2(cos(lobe.x), sin(lobe.x)) * r * lobe.y, r * lobe.z + 3.0, OUTLINE)
	canvas.draw_circle(at, r * 0.75 + 3.0, OUTLINE)
	for lobe in lobes:
		canvas.draw_circle(at + Vector2(cos(lobe.x), sin(lobe.x)) * r * lobe.y, r * lobe.z, leaf.darkened(0.2))
	canvas.draw_circle(at, r * 0.75, leaf.darkened(0.2))
	for lobe in lobes:
		var dir := Vector2(cos(lobe.x), sin(lobe.x))
		if dir.dot(Vector2(-0.6, -0.8)) > -0.2:
			canvas.draw_circle(at + dir * r * lobe.y * 0.85 + Vector2(-4, -6), r * lobe.z * 0.7, leaf)
	canvas.draw_circle(at + Vector2(-r * 0.15, -r * 0.2), r * 0.45, leaf)
	for lobe in lobes:
		var dir := Vector2(cos(lobe.x), sin(lobe.x))
		if dir.dot(Vector2(-0.6, -0.8)) > 0.4:
			canvas.draw_circle(at + dir * r * lobe.y * 0.7 + Vector2(-6, -9), r * lobe.z * 0.38, leaf.lightened(0.18))
	# Tiny leaf flecks catching the moonlight.
	for lobe in lobes:
		var spot := at + Vector2(cos(lobe.x * 3.1), sin(lobe.x * 2.3)) * r * 0.6
		canvas.draw_circle(spot, 2.5, Color(leaf.lightened(0.45), 0.7))


func _add_motes(arena: Node2D) -> void:
	var motes := CPUParticles2D.new()
	motes.amount = 40
	motes.lifetime = 6.0
	motes.preprocess = 6.0
	motes.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
	motes.emission_rect_extents = room_size / 2.0
	motes.direction = Vector2.UP
	motes.spread = 180.0
	motes.gravity = Vector2.ZERO
	motes.initial_velocity_min = 4.0
	motes.initial_velocity_max = 18.0
	motes.scale_amount_min = 2.0
	motes.scale_amount_max = 3.5
	var glow := Gradient.new()
	glow.set_color(0, Color(biome.mote_color, 0.0))
	glow.add_point(0.3, Color(biome.mote_color, 0.9))
	glow.set_color(glow.get_point_count() - 1, Color(biome.mote_color, 0.0))
	motes.color_ramp = glow
	var unshaded := CanvasItemMaterial.new()
	unshaded.light_mode = CanvasItemMaterial.LIGHT_MODE_UNSHADED
	unshaded.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	motes.material = unshaded
	motes.z_index = 25
	arena.add_child(motes)


func _draw() -> void:
	var half := room_size / 2.0
	draw_rect(Rect2(-half - Vector2.ONE * 400.0, Vector2.ZERO).grow_individual(0, 0, room_size.x + 800.0, 400.0), biome.wall_color)
	draw_rect(Rect2(Vector2(-half.x - 400.0, half.y), Vector2(room_size.x + 800.0, 400.0)), biome.wall_color)
	draw_rect(Rect2(Vector2(-half.x - 400.0, -half.y), Vector2(400.0, room_size.y)), biome.wall_color)
	draw_rect(Rect2(Vector2(half.x, -half.y), Vector2(400.0, room_size.y)), biome.wall_color)
	_draw_stone_circle()
	for tuft in _tufts:
		var c := Color(biome.grass_color, 0.75)
		var at: Vector2 = tuft.at
		var s: float = tuft.s
		var lean: float = tuft.lean
		for blade in [-0.5, 0.0, 0.45]:
			var tip := at + Vector2((blade + lean) * 7.0, -9.0) * s
			draw_colored_polygon(PackedVector2Array([at + Vector2(blade * 3 - 1.5, 0), tip, at + Vector2(blade * 3 + 1.5, 0)]), c)
	for detail in _details:
		_draw_detail(detail)
	for obstacle in _obstacles:
		_draw_obstacle(obstacle)
	for piece in _border:
		_draw_border_piece(piece)


## The carved stone circle at the centre of every room: rings, spokes and
## Baybayin letters, worn and half-buried.
func _draw_stone_circle() -> void:
	var stone := biome.floor_light.lerp(Color(0.6, 0.58, 0.55), 0.35)
	var groove := biome.floor_dark.darkened(0.3)
	draw_circle(Vector2.ZERO, 196, Color(groove, 0.35))
	draw_circle(Vector2.ZERO, 188, Color(stone, 0.28))
	draw_arc(Vector2.ZERO, 188, 0.0, TAU, 96, Color(groove, 0.8), 3.0)
	draw_arc(Vector2.ZERO, 150, 0.0, TAU, 96, Color(groove, 0.7), 2.0)
	draw_arc(Vector2.ZERO, 62, 0.0, TAU, 64, Color(groove, 0.7), 2.0)
	for i in 12:
		var a := TAU * i / 12.0
		draw_line(Vector2(cos(a), sin(a)) * 66.0, Vector2(cos(a), sin(a)) * 146.0, Color(groove, 0.45), 2.0)
	# Baybayin around the band between the outer rings.
	for i in _glyph_order.size():
		var a := TAU * i / _glyph_order.size()
		draw_set_transform(Vector2(cos(a), sin(a)) * 169.0, a + PI / 2.0)
		var glyph := GLYPHS[_glyph_order[i]]
		var offset := Vector2(-_glyph_font.get_string_size(glyph, HORIZONTAL_ALIGNMENT_LEFT, -1, 24).x / 2.0, 9)
		draw_string(_glyph_font, offset + Vector2(1, 1), glyph, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color(stone, 0.35))
		draw_string(_glyph_font, offset, glyph, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color(groove, 0.9))
	draw_set_transform(Vector2.ZERO)
	# A crescent moon carved in the middle: the night of the Bakunawa.
	draw_circle(Vector2.ZERO, 34, Color(groove, 0.7))
	draw_circle(Vector2(12, -6), 30, Color(stone, 0.35))


func _draw_detail(detail: Dictionary) -> void:
	var at: Vector2 = detail.at
	var s: float = detail.s
	var rot: float = detail.rot
	var color: Color = detail.color
	match detail.kind:
		"fern":
			var frond := biome.grass_color.darkened(0.05)
			for k in 5:
				var a := rot + (k - 2) * 0.45 - PI / 2.0
				var tip := at + Vector2(cos(a), sin(a)) * 22.0 * s
				draw_line(at, tip, frond, 2.0)
				for j in 4:
					var p := at.lerp(tip, 0.25 + j * 0.2)
					var side := Vector2(-sin(a), cos(a)) * 5.0 * s * (1.0 - j * 0.2)
					draw_line(p, p + side + (tip - at).normalized() * 3.0, frond, 1.5)
					draw_line(p, p - side + (tip - at).normalized() * 3.0, frond, 1.5)
		"flower":
			for k in 5:
				var a := rot + TAU * k / 5.0
				draw_circle(at + Vector2(cos(a), sin(a)) * 3.5 * s, 2.6 * s, color)
			draw_circle(at, 1.8 * s, Color(1, 0.9, 0.5))
		"stone":
			var pts := PackedVector2Array()
			for k in 7:
				var a := rot + TAU * k / 7.0
				pts.append(at + Vector2(cos(a) * 9.0, sin(a) * 6.0) * s * (0.8 + 0.25 * sin(k * 2.1 + rot)))
			draw_colored_polygon(pts, biome.floor_light.lerp(Color(0.5, 0.5, 0.52), 0.4))
			draw_polyline(_closed(pts), Color(0, 0, 0, 0.35), 1.0)
			draw_circle(at + Vector2(-2, -2) * s, 2.2 * s, Color(1, 1, 1, 0.12))
		"leaf":
			var dir := Vector2(cos(rot), sin(rot))
			var side := Vector2(-dir.y, dir.x)
			var tone := Color(0.55, 0.38, 0.18, 0.75) if fmod(rot, 1.0) > 0.5 else Color(biome.grass_color.darkened(0.15), 0.8)
			draw_colored_polygon(PackedVector2Array([at - dir * 7 * s, at + side * 3.5 * s, at + dir * 7 * s, at - side * 3.5 * s]), tone)
		"mushroom":
			draw_rect(Rect2(at + Vector2(-1.5, -4) * s, Vector2(3, 6) * s), Color(0.9, 0.85, 0.75))
			draw_circle(at + Vector2(0, -5) * s, 5.0 * s, Color(0.75, 0.25, 0.25))
			draw_circle(at + Vector2(-2, -6) * s, 1.2 * s, Color(1, 1, 1, 0.8))
		"reed":
			for k in 4:
				var x := (k - 1.5) * 4.0 * s
				var top := at + Vector2(x + sin(rot + k) * 4.0, -26.0 * s)
				draw_line(at + Vector2(x, 0), top, biome.grass_color.lightened(0.1), 2.0)
				if k % 2 == 0:
					draw_line(top, top + Vector2(0, 7) * s, Color(0.45, 0.3, 0.2), 4.0)
		"lily":
			draw_circle(at, 9.0 * s, biome.grass_color.lightened(0.05))
			draw_colored_polygon(PackedVector2Array([at, at + Vector2(cos(rot), sin(rot)) * 10.0 * s, at + Vector2(cos(rot + 0.6), sin(rot + 0.6)) * 10.0 * s]), biome.floor_color)
			if s > 1.1:
				draw_circle(at + Vector2(2, -2), 3.0, Color(1, 0.75, 0.85))
		"crystal":
			var tip := at + Vector2(0, -16) * s
			draw_colored_polygon(PackedVector2Array([at + Vector2(-5, 0) * s, tip, at + Vector2(5, 0) * s]), Color(biome.mote_color, 0.8))
			draw_colored_polygon(PackedVector2Array([at + Vector2(3, 0) * s, at + Vector2(9, -9) * s, at + Vector2(8, 0) * s]), Color(biome.mote_color, 0.55))
			draw_line(at + Vector2(-1, -3) * s, tip + Vector2(0, 3), Color(1, 1, 1, 0.5), 1.0)


func _draw_obstacle(obstacle: Dictionary) -> void:
	var at: Vector2 = obstacle.at
	var r: float = obstacle.r
	match biome.obstacle_kind:
		"tree":
			# Roots, then a trunk with bark lines (the canopy is drawn above everyone).
			draw_circle(at + Vector2(10, 12), r * 1.3, Color(0, 0, 0, 0.35))
			var rock: Array = obstacle.rock
			for k in 5:
				var a := TAU * k / 5.0 + float(obstacle.tilt)
				var root_end := at + Vector2(cos(a), sin(a) * 0.7) * r * 1.6 * float(rock[k])
				draw_line(at, root_end, OUTLINE, 11.0)
				draw_line(at, root_end, biome.obstacle_color.darkened(0.15), 7.0)
			draw_circle(at, r + 3.0, OUTLINE)
			draw_circle(at, r, biome.obstacle_color)
			draw_circle(at + Vector2(-r * 0.25, -r * 0.25), r * 0.6, biome.obstacle_color.lightened(0.12))
			for k in 3:
				draw_arc(at, r * (0.3 + k * 0.22), 0.0, TAU, 20, Color(0, 0, 0, 0.25), 1.5)
		"rock":
			var rock: Array = obstacle.rock
			var pts := PackedVector2Array()
			for k in rock.size():
				var a := TAU * k / rock.size() + float(obstacle.tilt)
				pts.append(at + Vector2(cos(a), sin(a) * 0.85) * r * 1.25 * float(rock[k]))
			var shadow := PackedVector2Array()
			for p in pts:
				shadow.append(p + Vector2(10, 12))
			draw_colored_polygon(shadow, Color(0, 0, 0, 0.35))
			draw_colored_polygon(pts, biome.obstacle_color.darkened(0.25))
			# Lit top facet.
			var lit := PackedVector2Array()
			for p in pts:
				lit.append(at + (p - at) * 0.78 + Vector2(-r * 0.12, -r * 0.2))
			draw_colored_polygon(lit, biome.obstacle_color)
			var shine := PackedVector2Array()
			for k in 4:
				shine.append(at + (pts[k] - at) * 0.4 + Vector2(-r * 0.25, -r * 0.35))
			draw_colored_polygon(shine, biome.obstacle_color.lightened(0.18))
			draw_polyline(_closed(pts), OUTLINE, 2.5, true)
			draw_line(lit[1], lit[5], Color(0, 0, 0, 0.3), 1.5)
			draw_circle(at + Vector2(r * 0.5, -r * 0.05), r * 0.2, Color(biome.canopy_color, 0.9))
		"pool":
			var rock: Array = obstacle.rock
			var pts := PackedVector2Array()
			for k in rock.size():
				var a := TAU * k / rock.size() + float(obstacle.tilt)
				pts.append(at + Vector2(cos(a), sin(a) * 0.7) * r * 2.7 * float(rock[k]))
			var rim := PackedVector2Array()
			for p in pts:
				rim.append(at + (p - at) * 1.08)
			draw_colored_polygon(rim, biome.floor_dark.darkened(0.2))
			draw_colored_polygon(pts, Color(biome.obstacle_color, 0.95))
			var deep := PackedVector2Array()
			for p in pts:
				deep.append(at + (p - at) * 0.55 + Vector2(4, 4))
			draw_colored_polygon(deep, biome.obstacle_color.darkened(0.3))
			draw_arc(at + Vector2(-r * 0.6, -r * 0.4), r * 0.5, PI * 1.1, PI * 1.6, 10, Color(biome.canopy_color.lightened(0.3), 0.6), 2.0)
			draw_arc(at + Vector2(r * 0.4, r * 0.2), r * 0.8, PI * 1.2, PI * 1.5, 10, Color(biome.canopy_color.lightened(0.3), 0.4), 1.5)
			draw_circle(at + Vector2(r * 1.2, -r * 0.3), 7.0, biome.grass_color)


func _draw_border_piece(piece: Dictionary) -> void:
	var at: Vector2 = piece.at
	var r: float = piece.r
	var shade: float = piece.shade
	var rot: float = piece.rot
	match biome.obstacle_kind:
		"rock":
			var tone := biome.wall_color.lerp(biome.obstacle_color, 0.55 - shade)
			var pts := PackedVector2Array()
			for k in 6:
				var a := rot + TAU * k / 6.0
				pts.append(at + Vector2(cos(a), sin(a)) * r * (0.85 + 0.2 * sin(k * 1.7 + rot)))
			draw_colored_polygon(pts, tone)
			draw_polyline(_closed(pts), OUTLINE, 2.0)
			draw_line(pts[0].lerp(at, 0.3), pts[2].lerp(at, 0.3), tone.lightened(0.15), 3.0)
		"pool":
			var tone := biome.canopy_color.darkened(0.35 + shade)
			draw_circle(at, r * 0.85 + 2.0, OUTLINE)
			draw_circle(at, r * 0.85, tone)
			for k in 6:
				var a := rot + k * 0.5 - PI / 2.0 - 1.2
				var tip := at + Vector2(cos(a), sin(a)) * r * 1.2
				draw_line(at, tip, tone.lightened(0.12), 3.0)
		_:
			var tone := biome.canopy_color.darkened(0.3 + shade)
			draw_circle(at, r + 3.0, OUTLINE)
			draw_circle(at, r, tone)
			for k in 5:
				var a := rot + TAU * k / 5.0
				draw_circle(at + Vector2(cos(a), sin(a)) * r * 0.75, r * 0.42, tone.lightened(0.05))
			draw_circle(at + Vector2(-r * 0.25, -r * 0.3), r * 0.4, tone.lightened(0.12))


static func _closed(points: PackedVector2Array) -> PackedVector2Array:
	var copy := points.duplicate()
	copy.append(points[0])
	return copy

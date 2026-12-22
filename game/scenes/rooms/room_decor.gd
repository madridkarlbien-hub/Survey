# Author: Karl Bien Madrid
class_name RoomDecor
extends Node2D
## Paints a room's ground, plants and walls from a BiomeData, and places a few
## obstacles (trees and boulders block movement; pools don't). Everything is
## drawn once and comes from a seed, so the same room looks the same each time.

const CENTER_CLEAR := 280.0
const DOOR_CLEAR := 230.0
const EDGE_CLEAR := 140.0
const OBSTACLE_GAP := 200.0

var biome: BiomeData
var room_size := Vector2(2400, 1600)
var wall_thickness := 32.0
var seed_value := 0

var _blotches: Array[Dictionary] = []
var _tufts: Array[Vector2] = []
var _details: Array[Dictionary] = []
var _obstacles: Array[Dictionary] = []
var _bushes: Array[Dictionary] = []


## Build the room's look and obstacles. Call once, after setting the fields.
func build(arena: Node2D) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value
	var half := room_size / 2.0
	var area := room_size.x * room_size.y
	for i in int(area / 30000.0):
		_blotches.append({"at": _random_point(rng, half), "r": rng.randf_range(18, 70),
				"color": biome.floor_dark if rng.randf() < 0.6 else biome.floor_light})
	for i in int(area / 9000.0):
		_tufts.append(_random_point(rng, half))
	for i in int(area / 70000.0):
		_details.append({"at": _random_point(rng, half), "color": biome.detail_colors[rng.randi() % biome.detail_colors.size()]})
	var tries := 0
	var wanted := rng.randi_range(4, 8)
	while _obstacles.size() < wanted and tries < 200:
		tries += 1
		var at := Vector2(rng.randf_range(-half.x + EDGE_CLEAR, half.x - EDGE_CLEAR), rng.randf_range(-half.y + EDGE_CLEAR, half.y - EDGE_CLEAR))
		if at.length() < CENTER_CLEAR or (at.y < -half.y + DOOR_CLEAR + 120.0 and absf(at.x) < 500.0):
			continue
		if _obstacles.any(func(o: Dictionary) -> bool: return o.at.distance_to(at) < OBSTACLE_GAP):
			continue
		_obstacles.append({"at": at, "r": rng.randf_range(24, 38)})
	for obstacle in _obstacles:
		if biome.obstacle_kind != "pool":
			_add_blocker(arena, obstacle.at, obstacle.r)
	# Bushes along the walls hide the room's hard edges.
	var step := 70.0
	for side in 4:
		var length := room_size.x if side < 2 else room_size.y
		var count := int(length / step) + 2
		for k in count:
			var along := -length / 2.0 + k * step + rng.randf_range(-20, 20)
			var out := rng.randf_range(0, 30)
			var at := Vector2(along, -half.y - out) if side == 0 else Vector2(along, half.y + out) if side == 1 \
					else Vector2(-half.x - out, along) if side == 2 else Vector2(half.x + out, along)
			_bushes.append({"at": at, "r": rng.randf_range(36, 60), "shade": rng.randf_range(0.0, 0.25)})
	_add_canopies(arena)
	if not SaveData.low_effects:
		_add_motes(arena)
		var tint := CanvasModulate.new()
		tint.color = biome.ambient
		arena.add_child(tint)
	queue_redraw()


func _random_point(rng: RandomNumberGenerator, half: Vector2) -> Vector2:
	return Vector2(rng.randf_range(-half.x, half.x), rng.randf_range(-half.y, half.y))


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
	tops.modulate = Color(1, 1, 1, 0.82)
	tops.draw.connect(func() -> void:
		for obstacle in _obstacles:
			var at: Vector2 = obstacle.at + Vector2(0, -50)
			var r: float = obstacle.r * 2.4
			tops.draw_circle(at + Vector2(10, 14), r, Color(0, 0, 0, 0.25))
			tops.draw_circle(at, r, biome.canopy_color)
			tops.draw_circle(at + Vector2(-r * 0.3, -r * 0.25), r * 0.6, biome.canopy_color.lightened(0.12))
			tops.draw_circle(at + Vector2(r * 0.35, -r * 0.1), r * 0.45, biome.canopy_color.lightened(0.2)))
	arena.add_child(tops)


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
	draw_rect(Rect2(-half - Vector2.ONE * 200.0, room_size + Vector2.ONE * 400.0), biome.wall_color)
	draw_rect(Rect2(-half, room_size), biome.floor_color)
	for blotch in _blotches:
		draw_circle(blotch.at, blotch.r, Color(blotch.color, 0.16))
		draw_circle(blotch.at + Vector2(blotch.r * 0.4, blotch.r * 0.2), blotch.r * 0.6, Color(blotch.color, 0.12))
	for tuft in _tufts:
		var c := Color(biome.grass_color, 0.7)
		draw_line(tuft, tuft + Vector2(-3, -7), c, 1.5)
		draw_line(tuft, tuft + Vector2(0, -9), c, 1.5)
		draw_line(tuft, tuft + Vector2(3, -6), c, 1.5)
	for detail in _details:
		draw_circle(detail.at, 3.0, detail.color)
		draw_circle(detail.at + Vector2(4, 2), 2.0, Color(detail.color, 0.7))
	for obstacle in _obstacles:
		var at: Vector2 = obstacle.at
		var r: float = obstacle.r
		match biome.obstacle_kind:
			"tree":
				draw_circle(at + Vector2(6, 8), r * 1.1, Color(0, 0, 0, 0.35))
				draw_circle(at, r, biome.obstacle_color)
				draw_circle(at + Vector2(-r * 0.3, -r * 0.3), r * 0.45, biome.obstacle_color.lightened(0.15))
			"rock":
				draw_circle(at + Vector2(8, 10), r * 1.15, Color(0, 0, 0, 0.35))
				draw_circle(at, r * 1.1, biome.obstacle_color)
				draw_circle(at + Vector2(-r * 0.35, -r * 0.35), r * 0.55, biome.obstacle_color.lightened(0.2))
				draw_circle(at + Vector2(r * 0.5, -r * 0.1), r * 0.18, biome.canopy_color)
			"pool":
				draw_circle(at, r * 2.6, Color(biome.obstacle_color, 0.85))
				draw_arc(at, r * 2.6, 0.0, TAU, 32, biome.canopy_color, 3.0)
				draw_circle(at + Vector2(-r * 0.8, -r * 0.6), r * 0.4, Color(biome.canopy_color, 0.5))
	for bush in _bushes:
		var shade: Color = biome.canopy_color.darkened(0.35 + bush.shade)
		draw_circle(bush.at, bush.r, shade)
		draw_circle(bush.at + Vector2(-bush.r * 0.25, -bush.r * 0.25), bush.r * 0.55, shade.lerp(biome.canopy_color, 0.5))

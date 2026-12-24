# Author: Karl Bien Madrid
class_name Arena3D
extends Node3D
## The painted arena of a 3D room: night sky, fog and moonlight tinted per act,
## a big forest clearing with one of several layouts picked by the room seed
## (stone circle, old ruins, a stream with a bamboo bridge, a balete grove, a
## mangrove bog, moonlit rocks), a dirt trail from the start to the doors,
## a carved stone circle with Baybayin glyphs, braziers, forest all around,
## and points of interest (jars, a shrine, a chest; see Poi3D).
## Forest and scatter are MultiMeshes and props are merged into a few meshes,
## so the bigger rooms stay cheap to draw in the browser. Also keeps actors
## inside the arena and out of obstacles, steers foes around them, and opens
## a see-through hole in anything standing between the camera and the hero.

const GLYPHS := "ᜀᜁᜂᜃᜄᜅᜆᜇᜈᜉᜊᜋᜌᜎᜏᜐᜑ"
const TOON := preload("res://prototype3d/toon.gdshader")
const LAYOUTS := [
	["clearing", "ruins", "stream", "grove"],
	["bog", "stream", "ruins", "grove", "bog"],
	["cliffs", "ruins", "clearing", "stream", "cliffs"],
]
const LAYOUT_NAMES := {"clearing": "Stone Circle", "ruins": "Old Ruins", "stream": "Bamboo Crossing",
	"grove": "Balete Grove", "bog": "Mangrove Bog", "cliffs": "Moonlit Rocks"}
const WATER := [Color(0.13, 0.3, 0.38), Color(0.14, 0.24, 0.17), Color(0.2, 0.2, 0.4)]
const STREAM_HALF := 1.3
const COMBAT := ["fight", "survive", "elite"]

## Tests and the screenshot tool can force a layout (empty = by seed).
static var force_layout := ""

var ARENA_RADIUS := 17.0
var obstacles: Array = [] # [Vector3 center, float radius]
var walls: Array = [] # [Vector3 a, Vector3 b, float half width, float detour (+1/-1 along a->b, 0 = free)]
var pools: Array = [] # [Vector3 center, float radius] (water, also in obstacles)
var layout := "clearing"
var room_kind := "menu"
var palette: Dictionary
var camera: Camera3D
var hero: Node3D
var room_seed := 7
var pillars := 0
var points: Poi3D
var circle_center := Vector3.ZERO
var circle_radius := 6.5
var start := Vector3(0, 0, 3)
var stream := {}
var path := {}
var gaps: Array[float] = [] # x of each stream crossing
var stream_line := PackedVector2Array()
var path_line := PackedVector2Array()
var _act := 0
var _reserved: Array = [] # [center, radius] kept free of props
var _see: Array[ShaderMaterial] = []
var _fade: Array = [] # [center, material, outline, fade] tall canopies thin out near the hero
var _parts := {} # material key -> SurfaceTool
var _mats := {}
var _canopy_spots: Array[Vector4] = [] # x, z, radius: dappled shade on the ground
var _marks: Array[Vector4] = [] # x, z, radius: mossy, petal-strewn ground around landmarks

static var _see_shader: Shader
static var _see_leaf_shader: Shader
static var _see_outline: Shader


## Room size per kind: combat rooms are big, the store and spring are cosy.
static func radius_for(kind: String, rng: RandomNumberGenerator) -> float:
	match kind:
		"boss":
			return 24.0
		"store", "spring":
			return 15.0
		"fight", "survive", "elite":
			return rng.randf_range(29.0, 34.0)
	return 17.0


func build(act_data: Dictionary, new_seed: int, radius: float, new_pillars: int, kind := "menu") -> void:
	palette = Palette3D.for_act(Run3D.act, act_data)
	room_seed = new_seed
	ARENA_RADIUS = radius
	pillars = new_pillars
	room_kind = kind
	_act = clampi(Run3D.act, 0, LAYOUTS.size() - 1)
	var rng := RandomNumberGenerator.new()
	rng.seed = room_seed
	if force_layout != "":
		layout = force_layout
	elif kind in COMBAT:
		var options: Array = LAYOUTS[_act]
		layout = options[rng.randi() % options.size()]
	else:
		layout = "clearing"
	_build_environment()
	_plan(rng)
	match layout:
		"ruins":
			_layout_ruins(rng)
		"stream":
			_layout_stream(rng)
		"grove":
			_layout_grove(rng)
		"bog":
			_layout_bog(rng)
		"cliffs":
			_layout_cliffs(rng)
		_:
			_layout_clearing(rng)
	_common_props(rng)
	_build_ground()
	_build_forest(rng)
	_scatter(rng)
	_fireflies()
	_flush_parts()
	if kind in COMBAT:
		points = Poi3D.new()
		add_child(points)
		points.build(self, rng)
	_build_blockers()


func layout_name() -> String:
	return LAYOUT_NAMES.get(layout, "")


## How much bigger than the old 17 m room this one is, by area.
func area_scale() -> float:
	return pow(ARENA_RADIUS / 17.0, 2.0)


func hero_start() -> Vector3:
	return start


## The camera follows the hero, but stops short of the edge so it never shows
## the empty world past the forest.
func clamp_focus(at: Vector3) -> Vector3:
	at.y = 0.0
	var limit := maxf(0.0, ARENA_RADIUS - 7.0)
	var flat := Vector2(at.x, at.z)
	if flat.length() > limit:
		flat = flat.normalized() * limit
	return Vector3(flat.x, 0, flat.y)


func _process(delta: float) -> void:
	if camera and hero and is_instance_valid(hero):
		var hp := hero.global_position
		var cp := camera.global_position
		for mat in _see:
			mat.set_shader_parameter("hero_pos", hp)
			mat.set_shader_parameter("cam_pos", cp)
		for f in _fade:
			var near: bool = Vector2(hp.x - f[0].x, hp.z - f[0].z).length() < 11.0
			var fade: float = move_toward(f[3], 0.78 if near else 0.0, delta * 2.5)
			if fade != f[3]:
				f[3] = fade
				(f[1] as ShaderMaterial).set_shader_parameter("dissolve", fade)
				(f[1] as ShaderMaterial).next_pass = null if fade > 0.05 else f[2]
	var t := Time.get_ticks_msec() * 0.009
	for light: OmniLight3D in get_tree().get_nodes_in_group("flicker"):
		var f: float = light.get_meta("flicker") + t
		light.light_energy = light.get_meta("base", 1.5) + sin(f) * 0.15 + sin(f * 2.7) * 0.1


func leaf(c: Color) -> Color:
	var m: Color = palette.get("leaf", Color(1, 1, 1))
	return Color(c.r * m.r, c.g * m.g, c.b * m.b, c.a)


# --- Planning: trail, stream, carved circle, free spots ------------------------

func _plan(rng: RandomNumberGenerator) -> void:
	var r := ARENA_RADIUS
	var combat := room_kind in COMBAT
	start = Vector3(0, 0, r * 0.42) if combat else Vector3(0, 0, 3)
	_reserved.append([start, 4.5])
	if combat:
		var freq := rng.randf_range(0.08, 0.14)
		var phase := rng.randf() * TAU
		path = {"amp": rng.randf_range(1.5, 3.5), "freq": freq, "phase": phase,
			"shift": sin(start.z * freq + phase), "z0": -r + 2.0, "z1": start.z + 3.0}
		var z := path["z1"] as float
		while z >= path["z0"]:
			path_line.append(Vector2(path_x(z), z))
			z -= 1.5
	if layout in ["clearing", "ruins"] or not combat:
		circle_center = Vector3.ZERO
		circle_radius = 6.5 if r > 16.0 else 5.5
	else:
		circle_radius = 4.5
		circle_center = Vector3.ZERO
		for i in 40:
			var a := rng.randf() * TAU
			var spot := Vector3(cos(a), 0, sin(a)) * rng.randf_range(r * 0.3, r * 0.62)
			if path_dist(spot) > 7.5 and spot.distance_to(start) > 10.0 and spot.z > -r + 12.0:
				circle_center = spot
				break
	_reserved.append([circle_center, circle_radius + 1.2])


func path_x(z: float) -> float:
	if path.is_empty():
		return 0.0
	return path["amp"] * (sin(z * path["freq"] + path["phase"]) - path["shift"])


## Distance from the dirt trail (a big number off its ends or with no trail).
func path_dist(p: Vector3) -> float:
	if path.is_empty() or p.z < path["z0"] - 1.0 or p.z > path["z1"] + 1.0:
		return 999.0
	return absf(p.x - path_x(p.z))


func stream_z(x: float) -> float:
	return stream["off"] + stream["tilt"] * x + stream["amp"] * sin(x * stream["freq"] + stream["phase"])


func stream_dist(p: Vector3) -> float:
	if stream.is_empty():
		return 999.0
	var slope: float = stream["tilt"] + stream["amp"] * stream["freq"] * cos(p.x * stream["freq"] + stream["phase"])
	return absf(p.z - stream_z(p.x)) / sqrt(1.0 + slope * slope)


static func closest_on(p: Vector3, a: Vector3, b: Vector3) -> Vector3:
	var ab := b - a
	ab.y = 0.0
	var t := clampf((p - a).dot(ab) / maxf(ab.length_squared(), 0.0001), 0.0, 1.0)
	return Vector3(a.x + ab.x * t, 0, a.z + ab.z * t)


## True if a prop of radius r fits here, leaving room to walk around it.
func is_free(p: Vector3, r: float) -> bool:
	var big := ARENA_RADIUS
	if Vector2(p.x, p.z).length() > big - r - 1.0:
		return false
	if room_kind in COMBAT and p.z < -big + 8.5 and absf(p.x) < 12.5:
		return false # the doors appear here
	if path_dist(p) < r + 2.2:
		return false
	for o in obstacles:
		if Vector2(p.x - o[0].x, p.z - o[0].z).length() < o[1] + r + 1.3:
			return false
	for w in walls:
		var q := closest_on(p, w[0], w[1])
		if Vector2(p.x - q.x, p.z - q.z).length() < w[2] + r + 1.3:
			return false
	for z in _reserved:
		if Vector2(p.x - z[0].x, p.z - z[0].z).length() < z[1] + r:
			return false
	if stream_dist(p) < STREAM_HALF + r + 0.9:
		return false
	return true


## True if an actor of radius r can stand here (inside, dry, not in a prop).
func walkable(p: Vector3, r: float) -> bool:
	if Vector2(p.x, p.z).length() > ARENA_RADIUS - r:
		return false
	if stream_dist(p) < STREAM_HALF + r:
		return false
	for o in obstacles:
		if Vector2(p.x - o[0].x, p.z - o[0].z).length() < o[1] + r:
			return false
	for w in walls:
		var q := closest_on(p, w[0], w[1])
		if Vector2(p.x - q.x, p.z - q.z).length() < w[2] + r:
			return false
	return true


func free_spot(rng: RandomNumberGenerator, min_r: float, max_r: float, r: float, tries := 30) -> Vector3:
	for i in tries:
		var a := rng.randf() * TAU
		var d := sqrt(rng.randf_range(min_r * min_r, max_r * max_r))
		var spot := Vector3(cos(a) * d, 0, sin(a) * d)
		if is_free(spot, r):
			return spot
	return Vector3.INF


# --- Layouts -------------------------------------------------------------------

func _layout_clearing(rng: RandomNumberGenerator) -> void:
	_carved_circle(4)
	if room_kind in COMBAT:
		# A ring of standing stones (with gaps) around the carved circle.
		var count := 12
		var ring := ARENA_RADIUS * 0.46
		for i in count:
			if rng.randf() < 0.3:
				continue
			var a := TAU * i / count + rng.randf_range(-0.08, 0.08)
			var spot := Vector3(cos(a), 0, sin(a)) * (ring + rng.randf_range(-0.8, 0.8))
			if is_free(spot, 0.6):
				_menhir(spot, rng)


func _layout_ruins(rng: RandomNumberGenerator) -> void:
	_carved_circle(4)
	# A broken courtyard wall around the circle, with gaps to walk through.
	var h := 10.0
	for side in 4:
		var gap_list: Array[float] = [rng.randf_range(-2.0, 2.0)]
		if side < 2:
			var z := -h if side == 0 else h
			gap_list = [path_x(z)]
		if rng.randf() < 0.7:
			gap_list.append(rng.randf_range(-h + 2.0, h - 2.0))
		gap_list.sort()
		# Walls stop short of the corners, so no foe gets caught in one.
		var cuts: Array[float] = [-h + 2.2]
		for g in gap_list:
			cuts.append(g - 1.8)
			cuts.append(g + 1.8)
		cuts.append(h - 2.2)
		for k in range(0, cuts.size(), 2):
			var u0: float = cuts[k]
			var u1: float = cuts[k + 1]
			if u1 - u0 < 1.4:
				continue
			var a: Vector3
			var b: Vector3
			match side:
				0:
					a = Vector3(u0, 0, -h)
					b = Vector3(u1, 0, -h)
				1:
					a = Vector3(u0, 0, h)
					b = Vector3(u1, 0, h)
				2:
					a = Vector3(-h, 0, u0)
					b = Vector3(-h, 0, u1)
				_:
					a = Vector3(h, 0, u0)
					b = Vector3(h, 0, u1)
			_wall(a, b, rng)
	# Corner towers, half fallen.
	for cx in [-1.0, 1.0]:
		for cz in [-1.0, 1.0]:
			if rng.randf() < 0.6:
				_pillar(Vector3(cx * h, 0, cz * h), rng, true)
	# Scattered broken walls further out.
	for i in rng.randi_range(5, 8):
		var spot := free_spot(rng, ARENA_RADIUS * 0.5, ARENA_RADIUS * 0.88, 2.6)
		if spot == Vector3.INF:
			continue
		var dir := Vector3.RIGHT.rotated(Vector3.UP, rng.randf() * TAU)
		var half := rng.randf_range(1.5, 2.8)
		_wall(spot - dir * half, spot + dir * half, rng)
	_rubble(rng, 26)


func _layout_stream(rng: RandomNumberGenerator) -> void:
	var r := ARENA_RADIUS
	stream = {"off": rng.randf_range(-r * 0.3, -r * 0.08), "tilt": rng.randf_range(-0.22, 0.22),
		"amp": rng.randf_range(1.5, 3.2), "freq": rng.randf_range(0.1, 0.17), "phase": rng.randf() * TAU}
	# Where the trail meets the water: the bamboo bridge.
	var xb := 0.0
	for i in 8:
		xb = path_x(stream_z(xb))
	gaps = [xb]
	for i in 30:
		if gaps.size() >= 3:
			break
		var xg := rng.randf_range(-r * 0.8, r * 0.8)
		var ok := true
		for g in gaps:
			if absf(xg - g) < 9.0:
				ok = false
		if ok and Vector2(xg, stream_z(xg)).length() < r - 3.0:
			gaps.append(xg)
	var step := 1.6
	var x := -r - 2.0
	while x < r + 2.0:
		var a := Vector3(x, 0, stream_z(x))
		var b := Vector3(x + step, 0, stream_z(x + step))
		stream_line.append(Vector2(a.x, a.z))
		var mid := x + step / 2.0
		var nearest: float = gaps[0]
		for g in gaps:
			if absf(g - mid) < absf(nearest - mid):
				nearest = g
		var inside := Vector2(a.x, a.z).length() < r + 1.5 or Vector2(b.x, b.z).length() < r + 1.5
		if absf(nearest - mid) > 2.2 and inside:
			walls.append([a, b, STREAM_HALF, signf(nearest - mid)])
		x += step
	_bridge(xb)
	for g in gaps.slice(1):
		_ford(g, rng)
	_carved_circle(2)
	# Bamboo clumps along both banks.
	var clumps := 0
	for i in 40:
		if clumps >= 9:
			break
		var bx := rng.randf_range(-r, r)
		var side := -1.0 if rng.randf() < 0.5 else 1.0
		var spot := Vector3(bx, 0, stream_z(bx) + side * rng.randf_range(3.2, 5.0))
		if is_free(spot, 0.8):
			_bamboo(spot, rng)
			clumps += 1


func _layout_grove(rng: RandomNumberGenerator) -> void:
	_carved_circle(2)
	var count := 0
	for i in 30:
		if count >= 4:
			break
		var spot := free_spot(rng, ARENA_RADIUS * 0.2, ARENA_RADIUS * 0.8, 3.6)
		if spot == Vector3.INF:
			continue
		_balete(spot, rng, count)
		count += 1
	_rubble(rng, 8)


func _layout_bog(rng: RandomNumberGenerator) -> void:
	_carved_circle(2)
	for i in rng.randi_range(7, 10):
		var size := rng.randf_range(1.8, 3.4)
		var spot := free_spot(rng, ARENA_RADIUS * 0.15, ARENA_RADIUS * 0.88, size + 0.6)
		if spot == Vector3.INF:
			continue
		pools.append([spot, size])
		obstacles.append([spot, size])
		# Mangroves stand at the water's edge on their arched roots.
		for k in rng.randi_range(1, 2):
			var a := rng.randf() * TAU
			var at := spot + Vector3(cos(a), 0, sin(a)) * (size + 0.4)
			if Vector2(at.x, at.z).length() < ARENA_RADIUS - 2.0 and path_dist(at) > 2.5 and at.distance_to(start) > 5.0:
				_mangrove(at, rng)
	for i in 8:
		var spot := free_spot(rng, ARENA_RADIUS * 0.2, ARENA_RADIUS * 0.9, 1.0)
		if spot != Vector3.INF:
			_mangrove(spot, rng)


func _layout_cliffs(rng: RandomNumberGenerator) -> void:
	_carved_circle(2)
	# Ridges of broken rock with gaps, and tall spires.
	for i in 2:
		var spot := free_spot(rng, ARENA_RADIUS * 0.35, ARENA_RADIUS * 0.8, 4.5)
		if spot == Vector3.INF:
			continue
		var dir := Vector3.RIGHT.rotated(Vector3.UP, rng.randf() * TAU)
		var half := rng.randf_range(3.0, 4.5)
		var a := spot - dir * half
		var b := spot + dir * half
		walls.append([a, b, 1.0, 0.0])
		var n := int(half * 2.0 / 1.3) + 1
		for k in n:
			var at := a.lerp(b, float(k) / maxf(n - 1, 1)) + Vector3(rng.randf_range(-0.3, 0.3), 0, rng.randf_range(-0.3, 0.3))
			_spire_mesh(at, rng.randf_range(1.0, 1.4), rng.randf_range(2.0, 4.5), rng)
	for i in rng.randi_range(6, 9):
		var size := rng.randf_range(1.1, 2.0)
		var spot := free_spot(rng, ARENA_RADIUS * 0.2, ARENA_RADIUS * 0.9, size)
		if spot == Vector3.INF:
			continue
		_spire_mesh(spot, size, rng.randf_range(4.0, 8.5), rng)
		obstacles.append([spot, size * 0.85])
	_rubble(rng, 14)


## Pillars, palms, banana plants and big rocks that every layout shares.
func _common_props(rng: RandomNumberGenerator) -> void:
	var r := ARENA_RADIUS
	for i in pillars + (1 if r > 25.0 else 0):
		var spot := free_spot(rng, r * 0.2, r * 0.8, 0.75)
		if spot != Vector3.INF:
			_pillar(spot, rng, rng.randf() < 0.3)
	var palms: int = {"clearing": 7, "ruins": 4, "stream": 3, "grove": 4, "bog": 0, "cliffs": 1}[layout]
	if r < 20.0:
		palms = 4
	for i in palms:
		var spot := free_spot(rng, r * 0.3, r * 0.92, 0.45)
		if spot == Vector3.INF:
			continue
		obstacles.append([spot, 0.45])
		if rng.randf() < 0.6:
			_palm_items.append([spot, rng.randf_range(4.5, 6.5), rng.randf() * TAU])
		else:
			_banana_items.append([spot, rng.randf() * TAU])
	for i in int(3 + area_scale() * 2.0):
		var size := rng.randf_range(0.75, 1.1)
		var spot := free_spot(rng, r * 0.25, r * 0.95, size)
		if spot != Vector3.INF:
			_rock_items.append([spot, size, true])
			obstacles.append([spot, size * 0.8])


# --- Props ---------------------------------------------------------------------

func _carved_circle(braziers: int) -> void:
	var count := int(circle_radius * 3.7)
	for i in count:
		var angle := TAU * i / count
		var glyph := Label3D.new()
		glyph.text = GLYPHS[i % GLYPHS.length()]
		glyph.font = preload("res://fonts/NotoSansTagalog-Regular.ttf")
		glyph.font_size = 96
		glyph.pixel_size = 0.006
		glyph.modulate = Color(1.0, 0.8, 0.45, 0.75)
		glyph.outline_size = 0
		glyph.shaded = false
		glyph.position = circle_center + Vector3(cos(angle), 0.02, sin(angle)) * circle_radius * 0.86
		glyph.rotation = Vector3(-PI / 2.0, -angle - PI / 2.0, 0)
		add_child(glyph)
	for i in braziers:
		var angle := TAU * i / braziers + PI / 4.0
		_brazier(circle_center + Vector3(cos(angle), 0, sin(angle)) * (circle_radius + 0.9))


func _brazier(at: Vector3) -> void:
	_marks.append(Vector4(at.x, at.z, 2.2, 0.0))
	var post := CylinderMesh.new()
	post.top_radius = 0.28
	post.bottom_radius = 0.38
	post.height = 1.1
	post.radial_segments = 8
	_part("iron", post, Transform3D(Basis(), at + Vector3(0, 0.55, 0)))
	var bowl := CylinderMesh.new()
	bowl.top_radius = 0.5
	bowl.bottom_radius = 0.3
	bowl.height = 0.3
	bowl.radial_segments = 8
	_part("gold", bowl, Transform3D(Basis(), at + Vector3(0, 1.2, 0)))
	var fire := CPUParticles3D.new()
	fire.position = at + Vector3(0, 1.35, 0)
	fire.amount = 20
	fire.lifetime = 0.7
	fire.direction = Vector3.UP
	fire.spread = 12.0
	fire.initial_velocity_min = 1.0
	fire.initial_velocity_max = 2.0
	fire.gravity = Vector3(0, 1.0, 0)
	fire.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	fire.emission_sphere_radius = 0.2
	fire.scale_amount_min = 0.6
	fire.scale_amount_max = 1.2
	var flame := SphereMesh.new()
	flame.radius = 0.12
	flame.height = 0.3
	flame.radial_segments = 6
	flame.rings = 3
	var flame_mat := StandardMaterial3D.new()
	flame_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	flame_mat.vertex_color_use_as_albedo = true
	flame_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	flame_mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	flame.material = flame_mat
	fire.mesh = flame
	var ramp := Gradient.new()
	ramp.set_color(0, Color(1.0, 0.85, 0.4, 1.0))
	ramp.set_color(1, Color(1.0, 0.25, 0.05, 0.0))
	fire.color_ramp = ramp
	add_child(fire)
	var light := OmniLight3D.new()
	light.light_color = Color(1.0, 0.6, 0.3)
	light.light_energy = 1.6
	light.omni_range = 8.0
	light.position = at + Vector3(0, 1.8, 0)
	light.set_meta("flicker", randf() * 10.0)
	light.add_to_group("flicker")
	add_child(light)
	obstacles.append([at, 0.5])


func _menhir(at: Vector3, rng: RandomNumberGenerator) -> void:
	var height := rng.randf_range(2.0, 3.6)
	var stone := CylinderMesh.new()
	stone.top_radius = rng.randf_range(0.25, 0.4)
	stone.bottom_radius = rng.randf_range(0.55, 0.7)
	stone.height = height
	stone.radial_segments = 5
	stone.rings = 1
	var basis := Basis(Vector3.UP, rng.randf() * TAU) * Basis(Vector3.RIGHT, rng.randf_range(-0.08, 0.08))
	_part("stone", stone, Transform3D(basis, at + Vector3(0, height / 2.0 - 0.1, 0)))
	if rng.randf() < 0.5:
		_glyph(at + Vector3(0, height * 0.55, 0.5), rng)
	obstacles.append([at, 0.65])


func _pillar(at: Vector3, rng: RandomNumberGenerator, broken := false) -> void:
	_marks.append(Vector4(at.x, at.z, 1.9, 0.0))
	var height := rng.randf_range(0.9, 1.6) if broken else rng.randf_range(2.0, 3.2)
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.55
	cyl.bottom_radius = 0.7
	cyl.height = height
	cyl.radial_segments = 8
	cyl.rings = 1
	_part("stone", cyl, Transform3D(Basis(Vector3.FORWARD, rng.randf_range(-0.06, 0.06)), at + Vector3(0, height / 2.0, 0)))
	var band := CylinderMesh.new()
	band.top_radius = 0.66
	band.bottom_radius = 0.66
	band.height = 0.18
	band.radial_segments = 8
	band.rings = 1
	_part("gold", band, Transform3D(Basis(), at + Vector3(0, height * 0.7, 0)))
	if broken:
		# The fallen top lies beside it.
		var drum := CylinderMesh.new()
		drum.top_radius = 0.55
		drum.bottom_radius = 0.6
		drum.height = 1.2
		drum.radial_segments = 8
		drum.rings = 1
		var dir := rng.randf() * TAU
		var basis := Basis(Vector3.UP, dir) * Basis(Vector3.FORWARD, PI / 2.0)
		_part("stone", drum, Transform3D(basis, at + Vector3(sin(dir), 0, cos(dir)) * 1.5 + Vector3.UP * 0.5))
	else:
		_glyph(at + Vector3(0, height * 0.45, 0), rng)
	obstacles.append([at, 0.75])


func _glyph(at: Vector3, rng: RandomNumberGenerator) -> void:
	var glyph := Label3D.new()
	glyph.text = GLYPHS[rng.randi() % GLYPHS.length()]
	glyph.font = preload("res://fonts/NotoSansTagalog-Regular.ttf")
	glyph.font_size = 96
	glyph.pixel_size = 0.005
	glyph.modulate = Color(1.0, 0.75, 0.4, 0.9)
	glyph.shaded = false
	glyph.billboard = BaseMaterial3D.BILLBOARD_FIXED_Y
	glyph.position = at
	add_child(glyph)


## A broken stone wall from a to b: blocks of uneven height, moss on top.
func _wall(a: Vector3, b: Vector3, rng: RandomNumberGenerator) -> void:
	var dir := b - a
	dir.y = 0.0
	var length := dir.length()
	dir = dir.normalized()
	var yaw := atan2(-dir.z, dir.x)
	var count := maxi(1, int(ceil(length / 1.1)))
	var seg := length / count
	var tall := rng.randf_range(1.4, 2.6)
	for k in count:
		var h := tall * rng.randf_range(0.45, 1.0)
		if k == 0 or k == count - 1:
			h *= rng.randf_range(0.5, 0.85)
		var box := BoxMesh.new()
		box.size = Vector3(seg * 1.02, h, 0.85)
		var basis := Basis(Vector3.UP, yaw + rng.randf_range(-0.04, 0.04))
		var center := a + dir * (k + 0.5) * seg
		_part("stone", box, Transform3D(basis, center + Vector3(0, h / 2.0, 0)))
		if rng.randf() < 0.45:
			var cap := BoxMesh.new()
			cap.size = Vector3(seg * 0.9, 0.12, 0.92)
			_part("moss", cap, Transform3D(basis, center + Vector3(0, h + 0.04, 0)))
	if rng.randf() < 0.4:
		_glyph(a.lerp(b, 0.5) + Vector3(0, tall * 0.4, 0) + Vector3(-dir.z, 0, dir.x) * 0.5, rng)
	walls.append([a, b, 0.5, 0.0])
	# Fallen blocks at its foot.
	for i in rng.randi_range(1, 3):
		var block := BoxMesh.new()
		block.size = Vector3(rng.randf_range(0.4, 0.8), rng.randf_range(0.3, 0.5), rng.randf_range(0.4, 0.7))
		var side := Vector3(-dir.z, 0, dir.x) * rng.randf_range(0.8, 1.4) * (1.0 if rng.randf() < 0.5 else -1.0)
		var at := a.lerp(b, rng.randf()) + side
		_part("stone", block, Transform3D(Basis(Vector3.UP, rng.randf() * TAU) * Basis(Vector3.RIGHT, rng.randf_range(-0.2, 0.2)), at + Vector3(0, 0.15, 0)))


## Small stone rubble (no collision).
func _rubble(rng: RandomNumberGenerator, count: int) -> void:
	for i in count:
		var a := rng.randf() * TAU
		var at := Vector3(cos(a), 0, sin(a)) * sqrt(rng.randf()) * ARENA_RADIUS * 0.95
		if not walkable(at, 0.3):
			continue
		var block := BoxMesh.new()
		var s := rng.randf_range(0.2, 0.45)
		block.size = Vector3(s * 1.4, s, s)
		_part("stone", block, Transform3D(Basis(Vector3.UP, rng.randf() * TAU) * Basis(Vector3.RIGHT, rng.randf_range(-0.3, 0.3)), at + Vector3(0, s * 0.35, 0)))


func _bridge(xb: float) -> void:
	var zb := stream_z(xb)
	var slope: float = stream["tilt"] + stream["amp"] * stream["freq"] * cos(xb * stream["freq"] + stream["phase"])
	var along := Vector3(1, 0, slope).normalized() # the stream's direction
	var across := Vector3(-along.z, 0, along.x) # the bridge's direction
	var center := Vector3(xb, 0, zb)
	var span := STREAM_HALF * 2.0 + 2.2
	var yaw := atan2(-across.z, across.x)
	var pole := CylinderMesh.new()
	pole.top_radius = 0.09
	pole.bottom_radius = 0.09
	pole.height = span
	pole.radial_segments = 6
	pole.rings = 1
	var lay := Basis(Vector3.UP, yaw) * Basis(Vector3.FORWARD, PI / 2.0)
	for k in 11:
		var off := along * (k - 5) * 0.2
		_part("bamboo", pole, Transform3D(lay, center + off + Vector3(0, 0.12, 0)))
	var post := CylinderMesh.new()
	post.top_radius = 0.07
	post.bottom_radius = 0.08
	post.height = 1.1
	post.radial_segments = 6
	post.rings = 1
	for side in [-1.0, 1.0]:
		_part("bamboo", pole, Transform3D(lay, center + along * side * 1.15 + Vector3(0, 0.95, 0)))
		for end in [-1.0, 0.0, 1.0]:
			_part("bamboo", post, Transform3D(Basis(), center + along * side * 1.15 + across * end * span * 0.45 + Vector3(0, 0.5, 0)))
	var tie := CylinderMesh.new()
	tie.top_radius = 0.12
	tie.bottom_radius = 0.12
	tie.height = 2.6
	tie.radial_segments = 6
	tie.rings = 1
	for end in [-1.0, 1.0]:
		_part("wood", tie, Transform3D(Basis(Vector3.UP, atan2(-along.z, along.x)) * Basis(Vector3.FORWARD, PI / 2.0), center + across * end * span * 0.42 + Vector3(0, 0.1, 0)))


func _ford(xg: float, rng: RandomNumberGenerator) -> void:
	var zg := stream_z(xg)
	for k in 5:
		var stone := CylinderMesh.new()
		stone.top_radius = rng.randf_range(0.4, 0.55)
		stone.bottom_radius = stone.top_radius + 0.1
		stone.height = 0.22
		stone.radial_segments = 7
		stone.rings = 1
		var at := Vector3(xg + rng.randf_range(-0.5, 0.5), 0.05, zg + (k - 2) * 1.0)
		_part("stone", stone, Transform3D(Basis(Vector3.UP, rng.randf() * TAU), at))


func _bamboo(at: Vector3, rng: RandomNumberGenerator) -> void:
	var frond := Look3D.frond_mesh(1.4, 0.16, 0.2, 0.6, false)
	for k in rng.randi_range(6, 10):
		var h := rng.randf_range(4.0, 7.5)
		var stalk := CylinderMesh.new()
		stalk.top_radius = 0.07
		stalk.bottom_radius = 0.1
		stalk.height = h
		stalk.radial_segments = 6
		stalk.rings = 3
		var off := Vector3(rng.randf_range(-0.6, 0.6), 0, rng.randf_range(-0.6, 0.6))
		var lean := Basis(Vector3(off.z, 0, -off.x).normalized() if off.length() > 0.05 else Vector3.RIGHT, off.length() * 0.18)
		_part("bamboo", stalk, Transform3D(lean, at + off + lean * Vector3(0, h / 2.0, 0)))
		var top := at + off + lean * Vector3(0, h, 0)
		for f in 3:
			_part("bamboo_leaf", frond, Transform3D(Basis(Vector3.UP, rng.randf() * TAU) * Basis(Vector3.FORWARD, rng.randf_range(-0.6, -0.1)), top - Vector3(0, f * 0.7, 0)))
	obstacles.append([at, 0.8])


## The balete: a huge strangler fig, twisted trunks, hanging aerial roots.
func _balete(at: Vector3, rng: RandomNumberGenerator, index: int) -> void:
	var height := rng.randf_range(6.5, 8.0)
	for k in 7:
		var a := TAU * k / 7.0 + rng.randf_range(-0.2, 0.2)
		var strand := CylinderMesh.new()
		strand.top_radius = rng.randf_range(0.25, 0.4)
		strand.bottom_radius = rng.randf_range(0.4, 0.6)
		strand.height = height
		strand.radial_segments = 6
		strand.rings = 2
		var off := Vector3(cos(a), 0, sin(a)) * 0.85
		var tilt := Basis(Vector3(-sin(a), 0, cos(a)), rng.randf_range(-0.12, 0.12)) * Basis(Vector3.UP, rng.randf())
		_part("bark", strand, Transform3D(tilt, at + off + Vector3(0, height / 2.0, 0)))
	var core := CylinderMesh.new()
	core.top_radius = 0.8
	core.bottom_radius = 1.1
	core.height = height
	core.radial_segments = 8
	_part("bark", core, Transform3D(Basis(), at + Vector3(0, height / 2.0, 0)))
	# Buttress roots flare out at the foot.
	for k in 6:
		var a := TAU * k / 6.0 + rng.randf()
		var root := CylinderMesh.new()
		root.top_radius = 0.1
		root.bottom_radius = 0.35
		root.height = 2.4
		root.radial_segments = 5
		root.rings = 1
		var out := Vector3(cos(a), 0, sin(a))
		var basis := Basis(Vector3(-out.z, 0, out.x), -1.1)
		_part("bark", root, Transform3D(basis, at + out * 1.5 + Vector3(0, 0.45, 0)))
	var key := "canopy%d" % index
	_canopy_spots.append(Vector4(at.x, at.z, 5.2, 0.0))
	_marks.append(Vector4(at.x, at.z, 3.4, 0.0))
	for k in 9:
		var blob := SphereMesh.new()
		var r := rng.randf_range(2.0, 3.0)
		blob.radius = 1.0
		blob.height = 1.6
		blob.radial_segments = 10
		blob.rings = 6
		var off := Vector3(rng.randf_range(-3.0, 3.0), rng.randf_range(-0.5, 1.2), rng.randf_range(-3.0, 3.0))
		_part(key, blob, Transform3D(Basis().scaled(Vector3.ONE * r), at + off + Vector3(0, height + 0.5, 0)))
	_mats[key] = _see_mat(leaf(Color(0.15, 0.3, 0.2).lerp(Color(0.22, 0.36, 0.18), rng.randf())), 0.05, 0.35)
	_fade.append([at, _mats[key], (_mats[key] as ShaderMaterial).next_pass, 0.0])
	# Aerial roots hang like curtains.
	for k in 16:
		var a := rng.randf() * TAU
		var d := rng.randf_range(1.6, 3.6)
		var drop := rng.randf_range(2.5, 5.0)
		var hang := CylinderMesh.new()
		hang.top_radius = 0.05
		hang.bottom_radius = 0.03
		hang.height = drop
		hang.radial_segments = 4
		hang.rings = 1
		_part("roots", hang, Transform3D(Basis(), at + Vector3(cos(a) * d, height - drop / 2.0 + 0.3, sin(a) * d)))
	obstacles.append([at, 1.7])


func _mangrove(at: Vector3, rng: RandomNumberGenerator) -> void:
	if _canopy_spots.size() < 8:
		_canopy_spots.append(Vector4(at.x, at.z, 2.8, 0.0))
	var lift := rng.randf_range(0.9, 1.3)
	for k in 6:
		var a := TAU * k / 6.0 + rng.randf_range(-0.3, 0.3)
		var out := Vector3(cos(a), 0, sin(a))
		var root := CylinderMesh.new()
		root.top_radius = 0.06
		root.bottom_radius = 0.08
		root.height = 1.6
		root.radial_segments = 5
		root.rings = 1
		var basis := Basis(Vector3(-out.z, 0, out.x), -0.75)
		_part("roots", root, Transform3D(basis, at + out * 0.55 + Vector3(0, lift * 0.5, 0)))
	var trunk := CylinderMesh.new()
	var height := rng.randf_range(2.4, 3.4)
	trunk.top_radius = 0.14
	trunk.bottom_radius = 0.2
	trunk.height = height
	trunk.radial_segments = 6
	trunk.rings = 1
	_part("bark", trunk, Transform3D(Basis(), at + Vector3(0, lift + height / 2.0, 0)))
	for k in 3:
		var blob := SphereMesh.new()
		blob.radius = 1.0
		blob.height = 1.4
		blob.radial_segments = 9
		blob.rings = 5
		var r := rng.randf_range(1.0, 1.5)
		var off := Vector3(rng.randf_range(-0.8, 0.8), k * 0.35, rng.randf_range(-0.8, 0.8))
		_part("mangrove_leaf", blob, Transform3D(Basis().scaled(Vector3.ONE * r), at + off + Vector3(0, lift + height, 0)))
	obstacles.append([at, 0.85])


func _spire_mesh(at: Vector3, size: float, height: float, rng: RandomNumberGenerator) -> void:
	var y := 0.0
	var radius := size
	var tiers := 3
	for k in tiers:
		var h := height / tiers * rng.randf_range(0.9, 1.15)
		var rock := CylinderMesh.new()
		rock.bottom_radius = radius
		rock.top_radius = radius * rng.randf_range(0.55, 0.75)
		rock.height = h
		rock.radial_segments = 6
		rock.rings = 1
		var off := Vector3(rng.randf_range(-0.15, 0.15), 0, rng.randf_range(-0.15, 0.15)) * size
		_part("rock", rock, Transform3D(Basis(Vector3.UP, rng.randf() * TAU) * Basis(Vector3.RIGHT, rng.randf_range(-0.05, 0.05)), at + off + Vector3(0, y + h / 2.0, 0)))
		y += h * 0.92
		radius = rock.top_radius * 1.05


# --- Merged meshes and materials -----------------------------------------------

func _part(key: String, mesh: Mesh, xform: Transform3D) -> void:
	if not _parts.has(key):
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		_parts[key] = st
	(_parts[key] as SurfaceTool).append_from(mesh, 0, xform)


func _flush_parts() -> void:
	for key: String in _parts:
		var node := MeshInstance3D.new()
		node.mesh = (_parts[key] as SurfaceTool).commit()
		node.material_override = _mat(key)
		# Canopies don't cast the moon's hard shadow: the ground paints a
		# soft dappled shade under them instead (see ground.gdshader).
		if key.begins_with("canopy") or key == "mangrove_leaf":
			node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(node)
	_parts.clear()


func _mat(key: String) -> Material:
	if _mats.has(key):
		return _mats[key]
	var mat: ShaderMaterial
	match key:
		"stone":
			mat = _see_mat(Color(0.42, 0.4, 0.38), 0.04)
		"moss":
			mat = _see_mat(leaf(Color(0.2, 0.32, 0.16)), 0.03)
		"gold":
			mat = _see_mat(Color(0.75, 0.55, 0.25), 0.03, 0.5)
		"iron":
			mat = _see_mat(Color(0.35, 0.32, 0.3), 0.03)
		"wood":
			mat = _see_mat(Color(0.32, 0.22, 0.14), 0.03)
		"bamboo":
			mat = _see_mat(leaf(Color(0.42, 0.48, 0.24)), 0.02)
		"bamboo_leaf":
			mat = _see_mat(leaf(Color(0.2, 0.36, 0.15)), 0.0, 0.25, true)
		"bark":
			mat = _see_mat(Color(0.3, 0.24, 0.2), 0.04)
		"roots":
			mat = _see_mat(Color(0.28, 0.22, 0.18), 0.0)
		"mangrove_leaf":
			mat = _see_mat(leaf(Color(0.16, 0.3, 0.2)), 0.05, 0.35)
		"rock":
			mat = _see_mat([Color(0.42, 0.42, 0.4), Color(0.38, 0.4, 0.36), Color(0.44, 0.42, 0.52)][_act], 0.04)
		_:
			mat = _see_mat(Color(0.5, 0.5, 0.5), 0.03)
	_mats[key] = mat
	return mat


## A toon material that also takes per-instance colors and opens a hole where
## it stands between the camera and the hero (Hades-style cutaway).
func _see_mat(color: Color, outline_width := 0.03, rim := 0.2, double_sided := false) -> ShaderMaterial:
	_make_shaders()
	var mat := ShaderMaterial.new()
	mat.shader = _see_leaf_shader if double_sided else _see_shader
	mat.set_shader_parameter("use_texture", false)
	mat.set_shader_parameter("tint", color)
	mat.set_shader_parameter("rim_strength", rim)
	mat.set_shader_parameter("burn_edge", false)
	# The world gets a cool moonlit rim and moonlight on its tops; characters
	# keep a warm rim, so they stand out against it.
	mat.set_shader_parameter("rim_color", palette.get("tree_rim", Color(1.0, 0.86, 0.62)))
	mat.set_shader_parameter("top_light", palette.get("top_light", Color.BLACK))
	_see.append(mat)
	if outline_width > 0.0:
		var outline := ShaderMaterial.new()
		outline.shader = _see_outline
		outline.set_shader_parameter("width", outline_width)
		mat.next_pass = outline
		_see.append(outline)
	return mat


static func _make_shaders() -> void:
	if _see_shader:
		return
	var hole := "uniform vec3 hero_pos = vec3(0.0, -100.0, 0.0);\nuniform vec3 cam_pos = vec3(0.0);\nvarying vec3 world_p;\n" + \
		"float see_hole(vec3 p) {\n\tvec3 b = hero_pos + vec3(0.0, 1.0, 0.0);\n\tvec3 ab = b - cam_pos;\n" + \
		"\tfloat t = clamp(dot(p - cam_pos, ab) / max(dot(ab, ab), 0.001), 0.0, 1.0);\n" + \
		"\tfloat d = length(p - (cam_pos + ab * t));\n" + \
		"\tfloat front = step(hero_pos.z - 1.0, p.z) * step(0.7, p.y);\n" + \
		"\treturn (1.0 - smoothstep(2.4, 4.0, d)) * front * 0.92;\n}\n"
	var code := TOON.code
	code = code.replace("varying vec3 obj_pos;", "varying vec3 obj_pos;\n" + hole)
	code = code.replace("obj_pos = VERTEX;", "obj_pos = VERTEX;\n\tworld_p = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;")
	code = code.replace("vec3 color = base.rgb * tint.rgb;", "vec3 color = base.rgb * tint.rgb * COLOR.rgb;")
	code = code.replace("float n = noise(obj_pos * 6.0);", "float n = noise(obj_pos * 6.0);\n\tif (n < see_hole(world_p)) {\n\t\tdiscard;\n\t}")
	_see_shader = Shader.new()
	_see_shader.code = code
	_see_leaf_shader = Shader.new()
	_see_leaf_shader.code = code.replace("render_mode specular_disabled;", "render_mode specular_disabled, cull_disabled;").replace("void fragment() {", "void fragment() {\n\tNORMAL = FRONT_FACING ? NORMAL : -NORMAL;")
	_see_outline = Shader.new()
	_see_outline.code = "shader_type spatial;\nrender_mode unshaded, cull_front;\n" + \
		"uniform vec4 color : source_color = vec4(0.06, 0.04, 0.07, 1.0);\nuniform float width = 0.025;\n" + hole + \
		"void vertex() {\n\tVERTEX += NORMAL * width;\n\tworld_p = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;\n}\n" + \
		"void fragment() {\n\tfloat n = fract(sin(dot(floor(world_p * 5.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);\n" + \
		"\tif (n < see_hole(world_p)) {\n\t\tdiscard;\n\t}\n\tALBEDO = color.rgb;\n}\n"


func _multi(mesh: Mesh, mat: Material, items: Array, shadows := true) -> void:
	if items.is_empty():
		return
	var multi := MultiMesh.new()
	multi.transform_format = MultiMesh.TRANSFORM_3D
	multi.use_colors = true
	multi.mesh = mesh
	multi.instance_count = items.size()
	for i in items.size():
		multi.set_instance_transform(i, items[i][0])
		multi.set_instance_color(i, items[i][1])
	var node := MultiMeshInstance3D.new()
	node.multimesh = multi
	node.material_override = mat
	if not shadows:
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)


# --- Environment, ground, forest, scatter --------------------------------------

func _build_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = palette["sky"]
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = palette["ambient"]
	env.ambient_light_energy = palette.get("ambient_energy", 0.42)
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = palette.get("exposure", 1.05)
	env.tonemap_white = 6.0
	env.glow_enabled = true
	env.glow_intensity = 0.75
	env.glow_strength = 1.0
	env.glow_bloom = 0.05
	env.glow_hdr_threshold = 0.9
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SOFTLIGHT
	# Depth fog: far trees fade into a lighter, cooler haze, so the forest edge
	# reads as layers of shape instead of black blobs.
	env.fog_enabled = true
	env.fog_light_color = palette["fog"]
	env.fog_light_energy = 1.0
	env.fog_sun_scatter = 0.12
	var density: float = palette.get("fog_density", 0.024)
	env.fog_density = density * (1.25 if layout == "bog" else 1.0)
	env.adjustment_enabled = true
	env.adjustment_brightness = palette.get("brightness", 1.0)
	env.adjustment_saturation = palette.get("saturation", 1.0)
	env.adjustment_contrast = palette.get("contrast", 1.08)
	var world := WorldEnvironment.new()
	world.environment = env
	add_child(world)
	var moon := DirectionalLight3D.new()
	moon.light_color = palette.get("moon", Color(1.0, 0.9, 0.78))
	moon.light_energy = palette.get("moon_energy", 1.05)
	moon.rotation_degrees = Vector3(-58, 38, 0)
	moon.shadow_enabled = true
	moon.shadow_blur = 2.5
	moon.shadow_opacity = 0.6
	moon.directional_shadow_max_distance = 45.0
	add_child(moon)


func _build_ground() -> void:
	var ground := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	var size := (ARENA_RADIUS + 36.0) * 2.0
	plane.size = Vector2(size, size)
	plane.subdivide_width = 8
	plane.subdivide_depth = 8
	ground.mesh = plane
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://prototype3d/ground.gdshader")
	mat.set_shader_parameter("grass_a", palette["grass_a"])
	mat.set_shader_parameter("grass_b", palette["grass_b"])
	for k in ["moss", "litter", "loam", "flower", "dirt", "trail"]:
		if palette.has(k):
			mat.set_shader_parameter(k, palette[k])
	_send_spots(mat, "canopies", "canopy_count", _canopy_spots)
	_send_spots(mat, "marks", "mark_count", _marks)
	mat.set_shader_parameter("circle_center", Vector2(circle_center.x, circle_center.z))
	mat.set_shader_parameter("circle_radius", circle_radius)
	mat.set_shader_parameter("arena_radius", ARENA_RADIUS)
	mat.set_shader_parameter("water", palette.get("water", WATER[_act]))
	mat.set_shader_parameter("rocky", 0.55 if layout == "cliffs" else 0.0)
	mat.set_shader_parameter("muddy", 0.6 if layout == "bog" else 0.0)
	if not path.is_empty():
		mat.set_shader_parameter("path_on", 1.0)
		mat.set_shader_parameter("path_a", Vector4(path["amp"], path["freq"], path["phase"], path["shift"]))
		mat.set_shader_parameter("path_z", Vector2(path["z0"], path["z1"]))
	if not stream.is_empty():
		mat.set_shader_parameter("stream_on", 1.0)
		mat.set_shader_parameter("stream_a", Vector4(stream["off"], stream["tilt"], stream["amp"], stream["freq"]))
		mat.set_shader_parameter("stream_b", Vector2(stream["phase"], STREAM_HALF + 0.2))
	var pool_data: Array[Vector4] = []
	for p in pools.slice(0, 12):
		pool_data.append(Vector4(p[0].x, p[0].z, p[1], 0.0))
	while pool_data.size() < 12:
		pool_data.append(Vector4(0, 0, 0, 0))
	mat.set_shader_parameter("pools", pool_data)
	mat.set_shader_parameter("pool_count", mini(pools.size(), 12))
	ground.material_override = mat
	add_child(ground)


func _send_spots(mat: ShaderMaterial, array_name: String, count_name: String, spots: Array[Vector4]) -> void:
	var data: Array[Vector4] = spots.slice(0, 8)
	var count := data.size()
	while data.size() < 8:
		data.append(Vector4.ZERO)
	mat.set_shader_parameter(array_name, data)
	mat.set_shader_parameter(count_name, count)


var _palm_items: Array = [] # [spot, height, yaw]
var _banana_items: Array = [] # [spot, yaw]
var _rock_items: Array = [] # [spot, size, solid]


func _build_forest(rng: RandomNumberGenerator) -> void:
	var r := ARENA_RADIUS
	var trunk := CylinderMesh.new()
	trunk.top_radius = 0.22
	trunk.bottom_radius = 0.38
	trunk.height = 2.4
	trunk.radial_segments = 7
	trunk.rings = 1
	var blob := SphereMesh.new()
	blob.radius = 1.0
	blob.height = 1.7
	blob.radial_segments = 9
	blob.rings = 5
	var rim_trunks: Array = []
	var rim_blobs: Array = []
	var far_trunks: Array = []
	var far_blobs: Array = []
	var bark := Color(0.26, 0.18, 0.14)
	# The forest edge: a dense ring of trees right outside the clearing.
	var ring := int(TAU * (r + 2.5) / 2.1)
	for i in ring:
		var angle := TAU * i / ring + rng.randf_range(-0.03, 0.03)
		var at := Vector3(cos(angle), 0, sin(angle)) * (r + rng.randf_range(1.6, 4.4))
		_tree_items(at, rng.randf_range(1.0, 1.6), rng, rim_trunks, rim_blobs, bark)
	# Deeper forest, bigger trees (they only need to fill the view).
	var inner := pow(r + 4.4, 2.0)
	var outer := pow(r + 26.0, 2.0)
	for i in int(PI * (outer - inner) / 16.0):
		var angle := rng.randf() * TAU
		var at := Vector3(cos(angle), 0, sin(angle)) * sqrt(rng.randf_range(inner, outer))
		_tree_items(at, rng.randf_range(1.3, 2.1), rng, far_trunks, far_blobs, bark)
	var trunk_mat := _see_mat(Color.WHITE, 0.04)
	var leaf_mat := _see_mat(Color.WHITE, 0.05, 0.3)
	_multi(trunk, trunk_mat, rim_trunks)
	_multi(blob, leaf_mat, rim_blobs)
	_multi(trunk, trunk_mat, far_trunks, false)
	_multi(blob, leaf_mat, far_blobs, false)
	# Coconut palms and banana plants mixed into the edge.
	for i in int(TAU * r / 4.5):
		var angle := rng.randf() * TAU
		var at := Vector3(cos(angle), 0, sin(angle)) * (r + rng.randf_range(0.8, 3.0))
		if rng.randf() < 0.55:
			_palm_items.append([at, rng.randf_range(5.0, 7.5), rng.randf() * TAU])
		else:
			_banana_items.append([at, rng.randf() * TAU])
	_build_palms(rng)


func _tree_items(at: Vector3, size: float, rng: RandomNumberGenerator, trunks: Array, blobs: Array, bark: Color) -> void:
	trunks.append([Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * size), at + Vector3(0, 1.2 * size, 0)), bark])
	var color := leaf(Color(0.13, 0.27, 0.21).lerp(Color(0.24, 0.38, 0.2), rng.randf()))
	for k in 4:
		var radius := rng.randf_range(0.9, 1.4) * size
		var offset := Vector3(rng.randf_range(-0.7, 0.7), 0, rng.randf_range(-0.7, 0.7)) * size
		blobs.append([Transform3D(Basis().scaled(Vector3.ONE * radius), at + offset + Vector3(0, (2.5 + k * 0.45) * size, 0)), color])


## Palms and bananas: a few mesh variants, each drawn as one MultiMesh.
func _build_palms(rng: RandomNumberGenerator) -> void:
	var variants := 3
	var trunks: Array[ArrayMesh] = []
	var crowns: Array[ArrayMesh] = []
	for v in variants:
		var made := _palm_meshes(6.0, Vector3(1, 0, 0) * (0.4 + v * 0.4), rng)
		trunks.append(made[0])
		crowns.append(made[1])
	var trunk_items: Array = []
	var crown_items: Array = []
	for v in variants:
		trunk_items.append([])
		crown_items.append([])
	for item in _palm_items:
		var v := rng.randi() % variants
		var s: float = item[1] / 6.0
		var xform := Transform3D(Basis(Vector3.UP, item[2]).scaled(Vector3(s, s, s)), item[0])
		trunk_items[v].append([xform, Color(0.42, 0.33, 0.24)])
		crown_items[v].append([xform, leaf(Color(0.2, 0.36, 0.16).lerp(Color(0.3, 0.42, 0.18), rng.randf()))])
	var trunk_mat := _see_mat(Color.WHITE, 0.03)
	var crown_mat := _see_mat(Color.WHITE, 0.0, 0.25, true)
	for v in variants:
		_multi(trunks[v], trunk_mat, trunk_items[v])
		_multi(crowns[v], crown_mat, crown_items[v])
	# Bananas: a short stem with broad, ragged leaves.
	var stem := CylinderMesh.new()
	stem.top_radius = 0.12
	stem.bottom_radius = 0.2
	stem.height = 1.6
	stem.radial_segments = 7
	stem.rings = 1
	var leaves := SurfaceTool.new()
	leaves.begin(Mesh.PRIMITIVE_TRIANGLES)
	for k in 6:
		var frond := Look3D.frond_mesh(rng.randf_range(1.6, 2.2), 0.42, 0.9, 1.1, false)
		var basis := Basis(Vector3.UP, TAU * k / 6.0 + rng.randf_range(-0.3, 0.3)) * Basis(Vector3.BACK, rng.randf_range(0.1, 0.5))
		leaves.append_from(frond, 0, Transform3D(basis, Vector3(0, 1.4 + rng.randf() * 0.3, 0)))
	var leaf_mesh := leaves.commit()
	var stems: Array = []
	var tops: Array = []
	for item in _banana_items:
		var xform := Transform3D(Basis(Vector3.UP, item[1]), item[0])
		stems.append([xform.translated_local(Vector3(0, 0.8, 0)), Color(0.3, 0.38, 0.18)])
		tops.append([xform, leaf(Color(0.24, 0.45, 0.18).lerp(Color(0.32, 0.5, 0.2), rng.randf()))])
	_multi(stem, _see_mat(Color.WHITE, 0.03), stems)
	# Small ferns dot the clearing (you walk through them).
	var r := ARENA_RADIUS
	for i in int(22 * area_scale()):
		var a := rng.randf() * TAU
		var at := Vector3(cos(a), 0, sin(a)) * sqrt(rng.randf()) * (r - 0.5)
		if not walkable(at, 0.6) or path_dist(at) < 1.6 or at.distance_to(start) < 3.0 or at.distance_to(circle_center) < circle_radius + 0.5:
			continue
		var size := rng.randf_range(0.3, 0.5)
		var xform := Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(size, size * 0.8, size)), at + Vector3(0, -0.45 * size, 0))
		tops.append([xform, leaf(Color(0.16, 0.32, 0.15).lerp(Color(0.26, 0.42, 0.18), rng.randf()))])
	_multi(leaf_mesh, crown_mat, tops)


## One coconut palm (leaning, segmented trunk + a crown of fronds) at the origin.
func _palm_meshes(height: float, lean: Vector3, rng: RandomNumberGenerator) -> Array:
	var trunk := SurfaceTool.new()
	trunk.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segments := 7
	var top := Vector3.ZERO
	for k in segments:
		var t := float(k) / segments
		var cyl := CylinderMesh.new()
		cyl.top_radius = 0.17
		cyl.bottom_radius = 0.22 if k > 0 else 0.3
		cyl.height = height / segments * 1.05
		cyl.radial_segments = 7
		cyl.rings = 1
		var p0 := lean * t * t + Vector3.UP * height * t
		var t1 := t + 1.0 / segments
		var p1 := lean * t1 * t1 + Vector3.UP * height * t1
		var axis := (p1 - p0).normalized()
		var side := axis.cross(Vector3.UP)
		var basis := Basis()
		if side.length() > 0.001:
			basis = Basis(side.normalized(), -acos(clampf(axis.dot(Vector3.UP), -1.0, 1.0)))
		trunk.append_from(cyl, 0, Transform3D(basis, (p0 + p1) / 2.0))
		top = p1
	var nut := SphereMesh.new()
	nut.radius = 0.16
	nut.height = 0.3
	nut.radial_segments = 6
	nut.rings = 3
	for k in 3:
		trunk.append_from(nut, 0, Transform3D(Basis(), top + Vector3(cos(k * 2.1), -0.25, sin(k * 2.1)) * 0.22))
	var crown := SurfaceTool.new()
	crown.begin(Mesh.PRIMITIVE_TRIANGLES)
	var frond := Look3D.frond_mesh(2.8, 0.38, 0.5, 1.6, true)
	for k in 9:
		var basis := Basis(Vector3.UP, TAU * k / 9.0 + rng.randf_range(-0.2, 0.2)) * Basis(Vector3.BACK, rng.randf_range(-0.15, 0.25))
		crown.append_from(frond, 0, Transform3D(basis, top))
	return [trunk.commit(), crown.commit()]


func _scatter(rng: RandomNumberGenerator) -> void:
	var r := ARENA_RADIUS
	# Rocks: the solid ones placed by the layout, plus small loose stones.
	for i in int(14 * area_scale()):
		var a := rng.randf() * TAU
		var at := Vector3(cos(a), 0, sin(a)) * sqrt(rng.randf()) * (r + 2.0)
		if walkable(at, 0.4) and path_dist(at) > 1.5 and at.distance_to(start) > 3.0:
			_rock_items.append([at, rng.randf_range(0.25, 0.6), false])
	var rock := SphereMesh.new()
	rock.radius = 1.0
	rock.height = 1.3
	rock.radial_segments = 6
	rock.rings = 3
	var rocks: Array = []
	var rock_tint: Color = [Color(0.45, 0.45, 0.42), Color(0.42, 0.44, 0.38), Color(0.48, 0.46, 0.56)][_act]
	for item in _rock_items:
		var size: float = item[1]
		var basis := Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(size, size, size) * rng.randf_range(0.9, 1.1))
		rocks.append([Transform3D(basis, item[0] + Vector3(0, size * 0.25, 0)), rock_tint * rng.randf_range(0.88, 1.08)])
	# Rocks stay a step darker than the characters (moonlight on their tops
	# would otherwise make them the brightest things on the ground).
	var rock_mat := _see_mat(Color(0.78, 0.8, 0.82), 0.035)
	rock_mat.set_shader_parameter("top_light", (palette.get("top_light", Color.BLACK) as Color) * 0.5)
	_multi(rock, rock_mat, rocks)
	_grass(rng)
	if layout in ["bog", "stream"]:
		_reeds(rng)
	if layout == "cliffs" or layout == "grove":
		_glow_flowers(rng)


func _grass(rng: RandomNumberGenerator) -> void:
	var blade := PrismMesh.new()
	blade.size = Vector3(0.08, 0.35, 0.04)
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.albedo_color = Color.WHITE
	blade.material = mat
	var spots: Array[Transform3D] = []
	var colors: Array[Color] = []
	var want := int(1400 * area_scale() * 0.55)
	var tries := want * 2
	# Blades sit close to the ground's own colours, so they add texture, not noise.
	var base_a: Color = (palette["grass_a"] as Color).lerp(palette["grass_b"], 0.5) * 1.15
	var base_b: Color = (palette["grass_b"] as Color).lerp(palette.get("moss", palette["grass_b"]), 0.5) * 1.15
	while spots.size() < want and tries > 0:
		tries -= 1
		var angle := rng.randf() * TAU
		var dist := sqrt(rng.randf()) * (ARENA_RADIUS + 3.0)
		var at := Vector3(cos(angle) * dist, 0.15, sin(angle) * dist)
		if at.distance_to(circle_center) < circle_radius + 0.3 or path_dist(at) < 0.9 or stream_dist(at) < STREAM_HALF + 0.3:
			continue
		var wet := false
		for p in pools:
			if Vector2(at.x - p[0].x, at.z - p[0].z).length() < p[1] + 0.2:
				wet = true
				break
		if wet:
			continue
		var basis := Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(0.7, 1.5))
		basis = Basis(Vector3(1, 0, 0), rng.randf_range(-0.25, 0.25)) * basis
		spots.append(Transform3D(basis, at))
		colors.append(base_a.lerp(base_b, rng.randf()))
	var multi := MultiMesh.new()
	multi.transform_format = MultiMesh.TRANSFORM_3D
	multi.use_colors = true
	multi.mesh = blade
	multi.instance_count = spots.size()
	for i in spots.size():
		multi.set_instance_transform(i, spots[i])
		multi.set_instance_color(i, colors[i])
	var node := MultiMeshInstance3D.new()
	node.multimesh = multi
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)


## Tall reeds along the water's edge.
func _reeds(rng: RandomNumberGenerator) -> void:
	var blade := PrismMesh.new()
	blade.size = Vector3(0.06, 1.1, 0.04)
	var items: Array = []
	for i in 900:
		var at := Vector3.ZERO
		if layout == "stream":
			var x := rng.randf_range(-ARENA_RADIUS, ARENA_RADIUS)
			var side := -1.0 if rng.randf() < 0.5 else 1.0
			at = Vector3(x, 0, stream_z(x) + side * (STREAM_HALF + rng.randf_range(0.0, 1.2)))
			var near_gap := false
			for g in gaps:
				if absf(g - x) < 2.4:
					near_gap = true
			if near_gap:
				continue
		elif not pools.is_empty():
			var p: Array = pools[rng.randi() % pools.size()]
			var a := rng.randf() * TAU
			at = p[0] + Vector3(cos(a), 0, sin(a)) * (p[1] + rng.randf_range(-0.3, 0.9))
		if Vector2(at.x, at.z).length() > ARENA_RADIUS + 2.0 or path_dist(at) < 1.0:
			continue
		var basis := Basis(Vector3.UP, rng.randf() * TAU) * Basis(Vector3.RIGHT, rng.randf_range(-0.2, 0.2)).scaled(Vector3.ONE * rng.randf_range(0.7, 1.4))
		items.append([Transform3D(basis, at + Vector3(0, 0.5, 0)), leaf(Color(0.25, 0.33, 0.15).lerp(Color(0.38, 0.4, 0.2), rng.randf()))])
	_multi(blade, _see_mat(Color.WHITE, 0.0, 0.2), items, false)


## Small glowing flowers (moonflowers) dotting the ground.
func _glow_flowers(rng: RandomNumberGenerator) -> void:
	var dot := SphereMesh.new()
	dot.radius = 0.07
	dot.height = 0.12
	dot.radial_segments = 5
	dot.rings = 2
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.vertex_color_use_as_albedo = true
	var items: Array = []
	var tint := Color(0.75, 0.7, 1.0) if layout == "cliffs" else Color(0.6, 1.0, 0.85)
	for i in int(120 * area_scale()):
		var a := rng.randf() * TAU
		var at := Vector3(cos(a), 0, sin(a)) * sqrt(rng.randf()) * ARENA_RADIUS
		if walkable(at, 0.2):
			items.append([Transform3D(Basis(), at + Vector3(0, 0.1, 0)), tint * rng.randf_range(0.7, 1.1)])
	_multi(dot, mat, items, false)


func _fireflies() -> void:
	var flies := CPUParticles3D.new()
	flies.amount = int(60 * clampf(area_scale() * 0.6, 1.0, 2.2))
	flies.lifetime = 6.0
	flies.preprocess = 6.0
	flies.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	flies.emission_box_extents = Vector3(ARENA_RADIUS, 1.5, ARENA_RADIUS)
	flies.position = Vector3(0, 1.8, 0)
	flies.gravity = Vector3.ZERO
	flies.direction = Vector3(1, 0.2, 0)
	flies.spread = 180.0
	flies.initial_velocity_min = 0.1
	flies.initial_velocity_max = 0.4
	flies.visibility_aabb = AABB(Vector3(-ARENA_RADIUS - 2, -3, -ARENA_RADIUS - 2), Vector3(ARENA_RADIUS * 2 + 4, 6, ARENA_RADIUS * 2 + 4))
	var dot := SphereMesh.new()
	dot.radius = 0.04
	dot.height = 0.08
	dot.radial_segments = 4
	dot.rings = 2
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(1.0, 0.95, 0.55)
	mat.emission_enabled = true
	mat.emission = Color(1.0, 0.9, 0.4)
	mat.emission_energy_multiplier = 4.0
	mat.vertex_color_use_as_albedo = true
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	dot.material = mat
	flies.mesh = dot
	var ramp := Gradient.new()
	ramp.set_color(0, Color(1, 1, 1, 0))
	ramp.add_point(0.5, Color(1, 1, 1, 1))
	ramp.set_color(ramp.get_point_count() - 1, Color(1, 1, 1, 0))
	flies.color_ramp = ramp
	add_child(flies)


## Every obstacle also gets a collision shape on layer 1 (world).
func _build_blockers() -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	for o in obstacles:
		var shape := CollisionShape3D.new()
		var cyl := CylinderShape3D.new()
		cyl.radius = o[1]
		cyl.height = 3.0
		shape.shape = cyl
		shape.position = o[0] + Vector3.UP * 1.5
		body.add_child(shape)
	for w in walls:
		var a: Vector3 = w[0]
		var b: Vector3 = w[1]
		var shape := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = Vector3(maxf(a.distance_to(b), 0.1), 2.4, w[2] * 2.0)
		shape.shape = box
		shape.position = (a + b) / 2.0 + Vector3.UP * 1.2
		shape.rotation.y = atan2(-(b - a).z, (b - a).x)
		body.add_child(shape)
	add_child(body)


# --- Movement helpers ------------------------------------------------------------

func keep_inside(at: Vector3, r: float) -> Vector3:
	at.y = 0.0
	var flat := Vector2(at.x, at.z)
	if flat.length() > ARENA_RADIUS - r:
		flat = flat.normalized() * (ARENA_RADIUS - r)
		at = Vector3(flat.x, 0, flat.y)
	for obstacle in obstacles:
		var center: Vector3 = obstacle[0]
		var gap := at - center
		gap.y = 0.0
		var min_gap: float = obstacle[1] + r
		if absf(gap.x) < min_gap and absf(gap.z) < min_gap and gap.length() < min_gap:
			at = center + (gap.normalized() if gap.length() > 0.001 else Vector3.RIGHT) * min_gap
			at.y = 0.0
	for w in walls:
		var q := closest_on(at, w[0], w[1])
		var gap := at - q
		gap.y = 0.0
		var min_gap: float = w[2] + r
		if gap.length() < min_gap:
			var n := gap.normalized()
			if gap.length() < 0.001:
				var d: Vector3 = w[1] - w[0]
				n = Vector3(-d.z, 0, d.x).normalized()
			at = q + n * min_gap
	return at


## Foes that stay far from the hero for a while (lost behind water, walls
## or in a pocket of the big room) rise again from the ground near the hero,
## so a fight never stalls. A foe (or boss) wedged against rocks that has
## not moved for 4 s while chasing from over 9 m (bosses 11 m) also rises
## near the hero. Returns how many were moved.
func regroup(foes: Array, near: Vector3, delta: float) -> int:
	var moved := 0
	for foe: Node3D in foes:
		if not is_instance_valid(foe) or foe.get("dead"):
			continue
		var is_boss: bool = foe.get("boss") == true
		var gap := foe.global_position - near
		gap.y = 0.0
		var lost := false
		if gap.length() >= 16.0 and not is_boss:
			var far: float = foe.get_meta("far", 0.0) + delta
			foe.set_meta("far", far)
			lost = far >= 4.0
		else:
			foe.set_meta("far", 0.0)
		if not lost:
			# Stuck: chasing but not getting anywhere.
			var anchor: Vector3 = foe.get_meta("anchor", foe.global_position)
			if gap.length() < (11.0 if is_boss else 9.0) or foe.get("_state") != "chase" or foe.global_position.distance_to(anchor) > 1.2:
				foe.set_meta("anchor", foe.global_position)
				foe.set_meta("stuck", 0.0)
				continue
			var stuck: float = foe.get_meta("stuck", 0.0) + delta
			foe.set_meta("stuck", stuck)
			if stuck < 4.0:
				continue
		for i in 10:
			var a := randf() * TAU
			var spot := near + Vector3(cos(a), 0, sin(a)) * randf_range(7.0, 10.0)
			if walkable(spot, 0.6 if not is_boss else 1.2):
				foe.global_position = spot
				foe.set_meta("far", 0.0)
				foe.set_meta("stuck", 0.0)
				foe.set_meta("anchor", spot)
				var room: Node = foe.get("room")
				if room and room.has_method("dash_puff"):
					room.dash_puff(spot)
				moved += 1
				break
	return moved


## Bends a walking direction around obstacles and walls ahead, so foes go
## around a pillar or along a wall to its end instead of pushing into it.
func steer(at: Vector3, dir: Vector3, r: float) -> Vector3:
	dir.y = 0.0
	if dir.length() < 0.001:
		return dir
	dir = dir.normalized()
	var out := dir
	var side := Vector3(-dir.z, 0, dir.x)
	for o in obstacles:
		var to_c: Vector3 = o[0] - at
		to_c.y = 0.0
		var reach: float = o[1] + r + 0.35
		var dist := to_c.length()
		if dist > reach + 2.2 or dist < 0.001:
			continue
		var along := to_c.dot(dir)
		if along <= 0.0:
			continue
		var lateral := side.dot(to_c)
		if absf(lateral) > reach:
			continue
		var s := -signf(lateral) if absf(lateral) > 0.05 else 1.0
		var weight := clampf(1.0 - (dist - reach) / 2.2, 0.0, 1.0)
		out += side * s * weight * 1.6
	var ahead := at + dir * 1.4
	for w in walls:
		var a: Vector3 = w[0]
		var b: Vector3 = w[1]
		var q := closest_on(ahead, a, b)
		var gap := ahead - q
		gap.y = 0.0
		if gap.length() > w[2] + r + 0.5:
			continue
		var wd := (b - a)
		wd.y = 0.0
		wd = wd.normalized()
		var s: float = w[3]
		if s == 0.0:
			# Head for the nearer end (stays the same while walking there).
			s = 1.0 if at.distance_to(b) < at.distance_to(a) else -1.0
		var away := (at - closest_on(at, a, b))
		away.y = 0.0
		out = wd * s * 1.4 + away.normalized() * 0.25 + dir * 0.15
		break
	out.y = 0.0
	return out.normalized()

# Author: Karl Bien Madrid
class_name Poi3D
extends Node3D
## Points of interest that reward exploring a big room: clay jars (palayok)
## that shatter into XP or ginto when you walk or dash into them, a small
## dambana shrine that grants a random blessing, and a treasure chest (baul)
## tucked away far from the trail. All drawn from primitives in code.

const BLESSINGS := [
	{"id": "tibay", "name": "Tibay", "text": "+12 max HP", "color": Color(1.0, 0.5, 0.45)},
	{"id": "lunas", "name": "Lunas", "text": "wounds mended", "color": Color(0.5, 1.0, 0.6)},
	{"id": "sigla", "name": "Sigla", "text": "special charged", "color": Color(1.0, 0.75, 0.3)},
	{"id": "dunong", "name": "Dunong", "text": "a rush of insight", "color": Color(0.5, 0.9, 1.0)},
	{"id": "yaman", "name": "Yaman", "text": "ginto rains down", "color": Color(1.0, 0.85, 0.35)},
]
const REACH := {"jar": 1.05, "shrine": 1.8, "chest": 1.5}

var arena: Arena3D
var room: Node
var items: Array = [] # {kind, at, node, used}
var _jar_mesh: Mesh
var _jar_mat: ShaderMaterial
var _time := 0.0


func build(new_arena: Arena3D, rng: RandomNumberGenerator) -> void:
	arena = new_arena
	var r := arena.ARENA_RADIUS
	# Jars sit in little clusters around the room.
	for c in rng.randi_range(3, 5):
		var spot := arena.free_spot(rng, r * 0.25, r * 0.92, 1.0)
		if spot == Vector3.INF:
			continue
		for k in rng.randi_range(2, 3):
			var at := spot + Vector3(rng.randf_range(-1.1, 1.1), 0, rng.randf_range(-1.1, 1.1))
			if arena.walkable(at, 0.4):
				_jar(at, rng)
	# The shrine stands on the carved circle (the trail passes the one in
	# the middle; elsewhere you have to go and find it).
	if rng.randf() < 0.6:
		_shrine(arena.circle_center + (Vector3(0, 0, -1.2) if arena.circle_center == Vector3.ZERO else Vector3.ZERO))
	# The chest hides far from the trail and the start.
	if rng.randf() < 0.5:
		var best := Vector3.INF
		var best_score := -1.0
		for i in 16:
			var spot := arena.free_spot(rng, r * 0.6, r * 0.92, 0.9, 6)
			if spot == Vector3.INF:
				continue
			var score := minf(arena.path_dist(spot), 20.0) + spot.distance_to(arena.start) * 0.4
			if score > best_score:
				best_score = score
				best = spot
		if best != Vector3.INF:
			_chest(best)


func markers() -> Array:
	return items.filter(func(i: Dictionary) -> bool: return not i["used"])


func _process(delta: float) -> void:
	_time += delta
	if room == null:
		room = arena.get_parent() if arena else null
		if room == null:
			return
	var hero: Node3D = room.get("hero")
	if hero == null or room.get("frozen") or room.get("state") in ["dead", "won", "leaving"]:
		return
	var hp := hero.global_position
	for item: Dictionary in items:
		if item["used"]:
			continue
		var node: Node3D = item["node"]
		if item["kind"] == "shrine":
			var glyph: Node3D = node.get_meta("glyph")
			glyph.position.y = 2.25 + sin(_time * 2.0) * 0.12
		var gap: Vector3 = hp - item["at"]
		gap.y = 0.0
		if gap.length() < REACH[item["kind"]]:
			item["used"] = true
			match item["kind"]:
				"jar":
					_break_jar(item)
				"shrine":
					_bless(item)
				"chest":
					_open_chest(item)


# --- Jars ------------------------------------------------------------------------

func _jar(at: Vector3, rng: RandomNumberGenerator) -> void:
	if _jar_mesh == null:
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var body := SphereMesh.new()
		body.radius = 0.34
		body.height = 0.58
		body.radial_segments = 10
		body.rings = 6
		st.append_from(body, 0, Transform3D(Basis(), Vector3(0, 0.3, 0)))
		var neck := CylinderMesh.new()
		neck.top_radius = 0.2
		neck.bottom_radius = 0.15
		neck.height = 0.16
		neck.radial_segments = 10
		neck.rings = 1
		st.append_from(neck, 0, Transform3D(Basis(), Vector3(0, 0.64, 0)))
		_jar_mesh = st.commit()
		_jar_mat = Look3D.flat(Color(0.66, 0.36, 0.22), 0.025, 0.3)
	var jar := MeshInstance3D.new()
	jar.mesh = _jar_mesh
	jar.material_override = _jar_mat
	var s := rng.randf_range(0.85, 1.25)
	jar.scale = Vector3(s, s * rng.randf_range(0.9, 1.15), s)
	jar.position = at
	jar.rotation.y = rng.randf() * TAU
	add_child(jar)
	items.append({"kind": "jar", "at": at, "node": jar, "used": false})


func _break_jar(item: Dictionary) -> void:
	var at: Vector3 = item["at"]
	(item["node"] as Node3D).queue_free()
	Fx.play("stomp", 0.25, -10.0)
	_shards(at, Color(0.66, 0.36, 0.22))
	var roll := randf()
	if roll < 0.5:
		room._drop(at, false)
	elif roll < 0.85:
		room._drop(at, true)
	else:
		# A lucky jar.
		for i in 3:
			room._drop(at, false)
		room._drop(at, true)


func _shards(at: Vector3, color: Color) -> void:
	var burst := CPUParticles3D.new()
	burst.position = at + Vector3(0, 0.4, 0)
	burst.one_shot = true
	burst.emitting = true
	burst.amount = 12
	burst.lifetime = 0.8
	burst.explosiveness = 1.0
	burst.direction = Vector3.UP
	burst.spread = 70.0
	burst.initial_velocity_min = 2.0
	burst.initial_velocity_max = 4.0
	burst.gravity = Vector3(0, -12.0, 0)
	burst.scale_amount_min = 0.6
	burst.scale_amount_max = 1.3
	var shard := BoxMesh.new()
	shard.size = Vector3(0.12, 0.05, 0.1)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	shard.material = mat
	burst.mesh = shard
	add_child(burst)
	get_tree().create_timer(1.2, false).timeout.connect(burst.queue_free)


# --- Shrine ------------------------------------------------------------------------

func _shrine(at: Vector3) -> void:
	var node := Node3D.new()
	node.position = at
	add_child(node)
	var stone := Look3D.flat(Color(0.45, 0.42, 0.4), 0.03)
	var plinth := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(1.4, 0.5, 1.0)
	plinth.mesh = box
	plinth.material_override = stone
	plinth.position = Vector3(0, 0.25, 0)
	node.add_child(plinth)
	var wood := Look3D.flat(Color(0.35, 0.22, 0.14), 0.025)
	for x in [-0.6, 0.6]:
		for z in [-0.4, 0.4]:
			var post := MeshInstance3D.new()
			var cyl := CylinderMesh.new()
			cyl.top_radius = 0.06
			cyl.bottom_radius = 0.07
			cyl.height = 1.3
			cyl.radial_segments = 6
			cyl.rings = 1
			post.mesh = cyl
			post.material_override = wood
			post.position = Vector3(x, 1.15, z)
			node.add_child(post)
	# A nipa roof: a four-sided peak.
	var roof := MeshInstance3D.new()
	var peak := CylinderMesh.new()
	peak.top_radius = 0.0
	peak.bottom_radius = 1.25
	peak.height = 0.8
	peak.radial_segments = 4
	peak.rings = 1
	roof.mesh = peak
	roof.material_override = Look3D.flat(Color(0.55, 0.42, 0.22), 0.03)
	roof.position = Vector3(0, 2.15, 0)
	roof.rotation.y = PI / 4.0
	node.add_child(roof)
	var flame := MeshInstance3D.new()
	var dot := SphereMesh.new()
	dot.radius = 0.12
	dot.height = 0.24
	dot.radial_segments = 6
	dot.rings = 3
	flame.mesh = dot
	var glow := StandardMaterial3D.new()
	glow.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	glow.albedo_color = Color(0.6, 0.95, 1.0)
	flame.material_override = glow
	flame.position = Vector3(0, 0.65, 0)
	node.add_child(flame)
	var glyph := Label3D.new()
	glyph.text = "ᜊ"
	glyph.font = preload("res://fonts/NotoSansTagalog-Regular.ttf")
	glyph.font_size = 128
	glyph.pixel_size = 0.008
	glyph.modulate = Color(0.6, 0.95, 1.0)
	glyph.outline_size = 0
	glyph.shaded = false
	glyph.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	glyph.position = Vector3(0, 2.25, 0.5)
	node.add_child(glyph)
	node.set_meta("glyph", glyph)
	node.set_meta("flame", flame)
	var light := OmniLight3D.new()
	light.light_color = Color(0.5, 0.85, 1.0)
	light.light_energy = 1.2
	light.omni_range = 5.0
	light.position = Vector3(0, 1.4, 0.6)
	node.add_child(light)
	node.set_meta("light", light)
	items.append({"kind": "shrine", "at": at, "node": node, "used": false})
	arena.obstacles.append([at + Vector3(0, 0, -0.1), 0.55])


func _bless(item: Dictionary) -> void:
	var node: Node3D = item["node"]
	var hero: Node = room.hero
	var gift: Dictionary = BLESSINGS[randi() % BLESSINGS.size()]
	match gift["id"]:
		"tibay":
			Run3D.bonus_hp += 12.0
			hero.recalc()
			hero.heal(12.0)
		"lunas":
			hero.heal(hero.max_health * 0.35)
		"sigla":
			hero.add_special(1.0)
		"dunong":
			for i in 6:
				room._drop(item["at"] + Vector3(0, 0, 1.0), false)
		"yaman":
			for i in 4:
				room._drop(item["at"] + Vector3(0, 0, 1.0), true)
	Fx.play("relic", 0.05, -4.0)
	room.banner("Dambana blessing: %s  -  %s" % [gift["name"], gift["text"]], 2.5)
	room._ring_flash(item["at"], 2.6, gift["color"])
	(node.get_meta("glyph") as Label3D).modulate = Color(0.5, 0.5, 0.55, 0.5)
	(node.get_meta("flame") as Node3D).visible = false
	var light: OmniLight3D = node.get_meta("light")
	light.light_energy = 0.3


# --- Chest -------------------------------------------------------------------------

func _chest(at: Vector3) -> void:
	var node := Node3D.new()
	node.position = at
	node.rotation.y = randf_range(-0.6, 0.6)
	add_child(node)
	var wood := Look3D.flat(Color(0.38, 0.22, 0.13), 0.03)
	var gold := Look3D.flat(Color(0.85, 0.65, 0.28), 0.02, 0.6)
	var body := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(1.0, 0.55, 0.65)
	body.mesh = box
	body.material_override = wood
	body.position = Vector3(0, 0.28, 0)
	node.add_child(body)
	var hinge := Node3D.new()
	hinge.position = Vector3(0, 0.55, -0.32)
	node.add_child(hinge)
	var lid := MeshInstance3D.new()
	var lid_mesh := BoxMesh.new()
	lid_mesh.size = Vector3(1.04, 0.22, 0.69)
	lid.mesh = lid_mesh
	lid.material_override = wood
	lid.position = Vector3(0, 0.11, 0.33)
	hinge.add_child(lid)
	for x in [-0.32, 0.32]:
		var band := MeshInstance3D.new()
		var band_mesh := BoxMesh.new()
		band_mesh.size = Vector3(0.1, 0.8, 0.7)
		band.mesh = band_mesh
		band.material_override = gold
		band.position = Vector3(x, 0.38, 0)
		node.add_child(band)
	var sparkle := CPUParticles3D.new()
	sparkle.position = Vector3(0, 0.7, 0)
	sparkle.amount = 6
	sparkle.lifetime = 1.4
	sparkle.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	sparkle.emission_box_extents = Vector3(0.6, 0.3, 0.4)
	sparkle.direction = Vector3.UP
	sparkle.spread = 20.0
	sparkle.gravity = Vector3(0, 0.4, 0)
	sparkle.initial_velocity_min = 0.2
	sparkle.initial_velocity_max = 0.5
	var dot := SphereMesh.new()
	dot.radius = 0.05
	dot.height = 0.1
	dot.radial_segments = 4
	dot.rings = 2
	var glint := StandardMaterial3D.new()
	glint.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	glint.albedo_color = Color(1.0, 0.9, 0.5)
	dot.material = glint
	sparkle.mesh = dot
	node.add_child(sparkle)
	node.set_meta("lid", hinge)
	node.set_meta("sparkle", sparkle)
	items.append({"kind": "chest", "at": at, "node": node, "used": false})
	arena.obstacles.append([at, 0.5])


func _open_chest(item: Dictionary) -> void:
	var node: Node3D = item["node"]
	var hinge: Node3D = node.get_meta("lid")
	var tween := hinge.create_tween()
	tween.tween_property(hinge, "rotation:x", -1.9, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	(node.get_meta("sparkle") as CPUParticles3D).emitting = false
	Fx.play("coin", 0.05, -2.0)
	var at: Vector3 = item["at"] + Vector3(0, 0, 0.8)
	for i in 5:
		room._drop(at, true)
	for i in 3:
		room._drop(at, false)
	var text := "Treasure! A baul full of ginto"
	if randf() < 0.3:
		Run3D.rerolls += 1
		text += "  -  +1 reroll"
	room.banner(text, 2.2)
	room._ring_flash(item["at"], 2.0, Color(1.0, 0.85, 0.35))

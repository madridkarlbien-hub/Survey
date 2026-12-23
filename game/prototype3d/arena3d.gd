# Author: Karl Bien Madrid
class_name Arena3D
extends Node3D
## The painted arena of a 3D room: night sky, fog and moonlight tinted per act,
## a ground with a carved stone circle and Baybayin glyphs, braziers, a ring
## of forest (trees, coconut palms, banana plants), rocks, grass and fireflies.
## Each room uses its own seed, so the layout changes every time. Also keeps
## actors inside the arena and dissolves trees that would hide the hero.

const GLYPHS := "ᜀᜁᜂᜃᜄᜅᜆᜇᜈᜉᜊᜋᜌᜎᜏᜐᜑ"

var ARENA_RADIUS := 17.0
var obstacles: Array = [] # [Vector3 center, float radius]
var palette: Dictionary
var camera: Camera3D
var hero: Node3D
var room_seed := 7
var pillars := 0
var _trees: Array = [] # [position, leaf material, current fade, outline pass]


func build(act_data: Dictionary, new_seed: int, radius: float, new_pillars: int) -> void:
	palette = act_data
	room_seed = new_seed
	ARENA_RADIUS = radius
	pillars = new_pillars
	_build_environment()
	_build_ground()
	_build_props()


func _process(delta: float) -> void:
	if camera and hero:
		_cut_away_trees(delta)
	var t := Time.get_ticks_msec() * 0.009
	for light: OmniLight3D in get_tree().get_nodes_in_group("flicker"):
		var f: float = light.get_meta("flicker") + t
		light.light_energy = 1.5 + sin(f) * 0.15 + sin(f * 2.7) * 0.1


func leaf(c: Color) -> Color:
	var m: Color = palette.get("leaf", Color(1, 1, 1))
	return Color(c.r * m.r, c.g * m.g, c.b * m.b, c.a)


func _build_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = palette["sky"]
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = palette["ambient"]
	env.ambient_light_energy = 0.42
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.05
	env.glow_enabled = true
	env.glow_intensity = 0.7
	env.glow_bloom = 0.08
	env.fog_enabled = true
	env.fog_light_color = palette["fog"]
	env.fog_density = 0.024
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.0
	env.adjustment_contrast = 1.08
	var world := WorldEnvironment.new()
	world.environment = env
	add_child(world)
	var moon := DirectionalLight3D.new()
	moon.light_color = Color(1.0, 0.9, 0.78)
	moon.light_energy = 1.05
	moon.rotation_degrees = Vector3(-58, 38, 0)
	moon.shadow_enabled = true
	moon.shadow_blur = 1.5
	moon.directional_shadow_max_distance = 45.0
	add_child(moon)


func _build_ground() -> void:
	var ground := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(90, 90)
	plane.subdivide_width = 4
	plane.subdivide_depth = 4
	ground.mesh = plane
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://prototype3d/ground.gdshader")
	mat.set_shader_parameter("grass_a", palette["grass_a"])
	mat.set_shader_parameter("grass_b", palette["grass_b"])
	ground.material_override = mat
	add_child(ground)
	# Baybayin glyphs carved around the stone circle, glowing faintly.
	var count := 24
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
		glyph.position = Vector3(cos(angle), 0.02, sin(angle)) * 5.6
		glyph.rotation = Vector3(-PI / 2.0, -angle - PI / 2.0, 0)
		add_child(glyph)
	# Four braziers with flickering firelight.
	for i in 4:
		var angle := TAU * i / 4.0 + PI / 4.0
		_brazier(Vector3(cos(angle), 0, sin(angle)) * 7.4)


func _brazier(at: Vector3) -> void:
	var post := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.28
	cyl.bottom_radius = 0.38
	cyl.height = 1.1
	post.mesh = cyl
	post.material_override = Look3D.flat(Color(0.35, 0.32, 0.3))
	post.position = at + Vector3(0, 0.55, 0)
	add_child(post)
	var bowl := MeshInstance3D.new()
	var bowl_mesh := CylinderMesh.new()
	bowl_mesh.top_radius = 0.5
	bowl_mesh.bottom_radius = 0.3
	bowl_mesh.height = 0.3
	bowl.mesh = bowl_mesh
	bowl.material_override = Look3D.flat(Color(0.75, 0.55, 0.25), 0.03, 0.5)
	bowl.position = at + Vector3(0, 1.2, 0)
	add_child(bowl)
	var fire := CPUParticles3D.new()
	fire.position = at + Vector3(0, 1.35, 0)
	fire.amount = 24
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
	light.omni_range = 7.0
	light.position = at + Vector3(0, 1.8, 0)
	light.set_meta("flicker", randf() * 10.0)
	light.add_to_group("flicker")
	add_child(light)
	obstacles.append([at, 0.5])


func _build_props() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = room_seed
	# A ring of trees forms the edge of the clearing, a few stand inside.
	for i in 36:
		var angle := TAU * i / 36.0 + rng.randf_range(-0.05, 0.05)
		var dist := ARENA_RADIUS + rng.randf_range(2.5, 5.5)
		_tree(Vector3(cos(angle), 0, sin(angle)) * dist, rng.randf_range(1.0, 1.6), rng)
	for i in 30:
		var angle := rng.randf() * TAU
		var dist := ARENA_RADIUS + rng.randf_range(4.0, 12.0)
		_tree(Vector3(cos(angle), 0, sin(angle)) * dist, rng.randf_range(1.2, 1.9), rng)
	for i in 6:
		var angle := TAU * i / 6.0 + 0.4
		var spot := Vector3(cos(angle), 0, sin(angle)) * rng.randf_range(10.0, 13.5)
		if i % 2 == 0:
			_palm(spot, rng.randf_range(4.5, 6.0), rng)
			obstacles.append([spot, 0.45])
		else:
			_banana(spot, rng)
			obstacles.append([spot, 0.4])
	# Palms and banana plants mixed into the forest edge.
	for i in 22:
		var angle := rng.randf() * TAU
		var spot := Vector3(cos(angle), 0, sin(angle)) * (ARENA_RADIUS + rng.randf_range(1.0, 3.0))
		if rng.randf() < 0.55:
			_palm(spot, rng.randf_range(5.0, 7.5), rng)
		else:
			_banana(spot, rng)
	_fireflies()
	for i in 18:
		var angle := rng.randf() * TAU
		var spot := Vector3(cos(angle), 0, sin(angle)) * rng.randf_range(8.5, ARENA_RADIUS - 1.0)
		var size := rng.randf_range(0.4, 1.0)
		_rock(spot, size, rng)
		if size > 0.7:
			obstacles.append([spot, size * 0.8])
	# Carved stone pillars inside some rooms: cover to dodge around.
	for i in pillars:
		var angle := TAU * i / maxf(pillars, 1) + rng.randf_range(-0.3, 0.3)
		var spot := Vector3(cos(angle), 0, sin(angle)) * rng.randf_range(4.5, ARENA_RADIUS - 5.0)
		_pillar(spot, rng)
	_grass(rng)


func _pillar(at: Vector3, rng: RandomNumberGenerator) -> void:
	var stone := Look3D.flat(Color(0.42, 0.4, 0.38), 0.04)
	var height := rng.randf_range(2.0, 3.2)
	var shaft := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.55
	cyl.bottom_radius = 0.7
	cyl.height = height
	cyl.radial_segments = 8
	shaft.mesh = cyl
	shaft.material_override = stone
	shaft.position = at + Vector3(0, height / 2.0, 0)
	shaft.rotation.z = rng.randf_range(-0.06, 0.06)
	add_child(shaft)
	var band := MeshInstance3D.new()
	var band_mesh := CylinderMesh.new()
	band_mesh.top_radius = 0.66
	band_mesh.bottom_radius = 0.66
	band_mesh.height = 0.18
	band_mesh.radial_segments = 8
	band.mesh = band_mesh
	band.material_override = Look3D.flat(Color(0.75, 0.55, 0.25), 0.02, 0.5)
	band.position = at + Vector3(0, height * 0.7, 0)
	add_child(band)
	var glyph := Label3D.new()
	glyph.text = GLYPHS[rng.randi() % GLYPHS.length()]
	glyph.font = preload("res://fonts/NotoSansTagalog-Regular.ttf")
	glyph.font_size = 96
	glyph.pixel_size = 0.005
	glyph.modulate = Color(1.0, 0.75, 0.4, 0.9)
	glyph.shaded = false
	glyph.billboard = BaseMaterial3D.BILLBOARD_FIXED_Y
	glyph.position = at + Vector3(0, height * 0.45, 0)
	add_child(glyph)
	obstacles.append([at, 0.75])


func _tree(at: Vector3, size: float, rng: RandomNumberGenerator) -> void:
	var trunk := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.22 * size
	cyl.bottom_radius = 0.38 * size
	cyl.height = 2.4 * size
	cyl.radial_segments = 7
	trunk.mesh = cyl
	var trunk_mat := Look3D.flat(Color(0.26, 0.18, 0.14), 0.04)
	trunk_mat.set_shader_parameter("burn_edge", false)
	trunk.material_override = trunk_mat
	var parts: Array[MeshInstance3D] = []
	trunk.position = at + Vector3(0, 1.2 * size, 0)
	add_child(trunk)
	var leaf_color := leaf(Color(0.09, 0.2, 0.17).lerp(Color(0.17, 0.3, 0.17), rng.randf()))
	var leaf_mat := Look3D.flat(leaf_color, 0.05, 0.3)
	leaf_mat.set_shader_parameter("burn_edge", false)
	for k in 4:
		var blob := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		var r := rng.randf_range(0.9, 1.4) * size
		sphere.radius = r
		sphere.height = r * 1.7
		sphere.radial_segments = 10
		sphere.rings = 6
		blob.mesh = sphere
		blob.material_override = leaf_mat
		parts.append(blob)
		var offset := Vector3(rng.randf_range(-0.7, 0.7), 0, rng.randf_range(-0.7, 0.7)) * size
		blob.position = at + offset + Vector3(0, (2.5 + k * 0.45) * size, 0)
		add_child(blob)
	_trees.append([at, leaf_mat, 0.0, leaf_mat.next_pass, trunk_mat, trunk_mat.next_pass])


## A coconut palm: a leaning, segmented trunk and a crown of arching fronds.


## A coconut palm: a leaning, segmented trunk and a crown of arching fronds.
func _palm(at: Vector3, height: float, rng: RandomNumberGenerator) -> void:
	var lean := Vector3(rng.randf_range(-1, 1), 0, rng.randf_range(-1, 1)).normalized() * rng.randf_range(0.4, 1.2)
	var trunk_mat := Look3D.flat(Color(0.42, 0.33, 0.24), 0.03)
	trunk_mat.set_shader_parameter("burn_edge", false)
	var segments := 7
	var top := at
	for k in segments:
		var t := float(k) / segments
		var seg := MeshInstance3D.new()
		var cyl := CylinderMesh.new()
		cyl.top_radius = 0.17
		cyl.bottom_radius = 0.22 if k > 0 else 0.3
		cyl.height = height / segments * 1.05
		cyl.radial_segments = 7
		cyl.rings = 1
		seg.mesh = cyl
		seg.material_override = trunk_mat
		var p0 := at + lean * t * t + Vector3.UP * height * t
		var p1 := at + lean * (t + 1.0 / segments) * (t + 1.0 / segments) + Vector3.UP * height * (t + 1.0 / segments)
		seg.position = (p0 + p1) / 2.0
		var axis := (p1 - p0).normalized()
		var side := axis.cross(Vector3.UP)
		if side.length() > 0.001:
			seg.basis = Basis(side.normalized(), -acos(clampf(axis.dot(Vector3.UP), -1.0, 1.0)))
		add_child(seg)
		top = p1
	var leaf_mat := Look3D.leaf(leaf(Color(0.2, 0.36, 0.16).lerp(Color(0.3, 0.42, 0.18), rng.randf())))
	var frond := Look3D.frond_mesh(2.8, 0.38, 0.5, 1.6, true)
	for k in 9:
		var leaf := MeshInstance3D.new()
		leaf.mesh = frond
		leaf.material_override = leaf_mat
		leaf.position = top
		leaf.rotation = Vector3(0, TAU * k / 9.0 + rng.randf_range(-0.2, 0.2), rng.randf_range(-0.15, 0.25))
		add_child(leaf)
	for k in 3:
		var nut := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radius = 0.16
		sphere.height = 0.3
		sphere.radial_segments = 8
		sphere.rings = 4
		nut.mesh = sphere
		nut.material_override = Look3D.flat(Color(0.35, 0.25, 0.12), 0.02)
		nut.position = top + Vector3(cos(k * 2.1), -0.25, sin(k * 2.1)) * 0.22
		add_child(nut)
	_trees.append([Vector3(top.x, 0, top.z), leaf_mat, 0.0, null, trunk_mat, trunk_mat.next_pass])


## A banana plant: a short stem with broad, ragged leaves.


## A banana plant: a short stem with broad, ragged leaves.
func _banana(at: Vector3, rng: RandomNumberGenerator) -> void:
	var stem := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.12
	cyl.bottom_radius = 0.2
	cyl.height = 1.6
	cyl.radial_segments = 7
	stem.mesh = cyl
	var stem_mat := Look3D.flat(Color(0.3, 0.38, 0.18), 0.03)
	stem_mat.set_shader_parameter("burn_edge", false)
	stem.material_override = stem_mat
	stem.position = at + Vector3(0, 0.8, 0)
	add_child(stem)
	var leaf_mat := Look3D.leaf(leaf(Color(0.24, 0.45, 0.18).lerp(Color(0.32, 0.5, 0.2), rng.randf())))
	for k in 6:
		var leaf := MeshInstance3D.new()
		leaf.mesh = Look3D.frond_mesh(rng.randf_range(1.6, 2.2), 0.42, 0.9, 1.1, false)
		leaf.material_override = leaf_mat
		leaf.position = at + Vector3(0, 1.4 + rng.randf() * 0.3, 0)
		leaf.rotation = Vector3(0, TAU * k / 6.0 + rng.randf_range(-0.3, 0.3), rng.randf_range(0.1, 0.5))
		add_child(leaf)
	_trees.append([at, leaf_mat, 0.0, null, stem_mat, stem_mat.next_pass])


func _fireflies() -> void:
	var flies := CPUParticles3D.new()
	flies.amount = 60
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


func _rock(at: Vector3, size: float, rng: RandomNumberGenerator) -> void:
	var rock := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = size
	sphere.height = size * 1.3
	sphere.radial_segments = 6
	sphere.rings = 3
	rock.mesh = sphere
	rock.material_override = Look3D.flat(Color(0.42, 0.42, 0.4).lerp(Color(0.5, 0.48, 0.42), rng.randf()), 0.035)
	rock.position = at + Vector3(0, size * 0.25, 0)
	rock.rotation.y = rng.randf() * TAU
	add_child(rock)


func _grass(rng: RandomNumberGenerator) -> void:
	var blade := PrismMesh.new()
	blade.size = Vector3(0.08, 0.35, 0.04)
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.albedo_color = Color.WHITE
	blade.material = mat
	var multi := MultiMesh.new()
	multi.transform_format = MultiMesh.TRANSFORM_3D
	multi.use_colors = true
	multi.mesh = blade
	multi.instance_count = 1400
	for i in multi.instance_count:
		var angle := rng.randf() * TAU
		var dist := sqrt(rng.randf()) * (ARENA_RADIUS + 3.0)
		if dist < 6.8:
			dist += 6.8
		var basis := Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(0.7, 1.5))
		basis = Basis(Vector3(1, 0, 0), rng.randf_range(-0.25, 0.25)) * basis
		multi.set_instance_transform(i, Transform3D(basis, Vector3(cos(angle), 0.15, sin(angle)) * Vector3(dist, 1, dist)))
		multi.set_instance_color(i, Color(0.14, 0.27, 0.17).lerp(Color(0.26, 0.38, 0.2), rng.randf()))
	var node := MultiMeshInstance3D.new()
	node.multimesh = multi
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)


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
		if gap.length() < min_gap:
			at = center + gap.normalized() * min_gap
			at.y = 0.0
	return at


## A push away from crowded neighbours, so enemies surround instead of stacking.


## Trees between the camera and the hero melt away (like Hades' cutaways).
func _cut_away_trees(delta: float) -> void:
	var hero_screen := camera.unproject_position(hero.global_position + Vector3.UP)
	for tree in _trees:
		var spot: Vector3 = tree[0]
		var canopy_screen := camera.unproject_position(spot + Vector3.UP * 3.0)
		var in_front := spot.z > hero.global_position.z - 3.0
		var offset := canopy_screen - hero_screen
		var close := offset.length() < 210.0 or (offset.y > -50.0 and absf(offset.x) < 360.0)
		var target := 0.85 if in_front and close else 0.0
		var fade: float = move_toward(tree[2], target, delta * 3.0)
		if fade != tree[2]:
			tree[2] = fade
			(tree[1] as ShaderMaterial).set_shader_parameter("dissolve", fade)
			# The ink outline would show as a dark shell, so drop it while faded.
			(tree[1] as ShaderMaterial).next_pass = null if fade > 0.05 else tree[3]
			if tree.size() > 4:
				(tree[4] as ShaderMaterial).set_shader_parameter("dissolve", fade)
				(tree[4] as ShaderMaterial).next_pass = null if fade > 0.05 else tree[5]

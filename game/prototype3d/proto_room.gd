# Author: Karl Bien Madrid
extends Node3D
## The 3D test room: a painted forest clearing at night with a carved stone
## circle, an angled top-down camera, an animated hero and endless waves of
## corrupted creatures. A look-and-feel test before converting the game.

const ARENA_RADIUS := 17.0
const RING := preload("res://prototype3d/ring.gdshader")
const TITLE_SCENE := "res://scenes/ui/title_screen.tscn"
const GLYPHS := "ᜀᜁᜂᜃᜄᜅᜆᜇᜈᜉᜊᜋᜌᜎᜏᜐᜑ"

var hero: Hero3D
var enemies: Array[Corrupted3D] = []
var obstacles: Array = [] # [Vector3 center, float radius]
var time_alive := 0.0
var _camera: Camera3D
var _shake := 0.0
var _spawn_left := 1.5
var _pack_left := 25.0
var _wisps: Array[Node3D] = []
var _trees: Array = [] # [position, leaf material, current fade]
var _hud: Control
var _banner: Label
var _banner_left := 0.0
var _over := false
var _hint_left := 9.0
var _font: Font = preload("res://fonts/AlegreyaSC-Bold.ttf")
var _num_font: Font = preload("res://fonts/AlegreyaSans-Bold.ttf")


func _ready() -> void:
	randomize()
	_build_environment()
	_build_ground()
	_build_props()
	hero = Hero3D.new()
	hero.room = self
	add_child(hero)
	hero.died.connect(_on_hero_died)
	_camera = Camera3D.new()
	_camera.fov = 34.0
	add_child(_camera)
	_camera.current = true
	_place_camera(1.0)
	_build_hud()
	banner("Test room: 3D look", 3.0)


# --- World -------------------------------------------------------------------

func _build_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.03, 0.05, 0.07)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.3, 0.32, 0.6)
	env.ambient_light_energy = 0.42
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.05
	env.glow_enabled = true
	env.glow_intensity = 0.7
	env.glow_bloom = 0.08
	env.fog_enabled = true
	env.fog_light_color = Color(0.06, 0.1, 0.12)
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
	rng.seed = 7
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
	_grass(rng)


func _tree(at: Vector3, size: float, rng: RandomNumberGenerator) -> void:
	var trunk := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.22 * size
	cyl.bottom_radius = 0.38 * size
	cyl.height = 2.4 * size
	cyl.radial_segments = 7
	trunk.mesh = cyl
	trunk.material_override = Look3D.flat(Color(0.26, 0.18, 0.14), 0.04)
	var parts: Array[MeshInstance3D] = []
	trunk.position = at + Vector3(0, 1.2 * size, 0)
	add_child(trunk)
	var leaf_color := Color(0.09, 0.2, 0.17).lerp(Color(0.17, 0.3, 0.17), rng.randf())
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
	_trees.append([at, leaf_mat, 0.0, leaf_mat.next_pass])


## A coconut palm: a leaning, segmented trunk and a crown of arching fronds.
func _palm(at: Vector3, height: float, rng: RandomNumberGenerator) -> void:
	var lean := Vector3(rng.randf_range(-1, 1), 0, rng.randf_range(-1, 1)).normalized() * rng.randf_range(0.4, 1.2)
	var trunk_mat := Look3D.flat(Color(0.42, 0.33, 0.24), 0.03)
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
	var leaf_mat := Look3D.leaf(Color(0.2, 0.36, 0.16).lerp(Color(0.3, 0.42, 0.18), rng.randf()))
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
	_trees.append([Vector3(top.x, 0, top.z), leaf_mat, 0.0, null])


## A banana plant: a short stem with broad, ragged leaves.
func _banana(at: Vector3, rng: RandomNumberGenerator) -> void:
	var stem := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.12
	cyl.bottom_radius = 0.2
	cyl.height = 1.6
	cyl.radial_segments = 7
	stem.mesh = cyl
	stem.material_override = Look3D.flat(Color(0.3, 0.38, 0.18), 0.03)
	stem.position = at + Vector3(0, 0.8, 0)
	add_child(stem)
	var leaf_mat := Look3D.leaf(Color(0.24, 0.45, 0.18).lerp(Color(0.32, 0.5, 0.2), rng.randf()))
	for k in 6:
		var leaf := MeshInstance3D.new()
		leaf.mesh = Look3D.frond_mesh(rng.randf_range(1.6, 2.2), 0.42, 0.9, 1.1, false)
		leaf.material_override = leaf_mat
		leaf.position = at + Vector3(0, 1.4 + rng.randf() * 0.3, 0)
		leaf.rotation = Vector3(0, TAU * k / 6.0 + rng.randf_range(-0.3, 0.3), rng.randf_range(0.1, 0.5))
		add_child(leaf)
	_trees.append([at, leaf_mat, 0.0, null])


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


# --- Running the fight -------------------------------------------------------

func _process(delta: float) -> void:
	if not _over:
		time_alive += delta
		_spawn(delta)
	_update_wisps(delta)
	_place_camera(delta)
	_cut_away_trees(delta)
	for light: OmniLight3D in get_tree().get_nodes_in_group("flicker"):
		var t: float = light.get_meta("flicker") + time_alive * 9.0
		light.light_energy = 1.5 + sin(t) * 0.15 + sin(t * 2.7) * 0.1
	_banner_left -= delta
	_banner.modulate.a = clampf(_banner_left * 2.0, 0.0, 1.0)
	_hint_left -= delta
	_hud.queue_redraw()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("pause"):
		get_tree().change_scene_to_file(TITLE_SCENE)
	elif _over and event is InputEventKey and event.pressed and (event as InputEventKey).keycode == KEY_R:
		get_tree().reload_current_scene()


func _spawn(delta: float) -> void:
	_spawn_left -= delta
	_pack_left -= delta
	var limit := mini(14 + int(time_alive * 0.4), 48)
	if _spawn_left <= 0.0:
		_spawn_left = maxf(0.28, 1.1 - time_alive * 0.01)
		if enemies.size() < limit:
			var count := 1 + int(time_alive / 30.0)
			for i in count:
				_spawn_enemy(false)
	if _pack_left <= 0.0:
		_pack_left = 22.0
		for i in 1 + int(time_alive / 60.0):
			_spawn_enemy(true)
		banner("A corrupted brute rises!", 2.0)


func _spawn_enemy(big: bool) -> void:
	var enemy := Corrupted3D.new()
	enemy.setup(big)
	enemy.room = self
	enemy.hero = hero
	var angle := randf() * TAU
	var dist := randf_range(7.0, 11.0)
	var spot := hero.global_position + Vector3(cos(angle), 0, sin(angle)) * dist
	enemy.position = keep_inside(spot, 0.6)
	add_child(enemy)
	enemies.append(enemy)


func on_enemy_died(enemy: Corrupted3D) -> void:
	enemies.erase(enemy)
	hero.kills += 1
	hero.special_meter = minf(1.0, hero.special_meter + (0.12 if enemy.big else 0.04))
	for i in (4 if enemy.big else 1):
		_drop_wisp(enemy.global_position + Vector3(randf_range(-0.4, 0.4), 0, randf_range(-0.4, 0.4)))


func _on_hero_died() -> void:
	_over = true
	banner("Defeated after %d:%02d with %d kills - press R to try again, Esc for the title" % [int(time_alive) / 60, int(time_alive) % 60, hero.kills], 999.0)


## Hit every enemy within reach, with a ring on the ground.
func shockwave(at: Vector3, reach: float, damage: float, color: Color, big_ring: bool) -> void:
	var ring := _ring(at, reach, color)
	var tween := ring.create_tween()
	var mat := ring.material_override as ShaderMaterial
	tween.tween_method(func(v: float) -> void: mat.set_shader_parameter("progress", v), 0.1, 1.0, 0.28 if big_ring else 0.18).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	tween.parallel().tween_method(func(v: float) -> void: mat.set_shader_parameter("alpha", v), 1.0, 0.0, 0.4 if big_ring else 0.25)
	tween.tween_callback(ring.queue_free)
	if big_ring:
		_dust(at, reach, color)
		shake(0.12)
	var hit := false
	for enemy in enemies.duplicate():
		var offset: Vector3 = enemy.global_position - at
		offset.y = 0.0
		if offset.length() <= reach + enemy.radius:
			var push: Vector3 = offset.normalized() * (5.0 if big_ring else 2.5)
			enemy.take_hit(damage, push)
			damage_number(enemy.global_position + Vector3.UP * (2.8 if enemy.big else 2.1), int(damage), Color(1.0, 0.9, 0.6))
			hit = true
	if hit and big_ring:
		_hitstop()


func _ring(at: Vector3, reach: float, color: Color) -> MeshInstance3D:
	var ring := MeshInstance3D.new()
	var quad := PlaneMesh.new()
	quad.size = Vector2.ONE * reach * 2.2
	ring.mesh = quad
	var mat := ShaderMaterial.new()
	mat.shader = RING
	mat.set_shader_parameter("color", color)
	ring.material_override = mat
	ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ring.position = at + Vector3(0, 0.06, 0)
	add_child(ring)
	return ring


## A red warning disc under an enemy that is about to strike.
func telegraph(enemy: Node3D, reach: float) -> MeshInstance3D:
	var ring := _ring(Vector3.ZERO, reach, Color(1.0, 0.12, 0.15))
	ring.reparent(enemy, false)
	ring.position = Vector3(0, 0.07, 0)
	var mat := ring.material_override as ShaderMaterial
	mat.set_shader_parameter("fill", 0.35)
	mat.set_shader_parameter("thickness", 0.06)
	mat.set_shader_parameter("alpha", 0.8)
	return ring


func _dust(at: Vector3, reach: float, color: Color) -> void:
	var dust := CPUParticles3D.new()
	dust.position = at + Vector3(0, 0.2, 0)
	dust.one_shot = true
	dust.emitting = true
	dust.amount = 28
	dust.lifetime = 0.6
	dust.explosiveness = 1.0
	dust.direction = Vector3(0, 0.3, 0)
	dust.spread = 180.0
	dust.flatness = 0.8
	dust.initial_velocity_min = reach * 2.0
	dust.initial_velocity_max = reach * 3.0
	dust.damping_min = reach * 4.0
	dust.damping_max = reach * 5.0
	dust.gravity = Vector3(0, -2, 0)
	var puff := SphereMesh.new()
	puff.radius = 0.12
	puff.height = 0.24
	puff.radial_segments = 6
	puff.rings = 3
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.vertex_color_use_as_albedo = true
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	puff.material = mat
	dust.mesh = puff
	var ramp := Gradient.new()
	ramp.set_color(0, Color(color.lightened(0.3), 0.9))
	ramp.set_color(1, Color(0.6, 0.55, 0.45, 0.0))
	dust.color_ramp = ramp
	add_child(dust)
	get_tree().create_timer(1.0).timeout.connect(dust.queue_free)


func dash_puff(at: Vector3) -> void:
	_dust(at, 1.0, Color(0.85, 0.8, 0.7))


func _hitstop() -> void:
	Engine.time_scale = 0.08
	await get_tree().create_timer(0.045, true, false, true).timeout
	Engine.time_scale = 1.0


func _drop_wisp(at: Vector3) -> void:
	var wisp := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = 0.14
	sphere.height = 0.28
	sphere.radial_segments = 8
	sphere.rings = 4
	wisp.mesh = sphere
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(0.5, 0.95, 1.0)
	mat.emission_enabled = true
	mat.emission = Color(0.4, 0.9, 1.0)
	mat.emission_energy_multiplier = 2.5
	wisp.material_override = mat
	wisp.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	wisp.position = at + Vector3(0, 0.6, 0)
	wisp.set_meta("t", randf() * TAU)
	wisp.set_meta("fly", false)
	add_child(wisp)
	_wisps.append(wisp)


func _update_wisps(delta: float) -> void:
	for wisp in _wisps.duplicate():
		var t: float = wisp.get_meta("t") + delta * 3.0
		wisp.set_meta("t", t)
		var to_hero: Vector3 = hero.global_position + Vector3.UP * 1.0 - wisp.position
		if to_hero.length() < 3.2 or wisp.get_meta("fly"):
			wisp.set_meta("fly", true)
			wisp.position += to_hero.normalized() * minf(to_hero.length(), delta * 14.0)
			if to_hero.length() < 0.5:
				_wisps.erase(wisp)
				wisp.queue_free()
				if not hero.dead:
					hero.gain_xp(1)
		else:
			wisp.position.y = 0.6 + sin(t) * 0.12


# --- Helpers used by actors --------------------------------------------------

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
func separation(enemy: Corrupted3D) -> Vector3:
	var push := Vector3.ZERO
	for other in enemies:
		if other == enemy or other.dead:
			continue
		var gap := enemy.global_position - other.global_position
		var min_gap := enemy.radius + other.radius + 0.15
		var d := gap.length()
		if d < min_gap and d > 0.001:
			push += gap / d * (min_gap - d) / min_gap
	return push


## Trees between the camera and the hero melt away (like Hades' cutaways).
func _cut_away_trees(delta: float) -> void:
	var hero_screen := _camera.unproject_position(hero.global_position + Vector3.UP)
	for tree in _trees:
		var spot: Vector3 = tree[0]
		var canopy_screen := _camera.unproject_position(spot + Vector3.UP * 3.0)
		var in_front := spot.z > hero.global_position.z - 3.0
		var offset := canopy_screen - hero_screen
		var close := offset.length() < 280.0 or (offset.y > -60.0 and absf(offset.x) < 520.0)
		var target := 0.85 if in_front and close else 0.0
		var fade: float = move_toward(tree[2], target, delta * 3.0)
		if fade != tree[2]:
			tree[2] = fade
			(tree[1] as ShaderMaterial).set_shader_parameter("dissolve", fade)
			# The ink outline would show as a dark shell, so drop it while faded.
			(tree[1] as ShaderMaterial).next_pass = null if fade > 0.05 else tree[3]


func shake(amount: float) -> void:
	_shake = maxf(_shake, amount)


func _place_camera(delta: float) -> void:
	if hero == null:
		return
	var target := hero.global_position + Vector3(0, 15.5, 10.5)
	_camera.global_position = _camera.global_position.lerp(target, minf(1.0, delta * 6.0))
	_shake = maxf(0.0, _shake - delta * 1.5)
	var jitter := Vector3(randf_range(-1, 1), randf_range(-1, 1), 0) * _shake * 0.5
	_camera.look_at_from_position(_camera.global_position + jitter, _camera.global_position + jitter + Vector3(0, -15.5, -10.5), Vector3.UP)


func damage_number(at: Vector3, amount: int, color: Color) -> void:
	var label := Label3D.new()
	label.text = str(amount)
	label.font = _num_font
	label.font_size = 64
	label.outline_size = 14
	label.outline_modulate = Color(0, 0, 0, 0.85)
	label.modulate = color
	label.pixel_size = 0.008
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.no_depth_test = true
	label.position = at + Vector3(randf_range(-0.3, 0.3), 0, 0)
	add_child(label)
	var tween := label.create_tween()
	tween.tween_property(label, "position:y", at.y + 1.0, 0.6).set_ease(Tween.EASE_OUT)
	tween.parallel().tween_property(label, "modulate:a", 0.0, 0.6).set_delay(0.25)
	tween.tween_callback(label.queue_free)


func banner(text: String, seconds := 2.5) -> void:
	_banner.text = text
	_banner_left = seconds


# --- HUD ---------------------------------------------------------------------

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	_hud = Control.new()
	_hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud.draw.connect(_draw_hud)
	layer.add_child(_hud)
	_banner = Label.new()
	_banner.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	_banner.offset_top = 120
	_banner.offset_left = -500
	_banner.offset_right = 500
	_banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_banner.add_theme_font_override("font", _font)
	_banner.add_theme_font_size_override("font_size", 30)
	_banner.add_theme_color_override("font_color", Color(1.0, 0.88, 0.6))
	_banner.add_theme_color_override("font_outline_color", Color(0, 0, 0))
	_banner.add_theme_constant_override("outline_size", 8)
	layer.add_child(_banner)


func _draw_hud() -> void:
	var view := _hud.get_viewport_rect().size
	var gold := Color(0.86, 0.68, 0.36)
	var ink := Color(0.06, 0.04, 0.08, 0.9)
	# Bottom left: HP bar, dash pips, special meter.
	var bar := Rect2(24, view.y - 58, 300, 22)
	_hud.draw_rect(bar.grow(4), ink)
	_hud.draw_rect(bar.grow(4), gold, false, 1.5)
	_hud.draw_rect(Rect2(bar.position, Vector2(bar.size.x * hero.health / hero.max_health, bar.size.y)), Color(0.86, 0.18, 0.22))
	_hud.draw_rect(Rect2(bar.position, Vector2(bar.size.x * hero.health / hero.max_health, 6)), Color(1, 1, 1, 0.18))
	var hp_text := "%d / %d" % [int(hero.health), int(hero.max_health)]
	_hud.draw_string(_num_font, bar.position + Vector2(0, 17), hp_text, HORIZONTAL_ALIGNMENT_CENTER, bar.size.x, 16, Color(1, 0.95, 0.9))
	_hud.draw_string(_font, Vector2(24, view.y - 70), "TIKBALANG (stand-in)", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, gold)
	for i in hero.max_dash_charges:
		var c := Vector2(340 + i * 22, view.y - 47)
		var pts := PackedVector2Array([c + Vector2(0, -8), c + Vector2(7, 0), c + Vector2(0, 8), c + Vector2(-7, 0)])
		_hud.draw_colored_polygon(pts, Color(0.55, 0.85, 1.0) if i < hero.dash_charges else Color(0.2, 0.25, 0.3))
	var meter := Rect2(24, view.y - 26, 300, 8)
	_hud.draw_rect(meter.grow(2), ink)
	var full := hero.special_meter >= 1.0
	var pulse := 0.7 + 0.3 * sin(time_alive * 8.0) if full else 1.0
	_hud.draw_rect(Rect2(meter.position, Vector2(meter.size.x * hero.special_meter, meter.size.y)), Color(1.0, 0.7, 0.25) * pulse)
	if full:
		_hud.draw_string(_font, Vector2(332, view.y - 17), "Q: STAMPEDE", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(1.0, 0.8, 0.4))
	# Top left: level and XP.
	_hud.draw_string(_font, Vector2(24, 36), "Level %d" % hero.level, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color(1.0, 0.88, 0.6))
	var xp_bar := Rect2(24, 46, 220, 8)
	_hud.draw_rect(xp_bar.grow(2), ink)
	_hud.draw_rect(Rect2(xp_bar.position, Vector2(xp_bar.size.x * float(hero.xp) / hero.xp_needed, xp_bar.size.y)), Color(0.45, 0.85, 1.0))
	# Top centre: time and kills.
	var stats := "%d:%02d    %d slain" % [int(time_alive) / 60, int(time_alive) % 60, hero.kills]
	_hud.draw_string(_font, Vector2(0, 36), stats, HORIZONTAL_ALIGNMENT_CENTER, view.x, 24, Color(1.0, 0.88, 0.6))
	if _hint_left > 0.0:
		var hint := "WASD / arrows: move    Space: dash    Q: special    Esc: back to title"
		_hud.draw_string(_font, Vector2(0, view.y - 90), hint, HORIZONTAL_ALIGNMENT_CENTER, view.x, 18, Color(1, 0.95, 0.85, clampf(_hint_left, 0.0, 1.0)))
	_hud.draw_string(_num_font, Vector2(view.x - 330, view.y - 14), "Stand-in 3D characters: KayKit by Kay Lousberg (CC0)", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(1, 1, 1, 0.45))

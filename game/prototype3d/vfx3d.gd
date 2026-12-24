# Author: Karl Bien Madrid
class_name VFX3D
extends Node3D
## Combat juice and atmosphere for the 3D run, owned by the room.
## - Hits: a star flash, sparks thrown along the hit, a crimson corruption
##   splash, a squash on the foe, a popping damage number per element.
## - Deaths: crimson embers and dark smoke before the dissolve; champions and
##   bosses add a shockwave, a burst of light, hit-stop and a slow-mo beat.
## - Pickups: glowing wisps and glinting ginto that leave a trail when they fly.
## - Hero: dash afterimages, level-up pillar, the special-ready sigil.
## - Atmosphere: moths, falling leaves, ground fog and moonlight shafts, tinted
##   per act.
## Every emitter is pooled and reused (no node churn, one shader compile each),
## counts are capped, and SaveData.low_effects cuts most of it.

const FLASH := preload("res://prototype3d/vfx_flash.gdshader")
const GLINT := preload("res://prototype3d/vfx_glint.gdshader")
const SPLAT := preload("res://prototype3d/vfx_splat.gdshader")
const PILLAR := preload("res://prototype3d/vfx_pillar.gdshader")
const GHOST := preload("res://prototype3d/vfx_ghost.gdshader")
const AURA := preload("res://prototype3d/vfx_aura.gdshader")
const FOG := preload("res://prototype3d/vfx_fog.gdshader")
const SHAFT := preload("res://prototype3d/vfx_shaft.gdshader")
const RING := preload("res://prototype3d/ring.gdshader")

const CRIMSON := Color(1.0, 0.12, 0.2)
const EMBER := Color(1.0, 0.35, 0.15)
const GOLD := Color(1.0, 0.76, 0.32)
const WISP := Color(0.5, 0.95, 1.0)
## Damage number colour per damage source ("element").
const ELEMENT := {
	"main": Color(1.0, 0.93, 0.82), "weapon": Color(0.95, 0.9, 1.0), "special": Color(1.0, 0.82, 0.45),
	"burn": Color(1.0, 0.55, 0.2), "chain": Color(1.0, 1.0, 0.55), "blast": Color(1.0, 0.62, 0.3),
	"riptide": Color(0.55, 0.85, 1.0), "relic": Color(1.0, 0.7, 0.95), "blocked": Color(0.6, 0.65, 0.75),
}
const MAX_LABELS := 40
const MAX_HIT_FX_PER_FRAME := 5

var room: Node3D
var low := false
var _soft_tex: GradientTexture2D
var _pools := {} # name -> [Array of CPUParticles3D, next index]
var _flashes: Array = [] # [MeshInstance3D, ShaderMaterial, age, life]
var _flash_next := 0
var _splats: Array = [] # [MeshInstance3D, ShaderMaterial, age, life]
var _splat_next := 0
var _labels: Array = [] # [Label3D, age, life, start, drift, big]
var _label_next := 0
var _fx: Array = [] # temporary things: [Node3D, age, life, Callable(node, k)]
var _lights: Array[OmniLight3D] = []
var _light_left: Array[float] = []
var _light_next := 0
var _hit_budget := 0
var _crit_cooldown := 0.0
var _slow_delay := 0.0
var _slow_left := 0.0
var _slow_total := 0.0
var _slow_scale := 1.0
var _aura: MeshInstance3D
var _aura_mat: ShaderMaterial
var _aura_motes: CPUParticles3D
var _aura_alpha := 0.0
var _wisp_mat: ShaderMaterial
var _coin_glint_mat: ShaderMaterial
var _coin_mesh: CylinderMesh
var _coin_mat: Material
var _glint_quad: QuadMesh
var _trail_proto: CPUParticles3D


static func create(owner_room: Node3D, act: Dictionary, radius: float) -> VFX3D:
	var vfx := VFX3D.new()
	vfx.room = owner_room
	owner_room.add_child(vfx)
	vfx.build_atmosphere(act, radius)
	return vfx


func _ready() -> void:
	# Time keeping (slow-mo) must run while the tree is paused by menus, so
	# this node always processes; its emitters still pause with the game.
	process_mode = Node.PROCESS_MODE_ALWAYS
	low = SaveData.low_effects
	_soft_tex = GradientTexture2D.new()
	_soft_tex.width = 64
	_soft_tex.height = 64
	_soft_tex.fill = GradientTexture2D.FILL_RADIAL
	_soft_tex.fill_from = Vector2(0.5, 0.5)
	_soft_tex.fill_to = Vector2(1.0, 0.5)
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 1, 1))
	g.add_point(0.35, Color(1, 1, 1, 0.6))
	g.set_color(g.get_point_count() - 1, Color(1, 1, 1, 0))
	_soft_tex.gradient = g
	_build_pools()
	_no_shadows()


func _exit_tree() -> void:
	Engine.time_scale = 1.0


## Effects never cast shadows (tiny particles make dark specks on the ground).
func _no_shadows() -> void:
	for child in get_children():
		if child is GeometryInstance3D:
			(child as GeometryInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func n(amount: int) -> int:
	return maxi(1, int(round(amount * (0.3 if low else 1.0))))


# --- Building blocks ----------------------------------------------------------

func _soft_mat(additive := true) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD if additive else BaseMaterial3D.BLEND_MODE_MIX
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	mat.vertex_color_use_as_albedo = true
	mat.albedo_texture = _soft_tex
	mat.disable_fog = true
	mat.no_depth_test = false
	mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	return mat


func _quad(size: float, mat: Material) -> QuadMesh:
	var q := QuadMesh.new()
	q.size = Vector2(size, size)
	q.material = mat
	return q


func _ramp(colors: Array, offsets: Array) -> Gradient:
	var g := Gradient.new()
	g.offsets = PackedFloat32Array(offsets)
	g.colors = PackedColorArray(colors)
	return g


func _curve(points: Array) -> Curve:
	var c := Curve.new()
	for p: Vector2 in points:
		c.add_point(p)
	return c


func _emitter(amount: int, life: float) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	p.one_shot = true
	p.emitting = false
	p.amount = amount
	p.lifetime = life
	p.explosiveness = 1.0
	p.local_coords = false
	p.process_mode = Node.PROCESS_MODE_PAUSABLE
	return p


func _add_pool(pool_name: String, proto: CPUParticles3D, count: int) -> void:
	var list: Array[CPUParticles3D] = [proto]
	add_child(proto)
	for i in count - 1:
		var copy := proto.duplicate() as CPUParticles3D
		add_child(copy)
		list.append(copy)
	_pools[pool_name] = [list, 0]


func _fire(pool_name: String, at: Vector3, dir := Vector3.ZERO) -> CPUParticles3D:
	var entry: Array = _pools[pool_name]
	var list: Array[CPUParticles3D] = entry[0]
	var p: CPUParticles3D = list[entry[1]]
	entry[1] = (entry[1] + 1) % list.size()
	p.global_position = at
	if dir != Vector3.ZERO:
		p.direction = dir
	p.restart()
	return p


func _build_pools() -> void:
	var size := 6 if low else 12
	# Sparks: thin bright streaks flying along the blow.
	var spark := _emitter(n(9), 0.32)
	var smat := StandardMaterial3D.new()
	smat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	smat.vertex_color_use_as_albedo = true
	smat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	smat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	smat.disable_fog = true
	var streak := BoxMesh.new()
	streak.size = Vector3(0.05, 0.42, 0.05)
	streak.material = smat
	spark.mesh = streak
	spark.particle_flag_align_y = true
	spark.spread = 38.0
	spark.initial_velocity_min = 7.0
	spark.initial_velocity_max = 13.0
	spark.gravity = Vector3(0, -16, 0)
	spark.damping_min = 6.0
	spark.damping_max = 10.0
	spark.scale_amount_curve = _curve([Vector2(0, 1), Vector2(1, 0.1)])
	spark.color_ramp = _ramp([Color(2.2, 2.0, 1.6, 1), Color(1.6, 0.9, 0.3, 1), Color(1.0, 0.3, 0.1, 0)], [0.0, 0.4, 1.0])
	_add_pool("spark", spark, size)
	# Corruption splash: glowing crimson droplets thrown away from the hit.
	var splash := _emitter(n(10), 0.55)
	splash.mesh = _quad(0.34, _soft_mat())
	splash.spread = 28.0
	splash.initial_velocity_min = 3.0
	splash.initial_velocity_max = 7.5
	splash.gravity = Vector3(0, -20, 0)
	splash.damping_min = 1.0
	splash.damping_max = 3.0
	splash.scale_amount_min = 0.5
	splash.scale_amount_max = 1.2
	splash.scale_amount_curve = _curve([Vector2(0, 1), Vector2(0.7, 0.7), Vector2(1, 0)])
	splash.color_ramp = _ramp([Color(2.4, 0.25, 0.35, 1), Color(1.3, 0.05, 0.12, 0.9), Color(0.4, 0.0, 0.05, 0)], [0.0, 0.5, 1.0])
	_add_pool("splash", splash, size)
	# Death embers: crimson and orange motes that rise and drift.
	var embers := _emitter(n(26), 1.3)
	embers.mesh = _quad(0.26, _soft_mat())
	embers.explosiveness = 0.85
	embers.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	embers.emission_sphere_radius = 0.6
	embers.direction = Vector3.UP
	embers.spread = 70.0
	embers.initial_velocity_min = 1.5
	embers.initial_velocity_max = 5.0
	embers.gravity = Vector3(0, 2.2, 0)
	embers.damping_min = 1.5
	embers.damping_max = 3.0
	embers.tangential_accel_min = -2.0
	embers.tangential_accel_max = 2.0
	embers.scale_amount_min = 0.4
	embers.scale_amount_max = 1.1
	embers.scale_amount_curve = _curve([Vector2(0, 0.2), Vector2(0.15, 1), Vector2(1, 0)])
	embers.color_ramp = _ramp([Color(2.6, 1.4, 0.6, 1), Color(2.0, 0.2, 0.25, 1), Color(0.6, 0.02, 0.08, 0)], [0.0, 0.35, 1.0])
	_add_pool("embers", embers, 4 if low else 8)
	# Dark smoke: soft inky puffs that swell and fade.
	var smoke := _emitter(n(9), 1.1)
	smoke.mesh = _quad(1.0, _soft_mat(false))
	smoke.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	smoke.emission_sphere_radius = 0.5
	smoke.direction = Vector3.UP
	smoke.spread = 60.0
	smoke.initial_velocity_min = 0.6
	smoke.initial_velocity_max = 1.8
	smoke.gravity = Vector3(0, 0.6, 0)
	smoke.damping_min = 1.0
	smoke.damping_max = 2.0
	smoke.scale_amount_min = 0.8
	smoke.scale_amount_max = 1.5
	smoke.scale_amount_curve = _curve([Vector2(0, 0.4), Vector2(1, 1.6)])
	smoke.color_ramp = _ramp([Color(0.12, 0.03, 0.08, 0.0), Color(0.1, 0.02, 0.06, 0.7), Color(0.05, 0.02, 0.05, 0)], [0.0, 0.15, 1.0])
	_add_pool("smoke", smoke, 4 if low else 8)
	# Collect sparkle: a little ring of glints where a pickup is absorbed.
	var collect := _emitter(n(8), 0.4)
	collect.mesh = _quad(0.22, _soft_mat())
	collect.direction = Vector3.UP
	collect.spread = 180.0
	collect.initial_velocity_min = 2.0
	collect.initial_velocity_max = 3.5
	collect.damping_min = 6.0
	collect.damping_max = 8.0
	collect.gravity = Vector3.ZERO
	collect.scale_amount_curve = _curve([Vector2(0, 1), Vector2(1, 0)])
	collect.color_ramp = _ramp([Color(2, 2, 2, 1), Color(1, 1, 1, 0)], [0.0, 1.0])
	_add_pool("collect", collect, 4 if low else 8)
	# Rising motes for level-ups and big moments (coloured per use).
	var rise := _emitter(n(36), 1.4)
	rise.mesh = _quad(0.22, _soft_mat())
	rise.explosiveness = 0.6
	rise.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	rise.emission_ring_axis = Vector3.UP
	rise.emission_ring_height = 0.1
	rise.emission_ring_radius = 1.2
	rise.emission_ring_inner_radius = 0.6
	rise.direction = Vector3.UP
	rise.spread = 12.0
	rise.initial_velocity_min = 3.0
	rise.initial_velocity_max = 7.0
	rise.gravity = Vector3(0, 1.0, 0)
	rise.damping_min = 1.0
	rise.damping_max = 2.0
	rise.scale_amount_curve = _curve([Vector2(0, 1), Vector2(1, 0)])
	rise.color_ramp = _ramp([Color(2, 2, 2, 1), Color(1, 1, 1, 0.8), Color(1, 1, 1, 0)], [0.0, 0.6, 1.0])
	_add_pool("rise", rise, 2 if low else 3)
	# Dust kicked up by stomps and dashes (velocity and colour set per use).
	var dust := _emitter(n(16), 0.6)
	dust.mesh = _quad(0.4, _soft_mat(false))
	dust.direction = Vector3.UP
	dust.spread = 80.0
	dust.gravity = Vector3(0, -5, 0)
	dust.damping_min = 2.5
	dust.damping_max = 4.5
	dust.scale_amount_curve = _curve([Vector2(0, 0.5), Vector2(0.3, 1), Vector2(1, 0.2)])
	dust.color_ramp = _ramp([Color(1, 1, 1, 0.7), Color(1, 1, 1, 0)], [0.0, 1.0])
	_add_pool("dust", dust, 6 if low else 12)
	# Hit flashes and ground stains, animated by hand in _process.
	var fq := QuadMesh.new()
	fq.size = Vector2(1, 1)
	for i in (6 if low else 14):
		var m := MeshInstance3D.new()
		m.mesh = fq
		var mat := ShaderMaterial.new()
		mat.shader = FLASH
		m.material_override = mat
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		m.visible = false
		add_child(m)
		_flashes.append([m, mat, 1.0, 0.0])
	if not low:
		var sq := PlaneMesh.new()
		sq.size = Vector2(1, 1)
		for i in 22:
			var m := MeshInstance3D.new()
			m.mesh = sq
			var mat := ShaderMaterial.new()
			mat.shader = SPLAT
			mat.set_shader_parameter("seed", randf() * 100.0)
			m.material_override = mat
			m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			m.visible = false
			add_child(m)
			_splats.append([m, mat, 1.0, 0.0])
	# Damage numbers.
	var font: Font = preload("res://fonts/AlegreyaSans-Bold.ttf")
	for i in MAX_LABELS:
		var label := Label3D.new()
		label.font = font
		label.font_size = 68
		label.outline_size = 16
		label.pixel_size = 0.009
		label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		label.no_depth_test = true
		label.fixed_size = false
		label.visible = false
		label.render_priority = 2
		label.outline_render_priority = 1
		add_child(label)
		_labels.append([label, 1.0, 0.0, Vector3.ZERO, Vector3.ZERO, false])
	# Flash lights for big deaths.
	for i in 2:
		var light := OmniLight3D.new()
		light.omni_range = 9.0
		light.light_energy = 0.0
		light.visible = false
		light.shadow_enabled = false
		add_child(light)
		_lights.append(light)
		_light_left.append(0.0)
	# Pickup resources, shared by every pickup.
	_glint_quad = QuadMesh.new()
	_glint_quad.size = Vector2(1, 1)
	_wisp_mat = ShaderMaterial.new()
	_wisp_mat.shader = GLINT
	_wisp_mat.set_shader_parameter("color", WISP)
	_wisp_mat.set_shader_parameter("energy", 2.2)
	_coin_glint_mat = ShaderMaterial.new()
	_coin_glint_mat.shader = GLINT
	_coin_glint_mat.set_shader_parameter("color", Color(1.0, 0.85, 0.45))
	_coin_glint_mat.set_shader_parameter("orb", 0.35)
	_coin_glint_mat.set_shader_parameter("star", 1.6)
	_coin_glint_mat.set_shader_parameter("energy", 2.0)
	_coin_mesh = CylinderMesh.new()
	_coin_mesh.top_radius = 0.2
	_coin_mesh.bottom_radius = 0.2
	_coin_mesh.height = 0.06
	_coin_mesh.radial_segments = 14
	_coin_mesh.rings = 1
	_coin_mat = Look3D.flat(Color(1.0, 0.78, 0.25), 0.015, 0.9)
	if not low:
		_trail_proto = CPUParticles3D.new()
		_trail_proto.amount = 10
		_trail_proto.lifetime = 0.3
		_trail_proto.emitting = false
		_trail_proto.local_coords = false
		_trail_proto.mesh = _quad(0.2, _soft_mat())
		_trail_proto.gravity = Vector3.ZERO
		_trail_proto.initial_velocity_min = 0.0
		_trail_proto.initial_velocity_max = 0.2
		_trail_proto.scale_amount_curve = _curve([Vector2(0, 1), Vector2(1, 0)])
		_trail_proto.process_mode = Node.PROCESS_MODE_PAUSABLE
		_trail_proto.visible = false
		add_child(_trail_proto) # kept in the tree so it is freed with the room


## Draws every effect once, out of sight under the ground while the room
## fades in, so the browser compiles each shader now instead of stuttering
## at the first hit, kill or pickup of the room. Gone within a moment.
func warm_up(at: Vector3) -> void:
	var below := at + Vector3.DOWN * 3.0
	for pool_name: String in _pools:
		_fire(pool_name, below)
	_flash(below, 0.01, Color(0, 0, 0, 0), 0.05)
	if not _splats.is_empty():
		splat(below, 0.1)
		var s: Array = _splats[(_splat_next - 1 + _splats.size()) % _splats.size()]
		(s[0] as MeshInstance3D).global_position = below
		s[3] = 0.05
	shockwave(below, 0.1, Color(0, 0, 0, 0), 0.05)
	pillar(below + Vector3.DOWN * 9.0, Color(0, 0, 0, 0), 0.1, 0.05)
	for coin: bool in [false, true]:
		var p := pickup(coin)
		p.position = below
		add_child(p)
		_track(p, 0.05, func(_node: Node3D, _k: float) -> void: pass)
	number(below, 1234567890, Color(1, 1, 1, 0))
	number(below, 1234567890, Color(1, 1, 1, 0), true)
	for i in 2:
		var l: Array = _labels[(_label_next - 1 - i + _labels.size()) % _labels.size()]
		l[2] = 0.05


# --- Per frame ----------------------------------------------------------------

func _process(delta: float) -> void:
	# `delta` is slowed by slow-mo and hit-stop; undo that for time keeping.
	var real := minf(delta / maxf(Engine.time_scale, 0.001), 0.1)
	_update_time(real)
	if get_tree().paused:
		return
	_hit_budget = MAX_HIT_FX_PER_FRAME if not low else 2
	_crit_cooldown -= real
	for f: Array in _flashes:
		if f[2] < f[3]:
			f[2] += delta
			(f[1] as ShaderMaterial).set_shader_parameter("t", clampf(f[2] / f[3], 0.0, 1.0))
			if f[2] >= f[3]:
				(f[0] as MeshInstance3D).visible = false
	for s: Array in _splats:
		if s[2] < s[3]:
			s[2] += delta
			(s[1] as ShaderMaterial).set_shader_parameter("age", clampf(s[2] / s[3], 0.0, 1.0))
			if s[2] >= s[3]:
				(s[0] as MeshInstance3D).visible = false
	for l: Array in _labels:
		if l[1] < l[2]:
			_animate_label(l, delta)
	for i in range(_fx.size() - 1, -1, -1):
		var e: Array = _fx[i]
		var node: Node3D = e[0]
		e[1] += delta
		var k: float = clampf(e[1] / e[2], 0.0, 1.0)
		if is_instance_valid(node):
			(e[3] as Callable).call(node, k)
		if k >= 1.0:
			if is_instance_valid(node):
				node.queue_free()
			_fx.remove_at(i)
	for i in _lights.size():
		if _light_left[i] > 0.0:
			_light_left[i] -= delta
			var light := _lights[i]
			light.light_energy = maxf(0.0, _light_left[i]) * light.get_meta("peak", 6.0) / 0.6
			if _light_left[i] <= 0.0:
				light.visible = false
	_update_hero_glow(delta)


func _update_time(real: float) -> void:
	if not Fx.hitstop_enabled:
		return
	if get_tree().paused:
		if _slow_left > 0.0:
			_slow_left = 0.0
			_slow_delay = 0.0
			Engine.time_scale = 1.0
		return
	if _slow_delay > 0.0:
		_slow_delay -= real
		return
	if _slow_left > 0.0:
		_slow_left -= real
		if _slow_left <= 0.0:
			Engine.time_scale = 1.0
		elif Engine.time_scale > 0.06:
			# Ease back to full speed over the last part of the slow-mo.
			var k := clampf(_slow_left / _slow_total, 0.0, 1.0)
			Engine.time_scale = lerpf(1.0, _slow_scale, smoothstep(0.0, 0.5, k))


func hitstop(seconds: float) -> void:
	Fx.hitstop(seconds)


func slowmo(scale: float, seconds: float, delay := 0.0) -> void:
	if not Fx.hitstop_enabled:
		return
	_slow_scale = scale
	_slow_left = seconds
	_slow_total = seconds
	_slow_delay = delay


# --- Hits -----------------------------------------------------------------------

## Called for every damage instance on a foe: number, flash, sparks, splash.
func enemy_hit(foe: Corrupted3D, amount: float, push: Vector3, source: String, crit: bool) -> void:
	var color: Color = ELEMENT.get(source, ELEMENT["main"])
	if crit:
		color = Color(1.0, 0.84, 0.2)
	var top := foe.global_position + Vector3.UP * (2.0 * foe._hp_mult)
	number(top, int(round(amount)), color, crit)
	if source == "burn":
		return
	_squash(foe, crit)
	if _hit_budget <= 0 and not crit:
		return
	_hit_budget -= 1
	var dir := push
	dir.y = 0.0
	if dir.length() < 0.05 and room and room.get("hero") != null:
		dir = foe.global_position - (room.get("hero") as Node3D).global_position
		dir.y = 0.0
	dir = dir.normalized() if dir.length() > 0.01 else Vector3.FORWARD
	var at := foe.global_position + Vector3.UP * (0.9 * foe._hp_mult) - dir * foe.radius * 0.3
	var tint := GOLD if foe.elite else color
	_flash(at, (1.9 if crit else 1.1) * (1.3 if foe.big else 1.0), tint.lerp(Color.WHITE, 0.2))
	var up := (dir + Vector3.UP * 0.55).normalized()
	_fire("spark", at, up)
	_fire("splash", at, (dir + Vector3.UP * 0.8).normalized())
	if crit:
		_fire("spark", at, (dir + Vector3.UP * 1.2).normalized())
		_fire("splash", at, (dir + Vector3.UP * 0.3).normalized())
		splat(foe.global_position + dir * 0.6, 1.4)
		if _crit_cooldown <= 0.0:
			_crit_cooldown = 0.35
			hitstop(0.045)


func _squash(foe: Corrupted3D, crit: bool) -> void:
	if foe.model == null or foe.boss:
		return
	var base := Vector3.ONE * foe._hp_mult
	var amount := 0.22 if crit else 0.13
	if foe.has_meta("squash"):
		var old: Tween = foe.get_meta("squash")
		if old and old.is_valid():
			old.kill()
	foe.model.scale = base * Vector3(1.0 + amount, 1.0 - amount, 1.0 + amount)
	var tween := foe.model.create_tween()
	tween.tween_property(foe.model, "scale", base * Vector3(1.0 - amount * 0.4, 1.0 + amount * 0.5, 1.0 - amount * 0.4), 0.06)
	tween.tween_property(foe.model, "scale", base, 0.12).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	foe.set_meta("squash", tween)


func _flash(at: Vector3, size: float, color: Color, life := 0.13) -> void:
	if _flashes.is_empty():
		return
	var f: Array = _flashes[_flash_next]
	_flash_next = (_flash_next + 1) % _flashes.size()
	var m: MeshInstance3D = f[0]
	var mat: ShaderMaterial = f[1]
	m.global_position = at
	m.scale = Vector3.ONE * size
	m.visible = true
	mat.set_shader_parameter("color", color)
	mat.set_shader_parameter("t", 0.0)
	mat.set_shader_parameter("spin", randf_range(-0.5, 0.5))
	f[2] = 0.0
	f[3] = life


## A crimson stain on the ground that cools and fades.
func splat(at: Vector3, size: float, gold := false) -> void:
	if _splats.is_empty():
		return
	var s: Array = _splats[_splat_next]
	_splat_next = (_splat_next + 1) % _splats.size()
	var m: MeshInstance3D = s[0]
	var mat: ShaderMaterial = s[1]
	m.global_position = Vector3(at.x, 0.04 + _splat_next * 0.001, at.z)
	m.rotation.y = randf() * TAU
	m.scale = Vector3.ONE * size * randf_range(0.85, 1.15)
	m.visible = true
	mat.set_shader_parameter("glow", Color(1.0, 0.7, 0.25) if gold else Color(1.0, 0.1, 0.18))
	mat.set_shader_parameter("seed", randf() * 100.0)
	mat.set_shader_parameter("age", 0.0)
	s[2] = 0.0
	s[3] = 4.0


# --- Damage numbers -------------------------------------------------------------

func number(at: Vector3, amount: int, color: Color, big := false) -> void:
	if amount <= 0 or not SaveData.show_damage_numbers:
		return
	var l: Array = _labels[_label_next]
	_label_next = (_label_next + 1) % _labels.size()
	var label: Label3D = l[0]
	label.text = str(amount)
	label.font_size = 100 if big else 68
	label.modulate = color
	label.outline_modulate = Color(0.32, 0.0, 0.04, 0.95) if big else Color(0.02, 0.0, 0.03, 0.85)
	label.visible = true
	l[1] = 0.0
	l[2] = 0.9 if big else 0.7
	l[3] = at + Vector3(randf_range(-0.35, 0.35), 0, randf_range(-0.1, 0.1))
	l[4] = Vector3(randf_range(-0.6, 0.6), 0, 0)
	l[5] = big
	label.position = l[3]
	label.scale = Vector3.ONE * 0.3


func _animate_label(l: Array, delta: float) -> void:
	l[1] += delta
	var label: Label3D = l[0]
	var t: float = l[1]
	var life: float = l[2]
	if t >= life:
		label.visible = false
		return
	# Pop: overshoot quickly, settle, then rise and fade.
	var pop: float
	if t < 0.08:
		pop = lerpf(0.3, 1.45 if l[5] else 1.25, t / 0.08)
	elif t < 0.18:
		pop = lerpf(1.45 if l[5] else 1.25, 1.0, (t - 0.08) / 0.1)
	else:
		pop = lerpf(1.0, 0.8, (t - 0.18) / (life - 0.18))
	label.scale = Vector3.ONE * pop
	var k := t / life
	var rise := 1.0 - pow(1.0 - k, 3.0)
	label.position = (l[3] as Vector3) + Vector3.UP * rise * (1.4 if l[5] else 1.0) + (l[4] as Vector3) * k
	var a := 1.0 - smoothstep(0.55, 1.0, k)
	label.modulate.a = a
	label.outline_modulate.a = a * 0.9


# --- Deaths ---------------------------------------------------------------------

func enemy_death(enemy: Corrupted3D) -> void:
	var at := enemy.global_position
	var s := enemy._hp_mult
	var chest := at + Vector3.UP * 0.9 * s
	_fire("embers", chest)
	_fire("smoke", at + Vector3.UP * 0.5 * s)
	_flash(chest, 1.8 * s, CRIMSON, 0.18)
	splat(at, 1.6 * s, enemy.elite)
	var ring_color := GOLD if enemy.elite else CRIMSON
	shockwave(at, 1.6 * s, ring_color, 0.35, 0.5)
	if enemy.elite or enemy.boss:
		var big := enemy.boss
		_fire("embers", chest + Vector3.UP * 0.5)
		_fire("smoke", at)
		shockwave(at, 12.0 if big else 7.0, ring_color, 0.7 if big else 0.5, 0.9)
		shockwave(at, 6.0 if big else 4.0, Color(0.6, 0.45, 0.3), 0.45, 0.4)
		_light(chest + Vector3.UP, GOLD if enemy.elite else CRIMSON, 9.0 if big else 6.0, 14.0 if big else 9.0)
		var r := _fire("rise", at, Vector3.UP)
		r.color = GOLD if enemy.elite else CRIMSON
		if big:
			pillar(at, CRIMSON, 3.0, 1.8)
		hitstop(0.1 if big else 0.07)
		slowmo(0.2 if big else 0.35, 1.1 if big else 0.55, 0.1)


## An expanding ring on the ground.
func shockwave(at: Vector3, reach: float, color: Color, seconds: float, thickness := 0.6) -> void:
	var ring := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(2, 2)
	ring.mesh = plane
	var mat := ShaderMaterial.new()
	mat.shader = RING
	mat.set_shader_parameter("color", color)
	mat.set_shader_parameter("thickness", 0.06 + 0.08 * thickness)
	mat.set_shader_parameter("fill", 0.05)
	ring.material_override = mat
	ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ring.position = at + Vector3(0, 0.09, 0)
	ring.scale = Vector3.ONE * reach
	add_child(ring)
	_track(ring, seconds, func(_node: Node3D, k: float) -> void:
		mat.set_shader_parameter("progress", 1.0 - pow(1.0 - k, 3.0))
		mat.set_shader_parameter("alpha", 1.0 - k * k))


func _light(at: Vector3, color: Color, peak: float, reach: float) -> void:
	var light := _lights[_light_next]
	_light_left[_light_next] = 0.6
	_light_next = (_light_next + 1) % _lights.size()
	light.global_position = at
	light.light_color = color
	light.omni_range = reach
	light.set_meta("peak", peak)
	light.light_energy = peak
	light.visible = true


func _track(node: Node3D, seconds: float, step: Callable) -> void:
	_fx.append([node, 0.0, seconds, step])
	step.call(node, 0.0)


# --- Pickups --------------------------------------------------------------------

## The look of an XP wisp or a ginto coin (proto_room moves and bobs it).
func pickup(coin: bool) -> Node3D:
	var root := Node3D.new()
	var glint := MeshInstance3D.new()
	glint.mesh = _glint_quad
	glint.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if coin:
		var disc := MeshInstance3D.new()
		disc.mesh = _coin_mesh
		disc.material_override = _coin_mat
		disc.rotation.x = PI / 2.0
		disc.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		root.add_child(disc)
		glint.material_override = _coin_glint_mat
		glint.scale = Vector3.ONE * 0.9
	else:
		glint.material_override = _wisp_mat
		glint.scale = Vector3.ONE * 0.75
	root.add_child(glint)
	if _trail_proto:
		var trail := _trail_proto.duplicate() as CPUParticles3D
		trail.visible = true
		trail.name = "Trail"
		trail.color = Color(2.0, 1.5, 0.6) if coin else Color(0.8, 1.6, 2.0)
		trail.color_ramp = _ramp([Color(1, 1, 1, 0.9), Color(1, 1, 1, 0)], [0.0, 1.0])
		root.add_child(trail)
	return root


## The pickup started flying to the hero: light its trail.
func pickup_fly(node: Node3D) -> void:
	var trail := node.get_node_or_null("Trail") as CPUParticles3D
	if trail:
		trail.emitting = true


func collect(at: Vector3, coin: bool) -> void:
	if _hit_budget <= 0:
		return
	_hit_budget -= 1
	var p := _fire("collect", at)
	p.color = Color(1.0, 0.8, 0.35) if coin else WISP


# --- Hero -----------------------------------------------------------------------

## Dash: afterimages of the hero's pose plus a puff of dust.
func dash(at: Vector3) -> void:
	dust(at, 1.0, Color(0.85, 0.8, 0.7))
	var hero: Actor3D = room.get("hero") if room else null
	if hero == null or hero.model == null or hero.global_position.distance_to(at) > 1.5:
		return
	var count := 1 if low else 3
	for i in count:
		get_tree().create_timer(0.05 + i * 0.065, false).timeout.connect(_ghost.bind(i))


func _ghost(index: int) -> void:
	var hero: Actor3D = room.get("hero") if room and is_instance_valid(room) else null
	if hero == null or not is_instance_valid(hero) or hero.model == null or hero.dead:
		return
	var copy := hero.model.duplicate(0) as Node3D
	for anim in copy.find_children("*", "AnimationPlayer", true, false):
		anim.free()
	var mat := ShaderMaterial.new()
	mat.shader = GHOST
	mat.set_shader_parameter("color", Color(0.45, 0.8, 1.0).lerp(Color(1.0, 0.75, 0.35), index * 0.3))
	for mesh: MeshInstance3D in copy.find_children("*", "MeshInstance3D", true, false):
		mesh.material_override = mat
		mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(copy)
	copy.global_transform = hero.model.global_transform
	_track(copy, 0.32, func(_node: Node3D, k: float) -> void:
		mat.set_shader_parameter("alpha", (1.0 - k) * 0.85))


## A pillar of light on the hero when they level up.
func level_up(hero: Node3D) -> void:
	var at := hero.global_position
	pillar(at, WISP, 1.3, 1.3)
	shockwave(at, 4.5, Color(0.6, 0.95, 1.0), 0.6, 0.7)
	var r := _fire("rise", at, Vector3.UP)
	r.color = Color(0.7, 1.0, 1.0)


func pillar(at: Vector3, color: Color, width: float, seconds: float) -> void:
	var node := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = width * 0.8
	cyl.bottom_radius = width
	cyl.height = 16.0
	cyl.cap_top = false
	cyl.cap_bottom = false
	cyl.radial_segments = 20
	cyl.rings = 1
	node.mesh = cyl
	var mat := ShaderMaterial.new()
	mat.shader = PILLAR
	mat.set_shader_parameter("color", color)
	node.material_override = mat
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.position = at + Vector3.UP * 8.0
	add_child(node)
	_track(node, seconds, func(nd: Node3D, k: float) -> void:
		var a := smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.35, 1.0, k))
		mat.set_shader_parameter("alpha", a)
		var w := lerpf(0.5, 1.0, smoothstep(0.0, 0.15, k)) * lerpf(1.0, 0.4, smoothstep(0.4, 1.0, k))
		nd.scale = Vector3(w, 1.0, w))


func dust(at: Vector3, reach: float, color: Color) -> void:
	var p: CPUParticles3D = _pools["dust"][0][_pools["dust"][1]]
	p.initial_velocity_min = reach * 0.6
	p.initial_velocity_max = reach * 1.2
	p.color = color.lerp(Color(0.9, 0.85, 0.75), 0.4)
	_fire("dust", at + Vector3.UP * 0.2)


func _update_hero_glow(delta: float) -> void:
	var hero: Hero3D = room.get("hero") if room else null
	if hero == null:
		return
	if _aura == null:
		_aura = MeshInstance3D.new()
		var plane := PlaneMesh.new()
		plane.size = Vector2(3.8, 3.8)
		_aura.mesh = plane
		_aura_mat = ShaderMaterial.new()
		_aura_mat.shader = AURA
		_aura.material_override = _aura_mat
		_aura.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_aura)
		_aura_motes = CPUParticles3D.new()
		_aura_motes.amount = n(14)
		_aura_motes.lifetime = 1.2
		_aura_motes.local_coords = false
		_aura_motes.emitting = false
		_aura_motes.mesh = _quad(0.16, _soft_mat())
		_aura_motes.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
		_aura_motes.emission_ring_axis = Vector3.UP
		_aura_motes.emission_ring_height = 0.05
		_aura_motes.emission_ring_radius = 1.3
		_aura_motes.emission_ring_inner_radius = 1.0
		_aura_motes.direction = Vector3.UP
		_aura_motes.spread = 10.0
		_aura_motes.initial_velocity_min = 1.0
		_aura_motes.initial_velocity_max = 2.2
		_aura_motes.gravity = Vector3.ZERO
		_aura_motes.color = Color(2.0, 1.4, 0.5)
		_aura_motes.scale_amount_curve = _curve([Vector2(0, 0), Vector2(0.2, 1), Vector2(1, 0)])
		_aura_motes.color_ramp = _ramp([Color(1, 1, 1, 1), Color(1, 1, 1, 0)], [0.0, 1.0])
		_aura_motes.process_mode = Node.PROCESS_MODE_PAUSABLE
		_aura_motes.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_aura_motes)
	var is_ready := hero.special_meter >= 1.0 and not hero.dead and Run3D.active
	_aura_alpha = move_toward(_aura_alpha, 1.0 if is_ready else 0.0, delta * 3.0)
	_aura.visible = _aura_alpha > 0.01
	if _aura.visible:
		_aura.global_position = hero.global_position + Vector3.UP * 0.07
		_aura_mat.set_shader_parameter("alpha", _aura_alpha)
	_aura_motes.global_position = hero.global_position
	_aura_motes.emitting = is_ready


# --- Atmosphere -----------------------------------------------------------------

func build_atmosphere(act_data: Dictionary, radius: float) -> void:
	var act := Palette3D.for_act(Run3D.act, act_data)
	Readability3D.create(self, room, act)
	var ambient: Color = act.get("ambient", Color(0.4, 0.4, 0.7))
	var fog_color: Color = act.get("fog", Color(0.08, 0.1, 0.12))
	var leaf: Color = act.get("leaf", Color(1, 1, 1))
	# Ground fog: one plane, thick at the treeline, thin where you fight.
	var fog := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(radius * 2.6, radius * 2.6)
	fog.mesh = plane
	var fmat := ShaderMaterial.new()
	fmat.shader = FOG
	fmat.set_shader_parameter("tint", (fog_color * 3.0 + ambient * 0.9).clamp(Color(0, 0, 0), Color(1, 1, 1)))
	fmat.set_shader_parameter("strength", 0.3 if not low else 0.2)
	fmat.set_shader_parameter("inner", 0.5)
	fog.material_override = fmat
	fog.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	fog.position = Vector3(0, 0.35, 0)
	add_child(fog)
	# Moonlight shafts slanting down through the canopy at the edge.
	var shaft_color := ambient.lerp(Color(0.85, 0.85, 1.0), 0.5)
	var shafts := 1 if low else 3
	var rng := RandomNumberGenerator.new()
	rng.seed = int(radius * 1000.0) + int(ambient.r * 100.0)
	for i in shafts:
		var shaft := MeshInstance3D.new()
		var quad := QuadMesh.new()
		quad.size = Vector2(rng.randf_range(2.2, 3.6), 16.0)
		shaft.mesh = quad
		var smat := ShaderMaterial.new()
		smat.shader = SHAFT
		smat.set_shader_parameter("color", shaft_color)
		smat.set_shader_parameter("alpha", 0.11)
		smat.set_shader_parameter("phase", rng.randf() * 10.0)
		shaft.material_override = smat
		shaft.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var ang := -PI * 0.5 + (i - 1) * 1.1 + rng.randf_range(-0.25, 0.25)
		var spot := Vector3(cos(ang), 0, sin(ang)) * radius * rng.randf_range(0.55, 0.8)
		shaft.position = spot + Vector3(1.6, 6.5, 0)
		shaft.rotation = Vector3(0, 0, deg_to_rad(-14.0))
		add_child(shaft)
	# Falling leaves, tumbling slowly.
	var leaves := CPUParticles3D.new()
	leaves.amount = n(22)
	leaves.lifetime = 9.0
	leaves.preprocess = 9.0
	leaves.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	leaves.emission_box_extents = Vector3(radius, 0.5, radius)
	leaves.position = Vector3(0, 9.0, 0)
	leaves.direction = Vector3(1, -0.2, 0.3)
	leaves.spread = 40.0
	leaves.initial_velocity_min = 0.3
	leaves.initial_velocity_max = 0.8
	leaves.gravity = Vector3(0.25, -1.1, 0.1)
	leaves.damping_min = 0.3
	leaves.damping_max = 0.6
	leaves.angle_min = 0.0
	leaves.angle_max = 360.0
	leaves.angular_velocity_min = -120.0
	leaves.angular_velocity_max = 120.0
	leaves.tangential_accel_min = -0.6
	leaves.tangential_accel_max = 0.6
	leaves.scale_amount_min = 0.7
	leaves.scale_amount_max = 1.3
	var lmat := _soft_mat(false)
	var lq := QuadMesh.new()
	lq.size = Vector2(0.26, 0.13)
	lq.material = lmat
	leaves.mesh = lq
	var leaf_a := Color(0.42 * leaf.r, 0.6 * leaf.g, 0.3 * leaf.b)
	var leaf_b := Color(0.75 * leaf.r, 0.52 * leaf.g, 0.22 * leaf.b)
	leaves.color_initial_ramp = _ramp([leaf_a, leaf_b], [0.0, 1.0])
	leaves.color_ramp = _ramp([Color(1, 1, 1, 0), Color(1, 1, 1, 1), Color(1, 1, 1, 1), Color(1, 1, 1, 0)], [0.0, 0.1, 0.85, 1.0])
	add_child(leaves)
	# Moths: pale, fluttering, a little drawn toward the light.
	var moths := CPUParticles3D.new()
	moths.amount = n(12)
	moths.lifetime = 7.0
	moths.preprocess = 7.0
	moths.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	moths.emission_box_extents = Vector3(radius * 0.9, 1.2, radius * 0.9)
	moths.position = Vector3(0, 2.6, 0)
	moths.direction = Vector3(1, 0, 0)
	moths.spread = 180.0
	moths.initial_velocity_min = 0.4
	moths.initial_velocity_max = 1.1
	moths.gravity = Vector3.ZERO
	moths.tangential_accel_min = -1.5
	moths.tangential_accel_max = 1.5
	moths.radial_accel_min = -0.4
	moths.radial_accel_max = 0.2
	var wings := Curve.new()
	for k in 29:
		var x := k / 28.0
		var flap := 0.35 + 0.65 * absf(sin(x * PI * 24.0))
		var env := smoothstep(0.0, 0.1, x) * (1.0 - smoothstep(0.85, 1.0, x))
		wings.add_point(Vector2(x, flap * env))
	moths.scale_amount_curve = wings
	moths.mesh = _quad(0.2, _soft_mat())
	moths.color = Color(1.1, 1.0, 0.85).lerp(ambient * 2.0, 0.25)
	add_child(moths)
	# Corruption motes: a few crimson sparks drifting up out of the ground.
	var motes := CPUParticles3D.new()
	motes.amount = n(16)
	motes.lifetime = 5.0
	motes.preprocess = 5.0
	motes.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	motes.emission_box_extents = Vector3(radius * 0.95, 0.1, radius * 0.95)
	motes.position = Vector3(0, 0.2, 0)
	motes.direction = Vector3.UP
	motes.spread = 15.0
	motes.initial_velocity_min = 0.3
	motes.initial_velocity_max = 0.7
	motes.gravity = Vector3(0, 0.15, 0)
	motes.tangential_accel_min = -0.3
	motes.tangential_accel_max = 0.3
	motes.mesh = _quad(0.12, _soft_mat())
	motes.color = Color(1.6, 0.15, 0.22)
	motes.scale_amount_curve = _curve([Vector2(0, 0), Vector2(0.2, 1), Vector2(1, 0)])
	add_child(motes)
	_no_shadows()

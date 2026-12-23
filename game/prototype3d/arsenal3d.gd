# Author: Karl Bien Madrid
class_name Arsenal3D
extends Node3D
## The hero's automatic weapons, picked from level-up cards (levels 1-5):
## orbiting balisong knives, lightning, piercing spears, a fire ring, falling
## stars, a protective agimat ward and a bouncing sipa ball.

const DAGGER := preload("res://prototype3d/models/dagger.gltf")

var hero: Hero3D
var room: Node3D
var _timers := {}
var _knives: Array[Node3D] = []
var _knife_angle := 0.0
var _knife_hits := {} # enemy instance id -> time left before it can be cut again
var _fire_ring: MeshInstance3D
var _fire_tick := 0.0
var _ward: MeshInstance3D
var _ward_ready := false
var _ward_left := 0.0


func _process(delta: float) -> void:
	if hero.dead or room.frozen:
		return
	var fighting: bool = room.fighting
	var haste := pow(0.9, int(Run3D.passives.get("bilis", 0)))
	_update_knives(delta, fighting)
	_update_fire(delta, fighting)
	_update_ward(delta)
	if not fighting:
		return
	for id in Run3D.weapons:
		var lvl: int = Run3D.weapons[id]
		if id in ["balisong", "apoy", "agimat"]:
			continue
		_timers[id] = float(_timers.get(id, 1.0)) - delta
		if _timers[id] > 0.0:
			continue
		match id:
			"kidlat":
				_timers[id] = maxf(0.8, 2.6 - 0.3 * lvl) * haste
				for i in lvl:
					var foe: Node3D = room.random_enemy()
					if foe:
						room.lightning(foe, 16.0 + 6.0 * lvl)
			"sibat":
				_timers[id] = maxf(0.7, 1.6 - 0.15 * lvl) * haste
				var dir := hero.aim(16.0)
				for i in lvl:
					var spread := (i - (lvl - 1) / 2.0) * 0.16
					var d := dir.rotated(Vector3.UP, spread)
					room.shoot(hero.global_position + Vector3.UP * 1.1, d, 19.0, 14.0 + 5.0 * lvl, Color(0.95, 0.8, 0.5), 2 + lvl, false, 0.22, true)
			"tala":
				_timers[id] = maxf(1.2, 3.2 - 0.3 * lvl) * haste
				for i in lvl:
					var foe: Node3D = room.random_enemy()
					if foe:
						room.meteor(foe.global_position, (1.6 + 0.2 * lvl) * hero.area, 22.0 + 8.0 * lvl, 0.6, false, Color(0.7, 0.85, 1.0))
			"sipa":
				_timers[id] = 2.2 * haste
				room.bounce(hero.global_position + Vector3.UP, 1 + 2 * lvl, 10.0 + 4.0 * lvl)


func _update_knives(delta: float, fighting: bool) -> void:
	var lvl := int(Run3D.weapons.get("balisong", 0))
	var count := 0 if lvl == 0 else lvl + 1
	while _knives.size() < count:
		var knife: Node3D = DAGGER.instantiate()
		knife.scale = Vector3.ONE * 1.6
		Look3D.apply(knife, Color(1, 1, 1), Color(0.7, 0.85, 1.0), 0.02)
		room.add_child(knife)
		_knives.append(knife)
	if count == 0:
		return
	_knife_angle += delta * 3.4
	var reach := 2.3 * hero.area
	for key in _knife_hits.keys():
		_knife_hits[key] -= delta
		if _knife_hits[key] <= 0.0:
			_knife_hits.erase(key)
	for i in _knives.size():
		var a := _knife_angle + TAU * i / _knives.size()
		var spot := hero.global_position + Vector3(cos(a), 0.9, sin(a)) * Vector3(reach, 1, reach)
		var knife := _knives[i]
		knife.global_position = spot
		knife.rotation = Vector3(PI / 2.0, -a, 0)
		if not fighting:
			continue
		for foe in room.enemies_near(spot, 0.9, 6):
			var key: int = foe.get_instance_id()
			if _knife_hits.has(key):
				continue
			_knife_hits[key] = 0.45
			room.damage_enemy(foe, 6.0 + 3.0 * lvl, (foe.global_position - hero.global_position).normalized() * 1.5, "weapon")


func _update_fire(delta: float, fighting: bool) -> void:
	var lvl := int(Run3D.weapons.get("apoy", 0))
	if lvl == 0:
		return
	var reach := (2.2 + 0.35 * lvl) * hero.area
	if _fire_ring == null:
		_fire_ring = room.make_ring(Color(1.0, 0.45, 0.15))
		room.add_child(_fire_ring)
	_fire_ring.global_position = hero.global_position + Vector3.UP * 0.06
	_fire_ring.scale = Vector3.ONE * reach / 0.85
	var mat := _fire_ring.material_override as ShaderMaterial
	mat.set_shader_parameter("progress", 0.85)
	mat.set_shader_parameter("thickness", 0.06)
	mat.set_shader_parameter("fill", 0.07 + 0.03 * sin(Time.get_ticks_msec() * 0.008))
	mat.set_shader_parameter("alpha", 0.4)
	if not fighting:
		return
	_fire_tick -= delta
	if _fire_tick <= 0.0:
		_fire_tick = 0.5
		for foe in room.enemies_near(hero.global_position, reach, 40):
			room.damage_enemy(foe, 4.0 + 2.5 * lvl, Vector3.ZERO, "weapon", false)
			foe.ignite(2.0 + lvl)


func _update_ward(delta: float) -> void:
	var lvl := int(Run3D.weapons.get("agimat", 0))
	if lvl == 0:
		return
	if _ward == null:
		_ward = MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radius = 1.0
		sphere.height = 2.0
		_ward.mesh = sphere
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		mat.albedo_color = Color(0.3, 1.0, 0.8, 0.22)
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		_ward.material_override = mat
		_ward.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		room.add_child(_ward)
		_ward_ready = true
	if not _ward_ready:
		_ward_left -= delta
		if _ward_left <= 0.0:
			_ward_ready = true
	_ward.visible = _ward_ready
	_ward.global_position = hero.global_position + Vector3.UP * 1.0
	_ward.scale = Vector3.ONE * 1.3 * hero.body_scale * (1.0 + 0.04 * sin(Time.get_ticks_msec() * 0.006))


## Called when the hero would be hurt: true if the ward took the hit.
func block_hit() -> bool:
	var lvl := int(Run3D.weapons.get("agimat", 0))
	if lvl == 0 or not _ward_ready:
		return false
	_ward_ready = false
	_ward_left = maxf(4.0, 12.0 - 1.6 * lvl)
	room.banner("Agimat!", 0.6)
	if lvl >= 3:
		room.hit_area(hero.global_position, 3.5 * hero.area, 15.0 * lvl, Color(0.4, 1.0, 0.85), true, "weapon")
	else:
		room.hit_area(hero.global_position, 2.0, 0.0, Color(0.4, 1.0, 0.85), false, "weapon")
	return true


func _exit_tree() -> void:
	for knife in _knives:
		if is_instance_valid(knife):
			knife.queue_free()

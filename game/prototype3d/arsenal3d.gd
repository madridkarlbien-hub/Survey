# Author: Karl Bien Madrid
class_name Arsenal3D
extends Node3D
## The hero's automatic weapons, picked from level-up cards (levels 1-5):
## orbiting balisong knives, lightning, piercing spears, a fire ring, falling
## stars, a protective agimat ward, a bouncing sipa ball, a poison sumpit, a
## returning bolo, kulintang gong pulses and an orbiting anito spirit.
## A Lv 5 weapon plus its paired blessing can evolve (Data3D.EVOLUTIONS):
## the evolved form is much stronger and looks different.
## Also runs the Bakas ng Apoy relic (fire trail while dashing).

const DAGGER := preload("res://prototype3d/models/dagger.gltf")
const BLADE := preload("res://prototype3d/models/sword_1handed.gltf")
const SELF_TIMED := ["balisong", "apoy", "agimat", "anito"]

var hero: Hero3D
var room: Node3D
var _timers := {}
var _knives: Array[Node3D] = []
var _knives_evolved := false
var _knife_mats: Array[ShaderMaterial] = []
var _knife_angle := 0.0
var _knife_hits := {} # enemy instance id -> time left before it can be cut again
var _fire_ring: MeshInstance3D
var _fire_tick := 0.0
var _nova_left := 2.5
var _ward: MeshInstance3D
var _ward_ready := false
var _ward_left := 0.0
var _darts: Array = [] # [node, velocity, damage, pierce left, hit ids, life]
var _poison := {} # enemy id -> [enemy, seconds left, dps, spreads]
var _poison_tick := 0.5
var _bolos: Array = [] # [node, direction, t, reach, damage, hits, spin offset]
var _spirits: Array[MeshInstance3D] = []
var _spirits_evolved := false
var _spirit_angle := 0.0
var _spirit_shot := 1.0
var _trail: Array = [] # [ring, seconds left]
var _trail_drop := 0.0
var _trail_tick := 0.4


func _process(delta: float) -> void:
	if hero.dead or room.frozen:
		return
	var fighting: bool = room.fighting
	var haste := pow(0.9, Run3D.plv("bilis"))
	_update_knives(delta, fighting)
	_update_fire(delta, fighting)
	_update_ward(delta)
	_update_spirits(delta, fighting, haste)
	_update_darts(delta)
	_update_bolos(delta)
	_update_poison(delta)
	_update_trail(delta, fighting)
	if not fighting:
		return
	var extra := int(Run3D.passives.get("dami", 0))
	for id in Run3D.weapons:
		var lvl: int = Run3D.weapons[id]
		if id in SELF_TIMED:
			continue
		_timers[id] = float(_timers.get(id, 1.0)) - delta
		if _timers[id] > 0.0:
			continue
		var evo := evolved(id)
		var d := dmg(id)
		match id:
			"kidlat":
				if evo:
					_timers[id] = 0.75 * haste
					for i in 3 + extra:
						var foe: Node3D = room.random_enemy()
						if foe:
							room.lightning(foe, 60.0 * d)
							room.chain_burst(foe.global_position, 3.5 * hero.area, 22.0 * d)
				else:
					_timers[id] = maxf(0.8, 2.6 - 0.3 * lvl) * haste
					for i in lvl + extra:
						var foe: Node3D = room.random_enemy()
						if foe:
							room.lightning(foe, (16.0 + 6.0 * lvl) * d)
			"sibat":
				var dir := hero.aim(16.0)
				var from := hero.global_position + Vector3.UP * 1.1
				if evo:
					_timers[id] = 1.1 * haste
					for i in 8 + extra * 2:
						room.shoot(from, dir.rotated(Vector3.UP, TAU * i / (8 + extra * 2)), 21.0, 52.0 * d, Color(1.0, 0.75, 0.3), 99, false, 0.26, true)
				else:
					_timers[id] = maxf(0.7, 1.6 - 0.15 * lvl) * haste
					var count := lvl + extra
					for i in count:
						var spread := (i - (count - 1) / 2.0) * 0.16
						room.shoot(from, dir.rotated(Vector3.UP, spread), 19.0, (14.0 + 5.0 * lvl) * d, Color(0.95, 0.8, 0.5), 2 + lvl, false, 0.22, true)
			"tala":
				var count := (3 if evo else lvl) + extra
				_timers[id] = (1.0 if evo else maxf(1.2, 3.2 - 0.3 * lvl)) * haste
				for i in count:
					var foe: Node3D = room.random_enemy()
					if foe:
						if evo:
							room.meteor(foe.global_position, 3.4 * hero.area, 85.0 * d, 0.45, false, Color(0.85, 0.6, 1.0))
						else:
							room.meteor(foe.global_position, (1.6 + 0.2 * lvl) * hero.area, (22.0 + 8.0 * lvl) * d, 0.6, false, Color(0.7, 0.85, 1.0))
			"sipa":
				_timers[id] = (1.6 if evo else 2.2) * haste
				for i in (3 if evo else 1) + extra:
					if evo:
						room.bounce(hero.global_position + Vector3.UP, 14, 40.0 * d)
					else:
						room.bounce(hero.global_position + Vector3.UP, 1 + 2 * lvl, (10.0 + 4.0 * lvl) * d)
			"sumpit":
				_timers[id] = (0.9 if evo else maxf(0.6, 1.5 - 0.15 * lvl)) * haste
				_fire_darts(lvl, evo, extra, d)
			"bolo":
				_timers[id] = (1.6 if evo else maxf(1.1, 2.4 - 0.25 * lvl)) * haste
				_throw_bolos(lvl, evo, extra, d)
			"kulintang":
				_timers[id] = (1.5 if evo else maxf(1.6, 3.4 - 0.35 * lvl)) * haste
				var reach := (7.0 if evo else 3.6 + 0.4 * lvl) * hero.area
				var power := (45.0 if evo else 10.0 + 5.0 * lvl) * d
				room.hit_area(hero.global_position, reach, power, Color(1.0, 0.72, 0.3), evo, "weapon", 0.5 if evo else 0.0)
				Fx.play("stomp", 0.1, -10.0)
				if evo:
					_later(0.3, func() -> void: room.hit_area(hero.global_position, reach * 0.7, power * 0.6, Color(1.0, 0.85, 0.5), false, "weapon", 0.3))


## True when this weapon has evolved.
static func evolved(id: String) -> bool:
	return Run3D.evolved.has(id)


## Damage multiplier for one weapon: Rare / Epic bonuses and Bagsik.
static func dmg(id: String) -> float:
	return Run3D.weapon_mult(id)


func _later(seconds: float, what: Callable) -> void:
	get_tree().create_timer(seconds, false).timeout.connect(func() -> void:
		if is_inside_tree() and not hero.dead and room.fighting:
			what.call())


func _glow(color: Color, radius: float) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = radius
	sphere.height = radius * 2.0
	sphere.radial_segments = 10
	sphere.rings = 5
	node.mesh = sphere
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.albedo_color = Color(color.r * 1.5, color.g * 1.5, color.b * 1.5, color.a)
	node.material_override = mat
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return node


# --- Balisong ----------------------------------------------------------------

func _update_knives(delta: float, fighting: bool) -> void:
	var lvl := int(Run3D.weapons.get("balisong", 0))
	var evo := evolved("balisong")
	var count := 0 if lvl == 0 else (8 if evo else lvl + 1) + int(Run3D.passives.get("dami", 0))
	if evo != _knives_evolved:
		# Evolving recolours the knives in place (gold) instead of rebuilding them.
		_knives_evolved = evo
		for mat in _knife_mats:
			mat.set_shader_parameter("tint", Color(1.0, 0.82, 0.4) if evo else Color(1, 1, 1))
			mat.set_shader_parameter("rim_color", Color(1.0, 0.55, 0.2) if evo else Color(0.7, 0.85, 1.0))
		for knife in _knives:
			knife.scale = Vector3.ONE * (2.0 if evo else 1.6)
	while _knives.size() < count:
		var knife: Node3D = DAGGER.instantiate()
		knife.scale = Vector3.ONE * (2.0 if evo else 1.6)
		if evo:
			_knife_mats.append_array(Look3D.apply(knife, Color(1.0, 0.82, 0.4), Color(1.0, 0.55, 0.2), 0.02))
		else:
			_knife_mats.append_array(Look3D.apply(knife, Color(1, 1, 1), Color(0.7, 0.85, 1.0), 0.02))
		room.add_child(knife)
		_knives.append(knife)
	if count == 0:
		return
	_knife_angle += delta * (5.0 if evo else 3.4)
	var reach := 2.3 * hero.area
	if evo:
		# Bagyong Balisong: the knives spiral out and back in.
		reach *= 1.6 + 0.9 * sin(_knife_angle * 0.4)
	for key in _knife_hits.keys():
		_knife_hits[key] -= delta
		if _knife_hits[key] <= 0.0:
			_knife_hits.erase(key)
	var power := (34.0 if evo else 6.0 + 3.0 * lvl) * dmg("balisong")
	for i in _knives.size():
		var a := _knife_angle + TAU * i / _knives.size()
		var r := reach * (1.0 - 0.25 * float(i % 2)) if evo else reach
		var spot := hero.global_position + Vector3(cos(a) * r, 0.9, sin(a) * r)
		var knife := _knives[i]
		knife.global_position = spot
		knife.rotation = Vector3(PI / 2.0, -a, 0)
		if not fighting:
			continue
		for foe in room.enemies_near(spot, 1.0 if evo else 0.9, 6):
			var key: int = foe.get_instance_id()
			if _knife_hits.has(key):
				continue
			_knife_hits[key] = 0.3 if evo else 0.45
			room.damage_enemy(foe, power, (foe.global_position - hero.global_position).normalized() * 1.5, "weapon")


# --- Singsing ng Apoy ---------------------------------------------------------

func _update_fire(delta: float, fighting: bool) -> void:
	var lvl := int(Run3D.weapons.get("apoy", 0))
	if lvl == 0:
		return
	var evo := evolved("apoy")
	var reach := (2.2 + 0.35 * lvl) * hero.area * (1.5 if evo else 1.0)
	if _fire_ring == null:
		_fire_ring = room.make_ring(Color(1.0, 0.45, 0.15))
		room.add_child(_fire_ring)
	_fire_ring.global_position = hero.global_position + Vector3.UP * 0.06
	_fire_ring.scale = Vector3.ONE * reach / 0.85
	var mat := _fire_ring.material_override as ShaderMaterial
	mat.set_shader_parameter("color", Color(1.0, 0.8, 0.3) if evo else Color(1.0, 0.45, 0.15))
	mat.set_shader_parameter("progress", 0.85)
	mat.set_shader_parameter("thickness", 0.09 if evo else 0.06)
	mat.set_shader_parameter("fill", 0.07 + 0.03 * sin(Time.get_ticks_msec() * 0.008))
	mat.set_shader_parameter("alpha", 0.55 if evo else 0.4)
	if not fighting:
		return
	var d := dmg("apoy")
	_fire_tick -= delta
	if _fire_tick <= 0.0:
		_fire_tick = 0.5
		for foe in room.enemies_near(hero.global_position, reach, 40):
			room.damage_enemy(foe, (4.0 + 2.5 * lvl) * d * (2.0 if evo else 1.0), Vector3.ZERO, "weapon", false)
			foe.ignite((2.0 + lvl) * (2.0 if evo else 1.0))
	if evo:
		# Araw ni Apolaki: a burst of solar fire every 2.5 s.
		_nova_left -= delta
		if _nova_left <= 0.0:
			_nova_left = 2.5
			room.hit_area(hero.global_position, reach * 1.5, 40.0 * d, Color(1.0, 0.7, 0.25), true, "weapon")


# --- Agimat Ward --------------------------------------------------------------

func _update_ward(delta: float) -> void:
	var lvl := int(Run3D.weapons.get("agimat", 0))
	if lvl == 0:
		return
	var evo := evolved("agimat")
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
	(_ward.material_override as StandardMaterial3D).albedo_color = Color(0.9, 1.0, 0.5, 0.26) if evo else Color(0.3, 1.0, 0.8, 0.22)
	if not _ward_ready:
		_ward_left -= delta
		if _ward_left <= 0.0:
			_ward_ready = true
	_ward.visible = _ward_ready
	_ward.global_position = hero.global_position + Vector3.UP * 1.0
	_ward.scale = Vector3.ONE * (1.5 if evo else 1.3) * hero.body_scale * (1.0 + 0.04 * sin(Time.get_ticks_msec() * 0.006))


## Called when the hero would be hurt: true if the ward took the hit.
func block_hit() -> bool:
	var lvl := int(Run3D.weapons.get("agimat", 0))
	if lvl == 0 or not _ward_ready:
		return false
	var evo := evolved("agimat")
	_ward_ready = false
	_ward_left = 3.5 if evo else maxf(4.0, 12.0 - 1.6 * lvl)
	room.banner("Agimat!", 0.6)
	if evo:
		room.hit_area(hero.global_position, 4.5 * hero.area, 110.0 * dmg("agimat"), Color(0.9, 1.0, 0.5), true, "weapon")
		hero.heal(6.0)
	elif lvl >= 3:
		room.hit_area(hero.global_position, 3.5 * hero.area, 15.0 * lvl * dmg("agimat"), Color(0.4, 1.0, 0.85), true, "weapon")
	else:
		room.hit_area(hero.global_position, 2.0, 0.0, Color(0.4, 1.0, 0.85), false, "weapon")
	return true


# --- Sumpit (poison darts) ----------------------------------------------------

func _fire_darts(lvl: int, evo: bool, extra: int, d: float) -> void:
	var dir := hero.aim(14.0)
	var count := (5 if evo else lvl) + extra
	var color := Color(0.7, 1.0, 0.25) if evo else Color(0.45, 1.0, 0.4)
	for i in count:
		var spread := (i - (count - 1) / 2.0) * (0.22 if evo else 0.12)
		var node := _glow(color, 0.12 if not evo else 0.16)
		node.position = hero.global_position + Vector3.UP * 1.1
		room.add_child(node)
		_darts.append([node, dir.rotated(Vector3.UP, spread) * 22.0, (5.0 + 2.0 * lvl) * d * (1.5 if evo else 1.0), 3 if evo else 0, {}, 1.2, evo, lvl])
	Fx.play("shoot", 0.15, -14.0)


func _update_darts(delta: float) -> void:
	for dart in _darts.duplicate():
		var node: MeshInstance3D = dart[0]
		dart[5] -= delta
		node.position += dart[1] * delta
		var gone: bool = dart[5] <= 0.0
		if room.fighting:
			for foe in room.enemies_near(Vector3(node.position.x, 0, node.position.z), 0.45, 3):
				var key: int = foe.get_instance_id()
				if dart[4].has(key):
					continue
				dart[4][key] = true
				room.damage_enemy(foe, dart[2], (dart[1] as Vector3).normalized(), "weapon")
				var lvl: int = dart[7]
				poison(foe, (3.0 + 1.5 * lvl) * dmg("sumpit") * (2.0 if dart[6] else 1.0), 3.0, dart[6])
				dart[3] -= 1
				if dart[3] < 0:
					gone = true
					break
		if gone:
			_darts.erase(dart)
			node.queue_free()


## Poison a foe: damage over time (ticks twice a second).
func poison(foe: Corrupted3D, dps: float, seconds: float, spreads := false) -> void:
	if foe == null or foe.dead:
		return
	var key := foe.get_instance_id()
	var old: Array = _poison.get(key, [foe, 0.0, 0.0, false])
	_poison[key] = [foe, maxf(old[1], seconds), maxf(old[2], dps), spreads or old[3]]
	foe.set_shader("tint", Color(0.45, 0.85, 0.35))


func _update_poison(delta: float) -> void:
	_poison_tick -= delta
	if _poison_tick > 0.0:
		return
	_poison_tick = 0.5
	for key in _poison.keys():
		var entry: Array = _poison[key]
		var foe = entry[0]
		if not is_instance_valid(foe):
			_poison.erase(key)
			continue
		if foe.dead:
			_poison.erase(key)
			if entry[3]:
				# Sumpit ng Mangkukulam: poison jumps to nearby foes.
				for other in room.enemies_near(foe.global_position, 3.0, 3):
					poison(other, entry[2], 3.0, true)
			continue
		room.damage_enemy(foe, entry[2] * 0.5, Vector3.ZERO, "poison", false)
		entry[1] -= 0.5
		if entry[1] <= 0.0:
			_poison.erase(key)
			foe.set_shader("tint", Color(0.5, 0.46, 0.5) if not foe.elite else Color(0.95, 0.75, 0.35))


# --- Bolong Lipad (returning bolo) --------------------------------------------

func _throw_bolos(lvl: int, evo: bool, extra: int, d: float) -> void:
	var dir := hero.aim(10.0)
	var count := (4 if evo else (1 if lvl < 4 else 2)) + extra
	for i in count:
		var node: Node3D = BLADE.instantiate()
		node.scale = Vector3.ONE * (2.3 if evo else 1.4)
		Look3D.apply_shared(node, Color(1.0, 0.92, 0.7) if evo else Color.WHITE, Color(1.0, 0.75, 0.4), 0.02)
		room.add_child(node)
		var a := TAU * i / count if (evo or count > 1) else 0.0
		_bolos.append([node, dir.rotated(Vector3.UP, a), 0.0, (8.0 if evo else 6.0 + 0.3 * lvl) * hero.area,
			(34.0 if evo else 12.0 + 5.0 * lvl) * d, {}, evo])
	Fx.play("dash", 0.15, -12.0)


func _update_bolos(delta: float) -> void:
	for bolo in _bolos.duplicate():
		var node: Node3D = bolo[0]
		bolo[2] += delta / (1.3 if bolo[6] else 1.0)
		var t: float = bolo[2]
		if t >= 1.0:
			_bolos.erase(bolo)
			node.queue_free()
			continue
		var dir: Vector3 = bolo[1]
		if bolo[6]:
			dir = dir.rotated(Vector3.UP, t * PI) # Ipu-ipo: whirls around as it flies
		var spot: Vector3 = hero.global_position + dir * (float(bolo[3]) * sin(t * PI)) + Vector3.UP * 1.0
		node.global_position = spot
		node.rotation = Vector3(PI / 2.0, t * 40.0, 0)
		if not room.fighting:
			continue
		var hits: Dictionary = bolo[5]
		for key in hits.keys():
			hits[key] -= delta
			if hits[key] <= 0.0:
				hits.erase(key)
		for foe in room.enemies_near(Vector3(spot.x, 0, spot.z), 1.3 if bolo[6] else 0.9, 8):
			var key: int = foe.get_instance_id()
			if hits.has(key):
				continue
			hits[key] = 0.4
			room.damage_enemy(foe, bolo[4], dir * 1.2, "weapon")


# --- Anito (orbiting spirit that shoots) --------------------------------------

func _update_spirits(delta: float, fighting: bool, haste: float) -> void:
	var lvl := int(Run3D.weapons.get("anito", 0))
	var evo := evolved("anito")
	var count := 0 if lvl == 0 else (3 if evo else 1) + int(Run3D.passives.get("dami", 0))
	if evo != _spirits_evolved:
		_spirits_evolved = evo
		for spirit in _spirits:
			(spirit.material_override as StandardMaterial3D).albedo_color = Color(1.5, 1.3, 0.6) if evo else Color(0.7, 1.35, 1.5)
			spirit.scale = Vector3.ONE * (1.3 if evo else 1.0)
	while _spirits.size() < count:
		var spirit := _glow(Color(1.0, 0.85, 0.4) if evo else Color(0.45, 0.9, 1.0), 0.22)
		spirit.scale = Vector3.ONE * (1.3 if evo else 1.0)
		var halo := _glow(Color(1.0, 0.85, 0.4, 0.25) if evo else Color(0.45, 0.9, 1.0, 0.25), 0.55)
		spirit.add_child(halo)
		room.add_child(spirit)
		_spirits.append(spirit)
	if count == 0:
		return
	_spirit_angle += delta * 1.8
	for i in _spirits.size():
		var a := _spirit_angle + TAU * i / _spirits.size()
		_spirits[i].global_position = hero.global_position + Vector3(cos(a) * 1.8, 2.2 + 0.15 * sin(_spirit_angle * 3.0 + i), sin(a) * 1.8)
	if not fighting:
		return
	_spirit_shot -= delta
	if _spirit_shot > 0.0:
		return
	_spirit_shot = (0.55 if evo else maxf(0.6, 1.4 - 0.15 * lvl)) * haste
	var power := (26.0 if evo else 8.0 + 3.0 * lvl) * dmg("anito")
	for spirit in _spirits:
		var foe: Node3D = room.nearest_enemy(spirit.global_position, 14.0)
		if foe == null:
			return
		var to := foe.global_position + Vector3.UP - spirit.global_position
		to.y = 0.0
		room.shoot(spirit.global_position, to.normalized(), 18.0, power, Color(1.0, 0.85, 0.4) if evo else Color(0.45, 0.9, 1.0), 2 if evo else 0, false, 0.2 if evo else 0.16)


# --- Bakas ng Apoy relic (fire trail while dashing) ---------------------------

func _update_trail(delta: float, fighting: bool) -> void:
	if Run3D.has("bakas") and hero._dash_left > 0.0:
		_trail_drop -= delta
		if _trail_drop <= 0.0 and _trail.size() < 40:
			_trail_drop = 0.05
			var ring := room.make_ring(Color(1.0, 0.45, 0.15)) as MeshInstance3D
			room.add_child(ring)
			ring.global_position = hero.global_position + Vector3.UP * 0.05
			ring.scale = Vector3.ONE * 1.2
			var mat := ring.material_override as ShaderMaterial
			mat.set_shader_parameter("progress", 0.9)
			mat.set_shader_parameter("thickness", 0.25)
			mat.set_shader_parameter("fill", 0.35)
			mat.set_shader_parameter("alpha", 0.6)
			_trail.append([ring, 2.5])
	if _trail.is_empty():
		return
	for patch in _trail.duplicate():
		patch[1] -= delta
		var ring: MeshInstance3D = patch[0]
		if patch[1] <= 0.0:
			_trail.erase(patch)
			ring.queue_free()
		else:
			(ring.material_override as ShaderMaterial).set_shader_parameter("alpha", minf(0.6, patch[1] * 0.4))
	_trail_tick -= delta
	if _trail_tick > 0.0 or not fighting:
		return
	_trail_tick = 0.4
	var hit := {}
	for patch in _trail:
		for foe in room.enemies_near((patch[0] as Node3D).global_position, 1.2, 10):
			if hit.has(foe.get_instance_id()):
				continue
			hit[foe.get_instance_id()] = true
			room.damage_enemy(foe, 6.0 + 4.0 * Run3D.act, Vector3.ZERO, "relic", false)
			foe.ignite(4.0 + 2.0 * Run3D.act)


func _exit_tree() -> void:
	for list in [_knives, _spirits]:
		for node in list:
			if is_instance_valid(node):
				node.queue_free()
	for list in [_darts, _bolos, _trail]:
		for entry in list:
			if is_instance_valid(entry[0]):
				entry[0].queue_free()

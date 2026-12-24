# Author: Karl Bien Madrid
class_name HeroKits3D
extends RefCounted
## The kits of the newer heroes, kept out of hero3d.gd so it stays small.
## Hero3D hands over to these functions for the attack and special kinds
## listed in KIT_ATTACKS / KIT_SPECIALS.
##   Diwata (petal / grove): a support caster. Homing petals that never miss;
##     the special plants a blooming grove that roots foes and heals her.
##   Aswang (claw / lobo): a high-risk melee bruiser. Fast claw swipes that
##     drink life from every foe they hit; the special shifts into Lobo, a big
##     wolf form with faster, wider, harder swipes for a few seconds.
## All damage goes through room.damage_enemy, so boons, relics, crits and the
## weapon multipliers work as for every other hero.

const KIT_ATTACKS := ["petal", "claw"]
const KIT_SPECIALS := ["grove", "lobo"]

const PETAL_COLOR := Color(1.0, 0.62, 0.86)
const GROVE_COLOR := Color(0.55, 1.0, 0.62)
const CLAW_COLOR := Color(1.0, 0.28, 0.32)
const LOBO_SECONDS := 5.5
const GROVE_SECONDS := 5.0


static func handles_attack(kind: String) -> bool:
	return kind in KIT_ATTACKS


static func handles_special(kind: String) -> bool:
	return kind in KIT_SPECIALS


## Base attack numbers (before shrine and blessings), like Hero3D.recalc.
static func base_attack(kind: String) -> Vector2:
	match kind:
		"petal":
			return Vector2(0.65, 7.0) # interval, damage (2 petals per volley)
		"claw":
			return Vector2(0.36, 8.0)
	return Vector2(1.0, 10.0)


# --- Looks ---------------------------------------------------------------------

## Hides the props the KayKit model holds by default and adds the hero's own
## accessories (a petal crown, red eyes). Works on the hero and hub statues.
static func dress(id: String, model: Node3D, statue := false) -> void:
	match id:
		"diwata":
			_hide_props(model)
			_petal_crown(model, statue)
		"aswang":
			_hide_props(model, ["Barbarian_Hat"])
			_eyes(model)


static func _hide_props(model: Node3D, extra := []) -> void:
	for mesh: MeshInstance3D in model.find_children("*", "MeshInstance3D", true, false):
		var parent_name := String(mesh.get_parent().name)
		if parent_name.begins_with("handslot") or String(mesh.name) in extra:
			mesh.visible = false


static func _glow(color: Color, energy := 2.0) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(color.r * energy * 0.5, color.g * energy * 0.5, color.b * energy * 0.5)
	return mat


## The model's head attachment (made on the skeleton when the model has none).
static func _head(model: Node3D) -> Node3D:
	var head: Node3D = model.find_child("head", true, false)
	if head:
		return head
	var skeleton: Skeleton3D = model.find_children("*", "Skeleton3D", true, false).front() if not model.find_children("*", "Skeleton3D", true, false).is_empty() else null
	if skeleton == null or skeleton.find_bone("head") < 0:
		return null
	var attach := BoneAttachment3D.new()
	attach.name = "head"
	attach.bone_name = "head"
	skeleton.add_child(attach)
	return attach


## Places `bit` on the head at a model-space offset (x = side, y = up,
## z = forward), whatever way the head bone's own axes point.
static func _put(head: Node3D, bit: Node3D, offset: Vector3, euler := Vector3.ZERO) -> void:
	var basis := Basis.IDENTITY
	var skeleton := head.get_parent() as Skeleton3D
	if head is BoneAttachment3D and skeleton:
		var bone := skeleton.find_bone((head as BoneAttachment3D).bone_name)
		if bone >= 0:
			basis = skeleton.get_bone_global_rest(bone).basis.orthonormalized().inverse()
	bit.transform = Transform3D(basis * Basis.from_euler(euler) * Basis.from_scale(bit.scale), basis * offset)
	head.add_child(bit)


static func _petal_crown(model: Node3D, statue: bool) -> void:
	var head := _head(model)
	if head == null:
		return
	var crown := Node3D.new()
	crown.name = "PetalCrown"
	var spinner := Node3D.new()
	_put(head, spinner, Vector3(0, 0.95, 0))
	spinner.add_child(crown)
	var petal := SphereMesh.new()
	petal.radius = 0.15
	petal.height = 0.2
	petal.radial_segments = 8
	petal.rings = 4
	for i in 7:
		var a := TAU * i / 7.0
		var bit := MeshInstance3D.new()
		bit.mesh = petal
		bit.material_override = _glow(PETAL_COLOR if i % 2 == 0 else Color(1.0, 0.92, 0.6), 2.2)
		bit.position = Vector3(cos(a) * 0.5, 0.0, sin(a) * 0.5)
		bit.scale = Vector3(1.3, 0.6, 0.8)
		bit.rotation.y = -a
		bit.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		crown.add_child(bit)
	if not statue:
		var spin := crown.create_tween().set_loops()
		spin.tween_property(crown, "rotation:y", TAU, 5.0).from(0.0)


static func _eyes(model: Node3D) -> void:
	var head := _head(model)
	if head == null:
		return
	var eye := SphereMesh.new()
	eye.radius = 0.055
	eye.height = 0.11
	eye.radial_segments = 8
	eye.rings = 4
	for side in [-1.0, 1.0]:
		var bit := MeshInstance3D.new()
		bit.name = "Eye"
		bit.mesh = eye
		bit.material_override = _glow(Color(1.0, 0.15, 0.15), 3.5)
		bit.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_put(head, bit, Vector3(side * 0.15, 0.48, 0.42))
	# Wolf ears, shown only in Lobo form.
	var ear := CylinderMesh.new()
	ear.top_radius = 0.0
	ear.bottom_radius = 0.2
	ear.height = 0.6
	ear.radial_segments = 4
	ear.rings = 1
	for side in [-1.0, 1.0]:
		var bit := MeshInstance3D.new()
		bit.name = "LoboEar"
		bit.mesh = ear
		bit.material_override = Look3D.flat(Color(0.55, 0.2, 0.22), 0.03, 0.8)
		bit.visible = false
		_put(head, bit, Vector3(side * 0.38, 1.1, 0.0), Vector3(-0.15, 0, side * -0.5))


# --- Main attacks --------------------------------------------------------------

static func main_attack(hero: Hero3D, power: float) -> void:
	var room := hero.room
	match hero.data["attack"]:
		"petal":
			var foes: Array = room.enemies_near(hero.global_position, 16.0, 40)
			if foes.is_empty():
				hero._attack_left = 0.15
				return
			foes.sort_custom(func(a: Node3D, b: Node3D) -> bool:
				return a.global_position.distance_squared_to(hero.global_position) < b.global_position.distance_squared_to(hero.global_position))
			hero.play_attack(&"Spellcast_Shoot", 2.0)
			hero.face(foes[0].global_position - hero.global_position, 1.0, 1.0)
			for i in 2:
				var target: Node3D = foes[mini(i, foes.size() - 1)]
				var side := hero.facing().cross(Vector3.UP) * (1.0 if i == 0 else -1.0)
				var petal := Petal.new()
				petal.room = room
				petal.target = target
				petal.damage = hero.attack_damage * power
				petal.size = 0.27 * sqrt(hero.area)
				petal.velocity = (hero.facing() * 0.4 + side + Vector3.UP * 0.3).normalized() * 9.0
				room.add_child(petal)
				petal.global_position = hero.global_position + Vector3.UP * 1.3 + side * 0.4
			Fx.play("shoot", 0.2, -13.0)
		"claw":
			var beast := is_beast(hero)
			var dir := hero.aim(6.0)
			hero.face(dir, 1.0, 1.0)
			var left := hero._attack_count % 2 == 0
			hero.play_attack(&"Unarmed_Melee_Attack_Punch_A" if left else &"Unarmed_Melee_Attack_Punch_B", 2.6 if beast else 2.2)
			var reach := 2.9 * hero.area * (1.4 if beast else 1.0)
			var angle := 150.0 if beast else 115.0
			var damage := hero.attack_damage * power * (1.3 if beast else 1.0)
			hero._later(0.08, func() -> void: claw(hero, dir, reach, angle, damage, beast))


## One claw swipe: hits a cone and heals for every foe it tears.
static func claw(hero: Hero3D, dir: Vector3, reach: float, angle: float, damage: float, beast: bool) -> void:
	var room := hero.room
	var at := hero.global_position
	room._slash_fx(at, dir, reach, angle, Color(1.0, 0.2, 0.3) if beast else CLAW_COLOR)
	var half := deg_to_rad(angle) / 2.0
	var torn := 0
	for foe in room.enemies_near(at, reach, 200):
		var gap: Vector3 = foe.global_position - at
		gap.y = 0.0
		if gap.length() < 0.8 or absf(dir.signed_angle_to(gap.normalized(), Vector3.UP)) <= half:
			room.damage_enemy(foe, damage, gap.normalized() * 1.6, "main")
			torn += 1
	if torn > 0:
		# Lifesteal: a little per swing that lands (more in a crowd, capped),
		# half again in Lobo form.
		var drink := minf(0.5, 0.2 + 0.1 * (torn - 1)) * (1.5 if beast else 1.0)
		hero.health = minf(hero.max_health, hero.health + drink)


# --- Specials --------------------------------------------------------------------

static func start_special(hero: Hero3D) -> void:
	var room := hero.room
	match hero.data["special"]:
		"grove":
			hero._special_left = 0.1
			hero._hurt_safe = maxf(hero._hurt_safe, 0.6)
			hero.play_action(&"Spellcast_Raise", 1.2)
			var grove := Grove.new()
			grove.room = room
			grove.hero = hero
			grove.reach = 5.0 * hero.area
			grove.damage = hero.attack_damage
			hero.form_left = GROVE_SECONDS # the meter rests while the grove blooms
			grove.position = Vector3(hero.global_position.x, 0.0, hero.global_position.z) # the room sits at the origin
			room.add_child(grove)
		"lobo":
			hero._special_left = 0.1
			hero._hurt_safe = maxf(hero._hurt_safe, 0.8)
			hero.play_action(&"Cheer", 1.6)
			var fresh := hero.form_left <= 0.0
			hero.form_left = LOBO_SECONDS
			if fresh:
				_shift(hero, true)
			# The howl: a crimson shockwave that stuns.
			room.hit_area(hero.global_position, 5.5 * hero.area, hero.attack_damage * 1.6, Color(1.0, 0.25, 0.3), true, "special", 1.2)
			if room.get("vfx"):
				room.vfx.shockwave(hero.global_position, 7.0 * hero.area, Color(1.0, 0.2, 0.25), 0.6, 1.0)
			Fx.play("boss_roar", 0.05, -6.0)


## Called every frame by Hero3D: counts down the Lobo form.
static func tick(hero: Hero3D, delta: float) -> void:
	if hero.form_left <= 0.0:
		return
	hero.form_left -= delta
	if hero.form_left <= 0.0:
		hero.form_left = 0.0
		if hero.data["special"] == "lobo":
			_shift(hero, false)


static func _shift(hero: Hero3D, beast: bool) -> void:
	var size := hero.body_scale * (1.4 if beast else 1.0)
	var tween := hero.model.create_tween()
	tween.tween_property(hero.model, "scale", Vector3.ONE * size, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	hero.radius = 0.55 * size
	hero.set_shader("tint", Color(0.9, 0.62, 0.58) if beast else hero.data.get("tint", Color(1.0, 0.97, 0.92)))
	for ear in hero.model.find_children("*LoboEar*", "MeshInstance3D", true, false):
		(ear as Node3D).visible = beast
	var aura: Node3D = hero.get_node_or_null("LoboAura")
	if beast and aura == null and hero.room.has_method("make_ring"):
		var ring: MeshInstance3D = hero.room.make_ring(Color(1.0, 0.15, 0.2))
		ring.name = "LoboAura"
		ring.position = Vector3(0, 0.09, 0)
		ring.scale = Vector3.ONE * 1.7
		var mat := ring.material_override as ShaderMaterial
		mat.set_shader_parameter("progress", 1.0)
		mat.set_shader_parameter("fill", 0.4)
		hero.add_child(ring)
	elif not beast and aura:
		aura.queue_free()
	hero.set_shader("rim_color", Color(1.0, 0.2, 0.25) if beast else hero.data.get("rim", Color(1.0, 0.82, 0.55)))
	hero.set_shader("rim_strength", 0.9 if beast else 0.35)
	hero.set_run_animation(&"Running_B" if beast else &"Running_A")
	hero.room.dash_puff(hero.global_position)
	if not beast:
		hero.room.banner("The Lobo form fades.", 0.8)


static func is_beast(hero: Hero3D) -> bool:
	return hero.form_left > 0.0 and hero.data["special"] == "lobo"


static func move_mult(hero: Hero3D) -> float:
	return 1.25 if is_beast(hero) else 1.0


static func attack_haste(hero: Hero3D) -> float:
	return 1.4 if is_beast(hero) else 1.0


static func damage_taken_mult(hero: Hero3D) -> float:
	return 0.9 if is_beast(hero) else 1.0


## The special meter does not fill while a form or grove is still active.
static func charge_mult(hero: Hero3D) -> float:
	return 0.0 if hero.form_left > 0.0 else 1.0


## A homing petal: curves after its target, re-aims if it dies, never misses
## for long. Damage counts as a main-attack shot.
class Petal extends Node3D:
	var room: Node3D
	var target: Node3D
	var damage := 7.0
	var size := 0.2
	var velocity := Vector3.ZERO
	var life := 2.6
	var _mesh: MeshInstance3D

	func _ready() -> void:
		_mesh = MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radius = size
		sphere.height = size * 1.0
		sphere.radial_segments = 8
		sphere.rings = 4
		_mesh.mesh = sphere
		_mesh.scale = Vector3(1.6, 0.7, 0.9)
		_mesh.material_override = HeroKits3D._glow(PETAL_COLOR, 3.2)
		_mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_mesh)
		var halo := MeshInstance3D.new()
		var halo_mesh := SphereMesh.new()
		halo_mesh.radius = size * 2.0
		halo_mesh.height = size * 4.0
		halo_mesh.radial_segments = 8
		halo_mesh.rings = 4
		halo.mesh = halo_mesh
		var soft := StandardMaterial3D.new()
		soft.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		soft.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		soft.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		soft.albedo_color = Color(PETAL_COLOR.r * 0.4, PETAL_COLOR.g * 0.4, PETAL_COLOR.b * 0.4, 0.35)
		halo.material_override = soft
		halo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(halo)

	func _process(delta: float) -> void:
		life -= delta
		_mesh.rotation.y += delta * 9.0
		if life <= 0.0 or not room.fighting:
			queue_free()
			return
		if target == null or not is_instance_valid(target) or target.dead:
			target = room.nearest_enemy(global_position, 12.0)
		var speed := 13.0
		if target:
			var goal: Vector3 = target.global_position + Vector3.UP * 0.9 - global_position
			var steer := minf(1.0, delta * (5.0 + (2.6 - life) * 6.0))
			velocity = velocity.lerp(goal.normalized() * speed, steer)
			if goal.length() < 0.7 + target.radius * 0.6:
				var push := velocity.normalized() * 0.8
				push.y = 0.0
				room.damage_enemy(target, damage, push, "shot")
				queue_free()
				return
		global_position += velocity * delta


## Diwata's blooming grove: a ring of flowers. Its first bloom roots the foes
## inside; then it slows and hurts them and heals the hero while she stands in it.
class Grove extends Node3D:
	var room: Node3D
	var hero: Hero3D
	var reach := 5.5
	var damage := 7.0
	var _left := GROVE_SECONDS
	var _tick := 0.0
	var _ring_mat: ShaderMaterial
	var _flowers: Array[Node3D] = []

	func _ready() -> void:
		var ring: MeshInstance3D = room.make_ring(GROVE_COLOR)
		ring.position = Vector3(0, 0.07, 0)
		ring.scale = Vector3.ONE * reach
		_ring_mat = ring.material_override
		_ring_mat.set_shader_parameter("fill", 0.35)
		_ring_mat.set_shader_parameter("thickness", 0.05)
		_ring_mat.set_shader_parameter("progress", 0.0)
		add_child(ring)
		var grow := create_tween()
		grow.tween_method(func(v: float) -> void: _ring_mat.set_shader_parameter("progress", v), 0.0, 1.0, 0.35).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
		var stem := Look3D.flat(Color(0.3, 0.65, 0.35), 0.02)
		var petal_mesh := SphereMesh.new()
		petal_mesh.radius = 0.2
		petal_mesh.height = 0.16
		petal_mesh.radial_segments = 8
		petal_mesh.rings = 3
		var stem_mesh := CylinderMesh.new()
		stem_mesh.top_radius = 0.04
		stem_mesh.bottom_radius = 0.06
		stem_mesh.height = 0.6
		stem_mesh.radial_segments = 5
		stem_mesh.rings = 1
		var count := 14
		for i in count:
			var a := TAU * i / count + randf_range(-0.15, 0.15)
			var r := reach * (0.92 if i % 2 == 0 else randf_range(0.35, 0.7))
			var flower := Node3D.new()
			flower.position = Vector3(cos(a) * r, 0, sin(a) * r)
			flower.scale = Vector3.ONE * 0.01
			add_child(flower)
			var s := MeshInstance3D.new()
			s.mesh = stem_mesh
			s.material_override = stem
			s.position = Vector3(0, 0.3, 0)
			flower.add_child(s)
			var bloom := MeshInstance3D.new()
			bloom.mesh = petal_mesh
			bloom.material_override = HeroKits3D._glow(PETAL_COLOR if i % 3 else Color(1.0, 0.9, 0.55), 2.0)
			bloom.position = Vector3(0, 0.65, 0)
			bloom.scale = Vector3(1.4, 0.7, 1.4)
			bloom.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			flower.add_child(bloom)
			var pop := flower.create_tween()
			pop.tween_interval(0.04 * i)
			pop.tween_property(flower, "scale", Vector3.ONE * randf_range(1.1, 1.6), 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
			_flowers.append(flower)
		if room.get("vfx"):
			room.vfx.pillar(global_position, GROVE_COLOR, 1.2, 0.8)
		# The first bloom bursts and roots everything inside.
		room.hit_area(global_position, reach, damage * 1.2, GROVE_COLOR, true, "special", 1.2)
		Fx.play("heal", 0.05, -3.0)

	func _process(delta: float) -> void:
		_left -= delta
		_tick -= delta
		if _left <= 0.0 or not room.fighting:
			_wither()
			return
		_ring_mat.set_shader_parameter("alpha", 0.75 + 0.25 * sin(_left * 6.0))
		if _tick <= 0.0:
			_tick = 0.5
			for foe in room.enemies_near(global_position, reach, 60):
				room.damage_enemy(foe, damage * 0.6, Vector3.ZERO, "special", false)
				foe.chill(1.0)
			if hero and is_instance_valid(hero) and not hero.dead:
				var gap := hero.global_position - global_position
				gap.y = 0.0
				if gap.length() < reach + hero.radius:
					hero.health = minf(hero.max_health, hero.health + 1.0)
					if int(_left * 2.0) % 2 == 0:
						room.damage_number(hero.global_position + Vector3.UP * 2.4, 2, Color(0.5, 1.0, 0.6))

	func _wither() -> void:
		set_process(false)
		var fade := create_tween()
		fade.tween_method(func(v: float) -> void: _ring_mat.set_shader_parameter("alpha", v), 1.0, 0.0, 0.4)
		for flower in _flowers:
			fade.parallel().tween_property(flower, "scale", Vector3.ONE * 0.01, 0.4)
		fade.tween_callback(queue_free)

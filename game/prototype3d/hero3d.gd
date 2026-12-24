# Author: Karl Bien Madrid
class_name Hero3D
extends Actor3D
## The player in the 3D run. One of four heroes (CC0 KayKit stand-ins for
## Karl's creatures), each with its own automatic main attack and special.
## Runs, dashes (with safe frames), and owns the auto weapons (`Arsenal3D`).
## Every stat is worked out from the run: blessings, boons, relics, omen,
## room twist and Bathala's shrine.

signal died

var room: Node3D
var data: Dictionary
var arsenal: Arsenal3D
var speed := 6.5
var attack_interval := 1.3
var attack_damage := 14.0
var area := 1.0
var crit := 0.0
var pickup := 3.2
var regen := 0.0
var xp_mult := 1.0
var dash_charges := 2
var max_dash_charges := 2
var special_meter := 0.0
var special_rate := 1.0
var damage_taken := 1.0
var body_scale := 1.0
var form_left := 0.0 # seconds left in a shapeshift (Aswang's Lobo), see HeroKits3D

var _attack_left := 0.8
var _attack_count := 0
var _dash_left := 0.0
var _dash_dir := Vector3.FORWARD
var _dash_refill := 0.0
var _dash_refill_time := 1.1
var _hurt_safe := 0.0
var _special_left := 0.0
var _special_tick := 0.0
var _special_targets: Array = []
var _move := Vector3.ZERO
var _undertow_left := 5.0


func _ready() -> void:
	data = Data3D.HEROES[Run3D.hero_id]
	recalc(true)
	var scene: PackedScene = load("res://prototype3d/models/%s.glb" % data["model"])
	build_model(scene, body_scale, data.get("tint", Color(1.0, 0.97, 0.92)), data.get("rim", Color(1.0, 0.82, 0.55)))
	HeroKits3D.dress(Run3D.hero_id, model)
	_attach(data.get("weapon", ""), "handslot_r")
	_attach(data.get("offhand", ""), "handslot_l")
	if data["attack"] in ["bolt", "petal"]:
		set_run_animation(&"Running_B")
	arsenal = Arsenal3D.new()
	arsenal.hero = self
	arsenal.room = room
	add_child(arsenal)


func _attach(item: String, slot: String) -> void:
	if item == "":
		return
	var hand: Node3D = model.find_child(slot, true, false)
	if hand:
		var thing: Node3D = (load("res://prototype3d/models/%s.gltf" % item) as PackedScene).instantiate()
		hand.add_child(thing)
		materials.append_array(Look3D.apply(thing, Color.WHITE, Color(1.0, 0.82, 0.55), 0.03))


## Work out every stat from the run. `fresh` = start of a room (sets HP).
func recalc(fresh := false) -> void:
	var p := Run3D.passives
	var omen := Run3D.omen
	var twist := Run3D.twist
	body_scale = 0.78 if omen == "maliit" else 1.35 if omen == "higante" else 1.0
	radius = 0.55 * body_scale
	var hp: float = data["hp"] + Run3D.plv("tibay") * 25 + SaveData.bonus("max_health") + Run3D.bonus_hp
	if Run3D.has("tabak"):
		hp -= 20
	hp *= 0.75 if omen == "maliit" else 1.5 if omen == "higante" else 0.7 if omen == "sugarol" else 0.8 if omen == "adarna" else 1.0
	var old_max := max_health
	max_health = maxf(20.0, round(hp))
	if fresh:
		health = max_health if Run3D.health < 0.0 else minf(Run3D.health, max_health)
	elif max_health > old_max:
		health = minf(max_health, health + (max_health - old_max))
	health = minf(health, max_health)
	speed = data["speed"] * (1.0 + 0.08 * Run3D.plv("liksi")) + SaveData.bonus("move_speed") / 40.0
	if Run3D.has("bagwis"):
		speed *= 1.15
	speed *= 1.2 if omen == "maliit" else 0.85 if omen == "higante" else 1.0
	if twist == "haste":
		speed *= 1.3
	area = (1.0 + 0.15 * Run3D.plv("lawak")) * (1.3 if omen == "higante" else 1.0)
	crit = 0.08 * Run3D.plv("suwerte") + (0.05 if Run3D.has("buwaya") else 0.0)
	pickup = 3.2 * (1.0 + 0.5 * Run3D.plv("hatak")) * (1.25 if Run3D.has("bagwis") else 1.0)
	regen = 0.5 * Run3D.plv("sigla")
	xp_mult = (1.0 + 0.15 * Run3D.plv("talino")) * (1.5 if omen == "pula" else 1.0) * (1.0 + Meta3D.bonus("xp") / 100.0)
	max_dash_charges = 2 + Meta3D.bonus_int("dash") + (1 if Run3D.boons.has("veil") else 0) + (1 if Run3D.has("habagat") else 0)
	_dash_refill_time = 0.8 if Run3D.has("habagat") else 1.1
	if fresh:
		dash_charges = max_dash_charges
	special_rate = 1.5 if Run3D.has("tambuli") else 1.0
	damage_taken = (0.8 if Run3D.has("bato") else 1.0) * maxf(0.5, 1.0 - 0.06 * Run3D.plv("kalasag"))
	match data["attack"]:
		"slam":
			attack_interval = 1.3
			attack_damage = 15.0
		"bolt":
			attack_interval = 0.4
			attack_damage = 12.0
		"slash":
			attack_interval = 0.4
			attack_damage = 10.0
		"cleave":
			attack_interval = 0.95
			attack_damage = 19.0
		_:
			var kit := HeroKits3D.base_attack(data["attack"])
			attack_interval = kit.x
			attack_damage = kit.y
	attack_damage += SaveData.bonus("attack_damage")
	attack_interval *= pow(0.9, Run3D.plv("bilis"))


## Global damage multiplier (blessings, relics, boons), used by every hit.
func damage_mult() -> float:
	var m := 1.0 + 0.15 * Run3D.plv("lakas")
	if Run3D.has("tabak"):
		m *= 1.3
	if Run3D.has("hiyas") and health >= max_health - 0.5:
		m *= 1.35
	if Run3D.boons.has("fury"):
		m *= 1.0 + 0.5 * (1.0 - health / max_health)
	if Run3D.boons.has("tidal"):
		m *= 1.2
	if Run3D.has("kayamanan"):
		m *= 1.0 + minf(0.4, Run3D.ginto * 0.002)
	return m


func _process(delta: float) -> void:
	if dead:
		return
	var push := _process_body(delta)
	HeroKits3D.tick(self, delta)
	_hurt_safe = maxf(0.0, _hurt_safe - delta)
	if regen > 0.0:
		health = minf(max_health, health + regen * delta)
	var input := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	if room.frozen:
		input = Vector2.ZERO
	var wanted := Vector3(input.x, 0, input.y)
	if wanted.length() > 1.0:
		wanted = wanted.normalized()
	_move = _move.lerp(wanted, minf(1.0, delta * 14.0))
	if dash_charges < max_dash_charges:
		_dash_refill += delta
		if _dash_refill >= _dash_refill_time:
			_dash_refill = 0.0
			dash_charges += 1
	if Input.is_action_just_pressed("dash") and not room.frozen:
		try_dash(wanted)
	var velocity := _move * speed * HeroKits3D.move_mult(self)
	if _dash_left > 0.0:
		_dash_left -= delta
		velocity = _dash_dir * 17.0
		face(_dash_dir, delta, 30.0)
	elif _special_left > 0.0 and data["special"] == "stampede":
		velocity = _move * speed * 1.35
	else:
		face(_move, delta)
	global_position += velocity * delta + push
	global_position = room.keep_inside(global_position, radius)
	set_run_amount(_move.length() * 1.2)
	if room.frozen or not room.fighting:
		return
	if Run3D.boons.has("undertow"):
		_undertow_left -= delta
		if _undertow_left <= 0.0:
			_undertow_left = 5.0
			room.undertow(global_position, 7.0 * area, attack_damage * 0.8)
	if Input.is_action_just_pressed("special") and special_meter >= 1.0 and _special_left <= 0.0:
		_start_special()
	if _special_left > 0.0:
		_special_left -= delta
		_special_tick -= delta
		_run_special(delta)
		if data["special"] == "stampede":
			return
	_attack_left -= delta
	if _attack_left <= 0.0:
		_attack_left = attack_interval / HeroKits3D.attack_haste(self)
		_main_attack(1.0)


func try_dash(wanted: Vector3) -> void:
	if dash_charges <= 0 or _dash_left > 0.0:
		return
	dash_charges -= 1
	_dash_left = 0.24
	_hurt_safe = maxf(_hurt_safe, 0.45 if Run3D.boons.has("veil") else 0.3)
	_dash_dir = wanted.normalized() if wanted.length() > 0.1 else facing()
	play_action(&"Dodge_Forward", 1.7)
	room.dash_puff(global_position)
	Fx.play("dash", 0.1, -4.0)
	if Run3D.boons.has("gale"):
		room.chain_burst(global_position, 3.5 * area, attack_damage * 0.9)


func facing() -> Vector3:
	return Vector3(sin(model.rotation.y), 0, cos(model.rotation.y))


## Points at the nearest foe, or straight ahead when there is none. With
## the right stick held (gamepad), the foe nearest that direction instead,
## or the stick's direction itself.
func aim(max_range: float) -> Vector3:
	var stick := Gamepad3D.aim_vector()
	if stick.length() > 0.35:
		return Gamepad3D.stick_aim(self, Vector3(stick.x, 0, stick.y).normalized(), max_range)
	var target: Node3D = room.nearest_enemy(global_position, max_range)
	if target:
		var d := target.global_position - global_position
		d.y = 0.0
		if d.length() > 0.01:
			return d.normalized()
	return facing()


func _main_attack(power: float) -> void:
	_attack_count += 1
	if HeroKits3D.handles_attack(data["attack"]):
		HeroKits3D.main_attack(self, power)
	match data["attack"]:
		"slam":
			play_attack(&"2H_Melee_Attack_Chop", 1.9)
			_later(0.24, func() -> void: room.hit_area(global_position, 4.0 * area, attack_damage * power, Color(1.0, 0.78, 0.35), true, "main"))
		"bolt":
			var target: Node3D = room.nearest_enemy(global_position, 15.0)
			if target == null:
				_attack_left = 0.15
				return
			play_attack(&"Spellcast_Shoot", 2.2)
			var dir := aim(15.0)
			face(dir, 1.0, 1.0)
			_later(0.12, func() -> void: room.shoot(global_position + Vector3.UP * 1.2 + dir * 0.6, dir, 16.0, attack_damage * power, Color(1.0, 0.55, 0.2), 0, false, 0.32 * sqrt(area)))
		"slash":
			var dir := aim(6.0)
			face(dir, 1.0, 1.0)
			play_attack(&"Dualwield_Melee_Attack_Slice", 2.4)
			_later(0.1, func() -> void: room.hit_cone(global_position, dir, 3.3 * area, 110.0, attack_damage * power, Color(0.8, 0.6, 1.0)))
		"cleave":
			var dir := aim(6.0)
			face(dir, 1.0, 1.0)
			play_attack(&"1H_Melee_Attack_Slice_Horizontal", 1.8)
			_later(0.18, func() -> void: room.hit_cone(global_position, dir, 3.8 * area, 210.0, attack_damage * power, Color(0.65, 1.0, 0.55), 2.0))
	if power >= 1.0:
		if Run3D.boons.has("echo"):
			_later(0.32, func() -> void: _main_attack(0.5))
		if Run3D.boons.has("thunder") and _attack_count % 4 == 0:
			for i in 3:
				_later(0.1 + i * 0.12, func() -> void:
					var foe: Node3D = room.random_enemy()
					if foe:
						room.lightning(foe, attack_damage * 1.2))


func _later(seconds: float, what: Callable) -> void:
	get_tree().create_timer(seconds, false).timeout.connect(_run_later.bind(what))


func _run_later(what: Callable) -> void:
	if not dead and is_inside_tree() and what.is_valid():
		what.call()


func _start_special() -> void:
	special_meter = 0.0
	if HeroKits3D.handles_special(data["special"]):
		HeroKits3D.start_special(self)
	match data["special"]:
		"stampede":
			_special_left = 2.4
			_hurt_safe = 2.4
			play_action(&"2H_Melee_Attack_Spinning", 1.0)
		"firestorm":
			_special_left = 3.0
			_hurt_safe = 0.6
			play_action(&"Spellcast_Long", 1.0)
		"shadowstep":
			_special_targets = room.enemies_near(global_position, 14.0, 10)
			_special_left = 0.13 * _special_targets.size() + 0.1
			_hurt_safe = _special_left + 0.4
		"quake":
			_special_left = 0.1
			_hurt_safe = 0.8
			play_action(&"2H_Melee_Attack_Chop", 1.2)
			_later(0.35, func() -> void:
				room.hit_area(global_position, 9.0 * area, attack_damage * 2.2, Color(0.7, 1.0, 0.5), true, "special", 2.0)
				room.shake(0.8))
	room.shake(0.4)
	Fx.play("special")
	room.banner(data["special_name"] + "!", 1.0)


func _run_special(delta: float) -> void:
	match data["special"]:
		"stampede":
			model.rotation.y += delta * 14.0
			if _special_tick <= 0.0:
				_special_tick = 0.2
				room.hit_area(global_position, 3.0 * area, attack_damage * 0.8, Color(1.0, 0.45, 0.2), false, "special")
		"firestorm":
			if _special_tick <= 0.0:
				_special_tick = 0.14
				var foe: Node3D = room.random_enemy()
				var spot: Vector3 = foe.global_position if foe else global_position + Vector3(randf_range(-6, 6), 0, randf_range(-6, 6))
				room.meteor(spot + Vector3(randf_range(-1, 1), 0, randf_range(-1, 1)), 2.0 * area, attack_damage * 2.5, 0.35, false)
		"shadowstep":
			if _special_tick <= 0.0 and not _special_targets.is_empty():
				_special_tick = 0.13
				var foe: Node3D = _special_targets.pop_front()
				if is_instance_valid(foe) and not foe.dead:
					var side := (global_position - foe.global_position)
					side.y = 0.0
					global_position = room.keep_inside(foe.global_position + side.normalized() * 1.0, radius)
					face(foe.global_position - global_position, 1.0, 1.0)
					play_attack(&"Dualwield_Melee_Attack_Stab", 3.0)
					room.dash_puff(global_position)
					room.damage_enemy(foe, attack_damage * 4.0, Vector3.ZERO, "special")


func hurt(amount: float, from: Vector3) -> void:
	if dead or _hurt_safe > 0.0 or room.frozen or not room.can_hurt_hero():
		return
	if arsenal.block_hit():
		_hurt_safe = 0.5
		return
	amount *= damage_taken * HeroKits3D.damage_taken_mult(self)
	health -= amount
	Achievements3D.on_hero_hurt()
	Fx.play("hurt", 0.1)
	_hurt_safe = 0.6
	flash(1.0)
	set_shader("flash_color", Color(1.0, 0.25, 0.25))
	knock((global_position - from).normalized() * 3.0)
	room.shake(0.3)
	room.damage_number(global_position + Vector3.UP * 2.4, int(amount), Color(1.0, 0.35, 0.3))
	if health <= 0.0:
		if Run3D.has("mutya") and not Run3D.revived:
			Run3D.revived = true
			health = max_health * 0.5
			_hurt_safe = 2.5
			room.banner("Mutya ng Buhay: you rise again!", 2.5)
			room.hit_area(global_position, 6.0, 60.0, Color(1.0, 0.9, 0.6), true, "relic")
			play_action(&"Cheer", 1.4)
			return
		if Meta3D.level("second_life") > 0 and not Run3D.shrine_revived:
			Run3D.shrine_revived = true
			health = max_health * Meta3D.bonus("second_life")
			_hurt_safe = 2.5
			room.banner("Pangalawang Buhay: Bathala lifts you up!", 2.5)
			room.hit_area(global_position, 6.0, 40.0, Color(1.0, 0.9, 0.6), true, "relic")
			play_action(&"Cheer", 1.4)
			return
		health = 0.0
		dead = true
		play_solo(&"Death_A")
		died.emit()
	else:
		play_action(&"Hit_A", 1.4)


func heal(amount: float) -> void:
	if dead:
		return
	health = minf(max_health, health + amount)
	if amount >= 5.0:
		Fx.play("heal", 0.05, -4.0)
	room.damage_number(global_position + Vector3.UP * 2.4, int(amount), Color(0.5, 1.0, 0.6))


func add_special(amount: float) -> void:
	special_meter = minf(1.0, special_meter + amount * special_rate * HeroKits3D.charge_mult(self))


func is_safe() -> bool:
	return _hurt_safe > 0.0

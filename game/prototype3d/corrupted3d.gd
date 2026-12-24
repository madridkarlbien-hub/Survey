# Author: Karl Bien Madrid
class_name Corrupted3D
extends Actor3D
## A corrupted foe (CC0 skeletons standing in for Karl's Evil creatures).
## Kinds: minion (chases, chops), rogue (lunges), mage (keeps away, shoots),
## warrior (brute with a heavy chop). Golden champions are tougher versions.
## Bosses (kalansay, mangkukulam, hari) cycle telegraphed attack patterns.
## Every attack is telegraphed on the ground so it can be dodged.

const MODELS := {
	"minion": "Skeleton_Minion", "rogue": "Skeleton_Rogue", "mage": "Skeleton_Mage", "warrior": "Skeleton_Warrior",
	"kalansay": "Skeleton_Warrior", "mangkukulam": "Skeleton_Mage", "hari": "Skeleton_Warrior",
}
const STATS := { # hp, speed, damage, radius, scale
	"minion": [24.0, 3.7, 10.0, 0.45, 1.0],
	"rogue": [30.0, 4.7, 13.0, 0.45, 1.0],
	"mage": [28.0, 2.9, 12.0, 0.45, 1.0],
	"warrior": [100.0, 2.6, 22.0, 0.8, 1.35],
	"kalansay": [1200.0, 2.8, 22.0, 1.5, 2.6],
	"mangkukulam": [1900.0, 3.0, 20.0, 1.3, 2.4],
	"hari": [2700.0, 3.0, 26.0, 1.6, 2.9],
}

var room: Node3D
var hero: Hero3D
var kind := "minion"
var big := false
var boss := false
var elite := false
var speed := 3.2
var damage := 8.0
var burn_dps := 0.0
var _burn_left := 0.0
var _burn_tick := 0.0
var _slow_left := 0.0
var _stun_left := 0.0
var _state := "spawn"
var _timer := 0.0
var _attack_cooldown := 0.0
var _telegraph: MeshInstance3D
var _stagger := 0.0
var _death_time := 0.0
var _lunge_dir := Vector3.ZERO
var _pattern := 0
var _enraged := false
var _hp_mult := 1.0
var _spawn_total := 0.0
var _touch_left := 0.0


func setup(new_kind: String, is_elite := false, hp_mult := 1.0, dmg_mult := 1.0) -> void:
	kind = new_kind
	elite = is_elite
	boss = kind in ["kalansay", "mangkukulam", "hari"]
	big = boss or kind == "warrior" or elite
	var s: Array = STATS[kind]
	max_health = s[0] * hp_mult * (3.5 if elite else 1.0)
	speed = s[1] * (1.15 if elite else 1.0) * randf_range(0.92, 1.08)
	damage = s[2] * dmg_mult * (1.3 if elite else 1.0)
	radius = s[3] * (1.25 if elite else 1.0)
	_hp_mult = s[4] * (1.3 if elite else 1.0)
	if Run3D.omen == "bagyo":
		speed *= 1.1
	if Run3D.twist == "haste":
		speed *= 1.3
	health = max_health


func _ready() -> void:
	var tint := Color(0.5, 0.46, 0.5)
	var rim := Color(1.0, 0.2, 0.25)
	if elite:
		tint = Color(0.95, 0.75, 0.35)
		rim = Color(1.0, 0.8, 0.3)
	elif boss:
		tint = Color(0.42, 0.36, 0.42)
	var scene: PackedScene = load("res://prototype3d/models/%s.glb" % MODELS[kind])
	build_model(scene, _hp_mult, tint, rim, Color(1.0, 0.15, 0.2) if not elite else Color(1.0, 0.85, 0.3))
	set_shader("corrupt", 0.0 if elite else 1.0 if big else 0.75)
	set_shader("rim_strength", 0.9 if elite else 0.6)
	match kind:
		"warrior", "kalansay":
			_attach("Skeleton_Blade")
		"hari":
			_attach("Skeleton_Axe")
		"mage", "mangkukulam":
			_attach("Skeleton_Staff")
		"rogue":
			_attach("Skeleton_Blade")
	var walk := &"Walking_D_Skeletons" if big else &"Running_C"
	if kind == "mage":
		walk = &"Walking_B"
	set_run_animation(walk)
	var rise := &"Spawn_Ground_Skeletons" if not boss else &"Skeletons_Awaken_Standing"
	play_solo(rise, 1.6 if not boss else 1.0)
	_timer = player_anim.get_animation(rise).length / (1.6 if not boss else 1.0)
	model.rotation.y = randf() * TAU
	if boss:
		_attack_cooldown = 1.5
	else:
		# A crimson ring marks where a foe is clawing out of the ground.
		_telegraph = room.telegraph(self, radius + 0.5, Color(0.9, 0.1, 0.2))
		_spawn_total = _timer


func _attach(item: String) -> void:
	var hand: Node3D = model.find_child("handslot_r", true, false)
	if hand:
		var thing: Node3D = (load("res://prototype3d/models/%s.gltf" % item) as PackedScene).instantiate()
		hand.add_child(thing)
		Look3D.apply(thing, Color(0.8, 0.75, 0.75), Color(1.0, 0.2, 0.25), 0.03)


func _process(delta: float) -> void:
	if dead:
		_death_time += delta
		if _death_time > 0.7:
			set_shader("dissolve", minf(1.0, (_death_time - 0.7) * 1.4))
		if _death_time > 1.6:
			queue_free()
		return
	if room.frozen:
		return
	var push := _process_body(delta)
	global_position += push
	_update_status(delta)
	if dead:
		return
	if _stun_left > 0.0:
		_stun_left -= delta
		set_run_amount(0.0)
		_cancel_telegraph()
		if _state in ["windup", "lunge", "cast", "boss"]:
			_state = "chase"
		global_position = room.keep_inside(global_position, radius)
		return
	var slow := 0.6 if _slow_left > 0.0 else 1.0
	_timer -= delta * slow
	_attack_cooldown -= delta * slow
	match _state:
		"spawn":
			if _spawn_total > 0.0:
				_telegraph_progress(1.0 - _timer / _spawn_total)
			if _timer <= 0.0:
				_cancel_telegraph()
				resume_tree()
				_state = "chase"
		"chase":
			if boss:
				_boss_think(delta, slow)
			else:
				_chase(delta, slow)
		"windup":
			face(hero.global_position - global_position, delta, 6.0)
			set_run_amount(0.0)
			_telegraph_progress(1.0 - _timer / 0.6)
			if _timer <= 0.0:
				_strike()
		"lunge_wind":
			set_run_amount(0.0)
			_telegraph_progress(1.0 - _timer / 0.55)
			if _timer <= 0.0:
				_cancel_telegraph()
				_state = "lunge"
				_timer = 0.32
				play_action(&"Dodge_Forward", 1.5)
		"lunge":
			global_position += _lunge_dir * 15.0 * delta
			if not hero.dead and hero.global_position.distance_to(global_position) < radius + hero.radius + 0.3:
				hero.hurt(damage, global_position)
			if _timer <= 0.0:
				_state = "recover"
				_timer = 0.6
		"cast":
			face(hero.global_position - global_position, delta, 8.0)
			set_run_amount(0.0)
			if _timer <= 0.0:
				_fire_bolts()
				_state = "recover"
				_timer = 0.5
		"boss":
			_boss_action(delta)
		"recover":
			set_run_amount(0.0)
			if _timer <= 0.0:
				_state = "chase"
	global_position = room.keep_inside(global_position, radius)


func _update_status(delta: float) -> void:
	if _slow_left > 0.0:
		_slow_left -= delta
		if _slow_left <= 0.0:
			set_shader("tint", Color(0.5, 0.46, 0.5) if not elite else Color(0.95, 0.75, 0.35))
	if _burn_left > 0.0:
		_burn_left -= delta
		_burn_tick -= delta
		if _burn_tick <= 0.0:
			_burn_tick = 0.5
			var dps := burn_dps * (2.0 if Run3D.boons.has("eclipse") and _slow_left > 0.0 else 1.0)
			room.damage_enemy(self, dps * 0.5, Vector3.ZERO, "burn", false)
			room.burn_puff(global_position)


func ignite(dps: float, seconds := 3.0) -> void:
	burn_dps = maxf(burn_dps, dps)
	_burn_left = maxf(_burn_left, seconds)


func is_burning() -> bool:
	return _burn_left > 0.0


func chill(seconds: float) -> void:
	_slow_left = maxf(_slow_left, seconds)
	set_shader("tint", Color(0.55, 0.7, 1.0))


func stun(seconds: float) -> void:
	if boss:
		seconds *= 0.3
	_stun_left = maxf(_stun_left, seconds)


func _chase(delta: float, slow: float) -> void:
	if hero.dead:
		set_run_amount(0.0)
		return
	var to_hero := hero.global_position - global_position
	to_hero.y = 0.0
	var distance := to_hero.length()
	_stagger = maxf(0.0, _stagger - delta)
	var direction := to_hero / maxf(distance, 0.001)
	# Bumping into a foe hurts a little (crowds are dangerous).
	_touch_left -= delta
	if distance < radius + hero.radius + 0.15 and _touch_left <= 0.0:
		_touch_left = 0.8
		hero.hurt(damage * (0.2 + 0.08 * Run3D.act), global_position)
	if kind == "mage":
		if distance < 5.5:
			direction = -direction
		elif distance < 8.5:
			direction = direction.rotated(Vector3.UP, PI / 2.0) * 0.6
		if _attack_cooldown <= 0.0 and distance < 13.0:
			_state = "cast"
			_timer = 0.7
			_attack_cooldown = 2.6
			play_action(&"Spellcast_Shoot", 0.9)
			_telegraph = room.telegraph(self, 0.9, Color(1.0, 0.3, 0.6))
			get_tree().create_timer(0.7, false).timeout.connect(_cancel_telegraph)
			return
	elif kind == "rogue" and distance < 6.5 and distance > 2.0 and _attack_cooldown <= 0.0:
		_state = "lunge_wind"
		_timer = 0.55
		_attack_cooldown = 2.0
		_lunge_dir = to_hero.normalized()
		face(_lunge_dir, 1.0, 1.0)
		play_action(&"Block", 1.2)
		_telegraph = room.telegraph_line(global_position, _lunge_dir, 5.2, 0.7)
		return
	else:
		var reach := radius + hero.radius + (0.9 if big else 0.55)
		if distance < reach and _attack_cooldown <= 0.0 and _stagger <= 0.0:
			_begin_windup()
			return
	direction += room.separation(self) * 1.4
	direction = room.world.steer(global_position, direction, radius)
	var stagger := 0.25 if _stagger > 0.0 else 1.0
	global_position += direction * speed * stagger * slow * delta
	face(direction if kind != "mage" else to_hero, delta, 8.0)
	set_run_amount(stagger * slow)


func _begin_windup() -> void:
	_state = "windup"
	_timer = 0.6
	play_action(&"1H_Melee_Attack_Chop" if not big else &"2H_Melee_Attack_Chop", 1.1 if not big else 0.85)
	_telegraph = room.telegraph(self, radius + (1.6 if big else 1.1))


func _strike() -> void:
	_cancel_telegraph()
	var reach := radius + hero.radius + (1.6 if big else 1.1)
	if not hero.dead and hero.global_position.distance_to(global_position) < reach:
		hero.hurt(damage, global_position)
	_state = "recover"
	_timer = 0.5
	_attack_cooldown = 1.3 if not big else 2.0


func _fire_bolts() -> void:
	var dir := hero.global_position - global_position
	dir.y = 0.0
	dir = dir.normalized()
	var spread := 3 if Run3D.act >= 2 or elite else 1
	for i in spread:
		var d := dir.rotated(Vector3.UP, (i - (spread - 1) / 2.0) * 0.28)
		room.shoot(global_position + Vector3.UP * 1.2 + d * 0.5, d, 9.5, damage, Color(1.0, 0.25, 0.55), 0, true, 0.28)


func _telegraph_progress(t: float) -> void:
	if _telegraph:
		(_telegraph.material_override as ShaderMaterial).set_shader_parameter("progress", clampf(t, 0.0, 1.0))


func _cancel_telegraph() -> void:
	if is_instance_valid(_telegraph):
		_telegraph.queue_free()
	_telegraph = null


# --- Bosses ------------------------------------------------------------------

func _boss_think(delta: float, slow: float) -> void:
	if hero.dead:
		set_run_amount(0.0)
		return
	if not _enraged and health < max_health * 0.5:
		_enraged = true
		speed *= 1.25
		room.banner("%s is enraged!" % room.boss_name(), 2.0)
		room.shake(0.6)
		set_shader("corrupt", 1.6)
	var to_hero := hero.global_position - global_position
	to_hero.y = 0.0
	var distance := to_hero.length()
	if _attack_cooldown <= 0.0:
		_begin_pattern(distance)
		return
	var want := 2.5 if kind != "mangkukulam" else 7.0
	var direction: Vector3 = room.world.steer(global_position, to_hero, radius) * (1.0 if distance > want else -0.4)
	global_position += direction * speed * slow * delta
	face(to_hero, delta, 5.0)
	set_run_amount(slow if distance > want else 0.3)


func _begin_pattern(distance: float) -> void:
	var options: Array
	match kind:
		"kalansay":
			options = ["slam", "charge", "summon", "slam", "charge"]
		"mangkukulam":
			options = ["ring", "volley", "blink", "summon", "volley"]
		_:
			options = ["slam", "charge", "ring", "volley", "summon", "charge"]
	var move: String = options[_pattern % options.size()]
	_pattern += 1
	if move == "slam" and distance > 7.0:
		move = "charge"
	_state = "boss"
	set_meta("move", move)
	set_run_amount(0.0)
	var quick := 0.75 if _enraged else 1.0
	match move:
		"slam":
			_timer = 1.1 * quick
			play_action(&"2H_Melee_Attack_Chop", 0.6)
			_telegraph = room.telegraph(self, 5.0)
		"charge":
			_timer = 0.9 * quick
			_lunge_dir = (hero.global_position - global_position).normalized()
			_lunge_dir.y = 0.0
			face(_lunge_dir, 1.0, 1.0)
			play_action(&"Taunt", 1.4)
			_telegraph = room.telegraph_line(global_position, _lunge_dir, 13.0, radius * 1.6)
		"summon":
			_timer = 1.2
			play_action(&"Spellcast_Summon", 1.0)
		"ring":
			_timer = 0.9 * quick
			play_action(&"Spellcast_Raise", 1.0)
			_telegraph = room.telegraph(self, 2.5, Color(1.0, 0.3, 0.6))
		"volley":
			_timer = 0.7 * quick
			play_action(&"Spellcast_Shoot", 0.8)
		"blink":
			_timer = 0.5
			set_shader("dissolve", 0.6)
	set_meta("left", 0)


func _boss_action(delta: float) -> void:
	var move: String = get_meta("move")
	_telegraph_progress(1.0 - _timer / 1.0)
	if move == "charge" and get_meta("left") == 1:
		global_position += _lunge_dir * 16.0 * delta
		if not hero.dead and hero.global_position.distance_to(global_position) < radius + hero.radius + 0.4:
			hero.hurt(damage, global_position)
		if _timer <= 0.0:
			_end_pattern(1.2)
		return
	if _timer > 0.0:
		return
	_cancel_telegraph()
	match move:
		"slam":
			room.hit_hero_area(global_position, 5.0, damage * 1.3)
			room.hit_area(global_position, 5.0, 0.0, Color(1.0, 0.25, 0.25), true, "enemy")
			room.shake(0.7)
			_end_pattern(1.4)
		"charge":
			set_meta("left", 1)
			_timer = 0.8
			play_action(&"Dodge_Forward", 0.8)
		"summon":
			for i in (3 if not _enraged else 5):
				room.spawn_enemy("minion" if kind == "kalansay" else "rogue" if kind == "mangkukulam" else ["minion", "rogue", "mage"][i % 3], false, global_position + Vector3(randf_range(-4, 4), 0, randf_range(-4, 4)))
			_end_pattern(2.0)
		"ring":
			var n := 14 if not _enraged else 20
			var turn := randf() * TAU
			for i in n:
				var d := Vector3(cos(TAU * i / n + turn), 0, sin(TAU * i / n + turn))
				room.shoot(global_position + Vector3.UP * 1.5 + d, d, 6.5, damage * 0.8, Color(1.0, 0.25, 0.55), 0, true, 0.34)
			_end_pattern(1.3)
		"volley":
			var dir := (hero.global_position - global_position)
			dir.y = 0.0
			dir = dir.normalized()
			var n := 5 if not _enraged else 7
			for i in n:
				var d := dir.rotated(Vector3.UP, (i - (n - 1) / 2.0) * 0.18)
				room.shoot(global_position + Vector3.UP * 1.5 + d, d, 9.5, damage * 0.8, Color(1.0, 0.25, 0.55), 0, true, 0.3)
			_end_pattern(1.0)
		"blink":
			var spot: Vector3 = hero.global_position + Vector3(randf_range(-1, 1), 0, randf_range(-1, 1)).normalized() * 8.0
			global_position = room.keep_inside(spot, radius)
			set_shader("dissolve", 0.0)
			room.hit_area(global_position, 2.5, 0.0, Color(1.0, 0.3, 0.6), false, "enemy")
			_end_pattern(0.6)
	if _enraged and kind == "hari" and randf() < 0.5:
		for i in 3:
			room.meteor(hero.global_position + Vector3(randf_range(-4, 4), 0, randf_range(-4, 4)), 1.8, damage, 1.0, true)


func _end_pattern(rest: float) -> void:
	_state = "chase"
	_attack_cooldown = rest * (0.7 if _enraged else 1.0)


func take_hit(amount: float, push: Vector3) -> void:
	if dead or _state == "spawn":
		return
	health -= amount
	flash(1.0)
	knock(push * (0.0 if boss else 0.35 if big else 1.0))
	if health <= 0.0:
		_die()
		return
	if _state == "chase" and not big:
		_stagger = 0.25
		play_action(&"Hit_A", 1.6)


func _die() -> void:
	dead = true
	_cancel_telegraph()
	set_shader("dissolve", 0.0)
	play_solo(&"Death_A", 1.3 if not boss else 0.7)
	room.on_enemy_died(self)

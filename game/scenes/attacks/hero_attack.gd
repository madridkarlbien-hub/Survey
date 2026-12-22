# Author: Karl Bien Madrid
class_name HeroAttack
extends Node2D
## The hero's automatic attack and special ability. What it does comes from the
## player's CharacterData (attack_kind, special_kind) and stats. Every hit goes
## through `strike()`, which adds boon effects and crits, shows damage numbers
## and fills the special meter. Must be a child of the Player.

const FIRST_ATTACK_DELAY := 0.8
## When nothing is in reach, look again this soon.
const RETRY_DELAY := 0.12
const EFFECT_TIME := 0.25
## Crescent Echo: the attack repeats this long after, weaker.
const ECHO_DELAY := 0.35
## Undertow pulls enemies within this many times the attack's size.
const UNDERTOW_REACH := 2.2
const LIGHTNING_JUMP_RANGE := 220.0
const LIGHTNING_COOLDOWN := 0.4
const LIGHTNING_TIME := 0.15
const LIGHTNING_COLOR := Color(0.95, 0.95, 0.45)
## Auto-aim looks this far for targets (lobs and petals).
const TARGET_RANGE := 560.0
const ORBIT_SPEED := 5.2
## Blades sweep between this share of their reach and the full reach.
const ORBIT_INNER := 0.35
const ORBIT_SWEEP_SPEED := 2.6
const BLADE_REACH := 26.0
const STAMPEDE_DASHES := 4
const STAMPEDE_DASH_TIME := 0.18
const STAMPEDE_SPEED := 900.0
const RING_COLOR := Color(1.0, 0.85, 0.4)

## 0 to 1. The special is ready at 1.
var special_meter := 0.0

var _player: Player
var _cooldown_left := FIRST_ATTACK_DELAY
var _echo_left := -1.0
## Init ng Gabi: a second repeat of the attack.
var _heat_left := -1.0
## Unos: counts attacks to call lightning on every third.
var _attack_count := 0
var _lightning_left := 0.0
## Short-lived visuals: {kind, pos, dir, radius, time, max_time, color}.
var _effects: Array[Dictionary] = []
var _bolts: Array[PackedVector2Array] = []
var _bolt_time_left := 0.0
var _orbit_angle := 0.0
## Orbit: enemy instance id -> seconds before the blades can hit it again.
var _orbit_hits := {}
var _struck: Array[Enemy] = []
## Timed specials (frenzy, blood moon).
var _special_left := 0.0
var _stampede_left := 0
var _stampede_time := 0.0
var _stampede_dir := Vector2.RIGHT
var _stampede_struck := {}
var _fire_rain_left := 0
var _fire_rain_time := 0.0


func _ready() -> void:
	_player = get_parent()


func _physics_process(delta: float) -> void:
	if _player.health <= 0:
		return
	var stats := _player.character
	if stats.attack_kind == "orbit":
		_update_orbit(delta)
	else:
		_cooldown_left -= delta * speed_multiplier()
		if _cooldown_left <= 0.0:
			if perform(1.0):
				_player.on_attack()
				_cooldown_left = stats.attack_cooldown
				if _player.get_boon("crescent_echo"):
					_echo_left = ECHO_DELAY
				if _player.get_boon("night_heat"):
					_heat_left = ECHO_DELAY * 1.6
				_tempest()
			else:
				_cooldown_left = RETRY_DELAY
	if _echo_left >= 0.0:
		_echo_left -= delta
		if _echo_left < 0.0:
			perform(_player.get_boon("crescent_echo").power)
	if _heat_left >= 0.0:
		_heat_left -= delta
		if _heat_left < 0.0 and _player.get_boon("night_heat"):
			perform(_player.get_boon("night_heat").power)
	_lightning_left = maxf(_lightning_left - delta, 0.0)
	_update_special(delta)
	if Input.is_action_just_pressed("special"):
		use_special()
	_update_effects(delta)


## Attack speed boost from the Tyanak's frenzy.
func speed_multiplier() -> float:
	return 3.0 if is_special_active("frenzy") else 1.0


func is_special_active(kind: String) -> bool:
	return _special_left > 0.0 and _player.character.special_kind == kind


## Do one attack now. Returns false when there was nothing to aim at.
func perform(scale := 1.0) -> bool:
	var stats := _player.character
	var damage := stats.attack_damage * scale
	_struck.clear()
	var done := true
	match stats.attack_kind:
		"pulse":
			_pulse(stats.attack_radius, damage, stats.attack_knockback)
			Fx.play("stomp", 0.08, -8.0)
		"lob":
			var targets := nearest_enemies(stats.attack_count, TARGET_RANGE)
			done = not targets.is_empty()
			for target in targets:
				# Aim where the enemy will be when the bomb lands.
				var lead := target.get_real_velocity() * HeroProjectile.LOB_TIME
				_lob(target.global_position + lead + Vector2(randf_range(-15, 15), randf_range(-15, 15)), damage)
		"bite":
			var target := nearest_enemy(stats.attack_radius * 1.2)
			done = target != null
			if done:
				_cone(global_position.direction_to(target.global_position), stats.attack_radius, 80.0, damage, stats.attack_knockback, "bite")
				Fx.play("hit", 0.15, -4.0)
		"beam":
			var target := nearest_enemy(stats.attack_radius)
			done = target != null
			if done:
				_beam(global_position.direction_to(target.global_position), stats.attack_radius, damage)
				Fx.play("zap", 0.1, -6.0)
		"petal":
			var targets := nearest_enemies(stats.attack_count, TARGET_RANGE)
			done = not targets.is_empty()
			for i in stats.attack_count:
				if targets.is_empty():
					break
				_petal(targets[i % targets.size()], damage, TAU * i / stats.attack_count)
			if done:
				Fx.play("shoot", 0.2, -10.0)
		"turret":
			if get_tree().get_nodes_in_group("hero_turrets").size() < stats.attack_count:
				_plant_turret(damage, 7.0)
			else:
				done = false
		"wave":
			var target := nearest_enemy(stats.attack_radius * 1.4)
			done = target != null
			if done:
				_cone(global_position.direction_to(target.global_position), stats.attack_radius, 110.0, damage, stats.attack_knockback, "wave")
				Fx.play("dash", 0.1, -6.0)
	if done:
		_undertow(stats.attack_radius)
		_chain_lightning()
	return done


## Hit one enemy, with boons, crits, damage numbers and special charge.
func strike(enemy: Enemy, damage: float, push := Vector2.ZERO, extra: Hit = null) -> void:
	if not is_instance_valid(enemy) or enemy.health <= 0.0 or not enemy.is_targetable():
		return
	if (enemy.is_champion or enemy.data.show_health_bar) and RunState.is_active():
		damage *= 1.0 + RunState.relic_power("elite_damage")
	var hit := _player.make_hit(damage, push)
	if extra:
		hit.stun_time = extra.stun_time
		hit.fear_time = extra.fear_time
		hit.slow_amount = maxf(hit.slow_amount, extra.slow_amount)
		hit.slow_time = maxf(hit.slow_time, extra.slow_time)
	enemy.take_hit(hit)
	_struck.append(enemy)
	Fx.play("hit", 0.2, -12.0)
	Fx.number(enemy.global_position, hit.damage, Color(1, 0.85, 0.3) if hit.crit else Color.WHITE, hit.crit)
	if _special_left <= 0.0 and _stampede_left <= 0:
		special_meter = minf(1.0, special_meter + hit.damage / _player.character.special_charge)
	_player.on_damage_dealt(hit.damage)


func nearest_enemy(within: float) -> Enemy:
	var found := nearest_enemies(1, within)
	return found[0] if not found.is_empty() else null


func nearest_enemies(count: int, within: float) -> Array[Enemy]:
	var candidates: Array[Enemy] = []
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		if enemy.health > 0.0 and enemy.is_targetable() and enemy.global_position.distance_to(global_position) <= within:
			candidates.append(enemy)
	candidates.sort_custom(func(a: Enemy, b: Enemy) -> bool:
		return a.global_position.distance_squared_to(global_position) < b.global_position.distance_squared_to(global_position))
	candidates.resize(mini(count, candidates.size()))
	return candidates


# ------------------------------------------------------------------ attacks
func _pulse(radius: float, damage: float, knockback: float) -> void:
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		var offset := enemy.global_position - global_position
		if offset.length() <= radius + enemy.data.radius:
			strike(enemy, damage, offset.normalized() * knockback)
	_add_effect("ring", Vector2.ZERO, Vector2.ZERO, radius, RING_COLOR)


func _cone(dir: Vector2, reach: float, angle_degrees: float, damage: float, knockback: float, look: String) -> void:
	var half := deg_to_rad(angle_degrees) / 2.0
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		var offset := enemy.global_position - global_position
		if offset.length() <= reach + enemy.data.radius and absf(dir.angle_to(offset)) <= half + 0.2:
			strike(enemy, damage, offset.normalized() * knockback)
	_add_effect(look, Vector2.ZERO, dir, reach, _player.character.color)


func _beam(dir: Vector2, length: float, damage: float) -> void:
	var width := 26.0
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		var offset := enemy.global_position - global_position
		var along := offset.dot(dir)
		if along >= 0.0 and along <= length and absf(offset.cross(dir)) <= width / 2.0 + enemy.data.radius:
			strike(enemy, damage, dir * _player.character.attack_knockback)
	_add_effect("beam", Vector2.ZERO, dir, length, _player.character.color)


func _lob(target: Vector2, damage: float) -> void:
	var bomb := HeroProjectile.new()
	bomb.attack = self
	bomb.mode = HeroProjectile.Mode.LOB
	bomb.damage = damage
	bomb.target_position = target
	bomb.explode_radius = _player.character.attack_radius
	bomb.color = Color(1.0, 0.5, 0.15)
	bomb.position = _player.position
	_player.get_parent().add_child(bomb)


func _petal(target: Enemy, damage: float, spread_angle: float) -> void:
	var petal := HeroProjectile.new()
	petal.attack = self
	petal.mode = HeroProjectile.Mode.HOMING
	petal.damage = damage
	petal.target = target
	petal.velocity = Vector2.RIGHT.rotated(spread_angle) * _player.character.attack_speed
	petal.color = _player.character.color
	petal.position = _player.position
	_player.get_parent().add_child(petal)


func _plant_turret(damage: float, lifetime: float) -> void:
	var turret := HeroTurret.new()
	turret.attack = self
	turret.damage = damage
	turret.lifetime = lifetime
	turret.reach = _player.character.attack_radius
	turret.position = _player.position
	_player.get_parent().add_child(turret)
	Fx.play("stomp", 0.1, -10.0)


func _update_orbit(delta: float) -> void:
	var stats := _player.character
	var count := stats.attack_count * (2 if is_special_active("blood_moon") else 1)
	var radius := orbit_radius()
	_orbit_angle = fmod(_orbit_angle + ORBIT_SPEED * delta * speed_multiplier(), TAU)
	for id in _orbit_hits.keys():
		_orbit_hits[id] -= delta
		if _orbit_hits[id] <= 0.0:
			_orbit_hits.erase(id)
	_struck.clear()
	for i in count:
		var blade := global_position + Vector2.RIGHT.rotated(_orbit_angle + TAU * i / count) * radius
		for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
			var id := enemy.get_instance_id()
			if _orbit_hits.has(id):
				continue
			if enemy.global_position.distance_to(blade) <= BLADE_REACH + enemy.data.radius:
				_orbit_hits[id] = stats.attack_cooldown
				strike(enemy, stats.attack_damage, global_position.direction_to(enemy.global_position) * stats.attack_knockback)
	if not _struck.is_empty():
		Fx.play("hit", 0.15, -8.0)
		_chain_lightning()
	queue_redraw()


## The blades sweep in and out, so enemies hugging the hero get cut too.
func orbit_radius() -> float:
	var reach := _player.character.attack_radius * (1.6 if is_special_active("blood_moon") else 1.0)
	var sweep := 0.5 + 0.5 * sin(Time.get_ticks_msec() / 1000.0 * ORBIT_SWEEP_SPEED)
	return reach * (ORBIT_INNER + (1.0 - ORBIT_INNER) * sweep)


func _undertow(size: float) -> void:
	var undertow := _player.get_boon("undertow")
	if undertow == null:
		return
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		var offset := enemy.global_position - global_position
		if offset.length() <= size * UNDERTOW_REACH:
			enemy.push(-offset.normalized() * undertow.power)


func _chain_lightning() -> void:
	# Stormcall Stomp: from the first enemy hit, lightning jumps to the nearest
	# enemies that weren't hit, one after another.
	var storm := _player.get_boon("stormcall_stomp")
	if storm == null or _struck.is_empty() or _lightning_left > 0.0:
		return
	_lightning_left = LIGHTNING_COOLDOWN
	var firestorm := _player.get_boon("firestorm")
	var jumps := storm.count + (firestorm.count if firestorm else 0)
	var already: Array[Enemy] = _struck.duplicate()
	var current: Enemy = _struck[0]
	if not is_instance_valid(current):
		return
	var bolt := PackedVector2Array([current.global_position])
	for jump in jumps:
		var next := _nearest_unstruck(current.global_position, already)
		if next == null:
			break
		bolt.append(next.global_position)
		already.append(next)
		var hit := Hit.new(storm.power)
		if firestorm:
			hit.burn_dps = firestorm.power
			hit.burn_time = firestorm.duration
		next.take_hit(hit)
		Fx.number(next.global_position, storm.power, LIGHTNING_COLOR)
		current = next
	if bolt.size() > 1:
		_bolts = [bolt]
		_bolt_time_left = LIGHTNING_TIME
		Fx.play("zap", 0.1, -6.0)


## Unos: every third attack, lightning strikes up to three enemies near you.
func _tempest() -> void:
	var tempest := _player.get_boon("tempest")
	if tempest == null:
		return
	_attack_count += 1
	if _attack_count % 3 != 0:
		return
	var targets := nearest_enemies(8, 450.0)
	targets.shuffle()
	_bolts.clear()
	for enemy in targets.slice(0, tempest.count):
		strike(enemy, _player.character.attack_damage * tempest.power)
		_bolts.append(PackedVector2Array([enemy.global_position + Vector2(randf_range(-30, 30), -340), enemy.global_position]))
	if not _bolts.is_empty():
		_bolt_time_left = LIGHTNING_TIME * 1.5
		Fx.play("zap")
		Fx.shake(3.0)


func _nearest_unstruck(from: Vector2, exclude: Array[Enemy]) -> Enemy:
	var best: Enemy = null
	var best_distance := LIGHTNING_JUMP_RANGE
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		if enemy in exclude or enemy.health <= 0.0:
			continue
		var distance := from.distance_to(enemy.global_position)
		if distance <= best_distance:
			best = enemy
			best_distance = distance
	return best


# ----------------------------------------------------------------- specials
func use_special() -> bool:
	if special_meter < 1.0 or _special_left > 0.0 or _stampede_left > 0:
		return false
	special_meter = 0.0
	var stats := _player.character
	var damage := stats.attack_damage
	Fx.play("special")
	Fx.shake(10.0)
	match stats.special_kind:
		"stampede":
			_stampede_left = STAMPEDE_DASHES
			_stampede_time = 0.0
		"fire_rain":
			_fire_rain_left = 14
			_fire_rain_time = 0.0
		"frenzy", "blood_moon":
			_special_left = 5.0 if stats.special_kind == "frenzy" else 6.0
		"wail":
			var fear := Hit.new()
			fear.fear_time = 2.5
			for enemy in nearest_enemies(999, 650.0):
				strike(enemy, damage * 4.0, global_position.direction_to(enemy.global_position) * 600.0, fear)
			_add_effect("special_ring", Vector2.ZERO, Vector2.ZERO, 650.0, stats.color)
		"bloom":
			_player.heal(int(stats.max_health * 0.35))
			Fx.play("heal")
			var targets := nearest_enemies(20, TARGET_RANGE)
			for i in 20:
				if targets.is_empty():
					break
				_petal(targets[i % targets.size()], damage * 1.5, TAU * i / 20.0)
			_add_effect("special_ring", Vector2.ZERO, Vector2.ZERO, 200.0, stats.color)
		"quake":
			var stun := Hit.new()
			stun.stun_time = 2.5
			for enemy in nearest_enemies(999, 480.0):
				strike(enemy, damage * 3.0, Vector2.ZERO, stun)
			_plant_turret(damage, 9.0)
			_plant_turret(damage, 9.0)
			_add_effect("special_ring", Vector2.ZERO, Vector2.ZERO, 480.0, stats.color)
			Fx.shake(14.0)
		"tidal":
			var slow := Hit.new()
			slow.slow_amount = 0.5
			slow.slow_time = 3.0
			for enemy in nearest_enemies(999, 520.0):
				strike(enemy, damage * 3.0, global_position.direction_to(enemy.global_position) * 900.0, slow)
			_add_effect("special_ring", Vector2.ZERO, Vector2.ZERO, 520.0, stats.color)
	return true


func _update_special(delta: float) -> void:
	_special_left = maxf(_special_left - delta, 0.0)
	if _stampede_left > 0:
		_update_stampede(delta)
	if _fire_rain_left > 0:
		_fire_rain_time -= delta
		if _fire_rain_time <= 0.0:
			_fire_rain_time = 0.1
			_fire_rain_left -= 1
			var targets := nearest_enemies(8, 700.0)
			var spot: Vector2 = global_position + Vector2.RIGHT.rotated(randf() * TAU) * randf_range(80, 300)
			if not targets.is_empty():
				spot = targets.pick_random().global_position
			_lob(spot, _player.character.attack_damage * 1.5)


func _update_stampede(delta: float) -> void:
	if _stampede_time <= 0.0:
		var target := nearest_enemy(700.0)
		_stampede_dir = global_position.direction_to(target.global_position) if target else _player.facing
		_stampede_time = STAMPEDE_DASH_TIME
		_stampede_struck.clear()
		Fx.play("dash", 0.1)
	_stampede_time -= delta
	_player.force_move(_stampede_dir * STAMPEDE_SPEED, delta)
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		var id := enemy.get_instance_id()
		if not _stampede_struck.has(id) and enemy.global_position.distance_to(global_position) <= 40.0 + enemy.data.radius:
			_stampede_struck[id] = true
			strike(enemy, _player.character.attack_damage * 2.5, _stampede_dir.orthogonal() * 300.0)
	if _stampede_time <= 0.0:
		_stampede_left -= 1
		_pulse(130.0, _player.character.attack_damage * 2.0, 400.0)
		Fx.shake(5.0)


## True while the special moves the player (they can't be hurt then).
func is_stampeding() -> bool:
	return _stampede_left > 0


# ------------------------------------------------------------------ visuals
func _add_effect(kind: String, at: Vector2, dir: Vector2, radius: float, color: Color) -> void:
	var max_time := 0.4 if kind == "special_ring" else EFFECT_TIME
	_effects.append({"kind": kind, "pos": at, "dir": dir, "radius": radius, "time": max_time, "max_time": max_time, "color": color})
	queue_redraw()


func _update_effects(delta: float) -> void:
	if _effects.is_empty() and _bolt_time_left <= 0.0:
		return
	for effect in _effects:
		effect.time -= delta
	_effects = _effects.filter(func(effect: Dictionary) -> bool: return effect.time > 0.0)
	_bolt_time_left = maxf(_bolt_time_left - delta, 0.0)
	queue_redraw()


func _draw() -> void:
	var stats := _player.character if _player else null
	if stats and stats.attack_kind == "orbit" and _player.health > 0:
		var count := stats.attack_count * (2 if is_special_active("blood_moon") else 1)
		var radius := orbit_radius()
		for i in count:
			var angle := _orbit_angle + TAU * i / count
			# A fading trail behind each blade, then the blade itself.
			for k in 4:
				var back := angle - 0.12 * (k + 1)
				_slash(Vector2.ZERO, radius, back + PI / 2.0 - 0.5, 0.18, BLADE_REACH * 0.5, Color(stats.color, 0.18 - k * 0.04))
			var at := Vector2.RIGHT.rotated(angle) * radius
			draw_circle(at, BLADE_REACH * 0.8, Color(stats.color, 0.12))
			_slash(at, BLADE_REACH * 0.75, angle + PI / 2.0, 1.1, 9.0, stats.color)
			_slash(at, BLADE_REACH * 0.75, angle + PI / 2.0, 0.8, 3.0, Color(1, 1, 1, 0.8))
	for effect in _effects:
		var progress: float = 1.0 - effect.time / effect.max_time
		var color: Color = effect.color
		var alpha := 1.0 - progress
		match effect.kind:
			"ring", "special_ring":
				# A shockwave: a soft filled disc, a bright leading edge and dust.
				var r: float = effect.radius * (1.0 - pow(1.0 - progress, 2.5))
				var thick := 14.0 if effect.kind == "ring" else 22.0
				draw_circle(effect.pos, r, Color(color, alpha * 0.10))
				draw_arc(effect.pos, maxf(r - thick * 0.5, 1.0), 0.0, TAU, 72, Color(color, alpha * 0.45), thick)
				draw_arc(effect.pos, r, 0.0, TAU, 72, Color(color.lerp(Color.WHITE, 0.6), alpha), 3.0)
				for k in 12:
					var a := TAU * k / 12.0 + float(effect.radius)
					var p: Vector2 = effect.pos + Vector2(cos(a), sin(a)) * r * (0.85 + 0.1 * sin(k * 3.7))
					draw_circle(p, 3.0 * alpha + 1.0, Color(color.lightened(0.3), alpha * 0.7))
			"bite":
				# Three claw slashes.
				var angle: float = effect.dir.angle()
				for k in 3:
					var offset := (k - 1) * 0.28
					_slash(Vector2.ZERO, effect.radius * (0.6 + 0.12 * k), angle + offset, 0.9, 10.0 * alpha + 2.0, Color(color, alpha))
					_slash(Vector2.ZERO, effect.radius * (0.6 + 0.12 * k), angle + offset, 0.7, 3.0 * alpha + 1.0, Color(1, 1, 1, alpha))
			"wave":
				var angle: float = effect.dir.angle()
				var r: float = effect.radius * (0.3 + 0.7 * progress)
				_slash(Vector2.ZERO, r, angle, 1.9, 26.0 * alpha + 6.0, Color(0.3, 0.6, 0.95, alpha * 0.8))
				_slash(Vector2.ZERO, r + 6.0, angle, 1.6, 8.0 * alpha + 2.0, Color(0.85, 0.95, 1.0, alpha))
				for k in 7:
					var a := angle - 0.8 + k * 0.27
					draw_circle(Vector2(cos(a), sin(a)) * (r + 14.0 + sin(k * 2.0) * 6.0), 3.0 * alpha + 1.0, Color(1, 1, 1, alpha * 0.8))
			"beam":
				var dir: Vector2 = effect.dir
				var side := Vector2(-dir.y, dir.x)
				var length: float = effect.radius
				var width := 22.0 * alpha + 4.0
				draw_colored_polygon(PackedVector2Array([side * width * 0.3, dir * length + side * width, dir * length - side * width, -side * width * 0.3]), Color(color, alpha * 0.35))
				draw_colored_polygon(PackedVector2Array([side * 3.0, dir * length + side * width * 0.3, dir * length - side * width * 0.3, -side * 3.0]), Color(1, 1, 1, alpha))
				for k in 6:
					var t := fmod(k * 0.17 + progress * 0.8, 1.0)
					draw_circle(dir * length * t + side * sin(k * 5.0) * width * 0.6, 2.5, Color(color.lightened(0.5), alpha))
	if _bolt_time_left > 0.0:
		for bolt in _bolts:
			var points := PackedVector2Array()
			for n in bolt.size():
				var point := to_local(bolt[n])
				if n > 0:
					# Jag the bolt between its joints.
					var last := points[points.size() - 1]
					var mid := last.lerp(point, 0.5) + (point - last).orthogonal().normalized() * randf_range(-14, 14)
					points.append(mid)
				points.append(point)
			draw_polyline(points, Color(LIGHTNING_COLOR, 0.35), 9.0)
			draw_polyline(points, LIGHTNING_COLOR, 3.0)
			draw_polyline(points, Color(1, 1, 1, 0.9), 1.2)


## A filled crescent slash: tapers to points at both ends.
func _slash(center: Vector2, radius: float, angle: float, spread: float, thickness: float, color: Color) -> void:
	var outer := PackedVector2Array()
	var inner := PackedVector2Array()
	var steps := 12
	for k in steps + 1:
		var t := float(k) / steps
		var a := angle - spread / 2.0 + spread * t
		var w := sin(t * PI) * thickness
		outer.append(center + Vector2(cos(a), sin(a)) * (radius + w * 0.5))
		inner.append(center + Vector2(cos(a), sin(a)) * (radius - w * 0.5))
	inner.reverse()
	outer.append_array(inner)
	draw_colored_polygon(outer, color)


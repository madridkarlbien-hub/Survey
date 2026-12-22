# Author: Karl Bien Madrid
class_name Enemy
extends CharacterBody2D
## A corrupted creature. Stats, art and behavior come from `data`: it chases the
## player and, depending on `data.behavior`, leaps, charges, shoots, teleports or
## pulls. Every special move has a short wind-up so the player can react.
## Can be burned, slowed and knocked back by boons. Drops XP (and maybe Diwa).

# Scenes are loaded when first needed (Godot caches them). Preloading them here
# would make a loop, because their scripts refer back to Player and Enemy.
const ENEMY_SCENE_PATH := "res://scenes/enemies/enemy.tscn"
const PROJECTILE_SCENE_PATH := "res://scenes/enemies/enemy_projectile.tscn"
const XP_ORB_SCENE_PATH := "res://scenes/pickups/xp_orb.tscn"
const DIWA_GEM_SCENE_PATH := "res://scenes/pickups/diwa_gem.tscn"
const GINTO_COIN_SCENE_PATH := "res://scenes/pickups/ginto_coin.tscn"
## Chance an ordinary enemy drops ginto.
const GINTO_CHANCE := 0.22
## Tali ng Sigbin: how far a defeated enemy's burst reaches.
const DEATH_BURST_RADIUS := 80.0
## Diwa lands a little to the side, so it doesn't hide under the XP orb.
const DIWA_DROP_OFFSET := Vector2(10, -8)
## How long an enemy walks sideways after bumping into a tree or boulder.
const DETOUR_TIME := 0.7
const DETOUR_TURN := 1.3
## How fast knockback wears off (pixels per second, per second).
const KNOCKBACK_DECAY := 1200.0
## Knockback slower than this no longer counts as "thrown" (for Riptide).
const THROWN_SPEED := 50.0
const HIT_FLASH_TIME := 0.1
const BURN_COLOR := Color(1.0, 0.55, 0.15)
const SLOW_TINT := Color(0.7, 0.8, 1.3)
const FLASH_TINT := Color(2.5, 2.5, 2.5)
const WARNING_COLOR := Color(1.0, 0.2, 0.2)
const ENEMY_LAYER := 4
## Teleport: how far from the player the enemy reappears.
const TELEPORT_MIN := 120.0
const TELEPORT_MAX := 170.0

enum Act { CHASE, WINDUP, ACTION }

var data: EnemyData
var target: Node2D
var health: float
## Seconds the enemy takes to appear (harmless and untouchable meanwhile).
var spawn_delay := 0.0
## Multiplies the damage this enemy deals (later acts, Lagim levels).
var damage_scale := 1.0
## A golden elite: tougher, bigger, and drops ginto.
var is_champion := false
var _speed_scale := 1.0
var _size_scale := 1.0
## The room's floor; teleports and summons stay inside it (empty = no limit).
var play_area := Rect2()

var _knockback := Vector2.ZERO
var _flash_left := 0.0
var _burn_dps := 0.0
var _burn_left := 0.0
var _slow_amount := 0.0
var _slow_left := 0.0
var _wall_damage := 0.0
var _act := Act.CHASE
var _act_left := 0.0
var _cooldown_left := 0.0
var _action_dir := Vector2.RIGHT
var _sprite: Sprite2D
## Squash when hit, and a waddle while walking.
var _squash := 0.0
var _waddle_seed := randf() * TAU
const SPRITE_FX := preload("res://shaders/sprite_fx.gdshader")
var _stun_left := 0.0
var _fear_left := 0.0
var _spawn_left := 0.0
var _max_health_seen := 0.0
## Walking around an obstacle: seconds left, and which way to turn (+1 / -1).
var _detour_left := 0.0
var _detour_side := 1.0


## Call before adding the enemy to the scene.
func setup(enemy_data: EnemyData, chase_target: Node2D) -> void:
	data = enemy_data
	target = chase_target
	health = data.max_health
	if RunState.is_active():
		health *= RunState.enemy_health_multiplier()
		damage_scale = RunState.enemy_damage_multiplier()
		_speed_scale = RunState.enemy_speed_multiplier()
	_max_health_seen = health
	var shape := CircleShape2D.new()
	shape.radius = data.radius
	$CollisionShape2D.shape = shape
	# Start the first special move at a random moment, so a crowd doesn't act in sync.
	_cooldown_left = data.attack_cooldown * randf_range(0.3, 1.0)
	if data.sprite:
		_sprite = Sprite2D.new()
		_sprite.texture = data.sprite
		_sprite.scale = Vector2.ONE * (data.sprite_height / data.sprite.get_height())
		_sprite.position.y = -data.sprite_height * 0.25
		var look := ShaderMaterial.new()
		look.shader = SPRITE_FX
		look.set_shader_parameter("outline_width", 1.0 / _sprite.scale.x * 0.6)
		look.set_shader_parameter("outline_color", Color(0.9, 0.12, 0.22, 0.85))
		look.set_shader_parameter("rim_color", Color(1.0, 0.35, 0.4))
		look.set_shader_parameter("rim_strength", 0.45)
		_sprite.material = look
		add_child(_sprite)


func _ready() -> void:
	if spawn_delay > 0.0:
		_spawn_left = spawn_delay
		collision_layer = 0


func _physics_process(delta: float) -> void:
	if _spawn_left > 0.0:
		_spawn_left -= delta
		if _spawn_left <= 0.0:
			collision_layer = ENEMY_LAYER
		_update_look()
		queue_redraw()
		return
	_update_status(delta)
	if health <= 0.0 or not is_instance_valid(target):
		return
	_cooldown_left -= delta
	var move := Vector2.ZERO
	if _stun_left > 0.0:
		_stun_left -= delta
	elif _fear_left > 0.0:
		_fear_left -= delta
		move = target.global_position.direction_to(global_position) * data.move_speed * speed_factor()
	else:
		move = _think(delta)
	velocity = move + _knockback
	_knockback = _knockback.move_toward(Vector2.ZERO, KNOCKBACK_DECAY * delta)
	move_and_slide()
	_steer_around_obstacles(move, delta)
	_after_move()
	_check_wall_slam()
	_update_look()


func take_hit(hit: Hit) -> void:
	if health <= 0.0 or not is_targetable():
		return
	push(hit.push)
	if hit.burn_time > 0.0:
		_burn_dps = maxf(_burn_dps, hit.burn_dps)
		_burn_left = maxf(_burn_left, hit.burn_time)
	if hit.slow_time > 0.0:
		_slow_amount = maxf(_slow_amount, hit.slow_amount)
		_slow_left = maxf(_slow_left, hit.slow_time)
	if hit.wall_damage > 0.0:
		_wall_damage = hit.wall_damage
	# Bosses shrug off most crowd control.
	var resist := 0.3 if data.show_health_bar else 1.0
	_stun_left = maxf(_stun_left, hit.stun_time * resist)
	_fear_left = maxf(_fear_left, hit.fear_time * resist)
	if hit.stun_time > 0.0 or hit.fear_time > 0.0:
		_act = Act.CHASE
		if data.behavior == "teleport" and not is_targetable() and _spawn_left <= 0.0:
			collision_layer = ENEMY_LAYER
	hurt(hit.damage)


## False while appearing or faded out (White Lady teleporting).
func is_targetable() -> bool:
	return collision_layer != 0 and _spawn_left <= 0.0


func push(force: Vector2) -> void:
	_knockback += force * (1.0 - data.knockback_resistance)


## Lose health. `flash` is off for damage over time, so the enemy doesn't strobe.
func hurt(damage: float, flash := true) -> void:
	if health <= 0.0:
		return
	health -= damage
	if flash:
		_flash_left = HIT_FLASH_TIME
		_squash = 1.0
	queue_redraw()
	if health <= 0.0:
		_die()


## Multiplier from slowing effects (Moonlit Stomp) and the run's speed-ups.
func speed_factor() -> float:
	return (1.0 - _slow_amount if _slow_left > 0.0 else 1.0) * _speed_scale


func contact_damage() -> int:
	return roundi(data.contact_damage * damage_scale)


## Health at full strength (after the run's scaling and champion bonus).
func max_health() -> float:
	return _max_health_seen


## Turn into a golden champion: much tougher, a little faster, bigger, richer.
func make_champion() -> void:
	is_champion = true
	health *= 2.5
	damage_scale *= 1.25
	_speed_scale *= 1.15
	_size_scale = 1.3
	_max_health_seen = health


## Decide this frame's movement. Behaviors and bosses work here.
func _think(delta: float) -> Vector2:
	var to_target := target.global_position - global_position
	var distance := to_target.length()
	var dir := to_target.normalized()
	match _act:
		Act.WINDUP:
			_act_left -= delta
			if _act_left <= 0.0:
				_start_action(dir)
			return Vector2.ZERO
		Act.ACTION:
			_act_left -= delta
			var move := _action_velocity(dir)
			if _act_left <= 0.0:
				_finish_action()
			return move
	if data.behavior != "chase" and _cooldown_left <= 0.0 and distance <= data.attack_range:
		_act = Act.WINDUP
		_act_left = data.windup_time
		# A charge is aimed when the wind-up starts, so the player can sidestep it.
		_action_dir = dir
		queue_redraw()
		return Vector2.ZERO
	return _move_velocity(dir, distance)


func _move_velocity(dir: Vector2, distance: float) -> Vector2:
	var speed := data.move_speed * speed_factor()
	if _detour_left > 0.0:
		dir = dir.rotated(_detour_side * DETOUR_TURN)
	if data.keep_distance > 0.0 and distance < data.keep_distance:
		# Shooters back away when you get too close, and hold still otherwise.
		return -dir * speed * 0.6 if distance < data.keep_distance * 0.7 else Vector2.ZERO
	return dir * speed


func _start_action(dir: Vector2) -> void:
	match data.behavior:
		"leap":
			_action_dir = dir
			_begin_action(data.action_time)
		"charge", "vortex":
			_begin_action(data.action_time)
		"ranged", "spread", "homing":
			_fire(dir)
			_finish_action()
		"teleport":
			collision_layer = 0
			_begin_action(data.action_time)
		_:
			_finish_action()


func _begin_action(seconds: float) -> void:
	_act = Act.ACTION
	_act_left = seconds
	queue_redraw()


func _action_velocity(dir: Vector2) -> Vector2:
	match data.behavior:
		"leap", "charge":
			return _action_dir * data.action_speed * speed_factor()
		"vortex":
			if target is Player:
				target.pull(-dir * data.pull_strength)
	return Vector2.ZERO


func _finish_action() -> void:
	if data.behavior == "teleport" and not is_targetable():
		_reappear_near_target()
	_act = Act.CHASE
	_cooldown_left = data.attack_cooldown
	queue_redraw()


func _reappear_near_target() -> void:
	var offset := Vector2.RIGHT.rotated(randf() * TAU) * randf_range(TELEPORT_MIN, TELEPORT_MAX)
	global_position = _inside_play_area(target.global_position + offset)
	collision_layer = ENEMY_LAYER


func _fire(dir: Vector2) -> void:
	var spread := deg_to_rad(data.projectile_spread)
	for i in data.projectile_count:
		var angle := 0.0 if data.projectile_count == 1 else -spread / 2.0 + spread * i / (data.projectile_count - 1)
		_shoot(dir.rotated(angle))


func _shoot(dir: Vector2) -> void:
	var shot: EnemyProjectile = load(PROJECTILE_SCENE_PATH).instantiate()
	shot.velocity = dir * data.projectile_speed
	shot.damage = roundi(data.projectile_damage * damage_scale)
	shot.homing = data.projectile_homing
	shot.lifetime = data.projectile_lifetime
	shot.color = data.projectile_color
	shot.target = target
	shot.position = position + dir * (data.radius + 8.0)
	get_parent().add_child.call_deferred(shot)


## Add another enemy next to this one (Manananggal's torso, boss summons).
func _spawn_child(child_data: EnemyData, offset: Vector2) -> void:
	var scene: PackedScene = child_data.custom_scene if child_data.custom_scene else load(ENEMY_SCENE_PATH)
	var child: Enemy = scene.instantiate()
	child.setup(child_data, target)
	child.play_area = play_area
	child.position = get_parent().to_local(_inside_play_area(global_position + offset))
	get_parent().add_child.call_deferred(child)


func _inside_play_area(point: Vector2) -> Vector2:
	if play_area.has_area():
		return point.clamp(play_area.position, play_area.end)
	return point


## Called after moving each frame (the boss uses it to update its body).
func _after_move() -> void:
	if _act == Act.ACTION and data.behavior == "charge" and _hit_wall():
		_finish_action()


## Enemies chase in a straight line, so a tree between them and the player
## would trap them. When blocked, walk sideways for a moment to get around.
func _steer_around_obstacles(wanted: Vector2, delta: float) -> void:
	_detour_left = maxf(_detour_left - delta, 0.0)
	if _detour_left > 0.0 or wanted.length() < 1.0:
		return
	for i in get_slide_collision_count():
		var hit := get_slide_collision(i)
		if hit.get_collider() is StaticBody2D and get_real_velocity().length() < wanted.length() * 0.6:
			_detour_left = DETOUR_TIME
			# Turn toward the side the obstacle's surface already slopes to.
			_detour_side = signf(wanted.cross(hit.get_normal()))
			if _detour_side == 0.0:
				_detour_side = 1.0 if randf() < 0.5 else -1.0
			return


func _hit_wall() -> bool:
	for i in get_slide_collision_count():
		if get_slide_collision(i).get_collider() is StaticBody2D:
			return true
	return false


func _update_status(delta: float) -> void:
	if _flash_left > 0.0:
		_flash_left = maxf(_flash_left - delta, 0.0)
		if _flash_left == 0.0:
			queue_redraw()
	if _slow_left > 0.0:
		_slow_left = maxf(_slow_left - delta, 0.0)
		if _slow_left == 0.0:
			_slow_amount = 0.0
			queue_redraw()
	if _burn_left > 0.0:
		_burn_left = maxf(_burn_left - delta, 0.0)
		hurt(_burn_dps * delta, false)
		if _burn_left == 0.0:
			_burn_dps = 0.0
			queue_redraw()


func _update_look() -> void:
	if _sprite == null or not is_instance_valid(target):
		return
	_squash = move_toward(_squash, 0.0, get_process_delta_time() * 6.0)
	var squish := Vector2(1.0 + _squash * 0.25, 1.0 - _squash * 0.2)
	_sprite.scale = Vector2.ONE * (data.sprite_height / data.sprite.get_height()) * _size_scale * squish
	var moving_left := target.global_position.x < global_position.x
	_sprite.flip_h = moving_left == data.sprite_faces_right
	var time := Time.get_ticks_msec() / 1000.0
	if not data.show_health_bar:
		_sprite.rotation = sin(time * 9.0 + _waddle_seed) * 0.09 if velocity.length() > 20.0 else 0.0
	var tint := Color(1.35, 1.2, 0.7) if is_champion else Color.WHITE
	if _slow_left > 0.0:
		tint = SLOW_TINT
	var look := _sprite.material as ShaderMaterial
	look.set_shader_parameter("flash", 0.85 if _flash_left > 0.0 else 0.0)
	tint.a = 0.25 if not is_targetable() else 1.0
	_sprite.modulate = tint
	if _spawn_left > 0.0:
		var grow := 1.0 - _spawn_left / maxf(spawn_delay, 0.01)
		_sprite.scale *= grow
		tint.a = grow
		_sprite.modulate = tint
	if _act != Act.CHASE or _stun_left > 0.0 or _fear_left > 0.0:
		queue_redraw()


func _check_wall_slam() -> void:
	# Riptide: hitting a wall while still flying from a knockback hurts.
	if _wall_damage <= 0.0:
		return
	if _knockback.length() < THROWN_SPEED:
		_wall_damage = 0.0
		return
	if _hit_wall():
		var damage := _wall_damage
		_wall_damage = 0.0
		hurt(damage)


func _die() -> void:
	if target is Player:
		target.register_kill()
	Fx.burst(global_position, Color(0.9, 0.15, 0.3), 14, 180.0, 4.0)
	Fx.play("kill", 0.2, -8.0)
	if data.show_health_bar:
		Fx.hitstop(0.2)
		Fx.shake(16.0)
		Fx.burst(global_position, Color(1.0, 0.85, 0.4), 40, 360.0, 7.0)
		Fx.play("explode")
	_drop(XP_ORB_SCENE_PATH, data.xp_value, Vector2.ZERO)
	if randf() < data.diwa_chance + SaveData.bonus("diwa_chance"):
		_drop(DIWA_GEM_SCENE_PATH, data.diwa_amount, DIWA_DROP_OFFSET)
	if is_champion or randf() < GINTO_CHANCE:
		_drop(GINTO_COIN_SCENE_PATH, 6 if is_champion else randi_range(1, 2), -DIWA_DROP_OFFSET)
	if RunState.is_active() and target is Player:
		var burst := RunState.relic_power("explode")
		if burst > 0.0:
			_explode_on_death.call_deferred(global_position, burst)
	if data.split_into:
		_spawn_child(data.split_into, Vector2.ZERO)
	_leave_corpse()
	queue_free()


## A copy of the sprite that pops, spins and burns away where the enemy fell.
func _leave_corpse() -> void:
	if _sprite == null or SaveData.low_effects or get_parent() == null:
		return
	var corpse := Sprite2D.new()
	corpse.texture = _sprite.texture
	corpse.flip_h = _sprite.flip_h
	corpse.scale = _sprite.scale
	corpse.global_position = _sprite.global_position
	corpse.z_index = z_index
	var look := (_sprite.material as ShaderMaterial).duplicate() as ShaderMaterial
	look.set_shader_parameter("flash", 0.6)
	corpse.material = look
	get_parent().add_child(corpse)
	var spin := randf_range(-0.6, 0.6)
	var tween := corpse.create_tween().set_parallel(true)
	tween.tween_property(corpse, "scale", corpse.scale * Vector2(1.25, 0.75), 0.08)
	tween.tween_property(corpse, "rotation", spin, 0.4)
	tween.tween_method(func(v: float) -> void: look.set_shader_parameter("dissolve", v), 0.0, 1.05, 0.45).set_delay(0.05)
	tween.tween_method(func(v: float) -> void: look.set_shader_parameter("flash", v), 0.6, 0.0, 0.2)
	tween.chain().tween_callback(corpse.queue_free)


func _explode_on_death(at: Vector2, damage: float) -> void:
	Fx.burst(at, Color(0.6, 0.95, 0.5), 10, 160.0, 4.0)
	for other: Enemy in get_tree().get_nodes_in_group("enemies"):
		if other != self and other.health > 0.0 and other.global_position.distance_to(at) <= DEATH_BURST_RADIUS + other.data.radius:
			other.hurt(damage)


func _drop(scene_path: String, value: int, offset: Vector2) -> void:
	var pickup: XpOrb = load(scene_path).instantiate()
	pickup.value = value
	pickup.position = position + offset
	get_parent().add_child.call_deferred(pickup)


func _draw() -> void:
	if _spawn_left > 0.0:
		# Warning: a dark rift opens where the enemy will appear.
		var grow := 1.0 - _spawn_left / maxf(spawn_delay, 0.01)
		draw_circle(Vector2.ZERO, data.radius * 1.6 * grow, Color(0.25, 0.0, 0.1, 0.6))
		draw_arc(Vector2.ZERO, data.radius * 1.6, 0.0, TAU, 24, Color(0.9, 0.15, 0.3, 0.8), 2.0)
		return
	if _stun_left > 0.0:
		for k in 3:
			var angle := Time.get_ticks_msec() / 200.0 + TAU * k / 3.0
			draw_circle(Vector2(cos(angle) * 12.0, -data.sprite_height * 0.7 + sin(angle) * 4.0), 3.0, Color(1, 0.9, 0.4))
	if _fear_left > 0.0:
		draw_string(ThemeDB.fallback_font, Vector2(-4, -data.sprite_height * 0.7), "!", HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color(0.8, 0.8, 1.0))
	# A soft shadow grounds the sprite. Without art, a colored circle stands in.
	draw_set_transform(Vector2(0, data.radius * 0.6), 0.0, Vector2(1.0, 0.4))
	draw_circle(Vector2.ZERO, data.radius * 1.1, Color(0, 0, 0, 0.35))
	draw_set_transform(Vector2.ZERO)
	if _sprite == null:
		var body_color := data.placeholder_color
		if _slow_left > 0.0:
			body_color = body_color.lerp(SLOW_TINT, 0.5)
		if _flash_left > 0.0:
			body_color = Color.WHITE
		draw_circle(Vector2.ZERO, data.radius, body_color)
		draw_arc(Vector2.ZERO, data.radius, 0.0, TAU, 24, Color(0.9, 0.15, 0.2), 2.0)
	if is_champion:
		draw_arc(Vector2.ZERO, data.radius * 1.5, 0.0, TAU, 32, Color(1, 0.8, 0.25, 0.8), 3.0)
	if _burn_left > 0.0:
		draw_arc(Vector2.ZERO, data.radius + 3.0, 0.0, TAU, 24, BURN_COLOR, 2.0)
	_draw_warning()
	if data.show_health_bar or is_champion:
		var bar := Rect2(-data.radius, -data.sprite_height * 0.75 * _size_scale - 10.0, data.radius * 2.0, 6.0)
		draw_rect(bar, Color(0, 0, 0, 0.6))
		bar.size.x *= clampf(health / max_health(), 0.0, 1.0)
		draw_rect(bar, Color(1, 0.8, 0.25) if is_champion else Color(0.9, 0.15, 0.2))


## Telegraphs, so every special move can be seen coming.
func _draw_warning() -> void:
	if _act == Act.WINDUP:
		draw_arc(Vector2.ZERO, data.radius + 6.0, 0.0, TAU, 24, WARNING_COLOR, 3.0)
		if data.behavior == "charge":
			draw_line(Vector2.ZERO, _action_dir * 160.0, Color(WARNING_COLOR, 0.6), 4.0)
		elif data.behavior in ["ranged", "spread", "homing"]:
			draw_circle(Vector2.ZERO, data.radius * 0.6, Color(data.projectile_color, 0.6))
	elif _act == Act.ACTION and data.behavior == "vortex":
		for ring in 3:
			draw_arc(Vector2.ZERO, data.radius + 20.0 + ring * 18.0, 0.0, TAU, 32, Color(0.4, 0.7, 1.0, 0.5), 2.0)

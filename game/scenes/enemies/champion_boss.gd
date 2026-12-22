# Author: Karl Bien Madrid
class_name ChampionBoss
extends Enemy
## A boss made from a giant corrupted creature. It takes turns between the
## attacks in `data.boss_patterns`, with a pause between each:
##   charge: aims (warning line), then rushes.   slam: marks your spot, then
##   crashes down there with a ring of shots.     ring: bursts of shots all around.
##   spread: fans of shots at you.                summon: calls in minions.
##   teleport: vanishes and reappears next to you.
## Below half health it's enraged: shorter pauses and extra shots.

const PAUSE := 1.6
const ENRAGED_PAUSE_SCALE := 0.6
const CHARGE_WINDUP := 0.8
const CHARGE_TIME := 0.6
const CHARGE_SPEED := 640.0
const SLAM_WINDUP := 0.9
const SLAM_RADIUS := 130.0
const TELEPORT_TIME := 0.5
const AURA_COLOR := Color(0.95, 0.15, 0.3)

enum Move { WALK, CHARGE_WINDUP, CHARGE, SLAM_WINDUP, VOLLEY, VANISHED }

var attacks_done := 0

var _move := Move.WALK
var _move_left := PAUSE
var _volleys_left := 0
var _volley_kind := ""
var _slam_at := Vector2.ZERO


func _ready() -> void:
	super()
	Fx.play("boss_roar")
	Fx.shake(14.0)


## The body only really hurts while rushing; otherwise it's the attacks you dodge.
func contact_damage() -> int:
	var share := 1.5 if _move == Move.CHARGE else 0.5
	return roundi(data.contact_damage * damage_scale * share)


func is_enraged() -> bool:
	return health < max_health() / 2.0


func _think(delta: float) -> Vector2:
	var dir := global_position.direction_to(target.global_position)
	_move_left -= delta
	match _move:
		Move.CHARGE_WINDUP:
			if _move_left <= 0.0:
				_move = Move.CHARGE
				_move_left = CHARGE_TIME
				Fx.play("dash", 0.05)
			return Vector2.ZERO
		Move.CHARGE:
			if _move_left <= 0.0 or _hit_wall():
				_walk()
			return _action_dir * CHARGE_SPEED
		Move.SLAM_WINDUP:
			if _move_left <= 0.0:
				_slam()
			return Vector2.ZERO
		Move.VOLLEY:
			if _move_left <= 0.0:
				_volley(dir)
				_volleys_left -= 1
				if _volleys_left <= 0:
					_walk()
				else:
					_move_left = 0.45
			return Vector2.ZERO
		Move.VANISHED:
			if _move_left <= 0.0:
				_reappear_near_target()
				_volley_kind = "ring"
				_volley(dir)
				_walk()
			return Vector2.ZERO
	if _move_left <= 0.0 and not data.boss_patterns.is_empty():
		_start_attack(dir)
	return dir * data.move_speed * speed_factor()


func _start_attack(dir: Vector2) -> void:
	var pattern := data.boss_patterns[attacks_done % data.boss_patterns.size()]
	attacks_done += 1
	match pattern:
		"charge":
			_move = Move.CHARGE_WINDUP
			_move_left = CHARGE_WINDUP
			_action_dir = dir
		"slam":
			_move = Move.SLAM_WINDUP
			_move_left = SLAM_WINDUP
			_slam_at = target.global_position
		"ring", "spread":
			_move = Move.VOLLEY
			_volley_kind = pattern
			_volleys_left = 3 if is_enraged() else 2
			_move_left = 0.3
		"summon":
			if data.minion:
				var count := data.minion_count + (2 if is_enraged() else 0)
				for i in count:
					_spawn_child(data.minion, Vector2.RIGHT.rotated(TAU * i / count) * 110.0)
				Fx.play("boss_roar", 0.2, -6.0)
			_walk()
		"teleport":
			_move = Move.VANISHED
			_move_left = TELEPORT_TIME
			collision_layer = 0
		_:
			_walk()


func _walk() -> void:
	_move = Move.WALK
	_move_left = PAUSE * (ENRAGED_PAUSE_SCALE if is_enraged() else 1.0)
	queue_redraw()


func _slam() -> void:
	global_position = _inside_play_area(_slam_at)
	Fx.shake(12.0)
	Fx.play("stomp")
	Fx.burst(global_position, AURA_COLOR, 24, 280.0, 6.0)
	if is_instance_valid(target) and target.global_position.distance_to(global_position) <= SLAM_RADIUS and target is Player:
		target.try_damage(contact_damage())
	_volley_kind = "ring"
	_volley(Vector2.RIGHT)
	_walk()


func _volley(dir: Vector2) -> void:
	Fx.play("shoot", 0.1, -4.0)
	if _volley_kind == "ring":
		var count := data.ring_count + (6 if is_enraged() else 0)
		var offset := randf() * TAU
		for i in count:
			_shoot(Vector2.RIGHT.rotated(offset + TAU * i / count))
	else:
		var shots := 7 if is_enraged() else 5
		var spread := deg_to_rad(60.0)
		for i in shots:
			_shoot(dir.rotated(-spread / 2.0 + spread * i / (shots - 1)))


func _draw() -> void:
	# Telegraphs first (under the boss), then the usual enemy drawing.
	if _move == Move.CHARGE_WINDUP:
		draw_line(Vector2.ZERO, _action_dir * 340.0, Color(WARNING_COLOR, 0.55), 10.0)
	elif _move == Move.SLAM_WINDUP:
		var target_spot := to_local(_slam_at)
		var grow := 1.0 - _move_left / SLAM_WINDUP
		draw_circle(target_spot, SLAM_RADIUS, Color(WARNING_COLOR, 0.12 + 0.2 * grow))
		draw_arc(target_spot, SLAM_RADIUS * grow, 0.0, TAU, 40, Color(WARNING_COLOR, 0.8), 4.0)
	draw_circle(Vector2(0, -data.sprite_height * 0.25), data.radius * 1.5, Color(AURA_COLOR, 0.12 + (0.1 if is_enraged() else 0.0)))
	super()


func _update_look() -> void:
	super()
	if _move != Move.WALK:
		queue_redraw()
	if _sprite and _move == Move.VANISHED:
		_sprite.modulate.a = 0.15

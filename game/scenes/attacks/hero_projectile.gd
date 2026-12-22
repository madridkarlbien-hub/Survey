# Author: Karl Bien Madrid
class_name HeroProjectile
extends Node2D
## A hero's shot: a homing petal, a straight pebble, or a lobbed fire bomb that
## explodes where it lands. Hits go through HeroAttack.strike().

enum Mode { HOMING, STRAIGHT, LOB }

const HIT_REACH := 10.0
const TURN_SPEED := 7.0
const LOB_TIME := 0.55

var attack: HeroAttack
var mode := Mode.HOMING
var damage := 10.0
var velocity := Vector2.ZERO
var target: Enemy
var target_position := Vector2.ZERO
var explode_radius := 70.0
var lifetime := 1.8
var color := Color.WHITE

var _start := Vector2.ZERO
var _age := 0.0


func _ready() -> void:
	_start = position
	z_index = 5


func _physics_process(delta: float) -> void:
	_age += delta
	if not is_instance_valid(attack):
		queue_free()
		return
	if mode == Mode.LOB:
		var share := minf(_age / LOB_TIME, 1.0)
		position = _start.lerp(target_position, share)
		queue_redraw()
		if share >= 1.0:
			_explode()
		return
	if _age >= lifetime:
		queue_free()
		return
	if mode == Mode.HOMING:
		if not is_instance_valid(target) or target.health <= 0.0:
			target = attack.nearest_enemy(400.0)
		if target:
			var wanted := global_position.direction_to(target.global_position).angle()
			velocity = velocity.rotated(clampf(angle_difference(velocity.angle(), wanted), -TURN_SPEED * delta, TURN_SPEED * delta))
	position += velocity * delta
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		if enemy.is_targetable() and enemy.global_position.distance_to(global_position) <= HIT_REACH + enemy.data.radius:
			attack.strike(enemy, damage, velocity.normalized() * 120.0)
			queue_free()
			return
	queue_redraw()


func _explode() -> void:
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		var offset := enemy.global_position - global_position
		if offset.length() <= explode_radius + enemy.data.radius:
			attack.strike(enemy, damage, offset.normalized() * 220.0)
	Fx.burst(global_position, Color(1.0, 0.55, 0.15), 16, 220.0, 5.0)
	Fx.play("explode", 0.15, -8.0)
	Fx.shake(2.0)
	queue_free()


func _draw() -> void:
	if mode == Mode.LOB:
		var share := minf(_age / LOB_TIME, 1.0)
		var height := sin(share * PI) * 80.0
		# Landing marker, so players see where it will burst.
		draw_arc(to_local(target_position), explode_radius, 0.0, TAU, 32, Color(color, 0.35), 2.0)
		draw_set_transform(Vector2(0, 2), 0.0, Vector2(1, 0.45))
		draw_circle(Vector2.ZERO, 8.0 * (1.0 - share * 0.3), Color(0, 0, 0, 0.3))
		draw_set_transform(Vector2.ZERO)
		draw_circle(Vector2(0, -height), 13.0, Color(color, 0.3))
		draw_circle(Vector2(0, -height), 9.0, color)
		draw_circle(Vector2(-2, -height - 2), 4.5, Color(1, 1, 0.8))
		return
	# A bright bolt with a tapering trail.
	var back := -velocity.normalized() if velocity != Vector2.ZERO else Vector2.LEFT
	var side := Vector2(-back.y, back.x)
	draw_colored_polygon(PackedVector2Array([side * 5.0, back * 34.0, -side * 5.0]), Color(color, 0.45))
	draw_circle(Vector2.ZERO, 10.0, Color(color, 0.25))
	draw_circle(Vector2.ZERO, 5.5, color)
	draw_circle(Vector2.ZERO, 2.5, Color(1, 1, 0.9))

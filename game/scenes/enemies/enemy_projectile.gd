# Author: Karl Bien Madrid
class_name EnemyProjectile
extends Area2D
## A dodgeable shot fired by an enemy (Kapre embers, Diwata petals, Nuno curses,
## Bakunawa fireballs). Hurts the player on touch, vanishes on walls.

const RADIUS := 7.0

var velocity := Vector2.ZERO
var damage := 6
## Radians per second it can turn toward the target (0 = flies straight).
var homing := 0.0
var lifetime := 4.0
var color := Color(1.0, 0.5, 0.2)
var target: Node2D


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _physics_process(delta: float) -> void:
	lifetime -= delta
	if lifetime <= 0.0:
		queue_free()
		return
	if homing > 0.0 and is_instance_valid(target):
		var wanted := global_position.direction_to(target.global_position).angle()
		var turn := clampf(angle_difference(velocity.angle(), wanted), -homing * delta, homing * delta)
		velocity = velocity.rotated(turn)
	position += velocity * delta


func _on_body_entered(body: Node2D) -> void:
	if body is Player:
		body.try_damage(damage)
		queue_free()
	elif body is StaticBody2D:
		queue_free()


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	# A cursed spark: a dark core in a spiky glow, with a short tail, so it
	# reads clearly as "dodge this" against any ground.
	var t := Time.get_ticks_msec() / 1000.0
	var back := -velocity.normalized() if velocity != Vector2.ZERO else Vector2.LEFT
	for k in 4:
		draw_circle(back * (6.0 + k * 6.0), RADIUS * (0.8 - k * 0.17), Color(color, 0.35 - k * 0.08))
	draw_circle(Vector2.ZERO, RADIUS + 6.0, Color(color, 0.25))
	var spikes := PackedVector2Array()
	for k in 12:
		var a := TAU * k / 12.0 + t * 5.0
		spikes.append(Vector2(cos(a), sin(a)) * (RADIUS + (4.0 if k % 2 == 0 else 0.5)))
	draw_colored_polygon(spikes, color)
	draw_circle(Vector2.ZERO, RADIUS * 0.6, Color(0.12, 0.0, 0.05))
	draw_circle(Vector2.ZERO, RADIUS * 0.3, Color(1, 0.9, 0.85))

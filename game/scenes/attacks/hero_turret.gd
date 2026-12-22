# Author: Karl Bien Madrid
class_name HeroTurret
extends Node2D
## A small enchanted mound planted by the Nuno sa Punso. It flicks pebbles at
## the nearest enemy until it crumbles.

const SHOT_INTERVAL := 0.7
const SHOT_SPEED := 520.0
const COLOR := Color(0.6, 0.42, 0.25)

var attack: HeroAttack
var damage := 8.0
var lifetime := 7.0
var reach := 380.0

var _age := 0.0
var _shot_left := 0.2


func _ready() -> void:
	add_to_group("hero_turrets")


func _physics_process(delta: float) -> void:
	_age += delta
	if _age >= lifetime or not is_instance_valid(attack):
		Fx.burst(global_position, COLOR, 10, 120.0)
		queue_free()
		return
	_shot_left -= delta
	if _shot_left > 0.0:
		return
	var target: Enemy = null
	var best := reach
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		var distance := enemy.global_position.distance_to(global_position)
		if enemy.is_targetable() and distance < best:
			best = distance
			target = enemy
	if target == null:
		return
	_shot_left = SHOT_INTERVAL
	var pebble := HeroProjectile.new()
	pebble.attack = attack
	pebble.mode = HeroProjectile.Mode.STRAIGHT
	pebble.damage = damage
	var flight := global_position.distance_to(target.global_position) / SHOT_SPEED
	var aim := target.global_position + target.get_real_velocity() * flight
	pebble.velocity = global_position.direction_to(aim) * SHOT_SPEED
	pebble.color = Color(0.85, 0.75, 0.5)
	pebble.position = position + Vector2(0, -12)
	get_parent().add_child(pebble)


func _draw() -> void:
	var fade := clampf((lifetime - _age) / 0.5, 0.0, 1.0)
	draw_set_transform(Vector2(0, 6), 0.0, Vector2(1, 0.5))
	draw_circle(Vector2.ZERO, 22.0, Color(0, 0, 0, 0.3 * fade))
	draw_set_transform(Vector2.ZERO)
	draw_circle(Vector2(0, -4), 16.0, Color(COLOR, fade))
	draw_circle(Vector2(-5, -9), 6.0, Color(COLOR.lightened(0.25), fade))
	draw_circle(Vector2(4, -2), 3.0, Color(0.15, 0.1, 0.05, fade))


func _process(_delta: float) -> void:
	queue_redraw()

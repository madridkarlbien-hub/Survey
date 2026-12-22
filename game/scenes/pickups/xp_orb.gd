# Author: Karl Bien Madrid
class_name XpOrb
extends Node2D
## Dropped by defeated enemies. Flies to the player once they are close enough.

const FLY_SPEED := 500.0
const COLLECT_DISTANCE := 18.0

var value := 1

var _flying := false
var _shimmer := randf() * TAU
var _player: Player


func _ready() -> void:
	_player = get_tree().get_first_node_in_group("player")


## Fly to the player from anywhere (used when a room is cleared).
func attract() -> void:
	_flying = true


func _physics_process(delta: float) -> void:
	# A gentle pulse (cheap: changes the node's scale, no redraw).
	_shimmer += delta * 4.0
	_animate()
	if _player == null or _player.health <= 0:
		return
	if global_position.distance_to(_player.global_position) <= _player.character.pickup_radius:
		_flying = true
	if not _flying:
		return
	global_position = global_position.move_toward(_player.global_position, FLY_SPEED * delta)
	if global_position.distance_to(_player.global_position) <= COLLECT_DISTANCE:
		_collect()
		queue_free()


func _collect() -> void:
	_player.gain_xp(value)
	Fx.play("xp", 0.15, -14.0)


func _animate() -> void:
	scale = Vector2.ONE * (1.0 + 0.12 * sin(_shimmer))


func _draw() -> void:
	# A small spirit wisp: a glowing teardrop with a bright core.
	draw_circle(Vector2.ZERO, 9.0, Color(0.3, 0.85, 1.0, 0.18))
	draw_colored_polygon(PackedVector2Array([Vector2(0, -9), Vector2(4.5, -1), Vector2(4, 3), Vector2(0, 5.5), Vector2(-4, 3), Vector2(-4.5, -1)]), Color(0.35, 0.85, 1.0))
	draw_circle(Vector2(0, 1), 2.5, Color(0.9, 1.0, 1.0))

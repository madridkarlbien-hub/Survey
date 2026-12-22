# Author: Karl Bien Madrid
class_name GintoCoin
extends XpOrb
## Ginto (gold), dropped by enemies. Flies to the player like XP and is spent at
## the sari-sari store. It only lasts for the current run.

const COLOR := Color(1.0, 0.8, 0.25)


func _collect() -> void:
	if RunState.is_active():
		RunState.add_ginto(value)
	Fx.play("coin", 0.1, -10.0)


func _draw() -> void:
	# Placeholder art: a small gold coin.
	draw_circle(Vector2.ZERO, 6.0, COLOR.darkened(0.3))
	draw_circle(Vector2(-1, -1), 5.0, COLOR)
	draw_circle(Vector2(-2, -2), 1.8, Color(1, 1, 0.85))

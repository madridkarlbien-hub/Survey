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


func _animate() -> void:
	# Spins: squash the coin sideways.
	scale = Vector2(absf(cos(_shimmer * 0.6)) * 0.8 + 0.2, 1.0)


func _draw() -> void:
	# An old coin with a square hole, like the ones traded across the islands.
	draw_circle(Vector2(0, 1), 7.5, COLOR.darkened(0.45))
	draw_circle(Vector2.ZERO, 7.0, COLOR)
	draw_arc(Vector2.ZERO, 5.0, 0.0, TAU, 16, COLOR.darkened(0.25), 1.2)
	draw_rect(Rect2(-1.8, -1.8, 3.6, 3.6), Color(0.15, 0.08, 0.02))
	draw_arc(Vector2.ZERO, 6.0, PI * 1.1, PI * 1.5, 6, Color(1, 1, 0.85), 1.5)

# Author: Karl Bien Madrid
class_name DiwaGem
extends XpOrb
## Diwa (spirit essence), dropped by some enemies. Flies to the player like XP,
## but is kept forever, even when the run is lost. Spent at Bathala's shrine.

const COLOR := Color(0.75, 0.45, 1.0)


func _collect() -> void:
	SaveData.diwa += value
	RunState.run_diwa += value
	Fx.play("diwa", 0.05, -6.0)


func _animate() -> void:
	scale = Vector2.ONE * (1.1 + 0.15 * sin(_shimmer * 1.5))
	rotation = sin(_shimmer * 0.5) * 0.25


func _draw() -> void:
	# A faceted spirit crystal with a halo.
	draw_circle(Vector2.ZERO, 14.0, Color(COLOR, 0.15))
	var points := PackedVector2Array([Vector2(0, -11), Vector2(7, -3), Vector2(4, 9), Vector2(-4, 9), Vector2(-7, -3)])
	draw_colored_polygon(points, COLOR.darkened(0.2))
	draw_colored_polygon(PackedVector2Array([Vector2(0, -11), Vector2(7, -3), Vector2(0, 0), Vector2(-7, -3)]), COLOR.lightened(0.25))
	draw_colored_polygon(PackedVector2Array([Vector2(0, -11), Vector2(-7, -3), Vector2(0, 0)]), Color(1, 0.9, 1, 0.8))
	draw_polyline(points + PackedVector2Array([points[0]]), Color(0.2, 0.05, 0.3), 1.2)

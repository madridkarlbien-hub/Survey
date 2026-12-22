# Author: Karl Bien Madrid
class_name RunGate
extends Area2D
## The gate out of the realm of the gods. Walk into it to start a run.

signal entered

const SIZE := Vector2(160, 72)
## Short delay so the gate can't trigger the instant the hub loads.
const ARM_TIME := 0.5
const COLOR := Color(1.0, 0.85, 0.4)

var _arm_left := ARM_TIME
var _used := false


func _physics_process(delta: float) -> void:
	_arm_left -= delta
	if _arm_left > 0.0 or _used:
		return
	for body in get_overlapping_bodies():
		if body is Player:
			_used = true
			entered.emit()
			return


## Let the gate trigger again (after the Lagim menu is closed without choosing).
func reset() -> void:
	_used = false
	_arm_left = ARM_TIME


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	# A tall golden arch whose opening shows the corrupted night outside,
	# with the blood-red moon.
	var t := Time.get_ticks_msec() / 1000.0
	var ink := Color(0.05, 0.03, 0.08)
	var arch := PackedVector2Array()
	for k in 17:
		var a := PI + k / 16.0 * PI
		arch.append(Vector2(cos(a) * 70.0, -40 + sin(a) * 70.0))
	arch.append(Vector2(70, 36))
	arch.append(Vector2(-70, 36))
	var outer := PackedVector2Array()
	for p in arch:
		outer.append(p * 1.18 + Vector2(0, 4))
	draw_colored_polygon(outer, ink)
	draw_colored_polygon(arch, Color(0.08, 0.02, 0.06))
	draw_circle(Vector2(18, -60), 20.0, Color(0.75, 0.12, 0.18))
	draw_circle(Vector2(24, -64), 17.0, Color(0.08, 0.02, 0.06))
	for k in 14:
		var star := Vector2(sin(k * 7.3) * 55.0, -40 + cos(k * 3.1) * 50.0)
		if Geometry2D.is_point_in_polygon(star, arch):
			draw_circle(star, 1.3, Color(1, 0.8, 0.8, 0.4 + 0.4 * sin(t * 3.0 + k)))
	draw_polyline(_closed(outer), COLOR, 4.0, true)
	draw_polyline(_closed(arch), Color(COLOR, 0.6), 2.0, true)
	for x in [-86.0, 86.0]:
		draw_rect(Rect2(x - 10, -40, 20, 80), Color(0.5, 0.38, 0.2))
		draw_rect(Rect2(x - 10, -40, 20, 80), COLOR, false, 2.0)
		var flame := 1.0 + 0.2 * sin(t * 11.0 + x)
		draw_colored_polygon(PackedVector2Array([Vector2(x - 7, -42), Vector2(x, -42 - 20 * flame), Vector2(x + 7, -42)]), Color(1, 0.65, 0.25))
	Icons.medallion(self, "moon", Vector2(0, -132), 18.0, Color(0.9, 0.3, 0.35), 0.6)


static func _closed(points: PackedVector2Array) -> PackedVector2Array:
	var copy := points.duplicate()
	copy.append(points[0])
	return copy

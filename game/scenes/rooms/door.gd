# Author: Karl Bien Madrid
class_name Door
extends Area2D
## An exit that appears when a room is cleared. Shows the reward waiting in
## the next room; walk into it to go there. A null reward means the boss door.

signal entered(reward: RewardData)

const SIZE := Vector2(96, 64)
## Short delay so a door can't trigger the instant it appears under the player.
const ARM_TIME := 0.5
const BOSS_COLOR := Color(0.9, 0.2, 0.25)

var reward: RewardData
## This door leaves an act's boss room for the next act.
var leads_to_next_act := false

var _arm_left := ARM_TIME
var _used := false
var _time := 0.0


func _ready() -> void:
	$Label.text = ("Onward: " if leads_to_next_act else "") + (reward.display_name if reward else "BOSS")
	$Label.modulate = reward.color if reward else BOSS_COLOR


func _physics_process(delta: float) -> void:
	_arm_left -= delta
	if _arm_left > 0.0 or _used:
		return
	for body in get_overlapping_bodies():
		if body is Player:
			_used = true
			entered.emit(reward)
			return


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	# A carved wooden arko (gateway) with a swirling portal; the reward's
	# medallion floats above it.
	var color := reward.color if reward else BOSS_COLOR
	var wood := Color(0.32, 0.2, 0.13)
	var wood_light := Color(0.5, 0.33, 0.2)
	var ink := Color(0.05, 0.03, 0.04)
	draw_set_transform(Vector2(6, 30), 0.0, Vector2(1, 0.3))
	draw_circle(Vector2.ZERO, 70, Color(0, 0, 0, 0.35))
	draw_set_transform(Vector2.ZERO)
	# Portal.
	var portal := Rect2(-38, -58, 76, 90)
	draw_rect(portal, Color(0.03, 0.02, 0.05))
	for i in 3:
		var phase := _time * (1.4 + i * 0.5) + i * 2.0
		var pts := PackedVector2Array()
		for k in 20:
			var t := k / 19.0
			var a := phase + t * TAU * 1.3
			pts.append(portal.get_center() + Vector2(cos(a) * 30.0 * t, sin(a) * 38.0 * t))
		draw_polyline(pts, Color(color, 0.25 + 0.15 * i), 2.0, true)
	draw_rect(Rect2(portal.position, Vector2(portal.size.x, 20)), Color(color, 0.12))
	# Posts with carved bands.
	for x in [-46.0, 46.0]:
		var post := Rect2(x - 9, -66, 18, 100)
		draw_rect(post.grow(2), ink)
		draw_rect(post, wood)
		draw_rect(Rect2(post.position, Vector2(6, post.size.y)), wood_light)
		for y in [-40.0, 0.0]:
			draw_rect(Rect2(x - 10, y, 20, 6), color.darkened(0.3))
	# Curved lintel with curled ends.
	var beam := PackedVector2Array()
	for k in 13:
		var t := k / 12.0
		beam.append(Vector2(lerpf(-66, 66, t), -70 - sin(t * PI) * 10.0))
	for k in range(12, -1, -1):
		var t := k / 12.0
		beam.append(Vector2(lerpf(-66, 66, t), -82 - sin(t * PI) * 12.0))
	draw_colored_polygon(beam, wood)
	draw_polyline(beam, ink, 2.5, true)
	for side in [-1.0, 1.0]:
		draw_arc(Vector2(side * 66, -80), 8, 0.0, TAU * 0.8, 12, color, 2.5)
	# Reward medallion, bobbing.
	var bob := sin(_time * 2.5) * 5.0
	var icon := reward.icon if reward else "skull"
	Icons.medallion(self, icon, Vector2(0, -118 + bob), 24.0, color, 0.8 + 0.3 * sin(_time * 4.0))

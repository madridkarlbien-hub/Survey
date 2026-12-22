# Author: Karl Bien Madrid
class_name DeityStatue
extends StaticBody2D
## A deity standing in the realm of the gods. Solid, so the player walks around it.
## Placeholder art: a glowing circle in the deity's color, with its name below.

const RADIUS := 28.0

@export var deity: DeityData

## Set by the hub: the line to say when the player comes close (empty = a random one).
var greeting := ""
var _bubble: Label
var _bubble_alpha := 0.0
var _player: Node2D


func _ready() -> void:
	var shape := CircleShape2D.new()
	shape.radius = RADIUS
	var collision := CollisionShape2D.new()
	collision.shape = shape
	add_child(collision)
	$Name.text = deity.display_name
	$Name.modulate = deity.color
	$Domain.text = deity.domain
	_bubble = Label.new()
	_bubble.position = Vector2(-170, -150)
	_bubble.size = Vector2(340, 80)
	_bubble.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_bubble.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_bubble.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	_bubble.add_theme_font_size_override("font_size", 17)
	_bubble.add_theme_color_override("font_outline_color", Color.BLACK)
	_bubble.add_theme_constant_override("outline_size", 6)
	_bubble.modulate = Color(deity.color.lightened(0.4), 0.0)
	add_child(_bubble)


## Speak when the hero comes near; fade out when they leave.
func _process(delta: float) -> void:
	if _player == null:
		_player = get_tree().get_first_node_in_group("player")
		return
	var near := global_position.distance_to(_player.global_position) < 170.0
	if near and _bubble_alpha <= 0.0:
		_bubble.text = greeting if greeting != "" else (Array(deity.lines).pick_random() if not deity.lines.is_empty() else "")
		if greeting != "":
			greeting = ""
	_bubble_alpha = move_toward(_bubble_alpha, 1.0 if near else 0.0, delta * 3.0)
	_bubble.modulate.a = _bubble_alpha
	queue_redraw()


func _draw() -> void:
	# A carved octagonal pedestal; the deity's sigil floats above it in a
	# beam of their light.
	var t := Time.get_ticks_msec() / 1000.0 + position.x * 0.01
	var ink := Color(0.05, 0.03, 0.08)
	draw_set_transform(Vector2(6, 12), 0.0, Vector2(1, 0.45))
	draw_circle(Vector2.ZERO, RADIUS + 18.0, Color(0, 0, 0, 0.4))
	draw_set_transform(Vector2.ZERO)
	var octagon := PackedVector2Array()
	for k in 8:
		var a := TAU * k / 8.0 + PI / 8.0
		octagon.append(Vector2(cos(a), sin(a) * 0.6) * (RADIUS + 8.0))
	var top := PackedVector2Array()
	for p in octagon:
		top.append(p + Vector2(0, -14))
	draw_colored_polygon(octagon, Color(0.32, 0.29, 0.42))
	draw_colored_polygon(top, Color(0.55, 0.52, 0.68))
	draw_polyline(_closed(top), Color(deity.color, 0.9), 2.0, true)
	draw_polyline(_closed(octagon), ink, 2.0, true)
	var beam := PackedVector2Array([Vector2(-22, -14), Vector2(-12, -110), Vector2(12, -110), Vector2(22, -14)])
	draw_colored_polygon(beam, Color(deity.color, 0.07 + 0.03 * sin(t * 2.0)))
	var bob := sin(t * 1.8) * 6.0
	Icons.medallion(self, deity.icon, Vector2(0, -74 + bob), 26.0, deity.color, 0.7 + 0.3 * sin(t * 3.0))


static func _closed(points: PackedVector2Array) -> PackedVector2Array:
	var copy := points.duplicate()
	copy.append(points[0])
	return copy

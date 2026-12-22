# Author: Karl Bien Madrid
extends Node2D
## A number that pops up where damage landed, floats up and fades.

const LIFETIME := 0.7

var text := ""
var color := Color.WHITE
var big := false

var _age := 0.0


func _ready() -> void:
	add_to_group("damage_numbers")
	z_index = 50


func _process(delta: float) -> void:
	_age += delta
	position.y -= 40.0 * delta
	if _age >= LIFETIME:
		queue_free()
	queue_redraw()


func _draw() -> void:
	var font := ThemeDB.fallback_font
	var size := 26 if big else 18
	var pop := 1.0 + 0.4 * maxf(0.0, 1.0 - _age * 8.0)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE * pop)
	var alpha := clampf((LIFETIME - _age) / 0.25, 0.0, 1.0)
	var width := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	var at := Vector2(-width / 2.0, 0)
	draw_string_outline(font, at, text, HORIZONTAL_ALIGNMENT_LEFT, -1, size, 6, Color(0, 0, 0, alpha))
	draw_string(font, at, text, HORIZONTAL_ALIGNMENT_LEFT, -1, size, Color(color, alpha))
